import { motion } from 'framer-motion'

interface ProgressBarProps {
  value: number    // current
  max: number      // maximum
  color?: string
  height?: number
  showLabel?: boolean
  label?: string
  delay?: number
}

export default function ProgressBar({
  value,
  max,
  color = '#e8622a',
  height = 6,
  showLabel = true,
  label,
  delay = 0
}: ProgressBarProps) {
  const pct = Math.min((value / max) * 100, 100)

  const getBarColor = () => {
    if (color) return color
    if (pct >= 80) return '#22c55e'
    if (pct >= 50) return '#f59e0b'
    return '#ef4444'
  }

  return (
    <div 
      className="w-full"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={label || 'Progress'}
    >
      {showLabel && (
        <div className="flex justify-between items-center mb-1">
          {label && <span className="text-xs text-text-secondary">{label}</span>}
          <span className="text-xs text-text-muted ml-auto">{value}/{max}</span>
        </div>
      )}
      <div
        className="w-full rounded-full overflow-hidden"
        style={{ height, background: '#2a2a2a' }}
      >
        <motion.div
          className="h-full rounded-full"
          style={{ background: getBarColor() }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1.2, delay, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </div>
  )
}
