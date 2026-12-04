import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Bell, Calendar, CalendarCheck, Check, ChevronDown, ChevronLeft, ChevronRight, Compass, Heart, LayoutGrid, MapPin, Search, Sparkles, Star, User, Users, X } from 'lucide-react'
import { studentApi } from '../services/studentApi.js'
import { useAuth } from '../../shared/context/AuthContext.jsx'
import { useToast } from '../../shared/context/ToastContext.jsx'
import { PortalShell } from '../../shared/components/PortalShell.jsx'
import { CampusCrowdSilhouette, CategoryBadge, StatusBadge } from '../../shared/components/UniEventsBranding.jsx'
import { EmptyState, ErrorState, LoadingState } from '../../shared/components/States.jsx'
import { ASSETS, HERO_SLIDES, eventImageFor } from '../../shared/assets.js'

const PATH_TO_NAV = {
  '/student': 'dashboard',
  '/student/dashboard': 'dashboard',
  '/student/events': 'explore',
  '/student/my-events': 'my-events',
  '/student/favourites': 'favourites',
  '/student/notifications': 'notifications',
  '/student/profile': 'profile',
}
const NAV_TO_PATH = {
  dashboard: '/student',
  explore: '/student/events',
  'my-events': '/student/my-events',
  favourites: '/student/favourites',
  notifications: '/student/notifications',
  profile: '/student/profile',
}

export default function StudentPortal() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { notify } = useToast()

  const activeNav = PATH_TO_NAV[location.pathname] || 'dashboard'
  const setActiveNav = (key) => navigate(NAV_TO_PATH[key] || '/student')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [events, setEvents] = useState([])
  const [categories, setCategories] = useState([])
  const [recommendations, setRecommendations] = useState([])
  const [myEvents, setMyEvents] = useState([])
  const [favourites, setFavourites] = useState([])
  const [notifications, setNotifications] = useState([])
  const [profile, setProfile] = useState(null)
  const [preferences, setPreferences] = useState(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState(null)
  const [searching, setSearching] = useState(false)
  const [categoryFilter, setCategoryFilter] = useState('')
  const [slideIndex, setSlideIndex] = useState(0)
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [busyId, setBusyId] = useState('')
  const [showFullMonth, setShowFullMonth] = useState(false)
  const [selectedDay, setSelectedDay] = useState(null)
  const [kpiDropdown, setKpiDropdown] = useState(null) // 'upcoming' | 'registered' | null

  // Profile form state
  const [fullName, setFullName] = useState('')
  const [major, setMajor] = useState('')
  const [academicYear, setAcademicYear] = useState('')
  const [interestsText, setInterestsText] = useState('')
  const [skillsText, setSkillsText] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [evRes, catRes, recRes, myRes, favRes, notifRes, profRes, prefRes] = await Promise.all([
        studentApi.events({ page: 1, page_size: 50 }),
        studentApi.categories(),
        studentApi.recommendations(6),
        studentApi.myEvents({ page: 1, page_size: 50 }),
        studentApi.favourites({ page: 1, page_size: 50 }),
        studentApi.notifications({ page: 1, page_size: 30 }),
        studentApi.profile(),
        studentApi.preferences(),
      ])
      setEvents(evRes?.items || [])
      setCategories(catRes?.items || [])
      setRecommendations(recRes?.items || [])
      setMyEvents(myRes?.items || [])
      setFavourites(favRes?.items || [])
      setNotifications(notifRes?.items || [])
      setProfile(profRes)
      setPreferences(prefRes)
      if (profRes) {
        setFullName(profRes.full_name || '')
        setMajor(profRes.major || '')
        setAcademicYear(profRes.academic_year ? String(profRes.academic_year) : '')
        setInterestsText((profRes.interests || []).join(', '))
        setSkillsText((profRes.skills || []).join(', '))
      }
    } catch (err) {
      setError(err.message || 'Unable to load student portal.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const savedIds = useMemo(() => new Set(favourites.map((f) => f.id)), [favourites])
  const registrationByEventId = useMemo(() => {
    const map = new Map()
    myEvents.forEach((r) => {
      if (r.event?.id) map.set(r.event.id, r)
    })
    return map
  }, [myEvents])

  const unreadCount = notifications.filter((n) => !n.read_at).length

  const runSmartSearch = async (queryText = searchQuery) => {
    const q = queryText.trim()
    if (!q) {
      setSearchResults(null)
      notify('Type keywords like "python" or "music" to run AI Search.', 'amber')
      return
    }
    setSearching(true)
    try {
      const res = await studentApi.search({ query: q, page: 1, page_size: 24 })
      setSearchResults(res?.items || [])
      if (activeNav === 'dashboard') setActiveNav('explore')
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSearching(false)
    }
  }

  const displayedEvents = useMemo(() => {
    const base = searchResults !== null ? searchResults : events
    const q = searchResults === null ? searchQuery.trim().toLowerCase() : ''
    return base.filter((e) => {
      const catOk = !categoryFilter || e.category?.id === categoryFilter
      const qOk = !q || e.title.toLowerCase().includes(q) || (e.description || '').toLowerCase().includes(q) || (e.venue || '').toLowerCase().includes(q) || (e.club?.name || '').toLowerCase().includes(q)
      return catOk && qOk
    })
  }, [searchResults, events, categoryFilter, searchQuery])

  const toggleFavourite = async (eventId) => {
    setBusyId(eventId)
    try {
      if (savedIds.has(eventId)) {
        await studentApi.unfavourite(eventId)
        notify('Removed from favourites.')
      } else {
        await studentApi.favourite(eventId)
        notify('Saved to favourites.')
      }
      const favRes = await studentApi.favourites({ page: 1, page_size: 50 })
      setFavourites(favRes?.items || [])
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setBusyId('')
    }
  }

  const registerEvent = async (eventId) => {
    setBusyId(eventId)
    try {
      const res = await studentApi.register(eventId)
      notify(res?.status === 'WAITLISTED' ? 'Added to event waitlist.' : 'Registration confirmed!')
      const [myRes, notifRes] = await Promise.all([
        studentApi.myEvents({ page: 1, page_size: 50 }),
        studentApi.notifications({ page: 1, page_size: 30 }),
      ])
      setMyEvents(myRes?.items || [])
      setNotifications(notifRes?.items || [])
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setBusyId('')
    }
  }

  const cancelRegistration = async (eventId) => {
    setBusyId(eventId)
    try {
      await studentApi.cancel(eventId)
      notify('Registration cancelled.')
      const myRes = await studentApi.myEvents({ page: 1, page_size: 50 })
      setMyEvents(myRes?.items || [])
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setBusyId('')
    }
  }

  const markRead = async (id) => {
    try {
      await studentApi.markRead(id, true)
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n)))
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      const split = (val) => val.split(',').map((s) => s.trim()).filter(Boolean)
      const updated = await studentApi.updateProfile({
        full_name: fullName.trim(),
        major: major.trim() || null,
        academic_year: academicYear ? Number(academicYear) : null,
        interests: split(interestsText),
        skills: split(skillsText),
      })
      setProfile(updated)
      const recRes = await studentApi.recommendations(6)
      setRecommendations(recRes?.items || [])
      notify('Profile updated and recommendations refreshed.')
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  const togglePref = async (key) => {
    if (!preferences) return
    const next = { ...preferences, [key]: !preferences[key] }
    try {
      const saved = await studentApi.updatePreferences(next)
      setPreferences(saved)
      notify('Notification preferences updated.')
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const navItems = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { key: 'explore', label: 'Explore Events', icon: Compass },
    { key: 'my-events', label: 'My Events', icon: CalendarCheck, badge: myEvents.filter((r) => r.status !== 'CANCELLED').length },
    { key: 'favourites', label: 'Favourites', icon: Heart, badge: favourites.length },
    { key: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { key: 'profile', label: 'Profile & AI Prefs', icon: User },
  ]

  const slide = HERO_SLIDES[slideIndex]
  const firstName = (profile?.full_name || user?.full_name || user?.email?.split('@')[0] || 'Student').split(' ')[0]

  const eventsByDay = useMemo(() => {
    const map = new Map()
    events.forEach((e) => {
      const d = new Date(e.start_at).getDate()
      if (!map.has(d)) map.set(d, [])
      map.get(d).push(e)
    })
    return map
  }, [events])

  const calendarDays = useMemo(() => {
    if (showFullMonth) return Array.from({ length: 31 }, (_, i) => i + 1)
    const today = new Date().getDate()
    const start = Math.max(1, Math.min(25, today))
    return Array.from({ length: 7 }, (_, i) => start + i)
  }, [showFullMonth])

  const upcomingList = useMemo(() => {
    if (selectedDay !== null) return eventsByDay.get(selectedDay) || []
    return events
  }, [events, eventsByDay, selectedDay])

  const sidebarHeader = (
    <div className="flex items-center gap-2.5 py-2">
      <img src={ASSETS.shreyaAvatar} alt="" className="w-9 h-9 rounded-full object-cover border border-[#DAD4F7]" />
      <div className="min-w-0">
        <p className="text-[13px] font-bold text-[#151820] dark:text-[#F3F4FA] truncate">{profile?.full_name || 'Student'}</p>
        <p className="text-[11px] text-[#626779] dark:text-[#9EA4BD] truncate">{profile?.major || 'Campus Member'}</p>
      </div>
    </div>
  )

  const sidebarFooter = (
    <div className="rounded-[14px] bg-gradient-to-b from-[#EDE9FC] to-[#E2DCFB] dark:from-[#231E42] dark:to-[#1C1836] pt-3.5 px-3.5 pb-0 overflow-hidden text-center">
      <p className="text-[11.5px] font-semibold text-[#3C2F70] dark:text-[#DDD6FE] leading-snug">
        Discover.<br />Participate.<br />Belong.
      </p>
      <img src={ASSETS.shreyaAvatar} alt="" className="w-10 h-10 rounded-full object-cover mx-auto mt-2 border-2 border-white dark:border-[#2B254D] shadow-sm relative z-10" />
      <div className="-mt-4 -mx-3.5">
        <CampusCrowdSilhouette />
      </div>
    </div>
  )

  const renderEventCard = (event, reason) => {
    const isSaved = savedIds.has(event.id)
    const reg = registrationByEventId.get(event.id)
    const isRegistered = reg && reg.status !== 'CANCELLED'
    return (
      <div key={event.id} className="ue-card overflow-hidden flex flex-col justify-between hover:border-[#C5B7F5] dark:hover:border-[#6D42E5] transition-all">
        <div>
          <div className="relative h-36 bg-[#ECE8FB] dark:bg-[#231F40] cursor-pointer" onClick={() => setSelectedEvent(event)}>
            <img src={eventImageFor(event)} alt={event.title} className="w-full h-full object-cover" />
            <div className="absolute top-2.5 left-2.5"><CategoryBadge category={event.category} /></div>
            <button
              type="button"
              disabled={busyId === event.id}
              onClick={(e) => {
                e.stopPropagation()
                toggleFavourite(event.id)
              }}
              className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 dark:bg-[#181B2C]/90 flex items-center justify-center shadow-sm cursor-pointer"
              aria-label="Toggle favourite"
            >
              <Heart className={`w-4 h-4 ${isSaved ? 'fill-[#E04D8B] text-[#E04D8B]' : 'text-[#626779]'}`} />
            </button>
          </div>
          <div className="p-4">
            {reason && (
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F3F0FD] dark:bg-[#272047] text-[#5636B8] dark:text-[#C4B5FD] text-[10.5px] font-semibold mb-2">
                <Sparkles className="w-3 h-3" />
                <span>{reason}</span>
              </div>
            )}
            <h3 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA] line-clamp-1 cursor-pointer" onClick={() => setSelectedEvent(event)}>
              {event.title}
            </h3>
            <p className="text-[12px] text-[#626779] dark:text-[#9EA4BD] mt-1 line-clamp-2">{event.description}</p>
            <div className="mt-3 space-y-1 text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#7546E8] shrink-0" />
                <span>{new Date(event.start_at).toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-1.5 truncate">
                <MapPin className="w-3.5 h-3.5 text-[#7546E8] shrink-0" />
                <span className="truncate">{event.venue || event.event_type} · {event.club?.name}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="px-4 pb-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedEvent(event)}
            className="flex-1 py-2 rounded-full border border-[#E0E2E9] dark:border-[#282D45] text-[12px] font-semibold text-[#151820] dark:text-[#F3F4FA] hover:bg-[#F4F5FA] dark:hover:bg-[#22263D] cursor-pointer"
          >
            Details
          </button>
          {isRegistered ? (
            <span className="px-3 py-2 rounded-full bg-[#D9F3E7] text-[#179B66] text-[11.5px] font-bold inline-flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              {reg.status}
            </span>
          ) : (
            <button
              type="button"
              disabled={busyId === event.id}
              onClick={() => registerEvent(event.id)}
              className="flex-1 py-2 rounded-full ue-btn-gradient text-white text-[12px] font-semibold cursor-pointer disabled:opacity-60"
            >
              Register
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <PortalShell
      navItems={navItems}
      activeNav={activeNav}
      onSelectNav={setActiveNav}
      searchPlaceholder="Search events..."
      searchQuery={searchQuery}
      onSearchChange={(val) => {
        setSearchQuery(val)
        if (!val.trim()) setSearchResults(null)
      }}
      onSearchSubmit={() => runSmartSearch(searchQuery)}
      notifications={notifications}
      onMarkRead={markRead}
      onOpenNotifications={() => setActiveNav('notifications')}
      sidebarHeader={sidebarHeader}
      sidebarFooter={sidebarFooter}
    >
      {loading ? (
        <LoadingState label="Loading your campus dashboard" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAll} />
      ) : (
        <>
          {activeNav === 'dashboard' && (
            <div className="space-y-6">
              {/* Pastel-faded Hero Banner */}
              <div className="ue-card overflow-hidden relative h-44 sm:h-48">
                <img src={slide.image} alt={slide.title} className="w-full h-full object-cover object-center" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#F4F5FA] via-[#F4F5FA]/88 to-transparent dark:from-[#181B2C] dark:via-[#181B2C]/88 flex flex-col justify-center px-6 sm:px-8">
                  <h1 className="text-[22px] sm:text-[26px] font-bold text-[#151820] dark:text-[#F3F4FA] tracking-tight">
                    Hey {firstName}! 👋
                  </h1>
                  <p className="text-[13px] text-[#626779] dark:text-[#9EA4BD] mt-0.5">Find your next campus experience</p>
                  <button
                    type="button"
                    onClick={() => setActiveNav('explore')}
                    className="mt-3.5 px-5 py-2 rounded-full ue-btn-gradient text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 w-fit cursor-pointer"
                  >
                    <span>Explore Events</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="absolute bottom-3 right-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSlideIndex((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
                    className="w-7 h-7 rounded-full bg-white/90 dark:bg-[#181B2C]/90 text-[#151820] dark:text-[#F3F4FA] flex items-center justify-center shadow cursor-pointer"
                    aria-label="Previous slide"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideIndex((i) => (i + 1) % HERO_SLIDES.length)}
                    className="w-7 h-7 rounded-full bg-white/90 dark:bg-[#181B2C]/90 text-[#151820] dark:text-[#F3F4FA] flex items-center justify-center shadow cursor-pointer"
                    aria-label="Next slide"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 4 Pastel KPI Cards with Upcoming & Registered Dropdowns */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 relative z-20">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setKpiDropdown((v) => (v === 'upcoming' ? null : 'upcoming'))}
                    className="w-full ue-card p-4 flex items-center justify-between gap-2 text-left hover:border-[#C5B7F5] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-[12px] bg-[#ECE7FC] dark:bg-[#7546E8]/20 text-[#7546E8] flex items-center justify-center shrink-0">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">Upcoming</p>
                        <p className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA] tabular-nums">{events.length}</p>
                      </div>
                    </div>
                    <ChevronDown className={`w-4 h-4 text-[#7E8296] transition-transform ${kpiDropdown === 'upcoming' ? 'rotate-180' : ''}`} />
                  </button>
                  {kpiDropdown === 'upcoming' && (
                    <div className="absolute left-0 mt-2 w-80 bg-white dark:bg-[#181B2C] border border-[#E2E4EE] dark:border-[#282D45] rounded-[14px] shadow-xl p-3 z-40">
                      <div className="flex items-center justify-between pb-2 border-b border-[#F0F1F7] dark:border-[#262B42]">
                        <span className="text-[12.5px] font-bold">Upcoming Events</span>
                        <button type="button" onClick={() => { setKpiDropdown(null); setActiveNav('explore') }} className="text-[11px] font-semibold text-[#7546E8] hover:underline cursor-pointer">
                          Show All
                        </button>
                      </div>
                      <div className="max-h-60 overflow-y-auto ue-scrollbar divide-y divide-[#F0F1F7] dark:divide-[#262B42]">
                        {events.length === 0 ? (
                          <p className="py-4 text-center text-[12px] text-[#626779]">No upcoming events.</p>
                        ) : (
                          events.slice(0, 6).map((evt) => (
                            <div key={evt.id} onClick={() => { setKpiDropdown(null); setSelectedEvent(evt) }} className="py-2.5 flex items-center justify-between gap-2 cursor-pointer hover:bg-[#F8F8FD] dark:hover:bg-[#1E2236] px-1 rounded">
                              <div className="min-w-0">
                                <p className="text-[12px] font-semibold truncate">{evt.title}</p>
                                <p className="text-[10.5px] text-[#626779] truncate">{new Date(evt.start_at).toLocaleDateString()} · {evt.venue || evt.event_type}</p>
                              </div>
                              <CategoryBadge category={evt.category} />
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setKpiDropdown((v) => (v === 'registered' ? null : 'registered'))}
                    className="w-full ue-card p-4 flex items-center justify-between gap-2 text-left hover:border-[#A7E6C9] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-[12px] bg-[#D9F3E7] dark:bg-[#179B66]/20 text-[#179B66] flex items-center justify-center shrink-0">
                        <Check className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">Registered</p>
                        <p className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA] tabular-nums">
                          {myEvents.filter((r) => r.status !== 'CANCELLED').length}
                        </p>
                      </div>
                    </div>
                    <ChevronDown className={`w-4 h-4 text-[#7E8296] transition-transform ${kpiDropdown === 'registered' ? 'rotate-180' : ''}`} />
                  </button>
                  {kpiDropdown === 'registered' && (
                    <div className="absolute left-0 mt-2 w-80 bg-white dark:bg-[#181B2C] border border-[#E2E4EE] dark:border-[#282D45] rounded-[14px] shadow-xl p-3 z-40">
                      <div className="flex items-center justify-between pb-2 border-b border-[#F0F1F7] dark:border-[#262B42]">
                        <span className="text-[12.5px] font-bold">My Registrations</span>
                        <button type="button" onClick={() => { setKpiDropdown(null); setActiveNav('my-events') }} className="text-[11px] font-semibold text-[#7546E8] hover:underline cursor-pointer">
                          Show All
                        </button>
                      </div>
                      <div className="max-h-60 overflow-y-auto ue-scrollbar divide-y divide-[#F0F1F7] dark:divide-[#262B42]">
                        {myEvents.filter((r) => r.status !== 'CANCELLED').length === 0 ? (
                          <p className="py-4 text-center text-[12px] text-[#626779]">No active registrations.</p>
                        ) : (
                          myEvents.filter((r) => r.status !== 'CANCELLED').slice(0, 6).map((reg) => (
                            <div key={reg.registration_id} onClick={() => { setKpiDropdown(null); setActiveNav('my-events') }} className="py-2.5 flex items-center justify-between gap-2 cursor-pointer hover:bg-[#F8F8FD] dark:hover:bg-[#1E2236] px-1 rounded">
                              <div className="min-w-0">
                                <p className="text-[12px] font-semibold truncate">{reg.event?.title}</p>
                                <p className="text-[10.5px] text-[#626779] truncate">{reg.event?.start_at ? new Date(reg.event.start_at).toLocaleDateString() : ''}</p>
                              </div>
                              <StatusBadge status={reg.status} />
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="ue-card p-4 flex items-center gap-3.5 cursor-pointer" onClick={() => setActiveNav('favourites')}>
                  <div className="w-10 h-10 rounded-[12px] bg-[#F8DFED] dark:bg-[#E04D8B]/20 text-[#E04D8B] flex items-center justify-center shrink-0">
                    <Heart className="w-5 h-5 fill-current" />
                  </div>
                  <div>
                    <p className="text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">Saved</p>
                    <p className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA] tabular-nums">{favourites.length}</p>
                  </div>
                </div>
                <div className="ue-card p-4 flex items-center gap-3.5 cursor-pointer" onClick={() => setActiveNav('notifications')}>
                  <div className="w-10 h-10 rounded-[12px] bg-[#FFF1D4] dark:bg-[#E59D1A]/20 text-[#E59D1A] flex items-center justify-center shrink-0">
                    <Star className="w-5 h-5 fill-current" />
                  </div>
                  <div>
                    <p className="text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">Notifications</p>
                    <p className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA] tabular-nums">{unreadCount} unread</p>
                  </div>
                </div>
              </div>

              {/* Upcoming Events Calendar + List */}
              <div className="ue-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-[#7546E8]" />
                    <h2 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA]">Upcoming Events</h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#ECE7FC] dark:bg-[#7546E8]/20 text-[#6B42E0] dark:text-[#C4B5FD] text-[11px] font-semibold">
                      {upcomingList.length} events
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {selectedDay !== null && (
                      <button type="button" onClick={() => setSelectedDay(null)} className="text-[12px] font-semibold text-[#626779] hover:text-[#7546E8] cursor-pointer">
                        Show all
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowFullMonth((m) => !m)}
                      className="text-[12px] font-semibold text-[#7546E8] dark:text-[#A78BFA] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{showFullMonth ? 'Week View' : 'View Calendar'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-7 p-4 rounded-[12px] bg-[#FAFBFD] dark:bg-[#1E2236] border border-[#ECEEF5] dark:border-[#282D45]">
                    <p className="text-center text-[13.5px] font-bold text-[#151820] dark:text-[#F3F4FA] mb-3">
                      {new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' })}
                    </p>
                    <div className="grid grid-cols-7 gap-2 text-center">
                      {calendarDays.map((day) => {
                        const count = eventsByDay.get(day)?.length || 0
                        const isSelected = selectedDay === day
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => setSelectedDay(isSelected ? null : day)}
                            className={`py-2 px-1 rounded-[10px] border text-[12.5px] font-bold transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[#7546E8] text-white border-[#7546E8]'
                                : 'bg-white dark:bg-[#181B2C] border-[#E6E8F2] dark:border-[#282D45] text-[#151820] dark:text-[#F3F4FA] hover:border-[#7546E8]'
                            }`}
                          >
                            <div>{day}</div>
                            {count > 0 && (
                              <div className={`text-[10px] font-semibold mt-0.5 ${isSelected ? 'text-white/90' : 'text-[#7546E8]'}`}>
                                {count} evt
                              </div>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-5 space-y-2.5 max-h-64 overflow-y-auto ue-scrollbar pr-1">
                    {upcomingList.length > 0 ? (
                      upcomingList.slice(0, 6).map((evt) => {
                        const d = new Date(evt.start_at)
                        const reg = registrationByEventId.get(evt.id)
                        const isRegistered = reg && reg.status !== 'CANCELLED'
                        return (
                          <div key={evt.id} className="p-3 rounded-[12px] bg-white dark:bg-[#1E2236] border border-[#ECEEF5] dark:border-[#282D45] flex items-center justify-between gap-2.5">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-11 h-11 rounded-[10px] bg-[#ECE7FC] dark:bg-[#2B254D] text-[#5636B8] dark:text-[#C4B5FD] flex flex-col items-center justify-center shrink-0 leading-tight">
                                <span className="text-[9.5px] font-bold uppercase">{d.toLocaleString('en-US', { month: 'short' })}</span>
                                <span className="text-[13px] font-extrabold">{d.getDate()}</span>
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="text-[12.5px] font-bold text-[#151820] dark:text-[#F3F4FA] truncate cursor-pointer" onClick={() => setSelectedEvent(evt)}>
                                    {evt.title}
                                  </p>
                                  <CategoryBadge category={evt.category} />
                                </div>
                                <p className="text-[11px] text-[#626779] dark:text-[#9EA4BD] truncate">
                                  {d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {evt.venue || evt.event_type}
                                </p>
                              </div>
                            </div>
                            {isRegistered ? (
                              <span className="px-2.5 py-1 rounded-full bg-[#D9F3E7] text-[#179B66] text-[11px] font-bold shrink-0">{reg.status}</span>
                            ) : (
                              <button
                                type="button"
                                disabled={busyId === evt.id}
                                onClick={() => registerEvent(evt.id)}
                                className="px-3.5 py-1.5 rounded-full ue-btn-gradient text-white text-[11.5px] font-semibold shrink-0 cursor-pointer"
                              >
                                Register
                              </button>
                            )}
                          </div>
                        )
                      })
                    ) : (
                      <p className="text-[12.5px] text-[#626779] py-4 text-center">No events on this day.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Recommended for You */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[17px] font-bold text-[#151820] dark:text-[#F3F4FA] flex items-center gap-1.5">
                    <span>Recommended for You</span>
                    <Sparkles className="w-4 h-4 text-[#F59E0B]" />
                  </h2>
                  <button type="button" onClick={() => setActiveNav('explore')} className="text-[12.5px] font-semibold text-[#7546E8] hover:underline inline-flex items-center gap-1 cursor-pointer">
                    <span>View All</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                {recommendations.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {recommendations.slice(0, 3).map((rec) => renderEventCard(rec, rec.reason))}
                  </div>
                ) : (
                  <EmptyState
                    icon={Sparkles}
                    title="No recommendations yet"
                    detail="Approved campus events will appear here with TF-IDF interest matching."
                  />
                )}
              </div>
            </div>
          )}

          {activeNav === 'explore' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-[22px] font-bold text-[#151820] dark:text-[#F3F4FA]">Explore Campus Events</h1>
                  <p className="text-[13px] text-[#626779] dark:text-[#9EA4BD]">
                    {searchResults !== null ? `AI Smart Search results (${displayedEvents.length})` : 'Browse all approved events or search using natural language.'}
                  </p>
                </div>
                <form
                  className="flex items-center gap-2 w-full sm:w-auto"
                  onSubmit={(e) => {
                    e.preventDefault()
                    runSmartSearch(searchQuery)
                  }}
                >
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-3.5 h-3.5 text-[#7E8296] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value)
                        if (!e.target.value.trim()) setSearchResults(null)
                      }}
                      placeholder="e.g. python workshop, music..."
                      className="w-full h-9 pl-8 pr-3 rounded-full bg-white dark:bg-[#181B2C] border border-[#E0E2E9] dark:border-[#282D45] text-[12.5px] outline-none focus:border-[#7546E8]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searching}
                    className="px-4 py-2 rounded-full ue-btn-gradient text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{searching ? 'Searching…' : 'AI Search'}</span>
                  </button>
                  {searchResults !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('')
                        setSearchResults(null)
                      }}
                      className="px-3 py-2 rounded-full border border-[#E0E2E9] dark:border-[#282D45] text-[12px] font-semibold cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </form>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('')}
                  className={`px-3 py-1.5 rounded-full text-[12px] font-semibold cursor-pointer ${
                    !categoryFilter ? 'bg-[#7546E8] text-white' : 'bg-white dark:bg-[#181B2C] border border-[#E0E2E9] dark:border-[#282D45] text-[#626779]'
                  }`}
                >
                  All Categories
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategoryFilter(c.id)}
                    className={`px-3 py-1.5 rounded-full text-[12px] font-semibold cursor-pointer ${
                      categoryFilter === c.id ? 'bg-[#7546E8] text-white' : 'bg-white dark:bg-[#181B2C] border border-[#E0E2E9] dark:border-[#282D45] text-[#626779]'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              {displayedEvents.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {displayedEvents.map((e) => renderEventCard(e))}
                </div>
              ) : (
                <EmptyState icon={Compass} title="No matching events" detail="Try another search query or category filter." />
              )}
            </div>
          )}

          {activeNav === 'my-events' && (
            <div className="space-y-4">
              <h1 className="text-[22px] font-bold text-[#151820] dark:text-[#F3F4FA]">My Registrations</h1>
              {myEvents.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {myEvents.map((reg) => (
                    <div key={reg.registration_id} className="ue-card p-5 flex items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <StatusBadge status={reg.status} />
                          <span className="text-[11px] text-[#626779]">{reg.event?.club?.name}</span>
                        </div>
                        <h3 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA]">{reg.event?.title}</h3>
                        <p className="text-[12px] text-[#626779] dark:text-[#9EA4BD] mt-1">
                          {reg.event?.start_at ? new Date(reg.event.start_at).toLocaleString() : ''}
                        </p>
                      </div>
                      {reg.status !== 'CANCELLED' && (
                        <button
                          type="button"
                          disabled={busyId === reg.event?.id}
                          onClick={() => cancelRegistration(reg.event.id)}
                          className="px-3.5 py-1.5 rounded-full border border-[#F5C2C7] text-[#C83558] text-[12px] font-semibold hover:bg-[#FCE7EB] cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon={CalendarCheck} title="No registrations yet" detail="Register for an approved event to see it here." />
              )}
            </div>
          )}

          {activeNav === 'favourites' && (
            <div className="space-y-4">
              <h1 className="text-[22px] font-bold text-[#151820] dark:text-[#F3F4FA]">Saved Favourites</h1>
              {favourites.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {favourites.map((e) => renderEventCard(e))}
                </div>
              ) : (
                <EmptyState icon={Heart} title="No saved events yet" detail="Tap the heart icon on any event to save it here." />
              )}
            </div>
          )}

          {activeNav === 'notifications' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 space-y-3">
                <h1 className="text-[22px] font-bold text-[#151820] dark:text-[#F3F4FA]">Notifications</h1>
                {notifications.length > 0 ? (
                  <div className="ue-card divide-y divide-[#F0F1F7] dark:divide-[#262B42]">
                    {notifications.map((n) => (
                      <div key={n.id} className="p-4 flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[13.5px] font-bold text-[#151820] dark:text-[#F3F4FA]">{n.title}</span>
                            {!n.read_at && <span className="w-2 h-2 rounded-full bg-[#7546E8]" />}
                          </div>
                          <p className="text-[12.5px] text-[#626779] dark:text-[#9EA4BD] mt-0.5">{n.body}</p>
                        </div>
                        {!n.read_at && (
                          <button type="button" onClick={() => markRead(n.id)} className="px-3 py-1 rounded-full bg-[#ECE7FC] text-[#5636B8] text-[11px] font-semibold cursor-pointer">
                            Mark read
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState icon={Bell} title="All caught up" detail="Your registration confirmations and smart reminders will appear here." />
                )}
              </div>

              <div className="ue-card p-5 h-fit">
                <h2 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA] mb-3">Notification Preferences</h2>
                {preferences && (
                  <div className="space-y-3">
                    {[
                      ['registration_confirmations', 'Registration Confirmations'],
                      ['event_reminders', '24h Event Reminders'],
                      ['deadline_reminders', 'Deadline Reminders'],
                      ['waitlist_updates', 'Waitlist Updates'],
                      ['personalized', 'AI Personalized Alerts'],
                    ].map(([key, label]) => (
                      <label key={key} className="flex items-center justify-between text-[12.5px] text-[#151820] dark:text-[#F3F4FA] cursor-pointer">
                        <span>{label}</span>
                        <input
                          type="checkbox"
                          checked={Boolean(preferences[key])}
                          onChange={() => togglePref(key)}
                          className="accent-[#7546E8] w-4 h-4 cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeNav === 'profile' && (
            <div className="max-w-2xl ue-card p-6">
              <h1 className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA]">Student Profile &amp; AI Interests</h1>
              <p className="text-[12.5px] text-[#626779] dark:text-[#9EA4BD] mt-1">
                Updating your interests and skills powers TF-IDF personalized recommendations.
              </p>
              <form onSubmit={saveProfile} className="mt-5 space-y-4">
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Full name</label>
                  <input value={fullName} onChange={(e) => setFullName(e.target.value)} required className="w-full h-10 px-3.5 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[12px] font-semibold mb-1">Major / Department</label>
                    <input value={major} onChange={(e) => setMajor(e.target.value)} placeholder="e.g. Computer Science" className="w-full h-10 px-3.5 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]" />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1">Academic Year (1–10)</label>
                    <input type="number" min="1" max="10" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="w-full h-10 px-3.5 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]" />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Interests (comma-separated)</label>
                  <input value={interestsText} onChange={(e) => setInterestsText(e.target.value)} placeholder="AI, Python, Music, Robotics" className="w-full h-10 px-3.5 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]" />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Skills (comma-separated)</label>
                  <input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="React, Python, Design" className="w-full h-10 px-3.5 rounded-[10px] bg-[#F4F5FA] dark:bg-[#1E2236] border border-[#E0E2E9] dark:border-[#282D45] text-[13px]" />
                </div>
                <button type="submit" disabled={savingProfile} className="px-6 py-2.5 rounded-full ue-btn-gradient text-white text-[13px] font-semibold cursor-pointer">
                  {savingProfile ? 'Saving…' : 'Save Profile'}
                </button>
              </form>
            </div>
          )}
        </>
      )}

      {/* Event Detail Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 bg-[#151820]/50 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={() => setSelectedEvent(null)}>
          <div className="w-full max-w-lg bg-white dark:bg-[#181B2C] rounded-[16px] border border-[#E2E4EE] dark:border-[#2A2F47] shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="relative h-48 bg-[#ECE8FB] dark:bg-[#231F40]">
              <img src={eventImageFor(selectedEvent)} alt={selectedEvent.title} className="w-full h-full object-cover" />
              <button type="button" onClick={() => setSelectedEvent(null)} className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 text-[#151820] flex items-center justify-center cursor-pointer" aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <CategoryBadge category={selectedEvent.category} />
                <span className="text-[11.5px] font-medium text-[#626779]">Hosted by {selectedEvent.club?.name}</span>
              </div>
              <h3 className="text-[19px] font-bold text-[#151820] dark:text-[#F3F4FA]">{selectedEvent.title}</h3>
              <p className="text-[13px] text-[#626779] dark:text-[#9EA4BD] mt-1.5">{selectedEvent.description}</p>
              <div className="mt-4 grid grid-cols-2 gap-2.5 text-[12px]">
                <div className="flex items-center gap-2 bg-[#F6F7FB] dark:bg-[#1E2236] rounded-[10px] px-3 py-2">
                  <Calendar className="w-4 h-4 text-[#7546E8]" />
                  <span>{new Date(selectedEvent.start_at).toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-2 bg-[#F6F7FB] dark:bg-[#1E2236] rounded-[10px] px-3 py-2">
                  <MapPin className="w-4 h-4 text-[#7546E8]" />
                  <span>{selectedEvent.venue || selectedEvent.event_type}</span>
                </div>
              </div>
              <div className="mt-5 pt-4 border-t border-[#ECEEF5] dark:border-[#282D45] flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[12px] text-[#626779]">
                  <Users className="w-4 h-4 text-[#7546E8]" />
                  Capacity: {selectedEvent.capacity}
                </span>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setSelectedEvent(null)} className="px-4 py-2 rounded-full border border-[#E0E2E9] text-[12px] font-semibold cursor-pointer">
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={busyId === selectedEvent.id}
                    onClick={() => registerEvent(selectedEvent.id)}
                    className="px-5 py-2 rounded-full ue-btn-gradient text-white text-[12px] font-semibold cursor-pointer"
                  >
                    Register Now
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  )
}
