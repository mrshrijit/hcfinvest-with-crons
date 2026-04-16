import dotenv from 'dotenv';
import alltickApiService from '../services/alltickApiService.js';
dotenv.config();

async function runBenchmark() {
    console.log('🚀 Starting AllTick Parallel Fetching Benchmark...');
    console.log('Plan: Requesting history for 10 unique symbol/timeframe pairs simultaneously.\n');

    const tasks = [
        { sym: 'EURUSD', tf: '1m' },
        { sym: 'GBPUSD', tf: '5m' },
        { sym: 'USDJPY', tf: '1h' },
        { sym: 'BTCUSD', tf: '1m' },
        { sym: 'ETHUSD', tf: '15m' },
        { sym: 'XAUUSD', tf: '1d' },
        { sym: 'USOIL', tf: '5m' },
        { sym: 'US30', tf: '1h' },
        { sym: 'UK100', tf: '15m' },
        { sym: 'EURJPY', tf: '1m' }
    ];

    const startTime = Date.now();

    try {
        const results = await Promise.all(tasks.map(t => {
            console.log(`[Queueing] ${t.sym} @ ${t.tf}...`);
            return alltickApiService.getHistoricalCandles(t.sym, t.tf, null, null, 100);
        }));

        const endTime = Date.now();
        const durationSec = (endTime - startTime) / 1000;

        console.log('\n✅ Benchmark Completed!');
        console.log(`Total duration: ${durationSec.toFixed(2)} seconds`);
        
        let successCount = 0;
        results.forEach((r, i) => {
            const t = tasks[i];
            if (r.success) {
                successCount++;
                console.log(`- [OK] ${t.sym} (${r.candles.length} bars) [Source: ${r.source}]`);
            } else {
                console.log(`- [FAIL] ${t.sym} - Error: ${r.error}`);
            }
        });

        console.log(`\nFinal Score: ${successCount}/10 successful.`);
        
        if (durationSec < 5 && successCount >= 8) {
            console.log('🏆 INSTITUTIONAL PERFORMANCE ACHIEVED!');
        } else if (durationSec < 15) {
            console.log('📈 Standard performance active.');
        } else {
            console.log('⚠️ Performance bottleneck detected.');
        }

    } catch (err) {
        console.error('❌ Benchmark crashed:', err.message);
    }
}

// Small delay to ensure any initial setup logic settles
setTimeout(runBenchmark, 1000);
