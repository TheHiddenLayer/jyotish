/**
 * Instrument formatting (DESIGN §2.2, INSTRUMENTS §1.10; docs/spec/redesign/IK.md §9): the one angle formatter of the
 * views re-exported (planetFacts `angleText` / `angleSpoken`: truncated, U+2212, the display's numerals; dates go
 * through model/time and model/format directly), plus what instruments add:
 *
 * - **a check's figures** (§7): `decimalText` and `sigText`, never a float's tail and never in exponent notation;
 * - **grid boundaries** (R-D): a boundary of a fixed grid is written from integer arc-seconds, never by splitting a
 *   float (`checks.ts` `gridCheck` holds every engine boundary on its grid, printed or not);
 * - **unknown birth time** (R-K): a graha's longitude is its day path or range from `unknownTime.arcs` wherever its
 *   ends print differently (the Grahas table's `DayRange` rule), its motion is the Grahas table's cell (SCOPE C15), and
 *   `noonFindings` scans a text for the one value that must not appear (the working moment's), in every format;
 *   `scanInstants` likewise for a date a host prints that the birth time moves (`noonInstants`).
 */
import { PLANET_IDS, type ChartResult, type PlanetId } from '@shared/types'
import type { Numerals } from '@shared/format'
import { angleSpoken, angleText, arcShown, cellVaries, motionText, shownSign, TRUNCATED, VARIES_SR, type AngleFmt, type ArcShown } from '../../components/planetFacts'
import { signAbbr, signName, type LabelMode } from '../../model/names'
import { RANGE_MIN_DEG } from './ring'

export { angleSpoken, angleText, TRUNCATED }
export type { AngleFmt }

// ---------------------------------------------------------------------------------------------- a check's figures

/** A non-negative whole number's digits, never in exponent notation (a double of 1e21 or more is whole). */
function wholeDigits(x: number): string {
  return x < 1e21 ? x.toFixed(0) : BigInt(x).toString()
}

/** `−` (U+2212) before a figure of a negative number that does not read as 0. */
function signed(x: number, digits: string): string {
  return x < 0 && /[1-9]/.test(digits) ? `−${digits}` : digits
}

/**
 * `x` to at most `d` decimals, trailing zeros dropped (`119.9999999`, `120`, `−0.5`), never in exponent notation.
 * Not a finite number: its name (`NaN`, `Infinity`), so a check that meets one says so.
 */
export function decimalText(x: number, d: number): string {
  if (!Number.isFinite(x)) return String(x)
  const a = Math.abs(x)
  const fixed = a < 1e21 ? a.toFixed(d) : wholeDigits(a)
  return signed(x, fixed.includes('.') ? fixed.replace(/0+$/, '').replace(/\.$/, '') : fixed)
}

/**
 * `x` to `n` significant figures (`0.00000364`, `2.84`, `2.80`, `1230`), never in exponent notation: the digits are
 * those of `toExponential`, which rounds once, placed by its exponent.
 */
export function sigText(x: number, n: number): string {
  if (!Number.isFinite(x)) return String(x)
  if (x === 0) return n > 1 ? `0.${'0'.repeat(n - 1)}` : '0'
  const [mant, exp] = Math.abs(x).toExponential(n - 1).split('e') as [string, string]
  const digits = mant.replace('.', '')
  const e = Number(exp)
  const body = e >= n - 1 ? digits + '0'.repeat(e - (n - 1)) : e >= 0 ? `${digits.slice(0, e + 1)}.${digits.slice(e + 1)}` : `0.${'0'.repeat(-e - 1)}${digits}`
  return signed(x, body)
}

// ---------------------------------------------------------------------------------------------- grid boundaries

/** Arc-seconds per division of the fixed grids (R-D). */
export const GRID_SEC = { sign: 108000, nak: 48000, pada: 12000, navamsa: 12000 } as const
export type GridKind = keyof typeof GRID_SEC | number

/** Arc-seconds per division: a named grid, or a D-n whose parts are whole arc-seconds (108000 / n). */
export function gridStep(kind: GridKind): number {
  const s = typeof kind === 'number' ? 108000 / kind : GRID_SEC[kind]
  if (!Number.isInteger(s) || s <= 0) throw new RangeError(`${kind} is not a grid of whole arc-seconds`)
  return s
}

/**
 * Integer arc-seconds written as a boundary: `226°40′`, with seconds only where they are not 0 (or always / never);
 * in sign (`inSign`) the degrees within the sign, and a span's `end` at a sign's end is `30°00′`, at the zodiac's end
 * `360°00′`.
 */
export function boundDms(sec: number, o: { inSign?: boolean; end?: boolean; seconds?: 'auto' | 'always' } = {}): string {
  let s = Math.round(sec)
  if (o.inSign) {
    const r = s % 108000
    s = r === 0 && o.end && s > 0 ? 108000 : r
  }
  const deg = Math.floor(s / 3600)
  const min = Math.floor((s % 3600) / 60)
  const ss = s % 60
  const p2 = (v: number): string => String(v).padStart(2, '0')
  return `${deg}°${p2(min)}′${ss !== 0 || o.seconds === 'always' ? `${p2(ss)}″` : ''}`
}

/** The k-th boundary of a grid. */
export function gridBound(kind: GridKind, k: number, o?: { inSign?: boolean; seconds?: 'auto' | 'always' }): string {
  return boundDms(k * gridStep(kind), o)
}

/** The k-th span of a grid: `226°40′–240°00′`. */
export function gridSpan(kind: GridKind, k: number, o: { inSign?: boolean; seconds?: 'auto' | 'always' } = {}): string {
  const st = gridStep(kind)
  return `${boundDms(k * st, o)}–${boundDms((k + 1) * st, { ...o, end: true })}`
}

// ---------------------------------------------------------------------------------------------- spoken angles

/** A printed angle in a text: an optional U+2212, then degrees, minutes and seconds (one to three of them, in that order), in either numeral system. */
const PRINTED_ANGLE = /(−)?((?:[0-9०-९]+(?:\.[0-9०-९]+)?[°′″]){1,3})/gu
const ANGLE_PART = /([0-9०-९]+(?:\.[0-9०-९]+)?)([°′″])/gu
const UNIT_WORD: Readonly<Record<string, string>> = { '°': 'degree', '′': 'minute', '″': 'second' }

/**
 * A text with each printed angle said in words (DESIGN §6: spoken degrees never use °′″): `Kakṣyā 8 × 3°45′` →
 * `Kakṣyā 8 × 3 degrees 45 minutes`, `within 0.01°` → `within 0.01 degrees`, `−0°00′05″` → `minus 0 degrees 0 minutes
 * 5 seconds`. A whole part loses its leading zeros (`05` → `5`), a unit is singular for 1, the digits stay in the
 * numeral system they are written in, and nothing else in the text changes. For words an instrument writes itself
 * (a check's label, a rule's `what`) where a screen reader hears them; a value the kit formats is said by `angleSpoken`.
 */
export function spokenAngles(text: string): string {
  return text.replace(PRINTED_ANGLE, (_, minus: string | undefined, parts: string) => {
    const words = [...parts.matchAll(ANGLE_PART)].map(([, v, u]) => {
      const n = v!.includes('.') ? v! : v!.replace(/^[0०]+(?=[0-9०-९])/u, '')
      return `${n} ${UNIT_WORD[u!]}${n === '1' || n === '१' ? '' : 's'}`
    })
    return `${minus ? 'minus ' : ''}${words.join(' ')}`
  })
}

// ---------------------------------------------------------------------------------------------- unknown birth time (R-K)

/** A graha's longitude as an instrument writes it: one value, or under an unknown time its day path or range. */
export type LonShown = { kind: 'point'; text: string } | ArcShown

/**
 * The day's arc of a graha when the birth time is unknown and it moves 1′ or more over the day, else null: where a
 * drawing lays the graha out as a range (IK.md §6), never what its text writes (`lonShown`).
 */
export function dayArc(chart: Pick<ChartResult, 'unknownTime'>, p: PlanetId): NonNullable<ChartResult['unknownTime']>['arcs'][PlanetId] | null {
  const arc = chart.unknownTime?.arcs[p]
  return arc && arc.hi - arc.lo >= RANGE_MIN_DEG ? arc : null
}

/** The day's two extremes of a graha's longitude in the order the kit writes them: a path's start and end, a range's low and high. */
function arcEnds(arc: NonNullable<ChartResult['unknownTime']>['arcs'][PlanetId]): [number, number] {
  return arc.stations.length === 0 ? [arc.startLon, arc.endLon] : [arc.lo, arc.hi]
}

/**
 * A graha's longitude, the Grahas table's rule (PlanetTable `DayRange`): `Cn 16°28′` at a known time; under an unknown
 * one its day path (`Cn 16°28′` to `Cn 28°23′`) or, where it stations, its range, wherever the two ends print
 * differently in `f`, and the one value they both print where they print alike (IK.md §9).
 */
export function lonShown(chart: Pick<ChartResult, 'unknownTime' | 'bodies'>, p: PlanetId, f: AngleFmt, script: 'en' | 'hi'): LonShown {
  const arc = chart.unknownTime?.arcs[p]
  if (arc) {
    const a = arcShown(arc, f, script)
    const [x, y] = a.kind === 'path' ? [a.from, a.to] : [a.lo, a.hi]
    return x === y ? { kind: 'point', text: x } : a
  }
  // the sign as shown (a rounding format can carry 29°59′59.7″ into the next sign's 0°00′), as arcShown writes its ends
  const lon = ((chart.bodies[p].lon % 360) + 360) % 360
  return { kind: 'point', text: `${signAbbr(shownSign(lon, f), script)} ${angleText(lon, f, { unit: 'dm', kind: 'inSign' })}` }
}

/**
 * The plain-text form of a shown longitude (Copy as text, the spoken list's figures): a path with `to` (the drawing
 * joins it with the shared SVG arrow; U+2192 is not in the bundled faces and goes only in a `title`), a range with an
 * en dash.
 */
export function shownText(s: LonShown): string {
  if (s.kind === 'point') return s.text
  return s.kind === 'path' ? `${s.from} to ${s.to}` : `${s.lo}–${s.hi}`
}

/** A longitude end spoken: `Karka 16 degrees 28 minutes`. */
function endSpoken(lon: number, f: AngleFmt, mode: LabelMode): string {
  const x = ((lon % 360) + 360) % 360
  return `${signName(shownSign(x, f), mode)} ${angleSpoken(x, f, { unit: 'dm', kind: 'inSign' })}`
}

/**
 * The spoken form of a graha's longitude (never °′″): a point, `from … to … over the birth day`, or `between … and …
 * over the birth day` (U2 §2's words, as the chart's spoken day path), by `lonShown`'s rule: a path or range wherever
 * the two ends are said differently, one value where they are said alike (IK.md §9).
 */
export function lonSpoken(chart: Pick<ChartResult, 'unknownTime' | 'bodies'>, p: PlanetId, f: AngleFmt, mode: LabelMode): string {
  const arc = chart.unknownTime?.arcs[p]
  if (!arc) return endSpoken(chart.bodies[p].lon, f, mode)
  const [a, b] = arcEnds(arc).map((x) => endSpoken(x, f, mode)) as [string, string]
  if (a === b) return a
  return arc.stations.length === 0 ? `from ${a} to ${b} over the birth day` : `between ${a} and ${b} over the birth day`
}

/**
 * What a noon value belongs to: a graha, or under an unknown birth time the Lagna (`As`) and the lagnas computed from the
 * time of birth (`HL` Horā, `GL` Ghaṭī, `BL` Bhāva, `SL` Śrī, `PP` Prāṇapada), which turn through the zodiac in a day.
 */
export type NoonPoint = PlanetId | 'As' | 'HL' | 'GL' | 'BL' | 'SL' | 'PP'

export interface NoonFinding {
  /** The graha or lagna (`NoonPoint`). */
  graha: NoonPoint
  /** The format the single value was found in. */
  format: string
  found: string
}

/** The ten forms of a graha's working-moment value that must not stand alone in a text under an unknown time (R-K). */
export const NOON_FORMS = [
  'D°MM′ in sign',
  'D°MM′SS″ in sign',
  'D°MM′',
  'D°MM′SS″',
  'words in sign',
  'words',
  'motion D°MM′SS″',
  'motion D°MM′',
  'motion words',
  'motion words D°MM′',
] as const

/**
 * The forms of a working-moment figure that is no longitude (IK.md §9): the distance from the Sun
 * (`dignity.combustion.<P>.distanceDeg`) and a war's separation (`dignity.yuddha`), each as `angleText` and
 * `angleSpoken` write it with no unit given. The minute forms are not held: the chart gives no day range of either, so
 * a minute that prints alike all day, or an end of a range a host prints, cannot be told from a noon value.
 */
export const FIGURE_FORMS = ['distance from the Sun D°MM′SS″', 'distance from the Sun words', 'war separation D°MM′SS″', 'war separation words'] as const

/** A form the noon scan holds a value in. */
export type NoonForm = (typeof NOON_FORMS)[number] | (typeof FIGURE_FORMS)[number]

/**
 * The data of the noon scan (IK.md §9), plain so it can be registered for the e2e: the texts the kit writes for the
 * day paths and ranges (each end in figures and in words, longest first), removed from a text before it is scanned, and
 * the single values that must not stand alone in it, each with its point and form: a graha's position forms that print
 * differently over the day, its motion forms where the day changes its motion (`cellVaries`, SCOPE C15), the
 * position forms of the Lagna and the lagnas computed from the time, and its distance from the Sun and a war's
 * separation (`FIGURE_FORMS`).
 */
export interface NoonScan {
  ends: string[]
  values: { graha: NoonPoint; format: NoonForm; text: string }[]
  /** The dates a host prints that the birth time moves (`noonInstants`); `noonScan` gives none. */
  instants: NoonInstantScan[]
}

/**
 * A date a host prints that an unknown birth time moves (a period's start), from the engine: what it is (`Ve mahādaśā
 * start`), the working instant, and the earliest and latest it can be over the span the host names (ms).
 */
export interface NoonInstant {
  what: string
  at: number
  earliest: number
  latest: number
}

/** A date of the scan: its working form, which must not stand alone unmarked, and the two forms of its range. */
export interface NoonInstantScan {
  what: string
  text: string
  range: string
  rangeSaid: string
}

/** A working date found standing alone: the instant's name and its printed form. */
export interface InstantFinding {
  what: string
  found: string
}

/** The forms of a position (a lagna has no motion the kit writes). */
const POSITION_FORMS = ['D°MM′ in sign', 'D°MM′SS″ in sign', 'D°MM′', 'D°MM′SS″', 'words in sign', 'words'] as const

/** The position forms of a longitude. */
function positionTexts(lon: number, f: AngleFmt): Record<(typeof POSITION_FORMS)[number], string> {
  return {
    'D°MM′ in sign': angleText(lon, f, { unit: 'dm', kind: 'inSign' }),
    'D°MM′SS″ in sign': angleText(lon, f, { kind: 'inSign' }),
    'D°MM′': angleText(lon, f, { unit: 'dm', kind: 'lon' }),
    'D°MM′SS″': angleText(lon, f, { kind: 'lon' }),
    'words in sign': angleSpoken(lon, f, { unit: 'dm', kind: 'inSign' }),
    words: angleSpoken(lon, f, { unit: 'dm', kind: 'lon' }),
  }
}

/** The motion forms of a daily speed. */
function motionTexts(sp: number, f: AngleFmt): Record<Exclude<(typeof NOON_FORMS)[number], (typeof POSITION_FORMS)[number]>, string> {
  return {
    'motion D°MM′SS″': motionText(sp, f),
    'motion D°MM′': angleText(sp, f, { unit: 'dm', signed: true }),
    'motion words': angleSpoken(sp, f, { signed: true }),
    'motion words D°MM′': angleSpoken(sp, f, { unit: 'dm', signed: true }),
  }
}

/** Every angle rule the display can set (`angleFmt`): truncated to 0, 1 or 2 decimals of the second, or rounded, in each numeral system. */
const EVERY_FMT: readonly AngleFmt[] = (['latin', 'devanagari'] as const satisfies readonly Numerals[]).flatMap((numerals) => [
  { rounding: 'truncate', decimals: 0, numerals },
  { rounding: 'truncate', decimals: 1, numerals },
  { rounding: 'truncate', decimals: 2, numerals },
  { rounding: 'round-sec-keep-sign', decimals: 0, numerals },
])
const EVERY_SCRIPT = ['en', 'hi'] as const
const EVERY_MODE: readonly LabelMode[] = ['en', 'iast', 'hi']

/** The Lagna and the lagnas computed from the time, at the working moment (a lagna the engine gives none of is left out). */
function timeLagnas(chart: Partial<Pick<ChartResult, 'lagna' | 'specialLagnas'>>): [NoonPoint, number][] {
  const sl = chart.specialLagnas
  const all: [NoonPoint, number | null | undefined][] = [
    ['As', chart.lagna?.lon],
    ['HL', sl?.hora],
    ['GL', sl?.ghati],
    ['BL', sl?.bhava],
    ['SL', sl?.sree],
    ['PP', sl?.pranapada],
  ]
  return all.flatMap(([k, lon]) => (typeof lon === 'number' && Number.isFinite(lon) ? [[k, lon] as [NoonPoint, number]] : []))
}

const DIGIT = /[0-9०-९]/

/** `x` in `text` not preceded or followed by a digit (so `6°28′` is not found inside `16°28′`). */
function standsAlone(text: string, x: string): boolean {
  let i = text.indexOf(x)
  while (i >= 0) {
    const before = text[i - 1] ?? ''
    const after = text[i + x.length] ?? ''
    if (!DIGIT.test(before) && !(/^\d/.test(x.slice(-1)) && DIGIT.test(after))) return true
    i = text.indexOf(x, i + 1)
  }
  return false
}

/** `text` with each of `ends` removed where no digit follows it (an end is written to the minute: `Vi 3°26′` inside `Vi 3°26′07″` stays). */
function withoutEnds(text: string, ends: readonly string[]): string {
  let rest = text
  for (const end of ends) {
    let out = ''
    let from = 0
    for (let i = rest.indexOf(end); i >= 0; i = rest.indexOf(end, i + 1)) {
      if (i < from || DIGIT.test(rest[i + end.length] ?? '')) continue
      out += `${rest.slice(from, i)} `
      from = i + end.length
    }
    rest = out + rest.slice(from)
  }
  return rest
}

/** The chart a noon scan reads: the day's arcs and the bodies, the lagnas, and what `cellVaries` reads of the motion. */
type NoonChart = Pick<ChartResult, 'unknownTime' | 'bodies' | 'indeterminate' | 'karakas'> & Partial<Pick<ChartResult, 'lagna' | 'specialLagnas' | 'settings' | 'dignity'>>

/**
 * The noon scan of a chart, or null on a known-time chart, in the display's angle rule `f` (`angleFmt(display)`), the
 * script of the sign abbreviations and the label mode; each one not given is scanned in every value it can take
 * (`EVERY_FMT`, both scripts, every label mode), so the scan never misses a value the page writes in another numeral
 * system or rounding. For each graha: the ends of its day path or range where `lonShown` and `lonSpoken` write one (the
 * two ends print differently), each position form whose value prints differently at the day's extremes (a form that
 * prints alike all day is a known value), and the four motion forms where `cellVaries(chart, p, 'mot')` holds (SCOPE
 * C15: every graha but the mean nodes, whose motion prints as known). The Lagna and the lagnas computed from the time
 * are scanned for in their position forms wherever the chart gives them; each graha's distance from the Sun (the Sun's
 * own, 0 all day, left out) and each war's separation, under both its grahas, in `FIGURE_FORMS`.
 */
export function noonScan(chart: NoonChart, f?: AngleFmt, script?: 'en' | 'hi', mode?: LabelMode): NoonScan | null {
  const ut = chart.unknownTime
  if (!ut) return null
  const fmts = f ? [f] : EVERY_FMT
  const scripts = script ? [script] : EVERY_SCRIPT
  const modes = mode ? [mode] : EVERY_MODE
  const ends = new Set<string>()
  const seen = new Set<string>()
  const values: NoonScan['values'] = []
  const add = (graha: NoonPoint, format: NoonForm, text: string): void => {
    const k = `${graha}\u0000${format}\u0000${text}`
    if (seen.has(k)) return
    seen.add(k)
    values.push({ graha, format, text })
  }
  for (const p of Object.keys(ut.arcs) as PlanetId[]) {
    const arc = ut.arcs[p]
    const lon = chart.bodies[p].lon
    const moves = cellVaries(chart, p, 'mot')
    for (const g of fmts) {
      for (const s of scripts) {
        const shown = lonShown(chart, p, g, s)
        if (shown.kind === 'path') ends.add(shown.from).add(shown.to)
        else if (shown.kind === 'range') ends.add(shown.lo).add(shown.hi)
      }
      for (const m of modes) {
        const [a, b] = arcEnds(arc).map((x) => endSpoken(x, g, m))
        if (a !== b) for (const x of [arc.startLon, arc.endLon, arc.lo, arc.hi]) ends.add(endSpoken(x, g, m))
      }
      const lo = positionTexts(arc.lo, g)
      const hi = positionTexts(arc.hi, g)
      const at = positionTexts(lon, g)
      const signs = shownSign(arc.lo, g) !== shownSign(arc.hi, g)
      for (const format of POSITION_FORMS) if (signs || lo[format] !== hi[format]) add(p, format, at[format])
      if (moves) for (const [format, text] of Object.entries(motionTexts(chart.bodies[p].speedLon, g)) as [(typeof NOON_FORMS)[number], string][]) add(p, format, text)
    }
  }
  for (const [k, lon] of timeLagnas(chart))
    for (const g of fmts) {
      const texts = positionTexts(lon, g)
      for (const format of POSITION_FORMS) add(k, format, texts[format])
    }
  // figures of the working moment that are no longitude, with no day range in the chart (IK.md §9)
  const figure = (p: PlanetId, x: number, what: 'distance from the Sun' | 'war separation'): void => {
    for (const g of fmts) {
      add(p, `${what} D°MM′SS″`, angleText(x, g))
      add(p, `${what} words`, angleSpoken(x, g))
    }
  }
  for (const p of PLANET_IDS) {
    const c = chart.dignity?.combustion[p]
    if (p !== 'Su' && c) figure(p, c.distanceDeg, 'distance from the Sun')
  }
  for (const y of chart.dignity?.yuddha ?? []) for (const p of [y.a, y.b]) figure(p, y.separationDeg, 'war separation')
  return { ends: [...ends].sort((a, b) => b.length - a.length), values, instants: [] }
}

/** The single values of a scan that stand alone in a text once the scan's ends are removed from it (`withoutEnds`). */
export function scanNoon(text: string, scan: NoonScan): NoonFinding[] {
  const rest = withoutEnds(text, scan.ends)
  return scan.values.filter((v) => standsAlone(rest, v.text)).map((v) => ({ graha: v.graha, format: v.format, found: v.text }))
}

/**
 * A date's range as an instrument prints it, in the host's date format: `2011-08 – 2011-12` (IK.md §9), the en dash
 * spaced as the Daśās table spaces a seed's range, since an unspaced one reads into the dates' own hyphens.
 */
export function instantRange(x: NoonInstant, print: (ms: number) => string): string {
  return `${print(x.earliest)} – ${print(x.latest)}`
}

/** A date's range as an instrument speaks it: `between 2011-08 and 2011-12` (IK.md §9). */
export function instantRangeSaid(x: NoonInstant, print: (ms: number) => string): string {
  return `between ${print(x.earliest)} and ${print(x.latest)}`
}

/**
 * The scan's dates (IK.md §9): of each date a host prints that the birth time moves, the ones whose earliest and latest
 * print differently in the host's format `print` (a date that prints alike at both ends is known to the precision
 * shown), each with its working form and the two forms of its range.
 */
export function noonInstants(xs: readonly NoonInstant[], print: (ms: number) => string): NoonInstantScan[] {
  return xs.filter((x) => print(x.earliest) !== print(x.latest)).map((x) => ({ what: x.what, text: print(x.at), range: instantRange(x, print), rangeSaid: instantRangeSaid(x, print) }))
}

/**
 * The scan with the texts an instrument writes for the instant on screen, not for the birth chart (`viewTexts`: a
 * readout of that instant, whole), set aside as its ends are (IK.md §9): a value of the view instant that happens to
 * print as a noon value (S15: the Orrery's Hora Lagna at the view instant, `5°19′`) is not found. Never a birth value.
 */
export function noonScanAt(scan: NoonScan, viewTexts: readonly string[]): NoonScan {
  return { ...scan, ends: [...new Set([...scan.ends, ...viewTexts.filter((t) => t !== '')])].sort((a, b) => b.length - a.length) }
}

/**
 * The scan's working dates that stand alone in a text, once the scan's ends and each date's range forms are removed
 * (`withoutEnds`); a date followed by the spoken varies mark (`VARIES_SR`) is marked, not stated as known.
 */
export function scanInstants(text: string, scan: NoonScan): InstantFinding[] {
  const rest = withoutEnds(text, [...scan.ends, ...scan.instants.flatMap((x) => [x.range, x.rangeSaid])].sort((a, b) => b.length - a.length))
  return scan.instants.filter((x) => standsAlone(rest.split(`${x.text}${VARIES_SR}`).join(' '), x.text)).map((x) => ({ what: x.what, found: x.text }))
}

/**
 * T-STATE (R-K): the single working-moment values `noonScan` holds (a graha's position forms that change over the day
 * and its motion where the day changes it; the Lagna's and the time lagnas' positions), found in a text (a spoken
 * list, Copy as text, inspector rows) in each of NOON_FORMS, after the day paths and ranges the kit writes are removed
 * (each end, in figures and in words), so only a stray single value is found. Empty on a known-time chart. `f`,
 * `script` and `mode` as `noonScan`'s.
 */
export function noonFindings(text: string, chart: NoonChart, f?: AngleFmt, script?: 'en' | 'hi', mode?: LabelMode): NoonFinding[] {
  const scan = noonScan(chart, f, script, mode)
  return scan ? scanNoon(text, scan) : []
}

// ---------------------------------------------------------------------------------------------- trial offset

/**
 * A trial offset from the recorded birth time (the Sandhi ladder's, A6): `+4:12`, `−0:07.250`, `+1:02:03` from an hour
 * on; seconds with `.mmm` only when they are not whole; U+2212 for minus; never rounded up to a figure it is not. The
 * sign is the written figure's (its whole milliseconds), so nothing under 1 ms is ever `−0:00`; the bus holds whole
 * milliseconds and draws no chip at 0 (IK.md §10), so a held trial reads at least `±0:00.001`.
 */
export function offsetText(ms: number): string {
  const whole = Math.trunc(ms)
  const sign = whole < 0 ? '−' : '+'
  const a = Math.abs(whole)
  const h = Math.floor(a / 3_600_000)
  const m = Math.floor((a % 3_600_000) / 60_000)
  const s = Math.floor((a % 60_000) / 1000)
  const milli = a % 1000
  const ss = `${String(s).padStart(2, '0')}${milli ? `.${String(milli).padStart(3, '0')}` : ''}`
  return h ? `${sign}${h}:${String(m).padStart(2, '0')}:${ss}` : `${sign}${m}:${ss}`
}

/** The header chip's words for a trial offset: `Trial +4:12`. */
export function trialChipText(ms: number): string {
  return `Trial ${offsetText(ms)}`
}

/** The status bar's words for a trial offset: `Trial +4:12 · not the recorded time`. */
export function trialStatusText(ms: number): string {
  return `${trialChipText(ms)} · not the recorded time`
}
