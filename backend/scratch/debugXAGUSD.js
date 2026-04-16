import dotenv from 'dotenv';
import fetch from 'node-fetch';
dotenv.config();

const ALLTICK_TOKEN = process.env.ALLTICK_API_TOKEN || process.env.ALLTICK_TOKEN || process.env.ALLTICK_API_KEY;
const ALLTICK_REST_URL = 'https://quote.alltick.io/quote-b-api';

async function testSymbols(symbols) {
    for (const symbol of symbols) {
        console.log(`🔍 Testing ${symbol}...`);
        const queryPayload = {
          data: {
            code: symbol,
            kline_type: 1,
            query_kline_num: 3,
            adjust_type: 0
          }
        };
        
        const url = `${ALLTICK_REST_URL}/kline?token=${ALLTICK_TOKEN}&query=${encodeURIComponent(JSON.stringify(queryPayload))}`;
        
        try {
            const response = await fetch(url);
            const result = await response.json();
            console.log(`[${symbol}] Status: ${response.status}, Result: ${result.ret}, Msg: ${result.msg}`);
        } catch (err) {
            console.error(`[${symbol}] Fetch Error:`, err.message);
        }
    }
}

testSymbols([
    'XAGUSD', 'XAGUSD.i', 'XAG.i', 'AGUSD', 'SILVER', 'XAGUSDT', 
    'XAGUSD.trade', 'XAGUSD.f', 'XAGUSD.c', 'XAGUSD.s', 'XAGUSD.p',
    'XAGUSD_grc', 'XAGUSD_m', 'XAGUSD_i', 'XAGUSD#', 'XAGUSD-m'
]);
