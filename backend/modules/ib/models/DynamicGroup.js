import mongoose from 'mongoose';

const ruleSchema = new mongoose.Schema({
    group: {
        type: String, // ECN, STANDARD, etc (from AccountType)
        required: true
    },
    symbol: {
        type: String, // XAUUSD, EURUSD, etc
        required: true
    },
    level: {
        type: Number,
        required: true,
        min: 1,
        max: 5
    },
    type: {
        type: String,
        enum: ['PER_LOT', 'PERCENT'],
        default: 'PER_LOT'
    },
    value: {
        type: Number,
        required: true,
        min: 0
    }
});

const dynamicGroupSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        unique: true
    },
    rules: [ruleSchema],
    status: {
        type: String,
        enum: ['ACTIVE', 'INACTIVE'],
        default: 'ACTIVE'
    }
}, {
    timestamps: true
});

// Indexing for high-performance retrieval if cache is bypassed
dynamicGroupSchema.index({ 'rules.group': 1, 'rules.symbol': 1, 'rules.level': 1 });

const DynamicGroup = mongoose.models.DynamicGroup || mongoose.model('DynamicGroup', dynamicGroupSchema);

export default DynamicGroup;
