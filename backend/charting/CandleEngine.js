/**
 * charting/CandleEngine.js
 *
 * Single responsibility: convert raw provider ticks into per-symbol+timeframe
 * OHLCV candles, persisting state to Redis (real-time) and MongoDB (durable).
 *
 * Rules (from New-Charting.md):
 *  ✅ Use tick_time from provider — NEVER Date.now() for bucket assignment
 *  ✅ Build only the current (open) candle from ticks
 *  ✅ Snap open to previous close for continuity
 *  ✅ Adaptive spike thresholds per asset class
 *  ✅ Confirmation-based quarantine (2 confirms before accepting spike)
 *  ❌ No interpolation
 *  ❌ No fake heartbeat candles
 *  ❌ No silent error handling
 */

import { EventEmitter } from 'events';
import Candle from '../models/Candle.js';
import { RedisStore } from './RedisStore.js';
import { logger, metrics } from './metrics.js';

// ─── Supported real-time timeframes ──────────────────────────────────────
const TIMEFRAMES = [
  { tf: '1m',  ms: 60_000 },
  { tf: '3m',  ms: 3  * 60_000 },
  { tf: '5m',  ms: 5  * 60_000 },
  { tf: '15m', ms: 15 * 60_000 },
  { tf: '30m', ms: 30 * 60_000 },
  { tf: '1h',  ms: 60 * 60_000 },
  { tf: '2h',  ms: 2  * 60 * 60_000 },
  { tf: '4h',  ms: 4  * 60 * 60_000 },
  { tf: '1d',  ms: 24 * 60 * 60_000 }
];

// ─── Per-asset spike thresholds (%) ───────────────────────────────────────
function getSpikeThresholdPct(symbol) {
  const s = String(symbol).toUpperCase();
  if (['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'ADA', 'DOGE', 'LTC'].some(c => s.includes(c))) return 15;
  if (s.includes('XAU') || s.includes('XAG'))                                                return 3;
  if (['US30', 'US100', 'US500', 'UK100', 'DE30', 'FR40', 'ES35',
       'NAS100', 'GER30', 'FRA40', 'ESP35'].some(c => s.includes(c)))                        return 5;
  if (['OIL', 'NGAS', 'COPPER'].some(c => s.includes(c)))                                    return 4;
  return 1; // Forex default
}

// ─── CandleEngine class ───────────────────────────────────────────────────
class CandleEngine extends EventEmitter {
  constructor() {
    super();

    /**
     * Per-bar state.
     * Key: `${symbol}|${timeframe}`
     * Value: { timeMs, open, high, low, close, volume }
     */
    this.bars = new Map();

    /**
     * Spike quarantine.
     * Key: symbol
     * Value: { price, confirmations, firstSeenAt }
     */
    this.quarantine = new Map();

    /**
     * MongoDB write buffer (upserts).
     * Key: `${symbol}|${tf}|${bucketMs}`
     */
    this.pending = new Map();

    this._flushTimer      = null;
    this._flushIntervalMs = parseInt(process.env.CANDLE_FLUSH_MS || '1000', 10);
    this._maxBatchPerFlush = 500;
    this._isShuttingDown  = false;

    this._stats = {
      ticksReceived:   0,
      ticksRejected:   0,
      newCandles:      0,
      candlesFinalized:0,
      flushes:         0,
      flushErrors:     0
    };
  }

  // ─── Public: start ─────────────────────────────────────────────────────
  /**
   * Wire engine to the AllTick service subscriber and warm bars from Redis.
   * Call once on server boot AFTER AllTick connects.
   */
  async start(alltickService) {
    // Subscribe to processed tick data from AllTick WS handler
    alltickService.addSubscriber((symbol, priceData) => {
      this._handleTick(symbol, priceData).catch(err => {
        metrics.increment('engine.tick.unhandled_error');
        logger.error('CandleEngine', 'Unhandled tick error', { symbol, err: err.message });
      });
    });

    // Warm in-memory bar state from Redis so restarts don't lose continuity
    await this._warmFromRedis(alltickService.getSupportedSymbols());

    // Start MongoDB flush worker
    this._flushTimer = setInterval(() => {
      this._flush().catch(err => {
        this._stats.flushErrors++;
        metrics.increment('engine.flush.error');
        logger.error('CandleEngine', 'Flush error', { err: err.message });
      });
    }, this._flushIntervalMs);
    if (this._flushTimer.unref) this._flushTimer.unref();

    logger.info('CandleEngine', 'Started', {
      timeframes: TIMEFRAMES.map(t => t.tf),
      flushIntervalMs: this._flushIntervalMs
    });
  }

  // ─── Public: read current open bar ─────────────────────────────────────
  getCurrentBar(symbol, timeframe) {
    const bar = this.bars.get(`${symbol}|${timeframe}`);
    if (!bar) return null;
    return {
      time:   bar.timeMs,
      open:   bar.open,
      high:   bar.high,
      low:    bar.low,
      close:  bar.close,
      volume: bar.volume,
      isClosed: false
    };
  }

  // ─── Public: stats ─────────────────────────────────────────────────────
  getStats() {
    return {
      ...this._stats,
      activeBars:    this.bars.size,
      pendingOps:    this.pending.size,
      quarantined:   this.quarantine.size
    };
  }

  // ─── Public: graceful shutdown ──────────────────────────────────────────
  async shutdown() {
    this._isShuttingDown = true;
    if (this._flushTimer) {
      clearInterval(this._flushTimer);
      this._flushTimer = null;
    }
    // Drain pending ops (up to 10 attempts)
    for (let i = 0; i < 10; i++) {
      if (this.pending.size === 0) break;
      await this._flush().catch(() => {});
    }
    logger.info('CandleEngine', 'Shutdown complete', this.getStats());
  }

  // ─── Private: warm bars from Redis on startup ───────────────────────────
  async _warmFromRedis(symbols) {
    let warmed = 0;
    for (const symbol of symbols) {
      for (const { tf } of TIMEFRAMES) {
        try {
          const bars = await RedisStore.getLatest(symbol, tf, 1);
          if (bars.length > 0) {
            const b = bars[0];
            this.bars.set(`${symbol}|${tf}`, {
              timeMs: b.time,
              open:   b.open,
              high:   b.high,
              low:    b.low,
              close:  b.close,
              volume: b.volume || 0
            });
            warmed++;
          }
        } catch (err) {
          logger.warn('CandleEngine', 'Warmup read failed', { symbol, tf, err: err.message });
        }
      }
    }
    logger.info('CandleEngine', `Warmed ${warmed} bars from Redis`);
  }

  // ─── Private: spike filter ─────────────────────────────────────────────
  /**
   * Returns true  → tick is accepted, update quarantine state.
   * Returns false → tick is rejected (spike or unconfirmed).
   *
   * Uses the 1m bar's close as the reference price.
   * Confirmation logic: the same anomalous price must appear twice within 15s.
   */
  _acceptTick(symbol, price, tickMs) {
    if (!Number.isFinite(price) || price <= 0) return false;

    const thresholdFraction = getSpikeThresholdPct(symbol) / 100;
    const bar1m = this.bars.get(`${symbol}|1m`);
    const ref   = (bar1m && bar1m.close > 0) ? bar1m.close : null;

    // No baseline yet → accept and establish baseline
    if (ref === null) return true;

    const deviation = Math.abs((price - ref) / ref);
    if (deviation <= thresholdFraction) {
      // Normal tick — clear any quarantine
      this.quarantine.delete(symbol);
      return true;
    }

    // --- Spike detected ---
    metrics.increment('ticks.spike_detected');
    const existing = this.quarantine.get(symbol);
    const now      = tickMs;

    if (existing) {
      const withinBand   = Math.abs((price - existing.price) / existing.price) < 0.0025;
      const withinWindow = (now - existing.firstSeenAt) <= 15_000;

      if (withinBand && withinWindow) {
        existing.confirmations++;
        existing.lastSeenAt = now;

        if (existing.confirmations >= 2) {
          // Two confirmations — genuine price move, accept
          logger.warn('CandleEngine', 'Spike confirmed after 2 confirmations — accepting', {
            symbol, ref, price, deviation: (deviation * 100).toFixed(2)
          });
          this.quarantine.delete(symbol);
          metrics.increment('ticks.spike_confirmed');
          return true;
        }

        // Not enough confirmations yet
        return false;
      }
    }

    // New quarantine entry
    this.quarantine.set(symbol, {
      price,
      confirmations: 1,
      firstSeenAt:   now,
      lastSeenAt:    now
    });

    logger.warn('CandleEngine', 'Spike quarantined', {
      symbol,
      ref,
      price,
      deviation: (deviation * 100).toFixed(2) + '%',
      threshold: (thresholdFraction * 100).toFixed(1) + '%'
    });
    metrics.increment('ticks.rejected.spike');
    this._stats.ticksRejected++;
    return false;
  }

  // ─── Private: main tick handler ────────────────────────────────────────
  async _handleTick(symbol, priceData) {
    this._stats.ticksReceived++;
    metrics.increment('ticks.received');

    // ── 1. Extract provider timestamp (NEVER Date.now for bucket assignment)
    let tickMs = priceData.tickMs;   // populated by modified alltickApiService
    if (!tickMs || !Number.isFinite(tickMs) || tickMs <= 0) {
      // Hard fallback: tick_time raw field
      const raw = priceData.tick_time;
      if (raw) {
        tickMs = parseInt(raw);
        if (tickMs < 100_000_000_000) tickMs *= 1000;
      }
    }
    if (!tickMs || tickMs <= 0) {
      metrics.increment('ticks.invalid_timestamp');
      return;
    }

    // ── 2. Extract mid price (Authoritative source for chart sync)
    const price = Number(priceData.mid);
    if (!Number.isFinite(price) || price <= 0) {
      metrics.increment('ticks.invalid_price');
      return;
    }

    // ── 3. Spike filter
    if (!this._acceptTick(symbol, price, tickMs)) return;

    // ── 4. Update each timeframe bar
    for (const { tf, ms } of TIMEFRAMES) {
      const bucket = Math.floor(tickMs / ms) * ms;
      const barKey = `${symbol}|${tf}`;
      const existing = this.bars.get(barKey);

      let bar;

      if (!existing || existing.timeMs !== bucket) {
        // ── Candle boundary crossed: finalize the previous candle
        if (existing) {
          await this._finalizeCandle(symbol, tf, existing);
        }

        // ── New candle: open snaps to previous close for continuity
        const openPrice = (existing && existing.close > 0) ? existing.close : price;
        bar = {
          timeMs:  bucket,
          open:    openPrice,
          high:    Math.max(openPrice, price),
          low:     Math.min(openPrice, price),
          close:   price,
          volume:  1
        };

        this._stats.newCandles++;
        metrics.increment('engine.new_candle');

      } else {
        // ── Same bucket: update existing bar
        bar = {
          timeMs:  existing.timeMs,
          open:    existing.open,
          high:    Math.max(existing.high, price),
          low:     Math.min(existing.low,  price),
          close:   price,
          volume:  (existing.volume || 0) + 1
        };
      }

      this.bars.set(barKey, bar);

      // ── 5. Push current bar state to Redis rolling buffer
      await RedisStore.push(symbol, tf, {
        time:   bar.timeMs,
        open:   bar.open,
        high:   bar.high,
        low:    bar.low,
        close:  bar.close,
        volume: bar.volume
      });

      // ── 6. Queue MongoDB upsert
      const opKey = `${symbol}|${tf}|${bar.timeMs}`;
      this.pending.set(opKey, {
        symbol,
        timeframe: tf,
        timeMs:    bar.timeMs,
        open:      bar.open,
        high:      bar.high,
        low:       bar.low,
        close:     bar.close,
        volume:    bar.volume
      });

      // ── 7. Emit for Socket.io bridge in server.js
      this.emit('candleUpdate', {
        symbol,
        timeframe: tf,
        candle: {
          time:   bar.timeMs,
          open:   bar.open,
          high:   bar.high,
          low:    bar.low,
          close:  bar.close,
          volume: bar.volume
        }
      });
    }
  }

  // ─── Private: finalize a closed candle ─────────────────────────────────
  async _finalizeCandle(symbol, tf, bar) {
    // Ensure it's in the pending map with final values
    const opKey = `${symbol}|${tf}|${bar.timeMs}`;
    this.pending.set(opKey, {
      symbol,
      timeframe: tf,
      timeMs:    bar.timeMs,
      open:      bar.open,
      high:      bar.high,
      low:       bar.low,
      close:     bar.close,
      volume:    bar.volume
    });
    this._stats.candlesFinalized++;
    metrics.increment('engine.candles.finalized');
  }

  // ─── Private: flush pending ops to MongoDB ──────────────────────────────
  async _flush() {
    if (this.pending.size === 0) return;

    const batch    = [...this.pending.entries()].slice(0, this._maxBatchPerFlush);
    const mongoOps = batch.map(([, p]) => ({
      updateOne: {
        filter: {
          symbol:    p.symbol,
          timeframe: p.timeframe,
          time:      new Date(p.timeMs)
        },
        update: {
          $set: {
            open:       p.open,
            high:       p.high,
            low:        p.low,
            close:      p.close,
            volume:     p.volume,
            tickVolume: p.volume
          }
        },
        upsert: true
      }
    }));

    try {
      await Candle.bulkWrite(mongoOps, { ordered: false });
      batch.forEach(([key]) => this.pending.delete(key));
      this._stats.flushes++;
      metrics.increment('engine.flush.ok');
    } catch (err) {
      this._stats.flushErrors++;
      metrics.increment('engine.flush.error');
      // Do NOT swallow — re-throw so the interval handler can log it
      throw err;
    }
  }
}

// Singleton — one engine per process
export default new CandleEngine();
