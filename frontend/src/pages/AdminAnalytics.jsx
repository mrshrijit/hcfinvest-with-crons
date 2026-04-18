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
  ChevronRight,
  Info,
  Activity,
  ArrowRight,
  Database,
  BarChart3
} from 'lucide-react';
import { API_URL } from '../config/api';
import AdminLayout from '../components/AdminLayout';
import { useTheme } from '../context/ThemeContext';

const AdminAnalytics = () => {
  const [feed, setFeed] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [currencyFilter, setCurrencyFilter] = useState('All');
  const [refreshing, setRefreshing] = useState(false);
  const { modeColors } = useTheme();

  const currencies = ['All', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD'];

  const fetchData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('adminToken');
      const response = await axios.get(`${API_URL}/market-insight/feed`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (response.data.success) {
        setFeed(response.data.data);
      }
    } catch (err) {
      setError('Connection refused. Is the market engine running?');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      const token = localStorage.getItem('adminToken');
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
  }, []);

  const stats = useMemo(() => {
    return {
      totalEvents: feed.filter(i => i.type === 'event').length,
      upcomingHigh: feed.filter(i => i.type === 'event' && i.impact === 'High').length,
      totalNews: feed.filter(i => i.type === 'news').length,
      positiveSentiment: feed.filter(i => i.type === 'news' && i.sentiment === 'positive').length
    };
  }, [feed]);

  const filteredFeed = useMemo(() => {
    return feed.filter(item => {
      const typeMatch = activeTab === 'all' || item.type === activeTab;
      const currencyMatch = currencyFilter === 'All' || 
        (item.type === 'event' && item.currency === currencyFilter) ||
        (item.type === 'news' && item.relatedCurrency.includes(currencyFilter));
      
      return typeMatch && currencyMatch;
    });
  }, [feed, activeTab, currencyFilter]);

  const formatTime = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const getImpactBadge = (impact) => {
    switch (impact) {
      case 'High': return 'bg-red-50 text-red-600 border-red-100';
      case 'Medium': return 'bg-orange-50 text-orange-600 border-orange-100';
      case 'Low': return 'bg-emerald-50 text-emerald-600 border-emerald-100';
      default: return 'bg-slate-50 text-slate-500 border-slate-100';
    }
  };

  return (
    <AdminLayout title="Market Analytics" subtitle="Central Intelligence: Economic Events & Global News Flow">
      <div className="space-y-8 animate-in fade-in duration-700">
        
        {/* Quick Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div style={{ backgroundColor: modeColors.bgCard }} className="p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-500 text-sm font-medium">Calendar Events</span>
              <Calendar size={18} className="text-blue-500" />
            </div>
            <div className="text-2xl font-bold text-slate-900">{stats.totalEvents}</div>
            <div className="text-xs text-slate-400 mt-1 flex items-center gap-1">
              <Activity size={12} className="text-emerald-500" />
              Real-time sync active
            </div>
          </div>

          <div style={{ backgroundColor: modeColors.bgCard }} className="p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-500 text-sm font-medium">High Impact</span>
              <AlertTriangle size={18} className="text-red-500" />
            </div>
            <div className="text-2xl font-bold text-slate-900">{stats.upcomingHigh}</div>
            <div className="text-xs text-slate-400 mt-1">Alerts enabled</div>
          </div>

          <div style={{ backgroundColor: modeColors.bgCard }} className="p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-500 text-sm font-medium">Wire Reports</span>
              <Newspaper size={18} className="text-emerald-500" />
            </div>
            <div className="text-2xl font-bold text-slate-900">{stats.totalNews}</div>
            <div className="text-xs text-slate-400 mt-1">Global coverage</div>
          </div>

          <div style={{ backgroundColor: modeColors.bgCard }} className="p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-500 text-sm font-medium">FMP Source</span>
              <Database size={18} className="text-indigo-500" />
            </div>
            <div className="text-2xl font-bold text-slate-900">Active</div>
            <div className="text-xs text-slate-400 mt-1">API Key configured</div>
          </div>
        </div>

        {/* Filters & Actions */}
        <div style={{ backgroundColor: modeColors.bgCard }} className="flex flex-col md:flex-row items-center justify-between p-4 rounded-2xl border border-slate-200 gap-4 shadow-sm">
          <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-100 overflow-x-auto w-full md:w-auto">
            <button 
              onClick={() => setActiveTab('all')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'all' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
            >
              Master Feed
            </button>
            <button 
              onClick={() => setActiveTab('event')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'event' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
            >
              Economic Calendar
            </button>
            <button 
              onClick={() => setActiveTab('news')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'news' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
            >
              Financial Wire
            </button>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="flex-1 md:flex-none flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-100">
              <Filter size={14} className="text-slate-400" />
              <select 
                value={currencyFilter} 
                onChange={(e) => setCurrencyFilter(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-600 outline-none w-full"
              >
                {currencies.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            
            <button 
              onClick={handleRefresh}
              disabled={refreshing}
              className={`p-2.5 bg-slate-900 text-white rounded-xl shadow-sm hover:bg-slate-800 transition-all ${refreshing ? 'opacity-50' : ''}`}
            >
              <RefreshCw size={18} className={refreshing ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Data Feed Table */}
        <div style={{ backgroundColor: modeColors.bgCard }} className="rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-h-[500px]">
          {loading ? (
            <div className="p-20 text-center space-y-4">
              <RefreshCw className="w-10 h-10 text-blue-500 mx-auto animate-spin" />
              <p className="text-slate-500 font-medium">Syncing with global markets...</p>
            </div>
          ) : error ? (
            <div className="p-20 text-center">
              <Info className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-900 font-bold text-lg">{error}</p>
              <button 
                onClick={fetchData}
                className="mt-6 px-6 py-2.5 bg-blue-600 text-white rounded-xl font-bold shadow-md hover:bg-blue-700 transition-all"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 text-[10px] uppercase font-black text-slate-400 tracking-widest border-b border-slate-100">
                    <th className="px-6 py-4">Source / Type</th>
                    <th className="px-6 py-4">Intelligence / Title</th>
                    <th className="px-6 py-4">Actual / Forecast</th>
                    <th className="px-6 py-4">Time</th>
                    <th className="px-6 py-4 text-right">Insight</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredFeed.map((item) => (
                    <tr key={item._id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${item.type === 'event' ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'}`}>
                            {item.type === 'event' ? <Calendar size={18} /> : <Newspaper size={18} />}
                          </div>
                          <div>
                            <p className="text-slate-900 text-sm font-bold">{item.type === 'event' ? item.currency : item.source}</p>
                            <p className="text-[10px] text-slate-400 uppercase font-bold">{item.type}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="max-w-md">
                          <p className={`text-sm text-slate-900 leading-snug line-clamp-1 ${item.type === 'news' ? 'font-medium' : 'font-bold uppercase tracking-tight'}`}>
                            {item.title}
                          </p>
                          {item.impact && (
                            <span className={`inline-block mt-2 px-2 py-0.5 rounded border text-[10px] font-black uppercase ${getImpactBadge(item.impact)}`}>
                              {item.impact} Impact
                            </span>
                          )}
                          {item.relatedCurrency?.length > 0 && (
                            <div className="flex gap-1 mt-2">
                              {item.relatedCurrency.map(c => (
                                <span key={c} className="text-[9px] font-bold text-slate-400 border border-slate-100 px-1 rounded">{c}</span>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {item.type === 'event' ? (
                          <div className="flex items-center gap-6">
                            <div className="text-center min-w-[50px]">
                              <p className="text-[10px] text-slate-400 uppercase font-bold">Actual</p>
                              <p className={`text-sm font-black ${item.actual ? (parseFloat(item.actual) >= parseFloat(item.forecast) ? 'text-emerald-600' : 'text-red-600') : 'text-slate-400'}`}>
                                {item.actual || '---'}
                              </p>
                            </div>
                            <div className="text-center min-w-[50px]">
                              <p className="text-[10px] text-slate-400 uppercase font-bold">Est</p>
                              <p className="text-sm font-bold text-slate-700">{item.forecast || '---'}</p>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            {item.sentiment === 'positive' && <TrendingUp size={16} className="text-emerald-500" />}
                            {item.sentiment === 'negative' && <TrendingDown size={16} className="text-red-500" />}
                            <span className="text-[10px] font-black uppercase text-slate-400">{item.sentiment}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-slate-500 text-xs">
                          <Clock size={12} />
                          {formatTime(item.time)}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {item.url ? (
                          <a 
                            href={item.url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition-all shadow-sm"
                          >
                            Read Full <ExternalLink size={12} />
                          </a>
                        ) : (
                          <div className="text-slate-300">
                            <BarChart3 size={20} className="ml-auto" />
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              
              {filteredFeed.length === 0 && (
                <div className="py-20 text-center">
                  <Activity size={40} className="mx-auto text-slate-100 mb-4" />
                  <p className="text-slate-400 font-bold">No intelligence found for the current filters.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .scrollbar-none::-webkit-scrollbar { display: none; }
        .scrollbar-none { -ms-overflow-style: none; scrollbar-width: none; }
      `}} />
    </AdminLayout>
  );
};

export default AdminAnalytics;
