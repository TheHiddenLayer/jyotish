/**
 * Settings catalogue for the Settings view: every CalcSettings key (src/shared/settings) with a label, a description,
 * the spec section that defines it, and DISPUTED / UNVERIFIED flags exactly as the specs flag them; the first option
 * of each enum is the spec DEFAULT. Items live in the unit files (settingsMeta/<unit>.ts, owned like
 * src/shared/settings/<unit>.ts); this index groups them. Frozen hub in Wave 1.
 *
 * Calculation items are grouped by their top-level key and ordered as the settings schema orders its keys, whichever
 * unit declares them. Items marked `inactive` (declared, not yet in effect) are in the catalogue but not in the groups
 * the Settings view shows.
 */
import { CALC_SETTINGS_SCHEMA, schemaLeafPaths } from '@shared/settings'
import * as avastha from './avastha'
import * as dasha from './dasha'
import * as display from './display'
import * as jaimini from './jaimini'
import * as matching from './matching'
import type { SettingGroup, SettingMeta } from './meta'
import * as panchanga from './panchanga'
import * as points from './points'
import * as sensitivity from './sensitivity'
import * as sky from './sky'
import * as strength from './strength'
import * as time from './time'
import * as transits from './transits'
import * as vargas from './vargas'
import * as yogas from './yogas'
import * as yuddha from './yuddha'

export type { SettingGroup, SettingKind, SettingMeta, SettingOption } from './meta'
export { VARGA_OPTIONS } from './meta'

/** Calculation groups: each holds the items whose key starts with `root`. */
const CALC_GROUP_DEFS: readonly (Omit<SettingGroup, 'items'> & { root: string })[] = [
  { id: 'core', title: 'Positions, time and houses', spec: 'astro-core.md', root: 'core' },
  { id: 'vargas', title: 'Divisional charts (vargas)', spec: 'vargas.md', root: 'vargas' },
  { id: 'jaimini', title: 'Dignity, aspects, Jaimini', spec: 'jaimini-misc.md', root: 'jaimini' },
  { id: 'dasha', title: 'Daśā systems', spec: 'dashas.md', root: 'dasha' },
  { id: 'panchanga', title: 'Pañcāṅga', spec: 'panchanga.md', root: 'panchanga' },
  { id: 'strength', title: 'Aṣṭakavarga and Ṣaḍbala', spec: 'strength.md', root: 'strength' },
  { id: 'points', title: 'Special points and argalā', spec: 'points.md', root: 'points' },
  { id: 'yogas', title: 'Yogas and functional natures', spec: 'yogas.md', root: 'yogas' },
  { id: 'matching', title: 'Matching (kuja doṣa, aṣṭakūṭa)', spec: 'compatibility.md', root: 'matching' },
  // A heading is sentence case, and the Sanskrit term glossed in its parentheses is lower case as in running text
  // ("vargas", "kuja doṣa", "gocara"; QA coh-q1: "Transit (Gocara)" alone capitalised its gloss). A column heading
  // that is the term alone (the Transit view's "Gocara") starts with a capital as every heading does.
  { id: 'transits', title: 'Transit (gocara)', spec: 'transits.md', root: 'transits' },
]

const CALC_ITEMS: readonly SettingMeta[] = [
  ...sky.ITEMS,
  ...time.ITEMS,
  ...yuddha.ITEMS,
  ...sensitivity.ITEMS,
  ...vargas.ITEMS,
  ...jaimini.ITEMS,
  ...avastha.ITEMS,
  ...dasha.ITEMS,
  ...panchanga.ITEMS,
  ...strength.ITEMS,
  ...points.ITEMS,
  ...yogas.ITEMS,
  ...matching.ITEMS,
  ...transits.ITEMS,
]

/** Schema position of every calculation leaf key (items whose key is not a leaf sort last; a test rejects them). */
const LEAF_ORDER = new Map(schemaLeafPaths(CALC_SETTINGS_SCHEMA).map((p, i) => [p, i]))
const order = (m: SettingMeta): number => LEAF_ORDER.get(m.technical.key) ?? Number.MAX_SAFE_INTEGER

/** Every calculation item, active or not, grouped and ordered (the full catalogue). */
export const CALC_SETTING_CATALOGUE: readonly SettingGroup[] = CALC_GROUP_DEFS.map(({ root, ...g }) => ({
  ...g,
  items: CALC_ITEMS.filter((m) => m.technical.key.split('.')[0] === root).sort((a, b) => order(a) - order(b)),
}))

/** Every display item, active or not (display §3). */
export const DISPLAY_SETTING_CATALOGUE: readonly SettingGroup[] = display.GROUPS

const activeOnly = (groups: readonly SettingGroup[]): SettingGroup[] => groups.map((g) => ({ ...g, items: g.items.filter((m) => m.inactive === undefined) })).filter((g) => g.items.length > 0)

/** What the Settings view shows: the calculation items in effect, by group. */
export const CALC_SETTING_GROUPS: readonly SettingGroup[] = activeOnly(CALC_SETTING_CATALOGUE)

/** display §3: the display items in effect, by group (paths relative to DisplaySettings). */
export const DISPLAY_SETTING_GROUPS: readonly SettingGroup[] = activeOnly(DISPLAY_SETTING_CATALOGUE)

/** Read a dotted path. */
export function getPath(obj: unknown, path: string): unknown {
  let cur: unknown = obj
  for (const k of path.split('.')) {
    if (cur === null || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[k]
  }
  return cur
}

/** Build a nested patch `{a: {b: value}}` from a dotted path. */
export function patchFromPath(path: string, value: unknown): Record<string, unknown> {
  const keys = path.split('.')
  const out: Record<string, unknown> = {}
  let cur = out
  keys.forEach((k, i) => {
    if (i === keys.length - 1) cur[k] = value
    else {
      const next: Record<string, unknown> = {}
      cur[k] = next
      cur = next
    }
  })
  return out
}

/** Immutable set of a dotted path. */
export function setPath<T>(obj: T, path: string, value: unknown): T {
  const keys = path.split('.')
  const rec = (o: unknown, i: number): unknown => {
    const k = keys[i] as string
    const base = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>
    return { ...base, [k]: i === keys.length - 1 ? value : rec(base[k], i + 1) }
  }
  return rec(obj, 0) as T
}

/** Every leaf path of a plain object (arrays and null are leaves). */
export function leafPaths(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) return [prefix]
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => leafPaths(v, prefix ? `${prefix}.${k}` : k))
}

/** Keys of every calculation item in the catalogue (active or not). */
export function allCalcSettingPaths(): string[] {
  return CALC_SETTING_CATALOGUE.flatMap((g) => g.items.map((i) => i.technical.key))
}
