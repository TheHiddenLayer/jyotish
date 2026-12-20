/**
 * The Settings view's sections and its "Find a setting" search (plan-redesign §3.9, redesign U8 §2).
 *
 * Sections: the app's own (Appearance, Display, Names and formats, Keyboard, Home place) from the display catalogue,
 * then one per calculation group (the first named "Calculation": positions, time and houses). Search matches the names a
 * reader scans: an item's label, its option labels and notes, its Disputed sources and its section's name, folded (case
 * and diacritics ignored, so "ayanamsa" finds "Ayanāṃśa"), and through a looser key the ASCII spellings readers type
 * for IAST ("ayanamsha", "panchanga", "vimshottari", "navamsha", "shadbala"). Every word of the query must appear. A few
 * words a reader may search for that no shown text holds are keywords: the sub-group a key belongs to (Ṣaḍbala,
 * Aṣṭakavarga), a section heading's other name (gocara, which "gochara" finds through the loose spelling), an
 * abbreviation (KP). The help sentences are not searched (a word like "degrees" in a dozen explanations would bury the
 * one setting named for it), nor a key path or a citation, which are not shown outside a row's Technical details.
 */
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { CALC_SETTING_GROUPS, DISPLAY_SETTING_GROUPS, getPath, leafPaths, type SettingMeta, type SettingOption } from './settingsMeta'
import { ayanamsaName, iastRuns, nodesName, themeName, type ThemeSetting } from './format'
import { curly } from '../shell/defaultsText'
import { expandSource } from './sourceNames'
import { civilDate, UTC_ZONE } from './time'
import { methodName } from './vargaNames'

export type SettingsScope = 'calc' | 'display'

export interface SettingsSection {
  /** Tab id (`app:display`, `calc:vargas`). */
  id: string
  /** The tab's name. */
  tab: string
  /** The panel's heading. */
  title: string
  kind: 'app' | 'calc'
  /** Whose settings the items are; null for a section without catalogue items (Home place). */
  scope: SettingsScope | null
  items: readonly SettingMeta[]
  /**
   * A section without catalogue items is one setting of its own (Home place): Find a setting matches its tab name and
   * these words, and shows the section's row as the hit.
   */
  keywords?: readonly string[]
}

/** Short tab names of the calculation groups (the group title is the panel heading). */
const CALC_TAB: Readonly<Record<string, string>> = {
  core: 'Calculation',
  vargas: 'Vargas',
  jaimini: 'Dignity and Jaimini',
  dasha: 'Daśā',
  panchanga: 'Pañcāṅga',
  strength: 'Strength',
  points: 'Special points',
  yogas: 'Yogas',
  matching: 'Matching',
  transits: 'Transit',
}

export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  ...DISPLAY_SETTING_GROUPS.map((g): SettingsSection => ({
    id: `app:${g.id}`,
    tab: g.title,
    title: g.title,
    kind: 'app',
    scope: 'display',
    items: g.items,
  })),
  {
    id: 'app:home',
    tab: 'Home place',
    title: 'Home place',
    kind: 'app',
    scope: null,
    items: [],
    keywords: ['location', 'city', 'Today panel', 'Pañcāṅga place', 'where', 'transit', 'observer'],
  },
  ...CALC_SETTING_GROUPS.map((g): SettingsSection => ({
    id: `calc:${g.id}`,
    tab: CALC_TAB[g.id] ?? g.title,
    title: g.id === 'core' ? `Calculation: ${g.title.charAt(0).toLowerCase()}${g.title.slice(1)}` : g.title,
    kind: 'calc',
    scope: 'calc',
    items: g.items,
  })),
]

/**
 * Search words of a calculation section that its tab name does not hold: the other name its heading gives
 * ("Transit (gocara)", "Divisional charts (vargas)"), the plural a reader may type ("transits") or the spec's name for it.
 */
const SECTION_WORDS: Readonly<Record<string, readonly string[]>> = {
  'calc:vargas': ['divisional charts'],
  'calc:transits': ['gocara', 'transits'],
  'calc:matching': ['compatibility', 'aṣṭakūṭa'],
}

/** Search words of every item under a key prefix: the sub-group it belongs to, which its label does not name. */
const KEY_WORDS: readonly (readonly [prefix: string, words: readonly string[]])[] = [
  ['strength.shadbala.', ['Ṣaḍbala']],
  ['strength.ashtakavarga.', ['Aṣṭakavarga']],
  ['core.kp.', ['KP', 'Krishnamurti Paddhati']],
]

/** Abbreviations a reader types for a word the texts spell out: a query word also matches its expansions. */
const ALIASES: Readonly<Record<string, readonly string[]>> = {
  kp: ['krishnamurti'],
}

export function sectionById(id: string): SettingsSection | undefined {
  return SETTINGS_SECTIONS.find((s) => s.id === id)
}

/**
 * The settings whose options are varga methods: their names come from model/vargaNames, as the Vargas view's tiles, its
 * Scheme menu and the enlarged varga name them ("D12 of D9", "Narasimha Rao even-reverse"), so one method is never
 * called two things.
 */
const VARGA_METHOD_KEYS: ReadonlySet<string> = new Set(['vargas.d2.method', 'vargas.d3.method', 'vargas.d108.method', 'vargas.d144.method'])

/**
 * The label to show for an option: the ayanāṃśa, node and theme names come from model/format and the varga methods'
 * from model/vargaNames, as everywhere else.
 */
export function optionText(meta: SettingMeta, o: SettingOption): string {
  const key = meta.technical.key
  if (key === 'core.ayanamsa.mode' && typeof o.value === 'string') return ayanamsaName(o.value)
  if (key === 'core.nodes.type' && (o.value === 'mean' || o.value === 'true')) return nodesName(o.value)
  if (key === 'theme' && typeof o.value === 'string') return themeName(o.value as ThemeSetting)
  if (VARGA_METHOD_KEYS.has(key) && typeof o.value === 'string') return methodName(o.value)
  // an option is plain text in a <select>, where the row's `Hl` does not reach: its quotes are made typographic here
  return curly(o.label)
}

/** A number as Settings shows it: the minus sign is U+2212. */
export function numText(n: number): string {
  return String(n).replace('-', '\u2212')
}

/** How many decimals a number setting's step has (0.25 → 2, 0.000001 → 6, 1 → 0); a whole-number setting has none. */
export function stepDecimals(meta: Pick<SettingMeta, 'step' | 'integer'>): number {
  if (meta.integer || meta.step === undefined || !(meta.step > 0)) return 0
  for (let d = 0; d <= 12; d++) {
    const x = meta.step * 10 ** d
    if (Math.abs(x - Math.round(x)) < 1e-9 * Math.max(1, x)) return d
  }
  return 12
}

/**
 * `x` at `dec` decimals, toward `dir` (`trunc` toward zero, `ceil`, `floor`), trailing zeros dropped (`12`, `0.05`,
 * `23.250221`). The 1e-9 allowance keeps a value one ulp under a step (`0.049999…`) from losing a digit.
 */
function atDecimals(x: number, dec: number, dir: 'trunc' | 'ceil' | 'floor'): string {
  const sc = 10 ** dec
  const n = x * sc
  const m = dir === 'ceil' ? Math.ceil(n - 1e-9) : dir === 'floor' ? Math.floor(n + 1e-9) : Math.sign(n) * Math.floor(Math.abs(n) + 1e-9)
  const t = (m / sc).toFixed(dec)
  const out = dec > 0 ? t.replace(/\.?0+$/, '') : t
  return out === '-0' ? '0' : out
}

/**
 * A number setting's value as its field shows it: no finer than the setting's step (truncated, never rounded up), so
 * a stored `23.25022119942527` with a step of 0.000001 reads `23.250221`. ASCII digits and minus, as a number field
 * takes them; the field commits only a value the reader changed, so the stored precision is kept until then.
 */
export function fieldText(meta: Pick<SettingMeta, 'step' | 'integer'>, value: number): string {
  return Number.isFinite(value) ? atDecimals(value, stepDecimals(meta), 'trunc') : String(value)
}

/** The same value in running text ("the setting stays …"): U+2212 for the minus sign. */
export function fieldValueText(meta: Pick<SettingMeta, 'step' | 'integer'>, value: number): string {
  return numText(Number(fieldText(meta, value)))
}

/**
 * A number setting's range in words, "Whole number from 1 to 250": shown under its field and read with it. The bounds
 * are at the step's decimals, rounded inward (a typed value inside the words is inside the range). A Julian day range
 * names the dates of the bounds it shows, as ISO dates (DESIGN §2.2), formatted from those Julian days themselves by
 * the shared instant formatter (`civilDate`, UTC): "Julian day from 2378496.6 to 2597641.4 (1800-01-01 to 2399-12-31)".
 * QA coh-q1: it once paired the Julian days with the birth-date bounds (CIVIL_DATE_MIN / MAX, 1800-02-01 and
 * 2399-11-30), another range a month narrower at each end, so the words named dates the field does not span.
 */
export function rangeText(meta: Pick<SettingMeta, 'min' | 'max' | 'integer' | 'step'>): string | null {
  if (meta.min === undefined || meta.max === undefined) return null
  const dec = stepDecimals(meta)
  const loN = Number(atDecimals(meta.min, dec, 'ceil'))
  const hiN = Number(atDecimals(meta.max, dec, 'floor'))
  const lo = numText(loN)
  const hi = numText(hiN)
  if (meta.min === JD_UT_MIN && meta.max === JD_UT_MAX) return `Julian day from ${lo} to ${hi} (${civilDate(loN, UTC_ZONE)} to ${civilDate(hiN, UTC_ZONE)})`
  return `${meta.integer ? 'Whole number' : 'Number'} from ${lo} to ${hi}`
}

/**
 * What a refused number entry is told, as its two clauses: what to enter, then what the setting keeps ("Enter a whole
 * number from 1 to 250;", "the setting stays 120."). The field's line breaks only between them, never leaving a word or
 * two of a clause alone on a line.
 */
export function rangeErrorClauses(meta: Pick<SettingMeta, 'min' | 'max' | 'integer' | 'step'>, value: number): readonly [string, string] {
  const r = rangeText(meta) ?? (meta.integer ? 'Whole number' : 'Number')
  return [`Enter a ${r.charAt(0).toLowerCase()}${r.slice(1)};`, `the setting stays ${fieldValueText(meta, value)}.`]
}

/** The refused entry's line as one sentence: "Enter a whole number from 1 to 250; the setting stays 120." */
export function rangeError(meta: Pick<SettingMeta, 'min' | 'max' | 'integer' | 'step'>, value: number): string {
  return rangeErrorClauses(meta, value).join(' ')
}

/** A reference to the project's own documents (`astro-core §6.1, §6.5`, `redesign U1 §10`): never shown in the app. */
const PROJECT_REF = /^(?:[a-z][a-z0-9]*(?:-[a-z0-9]+)*|redesign U\d+[a-z]?)\s+§/

/**
 * The published sources of a setting's citation, as its Technical disclosure shows them: each named in full
 * (`sourceNames`: the same names the Vargas view's sources use), a `§` read as "section"; the project's own spec
 * sections are left out. Empty when nothing published is cited.
 */
export function sourcesText(cite: string): string {
  return cite
    .split(';')
    .map((p) => p.trim())
    .filter((p) => p && !PROJECT_REF.test(p))
    .map((p) => expandSource(p) ?? curly(p.replace(/ §(\S+)/g, ', section $1')))
    .join('; ')
}

/** The default of an item: the shipped settings' value at its key. */
export function defaultOf(scope: SettingsScope, key: string): unknown {
  return getPath(scope === 'calc' ? DEFAULT_CALC_SETTINGS : DEFAULT_DISPLAY_SETTINGS, key)
}

/** Deep equality of two settings values (scalars, arrays of scalars, plain records). */
export function sameSetting(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => sameSetting(x, b[i]))
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a)
    const kb = Object.keys(b)
    return ka.length === kb.length && ka.every((k) => sameSetting((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
  }
  return false
}

/**
 * Whether a row is marked Modified, with its Reset: the saved value is not the shipped default. A read-only or fixed
 * row too (QA f3): the default is its one value, so another saved value comes only from an older build or a file (the
 * Ceṣṭā mean model's Sūrya Siddhānta, which the engine refuses: no Ṣaḍbala), and Reset is the way back to it.
 */
export function isModified(scope: SettingsScope, key: string, value: unknown): boolean {
  return !sameSetting(value, defaultOf(scope, key))
}

/**
 * A text in runs, each numeric range (a verse, page or section span: 27.21–23, 76–77) and each ISO date (1942-09-01)
 * its own run marked `keep`, which the row draws unbroken (white-space: nowrap): Chromium may break a line after an en
 * dash (UAX #14 class BA), and “BPHS 27.21–” over “23” reads as two citations (QA f3: the Ceṣṭā method help at 1440);
 * it also breaks after an ISO date's hyphen-minus (class HY), and “1942-09-” over “01” reads as no date (the Indian
 * historical time warning's help at 1280 and 1440, land pass). The text is unchanged (no joiner is inserted), so search
 * and copy see the same characters.
 */
export function rangeRuns(text: string): { text: string; keep: boolean }[] {
  const out: { text: string; keep: boolean }[] = []
  let at = 0
  for (const m of text.matchAll(/\d{4}-\d{2}-\d{2}|\d+(?:\.\d+)*–\d+(?:\.\d+)*/g)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index), keep: false })
    out.push({ text: m[0], keep: true })
    at = m.index + m[0].length
  }
  if (at < text.length || out.length === 0) out.push({ text: text.slice(at), keep: false })
  return out
}

/** The display setting "Reset every display setting" keeps: the home place has its own section and its own Clear. */
export const HOME_PLACE_KEY = 'home.place'

/**
 * The settings of a scope that differ from the shipped defaults, as key paths (an array is one setting): what "Reset
 * every calculation / display setting" changes. The home place is not a display setting that reset touches.
 */
export function changedSettings(scope: SettingsScope, current: unknown): string[] {
  const def = scope === 'calc' ? DEFAULT_CALC_SETTINGS : DEFAULT_DISPLAY_SETTINGS
  return leafPaths(def).filter((k) => !(scope === 'display' && k === HOME_PLACE_KEY) && !sameSetting(getPath(current, k), getPath(def, k)))
}

/**
 * A string folded for matching (lower case, combining marks removed), with the index in the original string of each
 * folded character, so a match in the folded text can be highlighted in the original.
 */
export function foldWithMap(s: string): { text: string; map: number[] } {
  let text = ''
  const map: number[] = []
  let i = 0
  for (const ch of s) {
    const f = ch.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    for (const c of f) {
      text += c
      map.push(i)
    }
    i += ch.length
  }
  map.push(s.length)
  return { text, map }
}

export function fold(s: string): string {
  return foldWithMap(s).text
}

/**
 * The loose spellings, applied after the fold to the query and to the texts alike: the digraphs readers type for IAST
 * letters the fold leaves as one (sh for ś and ṣ, ch for c, ri for ṛ), doubled vowels for long ones (aa, ee, oo), w for
 * v and y for i (Ṣaṣṭyaṃśa, shashtiamsa). Two-letter rules are tried first, left to right.
 */
const LOOSE_PAIRS: Readonly<Record<string, string>> = { sh: 's', ch: 'c', ri: 'r', aa: 'a', ee: 'i', oo: 'u' }
const LOOSE_ONE: Readonly<Record<string, string>> = { w: 'v', y: 'i' }

/** A folded text (and its index map) made loose, the map still pointing into the original string. */
function loosen(f: { text: string; map: number[] }): { text: string; map: number[] } {
  let text = ''
  const map: number[] = []
  const t = f.text
  for (let i = 0; i < t.length;) {
    const pair = LOOSE_PAIRS[t.slice(i, i + 2)]
    const one = LOOSE_ONE[t[i] ?? '']
    text += pair ?? one ?? t[i]
    map.push(f.map[i] ?? 0)
    i += pair ? 2 : 1
  }
  map.push(f.map[t.length] ?? 0)
  return { text, map }
}

/** The loose search key of a string, with the index in the original string of each of its characters. */
export function looseWithMap(s: string): { text: string; map: number[] } {
  return loosen(foldWithMap(s))
}

export function loose(s: string): string {
  return looseWithMap(s).text
}

/** The query's words, folded; empty when the query is blank. */
export function queryWords(q: string): string[] {
  return fold(q)
    .split(/[\s,;]+/)
    .filter((w) => w.length > 0)
}

/**
 * The shortest query word the loose spelling applies to: a word being typed ("moo" on its way to "moon", "sh") is
 * matched as typed only, so its loose form ("mu", "s") does not flood the list.
 */
const LOOSE_FROM = 4

/** A query word's search forms: itself and its expansions (KP: Krishnamurti), each folded, and loose when long enough. */
function forms(w: string): { folded: string; loose: string | null }[] {
  return [w, ...(ALIASES[w] ?? [])].map((x) => ({ folded: fold(x), loose: x.length >= LOOSE_FROM ? loose(x) : null }))
}

/** What a search reads of an item: its shown texts (folded and loose), and its keywords' words. */
interface Haystack {
  folded: string
  loose: string
  keywords: readonly { folded: string; loose: string }[]
}

/**
 * Whether a haystack holds a query word: anywhere in the shown texts, as typed (folded) or in its loose spelling, or
 * as the start of a keyword's word (so "chara" does not find the "gocara" keyword); an abbreviation's expansions too.
 */
function holds(hay: Haystack, w: string): boolean {
  return forms(w).some(
    (f) =>
      hay.folded.includes(f.folded) ||
      (f.loose !== null && hay.loose.includes(f.loose)) ||
      hay.keywords.some((k) => k.folded.startsWith(f.folded) || (f.loose !== null && k.loose.startsWith(f.loose))),
  )
}

function haystack(texts: readonly string[], keywords: readonly string[] = []): Haystack {
  const joined = texts.join(' \u0000 ')
  const words = keywords.flatMap((k) => fold(k).split(/\s+/)).filter(Boolean)
  return { folded: fold(joined), loose: loose(joined), keywords: words.map((k) => ({ folded: k, loose: loose(k) })) }
}

/** The keywords of an item: its section's other names (SECTION_WORDS) and its sub-group's words (KEY_WORDS). */
export function searchKeywords(meta: SettingMeta, section: SettingsSection): string[] {
  return [...(SECTION_WORDS[section.id] ?? []), ...KEY_WORDS.filter(([prefix]) => meta.technical.key.startsWith(prefix)).flatMap(([, words]) => words)]
}

/** The texts of an item a search reads (not its help, key or citation). */
export function searchTexts(meta: SettingMeta, section: SettingsSection): string[] {
  return [meta.label, section.tab, ...(meta.options ?? []).flatMap((o) => [optionText(meta, o), o.note ?? '']), ...(meta.disputed?.sources ?? [])]
}

export interface SearchHit {
  section: SettingsSection
  items: SettingMeta[]
  /** The section itself is the hit (a section that is one setting of its own, such as Home place). */
  whole?: boolean
}

/** How many settings a search found: its items, and one for a section that is a setting of its own. */
export function hitCount(hits: readonly SearchHit[]): number {
  return hits.reduce((n, h) => n + (h.whole ? 1 : h.items.length), 0)
}

/** Items whose texts hold every word of the query, by section in section order; a blank query matches nothing. */
export function searchSettings(q: string, sections: readonly SettingsSection[] = SETTINGS_SECTIONS): SearchHit[] {
  const words = queryWords(q)
  if (!words.length) return []
  const out: SearchHit[] = []
  for (const section of sections) {
    if (section.scope === null) {
      const hay = haystack([section.tab], section.keywords)
      if (words.every((w) => holds(hay, w))) out.push({ section, items: [], whole: true })
      continue
    }
    const items = section.items.filter((m) => {
      const hay = haystack(searchTexts(m, section), searchKeywords(m, section))
      return words.every((w) => holds(hay, w))
    })
    if (items.length) out.push({ section, items })
  }
  return out
}

/**
 * The option labels and notes of a search hit that hold a word of the query, when its label does not hold every word
 * (the row then names the option that matched). At most three.
 */
export function optionMatches(meta: SettingMeta, q: string): string[] {
  const words = queryWords(q)
  const label = haystack([meta.label])
  if (!words.length || words.every((w) => holds(label, w))) return []
  const texts = (meta.options ?? []).flatMap((o) => [optionText(meta, o), o.note ?? '']).filter((t) => t && words.some((w) => holds(haystack([t]), w)))
  return [...new Set(texts)].slice(0, 3)
}

/**
 * The query's words in `text` as runs, each also split where an IAST word starts or ends: `[{text, hit, sa}]`, for
 * `<mark>` highlighting with the Sanskrit words tagged `lang="sa-Latn"` (WCAG 3.1.2), as `Txt` tags chrome text.
 */
export function markedRuns(text: string, q: string): { text: string; hit: boolean; sa: boolean }[] {
  const sa = new Array<boolean>(text.length).fill(false)
  let at = 0
  for (const r of iastRuns(text)) {
    for (let i = 0; i < r.text.length; i++) sa[at + i] = r.sa
    at += r.text.length
  }
  const out: { text: string; hit: boolean; sa: boolean }[] = []
  let i = 0
  for (const r of highlightRuns(text, q)) {
    for (const ch of r.text) {
      const s = sa[i] ?? false
      const last = out[out.length - 1]
      if (last && last.hit === r.hit && last.sa === s) last.text += ch
      else out.push({ text: ch, hit: r.hit, sa: s })
      i += ch.length
    }
  }
  return out
}

/** The query's words in `text` as runs: `[{text, hit}]`, for `<mark>` highlighting. */
export function highlightRuns(text: string, q: string): { text: string; hit: boolean }[] {
  const words = queryWords(q)
  if (!words.length || !text) return [{ text, hit: false }]
  const folded = foldWithMap(text)
  const loosened = loosen(folded)
  const marks = new Array<boolean>(text.length).fill(false)
  const mark = (f: { text: string; map: number[] }, w: string): void => {
    if (!w) return
    let at = f.text.indexOf(w)
    while (at >= 0) {
      const a = f.map[at] ?? 0
      const b = f.map[at + w.length] ?? text.length
      for (let i = a; i < b; i++) marks[i] = true
      at = f.text.indexOf(w, at + w.length)
    }
  }
  // as typed, in the loose spelling, and an abbreviation's expansions: whatever made the item a hit is marked
  for (const w of words)
    for (const f of forms(w)) {
      mark(folded, f.folded)
      if (f.loose !== null) mark(loosened, f.loose)
    }
  const runs: { text: string; hit: boolean }[] = []
  for (let i = 0; i < text.length; i++) {
    const hit = marks[i] ?? false
    const last = runs[runs.length - 1]
    if (last && last.hit === hit) last.text += text[i]
    else runs.push({ text: text[i] ?? '', hit })
  }
  return runs
}
