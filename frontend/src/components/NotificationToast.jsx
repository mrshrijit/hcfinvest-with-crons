import React, { useEffect, useState } from 'react';
import { 
  X, 
  AlertTriangle, 
  TrendingUp, 
  TrendingDown, 
  Bell,
  ExternalLink,
  ChevronRight
} from 'lucide-react';

const NotificationToast = ({ alert, onClose }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Small delay for entrance animation
    const timer = setTimeout(() => setVisible(true), 10);
    
    // Auto-close after 8 seconds
    const autoClose = setTimeout(() => {
      setVisible(false);
      setTimeout(onClose, 500);
    }, 8000);

    return () => {
      clearTimeout(timer);
      clearTimeout(autoClose);
    };
  }, [onClose]);

  const handleManualClose = () => {
    setVisible(false);
    setTimeout(onClose, 500);
  };

  const getImpactColor = (msg) => {
    if (msg.includes('HIGH')) return 'bg-rose-500';
    if (msg.includes('MEDIUM')) return 'bg-orange-500';
    return 'bg-blue-500';
  };

  return (
    <div className={`fixed bottom-6 right-6 z-[9999] transition-all duration-500 transform ${visible ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'}`}>
      <div className="bg-white border border-slate-200 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.12)] w-[360px] overflow-hidden group">
        <div className={`h-1.5 w-full ${getImpactColor(alert.message)}`} />
        
        <div className="p-5">
          <div className="flex items-start gap-4">
            <div className={`p-3 rounded-xl flex-shrink-0 ${alert.severity === 'high' ? 'bg-rose-50 text-rose-500' : 'bg-blue-50 text-blue-500'}`}>
              <AlertTriangle size={24} />
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Bell size={10} className="animate-pulse" />
                  Market Intelligence
                </span>
                <button onClick={handleManualClose} className="text-slate-300 hover:text-slate-500 transition-colors">
                  <X size={16} />
                </button>
              </div>
              
              <p className="text-slate-900 text-sm font-bold leading-snug mb-3">
                {alert.message}
              </p>
              
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-50">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">
                  {new Date(alert.time).toLocaleTimeString()}
                </span>
                <a 
                  href="/analytics" 
                  className="flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:text-blue-700 group/link"
                >
                  View Analysis
                  <ChevronRight size={12} className="group-hover/link:translate-x-0.5 transition-transform" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotificationToast;
