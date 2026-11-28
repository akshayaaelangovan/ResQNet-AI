// routes/environment.js
const express = require('express');
const { fetchWeather } = require('../services/weatherService');
const { fetchTerrain } = require('../services/terrainService');
const { fetchHotspots } = require('../services/firmsService');
const { fetchVegetation } = require('../services/vegetationService');

const router = express.Router();

// GET /api/environment/current — cached-by-default combined snapshot
router.get('/current', async (req, res) => {
  try {
    const [weather, terrain, firms, vegetation] = await Promise.all([
      fetchWeather(),
      fetchTerrain(),
      fetchHotspots(),
      fetchVegetation(),
    ]);
    res.json({ success: true, weather, terrain, firms, vegetation });
  } catch (err) {
    console.error('[environment/current] error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch environmental data.' });
  }
});

// POST /api/environment/refresh — bonus "Refresh Live Data" button.
// Same handler as /current; separated only so the frontend can distinguish
// an explicit user-triggered refresh from the automatic on-load fetch.
router.post('/refresh', async (req, res) => {
  try {
    const [weather, terrain, firms, vegetation] = await Promise.all([
      fetchWeather(),
      fetchTerrain(),
      fetchHotspots(),
      fetchVegetation(),
    ]);
    res.json({ success: true, refreshedAt: new Date().toISOString(), weather, terrain, firms, vegetation });
  } catch (err) {
    console.error('[environment/refresh] error:', err);
    res.status(500).json({ success: false, error: 'Failed to refresh environmental data.' });
  }
});

module.exports = router;
