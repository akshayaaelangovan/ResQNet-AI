import { useState, memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Clock } from 'lucide-react'

const timeSteps = ['Now', '+15m', '+30m', '+45m', '+60m']

const SpreadTimeline = memo(function SpreadTimeline() {
  const [activeStep, setActiveStep] = useState(0)

  return (
    <div className="flex items-center gap-0 h-10 bg-bg-secondary border-t border-surface-border relative select-none">
      {/* Clock icon */}
      <div className="px-2 sm:px-3 flex-shrink-0">
        <Clock className="w-3.5 h-3.5 text-text-muted" />
      </div>

      {/* Steps */}
      <div className="flex-1 flex items-stretch" role="tablist" aria-label="Timeline steps">
        {timeSteps.map((step, i) => (
          <motion.button
            key={step}
            role="tab"
            aria-selected={i === activeStep}
            onClick={() => setActiveStep(i)}
            className={`
              flex-1 flex items-center justify-center text-[11px] font-semibold tracking-wide uppercase transition-colors relative
              ${i === activeStep
                ? 'text-white bg-brand-orange/80'
                : 'text-text-muted hover:text-text-secondary hover:bg-surface-hover'
              }
            `}
            whileTap={{ scale: 0.97 }}
          >
            {step}
            {i === activeStep && (
              <motion.div
                layoutId="timeline-indicator"
                className="absolute inset-0 bg-brand-orange/80 -z-10 rounded-sm"
                transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }}
              />
            )}
          </motion.button>
        ))}
      </div>

      {/* Label */}
      <div className="px-3 flex-shrink-0 hidden md:block">
        <span className="text-[10px] font-bold tracking-widest text-text-muted uppercase">Spread Timeline</span>
      </div>
    </div>
  )
})

export default SpreadTimeline
