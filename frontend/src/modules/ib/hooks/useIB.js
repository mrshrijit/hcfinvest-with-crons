import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ibApi } from '../api/ibApi';

export const useIBPlans = () => {
    return useQuery({
        queryKey: ['ib-plans'],
        queryFn: ibApi.getAdminPlans,
        select: (data) => data.data
    });
};

export const useIBRequests = (filters = {}) => {
    return useQuery({
        queryKey: ['ib-requests', filters],
        queryFn: () => ibApi.getAdminRequests(filters),
        select: (data) => data.data
    });
};

export const useCreateIBPlan = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ibApi.createPlan,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-plans'] });
        }
    });
};

export const useUpdateIBPlan = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, data }) => ibApi.updatePlan(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-plans'] });
        }
    });
};

export const useDeleteIBPlan = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ibApi.deletePlan,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-plans'] });
        }
    });
};

export const useApproveIBRequest = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ requestId, selectedPlanId }) => ibApi.approveRequest(requestId, selectedPlanId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-requests'] });
        }
    });
};

export const useRejectIBRequest = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ibApi.rejectRequest,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-requests'] });
        }
    });
};

export const useApplyIB = () => {
    return useMutation({
        mutationFn: ibApi.applyForIB
    });
};

// --- Phase 1 Step 2: Client Management ---
export const useIBClients = (filters = {}) => {
    return useQuery({
        queryKey: ['ib-clients', filters],
        queryFn: () => ibApi.getClients(filters),
        // Keep previous data for smoother pagination transitions
        placeholderData: (previousData) => previousData,
        refetchInterval: 30000, // Poll every 30 seconds for real-time updates
    });
};

export const useReassignIB = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ibApi.reassignIB,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-clients'] });
        }
    });
};

export const useUpdateIBUserPlan = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ibApi.updateIBPlan,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-clients'] });
        }
    });
};

export const useToggleIBStatus = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ibApi.toggleIBStatus,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-clients'] });
        }
    });
};

export const useIBDownline = (userId, filters = {}) => {
    return useQuery({
        queryKey: ['ib-downline', userId, filters],
        queryFn: () => ibApi.getDownline(userId, filters),
        enabled: !!userId,
        // Match response format from service
        placeholderData: (previousData) => previousData,
        refetchInterval: 30000,
    });
};

export const useIBStats = (userId) => {
    return useQuery({
        queryKey: ['ib-stats', userId],
        queryFn: () => ibApi.getIBStats(userId),
        enabled: !!userId,
        select: (data) => data.data,
        refetchInterval: 30000,
    });
};

// --- Phase 2 Step 1: Dynamic Groups ---
export const useDynamicGroups = () => {
    return useQuery({
        queryKey: ['ib-dynamic-groups'],
        queryFn: ibApi.getDynamicGroups,
        select: (data) => data.data
    });
};

export const useCreateDynamicGroup = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ibApi.createDynamicGroup,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-dynamic-groups'] });
        }
    });
};

export const useUpdateDynamicGroup = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ibApi.updateDynamicGroup,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-dynamic-groups'] });
        }
    });
};

export const useDeleteDynamicGroup = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ibApi.deleteDynamicGroup,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-dynamic-groups'] });
        }
    });
};

// --- Phase 2 Step 3: Private Deals ---
export const usePrivateDeals = () => {
    return useQuery({
        queryKey: ['ib-private-deals'],
        queryFn: ibApi.getPrivateDeals,
        select: (data) => data.data
    });
};

export const useCreatePrivateDeal = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ibApi.createPrivateDeal,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-private-deals'] });
        }
    });
};

export const useUpdatePrivateDeal = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ibApi.updatePrivateDeal,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-private-deals'] });
        }
    });
};

export const useDeletePrivateDeal = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ibApi.deletePrivateDeal,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-private-deals'] });
        }
    });
};

// --- Private Assignments ---
export const usePrivateAssignments = () => {
    return useQuery({
        queryKey: ['ib-private-assignments'],
        queryFn: ibApi.getPrivateAssignments,
        select: (data) => data.data
    });
};

export const useAssignPrivateDeal = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ibApi.assignPrivateDeal,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-private-assignments'] });
            queryClient.invalidateQueries({ queryKey: ['ib-clients'] });
        }
    });
};

export const useDeletePrivateAssignment = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ibApi.deletePrivateAssignment,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['ib-private-assignments'] });
            queryClient.invalidateQueries({ queryKey: ['ib-clients'] });
        }
    });
};




