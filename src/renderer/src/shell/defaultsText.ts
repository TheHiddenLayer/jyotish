/**
 * The words of the changed-defaults notice (D21; plan-redesign §2.1: raw enum strings are never shown). DOM-free, so
 * test/ui/shell.test.ts checks every entry of the shared DEFAULT_CHANGES list: each setting has a label and each
 * `from` / `to` value has a human reading. A value nothing describes is left out of the sentence ("the default has
 * changed") rather than printed raw.
 *
 * The notice is for people: an option's label is quoted as Settings shows it (`“Same as the chart” becomes “Lahiri”`;
 * a number or on / off is not); citations (`(BPHS 3.70)`, `(Graha and Bhava Balas §53)`, an option label's
 * `(PVR textbook)`) leave the sentence for the notice's Technical details; an ayanāṃśa mode id in the rationale is
 * named (`USER` → `User-defined`); a date in it follows the display date format; and apostrophes and quotes are
 * typographic. Technical details name published sources in full (`SE-PRG 11.1` → `Swiss Ephemeris Programmer’s
 * Documentation, section 11.1`); this project's own spec sections (`astro-core §2.4.1 (USER mode)`) are not shown.
 */
import type { DisplaySettings, PendingDefaultChange, SettingLeafValue } from '@shared/types'
import { formatDate } from '@shared/format'
import { ayanamsaName, knownAyanamsaName } from '../model/format'
import { CALC_SETTING_CATALOGUE, DISPLAY_SETTING_CATALOGUE, type SettingMeta } from '../model/settingsMeta'

export function metaOf(c: Pick<PendingDefaultChange, 'scope' | 'key'>): SettingMeta | undefined {
  const cat = c.scope === 'calc' ? CALC_SETTING_CATALOGUE : DISPLAY_SETTING_CATALOGUE
  for (const g of cat) for (const it of g.items) if (it.technical.key === c.key) return it
  return undefined
}

/** An ayanāṃśa mode value (`LAHIRI`, `TRUE_CITRA`) of an ayanāṃśa setting: its name, whatever the option list says. */
const AYANAMSA_VALUE = /^[A-Z][A-Z0-9_]+$/

/** Degrees to the 1/10 000 arcsecond, truncated (the precision the user ayanāṃśa is published to: 23°15′00.6580″). */
export function dmsPrecise(deg: number): string {
  const sign = deg < 0 ? '−' : ''
  const t = Math.floor(Math.abs(deg) * 36_000_000 + 1e-6) // 1/10 000 arcsecond units
  const d = Math.floor(t / 36_000_000)
  const m = Math.floor((t % 36_000_000) / 600_000)
  const s = (t % 600_000) / 10_000
  return `${sign}${d}°${String(m).padStart(2, '0')}′${s.toFixed(4).padStart(7, '0')}″`
}

/** A technical identifier (`SE_SIDM_USER`) or a camelCase id: never part of the notice's sentence. */
export const RAW_ID = /\b(?:[a-z]+[A-Z][A-Za-z0-9]*|[A-Z][A-Z0-9]*_[A-Z0-9_]+|[A-Z]{4,})\b/

/**
 * A parenthetical aside that cites where a rule comes from: a section sign, a source's acronym (`BPHS 3.70`, `PVR`), or
 * a named textbook, convention or notes. `(with nutation)` describes the value and stays.
 */
export const CITATION = /§|\b[A-Z]{2,}\b|\b(?:textbook|convention|notes)\b/

/** Typographic apostrophes and quotes for prose from shared data: `Saturn's` → `Saturn’s`, `"x"` → `“x”`. */
export function curly(s: string): string {
  return s
    .replace(/"([^"]*)"/g, '“$1”')
    .replace(/(^|[\s([])'/gu, '$1‘')
    .replace(/'/g, '’')
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const PROSE_DATE = new RegExp(`\\b(\\d{1,2}) (${MONTHS.join('|')}) (\\d{4})\\b`, 'g')

/**
 * A rationale as the notice shows it, and the citations taken out of it (Technical details): citation asides go, an
 * ayanāṃśa mode id is named, a `21 March 1956` date follows the display date format, quotes are typographic.
 */
export function proseText(s: string, format: Pick<DisplaySettings['format'], 'date' | 'numerals'>): { text: string; cites: string[] } {
  const cites: string[] = []
  const text = s
    .replace(/\s*\(([^()]*)\)/g, (aside, inner: string) => {
      if (!CITATION.test(inner)) return aside
      cites.push(inner)
      return ''
    })
    .replace(/\b[A-Z][A-Z0-9_]{2,}\b/g, (id) => knownAyanamsaName(id) ?? id)
    .replace(PROSE_DATE, (_d, day: string, month: string, year: string) =>
      formatDate({ year: Number(year), month: MONTHS.indexOf(month) + 1, day: Number(day) }, format.date, format.numerals),
    )
  return { text: curly(text), cites }
}

/** This project's own spec sections in a change's `source` (`astro-core §2.4.1 (USER mode)`, `strength §B3.2`). */
const SPEC_REF = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)* §\S+(?:\s*\([^)]*\))?$/

/** Citation keys of published sources (docs/spec citation tables), named in full. */
const SOURCE_NAMES: readonly (readonly [RegExp, string])[] = [
  [/^SE-PRG (\S+)$/, 'Swiss Ephemeris Programmer’s Documentation, section $1'],
  [/^SE-GEN (\S+)$/, 'Swiss Ephemeris General Documentation, section $1'],
  [/^BPHS (\S+)$/, 'Bṛhat Parāśara Horā Śāstra $1'],
]

/** One published source as Technical details shows it: its citation key named, a `§` read as `section`. */
function sourceText(ref: string): string {
  for (const [re, name] of SOURCE_NAMES) if (re.test(ref)) return ref.replace(re, name)
  return curly(ref.replace(/ §(\S+)/g, ', section $1'))
}

/**
 * The Technical details line of a change: the published sources its `source` names, then any citation taken out of
 * the rationale that the source does not already give; the project's own spec sections are left out. Empty when
 * nothing is left (the notice then shows no Technical details row for the change).
 */
export function technicalText(source: string, cites: readonly string[]): string {
  const parts = source
    .split(';')
    .map((p) => p.trim())
    .filter((p) => p && !SPEC_REF.test(p))
  return [...parts, ...cites.filter((c) => !source.includes(c))].map(sourceText).join('; ')
}

/**
 * A setting value in words, or null when nothing describes it (never the raw id): an option's label or an ayanāṃśa's
 * name in typographic quotes, as Settings shows it; a number or on / off as it is.
 */
export function valueText(m: SettingMeta | undefined, key: string, v: SettingLeafValue): string | null {
  const o = m?.options?.find((x) => x.value === v)
  // An option label's aside that names an identifier ("Mean (Swiss Ephemeris SE_SIDM_USER convention)") or cites a
  // source ("(PVR textbook)") stays in Settings; the one-line notice keeps the plain reading.
  if (o) return `“${curly(o.label.replace(/\s*\(([^)]*)\)/g, (aside, inner: string) => (RAW_ID.test(inner) || CITATION.test(inner) ? '' : aside)))}”`
  if (typeof v === 'string' && AYANAMSA_VALUE.test(v) && /ayanamsa/i.test(key)) return `“${ayanamsaName(v)}”`
  if (typeof v === 'boolean') return v ? 'on' : 'off'
  if (typeof v === 'number') return m?.label.endsWith('(°)') ? dmsPrecise(v) : String(v)
  return null
}

/** The setting's label; a key the catalogue does not describe is named by its last segment, spaced, never dotted. */
export function labelOf(m: SettingMeta | undefined, key: string): string {
  if (m) return curly(m.label.replace(/\s*\(°\)$/, ''))
  const last = key.split('.').pop() ?? key
  const words = last.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** `Calendar ayanāṃśa` and `“Same as the chart” becomes “Lahiri”.` (the notice puts an em dash between them). */
export function changeSentence(c: Pick<PendingDefaultChange, 'scope' | 'key' | 'from' | 'to'>): { label: string; rest: string } {
  const m = metaOf(c)
  const from = valueText(m, c.key, c.from)
  const to = valueText(m, c.key, c.to)
  return { label: labelOf(m, c.key), rest: from !== null && to !== null ? `${from} becomes ${to}.` : 'the default has changed.' }
}
