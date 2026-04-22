import mongoose from 'mongoose';

const privateDealSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    rules: [{
        group: { type: String, required: true },
        symbol: { type: String, required: true },
        level: { type: Number, required: true },
        type: { 
            type: String, 
            enum: ['PER_LOT', 'PERCENT'], 
            required: true,
            default: 'PER_LOT'
        },
        value: { type: Number, required: true }
    }],
    status: {
        type: String,
        enum: ['ACTIVE', 'INACTIVE'],
        default: 'ACTIVE',
        index: true
    }
}, {
    timestamps: true
});

const PrivateDeal = mongoose.models.PrivateDeal || mongoose.model('PrivateDeal', privateDealSchema);

export default PrivateDeal;
