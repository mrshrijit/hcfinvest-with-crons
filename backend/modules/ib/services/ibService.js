import ibRepository from '../repositories/ibRepository.js';
import ibRuleEngine from './ibRuleEngine.js';
import User from '../../../models/User.js';
import IBTransaction from '../models/IBTransaction.js';
import IBWallet from '../models/IBWallet.js';
import ReferralLog from '../models/ReferralLog.js';
import IBCommission from '../models/IBCommission.js';
import mongoose from 'mongoose';
import crypto from 'crypto';


class IBService {
    // --- Plan Logic ---
    async createPlan(planData) {
        return await ibRepository.createPlan(planData);
    }

    async getPlans(query) {
        return await ibRepository.getPlans(query);
    }

    async updatePlan(id, updateData) {
        return await ibRepository.updatePlan(id, updateData);
    }

    async deletePlan(id) {
        return await ibRepository.deletePlan(id);
    }

    // --- Request Logic ---
    async applyForIB(userId) {
        // Check if user already has a pending or approved request
        const existingRequest = await ibRepository.getRequests({ userId, status: { $in: ['PENDING', 'APPROVED'] } });
        if (existingRequest.length > 0) {
            throw new Error('You already have a pending or active IB request');
        }

        return await ibRepository.createRequest({ userId });
    }

    async getRequests(query) {
        return await ibRepository.getRequests(query);
    }

    async approveRequest(requestId, selectedPlanId, adminId) {
        const request = await ibRepository.getRequestById(requestId);
        if (!request) throw new Error('Request not found');
        if (request.status !== 'PENDING') throw new Error('Request is already processed');

        const user = request.userId;
        if (!user) throw new Error('Associated user not found');

        // 1. Generate unique referral code
        let referralCode;
        let isUnique = false;
        while (!isUnique) {
            referralCode = `IB${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
            const existingUser = await User.findOne({ referralCode });
            if (!existingUser) isUnique = true;
        }

        // 2. Prepare User Profile Updates
        user.isIB = true;
        user.ibStatus = 'ACTIVE';
        user.ibPlanId = selectedPlanId;
        user.referralCode = referralCode;
        
        // As per Step 1 rules: Initialize ibPath (Materialized Path) and ibLevel
        // Path format: ,rootId,parentId,userId,
        // Since this is level 1, admin is implicitly the parent/root context for registration
        user.ibPath = `,${adminId},${user._id},`;
        user.ibLevel = 1;

        // 3. Prepare Request Updates
        request.status = 'APPROVED';
        request.selectedPlanId = selectedPlanId;

        // 4. Batch Execution for performance
        await Promise.all([
            user.save(),
            ibRepository.createWallet({ userId: user._id }),
            request.save()
        ]);

        return { user, request };

    }

    async rejectRequest(requestId) {
        const request = await ibRepository.getRequestById(requestId);
        if (!request) throw new Error('Request not found');
        if (request.status !== 'PENDING') throw new Error('Request is already processed');

        request.status = 'REJECTED';
        await request.save();

        return request;
    }

    // --- Phase 1 Step 2: Client Management ---
    async getClientList({ page = 1, limit = 10, search = '', planId = '', status = '' }) {
        const filter = {};
        if (search) {
            filter.$or = [
                { firstName: new RegExp(search, 'i') },
                { email: new RegExp(search, 'i') }
            ];
        }
        
        // Use ObjectId for filtering if planId is provided
        if (planId && mongoose.Types.ObjectId.isValid(planId)) {
            filter.ibPlanId = new mongoose.Types.ObjectId(planId);
        }
        
        if (status) filter.ibStatus = status;

        const skip = (page - 1) * limit;
        const [result, total] = await Promise.all([
            ibRepository.getClients({ filter, skip, limit }),
            ibRepository.countClients(filter)
        ]);

        // ibRepository.getClients returns an array from aggregation (POJOs), 
        // so we don't call .toObject() on result items.
        const clientWithStats = await Promise.all(result.map(async (client) => {
            const totalReferrals = await ibRepository.getReferralCount(client._id);
            return {
                ...client,
                totalReferrals
            };
        }));

        return {
            clients: clientWithStats,
            pagination: {
                total,
                page: Number(page),
                limit: Number(limit),
                pages: Math.ceil(total / limit)
            }
        };
    }

    async reassignIB(userId, newParentId) {
        const [user, newParent] = await Promise.all([
            User.findById(userId),
            User.findById(newParentId)
        ]);

        if (!user || !user.isIB) throw new Error('User not found or is not an IB');
        if (!newParent || !newParent.isIB) throw new Error('New Parent IB not found');

        // SAFETY CHECKS
        if (userId === newParentId) throw new Error('Cannot assign a user to themselves');
        if (newParent.ibPath && newParent.ibPath.includes(`,${userId},`)) {
            throw new Error('Circular dependency: New Parent is a descendant of the User');
        }

        const oldPath = user.ibPath || `,${user._id},`; // fallback for safety
        const newPath = `${newParent.ibPath}${newParent._id},`;
        const oldPathWithUserId = `${oldPath}${user._id},`; // Full current path of user

        // Update User
        user.ibPath = newPath;
        user.ibLevel = newPath.split(',').filter(Boolean).length;
        user.parentIBId = newParent._id;

        // Update descendants in parallel
        await Promise.all([
            user.save(),
            ibRepository.updateDescendantsPath(oldPathWithUserId, `${newPath}${user._id},`)
        ]);

        return user;
    }

    async updatePlan(userId, planId) {
        const user = await User.findById(userId);
        if (!user) throw new Error('User not found');
        
        user.ibPlanId = planId;
        await user.save();
        return user;
    }

    async toggleStatus(userId, status) {
        const user = await User.findById(userId);
        if (!user) throw new Error('User not found');
        
        user.ibStatus = status;
        await user.save();
        return user;
    }

    async getDownline(userId, { level, page = 1, limit = 10 } = {}) {
        const skip = (page - 1) * limit;
        const [users, total] = await Promise.all([
            ibRepository.getDownlineWithPerformance(userId, { level, skip, limit }),
            ibRepository.countDownline(userId, { level })
        ]);

        return {
            users,
            pagination: {
                total,
                page: Number(page),
                limit: Number(limit),
                pages: Math.ceil(total / limit)
            }
        };
    }

    async getIBStats(userId) {
        // Return pre-computed stats or default if not found
        const stats = await ibRepository.getStats(userId);
        return stats || {
            userId,
            directReferrals: 0,
            totalReferrals: 0,
            totalVolume: 0,
            totalCommission: 0
        };
    }

    async processNewReferral(userId, parentId) {
        if (!parentId) return;

        const [user, parent] = await Promise.all([
            User.findById(userId).select('ibPath _id'),
            User.findById(parentId).select('ibPath _id')
        ]);
        
        if (!parent || !user) return;
        if (user.ibPath) return; // Already processed

        // 1. Initialize path for the new user
        // Path logic: parentPath + parentId + ","
        const parentPath = parent.ibPath || '';
        const newPath = `${parentPath}${parent._id},`;
        
        // Calculate Level: Admin is level 0, First IB is level 1, child is level 2... 
        // BUT user wants direct referral to be seen as Level 1 for them.
        // We calculate absolute depth for DB, relative level is handled in display or subtracted.
        const absLevel = newPath.split(',').filter(Boolean).length;

        await User.updateOne(
            { _id: userId },
            { 
                $set: { 
                    ibPath: newPath,
                    ibLevel: absLevel
                } 
            }
        );

        // 2. Identify all uplines from path (including Admin)
        const uplineIds = newPath.split(',').filter(Boolean);

        // 3. Batch increment stats for all ancestors
        await ibRepository.incrementStatsBulk(uplineIds, parent._id);

        // 4. Log the referral relationship
        try {
            await ReferralLog.create({
                referrerId: parent._id,
                newUserId: userId
            });
        } catch (logError) {
            console.error('[IB Service] Failed to create ReferralLog:', logError.message);
            // Non-blocking error
        }
    }

    /**
     * Constructs referral data for the logged-in IB
     */
    async getReferralData(userId) {
        const user = await User.findById(userId).select('referralCode');
        if (!user) throw new Error('User not found');

        const domain = process.env.FRONTEND_URL || 'https://trade.hcfinvest.com';
        const referralLink = `${domain}/register?ref=${user.referralCode}`;

        return {
            referralCode: user.referralCode,
            referralLink
        };
    }

    // --- Dynamic Groups (Rule Engine) ---
    async createDynamicGroup(data) {
        const group = await ibRepository.createDynamicGroup(data);
        await ibRuleEngine.refresh();
        return group;
    }

    async listDynamicGroups() {
        return await ibRepository.getDynamicGroups();
    }

    async updateDynamicGroup(id, data) {
        const group = await ibRepository.updateDynamicGroup(id, data);
        await ibRuleEngine.refresh();
        return group;
    }

    async deleteDynamicGroup(id) {
        const result = await ibRepository.deleteDynamicGroup(id);
        await ibRuleEngine.refresh();
        return result;
    }

    /**
     * Strategic rule resolution function for real-time commission engine.
     * O(1) Lookup Performance (Tiered Priority)
     */
    getDynamicCommissionRule({ group, symbol, level, userId = null }) {
        return ibRuleEngine.getRule(group, symbol, level, userId);
    }

    // --- Private Deal Matrix ---
    async createPrivateDeal(data) {
        const result = await ibRepository.createPrivateDeal(data);
        await ibRuleEngine.refresh();
        return result;
    }

    async getPrivateDeals(query) {
        return await ibRepository.getPrivateDeals(query);
    }

    async updatePrivateDeal(id, data) {
        const result = await ibRepository.updatePrivateDeal(id, data);
        await ibRuleEngine.refresh();
        return result;
    }

    async deletePrivateDeal(id) {
        const result = await ibRepository.deletePrivateDeal(id);
        await ibRuleEngine.refresh();
        return result;
    }

    // --- Private Assignments ---
    async assignPrivateDeal(data) {
        const result = await ibRepository.assignPrivateDeal(data);
        await ibRuleEngine.refresh();
        return result;
    }

    async getPrivateAssignments(query) {
        return await ibRepository.getPrivateAssignments(query);
    }

    async deletePrivateAssignment(id) {
        const result = await ibRepository.deletePrivateAssignment(id);
        await ibRuleEngine.refresh();
        return result;
    }

    /**
     * Calculates the business tier based on direct and total referrals
     */
    calculateBusinessTier(stats) {
        const direct = stats?.directReferrals || 0;
        if (direct >= 50) return { name: 'Diamond', color: '#10B981', min: 50 };
        if (direct >= 20) return { name: 'Gold', color: '#F59E0B', min: 20 };
        if (direct >= 5) return { name: 'Silver', color: '#6366F1', min: 5 };
        return { name: 'Bronze', color: '#6B7280', min: 0 };
    }

    // --- User Dashboard Logic ---
    async getMyIBDashboardData(userId) {
        const [stats, wallet] = await Promise.all([
            ibRepository.getStats(userId),
            ibRepository.getWallet(userId)
        ]);

        const tier = this.calculateBusinessTier(stats);

        return {
            balance: wallet?.balance || 0,
            totalEarned: wallet?.totalEarned || 0,
            directReferrals: stats?.directReferrals || 0,
            totalReferrals: stats?.totalReferrals || 0,
            totalVolume: stats?.totalVolume || 0,
            businessTier: tier.name,
            tierColor: tier.color
        };
    }

    async getMyCommissions(userId, { page = 1, limit = 10 }) {
        const skip = (page - 1) * limit;
        const [commissions, total] = await Promise.all([
            ibRepository.getCommissions(userId, { skip, limit }),
            ibRepository.countCommissions(userId)
        ]);

        return {
            commissions,
            pagination: {
                total,
                page: Number(page),
                limit: Number(limit),
                pages: Math.ceil(total / limit)
            }
        };
    }

    /**
     * ATOMIC WITHDRAWAL SYSTEM
     * Transfers funds: IB Wallet -> Main Trading Wallet
     */
    async withdrawToMainWallet(userId, amount) {
        if (!amount || amount <= 0) throw new Error('Invalid withdrawal amount');

        const session = await mongoose.startSession();
        
        try {
            let result = null;
            await session.withTransaction(async () => {
                // 1. Fetch data within session (Serializability / Locking)
                const wallet = await IBWallet.findOne({ userId }).session(session);
                const user = await User.findById(userId).session(session);

                if (!wallet) throw new Error('IB Wallet not found');
                if (!user) throw new Error('User not found');

                // 2. Insufficient funds check
                if (wallet.balance < amount) {
                    throw new Error(`Insufficient IB balance. Available: $${wallet.balance}`);
                }

                // 3. Atomically update balances
                wallet.balance = Math.round((wallet.balance - amount) * 100) / 100;
                wallet.totalWithdrawn = (wallet.totalWithdrawn || 0) + amount;
                
                user.walletBalance = Math.round((user.walletBalance + amount) * 100) / 100;

                // 4. Persistence
                await wallet.save({ session });
                await user.save({ session });

                // 5. Log Transaction
                const transaction = await IBTransaction.create([{
                    userId,
                    amount,
                    type: 'WITHDRAW',
                    status: 'SUCCESS'
                }], { session });

                result = {
                    transaction: transaction[0],
                    newIBBalance: wallet.balance,
                    newMainBalance: user.walletBalance
                };
            });

            return result;
        } catch (error) {
            console.error('[IB Withdrawal Error]', error);
            throw error;
        } finally {
            session.endSession();
        }
    }

    /**
     * ADVANCED ANALYTICS: Earnings Trend
     */
    async getEarningsAnalytics(userId, days = 30) {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);

        const data = await IBCommission.aggregate([
            { $match: { ibUserId: new mongoose.Types.ObjectId(userId), createdAt: { $gte: startDate } } },
            { $group: { 
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                amount: { $sum: "$amount" }
            }},
            { $sort: { _id: 1 } },
            { $project: { name: "$_id", amount: 1, _id: 0 } }
        ]);

        return data;
    }

    /**
     * ADVANCED ANALYTICS: Referral Growth
     */
    async getReferralAnalytics(userId, days = 30) {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);

        const data = await ReferralLog.aggregate([
            { $match: { referrerId: new mongoose.Types.ObjectId(userId), createdAt: { $gte: startDate } } },
            { $group: { 
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                count: { $sum: 1 }
            }},
            { $sort: { _id: 1 } },
            { $project: { name: "$_id", count: 1, _id: 0 } }
        ]);

        return data;
    }

    /**
     * ADVANCED ANALYTICS: Performance Breakdown
     */
    async getPerformanceAnalytics(userId) {
        const id = new mongoose.Types.ObjectId(userId);

        const [topSymbols, levelBreakdown] = await Promise.all([
            // Top Symbols by Commission
            IBCommission.aggregate([
                { $match: { ibUserId: id } },
                { $group: { _id: "$symbol", amount: { $sum: "$amount" }, count: { $sum: 1 } } },
                { $sort: { amount: -1 } },
                { $limit: 5 }
            ]),
            // Commission by Level
            IBCommission.aggregate([
                { $match: { ibUserId: id } },
                { $group: { _id: "$level", amount: { $sum: "$amount" } } },
                { $sort: { _id: 1 } }
            ])
        ]);

        return {
            topSymbols,
            levelBreakdown
        };
    }

    /**
     * DOWNLINE VISUALIZATION: Secure Hierarchy Retrieval
     */
    async getHierarchyChildren(userId, parentId) {
        const targetParentId = parentId || userId;
        
        // Security Check: Verify targetParent is either the user or in their downline
        if (targetParentId.toString() !== userId.toString()) {
            const parentUser = await User.findById(targetParentId).select('ibPath');
            if (!parentUser || !parentUser.ibPath?.includes(userId.toString())) {
                throw new Error('Access denied: User is not in your downline');
            }
        }

        const children = await User.find({ parentIBId: targetParentId })
            .select('firstName email referralCode ibLevel ibStatus createdAt photo')
            .lean();

        // Check if each child has their own children (for the tree expand/collapse indicator)
        const childrenWithMeta = await Promise.all(children.map(async (child) => {
            const hasChildren = await User.exists({ parentIBId: child._id });
            return {
                ...child,
                hasChildren: !!hasChildren
            };
        }));

        return childrenWithMeta;
    }

    /**
     * TRANSACTION LEDGER: Paginated Commissions
     */
    async getCommissions(userId, { startDate, endDate, page = 1, limit = 10 }) {
        const query = { ibUserId: userId };
        
        if (startDate || endDate) {
            query.createdAt = {};
            if (startDate) query.createdAt.$gte = new Date(startDate);
            if (endDate) query.createdAt.$lte = new Date(endDate);
        }

        const skip = (page - 1) * limit;
        const [commissions, total] = await Promise.all([
            IBCommission.find(query)
                .populate('traderId', 'firstName email')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            IBCommission.countDocuments(query)
        ]);

        return {
            items: commissions,
            pagination: {
                total,
                page,
                limit,
                pages: Math.ceil(total / limit)
            }
        };
    }

    /**
     * TRANSACTION LEDGER: Paginated Withdrawals
     */
    async getWithdrawals(userId, { startDate, endDate, page = 1, limit = 10 }) {
        const query = { userId };
        
        if (startDate || endDate) {
            query.createdAt = {};
            if (startDate) query.createdAt.$gte = new Date(startDate);
            if (endDate) query.createdAt.$lte = new Date(endDate);
        }

        const skip = (page - 1) * limit;
        const [withdrawals, total] = await Promise.all([
            IBTransaction.find(query)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            IBTransaction.countDocuments(query)
        ]);

        return {
            items: withdrawals,
            pagination: {
                total,
                page,
                limit,
                pages: Math.ceil(total / limit)
            }
        };
    }
}




export default new IBService();


