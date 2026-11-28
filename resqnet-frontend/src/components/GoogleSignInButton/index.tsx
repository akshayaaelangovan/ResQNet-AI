/**
 * GoogleSignInButton — ResQNet
 *
 * Implements the Google Sign-In button following Google's branding guidelines:
 * https://developers.google.com/identity/branding-guidelines
 *
 * Props:
 *   onSuccess  — called with the AppUser after a successful sign-in
 *   onError    — called with the AuthServiceError if sign-in fails
 *   disabled   — externally disable the button (e.g. when the form is submitting)
 *   variant    — 'full' (icon + text) or 'icon' (icon only)
 *   className  — extra classes for the outer wrapper
 */

import { useCallback, useId } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { AlertCircle, X } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import type { AppUser } from '../../services/authService'

/* ── Official Google "G" SVG ─────────────────────────────────────────────── */
function GoogleLogo({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58Z"
      />
    </svg>
  )
}

/* ── Spinner ─────────────────────────────────────────────────────────────── */
function Spinner() {
  return (
    <motion.span
      className="inline-block w-[18px] h-[18px] border-2 border-white/30 border-t-white rounded-full"
      animate={{ rotate: 360 }}
      transition={{ duration: 0.75, repeat: Infinity, ease: 'linear' }}
      aria-hidden="true"
    />
  )
}

/* ── Error banner ────────────────────────────────────────────────────────── */
export function GoogleAuthErrorBanner({
  message,
  onDismiss,
}: {
  message: string
  onDismiss: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6, height: 0 }}
      animate={{ opacity: 1, y: 0, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/30 overflow-hidden"
      role="alert"
      aria-live="assertive"
    >
      <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
      <p className="text-[11px] text-red-300 flex-1 leading-relaxed">{message}</p>
      <button
        onClick={onDismiss}
        className="p-0.5 rounded text-red-400/60 hover:text-red-400 transition-colors flex-shrink-0"
        aria-label="Dismiss error"
      >
        <X className="w-3 h-3" />
      </button>
    </motion.div>
  )
}

/* ── Main component ──────────────────────────────────────────────────────── */
interface GoogleSignInButtonProps {
  onSuccess?: (user: AppUser) => void
  onError?:   (message: string) => void
  disabled?:  boolean
  variant?:   'full' | 'icon'
  className?: string
  /** Label shown inside the button (default: "Continue with Google") */
  label?:     string
}

export default function GoogleSignInButton({
  onSuccess,
  onError,
  disabled  = false,
  variant   = 'full',
  className = '',
  label     = 'Continue with Google',
}: GoogleSignInButtonProps) {
  const btnId = useId()
  const { signInWithGoogle, loading, authError, clearAuthError } = useAuth()

  const handleClick = useCallback(async () => {
    clearAuthError()
    const user = await signInWithGoogle()
    if (user) {
      onSuccess?.(user)
    } else if (authError) {
      // authError is set inside AuthContext; notify parent too
      onError?.(authError.message)
    }
  }, [signInWithGoogle, clearAuthError, onSuccess, onError, authError])

  const isDisabled = disabled || loading

  if (variant === 'icon') {
    return (
      <motion.button
        id={btnId}
        type="button"
        onClick={handleClick}
        disabled={isDisabled}
        aria-label="Sign in with Google"
        aria-busy={loading}
        className={`
          inline-flex items-center justify-center w-10 h-10 rounded-lg
          bg-white border border-[#dadce0] shadow-sm
          hover:shadow-md hover:bg-[#f8f8f8]
          disabled:opacity-50 disabled:cursor-not-allowed
          focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4285F4]/60
          transition-all duration-200
          ${className}
        `}
        whileHover={!isDisabled ? { scale: 1.03 } : {}}
        whileTap={!isDisabled ? { scale: 0.97 } : {}}
      >
        {loading ? <Spinner /> : <GoogleLogo size={18} />}
      </motion.button>
    )
  }

  return (
    <motion.button
      id={btnId}
      type="button"
      onClick={handleClick}
      disabled={isDisabled}
      aria-label={label}
      aria-busy={loading}
      className={`
        w-full flex items-center justify-center gap-3 px-4 py-3 rounded-lg
        bg-white border border-[#dadce0] shadow-sm
        hover:shadow-md hover:bg-[#f8f8f8]
        disabled:opacity-50 disabled:cursor-not-allowed
        focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4285F4]/60
        transition-all duration-200
        ${className}
      `}
      whileHover={!isDisabled ? { scale: 1.01, y: -1 } : {}}
      whileTap={!isDisabled ? { scale: 0.98 } : {}}
    >
      {/* Branded icon container */}
      <span className="flex items-center justify-center w-5 h-5 flex-shrink-0">
        {loading ? <Spinner /> : <GoogleLogo size={18} />}
      </span>

      {/* Google-branded text: Roboto font, #3c4043 colour per spec */}
      <span
        className="text-sm font-medium tracking-[0.01em] leading-none select-none"
        style={{ fontFamily: "'Roboto', 'Google Sans', sans-serif", color: '#3c4043' }}
      >
        {loading ? 'Signing in...' : label}
      </span>
    </motion.button>
  )
}
