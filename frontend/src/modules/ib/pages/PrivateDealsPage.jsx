import React, { useState } from 'react';
import { Plus, Search, Edit, Trash2, Layers, CheckCircle2, AlertCircle } from 'lucide-react';
import { usePrivateDeals, useDeletePrivateDeal } from '../hooks/useIB';
import PrivateDealForm from '../components/PrivateDealForm';
import AdminLayout from '../../../components/AdminLayout';
import { IBTable, IBButton } from '../components/IBComponents';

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

    const renderRow = (deal) => (
        <tr key={deal._id} className="hover:bg-slate-50/50 transition-colors group border-b border-slate-50 last:border-0">
            <td className="px-6 py-4">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-slate-100 text-slate-500 rounded-lg flex items-center justify-center">
                        <Layers size={14} />
                    </div>
                    <span className="text-sm font-bold text-slate-900 tracking-tight">{deal.name}</span>
                </div>
            </td>
            <td className="px-6 py-4 hidden sm:table-cell">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-700 text-[10px] font-bold rounded-lg border border-blue-100">
                    {deal.rules?.length || 0} Assignment Patterns
                </div>
            </td>
            <td className="px-6 py-4">
                <div className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                    deal.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                }`}>
                    {deal.status}
                </div>
            </td>
            <td className="px-6 py-4 hidden md:table-cell text-xs font-medium text-slate-400 capitalize">
                {new Date(deal.createdAt).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                })}
            </td>
            <td className="px-6 py-4 text-right">
                <div className="flex items-center justify-end gap-1.5 opacity-0 group-hover:opacity-100 transition-all">
                    <button 
                        onClick={() => handleEdit(deal)}
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                        title="Edit VIP Template"
                    >
                        <Edit size={16} />
                    </button>
                    <button 
                        onClick={() => handleDelete(deal._id)}
                        className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                        title="Delete Template"
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            </td>
        </tr>
    );

    const tableHeaders = [
        { label: 'VIP Template', className: '' },
        { label: 'Rule Matrix Depth', className: 'hidden sm:table-cell' },
        { label: 'Active Status', className: '' },
        { label: 'Created On', className: 'hidden md:table-cell' },
        { label: 'Actions', className: 'text-right' }
    ];

    return (
        <AdminLayout 
            title="VIP Private Deals" 
            subtitle="Manage custom high-priority commission templates for elite partners"
        >
            <div className="p-6 lg:p-8 space-y-8">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">VIP Matrix Templates</h1>
                        <p className="text-slate-500 text-sm font-medium mt-1">Available Templates: <span className="text-blue-600 font-bold">{deals?.length || 0}</span></p>
                    </div>
                    <IBButton 
                        onClick={() => setIsFormOpen(true)}
                        className="bg-blue-500 hover:bg-blue-600 text-white font-bold text-xs uppercase tracking-widest px-6 h-11 transition-all shadow-sm"
                    >
                        <Plus size={16} className="mr-2" />
                        Create VIP Template
                    </IBButton>
                </div>
                
                <div className="bg-blue-50 border border-blue-100 rounded-xl p-5 flex items-start gap-4">
                    <div className="p-2 bg-white rounded-lg shadow-sm border border-blue-100 text-blue-600">
                        <CheckCircle2 size={20} />
                    </div>
                    <div>
                        <h3 className="text-blue-900 font-bold text-sm mb-0.5">Priority Protocol Active</h3>
                        <p className="text-blue-800/70 text-xs leading-relaxed font-medium">
                            Private Deals override all global dynamic rules. If a partner is assigned a VIP deal, this configuration becomes the first-level priority for commission calculations.
                        </p>
                    </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="p-4 border-b border-slate-100">
                        <div className="relative group max-w-md">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                            <input 
                                type="text"
                                placeholder="Filter templates..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full border border-slate-200 rounded-lg pl-10 pr-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all bg-white"
                            />
                        </div>
                    </div>
                    <IBTable 
                        headers={tableHeaders}
                        data={filteredDeals}
                        renderRow={renderRow}
                        isLoading={isLoading}
                    />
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
