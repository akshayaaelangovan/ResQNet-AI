/**
 * ws.ts — WebSocket hook for ResQNet real-time updates
 *
 * Connects to the backend WebSocket server (via Vite proxy at /ws or direct
 * ws://localhost:4000). Handles:
 *   - auto-reconnect with exponential backoff
 *   - typed message dispatch to registered listeners
 *   - cleanup on unmount
 *
 * Usage:
 *   const { connected } = useWebSocket({
 *     onWelfareCheckCreated: (report) => setReports(prev => [report, ...prev]),
 *     onDonationCreated: (data) => setTotal(data.runningTotal),
 *   })
 */

import { useEffect, useRef, useState, useCallback } from 'react'
import type { WelfareReport, DonationData } from './api'

export interface WSMessage {
  type:
    | 'welfare_check_created'
    | 'welfare_check_updated'
    | 'donation_created'
    | 'simulation_run'
    | 'sim_update'
    | string
  [key: string]: unknown
}

export interface UseWebSocketOptions {
  onWelfareCheckCreated?: (report: WelfareReport) => void
  onWelfareCheckUpdated?: (report: WelfareReport) => void
  onDonationCreated?: (data: { donation: DonationData; runningTotal: number }) => void
  onSimulationRun?: (data: unknown) => void
  onSimUpdate?: (run: any) => void
  onMessage?: (msg: WSMessage) => void
}

const WS_URL =
  import.meta.env.VITE_WS_URL ||
  (typeof window !== 'undefined'
    ? `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws`
    : 'ws://localhost:4000/ws')

const MAX_BACKOFF_MS = 30_000

export function useWebSocket(options: UseWebSocketOptions = {}) {
  const [connected, setConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const backoffRef = useRef(1000)
  const mountedRef = useRef(true)
  const optionsRef = useRef(options)
  optionsRef.current = options

  const connect = useCallback(() => {
    if (!mountedRef.current) return

    try {
      const ws = new WebSocket(WS_URL)
      wsRef.current = ws

      ws.onopen = () => {
        if (!mountedRef.current) { ws.close(); return }
        setConnected(true)
        backoffRef.current = 1000 // reset backoff on success
      }

      ws.onclose = () => {
        if (!mountedRef.current) return
        setConnected(false)
        wsRef.current = null
        // Reconnect with exponential backoff
        const delay = backoffRef.current
        backoffRef.current = Math.min(delay * 2, MAX_BACKOFF_MS)
        setTimeout(connect, delay)
      }

      ws.onerror = () => {
        // onclose fires after onerror, so reconnect is handled there
        setConnected(false)
      }

      ws.onmessage = (event) => {
        try {
          const msg: WSMessage = JSON.parse(event.data)
          const opts = optionsRef.current

          switch (msg.type) {
            case 'welfare_check_created':
              opts.onWelfareCheckCreated?.(msg.report as WelfareReport)
              break
            case 'welfare_check_updated':
              opts.onWelfareCheckUpdated?.(msg.report as WelfareReport)
              break
            case 'donation_created':
              opts.onDonationCreated?.(msg as unknown as { donation: DonationData; runningTotal: number })
              break
            case 'simulation_run':
              opts.onSimulationRun?.(msg)
              break
            case 'sim_update':
              opts.onSimUpdate?.(msg.run)
              break
          }
          opts.onMessage?.(msg)
        } catch {
          // Ignore non-JSON messages
        }
      }
    } catch {
      // WebSocket constructor can throw in SSR / test contexts
      const delay = backoffRef.current
      backoffRef.current = Math.min(delay * 2, MAX_BACKOFF_MS)
      setTimeout(connect, delay)
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    connect()
    return () => {
      mountedRef.current = false
      wsRef.current?.close()
      wsRef.current = null
    }
  }, [connect])

  return { connected }
}
