import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ibApi } from '../api/ibApi';
import { useIBStats } from '../hooks/useIBStats';
import { 
    Copy, 
    Check, 
    Share2, 
    ArrowLeft, 
    MessageCircle, 
    Send, 
    ShieldCheck, 
    Users, 
    TrendingUp,
    Loader2,
    QrCode,
    ChevronLeft
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { QRCodeCanvas } from 'qrcode.react';
import { Download, ExternalLink } from 'lucide-react';

import Sidebar from '../../../components/Sidebar';
import NavbarClient from '../../../components/NavbarClient';
import { useSidebar } from '../../../context/SidebarContext';
import { useTheme } from '../../../context/ThemeContext';
import IBOnboarding from '../components/IBOnboarding';

const ReferralPage = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { isDarkMode } = useTheme();
    const { sidebarExpanded } = useSidebar();
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const [copiedLink, setCopiedLink] = useState(false);
    const [copiedCode, setCopiedCode] = useState(false);

    // Fetch IB Status / Referral Info
    const { data: referral, isLoading: refLoading } = useQuery({
        queryKey: ['ib', 'referral'],
        queryFn: ibApi.getMyReferralInfo,
        retry: false
    });

    const { data: stats } = useIBStats();

    const referralCode = referral?.referralCode || '';
    const referralLink = `${window.location.origin}/register?ref=${referralCode}`;

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const handleCopyLink = () => {
        navigator.clipboard.writeText(referralLink);
        setCopiedLink(true);
        toast.info('Referral link copied!');
        setTimeout(() => setCopiedLink(false), 2000);
    };

    const handleCopyCode = () => {
        navigator.clipboard.writeText(referralCode);
        setCopiedCode(true);
        toast.info('Referral code copied!');
        setTimeout(() => setCopiedCode(false), 2000);
    };

    const shareOnWhatsApp = () => {
        const text = `Join HCF Invest and trade with institutional tools! Register here: ${referralLink}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    };

    const shareOnTelegram = () => {
        const text = `Join HCF Invest and trade with institutional tools!`;
        window.open(`https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodeURIComponent(text)}`, '_blank');
    };

    const downloadQRCode = () => {
        const canvas = document.getElementById('referral-qr-canvas');
        if (!canvas) return;
        
        const url = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = `HCF-Referral-${referralCode}.png`;
        link.href = url;
        link.click();
        toast.success('QR Code download started');
    };

    const handleNativeShare = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: 'Join HCF Invest',
                    text: `Register as an IB partner and earn high commissions with HCF Invest!`,
                    url: referralLink,
                });
            } catch (err) {
                if (err.name !== 'AbortError') handleCopyLink();
            }
        } else {
            handleCopyLink();
        }
    };

    return (
        <div className="min-h-screen flex bg-gray-50 text-gray-800">
            {!isMobile && <Sidebar activeMenu="IB Dashboard" />}

            <main
                className={`flex-1 overflow-y-auto transition-all duration-300 ${
                    isMobile
                    ? "pt-14 p-4"
                    : sidebarExpanded
                    ? "ml-[280px] p-6"
                    : "ml-[64px] p-6"
                }`}
            >
                {!isMobile && (
                    <NavbarClient title="Referral Program" subtitle="Manage your invites and grow your trading network" />
                )}

                <div className="max-w-7xl mx-auto w-full">
                    {refLoading ? (
                        <div className="flex flex-col items-center justify-center py-48 gap-4 animate-in fade-in duration-500">
                            <Loader2 className="animate-spin text-blue-600" size={40} />
                            <p className="text-sm font-semibold text-gray-400 font-manrope uppercase tracking-widest">Validating Status</p>
                        </div>
                    ) : (!referral?.isIB || !referral?.referralCode) ? (
                        <IBOnboarding 
                            status={referral?.applicationStatus || 'NOT_APPLIED'} 
                            onRefresh={() => queryClient.invalidateQueries({ queryKey: ['ib', 'referral'] })}
                        />
                    ) : (
                        <div className="animate-in fade-in duration-700 space-y-6">
                            {/* Navigation Bar */}
                            <div className="flex items-center justify-between">
                                <button 
                                    onClick={() => navigate('/ib')}
                                    className="flex items-center gap-2 text-sm font-bold text-gray-400 hover:text-blue-600 transition-colors uppercase tracking-wider"
                                >
                                    <ChevronLeft size={20} />
                                    Back to Dashboard
                                </button>
                                <div className="hidden md:flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-full text-[10px] font-bold uppercase tracking-widest">
                                    <ShieldCheck size={14} />
                                    Active Partner Status
                                </div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                                {/* Left Column: Share Infrastructure */}
                                <div className="lg:col-span-8 space-y-8">
                                    {/* Main Sharing Card */}
                                    <div className="bg-white rounded-2xl border border-gray-200 p-8 md:p-12 shadow-sm">
                                        <div className="max-w-2xl">
                                            <h2 className="font-poppins text-3xl font-bold text-gray-900 mb-4 tracking-tight">Expand Your Network</h2>
                                            <p className="font-manrope text-gray-500 text-lg leading-relaxed mb-10">
                                                Share your unique referral link or code with potential partners. 
                                                All traders who register through you will be automatically placed in your network hierarchy.
                                            </p>

                                            <div className="space-y-10">
                                                {/* Referral Link Input */}
                                                <div className="space-y-3">
                                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Your Referral Link</label>
                                                    <div className="flex flex-col sm:flex-row gap-3">
                                                        <div className="flex-1 bg-gray-50 border border-gray-100 rounded-xl px-6 py-4 text-sm font-mono text-gray-600 truncate flex items-center">
                                                            {referralLink}
                                                        </div>
                                                        <button 
                                                            onClick={handleCopyLink}
                                                            className={`flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-xs font-bold uppercase tracking-widest transition-all shadow-md active:scale-95 ${copiedLink ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
                                                        >
                                                            {copiedLink ? <Check size={18} /> : <Copy size={18} />}
                                                            {copiedLink ? 'Copied' : 'Copy Link'}
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Grid for Code and Social */}
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                                    <div className="space-y-3">
                                                        <label className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Referral Code</label>
                                                        <div className="flex gap-3">
                                                            <div className="flex-1 bg-blue-50 text-blue-700 rounded-xl px-6 py-4 font-poppins font-bold text-xl tracking-widest flex items-center justify-center border border-blue-100">
                                                                {referralCode}
                                                            </div>
                                                            <button 
                                                                onClick={handleCopyCode}
                                                                className={`p-4 rounded-xl transition-all shadow-sm border ${copiedCode ? 'bg-emerald-600 text-white border-emerald-500' : 'bg-white text-gray-400 border-gray-200 hover:text-gray-900'}`}
                                                            >
                                                                {copiedCode ? <Check size={20} /> : <Copy size={20} />}
                                                            </button>
                                                        </div>
                                                    </div>
                                                    <div className="space-y-3">
                                                        <label className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Social Broadcast</label>
                                                        <div className="flex gap-3">
                                                            <button 
                                                                onClick={shareOnWhatsApp}
                                                                className="flex-1 bg-white border border-gray-100 rounded-xl flex items-center justify-center gap-3 py-4 text-xs font-bold text-emerald-600 hover:bg-emerald-50 transition shadow-sm"
                                                            >
                                                                <MessageCircle size={20} /> WhatsApp
                                                            </button>
                                                            <button 
                                                                onClick={shareOnTelegram}
                                                                className="flex-1 bg-white border border-gray-100 rounded-xl flex items-center justify-center gap-3 py-4 text-xs font-bold text-sky-600 hover:bg-sky-50 transition shadow-sm"
                                                            >
                                                                <Send size={20} /> Telegram
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Simplified Stats Footer */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm flex items-center gap-6">
                                            <div className="w-14 h-14 bg-orange-50 text-orange-600 rounded-2xl flex items-center justify-center shadow-sm">
                                                <Users size={28} />
                                            </div>
                                            <div>
                                                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-0.5">Network Scale</p>
                                                <p className="font-poppins text-2xl font-bold text-gray-900">{stats?.totalReferrals || 0} Registered</p>
                                            </div>
                                        </div>
                                        <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm flex items-center gap-6">
                                            <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shadow-sm">
                                                <TrendingUp size={28} />
                                            </div>
                                            <div>
                                                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-0.5">Revenue Impact</p>
                                                <p className="font-poppins text-2xl font-bold text-emerald-600">${(stats?.totalEarned || 0).toLocaleString()} Earned</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Right Column: Tools & Strategy */}
                                <div className="lg:col-span-4 space-y-8">
                                    {/* QR Code Tool */}
                                    <div className="bg-gray-900 rounded-3xl p-10 shadow-xl overflow-hidden relative group">
                                        <div className="relative z-10 flex flex-col items-center">
                                            <div className="bg-white p-6 rounded-3xl shadow-2xl mb-8 group-hover:scale-105 transition-transform duration-500">
                                                <QRCodeCanvas 
                                                    id="referral-qr-canvas"
                                                    value={referralLink}
                                                    size={256}
                                                    style={{ height: "auto", maxWidth: "100%", width: "100%" }}
                                                    level="H"
                                                    includeMargin={false}
                                                />
                                            </div>
                                            <h3 className="font-poppins text-lg font-bold text-white mb-2">Registration QR</h3>
                                            <p className="text-gray-400 text-xs text-center leading-relaxed mb-8">
                                                Download or show this QR code to prospective partners for instant mobile registration.
                                            </p>

                                            <div className="w-full grid grid-cols-2 gap-3">
                                                <button 
                                                    onClick={downloadQRCode}
                                                    className="flex items-center justify-center gap-2 py-3 bg-white/10 hover:bg-white text-white hover:text-gray-900 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 border border-white/10"
                                                >
                                                    <Download size={14} /> Download
                                                </button>
                                                <button 
                                                    onClick={handleNativeShare}
                                                    className="flex items-center justify-center gap-2 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 shadow-lg shadow-blue-900/20"
                                                >
                                                    <Share2 size={14} /> Share Link
                                                </button>
                                            </div>
                                        </div>
                                        {/* Subtle pattern background */}
                                        <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-3xl" />
                                        <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/5 rounded-full blur-3xl" />
                                    </div>

                                    {/* Partner Best Practices */}
                                    <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
                                        <h3 className="font-poppins text-sm font-bold text-gray-900 uppercase tracking-widest mb-6 border-b border-gray-50 pb-4">Strategy Guide</h3>
                                        <div className="space-y-6">
                                            {[
                                                { title: 'Leverage Communities', desc: 'Share your code in trading groups where people look for institutional liquidity.' },
                                                { title: 'Multi-Tiered Focus', desc: 'Encourage your direct partners to recruit as well to maximize your Level 2 overrides.' },
                                                { title: 'Provide Support', desc: 'Active traders generate more commission. Helping your network stay active benefits you.' }
                                            ].map((item, i) => (
                                                <div key={i} className="space-y-1.5">
                                                    <h4 className="text-xs font-bold text-gray-900 flex items-center gap-2">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                                        {item.title}
                                                    </h4>
                                                    <p className="text-xs text-gray-400 leading-relaxed pl-3.5">{item.desc}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
};

export default ReferralPage;
