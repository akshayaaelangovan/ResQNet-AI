/**
 * ProtectedRoute — ResQNet
 *
 * Wraps any route that requires authentication.
 * - While Firebase is resolving the persisted session → shows a loading screen.
 * - If no user is authenticated → redirects to /  (login page).
 * - Otherwise → renders the protected content.
 */

import { Navigate, Outlet } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Flame } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'

/* ── Full-screen auth loading screen ────────────────────────────────────── */
function AuthLoadingScreen() {
  return (
    <div
      className="min-h-screen w-screen bg-bg flex flex-col items-center justify-center gap-5"
      role="status"
      aria-label="Checking authentication…"
    >
      {/* Logo */}
      <motion.div
        className="w-16 h-16 rounded-2xl bg-brand-orange flex items-center justify-center"
        animate={{
          boxShadow: [
            '0 0 20px rgba(232,98,42,0.4)',
            '0 0 40px rgba(232,98,42,0.8)',
            '0 0 20px rgba(232,98,42,0.4)',
          ],
        }}
        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        aria-hidden="true"
      >
        <Flame className="w-8 h-8 text-white" strokeWidth={2.5} />
      </motion.div>

      {/* Spinner ring */}
      <motion.div
        className="w-8 h-8 rounded-full border-2 border-brand-orange/20 border-t-brand-orange"
        animate={{ rotate: 360 }}
        transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
        aria-hidden="true"
      />

      <p className="text-[12px] text-text-muted tracking-widest uppercase">
        Verifying session…
      </p>
    </div>
  )
}

/* ── Protected route wrapper ─────────────────────────────────────────────── */
export default function ProtectedRoute() {
  const { user, initialising } = useAuth()

  // Still resolving Firebase persisted session — show loading screen
  if (initialising) return <AuthLoadingScreen />

  // Not authenticated — send to login
  if (!user) return <Navigate to="/" replace />

  // Authenticated — render child routes
  return <Outlet />
}
