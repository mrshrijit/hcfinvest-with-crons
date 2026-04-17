/**
 * verifyMarkup.js
 * 
 * Verifies that the backend TradeEngine and the frontend priceUtils produce
 * identical retail prices for the same raw market inputs.
 */

import { getRetailPrice as getFrontendRetailPrice } from './frontend/src/utils/priceUtils.js';
import { getMultiplier } from './backend/utils/instrumentRegistry.js';

// Mock backend calculateExecutionPrice logic (from tradeEngine.js)
function getBackendExecutionPrice(symbol, side, bid, ask, spreadValue, spreadType) {
  let basePrice = (side === 'BUY') ? ask : bid;
  let executionPrice = basePrice;
  let markup = 0;
  
  if (spreadValue > 0) {
    const multiplier = getMultiplier(symbol);
    markup = spreadValue * multiplier;
    if (spreadType === 'PERCENTAGE') {
      markup = (ask - bid) * (spreadValue / 100);
    }
    executionPrice = (side === 'BUY') ? (basePrice + markup) : (basePrice - markup);
  }
  return executionPrice;
}

const testCases = [
  { symbol: 'EURUSD', bid: 1.08500, ask: 1.08510, spread: 2.0 }, // 2 pips = 0.0002
  { symbol: 'USDJPY', bid: 151.20, ask: 151.22, spread: 3.0 }, // 3 pips = 0.03
  { symbol: 'XAUUSD', bid: 4800.50, ask: 4801.50, spread: 50.0 }, // 50 cents = 0.50
  { symbol: 'BTCUSD', bid: 65000.00, ask: 65005.00, spread: 10.0 }, // 10 USD
];

console.log('--- Markup Verification Test ---');
let allPassed = true;

testCases.forEach(tc => {
  const adminSpreads = {
    [tc.symbol]: { spread: tc.spread, spreadType: 'FIXED' }
  };

  // BUY Side
  const backendBuy = getBackendExecutionPrice(tc.symbol, 'BUY', tc.bid, tc.ask, tc.spread, 'FIXED');
  const frontendBuy = getFrontendRetailPrice(tc.ask, tc.symbol, 'BUY', adminSpreads);
  
  // SELL Side
  const backendSell = getBackendExecutionPrice(tc.symbol, 'SELL', tc.bid, tc.ask, tc.spread, 'FIXED');
  const frontendSell = getFrontendRetailPrice(tc.bid, tc.symbol, 'SELL', adminSpreads);

  console.log(`\nSymbol: ${tc.symbol} (Spread: ${tc.spread})`);
  console.log(`  BUY:  Backend=${backendBuy.toFixed(5)}, Frontend=${frontendBuy.toFixed(5)}`);
  console.log(`  SELL: Backend=${backendSell.toFixed(5)}, Frontend=${frontendSell.toFixed(5)}`);

  if (backendBuy.toFixed(8) !== frontendBuy.toFixed(8) || backendSell.toFixed(8) !== frontendSell.toFixed(8)) {
    console.error(`  [FAILED] Mismatch detected!`);
    allPassed = false;
  } else {
    console.log(`  [PASSED] Identical results.`);
  }
});

if (allPassed) {
  console.log('\n✅ All markup calculations are synchronized across frontend and backend.');
} else {
  console.error('\n❌ Discrepancies found! Alignment failed.');
  process.exit(1);
}
