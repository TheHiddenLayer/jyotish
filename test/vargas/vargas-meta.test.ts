/**
 * Settings catalogue unit `vargas` (settingsMeta/vargas.ts) against the engine (vargas §3–§8, §12): every setting
 * value for which `computeVargas` raises UNVERIFIED_RULE or EXPERIMENTAL beyond the default chart's own warnings is
 * marked in the catalogue (the item is `unverified`, the chosen option's note says “Unverified”, or the help says
 * “unverified”), so the Settings view never offers an unverified choice unmarked. Updated (U8a brief item 1): the
 * catalogue writes the word in sentence case, never UNVERIFIED, so the mark is matched as a word without case.
 */
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartWarning, VargaPointId } from '@shared/types'
import { getAt, setAt } from '@shared/settings/schema'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { computeVargas } from '@engine/vargas'
import { ITEMS } from '../../src/renderer/src/model/settingsMeta/vargas'

const POINTS: Partial<Record<VargaPointId, number>> = { As: 15.5, Su: 40.2, Mo: 100.7, Ma: 200.1, Me: 55.3, Ju: 269.8, Ve: 330.4, Sa: 300.9, Ra: 120.25, Ke: 300.25 }

/** UNVERIFIED_RULE / EXPERIMENTAL messages of one computeVargas run. */
function unverifiedMessages(settings: CalcSettings): string[] {
  const warnings: ChartWarning[] = []
  computeVargas({ points: POINTS, settings, warnings, arudhaLagnaSign: 0 })
  return warnings.filter((w) => w.code === 'UNVERIFIED_RULE' || w.code === 'EXPERIMENTAL').map((w) => w.message)
}
const BASE = new Set(unverifiedMessages(DEFAULT_CALC_SETTINGS))

/** The settings with one key changed (no validation: the engine is probed on every catalogue value). */
function withValue(key: string, value: unknown): CalcSettings {
  const s = structuredClone(DEFAULT_CALC_SETTINGS)
  if (!setAt(s, key, value)) throw new Error(`no settings key ${key}`)
  return s
}
const raises = (key: string, value: unknown): string[] => unverifiedMessages(withValue(key, value)).filter((m) => !BASE.has(m))

describe('settingsMeta/vargas marks every value the engine reports as unverified', () => {
  it('probes every non-default value of every vargas item', () => {
    let probed = 0
    const unmarked: string[] = []
    for (const item of ITEMS) {
      const key = item.technical.key
      const current = getAt(DEFAULT_CALC_SETTINGS, key)
      const values: { value: unknown; note?: string }[] = []
      if (item.kind === 'boolean') values.push({ value: current !== true })
      if (item.kind === 'enum') for (const o of item.options ?? []) if (o.value !== current) values.push({ value: o.value, ...(o.note ? { note: o.note } : {}) })
      if (item.kind === 'enumArray') {
        const list = current as string[]
        for (const o of item.options ?? []) if (!list.includes(String(o.value))) values.push({ value: [...list, o.value], ...(o.note ? { note: o.note } : {}) })
      }
      for (const v of values) {
        probed++
        const raised = raises(key, v.value)
        const marked = item.unverified === true || /\bunverified\b/i.test(v.note ?? '') || /\bunverified\b/i.test(item.help)
        if (raised.length > 0 && !marked) unmarked.push(`${key} = ${JSON.stringify(v.value)}: ${raised.join('; ')}`)
      }
    }
    expect(probed).toBeGreaterThan(40)
    expect(unmarked).toEqual([])
  })
  it('the flags the engine requires are present (vargas §7.2, §6, §8, §3.1; §12 items 2, 8, 9)', () => {
    const find = (key: string): (typeof ITEMS)[number] | undefined => ITEMS.find((i) => i.technical.key === key)
    const note = (key: string, value: string): string => find(key)?.options?.find((o) => o.value === value)?.note ?? ''
    expect(note('vargas.vimshopaka.dignityMode', 'exaltMtOwnFull')).toBe('Unverified, secondary source')
    expect(find('vargas.vimshopaka.includeNodes')?.unverified).toBe(true)
    expect(find('vargas.vargottama.charts')?.help).toMatch(/D9 is classical; the others are a modern extension, unverified as classical/)
    expect(note('vargas.d2.method', 'kashinatha')).toMatch(/^Unverified\b/)
    expect(note('vargas.amsa.goodVarga', 'bphsWithArudha')).toMatch(/^Unverified\b/)
  })
})
