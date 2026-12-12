/**
 * Yuddha equality (strength §B3.6, plan-fixes E7 yuddha-equality test): in a computed chart, Shadbala names exactly
 * the wars and winners of `DignityResult.yuddha` (astro-core §7.4), in the same order, for every `core.grahaYuddha`
 * rule the schema offers, and its amounts follow `strength.shadbala.yuddha.method`. The `core.grahaYuddha` options are
 * read from the settings schema, so options added by the yuddha unit are swept too.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, DeepPartial } from '@shared/types'
import { CALC_SETTINGS_SCHEMA, schemaAt } from '@shared/settings'
import { computeChart, initEphemeris } from '@engine/index'
import { mergeCalcSettings } from '@engine/settings'
import { EPHE } from './md'

beforeAll(() => initEphemeris(EPHE))

const delhi = (year: number, month: number, day: number): ChartInput => ({
  name: `Delhi ${year}-${month}-${day}`,
  dateTime: { year, month, day, hour: 12, minute: 0, second: 0 },
  place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
})

/** Charts with star-planet conjunctions: Ju–Ve 2023-03-02 (≈ 0.5°), Ju–Sa 2020-12-11 (≈ 1.3°) and 2020-12-21 (≈ 0.1°). */
const CHARTS: readonly ChartInput[] = [delhi(2023, 3, 2), delhi(2020, 12, 11), delhi(2020, 12, 21), delhi(2000, 1, 22)]

/** Every value combination of the `core.grahaYuddha` enum and boolean leaves the schema has (orb swept separately). */
function grahaYuddhaVariants(): Record<string, unknown>[] {
  const node = schemaAt(CALC_SETTINGS_SCHEMA, 'core.grahaYuddha')
  if (node === undefined || node.kind !== 'group') throw new Error('core.grahaYuddha is not a settings group')
  let out: Record<string, unknown>[] = [{}]
  for (const [k, leaf] of Object.entries(node.children)) {
    const values = leaf.kind === 'enum' ? [...leaf.values] : leaf.kind === 'boolean' ? [false, true] : null
    if (values === null) continue
    out = out.flatMap((o) => values.map((x) => ({ ...o, [k]: x })))
  }
  return out
}

describe('strength §B3.6: Shadbala wars = DignityResult.yuddha', () => {
  it('every chart × every core.grahaYuddha rule × orb 0.5 / 1 / 1.5 × yuddha.method', () => {
    const variants = grahaYuddhaVariants()
    expect(variants.length).toBeGreaterThanOrEqual(2)
    const wars = new Map<string, number>()
    let checked = 0
    for (const input of CHARTS) {
      for (const orb of [0.5, 1, 1.5]) {
        for (const gy of variants) {
          for (const method of ['bphs', 'ramanDiameter'] as const) {
            const settings: CalcSettings = mergeCalcSettings({
              core: { grahaYuddha: { ...gy, maxSeparationDeg: orb } },
              strength: { shadbala: { yuddha: { method } } },
            } as DeepPartial<CalcSettings>)
            const chart = computeChart(input, settings)
            const tag = `${input.name} orb ${orb} ${JSON.stringify(gy)} ${method}`
            const sb = chart.strength.shadbala
            if (sb === null) throw new Error(`${tag}: shadbala null`)
            const fromDignity = chart.dignity.yuddha.map((p) => ({ victor: p.winner, loser: p.loser, rule: p.rule }))
            const fromStrength = (chart.strength.context?.yuddha ?? []).map((w) => ({ victor: w.victor, loser: w.loser, rule: w.rule }))
            expect(fromStrength, tag).toEqual(fromDignity)
            // the Yuddha bala column is the signed sum of the listed amounts (Sun and Moon never at war)
            const sum: Record<string, number> = { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0 }
            for (const w of chart.strength.context?.yuddha ?? []) {
              expect(w.amount, tag).toBeGreaterThanOrEqual(0)
              sum[w.victor] = (sum[w.victor] ?? 0) + w.amount
              sum[w.loser] = (sum[w.loser] ?? 0) - w.amount
            }
            for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) expect(sb[p].yuddha, `${tag} ${p}`).toBeCloseTo(sum[p] ?? NaN, 12)
            wars.set(input.name, (wars.get(input.name) ?? 0) + fromDignity.length)
            checked++
          }
        }
      }
    }
    expect(checked).toBe(CHARTS.length * 3 * variants.length * 2)
    // the sweep is not vacuous: each conjunction chart has wars; the AIFAS chart (2000-01-22) has none (E7b-YD-02)
    for (const input of CHARTS.slice(0, 3)) expect(wars.get(input.name) ?? 0, input.name).toBeGreaterThan(0)
    expect(wars.get(CHARTS[3]?.name ?? '')).toBe(0)
  })

  it('the 2020-12-21 Ju–Sa war: every victor rule of the schema reports it, and Shadbala follows the reported winner', () => {
    const node = schemaAt(CALC_SETTINGS_SCHEMA, 'core.grahaYuddha.victorRule')
    if (node === undefined || node.kind !== 'enum') throw new Error('victorRule is not an enum')
    for (const rule of node.values) {
      const chart = computeChart(CHARTS[2] as ChartInput, mergeCalcSettings({ core: { grahaYuddha: { victorRule: rule } } } as DeepPartial<CalcSettings>))
      const pair = chart.dignity.yuddha.find((p) => (p.a === 'Ju' && p.b === 'Sa') || (p.a === 'Sa' && p.b === 'Ju'))
      if (pair === undefined) throw new Error(`no Ju–Sa war under ${String(rule)}`)
      const loser = pair.loser
      const sb = chart.strength.shadbala
      if (sb === null) throw new Error('null')
      expect(sb[pair.winner].yuddha, String(rule)).toBeGreaterThan(0)
      expect(sb[loser].yuddha, String(rule)).toBeLessThan(0)
    }
  })
})
