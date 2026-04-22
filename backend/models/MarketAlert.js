import mongoose from 'mongoose';

const marketAlertSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['event', 'news'],
    required: true
  },
  message: {
    type: String,
    required: true
  },
  severity: {
    type: String,
    enum: ['high', 'medium', 'low'],
    default: 'medium'
  },
  time: {
    type: Date,
    default: Date.now,
    index: true
  },
  relatedId: {
    type: mongoose.Schema.Types.ObjectId,
    index: true
  },
  isRead: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

const MarketAlert = mongoose.model('MarketAlert', marketAlertSchema);
export default MarketAlert;
