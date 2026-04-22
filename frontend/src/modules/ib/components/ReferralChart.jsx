import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const ReferralChart = ({ data = [] }) => {
    // Sample data for visualization if none provided
    const chartData = data.length > 0 ? data : [
        { name: '01 May', count: 0 },
        { name: '02 May', count: 0 },
        { name: '03 May', count: 0 },
        { name: '04 May', count: 0 },
        { name: '05 May', count: 0 },
        { name: '06 May', count: 0 },
        { name: '07 May', count: 0 },
    ];

    return (
        <div className="bg-white rounded-[2rem] border border-slate-200 p-8 shadow-sm h-[320px] flex flex-col">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h3 className="text-lg font-bold text-slate-800 tracking-tight">Referral Growth</h3>
                    <p className="text-xs text-slate-400 font-medium tracking-wide ornament-bottom italic">Daily new partner signups</p>
                </div>
                <div className="flex items-center gap-2 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-100">
                    <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                    <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Growth Track</span>
                </div>
            </div>

            <div className="flex-1 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis 
                            dataKey="name" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 700}}
                            dy={10}
                        />
                        <YAxis 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 700}}
                        />
                        <Tooltip 
                            cursor={{fill: '#f8fafc'}}
                            contentStyle={{ 
                                backgroundColor: '#1e293b', 
                                border: 'none', 
                                borderRadius: '12px',
                                boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                                padding: '12px'
                            }}
                            labelStyle={{ color: '#94a3b8', fontWeight: 700, fontSize: '10px', marginBottom: '4px' }}
                            itemStyle={{ color: '#fff', fontWeight: 900, fontSize: '14px' }}
                            formatter={(value) => [value, 'New Referrals']}
                        />
                        <Bar 
                            dataKey="count" 
                            radius={[6, 6, 0, 0]}
                            barSize={32}
                            animationDuration={1500}
                        >
                            {chartData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.count > 0 ? '#10b981' : '#e2e8f0'} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export default ReferralChart;
