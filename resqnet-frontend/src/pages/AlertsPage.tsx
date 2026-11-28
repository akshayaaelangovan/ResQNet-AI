import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, AlertTriangle, Wind, Flame, CheckCircle, X, MapPin, Clock } from 'lucide-react'
import { useToast } from '../components/ui/Toast'
import { useWebSocket } from '../lib/ws'

interface Alert {
  id: number; type: string; title: string
  desc: string; location: string; time: string; read: boolean
}

const INITIAL_ALERTS: Alert[] = [
  { id: 1, type: 'critical', title: 'Fire Spread Alert',
    desc: 'Fire spread detected in Sector Alpha. Wind-driven NE trajectory. Evacuate immediately.',
    location: 'Forest Grid D-7', time: '16:04', read: false },
  { id: 2, type: 'warning', title: 'Wind Speed Surge',
    desc: 'Wind speed increasing to 38 km/h. Fire spread risk significantly elevated.',
    location: 'Uttarakhand Sector', time: '15:52', read: false },
  { id: 3, type: 'warning', title: 'Evacuation Route Blocked',
    desc: 'Route R-03 to Forest Outpost is blocked due to fallen trees. Alternate via R-04.',
    location: 'North Ridge', time: '15:41', read: false },
  { id: 4, type: 'success', title: 'Route R-02 Cleared',
    desc: 'North Village evacuation route R-02 is fully cleared. All 1,200 residents evacuated safely.',
    location: 'North Village', time: '15:38', read: true },
  { id: 5, type: 'critical', title: 'New Fire Detected',
    desc: 'Thermal satellite data indicates new fire hotspot at coordinates 30.32°N 78.04°E.',
    location: 'Ridge Line B-3', time: '15:10', read: true },
]

const typeConfig: Record<string, { border: string; bg: string; iconColor: string; icon: typeof Flame }> = {
  critical: { border: 'border-red-500/30',   bg: 'bg-red-500/5',   iconColor: '#ef4444', icon: Flame        },
  warning:  { border: 'border-amber-500/30', bg: 'bg-amber-500/5', iconColor: '#f59e0b', icon: Wind         },
  success:  { border: 'border-green-500/30', bg: 'bg-green-500/5', iconColor: '#22c55e', icon: CheckCircle  },
}

export default function AlertsPage() {
  const navigate = useNavigate()
  const { info, success } = useToast()

  const [alertList, setAlertList] = useState<Alert[]>(INITIAL_ALERTS)
  const [filter,    setFilter]    = useState<'all' | 'unread' | 'critical'>('all')

  // Live WebSocket alerts — push new SOS reports and donations into the feed
  useWebSocket({
    onWelfareCheckCreated: (report) => {
      const newAlert: Alert = {
        id: Date.now(),
        type: 'critical',
        title: `SOS: ${report.reporterName}`,
        desc: report.subjectDescription ?? report.situationDetails ?? 'Emergency report received.',
        location: report.location.raw ?? 'Unknown location',
        time: new Date(report.reportedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        read: false,
      }
      setAlertList(prev => [newAlert, ...prev])
    },
    onDonationCreated: (data) => {
      const newAlert: Alert = {
        id: Date.now(),
        type: 'success',
        title: `Donation Received — ₹${data.donation.amount.toLocaleString('en-IN')}`,
        desc: 'Relief fund updated in real-time.',
        location: 'ResQRelief Fund',
        time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        read: false,
      }
      setAlertList(prev => [newAlert, ...prev])
    },
  })

  const unreadCount = alertList.filter(a => !a.read).length

  const markRead = useCallback((id: number) => {
    setAlertList(prev => prev.map(a => a.id === id ? { ...a, read: true } : a))
  }, [])

  const dismiss = useCallback((id: number) => {
    setAlertList(prev => prev.filter(a => a.id !== id))
    info('Alert dismissed')
  }, [info])

  const markAllRead = useCallback(() => {
    setAlertList(prev => prev.map(a => ({ ...a, read: true })))
    success('All alerts marked as read')
  }, [success])

  const handleAlertAction = useCallback((alert: Alert) => {
    markRead(alert.id)
    if (alert.type === 'critical') navigate('/app/live-map')
    else if (alert.title.includes('Evacuation') || alert.title.includes('Route')) navigate('/app/evacuation')
    else info('Alert opened', alert.title)
  }, [markRead, navigate, info])

  const filteredAlerts = alertList.filter(a => {
    if (filter === 'unread')   return !a.read
    if (filter === 'critical') return a.type === 'critical'
    return true
  })

  return (
    <motion.div
      className="h-full overflow-y-auto p-5"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <Bell className="w-5 h-5 text-brand-orange" aria-hidden="true" />
          <h1 className="font-display font-bold text-sm tracking-[0.1em] uppercase text-text-primary">
            Alert Center
          </h1>
          {unreadCount > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="badge-critical"
              aria-live="polite"
            >
              {unreadCount} unread
            </motion.span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            className="text-[11px] text-text-muted hover:text-brand-orange transition-colors focus:outline-none focus-visible:underline"
            onClick={markAllRead}
            aria-label="Mark all alerts as read"
          >
            Mark all read
          </button>
        )}
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-2 -mx-5 px-5 lg:mx-0 lg:px-0 lg:pb-0 hide-scrollbar" role="tablist" aria-label="Filter alerts">
        {(['all', 'unread', 'critical'] as const).map(f => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold uppercase tracking-wider transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60 ${
              filter === f
                ? 'bg-brand-orange/20 text-brand-orange border border-brand-orange/30'
                : 'text-text-muted border border-surface-border hover:text-text-primary hover:bg-surface-hover'
            }`}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="max-w-2xl space-y-3" role="list" aria-label="Alerts">
        <AnimatePresence mode="popLayout">
          {filteredAlerts.map((alert) => {
            const cfg = typeConfig[alert.type] ?? typeConfig.warning
            const IconComp = cfg.icon
            return (
              <motion.article
                key={alert.id}
                layout
                role="listitem"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: alert.read ? 0.65 : 1, y: 0 }}
                exit={{ opacity: 0, x: -20, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.3 }}
                className={`p-4 rounded-xl border ${cfg.border} ${cfg.bg} relative cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60`}
                onClick={() => handleAlertAction(alert)}
                tabIndex={0}
                onKeyDown={e => e.key === 'Enter' && handleAlertAction(alert)}
                aria-label={`${alert.type} alert: ${alert.title}. ${alert.read ? 'Read' : 'Unread'}`}
              >
                {/* Unread dot */}
                {!alert.read && (
                  <div className="absolute top-4 right-10 w-2 h-2 rounded-full bg-brand-orange" aria-hidden="true" />
                )}

                {/* Dismiss */}
                <button
                  className="absolute top-3 right-3 p-1 rounded hover:bg-surface-hover text-text-muted hover:text-text-primary transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60"
                  onClick={e => { e.stopPropagation(); dismiss(alert.id) }}
                  aria-label={`Dismiss: ${alert.title}`}
                >
                  <X className="w-3 h-3" />
                </button>

                <div className="flex items-start gap-3">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: `${cfg.iconColor}22` }}
                    aria-hidden="true"
                  >
                    <IconComp className="w-4 h-4" style={{ color: cfg.iconColor }} />
                  </div>
                  <div className="flex-1 min-w-0 pr-6">
                    <p className="text-sm font-semibold text-text-primary">{alert.title}</p>
                    <p className="text-[11px] text-text-secondary mt-1 leading-relaxed">{alert.desc}</p>
                    <div className="flex flex-wrap items-center gap-3 mt-2">
                      <div className="flex items-center gap-1">
                        <MapPin className="w-2.5 h-2.5 text-text-muted" aria-hidden="true" />
                        <span className="text-[10px] text-text-muted">{alert.location}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5 text-text-muted" aria-hidden="true" />
                        <span className="text-[10px] text-text-muted">{alert.time} IST</span>
                      </div>
                    </div>
                    {/* Action hint */}
                    {!alert.read && (
                      <p className="text-[9px] text-text-muted mt-1.5 italic">
                        {alert.type === 'critical' ? 'Click to view on Live Map →' : 'Click to mark as read →'}
                      </p>
                    )}
                  </div>
                </div>
              </motion.article>
            )
          })}
        </AnimatePresence>

        {filteredAlerts.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-16 text-text-muted"
            role="status"
          >
            <Bell className="w-10 h-10 mx-auto mb-3 opacity-30" aria-hidden="true" />
            <p className="text-sm">
              {filter === 'all' ? 'No alerts at this time' : `No ${filter} alerts`}
            </p>
            {filter !== 'all' && (
              <button className="text-[11px] text-brand-orange mt-2 hover:underline" onClick={() => setFilter('all')}>
                Show all alerts
              </button>
            )}
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}
