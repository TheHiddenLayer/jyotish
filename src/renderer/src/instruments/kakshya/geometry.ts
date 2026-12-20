/**
 * The Kakṣyā Field's geometry (INSTRUMENTS T1-05; INSTRUMENTS-PORT §6.2; docs/spec/redesign/IN-kakshya.md §2–§4):
 * the scale of a field of side F, its radii, the ring bands at a MORPH's progress, whether Field holds in place, and
 * the loupe's radii and magnification. Pure: lengths in CSS px, angles in degrees, text measured by the caller's
 * `measure` (kit/measure in the app, model/layout's `testTextWidth` in the unit tests). Nothing here is astrology
 * (D24): the slots are the shared `KAKSHYA_SPAN_DEG` grid and the lords `KAKSHYA_ORDER`.
 */
import { KAKSHYA_ORDER, KAKSHYA_SPAN_DEG } from '@shared/astro/kakshya'
import type { AvContributor, SevenPlanetId } from '@shared/types'
import { ASCENT, DESCENT, type MeasureFn } from '../kit/scene'

/** The reference radii at F = 600 (INSTRUMENTS T1-05's table; the frozen prototype's `R0`). */
export const R0 = {
  signOut: 300,
  signIn: 270,
  signW: 30,
  savIn: 232,
  savOut: 266,
  savMax: 56,
  bavMax: 8,
  fieldIn: 130,
  fieldOut: 228,
  ringW: 14,
  grahaIn: 150,
  hub: 126,
  lpIn: 44,
  lpMarkIn: 48,
  lpMarkOut: 92,
  lpLab: 106,
  lpOut: 117,
  barW: 8,
  inset: 3,
  pinClear: 1.5,
} as const

/** The BAV rings outer to inner (Sa 214–228 … Mo 130–144 at F = 600): the kakṣyā order without the Lagna. */
export const RINGS: readonly SevenPlanetId[] = KAKSHYA_ORDER.filter((c): c is SevenPlanetId => c !== 'As')
/** Slots per sign. */
export const NS = KAKSHYA_ORDER.length
/** One slot: 3°45′. */
export const SLOT = KAKSHYA_SPAN_DEG
/** The sign band's least width: its two lines of 10 px text as T1-05 draws them at F = 520. */
export const BAND_MIN = (34 * 520) / 600
/** The sign band's two baselines, this far apart. */
export const LINE_STEP = 13.5
/** The kit's em box (getBBox's height of a text): 1.211 em. */
export const EM = ASCENT + DESCENT
/** The sign band's text: 10 px. */
export const BAND_PX = 10

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x))
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

/** Slot k (0…7) of sign s: its first longitude. */
export const slotLon = (s: number, k: number): number => 30 * s + SLOT * k
/** Slot k of sign s: its middle (where its mark stands). */
export const slotMid = (s: number, k: number): number => 30 * s + SLOT * (k + 0.5)

/**
 * The sign band's text depth (IN-kakshya §2): at each sign's mid-angle the two lines (abbreviation over numeral,
 * baselines LINE_STEP apart, em boxes EM × 10 px, upright) about the band's mid radius r; `shift[s]` moves the pair
 * along the radius so its nearest and farthest points from the centre (the boxes' real extent on the circle, the
 * corners' curvature included) are centred on r, and `need` is the deepest such extent with 0.75 px clear each side.
 * `theta(lon)` is the frame's SVG angle; `abbr` and `num` the two lines' advances; `lift[s]` what stands on the
 * abbreviation's em box (px: the working Lagna's dotted bar under an unknown birth time, IN-kakshya §9), none elsewhere.
 */
export function bandGeom(theta: (lon: number) => number, abbr: readonly number[], num: readonly number[], r: number, lift: readonly number[] = []): { need: number; shift: number[] } {
  const hb = (EM * BAND_PX) / 2
  const dy = LINE_STEP / 2
  let need = 0
  const shift: number[] = []
  for (let s = 0; s < 12; s++) {
    const t = (theta(30 * s + 15) * Math.PI) / 180
    const ux = Math.cos(t)
    const uy = Math.sin(t)
    // the pair's nearest and farthest distance from the centre, less r, with its middle at r + sh
    const extent = (sh: number): [number, number] => {
      let lo = Infinity
      let hi = -Infinity
      for (const [w, c, up] of [
        [abbr[s] ?? 0, -dy, lift[s] ?? 0],
        [num[s] ?? 0, dy, 0],
      ] as const) {
        const x = (r + sh) * ux
        const y = (r + sh) * uy + c
        const [x0, x1, y0, y1] = [x - w / 2, x + w / 2, y - hb - up, y + hb]
        const far = Math.max(Math.hypot(x0, y0), Math.hypot(x0, y1), Math.hypot(x1, y0), Math.hypot(x1, y1))
        const near = Math.hypot(Math.max(x0, 0, -x1), Math.max(y0, 0, -y1))
        lo = Math.min(lo, near - r)
        hi = Math.max(hi, far - r)
      }
      return [lo, hi]
    }
    let sh = 0
    for (let i = 0; i < 4; i++) {
      const [lo, hi] = extent(sh)
      sh -= (lo + hi) / 2
    }
    const [lo, hi] = extent(sh)
    shift.push(sh)
    need = Math.max(need, hi - lo + 1.5)
  }
  return { need, shift }
}

/**
 * The scale of a field of side F with its rim at rO (the rim stroke's centre, F/2 − 0.5): F/600, except that the sign
 * band never narrows under BAND_MIN or its text's need.
 */
export function scaleOf(F: number, rO: number, need: number): number {
  return Math.min(F / 600, (rO - Math.max(BAND_MIN, need)) / R0.savOut)
}

export interface Radii {
  k: number
  signOut: number
  signIn: number
  mid: number
  savIn: number
  savOut: number
  span: number
  /** Field mode's inner rim (130·k): where the sign spokes start in Field. */
  fieldIn: number
  /** The Lagna radial's inner end (126·k). */
  hub: number
}

/** The radii at scale k with the rim (the rim stroke's centre) at rO. */
export function radii(k: number, rO: number, need: number): Radii {
  const savIn = k * R0.savIn
  const savOut = k * R0.savOut
  const signIn = Math.min(k * R0.signIn, Math.max(savOut, rO - Math.max(R0.signW, need)))
  return { k, signOut: rO, signIn, mid: (signIn + rO) / 2, savIn, savOut, span: savOut - savIn, fieldIn: k * R0.fieldIn, hub: k * R0.hub }
}

export interface Band {
  g: SevenPlanetId
  i: number
  rIn: number
  rOut: number
}

/**
 * The ring bands (px) at MORPH progress p (0 Graha, 1 Field) with ring `fi` in focus: the focus ring 150k–228k ⇄ its
 * Field band; the rings outside it collapse onto 228k, those inside onto 150k. Radii only: no angle depends on p.
 */
export function bands(p: number, fi: number, k: number): Band[] {
  return RINGS.map((g, i) => {
    const fo = R0.fieldOut - R0.ringW * i
    const fin = fo - R0.ringW
    const [go, gi] = i === fi ? [R0.fieldOut, R0.grahaIn] : i < fi ? [R0.fieldOut, R0.fieldOut] : [R0.grahaIn, R0.grahaIn]
    return { g, i, rOut: k * lerp(go, fo, p), rIn: k * lerp(gi, fin, p) }
  })
}

/** A mark's width at MORPH progress p: 2 px in Graha, 1.5 px in Field. */
export const markWidth = (p: number): number => lerp(2, 1.5, p)

/** A mark's inset from its band's edges: 3·k, or a quarter of a thin band mid-MORPH. */
export const markInset = (k: number, w: number): number => Math.min(k * R0.inset, w * 0.25)

// ---------------------------------------------------------------------------------------------- Field legibility

/** Transit pin sizes (px, unscaled like text) on the Graha ring and on a 14 px Field ring (R7 as amended by R-O). */
const PIN = { g: { w: 10, h: 9, inset: 2, ow: 0.75 }, f: { w: 6, h: 4.5, inset: 1.5, ow: 0.5 } } as const
/** The least stroke a pin may leave beside it (px). */
export const MARK_MIN = 1
/** Field is drawn in place where its pins keep at least this share of their designed size (T1-05 Placement). */
export const PIN_LEGIBLE = 0.5

export interface PinSize {
  w: number
  h: number
  inset: number
  /** The outline's half width (an outline pin: no point, or open). */
  ow: number
}

/** A pin's size on a band D px deep at scale k: the Graha size on a wide band, the Field size on a 14·k one, between by the band's depth. */
function pinSize(D: number, k: number): PinSize {
  const t = clamp01((D / k - R0.ringW) / 40)
  return { w: lerp(PIN.f.w, PIN.g.w, t), h: lerp(PIN.f.h, PIN.g.h, t), inset: lerp(PIN.f.inset, PIN.g.inset, t), ow: lerp(PIN.f.ow, PIN.g.ow, t) }
}

/** The least inset that keeps a stroke's outer end, cut 1.5 px short of the pin, past the band's own inset (the prototype's `pinInsetMin`). */
const pinInsetMin = (D: number, k: number, z: PinSize, hw: number): number => Math.max(0, R0.pinClear + hw + z.ow + 0.05 - markInset(k, D))

/** The scale at which a pin standing at its longitude on a band D px deep keeps every neighbouring stroke ≥ 1 px (the prototype's `pinFitR`). */
function pinFit(D: number, k: number, hw: number): number {
  const z = pinSize(D, k)
  const room = D - markInset(k, D) - MARK_MIN - (R0.pinClear + hw + z.ow)
  return clamp01(Math.min(room / (z.h + z.inset), (room - pinInsetMin(D, k, z, hw)) / z.h))
}

/**
 * A transit pin on a band D px deep at scale k, beside strokes of half width hw (IN-kakshya §14; the prototype's
 * `transitPin`): its designed size for the band (`pinSize`) at the scale that keeps every neighbouring stroke at least
 * MARK_MIN (`pinFit`), its inset never under what keeps a cut stroke's end clear of it. Its tip stays at its longitude.
 */
export function pinGeom(D: number, k: number, hw: number): PinSize {
  const z = pinSize(D, k)
  const t = pinFit(D, k, hw)
  return { w: z.w * t, h: z.h * t, inset: Math.max(z.inset * t, pinInsetMin(D, k, z, hw)), ow: z.ow }
}

/** The share of their designed size Field's pins keep on a 14·k ring with the 1.5 px Field stroke (the prototype's `fieldScale`). */
export function fieldScale(k: number): number {
  return pinFit(k * R0.ringW, k, markWidth(1) / 2)
}

/** Whether Field holds in place at scale k (else `G` opens it as the F = 600 card). */
export const fieldHolds = (k: number): boolean => fieldScale(k) >= PIN_LEGIBLE

// ---------------------------------------------------------------------------------------------- the loupe

/** The loupe's least mark band (px): the fan is drawn only where its marks have this much depth. */
export const LOUPE_BAND = 16
/** In Field, each of the seven sub-bands needs this much depth, else the fan stands down in Field. */
export const LOUPE_SUB = 4.5
/** The loupe's magnification is at least 3 and at most 6. */
export const LOUPE_M_MIN = 3
export const LOUPE_M_MAX = 6
/**
 * The readout's text: 10 px lines, their em boxes 1 px apart (centres RO_STEP apart): two (`Ar SAV 29` over `Ju BAV 6`),
 * or four (`Ar`, `SAV 29`, `Ju`, `BAV 6`) where four need less radius (long names: Devanagari labels); three where the
 * birth time leaves a value undetermined (`Ar SAV`, `undetermined`, `Ju BAV`: IN-kakshya §4).
 */
export const RO_PX = 10
export const RO_STEP = EM * RO_PX + 1
/** The Varies rule under a word (the kit's SVG form of `.vy`, `.kx-vy`): VY_DROP under its baseline, VY_W thick. */
export const VY_DROP = 3
export const VY_W = 1
/**
 * The background between a Varies rule's foot and the em box of the line under it (IN-kakshya §4): at RO_STEP the
 * rule's foot stood 0.08 px inside that em box, and a Devanagari reph (सूर्य) or i-mātrā (शनि) on the next line touched it
 * at 1×. The line after the rule's line stands this much clear of the rule.
 */
export const VY_CLEAR = 1.5
/** From a line that carries the Varies rule to the next line's centre: its baseline, the rule, VY_CLEAR, half an em box. */
export const RO_STEP_VY = Math.max(RO_STEP, ((ASCENT - DESCENT) / 2) * RO_PX + VY_DROP + VY_W / 2 + VY_CLEAR + (EM * RO_PX) / 2)
/**
 * The line centres (px below the field's centre) of the readout in n lines, the block centred on the field's centre.
 * Three lines are the undetermined form, whose middle line carries the Varies rule: the third stands RO_STEP_VY under it.
 */
export function roLines(n: 2 | 3 | 4): number[] {
  if (n !== 3) return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * RO_STEP)
  const d = (RO_STEP_VY - RO_STEP) / 2
  return [-RO_STEP - d, -d, RO_STEP_VY - d]
}
/** The background between the readout's arc and the mark band (the spec's 48 − 44, at F = 520). */
const FAN_GAP = (4 * 520) / 600
/** A lord's em box keeps this much from the mark band and from the fan's rim: 1 px of background beside a 1 px stroke. */
const LORD_CLEAR = 1.5
/** The fan's rim stays this far inside the hub (126·k), off the Field rings (130·k) and the Lagna radial's start. */
const HUB_CLEAR = 2
/** A depth the radii were set to meet exactly (markIn + depth, less markIn) may read a float's last bit short of it. */
export const FIT_EPS = 1e-9

/** The pair rule's need for two neighbouring lords of advances w1, w2 (em height EM·10): hypot((w1 + w2)/2 + 1, h + 1). */
export const pairNeed = (w1: number, w2: number): number => Math.hypot((w1 + w2) / 2 + 1, EM * BAND_PX + 1)

/** The chord between two neighbouring slots' middles on radius r at magnification M. */
export const lordChord = (r: number, M: number): number => 2 * r * Math.sin((M * SLOT * Math.PI) / 360)

export interface LoupeRadii {
  /** The fan's inner arc (the readout's room). */
  in: number
  markIn: number
  markOut: number
  out: number
  /** The lords' radius. */
  lab: number
  M: number
  /** The widest pair's need and the chord it gets at M. */
  need: number
  chord: number
  /** The radius about a lord's centre that holds its em box, plus LORD_CLEAR. */
  reach: number
  /** Whether the fan is drawn (its mark band ≥ LOUPE_BAND and every pair of lords clear at M). */
  fan: boolean
}

/**
 * The lords' widths at their rest weight and at 600 (the lane in focus takes 600 in 2A-3): the widest a pair can be.
 * `label(c)` is the lord's label in the label script.
 */
export function lordWidths(label: (c: AvContributor) => string, measure: MeasureFn): number[] {
  return KAKSHYA_ORDER.map((c) => Math.max(measure(label(c), BAND_PX, c === 'As' ? 600 : 500), measure(label(c), BAND_PX, 600)))
}

/** The smallest M from 3 at which every neighbouring pair of lords clears on radius `lab` (at most LOUPE_M_MAX), and the need. */
export function loupeM(lab: number, widths: readonly number[]): { M: number; need: number } {
  let need = 0
  for (let i = 0; i + 1 < widths.length; i++) need = Math.max(need, pairNeed(widths[i]!, widths[i + 1]!))
  let M = LOUPE_M_MIN
  while (M < LOUPE_M_MAX && lordChord(lab, M) < need) M++
  return { M, need }
}

/**
 * The loupe's radii at scale k (IN-kakshya §4), the lords' widths, the readout's need (its farthest em-box corner from
 * the centre, +1) and whether Field holds in place (its seven sub-bands then need LOUPE_SUB each). From the centre: the
 * readout inside `in` = max(44k, need); the mark band from markIn = max(48k, in + FAN_GAP) to markOut = 92k, or
 * farther where the band needs its depth (LOUPE_BAND, or 7·LOUPE_SUB where Field holds), never past lab − reach; the
 * lords on `lab` = out − max(11, reach); the rim `out` at 117k, moved out (never past 126k − 2) as far as the band needs
 * for its depth. At F = 600 this is the spec's fan: 44, 48, 92, 106, 117.
 */
export function loupeRadii(k: number, widths: readonly number[], readout: number, holds: boolean): LoupeRadii {
  const reach = Math.max(...widths.map((w) => Math.hypot(w / 2, (EM * BAND_PX) / 2))) + LORD_CLEAR
  const rim = Math.max(R0.lpOut - R0.lpLab, reach)
  const lin = Math.max(k * R0.lpIn, readout)
  const markIn = Math.max(k * R0.lpMarkIn, lin + FAN_GAP)
  const depth = holds ? RINGS.length * LOUPE_SUB : LOUPE_BAND
  const out = Math.min(k * R0.hub - HUB_CLEAR, Math.max(k * R0.lpOut, markIn + depth + rim + reach))
  const lab = out - rim
  const { M, need } = loupeM(lab, widths)
  const markOut = Math.min(Math.max(k * R0.lpMarkOut, markIn + depth), lab - reach)
  const chord = lordChord(lab, M)
  return { in: lin, markIn, markOut, out, lab, M, need, chord, reach, fan: markOut - markIn >= LOUPE_BAND - FIT_EPS && chord >= need }
}

/** The readout's ink keeps this much from the inner arc's centreline: 1 px of background and the arc's 0.5 px half width. */
export const RO_CLEAR = 1.5

/**
 * The readout's need (IN-kakshya §4): the farthest point of its ink from the centre, plus RO_CLEAR, so 1 px of
 * background stays between the readout's ink and the inner arc's. `lines[i]` = [advance, line centre y, size, rule]:
 * each line's em box, and where `rule` is set the Varies rule under it (the advance wide, VY_W thick, VY_DROP under the
 * baseline), which hangs below the em box.
 */
export function readoutNeed(lines: readonly (readonly [number, number, number, boolean?])[]): number {
  return (
    Math.max(
      ...lines.map(([w, y, px, rule]) => {
        const em = Math.hypot(w / 2, Math.abs(y) + (EM * px) / 2)
        const ry = y + ((ASCENT - DESCENT) / 2) * px + VY_DROP
        return rule ? Math.max(em, Math.hypot(w / 2, Math.abs(ry) + VY_W / 2)) : em
      }),
    ) + RO_CLEAR
  )
}

/**
 * The loupe's angle of a longitude: θ_L(λ) = θ(mid) + M·σ·(λ − mid), σ +1 on a clockwise frame and −1 on an
 * anticlockwise one, mid the sign's middle. `theta0` is the frame's angle of `mid`.
 */
export function loupeTheta(theta0: number, mid: number, M: number, clockwise: boolean, lon: number): number {
  return theta0 + M * (clockwise ? 1 : -1) * (lon - mid)
}

/** The loupe's sub-bands at MORPH progress p (Graha: one band markIn–markOut; Field: seven equal bands), the same morph as the rings. */
export function subBands(p: number, fi: number, markIn: number, markOut: number): Band[] {
  const sub = (markOut - markIn) / RINGS.length
  return RINGS.map((g, i) => {
    const fo = markOut - sub * i
    const fin = fo - sub
    const [go, gi] = i === fi ? [markOut, markIn] : i < fi ? [markOut, markOut] : [markIn, markIn]
    return { g, i, rOut: lerp(go, fo, p), rIn: lerp(gi, fin, p) }
  })
}

// ---------------------------------------------------------------------------------------------- transit pins

type P2 = readonly [number, number]

/** Whether a point lies inside a polygon (even-odd). */
function inPoly(p: P2, P: readonly P2[]): boolean {
  let inside = false
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i]!
    const b = P[j]!
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside
  }
  return inside
}

/** The distance from point p to segment [a, b]. */
function pointSeg(p: P2, a: P2, b: P2): number {
  const vx = b[0] - a[0]
  const vy = b[1] - a[1]
  const L2 = vx * vx + vy * vy
  const t = L2 ? clamp01(((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2) : 0
  return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy)
}

/** The shortest distance between segments [a, b] and [c, d] (0 where they cross). */
function segSeg(a: P2, b: P2, c: P2, d: P2): number {
  const cross = (p: P2, q: P2, r: P2): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  const d1 = cross(c, d, a)
  const d2 = cross(c, d, b)
  const d3 = cross(a, b, c)
  const d4 = cross(a, b, d)
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0
  return Math.min(pointSeg(a, c, d), pointSeg(b, c, d), pointSeg(c, a, b), pointSeg(d, a, b))
}

/** The shortest distance from segment [a, b] to polygon P (0 where it touches or enters it). */
export function polyDist(a: P2, b: P2, P: readonly P2[]): number {
  if (inPoly(a, P) || inPoly(b, P)) return 0
  let d = Infinity
  for (let i = 0; i < P.length; i++) d = Math.min(d, segSeg(a, b, P[i]!, P[(i + 1) % P.length]!))
  return d
}

/** Under its own slot's solid or open pin, a stroke shorter than this (6 × its half width) is left out: the pin is the slot's mark (T1-05). */
export const stubMin = (hw: number): number => 6 * hw

/**
 * The outer end of a radial stroke from ra to rz (at points `pt(r)`) that keeps R0.pinClear of background, edge to
 * edge, from a pin polygon P (its outline's half width ow; the stroke's half width hw): rz where it already does, the
 * farthest such end by bisection where it does not, ra where even its start is too near (the prototype's `clearEnd`).
 */
export function clearEnd(pt: (r: number) => P2, ra: number, rz: number, hw: number, P: readonly P2[], ow: number): number {
  const need = R0.pinClear + hw + ow
  const A = pt(ra)
  const gap = (r: number): number => polyDist(A, pt(r), P)
  if (gap(rz) >= need) return rz
  if (gap(ra) < need) return ra
  let lo = ra
  let hi = rz
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2
    if (gap(m) >= need) lo = m
    else hi = m
  }
  return lo
}
