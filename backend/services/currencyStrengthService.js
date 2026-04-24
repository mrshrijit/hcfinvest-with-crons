import alltickApiService from './alltickApiService.js';
import redisClient from './redisClient.js';

const CACHE_KEY = 'currency_strength_data';
const CACHE_TTL = 300; // 5 minutes

class CurrencyStrengthService {
  constructor() {
    this.majors = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD'];
    
    // The 28 Core Pairs used for institutional CSM calculation
    this.pairs = [
      'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'NZDUSD', 'USDCAD',
      'EURGBP', 'EURJPY', 'GBPJPY', 'EURAUD', 'EURCAD', 'EURCHF', 'AUDJPY', 
      'CADJPY', 'CHFJPY', 'AUDNZD', 'AUDCAD', 'CADCHF', 'NZDJPY', 'GBPAUD', 
      'GBPCAD', 'GBPCHF', 'GBPNZD', 'AUDCHF', 'NZDCAD', 'NZDCHF', 'EURNZD'
    ];
  }

  /**
   * Calculate Currency Strength across 8 majors using parallel fetching
   */
  async calculateStrength() {
    console.log('[CSM] Calculating Currency Strength (Optimized)...');
    
    const strengthScores = {};
    const pairCount = {};
    
    this.majors.forEach(m => {
      strengthScores[m] = 0;
      pairCount[m] = 0;
    });

    const now = Date.now();
    const twentyFourHoursAgoRaw = now - (24 * 60 * 60 * 1000);
    // Align to the hour (3600s) to ensure AllTick returns consistent hourly bars
    const twentyFourHoursAgo = Math.floor(twentyFourHoursAgoRaw / 3600000) * 3600000;

    // Fetch snapshot of all prices first
    const currentPrices = await alltickApiService.getAllPrices();

    // Process pairs in parallel batches to speed up calculation without overloading
    const processBatch = async (batch) => {
      return Promise.all(batch.map(async (pair) => {
        try {
          const currentPriceData = currentPrices[pair];
          if (!currentPriceData || !currentPriceData.mid) return null;

          // Fetch candle from 24h ago
          const hist = await alltickApiService.getHistoricalCandles(
            pair, 
            '1h', 
            twentyFourHoursAgo - (60 * 60 * 1000), 
            twentyFourHoursAgo + (60 * 60 * 1000),
            10
          );

          if (!hist.success || !hist.candles || hist.candles.length === 0) return null;

          const oldCandle = hist.candles.sort((a, b) => 
            Math.abs(a.time - twentyFourHoursAgo) - Math.abs(b.time - twentyFourHoursAgo)
          )[0];

          const oldPrice = oldCandle.close;
          const currentPrice = currentPriceData.mid;
          const changePct = ((currentPrice - oldPrice) / oldPrice) * 100;

          return { pair, changePct };
        } catch (err) {
          console.warn(`[CSM] Pair ${pair} failed:`, err.message);
          return null;
        }
      }));
    };

    // Split 28 pairs into 4 batches of 7
    const batches = [];
    for (let i = 0; i < this.pairs.length; i += 7) {
      batches.push(this.pairs.slice(i, i + 7));
    }

    for (const batch of batches) {
      const results = await processBatch(batch);
      results.forEach(res => {
        if (!res) return;
        const { pair, changePct } = res;
        const base = pair.substring(0, 3);
        const quote = pair.substring(3, 6);

        if (strengthScores.hasOwnProperty(base)) {
          strengthScores[base] += changePct;
          pairCount[base]++;
        }
        if (strengthScores.hasOwnProperty(quote)) {
          strengthScores[quote] -= changePct;
          pairCount[quote]++;
        }
      });
      // ✅ ELITE: Batch Throttling (v7.77) to prevent AllTick 429 Rate Limits
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    // Average and Normalize
    const results = this.majors.map(m => {
      const avgChange = pairCount[m] > 0 ? (strengthScores[m] / pairCount[m]) : 0;
      
      // Normalize to 0-10 scale
      let score = ((avgChange + 1.25) / 2.5) * 10;
      score = Math.max(0, Math.min(10, score));

      return {
        currency: m,
        score: parseFloat(score.toFixed(1)),
        change24h: parseFloat(avgChange.toFixed(2)),
        sentiment: score >= 7 ? 'Strong' : score <= 3 ? 'Weak' : 'Neutral',
        updatedAt: new Date()
      };
    }).sort((a, b) => b.score - a.score);

    // Only cache and return if we have some valid data
    const totalCount = Object.values(pairCount).reduce((a, b) => a + b, 0);
    if (totalCount > 10) {
      await redisClient.setex(CACHE_KEY, CACHE_TTL, JSON.stringify(results));
    } else {
      console.warn('[CSM] Not enough data points to update cache. Using stale/empty.');
    }
    
    return results;
  }

  async getStrengthData() {
    const cached = await redisClient.get(CACHE_KEY);
    if (cached) return JSON.parse(cached);
    return await this.calculateStrength();
  }
}

export default new CurrencyStrengthService();
