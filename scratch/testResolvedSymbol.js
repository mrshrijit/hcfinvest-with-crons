import { SYMBOL_REGISTRY, normalizeSymbol as canonicalNormalize } from './backend/config/symbols.js';

function normalizeSymbol(symbol) {
    if (!symbol) return '';
    const clean = canonicalNormalize(symbol);
    const meta = SYMBOL_REGISTRY[clean];
    return meta ? meta.providerCode : clean;
}

const testSymbols = ['XAGUSD', 'US100', 'ES35', 'XAUUSD'];
console.log('--- Resolved Symbol Audit ---');
testSymbols.forEach(s => {
    console.log(`${s} -> ${normalizeSymbol(s)}`);
});
