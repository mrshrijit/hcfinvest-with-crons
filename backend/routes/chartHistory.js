/**
 * routes/chartHistory.js
 *
 * Clean chart API. Replaces the /api/prices/history endpoint.
 * Mounted at /api/chart in server.js.
 *
 * Endpoints:
 *   GET /api/chart/time              → server epoch (seconds) for TV countdown
 *   GET /api/chart/metrics           → observability counters + engine / sync stats
 *   GET /api/chart/history           → OHLCV history for TradingView getBars()
 *   GET /api/chart/current-candle    → current open bar for TV subscribeBars() bootstrap
 *   POST /api/chart/repair-gap       → manual gap repair (ops tool)
 */

import express from 'express';
import redisClient from '../services/redisClient.js';
import alltickApiService from '../services/alltickApiService.js';
import { normalizeSymbol } from '../config/symbols.js';
import { HistoryService } from '../charting/HistoryService.js';
import { RedisStore } from '../charting/RedisStore.js';
import candleEngine from '../charting/CandleEngine.js';
import syncWorker from '../charting/SyncWorker.js';
import { logger, metrics } from '../charting/metrics.js';

const router = express.Router();

// ─── Resolution → internal timeframe ──────────────────────────────────────
const RESOLUTION_MAP = {
  '1':   '1m',  '1m':  '1m',
  '3':   '3m',  '3m':  '3m',
  '5':   '5m',  '5m':  '5m',
  '15':  '15m', '15m': '15m',
  '30':  '30m', '30m': '30m',
  '60':  '1h',  '1h':  '1h',
  '120': '2h',  '2h':  '2h',
  '240': '4h',  '4h':  '4h',
  'D':   '1d',  '1D':  '1d',  '1d': '1d',
  'W':   '1w',  '1W':  '1w',  '1w': '1w',
  'M':   '1M',  '1M':  '1M'
};

// Timeframe size in ms (for stripping the current open bucket)
const TIMEFRAME_MS = {
  '1m':  60_000,
  '3m':  180_000,
  '5m':  300_000,
  '15m': 900_000,
  '30m': 1_800_000,
  '1h':  3_600_000,
  '2h':  7_200_000,
  '4h':  14_400_000,
  '1d':  86_400_000,
  '1w':  604_800_000,
  '1M':  2_592_000_000
};

// Response-level Redis cache TTL (seconds)
const HISTORY_CACHE_TTL = 300; // 5 minutes

function historyCacheKey(symbol, tf, fromSec, toSec, limit) {
  return `chart2:hist:${symbol}:${tf}:${fromSec ?? 'x'}:${toSec ?? 'latest'}:${limit}:v1`;
}

// ─── GET /api/chart/time ───────────────────────────────────────────────────
router.get('/time', (req, res) => {
  res.json({ success: true, time: Math.floor(Date.now() / 1000) });
});

// ─── GET /api/chart/metrics ────────────────────────────────────────────────
router.get('/metrics', (req, res) => {
  res.json({
    success:  true,
    counters: metrics.getAll(),
    engine:   candleEngine.getStats(),
    sync:     syncWorker.getStats()
  });
});

// ─── GET /api/chart/history ────────────────────────────────────────────────
router.get('/history', async (req, res) => {
  const { symbol, resolution, from, to, limit } = req.query;

  // ── Validate required params
  if (!symbol || !resolution) {
    return res.status(400).json({
      success: false,
      message: 'Both "symbol" and "resolution" query params are required'
    });
  }

  const clean     = normalizeSymbol(symbol);
  const timeframe = RESOLUTION_MAP[resolution];

  if (!timeframe) {
    return res.status(400).json({
      success: false,
      message: `Unsupported resolution: "${resolution}". Valid: ${Object.keys(RESOLUTION_MAP).join(', ')}`
    });
  }

  if (!alltickApiService.isSymbolSupported(clean)) {
    return res.status(404).json({
      success: false,
      message: `Symbol "${clean}" is not supported`
    });
  }

  const tfMs         = TIMEFRAME_MS[timeframe] || 60_000;
  const requestLimit = limit ? Math.min(parseInt(limit, 10), 2000) : 1000;
  const fromSec      = from ? parseInt(from, 10) : null;
  const toSec        = to   ? parseInt(to,   10) : Math.floor(Date.now() / 1000);

  // ── Check Redis response cache (hot path)
  const cacheKey = historyCacheKey(clean, timeframe, fromSec, toSec, requestLimit);
  try {
    const cached = await redisClient.get(cacheKey);
    if (cached) {
      metrics.increment('history.cache.hit');
      const candles = JSON.parse(cached);
      return res.json({
        success:   true,
        symbol:    clean,
        timeframe,
        candles,
        count:     candles.length,
        source:    'cache'
      });
    }
  } catch (cacheErr) {
    // Cache miss is non-fatal — proceed to fetch
    logger.warn('chartHistory', 'Cache read error', { err: cacheErr.message });
  }

  // ── Fetch from AllTick REST
  try {
    logger.info('chartHistory', 'Fetching history', { symbol: clean, timeframe, fromSec, toSec, requestLimit });

    let candles = await HistoryService.fetch(clean, timeframe, fromSec, toSec, requestLimit);

    if (!candles.length) {
      return res.json({
        success:   true,
        symbol:    clean,
        timeframe,
        candles:   [],
        count:     0,
        source:    'empty'
      });
    }

    // ── Sort ascending (invariant throughout the system)
    candles.sort((a, b) => a.time - b.time);

    // ── Strip the current open bucket from the tail.
    //    TradingView v30 treats bars from onHistoryCallback as *finalized*.
    //    The open candle is delivered by /current-candle + subscribeBars instead.
    const nowMs         = Date.now();
    const currentBucket = Math.floor(nowMs / tfMs) * tfMs;

    while (candles.length > 0 && candles[candles.length - 1].time >= currentBucket) {
      candles.pop();
    }

    if (!candles.length) {
      return res.json({
        success:   true,
        symbol:    clean,
        timeframe,
        candles:   [],
        count:     0,
        source:    'empty_after_strip'
      });
    }

    // ── Cache result
    try {
      await redisClient.set(cacheKey, JSON.stringify(candles), 'EX', HISTORY_CACHE_TTL);
    } catch (cacheWriteErr) {
      logger.warn('chartHistory', 'Cache write failed', { err: cacheWriteErr.message });
    }

    metrics.increment('history.cache.miss');
    metrics.increment('history.responses.ok');

    return res.json({
      success:   true,
      symbol:    clean,
      timeframe,
      candles,
      count:     candles.length,
      source:    'alltick'
    });

  } catch (err) {
    metrics.increment('history.route.error');
    logger.error('chartHistory', '/history route error', { symbol: clean, timeframe, err: err.message });
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─── GET /api/chart/current-candle ────────────────────────────────────────
// Returns the in-progress (open) bar for a symbol+timeframe.
// Used by datafeed.js subscribeBars bootstrap to seed the live bar immediately.
router.get('/current-candle', async (req, res) => {
  const { symbol, resolution } = req.query;

  if (!symbol || !resolution) {
    return res.status(400).json({
      success: false,
      message: 'Both "symbol" and "resolution" are required'
    });
  }

  const clean     = normalizeSymbol(symbol);
  const timeframe = RESOLUTION_MAP[resolution] || '1m';

  // Primary: from CandleEngine in-memory state (sub-millisecond)
  const bar = candleEngine.getCurrentBar(clean, timeframe);

  if (bar) {
    return res.json({ success: true, candle: bar });
  }

  // Fallback: read the very latest bar from Redis (survives engine restarts)
  try {
    const redisCandles = await RedisStore.getLatest(clean, timeframe, 1);
    if (redisCandles.length > 0) {
      const last = redisCandles[0];
      return res.json({
        success: true,
        candle: {
          time:     last.time,
          open:     last.open,
          high:     last.high,
          low:      last.low,
          close:    last.close,
          volume:   last.volume,
          isClosed: false,  // could be partial — TV will update via onRealtimeCallback
          source:   'redis_fallback'
        }
      });
    }
  } catch (err) {
    logger.error('chartHistory', '/current-candle Redis fallback error', { err: err.message });
  }

  // No bar available yet (brand-new symbol or market closed)
  return res.json({ success: true, candle: null });
});

// ─── POST /api/chart/repair-gap ───────────────────────────────────────────
// Ops tool: trigger gap repair for a symbol + timeframe + time range.
router.post('/repair-gap', async (req, res) => {
  const { symbol, timeframe, gapStart, gapEnd } = req.body;

  if (!symbol || !timeframe || !gapStart || !gapEnd) {
    return res.status(400).json({
      success: false,
      message: 'symbol, timeframe, gapStart (ISO/ms), gapEnd (ISO/ms) are required'
    });
  }

  const clean  = normalizeSymbol(symbol);
  const startMs = Number.isFinite(Number(gapStart)) ? Number(gapStart) : new Date(gapStart).getTime();
  const endMs   = Number.isFinite(Number(gapEnd))   ? Number(gapEnd)   : new Date(gapEnd).getTime();

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs >= endMs) {
    return res.status(400).json({ success: false, message: 'Invalid gapStart / gapEnd' });
  }

  try {
    const repaired = await syncWorker.repairGap(clean, timeframe, startMs, endMs);
    return res.json({ success: true, repaired, symbol: clean, timeframe });
  } catch (err) {
    logger.error('chartHistory', '/repair-gap error', { symbol: clean, timeframe, err: err.message });
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
