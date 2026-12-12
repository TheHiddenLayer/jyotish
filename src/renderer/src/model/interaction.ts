/**
 * Selection model (display §9.1), synchronised selection across charts (§9.3), aspect announcements (§9.2),
 * and chart keyboard navigation (§9.7). Pure.
 */
import type { PointId } from '@shared/types'
import { houseOfSign, signOfHouse, southRowCol, southSignAt, wrap12, type ChartStyle, type SouthVariant } from './geometry'
import { pointEnglish, signEnglish } from './names'

// ---------------------------------------------------------------------------------------------------
// Selection (display §9.1)
// ---------------------------------------------------------------------------------------------------

export type Selection =
  | { kind: 'graha'; code: PointId; chartId?: string }
  | { kind: 'sign'; s: number; chartId?: string }
  | { kind: 'house'; h: number; chartId: string; lagnaSign: number }
  | null

/** Whether a selection made in `origin` shows in chart `chartId` (display §9.3 `sync.selection`). */
export function selectionVisibleIn(sel: Selection, chartId: string, sync: boolean): boolean {
  if (!sel) return false
  if (sync) return true
  return sel.chartId === undefined || sel.chartId === chartId
}

export type HouseMapping = 'own-lagna' | 'same-sign'

/**
 * The sign (1..12) highlighted in a target chart for a cell selection (display §9.3). Graha selections are
 * resolved by the caller (the graha's own cell in each chart). Returns null for no highlight.
 */
export function mappedSign(sel: Selection, targetLagnaSign: number, mapping: HouseMapping): number | null {
  if (!sel) return null
  if (sel.kind === 'sign') return sel.s
  if (sel.kind === 'house') {
    return mapping === 'own-lagna' ? signOfHouse(sel.h, targetLagnaSign) : signOfHouse(sel.h, sel.lagnaSign)
  }
  return null
}

// ---------------------------------------------------------------------------------------------------
// Aspect announcements (display §9.2)
// ---------------------------------------------------------------------------------------------------

/** "Saturn aspects houses 3, 7, 10 (Libra, Aquarius, Taurus)" — houses counted from the chart lagna, ascending. */
export function aspectAnnouncement(from: PointId, targetSigns: readonly number[], lagnaSign: number): string {
  const rows = [...new Set(targetSigns)]
    .map((s) => ({ s, h: houseOfSign(s, lagnaSign) }))
    .sort((a, b) => a.h - b.h)
  if (rows.length === 0) return `${pointEnglish(from)} aspects no houses`
  return `${pointEnglish(from)} aspects houses ${rows.map((r) => r.h).join(', ')} (${rows.map((r) => signEnglish(r.s - 1)).join(', ')})`
}

// ---------------------------------------------------------------------------------------------------
// Keyboard navigation (display §9.7)
// ---------------------------------------------------------------------------------------------------

const DIGIT_KEYS: Record<string, number> = { '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '0': 10, '-': 11, '=': 12 }

export interface NavContext {
  style: ChartStyle
  mode: 'sequential' | 'spatial'
  southVariant: SouthVariant
  lagnaSign: number
}

/**
 * Next focused sign (1..12) for a key, or null when the key is not a navigation key. Focus is tracked as a sign
 * in every style; in North charts "next cell" means house h+1, which is sign s+1 as well.
 */
export function navigate(current: number, key: string, ctx: NavContext): number | null {
  if (key === 'Home') return ctx.lagnaSign
  if (key === 'End') return signOfHouse(7, ctx.lagnaSign)
  const digit = DIGIT_KEYS[key]
  if (digit !== undefined) return ctx.style === 'north' ? signOfHouse(digit, ctx.lagnaSign) : digit
  const arrows = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown']
  if (!arrows.includes(key)) return null
  if (ctx.mode === 'spatial' && ctx.style === 'south') return spatialSouth(current, key, ctx.southVariant)
  const fwd = key === 'ArrowRight' || key === 'ArrowDown'
  return wrap12(current + (fwd ? 1 : -1))
}

/** display §9.7 `spatial` (South only): move on the 4×4 grid, skipping the centre block; off-grid stays. */
export function spatialSouth(current: number, key: string, variant: SouthVariant): number {
  const [r0, c0] = southRowCol(current, variant)
  const d: Record<string, [number, number]> = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }
  const step = d[key]
  if (!step) return current
  let r = r0 + step[0]
  let c = c0 + step[1]
  while (r >= 0 && r <= 3 && c >= 0 && c <= 3) {
    const s = southSignAt(r, c, variant)
    if (s !== null) return s
    r += step[0]
    c += step[1]
  }
  return current
}

/**
 * Graha focus inside the keyboard house (plan-redesign §4 U2: ↑ / ↓ move between grahas): the next token id in the
 * house's drawn order, or null for the house itself. ↓ from the house enters on the first token, ↑ on the last; past
 * either end the focus returns to the house, so the house is always one step away. An empty house stays on the house.
 */
export function stepToken(ids: readonly string[], current: string | null, dir: 1 | -1): string | null {
  if (!ids.length) return null
  const i = current === null ? -1 : ids.indexOf(current)
  if (i < 0) return dir === 1 ? (ids[0] as string) : (ids[ids.length - 1] as string)
  const j = i + dir
  return j < 0 || j >= ids.length ? null : (ids[j] as string)
}
