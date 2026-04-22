import cron from 'node-cron';
import marketInsightService from '../services/marketInsightService.js';
import currencyStrengthService from '../services/currencyStrengthService.js';
import MarketAlert from '../models/MarketAlert.js';

/**
 * Initialize Market Insight Cron Jobs
 */
export const initMarketInsightCron = (io) => {
  console.log('[Cron] Initializing Market Insight Jobs...');

  // 1. Data Refresh Job - Every 10 minutes
  cron.schedule('*/10 * * * *', async () => {
    try {
      console.log('[Cron] Running Market Insight Sync...');
      const result = await marketInsightService.refreshData();
      
      // Also Refresh Currency Strength
      console.log('[Cron] Calculating Currency Strength...');
      const strengthData = await currencyStrengthService.calculateStrength();
      
      console.log(`[Cron] Sync Complete: ${result.eventsCount} events, ${result.newsCount} news.`);
      
      // Emit update to clients if socket is provided
      if (io) {
        const unifiedFeed = await marketInsightService.getUnifiedFeed();
        io.emit('market_feed_update', unifiedFeed);
        io.emit('market_strength_update', strengthData);
      }
    } catch (error) {
      console.error('[Cron] Market Insight Sync Error:', error.message);
    }
  });

  // 2. Alert Broadcast Job - Every 1 minute
  // Checks for new unread alerts and broadcasts them
  cron.schedule('* * * * *', async () => {
    try {
      if (!io) return;

      const unreadAlerts = await MarketAlert.find({ isRead: false }).sort({ time: -1 });
      
      if (unreadAlerts.length > 0) {
        unreadAlerts.forEach(alert => {
          io.emit('market_alert', alert);
        });

        // Mark as read after broadcasting to avoid duplicate emits
        // (This assumes real-time emit is the "read" event for the system)
        await MarketAlert.updateMany(
          { _id: { $in: unreadAlerts.map(a => a._id) } },
          { isRead: true }
        );
      }
    } catch (error) {
      console.error('[Cron] Alert Broadcast Error:', error.message);
    }
  });

  // Initial run on startup
  marketInsightService.refreshData().catch(err => {
    console.error('[Cron] Initial check failed:', err.message);
  });
};
