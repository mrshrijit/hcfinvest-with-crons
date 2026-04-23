import React, { useState } from 'react';
import { UserPlus, Star, Trash2, Search, ArrowRight, UserCheck, LayoutPanelLeft, ShieldAlert } from 'lucide-react';
import { usePrivateDeals, usePrivateAssignments, useAssignPrivateDeal, useDeletePrivateAssignment, useIBClients } from '../hooks/useIB';
import AdminLayout from '../../../components/AdminLayout';
import { toast } from 'react-toastify';

const PrivateAssignmentsPage = () => {
    // Queries
    const { data: deals } = usePrivateDeals();
    const { data: assignments, isLoading: loadingAssignments } = usePrivateAssignments();
    const { data: ibUsers, isLoading: loadingUsers } = useIBClients({ limit: 100 });

    // Mutations
    const assignMutation = useAssignPrivateDeal();
    const deleteMutation = useDeletePrivateAssignment();

    // State
    const [selectedUserId, setSelectedUserId] = useState('');
    const [selectedDealId, setSelectedDealId] = useState('');
    const [searchTerm, setSearchTerm] = useState('');

    const handleAssign = async (e) => {
        e.preventDefault();
        try {
            await assignMutation.mutateAsync({ ibUserId: selectedUserId, dealId: selectedDealId });
            setSelectedUserId('');
            setSelectedDealId('');
            toast.success('VIP Deal assigned successfully! ✅');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Assignment failed ❌');
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm('Remove this VIP deal from the IB? They will revert to standard plan rules.')) {
            await deleteMutation.mutateAsync(id);
        }
    };

    const filteredAssignments = assignments?.filter(a => 
        a.ibUserId?.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.ibUserId?.email?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <AdminLayout 
            title="VIP Deal Assignments" 
            subtitle="Link specific IB partners to high-priority commission matrices"
        >
            <div className="space-y-8">
                {/* Header Area */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center gap-5">
                        <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-3xl flex items-center justify-center shadow-2xl shadow-indigo-200">
                            <UserCheck className="text-white" size={32} />
                        </div>
                        <div>
                            <h1 className="text-3xl font-black text-slate-900 tracking-tight">VIP Deal Assignments</h1>
                            <p className="text-slate-500 font-medium">Link specific IB partners to high-priority commission matrices</p>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Left: Assignment Manager */}
                    <div className="lg:col-span-4 space-y-6">
                        <div className="bg-white rounded-[2rem] border border-slate-200 p-8 shadow-sm space-y-6">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                                    <UserPlus size={20} />
                                </div>
                                <h2 className="text-lg font-bold text-slate-800">New Assignment</h2>
                            </div>

                            <form onSubmit={handleAssign} className="space-y-6">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Select IB Partner</label>
                                    <select 
                                        value={selectedUserId}
                                        onChange={(e) => setSelectedUserId(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 text-sm font-semibold focus:ring-4 focus:ring-indigo-50 outline-none"
                                        required
                                    >
                                        <option value="">Choose an IB User...</option>
                                        {ibUsers?.clients?.map(user => (
                                            <option key={user._id} value={user._id}>
                                                {user.firstName} ({user.email})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Select VIP Deal Template</label>
                                    <select 
                                        value={selectedDealId}
                                        onChange={(e) => setSelectedDealId(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 text-sm font-semibold focus:ring-4 focus:ring-amber-50 outline-none"
                                        required
                                    >
                                        <option value="">Choose VIP Deal...</option>
                                        {deals?.filter(d => d.status === 'ACTIVE').map(deal => (
                                            <option key={deal._id} value={deal._id}>
                                                {deal.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <button 
                                    type="submit"
                                    disabled={assignMutation.isPending}
                                    className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold hover:bg-indigo-600 shadow-xl shadow-slate-200 transition-all flex items-center justify-center gap-2 group"
                                >
                                    {assignMutation.isPending ? (
                                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                        <>
                                            Link IB to VIP Deal
                                            <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                                        </>
                                    )}
                                </button>
                            </form>
                        </div>

                        <div className="bg-amber-50 rounded-[2rem] border border-amber-100 p-8 space-y-4">
                            <div className="flex items-center gap-3">
                                <ShieldAlert className="text-amber-600" size={20} />
                                <h3 className="font-bold text-amber-900 text-sm">Deployment Note</h3>
                            </div>
                            <p className="text-amber-800/70 text-xs leading-relaxed font-medium">
                                Assigning a new deal to an IB who already has one will automatically deactivate the previous assignment. <strong>One active VIP deal per partner</strong> is enforced.
                            </p>
                        </div>
                    </div>

                    {/* Right: Assignments List */}
                    <div className="lg:col-span-8">
                        <div className="bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden">
                            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                                <div className="relative max-w-xs w-full">
                                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                                    <input 
                                        type="text"
                                        placeholder="Search partners..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className="w-full bg-slate-50 border-none rounded-xl pl-10 pr-4 py-2.5 text-xs font-semibold focus:ring-2 focus:ring-indigo-100 outline-none"
                                    />
                                </div>
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 px-3 py-1.5 rounded-full">
                                    Active Assignments: {assignments?.length || 0}
                                </span>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="bg-slate-50/50">
                                            <th className="px-8 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">IB Partner</th>
                                            <th className="px-8 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Assigned Deal</th>
                                            <th className="px-8 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Date</th>
                                            <th className="px-8 py-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {loadingAssignments ? (
                                            Array(3).fill(0).map((_, i) => (
                                                <tr key={i} className="animate-pulse"><td colSpan={4} className="h-16 px-8" /></tr>
                                            ))
                                        ) : filteredAssignments?.length > 0 ? (
                                            filteredAssignments.map((a) => (
                                                <tr key={a._id} className="hover:bg-slate-50/50 transition-colors group">
                                                    <td className="px-8 py-5">
                                                        <div className="flex flex-col">
                                                            <span className="text-sm font-bold text-slate-900">{a.ibUserId?.firstName}</span>
                                                            <span className="text-[10px] font-medium text-slate-400">{a.ibUserId?.email}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-8 py-5">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-2 h-2 bg-amber-500 rounded-full animate-pulse" />
                                                            <span className="text-sm font-bold text-amber-600 bg-amber-50 px-3 py-1 rounded-lg border border-amber-100">
                                                                {a.dealId?.name}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-8 py-5 text-xs text-slate-500 font-medium">
                                                        {new Date(a.createdAt).toLocaleDateString()}
                                                    </td>
                                                    <td className="px-8 py-5 text-right">
                                                        <button 
                                                            onClick={() => handleDelete(a._id)}
                                                            className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={4} className="px-8 py-20 text-center text-slate-400 text-sm font-medium">
                                                    No assignments found
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
};

export default PrivateAssignmentsPage;
