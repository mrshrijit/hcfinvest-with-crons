import { getInstrumentConfig } from '../utils/instrumentRegistry.js';


class PriceNormalizer {
  constructor() {
    this.tickBuffer = new Map() // Buffer for tick aggregation
    this.lastEmittedPrices = new Map() // Last emitted prices to prevent duplicates
    this.aggregationInterval = 250 // Aggregate ticks every 250ms
    this.subscribers = new Set()
    this.aggregationTimer = null
  }

  getConfig(symbol) {
    const config = getInstrumentConfig(symbol);
    const type = String(config.type || '').toUpperCase();
    
    // Backward compatibility for PriceNormalizer return type
    return {
      decimals: type === 'FOREX' ? 5 : (type === 'JPY' ? 3 : (type === 'INDEX' ? 1 : 2)),
      pipSize: config.pipSize,
      tickSize: config.pointSize
    };
  }

  /**
   * Round price to correct decimal places
   */
  roundPrice(price, symbol) {
    const config = this.getConfig(symbol)
    const multiplier = Math.pow(10, config.decimals)
    return Math.round(price * multiplier) / multiplier
  }

  /**
   * Normalize a raw price tick
   */
  normalizePrice(symbol, rawBid, rawAsk, timestamp = Date.now()) {
    const config = this.getConfig(symbol)
    
    const bidFloat = parseFloat(rawBid)
    const askFloat = parseFloat(rawAsk)
    
    const bid = this.roundPrice(bidFloat, symbol)
    const ask = this.roundPrice(askFloat, symbol)
    const mid = this.roundPrice((bid + ask) / 2, symbol)
    const spread = this.roundPrice(ask - bid, symbol)
    
    return {
      symbol,
      bid,
      ask,
      mid,
      rawBid: bidFloat,
      rawAsk: askFloat,
      spread,
      pipSize: config.pipSize,
      decimals: config.decimals,
      timestamp,
      normalized: true
    }
  }

  /**
   * Add a raw tick to the buffer for aggregation
   */
  addTick(symbol, bid, ask, timestamp = Date.now()) {
    if (!bid || !ask || bid <= 0 || ask <= 0) return
    
    const normalized = this.normalizePrice(symbol, bid, ask, timestamp)
    
    // Store in buffer (overwrites previous - we only care about latest)
    this.tickBuffer.set(symbol, normalized)
    
    // Start aggregation timer if not running
    if (!this.aggregationTimer) {
      this.startAggregation()
    }
  }

  /**
   * Start the tick aggregation timer
   */
  startAggregation() {
    if (this.aggregationTimer) return
    
    this.aggregationTimer = setInterval(() => {
      this.emitAggregatedTicks()
    }, this.aggregationInterval)
  }

  /**
   * Stop the tick aggregation timer
   */
  stopAggregation() {
    if (this.aggregationTimer) {
      clearInterval(this.aggregationTimer)
      this.aggregationTimer = null
    }
  }

  /**
   * Emit aggregated ticks to subscribers
   * Only emits if price has actually changed
   */
  emitAggregatedTicks() {
    if (this.tickBuffer.size === 0) return
    
    const updatedPrices = {}
    let hasUpdates = false
    
    this.tickBuffer.forEach((price, symbol) => {
      const lastPrice = this.lastEmittedPrices.get(symbol)
      
      // Only emit if price changed (prevents duplicate updates)
      if (!lastPrice || lastPrice.bid !== price.bid || lastPrice.ask !== price.ask) {
        updatedPrices[symbol] = price
        this.lastEmittedPrices.set(symbol, price)
        hasUpdates = true
      }
    })
    
    // Clear buffer after processing
    this.tickBuffer.clear()
    
    // Notify subscribers only if there are actual updates
    if (hasUpdates && Object.keys(updatedPrices).length > 0) {
      this.notifySubscribers(updatedPrices)
    }
  }

  /**
   * Subscribe to normalized price updates
   */
  subscribe(callback) {
    this.subscribers.add(callback)
    return () => this.subscribers.delete(callback)
  }

  /**
   * Notify all subscribers of price updates
   */
  notifySubscribers(prices) {
    this.subscribers.forEach(callback => {
      try {
        callback(prices)
      } catch (e) {
        console.error('[PriceNormalizer] Subscriber error:', e.message)
      }
    })
  }

  /**
   * Get all current prices (last emitted)
   */
  getAllPrices() {
    return Object.fromEntries(this.lastEmittedPrices)
  }

  /**
   * Get price for a specific symbol
   */
  getPrice(symbol) {
    return this.lastEmittedPrices.get(symbol) || null
  }

  getPipValue(symbol, lotSize = 1) {
    const config = getInstrumentConfig(symbol);
    return config.pipSize * config.contractSize * lotSize;
  }
}

// Singleton instance
const priceNormalizer = new PriceNormalizer()

export default priceNormalizer
