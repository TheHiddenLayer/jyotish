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
  ChartResult,
  ChartSummary,
  ChartWarning,
  DayPanchanga,
  DeepPartial,
  HistoricalOffsetAlternative,
  SavedChartFile,
  TimeCandidate,
  TimeResolution,
} from '@shared/types'
import { MOCK_DEFAULT_CALC_SETTINGS } from './defaults'
import { buildMockChart, mockDayPanchanga, mockExpandDasha, mockMatch, mockSunTimes, mockTransitLedger, mockUnknownTime } from './engineLite'
import { nearestMockPlaces, searchMockPlaces } from './places'

const STORE_CHARTS = 'jyotish.mock.charts.v1'
const STORE_SETTINGS = 'jyotish.mock.settings.v1'
/** Where the mock's library lives, for a notice that names the chart folder (`LibraryStatus.folder`). */
const MOCK_LIBRARY_FOLDER = 'the browser’s local storage (mock)'

function ok<T>(value: T): Result<T> {
  return { ok: true, value }
}

/**
 * The answer of a channel (or an input) the browser preview cannot give, though the app does: NOT_IMPLEMENTED,
 * `<what> is not available in the browser preview`, so `what` is a singular subject ("Computing a chart with …",
 * "The …"). Never "not available yet", which would say the app lacks it (the engine and the main process give all of
 * these).
 */
function notImplemented<T>(what: string): Promise<Result<T>> {
  return delay<Result<T>>({ ok: false, error: { code: 'NOT_IMPLEMENTED', message: `${what} is not available in the browser preview` } })
}

/**
 * The time inputs the preview's light engine (engineLite) does not resolve, though the engine does: NOT_IMPLEMENTED for
 * both computeChart and resolveTime, never a chart from the typed clock time.
 */
function unresolvableInput(input: ChartInput): string | null {
  if (input.timeMode === 'ishtakala') return 'Iṣṭakāla time input'
  if (input.pinnedResolution !== undefined) return 'Reusing a pinned time resolution'
  return null
}

/** The working moment of an unknown birth time in the mock, and the civil day it stands for (`mockUnknownTime`). */
interface MockUnknownDay {
  resolution: TimeResolution & { status: 'ok'; jdUt: number; jdTt: number; offsetMinutes: number }
  day: Parameters<typeof mockUnknownTime>[3]
}

/**
 * The working moment of an unknown birth time (mock of unknown-time UT-4; INT-R w2a item 12, which made the preview
 * compute these charts instead of refusing them): local noon of the date at its offset, or under
 * `core.time.unknownAnchor: 'sunrise'` the date's sunrise when the day has one (else noon, `noSunrise`). Null when noon
 * itself does not resolve (the caller says so as for a clock time).
 */
function mockUnknownDay(input: ChartInput, settings: CalcSettings): MockUnknownDay | null {
  const noon = mockResolveTime({ ...input, dateTime: { ...input.dateTime, hour: 12, minute: 0, second: 0 } }, settings)
  if (noon.status !== 'ok' || noon.jdUt === null || noon.jdTt === null || noon.offsetMinutes === null) return null
  const midnight = noon.jdUt - 0.5
  let working = noon.jdUt
  let anchorUsed: MockUnknownDay['day']['anchorUsed'] = 'localNoon'
  let fallback: MockUnknownDay['day']['fallback'] = null
  if (settings.core.time.unknownAnchor === 'sunrise') {
    const rise = mockSunTimes(midnight, input.place.lat, input.place.lon).rise
    if (rise === null) fallback = 'noSunrise'
    else if (rise < midnight || rise >= midnight + 1) fallback = 'sunriseOutsideDay'
    else {
      working = rise
      anchorUsed = 'sunrise'
    }
  }
  const dt = working - noon.jdUt
  const utcIso = new Date(Math.round((working - 2440587.5) * 86_400_000)).toISOString()
  const jdTt = noon.jdTt + dt
  const offsetMinutes = noon.offsetMinutes
  return {
    resolution: { ...noon, status: 'ok', jdUt: working, jdTt, utcIso, offsetMinutes, candidates: [{ offsetMinutes, utcIso, jdUt: working, jdTt }] },
    day: { workingJdUt: working, midnightJdUt: midnight, anchorUsed, fallback, offsetMinutes },
  }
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

/**
 * The chart of an input the light engine resolves (computeChart, and each partner of computeMatch): an unknown birth
 * time's at its working moment with the unknown-time shape, else the resolved clock time; TIME_UNRESOLVED otherwise.
 */
function mockChart(input: ChartInput, settings: CalcSettings): Result<ChartResult> {
  if (input.timeKnown === false) {
    const u = mockUnknownDay(input, settings)
    if (u === null) return { ok: false, error: { code: 'TIME_UNRESOLVED', message: 'Local noon of the birth date does not resolve; choose an offset.' } }
    const chart = buildMockChart(input, settings, { jdUt: u.resolution.jdUt, offsetMinutes: u.resolution.offsetMinutes, resolution: u.resolution })
    const unknown = mockUnknownTime(input, settings, chart, u.day)
    return ok({ ...chart, warnings: [unknown.warning, ...chart.warnings], indeterminate: unknown.indeterminate, unknownTime: unknown.unknownTime })
  }
  const r = mockResolveTime(input, settings)
  if (r.status !== 'ok' || r.jdUt === null || r.jdTt === null || r.offsetMinutes === null) {
    return { ok: false, error: { code: 'TIME_UNRESOLVED', message: `The local time is ${r.status}; choose an offset.` } }
  }
  const resolution = { ...r, status: 'ok' as const, jdUt: r.jdUt, jdTt: r.jdTt }
  return ok(buildMockChart(input, settings, { jdUt: r.jdUt, offsetMinutes: r.offsetMinutes, resolution }))
}

export function createMockApi(): JyotishApi {
  let settings = loadSettings()
  return {
    async computeChart(req) {
      // IC §7.3: the light engine cannot shift a chart by milliseconds, and never returns the recorded chart instead
      if (req.opts?.trialOffsetMs !== undefined) return notImplemented('A trial chart')
      const pending = unresolvableInput(req.input)
      if (pending !== null) return notImplemented(pending)
      const r = mockChart(req.input, req.settings)
      return r.ok ? delay(r) : r
    },
    async resolveTime(req) {
      const pending = unresolvableInput(req.input)
      if (pending !== null) return notImplemented(pending)
      if (req.input.timeKnown === false) {
        const u = mockUnknownDay(req.input, req.settings)
        if (u !== null) return delay(ok(u.resolution))
      }
      return delay(ok(mockResolveTime(req.input, req.settings)))
    },
    async searchPlaces(req) {
      return delay(ok(searchMockPlaces(req.query, req.limit)))
    },
    async dayPanchanga(req) {
      const record = (date: string, beforeSunrise = false): DayPanchanga => {
        const [y, m, d] = date.split('-').map(Number) as [number, number, number]
        const off = DateTime.fromObject({ year: y, month: m, day: d, hour: 12 }, { zone: req.place.tz })
        return mockDayPanchanga(date, req.place, off.isValid ? off.offset : 0, req.settings, { beforeSunrise })
      }
      const t = req.instant
      if (t === undefined) return delay(ok(record(req.date)))
      // panchanga §15.14: with `instant`, the record of the Hindu day that contains it. That is the day of the latest
      // sunrise at or before the instant whose window still runs (a last sunrise before the polar night runs one day,
      // §15.0.3), among the place's civil date at the instant and the dates either side of it. When no Vedic day is
      // running, it is the record of the instant's local-mean date with no sunrise of its own (W from local mean
      // midnight), which says so when that date's sunrise is still to come. Either way W holds the instant.
      const at = DateTime.fromMillis((t - 2440587.5) * 86_400_000, { zone: req.place.tz })
      const civil = (at.isValid ? at : DateTime.fromMillis((t - 2440587.5) * 86_400_000, { zone: 'utc' })).startOf('day')
      const running = [1, 0, -1]
        .map((k) => record(civil.plus({ days: k }).toFormat('yyyy-MM-dd')))
        .filter((p) => p.sun.sunrise !== null && p.sun.sunrise <= t && t < p.window.end)
      const own = running.reduce<DayPanchanga | null>((a, p) => (a === null || (p.sun.sunrise ?? 0) > (a.sun.sunrise ?? 0) ? p : a), null)
      if (own !== null) return delay(ok(own))
      const lmtDate = new Date((Math.floor(t + 0.5 + req.place.lon / 360) - 2440587.5) * 86_400_000).toISOString().slice(0, 10)
      const p = record(lmtDate)
      return delay(ok(p.sun.sunrise === null ? p : record(lmtDate, true)))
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
        // The results recorded at save time (plan E17 item 6), kept as main keeps them; the request type does not
        // carry the field yet (Requests: C2), so it is read only when present.
        ...('fingerprint' in req && req.fingerprint !== undefined ? { fingerprint: req.fingerprint as SavedChartFile['fingerprint'] } : {}),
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
    // The browser's storage is the mock's library: always readable, nothing unreadable, nothing moved aside.
    async libraryStatus() {
      return delay(ok({ unreadable: [], vault: 'unlocked' as const, folder: MOCK_LIBRARY_FOLDER }))
    },
    vaultAction: () => notImplemented('Library recovery'),
    exportLibrary: () => notImplemented('Library export'),
    importLibrary: () => notImplemented('Library import'),
    async nearestPlaces(req) {
      return delay(ok(nearestMockPlaces(req.lat, req.lon, req.k)))
    },
    // Both charts under the request's settings, as the engine host computes them (compatibility §6), then the light
    // engine's match (engineLite `mockMatch`: the engine's tables and formats, so the Compare route renders in the
    // preview; INT-R w2a f2, prior item 12: it answered NOT_IMPLEMENTED while views/Compare.tsx called it).
    async computeMatch(req) {
      for (const input of [req.bride, req.groom]) {
        const pending = unresolvableInput(input)
        if (pending !== null) return notImplemented(pending)
      }
      const bride = mockChart(req.bride, req.settings)
      if (!bride.ok) return bride
      const groom = mockChart(req.groom, req.settings)
      if (!groom.ok) return groom
      return delay(ok(mockMatch(bride.value, groom.value, req.settings)))
    },
    async transitLedger(req) {
      const pending = unresolvableInput(req.input)
      if (pending !== null) return notImplemented(pending)
      // The natal chart as computeChart gives it: an unknown birth time's at its working moment.
      const r = req.input.timeKnown === false ? (mockUnknownDay(req.input, req.settings)?.resolution ?? mockResolveTime(req.input, req.settings)) : mockResolveTime(req.input, req.settings)
      if (r.status !== 'ok' || r.jdUt === null || r.jdTt === null || r.offsetMinutes === null) {
        return { ok: false, error: { code: 'TIME_UNRESOLVED', message: `The local time is ${r.status}; choose an offset.` } }
      }
      const natal = buildMockChart(req.input, req.settings, { jdUt: r.jdUt, offsetMinutes: r.offsetMinutes, resolution: { ...r, status: 'ok', jdUt: r.jdUt, jdTt: r.jdTt } })
      return delay(ok(mockTransitLedger(natal, req.settings, req.startJdUt, req.endJdUt, req.bodies)))
    },
    async pendingDefaultChanges() {
      // The mock keeps no defaults epoch: nothing is ever pending.
      return delay(ok([]))
    },
    async acceptDefaultChanges() {
      return delay(ok(settings))
    },
    // The instrument channels (docs/spec/redesign/IC.md §7.3): the preview has no engine for them.
    transitSeries: () => notImplemented('The transit series'),
    sunMoonSeries: () => notImplemented('The Sun–Moon series'),
    panchangaCycle: () => notImplemented('The pañcāṅga cycle'),
    calendarYear: () => notImplemented('The calendar year'),
    transitSignSpans: () => notImplemented('The transit sign-span search'),
    gocaraAspectSpans: () => notImplemented('The gocara aspect search'),
    doubleTransitSpans: () => notImplemented('The double-transit search'),
    transitContacts: () => notImplemented('The transit contact search'),
    synodicCycle: () => notImplemented('The synodic cycle'),
    bhavaLinks: () => notImplemented('The bhāva link table'),
    dashaBoundaryEnvelope: () => notImplemented('The daśā boundary envelope'),
    expandDashaWindow: () => notImplemented('Daśā window expansion'),
    sensitivityWindow: () => notImplemented('The sensitivity window'),
    wallAt: () => notImplemented('Wall-clock reading'),
    karakaOrderStability: () => notImplemented('Kāraka order stability'),
    advancementRange: () => notImplemented('The advancement range'),
    karakaDay: () => notImplemented('The kāraka day'),
    nextKakshyaBindu: () => notImplemented('The next-bindu search'),
  }
}
