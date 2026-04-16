import dotenv from 'dotenv';
import alltickApiService from '../services/alltickApiService.js';
dotenv.config();

async function testHighTimeframes() {
    console.log('🔍 Testing High Timeframes (1D, 1W, 1M)...');
    const symbol = 'EURUSD';
    const resolutions = ['1d', '1w', '1M'];

    for (const res of resolutions) {
        console.log(`\n--- Testing ${res} ---`);
        const result = await alltickApiService.getHistoricalCandles(symbol, res, null, null, 100);
        if (result.success) {
            console.log(`✅ Success! Received ${result.candles.length} candles.`);
            if (result.candles.length > 0) {
                const first = result.candles[0];
                const last = result.candles[result.candles.length - 1];
                console.log(`   Range: ${new Date(first.time).toISOString()} to ${new Date(last.time).toISOString()}`);
            }
        } else {
            console.log(`❌ Failed! Error: ${result.error} (Source: ${result.source})`);
        }
    }
}

testHighTimeframes();
