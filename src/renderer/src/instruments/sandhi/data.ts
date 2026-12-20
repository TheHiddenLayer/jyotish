/**
 * The Sandhi Ladder's drawing data (IN-sandhi §3–§5): the model's rows with the bar, the axis, the key line and the
 * bracket, for `sandhiBase` and `sandhiState`, from the chart and its layers (BT1's lists, BT5's readings). Pure; the
 * host passes the names and the zone's caption.
 */
import type { SensitivityResult, SensitivityWindow, VargaKey, WallAt } from '@shared/types'
import { uncertaintyText } from '../../model/intakeView'
import type { BarCell, SandhiData } from './layout'
import {
  bracketOf,
  clockAt,
  clockReadings,
  keyLine,
  MS_PER_MIN,
  sandhiRows,
  sharedFlips,
  SHODASHA,
  tickOffsets,
  uTag,
  wallText,
  windowFailedText,
  windowWords,
  type Layer,
  type NoValue,
  type OtherClock,
  type Reading,
  type SandhiClock,
  type SandhiNames,
  type SandhiRow,
  type WindowMin,
} from './model'

/** The bar's cells in chart varga order, from the engine's statuses and counts (null beyond the polar limit). */
export function barOf(s: SensitivityResult): BarCell[] | null {
  if (!s.lagnaComputed) return null
  const uMs = s.uncertaintySec * 1000
  return SHODASHA.flatMap((v) => {
    const f = s.facts.find((x) => x.fact === 'lagna' && x.varga === v)
    return f ? [{ varga: v, status: f.status, count: f.changes === null ? null : f.changes.filter((c) => c.atMs > -uMs && c.atMs <= uMs).length }] : []
  })
}

/**
 * The ticks' words (IN-sandhi §3): BT5's reading at each (marked where the clock moved since the birth); null for every
 * tick while BT5 is in flight (the labels are held); where BT5 failed or was not asked, the reading the engine's other
 * readings give (`readingAt`), else the offset (`−30 min`). Seconds where any reading of the window is off a minute.
 */
export function tickLabels(s: SensitivityResult, windowMin: WindowMin, walls: Layer<WallAt>, readings: readonly Reading[], fmt: SandhiClock): { ms: number; label: string | null }[] {
  const ms = tickOffsets(windowMin)
  if (walls.s === 'pending') return ms.map((x) => ({ ms: x, label: null }))
  if (walls.s === 'done') {
    const seconds = walls.v.wallMs.some((w) => w % MS_PER_MIN !== 0)
    return ms.map((x, i) => ({ ms: x, label: wallText(s, walls.v.wallMs[i]!, x, fmt, seconds) }))
  }
  const seconds = s.birthWallMs !== null && s.birthWallMs % MS_PER_MIN !== 0
  return ms.map((x) => ({ ms: x, label: clockAt(s, readings, x, fmt, seconds) ?? (x === 0 ? 't₀' : uncertaintyText(Math.abs(x) / 1000, fmt.numerals).replace('±', x < 0 ? '−' : '+')) }))
}

/**
 * The bar's key in its own textures (IN-sandhi §4): the solid cell, the outlined one, then the washed dotted one, each
 * with its words. The count is `changes` wherever the card says it (W17: the cells' names, the rows' notes, the cap's
 * words); `U` is named on the bar's own row (`U ±15 min`).
 */
export const BAR_KEY = [
  { cls: 'sl-cell sl-cell-s', words: 'holds' },
  { cls: 'sl-cell sl-cell-u', words: 'changes within ±U' },
  { cls: 'sl-cell sl-cell-b', words: 'lasts under 2U' },
] as const

export interface SandhiDataInput {
  s: SensitivityResult
  jdUt: number
  names: SandhiNames
  windowMin: WindowMin
  expanded: boolean
  /** `Times IST UTC+05:30` (kit/frames `timeCaption`). */
  axisCaption: string
  /** The engine's polar note (model `polarNote`). */
  polar: string | null
  /** The sunrise the vāra turns at, in words (`sunrise: Hindu geometric`). */
  varaBasis: string | null
  /** The other clocks (model `otherClocks`). */
  clocks: readonly OtherClock[]
  /** The vāra's civil note (model `varaCivilNote`): `before sunrise; civil Sunday`, or null. */
  varaCivil?: string | null
  /** The vāra's words for a stretch in no Vedic day (model `noVaraWords` of the engine's `SUNRISE_POLAR` note). */
  noVara?: NoValue
  /** BT1's record for the window (`off` where the chart's lists cover it, requests `windowNeeded`). */
  window: Layer<SensitivityWindow>
  /** BT5's readings at the window's ticks (`off` without a birth reading). */
  walls: Layer<WallAt>
  /** The birth's UTC offset, minutes east (`time.offsetMinutes`): a reading after a clock change carries its own. */
  offsetMinutes?: number | null
  /** The chart's own part name of a varga's Lagna at the birth (`vargas.charts[V].positions.As.deity`). */
  birthPart?: (v: VargaKey) => string | null
}

/** The caption's short form: without `Times `. */
export function captionShort(caption: string): string {
  return caption.replace(/^Times /, '')
}

export function sandhiData(p: SandhiDataInput): SandhiData & { rows: SandhiRow[]; readings: Reading[]; clock: SandhiClock } {
  const { s, names, windowMin } = p
  const rows = sandhiRows({ s, names, windowMin, expanded: p.expanded && s.lagnaComputed, polar: p.polar, varaBasis: p.varaBasis, varaCivil: p.varaCivil ?? null, ...(p.noVara ? { noVara: p.noVara } : {}), window: p.window, ...(p.birthPart ? { birthPart: p.birthPart } : {}) })
  const clock: SandhiClock = { ...names.clock, offsetMinutes: p.offsetMinutes ?? null }
  const readings = clockReadings(s, p.window.s === 'done' ? p.window.v : null, p.walls.s === 'done' ? [{ ms: tickOffsets(windowMin), wallMs: p.walls.v.wallMs }] : [])
  return {
    jdUt: p.jdUt,
    windowMin,
    rows,
    bar: barOf(s),
    uText: uTag(s, names.clock.numerals),
    keyLine: keyLine(s, names.num),
    barKey: BAR_KEY.map((k) => ({ ...k, words: names.num(k.words) })),
    axisCaption: names.num(p.axisCaption),
    axisCaptionShort: names.num(captionShort(p.axisCaption)),
    windowText: `Window ${windowWords(windowMin, names.clock.numerals)}`,
    windowShort: windowWords(windowMin, names.clock.numerals),
    windowLongest: `Window ${windowWords(120, names.clock.numerals)}`,
    ticks: tickLabels(s, windowMin, p.walls, readings, clock),
    uMs: s.uncertaintySec * 1000,
    bracket: bracketOf(rows, s.lagnaComputed),
    shared: sharedFlips(rows),
    unlistedTitle: names.num(windowFailedText(s)),
    clocks: p.clocks,
    num: names.num,
    readings,
    clock,
  }
}
