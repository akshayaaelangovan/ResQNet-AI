import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'

interface RiskGaugeProps {
  value: number // 0-100
  size?: number
  strokeWidth?: number
}

export default function RiskGauge({ value = 87, size = 100, strokeWidth = 10 }: RiskGaugeProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  // Show 270 degrees of the circle (from bottom-left to bottom-right)
  const arcLength = circumference * 0.75
  const dashOffset = arcLength - (value / 100) * arcLength

  const circleRef = useRef<SVGCircleElement>(null)

  useEffect(() => {
    if (!circleRef.current) return
    circleRef.current.style.strokeDashoffset = String(arcLength)
    const timer = setTimeout(() => {
      if (circleRef.current) {
        circleRef.current.style.transition = 'stroke-dashoffset 1.8s cubic-bezier(0.22, 1, 0.36, 1)'
        circleRef.current.style.strokeDashoffset = String(dashOffset)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [value, dashOffset, arcLength])

  const getColor = () => {
    if (value >= 80) return '#ef4444'
    if (value >= 60) return '#f59e0b'
    return '#22c55e'
  }

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        style={{ transform: 'rotate(135deg)' }}
      >
        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#2a2a2a"
          strokeWidth={strokeWidth}
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeLinecap="round"
        />
        {/* Fill */}
        <circle
          ref={circleRef}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={getColor()}
          strokeWidth={strokeWidth}
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeLinecap="round"
          style={{
            filter: `drop-shadow(0 0 6px ${getColor()}88)`,
          }}
        />
      </svg>
      {/* Center text */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.span
          className="font-display font-bold leading-none"
          style={{ fontSize: size * 0.28, color: getColor() }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          {value}%
        </motion.span>
      </div>
    </div>
  )
}
