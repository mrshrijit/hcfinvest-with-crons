import mongoose from 'mongoose';

const ibPlanSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        unique: true
    },
    description: {
        type: String,
        default: ''
    },
    type: {
        type: String,
        enum: ['TRADITIONAL'],
        default: 'TRADITIONAL'
    },
    maxLevels: {
        type: Number,
        default: 3
    },
    commissionType: {
        type: String,
        enum: ['PER_LOT', 'PERCENT'],
        default: 'PER_LOT'
    },
    levels: [{
        level: { type: Number, required: true },
        type: { 
            type: String, 
            enum: ['PER_LOT', 'PERCENT'], 
            required: true,
            default: 'PER_LOT'
        },
        value: { type: Number, required: true },
        rate: { type: Number } // For backward compatibility with legacy rates
    }],
    minUsers: {
        type: Number,
        default: 0
    },
    minLot: {
        type: Number,
        default: 0
    },
    minBalance: {
        type: Number,
        default: 0
    },
    source: {
        spread: { type: Boolean, default: true },
        tradeCommission: { type: Boolean, default: true },
        swap: { type: Boolean, default: false }
    },
    status: {
        type: String,
        enum: ['ACTIVE', 'INACTIVE'],
        default: 'ACTIVE',
        index: true
    },
    isActive: {
        type: Boolean,
        default: true
    },
    isDefault: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

// Static method compatibility
ibPlanSchema.statics.getDefaultPlan = async function() {
    let plan = await this.findOne({ isDefault: true, isActive: true });
    if (!plan) {
        plan = await this.findOne({ name: 'Default', isActive: true });
    }
    if (!plan) {
        plan = await this.findOne({ isActive: true });
    }
    return plan;
};

// Safe model export
const IBPlan = mongoose.models.IBPlan || mongoose.model('IBPlan', ibPlanSchema);

export default IBPlan;
