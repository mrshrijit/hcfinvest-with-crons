/**
 * routes/mobileTvDatafeed.js
 *
 * Production-Grade TradingView UDF (Universal Data Feed) API
 * Mounted at: /api/mobile/v1/tv/
 *
 * Endpoints (strict TradingView UDF Protocol):
 *   GET /config    → Library configuration
 *   GET /time      → Server time (Unix seconds, plain text)
 *   GET /symbols   → Symbol metadata
 *   GET /history   → OHLCV candle data
 *   GET /search    → Symbol search
 *
 * This router is intentionally PUBLIC (no auth middleware) so that the
 * TradingView charting library inside the WebView can call it directly.
 * The user's JWT is passed as a query param (?token=...) and validated
 * on the /history endpoint only to prevent unauthenticated data abuse.
 */

import express from 'express';
import jwt from 'jsonwebtoken';
import { SYMBOL_REGISTRY, normalizeSymbol } from '../config/symbols.js';
import { HistoryService } from '../charting/HistoryService.js';
import candleEngine from '../charting/CandleEngine.js';
import { RedisStore } from '../charting/RedisStore.js';

const router = express.Router();

// ─── Resolution Map: TV string → internal timeframe ───────────────────────
const RESOLUTION_MAP = {
  '1':   '1m',  '3':   '3m',  '5':   '5m',
  '15':  '15m', '30':  '30m', '60':  '1h',
  '120': '2h',  '240': '4h',
  'D':   '1d',  '1D':  '1d',
  'W':   '1w',  '1W':  '1w',
  'M':   '1M',  '1M':  '1M'
};

const TIMEFRAME_MS = {
  '1m':  60_000,    '3m':  180_000,   '5m':  300_000,
  '15m': 900_000,   '30m': 1_800_000, '1h':  3_600_000,
  '2h':  7_200_000, '4h':  14_400_000,'1d':  86_400_000,
  '1w':  604_800_000, '1M': 2_592_000_000
};

const SUPPORTED_RESOLUTIONS = ['1', '3', '5', '15', '30', '60', '240', 'D', 'W', 'M'];

// ─── CORS: Allow the mobile WebView origin ────────────────────────────────
router.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// ─── Optional JWT validation helper ──────────────────────────────────────
// Returns true if valid, false if missing/invalid.
// We make this SOFT — chart still renders, history just returns no_data on abuse.
function isValidToken(token) {
  if (!token) return false;
  try {
    jwt.verify(token, process.env.JWT_SECRET);
    return true;
  } catch {
    return false;
  }
}

// ─────────────────────────────────────────────────────────────────────────
// 1. GET /api/mobile/v1/tv/config
//    Returns the datafeed capabilities to the TradingView library.
// ─────────────────────────────────────────────────────────────────────────
router.get('/config', (req, res) => {
  res.json({
    supported_resolutions: SUPPORTED_RESOLUTIONS,
    supports_search: true,
    supports_group_request: false,
    supports_marks: false,
    supports_timescale_marks: false,
    supports_time: true,
    exchanges: [
      { value: 'HCF', name: 'HCF Invest', desc: 'HCF Invest Live Market Data' }
    ],
    symbols_types: [
      { name: 'All types',  value: '' },
      { name: 'Forex',      value: 'forex' },
      { name: 'Crypto',     value: 'crypto' },
      { name: 'Commodity',  value: 'commodity' },
      { name: 'Index',      value: 'index' }
    ]
  });
});

// ─────────────────────────────────────────────────────────────────────────
// 2. GET /api/mobile/v1/tv/time
//    Returns server time in UNIX seconds as plain text.
//    CRITICAL: TradingView expects a raw number string, NOT a JSON object.
// ─────────────────────────────────────────────────────────────────────────
router.get('/time', (req, res) => {
  res.setHeader('Content-Type', 'text/plain');
  res.send(Math.floor(Date.now() / 1000).toString());
});

// ─────────────────────────────────────────────────────────────────────────
// 3. GET /api/mobile/v1/tv/symbols?symbol=XAUUSD
//    Returns full symbol metadata needed to render the chart correctly.
// ─────────────────────────────────────────────────────────────────────────
router.get('/symbols', (req, res) => {
  const { symbol } = req.query;

  if (!symbol) {
    return res.status(400).json({ s: 'error', errmsg: 'symbol is required' });
  }

  const clean = normalizeSymbol(symbol);
  const meta  = SYMBOL_REGISTRY[clean];

  if (!meta) {
    return res.status(404).json({ s: 'error', errmsg: `Symbol "${clean}" not found` });
  }

  res.json({
    name:              clean,
    ticker:            clean,
    description:       `${clean} — HCF Invest`,
    type:              meta.type || 'forex',
    session:           '24x7', // Use 24x7 to prevent TV from silently dropping RT updates
    timezone:          'Etc/UTC',
    exchange:          'HCF',
    listed_exchange:   'HCF',
    format:            'price',
    pricescale:        meta.pricescale || 100000,
    minmov:            meta.minmove || 1,
    pip_value:         meta.pipValue || (1 / (meta.pricescale || 100000)),
    has_intraday:      true,
    intraday_multipliers: ['1', '3', '5', '15', '30', '60', '120', '240'],
    has_daily:         true,
    has_weekly_and_monthly: true,
    supported_resolutions: SUPPORTED_RESOLUTIONS,
    volume_precision:  2,
    data_status:       'streaming',
    has_no_volume:     false
  });

});

// ─────────────────────────────────────────────────────────────────────────
// 4. GET /api/mobile/v1/tv/history
//    The most critical endpoint. Returns OHLCV data in UDF array format.
//    Query params: symbol, resolution, from, to, countback
//    Validates the user's JWT passed as ?token=xxx
// ─────────────────────────────────────────────────────────────────────────
router.get('/history', async (req, res) => {
  const { symbol, resolution, from, to, countback, token, accountId } = req.query;


  // ── Param validation ──────────────────────────────────────────────────
  if (!symbol || !resolution || !from || !to) {
    console.error('[MobileTV] Missing params:', { symbol, resolution, from, to });
    return res.json({ s: 'error', errmsg: 'symbol, resolution, from, to are required' });
  }

  console.log(`[MobileTV] History request: ${symbol} (${resolution}) range: ${from} -> ${to} limit: ${countback} account: ${accountId}`);


  // ── Token gate (soft) ─────────────────────────────────────────────────
  if (!isValidToken(token)) {
    console.warn('[MobileTV] Invalid or missing token for history request');
    // Return no_data instead of 401 so TV doesn't crash, just shows empty chart
    return res.json({ s: 'no_data' });
  }

  const clean     = normalizeSymbol(symbol);
  const timeframe = RESOLUTION_MAP[resolution];

  if (!timeframe) {
    return res.json({ s: 'error', errmsg: `Unsupported resolution: ${resolution}` });
  }

  if (!SYMBOL_REGISTRY[clean]) {
    return res.json({ s: 'error', errmsg: `Unknown symbol: ${clean}` });
  }

  const tfMs    = TIMEFRAME_MS[timeframe] || 60_000;
  const fromSec = parseInt(from,      10);
  const toSec   = parseInt(to,        10);
  const limit   = countback ? Math.min(parseInt(countback, 10), 2000) : 1000;

  try {
    let candles = await HistoryService.fetch(clean, timeframe, fromSec, toSec, limit);

    // Apply markup if accountId is provided (Retail Charting)
    if (accountId && accountId !== 'undefined' && candles && candles.length > 0) {
      try {
        const Charges = (await import('../models/Charges.js')).default;
        const TradingAccount = (await import('../models/TradingAccount.js')).default;
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const account = await TradingAccount.findOne({ _id: accountId, userId: decoded.id });
        
        if (account) {
          const meta = SYMBOL_REGISTRY[clean] || {};
          const charges = await Charges.getChargesForTrade(decoded.id, clean, meta.type, account.accountTypeId, account._id);
          const markup = charges.spreadValue || 0;

          if (markup > 0) {
             const shift = (markup / 2);
             candles = candles.map(c => ({
               ...c,
               open: Number(c.open) - shift,
               high: Number(c.high) - shift,
               low: Number(c.low) - shift,
               close: Number(c.close) - shift
             }));
          }

        }
      } catch (err) {
        console.error('[MobileTV] Markup application failed:', err.message);
      }
    }


    if (!candles || candles.length === 0) {
      console.warn(`[MobileTV] No candles returned from HistoryService for ${clean} ${timeframe}`);
      return res.json({ s: 'no_data' });
    }

    console.log(`[MobileTV] Fetched ${candles.length} candles for ${clean}. Applying markups...`);

    // Sort ascending
    candles.sort((a, b) => a.time - b.time);

    // Strip the current open bucket — TV treats history bars as CLOSED
    const currentBucket = Math.floor(Date.now() / tfMs) * tfMs;
    while (candles.length > 0 && candles[candles.length - 1].time >= currentBucket) {
      candles.pop();
    }

    if (candles.length === 0) {
      return res.json({ s: 'no_data' });
    }

    // Build UDF array response format
    const t = [], o = [], h = [], l = [], c = [], v = [];

    for (const candle of candles) {
      // Ensure time is in SECONDS for TradingView UDF
      const timeSec = candle.time > 10_000_000_000
        ? Math.floor(candle.time / 1000)
        : Math.floor(candle.time);

      t.push(timeSec);
      o.push(Number(candle.open));
      h.push(Number(candle.high));
      l.push(Number(candle.low));
      c.push(Number(candle.close));
      v.push(Number(candle.volume) || 0);
    }

    return res.json({ s: 'ok', t, o, h, l, c, v });

  } catch (err) {
    console.error('[MobileTV] /history error:', err.message);
    return res.json({ s: 'error', errmsg: 'Internal server error' });
  }
});

// ─────────────────────────────────────────────────────────────────────────
// 5. GET /api/mobile/v1/tv/search?query=XAU&type=&exchange=&limit=30
//    Symbol search for the TradingView search bar.
// ─────────────────────────────────────────────────────────────────────────
router.get('/search', (req, res) => {
  const { query = '', type = '', exchange = '', limit = '30' } = req.query;
  const searchLimit = Math.min(parseInt(limit, 10) || 30, 100);
  const upperQuery  = query.toUpperCase();

  const results = Object.entries(SYMBOL_REGISTRY)
    .filter(([sym, meta]) => {
      const matchesQuery = sym.includes(upperQuery) || upperQuery === '';
      const matchesType  = !type    || meta.type === type;
      const matchesExch  = !exchange || exchange === 'HCF';
      return matchesQuery && matchesType && matchesExch;
    })
    .slice(0, searchLimit)
    .map(([sym, meta]) => ({
      symbol:      sym,
      full_name:   sym,
      description: `${sym}`,
      exchange:    'HCF',
      type:        meta.type || 'forex',
      ticker:      sym
    }));

  res.json(results);
});

// ─────────────────────────────────────────────────────────────────────────
// 6. GET /api/mobile/v1/tv/current-candle?symbol=XAUUSD&resolution=60
//    Returns the live in-progress bar for WebSocket bootstrap.
//    Used by the mobile-chart.html to seed the real-time candle.
// ─────────────────────────────────────────────────────────────────────────
router.get('/current-candle', async (req, res) => {
  const { symbol, resolution, accountId, token } = req.query;


  if (!symbol || !resolution) {
    return res.status(400).json({ success: false, message: 'symbol and resolution required' });
  }

  const clean     = normalizeSymbol(symbol);
  const timeframe = RESOLUTION_MAP[resolution] || '1m';

  // Primary: CandleEngine in-memory (sub-ms)
  let bar = candleEngine.getCurrentBar(clean, timeframe);
  
  if (!bar) {
    // Fallback: Redis (survives engine restarts)
    try {
      const redisCandles = await RedisStore.getLatest(clean, timeframe, 1);
      if (redisCandles.length > 0) {
        bar = { ...redisCandles[0], isClosed: false };
      }
    } catch (err) {
      console.error('[MobileTV] /current-candle Redis fallback error:', err.message);
    }
  }

  if (bar && accountId && accountId !== 'undefined' && token) {
    try {
      const Charges = (await import('../models/Charges.js')).default;
      const TradingAccount = (await import('../models/TradingAccount.js')).default;
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const account = await TradingAccount.findOne({ _id: accountId, userId: decoded.id });
      
      if (account) {
        const meta = SYMBOL_REGISTRY[clean] || {};
        const charges = await Charges.getChargesForTrade(decoded.id, clean, meta.type, account.accountTypeId, account._id);
        const markup = charges.spreadValue || 0;

        if (markup > 0) {
          const shift = (markup / 2);
          bar = {
            ...bar,
            open: Number(bar.open) - shift,
            high: Number(bar.high) - shift,
            low: Number(bar.low) - shift,
            close: Number(bar.close) - shift
          };
        }

      }
    } catch (err) {
      console.error('[MobileTV] Current candle markup failed:', err.message);
    }
  }

  return res.json({ success: true, candle: bar });

});

export default router;
