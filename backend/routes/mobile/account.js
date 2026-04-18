import express from 'express';
import TradingAccount from '../../models/TradingAccount.js';
import Trade from '../../models/Trade.js';
import tradeEngine from '../../services/tradeEngine.js';
import alltickApiService from '../../services/alltickApiService.js';
import { authMiddleware } from '../../middleware/auth.js';

const router = express.Router();

/**
 * @route   GET /api/mobile/v1/accounts
 * @desc    Get all trading accounts for the user
 * @access  Private
 */
router.get('/accounts', authMiddleware, async (req, res) => {
  try {
    const accounts = await TradingAccount.find({ userId: req.user._id })
      .populate('accountTypeId', 'name leverage isDemo')
      .sort({ createdAt: -1 });

    const currentPrices = await alltickApiService.getAllPrices();
    
    // Enrich with real-time summary
    const enrichedAccounts = await Promise.all(accounts.map(async (acc) => {
      const openTrades = await Trade.find({ tradingAccountId: acc._id, status: 'OPEN' });
      const summary = await tradeEngine.getAccountSummary(acc._id, openTrades, currentPrices);
      
      return {
        id: acc._id,
        accountId: acc.accountId,
        type: acc.accountTypeId?.name || 'Standard',
        isDemo: acc.isDemo,
        leverage: acc.leverage,
        status: acc.status,
        financials: {
          balance: summary.balance,
          equity: summary.equity,
          usedMargin: summary.usedMargin,
          freeMargin: summary.freeMargin,
          floatingPnl: summary.floatingPnl,
          marginLevel: summary.marginLevel
        }
      };
    }));

    res.json({ success: true, accounts: enrichedAccounts });
  } catch (error) {
    console.error('[Mobile Account] List Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching accounts' });
  }
});

/**
 * @route   GET /api/mobile/v1/account/:accountId
 * @desc    Get real-time summary for a specific account
 * @access  Private
 */
router.get('/account/:accountId', authMiddleware, async (req, res) => {
  try {
    const account = await TradingAccount.findOne({ 
      _id: req.params.accountId, 
      userId: req.user._id 
    }).populate('accountTypeId');

    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    const openTrades = await Trade.find({ tradingAccountId: account._id, status: 'OPEN' });
    const currentPrices = await alltickApiService.getAllPrices();
    
    const summary = await tradeEngine.getAccountSummary(account._id, openTrades, currentPrices);

    res.json({
      success: true,
      account: {
        id: account._id,
        accountId: account.accountId,
        accountName: account.accountName,
        type: account.accountTypeId?.name,
        leverage: account.leverage,
        isDemo: account.isDemo,
        status: account.status,
        financials: summary
      }
    });
  } catch (error) {
    console.error('[Mobile Account] Detail Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching account summary' });
  }
});

export default router;
