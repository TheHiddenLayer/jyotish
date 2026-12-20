/**
 * The Sandhi Ladder's data (T1-06; docs/spec/redesign/IN-sandhi.md §3, §5): rows, segments over the window, the key
 * line, the bracket, the checks and every word the ladder says, from `ChartResult.sensitivity`, `unknownTime` and the
 * Viṃśottarī seed sensitivity. Pure: engine output in, lookups and formatting out (D24). Every `*Ms` is integer
 * milliseconds from the recorded birth instant, as the engine gives it (astro-core §1.4.3).
 */
import {
  SHODASHAVARGA_KEYS,
  type ChartResult,
  type DashaSeedCandidate,
  type DashaSeedSensitivity,
  type HistoricalOffsetAlternative,
  type SensitivityChange,
  type SensitivityFact,
  type SensitivityResult,
  type SensitivityWindow,
  type TimeResolution,
  type VargaKey,
} from '@shared/types'
import { fail, pass, type CheckResult } from '../kit/checks'
import { offsetText } from '../kit/format'
import { leftOutRungs } from '../kit/leftOut'
import { pendingText } from '../kit/pending'
import type { RuleTag } from '../kit/rule'
import { formatUtcOffsetBody, toNumerals, type Numerals } from '@shared/format'
import { changedOffsetMinutes, uncertaintyText, wallClockText, type ClockFormat } from '../../model/intakeView'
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

/** The axis's tick step per window, minutes (seven to eleven ticks). */
export const TICK_STEP_MIN: Readonly<Record<WindowMin, number>> = { 5: 1, 15: 5, 30: 10, 60: 20, 120: 30 }

/** The window's tick offsets, ms from t₀: every tick step from −W to +W, both ends included (BT5 reads them, §3). */
export function tickOffsets(windowMin: WindowMin): number[] {
  const wMs = windowMin * MS_PER_MIN
  const step = TICK_STEP_MIN[windowMin] * MS_PER_MIN
  const out: number[] = []
  for (let ms = -wMs; ms <= wMs; ms += step) out.push(ms)
  return out
}

/** A layer's request (R-R, IN-sandhi §3): not asked, in flight, failed, or its value. */
export type Layer<T> = { s: 'off' } | { s: 'pending' } | { s: 'failed' } | { s: 'done'; v: T }

/** BT1's cap (IR-BT §2.2 `MAX_BT1_CHANGES`): more changes than this within ±W and its list is null. */
export const MAX_WINDOW_CHANGES = 64

/** The chart's cap (astro-core §1.4): more changes than this within ±U and a fact's list is null. */
export const MAX_CHART_CHANGES = 16

/**
 * A capped list's words, one wording for the row and the bar cell alike (IN-sandhi R5, W17): `more than 16 changes`,
 * `more than 64 changes`.
 */
export function capWords(max: number): string {
  return `more than ${max} changes`
}

/**
 * A Varga Lagnas cell's name, its button's title too (IN-sandhi §4): `D30 Triṃśāṃśa Lagna: 1 change within ±15 min`; a
 * capped cell (`count` null) says the row's cap words (`more than 16 changes within ±15 min`); a cell below resolution
 * adds that its recorded sign lasts under 2U (`D45 Akṣavedāṃśa Lagna: 11 changes within ±15 min; the recorded sign
 * lasts under 2U`), the birth's own value, never one of the changes (astro-core §1.4.3).
 */
export function barCellName(c: { varga: string; status: string; count: number | null }, vargaName: string, within: string, num: (s: string) => string): string {
  const words = c.count === null ? num(capWords(MAX_CHART_CHANGES)) : c.count === 0 ? 'holds' : num(changesWords(c.count))
  const under = c.status === 'belowResolution' ? num('; the recorded sign lasts under 2U') : ''
  return `${c.varga} ${vargaName} Lagna: ${words} within ${within}${under}`
}

/** A count of changes in words (`1 change`, `11 changes`): the word the bar's key, the cells and the rows share (W17). */
function changesWords(n: number): string {
  return `${n} ${n === 1 ? 'change' : 'changes'}`
}

/** The layers' series names (kit/pending `pendingText`: `<label>: computing`). */
export const WINDOW_LABEL = 'changes over the window'
export const CLOCK_LABEL = 'clock readings'
export const PROBE_CLOCK_LABEL = "the probe's clock reading"
/** BT6's name among the view requests the kit records (IK.md §13): the slots' trial chart, never a pending series. */
export const TRIAL_LABEL = 'the trial chart'

/** The words of BT1 failed (IN-sandhi §3, §5): `… could not be computed: the rows list the changes within ±15 min`. */
export function windowFailedText(s: SensitivityResult, numerals: ClockFormat['numerals'] = 'latin'): string {
  return `${WINDOW_LABEL} could not be computed: the rows list the changes within ${uWithin(s, numerals)}`
}

/**
 * The clock the card reads (IN-sandhi §3): the display's format, and the birth's UTC offset (`time.offsetMinutes`), so a
 * reading whose clock moved since the birth carries its own offset (astro-core §1.4.7 Marking).
 */
export type SandhiClock = ClockFormat & { offsetMinutes?: number | null }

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
  /**
   * A part of a varga's sign (BT2) as the Vargas view's tables write it, from the engine's spelling: `Rakshasa` →
   * `Rākṣasa`, under the Devanagari labels `राक्षस` (model/vargaNames `partName`, SCOPE C37; IN-sandhi §3).
   */
  part: (v: VargaKey, name: string) => string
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
  /**
   * BT2: the stretch's part name as the engine spells it (`Rakshasa`, IR-BT §3), else null (D1, D2, a varga under
   * another method, a fact). Its words are the row's `partWords` (`Rākṣasa`).
   */
  part: string | null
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
  /** The right-aligned note in the key column: `holds`, `2 changes`, `>16`. */
  note: string
  /** A row that draws a sentence instead of segments (polar Lagna, no vāra). */
  message: string | null
  /** The engine's sentence behind `message`, its title (the vāra row's `SUNRISE_POLAR` note), where it gives one. */
  messageTitle?: string | null
  /** BT1 is in flight: the lane is held, nothing drawn in it (R-R, IN-sandhi §3). */
  pending: boolean
  /** The full and short words of a value. */
  label: (v: number) => string
  short: (v: number) => string
  /** A part name's words (BT2, `SandhiNames.part` of the row's varga): `Rakshasa` → `Rākṣasa`. */
  partWords: (name: string) => string
  /** The words of a listed stretch with no value (the vāra's, `noVaraWords`), else null. */
  none: NoValue | null
  /** What the row's flips are, said with its name (the vāra's `sunrise: Hindu geometric`), else null. */
  basis: string | null
  /** Why the row's other stretches are not listed when its changes are capped (`more than 64 changes within ±120 min`). */
  capped: string | null
  /** The cap's words without the window (`more than 64 changes`): the lane's shorter rung for them (IN-sandhi §4). */
  cappedShort: string | null
  /**
   * What the recorded stretch adds to `as recorded`: the vāra's civil weekday where the birth was before sunrise
   * (`before sunrise; civil Sunday`, W17: the chart header's and the Pañcāṅga block's words), else null.
   */
  recordedNote: string | null
  /**
   * What the recorded stretch's drawn words add: the vāra's `, before sunrise` where the birth was before sunrise (the
   * chart header's words after the vāra, W17), else null. Its title and spoken line carry `recordedNote`.
   */
  recordedMark: string | null
}

/** The words the chart header writes after a vāra that is not the civil weekday (W17), drawn on the recorded stretch. */
export const BEFORE_SUNRISE = ', before sunrise'

/** The words of a stretch with no value: full, narrow, and the engine's sentence behind them (its title), or null. */
export interface NoValue {
  label: string
  short: string
  title: string | null
}

/**
 * The clause the app writes for a Vedic day with no sunrise at the place: the birth Pañcāṅga's Vāra row's words
 * (planetFacts `polarEventText`, the clause of the engine's `SUNRISE_POLAR` note), one wording across the surfaces
 * (W4, W17; IN-sandhi §3, §7, R34).
 */
export const NO_SUNRISE = 'no sunrise at this place'
const NO_VARA_SHORT = 'no vāra'

/**
 * The vāra row's words for a stretch in no Vedic day (IN-sandhi §3, §7, R34): the engine's clause and its whole sentence
 * as the title where its `SUNRISE_POLAR` note words the day (`why`, planetFacts `polarEventText`), as the Pañcāṅga's
 * Vāra row writes it; where the engine gives the null vāra with no note (a Vedic day beside the birth's), the same
 * clause, so the app says it one way; `no vāra` where the stretch is narrow.
 */
export function noVaraWords(why: { text: string; title: string } | null): NoValue {
  return { label: why?.text ?? NO_SUNRISE, short: NO_VARA_SHORT, title: why?.title ?? null }
}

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

/**
 * The vāra's civil note (IN-sandhi §5): where the birth was before sunrise, the vāra is the civil day before's, and the
 * recorded stretch says so with the engine's civil weekday, `before sunrise; civil Sunday` (W17: the header's `before
 * sunrise`, the Pañcāṅga block's `civil Sunday`); else null.
 */
export function varaCivilNote(chart: Pick<ChartResult, 'panchanga'>): string | null {
  const v = chart.panchanga.vara
  return v?.differsFromCivil ? `before sunrise; civil ${weekdayEnglish(v.civilWeekday)}` : null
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

/**
 * The stretches of a fact over [−W, W) (IN-sandhi §3): listed over [−L, L] and over the birth's own value, `not listed`
 * elsewhere, where L is the half-width its changes are listed over (U for the chart's list, W for BT1's). Each listed
 * stretch carries its part name (BT2): the `toName` of the change it begins at, else the `fromName` of the change it ends
 * at, else `birthPart` (the chart's own part at the birth) on the birth's stretch.
 */
export function rowSegments(f: SensitivityFact, listMs: number, wMs: number, birthPart: string | null = null): SandhiSegment[] {
  const prev = f.prevMs ?? -Infinity
  const next = f.nextMs ?? Infinity
  // a value null is the vāra's no-vāra stretch (a change to or from null): a stretch of its own, never the birth's value
  const known: { from: number; to: number; value: number | null; part: string | null }[] = []
  if (f.changes === null) known.push({ from: prev, to: next, value: f.value, part: birthPart })
  else {
    // [−L, +L] in whole milliseconds: a change at +L is listed, so the value at +L is known
    const lo = Math.min(-listMs, prev)
    const hi = Math.max(listMs + 1, next)
    let start = lo
    let value = f.changes[0] ? f.changes[0].from : f.value
    let part = f.changes[0]?.part?.fromName ?? null
    for (const c of f.changes) {
      known.push({ from: start, to: c.atMs, value, part })
      start = c.atMs
      value = c.to
      part = c.part?.toName ?? null
    }
    known.push({ from: start, to: hi, value, part })
  }
  const out: SandhiSegment[] = []
  const unlisted = (from: number, to: number): SandhiSegment => ({ from, to, value: null, listed: false, birth: false, alt: false, cutFrom: false, cutTo: false, part: null })
  let at = -wMs
  for (const k of known) {
    const a = Math.max(k.from, -wMs)
    const b = Math.min(k.to, wMs)
    if (!(b > a)) continue
    if (a > at) out.push(unlisted(at, a))
    const birth = k.from <= 0 && 0 < k.to
    out.push({ from: a, to: b, value: k.value, listed: true, birth, alt: false, cutFrom: k.from < -wMs, cutTo: k.to > wMs, part: k.part ?? (birth ? birthPart : null) })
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
  if (f.changes === null) return num(`>${MAX_CHART_CHANGES}`)
  const n = f.changes.filter((c) => c.atMs > -uMs && c.atMs <= uMs).length
  if (n === 0) return 'holds'
  return num(`${changesWords(n)}${f.status === 'belowResolution' ? ' · <2U' : ''}`)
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
  /** The vāra's civil note (`varaCivilNote`), said on its recorded stretch. */
  varaCivil?: string | null
  /** The vāra's words for a stretch in no Vedic day (`noVaraWords`); `noVaraWords(null)` where not given. */
  noVara?: NoValue
  /** BT1's record for the window (IN-sandhi §3): `off` where the chart's own lists cover it. */
  window: Layer<SensitivityWindow>
  /** The chart's own part name of a varga's Lagna at the birth (`vargas.charts[V].positions.As.deity`), else null. */
  birthPart?: (v: VargaKey) => string | null
}

/**
 * The list a row reads (IN-sandhi §3): BT1's where it has landed with one, over ±W; else the chart's over ±U. A row
 * whose list is capped says why: BT1's `more than 64 changes within ±120 min`, else the chart's `more than 16 …`.
 */
function listingOf(
  f: SensitivityFact,
  s: SensitivityResult,
  win: Layer<SensitivityWindow>,
  windowMin: WindowMin,
  num: (s: string) => string,
): { listed: SensitivityFact; listMs: number; capped: string | null; cappedShort: string | null } {
  const cap = (max: number, within: string): Pick<SandhiRow, 'capped' | 'cappedShort'> => ({ capped: num(`${capWords(max)} within ${within}`), cappedShort: num(capWords(max)) })
  const chart = { listed: f, listMs: s.uncertaintySec * 1000, ...(f.changes === null ? cap(MAX_CHART_CHANGES, uWithin(s)) : { capped: null, cappedShort: null }) }
  if (win.s !== 'done') return chart
  const w = win.v.facts.find((x) => x.fact === f.fact && x.varga === f.varga)
  if (!w) return chart
  if (w.changes !== null) return { listed: { ...f, changes: w.changes }, listMs: windowMin * MS_PER_MIN, capped: null, cappedShort: null }
  return { ...chart, ...cap(MAX_WINDOW_CHANGES, windowWords(windowMin)) }
}

/** The rows the ladder shows, in order: LAGNA, MOON, DAY (IN-sandhi §4, §7). */
export function sandhiRows({ s, names, windowMin, expanded, polar, varaBasis, varaCivil = null, noVara = noVaraWords(null), window: win, birthPart = () => null }: SandhiInput): SandhiRow[] {
  const uMs = s.uncertaintySec * 1000
  const wMs = windowMin * MS_PER_MIN
  const rows: SandhiRow[] = []
  const sign = { label: names.sign, short: names.signShort }
  // while BT1 is in flight the lane holds nothing (R-R); else the row reads its list (the chart's or BT1's) and, where
  // that is capped, is known over what the chart lists, and says why (IN-sandhi §3, §7 Caps)
  const pending = win.s === 'pending'
  const row = (
    id: string,
    group: RowGroup,
    key: string,
    name: string,
    f: SensitivityFact,
    words: Pick<SandhiRow, 'label' | 'short'>,
    rest: Pick<SandhiRow, 'none' | 'basis' | 'recordedNote' | 'recordedMark'> = { none: null, basis: null, recordedNote: null, recordedMark: null },
  ): SandhiRow => {
    const l = listingOf(f, s, win, windowMin, names.num)
    return {
      id,
      group,
      key,
      name,
      fact: l.listed,
      varga: f.varga,
      segments: pending ? [] : rowSegments(l.listed, l.listMs, wMs, f.varga ? birthPart(f.varga) : null),
      flips: pending ? [] : rowFlips(l.listed, wMs),
      // the note is the bar's figure: the chart's changes within ±U (IR-BT §12 Q1)
      note: noteOf(f, uMs, names.num),
      message: null,
      pending,
      capped: l.capped,
      cappedShort: l.cappedShort,
      partWords: (n) => (f.varga ? names.part(f.varga, n) : n),
      ...words,
      ...rest,
    }
  }
  const blank = {
    fact: null,
    varga: null,
    segments: [],
    flips: [],
    note: '',
    none: null,
    basis: null,
    capped: null,
    cappedShort: null,
    recordedNote: null,
    recordedMark: null,
    pending: false,
    partWords: (n: string) => n,
  }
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
    rows.push(row(m.fact, 'moon', m.key, m.name, f, words, { none: null, basis: MOON_BASIS, recordedNote: null, recordedMark: null }))
  }
  const vara = s.facts.find((x) => x.fact === 'vara')
  const varaWords = { label: names.vara, short: names.varaShort }
  if (vara)
    rows.push(
      row('vara', 'day', 'Vāra', 'Vāra', vara, varaWords, {
        none: noVara,
        basis: varaBasis,
        recordedNote: varaCivil,
        recordedMark: varaCivil ? BEFORE_SUNRISE : null,
      }),
    )
  else rows.push({ id: 'vara', group: 'day', key: 'Vāra', name: 'Vāra', ...blank, message: noVara.label, messageTitle: noVara.title, ...varaWords })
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

/**
 * The Flip stepper's titles (IN-sandhi §6, §7): its key where a flip is listed that way, else why none is (T1-06 States:
 * `its title says why`): no flip listed before (after) the probe within the window, the changes beyond ±U not being
 * listed yet where U < W, and beyond the polar limit the engine's own polar note (W4).
 */
export function flipTitle(
  flips: readonly number[],
  ms: number,
  d: -1 | 1,
  s: SensitivityResult,
  windowMin: WindowMin,
  polar: string | null,
  num: (s: string) => string = (x) => x,
  listing: string | null = null,
): string {
  if (flipStep(flips, ms, d) !== null) return d < 0 ? 'Previous flip ([)' : 'Next flip (])'
  const why = [num(`No flip listed ${d < 0 ? 'before' : 'after'} the probe within ${windowWords(windowMin)}`)]
  // BT1's state where its lists are not drawn: in flight, or failed (IN-sandhi §5)
  if (listing) why.push(num(listing))
  if (!s.lagnaComputed && polar) why.push(polar)
  return why.join('; ')
}

/** BT1's state in words where its lists are not drawn (the stepper's titles, the spoken list): in flight, or failed. */
export function listingNote(win: Layer<SensitivityWindow>, s: SensitivityResult): string | null {
  return win.s === 'pending' ? pendingText(WINDOW_LABEL) : win.s === 'failed' ? windowFailedText(s) : null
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

/** One of the engine's own clock readings: `wall` (astro-core §1.4.7, UTC-encoded ms) at `at` ms from t₀. */
export interface Reading {
  at: number
  wall: number
}

/**
 * The engine's own clock readings (IN-sandhi §3), ascending, one per instant: every fact's edges and listed changes (the
 * chart's, and BT1's where it has landed), BT5's at the offsets it was asked (`walls`: the ticks, a probe's), and t₀'s
 * recorded reading `birthWallMs` where no reading at 0 was asked (a recorded time in a gap reads the zone's clock at
 * 0, astro-core §1.4.7). None without a birth reading.
 */
export function clockReadings(
  s: Pick<SensitivityResult, 'birthWallMs' | 'facts'>,
  win: Pick<SensitivityWindow, 'facts'> | null = null,
  walls: readonly { ms: readonly number[]; wallMs: readonly number[] }[] = [],
): Reading[] {
  if (s.birthWallMs === null) return []
  const m = new Map<number, number>()
  const add = (at: number | null, wall: number | null | undefined): void => {
    if (at !== null && wall !== null && wall !== undefined) m.set(at, wall)
  }
  for (const f of [...s.facts, ...(win?.facts ?? [])]) {
    add(f.prevMs, f.prevWallMs)
    add(f.nextMs, f.nextWallMs)
    for (const c of f.changes ?? []) add(c.atMs, c.wallMs)
  }
  for (const w of walls) w.ms.forEach((ms, i) => add(ms, w.wallMs[i]))
  if (!m.has(0)) m.set(0, s.birthWallMs)
  return [...m].map(([at, wall]) => ({ at, wall })).sort((x, y) => x.at - y.at)
}

/**
 * The clock reading at an offset (IN-sandhi §3): the engine's own where one is read at that instant; else, where the
 * nearest readings before and after it show the same clock change c (`wall − birthWallMs − at`), `birthWallMs + ms +
 * c`; else null (a clock change lies between them, or the offset is beyond every reading): never guessed across one.
 */
export function readingAt(s: Pick<SensitivityResult, 'birthWallMs'>, readings: readonly Reading[], ms: number): number | null {
  if (s.birthWallMs === null) return null
  let lo: Reading | null = null
  for (const r of readings) {
    if (r.at === ms) return r.wall
    if (r.at > ms) {
      if (lo === null) return null
      const c = lo.wall - s.birthWallMs - lo.at
      return r.wall - s.birthWallMs - r.at === c ? s.birthWallMs + ms + c : null
    }
    lo = r
  }
  return null
}

/**
 * A clock reading in words (astro-core §1.4.7 Marking): `04:40:14`, and where the clock moved between the birth and
 * that instant, its own offset after it, `01:00:00 UTC−05:00` (needs the birth's offset, `fmt.offsetMinutes`).
 */
export function wallText(s: Pick<SensitivityResult, 'birthWallMs'>, wallMs: number, ms: number, fmt: SandhiClock, seconds = true): string {
  const o = changedOffsetMinutes(s, fmt.offsetMinutes ?? null, ms, wallMs)
  const clock = wallClockText(wallMs, { ...fmt, seconds })
  return o === null ? clock : `${clock} ${toNumerals(`UTC${formatUtcOffsetBody(o)}`, fmt.numerals ?? 'latin')}`
}

/** The clock reading at an offset in words (`readingAt`, marked), else null. */
export function clockAt(s: Pick<SensitivityResult, 'birthWallMs'>, readings: readonly Reading[], ms: number, fmt: SandhiClock, seconds = true): string | null {
  const w = readingAt(s, readings, ms)
  return w === null ? null : wallText(s, w, ms, fmt, seconds)
}

/** An engine edge's own clock reading (a change's `wallMs`, a fact's `prevWallMs` / `nextWallMs`), marked; else its offset. */
export function edgeClock(s: Pick<SensitivityResult, 'birthWallMs'>, wallMs: number | null, ms: number, fmt: SandhiClock): string {
  return wallMs !== null ? wallText(s, wallMs, ms, fmt) : toNumerals(offsetSec(ms), fmt.numerals ?? 'latin')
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

/**
 * A stretch's value and its part name (BT2, IN-sandhi §5) as the Vargas view writes it: `Dhanus · Rākṣasa`, or the
 * value's words alone.
 */
export function valueWords(r: SandhiRow, g: Pick<SandhiSegment, 'value' | 'part'>): string {
  const w = stretchWords(r, g.value)
  return g.part !== null ? `${w} · ${r.partWords(g.part)}` : w
}

/** Where the probe's clock reading stands (IN-sandhi §3): the readings give it, its own BT5 request is in flight, or neither. */
export interface ProbeClock {
  readings: readonly Reading[]
  /** The probe's own `wallAt` is in flight: its clock says `the probe's clock reading: computing`. */
  pending?: boolean
}

/**
 * A row's words at the probe, after the offset and the clock reading (IN-sandhi §5): a row whose stretch at the probe
 * is its recorded one (`birth`) is counted `as recorded`; every other listed stretch is named with its value and its
 * part, even where its sign is the recorded one (a varga's Lagna can come back to the birth's sign several flips later,
 * in another part: `D10 Lagna Kanyā · Agni`); the rows not listed there are named. While BT1 is in flight the rows'
 * part says so.
 */
export function probeText(
  s: SensitivityResult,
  rows: readonly SandhiRow[],
  ms: number,
  fmt: SandhiClock,
  num: (s: string) => string = (x) => x,
  clock: ProbeClock = { readings: clockReadings(s) },
): string {
  const p = probeParts(s, rows, ms, fmt, num, clock)
  return `${num(offsetWords(ms))}${p.reading ? `, ${p.reading}` : ''}: ${p.rows}`
}

/**
 * The probe's value text in its parts (IN-sandhi §2a, §5): the clock reading at the offset (or that it is computing;
 * null where there is none) and the rows' words (`D9 Lagna Makara · Deva; 6 others as recorded`), which the inspector's
 * `Trial time` section shows as the card says them.
 */
export function probeParts(
  s: SensitivityResult,
  rows: readonly SandhiRow[],
  ms: number,
  fmt: SandhiClock,
  num: (s: string) => string = (x) => x,
  clock: ProbeClock = { readings: clockReadings(s) },
): { reading: string | null; rows: string } {
  const reading = clock.pending ? pendingText(PROBE_CLOCK_LABEL) : clockAt(s, clock.readings, ms, fmt)
  if (rows.some((r) => r.pending)) return { reading, rows: pendingText(WINDOW_LABEL) }
  const changed: string[] = []
  let same = 0
  const unlisted: SandhiRow[] = []
  for (const r of rows) {
    if (!r.fact) continue
    const g = segmentAt(r, ms)
    if (!g || !g.listed) unlisted.push(r)
    // a stretch with no value says so in its own words (`no vāra`), never the row's name with a value
    else if (g.value === null) changed.push(stretchWords(r, null, true))
    else if (!g.birth) changed.push(`${r.varga ? `${r.varga} Lagna` : r.name} ${valueWords(r, g)}`)
    else same++
  }
  const parts = [changed.join(', '), same ? num(`${same} ${changed.length ? 'others' : 'rows'} as recorded`) : '', unlisted.length ? `${rowsNamed(unlisted)} not listed` : ''].filter(Boolean)
  return { reading, rows: parts.join('; ') }
}

/** `Trial +4:12 · not the recorded time`: the offset truncated toward t₀ to the second, as the card writes offsets. */
export function trialNote(ms: number, num: (s: string) => string): string {
  return `Trial ${num(offsetSec(ms))} · not the recorded time`
}

/** The trial note's rungs (IN-sandhi §5): `Trial +4:12 · not the recorded time`, `Trial +4:12 · not recorded`, `Trial +4:12`. */
export function trialRungs(ms: number, num: (s: string) => string): string[] {
  const head = `Trial ${num(offsetSec(ms))}`
  return [trialNote(ms, num), `${head} · not recorded`, head]
}

/** `A`, `A and B`, `A, B and C`. */
function listWords(xs: readonly string[]): string {
  return xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]!}`
}

/**
 * Rows named as the probe's value text names them (IN-sandhi §5): the Lagna rows by their varga keys together (`D40,
 * D45 and D60 Lagnas`, `D9 Lagna`), then the others by name (`Moon pāda`); the varga keys keep their Latin digits.
 */
function rowsNamed(rows: readonly SandhiRow[]): string {
  const keys = rows.flatMap((r) => (r.varga ? [r.varga] : []))
  const lagnas = keys.length ? `${listWords(keys)} ${keys.length === 1 ? 'Lagna' : 'Lagnas'}` : null
  return listWords([...(lagnas ? [lagnas] : []), ...rows.filter((r) => !r.varga).map((r) => r.name)])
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
export function rowSpoken(r: SandhiRow, s: SensitivityResult, windowMin: WindowMin, fmt: SandhiClock): string {
  const num = (x: string): string => toNumerals(x, fmt.numerals ?? 'latin')
  const head = `${r.name}, ${windowWords(windowMin, fmt.numerals)}${r.basis ? ` (${r.basis})` : ''}${r.capped ? ` (${r.capped})` : ''}`
  if (r.message) return `${head}: ${r.message}`
  if (r.pending) return `${head}: ${pendingText(WINDOW_LABEL)}`
  const f = r.fact
  if (!f) return head
  const wMs = windowMin * MS_PER_MIN
  // a flip is named by its own clock reading; a listing edge (±U) by its offset
  const at = (ms: number): string => (r.flips.includes(ms) ? edgeClock(s, wallOf(f, ms), ms, fmt) : num(offsetSec(ms)))
  const parts = r.segments.map((g) => {
    if (!g.listed) return g.from <= -wMs ? `not listed before ${at(g.to)}` : `not listed after ${at(g.from)}`
    const from = r.flips.includes(g.from) ? at(g.from) : null
    const until = r.flips.includes(g.to) ? at(g.to) : null
    const span = from !== null && until !== null ? `from ${from} until ${until}` : from !== null ? `from ${from}` : until !== null ? `until ${until}` : 'through the window'
    return [valueWords(r, g), span, g.birth ? recordedWords(r) : null].filter(Boolean).join(', ')
  })
  return `${head}: ${parts.join('; ')}`
}

/**
 * A stretch's `<title>` (IN-sandhi §3): its value and its ends as offsets from t₀, `D1 Rāśi Lagna Karka from −1:24:27
 * until +0:44:57 · as recorded` (both ends `h:mm:ss` where either is an hour or more away, §5). An end the window cuts
 * reads `before −W` / `after +W`; an end where listing stops (±U) reads `−15:00 or earlier` / `after +15:00` (the value
 * is known there and may run on); a stretch with no value is named by the row's words (`Vāra: no sunrise at this
 * place, from +10:51 …`), and the engine's sentence behind them closes its title where the engine gives one; the vāra's
 * titles name the sunrise it turns at. A stretch not listed says why: `unlisted`, or the row's cap.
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
  const what = g.value === null ? `${r.name}: ${stretchWords(r, null)},` : `${r.name} ${valueWords(r, g)}`
  const why = g.value === null && r.none?.title ? ` · ${r.none.title}` : ''
  return `${what} from ${num(from)} until ${num(until)}${g.birth ? ` · ${recordedWords(r)}` : ''}${r.basis ? ` · ${r.basis}` : ''}${why}`
}

/** `as recorded`, with the row's note on its recorded value (`as recorded (before sunrise; civil Sunday)`). */
function recordedWords(r: SandhiRow): string {
  return r.recordedNote ? `as recorded (${r.recordedNote})` : 'as recorded'
}

/** U after `within` (W9): `±15 min`, or `the assumed ±5 min` where U is the Settings default the chart does not record. */
export function uWithin(s: SensitivityResult, numerals: ClockFormat['numerals'] = 'latin'): string {
  const u = uncertaintyText(s.uncertaintySec, numerals)
  return s.uncertaintySource === 'settings' ? `the assumed ${u}` : u
}

/**
 * U as a tag: `U ±15 min`, `U assumed ±5 min` (W9). Used by the Sandhi bar's key column and its group's name, the
 * Sandhi readout at t₀, and the Bhāva River's ±U chip title.
 */
export function uTag(s: SensitivityResult, numerals: ClockFormat['numerals'] = 'latin'): string {
  return `U ${s.uncertaintySource === 'settings' ? 'assumed ' : ''}${uncertaintyText(s.uncertaintySec, numerals)}`
}

/** The rule line's U tag, which also says where U comes from: `U recorded ±15 min`, `U assumed ±5 min, from Settings` (W9, R22). */
export function uRuleTag(s: SensitivityResult, numerals: ClockFormat['numerals'] = 'latin'): string {
  const u = uncertaintyText(s.uncertaintySec, numerals)
  return s.uncertaintySource === 'settings' ? `U assumed ${u}, from Settings` : `U recorded ${u}`
}

/**
 * The Moon rows' basis (IN-sandhi §5, R22; T1-06's `[basis: chart]`): the chart's own Moon under the chart's ayanāṃśa, as
 * the Lagna rows are, never the calendar basis (panchanga §2.5.4: the birth Pañcāṅga's Moon sign and nakṣatra follow the
 * chart's ayanāṃśa too, its yoga the calendar's). Said with each Moon row's name and in its stretches' titles, as the
 * vāra's sunrise is, and drawn as a tag of the rule line.
 */
export const MOON_BASIS = 'basis: chart'

/**
 * The rule line's tags (IN-sandhi §5, R22), in T1-06's order: U and where it comes from, the Moon rows' basis (its
 * title says which Moon), the chart's ayanāṃśa and the sunrise the vāra turns at.
 */
export function ruleTags(s: SensitivityResult, ayanamsa: string, varaBasis: string, numerals: ClockFormat['numerals'] = 'latin'): RuleTag[] {
  return [
    { text: uRuleTag(s, numerals), kind: 'variant' },
    {
      text: MOON_BASIS,
      kind: 'convention',
      title: `The Moon rows are on the chart’s basis: the chart’s own Moon under the chart’s ayanāṃśa, ${ayanamsa}, as the Lagna rows are, never the calendar ayanāṃśa of Settings`,
    },
    { text: ayanamsa, kind: 'variant' },
    { text: varaBasis, kind: 'variant' },
  ]
}

/**
 * The note's rungs (never an ellipsis): IN-sandhi §5. Every rung keeps its subject: the last, `facts may differ`
 * (`where facts change` at an exact time), is the one the title row always has room for at 1280; the header's controls
 * step down to keep the rung before it (`facts that may differ`, `noteKeep`) with room to spare.
 */
export function captionRungs(s: SensitivityResult, birthClock: string | null, zone: string | null, numerals: ClockFormat['numerals'] = 'latin'): string[] {
  if (s.uncertaintySec === 0) return ['where each fact would change', 'where facts change']
  const u = uWithin(s, numerals)
  const at = birthClock ? ` of ${birthClock}${zone ? ` ${zone}` : ''}` : ''
  return [`which facts may differ within ${u}${at}`, `facts that may differ within ${u}`, 'facts that may differ', 'facts may differ']
}

/** The withheld drawing's closing sentences (IN-sandhi §7 T-FAIL): the companions that stay, each named as what it is. */
export const WITHHELD_COMPANION = {
  time: { sentence: "The three charts above are the engine's output." },
  day: { sentence: "The Grahas table below is the engine's output." },
} as const

/** A figure, Latin or Devanagari, as a rung's last character: a `+N` after it reads as an addend (SCOPE C86). */
const ENDS_IN_FIGURE = /[0-9०-९]$/u

/**
 * The compact count after a rung (SCOPE C64, C86): `+1` after a word, `1 not drawn` after a figure, where `+1` would
 * read as an addend to it (`Trial +4:12 · +1`, S12 review 1 of wave 4).
 */
function compactCount(rung: string, left: number, num: (s: string) => string): string {
  const n = num(String(left))
  return ENDS_IN_FIGURE.test(rung) ? `${n} not drawn` : `+${n}`
}

/**
 * The note's rungs with what the drawing left out (IN-sandhi §5; SCOPE C21, C64, C86), the kit's ladder
 * (`leftOutRungs`: the words, the count, the compact `+N`) joined to the note's own rungs: the first rung and the
 * words, then each rung with the count (`· 1 not drawn for want of room`, `· 1 not drawn`), then each rung with its
 * compact count (`· +1`, or `· 1 not drawn` after a figure, `compactCount`), so the last rung still says that
 * something is left out; the rungs as they are where nothing is. A trial's words go last (`trial`): its first rung
 * keeps `not the recorded time` with the words, then with the count, and only then shortens, each rung with its
 * compact count, the last `Trial +4:12 · 1 not drawn` (S12 review 1 read `Trial +1:00 · 1 not drawn`; review 1 of
 * wave 4 read `Trial +१:०० · +१`, the count an addend to the offset). The note's title gives the first rung's whole
 * words wherever another is drawn.
 */
export function leftNoteRungs(rungs: readonly string[], left: readonly string[], num: (s: string) => string, trial = false): string[] {
  const kit = leftOutRungs(left, num)
  if (kit.length === 0) return [...rungs]
  const [words, ...counts] = kit
  counts.pop()
  const counted = (r: string): string[] => counts.map((c) => `${r} · ${c}`)
  const compact = rungs.map((r) => `${r} · ${compactCount(r, left.length, num)}`)
  return [...new Set([`${rungs[0]!} · ${words!}`, ...(trial ? counted(rungs[0]!) : rungs.flatMap(counted)), ...compact])]
}

/**
 * A note rung as its own words and what follows them (` · 1 not drawn`): `rungs` are the note's own (the trial's), the
 * longest of them the rung starts with is its own words. The trial note draws its own words in `--caution` at 500 and
 * the left-out words after them as the note's plain words (IN-sandhi §5).
 */
export function noteSplit(rung: string, rungs: readonly string[]): { own: string; tail: string } {
  const own = rungs.filter((r) => rung.startsWith(r)).reduce((a, r) => (r.length > a.length ? r : a), '')
  return { own, tail: rung.slice(own.length) }
}

/**
 * The note rung the header's fit ladder keeps room for (IN-sandhi §5): the caption's rung before its last; with `left`
 * labels left out, the caption's last rung and their count; the trial's last rung, with `left`, its compact count
 * (`Trial +4:12 · 1 not drawn`: the offset ends in a figure, SCOPE C64, C86).
 */
export function noteKeep(rungs: readonly string[], trial: boolean, left = 0, num: (s: string) => string = (x) => x): string {
  const last = rungs[rungs.length - 1]!
  if (trial) return left > 0 ? `${last} · ${compactCount(last, left, num)}` : last
  if (left > 0) return `${last} · ${num(String(left))} not drawn`
  return rungs[Math.max(0, rungs.length - 2)]!
}

/**
 * The Daśā chip from the Viṃśottarī seed sensitivity (days per +1 minute of birth time, measured at the first
 * mahādaśā's end, dashas §1.8): its rungs, the system named (`Viṃśottarī −3.8 d per +1 min · −57 d at +15 min`, then
 * the first part), and its title, which says what moves (W10). The `at +U` part is the rate times U, so it is said only
 * where the rate holds over ±U: a Moon seed whose nakṣatra changes within ±U says where the seed changes instead, and
 * a Lagna seed names its seed and has no such part (IN-sandhi §5). Null when the engine gives none.
 */
export function dashaChip(seed: DashaSeedSensitivity | null | undefined, s: SensitivityResult, fmt: SandhiClock): { rungs: string[]; title: string } | null {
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
    const clock = edgeClock(s, change.wallMs, change.atMs, fmt)
    return {
      rungs: [`${per} · the seed changes at ${clock}`, per],
      title: `${head}; the seed changes at ${clock}, where the Moon's nakṣatra changes: the first mahādaśā's lord changes there and its dates jump by years`,
    }
  }
  // `at +15 min`, or `at the assumed +5 min` where U is the Settings default the chart does not record (W9)
  const u = `${s.uncertaintySource === 'settings' ? 'the assumed ' : ''}+${uncertaintyText(s.uncertaintySec, fmt.numerals).slice(1)}`
  const at = Math.trunc((seed.daysPerMinute * s.uncertaintySec) / 60)
  return {
    rungs: [`${per} · ${num(`${signed(at, String(Math.abs(at)))} d`)} at ${u}`, per],
    title: `${head}; ${at === 0 ? `not a whole day at ${u}` : `${num(String(Math.abs(at)))} d ${at < 0 ? 'earlier' : 'later'} at ${u}`}`,
  }
}

// ---------------------------------------------------------------------------------------------- checks (T-FAIL)

/**
 * A fact's words in the checks' text, as its row writes them (IN-sandhi §7, C46): the row's name (`D9 Navāṃśa Lagna`,
 * `Moon nakṣatra`, `Vāra`), a value's name (`no vāra` for the vāra's null) and a part's name (`Manuṣya`).
 */
interface FactWords {
  name: string
  value: (v: number | null) => string
  part: (n: string) => string
}

function factWords(f: Pick<SensitivityFact, 'fact' | 'varga'>, names: SandhiNames): FactWords {
  const label = f.fact === 'lagna' || f.fact === 'moonSign' ? names.sign : f.fact === 'moonNakshatra' ? names.nakshatra : f.fact === 'moonPada' ? names.pada : names.vara
  return {
    name: f.varga ? `${f.varga} ${names.varga(f.varga)} Lagna` : (MOON_FACTS.find((m) => m.fact === f.fact)?.name ?? 'Vāra'),
    value: (v) => (v === null ? NO_VARA_SHORT : label(v)),
    part: (n) => (f.varga ? names.part(f.varga, n) : n),
  }
}

/** The first problem of a fact's list over (lo, hi]: a change outside it, out of order, not chained, or a part name not chained. */
function listProblem(w: FactWords, cs: readonly SensitivityChange[], lo: number, hi: number, of: string): string | null {
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i]!
    if (!(c.atMs > lo && c.atMs <= hi)) return `${w.name} lists a change at ${offsetSec(c.atMs)} in ${of}, outside (${offsetSec(lo)}, ${offsetSec(hi)}]`
    const n = cs[i + 1]
    if (n && !(n.atMs > c.atMs)) return `${w.name} lists overlapping changes in ${of}: ${offsetSec(n.atMs)} after ${offsetSec(c.atMs)}`
    if (n && n.from !== c.to) return `${w.name} changes to ${w.value(c.to)} at ${offsetSec(c.atMs)} but from ${w.value(n.from)} at ${offsetSec(n.atMs)} in ${of}`
    // BT2: one part name between two changes (IR-BT §3.2)
    if (n && c.part && n.part && n.part.fromName !== c.part.toName)
      return `${w.name} enters part ${w.part(c.part.toName)} at ${offsetSec(c.atMs)} but leaves ${w.part(n.part.fromName)} at ${offsetSec(n.atMs)} in ${of}`
  }
  return null
}

/**
 * The checks with their figures in the display's numerals, the withheld words too (IN-sandhi §7); a varga key keeps
 * its Latin digits (`D9`, as the bar and the rows write it, SandhiNames `num`).
 */
export function numChecks(cs: readonly CheckResult[], num: (s: string) => string): CheckResult[] {
  const figures = (t: string): string =>
    t
      .split(/(\bD\d+\b)/)
      .map((p, i) => (i % 2 ? p : num(p)))
      .join('')
  return cs.map((c) => ({ ...c, label: figures(c.label), text: figures(c.text), withheldText: figures(c.withheldText) }))
}

const sameChange = (a: SensitivityChange, b: SensitivityChange): boolean =>
  a.atMs === b.atMs && a.wallMs === b.wallMs && a.from === b.from && a.to === b.to && a.part?.fromName === b.part?.fromName && a.part?.toName === b.part?.toName

/**
 * The ladder's checks on the engine's output (IN-sandhi §5, §7): the chart's changes ascending inside (−U, U] and
 * chained (`to` of one is `from` of the next, a part name's `toName` the next one's `fromName`); the birth's own edges
 * listed where they fall inside ±U; BT1's lists (where landed) the same over (−W, W], and equal to the chart's where
 * both list (IR-BT §2.2 (a), (b)); and the stretches of every row tiling [−W, W) with no gap or overlap. A failure
 * withholds the drawing; its text names the row and the numbers in the card's words (`D9 Navāṃśa Lagna`, `Manuṣya`, `−26:09`).
 */
export function tilingCheck(
  s: SensitivityResult,
  rows: readonly SandhiRow[],
  windowMin: WindowMin,
  names: SandhiNames,
  win: Layer<SensitivityWindow> = { s: 'off' },
): CheckResult {
  const uMs = s.uncertaintySec * 1000
  const wMs = windowMin * MS_PER_MIN
  const label = `segments tile ${windowWords(windowMin)}`
  for (const f of s.facts) {
    const fw = factWords(f, names)
    const cs = f.changes ?? []
    const bad = listProblem(fw, cs, -uMs, uMs, "the chart's list")
    if (bad) return fail('Tiling', label, bad)
    if (f.changes !== null && f.prevMs !== null && f.prevMs > -uMs && !cs.some((c) => c.atMs === f.prevMs && c.to === f.value))
      return fail('Tiling', label, `${fw.name} begins its value at ${offsetSec(f.prevMs)} with no change listed there: a gap in the tiling`)
    if (f.changes !== null && f.nextMs !== null && f.nextMs <= uMs && !cs.some((c) => c.atMs === f.nextMs && c.from === f.value))
      return fail('Tiling', label, `${fw.name} ends its value at ${offsetSec(f.nextMs)} with no change listed there: a gap in the tiling`)
  }
  if (win.s === 'done') {
    for (const w of win.v.facts) {
      const fw = factWords(w, names)
      const name = fw.name
      const f = s.facts.find((x) => x.fact === w.fact && x.varga === w.varga)
      if (!f) return fail('Tiling', label, `the window lists ${name}, which the chart does not`)
      if (w.changes === null) continue
      const bad = listProblem(fw, w.changes, -wMs, wMs, "the window's list")
      if (bad) return fail('Tiling', label, bad)
      if (f.changes === null) continue
      // where both list, they list the same changes (IR-BT §2.2 (a), (b))
      const m = Math.min(uMs, wMs)
      const inner = (cs: readonly SensitivityChange[]): SensitivityChange[] => cs.filter((c) => c.atMs > -m && c.atMs <= m)
      const a = inner(f.changes)
      const b = inner(w.changes)
      const k = Math.max(a.length, b.length)
      for (let i = 0; i < k; i++)
        if (!a[i] || !b[i] || !sameChange(a[i]!, b[i]!))
          return fail(
            'Tiling',
            label,
            `${name}: the window lists ${b[i] ? `a change at ${offsetSec(b[i]!.atMs)}` : 'no change'} where the chart lists ${a[i] ? `one at ${offsetSec(a[i]!.atMs)}` : 'none'}, within ${uncertaintyText(m / 1000)}`,
          )
    }
  }
  for (const r of rows) {
    if (r.message || r.pending) continue
    let at = -wMs
    for (const g of r.segments) {
      if (g.from !== at || !(g.to > g.from)) return fail('Tiling', label, `${r.name}: a stretch from ${offsetSec(g.from)} where ${offsetSec(at)} was due`)
      at = g.to
    }
    if (at !== wMs) return fail('Tiling', label, `${r.name}: its stretches end at ${offsetSec(at)}, not ${offsetSec(wMs)}`)
  }
  return pass('Tiling', label)
}

/**
 * The birthplace clock's readings hold together (IN-sandhi §3, §5): two readings of one instant agree, and in time
 * order the clock change (`wall − birthWallMs − at`, astro-core §1.4.7) steps from one value to the next without
 * returning to one it left (a clock that changes and changes back between readings is no zone's, the assumption the
 * bracketing rule rests on). A change need not be whole minutes: the end of an LMT era steps by the mean time's seconds.
 */
export function clockCheck(s: SensitivityResult, win: Pick<SensitivityWindow, 'facts'> | null = null, walls: readonly { ms: readonly number[]; wallMs: readonly number[] }[] = []): CheckResult {
  const label = 'flips on the birthplace clock'
  const birth = s.birthWallMs
  if (birth === null) return pass('Clock', label)
  const all: Reading[] = []
  const add = (at: number | null, wall: number | null | undefined): void => {
    if (at !== null && wall !== null && wall !== undefined) all.push({ at, wall })
  }
  for (const f of [...s.facts, ...(win?.facts ?? [])]) {
    add(f.prevMs, f.prevWallMs)
    add(f.nextMs, f.nextWallMs)
    for (const c of f.changes ?? []) add(c.atMs, c.wallMs)
  }
  for (const w of walls) w.ms.forEach((ms, i) => add(ms, w.wallMs[i]))
  all.sort((a, b) => a.at - b.at)
  const left = new Set<number>()
  let run: number | null = null
  for (let i = 0; i < all.length; i++) {
    const r = all[i]!
    const p = all[i - 1]
    if (p && p.at === r.at) {
      if (p.wall !== r.wall) return fail('Clock', label, `two readings of the birthplace clock at ${offsetSec(r.at)} differ by ${offsetText(r.wall - p.wall)}`)
      continue
    }
    const c = r.wall - birth - r.at
    if (c === run) continue
    if (left.has(c)) return fail('Clock', label, `the birthplace clock returns at ${offsetSec(r.at)} to a change of ${offsetText(c)} it had left: no zone changes and changes back between two readings`)
    if (run !== null) left.add(run)
    run = c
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
  return f && (f.prevMs === slot.atMs || f.nextMs === slot.atMs) ? pass('Slot', label) : fail('Slot', label, `slot 3 (${slot.varga}) names ${offsetSec(slot.atMs)}, which is not an edge of its Lagna`)
}

// ---------------------------------------------------------------------------------------------- the unknown-time day ladder

/** One stretch of a day row, [start, end) in JD UT. */
export interface DaySegment {
  start: number
  end: number
  /** Its value in words, as said (`Ketu`). */
  value: string
  /**
   * The engine's value the stretch holds: a sign 0..11, a nakṣatra 0..26, a pāda 0..107, a vāra 0..6, a seed's lord
   * (`Ke`); null for a span in no Vedic day. Drawn as the stretch's `data-value`, as the time ladder's are, so T-EQ
   * reads the value drawn, not only the stretch's edges (S12 review 2 of wave 4).
   */
  datum: number | string | null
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
  group: 'lagna' | 'moon' | 'dasha' | 'day'
  key: string
  name: string
  segments: DaySegment[]
  message: string | null
  /**
   * What the row's head adds where the birth time leaves something about the row itself open: the Aṣṭottarī row's
   * `whether Aṣṭottarī applies under the rule “Ra from the Lagna lord” depends on the birth time, which is unknown`
   * (IN-sandhi §7), said in its spoken line and its stretches' titles and kept by its key's Varies mark; else null.
   */
  note: string | null
}

export interface DayNames {
  sign: (v: number) => string
  nakshatra: (v: number) => string
  /** A pāda index 0..107 (`Āśleṣā 1`) and its own digit (`1`), as the time ladder's `SandhiNames` write them. */
  pada: (v: number) => string
  padaShort: (v: number) => string
  /** A vāra 0..6 (`Śanivāra`) and its short name (`Śani`, model `varaShort`). */
  vara: (v: number) => string
  varaShort: (v: number) => string
  /** The sunrise the vāra turns at, in words (model `varaBasisOf`: `sunrise: Hindu geometric`), said in its titles. */
  varaBasis: string
  /** The vāra's words for a span in no Vedic day (model `noVaraWords` of the engine's `SUNRISE_POLAR` note). */
  noVara: NoValue
  seedLord: (system: 'vimshottari' | 'yogini' | 'ashtottari', lord: string) => string
  /** A figure in the numerals in force (`toNumerals`). */
  num: (s: string) => string
  /**
   * The birth instant the Daśā view draws a candidate's periods for, in the day's clock (`06:00`), when that candidate
   * is the seed picked there (model/dashaCandidates `useDashaSeed`); else null.
   */
  pickedAt: (c: DashaSeedCandidate) => string | null
  /**
   * The name of the rule Aṣṭottarī's applicability is decided by (model/dasha `applicabilityRuleName`: `Ra from the
   * Lagna lord`) where the birth time leaves it open (model/dashaCandidates `ashtottariApplicabilityOpen`), else null.
   */
  ashtottariOpen?: string | null
}

const SYSTEM_NAME = { vimshottari: 'Viṃśottarī', yogini: 'Yoginī', ashtottari: 'Aṣṭottarī' } as const

/**
 * The Aṣṭottarī row's note where its applicability is open (IN-sandhi §7), in the Daśā view's words (model/dasha
 * `ashtottariApplicabilityNote`): `whether Aṣṭottarī applies under the rule “Ra from the Lagna lord” depends on the
 * birth time, which is unknown`.
 */
export function ashtottariOpenNote(rule: string): string {
  return `whether Aṣṭottarī applies under the rule “${rule}” depends on the birth time, which is unknown`
}

/**
 * The day ladder's rows (IN-sandhi §7), in four groups: LAGNA undetermined; MOON rāśi, nakṣatra and pāda (UT-5); DAŚĀ
 * seeds, the picked seeds named (UT-6); DAY, the vāra turning at each sunrise (UT-5.1), a span in no Vedic day in the
 * engine's words.
 */
export function dayRows(u: NonNullable<ChartResult['unknownTime']>, names: DayNames): DayRow[] {
  const alt = <T>(xs: readonly T[]): (T & { alt: boolean })[] => xs.map((x, i) => ({ ...x, alt: i % 2 === 1 }))
  const plain = (start: number, end: number, datum: number | string, value: string, title: string): Omit<DaySegment, 'alt'> => ({ start, end, value, datum, label: value, short: value, title, picked: null })
  const rows: DayRow[] = [{ id: 'lagna', group: 'lagna', key: 'Lagna', name: 'Lagna', segments: [], message: 'undetermined: the birth time is unknown', note: null }]
  rows.push({
    id: 'moonSign',
    group: 'moon',
    key: 'Rāśi',
    name: 'Moon rāśi',
    segments: alt(u.moonSigns.map((a) => plain(a.start, a.end, a.value, names.sign(a.value), `Moon in ${names.sign(a.value)}`))),
    message: null,
    note: null,
  })
  rows.push({
    id: 'moonNakshatra',
    group: 'moon',
    key: 'Nakṣatra',
    name: 'Moon nakṣatra',
    segments: alt(u.moonNakshatras.map((a) => plain(a.start, a.end, a.value, names.nakshatra(a.value), `Moon in ${names.nakshatra(a.value)}`))),
    message: null,
    note: null,
  })
  rows.push({
    id: 'moonPada',
    group: 'moon',
    key: 'Pāda',
    name: 'Moon pāda',
    segments: alt(u.moonPadas.map((a) => ({ ...plain(a.start, a.end, a.value, names.pada(a.value), `Moon in ${names.pada(a.value)}`), short: names.padaShort(a.value) }))),
    message: null,
    note: null,
  })
  for (const sys of ['vimshottari', 'yogini', 'ashtottari'] as const) {
    const cs = u.dashaCandidates.filter((c) => c.system === sys)
    const off = u.unavailable.find((x) => x.system === sys)
    const note = sys === 'ashtottari' && names.ashtottariOpen ? ashtottariOpenNote(names.ashtottariOpen) : null
    const seg = (c: DashaSeedCandidate): Omit<DaySegment, 'alt'> => {
      const lord = names.seedLord(sys, String(c.seedLord))
      const title = `${SYSTEM_NAME[sys]} seed ${lord}, ${names.num(String(c.years))} years${note ? `; ${note}` : ''}`
      const at = names.pickedAt(c)
      if (at === null) return plain(c.utWindow.start, c.utWindow.end, c.seedLord, lord, title)
      const picked = `picked: the Daśā view draws its periods for a birth at ${at}`
      return { start: c.utWindow.start, end: c.utWindow.end, value: lord, datum: c.seedLord, label: `${lord} · picked`, short: lord, title: `${title} · ${picked}`, picked }
    }
    rows.push({
      id: `dasha-${sys}`,
      group: 'dasha',
      key: SYSTEM_NAME[sys],
      name: `${SYSTEM_NAME[sys]} seed`,
      segments: alt(cs.map(seg)),
      message: off || !cs.length ? 'not computed: its seed is the Lagna, undetermined' : null,
      note,
    })
  }
  rows.push({ id: 'dasha-chara', group: 'dasha', key: 'Cara', name: 'Cara seed', segments: [], message: 'not computed: its seed is the Lagna, undetermined', note: null })
  const vara = (a: (typeof u.varas)[number]): Omit<DaySegment, 'alt'> => {
    if (a.value === null) return { start: a.start, end: a.end, value: names.noVara.label, datum: null, label: names.noVara.label, short: names.noVara.short, title: `Vāra: ${names.noVara.label}${names.noVara.title ? ` · ${names.noVara.title}` : ''}`, picked: null }
    const v = names.vara(a.value)
    return { ...plain(a.start, a.end, a.value, v, `Vāra ${v} · ${names.varaBasis}`), short: names.varaShort(a.value) }
  }
  rows.push({ id: 'vara', group: 'day', key: 'Vāra', name: 'Vāra', segments: alt(u.varas.map(vara)), message: null, note: null })
  return rows
}

/**
 * The day ladder's check (IN-sandhi §7, the rule line's): each drawn row's stretches tile the civil day, each beginning
 * at the engine's instant where the one before it ends, the first by the day's start and the last at or past its end
 * (within 1 s).
 */
export function dayTilingCheck(win: { start: number; end: number }, rows: readonly DayRow[]): CheckResult {
  const label = 'stretches tile the civil day'
  const second = 1 / 86_400
  for (const r of rows) {
    if (r.message || !r.segments.length) continue
    const first = r.segments[0]!
    const last = r.segments[r.segments.length - 1]!
    if (first.start > win.start + second) return fail('Tiling', label, `${r.name} begins at JD ${first.start}, after the day's start (JD ${win.start})`)
    if (last.end < win.end - second) return fail('Tiling', label, `${r.name} ends at JD ${last.end}, before the day's end (JD ${win.end})`)
    for (let i = 1; i < r.segments.length; i++) {
      const a = r.segments[i - 1]!
      const b = r.segments[i]!
      if (b.start !== a.end) return fail('Tiling', label, `${r.name}: ${b.value} begins at JD ${b.start}, not where ${a.value} ends (JD ${a.end})`)
    }
  }
  return pass('Tiling', label)
}

/**
 * A day row's spoken line, each change to the second as the junction tags write it: `Moon nakṣatra, over the day:
 * Punarvasu until 06:51:20; Puṣya from 06:51:20`; a picked seed says so (`Ketu (picked: the Daśā view draws its periods
 * for a birth at 06:00) until 06:51:20`).
 */
export function dayRowSpoken(r: DayRow, clockOf: (jd: number) => string): string {
  const head = `${r.name}${r.note ? ` (${r.note})` : ''}, over the day`
  if (r.message) return `${head}: ${r.message}`
  const parts = r.segments.map((g, i) => {
    const v = g.picked ? `${g.value} (${g.picked})` : g.value
    return i === r.segments.length - 1 ? (i === 0 ? `${v} all day` : `${v} from ${clockOf(g.start)}`) : `${v} until ${clockOf(g.end)}`
  })
  return `${head}: ${parts.join('; ')}`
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
