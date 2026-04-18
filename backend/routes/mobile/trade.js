import express from 'express';
import tradeEngine from '../../services/tradeEngine.js';
import alltickApiService from '../../services/alltickApiService.js';
import { getSymbolMetadata } from '../../config/symbols.js';
import { authMiddleware } from '../../middleware/auth.js';

const router = express.Router();

/**
 * @route   POST /api/mobile/v1/trade/open
 * @desc    Open a new market or pending trade
 * @access  Private
 */
router.post('/open', authMiddleware, async (req, res) => {
  try {
    const { 
      accountId, 
      symbol, 
      side, 
      orderType, 
      quantity, 
      sl, 
      tp, 
      leverage, 
      pendingPrice 
    } = req.body;

    if (!accountId || !symbol || !side || !orderType || !quantity) {
      return res.status(400).json({ success: false, message: 'Missing required trade parameters' });
    }

    // Get metadata for segment
    const meta = getSymbolMetadata(symbol);
    const segment = meta ? meta.type.toUpperCase() : 'FOREX';

    // Get current market prices
    const prices = await alltickApiService.getLivePrice(symbol);
    if (!prices && orderType === 'MARKET') {
      return res.status(400).json({ success: false, message: 'Market is closed or price unavailable' });
    }

    const bid = prices?.bid || 0;
    const ask = prices?.ask || 0;

    const trade = await tradeEngine.openTrade(
      req.user._id,
      accountId,
      symbol,
      segment,
      side,
      orderType.toUpperCase(),
      parseFloat(quantity),
      bid,
      ask,
      sl ? parseFloat(sl) : null,
      tp ? parseFloat(tp) : null,
      leverage,
      pendingPrice ? parseFloat(pendingPrice) : null
    );

    res.json({ success: true, message: 'Trade executed successfully', trade });
  } catch (error) {
    console.error('[Mobile Trade] Open Error:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

/**
 * @route   POST /api/mobile/v1/trade/close
 * @desc    Close an open trade
 * @access  Private
 */
router.post('/close', authMiddleware, async (req, res) => {
  try {
    const { tradeId, quantity } = req.body;

    if (!tradeId) {
      return res.status(400).json({ success: false, message: 'Trade ID is required' });
    }

    // Need current price to close
    const Trade = (await import('../../models/Trade.js')).default;
    const trade = await Trade.findById(tradeId);
    if (!trade) return res.status(404).json({ success: false, message: 'Trade not found' });

    const prices = await alltickApiService.getLivePrice(trade.symbol);
    if (!prices) {
      return res.status(400).json({ success: false, message: 'Market is closed or price unavailable' });
    }

    const result = await tradeEngine.closeTrade(
      tradeId,
      prices.bid,
      prices.ask,
      'USER',
      null, // adminId
      null, // rawBid
      null, // rawAsk
      quantity ? parseFloat(quantity) : null
    );

    res.json({ success: true, message: 'Trade closed successfully', result });
  } catch (error) {
    console.error('[Mobile Trade] Close Error:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

/**
 * @route   POST /api/mobile/v1/trade/modify
 * @desc    Modify SL/TP of an open trade
 * @access  Private
 */
router.post('/modify', authMiddleware, async (req, res) => {
  try {
    const { tradeId, sl, tp } = req.body;

    if (!tradeId) {
      return res.status(400).json({ success: false, message: 'Trade ID is required' });
    }

    const trade = await tradeEngine.modifyTrade(
      tradeId,
      sl !== undefined ? parseFloat(sl) : null,
      tp !== undefined ? parseFloat(tp) : null
    );

    res.json({ success: true, message: 'Trade modified successfully', trade });
  } catch (error) {
    console.error('[Mobile Trade] Modify Error:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

export default router;
