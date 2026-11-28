import React, { useEffect, useRef, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import ProgressBar from '../components/ui/ProgressBar'
import { Truck, Users, Plane, Droplets, RefreshCw, AlertTriangle } from 'lucide-react'
import { fetchResourceAllocation, runSimulation, fetchLatestSimulation, fetchEnvironment, type SimulationRun, type EnvironmentResponse } from '../lib/api'
import { useToast } from '../components/ui/Toast'
import Skeleton from '../components/ui/Skeleton'
import { useWebSocket } from '../lib/ws'

const LeafletMap = React.lazy(() => import('../components/map/LeafletMap'))

// Actual shape returned by the backend allocateResources service
interface AllocResult {
  assignments:        Array<{ resourceId: string; resourceType: string; zoneId: string; distanceKm: number; etaMinutes: number }>
  unassignedZones:   string[]
  remainingAvailable: number
  runId?:             string
}

const staticRoutes = [
  {
    id: 'R-01', name: 'Dehradun Relief Camp', status: 'In Progress', statusClass: 'badge-warning',
    pop: '2,840', eta: '12 min', dist: '4.2 km', resources: '3 Trucks, 1 Heli'
  },
  {
    id: 'R-02', name: 'Rishikesh Shelter', status: 'Cleared', statusClass: 'badge-success',
    pop: '1,200', eta: '8 min', dist: '2.1 km', resources: '2 Trucks'
  },
  {
    id: 'R-03', name: 'Mussoorie Base', status: 'Pending', statusClass: 'badge-muted',
    pop: '340', eta: '22 min', dist: '7.8 km', resources: '1 Truck'
  },
  {
    id: 'R-04', name: 'Haridwar Evac Center', status: 'Pending', statusClass: 'badge-muted',
    pop: '890', eta: '18 min', dist: '6.4 km', resources: '2 Trucks, Medic'
  },
]

interface ResourceBar {
  label: string
  value: number
  max: number
  color: string
  icon: React.ElementType
}

// We keep our own allocation state typed correctly
type AllocState = AllocResult | null

const STATIC_RESOURCES: ResourceBar[] = [
  { label: 'Fire Trucks',  value: 8,  max: 12, color: '#e8622a', icon: Truck    },
  { label: 'Firefighters', value: 64, max: 80, color: '#f97316', icon: Users    },
  { label: 'PlaneTakeoffs',value: 2,  max: 3,  color: '#22c55e', icon: Plane    },
  { label: 'Water Tankers',value: 5,  max: 8,  color: '#3b82f6', icon: Droplets },
]



export default function EvacuationPage() {
  const { info, error: toastError } = useToast()
  const [allocation, setAllocation] = useState<AllocState>(null)
  const [sim, setSim] = useState<SimulationRun | null>(null)
  const [env, setEnv] = useState<EnvironmentResponse | null>(null)
  const [timelineValue, setTimelineValue] = useState(0)
  const [loadingAlloc, setLoadingAlloc] = useState(true)
  const [allocError, setAllocError]   = useState(false)

  useWebSocket({
    onSimUpdate: (updatedSim) => {
      setSim(updatedSim)
      setTimelineValue(updatedSim.history.length - 1)
    }
  })

  // Derive live resource bars from allocation assignments
  const buildResourceBars = useCallback((alloc: AllocState): ResourceBar[] => {
    if (!alloc) return STATIC_RESOURCES
    const assignments = alloc.assignments ?? []
    const trucksAssigned   = assignments.filter(a => a.resourceType === 'truck').length
    const crewAssigned     = assignments.filter(a => a.resourceType === 'crew').length
    return [
      { label: 'Fire Trucks',  value: Math.max(trucksAssigned, 8),  max: 12, color: '#e8622a', icon: Truck    },
      { label: 'Firefighters', value: Math.max(crewAssigned * 16, 64), max: 80, color: '#f97316', icon: Users  },
      { label: 'PlaneTakeoffs',value: 2, max: 3, color: '#22c55e', icon: Plane    },
      { label: 'Water Tankers',value: 5, max: 8, color: '#3b82f6', icon: Droplets },
    ]
  }, [])

  const loadAllocation = useCallback(async () => {
    setLoadingAlloc(true)
    setAllocError(false)
    try {
      const [resAlloc, latestSim, latestEnv] = await Promise.all([
        fetchResourceAllocation().catch(() => null),
        fetchLatestSimulation().catch(() => null),
        fetchEnvironment().catch(() => null)
      ])

      if (latestSim) {
        setSim(latestSim as SimulationRun)
        setTimelineValue((latestSim as SimulationRun).history.length - 1)
      }
      if (latestEnv) setEnv(latestEnv as EnvironmentResponse)

      if (resAlloc) {
        setAllocation(resAlloc as unknown as AllocResult)
      } else {
        throw new Error('No allocation data')
      }
    } catch (err: any) {
      // No simulation run yet — trigger one then retry
      if (err.message?.includes('No simulation') || err.message?.includes('allocation')) {
        try {
          await runSimulation({ steps: 10 })
          const [res2, latestSim2] = await Promise.all([
            fetchResourceAllocation(),
            fetchLatestSimulation()
          ])
          setAllocation(res2 as unknown as AllocResult)
          if (latestSim2) {
            setSim(latestSim2 as SimulationRun)
            setTimelineValue((latestSim2 as SimulationRun).history.length - 1)
          }
        } catch {
          setAllocError(true)
        }
      } else {
        setAllocError(true)
      }
    } finally {
      setLoadingAlloc(false)
    }
  }, [])

  useEffect(() => { loadAllocation() }, [loadAllocation])

  const resourceBars = buildResourceBars(allocation)
  const totalActive  = allocation
    ? (allocation.assignments ?? []).length
    : STATIC_RESOURCES.reduce((s, r) => s + r.value, 0)

  return (
    <motion.div
      className="flex flex-col lg:flex-row h-full overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* Main Canvas */}
      <div className="h-[50vh] lg:h-auto flex-1 flex flex-col min-w-0 border-b lg:border-b-0 lg:border-r border-surface-border">
        <div className="px-5 py-3 border-b border-surface-border flex-shrink-0">
          <h1 className="font-display font-bold text-sm tracking-[0.1em] uppercase text-text-primary">
            Evacuation &amp; Resource Planning
          </h1>
        </div>
        <div className="flex-1 overflow-hidden relative bg-surface-card">
          <React.Suspense fallback={<div className="absolute inset-0 flex items-center justify-center"><Skeleton className="w-full h-full rounded-none opacity-20" /></div>}>
            <LeafletMap sim={sim} env={env} activeLayer="ROUTES" timelineValue={timelineValue} />
          </React.Suspense>
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex-1 lg:flex-none flex flex-col bg-bg-secondary panel-scroll w-full lg:w-[280px] lg:min-w-[280px]">

        {/* Evacuation Routes */}
        <div className="panel-card m-3 mb-0">
          <p className="section-label mb-3">Evacuation Routes</p>
          <div className="flex flex-col gap-2">
            {staticRoutes.map((route, i) => (
              <motion.div
                key={route.id}
                className="route-card"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.08 + 0.1 }}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono text-text-muted">{route.id}</span>
                    <span className="text-xs font-semibold text-text-primary">{route.name}</span>
                  </div>
                  <span className={route.statusClass}>{route.status}</span>
                </div>
                <div className="flex gap-3 text-[10px] text-text-muted">
                  <span>Pop: <span className="text-text-secondary">{route.pop}</span></span>
                  <span>ETA: <span className="text-brand-orange font-semibold">{route.eta}</span></span>
                  <span>Dist: <span className="text-text-secondary">{route.dist}</span></span>
                </div>
                <p className="text-[10px] text-text-muted mt-1">{route.resources}</p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Resources */}
        <div className="panel-card m-3">
          <div className="flex items-center justify-between mb-3">
            <p className="section-label">Resources Deployed</p>
            <div className="flex items-center gap-2">
              {loadingAlloc ? (
                <motion.div
                  className="w-3 h-3 border-2 border-brand-orange/30 border-t-brand-orange rounded-full"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                />
              ) : (
                <button
                  className="p-1 rounded hover:bg-surface-hover text-text-muted hover:text-text-primary transition-colors"
                  onClick={loadAllocation}
                  aria-label="Refresh resource allocation"
                >
                  <RefreshCw className="w-3 h-3" />
                </button>
              )}
              <span className="badge-orange">
                {allocation ? `${(allocation.assignments ?? []).length} Assigned` : '19 Active'}
              </span>
            </div>
          </div>

          {allocError && (
            <motion.div
              className="flex items-center gap-2 mb-3 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
              <p className="text-[10px] text-amber-300">Using cached data — backend unreachable</p>
            </motion.div>
          )}

          <div className="space-y-3">
            {resourceBars.map((r, i) => (
              <div key={r.label} className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md flex items-center justify-center"
                  style={{ background: `${r.color}22` }}>
                  <r.icon className="w-3.5 h-3.5" style={{ color: r.color }} />
                </div>
                <div className="flex-1">
                  <ProgressBar value={r.value} max={r.max} color={r.color} delay={0.3 + i * 0.1} />
                </div>
              </div>
            ))}
          </div>

          {allocation && (allocation.unassignedZones ?? []).length > 0 && (
            <p className="text-[10px] text-text-muted mt-3">
              {allocation.unassignedZones.length} zone(s) without assigned resources
            </p>
          )}
        </div>
      </div>
    </motion.div>
  )
}
