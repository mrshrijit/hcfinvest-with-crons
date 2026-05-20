import mongoose from 'mongoose'

// ─── Module 3: MarketSessionControlCron — Audit Log Model ────────────────────
//
// Every cron execution (weekend freeze / resume) inserts one row here.
// This gives ops teams a traceable, queryable history of all automated
// market-session transitions without needing an external log aggregator.
//
// Fields:
//   cron_name   : identifier string, e.g. 'WEEKEND_FREEZE' | 'WEEKEND_RESUME'
//   started_at  : timestamp when the cron handler began executing
//   finished_at : timestamp when the handler finished (success or failure)
//   status      : 'SUCCESS' | 'FAILED'
//   error       : error message if status === 'FAILED', null otherwise
// ─────────────────────────────────────────────────────────────────────────────

const cronLogSchema = new mongoose.Schema(
  {
    cron_name: {
      type: String,
      required: true,
      trim: true
    },
    started_at: {
      type: Date,
      required: true
    },
    finished_at: {
      type: Date,
      default: null
    },
    status: {
      type: String,
      enum: ['SUCCESS', 'FAILED'],
      required: true
    },
    error: {
      type: String,
      default: null
    }
  },
  {
    timestamps: false // started_at / finished_at are explicit; no extra fields needed
  }
)

// Index for fast querying by cron_name + started_at in monitoring dashboards
cronLogSchema.index({ cron_name: 1, started_at: -1 })

export default mongoose.model('CronLog', cronLogSchema)
