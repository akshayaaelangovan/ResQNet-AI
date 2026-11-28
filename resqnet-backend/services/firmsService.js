// services/firmsService.js
// NASA FIRMS (MODIS/VIIRS) active fire hotspot detection.
const axios = require('axios');
const { safeWrite, firestoreAvailable } = require('../utils/firestore');
const { DEMO_REGION } = require('../data/demoRegion');

const TIMEOUT_MS = 4000;

// A handful of plausible hotspot points near the demo region, used whenever
// the live FIRMS call fails or no MAP_KEY is configured. Kept small and
// deterministic so the "confirmed satellite detection" overlay never looks
// like noise on the map.
const CACHED_HOTSPOTS = [
  { lat: 30.071, lon: 79.024, brightness: 331.2, confidence: 'high', acqDate: '2026-07-10' },
  { lat: 30.068, lon: 79.021, brightness: 345.1, confidence: 'high', acqDate: '2026-07-10' },
  { lat: 30.066, lon: 79.018, brightness: 350.8, confidence: 'nominal', acqDate: '2026-07-10' },
  { lat: 30.064, lon: 79.015, brightness: 362.4, confidence: 'high', acqDate: '2026-07-10' },
  { lat: 30.062, lon: 79.013, brightness: 341.0, confidence: 'nominal', acqDate: '2026-07-10' },
  { lat: 30.059, lon: 79.010, brightness: 312.8, confidence: 'low', acqDate: '2026-07-10' },
  { lat: 30.079, lon: 79.033, brightness: 340.5, confidence: 'high', acqDate: '2026-07-10' },
];

async function fetchHotspots() {
  const mapKey = process.env.FIRMS_MAP_KEY;
  let hotspots;
  let source = 'live';

  if (!mapKey) {
    hotspots = CACHED_HOTSPOTS;
    source = 'cached_fallback_no_key';
  } else {
    try {
      const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${mapKey}/VIIRS_SNPP_NRT/${DEMO_REGION.center.lon - 0.5},${DEMO_REGION.center.lat - 0.5},${DEMO_REGION.center.lon + 0.5},${DEMO_REGION.center.lat + 0.5}/1`;
      const { data } = await axios.get(url, { timeout: TIMEOUT_MS });
      hotspots = parseCsv(data);
      
      // If no active fires are detected, use the cached mock data for demonstration purposes
      if (hotspots.length === 0) {
        hotspots = CACHED_HOTSPOTS;
        source = 'live_empty_fallback_to_cache';
      }
    } catch (err) {
      console.warn('[firmsService] live fetch failed, using cached fallback:', err.message);
      hotspots = CACHED_HOTSPOTS;
      source = 'cached_fallback_error';
    }
  }

  const logEntry = {
    hotspotCount: hotspots.length,
    hotspots,
    source,
    fetchedAt: new Date().toISOString(),
  };

  if (firestoreAvailable) {
    await safeWrite('environment_logs', undefined, { type: 'firms', ...logEntry });
  }

  return logEntry;
}

function parseCsv(csvText) {
  const lines = csvText.trim().split('\n');
  if (lines.length < 2) return [];
  const headers = lines[0].split(',');
  return lines.slice(1).map((line) => {
    const cols = line.split(',');
    const row = {};
    headers.forEach((h, i) => {
      row[h.trim()] = cols[i];
    });
    return {
      lat: parseFloat(row.latitude),
      lon: parseFloat(row.longitude),
      brightness: parseFloat(row.bright_ti4 || row.brightness || 0),
      confidence: row.confidence || 'nominal',
      acqDate: row.acq_date,
    };
  });
}

module.exports = { fetchHotspots };
