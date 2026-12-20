/**
 * The canvas of one chart tab (P1): every visited section stays mounted in React 19 `<Activity>` (hidden ones keep
 * their state: Daśā expansion, Pañcāṅga date, Transits time), switches run in `startTransition`, and each shown
 * section marks `performance.mark('tab:<id>')` for the e2e timing. A section without a component is absent. The shell
 * keeps every open chart tab mounted the same way (AppShell), so a tab switch keeps all of it too.
 *
 * Each section is memoized with a stable `onSub` of its own, so a section switch or a shell update (a toast, a layer)
 * does not re-render the hidden sections; they re-render for their chart, their sub-view and the contexts they read
 * (settings, selection).
 *
 * Each panel is `role="tabpanel"`, labelled by its view-bar tab (`labelPrefix`), and takes programmatic focus
 * (tabIndex −1): a digit or a palette view command focuses the panel itself, which always lies in the content region
 * ("Strength, tab panel"), never a heading further down that may be scrolled out of view. Ids are per chart tab
 * (`idPrefix`), so no id repeats across the kept tabs.
 *
 * An opening tab (workspace `OpeningTab`; SCOPE C129, IN-sandhi §2 The opening tab) has no chart while it is computed
 * and saved: its Overview renders from the intake's preview (`Overview` with `chart` null), in the same `Section` and
 * `ErrorBoundary` at the same place as the landed chart's Overview, so React keeps the Overview's elements when the
 * chart lands. Every other view renders only once the chart is there.
 */
import { Activity, memo, useCallback, useEffect, type ComponentType } from 'react'
import type { ChartResult } from '@shared/types'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { Dashas } from '../views/Dashas'
import { Jaimini } from '../views/Jaimini'
import { Overview } from '../views/Overview'
import { PanchangaView } from '../views/Panchanga'
import { StrengthSection } from '../views/Strength'
import { Transits } from '../views/Transits'
import { Vargas } from '../views/Vargas'
import { Yogas } from '../views/Yogas'
import { panelId, sectionDef, type SectionId } from './viewRegistry'

/** Registered view components: every section of the view bar (S2 added `yogas`, digit 6). */
type ViewProps = { chart: ChartResult; sub?: string; onSub?: (s: string) => void; idPrefix: string }
const VIEWS: Partial<Record<SectionId, ComponentType<ViewProps>>> = {
  overview: Overview,
  vargas: Vargas,
  dashas: Dashas,
  transits: Transits,
  strength: StrengthSection,
  yogas: Yogas,
  jaimini: Jaimini,
  panchanga: PanchangaView,
}

export function hasView(id: SectionId): boolean {
  return VIEWS[id] !== undefined
}

/**
 * One section's view in its error boundary. `chart` null: the opening tab's Overview (only the overview section renders
 * then), drawn from `preview`; the landing gives the same `Overview` element its chart, and the boundary's new reset key
 * only clears an error.
 */
const Section = memo(function Section(props: { id: SectionId; View: ComponentType<ViewProps>; chart: ChartResult | null; preview: ChartResult | null; sub: string | undefined; onSub: (section: SectionId, sub: string) => void; idPrefix: string }): React.JSX.Element {
  const { id, View, chart, onSub } = props
  const onThisSub = useCallback((s: string) => onSub(id, s), [onSub, id])
  return (
    <ErrorBoundary resetKey={`${id}|${chart ? `${chart.time.jdUt}|${chart.input.place.name}` : 'opening'}`} label={sectionDef(id).label}>
      {chart ? <View chart={chart} sub={props.sub} onSub={onThisSub} idPrefix={props.idPrefix} /> : <Overview chart={null} preview={props.preview} idPrefix={props.idPrefix} />}
    </ErrorBoundary>
  )
})

export const TabContent = memo(function TabContent(props: {
  /**
   * Null while the tab's chart is computed and saved (an opening tab, workspace `OpeningTab`; SCOPE C129): its panel is
   * there and busy, its Overview drawn from `preview`, and every other view mounts when the chart lands.
   */
  chart: ChartResult | null
  /** The opening tab's preview (workspace `OpeningTab.preview`), null where none is current or the tab has its chart. */
  preview: ChartResult | null
  section: SectionId
  visited: readonly SectionId[]
  sub: Partial<Record<SectionId, string>>
  onSub: (section: SectionId, sub: string) => void
  /** This chart tab's id prefix (panel ids, the views' own ids). */
  idPrefix: string
  /** The view bar's id prefix: each panel is labelled by its view-bar tab. */
  labelPrefix: string
}): React.JSX.Element {
  const { chart, preview, section, visited, idPrefix } = props
  useEffect(() => {
    performance.mark(`tab:${section}`)
  }, [section])
  return (
    <>
      {visited.map((id) => {
        const View = VIEWS[id]
        if (!View) return null
        const on = id === section
        return (
          <Activity key={id} mode={on ? 'visible' : 'hidden'}>
            <div role="tabpanel" id={panelId(idPrefix, id)} aria-labelledby={`${props.labelPrefix}-tab-${id}`} aria-busy={chart === null || undefined} className="tab-panel" tabIndex={-1}>
              {(chart || id === 'overview') && <Section id={id} View={View} chart={chart} preview={preview} sub={props.sub[id]} onSub={props.onSub} idPrefix={idPrefix} />}
            </div>
          </Activity>
        )
      })}
    </>
  )
})
