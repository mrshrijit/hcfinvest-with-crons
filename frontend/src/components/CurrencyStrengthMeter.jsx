import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { 
  Zap, 
  Activity,
  Info,
  RefreshCw,
  Search
} from 'lucide-react';
import { API_URL } from '../config/api';
import priceStreamService from '../services/priceStream';

const CurrencyStrengthMeter = () => {
  const [strengthData, setStrengthData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchStrength = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      
      const token = localStorage.getItem('token');
      const endpoint = isRefresh 
        ? `${API_URL}/market-insight/currency-strength/refresh` 
        : `${API_URL}/market-insight/currency-strength`;
      
      const response = isRefresh
        ? await axios.post(endpoint, {}, { headers: { Authorization: `Bearer ${token}` } })
        : await axios.get(endpoint, { headers: { Authorization: `Bearer ${token}` } });
      
      if (response.data.success && response.data.data) {
        setStrengthData(response.data.data);
        setError(null);
      } else {
        setError('Data currently calibrating...');
      }
    } catch (err) {
      setError('Market sync in progress...');
      console.error('CSM Error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStrength();

    const socket = priceStreamService.socket;
    if (socket) {
      socket.on('market_strength_update', (data) => {
        setStrengthData(data);
      });
    }

    // Auto refresh every 5 minutes
    const interval = setInterval(() => fetchStrength(true), 300000);

    return () => {
      if (socket) socket.off('market_strength_update');
      clearInterval(interval);
    };
  }, [fetchStrength]);

  const getSentimentColor = (score) => {
    if (score >= 7.5) return 'bg-emerald-600';
    if (score >= 6) return 'bg-emerald-400';
    if (score >= 4) return 'bg-slate-300';
    if (score >= 2.5) return 'bg-rose-400';
    return 'bg-rose-600';
  };

  const getSentimentText = (score) => {
    if (score >= 7.5) return 'Strong';
    if (score >= 6) return 'Bullish';
    if (score >= 4) return 'Neutral';
    if (score >= 2.5) return 'Bearish';
    return 'Weak';
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm flex flex-col items-center justify-center min-h-[300px]">
        <div className="relative mb-6">
          <Activity size={48} className="text-blue-100 animate-pulse" />
          <RefreshCw size={20} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-blue-500 animate-spin" />
        </div>
        <h3 className="text-sm font-bold text-slate-800 mb-1">Calibrating Market Pulse</h3>
        <p className="text-xs text-slate-400 animate-pulse">Scanning 28 major pairs for institutional strength...</p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm overflow-hidden relative">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
            <Activity size={20} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800">Absolute Currency Strength</h3>
            <p className="text-[10px] text-slate-400 font-medium font-inter tracking-wider uppercase">Relative Performance Index (24H Rolling)</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <button 
            onClick={() => fetchStrength(true)}
            disabled={refreshing}
            className="p-2 hover:bg-slate-50 rounded-lg text-slate-400 transition-all flex items-center gap-2"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <span className="text-[10px] font-bold uppercase tracking-widest">{refreshing ? 'Syncing...' : 'Sync'}</span>
          </button>
          <div className="h-6 w-[1px] bg-slate-100" />
          <div className="flex items-center gap-2 group cursor-help">
            <Info size={14} className="text-slate-300 group-hover:text-blue-500 transition-colors" />
            <span className="text-[10px] font-bold text-slate-300 group-hover:text-blue-500 transition-colors">Indicator</span>
          </div>
        </div>
      </div>

      {error ? (
        <div className="py-20 text-center">
          <Search size={32} className="text-slate-100 mx-auto mb-3" />
          <p className="text-xs text-slate-400 font-medium">{error}</p>
        </div>
      ) : (
        <div className="overflow-x-auto scrollbar-none pb-4">
          <div className="flex items-end justify-between min-w-[700px] gap-2 px-2">
            {strengthData.map((data) => (
              <div key={data.currency} className="flex flex-col items-center group flex-1">
                <div className="relative w-full mb-3 flex flex-col items-center max-w-[60px]">
                  {/* Score Tooltip */}
                  <div className="absolute -top-10 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-all duration-300 bg-slate-900 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg shadow-xl z-20 whitespace-nowrap">
                    {data.change24h > 0 ? '+' : ''}{data.change24h}% Relative
                  </div>

                  {/* Vertical Bar Container */}
                  <div className="w-full bg-slate-50 rounded-2xl h-44 relative overflow-hidden flex flex-col justify-end border border-slate-100/50">
                    <div 
                      className={`w-full transition-all duration-1000 ease-out relative group-hover:brightness-110 shadow-[0_-4px_12px_rgba(0,0,0,0.05)] ${getSentimentColor(data.score)}`}
                      style={{ height: `${Math.max(5, data.score * 10)}%` }}
                    >
                      <div className="absolute top-2 left-0 right-0 text-center">
                        <span className="text-[11px] font-black text-white/90 drop-shadow-md">{data.score}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <span className="text-xs font-black text-slate-800 mb-0.5">{data.currency}</span>
                <span className={`text-[9px] font-bold uppercase tracking-tighter ${data.score >= 6 ? 'text-emerald-500' : data.score <= 4 ? 'text-rose-500' : 'text-slate-400'}`}>
                  {getSentimentText(data.score)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8 pt-6 border-t border-slate-50 flex items-center justify-between text-slate-400">
        <div className="flex gap-6">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-sm border-2 border-white" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Strong</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-slate-300 shadow-sm border-2 border-white" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Neutral</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-rose-500 shadow-sm border-2 border-white" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Weak</span>
          </div>
        </div>
        <div className="text-[10px] font-bold text-blue-500 flex items-center gap-1.5 bg-blue-50 px-3 py-1.5 rounded-full ring-1 ring-blue-100">
          <Zap size={10} className="fill-blue-500" />
          Institutional Feed
        </div>
      </div>
    </div>
  );
};

export default CurrencyStrengthMeter;
