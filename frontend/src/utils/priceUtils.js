import { canonicalSymbol } from './symbolUtils.js';

const MULTIPLIERS = {
  // Forex (Standard 5 decimals)
  FOREX: 0.0001,
  // JPY Pairs
  JPY: 0.01,
  // Metals and Commodities
  COMMODITY: 0.01,
  // Crypto
  CRYPTO: 1.0,
  // Indices
  INDEX: 1.0
};

const getSymbolMultiplier = (symbol) => {
  const s = String(symbol || '').toUpperCase();
  if (s.includes('JPY')) return MULTIPLIERS.JPY;
  if (s.startsWith('XAU') || s.startsWith('XAG') || s.startsWith('XPT')) return MULTIPLIERS.COMMODITY;
  if (['USOIL', 'UKOIL', 'NGAS', 'COPPER'].includes(s)) return MULTIPLIERS.COMMODITY;
  if (['US30', 'US500', 'US100', 'UK100', 'GER40', 'JP225'].includes(s)) return MULTIPLIERS.INDEX;
  if (['BTCUSD', 'ETHUSD', 'LTCUSD', 'XRPUSD', 'BNBUSD', 'SOLUSD', 'ADAUSD'].includes(s)) return MULTIPLIERS.CRYPTO;
  return MULTIPLIERS.FOREX;
};

/**
 * Calculates the retail markup value for a specific symbol based on admin configuration.
 */
export const getAdminMarkupValue = (symbol, adminSpreads, currentSpread = 0) => {
  const cleanSym = canonicalSymbol(symbol);
  const spreadConfig = adminSpreads?.[cleanSym] || adminSpreads?.[symbol] || null;
  
  if (!spreadConfig) return 0;
  
  const spreadValue = parseFloat(spreadConfig.spread || spreadConfig.spreadValue || 0);
  if (spreadValue <= 0) return 0;

  const spreadType = spreadConfig.spreadType || 'FIXED';

  let markup = 0;
  if (spreadType === 'PERCENTAGE') {
    // If percentage, calculate half of the current market spread
    markup = (currentSpread * (spreadValue / 100)) / 2;
  } else {
    // FIXED spread - convert from points/pips to actual price units and divide by 2 for balanced spread
    const multiplier = getSymbolMultiplier(cleanSym);
    markup = (spreadValue * multiplier) / 2;
  }
  
  return markup;
};

/**
 * Wraps a raw "Interbank" price into a "Retail" display price.
 * @param {number} price - The raw price (Bid, Ask, or OHLC)
 * @param {string} symbol - The symbol
 * @param {string} side - 'BUY', 'SELL', or 'MID'
 * @param {Object} adminSpreads - The configuration
 * @returns {number} The transformed retail price
 */
export const getRetailPrice = (price, symbol, side, adminSpreads) => {
  if (!price || isNaN(price)) return price;
  
  const markup = getAdminMarkupValue(symbol, adminSpreads);
  if (markup === 0) return price;

  if (side === 'BUY') {
    return price + markup; // BUY gets higher price (Market Ask + Markup)
  } else if (side === 'SELL') {
    return price - markup; // SELL gets lower price (Market Bid - Markup)
  } else {
    // 'MID' or chart candle - usually we shift based on the dominant direction 
    // or keep it raw if we want the chart to be centered.
    // However, to fix the "10 point offset" reported by the user, 
    // we must align the chart with one of the sides or the mid.
    // Most retail platforms shift the chart slightly to reflect the "Bid" price.
    return price; // Default to raw if no specific side is requested
  }
};

/**
 * Specifically used for Chart Candles to ensure they align with the user's perception.
 * For Gold with a 10-point spread, this shifts the whole candle by the markup amount.
 */
export const wrapOHLC = (candle, symbol, adminSpreads) => {
  const markup = getAdminMarkupValue(symbol, adminSpreads);
  if (markup === 0) return candle;

  // Shift the whole bar to align with the "Retail" price perception.
  // We subtract markup to show the "execution" level for Sells, which is what users usually track.
  return {
    ...candle,
    open: candle.open - markup,
    high: candle.high - markup,
    low: candle.low - markup,
    close: candle.close - markup
  };
};

/**
 * Reversed transformation for Drag-and-Drop.
 * Translates a visual "Retail" position back to a "Raw" price for the server.
 */
export const unwrapRetailPrice = (retailPrice, symbol, adminSpreads) => {
  const markup = getAdminMarkupValue(symbol, adminSpreads);
  return retailPrice + markup;
};
