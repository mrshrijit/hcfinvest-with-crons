import express from 'express';
import { SYMBOL_REGISTRY, normalizeSymbol } from '../config/symbols.js';
import { HistoryService } from '../charting/HistoryService.js';
import candleEngine from '../charting/CandleEngine.js';

const router = express.Router();

/**
 * RESOLUTION_MAP
 * Maps TradingView resolutions (1, 5, 60, D, W) to internal timeframes.
 */
const RESOLUTION_MAP = {
  '1': '1m', '3': '3m', '5': '5m', '15': '15m', '30': '30m',
  '60': '1h', '240': '4h', 'D': '1d', 'W': '1w', 'M': '1M'
};

/**
 * GET /api/tv/config
 * TradingView Charting Library initial configuration.
 */
router.get('/config', (req, res) => {
  res.json({
    supports_search: true,
    supports_group_request: false,
    supports_marks: false,
    supports_timescale_marks: false,
    supports_time: true,
    exchanges: [
      { value: 'HCF', name: 'HCF Invest', desc: 'HCF Invest Market Data' }
    ],
    symbols_types: [
      { name: 'All types', value: '' },
      { name: 'Forex', value: 'forex' },
      { name: 'Crypto', value: 'crypto' },
      { name: 'Commodity', value: 'commodity' },
      { name: 'Index', value: 'index' }
    ],
    supported_resolutions: ['1', '3', '5', '15', '30', '60', '240', 'D', 'W', 'M']
  });
});

/**
 * GET /api/tv/time
 * Unix timestamp for client synchronization.
 */
router.get('/time', (req, res) => {
  res.send(Math.floor(Date.now() / 1000).toString());
});

/**
 * GET /api/tv/symbols
 * Detailed symbol information for TradingView.
 */
router.get('/symbols', (req, res) => {
  const { symbol } = req.query;
  if (!symbol) return res.status(400).send('Symbol is required');

  const clean = normalizeSymbol(symbol);
  const meta = SYMBOL_REGISTRY[clean];

  if (!meta) return res.status(404).send('Symbol not found');

  res.json({
    name: clean,
    ticker: clean,
    description: clean,
    type: meta.type || 'forex',
    session: meta.session || '24x7',
    exchange: 'HCF',
    listed_exchange: 'HCF',
    timezone: 'Etc/UTC',
    format: 'price',
    pricescale: meta.pricescale || 100000,
    minmov: 1,
    has_intraday: true,
    supported_resolutions: ['1', '3', '5', '15', '30', '60', '240', 'D', 'W', 'M'],
    has_no_volume: false,
    data_status: 'streaming'
  });
});

/**
 * GET /api/tv/history
 * Core endpoint for OHLCV data. Returns data in array-based format.
 */
router.get('/history', async (req, res) => {
  try {
    const { symbol, resolution, from, to, countback } = req.query;

    if (!symbol || !resolution || !from || !to) {
      return res.status(400).json({ s: 'error', errmsg: 'Missing required parameters' });
    }

    const clean = normalizeSymbol(symbol);
    const timeframe = RESOLUTION_MAP[resolution];

    if (!timeframe) {
      return res.status(400).json({ s: 'error', errmsg: 'Unsupported resolution' });
    }

    // Convert Unix seconds to integers
    const fromSec = parseInt(from);
    const toSec = parseInt(to);
    const limit = countback ? parseInt(countback) : 1000;

    // Fetch from history service
    const candles = await HistoryService.fetch(clean, timeframe, fromSec, toSec, limit);

    if (!candles || candles.length === 0) {
      return res.json({ s: 'no_data', nextTime: Math.floor(Date.now() / 1000) });
    }

    // Format to TradingView UDF spec
    const response = {
      s: 'ok',
      t: [], // time (seconds)
      o: [], // open
      h: [], // high
      l: [], // low
      c: [], // close
      v: []  // volume
    };

    candles.forEach(c => {
      response.t.push(Math.floor(c.time / 1000));
      response.o.push(c.open);
      response.h.push(c.high);
      response.l.push(c.low);
      response.c.push(c.close);
      response.v.push(c.volume || 0);
    });

    res.json(response);

  } catch (error) {
    console.error('[TV Datafeed] History Error:', error.message);
    res.status(500).json({ s: 'error', errmsg: 'Internal server error' });
  }
});

/**
 * GET /api/tv/search
 * Simple symbol search functionality.
 */
router.get('/search', (req, res) => {
  const { query, type, exchange, limit } = req.query;
  const searchLimit = limit ? parseInt(limit) : 30;
  
  const results = Object.keys(SYMBOL_REGISTRY)
    .filter(s => s.includes(query.toUpperCase()))
    .slice(0, searchLimit)
    .map(s => {
      const meta = SYMBOL_REGISTRY[s];
      return {
        symbol: s,
        full_name: s,
        description: s,
        exchange: 'HCF',
        type: meta.type || 'forex',
        ticker: s
      };
    });

  res.json(results);
});

export default router;
