import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ibApi } from '../api/ibApi';
import { 
    ChevronRight, 
    ChevronDown, 
    User, 
    Mail, 
    Calendar, 
    BadgeCheck,
    Hash,
    Loader2
} from 'lucide-react';
import { format } from 'date-fns';

const TreeNode = ({ node, level = 0 }) => {
    const [isOpen, setIsOpen] = useState(false);

    const { data: children, isLoading } = useQuery({
        queryKey: ['ib', 'hierarchy', node._id],
        queryFn: () => ibApi.getHierarchy(node._id),
        enabled: isOpen && node.hasChildren,
        staleTime: 1000 * 60 * 5 // Cache for 5 minutes
    });

    const toggleOpen = () => {
        if (node.hasChildren) {
            setIsOpen(!isOpen);
        }
    };

    return (
        <div className="select-none">
            <div 
                className={`
                    flex items-center gap-4 py-4 px-5 rounded-2xl transition-all duration-200
                    ${node.hasChildren ? 'cursor-pointer' : 'cursor-default'}
                    ${isOpen ? 'bg-blue-50/50 border border-blue-100' : 'hover:bg-gray-50 border border-transparent'}
                `}
                style={{ marginLeft: `${level * 28}px` }}
                onClick={toggleOpen}
            >
                {/* Expand/Collapse Icon */}
                <div className="w-5 h-5 flex items-center justify-center text-gray-400">
                    {node.hasChildren ? (
                        isOpen ? <ChevronDown size={18} className="text-blue-600" /> : <ChevronRight size={18} />
                    ) : (
                        <div className="w-1.5 h-1.5 rounded-full bg-gray-200" />
                    )}
                </div>

                {/* Avatar Icon */}
                <div className={`
                    w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm transition-colors
                    ${isOpen ? 'bg-blue-600 text-white shadow-blue-100' : 'bg-gray-100 text-gray-400'}
                `}>
                    <User size={20} />
                </div>

                {/* User Info */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                        <p className={`text-sm font-bold truncate ${isOpen ? 'text-blue-900' : 'text-gray-900'}`}>
                            {node.firstName}
                        </p>
                        {node.ibStatus === 'ACTIVE' && (
                            <BadgeCheck size={14} className="text-blue-600 shrink-0" />
                        )}
                        <span className="px-2 py-0.5 bg-gray-100 text-[10px] font-bold text-gray-500 rounded-lg uppercase tracking-tight">
                            LVL {node.ibLevel}
                        </span>
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                        <div className="flex items-center gap-1 text-[10px] font-bold text-gray-400 lowercase tracking-tight">
                            <Mail size={10} />
                            <span className="truncate max-w-[150px]">{node.email}</span>
                        </div>
                    </div>
                </div>

                {/* Meta Info */}
                <div className="hidden md:flex flex-col items-end shrink-0 ml-4">
                    <div className="flex items-center gap-1 text-[10px] font-bold text-gray-300 uppercase tracking-widest">
                        <Calendar size={10} />
                        Joined
                    </div>
                    <p className="text-[11px] font-bold text-gray-500">
                        {format(new Date(node.createdAt), 'MMM dd, yyyy')}
                    </p>
                </div>
            </div>

            {/* Children container */}
            {isOpen && (
                <div className="mt-1 relative">
                    {/* Vertical line for hierarchy */}
                    <div className="absolute left-[38px] top-0 bottom-4 w-px bg-gray-100" style={{ left: `${level * 28 + 38}px` }} />
                    
                    {isLoading ? (
                        <div className="flex items-center gap-3 py-3 px-4 ml-14 text-gray-400">
                            <Loader2 size={14} className="animate-spin text-blue-600" />
                            <span className="text-[10px] font-bold uppercase tracking-widest">Syncing network nodes...</span>
                        </div>
                    ) : (
                        children?.data?.map(child => (
                            <TreeNode key={child._id} node={child} level={level + 1} />
                        ))
                    )}
                </div>
            )}
        </div>
    );
};

const DownlineTree = () => {
    // Initial fetch of direct children
    const { data: rootNodes, isLoading } = useQuery({
        queryKey: ['ib', 'hierarchy', 'root'],
        queryFn: () => ibApi.getHierarchy(),
    });

    if (isLoading) {
        return (
            <div className="p-24 flex flex-col items-center justify-center gap-4 bg-white rounded-3xl min-h-[400px]">
                <Loader2 className="animate-spin text-blue-600" size={40} />
                <p className="text-gray-400 font-bold text-[10px] uppercase tracking-widest font-manrope">Visualizing Network...</p>
            </div>
        );
    }

    if (!rootNodes?.data?.length) {
        return (
            <div className="p-12 flex flex-col items-center justify-center gap-6 bg-white rounded-3xl min-h-[500px]">
                <div className="w-20 h-20 rounded-3xl bg-gray-50 flex items-center justify-center text-gray-200">
                    <User size={32} />
                </div>
                <div className="text-center max-w-sm">
                    <p className="text-gray-900 font-bold text-lg">No partners detected</p>
                    <p className="text-gray-400 text-sm mt-1">Your network will appear here as soon as partners register using your referral link.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-3xl p-6 md:p-8 animate-in fade-in duration-700">
            <div className="flex items-center justify-between mb-8 px-4">
                <div>
                    <h3 className="text-xl font-bold text-gray-900 tracking-tight">Interactive Hierarchy</h3>
                    <p className="text-gray-400 text-[11px] font-bold uppercase tracking-widest mt-1">Explore your organizational growth</p>
                </div>
                <div className="hidden md:flex gap-3">
                    <div className="flex items-center gap-2 px-4 py-2 bg-gray-50 border border-gray-100 rounded-xl text-[10px] font-bold text-blue-600 uppercase tracking-widest">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                        Verified Partner
                    </div>
                </div>
            </div>

            <div className="space-y-1">
                {rootNodes.data.map(node => (
                    <TreeNode key={node._id} node={node} />
                ))}
            </div>
        </div>
    );
};

export default DownlineTree;
