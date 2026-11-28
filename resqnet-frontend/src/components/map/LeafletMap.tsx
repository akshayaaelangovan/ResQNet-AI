import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Rectangle, Tooltip, useMap, CircleMarker, Polyline } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { fetchResourceAllocation, fetchEvacuationRoute, type SimulationRun, type EnvironmentResponse, type ResourceAllocation, type EvacRoute } from '../../lib/api'

// Fix for leaflet icons in React
import L from 'leaflet'
import icon from 'leaflet/dist/images/marker-icon.png'
import iconShadow from 'leaflet/dist/images/marker-shadow.png'
let DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
})
L.Marker.prototype.options.icon = DefaultIcon

function MapResizer() {
  const map = useMap()
  useEffect(() => {
    setTimeout(() => {
      map.invalidateSize()
    }, 100)
  }, [map])
  return null
}

interface Props {
  sim: SimulationRun | null
  env: EnvironmentResponse | null
  activeLayer: string
  timelineValue: number
}

// Center of Uttarakhand Demo Region
const CENTER_LAT = 30.0668
const CENTER_LON = 79.0193

// Math for converting meters to lat/lon degrees
const R = 6378137 // Earth's radius in meters
const meterToLat = (dy: number) => (dy / R) * (180 / Math.PI)
const meterToLon = (dx: number, lat: number) => (dx / (R * Math.cos((lat * Math.PI) / 180))) * (180 / Math.PI)

export default function LeafletMap({ sim, env, activeLayer, timelineValue }: Props) {
  // Wait for component to mount before rendering map to avoid SSR/vite issues with leaflet
  const [mounted, setMounted] = useState(false)
  const [resources, setResources] = useState<ResourceAllocation | null>(null)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (activeLayer === 'RESOURCES' && sim) {
      fetchResourceAllocation(sim.runId)
        .then(res => {
          if (res.success) setResources(res)
        })
        .catch(err => {
          console.error('Resource fetch failed, using fallback demo data', err)
          setResources({
            success: true,
            runId: sim.runId,
            remainingAvailable: 0,
            unassignedZones: [],
            assignments: [
              {
                resourceId: 'truck_1',
                resourceType: 'truck',
                zoneId: 'zone-1',
                location: { x: 2, y: 2 },
                targetZoneLocation: { x: 10, y: 12 },
                distanceKm: 2.4,
                etaMinutes: 3.6
              },
              {
                resourceId: 'crew_1',
                resourceType: 'crew',
                zoneId: 'zone-2',
                location: { x: 25, y: 4 },
                targetZoneLocation: { x: 18, y: 15 },
                distanceKm: 3.1,
                etaMinutes: 4.8
              },
              {
                resourceId: 'truck_2',
                resourceType: 'truck',
                zoneId: 'zone-3',
                location: { x: 10, y: 25 },
                targetZoneLocation: { x: 15, y: 18 },
                distanceKm: 1.8,
                etaMinutes: 2.7
              }
            ]
          } as any)
        })
    }
  }, [activeLayer, sim])

  const [routes, setRoutes] = useState<EvacRoute[]>([])

  useEffect(() => {
    if (activeLayer === 'ROUTES' && sim) {
      const fetchRoutes = async () => {
        try {
          const r1 = await fetchEvacuationRoute({x: 12, y: 12}, {x: 2, y: 2}, sim.runId)
          const r2 = await fetchEvacuationRoute({x: 22, y: 18}, {x: 28, y: 28}, sim.runId)
          setRoutes([r1, r2])
        } catch (err) {
          console.error('Evac route fetch failed, using fallback', err)
          setRoutes([
            { path: [{x:12,y:12}, {x:11,y:11}, {x:10,y:10}, {x:9,y:9}, {x:8,y:8}, {x:2,y:2}], blocked: false },
            { path: [{x:22,y:18}, {x:23,y:19}, {x:24,y:20}, {x:28,y:28}], blocked: false }
          ] as any)
        }
      }
      fetchRoutes()
    }
  }, [activeLayer, sim])

  if (!mounted) return null

  // If we have a simulation, we compute the grid bounds
  let gridRects: React.ReactNode[] = []
  let resourceMarkers: React.ReactNode[] = []

  // Always show the fire grid if we have a simulation, regardless of active layer
  if (sim) {
    const historyStep = Math.min(timelineValue, sim.history.length - 1)
    const grid = sim.history[historyStep].grid
    const cellSize = 200 // meters

    const dLat = meterToLat(cellSize)
    const dLon = meterToLon(cellSize, CENTER_LAT)

    // Calculate top-left corner so that the entire grid is centered on CENTER_LAT, CENTER_LON
    const topLat = CENTER_LAT + (sim.gridHeight / 2) * dLat
    const leftLon = CENTER_LON - (sim.gridWidth / 2) * dLon

    for (let y = 0; y < sim.gridHeight; y++) {
      for (let x = 0; x < sim.gridWidth; x++) {
        const state = grid[y * sim.gridWidth + x]
        
        const north = topLat - y * dLat
        const south = topLat - (y + 1) * dLat
        const west = leftLon + x * dLon
        const east = leftLon + (x + 1) * dLon
        const bounds: L.LatLngBoundsExpression = [[south, west], [north, east]]

        let fillColor = 'transparent'
        let fillOpacity = 0
        const color = 'rgba(0,0,0,0.15)' // Dark grid lines for white map
        const weight = 1

        if (state === 0) {
          // Unburnable - transparent
        } else if (state === 1) {
          // Unburned - faint green
          fillColor = '#22c55e'
          fillOpacity = 0.05
        } else if (state === 2) {
          fillColor = '#ef4444' // Burning (red)
          fillOpacity = 0.7
        } else if (state === 3) {
          fillColor = '#000000' // Burned (black)
          fillOpacity = 0.85
        }

        gridRects.push(
          <Rectangle
            key={`${x}-${y}`}
            bounds={bounds}
            pathOptions={{ color, weight, fillColor, fillOpacity }}
          >
            {state > 1 && (
              <Tooltip direction="top" opacity={0.8}>
                <span className="text-gray-900 font-semibold">{state === 2 ? 'Burning' : 'Burned'}</span>
              </Tooltip>
            )}
          </Rectangle>
        )
      }
    }
  }

  if (activeLayer === 'RESOURCES' && resources && sim) {
    const dLat = meterToLat(200)
    const dLon = meterToLon(200, CENTER_LAT)
    const topLat = CENTER_LAT + (sim.gridHeight / 2) * dLat
    const leftLon = CENTER_LON - (sim.gridWidth / 2) * dLon

    resources.assignments.forEach((r, i) => {
        const resLat = topLat - (r.location.y + 0.5) * dLat
        const resLon = leftLon + (r.location.x + 0.5) * dLon
        const targetLat = topLat - (r.targetZoneLocation.y + 0.5) * dLat
        const targetLon = leftLon + (r.targetZoneLocation.x + 0.5) * dLon

        // Draw line from resource to target
        resourceMarkers.push(
          <Polyline
            key={`line-${i}`}
            positions={[[resLat, resLon], [targetLat, targetLon]]}
            pathOptions={{ color: '#3b82f6', weight: 2, dashArray: '5, 5' }}
          />
        )

        // Draw resource marker
        resourceMarkers.push(
          <CircleMarker
            key={`res-${i}`}
            center={[resLat, resLon]}
            radius={7}
            pathOptions={{
              color: '#1d4ed8',
              fillColor: '#3b82f6',
              fillOpacity: 0.9,
              weight: 2,
            }}
          >
            <Tooltip direction="top" opacity={0.9}>
              <div className="text-[10px] text-gray-900">
                <p className="font-bold text-blue-700 uppercase mb-1">{r.resourceType}</p>
                <p>ID: {r.resourceId}</p>
                <p>ETA: {r.etaMinutes} mins</p>
                <p>Distance: {r.distanceKm} km</p>
              </div>
            </Tooltip>
          </CircleMarker>
        )
      })
    }

  if (activeLayer === 'ROUTES' && routes.length > 0 && sim) {
    const dLat = meterToLat(200)
    const dLon = meterToLon(200, CENTER_LAT)
    const topLat = CENTER_LAT + (sim.gridHeight / 2) * dLat
    const leftLon = CENTER_LON - (sim.gridWidth / 2) * dLon

    routes.forEach((route, i) => {
      if (!route.path || route.path.length === 0) return

      const positions = route.path.map(pt => {
        return [
          topLat - (pt.y + 0.5) * dLat,
          leftLon + (pt.x + 0.5) * dLon
        ] as [number, number]
      })

      // Draw the main route line
      resourceMarkers.push(
        <Polyline
          key={`evac-route-${i}`}
          positions={positions}
          pathOptions={{ color: route.blocked ? '#ef4444' : '#22c55e', weight: 4, dashArray: '10, 10' }}
        >
          <Tooltip direction="top" opacity={0.9}>
            <div className="text-[10px] text-gray-900 font-bold">
              Evacuation Route {i + 1}
              {route.blocked && <span className="block text-red-500">Route Blocked!</span>}
            </div>
          </Tooltip>
        </Polyline>
      )

      // Start Marker (Evacuation Point)
      resourceMarkers.push(
        <CircleMarker
          key={`evac-start-${i}`}
          center={positions[0]}
          radius={6}
          pathOptions={{ color: '#000', fillColor: '#f59e0b', fillOpacity: 1, weight: 2 }}
        >
          <Tooltip direction="top">Evacuation Origin</Tooltip>
        </CircleMarker>
      )

      // End Marker (Safe Zone)
      resourceMarkers.push(
        <CircleMarker
          key={`evac-end-${i}`}
          center={positions[positions.length - 1]}
          radius={8}
          pathOptions={{ color: '#000', fillColor: '#22c55e', fillOpacity: 1, weight: 2 }}
        >
          <Tooltip direction="top">Safe Zone</Tooltip>
        </CircleMarker>
      )
    })
  }

  // Generate NASA FIRMS hotspot markers
  let firmsMarkers: React.ReactNode[] = []
  if ((activeLayer === 'SATELLITE' || activeLayer === 'FIRE') && env?.firms?.hotspots) {
    firmsMarkers = env.firms.hotspots.map((hotspot, i) => (
      <CircleMarker
        key={`firms-${i}`}
        center={[hotspot.lat, hotspot.lon]}
        radius={8}
        pathOptions={{
          color: '#ef4444',
          fillColor: '#ef4444',
          fillOpacity: 0.6,
          weight: 2,
        }}
      >
        <Tooltip direction="top" opacity={0.9}>
          <div className="text-[10px] text-gray-900">
            <p className="font-bold text-red-600 mb-1">NASA FIRMS Anomaly</p>
            <p>Brightness: {hotspot.brightness}K</p>
            <p>Confidence: <span className="uppercase">{hotspot.confidence}</span></p>
          </div>
        </Tooltip>
      </CircleMarker>
    ))
  }

  const isSatellite = activeLayer === 'SATELLITE'
  const isWeather = activeLayer === 'WEATHER'
  const isTerrain = activeLayer === 'TERRAIN'

  let tileUrl = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png'
  let attribution = '&copy; <a href="https://carto.com/">CARTO</a>'

  if (isSatellite) {
    tileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
    attribution = 'Tiles &copy; Esri'
  } else if (isTerrain) {
    tileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'
    attribution = 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, Intermap, iPC, USGS, FAO, NPS, NRCAN, GeoBase, Kadaster NL, Ordnance Survey, Esri Japan, METI, Esri China (Hong Kong), and the GIS User Community'
  }

  const OPENWEATHER_API_KEY = import.meta.env.VITE_OPENWEATHER_API_KEY || '5984b5d027455e83a9003be241a7b340'
  const weatherUrl = `https://tile.openweathermap.org/map/temp_new/{z}/{x}/{y}.png?appid=${OPENWEATHER_API_KEY}`

  return (
    <MapContainer
      center={[CENTER_LAT, CENTER_LON]}
      zoom={13}
      zoomControl={false}
      style={{ width: '100%', height: '100%', background: '#ffffff' }}
    >
      <MapResizer />
      <TileLayer
        key={isSatellite ? 'sat' : isTerrain ? 'topo' : 'light'}
        url={tileUrl}
        attribution={attribution}
      />
      {isWeather && (
        <TileLayer
          key="weather"
          url={weatherUrl}
          attribution='&copy; <a href="https://openweathermap.org/">OpenWeatherMap</a>'
          opacity={0.6}
        />
      )}
      {gridRects}
      {firmsMarkers}
      {resourceMarkers}
    </MapContainer>
  )
}
