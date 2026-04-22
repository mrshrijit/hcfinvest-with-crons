import React, { useState } from 'react';
import { 
    Award, 
    TrendingUp, 
    Users, 
    ArrowRight, 
    Clock, 
    AlertCircle,
    Loader2,
    Coins,
    BarChart3,
    Zap,
    Globe,
    ChevronRight,
    Shield
} from 'lucide-react';
import { useApplyIB } from '../hooks/useIB';
import { toast } from 'react-toastify';
import { useQueryClient } from '@tanstack/react-query';

const IBOnboarding = ({ status = 'NOT_APPLIED', onRefresh }) => {
    const applyMutation = useApplyIB();
    const queryClient = useQueryClient();
    const [isApplying, setIsApplying] = useState(false);

    const handleApply = async () => {
        setIsApplying(true);
        try {
            await applyMutation.mutateAsync();
            toast.success('Your partnership application has been submitted!');
            queryClient.invalidateQueries({ queryKey: ['ib', 'referral'] });
            if (onRefresh) onRefresh();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to submit application. Please contact support.');
        } finally {
            setIsApplying(false);
        }
    };

    const features = [
        {
            icon: <Coins className="text-emerald-600" size={24} />,
            title: "Multi-Tiered Rebates",
            desc: "Earn high-yield commissions from direct referrals and overrides up to 5 levels deep."
        },
        {
            icon: <BarChart3 className="text-blue-600" size={24} />,
            title: "Partner Analytics",
            desc: "Access professional tracking tools, real-time analytics, and hierarchy visualization."
        },
        {
            icon: <Zap className="text-amber-500" size={24} />,
            title: "Instant Credits",
            desc: "Commission credits are settled instantly to your wallet as your network trades."
        },
        {
            icon: <Globe className="text-blue-500" size={24} />,
            title: "Global Network",
            desc: "Scale your partnership globally with multi-currency support and high-performance execution."
        }
    ];

    if (status === 'PENDING') {
        return (
            <div className="max-w-xl mx-auto py-20 px-6 text-center animate-in fade-in duration-500">
                <div className="w-20 h-20 bg-amber-50 border border-amber-100 rounded-2xl flex items-center justify-center mx-auto mb-8 shadow-sm">
                    <Clock size={40} className="text-amber-500 animate-pulse" />
                </div>
                <h2 className="font-poppins text-2xl font-bold text-gray-900 mb-4 uppercase tracking-tight">Application Status: Pending</h2>
                <p className="font-manrope text-gray-500 mb-10 leading-relaxed">
                    Our compliance team is currently verifying your profile for the IB program. 
                    Institutional reviews typically take 24-48 hours.
                </p>
                <div className="bg-white border border-gray-200 rounded-2xl p-6 flex items-start gap-4 text-left shadow-sm">
                    <div className="bg-amber-50 p-2 rounded-lg">
                        <AlertCircle size={20} className="text-amber-600" />
                    </div>
                    <div>
                        <p className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-1">Check back soon</p>
                        <p className="text-sm text-gray-500">
                            Your institutional referral code and partner dashboard will be unlocked as soon as the review is complete.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    if (status === 'REJECTED') {
        return (
            <div className="max-w-xl mx-auto py-20 px-6 text-center animate-in fade-in duration-500">
                <div className="w-20 h-20 bg-rose-50 border border-rose-100 rounded-2xl flex items-center justify-center mx-auto mb-8 shadow-sm">
                    <AlertCircle size={40} className="text-rose-500" />
                </div>
                <h2 className="font-poppins text-2xl font-bold text-gray-900 mb-4 uppercase tracking-tight">Application Status: Rejected</h2>
                <p className="font-manrope text-gray-500 mb-10 leading-relaxed">
                    Thank you for your interest. Unfortunately, your profile does not meet our current partnership criteria.
                </p>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <button 
                        onClick={() => window.open('mailto:compliance@hcfinvest.com')}
                        className="px-6 py-3 bg-gray-900 text-white rounded-xl font-bold text-sm hover:bg-black transition-all shadow-md"
                    >
                        Appeal Decision
                    </button>
                    <button 
                        onClick={() => queryClient.invalidateQueries({ queryKey: ['ib', 'referral'] })}
                        className="px-6 py-3 bg-white border border-gray-200 text-gray-700 rounded-xl font-bold text-sm hover:bg-gray-50 transition-all shadow-sm"
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-6xl mx-auto py-4 md:py-8 px-6 animate-in fade-in duration-700">
            {/* Header section (Balanced) */}
            <div className="text-center mb-6 md:mb-8">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 border border-blue-100 rounded-full mb-3">
                    <Shield size={12} className="text-blue-600" />
                    <span className="text-[9px] font-bold text-blue-700 uppercase tracking-widest">HCF Partnership Program</span>
                </div>
                <h1 className="font-poppins text-2xl md:text-4xl font-bold text-gray-900 mb-3 tracking-tight">
                    Partner with <span className="text-blue-600">HCF Invest.</span>
                </h1>
                <p className="font-manrope text-sm md:text-base text-gray-500 max-w-xl mx-auto leading-relaxed">
                    Earn commissions by referring traders and build a professional referral network with real-time settlement and advanced tools.
                </p>
            </div>

            {/* Features section (Balanced 4-column) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5 mb-8 md:mb-10">
                {features.map((f, i) => (
                    <div key={i} className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:border-blue-100 transition-all flex flex-col items-center text-center lg:items-start lg:text-left">
                        <div className="w-10 h-10 bg-gray-50 rounded-lg flex items-center justify-center mb-4 text-blue-600">
                            {React.cloneElement(f.icon, { size: 20 })}
                        </div>
                        <h3 className="font-poppins text-sm font-bold text-gray-900 mb-2">{f.title}</h3>
                        <p className="font-manrope text-gray-500 text-[11px] leading-snug line-clamp-3">{f.desc}</p>
                    </div>
                ))}
            </div>

            {/* Application section (Balanced Height) */}
            <div className="bg-blue-600 rounded-[2rem] p-8 md:p-10 text-center text-white relative overflow-hidden shadow-xl shadow-blue-50">
                <div className="relative z-10 max-w-lg mx-auto">
                    <h2 className="font-poppins text-xl md:text-2xl font-bold mb-2 tracking-tight text-white">Ready to start earning?</h2>
                    <p className="text-blue-100 mb-6 text-xs md:text-sm opacity-90 font-manrope">
                        Join our community of professional Introducing Brokers and scale your business with HCF Invest.
                    </p>
                    <div className="flex flex-col items-center gap-6">
                        <button 
                            disabled={isApplying}
                            onClick={handleApply}
                            className="w-full sm:w-auto px-10 py-3.5 bg-white text-blue-600 rounded-xl font-bold text-[11px] uppercase tracking-widest hover:bg-gray-50 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg"
                        >
                            {isApplying ? (
                                <Loader2 size={16} className="animate-spin" />
                            ) : (
                                <>
                                    Become an IB Now
                                    <ArrowRight size={16} />
                                </>
                            )}
                        </button>
                        <div className="flex items-center gap-4 opacity-50">
                            <span className="text-[9px] font-bold uppercase tracking-widest">Compliance Verified</span>
                            <div className="w-1 h-1 rounded-full bg-white/40" />
                            <span className="text-[9px] font-bold uppercase tracking-widest text-white">Real-time Settlement</span>
                        </div>
                    </div>
                </div>
                {/* Subtle abstraction mask */}
                <div className="absolute top-0 right-0 w-1/3 h-full bg-gradient-to-l from-white/10 to-transparent" />
                <div className="absolute top-0 left-0 w-1/3 h-full bg-gradient-to-r from-white/10 to-transparent" />
            </div>
        </div>
    );
};

export default IBOnboarding;
