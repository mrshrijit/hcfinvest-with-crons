import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ibApi } from '../api/ibApi';
import EarningsChart from '../components/EarningsChart';
import ReferralChart from '../components/ReferralChart';
import PerformanceCards from '../components/PerformanceCards';
import { 
    LayoutDashboard, 
    ArrowLeft, 
    Calendar, 
    ChevronDown, 
    Info,
    RefreshCw,
    Zap,
    BarChart3,
    TrendingUp,
    Users,
    Activity,
    Loader2,
    ChevronLeft
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../../../context/ThemeContext';
import Sidebar from '../../../components/Sidebar';
import NavbarClient from '../../../components/NavbarClient';
import { useSidebar } from '../../../context/SidebarContext';

const AnalyticsPage = () => {
    const navigate = useNavigate();
    const { isDarkMode } = useTheme();
    const { sidebarExpanded } = useSidebar();
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const [days, setDays] = useState(30);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Fetch IB Status
    const { data: referral, isLoading: refLoading } = useQuery({
        queryKey: ['ib', 'referral'],
        queryFn: ibApi.getMyReferralInfo
    });

    useEffect(() => {
        if (!refLoading && (!referral?.isIB || !referral?.referralCode)) {
            navigate('/ib');
        }
    }, [referral, refLoading, navigate]);

    const { data: earnings, isLoading: earningsLoading, refetch: refetchEarnings } = useQuery({
        queryKey: ['ib', 'analytics', 'earnings', days],
        queryFn: () => ibApi.getEarningsAnalytics({ days }),
        enabled: referral?.isIB && !!referral?.referralCode
    });

    const { data: referrals, isLoading: referralsLoading, refetch: refetchReferrals } = useQuery({
        queryKey: ['ib', 'analytics', 'referrals', days],
        queryFn: () => ibApi.getReferralAnalytics({ days }),
        enabled: referral?.isIB && !!referral?.referralCode
    });

    const { data: performance, isLoading: performanceLoading, refetch: refetchPerformance } = useQuery({
        queryKey: ['ib', 'analytics', 'performance'],
        queryFn: ibApi.getPerformanceAnalytics,
        enabled: referral?.isIB && !!referral?.referralCode
    });

    const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useQuery({
        queryKey: ['ib', 'stats'],
        queryFn: ibApi.getMyStats, // Assuming this is the correct method name in ibApi
        enabled: referral?.isIB && !!referral?.referralCode
    });

    const handleRefresh = () => {
        refetchEarnings();
        refetchReferrals();
        refetchPerformance();
        refetchStats();
    };

    const isLoading = earningsLoading || referralsLoading || performanceLoading || statsLoading;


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
                    <NavbarClient title="Performance Analytics" subtitle="Analyze your network growth and revenue trends" />
                )}

                <div className="max-w-7xl mx-auto w-full space-y-6 pb-12 animate-in fade-in duration-700">
                    {/* Header Controls */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <button 
                            onClick={() => navigate('/ib')}
                            className="flex items-center gap-2 text-sm font-bold text-gray-400 hover:text-blue-600 transition-colors uppercase tracking-wider"
                        >
                            <ChevronLeft size={20} /> Back to Dashboard
                        </button>

                        <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1.5 p-1 bg-white border border-gray-200 rounded-xl shadow-sm">
                                {[7, 14, 30, 90].map((d) => (
                                    <button 
                                        key={d}
                                        onClick={() => setDays(d)}
                                        className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${days === d ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-gray-900'}`}
                                    >
                                        {d}D
                                    </button>
                                ))}
                            </div>
                            <button 
                                onClick={handleRefresh}
                                className="w-[44px] h-[44px] flex items-center justify-center rounded-xl bg-white border border-gray-200 text-gray-400 hover:text-blue-600 transition-all shadow-sm active:scale-95"
                            >
                                <RefreshCw size={18} className={isLoading ? 'animate-spin' : ''} />
                            </button>
                        </div>
                    </div>

                    {/* Quick Stats Banner (Realtime Data) */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Network Volume</p>
                            <div className="flex items-end gap-2">
                                <p className="font-poppins text-2xl font-bold text-gray-900">{(stats?.data?.totalVolume || 0).toLocaleString()} Lots</p>
                                <p className="text-[10px] bg-blue-50 text-blue-600 font-bold px-2 py-0.5 rounded-md mb-1">Lifetime</p>
                            </div>
                        </div>
                        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Top Instrument</p>
                            <div className="flex items-end gap-2">
                                <p className="font-poppins text-2xl font-bold text-gray-900">{performance?.data?.topSymbols?.[0]?._id || 'N/A'}</p>
                                <div className="text-[10px] bg-emerald-50 text-emerald-600 font-bold px-2 py-0.5 rounded-md mb-1">Primary</div>
                            </div>
                        </div>
                        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Network Scaling</p>
                            <div className="flex items-end gap-2">
                                <p className="font-poppins text-2xl font-bold text-gray-900">
                                    {stats?.data?.totalReferrals > 0 ? (stats.data.totalReferrals / (stats.data.directReferrals || 1)).toFixed(1) : '1.0'}x
                                </p>
                                <p className="text-[10px] text-gray-400 font-bold mb-1 ml-1 uppercase tracking-tighter">Multiplier</p>
                            </div>
                        </div>
                    </div>

                    {/* Chart Visualizations */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* Revenue Flow */}
                        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                            <div className="flex items-center justify-between mb-6 pb-3 border-b border-gray-50">
                                <h3 className="font-poppins text-base font-bold text-gray-900 flex items-center gap-2">
                                    <TrendingUp size={18} className="text-blue-600" /> Revenue Flow
                                </h3>
                                <Info size={14} className="text-gray-300 cursor-help" />
                            </div>
                            <div className="h-[300px]">
                                {earningsLoading ? (
                                    <div className="h-full flex items-center justify-center">
                                        <Loader2 className="animate-spin text-gray-200" size={32} />
                                    </div>
                                ) : (
                                    <EarningsChart data={earnings?.data} />
                                )}
                            </div>
                        </div>

                        {/* Partner Acquisition */}
                        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                            <div className="flex items-center justify-between mb-6 pb-3 border-b border-gray-50">
                                <h3 className="font-poppins text-base font-bold text-gray-900 flex items-center gap-2">
                                    <Users size={18} className="text-emerald-600" /> Network Acquisition
                                </h3>
                                <Info size={14} className="text-gray-300 cursor-help" />
                            </div>
                            <div className="h-[300px]">
                                {referralsLoading ? (
                                    <div className="h-full flex items-center justify-center">
                                        <Loader2 className="animate-spin text-gray-200" size={32} />
                                    </div>
                                ) : (
                                    <ReferralChart data={referrals?.data} />
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Multi-Tier Breakdown */}
                    <div className="space-y-6 pt-4">
                        <div className="flex items-center gap-3">
                            <div className="w-1.5 h-6 bg-blue-600 rounded-full" />
                            <h3 className="font-poppins text-lg font-bold text-gray-900">Network Hierarchy Breakdown</h3>
                        </div>
                        
                        {performanceLoading ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                {[1,2,3,4].map(i => (
                                    <div key={i} className="h-44 rounded-2xl bg-white border border-gray-100 animate-pulse" />
                                ))}
                            </div>
                        ) : (
                            <PerformanceCards performance={performance?.data} />
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
};

export default AnalyticsPage;
