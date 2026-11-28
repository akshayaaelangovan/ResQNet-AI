interface SkeletonProps {
  width?: string | number
  height?: string | number
  className?: string
  rounded?: 'sm' | 'md' | 'lg' | 'full' | 'none'
}

const roundedMap = {
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-lg',
  full: 'rounded-full',
  none: 'rounded-none',
}

export default function Skeleton({
  width = '100%',
  height = '100%',
  className = '',
  rounded = 'md',
}: SkeletonProps) {
  return (
    <div
      className={`shimmer bg-surface-border ${roundedMap[rounded]} ${className}`}
      style={{ width, height }}
      aria-hidden="true"
    />
  )
}
