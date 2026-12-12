/**
 * The pending state of a slow series (R-R; INSTRUMENTS-PORT §4.1, §4.11; docs/spec/redesign/IK.md §11). The series'
 * area is laid out at its final size (its box is the layout's, so no other mark or text moves when the series lands),
 * and nothing is drawn inside it: no spinner, no partial series. The readout (or the caption) and the spoken list say
 * `<series>: computing`. A series that reads two requests (kit/cache `useEngineRequests`) stays pending while either is
 * unresolved.
 */
import type { Box } from '../kit/scene'
import { num } from '../kit/scene'

/** The words the readout, the caption and the spoken list say for a series that has not landed. */
export function pendingText(label: string): string {
  return `${label}: computing`
}

/**
 * The series' area inside the instrument's SVG, held and empty (marked for the page checks with `data-pending`); in an
 * HTML body (a ledger), the same box as a `div`.
 */
export function PendingSeries({ label, box, html }: { label: string; box: Box; html?: boolean }): React.JSX.Element {
  const w = box.x1 - box.x0
  const h = box.y1 - box.y0
  if (html) return <div className="inst-pending" data-pending={label} aria-hidden="true" style={{ width: `${num(w)}px`, height: `${num(h)}px` }} />
  return <rect className="inst-pending" data-pending={label} aria-hidden="true" x={num(box.x0)} y={num(box.y0)} width={num(w)} height={num(h)} />
}
