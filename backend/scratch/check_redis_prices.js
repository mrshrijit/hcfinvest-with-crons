
import Redis from 'ioredis';

const redis = new Redis('redis://127.0.0.1:6379');

async function checkPrices() {
    const keys = await redis.keys('price:*');
    console.log(`Found ${keys.length} price keys in Redis.`);
    
    // Pick a few majors
    const majors = ['EURUSD', 'GBPUSD', 'XAUUSD', 'BTCUSD'];
    for (const symbol of majors) {
        const data = await redis.get(`price:${symbol}`);
        if (data) {
            const price = JSON.parse(data);
            const age = (Date.now() - price.tickMs) / 1000;
            console.log(`${symbol}: ${price.bid}/${price.ask} (Mid: ${price.mid}) - Age: ${age.toFixed(2)}s`);
        } else {
            console.log(`${symbol}: NO DATA in Redis`);
        }
    }
    
    process.exit(0);
}

checkPrices();
