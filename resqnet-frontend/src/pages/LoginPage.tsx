import { useState, useId, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Flame, Eye, EyeOff, AlertCircle } from 'lucide-react'
import { validators } from '../hooks/useInteractions'
import { useToast } from '../components/ui/Toast'
import { useAuth } from '../hooks/useAuth'
import GoogleSignInButton, { GoogleAuthErrorBanner } from '../components/GoogleSignInButton'
import Loader from '../components/ui/Loader'

interface FieldErrors { email?: string; password?: string }

const containerVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1, y: 0,
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1], staggerChildren: 0.07 }
  }
}

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } }
}

/* ── Inline error message ── */
function FieldError({ msg, id }: { msg?: string; id?: string }) {
  return (
    <AnimatePresence>
      {msg && (
        <motion.p
          initial={{ opacity: 0, y: -4, height: 0 }}
          animate={{ opacity: 1, y: 0, height: 'auto' }}
          exit={{ opacity: 0, y: -4, height: 0 }}
          transition={{ duration: 0.2 }}
          className="flex items-center gap-1.5 text-[11px] text-red-400 mt-1"
          role="alert"
          id={id}
        >
          <AlertCircle className="w-3 h-3 flex-shrink-0" />
          {msg}
        </motion.p>
      )}
    </AnimatePresence>
  )
}

export default function LoginPage() {
  const emailId  = useId()
  const passId   = useId()

  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [errors,   setErrors]   = useState<FieldErrors>({})
  const [touched,  setTouched]  = useState<Record<string, boolean>>({})
  const [authError, setAuthError] = useState('')

  const navigate = useNavigate()
  const { success, error: toastError } = useToast()
  const { user, initialising, loading, signInWithEmail, authError: fbAuthError, clearAuthError } = useAuth()

  // Redirect if already authenticated
  useEffect(() => {
    if (!initialising && user) {
      navigate('/app/dashboard', { replace: true })
    }
  }, [user, initialising, navigate])

  /* Live validate on blur */
  const validate = (field: 'email' | 'password', value: string) => {
    if (field === 'email')    return validators.email(value)
    if (field === 'password') return validators.minLength(6)(value)
    return ''
  }

  const handleBlur = (field: 'email' | 'password') => {
    setTouched(prev => ({ ...prev, [field]: true }))
    const val = field === 'email' ? email : password
    setErrors(prev => ({ ...prev, [field]: validate(field, val) }))
  }

  /* Full submit validation */
  const validateAll = (): boolean => {
    const emailErr    = validators.email(email)
    const passwordErr = validators.minLength(6)(password)
    setErrors({ email: emailErr, password: passwordErr })
    setTouched({ email: true, password: true })
    return !emailErr && !passwordErr
  }

  const handleAccess = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateAll()) return
    setAuthError('')

    try {
      const appUser = await signInWithEmail(email, password)
      if (appUser) {
        success('Access granted', `Welcome, ${appUser.displayName || 'User'}`)
      }
    } catch (err) {
      toastError('Auth Error', 'Failed to authenticate')
    }
  }

  const handleGoogleSuccess = () => {
    success('Signed in with Google')
  }

  const handleGoogleError = (message: string) => {
    toastError('Google Sign-In failed', message)
  }

  const isSubmitDisabled = loading

  return (
    <div
      className="min-h-screen w-full bg-bg flex flex-col items-center justify-center relative overflow-hidden"
      role="main"
    >
      {/* Background grid */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage: `
            linear-gradient(rgba(232,98,42,0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(232,98,42,0.03) 1px, transparent 1px)
          `,
          backgroundSize: '60px 60px'
        }}
        aria-hidden="true"
      />
      {/* Ambient glow */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(232,98,42,0.06) 0%, transparent 70%)' }}
        aria-hidden="true"
      />

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="relative z-10 w-full max-w-5xl px-4 py-8 flex flex-col lg:flex-row items-center lg:items-start justify-center lg:justify-between gap-8 lg:gap-16"
      >
        {/* Left side: Logo */}
        <div className="flex flex-col items-center lg:items-start text-center lg:text-left max-w-md w-full pt-4 lg:pt-12">
          <motion.div variants={itemVariants} className="flex flex-col items-center lg:items-start mb-4">
          <motion.div
            className="w-16 h-16 rounded-2xl bg-brand-orange flex items-center justify-center mb-5 shadow-orange-glow-lg"
            animate={{ boxShadow: ['0 0 20px rgba(232,98,42,0.4)', '0 0 40px rgba(232,98,42,0.8)', '0 0 20px rgba(232,98,42,0.4)'] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
            aria-hidden="true"
          >
            <Flame className="w-8 h-8 text-white" strokeWidth={2.5} />
          </motion.div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight">
            <span className="text-text-primary">RESQ</span><span className="text-brand-orange">NET</span>
          </h1>
            <p className="text-text-muted text-sm mt-2 tracking-wide text-center lg:text-left">
              Wildfire Prediction &amp; Emergency Response
            </p>
          </motion.div>
        </div>

        {/* Right side: Form / Roles */}
        <div className="w-full max-w-md space-y-4">

        {/* Branded Firebase Google Auth Error Banner */}
        <AnimatePresence>
          {fbAuthError && (
            <GoogleAuthErrorBanner
              message={fbAuthError.message}
              onDismiss={clearAuthError}
            />
          )}
        </AnimatePresence>

        {/* Form */}
        <motion.form
          variants={itemVariants}
          onSubmit={handleAccess}
          className="flex flex-col gap-3"
          noValidate
          aria-label="Login form"
        >
          {/* Email */}
          <div>
            <label htmlFor={emailId} className="sr-only">Email address</label>
            <input
              id={emailId}
              type="email"
              placeholder="Email address"
              value={email}
              onChange={e => {
                setEmail(e.target.value)
                setAuthError('')
                if (touched.email) setErrors(prev => ({ ...prev, email: validate('email', e.target.value) }))
              }}
              onBlur={() => handleBlur('email')}
              className={`input-field ${touched.email && errors.email ? 'border-red-500/60 focus:border-red-500/60' : ''}`}
              aria-describedby={errors.email ? `${emailId}-err` : undefined}
              aria-invalid={!!errors.email}
              autoComplete="email"
              disabled={loading}
            />
            <FieldError id={`${emailId}-err`} msg={touched.email ? errors.email : undefined} />
          </div>

          {/* Password */}
          <div>
            <label htmlFor={passId} className="sr-only">Password</label>
            <div className="relative">
              <input
                id={passId}
                type={showPass ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={e => {
                  setPassword(e.target.value)
                  setAuthError('')
                  if (touched.password) setErrors(prev => ({ ...prev, password: validate('password', e.target.value) }))
                }}
                onBlur={() => handleBlur('password')}
                className={`input-field pr-10 ${touched.password && errors.password ? 'border-red-500/60 focus:border-red-500/60' : ''}`}
                aria-describedby={errors.password ? `${passId}-err` : undefined}
                aria-invalid={!!errors.password}
                autoComplete="current-password"
                disabled={loading}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary transition-colors"
                onClick={() => setShowPass(s => !s)}
                tabIndex={-1}
                aria-label={showPass ? 'Hide password' : 'Show password'}
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <FieldError id={`${passId}-err`} msg={touched.password ? errors.password : undefined} />
          </div>

          {/* Auth error */}
          <AnimatePresence>
            {authError && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/30"
                role="alert"
              >
                <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                <p className="text-[11px] text-red-300">{authError}</p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Submit */}
          <motion.button
            type="submit"
            disabled={isSubmitDisabled}
            className="btn-primary relative overflow-hidden disabled:opacity-60 disabled:cursor-not-allowed"
            whileHover={!isSubmitDisabled ? { scale: 1.01 } : {}}
            whileTap={!isSubmitDisabled ? { scale: 0.98 } : {}}
            aria-busy={loading}
            aria-label="Access command center"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <Loader size="sm" color="white" />
                Authenticating...
              </span>
            ) : (
              'ACCESS COMMAND CENTER'
            )}
          </motion.button>

          {/* Google Sign-in Branded Button */}
          <GoogleSignInButton
            onSuccess={handleGoogleSuccess}
            onError={handleGoogleError}
            disabled={loading}
          />
        </motion.form>

          {/* Footer */}
          <motion.p variants={itemVariants} className="text-center text-[11px] text-text-disabled mt-6">
            Authorized personnel only · ResQNet v2.4.1
          </motion.p>
        </div>
      </motion.div>
    </div>
  )
}
