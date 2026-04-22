import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ibApi } from '../api/ibApi';
import { 
    History, 
    ArrowLeft, 
    ArrowUpRight, 
    ArrowDownRight, 
    Calendar, 
    Search, 
    Filter, 
    Download,
    Layers,
    Clock,
    CheckCircle2,
    XCircle,
    Loader2,
    Banknote,
    RefreshCw,
    TrendingUp,
    ChevronLeft
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useTheme } from '../../../context/ThemeContext';
import Sidebar from '../../../components/Sidebar';
import NavbarClient from '../../../components/NavbarClient';
import { useSidebar } from '../../../context/SidebarContext';
import { keepPreviousData } from '@tanstack/react-query';

const TransactionsPage = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { isDarkMode } = useTheme();
    const { sidebarExpanded } = useSidebar();
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const [tab, setTab] = useState('COMMISSION'); // 'COMMISSION' or 'WITHDRAWAL'
    const [page, setPage] = useState(1);
    const [dateRange, setDateRange] = useState({ start: '', end: '' });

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

    const { data: txData, isLoading, refetch } = useQuery({
        queryKey: ['ib', 'transactions', tab, page, dateRange],
        queryFn: () => ibApi.getTransactions({ 
            type: tab, 
            page, 
            startDate: dateRange.start, 
            endDate: dateRange.end 
        }),
        placeholderData: keepPreviousData,
        enabled: referral?.isIB && !!referral?.referralCode
    });

    const handleTabChange = (newTab) => {
        setTab(newTab);
        setPage(1);
    };

    const handleRefresh = () => {
        refetch();
    };

    const items = txData?.items || [];
    const pagination = txData?.pagination || {};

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
                    <NavbarClient title="Financial Ledger" subtitle="Detailed audit of your earnings and settlement history" />
                )}

                <div className="max-w-7xl mx-auto w-full space-y-6 pb-12 animate-in fade-in duration-700">
                    {/* Header \& Switching */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <button 
                            onClick={() => navigate('/ib')}
                            className="flex items-center gap-2 text-sm font-bold text-gray-400 hover:text-blue-600 transition-colors uppercase tracking-wider"
                        >
                            <ChevronLeft size={20} /> Back to Dashboard
                        </button>

                        <div className="flex items-center gap-1.5 p-1 bg-white border border-gray-200 rounded-xl shadow-sm">
                            <button 
                                onClick={() => handleTabChange('COMMISSION')}
                                className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-xs font-bold transition-all ${tab === 'COMMISSION' ? 'bg-blue-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-50'}`}
                            >
                                <ArrowUpRight size={14} /> Commissions
                            </button>
                            <button 
                                onClick={() => handleTabChange('WITHDRAWAL')}
                                className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-xs font-bold transition-all ${tab === 'WITHDRAWAL' ? 'bg-blue-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-50'}`}
                            >
                                <ArrowDownRight size={14} /> Withdrawals
                            </button>
                        </div>
                    </div>

                    {/* Filter Section */}
                    <div className="bg-white rounded-2xl border border-gray-200 p-6 flex flex-col lg:flex-row items-center justify-between gap-6 shadow-sm">
                        <div className="flex flex-wrap items-center gap-6 w-full lg:w-auto">
                            <div className="space-y-1.5 flex-1 min-w-[200px]">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Period Start</label>
                                <div className="relative">
                                    <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                                    <input 
                                        type="date" 
                                        value={dateRange.start}
                                        onChange={(e) => { setDateRange(prev => ({ ...prev, start: e.target.value })); setPage(1); }}
                                        className="w-full bg-gray-50 border border-gray-100 rounded-xl pl-12 pr-4 py-3 text-sm font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/10 transition-all"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1.5 flex-1 min-w-[200px]">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Period End</label>
                                <div className="relative">
                                    <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                                    <input 
                                        type="date" 
                                        value={dateRange.end}
                                        onChange={(e) => { setDateRange(prev => ({ ...prev, end: e.target.value })); setPage(1); }}
                                        className="w-full bg-gray-50 border border-gray-100 rounded-xl pl-12 pr-4 py-3 text-sm font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/10 transition-all"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 w-full lg:w-auto">
                            <button 
                                onClick={handleRefresh}
                                className="w-[52px] h-[52px] flex items-center justify-center rounded-xl bg-white border border-gray-200 text-gray-400 hover:text-blue-600 transition-all shadow-sm active:scale-95"
                            >
                                <RefreshCw size={20} className={isLoading ? 'animate-spin' : ''} />
                            </button>
                            <button className="flex-1 lg:flex-none flex items-center justify-center gap-3 px-8 py-3.5 bg-gray-900 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-black transition-all shadow-lg active:scale-95">
                                <Download size={16} /> Export
                            </button>
                        </div>
                    </div>

                    {/* Table View */}
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                        <div className="overflow-x-auto min-h-[500px]">
                            {isLoading ? (
                                <div className="flex flex-col items-center justify-center py-48 gap-3 text-gray-400">
                                    <Loader2 className="animate-spin" size={40} />
                                    <p className="text-xs font-bold uppercase tracking-widest">Fetching Ledger</p>
                                </div>
                            ) : items.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-48 gap-4 text-center">
                                    <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center text-gray-200">
                                        <History size={32} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-gray-900">No records found</p>
                                        <p className="text-xs text-gray-400 mt-1">Try adjusting your filters or date range.</p>
                                    </div>
                                </div>
                            ) : (
                                <table className="w-full">
                                    <thead>
                                        <tr className="bg-gray-50 text-left">
                                            <th className="px-8 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                                                {tab === 'COMMISSION' ? 'Market info' : 'Identity'}
                                            </th>
                                            <th className="px-8 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                                                {tab === 'COMMISSION' ? 'Partner level' : 'Status'}
                                            </th>
                                            <th className="px-8 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Settled Date</th>
                                            <th className="px-8 py-4 text-right text-[10px] font-bold text-gray-400 uppercase tracking-widest">Amount (USD)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {items.map((tx) => (
                                            <tr key={tx._id} className="hover:bg-gray-50/50 transition">
                                                <td className="px-8 py-5">
                                                    {tab === 'COMMISSION' ? (
                                                        <div className="flex flex-col">
                                                            <span className="text-sm font-bold text-gray-900 flex items-center gap-2">
                                                                <TrendingUp size={14} className="text-blue-600" />
                                                                {tx.symbol}
                                                            </span>
                                                            <span className="text-[10px] text-gray-400 font-semibold">{tx.traderId?.firstName || 'Trading Account'}</span>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-8 h-8 rounded-lg bg-gray-900 text-white flex items-center justify-center">
                                                                <Banknote size={18} />
                                                            </div>
                                                            <div className="flex flex-col">
                                                                <span className="text-sm font-bold text-gray-900">Withdrawal</span>
                                                                <span className="text-[10px] text-gray-400 font-mono">ID: {tx._id.slice(-8).toUpperCase()}</span>
                                                            </div>
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-8 py-5">
                                                    {tab === 'COMMISSION' ? (
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-100 text-gray-600 text-[10px] font-bold rounded-lg uppercase">
                                                            Level {tx.level}
                                                        </span>
                                                    ) : (
                                                        <span className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase ${
                                                            tx.status === 'SUCCESS' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
                                                        }`}>
                                                            {tx.status === 'SUCCESS' ? <CheckCircle2 size={13} /> : <Clock size={13} />}
                                                            {tx.status}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-8 py-5">
                                                    <div className="flex flex-col">
                                                        <span className="text-sm font-semibold text-gray-900">{format(new Date(tx.createdAt), 'MMM dd, yyyy')}</span>
                                                        <span className="text-[10px] text-gray-400 font-mono">{format(new Date(tx.createdAt), 'HH:mm:ss')}</span>
                                                    </div>
                                                </td>
                                                <td className="px-8 py-5 text-right font-poppins font-bold">
                                                    <span className={tab === 'COMMISSION' ? 'text-emerald-600' : 'text-rose-500'}>
                                                        {tab === 'COMMISSION' ? '+' : '-'}${tx.amount.toLocaleString(undefined, {minimumFractionDigits: 2})}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        {/* Pagination Footer */}
                        {pagination.pages > 1 && (
                            <div className="px-8 py-6 bg-gray-50/50 border-t border-gray-100 flex items-center justify-between">
                                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                                    Displaying {page} of {pagination.pages}
                                </p>
                                <div className="flex gap-2">
                                    <button 
                                        onClick={() => setPage(p => Math.max(1, p - 1))}
                                        disabled={page === 1}
                                        className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-all shadow-sm"
                                    >
                                        Previous
                                    </button>
                                    <button 
                                        onClick={() => setPage(p => Math.min(pagination.pages, p + 1))}
                                        disabled={page === pagination.pages}
                                        className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-all shadow-sm"
                                    >
                                        Next
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
};

export default TransactionsPage;
