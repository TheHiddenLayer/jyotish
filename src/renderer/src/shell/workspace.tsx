/**
 * Workspace store (SCOPE reconciliation: "chart tabs, open charts, each with its own view state"): the React provider
 * over the DOM-free state and reducer of shell/workspaceModel.ts.
 */
import { createContext, useCallback, useContext, useMemo, useReducer, type ReactNode } from 'react'
import type { JyotishApi } from '@shared/api'
import type { ChartResult, DashaPeriod } from '@shared/types'
import { unwrap } from '../api'
import { expandRequest } from '../model/dasha'
import type { Selection } from '../model/interaction'
import { resolvePeriod } from './timeline'
import type { SectionId } from './viewRegistry'
import { INITIAL_WORKSPACE, workspaceReducer, type Action, type ChartTab, type OpenedChart, type WorkspaceState } from './workspaceModel'

export { INITIAL_WORKSPACE, workspaceReducer, type ChartTab, type OpenedChart, type Overlay, type WorkspaceState } from './workspaceModel'

/**
 * `resolvePeriod` for a period below the tree's eager levels (a PD from the time bar): the missing levels of the new
 * chart are expanded by the engine (`expandDasha` through model/dasha `expandRequest`: the chart's own observer,
 * settings and, for a calendar-year tree, its calendar zone) and the path is walked through them. Null when the path is
 * gone.
 */
export async function refocusPeriod(api: JyotishApi, chart: ChartResult, old: DashaPeriod): Promise<DashaPeriod | null> {
  const tree = chart.dashas[old.system]
  if (!tree) return null
  const loaded = new Map<DashaPeriod, DashaPeriod[]>()
  const kids = (p: DashaPeriod): DashaPeriod[] | undefined => p.children ?? loaded.get(p)
  // Walk the eager part; where it stops short of the old period's level, expand the deepest ancestor found.
  const ancestor = (): DashaPeriod | null => {
    let found: DashaPeriod | null = null
    for (let n = 1; n < old.path.length; n++) {
      const a = resolvePeriod(tree.periods, { ...old, path: old.path.slice(0, n), level: n }, kids)
      if (!a) break
      found = a
    }
    return found
  }
  for (let guard = 0; guard < old.level; guard++) {
    const hit = resolvePeriod(tree.periods, old, kids)
    if (hit) return hit
    const a = ancestor()
    if (!a || kids(a)) return null
    loaded.set(a, unwrap(await api.expandDasha(expandRequest(chart, a, old.level - a.level))))
  }
  return null
}

/**
 * The period a tab's focus takes in its recomputed or re-saved chart `next`, for the `replace` action: undefined when
 * the reducer's own carry is all it needs (`carryFocus`: no period, the same tree, a new birth instant, or a period
 * within the eager levels), else the period `refocusPeriod` finds below the eager levels (null when the path is gone or
 * the expansion fails). One rule for every `replace` (AppShell: a settings recompute, ⌘S, a deleted file's tab;
 * SavedChartChip: the saved instant, a re-resolution), so none drops a PD the time bar or Daśā focused.
 */
export async function carriedPeriod(api: JyotishApi, t: Pick<ChartTab, 'chart' | 'period'>, next: ChartResult): Promise<DashaPeriod | null | undefined> {
  const p = t.period
  if (!p || next === t.chart || next.time.jdUt !== t.chart.time.jdUt) return undefined
  const tree = next.dashas[p.system]
  if (tree === t.chart.dashas[p.system] || p.level <= (tree?.levelsComputed ?? 0)) return undefined
  return refocusPeriod(api, next, p).catch(() => null)
}

/** The `replace` action of a tab's new chart, with the period `carriedPeriod` found when it found one. */
export function replaceAction(id: string, chart: OpenedChart, period: DashaPeriod | null | undefined): Action {
  return period === undefined ? { t: 'replace', id, chart } : { t: 'replace', id, chart, period }
}

export interface WorkspaceApi {
  state: WorkspaceState
  activeTab: ChartTab | null
  dispatch: (a: Action) => void
  /**
   * `section` and `sub`: where a new tab opens (the `open` action); `since`: the `overlayEpoch` when an async open
   * started (see WorkspaceState.overlayEpoch); `behind`: the boot's open, which lands behind a view chosen since.
   */
  open: (chart: OpenedChart, opts?: { section?: SectionId; sub?: string; since?: number; behind?: boolean }) => void
  setSection: (section: SectionId) => void
  setSelection: (id: string, selection: Selection) => void
  setPeriod: (period: DashaPeriod | null) => void
}

const WorkspaceContext = createContext<WorkspaceApi | null>(null)

/** `initial`: the state it starts from (the boot state by default; a test gives one with a chart tab open). */
export function WorkspaceProvider({ children, initial = INITIAL_WORKSPACE }: { children: ReactNode; initial?: WorkspaceState }): React.JSX.Element {
  const [state, dispatch] = useReducer(workspaceReducer, initial)
  const activeTab = state.tabs.find((t) => t.id === state.active) ?? null
  const activeId = activeTab?.id ?? null
  const open = useCallback((chart: OpenedChart, opts?: { section?: SectionId; sub?: string; since?: number; behind?: boolean }) => dispatch({ t: 'open', chart, section: opts?.section, sub: opts?.sub, since: opts?.since, behind: opts?.behind }), [])
  const setSection = useCallback((section: SectionId) => activeId && dispatch({ t: 'section', id: activeId, section }), [activeId])
  const setSelection = useCallback((id: string, selection: Selection) => dispatch({ t: 'selection', id, selection }), [])
  const setPeriod = useCallback((period: DashaPeriod | null) => activeId && dispatch({ t: 'period', id: activeId, period }), [activeId])
  const value = useMemo(() => ({ state, activeTab, dispatch, open, setSection, setSelection, setPeriod }), [state, activeTab, open, setSection, setSelection, setPeriod])
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace(): WorkspaceApi {
  const v = useContext(WorkspaceContext)
  if (!v) throw new Error('useWorkspace outside provider')
  return v
}

/** The chart showing in the active tab (null on Home). */
export function useActiveChart(): ChartResult | null {
  return useWorkspace().activeTab?.chart ?? null
}
