import express from 'express';
import analyticsService from '../../services/mobile/analyticsService.js';
import { authMiddleware } from '../../middleware/auth.js';
import TradingAccount from '../../models/TradingAccount.js';

const router = express.Router();

/**
 * GET /api/mobile/v1/analytics/trading
 * Returns trading performance metrics for a specific account
 */
router.get('/trading', authMiddleware, async (req, res) => {
    try {
        const { accountId, period } = req.query;
        let data;

        if (accountId) {
            // Verify account ownership
            const account = await TradingAccount.findOne({ _id: accountId, userId: req.user.id });
            if (!account) {
                return res.status(404).json({ success: false, message: 'Trading account not found or access denied' });
            }
            data = await analyticsService.getTradingAnalytics(accountId, period);
        } else {
            // Aggregate view for all user's accounts
            data = await analyticsService.getTradingAnalytics(null, period, req.user.id);
        }
        res.json({ success: true, data });
    } catch (error) {
        console.error('[Mobile Analytics] Trading Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/mobile/v1/analytics/ib
 * Returns Introducing Broker performance metrics
 */
router.get('/ib', authMiddleware, async (req, res) => {
    try {
        if (!req.user.isIB) {
            return res.status(403).json({ success: false, message: 'User is not an Introducing Broker' });
        }

        const data = await analyticsService.getIBAnalytics(req.user.id);
        res.json({ success: true, data });
    } catch (error) {
        console.error('[Mobile Analytics] IB Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

/**
 * GET /api/mobile/v1/analytics/market
 * Returns market intelligence analytics
 */
router.get('/market', authMiddleware, async (req, res) => {
    try {
        const data = await analyticsService.getMarketAnalytics();
        res.json({ success: true, data });
    } catch (error) {
        console.error('[Mobile Analytics] Market Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

export default router;
