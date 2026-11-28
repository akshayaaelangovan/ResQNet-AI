/**
 * Offline Storage Service — IndexedDB via `idb`
 * Provides caching for incidents, maps, and queued offline actions.
 */

import { openDB, IDBPDatabase } from 'idb'

const DB_NAME = 'resqnet-offline'
const DB_VERSION = 1

type OfflineAction = {
  id: string
  type: 'sos' | 'report' | 'update-resource'
  payload: Record<string, unknown>
  timestamp: number
  synced: boolean
}

type CachedIncident = {
  id: string
  location: string
  severity: string
  status: string
  time: string
  coords: string
  details: string
  cachedAt: number
}

let dbPromise: Promise<IDBPDatabase> | null = null

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('incidents')) {
          db.createObjectStore('incidents', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('actions')) {
          db.createObjectStore('actions', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings')
        }
      },
    })
  }
  return dbPromise
}

export const offlineStorage = {
  // Incidents cache
  async cacheIncidents(incidents: CachedIncident[]): Promise<void> {
    const db = await getDB()
    const tx = db.transaction('incidents', 'readwrite')
    await Promise.all([
      ...incidents.map(inc => tx.store.put({ ...inc, cachedAt: Date.now() })),
      tx.done,
    ])
  },

  async getCachedIncidents(): Promise<CachedIncident[]> {
    const db = await getDB()
    return db.getAll('incidents')
  },

  // Offline action queue
  async queueAction(action: Omit<OfflineAction, 'id' | 'synced'>): Promise<string> {
    const db = await getDB()
    const id = `action-${Date.now()}-${Math.random().toString(36).slice(2)}`
    await db.put('actions', { ...action, id, synced: false })
    return id
  },

  async getPendingActions(): Promise<OfflineAction[]> {
    const db = await getDB()
    const all = await db.getAll('actions')
    return all.filter((a: OfflineAction) => !a.synced)
  },

  async markActionSynced(id: string): Promise<void> {
    const db = await getDB()
    const action = await db.get('actions', id)
    if (action) {
      await db.put('actions', { ...action, synced: true })
    }
  },

  async getPendingCount(): Promise<number> {
    const pending = await this.getPendingActions()
    return pending.length
  },

  // Settings
  async saveSetting(key: string, value: unknown): Promise<void> {
    const db = await getDB()
    await db.put('settings', value, key)
  },

  async getSetting<T>(key: string): Promise<T | undefined> {
    const db = await getDB()
    return db.get('settings', key)
  },

  async getLastSyncTime(): Promise<number | undefined> {
    return this.getSetting<number>('lastSyncTime')
  },

  async setLastSyncTime(): Promise<void> {
    return this.saveSetting('lastSyncTime', Date.now())
  },
}
