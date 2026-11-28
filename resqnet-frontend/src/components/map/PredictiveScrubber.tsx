import { useState, useRef, useCallback, useEffect, memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Play, Pause, SkipBack, SkipForward,
  Rewind, FastForward, Clock, Zap
} from 'lucide-react'
import { runSimulation } from '../../lib/api'

const TIME_MARKERS = [
  { label: '−2h', value: -120, type: 'past' as const },
  { label: '−1h', value: -60,  type: 'past' as const },
  { label: '−30m', value: -30, type: 'past' as const },
  { label: 'Now',  value: 0,   type: 'now'  as const },
  { label: '+15m', value: 15,  type: 'future' as const },
  { label: '+30m', value: 30,  type: 'future' as const },
  { label: '+45m', value: 45,  type: 'future' as const },
  { label: '+60m', value: 60,  type: 'future' as const },
]

// Map marker value → index (0 = -120, 7 = +60)
const MIN_VAL = -120
const MAX_VAL = 60
const RANGE = MAX_VAL - MIN_VAL

interface Props {
  onChange?: (minutes: number) => void
}

const SPEED_OPTIONS = [0.5, 1, 2, 4]
const SPEED_LABELS  = ['0.5×', '1×', '2×', '4×']

const PredictiveScrubber = memo(function PredictiveScrubber({ onChange }: Props) {
  const [currentValue, setCurrentValue] = useState(0) // minutes from now
  const [playing, setPlaying] = useState(false)
  const [speedIdx, setSpeedIdx] = useState(1) // default 1×
  const [dragging, setDragging] = useState(false)
  const [simRunning, setSimRunning] = useState(false)
  const trackRef = useRef<HTMLDivElement>(null)
  const playTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const simDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Trigger a backend simulation when scrubber moves into the future
  const triggerSimulation = useCallback((minutes: number) => {
    if (minutes <= 0) return // past / now — no prediction needed
    if (simDebounceRef.current) clearTimeout(simDebounceRef.current)
    simDebounceRef.current = setTimeout(async () => {
      const steps = Math.max(5, Math.min(60, Math.round(minutes / 2)))
      setSimRunning(true)
      try {
        await runSimulation({ steps })
      } catch {
        // silent — canvas keeps rendering with cached data
      } finally {
        setSimRunning(false)
      }
    }, 600)
  }, [])

  const pct = ((currentValue - MIN_VAL) / RANGE) * 100

  const isPast   = currentValue < 0
  const isFuture = currentValue > 0
  const isNow    = currentValue === 0

  const handleTrackClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!trackRef.current) return
    const rect = trackRef.current.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const val = Math.round(MIN_VAL + ratio * RANGE)
    setCurrentValue(val)
    onChange?.(val)
    triggerSimulation(val)
  }, [onChange, triggerSimulation])

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!dragging || !trackRef.current) return
    const rect = trackRef.current.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const val = Math.round(MIN_VAL + ratio * RANGE)
    setCurrentValue(val)
    onChange?.(val)
    triggerSimulation(val)
  }, [dragging, onChange, triggerSimulation])

  const stopDrag = useCallback(() => setDragging(false), [])

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup',   stopDrag)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup',   stopDrag)
    }
  }, [handleMouseMove, stopDrag])

  // Playback tick
  useEffect(() => {
    if (!playing) {
      if (playTimerRef.current) clearInterval(playTimerRef.current)
      return
    }
    const tickMs = 200
    const minutesPerTick = SPEED_OPTIONS[speedIdx] * 2 // 2 min per real second at 1×
    playTimerRef.current = setInterval(() => {
      setCurrentValue(prev => {
        const next = prev + minutesPerTick
        if (next > MAX_VAL) { setPlaying(false); return MAX_VAL }
        onChange?.(next)
        return next
      })
    }, tickMs)
    return () => { if (playTimerRef.current) clearInterval(playTimerRef.current) }
  }, [playing, speedIdx, onChange])

  const jump = (delta: number) => {
    setCurrentValue(v => Math.max(MIN_VAL, Math.min(MAX_VAL, v + delta)))
    onChange?.(Math.max(MIN_VAL, Math.min(MAX_VAL, currentValue + delta)))
  }

  const formatLabel = (v: number) => {
    if (v === 0) return 'NOW'
    if (v > 0) return `+${v}m (AI PRED)`
    return `${v}m`
  }

  return (
    <div className="flex flex-col bg-bg-secondary border-t border-surface-border select-none" style={{ minHeight: '64px' }}>
      {/* ── Top row: time label + controls ─────────────── */}
      <div className="flex items-center gap-2 px-3 py-1.5">
        {/* Time label */}
        <div className="flex items-center gap-1.5 min-w-[90px]">
          <Clock className="w-3 h-3 text-text-muted flex-shrink-0" aria-hidden="true" />
          <AnimatePresence mode="wait">
            <motion.span
              key={currentValue}
              className={`text-[11px] font-bold font-mono tracking-wide ${
                isFuture ? 'text-brand-orange' : isPast ? 'text-blue-400' : 'text-green-400'
              }`}
              initial={{ y: -4, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 4, opacity: 0 }}
              transition={{ duration: 0.12 }}
              aria-live="polite"
              aria-label={`Timeline: ${formatLabel(currentValue)}`}
            >
              {formatLabel(currentValue)}
            </motion.span>
          </AnimatePresence>
          {isFuture && (
            <motion.div
              className={`flex items-center gap-0.5 px-1 py-0.5 rounded ${simRunning ? 'bg-amber-500/20' : 'bg-brand-orange/20'}`}
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
            >
              {simRunning
                ? <motion.div className="w-2.5 h-2.5 border-2 border-brand-orange/40 border-t-brand-orange rounded-full" animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }} />
                : <Zap className="w-2.5 h-2.5 text-brand-orange" />
              }
              <span className="text-[8px] font-bold text-brand-orange uppercase tracking-wider">{simRunning ? '...' : 'AI'}</span>
            </motion.div>
          )}
        </div>

        {/* Transport controls */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            className="p-1 rounded hover:bg-surface-hover text-text-muted hover:text-text-primary transition-colors"
            onClick={() => jump(-30)}
            aria-label="Jump back 30 minutes"
            title="−30m"
          >
            <Rewind className="w-3.5 h-3.5" />
          </button>
          <button
            className="p-1 rounded hover:bg-surface-hover text-text-muted hover:text-text-primary transition-colors"
            onClick={() => jump(-15)}
            aria-label="Jump back 15 minutes"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          {/* Play/Pause */}
          <motion.button
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
              playing
                ? 'bg-brand-orange text-white'
                : 'bg-surface border border-surface-border text-text-secondary hover:text-text-primary hover:bg-surface-hover'
            }`}
            whileTap={{ scale: 0.9 }}
            onClick={() => setPlaying(p => !p)}
            aria-label={playing ? 'Pause playback' : 'Play timeline'}
          >
            {playing
              ? <Pause className="w-3.5 h-3.5" />
              : <Play className="w-3.5 h-3.5 ml-0.5" />
            }
          </motion.button>

          <button
            className="p-1 rounded hover:bg-surface-hover text-text-muted hover:text-text-primary transition-colors"
            onClick={() => jump(15)}
            aria-label="Jump forward 15 minutes"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <button
            className="p-1 rounded hover:bg-surface-hover text-text-muted hover:text-text-primary transition-colors"
            onClick={() => jump(30)}
            aria-label="Jump forward 30 minutes"
            title="+30m"
          >
            <FastForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Speed selector */}
        <div className="flex items-center gap-0.5 ml-1 flex-shrink-0">
          {SPEED_LABELS.map((label, i) => (
            <button
              key={label}
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors ${
                i === speedIdx
                  ? 'bg-brand-orange/20 text-brand-orange'
                  : 'text-text-muted hover:text-text-primary'
              }`}
              onClick={() => setSpeedIdx(i)}
              aria-pressed={i === speedIdx}
              aria-label={`Set speed ${label}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1" />

        {/* Label */}
        <span className="text-[10px] font-bold tracking-widest text-text-muted uppercase hidden md:block">
          Spread Timeline
        </span>
      </div>

      {/* ── Track ─────────────────────────────────────── */}
      <div className="relative px-3 pb-2">
        {/* Track background */}
        <div
          ref={trackRef}
          className="relative h-2 rounded-full bg-surface cursor-pointer"
          onClick={handleTrackClick}
          role="slider"
          aria-valuemin={MIN_VAL}
          aria-valuemax={MAX_VAL}
          aria-valuenow={currentValue}
          aria-label="Timeline scrubber"
        >
          {/* Past fill (blue) */}
          {pct > 0 && pct <= 50 && (
            <div
              className="absolute left-0 top-0 bottom-0 rounded-l-full bg-blue-500/50"
              style={{ width: `${pct}%` }}
            />
          )}
          {/* Future fill (orange) */}
          {pct > 50 && (
            <>
              <div className="absolute left-0 top-0 bottom-0 rounded-l-full bg-blue-500/50" style={{ width: '50%' }} />
              <div
                className="absolute top-0 bottom-0 bg-brand-orange/60"
                style={{ left: '50%', width: `${pct - 50}%` }}
              />
            </>
          )}

          {/* "Now" marker */}
          <div className="absolute top-0 bottom-0 w-px bg-green-400/80" style={{ left: '50%' }}>
            <div className="absolute -top-0.5 -left-1 w-2 h-2 rounded-full bg-green-400" />
          </div>

          {/* Thumb */}
          <motion.div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full border-2 border-white shadow-panel cursor-grab active:cursor-grabbing"
            style={{
              left: `${pct}%`,
              backgroundColor: isFuture ? '#e8622a' : isPast ? '#3b82f6' : '#22c55e',
            }}
            whileHover={{ scale: 1.2 }}
            whileTap={{ scale: 1.1 }}
            onMouseDown={() => setDragging(true)}
            animate={{ left: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          />
        </div>

        {/* Time markers */}
        <div className="relative mt-1 flex items-center" style={{ height: '14px' }}>
          {TIME_MARKERS.map(m => {
            const pos = ((m.value - MIN_VAL) / RANGE) * 100
            return (
              <div
                key={m.value}
                className="absolute flex flex-col items-center"
                style={{ left: `${pos}%`, transform: 'translateX(-50%)' }}
              >
                <button
                  className={`text-[9px] font-semibold transition-colors leading-none ${
                    currentValue === m.value
                      ? m.type === 'future' ? 'text-brand-orange' : m.type === 'now' ? 'text-green-400' : 'text-blue-400'
                      : 'text-text-disabled hover:text-text-muted'
                  }`}
                  onClick={() => { setCurrentValue(m.value); onChange?.(m.value) }}
                  aria-label={`Jump to ${m.label}`}
                >
                  {m.label}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
})

export default PredictiveScrubber
