/**
 * View bar (DESIGN §5 View bar, 36 high): the present sections with their digit (`aria-keyshortcuts`, title
 * `Overview (1)`; the keycap goes in the compact tier), then the contextual right side (DESIGN §5 View bar table): the
 * chart style and label language segmented controls on Overview (frozen names "Chart style" / "Label language"), the
 * chart style and then the view's own slot on Vargas (Grid / Matrix and Scheme), or the active view's own slot
 * (`ViewBarSlot`, U4 Daśā controls). At 1280 CSS px and wider the inspector is docked, as in the
 * reference, and the bar has no inspector control while it is (⌥⌘I and the palette hide it); once hidden, the bar ends
 * with its toggle, the visible way back. Below 1280 it is a drawer and the bar always ends with its toggle. When the
 * window is too narrow for the tabs and the right side on one line (zoomed to 150–200 %), the right side moves to a second line rather than squeezing the tabs. A tab names its panel
 * (`aria-controls`) only once that panel is mounted (sections mount on first visit). A tab whose chart is still computed
 * (U3 §1 The opening tab) can show its Overview alone (`only`): every other section is `aria-disabled`, drawn in the
 * disabled ink and titled with why, and a press on it says why and changes nothing (its digit says the same: AppShell,
 * keymap `OPENING_KEYMAP`).
 */
import { useCallback, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { DisplaySettings } from '@shared/types'
import { Icon } from '../components/Icon'
import { Keys, Segmented, Txt } from '../components/ui'
import { labelModePatch, type LabelMode } from '../model/names'
import { setViewBarSlotElement, useApp, useViewBarSlotElement } from '../state'
import { panelId, type PresentSection, type SectionId } from './viewRegistry'

export function ViewBar(props: {
  sections: readonly PresentSection[]
  value: SectionId
  /** Sections whose panel is mounted (visited in this tab). */
  mounted: readonly SectionId[]
  onChange: (s: SectionId) => void
  /** The bar's own id prefix (tab ids). */
  idPrefix: string
  /** The showing chart tab's id prefix (its panel ids, TabContent `panelId`). */
  panelPrefix: string
  /** Show the inspector toggle (below 1280 CSS px, where the inspector is a drawer; at 1280 and up while it is hidden). */
  inspectorToggle: boolean
  inspectorOpen: boolean
  onToggleInspector: () => void
  singleKeys: boolean
  /** The one section that can show while the tab's chart is computed; the others are `aria-disabled`. */
  only?: SectionId
}): React.JSX.Element {
  const { sections, value, onChange, idPrefix, only } = props
  const { display, setDisplay, mode, announce } = useApp()
  const refs = useRef(new Map<string, HTMLButtonElement>())
  const right = sections.find((s) => s.id === value)?.right ?? 'slot'
  const slotRef = useCallback((el: HTMLDivElement | null) => setViewBarSlotElement(el), [])
  const off = (s: SectionId): boolean => only !== undefined && s !== only
  // the arrows move among the sections that can show
  const open = sections.filter((s) => !off(s.id))
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const i = open.findIndex((s) => s.id === value)
    let j = -1
    if (e.key === 'ArrowRight') j = (i + 1) % open.length
    else if (e.key === 'ArrowLeft') j = (i - 1 + open.length) % open.length
    else if (e.key === 'Home') j = 0
    else if (e.key === 'End') j = open.length - 1
    const t = open[j]
    if (!t) return
    e.preventDefault()
    onChange(t.id)
    refs.current.get(t.id)?.focus()
  }
  return (
    <div className="viewbar">
      <div role="tablist" aria-label="Workspace" className="secs" onKeyDown={onKey}>
        {sections.map((s) => (
          <button
            key={s.id}
            ref={(el) => {
              if (el) refs.current.set(s.id, el)
              else refs.current.delete(s.id)
            }}
            type="button"
            role="tab"
            className="sec"
            id={`${idPrefix}-tab-${s.id}`}
            aria-controls={props.mounted.includes(s.id) ? panelId(props.panelPrefix, s.id) : undefined}
            aria-selected={s.id === value}
            aria-disabled={off(s.id) || undefined}
            tabIndex={s.id === value ? 0 : -1}
            aria-keyshortcuts={props.singleKeys && !off(s.id) ? String(s.digit) : undefined}
            title={off(s.id) ? waitWords(s.label) : props.singleKeys ? `${s.label} (${s.digit})` : s.label}
            onClick={() => (off(s.id) ? announce(waitWords(s.label)) : onChange(s.id))}
          >
            {props.singleKeys && <kbd aria-hidden="true">{s.digit}</kbd>}
            <Txt>{s.label}</Txt>
          </button>
        ))}
      </div>
      <span className="sp" />
      {right !== 'slot' && (
        <div className="vb-right vb-end">
          <Segmented<DisplaySettings['chartStyle']>
            label="Chart style"
            small
            value={display.chartStyle}
            onChange={(v) => setDisplay({ chartStyle: v })}
            options={[
              { value: 'north', label: <StyleOpt icon="north" text="North" />, title: props.singleKeys ? 'North Indian (s cycles)' : 'North Indian' },
              { value: 'south', label: <StyleOpt icon="south" text="South" />, title: props.singleKeys ? 'South Indian (s cycles)' : 'South Indian' },
              { value: 'east', label: <StyleOpt icon="east" text="East" />, title: props.singleKeys ? 'East Indian (s cycles)' : 'East Indian' },
            ]}
          />
          {right === 'style' && (
            <>
              <span className="vdiv" aria-hidden="true" />
              <Segmented<LabelMode>
                label="Label language"
                small
                value={mode}
                onChange={(v) => setDisplay(labelModePatch(v))}
                options={[
                  { value: 'en', label: 'English' },
                  { value: 'iast', label: 'IAST' },
                  {
                    value: 'hi',
                    label: (
                      <span lang="sa-Deva" className="deva-label">
                        देवनागरी
                      </span>
                    ),
                    title: 'Devanagari',
                  },
                ]}
              />
            </>
          )}
          {/* Vargas: the view's own controls follow in the slot below, which draws its own leading divider. */}
        </div>
      )}
      <div className="vb-slot vb-end" ref={slotRef} hidden={right === 'style'} />
      {props.inspectorToggle && (
        <>
          <span className="vdiv" aria-hidden="true" />
          <button
            type="button"
            className={`ctl ins-toggle${props.inspectorOpen ? ' on' : ''}`}
            aria-label="Inspector"
            aria-pressed={props.inspectorOpen}
            aria-keyshortcuts="Alt+Meta+I"
            title="Inspector (Option-Command-I)"
            onClick={props.onToggleInspector}
          >
            <Icon name="layers" size={14} />
            <span>Inspector</span>
            <Keys chord="alt+mod+i" />
          </button>
        </>
      )}
    </div>
  )
}

/** Why a section cannot show yet (`only`): its title, and what a press on it or its digit says. */
export function waitWords(label: string): string {
  return `${label} shows once the chart is computed`
}

function StyleOpt({ icon, text }: { icon: 'north' | 'south' | 'east'; text: string }): React.JSX.Element {
  return (
    <>
      <Icon name={icon} size={12} />
      {text}
    </>
  )
}

/** A view renders its view-bar controls through this portal (DESIGN §5 View bar table, right side). */
export function ViewBarSlot({ children }: { children: ReactNode }): React.JSX.Element | null {
  const el = useViewBarSlotElement()
  return el ? createPortal(children, el) : null
}
