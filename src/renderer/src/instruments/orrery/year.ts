/**
 * The Pañcāṅga Orrery's Year scope (INSTRUMENTS T1-01 Year scope; INSTRUMENTS-PORT §6.7; docs/spec/redesign/IN-orrery.md
 * §13): PA3's amānta year as the Sun's path on an Archimedean spiral in the Sky frame F1 (angle F1(λ☉), radius from the
 * year's first new moon to its last), its new moons, the twelve saṃkrānti spokes, the adhika month's double stroke, the
 * month labels and the decisive margins as callouts; the readout's words, the spoken lines and the checks. Pure:
 * lookups and formatting of engine values, and geometry (D24). Every instant, flag and margin is PA3's; the spiral's
 * longitudes are PA3's daily Sun samples and their Hermite interpolant (IR-SKY §2.4).
 */
import type { CalendarMonth, CalendarYear, DayPanchanga } from '@shared/types'
import { ERA_SPELLED } from '../../components/planetFacts'
import { KSHAYA_MONTH_WORD, MASA_SYSTEM_WORDS, SANKRANTI_WORD, kshayaMonthTitle, qual } from '../../model/panchangaDay'
import { STROKE_CLEAR, breakSegment } from '../../model/wheel'
import { checkSeries, fail, pass, type CheckResult } from '../kit/checks'
import { angleSpoken, angleText } from '../kit/format'
import { angleAt, radialR, radialRInv, wrap180, type RadialTimeFrame } from '../kit/frames'
import { ASCENT, DESCENT, SceneBuilder, grow, type Box, type Mark, type MeasureFn, type Pt, type Scene } from '../kit/scene'
import { angleSeries, lonSamples, type Series, type SeriesRefusal } from '../kit/series'
import { dialPoint, dialTheta, type DialFrame } from './geometry'
import { GW, STUB, circles, dialTarget, inBand, legendRow, midBaseline, radial, readout, sector, signLabel, type LegendItem, type LineIn, type OrrGeomAt, type OrrInput } from './layout'
import { flagsCheck, intoCell, joinParts, namedFlags, runTexts, truncFixed, type OrrNames, type Tok } from './model'

/** The spiral's radius at the year's first new moon and its growth to the last, at k = 1 (T1-01: 60 + 130·f). */
export const Y_R0 = 60
export const Y_SPAN = 130
/** The adhika month's two strokes stand this far either side of its radius. */
export const AD_OFF = 1.5
/** A new moon's dot (3 px) and the instant's (6 px). */
const NM_R = 1.5
const VI_R = 3
/** Month labels and callouts: 10 px; a stacked label's lines this far apart (the 12.1 px text box and 1.9 px: ≥ 1 px between two lines). */
const LAB_PX = 10
const EM = (ASCENT + DESCENT) * LAB_PX
const LINE_PITCH = 14
/** The space between two runs of one label line (a 10 px word space, rounded up). */
const RUN_GAP = 3
/** Clearances (px): a label from a spoke (a callout from its own), from the spiral, from another label, from a callout. */
const SPOKE_CLEAR = 2
const OWN_SPOKE_CLEAR = 4
const SPIRAL_CLEAR = 4
const LABEL_GAP = 3
const CALLOUT_GAP = 8
/**
 * A callout's leader stands STROKE_CLEAR from every other text's ink, as a spoke breaks round a text: from its advance
 * box in Latin, whose ink stays inside it, and this much further in Devanagari, whose ink runs up to 1 px past it
 * (review 3: 2018's `वैशाख` stood STROKE_CLEAR from a leader by its box and 1 px by its ink, its `ख` 0.8 px past the
 * box). More for every script moved callouts across another month's spoke at 1280: at 2.5 px 2018's `12.24 h after` /
 * `Vṛṣabha` onto the Mīna–Meṣa spoke again (review 2), at 4 px eight Latin renders of the Lahiri sweep.
 */
const DEVA_INK = 1
/**
 * A label within this of a spoke pays SPOKE_PEN per px short of it; across a spoke (which breaks round it) SPOKE_CROSS,
 * and an adhika or kṣaya label SPECIAL_CROSS, more than any slide along its run or any narrower form: its month is
 * defined by the spokes its run meets, so its label stands across one only where no place clears them (review: `Adhika
 * Jyeṣṭha` lay across the Meṣa–Vṛṣabha spoke, half of it in the sector of the month before). A callout pays
 * SPECIAL_CROSS for each spoke but its own it stands across: it names one saṃkrānti, and on another's line its words
 * read as that one's (review 2: 2018's `12.24 h after` / `Vṛṣabha` stood on the Mīna–Meṣa spoke at a cost of 40).
 */
const SPOKE_SOFT = 6
const SPOKE_PEN = 3
const SPOKE_CROSS = 40
const SPECIAL_CROSS = 1000
/** A callout pays this per form narrower than its first, and this for each reserved label it would displace. */
const FORM_PEN = 12
const RESERVE_PEN = 50
/** A label's middle is nearer its own run than any other by this (never read as the neighbour's). */
const OWN_MARGIN = 4
/** A label and a callout line on one baseline stand at least this far apart (2 em): nearer, the two read as one phrase. */
const BESIDE_GAP = 2 * LAB_PX
/** The month wash under a linked month's run: half its width, and how far it stops short of a text; the focused month's two edges stand this far either side of its run. */
const WASH_HALF = 3.5
/** The value of the series at a saṃkrānti lies on its sign boundary within this (degrees). */
const SANKRANTI_TOL = 1e-4
/** Two engine instants of one new moon (the record repeats the same number; this only absorbs a copy's rounding). */
const SAME_JD = 1e-9

type Margin = CalendarYear['margins'][number]

// ---------------------------------------------------------------------------------------------- the record

/** A PA3 record with its Sun as the kit reads it (Hermite on the engine's daily samples). */
export interface YearRec {
  y: CalendarYear
  sun: Series
}

/** The record as the kit reads it, or the series' refusal. */
export function yearRec(y: CalendarYear): { ok: true; r: YearRec } | { ok: false; refusal: SeriesRefusal } {
  const s = angleSeries(y.sun.patches.map(lonSamples), y.sun.maxErrorDeg)
  return s.ok ? { ok: true, r: { y, sun: s.series } } : { ok: false, refusal: s.refusal }
}

/**
 * A month of one record, as the spiral and the month table link and focus it: its index and the record's `start`. A
 * month of another record is none there (review 3: the table kept a bare index across a change of record, and marked
 * the new year's month of that index focused while the spiral marked none).
 */
export interface MonthRef {
  start: number
  i: number
}

/** A month reference's index in record y, or null where it names a month of another record. */
export const monthIn = (m: MonthRef | null, y: Pick<CalendarYear, 'start'>): number | null => (m && m.start === y.start ? m.i : null)

/** The index of the month holding t, or −1. */
export function monthAt(y: Pick<CalendarYear, 'months'>, t: number): number {
  return y.months.findIndex((m) => m.start <= t && t < m.end)
}

/**
 * The index of the month holding the day record's sunrise: the day's month as the calendar lines reckon it (the month
 * by sunrise, panchanga §12.4), which differs from the instant's from a new moon to the next sunrise; −1 where the
 * record has no sunrise or its sunrise lies outside the year.
 */
export function dayMonthAt(y: Pick<CalendarYear, 'months'>, p: Pick<DayPanchanga, 'sun'>): number {
  return p.sun.sunrise === null ? -1 : monthAt(y, p.sun.sunrise)
}

/** The Sun's sign at t: the last saṃkrānti at or before it, Mīna before the first (the Sun is in Mīna at `start`). */
export function sunSignAt(y: Pick<CalendarYear, 'sankrantis'>, t: number): number {
  let s = 11
  for (const k of y.sankrantis) if (k.jdUt <= t) s = k.sign
  return s
}

/** The Sun's longitude at t from the series, held inside its sign at t (no word contradicts the sign it names); null outside. */
export function sunAt(r: YearRec, t: number): number | null {
  const v = r.sun.at(t)
  return v === null ? null : intoCell(v, 30 * sunSignAt(r.y, t), 30)
}

/** The margins at a month's two new moons. */
export function marginsOf(y: Pick<CalendarYear, 'margins'>, m: Pick<CalendarMonth, 'start' | 'end'>): Margin[] {
  return y.margins.filter((g) => Math.abs(g.newMoonJdUt - m.start) < SAME_JD || Math.abs(g.newMoonJdUt - m.end) < SAME_JD)
}

/**
 * An adhika or kṣaya month's decisive margin: of its two new moons' margins, the one with the least |hours| (the
 * saṃkrānti nearest to changing the month's status, IN-orrery §13.3); null for another month.
 */
export function decisiveMargin(y: Pick<CalendarYear, 'margins'>, m: CalendarMonth): Margin | null {
  if (!m.adhika && !m.kshayaFollows) return null
  return marginsOf(y, m).reduce<Margin | null>((a, g) => (a === null || Math.abs(g.hours) < Math.abs(a.hours) ? g : a), null)
}

// ---------------------------------------------------------------------------------------------- words

/** A margin's parts, truncated (never rounded up): |hours| to 0.01, |arcmin| to 0.1′; `before` when the saṃkrānti follows the new moon. */
export function marginParts(g: Margin, n: Pick<OrrNames, 'num' | 'sign'>): { h: string; arc: string; rel: 'before' | 'after'; sign: string } {
  // hours 0 with arcmin below 0 is a saṃkrānti 0 to 10 ms before the new moon (IR-PA3 §2.4 "Signs")
  const rel = g.hours > 0 || (g.hours === 0 && g.arcmin >= 0) ? 'before' : 'after'
  return { h: n.num(truncFixed(Math.abs(g.hours), 2)), arc: n.num(truncFixed(Math.abs(g.arcmin), 1)), rel, sign: n.sign(g.sign) }
}

/** A margin in words (`new moon 4.48 h (10.7′) before Mithuna saṃkrānti`), the arc named in full where `full`. */
export function marginWords(g: Margin, n: Pick<OrrNames, 'num' | 'sign'>, full = false): string {
  const q = marginParts(g, n)
  return `new moon ${q.h} h (${q.arc}′${full ? ' of the Sun’s motion' : ''}) ${q.rel} ${q.sign} saṃkrānti`
}

/** A month's name as the readout and the table say it: `Adhika Jyeṣṭha`; the kṣaya month by its kept name. */
export const monthText = (m: Pick<CalendarMonth, 'name' | 'adhika'>, n: Pick<OrrNames, 'masa'>): string => n.masa(m.name, m.adhika)
/** The kṣaya month's dropped name (IR-PA3 §2.2 "Terms": `(name + 1) mod 12`). */
export const droppedText = (m: Pick<CalendarMonth, 'name'>, n: Pick<OrrNames, 'masa'>): string => n.masa((m.name + 1) % 12, false)

/**
 * The month table's dates in reading order (each month's new moon, then its saṃkrāntis), each a month-day but the first
 * of a civil year after the year's first, which carries its year (`2027-01-08`; IN-orrery §13.5; review 2: `12-09` then
 * `01-08` with no mark of the new year). Keyed by the instant (JD UT).
 */
export function tableDates(y: CalendarYear, n: Pick<OrrNames, 'date'>): Map<number, string> {
  const out = new Map<number, string>()
  let year = n.date(y.start).slice(0, 4)
  for (const m of y.months)
    for (const jd of [m.start, ...y.sankrantis.filter((k) => k.jdUt > m.start && k.jdUt <= m.end).map((k) => k.jdUt)]) {
      const d = n.date(jd)
      out.set(jd, d.startsWith(year) ? d.slice(5) : d)
      year = d.slice(0, 4)
    }
  return out
}

/** A month's status in words (`adhika`, `kṣaya (Māgha omitted)`, or null for a month with one saṃkrānti). */
export function statusWords(m: CalendarMonth, n: Pick<OrrNames, 'masa'>): string | null {
  if (m.adhika) return 'adhika: no saṃkrānti'
  if (m.kshayaFollows) return `kṣaya: two saṃkrāntis, ${droppedText(m, n)} omitted`
  return null
}

/**
 * A move in the Year scope in words (T-A11Y): the instant reached, then the month it lies in, named with its status where
 * it is not the month the move left (`into Adhika Jyeṣṭha; adhika: no saṃkrānti`), else `still in <month>`; the instant
 * alone where either month is not known (an instant outside the years PA3 answers for). Review 2: the Year's keys said
 * the instant alone, so a move into an adhika or kṣaya month went unsaid.
 */
export function yearMoveWords(t: number, before: CalendarMonth | null, after: CalendarMonth | null, n: Pick<OrrNames, 'dateTime' | 'masa'>): string {
  const at = n.dateTime(t)
  if (!before || !after) return at
  if (after.start === before.start) return `${at}: still in ${monthText(after, n)}`
  const sw = statusWords(after, n)
  return `${at}: into ${monthText(after, n)}${sw ? `; ${sw}` : ''}`
}

/**
 * The month's title: its name, its new moons, the adhika month's status and its margins in words; the kṣaya month's
 * status in ruling C35's sentence, the calendar lines' tag title (`Two saṃkrāntis fall in this lunar month, so it is the
 * kṣaya māsa; the name Māgha is dropped from the year (almanacs differ in which name they drop).`), after its margins.
 */
function monthTitle(y: CalendarYear, m: CalendarMonth, n: OrrNames): string {
  const mg = marginsOf(y, m).map((g) => marginWords(g, n, true))
  const head = `${monthText(m, n)}: ${n.dateTime(m.start)} to ${n.dateTime(m.end)}${m.adhika ? `; ${statusWords(m, n)}` : ''}${mg.length ? `; ${mg.join('; ')}` : ''}`
  return m.kshayaFollows ? `${head}. ${kshayaMonthTitle(m.name)}` : head
}

const K = (t: string, lang?: string): Tok => ({ t, k: true, ...(lang ? { lang } : {}) })

/** Line 1: the year's bounds and its count of lunations, longest first. */
export function yearLine1(y: CalendarYear, n: OrrNames): Tok[][] {
  const d = (jd: number): Tok => ({ t: n.date(jd), title: `New moon ${n.dateTime(jd)}` })
  // `to`, never a text arrow: no bundled face has U+2192 (ruling W3)
  const tail = joinParts([d(y.start), K('to'), d(y.end)], [{ t: n.num(String(y.months.length)) }, K('lunations')])
  return [[K('Amānta', 'sa-Latn'), K('year'), ...tail], tail]
}

/** The kṣaya month's status in words, as line 2's title and the spoken list say it (`the kṣaya month (two saṃkrāntis, Mārgaśīrṣa omitted)`). */
const kshayaWords = (m: Pick<CalendarMonth, 'name'>, n: Pick<OrrNames, 'masa'>): string => `the kṣaya month (two saṃkrāntis, ${droppedText(m, n)} omitted)`

/** A month by name with the kṣaya month's status in words (`Kārttika, the kṣaya month (two saṃkrāntis, Mārgaśīrṣa omitted)`). */
export const monthStatusText = (m: CalendarMonth, n: Pick<OrrNames, 'masa'>): string => `${monthText(m, n)}${m.kshayaFollows ? `, ${kshayaWords(m, n)}` : ''}`

/**
 * The words that tell the instant's month from the day's (its month by sunrise), where they differ (IN-orrery §13.4);
 * the day's month with its kṣaya status, as the calendar lines tag it (review 3: from the new moon after the kṣaya
 * lunation to the next sunrise they said only `Kārttika`).
 */
function dayMonthWords(y: CalendarYear, i: number, day: number, n: Pick<OrrNames, 'masa' | 'dateTime'>): string | null {
  if (day < 0 || i < 0 || day === i) return null
  return `the instant’s month is ${monthText(y.months[i]!, n)}, from its new moon at ${n.dateTime(y.months[i]!.start)}; the day’s month by sunrise is ${monthStatusText(y.months[day]!, n)}, the calendar lines’ month`
}

/** Line 2's Sun at the instant: `Sun`, its sign and the in-sign degree from the series (none outside it). */
function yearSunToks(r: YearRec, t: number, n: OrrNames): Tok[] {
  const lon = sunAt(r, t)
  const s = sunSignAt(r.y, t)
  return lon === null ? [] : [K('Sun'), { t: n.sign(s), lang: n.signLang(false) }, { t: angleText(Math.max(0, lon - 30 * s), n.fmt, { unit: 'dm' }) }]
}

/**
 * The spoken line's Sun at the instant (`Sun Vṛṣabha 16 degrees 34 minutes`), in the display's numerals (SCOPE C163:
 * `angleSpoken` writes those of `n.fmt`, SCOPE C173(a)), empty outside the series.
 */
function yearSunSaid(r: YearRec, t: number, n: OrrNames): string {
  const lon = sunAt(r, t)
  const s = sunSignAt(r.y, t)
  return lon === null ? '' : `Sun ${n.sign(s)} ${angleSpoken(Math.max(0, lon - 30 * s), n.fmt, { unit: 'dm' })}`
}

/**
 * The texts of the view instant's sky in the Year (IN-orrery §7; IK.md §9 `noonScanAt`): line 2's Sun as the card holds
 * it (`runTexts`), in the names of `n`, and as the spoken list says it, in those of `said`; none outside the series.
 */
export function yearSunTexts(r: YearRec, t: number, n: OrrNames, said: OrrNames): string[] {
  const toks = yearSunToks(r, t, n)
  return toks.length ? [...runTexts(toks), yearSunSaid(r, t, said)] : []
}

/**
 * Line 2: the instant, `now` or `instant`, the month holding it and the Sun (held inside its sign), longest first.
 * From a new moon to the next sunrise (`day`, the index of the day's month by sunrise, `dayMonthAt`, differs) the
 * month says so: `Jyeṣṭha (day: Adhika Jyeṣṭha)`, `Pauṣa (day: Kārttika kṣaya)` where the day's month is the kṣaya
 * month, shorter with the day's month in the month's title only. The kṣaya
 * month names its dropped name as the calendar lines and line 4 do, `Kārttika kṣaya (Mārgaśīrṣa omitted)`, shortest
 * `Kārttika kṣaya` with the dropped name in its title (IN-orrery §13.4; review 2: a bare `Kārttika kṣaya` read as the
 * month lost).
 */
export function yearLine2(r: YearRec, t: number, isNow: boolean, n: OrrNames, day = -1): Tok[][] {
  const i = monthAt(r.y, t)
  const m = i < 0 ? null : r.y.months[i]!
  const name = m ? monthText(m, n) : null
  const differs = dayMonthWords(r.y, i, day, n)
  const title = differs ? `${differs[0]!.toUpperCase()}${differs.slice(1)}` : undefined
  const ks = m?.kshayaFollows ? { dropped: droppedText(m, n), title: `${name}, ${kshayaWords(m, n)}` } : null
  const short: Tok[] = m && name ? [{ t: name, lang: n.langOf(name), ...(title || ks ? { title: title ?? ks!.title } : {}) }, ...(ks ? [{ ...K('kṣaya', 'sa-Latn'), title: ks.title }] : [])] : []
  const month: Tok[] = ks ? [...short, { t: `(${ks.dropped}`, lang: n.langOf(ks.dropped), title: ks.title }, { ...K('omitted)'), title: ks.title }] : short
  // the day's month, a kṣaya month with its term (`(day: Kārttika kṣaya)`, the term titled with its status; review 3)
  const dayM = differs ? r.y.months[day]! : null
  const dayName = dayM ? monthText(dayM, n) : null
  const dayKs = dayM?.kshayaFollows ? `${dayName}, ${kshayaWords(dayM, n)}` : null
  const withDay: Tok[] = dayName
    ? [...month, K('(day:'), { t: dayKs ? dayName : `${dayName})`, lang: n.langOf(dayName), ...(title ? { title } : {}) }, ...(dayKs ? [{ ...K('kṣaya)', 'sa-Latn'), title: dayKs }] : [])]
    : month
  const sun = yearSunToks(r, t, n)
  const head: Tok[] = [{ t: n.dateTime(t) }]
  const now = [K(isNow ? 'now' : 'instant')]
  const plain = [joinParts(head, now, month, sun), joinParts(head, month, sun), ...(ks ? [joinParts(head, short, sun)] : [])]
  return dayName ? [joinParts(head, now, withDay, sun), joinParts(head, withDay, sun), ...plain] : plain
}

/** How a month is named on lines 3 and 4: with its margin and arc, its margin, its margin short, or its name alone. */
type Depth = 'full' | 'noArc' | 'short' | 'name'
const DEPTHS: readonly Depth[] = ['full', 'noArc', 'short', 'name']

function marginToks(g: Margin | null, depth: Depth, n: OrrNames): Tok[] {
  if (!g || depth === 'name') return []
  const q = marginParts(g, n)
  const sign: Tok = { t: q.sign, lang: n.signLang(false) }
  if (depth === 'short') return [{ t: `${q.h} h` }, K(q.rel), sign]
  return [K('new moon'), { t: `${q.h} h` }, ...(depth === 'full' ? [{ t: `(${q.arc}′)` }] : []), K(q.rel), sign, K('saṃkrānti', 'sa-Latn')]
}

/** The flag a line 3 or 4 token carries (T-EQ): `adhika:<i>`, `kshaya:<i>`, i the month's index. */
const flagOf = (kind: 'adhika' | 'kshaya', i: number): string => `${kind}:${i}`

/** Line 3: the adhika months, each with its decisive margin, longest first; `No adhika month this year` when none. */
export function yearLine3(y: CalendarYear, n: OrrNames): Tok[][] {
  const ad = y.months.flatMap((m, i) => (m.adhika ? [{ m, i }] : []))
  if (!ad.length) return [[K('No'), K('adhika', 'sa-Latn'), K('month this year')]]
  return DEPTHS.map((depth) =>
    joinParts(
      ...ad.map(({ m, i }) => {
        const name = monthText(m, n)
        const mg = decisiveMargin(y, m)
        const more = marginToks(mg, depth, n)
        return [{ t: more.length && depth !== 'short' ? `${name}:` : name, lang: n.langOf(name), title: monthTitle(y, m, n), data: { flag: flagOf('adhika', i) } }, ...more]
      }),
    ),
  )
}

/** Line 4: the kṣaya month with its kept and dropped names and its decisive margin; `No kṣaya month this year` when none. */
export function yearLine4(y: CalendarYear, n: OrrNames): Tok[][] {
  const ks = y.months.flatMap((m, i) => (m.kshayaFollows ? [{ m, i }] : []))
  if (!ks.length) return [[K('No'), K('kṣaya', 'sa-Latn'), K('month this year')]]
  return DEPTHS.map((depth) =>
    joinParts(
      ...ks.map(({ m, i }) => {
        const kept = monthText(m, n)
        const dropped = droppedText(m, n)
        const more = marginToks(decisiveMargin(y, m), depth, n)
        return [K('Kṣaya', 'sa-Latn'), ...(depth === 'name' ? [] : [K('month')]), { t: kept, lang: n.langOf(kept), title: monthTitle(y, m, n), data: { flag: flagOf('kshaya', i) } }, { t: `(${dropped}`, lang: n.langOf(dropped) }, K(more.length && depth !== 'short' ? 'omitted):' : 'omitted)'), ...more]
      }),
    ),
  )
}

/** The lines that hold for the whole record (1, 3 and 4), kept per record and names: a step builds only line 2. */
export interface YearRecLines {
  l1: LineIn
  l3: LineIn
  l4: LineIn
}

export function yearRecLines(y: CalendarYear, n: OrrNames): YearRecLines {
  return { l1: { forms: yearLine1(y, n) }, l3: { forms: yearLine3(y, n) }, l4: { forms: yearLine4(y, n) } }
}

/**
 * The readout's five lines in the Year scope: the record's own lines `rec` (`yearRecLines`, which a step of the instant
 * does not build again), line 2 at the instant, and on line 5 the note of the texts the drawing leaves out (`note`,
 * `yearLeftLine`; empty where none is).
 */
export function yearLines(r: YearRec, t: number, isNow: boolean, n: OrrNames, rec: YearRecLines = yearRecLines(r.y, n), day = -1, note: LineIn = null): LineIn[] {
  return [rec.l1, { forms: yearLine2(r, t, isNow, n, day) }, rec.l3, rec.l4, note]
}

/** The engine's adhika and kṣaya months lines 3 and 4 must name (T-EQ), each once. */
export function wantedYearFlags(y: CalendarYear): string[] {
  return y.months.flatMap((m, i) => [...(m.adhika ? [flagOf('adhika', i)] : []), ...(m.kshayaFollows ? [flagOf('kshaya', i)] : [])])
}

/** The Year's T-EQ check's rule-line label: its own name and words, beside PA2's `flags` check the inspector keeps. */
const MONTHS_LABEL = 'readout = engine months'

/** T-EQ (fail closed): every form of lines 3 and 4 names exactly the engine's adhika and kṣaya months. */
export function yearFlagsCheck(y: CalendarYear, n: OrrNames): CheckResult {
  const want = wantedYearFlags(y)
  const l3 = yearLine3(y, n)
  const l4 = yearLine4(y, n)
  for (const a of l3) for (const b of l4) {
    const c = flagsCheck(namedFlags([...a, ...b]), want)
    if (!c.ok) return fail('months', MONTHS_LABEL, c.withheldText)
  }
  return pass('months', MONTHS_LABEL)
}

/** The spoken list's lines that hold for the whole record: its bounds, each month, each margin (kept per record). */
export interface YearSpokenRec {
  head: string
  body: string[]
}

/** The record's own spoken lines (`yearSpoken` adds the instant's line and the frame). */
export function yearSpokenRec(y: CalendarYear, n: OrrNames): YearSpokenRec {
  const nAd = y.months.filter((m) => m.adhika).length
  const nKs = y.months.filter((m) => m.kshayaFollows).length
  const head = `Amānta year from ${n.dateTime(y.start)} to ${n.dateTime(y.end)}: ${n.num(String(y.months.length))} lunations, ${n.num(String(nAd))} adhika, ${n.num(String(nKs))} kṣaya`
  const body = y.months.map((m) => {
    const sk = y.sankrantis.filter((k) => k.jdUt > m.start && k.jdUt <= m.end).map((k) => `${n.sign(k.sign)} saṃkrānti ${n.dateTime(k.jdUt)}`)
    // (an adhika month's status says it has no saṃkrānti)
    const parts = [`${n.dateTime(m.start)} to ${n.dateTime(m.end)}`, ...(sk.length ? [sk.join(', ')] : []), ...(m.adhika ? [statusWords(m, n)!] : [])]
    // (the kṣaya month's status in ruling C35's sentence, as its titles say it)
    return `${monthText(m, n)}: ${parts.join('; ')}${m.kshayaFollows ? `. ${kshayaMonthTitle(m.name)}` : ''}`
  })
  for (const g of y.margins) body.push(`Margin at the new moon of ${n.dateTime(g.newMoonJdUt)}: ${marginWords(g, n, true)}`)
  return { head, body }
}

/**
 * The spoken list and Copy as text (IN-orrery §13.4): the bounds, the instant's month and the Sun, the texts the drawing
 * leaves out (`note`, `yearLeftSpoken`), each month with its new moons, its saṃkrāntis and its status, each margin in
 * words, and the frame. `rec` is the record's own lines, `yearSpokenRec`, which a step of the instant does not format
 * again.
 */
export function yearSpoken(r: YearRec, t: number, isNow: boolean, n: OrrNames, frame: string, rec: YearSpokenRec = yearSpokenRec(r.y, n), day = -1, note: string | null = null): string[] {
  const y = r.y
  const i = monthAt(y, t)
  const differs = dayMonthWords(y, i, day, n)
  const m = i < 0 ? null : y.months[i]!
  // (the kṣaya month with its status, as line 2 shows it: review 2, the spoken line and the dial's name dropped it)
  const month = m ? monthStatusText(m, n) : 'no month of this year'
  const sun = yearSunSaid(r, t, n)
  const now = `${n.dateTime(t)}${isNow ? ', now' : ''}: ${month}${differs ? `; ${differs}` : ''}${sun ? `; ${sun}` : ''}`
  return [rec.head, now, ...(note ? [note] : []), ...rec.body, frame]
}

/** The texts a placement leaves out: the months whose label, and those whose margin callout, no place clears. */
export type YearLeft = Pick<YearPlacement, 'labelsLeft' | 'calloutsLeft'>

/**
 * The texts left out in words (ruling C21; IN-orrery §13.3), as the spoken list, Copy as text, the dial's name and the
 * note's title say them: `Not drawn on the spiral, no place clear of the other texts and strokes: the label of Pauṣa,
 * the kṣaya month (two saṃkrāntis, Māgha omitted). The month table names every month`; null where none is left out.
 */
export function yearLeftSpoken(y: CalendarYear, left: YearLeft, n: OrrNames): string | null {
  const items = [
    ...left.labelsLeft.map((i) => `the label of ${monthStatusText(y.months[i]!, n)}`),
    ...left.calloutsLeft.map((i) => {
      const m = y.months[i]!
      const g = decisiveMargin(y, m)
      return `the margin callout of ${monthStatusText(m, n)}${g ? `: ${marginWords(g, n, true)}` : ''}`
    }),
  ]
  return items.length ? `Not drawn on the spiral, no place clear of the other texts and strokes: ${items.join('; ')}. The month table names every month` : null
}

/**
 * The card's note of the texts left out (ruling C21; IN-orrery §13.3, §13.4), on line 5, which the Year leaves empty
 * otherwise (the title row has no room for words beside its controls), longest first: `Not drawn, no clear place on the
 * spiral: the label of Pauṣa kṣaya (Māgha omitted)`, then `Not drawn: the label of …`, `Not drawn: Pauṣa kṣaya label`,
 * `Not drawn: Pauṣa kṣaya`; each token titled with the full words. Each month token names what it stands for
 * (`data-left`, `label:<i>` or `callout:<i>`), so the test holds every form to the placement. Null where none is left out.
 */
export function yearLeftLine(y: CalendarYear, left: YearLeft, n: OrrNames): LineIn {
  const title = yearLeftSpoken(y, left, n)
  if (title === null) return null
  const T = (k: Tok): Tok => ({ ...k, title })
  // a month by name: the kṣaya month with its term, and in the longer forms with its dropped name (as line 2 and line 4)
  const name = (i: number, kind: 'label' | 'callout', full: boolean): Tok[] => {
    const m = y.months[i]!
    const t = monthText(m, n)
    const head = T({ t, lang: n.langOf(t), data: { left: `${kind}:${i}` } })
    if (!m.kshayaFollows) return [head]
    const d = droppedText(m, n)
    return [head, T(K('kṣaya', 'sa-Latn')), ...(full ? [T({ t: `(${d}`, lang: n.langOf(d) }), T(K('omitted)'))] : [])]
  }
  const items = (depth: number): Tok[][] =>
    (['label', 'callout'] as const).flatMap((kind) =>
      (kind === 'label' ? left.labelsLeft : left.calloutsLeft).map((i) => {
        const what = kind === 'label' ? 'label' : 'margin'
        if (depth <= 1) return [T(K(`the ${what} of`)), ...name(i, kind, true)]
        return depth === 2 ? [...name(i, kind, false), T(K(what))] : name(i, kind, false)
      }),
    )
  const head = (depth: number): Tok[] => (depth === 0 ? [T(K('Not drawn, no clear place on the spiral:'))] : [T(K('Not drawn:'))])
  return { forms: [0, 1, 2, 3].map((depth) => [...head(depth), ...joinParts(...items(depth))]) }
}

/** The inspector's year lines (IN-orrery §13.4): each adhika and kṣaya month with both its margins. */
export function yearInspectorLines(y: CalendarYear, n: OrrNames): string[] {
  const out = y.months.filter((m) => m.adhika || m.kshayaFollows).map((m) => monthTitle(y, m, n))
  return out.length ? out : [`Amānta year from ${n.date(y.start)} to ${n.date(y.end)}: no adhika and no kṣaya month`]
}

// ---------------------------------------------------------------------------------------------- checks

const RECORD = 'adhika ⇔ 0 saṃkrānti'

/**
 * The record on its own data (fail closed): the months tile [start, end); 12 + adhika − kṣaya of them; 12 saṃkrāntis,
 * Meṣa to Mīna, ascending; per month its saṃkrāntis in (start, end]: 0 ⇔ adhika, 2 ⇔ kṣaya (panchanga §12.2); an
 * adhika run crosses no spoke (the series' λ☉ at its two new moons in one sign); the series at each saṃkrānti on its
 * sign boundary within 1e-4°; the series within the kit's bound.
 */
export function yearRecordChecks(r: YearRec): CheckResult[] {
  const y = r.y
  const series = checkSeries('Sun series', null, y.sun.maxErrorDeg)
  const bad = (why: string): CheckResult[] => [series, fail('year', RECORD, why)]
  if (y.months.length < 12 || y.months.length > 13) return bad(`${y.months.length} months`)
  const nAd = y.months.filter((m) => m.adhika).length
  const nKs = y.months.filter((m) => m.kshayaFollows).length
  if (y.months.length !== 12 + nAd - nKs) return bad(`${y.months.length} months with ${nAd} adhika and ${nKs} kṣaya`)
  if (y.months[0]!.start !== y.start || y.months[y.months.length - 1]!.end !== y.end) return bad('the months do not run from the year’s start to its end')
  for (let i = 1; i < y.months.length; i++) if (y.months[i]!.start !== y.months[i - 1]!.end) return bad(`month ${i + 1} does not start at the new moon that ends month ${i}`)
  if (y.sankrantis.length !== 12 || y.sankrantis.some((k, i) => k.sign !== i || (i > 0 && k.jdUt <= y.sankrantis[i - 1]!.jdUt))) return bad('the saṃkrāntis are not Meṣa to Mīna in order')
  for (const [i, m] of y.months.entries()) {
    const c = y.sankrantis.filter((k) => k.jdUt > m.start && k.jdUt <= m.end).length
    if ((c === 0) !== m.adhika || (c === 2) !== m.kshayaFollows || c > 2) return bad(`month ${i + 1} holds ${c} saṃkrāntis but is flagged ${m.adhika ? 'adhika' : m.kshayaFollows ? 'kṣaya' : 'neither'}`)
    if (m.adhika) {
      const a = r.sun.at(m.start)
      const b = r.sun.at(m.end)
      if (a === null || b === null) return bad(`the Sun series does not hold month ${i + 1}`)
      const tol = y.sun.maxErrorDeg
      const next = 30 * (Math.floor((a + tol) / 30) + 1)
      if (next < a + ((b - a + 360) % 360) - tol) return bad(`the adhika month ${i + 1}’s run crosses the spoke at ${next % 360}°`)
    }
  }
  for (const k of y.sankrantis) {
    const v = r.sun.at(k.jdUt)
    if (v !== null && Math.abs(wrap180(v - 30 * k.sign)) > SANKRANTI_TOL) return bad(`the Sun series at the saṃkrānti of sign ${k.sign + 1} is ${Math.abs(wrap180(v - 30 * k.sign))}° off its boundary`)
  }
  return [series, pass('year', RECORD)]
}

/** The day-month check's rule-line label (its pending form, while the day record computes, carries it too). */
export const DAY_MONTH = 'year month = day month'

/**
 * T-EQ (fail closed): the record's month at the day record's sunrise is the day record's own amānta month, by name,
 * adhika and kṣaya (the Year and the calendar lines name the day's month alike); nothing to compare where the record
 * has no sunrise or month, or its sunrise lies outside the year.
 */
export function dayMonthCheck(y: CalendarYear, p: Pick<DayPanchanga, 'sun' | 'masa'>, n: Pick<OrrNames, 'masa'>): CheckResult {
  const i = dayMonthAt(y, p)
  const d = p.masa?.amanta
  if (i < 0 || !d) return pass('daymonth', DAY_MONTH)
  const m = y.months[i]!
  if (m.name === d.name && m.adhika === d.adhika && !!m.kshayaFollows === !!d.kshayaFollows) return pass('daymonth', DAY_MONTH)
  const word = (x: Pick<CalendarMonth, 'name' | 'adhika'> & { kshayaFollows?: boolean }): string => `${monthText(x, n)}${x.kshayaFollows ? ' (kṣaya)' : ''}`
  return fail('daymonth', DAY_MONTH, `the amānta year’s month at the day’s sunrise is ${word(m)}, the day record’s ${word(d)}`)
}

/**
 * The drawing (fail closed): J + 1 new moons, 12 spokes, J runs, no instant of a run outside the series, and every
 * spiral point read back on both axes by the spiral's own check (`spiralOff`: the base's points, `instantOff`: the
 * instant's and its run's).
 */
export function yearDrawnCheck(y: CalendarYear, counts: Readonly<Record<string, number>>, instantOff = 0): CheckResult {
  const J = y.months.length
  const off = (counts.spiralOff ?? 0) + instantOff
  const ok = counts.yearNewMoons === J + 1 && counts.spokes === 12 && counts.yearRuns === J && !counts.spiralGaps && !off && (counts.spiralRead ?? 0) > 0
  const label = `${J} lunations`
  const bad = [`drawn: ${counts.yearNewMoons ?? 0} new moons, ${counts.spokes ?? 0} spokes, ${counts.yearRuns ?? 0} runs`, ...(counts.spiralGaps ? [`${counts.spiralGaps} instants outside the Sun series`] : []), ...(off ? [`${off} spiral point${off === 1 ? '' : 's'} off the Sun at the time ${off === 1 ? 'its' : 'their'} radius stands for`] : []), ...(counts.spiralRead ? [] : ['no spiral point read'])]
  return ok ? pass('spiral', label) : fail('spiral', label, `${bad.join(', ')}; the record has ${J} months`)
}

/** The spiral's own check's bounds: a point's time from its radius within 1 s of its instant, its angle within 0.01° of F1(λ☉) then. */
const SPIRAL_SEC = 1
const SPIRAL_DEG = 0.01

/** A spiral point to read back: where it is drawn, the instant it stands for, and its radial offset (an adhika stroke's). */
export interface SpiralPt {
  p: Pt
  t: number | undefined
  dr: number
}

/**
 * The points of the spiral's marks (IN-orrery §13.2; a mark the frames place, so not the legend's swatches): every
 * vertex of a run and of the elapsed run (its instant, the `year` frame's value), every vertex of an adhika stroke (its
 * instant, `t` beside the `dial` frame's longitude, and the stroke's offset `data-dr`), each new moon's and the
 * instant's dot (`data-jd`).
 */
export function spiralPoints(marks: readonly Mark[]): SpiralPt[] {
  const out: SpiralPt[] = []
  for (const m of marks) {
    if (!m.frame) continue
    if (m.t === 'path' && /\borr-yr-(sp|el|ad)\b/.test(m.cls)) {
      const tag = 'path' in m.frame ? m.frame.path : null
      const ad = /\borr-yr-ad\b/.test(m.cls)
      const dr = typeof m.data?.dr === 'number' ? m.data.dr : 0
      m.pieces.forEach((piece, k) => piece.forEach((p, j) => out.push({ p, t: ad ? tag?.[k]?.[j]?.t : tag?.[k]?.[j]?.v, dr })))
    } else if (m.t === 'circle' && /\borr-yr-(nm|vi)\b/.test(m.cls)) out.push({ p: [m.cx, m.cy], t: typeof m.data?.jd === 'number' ? m.data.jd : undefined, dr: 0 })
  }
  return out
}

/**
 * The spiral frame's own check (INSTRUMENTS T1-01 Tests; IN-orrery §13.2), on both axes: each point's radius, less its
 * offset, read back to a time within 1 s of the instant it stands for, and its angle within 0.01° of F1(λ☉) at that
 * time. The points off, each in words (a point with no instant is off).
 */
export function spiralOff(pts: readonly SpiralPt[], r: YearRec, yg: YGeom): string[] {
  const off: string[] = []
  for (const { p, t, dr } of pts) {
    const tr = radialRInv(yg.tf, Math.hypot(p[0] - yg.cx, p[1] - yg.cy) - dr)
    const lon = r.sun.at(tr)
    const dt = t === undefined ? Infinity : Math.abs(tr - t) * 86400
    const da = lon === null ? Infinity : Math.abs(wrap180(angleAt(yg.cx, yg.cy, p[0], p[1]) - dialTheta(yg.f, lon)))
    if (!(dt <= SPIRAL_SEC) || !(da <= SPIRAL_DEG)) off.push(`the point at (${p[0].toFixed(1)}, ${p[1].toFixed(1)}): ${dt.toFixed(3)} s from its instant, ${da.toFixed(4)}° from the Sun then`)
  }
  return off
}

/** A scene with the spiral check's counts over the given marks added (`spiralRead`, `spiralOff`). */
function withSpiralCounts(sc: Scene, marks: readonly Mark[], r: YearRec, yg: YGeom): Scene {
  const pts = spiralPoints(marks)
  const off = spiralOff(pts, r, yg).length
  return { ...sc, counts: { ...sc.counts, spiralRead: (sc.counts.spiralRead ?? 0) + pts.length, spiralOff: (sc.counts.spiralOff ?? 0) + off } }
}

// ---------------------------------------------------------------------------------------------- geometry

/** The Year's frames at a body's geometry: the Sky frame (spin 0) and the radial time frame of the spiral. */
export interface YGeom {
  f: DialFrame
  tf: RadialTimeFrame
  cx: number
  cy: number
  /** The band's inner edge (the spokes' end, the labels' limit). */
  rS: number
  r0: number
}

export function yGeom(g: OrrGeomAt, y: Pick<CalendarYear, 'start' | 'end'>): YGeom {
  const f: DialFrame = { sky: g.frame.sky, spin: 0 }
  return { f, tf: { r0: Y_R0 * g.k, r1: (Y_R0 + Y_SPAN) * g.k, t0: y.start, t1: y.end }, cx: g.cx, cy: g.cy, rS: g.R.s, r0: Y_R0 * g.k }
}

/** A vertex of a month's run: its instant, the Sun's longitude there and its point. */
export interface Vertex {
  t: number
  lon: number
  p: Pt
}

/**
 * A month's run from `a` to `b` (its new moons, or its new moon and the instant): the series' Hermite value at each
 * end and the engine's daily samples between, at radius r(t) + dr. Null where the series does not hold an end.
 */
export function runOf(r: YearRec, yg: YGeom, a: number, b: number, dr = 0): Vertex[] | null {
  const la = r.sun.at(a)
  const lb = r.sun.at(b)
  if (la === null || lb === null) return null
  const at = (t: number, lon: number): Vertex => ({ t, lon, p: dialPoint(yg.f, lon, radialR(yg.tf, t) + dr) })
  const out = [at(a, la)]
  for (const p of r.y.sun.patches)
    for (let j = 0; j < p.n; j++) {
      const t = p.t0 + j * p.stepDays
      if (t > a && t < b) out.push(at(t, p.lon[j]!))
    }
  out.push(at(b, lb))
  return out
}

/** A run segment for the placement's tests: its month, and the extra clearance its stroke needs (the adhika's offset). */
interface Seg {
  a: Pt
  b: Pt
  i: number
  pad: number
}

/** Whether the segment a → b meets the box (Liang–Barsky). */
function segHitsBox(a: Pt, b: Pt, bx: Box): boolean {
  let t0 = 0
  let t1 = 1
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q >= 0
    const u = q / p
    if (p < 0) {
      if (u > t1) return false
      if (u > t0) t0 = u
    } else {
      if (u < t0) return false
      if (u < t1) t1 = u
    }
    return true
  }
  return clip(-dx, a[0] - bx.x0) && clip(dx, bx.x1 - a[0]) && clip(-dy, a[1] - bx.y0) && clip(dy, bx.y1 - a[1]) && t0 <= t1
}

/** Whether the segments a → b and c → d cross (a touch at an end is no crossing). */
function segsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const o = (p: Pt, q: Pt, r: Pt): number => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]))
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0
}

const dPtSeg = (p: Pt, a: Pt, b: Pt): number => {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const L = dx * dx + dy * dy
  const u = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0
  return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy)
}
const dPtBox = (p: Pt, b: Box): number => Math.hypot(Math.max(b.x0 - p[0], 0, p[0] - b.x1), Math.max(b.y0 - p[1], 0, p[1] - b.y1))
/** A box's distance to a segment: 0 where they meet. */
const dBoxSeg = (b: Box, a: Pt, c: Pt): number =>
  segHitsBox(a, c, b)
    ? 0
    : Math.min(
        dPtBox(a, b),
        dPtBox(c, b),
        dPtSeg([b.x0, b.y0], a, c),
        dPtSeg([b.x1, b.y0], a, c),
        dPtSeg([b.x0, b.y1], a, c),
        dPtSeg([b.x1, b.y1], a, c),
      )
const boxesMeet = (a: Box, b: Box): boolean => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
const boxAt = (c: Pt, w: number, h: number): Box => ({ x0: c[0] - w / 2, y0: c[1] - h / 2, x1: c[0] + w / 2, y1: c[1] + h / 2 })

/** The run segments in a 16 px grid (a box asks only the cells it covers). */
class SegGrid {
  private cells = new Map<number, Seg[]>()
  private static readonly C = 16
  private key = (x: number, y: number): number => (x + 256) * 4096 + (y + 256)
  add(s: Seg): void {
    const C = SegGrid.C
    const x0 = Math.floor(Math.min(s.a[0], s.b[0]) / C)
    const x1 = Math.floor(Math.max(s.a[0], s.b[0]) / C)
    const y0 = Math.floor(Math.min(s.a[1], s.b[1]) / C)
    const y1 = Math.floor(Math.max(s.a[1], s.b[1]) / C)
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++) {
        const k = this.key(x, y)
        const l = this.cells.get(k)
        if (l) l.push(s)
        else this.cells.set(k, [s])
      }
  }
  near(b: Box): Seg[] {
    const C = SegGrid.C
    const out = new Set<Seg>()
    for (let x = Math.floor(b.x0 / C); x <= Math.floor(b.x1 / C); x++) for (let y = Math.floor(b.y0 / C); y <= Math.floor(b.y1 / C); y++) for (const s of this.cells.get(this.key(x, y)) ?? []) out.add(s)
    return [...out]
  }
}

// ---------------------------------------------------------------------------------------------- placement

/** A run of a label line: its text, its language and whether it is a key word (`--text-3`). */
export interface LabelRun {
  t: string
  lang?: string
  k?: boolean
}
/** A label's lines. */
type Form = LabelRun[][]

/**
 * A Sanskrit term as the drawn labels and callouts write it: in the label mode's script with its tag (`kṣaya`, `क्षय`),
 * as the calendar lines and the month names beside it (IN-orrery §13.3; review 2: `पौष · kṣaya (माघ omitted)`).
 */
const termRun = (q: Parameters<typeof qual>[0], n: Pick<OrrNames, 'hi'>): LabelRun => {
  const x = qual(q, n.hi ? 'hi' : 'iast')
  return { t: x.text, k: true, ...(x.lang ? { lang: x.lang } : {}) }
}

/** A month label's forms (IN-orrery §13.3): one line; the adhika and kṣaya months may stack theirs. */
export function labelForms(m: CalendarMonth, n: OrrNames): Form[] {
  const base = n.masa(m.name, false)
  const name: LabelRun = { t: base, lang: n.langOf(base) }
  if (m.adhika) {
    const full = n.masa(m.name, true)
    const word = full.slice(0, full.length - base.length).trim()
    return [[[{ t: full, lang: n.langOf(full) }]], [[{ t: word, lang: n.langOf(word) }], [name]]]
  }
  if (m.kshayaFollows) {
    const d = droppedText(m, n)
    const kept: LabelRun[] = [name, { t: '·', k: true }, termRun(KSHAYA_MONTH_WORD, n)]
    const omitted: LabelRun[] = [{ t: `(${d}`, lang: n.langOf(d) }, { t: 'omitted)', k: true }]
    return [[[...kept, ...omitted]], [kept, omitted], [kept, [omitted[0]!], [omitted[1]!]]]
  }
  return [[[name]]]
}

/**
 * A callout's forms (IN-orrery §13.3), widest first: `new moon 4.48 h before` / `Mithuna saṃkrānti` (INSTRUMENTS
 * T1-01's words); `new moon 4.48 h` / `before Mithuna`; `4.48 h before Mithuna` on one line; `4.48 h before` /
 * `Mithuna`; then three lines, with and without `new moon` (its leader ends at a new moon).
 */
export function calloutForms(g: Margin, n: OrrNames): Form[] {
  const q = marginParts(g, n)
  const sign: LabelRun = { t: q.sign, lang: n.signLang(false) }
  const h: LabelRun = { t: `${q.h} h` }
  const rel: LabelRun = { t: q.rel, k: true }
  const nm: LabelRun = { t: 'new moon', k: true }
  return [[[nm, h, rel], [sign, termRun(SANKRANTI_WORD, n)]], [[nm, h], [rel, sign]], [[h, rel, sign]], [[h, rel], [sign]], [[nm], [h, rel], [sign]], [[h], [rel], [sign]]]
}

const lineW = (l: readonly LabelRun[], weight: 400 | 500 | 600, m: MeasureFn): number => l.reduce((a, r, i) => a + m(r.t, LAB_PX, weight) + (i ? RUN_GAP : 0), 0)
const formSize = (f: Form, weight: 400 | 500 | 600, m: MeasureFn): { w: number; h: number } => ({ w: Math.max(...f.map((l) => lineW(l, weight, m))), h: EM + LINE_PITCH * (f.length - 1) })

/** A text the placement has placed, for its rules: its box, whether it is a callout, and a label's month. */
interface PlacedBox {
  box: Box
  callout: boolean
  month?: number
}

/**
 * A label's place: its form's index, its middle and box, its cost before the rules are read (slide, offset, form) and
 * after the rules that read no other text (undefined: not yet read; null: one fails).
 */
interface LabelCand {
  fi: number
  c: Pt
  box: Box
  base: number
  cost: number | null | undefined
}

/** A place whose rules that read no other text hold (its cost read, a number). */
type Costed = LabelCand & { cost: number }

/** A callout's place, its leader, and the reserved labels its place moves (each to the place it was found). */
interface CalloutAt {
  p: Placed
  leader: [Pt, Pt]
  moved: Map<number, { at: Placed; cost: number }>
}

/** The middles of a placed text's lines (its box holds 1 + (h − EM) / LINE_PITCH lines, LINE_PITCH apart). */
const lineMids = (b: Box): number[] => Array.from({ length: Math.round((b.y1 - b.y0 - EM) / LINE_PITCH) + 1 }, (_, j) => b.y0 + EM / 2 + j * LINE_PITCH)

/** A placed text: its form, its middle and its box. */
export interface Placed {
  form: Form
  c: Pt
  box: Box
  weight: 400 | 500 | 600
}

export interface YearPlacement {
  /** Each month's run (null where the series does not hold it). */
  runs: (Vertex[] | null)[]
  spokes: [Pt, Pt][]
  labels: (Placed | null)[]
  callouts: { month: number; g: Margin; at: Placed; leader: [Pt, Pt] }[]
  centre: Box
  /** The months whose label no place clears, and those whose margin callout none clears (left out, never silently: C21). */
  labelsLeft: number[]
  calloutsLeft: number[]
}

/** The weight of a month's label: 600 for the adhika and the kṣaya month (the word names it; the weight is a second signal). */
const labelWeight = (m: CalendarMonth): 500 | 600 => (m.adhika || m.kshayaFollows ? 600 : 500)

/** The centre's two lines: `Śaka <n>` (600 12 px) 7 px above the middle, `amānta year` (400 10 px) 9 px below it. */
export const CENTRE = { saka: { dy: -7, px: 12 }, year: { dy: 9, px: 10 } } as const
/**
 * The centre's words: the era and the reckoning are Sanskrit terms, written in the label script as the drawing's labels
 * and the calendar lines write them (`शक`, `अमान्त` under Devanagari labels; review: `Śaka 1948` / `amānta year` stood
 * in IAST among Devanagari month names); `year` is English in every mode. The second line is two texts, the Sanskrit
 * word tagged and the English one not, a 10 px word space apart.
 */
function centreWords(n: Pick<OrrNames, 'hi'>): { saka: string; lang: 'sa-Latn' | 'sa-Deva'; amanta: string; year: string } {
  return { saka: n.hi ? ERA_SPELLED.shaka.deva : ERA_SPELLED.shaka.iast, lang: n.hi ? 'sa-Deva' : 'sa-Latn', amanta: qual(MASA_SYSTEM_WORDS.amanta, n.hi ? 'hi' : 'iast').text, year: 'year' }
}
const centreYearW = (n: Pick<OrrNames, 'hi'>, measure: MeasureFn): number => {
  const w = centreWords(n)
  return measure(w.amanta, CENTRE.year.px, 400) + RUN_GAP + measure(w.year, CENTRE.year.px, 400)
}
/** The widest `Śaka <n>` the centre holds: four digits in the display's numerals. */
const centreSakaW = (n: Pick<OrrNames, 'hi' | 'num'>, measure: MeasureFn): number => measure(`${centreWords(n).saka} ${n.num('0000')}`, CENTRE.saka.px, 600)

/**
 * What a placement reads from the names and the faces: each month's label forms and each decisive margin's callout
 * forms with their widths at the weights they are drawn in, and the centre's width. Equal words of another names
 * object place the same; a face that arrives, or other names, place again.
 */
function placedWords(y: CalendarYear, n: OrrNames, measure: MeasureFn): string {
  const sized = (forms: Form[], weight: 400 | 500 | 600): unknown[] => forms.map((f) => [f, formSize(f, weight, measure).w])
  return JSON.stringify([
    y.months.map((m) => sized(labelForms(m, n), labelWeight(m))),
    y.months.map((m) => {
      const g = decisiveMargin(y, m)
      return g ? sized(calloutForms(g, n), 400) : null
    }),
    centreSakaW(n, measure),
    centreYearW(n, measure),
  ])
}

/** The last placements (the card's check probe and its drawing ask the same one: IN-orrery §13.3, T-PERF). */
const PLACED: { key: readonly unknown[]; p: YearPlacement }[] = []
const PLACED_MAX = 4

/**
 * The placement for a record in a geometry (IN-orrery §13.3), deterministic: every label where it would stand alone
 * (the adhika and kṣaya months' first, then the others, the inner months first in each), kept as a reservation; the
 * callouts, clear of every reserved label where they can be, else of the adhika and kṣaya ones, else of neither; then
 * the labels, each at its reserved place while that is still clear, else at its least-cost clear candidate. A label or
 * callout no candidate clears is left out and counted. The last few placements are kept.
 */
export function yearPlacement(r: YearRec, yg: YGeom, n: OrrNames, measure: MeasureFn): YearPlacement {
  // keyed by the engine's record (the cache's object, the same across mounts) and by the words and sizes placed, never
  // by the names or the parsed record a mount makes afresh (the first build placed again at every cold mount and at
  // each day an hour's step crossed: S15 r1, a first paint of 131 ms and a scrub frame of 28 ms at 1440)
  const key = [r.y, measure, yg.cx, yg.cy, yg.rS, yg.r0, yg.tf.r1, yg.f.sky.orientation, yg.f.sky.direction, yg.f.sky.asc, placedWords(r.y, n, measure)]
  const hit = PLACED.find((e) => e.key.length === key.length && e.key.every((x, i) => x === key[i]))
  if (hit) return hit.p
  // a callout displaces a reserved label at a cost; where that leaves a text out, the callouts keep clear of the adhika
  // and kṣaya labels, then of every label: the first that leaves the fewest out
  const left = (q: YearPlacement): number => q.labelsLeft.length + q.calloutsLeft.length
  // (the labels' places and their static rules are the same in every mode: read once)
  const kept = new Map<number, LabelCand[]>()
  let p = placeYear(r, yg, n, measure, 'soft', kept)
  for (const mode of ['special', 'all'] as const) {
    if (!left(p)) break
    const q = placeYear(r, yg, n, measure, mode, kept)
    if (left(q) < left(p)) p = q
  }
  PLACED.unshift({ key, p })
  PLACED.length = Math.min(PLACED.length, PLACED_MAX)
  return p
}

/**
 * One placement: `soft`, a callout clear of the adhika and kṣaya labels where it can be (else displacing them at twice
 * the cost) and displacing another label at RESERVE_PEN; `special`, never displacing an adhika or kṣaya label; `all`,
 * never displacing any label. `candsKept`: each label's places with their static costs, which every mode shares.
 */
function placeYear(r: YearRec, yg: YGeom, n: OrrNames, measure: MeasureFn, keep: 'soft' | 'special' | 'all', candsKept: Map<number, LabelCand[]>): YearPlacement {
  const y = r.y
  const { cx, cy, rS, f } = yg
  const runs = y.months.map((m) => runOf(r, yg, m.start, m.end))
  const grid = new SegGrid()
  runs.forEach((v, i) => {
    if (!v) return
    const pad = y.months[i]!.adhika ? AD_OFF : 0
    for (let j = 1; j < v.length; j++) grid.add({ a: v[j - 1]!.p, b: v[j]!.p, i, pad })
  })
  const spokes: [Pt, Pt][] = Array.from({ length: 12 }, (_, s) => [dialPoint(f, 30 * s, yg.r0), dialPoint(f, 30 * s, rS)])
  const cw = Math.max(centreSakaW(n, measure), centreYearW(n, measure)) / 2 + 4
  const centre: Box = { x0: cx - cw, y0: cy + CENTRE.saka.dy - ((ASCENT + DESCENT) * CENTRE.saka.px) / 2 - 4, x1: cx + cw, y1: cy + CENTRE.year.dy - ((ASCENT + DESCENT) * CENTRE.year.px) / 2 + EM + 4 }
  const labels: (Placed | null)[] = y.months.map(() => null)
  // each label's cost where it stands (SPECIAL_CROSS or more: an adhika or kṣaya label across a spoke)
  const labelCost: number[] = y.months.map(() => 0)
  const callouts: YearPlacement['callouts'] = []
  // the months whose decisive margin no place clears
  const calloutsLeft: number[] = []
  // every text placed, with its kind (a label with its month), and the callouts' leaders
  const placed: PlacedBox[] = []
  const leaders: [Pt, Pt][] = []

  // the hard rules (IN-orrery §13.3), the cheap ones first
  const inBandOk = (b: Box): boolean => Math.hypot(Math.max(Math.abs(b.x0 - cx), Math.abs(b.x1 - cx)), Math.max(Math.abs(b.y0 - cy), Math.abs(b.y1 - cy))) <= rS - 3
  const spiralHit = (b: Box): boolean => grid.near(grow(b, SPIRAL_CLEAR + AD_OFF)).some((s) => segHitsBox(s.a, s.b, grow(b, SPIRAL_CLEAR + s.pad)))
  const spokeGap = (b: Box): number => spokes.reduce((d, [a, c]) => Math.min(d, dBoxSeg(b, a, c)), SPOKE_SOFT)
  // a text against those placed: 3 px from a label of its kind, 8 px between a label and a callout or two callouts,
  // never in a callout's column within a line pitch (the two would read as one block: `before Mithuna` over `Jyeṣṭha`),
  // and never beside another text's line on its baseline within 2 em (review: `ज्येष्ठ मिथुन`, 16 px apart, read as one
  // phrase; two months' labels so read as one name)
  const beside = (b: Box, o: Box): boolean => Math.max(o.x0 - b.x1, b.x0 - o.x1) < BESIDE_GAP && lineMids(b).some((u) => lineMids(o).some((v) => Math.abs(u - v) < LINE_PITCH / 2))
  const clashes = (b: Box, callout: boolean, o: PlacedBox): boolean => {
    if (!callout && !o.callout) return boxesMeet(grow(b, LABEL_GAP), o.box) || beside(b, o.box)
    if (boxesMeet(grow(b, CALLOUT_GAP), o.box)) return true
    const xo = Math.min(b.x1, o.box.x1) - Math.max(b.x0, o.box.x0)
    const gap = Math.max(o.box.y0 - b.y1, b.y0 - o.box.y1)
    if (xo > 0.3 * Math.min(b.x1 - b.x0, o.box.x1 - o.box.x0) && gap < LINE_PITCH) return true
    return beside(b, o.box)
  }
  // a leader's clearance from a text's box: DEVA_INK more where the labels, and so the callouts' sign names, are Devanagari
  const leaderClear = STROKE_CLEAR + (y.months.some((m) => labelForms(m, n)[0]!.some((l) => l.some((k) => k.lang === 'sa-Deva'))) ? DEVA_INK : 0)
  const textClash = (b: Box, callout: boolean): boolean => placed.some((o) => clashes(b, callout, o)) || leaders.some(([a, c]) => segHitsBox(a, c, grow(b, leaderClear)))
  const free = (b: Box): boolean => inBandOk(b) && !boxesMeet(b, centre)

  const special = (i: number): boolean => y.months[i]!.adhika || y.months[i]!.kshayaFollows
  const order = y.months.map((_, i) => i)
  const labelOrder = [...order.filter(special), ...order.filter((i) => !special(i))]
  // every label where it would stand alone, kept as a reservation: a callout pays RESERVE_PEN for each other month's
  // label it would displace and stays clear of the adhika and kṣaya months' (else pays twice that for them)
  for (const i of labelOrder) placeLabel(i)
  const reserved = placed.splice(0)
  const hardFirst = reserved.filter((o) => o.month !== undefined && special(o.month))
  const softFirst = reserved.filter((o) => o.month !== undefined && !special(o.month))
  // the callouts: each adhika and kṣaya month's decisive margin (one per new moon); a place that displaces a reserved
  // label is taken only where each label it displaces still finds a place of its own, else the least-cost place that
  // leaves one out (review: in the Metonic Adhika Jyeṣṭha years 1942 to 2037 the callout took Vaiśākha's only place)
  const seen = new Set<number>()
  y.months.forEach((m, i) => {
    const g = decisiveMargin(y, m)
    if (!g || seen.has(g.newMoonJdUt)) return
    seen.add(g.newMoonJdUt)
    const lon = r.sun.at(g.newMoonJdUt)
    if (lon === null) {
      calloutsLeft.push(i)
      return
    }
    const J0 = dialPoint(f, lon, radialR(yg.tf, g.newMoonJdUt))
    const forms = calloutForms(g, n)
    // in order: the adhika and kṣaya labels kept where they stand, then (`soft`) displaced at twice the cost; each first
    // keeping every label it displaces a place, then not
    const n0 = placed.length
    const fixed = [...hardFirst, ...(keep === 'all' ? softFirst : [])]
    const soft = keep === 'all' ? [] : softFirst.map((o) => ({ ...o, pen: RESERVE_PEN }))
    const both = [...hardFirst.map((o) => ({ ...o, pen: 2 * RESERVE_PEN })), ...soft]
    const tries: [PlacedBox[], (PlacedBox & { pen: number })[], boolean][] = [[fixed, soft, true], ...(keep === 'soft' ? [[[], both, true] as [PlacedBox[], (PlacedBox & { pen: number })[], boolean]] : []), [fixed, soft, false], ...(keep === 'soft' ? [[[], both, false] as [PlacedBox[], (PlacedBox & { pen: number })[], boolean]] : [])]
    let at: CalloutAt | null = null
    for (const [fx, sf, kept] of tries) {
      placed.push(...fx)
      at = placeCallout(forms, J0, g.sign, sf, kept)
      placed.length = n0
      if (at) break
    }
    if (!at) {
      calloutsLeft.push(i)
      return
    }
    // the labels it displaces move to the places `keepsLabels` found them, as reservations the next callout keeps
    for (const [j, mv] of at.moved) {
      labels[j] = mv.at
      labelCost[j] = mv.cost
      const o = reserved.find((x) => x.month === j)
      if (o) o.box = mv.at.box
    }
    callouts.push({ month: i, g, at: at.p, leader: at.leader })
    placed.push({ box: at.p.box, callout: true })
    leaders.push(at.leader)
  })
  // the labels: each at its reserved place while that is still clear of the callouts, else placed again clear of the
  // reserved places still standing (as `keepsLabels` placed it)
  const standing = new Map<number, PlacedBox>()
  for (const i of labelOrder) {
    const l = labels[i]
    if (l && !textClash(l.box, false)) standing.set(i, { box: l.box, callout: false, month: i })
  }
  for (const i of labelOrder) {
    const o = standing.get(i)
    standing.delete(i)
    if (o) {
      placed.push(o)
      continue
    }
    labels[i] = null
    const n0 = placed.length
    placed.push(...standing.values())
    placeLabel(i)
    const got = placed.length > n0 + standing.size ? placed[placed.length - 1]! : null
    placed.length = n0
    if (got) placed.push(got)
  }

  /**
   * The labels a callout at `b` with `leader` displaces among the reserved `soft` ones, each moved in turn to the least
   * cost place of `pre` (its places clear of everything but the callout) clear of the callout, its leader and the labels
   * moved before it; null where one has no such place, or an adhika or kṣaya label would newly stand across a spoke.
   */
  function keepsLabels(b: Box, leader: [Pt, Pt], soft: readonly PlacedBox[], pre: (i: number) => Costed[]): Map<number, { at: Placed; cost: number }> | null {
    const moved = new Map<number, { at: Placed; cost: number }>()
    const extra: PlacedBox[] = [{ box: b, callout: true }]
    for (const o of soft) {
      if (!clashes(b, true, o) && !segHitsBox(leader[0], leader[1], grow(o.box, leaderClear))) continue
      const i = o.month!
      const q = pre(i).find((k) => !extra.some((e) => clashes(k.box, false, e)) && !segHitsBox(leader[0], leader[1], grow(k.box, leaderClear)))
      if (!q || (special(i) && q.cost >= SPECIAL_CROSS && labelCost[i]! < SPECIAL_CROSS)) return null
      moved.set(i, { at: placedOf(i, q), cost: q.cost })
      extra.push({ box: q.box, callout: false, month: i })
    }
    return moved
  }

  /**
   * A callout's place: of every form, distance and bearing, the least cost (the distance, FORM_PEN per narrower form,
   * SPECIAL_CROSS per spoke it stands across, each soft text's penalty where it would clash with it) among the clear
   * ones; where `keep`, only among those that leave every label it displaces a place (`keepsLabels`).
   */
  function placeCallout(forms: Form[], J0: Pt, sign: number, soft: (PlacedBox & { pen: number })[], keep: boolean): CalloutAt | null {
    const sizes = forms.map((form) => formSize(form, 400, measure))
    let best: (CalloutAt & { cost: number }) | null = null
    // each reserved label's places clear of all but this callout (the placed texts, the leaders, the other reserved
    // labels), cheapest first: read once per label a place displaces
    const pres = new Map<number, Costed[]>()
    const pre = (i: number): Costed[] => {
      let l = pres.get(i)
      if (!l) {
        const others = soft.filter((o) => o.month !== i)
        l = statics(i)
          .filter((k): k is Costed => typeof k.cost === 'number' && !textClash(k.box, false) && !others.some((o) => clashes(k.box, false, o)))
          .sort((a, c) => a.cost - c.cost)
        pres.set(i, l)
      }
      return l
    }
    for (let D = 6; D <= 130 && !(best && D >= best.cost); D += 2)
      for (const [fi, form] of forms.entries()) {
        const { w, h } = sizes[fi]!
        for (let bearing = 0; bearing < 360; bearing += 6) {
          const c: Pt = [J0[0] + D * Math.cos((bearing * Math.PI) / 180), J0[1] + D * Math.sin((bearing * Math.PI) / 180)]
          const b = boxAt(c, w, h)
          // out of the hub inside the spiral's first turn; clear of its own spoke (the one it reads with), across
          // another only where no place clears every spoke (that spoke breaks round it)
          if (!free(b) || dPtBox([cx, cy], b) < yg.r0 || segHitsBox(spokes[sign]![0], spokes[sign]![1], grow(b, OWN_SPOKE_CLEAR))) continue
          const across = spokes.filter(([a, e], s) => s !== sign && segHitsBox(a, e, grow(b, SPOKE_CLEAR))).length
          const base = D + FORM_PEN * fi + SPECIAL_CROSS * across
          if ((best && base >= best.cost) || spiralHit(b) || textClash(b, true)) continue
          const leader = leaderTo(J0, b)
          if (!leader || segHitsBox(leader[0], leader[1], centre)) continue
          if (spokes.some(([a, e], s) => s !== sign && segsCross(leader[0], leader[1], a, e))) continue
          if (placed.some((o) => segHitsBox(leader[0], leader[1], grow(o.box, leaderClear)))) continue
          // a reserved label the callout or its leader would displace
          const cost = base + soft.reduce((a, o) => a + (clashes(b, true, o) || segHitsBox(leader[0], leader[1], grow(o.box, leaderClear)) ? o.pen : 0), 0)
          if (best && cost >= best.cost) continue
          const lb: Box = { x0: Math.min(leader[0][0], leader[1][0]), y0: Math.min(leader[0][1], leader[1][1]), x1: Math.max(leader[0][0], leader[1][0]), y1: Math.max(leader[0][1], leader[1][1]) }
          if (grid.near(lb).some((s) => dPtSeg(J0, s.a, s.b) > SPIRAL_CLEAR && segsCross(leader[0], leader[1], s.a, s.b))) continue
          const moved = keep ? keepsLabels(b, leader, soft, pre) : new Map<number, { at: Placed; cost: number }>()
          if (!moved) continue
          best = { p: { form, c, box: b, weight: 400 }, leader, moved, cost }
        }
      }
    return best ? { p: best.p, leader: best.leader, moved: best.moved } : null
  }

  /**
   * A month's label at the least cost over its forms and places (FORM_PEN per form narrower than the first: an adhika
   * or kṣaya label stacks where one line would stand across a spoke), clear of the texts placed; none where no place is.
   */
  function placeLabel(i: number): void {
    let best: { q: LabelCand; cost: number } | null = null
    for (const q of cands(i)) {
      if (best && q.base >= best.cost) break
      const c = staticCost(i, q)
      if (c === null || (best && c >= best.cost) || textClash(q.box, false)) continue
      best = { q, cost: c }
    }
    if (!best) return
    labels[i] = placedOf(i, best.q)
    labelCost[i] = best.cost
    placed.push({ box: best.q.box, callout: false, month: i })
  }
  function placedOf(i: number, q: LabelCand): Placed {
    return { form: labelForms(y.months[i]!, n)[q.fi]!, c: q.c, box: q.box, weight: labelWeight(y.months[i]!) }
  }
  /**
   * A label's places over all its forms (33 along its run, ±40 % of the lunation about its middle, either side, 2 px
   * steps out from it), cheapest first by the slide, the offset and the form; kept for the placement.
   */
  function cands(i: number): LabelCand[] {
    const kept = candsKept.get(i)
    if (kept) return kept
    const m = y.months[i]!
    const out: LabelCand[] = []
    const span = m.end - m.start
    const mid = (m.start + m.end) / 2
    if (runs[i])
      for (const [fi, form] of labelForms(m, n).entries()) {
        const { w, h } = formSize(form, labelWeight(m), measure)
        for (let k = -16; k <= 16; k++) {
          const t = mid + (k / 40) * span
          const lon = r.sun.at(t)
          if (lon === null) continue
          const rr = radialR(yg.tf, t)
          const th = (dialTheta(f, lon) * Math.PI) / 180
          const ux = Math.cos(th)
          const uy = Math.sin(th)
          const slide = (Math.abs(k) / 40) * span * ((2 * Math.PI) / 365.25) * rr
          const half = (Math.abs(ux) * w) / 2 + (Math.abs(uy) * h) / 2
          for (const side of [1, -1])
            for (let j = 0; j <= 110; j += 2) {
              const d = rr + side * (half + SPIRAL_CLEAR + j)
              if (d < 0 || d > rS) break
              const c: Pt = [cx + d * ux, cy + d * uy]
              out.push({ fi, c, box: boxAt(c, w, h), base: slide + j + (side < 0 ? 0.5 : 0) + FORM_PEN * fi, cost: undefined })
            }
        }
      }
    out.sort((a, b) => a.base - b.base)
    candsKept.set(i, out)
    return out
  }
  /** A place's cost under the rules that read no other text (band, centre, spiral, own run, spokes), kept; null: one fails. */
  function staticCost(i: number, q: LabelCand): number | null {
    if (q.cost !== undefined) return q.cost
    const b = q.box
    if (!free(b) || spiralHit(b) || ambiguous(i, runs[i]!, q.c)) return (q.cost = null)
    const across = spokes.filter(([a, c]) => segHitsBox(a, c, grow(b, SPOKE_CLEAR))).length
    return (q.cost = q.base + (across ? (special(i) ? SPECIAL_CROSS : SPOKE_CROSS) * across + SPOKE_PEN * SPOKE_SOFT : SPOKE_PEN * (SPOKE_SOFT - spokeGap(b))))
  }
  /** Every place of a label with its cost under the rules that read no other text. */
  function statics(i: number): LabelCand[] {
    for (const q of cands(i)) staticCost(i, q)
    return cands(i)
  }
  function ambiguous(i: number, run: Vertex[], c: Pt): boolean {
    let own = Infinity
    for (let j = 1; j < run.length; j++) own = Math.min(own, dPtSeg(c, run[j - 1]!.p, run[j]!.p))
    const reach = own + OWN_MARGIN
    return grid.near({ x0: c[0] - reach, y0: c[1] - reach, x1: c[0] + reach, y1: c[1] + reach }).some((s) => s.i !== i && dPtSeg(c, s.a, s.b) < reach)
  }

  return { runs, spokes, labels, callouts, centre, labelsLeft: labels.flatMap((l, i) => (l === null && runs[i] !== null ? [i] : [])), calloutsLeft }
}

/** A callout's leader: from 2.5 px off its new moon's dot to STROKE_CLEAR short of the box, when that is 4 px or more. */
function leaderTo(J0: Pt, box: Box): [Pt, Pt] | null {
  const b = grow(box, STROKE_CLEAR)
  const c: Pt = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]
  const dx = c[0] - J0[0]
  const dy = c[1] - J0[1]
  const L = Math.hypot(dx, dy)
  if (!L) return null
  const u: Pt = [dx / L, dy / L]
  // where the ray from J0 towards the box's middle enters the box (J0 inside it: no leader)
  const enter = (d: number, lo: number, hi: number, p: number): number => (d > 0 ? (lo - p) / d : d < 0 ? (hi - p) / d : Number.NEGATIVE_INFINITY)
  const tEnd = Math.max(enter(u[0], b.x0, b.x1, J0[0]), enter(u[1], b.y0, b.y1, J0[1]))
  const t0 = 2.5
  if (!(tEnd - t0 >= 4)) return null
  return [
    [J0[0] + t0 * u[0], J0[1] + t0 * u[1]],
    [J0[0] + tEnd * u[0], J0[1] + tEnd * u[1]],
  ]
}

// ---------------------------------------------------------------------------------------------- scenes

/**
 * What the Year's base reads beyond the Day's input (whose `sunSign` is the Sun's sign at the instant from the record):
 * the record (null while PA3 computes) and the centre's Śaka year.
 */
export interface YearInput {
  rec: YearRec | null
  shaka: number | null
}

/** A placed text's lines, each run its own text (its own language), centred on the placement's middle. */
function drawPlaced(sb: SceneBuilder, id: string, at: Placed, cls: string, title: string, data: Record<string, string | number>, chip: Box): void {
  at.form.forEach((line, j) => {
    const yMid = at.c[1] + (j - (at.form.length - 1) / 2) * LINE_PITCH
    let x = at.c[0] - lineW(line, at.weight, sb.measure) / 2
    line.forEach((run, q) => {
      if (q) x += RUN_GAP
      const t = sb.text({ id: `${id}-${j}-${q}`, x, y: midBaseline(yMid, LAB_PX), text: run.t, size: LAB_PX, weight: at.weight, cls: `${cls}${run.k ? ' orr-yr-k' : ''}`, title, data, chip, ...(run.lang ? { lang: run.lang } : {}) })
      x += t.w
    })
  })
}

/**
 * The Year's legend (IN-orrery §13.4): the first row, new moon, saṃkrānti spoke and instant, from no request, the same
 * in every year; the second place keys the adhika double stroke in a year with an adhika month, so it waits for PA3
 * with the stroke it keys and stays empty until then, as in a year with none. Nothing in the first row moves when PA3
 * lands (review 2: the adhika item inserted in the one row moved every later item 60 px, R-R).
 */
function yearLegend(sb: SceneBuilder, g: OrrGeomAt, adhika: boolean): void {
  const y0 = g.legend[0]
  if (y0 === undefined) return
  const items: LegendItem[] = [
    {
      t: 'new moon',
      title: 'A new moon: the dot on the Sun’s path where a lunar month ends and the next begins',
      draw: (s, x, y) => {
        s.line('static', [x, y + 1], [x + GW, y - 1], 'orr-yr-sp orr-lg-g')
        s.circle('static', x + 6, y, NM_R, 'orr-yr-nm orr-lg-g')
      },
    },
    {
      t: 'saṃkrānti',
      lang: 'sa-Latn',
      tail: 'spoke',
      title: 'A saṃkrānti spoke: the sign boundary the Sun crosses as it enters a sign',
      draw: (s, x, y) => {
        s.line('static', [x, y + 2], [x + GW, y], 'orr-yr-sp orr-lg-g')
        s.line('static', [x + 6, y - 5], [x + 6, y + 5], 'inst-fr orr-lg-g')
      },
    },
    {
      t: 'instant',
      title: 'The view instant on the Sun’s path, and its month’s run from its new moon to the instant',
      draw: (s, x, y) => {
        s.line('static', [x, y], [x + 7, y], 'orr-yr-el orr-lg-g')
        s.circle('static', x + 7, y, VI_R, 'orr-yr-vi orr-lg-g')
      },
    },
  ]
  legendRow(sb, g, y0, items, 'y')
  const y1 = g.legend[1]
  if (!adhika || y1 === undefined) return
  legendRow(
    sb,
    g,
    y1,
    [
      {
        t: 'adhika',
        lang: 'sa-Latn',
        tail: 'lunation',
        title: 'The adhika month: a lunation in which the Sun enters no sign (no saṃkrānti), drawn as a double stroke',
        draw: (s, x, y) => {
          s.line('static', [x, y - AD_OFF], [x + GW, y - AD_OFF], 'orr-yr-ad orr-lg-g')
          s.line('static', [x, y + AD_OFF], [x + GW, y + AD_OFF], 'orr-yr-ad orr-lg-g')
        },
      },
    ],
    'z',
  )
}

/**
 * The Year's base (IN-orrery §13.2–§13.3): the twelve spokes, the sign band (fills, circles, labels with the Sun's sign
 * at the instant 600, boundaries), and with the record the knock-out chips under its texts, the month runs, the new
 * moons, the labels, the callouts with their leaders and the centre; the legend. Its frames: `dial` (the Sky frame) and
 * `year` (the spiral's radial time).
 */
export function yearBase(inp: OrrInput, yin: YearInput, g: OrrGeomAt, measure: MeasureFn): Scene {
  const sb = new SceneBuilder(g.W, g.H, measure)
  // the dial's Tab stop and its focus ring, as in Day (review 2: the Year kept the box's edge as its ring)
  dialTarget(sb, g)
  const f: DialFrame = { sky: g.frame.sky, spin: 0 }
  const R = g.R
  const n = inp.n
  sb.frame('dial', { kind: 'circle', f: f.sky })
  // the spokes first, each whole from r 60k to the band and the same element with the record or without it, so nothing
  // in them moves when PA3 lands (R-R; review: they were drawn whole while PA3 was pending and broken round its texts
  // once it landed, and the cold switch's check found a spoke moved). Each passes behind the knock-out chips of the
  // texts PA3 places (`beneathChips`), as the Moon hand passes behind the tithi numerals' chips in Day.
  const r0 = Y_R0 * g.k
  for (let s = 0; s < 12; s++) sb.path('static', [[dialPoint(f, 30 * s, r0), dialPoint(f, 30 * s, R.s)]], 'inst-fr orr-yr-spk', { frame: { name: 'dial', v: 30 * s }, data: { spoke: s }, beneathChips: true })
  sb.count('spokes', 12)
  const rec = yin.rec
  const yg = rec ? yGeom(g, rec.y) : null
  const P = rec && yg ? yearPlacement(rec, yg, n, measure) : null
  // the chips: the ground STROKE_CLEAR round each label and callout PA3 places, over the spokes and under everything
  // else (drawn before the band, so a chip reaching past r 202k − 3 px is under the band's fill and its inner circle)
  const chips: Box[] = P ? [...P.labels.flatMap((l) => (l ? [l.box] : [])), ...P.callouts.map((c) => c.at.box)].map((b) => grow(b, STROKE_CLEAR)) : []
  for (const c of chips) sb.rect('static', c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0, 'orr-chip orr-yr-ko')
  // a spoke's piece the chips leave shorter than STUB (between two chips, or a chip and the spoke's end) reads as a
  // stray tick: a bridge chip covers it (review 1 of wave 3: 1982 at 1280 × 800, 3.75 px of the Meṣa spoke between
  // `Phālguna`'s chip and a callout's)
  for (let s = 0; s < 12 && chips.length; s++) {
    // (each piece a segment: its two ends)
    const pieces = radial(f, 30 * s, r0, R.s, chips).flatMap(([p, q]) => (p && q ? [[p, q] as const] : []))
    const run = pieces.reduce((a, [p, q]) => a + Math.hypot(q[0] - p[0], q[1] - p[1]), 0)
    if (run >= R.s - r0 - 1e-6) continue
    for (const [p, q] of pieces)
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < STUB) {
        const b = grow({ x0: Math.min(p[0], q[0]), y0: Math.min(p[1], q[1]), x1: Math.max(p[0], q[0]), y1: Math.max(p[1], q[1]) }, 1)
        sb.rect('static', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, 'orr-chip orr-yr-br', { data: { spoke: s } })
      }
  }
  // the sign band, as the Day's Sky frame draws it
  for (let s = 0; s < 12; s++) sector(sb, 'static', f, 30 * s, 30 * s + 30, R.s, R.b, s % 2 ? 'inst-bf-b orr-sg-b' : 'inst-bf-a')
  circles(sb, 'static', f, [
    [R.b, 'inst-fr'],
    [R.s, 'inst-fu'],
  ])
  sb.count('signCells', 12)
  const signTexts = Array.from({ length: 12 }, (_, s) => signLabel(sb, f, R, n, s, s === inp.sunSign))
  sb.count('labelsLeft', signTexts.filter((t) => t === null).length)
  const bounds: Pt[][] = []
  for (let s = 0; s < 12; s++) bounds.push(...radial(f, 30 * s, R.s, R.b, inBand(f, signTexts.flatMap((t) => (t ? [t.box] : [])), R.s, R.b, 1), STUB))
  sb.path('static', bounds, 'inst-fr')
  if (rec && yg && P) {
    const y = rec.y
    sb.frame('year', { kind: 'radial', f: yg.tf, cx: g.cx, cy: g.cy })
    // the runs: one path per month in the radial time frame (each vertex its instant); the adhika month's two strokes
    // in the Sky frame (each vertex its longitude: the offset moves a vertex off its instant's radius, not its angle)
    P.runs.forEach((v, i) => {
      const m = y.months[i]!
      if (!v) {
        sb.count('spiralGaps')
        return
      }
      if (m.adhika)
        for (const dr of [-AD_OFF, AD_OFF]) {
          const w = runOf(rec, yg, m.start, m.end, dr)!
          sb.path('static', [w.map((x) => x.p)], 'orr-yr-ad', { frame: { name: 'dial', path: [w.map((x) => ({ v: x.lon, t: x.t }))] }, data: { month: i, dr }, title: monthTitle(y, m, n) })
        }
      else sb.path('static', [v.map((x) => x.p)], 'orr-yr-sp', { frame: { name: 'year', path: [v.map((x) => ({ v: x.t }))] }, data: { month: i }, title: monthTitle(y, m, n) })
      sb.count('yearRuns')
    })
    // the new moons: the months' bounds, each at the series' λ☉ there
    for (const jd of [...y.months.map((m) => m.start), y.end]) {
      const lon = rec.sun.at(jd)
      if (lon === null) continue
      const [x, yy] = dialPoint(f, lon, radialR(yg.tf, jd))
      const s = sunSignAt(y, jd)
      sb.circle('static', x, yy, NM_R, 'orr-yr-nm', { frame: { name: 'dial', v: lon }, data: { jd }, title: `New moon ${n.dateTime(jd)} · Sun ${n.sign(s)} ${angleText(Math.max(0, intoCell(lon, 30 * s, 30) - 30 * s), n.fmt, { unit: 'dm' })}` })
      sb.count('yearNewMoons')
    }
    P.labels.forEach((at, i) => {
      if (at) drawPlaced(sb, `ym${i}`, at, `orr-yr-t${at.weight === 600 ? ' orr-yr-tb' : ''}`, monthTitle(y, y.months[i]!, n), { month: i, role: 'yr-label' }, grow(at.box, STROKE_CLEAR))
    })
    for (const c of P.callouts) {
      const m = y.months[c.month]!
      const title = `${monthText(m, n)}${m.kshayaFollows ? ` (kṣaya, ${droppedText(m, n)} omitted)` : ''}: its decisive margin, ${marginWords(c.g, n, true)}; ${marginsOf(y, m).map((g) => marginWords(g, n, true)).join('; ')}${m.kshayaFollows ? `. ${kshayaMonthTitle(m.name)}` : ''}`
      drawPlaced(sb, `yc${c.month}`, c.at, 'orr-yr-co', title, { month: c.month, callout: c.g.sign }, grow(c.at.box, STROKE_CLEAR))
      sb.leader('static', c.leader)
    }
    sb.count('yearLabelsLeft', P.labelsLeft.length)
    sb.count('calloutsLeft', P.calloutsLeft.length)
    // the centre: the year, in the label script (inside r 60k: no spoke reaches it)
    const cw = centreWords(n)
    if (yin.shaka !== null) sb.text({ id: 'yr-saka', x: g.cx, y: midBaseline(g.cy + CENTRE.saka.dy, CENTRE.saka.px), text: `${cw.saka} ${n.num(String(yin.shaka))}`, size: CENTRE.saka.px, weight: 600, cls: 'orr-yr-y', anchor: 'middle', lang: cw.lang, title: 'The Śaka year of the day record at the instant' })
    const amTitle = `The amānta year from ${n.dateTime(y.start)} to ${n.dateTime(y.end)}`
    const amY = midBaseline(g.cy + CENTRE.year.dy, CENTRE.year.px)
    const am = sb.text({ id: 'yr-am', x: g.cx - centreYearW(n, measure) / 2, y: amY, text: cw.amanta, size: CENTRE.year.px, weight: 400, cls: 'orr-lg-t', lang: cw.lang, title: amTitle })
    sb.text({ id: 'yr-am-y', x: am.box.x1 + RUN_GAP, y: amY, text: cw.year, size: CENTRE.year.px, weight: 400, cls: 'orr-lg-t', title: amTitle })
  }
  if (!inp.bare) yearLegend(sb, g, !!rec?.y.months.some((m) => m.adhika))
  const sc = sb.build()
  return rec && yg ? withSpiralCounts(sc, sc.static, rec, yg) : sc
}

/** The Year's state over its base: the linked or focused month's wash, the current month's run to the instant, the instant's dot, the readout. */
export interface YearState {
  /** The view instant. */
  t: number
  /** The record's lines, or pending / out-of-range words. */
  lines: readonly LineIn[]
  /** A month linked from the companion or the dial's hover, and the ↑ / ↓ focus. */
  link: number | null
  focus: number | null
}

/** A wash piece shorter than this is not drawn (as model/wheel's strokes: a stub reads as a speck, not a line). */
const WASH_MIN = 1.5

/**
 * A wash along a run, broken round the boxes, as polylines: the run's segments (a sample apart, about 1 px on the inner
 * turns) are joined before a piece too short to draw is dropped, so a month on the inner turns keeps its wash (the first
 * build dropped each segment under 1.5 px, and the inner months had none).
 */
function washPieces(v: readonly Vertex[], boxes: readonly Box[]): Pt[][] {
  const at = (p0: Pt, p1: Pt, u: number): Pt => [p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u]
  const out: Pt[][] = []
  let cur: Pt[] | null = null
  for (let j = 1; j < v.length; j++) {
    const p0 = v[j - 1]!.p
    const p1 = v[j]!.p
    const keep = breakSegment(p0, p1, boxes)
    if (!keep.length && cur) {
      out.push(cur)
      cur = null
    }
    for (const [a, b] of keep) {
      if (cur && a === 0) cur.push(at(p0, p1, b))
      else {
        if (cur) out.push(cur)
        cur = [at(p0, p1, a), at(p0, p1, b)]
      }
      if (b < 1) {
        out.push(cur)
        cur = null
      }
    }
  }
  if (cur) out.push(cur)
  const len = (l: Pt[]): number => l.slice(1).reduce((s, q, k) => s + Math.hypot(q[0] - l[k]![0], q[1] - l[k]![1]), 0)
  return out.filter((l) => len(l) >= WASH_MIN)
}

export function yearState(base: Scene, inp: OrrInput, yin: YearInput, g: OrrGeomAt, st: YearState, measure: MeasureFn): { scene: Scene; overflow: number[] } {
  const sb = SceneBuilder.over(base, measure)
  const rec = yin.rec
  const yg = rec ? yGeom(g, rec.y) : null
  if (rec && yg) {
    const y = rec.y
    const t = st.t
    const texts = base.text.filter((x) => x.data?.month !== undefined || x.id.startsWith('yr-')).map((x) => grow(x.box, STROKE_CLEAR + WASH_HALF))
    // the focused month's (↑ / ↓) two edges, WASH_HALF either side of its run, and the linked one's wash (the hover's
    // REVEAL) along it: told apart by their form, not their tint alone (review 2: two 7 px strokes, one colour apart),
    // as the table's focus rule and its REVEAL's wash
    for (const [i, cls, offs] of [
      [st.focus, 'orr-yr-sel', [-WASH_HALF, WASH_HALF]],
      [st.link, 'orr-yr-rv', [0]],
    ] as const) {
      const m = i === null ? undefined : y.months[i]
      if (i === null || !m) continue
      const pieces = offs.flatMap((dr) => {
        const v = runOf(rec, yg, m.start, m.end, dr)
        return v ? washPieces(v, texts) : []
      })
      if (pieces.length) sb.path('dynamic', pieces, cls, { data: { sel: i } })
    }
    // the current month's run from its new moon to the instant (its elapsed share), and the instant's dot
    const at = yearInstant(rec, yg, t)
    if (at) {
      if (at.run) sb.path('dynamic', [at.run.map((x) => x.p)], 'orr-yr-el', { frame: { name: 'year', path: [at.run.map((x) => ({ v: x.t }))] }, data: { month: at.i } })
      sb.circle('dynamic', at.dot[0], at.dot[1], VI_R, 'orr-yr-vi', { frame: { name: 'year', v: t }, data: { jd: t }, title: `The instant, ${inp.n.dateTime(t)}` })
    }
  }
  const overflow = readout(sb, inp, g, st, measure)
  const sc = sb.build()
  return { scene: rec && yg ? withSpiralCounts(sc, sc.dynamic, rec, yg) : sc, overflow }
}

/** The instant on the spiral: its month, that month's run from its new moon to the instant (two or more vertices), its dot; null outside the year. */
function yearInstant(rec: YearRec, yg: YGeom, t: number): { i: number; run: Vertex[] | null; dot: Pt } | null {
  const i = monthAt(rec.y, t)
  const lon = rec.sun.at(t)
  if (i < 0 || lon === null) return null
  const v = runOf(rec, yg, rec.y.months[i]!.start, t)
  return { i, run: v && v.length >= 2 ? v : null, dot: dialPoint(yg.f, lon, radialR(yg.tf, t)) }
}

/** The spiral check's points off at the instant (its dot and its month's run to it), as `yearState` draws them. */
export function instantOff(rec: YearRec, yg: YGeom, t: number): number {
  const at = yearInstant(rec, yg, t)
  if (!at) return 0
  return spiralOff([...(at.run ?? []).map((x) => ({ p: x.p, t: x.t, dr: 0 })), { p: at.dot, t, dr: 0 }], rec, yg).length
}

/** The month under a point of the drawing: a label's or a callout's box holding it, else the run within 8 px; null for none. */
export function yearMonthAt(base: Scene, rec: YearRec, g: OrrGeomAt, x: number, y: number): number | null {
  const t = base.text.find((q) => q.data?.month !== undefined && x >= q.box.x0 && x <= q.box.x1 && y >= q.box.y0 && y <= q.box.y1)
  if (t) return Number(t.data!.month)
  const yg = yGeom(g, rec.y)
  let best: number | null = null
  let bestD = 8
  for (const [i, m] of rec.y.months.entries()) {
    const v = runOf(rec, yg, m.start, m.end)
    for (let j = 1; v && j < v.length; j++) {
      const d = dPtSeg([x, y], v[j - 1]!.p, v[j]!.p)
      if (d <= bestD) [best, bestD] = [i, d]
    }
  }
  return best
}
