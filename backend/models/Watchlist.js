import mongoose from 'mongoose';

const WatchlistSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true, // Each user has exactly ONE watchlist
    index: true
  },
  symbols: [{
    symbol: {
      type: String,
      required: true,
      uppercase: true,
      trim: true
    },
    order: {
      type: Number,
      default: 0
    },
    addedAt: {
      type: Date,
      default: Date.now
    }
  }]
}, { 
  timestamps: true 
});

// Index for efficient symbol lookups within a user's watchlist
WatchlistSchema.index({ userId: 1, 'symbols.symbol': 1 });

/**
 * PRODUCTION-GRADE OPTIMIZATION:
 * We use a single document per user for the watchlist. 
 * Since watchlists are typically small (10-50 symbols), 
 * this is more efficient than a separate document per symbol.
 */

export default mongoose.model('Watchlist', WatchlistSchema);
