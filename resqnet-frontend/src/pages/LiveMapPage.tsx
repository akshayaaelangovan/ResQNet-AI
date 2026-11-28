import { useState, useCallback, lazy, Suspense, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Radio, Maximize2, Layers } from 'lucide-react'
import { useToast } from '../components/ui/Toast'
import Skeleton from '../components/ui/Skeleton'
import { useWebSocket } from '../lib/ws'

import { fetchLatestSimulation, runSimulation, fetchEnvironment, type SimulationRun, type EnvironmentResponse } from '../lib/api'

const LeafletMap = lazy(() => import('../components/map/LeafletMap'))
const MaplibreMap = lazy(() => import('../components/map/MaplibreMap'))
const PredictiveScrubber = lazy(() => import('../components/map/PredictiveScrubber'))
const RightPanel = lazy(() => import('../components/map/RightPanel'))

// Fallback demo simulation data so the map is never empty for presentation
const FALLBACK_SIM: SimulationRun = {
  runId: 'demo-run',
  steps: 10,
  gridWidth: 30,
  gridHeight: 30,
  summary: {
    directionCompass: 'NE',
    speedKph: 34,
    intensity: 'High',
    confidence: 0.88,
    totalBurning: 85,
    totalBurned: 320,
    totalSteps: 10,
  },
  history: Array.from({ length: 11 }).map((_, step) => ({
    step,
    grid: Array.from({ length: 30 * 30 }).map((_, i) => {
      const x = i % 30
      const y = Math.floor(i / 30)
      const cx = 15, cy = 15
      const dist = Math.sqrt(Math.pow(x - cx, 2) + Math.pow(y - cy, 2))
      // Simulate a fire spreading outwards, biased slightly NE
      const bias = (x - cx) * 0.2 - (y - cy) * 0.2 // NE means x increases, y decreases
      const effectiveDist = dist - bias
      
      if (effectiveDist < step * 1.2) return 3 // Burned
      if (effectiveDist < step * 1.2 + 2) return 2 // Burning
      return 1 // Unburned
    })
  })),
  riskSummary: { text: 'Simulated fire spreading NE at 34 km/h. High risk to nearby structures.', source: 'demo-model' },
  inputs: { windSpeedKph: 34, windDirectionDeg: 45, humidityPercent: 12 },
  createdAt: new Date().toISOString()
}


const tabs = ['FIRE', '3D FIRE', 'SATELLITE', 'WEATHER', 'TERRAIN', 'RESOURCES', 'ROUTES'] as const
type Tab = typeof tabs[number]

const TAB_INFO: Record<Tab, string> = {
  FIRE:      'Showing active fire spread overlay',
  '3D FIRE': 'Showing true 3D WebGL fire simulation',
  SATELLITE: 'Showing NASA FIRMS satellite & thermal anomalies',
  WEATHER:   'Showing wind & humidity layer',
  TERRAIN:   'Showing elevation & slope data',
  RESOURCES: 'Showing deployed resource markers',
  ROUTES:    'Showing evacuation route network',
}

export default function LiveMapPage() {
  const navigate = useNavigate()
  const { info }  = useToast()

  const [activeTab, setActiveTab] = useState<Tab>('FIRE')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [timelineValue, setTimelineValue] = useState(0)

  // -- State lifted from RightPanel --
  const [sim, setSim] = useState<SimulationRun | null>(null)
  const [env, setEnv] = useState<EnvironmentResponse | null>(null)
  const [running, setRunning] = useState(false)
  const [autoPilot, setAutoPilot] = useState(false)

  useWebSocket({
    onSimUpdate: (updatedSim) => {
      setSim(updatedSim)
      setTimelineValue(updatedSim.history.length - 1)
      setAutoPilot(true) // If we are getting updates, it's auto-piloting
    }
  })

  const loadData = useCallback(async () => {
    const [latestSim, latestEnv] = await Promise.all([
      fetchLatestSimulation().catch(() => null),
      fetchEnvironment().catch(() => null),
    ])
    if (latestSim) {
      setSim(latestSim as SimulationRun)
      setTimelineValue(latestSim.history.length - 1)
      if ((latestSim as any).autoPilotActive) setAutoPilot(true)
    } else {
      setSim(FALLBACK_SIM)
      setTimelineValue(FALLBACK_SIM.history.length - 1)
    }
    if (latestEnv) setEnv(latestEnv)
  }, [])

  useEffect(() => { loadData() }, [loadData])

  const handleRunSim = useCallback(async () => {
    setRunning(true)
    try {
      const result = await runSimulation({ steps: 10 })
      setSim(result as SimulationRun)
      setTimelineValue(result.history.length - 1)
    } catch {
      // silent
    } finally {
      setRunning(false)
    }
  }, [])

  const handleToggleAutoPilot = useCallback(async () => {
    try {
      const newState = !autoPilot
      setAutoPilot(newState)
      await fetch('/api/simulation/auto-pilot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token') || ''}`
        },
        body: JSON.stringify({ enabled: newState })
      })
      info(newState ? 'Live Auto-Pilot engaged' : 'Live Auto-Pilot stopped')
    } catch {
      setAutoPilot(autoPilot) // revert on error
    }
  }, [autoPilot, info])
  // ------------------------------------

  const handleTabChange = useCallback((tab: Tab) => {
    setActiveTab(tab)
    info(`Map layer: ${TAB_INFO[tab]}`)
  }, [info])

  const handleFullscreen = useCallback(() => {
    setIsFullscreen(f => !f)
    info(isFullscreen ? 'Exited fullscreen' : 'Fullscreen mode — press Escape to exit')
  }, [isFullscreen, info])

  return (
    <motion.div
      className="flex flex-col lg:flex-row h-full overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* Main Map Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Map Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between px-5 py-3 gap-3 sm:gap-0 flex-shrink-0 border-b border-surface-border bg-bg-secondary/50">
          <div>
            <h1 className="font-display font-bold text-sm tracking-[0.1em] text-text-primary uppercase">
              Live Fire Map — Uttarakhand Sector
            </h1>
            <p className="text-[11px] text-text-muted mt-0.5">
              Last updated: 16:04:22 IST ·{' '}
              <button
                className="text-text-secondary hover:text-brand-orange transition-colors underline-offset-2 hover:underline"
                onClick={() => navigate('/app/dashboard')}
                aria-label="View all incidents on dashboard"
              >
                7 active incidents
              </button>
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Fullscreen toggle */}
            <button
              className="p-1.5 rounded-lg border border-surface-border text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60"
              onClick={handleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen map'}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            <div className="flex items-center gap-1.5" aria-live="polite">
              <motion.div
                className="w-2 h-2 rounded-full bg-red-500"
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ duration: 1.2, repeat: Infinity }}
                aria-hidden="true"
              />
              <span className="text-[11px] font-bold tracking-wider text-red-400 uppercase">Live Feed</span>
            </div>
          </div>
        </div>

        {/* Filter Tabs */}
        <div
          className="flex items-center gap-1.5 px-4 py-2 flex-shrink-0 bg-bg-secondary/30 border-b border-surface-border overflow-x-auto"
          role="tablist"
          aria-label="Map layer filters"
        >
          <Layers className="w-3.5 h-3.5 text-text-muted mr-1 flex-shrink-0" aria-hidden="true" />
          {tabs.map(tab => (
            <button
              key={tab}
              role="tab"
              aria-selected={activeTab === tab}
              aria-label={`${tab} layer — ${TAB_INFO[tab]}`}
              className={`map-tab ${activeTab === tab ? 'active' : ''} focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60`}
              onClick={() => handleTabChange(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Canvas Map */}
        <div className="flex-1 relative overflow-hidden bg-surface-card" role="img" aria-label={`Interactive fire map — ${TAB_INFO[activeTab]}`}>
          <Suspense fallback={<div className="absolute inset-0 flex items-center justify-center"><Skeleton className="w-full h-full rounded-none opacity-20" /></div>}>
            {activeTab === '3D FIRE' ? (
              <MaplibreMap sim={sim} env={env} timelineValue={timelineValue} />
            ) : (
              <LeafletMap sim={sim} env={env} activeLayer={activeTab} timelineValue={timelineValue} />
            )}
          </Suspense>

          {/* Corner coords */}
          <div className="absolute top-2 left-2 flex items-center gap-1 opacity-30 pointer-events-none" aria-hidden="true">
            <Radio className="w-3 h-3 text-green-400" />
            <span className="text-[9px] font-mono text-green-400">30.3165°N 78.0322°E</span>
          </div>

          {/* Active layer badge */}
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute top-2 right-2 flex items-center gap-1.5 bg-bg-secondary/80 border border-surface-border rounded-lg px-2 py-1 backdrop-blur-sm"
            aria-live="polite"
          >
            <div className="w-1.5 h-1.5 rounded-full bg-brand-orange" aria-hidden="true" />
            <span className="text-[10px] font-semibold text-text-secondary uppercase tracking-wide">{activeTab} Layer</span>
          </motion.div>
        </div>

        {/* Predictive Timeline Scrubber */}
        <Suspense fallback={<div className="h-16 bg-surface-card border-t border-surface-border" />}>
          <PredictiveScrubber onChange={setTimelineValue} />
        </Suspense>
      </div>

      {/* Right Panel */}
      <Suspense fallback={<div className="w-80 h-full border-l border-surface-border hidden lg:block bg-surface-card"><Skeleton className="w-full h-full rounded-none opacity-20" /></div>}>
        <RightPanel 
          sim={sim} 
          env={env} 
          running={running}
          autoPilot={autoPilot}
          onRunSim={handleRunSim} 
          onToggleAutoPilot={handleToggleAutoPilot}
          onRefresh={loadData} 
        />
      </Suspense>
    </motion.div>
  )
}
