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

/**
 * @route   GET /api/mobile/v1/market/info/:symbol
 * @desc    Get detailed symbol specification
 * @access  Private
 */
router.get('/info/:symbol', authMiddleware, async (req, res) => {
  try {
    const { symbol } = req.params;
    const meta = SYMBOL_REGISTRY[symbol];
    
    if (!meta) {
      return res.status(404).json({ success: false, message: 'Symbol not found' });
    }

    const currentPrices = await alltickApiService.getLivePrice(symbol);

    res.json({
      success: true,
      info: {
        symbol,
        name: meta.description || symbol,
        type: meta.type,
        pricescale: meta.pricescale,
        minmove: meta.minmove,
        session: meta.session,
        timezone: meta.timezone,
        has_intraday: true,
        supported_resolutions: ['1', '5', '15', '30', '60', '240', 'D', 'W', 'M'],
        currentPrice: currentPrices
      }
    });
  } catch (error) {
    console.error('[Mobile Market] Info Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching symbol info' });
  }
});

/**
 * @route   POST /api/mobile/v1/market/chart-layout
 * @desc    Save or update TradingView chart layout for a symbol
 * @access  Private
 */
router.post('/chart-layout', authMiddleware, async (req, res) => {
  try {
    const { symbol, layoutData } = req.body;
    const userId = req.user.id || req.user._id;

    if (!symbol || !layoutData) {
      return res.status(400).json({ success: false, message: 'Symbol and layoutData are required' });
    }

    const ChartLayout = (await import('../../models/ChartLayout.js')).default;

    // Upsert logic: Update if exists, otherwise create
    const layout = await ChartLayout.findOneAndUpdate(
      { userId, symbol: symbol.toUpperCase() },
      { layoutData, updatedAt: new Date() },
      { new: true, upsert: true }
    );

    res.json({ success: true, message: 'Chart layout saved successfully', data: layout });
  } catch (error) {
    console.error('[Mobile Market] Save Chart Layout Error:', error);
    res.status(500).json({ success: false, message: 'Error saving chart layout' });
  }
});

/**
 * @route   GET /api/mobile/v1/market/chart-layout
 * @desc    Load TradingView chart layout for a symbol
 * @access  Private
 */
router.get('/chart-layout', authMiddleware, async (req, res) => {
  try {
    const { symbol } = req.query;
    const userId = req.user.id || req.user._id;

    if (!symbol) {
      return res.status(400).json({ success: false, message: 'Symbol query parameter is required' });
    }

    const ChartLayout = (await import('../../models/ChartLayout.js')).default;
    const layout = await ChartLayout.findOne({ userId, symbol: symbol.toUpperCase() });

    res.json({ 
      success: true, 
      layoutData: layout ? layout.layoutData : null 
    });
  } catch (error) {
    console.error('[Mobile Market] Load Chart Layout Error:', error);
    res.status(500).json({ success: false, message: 'Error loading chart layout' });
  }
});

export default router;
