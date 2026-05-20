/**
 * weekendFreezeCron.js — Module 3: MarketSessionControlCron
 *
 * Architecture:
 *   - Two cron jobs run strictly on UTC/GMT time via node-cron
 *   - Friday 22:00 GMT  → freeze trading (isTradingEnabled = false)
 *   - Sunday 22:00 GMT  → resume trading (isTradingEnabled = true)
 *   - Every run is audit-logged into the `cron_logs` collection
 *   - Bootstrap check: called once on server start-up to handle the case
 *     where the server restarts inside an already-active weekend freeze window
 *
 * Time simulation:
 *   - Set FAKE_NOW env var to any ISO timestamp to force a specific "current time"
 *     during senior testing without touching the system clock.
 *     Example: FAKE_NOW="2026-05-15T22:05:00.000Z" (a Friday night)
 *
 * Redis distributed lock:
 *   - Intentionally skipped because Redis is not installed in this environment.
 *   - When Redis is available, insert the lock logic inside the
 *     [REDIS_LOCK_PLACEHOLDER] block below before the DB write.
 */

import cron from 'node-cron'
import MarketSession from '../models/MarketSession.js'
import CronLog from '../models/CronLog.js'
import redisClient from '../services/redisClient.js'

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns the authoritative "current time".
 * Set FAKE_NOW=<ISO string> in .env to simulate a specific time during testing.
 *
 * @returns {Date}
 */
const getCurrentTime = () =>
  process.env.FAKE_NOW ? new Date(process.env.FAKE_NOW) : new Date()

/**
 * Returns true if the given UTC timestamp falls within the weekend freeze
 * window: Friday 22:00 GMT (inclusive) → Sunday 22:00 GMT (exclusive).
 *
 * @param {Date} now
 * @returns {boolean}
 */
export const isWeekendFreezeActive = (now = getCurrentTime()) => {
  const day = now.getUTCDay()   // 0=Sun, 1=Mon ... 5=Fri, 6=Sat
  const hour = now.getUTCHours()
  const minute = now.getUTCMinutes()

  // Saturday is always frozen
  if (day === 6) return true

  // Friday: frozen from 22:00 UTC onwards
  if (day === 5 && (hour > 22 || (hour === 22 && minute >= 0))) return true

  // Sunday: frozen until 22:00 UTC
  if (day === 0 && (hour < 22)) return true

  return false
}

/**
 * Core logic for updating the MarketSession document and writing an audit log.
 *
 * @param {boolean} isTradingEnabled  - The value to persist
 * @param {string}  cronName          - Identifier written to cron_logs
 */
const runSessionUpdate = async (isTradingEnabled, cronName) => {
  const started_at = new Date()
  let status = 'SUCCESS'
  let errorMessage = null

  // ─── [REDIS_LOCK_PLACEHOLDER] ───────────────────────────────────────────
  // TODO (when Redis is available): acquire a distributed lock here so that
  // multiple server instances do not race to write the same state change.
  //
  // Example pattern (using ioredis):
  //
  //   const lockKey  = `cron_lock:${cronName}`
  //   const lockToken = uuid()
  //   const acquired = await redisClient.set(lockKey, lockToken, 'NX', 'EX', 30)
  //   if (!acquired) {
  //     console.warn(`[WeekendCron] Lock already held for ${cronName} — skipping.`)
  //     return
  //   }
  //   try {
  //     // ... DB write below ...
  //   } finally {
  //     // Release only if we own the lock (atomic Lua script recommended)
  //     const current = await redisClient.get(lockKey)
  //     if (current === lockToken) await redisClient.del(lockKey)
  //   }
  // ───────────────────────────────────────────────────────────────────────────

  const lockKey = `cron_lock:${cronName}`;
  const lockToken = Math.random().toString(36).substring(2);
  const acquired = await redisClient.set(lockKey, lockToken, 'NX', 'EX', 30);
  if (!acquired) {
    console.warn(`[WeekendCron] Lock already held for ${cronName} — skipping.`);
    return;
  }


  try {
    console.log(`[WeekendCron] Running '${cronName}' — setting isTradingEnabled=${isTradingEnabled}`)

    // Upsert singleton: if no document exists, create one with the correct value
    await MarketSession.findOneAndUpdate(
      {},
      { $set: { isTradingEnabled } },
      { upsert: true, new: true }
    )

    console.log(`[WeekendCron] '${cronName}' completed. isTradingEnabled=${isTradingEnabled}`)
  } catch (err) {
    status = 'FAILED'
    errorMessage = err.message
    console.error(`[WeekendCron] '${cronName}' FAILED:`, err.message)
  } finally {
    const finished_at = new Date()

    // Mandatory audit log — every run is recorded regardless of outcome
    try {
      await CronLog.create({
        cron_name: cronName,
        started_at,
        finished_at,
        status,
        error: errorMessage
      })
    } catch (logErr) {
      // Never let logging failures bubble up and mask the root issue
      console.error('[WeekendCron] Audit log write failed:', logErr.message)
    }

    try {
      const current = await redisClient.get(lockKey);
      if (current === lockToken) await redisClient.del(lockKey);
    } catch (unlockErr) {
      console.error('[WeekendCron] Failed to release lock:', unlockErr.message);
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SERVER BOOTSTRAP CHECK
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Called once during server start-up.
 *
 * If the server starts (or restarts) while the weekend freeze window is active,
 * this function ensures the DB flag is immediately set to the correct state so
 * traders cannot sneak orders in during a cold restart.
 *
 * It intentionally does NOT log to cron_logs — it is a recovery mechanism, not
 * a scheduled execution.
 */
export const runBootstrapMarketSessionCheck = async () => {
  try {
    const now = getCurrentTime()
    const shouldBeFrozen = isWeekendFreezeActive(now)

    const session = await MarketSession.findOne({})

    if (!session) {
      // First boot — create with the correct state
      await MarketSession.create({ isTradingEnabled: !shouldBeFrozen })
      console.log(`[WeekendCron] Bootstrap: created MarketSession → isTradingEnabled=${!shouldBeFrozen}`)
      return
    }

    // If the current DB value is already correct, do nothing (idempotent)
    if (session.isTradingEnabled === !shouldBeFrozen) {
      console.log(`[WeekendCron] Bootstrap: MarketSession is already correct (isTradingEnabled=${!shouldBeFrozen})`)
      return
    }

    // Correct the stale state
    session.isTradingEnabled = !shouldBeFrozen
    await session.save()
    console.log(`[WeekendCron] Bootstrap: corrected MarketSession → isTradingEnabled=${!shouldBeFrozen}`)
  } catch (err) {
    // Non-fatal: log and continue — do not block server start
    console.error('[WeekendCron] Bootstrap check failed:', err.message)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// INIT — Called from server.js after MongoDB is connected
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Registers the two scheduled weekend-freeze cron jobs.
 *
 * All schedules run in UTC (timezone: 'UTC') to guarantee GMT accuracy
 * regardless of the host machine's local time zone.
 *
 * Schedules:
 *   '0 22 * * 5'  — Friday   22:00 UTC → freeze (isTradingEnabled = false)
 *   '0 22 * * 0'  — Sunday   22:00 UTC → resume (isTradingEnabled = true)
 */
export const initWeekendFreezeCron = () => {
  console.log('[WeekendCron] Registering weekend market-session cron jobs...')

  // ─── Friday 22:00 UTC — Freeze trading ───────────────────────────────────
  cron.schedule(
    '0 22 * * 5',
    () => runSessionUpdate(false, 'WEEKEND_FREEZE'),
    { timezone: 'UTC' }
  )

  // ─── Sunday 22:00 UTC — Resume trading ───────────────────────────────────
  cron.schedule(
    '0 22 * * 0',
    () => runSessionUpdate(true, 'WEEKEND_RESUME'),
    { timezone: 'UTC' }
  )

  console.log('[WeekendCron] ✅ WEEKEND_FREEZE (Fri 22:00 UTC) and WEEKEND_RESUME (Sun 22:00 UTC) registered.')
}
