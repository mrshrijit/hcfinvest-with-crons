
import fetch from 'node-fetch';
import dotenv from 'dotenv';
dotenv.config();

const token = process.env.ALLTICK_API_TOKEN || process.env.ALLTICK_TOKEN || process.env.ALLTICK_API_KEY;
const restUrl = 'https://quote.alltick.io/quote-b-api';

async function testKline(type) {
    try {
        const queryPayload = {
            data: {
                code: 'XAUUSD',
                kline_type: type,
                query_kline_num: 10,
                adjust_type: 0
            }
        };
        const url = `${restUrl}/kline?token=${token}&query=${encodeURIComponent(JSON.stringify(queryPayload))}`;
        const res = await fetch(url);
        if (!res.ok) {
            console.log(`Kline Type ${type}: HTTP Error ${res.status}`);
            return;
        }
        const json = await res.json();
        if (json.data && json.data.kline_list && json.data.kline_list.length > 1) {
            const list = json.data.kline_list;
            const diff = (list[1].timestamp - list[0].timestamp) / 60;
            console.log(`Kline Type ${type}: ${diff} minutes interval`);
        } else {
            console.log(`Kline Type ${type}: No data or error. Msg: ${json.msg || 'none'}`);
        }
    } catch (err) {
        console.log(`Kline Type ${type}: Exception ${err.message}`);
    }
}

async function run() {
    console.log('Testing AllTick Kline Types...');
    for (let i = 1; i <= 15; i++) {
        await testKline(i);
    }
}

run();
