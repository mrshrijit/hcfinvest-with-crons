import express from 'express';
import currencyStrengthService from '../services/currencyStrengthService.js';
import { authMiddleware, adminMiddleware } from '../middleware/auth.js';

const router = express.Router();

/**
 * @route   GET /api/market-insight/currency-strength
 * @desc    Get real-time currency strength for 8 majors
 * @access  Private
 */
router.get('/', authMiddleware, async (req, res) => {
  try {
    const data = await currencyStrengthService.getStrengthData();
    res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error('[Route: CurrencyStrength] Error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to calculate market strength'
    });
  }
});

/**
 * @route   POST /api/market-insight/currency-strength/refresh
 * @desc    Force recalculate currency strength
 * @access  Private/Admin
 */
router.post('/refresh', adminMiddleware, async (req, res) => {
  try {
    const data = await currencyStrengthService.calculateStrength();
    res.json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Refresh failed'
    });
  }
});

export default router;
