import express from 'express';
import TradingAccount from '../../models/TradingAccount.js';
import Trade from '../../models/Trade.js';
import tradeEngine from '../../services/tradeEngine.js';
import alltickApiService from '../../services/alltickApiService.js';
import { authMiddleware } from '../../middleware/auth.js';

const router = express.Router();

/**
 * @route   GET /api/mobile/v1/accounts/
 * @desc    Get all trading accounts for the user
 * @access  Private
 */
router.get('/', authMiddleware, async (req, res) => {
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

/**
 * @route   POST /api/mobile/v1/accounts/demo
 * @desc    Create a new demo account
 * @access  Private
 */
router.post('/demo', authMiddleware, async (req, res) => {
  try {
    const { accountTypeId, pin } = req.body;
    const userId = req.user._id;

    if (!accountTypeId) {
      return res.status(400).json({ success: false, message: 'Account type ID is required' });
    }

    if (!pin || pin.length !== 4 || !/^\d{4}$/.test(pin)) {
      return res.status(400).json({ success: false, message: 'PIN must be exactly 4 digits' });
    }

    const AccountType = (await import('../../models/AccountType.js')).default;
    const accountType = await AccountType.findById(accountTypeId);
    
    if (!accountType || !accountType.isActive || !accountType.isDemo) {
      return res.status(400).json({ success: false, message: 'Invalid or inactive demo account type' });
    }

    const Wallet = (await import('../../models/Wallet.js')).default;
    let wallet = await Wallet.findOne({ userId });
    if (!wallet) {
      wallet = new Wallet({ userId, balance: 0 });
      await wallet.save();
    }

    const accountId = await TradingAccount.generateAccountId();
    const initialBalance = accountType.demoBalance || 10000;

    const tradingAccount = new TradingAccount({
      userId,
      accountTypeId,
      accountId,
      pin,
      balance: initialBalance,
      credit: 0,
      leverage: accountType.leverage,
      exposureLimit: accountType.exposureLimit,
      isDemo: true
    });

    await tradingAccount.save();

    const Transaction = (await import('../../models/Transaction.js')).default;
    await Transaction.create({
      userId,
      type: 'Demo_Credit',
      amount: initialBalance,
      paymentMethod: 'System',
      tradingAccountId: tradingAccount._id,
      tradingAccountName: tradingAccount.accountId,
      status: 'Completed',
      transactionRef: `DEMO${Date.now()}`,
      notes: 'Non-refundable demo account credit'
    });

    res.status(201).json({
      success: true,
      message: `Demo account created with $${initialBalance}`,
      account: {
        id: tradingAccount._id,
        accountId: tradingAccount.accountId,
        balance: tradingAccount.balance,
        leverage: tradingAccount.leverage,
        status: tradingAccount.status,
        isDemo: true
      }
    });
  } catch (error) {
    console.error('[Mobile Account] Create Demo Error:', error);
    res.status(500).json({ success: false, message: 'Error creating demo account' });
  }
});

/**
 * @route   POST /api/mobile/v1/accounts/real
 * @desc    Submit a request for a new real account
 * @access  Private
 */
router.post('/real', authMiddleware, async (req, res) => {
  try {
    const { accountTypeId, pin } = req.body;
    const userId = req.user._id;

    if (!accountTypeId) {
      return res.status(400).json({ success: false, message: 'Account type ID is required' });
    }

    if (!pin || pin.length !== 4 || !/^\d{4}$/.test(pin)) {
      return res.status(400).json({ success: false, message: 'PIN must be exactly 4 digits' });
    }

    const AccountType = (await import('../../models/AccountType.js')).default;
    const accountType = await AccountType.findById(accountTypeId);
    
    if (!accountType || !accountType.isActive || accountType.isDemo) {
      return res.status(400).json({ success: false, message: 'Invalid or inactive real account type' });
    }

    const Wallet = (await import('../../models/Wallet.js')).default;
    let wallet = await Wallet.findOne({ userId });
    if (!wallet) {
      wallet = new Wallet({ userId, balance: 0 });
      await wallet.save();
    }

    const accountId = await TradingAccount.generateAccountId();

    const tradingAccount = new TradingAccount({
      userId,
      accountTypeId,
      accountId,
      pin,
      balance: 0,
      credit: 0,
      leverage: accountType.leverage,
      exposureLimit: accountType.exposureLimit,
      isDemo: false
    });

    await tradingAccount.save();

    res.status(201).json({
      success: true,
      message: 'Real account created successfully',
      account: {
        id: tradingAccount._id,
        accountId: tradingAccount.accountId,
        balance: tradingAccount.balance,
        leverage: tradingAccount.leverage,
        status: tradingAccount.status,
        isDemo: false
      }
    });
  } catch (error) {
    console.error('[Mobile Account] Create Real Error:', error);
    res.status(500).json({ success: false, message: 'Error creating real account' });
  }
});

export default router;
