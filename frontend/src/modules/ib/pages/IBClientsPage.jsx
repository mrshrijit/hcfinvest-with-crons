import React, { useState } from 'react';
import { useIBClients, useIBPlans, useUpdateIBUserPlan, useToggleIBStatus, useReassignIB } from '../hooks/useIB';
import { IBTable, IBButton, IBBadge, IBModal } from '../components/IBComponents';
import { IBStatsCards, DownlineTable } from '../components/IBAnalytics';
import AdminLayout from '../../../components/AdminLayout';
import { toast } from 'react-toastify';
import { Edit, Layout, Search, Filter } from 'lucide-react';

const IBClientsPage = () => {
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

    const { data: clientData, isLoading } = useIBClients({ page, limit: 10, search, planId: planFilter, status: statusFilter });
    const { data: plans } = useIBPlans();
    const { data: potentialParents } = useIBClients({ limit: 100 }); 

    const updatePlanMutation = useUpdateIBUserPlan();
    const toggleStatusMutation = useToggleIBStatus();
    const reassignMutation = useReassignIB();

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

    const renderRow = (client) => (
        <tr key={client._id} className="hover:bg-slate-50/50 transition-colors group border-b border-slate-50 last:border-0">
            <td className="px-6 py-4">
                <div className="flex flex-col">
                    <span className="text-sm font-bold text-slate-900 tracking-tight">{client.firstName} {client.lastName}</span>
                    <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">{client.email}</span>
                </div>
            </td>
            <td className="px-6 py-4 hidden lg:table-cell">
                <div className="text-xs font-mono text-slate-600 bg-slate-50 px-2 py-1 rounded border border-slate-100 inline-block">{client.referralCode || '-'}</div>
            </td>
            <td className="px-6 py-4 hidden sm:table-cell">
                <IBBadge variant="blue">L{client.ibLevel || 1}</IBBadge>
            </td>
            <td className="px-6 py-4 hidden sm:table-cell text-center font-bold text-slate-700 text-xs">
                {client.referralCount || 0}
            </td>
            <td className="px-6 py-4 hidden md:table-cell">
                <div className="text-xs font-bold text-slate-700">{client.ibPlanId?.name || 'Default Plan'}</div>
                <div className="text-[9px] text-slate-400 uppercase tracking-widest">{client.ibPlanId?.type || 'Traditional'}</div>
            </td>
            <td className="px-6 py-4 hidden lg:table-cell font-mono text-xs font-bold text-slate-600">
                {client.totalLotsTraded?.toFixed(2) || '0.00'}
            </td>
            <td className="px-6 py-4 hidden xl:table-cell font-mono text-xs font-bold text-blue-600">
                ${client.totalCommissionEarned?.toFixed(2) || '0.00'}
            </td>
            <td className="px-6 py-4">
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                    client.ibStatus === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                }`}>
                    {client.ibStatus}
                </span>
            </td>
            <td className="px-6 py-4 text-right">
                <div className="flex justify-end gap-1.5 opacity-0 group-hover:opacity-100 transition-all duration-200">
                    <button 
                        onClick={() => { setSelectedUser(client); setNewPlanId(client.ibPlanId?._id || ''); setIsPlanModalOpen(true); }} 
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all" 
                        title="Change Plan"
                    >
                        <Edit size={16} />
                    </button>
                    <button 
                        onClick={() => { setSelectedUser(client); setIsDownlineModalOpen(true); }} 
                        className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-all" 
                        title="View Analytics"
                    >
                        <Layout size={16} />
                    </button>
                    <button 
                        onClick={() => handleToggleStatus(client)} 
                        className={`p-2 rounded-lg transition-all ${client.ibStatus === 'ACTIVE' ? 'text-slate-400 hover:text-red-600 hover:bg-red-50' : 'text-slate-400 hover:text-green-600 hover:bg-green-50'}`}
                        title={client.ibStatus === 'ACTIVE' ? 'Disable IB' : 'Enable IB'}
                    >
                        {client.ibStatus === 'ACTIVE' ? <div className="w-4 h-4 bg-red-600 rounded-full" /> : <div className="w-4 h-4 bg-green-600 rounded-full" />}
                    </button>
                </div>
            </td>
        </tr>
    );

    const tableHeaders = [
        { label: 'Client Info', className: '' },
        { label: 'Ref Code', className: 'hidden lg:table-cell' },
        { label: 'Tier', className: 'hidden sm:table-cell' },
        { label: 'Downline', className: 'hidden sm:table-cell text-center' },
        { label: 'Assigned Plan', className: 'hidden md:table-cell' },
        { label: 'Volume', className: 'hidden lg:table-cell' },
        { label: 'Earnings', className: 'hidden xl:table-cell' },
        { label: 'Status', className: '' },
        { label: 'Actions', className: 'text-right' }
    ];

    return (
        <AdminLayout title="IB Partners" subtitle="Manage Introducing Broker network and commissioning">
            <div className="p-6 lg:p-8 space-y-8">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Partner Directory</h1>
                        <p className="text-slate-500 text-sm font-medium mt-1">Total Network Strength: <span className="text-blue-600">{clientData?.pagination?.total || 0}</span></p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="relative group">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                            <input 
                                type="text" 
                                placeholder="Search by name or email..." 
                                className="w-full sm:w-72 border border-slate-200 rounded-lg pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all bg-white font-medium"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        <select 
                            className="border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all bg-white font-bold text-slate-600"
                            value={planFilter}
                            onChange={(e) => setPlanFilter(e.target.value)}
                        >
                            <option value="">All Plans</option>
                            {plans?.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                        </select>
                    </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <IBTable 
                        headers={tableHeaders}
                        data={clientData?.clients}
                        renderRow={renderRow}
                        isLoading={isLoading}
                    />
                </div>

                {clientData?.pagination && (
                    <div className="flex justify-between items-center bg-white px-6 py-4 border border-slate-200 rounded-xl shadow-sm">
                        <div className="text-sm text-slate-500 font-medium tracking-wide">
                            Page <span className="text-slate-900 font-bold">{page}</span> of <span className="text-slate-900 font-bold">{clientData.pagination.pages}</span>
                        </div>
                        <div className="flex gap-2">
                            <IBButton 
                                variant="outline" 
                                size="sm" 
                                disabled={page === 1}
                                onClick={() => setPage(p => p - 1)}
                                className="px-5 border-slate-200 text-slate-600 hover:bg-slate-50 font-bold"
                            >
                                Previous
                            </IBButton>
                            <IBButton 
                                variant="primary" 
                                size="sm" 
                                disabled={page === clientData.pagination.pages}
                                onClick={() => setPage(p => p + 1)}
                                className="px-5 bg-blue-600 hover:bg-blue-700 font-bold"
                            >
                                Next
                            </IBButton>
                        </div>
                    </div>
                )}

                {/* Modals - Simplified SaaS Style */}
                <IBModal 
                    isOpen={isPlanModalOpen} 
                    onClose={() => setIsPlanModalOpen(false)} 
                    title="Update Assignment"
                    footer={(
                        <div className="flex gap-3 w-full">
                            <IBButton variant="secondary" onClick={() => setIsPlanModalOpen(false)} className="flex-1 font-bold">Cancel</IBButton>
                            <IBButton variant="primary" onClick={handleUpdatePlan} isLoading={updatePlanMutation.isPending} className="flex-1 font-bold">Save Plan</IBButton>
                        </div>
                    )}
                >
                    <div className="space-y-4">
                        <div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Partner</span>
                            <div className="text-slate-900 font-bold">{selectedUser?.firstName} {selectedUser?.lastName}</div>
                        </div>
                        <div>
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Commission Plan</label>
                            <select 
                                className="w-full border border-slate-200 rounded-lg p-3 text-sm font-bold focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all"
                                value={newPlanId}
                                onChange={(e) => setNewPlanId(e.target.value)}
                            >
                                <option value="">Select a plan...</option>
                                {plans?.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                            </select>
                        </div>
                    </div>
                </IBModal>

                <IBModal 
                    isOpen={isReassignModalOpen} 
                    onClose={() => setIsReassignModalOpen(false)} 
                    title="Hierarchy Reassignment"
                    footer={(
                        <div className="flex gap-3 w-full">
                            <IBButton variant="secondary" onClick={() => setIsReassignModalOpen(false)} className="flex-1 font-bold">Cancel</IBButton>
                            <IBButton variant="danger" onClick={handleReassign} isLoading={reassignMutation.isPending} className="flex-1 font-bold">Confirm Move</IBButton>
                        </div>
                    )}
                >
                    <div className="space-y-4">
                        <div className="bg-red-50 border border-red-100 p-4 rounded-lg">
                            <p className="text-xs text-red-800 leading-relaxed font-medium">
                                <span className="font-bold">CAUTION:</span> Moving this partner will also relocate their entire network under the new parent. 
                            </p>
                        </div>
                        <div>
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">New Parent Partner</label>
                            <select 
                                className="w-full border border-slate-200 rounded-lg p-3 text-sm font-bold focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all text-slate-900"
                                value={newParentId}
                                onChange={(e) => setNewParentId(e.target.value)}
                            >
                                <option value="">Select parent...</option>
                                {potentialParents?.clients?.filter(p => p._id !== selectedUser?._id).map(p => (
                                    <option key={p._id} value={p._id}>{p.firstName} {p.lastName} ({p.email})</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </IBModal>

                <IBModal 
                    isOpen={isDownlineModalOpen} 
                    onClose={() => setIsDownlineModalOpen(false)} 
                    title="Performance Analytics"
                    width="max-w-5xl"
                >
                    {selectedUser && (
                        <div className="space-y-8 py-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-xl font-bold text-slate-900">{selectedUser.firstName} {selectedUser.lastName}</h3>
                                    <p className="text-xs text-slate-500 font-medium">Partner ID: {selectedUser._id}</p>
                                </div>
                                <div className="text-right">
                                    <IBBadge variant="blue">Level {selectedUser.ibLevel}</IBBadge>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <IBStatsCards userId={selectedUser._id} />
                            </div>
                            <div className="pt-6 border-t border-slate-100">
                                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-[0.2em] mb-4">Downline Network</h4>
                                <DownlineTable userId={selectedUser._id} />
                            </div>
                        </div>
                    )}
                </IBModal>
            </div>
        </AdminLayout>
    );
};

export default IBClientsPage;
