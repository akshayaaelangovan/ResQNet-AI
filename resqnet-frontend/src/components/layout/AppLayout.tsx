import { Outlet } from 'react-router-dom'
import { useState, useEffect, useCallback, useRef } from 'react'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import CommandPalette from '../commandPalette/CommandPalette'
import OfflineIndicator from '../ui/OfflineIndicator'
import MultiplayerCursors from '../presence/MultiplayerCursors'
import type { PresenceUser } from '../../services/presence'



export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen]     = useState(false)
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false)
  const presenceUsers: PresenceUser[]       = [] // wire to presenceService in production

  const openSidebar  = useCallback(() => setSidebarOpen(true),  [])
  const closeSidebar = useCallback(() => setSidebarOpen(false), [])

  // Lock body scroll when mobile nav is open
  useEffect(() => {
    if (sidebarOpen) {
      document.body.classList.add('nav-open')
    } else {
      document.body.classList.remove('nav-open')
    }
    return () => document.body.classList.remove('nav-open')
  }, [sidebarOpen])

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Close sidebar on Escape
      if (e.key === 'Escape') {
        closeSidebar()
        return
      }
      // Open command palette with Ctrl+K or Cmd+K
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        setCmdPaletteOpen(prev => !prev)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [closeSidebar])

  return (
    <div className="app-shell">
      {/* ── Command Palette (global, rendered at root) ── */}
      <CommandPalette
        open={cmdPaletteOpen}
        onClose={() => setCmdPaletteOpen(false)}
      />

      {/* ── Multiplayer Presence Cursors ── */}
      <MultiplayerCursors users={presenceUsers} />

      {/* ── Offline Indicator ── */}
      <OfflineIndicator />

      {/* ── Mobile overlay ── */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay lg:hidden"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* ── Sidebar ── */}
      <div className="hidden lg:flex flex-col">
        <Sidebar onClose={closeSidebar} />
      </div>
      <div className={`sidebar-drawer lg:hidden ${sidebarOpen ? 'open' : ''}`}>
        <Sidebar onClose={closeSidebar} mobileMode />
      </div>

      {/* ── Main content ── */}
      <div className="main-content">
        <TopBar
          onMenuClick={openSidebar}
          onCommandPalette={() => setCmdPaletteOpen(true)}
          presenceUsers={presenceUsers}
        />
        <main className="page-scroll">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
