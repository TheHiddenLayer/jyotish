/**
 * Every external vector of test/fixtures/external/IR-SU.json (docs/spec/redesign/IR-SU.md §7; §9 item 1): the NAO Koyomi
 * Station conjunctions and oppositions, the E13A-X stations (PAC-NL26, VAYA), the greatest elongations and orb-switch
 * instants derived from the PAC-NL26 rows the vectors carry (re-derived here from those rows by the working each states),
 * AstroMitra's combustion entries and exits, the whole cycles assembled from them, the contrasts of §7.7 (their stated
 * differences) and the birth-day window of §7.8 (its C / R changes and its lane changes, §4, and SU2's sense over it,
 * §4.1). No expected value was produced by this repository's code. The last tests check the file's provenance rule and
 * that every vector was used.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, DeepPartial, PlanetId, SynodicCycle, SynodicEvent } from '@shared/types'
import { computeChart } from '@engine/chart'
import { combustionOrbs } from '@engine/dignity'
import { siderealPosition } from '@engine/ephemeris'
import { signedDiff } from '@engine/math'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { transitSeries } from '@engine/series'
import { synodicCycle, type SynodicBody } from '@engine/synodic'
import { ONE_MS_DAYS } from '@engine/transits'
import { ANY_CHART, initEphe, iso, jdOfUtc, utOfTt } from '../transits/helpers'

beforeAll(initEphe)

type Kind = SynodicEvent['kind']
interface Row {
  date: string
  lon: string
  sun: string
}
interface Vector {
  id: string
  asserted: boolean
  provenance: 'published' | 'derived'
}
interface NaoVector extends Vector {
  body: SynodicBody
  kind: Kind
  jst: string
  tolerance: { seconds: number }
}
interface NaoMoonVector extends Vector {
  conj: string[]
  opposition: string[]
  tolerance: { seconds: number }
}
interface StationsVector extends Vector {
  stationsFrom: { file: string; vectors: string[] }
  working?: string
  tolerance: { seconds: number | Record<string, number>; lonDeg?: number }
}
interface GeVector extends Vector {
  body: SynodicBody
  kind: Kind
  rows: Row[]
  expected: { tt: string; e: number; ek: number[] }
  tolerance: { seconds: number; e: number }
}
interface AmPart {
  ist: string
}
interface AmVector extends Vector {
  body: SynodicBody
  orb: number
  retrograde: boolean
  asta: AmPart
  udaya: AmPart
  tolerance: { window: [number, number] }
}
/** SU3-AM-ORBS: only the numbers AM-COMB prints (a retrograde orb for Me and Ve only). */
interface OrbsVector extends Vector {
  expected: Record<string, { direct: number; retrograde?: number }>
}
interface SwitchPart {
  id: string
  kind: Kind
  tt: string
  e: number
  tolerance?: { seconds: number; e?: number }
  then?: Kind
  publishedBy?: string
}
interface ArcRef {
  kind: 'asta' | 'vakra'
  t0: string
  t1: string
  clipStart?: boolean
  clipEnd?: boolean
}
interface SwitchVector extends Vector {
  body: SynodicBody
  settings: DeepPartial<CalcSettings>
  rows: Row[]
  ek: number[]
  expected: SwitchPart[]
  arcs: ArcRef[]
}
interface EventRef {
  id?: string
  kind?: Kind
  from: string
}
interface MeCycleVector extends Vector {
  requests: { ut: string; legAt: 'far' | 'near' }[]
  start: string
  end: string
  events: EventRef[]
  legs: { leg: 'far' | 'near'; sense: 'east' | 'west'; sweep: number }[]
  sweepTolerance: number
  arcs: ArcRef[]
}
interface VeCycleVector extends Vector {
  start: string
  events: EventRef[]
  firstArc: ArcRef
}
interface MoonPart {
  tt: string
  e: number
  rows: Row[]
  tolerance: { seconds: number }
}
interface MoonCycleVector extends Vector {
  start: { jst: string }
  udaya: MoonPart
  opposition: { jst: string }
  asta: MoonPart
  end: { jst: string }
  legs: { leg: null; sense: 'east' | 'west'; sweep: number }[]
  sweepTolerance: number
  legAt: null
  arcs: ArcRef[]
}
interface JuCycleVector extends Vector {
  eventsFrom2026: EventRef[]
  end: string
  lastArc: ArcRef
  leg: null
  sense: 'west'
}
interface SaCycleVector extends Vector {
  events: EventRef[]
  previousCycle: { end: string; lastEvent: EventRef }
  leg: null
  sense: 'west'
}
interface MaCycleVector extends Vector {
  cycleFrom: string
  secondEvent: EventRef
  previousCycle: { end: string; lastEvent: EventRef; lastArc: ArcRef }
  leg: null
  sense: 'west'
}
/** A contrast item's SU1 side: the vector (and part) its instant and value come from (IR-SU.json schema "su1"). */
interface FromRef {
  from: string
}
interface GeContrastVector extends Vector {
  items: { body: SynodicBody; kind: Kind; nao: { jst: string; value: string }; su1: FromRef }[]
}
interface RaContrastVector extends Vector {
  items: { body: SynodicBody; kind: Kind; nao: { jst: string }; su1: FromRef }[]
}
interface DrikContrastVector extends Vector {
  items: { kind: 'asta' | 'udaya'; ist: string }[]
  su1: { asta: string; udaya: string }
}
/** A leg as the dial reads it: its lane (null for the one-conjunction bodies) and its travel sense. */
interface Lane {
  leg: 'far' | 'near' | null
  sense: 'east' | 'west'
}
interface UnknownTimeVector extends Vector {
  birth: { date: string; tz: string }
  body: SynodicBody
  requests: number
  changes: { kind: Kind; from: string }[]
  /** §4 item 4: the lane at U0 and each lane and chevron change inside the window. */
  lanes: { atU0: Lane; changes: { kind: Kind; from: string; to: Lane }[] }
  withSwitchOrbs?: { settings: DeepPartial<CalcSettings>; changes: { kind: Kind; from: string }[] }
  aEnd?: { jst: string; from: string }
}

const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-SU.json'), 'utf8')) as {
  sources: Record<string, { citation?: string }>
  vectors: Vector[]
}
interface E13aStation {
  body: PlanetId
  kind: string
  station?: 'retrograde' | 'direct'
  lon?: number
  jdTt?: number
  tt?: string
  utc?: string
}
const E13A = JSON.parse(readFileSync(resolve('test/fixtures/external/E13a.json'), 'utf8')) as {
  vectors: { id: string; obtained: string; expected: { events: E13aStation[] } }[]
}

const used = new Set<string>()
/** The fixture's vector `id`, marked used (at collection time, so the last test sees every use). */
function vec<T extends Vector>(id: string): T {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`IR-SU.json has no vector ${id}`)
  used.add(id)
  return v as T
}
const idsMatching = (re: RegExp): string[] => FIXTURE.vectors.map((v) => v.id).filter((id) => re.test(id))

const DAY_S = 86400
const sec = (s: number): number => s / DAY_S

// ---------------------------------------------------------------------------------------------------------------
// Instants

/** "YYYY-MM-DD HH:MM[:SS[.f]]" (or with "T") on a clock at UT + offsetHours → that instant's JD on the same scale. */
function jdOfClock(s: string, offsetHours: number): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?$/.exec(s)
  if (m === null) throw new Error(`bad instant ${s}`)
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])) + Number(m[6] ?? 0) * 1000
  return ms / 86_400_000 + 2440587.5 - offsetHours / 24
}
const jdOfJst = (s: string): number => jdOfClock(s, 9)
const jdOfIst = (s: string): number => jdOfClock(s, 5.5)

// ---------------------------------------------------------------------------------------------------------------
// The derived vectors' working (8-point Lagrange through PAC-NL26 rows, 60-halving bisection), redone from the rows

function dms(s: string): number {
  const parts = s.split(' ').map(Number)
  if (parts.length !== 3 || parts.some((x) => !Number.isFinite(x))) throw new Error(`bad d m s ${s}`)
  const [d = NaN, m = NaN, x = NaN] = parts
  return d + m / 60 + x / 3600
}
const rowsE = (rows: readonly Row[]): number[] => rows.map((r) => signedDiff(dms(r.lon), dms(r.sun)))

/** The Lagrange interpolant through (i, ys[i]), i = 0 … n−1, at x. */
function lagrange(ys: readonly number[], x: number): number {
  let sum = 0
  ys.forEach((y, i) => {
    let p = y
    ys.forEach((_, j) => {
      if (j !== i) p *= (x - j) / (i - j)
    })
    sum += p
  })
  return sum
}

/** Its derivative at x. */
function lagrangeSlope(ys: readonly number[], x: number): number {
  let sum = 0
  ys.forEach((y, i) => {
    ys.forEach((_, m) => {
      if (m === i) return
      let p = y / (i - m)
      ys.forEach((__, j) => {
        if (j !== i && j !== m) p *= (x - j) / (i - j)
      })
      sum += p
    })
  })
  return sum
}

/** The root of f in [lo, hi] by 60 halvings (the vectors' stated bisection). */
function root60(f: (x: number) => number, lo: number, hi: number): number {
  const s = f(lo) > 0
  if (f(hi) > 0 === s) throw new Error(`no sign change in [${lo}, ${hi}]`)
  let a = lo
  let b = hi
  for (let i = 0; i < 60; i += 1) {
    const m = (a + b) / 2
    if (f(m) > 0 === s) a = m
    else b = m
  }
  return (a + b) / 2
}

/** JD TT of a row's date at 0h TT. */
const rowJdTt = (date: string): number => jdOfClock(`${date} 00:00`, 0)

interface Derived {
  jdTt: number
  jdUt: number
  e: number
}
const derivedAt = (rows: readonly Row[], x: number): Derived => {
  const jdTt = rowJdTt((rows[0] as Row).date) + x
  return { jdTt, jdUt: utOfTt(jdTt), e: lagrange(rowsE(rows), x) }
}

/** §7.3: the root of the interpolant's derivative in [k0 − 1, k0 + 1], k0 the row of the extreme e_k. */
function deriveElongation(v: GeVector): Derived {
  const ek = rowsE(v.rows)
  const k0 = ek.reduce((best, e, i) => (Math.abs(e) > Math.abs(ek[best] as number) ? i : best), 0)
  expect(k0, `${v.id}: the rows are k0−3 … k0+4`).toBe(3)
  return derivedAt(v.rows, root60((x) => lagrangeSlope(ek, x), k0 - 1, k0 + 1))
}

/** §7.6 (the Moon): the root of the interpolant − target in the row interval where e_k − target changes sign. */
function deriveCrossing(rows: readonly Row[], target: number): Derived {
  const ek = rowsE(rows)
  const i = ek.findIndex((e, k) => k + 1 < ek.length && e - target > 0 !== (ek[k + 1] as number) - target > 0)
  expect(i, `rows cross ${target}`).toBeGreaterThanOrEqual(0)
  return derivedAt(rows, root60((x) => lagrange(ek, x) - target, i, i + 1))
}

/**
 * A derived instant and value against the vector's printed TT (0.1 s) and e. The printed UT is not read: it renders
 * the TT with the spec author's ΔT, not the engine's (IR-SU.json schema "ut (derived vectors), derivedUt").
 */
function expectDerived(d: Derived, label: string, tt: string, e: number, eDecimals: number): void {
  expect(Math.abs(d.jdTt - jdOfClock(tt, 0)) * DAY_S, `${label}: derived TT ${iso(d.jdTt)} against ${tt}`).toBeLessThanOrEqual(0.06)
  expect(Math.abs(d.e - e), `${label}: derived e ${d.e} against ${e}`).toBeLessThanOrEqual(0.5 * 10 ** -eDecimals + 1e-9)
}

// ---------------------------------------------------------------------------------------------------------------
// Expected events and their match in SU1's replies

/** An expected event: its kind and the instant window its tolerance allows; optionally e and λ with tolerances. */
interface Expected {
  label: string
  body: SynodicBody
  kind: Kind
  lo: number
  hi: number
  /** AM-COMB's window is half-open [printed − 5 s, printed + 65 s); the others are closed. */
  hiOpen: boolean
  /** e within tol of value; `abs`: |e| within tol of value (an orb, either side of the Sun). */
  e?: { value: number; tol: number; abs?: boolean }
  lon?: { value: number; tol: number }
}

const around = (label: string, body: SynodicBody, kind: Kind, jd: number, seconds: number, extra: Partial<Expected> = {}): Expected => ({
  label,
  body,
  kind,
  lo: jd - sec(seconds),
  hi: jd + sec(seconds),
  hiOpen: false,
  ...extra,
})

const STATION_VECTOR: Record<string, string> = { Me: 'PAC-ME-2026', Ve: 'PAC-VE-2026', Ju: 'PAC-JU-2026', Sa: 'PAC-SA-2026' }

function e13aVector(id: string): { id: string; obtained: string; expected: { events: E13aStation[] } } {
  const v = E13A.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`E13a.json has no vector ${id}`)
  return v
}

/** The E13A-X station a reference "SU1-ST-PAC:<body>:<retrograde|direct>:<TT date>" names. */
function pacStationOf(ref: string): E13aStation {
  const m = /^SU1-ST-PAC:(Me|Ve|Ju|Sa):(retrograde|direct):(\d{4}-\d{2}-\d{2})$/.exec(ref)
  if (m === null) throw new Error(`bad station reference ${ref}`)
  const [, body = '', station, date = ''] = m
  const hits = e13aVector(STATION_VECTOR[body] ?? '').expected.events.filter(
    (x) => x.kind === 'station' && x.station === station && (x.tt ?? '').startsWith(date),
  )
  expect(hits.length, `${ref} names one E13A-X station`).toBe(1)
  return hits[0] as E13aStation
}

/** An E13A-X PAC station as an expected SU1 event, with SU1-ST-PAC's tolerances. */
function pacStation(s: E13aStation): Expected {
  const st = vec<StationsVector>('SU1-ST-PAC').tolerance
  const seconds = typeof st.seconds === 'number' ? st.seconds : st.seconds[s.body]
  if (seconds === undefined || s.jdTt === undefined || s.lon === undefined || st.lonDeg === undefined) throw new Error(`incomplete station ${JSON.stringify(s)}`)
  const kind: Kind = s.station === 'retrograde' ? 'stationRetro' : 'stationDirect'
  return around(`E13A-X ${s.body} ${s.station ?? ''} ${s.tt ?? ''}`, s.body as SynodicBody, kind, utOfTt(s.jdTt), seconds, {
    lon: { value: s.lon, tol: st.lonDeg },
  })
}

const geDerived = new Map<string, Derived>()
function geOf(id: string): Derived {
  const hit = geDerived.get(id)
  if (hit !== undefined) return hit
  const d = deriveElongation(vec<GeVector>(id))
  geDerived.set(id, d)
  return d
}

/** SU1-SWITCH's three parts, re-derived from its rows (§7.5). */
function switchParts(): Map<string, Expected> {
  const v = vec<SwitchVector>('SU1-SWITCH')
  const ek = rowsE(v.rows)
  // SWITCH-2: the station instant is E13A-X's (PAC-ME-2026, Me R 2026-02-26, its TT to 0.1 s)
  const stationRef = 'SU1-ST-PAC:Me:retrograde:2026-02-26'
  const stationTt = jdOfClock(pacStationOf(stationRef).tt ?? '', 0)
  const station = expectedOf(stationRef)
  const parts = new Map<string, Expected>()
  for (const p of v.expected) {
    let d: Derived
    if (p.id === 'SU1-SWITCH-1') d = derivedAt(v.rows, root60((x) => lagrange(ek, x) - 15, 2, 4.28))
    else if (p.id === 'SU1-SWITCH-2') d = derivedAt(v.rows, stationTt - rowJdTt((v.rows[0] as Row).date))
    else d = derivedAt(v.rows, root60((x) => lagrange(ek, x) - 12, 5, 7))
    expectDerived(d, p.id, p.tt, p.e, p.id === 'SU1-SWITCH-2' ? 6 : 9)
    if (p.id === 'SU1-SWITCH-1') parts.set(p.id, around(p.id, 'Me', 'asta', d.jdUt, p.tolerance?.seconds ?? NaN, { e: { value: p.e, tol: 1e-6 } }))
    else if (p.id === 'SU1-SWITCH-2') {
      // the udaya at the station: the instant and e of the E13A-X station, with its tolerances
      parts.set(p.id, { ...station, label: p.id, kind: 'udaya', e: { value: p.e, tol: p.tolerance?.e ?? NaN } })
    } else if (p.publishedBy !== undefined) {
      const am = expectedOf(p.publishedBy)
      expect(d.jdUt, `${p.id}: derived ${iso(d.jdUt)} in ${p.publishedBy}'s window`).toBeGreaterThanOrEqual(am.lo)
      expect(d.jdUt).toBeLessThan(am.hi)
      parts.set(p.id, { ...am, label: p.id })
    }
  }
  return parts
}

/**
 * A reference of a whole-cycle or window vector: "SU1-NAO-01", "SU1-AM-06.udaya", "SU1-GE-01",
 * "SU1-ST-PAC:Me:retrograde:2026-02-26", "SU1-SWITCH-1".
 */
function expectedOf(ref: string): Expected {
  if (/^SU1-NAO-(0\d|1[0-3])$/.test(ref)) {
    const v = vec<NaoVector>(ref)
    return around(ref, v.body, v.kind, jdOfJst(v.jst), v.tolerance.seconds)
  }
  const am = /^(SU1-AM-\d\d)\.(asta|udaya)$/.exec(ref)
  if (am !== null) {
    const v = vec<AmVector>(am[1] as string)
    const part = am[2] as 'asta' | 'udaya'
    const printed = jdOfIst(v[part].ist)
    const [lo, hi] = v.tolerance.window
    return { label: ref, body: v.body, kind: part, lo: printed + sec(lo), hi: printed + sec(hi), hiOpen: true, e: { value: v.orb, tol: 1e-6, abs: true } }
  }
  if (/^SU1-GE-0\d$/.test(ref)) {
    const v = vec<GeVector>(ref)
    const d = geOf(ref)
    return around(ref, v.body, v.kind, d.jdUt, v.tolerance.seconds, { e: { value: d.e, tol: v.tolerance.e } })
  }
  if (ref.startsWith('SU1-ST-PAC:')) return { ...pacStation(pacStationOf(ref)), label: ref }
  if (/^SU1-SWITCH-\d$/.test(ref)) {
    const x = switchParts().get(ref)
    if (x === undefined) throw new Error(`no ${ref}`)
    return x
  }
  throw new Error(`unknown reference ${ref}`)
}

const cycleOf = (body: SynodicBody, jdUt: number, settings: CalcSettings = DEFAULT_CALC_SETTINGS): SynodicCycle =>
  synodicCycle({ input: ANY_CHART, settings, body, jdUt })

const inWindow = (t: number, x: Expected): boolean => t >= x.lo && (x.hiOpen ? t < x.hi : t <= x.hi)

/** The one event of `events` matching `x` (kind and instant window), with its e and λ checked. */
function matchIn(events: readonly SynodicEvent[], x: Expected): SynodicEvent {
  const hits = events.filter((ev) => ev.kind === x.kind && inWindow(ev.jdUt, x))
  const near = events.filter((ev) => ev.kind === x.kind).map((ev) => iso(ev.jdUt))
  expect(hits.length, `${x.label}: one ${x.kind} in [${iso(x.lo)}, ${iso(x.hi)}]; SU1 has ${near.join(', ')}`).toBe(1)
  const ev = hits[0] as SynodicEvent
  if (x.e !== undefined) {
    const got = x.e.abs === true ? Math.abs(ev.e) : ev.e
    expect(Math.abs(got - x.e.value), `${x.label}: e ${ev.e} against ${x.e.abs === true ? '±' : ''}${x.e.value}`).toBeLessThanOrEqual(x.e.tol)
  }
  if (x.lon !== undefined) expect(Math.abs(signedDiff(ev.lon, x.lon.value)), `${x.label}: λ ${ev.lon} against ${x.lon.value}`).toBeLessThanOrEqual(x.lon.tol)
  return ev
}

/** The replies covering x's window (one, or two when a cycle boundary lies in it) and the event matching x. */
function find(x: Expected, settings: CalcSettings = DEFAULT_CALC_SETTINGS): { event: SynodicEvent; cycle: SynodicCycle } {
  const a = cycleOf(x.body, x.lo, settings)
  const cycles = x.hi < a.end ? [a] : [a, cycleOf(x.body, x.hi, settings)]
  const event = matchIn(
    cycles.flatMap((c) => c.events),
    x,
  )
  const cycle = cycles.find((c) => c.events.includes(event)) as SynodicCycle
  return { event, cycle }
}

/** An arc end named by a reference: the cycle's `start` / `end`, or the instant of the event matching the reference. */
function arcEnd(cycle: SynodicCycle, ref: string, named: Record<string, number> = {}): number {
  if (ref === 'start') return cycle.start
  if (ref === 'end') return cycle.end
  const n = named[ref]
  if (n !== undefined) return n
  return matchIn(cycle.events, expectedOf(ref)).jdUt
}

function expectArc(cycle: SynodicCycle, i: number, a: ArcRef, named: Record<string, number> = {}): void {
  const arc = cycle.arcs[i]
  expect(arc, `arc ${i}`).toBeDefined()
  if (arc === undefined) return
  expect(arc.kind, `arc ${i} kind`).toBe(a.kind)
  expect(arc.t0, `arc ${i} t0 = ${a.t0}`).toBe(arcEnd(cycle, a.t0, named))
  expect(arc.t1, `arc ${i} t1 = ${a.t1}`).toBe(arcEnd(cycle, a.t1, named))
  if (a.clipStart !== undefined) expect(arc.clipStart, `arc ${i} clipStart`).toBe(a.clipStart)
  if (a.clipEnd !== undefined) expect(arc.clipEnd, `arc ${i} clipEnd`).toBe(a.clipEnd)
}

const withoutLegAt = (c: SynodicCycle): Omit<SynodicCycle, 'legAt'> => {
  const { legAt: _legAt, ...rest } = c
  return rest
}

// ---------------------------------------------------------------------------------------------------------------

describe('IR-SU §7.1 conjunctions and oppositions (NAO-PH, NAO-MP)', () => {
  for (const id of idsMatching(/^SU1-NAO-(0\d|1[0-3])$/)) {
    const v = vec<NaoVector>(id)
    it(`${id} ${v.body} ${v.kind} ${v.jst} JST ±${v.tolerance.seconds} s`, () => {
      const { event, cycle } = find(expectedOf(id))
      // §2.5: e is 0 (abs(e) 180 at an opposition) within |r|·1 ms, r the geocentric rate at the event, plus 1e-12°
      const G = DEFAULT_CALC_SETTINGS
      const r = siderealPosition(event.jdUt, v.body, G, null).speedLon - siderealPosition(event.jdUt, 'Su', G, null).speedLon
      const off = v.kind === 'opposition' ? 180 - Math.abs(event.e) : Math.abs(event.e)
      expect(off, `e at ${event.kind}`).toBeLessThanOrEqual(Math.abs(r) * ONE_MS_DAYS + 1e-12)
      const startKind = v.body === 'Me' || v.body === 'Ve' ? 'conjSup' : 'conj'
      if (v.kind === startKind) expect(cycle.start, 'a start-kind conjunction begins its cycle').toBe(event.jdUt)
    })
  }

  const moon = vec<NaoMoonVector>('SU1-NAO-14')
  it(`SU1-NAO-14: the ${moon.conj.length} new moons and ${moon.opposition.length} full moons of 2026, ±${moon.tolerance.seconds} s, and no others`, () => {
    const t0 = jdOfUtc('2026-01-01T00:00:00Z')
    const t1 = jdOfUtc('2027-01-01T00:00:00Z')
    const events: SynodicEvent[] = []
    for (let c = cycleOf('Mo', t0); c.start < t1; c = cycleOf('Mo', c.end)) events.push(...c.events.filter((x) => x.jdUt >= t0 && x.jdUt < t1))
    for (const kind of ['conj', 'opposition'] as const) {
      const printed = moon[kind]
      const found = events.filter((x) => x.kind === kind)
      expect(found.length, `${kind} in 2026`).toBe(printed.length)
      printed.forEach((jst) => matchIn(found, around(`SU1-NAO-14 ${kind} ${jst} JST`, 'Mo', kind, jdOfJst(jst), moon.tolerance.seconds)))
    }
  })

  it("the tolerance is the rounded minute (±30 s, inferred from the instants) plus 5 s for the almanac's ephemeris and ΔT", () => {
    const ids = idsMatching(/^SU1-NAO-\d\d$/)
    expect(ids.length).toBe(14)
    for (const id of ids) expect(vec<NaoVector | NaoMoonVector>(id).tolerance.seconds, id).toBe(30 + 5)
    // NAO rounds, it does not truncate: SU1's instants fall on both sides of the printed minute (within ±35 s, above)
    const offsets = idsMatching(/^SU1-NAO-(0\d|1[0-3])$/).map((id) => {
      const x = expectedOf(id)
      return find(x).event.jdUt - (x.lo + x.hi) / 2
    })
    expect(offsets.some((d) => d < 0) && offsets.some((d) => d > 0), 'instants before and after the printed minute').toBe(true)
  })
})

describe('IR-SU §7.2 stations (E13A-X)', () => {
  const pac = vec<StationsVector>('SU1-ST-PAC')
  it("SU1-ST-PAC is derived: PAC-NL26 prints no station instants, and its working quotes E13A-X's", () => {
    expect(pac.provenance).toBe('derived')
    for (const id of pac.stationsFrom.vectors) expect(pac.working, `${id}.obtained`).toContain(e13aVector(id).obtained)
  })

  for (const body of ['Me', 'Ve', 'Ju', 'Sa'] as const) {
    it(`SU1-ST-PAC ${body}: every PAC-NL26 station of 2026 (E13A-X) and no other`, () => {
      const expected = e13aVector(STATION_VECTOR[body] ?? '').expected.events.filter((x) => x.kind === 'station').map(pacStation)
      const t0 = jdOfUtc('2026-01-01T00:00:00Z')
      const t1 = jdOfUtc('2027-01-01T00:00:00Z')
      const stations: SynodicEvent[] = []
      for (let c = cycleOf(body, t0); c.start < t1; c = cycleOf(body, c.end)) {
        stations.push(...c.events.filter((x) => (x.kind === 'stationRetro' || x.kind === 'stationDirect') && x.jdUt >= t0 && x.jdUt < t1))
      }
      expect(stations.length, `${body} stations in 2026`).toBe(expected.length)
      expected.forEach((x) => matchIn(stations, x))
    })
  }

  const vaya = vec<StationsVector>('SU1-ST-VAYA')
  it(`SU1-ST-VAYA: VAYA's Saturn stations 2022–2030 ±${String(vaya.tolerance.seconds)} s`, () => {
    const seconds = vaya.tolerance.seconds
    if (typeof seconds !== 'number') throw new Error('SU1-ST-VAYA: one tolerance')
    const list = vaya.stationsFrom.vectors.flatMap((id) => e13aVector(id).expected.events)
    expect(list.length).toBeGreaterThan(0)
    for (const s of list) {
      if (s.utc === undefined) throw new Error(`VAYA station without utc: ${JSON.stringify(s)}`)
      const kind: Kind = s.station === 'retrograde' ? 'stationRetro' : 'stationDirect'
      find(around(`VAYA Sa ${s.station ?? ''} ${s.utc}`, 'Sa', kind, jdOfUtc(s.utc), seconds))
    }
  })
})

describe('IR-SU §7.3 greatest elongations in longitude (derived from PAC-NL26)', () => {
  for (const id of idsMatching(/^SU1-GE-0\d$/)) {
    const v = vec<GeVector>(id)
    it(`${id} ${v.body} ${v.kind}: re-derived from the rows, then SU1 within ±${v.tolerance.seconds} s and e ±${v.tolerance.e}`, () => {
      rowsE(v.rows).forEach((e, k) => expect(Math.abs(e - (v.expected.ek[k] ?? NaN)), `${id} e_${k}`).toBeLessThanOrEqual(5e-7 + 1e-12))
      const d = geOf(id)
      expectDerived(d, id, v.expected.tt, v.expected.e, 6)
      find(expectedOf(id))
    })
  }

  it('the time tolerance is ±30 s (Me) and ±60 s (Ve): about three and four times the largest |derived − check|', () => {
    const ids = idsMatching(/^SU1-GE-0\d$/)
    expect(ids.length).toBe(8)
    for (const id of ids) {
      const v = vec<GeVector>(id)
      expect(v.tolerance.seconds, id).toBe(v.body === 'Me' ? 30 : 60)
      expect(v.tolerance.e, id).toBe(3e-5)
    }
  })
})

describe('IR-SU §7.4 combustion entry and exit (AM-COMB) and SU3 orbs', () => {
  for (const id of idsMatching(/^SU1-AM-\d\d$/)) {
    const v = vec<AmVector>(id)
    it(`${id} ${v.body} orb ${v.orb}${v.retrograde ? ' (R)' : ''}: asta ${v.asta.ist} and udaya ${v.udaya.ist} IST in [−5 s, +65 s)`, () => {
      for (const part of ['asta', 'udaya'] as const) {
        const { event, cycle } = find(expectedOf(`${id}.${part}`))
        const vakra = cycle.arcs.some((a) => a.kind === 'vakra' && a.t0 <= event.jdUt && event.jdUt < a.t1)
        expect(vakra, `${id}.${part}: retrograde at ${iso(event.jdUt)}`).toBe(v.retrograde)
        const orbs = combustionOrbs(v.body, DEFAULT_CALC_SETTINGS)
        expect(v.retrograde ? orbs.retrograde : orbs.direct, `${id}: the orb of the motion`).toBe(v.orb)
      }
    })
  }

  const orbs = vec<OrbsVector>('SU3-AM-ORBS')
  it('SU3-AM-ORBS holds exactly the seven numbers AM-COMB prints (its citation), no inferred retrograde orb', () => {
    const printed: OrbsVector['expected'] = {}
    const citation = FIXTURE.sources['AM-COMB']?.citation ?? ''
    for (const m of citation.matchAll(/\b(Ma|Me|Ju|Ve|Sa) (\d+)(?: \((\d+) retrograde\))?/g)) {
      const [, p = '', direct, retrograde] = m
      printed[p] = retrograde === undefined ? { direct: Number(direct) } : { direct: Number(direct), retrograde: Number(retrograde) }
    }
    expect(Object.keys(printed).sort()).toEqual(['Ju', 'Ma', 'Me', 'Sa', 'Ve'])
    expect(orbs.expected).toEqual(printed)
  })
  it('SU3-AM-ORBS: combustionOrbs under the defaults gives the printed orbs', () => {
    for (const [p, expected] of Object.entries(orbs.expected)) {
      const got = combustionOrbs(p as SynodicBody, DEFAULT_CALC_SETTINGS)
      expect(expected.retrograde === undefined ? { direct: got.direct } : got, p).toEqual(expected)
    }
  })
})

describe('IR-SU §7.5 the orb switch at a station (derived)', () => {
  const v = vec<SwitchVector>('SU1-SWITCH')
  it('SU1-SWITCH: asta, then stationRetro and udaya at one instant, then asta; the two asta arcs', () => {
    rowsE(v.rows).forEach((e, k) => expect(Math.abs(e - (v.ek[k] ?? NaN)), `e_${k}`).toBeLessThanOrEqual(5e-7 + 1e-12))
    const settings = mergeCalcSettings(v.settings)
    const parts = switchParts()
    const one = parts.get('SU1-SWITCH-1')
    const two = parts.get('SU1-SWITCH-2')
    const three = parts.get('SU1-SWITCH-3')
    if (one === undefined || two === undefined || three === undefined) throw new Error('SU1-SWITCH: three parts')
    const cycle = cycleOf('Me', one.lo, settings)
    const asta1 = matchIn(cycle.events, one)
    const udaya = matchIn(cycle.events, two)
    const station = matchIn(cycle.events, expectedOf('SU1-ST-PAC:Me:retrograde:2026-02-26'))
    const asta2 = matchIn(cycle.events, three)
    expect(udaya.jdUt, 'the udaya is at the station, bit for bit').toBe(station.jdUt)
    const i = cycle.events.indexOf(station)
    expect(cycle.events[i + 1], 'stationRetro, then udaya (§2.5)').toBe(udaya)
    expect(cycle.events.indexOf(asta1)).toBeLessThan(i)
    expect(cycle.events.indexOf(asta2)).toBeGreaterThan(i + 1)
    const named = { 'SU1-SWITCH-1': asta1.jdUt, 'SU1-SWITCH-2': udaya.jdUt, 'SU1-SWITCH-3': asta2.jdUt }
    for (const a of v.arcs) {
      const t0 = arcEnd(cycle, a.t0, named)
      const t1 = arcEnd(cycle, a.t1, named)
      const arc = cycle.arcs.find((x) => x.kind === a.kind && x.t0 === t0)
      expect(arc, `${a.kind} arc from ${a.t0}`).toBeDefined()
      expect(arc?.t1, `${a.kind} arc ${a.t0} … ${a.t1}`).toBe(t1)
      expect([arc?.clipStart, arc?.clipEnd]).toEqual([false, false])
    }
    // the defaults (Me 14 / 12): only SU1-SWITCH-3 and the second arc
    const plain = cycleOf('Me', one.lo)
    const flips = plain.events.filter((x) => (x.kind === 'asta' || x.kind === 'udaya') && x.jdUt >= one.lo && x.jdUt <= three.hi)
    expect(flips.map((x) => x.kind), 'with the default orbs').toEqual(['asta'])
    matchIn(flips, three)
    expect(plain.arcs.filter((x) => x.kind === 'asta' && x.t0 < asta2.jdUt && x.t1 > one.lo), 'no asta arc before SU1-SWITCH-3').toEqual([])
  })
})

describe('IR-SU §7.6 whole cycles', () => {
  const me = vec<MeCycleVector>('SU1-ME-2026A')
  it('SU1-ME-2026A: three requests, one reply; ids, legs, sweeps and arcs (§2.10)', () => {
    const replies = me.requests.map((r) => cycleOf('Me', jdOfUtc(r.ut)))
    replies.forEach((c, i) => expect(c.legAt, `legAt at ${me.requests[i]?.ut ?? ''}`).toBe(me.requests[i]?.legAt))
    const [c, ...others] = replies
    if (c === undefined) throw new Error('no request')
    for (const o of others) expect(withoutLegAt(o)).toStrictEqual(withoutLegAt(c))
    expect(c.start, 'start = SU1-NAO-01').toBe(matchIn(c.events, expectedOf(me.start)).jdUt)
    const next = cycleOf('Me', c.end)
    expect(next.start, 'the next cycle starts at end, bit for bit').toBe(c.end)
    expect(matchIn(next.events, expectedOf(me.end)).jdUt, 'end = SU1-NAO-03').toBe(c.end)
    expect(c.events.map((x) => x.id)).toEqual(me.events.map((x) => x.id))
    me.events.forEach((x, i) => expect(matchIn(c.events, expectedOf(x.from)), `${x.id ?? ''} from ${x.from}`).toBe(c.events[i]))
    expect(c.legs.map((l) => [l.leg, l.sense])).toEqual(me.legs.map((l) => [l.leg, l.sense]))
    me.legs.forEach((l, i) => expect(Math.abs((c.legs[i]?.sweep ?? NaN) - l.sweep), `sweep ${i}`).toBeLessThanOrEqual(me.sweepTolerance))
    expect(c.legs[0]?.t1).toBe(c.events.find((x) => x.kind === 'maxElongEast')?.jdUt)
    expect(c.legs[1]?.t1).toBe(c.events.find((x) => x.kind === 'maxElongWest')?.jdUt)
    expect(c.arcs.length, 'arcs').toBe(me.arcs.length)
    me.arcs.forEach((a, i) => expectArc(c, i, a))
  })

  const ve = vec<VeCycleVector>('SU1-VE-2026')
  it('SU1-VE-2026: the first nine events and the first arc of the Venus cycle from SU1-NAO-07', () => {
    const conj = expectedOf(ve.start)
    const c = cycleOf('Ve', conj.hi + 1)
    expect(c.start, 'start = SU1-NAO-07').toBe(matchIn(c.events, conj).jdUt)
    expect(c.events.slice(0, ve.events.length).map((x) => x.kind)).toEqual(ve.events.map((x) => x.kind))
    ve.events.forEach((x, i) => expect(matchIn(c.events, expectedOf(x.from)), x.from).toBe(c.events[i]))
    expectArc(c, 0, ve.firstArc)
  })

  const mo = vec<MoonCycleVector>('SU1-MO-2026-11')
  it('SU1-MO-2026-11: the lunation from the new moon of 2026-11-09 (NAO-MP and PAC-NL26)', () => {
    const naoMoon = vec<NaoMoonVector>('SU1-NAO-14')
    const tol = naoMoon.tolerance.seconds
    for (const jst of [mo.start.jst, mo.end.jst]) expect(naoMoon.conj, `${jst} is a SU1-NAO-14 new moon`).toContain(jst)
    expect(naoMoon.opposition).toContain(mo.opposition.jst)
    const udaya = deriveCrossing(mo.udaya.rows, mo.udaya.e)
    expectDerived(udaya, 'udaya', mo.udaya.tt, mo.udaya.e, 9)
    const asta = deriveCrossing(mo.asta.rows, mo.asta.e)
    expectDerived(asta, 'asta', mo.asta.tt, mo.asta.e, 9)

    const c = cycleOf('Mo', jdOfJst(mo.start.jst) + 1)
    expect(c.events.map((x) => x.kind)).toEqual(['conj', 'udaya', 'opposition', 'asta'])
    expect(c.start).toBe(matchIn(c.events, around('start', 'Mo', 'conj', jdOfJst(mo.start.jst), tol)).jdUt)
    const u = matchIn(c.events, around('udaya', 'Mo', 'udaya', udaya.jdUt, mo.udaya.tolerance.seconds, { e: { value: mo.udaya.e, tol: 1e-6 } }))
    matchIn(c.events, around('opposition', 'Mo', 'opposition', jdOfJst(mo.opposition.jst), tol))
    const a = matchIn(c.events, around('asta', 'Mo', 'asta', asta.jdUt, mo.asta.tolerance.seconds, { e: { value: mo.asta.e, tol: 1e-6 } }))
    const next = cycleOf('Mo', c.end)
    expect(next.start).toBe(c.end)
    matchIn(next.events, around('end', 'Mo', 'conj', jdOfJst(mo.end.jst), tol))
    expect(c.legs.map((l) => [l.leg, l.sense])).toEqual(mo.legs.map((l) => [l.leg, l.sense]))
    expect(Math.abs((c.legs[0]?.sweep ?? NaN) - (mo.legs[0]?.sweep ?? NaN)), 'sweep').toBeLessThanOrEqual(mo.sweepTolerance)
    expect(c.legAt).toBe(mo.legAt)
    expect(c.arcs.length).toBe(mo.arcs.length)
    mo.arcs.forEach((arc, i) => expectArc(c, i, arc, { udaya: u.jdUt, asta: a.jdUt }))
  })

  const ju = vec<JuCycleVector>('SU1-JU-2026')
  it('SU1-JU-2026: the Jupiter cycle ending at SU1-NAO-11', () => {
    const c = cycleOf('Ju', jdOfUtc('2026-03-01T00:00:00Z'))
    const from2026 = c.events.filter((x) => x.jdUt >= jdOfUtc('2026-01-01T00:00:00Z'))
    expect(from2026.map((x) => x.kind)).toEqual(ju.eventsFrom2026.map((x) => x.kind))
    ju.eventsFrom2026.forEach((x, i) => expect(matchIn(c.events, expectedOf(x.from)), x.from).toBe(from2026[i]))
    const next = cycleOf('Ju', c.end)
    expect(next.start).toBe(c.end)
    matchIn(next.events, expectedOf(ju.end))
    expectArc(c, c.arcs.length - 1, ju.lastArc)
    expect(c.legs.map((l) => [l.leg, l.sense])).toEqual([[ju.leg, ju.sense]])
    expect(c.legAt).toBeNull()
  })

  const sa = vec<SaCycleVector>('SU1-SA-2026')
  it('SU1-SA-2026: the Saturn cycle from SU1-NAO-12 and the one before it', () => {
    const conj = expectedOf(sa.previousCycle.end)
    const c = cycleOf('Sa', conj.hi + 1)
    expect(c.events.slice(0, sa.events.length).map((x) => x.kind)).toEqual(sa.events.map((x) => x.kind))
    sa.events.forEach((x, i) => expect(matchIn(c.events, expectedOf(x.from)), x.from).toBe(c.events[i]))
    const before = cycleOf('Sa', conj.lo - 1)
    expect(before.end, 'the cycle before ends where this one starts').toBe(c.start)
    expect(before.events.at(-1), 'its last event').toBe(matchIn(before.events, expectedOf(sa.previousCycle.lastEvent.from)))
    for (const x of [c, before]) expect(x.legs.map((l) => [l.leg, l.sense])).toEqual([[sa.leg, sa.sense]])
  })

  const ma = vec<MaCycleVector>('SU1-MA-2026')
  it('SU1-MA-2026: the Mars cycle from SU1-NAO-09 and the one before it', () => {
    const conj = expectedOf(ma.cycleFrom)
    const c = cycleOf('Ma', conj.hi + 1)
    expect(c.start).toBe(matchIn(c.events, conj).jdUt)
    expect(c.events[1], 'second event').toBe(matchIn(c.events, expectedOf(ma.secondEvent.from)))
    const before = cycleOf('Ma', conj.lo - 1)
    expect(before.end).toBe(c.start)
    expect(before.events.at(-1), 'its last event').toBe(matchIn(before.events, expectedOf(ma.previousCycle.lastEvent.from)))
    expectArc(before, before.arcs.length - 1, ma.previousCycle.lastArc)
    for (const x of [c, before]) expect(x.legs.map((l) => [l.leg, l.sense])).toEqual([[ma.leg, ma.sense]])
  })
})

describe('IR-SU §7.7 contrasts (asserted false: the stated differences hold)', () => {
  const ge = vec<GeContrastVector>('SU1-CX-NAO-GE')
  it('SU1-CX-NAO-GE: NAO greatest angular distance against SU1 greatest elongation in longitude', () => {
    for (const item of ge.items) {
      // SU1's side is the derived greatest elongation the item names, with that vector's tolerances (§7.3)
      const su1 = expectedOf(item.su1.from)
      expect([su1.body, su1.kind], item.su1.from).toEqual([item.body, item.kind])
      const { event } = find(su1)
      const nao = jdOfJst(item.nao.jst.replace(/ (\d{2})h$/, ' $1:00'))
      const [deg = NaN, min = NaN] = (/^(\d+)°(\d+)′$/.exec(item.nao.value) ?? []).slice(1).map(Number)
      const value = deg + min / 60
      const hours = Math.abs(event.jdUt - nao) * 24
      // NAO prints the hour (±0.5 h) and the arcminute: the instants differ by more than that, by up to about 8 h
      expect(hours, `${item.nao.jst}: hours from SU1`).toBeGreaterThan(0.5)
      expect(hours).toBeLessThanOrEqual(8.5)
      // the angular distance includes the latitude, so it is at least |e|; by up to about 0.16°
      expect(value + 1 / 60, `${item.nao.value} against |e| ${Math.abs(event.e)}`).toBeGreaterThan(Math.abs(event.e))
      expect(value - Math.abs(event.e)).toBeLessThanOrEqual(0.16 + 1 / 60)
    }
  })

  const ra = vec<RaContrastVector>('SU1-CX-NAO-RA')
  it('SU1-CX-NAO-RA: NAO stations in right ascension are not SU1 stations in sidereal longitude', () => {
    for (const item of ra.items) {
      const station = expectedOf(item.su1.from)
      expect([station.body, station.kind], item.su1.from).toEqual([item.body, item.kind])
      const { event } = find(station)
      // more than an hour apart: far outside both the minute NAO prints and the stations' tolerance
      expect(Math.abs(event.jdUt - jdOfJst(item.nao.jst)) * 24, `${item.body} ${item.kind}`).toBeGreaterThan(1)
    }
  })

  const drik = vec<DrikContrastVector>('SU1-CX-DRIK')
  it("SU1-CX-DRIK: Drik's observed asta is at |e| far inside Venus's orb; SU1's spans contain Drik's", () => {
    const eAt = (t: number): number => signedDiff(siderealPosition(t, 'Ve', DEFAULT_CALC_SETTINGS).lon, siderealPosition(t, 'Su', DEFAULT_CALC_SETTINGS).lon)
    const orbs = combustionOrbs('Ve', DEFAULT_CALC_SETTINGS)
    for (const item of drik.items) {
      // only Drik's published instants are expected values; the |e| there is a check (the record's `check`)
      expect(Object.keys(item), `Drik's ${item.ist}: published fields only`).toEqual(['kind', 'ist'])
      const t = jdOfIst(item.ist)
      expect(Math.abs(eAt(t)), `|e| at Drik's ${item.kind} ${item.ist}: not the orb of the rule`).toBeLessThan(Math.min(orbs.direct, orbs.retrograde) - 1)
    }
    const combustAt = (t: number): boolean => cycleOf('Ve', t).arcs.some((x) => x.kind === 'asta' && x.t0 <= t && t < x.t1)
    const pairs: { asta: SynodicEvent; udaya: SynodicEvent }[] = []
    for (let i = 0; i + 1 < drik.items.length; i += 2) {
      const a = drik.items[i]
      const u = drik.items[i + 1]
      if (a === undefined || u === undefined) throw new Error('SU1-CX-DRIK: asta and udaya in pairs')
      expect([a.kind, u.kind]).toEqual(['asta', 'udaya'])
      const ta = jdOfIst(a.ist)
      const tu = jdOfIst(u.ist)
      // SU1's span holds Drik's: combust at both instants, with no udaya between them
      expect([combustAt(ta), combustAt(tu)], `SU1 combust at Drik's ${a.ist} and ${u.ist}`).toEqual([true, true])
      const events = [...cycleOf('Ve', ta).events, ...cycleOf('Ve', tu).events]
      expect(events.filter((x) => x.kind === 'udaya' && ta < x.jdUt && x.jdUt < tu), 'no udaya between').toEqual([])
      const asta = events.filter((x) => x.kind === 'asta' && x.jdUt <= ta).at(-1)
      const udaya = events.find((x) => x.kind === 'udaya' && x.jdUt > tu)
      if (asta === undefined || udaya === undefined) throw new Error(`SU1-CX-DRIK: SU1's span around ${a.ist}`)
      expect(ta - asta.jdUt, "SU1's asta is more than a day before Drik's").toBeGreaterThan(1)
      expect(udaya.jdUt - tu, "SU1's udaya is more than a day after Drik's").toBeGreaterThan(1)
      pairs.push({ asta, udaya })
    }
    // SU1's span around Drik's 2025-12-11 … 2026-02-01 is AM-COMB's (SU1-AM-02)
    expect(pairs[1]?.asta).toStrictEqual(find(expectedOf(drik.su1.asta)).event)
    expect(pairs[1]?.udaya).toStrictEqual(find(expectedOf(drik.su1.udaya)).event)
  })
})

describe('IR-SU §7.8 the birth-day window (§4)', () => {
  const birthWindow = (v: UnknownTimeVector): { U0: number; U1: number } => {
    const [y = NaN, m = NaN, d = NaN] = v.birth.date.split('-').map(Number)
    const input: ChartInput = {
      name: v.id,
      dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 },
      place: { ...ANY_CHART.place, tz: v.birth.tz },
      timeMode: 'zone',
      timeKnown: false,
    }
    const w = computeChart(input, DEFAULT_CALC_SETTINGS).unknownTime?.window
    if (w === undefined) throw new Error(`${v.id}: no unknown-time window`)
    // [D 00:00 IST, D+1 00:00 IST), civil (UTC) instants as JD UT (UT1): |UT1 − UTC| < 0.9 s
    const d0 = jdOfIst(`${v.birth.date} 00:00`)
    expect(Math.abs(w.start - d0) * DAY_S, 'U0 = D 00:00 IST').toBeLessThan(0.9)
    expect(Math.abs(w.end - (d0 + 1)) * DAY_S, 'U1 = D+1 00:00 IST').toBeLessThan(0.9)
    return { U0: w.start, U1: w.end }
  }
  /** A lane change of the day: the instant of a leg boundary inside the window and the lane from it on. */
  interface LaneChange {
    t: number
    to: Lane
  }
  /**
   * §4 items 1–4: the replies S16 asks for, the C / R change times of the day, and the lane over the day: the lane at
   * U0 and every boundary inside the window between two legs of A and B (in time order) whose lane or sense differs.
   */
  const day = (
    body: SynodicBody,
    U0: number,
    U1: number,
    settings: CalcSettings,
  ): { replies: SynodicCycle[]; changes: SynodicEvent[]; atU0: Lane; laneChanges: LaneChange[] } => {
    const A = cycleOf(body, U0, settings)
    const replies = A.end < U1 ? [A, cycleOf(body, U1, settings)] : [A]
    const kinds: readonly Kind[] = ['stationRetro', 'stationDirect', 'asta', 'udaya']
    const changes = replies.flatMap((c) => c.events).filter((x) => kinds.includes(x.kind) && U0 < x.jdUt && x.jdUt < U1)
    const legs = replies.flatMap((c) => c.legs).filter((l) => l.t0 < U1 && l.t1 > U0)
    const lane = (l: SynodicCycle['legs'][number]): Lane => ({ leg: l.leg, sense: l.sense })
    const first = legs[0]
    if (first === undefined) throw new Error('no leg meets the window')
    expect(first.leg, 'the leg at U0 is A.legAt').toBe(A.legAt)
    const laneChanges: LaneChange[] = []
    legs.forEach((l, i) => {
      const before = legs[i - 1]
      if (before !== undefined && (before.leg !== l.leg || before.sense !== l.sense)) laneChanges.push({ t: l.t0, to: lane(l) })
    })
    return { replies, changes, atU0: lane(first), laneChanges }
  }
  const expectChanges = (changes: SynodicEvent[], expected: { kind: Kind; from: string }[]): void => {
    expect(changes.map((x) => x.kind)).toEqual(expected.map((x) => x.kind))
    expected.forEach((x, i) => {
      const want = expectedOf(x.from)
      expect(want.kind, x.from).toBe(x.kind)
      expect(matchIn(changes, want), `${x.kind} from ${x.from}`).toBe(changes[i])
    })
  }
  /**
   * §4 item 4: the lane at U0 and the lane changes are the vector's; each change is, bit for bit, the instant of a
   * maxElongEast or maxElongWest event of A or B inside the window, and those events are all the changes.
   */
  const expectLanes = (d: ReturnType<typeof day>, U0: number, U1: number, expected: UnknownTimeVector['lanes']): void => {
    expect(d.atU0, 'the lane at U0').toEqual(expected.atU0)
    const elongations = d.replies
      .flatMap((c) => c.events)
      .filter((x) => (x.kind === 'maxElongEast' || x.kind === 'maxElongWest') && U0 < x.jdUt && x.jdUt < U1)
    expect(d.laneChanges.map((x) => x.t), 'the lane changes are the greatest elongations in the window').toEqual(elongations.map((x) => x.jdUt))
    expect(elongations.map((x) => x.kind)).toEqual(expected.changes.map((x) => x.kind))
    expected.changes.forEach((x, i) => {
      expect(matchIn(elongations, expectedOf(x.from)), `${x.kind} from ${x.from}`).toBe(elongations[i])
      expect(d.laneChanges[i]?.to, `the lane from ${x.from}`).toEqual(x.to)
    })
    // §4.1: SU2's sense over [U0, U1] gives the same sense at U0 and the same changes, bit for bit, for each of SU1's
    // six grahas (SCOPE C3, C29; the Moon, Mars, Jupiter and Saturn never change)
    const body = d.replies[0]?.body
    if (body === undefined) throw new Error('no reply')
    const series = transitSeries({ input: ANY_CHART, settings: DEFAULT_CALC_SETTINGS, bodies: [body], startJdUt: U0, endJdUt: U1, elongation: true })
    const sense = series.elongation?.[0]?.sense
    expect(sense?.atStart, 'SU2: the sense at U0').toBe(expected.atU0.sense)
    expect(sense?.turns, 'SU2: the turns are the lane changes').toEqual(d.laneChanges.map((x) => ({ jdUt: x.t, sense: x.to.sense })))
  }

  const ut1 = vec<UnknownTimeVector>('SU1-UT-1')
  it('SU1-UT-1: one request; the station is the one change (and asta, station, udaya with Me 15 / 12); the near lane all day', () => {
    const { U0, U1 } = birthWindow(ut1)
    const plain = day(ut1.body, U0, U1, DEFAULT_CALC_SETTINGS)
    expect(plain.replies.length, 'requests').toBe(ut1.requests)
    expectChanges(plain.changes, ut1.changes)
    expectLanes(plain, U0, U1, ut1.lanes)
    const A = plain.replies[0] as SynodicCycle
    expect(A.arcs.filter((x) => x.kind === 'asta' && x.t0 < U1 && x.t1 > U0), 'C false all day').toEqual([])
    if (ut1.withSwitchOrbs === undefined) throw new Error('SU1-UT-1: withSwitchOrbs')
    const sw = day(ut1.body, U0, U1, mergeCalcSettings(ut1.withSwitchOrbs.settings))
    expect(sw.replies.length).toBe(ut1.requests)
    expectChanges(sw.changes, ut1.withSwitchOrbs.changes)
  })

  const ut2 = vec<UnknownTimeVector>('SU1-UT-2')
  it('SU1-UT-2: two requests; no change; C combust all day; one leg (null, east) in both cycles', () => {
    const { U0, U1 } = birthWindow(ut2)
    const d = day(ut2.body, U0, U1, DEFAULT_CALC_SETTINGS)
    const { replies, changes } = d
    expect(replies.length, 'requests').toBe(ut2.requests)
    expectLanes(d, U0, U1, ut2.lanes)
    const [A, B] = replies
    if (A === undefined || B === undefined || ut2.aEnd === undefined) throw new Error('SU1-UT-2: two replies')
    const naoMoon = vec<NaoMoonVector>(ut2.aEnd.from)
    expect(naoMoon.conj).toContain(ut2.aEnd.jst)
    expect(Math.abs(A.end - jdOfJst(ut2.aEnd.jst)) * DAY_S, `A.end ${iso(A.end)}`).toBeLessThanOrEqual(naoMoon.tolerance.seconds)
    expect(B.start, 'B.start = A.end').toBe(A.end)
    expect(B.events[0]?.id.split('.')[1], 'the ids of A and B differ in K').not.toBe(A.events[0]?.id.split('.')[1])
    expectChanges(changes, ut2.changes)
    const last = A.arcs.at(-1)
    const first = B.arcs[0]
    expect(last?.kind === 'asta' && last.clipEnd && last.t0 < U0, 'A ends combust from before U0').toBe(true)
    expect(first?.kind === 'asta' && first.clipStart && first.t1 > U1, 'B starts combust until after U1').toBe(true)
  })

  const ut3 = vec<UnknownTimeVector>('SU1-UT-3')
  it('SU1-UT-3: one request; no C / R change; the lane and chevron change at GE-01 inside the day', () => {
    const { U0, U1 } = birthWindow(ut3)
    const d = day(ut3.body, U0, U1, DEFAULT_CALC_SETTINGS)
    expect(d.replies.length, 'requests').toBe(ut3.requests)
    expectChanges(d.changes, ut3.changes)
    expectLanes(d, U0, U1, ut3.lanes)
    const A = d.replies[0] as SynodicCycle
    // A.legAt alone is the value at U0: the lane at U1 differs, so it cannot stand for the day (R-K)
    expect(cycleOf(ut3.body, U1).legAt, 'the lane at U1').toBe(ut3.lanes.changes.at(-1)?.to.leg)
    expect(A.legAt).not.toBe(cycleOf(ut3.body, U1).legAt)
    expect(A.arcs.filter((x) => x.t0 < U1 && x.t1 > U0).map((x) => x.kind), 'neither combust nor retrograde in the day').toEqual([])
  })
})

describe('IR-SU.json', () => {
  it('every vector is published or derived, and every derived one states its working', () => {
    const hasWorking = (x: unknown): boolean =>
      typeof x === 'object' && x !== null && Object.entries(x).some(([k, v]) => (k === 'working' && typeof v === 'string' && v !== '') || hasWorking(v))
    for (const v of FIXTURE.vectors) {
      expect(['published', 'derived'], `${v.id}: provenance`).toContain(v.provenance)
      if (v.provenance === 'derived') expect(hasWorking(v), `${v.id}: its working`).toBe(true)
    }
  })

  it('a published record restates no derived value: the SU1 side of a contrast only names the vector it comes from', () => {
    // the values under every `su1` key of a published record are references that resolve to a vector of this file
    const refs = (x: unknown): unknown[] => (typeof x === 'object' && x !== null ? Object.values(x).flatMap(refs) : [x])
    for (const v of FIXTURE.vectors.filter((x) => x.provenance === 'published')) {
      const sides = [(v as { su1?: unknown }).su1, ...((v as { items?: { su1?: unknown }[] }).items ?? []).map((i) => i.su1)]
      for (const ref of sides.filter((x) => x !== undefined).flatMap(refs)) {
        expect(typeof ref, `${v.id}: ${JSON.stringify(ref)} is a reference`).toBe('string')
        expect(() => expectedOf(ref as string), `${v.id}: ${String(ref)} names a vector`).not.toThrow()
      }
    }
  })

  it('every vector is used', () => {
    expect(FIXTURE.vectors.map((v) => v.id).filter((id) => !used.has(id))).toEqual([])
  })
})
