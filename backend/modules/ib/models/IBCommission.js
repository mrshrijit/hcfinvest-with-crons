import mongoose from 'mongoose';

const ibCommissionSchema = new mongoose.Schema({
    tradeId: {
        type: String, // Can be ObjectId or String depending on source
        required: true,
        index: true
    },
    traderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    traderUserId: { // Alias for legacy compatibility
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    ibUserId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    level: {
        type: Number,
        required: true,
        min: 1,
        max: 5
    },
    amount: {
        type: Number,
        required: true
    },
    baseAmount: { // Legacy field
        type: Number,
        default: 0
    },
    commissionAmount: { // Legacy field
        type: Number,
        default: 0
    },
    ruleType: {
        type: String,
        enum: ['PER_LOT', 'PERCENT'],
        required: true
    },
    commissionType: { // Alias for ruleType
        type: String,
        enum: ['PER_LOT', 'PERCENT']
    },
    symbol: String,
    lots: Number,
    tradeLotSize: { // Alias for lots
        type: Number
    },
    volume: Number,
    contractSize: {
        type: Number,
        default: 100000
    },
    status: {
        type: String,
        enum: ['PROCESSED', 'FAILED', 'CREDITED', 'REVERSED'],
        default: 'PROCESSED'
    },
    createdAt: {
        type: Date,
        default: Date.now,
        index: true
    }
}, { timestamps: true });

// Prevent duplicate commission payouts for the same trade to the same IB
ibCommissionSchema.index({ tradeId: 1, ibUserId: 1 }, { unique: true });

const IBCommission = mongoose.models.IBCommission || mongoose.model('IBCommission', ibCommissionSchema);

export default IBCommission;
