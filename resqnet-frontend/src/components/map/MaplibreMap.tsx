import { useMemo, useState } from 'react'
import Map, { Source, Layer } from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { SimulationRun, EnvironmentResponse } from '../../lib/api'

interface Props {
  sim: SimulationRun | null
  env: EnvironmentResponse | null
  timelineValue: number
}

// Center of Uttarakhand Demo Region
const CENTER_LAT = 30.0668
const CENTER_LON = 79.0193

// Math for converting meters to lat/lon degrees
const R = 6378137 // Earth's radius in meters
const meterToLat = (dy: number) => (dy / R) * (180 / Math.PI)
const meterToLon = (dx: number, lat: number) => (dx / (R * Math.cos((lat * Math.PI) / 180))) * (180 / Math.PI)

export default function MaplibreMap({ sim, env, timelineValue }: Props) {
  const [viewState, setViewState] = useState({
    longitude: CENTER_LON,
    latitude: CENTER_LAT - 0.05, // offset slightly to look up at it
    zoom: 12.5,
    pitch: 60,
    bearing: -20
  })

  // Generate GeoJSON from the simulation grid
  const geojson = useMemo(() => {
    if (!sim) return null
    const historyStep = Math.min(timelineValue, sim.history.length - 1)
    const grid = sim.history[historyStep].grid
    const cellSize = 200 // meters

    const dLat = meterToLat(cellSize)
    const dLon = meterToLon(cellSize, CENTER_LAT)

    const topLat = CENTER_LAT + (sim.gridHeight / 2) * dLat
    const leftLon = CENTER_LON - (sim.gridWidth / 2) * dLon

    const features: any[] = []

    for (let y = 0; y < sim.gridHeight; y++) {
      for (let x = 0; x < sim.gridWidth; x++) {
        const state = grid[y * sim.gridWidth + x]
        // Only draw burning (2) and burned (3)
        if (state === 0 || state === 1) continue

        const north = topLat - y * dLat
        const south = topLat - (y + 1) * dLat
        const west = leftLon + x * dLon
        const east = leftLon + (x + 1) * dLon

        // Generate properties for extrusion
        let height = 0
        let color = '#000000'
        let opacity = 0.8
        
        if (state === 2) {
          height = 300 // Tall flame columns
          color = '#ef4444' // Red
          opacity = 0.9
        } else if (state === 3) {
          height = 50 // Smoldering/Burned out
          color = '#171717' // Dark gray/black
          opacity = 0.8
        }

        features.push({
          type: 'Feature',
          properties: {
            state,
            height,
            color,
            opacity
          },
          geometry: {
            type: 'Polygon',
            coordinates: [[
              [west, north],
              [east, north],
              [east, south],
              [west, south],
              [west, north]
            ]]
          }
        })
      }
    }

    const gridGeoJSON = {
      type: 'FeatureCollection' as const,
      features: features
    }
    return gridGeoJSON
  }, [sim, timelineValue])

  // Convert FIRMS hotspots to GeoJSON points to render them in 3D
  const firmsGeojson = useMemo(() => {
    if (!env?.firms?.hotspots) return null
    return {
      type: 'FeatureCollection' as const,
      features: env.firms.hotspots.map(h => ({
        type: 'Feature' as const,
        properties: { brightness: h.brightness },
        geometry: { type: 'Point' as const, coordinates: [h.lon, h.lat] }
      }))
    }
  }, [env])

  const extrusionLayer: any = {
    id: 'fire-extrusion',
    type: 'fill-extrusion',
    paint: {
      'fill-extrusion-color': ['get', 'color'],
      'fill-extrusion-height': ['get', 'height'],
      'fill-extrusion-base': 0,
      'fill-extrusion-opacity': 0.85
    }
  }

  // A free base map style from Carto suitable for dark themes
  const mapStyle = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json"

  return (
    <div className="w-full h-full relative" style={{ background: '#0a0a0a' }}>
      <Map
        {...viewState}
        onMove={evt => setViewState(evt.viewState)}
        mapStyle={mapStyle}
        dragRotate={true}
        pitchWithRotate={true}
      >
        {geojson && (
          <Source id="fire-grid" type="geojson" data={geojson}>
            <Layer {...extrusionLayer} />
          </Source>
        )}
        
        {firmsGeojson && (
          <Source id="firms-hotspots" type="geojson" data={firmsGeojson}>
            <Layer 
              id="firms-points"
              type="circle"
              paint={{
                'circle-color': '#f97316',
                'circle-radius': 6,
                'circle-stroke-width': 2,
                'circle-stroke-color': '#ea580c',
                'circle-opacity': 0.8
              }}
            />
          </Source>
        )}
      </Map>
      
      {/* 3D control hint overlay */}
      <div className="absolute bottom-4 left-4 z-10 pointer-events-none text-[10px] text-white/50 bg-black/40 px-3 py-1.5 rounded-full border border-white/10 backdrop-blur-md">
        <span className="font-bold text-white/80">3D MODE</span> • Hold Right-Click to Pitch & Rotate
      </div>
    </div>
  )
}
