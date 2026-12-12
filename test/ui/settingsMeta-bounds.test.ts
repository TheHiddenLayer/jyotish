/**
 * The Settings UI (model/settingsMeta) must never offer a value the engine's settings schema (src/engine/settings.ts)
 * rejects with INVALID_SETTINGS. Hotfix H5 found `dasha.dasha.maxAgeYears` going to 360 in the UI while the engine
 * accepts 1–250; this test checks the whole class: every number item's range (and integer flag) lies inside the schema
 * bound of the same key, and every enum option is a value the schema accepts.
 */
import { describe, expect, it } from 'vitest'
import { CALC_SETTINGS_SCHEMA, DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS, DISPLAY_SETTINGS_SCHEMA } from '@engine/settings'
import { CALC_SETTING_CATALOGUE, DISPLAY_SETTING_CATALOGUE, getPath, type SettingGroup, type SettingMeta } from '../../src/renderer/src/model/settingsMeta'

/** Structural view of the engine schema nodes (the type itself is internal to src/engine/settings.ts). */
type Node =
  | { kind: 'group'; children: Record<string, Node> }
  | { kind: 'number'; min: number; max: number; integer?: boolean }
  | { kind: 'enum'; values: readonly (string | number)[] }
  | { kind: 'enumArray'; values: readonly string[]; minLength: number }
  | { kind: 'boolean' }
  | { kind: 'literal'; value: string | number }

function leafAt(schema: Node, path: string): Node | undefined {
  let n: Node | undefined = schema
  for (const k of path.split('.')) {
    if (n === undefined || n.kind !== 'group') return undefined
    n = n.children[k]
  }
  return n
}

const CALC = CALC_SETTINGS_SCHEMA as Node
const DISPLAY = DISPLAY_SETTINGS_SCHEMA as Node
const catalogues: readonly [string, readonly SettingGroup[], Node, object][] = [
  ['calc', CALC_SETTING_CATALOGUE, CALC, DEFAULT_CALC_SETTINGS],
  ['display', DISPLAY_SETTING_CATALOGUE, DISPLAY, DEFAULT_DISPLAY_SETTINGS],
]
const items = (groups: readonly SettingGroup[]): SettingMeta[] => groups.flatMap((g) => g.items)

describe('settings catalogue vs engine schema (H5)', () => {
  for (const [name, groups, schema, defaults] of catalogues) {
    it(`${name}: every number item's min/max lies inside the schema bounds`, () => {
      const numbers = items(groups).filter((i) => i.kind === 'number')
      if (name === 'calc') expect(numbers.length).toBeGreaterThan(10)
      for (const i of numbers) {
        const leaf = leafAt(schema, i.technical.key)
        expect(leaf?.kind, `${i.technical.key}: schema leaf`).toBe('number')
        if (leaf?.kind !== 'number') continue
        expect(i.min, `${i.technical.key}: UI min`).toBeTypeOf('number')
        expect(i.max, `${i.technical.key}: UI max`).toBeTypeOf('number')
        const min = i.min ?? Number.NaN
        const max = i.max ?? Number.NaN
        expect(min, `${i.technical.key}: UI min ${min} below engine min ${leaf.min}`).toBeGreaterThanOrEqual(leaf.min)
        expect(max, `${i.technical.key}: UI max ${max} above engine max ${leaf.max}`).toBeLessThanOrEqual(leaf.max)
        expect(min, `${i.technical.key}: UI range empty`).toBeLessThanOrEqual(max)
        if (leaf.integer) {
          expect(i.integer, `${i.technical.key}: engine requires an integer`).toBe(true)
          expect(Number.isInteger(i.step), `${i.technical.key}: integer key with a fractional step`).toBe(true)
        }
        // The UI must be able to show the default itself.
        const def = getPath(defaults, i.technical.key)
        expect(typeof def === 'number' && def >= min && def <= max, `${i.technical.key}: default ${String(def)} outside [${min}, ${max}]`).toBe(true)
      }
    })

    it(`${name}: every enum option is a value the schema accepts`, () => {
      for (const i of items(groups).filter((x) => x.kind === 'enum' || x.kind === 'enumArray')) {
        const leaf = leafAt(schema, i.technical.key)
        expect(leaf?.kind === 'enum' || leaf?.kind === 'enumArray', `${i.technical.key}: schema leaf kind ${leaf?.kind}`).toBe(true)
        if (leaf?.kind !== 'enum' && leaf?.kind !== 'enumArray') continue
        const allowed = new Set<string | number>(leaf.values)
        for (const o of i.options ?? []) expect(allowed.has(o.value), `${i.technical.key}: option ${JSON.stringify(o.value)} not in the schema`).toBe(true)
      }
    })
  }

  // `disputed.options` (meta.ts) sorts an item's DISPUTED sources by option for its consumers (U6's Dīptādi disputes):
  // one entry per source, each a non-empty list of real option values of the same item, or null for every option.
  it('every disputed.options list has one entry per source, naming only real option values', () => {
    const all = [...items(CALC_SETTING_CATALOGUE), ...items(DISPLAY_SETTING_CATALOGUE)]
    const withOptions = all.filter((i) => i.disputed?.options !== undefined)
    expect(withOptions.map((i) => i.technical.key)).toContain('jaimini.avastha.deeptadiScheme')
    for (const i of withOptions) {
      const sources = i.disputed?.sources ?? []
      const per = i.disputed?.options ?? []
      expect(per.length, `${i.technical.key}: one options entry per source`).toBe(sources.length)
      const values = new Set((i.options ?? []).map((o) => o.value))
      expect(values.size, `${i.technical.key}: disputed.options on an item without options`).toBeGreaterThan(0)
      per.forEach((vs, n) => {
        if (vs === null) return
        expect(vs.length, `${i.technical.key} source ${n + 1}: an empty list (null means every option)`).toBeGreaterThan(0)
        expect(new Set(vs).size, `${i.technical.key} source ${n + 1}: a value twice`).toBe(vs.length)
        for (const v of vs) expect(values.has(v), `${i.technical.key} source ${n + 1}: ${JSON.stringify(v)} is not an option`).toBe(true)
      })
    }
  })

  it('the Dīptādi disputes name their scheme: Khala and Kopa BPHS, the natures both, Śakta and relations Phaladīpikā', () => {
    const i = items(CALC_SETTING_CATALOGUE).find((x) => x.technical.key === 'jaimini.avastha.deeptadiScheme')
    const sources = i?.disputed?.sources ?? []
    const per = i?.disputed?.options ?? []
    const byTopic = (re: RegExp): (readonly (string | number)[] | null)[] => sources.flatMap((s, n) => (re.test(s) ? [per[n] ?? null] : []))
    expect(byTopic(/^BPHS (Khala|Kopa) /)).toEqual(Array.from({ length: 5 }, () => ['bphs45']))
    expect(byTopic(/^(Mercury’s|The Moon’s) nature /)).toEqual(Array.from({ length: 4 }, () => ['bphs45', 'phaladeepika3']))
    expect(byTopic(/^Phaladīpikā (Śakta|relations) /)).toEqual(Array.from({ length: 4 }, () => ['phaladeepika3']))
    expect(per).toHaveLength(13)
  })

  it('the H5 key itself: dasha.dasha.maxAgeYears is offered as integers 1..250', () => {
    const i = items(CALC_SETTING_CATALOGUE).find((x) => x.technical.key === 'dasha.dasha.maxAgeYears')
    expect(i).toMatchObject({ kind: 'number', min: 1, max: 250, integer: true })
    expect(leafAt(CALC, 'dasha.dasha.maxAgeYears')).toEqual({ kind: 'number', min: 1, max: 250, integer: true })
  })
})
