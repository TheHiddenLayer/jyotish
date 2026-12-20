/**
 * yogas §4 on computed charts with an unknown birth time: an item is applicable when none of the unknown-time keys of
 * the facts it reads (the §4 table) is in the chart's `indeterminate` list.
 *
 * Expected values are hand-worked from sign positions read with pyswisseph (Lahiri, independent of the engine) at
 * both ends of the civil day, Chennai (UTC+05:30):
 *   1987-08-23 00:00  Su Le 5.45, Mo Cn 16.47, Ma Le 6.28, Me Le 8.03, Ju Ar 6.03, Ve Le 5.31, Sa Sc 20.86, Ra Pi 10.43
 *   1987-08-23 24:00  Su Le 6.41, Mo Cn 28.39, Ma Le 6.92, Me Le 9.97, Ju Ar 6.02, Ve Le 6.55, Sa Sc 20.86, Ra Pi 10.38
 *   1987-08-24 24:00  Su Le 7.37, Mo Le 10.38, Ma Le 7.55, Me Le 11.90, Ju Ar 6.01, Ve Le 7.79, Sa Sc 20.87
 * The applicable items are then checked against known-time charts at 48 instants of the window (unknown-time UT-7.1):
 * the present value, conditions, cancellations and participants of an applicable item are the same at every one, the
 * bhāvas of each condition's refs compared as the signs they stand on (IR-YO §5: their numbers follow the Lagna).
 */
import { describe, expect, it } from 'vitest'
import type { ChartInput, ChartResult, DeepPartial, CalcSettings, YogaCondition, YogaResultItem } from '@shared/types'
import { computeChart } from '@engine/index'
import { combustFlagCuts, windowFacts, yogaWindow, yogaWindowEnds } from '@engine/unknownTime'
import { COMBUST_READ, evaluateYogas, instanceKeysRead, yogaFactsAt, yogaFactsFrom, type YogaWindow } from '@engine/yogas'
import { CORE_1 } from '@engine/yogas/catalog'
import { bodyPositions, combustion } from '@engine/ephemeris'
import { placeGeo } from '@engine/math'
import { knownChartAt, S } from '../unknown-time/helpers'

const CHENNAI = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata' }

const input = (day: number): ChartInput => ({
  name: 'Ananya (unknown time)',
  dateTime: { year: 1987, month: 8, day, hour: 12, minute: 0, second: 0 },
  place: CHENNAI,
  timeMode: 'zone',
  timeKnown: false,
})

const yogasOfChart = (c: ChartResult): readonly YogaResultItem[] => {
  if (c.yogas === undefined) throw new Error('no yogas section')
  return c.yogas.yogas
}

const SAMPLES = 48

/**
 * A condition with its refs' bhāvas given as the signs they stand on in chart `c`: the bhāva numbers count from the
 * chart's own Lagna, which moves over the window; the signs do not (IR-YO §5).
 */
const onSigns = (c: ChartResult, x: YogaCondition): unknown => {
  if (x.refs === undefined) throw new Error(`${x.id}: no refs`)
  const lagna = Math.floor(c.lagna.lon / 30)
  return { ...x, refs: { ...x.refs, houses: x.refs.houses.map((h) => (lagna + h - 1) % 12).sort((a, b) => a - b) } }
}

/** The item's values that UT-7 soundness says are fixed over the window (everything but its applicability), on chart `c`. */
const values = (c: ChartResult, y: YogaResultItem): unknown => ({
  present: y.present,
  participants: y.participants,
  conditions: y.conditions.map((x) => onSigns(c, x)),
  cancellations: y.cancellations.map((r) => ({ ...r, conditions: r.conditions.map((x) => onSigns(c, x)) })),
})

function checkOverWindow(i: ChartInput, patch: DeepPartial<CalcSettings>, u: ChartResult, keys: readonly string[]): void {
  const s = S(patch)
  const w = u.unknownTime?.window
  if (w === undefined) throw new Error('no unknown-time window')
  const at = new Map(yogasOfChart(u).map((y) => [y.key, y]))
  for (let j = 0; j < SAMPLES; j++) {
    const t = w.start + (j * (w.end - w.start)) / SAMPLES
    const kc = knownChartAt(i, s, t)
    const k = new Map(yogasOfChart(kc).map((y) => [y.key, y]))
    for (const key of keys) {
      const a = at.get(key)
      const b = k.get(key)
      expect(b, `${key} at t_${j}`).toBeDefined()
      expect(values(kc, b as YogaResultItem), `${key} at t_${j}`).toEqual(values(u, a as YogaResultItem))
    }
  }
}

describe('yogas §4 on a computed unknown-time chart (Chennai, 1987-08-23 and 08-24)', () => {
  it('1987-08-23: no graha changes sign, so the position items are applicable; the Lagna items are not', () => {
    const i = input(23)
    for (const gk of ['bphs-36.3', 'moon-kendra'] as const) {
      const patch = { yogas: { gajakesari: gk } }
      const c = computeChart(i, S(patch))
      expect(c.indeterminate).toBeDefined()
      const ind = new Set(c.indeterminate)
      // §4 table: what the position items read is fixed this day
      for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']) {
        expect(ind.has(`bodies.${p}.sign`), p).toBe(false)
        expect(ind.has(`natures.${p}`), p).toBe(false)
      }
      expect(ind.has('lagna')).toBe(true)
      const ys = yogasOfChart(c)
      const applicable = ys.filter((y) => y.applicable === true).map((y) => y.key)
      const position = ['sunapha', 'anapha', 'durudhara', 'vesi', 'vasi', 'ubhayachari', 'adhi', 'chandraMangala', 'budhaditya']
      // Gajakesari under bphs-36.3 reads Jupiter's kendra from the Lagna; under moon-kendra only signs of Mo and Ju
      expect(applicable).toEqual(gk === 'moon-kendra' ? ['gajakesari', ...position] : position)
      for (const y of ys) {
        if (y.applicable === true) expect('applicabilityReason' in y, y.key).toBe(false)
        else expect(y.applicabilityReason, y.key).toBe('birth-time-unknown')
      }
      // hand-worked presence: 2nd from Cn = Le holds Ma, Me, Ve; 12th (Ge) holds no tārā graha; Su and Me share Le;
      // the Sun's 2nd (Vi) and 12th (Cn) hold no tārā graha; Ju (Ar) is the 10th from Cn
      const present = ys.filter((y) => y.applicable === true && y.present).map((y) => y.key)
      expect(present).toEqual(gk === 'moon-kendra' ? ['gajakesari', 'sunapha', 'budhaditya'] : ['sunapha', 'budhaditya'])
      // The Rāja pairs Su–Ma and Ma–Ve (all four in Le) read lordships from the Lagna: undetermined
      for (const key of ['raja:Su-Ma', 'raja:Ma-Ve']) {
        const y = ys.find((x) => x.key === key)
        expect(y?.applicable, key).toBe('undetermined')
        expect(y?.applicabilityReason, key).toBe('birth-time-unknown')
      }
      expect(c.yogas?.presentCount).toBeNull()
      checkOverWindow(i, patch, c, applicable)
    }
  })

  it('1987-08-24: the Moon enters Le, so the items that read its sign are undetermined; the Sun’s and Budhāditya are not', () => {
    const i = input(24)
    const patch = { yogas: { gajakesari: 'moon-kendra' as const } }
    const c = computeChart(i, S(patch))
    const ind = new Set(c.indeterminate)
    expect(ind.has('bodies.Mo.sign')).toBe(true)
    for (const p of ['Su', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']) expect(ind.has(`bodies.${p}.sign`), p).toBe(false)
    const ys = yogasOfChart(c)
    const reason = (key: string): unknown => {
      const y = ys.find((x) => x.key === key)
      return y?.applicable === true ? true : y?.applicabilityReason
    }
    for (const key of ['gajakesari', 'sunapha', 'anapha', 'durudhara', 'adhi', 'chandraMangala']) expect(reason(key), key).toBe('positions-vary-in-window')
    for (const key of ['vesi', 'vasi', 'ubhayachari', 'budhaditya']) expect(reason(key), key).toBe(true)
    checkOverWindow(i, patch, c, ['vesi', 'vasi', 'ubhayachari', 'budhaditya'])
  })
})

/** yogas §4.1 outcome and participants of an item at one instant. */
const outcomeOf = (y: YogaResultItem | undefined): [string, string] =>
  y === undefined || !y.present ? ['absent', '[]'] : [`present|${y.id}|${String(y.cancellations.some((c) => c.applies))}`, JSON.stringify(y.participants)]

/**
 * yogas §4.1 vectors (E2E Ananya, Chennai 1987-08-23, unknown time): the undetermined items whose outcome and
 * participants differ between instants of the window; every other undetermined item is false/false.
 */
const ANANYA_VARY = new Set(['raja:Su-Ma', 'raja:Ma-Ve', 'raja:Ma-Sa', 'dhana:Ma-Me', 'viparita.harsha', 'viparita.sarala', 'viparita.vimala'])

describe('yogas §4.1 presence over the window (S2 R14)', () => {
  it('Ananya: the spec vectors under both Gajakesari variants, and the same decisions as known-time charts at 289 instants', () => {
    const i = input(23)
    for (const gk of ['bphs-36.3', 'moon-kendra'] as const) {
      const s = S({ yogas: { gajakesari: gk } })
      const c = computeChart(i, s, { sensitivity: false })
      const ys = yogasOfChart(c)
      for (const y of ys) if (y.applicable === true) expect(['presenceVaries' in y, 'participantsVary' in y], y.key).toEqual([false, false])
      const und = ys.filter((y) => y.applicable === 'undetermined')
      expect(Object.fromEntries(und.map((y) => [y.key, [y.presenceVaries, y.participantsVary]]))).toEqual(
        Object.fromEntries(und.map((y) => [y.key, [ANANYA_VARY.has(y.key), ANANYA_VARY.has(y.key)]])),
      )
      const named = ['mahapurusha.ruchaka', 'mahapurusha.bhadra', 'mahapurusha.hamsa', 'mahapurusha.malavya', 'mahapurusha.sasa', 'kemadruma', 'sakata', 'amala']
      if (gk === 'bphs-36.3') named.push('gajakesari')
      expect(named.filter((k) => !und.some((y) => y.key === k))).toEqual([])
      const amala = ys.find((y) => y.key === 'amala')
      expect([amala?.present, amala?.participants]).toEqual([true, ['Ju']])
      // the sweep can only miss a change, never invent one; on this day it finds each
      const w = c.unknownTime?.window
      if (w === undefined) throw new Error('no window')
      const seen = new Map(und.map((y) => [y.key, [new Set<string>(), new Set<string>()] as const]))
      const N = 288
      for (let j = 0; j <= N; j++) {
        const t = j === N ? w.end - 1e-9 : w.start + (j * (w.end - w.start)) / N
        const at = new Map(yogasOfChart(knownChartAt(i, s, t)).map((y) => [y.key, y]))
        for (const [k, [o, p]] of seen) {
          const [a, b] = outcomeOf(at.get(k))
          o.add(a)
          p.add(b)
        }
      }
      expect(Object.fromEntries([...seen].map(([k, [o, p]]) => [k, [o.size > 1, p.size > 1]]))).toEqual(
        Object.fromEntries(und.map((y) => [y.key, [y.presenceVaries, y.participantsVary]])),
      )
    }
  })

  it('Ananya: the window is cut at every Lagna sign start (12 Lagna signs), and its facts are the chart’s at the same instant', () => {
    const s = S()
    const c = computeChart(input(23), s, { sensitivity: false })
    const u = c.unknownTime
    if (u === undefined) throw new Error('no unknown-time record')
    const geo = { lat: CHENNAI.lat, lon: CHENNAI.lon, elevation: CHENNAI.elevation }
    const win = yogaWindow(windowFacts(s, geo, u.civilDate, u.window.start, u.window.end))
    expect(win.lagnaFree).toBe(false)
    expect([...new Set(win.facts.map((f) => f.lagnaSign))].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    // yogaFactsAt reads the same upstream functions as a computed chart: equal facts at the chart's own instant
    for (const j of [0, 7, 13, 23]) {
      const k = knownChartAt(input(23), s, u.window.start + (j * (u.window.end - u.window.start)) / 24)
      const lons = Object.fromEntries(Object.entries(k.bodies).map(([p, b]) => [p, b.lon])) as Record<keyof typeof k.bodies, number>
      const fromChart = yogaFactsFrom({ lagnaLon: k.lagna.lon, lons, dignity: k.dignity, natures: k.natures, vargas: k.vargas, settings: s })
      expect(yogaFactsAt(k.time.jdUt, geo, s).facts, `t_${j}`).toEqual(fromChart)
    }
  })

  it('no window: both true; a free Lagna; Mercury’s nearest tie; a combust flag that changes between segments', () => {
    const s = S()
    const c = computeChart(input(23), s, { sensitivity: false })
    const geo = { lat: CHENNAI.lat, lon: CHENNAI.lon, elevation: CHENNAI.elevation }
    const base = yogaFactsAt(c.time.jdUt, geo, s).facts
    const ind = new Set(c.indeterminate)
    const pick = (r: ReturnType<typeof evaluateYogas>, keys: string[]): Record<string, [boolean | undefined, boolean | undefined]> =>
      Object.fromEntries(keys.map((k) => {
        const y = r.yogas.find((x) => x.key === k)
        return [k, [y?.presenceVaries, y?.participantsVary]]
      }))
    // without a window (a chart with none): both true for every undetermined item
    const none = evaluateYogas(base, s.yogas, false, ind)
    expect(new Set(none.yogas.filter((y) => y.applicable === 'undetermined').map((y) => `${y.presenceVaries}|${y.participantsVary}`))).toEqual(new Set(['true|true']))
    // a free Lagna, one segment: every Lagna sign is taken
    const free: YogaWindow = { facts: [base], lagnaFree: true }
    expect(pick(evaluateYogas(base, s.yogas, false, ind, () => free), ['raja:Su-Ma', 'mahapurusha.ruchaka'])).toEqual({
      'raja:Su-Ma': [true, true],
      'mahapurusha.ruchaka': [false, false],
    })
    // Mercury's nearest tie (the window adds the other nature): Adhi's participants take Me only as a benefic. Moon in
    // Ar; Ju, Ve, Me, Sa, Ma in Li (the 7th): Adhi present either way
    const L = 6
    const adhiFacts = { ...base, sign: { ...base.sign, Mo: 0, Ju: L, Ve: L, Me: L, Sa: L, Ma: L } }
    const one = (f: typeof base[]): YogaWindow => ({ facts: f, lagnaFree: false })
    const tie = [adhiFacts, { ...adhiFacts, nature: { ...adhiFacts.nature, Me: adhiFacts.nature.Me === 'benefic' ? ('malefic' as const) : ('benefic' as const) } }]
    const open = new Set([...ind, 'natures.Me'])
    expect(pick(evaluateYogas(adhiFacts, s.yogas, false, open, () => one(tie)), ['adhi'])).toEqual({ adhi: [false, true] })
    expect(pick(evaluateYogas(adhiFacts, s.yogas, false, open, () => one([adhiFacts])), ['adhi'])).toEqual({ adhi: [false, false] })
    // a combust flag that changes between segments (a cut of §4.1): Gajakesarī (bphs-36.3) with a benefic (Venus)
    // joining Jupiter in Aries is present iff Jupiter is not combust
    const gk = { ...base, sign: { ...base.sign, Ve: 0 }, combust: { ...base.combust, Ju: false } }
    const combustJu = new Set([...ind, 'dignity.combustion.Ju'])
    const g = evaluateYogas(gk, s.yogas, false, combustJu, () => one([gk, { ...gk, combust: { ...gk.combust, Ju: true } }]))
    expect(g.yogas.find((y) => y.key === 'gajakesari')?.present).toBe(true)
    expect(pick(g, ['gajakesari'])).toEqual({ gajakesari: [true, true] })
    expect(pick(evaluateYogas(gk, s.yogas, false, combustJu, () => one([gk])), ['gajakesari'])).toEqual({ gajakesari: [false, false] })
  })
})

/**
 * yogas §4.1 under `core.combustion.measure = 'kalamsha'`: the combust flags' changes are cuts (steps 1–4), run for
 * the six grahas against the vectors and, in the window, for the flags the catalog reads (`COMBUST_READ`). The
 * vectors are yogas §4.1's kālāṃśa vectors, hand-worked with pyswisseph 2.10.03 (Lahiri, geocentric, true
 * declination; independent of the engine): astro-core §7.2's distance, oblique ascension α − asin(tan φ tan δ), or
 * descension α + asin(tan φ tan δ) when the graha and the Sun both have an hour angle in (0°, 180°) (§7.2's
 * hour-angle horizon, yogas §4.1 The horizon), longitude where |tan φ tan δ| > 1 for either; the local civil day
 * scanned every 10 s (the polar day every 2 s), each change bisected. Clock times are civil (UTC to UT1 and back with
 * SE's utc_to_jd and jdut1_to_utc, astro-core §4.1). Every change of the six flags that day, with the grahas whose
 * flags change there:
 *   E2E Ananya (Chennai 1987-08-23, IST): 12:11:40.696 Mo, where the Sun passes the meridian (13.88° in ascension →
 *     9.87° in descension, orb 12°). Jupiter stays 122.67°–124.09° from the Sun, never combust.
 *   New York 2021-02-15 (EST): 12:10:06.714 Ju Ve Sa, where the Sun passes the meridian (Jupiter 8.67° in ascension →
 *     17.88° in descension, orb 11°); 22:48:49.519 Sa, 23:15:37.263 Ju and 23:34:47.036 Ve, each where that graha
 *     passes the lower meridian (Jupiter 18.34° → 8.90°). In longitude Jupiter stays 13.31°–14.09° away, never
 *     combust.
 *   Tromsø 2012-05-21 (CEST, φ 69.65°): 17:28:46.822 Me Ju, where the Sun's δ reaches 90° − φ = 20.35° and every
 *     distance falls back to longitude (Jupiter 33.00° in descension → 5.88°, Mercury 34.26° → 7.01°).
 *   Chennai 1979-11-20 (IST): 19:12:37.463 Mo, where its distance in descension reaches 12°. The Moon's and the Sun's
 *     regime changes nearest it are 12:25:13.329 (the Moon passes the meridian) and 23:54:29.022 (the Sun passes the
 *     lower meridian); with the six grahas, step 3's piece is [18:54:00.093, 19:57:52.831], between Jupiter's and
 *     Saturn's lower meridian passages. No flag differs across a regime change that day: only step 3 finds it.
 *   Polar 2340-09-22 (UTC, φ 89.95°, λ 7.5° E): the Moon has |δ| ≤ 0.05° from 22:24:47.856 to 22:46:57.983 (δ = 0 at
 *     22:35:53, inside the sample step 22:00–23:00, at both ends of which its test is false: only step 1's zero
 *     reveals it), and in descension its distance is below 12° from 22:30:05.439 to 22:34:44.304; the Moon's flag
 *     changes at all four instants.
 * The six's cuts are asserted against these to 0.01 s, and the window's (Jupiter's flag) against those that name
 * Jupiter. Both are also checked against the engine's own combustion read every minute of the day: two consecutive
 * minutes never differ in one of the six flags unless one of the six's cuts lies between them, nor in a flag the
 * catalog reads unless an end of the window's segments does.
 */
describe('yogas §4.1 kālāṃśa combust flags: cut where they change (IR-YO §11 R8)', () => {
  const KALAMSHA = { core: { combustion: { measure: 'kalamsha' as const } } }
  const NEW_YORK = { name: 'New York', lat: 40.7128, lon: -74.006, elevation: 0, tz: 'America/New_York' }
  const TROMSO = { name: 'Tromsø', lat: 69.6492, lon: 18.9553, elevation: 0, tz: 'Europe/Oslo' }
  const POLAR = { name: 'Near the North Pole', lat: 89.95, lon: 7.5, elevation: 0, tz: 'UTC' }
  const at = (place: ChartInput['place'], year: number, month: number, day: number): ChartInput => ({ ...input(day), dateTime: { year, month, day, hour: 12, minute: 0, second: 0 }, place })
  const COMBUST = ['Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const
  const runs = (xs: readonly string[]): string[] => xs.filter((x, i) => i === 0 || xs[i - 1] !== x)
  const MINUTE = 1 / 1440
  /** The offset to each side of a cut at which the flags that change there are read (8.64 ms). */
  const SIDE = 1e-7

  /** A cut: seconds after the local midnight, and the grahas whose flags change there. */
  type Cut = [number, string]

  /** The changes of `flags` between two consecutive minutes with none of `ends` between them. */
  function unseparated(minutes: readonly { t: number; x: string }[], ends: readonly number[], flags: (x: string) => string): string[] {
    const out: string[] = []
    for (let j = 1; j < minutes.length; j++) {
      const a = minutes[j - 1] as { t: number; x: string }
      const b = minutes[j] as { t: number; x: string }
      if (flags(a.x) !== flags(b.x) && !ends.some((e) => a.t < e && e <= b.t)) out.push(`${a.x} → ${b.x} after minute ${j - 1}`)
    }
    return out
  }

  /**
   * The chart, the combust flags of a graha per piece between the six grahas' cuts (in time order, repeats folded),
   * and those cuts. The six's cuts are checked per piece against the engine's own combustion every minute of the day,
   * and the window per segment on the flags the catalog reads; under `kalamsha` the window's combust cuts are the
   * six's that name such a flag.
   */
  function windowOf(i: ChartInput, patch: DeepPartial<CalcSettings> = KALAMSHA): { flags: (p: (typeof COMBUST)[number]) => string[]; chart: ChartResult; cuts: Cut[] } {
    const s = S(patch)
    const chart = computeChart(i, s, { sensitivity: false })
    const u = chart.unknownTime
    if (u === undefined) throw new Error('no unknown-time record')
    const geo = placeGeo(i.place)
    const flagsAt = (t: number): string => {
      const r = combustion(t, geo, bodyPositions(t, geo, s), s, [])
      return COMBUST.map((q) => (r[q].combust ? 'c' : '-')).join('')
    }
    const f = windowFacts(s, geo, u.civilDate, u.window.start, u.window.end)
    const minutes: { t: number; x: string }[] = []
    for (let t = u.window.start; t < u.window.end; t += MINUTE) minutes.push({ t, x: flagsAt(t) })
    const toCut = (c: number): Cut => {
      const a = flagsAt(c - SIDE)
      const b = flagsAt(c + SIDE)
      return [(c - u.window.start) * 86400, COMBUST.filter((_, k) => a[k] !== b[k]).join(' ')]
    }
    // the six grahas: every flag change is a cut, and the flags are constant between two consecutive cuts
    const six = [...combustFlagCuts(f, COMBUST)].sort((a, b) => a - b)
    expect(unseparated(minutes, six, (x) => x), 'a change of the six flags between two minutes with no cut between them').toEqual([])
    const pieces = [u.window.start, ...six, u.window.end]
    const pieceFlags = pieces.slice(1).map((b, k) => flagsAt(((pieces[k] as number) + b) / 2))
    expect(runs(pieceFlags), 'the six flags per piece, folded').toEqual(runs(minutes.map((m) => m.x)))
    // the window: the flags the catalog reads are constant on each segment
    const read = (x: string): string => COMBUST_READ.map((q) => x[COMBUST.indexOf(q)]).join('')
    const { ends } = yogaWindowEnds(f)
    expect(unseparated(minutes, ends, read), 'a change of a flag the catalog reads with no end of a segment between').toEqual([])
    const win = yogaWindow(f)
    expect(runs(win.facts.map((x) => COMBUST_READ.map((q) => (x.combust[q] ? 'c' : '-')).join(''))), 'the flags the catalog reads per segment, folded').toEqual(
      runs(minutes.map((m) => read(m.x))),
    )
    const cuts = six.map(toCut)
    if (s.core.combustion.measure === 'kalamsha') {
      const named = cuts.filter(([, g]) => COMBUST_READ.some((q) => g.split(' ').includes(q)))
      const own = [...combustFlagCuts(f, COMBUST_READ)].sort((a, b) => a - b).map(toCut)
      expect(own.map(([, g]) => g), 'the window’s combust cuts: the six’s that name a flag the catalog reads').toEqual(named.map(([, g]) => g))
      own.forEach(([x], k) => expect(Math.abs(x - (named[k] as Cut)[0]), `the window’s cut ${k}`).toBeLessThanOrEqual(0.01))
    }
    return { flags: (p) => runs(pieceFlags.map((x) => String(x[COMBUST.indexOf(p)] === 'c'))), chart, cuts }
  }

  /** The six grahas' kālāṃśa cuts against the hand-worked ones ([local h:mm:ss.sss, grahas]), each to 0.01 s. */
  function expectCuts(got: readonly Cut[], want: readonly [string, string][]): void {
    const seconds = (hms: string): number => hms.split(':').reduce((acc, x) => acc * 60 + Number(x), 0)
    expect(got.map(([, g]) => g), 'the grahas whose flags change at each cut').toEqual(want.map(([, g]) => g))
    want.forEach(([hms], k) => expect(Math.abs((got[k] as Cut)[0] - seconds(hms)), `the cut at ${hms}`).toBeLessThanOrEqual(0.01))
  }

  const notCombust = (c: ChartResult): [boolean | undefined, boolean | undefined] => {
    const y = yogasOfChart(c).find((x) => x.key === 'gajakesari')
    expect(y?.applicable).toBe('undetermined')
    const cond = y?.conditions.find((x) => x.id === 'notCombust')
    return [cond?.valueVaries, cond?.passVaries]
  }

  it('E2E Ananya: Jupiter is never combust and the Moon enters combustion once; “Jupiter not combust” does not vary', () => {
    const w = windowOf(input(23))
    expectCuts(w.cuts, [['12:11:40.696', 'Mo']])
    expect(w.flags('Ju')).toEqual(['false'])
    expect(w.flags('Mo')).toEqual(['false', 'true'])
    // IR-YO §4.4: the over-mark of the old conservative alternative (both values all day) is gone
    expect(notCombust(w.chart)).toEqual([false, false])
  })

  it('New York 2021-02-15: Jupiter is combust in ascension and not in descension, so its flag changes twice', () => {
    const w = windowOf(at(NEW_YORK, 2021, 2, 15))
    expectCuts(w.cuts, [
      ['12:10:06.714', 'Ju Ve Sa'],
      ['22:48:49.519', 'Sa'],
      ['23:15:37.263', 'Ju'],
      ['23:34:47.036', 'Ve'],
    ])
    expect(w.flags('Ju')).toEqual(['true', 'false', 'true'])
    expect(notCombust(w.chart)).toEqual([true, true])
    // in longitude Jupiter stays out of the orb all day, and its flag is not listed (UT-7.2 test (c))
    const lon = windowOf(at(NEW_YORK, 2021, 2, 15), {})
    expect(lon.flags('Ju')).toEqual(['false'])
    expect(lon.chart.indeterminate).not.toContain('dignity.combustion.Ju')
    expect(notCombust(lon.chart)).toEqual([false, false])
  })

  it('Tromsø 2012-05-21: the Sun’s fallback to longitude makes Jupiter combust', () => {
    const w = windowOf(at(TROMSO, 2012, 5, 21))
    expectCuts(w.cuts, [['17:28:46.822', 'Me Ju']])
    expect(w.flags('Ju')).toEqual(['false', 'true'])
    expect(notCombust(w.chart)).toEqual([true, true])
  })

  it('Chennai 1979-11-20: the Moon leaves combustion between two regime changes (step 3)', () => {
    const w = windowOf(at(CHENNAI, 1979, 11, 20))
    expectCuts(w.cuts, [['19:12:37.463', 'Mo']])
    expect(w.flags('Mo')).toEqual(['true', 'false'])
  })

  it('polar 2340-09-22: the Moon’s fallback holds less than one sample step around its δ = 0 (step 1’s zero)', () => {
    const w = windowOf(at(POLAR, 2340, 9, 22))
    expectCuts(w.cuts, [
      ['22:24:47.856', 'Mo'],
      ['22:30:05.439', 'Mo'],
      ['22:34:44.304', 'Mo'],
      ['22:46:57.983', 'Mo'],
    ])
    expect(w.flags('Mo')).toEqual(['true', 'false', 'true', 'false', 'true'])
  })

  it('COMBUST_READ is exactly the grahas whose combust flag a core@1 rule reads (yogas §4.1 Decision)', () => {
    const s = S()
    const c = computeChart(input(23), s, { sensitivity: false })
    const u = c.unknownTime
    if (u === undefined) throw new Error('no unknown-time record')
    // the facts of every segment of E2E Ananya's window (all twelve Lagna signs), under both Gajakesari variants
    const win = yogaWindow(windowFacts(s, placeGeo(CHENNAI), u.civilDate, u.window.start, u.window.end))
    const read = new Set<string>()
    for (const gajakesari of ['bphs-36.3', 'moon-kendra'] as const) {
      for (const facts of win.facts) {
        for (const inst of CORE_1.flatMap((e) => e.instances(facts, { ...s.yogas, gajakesari }))) {
          for (const k of instanceKeysRead(inst)) {
            const m = /^dignity\.combustion\.(\w+)$/.exec(k)
            if (m !== null) read.add(m[1] as string)
          }
        }
      }
    }
    expect([...read].sort()).toEqual([...COMBUST_READ].sort())
  })
})
