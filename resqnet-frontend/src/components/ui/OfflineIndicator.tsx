import { useState, useEffect, useCallback, memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { WifiOff, RefreshCw, CheckCircle, Upload, Clock, AlertTriangle } from 'lucide-react'
import { offlineStorage } from '../../services/offlineStorage'

interface SyncState {
  pendingCount: number
  lastSyncTime: number | null
  syncing: boolean
}

const OfflineIndicator = memo(function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [showDetails, setShowDetails] = useState(false)
  const [sync, setSync] = useState<SyncState>({
    pendingCount: 0,
    lastSyncTime: null,
    syncing: false,
  })

  const refreshSyncState = useCallback(async () => {
    const [pendingCount, lastSyncTime] = await Promise.all([
      offlineStorage.getPendingCount(),
      offlineStorage.getLastSyncTime(),
    ])
    setSync(s => ({ ...s, pendingCount, lastSyncTime: lastSyncTime ?? null }))
  }, [])

  const handleSync = useCallback(async () => {
    if (!isOnline || sync.syncing) return
    setSync(s => ({ ...s, syncing: true }))

    try {
      const pending = await offlineStorage.getPendingActions()
      for (const action of pending) {
        // In production this would POST to your API
        await new Promise(r => setTimeout(r, 200))
        await offlineStorage.markActionSynced(action.id)
      }
      await offlineStorage.setLastSyncTime()
      await refreshSyncState()
    } finally {
      setSync(s => ({ ...s, syncing: false }))
    }
  }, [isOnline, sync.syncing, refreshSyncState])

  useEffect(() => {
    const onOnline  = () => { setIsOnline(true);  handleSync() }
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online',  onOnline)
    window.addEventListener('offline', onOffline)
    refreshSyncState()
    return () => {
      window.removeEventListener('online',  onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [handleSync, refreshSyncState])

  const formatTime = (ts: number | null) => {
    if (!ts) return 'Never'
    const diff = Math.floor((Date.now() - ts) / 1000)
    if (diff < 60) return `${diff}s ago`
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
    return `${Math.floor(diff / 3600)}h ago`
  }

  if (isOnline && sync.pendingCount === 0) return null

  return (
    <AnimatePresence>
      <motion.div
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[9000]"
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 80, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 350, damping: 28 }}
      >
        <div
          className={`flex items-center gap-3 px-4 py-2.5 rounded-full border shadow-panel backdrop-blur-md cursor-pointer select-none ${
            isOnline
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
              : 'bg-red-500/10 border-red-500/30 text-red-400'
          }`}
          onClick={() => setShowDetails(s => !s)}
          role="status"
          aria-live="polite"
          aria-label={isOnline ? `${sync.pendingCount} actions pending sync` : 'You are offline'}
        >
          {isOnline ? (
            <Upload className="w-3.5 h-3.5" />
          ) : (
            <WifiOff className="w-3.5 h-3.5" />
          )}
          <span className="text-xs font-semibold">
            {isOnline
              ? `${sync.pendingCount} pending sync`
              : 'Offline Mode'
            }
          </span>

          {isOnline && sync.pendingCount > 0 && (
            <button
              className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 text-xs font-medium transition-colors"
              onClick={(e) => { e.stopPropagation(); handleSync() }}
              disabled={sync.syncing}
              aria-label="Sync pending actions"
            >
              <RefreshCw className={`w-3 h-3 ${sync.syncing ? 'animate-spin' : ''}`} />
              {sync.syncing ? 'Syncing...' : 'Sync'}
            </button>
          )}
        </div>

        {/* Expanded details */}
        <AnimatePresence>
          {showDetails && (
            <motion.div
              className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-72 bg-surface-card border border-surface-border rounded-xl shadow-panel p-4"
              initial={{ opacity: 0, y: 8, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.95 }}
              transition={{ duration: 0.15 }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-text-primary">Sync Status</span>
                  {isOnline
                    ? <CheckCircle className="w-3.5 h-3.5 text-green-400" />
                    : <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                  }
                </div>

                <div className="space-y-2 text-[11px]">
                  <div className="flex items-center justify-between text-text-muted">
                    <span className="flex items-center gap-1.5">
                      <Upload className="w-3 h-3" />
                      Queued actions
                    </span>
                    <span className={sync.pendingCount > 0 ? 'text-amber-400 font-semibold' : 'text-green-400'}>
                      {sync.pendingCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-text-muted">
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      Last synced
                    </span>
                    <span>{formatTime(sync.lastSyncTime)}</span>
                  </div>
                  <div className="flex items-center justify-between text-text-muted">
                    <span>Network</span>
                    <span className={isOnline ? 'text-green-400' : 'text-red-400'}>
                      {isOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>
                </div>

                {!isOnline && (
                  <p className="text-[10px] text-text-muted leading-relaxed border-t border-surface-border pt-2">
                    Cached maps and incidents are available. New actions will be queued and synced when connectivity is restored.
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  )
})

export default OfflineIndicator
