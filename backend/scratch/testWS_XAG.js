import WebSocket from 'ws';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';
dotenv.config();

const ALLTICK_TOKEN = process.env.ALLTICK_API_TOKEN || process.env.ALLTICK_TOKEN || process.env.ALLTICK_API_KEY;
const ALLTICK_WS_URL = `wss://quote.alltick.io/quote-b-ws-api?token=${ALLTICK_TOKEN}`;

const ws = new WebSocket(ALLTICK_WS_URL);

ws.on('open', () => {
    console.log('✅ Connected to AllTick WebSocket');
    const msg = {
        cmd_id: 22002,
        seq_id: 1,
        trace: uuidv4(),
        data: {
            symbol_list: [
                { code: 'XAUUSD' },
                { code: 'Silver' }
            ]
        }
    };
    ws.send(JSON.stringify(msg));
    console.log('📤 Sent subscription for XAUUSD and XAGUSD');
});

ws.on('message', (data) => {
    const json = JSON.parse(data);
    console.log('📥 Message:', JSON.stringify(json, null, 2));
    
    if (json.cmd_id === 22005) { // Sub response
        console.log('👉 Subscription Response Received');
    }
    
    if (json.cmd_id === 22998) { // Push data
        console.log(`🔥 TICK RECEIVED: ${json.data.code} @ ${json.data.price}`);
    }
});

ws.on('error', (err) => console.error('❌ WS Error:', err.message));

setTimeout(() => {
    console.log('⏰ Test timeout. Closing.');
    ws.close();
    process.exit(0);
}, 10000);
