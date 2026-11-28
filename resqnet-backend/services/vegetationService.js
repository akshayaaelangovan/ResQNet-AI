// services/vegetationService.js
// There's no single "live" vegetation density API used here; per the brief
// this uses a geographically plausible hand-crafted grid instead — but it's
// still routed through the same fetch+log+normalize pattern as the others
// so environment_logs stays consistent, and so a real land-cover API could
// be dropped in later without touching callers.
const { safeWrite, firestoreAvailable } = require('../utils/firestore');
const { DEMO_REGION } = require('../data/demoRegion');

async function fetchVegetation() {
  const grid = DEMO_REGION.vegetationGrid; // already normalized 0-1
  const avgDensity01 = Number(
    (grid.reduce((s, v) => s + v, 0) / grid.length).toFixed(3)
  );

  const logEntry = {
    avgDensity01,
    gridSize: grid.length,
    source: 'deterministic_seeded_grid',
    fetchedAt: new Date().toISOString(),
  };

  if (firestoreAvailable) {
    await safeWrite('environment_logs', undefined, { type: 'vegetation', ...logEntry });
  }

  return { ...logEntry, grid };
}

module.exports = { fetchVegetation };
