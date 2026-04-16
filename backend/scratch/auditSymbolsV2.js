import fetch from 'node-fetch';
import dotenv from 'dotenv';
dotenv.config();

const ALLTICK_TOKEN = process.env.ALLTICK_API_TOKEN;
const ALLTICK_REST_URL = 'https://quote.alltick.io/quote-b-api';

const symbolsToCheck = [
    'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'NZDUSD', 'USDCAD',
    'EURGBP', 'EURJPY', 'GBPJPY', 'EURAUD', 'EURCAD', 'EURCHF', 'AUDJPY',
    'CADJPY', 'CHFJPY', 'AUDNZD', 'AUDCAD', 'CADCHF', 'NZDJPY', 'GBPAUD',
    'GBPCAD', 'GBPCHF', 'GBPNZD', 'AUDCHF', 'NZDCAD', 'NZDCHF', 'EURNZD',
    'XAUUSD', 'Silver', 'USOIL', 'UKOIL', 'NGAS', 'COPPER',
    'BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'DOGEUSDT', 'LTCUSDT',
    'XRPUSDT', 'ADAUSDT', 'US30', 'US500', 'NAS100', 'UK100', 'GER30', 'FRA40', 'ESP35'
];

async function checkSymbol(sym) {
    const query = encodeURIComponent(JSON.stringify({data:{code:sym,kline_type:1,query_kline_num:1}}));
    const url = `${ALLTICK_REST_URL}/kline?token=${ALLTICK_TOKEN}&query=${query}`;
    try {
        const res = await fetch(url);
        if (res.status === 429) return { sym, status: 429, msg: 'Rate Limited' };
        const data = await res.json();
        return { sym, status: res.status, ret: data.ret, msg: data.msg };
    } catch (err) {
        return { sym, status: 'Error', msg: err.message };
    }
}

async function runAudit() {
    console.log(`🔍 Auditing ${symbolsToCheck.length} symbols...`);
    const results = [];
    for (const sym of symbolsToCheck) {
        const res = await checkSymbol(sym);
        results.push(res);
        if (res.ret === 200 || res.ret === 0) {
            process.stdout.write('✅');
        } else {
            process.stdout.write('❌');
            console.log(`\nFailed: ${sym} -> ${res.status} / ${res.ret} / ${res.msg}`);
        }
        await new Promise(r => setTimeout(r, 200)); // Safer speed
    }
    console.log('\nAudit complete.');
}

runAudit();
