/**
 * Published examples of E10b.json through the whole engine (docs/spec/yogas.md §9.6, §10): each chart is computed
 * from its printed birth data (the vector's `birth.jdUt`, place and ayanamsa; mean nodes) with `computeChartForInstant`,
 * so the `ChartResult.yogas` seam, `yogaFactsFromChart` and the upstream modules are all exercised. The engine's
 * positions must reproduce the vector's recorded signs (an independent pyswisseph recomputation), and every claim the
 * vector asserts must hold on `chart.yogas`.
 *
 * The five charts of PF E10 "hand-check 5 charts from Raman's Three Hundred Important Combinations" (yogas §9.6) are
 * worked by hand below, step by step from the positions to the published claim.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { AyanamsaMode, CalcSettings, ChartResult, DeepPartial } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { JD_UT_MIN } from '@shared/constants'
import { computeChartForInstant, initEphemeris, sweDeltaTSeconds } from '@engine/index'
import { mergeCalcSettings } from '@engine/settings'
import { FIXTURE, item, mismatches, signAbbr, vector, type Vector } from './helpers'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

/** Arc distance between two longitudes, degrees. */
const arc = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180)

function chartOf(v: Vector, run: DeepPartial<CalcSettings> = {}): ChartResult {
  const b = v.birth
  if (b === undefined) throw new Error(`${v.id} has no birth data`)
  const base = mergeCalcSettings({ core: { ayanamsa: { mode: b.ayanamsa as AyanamsaMode } } })
  const settings = mergeCalcSettings(run, base)
  return computeChartForInstant({ id: v.id, jd_ut: b.jdUt, lat: b.lat, lon: b.lon, alt: 0, tz_offset_hours: Math.round(b.lon / 7.5) / 2 }, settings, sweDeltaTSeconds)
}

const withBirth = FIXTURE.vectors.filter((v) => v.birth !== undefined)
/** Pre-1800 births are outside the bundled ephemeris (E5 defers pre-1800 files); their recorded longitudes are tested in external.test.ts. */
const inRange = withBirth.filter((v) => (v.birth?.jdUt ?? 0) >= JD_UT_MIN)

describe('published examples computed from their birth data by the whole engine', () => {
  it('only Akbar (1542, PVR) is outside the bundled ephemeris range', () => {
    expect(withBirth.filter((v) => !inRange.includes(v)).map((v) => v.id)).toEqual(['E10b-P-PVR-AK'])
  })
  for (const v of inRange) {
    it(`${v.id} ${v.birth?.printed ?? ''}`, () => {
      if (typeof v.input === 'string') throw new Error('unreachable')
      const input = v.input
      for (const [run, patch] of Object.entries(v.runs ?? {})) {
        const c = chartOf(v, patch)
        // The engine reproduces the independent recomputation: same signs, longitudes within 0.01° (the two SE builds
        // and their ΔT models differ by a few arcseconds at most for these dates)
        expect(signAbbr(c.lagna.lon), `${v.id} La`).toBe(input.signs['La'])
        expect(arc(c.lagna.lon, input.lagna), `${v.id} La lon`).toBeLessThan(0.01)
        for (const p of PLANET_IDS) {
          expect(signAbbr(c.bodies[p].lon), `${v.id} ${p}`).toBe(input.signs[p])
          expect(arc(c.bodies[p].lon, input.lon[p]), `${v.id} ${p} lon`).toBeLessThan(0.01)
        }
        const yogas = c.yogas
        if (yogas === undefined) throw new Error(`${v.id}: ChartResult.yogas missing`)
        expect(mismatches(v.expected[run] as Record<string, unknown>, yogas, `${v.id} [${run}]`)).toEqual([])
      }
    })
  }
})

describe('Raman, Three Hundred Important Combinations: five charts worked by hand (yogas §9.6)', () => {
  const chart = (id: string, run: DeepPartial<CalcSettings> = {}): ChartResult => chartOf(vector(id), run)
  const signs = (c: ChartResult): Record<string, string> => ({ La: signAbbr(c.lagna.lon), ...Object.fromEntries(PLANET_IDS.map((p) => [p, signAbbr(c.bodies[p].lon)])) })
  const yogasOf = (c: ChartResult): NonNullable<ChartResult['yogas']> => {
    if (c.yogas === undefined) throw new Error('no yogas')
    return c.yogas
  }

  it('Chart 9 (yoga 5, Kemadruma): present but cancelled under bj-13.3; not formed under bphs-37.11', () => {
    const c = chart('E10b-P-R09')
    // Lagna Cn; Mo Sg with Ke; Ma Ar; Ju Cn; Ve and Sa Pi; Su and Me Aq; Ra Ge
    expect(signs(c)).toMatchObject({ La: 'Cn', Mo: 'Sg', Ke: 'Sg', Ma: 'Ar', Ju: 'Cn', Ve: 'Pi', Sa: 'Pi', Su: 'Aq', Me: 'Aq' })
    // The 2nd (Cp) and the 12th (Sc) from the Moon hold nothing, the Moon's sign only Ketu (not counted): BJ 13.3 holds.
    // From the Lagna, Ju (1st) and Ma (10th, Ar) occupy kendras, so the BPHS Lagna clause fails.
    const k = item(yogasOf(c), 'kemadruma')
    expect(k.present).toBe(false)
    expect(k.conditions.map((x) => [x.id, x.value, x.pass])).toEqual([
      ['moonSignEmpty', [], true],
      ['secondEmpty', [], true],
      ['twelfthEmpty', [], true],
      ['kendraFromLagnaEmpty', ['Ma', 'Ju'], false],
    ])
    // Raman: "both sides vacant … distinctly cancelled": the kendras from the Moon (Ve, Sa in Pi, the 4th) and from
    // the Lagna are occupied.
    const bj = item(yogasOf(chart('E10b-P-R09', { yogas: { kemadruma: 'bj-13.3' } })), 'kemadruma')
    expect(bj.present).toBe(true)
    expect(bj.cancellations.map((x) => [x.ruleId, x.applies, x.conditions[0]?.value])).toEqual([
      ['kemadruma.cancel.moonConjunct', false, []],
      ['kemadruma.cancel.kendraFromLagna', true, ['Ma', 'Ju']],
      ['kemadruma.cancel.kendraFromMoon', true, ['Ve', 'Sa']],
    ])
  })

  it('Chart 12 (yoga 7, Adhi): Ve 7th and Ju 8th from the Moon; Mercury, with the Sun, Saturn and Rahu, is malefic', () => {
    const c = chart('E10b-P-R12')
    expect(signs(c)).toMatchObject({ La: 'Sc', Mo: 'Pi', Ve: 'Vi', Ju: 'Li', Me: 'Cn', Su: 'Cn', Sa: 'Cn', Ra: 'Cn' })
    // Mercury's co-tenants Su, Sa (malefic) and Ra (malefic, nodes count by default): malefic by majority (strength §B0.3)
    expect(c.natures?.byPlanet.Me).toMatchObject({ nature: 'malefic', ruleId: 'mercury-majority' })
    const a = item(yogasOf(c), 'adhi')
    expect(a.conditions.map((x) => [x.id, x.value, x.pass])).toEqual([
      ['jupiter', 8, true],
      ['venus', 7, true],
      ['mercuryMalefic', 'malefic', true],
      ['mercury', 5, false],
    ])
    expect(a).toMatchObject({ present: true, participants: ['Mo', 'Ju', 'Ve'] })
    // "Venus (neecha)": Venus in Virgo is debilitated, so it has a neecha-bhanga item
    expect(c.dignity.dignity.Ve).toBe('debilitated')
    expect(item(yogasOf(c), 'neechabhanga:Ve').key).toBe('neechabhanga:Ve')
  })

  it('Chart 21 (yogas 19–21, King George VI): Hamsa, Mālavya and Śaśa from a Libra Lagna; no Ruchaka or Bhadra', () => {
    const c = chart('E10b-P-R21')
    expect(signs(c)).toMatchObject({ La: 'Li', Ju: 'Cn', Ve: 'Li', Sa: 'Li', Ma: 'Sc', Me: 'Sc' })
    const r = yogasOf(c)
    // Ju exalted in Cn, the 10th; Ve in Li 14° (moolatrikona, Li 0–15), the 1st; Sa exalted in Li, the 1st
    expect(item(r, 'mahapurusha.hamsa').conditions.map((x) => [x.value, x.pass])).toEqual([['exalted', true], [10, true]])
    expect(item(r, 'mahapurusha.malavya').conditions.map((x) => [x.value, x.pass])).toEqual([['moolatrikona', true], [1, true]])
    expect(item(r, 'mahapurusha.sasa').conditions.map((x) => [x.value, x.pass])).toEqual([['exalted', true], [1, true]])
    // Ma in its own Sc, but the 2nd; Me in Sc, neither own nor exalted
    expect(item(r, 'mahapurusha.ruchaka').conditions.map((x) => [x.value, x.pass])).toEqual([['own', true], [2, false]])
    expect(item(r, 'mahapurusha.bhadra').present).toBe(false)
  })

  it('Chart 67 (yoga 121): Moon and Jupiter together in the 11th: Rāja yoga (lords of 4 and 9), counted; Gajakesari only as moon-kendra', () => {
    const c = chart('E10b-P-R67')
    expect(signs(c)).toMatchObject({ La: 'Ar', Su: 'Le', Mo: 'Aq', Ju: 'Aq' })
    // From Aries the Moon rules the 4th and Jupiter the 9th and 12th; they are conjunct in Aq, the 11th: BPHS 39.37's
    // pair (2), the 4th lord joining the 9th lord, which names no house (§3.12, §11 Q1)
    const r = yogasOf(c)
    const raja = item(r, 'raja:Mo-Ju')
    expect(raja.conditions.map((x) => [x.id, x.value, x.pass])).toEqual([
      ['lordshipA', [4], true],
      ['lordshipB', [9, 12], true],
      ['conjunct', true, true],
      ['mutualAspect', false, false],
      ['exchange', false, false],
    ])
    // Raman's Rāja yoga: present, no cancellation, and counted in presentCount (§5.3)
    expect([raja.present, raja.participants, raja.cancellations, raja.source]).toEqual([true, ['Mo', 'Ju'], [], { text: 'BPHS', ref: '41.28' }])
    const counted = r.yogas.filter((y) => y.present && y.applicable === true && !y.minor && !y.cancellations.some((x) => x.applies)).map((y) => y.key)
    expect(counted).toContain('raja:Mo-Ju')
    expect(r.presentCount).toBe(counted.length)
    // The Moon is 191.7° ahead of the Sun: waning, so not a benefic; Jupiter in Saturn's Aq with Saturn its temporal
    // enemy (Le, 7th) and natural neutral: compound enemy. BPHS 36.3 fails twice; Raman's moon-kendra reading holds.
    const elong = (((c.bodies.Mo.lon - c.bodies.Su.lon) % 360) + 360) % 360
    expect(elong).toBeGreaterThan(180)
    expect(c.natures?.byPlanet.Mo.nature).toBe('malefic')
    const gk = item(r, 'gajakesari')
    expect(gk.present).toBe(false)
    expect([gk.conditions.find((x) => x.id === 'beneficConjunct')?.value, gk.conditions.find((x) => x.id === 'notEnemySign')?.value]).toEqual([[], 'enemy'])
    expect(item(yogasOf(chart('E10b-P-R67', { yogas: { gajakesari: 'moon-kendra' } })), 'gajakesari')).toMatchObject({ present: true, participants: ['Mo', 'Ju'] })
  })

  it('Chart 119 (yoga 250, Neechabhanga): the Sun debilitated in Li; Saturn, exalted in Li, in the 10th', () => {
    const c = chart('E10b-P-R119')
    expect(signs(c)).toMatchObject({ La: 'Li', Su: 'Li', Sa: 'Cn', Ve: 'Sc', Ma: 'Sg', Mo: 'Sg' })
    // D = Ve (Sc: 2nd from La, 12th from Mo), E = Ma (Sg: 3rd from La, with the Moon), X = Sa (Cn: 10th from La,
    // 8th from Mo); Ve in Sc aspects Ta, not Li; the Sun's navāṁśa at Li 25°12′ is the 8th from Li, Taurus.
    const nb = item(yogasOf(c), 'neechabhanga:Su')
    const v = (id: string): [unknown, boolean] => {
      const x = nb.conditions.find((y) => y.id === id)
      if (x === undefined) throw new Error(id)
      return [x.value, x.pass]
    }
    expect(['a.lagna', 'a.moon', 'b.lagna', 'b.moon', 'c.lagna', 'c.moon', 'd', 'e', 'f'].map(v)).toEqual([
      [2, false],
      [12, false],
      [3, false],
      [1, true],
      [10, true],
      [8, false],
      [false, false],
      [1, false],
      [false, false],
    ])
    expect(nb).toMatchObject({ present: true, participants: ['Su', 'Ma', 'Sa'] })
  })
})
