/**
 * Lanes (INSTRUMENTS §1.3, DESIGN §4.7 with A1; docs/spec/redesign/IK.md §6) for every F4/F5 instrument. A lane is a
 * row of segments over time: fills, boundaries at the engine's instants (each names the time frame, T-TIME), labels
 * at x = a + 3 (`Key` 600 10.5 over `yyyy-mm` 400 10; I4 raises DESIGN's 9.5 inside instruments), never an ellipsis.
 * The label ladder has three rungs (A1): key over date; the key alone, centred; fill only, named in the segment's
 * `<title>`. A lane whose median segment is under 2 px is a 1 px midline with `below resolution · zoom in`. Hysteresis
 * keeps a lane from flickering between forms at a threshold. The now pin and its knock-out chips are DESIGN §4.7's.
 * A lane draws only what lies in its time frame's window [t0, t1] (IK.md §6 "The window").
 */
import { PIN, nowPin, pinChipBox } from '../../shell/timeline'
import { strokePieces } from '../../model/wheel'
import { timeX, type TimeFrame } from './frames'
import { ASCENT, DESCENT, grow, type Box, type Data, type Layer, type SceneBuilder } from './scene'

export const LANE_KEY = { size: 10.5, weight: 600 } as const
export const LANE_DATE = { size: 10, weight: 400 } as const
/** A label starts 3 px after its segment's start and needs 2 px after its text (DESIGN §4.7 rules 5, 6). */
export const LABEL_LEAD_PX = 3
export const LABEL_TAIL_PX = 2
/** A lane turns to its midline when its median segment is under 2 px, and back only at 3 px (A1 hysteresis). */
export const MIDLINE_ENTER_PX = 2
export const MIDLINE_EXIT_PX = 3
/** A segment climbs back to a higher rung only with 1 px to spare (A1 hysteresis). */
export const RUNG_SPARE_PX = 1
/** A lane at least this tall sets key over date; a shorter one sets the key alone on its line. */
export const TWO_LINE_PX = 30
/** The clear gap between the key's em box and the date's below it. */
export const LINE_GAP_PX = 1
export const BELOW_RESOLUTION = 'below resolution · zoom in'
/** The midline's words where the lane is too narrow for BELOW_RESOLUTION; narrower still, the midline's `<title>` carries them. */
export const BELOW_RESOLUTION_SHORT = 'below resolution'

export type Rung = 'full' | 'key' | 'fill'
const RUNGS: readonly Rung[] = ['full', 'key', 'fill']

export interface LaneSegment {
  id: string
  /** Engine instants (JD UT), [start, end). */
  start: number
  end: number
  key: string
  /** `yyyy-mm` of its start. */
  date: string
  /** The `<title>`: names the period and its start (`Sūrya AD · from 2012-02-25`). */
  title: string
  /** The alternate fill (`--seg-b`), so neighbours read apart. */
  alt: boolean
  data?: Data
}

/** What a lane remembers between layouts (hysteresis): whether it was on its midline, and each segment's rung. */
export interface LaneMemory {
  midline: boolean
  rungs: Readonly<Record<string, Rung>>
}

export const NO_MEMORY: LaneMemory = { midline: false, rungs: {} }

type Measure = (text: string, size: number, weight: 400 | 500 | 600) => number

/** The median of a list (the lower middle for an even count). */
function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? s[Math.floor((s.length - 1) / 2)]! : 0
}

/** The room a rung needs in a segment of the lane. */
function need(r: Rung, seg: LaneSegment, twoLine: boolean, measure: Measure): number {
  const key = measure(seg.key, LANE_KEY.size, LANE_KEY.weight)
  if (r === 'fill') return 0
  if (r === 'key') return key + 2
  const date = twoLine ? measure(seg.date, LANE_DATE.size, LANE_DATE.weight) : 0
  return LABEL_LEAD_PX + Math.max(key, date) + LABEL_TAIL_PX
}

/** A segment's span on the lane, clipped to the window: [a, b] in px, or null when it lies wholly outside. */
export function visibleSpan(seg: LaneSegment, tf: TimeFrame): [number, number] | null {
  const a = Math.max(timeX(tf, seg.start), timeX(tf, tf.t0))
  const b = Math.min(timeX(tf, seg.end), timeX(tf, tf.t1))
  return b > a ? [a, b] : null
}

/**
 * The lane's form at a frame: midline or segments, and each segment's rung, with the hysteresis of A1 (`prev` is the
 * last form drawn, `NO_MEMORY` at first). Widths are visible widths (the segment clipped to the window); a segment
 * wholly outside the window has no rung, and a lane with none inside is not on its midline (it is empty).
 */
export function laneForm(segs: readonly LaneSegment[], tf: TimeFrame, twoLine: boolean, measure: Measure, prev: LaneMemory = NO_MEMORY): LaneMemory {
  const shown = segs.flatMap((seg) => {
    const span = visibleSpan(seg, tf)
    return span ? [{ seg, room: span[1] - span[0] }] : []
  })
  const med = median(shown.map((s) => s.room))
  const midline = shown.length > 0 && (prev.midline ? med < MIDLINE_EXIT_PX : med < MIDLINE_ENTER_PX)
  const rungs: Record<string, Rung> = {}
  shown.forEach(({ seg, room }) => {
    const was = prev.rungs[seg.id]
    const wasRank = was ? RUNGS.indexOf(was) : RUNGS.length
    rungs[seg.id] =
      RUNGS.find((r, rank) => {
        const spare = rank < wasRank && was !== undefined ? RUNG_SPARE_PX : 0
        return room >= need(r, seg, twoLine, measure) + spare
      }) ?? 'fill'
  })
  return { midline, rungs }
}

export interface LaneOptions {
  /** Its name in the scene (`lane-<id>`), the time frame it is drawn in and that frame's registered name. */
  id: string
  tf: TimeFrame
  frameName: string
  y: number
  h: number
  /** The now pin's x (its integer pixel), or null when now is outside the lane. */
  nowX: number | null
  memory: LaneMemory
  /**
   * The layer of the lane's fills, boundaries, outline and midline: `static` by default, `dynamic` for a lane that moves
   * with the instrument's state, over a base (IK.md §6). The now pin and the knock-out chips are dynamic in every case.
   */
  layer?: Layer
}

export interface LaneResult {
  memory: LaneMemory
  /** Segments drawn with the key alone, and with the fill alone (DESIGN §4.7 `keyOnly`; A1). */
  keyOnly: string[]
  fillOnly: string[]
  /** Labels on a knock-out chip. */
  chips: number
}

/**
 * Draws a lane: fills, boundaries (time-tagged), the lane outline, the now pin, knock-out chips and the labels by
 * rung; or, below resolution, the midline and its words. Paint order as DESIGN §4.7 rule 2. Only the window is drawn:
 * segments are clipped to it, and a lane with no segment in it draws its outline alone.
 */
export function drawLane(sb: SceneBuilder, segs: readonly LaneSegment[], o: LaneOptions): LaneResult {
  const twoLine = o.h >= TWO_LINE_PX
  const layer = o.layer ?? 'static'
  const form = laneForm(segs, o.tf, twoLine, sb.measure, o.memory)
  const xa = timeX(o.tf, o.tf.t0)
  const xb = timeX(o.tf, o.tf.t1)
  const mid = o.y + o.h / 2
  const capMid = (size: number): number => mid + (size * 0.727) / 2
  // key over date: the two em boxes, 1 px apart, centred in the lane
  const pairH = (ASCENT + DESCENT) * (LANE_KEY.size + LANE_DATE.size) + LINE_GAP_PX
  const keyBase = mid - pairH / 2 + ASCENT * LANE_KEY.size
  const dateBase = keyBase + DESCENT * LANE_KEY.size + LINE_GAP_PX + ASCENT * LANE_DATE.size
  if (form.midline) {
    // the longest words that fit after their 3 px lead with 2 px to spare; where none does, the midline's title says them
    const words = [BELOW_RESOLUTION, BELOW_RESOLUTION_SHORT].find((w) => LABEL_LEAD_PX + sb.measure(w, LANE_DATE.size, 400) + LABEL_TAIL_PX <= xb - xa)
    const avoid: Box[] = []
    if (words !== undefined) {
      const t = sb.text({ id: `${o.id}-below`, x: xa + LABEL_LEAD_PX, y: capMid(LANE_DATE.size), text: words, size: LANE_DATE.size, weight: 400, cls: 'inst-mid-t' })
      avoid.push(grow(t.box, 2))
    }
    for (const [p0, p1] of strokePieces([xa, mid], [xb, mid], avoid)) sb.line(layer, p0, p1, 'inst-mid', words === undefined ? { title: BELOW_RESOLUTION } : {})
    sb.count('laneMidlines')
    return { memory: form, keyOnly: [], fillOnly: [], chips: 0 }
  }
  const pin = o.nowX === null ? null : nowPin(o.nowX, o.y, o.y + o.h)
  const keyOnly: string[] = []
  const fillOnly: string[] = []
  const shown: LaneSegment[] = []
  const labels: { seg: LaneSegment; x: number; y: number; text: string; size: number; weight: 400 | 600; anchor: 'start' | 'middle'; cls: string }[] = []
  for (const seg of segs) {
    const span = visibleSpan(seg, o.tf)
    if (!span) continue
    shown.push(seg)
    const [a, b] = span
    const rung = form.rungs[seg.id] ?? 'fill'
    sb.rect(layer, a, o.y, b - a, o.h, seg.alt ? 'inst-seg-b' : 'inst-seg-a', { data: { id: seg.id, ...seg.data }, ...(rung === 'fill' ? { title: seg.title } : {}) })
    sb.count('laneSegments')
    if (rung === 'fill') {
      fillOnly.push(seg.id)
      continue
    }
    if (rung === 'key') {
      keyOnly.push(seg.id)
      labels.push({ seg, x: (a + b) / 2, y: capMid(LANE_KEY.size), text: seg.key, size: LANE_KEY.size, weight: 600, anchor: 'middle', cls: 'inst-lane-key' })
      continue
    }
    if (twoLine) {
      labels.push({ seg, x: a + LABEL_LEAD_PX, y: keyBase, text: seg.key, size: LANE_KEY.size, weight: 600, anchor: 'start', cls: 'inst-lane-key' })
      labels.push({ seg, x: a + LABEL_LEAD_PX, y: dateBase, text: seg.date, size: LANE_DATE.size, weight: 400, anchor: 'start', cls: 'inst-lane-date' })
    } else labels.push({ seg, x: a + LABEL_LEAD_PX, y: capMid(LANE_KEY.size), text: seg.key, size: LANE_KEY.size, weight: 600, anchor: 'start', cls: 'inst-lane-key' })
  }
  // boundaries inside the window (the lane's own ends are its outline), each at its engine instant
  for (const seg of shown) {
    const a = timeX(o.tf, seg.start)
    if (a > xa + 1e-9 && a < xb - 1e-9) sb.line(layer, [a, o.y], [a, o.y + o.h], 'inst-fu', { frame: { name: o.frameName, v: seg.start } })
  }
  sb.rect(layer, xa, o.y, xb - xa, o.h, 'inst-lane', { stroked: true })
  let chips = 0
  if (pin) {
    // registered by the outline `nowPin` draws: the stem PIN.over past the lane at both ends, the head PIN.head wide
    // (about the stem's centre) and PIN.headH tall at its top (IK.md §6), so a text that meets the head crosses the pin
    const top = o.y - PIN.over
    const cx = (pin.x0 + pin.x1) / 2
    const stem = { x0: pin.x0, x1: pin.x1, y0: top, y1: o.y + o.h + PIN.over }
    const head = { x0: cx - PIN.head / 2, x1: cx + PIN.head / 2, y0: top, y1: top + PIN.headH }
    sb.pin('dynamic', pin.d, stem, head, 'inst-now')
    sb.count('nowMarks')
  }
  for (const l of labels) {
    const w = sb.measure(l.text, l.size, l.weight)
    const x0 = l.anchor === 'middle' ? l.x - w / 2 : l.x
    const c = pinChipBox(pin, x0, l.y, w, l.size)
    let chip: Box | undefined
    if (c) {
      chip = { x0: c[0], y0: c[1], x1: c[2], y1: c[3] }
      sb.rect('dynamic', chip.x0, chip.y0, chip.x1 - chip.x0, chip.y1 - chip.y0, l.seg.alt ? 'inst-ko inst-seg-b' : 'inst-ko inst-seg-a')
      chips++
    }
    sb.text({ id: `${o.id}-${l.seg.id}-${l.cls}`, x: l.x, y: l.y, text: l.text, size: l.size, weight: l.weight, cls: l.cls, anchor: l.anchor, title: l.seg.title, ...(chip ? { chip } : {}) })
  }
  return { memory: form, keyOnly, fillOnly, chips }
}
