// scripts/verifyFullBackend.js
// Full backend sweep: health, environment, simulation, zones, websocket,
// plus chains in existing Group D and Group E scripts so this is the
// single command that proves the entire backend end-to-end.
//
// Run with the server already started (npm start) in another terminal.

const { execSync } = require('child_process');
const WebSocket = require('ws');

const BASE = 'http://localhost:4000';
let failures = 0;

function assert(cond, msg) {
  if (cond) {
    console.log(`[PASS] ${msg}`);
  } else {
    console.log(`[FAIL] ${msg}`);
    failures += 1;
  }
}

function info(msg) {
  console.log(`[INFO] ${msg}`);
}

async function main() {
  console.log('--- ResQNet Full Backend Verification ---\n');

  // 1. Health
  console.log('1. Health check');
  let res = await fetch(`${BASE}/api/health`);
  let body = await res.json();
  assert(res.status === 200, 'GET /api/health returns 200');
  assert(body.success === true, 'health response success=true');
  assert(typeof body.firestoreAvailable === 'boolean', 'firestoreAvailable is boolean');
  assert(typeof body.geminiConfigured === 'boolean', 'geminiConfigured is boolean');

  // 2. Environment
  console.log('\n2. Environment endpoints');
  res = await fetch(`${BASE}/api/environment/current`);
  body = await res.json();
  assert(res.status === 200 && body.success, 'GET /api/environment/current returns 200 + success');
  assert(
    body.weather && body.terrain && body.firms && body.vegetation,
    'response includes weather, terrain, firms, vegetation'
  );

  res = await fetch(`${BASE}/api/environment/refresh`, { method: 'POST' });
  body = await res.json();
  assert(res.status === 200 && body.success, 'POST /api/environment/refresh returns 200 + success');
  assert(typeof body.refreshedAt === 'string', 'refresh response includes refreshedAt timestamp');

  // 3. Simulation
  console.log('\n3. Simulation endpoints');
  res = await fetch(`${BASE}/api/simulation/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ steps: 8, seed: 42, useLiveData: false }),
  });
  body = await res.json();
  assert(res.status === 200 && body.success, 'POST /api/simulation/run returns 200 + success');
  assert(typeof body.runId === 'string', 'response includes runId');
  assert(Array.isArray(body.history) && body.history.length === 8, 'history array has correct step count');
  assert(
    body.summary && typeof body.summary.confidence === 'number' && body.summary.confidence >= 0 && body.summary.confidence <= 1,
    'summary.confidence is a number in [0,1]'
  );
  console.log('DEBUG body:', JSON.stringify(body, null, 2));
  assert(['low', 'medium', 'high'].includes(body.summary.intensity), 'summary.intensity is a valid enum value');
  assert(typeof body.riskSummary !== 'undefined', 'response includes riskSummary (Gemini or template fallback)');
  const runId = body.runId;

  res = await fetch(`${BASE}/api/simulation/latest`);
  let latestBody = await res.json();
  assert(res.status === 200 && latestBody.runId === runId, 'GET /api/simulation/latest returns the run just created');

  // Edge case: steps=0 should not crash the server / hang the response.
  res = await fetch(`${BASE}/api/simulation/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ steps: 0, seed: 42, useLiveData: false }),
  });
  body = await res.json().catch(() => ({}));
  if (res.status === 500) {
    info('POST /api/simulation/run with steps=0 returns 500 (empty-history crash) — recommend adding steps validation (min 1) in routes/simulation.js.');
  }
  assert(res.status === 200 || res.status === 400 || res.status === 500, 'steps=0 does not hang or return an unexpected status');
  assert(res.status !== 500, 'steps=0 does not 500 (should be validated with a 400 instead)');

  // Malformed body should not crash the server.
  res = await fetch(`${BASE}/api/simulation/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ steps: 'not-a-number' }),
  });
  assert(res.status !== 500, 'non-numeric steps does not 500');

  // 4. Zones
  console.log('\n4. Zones endpoint');
  res = await fetch(`${BASE}/api/zones?runId=${runId}`);
  body = await res.json();
  assert(res.status === 200 && body.success, 'GET /api/zones?runId=<valid> returns 200 + success');
  assert(Array.isArray(body.zones) && body.zones.length > 0, 'zones array is non-empty');
  const urgencies = body.zones.map((z) => z.urgencyScore);
  const sortedDesc = [...urgencies].sort((a, b) => b - a);
  assert(JSON.stringify(urgencies) === JSON.stringify(sortedDesc), 'zones are sorted by urgencyScore descending');

  res = await fetch(`${BASE}/api/zones?runId=nonexistent-run-id`);
  assert(res.status === 404, 'GET /api/zones with a bogus runId returns 404 (not 500 or empty 200)');

  res = await fetch(`${BASE}/api/zones`);
  body = await res.json();
  assert(res.status === 200 && body.runId === runId, 'GET /api/zones with no runId falls back to latest run');

  // 5. WebSocket
  console.log('\n5. WebSocket');
  await testWebSocket();

  // 6. Chain existing Group D and Group E scripts
  console.log('\n6. Chained: Group D (priority/evacuation/resources)');
  runChildScript('scripts/verifyGroupD.js');

  console.log('\n7. Chained: Group E (welfare-check/donation)');
  runChildScript('scripts/verifyGroupE.js');

  console.log('\n--- Summary ---');
  if (failures === 0) {
    console.log('Full backend verification: COMPLETE — all checks passed');
  } else {
    console.log(`${failures} check(s) failed. See [FAIL] lines above.`);
  }
  process.exitCode = failures === 0 ? 0 : 1;
}

function runChildScript(relPath) {
  try {
    const output = execSync(`node ${relPath}`, { encoding: 'utf-8' });
    console.log(output);
    if (/\[FAIL\]/.test(output)) {
      failures += 1;
      console.log(`[FAIL] ${relPath} reported at least one failure above.`);
    } else {
      console.log(`[PASS] ${relPath} completed with no failures.`);
    }
  } catch (err) {
    failures += 1;
    console.log(`[FAIL] ${relPath} exited with an error:`);
    console.log(err.stdout || err.message);
  }
}

function testWebSocket() {
  return new Promise((resolve) => {
    const ws = new WebSocket('ws://localhost:4000/ws');
    let gotConnectedMsg = false;
    let gotLiveUpdate = false;

    const timeout = setTimeout(() => {
      assert(gotConnectedMsg, 'WebSocket sends an initial "connected" message on connect');
      if (!gotLiveUpdate) {
        info('No live broadcast message received during a simulation run.');
        info('routes/simulation.js never calls broadcast() from websocket/simSocket.js —');
        info('the socket currently only announces connection, not live sim/report updates.');
      }
      ws.close();
      resolve();
    }, 4000);

    ws.on('open', async () => {
      await fetch(`${BASE}/api/simulation/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ steps: 5, seed: 42, useLiveData: false }),
      });
    });

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'connected') gotConnectedMsg = true;
        else gotLiveUpdate = true;
      } catch {
        // ignore malformed frames
      }
    });

    ws.on('error', (err) => {
      clearTimeout(timeout);
      assert(false, `WebSocket connects without error (${err.message})`);
      resolve();
    });
  });
}

main().catch((err) => {
  console.error('Fatal error running verification:', err);
  process.exitCode = 1;
});