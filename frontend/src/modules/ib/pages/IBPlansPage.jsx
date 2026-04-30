import React, { useState } from 'react';
import { useIBPlans, useCreateIBPlan, useUpdateIBPlan, useDeleteIBPlan } from '../hooks/useIB';
import { IBTable, IBButton, IBBadge, IBModal } from '../components/IBComponents';
import AdminLayout from '../../../components/AdminLayout';
import { toast } from 'react-toastify';
import { Plus, Edit, Trash2, Settings, Target } from 'lucide-react';

const IBPlansPage = () => {
    const { data: plans, isLoading } = useIBPlans();
    const createMutation = useCreateIBPlan();
    const updateMutation = useUpdateIBPlan();
    const deleteMutation = useDeleteIBPlan();

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingPlan, setEditingPlan] = useState(null);
    
    // Form State
    const [formData, setFormData] = useState({
        name: '',
        type: 'TRADITIONAL',
        levels: [{ level: 1, type: 'PER_LOT', value: 0 }],
        minUsers: 0,
        minLot: 0,
        minBalance: 0,
        status: 'ACTIVE'
    });

    const openCreateModal = () => {
        setEditingPlan(null);
        setFormData({
            name: '',
            type: 'TRADITIONAL',
            levels: [{ level: 1, type: 'PER_LOT', value: 0 }],
            minUsers: 0,
            minLot: 0,
            minBalance: 0,
            status: 'ACTIVE'
        });
        setIsModalOpen(true);
    };

    const openEditModal = (plan) => {
        setEditingPlan(plan);
        setFormData({ ...plan });
        setIsModalOpen(true);
    };

    const handleAddLevel = () => {
        const nextLevel = formData.levels.length + 1;
        if (nextLevel > 5) return toast.warning('Maximum 5 levels allowed');
        setFormData({
            ...formData,
            levels: [...formData.levels, { level: nextLevel, type: 'PER_LOT', value: 0 }]
        });
    };

    const handleRemoveLevel = (index) => {
        const newLevels = formData.levels.filter((_, i) => i !== index).map((l, i) => ({ ...l, level: i + 1 }));
        setFormData({ ...formData, levels: newLevels });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingPlan) {
                await updateMutation.mutateAsync({ id: editingPlan._id, data: formData });
                toast.success('Plan updated successfully');
            } else {
                await createMutation.mutateAsync(formData);
                toast.success('Plan created successfully');
            }
            setIsModalOpen(false);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Operation failed');
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this plan?')) return;
        try {
            await deleteMutation.mutateAsync(id);
            toast.success('Plan deleted');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Delete failed');
        }
    };

    const renderRow = (plan) => (
        <tr key={plan._id} className="hover:bg-slate-50/50 transition-colors group border-b border-slate-50 last:border-0">
            <td className="px-6 py-4">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center">
                        <Settings size={14} />
                    </div>
                    <div className="flex flex-col">
                        <span className="text-sm font-bold text-slate-900 tracking-tight">{plan.name}</span>
                        <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">{plan.type} Structure</span>
                    </div>
                </div>
            </td>
            <td className="px-6 py-4">
                <div className="flex flex-wrap gap-1.5">
                    {plan.levels.map((l) => (
                        <div key={l.level} className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-50 border border-slate-100 rounded text-[9px] font-bold text-slate-600">
                            <span className="text-slate-300">L{l.level}</span>
                            <span>{l.value}{l.type === 'PERCENT' ? '%' : '$'}</span>
                        </div>
                    ))}
                </div>
            </td>
            <td className="px-6 py-4 hidden md:table-cell">
                <div className="flex gap-3">
                    <div className="flex items-center gap-1" title="Min Users">
                        <span className="text-[9px] font-black text-slate-300">U</span>
                        <span className="text-xs font-bold text-slate-600">{plan.minUsers}</span>
                    </div>
                    <div className="flex items-center gap-1" title="Min Lots">
                        <span className="text-[9px] font-black text-slate-300">L</span>
                        <span className="text-xs font-bold text-slate-600">{plan.minLot}</span>
                    </div>
                    <div className="flex items-center gap-1" title="Min Balance">
                        <span className="text-[9px] font-black text-slate-300">B</span>
                        <span className="text-xs font-bold text-slate-600">${plan.minBalance}</span>
                    </div>
                </div>
            </td>
            <td className="px-6 py-4">
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                    plan.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                }`}>
                    {plan.status}
                </span>
            </td>
            <td className="px-6 py-4 text-right">
                <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all">
                    <button onClick={() => openEditModal(plan)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all" title="Edit Plan"><Edit size={16} /></button>
                    <button onClick={() => handleDelete(plan._id)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all" title="Delete Plan"><Trash2 size={16} /></button>
                </div>
            </td>
        </tr>
    );

    const tableHeaders = [
        { label: 'Plan Matrix', className: '' },
        { label: 'Levels Configuration', className: '' },
        { label: 'Entry Requirements', className: 'hidden md:table-cell' },
        { label: 'Status', className: '' },
        { label: 'Actions', className: 'text-right' }
    ];

    return (
        <AdminLayout title="IB Plans" subtitle="Define and scale multi-level commission structures">
            <div className="p-6 lg:p-8 space-y-8">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Commission Tiers</h1>
                        <p className="text-slate-500 text-sm font-medium mt-1">Active Structures: <span className="text-blue-600 font-bold">{plans?.filter(p => p.status === 'ACTIVE').length || 0}</span></p>
                    </div>
                    <IBButton 
                        variant="primary" 
                        onClick={openCreateModal} 
                        className="bg-blue-600 hover:bg-blue-700 font-bold text-xs uppercase tracking-widest px-6 h-11"
                    >
                        <Plus size={16} className="mr-2" />
                        New Structure
                    </IBButton>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <IBTable 
                        headers={tableHeaders}
                        data={plans}
                        renderRow={renderRow}
                        isLoading={isLoading}
                    />
                </div>

            <IBModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={editingPlan ? 'Edit Commission Structure' : 'Define New Structure'}
                footer={(
                    <div className="flex gap-3 w-full">
                        <IBButton variant="secondary" onClick={() => setIsModalOpen(false)} className="flex-1 font-bold">Cancel</IBButton>
                        <IBButton 
                            variant="primary" 
                            onClick={handleSubmit} 
                            isLoading={createMutation.isPending || updateMutation.isPending}
                            className="flex-1 font-bold bg-blue-600 hover:bg-blue-700"
                        >
                            {editingPlan ? 'Save Structure' : 'Deploy Structure'}
                        </IBButton>
                    </div>
                )}
            >
                <form className="space-y-6 max-h-[70vh] overflow-y-auto px-1 scrollbar-thin">
                    <div className="bg-slate-50 border border-slate-100 p-4 rounded-lg">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Structure Name</label>
                        <input
                            type="text"
                            className="w-full border border-slate-200 rounded-lg p-3 text-sm font-bold focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all text-slate-900"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g. Traditional VIP"
                        />
                    </div>

                    <div className="space-y-4">
                        <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-100">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Multi-Level Rules</label>
                            <button type="button" onClick={handleAddLevel} className="text-[10px] font-bold text-blue-600 hover:text-blue-700 uppercase tracking-wider bg-white px-3 py-1 rounded-md border border-slate-200 shadow-sm">
                                + Add Generation
                            </button>
                        </div>
                        <div className="space-y-2">
                            {formData.levels.map((level, idx) => (
                                <div key={idx} className="flex items-center gap-2 group">
                                    <div className="w-8 h-8 bg-slate-100 border border-slate-200 rounded-lg flex items-center justify-center text-[10px] font-black text-slate-500">G{level.level}</div>
                                    <select
                                        className="flex-1 border border-slate-200 rounded-lg p-2 text-xs font-bold focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 outline-none"
                                        value={level.type}
                                        onChange={(e) => {
                                            const newLevels = [...formData.levels];
                                            newLevels[idx].type = e.target.value;
                                            setFormData({ ...formData, levels: newLevels });
                                        }}
                                    >
                                        <option value="PER_LOT">$/Lot</option>
                                        <option value="PERCENT">% Growth</option>
                                    </select>
                                    <div className="relative flex-1">
                                        <input
                                            type="number"
                                            className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 outline-none"
                                            value={level.value}
                                            onChange={(e) => {
                                                const newLevels = [...formData.levels];
                                                newLevels[idx].value = Number(e.target.value);
                                                setFormData({ ...formData, levels: newLevels });
                                            }}
                                        />
                                    </div>
                                    {idx > 0 && (
                                        <button type="button" onClick={() => handleRemoveLevel(idx)} className="p-2 text-slate-300 hover:text-red-500 transition-colors">
                                            <Trash2 size={14} />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="bg-slate-50 border border-slate-100 p-4 rounded-lg space-y-4">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Entry Thresholds</label>
                        <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1">
                                <label className="text-[9px] font-bold text-slate-400 capitalize">Min Refs</label>
                                <input type="number" className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold" value={formData.minUsers} onChange={(e) => setFormData({ ...formData, minUsers: Number(e.target.value) })} />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] font-bold text-slate-400 capitalize">Min Volume</label>
                                <input type="number" className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold" value={formData.minLot} onChange={(e) => setFormData({ ...formData, minLot: Number(e.target.value) })} />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] font-bold text-slate-400 capitalize">Min Assets</label>
                                <input type="number" className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold" value={formData.minBalance} onChange={(e) => setFormData({ ...formData, minBalance: Number(e.target.value) })} />
                            </div>
                        </div>
                    </div>
                </form>
            </IBModal>
        </div>
        </AdminLayout>
    );
};

export default IBPlansPage;
