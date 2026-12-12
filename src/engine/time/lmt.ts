/**
 * Pre-standard time (spec astro-core §4.4, LM-1 … LM-5, LM-10): the zone's LMT line, city mean-time lines, the verified
 * legal mean times (decision D10), the territories whose legal time was not their zone's, and the birthplace's own mean
 * time. W1 owner E4b.
 *
 * Zone offsets still come from the runtime's ICU data (§4.2; the pinned tzdb of plan E4a is deferred). What the runtime
 * cannot say (a line's name, the legal status of a city mean time, which names the backzone file keeps apart) comes from
 * the frozen tables of ./zoneTables, which are matched against the runtime offset and never override it (LM-3).
 */
import { BIRTH_SEGMENT_MS } from '@shared/format'
import type { BirthplaceClockSegment, CalcSettings, Place } from '@shared/types'
import { dateLineShift } from '../math'
import { HOUR_MS, MIN_MS } from './civil'
import { gapInfo, ianaZone, resolveOffsets, type OffsetFn, type Zone } from './zone'
import {
  aliasTarget,
  backzoneOf,
  legalMeanTimeOf,
  noLocalTimeUntil,
  rowStartTerritory,
  runtimeZoneOf,
  segmentsOf,
  TERRITORIES,
  type LegalMeanTime,
  type LonLat,
  type MeanTimeSegment,
  type Territory,
} from './zoneTables'

/** 1600-01-01T00:00Z: the instant whose offset is the zone's first (LMT) line (LM-1). */
const T1600 = Date.UTC(1600, 0, 1)

/** `hasLmtLine`'s samples (LM-1, LM-3): Jan 1 and Jul 1 00:00 UTC of every year 1600–2400, in time order. */
const SAMPLES: readonly number[] = (() => {
  const out: number[] = []
  for (let y = 1600; y <= 2400; y++) out.push(Date.UTC(y, 0, 1), Date.UTC(y, 6, 1))
  return out
})()

const LMT_LINE_CACHE = new Map<string, boolean>()
const LMT_LINE_END_CACHE = new Map<string, number>()

/** LM-1: the offset of the zone's first line, `off(z, 1600-01-01T00:00Z)` (minutes east). */
export function lmtLineOffset(zone: Zone): number {
  return zone.offset(T1600)
}

/**
 * astro-core §4.4 LM-1 (Review log 8, unchanged): true iff the zone's offset is not the same at every sample (Jan 1 and
 * Jul 1 00:00 UTC, 1600–2400), i.e. its history starts with a line that later ends. Fixed-offset zones (UTC, Etc/UTC,
 * Etc/GMT±n) have none. Memoised per zone id.
 */
export function hasLmtLine(zone: Zone): boolean {
  const hit = LMT_LINE_CACHE.get(zone.name)
  if (hit !== undefined) return hit
  const o0 = lmtLineOffset(zone)
  const found = SAMPLES.some((t) => zone.offset(t) !== o0)
  LMT_LINE_CACHE.set(zone.name, found)
  return found
}

/**
 * astro-core §4.4 LM-3: the first UTC instant (integer ms) at which the zone's offset differs from its first line's.
 * With `s1` the first sample whose offset differs and `s0` the sample before it, bisection finds the smallest `T` in
 * `(s0, s1]` with a different offset. Null when the zone has no LMT line. Memoised per zone id.
 */
export function lmtLineEnd(zone: Zone): number | null {
  const hit = LMT_LINE_END_CACHE.get(zone.name)
  if (hit !== undefined) return hit
  if (!hasLmtLine(zone)) return null
  const o0 = lmtLineOffset(zone)
  const i = SAMPLES.findIndex((t) => zone.offset(t) !== o0)
  let lo = SAMPLES[i - 1] as number // i ≥ 1: the first sample is 1600-01-01 itself
  let hi = SAMPLES[i] as number
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2)
    if (zone.offset(mid) === o0) lo = mid
    else hi = mid
  }
  LMT_LINE_END_CACHE.set(zone.name, hi)
  return hi
}

/** A birthplace (degrees north, east), for the territories of astro-core §4.4 LM-10. */
export interface Geo {
  lat: number
  lon: number
}

/** LM-10: the territory a birthplace lies in at an instant; `border` = within `bandKm` of its land border, either side. */
export interface TerritoryHit {
  territory: Territory
  position: 'inside' | 'border'
}

/**
 * The line in force at an instant (astro-core §4.4 LM-3):
 * - `lmt`: the zone's LMT era (the first line, a second LMT line, or a backzone name under its main zone's LMT), the
 *   `-00` first line of a `NO_LOCAL_TIME` zone (`abbr` "-00": tzdb gives no local time), or (step 6, fix round 2) a
 *   zone line that an LM-10 territory did not keep before its legal time (`territoryLmt`; `abbr` is that line's name,
 *   "GMT" for Ireland under Europe/London 1847–1880);
 * - `meanTime`: a city mean-time row of table LM-T1 (`abbr` is its name, e.g. "PMT", "MMT", "NST", "Lisbon MT");
 * - `other`: anything else (standard time, DST, war time, or a backzone name under another zone's city mean time).
 * `row` is the `SEGMENTS` row that decided it, or null. `legal` is the row's LM-6 legal mean time at the birthplace:
 * null when it has none, or when the birthplace lies inside an LM-10 territory that excludes it. `territory` is the
 * LM-10 territory at the birthplace (null when none, or when no birthplace was given).
 */
export interface ZoneLine {
  kind: 'lmt' | 'meanTime' | 'other'
  abbr: string | null
  row: MeanTimeSegment | null
  legal: LegalMeanTime | null
  territory: TerritoryHit | null
  /** LM-3 step 6: the LMT era comes from the territory (its birthplaces kept their own mean time), not the zone's line. */
  territoryLmt: boolean
  /**
   * LM-10 "Applied legal time" (owner ruling 3, 2026-12-08): the birthplace is `inside` the territory, from its legal
   * time's start there (`legalFromAt`) to the end of its period (`untilMs`), so the clock there is the territory's legal time
   * `g(u)` (`territoryLegalOffset`), not the zone's line, under either `lmtPolicy`. Never in the LMT era (LM-5).
   */
  territoryLegal: boolean
}

const line = (kind: ZoneLine['kind'], abbr: string | null, territory: TerritoryHit | null, row: MeanTimeSegment | null = null): ZoneLine => ({
  kind,
  abbr,
  row,
  legal: null,
  territory,
  territoryLmt: false,
  territoryLegal: false,
})

/**
 * astro-core §4.4 LM-3 step 6 (fix round 2): inside an LM-10 territory with a pre-legal mean time, before its legal
 * time begins, the zone's line is not the clock there: the birthplace kept its own mean time. Ireland under
 * Europe/London 1847-12-01 … 1880-08-02 (TZ-MAIN Europe/Dublin and TZ-BZ Europe/Belfast: LMT until 1880-08-02). Read
 * only where the runtime gives the line's offset (`S(z, u)`), like the rows of step 3.
 */
function territoryLmtLine(territory: TerritoryHit | null, u: number, offsetSec: number, lon: number): ZoneLine | null {
  const pre = territory?.territory.preLegalLmt ?? null
  if (territory?.position !== 'inside' || pre === null || u >= legalFromAt(territory.territory, lon) || offsetSec !== pre.offsetSec) return null
  return { ...line('lmt', pre.abbr, territory), territoryLmt: true }
}

/** Mean Earth radius (IUGG R1), km, and km per degree of latitude. */
const KM_PER_DEG = (6371.0088 * Math.PI) / 180

/** Even-odd rule: is the point inside the closed ring (lon/lat degrees, small areas)? */
function insideRing(ring: readonly LonLat[], g: Geo): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[j] as LonLat
    const [x2, y2] = ring[i] as LonLat
    if (y1 > g.lat !== y2 > g.lat && g.lon < x1 + ((g.lat - y1) * (x2 - x1)) / (y2 - y1)) inside = !inside
  }
  return inside
}

/** Distance (km) from the point to a polyline, in the equirectangular plane at the point's latitude (LM-10). */
function distanceKm(path: readonly LonLat[], g: Geo): number {
  const kx = Math.cos((g.lat * Math.PI) / 180) * KM_PER_DEG
  let best = Infinity
  for (let i = 0; i + 1 < path.length; i++) {
    const [lon1, lat1] = path[i] as LonLat
    const [lon2, lat2] = path[i + 1] as LonLat
    const ax = (lon1 - g.lon) * kx
    const ay = (lat1 - g.lat) * KM_PER_DEG
    const dx = (lon2 - lon1) * kx
    const dy = (lat2 - lat1) * KM_PER_DEG
    const dd = dx * dx + dy * dy
    const t = dd === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / dd))
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy))
  }
  return best
}

/**
 * astro-core §4.4 LM-10: the territory of zone id `zone` (read as `runtimeZoneOf`) that holds the birthplace at `u`, or
 * null. A point within `bandKm` of the territory's land border is `border` on either side; else `inside` when in the ring.
 */
export function territoryAt(zone: string, u: number, g: Geo): TerritoryHit | null {
  const key = runtimeZoneOf(zone).toLowerCase()
  for (const t of TERRITORIES) {
    if (t.zone.toLowerCase() !== key || u < t.fromMs || u >= t.untilMs) continue
    if (t.border !== null && distanceKm(t.border, g) < t.bandKm) return { territory: t, position: 'border' }
    if (insideRing(t.ring, g)) return { territory: t, position: 'inside' }
  }
  return null
}

/**
 * astro-core §4.4 LM-10 table `From`: the first instant (UTC ms, not always an integer) of the territory's legal time at
 * a birthplace of longitude `lon`: 00:00 of the statutory date at the birthplace's own mean time (LM-4), tzdb's reading
 * of the law for its own cities applied at the birthplace, `legalFromMs` − 4λ min. Alsace-Moselle (LM-9 item 9,
 * 2026-12-08): 1893-04-01, so the first ms of German time is 1893-03-31T23:29:01.073Z at Strasbourg and 23:30:34.599Z at
 * Colmar (23:00Z, 00:00 CET, for both before). Ireland (orchestrator ruling R8, 2026-12-08): 1880-08-02, so Dublin time
 * begins at 00:23:42.0984Z at Belfast (first ms .099), 00:29:14.2416Z at Derry (.242) and 00:38:48.6336Z at Tralee
 * (.634) (00:25:21Z, Dublin's mean midnight, for the island before). `u >= legalFromAt(…)` is the test, at any instant.
 * The same instant starts Europe/Dublin's DMT row at an Irish birthplace (`rowFromAt`, R8 for every Irish birthplace).
 */
export function legalFromAt(t: Territory, lon: number): number {
  return t.legalFromMs - birthplaceMeanTime(ianaZone(t.zone).offset(t.legalFromMs), lon) * MIN_MS
}

/**
 * astro-core §4.4 LM-10: a territory's legal time at `u` (minutes east) at a birthplace of longitude `lon`, or null
 * before its start there (`legalFromAt`) and, unless the territory's clock is read past `Until` (`legalPastUntil`, fix
 * round 6: Ireland's Europe/Dublin, GMT from the end of the period), from its `untilMs`.
 * `german`: CET with German summer time, 60 + max(0, off(Europe/Berlin, u) − 60); `zone`: off(legalZone, u).
 */
export function territoryLegalOffset(t: Territory, u: number, lon: number): number | null {
  if (u < legalFromAt(t, lon) || (u >= t.untilMs && !t.legalPastUntil)) return null
  const off = ianaZone(t.legalZone).offset(u)
  return t.legalRule === 'german' ? 60 + Math.max(0, off - 60) : off
}

/**
 * The readings of a wall time on a clock (astro-core §4.4 LM-10 `G`, §4.7 ZR-2 `S`; fix round 4): `one` offset `x`
 * with `f(wall − x) = x`; `twice`, `first` then `second` (an overlap, first > second); or `none`, a gap: the clock
 * changes from `before` to `after` > `before` at `transitionMs` (the first integer ms of `after`; the change itself may
 * be up to 1 ms earlier, at a fractional instant) and the wall time lies between the two clocks' readings of the change.
 */
export type ClockReadings =
  | { readonly kind: 'one'; readonly offset: number }
  | { readonly kind: 'twice'; readonly first: number; readonly second: number }
  | { readonly kind: 'none'; readonly before: number; readonly after: number; readonly transitionMs: number }

/**
 * The readings of the wall time `wall` (ms of the wall clock read as UTC) on the clock `f` (minutes east at a UTC
 * instant; null where the clock is not defined), or null when it gives none and the wall time is in none of its gaps
 * (outside its domain). Offsets are looked for within ±36 h, as in astro-core §4.2; a gap's change is bisected to 1 ms
 * between hourly samples, as in §4.3, and needs the clock on both sides.
 */
export function clockReadingsAt(f: (u: number) => number | null, wall: number): ClockReadings | null {
  const offsets = new Set<number>()
  for (let k = -36; k <= 36; k++) {
    const x = f(wall + k * HOUR_MS)
    if (x !== null) offsets.add(x)
  }
  const sols = [...offsets].filter((x) => f(wall - x * MIN_MS) === x).sort((a, b) => b - a)
  const [first, second] = sols
  if (first !== undefined && second !== undefined) return { kind: 'twice', first, second }
  if (first !== undefined) return { kind: 'one', offset: first }
  for (let k = -36; k < 36; k++) {
    let lo = wall + k * HOUR_MS
    let hi = lo + HOUR_MS
    const a = f(lo)
    const b = f(hi)
    if (a === null || b === null || a === b) continue
    while (hi - lo > 1) {
      const m = Math.floor((lo + hi) / 2)
      if (f(m) === a) lo = m
      else hi = m
    }
    const before = f(lo)
    const after = f(hi)
    if (before === null || after === null || after <= before) continue
    // The change is at an instant T in (hi − 1, hi]: T is not an integer where a legal time starts at the birthplace's
    // mean midnight (LM-10 `legalFromAt`; Derry 1880-08-02T00:29:14.2416Z, R8), and the gap's first wall time T +
    // before (00:00:00.000 there) is then below hi + before. Only a wall time with no reading gets here, so the open
    // bound hi − 1 + before admits that first wall time and nothing a reading covers (fix of 2026-12-08: `hi + before
    // ≤ wall` dropped it, and with it every offer of the zone's reading at 00:00:00).
    if (hi - 1 + before * MIN_MS < wall && wall < hi + after * MIN_MS) return { kind: 'none', before, after, transitionMs: hi }
  }
  return null
}

/**
 * astro-core §4.4 LM-10 `G` (fix round 4): the readings of the wall time on the territory's legal clock at a birthplace
 * of longitude `lon` (the legal clock starts at the birthplace's mean midnight, `legalFromAt`), or null (outside).
 */
export function territoryReadingsAt(t: Territory, wall: number, lon: number): ClockReadings | null {
  return clockReadingsAt((u) => territoryLegalOffset(t, u, lon), wall)
}

/**
 * astro-core §4.4 LM-10 "The territory of a note" (fix round 6): the territory whose note a record at `u` gets for the
 * wall time `wall`. `territoryAt(zone, u, g)`; when that is none, an entry whose legal clock is read past `Until`
 * (Ireland) when, for a reading x of its `G` (one or twice), `territoryAt(zone, wall − x, g)` returns it: the
 * territory's clocks read the wall time inside its period. Belfast 1916-10-01 02:40 on +0:00 (02:40Z, after the period)
 * takes Ireland from Dublin's first reading, +0:34:39 (02:05:21Z). The record's line keeps `territoryAt` at `u` (LM-3).
 */
export function noteTerritoryAt(zone: string, u: number, wall: number, g: Geo): TerritoryHit | null {
  const own = territoryAt(zone, u, g)
  if (own !== null) return own
  const key = runtimeZoneOf(zone).toLowerCase()
  for (const t of TERRITORIES) {
    if (!t.legalPastUntil || t.zone.toLowerCase() !== key || u < t.untilMs) continue
    // cheap gates first (before, every later birth in the zone read Dublin's clock 73 times): a reading x puts wall − x
    // in the period only when the wall time is less than 36 h after Until (|x| ≤ 18 h), and territoryAt returns the
    // territory only in its ring or its band
    if (wall >= t.untilMs + 36 * HOUR_MS) continue
    if (!insideRing(t.ring, g) && (t.border === null || distanceKm(t.border, g) >= t.bandKm)) continue
    const G = territoryReadingsAt(t, wall, g.lon)
    // a gap of the legal clock is never the reading here: Dublin's next change after the period is 1917-04-08 (TZ-MAIN)
    if (G === null || G.kind === 'none') continue
    for (const x of G.kind === 'one' ? [G.offset] : [G.first, G.second]) {
      const hit = territoryAt(zone, wall - x * MIN_MS, g)
      if (hit?.territory === t) return hit
    }
  }
  return null
}

/**
 * The first instant of a `SEGMENTS` row at the birthplace `geo` (null: no birthplace): the row's tabulated start, except
 * inside the ring of a territory whose `From` starts it there (`rowStartTerritory`; astro-core §4.4 LM-10, R8 for every
 * Irish birthplace: Europe/Dublin's DMT, row #79, from 00:00 of 1880-08-02 at the birthplace's mean time, `legalFromAt`).
 */
export function rowFromAt(r: MeanTimeSegment, geo: Geo | null): number {
  const t = geo === null ? null : rowStartTerritory(r.id)
  return t !== null && geo !== null && insideRing(t.ring, geo) ? legalFromAt(t, geo.lon) : r.fromMs
}

/**
 * The `SEGMENTS` row of zone `c` in force at `u` at the birthplace `geo` (`rowFromAt`), if the runtime gives its offset
 * there (LM-3 steps 1 and 3).
 */
function rowAt(c: string, u: number, offsetSec: number, lmtOnly: boolean, geo: Geo | null): MeanTimeSegment | undefined {
  return segmentsOf(c).find((r) => (!lmtOnly || r.abbr === 'LMT') && rowFromAt(r, geo) <= u && u < r.untilMs && r.offsetSec === offsetSec)
}

/**
 * astro-core §4.4 LM-3 `segmentAt(z, u, geo)`. `zoneOffset` is `off(z, u)`; `geo` is the birthplace, for the LM-10
 * territories, or null for a lookup that concerns no birthplace (then no territory applies). Both are required (fix
 * round 4), so that no caller drops the territories by leaving the birthplace out.
 * Step 1 (a backzone name of §4.7 ZR-T1): its main zone's `-00` line, its `LMT` rows, then Review log 8's offset test,
 * then step 6; its main zone's city mean-time rows describe another city and give nothing. Steps 2–3: the zone's (or
 * its alias or legacy id's target's) rows, each from its start at the birthplace (`rowFromAt`: Europe/Dublin's DMT inside
 * Ireland, R8); a row's legal time is dropped inside a territory that excludes it (LM-10).
 * Step 4: a `NO_LOCAL_TIME` zone's `-00` line. Step 5: the LMT era ends at the zone's first offset change
 * (`lmtLineEnd`). Step 6: inside a territory before its legal time, the birthplace's own mean time (LM-10).
 * A row the runtime disagrees with is ignored.
 */
export function segmentAt(zone: Zone, u: number, zoneOffset: number, geo: Geo | null): ZoneLine {
  const territory = geo === null ? null : territoryAt(zone.name, u, geo)
  const lon = geo?.lon ?? 0 // read only with a territory, which needs a birthplace
  const seg = zoneSegmentAt(zone, u, zoneOffset, territory, lon, geo)
  // owner ruling 3 (LM-10 "Applied legal time"): inside, from the legal time's start to the end of the period
  return territory?.position === 'inside' && u >= legalFromAt(territory.territory, lon) ? { ...seg, territoryLegal: true } : seg
}

/** `segmentAt` for the territory hit `territory` (steps 1–6), before LM-10's applied legal time. */
function zoneSegmentAt(zone: Zone, u: number, zoneOffset: number, territory: TerritoryHit | null, lon: number, geo: Geo | null): ZoneLine {
  const offsetSec = Math.round(zoneOffset * 60)
  const bz = backzoneOf(zone.name)
  if (bz !== null) {
    const bzUntil = noLocalTimeUntil(bz.mainDataZone)
    if (bzUntil !== null && u < bzUntil && zoneOffset === 0) return line('lmt', '-00', territory)
    const r = rowAt(bz.mainDataZone, u, offsetSec, true, geo)
    if (r !== undefined) return line('lmt', 'LMT', territory, r)
    if (hasLmtLine(zone) && zoneOffset === lmtLineOffset(zone)) return line('lmt', 'LMT', territory)
    return territoryLmtLine(territory, u, offsetSec, lon) ?? line('other', null, territory)
  }
  const c = aliasTarget(zone.name)
  // LM-10 (R8 for every Irish birthplace): inside Ireland, Europe/Dublin's DMT row starts at the birthplace's `From`;
  // before it the zone's LMT line (step 5) goes on, after it (east of Dublin's meridian, before 00:25:21Z) the
  // runtime's LMT offset, −0:25:21, is DMT's
  const r = rowAt(c, u, offsetSec, false, geo)
  if (r !== undefined) {
    const legal = legalMeanTimeOf(r)
    const excluded = legal !== null && territory?.position === 'inside' && territory.territory.excludes === legal.id
    return {
      kind: r.abbr === 'LMT' ? 'lmt' : 'meanTime',
      abbr: r.abbr,
      row: r,
      legal: excluded ? null : legal,
      territory,
      territoryLmt: false,
      territoryLegal: false,
    }
  }
  // A -00 line is read only where the runtime gives it (offset 0); after it the zone has no LMT era.
  const until = noLocalTimeUntil(c)
  if (until !== null && u >= until) return line('other', null, territory)
  if (until !== null && zoneOffset === 0) return line('lmt', '-00', territory)
  const end = lmtLineEnd(zone)
  if (end !== null && u < end) return line('lmt', 'LMT', territory)
  return territoryLmtLine(territory, u, offsetSec, lon) ?? line('other', null, territory)
}

/**
 * astro-core §4.4 LM-5: a line is in the LMT era when it is an LMT (or `-00`) line, a zone line an LM-10 territory did
 * not keep before its legal time (Europe/London's GMT in Ireland before 1880-08-02), or a city mean time that is not a
 * legal time at the birthplace (LM-6, LM-10) and has the LMT line's offset (a renamed reference-city mean time, e.g.
 * Moscow MMT, or Paris PMT inside Alsace-Moselle).
 */
export function isLmtEraLine(line: ZoneLine): boolean {
  return !line.territoryLegal && isZoneLmtLine(line)
}

/** LM-5's LMT-era test of the zone's line alone, before LM-10's applied legal time (the zone's own reading, `f₀`). */
function isZoneLmtLine(line: ZoneLine): boolean {
  if (line.kind === 'lmt') return true
  return line.kind === 'meanTime' && line.row !== null && line.row.eqLmtLine && line.legal === null
}

/**
 * astro-core §4.4 LM-5: `isLmtEra(z, u, geo)` at the birthplace `geo` (LM-10), or null for a lookup that concerns no
 * birthplace (no territory). Required (fix round 4).
 */
export function isLmtEra(zone: Zone, utcMs: number, geo: Geo | null): boolean {
  return isLmtEraLine(segmentAt(zone, utcMs, zone.offset(utcMs), geo))
}

/**
 * astro-core §4.4 LM-4: the birthplace's mean time 4λ + 1440·k minutes, where k = dateLineShift(zoneOffset, λ)
 * (Review log 10) keeps it on the zone's calendar date (Manila before 1845 kept the American date: k = −1).
 */
export function birthplaceMeanTime(zoneOffsetMinutes: number, lonDeg: number): number {
  return 4 * lonDeg + 1440 * dateLineShift(zoneOffsetMinutes, lonDeg)
}

type LmtPolicy = CalcSettings['core']['time']['lmtPolicy']

/**
 * The birthplace clock at an instant (astro-core §4.4 LM-5) and which clock it was: `fixed`, a clock of its own, the
 * territory's legal time `g` (LM-10 "Applied legal time") or the birthplace's mean time (LM-4) in the LMT era under
 * `birthplaceLongitude`; else `zone`, the zone's own offset. `offsetMinutes` is the offset (minutes east) either way.
 * `effectiveOffsetFn` reads the offset and `birthplaceClockOf` the kind, so a chart's birth and its other dates are
 * read on one clock model (orchestrator ruling 11, 2026-12-08).
 */
export interface ClockAt {
  readonly kind: 'zone' | 'fixed'
  readonly offsetMinutes: number
}

/**
 * astro-core §4.4 LM-5 `offsetAt(u)` with its kind (`ClockAt`). Inside an LM-10 territory from its legal time's start to
 * the end of its period, under either policy: the territory's legal time (owner ruling 3). Otherwise under
 * `birthplaceLongitude` the birthplace's mean time while `isLmtEra`, else the zone's offset; under `zoneLmt` the zone's
 * offset.
 */
export function birthplaceClockAt(zone: Zone, u: number, geo: Geo, policy: LmtPolicy): ClockAt {
  if (policy !== 'birthplaceLongitude') {
    const t = legalTerritoryAt(zone.name, u, geo)
    const g = t === null ? null : territoryLegalOffset(t, u, geo.lon)
    return g === null ? { kind: 'zone', offsetMinutes: zone.offset(u) } : { kind: 'fixed', offsetMinutes: g }
  }
  const zo = zone.offset(u)
  const seg = segmentAt(zone, u, zo, geo)
  const t = seg.territoryLegal ? (seg.territory?.territory ?? null) : null
  const g = t === null ? null : territoryLegalOffset(t, u, geo.lon) // set: u is in [legalFromAt, untilMs)
  if (g !== null) return { kind: 'fixed', offsetMinutes: g }
  return isLmtEraLine(seg) ? { kind: 'fixed', offsetMinutes: birthplaceMeanTime(zo, geo.lon) } : { kind: 'zone', offsetMinutes: zo }
}

/**
 * astro-core §4.4 LM-5: the offset the wall clock showed at a UTC instant under `time.lmtPolicy` (`birthplaceClockAt`).
 * Inside an LM-10 territory from its legal time's start to the end of its period, under either policy: the territory's
 * legal time (owner ruling 3, 2026-12-08: Dublin Mean Time in Ireland 1880-08-02 … 1916-10-01, German time in
 * Alsace-Moselle from 00:00 of 1893-04-01 at the birthplace's mean time to 1918-11-11T11:00Z). Otherwise:
 * `birthplaceLongitude` (DEFAULT): the birthplace's mean time (LM-4) while `isLmtEra`, else the zone offset, so the
 * gaps and overlaps at the end of an LMT era are those of the birthplace clock. `zoneLmt`: the zone offset.
 * `lat` places the birthplace for LM-10 (Paris PMT is not a legal time inside Alsace-Moselle; Irish places kept their
 * own mean time under Europe/London until 1880-08-02). Required (fix round 4): before, a caller that left it out
 * silently got no territory.
 */
export function effectiveOffsetFn(zone: Zone, lon: number, policy: LmtPolicy, lat: number): OffsetFn {
  const geo = { lat, lon }
  return (u) => birthplaceClockAt(zone, u, geo, policy).offsetMinutes
}

/**
 * LM-10 "Applied legal time" (owner ruling 3): the territory whose legal time is the clock at the birthplace at `u`
 * (`inside`, from `legalFromAt` to `untilMs`), or null.
 */
export function legalTerritoryAt(zone: string, u: number, g: Geo): Territory | null {
  const hit = territoryAt(zone, u, g)
  return hit?.position === 'inside' && u >= legalFromAt(hit.territory, g.lon) ? hit.territory : null
}

/** The legal clock's changes of offset in a territory's period, by territory (`legalClockChanges`). */
const LEGAL_CHANGES = new Map<string, readonly number[]>()

/**
 * The instants (UTC ms, ascending) at which a territory's legal clock `g` changed offset within its period, from a day
 * before the statutory date of its start (`legalFromMs`; every birthplace's start is within 12 h of it) to `untilMs`:
 * a daily scan of `g`, each change bisected to the ms. Memoised per territory. Ireland: 1916-05-21T02:25:21Z (DMT to
 * IST); Alsace-Moselle: the six German summer-time changes of 1916–1918 (zdump -v Europe/Berlin).
 */
function legalClockChanges(t: Territory): readonly number[] {
  const known = LEGAL_CHANGES.get(t.id)
  if (known !== undefined) return known
  const zone = ianaZone(t.legalZone)
  const g = (u: number): number => (t.legalRule === 'german' ? 60 + Math.max(0, zone.offset(u) - 60) : zone.offset(u))
  const out: number[] = []
  const DAY = 24 * HOUR_MS
  for (let a = t.legalFromMs - DAY; a < t.untilMs; a += DAY) {
    let lo = a
    let hi = Math.min(a + DAY, t.untilMs - 1)
    if (hi <= lo || g(lo) === g(hi)) continue
    while (hi - lo > 1) {
      const m = Math.floor((lo + hi) / 2)
      if (g(m) === g(lo)) lo = m
      else hi = m
    }
    out.push(hi)
  }
  LEGAL_CHANGES.set(t.id, out)
  return out
}

/**
 * astro-core §4.4 LM-10 "Display of other dates": a birthplace in a territory, whatever its zone id (orchestrator
 * ruling 11: ruling 8 holds "everywhere in Ireland"). The territory of the zone (`runtimeZoneOf`) whose ring holds the
 * birthplace outside its band (`territoryAt` in its period, `inside`), else the territory that starts a row of the zone
 * at the birthplace (`rowStartTerritory`: Ireland for Europe/Dublin's DMT and its link Eire, R8), or null.
 */
export function territoryOfBirthplace(zone: string, geo: Geo): Territory | null {
  const key = runtimeZoneOf(zone).toLowerCase()
  for (const t of TERRITORIES) {
    if (t.zone.toLowerCase() !== key) continue
    const hit = territoryAt(zone, t.fromMs, geo)
    if (hit?.territory === t && hit.position === 'inside') return t
  }
  for (const r of segmentsOf(aliasTarget(zone))) {
    const t = rowStartTerritory(r.id)
    if (t !== null && insideRing(t.ring, geo)) return t
  }
  return null
}

/**
 * The end of `birthplaceClockOf`'s scan: 2400-01-01T00:00Z, after every civil date the app reads (astro-core §1.3). No
 * clock change is modelled after it, so the last segment holds for every later instant (a daśā date past 2400 reads on
 * it). It is also where the presence test of LM-10 "Which charts" stops (SCOPE ruling 13: the end of the chart's
 * forward range, `shownSpan` in ./birthplaceClock).
 */
export const CLOCK_SCAN_END = Date.UTC(2400, 0, 1)

/**
 * The instants (integer UTC ms, ascending, in (1600, 2400)) at which the birthplace clock (`birthplaceClockAt`) can change kind
 * or fixed offset: the end of the zone's LMT line (`lmtLineEnd`), of its `-00` line, the start at the birthplace
 * (`rowFromAt`) and end of each `SEGMENTS` row of the zone (of its main-data zone for a backzone name, LM-3 step 1),
 * and for each territory of the zone its period, its legal time's start at the birthplace (`legalFromAt`) and its
 * legal clock's changes. A fractional instant gives its first ms. Between two of them the zone's own offset changes
 * only outside the LMT era and outside the territory's legal time (LM-2: every row agrees with the runtime), where
 * the clock is the zone's whatever its offset.
 */
function clockChangeCandidates(zone: Zone, geo: Geo): number[] {
  const at = new Set<number>()
  const add = (x: number | null): void => {
    if (x !== null) at.add(Math.ceil(x))
  }
  add(lmtLineEnd(zone))
  const bz = backzoneOf(zone.name)
  const c = bz === null ? aliasTarget(zone.name) : bz.mainDataZone
  add(noLocalTimeUntil(c))
  for (const r of segmentsOf(c)) {
    add(rowFromAt(r, geo))
    add(r.untilMs)
  }
  const key = runtimeZoneOf(zone.name).toLowerCase()
  for (const t of TERRITORIES) {
    if (t.zone.toLowerCase() !== key) continue
    add(t.fromMs)
    add(t.untilMs)
    add(legalFromAt(t, geo.lon))
    for (const ch of legalClockChanges(t)) add(ch)
  }
  return [...at].filter((x) => x > T1600 && x < CLOCK_SCAN_END).sort((a, b) => a - b)
}

const sameClock = (a: ClockAt, b: ClockAt): boolean => a.kind === b.kind && (a.kind === 'zone' || a.offsetMinutes === b.offsetMinutes)

/**
 * The birthplace clock (`birthplaceClockAt`) over time, as segments in time order, the first from null: `birthplaceClockAt` at 1600-01-01
 * (the zone's LMT line, LM-1) for every earlier instant, then one segment at each change of kind or of fixed offset.
 * Each interval between two of `clockChangeCandidates` is read at its first ms and at its last; when the two differ, a
 * change the tables do not list is bisected to the ms (none is known: a guard, not a rule).
 */
function clockModel(zone: Zone, geo: Geo, policy: LmtPolicy): { from: number | null; at: ClockAt }[] {
  const value = (u: number): ClockAt => birthplaceClockAt(zone, u, geo, policy)
  const out: { from: number | null; at: ClockAt }[] = [{ from: null, at: value(T1600) }]
  let cur = out[0]?.at as ClockAt
  const enter = (from: number, at: ClockAt): void => {
    if (sameClock(at, cur)) return
    out.push({ from, at })
    cur = at
  }
  const pts = [T1600, ...clockChangeCandidates(zone, geo), CLOCK_SCAN_END]
  for (let i = 0; i + 1 < pts.length; i++) {
    let a = pts[i] as number
    const b = pts[i + 1] as number
    if (i > 0) enter(a, value(a))
    while (!sameClock(value(b - 1), cur)) {
      let lo = a
      let hi = b - 1
      while (hi - lo > 1) {
        const m = Math.floor((lo + hi) / 2)
        if (sameClock(value(m), cur)) lo = m
        else hi = m
      }
      enter(hi, value(hi))
      a = hi
    }
  }
  return out
}

/**
 * astro-core §4.4 LM-10 "Display of other dates", "Which charts" (orchestrator rulings 11 and 13, 2026-12-08: one clock
 * model per chart): true when the chart's clock model (`birthplaceClockAt` under `policy`, as `clockModel` lays it out)
 * is a clock of the birthplace's own (`fixed`) at some instant of `[fromMs, toMs]` (UTC ms, both ends included), i.e.
 * when a view that read that span on the IANA zone would show another clock than the chart's own. Buffalo
 * (−78.87837°) under America/New_York: Buffalo mean time until 1883-11-18T17:00:00Z (zdump -v: LMT gmtoff=-17762 until
 * 16:59:59 UT), so true for a span that starts at 05:15:30.809Z that day (00:00 Buffalo mean time) or at 16:59:59Z, and
 * false for one from 17:00:00Z. `withBirthplaceClock` (./birthplaceClock, behind `resolveChartTime`) asks it for the
 * span a chart can show (ruling 13).
 */
export function ownClockWithin(zone: Zone, geo: Geo, policy: LmtPolicy, fromMs: number, toMs: number): boolean {
  const model = clockModel(zone, geo, policy)
  return model.some((s, i) => {
    if (s.at.kind !== 'fixed' || (s.from !== null && s.from > toMs)) return false
    const next = model[i + 1]
    return next === undefined || next.from === null || next.from > fromMs
  })
}


/**
 * astro-core §4.4 LM-10 "Display of other dates" (orchestrator rulings 9 and 11, 2026-12-08): the clock a birthplace
 * `geo` kept at every instant, for a chart entered in zone mode, as the serialisable segments of
 * `TimeResolution.birthplaceClock`: the chart's own clock model `birthplaceClockAt` (the clock `effectiveOffsetFn` reads under
 * `policy`), a `zone` segment (the zone `zone.name` as entered) where it is the zone's offset and a `fixed` segment
 * where it is a clock of the birthplace's own: before a territory's legal time the birthplace's mean time under
 * `birthplaceLongitude` (the zone under `zoneLmt`), never a zone reading the place did not keep; the legal clock in the
 * territory's window; the birthplace's mean time in the LMT era under `birthplaceLongitude`.
 * `birth` is the birth's ms as its record gives it (`Date.parse(utcIso)`, truncated toward zero, astro-core §4.3) and
 * the offset its record used. Where that offset is not the model's at the birth (a pin, §4.7 ZR-4; a reading chosen in
 * a gap, §4.3, such as the legal reading in the gap at a territory's `From`: Derry 1880-08-02 00:02 on −0:25:21 is
 * 00:27:21Z, before `From` at 00:29:14.2416Z), the birth keeps it: a `fixed` segment at that offset covers the second
 * on either side of `ms(b)`, which holds ms(b), the exact instant and the instant of the birth's JD UT1 (UT1 − UTC is
 * under 0.9 s, astro-core §4.1), and the model resumes after it.
 */
export function birthplaceClockOf(zone: Zone, geo: Geo, policy: LmtPolicy, birth: { utcMs: number; offsetMinutes: number }): BirthplaceClockSegment[] {
  let model = clockModel(zone, geo, policy)
  const atBirth = birthplaceClockAt(zone, birth.utcMs, geo, policy)
  if (Math.abs(atBirth.offsetMinutes - birth.offsetMinutes) > 1e-9) {
    const lo = birth.utcMs - BIRTH_SEGMENT_MS
    const hi = birth.utcMs + BIRTH_SEGMENT_MS
    const resume = birthplaceClockAt(zone, hi, geo, policy)
    const before = model.filter((s) => s.from === null || s.from < lo)
    const after = model.filter((s) => s.from !== null && s.from > hi)
    model = [...before, { from: lo, at: { kind: 'fixed', offsetMinutes: birth.offsetMinutes } }, { from: hi, at: resume }, ...after]
  }
  const out: BirthplaceClockSegment[] = []
  let prev: ClockAt | null = null
  for (const s of model) {
    if (prev !== null && sameClock(prev, s.at)) continue
    prev = s.at
    out.push(s.at.kind === 'zone' ? { fromUtcMs: s.from, kind: 'zone', zone: zone.name } : { fromUtcMs: s.from, kind: 'fixed', offsetMinutes: s.at.offsetMinutes })
  }
  return out
}

/**
 * LM-10 "Applied legal time" (owner ruling 3): the zone's own reading `f₀`, the clock of LM-5 before the ruling (the
 * birthplace's mean time in the LMT era under `birthplaceLongitude`, else the zone's offset), which the notes offer
 * as the alternative to the applied legal time; `lmt(u)` says whether `f₀(u)` is the birthplace's mean time.
 */
export function zoneReadingFn(
  zone: Zone,
  lon: number,
  policy: CalcSettings['core']['time']['lmtPolicy'],
  lat: number,
): { f: OffsetFn; lmt: (u: number) => boolean } {
  const geo = { lat, lon }
  const lmt = (u: number): boolean => policy === 'birthplaceLongitude' && isZoneLmtLine(segmentAt(zone, u, zone.offset(u), geo))
  return { f: (u) => (lmt(u) ? birthplaceMeanTime(zone.offset(u), lon) : zone.offset(u)), lmt }
}

/**
 * The offset source and LMT era of the clock at `u` (LM-7 for a single solution; iṣṭakāla IK-8, unknown time UT-4.2):
 * `territoryLegal` (owner ruling 3), else in the LMT era `birthplaceLmt` or `iana-zoneLmt` by `lmtPolicy`, else `iana`.
 */
export function clockSourceAt(
  zone: Zone,
  u: number,
  geo: Geo,
  policy: CalcSettings['core']['time']['lmtPolicy'],
): { source: 'territoryLegal' | 'birthplaceLmt' | 'iana-zoneLmt' | 'iana'; lmtEra: boolean } {
  const seg = segmentAt(zone, u, zone.offset(u), geo)
  if (seg.territoryLegal) return { source: 'territoryLegal', lmtEra: false }
  const lmtEra = isLmtEraLine(seg)
  return { source: lmtEra ? (policy === 'birthplaceLongitude' ? 'birthplaceLmt' : 'iana-zoneLmt') : 'iana', lmtEra }
}

/**
 * Wall-clock UTC offset (minutes east) at 12:00 of a civil date in the place's zone, under `time.lmtPolicy`
 * (astro-core §4.4 LM-5, "civilNoonOffset"). Used for the date-line shift of a day panchanga (astro-core §6.2 Review
 * log 10) and of an iṣṭakāla (§4.1.1 IK-3). The clock `f` of LM-5 reads the noon once, twice or not at all:
 * - once: that reading's offset;
 * - twice: the first reading's (the earlier instant; `resolveOffsets` lists it first), the noon unknown-time UT-4.1
 *   anchors on, so the day panchanga of a repeated date (Pacific/Apia 1892-07-04) shows the sunrise of its first
 *   occurrence;
 * - not at all (the clock jumped over it): the offset in force just after the jump, unknown-time UT-4.2 `afterGap`.
 * Changed 2026-12-07 (E4b fix round 5): it was `f(T − f(T))` with T the noon read as UTC, which gave the second
 * reading on 11 of the 12 repeated dates and, on a date the clock skipped, the offset before or after the jump
 * depending on its direction, while this comment said "the offset in force just after it" for both.
 */
export function civilNoonOffset(
  place: Place,
  date: { year: number; month: number; day: number },
  settings: CalcSettings,
): { minutes: number; birthplaceLmt: boolean } {
  const zone = ianaZone(place.tz)
  const policy = settings.core.time.lmtPolicy
  const f = effectiveOffsetFn(zone, place.lon, policy, place.lat)
  const wall = Date.UTC(date.year, date.month - 1, date.day, 12)
  const first = resolveOffsets(f, wall)[0]
  const gap = first === undefined ? gapInfo(f, wall) : null
  // a noon no reading and no jump covers cannot happen (f is defined everywhere); the fixed-point step is the fallback
  const minutes = first ?? gap?.offsetAfter ?? f(wall - f(wall) * MIN_MS)
  const utc = gap !== null ? Date.parse(gap.transitionUtcIso) : wall - minutes * MIN_MS
  return { minutes, birthplaceLmt: policy === 'birthplaceLongitude' && isLmtEra(zone, utc, place) }
}
