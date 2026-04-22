import axios from 'axios';
import { API_URL as BASE_API_URL } from '../../../config/api';

const API_URL = `${BASE_API_URL}/modular-ib`;

const getAuthHeaders = () => {
    const adminToken = localStorage.getItem('adminToken');
    const userToken = localStorage.getItem('token');
    const isAdminPath = window.location.pathname.includes('/admin');
    
    // If we're on an admin path, MUST use adminToken.
    // If we're on a user path, use userToken if available (even if adminToken exists).
    // This prevents "Invalid token" when an admin is testing user flows.
    let token;
    if (isAdminPath) {
        token = adminToken || userToken;
    } else {
        token = userToken || adminToken;
    }

    return {
        Authorization: `Bearer ${token}`
    };
};

export const ibApi = {
    // Admin: Plans
    getAdminPlans: async () => {
        const response = await axios.get(`${API_URL}/admin/plans`, { headers: getAuthHeaders() });
        return response.data;
    },
    createPlan: async (planData) => {
        const response = await axios.post(`${API_URL}/admin/plans`, planData, { headers: getAuthHeaders() });
        return response.data;
    },
    updatePlan: async (id, planData) => {
        const response = await axios.put(`${API_URL}/admin/plans/${id}`, planData, { headers: getAuthHeaders() });
        return response.data;
    },
    deletePlan: async (id) => {
        const response = await axios.delete(`${API_URL}/admin/plans/${id}`, { headers: getAuthHeaders() });
        return response.data;
    },

    // Admin: Requests
    getAdminRequests: async (params = {}) => {
        const response = await axios.get(`${API_URL}/admin/requests`, { 
            headers: getAuthHeaders(),
            params 
        });
        return response.data;
    },
    approveRequest: async (requestId, selectedPlanId) => {
        const response = await axios.post(`${API_URL}/admin/approve`, { requestId, selectedPlanId }, { headers: getAuthHeaders() });
        return response.data;
    },
    rejectRequest: async (requestId) => {
        const response = await axios.post(`${API_URL}/admin/reject`, { requestId }, { headers: getAuthHeaders() });
        return response.data;
    },

    // User: Apply
    applyForIB: async () => {
        const response = await axios.post(`${API_URL}/apply`, {}, { headers: getAuthHeaders() });
        return response.data;
    },

    // Admin: Client Management
    getClients: async (params = {}) => {
        const response = await axios.get(`${API_URL}/admin/clients`, { 
            headers: getAuthHeaders(),
            params 
        });
        return response.data;
    },
    reassignIB: async (payload) => {
        const response = await axios.post(`${API_URL}/admin/reassign`, payload, { headers: getAuthHeaders() });
        return response.data;
    },
    updateIBPlan: async (payload) => {
        const response = await axios.put(`${API_URL}/admin/update-plan`, payload, { headers: getAuthHeaders() });
        return response.data;
    },
    toggleIBStatus: async (payload) => {
        const response = await axios.put(`${API_URL}/admin/status`, payload, { headers: getAuthHeaders() });
        return response.data;
    },
    getDownline: async (userId, params = {}) => {
        const response = await axios.get(`${API_URL}/admin/downline/${userId}`, { 
            headers: getAuthHeaders(),
            params
        });
        return response.data;
    },
    getIBStats: async (userId) => {
        const response = await axios.get(`${API_URL}/admin/stats/${userId}`, { headers: getAuthHeaders() });
        return response.data;
    },
    // --- Dynamic Groups ---
    getDynamicGroups: async () => {
        const response = await axios.get(`${API_URL}/admin/dynamic-groups`, { headers: getAuthHeaders() });
        return response.data;
    },
    createDynamicGroup: async (payload) => {
        const response = await axios.post(`${API_URL}/admin/dynamic-groups`, payload, { headers: getAuthHeaders() });
        return response.data;
    },
    updateDynamicGroup: async ({ id, ...payload }) => {
        const response = await axios.put(`${API_URL}/admin/dynamic-groups/${id}`, payload, { headers: getAuthHeaders() });
        return response.data;
    },
    deleteDynamicGroup: async (id) => {
        const response = await axios.delete(`${API_URL}/admin/dynamic-groups/${id}`, { headers: getAuthHeaders() });
        return response.data;
    },

    // --- Private Deals ---
    getPrivateDeals: async () => {
        const response = await axios.get(`${API_URL}/admin/private-deals`, { headers: getAuthHeaders() });
        return response.data;
    },
    createPrivateDeal: async (payload) => {
        const response = await axios.post(`${API_URL}/admin/private-deals`, payload, { headers: getAuthHeaders() });
        return response.data;
    },
    updatePrivateDeal: async ({ id, ...payload }) => {
        const response = await axios.put(`${API_URL}/admin/private-deals/${id}`, payload, { headers: getAuthHeaders() });
        return response.data;
    },
    deletePrivateDeal: async (id) => {
        const response = await axios.delete(`${API_URL}/admin/private-deals/${id}`, { headers: getAuthHeaders() });
        return response.data;
    },

    // --- Private Assignments ---
    getPrivateAssignments: async () => {
        const response = await axios.get(`${API_URL}/admin/private-assignments`, { headers: getAuthHeaders() });
        return response.data;
    },
    assignPrivateDeal: async (payload) => {
        const response = await axios.post(`${API_URL}/admin/private-assign`, payload, { headers: getAuthHeaders() });
        return response.data;
    },
    deletePrivateAssignment: async (id) => {
        const response = await axios.delete(`${API_URL}/admin/private-assign/${id}`, { headers: getAuthHeaders() });
        return response.data;
    },

    // --- User Portfolio ---
    getMyStats: async () => {
        const response = await axios.get(`${API_URL}/stats`, { headers: getAuthHeaders() });
        return response.data;
    },
    getMyCommissions: async (params = {}) => {
        const response = await axios.get(`${API_URL}/commissions`, { 
            headers: getAuthHeaders(),
            params 
        });
        return response.data;
    },
    async getMyReferralInfo() {
        const response = await axios.get(`${API_URL}/referral`, { headers: getAuthHeaders() });
        return response.data;
    },
    getMyDownline: async (params = {}) => {
        const response = await axios.get(`${API_URL}/downline`, { 
            headers: getAuthHeaders(),
            params
        });
        return response.data;
    },

    async getEarningsAnalytics(params) {
        const response = await axios.get(`${API_URL}/analytics/earnings`, { headers: getAuthHeaders(), params });
        return response.data;
    },

    async getReferralAnalytics(params) {
        const response = await axios.get(`${API_URL}/analytics/referrals`, { headers: getAuthHeaders(), params });
        return response.data;
    },

    async getPerformanceAnalytics() {
        const response = await axios.get(`${API_URL}/analytics/performance`, { headers: getAuthHeaders() });
        return response.data;
    },

    async getHierarchy(parentId) {
        const response = await axios.get(`${API_URL}/hierarchy`, { 
            headers: getAuthHeaders(),
            params: { parentId }
        });
        return response.data;
    },

    async getTransactions(params) {
        const response = await axios.get(`${API_URL}/transactions`, { 
            headers: getAuthHeaders(),
            params 
        });
        return response.data;
    },

    withdraw: async (amount) => {
        const response = await axios.post(`${API_URL}/withdraw`, { amount }, { headers: getAuthHeaders() });
        return response.data;
    },

    updateProfile: async (data) => {
        const response = await axios.put(`/api/auth/update-profile`, data, { headers: getAuthHeaders() });
        return response.data;
    },

    changePassword: async (data) => {
        const response = await axios.post(`/api/auth/change-password`, data, { headers: getAuthHeaders() });
        return response.data;
    }
};



