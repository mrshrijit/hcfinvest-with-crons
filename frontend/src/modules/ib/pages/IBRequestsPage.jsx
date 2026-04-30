import React, { useState } from 'react';
import { useIBRequests, useIBPlans, useApproveIBRequest, useRejectIBRequest } from '../hooks/useIB';
import { IBTable, IBButton, IBBadge, IBModal } from '../components/IBComponents';
import AdminLayout from '../../../components/AdminLayout';
import { toast } from 'react-toastify';
import { CheckCircle2, XCircle, Clock } from 'lucide-react';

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
        <tr key={request._id} className="hover:bg-slate-50/50 transition-colors group border-b border-slate-50 last:border-0">
            <td className="px-6 py-4">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center text-slate-500 font-bold text-xs uppercase">
                        {request.userId?.firstName[0] || 'U'}
                    </div>
                    <span className="text-sm font-bold text-slate-900 tracking-tight">{request.userId?.firstName || 'N/A'} {request.userId?.lastName || ''}</span>
                </div>
            </td>
            <td className="px-6 py-4 hidden sm:table-cell">
                <div className="text-xs font-medium text-slate-500 tracking-wide">{request.userId?.email || 'N/A'}</div>
            </td>
            <td className="px-6 py-4">
                <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                    request.status === 'APPROVED' ? 'bg-green-100 text-green-700' : 
                    request.status === 'REJECTED' ? 'bg-red-100 text-red-700' : 
                    'bg-amber-100 text-amber-700'
                }`}>
                    {request.status === 'PENDING' && <Clock size={10} />}
                    {request.status === 'APPROVED' && <CheckCircle2 size={10} />}
                    {request.status === 'REJECTED' && <XCircle size={10} />}
                    {request.status}
                </span>
            </td>
            <td className="px-6 py-4 hidden md:table-cell">
                <div className="text-xs font-medium text-slate-400 capitalize">{new Date(request.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</div>
            </td>
            <td className="px-6 py-4 text-right">
                {request.status === 'PENDING' && (
                    <div className="flex justify-end gap-2">
                        <IBButton 
                            variant="primary" 
                            size="sm" 
                            onClick={() => {
                                setSelectedRequestId(request._id);
                                setIsApproveModalOpen(true);
                            }}
                            className="bg-blue-600 hover:bg-blue-700 font-bold text-[10px] uppercase h-8"
                        >
                            Approve
                        </IBButton>
                        <IBButton 
                            variant="danger" 
                            size="sm" 
                            onClick={() => handleReject(request._id)}
                            isLoading={rejectMutation.isPending && rejectMutation.variables?.requestId === request._id}
                            className="font-bold text-[10px] uppercase h-8"
                        >
                            Reject
                        </IBButton>
                    </div>
                )}
            </td>
        </tr>
    );

    const tableHeaders = [
        { label: 'Applicant', className: '' },
        { label: 'Email Address', className: 'hidden sm:table-cell' },
        { label: 'Review Status', className: '' },
        { label: 'Submitted On', className: 'hidden md:table-cell' },
        { label: 'Actions', className: 'text-right' }
    ];

    return (
        <AdminLayout title="IB Applications" subtitle="Review and approve new partners for the network">
            <div className="p-6 lg:p-8 space-y-8">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Partner Requests</h1>
                        <p className="text-slate-500 text-sm font-medium mt-1">Pending Review: <span className="text-amber-600 font-bold">{requests?.filter(r => r.status === 'PENDING').length || 0}</span></p>
                    </div>
                    <div className="flex gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                        {['PENDING', 'APPROVED', 'REJECTED'].map((status) => (
                            <button
                                key={status}
                                onClick={() => setStatusFilter(status)}
                                className={`px-4 py-2 text-[10px] font-black uppercase tracking-widest rounded-md transition-all ${
                                    statusFilter === status 
                                    ? 'bg-white text-blue-600 shadow-sm border border-slate-200' 
                                    : 'text-slate-400 hover:text-slate-600'
                                }`}
                            >
                                {status}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <IBTable 
                        headers={tableHeaders}
                        data={requests}
                        renderRow={renderRow}
                        isLoading={isLoading}
                        emptyMessage={`No ${statusFilter.toLowerCase()} applications found.`}
                    />
                </div>

            <IBModal
                isOpen={isApproveModalOpen}
                onClose={() => setIsApproveModalOpen(false)}
                title="Boarding Approval"
                footer={(
                    <div className="flex gap-3 w-full">
                        <IBButton variant="secondary" onClick={() => setIsApproveModalOpen(false)} className="flex-1 font-bold">Cancel</IBButton>
                        <IBButton 
                            variant="primary" 
                            onClick={handleApprove}
                            isLoading={approveMutation.isPending}
                            className="flex-1 font-bold"
                        >
                            Approve Partner
                        </IBButton>
                    </div>
                )}
            >
                <div className="space-y-6">
                    <div className="bg-blue-50/50 border border-blue-100 p-4 rounded-lg">
                        <p className="text-xs text-blue-800 leading-relaxed font-bold">
                            Reviewing applicant credentials. Assigning a commission plan is mandatory for activation.
                        </p>
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Select Commission Structure</label>
                        <select
                            className="w-full border border-slate-200 rounded-lg p-3 text-sm font-bold focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all text-slate-900"
                            value={selectedPlanId}
                            onChange={(e) => setSelectedPlanId(e.target.value)}
                        >
                            <option value="">Choose a plan...</option>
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
