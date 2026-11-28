import { useState, useEffect, memo } from 'react'
import { motion } from 'framer-motion'
import {
  Shield, Wind, Droplets, Thermometer,
  TrendingUp, TrendingDown, Minus, Brain, Zap, Bell
} from 'lucide-react'
import AnimatedCounter from '../ui/AnimatedCounter'
import type { EnvironmentResponse, SimulationRun } from '../../lib/api'

/* ─── Weather Widget ─────────────────────────────────────────────── */
interface WeatherWidgetProps {
  envData?: EnvironmentResponse | null
}

export const WeatherWidget = memo(function WeatherWidget({ envData }: WeatherWidgetProps) {
  const w = envData?.weather

  const windSpeed  = w ? Math.round(w.windSpeedKph)    : 34
  const humidity   = w ? Math.round(w.humidityPercent) : 12
  const tempC      = w ? Math.round(w.temperatureC)    : 38
  const condition  = w?.conditionText ?? 'High Fire Risk'

  // NE ≈ 45°; map degrees to cardinal for display
  const getWindDir = (deg?: number) => {
    if (deg === undefined) return 'NE'
    const dirs = ['N','NE','E','SE','S','SW','W','NW']
    return dirs[Math.round(deg / 45) % 8]
  }
  const windDir    = getWindDir(w?.windDirectionDeg)
  const windRotation = w?.windDirectionDeg ?? 45

  return (
    <motion.div
      className="panel-card relative overflow-hidden"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
    >
      <div className="flex items-start justify-between mb-4">
        <span className="section-label">Weather Overview</span>
        <span className="badge bg-red-500/10 text-red-400 border border-red-500/20">
          {condition}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {/* Wind */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <motion.div
                animate={{ rotate: windRotation }}
                transition={{ type: 'spring', stiffness: 100 }}
              >
                <Wind className="w-3.5 h-3.5 text-blue-400" />
              </motion.div>
            </div>
            <div>
              <p className="font-display font-bold text-lg leading-none text-blue-400">
                {windSpeed}
              </p>
              <p className="text-[9px] text-text-muted">km/h {windDir}</p>
            </div>
          </div>
        </div>

        {/* Temperature */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-red-500/10 flex items-center justify-center">
            <Thermometer className="w-3.5 h-3.5 text-red-400" />
          </div>
          <div>
            <p className="font-display font-bold text-lg leading-none text-red-400">
              {tempC}°
            </p>
            <p className="text-[9px] text-text-muted">Celsius</p>
          </div>
        </div>

        {/* Humidity */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-cyan-500/10 flex items-center justify-center">
            <Droplets className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div>
            <p className="font-display font-bold text-lg leading-none text-cyan-400">
              {humidity}%
            </p>
            <p className="text-[9px] text-text-muted">Humidity</p>
          </div>
        </div>

        {/* Wind arrow visual */}
        <div className="flex items-center justify-center">
          <div className="relative w-10 h-10">
            {/* Compass ring */}
            <svg viewBox="0 0 40 40" className="absolute inset-0 w-full h-full opacity-30">
              <circle cx="20" cy="20" r="18" fill="none" stroke="#444" strokeWidth="0.5" />
              <text x="20" y="6" textAnchor="middle" fill="#666" fontSize="5">N</text>
              <text x="20" y="37" textAnchor="middle" fill="#666" fontSize="5">S</text>
              <text x="4" y="22" textAnchor="middle" fill="#666" fontSize="5">W</text>
              <text x="36" y="22" textAnchor="middle" fill="#666" fontSize="5">E</text>
            </svg>
            {/* Arrow */}
            <motion.div
              className="absolute inset-0 flex items-center justify-center"
              animate={{ rotate: windRotation }}
            >
              <div className="w-0.5 h-6 bg-gradient-to-b from-amber-400 to-transparent rounded-full" />
            </motion.div>
          </div>
        </div>
      </div>
    </motion.div>
  )
})

/* ─── AI Confidence Widget ───────────────────────────────────────── */
interface AIConfidenceWidgetProps {
  simData?: SimulationRun | null
}

export const AIConfidenceWidget = memo(function AIConfidenceWidget({ simData }: AIConfidenceWidgetProps) {
  const confidence  = simData ? Math.round(simData.summary.confidence * 100) : 84
  const predAccuracy = 91
  const modelStatus = simData ? 'running' : 'idle'
  const aiText = simData?.riskSummary?.text ?? null

  const strokeDash = 2 * Math.PI * 30
  const confOffset = strokeDash * (1 - confidence / 100)

  return (
    <motion.div
      className="panel-card"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
    >
      <div className="flex items-center justify-between mb-4">
        <span className="section-label">AI Predictions</span>
        <div className="flex items-center gap-1.5">
          <motion.div
            className="w-1.5 h-1.5 rounded-full bg-brand-orange"
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          />
          <span className="text-[10px] text-brand-orange font-semibold uppercase tracking-wider">
            {modelStatus === 'running' ? 'Live' : 'Idle'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Confidence gauge */}
        <div className="flex flex-col items-center gap-1">
          <div className="relative w-16 h-16">
            <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
              <circle cx="40" cy="40" r="30" fill="none" stroke="#2a2a2a" strokeWidth="6" />
              <motion.circle
                cx="40" cy="40" r="30" fill="none"
                stroke="#e8622a" strokeWidth="6"
                strokeDasharray={strokeDash}
                strokeLinecap="round"
                initial={{ strokeDashoffset: strokeDash }}
                animate={{ strokeDashoffset: confOffset }}
                transition={{ duration: 1.5, ease: 'easeOut', delay: 0.5 }}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="font-display font-bold text-sm text-brand-orange">{confidence}%</span>
            </div>
          </div>
          <p className="text-[9px] text-text-muted uppercase tracking-wide">Confidence</p>
        </div>

        {/* Stats */}
        <div className="flex-1 space-y-2.5">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-text-muted">Model Accuracy</span>
              <span className="text-[10px] font-bold text-green-400">{predAccuracy}%</span>
            </div>
            <div className="h-1 rounded-full bg-surface overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-green-400"
                initial={{ width: 0 }}
                animate={{ width: `${predAccuracy}%` }}
                transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
              />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1 text-[10px] text-text-muted">
              <Brain className="w-3 h-3" />
              <span>SpreadNet v2.1 {simData ? 'active' : 'standby'}</span>
            </div>
            {aiText && (
              <p className="text-[9px] text-text-secondary mt-1 leading-relaxed line-clamp-2">{aiText}</p>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
})

/* ─── Recent Alerts Widget ───────────────────────────────────────── */
export const RecentAlertsWidget = memo(function RecentAlertsWidget() {
  const alerts = [
    { id: 1, msg: 'Fire spread NE direction confirmed', time: '2m', level: 'critical' },
    { id: 2, msg: 'Evacuation Route R-01 cleared',      time: '8m', level: 'success'  },
    { id: 3, msg: 'Wind speed increasing — 40 km/h',    time: '15m', level: 'warning' },
    { id: 4, msg: 'FT-003 deployed to Grid D-7',        time: '22m', level: 'info'    },
  ]

  const levelColors: Record<string, string> = {
    critical: '#ef4444',
    warning:  '#f59e0b',
    success:  '#22c55e',
    info:     '#e8622a',
  }

  return (
    <motion.div
      className="panel-card"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5 }}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="section-label">Recent Alerts</span>
        <Bell className="w-3.5 h-3.5 text-text-muted" />
      </div>
      <div className="space-y-2">
        {alerts.map((a, i) => (
          <motion.div
            key={a.id}
            className="flex items-center gap-2.5 text-[11px]"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.6 + i * 0.06 }}
          >
            <div
              className="w-1.5 h-1.5 rounded-full flex-shrink-0"
              style={{ backgroundColor: levelColors[a.level] }}
            />
            <p className="flex-1 text-text-secondary truncate">{a.msg}</p>
            <span className="text-text-disabled flex-shrink-0">{a.time}</span>
          </motion.div>
        ))}
      </div>
    </motion.div>
  )
})

/* ─── Safe Zones Widget ──────────────────────────────────────────── */
export const SafeZonesWidget = memo(function SafeZonesWidget() {
  const zones = [
    { name: 'Safe Zone A', capacity: 850, occupancy: 612, status: 'available' },
    { name: 'Shelter B',   capacity: 400, occupancy: 380, status: 'near-full' },
    { name: 'Camp C',      capacity: 600, occupancy: 0,   status: 'empty'     },
  ]

  return (
    <motion.div
      className="panel-card"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.55 }}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="section-label">Safe Zones</span>
        <Shield className="w-3.5 h-3.5 text-green-400" />
      </div>
      <div className="space-y-3">
        {zones.map(z => {
          const pct = z.capacity > 0 ? Math.round((z.occupancy / z.capacity) * 100) : 0
          const barColor = pct > 85 ? '#ef4444' : pct > 60 ? '#f59e0b' : '#22c55e'
          return (
            <div key={z.name}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] text-text-secondary">{z.name}</span>
                <span className="text-[10px] font-mono text-text-muted">{z.occupancy}/{z.capacity}</span>
              </div>
              <div className="h-1 rounded-full bg-surface overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: barColor }}
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 1, ease: 'easeOut', delay: 0.7 }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </motion.div>
  )
})
