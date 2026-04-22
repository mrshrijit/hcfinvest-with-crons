import React, { useState } from 'react';
import { useIBRequests, useIBPlans, useApproveIBRequest, useRejectIBRequest } from '../hooks/useIB';
import { IBTable, IBButton, IBBadge, IBModal } from '../components/IBComponents';
import AdminLayout from '../../../components/AdminLayout';
import { toast } from 'react-toastify';

const IBRequestsPage = () => {
    const [statusFilter, setStatusFilter] = useState('PENDING');
    const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
    const [selectedRequestId, setSelectedRequestId] = useState(null);
    const [selectedPlanId, setSelectedPlanId] = useState('');

    const { data: requests, isLoading } = useIBRequests({ status: statusFilter });
    const { data: plans } = useIBPlans();
    
    const approveMutation = useApproveIBRequest();
    const rejectMutation = useRejectIBRequest();

    const handleApprove = async () => {
        if (!selectedPlanId) return toast.error('Please select a plan');
        
        try {
            await approveMutation.mutateAsync({ 
                requestId: selectedRequestId, 
                selectedPlanId 
            });
            toast.success('IB Application Approved successfully');
            setIsApproveModalOpen(false);
            setSelectedRequestId(null);
            setSelectedPlanId('');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Approval failed');
        }
    };

    const handleReject = async (requestId) => {
        if (!window.confirm('Are you sure you want to reject this application?')) return;
        
        try {
            await rejectMutation.mutateAsync({ requestId });
            toast.success('IB Application Rejected');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Rejection failed');
        }
    };

    const getStatusVariant = (status) => {
        switch (status) {
            case 'APPROVED': return 'green';
            case 'REJECTED': return 'red';
            case 'PENDING': return 'yellow';
            default: return 'gray';
        }
    };

    const renderRow = (request) => (
        <tr key={request._id} className="hover:bg-gray-50 transition-colors">
            <td className="px-6 py-4 whitespace-nowrap">
                <div className="text-sm font-medium text-gray-900">{request.userId?.firstName || 'N/A'}</div>
            </td>
            <td className="px-6 py-4 whitespace-nowrap">
                <div className="text-sm text-gray-500">{request.userId?.email || 'N/A'}</div>
            </td>
            <td className="px-6 py-4 whitespace-nowrap">
                <IBBadge variant={getStatusVariant(request.status)}>{request.status}</IBBadge>
            </td>
            <td className="px-6 py-4 whitespace-nowrap">
                <div className="text-sm text-gray-500">{new Date(request.createdAt).toLocaleDateString()}</div>
            </td>
            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                {request.status === 'PENDING' && (
                    <>
                        <IBButton 
                            variant="primary" 
                            size="sm" 
                            onClick={() => {
                                setSelectedRequestId(request._id);
                                setIsApproveModalOpen(true);
                            }}
                        >
                            Approve
                        </IBButton>
                        <IBButton 
                            variant="danger" 
                            size="sm" 
                            onClick={() => handleReject(request._id)}
                            isLoading={rejectMutation.isPending && rejectMutation.variables?.requestId === request._id}
                        >
                            Reject
                        </IBButton>
                    </>
                )}
            </td>
        </tr>
    );

    return (
        <AdminLayout>
            <div className="p-6 space-y-6">
                <div className="flex justify-between items-center">
                    <h1 className="text-2xl font-bold text-gray-800 font-display">IB Applications</h1>
                    <div className="flex space-x-2 bg-white/50 p-1 rounded-xl border border-gray-100 backdrop-blur-sm">
                        {['PENDING', 'APPROVED', 'REJECTED'].map((status) => (
                            <button
                                key={status}
                                onClick={() => setStatusFilter(status)}
                                className={`px-4 py-2 text-xs font-bold rounded-lg transition-all duration-200 ${
                                    statusFilter === status 
                                    ? 'bg-blue-600 text-white shadow-md' 
                                    : 'text-gray-500 hover:text-gray-900 hover:bg-white'
                                }`}
                            >
                                {status}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="bg-white/40 backdrop-blur-md rounded-3xl border border-white/20 shadow-xl overflow-hidden">
                    <IBTable 
                        headers={['Name', 'Email', 'Status', 'Applied At', 'Actions']}
                        data={requests}
                        renderRow={renderRow}
                        isLoading={isLoading}
                        emptyMessage={`No ${statusFilter.toLowerCase()} requests found.`}
                    />
                </div>

            <IBModal
                isOpen={isApproveModalOpen}
                onClose={() => setIsApproveModalOpen(false)}
                title="Approve IB Application"
                footer={(
                    <>
                        <IBButton variant="secondary" onClick={() => setIsApproveModalOpen(false)}>Cancel</IBButton>
                        <IBButton 
                            variant="primary" 
                            onClick={handleApprove}
                            isLoading={approveMutation.isPending}
                        >
                            Confirm Approval
                        </IBButton>
                    </>
                )}
            >
                <div className="space-y-4">
                    <p className="text-sm text-gray-600">Please select an IB plan for this user. This will define their commission rates.</p>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Select Plan</label>
                        <select
                            className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                            value={selectedPlanId}
                            onChange={(e) => setSelectedPlanId(e.target.value)}
                        >
                            <option value="">Select a plan...</option>
                            {plans?.filter(p => p.status === 'ACTIVE').map((plan) => (
                                <option key={plan._id} value={plan._id}>{plan.name}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </IBModal>
        </div>
        </AdminLayout>
    );
};

export default IBRequestsPage;
