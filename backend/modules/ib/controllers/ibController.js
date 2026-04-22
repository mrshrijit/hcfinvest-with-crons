import ibService from '../services/ibService.js';
import ibRepository from '../repositories/ibRepository.js';
import User from '../../../models/User.js';
import { 
    createPlanSchema, 
    updatePlanSchema, 
    approveRequestSchema, 
    rejectRequestSchema,
    getClientsQuerySchema,
    reassignIBSchema,
    updateIBPlanSchema,
    updateIBStatusSchema
} from '../validators/ibValidator.js';

class IBController {
    // --- Admin: Plan Management ---
    async createPlan(req, res) {
        try {
            const { error, value } = createPlanSchema.validate(req.body);
            if (error) return res.status(400).json({ success: false, message: error.details[0].message });

            const plan = await ibService.createPlan(value);
            res.status(201).json({ success: true, data: plan });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getPlans(req, res) {
        try {
            const plans = await ibService.getPlans(req.query);
            res.status(200).json({ success: true, data: plans });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async updatePlan(req, res) {
        try {
            const { error, value } = updatePlanSchema.validate(req.body);
            if (error) return res.status(400).json({ success: false, message: error.details[0].message });

            const plan = await ibService.updatePlan(req.params.id, value);
            if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });

            res.status(200).json({ success: true, data: plan });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async deletePlan(req, res) {
        try {
            const plan = await ibService.deletePlan(req.params.id);
            if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });

            res.status(200).json({ success: true, message: 'Plan deleted successfully' });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // --- IB Applications ---
    async applyForIB(req, res) {
        try {
            const userId = req.user._id;
            const request = await ibService.applyForIB(userId);
            res.status(201).json({ success: true, data: request });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getRequests(req, res) {
        try {
            const requests = await ibService.getRequests(req.query);
            res.status(200).json({ success: true, data: requests });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async approveRequest(req, res) {
        try {
            const { error, value } = approveRequestSchema.validate(req.body);
            if (error) return res.status(400).json({ success: false, message: error.details[0].message });

            const adminId = req.admin._id; 
            const result = await ibService.approveRequest(value.requestId, value.selectedPlanId, adminId);
            res.status(200).json({ success: true, data: result });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async rejectRequest(req, res) {
        try {
            const { error, value } = rejectRequestSchema.validate(req.body);
            if (error) return res.status(400).json({ success: false, message: error.details[0].message });

            const request = await ibService.rejectRequest(value.requestId);
            res.status(200).json({ success: true, data: request });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // --- Phase 1 Step 2: Client Management ---
    async getClientList(req, res) {
        try {
            const { error, value } = getClientsQuerySchema.validate(req.query);
            if (error) return res.status(400).json({ success: false, message: error.details[0].message });

            const result = await ibService.getClientList(value);
            res.status(200).json({ success: true, ...result });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async reassignIB(req, res) {
        try {
            const { error, value } = reassignIBSchema.validate(req.body);
            if (error) return res.status(400).json({ success: false, message: error.details[0].message });

            const result = await ibService.reassignIB(value.userId, value.newParentId);
            res.status(200).json({ success: true, data: result });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async updateUserPlan(req, res) {
        try {
            const { error, value } = updateIBPlanSchema.validate(req.body);
            if (error) return res.status(400).json({ success: false, message: error.details[0].message });

            const result = await ibService.updatePlan(value.userId, value.planId);
            res.status(200).json({ success: true, data: result });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async toggleStatus(req, res) {
        try {
            const { error, value } = updateIBStatusSchema.validate(req.body);
            if (error) return res.status(400).json({ success: false, message: error.details[0].message });

            const result = await ibService.toggleStatus(value.userId, value.status);
            res.status(200).json({ success: true, data: result });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getDownline(req, res) {
        try {
            const { page = 1, limit = 10, level } = req.query;
            const result = await ibService.getDownline(req.params.userId, { 
                level, 
                page: Number(page), 
                limit: Number(limit) 
            });
            res.status(200).json({ success: true, ...result });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getMyDownline(req, res) {
        try {
            const { page = 1, limit = 10, level } = req.query;
            const result = await ibService.getDownline(req.user._id, { 
                level, 
                page: Number(page), 
                limit: Number(limit) 
            });
            res.status(200).json({ success: true, ...result });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getIBStats(req, res) {
        try {
            const result = await ibService.getIBStats(req.params.userId);
            res.status(200).json({ success: true, data: result });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // --- Dynamic Groups ---
    async createDynamicGroup(req, res) {
        try {
            const group = await ibService.createDynamicGroup(req.body);
            res.status(201).json({ success: true, data: group });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getDynamicGroups(req, res) {
        try {
            const groups = await ibService.listDynamicGroups();
            res.status(200).json({ success: true, data: groups });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async updateDynamicGroup(req, res) {
        try {
            const group = await ibService.updateDynamicGroup(req.params.id, req.body);
            res.status(200).json({ success: true, data: group });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async deleteDynamicGroup(req, res) {
        try {
            await ibService.deleteDynamicGroup(req.params.id);
            res.status(200).json({ success: true, message: 'Dynamic group deleted' });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // --- Private Deal Matrix ---
    async createPrivateDeal(req, res) {
        try {
            const deal = await ibService.createPrivateDeal(req.body);
            res.status(201).json({ success: true, data: deal });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getPrivateDeals(req, res) {
        try {
            const deals = await ibService.getPrivateDeals(req.query);
            res.status(200).json({ success: true, data: deals });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async updatePrivateDeal(req, res) {
        try {
            const deal = await ibService.updatePrivateDeal(req.params.id, req.body);
            res.status(200).json({ success: true, data: deal });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async deletePrivateDeal(req, res) {
        try {
            await ibService.deletePrivateDeal(req.params.id);
            res.status(200).json({ success: true, message: 'Private deal deleted' });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // --- Private Assignments ---
    async assignPrivateDeal(req, res) {
        try {
            const assignment = await ibService.assignPrivateDeal(req.body);
            res.status(201).json({ success: true, data: assignment });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getPrivateAssignments(req, res) {
        try {
            const assignments = await ibService.getPrivateAssignments(req.query);
            res.status(200).json({ success: true, data: assignments });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async deletePrivateAssignment(req, res) {
        try {
            await ibService.deletePrivateAssignment(req.params.id);
            res.status(200).json({ success: true, message: 'Private assignment deleted' });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // --- User: IB Dashboard ---
    async getMyIBStats(req, res) {
        try {
            const userId = req.user._id;
            const stats = await ibService.getMyIBDashboardData(userId);
            res.status(200).json({ success: true, data: stats });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getMyCommissions(req, res) {
        try {
            const { page, limit } = req.query;
            const data = await ibService.getMyCommissions(req.user._id, { page, limit });
            res.json(data);
        } catch (error) {
            res.status(500).json({ message: error.message });
        }
    }

    async withdraw(req, res) {
        try {
            const { amount } = req.body;
            const result = await ibService.withdrawToMainWallet(req.user._id, parseFloat(amount));
            res.json({
                success: true,
                message: 'Funds transferred to main wallet successfully',
                data: result
            });
        } catch (error) {
            res.status(400).json({ 
                success: false, 
                message: error.message 
            });
        }
    }

    async getMyReferralInfo(req, res) {
        try {
            const user = await User.findById(req.user._id)
                .select('referralCode isIB ibStatus ibLevel firstName email')
                .lean();

            if (!user) {
                return res.status(404).json({ success: false, message: 'User not found' });
            }

            if (!user.isIB || !user.referralCode) {
                return res.json({
                    success: true,
                    referralCode: null,
                    referralLink: null,
                    isIB: user.isIB || false,
                    ibStatus: user.ibStatus || null,
                    message: 'No referral code assigned yet'
                });
            }

            // Construct the signup URL using request host or a fallback
            const protocol = req.headers['x-forwarded-proto'] || 'http';
            const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:5173';
            // Always point to the frontend signup (port 5173 in dev, same host in prod)
            const frontendHost = host.replace(':5001', ':5173').replace(':3001', ':5173');
            const referralLink = `${protocol}://${frontendHost}/user/signup?ref=${user.referralCode}`;

            // Fetch stats from wallet + downline count
            const [walletDoc, downlineCount] = await Promise.all([
                ibRepository.getWalletByUserId(req.user._id),
                User.countDocuments({ referredBy: user.referralCode })
            ]);

            res.json({
                success: true,
                referralCode: user.referralCode,
                referralLink,
                isIB: user.isIB,
                ibStatus: user.ibStatus,
                ibLevel: user.ibLevel,
                walletBalance: walletDoc?.balance || 0,
                directReferrals: downlineCount
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: error.message
            });
        }
    }

    async getEarningsAnalytics(req, res) {
        try {
            const days = parseInt(req.query.days) || 30;
            const data = await ibService.getEarningsAnalytics(req.user._id, days);
            res.json({ success: true, data });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getReferralAnalytics(req, res) {
        try {
            const days = parseInt(req.query.days) || 30;
            const data = await ibService.getReferralAnalytics(req.user._id, days);
            res.json({ success: true, data });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getPerformanceAnalytics(req, res) {
        try {
            const data = await ibService.getPerformanceAnalytics(req.user._id);
            res.json({ success: true, data });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getHierarchy(req, res) {
        try {
            const parentId = req.query.parentId;
            const data = await ibService.getHierarchyChildren(req.user._id, parentId);
            res.json({ success: true, data });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    async getTransactions(req, res) {
        try {
            const { type, page, limit, startDate, endDate } = req.query;
            const options = { 
                page: parseInt(page) || 1, 
                limit: parseInt(limit) || 10,
                startDate,
                endDate
            };

            let data;
            if (type === 'WITHDRAWAL') {
                data = await ibService.getWithdrawals(req.user._id, options);
            } else {
                // Default to Commission
                data = await ibService.getCommissions(req.user._id, options);
            }

            res.json({
                success: true,
                ...data
            });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }
}

export default new IBController();



