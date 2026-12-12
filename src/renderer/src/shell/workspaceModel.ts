/**
 * Workspace state (SCOPE reconciliation: "chart tabs, open charts, each with its own view state"): the open chart
 * tabs, each keeping its section, sub-view, selection, period focus and visited sections; which tab (or Home) is
 * showing; and the overlay that replaces the header and canvas (intake, Settings). DOM-free (test/ui/shell.test.ts);
 * the React provider is shell/workspace.tsx.
 */
import type { CalcSettings, ChartResult, ChartSummary, DashaPeriod, SavedChartFile, VargaKey } from '@shared/types'
import type { Selection } from '../model/interaction'
import { vargaLagnaSign } from '../model/labels'
import { resolvePeriod } from './timeline'
import type { SectionId } from './viewRegistry'

/** A chart as the workspace holds it (model/openChart.ts opens, recomputes and saves them). */
export interface OpenedChart {
  chart: ChartResult
  /** Library id, or null for an unsaved chart (the sample, or a chart computed without saving). */
  savedId: string | null
  /** The settings the chart was computed with (recompute when the app settings change). */
  calc: CalcSettings
  /** Snapshot and resolution of the opened saved file, compared on every (re)computation. */
  saved: Pick<SavedChartFile, 'settings' | 'resolved'> | null
  /** The sample chart (status: "Sample chart, not saved"). */
  sample?: boolean
}

export interface ChartTab extends OpenedChart {
  id: string
  section: SectionId
  sub: Partial<Record<SectionId, string>>
  selection: Selection
  /** The period focus object (DESIGN §6 focus model), set by the time bar's ← → and by U4. */
  period: DashaPeriod | null
  /** Sections visited in this tab: kept alive with `<Activity>` (P1). */
  visited: SectionId[]
}

/** `compare`: the Compare route over the active tab (views/Compare.tsx, S3), which leaves with that tab. */
export type Overlay = null | { kind: 'settings' } | { kind: 'intake'; edit: boolean } | { kind: 'compare' }

export interface WorkspaceState {
  tabs: ChartTab[]
  /** 'home' or a tab id. */
  active: string
  overlay: Overlay
  library: ChartSummary[]
  /** Bumped to make the library reload. */
  libraryVersion: number
  booting: boolean
  /** The most recently shown chart tab (Home marks its chart active in the library). */
  recent: string | null
  /**
   * Bumped whenever `overlay` changes. An async open records it when it starts; if the overlay changed meanwhile (the
   * user opened the intake while the boot chart or a library chart was computing), the result lands in a tab
   * underneath and the overlay stays (a form being typed in is never wiped).
   */
  overlayEpoch: number
}

export type Action =
  | { t: 'open'; chart: OpenedChart; section?: SectionId; since?: number }
  /** `period`, when given, is the focus already re-resolved in the new chart (a PD needs an IPC expansion). */
  | { t: 'replace'; id: string; chart: OpenedChart; period?: DashaPeriod | null }
  | { t: 'close'; id: string }
  | { t: 'activate'; id: string }
  | { t: 'section'; id: string; section: SectionId }
  | { t: 'sub'; id: string; section: SectionId; sub: string }
  | { t: 'selection'; id: string; selection: Selection }
  | { t: 'period'; id: string; period: DashaPeriod | null }
  | { t: 'overlay'; overlay: Overlay }
  | { t: 'library'; list: ChartSummary[] }
  | { t: 'libraryStale' }
  | { t: 'booted' }
  | { t: 'forgetSaved'; savedId: string }
  /**
   * The file of a chart the intake just saved (model/openChart `openedAfterSave`): the tab still showing that very chart
   * (`was`) takes the file's context, so it is compared with its file on every recompute, as a reopened chart is. A tab
   * whose chart was replaced meanwhile is left as it is.
   */
  | { t: 'attachSaved'; was: ChartResult; chart: OpenedChart }

let tabSeq = 0

/**
 * The opened-chart part of a value. model/openChart returns the tab it was given with its chart fields replaced, and
 * that tab is the one captured when the (async) work started: its section, sub-views and focus must not be written
 * back over what the user did meanwhile.
 */
function chartPart(o: OpenedChart): OpenedChart {
  const { chart, savedId, calc, saved, sample } = o
  return sample === undefined ? { chart, savedId, calc, saved } : { chart, savedId, calc, saved, sample }
}

function mapTab(s: WorkspaceState, id: string, f: (t: ChartTab) => ChartTab): WorkspaceState {
  return { ...s, tabs: s.tabs.map((t) => (t.id === id ? f(t) : t)) }
}

function withOverlay(s: WorkspaceState, overlay: Overlay): WorkspaceState {
  return overlay === s.overlay ? s : { ...s, overlay, overlayEpoch: s.overlayEpoch + 1 }
}

/** The varga a selection was made in (chart ids end in the varga key: `ov-D9`, `vg-big-D9`; D1 views otherwise). */
function selectionVarga(chartId: string): VargaKey {
  const m = /-(D\d+)$/.exec(chartId)
  return (m ? m[1] : 'D1') as VargaKey
}

/**
 * Carry a tab's focus over to a recomputed chart (a settings change moves every daśā boundary and can move a lagna):
 * the period is looked up again by its path in the new tree (null when the path is gone or not loaded), and a bhāva
 * selection takes its chart's new lagna sign. A different birth instant clears the period. A chart that keeps the
 * period's tree (⌘S and a file attached after an intake save spread the chart: `openedAfterSave`) keeps the period
 * itself, a PD expanded below the eager levels included (INT-R w2a item 5: ⌘S with Daśā hidden dropped the time bar's
 * PD, whose path the eager tree cannot resolve). Below the eager levels of a new tree, `carriedPeriod` (workspace.tsx)
 * expands the path first and passes the period in.
 */
function carryFocus(t: ChartTab, next: OpenedChart, period?: DashaPeriod | null): Pick<ChartTab, 'period' | 'selection'> {
  const same = next.chart === t.chart
  let p: DashaPeriod | null = t.period
  if (period !== undefined) p = period
  else if (p && !same && next.chart.dashas[p.system] !== t.chart.dashas[p.system]) {
    p = next.chart.time.jdUt !== t.chart.time.jdUt ? null : resolvePeriod(next.chart.dashas[p.system]?.periods ?? [], p, (x) => x.children)
  }
  let sel = t.selection
  if (sel?.kind === 'house' && !same) {
    const L = vargaLagnaSign(next.chart, selectionVarga(sel.chartId))
    sel = L === null ? null : { ...sel, lagnaSign: L }
  }
  return { period: p, selection: sel }
}

export function workspaceReducer(s: WorkspaceState, a: Action): WorkspaceState {
  switch (a.t) {
    case 'open': {
      // An async open that started before the current overlay was shown leaves it (and an edit intake's tab) alone.
      const keep = a.since !== undefined && a.since !== s.overlayEpoch && s.overlay !== null
      const stayOn = keep && s.overlay?.kind === 'intake' && s.overlay.edit
      const same = a.chart.savedId ? s.tabs.find((t) => t.savedId === a.chart.savedId) : undefined
      if (same) {
        const next = mapTab(s, same.id, (t) => ({ ...t, ...chartPart(a.chart), ...carryFocus(t, a.chart) }))
        if (stayOn) return next
        return keep ? { ...next, active: same.id, recent: same.id } : withOverlay({ ...next, active: same.id, recent: same.id }, null)
      }
      tabSeq += 1
      const section = a.section ?? 'overview'
      const tab: ChartTab = { ...a.chart, id: `tab-${tabSeq}`, section, sub: {}, selection: null, period: null, visited: [section] }
      const next = { ...s, tabs: [...s.tabs, tab] }
      if (stayOn) return next
      return keep ? { ...next, active: tab.id, recent: tab.id } : withOverlay({ ...next, active: tab.id, recent: tab.id }, null)
    }
    case 'replace':
      return mapTab(s, a.id, (t) => ({ ...t, ...chartPart(a.chart), ...carryFocus(t, a.chart, a.period) }))
    case 'close': {
      const i = s.tabs.findIndex((t) => t.id === a.id)
      if (i < 0) return s
      const tabs = s.tabs.filter((t) => t.id !== a.id)
      const next = s.active === a.id ? (tabs[Math.min(i, tabs.length - 1)]?.id ?? 'home') : s.active
      const out = { ...s, tabs, active: next, recent: s.recent === a.id ? (next === 'home' ? null : next) : s.recent }
      // Only an edit intake of the closed tab goes with it, and the Compare route over it (it compares that tab's
      // chart); a new-chart intake or Settings stays open over the neighbour that now shows underneath (closing an
      // unrelated tab never wipes a form being typed in).
      const ownOverlay = (s.overlay?.kind === 'intake' && s.overlay.edit) || s.overlay?.kind === 'compare'
      return ownOverlay && s.active === a.id ? withOverlay(out, null) : out
    }
    case 'activate':
      return withOverlay({ ...s, active: a.id, recent: a.id === 'home' ? s.recent : a.id }, null)
    case 'section':
      return mapTab(s, a.id, (t) => ({ ...t, section: a.section, visited: t.visited.includes(a.section) ? t.visited : [...t.visited, a.section] }))
    case 'sub':
      return mapTab(s, a.id, (t) => ({ ...t, sub: { ...t.sub, [a.section]: a.sub } }))
    case 'selection':
      return mapTab(s, a.id, (t) => ({ ...t, selection: a.selection, period: a.selection ? null : t.period }))
    case 'period':
      return mapTab(s, a.id, (t) => ({ ...t, period: a.period, selection: a.period ? null : t.selection }))
    case 'overlay':
      return withOverlay(s, a.overlay)
    case 'library':
      return { ...s, library: a.list }
    case 'libraryStale':
      return { ...s, libraryVersion: s.libraryVersion + 1 }
    case 'booted':
      return { ...s, booting: false }
    case 'forgetSaved':
      return { ...s, tabs: s.tabs.map((t) => (t.savedId === a.savedId ? { ...t, savedId: null } : t)) }
    case 'attachSaved':
      return { ...s, tabs: s.tabs.map((t) => (t.chart === a.was && t.savedId === a.chart.savedId ? { ...t, ...chartPart(a.chart), ...carryFocus(t, a.chart) } : t)) }
  }
}

export const INITIAL_WORKSPACE: WorkspaceState = { tabs: [], active: 'home', overlay: null, library: [], libraryVersion: 0, booting: true, recent: null, overlayEpoch: 0 }

/**
 * The place whose day Home's Today panel shows: the home place, else the birthplace of the chart shown last (Settings'
 * Home place help: "Not set: Home's Today panel uses the birthplace of the chart shown last"), else none. One rule for
 * the panel (Library `TodayPanel fallbackPlace`) and the status bar's ayanāṃśa today (statusFacts.ts), so the two never
 * name different dates (INT-R q1: the bar read this computer's clock, PST, and named the day before the panel's, IST).
 */
export function recentChartPlace(s: WorkspaceState): ChartResult['input']['place'] | null {
  return s.tabs.find((t) => t.id === s.recent)?.chart.input.place ?? null
}

