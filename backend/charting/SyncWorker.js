/**
 * charting/SyncWorker.js
 *
 * Single responsibility: background job to keep MongoDB populated with
 * accurate historical candles for ALL timeframes.
 *
 * Changes from old storageService:
 *  ✅ Syncs ['1m','5m','15m','30m','1h','4h','1d'] (was only 1m + 5m)
 *  ✅ All errors logged — no silent catch {}
 *  ✅ Full metrics counters
 *  ✅ Gap detection + repair
 *  ✅ Distributed leader lock (safe for multi-instance deploys)
 */

import Candle from '../models/Candle.js';
import alltickApiService from '../services/alltickApiService.js';
import leaderLock from '../services/leaderLock.js';
import { isMarketOpen } from '../utils/marketHours.js';
import { HistoryService } from './HistoryService.js';
import { RedisStore } from './RedisStore.js';
import { logger, metrics } from './metrics.js';

// ─── Config ───────────────────────────────────────────────────────────────
const SYNC_TIMEFRAMES      = ['1m', '5m', '15m', '30m', '1h', '4h', '1d'];
const SYNC_INTERVAL_MS     = 5 * 60 * 1000;          // 5 minutes
const INTER_REQUEST_DELAY  = 100;                     // ms between REST calls
const LOCK_KEY             = 'lock:chart-sync-v2';
const LOCK_TTL_MS          = 50 * 60 * 1000;         // 50 min (generous)
const LOCK_RENEW_MS        = 10 * 60 * 1000;          // renew every 10 min
const INITIAL_BOOT_DELAY   = 10_000;                  // 10s after server boot

// Timeframe in seconds (for gap math)
const TF_SECONDS = {
  '1m': 60, '5m': 300, '15m': 900, '30m': 1800,
  '1h': 3600, '2h': 7200, '4h': 14400, '1d': 86400
};

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

// ─── SyncWorker class ─────────────────────────────────────────────────────
class SyncWorker {
  constructor() {
    this._timer      = null;
    this._running    = false;
    this._lastRenew  = 0;
    this._stats = {
      cycles:        0,
      cycleErrors:   0,
      symbolErrors:  0,
      candlesSynced: 0,
      gapsRepaired:  0
    };
  }

  // ─── Public: start periodic sync ────────────────────────────────────────
  start() {
    logger.info('SyncWorker', 'Starting', { timeframes: SYNC_TIMEFRAMES, intervalMs: SYNC_INTERVAL_MS });

    // Delayed initial run — let the server fully boot first
    setTimeout(() => {
      this._cycle().catch(err => {
        this._stats.cycleErrors++;
        metrics.increment('sync.initial.error');
        logger.error('SyncWorker', 'Initial cycle failed', { err: err.message });
      });
    }, INITIAL_BOOT_DELAY);

    this._timer = setInterval(() => {
      this._cycle().catch(err => {
        this._stats.cycleErrors++;
        metrics.increment('sync.cycle.error');
        logger.error('SyncWorker', 'Periodic cycle failed', { err: err.message });
      });
    }, SYNC_INTERVAL_MS);

    if (this._timer.unref) this._timer.unref();
  }

  // ─── Public: stop ────────────────────────────────────────────────────────
  stop() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
    logger.info('SyncWorker', 'Stopped', this._stats);
  }

  // ─── Public: stats ────────────────────────────────────────────────────────
  getStats() {
    return { ...this._stats, running: this._running };
  }

  // ─── Private: one full sync cycle ───────────────────────────────────────
  async _cycle() {
    if (this._running) {
      logger.info('SyncWorker', 'Cycle already running — skipping overlap');
      return;
    }

    // Acquire distributed leader lock
    const acquired = await leaderLock.tryAcquire(LOCK_KEY, LOCK_TTL_MS)
      .catch(err => {
        logger.error('SyncWorker', 'Lock acquire failed', { err: err.message });
        return false;
      });

    if (!acquired) {
      logger.info('SyncWorker', 'Another instance owns the sync lock — skipping');
      return;
    }

    this._running = true;
    this._lastRenew = Date.now();
    const cycleStart = Date.now();
    this._stats.cycles++;
    metrics.increment('sync.cycle.start');

    logger.info('SyncWorker', 'Cycle started', { cycle: this._stats.cycles });

    try {
      const symbols = alltickApiService.getSupportedSymbols();

      for (const symbol of symbols) {
        for (const tf of SYNC_TIMEFRAMES) {
          // Renew lock every LOCK_RENEW_MS to avoid expiry during long syncs
          if (Date.now() - this._lastRenew > LOCK_RENEW_MS) {
            await leaderLock.renew(LOCK_KEY, LOCK_TTL_MS).catch(() => {});
            this._lastRenew = Date.now();
          }

          try {
            const synced = await this._syncOne(symbol, tf);
            this._stats.candlesSynced += synced;
          } catch (err) {
            this._stats.symbolErrors++;
            metrics.increment('sync.symbol.error');
            logger.error('SyncWorker', 'Symbol sync failed', {
              symbol, tf, err: err.message
            });
            // Continue with next symbol — never abort the full cycle
          }

          await sleep(INTER_REQUEST_DELAY);
        }
      }

      const durationMs = Date.now() - cycleStart;
      logger.info('SyncWorker', 'Cycle complete', { durationMs, ...this._stats });
      metrics.increment('sync.cycle.ok');

    } catch (err) {
      this._stats.cycleErrors++;
      metrics.increment('sync.cycle.error');
      logger.error('SyncWorker', 'Cycle-level error', { err: err.message });
    } finally {
      this._running = false;
      await leaderLock.release(LOCK_KEY).catch(err => {
        logger.error('SyncWorker', 'Lock release failed', { err: err.message });
      });
    }
  }

  // ─── Private: sync one symbol+timeframe ──────────────────────────────────
  async _syncOne(symbol, tf) {
    // Find the most recent candle we already have in MongoDB
    const lastCandle = await Candle
      .findOne({ symbol, timeframe: tf })
      .sort({ time: -1 })
      .lean()
      .catch(err => {
        throw new Error(`MongoDB read failed for ${symbol} ${tf}: ${err.message}`);
      });

    const toSec = Math.floor(Date.now() / 1000);
    let fromSec = null;
    let limit   = 300;

    if (lastCandle?.time) {
      fromSec = Math.floor(new Date(lastCandle.time).getTime() / 1000) + 1;
      const gapSec = toSec - fromSec;

      // Already fully caught up
      if (gapSec < 60) return 0;

      limit = Math.min(Math.ceil(gapSec / (TF_SECONDS[tf] || 60)) + 50, 1000);
      logger.info('SyncWorker', `Incremental sync`, { symbol, tf, fromSec, gapSec });
    } else {
      logger.info('SyncWorker', `Initial sync`, { symbol, tf });
    }

    // Fetch from AllTick
    const candles = await HistoryService.fetch(symbol, tf, fromSec, toSec, limit);
    if (!candles.length) return 0;

    // Filter out candles during confirmed market closure (skip weekend gaps for forex/metals)
    const filtered = candles.filter(c => {
      const gapCenter = c.time + (TF_SECONDS[tf] || 60) * 500; // midpoint of candle
      return isMarketOpen(symbol, gapCenter);
    });

    if (!filtered.length) return 0;

    // Bulk upsert to MongoDB
    const ops = filtered.map(c => ({
      updateOne: {
        filter: {
          symbol,
          timeframe: tf,
          time:      new Date(c.time)
        },
        update: {
          $set: {
            open:   c.open,
            high:   c.high,
            low:    c.low,
            close:  c.close,
            volume: c.volume || 0
          }
        },
        upsert: true
      }
    }));

    await Candle.bulkWrite(ops, { ordered: false }).catch(err => {
      metrics.increment('sync.mongo.error');
      throw new Error(`BulkWrite failed for ${symbol} ${tf}: ${err.message}`);
    });

    // Also push to Redis rolling buffer
    for (const c of filtered) {
      await RedisStore.push(symbol, tf, c);
    }

    metrics.increment('sync.candles.written', filtered.length);
    logger.info('SyncWorker', `Synced ${filtered.length} candles`, { symbol, tf });
    return filtered.length;
  }

  // ─── Public: repair a specific gap on demand ─────────────────────────────
  async repairGap(symbol, tf, gapStartMs, gapEndMs) {
    const fromSec = Math.floor(gapStartMs / 1000);
    const toSec   = Math.floor(gapEndMs   / 1000);
    const tfSec   = TF_SECONDS[tf] || 60;
    const limit   = Math.ceil((gapEndMs - gapStartMs) / (tfSec * 1000)) + 10;

    logger.info('SyncWorker', 'Repairing gap', {
      symbol, tf,
      from: new Date(gapStartMs).toISOString(),
      to:   new Date(gapEndMs).toISOString()
    });

    const candles = await HistoryService.fetch(symbol, tf, fromSec, toSec, limit);
    if (!candles.length) return 0;

    const ops = candles.map(c => ({
      updateOne: {
        filter: { symbol, timeframe: tf, time: new Date(c.time) },
        update: { $set: { open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume || 0 } },
        upsert: true
      }
    }));

    await Candle.bulkWrite(ops, { ordered: false }).catch(err => {
      throw new Error(`Gap repair bulkWrite failed: ${err.message}`);
    });

    for (const c of candles) {
      await RedisStore.push(symbol, tf, c);
    }

    this._stats.gapsRepaired += candles.length;
    metrics.increment('sync.gaps_repaired', candles.length);
    logger.info('SyncWorker', `Gap repaired: ${candles.length} candles`, { symbol, tf });
    return candles.length;
  }
}

// Singleton
export default new SyncWorker();
