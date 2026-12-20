/**
 * Engine request payloads: chart input, calculation settings, charts, time, panchanga, dashas, matching, transits, and
 * the instrument requests (docs/spec/redesign/IC.md §6). W1 owner E18 (with handlers/engine.ts; IC added the
 * instrument validators, `prefetch` and `opts.trialOffsetMs`); the ChartInput fields follow types/chart.ts and
 * types/time.ts.
 */
import {
  COALESCE_KEY_MAX,
  type CoalescedRequest,
  type ComputeChartRequest,
  type ComputeMatchRequest,
  type DayPanchangaRequest,
  type ResolveTimeRequest,
  type TransitLedgerRequest,
} from '@shared/api'
import type {
  AdvancementRangeRequest,
  BhavaLinksRequest,
  BirthplaceClockSegment,
  CalcSettings,
  CalendarYearRequest,
  ChartInput,
  ChartRequestOpts,
  CivilDate,
  DashaBoundaryEnvelopeRequest,
  DashaCalendarZone,
  DashaKey,
  DashaPeriod,
  DashaSystem,
  DoubleTransitSpansRequest,
  ExpandDashaRequest,
  ExpandDashaWindowRequest,
  GeoPosition,
  GocaraAspectSpansRequest,
  IshtakalaInput,
  JdUt,
  KarakaDayRequest,
  KarakaOrderStabilityRequest,
  LocalDateTime,
  NextKakshyaBinduRequest,
  PanchangaCycleRequest,
  PinnedResolution,
  PlanetId,
  SensitivityWindowRequest,
  SunMoonSeriesRequest,
  SynodicCycleRequest,
  TimeAccuracyMin,
  TimeMode,
  TimeSource,
  TransitContactsRequest,
  TransitSeriesRequest,
  TransitSignSpansRequest,
  WallAtRequest,
} from '@shared/types'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { LADDER_WINDOW_SEC_MAX, MAX_CLOCK_SEGMENTS, OFFSET_SOURCES, PLANET_IDS, TRIAL_OFFSET_MAX_MS, UNCERTAINTY_SEC_MAX } from '@shared/types'
import { assertCalcSettings } from '@engine/settings'
import { bool, fail, int, list, num, oneOf, optional, record, str } from './core'
import { place } from './places'

// ---------------------------------------------------------------------------------------------------
// Chart input
// ---------------------------------------------------------------------------------------------------

/** astro-core §4.1: civil wall time, integer fields; calendar validity is checked again by the engine (time/civil.ts). */
export function localDateTime(v: unknown, path = 'dateTime'): LocalDateTime {
  const r = record(v, path)
  return {
    year: int(r['year'], `${path}.year`, 1, 9999),
    month: int(r['month'], `${path}.month`, 1, 12),
    day: int(r['day'], `${path}.day`, 1, 31),
    hour: int(r['hour'], `${path}.hour`, 0, 23),
    minute: int(r['minute'], `${path}.minute`, 0, 59),
    second: int(r['second'], `${path}.second`, 0, 59),
  }
}

export function civilDate(v: unknown, path: string): CivilDate {
  const r = record(v, path)
  return { year: int(r['year'], `${path}.year`, 1, 9999), month: int(r['month'], `${path}.month`, 1, 12), day: int(r['day'], `${path}.day`, 1, 31) }
}

const TIME_MODES: readonly TimeMode[] = ['zone', 'fixedOffset', 'lmt', 'ishtakala']
/** One list for every validator: the shared record keyed by OffsetSource fails the typecheck if a source is missing. */
export { OFFSET_SOURCES }
const TIME_ACCURACIES: readonly TimeAccuracyMin[] = [0, 5, 15, 30, 60]
const TIME_SOURCES: readonly TimeSource[] = ['certificate', 'hospital', 'family', 'rectified', 'other', 'unspecified']

/** plan E4 item 6: ghatis and vighatis since the sunrise of `vedicDayDate` (range against the day: engine). */
export function ishtakalaInput(v: unknown, path: string): IshtakalaInput {
  const r = record(v, path)
  const vighati = num(r['vighati'], `${path}.vighati`, 0, 60)
  if (vighati >= 60) fail(`${path}.vighati`, 'must be below 60')
  return { vedicDayDate: civilDate(r['vedicDayDate'], `${path}.vedicDayDate`), ghati: int(r['ghati'], `${path}.ghati`, 0, 99), vighati }
}

/** plan E4 item 4 (D3): a saved resolution to reuse. */
export function pinnedResolution(v: unknown, path: string): PinnedResolution {
  const r = record(v, path)
  return {
    offsetMinutes: num(r['offsetMinutes'], `${path}.offsetMinutes`, -24 * 60, 24 * 60),
    offsetSource: oneOf(r['offsetSource'], `${path}.offsetSource`, OFFSET_SOURCES),
    tzdataVersion: str(r['tzdataVersion'], `${path}.tzdataVersion`, 64),
  }
}

export function chartInput(v: unknown, path = 'input'): ChartInput {
  const r = record(v, path)
  const out: ChartInput = {
    name: str(r['name'], `${path}.name`, 200, { allowEmpty: true }),
    dateTime: localDateTime(r['dateTime'], `${path}.dateTime`),
    place: place(r['place'], `${path}.place`),
    timeMode: oneOf(r['timeMode'], `${path}.timeMode`, TIME_MODES),
  }
  // astro-core §4.1: fixed offsets are minutes east of UTC, may be fractional; ±18 h is the engine limit.
  const fo = optional(r['fixedOffsetMinutes'], (x) => num(x, `${path}.fixedOffsetMinutes`, -18 * 60, 18 * 60))
  if (fo !== undefined) out.fixedOffsetMinutes = fo
  if (out.timeMode === 'fixedOffset' && fo === undefined) fail(`${path}.fixedOffsetMinutes`, 'required when timeMode is "fixedOffset"')
  const oc = r['offsetChoice']
  if (oc === null) out.offsetChoice = null
  else if (oc !== undefined) {
    const o = record(oc, `${path}.offsetChoice`)
    out.offsetChoice = { offsetMinutes: num(o['offsetMinutes'], `${path}.offsetChoice.offsetMinutes`, -24 * 60, 24 * 60) }
  }
  const notes = optional(r['notes'], (x) => str(x, `${path}.notes`, 20000, { allowEmpty: true }))
  if (notes !== undefined) out.notes = notes
  const ik = optional(r['ishtakala'], (x) => ishtakalaInput(x, `${path}.ishtakala`))
  if (ik !== undefined) out.ishtakala = ik
  if (out.timeMode === 'ishtakala' && ik === undefined) fail(`${path}.ishtakala`, 'required when timeMode is "ishtakala"')
  const known = optional(r['timeKnown'], (x) => bool(x, `${path}.timeKnown`))
  if (known !== undefined) out.timeKnown = known
  const acc = optional(r['timeAccuracyMin'], (x) => oneOf(x, `${path}.timeAccuracyMin`, TIME_ACCURACIES))
  if (acc !== undefined) out.timeAccuracyMin = acc
  const src = optional(r['timeSource'], (x) => oneOf(x, `${path}.timeSource`, TIME_SOURCES))
  if (src !== undefined) out.timeSource = src
  const pin = optional(r['pinnedResolution'], (x) => pinnedResolution(x, `${path}.pinnedResolution`))
  if (pin !== undefined) out.pinnedResolution = pin
  const tags = optional(r['tags'], (x) => list(x, `${path}.tags`, 50, (t, p) => str(t, p, 64)))
  if (tags !== undefined) out.tags = tags
  return out
}

/** A complete CalcSettings snapshot (every key, no unknown keys; settings.ts schema). */
export function calcSettings(v: unknown): CalcSettings {
  assertCalcSettings(v)
  return structuredClone(v)
}

/**
 * D36: chart request options. BT6 (IC §10.1): `trialOffsetMs` is an integer number of milliseconds with
 * |Δ| ≤ TRIAL_OFFSET_MAX_MS, given only with `sensitivity: false` (the request's `computeChartRequest` also refuses it
 * for an unknown birth time).
 */
export function chartRequestOpts(v: unknown, path = 'request.opts'): ChartRequestOpts {
  const r = record(v, path)
  const out: ChartRequestOpts = {}
  const sens = optional(r['sensitivity'], (x) => bool(x, `${path}.sensitivity`))
  if (sens !== undefined) out.sensitivity = sens
  const trial = optional(r['trialOffsetMs'], (x) => int(x, `${path}.trialOffsetMs`, -TRIAL_OFFSET_MAX_MS, TRIAL_OFFSET_MAX_MS))
  if (trial !== undefined) {
    if (sens !== false) fail(`${path}.trialOffsetMs`, 'a trial chart needs sensitivity: false')
    out.trialOffsetMs = trial === 0 ? 0 : trial // −0 is read as 0
  }
  return out
}

// ---------------------------------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------------------------------

/**
 * D35, R-R (IC §6): copies a valid `request.coalesceKey` (1..COALESCE_KEY_MAX characters) and `request.prefetch` (a
 * boolean) onto `out`. Absent stays absent, and `prefetch: false` is dropped, as it means the same as absent.
 */
function coalesceKey<T extends CoalescedRequest>(r: Record<string, unknown>, out: T): T {
  const key = optional(r['coalesceKey'], (x) => str(x, 'request.coalesceKey', COALESCE_KEY_MAX))
  if (key !== undefined) out.coalesceKey = key
  if (optional(r['prefetch'], (x) => bool(x, 'request.prefetch')) === true) out.prefetch = true
  return out
}

export function computeChartRequest(v: unknown): ComputeChartRequest {
  const r = record(v, 'request')
  const out: ComputeChartRequest = { input: chartInput(r['input']), settings: calcSettings(r['settings']) }
  const opts = optional(r['opts'], (x) => chartRequestOpts(x))
  if (opts !== undefined) {
    // IC §10.1: an unknown birth time has no probe, so no trial chart (unknown-time UT-10.2)
    if (opts.trialOffsetMs !== undefined && out.input.timeKnown === false) fail('request.opts.trialOffsetMs', 'a trial chart needs a known birth time')
    out.opts = opts
  }
  return coalesceKey(r, out)
}

export function resolveTimeRequest(v: unknown): ResolveTimeRequest {
  const r = record(v, 'request')
  const out: ResolveTimeRequest = { input: chartInput(r['input']), settings: calcSettings(r['settings']) }
  return coalesceKey(r, out)
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/**
 * A day record's request (panchanga §15, §15.14). `instant` ("now": the record is the Hindu day's that contains it) is
 * optional and, when given, a finite JD UT inside the bundled files' range (astro-core §1.3.1, `JD_UT_MIN` …
 * `JD_UT_MAX`), refused otherwise as any other field is.
 */
export function dayPanchangaRequest(v: unknown): DayPanchangaRequest {
  const r = record(v, 'request')
  const date = str(r['date'], 'request.date', 10)
  if (!DATE_RE.test(date)) fail('request.date', 'expected YYYY-MM-DD')
  const out: DayPanchangaRequest = { date, place: place(r['place'], 'request.place'), settings: calcSettings(r['settings']) }
  const instant = optional(r['instant'], (x) => num(x, 'request.instant', JD_UT_MIN, JD_UT_MAX))
  if (instant !== undefined) out.instant = instant
  return coalesceKey(r, out)
}

const DASHA_SYSTEMS: readonly DashaSystem[] = ['vimshottari', 'yogini', 'ashtottari', 'chara']
const YOGINIS = ['Mangala', 'Pingala', 'Dhanya', 'Bhramari', 'Bhadrika', 'Ulka', 'Siddha', 'Sankata'] as const

function dashaKey(v: unknown, path: string, system: DashaSystem): DashaKey {
  // dashas §0.5: graha (vimshottari / ashtottari), yogini name (yogini), sign index 0..11 (chara)
  if (system === 'chara') return int(v, path, 0, 11)
  if (system === 'yogini') return oneOf(v, path, YOGINIS)
  return oneOf(v, path, PLANET_IDS)
}

/** A dasha period sent back for lazy expansion (dashas §2.4). Children are not needed and are dropped. */
export function dashaPeriod(v: unknown, path = 'parent'): DashaPeriod {
  const r = record(v, path)
  const system = oneOf(r['system'], `${path}.system`, DASHA_SYSTEMS)
  const level = int(r['level'], `${path}.level`, 1, 6)
  const rawPath = r['path']
  if (!Array.isArray(rawPath) || rawPath.length !== level) fail(`${path}.path`, `expected an array of ${level} keys`)
  const out: DashaPeriod = {
    system,
    level,
    key: dashaKey(r['key'], `${path}.key`, system),
    path: rawPath.map((k, i) => dashaKey(k, `${path}.path[${i}]`, system)),
    startJdUt: num(r['startJdUt'], `${path}.startJdUt`, 0, 1e8),
    endJdUt: num(r['endJdUt'], `${path}.endJdUt`, 0, 1e8),
    beforeBirth: bool(r['beforeBirth'], `${path}.beforeBirth`),
    startYearsFromBirth: num(r['startYearsFromBirth'], `${path}.startYearsFromBirth`, -1000, 1000),
    endYearsFromBirth: num(r['endYearsFromBirth'], `${path}.endYearsFromBirth`, -1000, 1000),
  }
  if (!(out.endJdUt >= out.startJdUt)) fail(path, 'endJdUt must not precede startJdUt')
  if (out.path[level - 1] !== out.key) fail(`${path}.path`, 'last entry must equal key')
  const cycle = optional(r['cycle'], (x) => int(x, `${path}.cycle`, 1, 1000))
  if (cycle !== undefined) out.cycle = cycle
  const zl = optional(r['zeroLength'], (x) => bool(x, `${path}.zeroLength`))
  if (zl !== undefined) out.zeroLength = zl
  const planet = optional(r['planet'], (x) => oneOf(x, `${path}.planet`, PLANET_IDS))
  if (planet !== undefined) out.planet = planet
  return out
}

/** Observer position (same bounds as `place`, the −500 m floor of SCOPE C49 included). */
export function geoPosition(v: unknown, path = 'geo'): GeoPosition {
  const r = record(v, path)
  return {
    lat: num(r['lat'], `${path}.lat`, -90, 90),
    lon: num(r['lon'], `${path}.lon`, -180, 180),
    elevation: num(r['elevation'], `${path}.elevation`, -500, 9000),
  }
}

/** IANA zone ids are ASCII "Area/Location[/Sub]" (or "UTC"), as `place.tz`; the engine checks that the zone exists. */
const ZONE_ID_RE = /^[A-Za-z0-9_+\-/]{1,64}$/

function zoneId(v: unknown, path: string): string {
  const zone = str(v, path, 64)
  if (!ZONE_ID_RE.test(zone)) fail(path, 'not an IANA zone id')
  return zone
}

function offsetUnderADay(v: unknown, path: string): number {
  const offsetMinutes = num(v, path, -1440, 1440)
  if (Math.abs(offsetMinutes) >= 1440) fail(path, 'must be under 24 hours')
  return offsetMinutes
}

/**
 * One segment of a birthplace clock (`BirthplaceClockSegment`, astro-core §4.4 LM-10): from `fromUtcMs` (null = from the
 * beginning, else an integer ms), an IANA zone id or a fixed offset under 24 h.
 */
function clockSegment(v: unknown, path: string): BirthplaceClockSegment {
  const r = record(v, path)
  const fromUtcMs = r['fromUtcMs'] === null ? null : int(r['fromUtcMs'], `${path}.fromUtcMs`, -Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER)
  const kind = oneOf(r['kind'], `${path}.kind`, ['zone', 'fixed'] as const)
  return kind === 'zone' ? { fromUtcMs, kind, zone: zoneId(r['zone'], `${path}.zone`) } : { fromUtcMs, kind, offsetMinutes: offsetUnderADay(r['offsetMinutes'], `${path}.offsetMinutes`) }
}

/**
 * dashas §1.2.2: the calendar zone of a `calendarYear` tree (`DashaTree.calendarZone`), which a lazy expansion needs to
 * place its children's boundaries exactly as the eager levels do. An IANA zone (its existence is checked by the engine,
 * calendarYear.ts `checkCalendarZone`), a fixed offset under 24 h, or a birthplace clock (SCOPE rulings 9 and 11: 1 to
 * `MAX_CLOCK_SEGMENTS` segments, each checked here; their order and zones by the engine); `birthUtcMs`, when present,
 * is an integer.
 */
export function dashaCalendarZone(v: unknown, path = 'calendarZone'): DashaCalendarZone {
  const r = record(v, path)
  const kind = oneOf(r['kind'], `${path}.kind`, ['iana', 'fixed', 'clock'] as const)
  const birthUtcMs = optional(r['birthUtcMs'], (x) => int(x, `${path}.birthUtcMs`, -Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER))
  const ms = birthUtcMs === undefined ? {} : { birthUtcMs }
  if (kind === 'iana') return { kind, zone: zoneId(r['zone'], `${path}.zone`), ...ms }
  if (kind === 'fixed') return { kind, offsetMinutes: offsetUnderADay(r['offsetMinutes'], `${path}.offsetMinutes`), ...ms }
  const segments = list(r['segments'], `${path}.segments`, MAX_CLOCK_SEGMENTS, clockSegment)
  if (segments.length === 0) fail(`${path}.segments`, 'needs at least one segment')
  return { kind, segments, ...ms }
}

export function expandDashaRequest(v: unknown): ExpandDashaRequest {
  const r = record(v, 'request')
  const out: ExpandDashaRequest = {
    parent: dashaPeriod(r['parent']),
    depth: int(r['depth'], 'request.depth', 1, 5),
    jdBirthUt: num(r['jdBirthUt'], 'request.jdBirthUt', 0, 1e8),
    settings: calcSettings(r['settings']),
  }
  const geo = optional(r['geo'], (x) => geoPosition(x, 'request.geo'))
  if (geo !== undefined) out.geo = geo
  // dashas §1.2.2, §2.4: a calendar-year tree's children need its zone (the engine refuses a calendarYear parent without).
  const calendarZone = optional(r['calendarZone'], (x) => dashaCalendarZone(x, 'request.calendarZone'))
  if (calendarZone !== undefined) out.calendarZone = calendarZone
  // astro-core §2.1: topocentric dasha boundaries need the chart's observer position (dashas §1.2, §1.3).
  if (out.settings.core.positions.topocentric && geo === undefined) fail('request.geo', 'required when core.positions.topocentric is on')
  return out
}

export function computeMatchRequest(v: unknown): ComputeMatchRequest {
  const r = record(v, 'request')
  return { bride: chartInput(r['bride'], 'request.bride'), groom: chartInput(r['groom'], 'request.groom'), settings: calcSettings(r['settings']) }
}

/** Longest transit-ledger window: 120 Julian years (a lifetime), in days. */
export const TRANSIT_LEDGER_MAX_DAYS = 120 * 365.25

export function transitLedgerRequest(v: unknown): TransitLedgerRequest {
  const r = record(v, 'request')
  const out: TransitLedgerRequest = {
    input: chartInput(r['input']),
    settings: calcSettings(r['settings']),
    startJdUt: num(r['startJdUt'], 'request.startJdUt', 0, 1e8),
    endJdUt: num(r['endJdUt'], 'request.endJdUt', 0, 1e8),
  }
  const span = out.endJdUt - out.startJdUt
  if (!(span > 0)) fail('request.endJdUt', 'must be after startJdUt')
  if (span > TRANSIT_LEDGER_MAX_DAYS) fail('request.endJdUt', 'the window is longer than 120 years')
  const bodies = optional(r['bodies'], (x) => list(x, 'request.bodies', PLANET_IDS.length, (b, p) => oneOf(b, p, PLANET_IDS)))
  if (bodies !== undefined) {
    if (new Set(bodies).size !== bodies.length) fail('request.bodies', 'duplicate body')
    out.bodies = bodies
  }
  return coalesceKey(r, out)
}

// ---------------------------------------------------------------------------------------------------
// Instrument requests (docs/spec/redesign/IC.md §6)
// ---------------------------------------------------------------------------------------------------

/** IC §6: the longest instrument window, 120 Julian years in days (the transit ledger's). */
export const INSTRUMENT_WINDOW_MAX_DAYS = TRANSIT_LEDGER_MAX_DAYS
/** IC §6: the most offsets one `wallAt` request reads. */
const WALL_AT_MAX_COUNT = 512
const NATAL_POINTS: readonly (PlanetId | 'As')[] = ['As', ...PLANET_IDS]

/** An instant inside the bundled files' range (astro-core §1.3.1). */
function instant(v: unknown, path: string): JdUt {
  return num(v, path, JD_UT_MIN, JD_UT_MAX)
}

/** `[startJdUt, endJdUt)`: two instants, the start first, at most INSTRUMENT_WINDOW_MAX_DAYS apart. */
function instrumentWindow(r: Record<string, unknown>): { startJdUt: JdUt; endJdUt: JdUt } {
  const startJdUt = instant(r['startJdUt'], 'request.startJdUt')
  const endJdUt = instant(r['endJdUt'], 'request.endJdUt')
  if (!(startJdUt < endJdUt)) fail('request.endJdUt', 'must be after startJdUt')
  if (endJdUt - startJdUt > INSTRUMENT_WINDOW_MAX_DAYS) fail('request.endJdUt', 'the window is longer than 120 years')
  return { startJdUt, endJdUt }
}

/**
 * `list` without holes (IC §6). V8's structured clone keeps a sparse array's holes across IPC, and `list` maps with
 * Array.prototype.map, which skips them, so a hole would reach the engine as `undefined`. Here a hole is checked as an
 * `undefined` entry and fails at its index. Redundant once `list` itself visits every index (IC §18.14, INT).
 */
function denseList<T>(v: unknown, path: string, maxLen: number, item: (x: unknown, path: string) => T): T[] {
  const out = list(v, path, maxLen, item)
  return Array.from(out, (x, i) => (i in out ? x : item(undefined, `${path}[${i}]`)))
}

/** 1 to `max` distinct values of `values`. */
function distinctList<T extends string>(v: unknown, path: string, values: readonly T[], max: number): T[] {
  const out = denseList(v, path, max, (x, p) => oneOf(x, p, values))
  if (out.length === 0) fail(path, 'needs at least one entry')
  if (new Set(out).size !== out.length) fail(path, 'duplicate entry')
  return out
}

/** The chart a chart-scoped request is about (`input` and `settings`, as the shipped requests validate them). */
function chartScoped(r: Record<string, unknown>): { input: ChartInput; settings: CalcSettings } {
  return { input: chartInput(r['input']), settings: calcSettings(r['settings']) }
}

export function transitSeriesRequest(v: unknown): TransitSeriesRequest {
  const r = record(v, 'request')
  const out: TransitSeriesRequest = { ...chartScoped(r), bodies: distinctList(r['bodies'], 'request.bodies', PLANET_IDS, PLANET_IDS.length), ...instrumentWindow(r) }
  const elongation = optional(r['elongation'], (x) => bool(x, 'request.elongation'))
  if (elongation !== undefined) out.elongation = elongation
  return coalesceKey(r, out)
}

export function sunMoonSeriesRequest(v: unknown): SunMoonSeriesRequest {
  const r = record(v, 'request')
  return coalesceKey<SunMoonSeriesRequest>(r, { place: place(r['place'], 'request.place'), settings: calcSettings(r['settings']), ...instrumentWindow(r) })
}

export function panchangaCycleRequest(v: unknown): PanchangaCycleRequest {
  const r = record(v, 'request')
  return coalesceKey<PanchangaCycleRequest>(r, { place: place(r['place'], 'request.place'), settings: calcSettings(r['settings']), jdUt: instant(r['jdUt'], 'request.jdUt') })
}

/** Caitra of 1800 to Caitra of 2398: the year lies inside the civil date range 1800-02-01 … 2399-11-30 (astro-core §1.3). */
export function calendarYearRequest(v: unknown): CalendarYearRequest {
  const r = record(v, 'request')
  return coalesceKey<CalendarYearRequest>(r, { place: place(r['place'], 'request.place'), settings: calcSettings(r['settings']), year: int(r['year'], 'request.year', 1800, 2398) })
}

export function transitSignSpansRequest(v: unknown): TransitSignSpansRequest {
  const r = record(v, 'request')
  return coalesceKey<TransitSignSpansRequest>(r, { ...chartScoped(r), bodies: distinctList(r['bodies'], 'request.bodies', PLANET_IDS, PLANET_IDS.length), ...instrumentWindow(r) })
}

export function gocaraAspectSpansRequest(v: unknown): GocaraAspectSpansRequest {
  const r = record(v, 'request')
  return coalesceKey<GocaraAspectSpansRequest>(r, {
    ...chartScoped(r),
    body: oneOf(r['body'], 'request.body', ['Ju', 'Sa'] as const),
    targetSign: int(r['targetSign'], 'request.targetSign', 0, 11),
    ...instrumentWindow(r),
  })
}

export function doubleTransitSpansRequest(v: unknown): DoubleTransitSpansRequest {
  const r = record(v, 'request')
  return coalesceKey<DoubleTransitSpansRequest>(r, {
    ...chartScoped(r),
    x: int(r['x'], 'request.x', 1, 12),
    reference: oneOf(r['reference'], 'request.reference', ['lagna', 'moon'] as const),
    variant: oneOf(r['variant'], 'request.variant', ['x', 'xOrLordSign'] as const),
    ...instrumentWindow(r),
  })
}

export function transitContactsRequest(v: unknown): TransitContactsRequest {
  const r = record(v, 'request')
  return coalesceKey<TransitContactsRequest>(r, {
    ...chartScoped(r),
    bodies: distinctList(r['bodies'], 'request.bodies', PLANET_IDS, PLANET_IDS.length),
    natalPoints: distinctList(r['natalPoints'], 'request.natalPoints', NATAL_POINTS, NATAL_POINTS.length),
    ...instrumentWindow(r),
  })
}

export function synodicCycleRequest(v: unknown): SynodicCycleRequest {
  const r = record(v, 'request')
  return coalesceKey<SynodicCycleRequest>(r, { ...chartScoped(r), body: oneOf(r['body'], 'request.body', PLANET_IDS), jdUt: instant(r['jdUt'], 'request.jdUt') })
}

export function bhavaLinksRequest(v: unknown): BhavaLinksRequest {
  const r = record(v, 'request')
  return coalesceKey<BhavaLinksRequest>(r, { ...chartScoped(r), reference: oneOf(r['reference'], 'request.reference', ['lagna', 'moon'] as const) })
}

export function dashaBoundaryEnvelopeRequest(v: unknown): DashaBoundaryEnvelopeRequest {
  const r = record(v, 'request')
  return coalesceKey<DashaBoundaryEnvelopeRequest>(r, {
    ...chartScoped(r),
    system: oneOf(r['system'], 'request.system', DASHA_SYSTEMS),
    uncertaintySec: int(r['uncertaintySec'], 'request.uncertaintySec', 0, UNCERTAINTY_SEC_MAX),
    depth: oneOf(r['depth'], 'request.depth', [1, 2, 3] as const),
    ...instrumentWindow(r),
  })
}

/** Depth 1 to 5, as `expandDasha`. */
export function expandDashaWindowRequest(v: unknown): ExpandDashaWindowRequest {
  const r = record(v, 'request')
  return coalesceKey<ExpandDashaWindowRequest>(r, { ...chartScoped(r), system: oneOf(r['system'], 'request.system', DASHA_SYSTEMS), ...instrumentWindow(r), depth: int(r['depth'], 'request.depth', 1, 5) })
}

export function sensitivityWindowRequest(v: unknown): SensitivityWindowRequest {
  const r = record(v, 'request')
  return coalesceKey<SensitivityWindowRequest>(r, { ...chartScoped(r), windowSec: int(r['windowSec'], 'request.windowSec', 1, LADDER_WINDOW_SEC_MAX) })
}

/** 1 to WALL_AT_MAX_COUNT integer offsets from the birth, each within ±2 h (the widest ladder window). */
export function wallAtRequest(v: unknown): WallAtRequest {
  const r = record(v, 'request')
  const maxMs = 1000 * LADDER_WINDOW_SEC_MAX
  const ms = denseList(r['ms'], 'request.ms', WALL_AT_MAX_COUNT, (x, p) => int(x, p, -maxMs, maxMs))
  if (ms.length === 0) fail('request.ms', 'needs at least one entry')
  return coalesceKey<WallAtRequest>(r, { ...chartScoped(r), ms })
}

export function karakaOrderStabilityRequest(v: unknown): KarakaOrderStabilityRequest {
  const r = record(v, 'request')
  return coalesceKey<KarakaOrderStabilityRequest>(r, { ...chartScoped(r), windowSec: int(r['windowSec'], 'request.windowSec', 1, LADDER_WINDOW_SEC_MAX) })
}

export function advancementRangeRequest(v: unknown): AdvancementRangeRequest {
  const r = record(v, 'request')
  return coalesceKey<AdvancementRangeRequest>(r, { ...chartScoped(r), uncertaintySec: int(r['uncertaintySec'], 'request.uncertaintySec', 0, UNCERTAINTY_SEC_MAX) })
}

/** JA4 reads the day of an unknown birth time (INSTRUMENTS-PORT §5.4), so a known time is refused. */
export function karakaDayRequest(v: unknown): KarakaDayRequest {
  const r = record(v, 'request')
  const out: KarakaDayRequest = chartScoped(r)
  if (out.input.timeKnown !== false) fail('request.input', 'karakaDay needs an unknown birth time')
  return coalesceKey(r, out)
}

/**
 * IC §6: `observer` when present and not null is a place at `request.observer`; null is dropped, so a request without
 * one reaches the engine (like an absent one, the birthplace; IR-AV §2.2). `optional` is not used: it passes null on
 * to `place`, which refuses it.
 */
export function nextKakshyaBinduRequest(v: unknown): NextKakshyaBinduRequest {
  const r = record(v, 'request')
  const out: NextKakshyaBinduRequest = { ...chartScoped(r), body: oneOf(r['body'], 'request.body', PLANET_IDS), jdUt: instant(r['jdUt'], 'request.jdUt') }
  const observer = r['observer']
  if (observer !== undefined && observer !== null) out.observer = place(observer, 'request.observer')
  return coalesceKey(r, out)
}
