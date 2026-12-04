import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell,
  CheckCheck,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useTheme } from '../context/ThemeContext.jsx'
import { ASSETS } from '../assets.js'

export function DashboardHeader({
  searchPlaceholder = 'Search events, clubs, venues...',
  searchQuery = '',
  onSearchChange,
  onSearchSubmit,
  onOpenMobileSidebar,
  sidebarCollapsed = false,
  onToggleSidebarCollapse,
  notifications = [],
  onMarkRead,
  onOpenNotifications,
}) {
  const { user, signOut } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const notifRef = useRef(null)
  const profileRef = useRef(null)

  const unreadCount = notifications.filter((n) => !n.read_at).length

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const handleSignOut = async () => {
    setProfileOpen(false)
    await signOut()
    navigate('/signin', { replace: true })
  }

  const displayName = user?.full_name || user?.email?.split('@')[0] || 'UniEvents User'
  const roleLabel = user?.role ? `${user.role.charAt(0)}${user.role.slice(1).toLowerCase()} Portal` : 'Member'

  return (
    <header className="h-[64px] px-4 sm:px-6 flex items-center justify-between gap-4 border-b border-[#E6E8F2]/80 dark:border-[#23273D] bg-[#F4F5FA]/90 dark:bg-[#0E101A]/90 backdrop-blur-sm sticky top-0 z-20 transition-colors">
      <div className="flex items-center gap-2.5 flex-1 max-w-[460px]">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="lg:hidden p-2 rounded-lg text-[#4A4E61] dark:text-[#C8CDE0] hover:bg-white dark:hover:bg-[#181B2C] border border-transparent hover:border-[#E2E4EE] dark:hover:border-[#282D45] transition-colors cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {onToggleSidebarCollapse && (
          <button
            type="button"
            onClick={onToggleSidebarCollapse}
            className="hidden lg:flex w-9 h-9 rounded-full items-center justify-center text-[#4A4E61] dark:text-[#C8CDE0] hover:text-[#7546E8] dark:hover:text-[#A78BFA] hover:bg-white dark:hover:bg-[#181B2C] border border-transparent hover:border-[#E2E4EE] dark:hover:border-[#282D45] transition-colors shrink-0 cursor-pointer"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-[18px] h-[18px]" /> : <PanelLeftClose className="w-[18px] h-[18px]" />}
          </button>
        )}

        <form
          className="relative flex-1"
          onSubmit={(e) => {
            e.preventDefault()
            onSearchSubmit?.()
          }}
        >
          <Search className="w-4 h-4 text-[#7E8296] dark:text-[#8E95B2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full h-9 pl-9 pr-4 rounded-full bg-[#ECEEF6] dark:bg-[#181B2C] hover:bg-[#E7E9F3] dark:hover:bg-[#1E2236] focus:bg-white dark:focus:bg-[#1E2236] border border-transparent dark:border-[#282D45] focus:border-[#7546E8]/40 dark:focus:border-[#8B5CF6]/60 text-[12.5px] text-[#151820] dark:text-[#F3F4FA] placeholder-[#7E8296] dark:placeholder-[#8E95B2] outline-none transition-all"
          />
        </form>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={toggleTheme}
          className="w-9 h-9 rounded-full flex items-center justify-center bg-white dark:bg-[#181B2C] border border-[#E2E4EE] dark:border-[#282D45] text-[#4A4E61] dark:text-[#E2E5F3] hover:border-[#C5B7F5] dark:hover:border-[#7546E8] transition-colors cursor-pointer"
          aria-label="Toggle color theme"
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-[#FBBF24]" /> : <Moon className="w-4 h-4 text-[#7546E8]" />}
        </button>

        {onOpenNotifications && (
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative w-9 h-9 rounded-full flex items-center justify-center bg-white dark:bg-[#181B2C] border border-[#E2E4EE] dark:border-[#282D45] text-[#4A4E61] dark:text-[#E2E5F3] hover:border-[#C5B7F5] dark:hover:border-[#7546E8] transition-colors cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#7546E8] text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#181B2C] border border-[#E2E4EE] dark:border-[#282D45] rounded-[14px] shadow-xl p-3 z-40">
                <div className="flex items-center justify-between pb-2 border-b border-[#F0F1F7] dark:border-[#262B42]">
                  <span className="text-[12.5px] font-bold text-[#151820] dark:text-[#F3F4FA]">Notifications</span>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false)
                      onOpenNotifications()
                    }}
                    className="text-[11px] font-semibold text-[#7546E8] dark:text-[#A78BFA] hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                <div className="max-h-64 overflow-y-auto ue-scrollbar divide-y divide-[#F0F1F7] dark:divide-[#262B42]">
                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-[12px] text-[#626779] dark:text-[#9EA4BD]">No notifications yet.</p>
                  ) : (
                    notifications.slice(0, 5).map((n) => (
                      <div key={n.id} className="py-2.5 flex items-start justify-between gap-2">
                        <div>
                          <p className={`text-[12px] font-semibold ${n.read_at ? 'text-[#626779] dark:text-[#9EA4BD]' : 'text-[#151820] dark:text-[#F3F4FA]'}`}>
                            {n.title}
                          </p>
                          <p className="text-[11px] text-[#626779] dark:text-[#9EA4BD] line-clamp-2">{n.body}</p>
                        </div>
                        {!n.read_at && onMarkRead && (
                          <button
                            type="button"
                            onClick={() => onMarkRead(n.id)}
                            className="p-1 text-[#7546E8] hover:bg-[#ECE7FC] rounded cursor-pointer shrink-0"
                            title="Mark as read"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((o) => !o)}
            className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-white dark:bg-[#181B2C] border border-[#E2E4EE] dark:border-[#282D45] hover:border-[#C5B7F5] dark:hover:border-[#7546E8] transition-colors cursor-pointer"
          >
            <img
              src={ASSETS.shreyaAvatar}
              alt=""
              className="w-7 h-7 rounded-full object-cover border border-[#DAD4F7]"
            />
            <div className="hidden sm:block text-left leading-tight">
              <div className="text-[12px] font-semibold text-[#151820] dark:text-[#F3F4FA] max-w-[130px] truncate">{displayName}</div>
              <div className="text-[10.5px] text-[#7546E8] dark:text-[#A78BFA] font-medium">{roleLabel}</div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#7E8296]" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#181B2C] border border-[#E2E4EE] dark:border-[#282D45] rounded-[14px] shadow-xl p-2 z-40">
              <div className="px-3 py-2 border-b border-[#F0F1F7] dark:border-[#262B42]">
                <p className="text-[12.5px] font-bold text-[#151820] dark:text-[#F3F4FA] truncate">{displayName}</p>
                <p className="text-[11px] text-[#626779] dark:text-[#9EA4BD] truncate">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full mt-1 px-3 py-2 rounded-[10px] flex items-center gap-2 text-[12px] font-semibold text-[#C83558] hover:bg-[#FCE7EB] dark:hover:bg-[#E11D48]/15 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
