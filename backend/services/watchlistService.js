import Watchlist from '../models/Watchlist.js';
import { SYMBOL_REGISTRY } from '../config/symbols.js';

class WatchlistService {
  /**
   * Get user watchlist. Creates a default one if none exists.
   * @param {string} userId 
   */
  async getWatchlist(userId) {
    let watchlist = await Watchlist.findOne({ userId });

    if (!watchlist) {
      // Create default watchlist on first access
      const defaultSymbols = ['XAUUSD', 'BTCUSD', 'EURUSD', 'GBPUSD'];
      const symbols = defaultSymbols.map((s, index) => ({
        symbol: s,
        order: index,
        addedAt: new Date()
      }));

      watchlist = await Watchlist.create({
        userId,
        symbols
      });
    }

    // Sort by order before returning
    watchlist.symbols.sort((a, b) => a.order - b.order);
    return watchlist;
  }

  /**
   * Add a symbol to user's watchlist
   * @param {string} userId 
   * @param {string} symbol 
   */
  async addSymbol(userId, symbol) {
    symbol = symbol.toUpperCase();

    // 1. Validate symbol exists in registry
    if (!SYMBOL_REGISTRY[symbol]) {
      throw new Error('Invalid symbol');
    }

    // 2. Check if already in watchlist to prevent duplicates
    const existing = await Watchlist.findOne({ 
      userId, 
      'symbols.symbol': symbol 
    });

    if (existing) {
      throw new Error('Symbol already in watchlist');
    }

    // 3. Get current max order to append at the end
    const watchlist = await this.getWatchlist(userId);
    const maxOrder = watchlist.symbols.length > 0 
      ? Math.max(...watchlist.symbols.map(s => s.order)) 
      : -1;

    // 4. Atomic push
    return await Watchlist.findOneAndUpdate(
      { userId },
      { 
        $push: { 
          symbols: { 
            symbol, 
            order: maxOrder + 1, 
            addedAt: new Date() 
          } 
        } 
      },
      { new: true, upsert: true }
    );
  }

  /**
   * Remove a symbol from watchlist and reorder remaining
   * @param {string} userId 
   * @param {string} symbol 
   */
  async removeSymbol(userId, symbol) {
    symbol = symbol.toUpperCase();

    // 1. Atomic pull
    const result = await Watchlist.findOneAndUpdate(
      { userId },
      { $pull: { symbols: { symbol } } },
      { new: true }
    );

    if (!result) return null;

    // 2. Reorder remaining symbols to maintain gap-less sequence
    // This ensures order is always 0, 1, 2...
    result.symbols.sort((a, b) => a.order - b.order);
    result.symbols.forEach((s, index) => {
      s.order = index;
    });

    await result.save();
    return result;
  }

  /**
   * Reorder symbols based on a new array of symbols
   * @param {string} userId 
   * @param {Array<string>} symbolOrderArray - ['BTCUSD', 'XAUUSD', ...]
   */
  async reorderWatchlist(userId, symbolOrderArray) {
    const watchlist = await Watchlist.findOne({ userId });
    if (!watchlist) throw new Error('Watchlist not found');

    // Create a map for quick lookup of existing symbol data (addedAt)
    const existingMap = new Map();
    watchlist.symbols.forEach(s => {
      existingMap.set(s.symbol, s.addedAt);
    });

    // Reconstruct symbols array based on provided order
    // Only include symbols that already exist in the watchlist
    const newSymbols = symbolOrderArray
      .filter(s => existingMap.has(s.toUpperCase()))
      .map((s, index) => ({
        symbol: s.toUpperCase(),
        order: index,
        addedAt: existingMap.get(s.toUpperCase())
      }));

    // If some symbols are missing from the input array but were in the watchlist,
    // we append them at the end to prevent data loss, or we can choose to drop them.
    // Given requirements, we assume the input array contains the desired final state.
    
    watchlist.symbols = newSymbols;
    await watchlist.save();
    return watchlist;
  }
}

export default new WatchlistService();
