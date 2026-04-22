import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ibApi } from '../api/ibApi';
import DownlineTree from '../components/DownlineTree';
import { 
    Users, 
    ArrowLeft, 
    Search, 
    Filter, 
    Grid, 
    List, 
    MoreVertical,
    Mail,
    Calendar,
    ChevronRight,
    Loader2,
    Activity,
    Shield,
    ChevronLeft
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
    const [view, setView] = useState('tree'); // 'list' or 'tree'
    const [search, setSearch] = useState('');
    const [levelFilter, setLevelFilter] = useState('all');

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

    // List view Query
    const { data: listData, isLoading: listLoading } = useQuery({
        queryKey: ['ib', 'downline', 'list', levelFilter],
        queryFn: ({ queryKey }) => {
            const lvl = queryKey[3];
            return ibApi.getDownline({ level: lvl === 'all' ? null : lvl });
        },
        enabled: view === 'list' && referral?.isIB && !!referral?.referralCode
    });

    const clients = listData?.clients || [];

    const filteredClients = clients.filter(c => 
        c.firstName.toLowerCase().includes(search.toLowerCase()) || 
        c.email.toLowerCase().includes(search.toLowerCase()) ||
        (c.referralCode && c.referralCode.toLowerCase().includes(search.toLowerCase()))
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

                <div className="max-w-7xl mx-auto w-full space-y-6 pb-12 animate-in fade-in duration-700">
                    {/* Header Controls */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <button 
                            onClick={() => navigate('/ib')}
                            className="flex items-center gap-2 text-sm font-bold text-gray-400 hover:text-blue-600 transition-colors uppercase tracking-wider"
                        >
                            <ChevronLeft size={20} /> Back to Dashboard
                        </button>

                        <div className="flex items-center gap-1.5 p-1 bg-white border border-gray-200 rounded-xl shadow-sm">
                            <button 
                                onClick={() => setView('tree')}
                                className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-xs font-bold transition-all ${view === 'tree' ? 'bg-blue-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-50'}`}
                            >
                                <Grid size={14} /> Hierarchy Tree
                            </button>
                            <button 
                                onClick={() => setView('list')}
                                className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-xs font-bold transition-all ${view === 'list' ? 'bg-blue-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-50'}`}
                            >
                                <List size={14} /> Full List
                            </button>
                        </div>
                    </div>

                    {/* Search & Filter Controls */}
                    <div className="bg-white rounded-2xl border border-gray-200 p-6 flex flex-col lg:flex-row items-center gap-6 shadow-sm">
                        <div className="flex-1 w-full relative">
                            <Search size={18} className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-300" />
                            <input 
                                type="text"
                                placeholder="Search by name, email or partner code..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full pl-14 pr-6 py-4 bg-gray-50 border border-gray-100 rounded-xl text-sm font-semibold text-gray-700 placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500/10 transition-all"
                            />
                        </div>

                        <div className="flex items-center gap-4 w-full lg:w-auto">
                            <div className="flex-1 lg:flex-none flex items-center gap-3 bg-gray-50 border border-gray-100 rounded-xl px-6 py-3.5">
                                <Filter size={16} className="text-gray-400" />
                                <select 
                                    value={levelFilter}
                                    onChange={(e) => setLevelFilter(e.target.value)}
                                    className="bg-transparent text-xs font-bold text-gray-900 focus:outline-none cursor-pointer uppercase tracking-tight"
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
                    <div>
                        {view === 'tree' ? (
                            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden min-h-[650px] relative">
                                <div className="absolute top-8 left-8 z-10 hidden md:flex items-center gap-2 px-3 py-1 bg-blue-50 border border-blue-100 rounded-full">
                                    <div className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                                    <span className="text-[10px] font-bold text-blue-700 uppercase tracking-widest">Live Organizational Chart</span>
                                </div>
                                <DownlineTree />
                            </div>
                        ) : (
                            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden animate-in fade-in duration-500">
                                <div className="overflow-x-auto min-h-[500px]">
                                    <table className="w-full">
                                        <thead>
                                            <tr className="bg-gray-50 text-left">
                                                <th className="px-8 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Partner Identity</th>
                                                <th className="px-8 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Hierarchy</th>
                                                <th className="px-8 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Activation</th>
                                                <th className="px-8 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Status</th>
                                                <th className="px-8 py-4" />
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50">
                                            {listLoading ? (
                                                <tr>
                                                    <td colSpan="5" className="py-32 text-center">
                                                        <Loader2 className="animate-spin text-blue-600 mx-auto mb-4" size={40} />
                                                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Syncing Partner Data...</p>
                                                    </td>
                                                </tr>
                                            ) : filteredClients.length === 0 ? (
                                                <tr>
                                                    <td colSpan="5" className="py-32 text-center space-y-4">
                                                        <Users size={48} className="text-gray-100 mx-auto" />
                                                        <div>
                                                            <p className="text-sm font-bold text-gray-900">No partners found</p>
                                                            <p className="text-xs text-gray-400 mt-1">Try broadening your search or level filters.</p>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ) : (
                                                filteredClients.map((client) => (
                                                    <tr key={client._id} className="hover:bg-gray-50/50 transition">
                                                        <td className="px-8 py-5">
                                                            <div className="flex items-center gap-4">
                                                                <div className="w-10 h-10 bg-gray-900 text-white rounded-xl flex items-center justify-center font-bold text-sm uppercase">
                                                                    {client.firstName.charAt(0)}
                                                                </div>
                                                                <div className="flex flex-col">
                                                                    <p className="text-sm font-bold text-gray-900">{client.firstName} {client.lastName || ''}</p>
                                                                    <div className="flex items-center gap-1.5 text-[10px] text-gray-400 font-semibold lowercase">
                                                                        <Mail size={12} className="text-blue-500" /> {client.email}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-8 py-5">
                                                            <span className="px-2.5 py-1 bg-blue-50 text-blue-700 text-[10px] font-bold rounded-lg uppercase">
                                                                Level {client.ibLevel || 1}
                                                            </span>
                                                        </td>
                                                        <td className="px-8 py-5">
                                                            <div className="flex flex-col">
                                                                <p className="text-sm font-semibold text-gray-900">{format(new Date(client.createdAt), 'MMM dd, yyyy')}</p>
                                                                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tight">Active since</p>
                                                            </div>
                                                        </td>
                                                        <td className="px-8 py-5">
                                                            <div className={`flex items-center gap-2 text-[10px] font-bold uppercase ${client.ibStatus === 'ACTIVE' ? 'text-emerald-600' : 'text-gray-400'}`}>
                                                                <Shield size={14} />
                                                                {client.ibStatus || 'CLIENT'}
                                                            </div>
                                                        </td>
                                                        <td className="px-8 py-5 text-right">
                                                            <button className="p-2 text-gray-300 hover:text-blue-600 transition">
                                                                <MoreVertical size={18} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                )
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <div className="px-8 py-6 bg-gray-50/50 border-t border-gray-100 flex justify-between items-center">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{filteredClients.length} partners displayed</p>
                                    <div className="flex gap-2">
                                        <button className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 opacity-40 cursor-default" disabled>Prev</button>
                                        <button className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 opacity-40 cursor-default" disabled>Next</button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
};

export default DownlinePage;
