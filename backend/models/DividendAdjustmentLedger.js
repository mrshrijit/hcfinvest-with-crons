import mongoose from 'mongoose'

const dividendAdjustmentLedgerSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  tradingAccountId: { type: mongoose.Schema.Types.ObjectId, ref: 'TradingAccount', required: true },
  tradeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trade', required: true },
  symbol: { type: String, required: true },
  side: { type: String, enum: ['BUY', 'SELL'], required: true },
  amount: { type: Number, required: true },
  type: { type: String, enum: ['CREDIT', 'DEBIT'], required: true }
}, { timestamps: true })

export default mongoose.model('DividendAdjustmentLedger', dividendAdjustmentLedgerSchema)
