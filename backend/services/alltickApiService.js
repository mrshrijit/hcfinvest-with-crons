import WebSocket from 'ws';
import fetch from 'node-fetch';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';
import redisClient from './redisClient.js';
import { isMarketOpen } from '../utils/marketHours.js';
import priceNormalizer from './priceNormalizer.js';

import { SYMBOL_REGISTRY, normalizeSymbol as canonicalNormalize } from '../config/symbols.js';

dotenv.config();

// Unified token retrieval to handle different .env naming conventions
const ALLTICK_WS_URL = () => process.env.ALLTICK_WS_URL || 'wss://quote.alltick.io/quote-b-ws-api';
const ALLTICK_REST_URL = () => process.env.ALLTICK_REST_URL || 'https://quote.alltick.io/quote-b-api';

const ALLTICK_TOKEN = () => {
    let t = process.env.ALLTICK_API_TOKEN || process.env.ALLTICK_TOKEN || process.env.ALLTICK_API_KEY;
    if (!t) return '';
    return t.trim();
};

class AllTickApiService {
  constructor() {
    this.ws = null;
    this.subscribers = new Set();
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.seqId = 1; // 32-bit sequence counter
    this.maxReconnectAttempts = 999999; 
    this.lastMessageTime = Date.now();
    
    // ✅ ELITE Resilience: Initialize memory cache (v7.77)
    this.prices = {};
    
    //Sanket v2.0 - UNIFIED: Build symbolMap directly from SYMBOL_REGISTRY source of truth.
    // This ensures History and Live streams always use verified provider codes.
    this.symbolMap = {};
    Object.entries(SYMBOL_REGISTRY).forEach(([key, meta]) => {
      this.symbolMap[key] = meta.providerCode;
    });

    //Sanket v2.0 - Build reverseSymbolMap: AllTick symbol -> App symbol (no .i suffix)
    this.reverseSymbolMap = {};
    Object.entries(this.symbolMap).forEach(([key, value]) => {
      this.reverseSymbolMap[value] = key;
    });

    //Sanket v2.0 - Initialize with Registry
    this.subscribedSymbols = new Set(['XAUUSD', 'EURUSD', 'GBPUSD', 'BTCUSD', 'ETHUSD', 'XAGUSD', 'EURJPY', 'USDJPY', 'GBPJPY']);
    Object.keys(SYMBOL_REGISTRY).forEach(s => this.subscribedSymbols.add(s));

    this.prioritySymbols = [];
    this.restCooldownUntil = 0;
    this.wsCooldownUntil = 0;
    this.historyCache = new Map();
    this.lastAcceptedMidBySymbol = new Map();
    this.lastAcceptedTsBySymbol = new Map();
    this.pendingSpikeBySymbol = new Map();
    this.unsupportedSymbols = new Set(); // Reset for Business plan
    
    // Periodically clear old cache entries (5 minute TTL)
    setInterval(() => {
      const now = Date.now();
      for (const [key, value] of this.historyCache.entries()) {
        if (now - value.timestamp > 300000) { 
          this.historyCache.delete(key);
        }
      }
    }, 60000);

    // REST Parallel Concurrency Control ($199 Business Plan)
    this.maxConcurrentRest = 5;
    this.activeRestCount = 0;
    this.restWaitingRoom = [];
    this.lastRestAt = 0;
    this.restIntervalMs = 50; // Optimized for 10-15 RPS

    //Sanket v2.0 - Seed spike filter baseline from Redis on startup.
    // Prevents first bad tick from becoming the baseline after PM2 restart.
    this.seedSpikeBaselinesFromRedis();

    // CandleEngine now handles all real-time candle state — no heartbeat needed
  }

    // 🚀 NEW: Parallel REST Queue Management ($199 Business Upgrade)
    async acquireRestSlot() {
      return new Promise((resolve) => {
        this.restWaitingRoom.push(resolve);
        this.processRestQueue();
      });
    }

    processRestQueue() {
      const now = Date.now();
      if (this.activeRestCount < this.maxConcurrentRest && 
          this.restWaitingRoom.length > 0 && 
          (now - this.lastRestAt >= this.restIntervalMs)) {
        
        this.activeRestCount++;
        this.lastRestAt = now;
        const resolve = this.restWaitingRoom.shift();
        resolve();
      }

      // If more work remains but we are throttled, check again soon
      if (this.restWaitingRoom.length > 0) {
        setTimeout(() => this.processRestQueue(), 20);
      }
    }

    //Sanket v2.0 - On startup, read existing prices from Redis to populate spike filter baselines.
  // Without this, the first tick after restart is auto-accepted — if it's a bad tick, all real prices get rejected.
  async seedSpikeBaselinesFromRedis() {
    try {
      const data = await redisClient.hgetall('live_prices');
      if (!data || Object.keys(data).length === 0) return;
      let seeded = 0;
      //Sanket v2.0 - Purge legacy .i suffix keys from Redis on startup to prevent stale duplicate broadcasts
      const staleKeys = Object.keys(data).filter(k => /\.i$/i.test(k));
      if (staleKeys.length > 0) {
        for (const k of staleKeys) {
          try { await redisClient.hdel('live_prices', k); } catch {}
        }
        console.log(`[AllTick] Purged ${staleKeys.length} stale .i keys from Redis`);
      }
      for (const [sym, val] of Object.entries(data)) {
        if (/\.i$/i.test(sym)) continue;
        try {
          const parsed = JSON.parse(val);
          const mid = (parsed.bid + parsed.ask) / 2;
          if (Number.isFinite(mid) && mid > 0) {
            this.lastAcceptedMidBySymbol.set(sym, mid);
            this.lastAcceptedTsBySymbol.set(sym, parsed.receivedAt || Date.now());
            seeded++;
          }
        } catch {}
      }
      console.log(`[AllTick] Seeded spike baselines from Redis for ${seeded} symbols`);
    } catch (err) {
      console.warn('[AllTick] Failed to seed spike baselines from Redis:', err.message);
    }
  }

  /**
   * REMOVED: Synthetic heartbeat candles eliminated.
   * CandleEngine maintains real-time OHLCV state from genuine provider ticks only.
   * No fake candles, no fake volume, no Date.now() bucket assignment.
   */
  startProactiveHeartbeat() {
    // No-op: retained as empty stub for backward-compat with any external callers.
  }

  //Sanket v2.0 - Tightened XAU/XAG to 1.5% to match frontend spike guard — 5% let ~3% bad ticks through
  getSpikeThresholdPercent(symbol = '') {
    const s = String(symbol).toUpperCase();

    if (s.includes('BTC') || s.includes('ETH') || s.includes('BNB') || s.includes('SOL') || s.includes('XRP') || s.includes('ADA') || s.includes('DOGE') || s.includes('LTC')) {
      return 20;
    }

    if (s.includes('XAU') || s.includes('XAG')) {
      return 1.5;
    }

    if (s.includes('OIL') || s.includes('NGAS') || s.includes('COPPER') || s.includes('US30') || s.includes('US100') || s.includes('US500') || s.includes('UK100') || s.includes('ES35')) {
      return 3;
    }

    return 1;
  }

  markAcceptedPrice(symbol, mid, ts) {
    this.lastAcceptedMidBySymbol.set(symbol, mid);
    this.lastAcceptedTsBySymbol.set(symbol, ts);
    this.pendingSpikeBySymbol.delete(symbol);
  }

  shouldAcceptTickPrice(symbol, midPrice, tickMs) {
    if (!Number.isFinite(midPrice) || midPrice <= 0) return false;

    const ts = Number.isFinite(tickMs) && tickMs > 0 ? tickMs : Date.now();
    const lastMid = this.lastAcceptedMidBySymbol.get(symbol);
    const lastTs = this.lastAcceptedTsBySymbol.get(symbol) || 0;

    if (!Number.isFinite(lastMid) || lastMid <= 0) {
      this.markAcceptedPrice(symbol, midPrice, ts);
      return true;
    }

    // Allow wider price movement after long market pauses/session transitions.
    const elapsedMs = Math.max(0, ts - lastTs);
    if (elapsedMs > (10 * 60 * 1000)) { // Reduced from 45m to 10m for better reactivity
      this.markAcceptedPrice(symbol, midPrice, ts);
      return true;
    }

    const jumpPct = Math.abs((midPrice - lastMid) / lastMid) * 100;
    const thresholdPct = this.getSpikeThresholdPercent(symbol);
    if (jumpPct <= thresholdPct) {
      this.markAcceptedPrice(symbol, midPrice, ts);
      return true;
    }

    // Quarantine spikes: require a second near-identical anomalous tick before acceptance.
    const pending = this.pendingSpikeBySymbol.get(symbol);
    if (pending) {
      const withinPendingBand = Math.abs((midPrice - pending.price) / pending.price) * 100 <= 0.25;
      const withinWindow = (ts - pending.firstSeenAt) <= 15000;
      if (withinPendingBand && withinWindow) {
        pending.confirmations += 1;
        pending.lastSeenAt = ts;
        //Sanket v2.0 - Require 5 confirmations to prevent repeated bad ticks from passing through
        if (pending.confirmations >= 5) {
          this.markAcceptedPrice(symbol, midPrice, ts);
          return true;
        }
        this.pendingSpikeBySymbol.set(symbol, pending);
        return false;
      }
    }

    this.pendingSpikeBySymbol.set(symbol, {
      price: midPrice,
      confirmations: 1,
      firstSeenAt: ts,
      lastSeenAt: ts
    });
    console.warn(`[AllTick] Spike rejected for ${symbol}: ${lastMid} -> ${midPrice} (${jumpPct.toFixed(2)}%)`);
    return false;
  }

  /**
   * Returns the AllTick-native symbol code (e.g. 'XAUUSD.i' -> 'XAUUSD').
   * Handles case-insensitive input by normalizing the base (uppercase) while
   * preserving the lowercase .i suffix convention used in symbolMap keys.
   */
  normalizeSymbol(symbol) {
    if (!symbol) return '';
    const clean = canonicalNormalize(symbol);
    const meta = SYMBOL_REGISTRY[clean];
    return meta ? meta.providerCode : clean;
  }

  async connect() {
    // Check WebSocket cooldown
    if (Date.now() < this.wsCooldownUntil) {
      console.warn(`[AllTick] ❄️ Skipping connection attempt (WS Cooldown active for ${Math.ceil((this.wsCooldownUntil - Date.now()) / 1000)}s)`);
      return;
    }

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    if (Date.now() < this.wsCooldownUntil) {
      const wait = Math.round((this.wsCooldownUntil - Date.now()) / 1000);
      console.warn(`[AllTick] ❄️ WS Connection paused due to 429 Cooldown. Waiting ${wait}s...`);
      return;
    }

    const token = ALLTICK_TOKEN();
    if (!token) {
        console.error('[AllTick] Missing AllTick token in .env');
        return;
    }

    const wsUrl = `wss://quote.alltick.io/quote-b-ws-api?token=${token}`;
    console.log(`[AllTick] Connecting to WebSocket (${wsUrl})...`);

    
    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.on('open', () => {
        console.log('[AllTick] ✅ WebSocket Connected successfully to', wsUrl);
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.lastMessageTime = Date.now(); // Reset on connect
        this.startHeartbeat();
        this.resubscribeAll();
      });
      this.ws.on('message', (message) => {
        try {
          const data = JSON.parse(message);
          this.handleMessage(data);
        } catch (err) {
          console.error('[AllTick] Error parsing message:', err.message);
        }
      });

      this.ws.on('close', (code, reason) => {
        console.warn(`[AllTick] Connection closed: ${code} ${reason}`);
        this.isConnected = false;
        this.stopHeartbeat();
        this.handleReconnect();
      });

      this.ws.on('error', (err) => {
        console.error('[AllTick] WebSocket error:', err.message);
        // Handle 429 specifically on socket upgrade
        if (err.message.includes('429')) {
          console.error('[AllTick] 🚨 WS Rate limit hit (429). Entering 30s cooldown.');
          this.wsCooldownUntil = Date.now() + 30000;
          this.restCooldownUntil = Date.now() + 30000; 
        }

      });
    } catch (err) {
      console.error('[AllTick] Connection failed:', err.message);
      this.handleReconnect();
    }
  }

  handleReconnect() {
    if (Date.now() < this.wsCooldownUntil) return;

    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      // Exponential backoff capped at 30s (Faster recovery for production systems)
      const delay = Math.min(2000 * Math.pow(1.5, this.reconnectAttempts), 30000);
      console.log(`[AllTick] 🔄 Reconnecting in ${Math.round(delay/1000)}s... (Attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
      setTimeout(() => this.connect(), delay);
    } else {
      console.error('[AllTick] ❌ Max reconnection attempts reached. Please restart the backend.');
    }
  }

  startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeatInterval = setInterval(() => {
      const now = Date.now();
      
      // ✅ Deadlock Detection: If no message (tick or heartbeat response) for 35s, force reconnect
      if (this.isConnected && (now - this.lastMessageTime > 35000)) {
        console.warn(`[AllTick] ⚠️ Connection deadlock detected (No data for 35s). Forcing reconnect...`);
        if (this.ws) this.ws.close();
        return;
      }

      if (this.isConnected && this.ws.readyState === WebSocket.OPEN) {
        // Correct AllTick heartbeat: cmd_id 22000, must include data: {}
        this.ws.send(JSON.stringify({
          cmd_id: 22000,
          seq_id: this.seqId++,
          trace: uuidv4(),
          data: {}
        }));
      }
    }, 10000); // 10 second WebSocket ping
  }

  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  handleMessage(data) {
    if (!data) return;

    // Reset watchdog on every message from server
    this.lastMessageTime = Date.now();

    const cmdId = data.cmd_id;
    
    // 22001 is the heartbeat response
    if (cmdId === 22001) return;
    
    // 22998 is the push message for real-time prices
    if (cmdId === 22998) {
        const tick = data.data;
        if (!tick || !tick.code) return;
        
        // 🚀 THE FIX: Use SYMBOL_REGISTRY mapping for reverse lookup instead of hardcoded symbolMap
        let appSymbol = tick.code;
        const registryEntry = Object.entries(SYMBOL_REGISTRY).find(([k, v]) => v.providerCode === tick.code);
        if (registryEntry) appSymbol = registryEntry[0];

        if (tick.code === 'XAUUSD' || appSymbol.includes('XAUUSD')) {
            // Check if market is open before logging or processing
            if (!isMarketOpen(appSymbol)) {
              if (Math.random() < 0.001) console.log(`[AllTick] 🚪 Market Closed: Skipping ${appSymbol} tick.`);
              return;
            }
            console.log(`[AllTick] 📥 LIVE TICK: ${tick.code} -> ${appSymbol} @ ${tick.price}`);
        } else {
            if (!isMarketOpen(appSymbol)) return;
        }


        const lastPrice = parseFloat(tick.price) || 0;
        
        let tickMs = parseInt(tick.tick_time);
        if (tickMs < 100000000000) tickMs *= 1000;

        const tickTime = tickMs ? new Date(tickMs) : new Date();

        if (!this.shouldAcceptTickPrice(appSymbol, lastPrice, tickMs)) {
          return;
        }

        // Standardize Bid/Ask/Mid based on lastPrice and cached spread
        const cached = this.prices[appSymbol];
        const lastSpread = cached && Number.isFinite(cached.spread) ? cached.spread : (lastPrice * 0.0001);
        
        const bid = lastPrice - (lastSpread / 2);
        const ask = lastPrice + (lastSpread / 2);
        
        const normalized = priceNormalizer.normalizePrice(appSymbol, bid, ask, tickTime);
        const mid = normalized.mid || (normalized.bid + normalized.ask) / 2;
        
        const priceData = {
          ...normalized,
          mid,                 // ✅ Authority mid price for chart & UI sync
          last:      lastPrice,
          tickMs,              // ✅ Provider timestamp — used by CandleEngine for bucket assignment
          tick_time: tick.tick_time,
          provider:  'alltick'
        };

        this.setLivePrice(appSymbol, priceData);
        this.notifySubscribers(appSymbol, priceData);
        // CandleEngine subscribes via addSubscriber() and handles all OHLCV state
        return;
    }

    if (cmdId === 22004 || cmdId === 22005 || cmdId === 11002 || (data.event && data.data)) {
      const payload = data.data;
      if (!payload) return;

      const ticks = payload.symbol_list || (Array.isArray(payload) ? payload : [payload]);
      
      ticks.forEach(tick => {
        const symbol = tick.code || tick.symbol;
        if (!symbol) return;

        const appSymbol = this.reverseSymbolMap[symbol] || symbol;

        let tickMs = tick.timestamp ? parseInt(tick.timestamp) : 0;
        if (tickMs > 0 && tickMs < 100000000000) tickMs *= 1000;

        let bid = parseFloat(tick.bid_price || tick.last_price || tick.price || tick.close) || 0;
        let ask = parseFloat(tick.ask_price || tick.last_price || tick.price || tick.close) || 0;
        
        // Add tiny spread if bid/ask are identical
        if (ask === bid && bid > 0) {
            ask += (bid * 0.00005);
        }

        const tickTime = tickMs ? new Date(tickMs) : new Date();
        const normalized = priceNormalizer.normalizePrice(appSymbol, bid, ask, tickTime);
        const mid = normalized.mid || (normalized.bid + normalized.ask) / 2;

        if (!this.shouldAcceptTickPrice(appSymbol, mid, tickMs || Date.now())) {
          return;
        }

        const priceData = {
          ...normalized,
          mid,                 // ✅ Authority mid price
          last: parseFloat(tick.last_price || tick.price || tick.close) || 0,
          tickMs: tickMs || Date.now(),
          provider: 'alltick'
        };

        this.setLivePrice(appSymbol, priceData);
        this.notifySubscribers(appSymbol, priceData);
      });
    }
  }

  resubscribeAll() {
    const symbols = new Set([...this.subscribedSymbols, ...this.prioritySymbols]);
    if (symbols.size > 0) {
      this.subscribeToSymbols(Array.from(symbols));
    }
  }

  subscribeToSymbols(symbols) {
    if (!Array.isArray(symbols)) symbols = [symbols];
    
    const alltickSymbols = [...new Set(symbols.map(s => this.normalizeSymbol(s)))];
    
    if (this.isConnected && this.ws.readyState === WebSocket.OPEN) {
      const msg = {
        cmd_id: 22004, // Use 22004 for transaction quote subscription
        seq_id: this.seqId++,
        trace: uuidv4(),
        data: {
          symbol_list: alltickSymbols.map(s => ({
            code: s
          }))
        }
      };
      this.ws.send(JSON.stringify(msg));
    }
  }

  async getHistoricalCandles(symbol, timeframe = '1m', startTime, endTime, limit = 500, preferLive = false) {
    // 0. Use 'latest' (undefined endTime) only if preferLive is true AND no explicit endTime is provided
    const effectiveEndTime = (preferLive && !endTime) ? undefined : endTime;
    
    // Check REST cooldown
    if (Date.now() < this.restCooldownUntil) {
      console.warn(`[AllTick] ❄️ REST Cooldown active (${Math.ceil((this.restCooldownUntil - Date.now()) / 1000)}s remaining)`);
      // Standardize cache check during cooldown
      const fallbackSymbol = this.normalizeSymbol(symbol);
      const fallbackKey = `${fallbackSymbol}|${timeframe}|${effectiveEndTime || 'latest'}|${limit}`;
      if (this.historyCache.has(fallbackKey)) {
        return { success: true, candles: this.historyCache.get(fallbackKey).data, source: 'memory_cache_cooldown' };
      }
      return { success: false, candles: [], error: 'rate_limited', source: 'cooldown' };
    }

    const token = ALLTICK_TOKEN();
    const restUrl = ALLTICK_REST_URL();
    const alltickSymbol = this.normalizeSymbol(symbol);

    // Business Plan allows most symbols. Blacklist logic disabled for $199 plan.
    if (this.unsupportedSymbols.has(alltickSymbol)) {
      // return { success: false, candles: [], error: 'code_invalid', source: 'blacklist' };
    }

    //Sanket v2.0 - Added 2h timeframe mapping (AllTick doesn't have native 2h, use 1h and double count)
    //Sanket v2.0 - Added 3m timeframe mapping (AllTick has no native 3m, fetch 1m and aggregate)
    const timeframeMap = {
      '1m': 1, '3m': 1, '5m': 2, '15m': 3, '30m': 4, '1h': 5, '2h': 5, '4h': 7, '1d': 8, '1w': 9, '1M': 10
    };
    const klineType = timeframeMap[timeframe] || 1;
    //Sanket v2.0 - BUFFERED FETCH: For higher timeframes (1D, 1W, 1M), always fetch the maximum 
    // supported by AllTick (5000) to ensure aggregation has enough raw data to fill the range.
    // This resolves the 'Returned data should be in range' error for symbols like UK100.
    const adjustedLimit = ['1d', '1w', '1M'].includes(timeframe) ? 5000 
      : timeframe === '2h' ? Math.min(limit * 2, 5000)
      : timeframe === '3m' ? Math.min(limit * 3, 5000)
      : limit;

    const isHighTF = ['1d', '1w', '1M'].includes(timeframe);
    const cacheKey = `hist:${alltickSymbol}:${timeframe}:end:${effectiveEndTime || 'latest'}:${adjustedLimit}:v6`;
    
    if (this.historyCache.has(cacheKey) && !isHighTF) {
      const cached = this.historyCache.get(cacheKey);
      if (Date.now() - cached.timestamp < 300000) { // 5 min cache
        return { success: true, candles: cached.data, source: 'memory_cache' };
      }
    }

    const queryPayload = {
      data: {
        code: alltickSymbol,
        kline_type: klineType,
        adjust_type: 0
      }
    };

    // AllTick Strategy: 
    // If both start and end are provided, prioritize 'end' to avoid 400 "request data param invalid"
    // The limit (query_kline_num) ensures we get enough bars backward from the end point.
    if (startTime && effectiveEndTime) {
       // We prioritize endTime (backward fetch) as it's more reliable for range queries in AllTick
       let ts = parseInt(effectiveEndTime);
       if (ts > 100000000000) ts = Math.floor(ts / 1000);
       queryPayload.data.kline_timestamp_end = ts;
    } else if (effectiveEndTime) {
       let ts = parseInt(effectiveEndTime);
       if (ts > 100000000000) ts = Math.floor(ts / 1000);
       queryPayload.data.kline_timestamp_end = ts;
    } else if (startTime) {
       let ts = parseInt(startTime);
       if (ts > 100000000000) ts = Math.floor(ts / 1000);
       queryPayload.data.kline_timestamp_start = ts;
    }

    // Always include limit for stability
    queryPayload.data.query_kline_num = Math.min(adjustedLimit, 5000);


    const url = `${restUrl}/kline?token=${token}&query=${encodeURIComponent(JSON.stringify(queryPayload))}`;

    // ✅ ELITE Parallel Execution ($199 Business Upgrade)
    await this.acquireRestSlot();
    try {
      let attempts = 0;
      const maxRetries = 2;
      
      while (attempts <= maxRetries) {
        try {
          const response = await fetch(url);

          if (response.status === 429) {
            attempts++;
            console.warn(`[AllTick] 🚨 Rate limit hit (429) for ${alltickSymbol}. Entering 10s REST cooldown.`);
            this.restCooldownUntil = Date.now() + 10000;
            await new Promise(resolve => setTimeout(resolve, 2000));
            continue;
          }

          if (!response.ok) {
            const errBody = await response.text().catch(() => '');
            console.error(`[AllTick] ❌ REST API Failure: HTTP ${response.status} for ${alltickSymbol}`, {
                body: errBody.substring(0, 500),
                url: url.replace(token, 'REDACTED')
            });
            
            if (errBody.includes('code invalid') || response.status === 600) {
              console.warn(`[AllTick] ⚠️ Symbol not supported by AllTick: ${alltickSymbol} (HTTP ${response.status}, code invalid). Blacklisting for this session.`);
              return { success: false, candles: [], error: 'code_invalid', source: 'api' };
            }
            throw new Error(`HTTP ${response.status}: ${errBody.substring(0, 100)}`);
          }
          let result = await response.json();
          
          if (result.ret !== 0 && result.ret !== 200 || !result.data || !result.data.kline_list || result.data.kline_list.length === 0) {
            if (queryPayload.data.kline_timestamp_end) {
              // ✅ Elite: Release current slot and re-acquire for retry to maintain fair queueing
              this.activeRestCount--;
              this.processRestQueue();
              
              await this.acquireRestSlot();
              
              delete queryPayload.data.kline_timestamp_end;
              const retryUrl = `${restUrl}/kline?token=${token}&query=${encodeURIComponent(JSON.stringify(queryPayload))}`;
              
              const retryRes = await fetch(retryUrl);
              if (retryRes.status === 429) {
                attempts++;
                await new Promise(resolve => setTimeout(resolve, 3000));
                continue; 
              }
              if (retryRes.ok) result = await retryRes.json();
            }
          }

          if (result.ret !== 0 && result.ret !== 200 || !result.data || !result.data.kline_list) {
            return { success: false, candles: [], error: result.msg || 'api_invalid_response', source: 'api' };
          }
          
          let candles = result.data.kline_list.map(c => ({
            time: parseInt(c.timestamp) * 1000,
            open: parseFloat(c.open_price),
            high: parseFloat(c.high_price),
            low: parseFloat(c.low_price),
            close: parseFloat(c.close_price),
            volume: parseFloat(c.volume) || 0
          })).sort((a, b) => a.time - b.time);

          //Sanket v2.0 - Aggregate 1h candles into 2h candles since AllTick has no native 2h
          if (timeframe === '2h' && candles.length > 1) {
            const aggregated = [];
            for (let i = 0; i < candles.length; i += 2) {
              const c1 = candles[i];
              const c2 = candles[i + 1];
              if (c2) {
                aggregated.push({
                  time: c1.time,
                  open: c1.open,
                  high: Math.max(c1.high, c2.high),
                  low: Math.min(c1.low, c2.low),
                  close: c2.close,
                  volume: c1.volume + c2.volume
                });
              } else {
                aggregated.push(c1);
              }
            }
            candles = aggregated;
          }

          if (timeframe === '3m' && candles.length > 1) {
            const THREE_MIN_MS = 3 * 60 * 1000;
            const buckets = new Map();
            for (const c of candles) {
              const bucket = Math.floor(c.time / THREE_MIN_MS) * THREE_MIN_MS;
              const ex = buckets.get(bucket);
              if (!ex) {
                buckets.set(bucket, { time: bucket, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume || 0 });
              } else {
                ex.high = Math.max(ex.high, c.high);
                ex.low = Math.min(ex.low, c.low);
                ex.close = c.close;
                ex.volume += c.volume || 0;
              }
            }
            candles = Array.from(buckets.values()).sort((a, b) => a.time - b.time);
          }

          this.historyCache.set(cacheKey, {
            timestamp: Date.now(),
            data: candles
          });

          return { success: true, candles, source: 'api' };
        } catch (error) {
          console.error(`[AllTick] REST error for ${alltickSymbol}:`, error);
          return { success: false, candles: [], error: error.message, source: 'api_error' };
        }
      }
      return { success: false, candles: [], error: 'max_retries_exceeded', source: 'api' };
    } finally {
      this.activeRestCount--;
      this.processRestQueue();
    }
  }

  addSubscriber(callback) {
    this.subscribers.add(callback);
    return () => this.subscribers.delete(callback);
  }

  notifySubscribers(symbol, price) {
    this.subscribers.forEach(callback => {
      try {
        callback(symbol, price);
      } catch (err) {
        // Log subscriber errors — CandleEngine errors must not be silently swallowed
        console.error('[AllTick] Subscriber callback threw:', err.message);
      }
    });
  }

  // ==========================================
  // REDIS HELPER FUNCTIONS
  // ==========================================

  async setLivePrice(symbol, data) {
    try {
      if (!symbol || !data) return;
      
      //Sanket v2.0 - Store prices with plain uppercase symbol (no .i suffix)
      const targetSymbol = String(symbol).toUpperCase().replace(/\.I$/i, '');
      //Sanket v2.0 - Add receivedAt so freshness check uses server receive time, not exchange tick time
      const payloadString = JSON.stringify({ ...data, symbol: targetSymbol, receivedAt: Date.now() });
      
      // 1. Store the newest price in Redis HSET (Strictly canonical .i only)
      await redisClient.hset('live_prices', targetSymbol, payloadString);
      
      // 2. Publish for real-time WebSocket broadcasting
      await redisClient.publish('price_updates', payloadString);
      
      // 3. Update local memory cache
      this.prices[targetSymbol] = data;
    } catch (err) {
      console.error('[Redis] Failed to set live price:', err.message);
    }
  }

  async getLivePrice(symbol) {
    try {
      if (!symbol) return null;
      const targetSymbol = String(symbol);
      const data = await redisClient.hget('live_prices', targetSymbol);
      
      if (data) return JSON.parse(data);
      
      // ✅ ELITE Fallback: Memory cache (v7.77 Resilience)
      if (this.prices[targetSymbol]) return this.prices[targetSymbol];
      
      return null;
    } catch (err) {
      console.error('[Redis] Failed to get live price:', err.message);
      return this.prices[symbol] || null;
    }
  }

  async getAllPrices() {
    try {
      const data = await redisClient.hgetall('live_prices');
      const parsed = {};
      for (const [sym, val] of Object.entries(data)) {
        //Sanket v2.0 - Skip legacy .i suffix keys that create stale duplicate prices
        if (/\.i$/i.test(sym)) continue;
        parsed[sym] = JSON.parse(val);
      }
      return parsed;
    } catch (err) {
      console.error('[Redis] Failed to get all prices:', err.message);
      return {};
    }
  }

  async getPricesByCategory() {
    const allPrices = await this.getAllPrices();
    const categories = {
      'Forex': {},
      'Metals': {},
      'Crypto': {},
      'Indices': {},
      'All': {}
    };

    Object.entries(allPrices).forEach(([symbol, data]) => {
      categories['All'][symbol] = data;
      const s = symbol.toUpperCase();
      if (s.includes('USD') || s.includes('JPY') || s.includes('EUR')) {
        if (s.startsWith('XAU') || s.startsWith('XAG')) categories['Metals'][symbol] = data;
        else if (s.startsWith('BTC') || s.startsWith('ETH')) categories['Crypto'][symbol] = data;
        else categories['Forex'][symbol] = data;
      }
    });
    
    return categories;
  }

  setPrioritySymbols(symbols) {
    if (!Array.isArray(symbols)) return [];
    this.prioritySymbols = symbols;
    if (this.isConnected) {
      this.resubscribeAll(); // Prevent destroying the global background stream
    }
    return symbols;
  }

  getSupportedSymbols() {
    return Object.keys(this.symbolMap);
  }

  isSymbolSupported(symbol) {
    if (!symbol) return false;
    const s = String(symbol).toUpperCase();
    const base = s.replace(/\.I$/, '');
    const targetWithSuffix = `${base}.i`;
    
    // Check with .i, then base, then original
    return !!(this.symbolMap[targetWithSuffix] || this.symbolMap[base] || this.symbolMap[symbol] || this.symbolMap[symbol.toLowerCase()]);
  }

  async getPrice(symbol) {
    return await this.getLivePrice(symbol);
  }

  getSymbolInfo(symbol) {
    const s = canonicalNormalize(symbol);
    const meta = SYMBOL_REGISTRY[s] || {};
    
    // 1. Pull exact pricescale from Master Config
    let pricescale = meta.pricescale;

    // 2. Fallback logic if symbol isn't mapped
    if (!pricescale) {
      if (s.includes("JPY") || s.startsWith("XAU") || s.includes("BTC") || s.includes("ETH") || s.includes("SOL") || s.includes("BNB") || s.includes("LTC")) pricescale = 100;
      else if (s.startsWith("XAG") || s.includes("NGAS") || s.includes("COPPER")) pricescale = 1000;
      else if (s.includes("US30") || s.includes("US100") || s.includes("UK100") || s.includes("SPA") || s.includes("GER") || s.includes("FRA")) pricescale = 10;
      else if (s.includes("XRP") || s.includes("ADA") || s.includes("DOGE")) pricescale = 10000;
      else pricescale = 100000; // Default Forex fiat
    }

    // 3. Compute decimals required for the UI / TradingView
    let digits = Math.round(Math.log10(pricescale));
    if (!Number.isFinite(digits) || digits < 0) digits = 5;

    return {
      symbol: symbol,
      digits: digits,
      pricescale: pricescale,
      minmov: 1
    };
  }

  async disconnect() {
    this.stopHeartbeat();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
  }

  /**
   * REMOVED: syncLivePriceToTiers eliminated.
   * CandleEngine now owns all real-time OHLCV state and Redis ZSET writes.
   * This stub is retained for zero-downtime backward compatibility.
   */
  async syncLivePriceToTiers(_symbol, _tick) {
    // No-op — CandleEngine handles all timeframe updates
  }

}

export default new AllTickApiService();
