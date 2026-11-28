// utils/simCache.js
// In-memory fallback cache for simulation runs. This closes the gap where,
// without Firestore configured, zones/resources/evacuation routes would have
// nowhere to read the latest simulation output from.
//
// Firestore (when available) remains the source of truth; this is purely
// the offline/no-credentials fallback, kept in sync on every write.

const cache = {
  latestRunId: null,
  runs: new Map(), // runId -> simulation result object
};

const MAX_RUNS = 20;

function setRun(runId, result) {
  cache.runs.set(runId, result);
  cache.latestRunId = runId;

  // Bound memory growth — keep only the most recent MAX_RUNS entries.
  if (cache.runs.size > MAX_RUNS) {
    const oldestKey = cache.runs.keys().next().value;
    cache.runs.delete(oldestKey);
  }
}

function getRun(runId) {
  return cache.runs.get(runId) || null;
}

function getLatestRun() {
  if (!cache.latestRunId) return null;
  return cache.runs.get(cache.latestRunId) || null;
}

function getLatestRunId() {
  return cache.latestRunId;
}

function clear() {
  cache.runs.clear();
  cache.latestRunId = null;
}

module.exports = {
  setRun,
  getRun,
  getLatestRun,
  getLatestRunId,
  clear,
};
