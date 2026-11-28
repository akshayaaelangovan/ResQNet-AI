// routes/zones.js
const express = require('express');
const simCache = require('../utils/simCache');
const { deriveZonesFromGrid } = require('../utils/zoneUtils');
const { rankZones } = require('../services/priorityScoring');

const router = express.Router();

// GET /api/zones?runId=optional
router.get('/', async (req, res) => {
  try {
    const { runId } = req.query;
    const run = runId ? simCache.getRun(runId) : simCache.getLatestRun();

    if (!run) {
      return res.status(404).json({
        success: false,
        error: 'No simulation run available. POST /api/simulation/run first.',
      });
    }

    const lastStep = run.history[run.history.length - 1];
    const zones = deriveZonesFromGrid(lastStep.grid, run.gridWidth, run.gridHeight);
    const ranked = rankZones(zones);

    res.json({ success: true, runId: run.runId, zones: ranked });
  } catch (err) {
    console.error('[zones] error:', err);
    res.status(500).json({ success: false, error: 'Failed to derive zones.' });
  }
});

module.exports = router;
