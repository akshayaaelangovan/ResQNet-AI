import { useState, useCallback, memo } from 'react'
import { motion } from 'framer-motion'
import {
  Volume2, VolumeX, Waves, MapPin, AlertTriangle, Zap
} from 'lucide-react'
import { audioService, type AudioSector } from '../../services/audioService'
import { triggerHaptic, isHapticsSupported, setHapticsEnabled } from '../../utils/haptics'

interface AudioControlsProps {
  compact?: boolean
}

const SECTOR_DEMO_ITEMS: { label: string; sector: AudioSector; icon: React.ReactNode }[] = [
  { label: 'East Sector Alert',  sector: 'East',  icon: <span className="text-[10px] font-bold">E</span> },
  { label: 'West Sector Alert',  sector: 'West',  icon: <span className="text-[10px] font-bold">W</span> },
  { label: 'North Sector Alert', sector: 'North', icon: <span className="text-[10px] font-bold">N</span> },
  { label: 'South Sector Alert', sector: 'South', icon: <span className="text-[10px] font-bold">S</span> },
]

const AudioControls = memo(function AudioControls({ compact = false }: AudioControlsProps) {
  const [audioEnabled, setAudioEnabled]   = useState(audioService.enabled)
  const [volume, setVolume]               = useState(Math.round(audioService.volume * 100))
  const [hapticsOn, setHapticsOn]         = useState(true)
  const [playingSector, setPlayingSector] = useState<AudioSector | null>(null)

  const handleToggleAudio = useCallback(() => {
    const next = !audioEnabled
    setAudioEnabled(next)
    audioService.enabled = next
  }, [audioEnabled])

  const handleVolumeChange = useCallback((val: number) => {
    setVolume(val)
    audioService.volume = val / 100
  }, [])

  const handleToggleHaptics = useCallback(() => {
    const next = !hapticsOn
    setHapticsOn(next)
    setHapticsEnabled(next)
    if (next) triggerHaptic('success')
  }, [hapticsOn])

  const testSectorAudio = useCallback(async (sector: AudioSector) => {
    setPlayingSector(sector)
    await audioService.playDirectionalAlert(sector, 'warning')
    setTimeout(() => setPlayingSector(null), 800)
  }, [])

  const testCritical = useCallback(async () => {
    await audioService.playTone('critical')
    triggerHaptic('criticalAlert')
  }, [])

  return (
    <div className={`space-y-4 ${compact ? '' : 'panel-card'}`}>
      {!compact && (
        <div className="flex items-center justify-between mb-2">
          <div>
            <h3 className="text-sm font-semibold text-text-primary">Audio & Haptic Alerts</h3>
            <p className="text-[11px] text-text-muted mt-0.5">Directional audio and vibration feedback</p>
          </div>
          <Waves className="w-4 h-4 text-text-muted" />
        </div>
      )}

      {/* Audio Toggle */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {audioEnabled ? <Volume2 className="w-4 h-4 text-brand-orange" /> : <VolumeX className="w-4 h-4 text-text-muted" />}
          <span className="text-sm text-text-secondary">Spatial Audio</span>
        </div>
        <button
          role="switch"
          aria-checked={audioEnabled}
          aria-label={`Spatial audio ${audioEnabled ? 'on' : 'off'}`}
          className={`relative w-9 h-5 rounded-full transition-colors ${audioEnabled ? 'bg-brand-orange' : 'bg-surface-border'}`}
          onClick={handleToggleAudio}
        >
          <motion.div
            className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm"
            animate={{ left: audioEnabled ? '18px' : '2px' }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          />
        </button>
      </div>

      {/* Volume Slider */}
      {audioEnabled && (
        <motion.div
          className="space-y-1"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-text-muted">Volume</span>
            <span className="text-[11px] font-mono text-text-secondary">{volume}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={e => handleVolumeChange(Number(e.target.value))}
            className="w-full h-1.5 rounded-full appearance-none bg-surface cursor-pointer"
            style={{ accentColor: '#e8622a' }}
            aria-label="Audio volume"
          />
        </motion.div>
      )}

      {/* Directional Audio Tests */}
      {audioEnabled && (
        <div>
          <p className="text-[10px] text-text-muted uppercase tracking-wide mb-2">Test Directional Audio</p>
          <div className="grid grid-cols-2 gap-1.5">
            {SECTOR_DEMO_ITEMS.map(item => (
              <button
                key={item.sector}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs transition-all ${
                  playingSector === item.sector
                    ? 'bg-brand-orange/20 border-brand-orange/40 text-brand-orange'
                    : 'border-surface-border text-text-muted hover:border-surface-border2 hover:text-text-primary'
                }`}
                onClick={() => testSectorAudio(item.sector)}
                aria-label={`Test ${item.label}`}
              >
                <MapPin className="w-3 h-3" />
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Critical Alert Test */}
      {audioEnabled && (
        <button
          className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs hover:bg-red-500/20 transition-colors"
          onClick={testCritical}
          aria-label="Test critical alert with haptics"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          Test Critical Alert + Haptic
        </button>
      )}

      {/* Haptics Toggle */}
      {isHapticsSupported() && (
        <div className="flex items-center justify-between pt-1 border-t border-surface-border">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400" />
            <span className="text-sm text-text-secondary">Haptic Feedback</span>
          </div>
          <button
            role="switch"
            aria-checked={hapticsOn}
            aria-label={`Haptic feedback ${hapticsOn ? 'on' : 'off'}`}
            className={`relative w-9 h-5 rounded-full transition-colors ${hapticsOn ? 'bg-amber-400' : 'bg-surface-border'}`}
            onClick={handleToggleHaptics}
          >
            <motion.div
              className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm"
              animate={{ left: hapticsOn ? '18px' : '2px' }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            />
          </button>
        </div>
      )}
    </div>
  )
})

export default AudioControls
