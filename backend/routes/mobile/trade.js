import express from 'express';
import tradeEngine from '../../services/tradeEngine.js';
import alltickApiService from '../../services/alltickApiService.js';
import { getSymbolMetadata } from '../../config/symbols.js';
import { authMiddleware } from '../../middleware/auth.js';
import redisClient from '../../services/redisClient.js';
import TradingAccount from '../../models/TradingAccount.js';
import Trade from '../../models/Trade.js';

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

    // Verify account ownership
    const account = await TradingAccount.findOne({ _id: accountId, userId: req.user.id });
    if (!account) return res.status(404).json({ success: false, message: 'Trading account not found' });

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
      req.user.id,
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
 * @desc    Close an open trade (supports partial close)
 * @access  Private
 */
router.post('/close', authMiddleware, async (req, res) => {
  try {
    const { tradeId, quantity } = req.body;

    if (!tradeId) {
      return res.status(400).json({ success: false, message: 'Trade ID is required' });
    }

    // Fetch trade and verify ownership
    const trade = await Trade.findOne({ _id: tradeId, userId: req.user.id });
    if (!trade) return res.status(404).json({ success: false, message: 'Trade not found or access denied' });

    if (trade.status !== 'OPEN') {
      return res.status(400).json({ success: false, message: 'Trade is not open' });
    }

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
 * @desc    Modify SL/TP of an open trade with Redis locking
 * @access  Private
 */
router.post('/modify', authMiddleware, async (req, res) => {
  const { tradeId, sl, tp } = req.body;
  
  if (!tradeId) {
    return res.status(400).json({ success: false, message: 'Trade ID is required' });
  }

  // 1. Acquire Redis Lock to prevent race conditions
  const lockKey = `lock:modify_trade:${tradeId}`;
  const isLocked = await redisClient.set(lockKey, 'LOCKED', 'NX', 'EX', 2);
  if (!isLocked) {
    return res.status(429).json({ success: false, message: 'Trade is currently being modified' });
  }

  try {
    // 2. Fetch trade and verify ownership
    const tradeObj = await Trade.findOne({ _id: tradeId, userId: req.user.id });
    if (!tradeObj) return res.status(404).json({ success: false, message: 'Trade not found or access denied' });

    if (tradeObj.status !== 'OPEN') {
      return res.status(400).json({ success: false, message: 'Only open trades can be modified' });
    }

    const trade = await tradeEngine.modifyTrade(
      tradeId,
      sl !== undefined && sl !== null ? parseFloat(sl) : null,
      tp !== undefined && tp !== null ? parseFloat(tp) : null
    );

    res.json({ success: true, message: 'Trade modified successfully', trade });
  } catch (error) {
    console.error('[Mobile Trade] Modify Error:', error);
    res.status(400).json({ success: false, message: error.message });
  } finally {
    await redisClient.del(lockKey);
  }
});

/**
 * @route   POST /api/mobile/v1/trade/close-bulk
 * @desc    Close multiple trades for an account (All, Profit, or Loss)
 * @access  Private
 */
router.post('/close-bulk', authMiddleware, async (req, res) => {
  try {
    const { accountId, type } = req.body; // type: 'ALL', 'PROFIT', 'LOSS'

    if (!accountId) {
      return res.status(400).json({ success: false, message: 'Account ID is required' });
    }

    // Verify account ownership
    const account = await TradingAccount.findOne({ _id: accountId, userId: req.user.id });
    if (!account) return res.status(404).json({ success: false, message: 'Trading account not found' });

    const openTrades = await Trade.find({ tradingAccountId: accountId, status: 'OPEN', userId: req.user.id });
    if (openTrades.length === 0) {
      return res.json({ success: true, message: 'No open trades found', results: [] });
    }

    const currentPrices = await alltickApiService.getAllPrices();
    
    // Filtering and processing in parallel
    const closePromises = openTrades.map(async (trade) => {
      const price = currentPrices[trade.symbol];
      if (!price) return { tradeId: trade._id, success: false, error: 'No price available' };

      const pnl = tradeEngine.calculatePnL(trade.side, trade.openPrice, (trade.side === 'BUY' ? price.bid : price.ask), trade.quantity, trade.contractSize);
      
      if (type === 'PROFIT' && pnl <= 0) return null;
      if (type === 'LOSS' && pnl >= 0) return null;

      try {
        await tradeEngine.closeTrade(trade._id, price.bid, price.ask, 'USER');
        return { tradeId: trade._id, symbol: trade.symbol, success: true };
      } catch (err) {
        return { tradeId: trade._id, symbol: trade.symbol, success: false, error: err.message };
      }
    });

    const results = (await Promise.all(closePromises)).filter(r => r !== null);
    const successCount = results.filter(r => r.success).length;

    res.json({ 
      success: true, 
      message: `Successfully closed ${successCount} out of ${results.length} targeted trades`, 
      results 
    });
  } catch (error) {
    console.error('[Mobile Trade] Close Bulk Error:', error);
    res.status(500).json({ success: false, message: 'Error processing bulk closure' });
  }
});

/**
 * @route   GET /api/mobile/v1/trade/positions/:accountId
 * @desc    Get all open positions for an account
 */
router.get('/positions/:accountId', authMiddleware, async (req, res) => {
  try {
    const { accountId } = req.params;
    
    // Verify account ownership
    const account = await TradingAccount.findOne({ _id: accountId, userId: req.user.id });
    if (!account) return res.status(404).json({ success: false, message: 'Account not found' });

    const positions = await Trade.find({ 
      tradingAccountId: accountId, 
      status: 'OPEN',
      userId: req.user.id
    }).sort({ openedAt: -1 });

    const currentPrices = await alltickApiService.getAllPrices();
    
    const enriched = positions.map(pos => {
      const price = currentPrices[pos.symbol];
      let pnl = 0;
      if (price) {
        pnl = tradeEngine.calculatePnL(pos.side, pos.openPrice, (pos.side === 'BUY' ? price.bid : price.ask), pos.quantity, pos.contractSize);
      }
      return {
        ...pos.toObject(),
        currentPrice: price ? (pos.side === 'BUY' ? price.bid : price.ask) : pos.openPrice,
        pnl: Math.round(pnl * 100) / 100
      };
    });

    res.json({ success: true, positions: enriched });
  } catch (error) {
    console.error('[Mobile Trade] Positions Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching positions' });
  }
});

/**
 * @route   GET /api/mobile/v1/trade/pending/:accountId
 * @desc    Get all pending orders for an account
 */
router.get('/pending/:accountId', authMiddleware, async (req, res) => {
  try {
    const { accountId } = req.params;
    
    // Verify account ownership
    const account = await TradingAccount.findOne({ _id: accountId, userId: req.user.id });
    if (!account) return res.status(404).json({ success: false, message: 'Account not found' });

    const pending = await Trade.find({ 
      tradingAccountId: accountId, 
      status: 'PENDING',
      userId: req.user.id
    }).sort({ createdAt: -1 });

    res.json({ success: true, orders: pending });
  } catch (error) {
    console.error('[Mobile Trade] Pending Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching pending orders' });
  }
});

/**
 * @route   GET /api/mobile/v1/trade/estimate
 * @desc    Get estimated margin and commission for a potential trade
 * @access  Private
 */
router.get('/estimate', authMiddleware, async (req, res) => {
  try {
    const { accountId, symbol, side, quantity, leverage } = req.query;

    if (!accountId || !symbol || !side || !quantity) {
      return res.status(400).json({ success: false, message: 'Missing parameters' });
    }

    const account = await TradingAccount.findOne({ _id: accountId, userId: req.user.id });
    if (!account) return res.status(404).json({ success: false, message: 'Account not found' });

    const meta = getSymbolMetadata(symbol);
    if (!meta) return res.status(404).json({ success: false, message: 'Symbol metadata not found' });

    const prices = await alltickApiService.getLivePrice(symbol);
    if (!prices) return res.status(400).json({ success: false, message: 'Price unavailable' });

    const qty = parseFloat(quantity);
    const executionPrice = side.toUpperCase() === 'BUY' ? prices.ask : prices.bid;
    
    // 1. Calculate Required Margin
    // Formula: (Price * Quantity * ContractSize) / Leverage
    const contractSize = tradeEngine.getContractSize(meta.type);
    const effectiveLeverage = leverage ? parseInt(leverage) : (account.leverage || 100);
    const requiredMargin = (executionPrice * qty * contractSize) / effectiveLeverage;

    // 2. Calculate Estimated Commission
    const Charges = (await import('../../models/Charges.js')).default;
    const charges = await Charges.getChargesForTrade(req.user.id, symbol, meta.type, account.accountTypeId);
    
    let estimatedCommission = 0;
    if (charges.commissionType === 'fixed') {
      estimatedCommission = charges.commissionValue * qty;
    } else {
      // percentage
      estimatedCommission = (executionPrice * qty * contractSize) * (charges.commissionValue / 100);
    }

    res.json({
      success: true,
      estimation: {
        symbol,
        side,
        quantity: qty,
        executionPrice,
        requiredMargin: Math.round(requiredMargin * 100) / 100,
        estimatedCommission: Math.round(estimatedCommission * 100) / 100,
        currency: 'USD'
      }
    });

  } catch (error) {
    console.error('[Mobile Trade] Estimate Error:', error);
    res.status(500).json({ success: false, message: 'Error calculating estimation' });
  }
});

export default router;
