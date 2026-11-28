import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Map, Navigation, Users, Globe, Bell, Heart,
  Settings, Search, Clock, Zap, AlertTriangle, Flame, MapPin,
  Radio, FileText, User, ChevronRight, Hash, Truck,
  Shield, Wind, Activity, Terminal, ArrowRight
} from 'lucide-react'
import Fuse from 'fuse.js'
import { triggerHaptic } from '../../utils/haptics'

/* ─── Types ──────────────────────────────────────────────────────── */
interface Command {
  id: string
  label: string
  description?: string
  category: string
  icon: React.ReactNode
  shortcut?: string
  action: (navigate: ReturnType<typeof useNavigate>) => void
  keywords?: string[]
}

/* ─── Command Registry ───────────────────────────────────────────── */
const ALL_COMMANDS: Command[] = [
  // Navigation
  {
    id: 'nav-dashboard', label: 'Command Dashboard', description: 'Real-time overview & metrics',
    category: 'Navigate', icon: <LayoutDashboard className="w-4 h-4" />, shortcut: 'G D',
    action: (nav) => nav('/app/dashboard'), keywords: ['home', 'overview', 'stats'],
  },
  {
    id: 'nav-livemap', label: 'Live Fire Map', description: 'Interactive fire spread map',
    category: 'Navigate', icon: <Map className="w-4 h-4" />, shortcut: 'G M',
    action: (nav) => nav('/app/live-map'), keywords: ['map', 'fire', 'terrain'],
  },
  {
    id: 'nav-evacuation', label: 'Evacuation Routes', description: 'Evacuation planning & routes',
    category: 'Navigate', icon: <Navigation className="w-4 h-4" />, shortcut: 'G E',
    action: (nav) => nav('/app/evacuation'), keywords: ['evacuation', 'routes', 'escape'],
  },
  {
    id: 'nav-community', label: 'Community', description: 'Community resources & SOS',
    category: 'Navigate', icon: <Users className="w-4 h-4" />, shortcut: 'G C',
    action: (nav) => nav('/app/community'), keywords: ['community', 'help', 'volunteer'],
  },
  {
    id: 'nav-regions', label: 'Regions', description: 'Fire zones & sector management',
    category: 'Navigate', icon: <Globe className="w-4 h-4" />, shortcut: 'G R',
    action: (nav) => nav('/app/regions'), keywords: ['regions', 'sectors', 'zones'],
  },
  {
    id: 'nav-alerts', label: 'Alerts Center', description: 'All system alerts & warnings',
    category: 'Navigate', icon: <Bell className="w-4 h-4" />, shortcut: 'G A',
    action: (nav) => nav('/app/alerts'), keywords: ['alerts', 'warnings', 'notifications'],
  },
  {
    id: 'nav-resqrelief', label: 'ResQRelief', description: 'Donations & relief coordination',
    category: 'Navigate', icon: <Heart className="w-4 h-4" />, shortcut: 'G F',
    action: (nav) => nav('/app/resqrelief'), keywords: ['relief', 'donations', 'fund'],
  },
  {
    id: 'nav-settings', label: 'Settings', description: 'App preferences & configuration',
    category: 'Navigate', icon: <Settings className="w-4 h-4" />,
    action: (nav) => nav('/app/settings'), keywords: ['settings', 'preferences', 'config'],
  },
  {
    id: 'nav-profile', label: 'Profile', description: 'Your commander profile',
    category: 'Navigate', icon: <User className="w-4 h-4" />,
    action: (nav) => nav('/app/profile'), keywords: ['profile', 'account', 'user'],
  },

  // Incidents
  {
    id: 'inc-001', label: 'INC-001 — Forest Grid D-7', description: 'Critical · Sector Alpha · 14:22',
    category: 'Incidents', icon: <Flame className="w-4 h-4 text-red-400" />,
    action: (nav) => nav('/app/live-map'), keywords: ['forest', 'grid', 'critical'],
  },
  {
    id: 'inc-002', label: 'INC-002 — North Village', description: 'High · Contained · 14:45',
    category: 'Incidents', icon: <Flame className="w-4 h-4 text-amber-400" />,
    action: (nav) => nav('/app/live-map'), keywords: ['village', 'north'],
  },
  {
    id: 'inc-003', label: 'INC-003 — Ridge Line B-3', description: 'Medium · Monitoring · 15:10',
    category: 'Incidents', icon: <Flame className="w-4 h-4 text-orange-400" />,
    action: (nav) => nav('/app/live-map'), keywords: ['ridge', 'monitoring'],
  },

  // Actions
  {
    id: 'act-deploy-truck', label: 'Deploy Fire Truck', description: 'Dispatch fire truck to active zone',
    category: 'Actions', icon: <Truck className="w-4 h-4" />,
    action: (nav) => nav('/app/evacuation'), keywords: ['deploy', 'truck', 'dispatch'],
  },
  {
    id: 'act-sos', label: 'Submit SOS Request', description: 'Create emergency SOS report',
    category: 'Actions', icon: <AlertTriangle className="w-4 h-4 text-red-400" />,
    action: (nav) => nav('/app/community'), keywords: ['sos', 'emergency', 'distress'],
  },
  {
    id: 'act-evacuation', label: 'Activate Evacuation', description: 'Trigger evacuation workflow',
    category: 'Actions', icon: <Shield className="w-4 h-4" />,
    action: (nav) => nav('/app/evacuation'), keywords: ['activate', 'emergency', 'workflow'],
  },
  {
    id: 'act-report', label: 'Open Incident Report', description: 'Generate incident summary report',
    category: 'Actions', icon: <FileText className="w-4 h-4" />,
    action: (nav) => nav('/app/dashboard'), keywords: ['report', 'generate', 'summary'],
  },

  // Resources
  {
    id: 'res-firetrucks', label: 'Fire Trucks — 8/12', description: '8 deployed, 4 available',
    category: 'Resources', icon: <Truck className="w-4 h-4" />,
    action: (nav) => nav('/app/evacuation'), keywords: ['trucks', 'resources'],
  },
  {
    id: 'res-personnel', label: 'Firefighters — 64/80', description: '64 active, 16 standby',
    category: 'Resources', icon: <Users className="w-4 h-4" />,
    action: (nav) => nav('/app/evacuation'), keywords: ['personnel', 'firefighters'],
  },

  // Locations
  {
    id: 'loc-alpha', label: 'Sector Alpha — Fire Zone', description: '30.3165°N 78.0322°E',
    category: 'Locations', icon: <MapPin className="w-4 h-4 text-red-400" />,
    action: (nav) => nav('/app/live-map'), keywords: ['alpha', 'sector', 'zone'],
  },
  {
    id: 'loc-safeA', label: 'Safe Zone A — South', description: '30.2840°N 78.0100°E',
    category: 'Locations', icon: <MapPin className="w-4 h-4 text-green-400" />,
    action: (nav) => nav('/app/evacuation'), keywords: ['safe', 'south'],
  },

  // AI & Analysis
  {
    id: 'ai-predictions', label: 'AI Fire Predictions', description: 'View AI spread forecast',
    category: 'AI & Analysis', icon: <Activity className="w-4 h-4 text-brand-orange" />,
    action: (nav) => nav('/app/live-map'), keywords: ['ai', 'prediction', 'forecast', 'ml'],
  },
  {
    id: 'ai-weather', label: 'Weather Analysis', description: 'Wind, humidity & temperature',
    category: 'AI & Analysis', icon: <Wind className="w-4 h-4" />,
    action: (nav) => nav('/app/dashboard'), keywords: ['weather', 'wind', 'humidity'],
  },
  {
    id: 'ai-risk', label: 'Risk Assessment', description: 'Current sector risk score: 87%',
    category: 'AI & Analysis', icon: <Radio className="w-4 h-4" />,
    action: (nav) => nav('/app/dashboard'), keywords: ['risk', 'assessment', 'score'],
  },
]

const CATEGORY_ORDER = ['Navigate', 'Incidents', 'Actions', 'Resources', 'Locations', 'AI & Analysis']
const MAX_RECENT = 5
const RECENT_KEY = 'resqnet_recent_commands'

function getRecent(): string[] {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') } catch { return [] }
}

function saveRecent(id: string) {
  const prev = getRecent().filter(r => r !== id)
  const next = [id, ...prev].slice(0, MAX_RECENT)
  localStorage.setItem(RECENT_KEY, JSON.stringify(next))
}

/* ─── Component ──────────────────────────────────────────────────── */
interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

const fuse = new Fuse<Command>(ALL_COMMANDS, {
  keys: [
    { name: 'label', weight: 0.5 },
    { name: 'description', weight: 0.2 },
    { name: 'keywords', weight: 0.3 },
    { name: 'category', weight: 0.1 },
  ],
  threshold: 0.4,
  includeScore: true,
})

export default function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  // Filtered & grouped results
  const results = useMemo<Command[]>(() => {
    if (!query.trim()) {
      // Show recent commands first, then all commands
      const recent = getRecent()
      const recentCmds = recent
        .map(id => ALL_COMMANDS.find(c => c.id === id))
        .filter(Boolean) as Command[]
      return recentCmds.length > 0 ? recentCmds : ALL_COMMANDS.slice(0, 8)
    }
    return fuse.search(query).map(r => r.item)
  }, [query])

  const grouped = useMemo(() => {
    if (query.trim()) return [{ category: 'Results', items: results }]
    const map: Record<string, Command[]> = {}
    for (const cmd of results) {
      if (!map[cmd.category]) map[cmd.category] = []
      map[cmd.category].push(cmd)
    }
    // Sort categories
    const sorted: { category: string; items: Command[] }[] = []
    const cats = query.trim() ? Object.keys(map) : CATEGORY_ORDER
    for (const cat of cats) {
      if (map[cat]) sorted.push({ category: cat, items: map[cat] })
    }
    return sorted
  }, [results, query])

  const flatItems = useMemo(() => grouped.flatMap(g => g.items), [grouped])

  const execute = useCallback((cmd: Command) => {
    saveRecent(cmd.id)
    triggerHaptic('buttonTap')
    cmd.action(navigate)
    onClose()
  }, [navigate, onClose])

  // Keyboard navigation
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelected(s => Math.min(s + 1, flatItems.length - 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelected(s => Math.max(s - 1, 0))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (flatItems[selected]) execute(flatItems[selected])
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, selected, flatItems, execute, onClose])

  // Reset state on open
  useEffect(() => {
    if (open) {
      setQuery('')
      setSelected(0)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  // Keep selected item in view
  useEffect(() => {
    setSelected(0)
  }, [query])

  useEffect(() => {
    if (!listRef.current) return
    const el = listRef.current.querySelector(`[data-idx="${selected}"]`) as HTMLElement | null
    el?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[10000] flex items-start justify-center pt-[10vh] px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette"
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/70 backdrop-blur-md" aria-hidden="true" />

          {/* Panel */}
          <motion.div
            className="relative w-full max-w-xl bg-surface-card/95 border border-surface-border2 rounded-2xl shadow-[0_32px_64px_rgba(0,0,0,0.8)] overflow-hidden"
            style={{ backdropFilter: 'blur(20px)' }}
            initial={{ scale: 0.95, y: -20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.95, y: -10, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            onClick={e => e.stopPropagation()}
          >
            {/* Header gradient */}
            <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-brand-orange/60 to-transparent" />

            {/* Search Input */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-surface-border">
              <Search className="w-4 h-4 text-text-muted flex-shrink-0" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                className="flex-1 bg-transparent text-text-primary placeholder-text-muted text-sm outline-none"
                placeholder="Search commands, incidents, locations..."
                value={query}
                onChange={e => setQuery(e.target.value)}
                aria-label="Command search"
                aria-autocomplete="list"
                aria-activedescendant={flatItems[selected] ? `cmd-item-${flatItems[selected].id}` : undefined}
                role="combobox"
                aria-expanded={true}
              />
              <div className="flex items-center gap-1 flex-shrink-0">
                <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-surface border border-surface-border rounded text-text-muted">ESC</kbd>
              </div>
            </div>

            {/* Results */}
            <div
              ref={listRef}
              className="overflow-y-auto max-h-[400px] py-2"
              role="listbox"
              aria-label="Command results"
            >
              {flatItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <Terminal className="w-8 h-8 text-text-muted" />
                  <p className="text-sm text-text-muted">No commands found</p>
                  <p className="text-xs text-text-disabled">Try searching for a page, incident, or action</p>
                </div>
              ) : (
                (() => {
                  let globalIdx = 0
                  return grouped.map(group => (
                    <div key={group.category}>
                      {/* Category Header */}
                      <div className="px-4 py-1.5">
                        <span className="text-[10px] font-semibold tracking-[0.12em] uppercase text-text-muted">
                          {group.category === 'Navigate' && query === '' ? '⟳ Recent' : group.category}
                        </span>
                      </div>
                      {/* Items */}
                      {group.items.map(cmd => {
                        const idx = globalIdx++
                        const isSelected = idx === selected
                        return (
                          <button
                            key={cmd.id}
                            id={`cmd-item-${cmd.id}`}
                            data-idx={idx}
                            role="option"
                            aria-selected={isSelected}
                            className={`w-full flex items-center gap-3 px-4 py-2.5 transition-colors text-left ${
                              isSelected
                                ? 'bg-brand-orange/10 text-text-primary'
                                : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
                            }`}
                            onClick={() => execute(cmd)}
                            onMouseEnter={() => setSelected(idx)}
                          >
                            {/* Icon */}
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                              isSelected ? 'bg-brand-orange/20' : 'bg-surface'
                            }`}>
                              <span className={isSelected ? 'text-brand-orange' : 'text-text-muted'}>
                                {cmd.icon}
                              </span>
                            </div>

                            {/* Text */}
                            <div className="flex-1 min-w-0">
                              <p className={`text-sm font-medium leading-tight ${isSelected ? 'text-text-primary' : ''}`}>
                                {cmd.label}
                              </p>
                              {cmd.description && (
                                <p className="text-[11px] text-text-muted mt-0.5 leading-tight truncate">
                                  {cmd.description}
                                </p>
                              )}
                            </div>

                            {/* Shortcut or arrow */}
                            <div className="flex items-center gap-1 flex-shrink-0">
                              {cmd.shortcut ? (
                                cmd.shortcut.split(' ').map(k => (
                                  <kbd key={k} className="px-1.5 py-0.5 text-[10px] font-mono bg-surface border border-surface-border rounded text-text-muted">
                                    {k}
                                  </kbd>
                                ))
                              ) : isSelected ? (
                                <ArrowRight className="w-3.5 h-3.5 text-brand-orange" />
                              ) : null}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  ))
                })()
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-4 py-2.5 border-t border-surface-border bg-surface/50">
              <div className="flex items-center gap-3 text-[10px] text-text-muted">
                <span className="flex items-center gap-1">
                  <kbd className="px-1 py-0.5 bg-surface border border-surface-border rounded text-[9px] font-mono">↑↓</kbd>
                  Navigate
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="px-1 py-0.5 bg-surface border border-surface-border rounded text-[9px] font-mono">↵</kbd>
                  Execute
                </span>
              </div>
              <div className="flex items-center gap-1 text-[10px] text-text-muted">
                <Hash className="w-3 h-3" />
                <span>{flatItems.length} commands</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
