import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Map, ArrowLeft, Flame } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

export default function NotFoundPage() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const handleBack = () => {
    // Authenticated users → dashboard; guests → login
    navigate(user ? '/app/dashboard' : '/', { replace: true })
  }

  return (
    <main
      className="min-h-screen bg-bg flex flex-col items-center justify-center p-6 text-center"
      role="main"
      aria-label="Page not found"
    >
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative"
      >
        <div className="absolute inset-0 bg-brand-orange/20 blur-[50px] rounded-full" aria-hidden="true" />
        <div className="relative w-24 h-24 rounded-2xl bg-surface border border-surface-border2 flex items-center justify-center mb-8 shadow-panel">
          <Map className="w-10 h-10 text-brand-orange" aria-hidden="true" />
          <Flame className="w-6 h-6 text-red-500 absolute -bottom-2 -right-2 drop-shadow-lg" aria-hidden="true" />
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
      >
        <h1 className="text-6xl font-display font-bold text-text-primary mb-4 tracking-tight">
          404
        </h1>
        <h2 className="text-xl font-semibold text-text-secondary mb-4">
          Off the Grid
        </h2>
        <p className="text-sm text-text-muted max-w-md mx-auto mb-8 leading-relaxed">
          The sector you are trying to reach is not mapped in the ResQNet system. It may have been evacuated or the coordinates are incorrect.
        </p>

        <button
          onClick={handleBack}
          aria-label="Return to home page"
          className="inline-flex items-center gap-2 px-6 py-3 bg-brand-orange hover:bg-brand-orange-light text-white rounded-lg text-sm font-bold tracking-widest uppercase transition-all shadow-orange-glow active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/60"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {user ? 'Return to Dashboard' : 'Return to Login'}
        </button>
      </motion.div>
    </main>
  )
}

