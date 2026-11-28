import { useState, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Flame, AlertTriangle, Wind, Droplets, Users,
  TrendingUp, Activity, MapPin, Clock, Zap, X,
  ExternalLink, RefreshCw
} from 'lucide-react'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts'
import ProgressBar from '../components/ui/ProgressBar'
import AnimatedCounter from '../components/ui/AnimatedCounter'
import { useToast } from '../components/ui/Toast'
import { useAsync } from '../hooks/useAsync'
import Skeleton from '../components/ui/Skeleton'
import EmptyState from '../components/ui/EmptyState'
import { pageVariants, staggerContainer, slideUpVariants, modalVariants } from '../lib/animations'
import {
  WeatherWidget, AIConfidenceWidget, SafeZonesWidget, RecentAlertsWidget
} from '../components/dashboard/DashboardWidgets'
import {
  fetchEnvironment, runSimulation,
  type EnvironmentResponse, type SimulationRun
} from '../lib/api'

// ── Fallback static chart data (used when backend is unavailable) ─────────
const FALLBACK_FIRE_DATA = [
  { time: '10:00', incidents: 2, risk: 45 },
  { time: '11:00', incidents: 3, risk: 52 },
  { time: '12:00', incidents: 5, risk: 63 },
  { time: '13:00', incidents: 6, risk: 71 },
  { time: '14:00', incidents: 7, risk: 79 },
  { time: '15:00', incidents: 7, risk: 83 },
  { time: '16:00', incidents: 7, risk: 87 },
]

const FALLBACK_ENV: Partial<EnvironmentResponse> = {
  weather: {
    windSpeedKph: 34,
    windDirectionDeg: 45,
    humidityPercent: 12,
    temperatureC: 38,
    conditionText: 'High Fire Risk',
  },
}

interface Incident {
  id: string; location: string; time: string
  severity: string; status: string; coords: string; details: string
}

const incidents: Incident[] = [
  {
    id: 'INC-001', location: 'Forest Grid D-7, Sector Alpha', time: '14:22',
    severity: 'critical', status: 'Active',
    coords: '30.3165°N 78.0322°E',
    details: 'Wind-driven fire originating near Forest Grid D-7. Spread NE at 34 km/h. Aerial suppression recommended.',
  },
  {
    id: 'INC-002', location: 'North Village Outskirts', time: '14:45',
    severity: 'high', status: 'Contained',
    coords: '30.2890°N 77.9811°E',
    details: 'Vegetation fire at perimeter of North Village. Ground teams have contained spread. Monitoring ongoing.',
  },
  {
    id: 'INC-003', location: 'Ridge Line B-3', time: '15:10',
    severity: 'medium', status: 'Monitoring',
    coords: '30.3421°N 78.0654°E',
    details: 'Hotspot detected along Ridge B-3. Low immediate threat. Remote sensor monitoring active.',
  },
  {
    id: 'INC-004', location: 'Forest Outpost FP-2', time: '15:32',
    severity: 'low', status: 'Pending',
    coords: '30.3012°N 78.1023°E',
    details: 'Thermal anomaly near Forest Outpost FP-2. Ground verification pending. Satellite revisit in 15 min.',
  },
]

const severityMap: Record<string, string> = {
  critical: 'badge-critical',
  high:     'badge-warning',
  medium:   'badge-orange',
  low:      'badge-muted',
}

const TooltipContent = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-surface-card border border-surface-border rounded px-2 py-1.5 text-[10px]">
      <p className="text-text-muted mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color }} className="font-semibold">
          {p.name}: {p.value}
        </p>
      ))}
    </div>
  )
}

/* ── Incident detail modal ── */
function IncidentModal({ incident, onClose, onNavigate }: {
  incident: Incident
  onClose: () => void
  onNavigate: () => void
}) {
  const handleBackdropClick = () => onClose()
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose()
  }

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [onClose])

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
      aria-label={`Incident ${incident.id} details`}
      tabIndex={-1}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
      <motion.div
        variants={modalVariants}
        initial="hidden"
        animate="show"
        exit="exit"
        className="relative panel-card w-full max-w-sm shadow-panel"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-mono text-text-muted">{incident.id}</span>
              <span className={severityMap[incident.severity]}>{incident.severity}</span>
              <span className="badge-success">{incident.status}</span>
            </div>
            <p className="text-sm font-semibold text-text-primary">{incident.location}</p>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-surface-hover text-text-muted hover:text-text-primary transition-colors" aria-label="Close modal">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-3 text-[11px]">
          <div className="flex items-center gap-2 text-text-muted">
            <MapPin className="w-3 h-3" /><span>{incident.coords}</span>
          </div>
          <div className="flex items-center gap-2 text-text-muted">
            <Clock className="w-3 h-3" /><span>Reported at {incident.time} IST</span>
          </div>
          <p className="text-text-secondary leading-relaxed">{incident.details}</p>
        </div>
        <div className="flex gap-2 mt-4">
          <button
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-brand-orange hover:bg-brand-orange-light text-white text-xs font-bold uppercase tracking-wider transition-colors"
            onClick={onNavigate}
          >
            <ExternalLink className="w-3 h-3" />
            View on Map
          </button>
          <button
            className="flex-1 py-2.5 rounded-lg border border-surface-border text-text-secondary text-xs hover:bg-surface-hover transition-colors"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

/* ── Build stats array from live env + sim data ── */
function buildStats(env: EnvironmentResponse | null, sim: SimulationRun | null) {
  const w = env?.weather ?? FALLBACK_ENV.weather!
  const riskScore = sim
    ? Math.round((sim.summary.confidence * 100 + sim.summary.totalBurning / 2))
    : 87
  const safeRisk = Math.min(99, Math.max(0, riskScore))

  return [
    { label: 'Active Incidents', value: incidents.length, unit: '',        icon: Flame,         color: '#e8622a', bg: '#e8622a22', link: '/app/live-map'   },
    { label: 'Risk Score',       value: safeRisk,          unit: '%',       icon: AlertTriangle, color: '#ef4444', bg: '#ef444422', link: '/app/live-map'   },
    { label: 'Wind Speed',       value: Math.round(w.windSpeedKph),   unit: 'km/h', icon: Wind, color: '#f59e0b', bg: '#f59e0b22', link: null              },
    { label: 'Humidity',         value: Math.round(w.humidityPercent), unit: '%',  icon: Droplets, color: '#3b82f6', bg: '#3b82f622', link: null            },
    { label: 'Evacuees',         value: 2840, unit: '',       icon: Users, color: '#22c55e', bg: '#22c55e22', link: '/app/evacuation' },
    { label: 'Resources',        value: 19,   unit: ' active', icon: Zap,  color: '#8b5cf6', bg: '#8b5cf622', link: '/app/evacuation' },
  ]
}

/* ── Build chart data from simulation history ── */
function buildChartData(sim: SimulationRun | null) {
  if (!sim || sim.history.length === 0) return FALLBACK_FIRE_DATA

  const now = new Date()
  return sim.history.slice(-7).map((step, i) => {
    const t = new Date(now.getTime() - (sim.history.length - 1 - i) * 60_000 * 10)
    const hh = t.getHours().toString().padStart(2, '0')
    const mm = t.getMinutes().toString().padStart(2, '0')
    const burning = step.grid.flat().filter((c: number) => c === 2).length
    const burned  = step.grid.flat().filter((c: number) => c === 3).length
    return {
      time: `${hh}:${mm}`,
      incidents: Math.round(burning / 8) + 2,
      risk: Math.min(99, Math.round(sim.summary.confidence * 100 * (i + 1) / sim.history.length + 10)),
    }
  })
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const { info, error: toastError } = useToast()

  const [envData, setEnvData]     = useState<EnvironmentResponse | null>(null)
  const [simData, setSimData]     = useState<SimulationRun | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null)
  const [loading, setLoading] = useState(true)

  // Load environment + kick off a background simulation run
  const loadData = useCallback(async () => {
    try {
      const [env] = await Promise.all([
        fetchEnvironment().catch(() => null),
        // Kick off a simulation in the background to populate the cache
        runSimulation({ steps: 10 }).catch(() => null).then(sim => {
          if (sim) setSimData(sim as SimulationRun)
        }),
      ])
      if (env) setEnvData(env)
    } catch {
      // Silent — widgets fall back to static data
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleRefresh = useCallback(async () => {
    setRefreshing(true)
    setLoading(true)
    await loadData()
    setRefreshing(false)
    info('Dashboard refreshed', 'Data updated as of now')
  }, [loadData, info])

  const handleIncidentClick = useCallback((inc: Incident) => {
    setSelectedIncident(inc)
  }, [])

  const handleNavigateToMap = useCallback(() => {
    setSelectedIncident(null)
    navigate('/app/live-map')
  }, [navigate])

  const stats     = buildStats(envData, simData)
  const chartData = buildChartData(simData)

  return (
    <>
      <motion.div
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        className="h-full overflow-y-auto p-5 space-y-5"
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display font-bold text-lg text-text-primary tracking-tight uppercase">
              Command Dashboard
            </h1>
            <p className="text-[11px] text-text-muted mt-0.5 flex items-center gap-1.5">
              <MapPin className="w-3 h-3" aria-hidden="true" /> Uttarakhand Sector
              <span className="mx-1 text-surface-border" aria-hidden="true">|</span>
              <Clock className="w-3 h-3" aria-hidden="true" /> Real-time overview
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-surface-border text-[11px] text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors disabled:opacity-50"
              onClick={handleRefresh}
              disabled={refreshing}
              aria-label="Refresh dashboard data"
            >
              <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
            <div className="flex items-center gap-1.5">
              <motion.div
                className="w-2 h-2 rounded-full bg-green-500"
                animate={{ opacity: [1, 0.4, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
                aria-hidden="true"
              />
              <span className="text-[11px] text-green-400 font-semibold uppercase tracking-wider">All systems live</span>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3"
          role="list"
          aria-label="Key metrics"
        >
          {loading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="panel-card flex flex-col gap-2 h-[100px]">
                <div className="flex justify-between"><Skeleton width={28} height={28} rounded="md" /><Skeleton width={12} height={12} rounded="full" /></div>
                <div className="mt-2"><Skeleton width={60} height={24} className="mb-1" /><Skeleton width={100} height={12} /></div>
              </div>
            ))
          ) : (
            stats.map((stat, i) => (
              <motion.div
                key={stat.label}
                role="listitem"
                className={`panel-card flex flex-col gap-2 ${stat.link ? 'cursor-pointer hover:border-surface-border2 transition-colors' : ''}`}
                variants={slideUpVariants}
                onClick={() => stat.link && navigate(stat.link)}
                whileHover={stat.link ? { y: -1 } : {}}
                whileTap={stat.link ? { scale: 0.98 } : {}}
                tabIndex={stat.link ? 0 : undefined}
                onKeyDown={e => e.key === 'Enter' && stat.link && navigate(stat.link)}
                aria-label={`${stat.label}: ${stat.value}${stat.unit}${stat.link ? ', click to view' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: stat.bg }}>
                    <stat.icon className="w-3.5 h-3.5" style={{ color: stat.color }} aria-hidden="true" />
                  </div>
                  <TrendingUp className="w-3 h-3 text-text-muted" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-display font-bold text-xl leading-none" style={{ color: stat.color }}>
                    <AnimatedCounter target={stat.value} suffix={stat.unit} />
                  </p>
                  <p className="text-[10px] text-text-muted mt-1 leading-tight">{stat.label}</p>
                </div>
              </motion.div>
            ))
          )}
        </motion.div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <motion.div className="panel-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <div className="flex items-center justify-between mb-4">
              <span className="section-label">Risk Score Trend</span>
              <span className="text-[10px] text-text-muted">Today</span>
            </div>
            <div className="h-48 sm:h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#ef4444" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
                <XAxis dataKey="time" tick={{ fill: '#6b7280', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#6b7280', fontSize: 10 }} axisLine={false} tickLine={false} domain={[0, 100]} />
                <Tooltip content={<TooltipContent />} />
                <Area type="monotone" dataKey="risk" name="Risk" stroke="#ef4444" fill="url(#riskGrad)" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
            </div>
          </motion.div>

          <motion.div className="panel-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
            <div className="flex items-center justify-between mb-4">
              <span className="section-label">Active Incidents by Hour</span>
              <Activity className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
            </div>
            <div className="h-48 sm:h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
                <XAxis dataKey="time" tick={{ fill: '#6b7280', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#6b7280', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip content={<TooltipContent />} />
                <Bar dataKey="incidents" name="Incidents" fill="#e8622a" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            </div>
          </motion.div>
        </div>

        {/* Enterprise Widgets Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <WeatherWidget envData={envData} />
          <AIConfidenceWidget simData={simData} />
          <SafeZonesWidget />
          <RecentAlertsWidget />
        </div>

        {/* Bottom Row */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 pb-2">
          {/* Recent Incidents */}
          <motion.div className="panel-card xl:col-span-2" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
            <div className="flex items-center justify-between mb-4">
              <span className="section-label">Recent Incidents</span>
              <button
                className="text-[10px] text-brand-orange hover:underline flex items-center gap-1 focus:outline-none focus-visible:underline"
                onClick={() => navigate('/app/live-map')}
                aria-label="View all incidents on live map"
              >
                View all on map →
              </button>
            </div>
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              animate="show"
              className="space-y-2"
              role="list"
              aria-label="Recent incidents"
            >
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex gap-3 p-2.5 rounded-lg border border-surface-border bg-surface">
                    <Skeleton width={6} height={32} rounded="full" />
                    <div className="flex-1 space-y-2"><Skeleton width="40%" height={12} /><Skeleton width="70%" height={12} /></div>
                    <div className="space-y-2 text-right items-end flex flex-col"><Skeleton width={30} height={10} /><Skeleton width={40} height={10} /></div>
                  </div>
                ))
              ) : incidents.length === 0 ? (
                <EmptyState icon={<AlertTriangle className="w-8 h-8" />} title="No Active Incidents" description="There are no active incidents at this time." className="py-12" />
              ) : (
                incidents.map((inc, i) => (
                  <motion.button
                    key={inc.id}
                    role="listitem"
                    variants={slideUpVariants}
                    className="flex items-center gap-3 p-2.5 rounded-lg bg-surface border border-surface-border hover:border-brand-orange/40 hover:bg-surface-hover transition-colors cursor-pointer w-full text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60"
                    onClick={() => handleIncidentClick(inc)}
                    whileHover={{ x: 2 }}
                    whileTap={{ scale: 0.99 }}
                    aria-label={`Incident ${inc.id}: ${inc.location}, severity ${inc.severity}, status ${inc.status}`}
                  >
                    <div className="w-1.5 h-8 rounded-full bg-brand-orange flex-shrink-0" aria-hidden="true" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-text-muted">{inc.id}</span>
                        <span className={severityMap[inc.severity]}>{inc.severity}</span>
                      </div>
                      <p className="text-xs text-text-primary mt-0.5 truncate">{inc.location}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-[10px] text-text-muted">{inc.time} IST</p>
                      <p className="text-[10px] text-text-secondary mt-0.5">{inc.status}</p>
                    </div>
                  </motion.button>
                ))
              )}
            </motion.div>
          </motion.div>

          {/* Resource Status */}
          <motion.div className="panel-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
            <div className="flex items-center justify-between mb-4">
              <span className="section-label">Resource Status</span>
              <button
                className="badge-orange cursor-pointer hover:bg-brand-orange/30 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60"
                onClick={() => navigate('/app/evacuation')}
                aria-label="View resource deployment details"
              >
                19 Active
              </button>
            </div>
            <div className="space-y-3">
              {[
                { label: 'Fire Trucks',   value: 8,  max: 12, color: '#e8622a' },
                { label: 'Firefighters',  value: 64, max: 80, color: '#f97316' },
                { label: 'PlaneTakeoffs', value: 2,  max: 3,  color: '#22c55e' },
                { label: 'Water Tankers', value: 5,  max: 8,  color: '#3b82f6' },
                { label: 'Medic Units',   value: 3,  max: 5,  color: '#8b5cf6' },
              ].map((r, i) => (
                <ProgressBar key={r.label} {...r} delay={0.6 + i * 0.08} />
              ))}
            </div>
          </motion.div>
        </div>
      </motion.div>

      {/* Incident detail modal */}
      <AnimatePresence>
        {selectedIncident && (
          <IncidentModal
            incident={selectedIncident}
            onClose={() => setSelectedIncident(null)}
            onNavigate={handleNavigateToMap}
          />
        )}
      </AnimatePresence>
    </>
  )
}
