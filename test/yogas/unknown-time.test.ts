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
import { windowFacts, yogaWindow } from '@engine/unknownTime'
import { evaluateYogas, yogaFactsAt, yogaFactsFrom, type YogaWindow } from '@engine/yogas'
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
    expect([win.lagnaFree, win.combustFree]).toEqual([false, []])
    expect([...new Set(win.facts.map((f) => f.lagnaSign))].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    // yogaFactsAt reads the same upstream functions as a computed chart: equal facts at the chart's own instant
    for (const j of [0, 7, 13, 23]) {
      const k = knownChartAt(input(23), s, u.window.start + (j * (u.window.end - u.window.start)) / 24)
      const lons = Object.fromEntries(Object.entries(k.bodies).map(([p, b]) => [p, b.lon])) as Record<keyof typeof k.bodies, number>
      const fromChart = yogaFactsFrom({ lagnaLon: k.lagna.lon, lons, dignity: k.dignity, natures: k.natures, vargas: k.vargas, settings: s })
      expect(yogaFactsAt(k.time.jdUt, geo, s).facts, `t_${j}`).toEqual(fromChart)
    }
  })

  it('no window: both true; a free Lagna; Mercury’s nearest tie; a free combust flag (kālāṃśa)', () => {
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
    const free: YogaWindow = { facts: [base], lagnaFree: true, combustFree: [] }
    expect(pick(evaluateYogas(base, s.yogas, false, ind, () => free), ['raja:Su-Ma', 'mahapurusha.ruchaka'])).toEqual({
      'raja:Su-Ma': [true, true],
      'mahapurusha.ruchaka': [false, false],
    })
    // Mercury's nearest tie (the window adds the other nature): Adhi's participants take Me only as a benefic. Moon in
    // Ar; Ju, Ve, Me, Sa, Ma in Li (the 7th): Adhi present either way
    const L = 6
    const adhiFacts = { ...base, sign: { ...base.sign, Mo: 0, Ju: L, Ve: L, Me: L, Sa: L, Ma: L } }
    const one = (f: typeof base[]): YogaWindow => ({ facts: f, lagnaFree: false, combustFree: [] })
    const tie = [adhiFacts, { ...adhiFacts, nature: { ...adhiFacts.nature, Me: adhiFacts.nature.Me === 'benefic' ? ('malefic' as const) : ('benefic' as const) } }]
    const open = new Set([...ind, 'natures.Me'])
    expect(pick(evaluateYogas(adhiFacts, s.yogas, false, open, () => one(tie)), ['adhi'])).toEqual({ adhi: [false, true] })
    expect(pick(evaluateYogas(adhiFacts, s.yogas, false, open, () => one([adhiFacts])), ['adhi'])).toEqual({ adhi: [false, false] })
    // a free combust flag: Gajakesarī (bphs-36.3) with a benefic (Venus) joining Jupiter in Aries is present iff
    // Jupiter is not combust
    const gk = { ...base, sign: { ...base.sign, Ve: 0 }, combust: { ...base.combust, Ju: false } }
    const g = evaluateYogas(gk, s.yogas, false, new Set([...ind, 'dignity.combustion.Ju']), () => ({ facts: [gk], lagnaFree: false, combustFree: ['Ju'] }))
    expect(g.yogas.find((y) => y.key === 'gajakesari')?.present).toBe(true)
    expect(pick(g, ['gajakesari'])).toEqual({ gajakesari: [true, true] })
    const g0 = evaluateYogas(gk, s.yogas, false, new Set([...ind, 'dignity.combustion.Ju']), () => ({ facts: [gk], lagnaFree: false, combustFree: [] }))
    expect(pick(g0, ['gajakesari'])).toEqual({ gajakesari: [false, false] })
  })
})
