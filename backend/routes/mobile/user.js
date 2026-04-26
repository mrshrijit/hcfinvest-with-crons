import express from 'express';
import { authMiddleware } from '../../middleware/auth.js';
import ChartLayout from '../../models/ChartLayout.js';

const router = express.Router();

/**
 * @route   POST /api/mobile/v1/user/chart-layout
 * @desc    Save or update TradingView chart layout for a symbol
 * @access  Private
 */
router.post('/chart-layout', authMiddleware, async (req, res) => {
  try {
    const { symbol, layoutData } = req.body;
    const userId = req.user.id;

    if (!symbol || !layoutData) {
      return res.status(400).json({ success: false, message: 'Symbol and layoutData are required' });
    }

    // Upsert logic: Update if exists, otherwise create
    const layout = await ChartLayout.findOneAndUpdate(
      { userId, symbol: symbol.toUpperCase() },
      { layoutData, updatedAt: new Date() },
      { new: true, upsert: true }
    );

    res.json({ success: true, message: 'Chart layout saved successfully', data: layout });
  } catch (error) {
    console.error('[Mobile User] Save Chart Layout Error:', error);
    res.status(500).json({ success: false, message: 'Error saving chart layout' });
  }
});

/**
 * @route   GET /api/mobile/v1/user/chart-layout
 * @desc    Load TradingView chart layout for a symbol
 * @access  Private
 */
router.get('/chart-layout', authMiddleware, async (req, res) => {
  try {
    const { symbol } = req.query;
    const userId = req.user.id;

    if (!symbol) {
      return res.status(400).json({ success: false, message: 'Symbol query parameter is required' });
    }

    const layout = await ChartLayout.findOne({ userId, symbol: symbol.toUpperCase() });

    res.json({ 
      success: true, 
      layoutData: layout ? layout.layoutData : null 
    });
  } catch (error) {
    console.error('[Mobile User] Load Chart Layout Error:', error);
    res.status(500).json({ success: false, message: 'Error loading chart layout' });
  }
});

export default router;
