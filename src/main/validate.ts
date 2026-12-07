/**
 * Validation of every IPC request payload (the renderer is untrusted input). Each validator returns a fresh object
 * that holds only the known keys, or throws `ValidationError` (code INVALID_INPUT). Settings objects are validated
 * against the full engine schema (`assertCalcSettings` / merge functions throw SettingsError, INVALID_SETTINGS).
 * Pure: no Electron imports, so it is unit-tested directly (test/integration/main-validate.test.ts).
 */
import type {
  ComputeChartRequest,
  DayPanchangaRequest,
  ResolveTimeRequest,
  SaveChartRequest,
  SearchPlacesRequest,
} from '@shared/api'
import type {
  CalcSettings,
  ChartInput,
  DashaKey,
  DashaPeriod,
  DashaSystem,
  DeepPartial,
  DisplaySettings,
  ExpandDashaRequest,
  GeoPosition,
  JdConversion,
  LocalDateTime,
  OffsetSource,
  Place,
  SavedChartFile,
  TimeMode,
} from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { assertCalcSettings } from '@engine/settings'

export class ValidationError extends Error {
  readonly code = 'INVALID_INPUT' as const
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

type Rec = Record<string, unknown>

function fail(path: string, what: string): never {
  throw new ValidationError(`${path}: ${what}`)
}

export function record(v: unknown, path: string): Rec {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) fail(path, 'expected an object')
  return v as Rec
}

export function str(v: unknown, path: string, maxLen: number, opts: { allowEmpty?: boolean } = {}): string {
  if (typeof v !== 'string') fail(path, 'expected a string')
  if (v.length > maxLen) fail(path, `longer than ${maxLen} characters`)
  if (!opts.allowEmpty && v.trim().length === 0) fail(path, 'must not be empty')
  return v
}

export function num(v: unknown, path: string, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) fail(path, 'expected a finite number')
  if (v < min || v > max) fail(path, `${v} outside [${min}, ${max}]`)
  return v
}

export function int(v: unknown, path: string, min: number, max: number): number {
  const n = num(v, path, min, max)
  if (!Number.isInteger(n)) fail(path, 'expected an integer')
  return n
}

function bool(v: unknown, path: string): boolean {
  if (typeof v !== 'boolean') fail(path, 'expected a boolean')
  return v
}

function oneOf<T extends string>(v: unknown, path: string, values: readonly T[]): T {
  if (typeof v !== 'string' || !(values as readonly string[]).includes(v)) fail(path, `expected one of ${values.join(', ')}`)
  return v as T
}

function optional<T>(v: unknown, f: (x: unknown) => T): T | undefined {
  return v === undefined ? undefined : f(v)
}

// ---------------------------------------------------------------------------------------------------
// Chart input
// ---------------------------------------------------------------------------------------------------

/** astro-core §4.1: civil wall time, integer fields; calendar validity is checked again by the engine (time.ts). */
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

/** IANA zone ids are ASCII "Area/Location[/Sub]" (or "UTC"); the engine checks that the zone exists (time.ts). */
const TZ_RE = /^[A-Za-z0-9_+\-/]{1,64}$/

export function place(v: unknown, path = 'place'): Place {
  const r = record(v, path)
  const out: Place = {
    name: str(r['name'], `${path}.name`, 300),
    lat: num(r['lat'], `${path}.lat`, -90, 90),
    lon: num(r['lon'], `${path}.lon`, -180, 180),
    elevation: num(r['elevation'], `${path}.elevation`, -1000, 9000),
    tz: str(r['tz'], `${path}.tz`, 64),
  }
  if (!TZ_RE.test(out.tz)) fail(`${path}.tz`, 'not an IANA zone id')
  const cc = optional(r['countryCode'], (x) => str(x, `${path}.countryCode`, 8, { allowEmpty: true }))
  const a1 = optional(r['admin1'], (x) => str(x, `${path}.admin1`, 200, { allowEmpty: true }))
  const gid = optional(r['geonameId'], (x) => int(x, `${path}.geonameId`, 0, Number.MAX_SAFE_INTEGER))
  if (cc !== undefined) out.countryCode = cc
  if (a1 !== undefined) out.admin1 = a1
  if (gid !== undefined) out.geonameId = gid
  return out
}

const TIME_MODES: readonly TimeMode[] = ['zone', 'fixedOffset', 'lmt']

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
  return out
}

/** A complete CalcSettings snapshot (every key, no unknown keys; settings.ts schema). */
export function calcSettings(v: unknown): CalcSettings {
  assertCalcSettings(v)
  return structuredClone(v)
}

// ---------------------------------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------------------------------

export function computeChartRequest(v: unknown): ComputeChartRequest {
  const r = record(v, 'request')
  return { input: chartInput(r['input']), settings: calcSettings(r['settings']) }
}

export function resolveTimeRequest(v: unknown): ResolveTimeRequest {
  return computeChartRequest(v)
}

export function searchPlacesRequest(v: unknown): SearchPlacesRequest {
  const r = record(v, 'request')
  return { query: str(r['query'], 'request.query', 200, { allowEmpty: true }), limit: int(r['limit'], 'request.limit', 1, 100) }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function dayPanchangaRequest(v: unknown): DayPanchangaRequest {
  const r = record(v, 'request')
  const date = str(r['date'], 'request.date', 10)
  if (!DATE_RE.test(date)) fail('request.date', 'expected YYYY-MM-DD')
  return { date, place: place(r['place'], 'request.place'), settings: calcSettings(r['settings']) }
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

/** Observer position (same bounds as `place`). */
export function geoPosition(v: unknown, path = 'geo'): GeoPosition {
  const r = record(v, path)
  return {
    lat: num(r['lat'], `${path}.lat`, -90, 90),
    lon: num(r['lon'], `${path}.lon`, -180, 180),
    elevation: num(r['elevation'], `${path}.elevation`, -1000, 9000),
  }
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
  // astro-core §2.1: topocentric dasha boundaries need the chart's observer position (dashas §1.2, §1.3).
  if (out.settings.core.positions.topocentric && geo === undefined) fail('request.geo', 'required when core.positions.topocentric is on')
  return out
}

/** Chart ids are UUID v4 (crypto.randomUUID); the pattern also rules out path traversal in file names. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export function chartId(v: unknown, path = 'id'): string {
  if (typeof v !== 'string' || !UUID_RE.test(v)) fail(path, 'expected a chart id (lower-case UUID v4)')
  return v
}

const OFFSET_SOURCES: readonly OffsetSource[] = ['iana', 'iana-choice', 'iana-zoneLmt', 'birthplaceLmt', 'lmt', 'fixedOffset']
const JD_CONVERSIONS: readonly JdConversion[] = ['utcToJd', 'julday']

/** astro-core §4.1 step 5: the resolution recorded with a saved chart. */
export function savedResolution(v: unknown, path = 'resolved'): SavedChartFile['resolved'] {
  const r = record(v, path)
  const zone = r['zone'] === null ? null : str(r['zone'], `${path}.zone`, 64)
  return {
    zone,
    offsetMinutes: num(r['offsetMinutes'], `${path}.offsetMinutes`, -24 * 60, 24 * 60),
    offsetSource: oneOf(r['offsetSource'], `${path}.offsetSource`, OFFSET_SOURCES),
    tzdataVersion: str(r['tzdataVersion'], `${path}.tzdataVersion`, 64),
    jdUt: num(r['jdUt'], `${path}.jdUt`, 0, 1e8),
    jdTt: num(r['jdTt'], `${path}.jdTt`, 0, 1e8),
    deltaTSeconds: num(r['deltaTSeconds'], `${path}.deltaTSeconds`, -1e6, 1e6),
    jdConversion: oneOf(r['jdConversion'], `${path}.jdConversion`, JD_CONVERSIONS),
  }
}

export function saveChartRequest(v: unknown): SaveChartRequest {
  const r = record(v, 'request')
  const out: SaveChartRequest = {
    input: chartInput(r['input']),
    resolved: savedResolution(r['resolved']),
    settings: calcSettings(r['settings']),
  }
  if (r['id'] !== undefined) out.id = chartId(r['id'], 'request.id')
  return out
}

export interface SettingsPatch {
  calc?: DeepPartial<CalcSettings>
  display?: DeepPartial<DisplaySettings>
}

/** Shape check only; leaf values and unknown keys are validated by mergeCalcSettings / mergeDisplaySettings. */
export function settingsPatch(v: unknown): SettingsPatch {
  const r = record(v, 'patch')
  for (const k of Object.keys(r)) if (k !== 'calc' && k !== 'display') fail(`patch.${k}`, 'unknown key')
  const out: SettingsPatch = {}
  if (r['calc'] !== undefined) out.calc = record(r['calc'], 'patch.calc') as DeepPartial<CalcSettings>
  if (r['display'] !== undefined) out.display = record(r['display'], 'patch.display') as DeepPartial<DisplaySettings>
  return out
}

export function noArgs(v: unknown): void {
  if (v !== undefined) fail('request', 'this method takes no arguments')
}
