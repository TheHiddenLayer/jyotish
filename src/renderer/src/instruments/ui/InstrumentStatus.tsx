/**
 * The status bar's bus-driven item (A6; INSTRUMENTS-PORT §3.3, §4.8; docs/spec/redesign/IK.md §10, §13), mounted once
 * in the status bar. While the active tab holds a trial offset from the Sandhi ladder it reads `Trial +4:12 · not the
 * recorded time` in `--caution` (a status item, `data-st="instrument"`: measured by the bar's fit and never given way,
 * the others give way first); otherwise it renders nothing, so the bar is exactly as it was.
 *
 * Mounted on every screen, it is also where the kit's per-window driver runs (kit/cache `useInstrumentTabs`: the idle
 * prefetcher for the active tab's chart and bus state and the display's home place, and dropping what belongs to tabs that have closed), since
 * INSTRUMENTS-PORT §3.3 gives the kit this mount and the header's and no other (IK.md §13); and where the e2e's open of
 * a saved chart on one view is registered (`window.__verify.openChart`, SCOPE C81; IK.md §16): the chart opened as the
 * palette opens it (model/openChart `openSavedChart`, then the workspace's `open`), its tab's first view the one named,
 * other views' sub-views preset where asked (the workspace's `sub` action, at the commit that adds the tab); and
 * T-STATE's read of the active tab's chart (`window.__verify.activeChart`, IK.md §16). Both read the workspace as
 * last committed (a ref set in a layout effect), never a list a render before kept. A move of a tab's view instant that
 * the bus refuses (outside the transit chart's span, SCOPE C90) is announced here, once for every writer:
 * `DATE_RANGE_MESSAGE` in the app's live region.
 */
import { useEffect, useLayoutEffect, useRef } from 'react'
import type { JyotishApi } from '@shared/api'
import type { ChartResult } from '@shared/types'
import { toNumerals } from '@shared/format'
import { Icon } from '../../components/Icon'
import { Txt } from '../../components/ui'
import { openSavedChart } from '../../model/openChart'
import { DATE_RANGE_MESSAGE } from '../../model/parseInput'
import { SECTION_DEFS, type SectionId } from '../../shell/viewRegistry'
import { useWorkspace } from '../../shell/workspace'
import { tabOrder } from '../../shell/workspaceModel'
import { useApp } from '../../state'
import { registerChartHook, registerOpenHook } from '../kit/audit'
import { onInstantRefused, useTabBus } from '../kit/bus'
import { useInstrumentTabs } from '../kit/cache'
import { trialStatusText } from '../kit/format'

/** The item's whole text ('' when it is not drawn), for the status bar's fit. */
export function useInstrumentStatusText(): string {
  const { display } = useApp()
  const tabId = useWorkspace().activeTab?.id ?? null
  const { trialOffsetMs } = useTabBus(tabId)
  return tabId === null || trialOffsetMs === 0 ? '' : toNumerals(trialStatusText(trialOffsetMs), display.format.numerals)
}

/** What the e2e's hooks read of the app, as last committed. */
interface Now {
  api: JyotishApi
  calc: ReturnType<typeof useApp>['calc']
  open: ReturnType<typeof useWorkspace>['open']
  savedIds: readonly (string | null)[]
  chart: ChartResult | null
}

/** Sub-views to preset in the tab of a saved chart once a commit holds it (the open hook's `subs`). */
interface Presets {
  savedId: string
  subs: readonly (readonly [SectionId, string])[]
}

/** The ids a view's sub-views have, listed for a refusal (`none` for a view without). */
const subIds = (view: (typeof SECTION_DEFS)[number]): string[] => (view.subs ?? []).map((v) => v.id)
const listed = (ids: readonly string[]): string => (ids.length ? ids.join(', ') : 'none')

/**
 * The e2e's hooks (IK.md §16), registered once and read through a ref the layout effect sets at each commit:
 * - the open of a saved chart in a new tab on one view (SCOPE C81), on its sub-view where named (S16: Strength's Gati),
 *   with other views' sub-views preset where `subs` names them (S16's key 5 from the Overview: Strength on Gati): null
 *   once the open is dispatched, else why none was (a view the view bar has not, a sub-view the view has not, a preset
 *   of the view the tab opens on, no saved chart of the name, its tab still open, the library or the chart unread). The
 *   presets are set through the workspace's `sub` action in the layout effect of the commit that adds the tab, before
 *   the browser paints it and before any other view of it can show;
 * - T-STATE's read of the active tab's chart: its unknown-time record, the engine's `SUNRISE_POLAR` warning, its
 *   instant (`time.jdUt`) and its place (`input.place`).
 */
function useVerifyHooks(): void {
  const { state, activeTab, open, dispatch } = useWorkspace()
  const { api, calc } = useApp()
  const now = useRef<Now>({ api, calc, open, savedIds: [], chart: null })
  const presets = useRef<Presets | null>(null)
  useLayoutEffect(() => {
    now.current = { api, calc, open, savedIds: state.tabs.map((t) => t.savedId), chart: activeTab?.chart ?? null }
    const p = presets.current
    const tab = p === null ? undefined : state.tabs.find((t) => t.savedId === p.savedId)
    if (p === null || tab === undefined) return
    presets.current = null
    for (const [section, sub] of p.subs) dispatch({ t: 'sub', id: tab.id, section, sub })
  })
  useEffect(() => {
    registerOpenHook(async (name, section, sub, subs) => {
      const view = SECTION_DEFS.find((d) => d.id === section)
      if (!view) return `no view is named ${section} (${SECTION_DEFS.map((d) => d.id).join(', ')})`
      if (sub !== undefined && !subIds(view).includes(sub)) return `${section} has no sub-view ${sub} (${listed(subIds(view))})`
      const preset: (readonly [SectionId, string])[] = []
      for (const [v, u] of Object.entries(subs ?? {})) {
        const other = SECTION_DEFS.find((d) => d.id === v)
        if (!other) return `no view is named ${v} (${SECTION_DEFS.map((d) => d.id).join(', ')})`
        if (other.id === view.id) return `${section} is the view the tab opens on: its sub-view is the third argument, not a preset`
        if (!subIds(other).includes(u)) return `${v} has no sub-view ${u} (${listed(subIds(other))})`
        preset.push([other.id, u])
      }
      const list = await now.current.api.listCharts()
      if (!list.ok) return `the library could not be read: ${list.error.message}`
      const saved = list.value.find((c) => c.name === name)
      if (!saved) return `no saved chart is named ${name}`
      if (now.current.savedIds.includes(saved.id)) return `the tab of ${name} is open: a new tab is opened only once it is closed`
      const { api: a, calc: c, open: o } = now.current
      try {
        const chart = await openSavedChart(a, saved.id, c)
        presets.current = preset.length ? { savedId: saved.id, subs: preset } : null
        o(chart, { section: view.id, ...(sub === undefined ? {} : { sub }) })
      } catch (e) {
        return `${name} could not be opened: ${e instanceof Error ? e.message : String(e)}`
      }
      return null
    })
    registerChartHook(() => {
      const chart = now.current.chart
      return chart
        ? {
            unknownTime: chart.unknownTime != null,
            polar: chart.warnings.some((w) => w.code === 'SUNRISE_POLAR'),
            jdUt: chart.time.jdUt,
            place: { lat: chart.input.place.lat, lon: chart.input.place.lon },
          }
        : null
    })
    return () => {
      registerOpenHook(null)
      registerChartHook(null)
    }
  }, [])
}

/**
 * Each refused move of a view instant (kit/bus `setInstant`, SCOPE C90) is announced: `DATE_RANGE_MESSAGE`, after the
 * task that refused it, so a writer's own words in that task never replace it in the one live region (IK.md §10).
 */
function useInstantRefusals(): void {
  const { announce } = useApp()
  useEffect(() => {
    let timer: number | undefined
    const off = onInstantRefused(() => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => announce(DATE_RANGE_MESSAGE), 0)
    })
    return () => {
      off()
      window.clearTimeout(timer)
    }
  }, [announce])
}

export function InstrumentStatus(): React.JSX.Element | null {
  const { state, activeTab } = useWorkspace()
  const { display } = useApp()
  useInstantRefusals()
  // every open tab, opening tabs included (U3 §1 The opening tab): a chart tab opened or closed while an opening tab
  // computes leaves that tab's `the chart` entry and its bus record (the Sandhi state Expand opened) in place
  useInstrumentTabs(
    tabOrder(state),
    activeTab?.id ?? null,
    activeTab?.chart ?? null,
    display.home.place,
  )
  useVerifyHooks()
  const text = useInstrumentStatusText()
  if (!text) return null
  return (
    <span data-st="instrument" className="st inst-status">
      <Icon name="clock" size={12} />
      <span>
        <Txt>{text}</Txt>
      </span>
    </span>
  )
}
