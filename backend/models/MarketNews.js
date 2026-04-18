import mongoose from 'mongoose';

const marketNewsSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    index: true
  },
  source: String,
  time: {
    type: Date,
    required: true,
    index: true
  },
  url: {
    type: String,
    required: true,
    unique: true
  },
  sentiment: {
    type: String,
    enum: ['positive', 'negative', 'neutral'],
    default: 'neutral',
    index: true
  },
  sentimentScore: {
    type: Number,
    default: 0
  },
  relatedCurrency: [{
    type: String,
    index: true
  }],
  linkedEventId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MarketEvent',
    index: true
  },
  impactLevel: {
    type: String,
    enum: ['High', 'Medium', 'Low', 'None'],
    default: 'Low'
  }
}, {
  timestamps: true
});

const MarketNews = mongoose.model('MarketNews', marketNewsSchema);
export default MarketNews;
