/**
 * Shared helpers of the E12 tests (astro-core §1.4.12). The classification `c(k)` of each fact is evaluated here
 * directly from the ephemeris and the chart's own classification functions (`lagnaAndMc` + `vargaSign`,
 * `siderealPosition` + `signIndex` / `nakshatraOf`, `vedicDayAt` with the clock's date-line shift at each sunrise),
 * never through src/engine/sensitivity.ts, so every
 * edge the module reports is checked against the predicate itself (INV-059, CAN-066).
 */
import { resolve } from 'node:path'
import type { CalcSettings, ChartResult, GeoPosition, SensitivityFact, SensitivityResult } from '@shared/types'
import { computeChartForInstant, initEphemeris, isEphemerisInitialised, type InstantCase } from '@engine/index'
import { lagnaAndMc, siderealPosition, sweDeltaTSeconds } from '@engine/ephemeris'
import { dateLineShift, mod, nakshatraOf, signIndex } from '@engine/math'
import { effectiveOffsetFn, ianaZone } from '@engine/time'
import { utcMsOfJdUt } from '@engine/time/civil'
import { mergeCalcSettings } from '@engine/settings'
import { vargaSign } from '@engine/vargas'
import { vedicDayAt } from '@engine/vedicDay'

export function initEphe(): void {
  if (!isEphemerisInitialised()) initEphemeris(resolve('resources/ephe'))
}

/** astro-core §1.4.3: `jd(k) = jdUt + k / 86400000`, exactly this expression. */
export const jdAt = (jdUt: number, k: number): number => jdUt + k / 86_400_000

/** The chart's place as the engine builds it (astro-core §6.2 Review log 10 date-line shift). */
export function geoOf(chart: ChartResult): GeoPosition {
  const off = chart.time.offsetMinutes
  const { lat, lon, elevation } = chart.input.place
  return { lat, lon, elevation: elevation ?? 0, dateLineShift: off === null ? 0 : dateLineShift(off, lon) }
}

/** The Lagna and Moon longitudes of one chart on its grid, shared by every fact's `c` (one chart, one settings). */
const LONGITUDES = new WeakMap<ChartResult, { lagna: Map<number, number>; moon: Map<number, number> }>()

/** `c(k)` of one fact, memoised by k. */
export type DirectC = (k: number) => number | null

/** `c(k)` of `fact` evaluated directly (astro-core §1.4.1 table), with the settings the chart was computed with. */
export function directC(chart: ChartResult, settings: CalcSettings, fact: Pick<SensitivityFact, 'fact' | 'varga'>): DirectC {
  const jdUt = chart.time.jdUt
  const geo = geoOf(chart)
  let lons = LONGITUDES.get(chart)
  if (lons === undefined) {
    lons = { lagna: new Map(), moon: new Map() }
    LONGITUDES.set(chart, lons)
  }
  const { lagna: lagnaMemo, moon: moonMemo } = lons
  const memoised = (memo: Map<number, number>, k: number, at: (jd: number) => number): number => {
    let v = memo.get(k)
    if (v === undefined) {
      v = at(jdAt(jdUt, k))
      memo.set(k, v)
    }
    return v
  }
  const lagna = (k: number): number => memoised(lagnaMemo, k, (jd) => lagnaAndMc(jd, geo, settings).lagna)
  const moon = (k: number): number => memoised(moonMemo, k, (jd) => siderealPosition(jd, 'Mo', settings, geo).lon)
  let f: (k: number) => number | null
  switch (fact.fact) {
    case 'lagna': {
      const v = fact.varga
      if (v === null) throw new Error('a lagna fact without a varga')
      f = (k) => vargaSign(lagna(k), v, settings)
      break
    }
    case 'moonSign':
      f = (k) => signIndex(moon(k))
      break
    case 'moonNakshatra':
      f = (k) => nakshatraOf(moon(k)).index
      break
    case 'moonPada':
      f = (k) => nakshatraOf(moon(k)).padaIndex
      break
    case 'vara': {
      // astro-core §1.4.5 "Vāra": each day's weekday with k of the clock at its sunrise (zone, iṣṭakāla: the birthplace
      // clock F; fixedOffset, lmt: the birth's k), the birth's own day the chart's vāra (unknown-time UT-10.7)
      const kBirth = geo.dateLineShift ?? 0
      const { timeMode, place } = chart.input
      const F = timeMode === 'zone' || timeMode === 'ishtakala' ? effectiveOffsetFn(ianaZone(place.tz), place.lon, settings.core.time.lmtPolicy, place.lat) : null
      const shiftAt = (sunrise: number): number => (F === null ? kBirth : dateLineShift(F(utcMsOfJdUt(sunrise, settings.core.time.jdConversion)), place.lon))
      const birthSunrise = vedicDayAt(jdUt, geo, settings).sunrise
      f = (k) => {
        const day = vedicDayAt(jdAt(jdUt, k), geo, settings)
        if (day.sunrise === null || day.vara === null) return null
        if (day.sunrise === birthSunrise) return chart.panchanga.vara?.index ?? null
        return mod(day.vara.index + shiftAt(day.sunrise) - kBirth, 7)
      }
      break
    }
  }
  const memo = new Map<number, number | null>()
  return (k) => {
    if (!memo.has(k)) memo.set(k, f(k))
    return memo.get(k) as number | null
  }
}

/** A dotted-key settings patch (as in the fixtures) over the defaults. */
export function settingsOf(patch: Record<string, unknown>): CalcSettings {
  const nested: Record<string, unknown> = {}
  for (const [path, value] of Object.entries(patch)) {
    const keys = path.split('.')
    let node = nested
    for (const k of keys.slice(0, -1)) node = (node[k] ??= {}) as Record<string, unknown>
    node[keys.at(-1) as string] = value
  }
  return mergeCalcSettings(nested)
}

/** A chart at an exact JD (the dump runner's entry: timeMode fixedOffset, default opts, so `sensitivity` is on). */
export function chartAtInstant(c: InstantCase, settings: CalcSettings): ChartResult {
  return computeChartForInstant(c, settings, sweDeltaTSeconds)
}

/** mulberry32: a small deterministic PRNG, so the "random" charts are the same on every run. */
export function prng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** `n` random births, 1950–2050, |lat| ≤ maxLat, any longitude, the whole-hour zone nearest the longitude. */
export function randomCases(n: number, seed: number, maxLat = 60): InstantCase[] {
  const r = prng(seed)
  const out: InstantCase[] = []
  for (let i = 0; i < n; i++) {
    const lon = -180 + 360 * r()
    out.push({
      id: `rnd-${seed}-${i}`,
      jd_ut: 2433282.5 + 36525 * r(),
      lat: -maxLat + 2 * maxLat * r(),
      lon,
      alt: Math.round(2000 * r()),
      tz_offset_hours: Math.round(lon / 15),
    })
  }
  return out
}

export function sensitivityOf(chart: ChartResult): SensitivityResult {
  const s = chart.sensitivity
  if (s === undefined || s === null) throw new Error(`${chart.input.name}: no sensitivity result`)
  return s
}

export function factOf(s: SensitivityResult, fact: SensitivityFact['fact'], varga: SensitivityFact['varga'] = null): SensitivityFact {
  const f = s.facts.find((x) => x.fact === fact && x.varga === varga)
  if (f === undefined) throw new Error(`no ${fact} ${varga ?? ''} fact`)
  return f
}

const HORIZON: Record<SensitivityFact['fact'], number | null> = {
  lagna: 21_600_000,
  moonSign: 129_600_000,
  moonNakshatra: 129_600_000,
  moonPada: 129_600_000,
  vara: null,
}

/**
 * Every astro-core §1.4.3 / §1.4.12 property of one fact that can be decided from `c` itself; returns the failures
 * (empty = conforming).
 * - INV-059: `c(nextMs − 1) = v0 ≠ c(nextMs)`, `c(prevMs − 1) ≠ v0 = c(prevMs)`, and `c(at − 1) = from ≠ to = c(at)`
 *   for every listed change; the edges inside the horizon.
 * - A null edge: c at the horizon (and halfway) still shows v0 (the classification cannot leave and re-enter its value
 *   within the horizon for a monotone fact).
 * - `changes`: ascending inside `(−U, +U]`, chained (`to` of one is `from` of the next), starting from `c(−U)` and
 *   ending at `c(+U)`, containing the in-window edges; at most 16 rows, null only with more than 16 changes.
 * - Status from W by the §1.4.3 rule.
 */
export function factFailures(f: SensitivityFact, c: DirectC, uMs: number): string[] {
  const bad: string[] = []
  const say = (m: string): void => {
    bad.push(`${f.fact}${f.varga === null ? '' : ` ${f.varga}`}: ${m}`)
  }
  const v0 = f.value
  if (c(0) !== v0) say(`value ${v0} but c(0) = ${String(c(0))}`)
  const h = HORIZON[f.fact]
  if (f.horizonMs !== h) say(`horizonMs ${String(f.horizonMs)}, expected ${String(h)}`)
  if (f.varga === null && f.fact === 'lagna') say('lagna without a varga')
  if (f.varga !== null && f.fact !== 'lagna') say('a varga on a non-lagna fact')

  if (f.nextMs !== null) {
    if (!Number.isInteger(f.nextMs) || f.nextMs < 1) say(`nextMs ${f.nextMs} is not an integer ≥ 1`)
    if (h !== null && f.nextMs > h) say(`nextMs ${f.nextMs} beyond the horizon`)
    if (c(f.nextMs - 1) !== v0) say(`c(nextMs − 1) = ${String(c(f.nextMs - 1))} ≠ v0 ${v0}`)
    if (c(f.nextMs) === v0) say(`c(nextMs) = v0 ${v0}`)
  } else {
    if (h === null) say('a null vara nextMs at a non-polar place')
    else if (c(h) !== v0 || c(Math.floor(h / 2)) !== v0) say('nextMs null but c changes before the horizon')
  }
  if (f.prevMs !== null) {
    if (!Number.isInteger(f.prevMs) || f.prevMs > 0) say(`prevMs ${f.prevMs} is not an integer ≤ 0`)
    if (h !== null && f.prevMs - 1 < -h) say(`prevMs ${f.prevMs} beyond the horizon`)
    if (c(f.prevMs - 1) === v0) say(`c(prevMs − 1) = v0 ${v0}`)
    if (c(f.prevMs) !== v0) say(`c(prevMs) = ${String(c(f.prevMs))} ≠ v0 ${v0}`)
  } else {
    if (h === null) say('a null vara prevMs at a non-polar place')
    else if (c(-h) !== v0 || c(-Math.floor(h / 2)) !== v0) say('prevMs null but c changes after the horizon')
  }

  const ch = f.changes
  const nextIn = f.nextMs !== null && f.nextMs <= uMs
  const prevIn = f.prevMs !== null && f.prevMs > -uMs
  if (ch === null) {
    // More than 16 changes: find 17 with a direct scan in 5 s steps from −U (a scan can only undercount).
    let n = 0
    for (let k = -uMs + 5000; k <= uMs && n <= 16; k += 5000) if (c(k) !== c(k - 5000)) n++
    if (n <= 16) say(`changes null but a 5 s scan finds only ${n} changes in the window`)
    if (f.status === 'stable') say('stable with changes null')
  } else {
    if (ch.length > 16) say(`${ch.length} changes listed`)
    let prior: number | null = c(-uMs)
    let last = -uMs
    for (const x of ch) {
      if (!Number.isInteger(x.atMs) || x.atMs <= last || x.atMs > uMs) say(`change at ${x.atMs} out of order or outside (−U, U]`)
      if (x.from !== prior) say(`change at ${x.atMs}: from ${String(x.from)}, expected ${String(prior)}`)
      if (x.from === x.to) say(`change at ${x.atMs}: from = to`)
      if (c(x.atMs - 1) !== x.from) say(`change at ${x.atMs}: c(at − 1) = ${String(c(x.atMs - 1))} ≠ from ${String(x.from)}`)
      if (c(x.atMs) !== x.to) say(`change at ${x.atMs}: c(at) = ${String(c(x.atMs))} ≠ to ${String(x.to)}`)
      prior = x.to
      last = x.atMs
    }
    if (prior !== c(uMs)) say(`the changes end at ${String(prior)}, c(U) = ${String(c(uMs))}`)
    if (nextIn && !ch.some((x) => x.atMs === f.nextMs)) say('nextMs is in the window but not in changes')
    if (prevIn && !ch.some((x) => x.atMs === f.prevMs)) say('prevMs is in the window but not in changes')
    if (!nextIn && !prevIn && ch.length > 0) say('changes listed but neither edge is in the window')
    if (ch.length === 0 && c(-uMs) !== v0) say(`no changes but c(−U) = ${String(c(-uMs))} ≠ v0 ${v0}`)
    if (ch.length === 0 && f.status !== 'stable') say(`no changes but status ${f.status}`)
  }
  const wEmpty = ch !== null && ch.length === 0
  const expected = wEmpty
    ? 'stable'
    : f.prevMs !== null && f.nextMs !== null && f.nextMs - f.prevMs < 2 * uMs
      ? 'belowResolution'
      : 'unstable'
  if (f.status !== expected) say(`status ${f.status}, the §1.4.3 rule gives ${expected}`)
  return bad
}
