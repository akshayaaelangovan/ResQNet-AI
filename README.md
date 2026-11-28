# ResQNet Backend

Node.js + Express backend for the ResQNet Wildfire Spread Predictor. Built to
integrate with an existing frontend — this repo is backend-only.

## Setup

```bash
npm install
npm install @google/generative-ai   # optional — only needed for live Gemini calls; template fallback works without it
cp .env.example .env
# fill in API keys — all optional; every service has a cached fallback
npm run seed   # pre-populates cache / verifies fallback chain
npm start      # or: npm run dev
```

Server runs on `http://localhost:4000` by default. WebSocket channel is at
`ws://localhost:4000/ws`.

## Reliability model

No route depends on a live external API or live Firestore credentials to
function. Every service (`weatherService`, `terrainService`, `firmsService`,
`vegetationService`) tries live data first (if a key is configured) and falls
back to deterministic cached values on any failure or missing key. Firestore
writes/reads use `safeWrite`/`safeGet`/`safeQuery` from `utils/firestore.js`,
which never throw — they return `false`/`null`/`[]` and log a warning instead.
A `firestoreAvailable` flag lets every caller skip Firestore entirely and fast
-path to the in-memory store (`utils/memoryStore.js`, `utils/simCache.js`)
when no credentials are configured.

## API Contract

### Health
- `GET /api/health` — status, `firestoreAvailable`, `geminiConfigured`

### Environment / Data Integration (Feature 1)
- `GET /api/environment/current` — cached-by-default weather/terrain/FIRMS/vegetation snapshot
- `POST /api/environment/refresh` — bonus "Refresh Live Data" button, same data, explicit trigger

### Simulation (Feature 2)
- `POST /api/simulation/run` — body: `{ steps?, seed?, windSpeedKph?, windDirectionDeg?, humidityPercent?, useLiveData? }`
  → runs the CA + heuristic simulation, generates a Gemini risk summary, caches the result, returns full history + summary
- `GET /api/simulation/latest` — returns the most recent cached run

### Zones
- `GET /api/zones?runId=optional` — derives coarse risk zones from the latest (or specified) run, ranked by urgency

### Evacuation (Feature 3)
- `POST /api/evacuation/route` — body: `{ start: {x,y}, goal: {x,y}, runId? }` → A* safe path avoiding burning/high-risk cells

### Resources (Feature 3)
- `POST /api/resources/allocate` — body: `{ runId?, resources? }` → greedy assignment of trucks/crews to highest-priority zones with ETA

### Welfare Checks (Community Feature 4)
- `POST /api/welfare-check` — submit a report (broadcasts over WebSocket to Fire Dept dashboards)
- `GET /api/welfare-check` — list reports, ranked by priority against current fire zones
- `PATCH /api/welfare-check/:id/status` — body: `{ status: 'Reported'|'Dispatched'|'Resolved' }`

### Donations (Community Feature 5)
- `POST /api/donation` — body: `{ amount, currency?, targetZoneId?, testPaymentId? }` — logs a **confirmed test-mode** payment only; this backend never handles real payment credentials
- `GET /api/donation/total` — running total

### WebSocket (`/ws`)
Broadcasts: `welfare_check_created`, `welfare_check_updated`, `donation_created`.
Frontend should connect once and update its dashboard on message receipt —
this is the `onSnapshot`-equivalent real-time channel.

## Firestore collections
`environment_logs`, `zones`, `welfare_checks`, `donations` — matches the brief exactly.

## Environment variables
See `.env.example`. All are optional except you'll want at least one of
`FIREBASE_SERVICE_ACCOUNT_JSON` / `FIREBASE_SERVICE_ACCOUNT_PATH` for real
persistence and real-time sync beyond a single server process's memory.

## Honest framing note (for the pitch)
- **Live/real data**: OpenWeatherMap (wind/humidity/temp), OpenTopoData (elevation/slope), NASA FIRMS (confirmed hotspots) — when keys are configured.
- **Physics-informed simulation**: the cellular automaton + explicit weighted heuristic (`services/simulationEngine.js`) is the actual spread model. Weights are visible and tunable, not a black box.
- **AI narration only**: Gemini 2.5 Flash (`services/geminiService.js`) turns simulation output into plain language. It does not compute spread, probability, or confidence.
