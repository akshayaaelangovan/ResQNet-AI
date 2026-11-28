import { createContext, useContext, useState, useCallback, useRef, useEffect, ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle, AlertTriangle, Info, X, XCircle } from 'lucide-react'
import { toastVariants } from '../../lib/animations'

/* ─── Types ─────────────────────────────────────────────────────── */
type ToastType = 'success' | 'error' | 'warning' | 'info'

interface Toast {
  id: string
  type: ToastType
  title: string
  message?: string
  duration?: number
}

interface ToastContextValue {
  toast: (opts: Omit<Toast, 'id'>) => void
  success: (title: string, message?: string) => void
  error: (title: string, message?: string) => void
  warning: (title: string, message?: string) => void
  info: (title: string, message?: string) => void
}

/* ─── Context ────────────────────────────────────────────────────── */
const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}

/* ─── Icon map ───────────────────────────────────────────────────── */
const icons: Record<ToastType, typeof CheckCircle> = {
  success: CheckCircle,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
}

const styles: Record<ToastType, { border: string; icon: string; bg: string }> = {
  success: { border: 'border-green-500/40', icon: 'text-green-400', bg: 'bg-green-500/10' },
  error:   { border: 'border-red-500/40',   icon: 'text-red-400',   bg: 'bg-red-500/10'   },
  warning: { border: 'border-amber-500/40', icon: 'text-amber-400', bg: 'bg-amber-500/10' },
  info:    { border: 'border-brand-orange/40', icon: 'text-brand-orange', bg: 'bg-brand-orange/10' },
}

/* ─── Single toast item ──────────────────────────────────────────── */
function ToastItem({ toast, onRemove }: { toast: Toast; onRemove: (id: string) => void }) {
  const s = styles[toast.type]
  const Icon = icons[toast.type]

  useEffect(() => {
    const t = setTimeout(() => onRemove(toast.id), toast.duration ?? 4000)
    return () => clearTimeout(t)
  }, [toast.id, toast.duration, onRemove])

  return (
    <motion.div
      layout
      variants={toastVariants}
      initial="hidden"
      animate="show"
      exit="exit"
      className={`relative flex items-start gap-3 p-3.5 rounded-xl border ${s.border} ${s.bg} backdrop-blur-sm shadow-panel min-w-[280px] max-w-sm overflow-hidden`}
    >
      <Icon className={`w-4 h-4 flex-shrink-0 mt-0.5 ${s.icon}`} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-text-primary">{toast.title}</p>
        {toast.message && (
          <p className="text-[11px] text-text-muted mt-0.5 leading-relaxed">{toast.message}</p>
        )}
      </div>
      <button
        onClick={() => onRemove(toast.id)}
        className="flex-shrink-0 p-0.5 rounded hover:bg-surface-hover transition-colors"
        aria-label="Dismiss notification"
      >
        <X className="w-3 h-3 text-text-muted" />
      </button>
      <motion.div
        className={`absolute bottom-0 left-0 h-[3px] opacity-30 ${s.bg.replace('/10', '')} ${s.icon.replace('text-', 'bg-')}`}
        initial={{ width: '100%' }}
        animate={{ width: '0%' }}
        transition={{ duration: (toast.duration ?? 4000) / 1000, ease: 'linear' }}
      />
    </motion.div>
  )
}

/* ─── Provider ───────────────────────────────────────────────────── */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const counterRef = useRef(0)

  const remove = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  const add = useCallback((opts: Omit<Toast, 'id'>) => {
    const id = `toast-${++counterRef.current}`
    setToasts(prev => [...prev.slice(-4), { ...opts, id }]) // max 5 toasts
  }, [])

  const api: ToastContextValue = {
    toast: add,
    success: (title, message) => add({ type: 'success', title, message }),
    error:   (title, message) => add({ type: 'error',   title, message }),
    warning: (title, message) => add({ type: 'warning', title, message }),
    info:    (title, message) => add({ type: 'info',    title, message }),
  }

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* Toast portal */}
      <div
        className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none"
        aria-live="polite"
        aria-label="Notifications"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map(t => (
            <div key={t.id} className="pointer-events-auto">
              <ToastItem toast={t} onRemove={remove} />
            </div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
