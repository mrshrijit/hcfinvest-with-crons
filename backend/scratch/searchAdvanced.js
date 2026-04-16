import dotenv from 'dotenv';
import fetch from 'node-fetch';
dotenv.config();

const ALLTICK_TOKEN = process.env.ALLTICK_API_TOKEN || process.env.ALLTICK_TOKEN || process.env.ALLTICK_API_KEY;
const ALLTICK_REST_URL = 'https://quote.alltick.io/quote-b-api';

async function performSearch(query) {
    console.log(`🔍 Searching AllTick for: "${query}"...`);
    // Some AllTick endpoints use 'query' param, others use it in the body.
    // Let's try the body approach with POST if GET failed.
    const url = `${ALLTICK_REST_URL}/search?token=${ALLTICK_TOKEN}`;
    
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: query })
        });
        const result = await response.json();
        console.log(`[Search: ${query}] Result:`, JSON.stringify(result, null, 2));
    } catch (err) {
        console.error(`[Search: ${query}] Error:`, err.message);
    }
}

async function testKlineVariations() {
    console.log('🔍 Testing Kline variants for XAGUSD...');
    // Try without kline_timestamp_end, etc.
    const symbols = ['XAGUSD', 'XAGUSD.i', 'AGUSD', 'SILVER'];
    for (const sym of symbols) {
         const queryPayload = { data: { code: sym, kline_type: 1, query_kline_num: 2 } };
         const url = `${ALLTICK_REST_URL}/kline?token=${ALLTICK_TOKEN}&query=${encodeURIComponent(JSON.stringify(queryPayload))}`;
         const r = await fetch(url).then(res => res.json());
         console.log(`[Kline: ${sym}] Result:`, r.ret, r.msg);
    }
}

performSearch('XAG');
performSearch('Silver');
testKlineVariations();
