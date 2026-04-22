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
                    flex items-center gap-4 py-3 px-4 rounded-2xl transition-all duration-200
                    ${node.hasChildren ? 'cursor-pointer' : 'cursor-default'}
                    ${isOpen ? 'bg-indigo-50 border border-indigo-100' : 'hover:bg-slate-50 border border-transparent'}
                `}
                style={{ marginLeft: `${level * 24}px` }}
                onClick={toggleOpen}
            >
                {/* Expand/Collapse Icon */}
                <div className="w-6 h-6 flex items-center justify-center text-slate-400">
                    {node.hasChildren ? (
                        isOpen ? <ChevronDown size={18} className="text-indigo-600" /> : <ChevronRight size={18} />
                    ) : (
                        <div className="w-1.5 h-1.5 rounded-full bg-slate-200" />
                    )}
                </div>

                {/* Avatar / Icon */}
                <div className={`
                    w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm
                    ${isOpen ? 'bg-indigo-600 text-white shadow-indigo-100' : 'bg-white border border-slate-200 text-slate-400'}
                `}>
                    <User size={20} />
                </div>

                {/* User Info */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                        <p className={`text-sm font-black truncate ${isOpen ? 'text-indigo-900' : 'text-slate-700'}`}>
                            {node.firstName}
                        </p>
                        {node.ibStatus === 'ACTIVE' && (
                            <BadgeCheck size={14} className="text-emerald-500 shrink-0" />
                        )}
                        <span className="px-2 py-0.5 bg-slate-100 text-[10px] font-black text-slate-500 rounded-full uppercase tracking-tighter">
                            LVL {node.ibLevel}
                        </span>
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                        <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                            <Mail size={10} />
                            <span className="truncate max-w-[120px]">{node.email}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                            <Hash size={10} />
                            <span>{node.referralCode}</span>
                        </div>
                    </div>
                </div>

                {/* Date Joined */}
                <div className="hidden md:flex flex-col items-end shrink-0 ml-4">
                    <div className="flex items-center gap-1 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        <Calendar size={10} />
                        Joined
                    </div>
                    <p className="text-[11px] font-bold text-slate-500">
                        {format(new Date(node.createdAt), 'MMM dd, yyyy')}
                    </p>
                </div>
            </div>

            {/* Children container */}
            {isOpen && (
                <div className="mt-1 animate-in slide-in-from-top-2 duration-200">
                    {isLoading ? (
                        <div className="flex items-center gap-3 py-3 px-4 ml-12 text-slate-400">
                            <Loader2 size={16} className="animate-spin text-indigo-600" />
                            <span className="text-xs font-bold uppercase tracking-widest">Exploring network...</span>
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
            <div className="p-12 flex flex-col items-center justify-center gap-4 bg-white rounded-[2.5rem] border border-slate-200 shadow-sm min-h-[400px]">
                <div className="w-16 h-16 border-4 border-indigo-50 border-t-indigo-600 rounded-full animate-spin" />
                <p className="text-slate-400 font-black text-sm uppercase tracking-widest">Loading Hierarchy...</p>
            </div>
        );
    }

    if (!rootNodes?.data?.length) {
        return (
            <div className="p-12 flex flex-col items-center justify-center gap-4 bg-white rounded-[2.5rem] border border-slate-200 shadow-sm min-h-[400px]">
                <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center text-slate-200">
                    <User size={32} />
                </div>
                <div className="text-center">
                    <p className="text-slate-800 font-black text-lg">No partners found</p>
                    <p className="text-slate-400 text-sm font-semibold">Start sharing your referral link to build your network.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-[2.5rem] border border-slate-200 p-6 md:p-10 shadow-sm">
            <div className="flex items-center justify-between mb-10 px-4">
                <div>
                    <h3 className="text-2xl font-black text-slate-800 tracking-tight">Downline Hierarchy</h3>
                    <p className="text-slate-400 text-sm font-semibold">Interactive view of your partner network</p>
                </div>
                <div className="hidden md:flex gap-4">
                    <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-[10px] font-black text-slate-500 uppercase tracking-widest">
                        <div className="w-2 h-2 rounded-full bg-indigo-600" />
                        Active
                    </div>
                    <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-[10px] font-black text-slate-500 uppercase tracking-widest">
                        <div className="w-2 h-2 rounded-full bg-slate-200" />
                        Client
                    </div>
                </div>
            </div>

            <div className="space-y-2">
                {rootNodes.data.map(node => (
                    <TreeNode key={node._id} node={node} />
                ))}
            </div>
        </div>
    );
};

export default DownlineTree;
