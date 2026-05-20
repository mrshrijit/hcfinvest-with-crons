import mongoose from 'mongoose'

// ─── Module 3: MarketSessionControlCron ──────────────────────────────────────
// MarketSession is a singleton document (always findOne, never create many).
// Fields:
//   isTradingEnabled : controlled by weekend-freeze cron (Friday/Sunday 22:00 GMT)
//   adminOverride    : when true, bypass the weekend freeze entirely (emergency use)
// ─────────────────────────────────────────────────────────────────────────────
const marketSessionSchema = new mongoose.Schema(
  {
    isTradingEnabled: {
      type: Boolean,
      default: true
    },
    // ─── Admin Emergency Override ─────────────────────────────────────────────
    // Set this to true in the DB to allow trading even during the weekend freeze.
    // Must be manually reset to false after the emergency window closes.
    adminOverride: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true // adds createdAt and updatedAt automatically
  }
)

export default mongoose.model('MarketSession', marketSessionSchema)
