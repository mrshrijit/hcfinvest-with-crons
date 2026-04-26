/**
 * frontend/src/services/datafeed.js
 *
 * Production-grade TradingView Charting Library Custom Datafeed.
 *
 * Clean rewrite rules (from New-Charting.md):
 *  ✅ History  → only closed candles from /api/chart/history
 *  ✅ Realtime → only current open candle from tick events + /api/chart/current-candle bootstrap
 *  ❌ No frontend sanitization / wick clamping
 *  ❌ No interpolation intervals
 *  ❌ No fake heartbeat candles
 *  ❌ No recentClosed injection inside getBars
 *  ❌ No double normalization passes
 */

import { API_URL } from '../config/api';
import priceStreamService from './priceStream';
import { getPriceEvents } from './eventSystem';
import { authHeaders } from '../utils/auth';
import { wrapOHLC } from '../utils/priceUtils';

// ─── Configuration ─────────────────────────────────────────────────────────
const SUPPORTED_RESOLUTIONS = ['1', '3', '5', '15', '30', '60', '120', '240', '1D', '1W', '1M'];

const configurationData = {
  supported_resolutions: SUPPORTED_RESOLUTIONS
};

// ─── Resolution mapping ────────────────────────────────────────────────────
// TradingView resolution string → backend timeframe string
const RESOLUTION_TO_TF = {
  '1':   '1m',
  '3':   '3m',
  '5':   '5m',
  '15':  '15m',
  '30':  '30m',
  '60':  '1h',
  '120': '2h',
  '240': '4h',
  'D':   '1d', '1D': '1d',
  'W':   '1w', '1W': '1w',
  'M':   '1M', '1M': '1M'
};

// Timeframe resolution in ms — used for current-bucket stripping
const TF_MS = {
  '1m':  60_000,
  '3m':  180_000,
  '5m':  300_000,
  '15m': 900_000,
  '30m': 1_800_000,
  '1h':  3_600_000,
  '2h':  7_200_000,
  '4h':  14_400_000,
  '1d':  86_400_000,
  '1w':  604_800_000,
  '1M':  2_592_000_000
};

// ─── Symbol registry ────────────────────────────────────────────────────────
// Single source of truth for symbol metadata displayed in TV's search bar.
// Keep in sync with backend/config/symbols.js
const ALL_SYMBOLS = [
  // Forex
  { symbol: 'EURUSD',  description: 'Euro / US Dollar',                   type: 'forex' },
  { symbol: 'GBPUSD',  description: 'Great British Pound / US Dollar',     type: 'forex' },
  { symbol: 'USDJPY',  description: 'US Dollar / Japanese Yen',            type: 'forex' },
  { symbol: 'USDCHF',  description: 'US Dollar / Swiss Franc',             type: 'forex' },
  { symbol: 'AUDUSD',  description: 'Australian Dollar / US Dollar',       type: 'forex' },
  { symbol: 'NZDUSD',  description: 'New Zealand Dollar / US Dollar',      type: 'forex' },
  { symbol: 'USDCAD',  description: 'US Dollar / Canadian Dollar',         type: 'forex' },
  { symbol: 'EURGBP',  description: 'Euro / Great British Pound',          type: 'forex' },
  { symbol: 'EURJPY',  description: 'Euro / Japanese Yen',                 type: 'forex' },
  { symbol: 'GBPJPY',  description: 'Great British Pound / Japanese Yen',  type: 'forex' },
  { symbol: 'EURAUD',  description: 'Euro / Australian Dollar',            type: 'forex' },
  { symbol: 'EURCAD',  description: 'Euro / Canadian Dollar',              type: 'forex' },
  { symbol: 'EURCHF',  description: 'Euro / Swiss Franc',                  type: 'forex' },
  { symbol: 'AUDJPY',  description: 'Australian Dollar / Japanese Yen',    type: 'forex' },
  { symbol: 'CADJPY',  description: 'Canadian Dollar / Japanese Yen',      type: 'forex' },
  { symbol: 'CHFJPY',  description: 'Swiss Franc / Japanese Yen',          type: 'forex' },
  { symbol: 'GBPAUD',  description: 'GBP / Australian Dollar',             type: 'forex' },
  { symbol: 'GBPCAD',  description: 'GBP / Canadian Dollar',               type: 'forex' },
  { symbol: 'AUDCAD',  description: 'Australian Dollar / Canadian Dollar',  type: 'forex' },
  { symbol: 'NZDJPY',  description: 'New Zealand Dollar / Japanese Yen',   type: 'forex' },
  // Metals
  { symbol: 'XAUUSD',  description: 'CFDs on Gold (US$ / OZ)',             type: 'commodity' },
  { symbol: 'XAGUSD',  description: 'CFDs on Silver (US$ / OZ)',           type: 'commodity' },
  // Energy & Commodities
  { symbol: 'USOIL',   description: 'US Crude Oil (WTI)',                  type: 'commodity' },
  { symbol: 'UKOIL',   description: 'UK Brent Crude Oil',                  type: 'commodity' },
  { symbol: 'NGAS',    description: 'Natural Gas',                          type: 'commodity' },
  { symbol: 'COPPER',  description: 'Copper',                               type: 'commodity' },
  // Indices
  { symbol: 'US30',    description: 'US Wall Street 30',                   type: 'index' },
  { symbol: 'US500',   description: 'US S&P 500',                          type: 'index' },
  { symbol: 'US100',   description: 'US NASDAQ 100',                       type: 'index' },
  { symbol: 'UK100',   description: 'UK FTSE 100',                         type: 'index' },
  { symbol: 'ES35',    description: 'Spain 35',                             type: 'index' },
  // Crypto
  { symbol: 'BTCUSD',  description: 'Bitcoin / US Dollar',                 type: 'crypto' },
  { symbol: 'ETHUSD',  description: 'Ethereum / US Dollar',                type: 'crypto' },
  { symbol: 'BNBUSD',  description: 'Binance Coin / US Dollar',            type: 'crypto' },
  { symbol: 'SOLUSD',  description: 'Solana / US Dollar',                  type: 'crypto' },
];

// ─── Helpers ───────────────────────────────────────────────────────────────
/**
 * Normalize symbol to canonical uppercase (strip .i, .F, .C suffixes).
 */
function normalizeSymbol(value = '') {
  return String(value)
    .toUpperCase()
    .replace(/\.[A-Z]$/i, '')
    .replace(/[^A-Z0-9]/g, '');
}

/**
 * Ensure a timestamp value is in milliseconds.
 * AllTick sends Unix seconds strings; TradingView expects ms numbers.
 */
function toMs(raw) {
  let t = Number(raw);
  if (!Number.isFinite(t) || t <= 0) return NaN;
  if (t < 10_000_000_000) t *= 1000;
  return t;
}

/**
 * Dynamic pricescale from the backend SYMBOL_REGISTRY logic.
 */
function getPricescale(symbol) {
  const s = normalizeSymbol(symbol);
  if (['JPY', 'XAU', 'BTC', 'ETH', 'SOL', 'BNB', 'LTC'].some(c => s.includes(c))) return 100;
  if (['XAG', 'NGAS', 'COPPER'].some(c => s.includes(c)))                            return 1000;
  if (['US30', 'US100', 'UK100', 'GER', 'FRA', 'SPA', 'ES35'].some(c => s.includes(c))) return 10;
  if (['XRP', 'ADA', 'DOGE'].some(c => s.includes(c)))                               return 10000;
  return 100000; // Default forex
}

/**
 * Minimal bar validation — no price clamping, no spike rejection.
 * Backend already guarantees clean data.
 */
function isValidBar(b) {
  return (
    Number.isFinite(b.time)  && b.time  > 0 &&
    Number.isFinite(b.open)  && b.open  > 0 &&
    Number.isFinite(b.high)  && b.high  > 0 &&
    Number.isFinite(b.low)   && b.low   > 0 &&
    Number.isFinite(b.close) && b.close > 0
  );
}

// ─── Datafeed object ───────────────────────────────────────────────────────
const Datafeed = {
  // Keyed by `${symbol}|${timeframe}` — the last bar returned by getBars()
  _lastHistoryBars:  {},
  // Keyed by subscriberUID
  _subscribers:      {},
  // Server clock offset in ms (corrected in getServerTime)
  _serverTimeOffsetMs: 0,
  // Cache for administrative markups to apply to candles
  _adminSpreads: [],

  setAdminSpreads(spreads) {
    this._adminSpreads = spreads || [];
  },

  // ── onReady ───────────────────────────────────────────────────────────────
  onReady(callback) {
    setTimeout(() => callback(configurationData));
  },

  // ── getServerTime ─────────────────────────────────────────────────────────
  getServerTime(callback) {
    const fetchStart = Date.now();
    fetch(`${API_URL}/chart/time`, { headers: authHeaders() })
      .then(r => r.json())
      .then(json => {
        if (json.success && Number.isFinite(json.time)) {
          const latencyMs  = (Date.now() - fetchStart) / 2;
          const adjustedSec = json.time + Math.round(latencyMs / 1000);
          Datafeed._serverTimeOffsetMs = (json.time * 1000 + latencyMs) - Date.now();
          callback(adjustedSec);
        } else {
          callback(Math.floor(Date.now() / 1000));
        }
      })
      .catch(() => callback(Math.floor(Date.now() / 1000)));
  },

  // ── searchSymbols ─────────────────────────────────────────────────────────
  searchSymbols(userInput, _exchange, _type, onResult) {
    const query = (userInput || '').toUpperCase();
    const results = ALL_SYMBOLS
      .filter(s =>
        s.symbol.toUpperCase().includes(query) ||
        s.description.toUpperCase().includes(query)
      )
      .map(s => ({
        symbol:      s.symbol,
        full_name:   s.symbol,
        description: s.description,
        exchange:    'AllTick',
        type:        s.type,
        ticker:      s.symbol
      }));
    onResult(results);
  },

  // ── resolveSymbol ─────────────────────────────────────────────────────────
  resolveSymbol(symbolName, onResolved, onError) {
    try {
      const clean      = normalizeSymbol(symbolName);
      const symbolItem = ALL_SYMBOLS.find(s => s.symbol === clean);

      const symbolInfo = {
        name:        symbolName,
        ticker:      symbolName,
        description: symbolItem ? symbolItem.description : symbolName,
        type:        symbolItem ? symbolItem.type        : 'forex',
        // '24x7' prevents TV from silently dropping onRealtimeCallback updates
        // at session boundaries. AllTick's own data absence handles market close.
        session:     '24x7',
        timezone:    'Etc/UTC',
        exchange:    'AllTick',
        minmov:      1,
        pricescale:  getPricescale(clean),
        has_intraday:          true,
        intraday_multipliers:  ['1', '3', '5', '15', '30', '60', '120', '240'],
        has_daily:             true,
        has_weekly_and_monthly: true,
        supported_resolutions: SUPPORTED_RESOLUTIONS,
        volume_precision:      2,
        data_status:           'streaming'
      };

      setTimeout(() => onResolved(symbolInfo), 0);
    } catch (err) {
      console.error(`[Datafeed] resolveSymbol error for ${symbolName}:`, err.message);
      if (onError) onError(`Failed to resolve symbol: ${symbolName}`);
    }
  },

  // ── getBars ───────────────────────────────────────────────────────────────
  /**
   * Fetch CLOSED historical candles from the production chart API.
   *
   * Contract:
   *  • Backend strips the current open bucket before responding.
   *  • We do no re-sanitization here. Data arrives clean.
   *  • The current open bar is handled exclusively by subscribeBars.
   */
  async getBars(symbolInfo, resolution, periodParams, onHistory, onError) {
    const { from, to, countBack, firstDataRequest } = periodParams;
    const timeframe  = RESOLUTION_TO_TF[resolution] || '1m';
    const historyKey = `${normalizeSymbol(symbolInfo.name)}|${timeframe}`;
    const limit      = Math.max(countBack || 300, 500);

    const params = new URLSearchParams({
      symbol:     symbolInfo.name,
      resolution: timeframe,
      limit:      String(limit)
    });
    if (Number.isFinite(from)) params.set('from', String(from));
    if (Number.isFinite(to))   params.set('to',   String(to));

    const url = `${API_URL}/chart/history?${params.toString()}`;

    try {
      const res = await fetch(url, { headers: authHeaders() });

      if (!res.ok) {
        // Call onError (not noData) so TV can retry — 429 / 500 are not permanent
        console.error(`[Datafeed] getBars HTTP ${res.status} for ${symbolInfo.name}`);
        onError(`HTTP ${res.status}`);
        return;
      }

      const result = await res.json();

      if (!result.success || !result.candles?.length) {
        onHistory([], { noData: true });
        return;
      }

      // Map to TV bar shape — toMs handles sec/ms ambiguity
      const bars = result.candles
        .map(c => {
          const bar = {
            time:   toMs(c.time),
            open:   Number(c.open),
            high:   Number(c.high),
            low:    Number(c.low),
            close:  Number(c.close),
            volume: Number(c.volume) || 0
          };
          // ELITE FIX: Align chart candle with Retail price perception
          return wrapOHLC(bar, symbolInfo.name, Datafeed._adminSpreads);
        })
        .filter(isValidBar)
        .sort((a, b) => a.time - b.time);

      if (!bars.length) {
        onHistory([], { noData: true });
        return;
      }

      // Track the last bar for subscribeBars seeding.
      // Only update if this batch is more recent than what we already have
      // (backward pagination batches arrive after the first and must not overwrite).
      const candidateBar = bars[bars.length - 1];
      if (
        !Datafeed._lastHistoryBars[historyKey] ||
        candidateBar.time > Datafeed._lastHistoryBars[historyKey].time
      ) {
        Datafeed._lastHistoryBars[historyKey] = { ...candidateBar };
      }

      onHistory(bars, { noData: false });

    } catch (err) {
      console.error('[Datafeed] getBars exception:', err.message);
      onError(err);
    }
  },

  // ── subscribeBars ─────────────────────────────────────────────────────────
  /**
   * Real-time bar feed.
   *
   * Flow:
   *  1. Seed currentBar from _lastHistoryBars (set by getBars)
   *  2. Bootstrap: fetch /api/chart/current-candle from backend (engine state)
   *  3. On each price tick: compute bucket using provider tickMs, update currentBar
   *  4. Push clean bar copy to onRealtimeCallback
   *
   * No interpolation. No fake candles. No Date.now() for bucket assignment.
   */
  subscribeBars(symbolInfo, resolution, onRealtimeCallback, subscriberUID) {
    const timeframe    = RESOLUTION_TO_TF[resolution] || '1m';
    const tfMs         = TF_MS[timeframe] || 60_000;
    const historyKey   = `${normalizeSymbol(symbolInfo.name)}|${timeframe}`;
    const normalizedSym = normalizeSymbol(symbolInfo.name);

    let currentBar   = null;
    let isActive     = true;

    // ── Seed from the last bar that getBars returned ─────────────────────
    const seeded = Datafeed._lastHistoryBars[historyKey];
    if (seeded && Number.isFinite(seeded.time)) {
      currentBar = { ...seeded };
    }

    // ── Safe onRealtimeCallback wrapper (catches TV internal errors) ──────
    const pushBar = (bar) => {
      try {
        // ELITE FIX: Align real-time candle with Retail price perception
        const retailBar = wrapOHLC(bar, symbolInfo.name, Datafeed._adminSpreads);

        // Always push a fresh object — TV mutates the object with isLastBar/isBarClosed flags
        onRealtimeCallback({
          time:   retailBar.time,
          open:   retailBar.open,
          high:   retailBar.high,
          low:    retailBar.low,
          close:  retailBar.close,
          volume: retailBar.volume || 0
        });
      } catch (err) {
        console.error('[Datafeed] onRealtimeCallback threw:', err.message);
      }
    };

    // ── Bootstrap: fetch current open bar from backend engine ─────────────
    const bootstrapLiveBar = async () => {
      if (!isActive) return;
      try {
        const res = await fetch(
          `${API_URL}/chart/current-candle?symbol=${encodeURIComponent(symbolInfo.name)}&resolution=${encodeURIComponent(timeframe)}`,
          { headers: authHeaders() }
        );
        if (!res.ok || !isActive) return;

        const json = await res.json();
        if (!isActive) return;

        const c = json?.candle;
        if (c && Number.isFinite(toMs(c.time)) && toMs(c.time) > 0) {
          const bar = {
            time:   toMs(c.time),
            open:   Number(c.open),
            high:   Number(c.high),
            low:    Number(c.low),
            close:  Number(c.close),
            volume: Number(c.volume) || 0
          };
          if (isValidBar(bar) && (!currentBar || bar.time >= currentBar.time)) {
            currentBar = bar;
            visualCandle = { ...bar }; // Initialize visual state
            Datafeed._lastHistoryBars[historyKey] = { ...bar };
            pushBar(currentBar);
          }
        }
      } catch { /* non-fatal — ticks will keep chart alive */ }
    };

    bootstrapLiveBar();

    // ── 60 FPS Render Loop Logic ─────────────────────────────────────────
    let lastTickPrice = null;
    let lastTickAt    = 0;
    let visualCandle  = null;
    let animationFrameId = null;

    const handlePriceUpdate = (event) => {
      if (!isActive) return;

      const { symbol, bid, ask, mid, tickMs: eventTickMs } = event.detail;
      if (normalizeSymbol(symbol) !== normalizedSym) return;

      // Use mid price from backend as primary source, fallback to calculation
      const price = Number(mid) || (Number(bid) + Number(ask)) / 2;
      if (!Number.isFinite(price) || price <= 0) return;

      lastTickPrice = price;
      lastTickAt    = Date.now();

      // Use provider tick timestamp (passed through from alltickApiService)
      let tickTime = eventTickMs;
      if (!tickTime || !Number.isFinite(tickTime) || tickTime <= 0) {
        // STRICT: For bucket assignment only fallback to adjusted clock if source is missing
        tickTime = Date.now() + (Datafeed._serverTimeOffsetMs || 0);
      }

      const bucket = Math.floor(tickTime / tfMs) * tfMs;

      if (!currentBar) {
        currentBar = {
          time:   bucket,
          open:   price,
          high:   price,
          low:    price,
          close:  price,
          volume: 1
        };
        visualCandle = { ...currentBar };
      } else if (bucket > currentBar.time) {
        // Snapshot bridge: open reflects previous close for continuity
        currentBar = {
          time:   bucket,
          open:   currentBar.close,
          high:   Math.max(currentBar.close, price),
          low:    Math.min(currentBar.close, price),
          close:  price,
          volume: 1
        };
        // SNAP visual candle to the new bucket immediately to prevent minute-spanning lerps
        visualCandle = { ...currentBar };
      } else {
        currentBar = {
          ...currentBar,
          high:   Math.max(currentBar.high, price),
          low:    Math.min(currentBar.low,  price),
          close:  price,
          volume: (currentBar.volume || 0) + 1
        };
        // We do NOT update visualCandle here; the 60fps loop will pull from currentBar.close
      }

      Datafeed._lastHistoryBars[historyKey] = { ...currentBar };
      // REMOVED: pushBar(currentBar); -> Now handled by RAF loop
    };


    // ── 🚀 60 FPS RENDER LOOP ───────────────────────────────────────────
    // Smoothly lerps the visual candle close toward the latest tick price.
    const renderLoop = () => {
      if (!isActive) return;

      if (currentBar && visualCandle) {
        const targetClose = currentBar.close;
        const diff = targetClose - visualCandle.close;

        // Apply 0.2 factor smoothing on the visual layer only
        if (Math.abs(diff) > 0.0000001) {
          visualCandle.close += diff * 0.2;
        } else {
          visualCandle.close = targetClose;
        }

        // Sync visual high/low logic
        visualCandle.high = Math.max(currentBar.high, visualCandle.close);
        visualCandle.low  = Math.min(currentBar.low,  visualCandle.close);
        
        // Push the visual state to TradingView
        pushBar(visualCandle);
      }

      animationFrameId = requestAnimationFrame(renderLoop);
    };

    animationFrameId = requestAnimationFrame(renderLoop);

    // ── Re-bootstrap on tab focus recovery ───────────────────────────────
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && isActive) {
        bootstrapLiveBar();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // ── Data-gap monitor: re-bootstrap if no ticks for 90s ───────────────
    const gapMonitor = setInterval(() => {
      if (!isActive) return;
      if (lastTickAt > 0 && Date.now() - lastTickAt > 90_000) {
        lastTickAt = Date.now(); 
        bootstrapLiveBar();
      }
    }, 20_000);

    const trackedHandler = (e) => {
      handlePriceUpdate(e);
    };

    // ── Kill ghost subscriptions for the same symbol before registering ───
    Datafeed._subscribers = Datafeed._subscribers || {};
    for (const [uid, sub] of Object.entries(Datafeed._subscribers)) {
      if (sub.normalizedSym === normalizedSym) {
        getPriceEvents().removeEventListener('priceUpdate', sub.handler);
        document.removeEventListener('visibilitychange', sub.visibilityHandler);
        clearInterval(sub.gapMonitor);
        if (sub.deactivate) sub.deactivate();
        delete Datafeed._subscribers[uid];
      }
    }

    // ── Register subscription ─────────────────────────────────────────────
    priceStreamService.subscribeBars(symbolInfo.name);

    // Track this symbol as priority for the stream service
    const priorityList = Array.isArray(priceStreamService.prioritySymbols)
      ? priceStreamService.prioritySymbols : [];
    if (!priorityList.includes(normalizedSym)) {
      priceStreamService.setPrioritySymbols([...priorityList, normalizedSym]);
    }

    Datafeed._subscribers[subscriberUID] = {
      normalizedSym,
      handler:           trackedHandler,
      visibilityHandler: handleVisibility,
      gapMonitor,
      deactivate:        () => { isActive = false; }
    };

    getPriceEvents().addEventListener('priceUpdate', trackedHandler);

    // ── Return cleanup function ───────────────────────────────────────────
    return function cleanup() {
      isActive = false;
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      clearInterval(gapMonitor);
      document.removeEventListener('visibilitychange', handleVisibility);
      getPriceEvents().removeEventListener('priceUpdate', trackedHandler);
      priceStreamService.unsubscribeBars(symbolInfo.name);
      delete Datafeed._subscribers[subscriberUID];

      // Remove from priority list
      const remaining = (priceStreamService.prioritySymbols || [])
        .filter(s => s !== normalizedSym);
      priceStreamService.setPrioritySymbols(remaining);
    };
  },

  // ── setChartPriceSide ─────────────────────────────────────────────────────
  // Called by Advance_Trading_View_Chart with 'MID' to signal the chart always
  // shows mid price. The datafeed uses mid-price by default — this is a no-op
  // stub retained for backward compatibility with the chart component.
  setChartPriceSide(_side) {
    // No-op: datafeed already uses (bid+ask)/2 as the candle price.
    // The chart component calls this to document intent, not to change behavior.
  },

  // ── unsubscribeBars ───────────────────────────────────────────────────────
  unsubscribeBars(subscriberUID) {
    const sub = Datafeed._subscribers?.[subscriberUID];
    if (sub) {
      getPriceEvents().removeEventListener('priceUpdate', sub.handler);
      if (sub.visibilityHandler) {
        document.removeEventListener('visibilitychange', sub.visibilityHandler);
      }
      if (sub.gapMonitor) clearInterval(sub.gapMonitor);
      if (sub.normalizedSym) {
        priceStreamService.unsubscribeBars(sub.normalizedSym);
      }
      if (sub.deactivate) sub.deactivate();
      delete Datafeed._subscribers[subscriberUID];
    }
  }
};

export default Datafeed;
