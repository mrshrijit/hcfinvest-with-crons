import dotenv from 'dotenv';
import alltickApiService from '../services/alltickApiService.js';
dotenv.config();

async function testHighTimeframes() {
    console.log('🔍 Debugging UK100 1D...');
    const symbol = 'UK100';
    const res = '1d';

    const result = await alltickApiService.getHistoricalCandles(symbol, res, null, null, 10);
    if (result.success) {
        console.log(`✅ Success! Received ${result.candles.length} candles.`);
        result.candles.forEach(c => {
            console.log(`   ${new Date(c.time).toISOString()} | O:${c.open} H:${c.high} L:${c.low} C:${c.close}`);
        });
    } else {
        console.log(`❌ Failed! Error: ${result.error} (Source: ${result.source})`);
    }
}

testHighTimeframes();
