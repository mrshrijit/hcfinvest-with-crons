import redisClient from '../services/redisClient.js';

async function checkGoldPrice() {
  try {
    const price = await redisClient.hget('live_prices', 'XAUUSD');
    console.log('XAUUSD Price in Redis:', price ? JSON.parse(price) : 'Not found');
    
    const allPrices = await redisClient.hgetall('live_prices');
    console.log('All Symbols in Redis:', Object.keys(allPrices));
    
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

checkGoldPrice();
