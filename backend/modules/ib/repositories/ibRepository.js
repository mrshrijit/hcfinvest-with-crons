import IBPlan from '../models/IBPlan.js';
import IBRequest from '../models/IBRequest.js';
import IBWallet from '../models/IBWallet.js';
import IBStats from '../models/IBStats.js';
import DynamicGroup from '../models/DynamicGroup.js';
import PrivateDeal from '../models/PrivateDeal.js';
import PrivateAssignment from '../models/PrivateAssignment.js';

import User from '../../../models/User.js';



class IBRepository {

    async createPlan(planData) {
        return await IBPlan.create(planData);
    }

    async getPlans(query = {}) {
        return await IBPlan.find(query).sort({ createdAt: -1 });
    }

    async getPlanById(id) {
        return await IBPlan.findById(id);
    }

    async updatePlan(id, updateData) {
        return await IBPlan.findByIdAndUpdate(id, updateData, { new: true });
    }

    async deletePlan(id) {
        return await IBPlan.findByIdAndDelete(id);
    }

    async createRequest(requestData) {
        return await IBRequest.create(requestData);
    }

    async getRequests(query = {}) {
        return await IBRequest.find(query)
            .populate('userId', 'firstName email phone')
            .populate('selectedPlanId')
            .sort({ createdAt: -1 });
    }

    async getRequestById(id) {
        return await IBRequest.findById(id).populate('userId');
    }

    async updateRequest(id, updateData) {
        return await IBRequest.findByIdAndUpdate(id, updateData, { new: true });
    }

    async createWallet(walletData) {
        return await IBWallet.create(walletData);
    }

    async getWalletByUserId(userId) {
        return await IBWallet.findOne({ userId });
    }

    // --- Phase 1 Step 2: Client Management ---
    async getClients({ filter = {}, skip = 0, limit = 10 }) {
        // Use aggregation to join stats for admin dashboard
        return await User.aggregate([
            { $match: { isIB: true, ...filter } },
            { $sort: { createdAt: -1 } },
            { $skip: skip },
            { $limit: limit },
            {
                $lookup: {
                    from: 'ibstats',
                    localField: '_id',
                    foreignField: 'userId',
                    as: 'stats'
                }
            },
            {
                $lookup: {
                    from: 'ibplans',
                    localField: 'ibPlanId',
                    foreignField: '_id',
                    as: 'ibPlan'
                }
            },
            {
                $project: {
                    firstName: 1,
                    email: 1,
                    referralCode: 1,
                    ibLevel: 1,
                    ibPath: 1,
                    ibStatus: 1,
                    createdAt: 1,
                    ibPlan: { $arrayElemAt: ['$ibPlan', 0] },
                    stats: { $arrayElemAt: ['$stats', 0] }
                }
            }
        ]);
    }

    async getDownline(userId, { level, scroll = false, skip = 0, limit = 10 } = {}) {
        const filter = {
            ibPath: new RegExp(`,${userId},`)
        };
        
        if (level) {
            filter.ibLevel = Number(level);
        }

        return await User.find(filter)
            .select('firstName email referralCode ibLevel ibStatus createdAt')
            .skip(skip)
            .limit(limit)
            .sort({ createdAt: -1 });
    }

    async countDownline(userId, { level } = {}) {
        const filter = {
            ibPath: new RegExp(`,${userId},`)
        };
        if (level) filter.ibLevel = Number(level);
        return await User.countDocuments(filter);
    }

    async countClients(filter = {}) {
        return await User.countDocuments({ isIB: true, ...filter });
    }

    async getReferralCount(userId) {
        // High performance hierarchy count using Materialized Path regex
        // Matches any path that contains the userId delimited by commas
        return await User.countDocuments({
            ibPath: new RegExp(`,${userId},`)
        });
    }

    async updateDescendantsPath(oldPath, newPath) {
        // Materialized Path update: Replace the prefix of all descendants
        // Regex matches any path starting with the oldPath
        const descendants = await User.find({
            ibPath: new RegExp(`^${oldPath}`)
        });

        const updates = descendants.map(doc => {
            const updatedPath = doc.ibPath.replace(oldPath, newPath);
            // Also need to recalculate level based on path depth
            // Path structure: ,id1,id2,id3, -> split by ',' -> ["", "id1", "id2", "id3", ""]
            const updatedLevel = updatedPath.split(',').filter(Boolean).length;
            
            return User.updateOne(
                { _id: doc._id }, 
                { $set: { ibPath: updatedPath, ibLevel: updatedLevel } }
            );
        });

        return await Promise.all(updates);
    }

    // --- IB Stats ---
    async getStats(userId) {
        return await IBStats.findOne({ userId });
    }

    async incrementStatsBulk(uplineIds, directParentId) {
        const ops = uplineIds.map(id => ({
            updateOne: {
                filter: { userId: id },
                update: { 
                    $inc: { totalReferrals: 1 },
                    $set: { lastUpdated: new Date() }
                },
                upsert: true
            }
        }));

        // Special increment for direct parent
        if (directParentId && uplineIds.includes(directParentId.toString())) {
            const index = uplineIds.findIndex(id => id === directParentId.toString());
            if (index !== -1) {
                // Ensure $inc is initialized correctly
                if (!ops[index].updateOne.update.$inc) ops[index].updateOne.update.$inc = {};
                ops[index].updateOne.update.$inc.directReferrals = 1;
            }
        } else if (directParentId) {
            ops.push({
                updateOne: {
                    filter: { userId: directParentId },
                    update: { 
                        $inc: { directReferrals: 1, totalReferrals: 1 },
                        $set: { lastUpdated: new Date() }
                    },
                    upsert: true
                }
            });
        }

    if (ops.length > 0) {
            return await IBStats.bulkWrite(ops);
        }
    }

    /**
     * Increment trading stats (volume, commission, trades) for all uplines
     */
    async incrementTradingStatsBulk(uplineIds, { lot, commission }) {
        if (!uplineIds || uplineIds.length === 0) return;

        const ops = uplineIds.map(id => ({
            updateOne: {
                filter: { userId: id },
                update: {
                    $inc: {
                        totalVolume: lot,
                        totalCommission: commission,
                        totalTrades: 1
                    },
                    $set: { lastUpdated: new Date() }
                },
                upsert: true
            }
        }));

        return await IBStats.bulkWrite(ops);
    }

    /**
     * Get contribution stats for downline of a specific user
     */
    async getDownlineWithPerformance(userId, { level, skip = 0, limit = 10 } = {}) {
        const filter = {
            ibPath: new RegExp(`,${userId},`)
        };
        if (level) filter.ibLevel = Number(level);

        return await User.aggregate([
            { $match: filter },
            { $skip: skip },
            { $limit: limit },
            {
                $lookup: {
                    from: 'ibstats',
                    localField: '_id',
                    foreignField: 'userId',
                    as: 'stats'
                }
            },
            {
                $project: {
                    firstName: 1,
                    email: 1,
                    ibLevel: 1,
                    ibStatus: 1,
                    createdAt: 1,
                    stats: { $arrayElemAt: ['$stats', 0] }
                }
            }
        ]);
    }

    // --- Dynamic Groups ---
    async createDynamicGroup(data) {
        return await DynamicGroup.create(data);
    }

    async getDynamicGroups(query = {}) {
        return await DynamicGroup.find(query).sort({ createdAt: -1 });
    }

    async getDynamicGroupById(id) {
        return await DynamicGroup.findById(id);
    }

    async updateDynamicGroup(id, updateData) {
        return await DynamicGroup.findByIdAndUpdate(id, updateData, { new: true });
    }

    async deleteDynamicGroup(id) {
        return await DynamicGroup.findByIdAndDelete(id);
    }

    // --- Private Deal Matrix ---
    async createPrivateDeal(data) {
        return await PrivateDeal.create(data);
    }

    async getPrivateDeals(query = {}) {
        return await PrivateDeal.find(query).sort({ createdAt: -1 });
    }

    async updatePrivateDeal(id, data) {
        return await PrivateDeal.findByIdAndUpdate(id, data, { new: true });
    }

    async deletePrivateDeal(id) {
        return await PrivateDeal.findByIdAndDelete(id);
    }

    // --- Private Assignments ---
    async assignPrivateDeal(data) {
        // Deactivate existing assignments for this user to ensure ONE active deal
        await PrivateAssignment.updateMany({ ibUserId: data.ibUserId }, { status: 'INACTIVE' });
        return await PrivateAssignment.create(data);
    }

    async getPrivateAssignments(query = {}) {
        return await PrivateAssignment.find(query)
            .populate('ibUserId', 'firstName email referralCode')
            .populate('dealId', 'name')
            .sort({ createdAt: -1 });
    }

    async deletePrivateAssignment(id) {
        return await PrivateAssignment.findByIdAndDelete(id);
    }

    // --- User Portfolio Methods ---
    async getCommissions(userId, { skip = 0, limit = 10 }) {
        const IBCommission = (await import('../models/IBCommission.js')).default;
        return await IBCommission.find({ ibUserId: userId })
            .populate('traderId', 'firstName email')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);
    }

    async countCommissions(userId) {
        const IBCommission = (await import('../models/IBCommission.js')).default;
        return await IBCommission.countDocuments({ ibUserId: userId });
    }

    async getWallet(userId) {
        return await IBWallet.findOne({ userId });
    }
}



export default new IBRepository();



