/**
 * Unified Market Hours Utility
 * Handles market open/close state based on UTC time
 */

// 🚀 DAILY MAINTENANCE BREAKS (UTC)
const DAILY_BREAKS = {
  METALS: { start: 21, end: 22 },   // XAU, XAG daily break
  INDICES: { start: 21, end: 22 },  // US30, US100, US500, GER40 daily break (standardized)
};

export const isMarketOpen = (symbol, time = null) => {
  if (!symbol) return false;
  
  const normalizedSymbol = String(symbol).toUpperCase().replace(/[^A-Z]/g, '');
  const now = time ? new Date(time) : new Date();
  const utcDay = now.getUTCDay(); // 0 = Sunday, 6 = Saturday
  const utcHour = now.getUTCHours();
  
  // 🚀 CRYPTO: Always Open (24/7)
  const cryptos = ['BTC', 'ETH', 'LTC', 'XRP', 'BCH', 'BNB', 'SOL', 'ADA', 'DOGE', 'DOT', 'MATIC', 'AVAX', 'LINK'];
  if (cryptos.some(c => normalizedSymbol.startsWith(c))) {
    return true;
  }

  // 🚀 WEEKEND CLOSURE (Forex, Metals, Indices)
  // Friday After 22:00 UTC
  if (utcDay === 5 && utcHour >= 22) return false;
  
  // Saturday: All Day
  if (utcDay === 6) return false;
  
  // Sunday Before 22:00 UTC
  if (utcDay === 0 && utcHour < 22) return false;

  // 🚀 DAILY MAINTENANCE BREAKS (Mon-Fri)
  // Metals (XAU, XAG)
  if (normalizedSymbol.startsWith('XAU') || normalizedSymbol.startsWith('XAG')) {
    if (utcHour >= DAILY_BREAKS.METALS.start && utcHour < DAILY_BREAKS.METALS.end) {
      return false;
    }
  }

  // Indices (US30, US100, US500, GER, UK)
  const indices = ['US', 'UK', 'GER', 'FRA', 'SPA', 'NAS', 'SPX', 'DOW'];
  if (indices.some(i => normalizedSymbol.startsWith(i))) {
    if (utcHour >= DAILY_BREAKS.INDICES.start && utcHour < DAILY_BREAKS.INDICES.end) {
      return false;
    }
  }
  
  return true;
};


/**
 * Validates price freshness (MAX_AGE in seconds)
 */
export const isPriceFresh = (priceTimestamp, maxAgeSeconds = 60) => {
  if (!priceTimestamp) return false;
  
  const ts = new Date(priceTimestamp).getTime();
  const now = Date.now();
  
  // Check if timestamp is in the future (server clock skew) or too old
  const ageSeconds = (now - ts) / 1000;
  
  return ageSeconds >= -5 && ageSeconds <= maxAgeSeconds;
};
