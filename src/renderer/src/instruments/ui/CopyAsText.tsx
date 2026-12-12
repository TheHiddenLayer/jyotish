/**
 * Copy as text (I6; INSTRUMENTS-PORT §4.1; docs/spec/redesign/IK.md §11): one 24 × 24 button that copies the
 * instrument's spoken list, one line per item, to the clipboard. InstrumentCard passes it the same array it renders as
 * the spoken list (`.inst-spoken`; T-A11Y: the two can never differ), built from data, so a collapsed card, which does
 * not render the list, still copies. After a press it says `Copied` or `Could not copy` for 1.2 s, in its `title`, its
 * icon and `data-state` (`copied`, `failed`; `idle` otherwise), which the e2e reads.
 */
import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'

/** The text Copy as text puts on the clipboard: the spoken list, a line per item. */
export function copyText(lines: readonly string[]): string {
  return lines.join('\n')
}

/** How long the button says `Copied` (ms). */
const COPIED_MS = 1200

export function CopyAsText({ name, lines }: { name: string; lines: readonly string[] }): React.JSX.Element {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<number | null>(null)
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )
  const title = state === 'copied' ? 'Copied' : state === 'failed' ? 'Could not copy' : 'Copy as text'
  return (
    <button
      type="button"
      className="inst-btn"
      data-state={state}
      aria-label={`Copy ${name} as text`}
      title={title}
      onClick={() => {
        const done = (s: 'copied' | 'failed'): void => {
          setState(s)
          if (timer.current !== null) window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setState('idle'), COPIED_MS)
        }
        navigator.clipboard.writeText(copyText(lines)).then(
          () => done('copied'),
          () => done('failed'),
        )
      }}
    >
      <Icon name={state === 'copied' ? 'check' : 'note'} size={12} />
    </button>
  )
}
