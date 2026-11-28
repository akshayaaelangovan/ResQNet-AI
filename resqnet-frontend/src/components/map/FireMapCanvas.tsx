import { useEffect, useRef, memo } from 'react'

interface FireBlob {
  x: number
  y: number
  radius: number
  intensity: number
  pulseSpeed: number
  pulsePhase: number
}

interface Zone {
  x: number
  y: number
  width: number
  height: number
  label: string
  color: string
  type: 'fire' | 'safe' | 'shelter'
}

interface MapMarker {
  x: number
  y: number
  color: string
  label?: string
}

interface Props {
  activeLayer?: string
}

const FireMapCanvas = memo(function FireMapCanvas({ activeLayer = 'FIRE' }: Props) {

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)
  const timeRef = useRef(0)

  const blobs: FireBlob[] = [
    { x: 0.42, y: 0.42, radius: 0.14, intensity: 1, pulseSpeed: 0.025, pulsePhase: 0 },
    { x: 0.57, y: 0.48, radius: 0.09, intensity: 0.75, pulseSpeed: 0.02, pulsePhase: 1.2 },
    { x: 0.30, y: 0.52, radius: 0.11, intensity: 0.55, pulseSpeed: 0.018, pulsePhase: 2.4 },
    { x: 0.64, y: 0.36, radius: 0.07, intensity: 0.35, pulseSpeed: 0.022, pulsePhase: 0.6 },
  ]

  const zones: Zone[] = [
    { x: 0.355, y: 0.32, width: 0.215, height: 0.21, label: 'FIRE ORIGIN', color: '#e8622a', type: 'fire' },
    { x: 0.13, y: 0.63, width: 0.18, height: 0.22, label: 'SAFE ZONE', color: '#22c55e', type: 'safe' },
    { x: 0.72, y: 0.63, width: 0.18, height: 0.22, label: 'SHELTER', color: '#22c55e', type: 'shelter' },
  ]

  const markers: MapMarker[] = [
    { x: 0.61, y: 0.22, color: '#f59e0b' },
    { x: 0.275, y: 0.53, color: '#f59e0b' },
    { x: 0.22, y: 0.74, color: '#22c55e', label: '' },
    { x: 0.81, y: 0.74, color: '#22c55e', label: '' },
  ]

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resize = () => {
      const parent = canvas.parentElement
      if (parent) {
        canvas.width = parent.clientWidth
        canvas.height = parent.clientHeight
      }
    }
    resize()
    const ro = new ResizeObserver(resize)
    if (canvas.parentElement) {
      ro.observe(canvas.parentElement)
    }

    const drawGrid = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      ctx.strokeStyle = 'rgba(255,255,255,0.04)'
      ctx.lineWidth = 0.5
      const step = 60
      for (let x = 0; x < w; x += step) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke()
      }
      for (let y = 0; y < h; y += step) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
      }
    }

    const drawBlob = (ctx: CanvasRenderingContext2D, blob: FireBlob, w: number, h: number, t: number) => {
      const x = blob.x * w
      const y = blob.y * h
      const pulse = 1 + Math.sin(t * blob.pulseSpeed * 60 + blob.pulsePhase) * 0.06
      const r = blob.radius * Math.min(w, h) * pulse

      // Outer glow (green vegetation)
      const vegGrad = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 1.9)
      vegGrad.addColorStop(0, `rgba(20,60,20,${0.5 * blob.intensity})`)
      vegGrad.addColorStop(1, 'rgba(20,60,20,0)')
      ctx.beginPath()
      ctx.arc(x, y, r * 1.9, 0, Math.PI * 2)
      ctx.fillStyle = vegGrad
      ctx.fill()

      // Fire core gradient
      const fireGrad = ctx.createRadialGradient(x, y, 0, x, y, r)
      fireGrad.addColorStop(0, `rgba(255,60,20,${0.95 * blob.intensity})`)
      fireGrad.addColorStop(0.35, `rgba(220,80,20,${0.7 * blob.intensity})`)
      fireGrad.addColorStop(0.7, `rgba(180,100,20,${0.4 * blob.intensity})`)
      fireGrad.addColorStop(1, 'rgba(150,80,20,0)')
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fillStyle = fireGrad
      ctx.fill()
    }

    const drawDashedRect = (
      ctx: CanvasRenderingContext2D,
      zone: Zone,
      w: number, h: number, dashOffset: number
    ) => {
      const x = zone.x * w
      const y = zone.y * h
      const zw = zone.width * w
      const zh = zone.height * h

      ctx.save()
      ctx.strokeStyle = zone.color
      ctx.lineWidth = 1.5
      ctx.setLineDash([8, 6])
      ctx.lineDashOffset = -dashOffset
      ctx.globalAlpha = 0.85
      ctx.strokeRect(x, y, zw, zh)
      ctx.restore()

      // Label
      ctx.save()
      ctx.fillStyle = zone.color
      ctx.font = `bold 10px 'Space Grotesk', sans-serif`
      ctx.letterSpacing = '2px'
      ctx.globalAlpha = 0.9
      const labelX = x + zw / 2
      const labelY = y + zh / 2 + (zone.type === 'fire' ? -8 : 0)
      ctx.textAlign = 'center'
      ctx.fillText(zone.label, labelX, labelY)
      ctx.restore()

      // Green dot for safe/shelter
      if (zone.type === 'safe' || zone.type === 'shelter') {
        const dotPulse = 1 + Math.sin(timeRef.current * 0.04) * 0.3
        ctx.save()
        ctx.globalAlpha = 0.85 * dotPulse
        ctx.fillStyle = '#22c55e'
        ctx.beginPath()
        ctx.arc(labelX, labelY + 12, 5, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }

    const drawTrajectoryLine = (
      ctx: CanvasRenderingContext2D,
      w: number, h: number, dashOffset: number
    ) => {
      // Main spread direction NE
      const points = [
        [0.46, 0.46], [0.69, 0.22]
      ]
      ctx.save()
      ctx.strokeStyle = 'rgba(232,98,42,0.6)'
      ctx.lineWidth = 1.2
      ctx.setLineDash([6, 5])
      ctx.lineDashOffset = -dashOffset
      ctx.beginPath()
      ctx.moveTo(points[0][0] * w, points[0][1] * h)
      ctx.lineTo(points[1][0] * w, points[1][1] * h)
      ctx.stroke()

      // Lines to safe zones
      const safeLines = [
        [[0.42, 0.53], [0.22, 0.72]],
        [[0.53, 0.53], [0.81, 0.72]],
        [[0.31, 0.55], [0.22, 0.72]],
      ]
      ctx.strokeStyle = 'rgba(232,98,42,0.4)'
      safeLines.forEach(([from, to]) => {
        ctx.beginPath()
        ctx.moveTo(from[0] * w, from[1] * h)
        ctx.lineTo(to[0] * w, to[1] * h)
        ctx.stroke()
      })
      ctx.restore()
    }

    const drawMarkers = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
      markers.forEach(marker => {
        const x = marker.x * w
        const y = marker.y * h
        const pulse = 1 + Math.sin(t * 0.03) * 0.2

        // Outer ring
        ctx.save()
        ctx.globalAlpha = 0.4 * pulse
        ctx.strokeStyle = marker.color
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(x, y, 10 * pulse, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()

        // Dot
        ctx.save()
        ctx.fillStyle = marker.color
        ctx.globalAlpha = 0.9
        ctx.beginPath()
        ctx.arc(x, y, 5, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      })
    }

    let dashOffset = 0

    const draw = () => {
      const w = canvas.width
      const h = canvas.height
      timeRef.current++
      dashOffset = (dashOffset + 0.35) % 14

      // Background
      ctx.fillStyle = '#0d1a0d'
      ctx.fillRect(0, 0, w, h)

      drawGrid(ctx, w, h)

      // Blobs
      blobs.forEach(blob => drawBlob(ctx, blob, w, h, timeRef.current))

      // Trajectory
      drawTrajectoryLine(ctx, w, h, dashOffset)

      // Zones
      zones.forEach(zone => drawDashedRect(ctx, zone, w, h, dashOffset))

      // Markers
      drawMarkers(ctx, w, h, timeRef.current)

      // "FIRE ORIGIN" pulsing text
      const fo = zones[0]
      const textPulse = 0.6 + Math.sin(timeRef.current * 0.04) * 0.4
      ctx.save()
      ctx.globalAlpha = textPulse
      ctx.fillStyle = '#e8622a'
      ctx.font = `bold 11px 'Space Grotesk', sans-serif`
      ctx.textAlign = 'center'
      ctx.letterSpacing = '3px'
      ctx.fillText('FIRE ORIGIN', (fo.x + fo.width / 2) * w, (fo.y + fo.height / 2) * h - 18)
      ctx.restore()

      animRef.current = requestAnimationFrame(draw)
    }

    draw()

    return () => {
      cancelAnimationFrame(animRef.current)
      ro.disconnect()
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full block"
      role="img"
      aria-label="Interactive Fire Spread Map"
    />
  )
})

export default FireMapCanvas
