import mongoose from 'mongoose';

const marketEventSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    index: true
  },
  currency: {
    type: String,
    required: true,
    index: true
  },
  impact: {
    type: String,
    enum: ['High', 'Medium', 'Low', 'None'],
    default: 'Low',
    index: true
  },
  time: {
    type: Date,
    required: true,
    index: true
  },
  actual: String,
  forecast: String,
  previous: String,
  externalId: {
    type: String,
    unique: true,
    sparse: true
  }
}, {
  timestamps: true
});

// Compound index for efficient range queries (e.g. events this week)
marketEventSchema.index({ time: 1, currency: 1 });

const MarketEvent = mongoose.model('MarketEvent', marketEventSchema);
export default MarketEvent;
