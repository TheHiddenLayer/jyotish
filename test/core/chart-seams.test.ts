/**
 * chart.ts composition seams for the instrument fields INT wires (INSTRUMENTS-PORT §3.3):
 * - JA3 `karakas.alternates` (docs/spec/redesign/IR-JA.md §4.1, §4.2): set only for a known birth time, equal to
 *   `karakaAlternates` of the chart's own longitudes, and each alternate's assignments equal to the chart recomputed
 *   under that scheme;
 * - AV2 `ashtakavarga.shodhanaTrace` (docs/spec/redesign/IR-AV.md §3.1, §3.5): set only for a known birth time, equal
 *   to the trace `computeAshtakavarga` gives for the chart's own D1 signs.
 * Both are absent on the same input with an unknown birth time (the working instant's ranking and trace would print
 * values that no unknown-time key marks as varying).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeAshtakavarga, type AshtakavargaSigns } from '@engine/ashtakavarga'
import { computeChart, DEFAULT_CALC_SETTINGS, initEphemeris, mergeCalcSettings } from '@engine/index'
import { karakaAlternates } from '@engine/jaimini'
import { EPHE_DIR } from '../integration/dump-runner'

initEphemeris(EPHE_DIR)

/** IC §16 (ruling I7): the reference chart, Chennai 1980-03-15 06:45 IST. */
const REFERENCE = (JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as { reference: { input: ChartInput } }).reference.input
const UNKNOWN: ChartInput = { ...REFERENCE, timeKnown: false }

const lonsOf = (s: CalcSettings, input: ChartInput): Record<PlanetId, number> => {
  const c = computeChart(input, s, { sensitivity: false })
  return Object.fromEntries(PLANET_IDS.map((p) => [p, c.bodies[p].lon])) as Record<PlanetId, number>
}

describe('JA3 karakas.alternates (IR-JA §4)', () => {
  for (const scheme of ['eight', 'sevenNoPitri', 'sevenMatruPutraSame'] as const) {
    it(`configured ${scheme}: the two other schemes, each equal to the chart under it`, () => {
      const s = mergeCalcSettings({ jaimini: { karaka: { scheme } } }, DEFAULT_CALC_SETTINGS)
      const chart = computeChart(REFERENCE, s, { sensitivity: false })
      const alt = chart.karakas.alternates
      expect(alt).toEqual(karakaAlternates(lonsOf(s, REFERENCE), s))
      expect(alt?.map((a) => a.scheme)).toEqual(['eight', 'sevenNoPitri', 'sevenMatruPutraSame'].filter((x) => x !== scheme))
      for (const a of alt ?? []) {
        const other = mergeCalcSettings({ jaimini: { karaka: { scheme: a.scheme } } }, DEFAULT_CALC_SETTINGS)
        expect(a.assignments, a.scheme).toEqual(computeChart(REFERENCE, other, { sensitivity: false }).karakas.assignments)
      }
    })
  }

  it('absent under an unknown birth time', () => {
    expect('alternates' in computeChart(UNKNOWN, DEFAULT_CALC_SETTINGS).karakas).toBe(false)
  })
})

describe('AV2 ashtakavarga.shodhanaTrace (IR-AV §3)', () => {
  it('present for a known birth time: the trace of the chart\'s own D1 signs, its rows the shipped values', () => {
    const chart = computeChart(REFERENCE, DEFAULT_CALC_SETTINGS, { sensitivity: false })
    const signs = { As: chart.lagna.sign } as AshtakavargaSigns
    for (const p of PLANET_IDS) signs[p] = chart.bodies[p].sign
    const trace = chart.ashtakavarga.shodhanaTrace
    expect(trace).toEqual(computeAshtakavarga(signs, DEFAULT_CALC_SETTINGS, [], { trace: true }).shodhanaTrace)
    for (const [t, rows] of Object.entries(trace ?? {})) {
      const g = t as keyof typeof chart.ashtakavarga.trikona
      expect(rows.map((r) => r.trikona.after), t).toEqual(chart.ashtakavarga.trikona[g])
      expect(rows.map((r) => r.ekadhipatya.after), t).toEqual(chart.ashtakavarga.ekadhipatya[g])
    }
  })

  it('absent under an unknown birth time', () => {
    expect('shodhanaTrace' in computeChart(UNKNOWN, DEFAULT_CALC_SETTINGS).ashtakavarga).toBe(false)
  })
})
