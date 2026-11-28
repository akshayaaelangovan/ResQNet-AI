// scripts/seed.js
// Run with `npm run seed`. Pre-fetches and logs weather/terrain/FIRMS/vegetation
// data to Firestore (if configured) so the live demo can read from cache and
// never depends on an external API succeeding at judge-time.

require('dotenv').config();
const { fetchWeather } = require('../services/weatherService');
const { fetchTerrain } = require('../services/terrainService');
const { fetchHotspots } = require('../services/firmsService');
const { fetchVegetation } = require('../services/vegetationService');
const { runSimulation } = require('../services/simulationEngine');
const { firestoreAvailable, safeWrite } = require('../utils/firestore');
const { DEMO_REGION } = require('../data/demoRegion');

async function seed() {
  console.log('--- ResQNet seed script ---');
  console.log(`Firestore available: ${firestoreAvailable}`);

  const weather = await fetchWeather();
  const terrain = await fetchTerrain();
  const firms = await fetchHotspots();
  const vegetation = await fetchVegetation();

  console.log('Weather:', weather.source);
  console.log('Terrain:', terrain.source);
  console.log('FIRMS:', firms.source, `(${firms.hotspotCount} hotspots)`);
  console.log('Vegetation:', vegetation.source);

  // Pre-run the flagship deterministic scenario once so the seeded run is
  // available immediately (defensive — the live demo can also trigger this
  // via POST /api/simulation/run).
  const result = runSimulation({
    windSpeedKph: DEMO_REGION.cachedEnvironment.windSpeedKph,
    windDirectionDeg: DEMO_REGION.cachedEnvironment.windDirectionDeg,
    humidityPercent: DEMO_REGION.cachedEnvironment.humidityPercent,
    steps: 10,
    seed: Number(process.env.SIM_SEED) || 42,
  });

  console.log('Flagship simulation summary:', result.summary);

  if (firestoreAvailable) {
    await safeWrite('zones', 'flagship_seed_run', {
      ...result,
      createdAt: new Date().toISOString(),
      isSeedRun: true,
    });
    console.log('Flagship run cached to Firestore as flagship_seed_run.');
  } else {
    console.log('Firestore not configured — flagship run computed but not persisted. ' +
      'It will be recomputed identically at demo time (deterministic seed).');
  }

  console.log('--- Seed complete ---');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed script failed:', err);
  process.exit(1);
});
