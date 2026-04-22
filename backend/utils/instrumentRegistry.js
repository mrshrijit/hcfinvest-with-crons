/**
 * Unified Instrument Registry & Scaling Utility
 * Centralizes multiplier and contract size logic to ensure consistency 
 * between Price Engine, Trade Engine, and Admin Panel.
 */

const REGISTRY = {
  // === FOREX (Standard 5 decimals) ===
  EURUSD: { type: 'forex', contractSize: 100000, pipSize: 0.0001, pointSize: 0.00001 },
  GBPUSD: { type: 'forex', contractSize: 100000, pipSize: 0.0001, pointSize: 0.00001 },
  AUDUSD: { type: 'forex', contractSize: 100000, pipSize: 0.0001, pointSize: 0.00001 },
  NZDUSD: { type: 'forex', contractSize: 100000, pipSize: 0.0001, pointSize: 0.00001 },
  USDCAD: { type: 'forex', contractSize: 100000, pipSize: 0.0001, pointSize: 0.00001 },
  USDCHF: { type: 'forex', contractSize: 100000, pipSize: 0.0001, pointSize: 0.00001 },
  EURGBP: { type: 'forex', contractSize: 100000, pipSize: 0.0001, pointSize: 0.00001 },

  // === JPY PAIRS (3 decimals) ===
  USDJPY: { type: 'forex', pricescale: 100, contractSize: 100000, pipSize: 0.01, pointSize: 0.001 },
  EURJPY: { type: 'forex', pricescale: 100, contractSize: 100000, pipSize: 0.01, pointSize: 0.001 },
  GBPJPY: { type: 'forex', pricescale: 100, contractSize: 100000, pipSize: 0.01, pointSize: 0.001 },

  // === METALS ===
  XAUUSD: { type: 'commodity', contractSize: 100, pipSize: 0.1, pointSize: 0.01 },   // 1 Gold Point = $0.01
  XAGUSD: { type: 'commodity', contractSize: 5000, pipSize: 0.01, pointSize: 0.001 }, // 1 Silver Point = $0.001
  XPTUSD: { type: 'commodity', contractSize: 100, pipSize: 0.1, pointSize: 0.01 },
  XPDUSD: { type: 'commodity', contractSize: 100, pipSize: 0.1, pointSize: 0.01 },

  // === COMMODITIES ===
  USOIL: { type: 'commodity', contractSize: 1000, pipSize: 0.01, pointSize: 0.01 },
  UKOIL: { type: 'commodity', contractSize: 1000, pipSize: 0.01, pointSize: 0.01 },
  NGAS:  { type: 'commodity', contractSize: 10000, pipSize: 0.001, pointSize: 0.001 },

  // === CRYPTO (Volume is usually 1 unit) ===
  BTCUSD: { type: 'crypto', contractSize: 1, pipSize: 1, pointSize: 0.01 },
  ETHUSD: { type: 'crypto', contractSize: 1, pipSize: 0.1, pointSize: 0.01 },
  LTCUSD: { type: 'crypto', contractSize: 1, pipSize: 0.01, pointSize: 0.01 },

  // === INDICES ===
  US30:   { type: 'index', contractSize: 1, pipSize: 1, pointSize: 0.1 },
  US500:  { type: 'index', contractSize: 1, pipSize: 0.1, pointSize: 0.01 },
  US100:  { type: 'index', contractSize: 1, pipSize: 1, pointSize: 0.1 },
  UK100:  { type: 'index', contractSize: 1, pipSize: 1, pointSize: 0.1 },
  GER40:  { type: 'index', contractSize: 1, pipSize: 1, pointSize: 0.1 },
  JP225:  { type: 'index', contractSize: 1, pipSize: 1, pointSize: 1.0 },
};

const DEFAULT = { type: 'forex', contractSize: 100000, pipSize: 0.0001, pointSize: 0.00001 };

/**
 * Gets the consolidated config for a symbol
 */
export const getInstrumentConfig = (symbol) => {
  // ✅ ELITE: Standardize normalization to match primary symbols.js logic
  const s = String(symbol || '')
    .toUpperCase()
    .replace(/\.I$/i, '')
    .replace(/\.[A-Z]$/i, '')
    .replace(/[^A-Z0-9]/g, '');
  
  // High-performance matching
  if (REGISTRY[s]) return REGISTRY[s];

  // Pattern matching for unknown symbols
  if (s.includes('JPY')) return REGISTRY.USDJPY;
  
  // Metal detection (XAU, XAG, etc)
  if (s.startsWith('XAU') || s.startsWith('XAG') || s.startsWith('XPT')) {
    return REGISTRY.XAUUSD;
  }

  // 🛡️ Crypto protection: Don't assume 6-char USD suffix is Forex if it has crypto-like base
  const cryptoBases = ['BTC', 'ETH', 'BNB', 'SOL', 'LTC', 'DOGE', 'XRP', 'ADA'];
  if (cryptoBases.some(base => s.startsWith(base))) {
    return REGISTRY.BTCUSD; // Fallback to BTC-like config for other cryptos
  }

  if (s.endsWith('USD') && s.length === 6) return DEFAULT; // Assume major forex

  return DEFAULT;
};

/**
 * Specifically for spread/points scaling in Admin calculations
 */
export const getMultiplier = (symbol) => {
  const config = getInstrumentConfig(symbol);
  const type = String(config.type || 'forex').toLowerCase();
  
  // Institutional standard scaling for spread values
  // Specific cross rates or Yen pairs (usually 2-3 decimals)
  if (type === 'jpy' || symbol.toUpperCase().includes('JPY')) return 0.01;
  
  // Metals and most Commodities (like XAUUSD, XAGUSD, USOIL, etc)
  // Scaling "12" points for gold becomes $0.12
  if (type === 'commodity' || type === 'metal') return 0.01;
  
  // Standard Forex (5 decimals) - scaling "15" pips becomes $0.0015
  if (type === 'forex') return 0.0001;
  
  // Crypto currencies - usually 1 point = $1 (unless very small like Doge)
  if (type === 'crypto') return 1.0;
  
  // Indices (like US30, US100, UK100) - 1 point = $1
  if (type === 'index') return 1.0;
  
  return 0.0001; 
};
