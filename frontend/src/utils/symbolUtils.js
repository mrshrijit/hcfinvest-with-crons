/**
 * v7.77 Symbol Canonicalization Utility
 * Standardizes symbol strings for system-wide consistency.
 */

//Sanket v2.0 - Unified symbol sets for category identification
export const metalSymbols = new Set(['XAUUSD', 'XAGUSD', 'XPTUSD', 'XPDUSD']);
export const cryptoSymbols = new Set(['BTCUSD', 'ETHUSD', 'LTCUSD', 'XRPUSD', 'BNBUSD', 'SOLUSD', 'ADAUSD', 'DOGEUSD', 'DOTUSD', 'MATICUSD', 'AVAXUSD', 'LINKUSD']);

/**
 * Strips .i suffix and converts to uppercase for comparison.
 */
export const canonicalSymbol = (raw) => {
  const value = String(raw || '').trim().toUpperCase();
  if (!value) return '';
  const compact = value.replace(/\.I$/i, '').replace(/[^A-Z0-9]/g, '');
  if (!compact) return '';
  // Standardize 6-char pairs (e.g. EURUSD)
  if (compact.length >= 6) return compact.slice(0, 6);
  return compact;
};

/**
 * Ensures symbol is normalized (uppercase, no .i suffix).
 * Example: XAUUSD.i -> XAUUSD
 */
export const ensureISuffix = (raw) => {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return '';
  return s.replace(/\.I$/i, '');
};

/**
 * Complete normalization: Uppercase, no .i suffix.
 * Example: xauusd.i -> XAUUSD
 */
export const normalizeSymbol = (raw) => {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return '';
  return s.replace(/\.I$/i, '');
};

/**
 * Gets base symbol (lowercase/normalized and stripped of .i)
 */
export const getBaseSymbol = (raw) => normalizeSymbol(raw);

/**
 * Category checking helpers
 */
export const isJpyPair = (symbol = '') => getBaseSymbol(symbol).includes('JPY');
export const isMetalSymbol = (symbol = '') => metalSymbols.has(getBaseSymbol(symbol));
export const isCryptoSymbol = (symbol = '') => cryptoSymbols.has(getBaseSymbol(symbol));

/**
 * Sanket v2.0 - Module-level contract size lookup
 * Prevents the 100000 forex fallback from inflating XAUUSD/Crypto PnL by 1000x.
 */
export const _CONTRACT_SIZE_MAP = {
  XAUUSD: 100, XAGUSD: 5000, XPTUSD: 100, XPDUSD: 100,
  BTCUSD: 1, ETHUSD: 1, LTCUSD: 1, XRPUSD: 1, BCHUSD: 1, BNBUSD: 1,
  SOLUSD: 1, ADAUSD: 1, DOGEUSD: 1, DOTUSD: 1, MATICUSD: 1, AVAXUSD: 1, LINKUSD: 1
};

export const getContractSizeBySymbol = (symbol) => {
  const s = getBaseSymbol(symbol);
  return _CONTRACT_SIZE_MAP[s] || 100000;
};
