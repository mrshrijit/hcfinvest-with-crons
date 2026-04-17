import cron from 'node-cron';
import tradeEngine from '../services/tradeEngine.js';
import { initDailyResetCron } from './dailyResetCron.js';

/**
 * Initializes all periodic maintenance jobs for the trading system.
 */
export const initMaintenanceJobs = () => {
    console.log('[Maintenance] Initializing scheduled jobs...');

    // 0. Daily Account Reset (Kill Switch & Daily Drawdown Reset)
    // Runs at 00:00 UTC
    initDailyResetCron();

    // 1. Daily Rollover Swap Application
    // Runs at 00:00 server time every day
    // Institutional brokers typically apply swaps at UTC midnight.
    cron.schedule('0 0 * * *', async () => {
        const now = new Date();
        console.log(`[Maintenance] Starting Daily Swap Rollover at ${now.toISOString()}`);
        try {
            await tradeEngine.applySwap();
            console.log(`[Maintenance] Successfully applied daily swaps.`);
        } catch (err) {
            console.error(`[Maintenance] Swap rollover FAILED:`, err.message);
        }
    });

    // 2. Weekly Health Check (Optional - every Sunday at 02:00)
    cron.schedule('0 2 * * 0', () => {
        console.log('[Maintenance] Running weekly system health check...');
        // Add database cleanup or log rotation here if needed
    });

    console.log('[Maintenance] All jobs scheduled.');
};
