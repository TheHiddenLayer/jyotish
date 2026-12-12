/**
 * The Varga Strata's element keys (INSTRUMENTS T1-04; docs/spec/redesign/IN-strata.md §7): one Tab stop over the cells
 * (row = scored graha, column = varga), as the Matrix moves: ← → the column, ↑ ↓ the graha, Home / End the row's ends,
 * each clamped at the edges; Enter opens the cell's varga enlarged, Space selects its graha. The arrows, Home, End and
 * Enter are not printable keys; Space is, and is marked ungated, since it acts only on the focused cell (D29 gates the
 * plain keys that act on the view).
 */
import type { InstrumentKey } from '../kit/keys'

/** A cell of the strata: the scored graha's row and the varga's column, in the drawing's order. */
export interface Cell {
  r: number
  c: number
}

/** The cell an arrow, Home or End moves to from `at` in a `rows` × `cols` grid (clamped), or null for another key. */
export function moveCell(key: string, at: Cell, rows: number, cols: number): Cell | null {
  const clamp = (r: number, c: number): Cell => ({ r: Math.max(0, Math.min(rows - 1, r)), c: Math.max(0, Math.min(cols - 1, c)) })
  switch (key) {
    case 'ArrowLeft':
      return clamp(at.r, at.c - 1)
    case 'ArrowRight':
      return clamp(at.r, at.c + 1)
    case 'ArrowUp':
      return clamp(at.r - 1, at.c)
    case 'ArrowDown':
      return clamp(at.r + 1, at.c)
    case 'Home':
      return clamp(at.r, 0)
    case 'End':
      return clamp(at.r, cols - 1)
    default:
      return null
  }
}

/** The bindings at a cell: the moves, Enter (open the varga) and Space (select the graha). */
export function strataKeys(o: { at: Cell; rows: number; cols: number; move: (to: Cell) => void; open: () => void; select: () => void }): InstrumentKey[] {
  const moves = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].map(
    (k): InstrumentKey => ({
      keys: [k],
      run: () => {
        const to = moveCell(k, o.at, o.rows, o.cols)
        if (to) o.move(to)
      },
    }),
  )
  return [...moves, { keys: ['Enter'], run: o.open }, { keys: [' '], gated: false, run: o.select }]
}
