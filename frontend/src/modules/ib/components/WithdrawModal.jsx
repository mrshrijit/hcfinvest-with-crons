import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ibApi } from '../api/ibApi';
import { X, DollarSign, ArrowRight, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { toast } from 'react-toastify';

const WithdrawModal = ({ isOpen, onClose, availableBalance }) => {
    const [amount, setAmount] = useState('');
    const queryClient = useQueryClient();

    const mutation = useMutation({
        mutationFn: (val) => ibApi.withdraw(val),
        onSuccess: (data) => {
            toast.success(data.message || 'Funds transferred successfully!');
            // Invalidate stats to reflect new balances
            queryClient.invalidateQueries(['ib', 'stats']);
            queryClient.invalidateQueries(['wallet']); // Main wallet balance
            setAmount('');
            onClose();
        },
        onError: (error) => {
            toast.error(error.response?.data?.message || 'Withdrawal failed');
        }
    });

    if (!isOpen) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        const val = parseFloat(amount);
        
        if (!val || val <= 0) {
            toast.error('Please enter a valid amount');
            return;
        }

        if (val > availableBalance) {
            toast.error('Amount exceeds available balance');
            return;
        }

        mutation.mutate(val);
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
                            <DollarSign className="w-5 h-5 text-blue-400" />
                        </div>
                        <h3 className="text-lg font-semibold text-white">Withdraw Earnings</h3>
                    </div>
                    <button 
                        onClick={onClose}
                        className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Body */}
                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                    {/* Balance Info */}
                    <div className="bg-blue-500/5 border border-blue-500/10 rounded-xl p-4 flex items-center justify-between">
                        <div>
                            <p className="text-sm text-slate-400">Available to Withdraw</p>
                            <p className="text-xl font-bold text-white">${availableBalance?.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                        </div>
                        <CheckCircle2 className="w-6 h-6 text-blue-500/40" />
                    </div>

                    {/* Amount Input */}
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-300">Enter Amount</label>
                        <div className="relative group">
                            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-400 transition-colors">
                                <DollarSign className="w-5 h-5" />
                            </div>
                            <input
                                type="number"
                                step="0.01"
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                placeholder="0.00"
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all placeholder:text-slate-700"
                                autoFocus
                            />
                        </div>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            Funds will be instantly transferred to your main trading wallet.
                        </p>
                    </div>

                    {/* Quick Stats / Result */}
                    {amount && !isNaN(parseFloat(amount)) && (
                        <div className="space-y-3 py-2 animate-in slide-in-from-top-2 duration-300">
                            <div className="flex items-center justify-between text-sm">
                                <span className="text-slate-400">Main Wallet After</span>
                                <span className="text-emerald-400 font-medium">Coming Soon</span>
                            </div>
                        </div>
                    )}

                    {/* Submit */}
                    <button
                        type="submit"
                        disabled={mutation.isPending || !amount}
                        className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-blue-500/20 active:scale-[0.98]"
                    >
                        {mutation.isPending ? (
                            <>
                                <Loader2 className="w-5 h-5 animate-spin" />
                                Processing...
                            </>
                        ) : (
                            <>
                                Withdraw to Main Wallet
                                <ArrowRight className="w-5 h-5" />
                            </>
                        )}
                    </button>
                    
                    <button 
                        type="button"
                        onClick={onClose}
                        className="w-full py-2 text-sm text-slate-500 hover:text-slate-300 transition-colors"
                    >
                        Cancel
                    </button>
                </form>
            </div>
        </div>
    );
};

export default WithdrawModal;
