/**
 * Haptic Feedback Utility
 * Uses the Vibration API (supported on mobile/Android Chrome)
 * Provides distinct vibration patterns for different event types.
 */

export type HapticPattern =
  | 'criticalAlert'
  | 'highRisk'
  | 'sosSubmitted'
  | 'deploymentComplete'
  | 'notificationReceived'
  | 'buttonTap'
  | 'success'
  | 'error'

const patterns: Record<HapticPattern, number | number[]> = {
  criticalAlert:       [100, 50, 100, 50, 200],  // SOS pattern
  highRisk:            [80, 60, 80],               // Double pulse
  sosSubmitted:        [50, 30, 50, 30, 300],      // Confirmation burst
  deploymentComplete:  [150],                       // Single solid
  notificationReceived:[40],                        // Quick tick
  buttonTap:           [10],                        // Micro feedback
  success:             [30, 20, 80],               // Short-long
  error:               [80, 40, 80, 40, 80],       // Triple buzz
}

let enabled = true

export function setHapticsEnabled(val: boolean) {
  enabled = val
}

export function isHapticsSupported(): boolean {
  return 'vibrate' in navigator
}

export function triggerHaptic(pattern: HapticPattern): void {
  if (!enabled || !isHapticsSupported()) return
  try {
    navigator.vibrate(patterns[pattern])
  } catch {
    // Silently fail if vibration not supported
  }
}
