import redisClient from './redisClient.js';

class WatchlistSocketService {
  constructor() {
    /**
     * Map<symbol, Set<socketId>>
     * Key: Symbol (e.g., "EURUSD")
     * Value: Set of socket IDs subscribed to this symbol
     */
    this.symbolSubscriptions = new Map();
    
    /**
     * Map<socketId, Set<symbol>>
     * Used for efficient cleanup on disconnect
     */
    this.socketToSymbols = new Map();

    this.io = null;
    this.redisSubscriber = null;
  }

  /**
   * Initialize with Socket.IO instance and start Redis subscription
   * @param {Object} io - Socket.IO instance
   */
  initialize(io) {
    this.io = io;
    this.redisSubscriber = redisClient.duplicate();

    this.redisSubscriber.subscribe('price_updates', (err, count) => {
      if (err) console.error('[WatchlistSocket] Redis subscription failed:', err.message);
      else console.log(`[WatchlistSocket] Subscribed to ${count} channels for watchlist updates.`);
    });

    this.redisSubscriber.on('message', (channel, message) => {
      if (channel === 'price_updates') {
        this.handlePriceUpdate(message);
      }
    });

    console.log('[WatchlistSocket] Initialized and listening for price updates.');
  }

  /**
   * Handle incoming price update from Redis and broadcast to relevant sockets
   * @param {string} message - JSON string from Redis
   */
  handlePriceUpdate(message) {
    try {
      const priceData = JSON.parse(message);
      
      // Support both {s, b, a} and {symbol, bid, ask} formats
      const symbol = priceData.s || priceData.symbol;
      const bid = priceData.b || priceData.bid;
      const ask = priceData.a || priceData.ask;

      if (!symbol) return;

      const subscribers = this.symbolSubscriptions.get(symbol);
      
      if (subscribers && subscribers.size > 0) {
        const payload = {
          symbol,
          bid,
          ask,
          time: Date.now()
        };

        // Broadcast ONLY to sockets interested in this specific symbol
        // This is highly efficient for high-frequency updates
        subscribers.forEach(socketId => {
          this.io.to(socketId).emit('watchlistPriceUpdate', payload);
        });
      }
    } catch (err) {
      console.error('[WatchlistSocket] Message parse error:', err.message);
    }
  }

  /**
   * Subscribe a socket to a list of symbols
   * @param {Object} socket - Socket.IO socket object
   * @param {Array<string>} symbols - List of symbols to subscribe to
   */
  subscribe(socket, symbols) {
    if (!Array.isArray(symbols)) return;

    symbols.forEach(symbol => {
      symbol = symbol.toUpperCase();
      
      // 1. Symbol -> Sockets Map
      if (!this.symbolSubscriptions.has(symbol)) {
        this.symbolSubscriptions.set(symbol, new Set());
      }
      this.symbolSubscriptions.get(symbol).add(socket.id);

      // 2. Socket -> Symbols Map (for cleanup)
      if (!this.socketToSymbols.has(socket.id)) {
        this.socketToSymbols.set(socket.id, new Set());
      }
      this.socketToSymbols.get(socket.id).add(symbol);
    });

    console.log(`[WatchlistSocket] Socket ${socket.id} subscribed to: ${symbols.join(', ')}`);
  }

  /**
   * Unsubscribe a socket from specific symbols
   * @param {Object} socket 
   * @param {Array<string>} symbols 
   */
  unsubscribe(socket, symbols) {
    if (!Array.isArray(symbols)) return;

    symbols.forEach(symbol => {
      symbol = symbol.toUpperCase();
      
      const subscribers = this.symbolSubscriptions.get(symbol);
      if (subscribers) {
        subscribers.delete(socket.id);
        if (subscribers.size === 0) {
          this.symbolSubscriptions.delete(symbol);
        }
      }

      const socketSymbols = this.socketToSymbols.get(socket.id);
      if (socketSymbols) {
        socketSymbols.delete(symbol);
      }
    });
  }

  /**
   * Cleanup all subscriptions for a socket (on disconnect)
   * @param {string} socketId 
   */
  handleDisconnect(socketId) {
    const symbols = this.socketToSymbols.get(socketId);
    if (symbols) {
      symbols.forEach(symbol => {
        const subscribers = this.symbolSubscriptions.get(symbol);
        if (subscribers) {
          subscribers.delete(socketId);
          if (subscribers.size === 0) {
            this.symbolSubscriptions.delete(symbol);
          }
        }
      });
      this.socketToSymbols.delete(socketId);
    }
    console.log(`[WatchlistSocket] Cleanup completed for disconnected socket: ${socketId}`);
  }
}

export default new WatchlistSocketService();
