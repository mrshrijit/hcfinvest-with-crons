import mongoose from 'mongoose';

const ibTransactionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    amount: {
        type: Number,
        required: true,
        min: 0.01
    },
    type: {
        type: String,
        enum: ['WITHDRAW'],
        default: 'WITHDRAW',
        required: true
    },
    status: {
        type: String,
        enum: ['SUCCESS', 'FAILED'],
        default: 'SUCCESS',
        required: true
    },
    metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {}
    }
}, {
    timestamps: true
});

const IBTransaction = mongoose.models.IBTransaction || mongoose.model('IBTransaction', ibTransactionSchema);

export default IBTransaction;
