import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BarChart3,
  Building2,
  CalendarCheck,
  Check,
  FileText,
  FolderKanban,
  LayoutGrid,
  Shield,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { adminApi } from '../services/adminApi.js'
import { useToast } from '../../shared/context/ToastContext.jsx'
import { PortalShell } from '../../shared/components/PortalShell.jsx'
import { StatusBadge } from '../../shared/components/UniEventsBranding.jsx'
import { EmptyState, ErrorState, LoadingState } from '../../shared/components/States.jsx'

const PATH_TO_NAV = {
  '/admin': 'dashboard',
  '/admin/dashboard': 'dashboard',
  '/admin/events': 'events',
  '/admin/clubs': 'clubs',
  '/admin/users': 'users',
  '/admin/categories': 'categories',
  '/admin/analytics': 'analytics',
  '/admin/activity': 'activity',
}
const NAV_TO_PATH = {
  dashboard: '/admin',
  events: '/admin/events',
  clubs: '/admin/clubs',
  users: '/admin/users',
  categories: '/admin/categories',
  analytics: '/admin/analytics',
  activity: '/admin/activity',
}
const COLORS = ['#7546E8', '#367BEF', '#179B66', '#E59D1A', '#E04D8B']

export default function AdminPortal() {
  const location = useLocation()
  const navigate = useNavigate()
  const { notify } = useToast()

  const activeNav = PATH_TO_NAV[location.pathname] || 'dashboard'
  const setActiveNav = (key) => navigate(NAV_TO_PATH[key] || '/admin')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dashboard, setDashboard] = useState(null)
  const [analytics, setAnalytics] = useState(null)
  const [pendingEvents, setPendingEvents] = useState([])
  const [allEvents, setAllEvents] = useState([])
  const [pendingClubs, setPendingClubs] = useState([])
  const [users, setUsers] = useState([])
  const [categories, setCategories] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [activityLogs, setActivityLogs] = useState([])

  const [searchQuery, setSearchQuery] = useState('')
  const [rejectReasons, setRejectReasons] = useState({})
  const [busyId, setBusyId] = useState('')
  const [catName, setCatName] = useState('')
  const [catSlug, setCatSlug] = useState('')
  const [catDesc, setCatDesc] = useState('')

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const [dash, ana, pe, ae, pc, usr, cat, aud, act] = await Promise.all([
        adminApi.dashboard(),
        adminApi.analytics(),
        adminApi.pendingEvents({ page: 1, page_size: 50 }),
        adminApi.events({ page: 1, page_size: 50 }),
        adminApi.clubs({ page: 1, page_size: 50 }),
        adminApi.users({ page: 1, page_size: 50 }),
        adminApi.categories(),
        adminApi.auditLogs({ page: 1, page_size: 30 }),
        adminApi.activity({ page: 1, page_size: 30 }),
      ])
      setDashboard(dash)
      setAnalytics(ana)
      setPendingEvents(pe?.items || [])
      setAllEvents(ae?.items || [])
      setPendingClubs(pc?.items || [])
      setUsers(usr?.items || [])
      setCategories(cat?.items || [])
      setAuditLogs(aud?.items || [])
      setActivityLogs(act?.items || [])
    } catch (err) {
      setError(err.message || 'Unable to load admin portal.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const handleApproveEvent = async (id) => {
    setBusyId(id)
    try {
      await adminApi.approveEvent(id)
      notify('Event approved!')
      await loadAll(true)
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setBusyId('')
    }
  }

  const handleRejectEvent = async (id) => {
    setBusyId(id)
    try {
      await adminApi.rejectEvent(id, rejectReasons[id] || 'Needs updates before approval.')
      notify('Event rejected.')
      await loadAll(true)
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setBusyId('')
    }
  }

  const handleVerifyClub = async (id, approved) => {
    setBusyId(id)
    try {
      await adminApi.verifyClub(id, approved, approved ? 'Approved by admin' : rejectReasons[id] || 'Not approved')
      notify(approved ? 'Club approved!' : 'Club rejected.')
      await loadAll(true)
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setBusyId('')
    }
  }

  const handleToggleUserStatus = async (u) => {
    try {
      await adminApi.setUserStatus(u.id, !u.is_active)
      notify(`Account ${u.is_active ? 'deactivated' : 'activated'}.`)
      loadAll()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const handleChangeUserRole = async (u, role) => {
    try {
      await adminApi.setUserRole(u.id, role)
      notify(`Role updated to ${role}.`)
      loadAll()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const handleCreateCategory = async (e) => {
    e.preventDefault()
    try {
      await adminApi.createCategory({ name: catName.trim(), slug: catSlug.trim().toLowerCase(), description: catDesc.trim() })
      notify('Category created.')
      setCatName('')
      setCatSlug('')
      setCatDesc('')
      loadAll()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return users.filter((u) => !q || (u.email || '').toLowerCase().includes(q) || (u.full_name || '').toLowerCase().includes(q))
  }, [users, searchQuery])

  const statusChartData = useMemo(() => {
    const raw = analytics?.events_by_status
    if (Array.isArray(raw)) return raw.map((s) => ({ name: s.status, value: s.count ?? 0 }))
    return Object.entries(raw || {}).map(([name, value]) => ({ name, value }))
  }, [analytics])

  const categoryChartData = useMemo(() => {
    const items = analytics?.events_by_category || []
    return items.map((c) => ({ name: c.category || c.name, value: c.count ?? c.events ?? 0 }))
  }, [analytics])

  const navItems = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { key: 'events', label: 'Event Approvals', icon: CalendarCheck, badge: pendingEvents.length },
    { key: 'clubs', label: 'Club Approvals', icon: Building2, badge: pendingClubs.length },
    { key: 'users', label: 'User Management', icon: Users },
    { key: 'categories', label: 'Categories', icon: FolderKanban },
    { key: 'analytics', label: 'Analytics', icon: BarChart3 },
    { key: 'activity', label: 'Audit & Activity', icon: Activity },
  ]

  const sidebarFooter = (
    <div className="rounded-[14px] bg-gradient-to-b from-[#EDE9FC] to-[#E2DCFB] dark:from-[#231E42] dark:to-[#1C1836] p-3.5 flex items-center justify-between gap-2">
      <p className="text-[11.5px] font-semibold text-[#3C2F70] dark:text-[#DDD6FE] leading-snug">
        Governance.<br />Clarity.<br />Impact.
      </p>
      <div className="w-9 h-9 rounded-full bg-white/80 dark:bg-[#2B254D] text-[#7546E8] flex items-center justify-center shrink-0">
        <Shield className="w-4 h-4" />
      </div>
    </div>
  )

  return (
    <PortalShell
      navItems={navItems}
      activeNav={activeNav}
      onSelectNav={setActiveNav}
      searchPlaceholder="Search users, clubs, or events..."
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      sidebarFooter={sidebarFooter}
    >
      {loading ? (
        <LoadingState label="Loading admin governance console" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAll} />
      ) : (
        <>
          {activeNav === 'dashboard' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h1 className="text-[22px] font-bold text-[#151820] dark:text-[#F3F4FA]">Admin Governance Overview</h1>
                  <p className="text-[13px] text-[#626779] dark:text-[#9EA4BD]">Monitor platform-wide analytics, approve clubs &amp; events, and audit activity.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveNav('events')}
                  className="px-4 py-2 rounded-full ue-btn-gradient text-white text-[12px] font-semibold inline-flex items-center gap-1.5 w-fit cursor-pointer"
                >
                  <span>Review Queue</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 4 Pastel KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="ue-card p-4 flex items-center gap-3.5 cursor-pointer" onClick={() => setActiveNav('users')}>
                  <div className="w-10 h-10 rounded-[12px] bg-[#ECE7FC] dark:bg-[#7546E8]/20 text-[#7546E8] flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">Total Users</p>
                    <p className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA] tabular-nums">{dashboard?.total_users ?? users.length}</p>
                  </div>
                </div>
                <div className="ue-card p-4 flex items-center gap-3.5 cursor-pointer" onClick={() => setActiveNav('events')}>
                  <div className="w-10 h-10 rounded-[12px] bg-[#FFF1D4] dark:bg-[#E59D1A]/20 text-[#E59D1A] flex items-center justify-center shrink-0">
                    <CalendarCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">Pending Events</p>
                    <p className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA] tabular-nums">{dashboard?.pending_events ?? pendingEvents.length}</p>
                  </div>
                </div>
                <div className="ue-card p-4 flex items-center gap-3.5 cursor-pointer" onClick={() => setActiveNav('clubs')}>
                  <div className="w-10 h-10 rounded-[12px] bg-[#F8DFED] dark:bg-[#E04D8B]/20 text-[#E04D8B] flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">Pending Clubs</p>
                    <p className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA] tabular-nums">{dashboard?.pending_clubs ?? pendingClubs.length}</p>
                  </div>
                </div>
                <div className="ue-card p-4 flex items-center gap-3.5 cursor-pointer" onClick={() => setActiveNav('analytics')}>
                  <div className="w-10 h-10 rounded-[12px] bg-[#D9F3E7] dark:bg-[#179B66]/20 text-[#179B66] flex items-center justify-center shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">Registrations</p>
                    <p className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA] tabular-nums">{dashboard?.total_registrations ?? analytics?.registration_count ?? 0}</p>
                  </div>
                </div>
              </div>

              {/* Analytics Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 ue-card p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA]">Platform Events by Status</h2>
                    <button type="button" onClick={() => setActiveNav('analytics')} className="text-[12px] font-semibold text-[#7546E8] hover:underline cursor-pointer">
                      Full Analytics
                    </button>
                  </div>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={statusChartData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecebf2" />
                        <XAxis dataKey="name" tickLine={false} axisLine={false} />
                        <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                        <Tooltip />
                        <Area type="monotone" dataKey="value" stroke="#7546E8" fill="#DAD4F7" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 ue-card p-5">
                  <h2 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA] mb-3">Events by Category</h2>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={categoryChartData.filter((c) => c.value > 0)} dataKey="value" nameKey="name" innerRadius={44} outerRadius={78} label>
                          {categoryChartData.filter((c) => c.value > 0).map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Moderation Queues */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="ue-card p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-[15px] font-bold">Pending Club Requests ({pendingClubs.length})</h2>
                    <button type="button" onClick={() => setActiveNav('clubs')} className="text-[12px] font-semibold text-[#7546E8] hover:underline cursor-pointer">
                      Review all
                    </button>
                  </div>
                  {pendingClubs.length > 0 ? (
                    <div className="space-y-3">
                      {pendingClubs.slice(0, 4).map((c) => (
                        <div key={c.id} className="p-3 rounded-[12px] bg-[#F4F5FA] dark:bg-[#1E2236] flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[13px] font-bold">{c.name}</p>
                            <p className="text-[11.5px] text-[#626779]">{c.slug}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button type="button" disabled={busyId === c.id} onClick={() => handleVerifyClub(c.id, true)} className="px-3 py-1.5 rounded-full bg-[#D9F3E7] text-[#179B66] text-[11.5px] font-semibold cursor-pointer disabled:opacity-50">
                              {busyId === c.id ? 'Saving…' : 'Approve'}
                            </button>
                            <button type="button" disabled={busyId === c.id} onClick={() => handleVerifyClub(c.id, false)} className="px-3 py-1.5 rounded-full bg-[#FCE7EB] text-[#C83558] text-[11.5px] font-semibold cursor-pointer disabled:opacity-50">
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[12.5px] text-[#626779] py-4">No pending clubs.</p>
                  )}
                </div>

                <div className="ue-card p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-[15px] font-bold">Pending Event Proposals ({pendingEvents.length})</h2>
                    <button type="button" onClick={() => setActiveNav('events')} className="text-[12px] font-semibold text-[#7546E8] hover:underline cursor-pointer">
                      Review all
                    </button>
                  </div>
                  {pendingEvents.length > 0 ? (
                    <div className="space-y-3">
                      {pendingEvents.slice(0, 4).map((e) => (
                        <div key={e.id} className="p-3 rounded-[12px] bg-[#F4F5FA] dark:bg-[#1E2236] flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[13px] font-bold">{e.title}</p>
                            <p className="text-[11.5px] text-[#626779]">{e.club?.name} · {e.venue || e.event_type}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button type="button" disabled={busyId === e.id} onClick={() => handleApproveEvent(e.id)} className="px-3 py-1.5 rounded-full bg-[#D9F3E7] text-[#179B66] text-[11.5px] font-semibold cursor-pointer disabled:opacity-50">
                              {busyId === e.id ? 'Saving…' : 'Approve'}
                            </button>
                            <button type="button" disabled={busyId === e.id} onClick={() => handleRejectEvent(e.id)} className="px-3 py-1.5 rounded-full bg-[#FCE7EB] text-[#C83558] text-[11.5px] font-semibold cursor-pointer disabled:opacity-50">
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[12.5px] text-[#626779] py-4">No pending events.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeNav === 'events' && (
            <div className="space-y-5">
              <h1 className="text-[22px] font-bold">Event Moderation</h1>
              {pendingEvents.length > 0 ? (
                <div className="space-y-3">
                  {pendingEvents.map((e) => (
                    <div key={e.id} className="ue-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <StatusBadge status={e.status} />
                          <span className="text-[12px] text-[#626779]">{e.club?.name}</span>
                        </div>
                        <h3 className="text-[16px] font-bold">{e.title}</h3>
                        <p className="text-[12.5px] text-[#626779] mt-1">{e.description}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={rejectReasons[e.id] || ''}
                          onChange={(ev) => setRejectReasons((r) => ({ ...r, [e.id]: ev.target.value }))}
                          placeholder="Rejection reason (if rejecting)"
                          className="h-9 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] text-[12px]"
                        />
                        <button type="button" disabled={busyId === e.id} onClick={() => handleApproveEvent(e.id)} className="px-4 py-2 rounded-full bg-[#179B66] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50">
                          <Check className="w-3.5 h-3.5" /> {busyId === e.id ? 'Approving…' : 'Approve'}
                        </button>
                        <button type="button" disabled={busyId === e.id} onClick={() => handleRejectEvent(e.id)} className="px-4 py-2 rounded-full bg-[#C83558] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50">
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon={CalendarCheck} title="Event queue clear" detail="No pending events waiting for review." />
              )}

              <div className="ue-card overflow-x-auto">
                <div className="p-4 border-b border-[#ECEEF5] dark:border-[#262B42] font-bold text-[14px]">All Platform Events ({allEvents.length})</div>
                <table className="w-full text-left text-[12.5px]">
                  <thead className="border-b border-[#ECEEF5] dark:border-[#262B42] text-[#626779]">
                    <tr><th className="p-3">Title</th><th className="p-3">Club</th><th className="p-3">Status</th><th className="p-3">Start</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F1F7] dark:divide-[#262B42]">
                    {allEvents.map((e) => (
                      <tr key={e.id}>
                        <td className="p-3 font-semibold">{e.title}</td>
                        <td className="p-3 text-[#626779]">{e.club?.name}</td>
                        <td className="p-3"><StatusBadge status={e.status} /></td>
                        <td className="p-3 text-[#626779]">{new Date(e.start_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeNav === 'clubs' && (
            <div className="space-y-4">
              <h1 className="text-[22px] font-bold">Pending Club Verification</h1>
              {pendingClubs.length > 0 ? (
                <div className="space-y-3">
                  {pendingClubs.map((c) => (
                    <div key={c.id} className="ue-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h3 className="text-[16px] font-bold">{c.name}</h3>
                        <p className="text-[12px] text-[#626779]">{c.slug}</p>
                        <p className="text-[12.5px] text-[#626779] mt-1">{c.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="button" disabled={busyId === c.id} onClick={() => handleVerifyClub(c.id, true)} className="px-4 py-2 rounded-full bg-[#179B66] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50">
                          {busyId === c.id ? 'Approving…' : 'Approve Club'}
                        </button>
                        <button type="button" disabled={busyId === c.id} onClick={() => handleVerifyClub(c.id, false)} className="px-4 py-2 rounded-full bg-[#C83558] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50">
                          Reject Club
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon={Building2} title="No pending clubs" detail="All submitted clubs have been reviewed." />
              )}
            </div>
          )}

          {activeNav === 'users' && (
            <div className="ue-card overflow-x-auto">
              <div className="p-4 border-b border-[#ECEEF5] dark:border-[#262B42] font-bold text-[15px]">Users ({filteredUsers.length})</div>
              <table className="w-full text-left text-[12.5px]">
                <thead className="border-b border-[#ECEEF5] dark:border-[#262B42] text-[#626779]">
                  <tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-[#F0F1F7] dark:divide-[#262B42]">
                  {filteredUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="p-3 font-semibold">{u.full_name || '—'}</td>
                      <td className="p-3 text-[#626779]">{u.email}</td>
                      <td className="p-3">
                        <select value={u.role} onChange={(e) => handleChangeUserRole(u, e.target.value)} className="h-8 px-2 rounded-lg border border-[#E0E2E9] bg-white dark:bg-[#181B2C] text-[12px]">
                          <option value="STUDENT">STUDENT</option>
                          <option value="ORGANIZER">ORGANIZER</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td className="p-3"><StatusBadge status={u.is_active ? 'ACTIVE' : 'INACTIVE'} /></td>
                      <td className="p-3 text-right">
                        <button type="button" onClick={() => handleToggleUserStatus(u)} className="px-3 py-1 rounded-full border border-[#E0E2E9] text-[11.5px] font-semibold cursor-pointer">
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeNav === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="ue-card p-5 h-fit">
                <h2 className="text-[16px] font-bold mb-3">Add Category</h2>
                <form onSubmit={handleCreateCategory} className="space-y-3">
                  <input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Name" required className="w-full h-9 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] text-[12.5px]" />
                  <input value={catSlug} onChange={(e) => setCatSlug(e.target.value)} placeholder="slug-name" required className="w-full h-9 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] text-[12.5px]" />
                  <textarea rows="2" value={catDesc} onChange={(e) => setCatDesc(e.target.value)} placeholder="Description" className="w-full p-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] text-[12.5px]" />
                  <button type="submit" className="w-full py-2 rounded-full ue-btn-gradient text-white text-[12.5px] font-semibold cursor-pointer">Create Category</button>
                </form>
              </div>
              <div className="lg:col-span-2 ue-card p-5">
                <h2 className="text-[16px] font-bold mb-3">Categories ({categories.length})</h2>
                <div className="divide-y divide-[#F0F1F7] dark:divide-[#262B42]">
                  {categories.map((c) => (
                    <div key={c.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <p className="text-[13px] font-semibold">{c.name}</p>
                        <p className="text-[11.5px] text-[#626779]">{c.description}</p>
                      </div>
                      <StatusBadge status={c.is_active ? 'ACTIVE' : 'INACTIVE'} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeNav === 'analytics' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="ue-card p-5">
                <h2 className="text-[15px] font-bold mb-3">Events by Status</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={statusChartData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecebf2" />
                      <XAxis dataKey="name" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Area type="monotone" dataKey="value" stroke="#7546E8" fill="#DAD4F7" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="ue-card p-5">
                <h2 className="text-[15px] font-bold mb-3">Events by Category</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={categoryChartData} dataKey="value" nameKey="name" outerRadius={85} label>
                        {categoryChartData.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {activeNav === 'activity' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="ue-card p-5">
                <h2 className="text-[15px] font-bold mb-3 flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#7546E8]" /> Admin Audit Logs</h2>
                <div className="space-y-2 max-h-96 overflow-y-auto ue-scrollbar">
                  {auditLogs.map((l) => (
                    <div key={l.id} className="p-2.5 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] text-[12px]">
                      <p className="font-semibold">{l.action} · {l.entity_type}</p>
                      <p className="text-[11px] text-[#626779]">{new Date(l.created_at).toLocaleString()}</p>
                    </div>
                  ))}
                  {auditLogs.length === 0 && <p className="text-[12px] text-[#626779]">No audit logs yet.</p>}
                </div>
              </div>
              <div className="ue-card p-5">
                <h2 className="text-[15px] font-bold mb-3 flex items-center gap-2"><FileText className="w-4 h-4 text-[#7546E8]" /> Student Activity</h2>
                <div className="space-y-2 max-h-96 overflow-y-auto ue-scrollbar">
                  {activityLogs.map((a) => (
                    <div key={a.id} className="p-2.5 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] text-[12px]">
                      <p className="font-semibold">{a.activity}</p>
                      <p className="text-[11px] text-[#626779]">{new Date(a.created_at).toLocaleString()}</p>
                    </div>
                  ))}
                  {activityLogs.length === 0 && <p className="text-[12px] text-[#626779]">No student activity yet.</p>}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </PortalShell>
  )
}
