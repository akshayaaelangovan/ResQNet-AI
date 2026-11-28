import { useState, useId } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  User, Mail, Phone, Shield, LogOut, Edit3, Save,
  X, Activity, Clock, MapPin, Flame, CheckCircle,
  Key, Globe, Camera, AlertCircle, Zap
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../components/ui/Toast'

const ROLE_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  fire:     { label: 'Fire Department',     color: '#e8622a', bg: '#e8622a22' },
  forest:   { label: 'Forest Department',   color: '#22c55e', bg: '#22c55e22' },
  disaster: { label: 'Disaster Management', color: '#f59e0b', bg: '#f59e0b22' },
  citizen:  { label: 'Citizen',             color: '#8b5cf6', bg: '#8b5cf622' },
  google:   { label: 'Google Account',      color: '#3b82f6', bg: '#3b82f622' },
  demo:     { label: 'Demo User',           color: '#6b7280', bg: '#6b728022' },
}

function getRoleFromEmail(email: string): string {
  if (email.includes('fire'))     return 'fire'
  if (email.includes('forest'))   return 'forest'
  if (email.includes('disaster')) return 'disaster'
  if (email.includes('citizen'))  return 'citizen'
  return 'demo'
}

const ACTIVITY_FEED = [
  { id: 1, action: 'Acknowledged INC-001 — Forest Grid D-7', time: '16:04', icon: Flame,        color: '#e8622a' },
  { id: 2, action: 'Marked Route R-02 as Cleared',           time: '15:38', icon: CheckCircle,  color: '#22c55e' },
  { id: 3, action: 'Dispatched 3 fire trucks to Sector Alpha', time: '14:55', icon: Zap,        color: '#f59e0b' },
  { id: 4, action: 'Updated evacuation route R-01',           time: '14:30', icon: MapPin,       color: '#8b5cf6' },
  { id: 5, action: 'Logged into ResQNet Command Center',      time: '14:10', icon: Key,          color: '#3b82f6' },
]

export default function ProfilePage() {
  const { user, signOut } = useAuth()
  const { success, info, error: toastError } = useToast()
  const navigate = useNavigate()

  const nameId  = useId()
  const phoneId = useId()

  const [editing,  setEditing]  = useState(false)
  const [saving,   setSaving]   = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const derivedRole = user?.provider === 'google'
    ? 'google'
    : getRoleFromEmail(user?.email ?? '')

  const roleInfo = ROLE_LABELS[derivedRole] ?? ROLE_LABELS.demo

  const [formName,  setFormName]  = useState(user?.displayName ?? 'Incident Commander')
  const [formPhone, setFormPhone] = useState('+91 98765 43210')
  const [nameError, setNameError] = useState('')

  const initials = (user?.displayName ?? 'IC')
    .split(' ')
    .map(w => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const handleSave = async () => {
    if (!formName.trim()) { setNameError('Name is required'); return }
    setNameError('')
    setSaving(true)
    await new Promise(r => setTimeout(r, 800))
    setSaving(false)
    setEditing(false)
    success('Profile updated', 'Your information has been saved.')
  }

  const handleCancel = () => {
    setFormName(user?.displayName ?? 'Incident Commander')
    setNameError('')
    setEditing(false)
  }

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await signOut()
      success('Signed out', 'Come back soon.')
      navigate('/')
    } catch {
      toastError('Sign-out failed', 'Please try again.')
      setSigningOut(false)
    }
  }

  return (
    <motion.div
      className="h-full overflow-y-auto p-5 space-y-5"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      {/* Header */}
      <div className="flex items-center gap-3">
        <User className="w-5 h-5 text-brand-orange" aria-hidden="true" />
        <h1 className="font-display font-bold text-sm tracking-[0.1em] uppercase text-text-primary">
          My Profile
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 max-w-5xl">
        {/* ── Left: Avatar + quick info ── */}
        <motion.div
          className="lg:col-span-1 space-y-4"
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
        >
          {/* Avatar card */}
          <div className="panel-card flex flex-col items-center gap-4 py-6">
            <div className="relative group">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-full object-cover border-2 border-brand-orange/30"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <div
                  className="w-20 h-20 rounded-full flex items-center justify-center font-display font-bold text-2xl text-white border-2 border-brand-orange/30"
                  style={{ background: 'linear-gradient(135deg, #c4501f, #e8622a)' }}
                  aria-label="User avatar"
                >
                  {initials}
                </div>
              )}
              <button
                className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-brand-orange flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity focus:opacity-100 focus:outline-none"
                onClick={() => info('Avatar change', 'Coming soon — Google profile picture sync.')}
                aria-label="Change profile picture"
                title="Change avatar"
              >
                <Camera className="w-3.5 h-3.5 text-white" />
              </button>
            </div>

            <div className="text-center">
              <p className="font-semibold text-text-primary text-base">
                {user?.displayName ?? 'Incident Commander'}
              </p>
              <p className="text-[11px] text-text-muted mt-0.5">{user?.email}</p>
            </div>

            {/* Role badge */}
            <div
              className="flex items-center gap-2 px-3 py-1.5 rounded-full border"
              style={{ borderColor: `${roleInfo.color}40`, background: roleInfo.bg }}
            >
              <div className="w-1.5 h-1.5 rounded-full" style={{ background: roleInfo.color }} aria-hidden="true" />
              <span className="text-[11px] font-semibold" style={{ color: roleInfo.color }}>
                {roleInfo.label}
              </span>
            </div>

            {/* Auth provider */}
            <div className="flex items-center gap-2 text-[10px] text-text-muted">
              <Key className="w-3 h-3" aria-hidden="true" />
              <span>
                {user?.provider === 'google' ? 'Google OAuth' : user?.provider === 'demo' ? 'Demo Session' : 'Password Auth'}
              </span>
              <span className="text-green-400 flex items-center gap-1">
                <CheckCircle className="w-3 h-3" />
                Verified
              </span>
            </div>
          </div>

          {/* Session info */}
          <div className="panel-card space-y-3">
            <p className="section-label">Session Info</p>
            {[
              { label: 'Auth Method',   value: user?.provider === 'google' ? 'Google Sign-In' : 'Demo Access', icon: Shield },
              { label: 'Region',        value: 'Uttarakhand, IN',   icon: Globe      },
              { label: 'Session Start', value: 'Today, 14:10 IST',  icon: Clock      },
              { label: 'Last Activity', value: '2 minutes ago',     icon: Activity   },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-surface flex items-center justify-center flex-shrink-0">
                  <item.icon className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-text-muted">{item.label}</p>
                  <p className="text-xs text-text-primary truncate">{item.value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Sign out */}
          <motion.button
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-red-500/30 bg-red-500/5 text-red-400 text-sm font-semibold hover:bg-red-500/10 transition-colors disabled:opacity-50"
            onClick={handleSignOut}
            disabled={signingOut}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.97 }}
            aria-label="Sign out of ResQNet"
            aria-busy={signingOut}
          >
            {signingOut ? (
              <>
                <motion.div
                  className="w-4 h-4 border-2 border-red-400/30 border-t-red-400 rounded-full"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                  aria-hidden="true"
                />
                Signing out...
              </>
            ) : (
              <>
                <LogOut className="w-4 h-4" aria-hidden="true" />
                Sign Out
              </>
            )}
          </motion.button>
        </motion.div>

        {/* ── Right: Edit form + activity ── */}
        <motion.div
          className="lg:col-span-2 space-y-5"
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.15 }}
        >
          {/* Profile form */}
          <div className="panel-card">
            <div className="flex items-center justify-between mb-5">
              <p className="section-label">Profile Information</p>
              {!editing ? (
                <motion.button
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-surface-border text-[11px] text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors"
                  onClick={() => setEditing(true)}
                  whileTap={{ scale: 0.96 }}
                  aria-label="Edit profile"
                >
                  <Edit3 className="w-3 h-3" aria-hidden="true" />
                  Edit
                </motion.button>
              ) : (
                <div className="flex items-center gap-2">
                  <motion.button
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-orange text-white text-[11px] font-semibold hover:bg-brand-orange-light transition-colors disabled:opacity-60"
                    onClick={handleSave}
                    disabled={saving}
                    whileTap={{ scale: 0.96 }}
                    aria-label="Save profile changes"
                    aria-busy={saving}
                  >
                    {saving ? (
                      <motion.div
                        className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                        aria-hidden="true"
                      />
                    ) : (
                      <Save className="w-3 h-3" aria-hidden="true" />
                    )}
                    {saving ? 'Saving…' : 'Save'}
                  </motion.button>
                  <button
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-surface-border text-[11px] text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors"
                    onClick={handleCancel}
                    aria-label="Cancel editing"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Display Name */}
              <div>
                <label htmlFor={nameId} className="text-[11px] text-text-muted font-medium block mb-1.5">
                  Display Name
                </label>
                {editing ? (
                  <>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-muted pointer-events-none" aria-hidden="true" />
                      <input
                        id={nameId}
                        type="text"
                        value={formName}
                        onChange={e => { setFormName(e.target.value); if (nameError) setNameError('') }}
                        className={`input-field pl-9 ${nameError ? 'border-red-500/60' : ''}`}
                        autoComplete="name"
                        aria-invalid={!!nameError}
                        aria-describedby={nameError ? `${nameId}-err` : undefined}
                      />
                    </div>
                    <AnimatePresence>
                      {nameError && (
                        <motion.p
                          id={`${nameId}-err`}
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="flex items-center gap-1 text-[11px] text-red-400 mt-1"
                          role="alert"
                        >
                          <AlertCircle className="w-3 h-3" />
                          {nameError}
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </>
                ) : (
                  <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-surface border border-surface-border">
                    <User className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
                    <span className="text-sm text-text-primary">{user?.displayName ?? 'Incident Commander'}</span>
                  </div>
                )}
              </div>

              {/* Email (read-only) */}
              <div>
                <label className="text-[11px] text-text-muted font-medium block mb-1.5">
                  Email Address
                  <span className="ml-1.5 text-[9px] text-text-muted/60 normal-case">(read-only)</span>
                </label>
                <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-surface border border-surface-border opacity-70">
                  <Mail className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
                  <span className="text-sm text-text-secondary truncate">{user?.email ?? 'ic@resqnet.in'}</span>
                </div>
              </div>

              {/* Phone */}
              <div>
                <label htmlFor={phoneId} className="text-[11px] text-text-muted font-medium block mb-1.5">
                  Phone Number
                </label>
                {editing ? (
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-muted pointer-events-none" aria-hidden="true" />
                    <input
                      id={phoneId}
                      type="tel"
                      value={formPhone}
                      onChange={e => setFormPhone(e.target.value)}
                      className="input-field pl-9"
                      autoComplete="tel"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-surface border border-surface-border">
                    <Phone className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
                    <span className="text-sm text-text-primary">{formPhone}</span>
                  </div>
                )}
              </div>

              {/* Role (read-only) */}
              <div>
                <label className="text-[11px] text-text-muted font-medium block mb-1.5">
                  Role
                  <span className="ml-1.5 text-[9px] text-text-muted/60 normal-case">(set at login)</span>
                </label>
                <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-surface border border-surface-border opacity-70">
                  <Shield className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
                  <span className="text-sm text-text-secondary">{roleInfo.label}</span>
                </div>
              </div>

              {/* UID */}
              <div className="md:col-span-2">
                <label className="text-[11px] text-text-muted font-medium block mb-1.5">
                  User ID
                  <span className="ml-1.5 text-[9px] text-text-muted/60 normal-case">(system)</span>
                </label>
                <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-surface border border-surface-border opacity-60">
                  <Key className="w-3.5 h-3.5 text-text-muted" aria-hidden="true" />
                  <span className="text-[11px] text-text-muted font-mono truncate">{user?.uid ?? 'uid-unknown'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-4" role="list" aria-label="Profile statistics">
            {[
              { label: 'Incidents Handled',  value: 47,  color: '#e8622a' },
              { label: 'Alerts Reviewed',    value: 128, color: '#f59e0b' },
              { label: 'Active Days',        value: 12,  color: '#22c55e' },
            ].map((s, i) => (
              <motion.div
                key={s.label}
                role="listitem"
                className="panel-card text-center"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 + i * 0.07 }}
              >
                <p className="font-display font-bold text-3xl" style={{ color: s.color }}>
                  {s.value}
                </p>
                <p className="text-[10px] text-text-muted mt-1">{s.label}</p>
              </motion.div>
            ))}
          </div>

          {/* Activity Feed */}
          <div className="panel-card">
            <div className="flex items-center justify-between mb-4">
              <p className="section-label">Recent Activity</p>
              <div className="flex items-center gap-1.5" aria-live="polite">
                <motion.div
                  className="w-1.5 h-1.5 rounded-full bg-green-500"
                  animate={{ opacity: [1, 0.3, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  aria-hidden="true"
                />
                <span className="text-[10px] text-green-400">Live</span>
              </div>
            </div>

            <div className="space-y-0" role="feed" aria-label="Activity log">
              {ACTIVITY_FEED.map((item, i) => (
                <motion.div
                  key={item.id}
                  className="flex items-start gap-3 py-3 border-b border-surface-border last:border-0"
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 + i * 0.07 }}
                >
                  {/* Icon + connector */}
                  <div className="flex flex-col items-center gap-0.5 flex-shrink-0 pt-0.5">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center"
                      style={{ background: `${item.color}22` }}
                      aria-hidden="true"
                    >
                      <item.icon className="w-3.5 h-3.5" style={{ color: item.color }} />
                    </div>
                    {i < ACTIVITY_FEED.length - 1 && (
                      <div className="w-px h-3 bg-surface-border mt-1" aria-hidden="true" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-text-primary leading-relaxed">{item.action}</p>
                  </div>
                  <div className="flex items-center gap-1 text-text-muted flex-shrink-0">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    <span className="text-[10px]">{item.time} IST</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}
