// scripts/finalSanityCheck.js
// Group F: final syntax/boot sanity pass. Requires every route, service,
// and util module directly — surfaces any broken import/syntax error
// immediately, independent of whether the server actually boots.

const path = require('path');

const modules = [
  '../server.js', // will execute + start listening; see note below
];

const nonBootModules = [
  '../routes/environment.js',
  '../routes/simulation.js',
  '../routes/zones.js',
  '../routes/evacuation.js',
  '../routes/resources.js',
  '../routes/welfareCheck.js',
  '../routes/donation.js',
  '../services/weatherService.js',
  '../services/terrainService.js',
  '../services/firmsService.js',
  '../services/vegetationService.js',
  '../services/simulationEngine.js',
  '../services/geminiService.js',
  '../services/priorityScoring.js',
  '../services/evacuationService.js',
  '../services/resourceAllocation.js',
  '../utils/firestore.js',
  '../utils/simCache.js',
  '../utils/zoneUtils.js',
  '../utils/memoryStore.js',
  '../websocket/simSocket.js',
  '../data/demoRegion.js',
];

let failures = 0;

console.log('--- ResQNet Group F: Final Syntax / Boot Sanity Check ---\n');
console.log('(Run this with the server NOT already running on port 4000.)\n');

for (const mod of nonBootModules) {
  try {
    require(path.join(__dirname, mod));
    console.log(`[PASS] ${mod} loads cleanly`);
  } catch (err) {
    console.log(`[FAIL] ${mod} — ${err.message}`);
    failures++;
  }
}

console.log('\n--- Summary ---');
if (failures === 0) {
  console.log('All non-boot modules load without error.');
  console.log('Now manually confirm: run "npm start" and check for the');
  console.log('"ResQNet backend listening on port 4000" line with no errors.');
} else {
  console.log(`${failures} module(s) failed to load. See [FAIL] lines above.`);
}
process.exitCode = failures === 0 ? 0 : 1;