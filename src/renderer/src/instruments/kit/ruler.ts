/**
 * The F6 in-sign ruler (INSTRUMENTS §1.2; docs/spec/redesign/IK.md §6): 0–30° in sign, x = x0 + P·d/30. Ticks every
 * 5° (labelled every 10° by default, `0°`, `10°`, `20°`, `30°`, or every 5°), minor ticks every 1° where a degree is at least 4 px; every
 * tick names the ruler frame with its degree (T-ANG). A mark on the ruler is a tick at the engine's in-sign degree, or,
 * for a graha that moves 1′ or more over the day of an unknown birth time, the range between its day's edges (R-K).
 */
import { rulerX, type RulerFrame } from './frames'
import { isRange, type DayArc } from './ring'
import { ASCENT, type Layer, type SceneBuilder } from './scene'

export const RULER_TEXT_PX = 10
export const MINOR_MIN_PX = 4

/** The degrees between two labels of the ruler: every major tick, or every other one (the default). */
export type RulerLabelStep = 5 | 10

/** Draws the ruler's axis, ticks and degree labels from y (the axis) down; labels under the ticks, every `labelStep` degrees. */
export function ruler(sb: SceneBuilder, frameName: string, f: RulerFrame, y: number, labelStep: RulerLabelStep = 10): void {
  const minor = f.P / 30 >= MINOR_MIN_PX
  sb.line('static', [rulerX(f, 0), y], [rulerX(f, 30), y], 'inst-fr')
  for (let d = 0; d <= 30; d++) {
    const major = d % 5 === 0
    if (!major && !minor) continue
    const x = rulerX(f, d)
    sb.line('static', [x, y], [x, y + (major ? 6 : 3)], major ? 'inst-fr' : 'inst-fu', { frame: { name: frameName, v: d } })
    if (d % labelStep === 0) sb.text({ id: `ruler-${d}`, x, y: y + 6 + 2 + RULER_TEXT_PX * ASCENT, text: `${d}°`, size: RULER_TEXT_PX, weight: 400, cls: 'inst-tick-t', anchor: d === 0 ? 'start' : d === 30 ? 'end' : 'middle' })
  }
  sb.count('rulerTicks', minor ? 31 : 7)
}

/**
 * A graha's mark on the ruler from y0 to y1: a tick at its in-sign degree, or under an unknown birth time the band
 * between its day arc's in-sign edges and a tick at each (the arc given in in-sign degrees by the engine's day arc of
 * its varga degree, `unknownTime.vargaDegArcs`, or of its longitude within the sign). Drawn into `layer` (`dynamic`
 * for a mark that moves with the instrument's state, over a base; IK.md §6).
 */
export function rulerMark(sb: SceneBuilder, frameName: string, f: RulerFrame, deg: number, arc: DayArc | null, y0: number, y1: number, id: string, layer: Layer = 'static'): void {
  if (isRange(arc)) {
    // hi above 30: the range passes the part's end and goes on from 0 (VargaDegArc), so it is drawn in two pieces
    const pieces: [number, number][] = arc.hi <= 30 ? [[arc.lo, arc.hi]] : [[arc.lo, 30], [0, Math.min(arc.lo, arc.hi - 30)]]
    for (const [a, b] of pieces) sb.rect(layer, rulerX(f, a), y0, rulerX(f, b) - rulerX(f, a), y1 - y0, 'inst-cau', { data: { id, lo: arc.lo, hi: arc.hi } })
    for (const e of arc.hi - arc.lo >= 30 ? [] : [arc.lo, arc.hi <= 30 ? arc.hi : arc.hi - 30])
      sb.line(layer, [rulerX(f, e), y0], [rulerX(f, e), y1], 'inst-tk inst-tk-edge', { frame: { name: frameName, v: e }, data: { id } })
    sb.count('grahaRanges')
    return
  }
  const x = rulerX(f, deg)
  sb.line(layer, [x, y0], [x, y1], 'inst-tk', { frame: { name: frameName, v: deg }, data: { id } })
  sb.count('grahaTicks')
}
