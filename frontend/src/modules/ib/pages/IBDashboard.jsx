import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useIBStats } from '../hooks/useIBStats';
import { useIBCommissions } from '../hooks/useIBCommissions';
import WithdrawModal from '../components/WithdrawModal';
import priceStreamService from '../../../services/priceStream';
import { toast } from 'react-toastify';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ibApi } from '../api/ibApi';
import IBOnboarding from '../components/IBOnboarding';
import { Share2, History, RefreshCw, Wallet, Users, LayoutDashboard, TrendingUp, Download, ArrowUpRight, Layers, Loader2, ChevronRight } from 'lucide-react';
import { useTheme } from '../../../context/ThemeContext';
import Sidebar from '../../../components/Sidebar';
import NavbarClient from '../../../components/NavbarClient';
import { useSidebar } from '../../../context/SidebarContext';
import { format } from 'date-fns';

const IBDashboard = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { isDarkMode } = useTheme();
    const { sidebarExpanded } = useSidebar();
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const [page, setPage] = useState(1);
    const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
    const [activeTab, setActiveTab] = useState('overview'); // overview, commissions
    
    // Fetch IB Status / Referral Info
    const { data: referral, isLoading: refLoading } = useQuery({
        queryKey: ['ib', 'referral'],
        queryFn: ibApi.getMyReferralInfo,
        retry: false
    });

    const isIB = referral?.isIB || false;
    const hasCode = !!referral?.referralCode;

    const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useIBStats();
    const { data: commissionData, isLoading: commissionsLoading, refetch: refetchCommissions } = useIBCommissions({ page, limit: 10 });

    // Fetch Performance for Insight
    const { data: performance } = useQuery({
        queryKey: ['ib', 'analytics', 'performance'],
        queryFn: ibApi.getPerformanceAnalytics,
        enabled: isIB && hasCode
    });

    // Fetch weekly data for Growth
    const { data: weeklyEarnings } = useQuery({
        queryKey: ['ib', 'analytics', 'earnings', 14], // last 14 days to compare weeks
        queryFn: () => ibApi.getEarningsAnalytics({ days: 14 }),
        enabled: isIB && hasCode
    });

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        priceStreamService.connect();
        const socket = priceStreamService.socket;
        if (socket) {
            socket.on('ib:commission', (data) => {
                toast.success(`New commission: $${data.amount.toFixed(2)} from ${data.symbol}`);
                queryClient.invalidateQueries({ queryKey: ['my-ib-stats'] });
                queryClient.invalidateQueries({ queryKey: ['my-ib-commissions'] });
            });
        }
        return () => { if (socket) socket.off('ib:commission'); };
    }, [queryClient]);

    const handleRefresh = () => {
        refetchStats();
        refetchCommissions();
        queryClient.invalidateQueries({ queryKey: ['ib', 'referral'] });
        queryClient.invalidateQueries({ queryKey: ['ib', 'analytics'] });
    };

    // Calculate Realtime Metrics
    const calculateGrowth = () => {
        const rawData = weeklyEarnings?.data;
        if (!Array.isArray(rawData) || rawData.length === 0) return '0%';
        
        const today = new Date();
        const sevenDaysAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
        
        const thisWeek = rawData
            .filter(d => new Date(d.name) >= sevenDaysAgo)
            .reduce((acc, d) => acc + d.amount, 0);
            
        const lastWeek = rawData
            .filter(d => new Date(d.name) < sevenDaysAgo)
            .reduce((acc, d) => acc + d.amount, 0);

        if (lastWeek === 0) return thisWeek > 0 ? '+100%' : '0%';
        const growth = ((thisWeek - lastWeek) / lastWeek) * 100;
        return `${growth >= 0 ? '+' : ''}${growth.toFixed(1)}%`;
    };

    const getAvgCommission = () => {
        const s = stats?.data;
        if (!s?.totalVolume || s?.totalVolume === 0) return '$0.00';
        return `$${(s.totalEarned / s.totalVolume).toFixed(2)}`;
    };

    const getTopSymbolInfo = () => {
        const tp = performance?.data?.topSymbols;
        if (!Array.isArray(tp) || tp.length === 0) return { symbol: 'Forex', insight: 'Expand your reach by referring more active traders to your network.' };
        const top = tp[0];
        return {
            symbol: top._id,
            insight: `Your network is most active in ${top._id}. Consider focusing recruitment efforts on ${top._id.includes('USD') ? 'FX' : 'commodity'} traders.`
        };
    };


    const topInfo = getTopSymbolInfo();


    return (
        <div className="min-h-screen flex bg-gray-50 text-gray-800">
            {!isMobile && <Sidebar activeMenu="IB Dashboard" />}

            {/* Main Content */}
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
                    <NavbarClient title="IB Dashboard" subtitle="Manage your referrals and track your earnings" />
                )}

                <div className="max-w-7xl mx-auto w-full">
                    {refLoading ? (
                        <div className="flex flex-col items-center justify-center py-48 gap-4 animate-in fade-in duration-500">
                            <Loader2 className="animate-spin text-blue-600" size={40} />
                            <p className="text-sm font-semibold text-gray-400 font-manrope uppercase tracking-widest">Loading Dashboard</p>
                        </div>
                    ) : (!isIB || !hasCode) ? (
                        <IBOnboarding 
                            status={referral?.applicationStatus || 'NOT_APPLIED'} 
                            onRefresh={handleRefresh}
                        />
                    ) : (
                        <div className="animate-in fade-in duration-700 space-y-6">
                            {/* Action Bar */}
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                <div className="flex items-center gap-3">
                                     <button
                                        onClick={() => navigate('/ib/referral')}
                                        className="flex items-center gap-2 px-6 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 transition shadow-sm"
                                    >
                                        <Share2 size={16} /> Referral Code
                                    </button>
                                     <button
                                        onClick={() => navigate('/ib/downline')}
                                        className="flex items-center gap-2 px-6 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 transition shadow-sm"
                                    >
                                        <Users size={16} /> Partner Network
                                    </button>
                                </div>
                                <div className="flex items-center gap-3 w-full sm:w-auto">
                                    <button
                                        onClick={handleRefresh}
                                        className="p-2.5 bg-white border border-gray-200 rounded-xl text-gray-400 hover:text-blue-600 transition shadow-sm"
                                    >
                                        <RefreshCw size={20} className={statsLoading || commissionsLoading ? 'animate-spin' : ''} />
                                    </button>
                                    <button
                                        onClick={() => setIsWithdrawOpen(true)}
                                        className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-8 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition shadow-md shadow-blue-100"
                                    >
                                        <Wallet size={16} /> Withdraw
                                    </button>
                                </div>
                            </div>

                            {/* Stats Overview */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                {[
                                    { label: 'Available Balance', value: `$${(stats?.balance || 0).toLocaleString(undefined, {minimumFractionDigits: 2})}`, icon: <Wallet className="text-blue-600" size={20} />, color: 'bg-blue-50' },
                                    { label: 'Total Earnings', value: `$${(stats?.totalEarned || 0).toLocaleString(undefined, {minimumFractionDigits: 2})}`, icon: <TrendingUp className="text-emerald-600" size={20} />, color: 'bg-emerald-50' },
                                    { label: 'Direct Partners', value: stats?.directReferrals || 0, icon: <Users className="text-orange-600" size={20} />, color: 'bg-orange-50' },
                                    { label: 'Network Size', value: stats?.totalReferrals || 0, icon: <Layers className="text-purple-600" size={20} />, color: 'bg-purple-50' }
                                ].map((item, i) => (
                                    <div key={i} className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm flex flex-col justify-between">
                                        <div className="flex justify-between items-start mb-4">
                                            <div className={`${item.color} w-10 h-10 rounded-xl flex items-center justify-center`}>
                                                {item.icon}
                                            </div>
                                            {item.label === 'Direct Partners' && stats?.businessTier && (
                                                <span className="px-2 py-1 bg-gray-50 border border-gray-100 rounded-lg text-[10px] font-bold uppercase tracking-widest" style={{ color: stats.tierColor }}>
                                                    {stats.businessTier} Rank
                                                </span>
                                            )}
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">{item.label}</p>
                                            <p className="font-poppins text-2xl font-bold text-gray-900">{item.value}</p>
                                        </div>
                                    </div>
                    ))}
                </div>


                            {/* Main Content Area */}
                            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                                <div className="p-1.5 flex gap-1 bg-gray-50">
                                    <button
                                        onClick={() => setActiveTab('overview')}
                                        className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                                            activeTab === 'overview' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                                        }`}
                                    >
                                        <LayoutDashboard size={16} /> Account Overview
                                    </button>
                                    <button
                                        onClick={() => setActiveTab('commissions')}
                                        className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                                            activeTab === 'commissions' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                                        }`}
                                    >
                                        <History size={16} /> Earnings History
                                    </button>
                                </div>

                                <div className="min-h-[450px]">
                                    {activeTab === 'overview' && (
                                        <div className="p-8">
                                            <div className="flex items-center justify-between mb-8">
                                                <h3 className="font-poppins text-lg font-bold text-gray-900">Performance Metrics</h3>
                                                <button onClick={() => navigate('/ib/analytics')} className="text-blue-600 text-xs font-bold uppercase tracking-widest flex items-center gap-1 hover:underline">
                                                    Full Analytics <ChevronRight size={14} />
                                                </button>
                                            </div>
                                            
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                                <div className="space-y-6">
                                                    {[
                                                        { label: 'Weekly Growth', val: calculateGrowth(), sub: 'Performance vs last 7d' },
                                                        { label: 'Avg. Commission', val: getAvgCommission(), sub: 'Earnings per lot' },
                                                        { label: 'Active Status', val: referral?.ibStatus === 'ACTIVE' ? 'Verified' : 'Pending', sub: 'Compliance status' }
                                                    ].map((m, i) => (
                                                        <div key={i} className="flex items-center justify-between pb-6 border-b border-gray-50 last:border-0 last:pb-0">
                                                            <div>
                                                                 <p className="text-sm font-bold text-gray-900">{m.label}</p>
                                                                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{m.sub}</p>
                                                            </div>
                                                            <p className={`text-lg font-bold font-poppins ${m.val.startsWith('-') ? 'text-rose-500' : 'text-emerald-600'}`}>{m.val}</p>
                                                        </div>
                                                    ))}
                                                </div>
                                                <div className="bg-gray-50 rounded-2xl p-8 flex flex-col items-center justify-center text-center space-y-4 border border-gray-100">
                                                    <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center shadow-sm text-blue-600 font-bold">
                                                        {topInfo.symbol.slice(0, 3)}
                                                    </div>
                                                    <div>
                                                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Market Insight</p>
                                                        <p className="text-sm font-bold text-gray-900">{topInfo.symbol} Volume Spike</p>
                                                        <p className="text-xs text-gray-400 leading-relaxed mt-2">{topInfo.insight}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {activeTab === 'commissions' && (
                                        <div className="animate-in fade-in duration-500">
                                            {commissionsLoading ? (
                                                <div className="flex flex-col items-center justify-center py-32 gap-3 text-gray-400">
                                                    <Loader2 className="animate-spin" size={32} />
                                                    <p className="text-xs font-bold uppercase tracking-wider">Syncing Ledger</p>
                                                </div>
                                            ) : (!commissionData?.commissions?.length) ? (
                                                <div className="text-center py-32 space-y-4">
                                                    <History size={48} className="text-gray-100 mx-auto" />
                                                    <p className="text-sm font-bold text-gray-400 uppercase tracking-widest font-manrope">No entries found in history</p>
                                                </div>
                                            ) : (
                                                <div className="overflow-x-auto">
                                                    <table className="w-full">
                                                        <thead>
                                                            <tr className="bg-gray-50 text-left">
                                                                <th className="py-4 px-8 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Date</th>
                                                                <th className="py-4 px-8 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Description</th>
                                                                <th className="py-4 px-8 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Partner Info</th>
                                                                <th className="py-4 px-8 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Hierarchy</th>
                                                                <th className="py-4 px-8 text-[10px] font-bold text-gray-400 uppercase tracking-widest text-right">Credit</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-gray-50">
                                                            {commissionData.commissions.map((c) => (
                                                                <tr key={c._id} className="hover:bg-gray-50/50 transition">
                                                                    <td className="py-4 px-8 whitespace-nowrap">
                                                                        <div className="flex flex-col">
                                                                            <span className="text-sm font-semibold text-gray-900">{format(new Date(c.createdAt), 'MMM dd, yyyy')}</span>
                                                                            <span className="text-[10px] text-gray-400 font-mono">{format(new Date(c.createdAt), 'HH:mm:ss')}</span>
                                                                        </div>
                                                                    </td>
                                                                    <td className="py-4 px-8">
                                                                        <div className="flex flex-col">
                                                                            <span className="text-sm font-bold text-blue-600">{c.symbol}</span>
                                                                            <span className="text-[10px] text-gray-400 font-mono">TID: {c.tradeId}</span>
                                                                        </div>
                                                                    </td>
                                                                    <td className="py-4 px-8">
                                                                        <div className="flex items-center gap-3">
                                                                            <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center font-bold text-[10px] text-gray-500 uppercase">{c.traderId?.firstName?.charAt(0) || 'U'}</div>
                                                                            <span className="text-sm font-medium text-gray-700">{c.traderId?.firstName || 'Trading Account'}</span>
                                                                        </div>
                                                                    </td>
                                                                    <td className="py-4 px-8">
                                                                        <span className="px-2.5 py-1 bg-gray-100 text-gray-600 text-[10px] font-bold rounded-lg uppercase tracking-tight">Level {c.level}</span>
                                                                    </td>
                                                                    <td className="py-4 px-8 text-right font-poppins font-bold text-emerald-600">
                                                                        +${c.amount.toFixed(2)}
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                    
                                                    {commissionData?.pagination && commissionData.pagination.pages > 1 && (
                                                        <div className="p-6 bg-gray-50/50 flex items-center justify-between border-t border-gray-100">
                                                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Showing {page} of {commissionData.pagination.pages}</p>
                                                            <div className="flex gap-2">
                                                                <button 
                                                                    onClick={() => setPage(p => Math.max(1, p - 1))}
                                                                    disabled={page === 1}
                                                                    className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-all shadow-sm"
                                                                >
                                                                    Prev
                                                                </button>
                                                                <button 
                                                                    onClick={() => setPage(p => Math.min(commissionData.pagination.pages, p + 1))}
                                                                    disabled={page === commissionData.pagination.pages}
                                                                    className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-all shadow-sm"
                                                                >
                                                                    Next
                                                                </button>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <WithdrawModal 
                    isOpen={isWithdrawOpen}
                    onClose={() => setIsWithdrawOpen(false)}
                    availableBalance={stats?.balance || 0}
                />
            </main>
        </div>
    );
};

export default IBDashboard;
