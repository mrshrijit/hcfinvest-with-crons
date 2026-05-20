import cron from 'node-cron';
import mongoose from 'mongoose';
import Trade from '../models/Trade.js';
import TradingAccount from '../models/TradingAccount.js';
import DividendSchedule from '../models/DividendSchedule.js';
import DividendAdjustmentLedger from '../models/DividendAdjustmentLedger.js';
import CronLog from '../models/CronLog.js';
import redisClient from '../services/redisClient.js';

export const runDividendAdjustments = async () => {
  if (process.env.CRON_DRY_RUN === 'true') {
    console.log('[DividendCron] CRON_DRY_RUN=true — skipping execution');
    return;
  }

  const cronName = 'DIVIDEND_ADJUSTMENT';
  const started_at = new Date();
  let status = 'SUCCESS';
  let errorMessage = null;

  // ─── [REDIS_LOCK_PLACEHOLDER] ───────────────────────────────────────────
  // Intentionally skipped because Redis is mocked in this environment.
  // Add ioredis SETNX logic here when Redis is available to prevent 
  // duplicate runs across scaled instances.
  // ───────────────────────────────────────────────────────────────────────────

  const lockKey = `cron_lock:${cronName}`;
  const lockToken = Math.random().toString(36).substring(2);
  const acquired = await redisClient.set(lockKey, lockToken, 'NX', 'EX', 30);
  if (!acquired) {
    console.warn(`[DividendCron] Lock already held for ${cronName} — skipping.`);
    return;
  }

  try {
    console.log(`[DividendCron] Running '${cronName}'...`);
    
    // Get start and end of today
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setUTCHours(23, 59, 59, 999);

    const todaysDividends = await DividendSchedule.find({
      exDate: { $gte: startOfToday, $lte: endOfToday }
    });

    if (todaysDividends.length === 0) {
      console.log(`[DividendCron] No dividends scheduled for today.`);
      return;
    }

    for (const schedule of todaysDividends) {
      const openPositions = await Trade.find({
        symbol: schedule.symbol,
        status: 'OPEN'
      });

      for (const position of openPositions) {
        const session = await mongoose.startSession();
        session.startTransaction();

        try {
          // Total Dividend = Volume (quantity * contractSize) * dividendPerShare
          const totalDividend = (position.quantity * position.contractSize) * schedule.dividendPerShare;
          
          const adjustmentType = position.side === 'BUY' ? 'CREDIT' : 'DEBIT';

          const ledgerEntry = new DividendAdjustmentLedger({
            userId: position.userId,
            tradingAccountId: position.tradingAccountId,
            tradeId: position._id,
            symbol: schedule.symbol,
            side: position.side,
            amount: totalDividend,
            type: adjustmentType
          });
          
          await ledgerEntry.save({ session });

          const account = await TradingAccount.findById(position.tradingAccountId).session(session);
          if (!account) throw new Error(`Account not found for trade ${position._id}`);

          if (adjustmentType === 'CREDIT') {
            account.balance += totalDividend;
          } else {
            account.balance -= totalDividend;
          }
          await account.save({ session });

          await session.commitTransaction();
          console.log(`[DividendCron] Adjusted trade ${position._id}: ${adjustmentType} ${totalDividend}`);
        } catch (txErr) {
          await session.abortTransaction();
          console.error(`[DividendCron] Failed to process trade ${position._id}:`, txErr.message);
          // Continuing execution for other positions
        } finally {
          session.endSession();
        }
      }
    }
  } catch (err) {
    status = 'FAILED';
    errorMessage = err.message;
    console.error(`[DividendCron] '${cronName}' FAILED:`, err.message);
  } finally {
    const finished_at = new Date();
    try {
      await CronLog.create({
        cron_name: cronName,
        started_at,
        finished_at,
        status,
        error: errorMessage
      });
    } catch (logErr) {
      console.error('[DividendCron] Audit log write failed:', logErr.message);
    }

    try {
      const current = await redisClient.get(lockKey);
      if (current === lockToken) await redisClient.del(lockKey);
    } catch (unlockErr) {
      console.error('[DividendCron] Failed to release lock:', unlockErr.message);
    }
  }
};

export const initDividendAdjustmentCron = () => {
  console.log('[DividendCron] Registering daily dividend adjustment cron...');
  // Run daily before market open (e.g., 07:00 UTC)
  cron.schedule('0 7 * * *', runDividendAdjustments, { timezone: 'UTC' });
  console.log('[DividendCron] ✅ DIVIDEND_ADJUSTMENT registered for 07:00 UTC daily.');
};
