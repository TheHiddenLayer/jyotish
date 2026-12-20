/**
 * The 1-D interval label packer (INSTRUMENTS-PORT §4.1, prototypes 04 and 07; docs/spec/redesign/IK.md §6). Labels on
 * one axis keep their order and stand at least `gap` px apart, each as near its anchor as the others allow: a crowded
 * run is centred on the mean of its anchors and clamped inside [lo, hi]. When the labels cannot all fit, the least
 * important go first (highest `rank`, then the last) and are returned (`dropped`). A label left out is never dropped
 * silently (SCOPE C21): the caller lists each in words in its card's note, and its title, spoken list and Copy as text
 * name it. A moved label's leader runs from its anchor to 2 px short of its box.
 */
import { LEADER_CLEAR_PX } from './ring'
import type { Box, Pt } from './scene'

export interface Pack1dItem<T> {
  item: T
  /** Where the label belongs on the axis (its centre, ideally). */
  anchor: number
  /** Its extent along the axis (px). */
  size: number
  /** Lower ranks are kept first when the axis is too short (default 0). */
  rank?: number
}

export interface Packed<T> {
  item: T
  anchor: number
  /** Its centre on the axis after packing. */
  at: number
  start: number
  end: number
  moved: boolean
}

export interface Pack1dResult<T> {
  placed: Packed<T>[]
  dropped: T[]
}

interface Run {
  from: number
  to: number
  centre: number
  len: number
}

/** Packs labels on [lo, hi] at least `gap` apart, in anchor order. */
export function pack1d<T>(items: readonly Pack1dItem<T>[], lo: number, hi: number, gap: number): Pack1dResult<T> {
  const kept = [...items]
  const dropped: T[] = []
  const total = (xs: readonly Pack1dItem<T>[]): number => xs.reduce((s, x) => s + x.size, 0) + gap * Math.max(0, xs.length - 1)
  while (kept.length && total(kept) > hi - lo + 1e-9) {
    let worst = kept.length - 1
    for (let i = kept.length - 1; i >= 0; i--) if ((kept[i]!.rank ?? 0) > (kept[worst]!.rank ?? 0)) worst = i
    dropped.push(kept.splice(worst, 1)[0]!.item)
  }
  const seq = kept.map((it, i) => ({ ...it, i })).sort((a, b) => a.anchor - b.anchor || a.i - b.i)
  const lenOf = (from: number, to: number): number => total(seq.slice(from, to + 1))
  const place = (from: number, to: number): number => {
    let sum = 0
    for (let j = from; j <= to; j++) sum += seq[j]!.anchor
    const len = lenOf(from, to)
    return Math.min(Math.max(sum / (to - from + 1), lo + len / 2), hi - len / 2)
  }
  const runs: Run[] = []
  for (let k = 0; k < seq.length; k++) {
    runs.push({ from: k, to: k, centre: place(k, k), len: seq[k]!.size })
    for (;;) {
      const last = runs[runs.length - 1]!
      const prev = runs[runs.length - 2]
      if (!prev) break
      if (last.centre - last.len / 2 - (prev.centre + prev.len / 2) >= gap - 1e-9) break
      runs.splice(runs.length - 2, 2, { from: prev.from, to: last.to, centre: place(prev.from, last.to), len: lenOf(prev.from, last.to) })
    }
  }
  const placed: Packed<T>[] = []
  for (const r of runs) {
    let x = r.centre - r.len / 2
    for (let j = r.from; j <= r.to; j++) {
      const s = seq[j]!
      const at = x + s.size / 2
      placed.push({ item: s.item, anchor: s.anchor, at, start: x, end: x + s.size, moved: Math.abs(at - s.anchor) > 1e-9 })
      x += s.size + gap
    }
  }
  return { placed, dropped }
}

/**
 * A leader from an anchor on an axis at y = `from` to a label box above or below it: straight to the box's nearest
 * x (clamped to the box), ending 2 px short of the box's near edge.
 */
export function leader1d(anchor: number, from: number, box: Box): Pt[] {
  const x = Math.min(Math.max(anchor, box.x0), box.x1)
  const y = from > box.y1 ? box.y1 + LEADER_CLEAR_PX : box.y0 - LEADER_CLEAR_PX
  return [
    [anchor, from],
    [x, y],
  ]
}
