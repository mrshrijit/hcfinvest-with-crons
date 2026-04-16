import fetch from 'node-fetch';
import dotenv from 'dotenv';
dotenv.config();

const API_URL = 'http://localhost:5001/api';

async function simulateTradingViewRequest() {
    const symbol = 'XAUUSD';
    const resolutions = ['1D', '1W', '1M'];
    const now = Math.floor(Date.now() / 1000);
    const from = now - (365 * 24 * 60 * 60); // 1 year ago

    for (const res of resolutions) {
        const url = `${API_URL}/prices/history?symbol=${symbol}&resolution=${res}&from=${from}&to=${now}&limit=300`;
        console.log(`\n🚀 Requesting: ${url}`);
        
        try {
            const start = Date.now();
            const response = await fetch(url);
            const duration = Date.now() - start;
            console.log(`⏱️ Duration: ${duration}ms, Status: ${response.status}`);
            
            const result = await response.json();
            if (result.success) {
                console.log(`✅ Success! Received ${result.candles.length} candles.`);
                if (result.candles.length > 0) {
                    const first = result.candles[0];
                    const firstDate = new Date(first.time);
                    console.log(`   First: ${firstDate.toISOString()} (Day: ${firstDate.getUTCDay()}, Date: ${firstDate.getUTCDate()})`);
                }
            } else {
                console.log(`❌ Failed: ${result.message}`);
            }
        } catch (err) {
            console.error(`💥 Error: ${err.message}`);
        }
    }
}

simulateTradingViewRequest();
