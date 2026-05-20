import MarketSession from '../models/MarketSession.js'

// ─── Module 3: MarketSessionControlCron — tradeFreeze Middleware ──────────────
//
// Guards the following trade actions during the weekend freeze window
// (Friday 22:00 GMT → Sunday 22:00 GMT):
//
//   ✅ Blocked:
//     POST  /api/trade/open          — New order execution
//     PUT   /api/trade/modify        — TP/SL modifications
//     POST  /api/trade/close         — Manual position close
//     DELETE /api/trade/*            — Any delete-style close
//
//   ✅ Admin Emergency Override:
//     If MarketSession.adminOverride === true, the freeze is bypassed for
//     ALL requests, regardless of isTradingEnabled. This field must be
//     manually reset to false after the emergency window closes.
//
//   ✅ Fail-open policy:
//     If the DB is unreachable, trading is NOT blocked — a DB hiccup
//     must never prevent legitimate user actions.
//
// ─────────────────────────────────────────────────────────────────────────────

/**
 * HTTP methods that can mutate trading positions and must be blocked
 * during the weekend freeze.
 */
const BLOCKED_METHODS = new Set(['POST', 'PUT', 'DELETE'])

// ─── [OLD tradeFreeze v1 — commented out, DO NOT DELETE] ─────────────────────
// const tradeFreezeV1 = async (req, res, next) => {
//   try {
//     const session = await MarketSession.findOne({})
//     const isTradingEnabled = session ? session.isTradingEnabled : true
//     if (!isTradingEnabled) {
//       return res.status(403).json({
//         success: false,
//         message: '🛑 Market Closed. Trading is currently suspended for the weekend.'
//       })
//     }
//     next()
//   } catch (err) {
//     console.error('[tradeFreeze] Error checking MarketSession:', err.message)
//     next()
//   }
// }
// ─────────────────────────────────────────────────────────────────────────────

/**
 * tradeFreeze middleware — Module 3: Market Session Control (v2)
 *
 * Intercepts trade-mutation requests and enforces the weekend freeze state
 * stored in the MarketSession singleton document.
 *
 * Decision tree:
 *   1. If request method is GET / HEAD / OPTIONS → always pass through (read-only)
 *   2. Fetch MarketSession from DB
 *   3. If adminOverride === true → pass through (emergency bypass)
 *   4. If isTradingEnabled === false → return 403 "Market is closed for the weekend"
 *   5. Otherwise → pass through
 */
const tradeFreeze = async (req, res, next) => {
  try {
    // Read-only requests are never blocked
    if (!BLOCKED_METHODS.has(req.method)) {
      return next()
    }

    const session = await MarketSession.findOne({})

    // If no document exists yet, trading is open by default (fail-open)
    if (!session) {
      return next()
    }

    // Admin emergency override bypasses the weekend freeze entirely
    if (session.adminOverride === true) {
      console.log('[tradeFreeze] Admin override active — weekend freeze bypassed.')
      return next()
    }

    // Apply the freeze
    if (!session.isTradingEnabled) {
      return res.status(403).json({
        success: false,
        message: 'Market is closed for the weekend.'
      })
    }

    next()
  } catch (err) {
    // Fail-open: a DB error must not freeze legitimate trading
    console.error('[tradeFreeze] Error checking MarketSession:', err.message)
    next()
  }
}

export default tradeFreeze
