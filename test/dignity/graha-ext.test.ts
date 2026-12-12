/**
 * Cross-check section "graha-ext" (vargas §1.5.5; docs/ARCHITECTURE.md extension registry): registered, computed for
 * every case of the canonical dump, with the spec's key order, and equal to the chart it was built from.
 */
import { describe, expect, it } from 'vitest'
import { PLANET_IDS, SHODASHAVARGA_KEYS } from '@shared/types'
import { computeChartForInstant, DEFAULT_CALC_SETTINGS, mergeCalcSettings, sweDeltaTSeconds, type InstantCase } from '@engine/index'
import { DUMP_EXT, DUMP_EXT_KEYS } from '@engine/dumpExt'
import { grahaExtDump } from '@engine/dumpExt/graha'
import { dumpCases } from '../integration/dump-runner'

const RECORD_KEYS = ['sign', 'lord', 'inExaltSign', 'inDebilSign', 'inMtSign', 'inOwnSign', 'naisargika', 'tatkalika', 'compound', 'partition', 'display']
const PAIR_KEYS = ['a', 'b', 'separationDeg', 'latA', 'latB', 'magA', 'magB', 'winner', 'loser', 'rule']
const EXCLUSION_KEYS = ['a', 'b', 'separationDeg', 'reason', 'combustA', 'combustB']

const CASES: InstantCase[] = [
  { id: 'J2000-Ujjain', jd_ut: 2451545.0, lat: 23.1765, lon: 75.7885, alt: 0, tz_offset_hours: 5.5 },
  // 2023-03-02 12:00 UT: two wars (Me/Sa, Ju/Ve; astro-core §7.4.10 YD-3, YD-4)
  { id: 'wars-2023', jd_ut: 2460006.0, lat: 51.4779, lon: -0.0015, alt: 0, tz_offset_hours: 0 },
]

describe('graha-ext (vargas §1.5.5)', () => {
  it('is registered under its key, after panchanga2-ext', () => {
    expect(DUMP_EXT['graha-ext']).toBe(grahaExtDump)
    expect(DUMP_EXT_KEYS.indexOf('graha-ext')).toBe(DUMP_EXT_KEYS.indexOf('panchanga2-ext') + 1)
  })

  it('canonical dump: every case has the section, in the spec’s key order, JSON-clean', () => {
    const out = dumpCases(CASES)
    for (const d of out) {
      if ('error' in d) throw new Error(d.error)
      const g = (d as unknown as Record<string, unknown>)['graha-ext'] as Record<string, unknown> | null
      if (g === null) throw new Error(`${d.id}: graha-ext is null`)
      expect(Object.keys(g)).toEqual(['vargaDignity', 'yuddha', 'yuddhaExcluded', 'combustionOrbs'])
      const vd = g['vargaDignity'] as Record<string, Record<string, Record<string, unknown>>>
      expect(Object.keys(vd)).toEqual([...PLANET_IDS])
      for (const p of PLANET_IDS) {
        expect(Object.keys(vd[p] ?? {})).toEqual([...SHODASHAVARGA_KEYS])
        for (const v of SHODASHAVARGA_KEYS) expect([p, v, Object.keys(vd[p]?.[v] ?? {})]).toEqual([p, v, RECORD_KEYS])
      }
      for (const y of g['yuddha'] as Record<string, unknown>[]) expect(Object.keys(y)).toEqual(PAIR_KEYS)
      for (const x of g['yuddhaExcluded'] as Record<string, unknown>[]) expect(Object.keys(x)).toEqual(EXCLUSION_KEYS)
      expect(JSON.parse(JSON.stringify(g))).toEqual(g)
    }
    const wars = out.find((d) => d.id === 'wars-2023') as unknown as Record<string, { yuddha: { a: string; b: string }[] }>
    expect(wars['graha-ext']?.yuddha.map((y) => [y.a, y.b])).toEqual([['Me', 'Sa'], ['Ju', 'Ve']])
  })

  it('values equal the chart: VargaPosition.dignity and DignityResult.yuddha / yuddhaExcluded', () => {
    const settings = mergeCalcSettings({ core: { grahaYuddha: { excludeCombust: true } } })
    const c = CASES[1]
    if (c === undefined) throw new Error('case')
    const chart = computeChartForInstant(c, settings, sweDeltaTSeconds)
    const g = grahaExtDump({ id: c.id, chart, dumpSettings: undefined, case: null })
    for (const p of PLANET_IDS) {
      for (const v of SHODASHAVARGA_KEYS) {
        const pos = chart.vargas.charts[v]?.positions[p]
        expect(g.vargaDignity[p][v]).toEqual({ sign: pos?.sign, ...pos?.dignity })
      }
    }
    expect(g.yuddha).toEqual(chart.dignity.yuddha)
    expect(g.yuddhaExcluded).toEqual(chart.dignity.yuddhaExcluded)
    expect(g.yuddhaExcluded.map((x) => [x.a, x.b, x.reason])).toEqual([['Me', 'Sa', 'combust']]) // YD-4
    expect(DEFAULT_CALC_SETTINGS.core.grahaYuddha.excludeCombust).toBe(false)
  })
})
