import { useNavigate, Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  GraduationCap,
  MapPin,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react'
import { DecorativeBottomWaves, UniEventsLogo, CategoryBadge } from '../components/UniEventsBranding.jsx'
import { useTheme } from '../context/ThemeContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useApi } from '../hooks/useApi.js'
import { api } from '../services/api.js'
import { ASSETS, eventImageFor } from '../assets.js'

export default function LandingPage({ discoveryOnly = false }) {
  const navigate = useNavigate()
  const { theme, toggleTheme } = useTheme()
  const { user, homeForRole } = useAuth()
  const { data } = useApi(() => api.get('/events', { params: { page: 1, page_size: 6 } }), [])
  const upcoming = data?.items || []

  const portals = [
    {
      id: 'student',
      title: 'Student Portal',
      persona: 'Shreya Dhingra · Student Portal & AI Search',
      description: 'Discover AI-recommended campus fests, hackathons, workshops, save favourites, and manage registrations.',
      route: user?.role === 'STUDENT' ? '/student' : '/signin',
      icon: GraduationCap,
      iconBg: 'bg-[#EAE6FC] dark:bg-[#7546E8]/20',
      iconColor: 'text-[#7546E8] dark:text-[#C4B5FD]',
      tag: 'Discovery & Events',
    },
    {
      id: 'admin',
      title: 'Admin Portal',
      persona: 'Ananya Rastogi · Campus Governance',
      description: 'Monitor platform-wide analytics, approve club & event proposals, manage users, and view club performance.',
      route: user?.role === 'ADMIN' ? '/admin' : '/signin',
      icon: ShieldCheck,
      iconBg: 'bg-[#D9F3E7] dark:bg-[#179B66]/20',
      iconColor: 'text-[#179B66] dark:text-[#6EE7B7]',
      tag: 'Approvals & Insights',
    },
    {
      id: 'organizer',
      title: 'Organizer Portal',
      persona: 'Alankrita Pathak · Event Management & ML',
      description: 'Create and publish campus events, track registration performance, attendance rates, and feedback.',
      route: user?.role === 'ORGANIZER' ? '/organizer' : '/signin',
      icon: CalendarDays,
      iconBg: 'bg-[#FFF1D4] dark:bg-[#E59D1A]/20',
      iconColor: 'text-[#E59D1A] dark:text-[#FCD34D]',
      tag: 'Create & Track',
    },
  ]

  return (
    <div className="min-h-screen bg-[#F4F5FA] dark:bg-[#0E101A] relative flex flex-col justify-between overflow-x-hidden transition-colors">
      <DecorativeBottomWaves />

      <header className="relative z-10 max-w-6xl w-full mx-auto px-6 py-5 flex items-center justify-between gap-3">
        <Link to="/" className="hover:opacity-90 transition-opacity">
          <UniEventsLogo />
        </Link>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="h-8 px-3 rounded-full flex items-center gap-1.5 text-[11.5px] font-semibold bg-white dark:bg-[#181B2C] text-[#3A3E52] dark:text-[#E2E5F3] border border-[#E2E4EE] dark:border-[#282D45] hover:border-[#C5B7F5] dark:hover:border-[#7546E8] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <><Sun className="w-3.5 h-3.5 text-[#FBBF24]" /><span>Light</span></> : <><Moon className="w-3.5 h-3.5 text-[#7546E8]" /><span>Dark</span></>}
          </button>
          {user ? (
            <Link to={homeForRole} className="h-8 px-4 rounded-full ue-btn-gradient text-white text-[12px] font-semibold inline-flex items-center gap-1.5">
              <span>My Portal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <>
              <Link to="/signin" className="h-8 px-3.5 rounded-full bg-white dark:bg-[#181B2C] border border-[#E2E4EE] dark:border-[#282D45] text-[12px] font-semibold text-[#151820] dark:text-[#F3F4FA] inline-flex items-center hover:border-[#7546E8]">
                Sign in
              </Link>
              <Link to="/signup" className="h-8 px-4 rounded-full ue-btn-gradient text-white text-[12px] font-semibold inline-flex items-center gap-1.5">
                <span>Join UniEvents</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="relative z-10 max-w-6xl w-full mx-auto px-6 py-8 my-auto space-y-10">
        {!discoveryOnly && (
          <section>
            <div className="text-center max-w-2xl mx-auto mb-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECE7FC] dark:bg-[#7546E8]/20 text-[#6B42E0] dark:text-[#C4B5FD] text-[11.5px] font-semibold mb-3">
                <Users className="w-3.5 h-3.5" />
                <span>AI-Powered College Event Platform</span>
              </div>
              <h1 className="text-[28px] sm:text-[36px] font-bold text-[#151820] dark:text-[#F3F4FA] tracking-[-0.025em] leading-tight">
                Select Your UniEvents Portal
              </h1>
              <p className="text-[14px] text-[#626779] dark:text-[#9EA4BD] mt-2.5 leading-relaxed">
                One unified campus platform with dedicated role-secured dashboards for Students, Administrators, and Club Organizers.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {portals.map((portal) => {
                const Icon = portal.icon
                return (
                  <div
                    key={portal.id}
                    onClick={() => navigate(portal.route)}
                    className="ue-card p-6 flex flex-col justify-between cursor-pointer hover:border-[#C5B7F5] dark:hover:border-[#6D42E5] hover:shadow-md transition-all group"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div className={`w-11 h-11 rounded-[12px] ${portal.iconBg} ${portal.iconColor} flex items-center justify-center`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[#F4F5FA] dark:bg-[#21253B] text-[11px] font-medium text-[#626779] dark:text-[#9EA4BD]">
                          {portal.tag}
                        </span>
                      </div>
                      <h2 className="text-[18px] font-bold text-[#151820] dark:text-[#F3F4FA] group-hover:text-[#7546E8] dark:group-hover:text-[#A78BFA] transition-colors">
                        {portal.title}
                      </h2>
                      <p className="text-[12px] font-medium text-[#7546E8] dark:text-[#A78BFA] mt-0.5">{portal.persona}</p>
                      <p className="text-[13px] text-[#626779] dark:text-[#9EA4BD] mt-3 leading-relaxed">{portal.description}</p>
                    </div>

                    <div className="mt-6 pt-4 border-t border-[#F0F1F7] dark:border-[#262B42] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <img src={ASSETS.shreyaAvatar} alt="" className="w-6 h-6 rounded-full object-cover border border-[#DAD4F7] dark:border-[#4C3F91]" />
                        <span className="text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">Role-Secured</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          navigate(portal.route)
                        }}
                        className="px-4 py-1.5 rounded-full ue-btn-gradient text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        <section>
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#7546E8] dark:text-[#A78BFA]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Live from Campus</span>
              </span>
              <h2 className="text-[20px] font-bold text-[#151820] dark:text-[#F3F4FA]">Upcoming Approved Events</h2>
            </div>
            <Link to="/events" className="text-[12.5px] font-semibold text-[#7546E8] dark:text-[#A78BFA] inline-flex items-center gap-1 hover:underline">
              <span>Explore all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {upcoming.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {upcoming.map((event) => (
                <div key={event.id} className="ue-card overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="h-36 bg-[#ECE8FB] dark:bg-[#231F40] relative">
                      <img src={eventImageFor(event)} alt={event.title} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                      <div className="absolute top-3 left-3">
                        <CategoryBadge category={event.category} />
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="text-[15px] font-bold text-[#151820] dark:text-[#F3F4FA] line-clamp-1">{event.title}</h3>
                      <p className="text-[12px] text-[#626779] dark:text-[#9EA4BD] mt-1 line-clamp-2">{event.description}</p>
                      <div className="mt-3 flex items-center gap-3 text-[11.5px] text-[#626779] dark:text-[#9EA4BD]">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="w-3.5 h-3.5 text-[#7546E8]" />
                          {new Date(event.start_at).toLocaleDateString()}
                        </span>
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="w-3.5 h-3.5 text-[#7546E8]" />
                          {event.venue || event.event_type}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="px-4 pb-4">
                    <Link to={user ? homeForRole : '/signin'} className="w-full py-2 rounded-full ue-btn-gradient text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1.5">
                      <span>{user ? 'Open in Portal' : 'Sign in to Register'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="ue-card p-8 text-center">
              <p className="text-[14px] font-semibold text-[#151820] dark:text-[#F3F4FA]">No approved events published yet</p>
              <p className="text-[12.5px] text-[#626779] dark:text-[#9EA4BD] mt-1">
                Sign in as an Organizer to submit events and as an Admin to approve them.
              </p>
            </div>
          )}
        </section>
      </main>

      <footer className="relative z-10 max-w-6xl w-full mx-auto px-6 py-4 text-center text-[11.5px] text-[#7E8296] dark:text-[#8E95B2]">
        UniEvents — AI-Powered College Event Management &amp; Discovery Platform
      </footer>
    </div>
  )
}
