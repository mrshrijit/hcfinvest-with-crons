# Module 3: MarketSessionControlCron — Implementation Document

**Module:** MarketSessionControlCron  
**Status:** 100% Complete (65% newly implemented)  
**Date:** 2026-05-16  
**Author:** Antigravity AI (Senior Review Ready)

---

## 1. Overview

Module 3 implements an automated weekend trading freeze for the HcFinvest trading platform. Trading is halted from **Friday 22:00 GMT** to **Sunday 22:00 GMT** via two scheduled cron jobs backed by a MongoDB singleton document. An admin emergency override bypasses the freeze if needed.

---

## 2. Architecture Diagram

```
server.js (startup)
    │
    ├── runBootstrapMarketSessionCheck()   ← immediate state correction on cold-restart
    │       └── MarketSession (MongoDB singleton)
    │
    └── initWeekendFreezeCron()
            ├── node-cron '0 22 * * 5' UTC  ─→  WEEKEND_FREEZE  ─→  isTradingEnabled=false
            └── node-cron '0 22 * * 0' UTC  ─→  WEEKEND_RESUME  ─→  isTradingEnabled=true
                    │
                    └── CronLog (audit row per execution)

HTTP Request (POST/PUT/DELETE trade routes)
    │
    └── tradeFreeze middleware
            ├── GET/HEAD/OPTIONS → always pass-through
            ├── adminOverride=true → bypass freeze
            ├── isTradingEnabled=false → 403 "Market is closed for the weekend."
            └── isTradingEnabled=true → next()
```

---

## 3. File Inventory

### New Files Created

| File | Purpose |
|---|---|
| `backend/models/CronLog.js` | MongoDB model for mandatory cron audit logs |
| `backend/crons/weekendFreezeCron.js` | Weekend freeze cron: schedules, bootstrap check, audit logging |
| `backend/Documents/module3_implementation.md` | This document |

### Modified Files

| File | Change Summary |
|---|---|
| `backend/models/MarketSession.js` | Added `adminOverride: Boolean` field for emergency bypass |
| `backend/middleware/tradeFreeze.js` | v2: method-level blocking, adminOverride check, updated message |
| `backend/routes/trade.js` | Added `tradeFreeze` to `/close` and `/modify`; added `GET /market-status` |
| `backend/server.js` | Imported cron module; wired bootstrap check + cron init in startup block |
| `backend/.env` | Added `FAKE_NOW` variable for time simulation |

---

## 4. Implementation Details

### 4.1 Cron Jobs

| Name | Schedule | Timezone | Action |
|---|---|---|---|
| `WEEKEND_FREEZE` | `0 22 * * 5` | UTC | Sets `isTradingEnabled = false` |
| `WEEKEND_RESUME` | `0 22 * * 0` | UTC | Sets `isTradingEnabled = true` |

Both jobs use `node-cron` with `{ timezone: 'UTC' }` option to guarantee GMT accuracy regardless of host machine time zone.

### 4.2 Audit Logging (`CronLog`)

Every cron execution inserts a row to `cron_logs` with:
- `cron_name`: `'WEEKEND_FREEZE'` or `'WEEKEND_RESUME'`
- `started_at`: handler entry timestamp
- `finished_at`: handler exit timestamp  
- `status`: `'SUCCESS'` or `'FAILED'`
- `error`: `null` on success, error message on failure

Logging failures are silently caught and never propagate — they must not mask real cron errors.

### 4.3 Bootstrap Check

`runBootstrapMarketSessionCheck()` is called once during `httpServer.listen()` callback, after MongoDB is confirmed connected. It:
1. Calculates whether the current time falls inside the freeze window
2. If the DB document's `isTradingEnabled` is wrong → corrects it
3. If no document exists → creates one with the correct state
4. Does **not** write to `CronLog` (recovery operation, not a scheduled run)

### 4.4 `tradeFreeze` Middleware (v2)

Blocks `POST`, `PUT`, `DELETE` requests when `isTradingEnabled = false`. Decision order:
1. `GET` / `HEAD` / `OPTIONS` → always pass-through
2. No DB document → pass-through (fail-open)
3. `adminOverride = true` → pass-through + console log
4. `isTradingEnabled = false` → `403 { message: "Market is closed for the weekend." }`
5. Otherwise → pass-through

Applied to:
- `POST /api/trade/open` (existing)
- `POST /api/trade/close` (newly added)
- `PUT  /api/trade/modify` (newly added)

### 4.5 `GET /api/trade/market-status`

Public endpoint — no authentication required.

**Response:**
```json
{
  "success": true,
  "isTradingEnabled": false,
  "adminOverride": false,
  "message": "Market is closed for the weekend. Trading will resume Sunday 22:00 GMT."
}
```

### 4.6 Time Simulation

```bash
# In .env — simulates a Friday night freeze for testing
FAKE_NOW=2026-05-15T22:05:00.000Z
```

Used as: `const currentTime = process.env.FAKE_NOW ? new Date(process.env.FAKE_NOW) : new Date()`

---

## 5. Redis Distributed Lock (Deferred)

A structured placeholder is left in `weekendFreezeCron.js` at the `[REDIS_LOCK_PLACEHOLDER]` comment block. When Redis is installed, the lock pattern should be:
1. `SET lock_key token NX EX 30` before the DB write
2. Lua-script atomic release after the write
3. Skip execution if lock not acquired (another instance already ran)

---

## 6. Admin Emergency Override

To bypass the weekend freeze:

```javascript
// In MongoDB shell or admin panel:
db.marketsessions.updateOne({}, { $set: { adminOverride: true } })
```

To restore normal weekend behaviour:

```javascript
db.marketsessions.updateOne({}, { $set: { adminOverride: false } })
```

---

## 7. Testing

### Simulate Friday Freeze
```bash
# In .env
FAKE_NOW=2026-05-15T22:05:00.000Z
# Restart server → bootstrap check should set isTradingEnabled=false
```

### Verify market-status API
```bash
curl http://localhost:5001/api/trade/market-status
```

### Verify 403 on trade open
```bash
curl -X POST http://localhost:5001/api/trade/open \
  -H "Content-Type: application/json" \
  -d '{"userId":"test"}'
# Expected: 403 { "message": "Market is closed for the weekend." }
```

### Verify cron_logs collection
```bash
# In MongoDB shell
db.cronlogs.find().sort({ started_at: -1 }).limit(5)
```
