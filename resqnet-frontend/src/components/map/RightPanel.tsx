import { memo, useEffect, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import RiskGauge from '../ui/RiskGauge'
import ProgressBar from '../ui/ProgressBar'
import {
  Wind, Droplets, TreePine, TrendingUp, TrendingDown,
  Compass, Thermometer, Gauge, Flame, RefreshCw, Brain, Play, Square
} from 'lucide-react'
import {
  LineChart, Line, ResponsiveContainer, Tooltip
} from 'recharts'
import {
  type SimulationRun, type EnvironmentResponse
} from '../../lib/api'

// ── Fallback static data ──────────────────────────────────────────────────
const FALLBACK_RISK_DATA = [
  { t: '15:30', risk: 62 }, { t: '15:45', risk: 68 },
  { t: '16:00', risk: 75 }, { t: '16:15', risk: 80 },
  { t: '16:30', risk: 85 }, { t: '16:45', risk: 87 },
]

const FALLBACK_AI_ACTIONS = [
  'Deploy PlaneTakeoff-2 to North ridge for aerial suppression',
  'Initiate Sector Alpha evacuation via Route R-01 immediately',
  'Station medic unit at Grid B-3 relief camp',
  'Request mutual aid from Dehradun District unit',
]

const resources = [
  { label: 'Fire Trucks',  value: 8,  max: 12, color: '#e8622a' },
  { label: 'Firefighters', value: 64, max: 80,  color: '#f97316' },
  { label: 'PlaneTakeoffs',value: 2,  max: 3,   color: '#22c55e' },
  { label: 'Water Tankers',value: 5,  max: 8,   color: '#3b82f6' },
]

interface TooltipProps {
  active?: boolean
  payload?: { value: number }[]
  label?: string
}

const CustomTooltip = ({ active, payload, label }: TooltipProps) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-surface-card border border-surface-border rounded px-2 py-1 text-[10px]">
      <p className="text-text-muted">{label}</p>
      <p className="text-red-400 font-bold">risk : {payload[0].value}</p>
    </div>
  )
}

/** Build sparkline risk history from simulation steps */
function buildRiskHistory(sim: SimulationRun) {
  const total = sim.history.length
  const slice = sim.history.slice(-6)
  const now = new Date()
  return slice.map((step, i) => {
    const t = new Date(now.getTime() - (total - 1 - i) * 10 * 60_000)
    const hh = t.getHours().toString().padStart(2, '0')
    const mm = t.getMinutes().toString().padStart(2, '0')
    const burning = step.grid.flat().filter((c: number) => c === 2).length
    return {
      t: `${hh}:${mm}`,
      risk: Math.min(99, Math.round(sim.summary.confidence * 100 * (i + 1) / total + 10 + burning / 5)),
    }
  })
}

interface Props {
  sim: SimulationRun | null
  env: EnvironmentResponse | null
  running: boolean
  autoPilot?: boolean
  onRunSim: () => Promise<void>
  onToggleAutoPilot?: () => Promise<void>
  onRefresh: () => Promise<void>
}

const RightPanel = memo(function RightPanel({ sim, env, running, autoPilot, onRunSim, onToggleAutoPilot, onRefresh }: Props) {

  const riskScore = sim ? Math.min(99, Math.round(sim.summary.confidence * 100)) : 87
  const riskLabel = riskScore >= 75 ? 'CRITICAL' : riskScore >= 50 ? 'HIGH' : 'MODERATE'
  const aiNarration = sim?.riskSummary?.text ?? 'Fire originated near Forest Grid D-7 at 14:22 IST. Wind-driven spread NE at 34 km/h — primary threat axis toward Sector Alpha within 20 minutes. Air support recommended.'
  const riskHistory = sim ? buildRiskHistory(sim) : FALLBACK_RISK_DATA

  const w = env?.weather
  const weatherItems = [
    { label: 'Wind Speed',  value: w ? `${Math.round(w.windSpeedKph)}` : '34',  unit: 'km/h', icon: Wind,        color: '#f59e0b' },
    { label: 'Wind Dir',    value: w ? (() => { const d=['N','NE','E','SE','S','SW','W','NW']; return d[Math.round((w.windDirectionDeg??45)/45)%8] })() : 'NE', unit: `${w?.windDirectionDeg ?? 238}°`, icon: Compass, color: '#3b82f6' },
    { label: 'Humidity',    value: w ? `${Math.round(w.humidityPercent)}` : '12', unit: '%',    icon: Droplets,   color: '#22c55e' },
    { label: 'Temperature', value: w ? `${Math.round(w.temperatureC)}` : '38',   unit: '°C',   icon: Thermometer, color: '#ef4444' },
  ]

  return (
    <div
      className="flex flex-col border-t lg:border-t-0 lg:border-l border-surface-border bg-bg-secondary panel-scroll w-full lg:w-[260px] lg:min-w-[260px] flex-none h-[40%] lg:h-full"
    >
      {/* AI Risk Score */}
      <motion.div
        className="panel-card m-3 mb-0"
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.1, duration: 0.4 }}
      >
        <div className="flex items-center justify-between mb-3">
          <span className="section-label">AI Risk Score</span>
          <span className="badge-critical">{riskLabel}</span>
        </div>

        {sim ? (
          <div className="flex items-center gap-3">
            <RiskGauge value={riskScore} size={90} strokeWidth={9} />
            <div className="flex-1 flex flex-col gap-1.5">
              {[
                { label: 'Wind Speed',  value: w ? `${Math.round(w.windSpeedKph)} km/h` : '34 km/h', up: true   },
                { label: 'Humidity',    value: w ? `${Math.round(w.humidityPercent)}%`   : '12%',      down: true },
                { label: 'Vegetation',  value: 'Dense',                                                 up: true   },
                { label: 'Terrain Slope', value: '22°',                                                 up: true   },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    {i === 0 && <Wind className="w-3 h-3 text-text-muted" />}
                    {i === 1 && <Droplets className="w-3 h-3 text-text-muted" />}
                    {i === 2 && <TreePine className="w-3 h-3 text-text-muted" />}
                    {i === 3 && <Gauge className="w-3 h-3 text-text-muted" />}
                    <span className="text-[10px] text-text-muted leading-none">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <span className="text-[10px] font-semibold text-text-primary">{item.value}</span>
                    {'up' in item
                      ? <TrendingUp className="w-3 h-3 text-red-400" />
                      : <TrendingDown className="w-3 h-3 text-green-400" />
                    }
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-[11px] text-text-muted text-center py-2">No simulation run yet</p>
          </div>
        )}
        
        {/* Simulation Controls */}
        <div className="mt-3 flex gap-2">
          {sim && (
            <button
              className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 ${
                autoPilot 
                  ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30' 
                  : 'bg-green-500/20 text-green-400 hover:bg-green-500/30 border border-green-500/30'
              }`}
              onClick={onToggleAutoPilot}
            >
              {autoPilot ? <><Square className="w-3 h-3 fill-current" /> Stop Live Feed</> : <><Play className="w-3 h-3 fill-current" /> Auto-Pilot</>}
            </button>
          )}
          
          <button
            className="flex-1 py-2 rounded-lg bg-surface hover:bg-surface-hover text-text-primary text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 disabled:opacity-60 border border-surface-border"
            onClick={onRunSim}
            disabled={running || autoPilot}
            title="Advance +10 steps manually"
          >
            {running
              ? <><motion.div className="w-3 h-3 border-2 border-brand-orange/30 border-t-brand-orange rounded-full" animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }} />...</>
              : <><Flame className="w-3 h-3 text-brand-orange" /> Step</>
            }
          </button>
        </div>

        {/* Sparkline */}
        <div className="mt-3 h-16">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={riskHistory}>
              <Line
                type="monotone"
                dataKey="risk"
                stroke="#ef4444"
                strokeWidth={1.5}
                dot={false}
                activeDot={{ r: 3, fill: '#ef4444' }}
              />
              <Tooltip content={<CustomTooltip />} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {/* Weather Conditions */}
      <motion.div
        className="panel-card m-3 mb-0"
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.2, duration: 0.4 }}
      >
        <div className="flex items-center justify-between mb-3">
          <span className="section-label">Weather Conditions</span>
          <div className="flex items-center gap-1">
            <div className="live-dot" />
            <span className="text-[10px] text-text-muted font-semibold uppercase tracking-wider">Live</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {weatherItems.map((item, i) => (
            <div key={i} className="bg-surface border border-surface-border rounded-lg p-2.5">
              <div className="flex items-center gap-1.5 mb-1.5">
                <div className="w-6 h-6 rounded-md flex items-center justify-center"
                  style={{ background: `${item.color}22` }}>
                  <item.icon className="w-3.5 h-3.5" style={{ color: item.color }} />
                </div>
                <span className="text-[10px] text-text-muted">{item.label}</span>
              </div>
              <p className="font-display font-bold text-text-primary text-sm leading-none">
                {item.value}
                <span className="text-text-muted text-[10px] font-normal ml-0.5">{item.unit}</span>
              </p>
            </div>
          ))}
        </div>
      </motion.div>

      {/* AI Incident Commander */}
      <motion.div
        className="panel-card m-3 mb-0"
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.3, duration: 0.4 }}
      >
        <div className="flex items-center gap-2 mb-3">
          <div className="w-6 h-6 rounded-full bg-brand-orange/20 flex items-center justify-center">
            <Brain className="w-3 h-3 text-brand-orange" />
          </div>
          <span className="section-label">AI Incident Commander</span>
          {sim?.riskSummary?.source && sim.riskSummary.source !== 'template_fallback' && (
            <span className="text-[9px] text-brand-orange/70 ml-auto">Gemini</span>
          )}
        </div>
        <p className="text-[11px] text-text-secondary leading-relaxed mb-3">
          {aiNarration}
        </p>
        <div className="flex flex-col gap-2">
          {FALLBACK_AI_ACTIONS.map((action, i) => (
            <motion.div
              key={i}
              className="flex items-start gap-2"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 + i * 0.1 }}
            >
              <span className="w-4 h-4 rounded-full bg-brand-orange/20 text-brand-orange text-[9px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                {i + 1}
              </span>
              <p className="text-[10px] text-text-secondary leading-relaxed">{action}</p>
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Resources Deployed */}
      <motion.div
        className="panel-card m-3"
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.4, duration: 0.4 }}
      >
        <div className="flex items-center justify-between mb-3">
          <span className="section-label">Resources Deployed</span>
          <span className="badge-orange">19 Active</span>
        </div>
        <div className="flex flex-col gap-3">
          {resources.map((r, i) => (
            <div key={i}>
              <ProgressBar
                value={r.value}
                max={r.max}
                color={r.color}
                label={r.label}
                delay={0.5 + i * 0.1}
              />
            </div>
          ))}
        </div>

        {/* Refresh button */}
        <button
          className="mt-3 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-surface-border text-[10px] text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors disabled:opacity-50"
          onClick={onRefresh}
          disabled={running}
        >
          <RefreshCw className="w-3 h-3" />
          Refresh Data
        </button>
      </motion.div>
    </div>
  )
})

export default RightPanel
