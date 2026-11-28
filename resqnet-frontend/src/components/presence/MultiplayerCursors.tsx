import { useState, useEffect, useRef, useCallback, memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { PresenceUser } from '../../services/presence'

interface Props {
  users: PresenceUser[]
  containerRef?: React.RefObject<HTMLElement>
}

const MultiplayerCursors = memo(function MultiplayerCursors({ users }: Props) {
  if (users.length === 0) return null

  return (
    <div className="pointer-events-none fixed inset-0 z-[8000] overflow-hidden" aria-hidden="true">
      <AnimatePresence>
        {users.map(user => (
          <PresenceCursor key={user.uid} user={user} />
        ))}
      </AnimatePresence>
    </div>
  )
})

function PresenceCursor({ user }: { user: PresenceUser }) {
  const x = `${user.cursorX * 100}%`
  const y = `${user.cursorY * 100}%`

  return (
    <motion.div
      className="absolute"
      style={{ left: x, top: y, transform: 'translate(-50%, -50%)' }}
      initial={{ opacity: 0, scale: 0 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      layout
    >
      {/* Cursor dot */}
      <div
        className="relative w-3 h-3 rounded-full border-2 border-white/30"
        style={{ backgroundColor: user.color }}
      >
        {/* Pulse ring */}
        <motion.div
          className="absolute inset-0 rounded-full"
          style={{ backgroundColor: user.color }}
          animate={{ scale: [1, 2.5], opacity: [0.5, 0] }}
          transition={{ duration: 1.5, repeat: Infinity }}
        />
      </div>

      {/* Name tag */}
      <motion.div
        className="absolute top-4 left-2 flex items-center gap-1.5 px-2 py-1 rounded-lg shadow-panel whitespace-nowrap"
        style={{ backgroundColor: user.color + 'dd', border: `1px solid ${user.color}` }}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[9px] font-bold text-white">
          {user.initials}
        </span>
        <span className="text-[10px] font-semibold text-white max-w-[100px] truncate">
          {user.displayName}
        </span>
        {user.sector && (
          <span className="text-[9px] text-white/70 font-normal">
            · {user.sector}
          </span>
        )}
      </motion.div>
    </motion.div>
  )
}

/* ─── Presence Bar (shows in TopBar) ────────────────────────────── */
export function PresenceBar({ users }: { users: PresenceUser[] }) {
  if (users.length === 0) return null

  return (
    <div className="flex items-center gap-1" aria-label={`${users.length} commander(s) online`}>
      {/* Avatar stack */}
      <div className="flex items-center -space-x-2">
        {users.slice(0, 3).map(user => (
          <div
            key={user.uid}
            className="w-6 h-6 rounded-full border-2 border-bg-secondary flex items-center justify-center text-[9px] font-bold text-white"
            style={{ backgroundColor: user.color }}
            title={`${user.displayName}${user.sector ? ` — ${user.sector}` : ''}`}
          >
            {user.initials}
          </div>
        ))}
        {users.length > 3 && (
          <div className="w-6 h-6 rounded-full border-2 border-bg-secondary bg-surface flex items-center justify-center text-[9px] text-text-muted">
            +{users.length - 3}
          </div>
        )}
      </div>

      <div className="hidden xl:flex items-center gap-1 ml-1">
        <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
        <span className="text-[10px] text-text-muted">
          {users.length} online
        </span>
      </div>
    </div>
  )
}

export default MultiplayerCursors
