/**
 * The instrument card (INSTRUMENTS §1.3; INSTRUMENTS-PORT §4.1; docs/spec/redesign/IK.md §11): the chart-card chrome
 * (`--bg-surface`, 1 px `--line`, 16 px sides, 12 px top and bottom) with a 28 px title row in INSTRUMENTS §1.3's
 * order (the IAST title 600 13 px and its Devanagari 400 12 px where the concept is traditional, an optional note, then
 * on the right the instrument's own controls, Copy as text, and Collapse at the far end), the body (card − 76: a
 * measured mount), a 6 px gap and the 18 px rule line. A full-height card in the 683 px canvas has a 607 px body.
 *
 * Collapse (I1) turns the card into a 48 px rail with its name, Copy as text and Expand set vertically in that order
 * (the title row's own order); it is kept per surface and instrument in
 * localStorage (`jyotish.ui.instrumentCollapsed.v1`, a map `<surface>/<id> → true`), so it survives a restart, and the
 * companion is never touched. Every mounted card of one surface and instrument shows the one stored state (a card in
 * another chart tab follows a collapse at once), and a host whose layout follows it reads it with `useCollapsed` or
 * hears it through `onCollapsedChange`. The card carries `data-min-w`, the drawing's least width (T-TRAD holds it).
 *
 * The title's runs are one inline element, so the space between an IAST run and the next word is kept (the title row
 * is a flex box). The card renders the spoken list itself, from `spoken` (a visually hidden `<ul class="inst-spoken">`,
 * one `<li>` a line, its Devanagari runs and IAST words tagged (`ScriptTxt`), while expanded), always in the
 * accessibility tree after the body, so a screen reader reaches every line; it gives the list's id to the
 * MeasuredMount inside (`SpokenListId`), whose drawing has it as its details (`aria-details`), never as a description
 * (the browser cuts a description of more than a few lines). Copy as text copies the same array (IK.md §11). The card
 * registers the tab's shared selection and hover for the e2e's motion captures (`recordShared`, IK.md §16).
 */
import { useId, useLayoutEffect, useSyncExternalStore, type ReactNode } from 'react'
import { Icon } from '../../components/Icon'
import { Txt } from '../../components/ui'
import { useSelection } from '../../state'
import { recordShared } from '../kit/audit'
import { CopyAsText } from './CopyAsText'
import { SpokenListId } from './MeasuredMount'
import { RuleLine, type RuleLineProps } from './RuleLine'
import { ScriptTxt } from './ScriptTxt'

export const COLLAPSED_KEY = 'jyotish.ui.instrumentCollapsed.v1'

/** The stored collapse states (`<surface>/<id> → true`); empty when storage is missing, refused or malformed. */
export function readCollapsed(): Record<string, true> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '{}')
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return {}
    const out: Record<string, true> = {}
    for (const [k, x] of Object.entries(v)) if (x === true) out[k] = true
    return out
  } catch {
    return {}
  }
}

/** The states storage refused to keep: they last for this session. */
const unstored = new Map<string, boolean>()
const listeners = new Set<() => void>()

/** Stores one card's collapse state (an expanded card's key is removed) and tells every mounted card. */
export function writeCollapsed(key: string, collapsed: boolean): void {
  const all = readCollapsed()
  if (collapsed) all[key] = true
  else delete all[key]
  try {
    localStorage.setItem(COLLAPSED_KEY, JSON.stringify(all))
    unstored.delete(key)
  } catch {
    // storage full or unavailable: the state lasts for this session
    unstored.set(key, collapsed)
  }
  for (const l of [...listeners]) l()
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** Whether the card of `id` on `surface` is collapsed: one state for every mounted card of it, kept across restarts. */
export function useCollapsed(surface: string, id: string): boolean {
  const key = `${surface}/${id}`
  return useSyncExternalStore(
    subscribe,
    () => unstored.get(key) ?? readCollapsed()[key] === true,
    () => readCollapsed()[key] === true,
  )
}

/**
 * Registers the tab's shared selection and hover as this card sees them, for the e2e's motion captures
 * (`window.__verify.shared[id]`, IK.md §16); a leaf of its own, so a hover re-renders nothing else of the card.
 */
function SharedFocusRecord({ id }: { id: string }): null {
  const { selection, hover } = useSelection()
  useLayoutEffect(() => recordShared(id, selection, hover), [id, selection, hover])
  return null
}

export interface InstrumentCardProps {
  /** The instrument id (the registry's and the collapse key's). */
  id: string
  /** The surface the card is on (the view, or `overview` for a slot): collapse is kept per surface. */
  surface: string
  title: string
  /** The Devanagari name, where the concept is traditional. */
  deva?: string
  note?: ReactNode
  /** The instrument's segmented controls and event steppers (24 high). */
  controls?: ReactNode
  /** The spoken list, one line per item: the card renders it, and Copy as text copies exactly these lines. */
  spoken: readonly string[]
  rule: RuleLineProps
  /** The drawing's least width, CSS px. */
  minW: number
  children: ReactNode
  className?: string
  /** Called after Collapse or Expand is pressed on this card, with the new state. */
  onCollapsedChange?: (collapsed: boolean) => void
}

export function InstrumentCard(p: InstrumentCardProps): React.JSX.Element {
  const key = `${p.surface}/${p.id}`
  const collapsed = useCollapsed(p.surface, p.id)
  const titleId = useId()
  const bodyId = useId()
  const spokenId = useId()
  const toggle = (): void => {
    const next = !collapsed
    writeCollapsed(key, next)
    p.onCollapsedChange?.(next)
  }
  const verb = collapsed ? 'Expand' : 'Collapse'
  return (
    <section className={`inst-card${collapsed ? ' inst-collapsed' : ''}${p.className ? ` ${p.className}` : ''}`} data-inst={p.id} data-min-w={p.minW} aria-labelledby={titleId}>
      <div className="inst-h">
        <h2 id={titleId} className="inst-t">
          <span>
            <Txt>{p.title}</Txt>
          </span>
          {p.deva && (
            <span className="inst-deva" lang="sa-Deva">
              {p.deva}
            </span>
          )}
        </h2>
        {!collapsed && p.note && <span className="inst-note">{p.note}</span>}
        {!collapsed && <span className="inst-grow" />}
        {!collapsed && p.controls}
        <CopyAsText name={p.title} lines={p.spoken} />
        <button type="button" className="inst-btn inst-col" aria-expanded={!collapsed} aria-controls={bodyId} aria-label={`${verb} ${p.title}`} title={`${verb} (kept for this view)`} onClick={toggle}>
          <Icon name={collapsed ? 'chevr' : 'chevd'} size={12} />
        </button>
      </div>
      <div id={bodyId} className="inst-b" hidden={collapsed}>
        {!collapsed && <SpokenListId value={spokenId}>{p.children}</SpokenListId>}
      </div>
      {!collapsed && (
        <ul id={spokenId} className="visually-hidden inst-spoken">
          {p.spoken.map((line, i) => (
            <li key={i}>
              <ScriptTxt>{line}</ScriptTxt>
            </li>
          ))}
        </ul>
      )}
      {!collapsed && <RuleLine {...p.rule} />}
      <SharedFocusRecord id={p.id} />
    </section>
  )
}
