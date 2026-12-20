/**
 * Copy as text (I6; INSTRUMENTS-PORT §4.1; docs/spec/redesign/IK.md §11): one 24 × 24 button that copies the
 * instrument's spoken list, one line per item, to the clipboard. InstrumentCard passes it the same array it renders as
 * the spoken list (`.inst-spoken`; T-A11Y: the two can never differ), built from data, so a collapsed card, which does
 * not render the list, still copies. After a press it says `Copied` or `Could not copy` for 1.2 s, in its `title`, its
 * icon (the check; the cross in `--negative`, so a refusal is seen without a hover) and `data-state` (`copied`,
 * `failed`; `idle` otherwise), which the e2e reads; the app's live region announces
 * the result once (`Copied Kāraka Ladder as text`, `Could not copy Kāraka Ladder`; WCAG 4.1.3: a title is not heard).
 * The 1.2 s are counted from the press (its page-clock instant is kept with the state) in an effect of each press, so a
 * view an `<Activity>` hides in them (its effects torn down) waits, when it shows, only what is left of them, and goes
 * idle at once where none is (review 2: it said `Copied` for good after Settings opened; S14 and S17, wave 3: shown
 * again, it said `Copied` for a full 1.2 s more).
 */
import { useEffect, useState } from 'react'
import { Icon } from '../../components/Icon'
import { useApp } from '../../state'

/** The text Copy as text puts on the clipboard: the spoken list, a line per item. */
export function copyText(lines: readonly string[]): string {
  return lines.join('\n')
}

/** How long the button says `Copied` (ms). */
const COPIED_MS = 1200

/** The button's icon by its state: the note at rest, the check once copied, the cross (in `--negative`) once refused. */
const COPY_ICON = { idle: 'note', copied: 'check', failed: 'x' } as const

export function CopyAsText({ name, lines }: { name: string; lines: readonly string[] }): React.JSX.Element {
  const { announce } = useApp()
  // each press is a new value, with its instant, so a second press within the 1.2 s starts them again
  const [said, setSaid] = useState<{ state: 'idle' | 'copied' | 'failed'; at: number }>({ state: 'idle', at: 0 })
  const state = said.state
  useEffect(() => {
    if (said.state === 'idle') return
    // what is left of the 1.2 s since the press: all of it at the press, less (or none) when shown again later
    const t = window.setTimeout(() => setSaid({ state: 'idle', at: 0 }), Math.max(0, COPIED_MS - (performance.now() - said.at)))
    return () => window.clearTimeout(t)
  }, [said])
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
          setSaid({ state: s, at: performance.now() })
          announce(s === 'copied' ? `Copied ${name} as text` : `Could not copy ${name}`)
        }
        navigator.clipboard.writeText(copyText(lines)).then(
          () => done('copied'),
          () => done('failed'),
        )
      }}
    >
      <Icon name={COPY_ICON[state]} size={12} />
    </button>
  )
}
