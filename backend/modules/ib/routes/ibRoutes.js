import express from 'express';
import ibController from '../controllers/ibController.js';
import { authMiddleware, adminMiddleware } from '../../../middleware/auth.js';

const router = express.Router();

// --- IB Plan APIs (ADMIN) ---
router.post('/admin/plans', adminMiddleware, ibController.createPlan);
router.get('/admin/plans', adminMiddleware, ibController.getPlans);
router.put('/admin/plans/:id', adminMiddleware, ibController.updatePlan);
router.delete('/admin/plans/:id', adminMiddleware, ibController.deletePlan);

// --- IB Request APIs ---
router.post('/apply', authMiddleware, ibController.applyForIB);
router.get('/admin/requests', adminMiddleware, ibController.getRequests);
router.post('/admin/approve', adminMiddleware, ibController.approveRequest);
router.post('/admin/reject', adminMiddleware, ibController.rejectRequest);

// --- IB Client Management APIs (ADMIN) ---
router.get('/admin/clients', adminMiddleware, ibController.getClientList);
router.post('/admin/reassign', adminMiddleware, ibController.reassignIB);
router.put('/admin/update-plan', adminMiddleware, ibController.updateUserPlan);
router.put('/admin/status', adminMiddleware, ibController.toggleStatus);
router.get('/admin/downline/:userId', adminMiddleware, ibController.getDownline);
router.get('/admin/stats/:userId', adminMiddleware, ibController.getIBStats);

// --- Dynamic Groups ---
router.post('/admin/dynamic-groups', adminMiddleware, ibController.createDynamicGroup);
router.get('/admin/dynamic-groups', adminMiddleware, ibController.getDynamicGroups);
router.put('/admin/dynamic-groups/:id', adminMiddleware, ibController.updateDynamicGroup);
// --- Private Deal Matrix ---
router.post('/admin/private-deals', adminMiddleware, ibController.createPrivateDeal);
router.get('/admin/private-deals', adminMiddleware, ibController.getPrivateDeals);
router.put('/admin/private-deals/:id', adminMiddleware, ibController.updatePrivateDeal);
router.delete('/admin/private-deals/:id', adminMiddleware, ibController.deletePrivateDeal);

// --- Private Assignments ---
router.post('/admin/private-assign', adminMiddleware, ibController.assignPrivateDeal);
router.get('/admin/private-assignments', adminMiddleware, ibController.getPrivateAssignments);
router.delete('/admin/private-assign/:id', adminMiddleware, ibController.deletePrivateAssignment);

// --- User Portfolio ---
router.get('/stats', authMiddleware, ibController.getMyIBStats);
router.get('/commissions', authMiddleware, ibController.getMyCommissions);
router.get('/referral', authMiddleware, ibController.getMyReferralInfo);
router.get('/analytics/earnings', authMiddleware, ibController.getEarningsAnalytics);
router.get('/analytics/referrals', authMiddleware, ibController.getReferralAnalytics);
router.get('/analytics/performance', authMiddleware, ibController.getPerformanceAnalytics);
router.get('/hierarchy', authMiddleware, ibController.getHierarchy);
router.get('/downline', authMiddleware, ibController.getMyDownline);
router.get('/transactions', authMiddleware, ibController.getTransactions);

router.post('/withdraw', authMiddleware, ibController.withdraw);



export default router;





