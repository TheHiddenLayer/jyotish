/**
 * Instrument formatting (DESIGN §2.2, INSTRUMENTS §1.10; docs/spec/redesign/IK.md §9): the one angle formatter of the
 * views re-exported (planetFacts `angleText` / `angleSpoken`: truncated, U+2212, the display's numerals; dates go
 * through model/time and model/format directly), plus what instruments add:
 *
 * - **a check's figures** (§7): `decimalText` and `sigText`, never a float's tail and never in exponent notation;
 * - **grid boundaries** (R-D): a boundary of a fixed grid is written from integer arc-seconds, never by splitting a
 *   float (`checks.ts` `gridCheck` holds every engine boundary on its grid, printed or not);
 * - **unknown birth time** (R-K): a graha's longitude and motion are its day path or range from `unknownTime.arcs`
 *   (the Grahas table's `arcShown` form), never one value, and `noonFindings` scans a text for the one value that must
 *   not appear (the working moment's), in every format.
 */
import type { ChartResult, PlanetId } from '@shared/types'
import { angleSpoken, angleText, arcShown, motionText, shownSign, TRUNCATED, type AngleFmt, type ArcShown } from '../../components/planetFacts'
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

// ---------------------------------------------------------------------------------------------- unknown birth time (R-K)

/** A graha's longitude as an instrument writes it: one value at a known time, the day path or range under an unknown one. */
export type LonShown = { kind: 'point'; text: string } | ArcShown

/** The day's arc of a graha when the birth time is unknown and it moves 1′ or more over the day, else null. */
export function dayArc(chart: Pick<ChartResult, 'unknownTime'>, p: PlanetId): NonNullable<ChartResult['unknownTime']>['arcs'][PlanetId] | null {
  const arc = chart.unknownTime?.arcs[p]
  return arc && arc.hi - arc.lo >= RANGE_MIN_DEG ? arc : null
}

/** A graha's longitude: `Cn 16°28′`, or under an unknown time its day path (`Cn 16°28′` to `Cn 28°23′`) or range. */
export function lonShown(chart: Pick<ChartResult, 'unknownTime' | 'bodies'>, p: PlanetId, f: AngleFmt, script: 'en' | 'hi'): LonShown {
  const arc = dayArc(chart, p)
  if (arc) return arcShown(arc, f, script)
  // the sign as shown (a rounding format can carry 29°59′59.7″ into the next sign's 0°00′), as arcShown writes its ends
  const lon = ((chart.bodies[p].lon % 360) + 360) % 360
  return { kind: 'point', text: `${signAbbr(shownSign(lon, f), script)} ${angleText(lon, f, { unit: 'dm', kind: 'inSign' })}` }
}

/**
 * A graha's daily motion: `+0°57′49″` at a known time; under an unknown time its day path (or range) with the words
 * `over the day`, never the working moment's speed (R-K: the motion is one more value the day decides).
 */
export function motionShown(chart: Pick<ChartResult, 'unknownTime' | 'bodies'>, p: PlanetId, f: AngleFmt, script: 'en' | 'hi'): { kind: 'point'; text: string } | (ArcShown & { words: 'over the day' }) {
  const arc = dayArc(chart, p)
  if (arc) return { ...arcShown(arc, f, script), words: 'over the day' }
  return { kind: 'point', text: motionText(chart.bodies[p].speedLon, f) }
}

/**
 * The plain-text form of a shown longitude or motion (Copy as text, the spoken list's figures): a path with `to` (the
 * drawing joins it with the shared SVG arrow; U+2192 is not in the bundled faces and goes only in a `title`), a range
 * with an en dash.
 */
export function shownText(s: LonShown | (ArcShown & { words?: string })): string {
  if (s.kind === 'point') return s.text
  const core = s.kind === 'path' ? `${s.from} to ${s.to}` : `${s.lo}–${s.hi}`
  return 'words' in s && s.words ? `${core} ${s.words}` : core
}

/** A longitude end spoken: `Karka 16 degrees 28 minutes`. */
function endSpoken(lon: number, f: AngleFmt, mode: LabelMode): string {
  const x = ((lon % 360) + 360) % 360
  return `${signName(shownSign(x, f), mode)} ${angleSpoken(x, f, { unit: 'dm', kind: 'inSign' })}`
}

/** The spoken form of a graha's longitude (never °′″): a point, `from … to …`, or `between … and …`. */
export function lonSpoken(chart: Pick<ChartResult, 'unknownTime' | 'bodies'>, p: PlanetId, f: AngleFmt, mode: LabelMode): string {
  const arc = dayArc(chart, p)
  if (!arc) return endSpoken(chart.bodies[p].lon, f, mode)
  return arc.stations.length === 0 ? `from ${endSpoken(arc.startLon, f, mode)} to ${endSpoken(arc.endLon, f, mode)} over the day` : `between ${endSpoken(arc.lo, f, mode)} and ${endSpoken(arc.hi, f, mode)} over the day`
}

export interface NoonFinding {
  graha: PlanetId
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
 * The data of the noon scan (IK.md §9), plain so it can be registered for the e2e: the texts the kit writes for the
 * day paths and ranges (each end in figures and in words, longest first), removed from a text before it is scanned, and
 * the single values of the grahas that move 1′ or more over the day, each with its graha and form.
 */
export interface NoonScan {
  ends: string[]
  values: { graha: PlanetId; format: (typeof NOON_FORMS)[number]; text: string }[]
}

/** `x` in `text` not preceded or followed by a digit (so `6°28′` is not found inside `16°28′`). */
function standsAlone(text: string, x: string): boolean {
  let i = text.indexOf(x)
  while (i >= 0) {
    const before = text[i - 1] ?? ''
    const after = text[i + x.length] ?? ''
    if (!/[0-9०-९]/.test(before) && !(/^\d/.test(x.slice(-1)) && /[0-9०-९]/.test(after))) return true
    i = text.indexOf(x, i + 1)
  }
  return false
}

/** The noon scan of a chart, or null on a known-time chart (no graha has a day path). */
export function noonScan(chart: Pick<ChartResult, 'unknownTime' | 'bodies'>, f: AngleFmt = TRUNCATED, script: 'en' | 'hi' = 'en', mode: LabelMode = 'iast'): NoonScan | null {
  const ut = chart.unknownTime
  if (!ut) return null
  const ends = new Set<string>()
  const values: NoonScan['values'] = []
  for (const p of Object.keys(ut.arcs) as PlanetId[]) {
    const arc = dayArc(chart, p)
    if (!arc) continue
    const s = arcShown(arc, f, script)
    for (const end of s.kind === 'path' ? [s.from, s.to] : [s.lo, s.hi]) ends.add(end)
    for (const lon of [arc.startLon, arc.endLon, arc.lo, arc.hi]) ends.add(endSpoken(lon, f, mode))
    const lon = chart.bodies[p].lon
    const sp = chart.bodies[p].speedLon
    const texts: Record<(typeof NOON_FORMS)[number], string> = {
      'D°MM′ in sign': angleText(lon, f, { unit: 'dm', kind: 'inSign' }),
      'D°MM′SS″ in sign': angleText(lon, f, { kind: 'inSign' }),
      'D°MM′': angleText(lon, f, { unit: 'dm', kind: 'lon' }),
      'D°MM′SS″': angleText(lon, f, { kind: 'lon' }),
      'words in sign': angleSpoken(lon, f, { unit: 'dm', kind: 'inSign' }),
      words: angleSpoken(lon, f, { unit: 'dm', kind: 'lon' }),
      'motion D°MM′SS″': motionText(sp, f),
      'motion D°MM′': angleText(sp, f, { unit: 'dm', signed: true }),
      'motion words': angleSpoken(sp, f, { signed: true }),
      'motion words D°MM′': angleSpoken(sp, f, { unit: 'dm', signed: true }),
    }
    for (const format of NOON_FORMS) values.push({ graha: p, format, text: texts[format] })
  }
  return { ends: [...ends].sort((a, b) => b.length - a.length), values }
}

/** The single values of a scan that stand alone in a text once the scan's ends are removed from it. */
export function scanNoon(text: string, scan: NoonScan): NoonFinding[] {
  let rest = text
  for (const end of scan.ends) rest = rest.split(end).join(' ')
  return scan.values.filter((v) => standsAlone(rest, v.text)).map((v) => ({ graha: v.graha, format: v.format, found: v.text }))
}

/**
 * T-STATE (R-K): the single working-moment values of the grahas that move 1′ or more over the day, found in a text
 * (a spoken list, Copy as text, inspector rows), in each of NOON_FORMS: in-sign and absolute `D°MM′` and `D°MM′SS″`,
 * the same in words, and the signed daily motion in figures and words. The day paths and ranges the kit writes are
 * removed first (each end, in figures and in words), so only a stray single value is found. Empty on a known-time chart.
 */
export function noonFindings(text: string, chart: Pick<ChartResult, 'unknownTime' | 'bodies'>, f: AngleFmt = TRUNCATED, script: 'en' | 'hi' = 'en', mode: LabelMode = 'iast'): NoonFinding[] {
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
