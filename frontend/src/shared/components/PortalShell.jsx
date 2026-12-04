import { useState } from 'react'
import { LogOut, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { DashboardHeader } from './DashboardHeader.jsx'
import { DecorativeBottomWaves, UniEventsLogo } from './UniEventsBranding.jsx'

export function PortalShell({
  navItems,
  activeNav,
  onSelectNav,
  searchPlaceholder,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  notifications,
  onMarkRead,
  onOpenNotifications,
  sidebarHeader,
  sidebarFooter,
  children,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const { signOut } = useAuth()
  const navigate = useNavigate()

  const handleSignOut = async () => {
    await signOut()
    navigate('/signin', { replace: true })
  }

  const renderSidebar = (collapsed = false) => (
    <div className="flex flex-col h-full bg-[#F8F8FD] dark:bg-[#131624] border-r border-[#E4E6F0] dark:border-[#23273D] transition-colors">
      <div className={`h-[64px] px-4 flex items-center ${collapsed ? 'justify-center' : 'justify-between'} border-b border-[#EAEBF3] dark:border-[#23273D]`}>
        <UniEventsLogo iconOnly={collapsed} />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[#626779] hover:bg-white dark:hover:bg-[#181B2C]"
          aria-label="Close menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {!collapsed && sidebarHeader && <div className="px-4 pt-3">{sidebarHeader}</div>}

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto ue-scrollbar">
        {navItems.map((item) => {
          const Icon = item.icon
          const active = activeNav === item.key
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onSelectNav(item.key)
                setMobileMenuOpen(false)
              }}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-3'} py-2.5 rounded-[11px] text-[13px] font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-[#DAD4F7] dark:bg-[#2B254D] text-[#5636B8] dark:text-[#C4B5FD]'
                  : 'text-[#4A4E61] dark:text-[#9EA4BD] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2035]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </span>
              {!collapsed && item.badge > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#7546E8] text-white text-[10.5px] font-bold">
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="p-3 border-t border-[#EAEBF3] dark:border-[#23273D] space-y-2">
        {!collapsed && sidebarFooter}
        <button
          type="button"
          onClick={handleSignOut}
          className={`w-full flex items-center ${collapsed ? 'justify-center px-2' : 'gap-2.5 px-3'} py-2 rounded-[11px] text-[12.5px] font-semibold text-[#C83558] hover:bg-[#FCE7EB] dark:hover:bg-[#E11D48]/15 transition-colors cursor-pointer`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F4F5FA] dark:bg-[#0E101A] flex relative overflow-x-hidden transition-colors">
      <DecorativeBottomWaves />

      <aside className={`hidden lg:block shrink-0 relative z-20 transition-all duration-200 ${sidebarCollapsed ? 'w-[74px]' : 'w-[244px]'}`}>
        <div className="sticky top-0 h-screen">{renderSidebar(sidebarCollapsed)}</div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[260px] h-full shadow-2xl">{renderSidebar(false)}</div>
          <div className="flex-1 bg-black/40 backdrop-blur-[1px]" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        <DashboardHeader
          searchPlaceholder={searchPlaceholder}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onSearchSubmit={onSearchSubmit}
          onOpenMobileSidebar={() => setMobileMenuOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebarCollapse={() => setSidebarCollapsed((c) => !c)}
          notifications={notifications}
          onMarkRead={onMarkRead}
          onOpenNotifications={onOpenNotifications}
        />
        <main className="flex-1 p-4 sm:p-6 max-w-[1320px] w-full mx-auto space-y-6">{children}</main>
      </div>
    </div>
  )
}
