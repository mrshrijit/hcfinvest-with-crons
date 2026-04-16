import cron from "node-cron";
import tradeReportService from "../services/tradeReportService.js";

/**
 * Health state for monitoring the reporting cron.
 * Can be exposed via an admin/health endpoint.
 */
export const reportCronHealth = {
  registered: true,
  runCount: 0,
  lastRunAt: null,
  lastRunDurationMs: null,
  lastError: null,
  lastErrorAt: null
};

/**
 * DAILY TRADE REPORT CRON
 * 
 * Scheduled to run every day at 23:59 (11:59 PM).
 * Standard practice for daily statements is to generate them at the end of the trading day.
 * Format: 'minute hour day-of-month month day-of-week'
 */
cron.schedule("59 23 * * *", async () => {
  const startTime = Date.now();
  reportCronHealth.runCount += 1;
  
  console.log(`[${new Date().toISOString()}] 📊 DAILY TRADE REPORT CRON: Started`);

  try {
    // Generate reports for the current period (Today)
    const result = await tradeReportService.generateDailyReports();
    
    console.log(`[${new Date().toISOString()}] ✅ DAILY TRADE REPORT CRON: Status: Success | Reports: ${result.count} | Duration: ${Date.now() - startTime}ms`);
    
    reportCronHealth.lastError = null;
  } catch (error) {
    console.error(`[${new Date().toISOString()}] ❌ DAILY TRADE REPORT CRON: Status: Failed | Error: ${error.message}`);
    
    reportCronHealth.lastError = error.message;
    reportCronHealth.lastErrorAt = new Date().toISOString();
  } finally {
    reportCronHealth.lastRunAt = new Date().toISOString();
    reportCronHealth.lastRunDurationMs = Date.now() - startTime;
  }
});

console.log("⏰ Daily Trade Report Cron has been registered (23:59 Daily).");
