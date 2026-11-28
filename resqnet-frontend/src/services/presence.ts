/**
 * Firebase Realtime Database Presence Service
 * Tracks online commanders, their cursor positions, and active sectors.
 */

import { getDatabase, ref, set, onValue, onDisconnect, serverTimestamp, push, off } from 'firebase/database'
import type { Database, DatabaseReference } from 'firebase/database'

export type PresenceUser = {
  uid: string
  displayName: string
  initials: string
  color: string
  sector: string | null
  cursorX: number
  cursorY: number
  lastSeen: number | object
  online: boolean
}

// Deterministic colors for each user
const USER_COLORS = [
  '#e8622a', '#3b82f6', '#22c55e', '#f59e0b',
  '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16',
]

function colorForUid(uid: string): string {
  let hash = 0
  for (let i = 0; i < uid.length; i++) hash = uid.charCodeAt(i) + ((hash << 5) - hash)
  return USER_COLORS[Math.abs(hash) % USER_COLORS.length]
}

class PresenceService {
  private db: Database | null = null
  private selfRef: DatabaseReference | null = null
  private allRef: DatabaseReference | null = null
  private uid: string | null = null
  private listeners: ((users: PresenceUser[]) => void)[] = []

  init(database: Database) {
    this.db = database
  }

  async join(uid: string, displayName: string): Promise<void> {
    if (!this.db) return
    this.uid = uid
    const initials = displayName.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || 'IC'
    const color = colorForUid(uid)

    this.selfRef = ref(this.db, `presence/${uid}`)
    this.allRef = ref(this.db, 'presence')

    const userData: PresenceUser = {
      uid, displayName, initials, color,
      sector: null,
      cursorX: 0.5,
      cursorY: 0.5,
      lastSeen: serverTimestamp(),
      online: true,
    }

    await set(this.selfRef, userData)

    // Auto-remove on disconnect
    await onDisconnect(this.selfRef).set({ ...userData, online: false, lastSeen: serverTimestamp() })

    // Listen for all presence changes
    onValue(this.allRef, (snap) => {
      if (!snap.exists()) return
      const users: PresenceUser[] = []
      snap.forEach(child => {
        const val = child.val() as PresenceUser
        if (val.online && val.uid !== this.uid) {
          users.push(val)
        }
      })
      this.listeners.forEach(l => l(users))
    })
  }

  async updateSector(sector: string): Promise<void> {
    if (!this.selfRef) return
    await set(ref(this.db!, `presence/${this.uid}/sector`), sector)
  }

  async updateCursor(x: number, y: number): Promise<void> {
    if (!this.selfRef || !this.uid) return
    await set(ref(this.db!, `presence/${this.uid}/cursorX`), x)
    await set(ref(this.db!, `presence/${this.uid}/cursorY`), y)
  }

  onUsersChange(cb: (users: PresenceUser[]) => void): () => void {
    this.listeners.push(cb)
    return () => {
      this.listeners = this.listeners.filter(l => l !== cb)
    }
  }

  async leave(): Promise<void> {
    if (this.selfRef) {
      await set(this.selfRef, null)
    }
    if (this.allRef) {
      off(this.allRef)
    }
    this.listeners = []
  }
}

export const presenceService = new PresenceService()
