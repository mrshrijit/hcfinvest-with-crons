import express from 'express';
import mongoose from 'mongoose';
import Trade from '../../models/Trade.js';
import alltickApiService from '../../services/alltickApiService.js';
import tradeEngine from '../../services/tradeEngine.js';
import { authMiddleware } from '../../middleware/auth.js';

const router = express.Router();

/**
 * @route   GET /api/mobile/v1/history/positions
 * @desc    Get current open positions with real-time PnL
 * @access  Private
 */
router.get('/positions', authMiddleware, async (req, res) => {
  try {
    const { accountId } = req.query;
    const filter = { userId: req.user._id, status: 'OPEN' };
    if (accountId) filter.tradingAccountId = accountId;

    const positions = await Trade.find(filter).sort({ openedAt: -1 });
    const currentPrices = await alltickApiService.getAllPrices();

    const enrichedPositions = positions.map(trade => {
      const targetSym = tradeEngine.normalizeSymbol(trade.symbol);
      const prices = currentPrices[targetSym] || currentPrices[trade.symbol];
      
      let currentFloatingPnl = 0;
      if (prices) {
        currentFloatingPnl = tradeEngine.calculateFloatingPnl(trade, prices.bid, prices.ask, prices.rawBid, prices.rawAsk);
      }

      return {
        ...trade.toObject(),
        currentPrice: prices ? (trade.side === 'BUY' ? prices.bid : prices.ask) : trade.openPrice,
        floatingPnl: currentFloatingPnl
      };
    });

    res.json({ success: true, positions: enrichedPositions });
  } catch (error) {
    console.error('[Mobile History] Positions Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching positions' });
  }
});

/**
 * @route   GET /api/mobile/v1/history/orders
 * @desc    Get pending/limit orders
 * @access  Private
 */
router.get('/orders', authMiddleware, async (req, res) => {
  try {
    const { accountId } = req.query;
    const filter = { userId: req.user._id, status: 'PENDING' };
    if (accountId) filter.tradingAccountId = accountId;

    const orders = await Trade.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, orders });
  } catch (error) {
    console.error('[Mobile History] Orders Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching orders' });
  }
});

/**
 * @route   GET /api/mobile/v1/history/history
 * @desc    Get paginated closed trade history with filtering
 * @access  Private
 */
router.get('/history', authMiddleware, async (req, res) => {
  try {
    const { accountId, limit = 50, offset = 0, from, to, symbol } = req.query;

    // 1. Validate accountId (Required)
    if (!accountId) {
      return res.status(400).json({ success: false, message: 'accountId is required' });
    }

    if (!mongoose.Types.ObjectId.isValid(accountId)) {
      return res.status(400).json({ success: false, message: 'Invalid accountId format' });
    }

    // 2. Build Filter
    const filter = { 
      userId: req.user._id, 
      tradingAccountId: accountId,
      status: 'CLOSED' 
    };

    if (symbol) {
      filter.symbol = symbol;
    }

    // Date filtering
    if (from || to) {
      filter.closedAt = {};
      if (from) filter.closedAt.$gte = new Date(from);
      if (to) filter.closedAt.$lte = new Date(to);
    }

    // 3. Fetch Data with Pagination
    const totalCount = await Trade.countDocuments(filter);
    
    const history = await Trade.find(filter)
      .sort({ closedAt: -1 })
      .skip(parseInt(offset))
      .limit(parseInt(limit));

    // 4. Map to Expected Shape
    const trades = history.map(t => ({
      _id: t._id,
      symbol: t.symbol,
      side: t.side,
      quantity: Number(t.quantity || 0),
      openPrice: Number(t.openPrice || 0),
      closePrice: Number(t.closePrice || 0),
      pnl: Number(t.realizedPnl || 0),
      sl: Number(t.sl || t.stopLoss || 0),
      tp: Number(t.tp || t.takeProfit || 0),
      closedAt: t.closedAt
    }));

    // 5. Response
    res.json({ 
      success: true, 
      trades,
      totalCount
    });
  } catch (error) {
    console.error('[Mobile History] History Error:', error);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
});

export default router;
