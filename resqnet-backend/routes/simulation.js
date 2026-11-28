// routes/simulation.js
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { runSimulation } = require('../services/simulationEngine');
const { generateRiskSummary } = require('../services/geminiService');
const { fetchWeather } = require('../services/weatherService');
const { fetchTerrain } = require('../services/terrainService');
const { safeWrite, firestoreAvailable } = require('../utils/firestore');
const simCache = require('../utils/simCache');
const { DEMO_REGION } = require('../data/demoRegion');
const { requireAuth } = require('../utils/authMiddleware');

const router = express.Router();
let autoPilotInterval = null;
let currentAutoSteps = 10;

// POST /api/simulation/run
router.post('/run', requireAuth, async (req, res) => {
  try {
    const {
      steps = 10,
      seed,
      windSpeedKph,
      windDirectionDeg,
      humidityPercent,
      useLiveData = false,
    } = req.body || {};

    const stepsNum = Number(steps);
    if (!Number.isInteger(stepsNum) || stepsNum < 1 || stepsNum > 200) {
      return res.status(400).json({
        success: false,
        error: 'steps must be an integer between 1 and 200.',
      });
    }

    let inputs;
    if (useLiveData) {
      const weather = await fetchWeather();
      inputs = {
        windSpeedKph: weather.windSpeedKph,
        windDirectionDeg: weather.windDirectionDeg,
        humidityPercent: weather.humidityPercent,
      };
    } else {
      // Flagship deterministic scenario defaults — never depends on network.
      inputs = {
        windSpeedKph: windSpeedKph ?? DEMO_REGION.cachedEnvironment.windSpeedKph,
        windDirectionDeg: windDirectionDeg ?? DEMO_REGION.cachedEnvironment.windDirectionDeg,
        humidityPercent: humidityPercent ?? DEMO_REGION.cachedEnvironment.humidityPercent,
      };
    }

    const result = runSimulation({
  ...inputs,
  steps: stepsNum,
  seed: seed ?? (Number(process.env.SIM_SEED) || 42),
});

    const riskSummary = await generateRiskSummary(result);

    const runId = uuidv4();
    const payload = { runId, ...result, riskSummary, createdAt: new Date().toISOString() };

    // Cache in both places: Firestore (source of truth when available) and
    // in-memory (fallback so zones/evacuation/resources always have somewhere
    // to read from, even with zero external dependencies).
    simCache.setRun(runId, payload);
    if (firestoreAvailable) {
      await safeWrite('zones', runId, payload);
    }

    res.json({ success: true, ...payload });
  } catch (err) {
    console.error('[simulation/run] error:', err);
    res.status(500).json({ success: false, error: 'Simulation failed to run.' });
  }
});

// GET /api/simulation/latest
router.get('/latest', async (req, res) => {
  try {
    let run = simCache.getLatestRun();

    if (!run && firestoreAvailable) {
      // Best-effort read from Firestore if in-memory cache is empty (e.g. server restarted).
      const { safeQuery } = require('../utils/firestore');
      const docs = await safeQuery('zones', (ref) => ref.orderBy('createdAt', 'desc').limit(1));
      run = docs[0] || null;
    }

    if (!run) {
      return res.status(404).json({ success: false, error: 'No simulation has been run yet.' });
    }
    res.json({ success: true, ...run, autoPilotActive: !!autoPilotInterval });
  } catch (err) {
    console.error('[simulation/latest] error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch latest simulation.' });
  }
});

// POST /api/simulation/auto-pilot
router.post('/auto-pilot', requireAuth, async (req, res) => {
  const { enabled } = req.body || {};

  if (enabled) {
    if (autoPilotInterval) clearInterval(autoPilotInterval);

    // Resume from where we were, or start at 10
    let run = simCache.getLatestRun();
    currentAutoSteps = run ? run.history.length : 10;

    console.log('[auto-pilot] Starting background simulation loop');
    autoPilotInterval = setInterval(async () => {
      try {
        currentAutoSteps += 2; // advance 2 steps per tick

        const weather = await fetchWeather().catch(() => DEMO_REGION.cachedEnvironment);
        const inputs = {
          windSpeedKph: weather.windSpeedKph || DEMO_REGION.cachedEnvironment.windSpeedKph,
          windDirectionDeg: weather.windDirectionDeg || DEMO_REGION.cachedEnvironment.windDirectionDeg,
          humidityPercent: weather.humidityPercent || DEMO_REGION.cachedEnvironment.humidityPercent,
        };

        const result = runSimulation({
          ...inputs,
          steps: currentAutoSteps,
          seed: Number(process.env.SIM_SEED) || 42,
        });

        // Update risk summary every 10 steps to save API calls
        let riskSummary = run ? run.riskSummary : null;
        if (currentAutoSteps % 10 === 0 || !riskSummary) {
          riskSummary = await generateRiskSummary(result).catch(() => riskSummary);
        }

        const runId = uuidv4();
        const payload = { runId, ...result, riskSummary, createdAt: new Date().toISOString() };

        simCache.setRun(runId, payload);
        
        // Save to firestore less frequently to save bandwidth/writes, but update cache immediately
        if (firestoreAvailable && currentAutoSteps % 10 === 0) {
          await safeWrite('zones', runId, payload);
        }

        const { broadcast } = require('../websocket/simSocket');
        broadcast({ type: 'sim_update', run: payload });
      } catch (err) {
        console.error('[auto-pilot] tick error:', err.message);
      }
    }, 5000); // tick every 5 seconds

    res.json({ success: true, status: 'Auto-pilot started', enabled: true });
  } else {
    if (autoPilotInterval) {
      clearInterval(autoPilotInterval);
      autoPilotInterval = null;
    }
    console.log('[auto-pilot] Stopped background simulation loop');
    res.json({ success: true, status: 'Auto-pilot stopped', enabled: false });
  }
});

module.exports = router;
