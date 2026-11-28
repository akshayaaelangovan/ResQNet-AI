// routes/welfareCheck.js
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { safeWrite, safeQuery, firestoreAvailable } = require('../utils/firestore');
const { welfareChecks } = require('../utils/memoryStore');
const { rankReports } = require('../services/priorityScoring');
const { deriveZonesFromGrid } = require('../utils/zoneUtils');
const simCache = require('../utils/simCache');
const { broadcast } = require('../websocket/simSocket');
const { requireAuth } = require('../utils/authMiddleware');
const { sendEmergencyAlerts } = require('../services/notificationService');

const router = express.Router();
const VALID_STATUSES = ['Reported', 'Dispatched', 'Resolved'];

// POST /api/welfare-check
// Framing requirement: this "routes reports for prioritization" — never a
// guaranteed rescue outcome. Enforced in response copy, not just UI.
router.post('/', requireAuth, async (req, res) => {
  try {
    const {
      reporterName,
      reporterContact,
      subjectDescription,
      situationDetails,
      location, // { x, y } grid coords, or { lat, lon } raw — normalized by caller/frontend
      vulnerabilityFlags = [],
      mapsLink,
    } = req.body || {};

    if (!reporterName || !location) {
      return res.status(400).json({ success: false, error: 'reporterName and location are required.' });
    }

    const reportId = uuidv4();
    const report = {
      reportId,
      reporterName,
      reporterContact: reporterContact || null,
      subjectDescription: subjectDescription || null,
      situationDetails: situationDetails || null,
      location,
      vulnerabilityFlags,
      mapsLink: mapsLink || null,
      status: 'Reported',
      reportedAt: new Date().toISOString(),
    };

    // Always keep in-memory copy so the flow works even without Firestore.
    welfareChecks.set(reportId, report);

    if (firestoreAvailable) {
      await safeWrite('welfare_checks', reportId, report);
    }

    // Broadcast to any connected Fire Dept dashboards for real-time update.
    broadcast({ type: 'welfare_check_created', report });

    // Fire off SMS + WhatsApp alerts (non-blocking — never fails the request)
    sendEmergencyAlerts(report).catch((err) =>
      console.warn('[welfare-check] Notification error:', err.message)
    );

    res.status(201).json({
      success: true,
      report,
      note: 'This report has been routed for prioritization. It does not guarantee an immediate rescue outcome.',
    });
  } catch (err) {
    console.error('[welfare-check POST] error:', err);
    res.status(500).json({ success: false, error: 'Failed to submit welfare-check report.' });
  }
});

// GET /api/welfare-check — ranked by priority against current fire zones
router.get('/', async (req, res) => {
  try {
    let reports = [];
    if (firestoreAvailable) {
      reports = await safeQuery('welfare_checks');
      reports = reports.filter((r) => !r._verification);
    }
    const byId = new Map(reports.map((r) => [r.reportId, r]));
    for (const r of welfareChecks.values()) {
      if (!byId.has(r.reportId)) {
        byId.set(r.reportId, r);
      }
    }
    reports = Array.from(byId.values());

    const run = simCache.getLatestRun();
    let zones = [];
    if (run) {
      const lastStep = run.history[run.history.length - 1];
      zones = deriveZonesFromGrid(lastStep.grid, run.gridWidth, run.gridHeight);
    }

    const ranked = rankReports(reports, zones);
    res.json({ success: true, reports: ranked });
  } catch (err) {
    console.error('[welfare-check GET] error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch welfare-check reports.' });
  }
});

// PATCH /api/welfare-check/:id/status — Reported -> Dispatched -> Resolved
router.patch('/:id/status', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        error: `status must be one of: ${VALID_STATUSES.join(', ')}`,
      });
    }

    let existing = welfareChecks.get(id);
    if (firestoreAvailable && !existing) {
      const { safeGet } = require('../utils/firestore');
      existing = await safeGet('welfare_checks', id);
    }
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Report not found.' });
    }

    const updated = { ...existing, status, statusUpdatedAt: new Date().toISOString() };
    welfareChecks.set(id, updated);

    if (firestoreAvailable) {
      await safeWrite('welfare_checks', id, updated);
    }

    broadcast({ type: 'welfare_check_updated', report: updated });

    res.json({ success: true, report: updated });
  } catch (err) {
    console.error('[welfare-check PATCH] error:', err);
    res.status(500).json({ success: false, error: 'Failed to update report status.' });
  }
});

module.exports = router;
