import React from 'react';
import { 
    Target, 
    Layers, 
    TrendingUp, 
    ArrowUpRight, 
    Activity,
    Award
} from 'lucide-react';

const PerformanceCards = ({ performance }) => {
    const topSymbols = performance?.topSymbols || [];
    const levelBreakdown = performance?.levelBreakdown || [];

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 w-full">
            {/* Top Symbols Card */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm flex flex-col">
                <div className="flex items-center gap-4 mb-6">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                        <Target size={20} />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-gray-900 tracking-tight">Top Instruments</h3>
                        <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Revenue by symbol</p>
                    </div>
                </div>

                <div className="space-y-3 flex-1">
                    {topSymbols.length > 0 ? topSymbols.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between p-3.5 bg-gray-50 border border-gray-100 rounded-xl group hover:border-blue-200 hover:bg-blue-50 transition-all duration-200">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-lg bg-white border border-gray-100 flex items-center justify-center font-bold text-xs text-gray-800 shadow-sm">
                                    {item._id.slice(0, 3)}
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-gray-800">{item._id}</p>
                                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-tight">{item.count} Trades</p>
                                </div>
                            </div>
                            <div className="text-right">
                                <p className="text-sm font-bold text-gray-900">${item.amount.toFixed(2)}</p>
                                <div className="flex items-center justify-end gap-1 text-[10px] font-bold text-emerald-600 uppercase">
                                    <ArrowUpRight size={10} />
                                    <span>Top Choice</span>
                                </div>
                            </div>
                        </div>
                    )) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-gray-300 py-12">
                            <Activity size={40} className="mb-3 opacity-20" />
                            <p className="text-[10px] font-bold uppercase tracking-widest">No Symbol Data Yet</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Level Breakdown Card */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm flex flex-col">
                <div className="flex items-center gap-4 mb-6">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600">
                        <Layers size={20} />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-gray-900 tracking-tight">Tier Performance</h3>
                        <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Earnings by network depth</p>
                    </div>
                </div>

                <div className="space-y-4 flex-1">
                    {[1, 2, 3, 4, 5].map((lvl) => {
                        const levelData = levelBreakdown.find(l => l._id === lvl);
                        const amount = levelData?.amount || 0;
                        const percentage = performance?.totalEarned ? (amount / performance.totalEarned) * 100 : 0;

                        return (
                            <div key={lvl} className="space-y-1.5">
                                <div className="flex items-center justify-between text-[11px] font-bold px-1">
                                    <span className="flex items-center gap-2 text-gray-500">
                                        <Award size={12} className={lvl === 1 ? 'text-amber-500' : 'text-gray-300'} />
                                        LEVEL {lvl}
                                    </span>
                                    <span className="text-gray-900">${amount.toFixed(2)}</span>
                                </div>
                                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                                    <div 
                                        className="h-full bg-blue-600 rounded-full transition-all duration-1000"
                                        style={{ width: `${amount > 0 ? Math.max(2, Math.min(100, (amount / (performance?.totalEarned || 1)) * 100)) : 0}%` }}
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
                
                <div className="mt-6 p-4 bg-gray-50 border border-gray-100 rounded-xl flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white border border-gray-100 flex items-center justify-center text-blue-600 shadow-sm">
                        <TrendingUp size={18} />
                    </div>
                    <div>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">Network Efficiency</p>
                        <p className="text-xs font-bold text-gray-800">
                            Level 1: {((levelBreakdown.find(l => l._id === 1)?.amount || 0) / (levelBreakdown.reduce((acc, l) => acc + l.amount, 0) || 1) * 100).toFixed(0)}% contribution
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};


export default PerformanceCards;
