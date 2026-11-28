import { useState, useRef, useCallback, memo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, ChevronDown, MapPin, AlertTriangle,
  X, LogOut, User, Settings, CheckCircle, Menu, Command
} from 'lucide-react'
import { useClickOutside } from '../../hooks/useInteractions'
import { useToast } from '../ui/Toast'
import { useAuth } from '../../hooks/useAuth'
import { dropdownVariants } from '../../lib/animations'
import { NotificationCenter, NotificationBell } from '../notifications/NotificationCenter'
import { PresenceBar } from '../presence/MultiplayerCursors'
import type { PresenceUser } from '../../services/presence'

const LOCATIONS = [
  'Uttarakhand, IN',
  'Himachal Pradesh, IN',
  'Jammu & Kashmir, IN',
  'Sikkim, IN',
  'Arunachal Pradesh, IN',
]



const SEARCH_SUGGESTIONS = [
  { label: 'INC-001 — Forest Grid D-7', category: 'Incident' },
  { label: 'Sector Alpha Fire Zone',    category: 'Zone'     },
  { label: 'Route R-01 Evacuation',     category: 'Route'    },
  { label: 'Fire Trucks — 8/12',        category: 'Resource' },
]

interface TopBarProps {
  onMenuClick?: () => void
  onCommandPalette?: () => void
  presenceUsers?: PresenceUser[]
}

const TopBar = memo(function TopBar({ onMenuClick, onCommandPalette, presenceUsers = [] }: TopBarProps) {
  const navigate = useNavigate()
  const { info, success } = useToast()
  const { user, signOut } = useAuth()

  // Derive role label from email or provider
  const roleLabel = (() => {
    if (!user) return 'Guest'
    if (user.provider === 'google') return 'Google Auth'
    const e = user.email ?? ''
    if (e.includes('fire'))     return 'Fire Dept'
    if (e.includes('forest'))   return 'Forest Dept'
    if (e.includes('disaster')) return 'Disaster Mgmt'
    if (e.includes('citizen'))  return 'Citizen'
    return 'Demo Mode'
  })()


  const [showNotifications, setShowNotifications] = useState(false)
  const [showLocation,      setShowLocation]      = useState(false)
  const [showUserMenu,      setShowUserMenu]       = useState(false)
  const [showSearch,        setShowSearch]         = useState(false)
  const [showCritical,      setShowCritical]       = useState(false)

  const [location,    setLocation]    = useState(LOCATIONS[0])
  const [searchQuery, setSearchQuery] = useState('')

  const notifRef    = useRef<HTMLDivElement>(null)
  const locationRef = useRef<HTMLDivElement>(null)
  const userRef     = useRef<HTMLDivElement>(null)
  const searchRef   = useRef<HTMLDivElement>(null)
  const criticalRef = useRef<HTMLDivElement>(null)

  useClickOutside(notifRef,    () => setShowNotifications(false), showNotifications)
  useClickOutside(locationRef, () => setShowLocation(false),      showLocation)
  useClickOutside(userRef,     () => setShowUserMenu(false),      showUserMenu)
  useClickOutside(searchRef,   () => setShowSearch(false),        showSearch)
  useClickOutside(criticalRef, () => setShowCritical(false),      showCritical)



  const filteredSuggestions = searchQuery.trim().length > 0
    ? SEARCH_SUGGESTIONS.filter(s => s.label.toLowerCase().includes(searchQuery.toLowerCase()))
    : SEARCH_SUGGESTIONS

  const handleLocationSelect = (loc: string) => {
    setLocation(loc)
    setShowLocation(false)
    info('Location changed', loc)
  }

  const handleLogout = async () => {
    try {
      await signOut()
      success('Signed out successfully')
      navigate('/')
    } catch (e) {
      info('Error signing out')
    }
  }

  const handleSearchSelect = (label: string) => {
    setSearchQuery(label)
    setShowSearch(false)
    info('Searching', label)
  }

  return (
    <>
      <header
        className="flex items-center gap-2 sm:gap-3 px-3 sm:px-5 bg-bg-secondary border-b border-surface-border flex-shrink-0"
        style={{ height: 'var(--topbar-height)' }}
        role="banner"
      >
        <button
          className="lg:hidden p-1.5 -ml-1.5 text-text-secondary hover:text-text-primary focus:outline-none rounded-lg hover:bg-surface-hover transition-colors"
          onClick={onMenuClick}
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        {/* ── Search ── */}
        <div ref={searchRef} className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-muted pointer-events-none" aria-hidden="true" />
          <input
            type="search"
            role="searchbox"
            aria-label="Search incidents, zones, resources"
            aria-expanded={showSearch}
            aria-autocomplete="list"
            placeholder="Search..."
            value={searchQuery}
            onChange={e => { setSearchQuery(e.target.value); setShowSearch(true) }}
            onFocus={() => setShowSearch(true)}
            onKeyDown={e => e.key === 'Escape' && setShowSearch(false)}
            className="w-full bg-surface border border-surface-border rounded-lg pl-8 sm:pl-9 pr-7 sm:pr-9 py-1.5 sm:py-2 text-xs sm:text-sm text-text-primary placeholder-text-muted outline-none focus:border-brand-orange/40 transition-colors sm:placeholder-[Search_incidents,_zones,_resources...]"
          />
          {searchQuery && (
            <button
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary transition-colors"
              onClick={() => { setSearchQuery(''); setShowSearch(false) }}
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <AnimatePresence>
            {showSearch && (
              <motion.div
                variants={dropdownVariants}
                initial="hidden"
                animate="show"
                exit="exit"
                className="absolute top-full left-0 mt-1 w-full panel-card shadow-panel z-50 py-2 origin-top-left"
                role="listbox"
                aria-label="Search suggestions"
              >
                {filteredSuggestions.length === 0 ? (
                  <p className="text-[11px] text-text-muted px-3 py-2">No results found</p>
                ) : (
                  filteredSuggestions.map((s, i) => (
                    <button
                      key={i}
                      role="option"
                      className="flex items-center justify-between w-full px-3 py-2 hover:bg-surface-hover transition-colors text-left"
                      onClick={() => handleSearchSelect(s.label)}
                    >
                      <span className="text-xs text-text-primary truncate">{s.label}</span>
                      <span className="text-[9px] text-text-muted ml-2 flex-shrink-0 bg-surface-border px-1.5 py-0.5 rounded">
                        {s.category}
                      </span>
                    </button>
                  ))
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── Location selector ── */}
        <div ref={locationRef} className="relative">
          <button
            className="flex items-center gap-1.5 bg-surface border border-surface-border rounded-lg px-2 sm:px-3 py-1.5 sm:py-2 cursor-pointer hover:border-surface-border2 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60"
            onClick={() => setShowLocation(s => !s)}
            aria-haspopup="listbox"
            aria-expanded={showLocation}
            aria-label={`Current location: ${location}`}
          >
            <MapPin className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
            <span className="hidden sm:inline-block text-sm text-text-primary font-medium max-w-[120px] truncate">{location}</span>
            <ChevronDown className={`w-3.5 h-3.5 text-text-muted transition-transform duration-200 hidden sm:block ${showLocation ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          <AnimatePresence>
            {showLocation && (
              <motion.div
                variants={dropdownVariants}
                initial="hidden"
                animate="show"
                exit="exit"
                className="absolute top-full left-0 mt-1 w-52 panel-card shadow-panel z-50 py-1 origin-top-left"
                role="listbox"
                aria-label="Select location"
              >
                {LOCATIONS.map(loc => (
                  <button
                    key={loc}
                    role="option"
                    aria-selected={loc === location}
                    className={`flex items-center justify-between w-full px-3 py-2 text-xs transition-colors ${
                      loc === location
                        ? 'text-brand-orange bg-brand-orange/10'
                        : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
                    }`}
                    onClick={() => handleLocationSelect(loc)}
                  >
                    <span>{loc}</span>
                    {loc === location && <CheckCircle className="w-3 h-3" />}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="flex-1" aria-hidden="true" />

        {/* ── Critical Alert button ── */}
        <div ref={criticalRef} className="relative">
          <motion.button
            className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-lg px-2 sm:px-3 py-1.5 sm:py-2 cursor-pointer critical-pulse focus:outline-none focus-visible:ring-1 focus-visible:ring-red-500/60"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setShowCritical(s => !s)}
            aria-haspopup="dialog"
            aria-expanded={showCritical}
            aria-label="View critical alert"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
            <span className="hidden sm:inline-block text-[11px] font-bold tracking-wider uppercase text-red-400">Critical Alert</span>
          </motion.button>
          <AnimatePresence>
            {showCritical && (
              <motion.div
                variants={dropdownVariants}
                initial="hidden"
                animate="show"
                exit="exit"
                className="absolute right-0 top-full mt-2 w-80 panel-card shadow-panel z-50 origin-top-right"
                role="dialog"
                aria-modal="true"
                aria-label="Critical alert details"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                    <span className="text-[11px] font-bold text-red-400 uppercase tracking-wider">Active Critical Alert</span>
                  </div>
                  <button onClick={() => setShowCritical(false)} className="text-text-muted hover:text-text-primary transition-colors" aria-label="Close">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-sm font-semibold text-text-primary mb-1">Fire Spread — Sector Alpha</p>
                <p className="text-[11px] text-text-muted leading-relaxed mb-3">
                  Thermal detection confirmed at Forest Grid D-7. Wind-driven NE spread at 34 km/h.
                  Primary threat to Sector Alpha within 20 minutes.
                </p>
                <div className="flex gap-2">
                  <button
                    className="flex-1 py-2 rounded-lg bg-red-500 hover:bg-red-400 text-white text-xs font-bold uppercase tracking-wider transition-colors"
                    onClick={() => { setShowCritical(false); navigate('/app/live-map') }}
                  >
                    View on Map
                  </button>
                  <button
                    className="flex-1 py-2 rounded-lg border border-surface-border text-text-secondary text-xs hover:bg-surface-hover transition-colors"
                    onClick={() => { setShowCritical(false); navigate('/app/evacuation') }}
                  >
                    Evacuation Plan
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── Presence Bar ── */}
        <div className="hidden lg:block">
          <PresenceBar users={presenceUsers} />
        </div>

        {/* ── Command Palette Trigger ── */}
        <button
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-surface-border text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors text-[11px]"
          onClick={onCommandPalette}
          aria-label="Open command palette (Ctrl+K)"
          title="Command Palette (Ctrl+K)"
        >
          <Command className="w-3 h-3" />
          <span className="hidden lg:inline">Command</span>
          <kbd className="px-1 py-0.5 text-[9px] font-mono bg-surface border border-surface-border rounded">⌘K</kbd>
        </button>

        {/* ── Notifications ── */}
        <div ref={notifRef} className="relative">
          <NotificationBell
            onClick={() => setShowNotifications(s => !s)}
            open={showNotifications}
          />
          <NotificationCenter
            open={showNotifications}
            onClose={() => setShowNotifications(false)}
          />
        </div>

        {/* ── User badge / menu ── */}
        <div ref={userRef} className="relative">
          <button
            className="flex items-center gap-2.5 cursor-pointer rounded-lg p-1 hover:bg-surface-hover transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60"
            onClick={() => setShowUserMenu(s => !s)}
            aria-haspopup="menu"
            aria-expanded={showUserMenu}
            aria-label="User menu"
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-brand-orange flex items-center justify-center font-bold text-sm text-white flex-shrink-0">
                {user?.displayName ? user.displayName.substring(0, 2).toUpperCase() : 'IC'}
              </div>
            )}
            <div className="hidden lg:block text-left">
              <p className="text-xs font-semibold text-text-primary leading-tight truncate max-w-[100px]">
                {user?.displayName || 'Incident Cmd.'}
              </p>
              <p className="text-[10px] text-text-muted leading-tight uppercase tracking-wider">
                {roleLabel}
              </p>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-text-muted hidden lg:block transition-transform duration-200 ${showUserMenu ? 'rotate-180' : ''}`} />
          </button>
          <AnimatePresence>
            {showUserMenu && (
              <motion.div
                variants={dropdownVariants}
                initial="hidden"
                animate="show"
                exit="exit"
                className="absolute right-0 top-full mt-2 w-48 panel-card shadow-panel z-50 py-1 origin-top-right"
                role="menu"
                aria-label="User menu"
              >
                <div className="px-3 py-2 border-b border-surface-border mb-1">
                  <p className="text-xs font-semibold text-text-primary truncate">{user?.displayName || 'Incident Commander'}</p>
                  <p className="text-[10px] text-text-muted truncate">{user?.email || 'ic@resqnet.in'}</p>
                </div>
                {[
                  { label: 'Profile', icon: User, action: () => { setShowUserMenu(false); navigate('/app/profile') } },
                  { label: 'Settings', icon: Settings, action: () => { setShowUserMenu(false); navigate('/app/settings') } },
                ].map(item => (
                  <button
                    key={item.label}
                    role="menuitem"
                    className="flex items-center gap-2.5 w-full px-3 py-2 text-xs text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors"
                    onClick={() => { setShowUserMenu(false); item.action() }}
                  >
                    <item.icon className="w-3.5 h-3.5" />
                    {item.label}
                  </button>
                ))}
                <div className="border-t border-surface-border mt-1 pt-1">
                  <button
                    role="menuitem"
                    className="flex items-center gap-2.5 w-full px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 transition-colors"
                    onClick={() => { setShowUserMenu(false); handleLogout() }}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>
    </>
  )
})

export default TopBar
