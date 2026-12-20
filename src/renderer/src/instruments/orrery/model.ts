/**
 * The Pañcāṅga Orrery's model (INSTRUMENTS T1-01; INSTRUMENTS-PORT §6.7; docs/spec/redesign/IN-orrery.md §3–§6): the
 * values at the view instant (the engine's PA1 series, held inside the elements the day record names), the current
 * element of each ring, the cycles' kṣaya / vṛddhi flags and near sunrises (PA2), the readout's lines in every form
 * with their fit, the spoken lines and the checks. Pure: lookups and formatting of engine values only (D24).
 */
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import type { ChartResult, CycleElement, CycleRecord, CycleSunrise, DayPanchanga, PanchangaCycle, SunMoonSeries } from '@shared/types'
import { clockSunriseOf, dateSunriseOf } from '../../model/panchangaDay'
import { checkKarana, checkNakshatra, checkSaid, checkSeries, fail, pass, pendingCheck, type CheckResult } from '../kit/checks'
import type { Data } from '../kit/scene'
import { angleSpoken, angleText, gridSpan, type AngleFmt } from '../kit/format'
import { pendingText } from '../kit/pending'
import { scalarSeries, angleSeries, type Series, type SeriesRefusal, type Samples } from '../kit/series'
import { NAK_W, PADA_W, YOGA_W } from './geometry'

/** The requests' names, as the pending state and the spoken list say them (`<label>: computing`). */
export const LABEL = { pa1: 'Sun–Moon series', pa2: 'Pañcāṅga cycles', pa3: 'Amānta year', day: 'Day record' } as const

/**
 * The words that stand where a request's values would (IK.md §11, R-R): `<label>: computing` while it computes, and
 * `<label>: could not be computed` once it has failed, so a failed request never reads as one still running (review 1 of
 * wave 4: a failed day record read `Day record: computing` on the card beside the companion's error).
 */
export const standInText = (label: string, failed: boolean): string => (failed ? `${label}: could not be computed` : pendingText(label))

/** PA2 needs this many days of ephemeris on each side of its instant (IR-PA §1). */
export const PA2_REACH = 70
/** The first and the last instants PA2 is asked at: its reach on each side inside the ephemeris (IN-orrery §3; SCOPE C163). */
export const PA2_FIRST = JD_UT_MIN + PA2_REACH
export const PA2_LAST = JD_UT_MAX - PA2_REACH

/**
 * The words where PA2 is not asked (IN-orrery §3; SCOPE C163): the nearer limit on the clock and in the numerals of `n`,
 * and the reason. The clock reads an instant truncated to its minute, so the start names the clock's first whole minute
 * that begins at or after `PA2_FIRST` (the reading of `PA2_FIRST` plus a minute less 1 ms), the end its last whole
 * minute that ends at or before `PA2_LAST` (the reading of `PA2_LAST` less a minute plus 1 ms; SCOPE C173(b): the last
 * minute at or before `PA2_LAST` was named, 16:49 PDT at Los Angeles, which line 1 also reads from 16:49:55.2, where
 * PA2 is not asked). PA2 is asked at every instant of the minutes named and between them (`pa2At` asks an instant whose
 * nearest whole minute lies outside at the instant itself). `full` for the inspector, the spoken list and line 3's
 * title; `short` for line 3.
 */
export function pa2OutWords(t: number, n: Pick<OrrNames, 'num' | 'dateTime'>): { full: string; short: string } {
  const minuteLess1ms = (60_000 - 1) / 86_400_000
  const limit = t < PA2_FIRST ? `from ${n.dateTime(PA2_FIRST + minuteLess1ms)}` : `up to ${n.dateTime(PA2_LAST - minuteLess1ms)}`
  return {
    full: `Kṣaya and vṛddhi are computed ${limit}: the cycles need ${n.num(String(PA2_REACH))} days of ephemeris on each side of the instant`,
    short: `Kṣaya and vṛddhi: computed ${limit}`,
  }
}

/** The five rings, outside in: the order ↑ / ↓ move the focus through (T1-01 Interaction). */
export type Ring = 'sign' | 'nakshatra' | 'yoga' | 'tithi' | 'karana'
export const RING_ORDER: readonly Ring[] = ['sign', 'nakshatra', 'yoga', 'tithi', 'karana']
/** The three limbs that have a cycle (PA2). */
export type CycleLimb = 'tithi' | 'nakshatra' | 'yoga'
export const CYCLE_LIMBS: readonly CycleLimb[] = ['tithi', 'nakshatra', 'yoga']
/** A limb's name in the readout's words. */
export const LIMB_WORD: Readonly<Record<CycleLimb, string>> = { tithi: 'tithi', nakshatra: 'nakṣatra', yoga: 'yoga' }
const LIMB_PLURAL: Readonly<Record<CycleLimb, string>> = { tithi: 'tithis', nakshatra: 'nakṣatras', yoga: 'yogas' }
export const RING_WORD: Readonly<Record<Ring, string>> = { sign: 'rāśi', nakshatra: 'nakṣatra', yoga: 'yoga', tithi: 'tithi', karana: 'karaṇa' }

/** A value a hair inside its cell's edges (the prototype's EDGE): clears every float edge so a printed degree reads inside its cell. */
const EDGE = 1e-9

// ---------------------------------------------------------------------------------------------- PA1 at the instant

export interface OrrSeries {
  start: number
  end: number
  sun: Series
  moon: Series
  elong: Series
  yoga: Series
  phase: Series
}

/** The PA1 series as the kit reads it (Hermite on the engine's samples), or the refusal of the first that fails. */
export function orrSeries(sm: SunMoonSeries): { ok: true; s: OrrSeries } | { ok: false; refusal: SeriesRefusal } {
  const of = (v: (p: SunMoonSeries['patches'][number]) => [readonly number[], readonly number[]]): Samples[] =>
    sm.patches.map((p) => {
      const [value, rate] = v(p)
      return { t0: p.t0, stepDays: p.stepDays, n: p.n, value, rate }
    })
  const parts = [
    angleSeries(
      of((p) => [p.sunLon, p.sunSpeed]),
      sm.maxErrorDeg,
    ),
    angleSeries(
      of((p) => [p.moonLon, p.moonSpeed]),
      sm.maxErrorDeg,
    ),
    angleSeries(
      of((p) => [p.elong, p.elongRate]),
      sm.maxErrorDeg,
    ),
    angleSeries(
      of((p) => [p.yogaSum, p.yogaRate]),
      sm.maxErrorDeg,
    ),
    scalarSeries(
      of((p) => [p.phaseK, p.phaseKRate]),
      sm.maxErrorPhase,
    ),
  ] as const
  for (const r of parts) if (!r.ok) return { ok: false, refusal: r.refusal }
  const [sun, moon, elong, yoga, phase] = parts.map((r) => (r as { ok: true; series: Series }).series) as [Series, Series, Series, Series, Series]
  return { ok: true, s: { start: sm.start, end: sm.end, sun, moon, elong, yoga, phase } }
}

/** The Sun and Moon at an instant (calendar basis): λ☉, λ☾, E = (λ☾ − λ☉) mod 360, Y = (λ☉ + λ☾) mod 360, phase k. */
export interface Sky {
  sun: number
  moon: number
  elong: number
  yogaSum: number
  phaseK: number
}

/** The series at t, or null outside it (never extrapolated). */
export function skyAt(s: OrrSeries, t: number): Sky | null {
  const sun = s.sun.at(t)
  const moon = s.moon.at(t)
  const elong = s.elong.at(t)
  const yogaSum = s.yoga.at(t)
  const phaseK = s.phase.at(t)
  if (sun === null || moon === null || elong === null || yogaSum === null || phaseK === null) return null
  return { sun, moon, elong, yogaSum, phaseK: Math.min(1, Math.max(0, phaseK)) }
}

// ---------------------------------------------------------------------------------------------- the day record at the instant

type Span<T> = T & { start: number; end: number }
const spanAt = <T>(list: readonly Span<T>[], t: number): Span<T> | null => list.find((e) => e.start <= t && t < e.end) ?? null

/** The current element of each ring at t, from the day record (the engine's elements), and the nakṣatra's pāda. */
export interface Current {
  tithi: DayPanchanga['tithi'][number] | null
  nakshatra: DayPanchanga['nakshatra'][number] | null
  /** 1–4 from the engine's `padaEnds`; 0 when t lies past them. */
  pada: number
  yoga: DayPanchanga['yoga'][number] | null
  karana: DayPanchanga['karana'][number] | null
  moonSign: number | null
  sunSign: number | null
}

export function currentAt(p: DayPanchanga, t: number): Current {
  const nak = spanAt(p.nakshatra, t)
  const ms = p.moonRashi.find((m) => (m.start ?? Number.NEGATIVE_INFINITY) <= t && t < m.end)
  const sk = p.sunRashi.sankrantiToday
  const sunSign = p.window.start <= t && t < p.window.end ? (sk !== null && t >= sk ? (p.sunRashi.index + 1) % 12 : p.sunRashi.index) : null
  return {
    tithi: spanAt(p.tithi, t),
    nakshatra: nak,
    pada: nak ? nak.padaEnds.findIndex((x) => t < x) + 1 : 0,
    yoga: spanAt(p.yoga, t),
    karana: spanAt(p.karana, t),
    moonSign: ms ? ms.index : null,
    sunSign,
  }
}

/** The current cell's index on a ring at the instant (the Moon's sign on the sign ring), or null. */
export function curIndex(cur: Current | null, r: Ring): number | null {
  if (!cur) return null
  if (r === 'sign') return cur.moonSign
  if (r === 'karana') return cur.karana?.index ?? null
  return cur[r]?.index ?? null
}

/** v moved into the cell [lo, lo + w) of a circle of P degrees, a hair inside its edges; a value already inside is returned as is. */
export function intoCell(v: number, lo: number, w: number, P = 360): number {
  const a = (((v - lo) % P) + P) % P
  if (a >= EDGE && a <= w - EDGE) return v
  const e = a < w ? (a < EDGE ? lo + EDGE : lo + w - EDGE) : a - w <= P - a ? lo + w - EDGE : lo + EDGE
  return e >= 0 && e < P ? e : ((e % P) + P) % P
}

/**
 * The series held inside the elements the engine names at t (the prototype's `reconcile`): E into the tithi and karaṇa,
 * λ☾ into the nakṣatra, the Moon's sign and the pāda, λ☉ into the Sun's sign, m = Y/2 into the yoga (mod 180°), so no
 * readout, share or label contradicts the element it names. The series and the engine's instants agree to ~1e-7°.
 */
export function reconcile(sky: Sky, cur: Current): Sky {
  let { elong, moon, sun, yogaSum } = sky
  if (cur.tithi) elong = intoCell(elong, 12 * cur.tithi.index, 12)
  if (cur.karana) elong = intoCell(elong, 6 * cur.karana.index, 6)
  if (cur.nakshatra) moon = intoCell(moon, cur.nakshatra.index * NAK_W, NAK_W)
  if (cur.moonSign !== null) moon = intoCell(moon, 30 * cur.moonSign, 30)
  if (cur.nakshatra && cur.pada > 0) moon = intoCell(moon, (4 * cur.nakshatra.index + cur.pada - 1) * PADA_W, PADA_W)
  if (cur.sunSign !== null) sun = intoCell(sun, 30 * cur.sunSign, 30)
  if (cur.yoga) yogaSum = 2 * intoCell(yogaSum / 2, cur.yoga.index * YOGA_W, YOGA_W, 180)
  return { ...sky, elong, moon, sun, yogaSum }
}

/** The current tithi's elapsed share in [0, 1): the Moon hand's place in its 12° cell. */
export function shareOf(sky: Sky, tithiIndex: number): number {
  return Math.min(1, Math.max(0, (sky.elong - 12 * tithiIndex) / 12))
}

/** The near copy of the yoga midpoint: of m = Y/2 and m + 180°, the one on the bisector of the smaller angle between the hands. */
export function nearMid(sky: Sky): number {
  const m = sky.yogaSum / 2
  const d = ((((sky.moon - sky.sun) % 360) + 540) % 360) - 180
  const bis = sky.sun + d / 2
  const off = ((((m - bis) % 360) + 540) % 360) - 180
  return Math.abs(off) <= 90 ? m : m + 180
}

// ---------------------------------------------------------------------------------------------- PA2: flags and near sunrises

/** The cycle record of a limb that holds t, or null. */
export function cycleAt(c: PanchangaCycle, limb: CycleLimb, t: number): CycleRecord | null {
  const r = c[limb]
  return r.start <= t && t < r.end ? r : null
}

/** Whether every cycle of `c` holds t (the result can be read at t). */
export function cycleHolds(c: PanchangaCycle, t: number): boolean {
  return CYCLE_LIMBS.every((l) => cycleAt(c, l, t) !== null)
}

export interface Flag {
  kind: 'kshaya' | 'vriddhi'
  limb: CycleLimb
  e: CycleElement
  /** The element has ended at the instant (the readout leaves it to the spoken list). */
  past: boolean
}

export interface Flags {
  /** The limbs whose cycle has no udaya classification (a day of it has no sunrise), in cycle order. */
  unclassified: CycleLimb[]
  classified: CycleLimb[]
  /** The kṣaya and vṛddhi elements of the classified cycles, kṣaya first, each in cycle order. */
  flags: Flag[]
  /** Each classified cycle's end: the horizon its flags are named up to (the three differ). */
  ends: { limb: CycleLimb; end: number }[]
}

export function flagsAt(c: PanchangaCycle, t: number): Flags {
  const unclassified = CYCLE_LIMBS.filter((l) => !c[l].classified)
  const classified = CYCLE_LIMBS.filter((l) => c[l].classified)
  const flags: Flag[] = []
  for (const kind of ['kshaya', 'vriddhi'] as const)
    for (const limb of classified) for (const e of c[limb].elements) if (e[kind]) flags.push({ kind, limb, e, past: e.end <= t })
  return { unclassified, classified, flags, ends: classified.map((limb) => ({ limb, end: c[limb].end })) }
}

/**
 * Where each classified cycle's flags end (T1-01 Readout): `tithi cycle to 2027-01-08 01:54 IST, nakṣatra cycle to …`.
 * A flag past one cycle's end is not yet named, so line 3's key words carry this in their title, and the spoken list.
 */
export function horizonWords(fl: Pick<Flags, 'ends'>, n: Pick<OrrNames, 'dateTime'>): string {
  return fl.ends.map((q) => `${LIMB_WORD[q.limb]} cycle to ${n.dateTime(q.end)}`).join(', ')
}

/** The tag a readout token carries for the element it names (T-EQ): `kshaya:tithi:29`. */
export const flagTag = (f: Pick<Flag, 'kind' | 'limb' | 'e'>): string => `${f.kind}:${f.limb}:${f.e.index}`

export interface Near {
  s: CycleSunrise
  limbs: CycleLimb[]
  /** The sunrise lies at or before the instant (`nearAll`; the spoken list says `past`). */
  past?: boolean
}

/**
 * Every sunrise of the classified cycles within `panchanga.nearBoundarySeconds` of an element's end (the engine's
 * `nearBoundary`, `<limb>:sunrise`), ended ones included and marked `past`, soonest first, each with its limbs: the
 * spoken list and the inspector name them all, as they name every flag (T1-01 States).
 */
export function nearAll(c: PanchangaCycle, t: number): Near[] {
  const by = new Map<number, Near>()
  for (const limb of CYCLE_LIMBS) {
    const rec = c[limb]
    if (!rec.classified) continue
    for (const s of c.sunrises) {
      if (s.jdUt < rec.start || s.jdUt >= rec.end || !s.nearBoundary.includes(`${limb}:sunrise`)) continue
      const q = by.get(s.jdUt) ?? { s, limbs: [], past: s.jdUt <= t }
      if (!q.limbs.includes(limb)) q.limbs.push(limb)
      by.set(s.jdUt, q)
    }
  }
  return [...by.values()].sort((a, b) => a.s.jdUt - b.s.jdUt)
}

/** Line 4's near sunrises (R-S): those of `nearAll` still to come or today's (the Vedic day `today`), soonest first. */
export function nearAhead(c: PanchangaCycle, t: number, today: string | null): Near[] {
  return nearAll(c, t).filter((q) => q.s.jdUt > t || q.s.date === today)
}

// ---------------------------------------------------------------------------------------------- words

/** What the readout names things with: the host's label mode and formats, as functions (the model stays pure). */
export interface OrrNames {
  /** Digits in the display's numerals. */
  num: (s: string) => string
  /** The angle rule (truncated; the display's numerals). */
  fmt: AngleFmt
  /** A Sanskrit name's language tag by the script it is written in (`sa-Deva` for Devanagari, else `sa-Latn`). */
  langOf: (text: string) => 'sa-Latn' | 'sa-Deva'
  /** The sign words' tag: `en` for the English abbreviations (`Cp`) and the `en` mode's names (`Aries`), else Sanskrit's. */
  signLang: (abbr: boolean) => 'en' | 'sa-Latn' | 'sa-Deva'
  /** Devanagari labels (`labels = hi`). */
  hi: boolean
  sign: (s: number) => string
  /** The sign band's label: the abbreviation in the Latin label script, the sign's name under the Devanagari one. */
  signAbbr: (s: number) => string
  nak: (n: number) => string
  nakShort: (n: number) => string
  tithi: (i: number) => string
  yoga: (i: number) => string
  karana: (name: CycleKaranaName) => string
  /** A lunar month by its engine `name` (0 = Caitra), `Adhika` before an intercalary one (the Year scope). */
  masa: (name: number, adhika: boolean) => string
  /** A date-time in the record's zone with its abbreviation (`2026-12-07 10:48 IST`). */
  dateTime: (jd: number) => string
  /** A clock time in the record's zone (`06:22`). */
  time: (jd: number) => string
  /** A civil date in the record's zone (`2026-12-13`). */
  date: (jd: number) => string
}
export type CycleKaranaName = PanchangaCycle['karana']['names'][number]

/**
 * The ring's numeral for tithi cell i (0–29): 1…14, P (Pūrṇimā), 1…14, A (Amāvāsyā); under Devanagari labels पू and
 * अ, as a flagged tithi's `शु` / `कृ` (`flagName`).
 */
export function tithiNumeral(i: number, n: Pick<OrrNames, 'num' | 'hi'>): string {
  if (i === 14) return n.hi ? 'पू' : 'P'
  if (i === 29) return n.hi ? 'अ' : 'A'
  return n.num(String((i % 15) + 1))
}

/** A flagged element by name: full (`Śukla Dvādaśī`, `Pūrṇimā`; the nakṣatra's name; a yoga's), or as the dial labels it (`Kṛ 2`, `PBhā`). */
export function flagName(limb: CycleLimb, i: number, full: boolean, n: OrrNames): string {
  if (limb === 'tithi') {
    if (full || i === 14 || i === 29) return n.tithi(i)
    return `${n.hi ? (i < 15 ? 'शु' : 'कृ') : i < 15 ? 'Śu' : 'Kṛ'} ${n.num(String((i % 15) + 1))}`
  }
  if (limb === 'nakshatra') return full ? n.nak(i) : n.nakShort(i)
  return n.yoga(i)
}

/** A token of a readout line: words (key words in `--text-3`), or a key glyph the layout draws in a box `w` px wide. */
export interface Tok {
  t: string
  /** A key word (`--text-3`). */
  k?: boolean
  lang?: string
  title?: string
  data?: Data
  /** No word space before it (a colon after a glyph). */
  ng?: boolean
  /** A key glyph: the yoga's pointer or the current karaṇa's cell (not set under `?bare=1`). */
  glyph?: { kind: 'yoga' } | { kind: 'karana'; index: number; fixed: boolean }
}

/** The width of a key glyph's box. */
export const GLYPH_W = { yoga: 8, karana: 12 } as const

/** The readout's text: 500 12 px. */
export const RO_PX = 12

export type Measure = (text: string, size: number, weight: 400 | 500 | 600) => number

/**
 * The word space between two tokens of a readout line: each token is its own text (its title, its `data-flag`), so the
 * space is set as a gap, the 12 px face's space rounded up (a measured ' ' is 0 where the measure trims it).
 */
export const WORD_GAP = 4

/** A line's width as set: its tokens and a word gap between each two (none before an `ng` token). */
export function lineWidth(toks: readonly Tok[], m: Measure): number {
  return toks.reduce((a, k, i) => a + (k.glyph ? GLYPH_W[k.glyph.kind] : m(k.t, RO_PX, 500)) + (i > 0 && !k.ng ? WORD_GAP : 0), 0)
}

/** The first form that fits `room` px, or null (the line fails closed). */
export function fitForm(forms: readonly (readonly Tok[])[], room: number, m: Measure): number | null {
  const i = forms.findIndex((f) => lineWidth(f, m) <= room)
  return i < 0 ? null : i
}

const DOT: Tok = { t: '·', k: true }
/** Parts joined by ` · `, empty parts left out. */
export function joinParts(...parts: (readonly Tok[])[]): Tok[] {
  return parts.filter((q) => q.length).reduce<Tok[]>((a, q) => (a.length ? [...a, DOT, ...q] : [...q]), [])
}

/** What line 1 reads of the day record: its date, its sunrise and its `SUNRISE_POLAR` notes. */
export type DaySun = Pick<DayPanchanga, 'date' | 'sun' | 'warnings'>

/**
 * A record's words where it has no sunrise of its own (T1-01 Readout line 1; panchanga §15.0.2, §15.0.5, §15.14), read
 * from its `SUNRISE_POLAR` data as the companion's Sunrise row reads it: on §15.14's second-branch record the date's
 * own sunrise, which starts its Vedic day (Tromsø 2027-01-19 09:00 CET: `sunrise 11:44 starts this date’s Vedic day`);
 * else the engine's claim for the date, `No sunrise at this place for this date`, with a sunrise that falls during the
 * date for another Vedic day (§15.0.5, Vorkuta 2020-07-07 22:30 MSK) after it where it fits and in its title. `this
 * date` is line 1's civil date (the instant's); the record's date is written where it differs. `forms` longest first
 * (line 1 adds the head alone last), `spoken` the full words. Null where the record has its sunrise.
 */
export function noSunriseWords(day: DaySun, t: number, n: OrrNames): { forms: Tok[][]; spoken: string } | null {
  if (day.sun.sunrise !== null) return null
  const same = n.num(day.date) === n.date(t)
  const at = (jd: number): string => (n.date(jd) === n.date(t) ? n.time(jd) : `${n.date(jd)} ${n.time(jd)}`)
  const ds = dateSunriseOf(day)
  if (ds !== null) {
    const vedic = same ? 'this date’s Vedic day' : `the Vedic day of ${n.num(day.date)}`
    const title = `No Vedic day is running at this instant: it is before the sunrise at ${n.dateTime(ds)}, which starts ${vedic}`
    return {
      forms: [
        [{ t: 'sunrise', k: true, title }, { t: at(ds), title }, { t: `starts ${vedic}`, k: true, title }],
        [{ t: 'Vedic day from', k: true, title }, { t: at(ds), title }],
      ],
      spoken: title,
    }
  }
  const of = same ? 'for this date' : `for ${n.num(day.date)}`
  const cs = clockSunriseOf(day)
  if (cs === null) return { forms: [[{ t: `No sunrise at this place ${of}` }], [{ t: `no sunrise ${of}` }]], spoken: `No sunrise at this place ${of}` }
  const why = cs.kind === 'startsNextDay' ? 'starts the next date’s Vedic day' : 'falls before local mean midnight'
  const title = `The Sun rises at ${n.dateTime(cs.at)}, but that sunrise ${why}`
  const long: Tok = { t: `No sunrise at this place ${of}`, title }
  const short: Tok = { t: `no sunrise ${of}`, title }
  const clock: Tok[] = [{ t: at(cs.at), title }, { t: why, k: true, title }]
  return {
    forms: [joinParts([long], clock), joinParts([short], clock), [long], [short]],
    spoken: `No sunrise at this place ${of}: the Sun rises at ${n.dateTime(cs.at)}, but that sunrise ${why}`,
  }
}

/** The instant and `now` or `instant`: line 1's head, which needs no record (a failed one's words follow it, §3). */
export function instantHead(t: number, isNow: boolean, n: OrrNames): Tok[] {
  return [{ t: n.dateTime(t) }, DOT, { t: isNow ? 'now' : 'instant', k: true }]
}

/**
 * Line 1: the instant, `instant` or `now`, and the day's sunrise, longest first: `today’s sunrise 06:22` where it falls on
 * the instant's civil date, else with its date (`sunrise 2026-12-21 06:29`, before the clock's sunrise: never
 * `today’s`); a record without its sunrise says what its notes say (`noSunriseWords`).
 */
export function line1Forms(t: number, isNow: boolean, day: DaySun, n: OrrNames, sunriseTitle: string): Tok[][] {
  const head = instantHead(t, isNow, n)
  const sunrise = day.sun.sunrise
  if (sunrise === null) return [...(noSunriseWords(day, t, n)?.forms ?? []).map((f) => joinParts(head, f)), head]
  const word = (w: string): Tok => ({ t: w, k: true, title: sunriseTitle })
  if (n.date(sunrise) !== n.date(t)) return [joinParts(head, [word('sunrise'), { t: `${n.date(sunrise)} ${n.time(sunrise)}`, title: sunriseTitle }]), head]
  const sr = n.time(sunrise)
  return [joinParts(head, [word('today’s sunrise'), { t: sr, title: sunriseTitle }]), joinParts(head, [word('sunrise'), { t: sr, title: sunriseTitle }]), head]
}

/** The in-sign degrees of a longitude reconciled into sign s. */
const inSign = (lon: number, s: number): number => Math.max(0, lon - 30 * s)

/** Line 2: elongation, the Sun and the Moon (each in its engine sign). */
export function line2(sky: Sky, cur: Current, n: OrrNames): Tok[] {
  const sign = (s: number | null): Tok => (s === null ? { t: '—' } : { t: n.sign(s), lang: n.signLang(false) })
  const deg = (lon: number, s: number | null): Tok => ({ t: s === null ? angleText(lon, n.fmt, { unit: 'dm' }) : angleText(inSign(lon, s), n.fmt, { unit: 'dm' }) })
  return joinParts([{ t: 'Elongation', k: true }, { t: angleText(sky.elong, n.fmt, { unit: 'dm' }) }], [{ t: 'Sun', k: true }, sign(cur.sunSign), deg(sky.sun, cur.sunSign)], [{ t: 'Moon', k: true }, sign(cur.moonSign), deg(sky.moon, cur.moonSign)])
}

/**
 * Line 2 as the spoken list and Copy as text say it, its degrees in words and in the display's numerals (SCOPE C163,
 * INSTRUMENTS §1.10): the kit's `angleSpoken` writes the numerals of `n.fmt`, the display's (SCOPE C173(a); until the
 * fourth detail-QA fix pass it wrote Latin digits under every setting, and these words went through `n.num`).
 */
export function line2Spoken(sky: Sky, cur: Current, n: OrrNames): string {
  const said = (x: number): string => angleSpoken(x, n.fmt, { unit: 'dm' })
  const sp = (lon: number, s: number | null): string => (s === null ? said(lon) : `${n.sign(s)} ${said(inSign(lon, s))}`)
  return `Elongation ${said(sky.elong)}; Sun ${sp(sky.sun, cur.sunSign)}; Moon ${sp(sky.moon, cur.moonSign)}`
}

/**
 * The texts of the view instant's sky (IN-orrery §7; IK.md §9 `noonScanAt`): line 2 as the card holds it, in the names
 * of `n`, and as the spoken list says it, in those of `said`. Each run of line 2 is a text of its own, so the card's
 * text holds the runs one after another with nothing between them, and a reading of each element's own text holds them
 * one space apart (`runTexts`). A value there is the instant's, never the chart's, so the noon scan sets them aside
 * whole: a degree of the instant that prints as a noon value is not one (run S15-w3-fix2-r2: `5°19′`).
 */
export function line2Texts(sky: Sky, cur: Current, n: OrrNames, said: OrrNames): string[] {
  return [...runTexts(line2(sky, cur, n)), line2Spoken(sky, cur, said)]
}

/** A readout line's runs as the card's text holds them (one after another) and as its elements' own texts do (one space apart). */
export function runTexts(toks: readonly Tok[]): [string, string] {
  const ts = toks.map((k) => k.t)
  return [ts.join(''), ts.join(' ')]
}

const WORD = { kshaya: ['no sunrise (kṣaya):', 'kṣaya:'], vriddhi: ['two sunrises (vṛddhi):', 'vṛddhi:'] } as const

/** A flagged element's words (titles, the spoken list): kṣaya with its span, vṛddhi with its two sunrises; past once ended. */
export function flagWords(f: Flag, n: OrrNames): string {
  const when = f.past ? ', past' : ''
  if (f.kind === 'kshaya') return `kṣaya, no sunrise in it (${n.dateTime(f.e.start)} to ${n.dateTime(f.e.end)}${when})`
  return `vṛddhi, two sunrises in it (${f.e.sunrises.map((s) => n.dateTime(s)).join(' and ')}${when})`
}

/** A ring cell named for people (`Kṛṣṇa Caturdaśī (tithi 29 of 30)`). */
export function cellName(limb: CycleLimb, i: number, n: OrrNames): string {
  const of = limb === 'tithi' ? 30 : 27
  return `${flagName(limb, i, true, n)} (${LIMB_WORD[limb]} ${n.num(String(i + 1))} of ${n.num(String(of))})`
}

/**
 * Vyatīpāta and Vaidhṛti (yogas 17 and 27, 0-based 16 and 26): the yoga ring draws no hatch, and the inspector marks
 * them `avoided` (INSTRUMENTS T1-01, the yoga ring's row; ruling R-C).
 */
export const AVOIDED_YOGAS: readonly number[] = [16, 26]

/**
 * The inspector's cells at the instant (INSTRUMENTS T1-01 Tests; ruling R-D): the nakṣatra and the pāda the Moon is
 * in, and the yoga the Sun's and the Moon's longitudes sum to, each with its span printed from whole arc-seconds (the
 * kit's `gridSpan`; a yoga spans 13°20′ of the sum, panchanga §5), the yoga `avoided` where it is Vyatīpāta or
 * Vaidhṛti (ruling R-C). Each cell is the engine's (the day record's elements at the instant, `currentAt`).
 */
export function cellLines(cur: Current, n: OrrNames): string[] {
  const out: string[] = []
  const nk = cur.nakshatra
  if (nk) {
    out.push(`${cellName('nakshatra', nk.index, n)}: the Moon’s sidereal longitude in ${n.num(gridSpan('nak', nk.index))}`)
    if (cur.pada) out.push(`${n.nak(nk.index)} pāda ${n.num(String(cur.pada))}: the Moon’s sidereal longitude in ${n.num(gridSpan('pada', nk.index * 4 + cur.pada - 1))}`)
  }
  const y = cur.yoga
  if (y) out.push(`${cellName('yoga', y.index, n)}${AVOIDED_YOGAS.includes(y.index) ? ', avoided' : ''}: the Sun’s and the Moon’s sidereal longitudes summed in ${n.num(gridSpan('nak', y.index))}`)
  return out
}

/**
 * The inspector's selected cell (IN-orrery §5, ruling C70): `Selected: <cell> (<ring> <n> of <N>): <its span>`, the span
 * in whole arc-seconds of the quantity the ring divides (the kit's `gridSpan`): a rāśi in the sidereal longitude, a
 * nakṣatra in the Moon's, a yoga in the sum, a tithi (12°) or a karaṇa (6°) in the elongation. A karaṇa is named by
 * PA4 (`names`), by its number alone while PA2 computes (null).
 */
export function selectedLine(ring: Ring, i: number, names: readonly CycleKaranaName[] | null, n: OrrNames): string {
  const span = (k: Parameters<typeof gridSpan>[0]): string => n.num(gridSpan(k, i))
  const name = selectedName(ring, i, names, n)
  if (ring === 'sign') return `Selected: ${name}: the sidereal longitude in ${span('sign')}`
  if (ring === 'nakshatra') return `Selected: ${name}: the Moon’s sidereal longitude in ${span('nak')}`
  if (ring === 'yoga') return `Selected: ${name}${AVOIDED_YOGAS.includes(i) ? ', avoided' : ''}: the Sun’s and the Moon’s sidereal longitudes summed in ${span('nak')}`
  return `Selected: ${name}: the Moon’s elongation from the Sun in ${span(ring === 'tithi' ? 2.5 : 5)}`
}

/** A cell of a ring by its name and number (`Rohiṇī (nakṣatra 4 of 27)`; a karaṇa's number alone without PA4's names). */
export function selectedName(ring: Ring, i: number, names: readonly CycleKaranaName[] | null, n: OrrNames): string {
  const of = (N: number): string => `${RING_WORD[ring]} ${n.num(String(i + 1))} of ${n.num(String(N))}`
  if (ring === 'sign') return `${n.sign(i)} (${of(12)})`
  if (ring === 'karana') {
    const name = names?.[i]
    return name ? `${n.karana(name)} (${of(60)})` : of(60)
  }
  return cellName(ring, i, n)
}

/** Part (i): the limbs without udaya classification, long or short (never the bare `no udaya`, R-T). */
export function partOne(limbs: readonly CycleLimb[], short: boolean): string {
  return `${limbs.map((l) => LIMB_WORD[l]).join(', ')}: not classified (${short ? 'no sunrise' : 'a day of the cycle has no sunrise'})`
}

type Names = 'full' | 'short' | 'count'

/** Part (ii) at a form: the flags still to come or now, in words, ring labels or counts; or its none-variant. */
function partTwo(fl: Flags, word: 0 | 1, how: Names, n: OrrNames): Tok[] {
  if (fl.classified.length === 0) return []
  const ahead = fl.flags.filter((f) => !f.past)
  const horizon = `Named up to each cycle’s end: ${horizonWords(fl, n)}`
  if (ahead.length === 0) {
    const limbs = fl.unclassified.length ? `${fl.classified.map((l) => LIMB_WORD[l]).join(', ')}: ` : ''
    return [{ t: `${limbs}${word === 0 ? 'no kṣaya or vṛddhi still to come' : 'no kṣaya or vṛddhi'}`, k: true, title: horizon }]
  }
  const out: Tok[] = []
  for (const kind of ['kshaya', 'vriddhi'] as const) {
    const a = ahead.filter((f) => f.kind === kind)
    if (!a.length) continue
    if (out.length) out.push(DOT)
    out.push({ t: WORD[kind][word], k: true, title: horizon })
    if (how === 'count') {
      const by = CYCLE_LIMBS.map((l) => [l, a.filter((f) => f.limb === l)] as const).filter(([, q]) => q.length)
      by.forEach(([l, q], i) =>
        out.push({
          t: `${n.num(String(q.length))} ${q.length === 1 ? LIMB_WORD[l] : LIMB_PLURAL[l]}${i === by.length - 1 ? '' : ','}`,
          title: q.map((f) => cellName(f.limb, f.e.index, n)).join(', '),
          data: { flag: q.map(flagTag).join(' ') },
        }),
      )
      continue
    }
    a.forEach((f, i) => {
      if (f.limb === 'yoga' && (i === 0 || a[i - 1]!.limb !== 'yoga')) out.push({ t: 'yoga', k: true })
      const name = flagName(f.limb, f.e.index, how === 'full', n)
      out.push({ t: `${name}${i === a.length - 1 ? '' : ','}`, lang: n.langOf(name), title: `${cellName(f.limb, f.e.index, n)}: ${flagWords(f, n)}`, data: { flag: flagTag(f) } })
    })
  }
  return out
}

/**
 * Line 3's forms in the Readout's precedence (T1-01): (0) part (i) long with part (ii)'s words and full names; (1)
 * part (ii)'s named shorter forms (ring labels, short words, both; the none-variant's short form); (2) part (i)'s
 * short form; (3) part (ii)'s counts. Part (i) is in every form; a line no form fits fails closed (`fitForm` null).
 */
export function line3Forms(fl: Flags, n: OrrNames): Tok[][] {
  const one = (short: boolean): Tok[] => (fl.unclassified.length ? [{ t: partOne(fl.unclassified, short), k: true }] : [])
  const named: [0 | 1, Names][] = [
    [0, 'full'],
    [0, 'short'],
    [1, 'full'],
    [1, 'short'],
  ]
  const forms: Tok[][] = named.map(([w, how]) => joinParts(one(false), partTwo(fl, w, how, n)))
  forms.push(joinParts(one(true), partTwo(fl, 1, 'short', n)))
  // counts only where there is something to count (the none-variant has no count form)
  if (fl.flags.some((f) => !f.past)) forms.push(joinParts(one(true), partTwo(fl, 0, 'count', n)), joinParts(one(true), partTwo(fl, 1, 'count', n)))
  // each form once: a form that repeats an earlier one could never be taken
  const seen = new Set<string>()
  return forms.filter((f) => {
    const key = f.map((k) => k.t).join(' ')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** The engine flags line 3 must name (T-EQ): the classified cycles' kṣaya and vṛddhi elements still to come or now, each once. */
export function wantedFlags(fl: Flags): string[] {
  return fl.flags.filter((f) => !f.past).map(flagTag)
}

/** The flags a line names, read from its tokens' `data-flag` (each once). */
export function namedFlags(toks: readonly Tok[]): string[] {
  return toks.flatMap((k) => String(k.data?.flag ?? '').split(' ').filter(Boolean))
}

const NEAR_T = (secs: number, n: Pick<OrrNames, 'num'>): string =>
  `Within ${n.num(String(secs))} s of an element’s end (Settings: Near-sunrise boundary): that day’s udaya element, and so a kṣaya or vṛddhi beside it, may flip`

/**
 * Line 4 (R-S), the near words: `sunrise near an end: <date> (<limbs>)`, two or more joined by `, `, soonest first;
 * then `near an end:`; then the soonest and `and N more`, the others named in that phrase's title. Empty with none near.
 */
export function line4Forms(near: readonly Near[], secs: number, n: OrrNames): Tok[][] {
  if (!near.length) return [[]]
  const tip = NEAR_T(secs, n)
  const one = (q: Near, last: boolean): Tok => ({ t: `${n.date(q.s.jdUt)} (${q.limbs.map((l) => LIMB_WORD[l]).join(', ')})${last ? '' : ','}`, title: `${n.dateTime(q.s.jdUt)}: ${tip}`, data: { near: String(q.s.jdUt) } })
  const all = near.map((q, i) => one(q, i === near.length - 1))
  const first = near[0]!
  const rest = near.slice(1)
  const forms: Tok[][] = [
    [{ t: 'sunrise near an end:', k: true, title: tip }, ...all],
    [{ t: 'near an end:', k: true, title: tip }, ...all],
  ]
  if (rest.length)
    forms.push([
      { t: 'near an end:', k: true, title: tip },
      one(first, false),
      { t: `and ${n.num(String(rest.length))} more`, k: true, title: rest.map((q) => `${n.dateTime(q.s.jdUt)} (${q.limbs.map((l) => LIMB_WORD[l]).join(', ')})`).join('; '), data: { near: rest.map((q) => String(q.s.jdUt)).join(' ') } },
    ])
  return forms
}

/** A name without its parenthetical gloss: `Viṣṭi (Bhadrā)` → `Viṣṭi`. */
const withoutGloss = (s: string): string => s.replace(/\s*\([^)]*\)\s*$/, '')

/**
 * Line 5's forms, widest first (T1-01 line 5): the yoga and the karaṇa with their limb words and key glyphs, the Viṣṭi
 * karaṇa as `Viṣṭi (Bhadrā)` (the app's label); then without `(Bhadrā)`; then without the limb words. A form equal to
 * an earlier one is left out.
 */
export function line5Forms(cur: Current, fixed: (i: number) => boolean, n: OrrNames): Tok[][] {
  const y = cur.yoga
  const k = cur.karana
  const name = (t: string): Tok => ({ t, lang: n.langOf(t) })
  const yo = (words: boolean): Tok[] => (y ? [...(words ? [{ t: 'yoga', k: true }] : []), { t: '', glyph: { kind: 'yoga' } } as Tok, name(n.yoga(y.index))] : [])
  const kr = (words: boolean, gloss: boolean): Tok[] =>
    k ? [...(words ? [{ t: 'karaṇa', k: true }] : []), { t: '', glyph: { kind: 'karana', index: k.index, fixed: fixed(k.index) } } as Tok, name(gloss ? n.karana(k.name) : withoutGloss(n.karana(k.name)))] : []
  const forms = [joinParts(yo(true), kr(true, true)), joinParts(yo(true), kr(true, false)), joinParts(yo(false), kr(false, false))]
  return forms.filter((f, i) => i === 0 || f.map((x) => x.t).join(' ') !== forms[i - 1]!.map((x) => x.t).join(' '))
}

/** A line without its key glyphs (`?bare=1` sets none; the line is fitted as drawn). */
export const withoutGlyphs = (toks: readonly Tok[]): Tok[] => toks.filter((k) => !k.glyph)

// ---------------------------------------------------------------------------------------------- the spoken lines

/**
 * The janma words (the outline's title, the spoken list): over the birth day with the Varies mark only where two or
 * more nakṣatras are candidates (R-U); one is named plain, as for a known time, with the two bases where they differ.
 */
export function janmaText(janma: readonly number[], varies: boolean, bases: { chart: string; calendar: string } | null, n: Pick<OrrNames, 'nak'>): string {
  // (the chart's basis named in every branch: the candidates are the chart's too, on its ayanāṃśa)
  const basis = bases ? `chart basis, ${bases.chart}; the dial is on the calendar basis, ${bases.calendar}` : null
  if (varies) return `Janma nakṣatra: the Moon’s over the birth day, ${janma.map((i) => n.nak(i)).join(' or ')} (unknown birth time: varies${basis ? `; ${basis}` : ''})`
  return `Janma nakṣatra: the Moon’s at birth, ${n.nak(janma[0] ?? 0)}${basis ? ` (${basis})` : ''}`
}

/**
 * The words of the marks the chart sets on the dial (T1-01 States, chart basis ≠ calendar basis): the janma outline and
 * the Lagna tick stand at the chart's own values, on its ayanāṃśa (the renderer converts no longitude: D24), so where
 * that is not the calendar basis the dial is drawn on, the legend and the tick's title say so.
 */
export function basisWords(bases: { chart: string; calendar: string } | null): { janma: string; lagna: string; lagnaTitle: string } {
  if (!bases) return { janma: 'janma', lagna: 'Lagna', lagnaTitle: 'The chart’s Lagna' }
  return { janma: 'janma: chart basis', lagna: 'Lagna: chart basis', lagnaTitle: `The chart’s Lagna on the chart’s basis (${bases.chart}), not the dial’s calendar basis (${bases.calendar})` }
}

/**
 * The dial's accessible name (T1-01 Accessibility): the instant and each limb at it. (Until the day record holding the
 * instant reads them, the card names the dial `Pañcāṅga at <instant>: Day record: computing`, or `Day record: could
 * not be computed` once the view's record has failed.)
 */
export function ariaLabel(t: number, sky: Sky | null, cur: Current, n: OrrNames): string {
  const parts: string[] = []
  if (cur.tithi) parts.push(`${n.tithi(cur.tithi.index)}${sky ? `, ${n.num(truncFixed(shareOf(sky, cur.tithi.index) * 100, 1))} percent elapsed` : ''}`)
  if (cur.nakshatra) parts.push(`nakṣatra ${n.nak(cur.nakshatra.index)}${cur.pada ? ` pāda ${n.num(String(cur.pada))}` : ''}`)
  if (cur.yoga) parts.push(`yoga ${n.yoga(cur.yoga.index)}`)
  if (cur.karana) parts.push(`karaṇa ${n.karana(cur.karana.name)}`)
  if (cur.sunSign !== null) parts.push(`Sun in ${n.sign(cur.sunSign)}`)
  return `Pañcāṅga at ${n.dateTime(t)}: ${parts.join('; ')}`
}

/**
 * A ring's current-cell target's description (IN-orrery §5): only what its pointer words (`titleHit`) add to its name,
 * the Sun's sign on the rāśi ring's and the janma words on a janma nakṣatra's (the spoken list's `janma`), else empty,
 * so a screen reader hears the cell once and in IAST (review 1 of wave 4: the `<title>` read as the description
 * repeated the name, in the label mode's names and numerals, and said `(bold)`).
 */
export function cellDescription(ring: Ring, i: number, sunSign: number | null, janma: readonly number[], janmaWords: string): string {
  if (ring === 'sign') return i === sunSign ? 'also the Sun’s sign' : ''
  if (ring === 'nakshatra') return janma.includes(i) ? janmaWords : ''
  return ''
}

/**
 * What a move of the instant announces (T1-01 keys; T-A11Y): the instant reached, then each limb whose element changed
 * from `before` (the tithi, the nakṣatra or its pāda, the yoga, the karaṇa), or that none did. With either reading
 * unknown (a record pending) the instant alone.
 */
export function moveWords(t: number, before: Current | null, cur: Current | null, n: OrrNames): string {
  const at = n.dateTime(t)
  if (!before || !cur) return at
  const parts: string[] = []
  if (cur.tithi && cur.tithi.index !== before.tithi?.index) parts.push(n.tithi(cur.tithi.index))
  if (cur.nakshatra && (cur.nakshatra.index !== before.nakshatra?.index || cur.pada !== before.pada)) parts.push(`nakṣatra ${n.nak(cur.nakshatra.index)}${cur.pada ? ` pāda ${n.num(String(cur.pada))}` : ''}`)
  if (cur.yoga && cur.yoga.index !== before.yoga?.index) parts.push(`yoga ${n.yoga(cur.yoga.index)}`)
  if (cur.karana && cur.karana.index !== before.karana?.index) parts.push(`karaṇa ${n.karana(cur.karana.name)}`)
  return `${at}: ${parts.length ? parts.join('; ') : 'no limb changed'}`
}

/** x truncated (never rounded) to d decimals, as text. */
export function truncFixed(x: number, d: number): string {
  const f = 10 ** d
  return (Math.trunc(x * f + 1e-9) / f).toFixed(d)
}

export interface SpokenInput {
  /** The dial's accessible name (`ariaLabel`, its pending form included): the list's first line, as the dial's. */
  head: string
  /** Line 1 spoken (`line1Spoken`): now or a moved instant, and the day's sunrise. */
  line1: string
  sky: Sky | null
  cur: Current | null
  fl: Flags | null
  /** Every near sunrise of the cycles (`nearAll`, ended ones marked `past`). */
  near: readonly Near[]
  /**
   * The words the readout shows in place of line 2's values (`Sun–Moon series: computing`, or the day record's) and
   * line 3's (`Pañcāṅga cycles: computing`), or a failed request's (`Day record: could not be computed`), each null
   * where its line has its values or no words (IK §11, R-R).
   */
  standIn: { line2: string | null; line3: string | null }
  /** The frame in words (`Sky frame: Aries at the top, anticlockwise`, `Sun at the top`). */
  frame: string
  janma: string
  /** The record's words where it has no sunrise of its own (`noSunriseWords(…).spoken`), or null. */
  noSunrise: string | null
}

/**
 * Line 1 spoken (review 1: the Day's spoken list left it out, while the Year's says `now`): whether the instant is now
 * or moved from it, and the sunrise the day is reckoned from; `sunrise` null where the day has none at the place (its
 * no-sunrise words stand on their own line) or its record still computes.
 */
export function line1Spoken(isNow: boolean, sunrise: number | null, n: OrrNames): string {
  return `${isNow ? 'Now' : 'Moved from now'}${sunrise === null ? '' : `; the day from sunrise ${n.dateTime(sunrise)}`}`
}

/**
 * The spoken list and Copy as text (IK §11): the dial's reading (its accessible name), line 1 spoken, line 2 spoken or
 * its stand-in words, line 1's no-sunrise words, every flag of the cycles (ended ones included) or line 3's stand-in words, part (i)
 * in its long form only (R-T), each classified cycle's end, every near sunrise (ended ones `past`; nothing when none:
 * R-S), the janma and the frame.
 */
export function spokenLines(p: SpokenInput, n: OrrNames): string[] {
  const out = [p.head, p.line1]
  if (p.sky && p.cur) out.push(line2Spoken(p.sky, p.cur, n))
  else if (p.standIn.line2) out.push(p.standIn.line2)
  if (p.noSunrise) out.push(p.noSunrise)
  if (p.fl) out.push(...udayaLines(p.fl, p.near, n))
  else {
    if (p.standIn.line3) out.push(p.standIn.line3)
    for (const q of p.near) out.push(nearWords(q, n))
  }
  out.push(p.janma, p.frame)
  return out
}

/**
 * The cycles' udaya words, as the spoken list, Copy as text and the inspector state them: part (i) in its long form
 * only (never a short form, never `no udaya`, R-T), each flag of the classified cycles with its sunrises (ended ones
 * included, `past`), each cycle's end, and each near sunrise of `near` (`nearAll`: ended ones `past`). In the names and
 * numerals of `n`: the spoken list's IAST, or the page's names for the inspector; the display's numerals in both
 * (IN-orrery §3, INSTRUMENTS §1.10).
 */
export function udayaLines(fl: Flags, near: readonly Near[], n: OrrNames): string[] {
  const out: string[] = []
  if (fl.unclassified.length) out.push(partOne(fl.unclassified, false))
  if (fl.classified.length) {
    if (!fl.flags.length) out.push(`${fl.unclassified.length ? `${fl.classified.map((l) => LIMB_WORD[l]).join(', ')}: ` : ''}one sunrise in every cell: no kṣaya or vṛddhi in these cycles`)
    for (const f of fl.flags) out.push(`${cellName(f.limb, f.e.index, n)}: ${flagWords(f, n)}`)
    out.push(`Kṣaya and vṛddhi named up to each cycle’s end: ${horizonWords(fl, n)}`)
  }
  for (const q of near) out.push(nearWords(q, n))
  return out
}

const nearWords = (q: Near, n: OrrNames): string => `Sunrise ${n.dateTime(q.s.jdUt)}${q.past ? ' (past)' : ''} near an end of the ${q.limbs.map((l) => LIMB_WORD[l]).join(', ')}: its udaya element may flip`

// ---------------------------------------------------------------------------------------------- checks

/** The udaya check's rule-line label. */
export const UDAYA_LABEL = 'udaya ⇔ kṣaya/vṛddhi'
/** The flags check's rule-line label: line 3 against the engine's flags, and PA2's flags against the day record's. */
export const FLAGS_LABEL = 'readout = engine flags'

/**
 * The Day's flags check (IN-orrery §4): every form of line 3 against PA2's flags (`flagsCheck`), then PA2's flags against
 * the day record holding the instant (`dayFlagsCheck`). A failure of line 3 stands as soon as PA2 has answered; else the
 * check is pending until PA2 and the day record have both answered (SCOPE C76: a check that has not run never stands
 * as holding; review 1 of wave 4: it held while the day record computed). Where PA2 is not asked or failed, or the
 * view's day record failed, the check is not run (null), so it never stands pending for good.
 */
export function dayReadoutFlagsCheck(o: { cycle: PanchangaCycle | 'pending' | null; fl: Flags | null; pt: DayFlags | null; dayFailed: boolean; n: OrrNames }): CheckResult | null {
  if (o.cycle === null || (o.dayFailed && o.cycle === 'pending')) return null
  if (o.cycle !== 'pending' && o.fl) {
    const wanted = wantedFlags(o.fl)
    const bad = line3Forms(o.fl, o.n)
      .map((f) => flagsCheck(namedFlags(f), wanted))
      .find((c) => !c.ok)
    if (bad) return bad
    if (o.pt) return dayFlagsCheck(o.cycle, o.pt)
  }
  return o.dayFailed ? null : pendingAs(pass('flags', FLAGS_LABEL))
}

/**
 * `udaya ⇔ kṣaya/vṛddhi` on the engine's own data (T1-01): every sunrise of a cycle lies in exactly one element of its
 * record, that element is the engine's udaya element of the sunrise, and per element 0 sunrises ⇔ kṣaya and 2 ⇔ vṛddhi
 * (a record without the classification flags nothing). Fails closed naming the first disagreement.
 */
export function udayaCheck(c: PanchangaCycle): CheckResult {
  const LABEL = UDAYA_LABEL
  const byJd = new Map(c.sunrises.map((s) => [s.jdUt, s]))
  for (const limb of CYCLE_LIMBS) {
    const rec = c[limb]
    for (const e of rec.elements) {
      for (const jd of e.sunrises) {
        const s = byJd.get(jd)
        if (!s) return fail('udaya', LABEL, `the ${LIMB_WORD[limb]} ${e.index + 1} names a sunrise the cycle does not list`)
        if (jd < e.start || jd >= e.end) return fail('udaya', LABEL, `a sunrise of the ${LIMB_WORD[limb]} ${e.index + 1} lies outside its cell`)
        if (s.udaya[limb] !== e.index) return fail('udaya', LABEL, `a sunrise in the ${LIMB_WORD[limb]} ${e.index + 1} cell has udaya ${LIMB_WORD[limb]} ${s.udaya[limb] + 1}`)
      }
      const n = e.sunrises.length
      const k = rec.classified && n === 0
      const v = rec.classified && n === 2
      if (e.kshaya !== k || e.vriddhi !== v) return fail('udaya', LABEL, `the ${LIMB_WORD[limb]} ${e.index + 1} holds ${n} sunrises but is flagged ${e.kshaya ? 'kṣaya' : e.vriddhi ? 'vṛddhi' : 'neither'}`)
    }
    for (const s of c.sunrises) {
      if (s.jdUt < rec.start || s.jdUt >= rec.end) continue
      const holders = rec.elements.filter((e) => e.start <= s.jdUt && s.jdUt < e.end)
      if (holders.length !== 1) return fail('udaya', LABEL, `a sunrise lies in ${holders.length} cells of the ${LIMB_WORD[limb]} ring`)
    }
  }
  return pass('udaya', LABEL)
}

/** T-EQ (fail closed): line 3 names exactly the engine's flags still to come or now, each once. */
export function flagsCheck(named: readonly string[], wanted: readonly string[]): CheckResult {
  const LABEL = FLAGS_LABEL
  const a = [...named].sort()
  const b = [...wanted].sort()
  const extra = a.filter((x) => !b.includes(x))
  const missing = b.filter((x) => !a.includes(x))
  const twice = a.filter((x, i) => a.indexOf(x) !== i)
  if (extra.length || missing.length || twice.length)
    return fail('flags', LABEL, `the readout names ${extra.length ? `${extra.join(', ')}, which the engine does not flag` : ''}${missing.length ? `${extra.length ? '; ' : ''}not ${missing.join(', ')}, which the engine flags` : ''}${twice.length ? `; ${twice.join(', ')} twice` : ''}`)
  return pass('flags', LABEL)
}

/** The day record's elements as `dayFlagsCheck` reads them. */
type DayFlags = Pick<DayPanchanga, 'window' | 'sun' | 'tithi' | 'nakshatra' | 'yoga' | 'tithiVriddhi' | 'nakshatraVriddhi' | 'yogaVriddhi'>

/** A day's vṛddhi flag of a limb. */
const dayVriddhi = (p: DayFlags, limb: CycleLimb): boolean => (limb === 'tithi' ? p.tithiVriddhi : limb === 'nakshatra' ? p.nakshatraVriddhi : p.yogaVriddhi)

/** Two engine instants of one boundary (the cycle's and the day record's searches agree to well under this). */
const SAME_JD = 1e-6

/**
 * PA2's flags against the day record's own (fail closed; an engine path the readout does not read): for each classified
 * limb, every kṣaya element of the day and its udaya element when the day flags vṛddhi are flagged so in the cycle
 * (the element of the same index and start), and every element the cycle flags kṣaya inside the day window, or vṛddhi
 * with the day's sunrise the first of its two, is flagged so by the day. Only elements inside the cycle's span are compared,
 * both its bounds less SAME_JD (IN-orrery §4); a day without its sunrise or its next sunrise compares nothing.
 */
export function dayFlagsCheck(c: PanchangaCycle, p: DayFlags): CheckResult {
  const LABEL = FLAGS_LABEL
  const sr0 = p.sun.sunrise
  const sr1 = p.sun.nextSunrise
  if (sr0 === null || sr1 === null) return pass('flags', LABEL)
  const bad: string[] = []
  for (const limb of CYCLE_LIMBS) {
    const rec = c[limb]
    if (!rec.classified) continue
    // the span's end is a boundary too: an element starting there, by the other search a few ms before it, opens the next cycle
    const inCycle = (e: { start: number }): boolean => e.start >= rec.start - SAME_JD && e.start < rec.end - SAME_JD
    const twin = (e: { index: number; start: number }): CycleElement | undefined => rec.elements.find((x) => x.index === e.index && Math.abs(x.start - e.start) < SAME_JD)
    const day = p[limb] as readonly { index: number; start: number; end: number; kshaya: boolean }[]
    for (const e of day) if (e.kshaya && inCycle(e) && twin(e)?.kshaya !== true) bad.push(`the day's kṣaya ${LIMB_WORD[limb]} ${e.index + 1} is not kṣaya in its cycle`)
    const first = day[0]
    if (dayVriddhi(p, limb) && first && inCycle(first) && twin(first)?.vriddhi !== true) bad.push(`the day's vṛddhi ${LIMB_WORD[limb]} ${first.index + 1} is not vṛddhi in its cycle`)
    for (const e of rec.elements) {
      if (e.kshaya && e.start > sr0 && e.end <= sr1 && !day.some((x) => x.kshaya && x.index === e.index && Math.abs(x.start - e.start) < SAME_JD)) bad.push(`the cycle's kṣaya ${LIMB_WORD[limb]} ${e.index + 1} is not kṣaya in the day`)
      if (e.vriddhi && Math.abs((e.sunrises[0] ?? Number.NaN) - sr0) < SAME_JD && !(dayVriddhi(p, limb) && first?.index === e.index)) bad.push(`the cycle's vṛddhi ${LIMB_WORD[limb]} ${e.index + 1} is not vṛddhi in the day`)
    }
  }
  return bad.length ? fail('flags', LABEL, `the cycle and the day record disagree: ${bad.join('; ')}`) : pass('flags', LABEL)
}

/**
 * The chart's marks on the dial (T1-01 States; S15-A6, R-K): the Lagna (its tick, and the Lagna-left frame's reference)
 * and the janma nakṣatras. Under an unknown birth time there is no Lagna, so the frame stands with Aries at the top
 * whatever the setting, and the janma marks are the day's candidates (`unknownTime.moonNakshatras`, each once, varying
 * where there are two or more); with no chart, none of them.
 */
export function chartMarks(
  chart: Pick<ChartResult, 'lagna' | 'unknownTime' | 'bodies'> | null,
  orientation: 'aries-top' | 'lagna-left',
): { lagna: number | null; orientation: 'aries-top' | 'lagna-left'; janma: number[]; janmaVaries: boolean } {
  if (!chart) return { lagna: null, orientation: 'aries-top', janma: [], janmaVaries: false }
  if (chart.unknownTime) {
    const janma = [...new Set(chart.unknownTime.moonNakshatras.map((a) => a.value))]
    return { lagna: null, orientation: 'aries-top', janma, janmaVaries: janma.length > 1 }
  }
  return { lagna: chart.lagna.lon, orientation, janma: [chart.bodies.Mo.nakshatra.index], janmaVaries: false }
}

/**
 * A check still to run (SCOPE C76): the kit's pending check under the name and label `held` carries (a check's label
 * names what the spec fixes, never what the engine found: `60 karaṇas · 8 Viṣṭi` whatever the cycle holds), heard
 * `computing`, so the rule line is fitted with it from the first paint and keeps its rung when it lands.
 */
export const pendingAs = (held: CheckResult): CheckResult => pendingCheck(held.name, held.label, checkSaid(held))

/** The series check's name in its label. */
const SERIES_NAME = 'Sun–Moon series'

/**
 * The rule line's checks and the drawing's: the rings as drawn (27 · 108), PA4's karaṇas (60 / 8 Viṣṭi) and the udaya
 * rule on PA2's cycle, the series on PA1's answer. A request still computing (`'pending'`) gives its checks pending
 * (SCOPE C76: the rule line names them from the first paint, IN-orrery §4); one not asked or failed (`null`) runs none.
 */
export function orrChecks(o: {
  cells: { nakshatra: number; padas: number }
  cycle: PanchangaCycle | 'pending' | null
  series: { refusal: SeriesRefusal | null; maxErrorDeg: number } | 'pending' | null
}): CheckResult[] {
  const out = [checkNakshatra(o.cells.nakshatra, o.cells.padas)]
  if (o.cycle === 'pending') out.push(pendingAs(checkKarana(60, 8)), pendingAs(pass('udaya', UDAYA_LABEL)))
  else if (o.cycle) out.push(checkKarana(o.cycle.karana.names.length, o.cycle.karana.vishti.filter(Boolean).length), udayaCheck(o.cycle))
  if (o.series === 'pending') out.push(pendingAs(checkSeries(SERIES_NAME, null, 0)))
  else if (o.series) out.push(checkSeries(SERIES_NAME, o.series.refusal, o.series.maxErrorDeg))
  return out
}
