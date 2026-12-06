/**
 * Crowded-cell label layout (display §7). Deterministic; pure; the measure function is injected so tests can use
 * `measure(text, f) = 0.6 · f · codepoints` (display §7.1) and production can use real font advances.
 */
import { polyBounds, polygonCentroid, type Poly } from './geometry'

export type Measure = (text: string, fontSize: number) => number

export interface LayoutOptions {
  fontMax: number
  fontMin: number
  pad: number
  maxPerRow: number
}

export const DEFAULT_LAYOUT_OPTIONS: LayoutOptions = { fontMax: 13, fontMin: 9, pad: 3, maxPerRow: 3 }

/** display §7.1: lh(f) = floor(1.25·f + 0.5) (9→11, 10→13, 11→14, 12→15, 13→16). */
export function lineHeight(f: number): number {
  return Math.floor(1.25 * f + 0.5)
}

/** display §7.1: gap(f) = 0.4·f. */
export function labelGap(f: number): number {
  return 0.4 * f
}

/** The test measure of display §7.1. */
export const testMeasure: Measure = (text, f) => 0.6 * f * [...text].length

/** display §7.2: horizontal extent of convex polygon R at height y, or null. */
export function chord(R: Poly, y: number): [number, number] | null {
  const xs: number[] = []
  for (let i = 0; i < R.length; i++) {
    const p1 = R[i]
    const p2 = R[(i + 1) % R.length]
    if (!p1 || !p2) continue
    const [x1, y1] = p1
    const [x2, y2] = p2
    if (y1 === y2) {
      if (y === y1) xs.push(x1, x2)
      continue
    }
    if (Math.min(y1, y2) <= y && y <= Math.max(y1, y2)) xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1))
  }
  if (xs.length === 0) return null
  return [Math.min(...xs), Math.max(...xs)]
}

/** display §7.2: usable x-interval for a text row occupying [y0, y1]. */
export function band(R: Poly, y0: number, y1: number, pad: number): [number, number] | null {
  const a = chord(R, y0)
  const b = chord(R, y1)
  if (!a || !b) return null
  const lo = Math.max(a[0], b[0]) + pad
  const hi = Math.min(a[1], b[1]) - pad
  return hi > lo ? [lo, hi] : null
}

export interface PlacedLabel {
  /** Index into the input labels; −1 for the "+N" overflow badge. */
  index: number
  text: string
  x: number
  y: number
  w: number
  h: number
  overflowBadge: boolean
}

export interface LayoutRow {
  y: number
  items: PlacedLabel[]
}

export interface LayoutResult {
  /** Font size in viewBox units, or null if nothing fits even with overflow. */
  font: number | null
  rows: LayoutRow[]
  /** Number of labels hidden behind the "+N" badge. */
  overflow: number
}

/** display §7.3 pack. Returns null when the labels do not fit below `ymax − pad`. */
export function pack(
  R: Poly,
  labels: readonly string[],
  f: number,
  y0: number,
  ymax: number,
  measure: Measure,
  opt: LayoutOptions = DEFAULT_LAYOUT_OPTIONS,
  badgeIndex = -1,
): LayoutRow[] | null {
  const rows: LayoutRow[] = []
  const lh = lineHeight(f)
  const gap = labelGap(f)
  let i = 0
  let y = y0
  while (i < labels.length) {
    if (y + lh > ymax - opt.pad + 1e-9) return null
    const av = band(R, y, y + lh, opt.pad)
    const row: number[] = []
    const widths: number[] = []
    let used = 0
    if (av) {
      for (let j = i; j < labels.length; j++) {
        if (row.length === opt.maxPerRow) break
        const w = measure(labels[j] as string, f)
        const need = row.length === 0 ? w : used + gap + w
        if (need <= av[1] - av[0] + 1e-9) {
          row.push(j)
          widths.push(w)
          used = need
        } else break
      }
    }
    if (av && row.length > 0) {
      let x = (av[0] + av[1]) / 2 - used / 2
      const items: PlacedLabel[] = []
      row.forEach((j, k) => {
        const w = widths[k] as number
        items.push({ index: j, text: labels[j] as string, x, y, w, h: lh, overflowBadge: j === badgeIndex })
        x += w + gap
      })
      rows.push({ y, items })
      i += row.length
    }
    y += lh
  }
  return rows
}

function layoutFonts(
  R: Poly,
  labels: readonly string[],
  measure: Measure,
  opt: LayoutOptions,
  fonts: readonly number[],
  badgeIndex: number,
): { font: number; rows: LayoutRow[] } | null {
  const { ymin, ymax } = polyBounds(R)
  const cy = polygonCentroid(R)[1]
  for (const f of fonts) {
    let best: { score: number; rows: LayoutRow[] } | null = null
    for (let y0 = Math.ceil(ymin + opt.pad); y0 <= ymax - opt.pad; y0++) {
      const rows = pack(R, labels, f, y0, ymax, measure, opt, badgeIndex)
      if (!rows) continue
      if (rows.length === 0) return { font: f, rows }
      const top = (rows[0] as LayoutRow).y
      const bottom = (rows[rows.length - 1] as LayoutRow).y + lineHeight(f)
      const score = Math.abs((top + bottom) / 2 - cy)
      if (best === null || score < best.score - 1e-9) best = { score, rows }
    }
    if (best) return { font: f, rows: best.rows }
  }
  return null
}

/** display §7.3 layout + §7.4 overflow. */
export function layoutLabels(
  R: Poly,
  labels: readonly string[],
  measure: Measure,
  opt: LayoutOptions = DEFAULT_LAYOUT_OPTIONS,
): LayoutResult {
  if (labels.length === 0) return { font: opt.fontMax, rows: [], overflow: 0 }
  const fonts: number[] = []
  for (let f = opt.fontMax; f >= opt.fontMin; f--) fonts.push(f)
  const r = layoutFonts(R, labels, measure, opt, fonts, -1)
  if (r) return { font: r.font, rows: r.rows, overflow: 0 }
  return overflowLayout(R, labels, measure, opt)
}

/** display §7.4: only fontMin is tried; the last labels are replaced by a "+N" badge. */
export function overflowLayout(R: Poly, labels: readonly string[], measure: Measure, opt: LayoutOptions = DEFAULT_LAYOUT_OPTIONS): LayoutResult {
  const n = labels.length
  for (let k = n - 1; k >= 0; k--) {
    const sub = [...labels.slice(0, k), `+${n - k}`]
    const r = layoutFonts(R, sub, measure, opt, [opt.fontMin], k)
    if (r) {
      for (const row of r.rows) for (const it of row.items) if (it.overflowBadge) it.index = -1
      return { font: opt.fontMin, rows: r.rows, overflow: n - k }
    }
  }
  return { font: null, rows: [], overflow: n }
}
