import React, { useState } from 'react';
import AdminLayout from '../../../components/AdminLayout';
import { 
    Plus, 
    Settings, 
    Trash2, 
    RefreshCw, 
    Zap, 
    Layers, 
    ShieldCheck, 
    ShieldAlert,
    ChevronRight,
    Edit3,
    Activity
} from 'lucide-react';
import { useDynamicGroups, useDeleteDynamicGroup } from '../hooks/useIB';
import DynamicGroupForm from '../components/DynamicGroupForm';
import { toast } from 'react-toastify';

const DynamicGroupsPage = () => {
    const { data: groups, isLoading, refetch } = useDynamicGroups();
    const deleteMutation = useDeleteDynamicGroup();
    const [showForm, setShowForm] = useState(false);
    const [selectedGroup, setSelectedGroup] = useState(null);

    const handleDelete = async (id) => {
        if (window.confirm('Are you sure you want to delete this rule group? This will immediately remove these overrides from the commission engine.')) {
            try {
                await deleteMutation.mutateAsync(id);
            } catch (err) {
                toast.error(err.message || 'Delete failed ❌');
            }
        }
    };

    const handleEdit = (group) => {
        setSelectedGroup(group);
        setShowForm(true);
    };

    return (
        <AdminLayout title="IB Rule Engine" subtitle="Manage dynamic commission overrides and symbol-specific payouts">
            <div className="space-y-6">
                {/* Top Metrics / Info Bar */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-gradient-to-br from-indigo-600 to-violet-700 p-6 rounded-3xl text-white shadow-xl shadow-indigo-100 flex items-center justify-between overflow-hidden relative group">
                        <div className="relative z-10">
                            <p className="text-white/70 text-xs font-bold uppercase tracking-wider mb-1">Active Configs</p>
                            <h3 className="text-3xl font-black">{groups?.filter(g => g.status === 'ACTIVE').length || 0}</h3>
                        </div>
                        <Activity className="text-white/10 absolute -right-2 -bottom-2 group-hover:scale-125 transition-transform" size={80} />
                    </div>
                    <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between overflow-hidden relative group">
                        <div className="relative z-10">
                            <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Total Logic Points</p>
                            <h3 className="text-3xl font-black text-slate-900">
                                {groups?.reduce((acc, g) => acc + g.rules.length, 0) || 0}
                            </h3>
                        </div>
                        <Layers className="text-slate-50 absolute -right-2 -bottom-2 group-hover:scale-110 transition-transform" size={80} />
                    </div>
                    <div className="bg-white p-6 border-2 border-dashed border-slate-200 rounded-3xl flex flex-col items-center justify-center gap-3">
                        <button 
                            onClick={() => { setSelectedGroup(null); setShowForm(true); }}
                            className="bg-slate-900 text-white px-6 py-3 rounded-2xl font-bold text-sm hover:bg-indigo-600 shadow-lg shadow-indigo-100 transition-all active:scale-95 flex items-center gap-2"
                        >
                            <Plus size={18} /> New Logic Group
                        </button>
                    </div>
                </div>

                {/* Table Section */}
                <div className="bg-white rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-100/50 overflow-hidden">
                    <div className="p-6 border-b border-slate-50 bg-slate-50/30 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center">
                                <Zap className="text-indigo-600" size={20} />
                            </div>
                            <h3 className="font-bold text-slate-800">Operational Logic Groups</h3>
                        </div>
                        <button onClick={() => refetch()} className="p-2 text-slate-400 hover:text-indigo-600 transition-colors">
                            <RefreshCw size={18} />
                        </button>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="bg-slate-50/50">
                                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Group Metadata</th>
                                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Rule Matrix</th>
                                    <th className="px-6 py-4 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">Calculated Status</th>
                                    <th className="px-6 py-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {isLoading ? (
                                    <tr>
                                        <td colSpan="4" className="py-20 text-center">
                                            <div className="w-10 h-10 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4" />
                                            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">Compiling Rule Cache...</p>
                                        </td>
                                    </tr>
                                ) : groups?.length === 0 ? (
                                    <tr>
                                        <td colSpan="4" className="py-20 text-center">
                                            <Settings className="mx-auto text-slate-200 mb-4" size={48} />
                                            <p className="text-slate-400 font-bold">No dynamic overrides configured.</p>
                                        </td>
                                    </tr>
                                ) : (
                                    groups?.map((group) => (
                                        <tr key={group._id} className="hover:bg-slate-50/50 transition-colors group/row">
                                            <td className="px-6 py-5">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${group.status === 'ACTIVE' ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-100 text-slate-400'}`}>
                                                        {group.status === 'ACTIVE' ? <ShieldCheck size={20} /> : <ShieldAlert size={20} />}
                                                    </div>
                                                    <div>
                                                        <p className="font-bold text-slate-900 leading-none mb-1">{group.name}</p>
                                                        <p className="text-[10px] text-slate-400 font-medium">Created {new Date(group.createdAt).toLocaleDateString()}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="flex flex-wrap gap-1.5">
                                                    <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded-md text-[10px] font-bold border border-slate-200">
                                                        {group.rules.length} Rules Attached
                                                    </span>
                                                    {group.rules.slice(0, 2).map((r, i) => (
                                                        <span key={i} className="bg-indigo-50 text-indigo-600 px-2 py-1 rounded-md text-[10px] font-bold border border-indigo-100">
                                                            {r.symbol || 'All'} @ {r.group}
                                                        </span>
                                                    ))}
                                                    {group.rules.length > 2 && (
                                                        <span className="text-[10px] text-slate-400 font-bold flex items-center">
                                                            +{group.rules.length - 2} more <ChevronRight size={10} />
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="flex justify-center">
                                                    <span className={`px-3 py-1 rounded-full text-[10px] font-bold tracking-widest ${
                                                        group.status === 'ACTIVE' 
                                                            ? 'bg-green-100 text-green-700' 
                                                            : 'bg-red-100 text-red-700'
                                                    }`}>
                                                        {group.status}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button 
                                                        onClick={() => handleEdit(group)}
                                                        className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                                                        title="Edit Configuration"
                                                    >
                                                        <Edit3 size={16} />
                                                    </button>
                                                    <button 
                                                        onClick={() => handleDelete(group._id)}
                                                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                                        title="Purge Logic Group"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Integration Notice */}
                <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-100 flex items-start gap-3">
                    <Zap className="text-indigo-600 mt-0.5" size={18} />
                    <div>
                        <p className="text-indigo-900 text-xs font-bold mb-0.5">High-Performance Sync Active</p>
                        <p className="text-indigo-700/70 text-[10px] font-medium leading-relaxed">
                            Changes saved here are instantly propagated to the in-memory trade execution cache. 
                            If multiple rules apply to the same Group + Symbol + Level, the first active group matching the pattern will take precedence.
                        </p>
                    </div>
                </div>
            </div>

            {showForm && (
                <DynamicGroupForm 
                    group={selectedGroup} 
                    onClose={() => { setShowForm(false); setSelectedGroup(null); }} 
                />
            )}
        </AdminLayout>
    );
};

export default DynamicGroupsPage;
