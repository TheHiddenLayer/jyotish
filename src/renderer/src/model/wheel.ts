/**
 * Nakṣatra wheel geometry (display §9.5, plan-redesign §3.5): viewBox 0 0 400 400, centre (200, 200), drawn at 400 CSS px
 * or more so that ring text of 10 units is at least 10 px.
 */
import { NAKSHATRA_NAMES } from '@shared/constants'
import { sizeClass } from './chartScene'
import type { Pt } from './geometry'
import { MK_LEAD_BASE, MK_LEAD_SUP, baselineRise } from './layout'
import type { LabelMode } from './names'
import { TYPE_SCALE } from './tokens'

/**
 * The IAST short names of the 27 nakṣatras on the wheel's ring (display §9.5 "IAST short name at r = 150"), one rule
 * for the whole table (U5 QA #14): the name's first three letters with their diacritics; a Pūrva / Uttara name is P / U
 * and the first three letters of the rest. The table of display §2.3 has short forms in ASCII (`shortEn`) and
 * Devanagari (`shortHi`) only.
 */
export const NAK_SHORT_IAST: readonly string[] = [
  'Aśv', 'Bha', 'Kṛt', 'Roh', 'Mṛg', 'Ārd', 'Pun', 'Puṣ', 'Āśl', 'Mag', 'PPha', 'UPha', 'Has', 'Cit',
  'Svā', 'Viś', 'Anu', 'Jye', 'Mūl', 'PĀṣā', 'UĀṣā', 'Śra', 'Dha', 'Śat', 'PBhā', 'UBhā', 'Rev',
]

/**
 * A nakṣatra's ring label in the label mode: the IAST short (`NAK_SHORT_IAST`) in both Latin modes, as every nakṣatra
 * name is IAST in English mode too (model/names `sanskritMode`; the Overview writes `Aśvinī`, so the ring never says
 * `Ashw` beside it), else the Devanagari short.
 */
export function nakRingLabel(index0: number, mode: LabelMode): string {
  const n = NAKSHATRA_NAMES[index0]
  if (!n) return '?'
  return mode === 'hi' ? n.shortHi : (NAK_SHORT_IAST[index0] ?? n.shortEn)
}

export type WheelOrientation = 'aries-top' | 'lagna-left'
export type WheelDirection = 'anticlockwise' | 'clockwise'

export const WHEEL_C = 200
export const WHEEL_R = {
  signOuter: 190,
  signInner: 165,
  signLabel: 177.5,
  nakOuter: 165,
  nakInner: 135,
  nakLabel: 150,
  padaTickInner: 135,
  padaTickOuter: 141,
  /**
   * The dashed circle between the natal and the transit rings (U5 q1 #2: 91 left the natal band 33 px deep, where natal
   * Leo of the e2e sample, Ra and Ma on one tick, Ju and Sa, had no layout with every label's centre in Leo).
   */
  transitSep: 87,
  lagnaInner: 52,
} as const

/**
 * One graha ring's geometry (U5 w2r #2–#4). The ring is a band: every label's box stands between the radii `floor` (its
 * nearest corner) and `edge` (its farthest), inside its graha's sign. Each tick has one pointer, a straight line from
 * its exact point on `tick[1]` (the ring's outer circle) to its label: the first `tick[1] − tick[0]` px are the tick,
 * the rest its leader, so a label on its tick's radius reads as one radial line from the ring to the label.
 */
export interface RingGeom {
  edge: number
  floor: number
  tick: readonly [number, number]
  /**
   * The radius of strokes just inside the band's floor (the natal band's: the separator, and the transit ticks on it):
   * every label's box keeps STROKE_CLEAR of paper from it across and down, as from any stroke (`ringStrokes`), so a
   * corner at the floor on the diagonal stands no nearer a transit tick's end than its own pointer would.
   */
  inner?: number
  /** Degrees a label may stand from its tick before each further degree² costs (MAX_SHIFT_DEG when absent). */
  shift?: number
  /**
   * Limits the ring keeps wherever its sign allows (`candAt`, U5 q1 #6, q2 #2): a label more than `shift` degrees from
   * its tick, or at the end of a leader longer than `lead` px, costs per degree² and px² past them, steeply enough that
   * a label stands over its sign's boundary (its centre still SIGN_CLEAR_PX inside) rather than far past them.
   */
  cap?: { shift: number; lead: number }
  /**
   * The radius the Lagna line may withdraw to on the ladder's last rung (`Rung.yields`): the transit ring's separator,
   * so the line starts there and leaves the ring to its labels. Absent for the natal ring, where the line is the As
   * label's own mark and never withdraws.
   */
  yieldTo?: number
}
/** A ring's ticks are 4 px long (U5 q1 #2: 5 before; the px went to the natal band). */
export const TICK_LEN = 4
/** A transit label stands within 9° of its tick, on a leader of at most 25 px, as a rule (U5 q1 #6, q2 #2, q3 #2): a sign
 *  gives them up only where no layout of its labels keeps them with every centre 2 px inside (`layBest`). */
export const TRANSIT_SHIFT_CAP_DEG = 9
export const LEADER_CAP_PX = 25
/** Natal ring inside a separator at `sep`: ticks in from the nakṣatra ring (r 135); labels from 2 px outside the
 *  separator to 4 px inside the ticks' inner end (a band 38 px deep at the separator's own radius, 87). */
export function natalRing(sep: number): RingGeom {
  return { edge: WHEEL_R.nakInner - TICK_LEN - 4, floor: sep + 2, tick: [WHEEL_R.nakInner - TICK_LEN, WHEEL_R.nakInner], inner: sep }
}
/**
 * Transit ring inside a separator at `sep`: ticks in from the separator, as the natal ticks from the nakṣatra ring (U5
 * q1 #2: they stood 2 px inside it); labels from 4 px inside the ticks' inner end to r 12; a label stands within 8° of
 * its tick where it costs nothing more (U5 q1 #6: tKe stood 16° from Ketu, at the end of a 48 px leader), and within the
 * caps (TRANSIT_SHIFT_CAP_DEG, LEADER_CAP_PX) wherever a layout can. On the ladder's last rung the Lagna line withdraws
 * to the separator (`yieldTo`, `Rung.yields`).
 */
export function transitRing(sep: number): RingGeom {
  return { edge: sep - TICK_LEN - 4, floor: 12, tick: [sep - TICK_LEN, sep], shift: 8, cap: { shift: TRANSIT_SHIFT_CAP_DEG, lead: LEADER_CAP_PX }, yieldTo: sep }
}
export const NATAL_RING: RingGeom = natalRing(WHEEL_R.transitSep)
export const TRANSIT_RING: RingGeom = transitRing(WHEEL_R.transitSep)
/**
 * The separator's radii, shallowest first (U5 q2 #2): the natal band takes the first at which every natal label's
 * centre stands SIGN_CLEAR_PX inside its own sign with no fault (`placeNatalRing`), 6 px deeper at each step. The
 * deeper two are a last resort only (U5 q3 #1: moving it to 81 for the Chennai sample's natal Leo with the Lagna at the
 * left took 6 px from every transit sign, and the eclipse skies' crowded signs lost their centres for it): natal Leo is
 * solved in its own band instead, two labels one above another LABEL_LINE_GAP_PX apart (`tooClose`), and both samples
 * keep 87 in every orientation. The separator stays one circle (the transits stand inside it).
 */
export const SEPARATOR_RADII = [WHEEL_R.transitSep, WHEEL_R.transitSep - 6, WHEEL_R.transitSep - 12] as const

/** A label stands at most this far from its tick where its sign allows (U5 QA3 #11): each degree past it costs. */
export const MAX_SHIFT_DEG = 15

/** SVG angle in degrees (positive clockwise on screen) for a sidereal longitude (display §9.5). */
export function wheelTheta(lon: number, orientation: WheelOrientation, direction: WheelDirection, asc = 0): number {
  if (orientation === 'aries-top') return direction === 'anticlockwise' ? -90 - lon : -90 + lon
  return direction === 'anticlockwise' ? 180 - (lon - asc) : 180 + (lon - asc)
}

/**
 * Frame F2, Sun-locked (INSTRUMENTS §1.2): the SVG angle of a body whose elongation from the Sun is `e` degrees
 * (signedDiff(λ, λ☉), in [−180, 180)). The Sun is at the top (−90°); the zodiac turns as `wheelTheta` turns it, so a
 * body east of the Sun (e > 0) stands anticlockwise of it on an anticlockwise wheel and clockwise of it on a clockwise
 * one. The engine gives `e`; this only places it.
 */
export function sunTheta(e: number, direction: WheelDirection): number {
  return direction === 'anticlockwise' ? -90 - e : -90 + e
}

/**
 * Frame F3, count-from (INSTRUMENTS §1.2): the SVG angle of the centre of house or sign `k`, counted inclusively from
 * a reference (k = 1 is the reference itself, at the top, −90°), each step 30° the way the wheel turns. The count is
 * the engine's; this only places it.
 */
export function countTheta(k: number, direction: WheelDirection): number {
  return direction === 'anticlockwise' ? -90 - 30 * (k - 1) : -90 + 30 * (k - 1)
}

export function wheelPoint(lon: number, r: number, orientation: WheelOrientation, direction: WheelDirection, asc = 0): Pt {
  const t = (wheelTheta(lon, orientation, direction, asc) * Math.PI) / 180
  return [WHEEL_C + r * Math.cos(t), WHEEL_C + r * Math.sin(t)]
}

/** Annular sector path between longitudes lon0 → lon1 (lon1 > lon0) and radii rIn..rOut. */
export function sectorPath(lon0: number, lon1: number, rIn: number, rOut: number, o: WheelOrientation, d: WheelDirection, asc = 0): string {
  const p0 = wheelPoint(lon0, rOut, o, d, asc)
  const p1 = wheelPoint(lon1, rOut, o, d, asc)
  const p2 = wheelPoint(lon1, rIn, o, d, asc)
  const p3 = wheelPoint(lon0, rIn, o, d, asc)
  const large = lon1 - lon0 > 180 ? 1 : 0
  // Screen sweep direction: anticlockwise zodiac → decreasing SVG angle → sweep-flag 0.
  const sweepOut = d === 'anticlockwise' ? 0 : 1
  const sweepIn = 1 - sweepOut
  const f = (n: number): string => n.toFixed(3)
  return `M${f(p0[0])} ${f(p0[1])} A${rOut} ${rOut} 0 ${large} ${sweepOut} ${f(p1[0])} ${f(p1[1])} L${f(p2[0])} ${f(p2[1])} A${rIn} ${rIn} 0 ${large} ${sweepIn} ${f(p3[0])} ${f(p3[1])} Z`
}

export interface RingLabel<T> {
  item: T
  /** The true longitude (the tick stays here). */
  lon: number
  /** Displayed angle after spreading (degrees of longitude, 0 ≤ shownLon < 360). */
  shownLon: number
  /** The label moved more than 4° from its true angle (plan-redesign §3.5). The strokes draw a leader for any label
   *  that stands off its tick (`ringStrokes`); this flag marks the far-moved ones. */
  leader: boolean
}

/** Displacement beyond which a label counts as far moved (plan-redesign §3.5). */
export const LEADER_MIN_DEG = 4

const mod360 = (x: number): number => ((x % 360) + 360) % 360

/**
 * The ring cut at an obstacle (the Lagna line, U5 QA2 #12): labels stand only in [cut + lo, cut + hi] (degrees of
 * longitude after the cut), so none sits on the line and none spreads across it.
 */
export interface RingBounds {
  cut: number
  lo: number
  hi: number
}

/**
 * Spread labels on a ring (display §9.5, plan-redesign §3.5): centres keep at least `minSep` degrees apart, each
 * crowded run is centred on the mean of its true angles (so no label drifts further than its neighbours push it), and
 * the circle is cut at its widest gap, so a run across 0° Aries spreads like any other. Labels keep the ring's radius;
 * with n · minSep > 360 the spacing shrinks to 360 / n.
 */
export function spreadRingLabels<T>(items: readonly { item: T; lon: number }[], minSep = 9, bounds?: RingBounds): RingLabel<T>[] {
  const n = items.length
  if (n === 0) return []
  if (bounds) return spreadBounded(items, minSep, bounds)
  const sep = Math.min(minSep, 360 / n)
  const sorted = items.map((it) => ({ item: it.item, lon: mod360(it.lon) })).sort((a, b) => a.lon - b.lon)
  // Cut at the widest gap: the sequence starts after it, unrolled past 360.
  let cut = 0
  let widest = -1
  for (let k = 0; k < n; k++) {
    const a = sorted[k] as { lon: number }
    const b = sorted[(k + 1) % n] as { lon: number }
    const gap = k + 1 < n ? b.lon - a.lon : b.lon + 360 - a.lon
    if (gap > widest) {
      widest = gap
      cut = (k + 1) % n
    }
  }
  const seq = Array.from({ length: n }, (_, k) => {
    const s = sorted[(cut + k) % n] as { item: T; lon: number }
    return { item: s.item, lon: s.lon, u: cut + k >= n ? s.lon + 360 : s.lon }
  })
  // Merge runs: a cluster holds consecutive labels at `centre + (j − (m − 1)/2) · sep`.
  type Cl = { from: number; to: number; centre: number }
  const clusters: Cl[] = []
  for (let k = 0; k < n; k++) {
    clusters.push({ from: k, to: k, centre: (seq[k] as { u: number }).u })
    for (;;) {
      const last = clusters[clusters.length - 1] as Cl
      const prev = clusters[clusters.length - 2]
      if (!prev) break
      const prevEnd = prev.centre + ((prev.to - prev.from) / 2) * sep
      const lastStart = last.centre - ((last.to - last.from) / 2) * sep
      if (lastStart - prevEnd >= sep - 1e-9) break
      let sum = 0
      for (let j = prev.from; j <= last.to; j++) sum += (seq[j] as { u: number }).u
      clusters.splice(clusters.length - 2, 2, { from: prev.from, to: last.to, centre: sum / (last.to - prev.from + 1) })
    }
  }
  // The ends meet across the cut: one run round the whole ring.
  const first = clusters[0] as Cl
  const last = clusters[clusters.length - 1] as Cl
  if (clusters.length > 1 && first.centre - ((first.to - first.from) / 2) * sep + 360 - (last.centre + ((last.to - last.from) / 2) * sep) < sep - 1e-9) {
    let sum = 0
    for (const s of seq) sum += s.u
    clusters.splice(0, clusters.length, { from: 0, to: n - 1, centre: sum / n })
  }
  const out: RingLabel<T>[] = []
  for (const c of clusters) {
    const m = c.to - c.from + 1
    for (let j = 0; j < m; j++) {
      const s = seq[c.from + j] as { item: T; lon: number; u: number }
      const shown = c.centre + (j - (m - 1) / 2) * sep
      out.push({ item: s.item, lon: s.lon, shownLon: mod360(shown), leader: Math.abs(shown - s.u) > LEADER_MIN_DEG })
    }
  }
  return out
}

/**
 * The bounded spread (U5 QA2 #12): the ring is a line from `cut + lo` to `cut + hi`; each crowded run centres on the
 * mean of its true angles, clamped inside the bounds (a run pushed off a bound grows inward), with the spacing shrunk
 * to fit when the bounds cannot hold n · minSep.
 */
function spreadBounded<T>(items: readonly { item: T; lon: number }[], minSep: number, { cut, lo, hi }: RingBounds): RingLabel<T>[] {
  const n = items.length
  const span = Math.max(0, hi - lo)
  const sep = n > 1 ? Math.min(minSep, span / (n - 1)) : minSep
  const seq = items.map((it) => ({ item: it.item, lon: mod360(it.lon), u: mod360(it.lon - cut) })).sort((a, b) => a.u - b.u)
  type Cl = { from: number; to: number; centre: number }
  const place = (from: number, to: number): number => {
    let sum = 0
    for (let j = from; j <= to; j++) sum += (seq[j] as { u: number }).u
    const half = ((to - from) / 2) * sep
    return Math.min(Math.max(sum / (to - from + 1), lo + half), hi - half)
  }
  const clusters: Cl[] = []
  for (let k = 0; k < n; k++) {
    clusters.push({ from: k, to: k, centre: place(k, k) })
    for (;;) {
      const last = clusters[clusters.length - 1] as Cl
      const prev = clusters[clusters.length - 2]
      if (!prev) break
      const prevEnd = prev.centre + ((prev.to - prev.from) / 2) * sep
      const lastStart = last.centre - ((last.to - last.from) / 2) * sep
      if (lastStart - prevEnd >= sep - 1e-9) break
      clusters.splice(clusters.length - 2, 2, { from: prev.from, to: last.to, centre: place(prev.from, last.to) })
    }
  }
  const out: RingLabel<T>[] = []
  for (const c of clusters) {
    const m = c.to - c.from + 1
    for (let j = 0; j < m; j++) {
      const s = seq[c.from + j] as { item: T; lon: number; u: number }
      const shown = c.centre + (j - (m - 1) / 2) * sep
      out.push({ item: s.item, lon: s.lon, shownLon: mod360(cut + shown), leader: Math.abs(shown - s.u) > LEADER_MIN_DEG })
    }
  }
  return out
}

/** Roving focus over a ring (one tab stop, plan-redesign §3.5): the next index for an arrow, Home or End key. */
export function rovingIndex(key: string, current: number, count: number): number | null {
  if (count === 0) return null
  if (key === 'ArrowRight' || key === 'ArrowDown') return (current + 1) % count
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (current - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

export interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}

/**
 * The part [t0, t1] (segment parameter 0..1) of the segment p0 → p1 inside the box (Liang–Barsky), or null when the
 * segment misses it.
 */
export function clipToBox(p0: Pt, p1: Pt, b: Box): [number, number] | null {
  const dx = p1[0] - p0[0]
  const dy = p1[1] - p0[1]
  let t0 = 0
  let t1 = 1
  for (const [p, q] of [
    [-dx, p0[0] - b.x0],
    [dx, b.x1 - p0[0]],
    [-dy, p0[1] - b.y0],
    [dy, b.y1 - p0[1]],
  ] as const) {
    if (p === 0) {
      if (q < 0) return null
    } else {
      const r = q / p
      if (p < 0) t0 = Math.max(t0, r)
      else t1 = Math.min(t1, r)
    }
  }
  return t0 < t1 ? [t0, t1] : null
}

/**
 * The pieces of the segment p0 → p1 outside every box (Liang–Barsky clipping; DESIGN §4.7 rule 1: no stroke crosses
 * text). Each piece is [t0, t1] in segment parameter 0..1; a box the segment misses removes nothing.
 */
export function breakSegment(p0: Pt, p1: Pt, boxes: readonly Box[]): [number, number][] {
  const cuts: [number, number][] = []
  for (const b of boxes) {
    const c = clipToBox(p0, p1, b)
    if (c) cuts.push(c)
  }
  cuts.sort((a, b) => a[0] - b[0])
  const out: [number, number][] = []
  let at = 0
  for (const [a, b] of cuts) {
    if (a > at) out.push([at, a])
    at = Math.max(at, b)
  }
  if (at < 1) out.push([at, 1])
  return out
}

/** Half the height of a 10 px ring label about its centre (Inter's ascent + descent, 1.21 em, on the central baseline). */
export const LABEL_HALF_H = 6.05

/** The ring labels' type: 10 units in the 400-unit box drawn at 400 CSS px (I4: data text ≥ 10 px). */
export const RING_PX = 10

/**
 * How far the wheel's superscript R stands over its abbreviation's baseline (px). With the R at the 10 px floor its top
 * then stands 1.7 px over the abbreviation's cap line (1.7 + 0.727 · 10 − 0.727 · 10) and its box 7.75 px over the
 * label's centre; after the chart's 1 px lead it reads as a mark, not a letter of the name. The chart's own rise for a
 * 10 px token (SUP_RISE · 10, 3.86 px) would lift the box to 9.3 px over the centre (U5 q1 #7, measured with the 9 px R
 * in test/ui/wheel.test.ts): Chennai 1980's natal ring (Me, Ma, Ju, Sa retrograde) then no longer fits its 38 px band
 * with Aries at the top, and Delhi 2000's tMe of 2028-01-26 (Lagna at the left, clockwise) stands 9.55 px outside
 * Capricorn. U5 cohesion f3 raised the R to 10 px (SCOPE I4), 0.66 px wider and 0.73 px taller, and measured that tMe's
 * centre against the rise: −4.48 px at 1.4, −4.51 at 1.5 and 1.6, −4.32 at 1.7 and 1.8, then −8.55 at 1.9 and −8.56
 * at 2 (the 9 px R's 2 px rise), where the placement falls to its next arrangement. 1.7 keeps the better arrangement
 * with 0.2 px to spare before that cliff; every fault check holds and the pinned centres move as wheel.test.ts states.
 */
export const WHEEL_SUP_RISE = 1.7

/** Noto Sans Devanagari's headline over the baseline, per em (chartScene `fallbackInk`: 0.632 em, measured in Chromium). */
export const DEVA_HEADLINE = 0.632

/**
 * How far a Devanagari mark's headline stands over its name's, at least (px): the 2 px the charts keep between a
 * superscript व and its token's headline (chartScene `superscriptMarks`, issue U2-w2c-1). Letters joined along one
 * headline read as one word, so retrograde Saturn set at the Latin rise (1.7 px, or the suffix's 1 px) read as `शव`.
 */
export const DEVA_MARK_CLEAR = 2

/**
 * The rise of a Devanagari mark over its name's baseline: enough for its headline to stand DEVA_MARK_CLEAR over the
 * name's (both are set at 10 px, so the rise is that clearance), and never less than the Latin superscript's.
 */
export function devaMarkRise(markPx: number, namePx: number = RING_PX): number {
  return Math.max(WHEEL_SUP_RISE, DEVA_MARK_CLEAR - DEVA_HEADLINE * (markPx - namePx))
}

/** A ring label's retrograde marker, in the grammar of the chart beside the wheel (`wheelMarker`). */
export interface WheelMarker {
  /** Its size: the chart's marker size, at the 10 px floor at least (SCOPE I4). */
  px: number
  /** A superscript (the chart at M and up), else a suffix raised to the cap line (XS, S). */
  sup: boolean
  /** Space before it: the chart's MK_LEAD_SUP (1 px) before a superscript, none before a suffix. */
  lead: number
  /** How far its baseline stands over the abbreviation's. */
  rise: number
  /** How far a retrograde label's box reaches over its centre (its marker's line box, or the label's own). */
  top: number
}

/**
 * The retrograde marker in the chart's grammar for the size class of the chart beside the wheel (D26, DESIGN §4.1;
 * U5 cohesion #7, q1 #7): `chartEdge` is that chart's drawn edge (the Transit D1's `data-s`). At M and up the chart
 * writes `Me` with a superscript R after a 1 px lead, so the wheel does too (`WHEEL_SUP_RISE`); in XS and S a suffix
 * with no lead, raised until its capitals' top meets the abbreviation's (`baselineRise`: at least 1 px, so a suffix as
 * tall as its name still reads as a mark). Its size is the chart's, and never under the 10 px floor (SCOPE I4, DESIGN
 * §2.2 "Floor and steps", which supersedes the chart's 9 px markers at DPR 2, D26): the R beside a 10 px name is the
 * one data text the wheel drew under it (U5 cohesion f3). Where the chart's own marker is 10 px or more the two agree.
 * `deva`: the labels are Devanagari (`display.labels.script` 'hi', the mark व): a superscript in every class, as the
 * chart sets it (`superscriptMarks`), raised until its headline stands DEVA_MARK_CLEAR over its name's (`devaMarkRise`,
 * 2 px; U2 request: at the Latin rule the व's headline stood 1.7 px, or the suffix's 1 px, over its name's).
 */
export function wheelMarker(chartEdge: number, dpr: number, deva = false): WheelMarker {
  const z = sizeClass(chartEdge, dpr, deva)
  const px = Math.max(TYPE_SCALE['2xs'][0], z.mk)
  const rise = deva ? devaMarkRise(px) : z.superscript ? WHEEL_SUP_RISE : baselineRise(RING_PX, px)
  return { px, sup: z.superscript, lead: z.superscript ? MK_LEAD_SUP : MK_LEAD_BASE, rise, top: Math.max(LABEL_HALF_H, rise + px * (LABEL_HALF_H / RING_PX)) }
}

/** A placed ring label as the strokes see it: its centre, its drawn width and how far its ink rises above the centre. */
export interface LabelGeom {
  x: number
  y: number
  w: number
  /** Extent above the centre: LABEL_HALF_H, or more with a raised retrograde marker. */
  top: number
}

/** The label's text box grown by `pad` px on every side (pad 1 for the Lagna line's breaks, 2 for ticks and leaders). */
export function labelBox(l: LabelGeom, pad: number): Box {
  return { x0: l.x - l.w / 2 - pad, y0: l.y - l.top - pad, x1: l.x + l.w / 2 + pad, y1: l.y + LABEL_HALF_H + pad }
}

/** The clearance of ticks and leaders around text (DESIGN §4.7 rule 1, with air): 2 px. */
export const STROKE_CLEAR = 2

/** A piece shorter than this is not drawn (a stub would read as a speck, not a line). */
const MIN_PIECE = 1.5

const lerpPt = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/** The pieces of p0 → p1 outside every box, as point pairs, each at least 1.5 px long. */
export function strokePieces(p0: Pt, p1: Pt, boxes: readonly Box[]): [Pt, Pt][] {
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1])
  return breakSegment(p0, p1, boxes)
    .filter(([a, b]) => (b - a) * len >= MIN_PIECE)
    .map(([a, b]) => [lerpPt(p0, p1, a), lerpPt(p0, p1, b)])
}

/** Ticks closer than this merge into one (U5 QA #12): 2° of longitude, or 4 px of clear paper between two 1 px ticks
 *  (5 px centre to centre) at the tick's inner end. */
export const TICK_MERGE_DEG = 2
export const TICK_MIN_GAP_PX = 4
/** The tick's stroke width (`.wheel-tick`, transits.css). */
export const TICK_STROKE_PX = 1
/** Paper between two neighbouring labels along their ring (U5 QA2 #13: crowded labels stand apart). */
export const LABEL_GAP_PX = 6
/** Paper between the Lagna line and any label (U5 QA2 #12: the line is an obstacle, never a strike-through). */
export const LAGNA_CLEAR_PX = 3
/**
 * A pointer keeps this far (centre line to centre line: 1.5 px of paper between two 1 px strokes) from any other
 * graha's tick, so it never reads as that tick's; a pointer whose own tick stands nearer than that (two grahas either
 * side of a sign boundary, U5 cf2 #12) keeps at least that distance.
 */
export const FOREIGN_TICK_CLEAR_PX = 2.5
/** A pointer keeps this far from the Lagna line (centre line to centre line), so it never reads as joining it. */
export const LEADER_LAGNA_CLEAR_PX = 2.5

/** The sign (0 = Meṣa) a longitude falls in. */
const signOf = (lon: number): number => Math.floor(mod360(lon) / 30) % 12

/** Signed shortest turn a → b in degrees (−180, 180]. */
const turn = (a: number, b: number): number => {
  const x = mod360(b - a)
  return x > 180 ? x - 360 : x
}

export interface TickGroup<L> {
  /** The one tick's longitude: the mean of its members' true longitudes. */
  lon: number
  members: L[]
}

/**
 * A ring's ticks (U5 QA #12): every tick is at least 2° from the next and leaves 4 px of clear paper beside it (at its
 * inner end, radius `rInner`), so two ticks never read as one mark or as an '='. Grahas closer than that share one
 * tick at the mean of their true longitudes (the closest pair merges first, again until every gap is wide enough);
 * their labels stand side by side on the ring, each with its leader to the shared tick. With a `cut` (the Lagna line)
 * the ring is a line from the cut round to it again: no group spans the cut.
 *
 * Grahas in different signs never share a tick (U5 cf2 #12): the sign each stands in is the wheel's first fact, and a
 * shared tick at their mean would put one of them in the other's sign (tKe at Cn 29°51′ and tJu at Le 2°45′ read as a
 * Ke–Ju conjunction in Leo). Their ticks stand at their own longitudes, closer than the merging distance if need be.
 */
export function tickGroups<L extends { lon: number }>(labels: readonly L[], rInner: number, cut?: number): TickGroup<L>[] {
  const minDeg = Math.max(TICK_MERGE_DEG, ((TICK_MIN_GAP_PX + TICK_STROKE_PX) / rInner) * (180 / Math.PI))
  const base = cut ?? 0
  const u = (lon: number): number => mod360(lon - base)
  let gs: TickGroup<L>[] = [...labels].sort((a, b) => u(a.lon) - u(b.lon)).map((l) => ({ lon: mod360(l.lon), members: [l] }))
  const wrap = cut === undefined
  while (gs.length > 1) {
    let best = -1
    let bestGap = Infinity
    const last = wrap ? gs.length : gs.length - 1
    for (let k = 0; k < last; k++) {
      const next = gs[(k + 1) % gs.length] as TickGroup<L>
      const gap = mod360(next.lon - (gs[k] as TickGroup<L>).lon)
      if (new Set([...(gs[k] as TickGroup<L>).members, ...next.members].map((m) => signOf(m.lon))).size > 1) continue
      if (gap < bestGap) {
        bestGap = gap
        best = k
      }
    }
    if (best < 0 || bestGap >= minDeg - 1e-9) break
    const j = (best + 1) % gs.length
    const a = gs[best] as TickGroup<L>
    const b = gs[j] as TickGroup<L>
    const members = [...a.members, ...b.members]
    const lon = mod360(a.lon + members.reduce((sum, m) => sum + turn(a.lon, m.lon), 0) / members.length)
    gs = gs.filter((_, k) => k !== best && k !== j)
    gs.push({ lon, members })
    gs.sort((p, q) => u(p.lon) - u(q.lon))
  }
  return gs
}

/** The longitude whose ray leaves the centre at the screen point p (the inverse of `wheelPoint`'s angle). */
export function wheelLonAt(p: Pt, o: WheelOrientation, d: WheelDirection, asc = 0): number {
  const th = (Math.atan2(p[1] - WHEEL_C, p[0] - WHEEL_C) * 180) / Math.PI
  if (o === 'aries-top') return mod360(d === 'anticlockwise' ? -90 - th : th + 90)
  return mod360(d === 'anticlockwise' ? asc + 180 - th : th - 180 + asc)
}

const dirOf = (lon: number, o: WheelOrientation, d: WheelDirection, asc: number): Pt => {
  const t = (wheelTheta(lon, o, d, asc) * Math.PI) / 180
  return [Math.cos(t), Math.sin(t)]
}

/** A label box's corners about its centre (screen y down: `top` above the centre, LABEL_HALF_H below). */
const cornersOf = (w: number, top: number): Pt[] => [
  [-w / 2, -top],
  [w / 2, -top],
  [w / 2, LABEL_HALF_H],
  [-w / 2, LABEL_HALF_H],
]

/**
 * The centre radius, on the ray of unit direction `u`, at which a label of width `w` (its ink `top` above its centre)
 * reaches the radius `edge` with its farthest corner (U5 QA2 #13: one outer edge for the whole ring). Each corner c
 * reaches `edge` at r = −u·c + √((u·c)² − |c|² + edge²); the least of the four keeps every corner within it (exact:
 * on a ray near the horizontal the farthest corner is the taller side's, not the one on the ray's side).
 */
export function edgeCentreRadius(w: number, top: number, edge: number, u: Pt): number {
  let r = Infinity
  for (const [cx, cy] of cornersOf(w, top)) {
    const uc = u[0] * cx + u[1] * cy
    r = Math.min(r, -uc + Math.sqrt(Math.max(0, uc * uc - (cx * cx + cy * cy) + edge * edge)))
  }
  return r
}

/**
 * A label stands inside the sign of its graha (cohesion review: transit Sun at Sc 22°13′ stood astride the Sc / Sg
 * boundary, so it read as in Sagittarius; U5 w2r #2, #3: natal and transit boxes reached 3–9 px over a boundary). The
 * sign is the wheel's first fact: a label that reaches past a boundary names the wrong one. Every label's whole box
 * keeps SIGN_BOX_CLEAR_PX of paper from both boundary rays (`placeRing`); SIGN_CLEAR_PX is the centre's margin the
 * audits read beside it.
 */
export const SIGN_CLEAR_PX = 4
export const SIGN_BOX_CLEAR_PX = 1

/**
 * How far a placed label's centre stands inside the sign that holds its true longitude (px, across the nearer boundary
 * ray, at the centre's radius); negative when the centre stands in another sign.
 */
export function signCentreMarginPx(l: LabelGeom & { lon: number }, o: WheelOrientation, d: WheelDirection, asc: number): number {
  const at = wheelLonAt([l.x, l.y], o, d, asc)
  const s0 = Math.floor(mod360(l.lon) / 30) * 30
  const r = Math.hypot(l.x - WHEEL_C, l.y - WHEEL_C)
  const deg = Math.min(turn(s0, at), turn(at, s0 + 30))
  return r * Math.sin((Math.max(-90, Math.min(90, deg)) * Math.PI) / 180)
}

/** A box's corners. */
const boxCorners = (b: Box): Pt[] => [
  [b.x0, b.y0],
  [b.x1, b.y0],
  [b.x1, b.y1],
  [b.x0, b.y1],
]

/** The two boundary lines of the sign beginning at `s0`, each with the sign of `sideDist` that is inside the sign. */
interface SignLines {
  a: Pt
  sa: number
  b: Pt
  sb: number
}

function signLines(s0: number, o: WheelOrientation, d: WheelDirection, asc: number): SignLines {
  const side = (lon: number, s: 1 | -1): number => {
    const v = dirOf(lon, o, d, asc)
    const after = dirOf(lon + 1, o, d, asc)
    return Math.sign(v[0] * after[1] - v[1] * after[0]) * s
  }
  return { a: dirOf(s0, o, d, asc), sa: side(s0, 1), b: dirOf(s0 + 30, o, d, asc), sb: side(s0 + 30, -1) }
}

/**
 * How far a box stands inside a sign (px): the least distance of its corners from the sign's two boundary lines, on
 * the sign's side (the 30° sector is the meet of those two half-planes); negative when a corner reaches over a boundary.
 */
function linesMargin(b: Box, s: SignLines): number {
  let m = Infinity
  for (const x of [b.x0, b.x1])
    for (const y of [b.y0, b.y1]) {
      const p: Pt = [x, y]
      m = Math.min(m, sideDist(s.a, p, s.sa), sideDist(s.b, p, s.sb))
    }
  return m
}

function boxSignMargin(b: Box, s0: number, o: WheelOrientation, d: WheelDirection, asc: number): number {
  return linesMargin(b, signLines(s0, o, d, asc))
}

/**
 * How far a placed label's box stands inside the sign that holds its true longitude (px): the least distance of its
 * corners from the two boundary rays, on the sign's side; negative when a corner reaches over a boundary.
 */
export function signMarginPx(l: LabelGeom & { lon: number }, o: WheelOrientation, d: WheelDirection, asc: number): number {
  return boxSignMargin(labelBox(l, 0), Math.floor(mod360(l.lon) / 30) * 30, o, d, asc)
}

/** The signed distance of p from the line through the centre along u (positive on the side of increasing longitude). */
const sideDist = (u: Pt, p: Pt, sign: number): number => sign * (u[0] * (p[1] - WHEEL_C) - u[1] * (p[0] - WHEEL_C))

/** The paper between two axis-aligned boxes: the larger of their x and y gaps (negative when they overlap). */
export function boxGap(a: Box, b: Box): number {
  return Math.max(Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1), Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1))
}

/** Neighbouring labels on a ring never stand closer than this side by side (`ringFaults`; they are set 6 px apart). */
export const LABEL_BOX_GAP_PX = 4
/**
 * Labels one above another keep this much paper between their boxes (U5 q3 #1). A label's box runs the font's whole
 * line (12.1 px) and its ink stands about 2.4 px inside it at the top and at the bottom, so 1 px of paper is about 5.8 px
 * between the inks, as much as LABEL_BOX_GAP_PX leaves between two words side by side; a 4 px rule there cost the
 * crowded signs a whole line of room for paper no reader sees.
 */
export const LABEL_LINE_GAP_PX = 1

/** Two label boxes too close (`ringFaults`, `pairCost`): under LABEL_BOX_GAP_PX apart across and under
 *  LABEL_LINE_GAP_PX one above the other (less `slack`, px, of both). */
export function tooClose(a: Box, b: Box, slack = 1e-6): boolean {
  const gx = Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1)
  const gy = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1)
  return gx < LABEL_BOX_GAP_PX - slack && gy < LABEL_LINE_GAP_PX - slack
}

/** A label to place on a graha ring: its true longitude and its drawn size. */
export interface RingItem<T> {
  item: T
  lon: number
  w: number
  top: number
  /** Its width without its prefix (a transit's `t`), where it has one: the last rung of a crowded sign (`LADDER`). */
  bare?: number
}

/**
 * Why a label stands over its sign's boundary (`placeRing`), where it must: `none`, its sign has no place for it even
 * alone (a graha beside the Lagna line near the sign's first or last degree, the line 3 px off on one side and the
 * boundary on the other); `crowded`, its sign holds places for each of its labels but not for all of them together.
 */
export type SignRoom = 'none' | 'crowded'

export type PlacedLabel<T> = RingLabel<T> &
  LabelGeom & {
    /**
     * The row this label stands in when its tick is shared (`placeRing`): the grahas of one tick read as one label, side
     * by side ROW_GAP_PX apart (or one above another), with one pointer to the row. The same object for every member.
     */
    row?: LabelGeom
    /** Set only when the label's box reaches within SIGN_BOX_CLEAR_PX of its sign's boundary, or over it: why. */
    over?: SignRoom
    /**
     * The sign's group this label stands in (`LADDER` rung `group`), the same object for every member: its ticks'
     * longitudes, the bracket's ends (`lo`, `hi`) and the bracket point its one pointer starts from (`anchor`).
     */
    group?: GroupMark
    /** Set on the one member of a group's shape its pointer reaches (`pointedMember`); the others have none. */
    pointed?: true
    /** Set where the label is drawn without its prefix (`RingItem.bare`), its sign too crowded for it; `w` is then its bare width. */
    bare?: true
    /**
     * A group member's rank (`groupShapes`, `rankPack`): 0 the outermost, each rank's labels side by side across the
     * sign's ray in the order their ticks stand along the bracket, so the group reads rank by rank as its ticks stand;
     * none where the group stands out of that order (`freePack`, `rowPack`: the ladder's last rung).
     */
    rank?: number
    /**
     * Set on every label of a ring whose Lagna line withdrew to this radius (`Rung.yields`): the line starts there, so
     * the wheel draws it from there (`lagnaStart`) and every check measures the line as drawn.
     */
    lagnaFrom?: number
  }

/**
 * Where the Lagna line starts (its inner radius): WHEEL_R.lagnaInner, or the radius it withdrew to where a transit sign
 * stood on the ladder's last rung (`PlacedLabel.lagnaFrom`).
 */
export function lagnaStart(ring: readonly { lagnaFrom?: number }[]): number {
  for (const l of ring) if (l && l.lagnaFrom !== undefined) return l.lagnaFrom
  return WHEEL_R.lagnaInner
}

/** A sign's group as drawn (`PlacedLabel.group`, `ringStrokes`). */
export interface GroupMark {
  ticks: readonly number[]
  lo: number
  hi: number
  anchor: number
}

/** The space between the labels of one row (a shared tick's grahas): about a word space of the 10 px label face. */
export const ROW_GAP_PX = 3

/** The length of p → q inside the box (0 when it misses it). */
function insideLen(p: Pt, q: Pt, b: Box): number {
  const c = clipToBox(p, q, b)
  return c ? (c[1] - c[0]) * Math.hypot(q[0] - p[0], q[1] - p[1]) : 0
}

/** The distance between the segment p → q and the box (0 when they meet). */
function segBoxDist(p: Pt, q: Pt, b: Box): number {
  if (clipToBox(p, q, b)) return 0
  const toBox = (x: Pt): number => Math.hypot(Math.max(b.x0 - x[0], 0, x[0] - b.x1), Math.max(b.y0 - x[1], 0, x[1] - b.y1))
  return Math.min(...boxCorners(b).map((c) => distPtSeg(c, p, q)), toBox(p), toBox(q))
}

function segsCross(a: Pt, b: Pt, c: Pt, e: Pt): boolean {
  const or = (p: Pt, q: Pt, r: Pt): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  return or(a, b, c) * or(a, b, e) < -1e-9 && or(c, e, a) * or(c, e, b) < -1e-9
}

/** The distance between two segments (0 when they cross). */
function segSegDist(p: Pt, q: Pt, a: Pt, b: Pt): number {
  if (segsCross(p, q, a, b)) return 0
  return Math.min(distPtSeg(p, a, b), distPtSeg(q, a, b), distPtSeg(a, p, q), distPtSeg(b, p, q))
}

function distPtSeg(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
}

/** The distance from the wheel's centre to the nearest point of a box (which never holds the centre). */
const nearestR = (b: Box): number => Math.hypot(Math.max(b.x0 - WHEEL_C, 0, WHEEL_C - b.x1), Math.max(b.y0 - WHEEL_C, 0, WHEEL_C - b.y1))

/**
 * A tick's pointer (U5 w2r #4: leaders bent at the tick, ran along the ring in elbows, and two grahas of one tick drew
 * two leaders from it, a Y). One straight line from the tick's exact point to its label: its first
 * `tick[1] − tick[0]` px are the tick, the rest the leader, so the two never bend at their meeting.
 */
export interface Pointer {
  /** The exact point: the tick group's longitude on the ring's tick radius `tick[1]`. */
  p: Pt
  /** The tick's inner end: the tick is p → t, the leader t → e, on one line. */
  t: Pt
  /** Where the line stops: on its label's 2 px clearance (DESIGN §4.7 rule 1). */
  e: Pt
  /** Degrees between the line and the inward radius at p: 0 for a radial pointer. */
  slant: number
  /**
   * `radial`: in along the tick's own radius, which meets the label 2 px inside its ends; `straight`: where no place in
   * the label's sign puts it on that radius, straight at the corner of that inner box nearest the radius in angle.
   */
  kind: 'radial' | 'straight'
  /**
   * A sign's group (`LADDER`): the marks its pointer starts from, its ticks and its bracket (as chords), which other
   * pointers keep clear of as of any tick. A group's pointer starts on its bracket (p = t), not on a tick.
   */
  marks?: readonly (readonly [Pt, Pt])[]
}

/**
 * The pointer from a tick's exact point p to the label (or row) `gl`, its tick `tickLen` long; null when p stands in
 * the label's clearance or the label lies within the tick's own length. Radial where the tick's radius meets the label
 * 2 px inside its ends; else straight at the corner of that inner box nearest the radius in angle. With `ok` (U5
 * converge-2: the Lagna rule, `lagnaClear`), the first of those, then of the inner box's other corners nearest the
 * radius first, that keeps it: beside the Lagna line the corner nearest the radius drew a leader along the line, where
 * the label's nearer corner parts from it.
 */
export function pointerTo(p: Pt, gl: LabelGeom, tickLen: number, ok?: (ptr: Pointer) => boolean): Pointer | null {
  const L = Math.hypot(p[0] - WHEEL_C, p[1] - WHEEL_C) || 1
  const inward: Pt = [(WHEEL_C - p[0]) / L, (WHEEL_C - p[1]) / L]
  const inner: Box = { x0: gl.x - gl.w / 2 + STROKE_CLEAR, y0: gl.y - gl.top + STROKE_CLEAR, x1: gl.x + gl.w / 2 - STROKE_CLEAR, y1: gl.y + LABEL_HALF_H - STROKE_CLEAR }
  const dirs: { dir: Pt; kind: Pointer['kind']; cos: number }[] = []
  if (clipToBox(p, [WHEEL_C, WHEEL_C], inner)) dirs.push({ dir: inward, kind: 'radial', cos: 1 })
  // The directions from p to a box span the angles of two of its corners: the nearest to the radius is one of them.
  const corners = boxCorners(inner)
    .map((c) => {
      const v: Pt = [c[0] - p[0], c[1] - p[1]]
      const n = Math.hypot(v[0], v[1]) || 1
      return { dir: [v[0] / n, v[1] / n] as Pt, kind: 'straight' as const, cos: (v[0] * inward[0] + v[1] * inward[1]) / n }
    })
    .sort((a, b) => b.cos - a.cos)
  dirs.push(...(dirs.length && !ok ? [] : ok ? corners : corners.slice(0, 1)))
  for (const { dir, kind, cos } of dirs) {
    const far: Pt = [p[0] + dir[0] * 2 * L, p[1] + dir[1] * 2 * L]
    const c = clipToBox(p, far, labelBox(gl, STROKE_CLEAR))
    if (!c || c[0] * 2 * L < tickLen + MIN_PIECE) {
      if (ok) continue
      return null
    }
    const ptr: Pointer = {
      p,
      t: [p[0] + dir[0] * tickLen, p[1] + dir[1] * tickLen],
      e: lerpPt(p, far, c[0]),
      slant: kind === 'radial' ? 0 : (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI,
      kind,
    }
    if (!ok || ok(ptr)) return ptr
  }
  return null
}

/**
 * Two pointers of different ticks too close (U5 w2r #4: no shared stretch): they cross, or come within 1.5 px of each
 * other (or as close as their exact points stand, where those are nearer: two grahas either side of a sign boundary), or
 * one comes within FOREIGN_TICK_CLEAR_PX of the other's tick (or as near as its own point stands to that tick).
 */
function pointersMeet(a: Pointer, b: Pointer): boolean {
  if (segsCross(a.p, a.e, b.p, b.e)) return true
  if (segSegDist(a.p, a.e, b.p, b.e) < Math.min(1.5, Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1])) - 1e-6) return true
  if (segSegDist(a.p, a.e, b.p, b.t) < Math.min(FOREIGN_TICK_CLEAR_PX, distPtSeg(a.p, b.p, b.t)) - 1e-6) return true
  if (segSegDist(b.p, b.e, a.p, a.t) < Math.min(FOREIGN_TICK_CLEAR_PX, distPtSeg(b.p, a.p, a.t)) - 1e-6) return true
  // A group's ticks and bracket are its marks as a tick is: another pointer keeps as clear of them.
  for (const [x, y] of b.marks ?? []) if (segSegDist(a.p, a.e, x, y) < Math.min(FOREIGN_TICK_CLEAR_PX, distPtSeg(a.p, x, y)) - 1e-6) return true
  for (const [x, y] of a.marks ?? []) if (segSegDist(b.p, b.e, x, y) < Math.min(FOREIGN_TICK_CLEAR_PX, distPtSeg(b.p, x, y)) - 1e-6) return true
  return false
}

/**
 * A pointer keeps clear of the Lagna line (U5 converge-2: a transit graha within about 1.7° of the Lagna drew its pointer
 * along the saffron line under 1 px from it, so the line read as that graha's leader and hid it). Its tick stands at
 * its graha's own longitude, on the line when the graha is at the Lagna's degree; its leader may start there but leaves
 * the line at RAIL_DEG or more (as two leaders part before they read as rails) until LEADER_LAGNA_CLEAR_PX clear of it,
 * and stays clear: at s px along the leader its distance from the line is at least min(LEADER_LAGNA_CLEAR_PX, its
 * distance at the tick's end + s · sin RAIL_DEG). The least slack (px; negative: a breach). The distance to a segment
 * along a straight path is convex and the bound concave, so the slack is convex in s: a ternary search finds its least.
 */
export function lagnaSlack(ptr: Pointer, l0: Pt, l1: Pt): number {
  const len = Math.hypot(ptr.e[0] - ptr.t[0], ptr.e[1] - ptr.t[1])
  const d0 = distPtSeg(ptr.t, l0, l1)
  const k = Math.sin((RAIL_DEG * Math.PI) / 180)
  const f = (s: number): number => {
    const q = len > 0 ? s / len : 0
    return distPtSeg([ptr.t[0] + (ptr.e[0] - ptr.t[0]) * q, ptr.t[1] + (ptr.e[1] - ptr.t[1]) * q], l0, l1) - Math.min(LEADER_LAGNA_CLEAR_PX, d0 + s * k)
  }
  let a = 0
  let b = len
  for (let i = 0; i < 60 && b - a > 1e-4; i++) {
    const m1 = a + (b - a) / 3
    const m2 = b - (b - a) / 3
    if (f(m1) <= f(m2)) b = m2
    else a = m1
  }
  return Math.min(f(0), f(len), f((a + b) / 2))
}

/**
 * The least angle at which a leader crosses the Lagna line (degrees), where it must: its graha stands in the sliver
 * between the line and its sign's boundary, too narrow for its label (`Rung.cross`), so the label stands in its own sign
 * beyond the line, and the leader crosses it as one stroke crosses another, never running along it.
 */
export const LAGNA_CROSS_DEG = 45

/** The angle (degrees, 0–90) between a pointer's leader and the Lagna line. */
function lagnaAngle(ptr: Pointer, l0: Pt, l1: Pt): number {
  const a: Pt = [ptr.e[0] - ptr.t[0], ptr.e[1] - ptr.t[1]]
  const b: Pt = [l1[0] - l0[0], l1[1] - l0[1]]
  const n = Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]) || 1
  return (Math.asin(Math.min(1, Math.abs(a[0] * b[1] - a[1] * b[0]) / n)) * 180) / Math.PI
}

/**
 * How a pointer breaks the Lagna rules, or null: a leader that crosses the line does so at LAGNA_CROSS_DEG or more;
 * one that does not keeps `lagnaSlack` and runs beside it as a rail no more than RAIL_CAP_PX (`lagnaRail`).
 */
export function lagnaFault(ptr: Pointer, l0: Pt, l1: Pt): string | null {
  if (segsCross(ptr.t, ptr.e, l0, l1)) {
    const a = lagnaAngle(ptr, l0, l1)
    return a < LAGNA_CROSS_DEG - 1e-9 ? `crosses the Lagna line at ${a.toFixed(1)}°` : null
  }
  if (segSegDist(ptr.t, ptr.e, l0, l1) < LEADER_LAGNA_CLEAR_PX && lagnaSlack(ptr, l0, l1) < -1e-6) return `runs within ${LEADER_LAGNA_CLEAR_PX} px of the Lagna line`
  const rail = lagnaRail(ptr, l0, l1)
  return rail > RAIL_CAP_PX + 1e-6 ? `runs beside the Lagna line for ${rail.toFixed(1)} px` : null
}

/** The pointer keeps the Lagna rules (`lagnaFault`). */
const lagnaClear = (ptr: Pointer, l0: Pt, l1: Pt): boolean => lagnaFault(ptr, l0, l1) === null

/** A ring layout's faults (DESIGN §4.7 rules 1 and 8; U5 w2r #2–#4); see `ringFaults`. The Lagna line as drawn
 *  (`lagnaStart`: from where it starts, out to the nakṣatra ring). */
export function ringFaults<L extends LabelGeom & { row?: LabelGeom; lagnaFrom?: number }>(ring: readonly L[], s: Strokes<L>, lagna: number, o: WheelOrientation, d: WheelDirection, asc: number): string[] {
  return ringIssues(ring, s, lagna, o, d, asc).map((f) => f.text)
}

/** One fault of a ring layout (`ringIssues`): what it is, and the labels it concerns (their signs are where it lies). */
interface Issue<L> {
  text: string
  at: readonly L[]
}

/** `ringFaults` with the labels each fault concerns (`layBest` moves their signs up the ladder). */
function ringIssues<L extends LabelGeom & { row?: LabelGeom; lagnaFrom?: number }>(ring: readonly L[], s: Strokes<L>, lagna: number, o: WheelOrientation, d: WheelDirection, asc: number): Issue<L>[] {
  const out: Issue<L>[] = []
  const name = (l: L): string => ('item' in l ? String(l.item) : `(${l.x.toFixed(0)}, ${l.y.toFixed(0)})`)
  const l0 = wheelPoint(lagna, lagnaStart(ring), o, d, asc)
  const l1 = wheelPoint(lagna, WHEEL_R.nakInner, o, d, asc)
  for (const l of ring) if (segBoxDist(l0, l1, labelBox(l, 0)) < LAGNA_CLEAR_PX - 1e-6) out.push({ text: `label ${name(l)} within ${LAGNA_CLEAR_PX} px of the Lagna line`, at: [l] })
  // Two labels of one tick's shape (or of a sign's group) stand ROW_GAP_PX apart across, or their lines touching, by
  // design, and never closer (U5 f3: the check exempted them, so a packing that set two of them over each other passed);
  // the shape keeps its paper from every other label.
  const sameRow = (a: L, b: L): boolean => !!a.row && a.row === b.row
  for (let i = 0; i < ring.length; i++)
    for (let j = i + 1; j < ring.length; j++) {
      const a = labelBox(ring[i]!, 0)
      const b = labelBox(ring[j]!, 0)
      if (!sameRow(ring[i]!, ring[j]!)) {
        if (tooClose(a, b, 0.05)) out.push({ text: `labels ${name(ring[i]!)} and ${name(ring[j]!)} closer than ${LABEL_BOX_GAP_PX} px across and ${LABEL_LINE_GAP_PX} px down`, at: [ring[i]!, ring[j]!] })
      } else if (Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1) < ROW_GAP_PX - 0.05 && Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1) < -0.05)
        out.push({ text: `labels ${name(ring[i]!)} and ${name(ring[j]!)} of one shape closer than ${ROW_GAP_PX} px across with their lines overlapping`, at: [ring[i]!, ring[j]!] })
    }
  for (const t of s.ticks) {
    const who = t.members.map(name).join(', ')
    // One tick, one label: a shared tick's grahas stand as one row (U5 cf1 #13), and one pointer reaches it.
    if (t.members.length > 1 && !t.members.every((m) => !!m.row && m.row === t.members[0]!.row)) out.push({ text: `tick at ${t.lon.toFixed(1)} has its labels apart (${who})`, at: t.members })
    if (t.members.filter((m) => s.leaders.get(m)).length > 1) out.push({ text: `tick at ${t.lon.toFixed(1)} has more than one leader (${who})`, at: t.members })
    const ptr = t.pointer
    if (!ptr) {
      out.push({ text: `tick at ${t.lon.toFixed(1)} has no pointer (${who})`, at: t.members })
      continue
    }
    for (const m of ring) {
      const own = t.members.includes(m)
      if (insideLen(ptr.p, ptr.t, labelBox(m, STROKE_CLEAR - 1e-6)) > 1e-6) out.push({ text: `tick at ${t.lon.toFixed(1)} meets ${name(m)}`, at: [...t.members, m] })
      if (!own && insideLen(ptr.p, ptr.e, labelBox(m, 1 - 1e-6)) > 1e-6) out.push({ text: `pointer of ${who} meets ${name(m)}`, at: [...t.members, m] })
    }
    // A group's pointer leaves its bracket, never a tick's foot (`bracketAnchor`).
    if (t.bracket && t.pieces.some(([, foot]) => Math.hypot(ptr.p[0] - foot[0], ptr.p[1] - foot[1]) < BRACKET_TICK_CLEAR_PX - 0.05)) out.push({ text: `pointer of ${who} leaves its bracket within ${BRACKET_TICK_CLEAR_PX} px of a tick's foot`, at: t.members })
    // A graha at the Lagna's degree has its tick on the line: its leader leaves the line and keeps clear of it
    // (`lagnaSlack`), and never runs beside it as a rail (`lagnaRail`).
    const lf = lagnaFault(ptr, l0, l1)
    if (lf) out.push({ text: `pointer of ${who} ${lf}`, at: t.members })
  }
  for (let i = 0; i < s.ticks.length; i++)
    for (let j = i + 1; j < s.ticks.length; j++) {
      const a = s.ticks[i]!
      const b = s.ticks[j]!
      if (a.pointer && b.pointer && pointersMeet(a.pointer, b.pointer)) out.push({ text: `pointers of ${a.members.map(name).join(', ')} and ${b.members.map(name).join(', ')} cross or touch`, at: [...a.members, ...b.members] })
    }
  return out
}

/** The cost of a place or a pair that breaks a rule (`ringFaults`): above any sum of the others. */
const FAULT = 1e12
/** What a place costs (`placeRing`): per px in from the ring's outer edge; a pointer off the radius, and per degree² of
 *  its slant; per px between a radial pointer and its label's middle; a unit set as a column, not a row; per px the
 *  `As` stands off the Lagna line past its 3 px; per px of a box within 3 px of its sign's boundary; a box out of its
 *  sign (only where its sign cannot hold it), and per px² over, and per px² a label centre stands short of SIGN_CLEAR_PX
 *  inside it there; per degree² a label stands past its ring's `shift` from its tick; per px of leader past
 *  LEAD_FREE_PX; and, for two places together (`pairCost`), per px two leaders run as rails (`railOf`). U5 q1 #6: the
 *  slant was 6 per degree² and the leader free, so a label 16° from its tick at the end of a 48 px leader slanted 4°
 *  cost less than one 8° away on a 12 px leader slanted 20°; a long leader is what a reader cannot trace. */
const COST = { depth: 1, slant: 150, slant2: 1, offRay: 0.5, row: 0, col: 15, block: 25, group: 25, cross: 4000, asOff: 2, signAir: 4, outOfSign: 5000, over2: 400, shift2: 30, lead: 15, rail: 20, capShift: 3000, capLead: 150 } as const
/** A pointer's leader: its length past the tick. */
const leadLen = (p: Pointer): number => Math.hypot(p.e[0] - p.t[0], p.e[1] - p.t[1])
/** The leader every label on its tick's radius at the ring's edge has (the 4 px gap less the label's 2 px clearance), and a
 *  little more, free. */
const LEAD_FREE_PX = 4
/** The candidate grid: degrees of longitude, and px of depth; the fine pass round each unit's place. */
const GRID = { lam: 1, depth: 2, fineLam: 0.25, fineDepth: 0.5, fineSpanLam: 1, fineSpanDepth: 2 } as const

/** What `placeRing` places as one label: a graha alone, or a shared tick's grahas side by side (or one above another). */
interface Unit {
  /** The tick's longitude (a shared tick's mean), or the Lagna's for the tickless `As`. */
  lon: number
  tickless: boolean
  /** The sign its members stand in (0 = Meṣa): a tick never holds two (`tickGroups`). */
  sign: number
  shapes: Shape[]
  /** The tick's exact point (on `tick[1]`), the unit vector of its ray, and its sign's boundary lines. */
  p: Pt
  ray: Pt
  lines: SignLines
  /**
   * A sign's group (`LADDER` rung `group`): the longitudes of its ticks in order along the ring from the cut, the first
   * and the last (`lo`, `hi`: its bracket's ends), and its marks (the ticks and the bracket, `Pointer.marks`). Its
   * pointer starts on the bracket, at the longitude of the place nearest it within [lo, hi].
   */
  group?: { lo: number; hi: number; ticks: number[]; marks: [Pt, Pt][] }
  /** A unit on its sign's group rung: its members' sizes and longitudes, for the packed places (`rankPack`). */
  mem?: { k: number; w: number; top: number; lon: number }[]
}

/**
 * How a unit's members stand (`Shape.kind`): one row; one column; or a block two wide, its rows one above another (U5 q3
 * #1: four grahas of one tick in a row ran toward the wheel's centre and out of their sign, where the sector holds them
 * only two abreast).
 */
type ShapeKind = 'row' | 'col' | 'block' | 'group'

/** A unit's drawn shape: its box (width, extent above its centre), its members (indices), their centres and boxes about it. */
interface Shape {
  ks: number[]
  w: number
  top: number
  at: Pt[]
  /** Each member's own box about the shape's centre: a block's shorter row leaves paper beside it. */
  mb: Box[]
  kind: ShapeKind
  /** A group's shape: each member's rank (0 the outermost; `PlacedLabel.rank`). */
  rank?: number[]
}

/**
 * Members in rows, top to bottom: each row's members side by side, ROW_GAP_PX apart, on one baseline (in the order their
 * true points stand, left to right); each row's line on the last's (one tick's labels read as one group, `tooClose`), a
 * shorter row centred under the widest (`align` 0) or set to its left (−1) or right (1). One row is a row; rows of one
 * are a column. With a `lean` (px across per px down) each row is centred on a line of that slope instead, so a group's
 * rows follow its sign's ray (`groupShapes`): a stair down a diagonal sector, never a block across it.
 */
function gridShape(items: readonly { w: number; top: number }[], rows: readonly (readonly number[])[], kind: ShapeKind, align: -1 | 0 | 1 = 0, lean = 0): Shape {
  const rs = rows.map((ks) => {
    const ms = ks.map((k) => items[k]!)
    return { ks, ms, w: ms.reduce((a, m) => a + m.w, 0) + ROW_GAP_PX * (ms.length - 1), top: Math.max(...ms.map((m) => m.top)) }
  })
  const wMax = Math.max(...rs.map((r) => r.w))
  const top = rs.reduce((a, r) => a + r.top + LABEL_HALF_H, 0) - LABEL_HALF_H
  const ks: number[] = []
  const at: Pt[] = []
  const mb: Box[] = []
  let y0 = -top
  for (const r of rs) {
    const y = y0 + r.top
    let x0 = lean ? lean * y - r.w / 2 : -wMax / 2 + ((wMax - r.w) / 2) * (1 + align)
    r.ms.forEach((m, j) => {
      const x = x0 + m.w / 2
      ks.push(r.ks[j]!)
      at.push([x, y])
      mb.push({ x0: x - m.w / 2, y0: y - m.top, x1: x + m.w / 2, y1: y + LABEL_HALF_H })
      x0 += m.w + ROW_GAP_PX
    })
    y0 += r.top + LABEL_HALF_H
  }
  // Centre the shape's box on its origin across (a lean moves its rows off the widest row's middle).
  const lo = Math.min(...mb.map((b) => b.x0))
  const hi = Math.max(...mb.map((b) => b.x1))
  const dx = -(lo + hi) / 2
  return { ks, w: hi - lo, top, at: at.map(([x, y]) => [x + dx, y]), mb: mb.map((b) => ({ x0: b.x0 + dx, y0: b.y0, x1: b.x1 + dx, y1: b.y1 })), kind }
}

/** The ways to cut n into parts of at most `max`, largest first (n ≤ 9: at most 12 here). */
function partitions(n: number, max: number): number[][] {
  if (n === 0) return [[]]
  const out: number[][] = []
  for (let k = Math.min(n, max); k >= 1; k--) for (const rest of partitions(n - k, k)) out.push([k, ...rest])
  return out
}

/**
 * The shapes of a sign's group (`LADDER` rung `group`, U5 converge-2). Its labels are ordered as their ticks stand across
 * the sign's ray, read across the page (left to right where the ray runs nearer up the page, else top to bottom), so the
 * k-th label is the k-th tick along the bracket. They stand in ranks along the ray (`rankShape`), the outermost first,
 * each rank's labels side by side across it: every way of cutting the labels into ranks of at most three, the outer
 * ranks holding more (the sector widens outward).
 */
function groupShapes(items: readonly { w: number; top: number; lon: number }[], ks: readonly number[], pt: (k: number) => Pt, v: Pt): Shape[] {
  let n: Pt = [-v[1], v[0]]
  if (Math.abs(v[1]) >= Math.abs(v[0]) ? n[0] < 0 : n[1] < 0) n = [-n[0], -n[1]]
  const across = (k: number): number => pt(k)[0] * n[0] + pt(k)[1] * n[1]
  const order = [...ks].sort((a, b) => across(a) - across(b) || items[a]!.lon - items[b]!.lon)
  return partitions(order.length, 3).map((parts) => {
    let at = 0
    return rankShape(
      items,
      parts.map((k) => order.slice(at, (at += k))),
      v,
      n,
    )
  })
}

/**
 * A group's labels in ranks along the ray `v` (outward), the first rank outermost (U5 converge-2): a rank's labels
 * stand side by side along `n` (across the ray), each the least step from the last that clears it (ROW_GAP_PX across
 * the page, or its line one above or below), so on a diagonal ray they stand as a stair; each rank stands the least
 * step inward from the last at which no label meets one before it. Every label's centre stands on the ray or beside it
 * by its rank's half-width, so each keeps its centre inside the sector where the sector is wide enough for its rank.
 */
function rankShape(items: readonly { w: number; top: number }[], ranks: readonly (readonly number[])[], v: Pt, n: Pt): Shape {
  const boxAt = (k: number, x: number, y: number): Box => ({ x0: x - items[k]!.w / 2, y0: y - items[k]!.top, x1: x + items[k]!.w / 2, y1: y + LABEL_HALF_H })
  const clash = (a: Box, b: Box): boolean => Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1) < ROW_GAP_PX - 1e-9 && Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1) < -1e-9
  // The least step along n from label a to the next, b: clear across the page, or one line above or below.
  const step = (a: number, b: number): number => {
    const byX = Math.abs(n[0]) > 1e-9 ? ((items[a]!.w + items[b]!.w) / 2 + ROW_GAP_PX) / Math.abs(n[0]) : Infinity
    const byY = Math.abs(n[1]) > 1e-9 ? (n[1] > 0 ? LABEL_HALF_H + items[b]!.top : LABEL_HALF_H + items[a]!.top) / Math.abs(n[1]) : Infinity
    return Math.min(byX, byY)
  }
  const placed: { k: number; x: number; y: number; b: Box; rank: number }[] = []
  let s = 0
  for (const [ri, rank] of ranks.entries()) {
    const c = [0]
    for (let j = 1; j < rank.length; j++) c.push(c[j - 1]! + step(rank[j - 1]!, rank[j]!))
    const mid = (c[0]! + c[c.length - 1]!) / 2
    const at = (sv: number): { k: number; x: number; y: number; b: Box; rank: number }[] =>
      rank.map((k, j) => {
        const x = -sv * v[0] + (c[j]! - mid) * n[0]
        const y = -sv * v[1] + (c[j]! - mid) * n[1]
        return { k, x, y, b: boxAt(k, x, y), rank: ri }
      })
    let here = at(s)
    while (s < 400 && here.some((p) => placed.some((q) => clash(p.b, q.b)))) here = at((s += 0.25))
    placed.push(...here)
  }
  const x0 = Math.min(...placed.map((p) => p.b.x0))
  const x1 = Math.max(...placed.map((p) => p.b.x1))
  const y0 = Math.min(...placed.map((p) => p.b.y0))
  const y1 = Math.max(...placed.map((p) => p.b.y1))
  // The origin: the box's middle across, LABEL_HALF_H over its foot (the Shape convention).
  const ox = (x0 + x1) / 2
  const oy = y1 - LABEL_HALF_H
  return {
    ks: placed.map((p) => p.k),
    w: x1 - x0,
    top: oy - y0,
    at: placed.map((p): Pt => [p.x - ox, p.y - oy]),
    mb: placed.map((p) => ({ x0: p.b.x0 - ox, y0: p.b.y0 - oy, x1: p.b.x1 - ox, y1: p.b.y1 - oy })),
    kind: 'group',
    rank: placed.map((p) => p.rank),
  }
}

/**
 * The centre radius, on the ray of unit direction `u`, at which a shape's farthest label corner reaches the radius
 * `edge` (`edgeCentreRadius` over its members' own corners: a block's or a stair's empty corner is no label).
 */
function shapeEdgeRadius(sh: Shape, edge: number, u: Pt): number {
  if (sh.mb.length === 1) return edgeCentreRadius(sh.w, sh.top, edge, u)
  let r = Infinity
  for (const b of sh.mb)
    for (const [cx, cy] of boxCorners(b)) {
      const uc = u[0] * cx + u[1] * cy
      r = Math.min(r, -uc + Math.sqrt(Math.max(0, uc * uc - (cx * cx + cy * cy) + edge * edge)))
    }
  return r
}

/**
 * The shapes a tick's members may take (U5 q3 #1): a row (left to right as their points stand) and a column (top to
 * bottom); three or more also as blocks two wide (`candAt` keeps a row or column of three or more to its own ray). A
 * block's rows pair the members top to bottom as their points stand, or widest with widest (so the narrower pair takes
 * the narrower end of the sector), either way up, an odd member alone in the first row or the last, each shorter row at
 * the left, middle or right.
 */
function shapesFor(items: readonly { w: number; top: number; lon: number }[], ks: readonly number[], pt: (k: number) => Pt): Shape[] {
  if (ks.length === 1) return [gridShape(items, [ks], 'row')]
  const byX = (xs: readonly number[]): number[] => [...xs].sort((a, b) => pt(a)[0] - pt(b)[0] || items[a]!.lon - items[b]!.lon)
  const byY = [...ks].sort((a, b) => pt(a)[1] - pt(b)[1] || items[a]!.lon - items[b]!.lon)
  const out = [gridShape(items, [byX(ks)], 'row'), gridShape(items, byY.map((k) => [k]), 'col')]
  if (ks.length < 3) return out
  const pairs = (xs: readonly number[]): number[][] => Array.from({ length: Math.ceil(xs.length / 2) }, (_, i) => byX(xs.slice(2 * i, 2 * i + 2)))
  const byW = [...ks].sort((a, b) => items[b]!.w - items[a]!.w || items[a]!.lon - items[b]!.lon)
  const seen = new Set<string>()
  const add = (rows: number[][], align: -1 | 0 | 1): void => {
    const key = `${rows.map((r) => r.join(',')).join('/')} ${align}`
    if (seen.has(key)) return
    seen.add(key)
    out.push(gridShape(items, rows, 'block', align))
  }
  for (const order of [byY, byW, [...byW].reverse()])
    for (const align of [-1, 0, 1] as const) {
      add(pairs(order), align)
      if (ks.length % 2) add([[order[0]!], ...pairs(order.slice(1))], align)
    }
  return out
}

/** One place for a unit: its box, its pointer, and what it costs alone. */
interface Cand {
  sh: Shape
  g: LabelGeom
  box: Box
  /** The box grown by 1 px: what other pointers keep out of. */
  hit: Box
  ptr: Pointer | null
  /** The pointer's bounding box. */
  pb: Box | null
  lam: number
  depth: number
  cost: number
  /** Its sign keeps the rail rule (`Rules.rails`): with another such place, leaders running as rails over RAIL_CAP_PX
   *  are a fault (`pairCost`). */
  rails: boolean
  /** A group's bracket point the pointer starts from (its longitude), for the output (`PlacedLabel.group`). */
  anchor?: number
  /** How far the place stands from its tick, its bracket, or (beyond the Lagna line) the line, in degrees (`candAt`). */
  shift: number
  /** A group's shape: the member (index into its shape) its pointer reaches (`pointedMember`). */
  pointed?: number
  /** Each member's own box (a shape of more than one label): what other labels keep their paper from (`pairCost`). */
  mbox?: Box[]
}

interface RingCtx {
  g: RingGeom
  o: WheelOrientation
  d: WheelDirection
  asc: number
  lagna: number
  l0: Pt
  l1: Pt
  rules: Rules
  /** The band a sign's labels stand in (`wideBand`). */
  band: (sign: number) => { edge: number; floor: number }
  /** A sign whose group may stand in any order (`Rung.order` off): `freePack`'s packings join `rankPack`'s. */
  free: (sign: number) => boolean
}

/**
 * The rules a layout keeps, sign by sign (`layBest`, the rung's `LADDER` entry): how far inside its sign every label's
 * centre must stand (px, never below 0: a centre is always inside its own sign; the shortfall from SIGN_CLEAR_PX costs);
 * whether the ring's caps (`RingGeom.cap`) and the rail rule (RAIL_CAP_PX) hold (on every rung, for a ring with caps);
 * and whether a label may stand beyond the Lagna line in its own sign.
 */
interface Rules {
  centre: (sign: number) => number
  caps: (sign: number) => boolean
  rails: (sign: number) => boolean
  cross: (sign: number) => boolean
}

/** How far each of a shape's label boxes, the shape centred at `gl`, stands inside a sign (the least; `linesMargin`). */
function shapeMargin(sh: Shape, gl: { x: number; y: number }, lines: SignLines): number {
  let m = Infinity
  for (const b of sh.mb) m = Math.min(m, linesMargin({ x0: gl.x + b.x0, y0: gl.y + b.y0, x1: gl.x + b.x1, y1: gl.y + b.y1 }, lines))
  return m
}

/** The distance from p to a member box `b` of a shape centred at `gl` (0 inside it). */
const memberDist = (p: Pt, b: Box, gl: { x: number; y: number }): number => Math.hypot(Math.max(gl.x + b.x0 - p[0], 0, p[0] - gl.x - b.x1), Math.max(gl.y + b.y0 - p[1], 0, p[1] - gl.y - b.y1))

/**
 * How far the centre of each of a unit's labels, its shape centred at `gl`, stands inside the unit's sign (the least).
 * The centre of the label's drawn box (U5 converge-2 polish: a retrograde label's raised marker lifts its box 0.85 px
 * over its text anchor, and the anchor stood inside a sign whose boundary the box's centre had crossed).
 */
function centresMargin(u: Unit, sh: Shape, gl: { x: number; y: number }): number {
  let m = Infinity
  for (const b of sh.mb) {
    const p: Pt = [gl.x + (b.x0 + b.x1) / 2, gl.y + (b.y0 + b.y1) / 2]
    m = Math.min(m, sideDist(u.lines.a, p, u.lines.sa), sideDist(u.lines.b, p, u.lines.sb))
  }
  return m
}

/** A shape's member boxes about the place `gl` (absolute). */
const memberBoxes = (sh: Shape, gl: { x: number; y: number }): Box[] => sh.mb.map((b) => ({ x0: gl.x + b.x0, y0: gl.y + b.y0, x1: gl.x + b.x1, y1: gl.y + b.y1 }))

/** A shape's members about the place `gl` as label geometry (absolute): each member's text centre, width and top. */
const memberGeoms = (sh: Shape, gl: { x: number; y: number }): LabelGeom[] => sh.mb.map((b, j) => ({ x: gl.x + sh.at[j]![0], y: gl.y + sh.at[j]![1], w: b.x1 - b.x0, top: sh.at[j]![1] - b.y0 }))

/**
 * The member of a group's shape its pointer reaches (U5 converge-2): the one whose box stands nearest the pointer's start
 * (the first such in the shape's order), so one short pointer leads from the bracket to the group, not into its middle.
 */
export function pointedMember(ms: readonly LabelGeom[], from: Pt): number {
  let best = 0
  let bd = Infinity
  ms.forEach((m, j) => {
    const b = labelBox(m, 0)
    const dd = Math.hypot(Math.max(b.x0 - from[0], 0, from[0] - b.x1), Math.max(b.y0 - from[1], 0, from[1] - b.y1))
    if (dd < bd - 1e-9) {
      bd = dd
      best = j
    }
  })
  return best
}

/** The bounding box of segments. */
function segsBox(segs: readonly (readonly [Pt, Pt])[]): Box {
  const b: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (const sg of segs)
    for (const q of sg) {
      b.x0 = Math.min(b.x0, q[0])
      b.y0 = Math.min(b.y0, q[1])
      b.x1 = Math.max(b.x1, q[0])
      b.y1 = Math.max(b.y1, q[1])
    }
  return b
}

/**
 * A group's bracket point for a place on the ray at `lam`: the longitude within its span [lo, hi] nearest `lam`, and how
 * far (degrees) `lam` stands outside the span (0 inside it).
 */
function groupAnchor(gr: NonNullable<Unit['group']>, lam: number): { anchor: number; shift: number } {
  const span = mod360(gr.hi - gr.lo)
  const x = turn(gr.lo, lam)
  const a = Math.min(Math.max(x, 0), span)
  return { anchor: mod360(gr.lo + a), shift: Math.abs(x - a) }
}

/**
 * How far along a group's bracket its pointer starts from every tick's foot (px): a pointer from a tick's foot reads as
 * that tick bent (U5 f2: from the bracket point at a member's longitude, or at the bracket's end, it started there). The
 * ticks of a group stand TICK_MIN_GAP_PX of clear paper apart or more (`tickGroups`), so the bracket always has such
 * a point between two.
 */
export const BRACKET_TICK_CLEAR_PX = 2

/**
 * The bracket point a group's pointer starts from, for a place on the ray at `lam`: the point of the span nearest it
 * (`groupAnchor`) that stands BRACKET_TICK_CLEAR_PX along the bracket (at radius `r`) from every tick's foot.
 */
function bracketAnchor(gr: NonNullable<Unit['group']>, lam: number, r: number): number {
  const span = mod360(gr.hi - gr.lo)
  const clr = (BRACKET_TICK_CLEAR_PX / r) * (180 / Math.PI)
  const x = Math.min(Math.max(turn(gr.lo, lam), 0), span)
  const ts = gr.ticks.map((t) => mod360(t - gr.lo)).sort((a, b) => a - b)
  let best = span / 2
  let gap = Infinity
  for (let i = 0; i + 1 < ts.length; i++) {
    const a = ts[i]! + clr
    const b = ts[i + 1]! - clr
    if (b < a) continue
    const y = Math.min(Math.max(x, a), b)
    if (Math.abs(y - x) < gap) {
      best = y
      gap = Math.abs(y - x)
    }
  }
  return mod360(gr.lo + best)
}

/**
 * A label pressed against the Lagna line (U5 converge-2): its box within LAGNA_CLEAR_PX + 1 px of the line (`lg`), its
 * tick on the line's side of it. It stands as near its tick as the line allows, so the ring's shift cap does not bind
 * it (its lead cap does): tJu at 345.73° with the Lagna at 346.20° (Aries at the top, anticlockwise) clears the line
 * 3 px off only 9.7° from its tick on its own side and 9.8° from the line beyond it, past the 9° cap either way.
 */
export function lagnaBound(lg: number, lam: number, tick: number, lagna: number): boolean {
  return lg < LAGNA_CLEAR_PX + 1 && Math.sign(turn(lam, tick)) === Math.sign(turn(lam, lagna))
}

/**
 * The unit's place with its centre on the ray at `lam` and its farthest corner `depth` px inside the ring's edge; null
 * when that breaks a rule of its own: out of the band, out of its sign unless `spill`, on the Lagna line or across it,
 * a centre short of SIGN_CLEAR_PX inside its sign, past its caps (a transit), a leader along the Lagna line
 * (`lagnaClear`), or a row or column of three or more across its own ray. A group's pointer starts on its bracket, at
 * the point of its span nearest the place (`groupAnchor`); its shift is the place's distance from the span.
 */
function candAt(u: Unit, sh: Shape, lam: number, v: Pt, rc: number, depth: number, cx: RingCtx, spill: boolean): Cand | 'deep' | null {
  const { g, lagna } = cx
  // U5 q3 #1: a row of three or more runs along its ray only where the ray runs nearer across the page than up it (a
  // column, nearer up it); else it reaches across the sector, toward the centre, into the next sign. Blocks and a
  // group's shapes (laid out for their sign's ray, `groupShapes`) stand anywhere.
  if ((sh.kind === 'row' || sh.kind === 'col') && sh.ks.length >= 3 && (sh.kind === 'row') !== Math.abs(v[0]) >= Math.abs(v[1])) return null
  const gl: LabelGeom = { x: WHEEL_C + rc * v[0], y: WHEEL_C + rc * v[1], w: sh.w, top: sh.top }
  const box = labelBox(gl, 0)
  const mbox = sh.mb.length > 1 ? memberBoxes(sh, gl) : null
  const boxes = mbox ?? [box]
  const floor = cx.band(u.sign).floor
  if (boxes.some((b) => nearestR(b) < floor - 1e-9 || (g.inner !== undefined && nearestR({ x0: b.x0 - STROKE_CLEAR, y0: b.y0 - STROKE_CLEAR, x1: b.x1 + STROKE_CLEAR, y1: b.y1 + STROKE_CLEAR }) < g.inner - 1e-9))) return 'deep'
  const margin = shapeMargin(sh, gl, u.lines)
  if (!spill && margin < SIGN_BOX_CLEAR_PX - 1e-9) return null
  // Every centre SIGN_CLEAR_PX inside its own sign, at every rung (U5 converge-2: the last rung had no centre rule, and
  // tVe of the 2026-02-17 eclipse stood 28.75 px inside Sagittarius).
  const cm = centresMargin(u, sh, gl)
  if (cm < cx.rules.centre(u.sign) - 1e-9) return null
  let lg = Infinity
  for (const b of boxes) lg = Math.min(lg, segBoxDist(cx.l0, cx.l1, b))
  if (lg < LAGNA_CLEAR_PX - 1e-9) return null
  // A label stays on its graha's side of the Lagna (the ring is cut there).
  const beyondOf = (lon: number, tick: number): boolean => !u.tickless && Math.abs(mod360(lon - lagna) - mod360(tick - lagna)) >= 180
  // A group's shape: each member on its own (its centre's longitude, its graha's, its box).
  const each = sh.kind === 'group' && u.mem && mbox
    ? mbox.map((b) => {
        const k = sh.ks[mbox.indexOf(b)]!
        const j = mbox.indexOf(b)
        // A member's tick: its own in a sign's group, else the unit's one (a shared tick's).
        return { lon: wheelLonAt([gl.x + sh.at[j]![0], gl.y + sh.at[j]![1]], cx.o, cx.d, cx.asc), tick: u.group ? u.mem!.find((m) => m.k === k)!.lon : u.lon, b }
      })
    : null
  const beyond = each ? each.some((m) => beyondOf(m.lon, m.tick)) : beyondOf(lam, u.lon)
  if (beyond && !cx.rules.cross(u.sign)) return null
  let ptr: Pointer | null = null
  let pointed = -1
  let cost = COST.depth * depth + COST[sh.kind] + (beyond ? COST.cross : 0)
  // How far the label stands from its tick (from its bracket, a group's); beyond the Lagna line, from the line: it
  // stands there only where the sliver between the line and its sign's boundary cannot hold it (`Rung.cross`), and no
  // place beyond the line is within the cap of its tick (U5 converge-2: tVe at 241.48° with the Lagna at 246.94°, the
  // sliver 7.0 px wide at r 73, where the label needs 9.05 px; beyond the line its centre stands 12.6° or more from it).
  const shiftOf = (lon: number, tick: number, b: Box): number => {
    if (lagnaBound(segBoxDist(cx.l0, cx.l1, b), lon, tick, lagna)) return 0
    return beyondOf(lon, tick) ? Math.abs(turn(lagna, lon)) : u.group ? groupAnchor(u.group, lon).shift : Math.abs(turn(tick, lon))
  }
  const ms = sh.kind === 'group' && sh.mb.length > 1 ? memberGeoms(sh, gl) : null
  // The pointer's start: a group's bracket point nearest the place, clear of its ticks' feet (`bracketAnchor`), else
  // its tick's exact point.
  const a0 = u.group ? bracketAnchor(u.group, lam, g.tick[0]) : undefined
  const from0 = a0 !== undefined ? wheelPoint(a0, g.tick[0], cx.o, cx.d, cx.asc) : u.p
  // A group's shape is read from its bracket through its one pointer, to the member nearest its start
  // (`pointedMember`). Where that pointer breaks a rule (it passes another member or runs along the Lagna line, or the
  // member stands past the caps: one beyond the line from its own graha is measured from the line), it reaches the next
  // nearest member instead, from the bracket point nearest that member (U5 f2: over a Lagna at 288° the aṣṭagraha's
  // eight in Makara were reached at tSu, beyond the line from the Sun and 13.5° from it, where other members were not).
  type Try = { j: number; from: Pt; anchor?: number }
  const tries: Try[] = []
  if (ms && each && !u.tickless) {
    const first = pointedMember(ms, from0)
    tries.push({ j: first, from: from0, ...(a0 !== undefined ? { anchor: a0 } : {}) })
    const dist = (j: number): number => {
      const b = labelBox(ms[j]!, 0)
      return Math.hypot(Math.max(b.x0 - from0[0], 0, from0[0] - b.x1), Math.max(b.y0 - from0[1], 0, from0[1] - b.y1))
    }
    for (const j of ms.map((_, k) => k).filter((k) => k !== first).sort((a, b) => dist(a) - dist(b))) {
      const a = u.group ? bracketAnchor(u.group, each[j]!.lon, g.tick[0]) : undefined
      tries.push({ j, from: a !== undefined ? wheelPoint(a, g.tick[0], cx.o, cx.d, cx.asc) : u.p, ...(a !== undefined ? { anchor: a } : {}) })
    }
  } else tries.push({ j: -1, from: from0, ...(a0 !== undefined ? { anchor: a0 } : {}) })
  const shiftAll = (): number => shiftOf(lam, u.lon, mbox ? segsBox(mbox.map((b): [Pt, Pt] => [[b.x0, b.y0], [b.x1, b.y1]])) : box)
  let shift = 0
  let anchor = a0
  if (u.tickless) {
    shift = shiftAll()
    cost += COST.asOff * (lg - LAGNA_CLEAR_PX)
  } else {
    const clear = (q: Pointer): boolean => lagnaClear(q, cx.l0, cx.l1)
    const tickLen = u.group ? 0 : g.tick[1] - g.tick[0]
    for (const t of tries) {
      let p = pointerTo(t.from, ms ? ms[t.j]! : gl, tickLen, clear)
      if (p && ms && ms.some((m, k) => k !== t.j && insideLen(p!.p, p!.e, labelBox(m, 1)) > 1e-6)) p = null
      if (!p) continue
      if (u.group) p.marks = u.group.marks
      if (!lagnaClear(p, cx.l0, cx.l1)) continue
      // A shape's pointer ends at one of its labels, never at the paper beside a shorter line.
      const end = p.e
      if (!ms && sh.mb.length > 1 && !sh.mb.some((b) => memberDist(end, b, gl) <= STROKE_CLEAR + ROW_GAP_PX)) continue
      const sft = each && t.j >= 0 ? shiftOf(each[t.j]!.lon, each[t.j]!.tick, each[t.j]!.b) : shiftAll()
      if (g.cap && cx.rules.caps(u.sign) && (sft - g.cap.shift > 1e-9 || leadLen(p) - g.cap.lead > 1e-9)) continue
      ptr = p
      pointed = t.j
      shift = sft
      anchor = t.anchor
      break
    }
    if (!ptr) return null
    if (g.cap) cost += COST.capShift * Math.max(0, shift - g.cap.shift) ** 2 + COST.capLead * Math.max(0, leadLen(ptr) - g.cap.lead) ** 2
    if (ptr.kind === 'straight') cost += COST.slant + COST.slant2 * ptr.slant ** 2
    else cost += COST.offRay * Math.abs(sideDist(anchor !== undefined ? dirOf(anchor, cx.o, cx.d, cx.asc) : u.ray, [gl.x, gl.y], 1))
    cost += COST.lead * Math.max(0, leadLen(ptr) - LEAD_FREE_PX)
  }
  if (margin < 3) cost += COST.signAir * (3 - Math.max(margin, SIGN_BOX_CLEAR_PX))
  const maxShift = g.shift ?? MAX_SHIFT_DEG
  if (shift > maxShift) cost += COST.shift2 * (shift - maxShift) ** 2
  if (margin < SIGN_BOX_CLEAR_PX) cost += COST.outOfSign + COST.over2 * (SIGN_BOX_CLEAR_PX - margin) ** 2
  // The pointer's bounding box, a group's marks with it (what other pointers keep clear of, `pointersMeet`).
  const pb = ptr ? segsBox([[ptr.p, ptr.e], ...(ptr.marks ?? [])]) : null
  return { sh, g: gl, box, hit: labelBox(gl, 1), ptr, pb, lam, depth, cost, shift, rails: cx.rules.rails(u.sign), ...(pointed >= 0 ? { pointed } : {}), ...(anchor !== undefined ? { anchor } : {}), ...(mbox ? { mbox } : {}) }
}

const range = (a: number, b: number, step: number): number[] => {
  const out: number[] = []
  for (let x = a; x <= b + 1e-9; x += step) out.push(x)
  return out
}

/**
 * How far a unit's places may stand over its sign's boundaries, where its sign cannot hold it (degrees each side): the
 * least first, more only where that still leaves a fault (a stellium of five or more in one sign).
 */
const SPILL_DEG = [10, 25] as const
/** Places kept per unit for the search (`thin`): radial ones inside its sign (spread over the band's depth), the
 *  others inside it (spread over the sign and the depth), and those over its boundary (spread likewise). */
const KEEP = { radial: 80, other: 60, over: 100, overPerLevel: 80 } as const

/**
 * The places of a list kept for the search: round robin over groups (`key`), each group's cheapest first, the groups in
 * the order of their cheapest, until `quota`: so the kept places cover the band (a label that must stack deeper on its
 * ray, or step along the ring, still has places there) rather than crowd its cheapest corner.
 */
function thin(cs: readonly Cand[], quota: number, key: (c: Cand) => string): Cand[] {
  const groups = new Map<string, Cand[]>()
  for (const c of [...cs].sort((a, b) => a.cost - b.cost)) {
    const k = key(c)
    const g = groups.get(k)
    if (g) g.push(c)
    else groups.set(k, [c])
  }
  const gs = [...groups.values()]
  const out: Cand[] = []
  for (let r = 0; out.length < quota; r++) {
    let any = false
    for (const g of gs)
      if (r < g.length) {
        any = true
        out.push(g[r]!)
        if (out.length >= quota) break
      }
    if (!any) break
  }
  return out.sort((a, b) => a.cost - b.cost)
}

/** The most labels one rank of a packed group holds side by side (`rankPack`): a 30° transit sector at r 70 holds four
 *  across a near-horizontal ray with every centre inside it. */
const RANK_MAX = 4
/** The packer's step (px), along the sign's ray and across it. */
const PACK_STEP = 1
const TAN15 = Math.tan((15 * Math.PI) / 180)
/** The rank placements one packing may try before it gives up (`rankPack`'s backtracking). */
const PACK_TRIES = 200

/** What a packed group keeps clear of (`rankPack`): other units' label boxes (`tooClose`), and their pointers and marks
 *  (1 px, as `hitsShape`). */
interface Avoid {
  boxes: readonly Box[]
  segs: readonly (readonly [Pt, Pt])[]
}
const NO_AVOID: Avoid = { boxes: [], segs: [] }

/** A unit's packings with nothing to avoid, once per ring context (`unitCands` asks again at each spill level). */
const PACKS = new WeakMap<RingCtx, Map<Unit, Cand[]>>()
function packsOf(u: Unit, cx: RingCtx): Cand[] {
  let m = PACKS.get(cx)
  if (!m) PACKS.set(cx, (m = new Map()))
  let cs = m.get(u)
  if (!cs) m.set(u, (cs = cx.free(u.sign) ? freePacks(u, cx) : rankPack(u, cx)))
  return cs
}

/** A group's packings on the ladder's last rung (`Rung.order` off): `rankPack`'s and `freePack`'s, else `rowPack`'s. */
function freePacks(u: Unit, cx: RingCtx): Cand[] {
  const cs = [...rankPack(u, cx), ...freePack(u, cx)]
  return cs.length ? cs : rowPack(u, cx)
}

/**
 * A sign's group packed label by label in any order (`Rung.order` off; converge-2's packer, kept for the ladder's last
 * rung): each label in turn, in one of three orders (along the bracket either way, the widest first), takes the
 * outermost free place on a grid of text centres about 1 px apart over the sign, within a layer the one nearest its own
 * tick (or nearest the sign's first or last degree), under the rules `rankPack` keeps.
 */
function freePack(u: Unit, cx: RingCtx): Cand[] {
  const mem = u.mem
  if (!mem || mem.length < 2) return []
  type M = NonNullable<Unit['mem']>[number]
  const { g, o, d, asc, lagna } = cx
  const c = cx.rules.centre(u.sign)
  const cross = cx.rules.cross(u.sign)
  const side = (lon: number): boolean => mod360(lon - lagna) < 180
  const { edge, floor } = cx.band(u.sign)
  const spots: { x: number; y: number; lon: number; r: number }[] = []
  for (let r = edge - 3; r >= floor + 3; r -= 1) {
    const step = 180 / Math.PI / r
    for (let lon = u.sign * 30 + step / 2; lon < u.sign * 30 + 30; lon += step) {
      const [x, y] = wheelPoint(lon, r, o, d, asc)
      spots.push({ x, y, lon, r })
    }
  }
  const fits = (m: M, x: number, y: number): Box | null => {
    const b: Box = { x0: x - m.w / 2, y0: y - m.top, x1: x + m.w / 2, y1: y + LABEL_HALF_H }
    for (const [px, py] of boxCorners(b)) if (Math.hypot(px - WHEEL_C, py - WHEEL_C) > edge + 1e-9) return null
    if (nearestR(b) < floor - 1e-9) return null
    if (g.inner !== undefined && nearestR({ x0: b.x0 - STROKE_CLEAR, y0: b.y0 - STROKE_CLEAR, x1: b.x1 + STROKE_CLEAR, y1: b.y1 + STROKE_CLEAR }) < g.inner - 1e-9) return null
    const p: Pt = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]
    if (Math.min(sideDist(u.lines.a, p, u.lines.sa), sideDist(u.lines.b, p, u.lines.sb)) < c - 1e-9) return null
    if (segBoxDist(cx.l0, cx.l1, b) < LAGNA_CLEAR_PX - 1e-9) return null
    if (!cross && side(wheelLonAt([x, y], o, d, asc)) !== side(m.lon)) return null
    return b
  }
  const ring = mem.map((_, j) => j).sort((a, b) => mod360(mem[a]!.lon - u.sign * 30) - mod360(mem[b]!.lon - u.sign * 30))
  const orders = [ring, [...ring].reverse(), [...ring].sort((a, b) => mem[b]!.w - mem[a]!.w)]
  const prefs: ((m: M, lon: number) => number)[] = [(m, lon) => Math.abs(turn(m.lon, lon)), (_, lon) => mod360(lon - u.sign * 30), (_, lon) => 30 - mod360(lon - u.sign * 30)]
  const out: Cand[] = []
  const seen = new Set<string>()
  for (const order of orders)
    for (const pref of prefs) {
      const placed: { j: number; x: number; y: number; b: Box }[] = []
      for (const j of order) {
        const m = mem[j]!
        let best: { x: number; y: number; b: Box; key: number } | null = null
        let layer = Infinity
        for (const sp of spots) {
          // Spots run outermost first: once a layer holds a place, the next layer in cannot beat it.
          if (best && Math.round(sp.r) < layer) break
          const b = fits(m, sp.x, sp.y)
          if (!b || placed.some((q) => Math.max(b.x0, q.b.x0) - Math.min(b.x1, q.b.x1) < ROW_GAP_PX - 1e-9 && Math.max(b.y0, q.b.y0) - Math.min(b.y1, q.b.y1) < -1e-9)) continue
          const key = (side(sp.lon) !== side(m.lon) ? 1000 : 0) + pref(m, sp.lon)
          if (!best || key < best.key) {
            best = { x: sp.x, y: sp.y, b, key }
            layer = Math.round(sp.r)
          }
        }
        if (!best) break
        placed.push({ j, ...best })
      }
      if (placed.length < mem.length) continue
      const key = placed.map((q) => `${q.j}:${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')
      if (seen.has(key)) continue
      seen.add(key)
      const x0 = Math.min(...placed.map((q) => q.b.x0))
      const x1 = Math.max(...placed.map((q) => q.b.x1))
      const y0 = Math.min(...placed.map((q) => q.b.y0))
      const y1 = Math.max(...placed.map((q) => q.b.y1))
      const ox = (x0 + x1) / 2
      const oy = y1 - LABEL_HALF_H
      const sh: Shape = {
        ks: placed.map((q) => mem[q.j]!.k),
        w: x1 - x0,
        top: oy - y0,
        at: placed.map((q): Pt => [q.x - ox, q.y - oy]),
        mb: placed.map((q) => ({ x0: q.b.x0 - ox, y0: q.b.y0 - oy, x1: q.b.x1 - ox, y1: q.b.y1 - oy })),
        kind: 'group',
      }
      const rc = Math.hypot(ox - WHEEL_C, oy - WHEEL_C)
      const v: Pt = [(ox - WHEEL_C) / rc, (oy - WHEEL_C) / rc]
      let far = 0
      for (const q of placed) for (const [px, py] of boxCorners(q.b)) far = Math.max(far, Math.hypot(px - WHEEL_C, py - WHEEL_C))
      const cand = candAt(u, sh, wheelLonAt([ox, oy], o, d, asc), v, rc, Math.max(0, edge - far), cx, true)
      if (cand && cand !== 'deep') out.push(cand)
    }
  return out
}

/** A stretch [from, to] of a line across the page (x, px): where a label's text centre may stand on it (`rowPack`). */
type Span = readonly [number, number]

/** The spans less the open stretch (a, b), with 1e-6 px to spare either side. */
function spansLess(spans: readonly Span[], a: number, b: number): Span[] {
  const out: Span[] = []
  for (const s of spans) {
    if (s[1] <= a - 1e-6 || s[0] >= b + 1e-6) {
      out.push(s)
      continue
    }
    if (s[0] <= a - 1e-6) out.push([s[0], a - 1e-6])
    if (s[1] >= b + 1e-6) out.push([b + 1e-6, s[1]])
  }
  return out
}

/** The x-range (px) over which the segment p → q runs between the lines y0 and y1 (null where it does not). */
function segXRange(p: Pt, q: Pt, y0: number, y1: number): Span | null {
  const c = clipToBox(p, q, { x0: Math.min(p[0], q[0]) - 1, y0, x1: Math.max(p[0], q[0]) + 1, y1 })
  if (!c) return null
  const xa = p[0] + (q[0] - p[0]) * c[0]
  const xb = p[0] + (q[0] - p[0]) * c[1]
  return [Math.min(xa, xb), Math.max(xa, xb)]
}

/**
 * Where on the line y (px) a group member's text centre may stand (`rowPack`), as spans of x: its box inside the band,
 * its centre `Rules.centre` inside its sign, on its graha's side of the Lagna (unless its sign may cross), clear of the
 * Lagna line (reckoned square: LAGNA_CLEAR_PX across and down, a little more than the line's round clearance past the
 * box's corners), and clear of `avoid` as `rankPack` keeps it. Exact for every rule but the line's, which it keeps with
 * that margin to spare; `candAt` judges each packing's labels again by every rule of its own.
 */
function rowSpans(m: { w: number; top: number; lon: number }, y: number, u: Unit, cx: RingCtx, avoid: Avoid): Span[] {
  const { g, o, d, asc, lagna } = cx
  const { edge, floor } = cx.band(u.sign)
  const half = m.w / 2
  const y0 = y - m.top
  const y1 = y + LABEL_HALF_H
  // Every corner within the band's edge: the farther of the box's top and foot from the centre's line bounds it.
  const dy = Math.max(Math.abs(y0 - WHEEL_C), Math.abs(y1 - WHEEL_C))
  if (dy > edge) return []
  const reach = Math.sqrt(edge * edge - dy * dy)
  let lo = WHEEL_C - reach + half
  let hi = WHEEL_C + reach - half
  // A half-plane through the centre (`sideDist` along `a`, inside where s · distance ≥ min) bounds x on one side.
  const within = (a: Pt, s: number, py: number, min: number): boolean => {
    const k = -s * a[1]
    const b0 = s * a[0] * (py - WHEEL_C)
    if (Math.abs(k) < 1e-12) return b0 >= min - 1e-9
    const xb = WHEEL_C + (min - b0) / k
    if (k > 0) lo = Math.max(lo, xb)
    else hi = Math.min(hi, xb)
    return true
  }
  const yc = (y0 + y1) / 2
  const c = cx.rules.centre(u.sign)
  if (!within(u.lines.a, u.lines.sa, yc, c) || !within(u.lines.b, u.lines.sb, yc, c)) return []
  if (!cx.rules.cross(u.sign)) {
    // The text anchor on the graha's side of the line through the centre along the Lagna (`rankPack`'s `side`).
    const v = dirOf(lagna, o, d, asc)
    const after = dirOf(lagna + 1, o, d, asc)
    if (!within(v, Math.sign(v[0] * after[1] - v[1] * after[0]) * (mod360(m.lon - lagna) < 180 ? 1 : -1), y, 0)) return []
  }
  if (lo > hi) return []
  let spans: Span[] = [[lo, hi]]
  // Out of a circle round the centre (the band's floor; a natal ring's separator, with STROKE_CLEAR of paper).
  const hole = (rad: number, pad: number): void => {
    const dn = Math.max(y0 - pad - WHEEL_C, 0, WHEEL_C - y1 - pad)
    if (dn >= rad) return
    const q = Math.sqrt(rad * rad - dn * dn)
    spans = spansLess(spans, WHEEL_C - q - half - pad, WHEEL_C + q + half + pad)
  }
  hole(floor, 0)
  if (g.inner !== undefined) hole(g.inner, STROKE_CLEAR)
  const line = segXRange(cx.l0, cx.l1, y0 - LAGNA_CLEAR_PX, y1 + LAGNA_CLEAR_PX)
  if (line) spans = spansLess(spans, line[0] - half - LAGNA_CLEAR_PX, line[1] + half + LAGNA_CLEAR_PX)
  for (const q of avoid.boxes)
    if (Math.max(y0, q.y0) - Math.min(y1, q.y1) < LABEL_LINE_GAP_PX) spans = spansLess(spans, q.x0 - LABEL_BOX_GAP_PX - half, q.x1 + LABEL_BOX_GAP_PX + half)
  for (const [sp, sq] of avoid.segs) {
    const r = segXRange(sp, sq, y0 - 1, y1 + 1)
    if (r) spans = spansLess(spans, r[0] - half - 1, r[1] + half + 1)
  }
  return spans
}

/** The step (px) of `rowPack`'s row lines and of its labels' places down a row. */
const ROW_STEP = 0.25
/** How far below its row's top line a label's box of `rowPack` may stand (px), each a row of its own: a row holds its
 *  labels on one line, or stepped down that much (the row the deeper for it), so a row across a diagonal sector follows
 *  its boundary (#197's first row steps 3.5 px). */
const ROW_STAGGER = [0, 1, 2, 3, 4] as const
/** What a row of `rowPack` costs per px of its stagger, beside the degrees its labels stand from their ticks: a level row
 *  is preferred where it costs no more than a quarter of a degree a px. */
const ROW_STAGGER_COST = 0.25
/** What a label of `rowPack` costs per px its box's centre stands short of SIGN_CLEAR_PX inside its sign, beside the
 *  degrees it stands from its tick: a little more than a px of that (a degree is about 0.7 px at the band's middle). */
const ROW_SHORT_COST = 2
/** The most labels one row of `rowPack` holds. */
const ROW_MAX = 5

/**
 * A sign's group packed in rows across the page (U5 f3; for the ladder's last rung, where `rankPack` and `freePack` find
 * none). Measured: stellia seed 1962 #197, eight transits in Vṛścika over a natal band at the deepest separator (75,
 * Aries at the top, clockwise), has packings that keep every rule (found by annealing on eight seeds), and both packers
 * missed them all: `freePack` places one label at a time and `rankPack` keeps its ranks along the sign's ray, in the
 * order of their ticks. Here every member may stand in any row: the rows run across the page (the labels' own lines),
 * each row's labels side by side ROW_GAP_PX apart, each down to its row's stagger (ROW_STAGGER) below the row's top
 * line, the next row's top at or below the last one's foot; on each row line (every ROW_STEP: at 0.5 px #197 had none,
 * each row's top rounded down to the grid) each label stands where `rowSpans` allows it. Over every row
 * line and every set of labels a row can hold, in the order of their ticks along it (either way: a line across a sector
 * meets its rays in order), a search over (row line, labels placed) finds the packing whose labels stand nearest their
 * own ticks' longitudes; each row takes the leftmost and the rightmost places of its labels, the cheaper. A packing is
 * one place, which `candAt` judges as any.
 */
function rowPack(u: Unit, cx: RingCtx, avoid: Avoid = NO_AVOID): Cand[] {
  const mem = u.mem
  if (!mem || mem.length < 2 || mem.length > 12) return []
  const { o, d, asc } = cx
  const { edge } = cx.band(u.sign)
  const n = mem.length
  const full = (1 << n) - 1
  const T0 = WHEEL_C - edge
  const nT = Math.max(0, Math.floor((2 * edge - 2 * LABEL_HALF_H) / ROW_STEP) + 1)
  // Member j's spans on the line T0 + yi · ROW_STEP + its top (its box's top on the row line yi), found once.
  const tab: (Span[] | undefined)[][] = mem.map(() => [])
  const spansAt = (j: number, yi: number): Span[] => (tab[j]![yi] ??= rowSpans(mem[j]!, T0 + yi * ROW_STEP + mem[j]!.top, u, cx, avoid))
  // The members in the order of their ticks across the sign.
  const ring = mem.map((_, j) => j).sort((a, b) => mod360(mem[a]!.lon - u.sign * 30) - mod360(mem[b]!.lon - u.sign * 30))
  type Row = { mask: number; at: (readonly [number, Pt])[]; cost: number; next: number }
  // One row on the line ti, its members `js` left to right, each box's top down to `steps` lines below it: the leftmost
  // (sgn 1) or rightmost (−1) place of each in turn; null where one has none.
  const lay = (js: readonly number[], ti: number, steps: number, sgn: 1 | -1): (readonly [number, Pt])[] | null => {
    const at: (readonly [number, Pt])[] = []
    let bound = -sgn * Infinity
    for (const j of sgn > 0 ? js : [...js].reverse()) {
      const m = mem[j]!
      const want = bound + sgn * (m.w / 2)
      let best: Pt | null = null
      for (let k = 0; k <= steps; k++) {
        let x: number | null = null
        for (const sp of spansAt(j, ti + k)) {
          if (sgn > 0 && sp[1] >= want) {
            x = Math.max(sp[0], want)
            break
          }
          if (sgn < 0 && sp[0] <= want) x = Math.min(sp[1], want)
        }
        if (x !== null && (!best || sgn * (x - best[0]) < -1e-9)) best = [x, T0 + (ti + k) * ROW_STEP + m.top]
      }
      if (!best) return null
      at.push([j, best])
      bound = best[0] + sgn * (m.w / 2 + ROW_GAP_PX)
    }
    return at
  }
  // How far its labels stand from their ticks (degrees), and each px a box's centre stands short of SIGN_CLEAR_PX inside
  // the sign at ROW_SHORT_COST.
  const offTick = (at: readonly (readonly [number, Pt])[]): number =>
    at.reduce((a, [j, p]) => {
      const c: Pt = [p[0], p[1] + (LABEL_HALF_H - mem[j]!.top) / 2]
      const short = Math.max(0, SIGN_CLEAR_PX - Math.min(sideDist(u.lines.a, c, u.lines.sa), sideDist(u.lines.b, c, u.lines.sb)))
      return a + Math.abs(turn(mem[j]!.lon, wheelLonAt(p, o, d, asc))) + ROW_SHORT_COST * short
    }, 0)
  const rowsAt: Row[][] = []
  for (let ti = 0; ti < nT; ti++) {
    const T = T0 + ti * ROW_STEP
    const rows: Row[] = []
    const kept = new Set<string>()
    for (const s of ROW_STAGGER) {
      const steps = Math.round(s / ROW_STEP)
      // Rows grow one label at a time from rows that hold: a set no row holds holds in no larger one (each label's
      // leftmost place moves only left as the labels before it go).
      for (const order of [ring, [...ring].reverse()]) {
        let layer = order === ring ? order.map((j) => 1 << j) : order.flatMap((j) => order.filter((q) => q !== j).map((q) => (1 << j) | (1 << q)))
        const seen = new Set<number>()
        for (let size = order === ring ? 1 : 2; size <= Math.min(ROW_MAX, n) && layer.length; size++) {
          const next: number[] = []
          for (const mask of layer) {
            if (seen.has(mask)) continue
            seen.add(mask)
            const js = order.filter((j) => mask & (1 << j))
            const a = lay(js, ti, steps, 1)
            if (!a) continue
            const b = lay(js, ti, steps, -1)
            const at = b && offTick(b) < offTick(a) ? b : a
            for (const j of order) if (!(mask & (1 << j))) next.push(mask | (1 << j))
            const key = `${mask} ${at.map(([, p]) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ')}`
            if (kept.has(key)) continue
            kept.add(key)
            const stagger = Math.max(...at.map(([j, p]) => p[1] - mem[j]!.top)) - T
            const foot = Math.max(...at.map(([, p]) => p[1])) + LABEL_HALF_H
            rows.push({ mask, at, cost: offTick(at) + ROW_STAGGER_COST * stagger, next: Math.min(nT, Math.ceil((foot - T0) / ROW_STEP - 1e-9)) })
          }
          layer = next
        }
      }
    }
    rowsAt.push(rows)
  }
  // best[ti · 2ⁿ + placed]: the least cost of placing the rest in rows whose top lines stand at ti or below.
  const W = full + 1
  const best = new Float64Array((nT + 1) * W).fill(Infinity)
  const choice = new Int32Array(nT * W).fill(-1)
  for (let ti = 0; ti <= nT; ti++) best[ti * W + full] = 0
  for (let ti = nT - 1; ti >= 0; ti--) {
    const rows = rowsAt[ti]!
    for (let placed = 0; placed < full; placed++) {
      let b = best[(ti + 1) * W + placed]!
      let ch = -1
      for (let r = 0; r < rows.length; r++) {
        const row = rows[r]!
        if (row.mask & placed) continue
        const x = row.cost + best[row.next * W + (placed | row.mask)]!
        if (x < b - 1e-9) {
          b = x
          ch = r
        }
      }
      best[ti * W + placed] = b
      choice[ti * W + placed] = ch
    }
  }
  if (!Number.isFinite(best[0]!)) return []
  const placed: { j: number; x: number; y: number; b: Box }[] = []
  for (let ti = 0, done = 0; done !== full && ti < nT; ) {
    const ch = choice[ti * W + done]!
    if (ch < 0) {
      ti++
      continue
    }
    const row = rowsAt[ti]![ch]!
    for (const [j, [x, y]] of row.at) placed.push({ j, x, y, b: { x0: x - mem[j]!.w / 2, y0: y - mem[j]!.top, x1: x + mem[j]!.w / 2, y1: y + LABEL_HALF_H } })
    done |= row.mask
    ti = row.next
  }
  if (placed.length !== n) return []
  // Checked again: the band's edge, the Lagna line's exact clearance (`rowSpans` reckons it square) and the group's own
  // spacing (ROW_GAP_PX across, or the lines apart).
  for (const [i, q] of placed.entries()) {
    const b = q.b
    if (boxCorners(b).some(([px, py]) => Math.hypot(px - WHEEL_C, py - WHEEL_C) > edge + 1e-6)) return []
    if (segBoxDist(cx.l0, cx.l1, b) < LAGNA_CLEAR_PX - 1e-9) return []
    for (const p of placed.slice(i + 1)) if (Math.max(b.x0, p.b.x0) - Math.min(b.x1, p.b.x1) < ROW_GAP_PX - 1e-6 && Math.max(b.y0, p.b.y0) - Math.min(b.y1, p.b.y1) < -1e-6) return []
  }
  const x0 = Math.min(...placed.map((q) => q.b.x0))
  const x1 = Math.max(...placed.map((q) => q.b.x1))
  const y0 = Math.min(...placed.map((q) => q.b.y0))
  const y1 = Math.max(...placed.map((q) => q.b.y1))
  const ox = (x0 + x1) / 2
  const oy = y1 - LABEL_HALF_H
  const sh: Shape = {
    ks: placed.map((q) => mem[q.j]!.k),
    w: x1 - x0,
    top: oy - y0,
    at: placed.map((q): Pt => [q.x - ox, q.y - oy]),
    mb: placed.map((q) => ({ x0: q.b.x0 - ox, y0: q.b.y0 - oy, x1: q.b.x1 - ox, y1: q.b.y1 - oy })),
    kind: 'group',
  }
  const rc = Math.hypot(ox - WHEEL_C, oy - WHEEL_C)
  const v: Pt = [(ox - WHEEL_C) / rc, (oy - WHEEL_C) / rc]
  let far = 0
  for (const q of placed) for (const [px, py] of boxCorners(q.b)) far = Math.max(far, Math.hypot(px - WHEEL_C, py - WHEEL_C))
  const cand = candAt(u, sh, wheelLonAt([ox, oy], o, d, asc), v, rc, Math.max(0, edge - far), cx, true)
  return cand && cand !== 'deep' ? [cand] : []
}

/**
 * A sign's group packed rank by rank (U5 f2; it replaces converge-2's packing one label at a time, which took the
 * outermost free spot for each label in turn, so its labels stood in no order of their ticks, and which failed the 1962
 * aṣṭagraha's eight grahas in Makara wherever its sector had the room). Its labels are read in the order their ticks
 * stand along the bracket, from either end: the first ranks outermost, each rank's labels side by side across the
 * sign's ray (one step apart: ROW_GAP_PX across the page or their lines touching, as `rankShape`), so the group reads
 * rank by rank, and each rank across, as its ticks stand. A rank runs along the tangent at the sign's middle, or
 * straight down or across the page where that is nearer it (a column in a sector that lies along the page's width
 * loses no room to a slant: 3.2 px a label at 15°, which the aṣṭagraha's Makara needs), always in the direction of
 * increasing longitude or always against it. Each rank takes the outermost place, inward of the rank
 * before it, at which every one of its labels stands in the band, its centre `Rules.centre` inside its sign, 3 px
 * clear of the Lagna line and on its graha's side of it (either side where the sign may cross), clear of the group's
 * other labels as one shape's members are and of `avoid` (other units' labels and strokes, where the sign is placed
 * among them); across, the place nearest its own ticks. A rank holds as many as fit, up to RANK_MAX, fewer where the
 * ranks after it then fit (backtracking). Each packing (from either end of the bracket, along each direction, ranks of
 * up to RANK_MAX or of two) is one place, which `candAt` judges as any.
 */
function rankPack(u: Unit, cx: RingCtx, avoid: Avoid = NO_AVOID): Cand[] {
  const mem = u.mem
  if (!mem || mem.length < 2) return []
  type M = NonNullable<Unit['mem']>[number]
  const { g, o, d, asc, lagna } = cx
  const s0 = u.sign * 30
  const c = cx.rules.centre(u.sign)
  const cross = cx.rules.cross(u.sign)
  const side = (lon: number): boolean => mod360(lon - lagna) < 180
  const { edge, floor } = cx.band(u.sign)
  // The sign's middle ray, and across it the direction of increasing longitude.
  const v = dirOf(s0 + 15, o, d, asc)
  const e0 = dirOf(s0 + 14, o, d, asc)
  const e1 = dirOf(s0 + 16, o, d, asc)
  const el = Math.hypot(e1[0] - e0[0], e1[1] - e0[1])
  const along: Pt = [(e1[0] - e0[0]) / el, (e1[1] - e0[1]) / el]
  // The directions a rank may run: the tangent, and the page's vertical and horizontal within 45° of it (each turned to
  // the side of increasing longitude).
  const dirs: Pt[] = [along]
  for (const a of [[0, 1], [1, 0]] as Pt[]) {
    const dot = a[0] * along[0] + a[1] * along[1]
    if (Math.abs(dot) >= Math.SQRT1_2 && Math.abs(dot) < 1 - 1e-6) dirs.push(dot > 0 ? a : [-a[0], -a[1]])
  }
  const fits = (m: M, x: number, y: number, mine: readonly Box[]): Box | null => {
    const b: Box = { x0: x - m.w / 2, y0: y - m.top, x1: x + m.w / 2, y1: y + LABEL_HALF_H }
    for (const [px, py] of boxCorners(b)) if (Math.hypot(px - WHEEL_C, py - WHEEL_C) > edge + 1e-9) return null
    if (nearestR(b) < floor - 1e-9) return null
    if (g.inner !== undefined && nearestR({ x0: b.x0 - STROKE_CLEAR, y0: b.y0 - STROKE_CLEAR, x1: b.x1 + STROKE_CLEAR, y1: b.y1 + STROKE_CLEAR }) < g.inner - 1e-9) return null
    const p: Pt = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]
    if (Math.min(sideDist(u.lines.a, p, u.lines.sa), sideDist(u.lines.b, p, u.lines.sb)) < c - 1e-9) return null
    if (segBoxDist(cx.l0, cx.l1, b) < LAGNA_CLEAR_PX - 1e-9) return null
    if (!cross && side(wheelLonAt([x, y], o, d, asc)) !== side(m.lon)) return null
    for (const q of mine) if (Math.max(b.x0, q.x0) - Math.min(b.x1, q.x1) < ROW_GAP_PX - 1e-9 && Math.max(b.y0, q.y0) - Math.min(b.y1, q.y1) < -1e-9) return null
    for (const q of avoid.boxes) if (tooClose(b, q)) return null
    const hit: Box = { x0: b.x0 - 1, y0: b.y0 - 1, x1: b.x1 + 1, y1: b.y1 + 1 }
    for (const [sp, sq] of avoid.segs) if (clipToBox(sp, sq, hit)) return null
    return b
  }
  // The least step across (along n) from label p to the next, q: clear across the page, or one line above or below.
  const step = (p: M, q: M, n: Pt): number => {
    const byX = Math.abs(n[0]) > 1e-9 ? ((p.w + q.w) / 2 + ROW_GAP_PX) / Math.abs(n[0]) : Infinity
    const byY = Math.abs(n[1]) > 1e-9 ? (n[1] > 0 ? LABEL_HALF_H + q.top : LABEL_HALF_H + p.top) / Math.abs(n[1]) : Infinity
    return Math.min(byX, byY)
  }
  type At = { m: M; x: number; y: number; b: Box; rank: number }
  let tries = 0
  // One rank: the outermost r (the labels' distance along v) inward of `rMax`, and the place across nearest their ticks.
  const placeRank = (ms: readonly M[], n: Pt, rMax: number, mine: readonly At[], rank: number): { r: number; at: At[] } | null => {
    if (++tries > PACK_TRIES) return null
    const t = [0]
    for (let j = 1; j < ms.length; j++) t.push(t[j - 1]! + step(ms[j - 1]!, ms[j]!, n))
    const mid = t[t.length - 1]! / 2
    const boxes = mine.map((q) => q.b)
    // Centres inside the sector: each label's offset across within r·tan 15° of the ray, measured along the tangent.
    const cos = Math.abs(n[0] * along[0] + n[1] * along[1])
    for (let r = rMax; r >= floor; r -= PACK_STEP) {
      const lim = (r * TAN15) / cos
      if (mid > lim) continue
      let best: At[] | null = null
      let bestKey = Infinity
      for (let sh = Math.ceil(-lim + mid); sh <= lim - mid + 1e-9; sh += PACK_STEP) {
        const at: At[] = []
        let key = 0
        for (let j = 0; j < ms.length; j++) {
          const off = sh + t[j]! - mid
          const x = WHEEL_C + r * v[0] + off * n[0]
          const y = WHEEL_C + r * v[1] + off * n[1]
          const b = fits(ms[j]!, x, y, [...boxes, ...at.map((q) => q.b)])
          if (!b) break
          at.push({ m: ms[j]!, x, y, b, rank })
          key += Math.abs(turn(ms[j]!.lon, wheelLonAt([x, y], o, d, asc)))
        }
        if (at.length === ms.length && key < bestKey) {
          best = at
          bestKey = key
        }
      }
      if (best) return { r, at: best }
    }
    return null
  }
  const ring = [...mem].sort((p, q) => mod360(p.lon - s0) - mod360(q.lon - s0))
  const out: Cand[] = []
  const seen = new Set<string>()
  // From either end of the bracket, each direction leading (a rank tries it first, then the others), ranks of up to
  // RANK_MAX or of two.
  for (const lead of dirs)
    for (const sgn of [1, -1])
      for (const kMax of [RANK_MAX, 2]) {
        const seq = sgn > 0 ? ring : [...ring].reverse()
        const ns: Pt[] = [lead, ...dirs.filter((x) => x !== lead)].map((x): Pt => [sgn * x[0], sgn * x[1]])
        tries = 0
        const placed: At[] = []
        const rec = (idx: number, rMax: number, rank: number): boolean => {
          if (idx === seq.length) return true
          for (let k = Math.min(kMax, seq.length - idx); k >= 1; k--)
            for (const n of ns) {
              const r = placeRank(seq.slice(idx, idx + k), n, rMax, placed, rank)
              if (!r) continue
              placed.push(...r.at)
              if (rec(idx + k, r.r - PACK_STEP, rank + 1)) return true
              placed.length -= k
            }
          return false
        }
        if (!rec(0, edge, 0)) continue
        const key = placed.map((q) => `${q.m.k}:${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')
        if (seen.has(key)) continue
        seen.add(key)
        const x0 = Math.min(...placed.map((q) => q.b.x0))
        const x1 = Math.max(...placed.map((q) => q.b.x1))
        const y0 = Math.min(...placed.map((q) => q.b.y0))
        const y1 = Math.max(...placed.map((q) => q.b.y1))
        const ox = (x0 + x1) / 2
        const oy = y1 - LABEL_HALF_H
        const sh: Shape = {
          ks: placed.map((q) => q.m.k),
          w: x1 - x0,
          top: oy - y0,
          at: placed.map((q): Pt => [q.x - ox, q.y - oy]),
          mb: placed.map((q) => ({ x0: q.b.x0 - ox, y0: q.b.y0 - oy, x1: q.b.x1 - ox, y1: q.b.y1 - oy })),
          kind: 'group',
          rank: placed.map((q) => q.rank),
        }
        const rc = Math.hypot(ox - WHEEL_C, oy - WHEEL_C)
        const vv: Pt = [(ox - WHEEL_C) / rc, (oy - WHEEL_C) / rc]
        let far = 0
        for (const q of placed) for (const [px, py] of boxCorners(q.b)) far = Math.max(far, Math.hypot(px - WHEEL_C, py - WHEEL_C))
        const cand = candAt(u, sh, wheelLonAt([ox, oy], o, d, asc), vv, rc, Math.max(0, edge - far), cx, true)
        if (cand && cand !== 'deep') out.push(cand)
      }
  return out
}

/**
 * A unit's candidate places: its centre on rays across its sign every GRID.lam (and every 0.5° within 6° of its tick),
 * at every GRID.depth of the band; with `spill` degrees, that far into each neighbouring sign too (a sign holding more
 * than it can). Kept (`thin`): radial places at every depth, the others over the sign and the depth, and those over
 * its boundary likewise.
 */
function unitCands(u: Unit, cx: RingCtx, spill: number, level = 0): Cand[] {
  const s0 = u.sign * 30
  const lo = s0 - spill
  const hi = s0 + 30 + spill
  const lams = [...range(lo + GRID.lam / 2, hi - GRID.lam / 2, GRID.lam), ...range(-12, 12, 1).map((k) => u.lon + k * 0.5), ...capLams(u, cx.g)].filter((x) => x > lo && x < hi)
  const band = cx.band(u.sign)
  const depths = range(0, band.edge - band.floor, GRID.depth)
  const radial: Cand[] = []
  const other: Cand[] = []
  const over: Cand[] = []
  for (const sh of u.shapes)
    for (const lam of lams) {
      const v = dirOf(lam, cx.o, cx.d, cx.asc)
      for (const depth of depths) {
        const rc = shapeEdgeRadius(sh, band.edge - depth, v)
        const c = candAt(u, sh, lam, v, rc, depth, cx, spill > 0)
        if (c === 'deep') break
        if (c) (c.cost >= COST.outOfSign ? over : c.ptr?.kind === 'radial' ? radial : other).push(c)
      }
    }
  const packed = packsOf(u, cx)
  // Each shape keeps its share: a unit of more shapes keeps more places.
  const col = (c: Cand): number => u.shapes.indexOf(c.sh)
  const per = Math.max(1, u.shapes.length / 2)
  const spread = (k: number) => (c: Cand): string => `${col(c)} ${Math.floor((c.lam - lo) / (3 * k))} ${Math.floor(c.depth / (6 * k))}`
  return [
    ...thin(radial, Math.round(KEEP.radial * per), (c) => `${col(c)} ${Math.round(c.depth / GRID.depth)}`),
    ...thin(other, Math.round(KEEP.other * per), spread(1)),
    // The wider the spill, the wider the cells, so the places kept reach out as far as it does.
    ...thin(over, Math.round((KEEP.over + KEEP.overPerLevel * level) * per), spread(level + 1)),
    ...packed,
  ].sort((a, b) => a.cost - b.cost)
}

/** The rays at the ring's shift cap either side of a unit's tick (U5 q2 #2): a label that needs nearly all of it (one at
 *  its sign's last degree) stands there, not a grid step short of it or past it. */
const capLams = (u: Unit, g: RingGeom): number[] => (g.cap && !u.tickless ? [u.lon - g.cap.shift, u.lon + g.cap.shift] : [])

/** The places round one place (the fine pass): its shape, ±1° by ±2 px, every 0.25° and 0.5 px, and the cap's rays there. */
function fineCands(u: Unit, at: Cand, cx: RingCtx, spill: boolean): Cand[] {
  const out: Cand[] = [at]
  const span = (x: number): boolean => Math.abs(turn(at.lam, x)) <= GRID.fineSpanLam + 1e-9
  for (const lam of [...range(at.lam - GRID.fineSpanLam, at.lam + GRID.fineSpanLam, GRID.fineLam), ...capLams(u, cx.g).filter(span)]) {
    const v = dirOf(lam, cx.o, cx.d, cx.asc)
    for (const depth of range(Math.max(0, at.depth - GRID.fineSpanDepth), at.depth + GRID.fineSpanDepth, GRID.fineDepth)) {
      const rc = shapeEdgeRadius(at.sh, cx.band(u.sign).edge - depth, v)
      const c = candAt(u, at.sh, lam, v, rc, depth, cx, spill)
      if (c === 'deep') break
      if (c) out.push(c)
    }
  }
  return out
}

/** What two units' places cost together: a fault where boxes stand too close (`tooClose`), a pointer meets the other's
 *  box (1 px), the pointers cross or touch (`pointersMeet`), or, where both keep the rail rule, their leaders run as
 *  rails longer than RAIL_CAP_PX; per px² of paper under LABEL_GAP_PX, and per px of rail. */
function pairCost(a: Cand, b: Cand): number {
  let gap = boxGap(a.box, b.box)
  if (tooClose(a.box, b.box)) {
    // A shape of several labels keeps its paper label by label (a group's stair leaves paper in its box's corners).
    if (!a.mbox && !b.mbox) return FAULT
    gap = Infinity
    for (const x of a.mbox ?? [a.box])
      for (const y of b.mbox ?? [b.box]) {
        if (tooClose(x, y)) return FAULT
        gap = Math.min(gap, boxGap(x, y))
      }
  }
  if (a.ptr && boxGap(a.pb!, b.hit) <= 0 && hitsShape(a.ptr, b)) return FAULT
  if (b.ptr && boxGap(b.pb!, a.hit) <= 0 && hitsShape(b.ptr, a)) return FAULT
  if (a.ptr && b.ptr && boxGap(a.pb!, b.pb!) < FOREIGN_TICK_CLEAR_PX && pointersMeet(a.ptr, b.ptr)) return FAULT
  const rail = a.ptr && b.ptr ? railOf(a.ptr, b.ptr) : 0
  if (a.rails && b.rails && rail > RAIL_CAP_PX + 1e-6) return FAULT
  return (gap < LABEL_GAP_PX ? 4 * (LABEL_GAP_PX - gap) ** 2 : 0) + COST.rail * rail
}

/** Whether a pointer passes within 1 px of a place's labels (each member's own box, for a shape of several). */
function hitsShape(ptr: Pointer, c: Cand): boolean {
  if (!clipToBox(ptr.p, ptr.e, c.hit)) return false
  if (!c.mbox) return true
  return c.mbox.some((m) => !!clipToBox(ptr.p, ptr.e, { x0: m.x0 - 1, y0: m.y0 - 1, x1: m.x1 + 1, y1: m.y1 + 1 }))
}

/** Leaders closer than this, and nearer parallel than RAIL_DEG, read as rails (U5 q1 #6). */
export const RAIL_GAP_PX = 6
export const RAIL_DEG = 20
/** Two transit leaders never run as rails (`railOf`) for longer than this, as a rule (U5 q3 #2), unless their sign has no
 *  layout at all that keeps every centre inside it (`layBest`). */
export const RAIL_CAP_PX = 8
/**
 * How far two leaders run as rails (U5 q1 #6: tKe and tJu ran 40–48 px side by side 4 px apart, so a reader had to
 * trace which label each reached): the length (px) of the shorter along which the other runs within RAIL_GAP_PX of it,
 * beside it, where the two stand within RAIL_DEG of parallel; 0 otherwise. Leaders of neighbouring ticks that part at
 * once share only the first few px.
 */
export function railOf(a: Pointer, b: Pointer): number {
  const len = (p: Pointer): number => leadLen(p)
  const [p, q] = len(a) <= len(b) ? [a, b] : [b, a]
  const lp = len(p)
  const lq = len(q)
  if (lp < MIN_PIECE) return 0
  const up: Pt = [(p.e[0] - p.t[0]) / lp, (p.e[1] - p.t[1]) / lp]
  const uq: Pt = [(q.e[0] - q.t[0]) / lq, (q.e[1] - q.t[1]) / lq]
  const cos = up[0] * uq[0] + up[1] * uq[1]
  if (Math.abs(cos) < Math.cos((RAIL_DEG * Math.PI) / 180)) return 0
  // Along p (s from 0 to lp): its distance from q's line, f(s) = f0 + s·k, and its foot on q, g(s) = g0 + s·cos; the
  // stretch where |f| < RAIL_GAP_PX and the foot falls on q is one interval.
  const rel: Pt = [p.t[0] - q.t[0], p.t[1] - q.t[1]]
  const f0 = uq[0] * rel[1] - uq[1] * rel[0]
  const k = uq[0] * up[1] - uq[1] * up[0]
  const g0 = uq[0] * rel[0] + uq[1] * rel[1]
  let s0 = 0
  let s1 = lp
  const clip = (c0: number, c1: number, lo: number, hi: number): void => {
    // Keep the s where lo < c0 + s·c1 < hi.
    if (Math.abs(c1) < 1e-12) {
      if (c0 <= lo || c0 >= hi) s1 = s0 - 1
      return
    }
    const x = (lo - c0) / c1
    const y = (hi - c0) / c1
    s0 = Math.max(s0, Math.min(x, y))
    s1 = Math.min(s1, Math.max(x, y))
  }
  clip(f0, k, -RAIL_GAP_PX, RAIL_GAP_PX)
  clip(g0, cos, 0, lq)
  return Math.max(0, s1 - s0)
}

/**
 * How far a pointer's leader runs as a rail of the Lagna line (`railOf` with the line l0 → l1 as the other leader):
 * within RAIL_GAP_PX of it and within RAIL_DEG of parallel (U5 converge-2: the MoSu leader of Chennai, Lagna at the left,
 * 2034-03-20 ran 25 px parallel to the line, 5.2–6.4 px from it, and the line read doubled).
 */
export function lagnaRail(ptr: Pointer, l0: Pt, l1: Pt): number {
  return railOf(ptr, { p: l0, t: l0, e: l1, slant: 0, kind: 'radial' })
}

/** The bounding box of a unit's candidates (boxes and pointers), for which units can meet at all. */
function reach(cs: readonly Cand[]): Box {
  const b: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (const c of cs)
    for (const x of [c.hit, c.pb]) {
      if (!x) continue
      b.x0 = Math.min(b.x0, x.x0)
      b.y0 = Math.min(b.y0, x.y0)
      b.x1 = Math.max(b.x1, x.x1)
      b.y1 = Math.max(b.y1, x.y1)
    }
  return b
}

/** Branch and bound's limit on the places it tries in one problem. */
const BB_NODES = 20_000

/**
 * The cheapest fault-free places for the units `ids` together, each from its pool, every other unit that `pick` places
 * fixed there; null when there is none (or none within BB_NODES). Branch and bound with forward checking: pair costs
 * computed once; each step places the unit with the fewest places left that clear those already placed, trying its
 * places cheapest first, and drops every place of the others that would meet it; the bound is the cost so far and each
 * unplaced unit's cheapest place left.
 */
function solve(ids: readonly number[], pools: readonly Cand[][], pick: readonly (Cand | undefined)[], nb: readonly number[][]): Cand[] | null {
  const n = ids.length
  const inIds = new Set(ids)
  const P: Cand[][] = []
  const base: Float64Array[] = []
  for (const i of ids) {
    const xs = pools[i]!
      .map((c) => {
        let b = c.cost
        for (const j of nb[i]!) if (!inIds.has(j) && pick[j]) b += pairCost(c, pick[j]!)
        return { c, b }
      })
      .filter((x) => x.b < FAULT)
      .sort((a, b) => a.b - b.b)
    if (!xs.length) return null
    P.push(xs.map((x) => x.c))
    base.push(Float64Array.from(xs.map((x) => x.b)))
  }
  // Pair costs between units that can meet, computed when first asked: M[a][b] for a < b, row a's place, column b's.
  const M: (Float64Array | null)[][] = ids.map(() => ids.map(() => null))
  const near: number[][] = ids.map(() => [])
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++) {
      if (!nb[ids[a]!]!.includes(ids[b]!)) continue
      M[a]![b] = new Float64Array(P[a]!.length * P[b]!.length).fill(-1)
      near[a]!.push(b)
      near[b]!.push(a)
    }
  const pc = (a: number, ia: number, b: number, ib: number): number => {
    if (a > b) return pc(b, ib, a, ia)
    const m = M[a]![b]!
    const k = ia * P[b]!.length + ib
    let x = m[k]!
    if (x < 0) m[k] = x = pairCost(P[a]![ia]!, P[b]![ib]!)
    return x
  }
  const at = new Int32Array(n).fill(-1)
  let best: Int32Array | null = null
  let bestCost = Infinity
  let nodes = 0
  const rec = (doms: Int32Array[], adds: Float64Array[], acc: number, left: number): void => {
    if (!left) {
      if (acc < bestCost) {
        bestCost = acc
        best = at.slice()
      }
      return
    }
    let lb = acc
    let next = -1
    let nextMin = 0
    for (let k = 0; k < n; k++) {
      if (at[k]! >= 0) continue
      const dk = doms[k]!
      let m = Infinity
      for (let j = 0; j < dk.length; j++) m = Math.min(m, base[k]![dk[j]!]! + adds[k]![j]!)
      lb += m
      if (next < 0 || dk.length < doms[next]!.length) {
        next = k
        nextMin = m
      }
    }
    if (lb >= bestCost) return
    const rest = lb - acc - nextMin
    const dn = doms[next]!
    const an = adds[next]!
    const order = Array.from(dn.keys()).sort((x, y) => base[next]![dn[x]!]! + an[x]! - (base[next]![dn[y]!]! + an[y]!))
    for (const j of order) {
      if (++nodes > BB_NODES) return
      const ci = dn[j]!
      const v = base[next]![ci]! + an[j]!
      if (acc + v + rest >= bestCost) break
      at[next] = ci
      const nd = doms.slice()
      const na = adds.slice()
      let dead = false
      for (const u of near[next]!) {
        if (at[u]! >= 0) continue
        const du = doms[u]!
        const au = adds[u]!
        const keep: number[] = []
        const plus: number[] = []
        for (let q = 0; q < du.length; q++) {
          const x = pc(next, ci, u, du[q]!)
          if (x < FAULT) {
            keep.push(du[q]!)
            plus.push(au[q]! + x)
          }
        }
        if (!keep.length) {
          dead = true
          break
        }
        nd[u] = Int32Array.from(keep)
        na[u] = Float64Array.from(plus)
      }
      if (!dead) rec(nd, na, acc + v, left - 1)
      at[next] = -1
    }
  }
  rec(
    P.map((p) => Int32Array.from(p.keys())),
    P.map((p) => new Float64Array(p.length)),
    0,
    n,
  )
  const found = best as Int32Array | null
  return found ? Array.from(found, (ci, k) => P[k]![ci]!) : null
}

/**
 * One graha ring laid out (U5 w2r #2–#4; QA2 #12, #13; cf1 #13; cf2 #12; q2 #2; q3 #1, #2). Each tick (`tickGroups`:
 * grahas of one sign closer than 2° or 4 px share one, cut at the Lagna) has one label, a shared tick's grahas as one
 * shape (`shapesFor`: a row, a column, or a block two wide), and one straight pointer from its exact point (`pointerTo`).
 * Every label's whole box stands inside its graha's sign with SIGN_BOX_CLEAR_PX of paper, inside the ring's band, 3 px
 * clear of the Lagna line and on its graha's side of it; the `As` (no tick: its line is its mark) beside the line.
 *
 * Among those places (a grid over the sign and the band's depth) the labels of each sign take, together, the cheapest
 * where they keep their paper (`tooClose`; LABEL_GAP_PX where they can) and no pointer meets another label or
 * pointer or comes within 2.5 px of the Lagna line (`solve`); cost first, every pointer runs along its radius (a label
 * stands deeper on its own ray rather than off it), then labels stand out at the ring's edge (`candAt`). Signs whose
 * labels would meet across a boundary are placed together. Only where a sign cannot hold its labels so (`SignRoom`:
 * one alone, beside the Lagna line, or several in a sector too small for them) do they stand over its boundary, as
 * little as their neighbours allow (each px over costs more than any place inside); `PlacedLabel.over` says so. Even
 * then every label's centre stands SIGN_CLEAR_PX inside its own sign (U5 q1 #2: the sign is the wheel's first fact, and
 * a label whose centre stands in the next sign names it), a ring with caps (`RingGeom.cap`, the transits) keeps them
 * and RAIL_CAP_PX (U5 q2 #2, q3 #2), all as rules as firm as the faults, and no two labels ever meet. A sign that cannot
 * hold its labels so changes how they are presented, one rung at a time (`LADDER`), never those rules.
 */
export function placeRing<T>(items: readonly RingItem<T>[], g: RingGeom, o: WheelOrientation, d: WheelDirection, asc: number, lagna: number): PlacedLabel<T>[] {
  return layBest(items, g, o, d, asc, lagna).out
}

/**
 * How a sign's labels stand (`layBest`), the first first (U5 converge-2: the ladder's last rungs gave up the centre rule,
 * then the caps and the rail rule, and tVe of the 2026-02-17 eclipse stood 28.75 px inside Sagittarius at the end of a
 * 72.9 px leader). The rules never change: on every rung every label's centre stands inside its own sign, a transit
 * keeps its caps (`RingGeom.cap`) and two transit leaders never run as rails over RAIL_CAP_PX. What changes is the
 * presentation, where the sign's sector cannot hold its labels so. First each tick has its own label and pointer, every
 * centre SIGN_CLEAR_PX inside. Then the sign's ticks on each side of the Lagna stand as one group (a sign with five
 * grahas in one sector has no layout with five pointers that keeps every centre inside with no stroke through a label,
 * measured on the eclipse skies of 2027–30): each tick stays at its graha's own longitude, a bracket on the ticks' inner
 * ends joins them, and one pointer runs from the bracket to the group's labels, set in the order the ticks stand
 * (`groupShapes`). Then the centres' paper narrows (2 px, 0 px: still inside, a 30° transit sector holds about 5–6
 * labels at 4 px and 7 at 0 px); then a label may stand beyond the Lagna line in its own sign (the sign's two sides one
 * group, its leader crossing the line at LAGNA_CROSS_DEG or more); then its labels drop their prefix (`RingItem.bare`,
 * a transit's `t`: 8 fit), the ring and the ink still saying what they are; last, the Lagna line withdraws from the
 * transit ring to its separator (`RingGeom.yieldTo`), leaving the ring to the sign's labels (U5 f2: the 1962
 * aṣṭagraha's eight grahas fit Makara, bare, in every orientation, but not with the line through the sector and 3 px of
 * paper either side of it; the line still runs from the separator to the rim, the transit ticks at its foot); and after
 * that, the sign's band widens (`Rung.wide`: eight grahas with Mercury and Venus both retrograde, their R's 8 px wider
 * each, fit no 30° sector of the 67 px band in some orientations). On each ring's last rung (`ladderOf`) the group's
 * labels may also stand out of their ticks' order (`Rung.order`), where no ordered packing fits.
 */
export interface Rung {
  group: boolean
  centre: number
  /** A label may stand beyond the Lagna line in its own sign, its leader crossing the line (LAGNA_CROSS_DEG). */
  cross: boolean
  /** Its labels are set without their prefix, where they have one (`RingItem.bare`: a transit's `t`). */
  shrink: boolean
  /** The Lagna line withdraws from the ring to `RingGeom.yieldTo` (a ring without it has no such rung). */
  yields: boolean
  /**
   * The sign's labels may stand in a wider band (`wideBand`): out to STROKE_CLEAR of the ticks' inner ends (the paper
   * every stroke keeps from text) and in to WIDE_FLOOR_PX of the wheel's centre. Only with `yields` (the transit ring).
   */
  wide: boolean
  /**
   * The group's labels stand in the order of their ticks (`rankPack`); off on the last rung of each ring, where they may
   * also stand in any order (`freePack`, else `rowPack`), so no two labels meet where no ordered packing fits (measured: seed 99 #209,
   * a natal Karka of eight grahas round the Lagna, has none at any separator nor with the Lagna's label anywhere).
   */
  order: boolean
}
export const LADDER: readonly Rung[] = [
  { group: false, centre: SIGN_CLEAR_PX, cross: false, shrink: false, yields: false, wide: false, order: true },
  { group: true, centre: SIGN_CLEAR_PX, cross: false, shrink: false, yields: false, wide: false, order: true },
  { group: true, centre: 2, cross: false, shrink: false, yields: false, wide: false, order: true },
  { group: true, centre: 0, cross: false, shrink: false, yields: false, wide: false, order: true },
  { group: true, centre: 0, cross: true, shrink: false, yields: false, wide: false, order: true },
  { group: true, centre: 0, cross: true, shrink: true, yields: false, wide: false, order: true },
  // The natal ring's last rung (a ring with nowhere to withdraw the Lagna line to).
  { group: true, centre: 0, cross: true, shrink: true, yields: false, wide: false, order: false },
  { group: true, centre: 0, cross: true, shrink: true, yields: true, wide: false, order: true },
  { group: true, centre: 0, cross: true, shrink: true, yields: true, wide: true, order: true },
  // The transit ring's last rung.
  { group: true, centre: 0, cross: true, shrink: true, yields: true, wide: true, order: false },
]

/** The ladder of a ring: with `RingGeom.yieldTo`, every rung but the one that frees the order before the Lagna line
 *  withdraws; without it, none that withdraws it or widens the band. */
export function ladderOf(g: Pick<RingGeom, 'yieldTo'>): Rung[] {
  return LADDER.filter((r) => (g.yieldTo !== undefined ? r.order || r.yields : !(r.yields || r.wide)))
}

/** How near the wheel's centre a label's box may stand on the `wide` rung (px; 12 below it). */
export const WIDE_FLOOR_PX = 6

/** The band a sign's labels stand in (`RingGeom.edge`, `floor`), wider on the `wide` rung of a ring that has it. */
function wideBand(g: RingGeom, wide: boolean): { edge: number; floor: number } {
  return wide && g.yieldTo !== undefined ? { edge: g.tick[0] - STROKE_CLEAR, floor: WIDE_FLOOR_PX } : { edge: g.edge, floor: g.floor }
}

/**
 * `placeRing`'s layout, and whether it keeps every rule (no fault, every centre SIGN_CLEAR_PX inside its sign, the caps).
 * Each layout is judged as drawn (`layFaults`), and a sign with a fault moves one rung up the ladder, until none has one
 * or every such sign stands on the ring's last rung (a ring with nowhere to withdraw the Lagna line to has no `yields`
 * rung).
 */
function layBest<T>(items: readonly RingItem<T>[], g: RingGeom, o: WheelOrientation, d: WheelDirection, asc: number, lagna: number): { out: PlacedLabel<T>[]; ok: boolean; faulty: boolean } {
  if (!items.length) return { out: [], ok: true, faulty: false }
  const rungs = ladderOf(g)
  const step = new Map<number, number>()
  for (;;) {
    const at = (s: number): Rung => rungs[step.get(s) ?? 0]!
    const r = layRing(items, g, o, d, asc, lagna, { centre: (s) => at(s).centre, caps: () => !!g.cap, rails: () => !!g.cap, cross: (s) => at(s).cross }, at)
    const bad = new Set(r.faulty ? r.bad : [])
    for (const s of layFaults(r.out, g, o, d, asc, lagna)) bad.add(s)
    if (!bad.size) return { out: r.out, ok: !r.short, faulty: false }
    let relaxed = false
    for (const s of bad) {
      const v = step.get(s) ?? 0
      if (v >= rungs.length - 1) continue
      step.set(s, v + 1)
      relaxed = true
    }
    if (!relaxed) return { out: r.out, ok: false, faulty: true }
  }
}

/**
 * The signs where a laid-out ring breaks a rule, read from the layout as drawn (U5 f2: `layRing`'s own reckoning, over
 * the pairs of units whose places could meet when it first looked, passed layouts whose labels stood closer than 4 px):
 * every fault of `ringIssues`; every label's centre (its drawn box's) inside its own sign; and, on a ring with caps,
 * every pointer within them (`RingGeom.cap`: its leader, and how far the label it reaches stands from its tick or its
 * bracket, from the Lagna line beyond it, or none pressed against the line, its tick on the line's side) and no two
 * leaders running as rails over RAIL_CAP_PX.
 */
function layFaults<T>(out: readonly PlacedLabel<T>[], g: RingGeom, o: WheelOrientation, d: WheelDirection, asc: number, lagna: number): Set<number> {
  const bad = new Set<number>()
  const add = (ls: readonly PlacedLabel<T>[]): void => {
    for (const l of ls) bad.add(signOf(l.lon))
  }
  const s = ringStrokes(out, g, o, d, asc, lagna, (l) => Math.abs(turn(lagna, l.lon)) <= 1e-9)
  for (const f of ringIssues(out, s, lagna, o, d, asc)) add(f.at)
  for (const l of out) {
    const p: Pt = [l.x, l.y + (LABEL_HALF_H - l.top) / 2]
    const ln = signLines(signOf(l.lon) * 30, o, d, asc)
    if (Math.min(sideDist(ln.a, p, ln.sa), sideDist(ln.b, p, ln.sb)) < -1e-6) add([l])
  }
  const cap = g.cap
  if (!cap) return bad
  const l0 = wheelPoint(lagna, lagnaStart(out), o, d, asc)
  const l1 = wheelPoint(lagna, WHEEL_R.nakInner, o, d, asc)
  for (const t of s.ticks) {
    const ptr = t.pointer
    if (!ptr) continue
    if (leadLen(ptr) > cap.lead + 1e-6) add(t.members)
    const to = t.members.find((m) => m.pointed)
    const geom: LabelGeom = to ?? t.members[0]!.row ?? t.members[0]!
    const tick = to && t.span ? to.lon : t.lon
    const lam = wheelLonAt([geom.x, geom.y], o, d, asc)
    if (segBoxDist(l0, l1, labelBox(geom, 0)) < LAGNA_CLEAR_PX + 1 && Math.sign(turn(lam, tick)) === Math.sign(turn(lam, lagna))) continue
    const beyond = Math.abs(mod360(lam - lagna) - mod360(tick - lagna)) >= 180
    const [a0, a1] = beyond ? [lagna, lagna] : (t.span ?? [t.lon, t.lon])
    const inSpan = turn(a0, lam) >= 0 && turn(lam, a1) >= 0
    if (!inSpan && Math.min(Math.abs(turn(a0, lam)), Math.abs(turn(a1, lam))) > cap.shift + 1e-6) add(t.members)
  }
  for (let i = 0; i < s.ticks.length; i++)
    for (let j = i + 1; j < s.ticks.length; j++) {
      const a = s.ticks[i]!
      const b = s.ticks[j]!
      if (a.pointer && b.pointer && railOf(a.pointer, b.pointer) > RAIL_CAP_PX + 1e-6) add([...a.members, ...b.members])
    }
  return bad
}

/**
 * The natal ring and the separator it stands outside (U5 q2 #2): `placeRing` in the band outside the first of
 * SEPARATOR_RADII at which every label keeps every rule (no fault, every centre SIGN_CLEAR_PX inside its own sign), so
 * the band is only as deep as the natal sky needs; where none does, the shallowest band's layout. It depends on the
 * natal chart alone, never on the transits, so stepping the transit date never moves a natal label.
 */
export function placeNatalRing<T>(items: readonly RingItem<T>[], o: WheelOrientation, d: WheelDirection, asc: number, lagna: number): { labels: PlacedLabel<T>[]; sep: number } {
  let first: { labels: PlacedLabel<T>[]; sep: number } | null = null
  let sound: { labels: PlacedLabel<T>[]; sep: number } | null = null
  for (const sep of SEPARATOR_RADII) {
    const r = layBest(items, natalRing(sep), o, d, asc, lagna)
    if (r.ok) return { labels: r.out, sep }
    // Else the first band with no fault (its centres inside their signs, if short of SIGN_CLEAR_PX), else the first.
    if (!r.faulty) sound ??= { labels: r.out, sep }
    first ??= { labels: r.out, sep }
  }
  return sound ?? first ?? { labels: [], sep: WHEEL_R.transitSep }
}

/**
 * `placeRing`'s search, with the centres' margin a rule (`strict`) or a cost: `faulty` when a fault remains, `short` when
 * a label's centre stands less than SIGN_CLEAR_PX inside its sign.
 */
function layRing<T>(given: readonly RingItem<T>[], g: RingGeom, o: WheelOrientation, d: WheelDirection, asc: number, lagna: number, rules: Rules, rung: (sign: number) => Rung): { out: PlacedLabel<T>[]; faulty: boolean; short: boolean; bad: Set<number> } {
  // A sign on its shrink rung sets its labels without their prefix (`RingItem.bare`).
  const bare = (it: RingItem<T>): boolean => rung(signOf(it.lon)).shrink && it.bare !== undefined
  const items = given.map((it) => (bare(it) ? { ...it, w: it.bare! } : it))
  const atLagna = (it: RingItem<T>): boolean => Math.abs(turn(lagna, it.lon)) <= 1e-9
  const groups = tickGroups(
    items.flatMap((it, k) => (atLagna(it) ? [] : [{ lon: it.lon, k }])),
    g.tick[0],
    lagna,
  )
  const own = (k: number): Pt => wheelPoint(items[k]!.lon, g.tick[0], o, d, asc)
  const unit = (lon: number, tickless: boolean, sign: number, ks: number[], extra: Shape[] = []): Unit => ({ lon, tickless, sign, shapes: [...shapesFor(items, ks, own), ...extra], p: wheelPoint(lon, g.tick[1], o, d, asc), ray: dirOf(lon, o, d, asc), lines: signLines(sign * 30, o, d, asc) })
  const signOfGroup = (gr: TickGroup<{ lon: number; k: number }>): number => signOf(items[gr.members[0]!.k]!.lon)
  // A sign on its group rung: its ticks on each side of the Lagna as one unit (`LADDER`); a side with one tick keeps its
  // tick and pointer and takes the group's shapes too.
  const sides = new Map<string, TickGroup<{ lon: number; k: number }>[]>()
  const single: Unit[] = []
  for (const gr of groups) {
    const s = signOfGroup(gr)
    if (!rung(s).group) {
      single.push(unit(gr.lon, false, s, gr.members.map((m) => m.k)))
      continue
    }
    // On the rung that may cross the Lagna line, the sign's ticks on both sides are one group, its bracket crossing the line.
    const key = rung(s).cross ? `${s}` : `${s} ${mod360(gr.lon - lagna) < 180 ? 'a' : 'b'}`
    sides.set(key, [...(sides.get(key) ?? []), gr])
  }
  const grouped: Unit[] = [...sides.values()].map((gs) => {
    const s = signOfGroup(gs[0]!)
    const ks = gs.flatMap((gr) => gr.members.map((m) => m.k))
    // In order along the ring through the sign, so the bracket runs from the first tick to the last.
    const lons = gs.map((gr) => gr.lon).sort((x, y) => mod360(x - s * 30) - mod360(y - s * 30))
    const lo = lons[0]!
    const hi = lons[lons.length - 1]!
    const mid = mod360(lo + mod360(hi - lo) / 2)
    const extra = groupShapes(items, ks, own, dirOf(mid, o, d, asc))
    const mem = ks.map((k) => ({ k, w: items[k]!.w, top: items[k]!.top, lon: items[k]!.lon }))
    if (gs.length === 1) return { ...unit(gs[0]!.lon, false, s, ks, extra), mem }
    const marks: [Pt, Pt][] = lons.map((lon) => [wheelPoint(lon, g.tick[1], o, d, asc), wheelPoint(lon, g.tick[0], o, d, asc)])
    const steps = Math.max(1, Math.ceil(mod360(hi - lo)))
    for (let k = 0; k < steps; k++) marks.push([wheelPoint(lo + (mod360(hi - lo) * k) / steps, g.tick[0], o, d, asc), wheelPoint(lo + (mod360(hi - lo) * (k + 1)) / steps, g.tick[0], o, d, asc)])
    return { ...unit(mid, false, s, ks), shapes: extra, group: { lo, hi, ticks: lons, marks }, mem }
  })
  const units: Unit[] = [
    ...single,
    ...grouped,
    ...items.flatMap((it, k): Unit[] => (atLagna(it) ? [unit(it.lon, true, signOf(it.lon), [k])] : [])),
  ]
  const n = units.length
  // The Lagna line as drawn: withdrawn to the separator where any sign stands on the `yields` rung.
  const yields = g.yieldTo !== undefined && units.some((u) => rung(u.sign).yields)
  const lagnaR = yields ? g.yieldTo! : WHEEL_R.lagnaInner
  const cx: RingCtx = { g, o, d, asc, lagna, l0: wheelPoint(lagna, lagnaR, o, d, asc), l1: wheelPoint(lagna, WHEEL_R.nakInner, o, d, asc), rules, band: (s) => wideBand(g, rung(s).wide), free: (s) => !rung(s).order }
  const angle = (i: number): number => mod360(units[i]!.lon - lagna)
  const byAngle = (ids: Iterable<number>): number[] => [...ids].sort((a, b) => angle(a) - angle(b))
  const ext = units.map(() => false)
  const room = units.map((): SignRoom | undefined => undefined)
  const pools = units.map((u) => unitCands(u, cx, u.group ? SPILL_DEG[0] : 0))
  let nb: number[][] = []
  const meet = (): void => {
    const rs = pools.map(reach)
    nb = units.map((_, i) => units.flatMap((__, j) => (j !== i && boxGap(rs[i]!, rs[j]!) < LABEL_GAP_PX ? [j] : [])))
  }
  meet()
  const pick: (Cand | undefined)[] = new Array(n)
  const signs = [...new Set(units.map((u) => u.sign))]
  const idsOf = (ss: Iterable<number>): number[] => {
    const set = new Set(ss)
    return byAngle(units.flatMap((u, i) => (set.has(u.sign) ? [i] : [])))
  }
  // Each sign on its own, then any two whose labels meet across their boundary together.
  const failed = new Set<number>()
  for (const s of signs) {
    const ids = idsOf([s])
    const sol = solve(ids, pools, [], nb)
    if (sol) ids.forEach((i, k) => (pick[i] = sol[k]))
    else failed.add(s)
  }
  for (let round = 0; round < 2; round++) {
    const clash = new Set<number>()
    for (let i = 0; i < n; i++)
      for (const j of nb[i]!)
        if (j > i && pick[i] && pick[j] && units[i]!.sign !== units[j]!.sign && pairCost(pick[i]!, pick[j]!) >= FAULT) clash.add(units[i]!.sign).add(units[j]!.sign)
    if (!clash.size) break
    const ids = idsOf(clash)
    const sol = solve(ids, pools, pick, nb)
    if (sol) ids.forEach((i, k) => (pick[i] = sol[k]))
  }
  const costWith = (i: number, c: Cand): number => {
    let x = c.cost
    for (let j = 0; j < n; j++) if (j !== i && pick[j]) x += pairCost(c, pick[j]!)
    return x
  }
  const bestOf = (i: number, pool: readonly Cand[]): Cand => pool.reduce((b, c) => (costWith(i, c) < costWith(i, b) ? c : b), pool[0]!)
  // Where the search finds nothing: each unit in turn round the ring takes its cheapest place beside those already
  // placed, then each moves to its best place given the rest while that lowers the cost.
  const firstFit = (ids: readonly number[]): void => {
    for (const i of ids) pick[i] = undefined
    for (const i of ids) pick[i] = bestOf(i, pools[i]!)
    for (let pass = 0; pass < 6; pass++) {
      let moved = false
      for (const i of ids) {
        const c = bestOf(i, pools[i]!)
        if (c !== pick[i] && costWith(i, c) < costWith(i, pick[i]!) - 1e-9) {
          pick[i] = c
          moved = true
        }
      }
      if (!moved) break
    }
  }
  // Every pair, not only the units whose pools could meet (`nb`): a place found later (a packing among the placed, the
  // fine pass) can reach past its pool's.
  const faulted = (): Set<number> => {
    const out = new Set<number>()
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (pick[i] && pick[j] && pairCost(pick[i]!, pick[j]!) >= FAULT) out.add(units[i]!.sign).add(units[j]!.sign)
    return out
  }
  // A sign whose labels, placed inside it, stand past the ring's caps (U5 q2 #2: with the Lagna at the left, tJu stood
  // 10° from its tick on a 32 px leader, the in-sign place left by tKe and tMa): it is placed again with places over its
  // boundaries too, and the costs choose (a label past its caps by a fraction of a degree stays inside).
  const cap = g.cap
  const cappedSigns = (): number[] =>
    cap ? units.flatMap((u, i) => (!u.tickless && pick[i] && (pick[i]!.shift > cap.shift + 1e-6 || (!!pick[i]!.ptr && leadLen(pick[i]!.ptr!) > cap.lead + 1e-6)) ? [u.sign] : [])) : []
  // A sign that cannot hold its labels: they may stand over its boundaries (SPILL_DEG, the least first), placed with
  // their neighbours' labels. Every centre keeps its rule, so a label stands no further over than its half-width (U5
  // converge-2: the 60° level served only the rung with no centre rule, now gone).
  let bad = new Set([...failed, ...faulted(), ...cappedSigns()])
  for (let lv = 0; lv < SPILL_DEG.length && bad.size; lv++) {
    for (const s of bad)
      for (const i of idsOf([s])) {
        room[i] ??= pools[i]!.length ? 'crowded' : 'none'
        ext[i] = true
        pools[i] = unitCands(units[i]!, cx, SPILL_DEG[lv]!, lv)
      }
    meet()
    for (const s of bad) {
      // The sign's labels among their neighbours as placed; else with those of the signs round it (wider at each
      // level) placed again with them; else first fit.
      const own = idsOf([s])
      const ids = idsOf(Array.from({ length: 2 * lv + 3 }, (_, k) => (s + 12 + k - lv - 1) % 12))
      for (const i of own) pick[i] = undefined
      const mine = solve(own, pools, pick, nb)
      const sol = mine ? null : solve(ids, pools, pick.map((c, i) => (ids.includes(i) ? undefined : c)), nb)
      if (mine) own.forEach((i, k) => (pick[i] = mine[k]))
      else if (sol) ids.forEach((i, k) => (pick[i] = sol[k]))
      else firstFit(ids)
    }
    bad = faulted()
  }
  // A sign still faulty, its group packed again among the labels and strokes of every other unit as placed (U5 f2: two
  // crowded neighbours, each laid out alone over their shared boundary, met there and no pair of their pools' places
  // kept apart), the most crowded first; each packing kept only where it meets no other unit.
  const crowd = (s: number): number => units.reduce((a, u) => a + (u.sign === s ? (u.mem?.length ?? u.shapes[0]!.ks.length) : 0), 0)
  for (let round = 0; round < 3; round++) {
    const now = faulted()
    units.forEach((u, i) => {
      if (!pick[i]) now.add(u.sign)
    })
    if (!now.size) break
    let moved = false
    for (const s of [...now].sort((a, b) => crowd(b) - crowd(a)))
      for (const i of idsOf([s])) {
        const u = units[i]!
        // A group with no packing among nothing has none among the placed either (`avoid` only adds to what to keep
        // clear of): measured, the repair's 100–400 ms a rung on a sign no rung can pack.
        if (!u.mem || !packsOf(u, cx).length) continue
        const others = units.flatMap((_, j) => (j !== i && pick[j] ? [pick[j]!] : []))
        const avoid: Avoid = {
          boxes: others.flatMap((c) => c.mbox ?? [c.box]),
          segs: others.flatMap((c) => (c.ptr ? [[c.ptr.p, c.ptr.e] as const, ...(c.ptr.marks ?? [])] : [])),
        }
        const clear = (c: Cand): boolean => others.every((q) => pairCost(c, q) < FAULT)
        let cs = [...rankPack(u, cx, avoid), ...(cx.free(u.sign) ? freePack(u, cx) : [])].filter(clear)
        // On the last rung, where neither packer finds a place among the placed, `rowPack` searches every row packing.
        if (!cs.length && cx.free(u.sign)) cs = rowPack(u, cx, avoid).filter(clear)
        if (!cs.length) continue
        pick[i] = cs.reduce((b, c) => (costWith(i, c) < costWith(i, b) ? c : b), cs[0]!)
        ext[i] = true
        moved = true
      }
    if (!moved) break
  }
  // A unit with no place by its rung's rules (a sign that no rung can lay out: measured at 2–3 of 240 seeded skies at
  // seeds 7 and 99, a crowd of four or five beside the Lagna line) still keeps every centre inside its own sign (U5
  // converge-2: on its tick's ray at the ring's edge, tJu of one such sky stood 8.5 px inside the sign before): its
  // cheapest place with the caps, the rails and the side of the Lagna line only costs, marked a fault so the sign stays
  // on the ladder's last rung and `layBest` reports it. Only a unit with no such place either stands on its ray.
  const loose: RingCtx = { ...cx, rules: { centre: () => 0, caps: () => false, rails: () => false, cross: () => true } }
  units.forEach((u, i) => {
    if (pick[i]) return
    const lv = SPILL_DEG.length - 1
    const pool = unitCands(u, loose, SPILL_DEG[lv]!, lv)
    if (pool.length) {
      const c = bestOf(i, pool)
      pick[i] = { ...c, cost: c.cost + FAULT }
      ext[i] = true
      return
    }
    const sh = u.shapes[0]!
    const v = dirOf(u.lon, o, d, asc)
    const rc = edgeCentreRadius(sh.w, sh.top, g.edge, v)
    const gl: LabelGeom = { x: WHEEL_C + rc * v[0], y: WHEEL_C + rc * v[1], w: sh.w, top: sh.top }
    const ptr = u.tickless ? null : pointerTo(u.p, gl, g.tick[1] - g.tick[0])
    const pb = ptr ? { x0: Math.min(ptr.p[0], ptr.e[0]), y0: Math.min(ptr.p[1], ptr.e[1]), x1: Math.max(ptr.p[0], ptr.e[0]), y1: Math.max(ptr.p[1], ptr.e[1]) } : null
    pick[i] = { sh, g: gl, box: labelBox(gl, 0), hit: labelBox(gl, 1), ptr, pb, lam: u.lon, depth: 0, cost: FAULT, shift: 0, rails: false }
    ext[i] = true
  })
  // Every unit in turn moves to its best place on the fine grid round it, while that lowers the cost.
  const fine = new Map<Cand, Cand[]>()
  for (let pass = 0; pass < 4; pass++) {
    let moved = false
    for (let i = 0; i < n; i++) {
      const at = pick[i]!
      let pool = fine.get(at)
      if (!pool) fine.set(at, (pool = fineCands(units[i]!, at, cx, ext[i]!)))
      const c = bestOf(i, pool)
      if (c !== at && costWith(i, c) < costWith(i, at) - 1e-9) {
        pick[i] = c
        moved = true
      }
    }
    if (!moved) break
  }
  // A sign whose labels stand short of SIGN_CLEAR_PX (its rule relaxed, or none): each unit in turn moves to the place
  // round it (the fine grid, or another of its shapes where it stands) that stands the sign's centres furthest inside,
  // the least first, then the next (so a move that makes room for the least is kept), while that gains and meets no
  // other unit (U5 q3 #1: the 1° by 2 px grid left a block of four 1.7 px inside Cancer where 2.0 fits).
  for (const s of signs) {
    const own = idsOf([s])
    const margins = (): number[] =>
      own
        .flatMap((i) => {
          const c = pick[i]!
          const u = units[i]!
          return c.sh.at.map(([dx, dy]): number => {
            const p: Pt = [c.g.x + dx, c.g.y + dy]
            return Math.min(sideDist(u.lines.a, p, u.lines.sa), sideDist(u.lines.b, p, u.lines.sb), SIGN_CLEAR_PX)
          })
        })
        .sort((a, b) => a - b)
    const better = (a: readonly number[], b: readonly number[]): boolean => {
      for (let k = 0; k < a.length; k++) {
        if (a[k]! > b[k]! + 0.01) return true
        if (a[k]! < b[k]! - 0.01) return false
      }
      return false
    }
    if (margins()[0]! >= SIGN_CLEAR_PX - 1e-9) continue
    for (let round = 0; round < 24; round++) {
      let gained = false
      for (const i of own) {
        const at = pick[i]!
        if (at.cost >= FAULT) continue
        const v = dirOf(at.lam, o, d, asc)
        const pool = fineCands(units[i]!, at, cx, ext[i]!)
        for (const sh of units[i]!.shapes)
          if (sh !== at.sh) {
            const c = candAt(units[i]!, sh, at.lam, v, shapeEdgeRadius(sh, cx.band(units[i]!.sign).edge - at.depth, v), at.depth, cx, ext[i]!)
            if (c && c !== 'deep') pool.push(c)
          }
        let best = at
        let bestM = margins()
        for (const c of pool) {
          if (c.cost >= FAULT || pick.some((p, j) => j !== i && !!p && pairCost(c, p) >= FAULT)) continue
          pick[i] = c
          const m = margins()
          pick[i] = at
          if (better(m, bestM)) {
            best = c
            bestM = m
          }
        }
        if (best !== at) {
          pick[i] = best
          gained = true
        }
      }
      if (!gained) break
    }
  }
  const badSigns = faulted()
  units.forEach((u, i) => {
    if (!pick[i] || pick[i]!.cost >= FAULT) badSigns.add(u.sign)
  })
  const short = units.some((u, i) => centresMargin(u, pick[i]!.sh, pick[i]!.g) < SIGN_CLEAR_PX - 1e-6)
  const out: PlacedLabel<T>[] = new Array(items.length)
  units.forEach((u, i) => {
    const c = pick[i]!
    const row = c.sh.ks.length > 1 ? c.g : undefined
    const group: GroupMark | undefined = u.group ? { ticks: u.group.ticks, lo: u.group.lo, hi: u.group.hi, anchor: c.anchor ?? bracketAnchor(u.group, c.lam, g.tick[0]) } : undefined
    c.sh.ks.forEach((k, j) => {
      const it = items[k]!
      const x = c.g.x + c.sh.at[j]![0]
      const y = c.g.y + c.sh.at[j]![1]
      // Marked by its own box (U5 q3 #1): a shape's label wholly inside stands unmarked beside one over.
      const b = c.sh.mb[j]!
      const over = linesMargin({ x0: c.g.x + b.x0, y0: c.g.y + b.y0, x1: c.g.x + b.x1, y1: c.g.y + b.y1 }, u.lines) < SIGN_BOX_CLEAR_PX - 1e-6 ? (room[i] ?? 'crowded') : undefined
      const shownLon = wheelLonAt([x, y], o, d, asc)
      out[k] = {
        ...(bare(it) ? { bare: true as const } : {}),
        item: it.item,
        lon: it.lon,
        shownLon,
        leader: Math.abs(turn(it.lon, shownLon)) > LEADER_MIN_DEG,
        x,
        y,
        w: it.w,
        top: it.top,
        ...(row ? { row } : {}),
        ...(over ? { over } : {}),
        ...(group ? { group } : {}),
        ...(c.pointed === j ? { pointed: true as const } : {}),
        ...(group && c.sh.rank ? { rank: c.sh.rank[j]! } : {}),
        ...(yields ? { lagnaFrom: lagnaR } : {}),
      }
    })
  })
  return { out, faulty: badSigns.size > 0, short, bad: badSigns }
}

/**
 * A sign's label longitude (U5 QA2 #12): the sector's middle, or, where the Lagna line would pass within 3 px of the
 * label (w wide, 12 high, at r 177.5), moved along its own sector away from the line until it clears.
 */
export function signLabelLon(sign0: number, w: number, lagna: number, o: WheelOrientation, d: WheelDirection, asc: number): number {
  const mid = sign0 * 30 + 15
  const v = dirOf(lagna, o, d, asc)
  const clearOf = (lon: number): boolean => {
    const [x, y] = wheelPoint(lon, WHEEL_R.signLabel, o, d, asc)
    // Only the half of the line from the centre outwards: a label behind the centre is never on it.
    if ((x - WHEEL_C) * v[0] + (y - WHEEL_C) * v[1] <= 0) return true
    const ds = cornersOf(w, 6).map(([cx, cy]) => sideDist(v, [x + cx, y + cy], 1))
    return Math.min(...ds) >= LAGNA_CLEAR_PX || Math.max(...ds) <= -LAGNA_CLEAR_PX
  }
  if (clearOf(mid)) return mid
  const away = turn(lagna, mid) >= 0 ? 1 : -1
  const margin = (((w / 2 + LAGNA_CLEAR_PX) / WHEEL_R.signLabel) * 180) / Math.PI
  for (let k = 1; k * 0.25 <= 15; k++) {
    const lon = mid + away * k * 0.25
    if (Math.abs(lon - mid) > 15 - margin) break
    if (clearOf(lon)) return lon
  }
  return mid + away * (15 - margin)
}

/**
 * The radial intervals of the Lagna line (U5 QA2 #12): from `from` (the transit ring's inside, or the separator where
 * the line withdrew from that ring, `lagnaStart`) out to the sign ring's rim, except across the nakṣatra band when the
 * line would pass within 2 px of that band's label there (a 10 px label of width `nakW(i)` centred at r 150): the line
 * stops at the band's inner circle and resumes at its outer one.
 */
export function lagnaIntervals(lagna: number, nakW: (i: number) => number, from: number = WHEEL_R.lagnaInner): [number, number][] {
  const i = Math.floor(mod360(lagna) / (360 / 27)) % 27
  const mid = i * (360 / 27) + 360 / 54
  const off = Math.abs(WHEEL_R.nakLabel * Math.sin((turn(mid, lagna) * Math.PI) / 180))
  if (off < nakW(i) / 2 + 2)
    return [
      [from, WHEEL_R.nakInner],
      [WHEEL_R.nakOuter, WHEEL_R.signOuter],
    ]
  return [[from, WHEEL_R.signOuter]]
}

/** A tick's leader (U5 w2r #4): the rest of its pointer past the tick, on the tick's own line. */
export interface Leader {
  /** The SVG path data: one straight segment. */
  d: string
  /** The segment's two ends (the tick's inner end, the label's clearance), for the stroke checks. */
  pts: Pt[]
  /** The pointer's kind (`Pointer.kind`). */
  kind: Pointer['kind']
}

const f2 = (n: number): string => n.toFixed(2)

/** A ring's ticks (each with its members, its drawn piece and its pointer) and each label's leader (null: none). */
export interface Strokes<L> {
  /**
   * One entry per pointer: a tick, or a sign's group (`LADDER`), whose pieces are its ticks (each at its own longitude),
   * whose `span` is its bracket's ends and whose `bracket` is the arc on the ticks' inner ends joining them, its pointer
   * starting there.
   */
  ticks: { lon: number; members: L[]; pieces: [Pt, Pt][]; pointer: Pointer | null; span?: readonly [number, number]; bracket?: { d: string; r: number } }[]
  leaders: Map<L, Leader | null>
}

/** The arc at radius r from longitude lo to hi (less than half a turn on), as SVG path data. */
export function arcPath(lo: number, hi: number, r: number, o: WheelOrientation, d: WheelDirection, asc: number): string {
  const a = wheelPoint(lo, r, o, d, asc)
  const b = wheelPoint(hi, r, o, d, asc)
  return `M${f2(a[0])} ${f2(a[1])}A${r} ${r} 0 0 ${d === 'anticlockwise' ? 0 : 1} ${f2(b[0])} ${f2(b[1])}`
}

/** The box one tick's pointer reaches: its label, or the row its grahas form (`PlacedLabel.row`), else round them all. */
function tickTarget<L extends LabelGeom & { row?: LabelGeom }>(members: readonly L[]): LabelGeom {
  const r0 = members[0]!.row
  if (members.length === 1) return members[0]!
  if (r0 && members.every((m) => m.row === r0)) return r0
  const bs = members.map((m) => labelBox(m, 0))
  const x0 = Math.min(...bs.map((b) => b.x0))
  const x1 = Math.max(...bs.map((b) => b.x1))
  const y0 = Math.min(...bs.map((b) => b.y0))
  const y1 = Math.max(...bs.map((b) => b.y1))
  return { x: (x0 + x1) / 2, y: y1 - LABEL_HALF_H, w: x1 - x0, top: y1 - y0 - LABEL_HALF_H }
}

/**
 * A ring's ticks and leaders (display §9.5; U5 w2r #4; DESIGN §4.7 rule 1: no stroke crosses text). Each tick group
 * (`tickGroups`, cut at the Lagna, never across a sign boundary) has one pointer (`pointerTo`) from its exact point on
 * `tick[1]` to its label (a shared tick's row): the tick is its first `tick[1] − tick[0]` px, the leader the rest, one
 * straight line, radial wherever the label stands on the tick's radius. A `tickless` label (the Lagna, whose saffron
 * line is its mark) has neither. A shared tick's row has one leader, set on its first label; the others have none.
 */
export function ringStrokes<L extends LabelGeom & { lon: number; row?: LabelGeom; group?: GroupMark; pointed?: true; lagnaFrom?: number }>(
  ring: readonly L[],
  g: RingGeom,
  o: WheelOrientation,
  d: WheelDirection,
  asc: number,
  lagna: number,
  tickless: (l: L) => boolean = () => false,
): Strokes<L> {
  const leaders = new Map<L, Leader | null>()
  const tickLen = g.tick[1] - g.tick[0]
  // The pointer `placeRing` chose: the first of its kind that keeps the Lagna rule (`pointerTo`), the line as drawn.
  const l0 = wheelPoint(lagna, lagnaStart(ring), o, d, asc)
  const l1 = wheelPoint(lagna, WHEEL_R.nakInner, o, d, asc)
  const clear = (q: Pointer): boolean => lagnaClear(q, l0, l1)
  // A sign's group: its ticks, the bracket on their inner ends, and one pointer from the bracket to its labels.
  const byGroup = new Map<GroupMark, L[]>()
  for (const l of ring) if (l.group && !tickless(l)) byGroup.set(l.group, [...(byGroup.get(l.group) ?? []), l])
  const grouped = [...byGroup].map(([gm, members]) => {
    const to = members.find((m) => m.pointed) ?? tickTarget(members)
    const pointer = pointerTo(wheelPoint(gm.anchor, g.tick[0], o, d, asc), to, 0, clear) ?? pointerTo(wheelPoint(gm.anchor, g.tick[0], o, d, asc), to, 0)
    const pieces = gm.ticks.map((lon): [Pt, Pt] => [wheelPoint(lon, g.tick[1], o, d, asc), wheelPoint(lon, g.tick[0], o, d, asc)])
    if (pointer) {
      const steps = Math.max(1, Math.ceil(mod360(gm.hi - gm.lo)))
      const r = g.tick[0]
      pointer.marks = [...pieces, ...Array.from({ length: steps }, (_, k): [Pt, Pt] => [wheelPoint(gm.lo + (mod360(gm.hi - gm.lo) * k) / steps, r, o, d, asc), wheelPoint(gm.lo + (mod360(gm.hi - gm.lo) * (k + 1)) / steps, r, o, d, asc)])]
    }
    members.forEach((m, k) => leaders.set(m, k === 0 && pointer ? { d: `M${f2(pointer.t[0])} ${f2(pointer.t[1])}L${f2(pointer.e[0])} ${f2(pointer.e[1])}`, pts: [pointer.t, pointer.e], kind: pointer.kind } : null))
    return { lon: gm.anchor, members, pieces, pointer, span: [gm.lo, gm.hi] as const, bracket: { d: arcPath(gm.lo, gm.hi, g.tick[0], o, d, asc), r: g.tick[0] } }
  })
  const ticks = tickGroups(
    ring.filter((l) => !tickless(l) && !l.group),
    g.tick[0],
    lagna,
  ).map((gr) => {
    const p = wheelPoint(gr.lon, g.tick[1], o, d, asc)
    const to = gr.members.find((m) => m.pointed) ?? tickTarget(gr.members)
    const pointer = pointerTo(p, to, tickLen, clear) ?? pointerTo(p, to, tickLen)
    const pieces: [Pt, Pt][] = [[p, pointer ? pointer.t : wheelPoint(gr.lon, g.tick[0], o, d, asc)]]
    gr.members.forEach((m, k) => {
      const long = pointer && Math.hypot(pointer.e[0] - pointer.t[0], pointer.e[1] - pointer.t[1]) >= MIN_PIECE
      leaders.set(m, k === 0 && pointer && long ? { d: `M${f2(pointer.t[0])} ${f2(pointer.t[1])}L${f2(pointer.e[0])} ${f2(pointer.e[1])}`, pts: [pointer.t, pointer.e], kind: pointer.kind } : null)
    })
    return { lon: gr.lon, members: gr.members, pieces, pointer }
  })
  for (const l of ring) if (!leaders.has(l)) leaders.set(l, null)
  return { ticks: [...ticks, ...grouped], leaders }
}
