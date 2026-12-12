/**
 * Keyboard shortcuts (`?`): every binding in the keymap table, grouped, with key caps (glyph keys are icons): the
 * shell's, a focused chart's, and every key a view advertises with a keycap (Daśā, Vargas, Yogas, Pañcāṅga and
 * Transit), so no cap on screen names a key the sheet leaves out. When `display.ui.singleKeyShortcuts` is off (D29) the plain-key rows
 * (the shell's and the views') are dimmed and the note says so.
 *
 * The caps are pictures (aria-hidden); each row header carries its keys in words (`spokenKeys`: `Command-K`,
 * `1 to 8`, `Left arrow, Right arrow, …`), so a screen reader hears the key with its action.
 */
import { Fragment } from 'react'
import { Dialog, Keys, SrText, Txt } from '../components/ui'
import { isSingleKey, KEYMAP, spokenKeys, type KeyBinding, type KeyGroup } from './keymap'

/** The groups in reading order: two balanced columns, the shell and a chart's keys, then each view's and the palette's. */
const GROUPS: readonly KeyGroup[] = ['General', 'Charts and tabs', 'Views', 'Inside a chart', 'Daśā', 'Vargas', 'Yogas', 'Pañcāṅga and Transit', 'Command palette']

/** A row that does nothing while single-key shortcuts are off (D29): a shell plain key, or a view's (`gated`). */
function inert(b: KeyBinding): boolean {
  return b.gated === true || (b.handler === 'shell' && isSingleKey(b.keys))
}

/** One row per binding; a digit family (`mod+1` … `mod+9`, the view digits) is one row. */
function rows(group: KeyGroup): KeyBinding[] {
  return KEYMAP.filter((b) => b.group === group && !(b.arg !== undefined && b.arg > 1))
}

/**
 * The keys a row shows: the view digits are the present sections' (`views`, viewRegistry `digitKeys`: `1 … 8` with
 * every view registered; a section without its view would leave its digit out, `1 … 5, 7, 8`), written like a described
 * family; any other binding's own keys.
 */
function rowKeys(b: KeyBinding, views: string): string {
  return b.id === 'view.select' ? views : b.keys
}

/** A described family (`1 … 9, 0, -, =`, `1 … 5, 7, 8`): written out, not first-to-last. (`mod+,` is one chord.) */
function described(keys: string): boolean {
  return keys.includes('…') || keys.includes(', ')
}

/** The last chord of a plain digit family (`mod+1` … `mod+9`). */
function familyLast(b: KeyBinding): KeyBinding | undefined {
  if (b.arg !== 1) return undefined
  const fam = KEYMAP.filter((k) => k.id === b.id && k.scope === b.scope)
  return fam[fam.length - 1]
}

/** The row's key caps (pictures) followed by the same keys in words for screen readers. */
function Chords({ b, views }: { b: KeyBinding; views: string }): React.JSX.Element {
  const keys = rowKeys(b, views)
  const last = described(keys) ? undefined : familyLast(b)
  return (
    <>
      <ChordCaps keys={keys} last={last} />
      <SrText>{spokenKeys(keys, last?.keys)}</SrText>
    </>
  )
}

function ChordCaps({ keys, last }: { keys: string; last: KeyBinding | undefined }): React.JSX.Element {
  if (described(keys)) {
    // A described family: a cap per key and the ellipsis as text, like the digit rows; the commas stay, each held to
    // the cap before it, so `1 … 5, 7, 8` never reads as one run.
    const groups = keys.split(/,\s+/).map((g) => g.trim().split(/\s+/).filter(Boolean))
    return (
      <span className="chords" aria-hidden="true">
        {groups.flatMap((g, gi) =>
          g.map((k, i) => {
            const cap = k === '…' ? <span className="ellipsis">…</span> : <Keys chord={k} />
            return i === g.length - 1 && gi < groups.length - 1 ? (
              <span key={`${gi}.${i}`} className="cap-comma">
                {cap},
              </span>
            ) : (
              <Fragment key={`${gi}.${i}`}>{cap}</Fragment>
            )
          }),
        )}
      </span>
    )
  }
  if (last) {
    return (
      <span className="chords" aria-hidden="true">
        <Keys chord={keys} />
        <span className="ellipsis">…</span>
        <Keys chord={last.keys} />
      </span>
    )
  }
  if (keys.includes(' ')) {
    return (
      <span className="chords" aria-hidden="true">
        {keys.split(' ').map((k) => (
          <Keys key={k} chord={k} />
        ))}
      </span>
    )
  }
  return <Keys chord={keys} />
}

/** `views`: the view digits bound (viewRegistry `digitKeys`), so the digit row lists only those. `opener`: see Dialog. */
export function ShortcutsSheet({ onClose, singleKeys, views, opener }: { onClose: () => void; singleKeys: boolean; views: string; opener?: HTMLElement | null }): React.JSX.Element {
  return (
    <Dialog title="Keyboard shortcuts" onClose={onClose} wide className="shortcuts" opener={opener}>
      {!singleKeys && <p className="muted small">Single-key shortcuts are off: the dimmed rows do nothing until they are turned back on (command palette, “Turn on single-key shortcuts”).</p>}
      <div className="sc-grid">
        {GROUPS.map((g) => (
          <section key={g} className="sc-group" aria-label={g}>
            <h3 className="h-small">
              <Txt>{g}</Txt>
            </h3>
            <table className="sc-table">
              <tbody>
                {rows(g).map((b) => (
                  <tr key={`${b.id}-${b.keys}`} className={!singleKeys && inert(b) ? 'off' : undefined}>
                    <th scope="row">
                      <Chords b={b} views={views} />
                    </th>
                    <td>
                      <Txt>{b.label}</Txt>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </Dialog>
  )
}
