/**
 * The Sandhi Ladder's drawing data (IN-sandhi §3–§5): the model's rows with the bar, the axis, the key line and the
 * bracket, for `sandhiBase` and `sandhiState`. Pure; the host passes the names and the zone's caption.
 */
import type { SensitivityResult } from '@shared/types'
import { uncertaintyText, type ClockFormat } from '../../model/intakeView'
import type { BarCell, SandhiData } from './layout'
import { bracketOf, clockAt, keyLine, MS_PER_MIN, sandhiRows, sharedFlips, SHODASHA, uTag, uWithin, windowWords, type OtherClock, type SandhiNames, type SandhiRow, type WindowMin } from './model'

/** The axis's tick step per window, minutes (seven to nine labelled ticks). */
export const TICK_STEP_MIN: Readonly<Record<WindowMin, number>> = { 5: 1, 15: 5, 30: 10, 60: 20, 120: 30 }

/** The bar's cells in chart varga order, from the engine's statuses and counts (null beyond the polar limit). */
export function barOf(s: SensitivityResult): BarCell[] | null {
  if (!s.lagnaComputed) return null
  const uMs = s.uncertaintySec * 1000
  return SHODASHA.flatMap((v) => {
    const f = s.facts.find((x) => x.fact === 'lagna' && x.varga === v)
    return f ? [{ varga: v, status: f.status, count: f.changes === null ? null : f.changes.filter((c) => c.atMs > -uMs && c.atMs <= uMs).length }] : []
  })
}

/** A tick's words: the birthplace clock where the engine vouches for it, else the offset (`−30 min`). */
export function tickLabel(s: SensitivityResult, ms: number, fmt: ClockFormat): string {
  const seconds = s.birthWallMs !== null && s.birthWallMs % MS_PER_MIN !== 0
  const clock = clockAt(s, ms, fmt, seconds)
  if (clock !== null) return clock
  if (ms === 0) return 't₀'
  return uncertaintyText(Math.abs(ms) / 1000, fmt.numerals).replace('±', ms < 0 ? '−' : '+')
}

/** The bar's key in its own textures (IN-sandhi §4): the outlined cell, then the washed one, each with its words. */
export const BAR_KEY = [
  { cls: 'sl-cell sl-cell-u', words: 'flips within U' },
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
}

/** The caption's short form: without `Times `. */
export function captionShort(caption: string): string {
  return caption.replace(/^Times /, '')
}

export function sandhiData(p: SandhiDataInput): SandhiData & { rows: SandhiRow[] } {
  const { s, names, windowMin } = p
  const rows = sandhiRows({ s, names, windowMin, expanded: p.expanded && s.lagnaComputed, polar: p.polar, varaBasis: p.varaBasis })
  const wMs = windowMin * MS_PER_MIN
  const step = TICK_STEP_MIN[windowMin] * MS_PER_MIN
  const ticks: { ms: number; label: string }[] = []
  for (let ms = -wMs; ms <= wMs; ms += step) ticks.push({ ms, label: tickLabel(s, ms, names.clock) })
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
    ticks,
    uMs: s.uncertaintySec * 1000,
    bracket: bracketOf(rows, s.lagnaComputed),
    shared: sharedFlips(rows),
    unlistedTitle: `Changes beyond ${uWithin(s, names.clock.numerals)} are not listed yet`,
    clocks: p.clocks,
    num: names.num,
  }
}
