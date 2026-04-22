import mongoose from 'mongoose';

const privateAssignmentSchema = new mongoose.Schema({
    ibUserId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    dealId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'PrivateDeal',
        required: true,
        index: true
    },
    status: {
        type: String,
        enum: ['ACTIVE', 'INACTIVE'],
        default: 'ACTIVE',
        index: true
    }
}, {
    timestamps: true
});

// Ensure an IB only has one deal mapping to avoid logical conflicts
privateAssignmentSchema.index({ ibUserId: 1, status: 1 });

const PrivateAssignment = mongoose.models.PrivateAssignment || mongoose.model('PrivateAssignment', privateAssignmentSchema);

export default PrivateAssignment;
