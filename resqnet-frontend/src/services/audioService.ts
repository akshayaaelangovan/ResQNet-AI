/**
 * Spatial Audio Service — Web Audio API
 * Plays directional alerts based on the geographic sector (East = right, West = left, etc.)
 */

export type AudioSector = 'North' | 'NorthEast' | 'East' | 'SouthEast' | 'South' | 'SouthWest' | 'West' | 'NorthWest' | 'Center'
export type AlertTone = 'critical' | 'warning' | 'info' | 'success' | 'sos'

// Pan value: -1 (full left) to 1 (full right), 0 = center
const sectorPanMap: Record<AudioSector, number> = {
  NorthWest:  -0.8,
  West:       -1.0,
  SouthWest:  -0.8,
  North:       0.0,
  Center:      0.0,
  South:       0.0,
  NorthEast:   0.8,
  East:        1.0,
  SouthEast:   0.8,
}

// Frequency profiles for different alert types (in Hz)
const toneProfiles: Record<AlertTone, { frequencies: number[], duration: number, type: OscillatorType }> = {
  critical: { frequencies: [880, 1100, 880], duration: 0.15, type: 'square' },
  warning:  { frequencies: [660, 880],        duration: 0.2,  type: 'sawtooth' },
  info:     { frequencies: [440, 660],        duration: 0.25, type: 'sine' },
  success:  { frequencies: [440, 523, 659],   duration: 0.18, type: 'sine' },
  sos:      { frequencies: [880, 880, 880],   duration: 0.1,  type: 'square' },
}

class AudioService {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private _volume = 0.7
  private _enabled = true

  private getCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.setValueAtTime(this._volume, this.ctx.currentTime)
      this.masterGain.connect(this.ctx.destination)
    }
    return this.ctx
  }

  get volume() { return this._volume }
  set volume(val: number) {
    this._volume = Math.max(0, Math.min(1, val))
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this._volume, this.ctx.currentTime)
    }
  }

  get enabled() { return this._enabled }
  set enabled(val: boolean) { this._enabled = val }

  isSupported(): boolean {
    return 'AudioContext' in window || 'webkitAudioContext' in window
  }

  async playDirectionalAlert(sector: AudioSector, tone: AlertTone): Promise<void> {
    if (!this._enabled || !this.isSupported()) return

    try {
      const ctx = this.getCtx()
      // Resume if suspended (autoplay policy)
      if (ctx.state === 'suspended') await ctx.resume()

      const profile = toneProfiles[tone]
      const panValue = sectorPanMap[sector]
      const startTime = ctx.currentTime

      profile.frequencies.forEach((freq, i) => {
        const osc = ctx.createOscillator()
        const gainNode = ctx.createGain()
        const panner = ctx.createStereoPanner()

        osc.type = profile.type
        osc.frequency.setValueAtTime(freq, startTime)
        panner.pan.setValueAtTime(panValue, startTime)

        const noteStart = startTime + i * (profile.duration + 0.05)
        const noteEnd = noteStart + profile.duration

        gainNode.gain.setValueAtTime(0, noteStart)
        gainNode.gain.linearRampToValueAtTime(0.6, noteStart + 0.02)
        gainNode.gain.linearRampToValueAtTime(0, noteEnd)

        osc.connect(gainNode)
        gainNode.connect(panner)
        panner.connect(this.masterGain!)

        osc.start(noteStart)
        osc.stop(noteEnd + 0.05)
      })
    } catch (err) {
      console.warn('[AudioService] Playback failed:', err)
    }
  }

  async playTone(tone: AlertTone): Promise<void> {
    return this.playDirectionalAlert('Center', tone)
  }
}

export const audioService = new AudioService()
