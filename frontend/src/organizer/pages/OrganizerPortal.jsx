import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Building2,
  Calendar,
  CalendarPlus,
  Check,
  ClipboardCheck,
  LayoutGrid,
  MapPin,
  MessageSquare,
  Plus,
  Send,
  Save,
  Star,
  Trophy,
  Users,
} from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { organizerApi } from '../services/organizerApi.js'
import { useToast } from '../../shared/context/ToastContext.jsx'
import { PortalShell } from '../../shared/components/PortalShell.jsx'
import { CalendarIllustration, PaperPlaneIllustration, StatusBadge } from '../../shared/components/UniEventsBranding.jsx'
import { EmptyState, ErrorState, LoadingState } from '../../shared/components/States.jsx'
import { ASSETS, eventImageFor } from '../../shared/assets.js'

const PATH_TO_NAV = {
  '/organizer': 'dashboard',
  '/organizer/dashboard': 'dashboard',
  '/organizer/events': 'my-events',
  '/organizer/events/new': 'create-event',
  '/organizer/clubs': 'clubs',
  '/organizer/analytics': 'analytics',
}
const NAV_TO_PATH = {
  dashboard: '/organizer',
  'my-events': '/organizer/events',
  'create-event': '/organizer/events/new',
  clubs: '/organizer/clubs',
  analytics: '/organizer/analytics',
  registrations: '/organizer/events',
}

const localDateInput = (value) => {
  if (!value) return ''
  const d = new Date(value)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

export default function OrganizerPortal() {
  const location = useLocation()
  const navigate = useNavigate()
  const { notify } = useToast()

  const activeNav = location.pathname.startsWith('/organizer/events/') && location.pathname !== '/organizer/events/new'
    ? 'workspace'
    : PATH_TO_NAV[location.pathname] || 'dashboard'

  const setActiveNav = (key) => navigate(NAV_TO_PATH[key] || '/organizer')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [analytics, setAnalytics] = useState(null)
  const [clubs, setClubs] = useState([])
  const [categories, setCategories] = useState([])
  const [events, setEvents] = useState([])
  const [searchQuery, setSearchQuery] = useState('')

  // Selected club & members
  const [selectedClubId, setSelectedClubId] = useState('')
  const [members, setMembers] = useState([])
  const [joinClubId, setJoinClubId] = useState('')
  const [clubName, setClubName] = useState('')
  const [clubSlug, setClubSlug] = useState('')
  const [clubDesc, setClubDesc] = useState('')
  const [clubCat, setClubCat] = useState('')

  // Event create / edit form
  const [editingEventId, setEditingEventId] = useState(null)
  const [evTitle, setEvTitle] = useState('')
  const [evDesc, setEvDesc] = useState('')
  const [evCat, setEvCat] = useState('')
  const [evClub, setEvClub] = useState('')
  const [evType, setEvType] = useState('IN_PERSON')
  const [evVenue, setEvVenue] = useState('')
  const [evMeetingUrl, setEvMeetingUrl] = useState('')
  const [evStart, setEvStart] = useState('')
  const [evEnd, setEvEnd] = useState('')
  const [evDeadline, setEvDeadline] = useState('')
  const [evCapacity, setEvCapacity] = useState(50)
  const [evEligibility, setEvEligibility] = useState('All students')
  const [evFee, setEvFee] = useState(0)
  const [evTags, setEvTags] = useState('')
  const [savingEvent, setSavingEvent] = useState(false)

  // Selected event workspace (registrations + feedback)
  const [workspaceEvent, setWorkspaceEvent] = useState(null)
  const [registrations, setRegistrations] = useState([])
  const [feedbackList, setFeedbackList] = useState([])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [ana, clb, cat, evs] = await Promise.all([
        organizerApi.analytics(),
        organizerApi.clubs(),
        organizerApi.categories(),
        organizerApi.events({ page: 1, page_size: 50 }),
      ])
      setAnalytics(ana)
      const clubItems = clb?.items || []
      setClubs(clubItems)
      setCategories(cat?.items || [])
      setEvents(evs?.items || [])
      const firstApproved = clubItems.find((c) => c.status === 'APPROVED')
      if (firstApproved && !selectedClubId) setSelectedClubId(firstApproved.id)
      if (firstApproved && !evClub) setEvClub(firstApproved.id)
    } catch (err) {
      setError(err.message || 'Unable to load organizer portal.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  useEffect(() => {
    if (!selectedClubId) {
      setMembers([])
      return
    }
    const club = clubs.find((c) => c.id === selectedClubId)
    if (!club || club.status !== 'APPROVED') {
      setMembers([])
      return
    }
    organizerApi.members(selectedClubId).then((res) => setMembers(res?.items || [])).catch(() => setMembers([]))
  }, [selectedClubId, clubs])

  const openWorkspace = useCallback(async (evId) => {
    try {
      const [ev, regs, fb] = await Promise.all([
        organizerApi.event(evId),
        organizerApi.registrations(evId, { page: 1, page_size: 100 }),
        organizerApi.feedback(evId, { page: 1, page_size: 50 }),
      ])
      setWorkspaceEvent(ev)
      setRegistrations(regs?.items || [])
      setFeedbackList(fb?.items || [])
      if (ev) {
        setEditingEventId(ev.id)
        setEvTitle(ev.title || '')
        setEvDesc(ev.description || '')
        setEvCat(ev.category?.id || '')
        setEvClub(ev.club?.id || '')
        setEvType(ev.event_type || 'IN_PERSON')
        setEvVenue(ev.venue || '')
        setEvMeetingUrl(ev.meeting_url || '')
        setEvStart(localDateInput(ev.start_at))
        setEvEnd(localDateInput(ev.end_at))
        setEvDeadline(localDateInput(ev.registration_deadline))
        setEvCapacity(ev.capacity || 50)
        setEvEligibility(ev.eligibility || 'All students')
        setEvFee(ev.registration_fee || 0)
        setEvTags((ev.tags || []).join(', '))
      }
    } catch (err) {
      notify(err.message, 'error')
    }
  }, [notify])

  useEffect(() => {
    if (activeNav === 'workspace') {
      const id = location.pathname.split('/').pop()
      if (id) openWorkspace(id)
    } else if (activeNav === 'create-event') {
      setEditingEventId(null)
    }
  }, [activeNav, location.pathname, openWorkspace])

  const handleCreateClub = async (e) => {
    e.preventDefault()
    try {
      await organizerApi.createClub({
        name: clubName.trim(),
        slug: clubSlug.trim().toLowerCase(),
        description: clubDesc.trim(),
        category_id: clubCat || null,
      })
      notify('Club submitted for admin verification.')
      setClubName('')
      setClubSlug('')
      setClubDesc('')
      loadAll()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const handleJoinClub = async (e) => {
    e.preventDefault()
    try {
      await organizerApi.joinClub(joinClubId.trim())
      notify('Membership request sent.')
      setJoinClubId('')
      loadAll()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const handleReviewMember = async (memberId, approved) => {
    try {
      await organizerApi.reviewMember(selectedClubId, memberId, approved)
      notify(approved ? 'Member approved.' : 'Member request rejected.')
      const res = await organizerApi.members(selectedClubId)
      setMembers(res?.items || [])
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const handleSaveEvent = async (submit) => {
    setSavingEvent(true)
    try {
      const payload = {
        title: evTitle.trim(),
        description: evDesc.trim(),
        category_id: evCat,
        club_id: evClub,
        event_type: evType,
        venue: evType !== 'ONLINE' ? evVenue.trim() || null : null,
        meeting_url: evType !== 'IN_PERSON' ? evMeetingUrl.trim() || null : null,
        start_at: new Date(evStart).toISOString(),
        end_at: new Date(evEnd).toISOString(),
        registration_deadline: new Date(evDeadline).toISOString(),
        capacity: Number(evCapacity),
        eligibility: evEligibility.trim() || 'All students',
        registration_fee: Number(evFee || 0),
        tags: evTags.split(',').map((t) => t.trim()).filter(Boolean),
        submit,
      }
      const res = editingEventId
        ? await organizerApi.updateEvent(editingEventId, payload)
        : await organizerApi.createEvent(payload)
      notify(submit ? 'Event submitted for admin approval.' : 'Draft saved.')
      await loadAll()
      navigate(`/organizer/events/${res.id}`)
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSavingEvent(false)
    }
  }

  const handleMarkAttendance = async (registration_id, status) => {
    if (!workspaceEvent) return
    try {
      await organizerApi.attendance(workspaceEvent.id, { registration_id, status })
      notify('Attendance saved.')
      const regs = await organizerApi.registrations(workspaceEvent.id, { page: 1, page_size: 100 })
      setRegistrations(regs?.items || [])
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return events.filter((e) => !q || e.title.toLowerCase().includes(q) || (e.venue || '').toLowerCase().includes(q))
  }, [events, searchQuery])

  const approvedClubs = clubs.filter((c) => c.status === 'APPROVED')

  const navItems = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { key: 'create-event', label: 'Create Event', icon: CalendarPlus },
    { key: 'my-events', label: 'My Events', icon: Calendar, badge: events.length },
    { key: 'clubs', label: 'Clubs & Members', icon: Users, badge: clubs.length },
    { key: 'analytics', label: 'AI Analytics', icon: BarChart3 },
  ]

  const sidebarFooter = (
    <div className="rounded-[14px] bg-gradient-to-b from-[#EDE9FC] to-[#E2DCFB] dark:from-[#231E42] dark:to-[#1C1836] p-3.5 flex items-center justify-between gap-2">
      <p className="text-[11.5px] font-semibold text-[#3C2F70] dark:text-[#DDD6FE] leading-snug">
        Plan.<br />Organize.<br />Inspire.
      </p>
      <PaperPlaneIllustration />
    </div>
  )

  return (
    <PortalShell
      navItems={navItems}
      activeNav={activeNav === 'workspace' ? 'my-events' : activeNav}
      onSelectNav={setActiveNav}
      searchPlaceholder="Search events, clubs..."
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      sidebarFooter={sidebarFooter}
    >
      {loading ? (
        <LoadingState label="Loading organizer workspace" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAll} />
      ) : (
        <>
          {activeNav === 'dashboard' && (
            <div className="space-y-6">
              {/* Pastel-faded Hero Banner */}
              <div className="ue-card overflow-hidden relative h-44 sm:h-48">
                <img src={ASSETS.heroCampus} alt="Campus" className="w-full h-full object-cover object-center" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#F4F5FA] via-[#F4F5FA]/90 to-transparent dark:from-[#181B2C] dark:via-[#181B2C]/90 flex flex-col justify-center px-6 sm:px-8">
                  <h1 className="text-[22px] sm:text-[26px] font-bold text-[#151820] dark:text-[#F3F4FA] tracking-tight">
                    Organizer Dashboard
                  </h1>
                  <p className="text-[13px] text-[#626779] dark:text-[#9EA4BD] mt-0.5">
                    Manage your events and track performance
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveNav('create-event')}
                    className="mt-3.5 px-5 py-2 rounded-full ue-btn-gradient text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 w-fit cursor-pointer"
                  >
                    <span>Create Event</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* 4 Pastel KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="ue-card p-4 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-[12px] bg-[#ECE7FC] dark:bg-[#7546E8]/20 text-[#7546E8] flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">My Events</p>
                    <p className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA] tabular-nums">{analytics?.event_count ?? 0}</p>
                  </div>
                </div>
                <div className="ue-card p-4 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-[12px] bg-[#D9F3E7] dark:bg-[#179B66]/20 text-[#179B66] flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">Total Registrations</p>
                    <p className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA] tabular-nums">{analytics?.registration_count ?? 0}</p>
                  </div>
                </div>
                <div className="ue-card p-4 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-[12px] bg-[#FFF1D4] dark:bg-[#E59D1A]/20 text-[#E59D1A] flex items-center justify-center shrink-0">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">Approved &amp; Live</p>
                    <p className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA] tabular-nums">{analytics?.approved_events ?? 0}</p>
                  </div>
                </div>
                <div className="ue-card p-4 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-[12px] bg-[#E2F2FD] dark:bg-[#38BDF8]/20 text-[#2B70C9] flex items-center justify-center shrink-0">
                    <Star className="w-5 h-5 fill-current" />
                  </div>
                  <div>
                    <p className="text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">Completed History</p>
                    <p className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA] tabular-nums">{analytics?.historical_performance?.history_count ?? 0}</p>
                  </div>
                </div>
              </div>

              {/* Recent Events + Event Performance Chart */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 ue-card p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA]">Recent Events</h2>
                      <button type="button" onClick={() => setActiveNav('my-events')} className="text-[12px] font-semibold text-[#7546E8] hover:underline inline-flex items-center gap-1 cursor-pointer">
                        <span>View All</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {events.length > 0 ? (
                      <div className="space-y-3">
                        {events.slice(0, 2).map((evt) => (
                          <div
                            key={evt.id}
                            onClick={() => navigate(`/organizer/events/${evt.id}`)}
                            className="p-3 rounded-[12px] bg-[#FAFBFD] dark:bg-[#1E2236] border border-[#ECEEF5] dark:border-[#282D45] flex items-center gap-3 cursor-pointer hover:border-[#7546E8] transition-colors"
                          >
                            <img src={eventImageFor(evt)} alt={evt.title} className="w-14 h-14 rounded-[10px] object-cover shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-[13.5px] font-bold text-[#151820] dark:text-[#F3F4FA] truncate">{evt.title}</p>
                              <p className="text-[11px] text-[#626779] dark:text-[#9EA4BD] flex items-center gap-1 mt-0.5">
                                <Calendar className="w-3 h-3 text-[#7546E8]" />
                                {new Date(evt.start_at).toLocaleDateString()}
                              </p>
                              <p className="text-[11px] text-[#626779] dark:text-[#9EA4BD] flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3 text-[#7546E8]" />
                                {evt.venue || evt.event_type}
                              </p>
                            </div>
                            <StatusBadge status={evt.status} />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[12.5px] text-[#626779] py-6 text-center">No events created yet.</p>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-7 ue-card p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA]">Event Performance</h2>
                    <button type="button" onClick={() => setActiveNav('analytics')} className="text-[12px] font-semibold text-[#7546E8] hover:underline cursor-pointer">
                      AI Analytics
                    </button>
                  </div>
                  <div className="h-56">
                    {analytics?.per_event?.length ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analytics.per_event}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecebf2" />
                          <XAxis dataKey="title" tickFormatter={(v) => (v.length > 12 ? `${v.slice(0, 12)}…` : v)} tickLine={false} axisLine={false} />
                          <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                          <Tooltip />
                          <Bar dataKey="registrations" fill="#7546E8" radius={[7, 7, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center text-center">
                        <CalendarIllustration />
                        <p className="text-[13px] text-[#626779] mt-2">Create an event to start tracking registrations.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Row: AI Performance Outlook + Create Your Next Event */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="ue-card p-5 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA]">AI Performance Analyzer</h2>
                    <p className="text-[12.5px] text-[#626779] dark:text-[#9EA4BD] mt-1">
                      AI-powered event performance insights and turnout estimates from your club history.
                    </p>
                    <p className="text-[12px] font-semibold text-[#7546E8] mt-2">
                      Events analyzed: {analytics?.historical_performance?.clusters?.length ?? 0}
                    </p>
                  </div>
                  <PaperPlaneIllustration />
                </div>

                <div className="ue-card p-5 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA]">Create Your Next Event</h2>
                    <p className="text-[12.5px] text-[#626779] dark:text-[#9EA4BD] mt-1">
                      Draft a workshop, hackathon, or fest and submit it for admin approval.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveNav('create-event')}
                      className="mt-3 px-4 py-1.5 rounded-full ue-btn-gradient text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Create Event</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <CalendarIllustration />
                </div>
              </div>
            </div>
          )}

          {activeNav === 'my-events' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-[22px] font-bold text-[#151820] dark:text-[#F3F4FA]">My Club Events</h1>
                <button type="button" onClick={() => setActiveNav('create-event')} className="px-4 py-2 rounded-full ue-btn-gradient text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Plus className="w-4 h-4" />
                  <span>New Event</span>
                </button>
              </div>
              {filteredEvents.length > 0 ? (
                <div className="ue-card overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead className="border-b border-[#ECEEF5] dark:border-[#262B42] text-[11.5px] text-[#626779]">
                      <tr>
                        <th className="p-4">Title</th>
                        <th className="p-4">Format</th>
                        <th className="p-4">Start</th>
                        <th className="p-4">Status</th>
                        <th className="p-4 text-right">Workspace</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F1F7] dark:divide-[#262B42]">
                      {filteredEvents.map((e) => (
                        <tr key={e.id} className="hover:bg-[#F8F8FD] dark:hover:bg-[#1E2236]">
                          <td className="p-4 font-semibold text-[#151820] dark:text-[#F3F4FA]">{e.title}</td>
                          <td className="p-4 text-[#626779]">{e.event_type}</td>
                          <td className="p-4 text-[#626779]">{new Date(e.start_at).toLocaleDateString()}</td>
                          <td className="p-4"><StatusBadge status={e.status} /></td>
                          <td className="p-4 text-right">
                            <button
                              type="button"
                              onClick={() => navigate(`/organizer/events/${e.id}`)}
                              className="px-3 py-1.5 rounded-full bg-[#ECE7FC] text-[#5636B8] text-[11.5px] font-semibold cursor-pointer"
                            >
                              Manage
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState icon={Calendar} title="No events yet" detail="Create your first event after an admin approves your club." />
              )}
            </div>
          )}

          {(activeNav === 'create-event' || activeNav === 'workspace') && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 ue-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h1 className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA]">
                      {editingEventId ? 'Edit Event & Manage Workspace' : 'Create Campus Event'}
                    </h1>
                    {workspaceEvent && (
                      <div className="flex items-center gap-2 mt-1">
                        <StatusBadge status={workspaceEvent.status} />
                        {workspaceEvent.rejection_reason && (
                          <span className="text-[12px] text-[#C83558]">Reason: {workspaceEvent.rejection_reason}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {approvedClubs.length === 0 ? (
                  <EmptyState
                    icon={Building2}
                    title="Approved club required"
                    detail="Create a club in Clubs & Members and have an Admin approve it before creating events."
                    action={
                      <button type="button" onClick={() => setActiveNav('clubs')} className="px-4 py-2 rounded-full ue-btn-gradient text-white text-[12px] font-semibold cursor-pointer">
                        Go to Clubs
                      </button>
                    }
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[12px] font-semibold mb-1">Event title</label>
                        <input value={evTitle} onChange={(e) => setEvTitle(e.target.value)} className="w-full h-10 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]" />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold mb-1">Category</label>
                        <select value={evCat} onChange={(e) => setEvCat(e.target.value)} className="w-full h-10 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]">
                          <option value="">Select category</option>
                          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold mb-1">Description</label>
                      <textarea rows="3" value={evDesc} onChange={(e) => setEvDesc(e.target.value)} className="w-full p-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[12px] font-semibold mb-1">Approved Club</label>
                        <select value={evClub} onChange={(e) => setEvClub(e.target.value)} className="w-full h-10 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]">
                          {approvedClubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold mb-1">Format</label>
                        <select value={evType} onChange={(e) => setEvType(e.target.value)} className="w-full h-10 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]">
                          <option value="IN_PERSON">In Person</option>
                          <option value="ONLINE">Online</option>
                          <option value="HYBRID">Hybrid</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {evType !== 'ONLINE' && (
                        <div>
                          <label className="block text-[12px] font-semibold mb-1">Venue</label>
                          <input value={evVenue} onChange={(e) => setEvVenue(e.target.value)} placeholder="Main Auditorium" className="w-full h-10 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]" />
                        </div>
                      )}
                      {evType !== 'IN_PERSON' && (
                        <div>
                          <label className="block text-[12px] font-semibold mb-1">Meeting URL</label>
                          <input value={evMeetingUrl} onChange={(e) => setEvMeetingUrl(e.target.value)} placeholder="https://..." className="w-full h-10 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]" />
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[12px] font-semibold mb-1">Starts</label>
                        <input type="datetime-local" value={evStart} onChange={(e) => setEvStart(e.target.value)} className="w-full h-10 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[12.5px]" />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold mb-1">Ends</label>
                        <input type="datetime-local" value={evEnd} onChange={(e) => setEvEnd(e.target.value)} className="w-full h-10 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[12.5px]" />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold mb-1">Deadline</label>
                        <input type="datetime-local" value={evDeadline} onChange={(e) => setEvDeadline(e.target.value)} className="w-full h-10 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[12.5px]" />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[12px] font-semibold mb-1">Capacity</label>
                        <input type="number" min="1" value={evCapacity} onChange={(e) => setEvCapacity(e.target.value)} className="w-full h-10 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]" />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold mb-1">Fee</label>
                        <input type="number" min="0" step="0.01" value={evFee} onChange={(e) => setEvFee(e.target.value)} className="w-full h-10 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]" />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold mb-1">Tags</label>
                        <input value={evTags} onChange={(e) => setEvTags(e.target.value)} placeholder="AI, Python" className="w-full h-10 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]" />
                      </div>
                    </div>

                    {(!workspaceEvent || ['DRAFT', 'REJECTED'].includes(workspaceEvent.status)) && (
                      <div className="flex flex-wrap gap-3 pt-2">
                        <button type="button" disabled={savingEvent} onClick={() => handleSaveEvent(false)} className="px-5 py-2 rounded-full border border-[#E0E2E9] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                          <Save className="w-4 h-4" />
                          <span>Save Draft</span>
                        </button>
                        <button type="button" disabled={savingEvent} onClick={() => handleSaveEvent(true)} className="px-5 py-2 rounded-full ue-btn-gradient text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                          <Send className="w-4 h-4" />
                          <span>Submit for Approval</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {activeNav === 'workspace' && workspaceEvent && (
                <div className="space-y-4">
                  <div className="ue-card p-5">
                    <h2 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA] flex items-center gap-2 mb-3">
                      <ClipboardCheck className="w-4 h-4 text-[#7546E8]" />
                      <span>Participants ({registrations.length})</span>
                    </h2>
                    {registrations.length > 0 ? (
                      <div className="space-y-2.5">
                        {registrations.map((r) => (
                          <div key={r.registration_id} className="p-2.5 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[12.5px] font-semibold text-[#151820] dark:text-[#F3F4FA] truncate">{r.full_name || 'Student'}</p>
                              <p className="text-[11px] text-[#626779] truncate">{r.email}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <StatusBadge status={r.attendance || r.status} />
                              {workspaceEvent.status === 'APPROVED' && (
                                <select
                                  value={r.attendance || ''}
                                  onChange={(e) => handleMarkAttendance(r.registration_id, e.target.value)}
                                  className="h-7 px-2 rounded-lg border border-[#E0E2E9] text-[11px] bg-white dark:bg-[#181B2C]"
                                >
                                  <option value="" disabled>Mark</option>
                                  <option value="PRESENT">PRESENT</option>
                                  <option value="ABSENT">ABSENT</option>
                                  <option value="LATE">LATE</option>
                                </select>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[12px] text-[#626779]">No registrations yet.</p>
                    )}
                  </div>

                  <div className="ue-card p-5">
                    <h2 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA] flex items-center gap-2 mb-3">
                      <MessageSquare className="w-4 h-4 text-[#7546E8]" />
                      <span>Feedback ({feedbackList.length})</span>
                    </h2>
                    {feedbackList.length > 0 ? (
                      <div className="space-y-2">
                        {feedbackList.map((f) => (
                          <div key={f.id} className="p-2.5 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] text-[12px]">
                            <div className="font-bold text-[#E59D1A]">{'★'.repeat(f.rating)}</div>
                            <p className="text-[#151820] dark:text-[#F3F4FA]">{f.comment || 'No comment'}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[12px] text-[#626779]">No feedback submitted yet.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeNav === 'clubs' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="ue-card p-5 space-y-3">
                <h2 className="text-[16px] font-bold text-[#151820] dark:text-[#F3F4FA]">Your Clubs</h2>
                {clubs.length > 0 ? (
                  clubs.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedClubId(c.id)}
                      className={`w-full p-3 rounded-[12px] border text-left flex items-center justify-between cursor-pointer ${
                        selectedClubId === c.id ? 'border-[#7546E8] bg-[#ECE7FC]/50 dark:bg-[#2B254D]' : 'border-[#E0E2E9] dark:border-[#282D45]'
                      }`}
                    >
                      <div>
                        <p className="text-[13px] font-bold text-[#151820] dark:text-[#F3F4FA]">{c.name}</p>
                        <p className="text-[11px] text-[#626779]">{c.slug}</p>
                      </div>
                      <StatusBadge status={c.status} />
                    </button>
                  ))
                ) : (
                  <p className="text-[12.5px] text-[#626779]">No clubs yet. Create one to get started.</p>
                )}

                <form onSubmit={handleJoinClub} className="pt-3 border-t border-[#F0F1F7] dark:border-[#262B42] space-y-2">
                  <label className="block text-[11.5px] font-semibold">Join existing approved club (by ID)</label>
                  <div className="flex gap-2">
                    <input value={joinClubId} onChange={(e) => setJoinClubId(e.target.value)} placeholder="Club UUID" required className="flex-1 h-9 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] text-[12px]" />
                    <button type="submit" className="px-3 h-9 rounded-[10px] bg-[#ECE7FC] text-[#5636B8] text-[12px] font-semibold cursor-pointer">Join</button>
                  </div>
                </form>
              </div>

              <div className="ue-card p-5">
                <h2 className="text-[16px] font-bold text-[#151820] dark:text-[#F3F4FA] mb-3">Create a Club</h2>
                <form onSubmit={handleCreateClub} className="space-y-3">
                  <div>
                    <label className="block text-[12px] font-semibold mb-1">Club name</label>
                    <input value={clubName} onChange={(e) => setClubName(e.target.value)} required className="w-full h-9 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] text-[12.5px]" />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1">Slug (lowercase-hyphens)</label>
                    <input value={clubSlug} onChange={(e) => setClubSlug(e.target.value)} required placeholder="ai-builders-club" className="w-full h-9 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] text-[12.5px]" />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1">Category</label>
                    <select value={clubCat} onChange={(e) => setClubCat(e.target.value)} className="w-full h-9 px-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] text-[12.5px]">
                      <option value="">Optional</option>
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1">Description</label>
                    <textarea rows="3" value={clubDesc} onChange={(e) => setClubDesc(e.target.value)} className="w-full p-3 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] text-[12.5px]" />
                  </div>
                  <button type="submit" className="w-full py-2 rounded-full ue-btn-gradient text-white text-[12.5px] font-semibold cursor-pointer">
                    Submit Club for Approval
                  </button>
                </form>
              </div>

              <div className="ue-card p-5">
                <h2 className="text-[16px] font-bold text-[#151820] dark:text-[#F3F4FA] mb-3">Club Members</h2>
                {members.length > 0 ? (
                  <div className="space-y-2.5">
                    {members.map((m) => (
                      <div key={m.user_id} className="p-2.5 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[12.5px] font-semibold text-[#151820] dark:text-[#F3F4FA]">{m.full_name || 'Member'}</p>
                          <p className="text-[11px] text-[#626779]">{m.member_role}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge status={m.status} />
                          {m.status === 'PENDING' && (
                            <button type="button" onClick={() => handleReviewMember(m.user_id, true)} className="p-1 rounded bg-[#D9F3E7] text-[#179B66] cursor-pointer" title="Approve">
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[12.5px] text-[#626779]">Select an approved club to view members.</p>
                )}
              </div>
            </div>
          )}

          {activeNav === 'analytics' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h1 className="text-[22px] font-bold text-[#151820] dark:text-[#F3F4FA]">Event Performance &amp; Analytics</h1>
                  <p className="text-[13px] text-[#626779] dark:text-[#9EA4BD]">
                    Registrations, event performance tiers, and turnout breakdown across your club events.
                  </p>
                </div>
              </div>

              {/* Analytics KPI Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="ue-card p-4">
                  <p className="text-[11.5px] text-[#626779]">Total Events</p>
                  <p className="text-[22px] font-bold tabular-nums mt-1">{analytics?.event_count ?? 0}</p>
                </div>
                <div className="ue-card p-4">
                  <p className="text-[11.5px] text-[#626779]">Total Registrations</p>
                  <p className="text-[22px] font-bold text-[#7546E8] tabular-nums mt-1">{analytics?.registration_count ?? 0}</p>
                </div>
                <div className="ue-card p-4">
                  <p className="text-[11.5px] text-[#626779]">Approved &amp; Live</p>
                  <p className="text-[22px] font-bold text-[#179B66] tabular-nums mt-1">{analytics?.approved_events ?? 0}</p>
                </div>
                <div className="ue-card p-4">
                  <p className="text-[11.5px] text-[#626779]">Completed Events</p>
                  <p className="text-[22px] font-bold text-[#2B70C9] tabular-nums mt-1">{analytics?.historical_performance?.history_count ?? 0}</p>
                </div>
              </div>

              {/* Event Performance Bar Chart */}
              <div className="ue-card p-5">
                <h2 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA] mb-4">Registrations Across Club Events</h2>
                <div className="h-64">
                  {analytics?.per_event?.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.per_event}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ecebf2" />
                        <XAxis dataKey="title" tickFormatter={(v) => (v.length > 16 ? `${v.slice(0, 16)}…` : v)} tickLine={false} axisLine={false} />
                        <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                        <Tooltip />
                        <Bar dataKey="registrations" fill="#7546E8" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-[13px] text-[#626779]">No event data yet.</div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* K-Means Clusters Visual + List */}
                <div className="ue-card p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA]">Event Performance Tiers</h2>
                      <p className="text-[12px] text-[#626779] dark:text-[#9EA4BD]">
                        {analytics?.historical_performance?.history_count ?? 0} completed events grouped by turnout, attendance &amp; rating
                      </p>
                    </div>
                  </div>
                  {analytics?.historical_performance?.clusters?.length ? (
                    <>
                      <div className="h-48">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={[0, 1, 2].map((g) => ({
                                name: `Group ${g + 1}`,
                                value: analytics.historical_performance.clusters.filter((c) => c.cluster === g).length,
                              })).filter((d) => d.value > 0)}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={42}
                              outerRadius={72}
                              label
                            >
                              {['#7546E8', '#2BB8F0', '#179B66'].map((color, idx) => (
                                <Cell key={idx} fill={color} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="space-y-2 max-h-44 overflow-y-auto ue-scrollbar">
                        {analytics.historical_performance.clusters.map((c) => {
                          const evTitle = analytics.per_event?.find((e) => e.event_id === c.event_id)?.title || 'Completed event'
                          const colors = ['bg-[#ECE7FC] text-[#5636B8]', 'bg-[#E2F2FD] text-[#2B70C9]', 'bg-[#D9F3E7] text-[#179B66]']
                          return (
                            <div key={c.event_id} className="p-2.5 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] flex items-center justify-between gap-2 text-[12.5px]">
                              <span className="font-semibold truncate">{evTitle}</span>
                              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${colors[c.cluster % 3]}`}>
                                Group {c.cluster + 1}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    </>
                  ) : (
                    <p className="text-[12.5px] text-[#626779]">{analytics?.historical_performance?.message}</p>
                  )}
                </div>

                {/* Event Status Breakdown */}
                <div className="ue-card p-5 space-y-4">
                  <h2 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA]">Event Status Breakdown</h2>
                  <div className="grid grid-cols-2 gap-3 text-[12.5px]">
                    <div className="p-3.5 rounded-[12px] bg-[#F4F5FA] dark:bg-[#1E2236] flex justify-between items-center">
                      <span className="text-[#626779]">Total Events</span>
                      <b className="text-[16px]">{analytics?.event_count ?? 0}</b>
                    </div>
                    <div className="p-3.5 rounded-[12px] bg-[#D9F3E7]/60 dark:bg-[#179B66]/15 flex justify-between items-center">
                      <span className="text-[#179B66] font-medium">Approved</span>
                      <b className="text-[16px] text-[#179B66]">{analytics?.approved_events ?? 0}</b>
                    </div>
                    <div className="p-3.5 rounded-[12px] bg-[#FFF1D4]/70 dark:bg-[#E59D1A]/15 flex justify-between items-center">
                      <span className="text-[#C67D10] font-medium">Pending</span>
                      <b className="text-[16px] text-[#C67D10]">{analytics?.pending_events ?? 0}</b>
                    </div>
                    <div className="p-3.5 rounded-[12px] bg-[#ECE7FC]/70 dark:bg-[#7546E8]/15 flex justify-between items-center">
                      <span className="text-[#5636B8] font-medium">Registrations</span>
                      <b className="text-[16px] text-[#7546E8]">{analytics?.registration_count ?? 0}</b>
                    </div>
                  </div>
                </div>
              </div>

              {/* Per-Event Registrations Table */}
              <div className="ue-card overflow-x-auto">
                <div className="p-4 border-b border-[#ECEEF5] dark:border-[#262B42] font-bold text-[14.5px]">
                  Registrations by Event ({analytics?.per_event?.length ?? 0})
                </div>
                <table className="w-full text-left text-[12.5px]">
                  <thead className="border-b border-[#ECEEF5] dark:border-[#262B42] text-[#626779]">
                    <tr><th className="p-3">Event</th><th className="p-3">Status</th><th className="p-3 text-right">Registrations</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F1F7] dark:divide-[#262B42]">
                    {(analytics?.per_event || []).map((e) => (
                      <tr key={e.event_id} className="hover:bg-[#F8F8FD] dark:hover:bg-[#1E2236] cursor-pointer" onClick={() => navigate(`/organizer/events/${e.event_id}`)}>
                        <td className="p-3 font-semibold">{e.title}</td>
                        <td className="p-3"><StatusBadge status={e.status} /></td>
                        <td className="p-3 text-right font-bold tabular-nums">{e.registrations}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </PortalShell>
  )
}
