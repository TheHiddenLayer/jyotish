// The "points-ext" cross-check section (spec docs/spec/points.md §9): its key order and shape, and that it reports the
// chart's own `points` / `argala` under the case's settings. The values are compared with oracle/py/points.py by the
// cross-check harness, not here.
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartResult, DeepPartial } from '@shared/types'
import { POINT_IDS } from '@shared/types'
import { DUMP_EXT_KEYS } from '@engine/dumpExt'
import { pointsExtDump, type DumpPointsExt } from '@engine/dumpExt/points'
import { chennai1996, initEphe } from './helpers'

beforeAll(initEphe)

const dump = (chart: ChartResult): DumpPointsExt => pointsExtDump({ id: 'x', chart, dumpSettings: undefined, case: null })
const dumpAt = (patch: DeepPartial<CalcSettings>): DumpPointsExt => dump(chennai1996(patch))

describe('points-ext (points §9)', () => {
  let chart: ChartResult
  let d: DumpPointsExt
  beforeAll(() => {
    chart = chennai1996()
    d = dump(chart)
  })

  it('is registered between jaimini2-ext and functional-ext', () => {
    const i = DUMP_EXT_KEYS.indexOf('points-ext')
    expect(DUMP_EXT_KEYS.slice(i - 1, i + 2)).toEqual(['jaimini2-ext', 'points-ext', 'functional-ext'])
  })

  it('keys in the §9 order', () => {
    expect(Object.keys(d)).toEqual(['indu', 'bhriguBindu', 'yogi', 'avayogi', 'beeja', 'kshetra', 'khara', 'pushkara', 'argala'])
    expect(Object.keys(d.indu)).toEqual(['sign', 'lon', 'k', 'r', 'ninthFromLagna', 'ninthFromMoon'])
    expect(Object.keys(d.indu.ninthFromLagna)).toEqual(['sign', 'lord', 'kala'])
    expect(Object.keys(d.bhriguBindu)).toEqual(['sign', 'lon', 'arc'])
    expect(Object.keys(d.yogi)).toEqual(['sign', 'lon', 'nakshatra', 'planet', 'duplicate'])
    expect(Object.keys(d.avayogi)).toEqual(['sign', 'lon', 'nakshatra', 'planet'])
    expect(Object.keys(d.beeja)).toEqual(['sign', 'lon'])
    expect(Object.keys(d.kshetra)).toEqual(['sign', 'lon'])
    expect(Object.keys(d.khara)).toEqual(['As', 'Mo'])
    expect(Object.keys(d.khara.As)).toEqual(['navamsa64', 'drekkana22'])
    expect(Object.keys(d.khara.As.navamsa64)).toEqual(['sign', 'lord'])
    expect(Object.keys(d.pushkara)).toEqual([...POINT_IDS])
    expect(d.argala).toHaveLength(13)
    for (const r of d.argala) {
      expect(Object.keys(r)).toEqual(['reference', 'sign', 'reversed', 'reversedBy', 'entries'])
      expect(r.entries.map((e) => e.houses)).toEqual([
        [2, 12],
        [4, 10],
        [11, 3],
        [5, 9],
        [3, 11],
      ])
      for (const e of r.entries) expect(Object.keys(e)).toEqual(['houses', 'signs', 'givers', 'obstructors', 'rule', 'outcome'])
    }
  })

  it('reports the chart’s values (the 1996-12-07 Chennai chart: Indu Cp with both 9th lords Mercury, as in JHora)', () => {
    const p = chart.points
    if (p === undefined) throw new Error('points not computed')
    expect(d.indu).toEqual({
      sign: 9,
      lon: p.indu.lon,
      k: 16,
      r: 4,
      ninthFromLagna: { sign: 5, lord: 'Me', kala: 8 },
      ninthFromMoon: { sign: 2, lord: 'Me', kala: 8 },
    })
    expect(d.yogi).toEqual({ sign: p.yogi.sign, lon: p.yogi.lon, nakshatra: p.yogi.nakshatra, planet: p.yogi.yogiPlanet, duplicate: p.yogi.duplicateYogi })
    expect(d.argala.map((r) => r.reference)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 'AL'])
    expect(d.argala[12]?.sign).toBe(chart.arudhas.al)
    expect(JSON.parse(JSON.stringify(d))).toEqual(d) // plain JSON: no undefined, no shared references lost
  })

  it('follows the case settings (the variant-sweep patches of §9)', () => {
    expect(dumpAt({ points: { avayogi: 'sixthNakshatra' } }).avayogi).toMatchObject({ sign: null, lon: null })
    const ketu = dumpAt({ points: { argala: { ketuReversal: true } } })
    expect(ketu.argala.filter((r) => r.reversed).map((r) => [r.reference, r.reversedBy])).toEqual([[3, 'Ke']])
    const nodes = dumpAt({ points: { argala: { ketuReversal: true, rahuReversal: true } } })
    expect(nodes.argala.filter((r) => r.reversed).map((r) => [r.reference, r.reversedBy])).toEqual([
      [3, 'Ke'],
      [9, 'Ra'],
    ])
    expect(dumpAt({ points: { argala: { rahuReversal: true } } })).toEqual(d)
    expect(dumpAt({ core: { nodes: { type: 'true' } } }).bhriguBindu.lon).not.toBe(d.bhriguBindu.lon)
  })

  it('throws (the section becomes null) when the chart lacks the results', () => {
    const { points: _p, argala: _a, ...rest } = chart
    expect(() => dump(rest as ChartResult)).toThrow(/points-ext/)
  })
})
