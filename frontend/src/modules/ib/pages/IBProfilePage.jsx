import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ibApi } from '../api/ibApi';
import { 
    User, 
    Mail, 
    Shield, 
    Link as LinkIcon, 
    Copy, 
    Bell, 
    Save, 
    Key, 
    ArrowLeft,
    CheckCircle2,
    ToggleLeft,
    ToggleRight,
    Loader2,
    Lock
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';

import DashboardLayout from '../../../components/DashboardLayout';

const ProfileSection = ({ title, icon: Icon, children }) => (
    <div className="bg-white rounded-[2.5rem] border border-slate-200 p-8 shadow-sm flex flex-col gap-6 animate-in fade-in duration-500">
        <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600">
                <Icon size={24} />
            </div>
            <div>
                <h3 className="text-xl font-bold text-slate-800 tracking-tight">{title}</h3>
                <div className="h-0.5 w-10 bg-blue-600 rounded-full mt-1" />
            </div>
        </div>
        <div className="space-y-6">
            {children}
        </div>
    </div>
);

const IBProfilePage = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    
    // Fetch current user data
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    
    // Local States
    const [profileData, setProfileData] = useState({
        firstName: user.firstName || '',
        email: user.email || '',
        phone: user.phone || ''
    });

    const [passwordData, setPasswordData] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    });

    const [notifications, setNotifications] = useState(user.notificationPreferences || {
        commissions: true,
        newReferrals: true,
        marketing: false
    });

    // Mutations
    const updateProfileMutation = useMutation({
        mutationFn: (data) => ibApi.updateProfile(data),
        onSuccess: (res) => {
            if (res.user) {
                localStorage.setItem('user', JSON.stringify(res.user));
                toast.success('Profile updated successfully');
            }
        },
        onError: (err) => toast.error(err.message || 'Update failed')
    });

    const changePasswordMutation = useMutation({
        mutationFn: (data) => ibApi.changePassword(data),
        onSuccess: () => {
            toast.success('Password changed successfully');
            setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
        },
        onError: (err) => toast.error(err.response?.data?.message || 'Password change failed')
    });

    // Handlers
    const handleProfileSubmit = (e) => {
        e.preventDefault();
        updateProfileMutation.mutate({ 
            userId: user._id, 
            firstName: profileData.firstName,
            notificationPreferences: notifications
        });
    };

    const handlePasswordSubmit = (e) => {
        e.preventDefault();
        if (passwordData.newPassword !== passwordData.confirmPassword) {
            return toast.error('Passwords do not match');
        }
        changePasswordMutation.mutate({
            userId: user._id,
            currentPassword: passwordData.currentPassword,
            newPassword: passwordData.newPassword
        });
    };

    const copyReferralLink = () => {
        const link = `${window.location.origin}/register?ref=${user.referralCode}`;
        navigator.clipboard.writeText(link);
        toast.info('Referral link copied to clipboard');
    };

    const togglePref = (key) => {
        const newPrefs = { ...notifications, [key]: !notifications[key] };
        setNotifications(newPrefs);
        // Auto-save preference
        updateProfileMutation.mutate({ 
            userId: user._id, 
            notificationPreferences: newPrefs 
        });
    };

    return (
        <DashboardLayout 
            title="IB Settings" 
            subtitle="Manage your partner identity and security"
        >
            <div className="space-y-8">
                {/* Secondary Header / Controls */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                        <button 
                            onClick={() => navigate('/ib')}
                            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-50 transition-all shadow-sm"
                        >
                            <ArrowLeft size={18} />
                            <span>Back to Dashboard</span>
                        </button>
                    </div>

                    <div className="hidden md:flex gap-3">
                        <div className="px-6 py-3 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-center gap-2">
                            <CheckCircle2 size={18} className="text-emerald-500" />
                            <span className="text-xs font-bold text-emerald-600 uppercase tracking-widest">Active Partner</span>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Left Column: Profile & Referral */}
                    <div className="lg:col-span-12 xl:col-span-7 space-y-8">
                        {/* Profile Information */}
                        <ProfileSection title="Personal Identity" icon={User}>
                            <form onSubmit={handleProfileSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Full Name</label>
                                    <input 
                                        type="text" 
                                        value={profileData.firstName}
                                        onChange={(e) => setProfileData({...profileData, firstName: e.target.value})}
                                        className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-700 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 transition-all shadow-sm"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Email Address</label>
                                    <div className="relative">
                                        <input 
                                            type="email" 
                                            value={profileData.email}
                                            readOnly
                                            className="w-full px-5 py-4 bg-slate-100 border border-slate-200 rounded-2xl text-sm font-bold text-slate-400 cursor-not-allowed outline-none"
                                        />
                                        <div className="absolute right-4 top-1/2 -translate-y-1/2">
                                            <Lock size={16} className="text-slate-300" />
                                        </div>
                                    </div>
                                </div>
                                <div className="md:col-span-2 flex justify-end">
                                    <button 
                                        type="submit"
                                        disabled={updateProfileMutation.isPending}
                                        className="flex items-center gap-2 px-8 py-4 bg-blue-600 text-white rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-blue-700 transition-all active:scale-95 shadow-xl shadow-blue-100 disabled:opacity-50"
                                    >
                                        {updateProfileMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                                        Save Profile
                                    </button>
                                </div>
                            </form>
                        </ProfileSection>

                        {/* Referral Info */}
                        <ProfileSection title="Partner Recruitment" icon={LinkIcon}>
                            <div className="p-6 bg-slate-900 rounded-[2rem] text-white relative overflow-hidden group shadow-xl">
                                <div className="absolute right-0 top-0 w-32 h-32 bg-blue-600 opacity-10 rounded-full -mr-16 -mt-16 blur-3xl group-hover:scale-150 transition-transform duration-1000" />
                                <div className="relative z-10 space-y-6">
                                    <div>
                                        <p className="text-white/60 text-[10px] font-bold uppercase tracking-widest">Your Referral Code</p>
                                        <h4 className="text-4xl font-bold tracking-tighter">{user.referralCode}</h4>
                                    </div>
                                    <div className="flex flex-col md:flex-row items-center gap-4">
                                        <div className="flex-1 w-full p-4 bg-white/5 border border-white/10 rounded-2xl text-xs font-medium font-mono truncate">
                                            {window.location.origin}/register?ref={user.referralCode}
                                        </div>
                                        <button 
                                            onClick={copyReferralLink}
                                            className="w-full md:w-auto flex items-center justify-center gap-2 px-6 py-4 bg-white text-slate-900 rounded-2xl text-[10px] font-bold uppercase tracking-widest hover:bg-slate-50 transition-all active:scale-95 shadow-lg"
                                        >
                                            <Copy size={16} />
                                            Copy Link
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </ProfileSection>
                    </div>

                    {/* Right Column: Security & Preferences */}
                    <div className="lg:col-span-12 xl:col-span-5 space-y-8">
                        {/* Security */}
                        <ProfileSection title="Security Hub" icon={Key}>
                            <form onSubmit={handlePasswordSubmit} className="space-y-5">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Current Password</label>
                                    <input 
                                        type="password" 
                                        value={passwordData.currentPassword}
                                        onChange={(e) => setPasswordData({...passwordData, currentPassword: e.target.value})}
                                        className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-700 focus:outline-none focus:border-blue-500 transition-all shadow-sm"
                                        placeholder="••••••••"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">New Password</label>
                                    <input 
                                        type="password" 
                                        value={passwordData.newPassword}
                                        onChange={(e) => setPasswordData({...passwordData, newPassword: e.target.value})}
                                        className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-700 focus:outline-none focus:border-blue-500 transition-all shadow-sm"
                                        placeholder="Min. 6 characters"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Confirm Password</label>
                                    <input 
                                        type="password" 
                                        value={passwordData.confirmPassword}
                                        onChange={(e) => setPasswordData({...passwordData, confirmPassword: e.target.value})}
                                        className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-700 focus:outline-none focus:border-blue-500 transition-all shadow-sm"
                                        placeholder="Repeat new password"
                                    />
                                </div>
                                <button 
                                    type="submit"
                                    disabled={changePasswordMutation.isPending}
                                    className="w-full flex items-center justify-center gap-2 px-8 py-5 bg-slate-900 text-white rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-slate-800 transition-all active:scale-95 shadow-xl shadow-slate-200 disabled:opacity-50"
                                >
                                    {changePasswordMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Shield size={16} />}
                                    Update Password
                                </button>
                            </form>
                        </ProfileSection>

                        {/* Preferences */}
                        <ProfileSection title="Partner Preferences" icon={Bell}>
                            <div className="space-y-4">
                                {[
                                    { id: 'commissions', label: 'Commission Alerts', desc: 'Notify me when I earn a new commission' },
                                    { id: 'newReferrals', label: 'Network Growth', desc: 'Notify me when a new partner joins' },
                                    { id: 'marketing', label: 'Partner Insights', desc: 'Receive periodic growth tips and news' }
                                ].map((pref) => (
                                    <div key={pref.id} className="flex items-center justify-between p-5 bg-slate-50 rounded-2xl border border-slate-100 group hover:border-blue-200 transition-all shadow-sm">
                                        <div className="flex-1">
                                            <h4 className="text-sm font-bold text-slate-800 uppercase tracking-tight">{pref.label}</h4>
                                            <p className="text-[10px] font-medium text-slate-400 uppercase tracking-widest mt-1">{pref.desc}</p>
                                        </div>
                                        <button 
                                            onClick={() => togglePref(pref.id)}
                                            className={`p-2 transition-all duration-300 ${notifications[pref.id] ? 'text-blue-600 scale-110' : 'text-slate-300'}`}
                                        >
                                            {notifications[pref.id] ? <ToggleRight size={32} /> : <ToggleLeft size={32} />}
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </ProfileSection>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
};

export default IBProfilePage;
