/**
 * The Sandhi Ladder's data (T1-06; docs/spec/redesign/IN-sandhi.md §3, §5): rows, segments over the window, the key
 * line, the bracket, the checks and every word the ladder says, from `ChartResult.sensitivity`, `unknownTime` and the
 * Viṃśottarī seed sensitivity. Pure: engine output in, lookups and formatting out (D24). Every `*Ms` is integer
 * milliseconds from the recorded birth instant, as the engine gives it (astro-core §1.4.3).
 */
import { SHODASHAVARGA_KEYS, type ChartResult, type DashaSeedCandidate, type DashaSeedSensitivity, type HistoricalOffsetAlternative, type SensitivityFact, type SensitivityResult, type TimeResolution, type VargaKey } from '@shared/types'
import { fail, pass, type CheckResult } from '../kit/checks'
import { offsetText } from '../kit/format'
import { formatUtcOffsetBody, toNumerals, type Numerals } from '@shared/format'
import { clockChangeMs, uncertaintyText, wallClockText, windowEdgeClock, type ClockFormat } from '../../model/intakeView'
import { varaLabel, weekdayEnglish, type LabelMode } from '../../model/names'
import { sunriseWords } from '../../model/panchangaDay'
import { LAGNA_SEED_LINE } from '../../shell/timeline'

/** The window presets, minutes (T1-06 `Window`). */
export const WINDOW_PRESETS_MIN = [5, 15, 30, 60, 120] as const
export type WindowMin = (typeof WINDOW_PRESETS_MIN)[number]

/** The default window: the smallest preset over U (±5 at U = 0, ±120 when U reaches it). */
export function defaultWindowMin(uSec: number): WindowMin {
  return WINDOW_PRESETS_MIN.find((w) => w * 60 > uSec) ?? 120
}

/** The window preset one step wider (+1) or narrower (−1), held at the ends. */
export function stepWindow(w: WindowMin, d: 1 | -1): WindowMin {
  const i = WINDOW_PRESETS_MIN.indexOf(w)
  return WINDOW_PRESETS_MIN[Math.max(0, Math.min(WINDOW_PRESETS_MIN.length - 1, i + d))]!
}

/** A window's words, by the one duration formatter of U (W11): `±5 min` … `±120 min`, in the display's numerals. */
export function windowWords(w: WindowMin, numerals: ClockFormat['numerals'] = 'latin'): string {
  return uncertaintyText(w * 60, numerals)
}

/**
 * A vāra's short name (IN-sandhi §4): its Sanskrit name without `vāra` (`Maṅgala`, `मङ्गल`), English's three letters
 * (`Tue`); whole words, never a cut inside a conjunct.
 */
export function varaShort(v: number, mode: LabelMode): string {
  return mode === 'en' ? weekdayEnglish(v).slice(0, 3) : varaLabel(v, mode).replace(/(?:vāra|वार)$/, '')
}

/** A stored window (the bus's `zoom`) when it is a preset, else null. */
export function windowOf(x: number | undefined): WindowMin | null {
  return (WINDOW_PRESETS_MIN as readonly number[]).includes(x ?? NaN) ? (x as WindowMin) : null
}

export const MS_PER_MIN = 60_000

/** How the ladder names values (lookups the host passes in: names.ts, labels.ts). */
export interface SandhiNames {
  sign: (v: number) => string
  signShort: (v: number) => string
  nakshatra: (v: number) => string
  /** A pada index 0..107: `Punarvasu 3`. */
  pada: (v: number) => string
  /** A pada index's own digit: `3`. */
  padaShort: (v: number) => string
  vara: (v: number) => string
  varaShort: (v: number) => string
  /** `Navāṃśa`. */
  varga: (v: VargaKey) => string
  clock: ClockFormat
  /** A figure's digits in the display's numerals (identity for Latin); never applied to a varga key (`D9`). */
  num: (s: string) => string
}

export type RowGroup = 'lagna' | 'moon' | 'day'

/** One stretch of a row over the window: a value the engine lists, or a stretch it does not list. */
export interface SandhiSegment {
  from: number
  to: number
  /**
   * null on a stretch not listed, and on a listed stretch with no value: the vāra between a Vedic day with no next
   * sunrise and the next sunrise (a change `to` or `from` null, IN-sandhi §3).
   */
  value: number | null
  listed: boolean
  /** The stretch holding t₀ (the recorded value). */
  birth: boolean
  /** The alternate fill (`--seg-b`), counted from the recorded value's stretch. */
  alt: boolean
  /** The listed value runs on before −W (`from`) or past +W (`to`): the window cuts it there, not a change. */
  cutFrom: boolean
  cutTo: boolean
}

export interface SandhiRow {
  id: string
  group: RowGroup
  /** The key column's words: `D9`, `Rāśi`. */
  key: string
  /** The row in words: `D9 Navāṃśa Lagna`, `Moon nakṣatra`. */
  name: string
  fact: SensitivityFact | null
  varga: VargaKey | null
  segments: SandhiSegment[]
  /** Listed flips strictly inside the window (ms). */
  flips: number[]
  /** The right-aligned note in the key column: `holds`, `2 flips`, `>16`. */
  note: string
  /** A row that draws a sentence instead of segments (polar Lagna, no vāra). */
  message: string | null
  /** The full and short words of a value. */
  label: (v: number) => string
  short: (v: number) => string
  /** The full and short words of a listed stretch with no value (the vāra's `no vāra`), else null. */
  none: { label: string; short: string } | null
  /** What the row's flips are, said with its name (the vāra's `sunrise: Hindu geometric`), else null. */
  basis: string | null
  /** Why the row's other stretches are not listed when its changes are capped (`more than 16 changes within ±60 min`). */
  capped: string | null
}

/** The vāra row's words for a Vedic day with no sunrise at the place (T1-06 States, IN-sandhi §3, §7). */
export const NO_VARA = 'no sunrise this day at this place: no vāra'
const NO_VARA_SHORT = 'no vāra'

/**
 * The engine's own note beyond the polar limit (W4: the polar text comes from the engine), the message of its
 * `SENSITIVITY_LAGNA_POLAR` warning, which it raises whenever `lagnaComputed` is false (astro-core §1.4.8).
 */
export function polarNote(warnings: readonly { code: string; message: string }[]): string | null {
  return warnings.find((w) => w.code === 'SENSITIVITY_LAGNA_POLAR')?.message ?? null
}

/**
 * The sunrise the vāra turns at, in words (`sunrise: Hindu geometric`, model/panchangaDay `sunriseWords` of the chart's
 * `core.sunrise.definition`): the vāra row's flips are that sunrise (IN-sandhi §5).
 */
export function varaBasisOf(chart: Pick<ChartResult, 'settings'>): string {
  const w = sunriseWords(chart.settings.core.sunrise.definition)
  return `${w.word}: ${w.definition}`
}

/** The kinds of the Moon and day rows, in the ladder's order. */
const MOON_FACTS = [
  { fact: 'moonSign', key: 'Rāśi', name: 'Moon rāśi' },
  { fact: 'moonNakshatra', key: 'Nakṣatra', name: 'Moon nakṣatra' },
  { fact: 'moonPada', key: 'Pāda', name: 'Moon pāda' },
] as const

/** The Lagna rows T1-06 shows by default (D1, D9, D10); slot 3's varga joins them (IN-sandhi §3); `E` shows the sixteen. */
export const DEFAULT_LAGNAS: readonly VargaKey[] = ['D1', 'D9', 'D10']

/** The Lagna rows shown without `E`: D1, D9, D10 and slot 3's varga when it is another, in chart varga order. */
export function defaultLagnas(s: SensitivityResult): VargaKey[] {
  const slot = nearestFlipVarga(s)?.varga
  return SHODASHA.filter((v) => DEFAULT_LAGNAS.includes(v) || v === slot)
}

/** The ṣoḍaśavarga in chart varga order (the bar's cells). */
export const SHODASHA: readonly VargaKey[] = SHODASHAVARGA_KEYS

/** The stretches of a fact over [−W, W): listed over [−U, U] and over the birth's own value, `not listed` elsewhere. */
export function rowSegments(f: SensitivityFact, uMs: number, wMs: number): SandhiSegment[] {
  const prev = f.prevMs ?? -Infinity
  const next = f.nextMs ?? Infinity
  // a value null is the vāra's no-vāra stretch (a change to or from null): a stretch of its own, never the birth's value
  const known: { from: number; to: number; value: number | null }[] = []
  if (f.changes === null) known.push({ from: prev, to: next, value: f.value })
  else {
    // [−U, +U] in whole milliseconds: a change at +U is listed, so the value at +U is known
    const lo = Math.min(-uMs, prev)
    const hi = Math.max(uMs + 1, next)
    let start = lo
    let value = f.changes[0] ? f.changes[0].from : f.value
    for (const c of f.changes) {
      known.push({ from: start, to: c.atMs, value })
      start = c.atMs
      value = c.to
    }
    known.push({ from: start, to: hi, value })
  }
  const out: SandhiSegment[] = []
  const unlisted = (from: number, to: number): SandhiSegment => ({ from, to, value: null, listed: false, birth: false, alt: false, cutFrom: false, cutTo: false })
  let at = -wMs
  for (const k of known) {
    const a = Math.max(k.from, -wMs)
    const b = Math.min(k.to, wMs)
    if (!(b > a)) continue
    if (a > at) out.push(unlisted(at, a))
    out.push({ from: a, to: b, value: k.value, listed: true, birth: k.from <= 0 && 0 < k.to, alt: false, cutFrom: k.from < -wMs, cutTo: k.to > wMs })
    at = b
  }
  if (at < wMs) out.push(unlisted(at, wMs))
  const bi = out.findIndex((s) => s.birth)
  out.forEach((s, i) => (s.alt = bi >= 0 && Math.abs(i - bi) % 2 === 1))
  return out
}

/** The listed flips of a fact strictly inside the window: its changes, and its own edges. */
export function rowFlips(f: SensitivityFact, wMs: number): number[] {
  const at = new Set<number>()
  for (const c of f.changes ?? []) at.add(c.atMs)
  if (f.prevMs !== null) at.add(f.prevMs)
  if (f.nextMs !== null) at.add(f.nextMs)
  return [...at].filter((x) => x > -wMs && x < wMs).sort((a, b) => a - b)
}

function noteOf(f: SensitivityFact, uMs: number, num: (s: string) => string): string {
  if (f.changes === null) return num('>16')
  const n = f.changes.filter((c) => c.atMs > -uMs && c.atMs <= uMs).length
  if (n === 0) return 'holds'
  return num(`${n} ${n === 1 ? 'flip' : 'flips'}${f.status === 'belowResolution' ? ' · <2U' : ''}`)
}

export interface SandhiInput {
  s: SensitivityResult
  names: SandhiNames
  windowMin: WindowMin
  /** All sixteen Lagnas (`E`). */
  expanded: boolean
  /** The engine's polar note (`polarNote`), the LAGNA row's words beyond the polar limit. */
  polar: string | null
  /** The sunrise the vāra turns at, in words (`sunrise: Hindu geometric`, model/panchangaDay `sunriseWords`). */
  varaBasis: string | null
}

/** The rows the ladder shows, in order: LAGNA, MOON, DAY (IN-sandhi §4, §7). */
export function sandhiRows({ s, names, windowMin, expanded, polar, varaBasis }: SandhiInput): SandhiRow[] {
  const uMs = s.uncertaintySec * 1000
  const wMs = windowMin * MS_PER_MIN
  const rows: SandhiRow[] = []
  const sign = { label: names.sign, short: names.signShort }
  // a row whose changes are capped is known over its birth segment only, and says why (IN-sandhi §7 Caps)
  const capped = (f: SensitivityFact): string | null => (f.changes === null ? names.num(`more than 16 changes within ${uncertaintyText(s.uncertaintySec)}`) : null)
  const row = (id: string, group: RowGroup, key: string, name: string, f: SensitivityFact, words: Pick<SandhiRow, 'label' | 'short'>, rest: Pick<SandhiRow, 'none' | 'basis'> = { none: null, basis: null }): SandhiRow => ({
    id,
    group,
    key,
    name,
    fact: f,
    varga: f.varga,
    segments: rowSegments(f, uMs, wMs),
    flips: rowFlips(f, wMs),
    note: noteOf(f, uMs, names.num),
    message: null,
    capped: capped(f),
    ...words,
    ...rest,
  })
  const blank = { fact: null, varga: null, segments: [], flips: [], note: '', none: null, basis: null, capped: null }
  if (!s.lagnaComputed) rows.push({ id: 'lagna-polar', group: 'lagna', key: 'Lagna', name: 'Lagna', ...blank, message: polar ?? '', ...sign })
  else
    for (const v of expanded ? SHODASHA : defaultLagnas(s)) {
      const f = s.facts.find((x) => x.fact === 'lagna' && x.varga === v)
      if (f) rows.push(row(`lagna-${v}`, 'lagna', v, `${v} ${names.varga(v)} Lagna`, f, sign))
    }
  for (const m of MOON_FACTS) {
    const f = s.facts.find((x) => x.fact === m.fact)
    if (!f) continue
    const words = m.fact === 'moonSign' ? sign : m.fact === 'moonNakshatra' ? { label: names.nakshatra, short: names.nakshatra } : { label: names.pada, short: names.padaShort }
    rows.push(row(m.fact, 'moon', m.key, m.name, f, words))
  }
  const vara = s.facts.find((x) => x.fact === 'vara')
  const varaWords = { label: names.vara, short: names.varaShort }
  if (vara) rows.push(row('vara', 'day', 'Vāra', 'Vāra', vara, varaWords, { none: { label: NO_VARA, short: NO_VARA_SHORT }, basis: varaBasis }))
  else rows.push({ id: 'vara', group: 'day', key: 'Vāra', name: 'Vāra', ...blank, message: NO_VARA, ...varaWords })
  return rows
}

/** The stretch of a row holding an offset (the last stretch holds its own end, +W), or null on a row of no stretches. */
export function segmentAt(row: SandhiRow, ms: number): SandhiSegment | null {
  const last = row.segments[row.segments.length - 1]
  return row.segments.find((g) => g.from <= ms && ms < g.to) ?? (last && ms === last.to ? last : null)
}

/** The value of a row at an offset (null where it is not listed, where it has no value, or the row has no segments). */
export function valueAt(row: SandhiRow, ms: number): number | null {
  const seg = segmentAt(row, ms)
  return seg && seg.listed ? seg.value : null
}

/** Every listed flip of the rows, once, ascending. */
export function allFlips(rows: readonly SandhiRow[]): number[] {
  return [...new Set(rows.flatMap((r) => r.flips))].sort((a, b) => a - b)
}

/** The flip before (−1) or after (+1) an offset, or null. */
export function flipStep(flips: readonly number[], ms: number, d: -1 | 1): number | null {
  if (d > 0) return flips.find((x) => x > ms) ?? null
  for (let i = flips.length - 1; i >= 0; i--) if (flips[i]! < ms) return flips[i]!
  return null
}

/** Shared flips: an offset two or more rows flip at (the junction columns). */
export function sharedFlips(rows: readonly SandhiRow[]): number[] {
  const n = new Map<number, number>()
  for (const r of rows) for (const x of r.flips) n.set(x, (n.get(x) ?? 0) + 1)
  return [...n].filter(([, k]) => k >= 2).map(([x]) => x).sort((a, b) => a - b)
}

/**
 * An offset truncated toward t₀ to whole seconds: `−6:01`, `+2:33` (min:s; `+1:02:03` from an hour). `long` writes it
 * `h:mm:ss` under an hour too (`+0:17:36`), for a span whose other end is an hour or more away (IN-sandhi §5).
 */
export function offsetSec(ms: number, long = false): string {
  const t = Math.trunc(ms / 1000) * 1000
  // under a second before t₀ truncates to 0 but keeps its side
  const text = t === 0 && ms < 0 ? '−0:00' : offsetText(t)
  return long && Math.abs(t) < 3_600_000 ? `${text[0]}0:${text.slice(1).padStart(5, '0')}` : text
}

/** Whether a span's ends are written `h:mm:ss`: either end (an end beyond the horizon aside) an hour or more from t₀. */
export function longSpan(...ends: number[]): boolean {
  return ends.some((x) => Number.isFinite(x) && Math.abs(Math.trunc(x / 1000)) >= 3600)
}

/** The unit key of a span's offsets (IN-sandhi §5). */
export function unitKey(long: boolean): string {
  return long ? 'h:mm:ss' : 'min:s'
}

/** The span every one of `facts` holds as recorded: the latest start and the earliest end, with the facts naming them. */
export function holdSpan<T extends { prevMs: number | null; nextMs: number | null }>(facts: readonly T[]): { lo: number; loBy: T | null; hi: number; hiBy: T | null } {
  let lo = -Infinity
  let hi = Infinity
  let loBy: T | null = null
  let hiBy: T | null = null
  for (const f of facts) {
    if (f.prevMs !== null && f.prevMs > lo) [lo, loBy] = [f.prevMs, f]
    if (f.nextMs !== null && f.nextMs < hi) [hi, hiBy] = [f.nextMs, f]
  }
  return { lo, loBy, hi, hiBy }
}

/** `−0:17` (`−0:00:17` in a long span), or `beyond the horizon` where no fact names an end. */
export function endText(ms: number, long = false): string {
  return Number.isFinite(ms) ? offsetSec(ms, long) : 'beyond the horizon'
}

/** The key line: `All 16 Lagnas hold as recorded from −0:17 to +0:24 (min:s)`; null beyond the polar limit. */
export function keyLine(s: SensitivityResult, num: (s: string) => string = (x) => x): string | null {
  if (!s.lagnaComputed) return null
  const facts = SHODASHA.map((v) => s.facts.find((f) => f.fact === 'lagna' && f.varga === v)).filter((f): f is SensitivityFact => !!f)
  const h = holdSpan(facts)
  const long = longSpan(h.lo, h.hi)
  return num(`All ${facts.length} Lagnas hold as recorded from ${endText(h.lo, long)} to ${endText(h.hi, long)} (${unitKey(long)})`)
}

/** The bracket of the shown rows: its ends (ms) and the rows that set them. */
export interface Bracket {
  lo: number
  hi: number
  loKey: string
  hiKey: string
  /** `Shown rows` or, beyond the polar limit, `Moon rows`. */
  scope: string
  /** Its ends are written `h:mm:ss` (`longSpan`). */
  long: boolean
}

export function bracketOf(rows: readonly SandhiRow[], lagnaComputed: boolean): Bracket | null {
  // beyond the polar limit the bracket is the Moon rows' (T1-06 States): its ends never come from the vāra
  const withFacts = rows.filter((r): r is SandhiRow & { fact: SensitivityFact } => r.fact !== null && (lagnaComputed || r.group === 'moon'))
  if (!withFacts.length) return null
  const h = holdSpan(withFacts.map((r) => ({ prevMs: r.fact.prevMs, nextMs: r.fact.nextMs, key: r.key })))
  return { lo: h.lo, hi: h.hi, loKey: h.loBy?.key ?? '', hiKey: h.hiBy?.key ?? '', scope: lagnaComputed ? 'Shown rows' : 'Moon rows', long: longSpan(h.lo, h.hi) }
}

/** The bracket's two ends in words, in the display's numerals: `D10 −6:01` and `+2:33 D9`. */
export function bracketEnds(b: Bracket, num: (s: string) => string = (x) => x): { lo: string; hi: string } {
  return { lo: `${b.loKey} ${num(endText(b.lo, b.long))}`, hi: `${num(endText(b.hi, b.long))} ${b.hiKey}` }
}

/** The bracket's tail: its unit key, then what the span is: `min:s · a range, not a likelihood`. */
export function bracketTail(b: Bracket): string {
  return `${unitKey(b.long)} · a range, not a likelihood`
}

/** The bracket in words: `Shown rows hold as recorded from D10 −6:01 to +2:33 D9 · min:s · a range, not a likelihood`. */
export function bracketText(b: Bracket, num: (s: string) => string = (x) => x): string {
  const e = bracketEnds(b, num)
  return `${b.scope} hold as recorded from ${e.lo} to ${e.hi} · ${bracketTail(b)}`
}

/**
 * Slot 3's varga (IN-sandhi §2): among the sixteen, D1 and D9 excluded, the one whose nearest listed edge is closest to
 * t₀, ties in chart varga order; null beyond the polar limit.
 */
export function nearestFlipVarga(s: SensitivityResult): { varga: VargaKey; atMs: number } | null {
  if (!s.lagnaComputed) return null
  let best: { varga: VargaKey; atMs: number } | null = null
  for (const v of SHODASHA) {
    if (v === 'D1' || v === 'D9') continue
    const f = s.facts.find((x) => x.fact === 'lagna' && x.varga === v)
    if (!f) continue
    for (const at of [f.prevMs, f.nextMs]) if (at !== null && (best === null || Math.abs(at) < Math.abs(best.atMs))) best = { varga: v, atMs: at }
  }
  return best
}

// ---------------------------------------------------------------------------------------------- the clock

/**
 * Whether the birthplace clock reads as at the birth at an offset (`windowEdgeClock` read at that distance): only then
 * is `birthWallMs + ms` the clock's reading there (IN-sandhi §3).
 */
export function clockSame(s: SensitivityResult, ms: number): boolean {
  if (ms === 0) return s.birthWallMs !== null
  return windowEdgeClock({ ...s, uncertaintySec: Math.abs(ms) / 1000 }, ms < 0 ? -1 : 1) === 'same'
}

/** The clock reading at an offset where `clockSame`, else null. */
export function clockAt(s: SensitivityResult, ms: number, fmt: ClockFormat, seconds = true): string | null {
  return s.birthWallMs !== null && clockSame(s, ms) ? wallClockText(s.birthWallMs + ms, { ...fmt, seconds }) : null
}

/** An engine edge's own clock reading (a change's `wallMs`, a fact's `prevWallMs` / `nextWallMs`), else its offset. */
export function edgeClock(wallMs: number | null, ms: number, fmt: ClockFormat): string {
  return wallMs !== null ? wallClockText(wallMs, fmt) : toNumerals(offsetSec(ms), fmt.numerals ?? 'latin')
}

// ---------------------------------------------------------------------------------------------- other clocks

/**
 * The other clocks' words (IN-sandhi §4): the intake dialog's names (views/BirthForm `HIST_LABEL`) as titles, with
 * short words for the three long ones as tags.
 */
const CLOCK_WORDS: Readonly<Record<HistoricalOffsetAlternative['label'], { short: string; long: string }>> = {
  Calcutta: { short: 'Calcutta time', long: 'Calcutta time' },
  Bombay: { short: 'Bombay time', long: 'Bombay time' },
  Madras: { short: 'Madras time', long: 'Madras time' },
  IST: { short: 'IST', long: 'Indian Standard Time' },
  WarTime: { short: 'War time', long: 'War time (IST + 1 h)' },
  LMT: { short: 'LMT', long: 'Local Mean Time of birthplace' },
}

/** Another clock the birth may have been read from, and where the recorded reading falls on it. */
export interface OtherClock {
  short: string
  long: string
  /** UTC offset, minutes east (the engine's). */
  offsetMinutes: number
  /** The recorded clock reading read on this clock: ms from t₀, whole. */
  ms: number
}

/**
 * The other clocks of a chart (T1-06 `time.historicalAlternatives`, IN-sandhi §4), nearest t₀ first: the same clock
 * reading on clock `a` is `offsetMinutes − a.offsetMinutes` minutes from t₀ (arithmetic on the engine's two offsets).
 * The clock the chart already reads (0) is left out.
 */
export function otherClocks(time: Pick<TimeResolution, 'offsetMinutes' | 'historicalAlternatives'>): OtherClock[] {
  const own = time.offsetMinutes
  if (own === null) return []
  return time.historicalAlternatives
    .map((a) => ({ ...CLOCK_WORDS[a.label], offsetMinutes: a.offsetMinutes, ms: Math.round((own - a.offsetMinutes) * MS_PER_MIN) }))
    .filter((c) => c.ms !== 0)
    .sort((a, b) => Math.abs(a.ms) - Math.abs(b.ms) || a.ms - b.ms)
}

/** A clock's tag: `Bombay time +39:00`. */
export function otherClockTag(c: OtherClock, num: (s: string) => string = (x) => x): string {
  return `${c.short} ${num(offsetSec(c.ms))}`
}

/** A clock's `<title>`: `Bombay time, UTC+04:51: the recorded clock reading on this clock falls at +39:00`. */
export function otherClockTitle(c: OtherClock, num: (s: string) => string = (x) => x): string {
  return `${c.long}, ${num(`UTC${formatUtcOffsetBody(c.offsetMinutes)}`)}: the recorded clock reading on this clock falls at ${num(offsetSec(c.ms))}`
}

/** The spoken line of the other clocks, every one named: `Other clocks, the recorded reading on each: Madras time +8:50; …`. */
export function otherClocksSpoken(clocks: readonly OtherClock[], num: (s: string) => string = (x) => x): string | null {
  if (!clocks.length) return null
  return `Other clocks, the recorded clock reading on each: ${clocks.map((c) => `${c.long} ${num(offsetSec(c.ms))}`).join('; ')}`
}

// ---------------------------------------------------------------------------------------------- words

/** `plus 4 minutes 12 seconds`, `minus 30 seconds`, `at the recorded time`. */
export function offsetWords(ms: number): string {
  const t = Math.trunc(ms / 1000)
  if (t === 0) return ms === 0 ? 'at the recorded time' : `${ms < 0 ? 'minus' : 'plus'} under 1 second`
  const a = Math.abs(t)
  const h = Math.floor(a / 3600)
  const m = Math.floor((a % 3600) / 60)
  const sec = a % 60
  const parts = [h && `${h} ${h === 1 ? 'hour' : 'hours'}`, m && `${m} ${m === 1 ? 'minute' : 'minutes'}`, sec && `${sec} ${sec === 1 ? 'second' : 'seconds'}`].filter(Boolean)
  return `${t < 0 ? 'minus' : 'plus'} ${parts.join(' ')}`
}

/** A listed stretch's words: its value's (`Karka`, short `Kar`), or the row's words for a stretch with no value. */
export function stretchWords(r: SandhiRow, v: number | null, short = false): string {
  if (v !== null) return short ? r.short(v) : r.label(v)
  return (short ? r.none?.short : r.none?.label) ?? ''
}

/** A row's words at the probe (only the rows whose value there differs from the recorded one). */
export function probeText(s: SensitivityResult, rows: readonly SandhiRow[], ms: number, fmt: ClockFormat, num: (s: string) => string = (x) => x): string {
  const clock = clockAt(s, ms, fmt)
  const changed: string[] = []
  let same = 0
  let unlisted = 0
  for (const r of rows) {
    if (!r.fact) continue
    const g = segmentAt(r, ms)
    if (!g || !g.listed) unlisted++
    // a stretch with no value says so in its own words (`no vāra`), never the row's name with a value
    else if (g.value === null) changed.push(stretchWords(r, null, true))
    else if (g.value !== r.fact.value) changed.push(`${r.varga ? `${r.varga} Lagna` : r.name} ${r.label(g.value)}`)
    else same++
  }
  const parts = [changed.join(', '), same ? num(`${same} ${changed.length ? 'others' : 'rows'} as recorded`) : '', unlisted ? num(`${unlisted} not listed`) : ''].filter(Boolean)
  return `${num(offsetWords(ms))}${clock ? `, ${clock}` : ''}: ${parts.join('; ')}`
}

/** The engine's own clock reading of an edge of a fact (a change's `wallMs`, `prevWallMs`, `nextWallMs`), else null. */
function wallOf(f: SensitivityFact, ms: number): number | null {
  const c = f.changes?.find((x) => x.atMs === ms)
  if (c) return c.wallMs
  if (ms === f.prevMs) return f.prevWallMs
  if (ms === f.nextMs) return f.nextWallMs
  return null
}

/** Whether an offset is an edge the engine gives for a fact: a listed change or an edge of the birth's own value. */
function engineEdge(f: SensitivityFact, ms: number): boolean {
  return ms === f.prevMs || ms === f.nextMs || (f.changes ?? []).some((c) => c.atMs === ms)
}

/**
 * A row's spoken line (IN-sandhi §5): its stretches in order, a listed one `from <clock>` where it begins at a flip,
 * `until <clock>` where it ends at one (both: `from 04:40:14 until 04:54:33`), `through the window` only when neither
 * end lies inside the window, and `, as recorded` on the recorded value; a stretch not listed says where listing stops,
 * by the engine edge's own clock reading or, at ±U, its offset. `D9 Navāṃśa Lagna, ±30 min: not listed before −15:00;
 * Vṛścika, until 04:40:14; Dhanus, from 04:40:14 until 04:54:33, as recorded; Makara, from 04:54:33; not listed after
 * +15:00`.
 */
export function rowSpoken(r: SandhiRow, s: SensitivityResult, windowMin: WindowMin, fmt: ClockFormat): string {
  const num = (x: string): string => toNumerals(x, fmt.numerals ?? 'latin')
  const head = `${r.name}, ${windowWords(windowMin, fmt.numerals)}${r.basis ? ` (${r.basis})` : ''}${r.capped ? ` (${r.capped})` : ''}`
  if (r.message) return `${head}: ${r.message}`
  const f = r.fact
  if (!f) return head
  const wMs = windowMin * MS_PER_MIN
  // a flip is named by its own clock reading; a listing edge (±U) by its offset
  const at = (ms: number): string => (r.flips.includes(ms) ? edgeClock(wallOf(f, ms), ms, fmt) : num(offsetSec(ms)))
  const parts = r.segments.map((g) => {
    if (!g.listed) return g.from <= -wMs ? `not listed before ${at(g.to)}` : `not listed after ${at(g.from)}`
    const from = r.flips.includes(g.from) ? at(g.from) : null
    const until = r.flips.includes(g.to) ? at(g.to) : null
    const span = from !== null && until !== null ? `from ${from} until ${until}` : from !== null ? `from ${from}` : until !== null ? `until ${until}` : 'through the window'
    return [stretchWords(r, g.value), span, g.birth ? 'as recorded' : null].filter(Boolean).join(', ')
  })
  return `${head}: ${parts.join('; ')}`
}

/**
 * A stretch's `<title>` (IN-sandhi §3): its value and its ends as offsets from t₀, `D1 Rāśi Lagna Karka from −1:24:27
 * until +0:44:57 · as recorded` (both ends `h:mm:ss` where either is an hour or more away, §5). An end the window cuts
 * reads `before −W` / `after +W`; an end where listing stops (±U) reads `−15:00 or earlier` / `after +15:00` (the value
 * is known there and may run on); a stretch with no value is named by the row's words (`Vāra: no sunrise this day at
 * this place: no vāra, from +10:51 …`); the vāra's titles name the sunrise it turns at. A stretch not listed says why:
 * `unlisted`, or the row's cap.
 */
export function segmentTitle(r: SandhiRow, g: SandhiSegment, windowMin: WindowMin, num: (s: string) => string, unlisted: string): string {
  if (!g.listed) return r.capped ?? unlisted
  const wMs = windowMin * MS_PER_MIN
  const f = r.fact
  const a = g.cutFrom ? -wMs : g.from
  const b = g.cutTo ? wMs : g.to
  const long = longSpan(a, b)
  const from = g.cutFrom ? `before ${offsetSec(a, long)}` : f && engineEdge(f, a) ? offsetSec(a, long) : `${offsetSec(a, long)} or earlier`
  const until = g.cutTo ? `after ${offsetSec(b, long)}` : f && engineEdge(f, b) ? offsetSec(b, long) : `after ${offsetSec(b, long)}`
  const what = g.value === null ? `${r.name}: ${stretchWords(r, null)},` : `${r.name} ${stretchWords(r, g.value)}`
  return `${what} from ${num(from)} until ${num(until)}${g.birth ? ' · as recorded' : ''}${r.basis ? ` · ${r.basis}` : ''}`
}

/** U after `within` (W9): `±15 min`, or `the assumed ±5 min` where U is the Settings default the chart does not record. */
export function uWithin(s: SensitivityResult, numerals: ClockFormat['numerals'] = 'latin'): string {
  const u = uncertaintyText(s.uncertaintySec, numerals)
  return s.uncertaintySource === 'settings' ? `the assumed ${u}` : u
}

/** U as a tag (the bar's key column, the rule line): `U ±15 min`, `U assumed ±5 min` (W9). */
export function uTag(s: SensitivityResult, numerals: ClockFormat['numerals'] = 'latin'): string {
  return `U ${s.uncertaintySource === 'settings' ? 'assumed ' : ''}${uncertaintyText(s.uncertaintySec, numerals)}`
}

/** The rule line's U tag, which also says where U comes from: `U recorded ±15 min`, `U assumed ±5 min, from Settings` (W9, R22). */
export function uRuleTag(s: SensitivityResult, numerals: ClockFormat['numerals'] = 'latin'): string {
  const u = uncertaintyText(s.uncertaintySec, numerals)
  return s.uncertaintySource === 'settings' ? `U assumed ${u}, from Settings` : `U recorded ${u}`
}

/** The note's rungs (never an ellipsis): IN-sandhi §5. */
export function captionRungs(s: SensitivityResult, birthClock: string | null, zone: string | null, numerals: ClockFormat['numerals'] = 'latin'): string[] {
  if (s.uncertaintySec === 0) return ['where each fact would change']
  const u = uWithin(s, numerals)
  const at = birthClock ? ` of ${birthClock}${zone ? ` ${zone}` : ''}` : ''
  return [`which facts may differ within ${u}${at}`, `facts that may differ within ${u}`, 'facts that may differ']
}

/**
 * The Daśā chip from the Viṃśottarī seed sensitivity (days per +1 minute of birth time, measured at the first
 * mahādaśā's end, dashas §1.8): its rungs, the system named (`Viṃśottarī −3.8 d per +1 min · −57 d at +15 min`, then
 * the first part), and its title, which says what moves (W10). The `at +U` part is the rate times U, so it is said only
 * where the rate holds over ±U: a Moon seed whose nakṣatra changes within ±U says where the seed changes instead, and
 * a Lagna seed names its seed and has no such part (IN-sandhi §5). Null when the engine gives none.
 */
export function dashaChip(seed: DashaSeedSensitivity | null | undefined, s: SensitivityResult, fmt: ClockFormat): { rungs: string[]; title: string } | null {
  if (!seed || !Number.isFinite(seed.daysPerMinute)) return null
  const num = (x: string): string => toNumerals(x, fmt.numerals ?? 'latin')
  const rate = Math.trunc(seed.daysPerMinute * 10) / 10
  const signed = (x: number, d: string): string => `${x < 0 ? '−' : x > 0 ? '+' : ''}${d}`
  const rateText = `${signed(rate, Math.abs(rate).toFixed(1))} d per +1 min`
  const what = `the first mahādaśā's end ${rate === 0 ? 'does not move' : `moves ${Math.abs(rate).toFixed(1)} d ${rate < 0 ? 'earlier' : 'later'}`} per minute later birth time`
  if (seed.seed === 'lagna') return { rungs: [num(`${LAGNA_SEED_LINE} · ${rateText}`), LAGNA_SEED_LINE], title: num(`${LAGNA_SEED_LINE}: ${what}`) }
  const per = num(`Viṃśottarī ${rateText}`)
  const head = num(`Viṃśottarī: ${what}`)
  if (s.uncertaintySec <= 0) return { rungs: [per], title: head }
  // the engine lists the nakṣatra's changes inside (−U, U]: there the first lord changes and its dates jump by years
  const change = s.facts.find((f) => f.fact === 'moonNakshatra')?.changes?.[0]
  if (change) {
    const clock = edgeClock(change.wallMs, change.atMs, fmt)
    return { rungs: [`${per} · the seed changes at ${clock}`, per], title: `${head}; the seed changes at ${clock}, where the Moon's nakṣatra changes: the first mahādaśā's lord changes there and its dates jump by years` }
  }
  const u = uncertaintyText(s.uncertaintySec, fmt.numerals).slice(1)
  const at = Math.trunc((seed.daysPerMinute * s.uncertaintySec) / 60)
  return { rungs: [`${per} · ${num(`${signed(at, String(Math.abs(at)))} d`)} at +${u}`, per], title: `${head}; ${at === 0 ? `not a whole day at +${u}` : `${num(String(Math.abs(at)))} d ${at < 0 ? 'earlier' : 'later'} at +${u}`}` }
}

// ---------------------------------------------------------------------------------------------- checks (T-FAIL)

/**
 * The ladder's checks on the engine's output (IN-sandhi §5, §7): changes ascending inside (−U, U] and chained
 * (`to` of one is `from` of the next); the birth's own edges listed where they fall inside ±U; and the stretches of
 * every row tiling [−W, W) with no gap or overlap. A failure withholds the drawing.
 */
export function tilingCheck(s: SensitivityResult, rows: readonly SandhiRow[], windowMin: WindowMin): CheckResult {
  const uMs = s.uncertaintySec * 1000
  const wMs = windowMin * MS_PER_MIN
  const label = `segments tile ${windowWords(windowMin)}`
  for (const f of s.facts) {
    const name = f.varga ? `${f.varga} Lagna` : f.fact
    const cs = f.changes ?? []
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i]!
      if (!(c.atMs > -uMs && c.atMs <= uMs)) return fail('Tiling', label, `${name} lists a change at ${c.atMs} ms, outside (−${uMs}, ${uMs}] ms`)
      const n = cs[i + 1]
      if (n && !(n.atMs > c.atMs)) return fail('Tiling', label, `${name} lists overlapping changes: ${n.atMs} ms after ${c.atMs} ms`)
      if (n && n.from !== c.to) return fail('Tiling', label, `${name} changes to ${String(c.to)} at ${c.atMs} ms but from ${String(n.from)} at ${n.atMs} ms`)
    }
    if (f.changes !== null && f.prevMs !== null && f.prevMs > -uMs && !cs.some((c) => c.atMs === f.prevMs && c.to === f.value))
      return fail('Tiling', label, `${name} begins its value at ${f.prevMs} ms with no change listed there: a gap in the tiling`)
    if (f.changes !== null && f.nextMs !== null && f.nextMs <= uMs && !cs.some((c) => c.atMs === f.nextMs && c.from === f.value))
      return fail('Tiling', label, `${name} ends its value at ${f.nextMs} ms with no change listed there: a gap in the tiling`)
  }
  for (const r of rows) {
    if (r.message) continue
    let at = -wMs
    for (const g of r.segments) {
      if (g.from !== at || !(g.to > g.from)) return fail('Tiling', label, `${r.name}: a stretch from ${g.from} ms where ${at} ms was due`)
      at = g.to
    }
    if (at !== wMs) return fail('Tiling', label, `${r.name}: its stretches end at ${at} ms, not ${wMs} ms`)
  }
  return pass('Tiling', label)
}

/** Every listed change on the birthplace clock: its reading differs from `birthWallMs + atMs` by whole minutes only. */
export function clockCheck(s: SensitivityResult): CheckResult {
  const label = 'flips on the birthplace clock'
  if (s.birthWallMs === null) return pass('Clock', label)
  for (const f of s.facts)
    for (const c of f.changes ?? []) {
      const d = clockChangeMs(s, c.atMs, c.wallMs)
      if (d === null || d % MS_PER_MIN !== 0) return fail('Clock', label, `a change at ${c.atMs} ms reads ${String(c.wallMs)} on the birthplace clock, ${String(d)} ms off the birth's reading`)
    }
  return pass('Clock', label)
}

/** U is the chart's own (its `timeAccuracyMin`) or the Settings default, as the engine says. */
export function uncertaintyCheck(s: SensitivityResult, chart: Pick<ChartResult, 'input' | 'settings'>): CheckResult {
  const label = s.uncertaintySource === 'chart' ? "U is the chart's" : 'U is the default'
  const want = s.uncertaintySource === 'chart' ? (chart.input.timeAccuracyMin ?? NaN) * 60 : chart.settings.core.birthTimeUncertaintySec
  return s.uncertaintySec === want ? pass('U', label) : fail('U', label, `U is ${s.uncertaintySec} s where the ${s.uncertaintySource === 'chart' ? 'chart records' : 'settings give'} ${String(want)} s`)
}

/** Slot 3 sits at a listed edge of its varga's Lagna. */
export function slotCheck(s: SensitivityResult, slot: { varga: VargaKey; atMs: number } | null): CheckResult {
  const label = 'slot 3 at a listed flip'
  if (slot === null) return pass('Slot', 'slot 3 the Candra lagna')
  const f = s.facts.find((x) => x.fact === 'lagna' && x.varga === slot.varga)
  return f && (f.prevMs === slot.atMs || f.nextMs === slot.atMs) ? pass('Slot', label) : fail('Slot', label, `slot 3 (${slot.varga}) names ${slot.atMs} ms, which is not an edge of its Lagna`)
}

// ---------------------------------------------------------------------------------------------- the unknown-time day ladder

/** One stretch of a day row, [start, end) in JD UT. */
export interface DaySegment {
  start: number
  end: number
  /** Its value in words, as said (`Ketu`). */
  value: string
  /** The drawn words, full and narrower (`Ketu · picked`, `Ketu`). */
  label: string
  short: string
  title: string
  alt: boolean
  /** The seed the Daśā view draws (W10): `picked: the Daśā view draws its periods for a birth at 06:00`, else null. */
  picked: string | null
}

export interface DayRow {
  id: string
  group: 'lagna' | 'moon' | 'dasha'
  key: string
  name: string
  segments: DaySegment[]
  message: string | null
}

export interface DayNames {
  sign: (v: number) => string
  nakshatra: (v: number) => string
  seedLord: (system: 'vimshottari' | 'yogini' | 'ashtottari', lord: string) => string
  /** A figure in the numerals in force (`toNumerals`). */
  num: (s: string) => string
  /**
   * The birth instant the Daśā view draws a candidate's periods for, in the day's clock (`06:00`), when that candidate
   * is the seed picked there (model/dashaCandidates `useDashaSeed`); else null.
   */
  pickedAt: (c: DashaSeedCandidate) => string | null
}

const SYSTEM_NAME = { vimshottari: 'Viṃśottarī', yogini: 'Yoginī', ashtottari: 'Aṣṭottarī' } as const

/** The day ladder's rows (IN-sandhi §7): LAGNA undetermined, MOON rāśi and nakṣatra, DAŚĀ seeds, the picked seeds named. */
export function dayRows(u: NonNullable<ChartResult['unknownTime']>, names: DayNames): DayRow[] {
  const alt = <T,>(xs: readonly T[]): (T & { alt: boolean })[] => xs.map((x, i) => ({ ...x, alt: i % 2 === 1 }))
  const plain = (start: number, end: number, value: string, title: string): Omit<DaySegment, 'alt'> => ({ start, end, value, label: value, short: value, title, picked: null })
  const rows: DayRow[] = [{ id: 'lagna', group: 'lagna', key: 'Lagna', name: 'Lagna', segments: [], message: 'undetermined: the birth time is unknown' }]
  rows.push({ id: 'moonSign', group: 'moon', key: 'Rāśi', name: 'Moon rāśi', segments: alt(u.moonSigns.map((a) => plain(a.start, a.end, names.sign(a.value), `Moon in ${names.sign(a.value)}`))), message: null })
  rows.push({ id: 'moonNakshatra', group: 'moon', key: 'Nakṣatra', name: 'Moon nakṣatra', segments: alt(u.moonNakshatras.map((a) => plain(a.start, a.end, names.nakshatra(a.value), `Moon in ${names.nakshatra(a.value)}`))), message: null })
  for (const sys of ['vimshottari', 'yogini', 'ashtottari'] as const) {
    const cs = u.dashaCandidates.filter((c) => c.system === sys)
    const off = u.unavailable.find((x) => x.system === sys)
    const seg = (c: DashaSeedCandidate): Omit<DaySegment, 'alt'> => {
      const lord = names.seedLord(sys, String(c.seedLord))
      const title = `${SYSTEM_NAME[sys]} seed ${lord}, ${names.num(String(c.years))} years`
      const at = names.pickedAt(c)
      if (at === null) return plain(c.utWindow.start, c.utWindow.end, lord, title)
      const picked = `picked: the Daśā view draws its periods for a birth at ${at}`
      return { start: c.utWindow.start, end: c.utWindow.end, value: lord, label: `${lord} · picked`, short: lord, title: `${title} · ${picked}`, picked }
    }
    rows.push({
      id: `dasha-${sys}`,
      group: 'dasha',
      key: SYSTEM_NAME[sys],
      name: `${SYSTEM_NAME[sys]} seed`,
      segments: alt(cs.map(seg)),
      message: off || !cs.length ? 'not computed: its seed is the Lagna, undetermined' : null,
    })
  }
  rows.push({ id: 'dasha-chara', group: 'dasha', key: 'Cara', name: 'Cara seed', segments: [], message: 'not computed: its seed is the Lagna, undetermined' })
  return rows
}

/**
 * A day row's spoken line, each change to the second as the junction tags write it: `Moon nakṣatra, over the day:
 * Punarvasu until 06:51:20; Puṣya from 06:51:20`; a picked seed says so (`Ketu (picked: the Daśā view draws its periods
 * for a birth at 06:00) until 06:51:20`).
 */
export function dayRowSpoken(r: DayRow, clockOf: (jd: number) => string): string {
  if (r.message) return `${r.name}, over the day: ${r.message}`
  const parts = r.segments.map((g, i) => {
    const v = g.picked ? `${g.value} (${g.picked})` : g.value
    return i === r.segments.length - 1 ? (i === 0 ? `${v} all day` : `${v} from ${clockOf(g.start)}`) : `${v} until ${clockOf(g.end)}`
  })
  return `${r.name}, over the day: ${parts.join('; ')}`
}

/**
 * The civil day's clock (IN-sandhi §7): on a day of 24 h to the whole second, the birthplace clock from the window's
 * start (its midnight) in the app's clock format (`03:00`, `3:00 AM`; the day's end `24:00`, or `12:00 AM`); on a day
 * the clocks change (23 h, 25 h), the hours elapsed (`+3 h`, `+3 h 25 min`). A time is truncated to the minute, or to
 * the second where `seconds` (a junction's tag, a change in the spoken list). `instant` writes a birth instant the app
 * set on a whole second (a picked seed's, model/dashaCandidates `DashaCandidateRow.at`): to the nearest second, since
 * its JD carries a millisecond's error (the working moment at noon reads 11:59:59.999), and to the minute when it falls
 * on one (`12:00`).
 */
export function dayClock(
  win: { start: number; end: number },
  fmt: { clock: '24h' | '12h'; numerals: Numerals },
): { tick: (i: number) => string; at: (jd: number, seconds: boolean) => string; instant: (jd: number) => string } {
  const plain = Math.round((win.end - win.start) * 86_400) === 86_400
  const elapsed = (jd: number): number => Math.max(0, Math.round((jd - win.start) * 86_400_000))
  const hm = (ms: number, seconds: boolean): string => {
    const h = Math.floor(ms / 3_600_000)
    const m = Math.floor((ms % 3_600_000) / 60_000)
    const sec = Math.floor((ms % 60_000) / 1000)
    return toNumerals(`+${h} h${m || sec ? ` ${m} min` : ''}${seconds && sec ? ` ${sec} s` : ''}`, fmt.numerals)
  }
  const at = (jd: number, seconds: boolean): string => {
    const ms = elapsed(jd)
    const whole = seconds ? Math.floor(ms / 1000) * 1000 : Math.floor(ms / 60_000) * 60_000
    return plain ? wallClockText(whole, { ...fmt, seconds }) : hm(whole, seconds)
  }
  return {
    tick: (i) => {
      if (!plain) return toNumerals(`+${i * 3} h`, fmt.numerals)
      if (i === 8 && fmt.clock === '24h') return toNumerals('24:00', fmt.numerals)
      return wallClockText(i * 3 * 3_600_000, { ...fmt, seconds: false })
    },
    at,
    instant: (jd) => {
      const whole = Math.round(elapsed(jd) / 1000) * 1000
      const seconds = whole % 60_000 !== 0
      return plain ? wallClockText(whole, { ...fmt, seconds }) : hm(whole, seconds)
    },
  }
}
