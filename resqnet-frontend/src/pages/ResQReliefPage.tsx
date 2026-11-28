import { useState, useId, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Heart, CheckCircle, AlertCircle } from 'lucide-react'
import AnimatedCounter from '../components/ui/AnimatedCounter'
import { validators } from '../hooks/useInteractions'
import { useToast } from '../components/ui/Toast'
import { fetchDonationTotal, submitDonation } from '../lib/api'
import { useWebSocket } from '../lib/ws'

const PRESET_AMOUNTS = ['₹500', '₹1000', '₹5000', 'Custom']
const AMOUNT_VALUES: Record<string, number> = { '₹500': 500, '₹1000': 1000, '₹5000': 5000 }

export default function ResQReliefPage() {
  const customInputId = useId()
  const { success, error: toastError } = useToast()

  const [selectedAmount, setSelectedAmount] = useState('₹1000')
  const [customAmount,   setCustomAmount]   = useState('')
  const [customError,    setCustomError]    = useState('')
  const [donating,       setDonating]       = useState(false)
  const [donated,        setDonated]        = useState(false)
  const [totalRaised,    setTotalRaised]    = useState(18.5)

  // Load real donation total from backend
  useEffect(() => {
    fetchDonationTotal()
      .then(res => {
        // Convert INR to Lakhs (1L = 100,000)
        const lakhs = res.runningTotal / 100_000
        setTotalRaised(prev => Math.max(prev, 18.5 + lakhs))
      })
      .catch(() => {}) // silent — keep static baseline
  }, [])

  // Real-time donation updates via WebSocket
  useWebSocket({
    onDonationCreated: (data) => {
      const lakhs = data.runningTotal / 100_000
      setTotalRaised(18.5 + lakhs)
    },
  })

  const goal = 30
  const pct  = Math.min(Math.round((totalRaised / goal) * 100), 100)

  const getEffectiveAmount = useCallback((): number => {
    if (selectedAmount === 'Custom') {
      return Number(customAmount)
    }
    return AMOUNT_VALUES[selectedAmount] ?? 0
  }, [selectedAmount, customAmount])

  const validateCustomAmount = useCallback((val: string): string => {
    if (!val) return 'Please enter an amount'
    const n = Number(val)
    if (isNaN(n) || n <= 0)   return 'Enter a valid positive amount'
    if (n < 10)                return 'Minimum donation is ₹10'
    if (n > 1_00_000)          return 'Maximum single donation is ₹1,00,000'
    return ''
  }, [])

  const handleDonate = useCallback(async () => {
    // Validate custom amount
    if (selectedAmount === 'Custom') {
      const err = validateCustomAmount(customAmount)
      if (err) { setCustomError(err); return }
    }
    setCustomError('')
    setDonating(true)

    try {
      const amt = getEffectiveAmount()
      const res = await submitDonation(amt)
      const lakhs = res.runningTotal / 100_000
      setTotalRaised(18.5 + lakhs)
      setDonated(true)
      success(
        `Donation of ₹${amt.toLocaleString('en-IN')} received!`,
        'Thank you for supporting Uttarakhand Fire Relief.'
      )
      setTimeout(() => {
        setDonated(false)
        setSelectedAmount('₹1000')
        setCustomAmount('')
      }, 5000)
    } catch (err: any) {
      toastError('Donation failed', err.message ?? 'Could not reach server.')
    } finally {
      setDonating(false)
    }
  }, [selectedAmount, customAmount, getEffectiveAmount, validateCustomAmount, success, toastError])

  const handleCustomChange = (val: string) => {
    setCustomAmount(val)
    if (customError) setCustomError(validateCustomAmount(val))
  }

  const isDisabled = donating || donated

  return (
    <motion.div
      className="h-full overflow-y-auto p-5"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <h1 className="font-display font-bold text-sm tracking-[0.1em] uppercase text-text-primary mb-5">
        WildRelief Donation Portal
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ── Left: Fundraising metrics ── */}
        <div className="lg:col-span-2 space-y-4">
          {/* Total raised */}
          <motion.div className="panel-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <p className="section-label text-center mb-3">Total Raised</p>
            <div className="text-center mb-4">
              <motion.p
                className="font-display font-bold text-5xl text-brand-orange"
                key={totalRaised}
                initial={{ scale: 1.05 }}
                animate={{ scale: 1 }}
              >
                ₹<AnimatedCounter target={totalRaised} decimals={1} />L
              </motion.p>
              <p className="text-sm text-text-muted mt-1">of ₹{goal}L goal</p>
            </div>
            <div className="mb-2">
              <div className="w-full h-3 bg-surface-border rounded-full overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: 'linear-gradient(90deg, #c4501f, #e8622a, #f97316)' }}
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 1.5, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </div>
            <div className="flex justify-between text-[11px] text-text-muted">
              <span className="font-semibold text-brand-orange" aria-live="polite">{pct}% funded</span>
              <span>₹{(goal - totalRaised).toFixed(1)}L remaining</span>
            </div>
          </motion.div>

          {/* Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <motion.div className="panel-card flex flex-col items-center justify-center gap-3 py-8" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
              <div className="w-12 h-12 rounded-2xl bg-brand-orange/20 flex items-center justify-center">
                <Heart className="w-6 h-6 text-brand-orange" />
              </div>
              <div className="text-center">
                <p className="font-display font-bold text-4xl text-brand-orange"><AnimatedCounter target={847} /></p>
                <p className="text-sm text-text-muted mt-1">Families Supported</p>
              </div>
            </motion.div>
            <motion.div className="panel-card flex flex-col items-center justify-center gap-3 py-8" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
              <div className="w-12 h-12 rounded-2xl bg-green-500/20 flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-green-400" />
              </div>
              <div className="text-center">
                <p className="font-display font-bold text-4xl text-green-400"><AnimatedCounter target={94} suffix="%" /></p>
                <p className="text-sm text-text-muted mt-1">Relief Delivered</p>
              </div>
            </motion.div>
          </div>

          {/* Transparency */}
          <motion.div className="flex items-start gap-3 p-4 rounded-xl border border-green-500/20 bg-green-500/5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
            <div className="w-2 h-2 rounded-full bg-green-400 mt-1 flex-shrink-0" />
            <div>
              <p className="text-[10px] font-bold text-green-400 tracking-widest uppercase mb-1">Transparency Note</p>
              <p className="text-[11px] text-text-muted leading-relaxed">
                All funds go directly to Uttarakhand Forest Department relief ops.
                Powered by Razorpay · Sandbox Demo · 100% auditable transactions.
              </p>
            </div>
          </motion.div>
        </div>

        {/* ── Right: QR + Donate ── */}
        <motion.div className="flex flex-col gap-4" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}>
          {/* QR */}
          <div className="panel-card flex flex-col items-center gap-4">
            <p className="section-label">Scan to Donate</p>
            <div className="w-36 h-36 rounded-xl bg-white overflow-hidden flex items-center justify-center" aria-label="QR code for donation">
              <img 
                src={
                  selectedAmount === '₹500' ? '/qr/500.jpeg' :
                  selectedAmount === '₹1000' ? '/qr/1000.jpeg' :
                  selectedAmount === '₹5000' ? '/qr/5000.jpeg' :
                  '/qr/open.jpeg'
                }
                alt="QR Code for Donation"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="text-center">
              <p className="font-semibold text-text-primary text-sm">ResQRelief Fund</p>
              <p className="text-[11px] text-text-muted mt-0.5">Uttarakhand Fire Response</p>
            </div>
          </div>

          {/* Amount picker + donate */}
          <div className="panel-card">
            <p className="section-label mb-3">Choose Amount</p>
            <div className="grid grid-cols-2 gap-2 mb-3" role="group" aria-label="Donation amount options">
              {PRESET_AMOUNTS.map(a => (
                <motion.button
                  key={a}
                  onClick={() => { setSelectedAmount(a); setCustomError('') }}
                  disabled={isDisabled}
                  className={`py-2 rounded-lg text-sm font-semibold border transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-1 focus-visible:ring-brand-orange/60 ${
                    selectedAmount === a
                      ? 'bg-brand-orange border-brand-orange text-white'
                      : 'bg-transparent border-surface-border text-text-secondary hover:border-brand-orange/40 hover:text-text-primary'
                  }`}
                  aria-pressed={selectedAmount === a}
                  whileTap={{ scale: 0.95 }}
                >
                  {a}
                </motion.button>
              ))}
            </div>

            {/* Custom amount input */}
            <AnimatePresence>
              {selectedAmount === 'Custom' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="mb-3 overflow-hidden"
                >
                  <label htmlFor={customInputId} className="sr-only">Custom donation amount in rupees</label>
                  <input
                    id={customInputId}
                    type="number"
                    placeholder="Enter amount (₹) — min ₹10"
                    value={customAmount}
                    onChange={e => handleCustomChange(e.target.value)}
                    className={`input-field ${customError ? 'border-red-500/60' : ''}`}
                    min={10}
                    max={100000}
                    disabled={isDisabled}
                    aria-describedby={customError ? `${customInputId}-err` : undefined}
                  />
                  <AnimatePresence>
                    {customError && (
                      <motion.p
                        id={`${customInputId}-err`}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="flex items-center gap-1.5 text-[11px] text-red-400 mt-1"
                        role="alert"
                      >
                        <AlertCircle className="w-3 h-3 flex-shrink-0" />
                        {customError}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Donate button */}
            <AnimatePresence mode="wait">
              {donated ? (
                <motion.div
                  key="donated"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="w-full py-3.5 rounded-lg bg-green-500/20 border border-green-500/30 flex items-center justify-center gap-2 text-green-400 font-bold text-sm"
                  role="status"
                >
                  <CheckCircle className="w-4 h-4" />
                  Thank you! Donation received.
                </motion.div>
              ) : (
                <motion.button
                  key="donate"
                  className="btn-primary disabled:opacity-60 disabled:cursor-not-allowed"
                  onClick={handleDonate}
                  disabled={isDisabled}
                  whileHover={!isDisabled ? { scale: 1.01 } : {}}
                  whileTap={!isDisabled ? { scale: 0.97 } : {}}
                  aria-busy={donating}
                  aria-label={`Donate ${selectedAmount === 'Custom' ? '₹' + customAmount : selectedAmount}`}
                >
                  {donating ? (
                    <span className="flex items-center justify-center gap-2">
                      <motion.div
                        className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                      />
                      Processing...
                    </span>
                  ) : (
                    `Donate ${selectedAmount === 'Custom' ? (customAmount ? `₹${Number(customAmount).toLocaleString('en-IN')}` : 'Now') : selectedAmount}`
                  )}
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}
