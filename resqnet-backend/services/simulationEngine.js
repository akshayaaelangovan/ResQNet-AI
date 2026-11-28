// services/simulationEngine.js
// The actual physics/simulation core: a cellular automaton whose per-cell
// ignition probability is an explicit, explainable weighted heuristic —
// NOT a black box, and NOT Gemini. Gemini only narrates the output (see
// geminiService.js).

const { DEMO_REGION, GRID_WIDTH, GRID_HEIGHT, mulberry32 } = require('../data/demoRegion');

// Explainable, tunable weights. Show your weights: these are the four
// inputs from the brief (wind, humidity, vegetation, slope).
const WEIGHTS = {
  wind: 0.35,
  humidity: 0.25, // note: LOW humidity increases risk, so we invert it below
  vegetation: 0.25,
  slope: 0.15,
};

const STATES = { UNBURNED: 'unburned', BURNING: 'burning', BURNED: 'burned' };

function directionVector(deg) {
  // Meteorological convention: direction wind is blowing FROM. Fire spreads
  // in the direction wind blows TOWARD, i.e. deg + 180.
  const rad = ((deg + 180) % 360) * (Math.PI / 180);
  return { dx: Math.sin(rad), dy: -Math.cos(rad) };
}

/**
 * Computes ignition probability for a neighbor cell given the burning source
 * cell, using the explicit weighted heuristic. Wind alignment boosts spread
 * in the downwind direction and suppresses it upwind.
 */
function ignitionProbability({ windSpeed01, humidity01, vegetationDensity, slope01, alignment }) {
  const dryness01 = 1 - humidity01; // low humidity -> high dryness -> high risk
  const windTerm = WEIGHTS.wind * windSpeed01 * Math.max(0.15, alignment); // some spread even against wind, much less
  const humidityTerm = WEIGHTS.humidity * dryness01;
  const vegTerm = WEIGHTS.vegetation * vegetationDensity;
  const slopeTerm = WEIGHTS.slope * slope01;

  const raw = windTerm + humidityTerm + vegTerm + slopeTerm;
  return Math.min(1, Math.max(0, raw));
}

function idx(x, y, width) {
  return y * width + x;
}

const NEIGHBOR_OFFSETS = [
  { dx: -1, dy: -1 }, { dx: 0, dy: -1 }, { dx: 1, dy: -1 },
  { dx: -1, dy: 0 },                     { dx: 1, dy: 0 },
  { dx: -1, dy: 1 },  { dx: 0, dy: 1 },  { dx: 1, dy: 1 },
];

/**
 * Runs a deterministic, seeded CA simulation for `steps` time-steps.
 * Returns per-step grid snapshots plus summary metrics (direction, speed,
 * intensity, confidence) for the dashboard and Gemini summary layer.
 */
function runSimulation({
  windSpeedKph,
  windDirectionDeg,
  humidityPercent,
  vegetationGrid = DEMO_REGION.vegetationGrid,
  slopeGrid = DEMO_REGION.slopeGrid,
  gridWidth = GRID_WIDTH,
  gridHeight = GRID_HEIGHT,
  ignitionOrigin = DEMO_REGION.ignitionOrigin,
  steps = 10,
  seed = Number(process.env.SIM_SEED) || 42,
  windVolatility = 0.05, // how much wind wobbles per step (affects confidence, not randomness of outcome)
}) {
  const rand = mulberry32(seed);

  const windSpeed01 = Math.min(1, windSpeedKph / 80);
  const humidity01 = Math.min(1, Math.max(0, humidityPercent / 100));
  const { dx: windDx, dy: windDy } = directionVector(windDirectionDeg);

  // Initialize grid state.
  let cells = [];
  for (let y = 0; y < gridHeight; y += 1) {
    for (let x = 0; x < gridWidth; x += 1) {
      cells.push({
        x,
        y,
        state: STATES.UNBURNED,
        ignitionProbability: 0,
      });
    }
  }
  const originIdx = idx(ignitionOrigin.x, ignitionOrigin.y, gridWidth);
  cells[originIdx].state = STATES.BURNING;
  cells[originIdx].ignitionProbability = 1;

  const history = [];
  let totalBurningPerStep = [];

  for (let step = 0; step < steps; step += 1) {
    const nextCells = cells.map((c) => ({ ...c }));

    cells.forEach((cell) => {
      if (cell.state !== STATES.BURNING) return;

      NEIGHBOR_OFFSETS.forEach(({ dx, dy }) => {
        const nx = cell.x + dx;
        const ny = cell.y + dy;
        if (nx < 0 || ny < 0 || nx >= gridWidth || ny >= gridHeight) return;
        const nIdx = idx(nx, ny, gridWidth);
        const neighbor = cells[nIdx];
        if (neighbor.state !== STATES.UNBURNED) return;

        // Alignment of this spread direction with the wind vector: 1 = fully
        // downwind, -1 = fully upwind, scaled to [0,1] via (cos+1)/2.
        const mag = Math.sqrt(dx * dx + dy * dy) || 1;
        const dot = (dx / mag) * windDx + (dy / mag) * windDy;
        const alignment = (dot + 1) / 2;

        const vegetationDensity = vegetationGrid[nIdx] ?? 0.5;
        const slope01 = slopeGrid[nIdx] ?? 0.3;

        const prob = ignitionProbability({
          windSpeed01,
          humidity01,
          vegetationDensity,
          slope01,
          alignment,
        });

        // Deterministic threshold check using the seeded RNG stream (not
        // Math.random) — same seed always produces the same spread pattern.
        const roll = rand();
        if (roll < prob * 0.6) {
          // 0.6 damping keeps spread visually gradual across steps rather
          // than exploding in one tick.
          nextCells[nIdx].state = STATES.BURNING;
        }
        nextCells[nIdx].ignitionProbability = Math.max(
          nextCells[nIdx].ignitionProbability,
          prob
        );
      });

      // Burning cells burn out after being alight; simple 2-step burn duration
      // tracked via a counter piggybacked on ignitionProbability sign trick
      // avoided for clarity — use explicit burnTicks field instead.
    });

    // Burnout pass: cells that have been burning finish burning after this tick.
    nextCells.forEach((c, i) => {
      if (cells[i].state === STATES.BURNING) {
        nextCells[i].state = STATES.BURNED;
      }
    });
    // Re-ignite newly-caught cells as BURNING for next step (they were set
    // above but the burnout pass would have skipped them since cells[i] was
    // UNBURNED there) — no-op safeguard, logic already correct since burnout
    // pass only converts previously-burning cells.

    cells = nextCells;

    const burningCount = cells.filter((c) => c.state === STATES.BURNING).length;
    const burnedCount = cells.filter((c) => c.state === STATES.BURNED).length;
    totalBurningPerStep.push(burningCount);

    const STATE_TO_NUM = {
      [STATES.UNBURNED]: 1,
      [STATES.BURNING]: 2,
      [STATES.BURNED]: 3,
    };

    const grid1D = [];
    for (let rowY = 0; rowY < gridHeight; rowY++) {
      for (let colX = 0; colX < gridWidth; colX++) {
        const cellState = cells[idx(colX, rowY, gridWidth)].state;
        grid1D.push(STATE_TO_NUM[cellState] || 1);
      }
    }

    history.push({
      step: step + 1,
      grid: grid1D,
      burningCount,
      burnedCount,
    });
  }

  const summary = computeSummary({
    history,
    windSpeedKph,
    windDirectionDeg,
    windVolatility,
    humidityPercent,
  });

  return {
    regionId: DEMO_REGION.regionId,
    seed,
    steps,
    gridWidth,
    gridHeight,
    inputs: { windSpeedKph, windDirectionDeg, humidityPercent },
    history,
    summary,
  };
}

function compassDirection(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  // Fire travels in the direction wind blows TOWARD (deg + 180).
  const travelDeg = (deg + 180) % 360;
  const ix = Math.round(travelDeg / 45) % 8;
  return dirs[ix];
}

/**
 * Per the brief: confidence should reflect model certainty, degrading with
 * wind volatility or sparse/extreme data — not a hardcoded constant.
 */
function computeSummary({ history, windSpeedKph, windDirectionDeg, windVolatility, humidityPercent }) {
  const last = history[history.length - 1];
  const first = history[0];

  const cellsSpreadPerStep =
    history.length > 1
      ? (last.burnedCount + last.burningCount - (first.burnedCount + first.burningCount)) /
        (history.length - 1)
      : last.burningCount;

  // cellSizeMeters * cells/step -> meters/step; assume 1 step ~ 10 minutes for demo pacing.
  const metersPerStep = cellsSpreadPerStep * DEMO_REGION.cellSizeMeters;
  const speedKph = Number(((metersPerStep / 1000) * 6).toFixed(2)); // 6 steps/hour

  let intensity = 'low';
  if (speedKph > 8) intensity = 'high';
  else if (speedKph > 3) intensity = 'medium';

  // Confidence: starts high, degrades with wind volatility, extreme dryness
  // uncertainty, and very low or erratic spread signal.
  let confidence = 0.9;
  confidence -= windVolatility * 1.5; // more volatile wind -> less certain
  if (windSpeedKph > 45) confidence -= 0.1; // extreme wind = harder to model precisely
  if (humidityPercent < 10) confidence -= 0.05; // very dry = more chaotic micro-behavior
  if (last.burningCount === 0 && last.burnedCount === 0) confidence -= 0.2; // fire fizzled, low signal
  confidence = Number(Math.min(0.97, Math.max(0.35, confidence)).toFixed(2));

  return {
    directionCompass: compassDirection(windDirectionDeg),
    speedKph,
    intensity,
    confidence,
    totalBurning: last.burningCount,
    totalBurned: last.burnedCount,
  };
}

module.exports = {
  runSimulation,
  ignitionProbability,
  WEIGHTS,
  STATES,
};
