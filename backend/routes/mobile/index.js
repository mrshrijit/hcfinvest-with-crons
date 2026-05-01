import express from 'express';
import authRoutes from './auth.js';
import accountRoutes from './account.js';
import marketRoutes from './market.js';
import tradeRoutes from './trade.js';
import historyRoutes from './history.js';
import profileRoutes from './profile.js';
import watchlistRoutes from './watchlist.js';
import analyticsRoutes from './analytics.js';
import copyRoutes from './copy.js';
import supportRoutes from './support.js';
import ibRoutes from './ib.js';
import competitionRoutes from './competitions.js';

const router = express.Router();

// Aggregate all mobile-specific routes
router.use('/auth', authRoutes);
router.use('/accounts', accountRoutes);
router.use('/market', marketRoutes);
router.use('/trade', tradeRoutes);
router.use('/history', historyRoutes);
router.use('/profile', profileRoutes);
router.use('/market/watchlist', watchlistRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/copy', copyRoutes);
router.use('/support', supportRoutes);
router.use('/ib', ibRoutes);
router.use('/competitions', competitionRoutes);

export default router;
