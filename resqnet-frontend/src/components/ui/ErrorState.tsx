import { AlertTriangle, RefreshCw } from 'lucide-react'
import { motion } from 'framer-motion'

interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
  className?: string
}

export default function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  className = ''
}: ErrorStateProps) {
  return (
    <motion.div
      className={`flex flex-col items-center justify-center text-center p-6 bg-red-500/5 border border-red-500/20 rounded-xl ${className}`}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
    >
      <AlertTriangle className="w-10 h-10 text-red-400 mb-3" />
      <h3 className="text-sm font-bold text-red-400 uppercase tracking-wide mb-1">
        {title}
      </h3>
      <p className="text-xs text-text-muted max-w-sm mb-4">
        {message}
      </p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="flex items-center gap-2 px-4 py-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 rounded-lg text-xs font-semibold transition-colors focus:outline-none focus:ring-1 focus:ring-red-500/50"
        >
          <RefreshCw className="w-3 h-3" />
          Try Again
        </button>
      )}
    </motion.div>
  )
}
