import redis from 'ioredis';
const redisClient = new redis();

async function checkPriceAge() {
  const data = await redisClient.hgetall('live_prices');
  const now = Date.now();
  console.log('--- Price Age Check ---');
  for (const [symbol, val] of Object.entries(data)) {
    try {
      const parsed = JSON.parse(val);
      const ts = parsed.receivedAt || parsed.timestamp || parsed.time;
      const ageMs = now - (new Date(ts).getTime());
      console.log(`Symbol: ${symbol}, Age: ${ageMs}ms`);
    } catch (e) {
      console.log(`Symbol: ${symbol}, Error parsing: ${e.message}`);
    }
  }
  process.exit(0);
}

checkPriceAge();
