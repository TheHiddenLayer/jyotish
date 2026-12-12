/**
 * Settings catalogue unit `yuddha` (settingsMeta/yuddha.ts) against astro-core §7.4.1, §7.4.4 and §7.4.11:
 * - the victor rule and "Venus always wins" carry DISPUTED with one position per reading (§7.4.11 items 7–8);
 * - an option note never cites a text for a reading that the text contradicts (SS 7.21 and BS 17.10 let the bright,
 *   southern planet win, so they do not support "northern latitude first");
 * - every value for which `grahaYuddha` raises UNVERIFIED_RULE is marked in the catalogue (item `unverified` or an
 *   option note saying “Unverified”), so the Settings view never offers an unverified rule unmarked.
 */
import { describe, expect, it } from 'vitest'
import type { ChartWarning } from '@shared/types'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { grahaYuddha } from '@engine/dignity'
import { ITEMS } from '../../src/renderer/src/model/settingsMeta/yuddha'

const item = (key: string): (typeof ITEMS)[number] => {
  const i = ITEMS.find((m) => m.technical.key === key)
  if (i === undefined) throw new Error(`settingsMeta/yuddha has no ${key}`)
  return i
}
const note = (key: string, value: string): string => item(key).options?.find((o) => o.value === value)?.note ?? ''

describe('core.grahaYuddha.victorRule meta (astro-core §7.4.11 item 7)', () => {
  const victor = item('core.grahaYuddha.victorRule')
  it('is DISPUTED with the latitude-first, brightness-first and lesser-longitude positions and their holders', () => {
    const sources = victor.disputed?.sources ?? []
    expect(sources.length).toBeGreaterThanOrEqual(3)
    const position = (re: RegExp): string => sources.find((s) => re.test(s)) ?? ''
    expect(position(/^Northern latitude first/)).toMatch(/Rajan/)
    expect(position(/^Brightness first/)).toMatch(/Bṛhat Saṃhitā 17\.10/)
    expect(position(/^Brightness first/)).toMatch(/Sūrya Siddhānta 7\.21/)
    // The catalogue writes a book's section as “section 76” (U8a brief item 1; settingsSearch.sourcesText reads § the same way).
    expect(position(/^Lesser longitude/)).toMatch(/B\. V\. Raman, Graha and Bhava Balas, section 76/)
    expect(victor.cite).toContain('§7.4.11')
  })
  it('the northern-latitude note does not cite the texts that let the bright southern planet win', () => {
    expect(note('core.grahaYuddha.victorRule', 'northernLatitude')).not.toMatch(/Sūrya Siddhānta|Bṛhat Saṃhitā/)
    expect(note('core.grahaYuddha.victorRule', 'northernLatitude')).toMatch(/Rajan/)
    expect(note('core.grahaYuddha.victorRule', 'brightness')).toMatch(/Bṛhat Saṃhitā 17\.10/)
  })
  it('the default is the first option and is still northernLatitude (owner ruling pending, §7.4.11 item 7)', () => {
    expect(victor.options?.[0]?.value).toBe(DEFAULT_CALC_SETTINGS.core.grahaYuddha.victorRule)
    expect(DEFAULT_CALC_SETTINGS.core.grahaYuddha.victorRule).toBe('northernLatitude')
  })
})

describe('core.grahaYuddha.venusAlwaysWins meta (astro-core §7.4.11 item 8)', () => {
  it('is DISPUTED: a rule (secondary sites) against "generally, because ever bright" (Burgess, Iyer)', () => {
    const sources = item('core.grahaYuddha.venusAlwaysWins').disputed?.sources ?? []
    expect(sources).toHaveLength(2)
    expect(sources.find((s) => /^A rule/.test(s))).toMatch(/jagannathhora\.com/)
    expect(sources.find((s) => /^Generally/.test(s))).toMatch(/Sūrya Siddhānta 7\.23.*Bṛhat Saṃhitā 17/)
  })
})

describe('every value that raises UNVERIFIED_RULE is marked in the catalogue (astro-core §7.4.6)', () => {
  // Mars and Saturn 0.3° apart, Mars north and brighter; Saturn combust (so excludeCombust acts).
  const bodies = { Ma: { lon: 100, lat: 0.5 }, Me: { lon: 10, lat: 0 }, Ju: { lon: 40, lat: 0 }, Ve: { lon: 70, lat: 0 }, Sa: { lon: 100.3, lat: -0.5 } }
  const combust = { Ma: false, Me: false, Ju: false, Ve: false, Sa: true }
  const magnitudes = { Ma: 0.5, Me: 0, Ju: -2, Ve: -4, Sa: 0.8 }
  const unverifiedFor = (over: Partial<typeof DEFAULT_CALC_SETTINGS.core.grahaYuddha>): boolean => {
    const warnings: ChartWarning[] = []
    grahaYuddha({ bodies, combust, magnitudes }, { ...DEFAULT_CALC_SETTINGS.core.grahaYuddha, ...over }, warnings)
    return warnings.some((w) => w.code === 'UNVERIFIED_RULE')
  }
  it('the default raises none', () => {
    expect(unverifiedFor({})).toBe(false)
  })
  it('each victor rule: UNVERIFIED in its option note exactly when the engine warns', () => {
    for (const o of item('core.grahaYuddha.victorRule').options ?? []) {
      const rule = o.value as typeof DEFAULT_CALC_SETTINGS.core.grahaYuddha.victorRule
      // The catalogue writes “Unverified” in sentence case (U8a brief item 1), so the mark is matched without case.
      expect(/\bunverified\b/i.test(o.note ?? ''), rule).toBe(unverifiedFor({ victorRule: rule }))
    }
  })
  it('each boolean: the item is `unverified` exactly when turning it on makes the engine warn', () => {
    for (const key of ['venusAlwaysWins', 'excludeCombust'] as const) {
      expect(item(`core.grahaYuddha.${key}`).unverified === true, key).toBe(unverifiedFor({ [key]: true }))
    }
  })
})
