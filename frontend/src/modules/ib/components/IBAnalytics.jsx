import React, { useState } from 'react';
import { useIBStats, useIBDownline } from '../hooks/useIB';
import { IBTable, IBButton, IBBadge } from './IBComponents';

export const IBStatsCards = ({ userId }) => {
    const { data: stats, isLoading } = useIBStats(userId);

    if (isLoading) return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-24 bg-gray-100 animate-pulse rounded-lg shadow-sm"></div>
            ))}
        </div>
    );

    const cards = [
        { label: 'Direct Referrals', value: stats?.directReferrals || 0, color: 'text-blue-600' },
        { label: 'Total Downline', value: stats?.totalReferrals || 0, color: 'text-indigo-600' },
        { label: 'Total Lots', value: stats?.totalVolume?.toFixed(2) || '0.00', color: 'text-green-600' },
        { label: 'Total Commission', value: `$${stats?.totalCommission?.toFixed(2) || '0.00'}`, color: 'text-orange-600' },
        { label: 'Trade Count', value: stats?.totalTrades || 0, color: 'text-purple-600' },
    ];

    return (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {cards.map((card, idx) => (
                <div key={idx} className="bg-white p-4 rounded-lg border border-gray-100 shadow-sm transition-all hover:shadow-md">
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{card.label}</p>
                    <p className={`text-2xl font-bold mt-1 ${card.color}`}>{card.value}</p>
                </div>
            ))}
        </div>
    );
};

export const DownlineTable = ({ userId }) => {
    const [page, setPage] = useState(1);
    const [levelFilter, setLevelFilter] = useState('');
    
    const { data: downlineData, isLoading } = useIBDownline(userId, { 
        page, 
        limit: 5, 
        level: levelFilter 
    });

    const renderRow = (user) => (
        <tr key={user._id} className="hover:bg-gray-50 transition-colors">
            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{user.firstName}</td>
            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{user.email}</td>
            <td className="px-6 py-4 whitespace-nowrap">
                <IBBadge variant="blue">L{user.ibLevel}</IBBadge>
            </td>
            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {new Date(user.createdAt).toLocaleDateString()}
            </td>
            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {user.stats?.totalVolume?.toFixed(2) || '0.00'} Lots
            </td>
            <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-green-600">
                ${user.stats?.totalCommission?.toFixed(2) || '0.00'}
            </td>
            <td className="px-6 py-4 whitespace-nowrap">
                <IBBadge variant={user.ibStatus === 'ACTIVE' ? 'green' : 'gray'}>{user.ibStatus || 'CLIENT'}</IBBadge>
            </td>
        </tr>
    );

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h4 className="text-sm font-bold text-gray-700">Detailed Downline</h4>
                <select 
                    className="text-xs border-gray-300 rounded-md p-1 border"
                    value={levelFilter}
                    onChange={(e) => { setLevelFilter(e.target.value); setPage(1); }}
                >
                    <option value="">All Levels</option>
                    {[1, 2, 3, 4, 5].map(l => <option key={l} value={l}>Level {l}</option>)}
                </select>
            </div>

            <IBTable 
                headers={['Name', 'Email', 'Level', 'Lots', 'Gen. Comm', 'Status']}
                data={downlineData?.users}
                renderRow={renderRow}
                isLoading={isLoading}
            />

            {/* Pagination Mini */}
            {downlineData?.pagination && downlineData.pagination.pages > 1 && (
                <div className="flex justify-center items-center space-x-4 py-2">
                    <button 
                        disabled={page === 1}
                        onClick={() => setPage(p => p - 1)}
                        className="text-xs text-blue-600 disabled:text-gray-400 font-medium"
                    >
                        Previous
                    </button>
                    <span className="text-xs text-gray-500">Page {page} / {downlineData.pagination.pages}</span>
                    <button 
                        disabled={page === downlineData.pagination.pages}
                        onClick={() => setPage(p => p + 1)}
                        className="text-xs text-blue-600 disabled:text-gray-400 font-medium"
                    >
                        Next
                    </button>
                </div>
            )}
        </div>
    );
};
