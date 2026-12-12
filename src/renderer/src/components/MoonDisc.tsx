/**
 * The Moon porthole (DESIGN §5 Inspector "Moon porthole", port of the prototype's `moonDisc`): 16 px in a chart tab,
 * 28 in a library row, 56 as the inspector hero. A picture of the engine's phase at birth (`bodies.Mo.phase`,
 * astro-core §2.8), never computed here (D24): the unlit disc `--moon-unlit` with a 1 px `--moon-rim`, and the lit
 * part `--moon-lit`, never stroked, so the lit sliver is the brightest thing in the glyph in both themes.
 *
 * The geometry (moonPath.ts) keeps a crescent at least MIN_SLIVER px wide; the true fraction is in the label
 * (`moonPhaseText`), never the drawn one. The hero's dark-theme glow is U3's (it owns the 56 px use).
 */
import type { MoonPhase } from '@shared/types'
import { moonPhaseText } from '../model/format'
import { moonDiscRadius, moonLitPath } from './moonPath'

/**
 * `decorative`: the disc sits inside a control whose name or description already carries `moonPhaseText` (a chart
 * tab), so the picture is hidden from assistive technology; otherwise it is an image named by that text.
 */
export function MoonDisc({ phase, size, decorative = false }: { phase: MoonPhase; size: number; decorative?: boolean }): React.JSX.Element {
  const c = size / 2
  return (
    <svg
      className="orb"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `Moon at birth: ${moonPhaseText(phase)}` })}
    >
      <circle className="mdisc" cx={c} cy={c} r={moonDiscRadius(size)} />
      <path className="lit" d={moonLitPath(phase, size)} />
    </svg>
  )
}
