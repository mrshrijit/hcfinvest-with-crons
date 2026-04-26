import express from 'express';
import { authMiddleware } from '../../middleware/auth.js';
import MasterTrader from '../../models/MasterTrader.js';
import CopyFollower from '../../models/CopyFollower.js';
import CopyTrade from '../../models/CopyTrade.js';
import CopySettings from '../../models/CopySettings.js';
import TradingAccount from '../../models/TradingAccount.js';
import Trade from '../../models/Trade.js';
import copyTradingEngine from '../../services/copyTradingEngine.js';
import mongoose from 'mongoose';

const router = express.Router();

/**
 * @route   GET /api/mobile/v1/copy/masters
 * @desc    Get active public master traders for marketplace
 */
router.get('/masters', authMiddleware, async (req, res) => {
  try {
    const masters = await MasterTrader.find({
      status: 'ACTIVE',
      visibility: 'PUBLIC'
    })
    .populate('userId', 'firstName lastName avatar')
    .select('-pendingCommission -totalCommissionEarned -totalCommissionWithdrawn')
    .sort({ 'stats.totalFollowers': -1 });

    res.json({ success: true, masters });
  } catch (error) {
    console.error('[Mobile Copy] Get Masters Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching master traders' });
  }
});

/**
 * @route   GET /api/mobile/v1/copy/master/:id
 * @desc    Get detailed master trader stats and performance
 */
router.get('/master/:id', authMiddleware, async (req, res) => {
  try {
    const master = await MasterTrader.findById(req.params.id)
      .populate('userId', 'firstName lastName avatar')
      .select('-pendingCommission -totalCommissionEarned -totalCommissionWithdrawn');

    if (!master) {
      return res.status(404).json({ success: false, message: 'Master trader not found' });
    }

    // Get recent trades for performance visualization (last 20)
    const recentTrades = await Trade.find({
      tradingAccountId: master.tradingAccountId,
      status: 'CLOSED'
    })
    .sort({ closedAt: -1 })
    .limit(20);

    res.json({ 
      success: true, 
      master,
      performance: {
        recentTrades,
        symbolBreakdown: master.stats?.symbolBreakdown || []
      }
    });
  } catch (error) {
    console.error('[Mobile Copy] Master Detail Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching master details' });
  }
});

/**
 * @route   POST /api/mobile/v1/copy/follow
 * @desc    Follow a master trader with mobile-specific configuration
 */
router.post('/follow', authMiddleware, async (req, res) => {
  try {
    const { masterId, followerAccountId, copyMode, copyValue, maxLotSize, maxDailyLoss } = req.body;
    const userId = req.user._id;

    const settings = await CopySettings.getSettings();
    if (!settings.isEnabled || !settings.allowNewFollowers) {
      return res.status(400).json({ success: false, message: 'Copy trading is currently disabled' });
    }

    const master = await MasterTrader.findById(masterId);
    if (!master || master.status !== 'ACTIVE') {
      return res.status(400).json({ success: false, message: 'Master trader not available' });
    }

    const followerAccount = await TradingAccount.findOne({ _id: followerAccountId, userId });
    if (!followerAccount || followerAccount.status !== 'Active') {
      return res.status(400).json({ success: false, message: 'Invalid or inactive trading account' });
    }

    // Check if already following
    const existing = await CopyFollower.findOne({
      followerId: userId,
      masterId,
      status: { $in: ['ACTIVE', 'PAUSED'] }
    });

    if (existing) {
      return res.status(400).json({ success: false, message: 'You are already following this master' });
    }

    // Validate copy mode
    const validModes = ['FIXED_LOT', 'BALANCE_BASED', 'EQUITY_BASED', 'MULTIPLIER', 'AUTO'];
    if (!validModes.includes(copyMode)) {
      return res.status(400).json({ success: false, message: 'Invalid copy mode' });
    }

    const follower = await CopyFollower.create({
      followerId: userId,
      masterId,
      followerAccountId,
      copyMode,
      copyValue,
      maxLotSize: maxLotSize || 10,
      maxDailyLoss: maxDailyLoss || null,
      status: 'ACTIVE'
    });

    master.stats.totalFollowers += 1;
    master.stats.activeFollowers += 1;
    await master.save();

    res.status(201).json({ success: true, message: 'Successfully following master', data: follower });
  } catch (error) {
    console.error('[Mobile Copy] Follow Error:', error);
    res.status(500).json({ success: false, message: 'Error initiating follow request' });
  }
});

/**
 * @route   GET /api/mobile/v1/copy/my-subscriptions
 * @desc    Get user's active/paused master subscriptions
 */
router.get('/my-subscriptions', authMiddleware, async (req, res) => {
  try {
    const userId = req.user._id;
    const subscriptions = await CopyFollower.find({ followerId: userId })
      .populate('masterId', 'displayName stats approvedCommissionPercentage')
      .populate('followerAccountId', 'accountId balance')
      .sort({ createdAt: -1 });

    // Enrich with summary stats (P/L, trade count)
    const enriched = await Promise.all(subscriptions.map(async (sub) => {
      const subObj = sub.toObject();
      const trades = await CopyTrade.find({ followerId: sub._id });
      
      const stats = trades.reduce((acc, t) => {
        if (t.status === 'CLOSED') {
          acc.totalPnl += t.followerPnl || 0;
          acc.closedCount++;
        } else {
          acc.openCount++;
        }
        return acc;
      }, { totalPnl: 0, openCount: 0, closedCount: 0 });

      return { ...subObj, realtimeStats: stats };
    }));

    res.json({ success: true, subscriptions: enriched });
  } catch (error) {
    console.error('[Mobile Copy] Subscriptions Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching subscriptions' });
  }
});

/**
 * @route   PUT /api/mobile/v1/copy/subscription/:id
 * @desc    Manage subscription (Pause, Resume, Stop, Update)
 */
router.put('/subscription/:id', authMiddleware, async (req, res) => {
  try {
    const { action, settings } = req.body;
    const userId = req.user._id;
    const sub = await CopyFollower.findOne({ _id: req.params.id, followerId: userId });

    if (!sub) return res.status(404).json({ success: false, message: 'Subscription not found' });

    if (action === 'PAUSE') {
      sub.status = 'PAUSED';
      sub.pausedAt = new Date();
    } else if (action === 'RESUME') {
      sub.status = 'ACTIVE';
      sub.pausedAt = null;
    } else if (action === 'STOP') {
      sub.status = 'STOPPED';
      sub.stoppedAt = new Date();
    } else if (action === 'UPDATE' && settings) {
      if (settings.copyMode) sub.copyMode = settings.copyMode;
      if (settings.copyValue) sub.copyValue = settings.copyValue;
      if (settings.maxLotSize) sub.maxLotSize = settings.maxLotSize;
    }

    await sub.save();

    // Update master active followers count if status changed
    if (['PAUSE', 'RESUME', 'STOP'].includes(action)) {
      const master = await MasterTrader.findById(sub.masterId);
      if (master) {
        if (action === 'RESUME') master.stats.activeFollowers++;
        else master.stats.activeFollowers = Math.max(0, master.stats.activeFollowers - 1);
        await master.save();
      }
    }

    res.json({ success: true, message: `Subscription ${action} successful`, data: sub });
  } catch (error) {
    console.error('[Mobile Copy] Manage Sub Error:', error);
    res.status(500).json({ success: false, message: 'Error updating subscription' });
  }
});

/**
 * @route   GET /api/mobile/v1/copy/copy-trades
 * @desc    History of trades copied from masters
 */
router.get('/copy-trades', authMiddleware, async (req, res) => {
  try {
    const userId = req.user._id;
    const { status, limit = 20, offset = 0 } = req.query;

    const query = { followerUserId: userId };
    if (status) query.status = status;

    const trades = await CopyTrade.find(query)
      .populate('masterId', 'displayName')
      .sort({ createdAt: -1 })
      .skip(parseInt(offset))
      .limit(parseInt(limit));

    const total = await CopyTrade.countDocuments(query);

    res.json({ success: true, trades, total });
  } catch (error) {
    console.error('[Mobile Copy] Copy Trades History Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching copy trade history' });
  }
});

/**
 * @route   GET /api/mobile/v1/copy/master-profile
 * @desc    Get user's own status as a master and commission earnings
 */
router.get('/master-profile', authMiddleware, async (req, res) => {
  try {
    const userId = req.user._id;
    const master = await MasterTrader.findOne({ userId })
      .populate('tradingAccountId', 'accountId balance');

    if (!master) {
      return res.json({ success: true, isMaster: false, profile: null });
    }

    res.json({ 
      success: true, 
      isMaster: true, 
      profile: master,
      canWithdraw: master.pendingCommission > 0
    });
  } catch (error) {
    console.error('[Mobile Copy] Master Profile Error:', error);
    res.status(500).json({ success: false, message: 'Error fetching master profile' });
  }
});

/**
 * @route   POST /api/mobile/v1/copy/withdraw-commission
 * @desc    Move earned commissions to main wallet
 */
router.post('/withdraw-commission', authMiddleware, async (req, res) => {
  try {
    const { amount } = req.body;
    const userId = req.user._id;

    const master = await MasterTrader.findOne({ userId });
    if (!master) return res.status(404).json({ success: false, message: 'Master profile not found' });

    if (amount <= 0 || amount > master.pendingCommission) {
      return res.status(400).json({ success: false, message: 'Invalid withdrawal amount' });
    }

    const result = await copyTradingEngine.processMasterWithdrawal(master._id, amount, null);

    res.json({ 
      success: true, 
      message: 'Commission withdrawn successfully', 
      newBalance: result.newPendingCommission 
    });
  } catch (error) {
    console.error('[Mobile Copy] Commission Withdrawal Error:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

/**
 * @route   POST /api/mobile/v1/copy/apply
 * @desc    Apply to become a master trader
 */
router.post('/apply', authMiddleware, async (req, res) => {
  try {
    const { tradingAccountId, displayName, description, commissionPercentage } = req.body;
    const userId = req.user._id;

    const existing = await MasterTrader.findOne({ userId });
    if (existing) {
      return res.status(400).json({ success: false, message: `Application already exists: ${existing.status}` });
    }

    const settings = await CopySettings.getSettings();
    if (!settings.isEnabled || !settings.allowNewMasterApplications) {
      return res.status(400).json({ success: false, message: 'Master applications are closed' });
    }

    // Basic validation of trading account ownership
    const account = await TradingAccount.findOne({ _id: tradingAccountId, userId });
    if (!account) return res.status(400).json({ success: false, message: 'Invalid trading account' });

    const master = await MasterTrader.create({
      userId,
      tradingAccountId,
      displayName,
      description,
      requestedCommissionPercentage: commissionPercentage,
      status: 'PENDING'
    });

    res.status(201).json({ success: true, message: 'Master application submitted successfully', data: master });
  } catch (error) {
    console.error('[Mobile Copy] Apply Error:', error);
    res.status(500).json({ success: false, message: 'Error submitting application' });
  }
});

export default router;
