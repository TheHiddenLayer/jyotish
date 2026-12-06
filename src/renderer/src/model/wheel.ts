/**
 * Nakshatra wheel geometry (display §9.5): viewBox 0 0 400 400, centre (200, 200).
 */
import type { Pt } from './geometry'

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
  natal: 118,
  transit: 88,
  lagnaInner: 60,
} as const

/** SVG angle in degrees (positive clockwise on screen) for a sidereal longitude (display §9.5). */
export function wheelTheta(lon: number, orientation: WheelOrientation, direction: WheelDirection, asc = 0): number {
  if (orientation === 'aries-top') return direction === 'anticlockwise' ? -90 - lon : -90 + lon
  return direction === 'anticlockwise' ? 180 - (lon - asc) : 180 + (lon - asc)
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
  lon: number
  /** Displayed angle after spreading (degrees, in longitude units). */
  shownLon: number
  /** Outward steps of 12 units (0..2). */
  step: number
}

/**
 * Spread labels on a ring (display §9.5): sort by angle, push apart greedily keeping ≥ 9° between centres; if a
 * label cannot be placed, step outward by 12 units (at most 2 steps).
 */
export function spreadRingLabels<T>(items: readonly { item: T; lon: number }[], minSep = 9): RingLabel<T>[] {
  const sorted = [...items].sort((a, b) => a.lon - b.lon)
  const out: RingLabel<T>[] = []
  const lastOnStep: (number | null)[] = [null, null, null]
  for (const it of sorted) {
    let placed = false
    for (let step = 0; step < 3 && !placed; step++) {
      const last = lastOnStep[step] ?? null
      if (last === null || it.lon - last >= minSep) {
        out.push({ item: it.item, lon: it.lon, shownLon: it.lon, step })
        lastOnStep[step] = it.lon
        placed = true
      }
    }
    if (!placed) {
      const last = lastOnStep[0] ?? it.lon
      const shown = last + minSep
      out.push({ item: it.item, lon: it.lon, shownLon: shown, step: 0 })
      lastOnStep[0] = shown
    }
  }
  return out
}
