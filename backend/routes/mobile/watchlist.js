import express from 'express';
import watchlistController from '../../controllers/mobile/watchlistController.js';
import { authMiddleware } from '../../middleware/auth.js';

const router = express.Router();

/**
 * @route   GET /api/mobile/v1/watchlist
 * @desc    Get user watchlist
 * @access  Private
 */
router.get('/', authMiddleware, watchlistController.getWatchlist);

/**
 * @route   POST /api/mobile/v1/watchlist/add
 * @desc    Add symbol to watchlist
 * @access  Private
 */
router.post('/add', authMiddleware, watchlistController.addSymbol);

/**
 * @route   DELETE /api/mobile/v1/watchlist/remove
 * @desc    Remove symbol from watchlist
 * @access  Private
 */
router.delete('/remove', authMiddleware, watchlistController.removeSymbol);

/**
 * @route   PATCH /api/mobile/v1/watchlist/reorder
 * @desc    Reorder symbols in watchlist
 * @access  Private
 */
router.patch('/reorder', authMiddleware, watchlistController.reorderWatchlist);

export default router;
