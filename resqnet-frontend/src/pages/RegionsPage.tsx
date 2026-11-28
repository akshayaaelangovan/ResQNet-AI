import { useState, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Globe, MapPin, TrendingUp, TrendingDown, Minus, AlertTriangle,
  Wind, Droplets, Thermometer, Eye, Activity, Flame, Users,
  ChevronRight, X, Clock, Zap, Shield, Radio
} from 'lucide-react'
import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts'
import AnimatedCounter from '../components/ui/AnimatedCounter'
import { useToast } from '../components/ui/Toast'
import { useAsync } from '../hooks/useAsync'
import Skeleton from '../components/ui/Skeleton'
import EmptyState from '../components/ui/EmptyState'
import { fetchEnvironment, type EnvironmentResponse } from '../lib/api'

/* ── Types ── */
interface RegionIncident {
  id: string; title: string; severity: 'critical' | 'high' | 'medium' | 'low'; time: string
}

interface Region {
  id: string
  name: string
  state: string
  incidents: number
  risk: number
  color: string
  trend: 'up' | 'down' | 'stable'
  weather: { wind: number; humidity: number; temp: number; visibility: number }
  resources: { trucks: number; personnel: number; aircraft: number }
  riskHistory: { t: string; v: number }[]
  radarData: { subject: string; val: number }[]
  recentIncidents: RegionIncident[]
  status: 'critical' | 'warning' | 'safe'
  evacuees: number
  area: string
  coverageZones: number
}

/* ── Data ── */
const regions: Region[] = [
  {
    id: 'uk', name: 'Uttarakhand', state: 'Uttarakhand, IN',
    incidents: 7, risk: 87, color: '#ef4444', trend: 'up',
    weather: { wind: 34, humidity: 12, temp: 38, visibility: 6 },
    resources: { trucks: 8, personnel: 64, aircraft: 2 },
    riskHistory: [
      { t: '10:00', v: 45 }, { t: '11:00', v: 52 }, { t: '12:00', v: 63 },
      { t: '13:00', v: 71 }, { t: '14:00', v: 79 }, { t: '15:00', v: 83 },
      { t: '16:00', v: 87 },
    ],
    radarData: [
      { subject: 'Fire Risk', val: 87 }, { subject: 'Wind', val: 68 },
      { subject: 'Humidity', val: 15 }, { subject: 'Vegetation', val: 80 },
      { subject: 'Response', val: 72 }, { subject: 'Evacuation', val: 58 },
    ],
    recentIncidents: [
      { id: 'INC-001', title: 'Fire Spread — Forest Grid D-7', severity: 'critical', time: '14:22' },
      { id: 'INC-002', title: 'North Village Outskirts', severity: 'high', time: '14:45' },
      { id: 'INC-003', title: 'Ridge Line B-3 Hotspot', severity: 'medium', time: '15:10' },
    ],
    status: 'critical', evacuees: 2840, area: '53,483 km²', coverageZones: 13,
  },
  {
    id: 'hp', name: 'Himachal Pradesh', state: 'Himachal Pradesh, IN',
    incidents: 3, risk: 54, color: '#f59e0b', trend: 'up',
    weather: { wind: 22, humidity: 28, temp: 32, visibility: 12 },
    resources: { trucks: 5, personnel: 38, aircraft: 1 },
    riskHistory: [
      { t: '10:00', v: 30 }, { t: '11:00', v: 35 }, { t: '12:00', v: 42 },
      { t: '13:00', v: 46 }, { t: '14:00', v: 50 }, { t: '15:00', v: 52 },
      { t: '16:00', v: 54 },
    ],
    radarData: [
      { subject: 'Fire Risk', val: 54 }, { subject: 'Wind', val: 44 },
      { subject: 'Humidity', val: 35 }, { subject: 'Vegetation', val: 62 },
      { subject: 'Response', val: 60 }, { subject: 'Evacuation', val: 70 },
    ],
    recentIncidents: [
      { id: 'INC-011', title: 'Kullu Valley Smoke Plume', severity: 'medium', time: '13:55' },
      { id: 'INC-012', title: 'Manali Sector Hotspot', severity: 'high', time: '14:30' },
    ],
    status: 'warning', evacuees: 620, area: '55,673 km²', coverageZones: 8,
  },
  {
    id: 'uk-west', name: 'Uttarakhand West', state: 'Uttarakhand (W), IN',
    incidents: 1, risk: 28, color: '#22c55e', trend: 'stable',
    weather: { wind: 14, humidity: 45, temp: 29, visibility: 18 },
    resources: { trucks: 3, personnel: 20, aircraft: 0 },
    riskHistory: [
      { t: '10:00', v: 28 }, { t: '11:00', v: 30 }, { t: '12:00', v: 27 },
      { t: '13:00', v: 29 }, { t: '14:00', v: 28 }, { t: '15:00', v: 27 },
      { t: '16:00', v: 28 },
    ],
    radarData: [
      { subject: 'Fire Risk', val: 28 }, { subject: 'Wind', val: 28 },
      { subject: 'Humidity', val: 55 }, { subject: 'Vegetation', val: 40 },
      { subject: 'Response', val: 85 }, { subject: 'Evacuation', val: 90 },
    ],
    recentIncidents: [
      { id: 'INC-021', title: 'Chakrata Watch Zone', severity: 'low', time: '12:40' },
    ],
    status: 'safe', evacuees: 0, area: '28,200 km²', coverageZones: 6,
  },
  {
    id: 'jk', name: 'Jammu & Kashmir', state: 'J&K, IN',
    incidents: 2, risk: 41, color: '#f59e0b', trend: 'down',
    weather: { wind: 18, humidity: 32, temp: 31, visibility: 15 },
    resources: { trucks: 4, personnel: 30, aircraft: 1 },
    riskHistory: [
      { t: '10:00', v: 55 }, { t: '11:00', v: 50 }, { t: '12:00', v: 48 },
      { t: '13:00', v: 46 }, { t: '14:00', v: 43 }, { t: '15:00', v: 42 },
      { t: '16:00', v: 41 },
    ],
    radarData: [
      { subject: 'Fire Risk', val: 41 }, { subject: 'Wind', val: 36 },
      { subject: 'Humidity', val: 40 }, { subject: 'Vegetation', val: 50 },
      { subject: 'Response', val: 65 }, { subject: 'Evacuation', val: 72 },
    ],
    recentIncidents: [
      { id: 'INC-031', title: 'Pir Panjal Range Smoke', severity: 'medium', time: '11:20' },
      { id: 'INC-032', title: 'Tral Forest Monitoring', severity: 'low', time: '09:45' },
    ],
    status: 'warning', evacuees: 310, area: '42,241 km²', coverageZones: 9,
  },
  {
    id: 'sk', name: 'Sikkim', state: 'Sikkim, IN',
    incidents: 0, risk: 15, color: '#22c55e', trend: 'stable',
    weather: { wind: 8, humidity: 72, temp: 24, visibility: 22 },
    resources: { trucks: 2, personnel: 14, aircraft: 0 },
    riskHistory: [
      { t: '10:00', v: 16 }, { t: '11:00', v: 15 }, { t: '12:00', v: 14 },
      { t: '13:00', v: 15 }, { t: '14:00', v: 15 }, { t: '15:00', v: 16 },
      { t: '16:00', v: 15 },
    ],
    radarData: [
      { subject: 'Fire Risk', val: 15 }, { subject: 'Wind', val: 16 },
      { subject: 'Humidity', val: 80 }, { subject: 'Vegetation', val: 20 },
      { subject: 'Response', val: 90 }, { subject: 'Evacuation', val: 95 },
    ],
    recentIncidents: [],
    status: 'safe', evacuees: 0, area: '7,096 km²', coverageZones: 4,
  },
  {
    id: 'ar', name: 'Arunachal Pradesh', state: 'Arunachal, IN',
    incidents: 1, risk: 33, color: '#22c55e', trend: 'up',
    weather: { wind: 12, humidity: 55, temp: 27, visibility: 16 },
    resources: { trucks: 2, personnel: 18, aircraft: 0 },
    riskHistory: [
      { t: '10:00', v: 20 }, { t: '11:00', v: 22 }, { t: '12:00', v: 25 },
      { t: '13:00', v: 28 }, { t: '14:00', v: 30 }, { t: '15:00', v: 32 },
      { t: '16:00', v: 33 },
    ],
    radarData: [
      { subject: 'Fire Risk', val: 33 }, { subject: 'Wind', val: 24 },
      { subject: 'Humidity', val: 60 }, { subject: 'Vegetation', val: 45 },
      { subject: 'Response', val: 78 }, { subject: 'Evacuation', val: 80 },
    ],
    recentIncidents: [
      { id: 'INC-041', title: 'Dibang Valley Hotspot', severity: 'low', time: '10:50' },
    ],
    status: 'safe', evacuees: 0, area: '83,743 km²', coverageZones: 5,
  },
]

/* ── Sub-components ── */

const TrendIcon = ({ trend }: { trend: Region['trend'] }) => {
  if (trend === 'up')     return <TrendingUp   className="w-3.5 h-3.5 text-red-400"   />
  if (trend === 'down')   return <TrendingDown  className="w-3.5 h-3.5 text-green-400" />
  return                         <Minus          className="w-3.5 h-3.5 text-text-muted" />
}

const statusLabel: Record<Region['status'], string> = {
  critical: 'badge-critical', warning: 'badge-warning', safe: 'badge-success',
}

const severityBadge: Record<RegionIncident['severity'], string> = {
  critical: 'badge-critical', high: 'badge-warning', medium: 'badge-orange', low: 'badge-muted',
}

const TooltipContent = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-surface-card border border-surface-border rounded px-2 py-1 text-[10px]">
      <p className="text-text-muted mb-0.5">{label}</p>
      <p className="text-brand-orange font-semibold">Risk: {payload[0]?.value}%</p>
    </div>
  )
}

/* ── Region Detail Modal ── */
function RegionDetailModal({ region, onClose }: { region: Region; onClose: () => void }) {
  const navigate = useNavigate()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const handleBackdropClick = () => onClose()
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose()
  }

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
      aria-label={`${region.name} region details`}
      tabIndex={-1}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
      <motion.div
        className="relative panel-card w-full max-w-2xl shadow-panel max-h-[90vh] overflow-y-auto"
        initial={{ scale: 0.93, y: 16 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.93, y: 16 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <MapPin className="w-4 h-4 text-brand-orange" aria-hidden="true" />
              <h2 className="font-display font-bold text-lg text-text-primary">{region.name}</h2>
              <span className={statusLabel[region.status]}>{region.status}</span>
            </div>
            <p className="text-[11px] text-text-muted">{region.state} · {region.area} · {region.coverageZones} zones</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-surface-hover text-text-muted hover:text-text-primary transition-colors"
            aria-label="Close region details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Left col */}
          <div className="space-y-4">
            {/* Key metrics */}
            <div>
              <p className="section-label mb-3">Risk Snapshot</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Risk Score',  value: `${region.risk}%`,          color: region.color },
                  { label: 'Incidents',   value: region.incidents,            color: '#e8622a'    },
                  { label: 'Evacuees',    value: region.evacuees.toLocaleString(), color: '#8b5cf6' },
                  { label: 'Resources',   value: region.resources.trucks + region.resources.aircraft, color: '#22c55e' },
                ].map(m => (
                  <div key={m.label} className="p-3 rounded-lg bg-surface border border-surface-border">
                    <p className="font-display font-bold text-xl" style={{ color: m.color }}>{m.value}</p>
                    <p className="text-[10px] text-text-muted mt-0.5">{m.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Weather */}
            <div>
              <p className="section-label mb-3">Current Weather</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Wind Speed',   value: `${region.weather.wind} km/h`,   icon: Wind,        color: '#f59e0b' },
                  { label: 'Humidity',     value: `${region.weather.humidity}%`,    icon: Droplets,    color: '#3b82f6' },
                  { label: 'Temperature',  value: `${region.weather.temp}°C`,       icon: Thermometer, color: '#ef4444' },
                  { label: 'Visibility',   value: `${region.weather.visibility} km`, icon: Eye,        color: '#22c55e' },
                ].map(w => (
                  <div key={w.label} className="flex items-center gap-2 p-2.5 rounded-lg bg-surface border border-surface-border">
                    <w.icon className="w-4 h-4 flex-shrink-0" style={{ color: w.color }} aria-hidden="true" />
                    <div>
                      <p className="text-xs font-semibold text-text-primary">{w.value}</p>
                      <p className="text-[9px] text-text-muted">{w.label}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Resources */}
            <div>
              <p className="section-label mb-3">Deployed Resources</p>
              <div className="space-y-2">
                {[
                  { label: 'Fire Trucks',   value: region.resources.trucks,    color: '#e8622a', icon: Zap   },
                  { label: 'Personnel',     value: region.resources.personnel,  color: '#f97316', icon: Users },
                  { label: 'Aircraft',      value: region.resources.aircraft,   color: '#22c55e', icon: Radio },
                ].map(r => (
                  <div key={r.label} className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${r.color}22` }}>
                      <r.icon className="w-3.5 h-3.5" style={{ color: r.color }} aria-hidden="true" />
                    </div>
                    <span className="text-xs text-text-secondary flex-1">{r.label}</span>
                    <span className="font-bold text-sm" style={{ color: r.color }}>{r.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right col */}
          <div className="space-y-4">
            {/* Risk trend chart */}
            <div>
              <p className="section-label mb-3">Risk Trend (Today)</p>
              <ResponsiveContainer width="100%" height={120}>
                <LineChart data={region.riskHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
                  <XAxis dataKey="t" tick={{ fill: '#6b7280', fontSize: 9 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#6b7280', fontSize: 9 }} axisLine={false} tickLine={false} domain={[0, 100]} />
                  <Tooltip content={<TooltipContent />} />
                  <Line type="monotone" dataKey="v" stroke={region.color} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Radar chart */}
            <div>
              <p className="section-label mb-3">Risk Profile</p>
              <ResponsiveContainer width="100%" height={160}>
                <RadarChart data={region.radarData}>
                  <PolarGrid stroke="#2a2a2a" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: '#6b7280', fontSize: 9 }} />
                  <Radar dataKey="val" stroke={region.color} fill={region.color} fillOpacity={0.15} strokeWidth={1.5} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Recent Incidents */}
        <div className="mt-5">
          <p className="section-label mb-3">Recent Incidents ({region.recentIncidents.length})</p>
          {region.recentIncidents.length === 0 ? (
            <div className="text-center py-4 text-text-muted text-[11px]">
              <Shield className="w-6 h-6 mx-auto mb-2 opacity-30" />
              No active incidents
            </div>
          ) : (
            <div className="space-y-2">
              {region.recentIncidents.map(inc => (
                <div key={inc.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-surface border border-surface-border">
                  <div className="w-1 h-8 rounded-full bg-brand-orange flex-shrink-0" aria-hidden="true" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-text-muted">{inc.id}</span>
                      <span className={severityBadge[inc.severity]}>{inc.severity}</span>
                    </div>
                    <p className="text-xs text-text-primary truncate">{inc.title}</p>
                  </div>
                  <div className="flex items-center gap-1 text-text-muted flex-shrink-0">
                    <Clock className="w-3 h-3" />
                    <span className="text-[10px]">{inc.time}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* CTA */}
        <div className="flex gap-3 mt-5">
          <button
            className="flex-1 py-2.5 rounded-lg bg-brand-orange hover:bg-brand-orange-light text-white text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
            onClick={() => { onClose(); navigate('/app/live-map') }}
          >
            <Flame className="w-3.5 h-3.5" />
            View on Live Map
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

/* ── Main Page ── */
export default function RegionsPage() {
  const [filterStatus, setFilterStatus] = useState<'all'|'critical'|'warning'|'safe'>('all')
  const [sortBy, setSortBy] = useState<'risk'|'incidents'|'name'>('risk')
  const [selectedRegion, setSelectedRegion] = useState<Region | null>(null)
  const [liveEnv, setLiveEnv] = useState<EnvironmentResponse | null>(null)

  // Fetch real weather and inject into the Uttarakhand flagship region
  useEffect(() => {
    fetchEnvironment()
      .then(env => setLiveEnv(env))
      .catch(() => {}) // silent — regions use static fallback
  }, [])

  // Merge live weather into the Uttarakhand region (id: 'uk')
  const patchedRegions = regions.map(r => {
    if (r.id !== 'uk' || !liveEnv) return r
    const w = liveEnv.weather
    return {
      ...r,
      weather: {
        wind:       Math.round(w.windSpeedKph),
        humidity:   Math.round(w.humidityPercent),
        temp:       Math.round(w.temperatureC),
        visibility: r.weather.visibility, // no visibility in API — keep static
      },
    }
  })

  const { data: rawRegions, loading } = useAsync(async () => {
    return patchedRegions
  }, true, [], 1000)

  const safeRegions = rawRegions || []

  const filteredRegions = safeRegions
    .filter(r => filterStatus === 'all' || r.status === filterStatus)
    .sort((a, b) => {
      if (sortBy === 'risk') return b.risk - a.risk
      if (sortBy === 'incidents') return b.incidents - a.incidents
      return a.name.localeCompare(b.name)
    })

  const handleRegionClick = useCallback((region: Region) => {
    setSelectedRegion(region)
  }, [])

  const totalIncidents = safeRegions.reduce((s, r) => s + r.incidents, 0)
  const avgRisk = safeRegions.length ? Math.round(safeRegions.reduce((s, r) => s + r.risk, 0) / safeRegions.length) : 0
  const criticalCount = safeRegions.filter(r => r.status === 'critical').length
  const totalEvacuees = safeRegions.reduce((s, r) => s + r.evacuees, 0)

  return (
    <>
      <motion.div
        className="h-full overflow-y-auto p-5 space-y-5"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Globe className="w-5 h-5 text-brand-orange" aria-hidden="true" />
            <div>
              <h1 className="font-display font-bold text-sm tracking-[0.1em] uppercase text-text-primary">
                Regional Overview
              </h1>
              <p className="text-[11px] text-text-muted mt-0.5">
                {safeRegions.length} regions monitored · Real-time risk assessment
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5" aria-live="polite">
            <motion.div
              className="w-2 h-2 rounded-full bg-green-500"
              animate={{ opacity: [1, 0.4, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
              aria-hidden="true"
            />
            <span className="text-[11px] text-green-400 font-semibold uppercase tracking-wider">
              Live
            </span>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3" role="list" aria-label="Regional summary">
          {loading ? (
             Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="panel-card flex flex-col gap-2 h-[80px]">
                  <Skeleton width={28} height={28} rounded="md" />
                  <div className="mt-1"><Skeleton width={60} height={20} className="mb-1"/><Skeleton width={80} height={10} /></div>
                </div>
             ))
          ) : (
            [
              { label: 'Total Incidents',  value: totalIncidents,  unit: '',   color: '#e8622a', icon: Flame        },
              { label: 'Avg Risk Score',   value: avgRisk,         unit: '%',  color: '#ef4444', icon: AlertTriangle },
              { label: 'Critical Regions', value: criticalCount,   unit: '',   color: '#ef4444', icon: Activity      },
              { label: 'Total Evacuees',   value: totalEvacuees,   unit: '',   color: '#8b5cf6', icon: Users         },
            ].map((s, i) => (
              <motion.div
                key={s.label}
                role="listitem"
                className="panel-card flex flex-col gap-2"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
              >
                <div className="flex items-center justify-between">
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${s.color}22` }}>
                    <s.icon className="w-3.5 h-3.5" style={{ color: s.color }} aria-hidden="true" />
                  </div>
                </div>
                <div>
                  <p className="font-display font-bold text-2xl leading-none" style={{ color: s.color }}>
                    <AnimatedCounter target={s.value} suffix={s.unit} />
                  </p>
                  <p className="text-[10px] text-text-muted mt-1">{s.label}</p>
                </div>
              </motion.div>
            ))
          )}
        </div>

        {/* Filters & Sort */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Status filter */}
          <div className="flex items-center gap-1.5" role="group" aria-label="Filter by status">
            {(['all', 'critical', 'warning', 'safe'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilterStatus(f)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold uppercase tracking-wider transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60 ${
                  filterStatus === f
                    ? 'bg-brand-orange/20 text-brand-orange border border-brand-orange/30'
                    : 'text-text-muted border border-surface-border hover:text-text-primary hover:bg-surface-hover'
                }`}
                aria-pressed={filterStatus === f}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="flex-1" aria-hidden="true" />

          {/* Sort */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-text-muted">Sort:</span>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as typeof sortBy)}
              className="bg-surface border border-surface-border rounded-lg px-2 py-1.5 text-[11px] text-text-secondary focus:outline-none focus:border-brand-orange/40 cursor-pointer"
              aria-label="Sort regions by"
            >
              <option value="risk">Risk Score</option>
              <option value="incidents">Incidents</option>
              <option value="name">Name</option>
            </select>
          </div>
        </div>

        {/* Region Cards Grid */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          role="list"
          aria-label="Regions"
        >
          {loading ? (
             Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="panel-card h-[260px] flex flex-col gap-4">
                  <div className="flex justify-between items-center"><Skeleton width={120} height={20} /><Skeleton width={40} height={16} rounded="full" /></div>
                  <div className="flex justify-between items-end"><Skeleton width={60} height={40} /><Skeleton width={20} height={24} /></div>
                  <Skeleton width="100%" height={6} rounded="full" />
                  <div className="grid grid-cols-4 gap-2"><Skeleton height={36}/><Skeleton height={36}/><Skeleton height={36}/><Skeleton height={36}/></div>
                  <div className="flex items-center justify-between mt-auto border-t border-surface-border pt-3">
                    <Skeleton width={100} height={12} />
                  </div>
                </div>
             ))
          ) : filteredRegions.length === 0 ? (
             <div className="col-span-full py-8">
               <EmptyState icon={<Globe className="w-8 h-8" />} title="No Regions Found" description={`There are no regions matching the '${filterStatus}' status criteria.`} />
             </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {filteredRegions.map((region, i) => (
                <motion.div
                  key={region.id}
                  layout
                  role="listitem"
                  className="panel-card cursor-pointer hover:border-surface-border2 transition-all duration-200 group"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: i * 0.06 }}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleRegionClick(region)}
                  tabIndex={0}
                  onKeyDown={e => e.key === 'Enter' && handleRegionClick(region)}
                  aria-label={`${region.name}: ${region.risk}% risk, ${region.incidents} incidents. Click for details.`}
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-text-muted flex-shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-bold text-text-primary">{region.name}</p>
                        <p className="text-[10px] text-text-muted">{region.area}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <TrendIcon trend={region.trend} />
                      <span className={statusLabel[region.status]}>{region.status}</span>
                    </div>
                  </div>

                  {/* Risk + Incidents */}
                  <div className="flex items-end justify-between mb-4">
                    <div>
                      <p className="font-display font-bold text-4xl leading-none" style={{ color: region.color }}>
                        <AnimatedCounter target={region.risk} suffix="%" />
                      </p>
                      <p className="text-[10px] text-text-muted mt-1">Risk Score</p>
                    </div>
                    <div className="text-right">
                      <p className="font-display font-bold text-2xl text-text-primary">{region.incidents}</p>
                      <p className="text-[10px] text-text-muted">Incidents</p>
                    </div>
                  </div>

                  {/* Risk bar */}
                  <div className="mb-4">
                    <div className="w-full h-1.5 bg-surface-border rounded-full overflow-hidden">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ background: region.color }}
                        initial={{ width: 0 }}
                        animate={{ width: `${region.risk}%` }}
                        transition={{ delay: 0.3 + i * 0.06, duration: 1.2 }}
                      />
                    </div>
                  </div>

                  {/* Mini weather strip */}
                  <div className="grid grid-cols-4 gap-1 mb-4">
                    {[
                      { icon: Wind,        val: `${region.weather.wind}`,       unit: 'km/h', color: '#f59e0b' },
                      { icon: Droplets,    val: `${region.weather.humidity}`,   unit: '%',    color: '#3b82f6' },
                      { icon: Thermometer, val: `${region.weather.temp}`,       unit: '°C',   color: '#ef4444' },
                      { icon: Eye,         val: `${region.weather.visibility}`, unit: 'km',   color: '#22c55e' },
                    ].map((w, wi) => (
                      <div key={wi} className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg bg-surface">
                        <w.icon className="w-3 h-3" style={{ color: w.color }} aria-hidden="true" />
                        <span className="text-[9px] font-semibold text-text-secondary leading-none">{w.val}</span>
                        <span className="text-[8px] text-text-muted leading-none">{w.unit}</span>
                      </div>
                    ))}
                  </div>

                  {/* Resources row */}
                  <div className="flex items-center justify-between pt-3 border-t border-surface-border">
                    <div className="flex items-center gap-3 text-[10px] text-text-muted">
                      <span className="flex items-center gap-1">
                        <Zap className="w-3 h-3 text-brand-orange" aria-hidden="true" />
                        {region.resources.trucks} trucks
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3 text-text-muted" aria-hidden="true" />
                        {region.resources.personnel} crew
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-brand-orange transition-colors" aria-hidden="true" />
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>

        {/* Footer legend */}
        <div className="flex items-center gap-5 text-[10px] text-text-muted pb-2">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-red-500" aria-hidden="true" />
            Critical (≥75% risk)
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
            Warning (40–74%)
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-green-500" aria-hidden="true" />
            Safe (&lt;40%)
          </div>
        </div>
      </motion.div>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedRegion && (
          <RegionDetailModal
            region={selectedRegion}
            onClose={() => setSelectedRegion(null)}
          />
        )}
      </AnimatePresence>
    </>
  )
}
