// services/priorityScoring.js
// Ranks incoming welfare-check reports and risk zones by urgency:
// proximity to fire front + report recency + vulnerability flags.
// Explicit, tunable weights (mirrors the simulation engine's approach).

const { severityFromScore } = require('../utils/zoneUtils');

const WEIGHTS = {
  proximity: 0.45,
  recency: 0.25,
  vulnerability: 0.3,
};

const VULNERABILITY_FLAG_VALUES = {
  'no phone': 0.3,
  children: 0.3,
  elderly: 0.25,
  disability: 0.25,
  'medical emergency': 0.4,
};

function distance(a, b) {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

/**
 * proximityScore: 1.0 if report is at/inside the fire front, decaying with
 * distance from the nearest high-risk zone centroid.
 */
function proximityScore(reportLocation, zones) {
  if (!zones || zones.length === 0) return 0.3; // no zone context -> moderate default
  const distances = zones.map((z) => distance(reportLocation, z.centroid));
  const nearestIdx = distances.indexOf(Math.min(...distances));
  const nearestZone = zones[nearestIdx];
  const nearestDist = distances[nearestIdx];

  // Combine raw distance decay with the nearest zone's own severity.
  const decay = Math.max(0, 1 - nearestDist / 15); // 15 grid cells ~ falls to 0
  const severityBoost = { low: 0.2, medium: 0.5, high: 0.8, critical: 1.0 }[nearestZone.severity] ?? 0.3;
  return Math.min(1, 0.5 * decay + 0.5 * severityBoost);
}

function recencyScore(reportedAtIso, nowMs = Date.now()) {
  const reportedMs = new Date(reportedAtIso).getTime();
  if (Number.isNaN(reportedMs)) return 0.5;
  const ageMinutes = Math.max(0, (nowMs - reportedMs) / 60000);
  // Full urgency within first 15 min, decaying to near-0 by 3 hours.
  return Math.min(1, Math.max(0, 1 - ageMinutes / 180));
}

function vulnerabilityScore(flags = []) {
  if (!flags.length) return 0;
  const total = flags.reduce((sum, flag) => sum + (VULNERABILITY_FLAG_VALUES[flag.toLowerCase()] || 0.15), 0);
  return Math.min(1, total);
}

/**
 * Scores a single welfare-check report against current zones.
 */
function scoreReport(report, zones) {
  const prox = proximityScore(report.location, zones);
  const rec = recencyScore(report.reportedAt);
  const vuln = vulnerabilityScore(report.vulnerabilityFlags);

  const rawScore =
    WEIGHTS.proximity * prox + WEIGHTS.recency * rec + WEIGHTS.vulnerability * vuln;

  return {
    reportId: report.reportId,
    priorityScore: Number(rawScore.toFixed(3)),
    priorityLevel: severityFromScore(rawScore),
    breakdown: { proximity: prox, recency: rec, vulnerability: vuln },
  };
}

/**
 * Ranks a batch of welfare-check reports, highest priority first.
 */
function rankReports(reports, zones) {
  return reports
    .map((r) => ({ ...r, ...scoreReport(r, zones) }))
    .sort((a, b) => b.priorityScore - a.priorityScore);
}

/**
 * Ranks zones themselves by urgency (for resource allocation), based on
 * severity + burning cell count.
 */
function rankZones(zones) {
  const severityWeight = { low: 0.2, medium: 0.45, high: 0.75, critical: 1.0 };
  return zones
    .map((z) => ({
      ...z,
      urgencyScore: Number(
        (0.6 * (severityWeight[z.severity] ?? 0.3) + 0.4 * (z.burningCells / Math.max(1, z.totalCells))).toFixed(3)
      ),
    }))
    .sort((a, b) => b.urgencyScore - a.urgencyScore);
}

module.exports = { scoreReport, rankReports, rankZones, WEIGHTS };
