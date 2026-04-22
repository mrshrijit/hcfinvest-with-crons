import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ibApi } from '../api/ibApi';
import DownlineTree from '../components/DownlineTree';
import { 
    Users, 
    Search, 
    Filter, 
    Grid, 
    List, 
    MoreVertical,
    Mail,
    ChevronRight,
    Loader2,
    Shield,
    ChevronLeft,
    TrendingUp,
    DollarSign,
    Layers,
    UserCheck,
    ArrowUpRight
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useTheme } from '../../../context/ThemeContext';
import Sidebar from '../../../components/Sidebar';
import NavbarClient from '../../../components/NavbarClient';
import { useSidebar } from '../../../context/SidebarContext';

const DownlinePage = () => {
    const navigate = useNavigate();
    const { isDarkMode } = useTheme();
    const { sidebarExpanded } = useSidebar();
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const [view, setView] = useState('list'); // 'list' or 'tree'
    const [search, setSearch] = useState('');
    const [levelFilter, setLevelFilter] = useState('all');
    const [page, setPage] = useState(1);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Fetch IB Status / Referral Info
    const { data: referral, isLoading: refLoading } = useQuery({
        queryKey: ['ib', 'referral'],
        queryFn: ibApi.getMyReferralInfo
    });

    useEffect(() => {
        if (!refLoading && (!referral?.isIB || !referral?.referralCode)) {
            navigate('/ib');
        }
    }, [referral, refLoading, navigate]);

    // List view Query - Fixed to use getMyDownline
    const { data: dowlineData, isLoading: listLoading } = useQuery({
        queryKey: ['ib', 'downline', 'list', levelFilter, page],
        queryFn: ({ queryKey }) => {
            const lvl = queryKey[3];
            const p = queryKey[4];
            return ibApi.getMyDownline({ 
                level: lvl === 'all' ? null : lvl,
                page: p,
                limit: 10
            });
        },
        enabled: view === 'list' && referral?.isIB && !!referral?.referralCode
    });

    const users = dowlineData?.users || [];
    const pagination = dowlineData?.pagination;

    const filteredUsers = users.filter(u => 
        u.firstName.toLowerCase().includes(search.toLowerCase()) || 
        u.email.toLowerCase().includes(search.toLowerCase()) ||
        (u.referralCode && u.referralCode.toLowerCase().includes(search.toLowerCase()))
    );

    const StatCard = ({ label, value, icon, color }) => (
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl ${color} flex items-center justify-center`}>
                {icon}
            </div>
            <div>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">{label}</p>
                <p className="text-xl font-poppins font-bold text-gray-900">{value}</p>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen flex bg-gray-50 text-gray-800">
            {!isMobile && <Sidebar activeMenu="IB Dashboard" />}

            <main
                className={`flex-1 overflow-y-auto transition-all duration-300 ${
                    isMobile
                    ? "pt-14 p-4"
                    : sidebarExpanded
                    ? "ml-[280px] p-6"
                    : "ml-[64px] p-6"
                }`}
            >
                {!isMobile && (
                    <NavbarClient title="Partner Network" subtitle="Understand your organizational structure and downline growth" />
                )}

                <div className="max-w-7xl mx-auto w-full space-y-8 pb-12 animate-in fade-in duration-700">
                    {/* Breadcrumbs & View Toggle */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <button 
                            onClick={() => navigate('/ib')}
                            className="group flex items-center gap-2 text-xs font-bold text-gray-400 hover:text-blue-600 transition-all uppercase tracking-widest"
                        >
                            <ChevronLeft size={18} className="translate-x-0 group-hover:-translate-x-1 transition-transform" /> 
                            Back to Dashboard
                        </button>

                        <div className="inline-flex p-1 bg-white border border-gray-200 rounded-2xl shadow-sm">
                            <button 
                                onClick={() => setView('tree')}
                                className={`px-6 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${view === 'tree' ? 'bg-blue-600 text-white shadow-lg shadow-blue-200' : 'text-gray-500 hover:bg-gray-50'}`}
                            >
                                <Grid size={14} /> Tree View
                            </button>
                            <button 
                                onClick={() => setView('list')}
                                className={`px-6 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${view === 'list' ? 'bg-blue-600 text-white shadow-lg shadow-blue-200' : 'text-gray-500 hover:bg-gray-50'}`}
                            >
                                <List size={14} /> Full List
                            </button>
                        </div>
                    </div>

                    {/* Quick Stats Banner */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <StatCard 
                            label="Total Partners" 
                            value={referral?.totalReferrals || 0} 
                            icon={<Users className="text-blue-600" size={20} />} 
                            color="bg-blue-50"
                        />
                        <StatCard 
                            label="Direct Referrals" 
                            value={referral?.directReferrals || 0} 
                            icon={<UserCheck className="text-emerald-600" size={20} />} 
                            color="bg-emerald-50"
                        />
                        <StatCard 
                            label="Network Depth" 
                            value={`${referral?.ibLevel || 1} Levels`} 
                            icon={<Layers className="text-purple-600" size={20} />} 
                            color="bg-purple-50"
                        />
                        <StatCard 
                            label="Partner Status" 
                            value={referral?.ibStatus || 'PENDING'} 
                            icon={<Shield className="text-orange-600" size={20} />} 
                            color="bg-orange-50"
                        />
                    </div>

                    {/* Search & Filters */}
                    <div className="bg-white rounded-3xl border border-gray-100 p-2 shadow-sm flex flex-col lg:flex-row items-center gap-2 sticky top-0 z-20">
                        <div className="flex-1 w-full relative group">
                            <Search size={18} className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-blue-500 transition-colors" />
                            <input 
                                type="text"
                                placeholder="Search by name, email or partner code..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full pl-14 pr-6 py-4 bg-transparent rounded-2xl text-sm font-semibold text-gray-700 placeholder:text-gray-300 focus:outline-none transition-all"
                            />
                        </div>

                        <div className="flex items-center gap-2 w-full lg:w-auto p-1">
                            <div className="flex items-center gap-3 bg-gray-50 rounded-2xl px-5 py-3 hover:bg-gray-100 transition-colors border border-transparent hover:border-gray-200">
                                <Filter size={14} className="text-gray-400" />
                                <select 
                                    value={levelFilter}
                                    onChange={(e) => {
                                        setLevelFilter(e.target.value);
                                        setPage(1);
                                    }}
                                    className="bg-transparent text-[11px] font-bold text-gray-900 focus:outline-none cursor-pointer uppercase tracking-wider"
                                >
                                    <option value="all">Every Level</option>
                                    <option value="1">Direct (L1)</option>
                                    <option value="2">Level 2</option>
                                    <option value="3">Level 3</option>
                                    <option value="4">Level 4</option>
                                    <option value="5">Level 5</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Content View */}
                    <div className="relative min-h-[600px]">
                        {view === 'tree' ? (
                            <div className="bg-white rounded-3xl border border-gray-100 shadow-xl shadow-gray-100/50 overflow-hidden min-h-[650px] relative">
                                <DownlineTree />
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div className="bg-white rounded-3xl border border-gray-100 shadow-xl shadow-gray-100/50 overflow-hidden overflow-x-auto">
                                    <table className="w-full border-collapse">
                                        <thead>
                                            <tr className="bg-gray-50/50 text-left border-b border-gray-100">
                                                <th className="px-8 py-5 text-[10px] font-bold text-gray-400 uppercase tracking-widest w-16">#</th>
                                                <th className="px-8 py-5 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Partner Identity</th>
                                                <th className="px-8 py-5 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Hierarchy</th>
                                                <th className="px-8 py-5 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Traded Lots</th>
                                                <th className="px-8 py-5 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Total Earnings</th>
                                                <th className="px-8 py-5 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Joined</th>
                                                <th className="px-8 py-5" />
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50">
                                            {listLoading ? (
                                                <tr>
                                                    <td colSpan="7" className="py-24 text-center">
                                                        <Loader2 className="animate-spin text-blue-600 mx-auto mb-4" size={48} />
                                                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest font-manrope">Detecting Partner Data...</p>
                                                    </td>
                                                </tr>
                                            ) : filteredUsers.length === 0 ? (
                                                <tr>
                                                    <td colSpan="7" className="py-24 text-center space-y-6">
                                                        <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto">
                                                            <Users size={32} className="text-gray-200" />
                                                        </div>
                                                        <div className="max-w-xs mx-auto">
                                                            <p className="text-base font-bold text-gray-900">No partners detected</p>
                                                            <p className="text-sm text-gray-400 mt-2">We couldn't find any partners matching your current selection criteria.</p>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ) : (
                                                filteredUsers.map((client, idx) => (
                                                    <tr key={client._id} className="group hover:bg-gray-50/80 transition-colors">
                                                        <td className="px-8 py-6">
                                                            <span className="text-xs font-mono font-bold text-gray-300">{(page - 1) * 10 + idx + 1}</span>
                                                        </td>
                                                        <td className="px-8 py-6">
                                                            <div className="flex items-center gap-4">
                                                                <div className="w-11 h-11 bg-gradient-to-br from-gray-800 to-gray-900 shadow-lg shadow-gray-200 text-white rounded-2xl flex items-center justify-center font-bold text-sm uppercase">
                                                                    {client.firstName.charAt(0)}
                                                                </div>
                                                                <div className="flex flex-col">
                                                                    <p className="text-sm font-bold text-gray-900 group-hover:text-blue-600 transition-colors">{client.firstName} {client.lastName || ''}</p>
                                                                    <div className="flex items-center gap-1.5 text-[10px] text-gray-400 font-bold lowercase tracking-tight">
                                                                        {client.email}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-8 py-6">
                                                            <div className="flex flex-col gap-1">
                                                                <span className="inline-flex items-center px-2.5 py-1 bg-blue-50 text-blue-700 text-[10px] font-bold rounded-lg uppercase w-fit">
                                                                    Level {client.ibLevel}
                                                                </span>
                                                                <span className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase ${client.ibStatus === 'ACTIVE' ? 'text-emerald-600' : 'text-amber-500'}`}>
                                                                    <div className={`w-1 h-1 rounded-full ${client.ibStatus === 'ACTIVE' ? 'bg-emerald-600' : 'bg-amber-500'}`} />
                                                                    {client.ibStatus || 'CLIENT'}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="px-8 py-6">
                                                            <div className="flex items-center gap-2">
                                                                <TrendingUp className="text-gray-300" size={14} />
                                                                <span className="text-sm font-poppins font-bold text-gray-600">{(client.stats?.totalVolume || 0).toLocaleString()}</span>
                                                            </div>
                                                        </td>
                                                        <td className="px-8 py-6">
                                                            <div className="flex items-center gap-2 text-emerald-600">
                                                                <DollarSign size={14} />
                                                                <span className="text-sm font-poppins font-bold">${(client.stats?.totalCommission || 0).toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
                                                            </div>
                                                        </td>
                                                        <td className="px-8 py-6">
                                                            <div className="flex flex-col">
                                                                <p className="text-xs font-bold text-gray-600">{format(new Date(client.createdAt), 'MMM dd, yyyy')}</p>
                                                                <p className="text-[9px] text-gray-300 font-bold uppercase tracking-widest">{format(new Date(client.createdAt), 'hh:mm a')}</p>
                                                            </div>
                                                        </td>
                                                        <td className="px-8 py-6 text-right">
                                                            <button className="p-2.5 bg-gray-50 rounded-xl text-gray-300 hover:text-blue-600 hover:bg-blue-50 transition-all border border-transparent hover:border-blue-100">
                                                                <ArrowUpRight size={18} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                
                                {/* Professional Pagination */}
                                {pagination && pagination.pages > 1 && (
                                    <div className="px-8 py-6 bg-white rounded-3xl border border-gray-100 shadow-sm flex flex-col sm:flex-row justify-between items-center gap-4">
                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em]">Showing Results {((page-1)*10)+1} - {Math.min(page*10, pagination.total)} of {pagination.total}</p>
                                        <div className="flex items-center gap-3">
                                            <button 
                                                onClick={() => setPage(p => Math.max(1, p - 1))}
                                                disabled={page === 1}
                                                className="px-6 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-sm"
                                            >
                                                Previous
                                            </button>
                                            <div className="flex items-center gap-2">
                                                {[...Array(pagination.pages)].map((_, i) => (
                                                    <button 
                                                        key={i}
                                                        onClick={() => setPage(i + 1)}
                                                        className={`w-10 h-10 rounded-xl text-xs font-bold transition-all ${page === i + 1 ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' : 'text-gray-400 hover:bg-gray-50'}`}
                                                    >
                                                        {i + 1}
                                                    </button>
                                                ))}
                                            </div>
                                            <button 
                                                onClick={() => setPage(p => Math.min(pagination.pages, p + 1))}
                                                disabled={page === pagination.pages}
                                                className="px-6 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-sm"
                                            >
                                                Next
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
};

export default DownlinePage;
