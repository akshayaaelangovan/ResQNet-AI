/**
 * api.ts — centralized API client for ResQNet backend
 *
 * Uses the Vite proxy (/api → localhost:4000) so no CORS config needed in .env.
 * All functions throw a normalized Error on failure — callers can trust the
 * message is human-readable (suitable for toast messages).
 */

const BASE = import.meta.env.VITE_API_URL || '/api'
import { getFreshIdToken } from '../services/authService'

// ─── Generic fetch wrapper ─────────────────────────────────────────────────

async function apiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const url = `${BASE}${path}`
  const token = await getFreshIdToken()
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options?.headers,
  }

  const res = await fetch(url, {
    ...options,
    headers,
  })
  const contentType = res.headers.get('content-type')
  if (contentType && !contentType.includes('application/json')) {
    throw new Error('API returned non-JSON response. Ensure backend URL is configured in Vercel.')
  }

  const json = await res.json().catch(() => ({}))
  if (!res.ok || json.success === false) {
    throw new Error(
      json.error ?? json.message ?? `Request failed: ${res.status} ${res.statusText}`
    )
  }
  return json as T
}

// ─── Types ─────────────────────────────────────────────────────────────────

export interface WeatherData {
  windSpeedKph: number
  windDirectionDeg: number
  humidityPercent: number
  temperatureC: number
  conditionText?: string
  source?: string
}

export interface TerrainData {
  elevationM: number
  slopeDeg: number
  aspect?: string
  source?: string
}

export interface FirmsHotspot {
  lat: number
  lon: number
  brightness?: number
  confidence?: string
}

export interface VegetationData {
  type: string
  density: string
  burnability: number
  source?: string
}

export interface EnvironmentResponse {
  success: boolean
  weather: WeatherData
  terrain: TerrainData
  firms: { hotspots: FirmsHotspot[]; source?: string }
  vegetation: VegetationData
  refreshedAt?: string
}

export interface SimulationSummary {
  directionCompass: string
  speedKph: number
  intensity: string
  confidence: number
  totalBurning: number
  totalBurned: number
  totalSteps: number
  finalStep?: number
}

export interface SimulationRun {
  runId: string
  steps: number
  gridWidth: number
  gridHeight: number
  summary: SimulationSummary
  history: Array<{ step: number; grid: number[] }>
  riskSummary: { text: string; source: string }
  inputs: { windSpeedKph: number; windDirectionDeg: number; humidityPercent: number }
  createdAt: string
}

export interface WelfareReport {
  reportId: string
  reporterName: string
  reporterContact?: string | null
  subjectDescription?: string | null
  situationDetails?: string | null
  location: { x?: number; y?: number; lat?: number; lon?: number; raw?: string }
  vulnerabilityFlags?: string[]
  mapsLink?: string | null
  status: 'Reported' | 'Dispatched' | 'Resolved'
  reportedAt: string
  statusUpdatedAt?: string
  priorityScore?: number
}

export interface DonationData {
  donationId: string
  amount: number
  currency: string
  loggedAt: string
}

// ─── Environment endpoints ─────────────────────────────────────────────────

export async function fetchEnvironment(): Promise<EnvironmentResponse> {
  return apiFetch<EnvironmentResponse>('/environment/current')
}

export async function refreshEnvironment(): Promise<EnvironmentResponse> {
  return apiFetch<EnvironmentResponse>('/environment/refresh', { method: 'POST' })
}

// ─── Simulation endpoints ──────────────────────────────────────────────────

export interface SimRunOptions {
  steps?: number
  seed?: number
  windSpeedKph?: number
  windDirectionDeg?: number
  humidityPercent?: number
  useLiveData?: boolean
}

export async function runSimulation(opts: SimRunOptions = {}): Promise<SimulationRun & { success: boolean }> {
  return apiFetch<SimulationRun & { success: boolean }>('/simulation/run', {
    method: 'POST',
    body: JSON.stringify({ steps: 10, ...opts }),
  })
}

export async function fetchLatestSimulation(): Promise<(SimulationRun & { success: boolean }) | null> {
  try {
    return await apiFetch<SimulationRun & { success: boolean }>('/simulation/latest')
  } catch (err: any) {
    // 404 means no run yet — not a hard error
    if (err.message?.includes('No simulation')) return null
    throw err
  }
}

// ─── Welfare-check endpoints ───────────────────────────────────────────────

export interface WelfareCheckPayload {
  reporterName: string
  reporterContact?: string
  subjectDescription?: string
  situationDetails?: string
  location: { x?: number; y?: number; raw?: string }
  vulnerabilityFlags?: string[]
  mapsLink?: string
}

export async function submitWelfareCheck(
  payload: WelfareCheckPayload
): Promise<{ success: boolean; report: WelfareReport; note: string }> {
  return apiFetch('/welfare-check', { method: 'POST', body: JSON.stringify(payload) })
}

export async function fetchWelfareChecks(): Promise<{ success: boolean; reports: WelfareReport[] }> {
  return apiFetch('/welfare-check')
}

export async function updateWelfareStatus(
  id: string,
  status: 'Reported' | 'Dispatched' | 'Resolved'
): Promise<{ success: boolean; report: WelfareReport }> {
  return apiFetch(`/welfare-check/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

// ─── Donation endpoints ────────────────────────────────────────────────────

export async function fetchDonationTotal(): Promise<{ success: boolean; runningTotal: number }> {
  return apiFetch('/donation/total')
}

export async function submitDonation(
  amount: number,
  currency = 'INR',
  targetZoneId?: string
): Promise<{ success: boolean; donation: DonationData; runningTotal: number }> {
  return apiFetch('/donation', {
    method: 'POST',
    body: JSON.stringify({ amount, currency, targetZoneId, testPaymentId: `TEST-${Date.now()}` }),
  })
}

// ─── Resource endpoints ────────────────────────────────────────────────────

export interface ResourceAllocation {
  assignments: Array<{
    resourceId: string
    resourceType: string
    zoneId: string
    location: { x: number; y: number }
    targetZoneLocation: { x: number; y: number }
    distanceKm: number
    etaMinutes: number
  }>
  unassignedZones: string[]
  remainingAvailable: number
}

export async function fetchResourceAllocation(
  runId?: string
): Promise<{ success: boolean; runId: string } & ResourceAllocation> {
  return apiFetch('/resources/allocate', {
    method: 'POST',
    body: JSON.stringify(runId ? { runId } : {}),
  })
}

// ─── Evacuation endpoints ──────────────────────────────────────────────────

export interface EvacRoute {
  path: Array<{ x: number; y: number }>
  blocked: boolean
  warning?: string | null
}

export async function fetchEvacuationRoute(
  start: { x: number; y: number },
  goal: { x: number; y: number },
  runId?: string
): Promise<{ success: boolean } & EvacRoute> {
  return apiFetch('/evacuation/route', {
    method: 'POST',
    body: JSON.stringify({ start, goal, ...(runId ? { runId } : {}) }),
  })
}

// ─── Health check ──────────────────────────────────────────────────────────

export async function fetchHealth(): Promise<{
  success: boolean
  status: string
  firestoreAvailable: boolean
  geminiConfigured: boolean
  time: string
}> {
  return apiFetch('/health')
}
