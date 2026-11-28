// services/terrainService.js
const axios = require('axios');
const { safeWrite, firestoreAvailable } = require('../utils/firestore');
const { DEMO_REGION } = require('../data/demoRegion');

const TIMEOUT_MS = 4000;

async function fetchTerrain(lat = DEMO_REGION.center.lat, lon = DEMO_REGION.center.lon) {
  const baseUrl = process.env.OPENTOPODATA_BASE_URL || 'https://api.opentopodata.org/v1/srtm90m';
  let elevationM;
  let source = 'live';

  try {
    const { data } = await axios.get(baseUrl, {
      params: { locations: `${lat},${lon}` },
      timeout: TIMEOUT_MS,
    });
    elevationM = data.results && data.results[0] ? data.results[0].elevation : null;
    if (elevationM === null || elevationM === undefined) throw new Error('empty result');
  } catch (err) {
    console.warn('[terrainService] live fetch failed, using cached fallback:', err.message);
    elevationM = 1450; // representative Himalayan foothill elevation
    source = 'cached_fallback_error';
  }

  // Slope isn't directly returned by a single-point OpenTopoData call — in the
  // deployed version this samples a small neighborhood of points to derive
  // gradient. Here we use the demo region's pre-generated slope grid as the
  // representative value for this scenario (cached, deterministic).
  const avgSlope01 =
    DEMO_REGION.slopeGrid.reduce((s, v) => s + v, 0) / DEMO_REGION.slopeGrid.length;

  const logEntry = {
    elevationM,
    avgSlope01: Number(avgSlope01.toFixed(3)),
    source,
    fetchedAt: new Date().toISOString(),
  };

  if (firestoreAvailable) {
    await safeWrite('environment_logs', undefined, { type: 'terrain', ...logEntry });
  }

  return logEntry;
}

module.exports = { fetchTerrain };
