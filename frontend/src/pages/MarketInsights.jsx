// MarketInsights.jsx

import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { 
  Calendar, 
  Newspaper, 
  AlertTriangle, 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  Filter, 
  RefreshCw,
  Clock,
  ExternalLink,
  Info,
  Activity,
  ChevronDown,
  Globe
} from 'lucide-react';
import { API_URL } from '../config/api';
import priceStreamService from '../services/priceStream';
import Sidebar from '../components/Sidebar';
import NavbarClient from '../components/NavbarClient';
import { useSidebar } from '../context/SidebarContext';
import CurrencyStrengthMeter from '../components/CurrencyStrengthMeter';

const MarketInsights = () => {
  const [feed, setFeed] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [currencyFilter, setCurrencyFilter] = useState('All');
  const [impactFilter, setImpactFilter] = useState('All');
  const [alerts, setAlerts] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const { sidebarExpanded } = useSidebar();

  const [isDesktop, setIsDesktop] = useState(window.innerWidth >= 1024);

useEffect(() => {
  const handleResize = () => {
    setIsDesktop(window.innerWidth >= 1024);
  };

  window.addEventListener("resize", handleResize);
  return () => window.removeEventListener("resize", handleResize);
}, []);

  const currencies = ['All', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD'];
  const impacts = ['All', 'High', 'Medium', 'Low'];

  const fetchData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/market-insight/feed`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (response.data.success) {
        setFeed(response.data.data);
      }
    } catch (err) {
      setError('Connection stable. Syncing with global wire...');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      const token = localStorage.getItem('token');
      await axios.post(`${API_URL}/market-insight/refresh`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchData();
    } catch (err) {
      console.error('Refresh failed:', err);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();

    const socket = priceStreamService.socket;
    if (socket) {
      socket.on('market_feed_update', (data) => {
        setFeed(data);
      });
      socket.on('market_alert', (alert) => {
        setAlerts(prev => [alert, ...prev].slice(0, 5));
      });
    }

    return () => {
      if (socket) {
        socket.off('market_feed_update');
        socket.off('market_alert');
      }
    };
  }, []);

  const filteredEvents = useMemo(() => {
    return feed.filter(item => {
      if (item.type !== 'event') return false;
      const currencyMatch = currencyFilter === 'All' || item.currency === currencyFilter;
      const impactMatch = impactFilter === 'All' || item.impact === impactFilter;
      return currencyMatch && impactMatch;
    });
  }, [feed, currencyFilter, impactFilter]);

  const filteredNews = useMemo(() => {
    return feed.filter(item => {
      if (item.type !== 'news') return false;
      // Smarter currency filter: if All, show all. If USD, show items tagged USD OR items with NO tags (global news)
      const currencyMatch = currencyFilter === 'All' || 
                           item.relatedCurrency.length === 0 || 
                           item.relatedCurrency.includes(currencyFilter);
      const impactMatch = impactFilter === 'All' || item.impactLevel === impactFilter;
      return currencyMatch && impactMatch;
    });
  }, [feed, currencyFilter, impactFilter]);

  const formatTime = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getImpactBadge = (impact) => {
    switch (impact) {
      case 'High': return 'bg-red-50 text-red-600';
      case 'Medium': return 'bg-orange-50 text-orange-600';
      case 'Low': return 'bg-emerald-50 text-emerald-600';
      default: return 'bg-gray-50 text-gray-500';
    }
  };

  return (
    <div className="flex bg-[#F8FAFC] min-h-screen text-slate-700">
      <Sidebar />
      
      <div
  className={`flex-1 overflow-y-auto p-6 transition-all duration-300 
  ${
    isDesktop
      ? sidebarExpanded
        ? "ml-[280px]"
        : "ml-[64px]"
      : "ml-0"
  }`}
>
        <NavbarClient title="Market Intelligence" subtitle="Real-time global data and financial wire" />

        <div className="mt-6 flex flex-col gap-6 max-w-[1500px]">
          
          {/* Action Bar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
              <Activity size={14} className="text-blue-500" />
              <span>{loading ? 'Polling news feeds...' : 'Live market intelligence active'}</span>
            </div>
            <button 
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all shadow-sm group"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'} />
              {refreshing ? 'Syncing...' : 'Force Refresh'}
            </button>
          </div>

          {/* Tab Control & Advanced Filters */}
          <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-col xl:flex-row items-center gap-4 shadow-sm">
            <div className="flex bg-slate-100 p-1.5 rounded-xl w-full xl:w-auto">
              <button
                onClick={() => setActiveTab('all')}
                className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'all' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                Master Feed
              </button>
              <button
                onClick={() => setActiveTab('event')}
                className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'event' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                Calendar
              </button>
              <button
                onClick={() => setActiveTab('news')}
                className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'news' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                Financial News
              </button>
              <button
                onClick={() => setActiveTab('strength')}
                className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'strength' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                Currency Strength
              </button>
            </div>

            <div className="flex items-center gap-3 ml-auto w-full xl:w-auto">
              <div className="relative flex-1 xl:flex-none">
                <Globe size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <select 
                  value={currencyFilter} 
                  onChange={(e) => setCurrencyFilter(e.target.value)}
                  className="pl-9 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 outline-none appearance-none hover:border-slate-300 transition-all w-full"
                >
                  {currencies.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>

              <div className="relative flex-1 xl:flex-none">
                <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <select 
                  value={impactFilter} 
                  onChange={(e) => setImpactFilter(e.target.value)}
                  className="pl-9 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 outline-none appearance-none hover:border-slate-300 transition-all w-full"
                >
                  {impacts.map(i => <option key={i} value={i}>{i} Impact</option>)}
                </select>
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            
            {/* Economic Calendar Column */}
            {(activeTab === 'all' || activeTab === 'event') && (
              <div className={`${activeTab === 'all' ? 'lg:col-span-2' : 'lg:col-span-3'} space-y-4 animate-in fade-in duration-500`}>
                <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                  <Calendar size={18} className="text-blue-500" />
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-widest">Economic Calendar</h3>
                </div>
                
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[700px]">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                          <th className="px-6 py-4">Time</th>
                          <th className="px-4 py-4">Cur</th>
                          <th className="px-4 py-4">Event</th>
                          <th className="px-4 py-4 text-center">Impact</th>
                          <th className="px-4 py-4">Actual</th>
                          <th className="px-4 py-4">Forecast</th>
                          <th className="px-6 py-4">Previous</th>
                        </tr>
                      </thead>
                      <tbody className="text-[12px] font-medium text-slate-600">
                        {loading ? (
                          [1,2,3,4,5,6].map(i => (
                            <tr key={i} className="animate-pulse border-b border-slate-100 last:border-0">
                              <td colSpan="7" className="px-6 py-5"><div className="h-4 bg-slate-100 rounded w-full"></div></td>
                            </tr>
                          ))
                        ) : (
                          filteredEvents.slice(0, 30).map((event) => (
                            <tr key={event._id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-all">
                              <td className="px-6 py-5 text-slate-900 font-bold whitespace-nowrap">{formatTime(event.time)}</td>
                              <td className="px-4 py-5 font-bold text-blue-600">{event.currency}</td>
                              <td className="px-4 py-5 text-slate-800 leading-tight font-semibold">{event.title}</td>
                              <td className="px-4 py-5 text-center">
                                <span className={`px-2.5 py-1 rounded-md text-[9px] font-bold ${getImpactBadge(event.impact)}`}>
                                  {event.impact}
                                </span>
                              </td>
                              <td className={`px-4 py-5 font-bold ${event.actual ? (parseFloat(event.actual) >= parseFloat(event.forecast) ? 'text-emerald-600' : 'text-rose-600') : 'text-slate-300'}`}>
                                {event.actual || '---'}
                              </td>
                              <td className="px-4 py-5 font-bold">{event.forecast || '---'}</td>
                              <td className="px-6 py-5 text-slate-400">{event.previous || '---'}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  {!loading && filteredEvents.length === 0 && (
                    <div className="py-24 text-center bg-white">
                      <Calendar size={48} className="text-slate-100 mx-auto mb-4" />
                      <p className="text-slate-400 font-medium italic">No events found matching your criteria</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Financial News Wire Column */}
            {(activeTab === 'all' || activeTab === 'news') && (
              <div className={`${activeTab === 'all' ? 'lg:col-span-1' : 'lg:col-span-3'} space-y-4 animate-in fade-in duration-500`}>
                <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                  <Newspaper size={18} className="text-emerald-500" />
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-widest">Financial News Wire</h3>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-2 space-y-2">
                  {loading ? (
                    [1,2,3,4].map(i => <div key={i} className="h-32 bg-slate-50 animate-pulse rounded-xl" />)
                  ) : (
                    <div className={`grid grid-cols-1 ${activeTab === 'news' ? 'md:grid-cols-2 xl:grid-cols-3' : ''} gap-2`}>
                      {filteredNews.slice(0, activeTab === 'all' ? Math.max(5, Math.floor(filteredEvents.slice(0, 30).length / 2.5)) : 20).map((news) => (
                        <div key={news._id} className="p-5 rounded-xl border border-slate-50 hover:bg-slate-50 transition-all group relative bg-white border border-slate-100 hover:border-slate-200">
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{news.source}</span>
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-300 font-bold">
                              <Clock size={12} />
                              <span>{formatTime(news.time)}</span>
                            </div>
                          </div>
                          <h4 className="text-[13px] font-bold text-slate-900 leading-snug group-hover:text-blue-600 transition-colors mb-5 line-clamp-3 min-h-[40px]">{news.title}</h4>
                          
                          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                            <div className="flex gap-2 items-center">
                              {news.sentiment === 'positive' && <TrendingUp size={16} className="text-emerald-500" />}
                              {news.sentiment === 'negative' && <TrendingDown size={16} className="text-rose-500" />}
                              <div className="flex gap-1">
                                {news.relatedCurrency.map(c => (
                                  <span key={c} className="text-[9px] font-bold text-blue-500">{c}</span>
                                ))}
                              </div>
                            </div>
                            <a href={news.url} target="_blank" rel="noopener noreferrer" className="p-2 text-slate-300 hover:text-blue-500 transition-all bg-slate-50 rounded-lg">
                              <ExternalLink size={14} />
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {!loading && filteredNews.length === 0 && (
                    <div className="py-24 text-center bg-white rounded-2xl border-2 border-dashed border-slate-50 mx-2">
                      <Newspaper size={48} className="text-slate-100 mx-auto mb-4" />
                      <p className="text-slate-400 font-medium italic">Wire feed currently empty for these filters</p>
                    </div>
                  )}
                </div>
              </div>
            )}


            {/* Currency Strength Analytics Section (Bottom / Full Width) */}
            {(activeTab === 'all' || activeTab === 'strength') && (
              <div className="lg:col-span-3 space-y-4 animate-in fade-in duration-700 mt-6">
                <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                  <Activity size={18} className="text-blue-500" />
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-widest">Market Pulse & Absolute Strength</h3>
                </div>
                <CurrencyStrengthMeter />
              </div>
            )}

          </div>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .scrollbar-none::-webkit-scrollbar { display: none; }
        .scrollbar-none { -ms-overflow-style: none; scrollbar-width: none; }
        
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        .animate-in { animation: fade-in 0.5s ease-out; }
      `}} />
    </div>
  );
};

export default MarketInsights;
