/**
 * MOCK ONLY: an implementation of the `window.jyotish` contract (src/shared/api.ts) used when the renderer runs
 * without the Electron preload (plain browser during UI development). Never used when `window.jyotish` exists.
 */
import { DateTime } from 'luxon'
import { DEFAULT_DISPLAY_SETTINGS, INDIA_HISTORICAL_OFFSETS, INDIA_HISTORICAL_ZONES } from '@shared/constants'
import type { JyotishApi, Result } from '@shared/api'
import type {
  AppSettings,
  CalcSettings,
  ChartInput,
  ChartSummary,
  ChartWarning,
  DeepPartial,
  HistoricalOffsetAlternative,
  SavedChartFile,
  TimeCandidate,
  TimeResolution,
} from '@shared/types'
import { MOCK_DEFAULT_CALC_SETTINGS } from './defaults'
import { buildMockChart, mockDayPanchanga, mockExpandDasha } from './engineLite'
import { searchMockPlaces } from './places'

const STORE_CHARTS = 'jyotish.mock.charts.v1'
const STORE_SETTINGS = 'jyotish.mock.settings.v1'

function ok<T>(value: T): Result<T> {
  return { ok: true, value }
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

function deepMerge<T>(base: T, patch: unknown): T {
  if (patch === undefined) return base
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) return patch as T
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) }
  for (const [k, v] of Object.entries(patch as Record<string, unknown>)) out[k] = deepMerge(out[k], v)
  return out as T
}

function msToJd(ms: number): number {
  return ms / 86400000 + 2440587.5
}

/** Mock ΔT (s): a smooth approximation, display-only. */
function deltaT(jd: number): number {
  const y = 2000 + (jd - 2451545) / 365.25
  const t = (y - 2000) / 100
  return 64 + 64 * t * t
}

function candidate(wall: ChartInput['dateTime'], offsetMinutes: number): TimeCandidate {
  const utcMs = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second) - offsetMinutes * 60000
  const jdUt = msToJd(utcMs)
  return { offsetMinutes, utcIso: new Date(utcMs).toISOString(), jdUt, jdTt: jdUt + deltaT(jdUt) / 86400 }
}

/** astro-core §4 (mock): detect ambiguous/nonexistent wall times with luxon's zone rules. */
export function mockResolveTime(input: ChartInput, settings: CalcSettings): TimeResolution {
  const w = input.dateTime
  const warnings: ChartWarning[] = []
  const base = {
    gap: null,
    zone: input.timeMode === 'zone' ? input.place.tz : null,
    lmtEra: false,
    tzdataVersion: 'mock',
    jdConversion: settings.core.time.jdConversion,
    historicalAlternatives: [] as HistoricalOffsetAlternative[],
  }
  const resolved = (c: TimeCandidate, source: TimeResolution['offsetSource'], all: TimeCandidate[]): TimeResolution => ({
    ...base,
    status: 'ok',
    jdUt: c.jdUt,
    jdTt: c.jdTt,
    utcIso: c.utcIso,
    offsetMinutes: c.offsetMinutes,
    offsetSource: source,
    deltaTSeconds: (c.jdTt - c.jdUt) * 86400,
    candidates: all,
    warnings,
  })
  if (input.timeMode === 'lmt') {
    const c = candidate(w, input.place.lon * 4)
    warnings.push({ code: 'TIME_LMT_BIRTHPLACE', severity: 'info', message: 'Local Mean Time of birthplace used.', source: 'astro-core §4.4' })
    return resolved(c, 'lmt', [c])
  }
  if (input.timeMode === 'fixedOffset') {
    const c = candidate(w, input.fixedOffsetMinutes ?? 0)
    warnings.push({ code: 'TIME_FIXED_OFFSET', severity: 'info', message: 'User-supplied UTC offset.', source: 'astro-core §4.1' })
    return resolved(c, 'fixedOffset', [c])
  }
  const zone = input.place.tz
  const probe = DateTime.fromObject({ year: w.year, month: w.month, day: w.day, hour: 12 }, { zone })
  const offsets = new Set<number>()
  for (const dh of [-36, -24, -12, 0, 12, 24, 36]) {
    const t = probe.plus({ hours: dh })
    if (t.isValid) offsets.add(t.offset)
  }
  const valid: TimeCandidate[] = []
  for (const off of [...offsets].sort((a, b) => b - a)) {
    const c = candidate(w, off)
    const back = DateTime.fromMillis(Date.parse(c.utcIso), { zone })
    if (back.isValid && back.offset === off && back.hour === w.hour && back.minute === w.minute) valid.push(c)
  }
  const histAlt: HistoricalOffsetAlternative[] =
    settings.core.time.indiaHistoricalWarning && INDIA_HISTORICAL_ZONES.includes(zone) && w.year < 1956
      ? [...INDIA_HISTORICAL_OFFSETS.map((o) => ({ label: o.label, offsetMinutes: o.offsetMinutes })), { label: 'LMT' as const, offsetMinutes: input.place.lon * 4 }]
      : []
  if (histAlt.length) {
    warnings.push({ code: 'TIME_INDIA_HISTORICAL', severity: 'warning', message: 'Indian civil time before 1956 varied by region (Calcutta, Bombay, Madras, war time). Check the birth record.', source: 'astro-core §4.5' })
  }
  if (valid.length === 1) {
    return { ...resolved(valid[0] as TimeCandidate, 'iana', valid), historicalAlternatives: histAlt }
  }
  const all = [...offsets].sort((a, b) => b - a).map((o) => candidate(w, o))
  const status = valid.length > 1 ? 'ambiguous' : 'nonexistent'
  const cands = valid.length > 1 ? valid : all
  if (input.offsetChoice) {
    const pick = cands.find((c) => Math.abs(c.offsetMinutes - (input.offsetChoice?.offsetMinutes ?? NaN)) < 1e-9)
    if (pick) {
      warnings.push({
        code: status === 'ambiguous' ? 'TIME_AMBIGUOUS' : 'TIME_NONEXISTENT',
        severity: 'warning',
        message: status === 'ambiguous' ? 'The wall time occurred twice; the chosen offset was used.' : 'The wall time did not exist (clocks jumped); the chosen offset was used.',
        source: 'astro-core §4.3',
      })
      return { ...resolved(pick, 'iana-choice', cands), historicalAlternatives: histAlt }
    }
  }
  const offs = [...offsets].sort((a, b) => b - a)
  return {
    ...base,
    status,
    jdUt: null,
    jdTt: null,
    utcIso: null,
    offsetMinutes: null,
    offsetSource: null,
    deltaTSeconds: null,
    candidates: cands,
    gap:
      status === 'nonexistent' && offs.length >= 2
        ? {
            offsetBefore: offs[offs.length - 1] as number,
            offsetAfter: offs[0] as number,
            transitionUtcIso: (cands[0] as TimeCandidate).utcIso,
            wallBefore: `${w.year}-${String(w.month).padStart(2, '0')}-${String(w.day).padStart(2, '0')}T${String(w.hour).padStart(2, '0')}:00:00`,
            wallAfter: `${w.year}-${String(w.month).padStart(2, '0')}-${String(w.day).padStart(2, '0')}T${String(w.hour + 1).padStart(2, '0')}:00:00`,
          }
        : null,
    historicalAlternatives: histAlt,
    warnings: [{ code: status === 'ambiguous' ? 'TIME_AMBIGUOUS' : 'TIME_NONEXISTENT', severity: 'warning', message: 'Choose one of the candidate offsets.', source: 'astro-core §4.3' }],
  }
}

function loadCharts(): SavedChartFile[] {
  const s = storage()
  if (!s) return memoryCharts
  try {
    return JSON.parse(s.getItem(STORE_CHARTS) ?? '[]') as SavedChartFile[]
  } catch {
    return []
  }
}

let memoryCharts: SavedChartFile[] = []

function storeCharts(list: SavedChartFile[]): void {
  memoryCharts = list
  storage()?.setItem(STORE_CHARTS, JSON.stringify(list))
}

function loadSettings(): AppSettings {
  const base: AppSettings = { calc: MOCK_DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }
  const s = storage()
  if (!s) return base
  try {
    const raw = s.getItem(STORE_SETTINGS)
    return raw ? deepMerge(base, JSON.parse(raw)) : base
  } catch {
    return base
  }
}

function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16)
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

function summary(f: SavedChartFile): ChartSummary {
  const d = f.input.dateTime
  const p2 = (n: number): string => String(n).padStart(2, '0')
  return {
    id: f.id,
    name: f.input.name,
    wallTime: `${d.year}-${p2(d.month)}-${p2(d.day)} ${p2(d.hour)}:${p2(d.minute)}:${p2(d.second)}`,
    placeName: f.input.place.name,
    modifiedAtIso: f.modifiedAtIso,
  }
}

const delay = <T>(v: T): Promise<T> => new Promise((r) => setTimeout(() => r(v), 20))

export function createMockApi(): JyotishApi {
  let settings = loadSettings()
  return {
    async computeChart(req) {
      const r = mockResolveTime(req.input, req.settings)
      if (r.status !== 'ok' || r.jdUt === null || r.jdTt === null || r.offsetMinutes === null) {
        return { ok: false, error: { code: 'TIME_UNRESOLVED', message: `The local time is ${r.status}; choose an offset.` } }
      }
      const resolution = { ...r, status: 'ok' as const, jdUt: r.jdUt, jdTt: r.jdTt }
      return delay(ok(buildMockChart(req.input, req.settings, { jdUt: r.jdUt, offsetMinutes: r.offsetMinutes, resolution })))
    },
    async resolveTime(req) {
      return delay(ok(mockResolveTime(req.input, req.settings)))
    },
    async searchPlaces(req) {
      return delay(ok(searchMockPlaces(req.query, req.limit)))
    },
    async dayPanchanga(req) {
      const [y, m, d] = req.date.split('-').map(Number) as [number, number, number]
      const off = DateTime.fromObject({ year: y, month: m, day: d, hour: 12 }, { zone: req.place.tz })
      return delay(ok(mockDayPanchanga(req.date, req.place, off.isValid ? off.offset : 0, req.settings)))
    },
    async expandDasha(req) {
      return delay(ok(mockExpandDasha(req.parent, req.depth, req.jdBirthUt, req.settings)))
    },
    async listCharts() {
      return delay(ok(loadCharts().map(summary).sort((a, b) => (a.modifiedAtIso < b.modifiedAtIso ? 1 : -1))))
    },
    async saveChart(req) {
      const list = loadCharts()
      const now = new Date().toISOString()
      const existing = req.id ? list.find((c) => c.id === req.id) : undefined
      const file: SavedChartFile = {
        schemaVersion: 1,
        id: existing?.id ?? uuid(),
        createdAtIso: existing?.createdAtIso ?? now,
        modifiedAtIso: now,
        app: { name: 'jyotish', version: '0.1.0-mock' },
        input: req.input,
        resolved: req.resolved,
        settings: req.settings,
      }
      storeCharts([...list.filter((c) => c.id !== file.id), file])
      return delay(ok(file))
    },
    async loadChart(id) {
      const f = loadCharts().find((c) => c.id === id)
      return delay(f ? ok(f) : { ok: false, error: { code: 'NOT_FOUND', message: `Chart ${id} not found` } })
    },
    async deleteChart(id) {
      storeCharts(loadCharts().filter((c) => c.id !== id))
      return delay(ok(undefined))
    },
    async getSettings() {
      return delay(ok(settings))
    },
    async saveSettings(patch: { calc?: DeepPartial<CalcSettings>; display?: DeepPartial<AppSettings['display']> }) {
      settings = { calc: deepMerge(settings.calc, patch.calc), display: deepMerge(settings.display, patch.display) }
      storage()?.setItem(STORE_SETTINGS, JSON.stringify(settings))
      return delay(ok(settings))
    },
    async getDefaultSettings() {
      return delay(ok({ calc: MOCK_DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }))
    },
    async getAppInfo() {
      return delay(ok({ appVersion: '0.1.0 (renderer mock)', sweVersion: 'n/a (mock)', tzdataVersion: 'browser', electronVersion: 'n/a', nodeVersion: 'n/a', ephePath: 'n/a' }))
    },
  }
}
