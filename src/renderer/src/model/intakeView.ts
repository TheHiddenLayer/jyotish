/**
 * What the intake sheet shows beside the fields (DESIGN §5 Intake sheet; plan I2): the gazetteer rows, the
 * before-sunrise note, and the Sensitivity strip and its sentence. Pure formatting and lookups over the engine's records
 * (D24): every instant, edge and value is the engine's (`resolveTime`, `computeChart` with `opts.sensitivity`); nothing
 * here computes a position, a boundary or an offset.
 */
import { nearestEdge as sharedNearestEdge, spanText as sharedSpanText, uncertaintySpanText } from '@shared/astro/sensitivity'
import { formatClock, MS_PER_DAY, toNumerals, wallPartsOfWallMs, type Numerals } from '@shared/format'
import type { BirthPanchanga, ChartResult, ChartWarning, CivilDate, Place, SensitivityFact, SensitivityResult, VargaKey } from '@shared/types'
import { degMin } from './format'
import { MONTH_NAMES, weekdayOf } from './parseInput'

// ---------------------------------------------------------------------------------------------------
// Gazetteer rows
// ---------------------------------------------------------------------------------------------------

/** `13°05′N 80°16′E`: a gazetteer row's coordinates to the arcminute (truncated). */
export function coordShortText(lat: number, lon: number): string {
  return `${degMin(Math.abs(lat))}${lat < 0 ? 'S' : 'N'} ${degMin(Math.abs(lon))}${lon < 0 ? 'W' : 'E'}`
}

/** Truncate `x` to `d` decimals (a population is never rounded up into a larger city). */
function truncFixed(x: number, d: number): string {
  const f = 10 ** d
  return (Math.floor(x * f + 1e-9) / f).toFixed(d)
}

/**
 * `pop. 7.1M`, `pop. 0.16M`, `pop. 8,400` (DESIGN §5 Intake sheet gazetteer rows): millions to one decimal from a
 * million, to two from ten thousand, the whole number below; null when the gazetteer has none.
 */
export function populationText(pop: number | undefined): string | null {
  if (pop === undefined || !(pop > 0)) return null
  if (pop >= 1e6) return `pop. ${truncFixed(pop / 1e6, 1)}M`
  if (pop >= 1e4) return `pop. ${truncFixed(pop / 1e6, 2)}M`
  return `pop. ${Math.floor(pop).toLocaleString('en-US')}`
}

const REGION_NAMES = ((): Intl.DisplayNames | null => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' })
  } catch {
    return null
  }
})()

/** The country's name: the gazetteer's (`India`), else the region name of its code (plan-fixes E3 item 5), else the code. */
export function countryName(p: Pick<Place, 'country' | 'countryCode'>): string | null {
  if (p.country) return p.country
  if (!p.countryCode) return null
  try {
    return REGION_NAMES?.of(p.countryCode) ?? p.countryCode
  } catch {
    return p.countryCode
  }
}

/** `Kolkata, West Bengal, India`: the place as the field shows it once picked (the name's own parts are not repeated). */
export function placeFullText(p: Pick<Place, 'name' | 'admin1' | 'country' | 'countryCode'>): string {
  const own = p.name.split(/,\s*/)
  const parts = [p.name]
  if (p.admin1 && !own.includes(p.admin1)) parts.push(p.admin1)
  const c = countryName(p)
  if (c && !own.includes(c)) parts.push(c)
  return parts.join(', ')
}

/** `Tamil Nadu, India · Asia/Kolkata · pop. 7.1M`: a gazetteer row's second line. */
export function placeSubText(p: Place, numerals: Numerals = 'latin'): string {
  const where = [p.admin1, countryName(p)].filter((x): x is string => !!x).join(', ')
  const pop = populationText(p.population)
  return [where, p.tz, pop && toNumerals(pop, numerals)].filter((x): x is string => !!x).join(' · ')
}

/** A text split around the first match of a query (case and diacritics ignored), for the underlined match. */
export interface MatchRun {
  before: string
  match: string
  after: string
}

/** Letters without their marks, lower case, one per input character (so indices map back to `text`). */
function foldChars(s: string): string[] {
  return [...s].map((c) => c.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().slice(0, 1) || c)
}

/** Where `query` occurs in `text` (prefix first, then anywhere; case and diacritics ignored), else null. */
export function matchRun(text: string, query: string): MatchRun | null {
  const q = foldChars(query.trim()).join('')
  if (q === '') return null
  const chars = [...text]
  const folded = foldChars(text).join('')
  // One folded character per input character, so the index into `folded` is the index into `chars`.
  if (folded.length !== chars.length) return null
  const at = folded.indexOf(q)
  if (at < 0) return null
  return { before: chars.slice(0, at).join(''), match: chars.slice(at, at + q.length).join(''), after: chars.slice(at + q.length).join('') }
}

/** `3 offline matches`, `1 offline match`, `no offline match`; `20+ offline matches` when the list was cut at `n`. */
export function matchesText(n: number, more = false): string {
  if (n === 0) return 'no offline match'
  return `${n}${more ? '+' : ''} offline ${n === 1 && !more ? 'match' : 'matches'}`
}

// ---------------------------------------------------------------------------------------------------
// Before sunrise (DESIGN §5 Intake sheet callout; panchanga §2.5 vāra)
// ---------------------------------------------------------------------------------------------------

export interface BeforeSunrise {
  /** Whole minutes from the birth to the sunrise that ends the Vedic day (truncated). */
  minutes: number
  /** That sunrise (the engine's `sun.nextSunrise`). */
  sunriseJd: number
  /** The engine's vāra (0 = Sunday) and the civil weekday of the birth date. */
  vara: number
  civilWeekday: number
}

/**
 * The before-sunrise note: present when the engine's vāra differs from the civil weekday because the birth came before
 * the sunrise that ends the Vedic day (`vara.differsFromCivil`, `sun.nextSunrise` after the birth).
 */
export function beforeSunrise(p: Pick<BirthPanchanga, 'vara' | 'sun'>, jdUt: number): BeforeSunrise | null {
  const v = p.vara
  const next = p.sun.nextSunrise
  if (!v || !v.differsFromCivil || next === null || !(next > jdUt)) return null
  return { minutes: Math.floor((next - jdUt) * 1440 + 1e-7), sunriseJd: next, vara: v.index, civilWeekday: v.civilWeekday }
}

/**
 * A UT1 instant (`jdUt`, astro-core §4.1) moved onto the UTC scale of the engine's wall readings, for a time printed to
 * the second beside one the engine read: the engine reads a wall clock from UTC (timeInput `clockAt`), the renderer's
 * formatters read `jdUt` as if it were UTC, and the two differ by DUT1 (under 0.9 s), enough to move a truncated second.
 * The shift UTC − UT1 is the engine's own, taken at an instant it gave both ways (`refJdUt`, `refUtcIso`: the birth);
 * DUT1 drifts by milliseconds a day, so across one Vedic day it holds to the millisecond the ISO instant carries. With
 * no usable reference the instant is returned unchanged.
 */
export function onUtcScale(jdUt: number, refJdUt: number | null, refUtcIso: string | null): number {
  const utcMs = refUtcIso === null ? NaN : Date.parse(refUtcIso)
  if (refJdUt === null || !Number.isFinite(utcMs)) return jdUt
  return jdUt + (utcMs - (refJdUt - 2440587.5) * MS_PER_DAY) / MS_PER_DAY
}

/**
 * `1 h 8 min`, `42 min`, `under 1 min` (digits in `numerals`): how long before sunrise, in whole minutes (truncated, as
 * the sunrise beside it is given to the minute), in the grammar of every other span on the sheet (astro-core §1.4.8
 * `span`: each figure bound to its unit by a no-break space, zero parts omitted), never one of its own (`1h 08m`
 * beside the strip's `2 min 33 s`).
 */
export function hoursMinutesText(minutes: number, numerals: Numerals = 'latin'): string {
  if (minutes < 1) return toNumerals('under 1\u00a0min', numerals)
  return toNumerals(sharedSpanText(Math.floor(minutes) * 60_000), numerals)
}

const WD3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

/** `Sun 23 Aug` (the day in `numerals`). */
export function shortDateText(d: CivilDate, numerals: Numerals = 'latin'): string {
  return `${WD3[weekdayOf(d)]} ${toNumerals(String(d.day), numerals)} ${MONTH_NAMES[d.month - 1]?.slice(0, 3) ?? ''}`
}


// ---------------------------------------------------------------------------------------------------
// Sensitivity (DESIGN §5 Intake sheet "Sensitivity"; astro-core §1.4)
// ---------------------------------------------------------------------------------------------------

/** How the sheet writes a clock reading (`display.format.clock`, `display.format.numerals`). */
export interface ClockFormat {
  clock?: '24h' | '12h'
  numerals?: Numerals
}

/** One stretch of a lane: from `from` to `to` ms after the birth (clipped to the window), with the fact's value there. */
export interface LaneSegment {
  from: number
  to: number
  value: number | null
  /** The stretch holding the birth instant (the birth's own value). */
  current: boolean
}

/**
 * Whether a stretch is drawn as the birth's own value (accent wash and ring, a 600 label): the stretch holding the birth,
 * when the engine gives its value. A lane that changes too often to list (`changes often`, value null) holds no one
 * value at the birth, so it is drawn neutral across the window (the birth line still marks the birth), never like a lane
 * that holds (the Moon's `Hasta 3` under it once looked the same).
 */
export function birthValue(g: Pick<LaneSegment, 'current' | 'value'>): boolean {
  return g.current && g.value !== null
}

/** The fact of a kind (and varga, for a lagna), or null when the engine did not report it. */
export function factOf(s: SensitivityResult, fact: SensitivityFact['fact'], varga: VargaKey | null = null): SensitivityFact | null {
  return s.facts.find((f) => f.fact === fact && (fact !== 'lagna' || f.varga === varga)) ?? null
}

/**
 * The lane of a fact across the uncertainty window `[−U, +U]` (ms): its value between the changes the engine reports
 * inside the window (`c(atMs − 1) = from`, `c(atMs) = to`). Null when the engine lists no changes (more than 16).
 */
export function laneSegments(f: SensitivityFact, uMs: number): LaneSegment[] | null {
  if (f.changes === null) return null
  const cuts = f.changes.filter((c) => c.atMs > -uMs && c.atMs <= uMs)
  const out: LaneSegment[] = []
  let from = -uMs
  let value: number | null = cuts[0] ? cuts[0].from : f.value
  for (const c of cuts) {
    if (c.atMs > from) out.push({ from, to: c.atMs, value, current: from <= 0 && 0 < c.atMs })
    from = c.atMs
    value = c.to
  }
  out.push({ from, to: uMs, value, current: from <= 0 && 0 < uMs })
  // A birth exactly at +U (no instant after it inside the window) still marks the stretch it is in.
  if (!out.some((s) => s.current)) {
    const last = out[out.length - 1]
    if (last) last.current = true
  }
  return out
}

/** The changes inside the window `(−U, +U]`, earliest first; null when the engine lists none (more than 16). */
export function windowChanges(f: SensitivityFact, uMs: number): SensitivityFact['changes'] {
  return f.changes === null ? null : f.changes.filter((c) => c.atMs > -uMs && c.atMs <= uMs)
}

/**
 * `04:40:14` (`04:40` with `seconds: false`; `04:40:14 AM` on a 12-hour clock) of a wall reading in UTC-encoded ms
 * (astro-core §1.4.7), truncated, in the display's clock and numerals (display §9.6).
 */
export function wallClockText(wallMs: number, opts: ClockFormat & { seconds?: boolean } = {}): string {
  return formatClock(wallPartsOfWallMs(wallMs), { clock: opts.clock, numerals: opts.numerals, showSeconds: opts.seconds ?? true })
}

/** Whole civil days from the birth's wall date to a wall reading's date (`1`: the next day), 0 without a birth reading. */
export function wallDayOffset(s: Pick<SensitivityResult, 'birthWallMs'>, wallMs: number): number {
  return s.birthWallMs === null ? 0 : Math.floor(wallMs / MS_PER_DAY) - Math.floor(s.birthWallMs / MS_PER_DAY)
}

/** ` (next day)`, ` (day before)`, ` (2 days later)`; empty on the birth's own date. */
export function dayOffsetText(days: number): string {
  if (days === 0) return ''
  if (days === 1) return ' (next day)'
  if (days === -1) return ' (day before)'
  return days > 0 ? ` (${days} days later)` : ` (${-days} days before)`
}

/**
 * How far the birthplace clock moved between the birth and an edge (astro-core §1.4.7: `wallMs − birthWallMs − atMs`),
 * ms; 0 when it did not, null without both readings. A DST change reads ±3 600 000.
 */
export function clockChangeMs(s: Pick<SensitivityResult, 'birthWallMs'>, atMs: number, wallMs: number | null): number | null {
  if (s.birthWallMs === null || wallMs === null) return null
  const d = wallMs - s.birthWallMs - atMs
  // Readings are whole milliseconds; a clock change is a whole number of seconds.
  return Math.abs(d) < 500 ? 0 : d
}

/**
 * The UTC offset, minutes east, of an edge after a clock change (types/sensitivity `birthWallMs`: "the UI marks a label
 * whose change is not 0 with its offset (`time.offsetMinutes + change / 60000`)"); null when the clock did not change
 * or the birth's offset is unknown.
 */
export function changedOffsetMinutes(s: Pick<SensitivityResult, 'birthWallMs'>, birthOffsetMinutes: number | null, atMs: number, wallMs: number | null): number | null {
  const d = clockChangeMs(s, atMs, wallMs)
  return d === null || d === 0 || birthOffsetMinutes === null ? null : birthOffsetMinutes + d / 60000
}

/**
 * Whether the birthplace clock reads the same way at an edge of the window (`side` −1: −U, +1: +U) as at the birth, from
 * the engine's own wall readings on that side (every change, and every fact's previous and next edge):
 * - `changed`: a reading inside the window already shows a clock change;
 * - `same`: none inside does, and the nearest reading at or beyond the edge shows none either (a clock that changes and
 *   changes back within those hours, which no zone does, would not be seen);
 * - `unknown`: no reading at or beyond the edge, or that reading shows a change that may lie inside the window.
 * Until the engine reports the edges' own readings (Requests: E12), an edge that is not `same` carries no label.
 */
export function windowEdgeClock(s: SensitivityResult, side: -1 | 1): 'same' | 'changed' | 'unknown' {
  if (s.birthWallMs === null) return 'unknown'
  const u = s.uncertaintySec * 1000
  const reads: { at: number; change: number }[] = []
  const add = (at: number | null, wall: number | null): void => {
    if (at === null || at === 0 || Math.sign(at) !== side) return
    const change = clockChangeMs(s, at, wall)
    if (change !== null) reads.push({ at: Math.abs(at), change })
  }
  for (const f of s.facts) {
    for (const c of f.changes ?? []) add(c.atMs, c.wallMs)
    add(f.prevMs, f.prevWallMs)
    add(f.nextMs, f.nextWallMs)
  }
  if (reads.some((r) => r.at <= u && r.change !== 0)) return 'changed'
  const beyond = reads.filter((r) => r.at >= u).sort((a, b) => a.at - b.at)[0]
  if (!beyond) return 'unknown'
  return beyond.change === 0 ? 'same' : 'unknown'
}

/**
 * `±15 min`, `±60 min` (whole minutes, as the uncertainty chips say them), `±1 min 30 s`, `±45 s`: the uncertainty U,
 * in `numerals`. The engine's own `U` (astro-core §1.4.8, src/shared/astro/sensitivity `uncertaintySpanText`), so the
 * sheet and the chart's banner never write one window two ways: a U that is not whole minutes (a Settings value in
 * seconds) is written exactly (`±6.6 min` for 400 s would misstate the window by 4 s), and each figure is bound to its
 * unit by a no-break space.
 */
export function uncertaintyText(uSec: number, numerals: Numerals = 'latin'): string {
  // U is whole seconds (astro-core §1.4.2); rounding keeps a U carried as minutes (400 / 60 · 60) whole. An exact time
  // (U = 0) is a window of none, `±0 s`, not the span's `under 1 s`.
  const u = Math.round(uSec)
  return toNumerals(`±${u > 0 ? uncertaintySpanText(u) : '0\u00a0s'}`, numerals)
}

/**
 * `−60 min` / `+60 min`: a window end said as its distance from the birth, for an end whose clock reading cannot be
 * vouched for (`windowLabels` null there): the true distance whatever the clocks did.
 */
export function windowEndText(uSec: number, side: -1 | 1, numerals: Numerals = 'latin'): string {
  return uncertaintyText(uSec, numerals).replace('±', side < 0 ? '−' : '+')
}

/**
 * `4 min 28 s`, `1 h 2 min`, `38 s`, `under 1 s`: a distance from the recorded time in `numerals`, written by the one
 * implementation the chart's banner uses (astro-core §1.4.8 `span`, src/shared/astro/sensitivity: whole seconds,
 * truncated, then the non-zero parts of hours, minutes and seconds joined by a space, each figure bound to its unit by
 * a no-break space), so the sheet and the banner never say one distance two ways (the sheet said `4.4 min` where the
 * banner said `4 min 28 s`). The sign is dropped: the caller says `before` or `after`.
 *
 * Like every reading here it truncates: a boundary 38.927 s before a 01:30:00 birth is `38 s` before it, and the strip
 * labels the boundary `01:29:21` (its wall reading truncated to the second).
 */
export function spanText(ms: number, numerals: Numerals = 'latin'): string {
  return toNumerals(sharedSpanText(ms), numerals)
}

/** `4 min 28 s after the recorded time`: an instant `atMs` from the birth, when no clock reading can be given for it. */
export function fromRecordedTimeText(atMs: number, numerals: Numerals = 'latin'): string {
  return `${spanText(atMs, numerals)} ${atMs < 0 ? 'before' : 'after'} the recorded time`
}

/**
 * `Āśleṣā 1`: a nakṣatra's name and its pada (1..4, in `numerals`) bound by a no-break space, so a line never ends with
 * the name and starts with the pada (`(Jyeṣṭhā` / `3) hold.`); the parentheses around it in a sentence have no break
 * opportunity of their own.
 */
export function padaText(name: string, pada: number, numerals: Numerals = 'latin'): string {
  return `${name}\u00a0${toNumerals(String(pada), numerals)}`
}

/**
 * The window row's three readings: the clock at −U, at the birth, at +U. All three carry seconds when any of them has
 * any (a birth at 07:00:42 ±5 min spans 06:55:42–07:05:42: ends cut to the minute would misstate the window by 42 s at
 * both ends); otherwise none does (`04:37 04:52 05:07`). An edge whose reading cannot be vouched for (`windowEdgeClock`
 * not `same`: the clocks change, or may change, inside the window) is null: `birthWallMs ± U` would name a time the
 * clock never showed.
 */
export function windowLabels(s: SensitivityResult, fmt: ClockFormat = {}): { from: string | null; at: string; to: string | null } | null {
  if (s.birthWallMs === null) return null
  const birth = s.birthWallMs
  const u = s.uncertaintySec * 1000
  const edge = (side: -1 | 1): number | null => (windowEdgeClock(s, side) === 'same' ? birth + side * u : null)
  const ends = [edge(-1), edge(1)] as const
  const seconds = [birth, ...ends].some((ms) => ms !== null && wallPartsOfWallMs(ms).second >= 1)
  const read = (ms: number | null): string | null => (ms === null ? null : wallClockText(ms, { ...fmt, seconds }))
  return { from: read(ends[0]), at: wallClockText(birth, { ...fmt, seconds }), to: read(ends[1]) }
}

/** Which side of the recorded time an edge lies on. */
export type EdgeSide = 'before' | 'after'

/**
 * A fact's nearest edge inside the window, as the chart's banner measures it (astro-core §1.4.3 Margins): the
 * before-edge counts when `prevMs > −U`, the after-edge when `nextMs ≤ U`; the nearer wins and a tie goes to the
 * before-edge. `marginMs` is the distance (`0 − prevMs` before, never −0). Null when neither edge is in the window. The
 * banner's own implementation (src/shared/astro/sensitivity), a lookup over the engine's two edges.
 */
export function nearestEdge(f: Pick<SensitivityFact, 'prevMs' | 'nextMs'>, uMs: number): { marginMs: number; side: EdgeSide } | null {
  return sharedNearestEdge(f, uMs)
}

// ----- the strip's label ladder (DESIGN §4.7 rules 1, 4 and 9) -----

/**
 * The order in which a change row offers its labels (0 first): the change nearest before the birth, the one nearest
 * after it, the first and the last, then the rest by distance from the birth. Returns each change's rank.
 */
export function changeRanks(atMs: readonly number[]): number[] {
  const n = atMs.length
  const order: number[] = []
  const take = (i: number): void => {
    if (i >= 0 && i < n && !order.includes(i)) order.push(i)
  }
  let before = -1
  atMs.forEach((a, i) => {
    if (a <= 0) before = i
  })
  take(before)
  take(atMs.findIndex((a) => a > 0))
  take(0)
  take(n - 1)
  atMs
    .map((a, i) => ({ a: Math.abs(a), i }))
    .sort((x, y) => x.a - y.a || x.i - y.i)
    .forEach((x) => take(x.i))
  const rank = new Array<number>(n).fill(0)
  order.forEach((i, r) => {
    rank[i] = r
  })
  return rank
}

/**
 * Which changes bound the birth's own stretch: the one nearest at or before the birth (`atMs ≤ 0`: the birth already
 * has its new value) and the one nearest after it. Those two say where the birth's value begins and ends, so the strip
 * labels them before any other (`layoutAxis`); `atMs` in any order.
 */
export function birthBounds(atMs: readonly number[]): boolean[] {
  let before = -1
  let after = -1
  atMs.forEach((a, i) => {
    if (a <= 0 && (before < 0 || a > atMs[before]!)) before = i
    if (a > 0 && (after < 0 || a < atMs[after]!)) after = i
  })
  return atMs.map((_, i) => i === before || i === after)
}

/** A label offered to one row of the strip: centred on `x` where it fits, `w` wide, placed in `rank` order. */
export interface RowLabel {
  x: number
  w: number
  rank: number
}

/** A placed label: its box `[x0, x1]`, and where its text is anchored. */
export interface PlacedLabel {
  x0: number
  x1: number
  anchor: 'start' | 'middle' | 'end'
  tx: number
}

/**
 * The collision ladder of a row of labels (DESIGN §4.7 rule 4: text boxes may not overlap): in rank order, each label is
 * centred on its tick, moved inside `[0, width]` at the ends (anchored at the edge), and kept only when its box stays
 * `gap` px clear of every label already kept; the others are dropped (their tick stays, with the time in its tooltip,
 * and the sentence gives the count and the span). Labels in `reserved` are boxes already taken on the row.
 */
export function placeRowLabels(labels: readonly RowLabel[], width: number, gap: number, reserved: readonly (readonly [number, number])[] = []): (PlacedLabel | null)[] {
  const out: (PlacedLabel | null)[] = labels.map(() => null)
  const taken: (readonly [number, number])[] = [...reserved]
  const order = labels.map((_, i) => i).sort((a, b) => labels[a]!.rank - labels[b]!.rank || a - b)
  for (const i of order) {
    const l = labels[i]!
    if (l.w > width) continue
    let x0 = l.x - l.w / 2
    let anchor: PlacedLabel['anchor'] = 'middle'
    let tx = l.x
    if (x0 < 0) {
      x0 = 0
      anchor = 'start'
      tx = 0
    } else if (x0 + l.w > width) {
      x0 = width - l.w
      anchor = 'end'
      tx = width
    }
    const x1 = x0 + l.w
    if (taken.some(([a, b]) => x0 < b + gap && x1 > a - gap)) continue
    taken.push([x0, x1])
    out[i] = { x0, x1, anchor, tx }
  }
  return out
}

/** A stretch of a lane too narrow for its label inside its ring, offered a label under the lane. */
export interface Sliver {
  /** Its ends on the strip, px. */
  a: number
  b: number
  /** Its value's name (`Le`). */
  text: string
  /** It holds the birth: always named, alone, beside the birth line (`sliverLabels`). */
  current: boolean
  /** Its label is set as the birth's own value (600). */
  own: boolean
  /** Its place in the lane: two slivers side by side have consecutive indices. */
  index: number
}

/** A sliver's label under its lane: its box and its text (a run's range, `Le–Aq`, on the run's first sliver). */
export interface SliverLabel {
  box: PlacedLabel
  text: string
}

/** Where a lane's labels keep clear of the birth line: the strip's width, the air between two labels (`gap`) and between
 *  a label and the line (`clear`, DESIGN §4.7: 3 px from a mark), the line's x and its half width. */
export interface SliverGeometry {
  width: number
  gap: number
  clear: number
  birthX: number
  tickHalf: number
}

/**
 * The label of the birth's own stretch under its lane, when it is too narrow for one inside its ring: beside the birth
 * line, `clear` px from its foot, on the side of the line where more of the stretch lies (where its label sits inside the
 * ring when it fits there), or else on the other side; its box rounded away from the line to the 0.1 px the strip draws
 * at, so the rounding never brings it nearer. Null only when the label fits on neither side of the strip.
 */
function besideBirth(x: Sliver, w: number, g: SliverGeometry): PlacedLabel | null {
  const before = (): PlacedLabel | null => {
    const tx = Math.floor((g.birthX - g.tickHalf - g.clear) * 10) / 10
    return tx - w >= 0 ? { x0: tx - w, x1: tx, anchor: 'end', tx } : null
  }
  const after = (): PlacedLabel | null => {
    const tx = Math.ceil((g.birthX + g.tickHalf + g.clear) * 10) / 10
    return tx + w <= g.width ? { x0: tx, x1: tx + w, anchor: 'start', tx } : null
  }
  return g.birthX - g.tickHalf - x.a >= x.b - (g.birthX + g.tickHalf) ? (before() ?? after()) : (after() ?? before())
}

/**
 * The labels under a lane for its slivers (DESIGN §4.7 rule 4; Sensitivity.tsx). The birth's own stretch is named first,
 * always, beside the birth line (`besideBirth`): centred under the stretch its label would stand on the line's foot
 * whenever the stretch is too narrow for it inside (the line splits it in two), and it was dropped, leaving the birth's
 * own value (the accent ring) the one stretch of the lane without a name (Chennai 1987-08-23 08:00 ±60 min, D9 Aq). The
 * others are each centred under their stretch, or end at the window's end they touch, nearest the birth first
 * (`changeRanks` of the stretches' middles), `gap` clear of the birth line's foot and of each other (`placeRowLabels`).
 * A run of side-by-side slivers whose labels do not all fit is named once, as its first and last values joined by an en
 * dash and centred under the whole run (`Le–Aq`): naming every other one (`Le Li Sg Aq` under Le Vi Li Sc Sg Cp Aq) read
 * as a run of consecutive signs and left three stretches unnamed. The birth's own stretch is never folded into a run.
 * Each sliver keeps its own value in its title (the caller's). The result is per sliver: the label it carries, or null
 * (a run's other slivers; a label with no room).
 */
export function sliverLabels(slivers: readonly Sliver[], g: SliverGeometry, measure: (text: string, own: boolean) => number): (SliverLabel | null)[] {
  const ranks = changeRanks(slivers.map((x) => (x.a + x.b) / 2 - g.birthX))
  const reserved: [number, number][] = [[g.birthX - g.tickHalf, g.birthX + g.tickHalf]]
  const cur = slivers.findIndex((x) => x.current)
  const birth = slivers[cur]
  const ownBox = birth ? besideBirth(birth, measure(birth.text, birth.own), g) : null
  if (ownBox) reserved.push([ownBox.x0, ownBox.x1])
  /** Places groups of slivers (a sliver alone, or a run named as its range), each at its middle, nearest the birth first. */
  const place = (all: readonly (readonly number[])[]): (SliverLabel | null)[] => {
    const groups = all.filter((grp) => !grp.includes(cur))
    const offered = groups.map((grp) => {
      const first = slivers[grp[0]!]!
      const last = slivers[grp[grp.length - 1]!]!
      const text = grp.length > 1 ? `${first.text}–${last.text}` : first.text
      return { text, own: grp.length === 1 && first.own, x: (first.a + last.b) / 2, rank: Math.min(...grp.map((k) => ranks[k] ?? k)) }
    })
    const boxes = placeRowLabels(
      offered.map((o) => ({ x: o.x, w: measure(o.text, o.own), rank: o.rank })),
      g.width,
      g.gap,
      reserved,
    )
    const out: (SliverLabel | null)[] = slivers.map(() => null)
    if (birth && ownBox) out[cur] = { box: ownBox, text: birth.text }
    groups.forEach((grp, k) => {
      const box = boxes[k]
      if (box) out[grp[0]!] = { box, text: offered[k]!.text }
    })
    return out
  }
  const alone = place(slivers.map((_, k) => [k]))
  // Runs of side-by-side slivers, the birth's own stretch apart; a run some of whose labels found no room is one group.
  const runs: number[][] = []
  slivers.forEach((x, k) => {
    const prev = slivers[k - 1]
    if (prev && !x.current && !prev.current && x.index === prev.index + 1) runs[runs.length - 1]!.push(k)
    else runs.push([k])
  })
  const crowded = (run: readonly number[]): boolean => run.length > 1 && run.some((k) => alone[k] === null)
  if (!runs.some(crowded)) return alone
  return place(runs.flatMap((run) => (crowded(run) ? [run] : run.map((k) => [k]))))
}

// ----- the axis ladder: the change rows, above the window row (DESIGN §4.7 rules 1, 4 and 9) -----

/**
 * A change offered to a row of the axis: its tick, its label's width (Infinity: it has no label), its rank (0 first),
 * and whether it bounds the birth's own stretch (`birthBounds`; for a D1 change, of the D1 or the D9 lagna).
 */
export interface AxisMark {
  x: number
  w: number
  rank: number
  bound?: boolean
  /**
   * The index, in the row above, of a change at this change's instant (a D9 change at a D1 change's: each row draws
   * its own). When that change has a label, this change's label either stands right under it (the next line, the same
   * box: the two read as a column, one time per row, and need no tick between them), or two lines down at least, its
   * tick starting under the twin's label, so only the lines below that label stand in its way (and the tick between
   * them reads as one, never a 2 px dash).
   */
  twin?: number
}

/** Where a change's label went: its box on line `line` of the axis (0 is the first change row's line). */
export interface AxisLabel extends PlacedLabel {
  line: number
}

/**
 * One change row laid out: the lines it takes (its name is centred on them, with `+n more` under the name when some
 * changes have no label), and its changes' labels (null: a stub).
 */
export interface AxisRowLayout {
  first: number
  lines: number
  /** Changes drawn as a stub without a label (said under the row name as `+n more`, each named in its tick's title). */
  hidden: number
  labels: (AxisLabel | null)[]
  /**
   * Where each change's tick starts: under its twin's label, on this line (null: from the lanes). A label on the next
   * line is stacked under its twin's and has no tick of its own.
   */
  under: (number | null)[]
}

/** The strip's spacing, px. */
export interface AxisGeometry {
  width: number
  /** Air between two labels on one line. */
  gap: number
  /** Air between a tick and a label it runs beside (DESIGN §4.7: a label keeps 3 px clear of a mark). */
  clear: number
  /** Half a tick's stroke. */
  tickHalf: number
}

/** A label of a row above, on its line. */
interface AboveBox {
  x0: number
  x1: number
  line: number
}

/** A lower row's change, and the index of its twin in the row being laid out (`twinOf`), if it has one there. */
type BelowMark = AxisMark & { twinOf?: number }

/** Whether a tick at `x` touches the box `[a, b]` widened by `pad`. */
const touches = (x: number, [a, b]: readonly [number, number], g: Pick<AxisGeometry, 'tickHalf'>, pad: number): boolean => x + g.tickHalf > a - pad && x - g.tickHalf < b + pad

/**
 * [labels of the changes that bound the birth's stretch, −lower rows' such ticks covered, labels, labels of twins whose
 * twin has a label, −lower rows' other ticks covered, nearness to the birth, −labels off their tick's centre, −labels on
 * the second line].
 */
type Score = [number, number, number, number, number, number, number, number]
const better = (a: Score, b: Score): boolean => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! > b[i]!
  return false
}

interface LadderOpt {
  id: number
  i: number
  line: 0 | 1
  box: PlacedLabel
  score: Score
}

/**
 * One row's labels on up to two lines (the row's own line and the one under it), the most that fit: a label is centred
 * on its tick, or at either end of it (the tick then stands over the label's first or last figure) when centred it would
 * leave the strip or not fit; and
 * - no two labels on a line come within `gap` of each other (rule 4);
 * - no tick runs through a change label (rule 1): a tick whose label is on the second line passes between the labels of
 *   the first, `clear` from each, and never under a label of a row above (`above`). Every tick runs from the lanes, but
 *   a twin's (`twins`: its twin's label in the row above) starts under that label, so only the labels on the lines
 *   below it stand in its way; its label is stacked right under the twin's (the next line, the same anchor, so the
 *   same box: no tick) or two lines down at least. Nothing else stands in a tick's way (the window row is drawn under
 *   the change rows, where no tick reaches).
 * The changes that bound the birth's own stretch (`bound`: where the birth's value begins and ends) come first: the
 * arrangement labels as many of them as can be labelled, and leaves the lower rows' (`below`) free for their own row,
 * before it counts any other label (a busy row once kept labels almost an hour away and left the end of the birth's
 * own D9 sign, 8 min after it, a stub). Then it labels the most changes; of as many, it labels a twin whose twin has a
 * label before another change (a twin's stub would stand on its twin's tick, unseen: at 279 px the ±60 min ladder left
 * 05:36:57 of the D9 row a stub under the D1 row's, where leaving another change a stub costs no label); then it leaves the lower
 * rows' other ticks free, and prefers the changes nearest the birth (`rank`), centred labels, and a single line. Exact (a dynamic programme over the
 * changes left to right, its state the last label of each line). A label never counts as covering its own twin below
 * (`twinOf`): that tick starts under it.
 */
function rowLadder(
  marks: readonly AxisMark[],
  first: number,
  twins: readonly (AxisLabel | null)[],
  above: readonly AboveBox[],
  below: readonly BelowMark[],
  g: AxisGeometry,
): (AxisLabel | null)[] {
  const n = marks.length
  const flat: LadderOpt[] = []
  const opts: LadderOpt[][] = marks.map((m, i) => {
    const list: LadderOpt[] = []
    const tw = twins[i] ?? null
    if (!(m.w <= g.width) || above.some((b) => (tw === null || b.line > tw.line) && touches(m.x, [b.x0, b.x1], g, g.clear))) return list
    const boxes: [PlacedLabel, number][] = [
      [{ x0: m.x - m.w / 2, x1: m.x + m.w / 2, anchor: 'middle', tx: m.x }, 0],
      [{ x0: m.x - g.tickHalf, x1: m.x - g.tickHalf + m.w, anchor: 'start', tx: m.x - g.tickHalf }, 1],
      [{ x0: m.x + g.tickHalf - m.w, x1: m.x + g.tickHalf, anchor: 'end', tx: m.x + g.tickHalf }, 1],
    ]
    for (const line of [0, 1] as const) {
      for (const [box, off] of boxes) {
        // Under its twin's label: stacked right under it (the same box), or two lines down, its tick a line long.
        if (tw && (first + line < tw.line + 1 || (first + line === tw.line + 1 && box.anchor !== tw.anchor))) continue
        // (A change at the very edge may stand its label a pixel past it: the drawing does not clip.)
        if (box.x0 < -1 || box.x1 > g.width + 1) continue
        const covered = below.filter((x) => x.twinOf !== i && touches(x.x, [box.x0, box.x1], g, g.clear))
        const bounds = covered.filter((x) => x.bound === true).length
        const o: LadderOpt = { id: flat.length, i, line, box, score: [m.bound === true ? 1 : 0, -bounds, 1, tw ? 1 : 0, bounds - covered.length, n - m.rank, -off, -line] }
        flat.push(o)
        list.push(o)
      }
    }
    return list
  })
  // The leftmost a label still to come can start, from each change on: a last label wholly left of it constrains nothing.
  const reach = new Array<number>(n + 1).fill(Infinity)
  for (let i = n - 1; i >= 0; i--) reach[i] = Math.min(reach[i + 1]!, ...(opts[i] ?? []).map((o) => Math.min(o.box.x0, marks[i]!.x - g.tickHalf)))

  interface State {
    a: number
    b: number
    score: Score
    prev: State | null
    pick: LadderOpt | null
  }
  const key = (a: number, b: number): string => `${a}|${b}`
  let states = new Map<string, State>([[key(-1, -1), { a: -1, b: -1, score: [0, 0, 0, 0, 0, 0, 0, 0], prev: null, pick: null }]])
  for (let i = 0; i < n; i++) {
    const lo = reach[i]!
    const next = new Map<string, State>()
    const put = (s: State): void => {
      const k = key(s.a, s.b)
      const cur = next.get(k)
      if (!cur || better(s.score, cur.score)) next.set(k, s)
    }
    for (const s0 of states.values()) {
      // A last label that no label to come can touch is as good as none (keeps the state space small).
      const la = s0.a >= 0 ? flat[s0.a]! : null
      const lb = s0.b >= 0 ? flat[s0.b]! : null
      const a = la && la.box.x1 + Math.max(g.gap, g.clear) <= lo ? -1 : s0.a
      const b = lb && lb.box.x1 + g.gap <= lo && marks[lb.i]!.x + g.tickHalf + g.clear <= lo ? -1 : s0.b
      const s: State = a === s0.a && b === s0.b ? s0 : { ...s0, a, b }
      const lastA = a >= 0 ? flat[a]! : null
      const lastB = b >= 0 ? flat[b]! : null
      put({ a, b, score: s.score, prev: s, pick: null })
      for (const o of opts[i] ?? []) {
        const score = s.score.map((v, k) => v + o.score[k]!) as Score
        if (o.line === 0) {
          if (lastA && o.box.x0 < lastA.box.x1 + g.gap) continue
          if (lastB && touches(marks[lastB.i]!.x, [o.box.x0, o.box.x1], g, g.clear)) continue
          put({ a: o.id, b, score, prev: s, pick: o })
        } else {
          if (lastB && o.box.x0 < lastB.box.x1 + g.gap) continue
          if (lastA && touches(marks[o.i]!.x, [lastA.box.x0, lastA.box.x1], g, g.clear)) continue
          put({ a, b: o.id, score, prev: s, pick: o })
        }
      }
    }
    states = next
  }
  let best: State | null = null
  for (const s of states.values()) if (!best || better(s.score, best.score)) best = s
  const out: (AxisLabel | null)[] = marks.map(() => null)
  for (let s = best; s; s = s.prev) if (s.pick) out[s.pick.i] = { ...s.pick.box, line: first + s.pick.line }
  return out
}

/**
 * The change rows of the strip's axis (the D1 row, then the D9 row), from line 0 down; the window row is drawn on the
 * line under the last of them (`windowLine`), so no change tick, which ends above its own label, ever reaches the
 * window's labels: both ends of the window and the birth's reading are always drawn. Each row gets one line, or two
 * when its labels need them; its name is centred on its lines, so a second line reads as the row's own. When some of
 * its changes cannot be labelled at all (`hidden`), `+n more` stands under the name, so the row takes two lines at
 * least. Those changes keep a stub under the lanes; every other tick runs down to its own label, from the lanes or,
 * for a change at its twin's instant (`twin`) whose twin has a label, from under that label (`under`; none when the
 * change's label is stacked right under it).
 */
export function layoutAxis(rows: readonly (readonly AxisMark[])[], g: AxisGeometry): AxisRowLayout[] {
  const out: AxisRowLayout[] = []
  const above: AboveBox[] = []
  let first = 0
  rows.forEach((marks, r) => {
    const prev = out[r - 1]
    const twins = marks.map((m) => (m.twin !== undefined ? (prev?.labels[m.twin] ?? null) : null))
    const under = twins.map((t) => t?.line ?? null)
    const below = rows.slice(r + 1).flatMap((ms, k) => ms.map((m): BelowMark => (k === 0 && m.twin !== undefined ? { ...m, twinOf: m.twin } : m)))
    const labels = rowLadder(marks, first, twins, above, below, g)
    const used = labels.filter((l): l is AxisLabel => l !== null)
    const hidden = marks.length - used.length
    const lines = Math.max(1 + Math.max(0, ...used.map((l) => l.line - first)), hidden > 0 ? 2 : 1)
    out.push({ first, lines, hidden, labels, under })
    for (const l of used) above.push({ x0: l.x0, x1: l.x1, line: l.line })
    first += lines
  })
  return out
}

/** The axis line of the window row: the one under the last change row (0 when nothing changes in the window). */
export function windowLine(layout: readonly AxisRowLayout[]): number {
  const last = layout[layout.length - 1]
  return last ? last.first + last.lines : 0
}

// ----- the sentence -----

/** A run of the sentence: plain text, a time in bold (`time`), or a word in IAST (`iast`). */
export type SayRun = { text: string; kind?: 'time' | 'iast' }

/** How the sentence names and times the facts it reads. */
export interface SensitivityNames {
  /** A lagna value: `Karka`. */
  sign: (sign: number) => string
  /** A Moon pada index 0..107: `Āśleṣā 1`. */
  pada: (padaIndex: number) => string
  /** A nakṣatra index 0..26: `Āśleṣā`. */
  nakshatra: (index: number) => string
  /** The display's clock and numerals for the times. */
  clock?: ClockFormat
  /** A UTC offset after a clock change: `UTC−04:00`. */
  offset?: (minutes: number) => string
  /** The birth's UTC offset, minutes east (`ChartResult.time.offsetMinutes`), for the offset after a clock change. */
  birthOffsetMinutes?: number | null
}

interface SayFact {
  /** `the D1 Lagna`; the runs carry IAST words. */
  label: SayRun[]
  f: SensitivityFact
  name: (v: number) => string
}

const plain = (text: string): SayRun => ({ text })
const iast = (text: string): SayRun => ({ text, kind: 'iast' })

/** `a`, `a and b`, `a, b and c` over runs. */
function listRuns(items: SayRun[][], last = ' and '): SayRun[] {
  const out: SayRun[] = []
  items.forEach((it, i) => {
    if (i > 0) out.push(plain(i === items.length - 1 ? last : ', '))
    out.push(...it)
  })
  return out
}

/** A wall reading as sentence runs: the time in bold, then the day when it is not the birth's, then the new offset. */
function timeRuns(s: SensitivityResult, n: SensitivityNames, atMs: number, wallMs: number): SayRun[] {
  const out: SayRun[] = [{ text: wallClockText(wallMs, n.clock), kind: 'time' }]
  const day = dayOffsetText(wallDayOffset(s, wallMs))
  if (day) out.push(plain(day))
  const o = n.offset ? changedOffsetMinutes(s, n.birthOffsetMinutes ?? null, atMs, wallMs) : null
  if (o !== null && n.offset) out.push(plain(` (${n.offset(o)})`))
  return out
}

function changesRuns(s: SensitivityResult, n: SensitivityNames, x: SayFact, uMs: number): SayRun[] {
  const cs = windowChanges(x.f, uMs)
  if (cs === null) return [plain('it changes more than 16 times')]
  const at = (c: { wallMs: number | null; atMs: number }): SayRun[] =>
    c.wallMs !== null ? timeRuns(s, n, c.atMs, c.wallMs) : [plain(fromRecordedTimeText(c.atMs, n.clock?.numerals))]
  const val = (v: number | null): SayRun => iast(v === null ? 'no value' : x.name(v))
  const [a, b] = cs
  if (cs.length === 1 && a) {
    return a.atMs <= 0 ? [plain('it is '), val(a.from), plain(' before '), ...at(a)] : [plain('it becomes '), val(a.to), plain(' at '), ...at(a)]
  }
  if (cs.length === 2 && a && b && a.atMs <= 0 && b.atMs > 0) {
    return [plain('it is '), val(a.from), plain(' before '), ...at(a), plain(' and '), val(b.to), plain(' after '), ...at(b)]
  }
  const first = cs[0]
  const last = cs[cs.length - 1]
  if (!first || !last) return []
  return [plain(`it changes ${toNumerals(String(cs.length), n.clock?.numerals ?? 'latin')} times, between `), ...at(first), plain(' and '), ...at(last)]
}

const capRuns = (runs: SayRun[]): SayRun[] => {
  const [h, ...t] = runs
  return h ? [{ ...h, text: h.text.charAt(0).toUpperCase() + h.text.slice(1) }, ...t] : runs
}

/**
 * The plain-language sentence under the strip (DESIGN §5: "Within ±15 min the D1 Lagna (Karka) and the Moon’s
 * nakṣatra (Āśleṣā 1) hold. The navāṃśa Lagna does not: it is Vṛścika before 04:40:14 and Makara after 04:54:33.").
 * `Lagna` is capitalised as the rest of the app writes it (the Overview inspector, the Live preview's `Lagna` row).
 *
 * Each claim is the engine fact it names: the Moon's nakṣatra is the `moonNakshatra` fact and its pada the `moonPada`
 * fact. When the pada holds, so does the nakṣatra, and the sentence names both at once (`Āśleṣā 1`, as DESIGN does);
 * when only the pada moves, the nakṣatra holds (`Āśleṣā`) and the pada is said to move. With U = 0 (an exact time) it
 * says how long each value lasts instead, with the day when an edge falls on another date.
 *
 * Beyond the polar rule (`lagnaComputed` false, astro-core §1.4.4) the engine reports no lagna fact, and the sentence
 * says so first, in the engine's own words, its `SENSITIVITY_LAGNA_POLAR` note up to the colon (W4, W17: the Sandhi
 * Ladder's polar row says the whole note; the caution under the sentence gives its second half): the lagna is never
 * left out without a word. A window the chart does not record (`uncertaintySource` `settings`: the Settings default)
 * is said as assumed ("Within the assumed ±5 min …"), never as the native's own uncertainty.
 */
export function sensitivitySentence(s: SensitivityResult, n: SensitivityNames): SayRun[] {
  const polar: SayRun[] = s.lagnaComputed ? [] : [plain('Lagna stability windows are not computed this close to the pole.')]
  const said = moonAndLagnaRuns(s, n)
  if (said.length === 0) return polar
  if (polar.length === 0) return said
  // After "The time is recorded as exact." when the sentence opens with it.
  const [head, ...rest] = said
  return head && head.text === EXACT ? [head, ...polar, plain(' '), ...rest] : [...polar, plain(' '), ...said]
}

const EXACT = 'The time is recorded as exact. '

function moonAndLagnaRuns(s: SensitivityResult, n: SensitivityNames): SayRun[] {
  const uMs = s.uncertaintySec * 1000
  const d1 = factOf(s, 'lagna', 'D1')
  const d9 = factOf(s, 'lagna', 'D9')
  const nak = factOf(s, 'moonNakshatra')
  const pada = factOf(s, 'moonPada')
  const moonNak: SayRun[] = [plain('the Moon’s '), iast('nakṣatra')]
  const d1Fact: SayFact | null = d1 ? { label: [plain('the D1 Lagna')], f: d1, name: n.sign } : null
  const d9Fact: SayFact | null = d9 ? { label: [plain('the '), iast('navāṃśa'), plain(' Lagna')], f: d9, name: n.sign } : null
  const nakFact: SayFact | null = nak ? { label: moonNak, f: nak, name: n.nakshatra } : null
  const padaFact = (label: SayRun[]): SayFact | null => (pada ? { label, f: pada, name: n.pada } : null)

  if (uMs === 0) {
    const moon = nakFact ? [nakFact, padaFact([plain('its '), iast('pāda')])] : [padaFact([...moonNak, plain(' '), iast('pāda')])]
    const facts = [d1Fact, ...moon, d9Fact].filter((x): x is SayFact => x !== null)
    if (facts.length === 0) return []
    const spans = facts.map((x, i) => {
      const r: SayRun[] = [...x.label, plain(' ('), iast(x.name(x.f.value)), plain(')')]
      const holds = i === 0 ? ' holds' : ''
      const { prevMs, nextMs, prevWallMs: pw, nextWallMs: nw } = x.f
      if (pw !== null && nw !== null && prevMs !== null && nextMs !== null) r.push(plain(`${holds} from `), ...timeRuns(s, n, prevMs, pw), plain(' to '), ...timeRuns(s, n, nextMs, nw))
      else if (nw !== null && nextMs !== null) r.push(plain(`${holds} until `), ...timeRuns(s, n, nextMs, nw))
      else if (pw !== null && prevMs !== null) r.push(plain(`${holds} from `), ...timeRuns(s, n, prevMs, pw))
      else r.push(plain(`${holds} for hours either side`))
      return r
    })
    return [plain(EXACT), ...capRuns(listRuns(spans)), plain('.')]
  }

  // The Moon: the pada when it holds (and with it the nakṣatra), else the nakṣatra, and the pada when only it moves.
  const holds: SayFact[] = []
  const moves: SayFact[] = []
  const sort = (x: SayFact | null): void => {
    if (x) (x.f.status === 'stable' ? holds : moves).push(x)
  }
  sort(d1Fact)
  if (pada && pada.status === 'stable') sort(padaFact(moonNak))
  else if (nakFact) {
    sort(nakFact)
    if (nakFact.f.status === 'stable') sort(padaFact([plain('the Moon’s '), iast('pāda')]))
  } else sort(padaFact([...moonNak, plain(' '), iast('pāda')]))
  sort(d9Fact)
  if (holds.length + moves.length === 0) return []

  // A window the chart does not record is the Settings default: said as assumed, never as the native's own uncertainty.
  const within = `Within ${s.uncertaintySource === 'settings' ? 'the assumed ' : ''}${uncertaintyText(s.uncertaintySec, n.clock?.numerals)} `
  const out: SayRun[] = []
  if (holds.length > 0) {
    out.push(plain(within), ...listRuns(holds.map((x) => [...x.label, plain(' ('), iast(x.name(x.f.value)), plain(')')])), plain(holds.length > 1 ? ' hold.' : ' holds.'))
    for (const x of moves) out.push(plain(' '), ...capRuns([...x.label]), plain(' does not: '), ...changesRuns(s, n, x, uMs), plain('.'))
    return out
  }
  const only = moves[0]
  if (moves.length === 1 && only) return [plain(within), ...only.label, plain(' does not hold: '), ...changesRuns(s, n, only, uMs), plain('.')]
  const names = moves.map((x) => [...x.label])
  out.push(plain(within), ...(moves.length === 2 ? [plain('neither '), ...listRuns(names, ' nor ')] : [plain('none of '), ...listRuns(names)]), plain(' holds.'))
  for (const x of moves) out.push(plain(' '), ...capRuns([...x.label]), plain(': '), ...changesRuns(s, n, x, uMs), plain('.'))
  return out
}

/**
 * A lagna boundary the caution names: the varga, the distance from the recorded time to its nearest edge inside the
 * window (`spanText`) and the side it lies on, as the chart's banner gives them (`D9 4 min 28 s after`).
 */
export interface CautionEdge {
  varga: VargaKey
  span: string
  side: EdgeSide
}

/**
 * What the caution under the sentence names:
 * - `D1`: the D1 lagna changes inside the window (every varga with it), and when (`edge`, its varga `D1`);
 * - `varga`: the D1 lagna holds but a varga lagna the engine warns of does not; `from` is the coarsest of them (`Read D9
 *   and finer vargas`), `edges` every one the banner lists, in its order (chart order);
 * - `polar`: no lagna was tested (beyond the polar rule).
 */
export type SensitivityCaution = { what: 'D1'; edge: CautionEdge } | { what: 'varga'; from: VargaKey; edges: CautionEdge[] } | { what: 'polar' }

/**
 * The varga lagnas the engine warns of (`VARGA_LAGNA_UNSTABLE`, astro-core §1.4.8: its `data.vargas`, in chart varga
 * order), each with its fact; none when the chart carries no such warning.
 */
export function warnedVargaLagnas(s: SensitivityResult, warnings: readonly Pick<ChartWarning, 'code' | 'data'>[]): SensitivityFact[] {
  const vargas = warnings.find((x) => x.code === 'VARGA_LAGNA_UNSTABLE')?.data?.['vargas']
  const list = typeof vargas === 'string' ? vargas.split(',') : []
  return list.map((v) => s.facts.find((f) => f.fact === 'lagna' && f.varga === v)).filter((f): f is SensitivityFact => f !== undefined && f.status !== 'stable')
}

/**
 * The caution under the sentence, from the same engine record the strip draws, naming each boundary as the chart's
 * banner does (one formatter for both, `spanText`, and the banner's order):
 * - when the D1 lagna changes inside the window, it is the one named (with it every varga moves; the banner's
 *   `BOUNDARY_SIGN` "Lagna sign changes …: 2 min 33 s after the recorded time");
 * - else the varga lagnas the engine's own warning names (`warnedVargaLagnas`: the D9 and the D10 lagna), each at its
 *   nearest edge inside the window (`nearestEdge`), in the warning's order: Chennai 1980-03-15 06:45 ±5 min reads "the
 *   D9 lagna changes 4 min 28 s after the recorded time and the D10 lagna 1 min 10 s after" where the banner reads "D9
 *   4 min 28 s after, D10 1 min 10 s after". The advice starts at the coarsest varga that moves.
 * Beyond the polar rule (`lagnaComputed` false) no lagna was tested, and the caution says why (`polar`). None for an
 * exact time. DESIGN §5 words the caution "the recorded time is only 2.5 min from a D9 boundary"; the sheet keeps its
 * advice and says the distance the banner's way instead: one distance, one format, on every screen.
 */
export function sensitivityCaution(s: SensitivityResult, warnings: readonly Pick<ChartWarning, 'code' | 'data'>[], numerals: Numerals = 'latin'): SensitivityCaution | null {
  if (s.uncertaintySec === 0) return null
  if (!s.lagnaComputed) return { what: 'polar' }
  const uMs = 1000 * s.uncertaintySec
  const edgeOf = (f: SensitivityFact | null): CautionEdge | null => {
    if (!f || f.varga === null || f.status === 'stable') return null
    const e = nearestEdge(f, uMs)
    return e && { varga: f.varga, span: spanText(e.marginMs, numerals), side: e.side }
  }
  const d1 = edgeOf(factOf(s, 'lagna', 'D1'))
  if (d1) return { what: 'D1', edge: d1 }
  const edges = warnedVargaLagnas(s, warnings)
    .map(edgeOf)
    .filter((e): e is CautionEdge => e !== null)
  const coarsest = edges[0]
  return coarsest ? { what: 'varga', from: coarsest.varga, edges } : null
}

const CAUTION = 'with caution until the time is confirmed — '

/**
 * The caution as one sentence (the distances in bold, as `time` runs):
 * - `D1`: "Read the Lagna and every varga with caution until the time is confirmed — the D1 Lagna changes 2 min 33 s
 *   after the recorded time."
 * - `varga`: "Read D9 and finer vargas with caution until the time is confirmed — the D9 Lagna changes 4 min 28 s after
 *   the recorded time and the D10 Lagna 1 min 10 s after."
 * - `polar`: "Read the Lagna and every varga with caution until the time is confirmed — this close to the pole the
 *   Lagna can move backwards or jump."
 */
export function cautionRuns(c: SensitivityCaution): SayRun[] {
  if (c.what === 'polar') return [plain(`Read the Lagna and every varga ${CAUTION}this close to the pole the Lagna can move backwards or jump.`)]
  const edges = c.what === 'D1' ? [c.edge] : c.edges
  const out: SayRun[] = [plain(c.what === 'D1' ? `Read the Lagna and every varga ${CAUTION}` : `Read ${c.from} and finer vargas ${CAUTION}`)]
  edges.forEach((e, i) => {
    out.push(plain(i === 0 ? `the ${e.varga} Lagna changes ` : ` and the ${e.varga} Lagna `), { text: e.span, kind: 'time' }, plain(i === 0 ? ` ${e.side} the recorded time` : ` ${e.side}`))
  })
  out.push(plain('.'))
  return out
}

// ---------------------------------------------------------------------------------------------------
// An unknown birth time (unknown-time UT-5, UT-8)
// ---------------------------------------------------------------------------------------------------

/** A sidereal longitude as its sign (0..11) and its degrees in the sign, for `Cn 16°28′` (formatting only). */
export function zodiacOf(lon: number): { sign: number; deg: number } {
  const r = lon % 360
  // Adding 360 only to a negative remainder keeps a longitude just under 360 in Mīna (not rounded up to 0° Aries).
  const x = r < 0 ? (r + 360 >= 360 ? 0 : r + 360) : r
  const sign = Math.min(11, Math.floor(x / 30))
  return { sign, deg: x - sign * 30 }
}

/**
 * The ends of a graha's longitude over the day of an unknown birth time (`unknownTime.arcs[P]`, unknown-time UT-8:
 * `lo ≤ hi < lo + 360`, `hi` past 360 when the range crosses 0° Aries), each as sign and degrees, for the range the
 * spec has the UI show instead of one degree (`Moon Ge 18°52′ → Cn 4°04′`).
 */
export function arcEnds(arc: { lo: number; hi: number }): [{ sign: number; deg: number }, { sign: number; deg: number }] {
  return [zodiacOf(arc.lo), zodiacOf(arc.hi)]
}

/**
 * How the Live preview states a value the birth time could decide: `known` (a known birth time: the value as computed),
 * `held` (an unknown birth time, and the engine finds the value the same all day: the sign alone, never the working
 * moment's degree), `varies` (the engine lists it in `chart.indeterminate`: the shared varies mark, never a value).
 */
export type PreviewFact = 'known' | 'held' | 'varies'

/**
 * The Live preview's rows that an unknown birth time can open, each decided by the engine's own key (unknown-time UT-7,
 * ruling W8: a fact is marked wherever it varies and never where it cannot; W16: the preview wrote `unknown` in plain
 * grey for the Lagna, the D9 and the Daśā where every other surface writes `Lagna varies` and `Daśā depends on the
 * birth time`):
 * - `lagna`: `lagna` (the chart header's `lagnaFact` reads the same key);
 * - `d9`: `vargas.D9.As.sign`, the D9 Lagna's sign alone (the row states the sign; its degree is never shown on an
 *   unknown time);
 * - `tithi`: `panchanga.tithi`;
 * - `dasha`: `depends` on every unknown time (`dashas.vimshottari` is always listed: no tree is chosen until the user
 *   picks a seed, UT-6), the time bar's `Daśā depends on the birth time`.
 * The Moon's and the Sun's rows show their ranges over the day (`unknownTime.arcs`) and the Moon's nakṣatras the day's
 * list (`unknownTime.moonNakshatras`), so they need no state here.
 */
export interface PreviewOpen {
  lagna: PreviewFact
  d9: PreviewFact
  tithi: PreviewFact
  dasha: 'known' | 'depends'
}

export function previewOpen(chart: Pick<ChartResult, 'input' | 'indeterminate'>): PreviewOpen {
  if (chart.input.timeKnown !== false) return { lagna: 'known', d9: 'known', tithi: 'known', dasha: 'known' }
  const fact = (key: string): PreviewFact => (chart.indeterminate?.includes(key) ? 'varies' : 'held')
  return { lagna: fact('lagna'), d9: fact('vargas.D9.As.sign'), tithi: fact('panchanga.tithi'), dasha: 'depends' }
}

// ----- the Live preview's chart edge -----

/** The side column's whole width for the preview's chart: 399 px of content (440 less its border, its 20 + 14 px
 *  padding and its 6 px gutter) less the drawing's 1 px pad each side. */
export const PREVIEW_SIDE_EDGE = 397

/**
 * The edges the Live preview draws its chart at (BirthForm `PreviewPanel`). DESIGN §5's XS 204 chart, its values beside
 * it, first; a chart not whole there (ChartView `onFit`, chartScene `drawsWhole`: Ma and Sa of the e2e chart's East D1
 * at DPR 1 went into a "+2" chip, QA W2A item 3) is drawn at the next rung where it is, its values under it, up to the
 * side column's whole width, which holds any load (test/ui/intakeView.preview.test.ts). Never a chip.
 */
export const PREVIEW_EDGES: readonly number[] = [204, 228, 260, 288, 323, 360, PREVIEW_SIDE_EDGE]

/** The rung the preview draws at after ChartView's `onFit` answer at rung `i`: the next where it is not whole, at most the last. */
export function nextPreviewRung(i: number, fits: boolean): number {
  return fits ? i : Math.min(i + 1, PREVIEW_EDGES.length - 1)
}

/** The edge the preview settles at for a chart whole at the edges `whole` says (as PreviewPanel steps, rung by rung on ChartView's answers): the first rung where it is whole, else the last. */
export function previewEdge(whole: (edge: number) => boolean): number {
  let i = 0
  while (i < PREVIEW_EDGES.length - 1 && !whole(PREVIEW_EDGES[i]!)) i = nextPreviewRung(i, false)
  return PREVIEW_EDGES[i]!
}
