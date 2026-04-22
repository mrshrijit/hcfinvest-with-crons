import React, { useState } from 'react';
import { useIBClients, useIBPlans, useUpdateIBUserPlan, useToggleIBStatus, useReassignIB } from '../hooks/useIB';
import { IBTable, IBButton, IBBadge, IBModal } from '../components/IBComponents';
import { IBStatsCards, DownlineTable } from '../components/IBAnalytics';
import AdminLayout from '../../../components/AdminLayout';
import { toast } from 'react-toastify';

const IBClientsPage = () => {
    // State
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [planFilter, setPlanFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
    const [isReassignModalOpen, setIsReassignModalOpen] = useState(false);
    const [isDownlineModalOpen, setIsDownlineModalOpen] = useState(false);
    const [selectedUser, setSelectedUser] = useState(null);
    const [newPlanId, setNewPlanId] = useState('');
    const [newParentId, setNewParentId] = useState('');

    // Queries
    const { data: clientData, isLoading } = useIBClients({ page, limit: 10, search, planId: planFilter, status: statusFilter });
    const { data: plans } = useIBPlans();
    
    // Parent search for reassignment
    const { data: potentialParents } = useIBClients({ limit: 100 }); 

    // Mutations
    const updatePlanMutation = useUpdateIBUserPlan();
    const toggleStatusMutation = useToggleIBStatus();
    const reassignMutation = useReassignIB();

    // Handlers
    const handleUpdatePlan = async () => {
        if (!newPlanId) return;
        try {
            await updatePlanMutation.mutateAsync({ userId: selectedUser._id, planId: newPlanId });
            toast.success('Plan updated successfully');
            setIsPlanModalOpen(false);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Update failed');
        }
    };

    const handleToggleStatus = async (user) => {
        const newStatus = user.ibStatus === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
        if (!window.confirm(`Are you sure you want to ${newStatus.toLowerCase()} this IB account?`)) return;
        try {
            await toggleStatusMutation.mutateAsync({ userId: user._id, status: newStatus });
            toast.success(`User set to ${newStatus}`);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Update failed');
        }
    };

    const handleReassign = async () => {
        if (!newParentId) return;
        try {
            await reassignMutation.mutateAsync({ userId: selectedUser._id, newParentId });
            toast.success('IB Hierarchy reassigned successfully');
            setIsReassignModalOpen(false);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Reassignment failed');
        }
    };

    const renderRow = (user) => (
        <tr key={user._id} className="hover:bg-gray-50 transition-colors">
            <td className="px-6 py-4 whitespace-nowrap">
                <div className="text-sm font-medium text-gray-900">{user.firstName}</div>
                <div className="text-xs text-gray-400">{user.email}</div>
            </td>
            <td className="px-6 py-4 whitespace-nowrap">
                <IBBadge variant="blue">{user.referralCode || 'N/A'}</IBBadge>
            </td>
            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                Level {user.ibLevel}
            </td>
            <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-blue-600">
                {user.totalReferrals}
            </td>
            <td className="px-6 py-4 whitespace-nowrap">
                <IBBadge variant="gray">{user.ibPlanId?.name || 'N/A'}</IBBadge>
            </td>
            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {user.stats?.totalVolume?.toFixed(2) || '0.00'} Lots
            </td>
            <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-green-600">
                ${user.stats?.totalCommission?.toFixed(2) || '0.00'}
            </td>
            <td className="px-6 py-4 whitespace-nowrap">
                <IBBadge variant={user.ibStatus === 'ACTIVE' ? 'green' : 'red'}>
                    {user.ibStatus}
                </IBBadge>
            </td>
            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                <button 
                    onClick={() => { setSelectedUser(user); setIsDownlineModalOpen(true); }}
                    className="text-blue-600 hover:text-blue-900"
                >
                    View Analytics
                </button>
                <div className="inline-block relative group">
                    <button className="text-gray-400 hover:text-gray-600">
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" /></svg>
                    </button>
                    <div className="hidden group-hover:block absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded-md shadow-lg z-10">
                        <button 
                            className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                            onClick={() => { setSelectedUser(user); setNewPlanId(user.ibPlanId?._id || ''); setIsPlanModalOpen(true); }}
                        >
                            Change Plan
                        </button>
                        <button 
                            className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                            onClick={() => { setSelectedUser(user); setIsReassignModalOpen(true); }}
                        >
                            Reassign Parent
                        </button>
                        <button 
                            className={`block px-4 py-2 text-sm w-full text-left hover:bg-gray-100 ${user.ibStatus === 'ACTIVE' ? 'text-red-600' : 'text-green-600'}`}
                            onClick={() => handleToggleStatus(user)}
                        >
                            {user.ibStatus === 'ACTIVE' ? 'Disable IB' : 'Enable IB'}
                        </button>
                    </div>
                </div>
            </td>
        </tr>
    );

    return (
        <AdminLayout>
            <div className="p-6 space-y-6">
                <div className="flex justify-between items-center">
                    <h1 className="text-2xl font-bold text-gray-800 font-display">IB Client Management</h1>
                    <div className="flex space-x-4">
                        <input 
                            type="text" 
                            placeholder="Search Name/Email..." 
                            className="border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white/50 backdrop-blur-sm"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        <select 
                            className="border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white/50 backdrop-blur-sm"
                            value={planFilter}
                            onChange={(e) => setPlanFilter(e.target.value)}
                        >
                            <option value="">All Plans</option>
                            {plans?.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                        </select>
                    </div>
                </div>

                <div className="bg-white/40 backdrop-blur-md rounded-3xl border border-white/20 shadow-xl overflow-hidden">
                    <IBTable 
                        headers={['Client', 'Referral Code', 'Level', 'Referrals', 'Plan', 'Lots', 'Commission', 'Status', 'Actions']}
                        data={clientData?.clients}
                        renderRow={renderRow}
                        isLoading={isLoading}
                    />
                </div>

                {/* Pagination UI */}
                {clientData?.pagination && (
                    <div className="flex justify-between items-center bg-white/50 backdrop-blur-sm px-6 py-4 border border-gray-100 rounded-2xl shadow-sm">
                        <div className="text-sm text-gray-500">
                            Showing page <span className="font-bold text-gray-900">{page}</span> of <span className="font-bold text-gray-900">{clientData.pagination.pages}</span>
                        </div>
                        <div className="flex space-x-3">
                            <IBButton 
                                variant="outline" 
                                size="sm" 
                                disabled={page === 1}
                                onClick={() => setPage(p => p - 1)}
                                className="rounded-xl px-5"
                            >
                                Previous
                            </IBButton>
                            <IBButton 
                                variant="primary" 
                                size="sm" 
                                disabled={page === clientData.pagination.pages}
                                onClick={() => setPage(p => p + 1)}
                                className="rounded-xl px-5"
                            >
                                Next
                            </IBButton>
                        </div>
                    </div>
                )}

                {/* Modals */}
                <IBModal 
                    isOpen={isPlanModalOpen} 
                    onClose={() => setIsPlanModalOpen(false)} 
                    title={`Change Plan: ${selectedUser?.firstName}`}
                    footer={(
                        <>
                            <IBButton variant="secondary" onClick={() => setIsPlanModalOpen(false)} className="rounded-xl">Cancel</IBButton>
                            <IBButton variant="primary" onClick={handleUpdatePlan} isLoading={updatePlanMutation.isPending} className="rounded-xl">Save Changes</IBButton>
                        </>
                    )}
                >
                    <div className="space-y-4 pt-2">
                        <label className="block text-sm font-semibold text-gray-700">Select New Plan</label>
                        <select 
                            className="w-full border border-gray-200 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                            value={newPlanId}
                            onChange={(e) => setNewPlanId(e.target.value)}
                        >
                            <option value="">Select a plan...</option>
                            {plans?.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                        </select>
                    </div>
                </IBModal>

                <IBModal 
                    isOpen={isReassignModalOpen} 
                    onClose={() => setIsReassignModalOpen(false)} 
                    title={`Reassign Parent: ${selectedUser?.firstName}`}
                    footer={(
                        <>
                            <IBButton variant="secondary" onClick={() => setIsReassignModalOpen(false)} className="rounded-xl">Cancel</IBButton>
                            <IBButton variant="primary" onClick={handleReassign} isLoading={reassignMutation.isPending} className="rounded-xl">Confirm Reassign</IBButton>
                        </>
                    )}
                >
                    <div className="space-y-4 pt-2">
                        <div className="bg-amber-50 border border-amber-100 p-4 rounded-2xl flex items-start gap-3">
                            <span className="text-amber-600 text-xl">âš ï¸ </span>
                            <p className="text-xs text-amber-800 leading-relaxed">
                                <span className="font-bold">CRITICAL ACTION:</span> This will move this IB and <span className="font-bold">EVERYONE</span> in their downline to the new parent. This cannot be undone easily.
                            </p>
                        </div>
                        <label className="block text-sm font-semibold text-gray-700">Select New Parent IB</label>
                        <select 
                            className="w-full border border-gray-200 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                            value={newParentId}
                            onChange={(e) => setNewParentId(e.target.value)}
                        >
                            <option value="">Select parent...</option>
                            {potentialParents?.clients?.filter(p => p._id !== selectedUser?._id).map(p => (
                                <option key={p._id} value={p._id}>{p.firstName} ({p.email})</option>
                            ))}
                        </select>
                    </div>
                </IBModal>

                <IBModal 
                    isOpen={isDownlineModalOpen} 
                    onClose={() => setIsDownlineModalOpen(false)} 
                    title={`Partner Analytics: ${selectedUser?.firstName}`}
                    width="max-w-4xl"
                >
                    {selectedUser && (
                        <div className="space-y-8 py-2">
                            <IBStatsCards userId={selectedUser._id} />
                            <div className="h-px bg-gray-100" />
                            <DownlineTable userId={selectedUser._id} />
                        </div>
                    )}
                </IBModal>
            </div>
        </AdminLayout>
    );
};

export default IBClientsPage;
