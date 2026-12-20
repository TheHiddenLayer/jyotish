/**
 * The kit's key-cap button (docs/spec/redesign/IK.md §11; S14's and S18's requests): one idiom for an instrument's
 * step and zoom controls, a keycap that is a button. Its key is drawn in the cap (`<kbd>`, hidden from a screen
 * reader) and its action is its name and title (`Zoom in`), with the key as `aria-keyshortcuts` where single-key
 * shortcuts are on (D29), in WAI-ARIA's key names: `+` is that attribute's delimiter, so the plus key is `Plus`. A cap
 * that cannot act here (Zoom out at the widest window, a step with nowhere to go) is
 * `aria-disabled` and stays operable, so a press says why it did not move, as its key does (IN-river §6), never a
 * press that does nothing and says nothing. `side` places the cap of a pair in its 24 px hit area (`l` the first, `r`
 * the second; instruments.css `.kcap-btn`); a cap of more than one character (`⇧A`) is `wide`.
 */
import type React from 'react'

export interface CapButtonProps {
  /** The key drawn in the cap (`[`, `−`, `⇧A`). */
  cap: string
  /** The action, the button's name and title (`Previous boundary at the deepest drawn level`). */
  label: string
  /**
   * The key a screen reader is told of (`aria-keyshortcuts`; the plus key as `+` or `Plus`); none where single-key
   * shortcuts are off.
   */
  keys?: string
  /** The cap's place in its pair. */
  side: 'l' | 'r'
  /** The cap cannot act here: drawn muted and still operable, its press saying why (`aria-disabled`). */
  disabled?: boolean
  onClick: () => void
}

/**
 * A shortcut in `aria-keyshortcuts`' key names (WAI-ARIA 1.2): the plus key, alone or after a modifier, is `Plus`,
 * since `+` joins a shortcut's keys (`+` → `Plus`, `Shift++` → `Shift+Plus`), as the keymap's `ariaKeys` writes it;
 * shortcuts stay parted by spaces.
 */
function ariaShortcuts(keys: string): string {
  return keys
    .split(' ')
    .map((k) => (k === '+' ? 'Plus' : k.endsWith('++') ? `${k.slice(0, -1)}Plus` : k))
    .join(' ')
}

export function CapButton(p: CapButtonProps): React.JSX.Element {
  return (
    <button
      type="button"
      className={`kcap-btn ${p.side}${[...p.cap].length > 1 ? ' wide' : ''}`}
      aria-label={p.label}
      aria-keyshortcuts={p.keys === undefined ? undefined : ariaShortcuts(p.keys)}
      aria-disabled={p.disabled === true ? true : undefined}
      title={p.label}
      onClick={p.onClick}
    >
      <kbd aria-hidden="true">{p.cap}</kbd>
    </button>
  )
}
