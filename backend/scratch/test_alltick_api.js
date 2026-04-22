import fetch from 'node-fetch';
import dotenv from 'dotenv';
dotenv.config();

const token = process.env.ALLTICK_API_TOKEN;
const restUrl = 'https://quote.alltick.io/quote-b-api';

async function testKline(symbol, type) {
    const queryPayload = {
        data: {
            code: symbol,
            kline_type: type,
            query_kline_num: 10,
            adjust_type: 0
        }
    };
    
    const url = `${restUrl}/kline?token=${token}&query=${encodeURIComponent(JSON.stringify(queryPayload))}`;
    console.log(`Testing ${symbol} type ${type}...`);
    try {
        const res = await fetch(url);
        console.log(`Status: ${res.status}`);
        const data = await res.json();
        console.log(`Data:`, JSON.stringify(data).substring(0, 100));
    } catch (e) {
        console.error(`Error:`, e.message);
    }
}

async function run() {
    await testKline('EURUSD', 1); // 1m
    await testKline('EURUSD', 5); // 1h
    await testKline('EURUSD', 6); // 4h?
    await testKline('EURUSD', 7); // 4h?
}

run();
