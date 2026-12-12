// Matching on real charts (spec docs/spec/compatibility.md §4.5, §6, §8.1): the chart's natal Kuja seam, the engine
// host's computeMatch route, the matching-ext dump section, and the bride/groom swap on computed Moons. Expected
// values are facts the chart already carries (its Moon sign, nakshatra, D9 sign, bhava chalit) or rule restatements
// from the spec, never values read back from the matching code.
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, KujaReference, MatchResult } from '@shared/types'
import { computeChart } from '@engine/chart'
import { initEphemeris } from '@engine/ephemeris'
import { assessKuja, assessKujaOfChart, KUJA_HOUSE_SETS, kujaInputOf, kujaOfChart } from '@engine/kuja'
import { computeMatch, KOOTA_NAMES } from '@engine/matching'
import { DUMP_EXT, type DumpExtContext } from '@engine/dumpExt'
import { createInProcessEngineHost } from '../../src/main/engineHost'
import { bruteKuja, settingsOf } from './helpers'

const UJJAIN = { name: 'Ujjain', lat: 23.18, lon: 75.78, elevation: 0, tz: 'Asia/Kolkata' }
const DELHI = { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 0, tz: 'Asia/Kolkata' }
const BRIDE: ChartInput = { name: 'bride', dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 }, place: UJJAIN, timeMode: 'zone' }
const GROOM: ChartInput = { name: 'groom', dateTime: { year: 1986, month: 11, day: 3, hour: 6, minute: 15, second: 0 }, place: DELHI, timeMode: 'zone' }
const REFS: readonly KujaReference[] = ['As', 'Mo', 'Ve']

const chartOf = (input: ChartInput, s: CalcSettings): ChartResult => computeChart(input, s, { sensitivity: false })
const mod12 = (x: number): number => ((x % 12) + 12) % 12

initEphemeris(resolve('resources/ephe'))

/**
 * Charts with an unknown birth time (`timeKnown: false`) come from package E15: computeChart resolves the working
 * moment with `resolveUnknownTime` and its first seam fills `chart.unknownTime` (unknown-time UT-10.6), which the
 * Kuja and match tests below read. `markedUnknown` is extra coverage of the closed-form branches: a known-time chart
 * marked `timeKnown: false` with no `unknownTime` record (what `kujaInputOf` and `matchPartner` read when it is absent).
 */
const markedUnknown = (c: ChartResult): ChartResult => ({ ...c, input: { ...c.input, timeKnown: false } })

describe('natal Kuja on the chart (§4.5, §6)', () => {
  it('computeChart fills ChartResult.kuja, equal to the chart-level entry under the chart settings', () => {
    const s = settingsOf()
    const c = chartOf(BRIDE, s)
    expect(c.kuja).toBeDefined()
    expect(c.kuja).toEqual(kujaOfChart(c, s))
    expect(c.kuja?.houseBasis).toBe('wholeSign')
    expect(c.kuja?.houseSet).toBe('lagneVyaye')
    expect(c.kuja?.houses).toEqual([...KUJA_HOUSE_SETS.lagneVyaye])
  })

  it('wholeSign: each house is the sign count from the reference to Mars (§4.2)', () => {
    const s = settingsOf()
    for (const input of [BRIDE, GROOM]) {
      const c = chartOf(input, s)
      const k = c.kuja
      if (k === undefined) throw new Error('no kuja')
      const ref = { As: c.lagna.sign, Mo: c.bodies.Mo.sign, Ve: c.bodies.Ve.sign }
      for (const r of REFS) {
        const house = mod12(c.bodies.Ma.sign - ref[r]) + 1
        const e = k.byReference[r]
        expect(e?.houses, `${input.name} ${r}`).toEqual([house])
        expect(e?.inSet, `${input.name} ${r}`).toBe([1, 4, 7, 8, 12].includes(house))
        expect(e?.cancelled, `${input.name} ${r}`).toBe((e?.cancelledBy.length ?? 0) > 0) // one possibility (§4.5)
      }
    }
  })

  it('chalit: the houses count bhavas of houses.chalit, the Lagna in bhava 1 (§4.2)', () => {
    const s = settingsOf({ 'matching.kuja.houseBasis': 'chalit', 'matching.kuja.houseSet': 'union' })
    for (const input of [BRIDE, GROOM]) {
      const c = chartOf(input, s)
      const k = c.kuja
      if (k === undefined) throw new Error('no kuja')
      expect(k.houseBasis).toBe('chalit')
      const bh = c.houses.chalit.bhavaOf
      const ref = { As: 1, Mo: bh.Mo, Ve: bh.Ve }
      for (const r of REFS) {
        const house = mod12(bh.Ma - ref[r]) + 1
        expect(k.byReference[r]?.houses, `${input.name} ${r}`).toEqual([house])
        expect(k.byReference[r]?.inSet, `${input.name} ${r}`).toBe([1, 2, 4, 7, 8, 12].includes(house))
      }
    }
  })

  it('a chart marked timeKnown false without unknownTime: the §4.6 closed form (every reference unavailable)', () => {
    const all12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
    for (const patch of [{}, { 'matching.kuja.houseBasis': 'chalit' }, { 'matching.kuja.cancellations': [] }]) {
      const s = settingsOf(patch)
      const a = assessKujaOfChart(markedUnknown(chartOf(BRIDE, s)), s)
      expect(a.result.unavailable).toEqual(['As', 'Mo', 'Ve'])
      const cancelled = s.matching.kuja.cancellations.length > 0 ? null : false
      for (const r of REFS) expect(a.result.byReference[r]).toEqual({ houses: all12, inSet: null, cancelledBy: [], cancelled })
      expect(a.result.cancellations.every((c) => !c.applies && c.references.length === 0)).toBe(true)
      expect([a.has, a.cancelled]).toEqual([null, null])
    }
  })

  it('computeChart with an unknown birth time: unavailable references, and chart.kuja equals the Kuja of the chart’s own unknownTime (§4.3, §4.6)', () => {
    const unknown: ChartInput = { ...BRIDE, timeKnown: false }
    for (const [patch, unavailable] of [
      [{}, ['As']],
      [{ 'matching.kuja.houseBasis': 'chalit' }, ['As', 'Mo', 'Ve']],
      [{ 'matching.kuja.references': ['Mo', 'Ve'] }, []],
    ] as const) {
      const s = settingsOf(patch)
      const c = chartOf(unknown, s)
      expect(c.unknownTime).toBeDefined()
      expect(c.kuja?.unavailable).toEqual(unavailable)
      // The chart's kuja seam reads c.unknownTime (set first, unknown-time UT-10.6), as the match path does.
      expect(c.kuja).toEqual(kujaOfChart(c, s))
      // and the literal §4.3/§4.5 enumeration agrees with the engine's §4.6 computation on the chart's facts.
      const brute = bruteKuja(kujaInputOf(c), s)
      const a = assessKujaOfChart(c, s)
      expect(a.result).toEqual(brute.result)
      expect([a.has, a.cancelled]).toEqual([brute.has, brute.cancelled])
    }
  })
})

describe('computeMatch on computed charts (§6)', () => {
  let s: CalcSettings
  let bride: ChartResult
  let groom: ChartResult
  let m: MatchResult
  beforeAll(() => {
    s = settingsOf()
    bride = chartOf(BRIDE, s)
    groom = chartOf(GROOM, s)
    m = computeMatch(bride, groom, s)
  })

  it('MatchResult.kuja equals each chart’s natal Kuja under the same settings, and the Moon profile is the chart’s Moon', () => {
    expect(m.kuja.bride).toEqual(bride.kuja)
    expect(m.kuja.groom).toEqual(groom.kuja)
    for (const [who, c] of [
      ['bride', bride],
      ['groom', groom],
    ] as const) {
      const p = m.profiles[who]
      expect(p.lon).toBe(c.bodies.Mo.lon)
      expect(p.sign).toBe(c.bodies.Mo.sign)
      expect(p.nakshatra).toBe(c.bodies.Mo.nakshatra.index)
      expect(p.pada).toBe(c.bodies.Mo.nakshatra.pada)
      expect(p.navamsaSign).toBe(c.vargas.charts.D9?.positions.Mo?.sign)
    }
  })

  it('MatchResult.kuja and DOSHA-KUJA come from one assessment under the match settings, not the charts’ (§6)', () => {
    // Charts under the defaults (As, Mo, Ve); the match under references ['Ve']. Expected facts from pyswisseph
    // (Lahiri, swe_utc_to_jd + calc_ut, no repository code): bride Ma 323.648° Aq, Ve 347.621° Pi, Ju 75.573° Ge,
    // Mo 257.647° Sg, Me 14.504° Ar; groom Ma 291.178° Cp, Ve 200.477° Li, Ju 319.347° Aq, Mo 207.325° Li,
    // Me 215.451° Sc. Hand-derived (§4.2, §4.4 defaults, house set 1, 4, 7, 8, 12 (lagneVyaye)): bride Mars 12th
    // from Venus, cancelled by Leo/Aquarius (Aq) and Jupiter (Ge + 8 = Aq, its 9th-house drishti); groom Mars 4th from
    // Venus, cancelled by own/exaltation (Cp). Both in set: sāmya holds, and every in-set reference is cancelled in both.
    const sv = settingsOf({ 'matching.kuja.references': ['Ve'] })
    const mv = computeMatch(bride, groom, sv)
    expect(bride.kuja?.references).toEqual(['As', 'Mo', 'Ve'])
    for (const [who, house, cancelledBy] of [
      ['bride', 12, ['KUJA-X-LEO-AQ', 'KUJA-X-JU-ME']],
      ['groom', 4, ['KUJA-X-OWN-EXALT']],
    ] as const) {
      const k = mv.kuja[who]
      expect(k.references, who).toEqual(['Ve'])
      expect(Object.keys(k.byReference), who).toEqual(['Ve'])
      expect(k.byReference.Ve, who).toEqual({ houses: [house], inSet: true, cancelledBy: [...cancelledBy], cancelled: true })
      expect(k.cancellations.filter((c) => c.applies).map((c) => c.ruleId), who).toEqual([...cancelledBy])
    }
    const d = mv.doshas.find((x) => x.ruleId === 'DOSHA-KUJA')
    expect(d?.basis).toBe('Ve/Ve')
    expect(d?.present).toBe(true)
    expect(d?.exceptions.map((x) => [x.ruleId, x.applies])).toEqual([
      ['KUJA-X-SAMYA', true],
      ['KUJA-X-NATAL-CANCELLED', true],
    ])
    // charts computed under the match's settings carry the same Kuja as the match
    expect(mv.kuja).toEqual({ bride: chartOf(BRIDE, sv).kuja, groom: chartOf(GROOM, sv).kuja })
  })

  it('reads the charts’ stored longitudes and bhāvas; only settings.matching comes from the match settings (§6)', () => {
    // Bride 1960-01-20 16:00 CET (15:00 UT) Oslo 59.91 N 10.75 E. pyswisseph 2.10.03 in a throwaway script (julday,
    // calc_ut, houses 'S' and 'P', get_ayanamsa_ut; no repository code): tropical Mo 196.987°, Ve 262.002°,
    // Ma 274.752°. Śrīpati sandhis (start of bhāvas 4..7) 165.434, 195.434, 237.733, 280.032: Mo in bhāva 5, Ve and
    // Ma in 6. Placidus cusps 4..7 174.284, 214.984, 267.238, 301.182: Mo in 4, Ve in 5, Ma in 6. Ayanāṃśa at that
    // instant: Lahiri 23.2991176°, Raman 21.8528162°. Hand-derived (§4.2 chalit, the Lagna in bhāva 1, lagneVyaye
    // {1, 4, 7, 8, 12}): Śrīpati As 6, Mo 2, Ve 1 (Ve in the set); Placidus As 6, Mo 3, Ve 2 (none in the set).
    const oslo = { name: 'Oslo', lat: 59.91, lon: 10.75, elevation: 0, tz: 'Europe/Oslo' }
    const input: ChartInput = { name: 'bride', dateTime: { year: 1960, month: 1, day: 20, hour: 16, minute: 0, second: 0 }, place: oslo, timeMode: 'zone' }
    // The charts: Lahiri, Śrīpati chalit (the defaults). The match: the same `matching`, another ayanāṃśa and chalit system.
    const sChart = settingsOf({ 'matching.kuja.houseBasis': 'chalit' })
    const sMatch = settingsOf({ 'matching.kuja.houseBasis': 'chalit', 'core.houses.chalitSystem': 'placidus', 'core.ayanamsa.mode': 'RAMAN' })
    expect(sMatch.matching).toEqual(sChart.matching)
    const c = chartOf(input, sChart)
    const g = chartOf(GROOM, sChart)
    const cOther = chartOf(input, sMatch) // the bride as `sMatch` would compute her
    // Preconditions (the pyswisseph bhāvas): the two settings give the bride different bhāvas.
    expect(c.houses.chalit.bhavaOf).toMatchObject({ Mo: 5, Ve: 6, Ma: 6 })
    expect(cOther.houses.chalit.bhavaOf).toMatchObject({ Mo: 4, Ve: 5, Ma: 6 })
    expect(Math.abs(cOther.bodies.Mo.lon - c.bodies.Mo.lon - (23.2991176 - 21.8528162))).toBeLessThan(1e-6)

    const m2 = computeMatch(c, g, sMatch)
    // Kuja counts the chart's own (Śrīpati) bhāvas, not the Placidus bhāvas `sMatch` would give.
    const want = { As: [6, false], Mo: [2, false], Ve: [1, true] } as const
    for (const r of REFS) {
      expect(m2.kuja.bride.byReference[r]?.houses, r).toEqual([want[r][0]])
      expect(m2.kuja.bride.byReference[r]?.inSet, r).toBe(want[r][1])
    }
    expect(m2.doshas.find((d) => d.ruleId === 'DOSHA-KUJA')?.basis.split('/')[0]).toBe('Ve')
    expect(cOther.kuja?.byReference.Ve).toMatchObject({ houses: [2], inSet: false })
    // chart.settings.matching.kuja equals the match's, so MatchResult.kuja is each chart's own kuja (§6) ...
    expect(m2.kuja).toEqual({ bride: c.kuja, groom: g.kuja })
    // ... and the Moon profiles carry the charts' stored (Lahiri) Moon longitudes, not the Raman ones.
    expect(m2.profiles.bride.lon).toBe(c.bodies.Mo.lon)
    expect(m2.profiles.groom.lon).toBe(g.bodies.Mo.lon)
    expect(m2.profiles.bride.lon).not.toBe(cOther.bodies.Mo.lon)
  })

  it('is deterministic and the total is the sum of the kuta points, within 0..36', () => {
    expect(computeMatch(bride, groom, s)).toEqual(m)
    const sum = KOOTA_NAMES.reduce((a, k) => a + m.kootas[k].points, 0)
    expect(m.total).toBe(sum)
    expect(m.total).toBeGreaterThanOrEqual(0)
    expect(m.total).toBeLessThanOrEqual(36)
    // §5.2.1 (Wave 2A close): two known birth times leave nothing to vary, so `meetsVaries` is false.
    expect(m.threshold).toEqual({ value: 18, meets: m.total >= 18, meetsVaries: false })
    expect(m.doshas.map((d) => d.ruleId)).toEqual(['DOSHA-NADI', 'DOSHA-BHAKOOT', 'DOSHA-GANA', 'DOSHA-KUJA'])
  })

  it('swapping the roles changes only the directional kutas (varna, vashya, gana) and keeps every dosha verdict', () => {
    const w = computeMatch(groom, bride, s)
    for (const k of KOOTA_NAMES) {
      if (k === 'varna' || k === 'vashya' || k === 'gana') continue
      expect(w.kootas[k].points, k).toBe(m.kootas[k].points)
    }
    expect(w.doshas.map((d) => d.present)).toEqual(m.doshas.map((d) => d.present))
    expect(w.profiles).toEqual({ bride: m.profiles.groom, groom: m.profiles.bride })
  })

  it('the engine host’s computeMatch route equals computeMatch on the two charts', async () => {
    const host = createInProcessEngineHost({ appVersion: 'test' })
    const viaHost = await host.computeMatch({ bride: BRIDE, groom: GROOM, settings: s })
    expect(viaHost).toEqual(m)
    await host.dispose()
  })

  it('a groom chart marked timeKnown false without unknownTime: MATCH_TIME_UNKNOWN with null counts (§5.2)', () => {
    const u = markedUnknown(groom)
    const w = computeMatch(bride, { ...u, kuja: kujaOfChart(u, s) }, s).warnings.filter((x) => x.code === 'MATCH_TIME_UNKNOWN')
    expect(w.map((x) => x.data)).toEqual([{ partner: 'groom', moonSigns: null, moonNakshatras: null }])
    expect(w[0]?.message.endsWith(" Kuja doṣa is not assessed: the planets' signs during that day are not known.")).toBe(true)
  })

  it('an unknown birth time with Mars in the set from the Lagna only: present, sāmya undetermined (§3.4, §5.2)', () => {
    // Round-1 review case: this bride has Mars in the set from the Lagna only; the groom from all three references.
    const known: ChartInput = { name: 'bride', dateTime: { year: 1991, month: 1, day: 4, hour: 5, minute: 0, second: 0 }, place: DELHI, timeMode: 'zone' }
    const kb = chartOf(known, s)
    const ub = chartOf({ ...known, timeKnown: false }, s)
    const inSet = (c: ChartResult): KujaReference[] => REFS.filter((r) => c.kuja?.byReference[r]?.inSet === true)
    expect(inSet(kb)).toEqual(['As'])
    expect(inSet(groom)).toEqual(['As', 'Mo', 'Ve'])
    expect(ub.kuja?.unavailable).toEqual(['As'])
    const kuja = (m: MatchResult): unknown => {
      const d = m.doshas[3]
      return d === undefined ? undefined : [d.present, d.basis, d.exceptions.map((e) => [e.ruleId, e.applies])]
    }
    // §3.4 restated on the charts' own facts: every in-set reference of a partner has a cancellation.
    const allCancelled = (c: ChartResult): boolean => inSet(c).every((r) => (c.kuja?.byReference[r]?.cancelledBy.length ?? 0) > 0)
    expect(kuja(computeMatch(kb, groom, s))).toEqual([true, 'As/As,Mo,Ve', [['KUJA-X-SAMYA', true], ['KUJA-X-NATAL-CANCELLED', allCancelled(kb) && allCancelled(groom)]]])
    // Unknown: her Kuja over the day by the literal §4.3 enumeration of her chart's facts. She has it from the Lagna in
    // some possibilities (as at 05:00) and from no reference in others, so has(P) is null and sāmya undetermined.
    const b = bruteKuja(kujaInputOf(ub), s)
    expect(b.has).toBe(null)
    const and = (x: boolean | null, y: boolean | null): boolean | null => (x === false || y === false ? false : x === true && y === true ? true : null)
    const part = REFS.flatMap((r) => (b.result.byReference[r]?.inSet === true ? [r] : b.result.byReference[r]?.inSet === null ? [`${r}?`] : [])).join(',') || '-'
    const mu = computeMatch(ub, groom, s)
    expect(kuja(mu)).toEqual([true, `${part}/As,Mo,Ve`, [['KUJA-X-SAMYA', null], ['KUJA-X-NATAL-CANCELLED', and(b.cancelled, allCancelled(groom))]]])
    const w = mu.warnings.find((x) => x.code === 'MATCH_TIME_UNKNOWN')
    expect(w?.message).toMatch(/^The bride's birth time is unknown; .* may differ\. Kuja doṣa from the Lagna is not assessed(\.|, and from (the Moon|Venus|the Moon and Venus) it may change during that day\.)$/)
    const changing = (['Mo', 'Ve'] as const).filter((r) => {
      const e = b.result.byReference[r]
      return e !== undefined && (e.inSet === null || (e.inSet === true && e.cancelled === null))
    })
    expect(w?.message.endsWith('during that day.')).toBe(changing.length > 0)
    // Chalit with both times unknown: every reference of both partners unavailable: never "-/-".
    const sc = settingsOf({ 'matching.kuja.houseBasis': 'chalit' })
    const cb = chartOf({ ...known, timeKnown: false }, sc)
    const cg = chartOf({ ...GROOM, timeKnown: false }, sc)
    const [xb, xg] = [bruteKuja(kujaInputOf(cb), sc), bruteKuja(kujaInputOf(cg), sc)]
    const or = (x: boolean | null, y: boolean | null): boolean | null => (x === true || y === true ? true : x === false && y === false ? false : null)
    expect([xb.has, xg.has]).toEqual([null, null]) // any house from every reference: Mars may or may not be in the set
    const mc = computeMatch(cb, cg, sc)
    expect(kuja(mc)).toEqual([or(xb.has, xg.has), 'As?,Mo?,Ve?/As?,Mo?,Ve?', [['KUJA-X-SAMYA', null], ['KUJA-X-NATAL-CANCELLED', and(xb.cancelled, xg.cancelled)]]])
    for (const x of mc.warnings.filter((y) => y.code === 'MATCH_TIME_UNKNOWN')) expect(x.message).toMatch(/ Kuja doṣa is not assessed: the bhāva calita needs the birth time\.$/)
  })

  it('an unknown birth time: MATCH_TIME_UNKNOWN carries the chart’s own Moon-sign and nakshatra counts (§5.2)', () => {
    const u = chartOf({ ...GROOM, timeKnown: false }, s)
    const ut = u.unknownTime
    if (ut === undefined || ut === null) throw new Error('no unknownTime on an unknown-time chart')
    const w = computeMatch(bride, u, s).warnings.filter((x) => x.code === 'MATCH_TIME_UNKNOWN')
    expect(w).toHaveLength(1)
    expect(w[0]?.data).toEqual({ partner: 'groom', moonSigns: ut.moonSigns.length, moonNakshatras: ut.moonNakshatras.length })
  })
})

describe('unknown birth time over real days: soundness against known times (§9)', () => {
  // For each civil day: the unknown-time chart's Kuja (over the day's possibilities, §4.3) against charts at known
  // times every 30 minutes through that day. Wherever the unknown-time value is definite it must equal every known
  // one. 1992-01-08: the Moon passes Cp → Aq; 1992-01-01: the Moon Li → Sc and Mars Sc → Sg (round-2 review days).
  const REYKJAVIK = { name: 'Reykjavik', lat: 64.15, lon: -21.94, elevation: 0, tz: 'Atlantic/Reykjavik' }
  const DAYS: [number, number, number, typeof DELHI][] = [
    [1992, 1, 8, DELHI],
    [1992, 1, 1, DELHI],
    [1991, 1, 4, DELHI],
    [1990, 3, 15, DELHI],
    [2000, 6, 21, DELHI],
    [2010, 9, 23, DELHI],
    [1985, 12, 31, DELHI],
    [2024, 2, 29, REYKJAVIK],
    [2003, 8, 27, REYKJAVIK],
  ]
  const VARIANTS: Record<string, unknown>[] = [
    {},
    { 'matching.kuja.houseBasis': 'chalit', 'matching.kuja.houseSet': 'union' },
    { 'matching.kuja.references': ['Mo', 'Ve'], 'matching.kuja.cancellations': ['houseSign', 'leoAquarius', 'ownExalt', 'yutiJupiterMoon', 'jupiterMercury', 'cancerLeo', 'parijata', 'pisAqMc'] },
    { 'matching.kuja.houseSet': 'dhaneVyaye', 'matching.kuja.cancellations': ['houseSign', 'parijata', 'pisAqMc'] },
  ]
  it('every definite value of the unknown-time chart equals the value at every sampled known time', () => {
    const s0 = settingsOf()
    let definite = 0
    let undetermined = 0
    const moonFlip = new Set<string>()
    for (const [year, month, day, place] of DAYS) {
      const unknown = chartOf({ name: 'u', dateTime: { year, month, day, hour: 12, minute: 0, second: 0 }, place, timeMode: 'zone', timeKnown: false }, s0)
      const uIn = kujaInputOf(unknown)
      const samples = Array.from({ length: 49 }, (_, i) => (i === 48 ? [23, 59] : [Math.floor(i / 2), (i % 2) * 30]))
      const known = samples.map(([hour, minute]) => kujaInputOf(chartOf({ name: 'k', dateTime: { year, month, day, hour: hour as number, minute: minute as number, second: 0 }, place, timeMode: 'zone' }, s0)))
      for (const patch of VARIANTS) {
        const s = settingsOf(patch)
        const u = assessKuja(uIn, s)
        const tag = `${year}-${month}-${day} ${JSON.stringify(patch)}`
        const moIn = new Set<boolean | null>()
        for (const [i, kIn] of known.entries()) {
          const k = assessKuja(kIn, s)
          const at = `${tag} @${(samples[i] as number[]).join(':')}`
          for (const r of k.result.references) {
            const e = k.result.byReference[r]
            const x = u.result.byReference[r]
            if (e === undefined || x === undefined) throw new Error(`${at} ${r}: missing reference`)
            expect(x.houses, `${at} ${r} houses`).toContain(e.houses[0])
            if (x.inSet !== null) expect(e.inSet, `${at} ${r} inSet`).toBe(x.inSet)
            if (e.inSet === true) {
              expect(x.cancelledBy.every((id) => e.cancelledBy.includes(id)), `${at} ${r} cancelledBy`).toBe(true)
              if (x.cancelled !== null) expect(e.cancelled, `${at} ${r} cancelled`).toBe(x.cancelled)
            }
            if (r === 'Mo') moIn.add(e.inSet)
          }
          if (u.has !== null) expect(k.has, `${at} has`).toBe(u.has)
          if (u.cancelled !== null) expect(k.cancelled, `${at} cancelled`).toBe(u.cancelled)
          for (const v of [u.has, u.cancelled]) {
            if (v === null) undetermined++
            else definite++
          }
        }
        if (moIn.size > 1) moonFlip.add(`${year}-${month}-${day}`)
      }
    }
    // The sweep reaches both kinds of value, and sees the Moon reference change on the round-2 review days.
    expect(definite).toBeGreaterThan(0)
    expect(undetermined).toBeGreaterThan(0)
    expect(moonFlip.has('1992-1-8')).toBe(true)
    expect(moonFlip.has('1992-1-1')).toBe(true)
  })
})

describe('matching-ext dump section (§8.1)', () => {
  const ctxOf = (chart: ChartResult): DumpExtContext => ({ id: 'x', chart, dumpSettings: undefined, case: null })

  it('is registered and returns the chart’s Kuja and the Moon profile of the chart’s Moon', () => {
    const s = settingsOf({ 'matching.kuja.houseSet': 'dhaneVyaye' })
    const c = chartOf(BRIDE, s)
    const d = DUMP_EXT['matching-ext'](ctxOf(c))
    if (d === null) throw new Error('matching-ext returned null')
    expect(d.kuja).toBe(c.kuja)
    expect(d.kuja.houseSet).toBe('dhaneVyaye')
    expect(d.moon).toEqual(computeMatch(c, c, s).profiles.bride)
    expect(d.moon.navamsaSign).toBe(c.vargas.charts.D9?.positions.Mo?.sign)
    expect(Object.keys(d).sort()).toEqual(['kuja', 'moon'])
  })
})
