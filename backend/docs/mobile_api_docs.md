# HCFinvest Mobile API Documentation (v1.0)

This documentation defines the production-grade API surface for the HCFinvest Mobile Trading App.

## 🚀 General Information

- **Base URL**: `https://testing.hcfinvest.com/api/mobile/v1`
- **Content Type**: `application/json`
- **Versioning**: All endpoints are prefixed with `/v1`.

---

## 🔐 Authentication

Authentication is handled via JWT (JSON Web Tokens). 
- **Expiration**: 365 days (Long-lived for mobile).
- **Header**: All protected endpoints require the following header:
  `Authorization: Bearer <YOUR_TOKEN>`

### 1. Login
`POST /auth/login`

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "yourpassword"
}
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "60d0fe4f5311236168a109ca",
    "name": "John Doe",
    "email": "user@example.com",
    "role": "USER"
  }
}
```

---

## 📊 Account & Portfolio

### 2. List All Trading Accounts
`GET /accounts/accounts`

**Success Response (200 OK):**
```json
{
  "success": true,
  "accounts": [
    {
      "id": "60d0f... (DB ID)",
      "accountId": "99995962",
      "type": "Standard",
      "isDemo": false,
      "leverage": 100,
      "status": "ACTIVE",
      "financials": {
        "balance": 10000.00,
        "equity": 10250.50,
        "usedMargin": 50.00,
        "freeMargin": 10200.50,
        "floatingPnl": 250.50,
        "marginLevel": 20500.00
      }
    }
  ]
}
```

---

## 📈 Market Data

### 3. Get Tradable Symbols
`GET /market/symbols`

**Success Response (200 OK):**
```json
{
  "success": true,
  "symbols": [
    {
      "symbol": "XAUUSD",
      "type": "commodity",
      "pricescale": 100,
      "price": {
        "bid": 2045.50,
        "ask": 2045.75,
        "last": 2045.62,
        "mid": 2045.62,
        "tickMs": 1713437600000
      }
    }
  ]
}
```

### 4. Get Chart Candles (OHLC)
`GET /market/candles?symbol=XAUUSD&resolution=60&limit=500`

**Query Params:**
- `symbol`: e.g., "XAUUSD"
- `resolution`: "1", "5", "15", "60", "240", "D"
- `limit`: Number of bars (max 2000)

**Success Response (200 OK):**
```json
{
  "success": true,
  "symbol": "XAUUSD",
  "timeframe": "1h",
  "candles": [
    {
      "time": 1713434400000,
      "open": 2044.10,
      "high": 2046.20,
      "low": 2043.50,
      "close": 2045.50,
      "volume": 1250
    }
  ]
}
```

---

## ⚡ Trading Operations

### 5. Open New Trade
`POST /trade/open`

**Request Body:**
```json
{
  "accountId": "60d0f... (DB ID)",
  "symbol": "EURUSD",
  "side": "BUY",
  "orderType": "MARKET",
  "quantity": 0.1,
  "leverage": 100,
  "sl": 1.0800,
  "tp": 1.1200
}
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "message": "Trade executed successfully",
  "trade": {
    "_id": "60d0f... (Trade ID)",
    "symbol": "EURUSD",
    "quantity": 0.1,
    "openPrice": 1.0950,
    "side": "BUY",
    "status": "OPEN"
  }
}
```

### 6. Close Position
`POST /trade/close`

**Request Body:**
```json
{
  "tradeId": "60d0f... (Trade ID)",
  "quantity": 0.05 // Optional for partial close
}
```

---

## 📜 History & Positions

### 7. Get Open Positions
`GET /history/positions`

**Success Response (200 OK):**
```json
{
  "success": true,
  "positions": [
    {
      "_id": "...",
      "symbol": "XAUUSD",
      "side": "BUY",
      "quantity": 0.1,
      "openPrice": 2040.00,
      "currentPrice": 2045.50,
      "floatingPnl": 55.00
    }
  ]
}
```

### 8. Get Account History
`GET /history/history?accountId=...&limit=50`

---

> [!IMPORTANT]
> **Error Handling**: All endpoints return `success: false` and a `message` field on failure.
> Example: `{"success": false, "message": "Market is currently closed"}`
