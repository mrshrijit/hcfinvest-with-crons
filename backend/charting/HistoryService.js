/**
 * charting/HistoryService.js
 *
 * Single responsibility: fetch native OHLCV candles from AllTick REST API.
 *
 * Rules (from New-Charting.md):
 *  ✅ Always request native AllTick timeframe
 *  ✅ Only basic validation (skip NaN, skip duplicate timestamps)
 *  ❌ No re-bucketing except calendar-correct 2h aggregation
 *  ❌ No wick clamping, no spike clipping, no sanitization passes
 */

import fetch from 'node-fetch';
import dotenv from 'dotenv';
import { SYMBOL_REGISTRY, normalizeSymbol } from '../config/symbols.js';
import { logger, metrics } from './metrics.js';

dotenv.config();

// ─── Provider config ──────────────────────────────────────────────────────
const TOKEN    = () => process.env.ALLTICK_API_TOKEN
                    || process.env.ALLTICK_TOKEN
                    || process.env.ALLTICK_API_KEY;
const REST_URL = () => process.env.ALLTICK_REST_URL
                    || 'https://quote.alltick.io/quote-b-api';

// Native AllTick kline types (from provider docs)
const KLINE_TYPE = {
  '1m':  1,
  '5m':  2,
  '15m': 3,
  '30m': 4,
  '1h':  5,
  '4h':  7,
  '1d':  8,
  '1w':  9,
  '1M':  10
  // '2h' is NOT native — handled via 1h fetch + calendar-bucket aggregation below
  // '3m' is NOT native — handled via 1m fetch + aggregation below
};

const TWO_HOUR_MS = 2 * 60 * 60 * 1000;
const THREE_MIN_MS = 3 * 60 * 1000;
const FETCH_TIMEOUT_MS = 20_000;

// ─── Helpers ──────────────────────────────────────────────────────────────
/**
 * Basic candle validity check.
 * Only rejects structurally invalid data — no price assertions.
 */
function isValidCandle(c, prevTimeMs) {
  if (
    !Number.isFinite(c.open)   || c.open   <= 0 ||
    !Number.isFinite(c.high)   || c.high   <= 0 ||
    !Number.isFinite(c.low)    || c.low    <= 0 ||
    !Number.isFinite(c.close)  || c.close  <= 0 ||
    !Number.isFinite(c.time)   || c.time   <= 0
  ) return false;

  // Skip candles whose timestamp is not strictly advancing
  if (prevTimeMs !== null && c.time <= prevTimeMs) return false;

  return true;
}

/**
 * Aggregate 1h candles into 2h buckets using calendar alignment.
 * Bucket start = Math.floor(time / 2h) * 2h  → always UTC-aligned.
 */
function aggregate2h(candles1h) {
  const buckets = new Map();

  for (const c of candles1h) {
    const bucket = Math.floor(c.time / TWO_HOUR_MS) * TWO_HOUR_MS;
    const ex = buckets.get(bucket);

    if (!ex) {
      buckets.set(bucket, {
        time:   bucket,
        open:   c.open,
        high:   c.high,
        low:    c.low,
        close:  c.close,
        volume: c.volume || 0
      });
    } else {
      ex.high   = Math.max(ex.high, c.high);
      ex.low    = Math.min(ex.low,  c.low);
      ex.close  = c.close;                        // last bar's close in the bucket
      ex.volume = (ex.volume || 0) + (c.volume || 0);
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

/**
 * Aggregate 1m candles into 3m buckets using calendar alignment.
 */
function aggregate3m(candles1m) {
  const buckets = new Map();

  for (const c of candles1m) {
    const bucket = Math.floor(c.time / THREE_MIN_MS) * THREE_MIN_MS;
    const ex = buckets.get(bucket);

    if (!ex) {
      buckets.set(bucket, {
        time:   bucket,
        open:   c.open,
        high:   c.high,
        low:    c.low,
        close:  c.close,
        volume: c.volume || 0
      });
    } else {
      ex.high   = Math.max(ex.high, c.high);
      ex.low    = Math.min(ex.low,  c.low);
      ex.close  = c.close;
      ex.volume = (ex.volume || 0) + (c.volume || 0);
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}

/**
 * Map raw AllTick kline_list entry to internal candle shape.
 * Timestamps stored in milliseconds throughout the system.
 */
function mapRaw(c) {
  return {
    time:   parseInt(c.timestamp) * 1000,
    open:   parseFloat(c.open_price),
    high:   parseFloat(c.high_price),
    low:    parseFloat(c.low_price),
    close:  parseFloat(c.close_price),
    volume: parseFloat(c.volume) || 0
  };
}

// ─── Core fetcher ─────────────────────────────────────────────────────────
async function _fetchFromAllTick(providerCode, klineType, fetchLimit, fromSec, toSec) {
  const payload = {
    data: {
      code:             providerCode,
      kline_type:       klineType,
      query_kline_num:  Math.min(fetchLimit, 5000), // Always required
      adjust_type:      0
    }
  };

  const hasStart = fromSec != null && fromSec !== '';
  const hasEnd   = toSec != null && toSec !== '';

  /**
   * 🛡️ AllTick Parameter Strategy:
   * AllTick often returns 400 "request data param invalid" if both start and end 
   * timestamps are provided alongside a limit. 
   * 
   * We prioritize 'end' (backward fetch) as it's the standard TradingView pattern.
   * If 'end' is present, we omit 'start'. The limit ensures we get enough bars.
   */
  if (hasEnd) {
    let ts = parseInt(toSec);
    if (ts > 100_000_000_000) ts = Math.floor(ts / 1000); // Handle ms
    payload.data.kline_timestamp_end = ts;
  } else if (hasStart) {
    // Only use start if end is missing (forward fetch)
    let ts = parseInt(fromSec);
    if (ts > 100_000_000_000) ts = Math.floor(ts / 1000); // Handle ms
    payload.data.kline_timestamp_start = ts;
  }

  const url = `${REST_URL()}/kline?token=${TOKEN()}&query=${encodeURIComponent(JSON.stringify(payload))}`;

  metrics.increment('history.api.calls');

  const res = await fetch(url, { timeout: FETCH_TIMEOUT_MS });

  if (res.status === 429) {
    metrics.increment('history.rate_limited');
    throw new Error('AllTick rate limited (429) — retry after cooldown');
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    if (body.includes('code invalid') || res.status === 600) {
      metrics.increment('history.code_invalid');
      throw new Error(`Symbol not supported by AllTick (HTTP ${res.status})`);
    }
    throw new Error(`AllTick HTTP ${res.status}: ${body.slice(0, 200)}`);
  }

  return res.json();
}

// ─── Public API ───────────────────────────────────────────────────────────
export const HistoryService = {
  /**
   * Fetch historical candles for a symbol + timeframe.
   *
   * @param {string}  symbol    - Canonical app symbol (e.g. 'XAUUSD')
   * @param {string}  timeframe - Internal timeframe ('1m','5m','1h','2h','4h','1d','1w','1M')
   * @param {number|null} fromSec - Range start (Unix seconds), null = provider default
   * @param {number|null} toSec   - Range end   (Unix seconds), null = latest
   * @param {number}  limit     - Max candles to return (capped at 2000)
   * @returns {Array<{time,open,high,low,close,volume}>} Sorted ascending, time in ms
   */
  async fetch(symbol, timeframe, fromSec = null, toSec = null, limit = 1000) {
    const clean = normalizeSymbol(symbol);
    const meta  = SYMBOL_REGISTRY[clean];

    if (!meta) {
      throw new Error(`HistoryService: unknown symbol '${symbol}'`);
    }

    const providerCode = meta.providerCode;
    const is2h = timeframe === '2h';
    const is3m = timeframe === '3m';

    // For 2h/3m we fetch 1h/1m then aggregate
    const fetchTf    = is2h ? '1h' : (is3m ? '1m' : timeframe);
    const klineType  = KLINE_TYPE[fetchTf];

    if (!klineType) {
      throw new Error(`HistoryService: unsupported timeframe '${timeframe}'`);
    }

    // Fetch more raw bars when aggregating
    const fetchLimit = (is2h || is3m) ? Math.min(limit * 3, 5000) : Math.min(limit, 5000);

    let result;
    try {
      result = await _fetchFromAllTick(providerCode, klineType, fetchLimit, fromSec, toSec);
    } catch (err) {
      metrics.increment('history.fetch.error');
      logger.error('HistoryService', 'Fetch error', { symbol, timeframe, err: err.message });
      throw err;
    }

    // If end-timestamp produced empty result, retry without it (AllTick quirk)
    if ((!result.data?.kline_list?.length) && toSec != null) {
      logger.warn('HistoryService', 'Empty result with end-ts — retrying without', { symbol, timeframe });
      metrics.increment('history.retry.no_end_ts');
      try {
        result = await _fetchFromAllTick(providerCode, klineType, fetchLimit, fromSec, null);
      } catch (retryErr) {
        metrics.increment('history.fetch.error');
        logger.error('HistoryService', 'Retry failed', { symbol, timeframe, err: retryErr.message });
        return [];
      }
    }

    if (!result.data?.kline_list?.length) {
      logger.warn('HistoryService', 'No candles returned', { symbol, timeframe, fromSec, toSec });
      return [];
    }

    // Map raw → internal shape, sort ascending
    const rawCandles = result.data.kline_list
      .map(mapRaw)
      .sort((a, b) => a.time - b.time);

    // Basic validation only — no price assertions, no wick clipping
    const validated = [];
    let prevTime = null;
    for (const c of rawCandles) {
      if (!isValidCandle(c, prevTime)) {
        metrics.increment('history.candles.skipped');
        continue;
      }
      validated.push(c);
      prevTime = c.time;
    }

    // Produce final candles
    let final = validated;
    if (is2h) final = aggregate2h(validated);
    if (is3m) final = aggregate3m(validated);

    metrics.increment('history.candles.fetched', final.length);
    logger.info('HistoryService', `Fetched ${final.length} candles`, { symbol, timeframe });

    return final;
  }
};
