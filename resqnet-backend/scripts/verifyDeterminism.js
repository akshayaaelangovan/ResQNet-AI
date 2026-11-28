// scripts/verifyDeterminism.js
// Group C verification: calls POST /api/simulation/run twice with identical
// inputs (the flagship demo scenario, seed=42) and diffs the results.
// Proves no unseeded Math.random() leaked into the simulation core.
//
// IMPORTANT: your server must already be running (npm start) in another
// terminal before you run this script.
//
// Run from project root:  node scripts/verifyDeterminism.js

require('dotenv').config();

const PORT = process.env.PORT || 4000;
const BASE_URL = `http://localhost:${PORT}`;

// Fixed request body — explicit seed so this test never depends on
// process.env.SIM_SEED, and useLiveData:false so weather/terrain/FIRMS
// network variance can't leak in either.
const REQUEST_BODY = {
  steps: 10,
  seed: 42,
  useLiveData: false,
};

// Fields that are EXPECTED to differ between runs by design (fresh UUID,
// fresh wall-clock timestamp). These are stripped before the deep-equal check.
const VOLATILE_TOP_LEVEL_FIELDS = ['runId', 'createdAt'];

// riskSummary is LLM narration text (Gemini) or a template fallback.
// It's compared separately and reported, but never fails the core determinism check,
// since real Gemini calls are not seeded and may legitimately vary in wording.
const NARRATION_FIELD = 'riskSummary';

async function runSimulation() {
  const res = await fetch(`${BASE_URL}/api/simulation/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(REQUEST_BODY),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Request failed with status ${res.status}: ${text}`);
  }

  return res.json();
}

function stripVolatileFields(payload) {
  const clone = JSON.parse(JSON.stringify(payload));
  VOLATILE_TOP_LEVEL_FIELDS.forEach((field) => delete clone[field]);
  delete clone[NARRATION_FIELD];
  return clone;
}

// Deep diff that reports the first N mismatched paths, rather than just
// true/false, so a failure is actually debuggable.
function deepDiff(a, b, path = '', diffs = []) {
  if (diffs.length >= 10) return diffs; // cap output

  if (typeof a !== typeof b) {
    diffs.push(`${path || '(root)'}: type mismatch (${typeof a} vs ${typeof b})`);
    return diffs;
  }

  if (a === null || b === null || typeof a !== 'object') {
    if (a !== b) diffs.push(`${path || '(root)'}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);
    return diffs;
  }

  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) {
      diffs.push(`${path}: array/non-array mismatch`);
      return diffs;
    }
    if (a.length !== b.length) {
      diffs.push(`${path}: array length mismatch (${a.length} vs ${b.length})`);
    }
    const len = Math.min(a.length, b.length);
    for (let i = 0; i < len && diffs.length < 10; i += 1) {
      deepDiff(a[i], b[i], `${path}[${i}]`, diffs);
    }
    return diffs;
  }

  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    if (diffs.length >= 10) break;
    deepDiff(a[key], b[key], path ? `${path}.${key}` : key, diffs);
  }
  return diffs;
}

(async () => {
  console.log('--- ResQNet Group C: Determinism Verification ---\n');
  console.log(`Target: ${BASE_URL}/api/simulation/run`);
  console.log(`Request body: ${JSON.stringify(REQUEST_BODY)}\n`);

  let runA;
  let runB;

  try {
    console.log('Running simulation call #1...');
    runA = await runSimulation();
    console.log('Running simulation call #2...');
    runB = await runSimulation();
  } catch (err) {
    console.error('\nFAILED to reach the server. Is `npm start` running in another terminal?');
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }

  const coreA = stripVolatileFields(runA);
  const coreB = stripVolatileFields(runB);

  const diffs = deepDiff(coreA, coreB);

  console.log('\n--- Core Simulation Determinism (grid, history, risk scores) ---');
  if (diffs.length === 0) {
    console.log('[PASS] Identical output across both runs (after stripping runId/createdAt).');
  } else {
    console.log(`[FAIL] Found ${diffs.length} mismatch(es):`);
    diffs.forEach((d) => console.log(`  - ${d}`));
  }

  console.log('\n--- Narration Field (riskSummary) — informational only ---');
  const narrationA = JSON.stringify(runA[NARRATION_FIELD]);
  const narrationB = JSON.stringify(runB[NARRATION_FIELD]);
  if (narrationA === narrationB) {
    console.log('[MATCH] riskSummary identical both runs (template fallback or deterministic).');
  } else {
    console.log('[DIFFERS] riskSummary text differs between runs.');
    console.log('This is expected if a real GEMINI_API_KEY is configured (LLM text is unseeded).');
    console.log(`  Run 1: ${narrationA}`);
    console.log(`  Run 2: ${narrationB}`);
  }

  console.log('\n--- Summary ---');
  console.log(`Group C verification: ${diffs.length === 0 ? 'COMPLETE — simulation core is deterministic' : 'FAILED — see mismatches above, check for unseeded Math.random() in simulationEngine.js'}`);

  process.exit(diffs.length === 0 ? 0 : 1);
})();