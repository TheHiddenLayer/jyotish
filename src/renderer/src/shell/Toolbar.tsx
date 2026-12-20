/**
 * Toolbar (DESIGN §5 Toolbar · tab strip, 44 on `--bg-void`; D25 window chrome): the traffic-light inset, Home, one
 * tab per open chart (the 16 px Moon porthole, name, `Cn · Cn` lagna · Moon sign, `±15 min` only when the birth time is
 * not exact, close ×), `+` for a new chart, and the ⌘K field. Empty toolbar space drags the window; every control is
 * no-drag. The porthole draws the engine's phase at birth (`bodies.Mo.phase`, E5; MoonDisc) and is a picture: the
 * true lit fraction is in the tab's description. A chart without a phase (the browser mock) draws no porthole.
 *
 * The lagna · Moon meta is in the label script, as the charts and tables write signs (`Pi · Aq`, `मी · कुं`), and the
 * time uncertainty in the display's numerals. An unknown birth time states nothing it decides (shell/identity.ts): the
 * meta is the Moon's sign alone after its abbreviation (`Mo Cn`, `Mo Ge/Cn`) where the lagna varies, the porthole is
 * Home's dashed ring where the phase does, and the description says `waxing` or `waning` without the working moment's
 * lit fraction.
 *
 * The tab list is one Tab stop (roving tabindex): the showing tab, else Home (while the new-chart intake shows, no
 * chart tab is "showing"). A tab's name includes its time uncertainty; its description gives lagna and Moon and says
 * that Delete closes it (the × is a pointer target only). A tab whose chart is still being recomputed for new
 * calculation settings shows no lagna · Moon meta until it is current. A tab opened before its chart exists (workspace
 * `OpeningTab`; SCOPE C129) stands in its place in the strip (workspace `order`): its name and time uncertainty from
 * the sheet, the porthole and the meta from the intake's preview of the same instant where it was current at the press
 * (else the porthole's place held empty and no meta), so the tab is the landed chart's width, and a description that
 * says it is computing.
 */
import { useRef, type KeyboardEvent, type MouseEvent } from 'react'
import { toNumerals } from '@shared/format'
import type { CalcSettings, ChartResult, DisplaySettings, MoonPhase } from '@shared/types'
import { Icon } from '../components/Icon'
import { MoonDisc } from '../components/MoonDisc'
import { focusDropped, Keys } from '../components/ui'
import { useWholePixelWidths } from '../measure'
import { accuracyText, moonPhaseText } from '../model/format'
import { langOf, type LabelMode } from '../model/names'
import { useApp } from '../state'
import { phaseOverDayText, portholePhase, tabMeta, timeUnknown } from './identity'
import type { ChartTab } from './workspace'
import type { OpeningTab } from './workspaceModel'
import { SEARCH_PLACEHOLDER } from './commands'

/** Focus the tab list's tab stop once a closed tab has taken focus with it. */
function refocusTabStop(list: HTMLElement): void {
  requestAnimationFrame(() => {
    if (focusDropped(null)) list.querySelector<HTMLElement>('[role="tab"][tabindex="0"]')?.focus()
  })
}

export function Toolbar(props: {
  tabs: readonly ChartTab[]
  /** Tabs whose chart is still computed and saved. */
  openings: readonly OpeningTab[]
  /** Every tab's id in the strip's order, chart tabs and opening tabs alike (workspace `order`). */
  order: readonly string[]
  /** The current calculation settings: a tab computed with others is stale. */
  calc: CalcSettings
  active: string
  onActivate: (id: string) => void
  onClose: (id: string) => void
  onNew: () => void
  onPalette: () => void
}): React.JSX.Element {
  const { tabs, openings, order, active } = props
  // The tooltip's sign names follow the label mode (as the chart header's); the description is English (aria text
  // carries no `lang`).
  const { mode, display } = useApp()
  const script = display.labels.script
  const numerals = display.format.numerals
  const refs = useRef(new Map<string, HTMLButtonElement>())
  const listRef = useRef<HTMLDivElement>(null)
  const ids = ['home', ...order]
  const stop = ids.includes(active) ? active : 'home'
  // Whole-pixel tab widths (each tab as wide as its text would start the next on a fraction of a pixel); a crowded
  // strip still shrinks them (a width, not a min-width). The key is every text that sets a tab's width.
  useWholePixelWidths(
    listRef,
    '.ctab:not(.home)',
    `${script}|${numerals}\n${tabs.map((t) => `${t.chart.input.name}|${t.calc === props.calc ? tabMeta(t.chart, display, mode).text : ''}|${accuracyText(t.chart.input) ?? ''}|${t.chart.bodies.Mo.phase ? 1 : 0}`).join('\n')}\n${openings.map((o) => `${o.input.name}|${o.preview ? tabMeta(o.preview, display, mode).text : ''}|${accuracyText(o.input) ?? ''}|${o.preview?.bodies.Mo.phase ? 1 : 0}`).join('\n')}`,
    'width',
  )
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    // The keys act on the focused tab: a click's activation is a transition and may not have committed yet, so the
    // `active` prop can still name the tab that was showing before.
    const focused = [...refs.current].find(([, el]) => el.contains(e.target as Node))?.[0] ?? active
    const i = ids.indexOf(focused)
    let j = -1
    if (e.key === 'ArrowRight') j = (i + 1) % ids.length
    else if (e.key === 'ArrowLeft') j = (i - 1 + ids.length) % ids.length
    else if (e.key === 'Home') j = 0
    else if (e.key === 'End') j = ids.length - 1
    else if ((e.key === 'Delete' || e.key === 'Backspace') && focused !== 'home') {
      e.preventDefault()
      props.onClose(focused)
      // The closed tab took focus with it: hand it to the tab stop that now shows (the reducer picks it).
      refocusTabStop(e.currentTarget)
      return
    }
    const id = ids[j]
    if (!id) return
    e.preventDefault()
    props.onActivate(id)
    requestAnimationFrame(() => refs.current.get(id)?.focus())
  }
  /** A tab whose chart is still computed and saved (`OpeningTab`), at place `n` in the strip. */
  const openingTab = (o: OpeningTab, n: number): React.JSX.Element => {
    const name = o.input.name
    const acc = accuracyText(o.input)
    const close = (e: MouseEvent): void => {
      e.stopPropagation()
      props.onClose(o.id)
      if (listRef.current) refocusTabStop(listRef.current)
    }
    const descId = `${o.id}-desc`
    // the intake's preview of the same instant, where it was current at the press: the meta and porthole the
    // landed chart will draw, so the tab keeps its width when the chart lands (workspace `OpeningTab.preview`)
    const face = o.preview ? faceOf(o.preview, display, mode) : null
    return (
      <button
        key={o.id}
        ref={(el) => {
          if (el) refs.current.set(o.id, el)
          else refs.current.delete(o.id)
        }}
        type="button"
        role="tab"
        className="ctab"
        aria-selected={o.id === active}
        aria-busy="true"
        tabIndex={o.id === stop ? 0 : -1}
        aria-label={acc ? `${name}, birth time ${acc === 'unknown' ? 'unknown' : `accurate to ${acc}`}` : name}
        aria-describedby={descId}
        aria-keyshortcuts={n < 9 ? `Meta+${n + 1} Delete` : 'Delete'}
        title={`${name}${face ? `: ${face.meta.title}` : ''}, computing${n < 9 ? ` (Command-${n + 1})` : ''}. Delete closes the tab.`}
        onClick={() => props.onActivate(o.id)}
        onAuxClick={(e) => e.button === 1 && close(e)}
      >
        {face ? face.porthole : <span className="tab-ph wait" aria-hidden="true" />}
        <span className="tab-t">
          <span className="tab-name">{name}</span>
          {face && (
            <span className="tab-meta" aria-hidden="true" lang={script === 'hi' ? langOf('hi') : undefined}>
              {face.meta.text}
            </span>
          )}
          {acc && (
            <span className="tab-conf num" aria-hidden="true" title={acc === 'unknown' ? 'Birth time unknown' : `Birth time ${acc}`}>
              {acc === 'unknown' ? 'time?' : toNumerals(acc, numerals)}
            </span>
          )}
        </span>
        <span id={descId} className="visually-hidden">
          {face ? `${face.meta.said} ${face.phaseSaid}` : ''}Computing the chart. Delete closes the tab.
        </span>
        <span className="tab-x" aria-hidden="true" onClick={close}>
          <Icon name="x" size={12} />
        </span>
      </button>
    )
  }
  return (
    <header className="app-toolbar app-header">
      <div className="traffic-space" aria-hidden="true" />
      <div className="ctabs">
        <div ref={listRef} className="ctab-list" role="tablist" aria-label="Open charts" onKeyDown={onKey}>
          <button
            ref={(el) => {
              if (el) refs.current.set('home', el)
              else refs.current.delete('home')
            }}
            type="button"
            role="tab"
            className="ctab home"
            aria-selected={active === 'home'}
            tabIndex={stop === 'home' ? 0 : -1}
            aria-label="Home"
            title="Home: the chart library"
            onClick={() => props.onActivate('home')}
          >
            <Icon name="home" />
          </button>
          {ids.length > 1 && <span className="tab-sep" role="presentation" />}
          {order.map((id, n) => {
            const t = tabs.find((x) => x.id === id)
            if (!t) {
              const o = openings.find((x) => x.id === id)
              return o ? openingTab(o, n) : null
            }
            const { chart } = t
            const { meta, porthole, phaseSaid } = faceOf(chart, display, mode)
            const acc = accuracyText(chart.input)
            const on = t.id === active
            const current = t.calc === props.calc
            const name = chart.input.name
            const close = (e: MouseEvent): void => {
              e.stopPropagation()
              props.onClose(t.id)
              if (listRef.current) refocusTabStop(listRef.current)
            }
            const descId = `${t.id}-desc`
            return (
              <button
                key={t.id}
                ref={(el) => {
                  if (el) refs.current.set(t.id, el)
                  else refs.current.delete(t.id)
                }}
                type="button"
                role="tab"
                className="ctab"
                aria-selected={on}
                tabIndex={t.id === stop ? 0 : -1}
                aria-label={acc ? `${name}, birth time ${acc === 'unknown' ? 'unknown' : `accurate to ${acc}`}` : name}
                aria-describedby={descId}
                aria-keyshortcuts={n < 9 ? `Meta+${n + 1} Delete` : 'Delete'}
                title={`${name}${current ? `: ${meta.title}` : ''}${n < 9 ? ` (Command-${n + 1})` : ''}. Delete closes the tab.`}
                onClick={() => props.onActivate(t.id)}
                onAuxClick={(e) => e.button === 1 && close(e)}
              >
                {porthole}
                {/* One text row on one baseline: the name (13 px), the lagna · Moon meta and the ±time chip (smaller
                    faces) would each be centred on their own line box and sit up to a pixel apart. */}
                <span className="tab-t">
                  <span className="tab-name">{name}</span>
                  {current && (
                    <span className="tab-meta" aria-hidden="true" lang={script === 'hi' ? langOf('hi') : undefined}>
                      {meta.text}
                    </span>
                  )}
                  {acc && (
                    <span className="tab-conf num" aria-hidden="true" title={acc === 'unknown' ? 'Birth time unknown' : `Birth time ${acc}`}>
                      {acc === 'unknown' ? 'time?' : toNumerals(acc, numerals)}
                    </span>
                  )}
                </span>
                <span id={descId} className="visually-hidden">
                  {current ? `${meta.said} ` : ''}
                  {phaseSaid}Delete closes the tab.
                </span>
                <span className="tab-x" aria-hidden="true" onClick={close}>
                  <Icon name="x" size={12} />
                </span>
              </button>
            )
          })}
        </div>
        <button type="button" className="tab-new" aria-label="New chart" aria-keyshortcuts="Meta+N" title="New chart (Command-N)" onClick={props.onNew}>
          <Icon name="plus" size={14} />
        </button>
        <span className="drag-fill" aria-hidden="true" />
      </div>
      <button type="button" className="cmdk" aria-label="Command palette" aria-keyshortcuts="Meta+K" title="Charts, views and commands (Command-K)" onClick={props.onPalette}>
        <Icon name="search" size={14} />
        {/* The placeholder's track is a size container: the words hide whole when the track cannot hold their first
            word and its ellipsis (shell.css `.cmdk-t`), never a sliver of a letter. */}
        <span className="cmdk-t">
          <span>{SEARCH_PLACEHOLDER}</span>
        </span>
        <Keys chord="mod+k" />
      </button>
    </header>
  )
}

/**
 * What the strip draws of a chart beside its name, and says of it: the lagna · Moon meta, or the Moon alone where an
 * unknown birth time decides the lagna (identity.ts `tabMeta`), and the porthole with its words. A chart tab's, and an
 * opening tab's from its preview (workspace `OpeningTab.preview`), so the two are one width.
 */
function faceOf(chart: ChartResult, display: Pick<DisplaySettings, 'labels'>, mode: LabelMode): { meta: ReturnType<typeof tabMeta>; porthole: React.JSX.Element | null; phaseSaid: string } {
  // Typed as always present (E5); a chart from the browser mock may still lack it. Where an unknown birth time decides it
  // (the Moon passes full or new over the birth date) the porthole is Home's dashed ring.
  const atBirth = chart.bodies.Mo.phase as MoonPhase | undefined
  const phase = atBirth ? portholePhase(chart) : null
  const phaseVaries = !!atBirth && phase === null
  // An unknown birth time: the lit fraction is the working moment's (up to ~13 percentage points a day apart), so the
  // description says only the waxing or waning the engine marks fixed.
  const unknown = timeUnknown(chart)
  return {
    meta: tabMeta(chart, display, mode),
    porthole: phase ? <MoonDisc phase={phase} size={16} decorative /> : phaseVaries ? <span className="tab-ph varies" aria-hidden="true" /> : null,
    phaseSaid: phase ? (unknown ? `${phaseOverDayText(phase)}. ` : `Moon at birth ${moonPhaseText(phase)}. `) : phaseVaries ? 'Moon phase at birth depends on the birth time. ' : '',
  }
}
