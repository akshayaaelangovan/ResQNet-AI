import { ReactNode } from 'react'
import { motion } from 'framer-motion'

interface EmptyStateProps {
  icon: ReactNode
  title: string
  description: string
  action?: {
    label: string
    onClick: () => void
  }
  className?: string
}

export default function EmptyState({ icon, title, description, action, className = '' }: EmptyStateProps) {
  return (
    <motion.div
      className={`flex flex-col items-center justify-center text-center p-8 w-full ${className}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="w-16 h-16 rounded-full bg-surface-hover flex items-center justify-center mb-4 text-text-muted">
        {icon}
      </div>
      <h3 className="text-lg font-display font-bold text-text-primary mb-2">
        {title}
      </h3>
      <p className="text-sm text-text-secondary max-w-sm mx-auto mb-6">
        {description}
      </p>
      {action && (
        <button
          onClick={action.onClick}
          className="px-6 py-2.5 bg-surface border border-surface-border2 rounded-lg text-sm font-semibold text-text-primary hover:bg-surface-hover hover:border-surface-border transition-colors"
        >
          {action.label}
        </button>
      )}
    </motion.div>
  )
}
