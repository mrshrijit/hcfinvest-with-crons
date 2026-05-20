import mongoose from 'mongoose'

const dividendScheduleSchema = new mongoose.Schema({
  symbol: { type: String, required: true },
  dividendPerShare: { type: Number, required: true },
  exDate: { type: Date, required: true }
}, { timestamps: true })

export default mongoose.model('DividendSchedule', dividendScheduleSchema)
