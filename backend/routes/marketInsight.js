import express from 'express';
import marketInsightService from '../services/marketInsightService.js';
import MarketEvent from '../models/MarketEvent.js';
import MarketNews from '../models/MarketNews.js';
import MarketAlert from '../models/MarketAlert.js';
import { adminMiddleware, accessAnyAuthMiddleware } from '../middleware/auth.js';

const router = express.Router();

/**
 * GET /api/market/feed
 * Returns unified merged feed (Economic Events + News)
 */
router.get('/feed', accessAnyAuthMiddleware, async (req, res) => {
  try {
    const feed = await marketInsightService.getUnifiedFeed();
    res.json({ success: true, data: feed });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/market/events
 * Returns pure Economic Events
 */
router.get('/events', accessAnyAuthMiddleware, async (req, res) => {
  try {
    const { currency, impact } = req.query;
    const query = {};
    if (currency) query.currency = currency;
    if (impact) query.impact = impact;

    const events = await MarketEvent.find(query).sort({ time: -1 }).limit(100);
    res.json({ success: true, data: events });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/market/news
 * Returns pure Market News
 */
router.get('/news', accessAnyAuthMiddleware, async (req, res) => {
  try {
    const { sentiment, currency } = req.query;
    const query = {};
    if (sentiment) query.sentiment = sentiment;
    if (currency) query.relatedCurrency = currency;

    const news = await MarketNews.find(query).sort({ time: -1 }).limit(100);
    res.json({ success: true, data: news });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/market/alerts
 * Returns historical alerts
 */
router.get('/alerts', accessAnyAuthMiddleware, async (req, res) => {
  try {
    const alerts = await MarketAlert.find().sort({ time: -1 }).limit(50);
    res.json({ success: true, data: alerts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/market/refresh
 * Manually trigger a data pull
 */
router.post('/refresh', accessAnyAuthMiddleware, async (req, res) => {
  try {
    const result = await marketInsightService.refreshData();
    res.json({ success: true, message: 'Data refreshed manually', result });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
