/**
 * Human labels for engine and settings values shown in the shell (plan-redesign §2.1: "Raw enum strings are never
 * shown"), plus the small text formats the shell uses (DESIGN §5: `19°24′`, `23°41′04″`, `±15 min`, ISO dates on the
 * time bar). Formatting only (D24): no astrology is computed here. DOM-free so test/ui/format.test.ts can run in node.
 */
import { uncertaintySpanText } from '@shared/astro/sensitivity'
import { splitAbsolute, type WallParts } from '@shared/format'
import type { AyanamsaMode, CalcSettings, DashaSystem, DashaYearLength, DisplaySettings, Place } from '@shared/types'

const AYANAMSA_NAMES: Record<AyanamsaMode, string> = {
  LAHIRI: 'Lahiri',
  LAHIRI_ICRC: 'Lahiri (ICRC)',
  LAHIRI_1940: 'Lahiri (1940)',
  LAHIRI_VP285: 'Lahiri (VP285)',
  TRUE_CITRA: 'True Citrā',
  KRISHNAMURTI: 'Krishnamurti',
  KRISHNAMURTI_VP291: 'Krishnamurti (VP291)',
  RAMAN: 'Raman',
  YUKTESHWAR: 'Yukteshwar',
  TRUE_PUSHYA: 'True Puṣya',
  TRUE_REVATI: 'True Revatī',
  // W5: the text's name in two words, as the engine's AYANAMSA_DISPLAY_NAMES (test/panchanga/calendar-ayanamsa pins the two equal).
  SURYASIDDHANTA: 'Sūrya Siddhānta',
  SS_CITRA: 'Sūrya Siddhānta (Citrā)',
  FAGAN_BRADLEY: 'Fagan-Bradley',
  USHA_SHASHI: 'Usha-Shashi',
  USER: 'User-defined',
}

/** The name of a known ayanāṃśa mode id (`USER` → `User-defined`), else null. */
export function knownAyanamsaName(id: string): string | null {
  return Object.hasOwn(AYANAMSA_NAMES, id) ? (AYANAMSA_NAMES as Record<string, string>)[id]! : null
}

/** "Lahiri" for `LAHIRI`; an unknown mode falls back to title case, never the raw enum. */
export function ayanamsaName(mode: AyanamsaMode | string): string {
  const known = knownAyanamsaName(mode)
  if (known) return known
  return mode
    .toLowerCase()
    .split('_')
    .map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w))
    .join(' ')
}

export type ThemeSetting = DisplaySettings['theme']

/** User-visible theme names (U1a review): stored ids stay `parchment-*` / `hc-*`. */
export const THEME_NAMES: Readonly<Record<ThemeSetting, string>> = {
  system: 'Follow system',
  'parchment-light': 'Light',
  'parchment-dark': 'Dark',
  'hc-light': 'High contrast light',
  'hc-dark': 'High contrast dark',
}

export function themeName(t: ThemeSetting): string {
  return THEME_NAMES[t]
}

const DASHA_SYSTEM_NAMES: Record<DashaSystem, string> = { vimshottari: 'Viṃśottarī', yogini: 'Yoginī', ashtottari: 'Aṣṭottarī', chara: 'Cara' }

/** A daśā system's name (IAST, as the view bar and the inspector show it); never the stored id. */
export function dashaSystemName(s: DashaSystem): string {
  return DASHA_SYSTEM_NAMES[s]
}

export function nodesName(type: CalcSettings['core']['nodes']['type']): string {
  return type === 'true' ? 'True nodes' : 'Mean nodes'
}

const BHAVA_NAMES: Record<string, string> = { sripati: 'Śrīpati', equalMadhya: 'Equal from madhya', placidus: 'Placidus', porphyry: 'Porphyry' }

/** "Whole-sign rāśi · Śrīpati bhāva" (DESIGN status bar). */
export function houseSystemsText(h: Pick<CalcSettings['core']['houses'], 'rasiChart' | 'bhavaSystem'>): string {
  const rasi = h.rasiChart === 'wholeSign' ? 'Whole-sign' : String(h.rasiChart)
  return `${rasi} rāśi · ${BHAVA_NAMES[h.bhavaSystem] ?? h.bhavaSystem} bhāva`
}

const YEAR_NAMES: Record<DashaYearLength, string> = {
  sidereal: 'sidereal',
  julian: 'Julian',
  gregorian: 'Gregorian',
  tropical: 'tropical',
  savana: 'sāvana',
  suryaSiddhanta: 'Sūrya Siddhānta',
  // The Settings option's words (settingsMeta/dasha.ts `Calendar years (birth anniversaries)`, dashas §1.2.2), so a
  // reader meets one name for the model (INT-R w2a item 7: `civil calendar` named it nowhere else).
  calendarYear: 'calendar years (birth anniversaries)',
  trueSolarSidereal: 'true solar return',
  custom: 'custom',
}

export function yearLengthName(y: DashaYearLength): string {
  return YEAR_NAMES[y]
}

/** Days per daśā year as the engine used it: up to 6 decimals, trailing zeros dropped (365.256363, 365.25, 360). */
export function yearDaysText(days: number): string {
  return String(Number(days.toFixed(6)))
}

const pad2 = (n: number): string => String(n).padStart(2, '0')

/** `19°24′` (truncated, unpadded degrees: DESIGN chart header). */
export function degMin(x: number): string {
  const s = splitAbsolute(Math.abs(x), false)
  return `${x < 0 ? '−' : ''}${s.deg}°${pad2(s.min)}′`
}

/** `23°41′04″` (truncated). */
export function degMinSec(x: number): string {
  const s = splitAbsolute(Math.abs(x), false)
  return `${x < 0 ? '−' : ''}${s.deg}°${pad2(s.min)}′${pad2(s.sec)}″`
}

/** `28°36′50″N 77°12′32″E`. */
export function latLonText(lat: number, lon: number): string {
  return `${degMinSec(Math.abs(lat))}${lat >= 0 ? 'N' : 'S'} ${degMinSec(Math.abs(lon))}${lon >= 0 ? 'E' : 'W'}`
}

/**
 * The spoken form of `degMin` / `degMinSec` (DESIGN §6: "Spoken degrees never use °′″", the prototype's `spokenDeg`):
 * `16 degrees 20 minutes`, `23 degrees 51 minutes 11 seconds`. Same truncation as the visible text, so the two never
 * disagree; a unit is singular for 1 (`1 degree 1 minute`), and a negative value says "minus".
 */
export function spokenDeg(x: number, unit: 'dm' | 'dms' = 'dm'): string {
  const s = splitAbsolute(Math.abs(x), false)
  const n = (v: number, w: string): string => `${v} ${w}${v === 1 ? '' : 's'}`
  const parts = [n(s.deg, 'degree'), n(s.min, 'minute')]
  if (unit === 'dms') parts.push(n(s.sec, 'second'))
  return `${x < 0 ? 'minus ' : ''}${parts.join(' ')}`
}

/** The spoken form of `latLonText`: `28 degrees 36 minutes 50 seconds north, 77 degrees 12 minutes 32 seconds east`. */
export function spokenLatLon(lat: number, lon: number): string {
  return `${spokenDeg(Math.abs(lat), 'dms')} ${lat >= 0 ? 'north' : 'south'}, ${spokenDeg(Math.abs(lon), 'dms')} ${lon >= 0 ? 'east' : 'west'}`
}

/**
 * The Moon's phase at birth in words (`waning, 2.1 percent lit`): the engine's illuminated fraction truncated to one
 * decimal of a percent (never rounded up to a full or new Moon it is not), and its waxing flag.
 */
export function moonPhaseText(p: { illuminatedFraction: number; waxing: boolean }): string {
  const pct = Math.floor(p.illuminatedFraction * 1000 + 1e-9) / 10
  return `${p.waxing ? 'waxing' : 'waning'}, ${pct.toFixed(1)} percent lit`
}

/** `New Delhi, Delhi, IN`: the gazetteer's admin and country codes when the name does not already carry them. */
export function placeText(p: Pick<Place, 'name' | 'admin1' | 'countryCode'>): string {
  // Whole comma-separated parts are compared, so "New Delhi" does not swallow the admin area "Delhi".
  const own = p.name.split(/,\s*/)
  const parts = [p.name]
  if (p.admin1 && !own.includes(p.admin1)) parts.push(p.admin1)
  if (p.countryCode && !own.includes(p.countryCode)) parts.push(p.countryCode)
  return parts.join(', ')
}

/**
 * `216 m` (rounded metres), `−23 m` below sea level (Baku: the minus sign U+2212, as every negative the app writes, never
 * the ASCII hyphen); `elevation unknown` for a place whose source gives none (`Place.elevation` null: the engine reads
 * it as 0 m, but a reader is never told "0 m", which would claim sea level). A depth that rounds to 0 is `0 m`, never
 * `−0 m`.
 */
export function elevationText(m: number | null): string {
  if (m === null) return 'elevation unknown'
  const r = Math.round(m)
  return `${r < 0 ? '−' : ''}${Math.abs(r)} m`
}

/**
 * The birth-time uncertainty as the tab chip, the header's Time chip and Home's row write it, or null when the time is
 * exact: DESIGN `±15 min` (W11), the figure bound to its unit by a no-break space, as the intake's uncertainty control,
 * its window and the chart's banners write it (src/shared/astro/sensitivity `uncertaintySpanText`, astro-core §1.4.8),
 * never `±15m`, whose `m` the header's elevation uses for metres.
 */
export function accuracyText(input: { timeAccuracyMin?: number; timeKnown?: boolean }): string | null {
  if (input.timeKnown === false) return 'unknown'
  const m = input.timeAccuracyMin ?? 0
  return m > 0 ? `±${uncertaintySpanText(Math.round(m * 60))}` : null
}

/** ISO `YYYY-MM-DD` of wall parts (the time bar's lane grammar, DESIGN §5 Time bar). */
export function isoDate(p: Pick<WallParts, 'year' | 'month' | 'day'>): string {
  return `${String(p.year).padStart(4, '0')}-${pad2(p.month)}-${pad2(p.day)}`
}

/** ISO `YYYY-MM`. */
export function isoMonth(p: Pick<WallParts, 'year' | 'month'>): string {
  return `${String(p.year).padStart(4, '0')}-${pad2(p.month)}`
}

/** `HH:MM` (24 h, truncated). */
export function hhmm(p: Pick<WallParts, 'hour' | 'minute'>): string {
  return `${pad2(p.hour)}:${pad2(p.minute)}`
}

/** Fraction of [a, b) elapsed at t, clamped to [0, 1] (interval lookup over engine boundaries, D24). */
export function elapsedFraction(a: number, b: number, t: number): number {
  if (!(b > a)) return 0
  return Math.min(1, Math.max(0, (t - a) / (b - a)))
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

/** `Sat` for weekday index 0 = Sunday (the engine's `WeekdayIndex`). */
export function weekdayShort(i: number): string {
  return WEEKDAY_SHORT[((i % 7) + 7) % 7]!
}

/** Plural helper for chrome text: `1 note`, `3 notes`. */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}

/** A letter only IAST uses (macron, dot below or above, acute ś, tilde ñ): a word carrying one is Sanskrit. */
const IAST_MARK = /[āīūṛṝḷḹṃṁḥṅñṭḍṇśṣĀĪŪṚṜḶḸṂṀḤṄÑṬḌṆŚṢ]/

/** The text carries a letter only IAST uses (`Dhaniṣṭhā`, not `Hasta` or `Saturday`). */
export function hasIastMark(text: string): boolean {
  return IAST_MARK.test(text)
}

/** Runs of a chrome string: words with an IAST mark (and the spaces between such words) are flagged. */
export function iastRuns(text: string): { text: string; sa: boolean }[] {
  const out: { text: string; sa: boolean }[] = []
  for (const tok of text.split(/(\s+)/)) {
    if (!tok) continue
    const space = /^\s+$/.test(tok)
    const sa = !space && IAST_MARK.test(tok)
    const last = out[out.length - 1]
    if (last && (last.sa === sa || (space && last.sa))) last.text += tok
    else out.push({ text: tok, sa })
  }
  // A trailing space taken into a Sanskrit run goes back out of it (and joins the plain run after it).
  const split = out.flatMap((r) => {
    const m = r.sa ? /^(.*?)(\s+)$/.exec(r.text) : null
    return m ? [{ text: m[1]!, sa: true }, { text: m[2]!, sa: false }] : [r]
  })
  const merged: { text: string; sa: boolean }[] = []
  for (const r of split) {
    const last = merged[merged.length - 1]
    if (last && last.sa === r.sa) last.text += r.text
    else merged.push({ ...r })
  }
  return merged
}
