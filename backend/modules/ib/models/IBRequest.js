import mongoose from 'mongoose';

const ibRequestSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    status: {
        type: String,
        enum: ['PENDING', 'APPROVED', 'REJECTED'],
        default: 'PENDING',
        index: true
    },
    selectedPlanId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'IBPlan',
        default: null
    }
}, {
    timestamps: true
});

const IBRequest = mongoose.models.IBRequest || mongoose.model('IBRequest', ibRequestSchema);

export default IBRequest;
