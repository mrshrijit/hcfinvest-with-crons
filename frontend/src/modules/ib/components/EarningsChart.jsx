import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const EarningsChart = ({ data = [] }) => {
    // If no data, provide a sample trend for visual continuity
    const chartData = data.length > 0 ? data : [
        { name: 'Mon', amount: 0 },
        { name: 'Tue', amount: 0 },
        { name: 'Wed', amount: 0 },
        { name: 'Thu', amount: 0 },
        { name: 'Fri', amount: 0 },
        { name: 'Sat', amount: 0 },
        { name: 'Sun', amount: 0 },
    ];

    return (
        <div className="bg-white rounded-[2rem] border border-slate-200 p-8 shadow-sm h-[320px] flex flex-col">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h3 className="text-lg font-bold text-slate-800 tracking-tight">Earnings Trend</h3>
                    <p className="text-xs text-slate-400 font-medium tracking-wide ornament-bottom italic">Daily commission yield overview</p>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100">
                    <div className="w-2 h-2 bg-indigo-500 rounded-full" />
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Live Flow</span>
                </div>
            </div>

            <div className="flex-1 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                        <defs>
                            <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1}/>
                                <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis 
                            dataKey="name" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 700}}
                            dy={10}
                        />
                        <YAxis 
                            hide 
                            domain={['auto', 'auto']}
                        />
                        <Tooltip 
                            contentStyle={{ 
                                backgroundColor: '#1e293b', 
                                border: 'none', 
                                borderRadius: '12px',
                                boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                                padding: '12px'
                            }}
                            labelStyle={{ color: '#94a3b8', fontWeight: 700, fontSize: '10px', marginBottom: '4px' }}
                            itemStyle={{ color: '#fff', fontWeight: 900, fontSize: '14px' }}
                            formatter={(value) => [`$${value.toFixed(2)}`, 'Commission']}
                        />
                        <Area 
                            type="monotone" 
                            dataKey="amount" 
                            stroke="#6366f1" 
                            strokeWidth={4}
                            fillOpacity={1} 
                            fill="url(#colorAmount)" 
                            animationDuration={1500}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export default EarningsChart;
