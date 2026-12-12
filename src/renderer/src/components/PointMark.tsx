/**
 * The aṣṭakavarga point mark (display §8.4b, BPHS 66.13–15; owner U6), one component for every view that marks a
 * contributor's point: the Aṣṭakavarga prastāra and the Gocara table's kakṣyā column (Transits). It draws the glyph
 * `display.av.pointGlyph` names:
 *
 * - `rekha-bindu`: the tradition's stroke (rekhā, 4 × 12) for a point and dot (bindu, 5 × 5) for none, each an image
 *   that says which it is.
 * - `digit`: the figure 1 for a point, in the numerals in force. In a prastāra cell (`inCell`) the cell is the mark's
 *   box, so no point is an empty cell (a hidden 0, so the row still reads as figures); standing alone, the 1 sits in a
 *   small box of its own and no point is that box empty, an image that says "no point".
 *
 * Each view styles the mark in its own sheet (`.pmark`, `.pdigit`, `.pdigit.on`, `.rekha`, `.bindu`).
 */
import { toNumerals } from '@shared/format'
import { useApp } from '../state'

export function PointMark({ on, inCell = false }: { on: boolean; inCell?: boolean }): React.JSX.Element {
  const { display } = useApp()
  const n = (x: string): string => toNumerals(x, display.format.numerals)
  if (display.av.pointGlyph === 'digit') {
    if (inCell) return on ? <span className="pmark">{n('1')}</span> : <span className="visually-hidden">{n('0')}</span>
    return (
      <span className={`pmark pdigit${on ? ' on' : ''}`} role="img" aria-label={on ? 'a point' : 'no point'}>
        {on ? n('1') : ''}
      </span>
    )
  }
  return on ? (
    <svg className="pmark" width="4" height="12" viewBox="0 0 4 12" role="img" aria-label="a point (rekhā)">
      <line x1="2" y1="1" x2="2" y2="11" className="rekha" />
    </svg>
  ) : (
    <svg className="pmark" width="5" height="5" viewBox="0 0 5 5" role="img" aria-label="no point (bindu)">
      <circle cx="2.5" cy="2.5" r="2.5" className="bindu" />
    </svg>
  )
}
