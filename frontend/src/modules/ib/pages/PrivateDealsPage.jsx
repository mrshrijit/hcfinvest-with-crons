import React, { useState } from 'react';
import { Plus, Search, Star, Edit, Trash2, ShieldCheck, MoreVertical, Layers, CheckCircle2, AlertCircle } from 'lucide-react';
import { usePrivateDeals, useDeletePrivateDeal } from '../hooks/useIB';
import PrivateDealForm from '../components/PrivateDealForm';
import AdminLayout from '../../../components/AdminLayout';

const PrivateDealsPage = () => {
    const { data: deals, isLoading } = usePrivateDeals();
    const deleteMutation = useDeletePrivateDeal();
    const [searchTerm, setSearchTerm] = useState('');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingDeal, setEditingDeal] = useState(null);

    const filteredDeals = deals?.filter(deal => 
        deal.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleEdit = (deal) => {
        setEditingDeal(deal);
        setIsFormOpen(true);
    };

    const handleDelete = async (id) => {
        if (window.confirm('Are you sure you want to delete this Private Deal? Clients assigned to it will fallback to Global rules.')) {
            await deleteMutation.mutateAsync(id);
        }
    };

    const handleCloseForm = () => {
        setIsFormOpen(false);
        setEditingDeal(null);
    };

    return (
        <AdminLayout 
            title="Private VIP Deals" 
            subtitle="Manage high-priority custom commission matrices for top-tier IBs"
        >
            <div className="space-y-8">
            {/* Header Area */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-5">
                    <div className="w-16 h-16 bg-gradient-to-br from-amber-400 to-amber-600 rounded-3xl flex items-center justify-center shadow-2xl shadow-amber-200 animate-in fade-in slide-in-from-left-4 duration-500">
                        <Star className="text-white" size={32} fill="currentColor" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-black text-slate-900 tracking-tight">Private VIP Deals</h1>
                        <p className="text-slate-500 font-medium flex items-center gap-2">
                             Manage high-priority custom commission matrices for top-tier IBs
                        </p>
                    </div>
                </div>
                
                <button 
                    onClick={() => setIsFormOpen(true)}
                    className="flex items-center gap-2 px-6 py-4 bg-slate-900 text-white rounded-2xl font-bold hover:bg-amber-600 hover:scale-105 transition-all shadow-xl shadow-slate-200 active:scale-95 group"
                >
                    <Plus size={20} className="group-hover:rotate-90 transition-transform duration-300" />
                    Create VIP Template
                </button>
            </div>

            {/* Rule Engine Priority Notice */}
            <div className="bg-white border-l-4 border-amber-500 rounded-2xl p-6 shadow-sm flex items-start gap-4">
                <div className="bg-amber-100 p-2 rounded-lg">
                    <ShieldCheck className="text-amber-600" size={24} />
                </div>
                <div>
                    <h3 className="text-amber-900 font-bold mb-1">VIP Priority Protocol Active</h3>
                    <p className="text-amber-800/70 text-sm leading-relaxed">
                        Private Deals occupy the <strong>First-Level Priority</strong> in the commission engine. If an IB is assigned a VIP deal, the engine will ignore all global dynamic rules and plan defaults for matched symbols and groups.
                    </p>
                </div>
            </div>

            {/* Content Area */}
            <div className="bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-700">
                <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="relative flex-1 max-w-md">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input 
                            type="text"
                            placeholder="Search VIP deals..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-slate-50 border-none rounded-2xl pl-12 pr-4 py-3.5 text-sm font-semibold focus:ring-4 focus:ring-indigo-50 transition-all outline-none"
                        />
                    </div>
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-400 bg-slate-50 px-4 py-2 rounded-full uppercase tracking-widest">
                        Total Deals: {deals?.length || 0}
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="bg-slate-50/50">
                                <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">VIP Template Name</th>
                                <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Rule Matrix</th>
                                <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Status</th>
                                <th className="px-8 py-5 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Created At</th>
                                <th className="px-8 py-5 text-right text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {isLoading ? (
                                Array(3).fill(0).map((_, i) => (
                                    <tr key={i} className="animate-pulse">
                                        <td colSpan={5} className="px-8 py-6 h-20 bg-slate-50/20" />
                                    </tr>
                                ))
                            ) : filteredDeals?.length > 0 ? (
                                filteredDeals.map((deal) => (
                                    <tr key={deal._id} className="hover:bg-indigo-50/30 transition-colors group">
                                        <td className="px-8 py-6">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center font-bold">
                                                    <Layers size={18} />
                                                </div>
                                                <span className="text-sm font-bold text-slate-900">{deal.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-8 py-6">
                                            <div className="flex items-center gap-2">
                                                <span className="px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-lg border border-indigo-100">
                                                    {deal.rules?.length || 0} Patterns
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-8 py-6">
                                            <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-tighter ${
                                                deal.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'
                                            }`}>
                                                {deal.status === 'ACTIVE' ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                                                {deal.status}
                                            </div>
                                        </td>
                                        <td className="px-8 py-6 text-sm text-slate-500 font-medium">
                                            {new Date(deal.createdAt).toLocaleDateString(undefined, {
                                                year: 'numeric',
                                                month: 'short',
                                                day: 'numeric'
                                            })}
                                        </td>
                                        <td className="px-8 py-6 text-right">
                                            <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button 
                                                    onClick={() => handleEdit(deal)}
                                                    className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                                                >
                                                    <Edit size={18} />
                                                </button>
                                                <button 
                                                    onClick={() => handleDelete(deal._id)}
                                                    className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={5} className="px-8 py-20 text-center text-slate-400 font-medium">
                                        <Search size={48} className="mx-auto mb-4 text-slate-200" />
                                        No private deals found
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {isFormOpen && (
                <PrivateDealForm 
                    deal={editingDeal}
                    onClose={handleCloseForm}
                />
            )}
        </div>
        </AdminLayout>
    );
};

export default PrivateDealsPage;
