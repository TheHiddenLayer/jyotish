/**
 * Intake plausibility checks (plan I1; plan-fixes E3 item 2; the intake audit found no check that the place, its
 * coordinates and the time zone agree, and an edited latitude or longitude could move a birth 168° of Lagna without a
 * word). Pure functions over the fields and over data the intake fetches from the engine and the gazetteer:
 *
 * - **Coordinates moved from the picked place.** The picked gazetteer place is kept; when the coordinates move more than
 *   `PLACE_DRIFT_KM` from it, the place name (and zone) no longer describe them, and `placeMeta` stops carrying its
 *   admin area, country and GeoNames id into the chart.
 * - **Zone plausibility** through `nearestPlaces(lat, lon, ZONE_NEIGHBOURS)` (plan E16): the zone is plausible when one
 *   of the gazetteer places within `ZONE_NEIGHBOUR_KM` uses it, or uses a zone with the same UTC offset at the birth
 *   instant. There is deliberately no longitude × 4 test: it flags 136 correct gazetteer cities (Kashgar on
 *   Asia/Shanghai, A Coruña on Europe/Madrid, San Juan and Mendoza in Argentina).
 * - **`Etc/GMT±N`** reads with the POSIX sign (Etc/GMT+5 is UTC−05:00).
 * - **Duplicate names** in the library, and the **Resolved** panel's facts (checks, zone-rules source, UTC day, how
 *   far local mean time is from the zone's clock), formatted from the engine's `resolveTime` record (D24, D35).
 */
import { spanText } from '@shared/astro/sensitivity'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { dayIndex } from '@shared/format'
import type { ChartInput, ChartSummary, ChartWarning, CivilDate, NearestPlace, Place, TimeMode, TimeResolution, ZoneRulesProvenance } from '@shared/types'
import { elevationText, latLonText } from './format'
import { placeFullText } from './intakeView'
import { msToJd } from './time'

// ---------------------------------------------------------------------------------------------------
// Distance and the picked place
// ---------------------------------------------------------------------------------------------------

/** IUGG mean Earth radius R1, km. */
export const EARTH_RADIUS_KM = 6371.0088
/** Coordinates farther than this from the picked place no longer belong to it (plan E3 item 2). */
export const PLACE_DRIFT_KM = 25
/** Gazetteer places within this distance vouch for a zone (plan E3 item 2). */
export const ZONE_NEIGHBOUR_KM = 150
/** How many nearest places the zone check asks for (`nearestPlaces(lat, lon, 5)`, plan E3 item 2). */
export const ZONE_NEIGHBOURS = 5

/** Great-circle distance in km (haversine on the mean sphere; well under 0.5 % from the ellipsoid). */
export function greatCircleKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180
  const dLat = (b.lat - a.lat) * r
  const dLon = (b.lon - a.lon) * r
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/**
 * How far coordinates lie from the gazetteer place they are named after, when they are not its own point (pasted
 * coordinates named by the nearest place, an edited latitude): km; null for the place's own point (within 1e-6°, about
 * 0.1 m). The echo then says `near Chennai, Tamil Nadu, India (1 km)`, never the name alone, as if exact.
 */
export function offPlaceKm(place: { lat: number; lon: number }, lat: number, lon: number): number | null {
  if (Math.abs(place.lat - lat) < 1e-6 && Math.abs(place.lon - lon) < 1e-6) return null
  return greatCircleKm(place, { lat, lon })
}

/** `31 km`, `12,034 km`, `under 1 km` (whole km, truncated). */
export function kmText(km: number): string {
  if (km < 1) return 'under 1 km'
  return `${String(Math.floor(km)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} km`
}

export interface PlaceDrift {
  /** Distance of the coordinates from the picked place, km. */
  km: number
  picked: Place
}

/** The picked place and how far the coordinates are from it, when that is more than `PLACE_DRIFT_KM`; else null. */
export function placeDrift(picked: Place | null, lat: number | null, lon: number | null): PlaceDrift | null {
  if (picked === null || lat === null || lon === null) return null
  const km = greatCircleKm(picked, { lat, lon })
  return km > PLACE_DRIFT_KM ? { km, picked } : null
}

/**
 * `Coordinates are 31 km from Chennai, Tamil Nadu, India; the place name and zone came from there.` The zone is named
 * only while it is still the picked place's zone.
 */
export function placeDriftText(d: PlaceDrift, zone: string): string {
  const what = zone === d.picked.tz ? 'the place name and zone came' : 'the place name came'
  return `Coordinates are ${kmText(d.km)} from ${placeFullText(d.picked)}; ${what} from there.`
}

/**
 * The gazetteer fields of the picked place that still describe the coordinates (plan E3 item 5): its admin area,
 * country code and GeoNames id while the coordinates are within `PLACE_DRIFT_KM` of it, else none.
 */
export function placeMeta(picked: Place | null, lat: number, lon: number): Pick<Place, 'admin1' | 'countryCode' | 'geonameId'> {
  if (picked === null || placeDrift(picked, lat, lon) !== null) return {}
  return {
    ...(picked.admin1 !== undefined ? { admin1: picked.admin1 } : {}),
    ...(picked.countryCode !== undefined ? { countryCode: picked.countryCode } : {}),
    ...(picked.geonameId !== undefined ? { geonameId: picked.geonameId } : {}),
  }
}

/**
 * The place a coordinate pair names in a place field that has no zone field of its own (`PlaceSearch`: Today, Transit,
 * Pañcāṅga, Settings), from `nearestPlaces(lat, lon, 1)`. Its zone is the nearest gazetteer place's while that place is
 * within `ZONE_NEIGHBOUR_KM`, the distance at which a place vouches for a zone (else null: no zone can be given). Within
 * `PLACE_DRIFT_KM` it is that place, at the coordinates given (its name, admin area, country and GeoNames id); beyond, it
 * is named by its coordinates. Its elevation is the place's only at the place's own point (`offPlaceKm` null), as the
 * birth form takes a pasted pair's: a city's elevation is not that of a point up to 25 km from it. Elsewhere it is not
 * known (null: the engine reads it as 0 m, and the app says "unknown", never a measured "0 m"; types/place).
 */
export function coordinatesPlace(lat: number, lon: number, near: NearestPlace | null): Place | null {
  if (near === null || near.distanceKm > ZONE_NEIGHBOUR_KM) return null
  const p = near.place
  if (near.distanceKm > PLACE_DRIFT_KM) return { name: latLonText(lat, lon), lat, lon, elevation: null, tz: near.tz }
  const elevation = offPlaceKm(p, lat, lon) === null ? p.elevation : null
  return { name: p.name, lat, lon, elevation, tz: near.tz, ...placeMeta(p, lat, lon), ...(p.country !== undefined ? { country: p.country } : {}) }
}

/**
 * A place's elevation as the sheet and the place lists write it: `216 m` (rounded metres), or `elevation unknown` for a
 * place whose elevation is not known (a gazetteer row GeoNames gives none for, or coordinates with none entered; the
 * engine reads it as 0 m, so "0 m" would claim a sea level nobody measured; types/place).
 */
export function elevationLabel(m: number | null): string {
  // model/format `elevationText` now says the same for null; one wording, one place.
  return elevationText(m)
}

// ---------------------------------------------------------------------------------------------------
// Zone plausibility
// ---------------------------------------------------------------------------------------------------

export type ZoneCheck =
  /** A gazetteer place within ZONE_NEIGHBOUR_KM uses the zone (`zone`) or a zone with the same offset (`offset`). */
  | { status: 'consistent'; by: 'zone' | 'offset'; place: NearestPlace }
  /** None does: `nearest` is the closest of them. */
  | { status: 'mismatch'; nearest: NearestPlace }
  /** Not decided: no gazetteer place within ZONE_NEIGHBOUR_KM, or the entered zone's offset is unknown. */
  | { status: 'unchecked'; reason: 'no-place-nearby' | 'no-offset' }

/** Offsets closer than this are the same offset (OffsetChoice's 1e-9 minutes, astro-core §4.3). */
const SAME_OFFSET_MIN = 1e-9

/**
 * Is `zone` plausible at the coordinates whose nearest gazetteer places are `neighbours` (`nearestPlaces`, any order,
 * any distance)? `offsetOf(z)` gives zone `z`'s own UTC offset at the birth instant (minutes east; null when unknown).
 * It is called for the entered zone and for the neighbours' zones with the same instant, so a link name
 * (`Asia/Calcutta`) and the gazetteer's name (`Asia/Kolkata`) agree, and two zones that share an offset only in some
 * years (America/Argentina/Mendoza and Buenos_Aires) are compared for the year that matters.
 */
export function checkZone(zone: string, neighbours: readonly NearestPlace[], offsetOf: (zone: string) => number | null): ZoneCheck {
  const near = neighbours
    .filter((n) => n.distanceKm <= ZONE_NEIGHBOUR_KM)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, ZONE_NEIGHBOURS)
  const nearest = near[0]
  if (nearest === undefined) return { status: 'unchecked', reason: 'no-place-nearby' }
  const byZone = near.find((n) => n.tz === zone)
  if (byZone) return { status: 'consistent', by: 'zone', place: byZone }
  const own = offsetOf(zone)
  if (own === null) return { status: 'unchecked', reason: 'no-offset' }
  const byOffset = near.find((n) => {
    const o = offsetOf(n.tz)
    return o !== null && Math.abs(o - own) <= SAME_OFFSET_MIN
  })
  return byOffset ? { status: 'consistent', by: 'offset', place: byOffset } : { status: 'mismatch', nearest }
}

/**
 * Whether a time mode reads its wall time on the zone's clock, so that the zone typed decides the birth instant and
 * needs the zone check: zone time, and an iṣṭakāla, which is a zone chart (owner ruling 13): its wall time, its civil
 * date, every later date and the local date "of the sunrise" are all read in the zone, and a badly wrong zone can even
 * pick another day's sunrise. Local mean time and a fixed offset read no zone (it only names the place's zone).
 */
export function readsZoneClock(mode: TimeMode): boolean {
  return mode === 'zone' || mode === 'ishtakala'
}

/**
 * The zone check of an input (plan E3 item 2), for every time mode whose offset comes from the zone (`readsZoneClock`);
 * null for the others. `offsetMinutes` is the entered zone's offset as the engine resolved the input; `near` the
 * gazetteer's nearest places (`nearestPlaces(lat, lon, ZONE_NEIGHBOURS)`). When no nearby place keeps the zone by name,
 * `resolveOffset(zone, i)` gives the offset of the same input resolved in each nearby place's zone (the engine's
 * `resolveTime`; null when it does not resolve), so a zone sharing the entered zone's offset is consistent by offset. An
 * iṣṭakāla resolved in a neighbour's zone counts from the sunrise of the date read in that zone, as its own birth would.
 */
export async function zoneCheckOf(
  input: Pick<ChartInput, 'timeMode' | 'place'>,
  offsetMinutes: number | null,
  near: readonly NearestPlace[],
  resolveOffset: (zone: string, i: number) => Promise<number | null>,
): Promise<ZoneCheck | null> {
  if (!readsZoneClock(input.timeMode)) return null
  const zone = input.place.tz
  const offsets = new Map<string, number | null>([[zone, offsetMinutes]])
  const off = (z: string): number | null => offsets.get(z) ?? null
  const first = checkZone(zone, near, off)
  if (first.status !== 'mismatch' || offsetMinutes === null) return first
  const zones = [...new Set(near.filter((n) => n.distanceKm <= ZONE_NEIGHBOUR_KM).map((n) => n.tz))].filter((z) => !offsets.has(z))
  const got = await Promise.all(zones.map(async (z, i) => [z, await resolveOffset(z, i).catch(() => null)] as const))
  for (const [z, o] of got) offsets.set(z, o)
  return checkZone(zone, near, off)
}

/** The Resolved panel's check for a zone check: `zone used by nearby places`, `zone not used nearby`, or none. */
export function zoneCheckBadge(c: ZoneCheck | null): ResolvedCheck | null {
  if (c?.status === 'consistent') return { tone: 'ok', text: 'zone used by nearby places' }
  if (c?.status === 'mismatch') return { tone: 'caution', text: 'zone not used nearby' }
  return null
}

/** The sentence the intake shows for a zone check, or null when there is nothing to say (consistent). */
export function zoneCheckText(c: ZoneCheck, zone: string): string | null {
  if (c.status === 'consistent') return null
  if (c.status === 'unchecked') {
    return c.reason === 'no-place-nearby'
      ? `No gazetteer place lies within ${ZONE_NEIGHBOUR_KM} km, so ${zone} was not checked against the coordinates.`
      : null
  }
  const n = c.nearest
  return `No place within ${ZONE_NEIGHBOUR_KM} km keeps ${zone}’s time: the nearest, ${placeFullText(n.place)} (${kmText(n.distanceKm)}), uses ${n.tz}.`
}

/**
 * astro-core §4.7 ZR-3: `Etc/GMT+5` is UTC−05:00 (the POSIX sign is inverted). The note, and the offset the zone
 * really has, for an `Etc/GMT±N` zone with N ≠ 0; else null.
 */
export function etcZoneNote(zone: string): { offsetMinutes: number; text: string } | null {
  const m = /^Etc\/GMT([+-])(\d{1,2})$/.exec(zone)
  if (!m || Number(m[2]) === 0) return null
  const h = String(Number(m[2])).padStart(2, '0')
  const west = m[1] === '+'
  return {
    offsetMinutes: (west ? -60 : 60) * Number(m[2]),
    text: `${zone} means UTC${west ? '−' : '+'}${h}:00 (POSIX sign); use Fixed offset for ${west ? '+' : '−'}${h}:00.`,
  }
}

// ---------------------------------------------------------------------------------------------------
// Duplicate names
// ---------------------------------------------------------------------------------------------------

/** A name as compared for duplicates: no diacritics, lower case, single spaces (`Ānanya  RAO` → `ananya rao`). */
export function nameKey(name: string): string {
  return name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

export interface DuplicateMatch {
  chart: ChartSummary
  /** The saved chart's birth date is the entered one. */
  sameDate: boolean
}

/** Library charts with the same name (`nameKey`), except the one being edited; same-date matches first. */
export function findDuplicates(name: string, date: CivilDate | null, library: readonly ChartSummary[], excludeId: string | null = null): DuplicateMatch[] {
  const k = nameKey(name)
  if (k === '') return []
  const iso = date ? `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}` : null
  return library
    .filter((c) => c.id !== excludeId && nameKey(c.name) === k)
    .map((chart) => ({ chart, sameDate: iso !== null && chart.wallTime.slice(0, 10) === iso }))
    .sort((a, b) => Number(b.sameDate) - Number(a.sameDate))
}

/** The name field's aside: `no duplicate found`, or what is already saved under the name. */
export function duplicateText(matches: readonly DuplicateMatch[]): string {
  const first = matches[0]
  if (first === undefined) return 'no duplicate found'
  const sameDate = matches.filter((m) => m.sameDate).length
  if (sameDate > 1) return `${sameDate} saved charts have this name and birth date`
  if (sameDate === 1) return 'already saved with this birth date'
  if (matches.length > 1) return `${matches.length} saved charts have this name`
  return `a saved chart has this name (born ${first.chart.wallTime.slice(0, 10)})`
}

// ---------------------------------------------------------------------------------------------------
// The Resolved panel (formatting of the engine's resolveTime record; D24, D35)
// ---------------------------------------------------------------------------------------------------

export interface ResolvedCheck {
  tone: 'ok' | 'info' | 'caution'
  text: string
  /** The engine warning behind the check, whose message is the check's longer explanation. */
  code?: string
}

/**
 * The Resolved panel's check row (DESIGN §5 Intake sheet; SCOPE port delta: no "post-1970 offset" check, the
 * `TIME_HISTORICAL_ZONE` note instead): whether the wall time is unambiguous, whether the instant is in the ephemeris
 * range, and the notes that change how far the offset can be trusted (the local mean time era, LM-10's territory, ZR-2's
 * zone history before its own bound, ZR-6's legacy id, Indian clocks). `savedChoice`: `res` is the resolution with the
 * edited chart's own offset choice, which still applies and is what Update will store.
 */
export function resolutionChecks(res: TimeResolution, savedChoice = false): ResolvedCheck[] {
  const out: ResolvedCheck[] = []
  if (res.status === 'ambiguous') out.push({ tone: 'caution', text: 'occurred twice: choose one', code: 'TIME_AMBIGUOUS' })
  else if (res.status === 'nonexistent') out.push({ tone: 'caution', text: 'skipped by the clocks: choose one', code: 'TIME_NONEXISTENT' })
  else if (res.candidates.length > 1) out.push({ tone: 'info', text: savedChoice ? 'clock change: saved choice used' : 'clock change: chosen offset used', code: res.gap ? 'TIME_NONEXISTENT' : 'TIME_AMBIGUOUS' })
  else out.push({ tone: 'ok', text: 'unambiguous' })
  const jd = res.jdUt ?? res.candidates[0]?.jdUt ?? null
  if (jd !== null) out.push(jd >= JD_UT_MIN && jd <= JD_UT_MAX ? { tone: 'ok', text: 'in ephemeris range' } : { tone: 'caution', text: 'outside ephemeris range' })
  const find = (code: string): ChartWarning | undefined => res.warnings.find((w) => w.code === code)
  if (res.lmtEra) out.push({ tone: 'info', text: 'local mean time era' })
  const territory = find('TIME_TERRITORY_LEGAL_TIME')
  if (territory) out.push(territoryCheck(territory))
  const historical = find('TIME_HISTORICAL_ZONE')
  if (historical) out.push(historicalZoneCheck(historical))
  const legacy = find('TIME_LEGACY_ZONE_ID')
  if (legacy) {
    const zone = legacy.data?.['zone']
    out.push({ tone: 'caution', text: typeof zone === 'string' ? `legacy zone id, read as ${zone}` : 'legacy zone id', code: 'TIME_LEGACY_ZONE_ID' })
  }
  if (find('TIME_INDIA_HISTORICAL')) out.push({ tone: 'caution', text: 'several Indian clocks in use', code: 'TIME_INDIA_HISTORICAL' })
  return out
}

/**
 * The period of a `TIME_HISTORICAL_ZONE` (astro-core §4.7 ZR-2): 1970, or for WET and EET the end of their runtime
 * differences (fix round 4: 1996-03-31, 1980-09-28). Read from `data.since` where the engine gives it, else from the
 * message's opening `Before <since> the runtime's tz data`; null when neither says.
 */
export function historicalZoneSince(w: ChartWarning): string | null {
  const since = w.data?.['since']
  if (typeof since === 'string' && since !== '') return since
  return /^Before (\S+) the runtime's /.exec(w.message)?.[1] ?? null
}

/**
 * The `TIME_HISTORICAL_ZONE` check: `zone history before <since>`; a warning (the notice offers the backzone's legal or
 * standard time, ZR-2 "Any offer makes it a warning") is a caution that asks for the birth record's time standard.
 */
function historicalZoneCheck(w: ChartWarning): ResolvedCheck {
  const since = historicalZoneSince(w)
  const text = since === null ? 'zone history differs' : `zone history before ${since}`
  return w.severity === 'info' ? { tone: 'info', text, code: w.code } : { tone: 'caution', text: `${text}: check the birth record`, code: w.code }
}

/** A territory's legal clock (astro-core §4.4 LM-10, owner ruling 3): its abbreviation, its name, and whose it was. */
export interface TerritoryClock {
  /** `DMT`, as the Resolved panel's Zone row and the LMT gap name a clock (`IST`). */
  abbr: string
  /** `Dublin Mean Time`. */
  name: string
  /** `Ireland’s legal time`. */
  legal: string
}

/**
 * The legal clocks of the LM-10 territories (src/engine/time/zoneTables.ts `TERRITORIES`), by the engine's territory id
 * and the offset it applied, in whole seconds: Ireland's Dublin Mean Time (−0:25:21, Statutes (Definition of Time) Act
 * 1880), its summer time of 1916 (+0:34:39), tzdb Europe/Dublin's DMT and IST, and from 1916-10-01 Greenwich Mean Time
 * (Time (Ireland) Act 1916; Europe/Dublin `0:00 GB-Eire %s`, GMT), which the engine reads as Dublin time past the
 * period's end (astro-core §4.4 LM-10, fix round 6: the fold of 1916-10-01 "occurred twice in Dublin time, at +0:34:39
 * and then at +0:00"); Alsace-Moselle's German time (+1:00, Reich law of 12 March 1893) and German summer time
 * 1916–1918 (+2:00), tzdb Europe/Berlin's CET and CEST. `name` and `time` are the territory's and its legal time's names
 * as the engine's messages write them (`TERRITORIES` `name`, `legalTimeName`). A lookup of names for the engine's own id
 * and offset (D24): nothing here decides which clock applies.
 */
const TERRITORY_CLOCKS: Readonly<Record<string, { name: string; time: string; legal: string; clocks: readonly { sec: number; abbr: string; name: string }[] }>> = {
  IRELAND: {
    name: 'Ireland',
    time: 'Dublin time',
    legal: 'Ireland’s legal time',
    clocks: [
      { sec: -1521, abbr: 'DMT', name: 'Dublin Mean Time' },
      { sec: 2079, abbr: 'IST', name: 'Irish summer time' },
      { sec: 0, abbr: 'GMT', name: 'Greenwich Mean Time' },
    ],
  },
  'ALSACE-MOSELLE': {
    name: 'Alsace-Moselle',
    time: 'German time',
    legal: 'Alsace-Moselle’s legal time',
    clocks: [
      { sec: 3600, abbr: 'CET', name: 'German time' },
      { sec: 7200, abbr: 'CEST', name: 'German summer time' },
    ],
  },
}

/** The territory clock of the engine's id `territory` at `offsetMinutes` (to the second), or null. */
function territoryClockAt(territory: unknown, offsetMinutes: unknown): TerritoryClock | null {
  if (typeof territory !== 'string' || typeof offsetMinutes !== 'number' || !Number.isFinite(offsetMinutes)) return null
  const t = TERRITORY_CLOCKS[territory]
  const sec = Math.round(offsetMinutes * 60)
  const c = t?.clocks.find((x) => x.sec === sec)
  return t && c ? { abbr: c.abbr, name: c.name, legal: t.legal } : null
}

/**
 * The territory's legal clock the birth was read on (owner ruling 3: the engine applied it, `legalApplied`, and the
 * birth itself is on it, not only an iṣṭakāla's sunrise, `legalAtBirth`), at the resolution's own offset; else null.
 * The Resolved panel names it in the Zone row and the LMT gap (`ahead of DMT`), and the time echo after the time, as it
 * names a zone's clock (`IST`).
 */
export function territoryClock(res: Pick<TimeResolution, 'warnings' | 'offsetMinutes'>): TerritoryClock | null {
  const w = res.warnings.find((x) => x.code === 'TIME_TERRITORY_LEGAL_TIME' && x.data?.['legalApplied'] === true)
  if (!w || w.data?.['legalAtBirth'] === false || res.offsetMinutes === null) return null
  const c = territoryClockAt(w.data?.['territory'], w.data?.['offsetMinutes'])
  return c && territoryClockAt(w.data?.['territory'], res.offsetMinutes)?.abbr === c.abbr ? c : null
}

/** A clock change read on a territory's legal clock (`territoryClockChange`). */
export interface TerritoryClockChange {
  /** `Alsace-Moselle`: the place whose clock changed. */
  name: string
  /** `German time`: the legal time both readings are on; null when one of them is not (a junction with local mean time). */
  time: string | null
  /** Each candidate's clock, in `candidates` order (`CEST`, German summer time; `LMT`, local mean time), or null. */
  clocks: ({ abbr: string; name: string } | null)[]
}

/**
 * The territory whose clocks skipped or repeated a wall time still to be chosen, when the engine read it on that
 * territory's legal clock (owner ruling 3: `TIME_TERRITORY_LEGAL_TIME` with `legalApplied`); else null. The clock change
 * is the territory's, not its zone's: at Strasbourg on 1916-04-30 German summer time began while Europe/Paris did not
 * change, and at Belfast in 1916 the readings are Dublin time's, not London's. So the resolution dialog names the
 * territory and its legal time (`In Alsace-Moselle (German time) the clock jumped forward …`) and each reading's clock,
 * by the abbreviation the sheet's Zone row and time echo use for it (`UTC+02:00 CEST`, `UTC+01:00 CET`; its name in
 * full, `German summer time`, on hover), where it would otherwise have credited the change to the zone. A reading at the
 * birthplace's own mean time (the territory's first legal day began on a jump from it) is `LMT`, and the legal time is
 * then not named for both. A lookup by the engine's id and offsets (D24).
 */
export function territoryClockChange(res: Pick<TimeResolution, 'warnings' | 'candidates'>): TerritoryClockChange | null {
  const w = res.warnings.find((x) => x.code === 'TIME_TERRITORY_LEGAL_TIME' && x.data?.['legalApplied'] === true)
  const t = TERRITORY_CLOCKS[String(w?.data?.['territory'])]
  if (!w || !t) return null
  const lmt = w.data?.['birthplaceLmtMinutes']
  const onLmt = (m: number): boolean => typeof lmt === 'number' && Number.isFinite(lmt) && Math.round(lmt * 60) === Math.round(m * 60)
  const legal = res.candidates.map((c) => territoryClockAt(w.data?.['territory'], c.offsetMinutes))
  return {
    name: t.name,
    time: res.candidates.length > 0 && legal.every((c) => c !== null) ? t.time : null,
    clocks: res.candidates.map((c, i) => {
      const l = legal[i]
      return l ? { abbr: l.abbr, name: l.name } : onLmt(c.offsetMinutes) ? { abbr: 'LMT', name: 'local mean time' } : null
    }),
  }
}

/**
 * The `TIME_TERRITORY_LEGAL_TIME` check (astro-core §4.4 LM-10): where the offset is the territory's legal time (owner
 * ruling 3; an info) it names the clock and the territory, `Dublin Mean Time used (Ireland’s legal time)`, `German time
 * used (Alsace-Moselle’s legal time)` (`… used at sunrise` when only an iṣṭakāla's sunrise is on it); a warning offers
 * the territory's time and asks for the birth record; any other info says why another clock was not the one used. An
 * applied legal time with no resolved offset yet (a wall time to choose) names the territory's: `Ireland’s legal time
 * used`.
 */
function territoryCheck(w: ChartWarning): ResolvedCheck {
  if (w.data?.['legalApplied'] === true) {
    const atBirth = w.data['legalAtBirth'] !== false
    const c = territoryClockAt(w.data['territory'], atBirth ? w.data['offsetMinutes'] : w.data['sunriseOffsetMinutes'])
    // Without a resolved offset (a gap or an overlap still to choose), the territory's legal time by name.
    const legal = TERRITORY_CLOCKS[String(w.data['territory'])]?.legal ?? 'territory’s legal time'
    const text = c ? `${c.name} used${atBirth ? '' : ' at sunrise'} (${c.legal})` : `${legal} used`
    return { tone: 'info', text, code: w.code }
  }
  if (w.severity !== 'info') return { tone: 'caution', text: 'territory’s time: check the birth record', code: w.code }
  return { tone: 'info', text: 'territory’s clock history', code: w.code }
}

/** `tzdata 2026a (ICU)`: where the zone rules came from (SCOPE port delta, astro-core §4.7 ZR-1); null without zone rules. */
export function zoneRulesText(z: ZoneRulesProvenance | undefined): string | null {
  if (z === undefined) return null
  return z.version === 'unknown' ? 'tzdata (ICU, version unknown)' : `tzdata ${z.version} (ICU)`
}

/**
 * The UTC instant's calendar day relative to the civil birth date: -1 when the UTC date is the previous day (an
 * eastern zone before its offset's hours), +1 the next day, else 0. `date` is the civil date at the place (for an
 * iṣṭakāla input, the engine's wall-time echo); `utcIso` the engine's UTC instant.
 */
export function utcDayShift(date: CivilDate, utcIso: string): -1 | 0 | 1 {
  const m = /^(-?\d{4,})-(\d{2})-(\d{2})T/.exec(utcIso)
  if (!m) return 0
  const d = dayIndex(Number(m[1]), Number(m[2]), Number(m[3])) - dayIndex(date.year, date.month, date.day)
  return d < 0 ? -1 : d > 0 ? 1 : 0
}

/**
 * `previous day` / `next day` for a UTC day shift; null for the same day. The shift is measured from the civil birth
 * date. Where the sheet's Date field holds another date, `civil` names the reference so the word cannot be read against
 * that field: an iṣṭakāla's Date is the date of its sunrise (Mumbai 04:00 IST on 22 June is counted from the sunrise of
 * 21 June, and its UTC instant, 2025-06-21 22:30, reads `the day before the civil date, Sun 22 Jun`, never a bare
 * "previous day" beside the Date field's 2025-06-21).
 */
export function dayShiftText(shift: -1 | 0 | 1, civil?: string): string | null {
  if (shift === 0) return null
  if (civil !== undefined) return `the day ${shift < 0 ? 'before' : 'after'} the civil date, ${civil}`
  return shift < 0 ? 'previous day' : 'next day'
}

/**
 * Whole seconds of |minutes|, to the nearest second: an offset is a clock setting, not an angle, and the app writes
 * every offset this way (astro-core §4.4 LM-8 `F(m)` and the engine's messages, model/time `formatOffset` in the chart
 * header). Truncation, the angles' rule (astro-core §1.4), would make the LMT row contradict itself: Strasbourg's mean
 * time is +0:30:58.93, and `+00:30:58` with `29m 01s behind CET` adds up to 59:59, not CET's hour.
 */
function wholeSeconds(minutes: number): number {
  return Math.round(Math.abs(minutes) * 60)
}

const p2 = (n: number): string => String(n).padStart(2, '0')

/**
 * `+05:21:07` (`utc`: `UTC+05:21:07`): an offset to the nearest second (`wholeSeconds`), as the Resolved panel writes
 * local mean time; seconds appear only when not zero; the minus is U+2212.
 */
export function offsetLabel(minutes: number, utc = false): string {
  const t = wholeSeconds(minutes)
  const s = t % 60
  const body = `${p2(Math.floor(t / 3600))}:${p2(Math.floor((t % 3600) / 60))}${s ? `:${p2(s)}` : ''}`
  return `${utc ? 'UTC' : ''}${minutes < 0 && t > 0 ? '−' : '+'}${body}`
}

/**
 * How far local mean time is from the zone's clock, to the nearest second as `offsetLabel` writes both offsets, so the
 * row adds up (`+05:21:07`, `8 min 53 s behind IST`: 5:30:00): `8 min 53 s behind IST`, `2 h 56 min 3 s behind CST`,
 * `same as IST`. The distance is written as every other span on the sheet and in the chart's banners (astro-core
 * §1.4.8 `span`, src/shared/astro/sensitivity: each figure bound to its unit by a no-break space, zero parts omitted),
 * never in a grammar of its own (`8m 53s` beside the strip's `2 min 33 s`). Both offsets come from the engine (D35);
 * `clock` names the zone's clock.
 */
export function offsetGapText(lmtMinutes: number, zoneMinutes: number, clock: string): string {
  const t = wholeSeconds(zoneMinutes - lmtMinutes)
  if (t === 0) return `same as ${clock}`
  return `${spanText(t * 1000)} ${lmtMinutes < zoneMinutes ? 'behind' : 'ahead of'} ${clock}`
}

/** One end of the civil date under an unknown birth time (SCOPE C164): the clock's offset there, and the instant. */
export interface DayEnd {
  offsetMinutes: number
  jdUt: number
}

/**
 * The first (`first`) or the last (`last`) instant at which the clock reads a date, from the engine's resolution of that
 * date's 00:00:00 or 23:59:59 as a clock time (`resolveTime`, D35): its one reading; of two readings, the earlier at the
 * start and the later at the end (the engine lists them earlier instant first); across a jump, the first reading after
 * it at the start (the new offset, from the jump's instant) and the last one before it at the end (the old offset, a
 * second before the jump). Null where the engine gave no reading. The instant serves only to name the zone's clock there.
 */
export function dayEnd(res: Pick<TimeResolution, 'status' | 'offsetMinutes' | 'jdUt' | 'candidates' | 'gap'>, end: 'first' | 'last'): DayEnd | null {
  if (res.status === 'ok' && res.offsetMinutes !== null && res.jdUt !== null) return { offsetMinutes: res.offsetMinutes, jdUt: res.jdUt }
  if (res.gap) {
    const ms = Date.parse(res.gap.transitionUtcIso) - (end === 'last' ? 1000 : 0)
    return { offsetMinutes: end === 'first' ? res.gap.offsetAfter : res.gap.offsetBefore, jdUt: msToJd(ms) }
  }
  const c = end === 'first' ? res.candidates[0] : res.candidates[res.candidates.length - 1]
  return c ? { offsetMinutes: c.offsetMinutes, jdUt: c.jdUt } : null
}

/** An unknown birth time's civil date that holds more than one UTC offset (`dayClockChange`). */
export interface DayClockChange {
  /** The offset at the date's first instant and at its last, in time order; null where the engine gave no reading. */
  first: DayEnd | null
  last: DayEnd | null
  /** The engine's sentence on the day (unknown-time UT-9), or null where its message has none. */
  sentence: string | null
}

/** unknown-time UT-9's sentence on a day that is not 24 h long. */
const DAY_LENGTH_SENTENCE = /The civil day \S+ lasted [^.]+ at this place \(clock change\)\./

/**
 * SCOPE C164: the civil date of an unknown birth time holds more than one UTC offset when its first and last instants
 * differ in offset; where the engine gave no reading of an end, when its length is not 24 h (the engine's `TIME_UNKNOWN`
 * `windowSeconds`, which counts no leap second, unknown-time UT-3). Then the Resolved panel's Zone row prints both
 * offsets under the Varies mark, titled with the engine's sentence (`The civil day 2021-11-07 lasted 25 h 0 min at this
 * place (clock change).`), and the LMT row its gap against each, never the working moment's offset alone as known.
 * Null for a date on one offset, and for a record without `TIME_UNKNOWN` (a known time). A jump at midnight leaves a
 * date shorter than 24 h on one offset (São Paulo 2018-11-04 runs 01:00 to 24:00 on UTC−02:00): its ends agree, and it
 * is plain, as any date on one offset.
 */
export function dayClockChange(res: Pick<TimeResolution, 'warnings'>, first: DayEnd | null, last: DayEnd | null): DayClockChange | null {
  const w = res.warnings.find((x) => x.code === 'TIME_UNKNOWN')
  if (!w) return null
  const seconds = w.data?.['windowSeconds']
  const changes = first !== null && last !== null ? first.offsetMinutes !== last.offsetMinutes : typeof seconds === 'number' && seconds !== 86400
  return changes ? { first, last, sentence: DAY_LENGTH_SENTENCE.exec(w.message)?.[0] ?? null } : null
}

/** The Varies mark's title on the Zone row's two clocks (SCOPE C164): the change, then the engine's sentence on the day. */
export function dayClockTitle(change: Pick<DayClockChange, 'sentence'>): string {
  return `The birth time is unknown: the clock’s offset changes over the birth date.${change.sentence ? ` ${change.sentence}` : ''}`
}

/**
 * A date's two clocks (`dayClockChange`) in time order, each named where its zone names it at the end's instant
 * (`names`, the time echo's `zoneAbbr`): the Zone row's `UTC−04:00 EDT` and `UTC−05:00 EST`, and from local mean time's
 * offset `lmt` the LMT row's gap against each, `56 min 1 s behind EDT` and `3 min 59 s ahead of EST` (a clock without a
 * name by its bare offset, as the one-clock row writes it). Null without both ends.
 */
export function dayClockTexts(change: DayClockChange, names: readonly [string | null, string | null], lmt: number | null): { clocks: [string, string]; gaps: [string, string] | null } | null {
  const { first, last } = change
  if (!first || !last) return null
  const clock = (e: DayEnd, name: string | null): string => `${offsetLabel(e.offsetMinutes, true)}${name ? ` ${name}` : ''}`
  const gap = (e: DayEnd, name: string | null, m: number): string => offsetGapText(m, e.offsetMinutes, name ?? offsetLabel(e.offsetMinutes))
  return {
    clocks: [clock(first, names[0]), clock(last, names[1])],
    gaps: lmt === null ? null : [gap(first, names[0], lmt), gap(last, names[1], lmt)],
  }
}

/** The civil date the engine echoed for an input (the iṣṭakāla wall time, else the entered date). */
export function civilDateOf(input: Pick<ChartInput, 'dateTime'>, res: Pick<TimeResolution, 'ishtakala'>): CivilDate {
  const w = res.ishtakala?.wall ?? input.dateTime
  return { year: w.year, month: w.month, day: w.day }
}
