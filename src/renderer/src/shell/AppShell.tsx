/**
 * The shell (DESIGN §2.3 grid: toolbar 44 · chart header (identity row + view bar 36) · main · time bar 48 · status 24;
 * inspector 320): chart tabs, Home, the Settings route, the intake sheet (modal, over Home or the chart), the command
 * palette, the keyboard dispatcher, and the dialogs. Below the reference height only the content region scrolls (window
 * fit); below 1280 CSS px (zoomed in) the inspector becomes an overlay drawer; in a window under 600 CSS px high (zoomed
 * in further) the chart header is the top of the content region and scrolls with it (media.ts SHORT_QUERY).
 *
 * Every open chart tab stays mounted (`TabPane`: hidden in `<Activity>` and detached from the document while another
 * shows), so a tab switch keeps all of its view state (Pañcāṅga date, Transit time, Daśā expansion), and the one
 * content scroller remembers its offset per tab and section (a section opens where it was left, at its top on the
 * first visit).
 */
import { Activity, memo, startTransition, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import type { CalcSettings, ChartResult, ChartSummary, DashaPeriod, DisplaySettings } from '@shared/types'
import { errorText } from '../api'
import { Icon } from '../components/Icon'
import { Dialog, focusDropped, restoreFocus } from '../components/ui'
import { Inspector, keepInspectorFocus } from '../components/Inspector'
import { useLibraryStatus } from '../components/LibraryStatus'
import type { SaveState } from '../components/SavedChartChip'
import { computeSample, openedAfterSave, openSavedChart, readLast, recomputeChart, saveToLibrary, writeLast } from '../model/openChart'
import { themeName } from '../model/format'
import { labelModePatch } from '../model/names'
import type { Selection } from '../model/interaction'
import { tabBus, toNow } from '../instruments/kit/bus'
import { ENGINE_CACHE } from '../instruments/kit/cache'
import { openSandhiState } from '../instruments/sandhi/open'
import { dirtyLabel, runVargaSequence, SelectionProvider, useApp, useRegisteredViewCommands, useToasts, toastStore, type Toast } from '../state'
import { useTheme } from '../theme'
import { BirthForm, type ChartJob, type ComputedChart } from '../views/BirthForm'
import { ChartHeader, OpeningHeader } from './ChartHeader'
import { ChartStyleDialog, readStyleAsked, writeStyleAsked } from './ChartStyleDialog'
import { CommandPalette } from './CommandPalette'
import type { Command } from './commands'
import { DefaultsNotice } from './DefaultsNotice'
import { HelpDialog } from './HelpDialog'
import { chordOf, KEYMAP, OPENING_KEYMAP, resolveKey, viewScope, type KeyScope } from './keymap'
import { Library } from './Library'
import { trackDevicePixel } from './devicePixel'
import { NARROW_QUERY, SHORT_QUERY, useMedia } from './media'
import { SettingsRoute } from './SettingsRoute'
import { Compare } from '../views/Compare'
import { ShortcutsSheet } from './ShortcutsSheet'
import { StatusBar, useAppInfo } from './StatusBar'
import type { Restated } from './statusOrder'
import { hasView, TabContent } from './TabContent'
import { TimeBar } from './TimeBar'
import { Toolbar } from './Toolbar'
import { ViewBar, waitWords } from './ViewBar'
import { digitKeys, panelId, presentSections, sectionByDigit, type SectionId } from './viewRegistry'
import { INITIAL_WORKSPACE, carriedPeriod, replaceAction, useWorkspace, type ChartTab, type WorkspaceApi } from './workspace'
import { forgetOpening, openPending, type SavedChart } from './opening'
import { recentChartPlace, type OpeningTab } from './workspaceModel'

/** The palette's glyph per view, one per view (Icon.tsx has no glyph made for Yogas yet; S2 may add one). */
const SECTION_ICON: Record<SectionId, Command['icon']> = {
  overview: 'layers',
  vargas: 'grid',
  dashas: 'timeline',
  transits: 'clock',
  strength: 'scale',
  yogas: 'check',
  jaimini: 'target',
  panchanga: 'cal',
}

const MAC = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform)
/** The sections an opening tab shows (workspace `OpeningTab`): its Overview alone, until its chart lands. */
const OPENING_SECTIONS: readonly SectionId[] = ['overview']
const NO_SUBS: Partial<Record<SectionId, string>> = {}
const STYLES: readonly DisplaySettings['chartStyle'][] = ['north', 'south', 'east']

function isTyping(el: Element | null): boolean {
  if (!el) return false
  const t = el.tagName
  if (t === 'TEXTAREA' || t === 'SELECT' || (el as HTMLElement).isContentEditable) return true
  return t === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range', 'color'].includes((el as HTMLInputElement).type)
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false
  const ka = Object.keys(a)
  const kb = Object.keys(b)
  return ka.length === kb.length && ka.every((k) => deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}

type LayerKind = 'palette' | 'shortcuts' | 'help'
/** A layer (palette, shortcuts sheet, Help) and the element focus returns to when it closes (see `openLayer`). */
type Layer = null | { kind: LayerKind; opener: HTMLElement | null }
/** The inspector drawer below 1280 CSS px: who opened it, and whether focus moves into it. */
type Drawer = null | { opener: HTMLElement | null; focusIn: boolean }

/** Palette previews of saved charts, valid for one calculation and one library version. */
interface PreviewCache {
  calc: CalcSettings | null
  lib: number
  charts: Readonly<Record<string, ChartResult>>
}
const NO_PREVIEWS: PreviewCache = { calc: null, lib: -1, charts: {} }

/** The focused element when it is page content (not inside a dialog or the palette): the opener a layer returns to. */
function pageFocus(): HTMLElement | null {
  const at = document.activeElement
  return at instanceof HTMLElement && at !== document.body && !at.closest('[role="dialog"]') ? at : null
}

/**
 * DESIGN §2.3: at 1280 CSS px and up the inspector is docked (every reference render shows it). The stored
 * `display.ui.inspectorOpen` defaults to false (plan PR U1), so each profile is given the docked default once; this
 * marker records that, and from then on the setting holds the user's own choice (⌥⌘I, the palette, and the view bar's
 * toggle, which shows while the inspector is hidden). Goes when the settings default itself changes (Requests: U8a).
 */
const INSPECTOR_DOCKED_KEY = 'jyotish.ui.inspectorDocked.v1'

function inspectorDockedGiven(): boolean {
  try {
    return localStorage.getItem(INSPECTOR_DOCKED_KEY) === '1'
  } catch {
    return true // storage unavailable: keep the stored setting
  }
}

function recordInspectorDocked(): void {
  try {
    localStorage.setItem(INSPECTOR_DOCKED_KEY, '1')
  } catch {
    // storage unavailable
  }
}

/** Content keys of the routes, which open at their top; any other key (Home, `<tab>:<section>`) keeps its offset. */
const ROUTE_KEYS = new Set(['settings', 'compare'])

export function AppShell(): React.JSX.Element {
  const app = useApp()
  const { api, calc, display, setDisplay, notify, announce } = app
  useTheme(display)
  const ws = useWorkspace()
  const { state, activeTab: tab, dispatch, open: openTab, setSelection } = ws
  const info = useAppInfo()
  const vault = useLibraryStatus(state.libraryVersion)
  // The open layer, and the opener the last one recorded (kept after it closes, for a layer opened from it).
  const [layers, setLayers] = useState<{ layer: Layer; opener: HTMLElement | null }>({ layer: null, opener: null })
  const layer = layers.layer
  // The first-run style question (display §3): 'wait' until the boot chart has settled and no layer shows, then 'ask'
  // until the user answers ('done'). Once asked it stays: no later state (a layer, a route, a recompute) unmounts it.
  const [styleAsk, setStyleAsk] = useState<'wait' | 'ask' | 'done'>(() => (readStyleAsked() ? 'done' : 'wait'))
  if (styleAsk === 'wait' && !state.booting && !layer) setStyleAsk('ask')
  const [defaults, setDefaults] = useState<CalcSettings | null>(null)
  // A digit or a palette view command asks for focus on the section it shows (served once, AppShell content effect).
  const [focusReq, setFocusReq] = useState<{ n: number; key: string } | null>(null)
  const [drawer, setDrawer] = useState<Drawer>(null)
  const seq = useRef<{ digits: string; timer: number } | null>(null)
  const idPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const narrow = useMedia(NARROW_QUERY)
  const short = useMedia(SHORT_QUERY)
  const toasts = useToasts()
  const viewCmds = useRegisteredViewCommands()
  const sections = useMemo(() => presentSections(hasView), [])
  const singleKeys = display.ui.singleKeyShortcuts
  const drawerOpen = narrow && drawer !== null
  const inspectorOpen = narrow ? drawerOpen : display.ui.inspectorOpen

  // One device pixel in CSS px on the root (`--dpx`), before the first paint and at every zoom: base.css snaps the
  // varies mark's dotted tile to it (devicePixel.ts `trackDevicePixel`).
  useLayoutEffect(() => trackDevicePixel({ ratio: () => devicePixelRatio, matchMedia: (q) => matchMedia(q), root: document.documentElement }), [])

  // The docked default, once per profile (INSPECTOR_DOCKED_KEY), before the first paint.
  const dockOnce = useRef<boolean | null>(null)
  useLayoutEffect(() => {
    if (dockOnce.current !== null) return
    dockOnce.current = !inspectorDockedGiven()
    if (!dockOnce.current) return
    recordInspectorDocked()
    if (!display.ui.inspectorOpen) setDisplay({ ui: { inspectorOpen: true } })
  }, [display.ui.inspectorOpen, setDisplay])

  // Defaults (for the "Default / Custom calculation" label) and the library.
  useEffect(() => {
    api.getDefaultSettings().then(
      (r) => r.ok && setDefaults(r.value.calc),
      () => undefined,
    )
  }, [api])
  useEffect(() => {
    let alive = true
    api.listCharts().then(
      (r) => {
        if (!alive) return
        if (r.ok) dispatch({ t: 'library', list: r.value })
        else notify(`Chart library unavailable: ${r.error.message}`, 'error')
      },
      (e: unknown) => alive && notify(errorText(e), 'error'),
    )
    return () => {
      alive = false
    }
  }, [api, state.libraryVersion, notify, dispatch])

  // Boot: the last opened saved chart, else the sample chart (plan-redesign §2.2: say so when the last one failed).
  // `since`: an intake the user opened while this computes stays open, the chart lands in a tab underneath; `behind`:
  // a view the user chose meanwhile (Home, a library chart, an Expand's tab) stays shown, the chart's tab behind it.
  const [bootCalc] = useState(calc)
  useEffect(() => {
    let alive = true
    const since = INITIAL_WORKSPACE.overlayEpoch
    const run = async (): Promise<void> => {
      const last = readLast()
      let failed: string | null = null
      if (last) {
        try {
          const o = await openSavedChart(api, last, bootCalc)
          if (alive) openTab(o, { since, behind: true })
          return
        } catch (e) {
          failed = errorText(e)
          writeLast(null)
        }
      }
      try {
        const o = await computeSample(api, bootCalc)
        if (!alive) return
        openTab(o, { since, behind: true })
        if (failed) notify(`Couldn’t open the last chart: ${failed}. Showing the sample chart.`, 'error')
      } catch (e) {
        if (alive) {
          notify(`The sample chart could not be computed: ${errorText(e)}`, 'error')
          dispatch({ t: 'overlay', overlay: { kind: 'intake', edit: false } })
        }
      }
    }
    void run().finally(() => alive && dispatch({ t: 'booted' }))
    return () => {
      alive = false
    }
  }, [api, bootCalc, notify, dispatch, openTab])

  // Recompute open charts when the calculation settings change: the showing tab first, then the others one at a time
  // (each recompute's commit re-runs this for the next), so no tab, toolbar meta or palette preview keeps old values.
  // The focus is carried over by path (workspace `carryFocus`); a PD below the eager levels is re-expanded first
  // (`carriedPeriod`, as on ⌘S and for a deleted file's tab).
  const stale: ChartTab | null = (tab && tab.calc !== calc ? tab : state.tabs.find((t) => t.calc !== calc)) ?? null
  useEffect(() => {
    if (!stale) return
    let alive = true
    const t = stale
    void (async () => {
      try {
        const o = await recomputeChart(api, t, calc)
        const period = await carriedPeriod(api, t, o.chart)
        if (alive) dispatch(replaceAction(t.id, o, period))
      } catch (e) {
        if (!alive) return
        notify(`Recalculation of ‘${t.chart.input.name}’ failed: ${errorText(e)}`, 'error')
        dispatch(replaceAction(t.id, { ...t, calc }, undefined))
      }
    })()
    return () => {
      alive = false
    }
  }, [api, calc, stale, notify, dispatch])

  // ----- window fit (DESIGN §2.3): only the content region scrolls, never the window -----
  // Zoomed to a fraction (110 %, 150 %), the rows can overrun the window by a device pixel, and focusing a control on
  // the bottom row (the status bar's "+n", 24 px high) scrolls whatever can scroll to show it. The shell's grid cannot
  // (shell.css `.app`, overflow: clip); the document is put back at once if it ever does.
  useEffect(() => {
    const doc = document.scrollingElement
    if (!doc) return
    const onScroll = (): void => {
      if (doc.scrollTop !== 0 || doc.scrollLeft !== 0) doc.scrollTo(0, 0)
    }
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // ----- focus after an overlay (plan-redesign §2.2): back to its opener, else (after a compute) the chart name -----
  // The opener is the last element focused while no overlay was shown (tracked here, so no callback writes a ref).
  // The chart name is an h1 that takes programmatic focus (tabIndex -1 in ChartHeader).
  const lastFocus = useRef<HTMLElement | null>(null)
  const shownOverlay = useRef(state.overlay)
  useEffect(() => {
    if (state.overlay) return
    const onFocus = (e: FocusEvent): void => {
      // An overlay's own autofocus (the intake's first field) can land before this listener is removed.
      if (e.target instanceof HTMLElement && !e.target.closest('.bf-sheet, .settings-route, .view-compare')) lastFocus.current = e.target
    }
    document.addEventListener('focusin', onFocus)
    return () => document.removeEventListener('focusin', onFocus)
  }, [state.overlay])
  useEffect(() => {
    const was = shownOverlay.current
    shownOverlay.current = state.overlay
    if (!was || state.overlay) return
    const opener = lastFocus.current
    const raf = requestAnimationFrame(() => {
      // Focus that moved on by itself (a toolbar tab was clicked to leave the overlay) stays where it is.
      if (focusDropped(null)) restoreFocus(opener)
    })
    return () => cancelAnimationFrame(raf)
  }, [state.overlay])

  // ----- layers: the palette, the shortcuts sheet and Help -----
  // The opener is the page element focused when the first layer opened; a layer opened from another (Help → Keyboard
  // shortcuts, the palette → Help) inherits it, so closing the last one returns focus to where the user started.
  const openLayer = useCallback((kind: LayerKind) => {
    const at = pageFocus()
    setLayers((p) => {
      const opener = at ?? p.opener
      return { layer: { kind, opener }, opener }
    })
  }, [])
  const closeLayer = useCallback(() => setLayers((p) => ({ ...p, layer: null })), [])

  // ----- the inspector drawer (< 1280 CSS px): a non-modal dialog over the canvas -----
  // Opening it from the view bar or ⌥⌘I moves focus into it; opening it from the time bar's ← → leaves focus on the
  // arrow (the user is stepping). While it is open the content it covers is inert (Tab never lands under it) and a
  // scrim closes it on a click. Closing returns focus to its opener when the drawer had it.
  const openDrawer = useCallback((focusIn: boolean) => setDrawer({ opener: pageFocus(), focusIn }), [])
  const closeDrawer = useCallback(() => {
    const dropped = focusDropped(document.querySelector('.inspector.drawer'))
    const opener = drawer?.opener ?? null
    setDrawer(null)
    if (dropped) requestAnimationFrame(() => restoreFocus(opener))
  }, [drawer])

  // ----- navigation (with the dirty guard, plan-redesign §2.2) -----
  const [discard, setDiscard] = useState<{ label: string; go: () => void } | null>(null)
  const guard = useCallback((go: () => void) => {
    const d = dirtyLabel()
    if (d) setDiscard({ label: d, go })
    else go()
  }, [])
  const intake = state.overlay?.kind === 'intake' ? state.overlay : null
  // The showing tab while its chart is still computed and saved (workspace `OpeningTab`): no chart yet.
  const opening = state.openings.find((o) => o.id === state.active) ?? null
  const settingsOpen = state.overlay?.kind === 'settings'
  const compareOpen = state.overlay?.kind === 'compare'
  const activate = useCallback((id: string) => guard(() => startTransition(() => dispatch({ t: 'activate', id }))), [guard, dispatch])
  // Closing a tab takes an edit intake of that tab with it (workspace 'close'), so that close asks first.
  const closeTab = useCallback(
    (id: string) => {
      const go = (): void => {
        forgetOpening(id)
        dispatch({ t: 'close', id })
      }
      if (intake?.edit && state.active === id) guard(go)
      else go()
    },
    [intake, state.active, guard, dispatch],
  )
  const newChart = useCallback(() => guard(() => dispatch({ t: 'overlay', overlay: { kind: 'intake', edit: false } })), [guard, dispatch])
  const editChart = useCallback(() => {
    if (tab) guard(() => dispatch({ t: 'overlay', overlay: { kind: 'intake', edit: true } }))
  }, [tab, guard, dispatch])
  const openSettings = useCallback(() => guard(() => dispatch({ t: 'overlay', overlay: { kind: 'settings' } })), [guard, dispatch])
  const closeOverlay = useCallback(() => dispatch({ t: 'overlay', overlay: null }), [dispatch])
  const openCompare = useCallback(() => {
    if (!compareOpen) guard(() => dispatch({ t: 'overlay', overlay: { kind: 'compare' } }))
  }, [compareOpen, guard, dispatch])
  // `sub`, when given, is the sub-view the section opens on (the time bar's chain: Viṃśottarī), set in the same guard
  // and transition as the section, so a refused switch (an unsaved intake) leaves the sub-view as it was.
  const showSection = useCallback(
    (s: SectionId, fromKey: boolean, sub?: string) => {
      if (!tab) return
      // One transition: the focus request must commit with the section it asks to focus.
      startTransition(() => {
        if (sub !== undefined) dispatch({ t: 'sub', id: tab.id, section: s, sub })
        dispatch({ t: 'section', id: tab.id, section: s })
        if (fromKey) setFocusReq((f) => ({ n: (f?.n ?? 0) + 1, key: `${tab.id}:${s}` }))
      })
      if (state.overlay) dispatch({ t: 'overlay', overlay: null })
    },
    [tab, dispatch, state.overlay],
  )
  const setSection = useCallback((s: SectionId, fromKey: boolean, sub?: string) => guard(() => showSection(s, fromKey, sub)), [guard, showSection])
  // The Overview's Sandhi state (IN-sandhi §2, §10): from the header's Time chip and ⌘K `Birth-time sensitivity` on any
  // view. One guard for both steps, so a refused switch (an unsaved intake) opens nothing; the opener notes the focused
  // element (the chip), which the state's close hands the focus back to. A chart whose engine result has no ladder (a
  // known time with no sensitivity windows: the polar limit) offers no entry.
  const sandhiOffered = !!tab && (!!tab.chart.sensitivity || !!tab.chart.unknownTime)
  const openSandhi = useCallback(() => {
    if (!tab) return
    const id = tab.id
    guard(() => {
      openSandhiState(id)
      showSection('overview', false)
    })
  }, [tab, guard, showSection])
  // Docked, a show or hide would drop the focus it removes: hidden from inside, focus goes to the view bar's toggle
  // (shown now, the way back); shown from the toggle (which then gives way), to the inspector's heading.
  // (A request `{n, to}` commits with the toggle and is served once, like the section focus request.)
  const [insFocus, setInsFocus] = useState<{ n: number; to: string } | null>(null)
  const insServed = useRef(0)
  const toggleInspector = useCallback(() => {
    if (narrow) {
      if (drawer) closeDrawer()
      else openDrawer(true)
    } else {
      const a = document.activeElement
      const to = a?.closest('.inspector') ? '.viewbar .ins-toggle' : a?.closest('.ins-toggle') ? '.inspector .ins-h' : null
      if (to) setInsFocus((f) => ({ n: (f?.n ?? 0) + 1, to }))
      setDisplay({ ui: { inspectorOpen: !display.ui.inspectorOpen } })
    }
  }, [narrow, drawer, closeDrawer, openDrawer, setDisplay, display.ui.inspectorOpen])
  useLayoutEffect(() => {
    if (!insFocus || insFocus.n === insServed.current) return
    insServed.current = insFocus.n
    document.querySelector<HTMLElement>(insFocus.to)?.focus({ preventScroll: true })
  }, [insFocus])
  // The time bar's ← → and its change marks focus a period in the inspector, opening it when it is closed.
  const focusPeriod = useCallback(
    (p: DashaPeriod) => {
      ws.setPeriod(p)
      if (narrow) {
        if (!drawer) openDrawer(false)
      } else if (!display.ui.inspectorOpen) setDisplay({ ui: { inspectorOpen: true } })
    },
    [ws, narrow, drawer, openDrawer, display.ui.inspectorOpen, setDisplay],
  )
  // The time bar's way to the Daśā view's seed candidates when the birth time is unknown (its panel takes focus). The
  // bar is always Viṃśottarī (TimeBar), so it opens the Viṃśottarī system whichever system the view showed last (W10):
  // after the Yoginī view, its chain's "pick one in Daśā" landed on the Yoginī seeds.
  const openDashas = useCallback(() => setSection('dashas', true, 'vimshottari'), [setSection])
  const openSaved = useCallback(
    (s: ChartSummary) =>
      guard(() => {
        const open = state.tabs.find((t) => t.savedId === s.id)
        if (open) {
          dispatch({ t: 'activate', id: open.id })
          return
        }
        const since = state.overlayEpoch
        openSavedChart(api, s.id, calc).then(
          (o) => {
            openTab(o, { since })
            writeLast(o.savedId)
          },
          (e: unknown) => notify({ pre: 'Couldn’t open ', obj: s.name, post: `: ${errorText(e)}` }, 'error'),
        )
      }),
    [guard, state.tabs, state.overlayEpoch, dispatch, api, calc, openTab, notify],
  )
  const deleteSaved = useCallback(
    (s: ChartSummary) => {
      api.deleteChart(s.id).then(
        (r) => {
          if (!r.ok) {
            notify(`Delete failed: ${r.error.message}`, 'error')
            return
          }
          notify({ pre: 'Deleted ', obj: s.name, post: '.' }, 'success')
          dispatch({ t: 'forgetSaved', savedId: s.id })
          if (readLast() === s.id) writeLast(null)
          dispatch({ t: 'libraryStale' })
          // A tab that showed the deleted file is an unsaved chart from now on: computed again from its input with no
          // pin and none of the file's notes (`recomputeChart` of a chart with no file).
          for (const t of state.tabs.filter((x) => x.savedId === s.id)) {
            recomputeChart(api, { ...t, savedId: null }, calc).then(
              async (o) => dispatch(replaceAction(t.id, o, await carriedPeriod(api, t, o.chart))),
              (e: unknown) => notify({ pre: 'Recalculation of ', obj: t.chart.input.name, post: ` failed: ${errorText(e)}` }, 'error'),
            )
          }
        },
        (e: unknown) => notify(errorText(e), 'error'),
      )
    },
    [api, notify, dispatch, state.tabs, calc],
  )
  const saveChart = useCallback(() => {
    if (!tab) return
    if (tab.savedId) {
      notify({ obj: tab.chart.input.name, post: ' is already in the library.' })
      return
    }
    // The saved tab is compared with its file from now on, as a reopened chart is (`saveToLibrary`). Its focus stays:
    // the saved chart keeps the daśā trees, so a PD the time bar focused survives ⌘S with Daśā hidden (`carriedPeriod`).
    saveToLibrary(api, tab).then(
      async (o) => {
        dispatch(replaceAction(tab.id, o, await carriedPeriod(api, tab, o.chart)))
        writeLast(o.savedId)
        dispatch({ t: 'libraryStale' })
        notify({ pre: 'Saved ', obj: tab.chart.input.name, post: ' to the library.' }, 'success')
      },
      (e: unknown) => notify(`Save failed: ${errorText(e)}`, 'error'),
    )
  }, [tab, api, dispatch, notify])
  // The sheet's step past a new chart's tab (BirthForm `onDone`'s `then`: the Sensitivity strip's Expand), held until
  // the workspace has opened the tab, which is found by the chart's file (a reopened file's tab is the one it had).
  const afterOpen = useRef<{ savedId: string; then: (tabId: string) => void } | null>(null)
  useEffect(() => {
    const p = afterOpen.current
    const t = p ? state.tabs.find((x) => x.savedId === p.savedId) : undefined
    if (!p || !t) return
    afterOpen.current = null
    p.then(t.id)
  }, [state.tabs])
  const onComputed = (c: ComputedChart, then?: (tabId: string) => void): void => {
    // A computed chart is the user's own (an edited sample is no longer the sample). An edit saved as a new chart
    // (`asNew`) leaves the edited chart as it was, so it opens in a tab of its own beside it.
    const o = { chart: c.chart, savedId: c.id, calc, saved: null, sample: false }
    if (intake?.edit && tab && !c.asNew) {
      // The edited chart shows at once (the file read back below attaches to it); a PD below the eager levels is
      // expanded in its new tree after (`carriedPeriod`), as on a recompute.
      dispatch(replaceAction(tab.id, o, undefined))
      then?.(tab.id)
      const was = tab
      void carriedPeriod(api, was, c.chart).then((period) => {
        if (period) dispatch({ t: 'period', id: was.id, period })
      })
    } else {
      afterOpen.current = then && c.id ? { savedId: c.id, then } : null
      openTab(o)
    }
    dispatch({ t: 'overlay', overlay: null })
    writeLast(c.id)
    dispatch({ t: 'libraryStale' })
    // The tab shows at once; the file just written then gives it its context.
    attachFile(c)
  }
  // The file just written gives a computed chart's tab its context (`openedAfterSave`), so it is compared with its file
  // on every recompute, as a reopened chart is. Should the file not read back, the tab stays as shown.
  const attachFile = (c: SavedChart): void => {
    const id = c.id
    if (id)
      void api.loadChart(id).then(
        (r) => {
          if (r.ok) dispatch({ t: 'attachSaved', was: c.chart, chart: openedAfterSave(r.value, c.chart, calc) })
        },
        () => undefined,
      )
  }
  // Expand's new chart (BirthForm `onOpen`; SCOPE C106, C129): its tab opens at once and takes the chart when it is
  // computed and saved (shell/opening.ts); a failure closes the tab and says why, in the sheet's words.
  const onOpen = (job: ChartJob): void => {
    void openPending(job, { cache: ENGINE_CACHE, calc, dispatch, writeLast, attach: attachFile, fail: (e) => notify(errorText(e), 'error') })
  }
  const clearFocus = useCallback((): boolean => {
    if (!tab || (!tab.selection && !tab.period)) return false
    keepInspectorFocus()
    dispatch({ t: 'selection', id: tab.id, selection: null })
    dispatch({ t: 'period', id: tab.id, period: null })
    announce('Focus cleared')
    return true
  }, [tab, dispatch, announce])

  // ----- commands (palette) -----
  const commands = useMemo((): Command[] => {
    const out: Command[] = []
    if (tab) {
      for (const s of sections) {
        out.push({
          id: `view.${s.id}`,
          group: 'Views',
          title: s.label,
          detail: s.blurb,
          keywords: s.aliases,
          keys: singleKeys ? String(s.digit) : undefined,
          icon: SECTION_ICON[s.id],
          preview: { kind: 'text', text: s.preview },
          run: (o) => setSection(s.id, !o?.keepOpen),
        })
      }
    }
    // each tab's ⌘ digit is its place in the strip, opening tabs counted (as the strip and ⌘1 … ⌘9 count them)
    for (const t of state.tabs) {
      const i = state.order.indexOf(t.id)
      out.push({
        id: `tab.${t.id}`,
        group: 'Charts',
        title: t.chart.input.name,
        detail: t.id === tab?.id ? 'this tab' : 'open',
        keys: i < 9 ? `mod+${i + 1}` : undefined,
        icon: 'user',
        preview: { kind: 'tab', tabId: t.id },
        run: () => activate(t.id),
      })
    }
    for (const s of state.library) {
      if (state.tabs.some((t) => t.savedId === s.id)) continue
      out.push({ id: `saved.${s.id}`, group: 'Charts', title: s.name, detail: `${s.wallTime} · ${s.placeName}`, icon: 'user', preview: { kind: 'saved', savedId: s.id }, run: () => openSaved(s) })
    }
    const cmd = (c: Omit<Command, 'group'>): void => void out.push({ ...c, group: 'Commands' })
    cmd({ id: 'chart.new', title: 'New chart', keys: 'mod+n', icon: 'plus', keywords: ['birth data', 'intake'], run: newChart })
    if (tab) {
      cmd({ id: 'chart.edit', title: 'Edit birth data', keys: 'mod+e', icon: 'pencil', run: editChart })
      // S3: the Compare route over this tab (docs/spec/redesign/S3.md §2); again while it shows, a no-op.
      cmd({
        id: 'chart.compare',
        title: 'Compare with…',
        detail: tab.chart.input.name,
        keywords: ['match', 'matching', 'aṣṭakūṭa', 'ashtakoota', 'kuta', 'guna milan', 'kundli milan', 'bride', 'groom'],
        icon: 'user',
        run: openCompare,
      })
      if (!tab.savedId) cmd({ id: 'chart.save', title: 'Save chart to the library', keys: 'mod+s', icon: 'lock', run: saveChart })
      cmd({ id: 'tab.close', title: 'Close chart tab', detail: tab.chart.input.name, icon: 'x', run: () => closeTab(tab.id) })
      // the Overview lists its own while it shows (its view command, with its `showing` detail): one row, never two
      if (sandhiOffered && tab.section !== 'overview')
        cmd({ id: 'chart.sandhi', title: 'Birth-time sensitivity', detail: 'Sandhi Ladder', keywords: ['sandhi', 'ladder', 'birth time', 'trial', 'uncertainty', 'rectification'], icon: 'clock', run: openSandhi })
    }
    if (opening) cmd({ id: 'tab.close', title: 'Close chart tab', detail: opening.input.name, icon: 'x', run: () => closeTab(opening.id) })
    cmd({ id: 'home', title: 'Home: chart library', icon: 'home', run: () => activate('home') })
    for (const t of ['parchment-light', 'parchment-dark', 'hc-light', 'hc-dark', 'system'] as const) {
      cmd({
        id: `theme.${t}`,
        title: `Theme: ${themeName(t)}`,
        detail: display.theme === t ? 'current' : undefined,
        icon: t.endsWith('dark') ? 'moon' : 'sun',
        run: () => setDisplay({ theme: t }),
      })
    }
    for (const s of STYLES) {
      cmd({ id: `style.${s}`, title: `Chart style: ${s === 'north' ? 'North' : s === 'south' ? 'South' : 'East'} Indian`, detail: display.chartStyle === s ? 'current' : undefined, icon: s, run: () => setDisplay({ chartStyle: s }) })
    }
    for (const [m, label] of [
      ['en', 'English'],
      ['iast', 'IAST'],
      ['hi', 'Devanagari'],
    ] as const) {
      cmd({ id: `labels.${m}`, title: `Labels: ${label}`, detail: app.mode === m ? 'current' : undefined, icon: 'note', run: () => setDisplay(labelModePatch(m)) })
    }
    cmd({ id: 'inspector', title: inspectorOpen ? 'Hide the inspector' : 'Show the inspector', keys: 'alt+mod+i', icon: 'layers', run: toggleInspector })
    cmd({ id: 'settings', title: 'Settings', keys: 'mod+,', icon: 'sliders', run: openSettings })
    cmd({ id: 'shortcuts', title: 'Keyboard shortcuts', keys: singleKeys ? '?' : undefined, icon: 'keyboard', run: () => openLayer('shortcuts') })
    // D29 / WCAG 2.1.4: the way to turn plain-key shortcuts off (and back on). The Settings row joins when U8a
    // activates `ui.singleKeyShortcuts` in settingsMeta.
    cmd({
      id: 'singleKeys',
      title: singleKeys ? 'Turn off single-key shortcuts' : 'Turn on single-key shortcuts',
      keywords: ['keyboard', 'shortcuts', 'digits', 'accessibility'],
      icon: 'keyboard',
      run: () => setDisplay({ ui: { singleKeyShortcuts: !singleKeys } }),
    })
    cmd({ id: 'help', title: 'Help and credits', icon: 'info', run: () => openLayer('help') })
    return [...out, ...viewCmds]
  }, [tab, opening, sections, singleKeys, state.tabs, state.order, state.library, display.theme, display.chartStyle, app.mode, inspectorOpen, viewCmds, sandhiOffered, setSection, activate, openSaved, newChart, editChart, saveChart, closeTab, setDisplay, toggleInspector, openSettings, openLayer, openCompare, openSandhi])

  // Palette previews. A tab previews its own chart; a saved chart is computed on request (the palette asks from an
  // effect when its selection lands on one) and cached for the current calculation and library version only, so a
  // settings change or a re-save never shows old values.
  const [previews, setPreviews] = useState<PreviewCache>(NO_PREVIEWS)
  const pending = useRef(new Map<string, { calc: CalcSettings; lib: number }>())
  const cache = previews.calc === calc && previews.lib === state.libraryVersion ? previews.charts : NO_PREVIEWS.charts
  const previewChart = useCallback(
    (c: Command): ChartResult | null => {
      if (c.preview?.kind === 'tab') {
        const id = c.preview.tabId
        // A background tab still computed under the previous settings is recomputed by the effect above; until then
        // it has no preview rather than old values.
        const t = state.tabs.find((x) => x.id === id)
        return t && t.calc === calc ? t.chart : null
      }
      return c.preview?.kind === 'saved' ? (cache[c.preview.savedId] ?? null) : null
    },
    [state.tabs, cache, calc],
  )
  const requestPreview = useCallback(
    (c: Command) => {
      if (c.preview?.kind !== 'saved') return
      const id = c.preview.savedId
      const lib = state.libraryVersion
      const p = pending.current.get(id)
      if (cache[id] || (p && p.calc === calc && p.lib === lib)) return
      pending.current.set(id, { calc, lib })
      openSavedChart(api, id, calc).then(
        (o) => setPreviews((p) => (p.calc === calc && p.lib === lib ? { ...p, charts: { ...p.charts, [id]: o.chart } } : { calc, lib, charts: { [id]: o.chart } })),
        () => undefined, // no preview; the row still opens the chart (and reports a failure then)
      )
    },
    [cache, calc, state.libraryVersion, api],
  )

  // ----- keyboard dispatcher (plan-redesign §5, D29) -----
  useEffect(() => {
    const endSeq = (commit: boolean): void => {
      const s = seq.current
      if (!s) return
      window.clearTimeout(s.timer)
      seq.current = null
      if (commit && s.digits) {
        const n = Number(s.digits)
        if (!runVargaSequence(n)) announce(`Varga ${n} is not shown in this view`)
      }
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.isComposing) return
      const modal = document.querySelector('[role="dialog"][aria-modal="true"]')
      if (modal && e.key !== 'Escape') return
      const chord = chordOf(e, MAC)
      const scopes: KeyScope[] = []
      const showing = !state.overlay && !drawerOpen
      if (tab && showing && state.active === tab.id) {
        // the showing view's own keys first: its `N` stands the shell's down (U1.md Keys)
        const own = viewScope(tab.section)
        if (own) scopes.push(own)
        scopes.push('chart')
      } else if (opening && showing) scopes.push('chart') // the chart keys an opening tab answers (OPENING_KEYMAP)
      scopes.push('global')
      const act = resolveKey(opening ? OPENING_KEYMAP : KEYMAP, chord, scopes, { typing: isTyping(document.activeElement), singleKeys, seq: seq.current ? seq.current.digits : null })
      if (!act) return
      if (act.kind === 'cancel-seq') {
        endSeq(false)
        return
      }
      e.preventDefault()
      if (act.kind === 'seq') {
        if (seq.current) window.clearTimeout(seq.current.timer)
        seq.current = { digits: act.seq, timer: window.setTimeout(() => endSeq(true), 600) }
        return
      }
      if (act.kind === 'commit-seq') {
        endSeq(true)
        return
      }
      const b = act.binding
      switch (b.id) {
        case 'palette.open':
          openLayer('palette')
          break
        case 'chart.new':
          newChart()
          break
        case 'chart.edit':
          editChart()
          break
        case 'chart.save':
          saveChart()
          break
        case 'settings.open':
          openSettings()
          break
        case 'inspector.toggle':
          toggleInspector()
          break
        case 'shortcuts.open':
          openLayer('shortcuts')
          break
        case 'tab.select': {
          const t = state.order[(b.arg ?? 1) - 1]
          if (t) activate(t)
          break
        }
        case 'view.select': {
          const s = sectionByDigit(sections, b.arg ?? 0)
          // an opening tab shows its Overview alone: another section's digit says why, as a press on it does (ViewBar)
          if (s && !tab && !OPENING_SECTIONS.includes(s.id)) announce(waitWords(s.label))
          else if (s) setSection(s.id, true)
          break
        }
        case 'style.cycle': {
          const next = STYLES[(STYLES.indexOf(display.chartStyle) + 1) % STYLES.length]!
          setDisplay({ chartStyle: next })
          announce(`${next === 'north' ? 'North' : next === 'south' ? 'South' : 'East'} Indian chart style`)
          break
        }
        case 'instant.now':
          // the time bar's instant chip's `Now` (IK §10), said only when it moves the instant
          if (tab && tabBus(tab.id).instant !== 'now') {
            toNow(tab.id)
            announce('The time bar is back to now')
          }
          break
        case 'degrees.toggle': {
          const on = display.labels.chartDegrees === 'none'
          setDisplay({ labels: { chartDegrees: on ? 'deg' : 'none' } })
          announce(on ? 'Degrees on charts' : 'Degrees off charts')
          break
        }
        case 'layer.close':
          // The topmost layer, even when focus has escaped it; then the drawer, Settings; else the focus object.
          // Another modal (the intake sheet, which owns its Esc and asks before an edit is discarded; the first-run
          // style choice) is left alone. In a text field of Settings, Esc belongs to the field (dismissing
          // autocomplete, a picker): it never closes the route and so never loses what was typed (a Settings number
          // commits on blur or Return).
          if (layer) closeLayer()
          else if (discard) setDiscard(null)
          else if (modal) break
          else if (drawerOpen) closeDrawer()
          else if (settingsOpen && isTyping(document.activeElement)) break
          else if (settingsOpen) closeOverlay()
          // On Compare only text entry keeps Esc: a closed select has no Esc of its own (its open popup takes Esc itself).
          else if (compareOpen && isTyping(document.activeElement) && document.activeElement?.tagName !== 'SELECT') break
          else if (compareOpen) closeOverlay()
          else clearFocus()
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      endSeq(false)
    }
  }, [tab, opening, state.overlay, state.active, state.order, singleKeys, sections, display.chartStyle, display.labels.chartDegrees, layer, discard, drawerOpen, intake, settingsOpen, compareOpen, newChart, editChart, saveChart, openSettings, toggleInspector, activate, setSection, setDisplay, announce, closeOverlay, closeLayer, closeDrawer, openLayer, guard, clearFocus])

  // ----- layout -----
  const save: SaveState | null = tab ? (tab.savedId ? 'saved' : tab.sample ? 'sample' : 'unsaved') : null
  // No profile store yet (SCOPE): the calculation is named by whether it equals the defaults: the chart's settings while
  // its tab shows, else (Home, Settings) the app's own, which the status bar's ayanāṃśa and daśā year state there too
  // (it named Home's calculation by whichever chart tab was last active, or `Default` with none open).
  const shownCalc = state.active !== 'home' && tab && !settingsOpen ? tab.chart.settings : calc
  const custom = !!defaults && !deepEqual(shownCalc, defaults)
  const profile = custom ? 'Custom calculation' : 'Default calculation'
  // The calculation chip's name in a `brief` identity row (ChartHeader): the word that says default or custom.
  const profileShort = custom ? 'Custom' : 'Default'
  // What the chart header says on the screen of the status bar's items (ChartHeader reports it: the profile while the
  // calculation chip shows its name, from its `lean` row on the chip is its icon; either only while its chip is wholly
  // on the screen, which in a short window, where the header scrolls with the content, it may not be). The status bar
  // keeps what the header does not say (statusOrder.ts).
  const [restated, setRestated] = useState<Restated>({ profile: true, ayanamsa: true })
  const onRestated = useCallback((r: Restated) => setRestated((p) => (p.profile === r.profile && p.ayanamsa === r.ayanamsa ? p : r)), [])
  const onHome = state.active === 'home' || (!tab && !opening)
  // The intake is a modal sheet over whatever shows (Home or the chart), so it leaves the workspace in place under it.
  // An opening tab is a workspace too: its header, inspector column and time bar row keep the places a chart's take.
  const workspace = !onHome && !settingsOpen && !compareOpen
  const backLabel = onHome ? 'Back to the library' : `Back to ${tab?.chart.input.name ?? opening?.input.name ?? 'the chart'}`
  const covered = workspace && drawerOpen

  // ----- the content region: one scroller for the routes, Home and every chart tab's sections -----
  // Its offset is remembered per tab and section (and for Home) and restored when that content shows again (the top on
  // a first visit; Settings always opens at its top). A digit or palette view command then focuses
  // the section's panel, which lies in the content region whatever the offset. When a switch hides or detaches the
  // element that had focus (it was in the other chart tab's content, or a section now hidden), focus goes to the chart
  // name, never the page body.
  const mainRef = useRef<HTMLElement>(null)
  const [hosts, setHosts] = useState<HTMLDivElement | null>(null)
  const scrolls = useRef(new Map<string, number>())
  const shownKey = useRef<string | null>(null)
  const servedFocus = useRef(0)
  // Whether focus was last in a chart tab's content (a detached element loses focus without a focusin elsewhere).
  const focusInContent = useRef(false)
  useEffect(() => {
    if (!hosts) return
    const onFocus = (e: FocusEvent): void => {
      focusInContent.current = e.target instanceof Node && hosts.contains(e.target)
    }
    document.addEventListener('focusin', onFocus)
    return () => document.removeEventListener('focusin', onFocus)
  }, [hosts])
  // Whether focus was last in the chart header. Moving the header in or out of the content region (a short window,
  // media.ts SHORT_QUERY) remounts it, and focus that was in it then goes to the chart name, never the page body.
  const focusInHead = useRef(false)
  useEffect(() => {
    const onFocus = (e: FocusEvent): void => {
      focusInHead.current = e.target instanceof Element && e.target.closest('.chead') !== null
    }
    document.addEventListener('focusin', onFocus)
    return () => document.removeEventListener('focusin', onFocus)
  }, [])
  const wasShort = useRef(short)
  useLayoutEffect(() => {
    if (wasShort.current === short) return
    wasShort.current = short
    if (focusInHead.current && focusDropped(null)) restoreFocus(null)
  }, [short])
  const contentKey = settingsOpen ? 'settings' : compareOpen && tab ? 'compare' : onHome ? 'home' : tab ? `${tab.id}:${tab.section}` : opening ? `${opening.id}:overview` : 'none'
  const onContentScroll = useCallback(() => {
    const el = mainRef.current
    const key = shownKey.current
    if (el && key && !ROUTE_KEYS.has(key)) scrolls.current.set(key, el.scrollTop)
  }, [])
  useLayoutEffect(() => {
    const el = mainRef.current
    if (!el) return
    const changed = shownKey.current !== contentKey
    const first = shownKey.current === null
    if (changed) {
      shownKey.current = contentKey
      el.scrollTop = ROUTE_KEYS.has(contentKey) ? 0 : (scrolls.current.get(contentKey) ?? 0)
    }
    if (tab && focusReq && focusReq.key === contentKey && servedFocus.current !== focusReq.n) {
      servedFocus.current = focusReq.n
      document.getElementById(panelId(`${idPrefix}-${tab.id}`, tab.section))?.focus({ preventScroll: true })
      return
    }
    const at = document.activeElement
    const lost = focusDropped(null) || (at instanceof HTMLElement && el.contains(at) && at.getClientRects().length === 0)
    if (changed && !first && !ROUTE_KEYS.has(contentKey) && focusInContent.current && lost) {
      focusInContent.current = false
      restoreFocus(null)
    }
  }, [contentKey, focusReq, tab, idPrefix])
  useEffect(() => {
    // Forget the offsets of closed tabs (keys are `<tab id>:<section>`).
    for (const k of [...scrolls.current.keys()]) {
      const [id, section] = k.split(':')
      if (section !== undefined && !state.tabs.some((t) => t.id === id)) scrolls.current.delete(k)
    }
  }, [state.tabs])

  // The chart header: pinned under the toolbar, or in a short window the first thing in the content region, scrolling
  // with it (media.ts SHORT_QUERY). Moving it between the two remounts it; focus that was in it then goes to the chart
  // name (below), never the page body.
  // An opening tab's header is its name over `Computing…` (OpeningHeader) and the same view bar on its Overview, the one
  // section it can show until its chart lands (`only`: the others aria-disabled, a press on one saying why).
  const headId = tab?.id ?? opening?.id ?? null
  const chead =
    workspace && headId !== null ? (
      <div className={`chead${short ? ' chead-flow' : ''}`} inert={covered}>
        {tab ? (
          <ChartHeader
            chart={tab.chart}
            profile={profile}
            profileShort={profileShort}
            onRestated={onRestated}
            onEdit={editChart}
            onSandhi={sandhiOffered ? openSandhi : undefined}
            onSettings={openSettings}
            onShortcuts={() => openLayer('shortcuts')}
            onHelp={() => openLayer('help')}
          />
        ) : (
          <OpeningHeader name={opening?.input.name ?? ''} preview={opening?.preview ?? null} />
        )}
        <ViewBar
          sections={sections}
          value={tab?.section ?? 'overview'}
          mounted={tab?.visited ?? OPENING_SECTIONS}
          onChange={(s) => setSection(s, false)}
          idPrefix={idPrefix}
          panelPrefix={`${idPrefix}-${headId}`}
          inspectorToggle={narrow || !inspectorOpen}
          inspectorOpen={inspectorOpen}
          onToggleInspector={toggleInspector}
          singleKeys={singleKeys}
          only={tab ? undefined : 'overview'}
        />
      </div>
    ) : null

  return (
    <div className={`app${workspace ? '' : ' app-route'}${workspace && inspectorOpen && !narrow ? ' with-inspector' : ''}${covered ? ' with-drawer' : ''}`}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Toolbar tabs={state.tabs} openings={state.openings} order={state.order} calc={calc} active={state.active} onActivate={activate} onClose={closeTab} onNew={newChart} onPalette={() => openLayer('palette')} />
      {!short && chead}
      <DefaultsNotice onReview={openSettings} inert={covered} />
      <div className="main">
        <main ref={mainRef} id="main" className="workspace" tabIndex={-1} inert={covered} onScroll={onContentScroll}>
          {short && chead}
          {settingsOpen ? (
            <SettingsRoute onBack={closeOverlay} backLabel={backLabel} />
          ) : compareOpen && tab && !onHome ? (
            <Compare key={tab.id} tab={tab} onBack={closeOverlay} backLabel={backLabel} />
          ) : onHome ? (
            <Library list={state.library} activeSavedId={state.tabs.find((t) => t.id === state.recent)?.savedId ?? null} openIds={new Set(state.tabs.flatMap((t) => (t.savedId ? [t.savedId] : [])))} onOpen={openSaved} onDelete={deleteSaved} />
          ) : null}
          {/* The showing chart tab's content is attached here (TabPane); React renders no children of its own into it. */}
          <div ref={setHosts} className="tab-hosts" hidden={!workspace} />
          {[...state.tabs, ...state.openings].map((t) => (
            <TabPane key={t.id} t={t} active={workspace && t.id === state.active} hosts={hosts} labelPrefix={idPrefix} dispatch={dispatch} setSelection={setSelection} />
          ))}
          {state.booting && !tab && !opening && !intake && <p className="boot-note">Computing…</p>}
        </main>
        {covered && <div className="drawer-scrim" aria-hidden="true" onMouseDown={closeDrawer} />}
        {workspace && tab && inspectorOpen && (
          <Inspector chart={tab.chart} selection={tab.selection} period={tab.period} onClear={clearFocus} drawer={narrow} onClose={narrow ? closeDrawer : undefined} autoFocus={narrow && !!drawer?.focusIn} />
        )}
      </div>
      {workspace && tab && <TimeBar chart={tab.chart} tabId={tab.id} selected={tab.period} onSelect={focusPeriod} onOpenDashas={openDashas} />}
      <StatusBar
        chart={workspace && tab ? tab.chart : null}
        opening={workspace && opening !== null}
        save={workspace ? save : null}
        profile={profile}
        restated={{ profile: !!workspace && restated.profile, ayanamsa: !!workspace && restated.ayanamsa }}
        vault={vault}
        info={info}
        todayAt={display.home.place ?? recentChartPlace(state)}
      />
      {/* The intake (DESIGN §5 Intake sheet): a modal sheet over the scrim, portalled to the body, over Home or the
          chart. It can always be closed, back to what it covers (the draft of a new chart is kept). */}
      {intake && (
        <BirthForm
          key={intake.edit ? `edit-${tab?.id}` : 'new'}
          initial={intake.edit ? (tab?.chart.input ?? null) : null}
          editingId={intake.edit ? (tab?.savedId ?? null) : null}
          onDone={onComputed}
          onOpen={onOpen}
          onCancel={closeOverlay}
          onClear={intake.edit ? () => dispatch({ t: 'overlay', overlay: { kind: 'intake', edit: false } }) : undefined}
        />
      )}
      <Toasts list={toasts} />
      {discard && (
        <Dialog
          title={`Discard changes to ‘${discard.label}’?`}
          onClose={() => setDiscard(null)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setDiscard(null)} autoFocus>
                Keep editing
              </button>
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  const go = discard.go
                  setDiscard(null)
                  go()
                }}
              >
                Discard
              </button>
            </>
          }
        >
          <p>The birth data you entered has not been computed or saved.</p>
        </Dialog>
      )}
      {layer?.kind === 'palette' && <CommandPalette commands={commands} onClose={closeLayer} previewChart={previewChart} requestPreview={requestPreview} opener={layer.opener} />}
      {layer?.kind === 'shortcuts' && <ShortcutsSheet onClose={closeLayer} singleKeys={singleKeys} views={digitKeys(sections)} opener={layer.opener} />}
      {layer?.kind === 'help' && <HelpDialog onClose={closeLayer} onShortcuts={() => openLayer('shortcuts')} info={info} opener={layer.opener} />}
      {styleAsk === 'ask' && (
        <ChartStyleDialog
          current={display.chartStyle}
          onChoose={(v) => {
            setDisplay({ chartStyle: v })
            writeStyleAsked()
            setStyleAsk('done')
          }}
        />
      )}
    </div>
  )
}

/**
 * One chart tab's content, kept mounted while the tab is open. It renders into an element of its own (a portal), which
 * is in the document only while the tab shows (attached to the content region's `.tab-hosts`); meanwhile the content
 * is hidden in `<Activity>` (no effects run, low-priority updates). Out of the document, a hidden tab's ids (a view's
 * fixed `pv-date`, an SVG pattern) never collide with the showing tab's, and no label, query or screen reader finds it.
 * Its handlers are per tab and stable, so a shell render does not re-render it. An opening tab (workspace `OpeningTab`)
 * has no chart yet: its content is its Overview's panel, busy, the Overview drawn from the intake's preview (TabContent),
 * and it keeps this pane, and with it its host and everything mounted in it, when its chart lands under the same id.
 */
const TabPane = memo(function TabPane(props: { t: ChartTab | OpeningTab; active: boolean; hosts: HTMLElement | null; labelPrefix: string; dispatch: WorkspaceApi['dispatch']; setSelection: WorkspaceApi['setSelection'] }): React.JSX.Element {
  const { t, active, hosts, labelPrefix, dispatch, setSelection } = props
  const id = t.id
  const [host] = useState(() => {
    const el = document.createElement('div')
    el.className = 'tab-host'
    return el
  })
  const onSub = useCallback((section: SectionId, sub: string) => dispatch({ t: 'sub', id, section, sub }), [id, dispatch])
  const onSelection = useCallback((s: Selection) => setSelection(id, s), [id, setSelection])
  const tab = 'chart' in t ? t : null
  return (
    <>
      <HostAttach host={host} hosts={hosts} active={active} />
      {createPortal(
        <Activity mode={active ? 'visible' : 'hidden'}>
          <SelectionProvider value={tab?.selection ?? null} onChange={onSelection}>
            <TabContent chart={tab?.chart ?? null} preview={'preview' in t ? t.preview : null} section={tab?.section ?? 'overview'} visited={tab?.visited ?? OPENING_SECTIONS} sub={tab?.sub ?? NO_SUBS} onSub={onSub} idPrefix={`${labelPrefix}-${id}`} labelPrefix={labelPrefix} />
          </SelectionProvider>
        </Activity>,
        host,
      )}
    </>
  )
})

/**
 * Puts a showing tab's host in `.tab-hosts` (U1, SCOPE C147). It is the sibling before the portal, and React runs the
 * layout effects of siblings in order, so the host is in the document before the content's layout effects measure (a
 * detached host gave them zero sizes, and a re-shown tab painted a wrong layout for a frame or two), and still before
 * the shell's, which restores the scroll offset.
 */
function HostAttach(props: { host: HTMLElement; hosts: HTMLElement | null; active: boolean }): null {
  const { host, hosts, active } = props
  useLayoutEffect(() => {
    if (!hosts || !active) return
    hosts.appendChild(host)
    return () => host.remove()
  }, [active, hosts, host])
  return null
}

/** Whether an `aria-modal` dialog (the birth sheet, the palette, Help, a confirm) is open; watched only while `on`. */
function useModalOpen(on: boolean): boolean {
  const subscribe = useCallback(
    (fn: () => void) => {
      if (!on) return () => undefined
      const mo = new MutationObserver(fn)
      mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-modal', 'role'] })
      return () => mo.disconnect()
    },
    [on],
  )
  return useSyncExternalStore(subscribe, () => on && document.querySelector('[role="dialog"][aria-modal="true"]') !== null, () => false)
}

/**
 * DESIGN §2 Z order puts toasts (200) under the scrim (290) and the sheet or palette (300): a toast raised while one
 * is open would sit dimmed under it, its countdown running unseen. It is held, neither drawn nor counting down, until
 * the modal closes, then shows for its full time. The region stays, so it is there to announce them.
 */
function Toasts({ list }: { list: readonly Toast[] }): React.JSX.Element {
  const held = useModalOpen(list.length > 0)
  return (
    <div className="toasts" role="region" aria-label="Notifications">
      {!held &&
        list.map((t) => (
          <ToastItem key={t.id} t={t} />
        ))}
    </div>
  )
}

/**
 * DESIGN §5 Toast: the status icon (✓ positive, ⓘ text-3, ⚠ negative), the message with its object in bold, and an
 * optional accent action. No close button: it dismisses itself (6 s, errors 10 s), paused on hover or focus.
 */
function ToastItem({ t }: { t: Toast }): React.JSX.Element {
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (paused) return
    const id = window.setTimeout(() => toastStore.dismiss(t.id), t.ms)
    return () => window.clearTimeout(id)
  }, [paused, t.id, t.ms])
  const m = t.msg
  return (
    <div
      className={`toast toast-${t.kind}`}
      role={t.kind === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <Icon name={t.kind === 'error' ? 'warn' : t.kind === 'success' ? 'check' : 'info'} size={14} />
      <span className="toast-msg">
        {typeof m === 'string' ? (
          m
        ) : (
          <>
            {m.pre}
            <b>{m.obj}</b>
            {m.post}
          </>
        )}
      </span>
      {t.action && (
        <button
          type="button"
          className="toast-act"
          onClick={() => {
            t.action?.run()
            toastStore.dismiss(t.id)
          }}
        >
          {t.action.label}
        </button>
      )}
    </div>
  )
}
