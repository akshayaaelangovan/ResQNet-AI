import { memo } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  LayoutDashboard, Map, Navigation, Users, Globe,
  Bell, Heart, Settings, Flame, User, X,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { usePwaInstall } from '../../hooks/usePwaInstall'
import { Download } from 'lucide-react'

const navItems = [
  { label: 'Dashboard',  icon: LayoutDashboard, to: '/app/dashboard'  },
  { label: 'Live Map',   icon: Map,             to: '/app/live-map'   },
  { label: 'Evacuation', icon: Navigation,      to: '/app/evacuation' },
  { label: 'Community',  icon: Users,           to: '/app/community'  },
  { label: 'Regions',    icon: Globe,           to: '/app/regions'    },
  { label: 'Alerts',     icon: Bell,            to: '/app/alerts', badge: 3 },
  { label: 'ResQRelief', icon: Heart,           to: '/app/resqrelief' },
  { label: 'Settings',   icon: Settings,        to: '/app/settings'   },
]

interface SidebarProps {
  onClose: () => void
  mobileMode?: boolean
}

const Sidebar = memo(function Sidebar({ onClose, mobileMode = false }: SidebarProps) {
  const location = useLocation()
  const { user } = useAuth()
  const { isInstallable, promptInstall } = usePwaInstall()

  const initials = (user?.displayName ?? 'IC')
    .split(' ')
    .map((w: string) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const handleNavClick = () => {
    if (mobileMode) onClose()
  }

  return (
    <aside
      className="flex flex-col bg-bg-secondary border-r border-surface-border h-full"
      style={{ width: 'var(--sidebar-width)', minWidth: 'var(--sidebar-width)' }}
      role="navigation"
      aria-label="Main navigation"
    >
      {/* Logo + close btn on mobile */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-surface-border flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-brand-orange flex items-center justify-center shadow-orange-glow">
            <Flame className="w-4 h-4 text-white" strokeWidth={2.5} aria-hidden="true" />
          </div>
          <span className="font-display font-bold text-sm tracking-widest text-text-primary uppercase">
            ResQNet
          </span>
        </div>
        {mobileMode && (
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-surface-hover text-text-muted hover:text-text-primary transition-colors"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Nav Items */}
      <nav className="flex-1 py-3 px-2 flex flex-col gap-0.5 overflow-y-auto" aria-label="Navigation links">
        {navItems.map((item) => {
          const isActive = location.pathname === item.to ||
            (item.to === '/app/dashboard' && location.pathname === '/app')
          return (
            <NavLink key={item.to} to={item.to} className="block" onClick={handleNavClick}>
              <motion.div
                className={`nav-item relative ${isActive ? 'text-text-primary bg-surface-hover' : ''}`}
                whileHover={{ x: 2 }}
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.15 }}
                aria-current={isActive ? 'page' : undefined}
              >
                {isActive && (
                  <motion.div
                    layoutId="activeNavIndicator"
                    className="absolute left-0 top-2 bottom-2 w-0.5 bg-brand-orange rounded-r-full"
                    initial={false}
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  />
                )}
                <item.icon
                  className={`w-4 h-4 flex-shrink-0 transition-colors z-10 ${isActive ? 'text-brand-orange' : 'text-text-muted'}`}
                  strokeWidth={isActive ? 2.5 : 1.8}
                  aria-hidden="true"
                />
                <span className="text-sm font-medium truncate flex-1 z-10">{item.label}</span>
                {'badge' in item && item.badge ? (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="flex-shrink-0 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center z-10"
                    aria-label={`${item.badge} unread`}
                  >
                    {item.badge}
                  </motion.span>
                ) : null}
              </motion.div>
            </NavLink>
          )
        })}
      </nav>

      {/* Bottom: User profile shortcut and PWA */}
      <div className="p-3 border-t border-surface-border flex-shrink-0 space-y-2">
        {isInstallable && (
          <button
            onClick={promptInstall}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-brand-orange/10 hover:bg-brand-orange/20 border border-brand-orange/20 transition-colors group mb-2"
            aria-label="Install App"
          >
            <div className="flex items-center gap-2">
              <Download className="w-4 h-4 text-brand-orange" />
              <span className="text-xs font-semibold text-brand-orange">Install App</span>
            </div>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-brand-orange/20 text-brand-orange font-bold uppercase tracking-wider group-hover:bg-brand-orange group-hover:text-white transition-colors">
              PWA
            </span>
          </button>
        )}

        <div className="flex items-center gap-2 px-2 py-1" aria-live="polite">
          <div className="relative flex-shrink-0">
            <div className="w-2 h-2 rounded-full bg-red-500" aria-hidden="true" />
            <div className="absolute inset-0 w-2 h-2 rounded-full bg-red-500 animate-ping opacity-75" aria-hidden="true" />
          </div>
          <span className="text-[10px] text-text-muted font-medium">3 active alerts</span>
        </div>

        <NavLink to="/app/profile" className="block" onClick={handleNavClick}>
          <motion.div
            className={`flex items-center gap-2.5 px-2 py-2 rounded-lg cursor-pointer transition-colors hover:bg-surface-hover ${
              location.pathname === '/app/profile' ? 'bg-surface-hover' : ''
            }`}
            whileHover={{ x: 1 }}
            whileTap={{ scale: 0.97 }}
            aria-label="Go to profile"
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName ?? 'Profile'}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover flex-shrink-0 border border-brand-orange/30"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-white font-bold text-[10px] flex-shrink-0 border border-brand-orange/30"
                style={{ background: 'linear-gradient(135deg, #c4501f, #e8622a)' }}
                aria-hidden="true"
              >
                {initials}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-semibold text-text-primary truncate">
                {user?.displayName?.split(' ')[0] ?? 'Commander'}
              </p>
              <p className="text-[9px] text-text-muted truncate uppercase tracking-wider">
                {user?.provider === 'google' ? 'Google Auth' : 'Demo'}
              </p>
            </div>
            <User className="w-3 h-3 text-text-muted flex-shrink-0" aria-hidden="true" />
          </motion.div>
        </NavLink>
      </div>
    </aside>
  )
})

export default Sidebar
