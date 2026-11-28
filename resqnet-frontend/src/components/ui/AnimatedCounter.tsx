import { useEffect, useState } from 'react'

interface AnimatedCounterProps {
  target: number
  duration?: number
  decimals?: number
  prefix?: string
  suffix?: string
  className?: string
}

export default function AnimatedCounter({
  target,
  duration = 1200,
  decimals = 0,
  prefix = '',
  suffix = '',
  className = ''
}: AnimatedCounterProps) {
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    let startTime: number
    let animFrame: number

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp
      const elapsed = timestamp - startTime
      const progress = Math.min(elapsed / duration, 1)
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3)
      setCurrent(eased * target)
      if (progress < 1) {
        animFrame = requestAnimationFrame(animate)
      }
    }

    const delay = setTimeout(() => {
      animFrame = requestAnimationFrame(animate)
    }, 300)

    return () => {
      clearTimeout(delay)
      cancelAnimationFrame(animFrame)
    }
  }, [target, duration])

  return (
    <span className={className}>
      {prefix}{current.toFixed(decimals)}{suffix}
    </span>
  )
}
