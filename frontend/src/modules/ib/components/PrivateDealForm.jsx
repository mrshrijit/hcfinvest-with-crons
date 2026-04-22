import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Shield, Zap, Layers, AlertCircle, Star } from 'lucide-react';
import { useCreatePrivateDeal, useUpdatePrivateDeal } from '../hooks/useIB';
import { API_URL } from '../../../config/api';

const PrivateDealForm = ({ deal = null, onClose }) => {
    const createMutation = useCreatePrivateDeal();
    const updateMutation = useUpdatePrivateDeal();
    
    const [name, setName] = useState(deal?.name || '');
    const [status, setStatus] = useState(deal?.status || 'ACTIVE');
    const [rules, setRules] = useState(deal?.rules || [
        { group: '', symbol: '', level: 1, type: 'PER_LOT', value: 0 }
    ]);

    const [accountTypes, setAccountTypes] = useState([]);
    const [instruments, setInstruments] = useState([]);
    const [loadingData, setLoadingData] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [atRes, insRes] = await Promise.all([
                    fetch(`${API_URL}/account-types/all`),
                    fetch(`${API_URL}/market/symbols`)
                ]);
                const atData = await atRes.json();
                const insData = await insRes.json();
                
                setAccountTypes(atData.accountTypes || []);
                setInstruments(insData.symbols || []);
            } catch (err) {
                console.error('Failed to fetch dependency data:', err);
            } finally {
                setLoadingData(false);
            }
        };
        fetchData();
    }, []);

    const addRule = () => {
        setRules([...rules, { group: '', symbol: '', level: 1, type: 'PER_LOT', value: 0 }]);
    };

    const removeRule = (index) => {
        setRules(rules.filter((_, i) => i !== index));
    };

    const updateRule = (index, field, value) => {
        const newRules = [...rules];
        newRules[index][field] = value;
        setRules(newRules);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const payload = { name, status, rules };
            if (deal) {
                await updateMutation.mutateAsync({ id: deal._id, ...payload });
            } else {
                await createMutation.mutateAsync(payload);
            }
            onClose();
        } catch (err) {
            alert(err.message || 'Failed to save private deal');
        }
    };

    return (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-amber-50/30">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-amber-500 rounded-2xl flex items-center justify-center shadow-lg shadow-amber-100">
                            <Star className="text-white" size={24} fill="currentColor" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-xl font-bold text-slate-900">{deal ? 'Edit VIP Deal' : 'Create Private VIP Deal'}</h2>
                                <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-[10px] font-black rounded-full uppercase">Priority 1</span>
                            </div>
                            <p className="text-sm text-slate-500">Bespoke commission structures for premium IB partners</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-xl transition-all">
                        <X size={20} className="text-slate-400" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-8 space-y-8">
                    {/* Basic Info */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Private Deal Template Name</label>
                            <input 
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="e.g. Master IB - Gold Deal"
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 text-sm font-semibold focus:ring-4 focus:ring-amber-50 focus:border-amber-500 transition-all outline-none"
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Template Status</label>
                            <select 
                                value={status}
                                onChange={(e) => setStatus(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 text-sm font-bold focus:border-amber-500 outline-none cursor-pointer"
                            >
                                <option value="ACTIVE">ACTIVE (Ready for Assignment)</option>
                                <option value="INACTIVE">INACTIVE (Frozen)</option>
                            </select>
                        </div>
                    </div>

                    {/* Rule Builder */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Layers size={18} className="text-amber-600" />
                                <h3 className="font-bold text-slate-800">VIP Rule Configuration Matrix</h3>
                            </div>
                            <button 
                                type="button"
                                onClick={addRule}
                                className="flex items-center gap-2 text-amber-600 text-xs font-bold hover:bg-amber-50 px-3 py-2 rounded-lg transition-all"
                            >
                                <Plus size={14} /> Add VIP Pattern
                            </button>
                        </div>

                        <div className="space-y-3">
                            {rules.map((rule, idx) => (
                                <div key={idx} className="group relative grid grid-cols-12 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-2xl hover:border-amber-300 transition-all items-end">
                                    <div className="col-span-12 md:col-span-3 space-y-1.5">
                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Trading Group</label>
                                        <select 
                                            value={rule.group}
                                            onChange={(e) => updateRule(idx, 'group', e.target.value)}
                                            className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2 text-xs font-bold outline-none"
                                            required
                                        >
                                            <option value="">Select Group</option>
                                            {accountTypes.map(at => <option key={at._id} value={at.name}>{at.name}</option>)}
                                        </select>
                                    </div>

                                    <div className="col-span-6 md:col-span-3 space-y-1.5">
                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Symbol</label>
                                        <select 
                                            value={rule.symbol}
                                            onChange={(e) => updateRule(idx, 'symbol', e.target.value)}
                                            className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2 text-xs font-bold outline-none"
                                            required
                                        >
                                            <option value="">Any</option>
                                            {instruments.map(ins => <option key={ins.symbol} value={ins.symbol}>{ins.symbol}</option>)}
                                        </select>
                                    </div>

                                    <div className="col-span-6 md:col-span-1 space-y-1.5">
                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Level</label>
                                        <select 
                                            value={rule.level}
                                            onChange={(e) => updateRule(idx, 'level', Number(e.target.value))}
                                            className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2 text-xs font-bold outline-none"
                                        >
                                            {[1,2,3,4,5].map(l => <option key={l} value={l}>L{l}</option>)}
                                        </select>
                                    </div>

                                    <div className="col-span-6 md:col-span-2 space-y-1.5">
                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Type</label>
                                        <select 
                                            value={rule.type}
                                            onChange={(e) => updateRule(idx, 'type', e.target.value)}
                                            className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2 text-xs font-bold outline-none"
                                        >
                                            <option value="PER_LOT">$/Lot</option>
                                            <option value="PERCENT">% Volume</option>
                                        </select>
                                    </div>

                                    <div className="col-span-6 md:col-span-2 space-y-1.5">
                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">VIP Value</label>
                                        <input 
                                            type="number"
                                            value={rule.value}
                                            onChange={(e) => updateRule(idx, 'value', Number(e.target.value))}
                                            className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2 text-xs font-bold outline-none text-amber-600 focus:ring-1 focus:ring-amber-500"
                                            step="0.01"
                                            min="0"
                                            required
                                        />
                                    </div>

                                    <div className="col-span-12 md:col-span-1 flex justify-end">
                                        <button 
                                            type="button"
                                            onClick={() => removeRule(idx)}
                                            className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </form>

                {/* Footer */}
                <div className="p-6 border-t border-slate-100 bg-slate-50 flex gap-3">
                    <button 
                        type="button" 
                        onClick={onClose}
                        className="flex-1 py-3.5 bg-white border border-slate-200 text-slate-700 font-bold text-sm rounded-2xl hover:bg-slate-100 transition-all"
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={handleSubmit}
                        disabled={createMutation.isPending || updateMutation.isPending}
                        className="flex-1 py-3.5 bg-amber-500 text-white font-bold text-sm rounded-2xl hover:bg-amber-600 shadow-xl shadow-amber-100 transition-all flex items-center justify-center gap-2"
                    >
                        {(createMutation.isPending || updateMutation.isPending) ? (
                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <>
                                <Star size={18} />
                                Save VIP Deal
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PrivateDealForm;
