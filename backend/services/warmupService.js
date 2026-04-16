import storageService from './storageService.js';
import alltickApiService from './alltickApiService.js';

/**
 * ✅ Elite Performance: Warmup Service
 * Pre-populates the Redis rolling cache for top symbols
 * so the first user request is instant.
 */
class WarmupService {
  constructor() {
    //Sanket v2.0 - Removed .i suffix from warmup symbols
    this.topSymbols = ['XAUUSD', 'BTCUSD', 'EURUSD', 'GBPUSD', 'XAGUSD', 'USDJPY', 'GBPJPY', 'USOIL', 'US30', 'US100'];
    this.topTimeframes = ['1m', '5m', '15m', '1h', '1M'];
    this.isWarming = false;
  }

  async run() {
    if (this.isWarming) return;
    this.isWarming = true;
    
    console.log('[Warmup] ♨️  Starting Business Plan optimized cache warmup...');
    const start = Date.now();

    try {
      const warmupTasks = [];
      for (const symbol of this.topSymbols) {
        for (const tf of this.topTimeframes) {
          warmupTasks.push(storageService.getCandles(symbol, tf, null, null, 1000));
        }
      }

      // Process all warmup requests in parallel
      // AllTickApiService will automatically handle the 5-slot concurrency and 50ms interval
      await Promise.all(warmupTasks);
      
      const duration = ((Date.now() - start) / 1000).toFixed(1);
      console.log(`[Warmup] ✅ Warmup completed in ${duration}s. Popular symbols are now HOT.`);
    } catch (err) {
      console.error('[Warmup] ❌ Warmup error:', err.message);
    } finally {
      this.isWarming = false;
    }
  }
}

const warmupService = new WarmupService();
export default warmupService;
