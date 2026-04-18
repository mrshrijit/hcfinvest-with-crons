import express from 'express';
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
 * @route   GET /api/mobile/v1/history/closed
 * @desc    Get closed trade history
 * @access  Private
 */
router.get('/history', authMiddleware, async (req, res) => {
  try {
    const { accountId, limit = 50, skip = 0 } = req.query;
    const filter = { userId: req.user._id, status: 'CLOSED' };
    if (accountId) filter.tradingAccountId = accountId;

    const history = await Trade.find(filter)
      .sort({ closedAt: -1 })
      .skip(parseInt(skip))
      .limit(parseInt(limit));

    res.json({ success: true, history });
  } catch (error) {
    console.error('[Mobile History] History Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching history' });
  }
});

export default router;
