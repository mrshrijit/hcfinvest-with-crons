import express from 'express';
import { SYMBOL_REGISTRY } from '../../config/symbols.js';
import alltickApiService from '../../services/alltickApiService.js';
import { HistoryService } from '../../charting/HistoryService.js';
import { authMiddleware } from '../../middleware/auth.js';

const router = express.Router();

/**
 * @route   GET /api/mobile/v1/market/symbols
 * @desc    Get all tradable symbols with real-time prices
 * @access  Private
 */
router.get('/symbols', authMiddleware, async (req, res) => {
  try {
    const currentPrices = await alltickApiService.getAllPrices();
    
    const symbols = Object.entries(SYMBOL_REGISTRY).map(([symbol, meta]) => {
      const price = currentPrices[symbol];
      return {
        symbol,
        type: meta.type,
        pricescale: meta.pricescale,
        session: meta.session,
        price: price ? {
          bid: price.bid,
          ask: price.ask,
          last: price.last,
          mid: price.mid,
          tickMs: price.tickMs
        } : null
      };
    });

    res.json({ success: true, symbols });
  } catch (error) {
    console.error('[Mobile Market] Symbols Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching symbols' });
  }
});

/**
 * @route   GET /api/mobile/v1/market/candles
 * @desc    Get historical OHLCV data for charts
 * @access  Private
 */
router.get('/candles', authMiddleware, async (req, res) => {
  try {
    const { symbol, resolution, from, to, limit } = req.query;

    if (!symbol || !resolution) {
      return res.status(400).json({ success: false, message: 'Symbol and resolution are required' });
    }

    const fromSec = from ? parseInt(from) : null;
    const toSec = to ? parseInt(to) : Math.floor(Date.now() / 1000);
    const requestLimit = limit ? Math.min(parseInt(limit), 2000) : 1000;

    // Standard resolution mapping for mobile
    const resolutionMap = {
      '1': '1m', '5': '5m', '15': '15m', '30': '30m',
      '60': '1h', '240': '4h', 'D': '1d', 'W': '1w', 'M': '1m'
    };
    const timeframe = resolutionMap[resolution] || resolution;

    const candles = await HistoryService.fetch(symbol, timeframe, fromSec, toSec, requestLimit);

    res.json({
      success: true,
      symbol,
      timeframe,
      candles
    });
  } catch (error) {
    console.error('[Mobile Market] Candles Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching candle data' });
  }
});

export default router;
