/**
 * First-run choice of chart style (display §3: "A first-run dialog MUST ask the user to choose").
 *
 * The shell shows it once the boot chart has settled, and it stays until the user answers: a style button, or Esc,
 * the Close button or a full click on the backdrop, which keep the default. Only an answer records that the question
 * was asked (`writeStyleAsked`, called by the shell's `onChoose`). The window can come up while keys are still going
 * to the app that was in front: for the first moment after it appears (ARM_MS) a key (Enter or Space on the focused
 * style, Esc) and a close are ignored, so a stray key is never taken as the user's choice. A click on a style (a
 * pointer press and release on it) is always an answer.
 */
import { useEffect, useRef, type ReactNode } from 'react'
import type { DisplaySettings } from '@shared/types'
import { Icon } from '../components/Icon'
import { Dialog, Keys } from '../components/ui'
import { useApp } from '../state'

const STYLE_ASKED_KEY = 'jyotish.ui.chartStyleAsked.v1'

/** How long after it appears the dialog ignores keys and closes (shorter than anyone reads it). */
export const ARM_MS = 500

export function readStyleAsked(): boolean {
  try {
    return localStorage.getItem(STYLE_ASKED_KEY) === '1'
  } catch {
    return true // storage unavailable: do not nag on every start
  }
}

export function writeStyleAsked(): void {
  try {
    localStorage.setItem(STYLE_ASKED_KEY, '1')
  } catch {
    // storage unavailable
  }
}

/** `Lagna` is the Sanskrit term, capitalised and tagged as the chart header writes it (`Lagna Karka 19°24′`). */
const lagna = <span lang="sa-Latn">Lagna</span>

const STYLE_CHOICES: readonly { value: DisplaySettings['chartStyle']; name: string; text: ReactNode }[] = [
  {
    value: 'north',
    name: 'North Indian',
    text: <>House-fixed diamond: the {lagna} is always the top-centre house; numbers give the sign in each house.</>,
  },
  { value: 'south', name: 'South Indian', text: <>Sign-fixed 4 × 4 grid: Pisces top-left, signs clockwise; the {lagna} cell carries a slash.</> },
  { value: 'east', name: 'East Indian (Bengal)', text: 'Sign-fixed 3 × 3 grid: Aries top-centre, signs anticlockwise; corner cells split diagonally.' },
]

export function ChartStyleDialog({ current, onChoose }: { current: DisplaySettings['chartStyle']; onChoose: (v: DisplaySettings['chartStyle']) => void }): React.JSX.Element {
  const singleKeys = useApp().display.ui.singleKeyShortcuts
  const armed = useRef(false)
  useEffect(() => {
    const t = window.setTimeout(() => {
      armed.current = true
    }, ARM_MS)
    return () => window.clearTimeout(t)
  }, [])
  /** `pointer`: a click made with a pointer (`detail` > 0; a click a key made has 0). */
  const answer = (v: DisplaySettings['chartStyle'], pointer: boolean): void => {
    if (armed.current || pointer) onChoose(v)
  }
  return (
    <Dialog title="Choose your chart style" onClose={() => answer(current, false)} returnFocus={false}>
      <p>
        Charts can be drawn in the three traditional regional forms. You can switch at any time with the Chart style control in the view bar
        {/* The key is advertised only while it works (D29: single-key shortcuts can be off). */}
        {singleKeys ? (
          <>
            , or by pressing <Keys chord="s" spoken />.
          </>
        ) : (
          '.'
        )}
      </p>
      <ul className="choice-list">
        {STYLE_CHOICES.map((c) => (
          <li key={c.value}>
            <button type="button" className="btn choice with-ico" onClick={(e) => answer(c.value, e.detail > 0)} autoFocus={c.value === current}>
              <Icon name={c.value} size={16} />
              <span>
                <strong>{c.name}</strong>
                {c.value === current && <span className="muted small"> (default)</span>}
                <span className="small"> {c.text}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
