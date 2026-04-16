import fetch from 'node-fetch';
import dotenv from 'dotenv';
dotenv.config();

const ALLTICK_TOKEN = process.env.ALLTICK_API_TOKEN;
const ALLTICK_REST_URL = 'https://quote.alltick.io/quote-b-api';

const symbolMap = {
      // Forex
      'EURUSD': 'EURUSD', 'GBPUSD': 'GBPUSD', 'USDJPY': 'USDJPY', 'USDCHF': 'USDCHF', 
      'AUDUSD': 'AUDUSD', 'NZDUSD': 'NZDUSD', 'USDCAD': 'USDCAD', 'EURGBP': 'EURGBP', 
      'EURJPY': 'EURJPY', 'GBPJPY': 'GBPJPY', 'EURAUD': 'EURAUD', 'EURCAD': 'EURCAD', 
      'EURCHF': 'EURCHF', 'AUDJPY': 'AUDJPY', 'CADJPY': 'CADJPY', 'CHFJPY': 'CHFJPY', 
      'AUDNZD': 'AUDNZD', 'AUDCAD': 'AUDCAD', 'CADCHF': 'CADCHF', 'NZDJPY': 'NZDJPY', 
      'GBPAUD': 'GBPAUD', 'GBPCAD': 'GBPCAD', 'GBPCHF': 'GBPCHF', 'GBPNZD': 'GBPNZD', 
      'AUDCHF': 'AUDCHF', 'NZDCAD': 'NZDCAD', 'NZDCHF': 'NZDCHF', 'EURNZD': 'EURNZD',

      // Metals & Commodities
      'XAUUSD': 'XAUUSD',
      'XAGUSD': 'Silver',
      'USOIL': 'USOIL',
      'UKOIL': 'UKOIL',
      'NGAS': 'NGAS',
      'COPPER': 'COPPER',

      // Cryptocurrencies
      'BTCUSD': 'BTCUSDT',
      'ETHUSD': 'ETHUSDT',
      'BNBUSD': 'BNBUSDT',
      'SOLUSD': 'SOLUSDT',
      'DOGEUSD': 'DOGEUSDT',
      'LTCUSD': 'LTCUSDT',
      'XRPUSD': 'XRPUSDT',
      'ADAUSD': 'ADAUSDT',

      // Indices
      'US30': 'US30',
      'US500': 'US500',
      'US100': 'US100',
      'UK100': 'UK100',
      'DE30': 'GER30',
      'FR40': 'FRA40',
      'ES35': 'SPA35'
};

async function audit() {
    console.log(`🚀 Starting Full Symbol Audit for ${Object.keys(symbolMap).length} symbols...`);
    const results = { success: [], failed: [] };
    
    // Process in batches to avoid rate limits
    const entries = Object.entries(symbolMap);
    for (let i = 0; i < entries.length; i += 5) {
        const batch = entries.slice(i, i + 5);
        await Promise.all(batch.map(async ([appSym, provSym]) => {
            const query = encodeURIComponent(JSON.stringify({data:{code:provSym,kline_type:1,query_kline_num:2}}));
            try {
                const res = await fetch(`${ALLTICK_REST_URL}/kline?token=${ALLTICK_TOKEN}&query=${query}`);
                const data = await res.json();
                if (data.ret === 200 || data.ret === 0) {
                    results.success.push({ appSym, provSym });
                    process.stdout.write('✅');
                } else {
                    results.failed.push({ appSym, provSym, ret: data.ret, msg: data.msg });
                    process.stdout.write('❌');
                }
            } catch (err) {
                results.failed.push({ appSym, provSym, error: err.message });
                process.stdout.write('⚠️');
            }
        }));
        await new Promise(r => setTimeout(r, 100)); // Minor throttle
    }
    
    console.log('\n\n--- Audit Finished ---');
    console.log(`✅ Success: ${results.success.length}`);
    console.log(`❌ Failed: ${results.failed.length}`);
    
    if (results.failed.length > 0) {
        console.log('\nFailed Symbols List:');
        results.failed.forEach(f => {
            console.log(` - ${f.appSym} (${f.provSym}): ${f.ret} ${f.msg || f.error}`);
        });
    }
}

audit();
