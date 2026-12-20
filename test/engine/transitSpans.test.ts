/**
 * GO1 `transitSignSpans`, GO2 `gocaraAspectSpans`, GO3 `doubleTransitSpans` and GO5 `transitContacts`
 * (docs/spec/redesign/IR-GO.md §7.1): the invariants INV-GO1-1…3 and INV-GO5-1…3 against the transit ledger on the
 * three instrument states and the bench chart under four settings, INV-GO1-4 (window-start independence) at eight passages
 * of the Sun by δ Cnc under LAHIRI and TRUE_PUSHYA, two of Spica under TRUE_CITRA and one of ζ Psc under TRUE_REVATI,
 * the true node's stations at one passage of δ Cnc and one of ζ Psc, INV-GO5-4…6 (the departure, a graha's own passage
 * at birth, an edge touched at a station), GO2 and GO3 against independent forms of their rules, the external vectors of
 * §6 (test/fixtures/external/IR-GO.json) and their provenance classes, and the errors, the order of the checks and
 * cancellation of §2.1, §3.2, §4.2, §5.1 and §5.2, for direct callers and through main's handler.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { describe, expect, it } from 'vitest'
import { IPC } from '@shared/api'
import { SIGN_LORD } from '@shared/constants'
import type { CalcSettings, ChartInput, ChartResult, PlanetId, SignSpan, Span, TransitContact, TransitContacts, TransitLedger, TransitSignSpans } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeChart } from '@engine/chart'
import { ephemerisRange } from '@engine/ephemeris'
import { norm } from '@engine/math'
import { ONE_MS_DAYS, scanTransits, TRANSIT_MAX_WINDOW_DAYS, transitLedger, transitLedgerForChart, TransitError, type TransitScan } from '@engine/transits'
import {
  CONTACT_LOOKBACK_DAYS,
  doubleTransitSpans,
  gocaraAspectSpans,
  natalContactPoints,
  transitContacts,
  transitContactsAt,
  transitContactsFrom,
  transitSignSpans,
  TOUCH_BAND_DAYS,
  TOUCH_DROP_DAYS,
  type ContactPoint,
} from '@engine/transitSpans'
import { invokeHandler } from '../../src/main/handlers'
import { engineHandlers } from '../../src/main/handlers/engine'
import { initEphe, istDate, jdOfUtc, settingsOf, utOfTt } from '../transits/helpers'

// the invariant cases below read each chart's instant while the file is collected
initEphe()

// ---------------------------------------------------------------------------------------------------
// Fixtures, settings, helpers
// ---------------------------------------------------------------------------------------------------

interface Vector {
  id: string
  provenance: string
  request: Record<string, unknown>
  expected: unknown
  tolerance?: { seconds?: number }
  computed?: Record<string, unknown>
  [k: string]: unknown
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-GO.json'), 'utf8')) as { vectors: Vector[] }
const vec = (id: string): Vector => {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`no vector ${id}`)
  return v
}

const STATES = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput }>
const stateInput = (name: string): ChartInput => {
  const s = STATES[name]
  if (s === undefined) throw new Error(`no instrument state ${name}`)
  return s.input
}
const REFERENCE = stateInput('reference')
const UNKNOWN = stateInput('unknownTime')
const POLAR = stateInput('polar')
const BENCH = vec('V-GO-D-03').request['input'] as ChartInput
const INPUTS: Record<string, ChartInput> = { reference: REFERENCE, unknownTime: UNKNOWN, polar: POLAR, bench: BENCH }
const ANY: ChartInput = REFERENCE

const DEFAULT = settingsOf({})
const TRUE_FREE = settingsOf({ 'core.nodes.type': 'true', 'core.nodes.alwaysRetrograde': false })
const TOPO = settingsOf({ 'core.positions.topocentric': true })
const PUSHYA = settingsOf({ 'core.ayanamsa.mode': 'TRUE_PUSHYA' })
/** IR-GO §7.1 item 1: the four settings of the invariants. */
const SETTINGS: { name: string; s: CalcSettings }[] = [
  { name: 'default', s: DEFAULT },
  { name: 'true nodes, not always retrograde', s: TRUE_FREE },
  { name: 'topocentric', s: TOPO },
  { name: 'TRUE_PUSHYA', s: PUSHYA },
]
const MONTHS_36 = 1095.75
const NODES: readonly PlanetId[] = ['Ra', 'Ke']
const STARS: readonly PlanetId[] = ['Ma', 'Me', 'Ju', 'Ve', 'Sa']
const mod12 = (x: number): number => ((x % 12) + 12) % 12

const codeOf = (f: () => unknown): string => {
  try {
    f()
  } catch (e) {
    return (e as { code?: string }).code ?? `no code: ${String(e)}`
  }
  return 'no error'
}
const errorOf = (f: () => unknown): { code: string; message: string } => {
  try {
    f()
  } catch (e) {
    return { code: (e as { code?: string }).code ?? 'none', message: (e as Error).message }
  }
  throw new Error('no error')
}

/** The natal chart as the entries compute it (IR-GO §1). */
const chartCache = new Map<string, ChartResult>()
function natalOf(input: ChartInput, s: CalcSettings): ChartResult {
  const key = JSON.stringify([input, s])
  let c = chartCache.get(key)
  if (c === undefined) {
    c = computeChart(input, s, { sensitivity: false })
    chartCache.set(key, c)
  }
  return c
}

/** One invariant case: a chart state, a settings snapshot, its 36-month window from the chart's instant. */
interface InvCase {
  label: string
  input: ChartInput
  s: CalcSettings
  t0: number
  t1: number
}
/** V-GO-D-03 adds true nodes that are always retrograde to the bench chart's settings. */
const BENCH_SETTINGS = [
  ...SETTINGS,
  ...(vec('V-GO-D-03').request['settingsEach'] as Record<string, unknown>[])
    .map((p) => ({ name: `V-GO-D-03 ${JSON.stringify(p)}`, s: settingsOf(p) }))
    .filter((x) => !SETTINGS.some((y) => isDeepStrictEqual(y.s, x.s))),
]
const INV_CASES: InvCase[] = Object.entries(INPUTS).flatMap(([name, input]) =>
  (input === BENCH ? BENCH_SETTINGS : SETTINGS).map(({ name: sn, s }) => {
    const t0 = natalOf(input, s).time.jdUt
    return { label: `${name}, ${sn}`, input, s, t0, t1: t0 + MONTHS_36 }
  }),
)
const ledgerCache = new Map<InvCase, TransitLedger>()
const ledgerOf = (c: InvCase): TransitLedger => {
  let l = ledgerCache.get(c)
  if (l === undefined) {
    l = transitLedger(c.input, c.s, c.t0, c.t1)
    ledgerCache.set(c, l)
  }
  return l
}
const go1Cache = new Map<InvCase, TransitSignSpans>()
const go1Of = (c: InvCase): TransitSignSpans => {
  let g = go1Cache.get(c)
  if (g === undefined) {
    g = transitSignSpans({ input: c.input, settings: c.s, bodies: [...PLANET_IDS], startJdUt: c.t0, endJdUt: c.t1 })
    go1Cache.set(c, g)
  }
  return g
}
/** GO5 for the nine grahas against the natal Lagna and nine (the nine alone under an unknown time), over the case. */
const go5Cache = new Map<InvCase, TransitContacts>()
const go5Of = (c: InvCase): TransitContacts => {
  let r = go5Cache.get(c)
  if (r === undefined) {
    const natalPoints: (PlanetId | 'As')[] = c.input.timeKnown === false ? [...PLANET_IDS] : ['As', ...PLANET_IDS]
    r = transitContacts({ input: c.input, settings: c.s, bodies: [...PLANET_IDS], natalPoints, startJdUt: c.t0, endJdUt: c.t1 })
    go5Cache.set(c, r)
  }
  return r
}
const spansOf = (g: TransitSignSpans, body: PlanetId): { signs: SignSpan[]; vakra: Span[] } => {
  const e = g.spans.find((x) => x.body === body)
  if (e === undefined) throw new Error(`no spans for ${body}`)
  return e
}

/** IR-GO §3.1 written independently: the relation of a graha in `sign` to target T (1, the aspected house, or null). */
function relationOf(body: 'Ju' | 'Sa', sign: number, target: number): number | null {
  const offsets = body === 'Ju' ? [0, 4, 6, 8] : [0, 2, 6, 9]
  const k = mod12(target - sign)
  return offsets.includes(k) ? k + 1 : null
}

/** A fixture instant: 't0', 't1', a UT string (the vector's tolerance), {utc, seconds}, {tt, seconds} or {istDate}. */
type Instant = string | { utc: string; seconds: number } | { tt: string; seconds: number } | { istDate: string }
const jdOfTt = (tt: string): number => utOfTt(Date.parse(`${tt}Z`) / 86_400_000 + 2440587.5)
function expectInstant(actual: number, x: Instant, w: { t0: number; t1: number }, defaultSeconds: number | undefined, label: string): void {
  if (x === 't0') expect(actual, label).toBe(w.t0)
  else if (x === 't1') expect(actual, label).toBe(w.t1)
  else if (typeof x === 'string') {
    if (defaultSeconds === undefined) throw new Error(`${label}: no tolerance`)
    expect(Math.abs(actual - jdOfUtc(x)) * 86400, `${label} ${x}`).toBeLessThanOrEqual(defaultSeconds)
  } else if ('istDate' in x) expect(istDate(actual), label).toBe(x.istDate)
  else if ('utc' in x) expect(Math.abs(actual - jdOfUtc(x.utc)) * 86400, `${label} ${x.utc}`).toBeLessThanOrEqual(x.seconds)
  else expect(Math.abs(actual - jdOfTt(x.tt)) * 86400, `${label} ${x.tt} TT`).toBeLessThanOrEqual(x.seconds)
}
const windowOf = (v: Vector): { t0: number; t1: number } => {
  const w = v.request['window'] as [string, string]
  return { t0: jdOfUtc(w[0]), t1: jdOfUtc(w[1]) }
}
const settingsOfVector = (v: Vector, extra: Record<string, unknown> = {}): CalcSettings =>
  settingsOf({ ...(v.request['settings'] as Record<string, unknown>), ...extra })

/** IR-GO §5.2 step 6: instant, body (CANON), point (As, then CANON), point longitude. */
const POINT_ORDER: readonly (PlanetId | 'As')[] = ['As', ...PLANET_IDS]
function inContactOrder(cs: readonly TransitContact[]): boolean {
  return cs.every((c, i) => {
    if (i === 0) return true
    const p = cs[i - 1] as TransitContact
    const key = (x: TransitContact): number[] => [x.jdUt, PLANET_IDS.indexOf(x.body), POINT_ORDER.indexOf(x.point), x.pointLon]
    const a = key(p)
    const b = key(c)
    for (let k = 0; k < 4; k += 1) if ((a[k] as number) !== (b[k] as number)) return (a[k] as number) < (b[k] as number)
    return false
  })
}

/** IR-GO §5.2 steps 3–4: a crossing of arc(P) at P itself (11 → 0 direct, 0 → 11 retrograde). */
const atPointOf = (x: { from: number; to: number }): boolean => (x.from === 11 && x.to === 0) || (x.from === 0 && x.to === 11)

/**
 * IR-GO §5.2 step 5 (F2, F3): the departure in one scan from point `p` (classifier `i`), or undefined: when the body is
 * on P at t0 bit for bit, its first crossing at P after t0, if retrograde and before its next located station.
 */
function departureOf(sc: TransitScan, i: number, p: ContactPoint, t0: number): TransitScan['crossings'][number][number] | undefined {
  if (sc.initial.lon !== p.lon) return undefined
  const first = (sc.crossings[i] ?? []).find((x) => atPointOf(x) && x.jdUt > t0)
  const nextStation = sc.stations.find((h) => h.jdUt > t0)?.jdUt ?? Number.POSITIVE_INFINITY
  return first !== undefined && first.motion === 'retrograde' && first.jdUt < nextStation ? first : undefined
}

/** 1 s in days: INV-GO5-4's bound on the departure's delay after t0. */
const ONE_SECOND_DAYS = 1 / 86_400

// ---------------------------------------------------------------------------------------------------
// GO1 (IR-GO §2)
// ---------------------------------------------------------------------------------------------------

describe('GO1 transitSignSpans: the ledger’s crossings and stations (INV-GO1-1, INV-GO1-2; §7.1 item 1)', () => {
  it.each(INV_CASES.map((c) => [c.label, c] as const))('%s: span ends, from/to/motion and vakra ends equal transitLedger’s, bit for bit; the spans tile the window', (_l, c) => {
    const ledger = ledgerOf(c)
    const go1 = go1Of(c)
    expect([go1.start, go1.end]).toEqual([c.t0, c.t1])
    expect(go1.basis).toEqual({ ayanamsa: c.s.core.ayanamsa.mode, nodes: c.s.core.nodes.type, topocentric: c.s.core.positions.topocentric })
    expect(go1.spans.map((x) => x.body)).toEqual([...PLANET_IDS])
    for (const body of PLANET_IDS) {
      const { signs, vakra } = spansOf(go1, body)
      const label = `${c.label} ${body}`
      // INV-GO1-1: the crossings
      const crossings = ledger.events.filter((e) => e.body === body && e.kind === 'sign')
      expect(signs.slice(0, -1).map((s) => s.end), label).toEqual(crossings.map((e) => e.jdUt))
      crossings.forEach((e, i) => {
        if (e.kind !== 'sign') throw new Error('not a sign event')
        const before = signs[i] as SignSpan
        const after = signs[i + 1] as SignSpan
        expect([before.sign, after.sign, before.leftBy, after.enteredBy], `${label} #${i}`).toEqual([e.from, e.to, e.motion, e.motion])
      })
      const initial = ledger.initial.find((x) => x.body === body)
      expect(signs[0]?.sign, label).toBe(initial?.sign)
      // INV-GO1-1: vakra opens at t0 iff the ledger starts retrograde, and its inner ends are the ledger's stations
      const stations = ledger.events.filter((e) => e.body === body && e.kind === 'station')
      expect(vakra[0]?.start === c.t0, label).toBe(initial?.retrograde)
      const inner = vakra.flatMap((v) => [v.start, v.end]).filter((t) => t !== c.t0 && t !== c.t1)
      expect(inner, label).toEqual(stations.map((e) => e.jdUt))
      for (const e of stations) {
        if (e.kind !== 'station') throw new Error('not a station')
        expect(vakra.some((v) => (e.station === 'retrograde' ? v.start : v.end) === e.jdUt), `${label} ${e.station} ${e.jdUt}`).toBe(true)
      }
      // INV-GO1-2: the tiling and the direction of each step
      expect(signs[0]?.start, label).toBe(c.t0)
      expect(signs[signs.length - 1]?.end, label).toBe(c.t1)
      signs.forEach((s, i) => {
        expect(s.start < s.end, `${label} #${i} non-empty`).toBe(true)
        expect(s.enteredBy === 'open', `${label} #${i} enteredBy`).toBe(i === 0)
        expect(s.leftBy === 'open', `${label} #${i} leftBy`).toBe(i === signs.length - 1)
        if (i === 0) return
        const p = signs[i - 1] as SignSpan
        expect(s.start, `${label} #${i}`).toBe(p.end)
        expect(s.enteredBy, `${label} #${i}`).toBe(p.leftBy)
        expect(s.sign, `${label} #${i}`).toBe(mod12(p.sign + (s.enteredBy === 'direct' ? 1 : -1)))
      })
      vakra.forEach((v, i) => {
        expect(v.start < v.end && v.start >= c.t0 && v.end <= c.t1, `${label} vakra #${i}`).toBe(true)
        if (i > 0) expect(v.start, `${label} vakra #${i}`).toBeGreaterThan((vakra[i - 1] as Span).end)
      })
    }
  })

  it('vakra: [] for the Sun and Moon; the whole window for the nodes when always retrograde, and for mean nodes under either value', () => {
    const c = INV_CASES[0] as InvCase
    for (const sc of INV_CASES) {
      const g = go1Of(sc)
      for (const b of ['Su', 'Mo'] as const) expect(spansOf(g, b).vakra, `${sc.label} ${b}`).toEqual([])
      if (sc.s.core.nodes.alwaysRetrograde) for (const b of NODES) expect(spansOf(g, b).vakra, `${sc.label} ${b}`).toEqual([{ start: sc.t0, end: sc.t1 }])
    }
    const meanFree = settingsOf({ 'core.nodes.alwaysRetrograde': false })
    const trueAlways = settingsOf({ 'core.nodes.type': 'true' })
    for (const s of [meanFree, trueAlways]) {
      const g = transitSignSpans({ input: c.input, settings: s, bodies: ['Ra', 'Ke'], startJdUt: c.t0, endJdUt: c.t1 })
      for (const b of NODES) expect(spansOf(g, b).vakra, `${b} ${s.core.nodes.type}`).toEqual([{ start: c.t0, end: c.t1 }])
    }
    // true nodes that are not always retrograde: their own stations (several reversals over 36 months)
    const free = go1Of(INV_CASES.find((x) => x.s === TRUE_FREE) as InvCase)
    expect(spansOf(free, 'Ra').vakra.length).toBeGreaterThan(1)
    expect(spansOf(free, 'Ra').vakra).toEqual(spansOf(free, 'Ke').vakra)
  })

  it('R7: every sign crossing of the mean nodes is retrograde (their ordinary ingress), and the Sun’s and the Moon’s are direct', () => {
    for (const c of INV_CASES.filter((x) => x.s.core.nodes.type === 'mean')) {
      const g = go1Of(c)
      const crossings = (b: PlanetId): string[] => spansOf(g, b).signs.slice(1).map((s) => s.enteredBy)
      for (const b of NODES) {
        expect(crossings(b).length, `${c.label} ${b}`).toBeGreaterThan(0)
        expect(new Set(crossings(b)), `${c.label} ${b}`).toEqual(new Set(['retrograde']))
      }
      for (const b of ['Su', 'Mo'] as const) expect(new Set(crossings(b)), `${c.label} ${b}`).toEqual(new Set(['direct']))
    }
  })

  it('a subset of bodies equals the same bodies of the nine-graha reply, in canonical order', () => {
    const c = INV_CASES[0] as InvCase
    const sub = transitSignSpans({ input: c.input, settings: c.s, bodies: ['Ke', 'Sa', 'Mo'], startJdUt: c.t0, endJdUt: c.t1 })
    expect(sub.spans.map((x) => x.body)).toEqual(['Mo', 'Sa', 'Ke'])
    for (const b of ['Mo', 'Sa'] as const) expect(spansOf(sub, b)).toEqual(spansOf(go1Of(c), b))
    // Ketu without Rāhu is scanned on its own and gives the same spans
    expect(spansOf(sub, 'Ke')).toEqual(spansOf(go1Of(c), 'Ke'))
  })

  it.each(SETTINGS.map(({ name, s }) => [name, s] as const))(
    'INV-GO1-3 (V-GO-D-02), %s, 36 months: the reply does not read the birth instant, nor the place under geocentric settings',
    (_n, s) => {
      // the reference case's window; every other input asks for the same one
      const c = INV_CASES.find((x) => x.input === REFERENCE && x.s === s) as InvCase
      const ask = (input: ChartInput): TransitSignSpans => transitSignSpans({ input, settings: s, bodies: [...PLANET_IDS], startJdUt: c.t0, endJdUt: c.t1 })
      const atReference = (i: ChartInput): ChartInput => ({ ...i, place: REFERENCE.place })
      const charts = (vec('V-GO-D-02').request['charts'] as string[]).map((n) => INPUTS[n] as ChartInput)
      expect(charts).toHaveLength(3)
      const base = go1Of(c)
      // the three states and the bench chart at the reference place: under topocentric positions the place is the
      // observer, so the same place gives the same reply whatever the instant
      for (const i of [...charts, BENCH]) expect(ask(atReference(i)), i.name).toEqual(base)
      expect(ask({ ...REFERENCE, offsetChoice: { offsetMinutes: 330 }, timeMode: 'zone' })).toEqual(base)
      // under geocentric positions the place is not read either
      if (!s.core.positions.topocentric) for (const i of [POLAR, BENCH]) expect(ask(i), i.name).toEqual(base)
      // GO2 too
      for (const body of ['Ju', 'Sa'] as const) {
        const g = (i: ChartInput): unknown => gocaraAspectSpans({ input: i, settings: s, body, targetSign: 4, startJdUt: c.t0, endJdUt: c.t1 })
        const g0 = g(REFERENCE)
        for (const i of charts) expect(g(atReference(i)), `${body} ${i.name}`).toEqual(g0)
      }
    },
  )
})

/** A passage of the Sun by an ayanāṃśa's reference star at which `body` is slow near a station (IR-GO §2.4 INV-GO1-4). */
interface Passage {
  label: string
  body: 'Ma' | 'Me' | 'Ju' | 'Sa' | 'Ra'
  /** The passage, to 0.01 d. */
  tc: number
  /**
   * The body's reversals against the stars within 1.5 d of `tc`, JD TT: the zeros of the derivative of its C1 sidereal
   * longitude under the passage's star-anchored mode (IR-GO §2.4's first column; §12 `irgo-c4/reversals.py`).
   */
  starsTt: number[]
  /** The zeros of the body's SE `LAHIRI` sidereal speed within 1.5 d of `tc`, JD TT (§2.4's LAHIRI column). */
  lahiriTt: number[]
}
/**
 * IR-GO §2.4 INV-GO1-4 (F4, F5): eight passages of the Sun by δ Cnc, the star of TRUE_PUSHYA. `tc` is the instant of
 * the steepest fall of SE's own SIDM 29 ayanāṃśa, which carries δ Cnc's light deflection (C1's has no fall there). Mars
 * and Mercury were added in fix round 2 (the invariant is stated for Ma–Sa), and Jupiter 1995 in fix round 3 (the polar
 * state's 36-month window meets it, §7.1 item 1).
 */
const DELTA_CNC_PASSAGES: Passage[] = [
  { label: 'Jupiter 2090-08-01', body: 'Ju', tc: 2484630.21, starsTt: [], lahiriTt: [] },
  { label: 'Saturn 1997-08-01', body: 'Sa', tc: 2450661.38, starsTt: [2450662.1771155], lahiriTt: [2450662.1778375] },
  { label: 'Saturn 1956-07-31', body: 'Sa', tc: 2435685.88, starsTt: [2435685.296629], lahiriTt: [2435685.2974391] },
  { label: 'Jupiter 2078-08-01', body: 'Ju', tc: 2480247.14, starsTt: [2480247.2190391], lahiriTt: [2480247.2191303] },
  { label: 'Saturn 2026-08-01', body: 'Sa', tc: 2461253.8, starsTt: [], lahiriTt: [] },
  { label: 'Mars 2033-08-01', body: 'Ma', tc: 2463810.61, starsTt: [2463811.1024712], lahiriTt: [2463811.1023703] },
  { label: 'Mercury 2065-08-01', body: 'Me', tc: 2475498.81, starsTt: [2475498.9216982], lahiriTt: [2475498.9216963] },
  { label: 'Jupiter 1995-08-01', body: 'Ju', tc: 2449930.87, starsTt: [2449932.2049576], lahiriTt: [2449932.2040394] },
]
/**
 * IR-GO §1 (the uniqueness bound), §2.4 (fix round 2): two passages of the Sun by Spica, the star of TRUE_CITRA, each
 * within a day of a station. `tc` is the instant of the fastest change of the Sun's light deflection of Spica, SE's star
 * with less without `SEFLG_NOGDEFL`, which SE's own SIDM 27 ayanāṃśa carried before C1 (§12 `spica_passages.py`).
 */
const SPICA_PASSAGES: Passage[] = [
  { label: 'Saturn 1973-10-17', body: 'Sa', tc: 2441972.5, starsTt: [2441972.7075293], lahiriTt: [2441972.7074543] },
  { label: 'Jupiter 2021-10-17', body: 'Ju', tc: 2459504.8, starsTt: [2459505.7308529], lahiriTt: [2459505.7302952] },
]
const CITRA = settingsOf({ 'core.ayanamsa.mode': 'TRUE_CITRA' })
/**
 * IR-GO §1, §2.4, R8 (fix round 2): a passage of the Sun by ζ Psc, the star of TRUE_REVATI. With SE's deflected
 * ayanāṃśa §1's bound failed there for Ma, Ju and Sa, and Saturn's sidereal speed changed sign three times within 12 h
 * of it, against one deflection-free station (§12 `revati_passages.py`); since Port-C ruling C1 the bound holds.
 * `tc` as for Spica.
 */
const ZETA_PSC_PASSAGES: Passage[] = [{ label: 'Saturn 1918-04-09', body: 'Sa', tc: 2421692.91, starsTt: [2421693.0639734], lahiriTt: [2421693.0638587] }]
const REVATI = settingsOf({ 'core.ayanamsa.mode': 'TRUE_REVATI' })
/**
 * IR-GO §1, §2.3, R8 (fix round 3): the true node's stations shape `vakra` when it is not always retrograde. With SE's
 * deflected ayanāṃśa §1's bound failed for it under TRUE_PUSHYA and TRUE_REVATI (it holds since Port-C ruling C1), and
 * these two passages, one of each star, have one station of the node against the stars within 1.5 d (§12
 * `tn_bound.py`, `passages3.py`; `tc` as for δ Cnc and for ζ Psc).
 */
const NODE_PASSAGES: { passage: Passage; mode: 'TRUE_PUSHYA' | 'TRUE_REVATI' }[] = [
  { passage: { label: 'the true node 2027-08-01 (δ Cnc)', body: 'Ra', tc: 2461619.07, starsTt: [2461620.0237995], lahiriTt: [2461620.0224541] }, mode: 'TRUE_PUSHYA' },
  { passage: { label: 'the true node 1986-04-09 (ζ Psc)', body: 'Ra', tc: 2446530.34, starsTt: [2446530.6453037], lahiriTt: [2446530.6452141] }, mode: 'TRUE_REVATI' },
]
const trueNodesUnder = (mode: string): CalcSettings => settingsOf({ 'core.ayanamsa.mode': mode, 'core.nodes.type': 'true', 'core.nodes.alwaysRetrograde': false })
/**
 * 2 s in days: INV-GO1-4's bound between two windows, and (fix round 7) between a listed station and its reference, the
 * station noise band of transits §3.5 (Saturn 1.5 s). The engine's stations lie within 0.95 s of the references
 * (§12 `irgo-c4/stations.mjs`); the spurious stations of F5 lie hours away.
 */
const TWO_SECONDS_DAYS = 2 / 86_400
const isoOf = (jd: number): string => new Date(Math.round((jd - 2440587.5) * 86_400_000)).toISOString().slice(0, 19)

/**
 * INV-GO1-4 at one passage under one settings snapshot: GO1's `vakra` of the passage's body over 80-d windows that start
 * at 24 hourly phases 40.5 d before it and at five instants within a day of it. Returns the pairs of windows whose
 * `vakra`, clipped to the part both cover, differ in count or by more than 2 s at an end; the windows whose stations
 * within 1.5 d of the passage are not, one for one and within 2 s, the references of the mode that lie inside the window:
 * under LAHIRI the zeros of SE's sidereal speed, under a star-anchored mode the reversals against the stars (fix round 3:
 * a lost station counts as much as an extra one; fix round 7: 2 s, was 30 min); and (INV-GO1-1, fix round 2) the windows
 * in which GO1's crossings, initial state or stations differ from the ledger's over the same window.
 */
function windowStartCheck(p: Passage, s: CalcSettings): { pairs: number; disagree: string[]; wrongStations: string[]; notLedger: string[] } {
  const starts = [...Array.from({ length: 24 }, (_, k) => Math.floor(p.tc) - 40.5 + k / 24), ...[-1, -0.25, -0.1, 0, 0.1].map((d) => p.tc + d)]
  const natal = natalOf(ANY, s)
  const notLedger: string[] = []
  const replies = starts.map((t0) => {
    const t1 = t0 + 80
    const { signs, vakra } = spansOf(transitSignSpans({ input: ANY, settings: s, bodies: [p.body], startJdUt: t0, endJdUt: t1 }), p.body)
    const ledger = transitLedgerForChart(natal, t0, t1, [p.body])
    const go1 = { crossings: signs.slice(0, -1).map((x) => x.end), retrograde: vakra[0]?.start === t0, stations: vakra.flatMap((v) => [v.start, v.end]).filter((t) => t !== t0 && t !== t1) }
    const led = {
      crossings: ledger.events.filter((e) => e.kind === 'sign').map((e) => e.jdUt),
      retrograde: ledger.initial[0]?.retrograde,
      stations: ledger.events.filter((e) => e.kind === 'station').map((e) => e.jdUt),
    }
    if (!isDeepStrictEqual(go1, led)) notLedger.push(`from ${isoOf(t0)}: GO1 stations ${go1.stations.map(isoOf).join(', ')} | the ledger’s ${led.stations.map(isoOf).join(', ')}`)
    return { t0, t1, vakra }
  })
  const clip = (v: readonly Span[], a: number, b: number): Span[] =>
    v.filter((x) => x.start < b && a < x.end).map((x) => ({ start: Math.max(x.start, a), end: Math.min(x.end, b) }))
  const disagree: string[] = []
  let pairs = 0
  replies.forEach((ra, i) => {
    replies.slice(i + 1).forEach((rb) => {
      pairs += 1
      const [a, b] = [Math.max(ra.t0, rb.t0), Math.min(ra.t1, rb.t1)]
      const va = clip(ra.vakra, a, b)
      const vb = clip(rb.vakra, a, b)
      const same = va.length === vb.length && va.every((x, k) => Math.abs(x.start - (vb[k] as Span).start) <= TWO_SECONDS_DAYS && Math.abs(x.end - (vb[k] as Span).end) <= TWO_SECONDS_DAYS)
      if (!same) {
        const show = (v: Span[]): string => (v.length === 0 ? '[]' : v.map((x) => `[${isoOf(x.start)}, ${isoOf(x.end)})`).join(' '))
        disagree.push(`from ${isoOf(ra.t0)}: ${show(va)} | from ${isoOf(rb.t0)}: ${show(vb)}`)
      }
    })
  })
  const wrongStations: string[] = []
  const references = (s.core.ayanamsa.mode === 'LAHIRI' ? p.lahiriTt : p.starsTt).map(utOfTt)
  for (const r of replies) {
    const listed = r.vakra.flatMap((x) => [x.start, x.end]).filter((t) => t !== r.t0 && t !== r.t1 && Math.abs(t - p.tc) <= 1.5)
    const own = references.filter((t) => r.t0 < t && t < r.t1)
    const same = listed.length === own.length && listed.every((t, k) => Math.abs(t - (own[k] as number)) <= TWO_SECONDS_DAYS)
    if (!same) wrongStations.push(`from ${isoOf(r.t0)}: ${listed.map(isoOf).join(', ') || 'none'} | reference ${own.map(isoOf).join(', ') || 'none'}`)
  }
  return { pairs, disagree, wrongStations, notLedger }
}
const passageSummary = (r: ReturnType<typeof windowStartCheck>): unknown => ({
  disagreeing: r.disagree.length,
  first: r.disagree.slice(0, 3),
  wrongStations: r.wrongStations,
  notLedger: r.notLedger,
})
const PASSAGE_OK = { disagreeing: 0, first: [], wrongStations: [], notLedger: [] }

describe('GO1 vakra does not depend on the window start (INV-GO1-4; F4, F5), and equals the ledger’s at each window (INV-GO1-1)', () => {
  it.each(DELTA_CNC_PASSAGES.map((p) => [p.label, p] as const))('LAHIRI, %s: every pair of windows agrees, each window lists the planet’s own stations near the passage, GO1 equals the ledger', (_l, p) => {
    const r = windowStartCheck(p, DEFAULT)
    expect(r.pairs).toBe(406)
    expect(passageSummary(r)).toEqual(PASSAGE_OK)
  })

  // R8's acceptance (a) (IR-GO §2.4, §10): SE's own TRUE_PUSHYA ayanāṃśa carries the Sun's light deflection of δ Cnc,
  // which reversed the planet's sidereal speed for hours at the passage. Port-C ruling C1 leaves it out (AC §2.2.1)
  it.each(DELTA_CNC_PASSAGES.map((p) => [p.label, p] as const))('TRUE_PUSHYA, %s: every pair of windows agrees, each window lists the planet’s own stations near the passage, GO1 equals the ledger (R8)', (_l, p) => {
    const r = windowStartCheck(p, PUSHYA)
    expect(r.pairs).toBe(406)
    expect(passageSummary(r)).toEqual(PASSAGE_OK)
  })

  // R8's acceptance (a): with SE's deflected ayanāṃśa §1's bound failed under TRUE_REVATI for Ma, Ju and Sa; it holds
  // since Port-C ruling C1
  it.each(ZETA_PSC_PASSAGES.map((p) => [p.label, p] as const))('TRUE_REVATI, %s (a passage of ζ Psc): every pair of windows agrees, each window lists the planet’s own stations, GO1 equals the ledger (R8)', (_l, p) => {
    const r = windowStartCheck(p, REVATI)
    expect(r.pairs).toBe(406)
    expect(passageSummary(r)).toEqual(PASSAGE_OK)
  })

  // R8's acceptance (d): §1's uniqueness bound held under TRUE_CITRA even with Spica's deflection, which moved a
  // station by minutes (fix round 2); since Port-C ruling C1 the station is the reversal against the stars, to 2 s
  it.each(SPICA_PASSAGES.map((p) => [p.label, p] as const))('TRUE_CITRA, %s (a passage of Spica): every pair of windows agrees, each window lists the planet’s own stations, GO1 equals the ledger', (_l, p) => {
    const r = windowStartCheck(p, CITRA)
    expect(r.pairs).toBe(406)
    expect(passageSummary(r)).toEqual(PASSAGE_OK)
  })
})

describe('the true node’s stations near a passage do not depend on the window start (IR-GO §1, §2.3; fix round 3)', () => {
  it.each(NODE_PASSAGES.map((n) => [n.passage.label, n.passage] as const))('LAHIRI, %s, not always retrograde: each window lists the node’s own station near the passage, GO1 equals the ledger', (_l, p) => {
    const r = windowStartCheck(p, trueNodesUnder('LAHIRI'))
    expect(r.pairs).toBe(406)
    expect(passageSummary(r)).toEqual(PASSAGE_OK)
  })

  // R8's acceptance (e) (fix round 3): the deflection of δ Cnc and ζ Psc reversed the true node's sidereal speed too,
  // until Port-C ruling C1 left it out
  it.each(NODE_PASSAGES.map((n) => [`${n.mode}, ${n.passage.label}`, n] as const))('%s, not always retrograde: each window lists the node’s own station near the passage, GO1 equals the ledger (R8)', (_l, n) => {
    const r = windowStartCheck(n.passage, trueNodesUnder(n.mode))
    expect(r.pairs).toBe(406)
    expect(passageSummary(r)).toEqual(PASSAGE_OK)
  })
})

// ---------------------------------------------------------------------------------------------------
// GO2 (IR-GO §3)
// ---------------------------------------------------------------------------------------------------

const GO2_SOURCE =
  'BPHS 26.2–5 (graha dṛṣṭi, whole sign: Jupiter the 5th, 7th and 9th; Saturn the 3rd, 7th and 10th); aspect in transit as K. N. Rao teaches it [modern]; IR-GO §3'

describe('GO2 gocaraAspectSpans: GO1’s spans filtered by §3.1 (§7.1 item 2)', () => {
  it.each(INV_CASES.filter((c) => c.input === REFERENCE || c.input === POLAR).map((c) => [c.label, c] as const))(
    '%s: all 12 targets × Ju, Sa: occupy and aspect are exactly GO1’s spans in the relation sets, unchanged, never touching',
    (_l, c) => {
      for (const body of ['Ju', 'Sa'] as const) {
        const signs = spansOf(go1Of(c), body).signs
        for (let T = 0; T < 12; T += 1) {
          const r = gocaraAspectSpans({ input: c.input, settings: c.s, body, targetSign: T, startJdUt: c.t0, endJdUt: c.t1 })
          const label = `${c.label} ${body} → ${T}`
          expect([r.body, r.targetSign, r.tag, r.source], label).toEqual([body, T, 'modern', GO2_SOURCE])
          expect(r.occupy, label).toEqual(signs.filter((s) => relationOf(body, s.sign, T) === 1).map((s) => ({ start: s.start, end: s.end })))
          expect(r.aspect, label).toEqual(
            signs.flatMap((s) => {
              const n = relationOf(body, s.sign, T)
              return n === null || n === 1 ? [] : [{ start: s.start, end: s.end, nth: n }]
            }),
          )
          const all = [...r.occupy, ...r.aspect].sort((a, b) => a.start - b.start)
          all.forEach((s, i) => {
            if (i > 0) expect(s.start, `${label} #${i} touches`).toBeGreaterThan((all[i - 1] as Span).end)
          })
        }
      }
    },
  )
})

// ---------------------------------------------------------------------------------------------------
// GO3 (IR-GO §4)
// ---------------------------------------------------------------------------------------------------

const GO3_SOURCE =
  "K. N. Rao's double transit (Ups and Downs in Career, Vani Publications, 1993; the rule as two of his readers state it, the book not read) [unverified]; X or its lord's sign [modern · unverified]; aspects BPHS 26.2–5; IR-GO §4"

/** IR-GO §4.3 by brute force: the elementary intervals of GO1's Jupiter and Saturn spans whose midpoint satisfies step 3. */
function bruteDoubleTransit(go1: TransitSignSpans, targets: readonly number[]): Span[] {
  const ju = spansOf(go1, 'Ju').signs
  const sa = spansOf(go1, 'Sa').signs
  const cuts = [...new Set([...ju, ...sa].flatMap((s) => [s.start, s.end]))].sort((a, b) => a - b)
  const signAt = (list: SignSpan[], t: number): number => (list.find((s) => s.start <= t && t < s.end) as SignSpan).sign
  const out: Span[] = []
  for (let i = 0; i + 1 < cuts.length; i += 1) {
    const a = cuts[i] as number
    const b = cuts[i + 1] as number
    const m = (a + b) / 2
    const isIn = targets.some((T) => relationOf('Ju', signAt(ju, m), T) !== null) && targets.some((T) => relationOf('Sa', signAt(sa, m), T) !== null)
    if (!isIn) continue
    const last = out[out.length - 1]
    if (last !== undefined && last.end === a) last.end = b
    else out.push({ start: a, end: b })
  }
  return out
}

describe('GO3 doubleTransitSpans (IR-GO §4; §7.1 item 3)', () => {
  const states = [
    { name: 'reference', input: REFERENCE, refs: ['lagna', 'moon'] as const },
    { name: 'polar', input: POLAR, refs: ['lagna', 'moon'] as const },
    { name: 'unknownTime', input: UNKNOWN, refs: ['moon'] as const },
  ]
  it.each(states.map((st) => [st.name, st] as const))('%s: every x, reference and variant equals the brute-force union of §4.3 step 3', (_n, st) => {
    const natal = natalOf(st.input, DEFAULT)
    const t0 = natal.time.jdUt
    const t1 = t0 + MONTHS_36
    const go1 = transitSignSpans({ input: st.input, settings: DEFAULT, bodies: ['Ju', 'Sa'], startJdUt: t0, endJdUt: t1 })
    let nonEmpty = 0
    for (const reference of st.refs) {
      const R = reference === 'lagna' ? natal.lagna.sign : natal.bodies.Mo.sign
      for (let x = 1; x <= 12; x += 1) {
        const Sx = mod12(R + x - 1)
        const lordSign = natal.bodies[SIGN_LORD[Sx] as PlanetId].sign
        for (const variant of ['x', 'xOrLordSign'] as const) {
          const targets = variant === 'x' || lordSign === Sx ? [Sx] : [Sx, lordSign]
          const r = doubleTransitSpans({ input: st.input, settings: DEFAULT, x, reference, variant, startJdUt: t0, endJdUt: t1 })
          const label = `${st.name} ${reference} x=${x} ${variant}`
          expect([r.variant, r.unverified, r.source], label).toEqual([variant, true, GO3_SOURCE])
          expect(r.spans, label).toEqual(bruteDoubleTransit(go1, targets))
          if (r.spans.length > 0) nonEmpty += 1
        }
      }
    }
    expect(nonEmpty).toBeGreaterThan(0)
  })

  it('refuses an unknown birth time only where a sign it reads changes during the birth date (§4.2 step 3), with the exact messages', () => {
    const w = { startJdUt: 2460676.5, endJdUt: 2461041.5 }
    const ask = (input: ChartInput, reference: 'lagna' | 'moon', x: number, variant: 'x' | 'xOrLordSign') => () =>
      doubleTransitSpans({ input, settings: DEFAULT, x, reference, variant, ...w })
    expect(errorOf(ask(UNKNOWN, 'lagna', 1, 'x'))).toEqual({ code: 'INVALID_INPUT', message: 'doubleTransitSpans: the birth time is unknown, so the Lagna is not known' })
    // the Moon reference: Chennai 1980-03-16, the Moon Aq → Pi at 20:04:48 IST (V-GO3-05)
    const c1980 = (vec('V-GO3-05')['charts'] as Record<string, ChartInput>)['chennai1980'] as ChartInput
    expect(natalOf(c1980, DEFAULT).indeterminate).toContain('bodies.Mo.sign')
    expect(errorOf(ask(c1980, 'moon', 6, 'x'))).toEqual({
      code: 'INVALID_INPUT',
      message: 'doubleTransitSpans: the birth time is unknown and the Moon changes sign during the birth date',
    })
    // the lord's sign: Chennai 1980-06-14, the Sun Ta → Ge (Mithuna saṃkrānti) while the Moon stays in Gemini. From the
    // Moon, x = 3 is Leo, whose lord is the Sun
    const sankranti: ChartInput = { ...c1980, name: 'Chennai 1980-06-14, time unknown', dateTime: { ...c1980.dateTime, month: 6, day: 14 } }
    const chart = natalOf(sankranti, DEFAULT)
    expect(chart.indeterminate).toContain('bodies.Su.sign')
    expect(chart.indeterminate).not.toContain('bodies.Mo.sign')
    expect(chart.bodies.Mo.sign).toBe(2)
    expect(errorOf(ask(sankranti, 'moon', 3, 'xOrLordSign'))).toEqual({
      code: 'INVALID_INPUT',
      message: "doubleTransitSpans: the birth time is unknown and Su's sign changes during the birth date",
    })
    // variant 'x' reads only the Moon's sign, which holds all day
    expect(codeOf(ask(sankranti, 'moon', 3, 'x'))).toBe('no error')
  })
})

// ---------------------------------------------------------------------------------------------------
// GO5 (IR-GO §5)
// ---------------------------------------------------------------------------------------------------

const P30: ContactPoint[] = Array.from({ length: 12 }, (_, k) => ({ point: PLANET_IDS[k % 9] as PlanetId, lon: 30 * k }))

describe('GO5 transitContacts: INV-GO5-1, INV-GO5-2, runs, order (§5.5; §7.1 item 4)', () => {
  it.each(INV_CASES.map((c) => [c.label, c] as const))('%s: contacts at P = 30k equal the ledger’s sign crossings within 1 ms, with their motions', (_l, c) => {
    const ledger = ledgerOf(c)
    const geoPlace = c.input.place
    const r = transitContactsAt(c.s, geoPlace, [...PLANET_IDS], P30, c.t0, c.t1)
    expect(inContactOrder(r.contacts), c.label).toBe(true)
    for (const body of PLANET_IDS) {
      const ev = ledger.events.filter((e) => e.body === body && e.kind === 'sign')
      const cs = r.contacts.filter((x) => x.body === body)
      expect(cs.length, `${c.label} ${body}`).toBe(ev.length)
      ev.forEach((e, i) => {
        if (e.kind !== 'sign') throw new Error('not a sign event')
        const x = cs[i] as TransitContact
        expect(Math.abs(x.jdUt - e.jdUt), `${c.label} ${body} #${i}`).toBeLessThanOrEqual(ONE_MS_DAYS)
        expect([x.motion, x.pointLon], `${c.label} ${body} #${i}`).toEqual([e.motion, 30 * (e.motion === 'direct' ? e.to : e.from)])
      })
    }
  })

  it.each(INV_CASES.map((c) => [c.label, c] as const))('%s: against the natal Lagna and nine: runs alternate from pass 1, passes bounded (INV-GO5-2), in §5.2 order', (_l, c) => {
    const natal = natalOf(c.input, c.s)
    const points: (PlanetId | 'As')[] = c.input.timeKnown === false ? [...PLANET_IDS] : ['As', ...PLANET_IDS]
    const r = go5Of(c)
    expect(r).toEqual(transitContactsFrom(natal, [...PLANET_IDS], points, c.t0, c.t1))
    expect(inContactOrder(r.contacts), c.label).toBe(true)
    const geocentric = !c.s.core.positions.topocentric
    const groups = new Map<string, TransitContact[]>()
    for (const x of r.contacts) {
      const k = `${x.body} ${x.point} ${x.pointLon}`
      groups.set(k, [...(groups.get(k) ?? []), x])
      expect(x.jdUt > c.t0 && x.jdUt < c.t1).toBe(true)
      if (x.body === 'Su' || x.body === 'Mo' || (NODES.includes(x.body) && c.s.core.nodes.type === 'mean')) expect(x.pass, `${c.label} ${x.body}`).toBe(1)
      if (geocentric && STARS.includes(x.body)) {
        expect(x.pass, `${c.label} ${x.body}`).toBeLessThanOrEqual(3)
        if (x.pass === 2) expect(x.motion, `${c.label} ${x.body}`).toBe('retrograde')
      }
    }
    for (const [k, list] of groups) {
      list.forEach((x, i) => {
        if (i === 0) return
        const p = list[i - 1] as TransitContact
        // §5.2 step 4: a pass follows the previous one with the other motion; a pass 1 repeats the previous motion
        if (x.pass === 1) expect(x.motion, `${c.label} ${k} #${i}`).toBe(p.motion)
        else expect([x.pass, x.motion !== p.motion], `${c.label} ${k} #${i}`).toEqual([p.pass + 1, true])
      })
    }
  })

  it('INV-GO5-3: contacts inside the window do not depend on the lookback, and their passes do not depend on the window end', () => {
    for (const c of INV_CASES.filter((x) => x.input === REFERENCE)) {
      const natal = natalOf(c.input, c.s)
      const points = natalContactPoints(natal, ['As', ...PLANET_IDS])
      const bodies: PlanetId[] = ['Ma', 'Ju', 'Sa', 'Ra', 'Ke']
      const r = transitContactsAt(c.s, c.input.place, bodies, points, c.t0, c.t1)
      // without a lookback: the same instants and motions (the scan's own crossings at each point, less the departure
      // of §5.2 step 5)
      const bare = scanTransits(c.s, c.input.place, bodies, c.t0, c.t0, c.t1, { kind: 'arc', b0: points.map((p) => p.lon) })
      const fromBare = bare
        .flatMap((sc) =>
          points.flatMap((p, i) => {
            const departure = departureOf(sc, i, p, c.t0)
            return (sc.crossings[i] ?? [])
              .filter((x) => atPointOf(x) && x.jdUt < c.t1 && x !== departure)
              .map((x) => [sc.body, p.point, p.lon, x.jdUt, x.motion])
          }),
        )
        .sort((a, b) => (a[3] as number) - (b[3] as number) || PLANET_IDS.indexOf(a[0] as PlanetId) - PLANET_IDS.indexOf(b[0] as PlanetId) || POINT_ORDER.indexOf(a[1] as PlanetId) - POINT_ORDER.indexOf(b[1] as PlanetId))
      expect(r.contacts.map((x) => [x.body, x.point, x.pointLon, x.jdUt, x.motion]), c.label).toEqual(fromBare)
      // a later end keeps every contact of the shorter window, passes included
      const longer = transitContactsAt(c.s, c.input.place, bodies, points, c.t0, c.t1 + 400)
      expect(longer.contacts.filter((x) => x.jdUt < c.t1), c.label).toEqual(r.contacts)
    }
  })

  it.each(INV_CASES.filter((c) => c.input.timeKnown !== false).map((c) => [c.label, c] as const))(
    '%s: INV-GO5-4 (F2, F3): the natal longitudes are the positions at t0, bit for bit, and the departure is counted, not listed',
    (_l, c) => {
      const natal = natalOf(c.input, c.s)
      const initial = ledgerOf(c).initial
      for (const b of PLANET_IDS) expect(initial.find((x) => x.body === b)?.lon, `${c.label} ${b}`).toBe(natal.bodies[b].lon)
      const own = go5Of(c).contacts.filter((x) => x.point === x.body)
      expect(own.filter((x) => x.jdUt - c.t0 <= ONE_SECOND_DAYS), c.label).toEqual([])
      // the departure rule alone (D9): the same points as plain longitudes, without their time of birth, so that the
      // own-passage rule (D11) cannot drop the departure. Still nothing is listed within 1 s after t0, and the reply is
      // the same, passes included
      const plainPoints = natalContactPoints(natal, ['As', ...PLANET_IDS]).map(({ point, lon }) => ({ point, lon }))
      const plain = transitContactsAt(natal.settings, natal.input.place, [...PLANET_IDS], plainPoints, c.t0, c.t1)
      expect(plain.contacts.filter((x) => x.point === x.body && x.jdUt - c.t0 <= ONE_SECOND_DAYS), c.label).toEqual([])
      expect(plain, c.label).toEqual(go5Of(c))
      if (c.s.core.positions.topocentric) return
      // under geocentric positions the scan of each body moving retrograde at t0 (Ma–Sa retrograde at birth, the mean
      // nodes) has the departure just after t0 (§5.2 step 5)
      const retroStars = STARS.filter((b) => initial.find((x) => x.body === b)?.retrograde === true)
      const movers = [...retroStars, ...(c.s.core.nodes.type === 'mean' ? NODES : [])]
      // every known-time state here has Jupiter retrograde at birth, so the check is never empty
      expect(retroStars, c.label).toContain('Ju')
      const lo = Math.max(ephemerisRange().jdUtMin, c.t0 - CONTACT_LOOKBACK_DAYS)
      const points = movers.map((b) => ({ point: b, lon: natal.bodies[b].lon }))
      const scans = scanTransits(natal.settings, natal.input.place, movers, lo, c.t0, c.t1, { kind: 'arc', b0: points.map((p) => p.lon) })
      for (const sc of scans) {
        const i = movers.indexOf(sc.body)
        const d = departureOf(sc, i, points[i] as ContactPoint, c.t0)
        expect([d?.from, d?.to, d !== undefined && d.jdUt - c.t0 <= ONE_SECOND_DAYS], `${c.label} ${sc.body}`).toEqual([0, 11, true])
      }
      // the departure is pass 2 of its run, so the next contact with the natal point, after the direct station, is pass 3
      for (const b of retroStars) {
        const next = own.find((x) => x.body === b)
        expect([next?.motion, next?.pass], `${c.label} ${b}`).toEqual(['direct', 3])
      }
      if (c.input === BENCH) expect(retroStars, c.label).toEqual(['Ma', 'Me', 'Ju', 'Sa'])
    },
  )

  it('INV-GO5-5 (D11, F7): a graha’s crossings of its own point within its time of birth ± 1 s are counted in their runs, never listed, wherever the window starts', () => {
    const plain = (points: readonly ContactPoint[]): ContactPoint[] => points.map(({ point, lon }) => ({ point, lon }))
    const cases: { label: string; input: ChartInput; s: CalcSettings; start: (n: ChartResult) => number; hiddenBodies?: readonly PlanetId[] }[] = [
      // the review's case: from the working instant, each of the nine reaches an edge of its own day range at U1
      { label: 'unknown time, from the working instant', input: UNKNOWN, s: DEFAULT, start: (n) => n.time.jdUt, hiddenBodies: PLANET_IDS },
      { label: 'unknown time, from U0', input: UNKNOWN, s: DEFAULT, start: (n) => (n.unknownTime as NonNullable<ChartResult['unknownTime']>).window.start, hiddenBodies: PLANET_IDS },
      { label: 'unknown time, from 10 d before U0', input: UNKNOWN, s: DEFAULT, start: (n) => (n.unknownTime as NonNullable<ChartResult['unknownTime']>).window.start - 10 },
      ...SETTINGS.slice(1).map(({ name, s }) => ({ label: `unknown time, ${name}, from the working instant`, input: UNKNOWN, s, start: (n: ChartResult) => n.time.jdUt })),
      // a known time and a window that starts before birth: each graha passes its own natal longitude at the chart instant
      { label: 'known time, from 10 d before the chart instant', input: REFERENCE, s: DEFAULT, start: (n) => n.time.jdUt - 10, hiddenBodies: PLANET_IDS },
      { label: 'known time, true nodes, from 10 d before the chart instant', input: REFERENCE, s: TRUE_FREE, start: (n) => n.time.jdUt - 10, hiddenBodies: PLANET_IDS },
    ]
    for (const c of cases) {
      const natal = natalOf(c.input, c.s)
      const points = natalContactPoints(natal, [...PLANET_IDS])
      const birth = points[0]?.birth as Span
      expect(points.every((p) => isDeepStrictEqual(p.birth, birth)), c.label).toBe(true)
      const day = c.input.timeKnown === false ? (natal.unknownTime as NonNullable<ChartResult['unknownTime']>).window : { start: natal.time.jdUt, end: natal.time.jdUt }
      expect(birth, c.label).toEqual({ start: day.start, end: day.end })
      const t0 = c.start(natal)
      const ask = (ps: readonly ContactPoint[]): TransitContact[] => transitContactsAt(natal.settings, natal.input.place, [...PLANET_IDS], ps, t0, t0 + 400).contacts
      const listed = ask(points)
      const bare = ask(plain(points))
      const inBirth = (x: TransitContact): boolean => x.body === x.point && day.start - ONE_SECOND_DAYS <= x.jdUt && x.jdUt <= day.end + ONE_SECOND_DAYS
      // not listed, and counted: every other contact keeps the pass it has when the rule is off
      expect(listed.filter(inBirth), c.label).toEqual([])
      expect(listed, c.label).toEqual(bare.filter((x) => !inBirth(x)))
      if (c.hiddenBodies !== undefined) expect(new Set(bare.filter(inBirth).map((x) => x.body)), c.label).toEqual(new Set(c.hiddenBodies))
    }
    // the IPC entry gives the same reply as the points of §5.1
    const natal = natalOf(UNKNOWN, DEFAULT)
    const t0 = natal.time.jdUt
    expect(transitContacts({ input: UNKNOWN, settings: DEFAULT, bodies: [...PLANET_IDS], natalPoints: [...PLANET_IDS], startJdUt: t0, endJdUt: t0 + 400 }).contacts).toEqual(
      transitContactsAt(DEFAULT, UNKNOWN.place, [...PLANET_IDS], natalContactPoints(natal, [...PLANET_IDS]), t0, t0 + 400).contacts,
    )
  })

  it('§5.2 step 5, the station noise band: a birth seconds before Saturn’s station lists its mirror return across the station, or none', () => {
    const born = (hour: number, minute: number, second: number): ChartInput => ({
      name: 'Greenwich 2026-07-26',
      dateTime: { year: 2026, month: 7, day: 26, hour, minute, second },
      place: { name: 'Greenwich', lat: 51.4779, lon: 0, elevation: 0, tz: 'UTC' },
      timeMode: 'zone',
      offsetChoice: null,
    })
    // Saturn's retrograde station 2026-07-26T18:57:33.85Z; its third pass of each natal point below is 2027-03-15T08:43:01.7Z
    const third = jdOfUtc('2027-03-15T08:43:01.7Z')
    for (const [h, m, sec, mirrored] of [[18, 57, 30, false], [18, 57, 0, true], [18, 50, 0, true]] as const) {
      const input = born(h, m, sec)
      const t0 = natalOf(input, DEFAULT).time.jdUt
      const label = `born ${h}:${m}:${sec}`
      const [sc] = scanTransits(DEFAULT, input.place, ['Sa'], t0, t0, t0 + 1, { kind: 'sign' })
      const station = sc?.stations[0]
      if (station === undefined) throw new Error(`${label}: no station`)
      expect([station.retrograde, Math.abs(station.jdUt - jdOfUtc('2026-07-26T18:57:33.85Z')) <= TWO_SECONDS_DAYS], label).toEqual([true, true])
      const own = transitContacts({ input, settings: DEFAULT, bodies: ['Sa'], natalPoints: ['Sa'], startJdUt: t0, endJdUt: t0 + 400 }).contacts
      const last = own[own.length - 1] as TransitContact
      expect([own.length, last.motion, last.pass, Math.abs(last.jdUt - third) <= 60 * ONE_SECOND_DAYS], label).toEqual([mirrored ? 2 : 1, 'direct', 3, true])
      if (!mirrored) continue
      // the return is the mirror of the birth instant about the station, within the 2-s noise band, and is pass 2
      const back = own[0] as TransitContact
      expect([back.motion, back.pass, back.jdUt > station.jdUt, Math.abs(back.jdUt - station.jdUt - (station.jdUt - t0)) <= TWO_SECONDS_DAYS], label).toEqual(['retrograde', 2, true, true])
    }
  })

  /** An unknown-time birth on `date` at `place`, by its zone or by a fixed offset in minutes (§5.5 INV-GO5-6). */
  const unknownBirth = (place: ChartInput['place'], [year, month, day]: readonly [number, number, number], fixedOffsetMinutes?: number): ChartInput => ({
    name: `${place.name} ${year}-${month}-${day}`,
    dateTime: { year, month, day, hour: 12, minute: 0, second: 0 },
    place,
    timeMode: fixedOffsetMinutes === undefined ? 'zone' : 'fixedOffset',
    ...(fixedOffsetMinutes === undefined ? {} : { fixedOffsetMinutes }),
    offsetChoice: null,
    timeKnown: false,
  })
  const CHENNAI = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata' }
  const TOKYO = { name: 'Tokyo', lat: 35.6895, lon: 139.6917, elevation: 0, tz: 'Asia/Tokyo' }
  const KOLKATA = { name: 'Kolkata', lat: 22.5726, lon: 88.3639, elevation: 0, tz: 'Asia/Kolkata' }
  const GREENWICH = { name: 'Greenwich', lat: 51.4779, lon: 0, elevation: 0, tz: 'UTC' }

  it.each([
    // [graha, birth, the station of the touch, its edge, the first contact with that edge after the day, the distinct
    // replies (contacts, motions and passes) of the 24 windows without the touch, and (fix round 7) the other edge's
    // first contact after the day where §5.5 names it]
    // fix round 4: stations well inside the day
    ['Me', unknownBirth(CHENNAI, [2026, 6, 29]), '2026-06-29T17:34:30.312Z', 'upper', 'direct', 3, '2026-08-07', 2, null],
    ['Sa', unknownBirth(CHENNAI, [2026, 7, 27]), '2026-07-26T18:57:33.999Z', 'upper', 'direct', 3, '2027-03-15', 2, ['direct', 3, '2027-03-15']],
    ['Me', unknownBirth(CHENNAI, [2026, 7, 24]), '2026-07-23T22:58:44.188Z', 'lower', 'direct', 1, '2027-07-26', 1, ['direct', 1, '2027-07-26']],
    // fix round 5 (F10): 3.7 s after U0, below λ(U0) in float64; 2 s after U1; 20 s after U1; 20 s before U0
    ['Sa', unknownBirth(TOKYO, [2010, 1, 14]), '2010-01-13T15:00:03.781Z', 'upper', 'direct', 3, '2010-09-05', 2, null],
    ['Sa', unknownBirth(KOLKATA, [1998, 8, 15]), '1998-08-15T18:30:01.917Z', 'upper', 'direct', 3, '1999-04-02', 2, null],
    ['Sa', unknownBirth(GREENWICH, [2026, 7, 26], 302.769167), '2026-07-26T18:57:33.810Z', 'upper', 'direct', 3, '2027-03-15', 2, null],
    ['Sa', unknownBirth(GREENWICH, [2026, 7, 27], 302.1025), '2026-07-26T18:57:33.849Z', 'upper', 'direct', 3, '2027-03-15', 2, null],
  ] as const)(
    'INV-GO5-6 (D12): %s, case %#, born at an unknown time, stations in or within 5 min of the day; its contacts with its own edges and their passes do not depend on the window start',
    (body, input, station, edge, motion, pass, date, untouchedReplies, other) => {
      const natal = natalOf(input, DEFAULT)
      const ut = natal.unknownTime as NonNullable<ChartResult['unknownTime']>
      const arc = ut.arcs[body]
      // §5.1 step 4: the edge the graha touches at the station carries it, within SE's 2-s station noise band (T §3.5);
      // the other edge is its longitude at an end
      const points = natalContactPoints(natal, [body])
      const touched = edge === 'upper' ? norm(arc.hi) : norm(arc.lo)
      const touch = points.find((p) => p.lon === touched)?.birth?.touch
      if (touch === undefined) throw new Error(`${input.name}: no touch at the ${edge} edge`)
      expect([touch.retrograde, Math.abs(touch.jdUt - jdOfUtc(station)) <= TWO_SECONDS_DAYS], station).toEqual([edge === 'upper', true])
      expect(points.map((p) => p.birth), body).toEqual(points.map((p) => ({ start: ut.window.start, end: ut.window.end, ...(p.lon === touched ? { touch } : {}) })))
      // 24 hourly grid phases: every window lists the same contacts with the same motions and passes, each within the
      // scan's 1 ms of the first window's (the grid's phase moves a refined crossing within it), none within the day or
      // within 10 min of the station
      const U0 = ut.window.start
      const ask = (ps: readonly ContactPoint[], k: number): TransitContact[] => transitContactsAt(DEFAULT, input.place, [body], ps, U0 - 10 + k / 24, U0 + 400).contacts
      const shape = (r: readonly TransitContact[]): unknown[] => r.map((x) => [x.body, x.point, x.pointLon, x.motion, x.pass])
      const replies = Array.from({ length: 24 }, (_, k) => ask(points, k))
      const first = replies[0] as TransitContact[]
      replies.forEach((r, k) => {
        expect(shape(r), `phase ${k}`).toEqual(shape(first))
        r.forEach((x, i) => expect(Math.abs(x.jdUt - (first[i] as TransitContact).jdUt), `phase ${k} #${i}`).toBeLessThanOrEqual(ONE_MS_DAYS))
      })
      const near = (x: TransitContact): boolean =>
        (ut.window.start - ONE_SECOND_DAYS <= x.jdUt && x.jdUt <= ut.window.end + ONE_SECOND_DAYS) || Math.abs(x.jdUt - touch.jdUt) <= TOUCH_DROP_DAYS
      expect(first.filter(near)).toEqual([])
      // fix round 7 (§7.1 item 4): both edges, the touched one and the other, have contacts in the reply, so the phase
      // check above covers each
      for (const p of points) expect(first.some((x) => x.pointLon === p.lon), `contacts with ${p.lon === touched ? 'the touched' : 'the other'} edge`).toBe(true)
      const nextAfterDay = (lon: number): unknown[] => {
        const x = first.find((c) => c.pointLon === lon && c.jdUt > ut.window.end) as TransitContact
        return [x.motion, x.pass, new Date((x.jdUt - 2440587.5) * 86_400_000).toISOString().slice(0, 10)]
      }
      expect(nextAfterDay(touched)).toEqual([motion, pass, date])
      if (other !== null) expect(nextAfterDay(edge === 'upper' ? norm(arc.lo) : norm(arc.hi)), 'the other edge').toEqual(other)
      // the scan alone (the touch removed) reaches the noise band: there the phases disagree, except at the direct
      // station well inside the day
      const untouched = points.map((p) => ({ ...p, birth: { start: ut.window.start, end: ut.window.end } }))
      const split = new Set(Array.from({ length: 24 }, (_, k) => JSON.stringify(shape(ask(untouched, k))))).size
      expect(split, 'replies without the touch').toBe(untouchedReplies)
    },
  )

  it('§5.3, §5.4 (F11): under topocentric positions an unknown-time graha’s contacts with its own edges near a station can depend on the window start', () => {
    // Saturn born at Chennai on 2026-07-26: its geocentric station 2026-07-26T18:57:34Z lies 27 min after U1
    const input = unknownBirth(CHENNAI, [2026, 7, 26])
    // the window starts U0 − 10 d + `after` days
    const reply = (s: CalcSettings, after: number): unknown[] => {
      const natal = natalOf(input, s)
      const U0 = (natal.unknownTime as NonNullable<ChartResult['unknownTime']>).window.start
      return transitContactsFrom(natal, ['Sa'], ['Sa'], U0 - 10 + after, U0 + 400).contacts.map((x) => [
        x.pointLon.toFixed(9),
        x.motion,
        x.pass,
        new Date((x.jdUt - 2440587.5) * 86_400_000).toISOString().slice(0, 16),
      ])
    }
    // the upper edge, λ(U1) on the parallax wobble: listed as pass 2 from phase 0 + 10 min, and so its 2027-03-15
    // contact is pass 3 from there and pass 1 from phase 1. Phase 0's own reply is decided by SE's noise (its grid point
    // lies 0.28 ms after U1, 2.8e-13° above λ(U1)) and is not asserted (fix round 7, §5.3)
    const TEN_MINUTES_DAYS = 10 / 1440
    expect(reply(TOPO, TEN_MINUTES_DAYS)).toEqual([
      ['350.519395359', 'retrograde', 2, '2026-07-26T18:51'],
      ['350.518510385', 'retrograde', 2, '2026-07-27T19:21'],
      ['350.518510385', 'direct', 3, '2027-03-15T08:34'],
      ['350.519395359', 'direct', 3, '2027-03-15T08:45'],
    ])
    expect(reply(TOPO, 1 / 24)).toEqual([
      ['350.518510385', 'retrograde', 2, '2026-07-27T19:21'],
      ['350.518510385', 'direct', 3, '2027-03-15T08:34'],
      ['350.519395359', 'direct', 1, '2027-03-15T08:45'],
    ])
    // geocentric, phases 0 and 1 and phase 0 + 10 min give the same reply: the station is 27 min past U1, outside the
    // touch's band, so the return to λ(U1) is listed as pass 2 and the 2027-03-15 contact is pass 3
    const geo = [
      ['350.519163689', 'retrograde', 2, '2026-07-26T19:25'],
      ['350.518279275', 'retrograde', 2, '2026-07-27T19:25'],
      ['350.518279275', 'direct', 3, '2027-03-15T08:32'],
      ['350.519163689', 'direct', 3, '2027-03-15T08:43'],
    ]
    for (const after of [0, TEN_MINUTES_DAYS, 1 / 24]) expect(reply(DEFAULT, after), `geocentric from phase 0 + ${after} d`).toEqual(geo)
  })

  it('the natal points (§5.1): the chart’s Lagna and grahas; under an unknown time the two edges of each day range, and no Lagna', () => {
    const ref = natalOf(REFERENCE, DEFAULT)
    const instant = { start: ref.time.jdUt, end: ref.time.jdUt }
    expect(natalContactPoints(ref, ['As', 'Mo', 'Ke'])).toEqual([
      { point: 'As', lon: ref.lagna.lon },
      { point: 'Mo', lon: ref.bodies.Mo.lon, birth: instant },
      { point: 'Ke', lon: ref.bodies.Ke.lon, birth: instant },
    ])
    const unk = natalOf(UNKNOWN, DEFAULT)
    const arcs = unk.unknownTime?.arcs
    const day = unk.unknownTime?.window
    if (arcs === undefined || day === undefined) throw new Error('no day ranges')
    const birth = { start: day.start, end: day.end }
    const expected = PLANET_IDS.flatMap((p) => {
      const a = norm(arcs[p].lo)
      const b = norm(arcs[p].hi)
      return a === b ? [{ point: p, lon: a, birth }] : [{ point: p, lon: Math.min(a, b), birth }, { point: p, lon: Math.max(a, b), birth }]
    })
    expect(natalContactPoints(unk, [...PLANET_IDS])).toEqual(expected)
    // every graha moves over a day, so each gives two edges here
    expect(expected).toHaveLength(18)
    const w = { startJdUt: 2460676.5, endJdUt: 2461041.5 }
    expect(errorOf(() => transitContacts({ input: UNKNOWN, settings: DEFAULT, bodies: ['Sa'], natalPoints: ['Mo', 'As'], ...w }))).toEqual({
      code: 'INVALID_INPUT',
      message: 'transitContacts: the birth time is unknown, so the Lagna is not a natal point',
    })
    // the reply lists both edges as separate points, in ascending longitude
    const r = transitContacts({ input: UNKNOWN, settings: DEFAULT, bodies: ['Mo'], natalPoints: ['Su'], ...w })
    expect([...new Set(r.contacts.map((x) => x.pointLon))].sort((a, b) => a - b)).toEqual(expected.filter((p) => p.point === 'Su').map((p) => p.lon))
  })

  it('a lookback clipped by the ephemeris start counts passes from there (§5.4, §11 D7, §7.1 item 4)', () => {
    // Derived from the scan (§7.1 item 4), Saturn under the default settings: retrograde at jdUtMin (JD 2378496.548) at
    // 107.73°, it stations direct at jdUtMin + 93.5 d (102.26°), retrograde at + 338.1 d (122.95°) and direct at
    // + 472.9 d (116.04°). Every scan instant below is checked to 0.1 d, as days after jdUtMin, and each listed contact
    // is a scan crossing at the same instant.
    const { jdUtMin } = ephemerisRange()
    const t1 = jdUtMin + 1000
    // GO5's scan of one point: lo = max(jdUtMin, t0 − 400) for a twin with the lookback, lo = t0 for one without
    const scanOf = (lon: number, lo: number, t0: number): TransitScan => {
      const scan = scanTransits(DEFAULT, REFERENCE.place, ['Sa'], lo, t0, t1, { kind: 'arc', b0: [lon] })[0]
      if (scan === undefined) throw new Error('no Saturn scan')
      return scan
    }
    // the crossings at the point itself (§5.2 step 3), as [motion, instant]
    const atPoint = (scan: TransitScan): [string, number][] => (scan.crossings[0] ?? []).filter(atPointOf).map((c) => [c.motion, c.jdUt])
    const contacts = (lon: number, t0: number): [string, number, number][] =>
      transitContactsAt(DEFAULT, REFERENCE.place, ['Sa'], [{ point: 'Su', lon }], t0, t1).contacts.map((c) => [c.motion, c.pass, c.jdUt])
    const expectDays = (got: number[], want: number[], label: string): void => {
      expect(got, label).toHaveLength(want.length)
      got.forEach((x, i) => expect(Math.abs(x - jdUtMin - (want[i] as number)), `${label} #${i}`).toBeLessThan(0.1))
    }
    const atMin = scanOf(105, jdUtMin, jdUtMin)
    expect(atMin.initial.retrograde).toBe(true)
    expect(Math.abs(atMin.initial.lon - 107.73)).toBeLessThan(0.01)
    expect(atMin.stations.slice(0, 3).map((h) => h.retrograde)).toEqual([false, true, false])
    expectDays(atMin.stations.slice(0, 3).map((h) => h.jdUt), [93.5, 338.1, 472.9], 'stations')

    // (a) A run inside the clipped lookback. 120° lies in the loop of + 338.1 d and above 107.73°, so Saturn crosses it
    // only in that loop: direct at + 279.7 d, retrograde at + 398.8 d, direct at + 543.1 d. From t0 = jdUtMin + 300 the
    // lookback is clipped to jdUtMin and holds the direct crossing, pass 1.
    const t0a = jdUtMin + 300
    expect(t0a - CONTACT_LOOKBACK_DAYS).toBeLessThan(jdUtMin)
    const runA = atPoint(scanOf(120, jdUtMin, t0a))
    expect(runA.map(([m]) => m)).toEqual(['direct', 'retrograde', 'direct'])
    expectDays(runA.map(([, t]) => t), [279.7, 398.8, 543.1], '(a) crossings')
    expect(contacts(120, t0a)).toEqual([
      ['retrograde', 2, runA[1]?.[1]],
      ['direct', 3, runA[2]?.[1]],
    ])
    // without the lookback the scan begins with the retrograde crossing, which a twin would then number 1
    const runA0 = atPoint(scanOf(120, t0a, t0a))
    expect(runA0.map(([m]) => m)).toEqual(['retrograde', 'direct'])
    expectDays(runA0.map(([, t]) => t), [398.8, 543.1], '(a) crossings without the lookback')

    // (b) A run under way at jdUtMin. Saturn is retrograde there above 105° and stations direct below it, so it crossed
    // 105° direct before jdUtMin, outside the ephemeris: it reached its retrograde station, above 107.73°, moving direct
    // from below. After jdUtMin it crosses 105° retrograde at + 35.0 d and direct at + 150.5 d.
    const runB = atPoint(atMin)
    expect(runB.map(([m]) => m)).toEqual(['retrograde', 'direct'])
    expectDays(runB.map(([, t]) => t), [35.0, 150.5], '(b) crossings')
    // from jdUtMin + 10 the run counts from 1 at its first crossing after jdUtMin, though that crossing is retrograde:
    // the exception to INV-GO5-2 that D7 names (geometrically these are passes 2 and 3)
    const runB10 = atPoint(scanOf(105, jdUtMin, jdUtMin + 10))
    expect(runB10.map(([m]) => m)).toEqual(['retrograde', 'direct'])
    expectDays(runB10.map(([, t]) => t), [35.0, 150.5], '(b) crossings from jdUtMin + 10')
    expect(contacts(105, jdUtMin + 10)).toEqual([
      ['retrograde', 1, runB10[0]?.[1]],
      ['direct', 2, runB10[1]?.[1]],
    ])
    // from jdUtMin + 100 the retrograde crossing lies in the clipped lookback as pass 1, and the direct one is pass 2
    const runB100 = atPoint(scanOf(105, jdUtMin, jdUtMin + 100))
    expect(runB100.map(([m]) => m)).toEqual(['retrograde', 'direct'])
    expectDays(runB100.map(([, t]) => t), [35.0, 150.5], '(b) crossings from jdUtMin + 100')
    expect(contacts(105, jdUtMin + 100)).toEqual([['direct', 2, runB100[1]?.[1]]])
    const runB0 = atPoint(scanOf(105, jdUtMin + 100, jdUtMin + 100))
    expect(runB0.map(([m]) => m)).toEqual(['direct'])
    expectDays(runB0.map(([, t]) => t), [150.5], '(b) crossings without the lookback')
  })
})

// ---------------------------------------------------------------------------------------------------
// External vectors (IR-GO §6; §7.1 item 5)
// ---------------------------------------------------------------------------------------------------

type SignRow = [number, Instant, Instant, string, string]
function expectGo1(v: Vector, s: CalcSettings, expected: Record<string, { signs: SignRow[]; vakra?: [Instant, Instant][] }>): TransitSignSpans {
  const w = windowOf(v)
  const bodies = Object.keys(expected) as PlanetId[]
  const r = transitSignSpans({ input: ANY, settings: s, bodies, startJdUt: w.t0, endJdUt: w.t1 })
  for (const body of bodies) {
    const want = expected[body] as { signs: SignRow[]; vakra?: [Instant, Instant][] }
    const got = spansOf(r, body)
    const label = `${v.id} ${body}`
    expect(got.signs.map((x) => [x.sign, x.enteredBy, x.leftBy]), label).toEqual(want.signs.map((x) => [x[0], x[3], x[4]]))
    got.signs.forEach((x, i) => {
      const row = want.signs[i] as SignRow
      expectInstant(x.start, row[1], w, v.tolerance?.seconds, `${label} #${i} start`)
      expectInstant(x.end, row[2], w, v.tolerance?.seconds, `${label} #${i} end`)
    })
    if (want.vakra !== undefined) {
      expect(got.vakra, label).toHaveLength(want.vakra.length)
      got.vakra.forEach((x, i) => {
        const row = want.vakra?.[i] as [Instant, Instant]
        expectInstant(x.start, row[0], w, v.tolerance?.seconds, `${label} vakra #${i} start`)
        expectInstant(x.end, row[1], w, v.tolerance?.seconds, `${label} vakra #${i} end`)
      })
    }
  }
  return r
}

type ContactRow = [PlanetId, PlanetId | 'As', number, 'direct' | 'retrograde', number, Instant]
function expectContacts(v: Vector, got: readonly TransitContact[], rows: readonly ContactRow[], pointLon: (row: ContactRow) => number): void {
  const w = windowOf(v)
  expect(got.map((c) => [c.body, c.point, c.pointLon, c.motion, c.pass]), v.id).toEqual(rows.map((r) => [r[0], r[1], pointLon(r), r[3], r[4]]))
  got.forEach((c, i) => expectInstant(c.jdUt, (rows[i] as ContactRow)[5], w, v.tolerance?.seconds, `${v.id} #${i}`))
}

describe('GO1 external vectors (IR-GO §6.1)', () => {
  it('V-GO1-01: Saturn 2022–2023, the retrograde exit and re-entry as separate spans (VAYA)', () => {
    const v = vec('V-GO1-01')
    expectGo1(v, settingsOfVector(v), v.expected as never)
  })

  it('V-GO1-02: mean Rāhu and Ketu 2025 under alwaysRetrograde true and false (VAYA)', () => {
    const v = vec('V-GO1-02')
    for (const extra of v.request['settingsEach'] as Record<string, unknown>[]) expectGo1(v, settingsOfVector(v, extra), v.expected as never)
  })

  it('V-GO1-03 and V-GO1-03b: Mercury’s loop over Cancer 2026 (PAC-NL26), and the window cut inside it', () => {
    for (const id of ['V-GO1-03', 'V-GO1-03b']) {
      const v = vec(id)
      expectGo1(v, settingsOfVector(v), v.expected as never)
    }
  })

  it('V-GO1-04: Jupiter and Saturn under True Puṣya, the IST date of each end (TEMPORA), and the instants under ruling C1 (COMPUTED)', () => {
    const v = vec('V-GO1-04')
    const r = expectGo1(v, settingsOfVector(v), v.expected as never)
    const computed = v.computed as { seconds: number } & Record<string, { ends: string[]; vakra: [Instant, Instant][] }>
    // §6.1, §7.1 item 5 (fix round 7): 2 s, the ΔT difference, the rounding to the second and Saturn's station noise
    expect(computed.seconds).toBe(2)
    const w = windowOf(v)
    for (const body of ['Ju', 'Sa'] as const) {
      const c = computed[body] as { ends: string[]; vakra: [Instant, Instant][] }
      const got = spansOf(r, body)
      expect(got.signs.slice(0, -1).map((x) => x.end)).toHaveLength(c.ends.length)
      got.signs.slice(0, -1).forEach((x, i) => expectInstant(x.end, c.ends[i] as string, w, computed.seconds, `${body} computed end #${i}`))
      expect(got.vakra).toHaveLength(c.vakra.length)
      got.vakra.forEach((x, i) => {
        expectInstant(x.start, (c.vakra[i] as [Instant, Instant])[0], w, computed.seconds, `${body} computed vakra #${i}`)
        expectInstant(x.end, (c.vakra[i] as [Instant, Instant])[1], w, computed.seconds, `${body} computed vakra #${i}`)
      })
    }
    // §6.1 notes: the page's minute, label by label, minus the C1 instant (a1…a6 Jupiter's ends, b1…b3 Saturn's)
    const printed = v['printedMinutes'] as { ist: Record<string, string>; pageMinusComputedMinutes: Record<string, number> }
    const computedEnds: Record<string, string> = {}
    for (const [body, prefix] of [['Ju', 'a'], ['Sa', 'b']] as const) (computed[body] as { ends: string[] }).ends.forEach((e, i) => (computedEnds[`${prefix}${i + 1}`] = e))
    expect(Object.keys(printed.ist).sort()).toEqual(Object.keys(computedEnds).sort())
    const minutes = Object.fromEntries(
      Object.entries(printed.ist).map(([label, ist]) => [label, Math.round((Date.parse(`${ist}+05:30`) - Date.parse(computedEnds[label] as string)) / 60_000)]),
    )
    expect(minutes).toEqual(printed.pageMinusComputedMinutes)
  })
})

describe('GO2 external vectors (IR-GO §6.2)', () => {
  type Expect = { occupy: [Instant, Instant][]; aspect: [Instant, Instant, number][] }
  const check = (v: Vector, body: 'Ju' | 'Sa', target: number, want: Expect): void => {
    const w = windowOf(v)
    const r = gocaraAspectSpans({ input: ANY, settings: settingsOfVector(v), body, targetSign: target, startJdUt: w.t0, endJdUt: w.t1 })
    const label = `${v.id} ${body} → ${target}`
    expect([r.occupy.length, r.aspect.map((a) => a.nth)], label).toEqual([want.occupy.length, want.aspect.map((a) => a[2])])
    r.occupy.forEach((s, i) => {
      expectInstant(s.start, (want.occupy[i] as [Instant, Instant])[0], w, v.tolerance?.seconds, `${label} occupy #${i}`)
      expectInstant(s.end, (want.occupy[i] as [Instant, Instant])[1], w, v.tolerance?.seconds, `${label} occupy #${i}`)
    })
    r.aspect.forEach((s, i) => {
      expectInstant(s.start, (want.aspect[i] as [Instant, Instant, number])[0], w, v.tolerance?.seconds, `${label} aspect #${i}`)
      expectInstant(s.end, (want.aspect[i] as [Instant, Instant, number])[1], w, v.tolerance?.seconds, `${label} aspect #${i}`)
    })
  }

  it('V-GO2-01: Saturn 2022–2025 on Leo, Pisces and Scorpio (VAYA)', () => {
    const v = vec('V-GO2-01')
    for (const [t, want] of Object.entries(v.expected as Record<string, Expect>)) check(v, 'Sa', Number(t), want)
  })

  it('V-GO2-02: Jupiter 2025 on Gemini, Sagittarius, Pisces and Virgo (VAYA)', () => {
    const v = vec('V-GO2-02')
    for (const [t, want] of Object.entries(v.expected as Record<string, Expect>)) check(v, 'Ju', Number(t), want)
  })

  it('V-GO2-03: Jupiter on Aries and Saturn on Capricorn under True Puṣya (TEMPORA)', () => {
    const v = vec('V-GO2-03')
    for (const c of v.request['cases'] as { body: 'Ju' | 'Sa'; targetSign: number }[]) {
      check(v, c.body, c.targetSign, (v.expected as Record<string, Expect>)[`${c.body}/${c.targetSign}`] as Expect)
    }
  })
})

describe('GO3 external vectors (IR-GO §6.3)', () => {
  const ask = (v: Vector, input: ChartInput, x: number, variant: 'x' | 'xOrLordSign', reference: 'lagna' | 'moon' = 'lagna'): Span[] => {
    const w = windowOf(v)
    return doubleTransitSpans({ input, settings: settingsOfVector(v), x, reference, variant, startJdUt: w.t0, endJdUt: w.t1 }).spans
  }
  const expectSpans = (v: Vector, got: readonly Span[], want: [Instant, Instant][], label: string): void => {
    const w = windowOf(v)
    expect(got, label).toHaveLength(want.length)
    got.forEach((s, i) => {
      expectInstant(s.start, (want[i] as [Instant, Instant])[0], w, v.tolerance?.seconds, `${label} #${i} start`)
      expectInstant(s.end, (want[i] as [Instant, Instant])[1], w, v.tolerance?.seconds, `${label} #${i} end`)
    })
  }

  it('the reference chart’s Lagna is Cancer under Lahiri and True Puṣya, and its Moon too (the vectors count from Cancer)', () => {
    for (const s of [DEFAULT, PUSHYA]) {
      const c = natalOf(REFERENCE, s)
      expect([c.lagna.sign, c.bodies.Mo.sign, c.bodies.Ve.sign]).toEqual([3, 3, 4])
    }
    expect([natalOf(POLAR, DEFAULT).lagna.sign, natalOf(POLAR, DEFAULT).bodies.Ve.sign]).toEqual([3, 1])
  })

  it('V-GO3-01: every bhāva from a Cancer Lagna under True Puṣya, 2027–2028 (TEMPORA Table A)', () => {
    const v = vec('V-GO3-01')
    for (const [x, want] of Object.entries(v.expected as Record<string, [Instant, Instant][]>)) expectSpans(v, ask(v, REFERENCE, Number(x), 'x'), want, `x=${x}`)
  })

  it('V-GO3-02: LOVA’s five periods of jointly held signs, read as bhāvas from the reference chart’s Cancer Lagna, with the splits it prints at Saturn’s retrograde re-entries, each date within one civil day; the rule’s spans as SE gives them', () => {
    const v = vec('V-GO3-02')
    const w = windowOf(v)
    const days = (a: string, b: string): number => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000
    const utDate = (jd: number): string => isoOf(jd).slice(0, 10)
    const expected = v.expected as {
      printed: { x: number; edge: 'start' | 'end'; holds: string; date: string; text: string }[]
      gaps: { x: number; from: string; to: string }[]
    }
    // the ten dates of the five periods (Pi 2002–2003; Cn and Sc in 2003; Le and Sg 2003–2004; Vi and Cp 2004–2005; Pi in
    // 2005), nine distinct: July 30th, 2003 ends the first and starts the third
    expect([...new Set(expected.printed.map((p) => p.date))].sort()).toEqual(
      ['2002-07-24', '2003-01-09', '2003-04-08', '2003-07-30', '2004-08-28', '2004-09-06', '2005-01-14', '2005-05-27', '2005-09-27'],
    )
    for (const p of expected.printed) {
      const at = jdOfUtc(p.holds)
      const span = ask(v, REFERENCE, p.x, 'x').find((s) => s.start <= at && at < s.end)
      if (span === undefined) throw new Error(`x=${p.x}: no span holds ${p.holds} (LOVA: ${p.text})`)
      const t = p.edge === 'start' ? span.start : span.end
      const label = `x=${p.x} ${p.edge} of the span holding ${p.holds}: UT ${utDate(t)}, IST ${istDate(t)}; LOVA “${p.text}”`
      expect(Math.max(days(utDate(t), p.date), days(istDate(t), p.date)), label).toBeLessThanOrEqual(1)
    }
    // the splits LOVA prints: while Saturn is back in Taurus (2003) and in Gemini (2005), no span of the period's house
    for (const g of expected.gaps) {
      const [a, b] = [jdOfUtc(g.from), jdOfUtc(g.to)]
      const meets = ask(v, REFERENCE, g.x, 'x').filter((s) => s.start <= b && a < s.end)
      expect(meets, `x=${g.x} in [${g.from}, ${g.to}]`).toEqual([])
    }
    const computed = v.computed as { seconds: number; spans: Record<string, [string, string][]> }
    for (const [x, want] of Object.entries(computed.spans)) {
      const got = ask(v, REFERENCE, Number(x), 'x')
      expect(got, `x=${x}`).toHaveLength(want.length)
      got.forEach((s, i) => {
        expectInstant(s.start, (want[i] as [string, string])[0], w, computed.seconds, `x=${x} #${i} start`)
        expectInstant(s.end, (want[i] as [string, string])[1], w, computed.seconds, `x=${x} #${i} end`)
      })
    }
  })

  it('V-GO3-03: every bhāva from a Cancer Lagna in 2025 (VAYA)', () => {
    const v = vec('V-GO3-03')
    for (const [x, want] of Object.entries(v.expected as Record<string, [Instant, Instant][]>)) expectSpans(v, ask(v, REFERENCE, Number(x), 'x'), want, `x=${x}`)
  })

  it('V-GO3-04: the inclusive reading of xOrLordSign, and the lord in X’s own sign (Tromsø)', () => {
    const v = vec('V-GO3-04')
    const x = v.request['x'] as number
    const want = v.expected as Record<string, Record<'x' | 'xOrLordSign', [Instant, Instant][]>>
    for (const [name, input] of [['reference', REFERENCE], ['polar', POLAR]] as const) {
      for (const variant of ['x', 'xOrLordSign'] as const) expectSpans(v, ask(v, input, x, variant), want[name]?.[variant] ?? [], `${name} ${variant}`)
    }
  })

  it('V-GO3-05: an unknown birth time answers from the Moon when her sign holds all day, and refuses the Lagna', () => {
    const v = vec('V-GO3-05')
    const charts: Record<string, ChartInput> = { unknownTime: UNKNOWN, ...(v['charts'] as Record<string, ChartInput>), reference: REFERENCE }
    const expected = v.expected as Record<string, { reference: 'lagna' | 'moon'; x: number; variant: 'x' | 'xOrLordSign'; error?: { code: string; message: string }; equals?: { chart: string; reference: 'lagna' | 'moon'; x: number; variant: 'x' | 'xOrLordSign' } }[]>
    for (const [name, rows] of Object.entries(expected)) {
      for (const row of rows) {
        const run = (): Span[] => ask(v, charts[name] as ChartInput, row.x, row.variant, row.reference)
        if (row.error !== undefined) expect(errorOf(run), `${name} ${row.reference}`).toEqual(row.error)
        else if (row.equals !== undefined) {
          const e = row.equals
          expect(run(), `${name} ${row.reference} x=${row.x}`).toEqual(ask(v, charts[e.chart] as ChartInput, e.x, e.variant, e.reference))
        }
      }
    }
    // the two answered rows are V-GO3-03's Sagittarius and V-GO3-04's [t0, 2025-05-14T17:06Z)
    expect(ask(v, UNKNOWN, 6, 'x', 'moon')).toEqual(ask(vec('V-GO3-03'), REFERENCE, 6, 'x'))
  })
})

describe('GO5 external vectors (IR-GO §6.4)', () => {
  const at = (v: Vector, s: CalcSettings): TransitContact[] => {
    const w = windowOf(v)
    return transitContactsAt(s, ANY.place, v.request['bodies'] as PlanetId[], v.request['points'] as ContactPoint[], w.t0, w.t1).contacts
  }

  it.each(['V-GO5-01', 'V-GO5-02', 'V-GO5-03', 'V-GO5-04'])('%s', (id) => {
    const v = vec(id)
    expectContacts(v, at(v, settingsOfVector(v)), v.expected as ContactRow[], (r) => r[2])
  })

  it('V-GO5-05: Jupiter over both edges of the unknown-time Moon’s day range, and the Lagna refused', () => {
    const v = vec('V-GO5-05')
    const w = windowOf(v)
    const want = v.expected as { points: number[]; contacts: ContactRow[]; asError: { natalPoints: (PlanetId | 'As')[]; code: string; message: string } }
    const natal = natalOf(UNKNOWN, DEFAULT)
    const points = natalContactPoints(natal, ['Mo']).map((p) => p.lon)
    // the chart's own edges, as printed to 1e-6° (IR-GO §6.4: the Moon at the chart's U0 and U1, in UT1)
    expect(points).toHaveLength(2)
    points.forEach((p, i) => expect(Math.abs(p - (want.points[i] as number)), `edge ${i}`).toBeLessThanOrEqual(1e-6))
    const r = transitContacts({ input: UNKNOWN, settings: DEFAULT, bodies: ['Ju'], natalPoints: ['Mo'], startJdUt: w.t0, endJdUt: w.t1 })
    expectContacts(v, r.contacts, want.contacts, (row) => points[row[2]] as number)
    expect(errorOf(() => transitContacts({ input: UNKNOWN, settings: DEFAULT, bodies: ['Ju'], natalPoints: want.asError.natalPoints, startJdUt: w.t0, endJdUt: w.t1 }))).toEqual({
      code: want.asError.code,
      message: want.asError.message,
    })
  })

  it('V-GO5-06: the true node crosses one level seven times, passes 1 to 7, under alwaysRetrograde true and false', () => {
    const v = vec('V-GO5-06')
    for (const extra of v.request['settingsEach'] as Record<string, unknown>[]) expectContacts(v, at(v, settingsOfVector(v, extra)), v.expected as ContactRow[], (r) => r[2])
  })
})

describe('derived edge-case vectors (IR-GO §6.5)', () => {
  it('V-GO-D-01: a repeated local hour: GO1 and GO2 answer without an offset; GO3 and GO5 need one', () => {
    const v = vec('V-GO-D-01')
    const w = windowOf(v)
    const input = v.request['input'] as ChartInput
    const withOffset = (m: number): ChartInput => ({ ...input, offsetChoice: { offsetMinutes: m } })
    const go1 = (i: ChartInput): unknown => transitSignSpans({ input: i, settings: DEFAULT, bodies: ['Ju', 'Sa', 'Mo'], startJdUt: w.t0, endJdUt: w.t1 })
    const go2 = (i: ChartInput): unknown => gocaraAspectSpans({ input: i, settings: DEFAULT, body: 'Sa', targetSign: 4, startJdUt: w.t0, endJdUt: w.t1 })
    const go3 = (i: ChartInput) => () => doubleTransitSpans({ input: i, settings: DEFAULT, x: 7, reference: 'lagna', variant: 'xOrLordSign', startJdUt: w.t0, endJdUt: w.t1 })
    const go5 = (i: ChartInput) => () => transitContacts({ input: i, settings: DEFAULT, bodies: ['Sa', 'Ra'], natalPoints: ['As', 'Mo'], startJdUt: w.t0, endJdUt: w.t1 })
    expect(codeOf(go3(input))).toBe('TIME_UNRESOLVED')
    expect(codeOf(go5(input))).toBe('TIME_UNRESOLVED')
    for (const m of v.request['offsets'] as number[]) {
      expect(go1(input)).toEqual(go1(withOffset(m)))
      expect(go2(input)).toEqual(go2(withOffset(m)))
      const natal = natalOf(withOffset(m), DEFAULT)
      expect(natal.time.offsetMinutes).toBe(m)
      expect(go5(withOffset(m))()).toEqual(transitContactsFrom(natal, ['Sa', 'Ra'], ['As', 'Mo'], w.t0, w.t1))
      expect(codeOf(go3(withOffset(m)))).toBe('no error')
    }
    // the two offsets are an hour apart, so the Lagna (and with it GO5's As contacts) differs
    expect(natalOf(withOffset(-240), DEFAULT).lagna.lon).not.toBe(natalOf(withOffset(-300), DEFAULT).lagna.lon)
  })

  it('V-GO-D-03: each of its settings is a bench case of INV-GO1-1 and INV-GO5-1 above (V-GO-D-02 drives INV-GO1-3)', () => {
    for (const p of vec('V-GO-D-03').request['settingsEach'] as Record<string, unknown>[]) {
      expect(INV_CASES.some((c) => c.input === BENCH && isDeepStrictEqual(c.s, settingsOf(p))), JSON.stringify(p)).toBe(true)
    }
  })
})

describe('IR-GO.json: provenance classes (IR-GO, the labels at its head)', () => {
  it('every vector of §6 is present once, with one of the three provenance classes and a source or a working', () => {
    const ids = FIXTURE.vectors.map((v) => v.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ['V-GO1-01', 'V-GO1-02', 'V-GO1-03', 'V-GO1-03b', 'V-GO1-04', 'V-GO2-01', 'V-GO2-02', 'V-GO2-03', 'V-GO3-01', 'V-GO3-02', 'V-GO3-03', 'V-GO3-04', 'V-GO3-05', 'V-GO5-01', 'V-GO5-02', 'V-GO5-03', 'V-GO5-04', 'V-GO5-05', 'V-GO5-06', 'V-GO-D-01', 'V-GO-D-02', 'V-GO-D-03']) {
      expect(ids, id).toContain(id)
    }
    for (const v of FIXTURE.vectors) {
      expect(['published', 'derived from published', 'derived'], v.id).toContain(v.provenance)
      if (v.provenance === 'published') expect(typeof v['obtained'], v.id).toBe('string')
      else expect(typeof v['working'], v.id).toBe('string')
      if (v.provenance !== 'derived') expect((v['source'] as string[]).length, v.id).toBeGreaterThan(0)
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// Errors and cancellation (IR-GO §2.1, §3.2, §4.2, §5.1; §7.1 item 6)
// ---------------------------------------------------------------------------------------------------

describe('errors and cancellation', () => {
  const S = 2460676.5
  const W = { startJdUt: S, endJdUt: S + 365 }
  const chart = { input: REFERENCE, settings: DEFAULT }
  const go1 = (over: Record<string, unknown>) => () => transitSignSpans({ ...chart, bodies: ['Sa'], ...W, ...over } as never)
  const go2 = (over: Record<string, unknown>) => () => gocaraAspectSpans({ ...chart, body: 'Ju', targetSign: 3, ...W, ...over } as never)
  const go3 = (over: Record<string, unknown>) => () => doubleTransitSpans({ ...chart, x: 7, reference: 'lagna', variant: 'x', ...W, ...over } as never)
  const go5 = (over: Record<string, unknown>) => () => transitContacts({ ...chart, bodies: ['Sa'], natalPoints: ['As', 'Mo'], ...W, ...over } as never)
  const ENTRIES = { go1, go2, go3, go5 }

  it('the window rule of §1 (transits §1.3) for each entry', () => {
    const { jdUtMin, jdUtMax } = ephemerisRange()
    for (const [name, f] of Object.entries(ENTRIES)) {
      expect(codeOf(f({ startJdUt: Number.NaN })), name).toBe('INVALID_INPUT')
      expect(codeOf(f({ endJdUt: Number.POSITIVE_INFINITY })), name).toBe('INVALID_INPUT')
      expect(codeOf(f({ endJdUt: S })), name).toBe('INVALID_INPUT')
      expect(codeOf(f({ endJdUt: S - 1 })), name).toBe('INVALID_INPUT')
      expect(codeOf(f({ startJdUt: jdUtMin + 1, endJdUt: jdUtMin + 1 + TRANSIT_MAX_WINDOW_DAYS + 1e-6 })), name).toBe('DATE_OUT_OF_RANGE')
      expect(codeOf(f({ startJdUt: jdUtMin - 1e-6, endJdUt: jdUtMin + 10 })), name).toBe('DATE_OUT_OF_RANGE')
      expect(codeOf(f({ startJdUt: jdUtMax - 10, endJdUt: jdUtMax + 1e-6 })), name).toBe('DATE_OUT_OF_RANGE')
      expect(() => f({ endJdUt: S })(), name).toThrow(TransitError)
    }
    // the longest window is allowed: 120 Julian years ending at the range's end
    expect(codeOf(go1({ startJdUt: jdUtMax - TRANSIT_MAX_WINDOW_DAYS, endJdUt: jdUtMax, bodies: ['Sa'] }))).toBe('no error')
  })

  it('the order of the checks (§2.1): an invalid field is refused before the window rule, in every entry', () => {
    const long = { startJdUt: S, endJdUt: S + TRANSIT_MAX_WINDOW_DAYS + 1 }
    // the window alone is DATE_OUT_OF_RANGE for a direct caller
    for (const [name, f] of Object.entries(ENTRIES)) expect(codeOf(f(long)), name).toBe('DATE_OUT_OF_RANGE')
    expect(codeOf(go1({ ...long, bodies: [] }))).toBe('INVALID_INPUT')
    expect(codeOf(go2({ ...long, targetSign: 12 }))).toBe('INVALID_INPUT')
    expect(codeOf(go3({ ...long, x: 0 }))).toBe('INVALID_INPUT')
    expect(codeOf(go5({ ...long, natalPoints: [] }))).toBe('INVALID_INPUT')
    expect(codeOf(() => transitContactsAt(DEFAULT, REFERENCE.place, ['Sa'], [{ point: 'Su', lon: 360 }], long.startJdUt, long.endJdUt))).toBe('INVALID_INPUT')
  })

  it('the bodies of §2.1 (GO1, GO5) and the fields of §3.2, §4.2, §5.1', () => {
    for (const f of [go1, go5]) {
      expect(codeOf(f({ bodies: [] }))).toBe('INVALID_INPUT')
      expect(codeOf(f({ bodies: [...PLANET_IDS, 'Su'] }))).toBe('INVALID_INPUT')
      expect(codeOf(f({ bodies: ['Sa', 'Sa'] }))).toBe('INVALID_INPUT')
      expect(codeOf(f({ bodies: ['As'] }))).toBe('INVALID_INPUT')
      expect(codeOf(f({ bodies: 'Sa' }))).toBe('INVALID_INPUT')
    }
    for (const body of ['Ma', 'Su', 'Ra', undefined]) expect(codeOf(go2({ body })), String(body)).toBe('INVALID_INPUT')
    for (const targetSign of [-1, 12, 1.5, Number.NaN, '3']) expect(codeOf(go2({ targetSign })), String(targetSign)).toBe('INVALID_INPUT')
    for (const x of [0, 13, 1.5, Number.NaN, '7']) expect(codeOf(go3({ x })), String(x)).toBe('INVALID_INPUT')
    expect(codeOf(go3({ reference: 'sun' }))).toBe('INVALID_INPUT')
    expect(codeOf(go3({ variant: 'xOrLord' }))).toBe('INVALID_INPUT')
    expect(codeOf(go5({ natalPoints: [] }))).toBe('INVALID_INPUT')
    expect(codeOf(go5({ natalPoints: ['As', ...PLANET_IDS, 'As'] }))).toBe('INVALID_INPUT')
    expect(codeOf(go5({ natalPoints: ['Mo', 'Mo'] }))).toBe('INVALID_INPUT')
    expect(codeOf(go5({ natalPoints: ['Md'] }))).toBe('INVALID_INPUT')
    expect(codeOf(go5({ natalPoints: ['As', ...PLANET_IDS] }))).toBe('no error')
    // transitContactsAt (§5.2): a list of points, each longitude finite in [0, 360), each label As or a graha id
    const at = (points: unknown) => () => transitContactsAt(DEFAULT, REFERENCE.place, ['Sa'], points as ContactPoint[], S, S + 30)
    for (const lon of [360, -1e-9, Number.NaN, Number.POSITIVE_INFINITY]) expect(codeOf(at([{ point: 'Su', lon }])), String(lon)).toBe('INVALID_INPUT')
    expect(codeOf(at([{ point: 'Xx', lon: 10 }]))).toBe('INVALID_INPUT')
    expect(codeOf(at({ point: 'Su', lon: 10 }))).toBe('INVALID_INPUT')
    // an element that is not an object (fix round 4)
    for (const p of [null, 1, 'Su']) expect(codeOf(at([p])), String(p)).toBe('INVALID_INPUT')
    // a time of birth, when present, is a finite span (§5.2); null is present, undefined is not
    for (const birth of [{ start: S, end: S - 1e-6 }, { start: Number.NaN, end: S }, { start: S, end: Number.POSITIVE_INFINITY }, null, 5]) {
      expect(codeOf(at([{ point: 'Sa', lon: 10, birth }])), JSON.stringify(birth)).toBe('INVALID_INPUT')
    }
    expect(codeOf(at([{ point: 'Sa', lon: 10, birth: { start: S, end: S } }]))).toBe('no error')
    expect(codeOf(at([{ point: 'Sa', lon: 10, birth: undefined }]))).toBe('no error')
    // a touch, when present, is a station {jdUt, retrograde} within 5 min of the time of birth (§5.2, D12; fix round 5)
    const day = { start: S, end: S + 1 }
    const outside = [{ jdUt: S + 1.01, retrograde: true }, { jdUt: S - 0.01, retrograde: false }]
    for (const touch of [null, 5, { retrograde: true }, { jdUt: Number.NaN, retrograde: true }, { jdUt: S + 0.5, retrograde: 'yes' }, ...outside]) {
      expect(codeOf(at([{ point: 'Sa', lon: 10, birth: { ...day, touch } }])), JSON.stringify(touch)).toBe('INVALID_INPUT')
    }
    for (const jdUt of [S - 1e-6, S, S + 0.5, S + 1, S + 1.001]) {
      expect(codeOf(at([{ point: 'Sa', lon: 10, birth: { ...day, touch: { jdUt, retrograde: false } } }])), String(jdUt - S)).toBe('no error')
    }
    expect(codeOf(at([{ point: 'As', lon: 0 }, { point: 'As', lon: 359.999 }]))).toBe('no error')
  })

  it('an aborted signal gives CANCELLED before any work, and a signal aborted mid-way stops a long request', () => {
    const aborted = { aborted: true }
    expect(codeOf(() => transitSignSpans({ ...chart, bodies: ['Sa'], ...W }, { signal: aborted }))).toBe('CANCELLED')
    expect(codeOf(() => gocaraAspectSpans({ ...chart, body: 'Sa', targetSign: 1, ...W }, { signal: aborted }))).toBe('CANCELLED')
    expect(codeOf(() => doubleTransitSpans({ ...chart, x: 1, reference: 'moon', variant: 'x', ...W }, { signal: aborted }))).toBe('CANCELLED')
    expect(codeOf(() => transitContacts({ ...chart, bodies: ['Sa'], natalPoints: ['Mo'], ...W }, { signal: aborted }))).toBe('CANCELLED')
    let reads = 0
    const later = {
      get aborted(): boolean {
        reads += 1
        return reads > 2
      },
    }
    // the Moon over 120 years: about 87 700 grid samples (IR-GO §9.3), stopped at its first or second thousand evaluations
    expect(codeOf(() => transitSignSpans({ ...chart, bodies: ['Mo'], startJdUt: S - 36_500, endJdUt: S + 7_000 }, { signal: later }))).toBe('CANCELLED')
    expect(reads).toBe(3)
  })

  it('through main’s handler (the IC validator first): a window past the range is INVALID_INPUT at the instant; a valid request answers the engine’s value', async () => {
    const H = engineHandlers({ appVersion: 'transit-spans-test' })
    const { jdUtMin, jdUtMax } = ephemerisRange()
    const requests = {
      transitSignSpans: { ...chart, bodies: ['Sa', 'Ra'] },
      gocaraAspectSpans: { ...chart, body: 'Sa', targetSign: 4 },
      doubleTransitSpans: { ...chart, x: 7, reference: 'lagna', variant: 'xOrLordSign' },
      transitContacts: { ...chart, bodies: ['Sa', 'Ju'], natalPoints: ['As', 'Mo'] },
    } as const
    const engine = {
      transitSignSpans: (r: unknown) => transitSignSpans(r as never),
      gocaraAspectSpans: (r: unknown) => gocaraAspectSpans(r as never),
      doubleTransitSpans: (r: unknown) => doubleTransitSpans(r as never),
      transitContacts: (r: unknown) => transitContacts(r as never),
    }
    for (const [channel, base] of Object.entries(requests) as [keyof typeof requests, Record<string, unknown>][]) {
      const ipc = (arg: unknown) => invokeHandler(H[IPC[channel]] as never, arg)
      expect(await ipc({ ...base, startJdUt: jdUtMin - 1e-6, endJdUt: jdUtMin + 10 }), channel).toMatchObject({
        ok: false,
        error: { code: 'INVALID_INPUT', message: expect.stringMatching(/^request\.startJdUt: /) },
      })
      expect(await ipc({ ...base, startJdUt: jdUtMax - 10, endJdUt: jdUtMax + 1e-6 }), channel).toMatchObject({
        ok: false,
        error: { code: 'INVALID_INPUT', message: expect.stringMatching(/^request\.endJdUt: /) },
      })
      const ok = { ...base, ...W }
      expect(await ipc(ok), channel).toEqual({ ok: true, value: engine[channel](ok) })
    }
    // the engine's own code for a direct caller (§1, IR-GO §11 D4)
    expect(codeOf(go1({ startJdUt: jdUtMin - 1e-6, endJdUt: jdUtMin + 10 }))).toBe('DATE_OUT_OF_RANGE')
    // GO5's lookback is 400 d, longer than Saturn's longest loop shadow, 336.5 d (§5.2 step 1, §5.3); one that would leave
    // the range is clipped, never refused. The touch's band is 5 min and its drop margin 10 min (§5.1 step 4, §5.2 step 5)
    expect([CONTACT_LOOKBACK_DAYS, TOUCH_BAND_DAYS, TOUCH_DROP_DAYS]).toEqual([400, 5 / 1440, 10 / 1440])
    expect(codeOf(() => transitContactsAt(DEFAULT, REFERENCE.place, ['Sa'], [{ point: 'Su', lon: 1 }], jdUtMin + CONTACT_LOOKBACK_DAYS / 2, jdUtMin + 1000))).toBe('no error')
  })
})
