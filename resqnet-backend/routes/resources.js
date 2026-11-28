// routes/resources.js
const express = require('express');
const simCache = require('../utils/simCache');
const { deriveZonesFromGrid } = require('../utils/zoneUtils');
const { rankZones } = require('../services/priorityScoring');
const { allocateResources } = require('../services/resourceAllocation');
const { DEMO_REGION } = require('../data/demoRegion');
const { requireAuth } = require('../utils/authMiddleware');

const router = express.Router();

// Demo fleet — in a real deploy this would come from Firestore `resources` collection.
const DEMO_FLEET = [
  { id: 'truck_1', type: 'truck', location: { x: 2, y: 2 }, status: 'available' },
  { id: 'truck_2', type: 'truck', location: { x: 25, y: 4 }, status: 'available' },
  { id: 'crew_1', type: 'crew', location: { x: 10, y: 25 }, status: 'available' },
  { id: 'crew_2', type: 'crew', location: { x: 20, y: 20 }, status: 'available' },
];

// POST /api/resources/allocate  { runId?, resources? }
router.post('/allocate', requireAuth, async (req, res) => {
  try {
    const { runId, resources } = req.body || {};
    const run = runId ? simCache.getRun(runId) : simCache.getLatestRun();
    if (!run) {
      return res.status(404).json({
        success: false,
        error: 'No simulation run available. POST /api/simulation/run first.',
      });
    }

    const lastStep = run.history[run.history.length - 1];
    const zones = deriveZonesFromGrid(lastStep.grid, run.gridWidth, run.gridHeight);
    const ranked = rankZones(zones).filter((z) => z.burningCells > 0 || z.severity !== 'low');

    const fleet = resources && resources.length ? resources : DEMO_FLEET;
    const allocation = allocateResources(fleet, ranked, DEMO_REGION.cellSizeMeters);

    res.json({ success: true, runId: run.runId, ...allocation });
  } catch (err) {
    console.error('[resources/allocate] error:', err);
    res.status(500).json({ success: false, error: 'Failed to allocate resources.' });
  }
});

module.exports = router;
