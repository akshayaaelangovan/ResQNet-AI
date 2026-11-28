// utils/zoneUtils.js
// Shared logic for deriving named risk zones out of the raw CA grid.
// Extracted so simulation/zones/evacuation/resources routes never duplicate
// this derivation and drift out of sync with each other.

const SEVERITY_THRESHOLDS = [
  { max: 0.25, level: 'low' },
  { max: 0.5, level: 'medium' },
  { max: 0.75, level: 'high' },
  { max: 1.01, level: 'critical' },
];

function severityFromScore(score) {
  const match = SEVERITY_THRESHOLDS.find((t) => score <= t.max);
  return match ? match.level : 'critical';
}

/**
 * Groups a flat CA grid (array of cells with {x, y, state, ignitionProbability})
 * into coarse "zones" (e.g. by fixed block size) for the dashboard and
 * downstream evacuation/resource logic, which don't need cell-level granularity.
 */
function deriveZonesFromGrid(grid, gridWidth, gridHeight, blockSize = 5) {
  const zones = [];
  const blocksX = Math.ceil(gridWidth / blockSize);
  const blocksY = Math.ceil(gridHeight / blockSize);

  for (let by = 0; by < blocksY; by += 1) {
    for (let bx = 0; bx < blocksX; bx += 1) {
      const cellsInBlock = grid.filter(
        (c) => Math.floor(c.x / blockSize) === bx && Math.floor(c.y / blockSize) === by
      );
      if (cellsInBlock.length === 0) continue;

      const avgProb =
        cellsInBlock.reduce((sum, c) => sum + c.ignitionProbability, 0) / cellsInBlock.length;
      const burningCount = cellsInBlock.filter((c) => c.state === 'burning').length;
      const burnedCount = cellsInBlock.filter((c) => c.state === 'burned').length;

      zones.push({
        zoneId: `zone_${bx}_${by}`,
        blockX: bx,
        blockY: by,
        centroid: {
          x: bx * blockSize + blockSize / 2,
          y: by * blockSize + blockSize / 2,
        },
        avgIgnitionProbability: Number(avgProb.toFixed(3)),
        severity: severityFromScore(avgProb),
        burningCells: burningCount,
        burnedCells: burnedCount,
        totalCells: cellsInBlock.length,
      });
    }
  }

  return zones;
}

function isHighRiskZone(zone) {
  return zone.severity === 'high' || zone.severity === 'critical';
}

module.exports = {
  severityFromScore,
  deriveZonesFromGrid,
  isHighRiskZone,
  SEVERITY_THRESHOLDS,
};
