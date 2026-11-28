// routes/evacuation.js
const express = require('express');
const simCache = require('../utils/simCache');
const { findEvacuationRoute } = require('../services/evacuationService');

const router = express.Router();

// POST /api/evacuation/route  { start: {x,y}, goal: {x,y}, runId? }
router.post('/route', async (req, res) => {
  try {
    const { start, goal, runId } = req.body || {};
    if (!start || !goal) {
      return res.status(400).json({ success: false, error: 'start and goal {x,y} are required.' });
    }

    const run = runId ? simCache.getRun(runId) : simCache.getLatestRun();
    if (!run) {
      return res.status(404).json({
        success: false,
        error: 'No simulation run available. POST /api/simulation/run first.',
      });
    }

    const lastStep = run.history[run.history.length - 1];
    const result = findEvacuationRoute(lastStep.grid, run.gridWidth, run.gridHeight, start, goal);

    res.json({
      success: true,
      runId: run.runId,
      ...result,
      warning: result.blocked
        ? 'No safe path found — destination may be encircled by fire. Consider an alternate safe zone.'
        : null,
    });
  } catch (err) {
    console.error('[evacuation/route] error:', err);
    res.status(500).json({ success: false, error: 'Failed to compute evacuation route.' });
  }
});

module.exports = router;
