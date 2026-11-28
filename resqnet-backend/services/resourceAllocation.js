// services/resourceAllocation.js
// Greedy allocation of limited resources (fire trucks, crews) to the
// highest-priority zones (per priorityScoring.rankZones), with ETA.

const AVG_TRUCK_SPEED_KPH = 40;

function distanceKm(a, b, cellSizeMeters) {
  const cellDist = Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
  return (cellDist * cellSizeMeters) / 1000;
}

/**
 * resources: [{ id, type: 'truck'|'crew', location: {x,y}, status: 'available'|'deployed' }]
 * rankedZones: output of priorityScoring.rankZones (highest urgency first)
 * cellSizeMeters: from demo region config, for ETA calc
 *
 * Greedy: walk zones in urgency order, assign nearest available resource,
 * remove it from the pool, continue. Simple and explainable, matches the
 * brief's "greedy or linear-programming style" allowance.
 */
function allocateResources(resources, rankedZones, cellSizeMeters = 200) {
  const available = resources.filter((r) => r.status === 'available').map((r) => ({ ...r }));
  const assignments = [];

  rankedZones.forEach((zone) => {
    if (available.length === 0) return;

    let bestIdx = 0;
    let bestDist = Infinity;
    available.forEach((res, i) => {
      const d = distanceKm(res.location, zone.centroid, cellSizeMeters);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });

    const chosen = available.splice(bestIdx, 1)[0];
    const etaMinutes = Number(((bestDist / AVG_TRUCK_SPEED_KPH) * 60).toFixed(1));

    assignments.push({
      zoneId: zone.zoneId,
      severity: zone.severity,
      urgencyScore: zone.urgencyScore,
      resourceId: chosen.id,
      resourceType: chosen.type,
      location: chosen.location,
      targetZoneLocation: zone.centroid,
      distanceKm: Number(bestDist.toFixed(2)),
      etaMinutes,
    });
  });

  const unassignedZones = rankedZones
    .filter((z) => !assignments.find((a) => a.zoneId === z.zoneId))
    .map((z) => z.zoneId);

  return { assignments, unassignedZones, remainingAvailable: available.length };
}

module.exports = { allocateResources };
