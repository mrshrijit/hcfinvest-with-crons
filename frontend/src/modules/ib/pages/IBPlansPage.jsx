import React, { useState } from 'react';
import { useIBPlans, useCreateIBPlan, useUpdateIBPlan, useDeleteIBPlan } from '../hooks/useIB';
import { IBTable, IBButton, IBBadge, IBModal } from '../components/IBComponents';
import AdminLayout from '../../../components/AdminLayout';
import { toast } from 'react-toastify';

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
        <tr key={plan._id} className="hover:bg-gray-50 transition-colors">
            <td className="px-6 py-4 whitespace-nowrap">
                <div className="text-sm font-medium text-gray-900">{plan.name}</div>
                <div className="text-xs text-gray-400">{plan.type}</div>
            </td>
            <td className="px-6 py-4">
                <div className="flex flex-wrap gap-1">
                    {plan.levels.map((l) => (
                        <IBBadge key={l.level} variant="blue">
                            L{l.level}: {l.value}{l.type === 'PERCENT' ? '%' : '$'}
                        </IBBadge>
                    ))}
                </div>
            </td>
            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                U: {plan.minUsers} | L: {plan.minLot} | B: {plan.minBalance}
            </td>
            <td className="px-6 py-4 whitespace-nowrap">
                <IBBadge variant={plan.status === 'ACTIVE' ? 'green' : 'gray'}>{plan.status}</IBBadge>
            </td>
            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                <IBButton variant="secondary" size="sm" onClick={() => openEditModal(plan)}>Edit</IBButton>
                <IBButton variant="danger" size="sm" onClick={() => handleDelete(plan._id)}>Delete</IBButton>
            </td>
        </tr>
    );

    return (
        <AdminLayout>
            <div className="p-6 space-y-6">
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800 font-display">IB Commission Plans</h1>
                        <p className="text-sm text-gray-500">Manage traditional multi-level commission structures.</p>
                    </div>
                    <IBButton variant="primary" onClick={openCreateModal} className="rounded-xl px-6">+ Create New Plan</IBButton>
                </div>

                <div className="bg-white/40 backdrop-blur-md rounded-3xl border border-white/20 shadow-xl overflow-hidden">
                    <IBTable 
                        headers={['Plan Name', 'Levels Configuration', 'Requirements', 'Status', 'Actions']}
                        data={plans}
                        renderRow={renderRow}
                        isLoading={isLoading}
                    />
                </div>

            <IBModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={editingPlan ? 'Edit IB Plan' : 'Create New IB Plan'}
                footer={(
                    <>
                        <IBButton variant="secondary" onClick={() => setIsModalOpen(false)}>Cancel</IBButton>
                        <IBButton variant="primary" onClick={handleSubmit} isLoading={createMutation.isPending || updateMutation.isPending}>
                            {editingPlan ? 'Update Plan' : 'Create Plan'}
                        </IBButton>
                    </>
                )}
            >
                <form className="space-y-4 max-h-[60vh] overflow-y-auto px-1">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Plan Name</label>
                        <input
                            type="text"
                            className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm p-2 border"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g. Diamond Partner"
                        />
                    </div>

                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                            <label className="block text-sm font-medium text-gray-700">Commission Levels</label>
                            <IBButton variant="outline" size="sm" onClick={handleAddLevel}>+ Add Level</IBButton>
                        </div>
                        {formData.levels.map((level, idx) => (
                            <div key={idx} className="flex items-center space-x-2 bg-gray-50 p-2 rounded-md">
                                <span className="text-xs font-bold w-6">L{level.level}</span>
                                <select
                                    className="block w-24 text-xs border-gray-300 rounded-md p-1 border"
                                    value={level.type}
                                    onChange={(e) => {
                                        const newLevels = [...formData.levels];
                                        newLevels[idx].type = e.target.value;
                                        setFormData({ ...formData, levels: newLevels });
                                    }}
                                >
                                    <option value="PER_LOT">Per Lot</option>
                                    <option value="PERCENT">Percent</option>
                                </select>
                                <input
                                    type="number"
                                    className="block w-20 text-xs border-gray-300 rounded-md p-1 border"
                                    value={level.value}
                                    onChange={(e) => {
                                        const newLevels = [...formData.levels];
                                        newLevels[idx].value = Number(e.target.value);
                                        setFormData({ ...formData, levels: newLevels });
                                    }}
                                />
                                {idx > 0 && (
                                    <button type="button" onClick={() => handleRemoveLevel(idx)} className="text-red-500 hover:text-red-700">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                        <div>
                            <label className="block text-xs font-medium text-gray-700">Min Users</label>
                            <input
                                type="number"
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm sm:text-xs p-2 border"
                                value={formData.minUsers}
                                onChange={(e) => setFormData({ ...formData, minUsers: Number(e.target.value) })}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-700">Min Lot</label>
                            <input
                                type="number"
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm sm:text-xs p-2 border"
                                value={formData.minLot}
                                onChange={(e) => setFormData({ ...formData, minLot: Number(e.target.value) })}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-700">Min Balance</label>
                            <input
                                type="number"
                                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm sm:text-xs p-2 border"
                                value={formData.minBalance}
                                onChange={(e) => setFormData({ ...formData, minBalance: Number(e.target.value) })}
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700">Status</label>
                        <select
                            className="mt-1 block w-full border-gray-300 rounded-md shadow-sm sm:text-sm p-2 border"
                            value={formData.status}
                            onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                        >
                            <option value="ACTIVE">Active</option>
                            <option value="INACTIVE">Inactive</option>
                        </select>
                    </div>
                </form>
            </IBModal>
        </div>
        </AdminLayout>
    );
};

export default IBPlansPage;
