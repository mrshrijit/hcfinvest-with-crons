import Redis from 'ioredis';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

async function checkPrices() {
  const symbols = ['EURUSD', 'XAUUSD', 'BTCUSD', 'GBPUSD', 'ETHUSD'];
  console.log('--- Authoritative Price Check ---');
  
  for (const sym of symbols) {
    const data = await redis.hget('live_prices', sym);
    if (data) {
      const price = JSON.parse(data);
      console.log(`${sym}: Bid=${price.bid}, Ask=${price.ask}, Mid=${price.mid}, RawBid=${price.rawBid}`);
    } else {
      console.log(`${sym}: NO DATA`);
    }
  }
  
  process.exit(0);
}

checkPrices();
