/** Settings catalogue covers every CalcSettings key; DISPUTED items flagged; path helpers. */
import { describe, expect, it } from 'vitest'
import { DEFAULT_DISPLAY_SETTINGS } from '../../src/shared/constants'
import { MOCK_DEFAULT_CALC_SETTINGS } from '../../src/renderer/src/mock/defaults'
import { CALC_SETTING_GROUPS, DISPLAY_SETTING_GROUPS, allCalcSettingPaths, getPath, leafPaths, patchFromPath, setPath } from '../../src/renderer/src/model/settingsMeta'

describe('settings catalogue', () => {
  it('lists every CalcSettings leaf except schemaVersion', () => {
    const leaves = leafPaths(MOCK_DEFAULT_CALC_SETTINGS).filter((p) => p !== 'schemaVersion')
    const listed = new Set(allCalcSettingPaths())
    expect(leaves.filter((p) => !listed.has(p))).toEqual([])
  })
  it('lists no path that does not exist', () => {
    for (const p of allCalcSettingPaths()) expect(getPath(MOCK_DEFAULT_CALC_SETTINGS, p), p).not.toBeUndefined()
  })
  it('every item cites a spec section', () => {
    for (const g of CALC_SETTING_GROUPS) for (const i of g.items) expect(i.cite.length, i.path).toBeGreaterThan(0)
  })
  it('enum defaults: the first option is the default value', () => {
    for (const g of CALC_SETTING_GROUPS)
      for (const i of g.items) if (i.kind === 'enum' && i.options && !i.readOnly) expect(i.options[0]?.value, i.path).toBe(getPath(MOCK_DEFAULT_CALC_SETTINGS, i.path))
  })
  it('some items are flagged DISPUTED', () => {
    expect(CALC_SETTING_GROUPS.flatMap((g) => g.items).some((i) => i.disputed)).toBe(true)
  })
  it('display catalogue paths exist in DisplaySettings', () => {
    for (const g of DISPLAY_SETTING_GROUPS) for (const i of g.items) expect(getPath(DEFAULT_DISPLAY_SETTINGS, i.path), i.path).not.toBeUndefined()
  })
  it('path helpers', () => {
    expect(patchFromPath('a.b.c', 1)).toEqual({ a: { b: { c: 1 } } })
    const o = { a: { b: 1, c: 2 } }
    const n = setPath(o, 'a.b', 5)
    expect(n).toEqual({ a: { b: 5, c: 2 } })
    expect(o.a.b).toBe(1)
  })
})
