import { useState, useCallback, memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Bell, X, Check, CheckCheck, Filter, Search,
  AlertTriangle, Info, CheckCircle, Zap, ChevronRight, Trash2
} from 'lucide-react'
import { dropdownVariants } from '../../lib/animations'

export type NotificationPriority = 'low' | 'medium' | 'high' | 'critical'

export interface AppNotification {
  id: string
  title: string
  message: string
  priority: NotificationPriority
  timestamp: Date
  read: boolean
  type: 'alert' | 'success' | 'info' | 'deployment'
  sector?: string
}

const DEMO_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'n1', title: 'Fire Spread — Sector Alpha', message: 'Wind-driven NE spread at 34 km/h. Primary threat within 20 min.',
    priority: 'critical', timestamp: new Date(Date.now() - 2 * 60000), read: false, type: 'alert', sector: 'Alpha',
  },
  {
    id: 'n2', title: 'Evacuation Route R-01 Cleared', message: 'Ground team confirms Route R-01 is clear for civilian movement.',
    priority: 'high', timestamp: new Date(Date.now() - 8 * 60000), read: false, type: 'success', sector: 'South',
  },
  {
    id: 'n3', title: 'Wind Speed Increasing', message: 'Weather station reports 40 km/h gusts. Fire behavior may intensify.',
    priority: 'high', timestamp: new Date(Date.now() - 15 * 60000), read: true, type: 'alert',
  },
  {
    id: 'n4', title: 'Fire Truck Unit-3 Deployed', message: 'FT-003 dispatched to Forest Grid D-7 sector.',
    priority: 'medium', timestamp: new Date(Date.now() - 22 * 60000), read: true, type: 'deployment',
  },
  {
    id: 'n5', title: 'AI Prediction Updated', message: 'New 60-minute fire spread model available. Confidence: 84%.',
    priority: 'medium', timestamp: new Date(Date.now() - 35 * 60000), read: true, type: 'info',
  },
  {
    id: 'n6', title: 'Medic Unit Available', message: 'Medic-2 has returned to base and is available for redeployment.',
    priority: 'low', timestamp: new Date(Date.now() - 55 * 60000), read: true, type: 'info',
  },
]

const PRIORITY_CONFIG: Record<NotificationPriority, {
  label: string
  color: string
  bg: string
  border: string
  icon: React.ReactNode
}> = {
  critical: { label: 'Critical', color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/30', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
  high:     { label: 'High',     color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/30', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
  medium:   { label: 'Medium',   color: 'text-brand-orange', bg: 'bg-brand-orange/10', border: 'border-brand-orange/30', icon: <Info className="w-3.5 h-3.5" /> },
  low:      { label: 'Low',      color: 'text-text-muted', bg: 'bg-surface', border: 'border-surface-border', icon: <Info className="w-3.5 h-3.5" /> },
}

function formatTime(d: Date) {
  const diff = Math.floor((Date.now() - d.getTime()) / 1000)
  if (diff < 60) return `${diff}s ago`
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const FILTERS = ['All', 'Unread', 'Critical', 'High', 'Medium', 'Low'] as const
type FilterType = typeof FILTERS[number]

interface NotificationCenterProps {
  open: boolean
  onClose: () => void
  anchorRef?: React.RefObject<HTMLElement>
}

export function NotificationCenter({ open, onClose }: NotificationCenterProps) {
  const [notifications, setNotifications] = useState<AppNotification[]>(DEMO_NOTIFICATIONS)
  const [filter, setFilter] = useState<FilterType>('All')
  const [search, setSearch] = useState('')

  const unreadCount = notifications.filter(n => !n.read).length

  const markRead = useCallback((id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
  }, [])

  const markAllRead = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
  }, [])

  const dismiss = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id))
  }, [])

  const filtered = notifications
    .filter(n => {
      if (filter === 'Unread') return !n.read
      if (filter === 'Critical') return n.priority === 'critical'
      if (filter === 'High') return n.priority === 'high'
      if (filter === 'Medium') return n.priority === 'medium'
      if (filter === 'Low') return n.priority === 'low'
      return true
    })
    .filter(n => !search || n.title.toLowerCase().includes(search.toLowerCase()) || n.message.toLowerCase().includes(search.toLowerCase()))

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          variants={dropdownVariants}
          initial="hidden"
          animate="show"
          exit="exit"
          className="absolute right-0 top-full mt-2 w-96 bg-surface-card border border-surface-border rounded-2xl shadow-[0_16px_48px_rgba(0,0,0,0.7)] z-50 overflow-hidden origin-top-right"
          role="dialog"
          aria-modal="true"
          aria-label="Notification Center"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-surface-border">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-text-muted" />
              <span className="text-sm font-semibold text-text-primary">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-brand-orange/20 text-brand-orange">
                  {unreadCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  className="text-[10px] text-brand-orange hover:underline flex items-center gap-1"
                  onClick={markAllRead}
                  aria-label="Mark all as read"
                >
                  <CheckCheck className="w-3 h-3" />
                  All read
                </button>
              )}
              <button
                className="p-1 rounded hover:bg-surface-hover text-text-muted hover:text-text-primary transition-colors"
                onClick={onClose}
                aria-label="Close notifications"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="px-3 py-2 border-b border-surface-border">
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-surface border border-surface-border">
              <Search className="w-3 h-3 text-text-muted flex-shrink-0" />
              <input
                type="text"
                className="flex-1 bg-transparent text-xs text-text-primary placeholder-text-muted outline-none"
                placeholder="Search notifications..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                aria-label="Search notifications"
              />
            </div>
          </div>

          {/* Priority filters */}
          <div className="flex items-center gap-1 px-3 py-2 border-b border-surface-border overflow-x-auto hide-scrollbar">
            {FILTERS.map(f => (
              <button
                key={f}
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap transition-colors ${
                  f === filter
                    ? 'bg-brand-orange/20 text-brand-orange'
                    : 'text-text-muted hover:text-text-primary hover:bg-surface-hover'
                }`}
                onClick={() => setFilter(f)}
                aria-pressed={f === filter}
              >
                {f}
              </button>
            ))}
          </div>

          {/* Notification list */}
          <div className="overflow-y-auto max-h-[360px] py-1" role="list">
            <AnimatePresence initial={false}>
              {filtered.length === 0 ? (
                <div className="py-10 flex flex-col items-center gap-2 text-text-muted">
                  <Bell className="w-6 h-6 opacity-30" />
                  <p className="text-xs">No notifications</p>
                </div>
              ) : (
                filtered.map(n => {
                  const cfg = PRIORITY_CONFIG[n.priority]
                  return (
                    <motion.div
                      key={n.id}
                      layout
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10, height: 0 }}
                      className={`group relative flex gap-3 px-3 py-3 border-b border-surface-border last:border-0 ${
                        !n.read ? 'bg-surface/50' : ''
                      } hover:bg-surface-hover transition-colors`}
                      role="listitem"
                      onClick={() => markRead(n.id)}
                    >
                      {/* Priority indicator */}
                      <div className={`flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center ${cfg.bg} ${cfg.color}`}>
                        {cfg.icon}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className={`text-xs font-semibold leading-tight ${n.read ? 'text-text-secondary' : 'text-text-primary'}`}>
                            {n.title}
                          </p>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            {!n.read && (
                              <div className="w-1.5 h-1.5 rounded-full bg-brand-orange" aria-label="Unread" />
                            )}
                            <button
                              className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-surface-hover text-text-muted hover:text-red-400 transition-all"
                              onClick={e => { e.stopPropagation(); dismiss(n.id) }}
                              aria-label={`Dismiss: ${n.title}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-text-muted mt-0.5 leading-relaxed line-clamp-2">
                          {n.message}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`text-[9px] font-bold uppercase tracking-wide ${cfg.color}`}>
                            {cfg.label}
                          </span>
                          {n.sector && (
                            <span className="text-[9px] text-text-disabled">· Sector {n.sector}</span>
                          )}
                          <span className="text-[9px] text-text-disabled ml-auto">{formatTime(n.timestamp)}</span>
                        </div>
                      </div>
                    </motion.div>
                  )
                })
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* ─── Notification Bell Button ───────────────────────────────────── */
interface NotificationBellProps {
  onClick: () => void
  open: boolean
}

export function NotificationBell({ onClick, open }: NotificationBellProps) {
  const [notifications] = useState<AppNotification[]>(DEMO_NOTIFICATIONS)
  const unreadCount = notifications.filter(n => !n.read).length

  return (
    <motion.button
      className="relative p-2 rounded-lg hover:bg-surface-hover transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60"
      onClick={onClick}
      whileTap={{ scale: 0.95 }}
      aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
      aria-haspopup="dialog"
      aria-expanded={open}
    >
      <Bell className="w-4 h-4 text-text-secondary" aria-hidden="true" />
      <AnimatePresence>
        {unreadCount > 0 && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-0.5 rounded-full bg-brand-orange border border-bg-secondary flex items-center justify-center"
          >
            <span className="text-[9px] font-bold text-white">{unreadCount > 9 ? '9+' : unreadCount}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  )
}
