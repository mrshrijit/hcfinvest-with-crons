// AdminCopyTrade.jsx

import { API_URL } from '../config/api'
import { useState, useEffect } from 'react'
import AdminLayout from '../components/AdminLayout'
import { toast } from "react-toastify";
import { 
  Copy,
  Plus,
  Search,
  Eye,
  Edit,
  Trash2,
  Users,
  TrendingUp,
  DollarSign,
  Star,
  Check,
  X,
  Clock,
  Shield,
  Activity,
  AlertCircle
} from 'lucide-react'
import { useTheme } from '../context/ThemeContext'

const AdminCopyTrade = () => {
  const { modeColors } = useTheme()
  const [searchTerm, setSearchTerm] = useState('')
  const [activeTab, setActiveTab] = useState('applications')
  const [masters, setMasters] = useState([])
  const [applications, setApplications] = useState([])
  const [followers, setFollowers] = useState([])
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [selectedMaster, setSelectedMaster] = useState(null)
  const [showApproveModal, setShowApproveModal] = useState(false)
  const [approveForm, setApproveForm] = useState({
    approvedCommissionPercentage: 10,
    adminSharePercentage: 30
  })

  const adminUser = JSON.parse(localStorage.getItem('adminUser') || '{}')

  useEffect(() => {
    fetchDashboard()
    fetchMasters()
    fetchApplications()
    fetchFollowers()
  }, [])

  const fetchDashboard = async () => {
    try {
      const res = await fetch(`${API_URL}/copy/admin/dashboard`)
      const data = await res.json()
      setDashboard(data.dashboard)
    } catch (error) {
      console.error('Error fetching dashboard:', error)
    }
  }

  const fetchMasters = async () => {
    try {
      const res = await fetch(`${API_URL}/copy/admin/masters`)
      const data = await res.json()
      setMasters(data.masters || [])
    } catch (error) {
      console.error('Error fetching masters:', error)
    }
    setLoading(false)
  }

  const fetchApplications = async () => {
    try {
      const res = await fetch(`${API_URL}/copy/admin/applications`)
      const data = await res.json()
      setApplications(data.applications || [])
    } catch (error) {
      console.error('Error fetching applications:', error)
    }
  }

  const fetchFollowers = async () => {
    try {
      const res = await fetch(`${API_URL}/copy/admin/followers`)
      const data = await res.json()
      setFollowers(data.followers || [])
    } catch (error) {
      console.error('Error fetching followers:', error)
    }
  }

  const handleApprove = async () => {
    if (!selectedMaster) return
    try {
      const res = await fetch(`${API_URL}/copy/admin/approve/${selectedMaster._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminId: adminUser._id,
          ...approveForm
        })
      })
      const data = await res.json()
      if (data.master) {
        toast.success('Master approved successfully ✅')
        setShowApproveModal(false)
        setSelectedMaster(null)
        fetchMasters()
        fetchApplications()
        fetchDashboard()
      }
    } catch (error) {
      console.error('Error approving master:', error)
      toast.error('Failed to approve master ❌')
    }
  }

  const handleReject = async (masterId) => {
    const reason = prompt('Enter rejection reason:')
    if (!reason) return
    
    try {
      const res = await fetch(`${API_URL}/copy/admin/reject/${masterId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminId: adminUser._id,
          rejectionReason: reason
        })
      })
      const data = await res.json()
      if (data.master) {
        toast.success('Master rejected ✅')
        fetchMasters()
        fetchApplications()
        fetchDashboard()
      }
    } catch (error) {
      console.error('Error rejecting master:', error)
      toast.error('Failed to reject master ❌')
    }
  }

  const handleSuspend = async (masterId) => {
    if (!confirm('Are you sure you want to suspend this master?')) return
    
    try {
      const res = await fetch(`${API_URL}/copy/admin/suspend/${masterId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminId: adminUser._id })
      })
      const data = await res.json()
      if (data.master) {
        toast.success('Master suspended ✅')
        fetchMasters()
        fetchDashboard()
      }
    } catch (error) {
      console.error('Error suspending master:', error)
      toast.error('Failed to suspend master ❌')
    }
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'ACTIVE': return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700 border border-green-200">Active</span>
      case 'PENDING': return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 border border-amber-200">Pending</span>
      case 'SUSPENDED': return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700 border border-red-200">Suspended</span>
      default: return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">{status}</span>
    }
  }

  const filteredMasters = masters.filter(m => 
    m.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.userId?.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.userId?.email?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <AdminLayout title="Copy Trade Management" subtitle="Monitor masters, approval queue and follower network">
      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Verified Masters', value: dashboard?.masters?.active || 0, sub: `${dashboard?.masters?.pending || 0} pending`, icon: Shield, color: 'blue' },
          { label: 'Active Followers', value: dashboard?.followers?.active || 0, sub: 'Total copy nodes', icon: Users, color: 'indigo' },
          { label: 'Total Volume', value: dashboard?.copyTrades?.total || 0, sub: `${dashboard?.copyTrades?.open || 0} open trades`, icon: Activity, color: 'emerald' },
          { label: 'Admin Revenue', value: `$${dashboard?.adminPool?.toFixed(2) || '0.00'}`, sub: 'Settlement pool', icon: DollarSign, color: 'purple' }
        ].map((stat, i) => (
          <div key={i} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-start mb-3">
              <div className={`p-2 rounded-lg bg-${stat.color}-50 text-${stat.color}-600`}>
                <stat.icon size={20} />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-slate-900">{stat.value}</h3>
            <p className="text-sm font-medium text-slate-500 mt-1">{stat.label}</p>
            <div className="mt-3 pt-3 border-t border-slate-50 flex items-center gap-1.5">
              <Clock size={12} className="text-slate-400" />
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{stat.sub}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Primary Navigation */}
      <div className="flex flex-wrap gap-2 mb-6">
        {[
          { id: 'applications', label: 'Approval Queue', count: applications.length, icon: Clock },
          { id: 'masters', label: 'Master Registry', count: masters.length, icon: Star },
          { id: 'followers', label: 'Follower Graph', count: followers.length, icon: Users }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2.5 px-5 py-2.5 rounded-lg text-sm font-bold transition-all ${
              activeTab === tab.id 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' 
                : 'bg-white text-slate-500 hover:bg-slate-50 border border-slate-200'
            }`}
          >
            <tab.icon size={16} />
            {tab.label}
            {tab.count > 0 && (
              <span className={`ml-1 px-1.5 py-0.5 rounded-md text-[10px] ${activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content Container */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        
        {activeTab === 'applications' && (
          <div className="p-0">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Pending Applications</h2>
              <AlertCircle size={14} className="text-slate-400" />
            </div>
            {applications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <Clock size={40} className="mb-3 opacity-20" />
                <p className="text-sm font-medium">No pending applications found</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {applications.map(app => (
                  <div key={app._id} className="p-6 flex flex-col sm:flex-row items-center justify-between gap-4 hover:bg-slate-50/30 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-lg border border-blue-100">
                        {app.displayName?.charAt(0)}
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900">{app.displayName}</h4>
                        <p className="text-sm text-slate-500 font-medium">{app.userId?.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-lg font-bold text-slate-900">{app.requestedCommissionPercentage}%</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Fee Request</p>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => handleReject(app._id)} className="px-4 py-2 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg border border-red-100 transition-colors">Decline</button>
                        <button onClick={() => { setSelectedMaster(app); setShowApproveModal(true) }} className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors">Authorize</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'masters' && (
          <div className="p-0">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Active Master Traders</h2>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search masters..." 
                  className="pl-9 pr-4 py-1.5 bg-white border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none w-full sm:w-64"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                    <th className="px-6 py-4">Trader</th>
                    <th className="px-6 py-4">Followers</th>
                    <th className="px-6 py-4">Commission</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-sm">
                  {filteredMasters.map(master => (
                    <tr key={master._id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center font-bold text-xs">
                            {master.displayName?.charAt(0)}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">{master.displayName}</p>
                            <p className="text-[11px] text-slate-500 font-medium">{master.userId?.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-700">{master.stats?.activeFollowers || 0}</td>
                      <td className="px-6 py-4 font-bold text-slate-700">{master.approvedCommissionPercentage}%</td>
                      <td className="px-6 py-4">{getStatusBadge(master.status)}</td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-1.5">
                          {master.status === 'ACTIVE' && (
                            <button onClick={() => handleSuspend(master._id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all" title="Suspend"><Trash2 size={16} /></button>
                          )}
                          <button className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all" title="View Details"><Eye size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'followers' && (
          <div className="p-0">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Social Copy Graph</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                    <th className="px-6 py-4">Follower</th>
                    <th className="px-6 py-4">Following</th>
                    <th className="px-6 py-4">Mode</th>
                    <th className="px-6 py-4 text-right">Total Trades</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-sm">
                  {followers.map(f => (
                    <tr key={f._id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4 font-bold text-slate-900">{f.followerId?.firstName}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Star size={12} className="text-amber-500" />
                          <span className="font-bold text-slate-700">{f.masterId?.displayName}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded uppercase tracking-tighter">
                          {f.copyMode === 'FIXED_LOT' ? `Fixed: ${f.copyValue}` : `${f.copyValue}x Multiplier`}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-slate-700">{f.stats?.totalCopiedTrades || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modern Simple Approval Modal */}
      {showApproveModal && selectedMaster && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl overflow-hidden border border-slate-200">
            <div className="p-6 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">Approve Master Account</h3>
              <p className="text-sm text-slate-500 mt-1">Configuring protocol for <span className="font-bold text-slate-900">{selectedMaster.displayName}</span></p>
            </div>
            
            <div className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Trader Commission (%)</label>
                <div className="relative">
                  <input 
                    type="number" 
                    value={approveForm.approvedCommissionPercentage} 
                    onChange={(e) => setApproveForm(prev => ({ ...prev, approvedCommissionPercentage: parseFloat(e.target.value) }))} 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-lg font-bold text-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">%</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Platform Fee Share (%)</label>
                <div className="relative">
                  <input 
                    type="number" 
                    value={approveForm.adminSharePercentage} 
                    onChange={(e) => setApproveForm(prev => ({ ...prev, adminSharePercentage: parseFloat(e.target.value) }))} 
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-lg font-bold text-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">%</span>
                </div>
              </div>

              <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 flex gap-3">
                <Shield size={18} className="text-blue-600 flex-shrink-0 mt-0.5" />
                <p className="text-[11px] font-medium text-blue-700 leading-relaxed">
                  Approval will allow this user to broadcast signals to followers. All trades will be subject to the configured commission logic.
                </p>
              </div>
            </div>

            <div className="p-6 bg-slate-50 flex gap-3">
              <button onClick={() => setShowApproveModal(false)} className="flex-1 px-4 py-2.5 text-sm font-bold text-slate-600 hover:text-slate-900 transition-colors">Cancel</button>
              <button onClick={handleApprove} className="flex-1 px-4 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors">Confirm Approval</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}

export default AdminCopyTrade
