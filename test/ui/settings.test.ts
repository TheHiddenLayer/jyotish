/**
 * Settings catalogue covers every CalcSettings key; DISPUTED items flagged with their sources; path helpers. The
 * Settings view's model (redesign U8 §2): sections and tab names, Find a setting, the words every shown item carries,
 * the Generate-up-to-age bound and `toHomePlace`. U8a fix round 2: Find a setting reads the ASCII spellings readers
 * type for IAST ("ayanamsha", "panchanga", "vimshottari", "navamsha", "shadbala", "dasha"), the sub-group keywords
 * (Ṣaḍbala) and abbreviations (KP); "Reset every … setting" counts what it changes and keeps the home place.
 */
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CALC_SETTINGS_SCHEMA, DEFAULT_CALC_SETTINGS, schemaLeafPaths } from '@shared/settings'
import { DEFAULT_DISPLAY_SETTINGS, JD_UT_MAX, JD_UT_MIN } from '../../src/shared/constants'
import { toHomePlace } from '@shared/settings/display'
import { EXTRA_VARGA_KEYS, SHODASHAVARGA_KEYS, type CalcSettings, type ChartInput, type DeepPartial, type Place, type VargaKey } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { validateDisplaySettings } from '@engine/settings'
import { vargaMethod } from '@engine/vargas'
import { GANA_TABLES, GANAS } from '@engine/matching'
import { MOCK_DEFAULT_CALC_SETTINGS } from '../../src/renderer/src/mock/defaults'
import {
  CALC_SETTING_CATALOGUE,
  CALC_SETTING_GROUPS,
  DISPLAY_SETTING_CATALOGUE,
  DISPLAY_SETTING_GROUPS,
  allCalcSettingPaths,
  getPath,
  leafPaths,
  patchFromPath,
  setPath,
  type SettingGroup,
  type SettingMeta,
} from '../../src/renderer/src/model/settingsMeta'
import * as avastha from '../../src/renderer/src/model/settingsMeta/avastha'
import * as dasha from '../../src/renderer/src/model/settingsMeta/dasha'
import * as display from '../../src/renderer/src/model/settingsMeta/display'
import { GRAHA_ORDER_TITLE } from '../../src/renderer/src/model/labels'
import * as jaimini from '../../src/renderer/src/model/settingsMeta/jaimini'
import * as matching from '../../src/renderer/src/model/settingsMeta/matching'
import { SPEC_PENDING } from '../../src/renderer/src/model/settingsMeta/meta'
import * as panchanga from '../../src/renderer/src/model/settingsMeta/panchanga'
import * as points from '../../src/renderer/src/model/settingsMeta/points'
import * as sensitivity from '../../src/renderer/src/model/settingsMeta/sensitivity'
import * as sky from '../../src/renderer/src/model/settingsMeta/sky'
import * as strength from '../../src/renderer/src/model/settingsMeta/strength'
import * as time from '../../src/renderer/src/model/settingsMeta/time'
import * as transits from '../../src/renderer/src/model/settingsMeta/transits'
import * as vargas from '../../src/renderer/src/model/settingsMeta/vargas'
import * as yogas from '../../src/renderer/src/model/settingsMeta/yogas'
import * as yuddha from '../../src/renderer/src/model/settingsMeta/yuddha'
import {
  changedSettings,
  defaultOf,
  fieldText,
  fold,
  highlightRuns,
  isModified,
  loose,
  hitCount,
  markedRuns,
  numText,
  optionMatches,
  optionText,
  queryWords,
  rangeError,
  rangeErrorClauses,
  rangeRuns,
  rangeText,
  searchSettings,
  searchTexts,
  SETTINGS_SECTIONS,
  sectionById,
  sourcesText,
  stepDecimals,
} from '../../src/renderer/src/model/settingsSearch'
import { methodInfo, methodName, vargaTitle } from '../../src/renderer/src/model/vargaNames'
import { SPECIAL_LAGNA_NAMES } from '../../src/renderer/src/model/names'
import { CANDRA_NAME } from '../../src/renderer/src/model/labels'
import { parseDateText } from '../../src/renderer/src/model/parseInput'
import { curly } from '../../src/renderer/src/shell/defaultsText'

/** The project's spec files by name (`astro-core`, `jaimini-misc`, …): a reference to one is never shown. */
const SPEC_NAMES = readdirSync(resolve('docs/spec'))
  .filter((f) => f.endsWith('.md'))
  .map((f) => f.slice(0, -3))

const items = (groups: readonly SettingGroup[]): SettingMeta[] => groups.flatMap((g) => g.items)

/** Each settingsMeta unit file with its Wave-1 owner (plan-final §8: the unit's package; display → U8a). */
const UNIT_FILES: readonly (readonly [string, string, readonly SettingMeta[]])[] = [
  ['sky', 'E5', sky.ITEMS],
  ['time', 'E4b', time.ITEMS],
  ['yuddha', 'E7a', yuddha.ITEMS],
  ['sensitivity', 'E12', sensitivity.ITEMS],
  ['vargas', 'E7a', vargas.ITEMS],
  ['jaimini', 'E8', jaimini.ITEMS],
  ['avastha', 'E7c', avastha.ITEMS],
  ['dasha', 'E14', dasha.ITEMS],
  ['panchanga', 'E6a', panchanga.ITEMS],
  ['strength', 'E7b', strength.ITEMS],
  ['points', 'E9', points.ITEMS],
  ['yogas', 'E10b', yogas.ITEMS],
  ['matching', 'E11', matching.ITEMS],
  ['transits', 'E13a', transits.ITEMS],
  ['display', 'U8a', items(display.GROUPS)],
]
/** Packages that land before Wave 1 (an item waiting for one of them is cleared by the file's Wave-1 owner). */
const WAVE0 = ['H', 'C1', 'C2', 'U1a', 'U1b']
/** Process-document references: never in text the Settings view shows. */
const PROCESS_REF = /\bplan\b|\bSCOPE\b|\bP[FR]\b/

describe('settings catalogue', () => {
  it('the mock defaults are the shared defaults (no hand copy)', () => {
    expect(MOCK_DEFAULT_CALC_SETTINGS).toBe(DEFAULT_CALC_SETTINGS)
  })
  it('lists every CalcSettings leaf except schemaVersion', () => {
    const leaves = leafPaths(MOCK_DEFAULT_CALC_SETTINGS).filter((p) => p !== 'schemaVersion')
    const listed = new Set(allCalcSettingPaths())
    expect(leaves.filter((p) => !listed.has(p))).toEqual([])
  })
  it('lists no path that does not exist, and each key once', () => {
    for (const p of allCalcSettingPaths()) expect(getPath(MOCK_DEFAULT_CALC_SETTINGS, p), p).not.toBeUndefined()
    const all = allCalcSettingPaths()
    expect(all.length).toBe(new Set(all).size)
  })
  it('every key is a schema leaf, and items follow the schema order within each group', () => {
    const leafOrder = schemaLeafPaths(CALC_SETTINGS_SCHEMA)
    for (const g of CALC_SETTING_CATALOGUE) {
      const idx = g.items.map((i) => leafOrder.indexOf(i.technical.key))
      for (const [n, i] of idx.entries()) expect(i, g.items[n]?.technical.key).toBeGreaterThanOrEqual(0)
      expect(idx, g.id).toEqual([...idx].sort((a, b) => a - b))
      for (const i of g.items) expect(i.technical.key.split('.')[0], i.technical.key).toBe(g.id)
    }
  })
  it('every item cites a spec section', () => {
    for (const i of items(CALC_SETTING_CATALOGUE)) expect(i.cite.length, i.technical.key).toBeGreaterThan(0)
  })
  it('enum defaults: the first option is the default value', () => {
    for (const i of items(CALC_SETTING_CATALOGUE)) {
      if (i.kind === 'enum' && i.options && !i.readOnly) expect(i.options[0]?.value, i.technical.key).toBe(getPath(MOCK_DEFAULT_CALC_SETTINGS, i.technical.key))
    }
  })
  it('DISPUTED items name at least two positions with their sources', () => {
    const disputed = items(CALC_SETTING_CATALOGUE).filter((i) => i.disputed)
    expect(disputed.map((i) => i.technical.key)).toEqual(
      expect.arrayContaining([
        'jaimini.varnada.finalCountBy',
        'strength.drishti.specialModel',
        'strength.shadbala.abdaMasa.aharganaCount',
        'strength.shadbala.paksha.moonMode',
        'vargas.vimshopaka.saptavargaWeights',
      ]),
    )
    for (const i of disputed) {
      expect(i.disputed?.sources.length, i.technical.key).toBeGreaterThanOrEqual(2)
      for (const s of i.disputed?.sources ?? []) expect(s.trim().length, i.technical.key).toBeGreaterThan(0)
    }
  })
  it('DISPUTED sources that name their options come in the options’ order, default first (one rule for every list)', () => {
    // Wave 2A close (QA): the Daśā year length's lines were in option order but the Cara daśā year length's, in the same
    // section, put the default “Same as the daśā year” last. `disputed.options` ties each line to its options, so the
    // order is checked from data, never by parsing the prose; both year lists carry it.
    const withOptions = items(CALC_SETTING_CATALOGUE).filter((i) => i.disputed?.options !== undefined)
    expect(withOptions.map((i) => i.technical.key)).toEqual(expect.arrayContaining(['dasha.dasha.yearLength', 'dasha.chara.yearLength']))
    for (const i of withOptions) {
      const order = (i.options ?? []).map((o) => o.value)
      const at = (i.disputed?.options ?? []).flatMap((vs) => (vs === null ? [] : [Math.min(...vs.map((v) => order.indexOf(v)))]))
      expect(at, `${i.technical.key}: sources by option index`).toEqual([...at].sort((a, b) => a - b))
    }
    const chara = items(CALC_SETTING_CATALOGUE).find((i) => i.technical.key === 'dasha.chara.yearLength')
    expect(chara?.disputed?.options).toEqual([['inherit'], ['tropical'], ['calendarYear']])
    expect(chara?.disputed?.sources[0]).toMatch(/^Same as the daśā year /)
    expect(chara?.options?.[0]?.value).toBe('inherit')
  })
  it('the unit files hold the whole catalogue', () => {
    const fromFiles = UNIT_FILES.flatMap(([, , list]) => list.map((i) => i.technical.key)).sort()
    expect(fromFiles).toEqual([...items(CALC_SETTING_CATALOGUE), ...items(DISPLAY_SETTING_CATALOGUE)].map((i) => i.technical.key).sort())
  })
  it('inactive items are hidden and name who activates them, who clears the flag, and where the decision is recorded', () => {
    for (const [unit, owner, list] of UNIT_FILES) {
      for (const i of list) {
        if (i.inactive === undefined) continue
        const where = `${unit}: ${i.technical.key}`
        const { until, clearedBy, ref } = i.inactive
        expect(until, where).toMatch(/^[A-Z][0-9A-Za-z]*$/)
        expect(ref.trim().length, where).toBeGreaterThan(0)
        // The flag is removed by a package that owns this file once `until` has landed.
        expect(clearedBy, where).toBe(until === owner || WAVE0.includes(until) ? owner : 'S8')
        expect(i.cite, `${where}: an inactive item cites the spec placeholder until it is activated`).toContain(SPEC_PENDING)
      }
    }
    for (const i of [...items(CALC_SETTING_GROUPS), ...items(DISPLAY_SETTING_GROUPS)]) expect(i.inactive, i.technical.key).toBeUndefined()
    for (const g of [...CALC_SETTING_GROUPS, ...DISPLAY_SETTING_GROUPS]) expect(g.items.length, g.id).toBeGreaterThan(0)
  })
  it('an item the Settings view shows cites a spec section, never the placeholder or a process document', () => {
    for (const i of [...items(CALC_SETTING_GROUPS), ...items(DISPLAY_SETTING_GROUPS)]) {
      expect(i.cite, i.technical.key).not.toContain(SPEC_PENDING)
      for (const text of [i.label, i.help, i.cite, ...(i.disputed?.sources ?? []), ...(i.options ?? []).flatMap((o) => [o.label, o.note ?? ''])]) {
        expect(text, i.technical.key).not.toMatch(PROCESS_REF)
      }
    }
  })
  it('keys declared ahead of their consumer (C1) are shown exactly when their package has activated them', () => {
    const declaredByC1 = [
      'core.ayanamsa.userAyanT0Kind',
      'core.time.historicalZoneWarning',
      'core.time.ishtakalaGhatiUnit',
      'core.time.unknownAnchor',
      'core.birthTimeUncertaintySec',
      'jaimini.avastha.deeptadiScheme',
      'dasha.chara.yearLength',
      'panchanga.calendarAyanamsa',
      'points.avayogi',
      'points.argala.ketuReversal',
      'points.argala.tieBreak',
      'yogas.catalog',
      'yogas.gajakesari',
      'yogas.kemadruma',
      'yogas.functional.basis',
      'matching.kuja.houseSet',
      'matching.kuja.houseBasis',
      'matching.kuja.references',
      'transits.sadeSati.basis',
      'transits.kantaka.reference',
      'transits.vedha.nodes',
    ]
    const declaredDisplay = ['format.dateOrder', 'ui.density', 'ui.overviewSlot2', 'ui.singleKeyShortcuts', 'chartAids.lagnaLordUnderline', 'chartAids.moonRing', 'chartAids.caption']
    for (const [keys, catalogue, groups] of [
      [declaredByC1, CALC_SETTING_CATALOGUE, CALC_SETTING_GROUPS],
      [declaredDisplay, DISPLAY_SETTING_CATALOGUE, DISPLAY_SETTING_GROUPS],
    ] as const) {
      const meta = new Map(items(catalogue).map((i) => [i.technical.key, i]))
      const shown = new Set(items(groups).map((i) => i.technical.key))
      for (const k of keys) {
        expect(meta.has(k), k).toBe(true)
        expect(shown.has(k), k).toBe(meta.get(k)?.inactive === undefined)
      }
    }
  })
  it('display catalogue paths exist in DisplaySettings', () => {
    for (const i of items(DISPLAY_SETTING_CATALOGUE)) expect(getPath(DEFAULT_DISPLAY_SETTINGS, i.technical.key), i.technical.key).not.toBeUndefined()
  })
  it('path helpers', () => {
    expect(patchFromPath('a.b.c', 1)).toEqual({ a: { b: { c: 1 } } })
    const o = { a: { b: 1, c: 2 } }
    const n = setPath(o, 'a.b', 5)
    expect(n).toEqual({ a: { b: 5, c: 2 } })
    expect(o.a.b).toBe(1)
    expect(leafPaths({ a: { b: null, c: [1] } })).toEqual(['a.b', 'a.c'])
  })
})

// ---- the Settings view's model (redesign U8 §2): sections, Find a setting, item words, bounds, toHomePlace

const count = (q: string): number => searchSettings(q).reduce((n, h) => n + h.items.length, 0)
const keysOf = (ms: readonly SettingMeta[]): string[] => ms.map((m) => m.technical.key)
const DISPLAY_ITEMS = items(DISPLAY_SETTING_CATALOGUE)
const CALC_ITEMS = items(CALC_SETTING_CATALOGUE)
/** A settings key path, dotted (`labels.chartDegrees`), or an engine-style identifier in camelCase. */
const KEY_PATH = /\b[a-z][A-Za-z0-9]*\.[a-z][A-Za-z0-9.]*\b/
const CAMEL = /\b[a-z][a-z0-9]*[A-Z][A-Za-z0-9]*\b/

describe('Settings sections (views/Settings)', () => {
  it('one tab name holds "Calculation", one is "Display": the e2e steps find them by name', () => {
    expect(SETTINGS_SECTIONS.filter((s) => s.tab.includes('Calculation')).map((s) => s.id)).toEqual(['calc:core'])
    expect(SETTINGS_SECTIONS.filter((s) => s.tab === 'Display').map((s) => s.id)).toEqual(['app:display'])
    expect(sectionById('app:home')?.tab).toBe('Home place')
  })

  it('look-and-feel sections come before the calculation sections; ids and tab names are unique', () => {
    const kinds = SETTINGS_SECTIONS.map((s) => s.kind)
    expect(kinds.lastIndexOf('app')).toBeLessThan(kinds.indexOf('calc'))
    expect(new Set(SETTINGS_SECTIONS.map((s) => s.id)).size).toBe(SETTINGS_SECTIONS.length)
    expect(new Set(SETTINGS_SECTIONS.map((s) => s.tab)).size).toBe(SETTINGS_SECTIONS.length)
  })

  it('every shown display item and every shown calculation item is in exactly one section', () => {
    const shown = [...DISPLAY_ITEMS, ...CALC_ITEMS].filter((m) => !m.inactive)
    const inSections = SETTINGS_SECTIONS.flatMap((s) => s.items)
    expect(inSections.every((m) => !m.inactive)).toBe(true)
    expect(keysOf(inSections).sort()).toEqual(keysOf(shown).sort())
  })

  it('every display item has a label and help, in words: no key path, no camelCase id, no section sign', () => {
    for (const m of DISPLAY_ITEMS) {
      const k = m.technical.key
      expect(m.label.trim(), k).not.toBe('')
      expect(m.help.trim(), k).not.toBe('')
      for (const text of [m.label, m.help, ...(m.options ?? []).map((o) => optionText(m, o))]) {
        expect(text, `${k}: ${text}`).not.toMatch(KEY_PATH)
        expect(text, `${k}: ${text}`).not.toMatch(CAMEL)
        expect(text, `${k}: ${text}`).not.toContain('§')
      }
    }
  })

  it('every calculation item has a label', () => {
    for (const m of CALC_ITEMS) expect(m.label.trim(), m.technical.key).not.toBe('')
  })

  it('every shown calculation item says in a sentence what it changes (QA f2: sixteen rows had a label and a control only)', () => {
    // Updated (U8a f3): strength §B11.1 now gives `required` a help line (it was held to '' until that spec change)
    const shown = items(CALC_SETTING_GROUPS)
    expect(shown.length).toBeGreaterThan(100)
    for (const m of shown) expect(m.help, m.technical.key).toMatch(/^[A-Z“(0-9].*[.)]$/s)
  })

  // Port-C wave 4 review 1: since SCOPE C80 and C100 every chart of an unknown birth time lists its own grahas in graha
  // order whatever this setting says; its help promised the degree order with no exception, so `By degree` seemed to do
  // nothing there. It now names the exception in the words the chart's titles use (labels `GRAHA_ORDER_TITLE`).
  it('Order inside a house names the unknown-time exception in the chart titles’ words (SCOPE C80, C100)', () => {
    const m = DISPLAY_ITEMS.find((x) => x.technical.key === 'labels.order')
    expect(m?.help).toBe(
      'The Lagna first, then the grahas by their degree in the sign, or in the fixed order Sun to Ketu. An unknown-time chart always lists its own grahas Sun to Ketu: the birth day can reverse their degree order (graha order: birth time unknown).',
    )
    expect(m?.help).toContain(`(${GRAHA_ORDER_TITLE})`)
  })

  it('single-key shortcuts are a shown setting', () => {
    const m = DISPLAY_ITEMS.find((x) => x.technical.key === 'ui.singleKeyShortcuts')
    expect(m?.inactive).toBeFalsy()
    expect(m?.label).toMatch(/shortcut/i)
  })

  it('Generate up to age: 1 to 250 years', () => {
    const m = CALC_ITEMS.find((x) => x.technical.key === 'dasha.dasha.maxAgeYears')
    expect([m?.min, m?.max]).toEqual([1, 250])
    expect(m && rangeText(m)).toBe('Whole number from 1 to 250')
  })

  it('a number field states its range in words, with a true minus sign', () => {
    expect(rangeText({ min: -360, max: 360 })).toBe('Number from \u2212360 to 360')
    expect(rangeText({ min: 0, max: 1, integer: true })).toBe('Whole number from 0 to 1')
    expect(rangeText({ min: 1 })).toBeNull()
    expect(numText(-0.5)).toBe('\u22120.5')
    expect(numText(42)).toBe('42')
    // every shown number setting with both bounds reads them; none shows a hyphen-minus
    for (const m of [...DISPLAY_ITEMS, ...CALC_ITEMS].filter((x) => x.kind === 'number' && !x.inactive)) {
      const r = rangeText(m)
      if (m.min !== undefined && m.max !== undefined)
        // Updated (QA coh-q1): a Julian day range's dates are ISO (DESIGN \u00a72.2), not words ("1 February 1800")
        expect(r, m.technical.key).toMatch(/^(?:(?:Whole number|Number) from \u2212?[\d.]+ to \u2212?[\d.]+|Julian day from [\d.]+ to [\d.]+ \(\d{4}-\d{2}-\d{2} to \d{4}-\d{2}-\d{2}\))$/)
      // a minus sign is U+2212: no hyphen-minus outside an ISO date's figures (updated with the ISO dates, whose hyphens
      // stand between digits)
      if (r) expect(r, m.technical.key).not.toMatch(/(?<!\d)-|-(?!\d)/)
      // the bounds are no finer than the step
      const dec = stepDecimals(m)
      for (const b of r?.split(' (')[0]?.match(/[\d.]+(?= to |$)/g) ?? []) expect((b.split('.')[1] ?? '').length, `${m.technical.key} ${b}`).toBeLessThanOrEqual(dec)
    }
    // a Julian day range names the dates of the bounds it shows; bounds round inward, at the step's decimals.
    // Updated (QA coh-q1): it named the birth-date bounds (1800-02-01, 2399-11-30), another range. Expected dates are
    // independent of the app: JD 2378496.5 is 1800-01-01 0h and JD 2597641.5 is 2400-01-01 0h (proleptic Gregorian,
    // Meeus ch. 7; Python `date.toordinal() + 1721424.5`), so 2378496.6 is 1800-01-01 02:24 and 2597641.4 is
    // 2399-12-31 21:36.
    expect(rangeText({ min: JD_UT_MIN, max: JD_UT_MAX, step: 0.5 })).toBe('Julian day from 2378496.6 to 2597641.4 (1800-01-01 to 2399-12-31)')
    expect(rangeText({ min: 0.004, max: 0.996, step: 0.01 })).toBe('Number from 0.01 to 0.99')
    expect(rangeError({ min: 1, max: 250, integer: true, step: 1 }, 120)).toBe('Enter a whole number from 1 to 250; the setting stays 120.')
    expect(rangeError({ min: -360, max: 360, step: 0.000001 }, -23.25022119942527)).toBe('Enter a number from \u2212360 to 360; the setting stays \u221223.250221.')
  })

  it('a refused entry is told in two clauses, which the line breaks between and never inside (QA: “… the setting / stays 120.”)', () => {
    const m = { min: 1, max: 250, integer: true, step: 1 }
    expect(rangeErrorClauses(m, 120)).toEqual(['Enter a whole number from 1 to 250;', 'the setting stays 120.'])
    // the sentence is the clauses with one space: what a screen reader and the e2e read
    expect(rangeError(m, 120)).toBe(rangeErrorClauses(m, 120).join(' '))
  })

  it('varga method options are named as the Vargas view names them (model/vargaNames), never two names for one method', () => {
    const byKey = new Map(SETTINGS_SECTIONS.flatMap((s) => s.items).map((m) => [m.technical.key, m]))
    const names = (key: string): string[] => (byKey.get(key)?.options ?? []).map((o) => optionText(byKey.get(key)!, o))
    expect(names('vargas.d2.method')).toEqual(['Parāśara', 'Parivṛtti', 'Narasimha Rao even-reverse', 'Kāśīnātha', 'Suprajarama'])
    expect(names('vargas.d3.method')).toEqual(['Parāśara', 'Jagannātha', 'Parivṛtti', 'Somanātha'])
    expect(names('vargas.d108.method')).toEqual(['D12 of D9', 'D9 of D12', 'Parivṛtti'])
    expect(names('vargas.d144.method')).toEqual(['D12 of D12', 'Parivṛtti'])
    for (const key of ['vargas.d2.method', 'vargas.d3.method', 'vargas.d108.method', 'vargas.d144.method']) {
      const m = byKey.get(key)!
      for (const o of m.options ?? []) expect(optionText(m, o), `${key} ${String(o.value)}`).toBe(methodName(String(o.value)))
    }
  })

  it('a varga method option’s note is its rule as the Vargas view words it (model/vargaNames), the spec’s flag first', () => {
    // QA f2: “Narasimha Rao even-reverse” and “Suprajarama” said nothing of what they do
    const byKey = new Map(CALC_ITEMS.map((m) => [m.technical.key, m]))
    const FLAG: Readonly<Record<string, string>> = { 'D2:kashinatha': 'Unverified: Jupiter’s day sign (Pisces). ', 'D3:somanatha': 'Unverified, experimental. ' }
    for (const v of ['D2', 'D3', 'D108', 'D144'] as const) {
      const m = byKey.get(`vargas.${v.toLowerCase()}.method`)
      expect(m?.options?.length, v).toBeGreaterThan(1)
      for (const o of m?.options ?? []) {
        const info = methodInfo(v, String(o.value))
        expect(o.label).toBe(info.name)
        expect(o.note, `${v} ${String(o.value)}`).toBe(`${FLAG[`${v}:${String(o.value)}`] ?? ''}${info.rule}${o.value === 'suprajarama' ? ' Its one source is a table in a blog post (August 2005).' : ''}`)
      }
    }
  })

  it('a number field shows its value no finer than its step, truncated, never rounded up', () => {
    expect(stepDecimals({ step: 0.000001 })).toBe(6)
    expect(stepDecimals({ step: 0.25 })).toBe(2)
    expect(stepDecimals({ step: 0.5 })).toBe(1)
    expect(stepDecimals({ step: 1 })).toBe(0)
    expect(stepDecimals({ step: 0.5, integer: true })).toBe(0)
    expect(fieldText({ step: 0.000001 }, 23.25022119942527)).toBe('23.250221')
    expect(fieldText({ step: 0.000001 }, 365.256363004)).toBe('365.256363')
    expect(fieldText({ step: 0.000001 }, -23.2502219)).toBe('-23.250221')
    expect(fieldText({ step: 0.25 }, 1013.25)).toBe('1013.25')
    expect(fieldText({ step: 0.5 }, 12)).toBe('12')
    expect(fieldText({ step: 0.5 }, 2435553.5)).toBe('2435553.5')
    expect(fieldText({ step: 0.01 }, 0.05)).toBe('0.05')
    expect(fieldText({ step: 0.1 }, 0.3 - 0.2)).toBe('0.1') // 0.09999…: one ulp under a step keeps its digit
    expect(fieldText({ step: 1, integer: true }, 120)).toBe('120')
    // every shown number setting's default reads back as itself to the step's precision
    const shown = [...DISPLAY_ITEMS.map((m) => ['display', m] as const), ...CALC_ITEMS.map((m) => ['calc', m] as const)]
    for (const [scope, m] of shown.filter(([, x]) => x.kind === 'number' && !x.inactive)) {
      const t = fieldText(m, Number(defaultOf(scope, m.technical.key)))
      expect(t, m.technical.key).toMatch(/^-?\d+(?:\.\d*[1-9])?$/)
      expect((t.split('.')[1] ?? '').length, m.technical.key).toBeLessThanOrEqual(stepDecimals(m))
    }
  })

  it('Technical names the published sources in full, never the project’s own spec sections', () => {
    expect(sourcesText('astro-core §6.1, §6.5')).toBe('')
    expect(sourcesText('astro-core §2.4.1; SE-PRG 11.1')).toBe('Swiss Ephemeris Programmer’s Documentation, section 11.1')
    expect(sourcesText('BPHS 5.13; jaimini-misc §8.4')).toBe('Bṛhat Parāśara Horā Śāstra 5.13')
    expect(sourcesText('PVR §4.3; jaimini-misc §9.3')).toBe('P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 4.3')
    // Updated (U8a cf1): the requirement is every work named in full, as the others are; "WCAG 2.2, success criterion
    // 2.1.4" named neither the guidelines nor the criterion.
    expect(sourcesText('display §9.7; WCAG 2.1.4')).toBe('Web Content Accessibility Guidelines (WCAG) 2.2, success criterion 2.1.4 Character Key Shortcuts')
    expect(sourcesText('redesign U1 §10')).toBe('')
    for (const m of [...DISPLAY_ITEMS, ...CALC_ITEMS].filter((x) => !x.inactive)) {
      const t = sourcesText(m.cite)
      expect(t, m.technical.key).not.toMatch(/§|\b[a-z]+(?:-[a-z]+)+\b|\bredesign\b|\bplan\b|,,/)
      // a short key never reaches the screen, and a cited WCAG criterion is named with its title
      expect(t, m.technical.key).not.toMatch(/\b(?:SE-PRG|SE-GEN|BPHS|PVR)\b|^WCAG|; WCAG/)
      for (const c of t.matchAll(/success criterion (\d+\.\d+\.\d+)(.*)/g)) expect(c[2], m.technical.key).toMatch(/^ [A-Z]/)
    }
  })

  it('a display setting no view reads is not shown: Graha names in tables, North sign numbers; KP sub-lords have no item', () => {
    const shown = new Set(keysOf(SETTINGS_SECTIONS.flatMap((s) => s.items)))
    for (const k of ['labels.planetStyle', 'north.signNumberPosition']) {
      const m = DISPLAY_ITEMS.find((x) => x.technical.key === k)
      expect(m?.inactive, k).toBeTruthy()
      expect(shown.has(k), k).toBe(false)
    }
    expect(DISPLAY_ITEMS.find((x) => x.technical.key === 'north.signNumberPosition')?.unverified).toBe(true)
    expect(keysOf(DISPLAY_ITEMS)).not.toContain('table.showKpSubLord')
    // read by the South and East charts (components/ChartView), so shown
    expect(shown.has('fixedSign.showSignLabels')).toBe(true)
  })

  // S8 (plan-final §6): keys declared ahead of their reader are shown once a reader exists, with a spec cite and help.
  // Readers: ChartView / chartScene (the chart aids), Overview `slotVarga` (ui.overviewSlot2), parseInput
  // `parseDateText` through birthInput `buildInput` (format.dateOrder), the engine's functional.ts (yogas.functional.basis).
  it('S8: the keys that now have a reader are shown with a spec cite and help; Density, Graha names in tables and North sign numbers stay hidden', () => {
    const shown = new Map(SETTINGS_SECTIONS.flatMap((s) => s.items).map((m) => [m.technical.key, m]))
    for (const k of ['chartAids.lagnaLordUnderline', 'chartAids.moonRing', 'chartAids.caption', 'ui.overviewSlot2', 'format.dateOrder', 'yogas.functional.basis']) {
      const m = shown.get(k)
      expect(m?.inactive, k).toBeUndefined()
      expect(m?.cite, k).toMatch(/^(?:redesign U\d+|[a-z]+(?:-[a-z]+)*) §\d/)
      expect(m?.help, k).toMatch(/^[A-Z“(0-9].*[.)]$/s)
    }
    for (const k of ['ui.density', 'labels.planetStyle', 'north.signNumberPosition']) expect(shown.has(k), k).toBe(false)
  })

  it('S8: the Overview varga offers every varga but D1, D9 first, named as the Vargas view names them, then the Bhāveśa Web; never the Candra lagna, which has its own slot', () => {
    const m = DISPLAY_ITEMS.find((x) => x.technical.key === 'ui.overviewSlot2')
    const values = (m?.options ?? []).map((o) => o.value)
    // redesign U3 §1: slot 1 is the Rāśi and slot 2 the Candra lagna, so a stored 'moon' or 'D1' shows D9 there;
    // updated (IN-bhavesha §10, U8): the Bhāveśa Web last, labelled by its name only (U8: a select shows option names only)
    const vargas = ['D9', ...[...SHODASHAVARGA_KEYS, ...EXTRA_VARGA_KEYS].filter((v) => v !== 'D1' && v !== 'D9')]
    expect(values).toEqual([...vargas, 'bhavesha'])
    expect(values[0]).toBe(DEFAULT_DISPLAY_SETTINGS.ui.overviewSlot2)
    expect((m?.options ?? []).map((o) => o.label)).toEqual([...vargas.map((v) => vargaTitle(v as VargaKey)), 'Bhāveśa Web'])
    // the description names the instrument as its option does (I9 title case; review 1 of the shell's Port-C lane: it
    // wrote `the Bhāveśa web` over the option `Bhāveśa Web`)
    expect(m?.help).toContain('the Bhāveśa Web of the bhāvas’ lords')
    expect(m?.help).not.toMatch(/Bhāveśa web/)
    // D150 is charted only under `vargas.experimental`; the Overview shows D9 for a varga the chart lacks
    expect((m?.options ?? []).filter((o) => o.note !== undefined).map((o) => [o.value, o.note])).toEqual([['D150', 'Shown only while experimental vargas are on']])
  })

  it('S8: Typed dates reads its examples as its options say (model/parseInput, the birth form’s date reader)', () => {
    const m = DISPLAY_ITEMS.find((x) => x.technical.key === 'format.dateOrder')
    expect(m?.help).toContain('(05/03/1980)')
    expect(m?.help).toContain('(15/03/1980)')
    const read = (text: string, order: 'dmy' | 'mdy'): string => {
      const r = parseDateText(text, order)
      return r.kind === 'ok' ? `${r.value.date.day} ${r.value.date.month}` : r.kind
    }
    expect((m?.options ?? []).map((o) => [o.value, o.note])).toEqual([
      ['dmy', '05/03/1980 is 5 March'],
      ['mdy', '05/03/1980 is 3 May'],
    ])
    expect(read('05/03/1980', 'dmy')).toBe('5 3')
    expect(read('05/03/1980', 'mdy')).toBe('3 5')
    // only one order is a date: read that way whatever the setting
    expect(read('15/03/1980', 'dmy')).toBe('15 3')
    expect(read('15/03/1980', 'mdy')).toBe('15 3')
  })

  it('S8: Reduced motion says what it does, the Bhāveśa Web’s Follow included, before it names Follow system', () => {
    // Review 1 of the shell's wave-3 fixes: the web's sentence followed `Follow system uses the system’s own setting.`
    // and began `The Bhāveśa Web’s Follow then steps`, so `then` read as under Follow system, two Follows side by side;
    // the behaviour is reduced motion's, whatever the option.
    const m = DISPLAY_ITEMS.find((x) => x.technical.key === 'a11y.reducedMotion')
    expect(m?.help).toBe(
      'Turns off animated transitions: with it, the Bhāveśa Web’s Follow steps from bhāva to bhāva at once, with no dot running the thread, and its focus and hover marks appear without fading. Follow system uses the system’s own setting.',
    )
    expect((m?.options ?? []).map((o) => o.label)).toEqual(['Follow system', 'On', 'Off'])
  })

  it('S8: Functional natures is read by the engine: the chart reports the basis set, and where the table and the derivation conflict the verdict follows it', () => {
    initEphemeris(resolve('resources/ephe'))
    const m = CALC_ITEMS.find((x) => x.technical.key === 'yogas.functional.basis')
    // the Yogas view names the basis by these labels (redesign S2 §5.1)
    expect((m?.options ?? []).map((o) => [o.value, o.label])).toEqual([
      ['bphs34-table', 'BPHS ch. 34 table'],
      ['derived', 'Derived from lordship'],
    ])
    let conflicts = 0
    for (let hour = 0; hour < 24; hour += 2) {
      const input: ChartInput = {
        name: 'basis',
        dateTime: { year: 2000, month: 1, day: 1, hour, minute: 0, second: 0 },
        place: { name: 'Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
        timeMode: 'zone',
      }
      const table = computeChart(input, mergeCalcSettings({ yogas: { functional: { basis: 'bphs34-table' } } }))
      const derived = computeChart(input, mergeCalcSettings({ yogas: { functional: { basis: 'derived' } } }))
      expect([table.functional?.basis, derived.functional?.basis]).toEqual(['bphs34-table', 'derived'])
      for (const [p, t] of Object.entries(table.functional?.byPlanet ?? {})) {
        const d = derived.functional?.byPlanet[p as keyof typeof derived.functional.byPlanet]
        if (!t.conflict) continue
        conflicts += 1
        expect(d?.verdict, `${hour} h ${p}`).not.toBe(t.verdict)
      }
    }
    // functional §2.5: 16 conflicts over the 12 Lagnas; twelve two-hourly charts of a day meet several of them
    expect(conflicts).toBeGreaterThan(0)
  })

  // display items only: the calculation items' words are their units' (a request to each owner lists the rest)
  it('no straight quote or apostrophe in a shown display label, help, option or note', () => {
    for (const m of DISPLAY_ITEMS.filter((x) => !x.inactive)) {
      for (const t of [m.label, m.help, ...(m.options ?? []).flatMap((o) => [optionText(m, o), o.note ?? ''])]) {
        expect(t, `${m.technical.key}: ${t}`).not.toMatch(/['"]/)
      }
    }
  })

  // U8a brief item 1: the copy pass covers the calculation items too, so the words every shown item carries are checked
  // across the catalogue: what the row, its options, its notes, its disputed sources and its Technical sources show.
  const shownTexts = (m: SettingMeta): string[] => [
    m.label,
    m.help,
    ...(m.options ?? []).flatMap((o) => [optionText(m, o), o.note ?? '']),
    ...(m.disputed?.sources ?? []),
    sourcesText(m.cite),
  ]
  const SHOWN_ITEMS = [...DISPLAY_ITEMS, ...CALC_ITEMS].filter((m) => !m.inactive)
  // Updated (U8a f3, f2 of Wave 2A): strength §B11.1 and then astro-core §1.4.9 (the sensitivity help) write typographic
  // marks, so no item is held to its spec's ASCII quotes any more and every shown item meets every rule below.

  it('no straight quote or apostrophe in any shown item: quotations and possessives are typographic', () => {
    for (const m of SHOWN_ITEMS) {
      for (const t of shownTexts(m)) {
        // the screen shows every text through `curly` (Settings `Hl`); the catalogue itself writes typographic marks
        expect(curly(t), `${m.technical.key}: ${t}`).not.toMatch(/['"]/)
        expect(t, `${m.technical.key}: ${t}`).not.toMatch(/['"]/)
      }
    }
  })

  it('no section sign in any shown item: a published work’s sections are written “section 53” (QA f3: B. V. Raman was “§53” in Strength and “section 76” in Planetary war)', () => {
    for (const m of SHOWN_ITEMS) for (const t of shownTexts(m)) expect(t, `${m.technical.key}: ${t}`).not.toContain('§')
  })

  it('Ṣaḍbala is written one way on every shown item, the label too (Wave 2A close: “Required ṣaḍbala” over “The total Ṣaḍbala”)', () => {
    let seen = 0
    for (const m of SHOWN_ITEMS) {
      for (const t of shownTexts(m)) {
        expect(t, `${m.technical.key}: ${t}`).not.toMatch(/(?<!\p{L})ṣaḍbala/u)
        seen += (t.match(/Ṣaḍbala/g) ?? []).length
      }
    }
    expect(seen).toBeGreaterThan(3)
    expect(CALC_ITEMS.find((x) => x.technical.key === 'strength.shadbala.required')?.label).toBe('Required Ṣaḍbala')
  })

  it('a classical text is cited in one form: chapter and verse in Arabic numerals, never a Roman chapter (Wave 2A close: “Phaladīpikā XIX.4” beside “Phaladīpikā 3.18”, “Praśna Mārga ch. V”)', () => {
    const CLASSICS = ['Phaladīpikā', 'Praśna Mārga', 'BPHS', 'Sūrya Siddhānta', 'Muhūrta Cintāmaṇi', 'Sārāvalī', 'Bṛhat Jātaka', 'Jātaka Pārijāta']
    const roman = new RegExp(`(?:${CLASSICS.join('|')}),? (?:ch\\. |Adh\\. |adhyāya )?[IVXLC]+\\b|\\bAdh\\. [IVXLC]+\\b`)
    let cited = 0
    for (const m of SHOWN_ITEMS) {
      for (const t of shownTexts(m)) {
        expect(t, `${m.technical.key}: ${t}`).not.toMatch(roman)
        cited += (t.match(/Phaladīpikā \d+\.\d+|Praśna Mārga ch\. \d+/g) ?? []).length
      }
    }
    // the Arabic form is the one in use (the Daśā year's Phaladīpikā 19.4 lines, the Māndi and Gulika sources …)
    expect(cited).toBeGreaterThan(10)
  })

  it('no API identifier, project reference, capitalised status word or 1..3 range in any shown item', () => {
    const FORBIDDEN: readonly (readonly [RegExp, string])[] = [
      [/\b(?:UNVERIFIED|DISPUTED|DISPLAYED|USER)\b/, 'a status word in capitals (sentence case: “Unverified”)'],
      [/SE_SIDM|\bswe_|utcToJd|julday|\|speed\||\(direct\)/, 'an API identifier'],
      [/\d\s*\.\.\s*\d/, 'a range written 1..3 (in words: “from 1 to 3”)'],
      [new RegExp(`\\b(?:${SPEC_NAMES.join('|')}|redesign)\\s+§|textbook §|\\bitem \\d+\\)|core@\\d`), 'a project reference'],
      [/\bPVR\b|P\.V\.R\.|K\.N\.|B\.V\.|C\.G\./, 'initials not in the one style (P. V. R. Narasimha Rao, K. N. Rao, B. V. Raman)'],
    ]
    for (const m of SHOWN_ITEMS) {
      for (const t of shownTexts(m)) {
        for (const [re, why] of FORBIDDEN) expect(t, `${m.technical.key}: ${why}: ${t}`).not.toMatch(re)
      }
    }
  })

  it('a published source is named in full where an item first names it, and one work is never named two ways', () => {
    // QA f2: the BPHS translation of G. C. Sharma was “R. Sharma’s”, “Sharma’s”, “Sharma’s BPHS translation” and “the
    // English text attributed to G. C. Sharma” on one page; Tiwari and Trivedi were surnames with a page; B. V. Raman’s
    // Muhurtha or Electional Astrology (compatibility.md RAMAN-M) was “Muhūrtha”, neither its title nor IAST.
    const FULL: readonly (readonly [short: RegExp, full: RegExp])[] = [
      [/Santhanam/, /R\. Santhanam/],
      [/Sharma/, /attributed to G\. C\. Sharma/],
      [/Tiwari/, /Basistha Tiwari, Analysis of Marriage through Astrology/],
      [/Trivedi/, /Mridula Trivedi, T\. P\. Trivedi and R\. Asthana, An Insight into Kuja Dosha/],
      [/\bRaman\b/, /B\. V\. Raman/],
      [/Sastri/, /V\. Subrahmanya Sastri/],
      [/Narasimha Rao/, /P\. V\. R\. Narasimha Rao/],
    ]
    for (const m of SHOWN_ITEMS) {
      // an option's label is a short name (“Raman”, “Santhanam”); the words around it name the source
      const texts = [m.help, ...(m.options ?? []).map((o) => o.note ?? ''), ...(m.disputed?.sources ?? [])].filter((t) => t !== '')
      for (const [short, full] of FULL) {
        const first = texts.find((t) => short.test(t))
        if (first === undefined) continue
        const at = first.search(short)
        const named = first.search(full)
        expect(named >= 0 && named <= at && at - named < 50, `${m.technical.key}: first “${short.source}” is not ${full.source}: ${first}`).toBe(true)
      }
      for (const t of texts) {
        expect(t, `${m.technical.key}: ${t}`).not.toMatch(/\bR\. Sharma|Sharma’s|Muhūrtha|Muhurtha(?! or Electional Astrology)/)
        for (const s of t.matchAll(/Sharma/g)) expect(t.slice(Math.max(0, (s.index ?? 0) - 20), s.index), `${m.technical.key}: ${t}`).toBe('attributed to G. C. ')
      }
    }
  })

  it('one clock, one name: the Daśā time zone and “Times shown in” name the chart place’s time and this computer’s alike', () => {
    // Both read model/time `chartZone` for the chart place (components/Dasha `dashaZone`, model/time `displayZone`).
    const label = (items: readonly SettingMeta[], key: string, value: string): string | undefined => items.find((x) => x.technical.key === key)?.options?.find((o) => o.value === value)?.label
    expect(label(CALC_ITEMS, 'dasha.dasha.displayTimeZone', 'birthPlace')).toBe(label(DISPLAY_ITEMS, 'format.timeZone', 'chart'))
    expect(label(CALC_ITEMS, 'dasha.dasha.displayTimeZone', 'system')).toBe(label(DISPLAY_ITEMS, 'format.timeZone', 'system'))
    // prose writes “birthplace” as one word
    for (const m of SHOWN_ITEMS) for (const t of shownTexts(m)) expect(t, `${m.technical.key}: ${t}`).not.toMatch(/\b[Bb]irth place\b/)
  })

  // QA f3: "Ceṣṭā mean model" offered Sūrya Siddhānta and "Ceṣṭā method" Motion state, each noted "not computed yet";
  // choosing either took Ṣaḍbala and Bhāva bala off every open chart behind an error banner. SCOPE: nothing unbuilt is
  // offered, so no shown option may be one the engine refuses.
  it('no shown option is a choice the engine refuses: none is noted as not computed, and the Ceṣṭā rows are fixed', () => {
    const REFUSED = /not computed|not (?:yet )?(?:implemented|specified)|\breserved\b/i
    for (const m of SHOWN_ITEMS) for (const o of m.options ?? []) expect(`${optionText(m, o)} ${o.note ?? ''}`, `${m.technical.key} ${String(o.value)}`).not.toMatch(REFUSED)
    for (const [key, only] of [
      ['strength.shadbala.cheshta.meanModel', 'meeus'],
      ['strength.shadbala.cheshta.method', 'kendra'],
    ] as const) {
      const m = CALC_ITEMS.find((x) => x.technical.key === key)
      expect([m?.kind, m?.options, m?.readOnly], key).toEqual(['fixed', undefined, true])
      expect(m?.help, key).toMatch(/the only (?:model|method) computed\./)
      expect(getPath(DEFAULT_CALC_SETTINGS, key), key).toBe(only)
      expect(SETTINGS_SECTIONS.some((s) => s.items.includes(m!)), key).toBe(true)
    }
  })

  it('every strength option the Settings view offers is one the engine computes Ṣaḍbala with; the two reserved values it refuses are not offered', () => {
    initEphemeris(resolve('resources/ephe'))
    const input: ChartInput = {
      name: 'Delhi 2000',
      dateTime: { year: 2000, month: 1, day: 1, hour: 12, minute: 0, second: 0 },
      place: { name: 'Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    }
    const refusal = (patch: Record<string, unknown>): string | null => {
      const c = computeChart(input, mergeCalcSettings(patch as DeepPartial<CalcSettings>))
      const err = c.warnings.find((w) => w.severity === 'error')
      return c.strength.shadbala === null ? (err?.message ?? 'no Ṣaḍbala') : (err?.message ?? null)
    }
    const offered = SHOWN_ITEMS.filter((m) => m.technical.key.startsWith('strength.') && m.kind === 'enum' && !m.readOnly)
    expect(offered.length).toBeGreaterThan(20)
    for (const m of offered) for (const o of m.options ?? []) expect(refusal(setPath({}, m.technical.key, o.value)), `${m.technical.key} = ${String(o.value)}`).toBeNull()
    // why the two rows are fixed: the engine refuses their other value (strength §B4)
    expect(refusal(setPath({}, 'strength.shadbala.cheshta.meanModel', 'suryaSiddhanta'))).not.toBeNull()
    expect(refusal(setPath({}, 'strength.shadbala.cheshta.method', 'motionState'))).not.toBeNull()
  })

  it('a read-only or fixed row whose saved value is not its one value is marked Modified, so Reset brings it back', () => {
    expect(isModified('calc', 'strength.shadbala.cheshta.meanModel', 'suryaSiddhanta')).toBe(true)
    expect(isModified('calc', 'strength.shadbala.cheshta.meanModel', 'meeus')).toBe(false)
    expect(isModified('calc', 'core.time.ambiguityResolution', 'earlier')).toBe(true)
    expect(isModified('calc', 'core.time.ambiguityResolution', 'ask')).toBe(false)
    expect(isModified('display', 'ui.singleKeyShortcuts', !DEFAULT_DISPLAY_SETTINGS.ui.singleKeyShortcuts)).toBe(true)
  })

  it('a numeric range in a shown text is one unbroken run, the text unchanged (QA f3: “BPHS 27.21–” over “23” at 1440)', () => {
    expect(rangeRuns('From the ceṣṭā kendra (BPHS 27.24–25). BPHS 27.21–23 also')).toEqual([
      { text: 'From the ceṣṭā kendra (BPHS ', keep: false },
      { text: '27.24–25', keep: true },
      { text: '). BPHS ', keep: false },
      { text: '27.21–23', keep: true },
      { text: ' also', keep: false },
    ])
    expect(rangeRuns('sections 76–77')).toEqual([
      { text: 'sections ', keep: false },
      { text: '76–77', keep: true },
    ])
    // a dash that is not between two numbers is left to break (a clause dash, a word range)
    expect(rangeRuns('Sun – Moon, Aries–Pisces')).toEqual([{ text: 'Sun – Moon, Aries–Pisces', keep: false }])
    expect(rangeRuns('')).toEqual([{ text: '', keep: false }])
    let ranges = 0
    for (const m of SHOWN_ITEMS) {
      for (const t of shownTexts(m)) {
        const rr = rangeRuns(t)
        expect(rr.map((r) => r.text).join('')).toBe(t)
        for (const r of rr) if (r.keep) expect(r.text).toMatch(/^(?:\d{4}-\d{2}-\d{2}|\d+(?:\.\d+)*–\d+(?:\.\d+)*)$/)
        ranges += rr.filter((r) => r.keep).length
      }
    }
    expect(ranges).toBeGreaterThan(20)
  })

  it('an ISO date in a shown text is one unbroken run, the text unchanged (land pass: “1942-09-” over “01” at 1280 and 1440)', () => {
    expect(rangeRuns('from 1941-10-01 to 1942-05-14 and from 1942-09-01 to 1945-10-14.')).toEqual([
      { text: 'from ', keep: false },
      { text: '1941-10-01', keep: true },
      { text: ' to ', keep: false },
      { text: '1942-05-14', keep: true },
      { text: ' and from ', keep: false },
      { text: '1942-09-01', keep: true },
      { text: ' to ', keep: false },
      { text: '1945-10-14', keep: true },
      { text: '.', keep: false },
    ])
    // the year range in the same help is still kept, and a clause dash is still left to break
    expect(rangeRuns('Madras time (1870–1905) at any place')).toEqual([
      { text: 'Madras time (', keep: false },
      { text: '1870–1905', keep: true },
      { text: ') at any place', keep: false },
    ])
    expect(rangeRuns('Sun – Moon')).toEqual([{ text: 'Sun – Moon', keep: false }])
    // every ISO date in a shown text is kept whole (the Indian historical time warning's, the LMT policy's, the
    // historical zone warning's)
    let dates = 0
    for (const m of SHOWN_ITEMS) {
      for (const t of shownTexts(m)) {
        const kept = rangeRuns(t).filter((r) => r.keep).map((r) => r.text)
        for (const d of t.match(/\d{4}-\d{2}-\d{2}/g) ?? []) {
          expect(kept, t).toContain(d)
          dates += 1
        }
      }
    }
    expect(dates).toBeGreaterThanOrEqual(9)
  })

  it('IAST spellings in every shown item (quotations and published titles keep their own spelling)', () => {
    // Updated (Wave 2A close): “chakra” (ruling 14 and W7: “cakra”, as the Compare Rule column writes it; the Gaṇa
    // option and two sources wrote “Pītāmbarā chakra”) and “Sūryasiddhānta” (W5: “Sūrya Siddhānta”, two words)
    const OLD = /\b[Cc]hakra|Sūryasiddhānta|\bChara\b|\b[Gg]ochara\b|\bChandra\b|[Cc]heṣṭā|saṅkrānti|\bchalit\b|amśa|Phaladeepika|Ududasa|Shashtiamsa|\bhora lagna\b|\bPrasna\b|Rashtriya|(?<!Drik )Panchang|\bpanchanga\b|\bshadbala\b|\bRahu\b|Jagannatha Hora|neecha|\bpada\b(?= of (?:a|the|its) nak)|Simple English/
    for (const m of SHOWN_ITEMS) {
      for (const t of shownTexts(m)) {
        // a quotation is verbatim, and a published title keeps its own spelling (Unlocking the Power of Parasara’s Chara Dasa)
        const own = t.replace(/“[^”]*”/g, '“…”').replace(/Parasara’s Chara Dasa/g, '')
        const hit = own.match(OLD)?.[0]
        // Updated (cohesion round): strength §B11.1 and settingsMeta/strength.ts now write च as IAST c (“Ceṣṭā”,
        // “ceṣṭā”), so the exemption that let the spec's verbatim hybrid “Cheṣṭā” through is gone: no shown item may
        // write it, the spec-verbatim items included
        expect(hit, `${m.technical.key}: ${t}`).toBeUndefined()
      }
    }
    // the section tabs and headings too (QA f2: the Transits heading read "Transits (gochara)", the view "Gocara")
    for (const s of SETTINGS_SECTIONS) for (const t of [s.tab, s.title]) expect(t.match(OLD)?.[0], `${s.id}: ${t}`).toBeUndefined()
    // Updated (cohesion round): one feature, one name. The view tab, the shortcuts sheet and the palette say
    // “Transit”, and the view titles its table “Gocara” (SCOPE ruling 14), so the section is “Transit” and its heading
    // “Transit (Gocara)”, never “Transits”; Settings names a section as its view does (Daśā, Pañcāṅga, Vargas)
    // Updated (QA coh-q1): the gloss in a sentence-case heading is lower case, as the other sections' are
    // (“Divisional charts (vargas)”, “Matching (kuja doṣa, aṣṭakūṭa)”): “Transit (gocara)”
    expect([sectionById('calc:transits')?.tab, sectionById('calc:transits')?.title]).toEqual(['Transit', 'Transit (gocara)'])
    for (const s of SETTINGS_SECTIONS) expect(`${s.tab} ${s.title}`, s.id).not.toMatch(/\bTransits\b/)
    // every parenthesised gloss of a section heading starts lower case (Sanskrit terms in running text, glossary)
    for (const s of SETTINGS_SECTIONS) for (const g of s.title.match(/\(([^)]*)\)/g) ?? []) expect(g.charAt(1), `${s.id}: ${s.title}`).toBe(g.charAt(1).toLowerCase())
  })

  it('the Lagna is a name wherever an item writes it, as its option labels do: “the Lagna’s”, “Lagna lord”, “Horā Lagna”, “Candra Lagna” (Wave 2A close, cohesion #23)', () => {
    // QA cohesion #23: help and options read “for an odd lagna”, “the lagna’s parity”, “from the lagna lord” beside the
    // options “Lagna parity” and “Lagna” of the same rows. The named lagnas are title case as the views name them
    // (model/names SPECIAL_LAGNA_NAMES, labels CANDRA_NAME: display §2's “Horā Lagna”); only the class noun (“the special
    // lagnas”) is not a name.
    let seen = 0
    for (const m of SHOWN_ITEMS) {
      for (const t of shownTexts(m)) {
        const own = t.replace(/\bspecial lagnas?\b/g, '')
        expect(own.match(/\blagnas?\b/)?.[0], `${m.technical.key}: ${t}`).toBeUndefined()
        seen += (own.match(/\bLagna\b/g) ?? []).length
      }
    }
    expect(seen).toBeGreaterThan(20)
    // the named lagnas an item writes are the views' own names
    for (const n of [...Object.values(SPECIAL_LAGNA_NAMES).map((x) => x.iast), CANDRA_NAME.iast]) expect(n, n).not.toMatch(/\blagna\b/)
    const all = SHOWN_ITEMS.flatMap((m) => shownTexts(m)).join(' | ')
    expect(all).toContain('the Candra Lagna')
    expect(all).toContain(SPECIAL_LAGNA_NAMES.HL.iast)
    const text = (key: string): string => {
      const m = CALC_ITEMS.find((x) => x.technical.key === key)
      return m ? shownTexts(m).join(' | ') : ''
    }
    expect(text('jaimini.varnada.addSubBy')).toContain('the counts to the Lagna and to the Horā Lagna')
    expect(text('jaimini.varnada.finalCountBy')).toContain('the Lagna’s (from Aries for an odd Lagna, back from Pisces for an even one)')
    expect(text('jaimini.arudha.upapadaHouse')).toContain('By the Lagna’s parity')
    expect(text('dasha.vimshottari.seed')).toContain('the Moon’s nakṣatra or the Lagna’s.')
    expect(text('dasha.ashtottari.applicability')).toContain('Rāhu in a kendra or trikoṇa from the Lagna lord')
  })

  it('the nakṣatra name style never promises English: the English label language keeps IAST nakṣatra names', () => {
    const m = DISPLAY_ITEMS.find((x) => x.technical.key === 'nakshatra.nameStyle')
    expect(m?.options?.find((o) => o.value === 'simple')?.label).toBe('IAST, with English labels')
    expect(m?.help).toMatch(/a nakṣatra keeps its IAST name/)
  })

  it('the Parivṛtti and vargottama lists come in two groups: the Ṣoḍaśavarga in its order, then the other vargas', () => {
    // Updated (U8a f2): the Parivṛtti list has no D1 either; the engine never charts D1 by parivṛtti (src/engine/vargas.ts
    // `key !== 'D1'`), so a D1 box changed nothing
    for (const [key, except] of [
      ['vargas.parivrittiOverride', ['D1']],
      ['vargas.vargottama.charts', ['D1']],
    ] as const) {
      const m = CALC_ITEMS.find((x) => x.technical.key === key)
      expect(m?.optionGroups?.map((g) => g.label), key).toEqual(['Ṣoḍaśavarga', 'Other vargas'])
      expect(m?.optionGroups?.[0]?.values, key).toEqual(SHODASHAVARGA_KEYS.filter((k) => !(except as readonly string[]).includes(k)))
      expect(m?.optionGroups?.[1]?.values, key).toEqual(EXTRA_VARGA_KEYS)
      // every option in exactly one group
      const grouped = (m?.optionGroups ?? []).flatMap((g) => g.values)
      expect([...grouped].sort(), key).toEqual((m?.options ?? []).map((o) => o.value).sort())
    }
    // only a multi-select is grouped, and a grouped one lists each value once
    for (const m of [...DISPLAY_ITEMS, ...CALC_ITEMS].filter((x) => x.optionGroups)) {
      expect(m.kind, m.technical.key).toBe('enumArray')
      const all = m.optionGroups!.flatMap((g) => g.values)
      expect(new Set(all).size, m.technical.key).toBe(all.length)
    }
  })

  it('the Parivṛtti override replaces the method each varga otherwise uses, so no varga method it can replace is called the only one', () => {
    // Wave 2A close (QA): the help said “instead of by the BPHS rule”, but it offers the Other vargas, which BPHS ch. 6
    // does not have, and a varga whose method the user changed; and D150 was “the only method” while a D150 box stood in
    // this list. The engine's own rule (vargaMethod: the override wins for every key but D1) is the ground truth here.
    const over = CALC_ITEMS.find((x) => x.technical.key === 'vargas.parivrittiOverride')
    const offered = (over?.options ?? []).map((o) => o.value as VargaKey)
    expect(offered).toEqual(expect.arrayContaining([...EXTRA_VARGA_KEYS]))
    const vs = DEFAULT_CALC_SETTINGS.vargas
    for (const k of offered) {
      expect(vargaMethod(k, { ...vs, parivrittiOverride: [k] }).method, k).toBe('parivritti')
      expect(vargaMethod(k, { ...vs, parivrittiOverride: [] }).method, k).not.toBe('parivritti')
    }
    expect(over?.help).not.toMatch(/BPHS/)
    expect(over?.help).toMatch(/instead of by the method each would otherwise use\.$/)
    // every varga method row the override can replace: a fixed one names the override, never “the only method”
    const methodRows = CALC_ITEMS.filter((x) => /^vargas\.d\d+\.method$/.test(x.technical.key))
    expect(methodRows.length).toBeGreaterThan(0)
    for (const m of methodRows) {
      const k = m.technical.key.split('.')[1]?.toUpperCase() as VargaKey
      if (!offered.includes(k)) continue
      expect(m.help, m.technical.key).not.toMatch(/\bonly method\b/)
      if (m.kind === 'fixed') expect(m.help, m.technical.key).toMatch(/the Parivṛtti override can replace it/)
    }
    expect(CALC_ITEMS.find((x) => x.technical.key === 'vargas.d150.method')?.kind).toBe('fixed')
  })

  it('the Gaṇa table notes give points as points, the engine’s own cells, each note a sentence-case line', () => {
    // Wave 2A close (QA): “Pītāmbarā cakra — Rākṣasa groom with Deva bride 1” read as “bride 1”, and “as in some
    // software” began in lower case. The numbers are the engine's tables (rows bride, columns groom, compatibility §2.6).
    // No colon in a note: Compare's Gaṇa chip shows it in parentheses after “Gaṇa: <option>”, one colon (test/ui/compare).
    const m = CALC_ITEMS.find((x) => x.technical.key === 'matching.ashtakoota.ganaTable')
    const note = (v: string): string => m?.options?.find((o) => o.value === v)?.note ?? ''
    type G = (typeof GANAS)[number]
    const cellOf = (t: keyof typeof GANA_TABLES, bride: G, groom: G): number => GANA_TABLES[t].points[GANAS.indexOf(bride)]?.[GANAS.indexOf(groom)] ?? Number.NaN
    const pts = (n: number): string => `${n} point${n === 1 ? '' : 's'}`
    expect(note('pitambara')).toBe(`${pts(cellOf('pitambara', 'Deva', 'Rakshasa'))} for a Rākṣasa groom with a Deva bride`)
    expect(note('daivajnaManohara')).toBe(
      `${pts(cellOf('daivajnaManohara', 'Deva', 'Rakshasa'))} for a Rākṣasa groom with a Deva bride, ${cellOf('daivajnaManohara', 'Manushya', 'Rakshasa')} with a Manuṣya bride`,
    )
    expect(note('transposed')).toBe(`${pts(cellOf('transposed', 'Rakshasa', 'Deva'))} for a Deva groom with a Rākṣasa bride, as in some software`)
    // the cells named are the ones that set each table apart from the default (compatibility §2.6)
    expect([cellOf('pitambara', 'Deva', 'Rakshasa'), cellOf('daivajnaManohara', 'Deva', 'Rakshasa'), cellOf('transposed', 'Rakshasa', 'Deva')]).toEqual([1, 2, 1])
    expect(cellOf('pitambara', 'Rakshasa', 'Deva')).toBe(0)
    for (const o of m?.options ?? []) expect(o.note ?? '', String(o.value)).toMatch(/^(?:[A-ZĀĪŪṚṢŚṆ]|\d+ points? )[^:]*$/)
  })

  it('Avasthā shown offers each scheme the Inspector can lead with: Bālādi, Jāgradādi, Dīptādi', () => {
    const m = DISPLAY_ITEMS.find((x) => x.technical.key === 'avastha.kind')
    expect((m?.options ?? []).map((o) => [o.value, o.label])).toEqual([
      ['baladi', 'Bālādi'],
      ['jagradadi', 'Jāgradādi'],
      ['deeptadi', 'Dīptādi'],
    ])
  })
})

describe('Find a setting (model/settingsSearch)', () => {
  it('"degrees" finds at most five settings (labels, options and sources, not help)', () => {
    expect(count('degrees')).toBeGreaterThan(0)
    expect(count('degrees')).toBeLessThanOrEqual(5)
  })

  it('folds diacritics and case: "ayanamsa" finds the Ayanāṃśa setting', () => {
    const hits = searchSettings('ayanamsa').flatMap((h) => keysOf(h.items))
    expect(hits).toContain('core.ayanamsa.mode')
    expect(fold('Ayanāṃśa')).toBe('ayanamsa')
  })

  it('every word must match; a blank query matches nothing', () => {
    expect(searchSettings('   ')).toEqual([])
    expect(queryWords('  Sun  rise ')).toEqual(['sun', 'rise'])
    expect(count('sunrise zzzz')).toBe(0)
  })

  it('a tab name matches its section: "Daśā" and "dasa" find the same items', () => {
    expect(count('dasa')).toBe(count('Daśā'))
    expect(searchSettings('dasa').some((h) => h.section.id === 'calc:dasha')).toBe(true)
  })

  it('a hit found through an option names that option; a hit by its label names none', () => {
    const hit = (q: string, key: string): SettingMeta | undefined =>
      searchSettings(q)
        .flatMap((h) => h.items)
        .find((m) => m.technical.key === key)
    const mt = hit('degrees', 'strength.shadbala.saptavargaja.moolatrikonaScope')
    expect(mt && optionMatches(mt, 'degrees')).toEqual(['D1 degrees'])
    const deg = hit('degrees', 'labels.chartDegrees')
    expect(deg && optionMatches(deg, 'degrees')).toEqual([])
  })

  it('highlight runs rebuild the text and mark the folded matches', () => {
    const runs = highlightRuns('Ayanāṃśa offset', 'ayanamsa')
    expect(runs.map((r) => r.text).join('')).toBe('Ayanāṃśa offset')
    expect(runs.filter((r) => r.hit).map((r) => r.text)).toEqual(['Ayanāṃśa'])
  })

  it('marked runs also split at IAST words, so a highlighted Sanskrit word keeps lang="sa-Latn"', () => {
    const runs = markedRuns('The Ayanāṃśa offset', 'off')
    expect(runs.map((r) => r.text).join('')).toBe('The Ayanāṃśa offset')
    expect(runs.filter((r) => r.sa).map((r) => r.text)).toEqual(['Ayanāṃśa'])
    expect(runs.filter((r) => r.hit).map((r) => r.text)).toEqual(['off'])
    const both = markedRuns('Ayanāṃśa offset', 'ayanamsa')
    expect(both[0]).toEqual({ text: 'Ayanāṃśa', hit: true, sa: true })
    expect(markedRuns('', 'x')).toEqual([])
  })

  it('the ASCII spellings readers type for IAST find what the folded spelling finds (sh, ch, ri, long vowels, w, y)', () => {
    const items = (q: string): string[] => searchSettings(q).flatMap((h) => (h.whole ? [h.section.id] : keysOf(h.items)))
    for (const [typed, iast] of [
      ['dasha', 'dasa'],
      ['panchanga', 'pancanga'],
      ['ayanamsha', 'ayanamsa'],
      ['navamsha', 'navamsa'],
      ['vimshottari', 'vimsottari'],
      ['Krishna', 'Kṛṣṇa'],
      ['shashtiamsa', 'Ṣaṣṭyaṃśa'],
    ] as const) {
      expect(items(typed), typed).toEqual(items(iast))
      expect(items(typed).length, typed).toBeGreaterThan(0)
    }
    expect(items('ayanamsha')).toContain('core.ayanamsa.mode')
    expect(items('vimshottari').every((k) => k.startsWith('dasha.'))).toBe(true)
    expect(items('vimshottari').length).toBeGreaterThanOrEqual(2)
    expect(items('dasha').length).toBeGreaterThanOrEqual(10)
    expect(items('panchanga').filter((k) => k.startsWith('panchanga.')).length).toBeGreaterThanOrEqual(10)
    expect(items('shashtiamsa')).toContain('vargas.shashtiamsa.natureSource')
  })

  it('"shadbala" finds the Ṣaḍbala settings (and no Aṣṭakavarga one); "kp" finds the Krishnamurti preset and ayanāṃśa', () => {
    const keys = searchSettings('shadbala').flatMap((h) => keysOf(h.items))
    const shadbala = CALC_SETTING_GROUPS.flatMap((g) => keysOf(g.items)).filter((k) => k.startsWith('strength.shadbala.'))
    expect(shadbala.length).toBeGreaterThan(5)
    for (const k of shadbala) expect(keys, k).toContain(k)
    expect(keys.some((k) => k.startsWith('strength.ashtakavarga.'))).toBe(false)
    const kp = searchSettings('KP').flatMap((h) => keysOf(h.items))
    expect(kp).toContain('core.kp.enabled')
    expect(kp).toContain('core.ayanamsa.mode')
    expect(searchSettings('gochara').some((h) => h.section.id === 'calc:transits')).toBe(true)
    expect(searchSettings('gocara').some((h) => h.section.id === 'calc:transits')).toBe(true)
    // the section is named “Transit” as its view is; a reader typing the plural still finds its items
    expect(searchSettings('transits').some((h) => h.section.id === 'calc:transits' && h.items.length >= 4)).toBe(true)
    expect(searchSettings('transit').some((h) => h.section.id === 'calc:transits' && h.items.length >= 4)).toBe(true)
  })

  it('a word being typed is matched as typed: "moo" finds no mūlatrikoṇa, "chara" does not reach the gochara keyword', () => {
    const labels = (q: string): string[] => searchSettings(q).flatMap((h) => h.items.map((m) => m.label))
    expect(labels('moo').some((l) => /mūlatrikoṇa/i.test(l))).toBe(false)
    expect(labels('moo').some((l) => /Moon/.test(l))).toBe(true)
    // "gocara" (IAST; the heading reads "Transit (gocara)") is a keyword of every Transit item, matched only at a
    // word's start, and "gochara" reaches it through the loose spelling: a Transit item "chara" finds holds "chara" in
    // its own shown texts (a label, option or note), never through the keyword alone
    // Updated (U8a f2): the label now reads IAST “gocara”, which holds “chara” in the loose spelling (cara) that a query
    // word of four letters or more is also matched in; the requirement is unchanged: the item's own texts, not the keyword.
    const transits = searchSettings('chara').filter((h) => h.section.id === 'calc:transits')
    for (const h of transits) for (const m of h.items) expect(loose(searchTexts(m, h.section).join(' ')), m.label).toContain(loose('chara'))
    expect(searchSettings('goch').some((h) => h.section.id === 'calc:transits' && h.items.length >= 4)).toBe(true)
  })

  it("highlights what made the hit: the loose spelling and an abbreviation's expansion", () => {
    expect(
      highlightRuns('Ayanāṃśa offset', 'ayanamsha')
        .filter((r) => r.hit)
        .map((r) => r.text),
    ).toEqual(['Ayanāṃśa'])
    expect(
      highlightRuns('Pañcāṅga', 'panchanga')
        .filter((r) => r.hit)
        .map((r) => r.text),
    ).toEqual(['Pañcāṅga'])
    expect(
      highlightRuns('Krishnamurti ayanāṃśa', 'kp')
        .filter((r) => r.hit)
        .map((r) => r.text),
    ).toEqual(['Krishnamurti'])
    const runs = highlightRuns('Viṃśottarī levels', 'vimshottari')
    expect(runs.map((r) => r.text).join('')).toBe('Viṃśottarī levels')
    expect(runs.filter((r) => r.hit).map((r) => r.text)).toEqual(['Viṃśottarī'])
  })

  it('Home place is found by its own words: "location", "Today panel", "Pañcāṅga place"; counted once', () => {
    for (const q of ['home', 'location', 'today panel', 'pancanga place', 'Pañcāṅga place', 'city', 'transit', 'observer']) {
      const hits = searchSettings(q)
      const home = hits.find((h) => h.section.id === 'app:home')
      expect(home, q).toEqual({ section: sectionById('app:home'), items: [], whole: true })
    }
    expect(hitCount(searchSettings('location'))).toBe(searchSettings('location').reduce((n, h) => n + (h.whole ? 1 : h.items.length), 0))
    expect(hitCount(searchSettings('location'))).toBeGreaterThanOrEqual(1)
    expect(searchSettings('location zzzz')).toEqual([])
  })
})

describe('"Reset every … setting" (changedSettings)', () => {
  it('counts the settings that differ from the defaults, an array as one; nothing on the defaults', () => {
    expect(changedSettings('calc', DEFAULT_CALC_SETTINGS)).toEqual([])
    expect(changedSettings('display', DEFAULT_DISPLAY_SETTINGS)).toEqual([])
    const calc = setPath(setPath(DEFAULT_CALC_SETTINGS, 'dasha.dasha.maxAgeYears', 99), 'vargas.vargottama.charts', ['D9', 'D10'])
    expect(changedSettings('calc', calc).sort()).toEqual(['dasha.dasha.maxAgeYears', 'vargas.vargottama.charts'])
  })

  it('the display reset keeps the home place: it is not counted as a display setting to reset', () => {
    const withHome = setPath(DEFAULT_DISPLAY_SETTINGS, 'home.place', { name: 'Pune', lat: 18.52, lon: 73.86, elevation: 560, tz: 'Asia/Kolkata' })
    expect(changedSettings('display', withHome)).toEqual([])
    expect(changedSettings('display', setPath(withHome, 'ui.singleKeyShortcuts', !DEFAULT_DISPLAY_SETTINGS.ui.singleKeyShortcuts))).toEqual(['ui.singleKeyShortcuts'])
  })
})

describe('toHomePlace (shared/settings/display)', () => {
  const place: Place = {
    name: 'Pune',
    lat: 18.52,
    lon: 73.86,
    elevation: 560,
    tz: 'Asia/Kolkata',
    countryCode: 'IN',
    admin1: 'Maharashtra',
    geonameId: 1259229,
  }

  it('keeps exactly the five fields the display settings store', () => {
    expect(toHomePlace(place)).toEqual({
      name: 'Pune',
      lat: 18.52,
      lon: 73.86,
      elevation: 560,
      tz: 'Asia/Kolkata',
    })
  })

  it('the result passes the display settings validator; a full search result does not', () => {
    const ok = {
      ...DEFAULT_DISPLAY_SETTINGS,
      home: { place: toHomePlace(place) },
    }
    expect(validateDisplaySettings(ok)).toEqual([])
    const raw = { ...DEFAULT_DISPLAY_SETTINGS, home: { place } }
    expect(validateDisplaySettings(raw).length).toBeGreaterThan(0)
  })
})
