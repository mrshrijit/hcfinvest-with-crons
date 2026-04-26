import mongoose from 'mongoose';

const chartLayoutSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  symbol: {
    type: String,
    required: true,
    index: true
  },
  layoutData: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  }
}, { 
  timestamps: true 
});

// Compound index for fast lookups per user and symbol
chartLayoutSchema.index({ userId: 1, symbol: 1 }, { unique: true });

const ChartLayout = mongoose.model('ChartLayout', chartLayoutSchema);

export default ChartLayout;
