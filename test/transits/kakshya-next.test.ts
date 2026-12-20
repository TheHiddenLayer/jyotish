/**
 * AV1 `nextKakshyaBindu` (docs/spec/redesign/IR-AV.md §2, §10.1, §11): the external vectors of
 * test/fixtures/external/IR-AV.json (PAC-NL26 crossings with PVR Chart 6's prastāra, the bench request worked with
 * pyswisseph; none produced by this repository's code), the refusals and the cancellation of §2.1, the request's
 * observer of §2.2, the clipped search of §2.3, the properties of §2.6 on 50 random (chart, body, instant) triples,
 * geocentric and topocentric, the topocentric no-skip property at the stations where the parallax wobble can cross a
 * boundary (§2.4.1, §2.6 item 5; Mars and Saturn under a USER ayanāṃśa that moves a boundary into the wobble), and the
 * answer through the IPC handlers.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { AvContributor, CalcSettings, ChartInput, GeoPosition, NextKakshyaBindu, Place, SevenPlanetId } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { IPC, type Result } from '@shared/api'
import { KAKSHYA_ORDER, kakshyaOf } from '@shared/astro/kakshya'
import { AV_CONTRIBUTORS, prastara, type AvSigns } from '@engine/ashtakavarga'
import { computeChart } from '@engine/chart'
import { ephemerisRange, siderealPosition, withUserDeltaT } from '@engine/ephemeris'
import { KAKSHYA_GRID_DAYS, NEXT_BINDU_HORIZON_DAYS, nextKakshyaBindu, nextKakshyaBinduFor, PARALLAX_RATE_BOUND, WOBBLE_SUBGRID_DAYS } from '@engine/kakshyaNext'
import { placeGeo } from '@engine/math'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { SLOW_BRACKET_SPEED, TransitError, transitLedger, type CancelSignal } from '@engine/transits'
import { createHandlers, invokeHandler, type HandlerDeps } from '../../src/main/handlers'
import { PlaceIndex } from '../../src/main/places'
import { ChartStore, SettingsStore } from '../../src/main/storage'
import { removeTempDirs, tempDir } from '../integration/engine-host-harness'
import { mulberry32 } from '../unknown-time/helpers'
import { initEphe, iso, jdOfUtc, settingsOf, utOfTt } from './helpers'

beforeAll(initEphe)

interface Vector {
  id: string
  [k: string]: unknown
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-AV.json'), 'utf8')) as { vectors: Vector[] }
const tested = new Set<string>()
function vec(id: string): Vector {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`IR-AV.json has no vector ${id}`)
  tested.add(id)
  return v
}
const rec = (x: unknown): Record<string, unknown> => x as Record<string, unknown>
const num = (x: unknown, what: string): number => {
  if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error(`${what}: not a number`)
  return x
}

const S = DEFAULT_CALC_SETTINGS
const TOPO = settingsOf({ 'core.positions.topocentric': true })
const seconds = (a: number, b: number): number => Math.abs(a - b) * 86400

/** PVR Chart 6's prastāra (strength §A3 from the published signs; AV1-C6-COLUMNS checks it against the printed columns). */
function chart6(): Record<SevenPlanetId, Record<AvContributor, number[]>> {
  const signs = rec(rec(vec('AV1-C6-COLUMNS')['request'])['contributorSigns']) as AvSigns
  return Object.fromEntries(SEVEN_PLANET_IDS.map((T) => [T, prastara(T, signs)])) as Record<SevenPlanetId, Record<AvContributor, number[]>>
}
/** A prastāra column in kakṣyā order Sa Ju Ma Su Ve Me Mo As. */
const column = (rows: Record<AvContributor, readonly number[]>, sign: number): number[] => KAKSHYA_ORDER.map((c) => rows[c][sign] as number)
const binduOf = (rows: Record<AvContributor, readonly number[]>, sign: number, slot: number): number => rows[KAKSHYA_ORDER[slot] as AvContributor][sign] as number

/** The class kc = 8·sign + index of transits §6.1, at an instant, with the given settings and observer. */
function classAtGeo(body: SevenPlanetId, t: number, settings: CalcSettings, geo: GeoPosition | null): number {
  const k = kakshyaOf(siderealPosition(t, body, settings, geo).lon)
  return 8 * k.sign + k.index
}
const classAt = (body: SevenPlanetId, t: number, settings: CalcSettings, place: ChartInput['place'] | null): number =>
  classAtGeo(body, t, settings, place === null ? null : placeGeo(place))

/** A prastāra row with a single bindu, in the slot of class c (its lord's row, its sign). */
function oneHot(c: number): Record<AvContributor, number[]> {
  const rows = Object.fromEntries(AV_CONTRIBUTORS.map((k) => [k, new Array<number>(12).fill(0)])) as Record<AvContributor, number[]>
  ;(rows[KAKSHYA_ORDER[c % 8] as AvContributor] as number[])[Math.floor(c / 8)] = 1
  return rows
}

// ---------------------------------------------------------------------------------------------------
// §10.1 vectors
// ---------------------------------------------------------------------------------------------------

describe('AV1 vectors (IR-AV §10.1)', () => {
  it('AV1-C6-COLUMNS: the prastāra columns the vectors read; Sun and Mercury as printed by PVR', () => {
    const p = chart6()
    const v = vec('AV1-C6-COLUMNS')
    // §10.1: a vector with derived parts is labelled 'derived', its printed parts marked [P] (here `expected.published`)
    expect(v['provenance']).toBe('derived')
    const e = rec(v['expected'])
    for (const kind of ['published', 'derived']) {
      for (const [T, cols] of Object.entries(rec(e[kind]))) {
        for (const [sign, col] of Object.entries(rec(cols))) expect(column(p[T as SevenPlanetId], Number(sign)), `${kind} ${T} ${sign}`).toEqual(col)
      }
    }
  })

  const PAC = ['AV1-ME-LOOP', 'AV1-ME-RETRO', 'AV1-SU-SANKRANTI', 'AV1-SU-SKIP', 'AV1-SA-STATION', 'AV1-MO-SKIP', 'AV1-VE-SIGN-RETRO', 'AV1-VE-RETRO-SKIP']
  it.each(PAC)('%s: the entry, its slot, lord and motion; the instant within the stated tolerance of PAC-NL26', (id) => {
    const v = vec(id)
    const q = rec(v['request'])
    const body = q['body'] as SevenPlanetId
    const rows = chart6()[body]
    const t0 = jdOfUtc(q['t0Utc'] as string)
    const settings = settingsOf(rec(q['settings']))
    // the body's slot at t₀ is the vector's, and the bindu there is the stated one
    const init = rec(v['initial'])
    const c0 = classAt(body, t0, settings, null)
    expect([Math.floor(c0 / 8), c0 % 8], 'initial slot').toEqual([init['sign'], init['slot']])
    expect(KAKSHYA_ORDER[c0 % 8]).toBe(init['lord'])
    expect(binduOf(rows, Math.floor(c0 / 8), c0 % 8), 'initial bindu').toBe(init['bindu'])

    const r = nextKakshyaBinduFor(body, rows, t0, settings, null)
    const e = rec(v['expected'])
    expect(r.body).toBe(body)
    expect(r.jdUt).toBe(t0)
    expect(r.searchEnd).toBe(t0 + NEXT_BINDU_HORIZON_DAYS[body])
    if (r.next === null) throw new Error(`${id}: no entry`)
    expect({ sign: r.next.sign, slot: r.next.slot, lord: r.next.lord, motion: r.next.motion }).toEqual({ sign: e['sign'], slot: e['slot'], lord: e['lord'], motion: e['motion'] })
    const want = utOfTt(num(e['jdTt'], `${id} jdTt`))
    const tol = num(rec(v['tolerance'])['seconds'], `${id} tolerance`)
    expect(seconds(r.next.jdUt, want), `${id}: ${iso(r.next.jdUt)} against ${e['tt'] as string} TT`).toBeLessThanOrEqual(tol)
    expect(binduOf(rows, r.next.sign, r.next.slot)).toBe(1)
  })

  it('AV1-BENCH-SA: the bench request through nextKakshyaBindu (Chennai 1980-03-15 06:45 IST, Saturn)', () => {
    const v = vec('AV1-BENCH-SA')
    const q = rec(v['request'])
    const input = q['chart'] as ChartInput
    const chart = computeChart(input, S, { sensitivity: false })
    const d = rec(v['derived'])
    expect(seconds(chart.time.jdUt, num(d['jdUt'], 'jdUt'))).toBeLessThan(0.5)
    const signs = rec(d['signs'])
    for (const C of AV_CONTRIBUTORS) expect(C === 'As' ? chart.lagna.sign : chart.bodies[C].sign, C).toBe(signs[C])
    expect(chart.bodies.Sa.lon).toBeCloseTo(num(d['saturnLon'], 'saturnLon'), 4)
    expect(chart.bodies.Sa.speedLon).toBeCloseTo(num(d['saturnSpeed'], 'saturnSpeed'), 3)
    expect(column(chart.ashtakavarga.prastara.Sa, 4)).toEqual(d['leColumn'])
    const init = rec(v['initial'])
    const c0 = classAt('Sa', chart.time.jdUt, S, null)
    expect([Math.floor(c0 / 8), c0 % 8]).toEqual([init['sign'], init['slot']])

    const r = nextKakshyaBindu({ input, settings: S, body: 'Sa', jdUt: chart.time.jdUt })
    const e = rec(v['expected'])
    expect(r.searchEnd).toBe(chart.time.jdUt + num(e['searchEndDays'], 'searchEndDays'))
    if (r.next === null) throw new Error('no entry')
    expect({ sign: r.next.sign, slot: r.next.slot, lord: r.next.lord, motion: r.next.motion }).toEqual({ sign: e['sign'], slot: e['slot'], lord: e['lord'], motion: e['motion'] })
    expect(seconds(r.next.jdUt, num(e['jdUt'], 'expected jdUt')), iso(r.next.jdUt)).toBeLessThanOrEqual(num(rec(v['tolerance'])['seconds'], 'tolerance'))
    expect(r).toEqual(nextKakshyaBinduFor('Sa', chart.ashtakavarga.prastara.Sa, chart.time.jdUt, chart.settings, null))
  })

  it('AV1-CLIP: at jdUtMax nothing is searched (no ephemeris call) and next is null; at jdUtMax − 1 the search ends at jdUtMax', () => {
    vec('AV1-CLIP')
    const { jdUtMax } = ephemerisRange()
    const p = chart6()
    // topocentric settings without an observer make any ephemeris call throw: none is made
    for (const B of SEVEN_PLANET_IDS) expect(nextKakshyaBinduFor(B, p[B], jdUtMax, TOPO, null), B).toEqual({ body: B, jdUt: jdUtMax, searchEnd: jdUtMax, next: null })
    expect(() => nextKakshyaBinduFor('Sa', p.Sa, jdUtMax - 1, TOPO, null)).toThrow(/topocentric positions need a geographic position/)
    const r = nextKakshyaBinduFor('Sa', p.Sa, jdUtMax - 1, S, null)
    expect(r.searchEnd).toBe(jdUtMax)
    expect(r.searchEnd).toBeLessThan(r.jdUt + NEXT_BINDU_HORIZON_DAYS.Sa) // clipped (§2.6 item 2)
    if (r.next !== null) expect(r.next.jdUt > r.jdUt && r.next.jdUt < jdUtMax).toBe(true)
    // Saturn moves about 0.13° a day: its next entry from 3.75° back is beyond the end, so the clipped search is null
    const lon = siderealPosition(jdUtMax - 1, 'Sa', S, null).lon
    if (lon % 3.75 > 0.2 && lon % 3.75 < 3.55) expect(r.next).toBeNull()
  })

  it('AV1-VE-TOPO-GRAZE: a slot entered only inside the parallax wobble at a station is the next entry (topocentric)', () => {
    const v = vec('AV1-VE-TOPO-GRAZE')
    const q = rec(v['request'])
    const o = rec(q['observer'])
    const geo: GeoPosition = { lat: num(o['lat'], 'lat'), lon: num(o['lon'], 'lon'), elevation: num(o['elevation'], 'elevation') }
    const settings = settingsOf(rec(q['settings']))
    expect(settings.core.positions.topocentric).toBe(true)
    const t0 = num(q['t0JdUt'], 't0JdUt')
    const station = num(rec(v['station'])['jdUt'], 'station')
    const e = rec(v['expected'])
    const want = num(e['jdUt'], 'expected jdUt')
    const tol = num(rec(v['tolerance'])['seconds'], 'tolerance')
    const rows = oneHot(8 * num(e['sign'], 'sign') + num(e['slot'], 'slot'))
    const init = rec(v['initial'])
    const c0 = classAtGeo('Ve', t0, settings, geo)
    expect([Math.floor(c0 / 8), c0 % 8, KAKSHYA_ORDER[c0 % 8]]).toEqual([init['sign'], init['slot'], init['lord']])
    // the geocentric station is one the wobble grazes: the topocentric class at the station is the initial one
    expect(classAtGeo('Ve', station, settings, geo)).toBe(c0)
    // the answer, from t₀ and from two later instants before the entry (before fix round 1: 76 d late from t₀)
    for (const start of [t0, station - 6.7, station - 1.7]) {
      const r = nextKakshyaBinduFor('Ve', rows, start, settings, geo)
      if (r.next === null) throw new Error('no entry')
      expect({ sign: r.next.sign, slot: r.next.slot, lord: r.next.lord, motion: r.next.motion }, iso(start)).toEqual({ sign: e['sign'], slot: e['slot'], lord: e['lord'], motion: e['motion'] })
      expect(seconds(r.next.jdUt, want), `from ${iso(start)}: ${iso(r.next.jdUt)} against ${e['utc'] as string}`).toBeLessThanOrEqual(tol)
    }
    // geocentric, the same request lists the single geocentric entry (informational in the fixture)
    const g = nextKakshyaBinduFor('Ve', rows, t0, S, null).next
    expect(seconds(g?.jdUt ?? 0, num(rec(v['geocentric'])['jdUt'], 'geocentric jdUt'))).toBeLessThanOrEqual(tol)
  })

  it('AV1-VE-TOPO-GRAZE, the second entry: motion is the side the slot was entered from, not the vakra state (§2.2)', () => {
    const v = vec('AV1-VE-TOPO-GRAZE')
    const q = rec(v['request'])
    const o = rec(q['observer'])
    const geo: GeoPosition = { lat: num(o['lat'], 'lat'), lon: num(o['lon'], 'lon'), elevation: num(o['elevation'], 'elevation') }
    const settings = settingsOf(rec(q['settings']))
    const second = rec(v['secondEntry'])
    const tol = num(rec(v['tolerance'])['seconds'], 'tolerance')
    const from = num(second['from'], 'from')
    const to = num(second['to'], 'to')
    // from the geocentric station instant, where topocentric Venus is still short of Pi slot 7
    const t0 = num(second['t0JdUt'], 't0JdUt')
    expect(t0).toBe(num(rec(v['station'])['jdUt'], 'station'))
    expect(classAtGeo('Ve', t0, settings, geo)).toBe(from)
    const r = nextKakshyaBinduFor('Ve', oneHot(to), t0, settings, geo)
    if (r.next === null) throw new Error('no entry')
    expect(to).toBe(from + 1)
    expect({ sign: r.next.sign, slot: r.next.slot, lord: r.next.lord, motion: r.next.motion }).toEqual({ sign: Math.floor(to / 8), slot: to % 8, lord: KAKSHYA_ORDER[to % 8], motion: second['motion'] })
    expect(seconds(r.next.jdUt, num(second['jdUt'], 'second jdUt')), `${iso(r.next.jdUt)} against ${second['utc'] as string}`).toBeLessThanOrEqual(tol)
    // the slot was entered from below, 'direct', while Venus is geocentrically retrograde (retro_B, transits §2)
    expect(second['geocentricMotion']).toBe('retrograde')
    expect(siderealPosition(r.next.jdUt, 'Ve', S, null).speedLon).toBeLessThan(0)
  })
})

// ---------------------------------------------------------------------------------------------------
// §2.1 refusals, cancellation; §2.3, §2.4 constants
// ---------------------------------------------------------------------------------------------------

const CHENNAI: ChartInput = {
  name: 'Chennai bench',
  dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 },
  place: { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}
const T0 = 2444313.552089

function refusal(f: () => unknown): { code: string; message: string } {
  try {
    f()
  } catch (e) {
    if (!(e instanceof TransitError)) throw e
    return { code: e.code, message: e.message }
  }
  throw new Error('no refusal')
}

describe('AV1 refusals and cancellation (IR-AV §2.1)', () => {
  it('Rāhu and Ketu, an unknown birth time, a non-finite instant and one outside the ephemeris: the codes and messages of §7, in that order', () => {
    const req = { input: CHENNAI, settings: S, body: 'Sa' as const, jdUt: T0 }
    const { jdUtMin, jdUtMax } = ephemerisRange()
    for (const b of ['Ra', 'Ke'] as const) {
      expect(refusal(() => nextKakshyaBindu({ ...req, body: b }))).toEqual({ code: 'INVALID_INPUT', message: `nextKakshyaBindu: ${b} has no aṣṭakavarga of its own` })
      // the body is checked first
      expect(refusal(() => nextKakshyaBindu({ ...req, body: b, input: { ...CHENNAI, timeKnown: false }, jdUt: Number.NaN })).message).toMatch(/has no aṣṭakavarga/)
    }
    expect(refusal(() => nextKakshyaBindu({ ...req, input: { ...CHENNAI, timeKnown: false } }))).toEqual({ code: 'INVALID_INPUT', message: 'nextKakshyaBindu: the birth time is unknown' })
    expect(refusal(() => nextKakshyaBindu({ ...req, input: { ...CHENNAI, timeKnown: false }, jdUt: Number.NaN })).message).toBe('nextKakshyaBindu: the birth time is unknown')
    for (const t of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(refusal(() => nextKakshyaBindu({ ...req, jdUt: t }))).toEqual({ code: 'INVALID_INPUT', message: 'nextKakshyaBindu: jdUt must be a finite number' })
    }
    for (const t of [jdUtMin - 1e-6, jdUtMax + 1e-6]) {
      expect(refusal(() => nextKakshyaBindu({ ...req, jdUt: t }))).toEqual({ code: 'DATE_OUT_OF_RANGE', message: 'nextKakshyaBindu: jdUt is outside the ephemeris range' })
      expect(refusal(() => nextKakshyaBinduFor('Sa', chart6().Sa, t, S, null)).code).toBe('DATE_OUT_OF_RANGE')
    }
    // both ends of the range are searchable
    expect(nextKakshyaBindu({ ...req, body: 'Mo', jdUt: jdUtMin }).next).not.toBeNull()
    expect(nextKakshyaBindu({ ...req, jdUt: jdUtMax }).next).toBeNull()
  })

  it('a chart error is raised unchanged', () => {
    const bad = { ...CHENNAI, place: { ...CHENNAI.place, tz: 'Nowhere/Nothing' } }
    let fromChart: unknown
    try {
      computeChart(bad, S, { sensitivity: false })
    } catch (e) {
      fromChart = e
    }
    expect(fromChart).toBeInstanceOf(Error)
    expect(() => nextKakshyaBindu({ input: bad, settings: S, body: 'Sa', jdUt: T0 })).toThrow((fromChart as Error).message)
  })

  it('an observer that is not a valid place: INVALID_INPUT, after the instant and before the chart, under geocentric positions too (item 4)', () => {
    const req = { input: CHENNAI, settings: S, body: 'Sa' as const, jdUt: T0 }
    const refused = { code: 'INVALID_INPUT', message: 'nextKakshyaBindu: the observer is not a valid place' }
    const P = CHENNAI.place
    // not places: the cast stands for an in-process caller that does not go through IC §6's validator
    const bad = [
      { ...P, lat: 90.001 },
      { ...P, lat: Number.NaN },
      { ...P, lon: -180.001 },
      { ...P, lon: Number.POSITIVE_INFINITY },
      { ...P, elevation: Number.NaN },
      { name: P.name, lat: P.lat, lon: P.lon, tz: P.tz },
      'Chennai',
      7,
    ] as unknown as Place[]
    for (const observer of bad) for (const settings of [S, TOPO]) expect(refusal(() => nextKakshyaBindu({ ...req, settings, observer }))).toEqual(refused)
    const wrong = { ...P, lat: 91 }
    expect(refusal(() => nextKakshyaBindu({ ...req, body: 'Ra', observer: wrong })).message).toMatch(/has no aṣṭakavarga/)
    expect(refusal(() => nextKakshyaBindu({ ...req, input: { ...CHENNAI, timeKnown: false }, observer: wrong })).message).toBe('nextKakshyaBindu: the birth time is unknown')
    expect(refusal(() => nextKakshyaBindu({ ...req, jdUt: Number.NaN, observer: wrong })).message).toBe('nextKakshyaBindu: jdUt must be a finite number')
    expect(refusal(() => nextKakshyaBindu({ ...req, input: { ...CHENNAI, place: { ...P, tz: 'Nowhere/Nothing' } }, observer: wrong }))).toEqual(refused)
    // the poles, the date line and an unknown elevation (read as 0 m) are places
    for (const observer of [
      { ...P, lat: 90, lon: 180, elevation: null },
      { ...P, lat: -90, lon: -180, elevation: -400 },
    ]) {
      expect(nextKakshyaBindu({ ...req, settings: TOPO, body: 'Mo', observer }).next).not.toBeNull()
    }
  })

  // The evaluation cadence (a read at least once every CANCEL_CHECK_EVALS evaluations) is counted in kakshya-next-cancel.test.ts.
  it('an aborted signal: CANCELLED before the search through both entries; during it, the read that sees the abort ends it with no result', () => {
    const p = chart6()
    const aborted: CancelSignal = { aborted: true }
    expect(refusal(() => nextKakshyaBinduFor('Sa', p.Sa, T0, S, null, { signal: aborted }))).toEqual({ code: 'CANCELLED', message: 'The next-bindu search was cancelled' })
    expect(refusal(() => nextKakshyaBindu({ input: CHENNAI, settings: S, body: 'Sa', jdUt: T0 }, { signal: aborted })).code).toBe('CANCELLED')
    // a prastāra row whose only bindu is half the zodiac ahead of Saturn: a search of about 15 years, so several reads
    const lon = siderealPosition(T0, 'Sa', S, null).lon
    const far = kakshyaOf(lon + 180)
    const rows = Object.fromEntries(AV_CONTRIBUTORS.map((c) => [c, new Array<number>(12).fill(0)])) as Record<AvContributor, number[]>
    ;(rows[far.lord] as number[])[far.sign] = 1
    expect(nextKakshyaBinduFor('Sa', rows, T0, S, null).next?.sign).toBe(far.sign)
    let reads = 0
    const later: CancelSignal = {
      get aborted() {
        reads += 1
        return reads > 2
      },
    }
    expect(refusal(() => nextKakshyaBinduFor('Sa', rows, T0, S, null, { signal: later }))).toEqual({ code: 'CANCELLED', message: 'The next-bindu search was cancelled' })
    expect(reads).toBe(3)
  })

  it('the horizons of §2.3, the grid steps, the parallax-rate bounds and the sub-grid step of §2.4', () => {
    expect(NEXT_BINDU_HORIZON_DAYS).toEqual({ Su: 400, Mo: 30, Ma: 800, Me: 450, Ju: 4500, Ve: 450, Sa: 11200 })
    expect(KAKSHYA_GRID_DAYS).toEqual({ Su: 1, Mo: 0.125, Ma: 1, Me: 1, Ju: 1, Ve: 1, Sa: 1 })
    expect(PARALLAX_RATE_BOUND).toEqual({ Ma: 0.05, Me: 0.035, Ve: 0.075, Ju: 0.005, Sa: 0.0025 })
    expect(WOBBLE_SUBGRID_DAYS).toBe(1 / 64)
  })
})

describe('AV1 observer (IR-AV §2.2, Port-C wave 3)', () => {
  const NEW_YORK: Place = { name: 'New York', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York' }
  it('topocentric: the search observes from the observer, else (absent or null) from the birthplace', () => {
    const chart = computeChart(CHENNAI, TOPO, { sensitivity: false })
    const at = (body: SevenPlanetId, place: ChartInput['place']): NextKakshyaBindu =>
      nextKakshyaBinduFor(body, chart.ashtakavarga.prastara[body], T0, chart.settings, placeGeo(place))
    for (const body of ['Mo', 'Su', 'Ve'] as const) {
      const req = { input: CHENNAI, settings: TOPO, body, jdUt: T0 }
      expect(nextKakshyaBindu({ ...req, observer: NEW_YORK })).toEqual(at(body, NEW_YORK))
      expect(nextKakshyaBindu(req)).toEqual(at(body, CHENNAI.place))
      expect(nextKakshyaBindu({ ...req, observer: null })).toEqual(at(body, CHENNAI.place))
    }
    // the observer is read: New York's topocentric Moon enters another slot, or the same one at another instant
    const moon = (place: ChartInput['place']): unknown => at('Mo', place).next
    expect(moon(NEW_YORK)).not.toEqual(moon(CHENNAI.place))
  })

  it('geocentric: no position depends on a place, so the observer is not read', () => {
    for (const body of SEVEN_PLANET_IDS) {
      const req = { input: CHENNAI, settings: S, body, jdUt: T0 }
      expect(nextKakshyaBindu({ ...req, observer: NEW_YORK })).toEqual(nextKakshyaBindu(req))
    }
  })

  // §2.2's figures, derived (pyswisseph 2.10, Lahiri, FLG_TOPOCTR, swe.set_topo at each observer; the Moon's crossing
  // bisected to 1e-9 d): the bench Moon's entry into Kumbha slot 4 (Ve, 315°), and the largest spread found at the
  // slowest Moons of 1850–2350, Tula slot 2 (Ma, 187.5°) on JD 2412446.96, sea level.
  it('§2.2: the entries move with the observer by up to about 3.7 h for the Moon (the bench and the slowest-Moon spread)', () => {
    const where = (lat: number, lon: number, elevation: number): Place => ({ name: `${lat}, ${lon}`, lat, lon, elevation, tz: 'UTC' })
    const bench = (observer: Place): NextKakshyaBindu['next'] => nextKakshyaBindu({ input: CHENNAI, settings: TOPO, body: 'Mo', jdUt: T0, observer }).next
    const kumbha4 = { sign: 10, slot: 4, lord: 'Ve', motion: 'direct' }
    const home = bench(CHENNAI.place)
    const dateLine = bench(where(0, 180, 0))
    expect(home).toMatchObject(kumbha4)
    expect(dateLine).toMatchObject(kumbha4)
    expect(seconds(num(home?.jdUt, 'birthplace entry'), 2444314.1539142588)).toBeLessThan(0.001)
    expect(seconds(num(dateLine?.jdUt, '0° N 180° E entry'), 2444314.0762919555)).toBeLessThan(0.001)
    // only Mars's cell in Tula gives the Moon a point, so the answer is the entry into 187.5°
    const tula2 = Object.fromEntries(AV_CONTRIBUTORS.map((c) => [c, Array.from({ length: 12 }, (_, s) => (c === 'Ma' && s === 6 ? 1 : 0))])) as Record<AvContributor, number[]>
    const slow = (lat: number, lon: number): number => {
      const next = nextKakshyaBinduFor('Mo', tula2, 2412446.5, TOPO, placeGeo(where(lat, lon, 0))).next
      expect(next).toMatchObject({ sign: 6, slot: 2, lord: 'Ma', motion: 'direct' })
      return num(next?.jdUt, `the entry from ${lat}, ${lon}`)
    }
    // the spread, under the engine's own ΔT: 3.675472 h from pyswisseph's entries
    const spread = (slow(-20, 25) - slow(20, -100)) * 24
    expect(spread).toBeGreaterThan(3.675)
    expect(spread).toBeLessThan(3.676)
    // each entry within 1 ms of pyswisseph's, under pyswisseph 2.10.03's ΔT there (−4.645 s; the engine's SE 2.10.04
    // table gives −4.634 s in 1892, which moves both entries by 11 ms and the spread by under 1 ms; withUserDeltaT)
    expect(seconds(withUserDeltaT(-5.375936992992e-5, () => slow(20, -100)), 2412446.8846650911)).toBeLessThan(0.001)
    expect(seconds(withUserDeltaT(-5.376082610845e-5, () => slow(-20, 25)), 2412447.0378097617)).toBeLessThan(0.001)
  })

  // §12 Q12 rejects casting the chart at the observer, which moves the Lagna and so the `As` row of every prastāra. At
  // T0 every answer above is a graha's slot, where the two prastāras agree; from these instants one of them answers an
  // `As` slot. New York is cast in Chennai's zone (the same instant), Madrid in its own (06:45 there).
  it('the prastāra is the natal chart’s, not that of a chart cast at the observer (§12 Q12), topocentric and geocentric', () => {
    const MADRID: Place = { name: 'Madrid', lat: 40.4168, lon: -3.7038, elevation: 657, tz: 'Europe/Madrid' }
    const cases = [
      { observer: NEW_YORK, castAt: { ...NEW_YORK, tz: CHENNAI.place.tz }, t: 2444314.75, castLagna: 5, natalNext: { sign: 11, slot: 1, lord: 'Ju' }, castNext: { sign: 10, slot: 7, lord: 'As' } },
      { observer: MADRID, castAt: MADRID, t: T0 + 7, castLagna: 10, natalNext: { sign: 1, slot: 7, lord: 'As' }, castNext: { sign: 2, slot: 0, lord: 'Sa' } },
    ]
    for (const settings of [TOPO, S]) {
      const natal = computeChart(CHENNAI, settings, { sensitivity: false })
      expect(natal.lagna.sign).toBe(11)
      for (const c of cases) {
        const label = `${c.observer.name}, ${settings.core.positions.topocentric ? 'topocentric' : 'geocentric'}`
        const cast = computeChart({ ...CHENNAI, place: c.castAt }, settings, { sensitivity: false })
        expect(cast.lagna.sign, label).toBe(c.castLagna)
        const geo = settings.core.positions.topocentric ? placeGeo(c.observer) : null
        const r = nextKakshyaBindu({ input: CHENNAI, settings, body: 'Mo', jdUt: c.t, observer: c.observer })
        expect(r, label).toEqual(nextKakshyaBinduFor('Mo', natal.ashtakavarga.prastara.Mo, c.t, natal.settings, geo))
        expect(r.next, label).toMatchObject({ ...c.natalNext, motion: 'direct' })
        expect(nextKakshyaBinduFor('Mo', cast.ashtakavarga.prastara.Mo, c.t, cast.settings, geo).next, label).toMatchObject({ ...c.castNext, motion: 'direct' })
      }
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// §2.6 properties on 50 random (chart, body, instant) triples
// ---------------------------------------------------------------------------------------------------

interface Triple {
  input: ChartInput
  settings: CalcSettings
  body: SevenPlanetId
  t0: number
}

/** 25 geocentric and 25 topocentric triples: births 1900–2099 at latitudes −60°…70°, instants 1850–2350. */
const TRIPLES: readonly Triple[] = (() => {
  const r = mulberry32(2026_12_11)
  return Array.from({ length: 50 }, (_, i): Triple => {
    const year = 1900 + Math.floor(r() * 200)
    const input: ChartInput = {
      name: `triple ${i}`,
      dateTime: { year, month: 1 + Math.floor(r() * 12), day: 1 + Math.floor(r() * 28), hour: Math.floor(r() * 24), minute: Math.floor(r() * 60), second: 0 },
      place: { name: `p${i}`, lat: -60 + r() * 130, lon: -180 + r() * 360, elevation: Math.floor(r() * 1000), tz: 'UTC' },
      timeMode: 'zone',
    }
    const body = SEVEN_PLANET_IDS[Math.floor(r() * 7)] as SevenPlanetId
    const t0 = 2396758.5 + r() * 500 * 365.25 // 1850-01-01 + up to 500 years
    return { input, settings: i % 2 === 0 ? S : TOPO, body, t0 }
  })
})()

/** The triple's chart, its search through the request entry, and the observer the entry used. */
function run(x: Triple): { r: NextKakshyaBindu; rows: Record<AvContributor, number[]>; geo: ChartInput['place'] | null } {
  const chart = computeChart(x.input, x.settings, { sensitivity: false })
  const r = nextKakshyaBindu({ input: x.input, settings: x.settings, body: x.body, jdUt: x.t0 })
  const geo = x.settings.core.positions.topocentric ? x.input.place : null
  expect(r).toEqual(nextKakshyaBinduFor(x.body, chart.ashtakavarga.prastara[x.body], x.t0, chart.settings, geo === null ? null : placeGeo(geo)))
  return { r, rows: chart.ashtakavarga.prastara[x.body], geo }
}

describe('IR-AV §2.6 properties on 50 random triples, geocentric and topocentric', () => {
  const results = new Map<Triple, ReturnType<typeof run>>()
  const resultOf = (x: Triple): ReturnType<typeof run> => {
    const known = results.get(x)
    if (known !== undefined) return known
    const r = run(x)
    results.set(x, r)
    return r
  }

  it('items 1 and 2: the entry is in (t₀, searchEnd), its lord gave a bindu, the body stands in its slot; null only when clipped', () => {
    for (const x of TRIPLES) {
      const { r, rows, geo } = resultOf(x)
      const label = `${x.body} at ${iso(x.t0)} ${x.settings.core.positions.topocentric ? 'topocentric' : 'geocentric'}`
      expect(r.searchEnd, label).toBe(Math.min(x.t0 + NEXT_BINDU_HORIZON_DAYS[x.body], ephemerisRange().jdUtMax))
      if (r.next === null) {
        expect(r.searchEnd, label).toBeLessThan(x.t0 + NEXT_BINDU_HORIZON_DAYS[x.body])
        continue
      }
      const n = r.next
      expect(n.jdUt > x.t0 && n.jdUt < r.searchEnd, label).toBe(true)
      expect(binduOf(rows, n.sign, n.slot), label).toBe(1)
      expect(n.lord, label).toBe(KAKSHYA_ORDER[n.slot])
      const c = classAt(x.body, n.jdUt, x.settings, geo)
      expect([Math.floor(c / 8), c % 8], label).toEqual([n.sign, n.slot])
      // the class 1 ms before is the neighbour on the motion side, outside slow and topocentric brackets; there, under
      // geocentric positions, the side entered from is the geocentric motion (§2.2)
      const speed = siderealPosition(n.jdUt, x.body, S, null).speedLon
      const slow = SLOW_BRACKET_SPEED[x.body]
      if (geo === null && (slow === undefined || Math.abs(speed) >= slow)) {
        const before = classAt(x.body, n.jdUt - 1 / 86_400_000, x.settings, null)
        expect(before, label).toBe((8 * n.sign + n.slot + (n.motion === 'direct' ? 95 : 1)) % 96)
        expect(n.motion, label).toBe(speed < 0 ? 'retrograde' : 'direct')
      }
    }
  })

  /** §2.6 item 3: scan steps in days in which each body moves at most 0.11° (Moon 15.4 °/d, Mercury 2.2, Venus 1.26, Sun 1.02, Mars 0.8, Jupiter 0.25, Saturn 0.13). */
  const SCAN_DAYS: Record<SevenPlanetId, number> = { Su: 0.1, Mo: 1 / 144, Ma: 0.1, Me: 0.05, Ju: 0.25, Ve: 0.05, Sa: 0.5 }
  it('item 3: no qualifying entry is skipped (geocentric; a scan of the class at steps of at most 0.11°)', () => {
    let scanned = 0
    for (const x of TRIPLES.filter((y) => !y.settings.core.positions.topocentric)) {
      const { r, rows } = resultOf(x)
      if (r.next === null) continue
      const step = SCAN_DAYS[x.body]
      let prev = classAt(x.body, x.t0, S, null)
      for (let t = x.t0 + step; t < r.next.jdUt - 1 / 86400; t += step) {
        const c = classAt(x.body, t, S, null)
        if (c !== prev) expect(binduOf(rows, Math.floor(c / 8), c % 8), `${x.body} entered ${c} at ${iso(t)}, before ${iso(r.next.jdUt)}`).toBe(0)
        prev = c
        scanned++
      }
    }
    expect(scanned).toBeGreaterThan(1000)
  })

  it('item 4: an entry across a sign boundary is the ledger sign crossing, within 1 ms (geocentric; the random triples and three vectors)', () => {
    const cases: { input: ChartInput; body: SevenPlanetId; t0: number; next: NonNullable<NextKakshyaBindu['next']> }[] = []
    for (const x of TRIPLES.filter((y) => !y.settings.core.positions.topocentric)) {
      const { r } = resultOf(x)
      if (r.next !== null) cases.push({ input: x.input, body: x.body, t0: x.t0, next: r.next })
    }
    const p = chart6()
    for (const id of ['AV1-ME-LOOP', 'AV1-SU-SANKRANTI', 'AV1-VE-SIGN-RETRO']) {
      const q = rec(FIXTURE.vectors.find((v) => v.id === id)?.['request'])
      const body = q['body'] as SevenPlanetId
      const t0 = jdOfUtc(q['t0Utc'] as string)
      const n = nextKakshyaBinduFor(body, p[body], t0, S, null).next
      if (n !== null) cases.push({ input: CHENNAI, body, t0, next: n })
    }
    let compared = 0
    for (const c of cases) {
      const across = (c.next.slot === 0 && c.next.motion === 'direct') || (c.next.slot === 7 && c.next.motion === 'retrograde')
      if (!across) continue
      const ledger = transitLedger(c.input, S, c.t0, c.next.jdUt + 1, [c.body])
      const from = c.next.motion === 'direct' ? (c.next.sign + 11) % 12 : (c.next.sign + 1) % 12
      const hit = ledger.events.filter((e) => e.kind === 'sign' && e.body === c.body && e.to === c.next.sign && e.from === from && Math.abs(e.jdUt - c.next.jdUt) <= 1 / 86_400_000)
      expect(hit.length, `${c.body} ${iso(c.next.jdUt)}`).toBe(1)
      compared++
    }
    expect(compared).toBeGreaterThanOrEqual(3)
  })
})

// ---------------------------------------------------------------------------------------------------
// §2.6 item 5: the topocentric no-skip property at the stations the parallax wobble can graze
// ---------------------------------------------------------------------------------------------------

interface GrazingStation {
  body: 'Ma' | 'Me' | 'Ve' | 'Ju' | 'Sa'
  stationJdUt: number
  station: 'retrograde' | 'direct'
  boundary: number
  side: 'beyond' | 'short'
  arcsec: number
}

/** AV1-TOPO-USER: a grazing station under its own USER ayanāṃśa, with SWE's first long entry at each observer. */
interface UserStation extends GrazingStation {
  lonGeocentric: number
  settings: Record<string, unknown>
  observers: { lat: number; lon: number; firstLongEntry: { jdUt: number; utc: string; stayMinutes: number } | null; gridMisses: boolean | null }[]
}

/** §2.6 item 5: the observers, all at elevation 0. */
const ITEM5_OBSERVERS: readonly GeoPosition[] = [
  { lat: 0, lon: 0, elevation: 0 },
  { lat: 0, lon: 90, elevation: 0 },
  { lat: 0, lon: 180, elevation: 0 },
  { lat: 0, lon: -90, elevation: 0 },
  { lat: -45, lon: -70, elevation: 0 },
]

/**
 * §2.6 item 5 at one station passage and one observer: the slot on the far side of the boundary is the only bindu
 * slot (above it at a maximum, a retrograde station; below it at a minimum), t₀ = s − 6 d. Every class change at 5-min
 * steps over [t₀, s + 6 d] is bisected to 1 ms; `longEntry` is the first entry into that slot that stays at least δ.
 * Asserts that the search's entry is of that slot and no later than `longEntry`.
 */
function grazeAt(st: GrazingStation, settings: CalcSettings, geo: GeoPosition): { target: number; t0: number; longEntry: number | null; next: NextKakshyaBindu['next'] } {
  const SCAN = 5 / 1440
  const s = st.stationJdUt
  const above = kakshyaOf(st.boundary)
  const target = st.station === 'retrograde' ? 8 * above.sign + above.index : (8 * above.sign + above.index + 95) % 96
  const t0 = s - 6
  const label = `${st.body} ${iso(s)} ${st.side} ${st.arcsec}″ at ${geo.lat} ${geo.lon}`
  expect(classAtGeo(st.body, t0, settings, geo), label).not.toBe(target)
  const changes: { t: number; to: number }[] = []
  let prev = classAtGeo(st.body, t0, settings, geo)
  for (let k = 1; t0 + k * SCAN < s + 6; k++) {
    const t = t0 + k * SCAN
    const c = classAtGeo(st.body, t, settings, geo)
    if (c === prev) continue
    let lo = t - SCAN
    let hi = t
    while (hi - lo > 1 / 86_400_000) {
      const m = (lo + hi) / 2
      if (classAtGeo(st.body, m, settings, geo) === prev) lo = m
      else hi = m
    }
    changes.push({ t: hi, to: c })
    prev = c
  }
  const longEntry = changes.find((c, i) => c.to === target && (changes[i + 1]?.t ?? s + 6) - c.t >= WOBBLE_SUBGRID_DAYS)?.t ?? null
  const r = nextKakshyaBinduFor(st.body, oneHot(target), t0, settings, geo)
  if (r.next !== null) expect(classAtGeo(st.body, r.next.jdUt, settings, geo), label).toBe(target)
  if (longEntry !== null) {
    if (r.next === null) throw new Error(`${label}: no entry`)
    expect(r.next.jdUt, `${label}: ${iso(r.next.jdUt)} against ${iso(longEntry)}`).toBeLessThanOrEqual(longEntry + 1 / 86_400_000)
  }
  return { target, t0, longEntry, next: r.next }
}

describe('IR-AV §2.6 item 5: topocentric, at every grazing station of AV1-TOPO-STATIONS and five observers', () => {
  it('next is no later than the first scanned entry that stays at least δ, and it is an entry of the bindu slot', () => {
    const stations = vec('AV1-TOPO-STATIONS')['stations'] as GrazingStation[]
    expect(stations.length).toBe(17)
    // no Lahiri station of Mars or Saturn grazes a boundary: AV1-TOPO-USER supplies theirs
    expect([...new Set(stations.map((st) => st.body))].sort()).toEqual(['Ju', 'Me', 'Ve'])
    let bitten = 0
    for (const st of stations) for (const geo of ITEM5_OBSERVERS) if (grazeAt(st, TOPO, geo).longEntry !== null) bitten++
    // the property bites: most station passages put a long entry in the scanned span at some observer
    expect(bitten).toBeGreaterThan(20)
  })
})

describe('IR-AV §2.6 item 5 for Mars and Saturn: AV1-TOPO-USER, a boundary moved into the wobble by a USER ayanāṃśa', () => {
  it('the stations as stated, the entries SWE lists, and entries only the sub-grid can find, at each passage', () => {
    const v = vec('AV1-TOPO-USER')
    expect(v['observers']).toEqual(ITEM5_OBSERVERS)
    const stations = v['stations'] as UserStation[]
    expect(stations.map((st) => `${st.body} ${st.station} ${st.side}`)).toEqual(['Ma retrograde short', 'Ma direct beyond', 'Sa retrograde beyond', 'Sa direct short'])
    const tol = num(rec(v['tolerance'])['seconds'], 'tolerance')
    for (const st of stations) {
      const settings = settingsOf(st.settings)
      expect([settings.core.ayanamsa.mode, settings.core.ayanamsa.userAyanT0Kind, settings.core.positions.topocentric]).toEqual(['USER', 'mean', true])
      const geocentric = settingsOf({ ...st.settings, 'core.positions.topocentric': false })
      // the geocentric station lies arcsec from the boundary on the stated side (the maximum of a retrograde station)
      const lon = siderealPosition(st.stationJdUt, st.body, geocentric, null).lon
      expect(Math.abs(lon - st.lonGeocentric) * 3600, `${st.body} ${iso(st.stationJdUt)} longitude`).toBeLessThan(0.01)
      const beyond = st.station === 'retrograde' ? lon > st.boundary : lon < st.boundary
      expect(beyond ? 'beyond' : 'short').toBe(st.side)
      expect(Math.abs(Math.abs(lon - st.boundary) * 3600 - st.arcsec)).toBeLessThan(0.01)
      expect(siderealPosition(st.stationJdUt - 0.01, st.body, geocentric, null).speedLon < 0).toBe(st.station === 'direct')
      expect(siderealPosition(st.stationJdUt + 0.01, st.body, geocentric, null).speedLon < 0).toBe(st.station === 'retrograde')
      let subGridOnly = 0
      st.observers.forEach((o, i) => {
        const geo = ITEM5_OBSERVERS[i] as GeoPosition
        const label = `${st.body} ${iso(st.stationJdUt)} at ${geo.lat} ${geo.lon}`
        const g = grazeAt(st, settings, geo)
        const want = o.firstLongEntry
        if (want === null) {
          expect(g.longEntry, label).toBeNull()
          return
        }
        if (g.longEntry === null || g.next === null) throw new Error(`${label}: no long entry or no search entry`)
        expect(seconds(g.longEntry, want.jdUt), `${label}: scanned ${iso(g.longEntry)} against ${want.utc}`).toBeLessThanOrEqual(tol)
        expect(g.next.jdUt, `${label}: ${iso(g.next.jdUt)} against ${want.utc}`).toBeLessThanOrEqual(want.jdUt + tol / 86400)
        // a grid interval [t₀ + k, t₀ + k + 1] whose two ends lie outside the slot: only the §2.4.1 sub-grid sees an entry in it
        const outside = (k: number): boolean => classAtGeo(st.body, g.t0 + k, settings, geo) !== g.target
        const k = Math.floor(g.longEntry - g.t0)
        expect(outside(k) && outside(k + 1), `${label}: SWE's gridMisses`).toBe(o.gridMisses)
        const j = Math.floor(g.next.jdUt - g.t0)
        if (outside(j) && outside(j + 1)) subGridOnly++
      })
      // at every passage the search's own entry, at some observer, is one the 1-d grid alone cannot find
      expect(subGridOnly, `${st.body} ${iso(st.stationJdUt)}`).toBeGreaterThan(0)
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// Through the IPC handlers (IC §3 row 18, §7.1): the engine's value, and its refusals with their codes
// ---------------------------------------------------------------------------------------------------

describe('AV1 through createHandlers and the in-process host', () => {
  const dir = tempDir('kakshya-next')
  afterAll(removeTempDirs)
  const APP = '1.2.3'
  const deps: HandlerDeps = {
    appVersion: APP,
    places: async () => new PlaceIndex([]),
    charts: new ChartStore(resolve(dir, 'charts'), { appVersion: APP, remove: async () => undefined, allowPlaintext: true }),
    settings: new SettingsStore(resolve(dir, 'settings.json')),
    appInfo: () => ({ appVersion: APP, sweVersion: 'x', tzdataVersion: 'y', electronVersion: 'z', nodeVersion: 'n', ephePath: 'p' }),
  }
  const call = async (arg: unknown): Promise<Result<unknown>> => (await invokeHandler(createHandlers(deps)[IPC.nextKakshyaBindu], arg)) as Result<unknown>

  it('answers ok with the engine value; Rāhu, an unknown time and a bad instant are refused with their codes', async () => {
    const req = { input: CHENNAI, settings: S, body: 'Sa', jdUt: T0 }
    expect(await call(req)).toEqual({ ok: true, value: nextKakshyaBindu({ ...req, body: 'Sa' }) })
    expect(await call({ ...req, body: 'Ra' })).toEqual({ ok: false, error: { code: 'INVALID_INPUT', message: 'nextKakshyaBindu: Ra has no aṣṭakavarga of its own' } })
    expect(await call({ ...req, input: { ...CHENNAI, timeKnown: false } })).toEqual({ ok: false, error: { code: 'INVALID_INPUT', message: 'nextKakshyaBindu: the birth time is unknown' } })
    // a bad instant stops at IC's validator (IC §6), with its code and the field's path
    for (const jdUt of [ephemerisRange().jdUtMax + 1, ephemerisRange().jdUtMin - 1, Number.NaN, '2444313.5']) {
      const r = await call({ ...req, jdUt })
      if (r.ok) throw new Error(`jdUt ${String(jdUt)} accepted`)
      expect(r.error.code, String(jdUt)).toBe('INVALID_INPUT')
      expect(r.error.message, String(jdUt)).toMatch(/^request\.jdUt: /)
    }
  })

  // §2.1, §14 item 17 (landed): IC §6's validator passes the observer on, so an IPC request searches from it
  it('the observer reaches the engine over IPC: a place is searched from, null and absent from the birthplace; a bad one is refused at request.observer', async () => {
    const NEW_YORK: Place = { name: 'New York', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York' }
    const req = { input: CHENNAI, settings: TOPO, body: 'Mo' as const, jdUt: T0 }
    const there = nextKakshyaBindu({ ...req, observer: NEW_YORK })
    const home = nextKakshyaBindu(req)
    expect(there).not.toEqual(home)
    expect(await call({ ...req, observer: NEW_YORK })).toEqual({ ok: true, value: there })
    expect(await call({ ...req, observer: null })).toEqual({ ok: true, value: home })
    expect(await call(req)).toEqual({ ok: true, value: home })
    const r = await call({ ...req, observer: { ...NEW_YORK, lat: 91 } })
    if (r.ok) throw new Error('an observer at lat 91 was accepted')
    expect(r.error.code).toBe('INVALID_INPUT')
    expect(r.error.message).toMatch(/^request\.observer\.lat: /)
  })
})

it('every AV1 vector of IR-AV.json is asserted above', () => {
  const ids = FIXTURE.vectors.map((v) => v.id).filter((id) => id.startsWith('AV1-'))
  expect(ids.filter((id) => !tested.has(id))).toEqual([])
  expect(ids.length).toBe(14)
})
