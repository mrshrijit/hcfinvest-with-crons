/**
 * charting/RedisStore.js
 * ZSET-based candle storage layer.
 *
 * Key schema : candles:{SYMBOL}:{timeframe}
 * Score      : Unix timestamp in SECONDS
 * Value      : compact JSON {t,o,h,l,c,v}
 * Capacity   : 2000 bars per key
 * TTL        : 7 days (auto-refreshed on every write)
 */

import redisClient from '../services/redisClient.js';
import { logger, metrics } from './metrics.js';

const ZSET_CAP     = 2000;
const TTL_SECONDS  = 7 * 24 * 60 * 60;   // 7 days

// ─── Helpers ──────────────────────────────────────────────────────────────
function _key(symbol, timeframe) {
  return `candles:${symbol}:${timeframe}`;
}

function _encode(candle) {
  return JSON.stringify({
    t: candle.time,
    o: candle.open,
    h: candle.high,
    l: candle.low,
    c: candle.close,
    v: candle.volume ?? 0
  });
}

function _decode(raw) {
  try {
    const p = JSON.parse(raw);
    return {
      time:   p.t,
      open:   p.o,
      high:   p.h,
      low:    p.l,
      close:  p.c,
      volume: p.v ?? 0
    };
  } catch {
    return null;
  }
}

// ─── Public API ───────────────────────────────────────────────────────────
export const RedisStore = {
  /**
   * Upsert a single candle into the ZSET.
   * • Removes any existing entry at the same second (handles updates)
   * • Trims to ZSET_CAP
   * • Refreshes 7-day TTL
   */
  async push(symbol, timeframe, candle) {
    const k     = _key(symbol, timeframe);
    const score = Math.floor(candle.time / 1000);   // seconds
    const value = _encode(candle);

    try {
      const multi = redisClient.multi();
      multi.zremrangebyscore(k, score, score);
      multi.zadd(k, score, value);
      multi.zremrangebyrank(k, 0, -(ZSET_CAP + 1));
      multi.expire(k, TTL_SECONDS);
      await multi.exec();
      metrics.increment('redis.push.ok');
    } catch (err) {
      metrics.increment('redis.push.error');
      logger.error('RedisStore', 'push() failed', { symbol, timeframe, err: err.message });
    }
  },

  /**
   * Query candles in a time range (score-based ZRANGEBYSCORE).
   * fromSec / toSec are Unix seconds; pass null for open bounds.
   */
  async getRange(symbol, timeframe, fromSec, toSec, limit = 2000) {
    const k   = _key(symbol, timeframe);
    const min = fromSec != null ? String(Math.floor(fromSec)) : '-inf';
    const max = toSec   != null ? String(Math.floor(toSec))   : '+inf';

    try {
      const raw = await redisClient.zrangebyscore(k, min, max, 'LIMIT', 0, limit);
      metrics.increment('redis.read.ok');
      return raw.map(_decode).filter(Boolean);
    } catch (err) {
      metrics.increment('redis.read.error');
      logger.error('RedisStore', 'getRange() failed', { symbol, timeframe, err: err.message });
      return [];
    }
  },

  /**
   * Fetch the most recent N candles (newest last).
   */
  async getLatest(symbol, timeframe, n = 1) {
    const k = _key(symbol, timeframe);
    try {
      // ZREVRANGE returns highest scores first → reverse so result is asc
      const raw = await redisClient.zrevrange(k, 0, n - 1);
      metrics.increment('redis.read.ok');
      return raw.map(_decode).filter(Boolean).reverse();
    } catch (err) {
      metrics.increment('redis.read.error');
      logger.error('RedisStore', 'getLatest() failed', { symbol, timeframe, err: err.message });
      return [];
    }
  },

  /**
   * Convenience: return last close price for a symbol+timeframe, or null.
   */
  async getLatestClose(symbol, timeframe) {
    const bars = await this.getLatest(symbol, timeframe, 1);
    return bars.length > 0 ? bars[0].close : null;
  }
};
