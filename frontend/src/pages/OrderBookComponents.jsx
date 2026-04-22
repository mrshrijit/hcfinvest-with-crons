import React, { useState } from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  X, 
  Activity, 
  History, 
  Clock, 
  AlertCircle 
} from 'lucide-react';

/**
 * StatCard component for Order Book overview
 */
export const StatCard = ({ title, value, subValue, icon: Icon, type = 'default', isDarkMode }) => {
  const getColors = () => {
    if (type === 'success') return 'text-emerald-500';
    if (type === 'danger') return 'text-rose-500';
    return isDarkMode ? 'text-gray-900' : 'text-gray-900';
  };

  return (
    <div className={`rounded-2xl p-5 border shadow-sm transition-all duration-300 hover:shadow-md ${isDarkMode ? 'bg-white border-gray-200' : 'bg-white border-gray-200'}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">{title}</span>
        <div className={`p-2 rounded-xl bg-gray-50 ${isDarkMode ? 'bg-gray-100' : 'bg-gray-100'}`}>
          <Icon size={18} className="text-gray-400" />
        </div>
      </div>
      <div className="flex flex-col">
        <span className={`text-2xl font-bold tracking-tight ${getColors()}`}>
          {value}
        </span>
        {subValue && (
          <span className="text-xs text-gray-400 mt-1">{subValue}</span>
        )}
      </div>
    </div>
  );
};

/**
 * Loading Skeleton for tables and cards
 */
export const LoadingSkeleton = ({ count = 5 }) => (
  <div className="animate-pulse space-y-4 p-4">
    {[...Array(count)].map((_, i) => (
      <div key={i} className="h-12 bg-gray-100 rounded-xl w-full"></div>
    ))}
  </div>
);

/**
 * Professional Close Position Modal with Partial Close Support
 */
export const ClosePositionModal = ({ 
  isOpen, 
  onClose, 
  trade, 
  currentPrice, 
  onConfirm, 
  isDarkMode 
}) => {
  const [closeQuantity, setCloseQuantity] = React.useState(0);

  // Sync quantity when modal opens or trade changes
  React.useEffect(() => {
    if (isOpen && trade) {
      setCloseQuantity(trade.quantity);
    }
  }, [isOpen, trade]);
  
  if (!isOpen || !trade) return null;

  const totalQuantity = trade.quantity;
  const isPartial = closeQuantity < totalQuantity;
  
  // Calculate PnL for the portion being closed
  const contractSize = trade.contractSize || 100;
  const pnlForPortion = trade.side === "BUY"
    ? (currentPrice - trade.openPrice) * closeQuantity * contractSize
    : (trade.openPrice - currentPrice) * closeQuantity * contractSize;

  // Ensure commission and swap are treated as deductions (absolute values subtracted)
  const realizedPnl = pnlForPortion 
    - (Math.abs(trade.commission || 0) * (closeQuantity / totalQuantity)) 
    - (Math.abs(trade.swap || 0) * (closeQuantity / totalQuantity));

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm transition-all">
      <div className={`w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border ${isDarkMode ? 'bg-white border-gray-100' : 'bg-white border-gray-100'}`}>
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Close Position</h3>
            <p className="text-xs text-gray-500 font-medium uppercase tracking-tight">{trade.symbol} • {trade.side}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Market Info */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-xs text-gray-400">Entry Price</p>
              <p className="text-sm font-semibold">{trade.openPrice.toFixed(5)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-gray-400">Current Market</p>
              <p className="text-sm font-semibold text-blue-600">{currentPrice.toFixed(5)}</p>
            </div>
          </div>

          {/* Quantity Selector */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <label className="text-sm font-medium text-gray-700">Quantity to Close</label>
              <span className="text-xs text-gray-400">Total: {totalQuantity} lots</span>
            </div>
            <div className="relative">
              <input 
                type="number" 
                step="0.01" 
                max={totalQuantity}
                value={closeQuantity}
                onChange={(e) => {
                  const val = Math.min(parseFloat(e.target.value) || 0, totalQuantity);
                  setCloseQuantity(val);
                }}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-lg font-bold focus:outline-none focus:ring-2 focus:ring-accent-green/20 focus:border-accent-green"
              />
              <button 
                onClick={() => setCloseQuantity(totalQuantity)}
                className="absolute right-3 top-1/2 -translate-y-1/2 px-3 py-1 bg-white border border-gray-200 text-xs font-bold rounded-lg shadow-sm hover:border-accent-green transition-all"
              >
                MAX
              </button>
            </div>
          </div>

          {/* PnL Preview */}
          <div className={`p-5 rounded-2xl border ${realizedPnl >= 0 ? 'bg-emerald-50/50 border-emerald-100' : 'bg-rose-50/50 border-rose-100'}`}>
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs font-medium text-gray-500 uppercase">Estimated Realized P&L</span>
              <span className={`text-base font-bold ${realizedPnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                {realizedPnl >= 0 ? '+' : ''}${realizedPnl.toFixed(2)}
              </span>
            </div>
            <p className="text-[10px] text-gray-400 leading-none">
              Incs. proportionate commissions & swaps
            </p>
          </div>

          {isPartial && (
            <div className="flex items-start gap-3 p-4 bg-amber-50 rounded-2xl text-amber-800 border border-amber-100">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-xs font-bold">Partial Close</p>
                <p className="text-[11px] leading-relaxed opacity-80">
                  Closing {closeQuantity} lots. The remaining {(totalQuantity - closeQuantity).toFixed(2)} lots will stay active in your open positions.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 bg-gray-50/50 flex gap-3">
          <button 
            onClick={onClose}
            className={`flex-1 py-3 px-4 rounded-xl border text-sm font-bold transition-all active:scale-95 ${
              isDarkMode 
                ? 'bg-dark-700 border-gray-600 text-gray-300 hover:bg-dark-600' 
                : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            Go Back
          </button>
          <button 
            onClick={() => onConfirm(trade, closeQuantity)}
            disabled={closeQuantity <= 0}
            className={`flex-[2] py-3 px-4 rounded-xl border text-sm font-bold text-white transition-all active:scale-95 shadow-sm hover:shadow-md ${
              closeQuantity <= 0 
                ? 'bg-gray-400 border-gray-400 cursor-not-allowed' 
                : 'bg-blue-600 border-blue-700 hover:bg-blue-700'
            }`}
          >
            Close {isPartial ? 'Partial Position' : 'Position'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const EmptyState = ({ icon: Icon, message, subtitle }) => (
  <div className="text-center py-20 px-4">
    <div className="w-16 h-16 bg-gray-50 rounded-3xl flex items-center justify-center mx-auto mb-4 border border-gray-100">
      <Icon size={32} className="text-gray-300" />
    </div>
    <h3 className="text-base font-bold text-gray-800">{message}</h3>
    {subtitle && <p className="text-sm text-gray-400 mt-1">{subtitle}</p>}
  </div>
);
