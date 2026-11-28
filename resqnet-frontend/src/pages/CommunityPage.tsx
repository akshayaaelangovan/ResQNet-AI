import { useState, useId, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  MapPin, AlertTriangle, Phone, Clock, CheckCircle,
  Send, User, AlertCircle, Navigation, RefreshCw
} from 'lucide-react'
import AnimatedCounter from '../components/ui/AnimatedCounter'
import { validators } from '../hooks/useInteractions'
import { useToast } from '../components/ui/Toast'
import { useWebSocket } from '../lib/ws'
import {
  submitWelfareCheck, fetchWelfareChecks, updateWelfareStatus,
  type WelfareReport
} from '../lib/api'

interface SOSReport {
  id: string; name: string; location: string;
  time: string; type: string; status: string; priority: string
}

function welfareToSOS(r: WelfareReport): SOSReport {
  return {
    id:       r.reportId.slice(0, 7).toUpperCase(),
    name:     r.reporterName,
    location: r.location.raw ?? `${r.location.lat ?? ''}°N ${r.location.lon ?? ''}°E`,
    time:     new Date(r.reportedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    type:     r.subjectDescription ?? 'Emergency',
    status:   r.status,
    priority: r.vulnerabilityFlags?.length ? 'critical' : 'high',
  }
}

// Shown while we wait for the first API response
const SEED_REPORTS: SOSReport[] = [
  { id: 'SOS-001', name: 'Rajan Kumar',  location: 'Sector A, Near Forest Road', time: '15:42', type: 'Medical Emergency', status: 'Responding', priority: 'high'     },
  { id: 'SOS-002', name: 'Priya Sharma', location: 'North Village, Block 3',      time: '15:38', type: 'Trapped',           status: 'En Route',   priority: 'critical'  },
  { id: 'SOS-003', name: 'Amir Patel',   location: 'Forest Grid D-5',            time: '15:25', type: 'Missing Person',    status: 'Located',    priority: 'medium'    },
]

const priorityBadge: Record<string, string> = {
  critical: 'badge-critical',
  high:     'badge-warning',
  medium:   'badge-orange',
}

function FieldError({ msg }: { msg?: string }) {
  return (
    <AnimatePresence>
      {msg && (
        <motion.p
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="flex items-center gap-1.5 text-[11px] text-red-400 mt-1"
          role="alert"
        >
          <AlertCircle className="w-3 h-3 flex-shrink-0" />
          {msg}
        </motion.p>
      )}
    </AnimatePresence>
  )
}

interface FormState {
  name: string; location: string; emergencyType: string; message: string
}
interface FormErrors { name?: string; location?: string; emergencyType?: string }

export default function CommunityPage() {
  const navigate = useNavigate()
  const { success, info, warning } = useToast()

  const nameId    = useId()
  const locId     = useId()
  const typeId    = useId()
  const messageId = useId()

  const [form,       setForm]       = useState<FormState>({ name: '', location: '', emergencyType: '', message: '' })
  const [errors,     setErrors]     = useState<FormErrors>({})
  const [touched,    setTouched]    = useState<Record<string, boolean>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitted,  setSubmitted]  = useState(false)
  const [reports,    setReports]    = useState<SOSReport[]>(SEED_REPORTS)
  const [locating,   setLocating]   = useState(false)
  const [loadingFeed, setLoadingFeed] = useState(true)

  // Load existing welfare-check reports from backend
  const loadReports = useCallback(async () => {
    try {
      const res = await fetchWelfareChecks()
      if (res.reports.length > 0) {
        setReports(res.reports.map(welfareToSOS))
      }
    } catch {
      // Keep seed data as fallback
    } finally {
      setLoadingFeed(false)
    }
  }, [])

  useEffect(() => { loadReports() }, [loadReports])

  // Real-time updates via WebSocket
  useWebSocket({
    onWelfareCheckCreated: (report) => {
      setReports(prev => [welfareToSOS(report), ...prev])
    },
    onWelfareCheckUpdated: (report) => {
      setReports(prev => prev.map(r => r.id === report.reportId.slice(0,7).toUpperCase() ? welfareToSOS(report) : r))
    },
  })

  /* validation */
  const validate = useCallback((f: FormState): FormErrors => ({
    name:          validators.required(f.name)          ? 'Your name is required'          : '',
    location:      validators.required(f.location)      ? 'Location is required'           : '',
    emergencyType: validators.required(f.emergencyType) ? 'Select an emergency type'       : '',
  }), [])

  const handleBlur = useCallback((field: keyof FormErrors) => {
    setTouched(prev => ({ ...prev, [field]: true }))
    const errs = validate({ ...form })
    setErrors(prev => ({ ...prev, [field]: errs[field] }))
  }, [form, validate])

  const handleChange = useCallback(<K extends keyof FormState>(field: K, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }))
    if (touched[field]) {
      const errs = validate({ ...form, [field]: value })
      const errField = field as keyof FormErrors
      if (errField in errs) {
        setErrors(prev => ({ ...prev, [errField]: errs[errField] }))
      }
    }
  }, [form, touched, validate])

  /* GPS locate */
  const handleLocate = useCallback(() => {
    if (!navigator.geolocation) {
      warning('Location unavailable', 'Browser does not support geolocation')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      pos => {
        const loc = `${pos.coords.latitude.toFixed(4)}°N, ${pos.coords.longitude.toFixed(4)}°E`
        handleChange('location', loc)
        setLocating(false)
        info('Location detected', loc)
      },
      () => {
        handleChange('location', '30.3165°N, 78.0322°E (approx.)')
        setLocating(false)
        info('Approximate location used', 'Could not get exact GPS fix')
      }
    )
  }, [handleChange, info, warning])

  /* Submit to backend */
  const handleSOS = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    const allTouched = { name: true, location: true, emergencyType: true }
    setTouched(allTouched)
    const errs = validate(form)
    setErrors(errs)
    if (errs.name || errs.location || errs.emergencyType) return

    setSubmitting(true)
    try {
      const messageLower = form.message.toLowerCase()
      const flags: string[] = []
      if (messageLower.includes('child') || messageLower.includes('kid')) flags.push('children')
      if (messageLower.includes('elderly') || messageLower.includes('old') || messageLower.includes('senior')) flags.push('elderly')
      if (messageLower.includes('medic') || messageLower.includes('health') || messageLower.includes('asthma')) flags.push('medical needs')
      if (messageLower.includes('no phone') || messageLower.includes('battery')) flags.push('no phone')
      if (messageLower.includes('trap') || messageLower.includes('stuck')) flags.push('trapped')

      const res = await submitWelfareCheck({
        reporterName:       form.name,
        subjectDescription: form.emergencyType,
        situationDetails:   form.message || undefined,
        location:           { raw: form.location },
        vulnerabilityFlags: flags,
      })

      // Optimistically add to feed (WebSocket will also push it)
      const newReport: SOSReport = {
        id:       res.report.reportId.slice(0, 7).toUpperCase(),
        name:     form.name,
        location: form.location,
        time:     new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        type:     form.emergencyType,
        status:   'Reported',
        priority: 'high',
      }
      setReports(prev => {
        // Avoid duplicate if WebSocket already pushed
        const exists = prev.some(r => r.id === newReport.id)
        return exists ? prev : [newReport, ...prev]
      })

      setSubmitted(true)
      success('SOS Alert Sent!', 'Fire Department has been notified. Help is on the way.')
      setTimeout(() => {
        setSubmitted(false)
        setForm({ name: '', location: '', emergencyType: '', message: '' })
        setTouched({})
        setErrors({})
      }, 4000)
    } catch (err: any) {
      warning('Submission failed', err.message ?? 'Could not reach server. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }, [form, validate, success, warning])

  const handleContact = useCallback((report: SOSReport) => {
    info(`Contacting ${report.name}`, 'Connecting to emergency responder...')
  }, [info])

  const handleNavigate = useCallback((report: SOSReport) => {
    info('Opening navigation', `Navigating to ${report.location}`)
    navigate('/app/live-map')
  }, [info, navigate])

  const isFormDisabled = submitting || submitted

  return (
    <motion.div
      className="h-full overflow-y-auto p-5"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <h1 className="font-display font-bold text-sm tracking-[0.1em] uppercase text-text-primary mb-5">
        Community Emergency Hub
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ── Left: SOS Form + Stats ── */}
        <div className="lg:col-span-1 space-y-4">
          <motion.div
            className="panel-card"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-red-500/20 flex items-center justify-center" aria-hidden="true">
                <AlertTriangle className="w-4 h-4 text-red-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-text-primary">Emergency SOS</p>
                <p className="text-[10px] text-text-muted">Send your location to Fire Dept</p>
              </div>
            </div>

            <form onSubmit={handleSOS} className="space-y-3" noValidate aria-label="Emergency SOS form">
              {/* Name */}
              <div>
                <label htmlFor={nameId} className="sr-only">Your name</label>
                <input
                  id={nameId}
                  type="text"
                  placeholder="Your name *"
                  value={form.name}
                  onChange={e => handleChange('name', e.target.value)}
                  onBlur={() => handleBlur('name')}
                  className={`input-field ${touched.name && errors.name ? 'border-red-500/60' : ''}`}
                  aria-required="true"
                  aria-invalid={!!errors.name}
                  disabled={isFormDisabled}
                  autoComplete="name"
                />
                <FieldError msg={touched.name ? errors.name : undefined} />
              </div>

              {/* Location */}
              <div>
                <label htmlFor={locId} className="sr-only">Current location</label>
                <div className="flex gap-2">
                  <input
                    id={locId}
                    type="text"
                    placeholder="Current location / landmark *"
                    value={form.location}
                    onChange={e => handleChange('location', e.target.value)}
                    onBlur={() => handleBlur('location')}
                    className={`input-field flex-1 ${touched.location && errors.location ? 'border-red-500/60' : ''}`}
                    aria-required="true"
                    aria-invalid={!!errors.location}
                    disabled={isFormDisabled}
                  />
                  <button
                    type="button"
                    className="px-3 py-3 bg-surface border border-surface-border rounded-lg hover:border-brand-orange/50 transition-colors disabled:opacity-50 flex-shrink-0"
                    onClick={handleLocate}
                    disabled={isFormDisabled || locating}
                    aria-label="Detect my location"
                    title="Use GPS to detect location"
                  >
                    {locating
                      ? <motion.div className="w-4 h-4 border-2 border-brand-orange/30 border-t-brand-orange rounded-full" animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }} />
                      : <MapPin className="w-4 h-4 text-brand-orange" />
                    }
                  </button>
                </div>
                <FieldError msg={touched.location ? errors.location : undefined} />
              </div>

              {/* Emergency type */}
              <div>
                <label htmlFor={typeId} className="sr-only">Emergency type</label>
                <select
                  id={typeId}
                  value={form.emergencyType}
                  onChange={e => handleChange('emergencyType', e.target.value)}
                  onBlur={() => handleBlur('emergencyType')}
                  className={`input-field ${touched.emergencyType && errors.emergencyType ? 'border-red-500/60' : ''}`}
                  aria-required="true"
                  aria-invalid={!!errors.emergencyType}
                  disabled={isFormDisabled}
                >
                  <option value="">Emergency type *</option>
                  <option value="Medical Emergency">Medical Emergency</option>
                  <option value="Trapped / Stranded">Trapped / Stranded</option>
                  <option value="Missing Person">Missing Person</option>
                  <option value="Fire Nearby">Fire Nearby</option>
                  <option value="Other">Other</option>
                </select>
                <FieldError msg={touched.emergencyType ? errors.emergencyType : undefined} />
              </div>

              {/* Message */}
              <div>
                <label htmlFor={messageId} className="sr-only">Describe your situation</label>
                <textarea
                  id={messageId}
                  value={form.message}
                  onChange={e => handleChange('message', e.target.value)}
                  placeholder="Describe your situation (optional, max 300 chars)..."
                  rows={3}
                  maxLength={300}
                  className="input-field resize-none w-full"
                  disabled={isFormDisabled}
                />
                <p className="text-[10px] text-text-muted text-right mt-0.5">{form.message.length}/300</p>
              </div>

              <AnimatePresence mode="wait">
                {submitted ? (
                  <motion.div
                    key="success"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center justify-center gap-2 w-full py-3.5 rounded-lg bg-green-500/20 border border-green-500/30 text-green-400 font-bold text-sm"
                    role="status"
                  >
                    <CheckCircle className="w-4 h-4" />
                    SOS Sent — Help is on the way!
                  </motion.div>
                ) : (
                  <motion.button
                    key="submit"
                    type="submit"
                    disabled={isFormDisabled}
                    className="w-full py-3.5 rounded-lg bg-red-500 hover:bg-red-400 text-white font-bold text-sm tracking-widest uppercase transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                    whileHover={!isFormDisabled ? { scale: 1.01 } : {}}
                    whileTap={!isFormDisabled ? { scale: 0.97 } : {}}
                    aria-busy={submitting}
                  >
                    {submitting ? (
                      <>
                        <motion.div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full" animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }} />
                        Sending Alert...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        Send Emergency Alert
                      </>
                    )}
                  </motion.button>
                )}
              </AnimatePresence>
            </form>
          </motion.div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3" role="list" aria-label="Community statistics">
            {[
              { label: 'Active SOS',     value: reports.filter(r => r.status !== 'Located' && r.status !== 'Resolved').length, color: '#ef4444' },
              { label: 'Responding',     value: reports.filter(r => r.status === 'Responding' || r.status === 'En Route' || r.status === 'Dispatched').length, color: '#f59e0b' },
              { label: 'Resolved Today', value: 14, color: '#22c55e' },
              { label: 'Volunteers',     value: 28, color: '#8b5cf6' },
            ].map((s, i) => (
              <motion.div
                key={s.label}
                role="listitem"
                className="panel-card text-center"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 + i * 0.05 }}
              >
                <p className="font-display font-bold text-2xl" style={{ color: s.color }}>
                  <AnimatedCounter target={s.value} />
                </p>
                <p className="text-[10px] text-text-muted mt-1">{s.label}</p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* ── Right: SOS Feed ── */}
        <div className="lg:col-span-2">
          <motion.div
            className="panel-card h-full"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="flex items-center justify-between mb-4">
              <p className="section-label">Live SOS Reports</p>
              <div className="flex items-center gap-3">
                <button
                  className="p-1 rounded hover:bg-surface-hover transition-colors text-text-muted hover:text-text-primary"
                  onClick={loadReports}
                  aria-label="Refresh reports"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingFeed ? 'animate-spin' : ''}`} />
                </button>
                <div className="flex items-center gap-1" aria-label="Live feed">
                  <div className="live-dot" aria-hidden="true" />
                  <span className="text-[10px] text-red-400 font-bold uppercase tracking-wider">Live</span>
                </div>
              </div>
            </div>
            <div className="space-y-3" role="feed" aria-label="SOS reports">
              <AnimatePresence initial={false}>
                {reports.map((report, i) => (
                  <motion.article
                    key={report.id}
                    layout
                    className="p-3 rounded-xl border border-surface-border bg-surface hover:border-surface-border2 transition-colors"
                    initial={{ opacity: 0, x: 12, height: 0 }}
                    animate={{ opacity: 1, x: 0, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ delay: i === 0 ? 0 : 0.3 + i * 0.08, duration: 0.3 }}
                    aria-label={`SOS from ${report.name}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-surface-card border border-surface-border flex items-center justify-center flex-shrink-0" aria-hidden="true">
                          <User className="w-4 h-4 text-text-muted" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-text-primary">{report.name}</p>
                            <span className={priorityBadge[report.priority] ?? 'badge-muted'}>{report.priority}</span>
                          </div>
                          <p className="text-[10px] text-text-muted">{report.type}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <Clock className="w-3 h-3 text-text-muted" aria-hidden="true" />
                        <span className="text-[10px] text-text-muted">{report.time}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 mt-2 ml-11">
                      <MapPin className="w-3 h-3 text-text-muted" aria-hidden="true" />
                      <p className="text-[11px] text-text-secondary">{report.location}</p>
                    </div>

                    <div className="flex items-center justify-between mt-3 ml-11">
                      <span className="badge-success">{report.status}</span>
                      <div className="flex gap-2">
                        <motion.button
                          className="flex items-center gap-1 px-2 py-1 rounded bg-surface-card border border-surface-border text-[10px] text-text-muted hover:text-text-primary hover:border-surface-border2 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60"
                          onClick={() => handleContact(report)}
                          whileTap={{ scale: 0.95 }}
                          aria-label={`Contact ${report.name}`}
                        >
                          <Phone className="w-3 h-3" aria-hidden="true" />
                          Contact
                        </motion.button>
                        <motion.button
                          className="flex items-center gap-1 px-2 py-1 rounded bg-brand-orange/20 border border-brand-orange/30 text-[10px] text-brand-orange hover:bg-brand-orange/30 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60"
                          onClick={() => handleNavigate(report)}
                          whileTap={{ scale: 0.95 }}
                          aria-label={`Navigate to ${report.name}'s location`}
                        >
                          <Navigation className="w-3 h-3" aria-hidden="true" />
                          Navigate
                        </motion.button>
                      </div>
                    </div>
                  </motion.article>
                ))}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  )
}
