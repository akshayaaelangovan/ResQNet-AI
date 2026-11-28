// services/evacuationService.js
// A* shortest safe path from a population point to a designated safe zone,
// actively avoiding burning/high-risk cells by inflating their traversal cost.

function heuristic(a, b) {
  // Euclidean — grid allows diagonal movement.
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function cellKey(x, y) {
  return `${x},${y}`;
}

const NEIGHBORS = [
  { dx: -1, dy: -1, cost: 1.4142 }, { dx: 0, dy: -1, cost: 1 }, { dx: 1, dy: -1, cost: 1.4142 },
  { dx: -1, dy: 0, cost: 1 },                                    { dx: 1, dy: 0, cost: 1 },
  { dx: -1, dy: 1, cost: 1.4142 },  { dx: 0, dy: 1, cost: 1 },   { dx: 1, dy: 1, cost: 1.4142 },
];

/**
 * grid: flat array of cells with {x, y, state} from the simulation output.
 * start/goal: {x, y}
 * Returns { path: [{x,y}...], distance, blocked } — blocked=true if no safe
 * path exists (goal unreachable without crossing fire), in which case path
 * is the best-effort route with a warning flag for the UI to surface.
 */
function findEvacuationRoute(grid, gridWidth, gridHeight, start, goal) {
  const cellState = new Map();
  grid.forEach((c) => cellState.set(cellKey(c.x, c.y), c.state));

  const gScore = new Map([[cellKey(start.x, start.y), 0]]);
  const fScore = new Map([[cellKey(start.x, start.y), heuristic(start, goal)]]);
  const cameFrom = new Map();
  const open = [{ ...start, f: fScore.get(cellKey(start.x, start.y)) }];
  const closed = new Set();

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift();
    const key = cellKey(current.x, current.y);

    if (current.x === goal.x && current.y === goal.y) {
      return { path: reconstructPath(cameFrom, current), distance: gScore.get(key), blocked: false };
    }

    closed.add(key);

    NEIGHBORS.forEach(({ dx, dy, cost }) => {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || ny < 0 || nx >= gridWidth || ny >= gridHeight) return;
      const nKey = cellKey(nx, ny);
      if (closed.has(nKey)) return;

      const state = cellState.get(nKey) || 'unburned';
      // Burning cells are impassable — A* cannot step on them at all.
      // Already-burned cells are passable but penalized (debris, weak ground).
      if (state === 'burning') return;
      const riskPenalty = state === 'burned' ? 15 : 0;
      const tentativeG = gScore.get(key) + cost + riskPenalty;

      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, current);
        gScore.set(nKey, tentativeG);
        const f = tentativeG + heuristic({ x: nx, y: ny }, goal);
        fScore.set(nKey, f);
        if (!open.find((n) => n.x === nx && n.y === ny)) {
          open.push({ x: nx, y: ny, f });
        }
      }
    });
  }

  // No path found at all (fully enclosed by fire) — return null path with blocked flag.
  return { path: [], distance: null, blocked: true };
}

function reconstructPath(cameFrom, current) {
  const path = [{ x: current.x, y: current.y }];
  let key = cellKey(current.x, current.y);
  while (cameFrom.has(key)) {
    const prev = cameFrom.get(key);
    path.unshift({ x: prev.x, y: prev.y });
    key = cellKey(prev.x, prev.y);
  }
  return path;
}

module.exports = { findEvacuationRoute };
