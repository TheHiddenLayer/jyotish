/**
 * Workspace state (SCOPE reconciliation: "chart tabs, open charts, each with its own view state"): the open chart
 * tabs, each keeping its section, sub-view, selection, period focus and visited sections; which tab (or Home) is
 * showing; and the overlay that replaces the header and canvas (intake, Settings). DOM-free (test/ui/shell.test.ts);
 * the React provider is shell/workspace.tsx.
 */
import type { CalcSettings, ChartInput, ChartResult, ChartSummary, DashaPeriod, SavedChartFile, VargaKey } from '@shared/types'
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

/**
 * The label of an opening tab's computation and save (SCOPE C60, C129; IN-sandhi §8): the view request the shell sends
 * through the kit's cache (key `<tab id>|the chart`), so the e2e's view switch times it and `hold('the chart')` holds
 * the tab's landing; the Overview's pending state names it (`data-pending`).
 */
export const CHART_REQUEST = 'the chart'

/**
 * A chart tab opened before its chart exists (SCOPE C106, C129): the intake's Expand, once its birth time is resolved
 * and every dialog it asks is answered, opens the new chart's tab at once on its Overview, named by the sheet, while
 * the chart is computed and saved (BirthForm `onOpen`, the view request `the chart`). The tab takes the chart when that
 * lands and keeps its id, so whatever is mounted in it stays mounted (`open` with `into`); closed meanwhile, it opens
 * nothing (the chart is still saved to the library).
 */
export interface OpeningTab {
  id: string
  /** The input the chart is computed from (its name and its birth-time uncertainty are the tab's words meanwhile). */
  input: ChartInput
  /**
   * The intake's live preview of the same instant under the same settings, under the tab's input (BirthForm `ChartJob`),
   * or null where the press came before it was current: the facts the landed chart will state in the strip (lagna ·
   * Moon, the porthole) and over the view (the warning banner), drawn meanwhile so that nothing moves when it lands.
   */
  preview: ChartResult | null
}

/** `compare`: the Compare route over the active tab (views/Compare.tsx, S3), which leaves with that tab. */
export type Overlay = null | { kind: 'settings' } | { kind: 'intake'; edit: boolean } | { kind: 'compare' }

export interface WorkspaceState {
  /** The chart tabs, in the strip's order (`order`). */
  tabs: ChartTab[]
  /** Tabs whose chart is still computed and saved (`OpeningTab`); their places in the strip are in `order`. */
  openings: OpeningTab[]
  /**
   * The id of every open tab, chart tab and opening tab, in the strip's order (U3 §1 The opening tab): a tab joins at the
   * end, and an opening tab that lands keeps its place, so a tab opened while it computed stays after it and of two
   * opening tabs the later never passes the earlier by landing first.
   */
  order: string[]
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
   * Bumped whenever `overlay` changes, and whenever the user chooses the view (`activate`, Home included, and a tab
   * that opens showing). An async open records it when it starts; if the overlay changed meanwhile (the user opened
   * the intake while the boot chart or a library chart was computing), the result lands in a tab underneath and the
   * overlay stays (a form being typed in is never wiped). The boot's open (`behind`) also lands behind a view the user
   * chose meanwhile.
   */
  overlayEpoch: number
}

export type Action =
  /**
   * `section` and `sub` place a new tab: the section it opens on (Overview by default) and that section's sub-view (its
   * default when none), so a tab can open on Strength · Gati (the kit's `window.__verify.openChart`, SCOPE C59). A tab
   * already open on the chart keeps its own. `into`: the opening tab of that id takes the chart (`OpeningTab`), with
   * its id, on its Overview; the showing tab and the overlay stay as they are, and when that tab was closed meanwhile
   * nothing opens. `behind` (the boot's open, with `since`): where `overlayEpoch` moved since and no overlay shows, the
   * user chose a view meanwhile, and the tab joins the strip behind it, which stays shown.
   */
  | { t: 'open'; chart: OpenedChart; section?: SectionId; sub?: string; since?: number; into?: string; behind?: boolean }
  /** A tab opened before its chart exists (`OpeningTab`, its id from `nextTabId`): shown at once, the overlay closed. */
  | { t: 'opening'; tab: OpeningTab }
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

/** A new tab's id (`tab-N`), one sequence for chart tabs and opening tabs, so an opening tab's id is never reused. */
export function nextTabId(): string {
  tabSeq += 1
  return `tab-${tabSeq}`
}

/** The ids of every open tab in the tab strip's order, chart tabs and opening tabs (`OpeningTab`) alike. */
export function tabOrder(s: Pick<WorkspaceState, 'order'>): readonly string[] {
  return s.order
}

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

/** `next`, a view the user chose from `s`: its `overlayEpoch` past `s`'s, the overlay changed or not (`behind`). */
function chosen(s: WorkspaceState, next: WorkspaceState): WorkspaceState {
  return next.overlayEpoch === s.overlayEpoch ? { ...next, overlayEpoch: s.overlayEpoch + 1 } : next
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
      if (a.into !== undefined) {
        const o = s.openings.find((x) => x.id === a.into)
        if (!o) return s
        const landed: ChartTab = { ...a.chart, id: o.id, section: 'overview', sub: {}, selection: null, period: null, visited: ['overview'] }
        // in its own place among the chart tabs: after every chart tab before it in the strip
        const before = new Set(s.order.slice(0, s.order.indexOf(o.id)))
        const k = s.tabs.filter((t) => before.has(t.id)).length
        return { ...s, tabs: [...s.tabs.slice(0, k), landed, ...s.tabs.slice(k)], openings: s.openings.filter((x) => x !== o), recent: s.active === o.id ? o.id : s.recent }
      }
      // An async open that started before the current overlay was shown leaves it (and an edit intake's tab) alone; the
      // boot's (`behind`) also leaves a view the user chose meanwhile showing
      const moved = a.since !== undefined && a.since !== s.overlayEpoch
      const keep = moved && s.overlay !== null
      const stayOn = (keep && s.overlay?.kind === 'intake' && s.overlay.edit) || (moved && a.behind === true && s.overlay === null)
      const same = a.chart.savedId ? s.tabs.find((t) => t.savedId === a.chart.savedId) : undefined
      if (same) {
        const next = mapTab(s, same.id, (t) => ({ ...t, ...chartPart(a.chart), ...carryFocus(t, a.chart) }))
        if (stayOn) return next
        return keep ? { ...next, active: same.id, recent: same.id } : chosen(s, withOverlay({ ...next, active: same.id, recent: same.id }, null))
      }
      const section = a.section ?? 'overview'
      const tab: ChartTab = { ...a.chart, id: nextTabId(), section, sub: a.sub === undefined ? {} : { [section]: a.sub }, selection: null, period: null, visited: [section] }
      const next = { ...s, tabs: [...s.tabs, tab], order: [...s.order, tab.id] }
      if (stayOn) return next
      return keep ? { ...next, active: tab.id, recent: tab.id } : chosen(s, withOverlay({ ...next, active: tab.id, recent: tab.id }, null))
    }
    case 'opening':
      return chosen(s, withOverlay({ ...s, openings: [...s.openings, a.tab], order: [...s.order, a.tab.id], active: a.tab.id }, null))
    case 'replace':
      return mapTab(s, a.id, (t) => ({ ...t, ...chartPart(a.chart), ...carryFocus(t, a.chart, a.period) }))
    case 'close': {
      // the showing tab's neighbour in the strip's order (chart tabs and opening ones alike) shows next
      const i = s.order.indexOf(a.id)
      if (i < 0) return s
      const order = s.order.filter((id) => id !== a.id)
      const tabs = s.tabs.filter((t) => t.id !== a.id)
      const openings = s.openings.filter((o) => o.id !== a.id)
      const next = s.active === a.id ? (order[Math.min(i, order.length - 1)] ?? 'home') : s.active
      const out = { ...s, tabs, openings, order, active: next, recent: s.recent === a.id ? (next === 'home' ? null : next) : s.recent }
      // Only an edit intake of the closed tab goes with it, and the Compare route over it (it compares that tab's
      // chart); a new-chart intake or Settings stays open over the neighbour that now shows underneath (closing an
      // unrelated tab never wipes a form being typed in).
      const ownOverlay = (s.overlay?.kind === 'intake' && s.overlay.edit) || s.overlay?.kind === 'compare'
      return ownOverlay && s.active === a.id ? withOverlay(out, null) : out
    }
    case 'activate':
      return chosen(s, withOverlay({ ...s, active: a.id, recent: a.id === 'home' ? s.recent : a.id }, null))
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

export const INITIAL_WORKSPACE: WorkspaceState = { tabs: [], openings: [], order: [], active: 'home', overlay: null, library: [], libraryVersion: 0, booting: true, recent: null, overlayEpoch: 0 }

/**
 * The place whose day Home's Today panel shows: the home place, else the birthplace of the chart shown last (Settings'
 * Home place help: "Not set: Home's Today panel uses the birthplace of the chart shown last"), else none. One rule for
 * the panel (Library `TodayPanel fallbackPlace`) and the status bar's ayanāṃśa today (statusFacts.ts), so the two never
 * name different dates (INT-R q1: the bar read this computer's clock, PST, and named the day before the panel's, IST).
 */
export function recentChartPlace(s: WorkspaceState): ChartResult['input']['place'] | null {
  return s.tabs.find((t) => t.id === s.recent)?.chart.input.place ?? null
}

