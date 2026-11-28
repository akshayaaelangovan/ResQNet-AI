// data/demoRegion.js
// The single flagship scenario, fully rehearsed. All other regions are secondary.
// A dry, windy Himalayan foothill forest belt — geographically plausible,
// dramatic enough to visually demo, and fully deterministic.

const GRID_WIDTH = 30;
const GRID_HEIGHT = 30;

// Simple seeded PRNG (mulberry32) so vegetation/terrain generation is
// reproducible across runs — required for the determinism rule.
function mulberry32(seed) {
  return function random() {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateVegetationGrid(seed = 42) {
  const rand = mulberry32(seed);
  const grid = [];
  // Perlin-ish smoothing via low-frequency sine terms keeps it "geographically
  // plausible" (dense forest core, sparser toward edges) rather than pure noise.
  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    for (let x = 0; x < GRID_WIDTH; x += 1) {
      const base =
        0.5 +
        0.3 * Math.sin(x / 5) * Math.cos(y / 6) +
        0.2 * (rand() - 0.5);
      grid.push(Math.min(1, Math.max(0, base)));
    }
  }
  return grid; // flat array, index = y * GRID_WIDTH + x, values 0-1
}

function generateSlopeGrid(seed = 43) {
  const rand = mulberry32(seed);
  const grid = [];
  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    for (let x = 0; x < GRID_WIDTH; x += 1) {
      // Ridge running diagonally through the region — slope rises toward it.
      const distFromRidge = Math.abs(x - y) / GRID_WIDTH;
      const base = 1 - distFromRidge + 0.1 * (rand() - 0.5);
      grid.push(Math.min(1, Math.max(0, base)));
    }
  }
  return grid;
}

const DEMO_REGION = {
  regionId: 'uttarakhand_foothills',
  name: 'Uttarakhand Forest Belt (Demo Region)',
  center: { lat: 30.0668, lon: 79.0193 },
  gridWidth: GRID_WIDTH,
  gridHeight: GRID_HEIGHT,
  cellSizeMeters: 200,
  ignitionOrigin: { x: 6, y: 6 }, // where the fire starts in the flagship run
  // Cached "live" environmental data — used as fallback when external APIs
  // are unreachable, and as the default for the demo (per reliability rule).
  cachedEnvironment: {
    windSpeedKph: 28,
    windDirectionDeg: 45, // NE
    humidityPercent: 18,
    temperatureC: 34,
    fetchedAt: '2026-07-01T06:00:00.000Z',
    source: 'cached_fallback',
  },
  vegetationGrid: generateVegetationGrid(42),
  slopeGrid: generateSlopeGrid(43),
};

module.exports = {
  GRID_WIDTH,
  GRID_HEIGHT,
  DEMO_REGION,
  mulberry32,
};
