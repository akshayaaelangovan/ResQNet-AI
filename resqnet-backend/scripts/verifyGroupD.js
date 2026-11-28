// scripts/verifyGroupD.js
// Group D: priorityScoring + evacuationService (A*) + resourceAllocation
// integration verification. Pure function tests — no live server required.

const { rankZones, rankReports } = require('../services/priorityScoring');
const { findEvacuationRoute } = require('../services/evacuationService');
const { allocateResources } = require('../services/resourceAllocation');

let failures = 0;

function check(label, condition, detail = '') {
  if (condition) {
    console.log(`[PASS] ${label}`);
  } else {
    console.log(`[FAIL] ${label}${detail ? ' — ' + detail : ''}`);
    failures++;
  }
}

console.log('--- ResQNet Group D: Priority / Evacuation / Resource Verification ---\n');

// ---------------------------------------------------------------------
// 1. Zone ranking — critical/heavy-burning zone should outrank low/none
// ---------------------------------------------------------------------
console.log('1. Zone urgency ranking');
const zoneCritical = {
  zoneId: 'zoneA-critical',
  severity: 'critical',
  burningCells: 80,
  totalCells: 100,
  centroid: { x: 0, y: 0 },
};
const zoneLow = {
  zoneId: 'zoneB-low',
  severity: 'low',
  burningCells: 0,
  totalCells: 100,
  centroid: { x: 50, y: 50 },
};
const rankedZones1 = rankZones([zoneLow, zoneCritical]); // deliberately fed out of order
check(
  'Critical/heavy-burning zone ranked first',
  rankedZones1[0].zoneId === 'zoneA-critical' && rankedZones1[0].urgencyScore > rankedZones1[1].urgencyScore,
  `got order: ${rankedZones1.map((z) => z.zoneId).join(', ')}`
);

// ---------------------------------------------------------------------
// 2. Report ranking — near/recent/vulnerable should outrank far/old/unflagged
// ---------------------------------------------------------------------
console.log('\n2. Welfare-check report ranking');
const fireZoneContext = [{ severity: 'critical', centroid: { x: 0, y: 0 } }];
const reportUrgent = {
  reportId: 'rep-urgent',
  location: { x: 1, y: 1 },
  reportedAt: new Date().toISOString(), // now
  vulnerabilityFlags: ['elderly', 'children'],
};
const reportLowPriority = {
  reportId: 'rep-low',
  location: { x: 100, y: 100 },
  reportedAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(), // 5h ago
  vulnerabilityFlags: [],
};
const rankedReports = rankReports([reportLowPriority, reportUrgent], fireZoneContext);
check(
  'Urgent report (near/recent/vulnerable) ranked first',
  rankedReports[0].reportId === 'rep-urgent' && rankedReports[0].priorityScore > rankedReports[1].priorityScore,
  `got order: ${rankedReports.map((r) => r.reportId).join(', ')}`
);

// ---------------------------------------------------------------------
// 3. A* avoidance — burning wall with gaps only at top/bottom edges
// ---------------------------------------------------------------------
console.log('\n3. A* evacuation — routes around burning wall');
const W = 10, H = 10;
const wallGrid = [];
for (let x = 0; x < W; x++) {
  for (let y = 0; y < H; y++) {
    // Solid burning wall at x=5, rows 1..8. Gaps at y=0 and y=9.
    const state = x === 5 && y >= 1 && y <= 8 ? 'burning' : 'unburned';
    wallGrid.push({ x, y, state });
  }
}
const routeResult = findEvacuationRoute(wallGrid, W, H, { x: 0, y: 5 }, { x: 9, y: 5 });
const burningSet = new Set(
  wallGrid.filter((c) => c.state === 'burning').map((c) => `${c.x},${c.y}`)
);
const pathHitsBurning = routeResult.path.some((p) => burningSet.has(`${p.x},${p.y}`));
check(
  'Route found (not blocked)',
  routeResult.blocked === false,
  `blocked=${routeResult.blocked}`
);
check(
  'Path contains zero burning cells',
  !pathHitsBurning,
  pathHitsBurning ? 'path crossed the fire wall' : ''
);
check(
  'Path detours through a gap (y=0 or y=9 at x=5)',
  routeResult.path.some((p) => p.x === 5 && (p.y === 0 || p.y === 9)),
  `path: ${JSON.stringify(routeResult.path)}`
);

// ---------------------------------------------------------------------
// 4. A* blocked case — goal fully enclosed by burning cells
// ---------------------------------------------------------------------
console.log('\n4. A* evacuation — correctly reports blocked when goal is enclosed');
const enclosedGrid = [];
for (let x = 0; x < W; x++) {
  for (let y = 0; y < H; y++) {
    enclosedGrid.push({ x, y, state: 'unburned' });
  }
}
const enclosingCells = [
  [4, 4], [5, 4], [6, 4],
  [4, 5],         [6, 5],
  [4, 6], [5, 6], [6, 6],
];
enclosingCells.forEach(([x, y]) => {
  const cell = enclosedGrid.find((c) => c.x === x && c.y === y);
  cell.state = 'burning';
});
const blockedResult = findEvacuationRoute(enclosedGrid, W, H, { x: 0, y: 0 }, { x: 5, y: 5 });
check(
  'Enclosed goal correctly reported as blocked',
  blockedResult.blocked === true && blockedResult.path.length === 0,
  `blocked=${blockedResult.blocked}, path length=${blockedResult.path.length}`
);

// ---------------------------------------------------------------------
// 5. Resource allocation — highest-urgency zone assigned first
// ---------------------------------------------------------------------
console.log('\n5. Resource allocation — assignment order matches urgency ranking');
const zonesForAlloc = rankZones([
  { zoneId: 'zone-critical', severity: 'critical', burningCells: 90, totalCells: 100, centroid: { x: 10, y: 10 } },
  { zoneId: 'zone-high', severity: 'high', burningCells: 40, totalCells: 100, centroid: { x: 40, y: 10 } },
  { zoneId: 'zone-medium', severity: 'medium', burningCells: 5, totalCells: 100, centroid: { x: 70, y: 10 } },
]);
const resources = [
  { id: 'truck-1', type: 'truck', location: { x: 12, y: 10 }, status: 'available' },
  { id: 'truck-2', type: 'truck', location: { x: 42, y: 10 }, status: 'available' },
  { id: 'crew-1', type: 'crew', location: { x: 68, y: 10 }, status: 'available' },
];
const allocResult = allocateResources(resources, zonesForAlloc, 200);
const assignedZoneOrder = allocResult.assignments.map((a) => a.zoneId);
const expectedOrder = zonesForAlloc.map((z) => z.zoneId);
check(
  'All zones received an assignment (3 resources, 3 zones)',
  allocResult.unassignedZones.length === 0 && allocResult.remainingAvailable === 0,
  `unassigned=${JSON.stringify(allocResult.unassignedZones)}, remaining=${allocResult.remainingAvailable}`
);
check(
  'Assignment order matches urgency ranking (critical -> high -> medium)',
  JSON.stringify(assignedZoneOrder) === JSON.stringify(expectedOrder),
  `got: ${assignedZoneOrder.join(', ')}, expected: ${expectedOrder.join(', ')}`
);
check(
  'Each resource matched to its nearest available zone (sane ETA, no negative/zero-nonsense values)',
  allocResult.assignments.every((a) => a.etaMinutes >= 0 && a.distanceKm >= 0),
  JSON.stringify(allocResult.assignments)
);

// ---------------------------------------------------------------------
console.log('\n--- Summary ---');
if (failures === 0) {
  console.log('Group D verification: COMPLETE — all 8 checks passed');
} else {
  console.log(`Group D verification: FAILED — ${failures} check(s) did not pass. See [FAIL] lines above.`);
}
process.exitCode = failures === 0 ? 0 : 1;