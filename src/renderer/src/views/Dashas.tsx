/**
 * Daśā explorer (DESIGN §5 Daśā explorer; docs/spec/redesign/U4.md): the view bar's system segmented control and its
 * Sibling / Level / Now keys, the lanes panel (life lane, funnel into the zoomed Mahādaśā and Antardaśā, the now pin)
 * under a header of engine facts, and the period tree grid with the running MD and AD pinned. Viṃśottarī, Yoginī,
 * Aṣṭottarī and Cara (dashas.md), each to its configured depth; deeper levels come from the engine on request
 * (`expandDasha`). The focused period is the tab's inspector focus (shell workspace), so the time bar, the tree, the
 * lanes and the inspector show one period.
 *
 * The running path opens when the chart, the system or the running path changes, never on a clock tick (the
 * re-expand fix: `expansionReducer`). The view fills the content region (the tree scrolls inside itself) down to the
 * reference height, below which the content region scrolls.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import { formatPercent, formatTruncated, toNumerals, zoneOffsetMs, type Numerals } from '@shared/format'
import { dashaYearModel } from '@shared/settings/dasha'
import type { ChartResult, DashaPeriod, DashaSystem, DashaTree, DisplaySettings } from '@shared/types'
import { errorText, unwrap } from '../api'
import { balanceText, birthAnchor, boundaryVary, candidateNakshatras, candidateSpan, codeMode, dashaClock, dashaDate, dashaDateTime, dashaWall, dashaZone, DashaNoteBody, DashaTreeGrid, keyMode, NoteText, notePeriodChart, periodChart, rulerKey, seedRangeTitle, seedRate, seedRateTitle, seedVariesTitle, shortKey, spokenPeriod, useDashaChildren, type TreeScroll } from '../components/Dasha'
import { DashaLanes } from '../components/DashaTimeline'
import { Icon } from '../components/Icon'
import { instrumentView, setView, subscribe, toNow } from '../instruments/kit/bus'
import { BhavaRiver } from '../instruments/river/BhavaRiver'
import { openWithin, useAshtottariSpread, useRiverLinks } from '../instruments/river/data'
import { ashtottariVariesWhy, lagnaOff, polarWords, RIVER_ID, type AshtottariSpread, type Segment as LanesSegment } from '../instruments/river/model'
import { polarNote } from '../instruments/sandhi/model'
import { useFontsReady } from '../measure'
import { Nm, Segmented, SrText, Txt } from '../components/ui'
import { VARIES_SR, VARIES_TITLE } from '../components/planetFacts'
import { INITIAL_EXPANSION, SYSTEM_LABEL, ancestorsOf, ashtottariApplicabilityNote, charaVariantName, dashaWarningNote, expansionReducer, factDrops, flattenTree, keyForms, lordYearsText, nearestChain, periodId, periodName, refocusAfterReplace, restingChain, riverBodyRoom, runningChain, siblingOf, sourceLevels, sourceNote, timelineState, UNVERIFIED_RULE_TITLE, viewFit, zoomGutter, type DashaNote, type HeldFocus, type LaneSpec, type TreeRow } from '../model/dasha'
import { ashtottariApplicabilityOpen, candidateInput, candidateTreeHolds, dashaViewSystem, seedBalanceOpen, seedLordName, seedMd1Ends, seedMoon, seedNakshatraOpen, seedPlanet, useDashaSeed, type DashaCandidateRow, type DashaCandidateState } from '../model/dashaCandidates'
import { yearDaysText, yearLengthName } from '../model/format'
import { settingPointer } from '../model/gochara'
import { LEVEL_NAMES, langOf, nakshatraName, nakshatraNameMode, pointName, signName } from '../model/names'
import { birthplaceClockTitle, birthUtcMs, formatOffset, spanZone, zoneAbbr } from '../model/time'
import { useMedia } from '../shell/media'
import { ViewBarSlot } from '../shell/ViewBar'
import { useWorkspace } from '../shell/workspace'
import { toastStore, useApp, useNow } from '../state'

/** The systems in the view bar's order, with their Devanagari gloss (DESIGN §5: `Vimśottarī विंशोत्तरी`, ṃ per SCOPE). */
export const DASHA_SYSTEMS: readonly { id: DashaSystem; label: string; deva: string }[] = [
  { id: 'vimshottari', label: SYSTEM_LABEL.vimshottari, deva: 'विंशोत्तरी' },
  { id: 'yogini', label: SYSTEM_LABEL.yogini, deva: 'योगिनी' },
  { id: 'ashtottari', label: SYSTEM_LABEL.ashtottari, deva: 'अष्टोत्तरी' },
  { id: 'chara', label: SYSTEM_LABEL.chara, deva: 'चर' },
]

const isSystem = (s: string | undefined): s is DashaSystem => DASHA_SYSTEMS.some((d) => d.id === s)

/** The lanes header: 16 px gaps (title, spacer, fact line); 29 px between two chips, the 1 px rule at its middle (dashas.css). */
const HEAD_GAP = 16
const CHIP_GAP = 29
/**
 * DESIGN's compact tier (1280–1439 CSS px; dashas.css `@media (max-width: 1439px)`): the fact line's Year goes first
 * there, the source levels first at 1440 and up (model/dasha.ts `FACT_DROPS`).
 */
const COMPACT_TIER = '(max-width: 1439px)'

function isTyping(el: Element | null): boolean {
  if (!el) return false
  const t = el.tagName
  if (t === 'TEXTAREA' || t === 'SELECT' || (el as HTMLElement).isContentEditable) return true
  return t === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range', 'color'].includes((el as HTMLInputElement).type)
}

/**
 * The view: the explorer of the system's tree; for a chart whose birth time is unknown (unknown-time UT-6, NORTH-STAR
 * UX-011) the candidate chooser first, and no lanes or tree until a candidate is picked (`dashaCandidateState`).
 */
export function Dashas({ chart, sub, onSub }: { chart: ChartResult; sub?: string; onSub?: (s: string) => void; idPrefix?: string }): React.JSX.Element {
  const system = dashaViewSystem(sub)
  // The pick is a store the time bar and the inspector read too (model/dashaCandidates `useDashaSeed`).
  const { state, row, pick } = useDashaSeed(chart, system)
  const ws = useWorkspace()
  const tabId = ws.state.tabs.find((t) => t.chart === chart)?.id ?? null
  const choose = useCallback(
    (id: string | null) => {
      // The tab's period focus belongs to one tree: another seed's tree starts without it, so the inspector never shows
      // a period of the seed left behind.
      if (tabId) ws.dispatch({ t: 'period', id: tabId, period: null })
      pick(id)
    },
    [ws, tabId, pick],
  )
  if (state.kind === 'known') return <Explorer chart={chart} natal={chart} system={system} onSub={onSub} />
  if (state.kind === 'choose' && row) return <CandidateExplorer key={`${system}|${row.id}`} chart={chart} system={system} state={state} row={row} onSub={onSub} onPick={choose} />
  return <DashaChooser chart={chart} system={system} state={state} onSub={onSub} onPick={choose} />
}

interface ExplorerProps {
  /** The chart whose tree is explored: the tab's chart, or an unknown-time chart's candidate birth (CandidateExplorer). */
  chart: ChartResult
  /** The tab's chart (its tab, its natal positions): `chart` itself, except for a candidate birth. */
  natal: ChartResult
  system: DashaSystem
  onSub?: (s: string) => void
  /** The unknown-time candidate the tree is for, and the way back to the chooser. */
  candidate?: { row: DashaCandidateRow; onChoose: () => void }
}

function Explorer({ chart, natal, system, onSub, candidate }: ExplorerProps): React.JSX.Element {
  const tree = chart.dashas[system]
  const { api, display, mode, announce, notify } = useApp()
  const numerals = display.format.numerals
  const now = useNow()
  const zone = useMemo(() => dashaZone(chart), [chart])
  const birth = useMemo(() => birthAnchor(chart, tree, zone), [chart, tree, zone])
  const ws = useWorkspace()
  // A candidate birth's tree (an unknown birth time's picked seed) is not the tab's chart's, yet its focus is the tab's,
  // so the inspector discusses the period the tree selects: each period this explorer focuses is noted with the chart
  // whose tree it is in (`notePeriodChart`), and the period inspector reads that tree (Dasha.tsx `periodChart`). A
  // focus in another tree (the working moment's, another seed's) is not this tree's selection.
  const own = chart !== natal
  // A picked seed's tree: what the seed fixes of the Moon (its sign over the seed's span), for the Lord natal column.
  const seedRow = candidate?.row ?? null
  const seed = useMemo(() => (seedRow ? seedMoon(natal, seedRow) : null), [natal, seedRow])
  // Its boundaries (`boundaryVary`): each moves with the birth over the seed's span, so the lanes' dates and the words a
  // focus move says are given as the dates they can fall between (R-K, W8; IN-river §8)
  const vary = useMemo(() => boundaryVary(seedRow, tree, zone, display, mode), [seedRow, tree, zone, display, mode])
  const myTab = ws.state.tabs.find((t) => t.chart === natal) ?? null
  const tabId = myTab?.id ?? null
  const tabFocus = myTab?.period ?? null
  // The lanes panel's segment (R11): Periods (the shipped lanes, the default) or Bhāva (the Bhāva River, Viṃśottarī to
  // the pratyantardaśā only), kept per tab (R-Q). The segment alone is read from the bus: the river writes its window
  // there on every pan, wheel and SHIFT frame, and reading its whole view re-rendered this view and its treegrid on each.
  const segmentOf = (): string | undefined => instrumentView(tabId, RIVER_ID).segment
  const riverSegment = useSyncExternalStore(subscribe, segmentOf, segmentOf)
  const riverAvail = system === 'vimshottari' && chart.dashas.vimshottari.maxLevels >= 3
  const riverOn = riverAvail && riverSegment === 'bhava'
  const riverLinks = useRiverLinks(api, riverOn ? chart : null, natal, tabId, display)
  // Aṣṭottarī's applicability over ±U for a known time (IN-river §11.3): read as the river's block reads it, for the note
  const ashSpread = useAshtottariSpread(api, tabId, system === 'ashtottari' ? chart : null, lagnaOff(chart, natal))
  const focus = tabFocus && periodChart(tabFocus, natal) === chart ? tabFocus : null
  const selected = focus && focus.system === system ? focus : null
  const selectedId = selected ? periodId(selected) : null
  const { childrenOf, load, failed, version } = useDashaChildren(chart)
  const headId = useId()
  const sysLabel = DASHA_SYSTEMS.find((d) => d.id === system)!
  const singleKeys = display.ui.singleKeyShortcuts

  // ----- the view's height: the content region less its padding; the tree takes what the lanes leave, down to TREE_MIN
  // (model/dasha.ts viewFit)
  const rootRef = useRef<HTMLDivElement>(null)
  const lanesRef = useRef<HTMLElement>(null)
  const [fit, setFit] = useState<{ height: number; pad: number; band: number } | undefined>(undefined)
  // the room the river's card body may take, so its opt-in rows never grow the view past the region (riverBodyRoom)
  const [riverRoom, setRiverRoom] = useState<number | null>(null)
  useLayoutEffect(() => {
    const wsEl = rootRef.current?.closest<HTMLElement>('.workspace')
    const lanesEl = lanesRef.current
    if (!wsEl || !lanesEl) return
    const read = (): void => {
      const cs = getComputedStyle(wsEl)
      // The region's and the lanes' heights as laid out, to the fraction of a pixel (viewFit gives the tree the whole
      // pixels they leave, so the view is never taller than the region and the tree's box holds whole rows exactly).
      // clientHeight and offsetHeight round to the nearest pixel: under a two-line banner the region is 630.5 px high,
      // read as 631, so the view stood 0.5 px past it and the region showed its own scroll bar beside the tree's (QA:
      // the Kolkata 1863 chart, in both window tiers; scrollHeight − clientHeight read 0).
      const px = (v: string): number => parseFloat(v) || 0
      const region = wsEl.getBoundingClientRect().height - px(cs.borderTopWidth) - px(cs.borderBottomWidth) - px(cs.paddingTop) - px(cs.paddingBottom)
      // The tree panel's own chrome: its border, and the tree's horizontal scroll bar when it scrolls sideways.
      const panel = rootRef.current?.querySelector<HTMLElement>('.panel.tree')
      const box = panel?.querySelector<HTMLElement>('.tree-scroll')
      const chrome = panel && box ? panel.offsetHeight - panel.clientHeight + (box.offsetHeight - box.clientHeight) : 2
      // The panel fills the region to its bottom (the content region's gutter below it, as above the lanes), its tree
      // a header and whole rows over a band or the panel's padding (viewFit, treeRows).
      const lanesH = lanesEl.getBoundingClientRect().height
      const { height, band, pad } = viewFit(region, lanesH, chrome)
      setFit((prev) => (prev && prev.height === height && prev.pad === pad && prev.band === band ? prev : { height, pad, band }))
      const riverBody = lanesEl.querySelector<HTMLElement>('.br-body')
      setRiverRoom(riverBody ? riverBodyRoom(region, lanesH, riverBody.getBoundingClientRect().height) : null)
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(wsEl)
    ro.observe(lanesEl)
    const box = rootRef.current?.querySelector<HTMLElement>('.tree-scroll')
    if (box) ro.observe(box)
    return () => ro.disconnect()
    // the lanes panel is another element on each segment
  }, [riverOn])

  // ----- expansion (the re-expand fix): one state per system, opened along the running path when it changes
  const [exp, dispatchExp] = useReducer(
    (s: Record<DashaSystem, typeof INITIAL_EXPANSION>, a: { sys: DashaSystem; a: Parameters<typeof expansionReducer>[1] }) => {
      const next = expansionReducer(s[a.sys], a.a)
      return next === s[a.sys] ? s : { ...s, [a.sys]: next }
    },
    { vimshottari: INITIAL_EXPANSION, yogini: INITIAL_EXPANSION, ashtottari: INITIAL_EXPANSION, chara: INITIAL_EXPANSION },
  )
  const expansion = exp[system]
  const first = tree.periods.find((p) => !p.zeroLength)
  const scope = `${system}|${first ? periodId(first) : ''}|${tree.periods.length}|${tree.maxLevels}`
  const runningAll = useMemo(() => {
    void version
    return runningChain(tree.periods, now, childrenOf)
  }, [tree, now, childrenOf, version])
  const autoIds = runningAll.filter((p) => p.level <= 2 && p.level < tree.maxLevels).map(periodId)
  const autoKey = autoIds.join('|')
  useEffect(() => {
    dispatchExp({ sys: system, a: { t: 'auto', scope, ids: autoKey ? autoKey.split('|') : [] } })
  }, [system, scope, autoKey])
  const rows = useMemo(() => {
    void version
    return flattenTree(tree, expansion.scope === scope ? expansion.open : new Set<string>(), childrenOf, failed)
  }, [tree, expansion, scope, childrenOf, failed, version])
  // Open rows whose children the engine has not returned yet (`load` dedupes a pending request).
  const loadingRows = useMemo(() => rows.filter((r) => r.loading).map((r) => r.p), [rows])
  useEffect(() => {
    for (const p of loadingRows) void load(p)
  }, [loadingRows, load])
  const runningIds = useMemo(() => runningAll.map(periodId), [runningAll])
  // The chain the explorer rests on with nothing of this system focused (`restingChain`): the running one, or, when none
  // runs (a historical chart's daśās have all run out, or a future birth's not begun), the nearest MD and AD (the last,
  // or those at birth), as the explorer starts there. The tree pins its rows; the lanes zoom into it.
  const restChain = useMemo(() => {
    void version
    return restingChain(tree.periods, now, tree.jdBirthUt, childrenOf)
  }, [tree, now, childrenOf, version])
  const pinnedIds = useMemo(() => restChain.map(periodId), [restChain])

  // ----- focus (the tab's inspector period)
  /** The last period the explorer itself put in focus (a focus set elsewhere is any other). */
  const mine = useRef<DashaPeriod | null>(null)
  const setFocus = useCallback(
    (p: DashaPeriod | null) => {
      mine.current = p
      if (p && own) notePeriodChart(p, chart)
      if (tabId) ws.dispatch({ t: 'period', id: tabId, period: p })
    },
    [ws, tabId, own, chart],
  )
  // A period focused elsewhere (the time bar's ← →, which steps through Viṃśottarī) in another system than the one
  // shown: the explorer shows that system, so the tree's selected row, the lanes and the inspector name one period.
  const seenFocus = useRef(focus)
  useEffect(() => {
    if (focus === seenFocus.current) return
    seenFocus.current = focus
    if (focus && focus !== mine.current && focus.system !== system && isSystem(focus.system)) onSub?.(focus.system)
  }, [focus, system, onSub])
  // Scroll requests queue in order (the flush on open, then a focus's nearest), so a later one never drops an earlier one.
  const [scroll, setScroll] = useState<readonly TreeScroll[]>([])
  const scrollN = useRef(0)
  const requestScroll = useCallback((id: string, how: TreeScroll['how']) => {
    const n = ++scrollN.current
    setScroll((q) => [...q.slice(-7), { id, how, n }])
  }, [])

  const revealed = useRef<string | null>(null)
  /** The chain MD … p with every level loaded (the engine expands what is missing). */
  const chainTo = useCallback(
    async (p: DashaPeriod): Promise<DashaPeriod[]> => {
      let chain = ancestorsOf(tree.periods, p, childrenOf)
      for (let guard = 0; chain.length < p.level && guard < 6; guard++) {
        const last = chain[chain.length - 1]
        if (!last || !(await load(last))) break
        chain = ancestorsOf(tree.periods, p, childrenOf)
      }
      return chain
    },
    [tree, childrenOf, load],
  )
  /**
   * Focus a period: inspector focus, its ancestors open, the row scrolled into view. A key or a view-bar button says
   * the period it reached in the polite live region (`say`; the time bar's grammar), since the keyboard stays where it
   * was (WCAG 4.1.3).
   */
  const focusPeriod = useCallback(
    async (p: DashaPeriod, say = false) => {
      // a period of another tree (the river's opt-in rows, ruling C45) has no row in this one: nothing here opens or
      // scrolls (`ancestorsOf` matches by key and time, so this tree's periods of the same graha would open), and its
      // own tree reveals it when the system control shows that tree (the effect below)
      const own = p.system === system
      if (own) {
        const ids = (await chainTo(p)).slice(0, -1).map(periodId)
        if (ids.length) dispatchExp({ sys: p.system, a: { t: 'open', ids } })
        revealed.current = periodId(p)
      }
      setFocus(p)
      if (own) requestScroll(periodId(p), 'nearest')
      if (say) announce(spokenPeriod(p, zone, display, birth, own ? vary : null))
    },
    [chainTo, setFocus, requestScroll, announce, zone, display, birth, system, vary],
  )
  // A focus set elsewhere (the time bar's ← →) is revealed once: its ancestors open and its row scrolls into view.
  useEffect(() => {
    if (!selected || revealed.current === selectedId) return
    revealed.current = selectedId
    void (async () => {
      const chain = await chainTo(selected)
      const ids = chain.slice(0, -1).map(periodId)
      if (ids.length) dispatchExp({ sys: selected.system, a: { t: 'open', ids } })
      if (selectedId) requestScroll(selectedId, 'nearest')
    })()
  }, [selected, selectedId, chainTo, requestScroll])

  /**
   * The period the explorer starts from, at the PD level (or the deepest the system has): the running one, or, when
   * no period runs (the daśās of a historical chart have all run out, or not begun), the nearest at the timeline's
   * edge (`nearestChain`: the last periods, or those running at birth). `say` when a key or a button asked.
   */
  const focusDefault = useCallback(
    async (say = false): Promise<DashaPeriod | null> => {
      const want = Math.min(3, tree.maxLevels)
      const find = (): DashaPeriod[] => nearestChain(tree.periods, now, tree.jdBirthUt, childrenOf, want)
      let chain = find()
      for (let guard = 0; chain.length && chain.length < want && guard < 4; guard++) {
        if (!(await load(chain[chain.length - 1]!))) break
        chain = find()
      }
      const p = chain[chain.length - 1] ?? null
      if (p) await focusPeriod(p, say)
      return p
    },
    [tree, now, childrenOf, load, focusPeriod],
  )
  /**
   * N / Now: the running period, and the tab's instant back to now (the time bar's, which a boundary step of the Bhāva
   * River may have moved; the keymap's instant.now yields to this N). When none runs, the nearest period at the
   * timeline's edge takes the focus and a notice says why, visibly and to a screen reader (a toast is a status region),
   * once while it shows.
   */
  const focusNow = useCallback(
    async (say = false) => {
      if (tabId) toNow(tabId)
      const at = timelineState(tree.periods, now)
      if (at.state === 'running') {
        await focusDefault(say)
        return
      }
      await focusDefault(false)
      // A Cara tree's first MD starts at the birth: its start reads the entered wall time (display §9.6.5 item 6).
      const when = dashaDateTime(at.jd, zone, display, false, birth)
      const msg = at.state === 'ended' ? `No ${sysLabel.label} period runs now: its daśās ended on ${when}.` : `No ${sysLabel.label} period runs yet: its daśās begin on ${when}.`
      if (!toastStore.get().some((t) => t.msg === msg)) notify(msg, 'info')
    },
    [tabId, tree, now, focusDefault, zone, display, birth, sysLabel.label, notify],
  )
  const step = useCallback(
    async (dir: -1 | 1) => {
      if (!selected) {
        await focusDefault(true)
        return
      }
      let r = siblingOf(tree.periods, selected, dir, childrenOf)
      for (let guard = 0; !r.hit && r.need && guard < 4; guard++) {
        if (!(await load(r.need))) break
        r = siblingOf(tree.periods, selected, dir, childrenOf)
      }
      if (r.hit) await focusPeriod(r.hit, true)
      else announce(dir > 0 ? 'No later period at this level' : 'No earlier period at this level')
    },
    [selected, tree, childrenOf, load, focusPeriod, focusDefault, announce],
  )
  const level = useCallback(
    async (dir: -1 | 1) => {
      if (!selected) {
        await focusDefault(true)
        return
      }
      if (dir < 0) {
        const chain = ancestorsOf(tree.periods, selected, childrenOf)
        const parent = chain[chain.length - 2]
        if (parent) await focusPeriod(parent, true)
        else announce('Already at the mahādaśā level')
        return
      }
      if (selected.level >= tree.maxLevels) {
        announce('No deeper level')
        return
      }
      const kids = (childrenOf(selected) ?? (await load(selected)))?.filter((k) => !k.zeroLength)
      const next = kids?.find((k) => k.startJdUt <= now && now < k.endJdUt) ?? kids?.[0]
      if (next) await focusPeriod(next, true)
    },
    [selected, tree, childrenOf, load, focusPeriod, focusDefault, announce, now],
  )

  // The first time each system shows, the running period takes the focus (the reference's Ju PD), or, when none runs,
  // the nearest at the timeline's edge (so the funnel lanes show), silently: when the tab has nothing in focus, or a
  // period of another system (so the tree, the lanes and the inspector show one period). A graha or bhāva the user
  // selected elsewhere keeps the focus.
  // A seed's tree takes the focus from any other tree (the working moment's, another seed's) unless a graha or bhāva is
  // selected.
  const autoFocused = useRef<DashaSystem | null>(null)
  useEffect(() => {
    if (autoFocused.current === system || !myTab) return
    autoFocused.current = system
    if (myTab.period ? myTab.period.system !== system || !focus : !myTab.selection) void focusDefault()
  }, [system, myTab, focus, focusDefault])

  // A chart replaced under the view (⌘S, a new chart's file read back, a settings recompute) whose replacement lost the
  // period focus takes it back before it paints (`refocusAfterReplace`): the same period when the daśā trees are the
  // same, else the open rule's. Only while the view shows: a replacement made while it was hidden is only recorded,
  // since the focus may have been cleared on purpose meanwhile.
  const held = useRef<HeldFocus | null>(null)
  const live = useRef(false)
  useLayoutEffect(
    () => () => {
      live.current = false
    },
    [],
  )
  const hasSelection = !!myTab?.selection
  useLayoutEffect(() => {
    const was = held.current
    held.current = { chart, focus }
    if (!live.current) {
      live.current = true
      return
    }
    const back = refocusAfterReplace(was, chart, focus, hasSelection)
    if (!back) return
    if ('keep' in back) {
      held.current = { chart, focus: back.keep }
      setFocus(back.keep)
    } else void focusDefault()
  }, [chart, focus, hasSelection, setFocus, focusDefault])

  // Keys (DESIGN §6): ← → sibling, ↑ ↓ level, n now. All are inert while typing and under a modal; the arrows also inside
  // a widget that owns them (the tree grid, a radio group, a tab list, the inspector, the time bar), n inside one that
  // reads letters (a list box or menu's type-ahead). Only n, a plain letter, is inert when single-key shortcuts are off:
  // D29 (plan-final.md) covers plain letters and digits, not the arrows.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
      const arrow = e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown'
      const nKey = e.code === 'KeyN' && singleKeys
      if (!arrow && !nKey) return
      const root = rootRef.current
      if (!root || !root.getClientRects().length || root.closest('[inert]')) return
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
      const a = document.activeElement
      if (isTyping(a) || a?.closest('[role="dialog"], [role="listbox"], [role="menu"], [role="combobox"]')) return
      if (arrow && a?.closest('[role="treegrid"], [role="radiogroup"], [role="tablist"], [role="slider"], .inspector, .timebar')) return
      let act: () => Promise<void>
      if (e.key === 'ArrowLeft') act = () => step(-1)
      else if (e.key === 'ArrowRight') act = () => step(1)
      else if (e.key === 'ArrowUp') act = () => level(-1)
      else if (e.key === 'ArrowDown') act = () => level(1)
      else act = () => focusNow(true)
      e.preventDefault()
      void act()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [singleKeys, step, level, focusNow])

  // ----- the row after the deepest pinned row sits flush under the pins, once per system and tree
  const flushed = useRef<string | null>(null)
  useEffect(() => {
    if (flushed.current === scope) return
    const md = rows.find((r) => r.p.level === 1 && pinnedIds.includes(r.id))
    if (!md) {
      if (rows.length) flushed.current = scope
      return
    }
    if (md.loading) return
    const adRow = md.expanded ? rows.find((r) => r.p.level === 2 && pinnedIds.includes(r.id)) : undefined
    const pinned = adRow ?? md
    if (pinned.loading || (pinned.expandable && !pinned.expanded && expansion.scope !== scope)) return
    const i = rows.indexOf(pinned)
    const next = rows[i + 1]
    if (!next) return
    flushed.current = scope
    requestScroll(next.id, 'flush')
  }, [rows, pinnedIds, scope, expansion.scope, requestScroll])

  // ----- lanes: the life lane, then the zoomed MD and AD (the focused period's, else the resting chain's)
  /** The focused period's chain MD … it (empty when nothing in this system is focused): one period per lane is selected. */
  const focusChain = useMemo(() => {
    void version
    return selected ? ancestorsOf(tree.periods, selected, childrenOf) : []
  }, [selected, tree, childrenOf, version])
  // Else the resting chain: the running periods, or the nearest when none runs (the note says `The last periods are
  // shown.`), so a cleared or lost focus never folds the funnel to the Life lane.
  const anchorChain = focusChain.length ? focusChain : restChain
  const laneMd = anchorChain[0] ?? null
  // The zoomed AD: the focused chain's, else the one running now in the zoomed MD, else the one nearest now (the last
  // when the MD has ended, the first when it is still to come).
  const laneAdCandidate = useMemo(() => {
    void version
    if (anchorChain[1]) return anchorChain[1]
    const kids = laneMd ? childrenOf(laneMd)?.filter((a) => !a.zeroLength) : undefined
    if (!kids?.length) return null
    return kids.find((a) => a.startJdUt <= now && now < a.endJdUt) ?? (laneMd && now >= laneMd.endJdUt ? kids[kids.length - 1]! : kids[0]!)
  }, [anchorChain, laneMd, childrenOf, now, version])
  const laneAd = tree.maxLevels >= 3 ? laneAdCandidate : null
  useEffect(() => {
    if (laneMd && tree.maxLevels >= 2 && !childrenOf(laneMd)) void load(laneMd)
    if (laneAd && !childrenOf(laneAd)) void load(laneAd)
  }, [laneMd, laneAd, tree.maxLevels, childrenOf, load])
  const lastMd = tree.periods[tree.periods.length - 1]
  const key = useCallback((p: DashaPeriod) => rulerKey(system, p.key, display), [system, display])
  /** A zoomed lane's gutter names its period by the key the lane above draws it with (`Me MD`, `Mo · Maṅgalā AD`). */
  const zoomLabel = useCallback((p: DashaPeriod, lvl: string) => (drawn: string): string => zoomGutter(key(p), drawn, lvl), [key])
  const lanes = useMemo<LaneSpec[]>(() => {
    void version
    if (!first || !lastMd) return []
    const out: LaneSpec[] = [{ periods: tree.periods, t0: first.startJdUt, t1: lastMd.endJdUt, gutter: ['Life', LEVEL_NAMES[0]!.long], selected: focusChain[0] ?? null }]
    const mdKids = laneMd && tree.maxLevels >= 2 ? childrenOf(laneMd) : undefined
    if (laneMd && mdKids) out.push({ periods: mdKids, t0: laneMd.startJdUt, t1: laneMd.endJdUt, gutter: [`${key(laneMd)} MD`, LEVEL_NAMES[1]!.long], zoom: { p: laneMd, label: zoomLabel(laneMd, 'MD') }, selected: focusChain[1] ?? null })
    const adKids = laneAd ? childrenOf(laneAd) : undefined
    if (mdKids && laneAd && adKids) out.push({ periods: adKids, t0: laneAd.startJdUt, t1: laneAd.endJdUt, gutter: [`${key(laneAd)} AD`, LEVEL_NAMES[2]!.long], zoom: { p: laneAd, label: zoomLabel(laneAd, 'AD') }, selected: focusChain[2] ?? null })
    return out
  }, [tree, first, lastMd, laneMd, laneAd, childrenOf, key, zoomLabel, focusChain, version])
  // A yoginī's short rung is the key of the graha born of her (the engine's `planet`): `Mo` for Maṅgalā (shortKey).
  const forms = useCallback((p: DashaPeriod) => keyForms(key(p), shortKey(p, display)), [key, display])
  // under a picked seed its start is the Start cell's, its range after it as that cell's title gives it (R-K, W17)
  const laneTitle = useCallback(
    (p: DashaPeriod) => `${periodName(p, mode)} ${LEVEL_NAMES[p.level - 1]?.short ?? ''} · from ${dashaDate(p.startJdUt, zone, display, birth)}${vary && vary.range(p.startJdUt)[0] !== vary.range(p.startJdUt)[1] ? `. ${vary.title(p.startJdUt)}` : ''}`,
    [mode, zone, display, birth, vary],
  )
  const preTitle = useCallback(
    (p: DashaPeriod) => (p.level === 1 ? `Before birth: the first mahādaśā began ${dashaDate(p.startJdUt, zone, display)}; the balance counts from birth` : `Before birth: this period began ${dashaDate(p.startJdUt, zone, display)}`),
    [zone, display],
  )
  const nowText = `now ${dashaDateTime(now, zone, display)}`
  const nowYear = toNumerals(String(dashaWall(now, zone).year), numerals)
  const lanesLabel = `${sysLabel.label}: life${laneMd ? `, the ${periodName(laneMd, 'en')} mahādaśā` : ''}${laneAd ? ` and the ${periodName(laneAd, 'en')} antardaśā` : ''} timelines`

  // ----- facts (engine values only). The line keeps one row: when it does not fit beside the title, chips stated
  // elsewhere leave it (FACT_DROPS): in the compact tier Year (the status bar) then the source levels (the tree's
  // Source column), as DESIGN's compact tier; at 1440 and up the source levels first, and Year too only when a longer
  // chip (Aṣṭottarī's seed `… of its group elapsed`) leaves no room for it.
  const facts = useFacts(chart, system, now, candidate?.row ?? null, natal)
  const notes = useNotes(chart, system, now, candidate?.row ?? null, natal, ashSpread)
  const headRef = useRef<HTMLDivElement>(null)
  const [gone, setGone] = useState<readonly string[]>([])
  const [wrap, setWrap] = useState(false)
  const fonts = useFontsReady()
  const compact = useMedia(COMPACT_TIER)
  useLayoutEffect(() => {
    const head = headRef.current
    const line = head?.querySelector<HTMLElement>('.factline')
    const title = head?.querySelector<HTMLElement>('h2')
    if (!head || !line || !title) return
    const fit = (): void => {
      const avail = head.clientWidth - title.getBoundingClientRect().width - 2 * HEAD_GAP
      const chips = [...line.querySelectorAll<HTMLElement>(':scope > .f')]
      const { gone: out, total } = factDrops(new Map(chips.map((c) => [c.dataset.k ?? '', c.getBoundingClientRect().width])), CHIP_GAP, avail, compact)
      setGone((prev) => (prev.join('|') === out.join('|') ? prev : out))
      // Still too wide (a zoomed window): the line takes its own row under the title and wraps, never past the panel.
      setWrap(total > avail + 0.5)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(head)
    ro.observe(line)
    return () => ro.disconnect()
  }, [system, fonts, compact, riverOn])
  // The lanes panel's segment in the view bar (INSTRUMENTS A8, as Vargas `Grid · Matrix · Strata`), first in the slot so
  // the system and the keys after it stand where they stood when another system hides it.
  const lanesSegment = riverAvail ? (
    <>
      <Segmented<LanesSegment>
        label="Lanes"
        small
        value={riverOn ? 'bhava' : 'periods'}
        onChange={(v) => tabId && setView(tabId, RIVER_ID, { segment: v })}
        options={[
          { value: 'periods', label: 'Periods', title: 'The life, mahādaśā and antardaśā lanes' },
          { value: 'bhava', label: <span lang="sa-Latn">Bhāva</span>, title: 'The Bhāva River: the periods whose lords link to a bhāva, and its gocara' },
        ]}
      />
      <span className="vdiv" aria-hidden="true" />
    </>
  ) : null
  const notesList =
    notes.length > 0 ? (
      <ul className="dx-notes">
        {notes.map((n, i) => (
          <li key={i} className={n.severity === 'info' ? undefined : 'warn'} title={n.unverified ? UNVERIFIED_RULE_TITLE : undefined} data-code={n.code} data-src={n.source}>
            <Icon name={n.severity === 'info' ? 'info' : 'warn'} size={12} />
            <span>
              {/* W6: a rule the engine flags unverified carries the shared Unverified tag, never a plain fact; W16: words
                  an unknown birth time leaves open are in the shared Varies mark. */}
              <DashaNoteBody note={n} />
            </span>
          </li>
        ))}
      </ul>
    ) : null

  return (
    <div className="view-dashas dx-root" ref={rootRef} style={{ height: fit?.height }}>
      <ViewBarSlot>
        <div className="view-dashas dx-vb">
          {lanesSegment}
          <Segmented<DashaSystem>
            label="Daśā system"
            small
            value={system}
            onChange={(v) => onSub?.(v)}
            options={DASHA_SYSTEMS.map((d) => ({ value: d.id, label: <span lang="sa-Latn">{d.label}</span> }))}
          />
          {candidate && (
            <>
              <span className="vdiv" aria-hidden="true" />
              {/* The way back to the seeds, in the view bar's chooser grammar (Vargas `Scheme Parāśara ⌄`): its label, the
                  picked seed, a chevron; its name keeps the words it shows (WCAG 2.5.3) and says what it does. */}
              <button
                type="button"
                className="ctl dx-seed"
                onClick={candidate.onChoose}
                aria-label={`Seed ${rulerKey(system, candidate.row.c.seedLord, display)}: choose another seed`}
                title="The birth time is unknown: choose another seed"
              >
                <span className="lbl">Seed</span>{' '}
                <Nm mode={keyMode(system, candidate.row.c.seedLord, display, mode)}>{rulerKey(system, candidate.row.c.seedLord, display)}</Nm>
                <Icon name="chevd" size={12} />
              </button>
            </>
          )}
          <span className="vdiv" aria-hidden="true" />
          <div className="ctl ctl-keys sib" role="group" aria-label="Sibling period">
            <span className="lbl">Sibling</span>
            <KeyButton icon="arrowl" side="l" label="Previous period at this level" keys="ArrowLeft" onClick={() => void step(-1)} />
            <KeyButton icon="arrowr" side="r" label="Next period at this level" keys="ArrowRight" onClick={() => void step(1)} />
          </div>
          <div className="ctl ctl-keys" role="group" aria-label="Level">
            <span className="lbl">Level</span>
            <KeyButton icon="arrowu" side="l" label="Up a level (the parent period)" keys="ArrowUp" onClick={() => void level(-1)} />
            <KeyButton icon="arrowd" side="r" label="Down a level (the running or first sub-period)" keys="ArrowDown" onClick={() => void level(1)} />
          </div>
          <span className="vdiv" aria-hidden="true" />
          <button type="button" className="ctl dx-now" onClick={() => void focusNow(true)} aria-keyshortcuts={singleKeys ? 'N' : undefined} title={singleKeys ? 'Focus the running period, the time bar’s instant back to now (n)' : 'Focus the running period, the time bar’s instant back to now'}>
            <Icon name="target" size={12} />
            Now
            {singleKeys && <kbd aria-hidden="true">N</kbd>}
          </button>
        </div>
      </ViewBarSlot>
      {riverOn ? (
        <section className="lanes river" ref={lanesRef} aria-label="Bhāva River">
          <BhavaRiver
            chart={chart}
            natal={natal}
            tabId={tabId}
            tree={tree}
            childrenOf={childrenOf}
            load={load}
            selected={focus}
            onSelect={(p, say) => void focusPeriod(p, say)}
            now={now}
            zone={zone}
            birth={birth}
            bodyRoom={riverRoom}
          />
          {notesList}
        </section>
      ) : (
        <section className="panel lanes" ref={lanesRef} aria-labelledby={`${headId}-h`}>
          <div className={`dx-head${wrap ? ' wrap' : ''}`} ref={headRef}>
            <h2 id={`${headId}-h`}>
              <span lang="sa-Latn">{sysLabel.label}</span>
              <span className="visually-hidden"> </span>
              <span className="deva-gloss" lang={langOf('hi')}>
                {sysLabel.deva}
              </span>
            </h2>
            <span className="grow" />
            {/* One varies line (base.css `.vy-line`, W18): its marks sit in different chips and parents (the Seed chip's
                nakṣatra in its value, the share and the balance beside it), so the line takes the one rule depth for all. */}
            <ul className="factline vy-line" aria-label="Daśā facts">
              {facts.map((f) => (
                <li key={f.k} data-k={f.k} className={`f${f.k === 'year' ? ' yr' : ''}${gone.includes(f.k) ? ' gone' : ''}`} title={f.title} aria-hidden={gone.includes(f.k) || undefined}>
                  {f.node}
                </li>
              ))}
            </ul>
          </div>
          {notesList}
          <DashaLanes
            lanes={lanes}
            now={now}
            jdBirth={tree.jdBirthUt}
            birthWall={birth.wall}
            zone={zone}
            forms={forms}
            title={laneTitle}
            preTitle={preTitle}
            nowText={nowText}
            nowYear={nowYear}
            numerals={numerals}
            shift={vary?.shift ?? null}
            label={lanesLabel}
          />
        </section>
      )}
      <section className="panel tree" aria-label="Daśā periods" style={fit ? { paddingBottom: fit.pad } : undefined}>
        <DashaTreeGrid
          chart={natal}
          birthChart={chart}
          seed={seed}
          tree={tree}
          rows={rows}
          now={now}
          zone={zone}
          running={runningIds}
          pinned={pinnedIds}
          selectedId={selectedId}
          label={`${sysLabel.label} periods`}
          onToggle={(r: TreeRow, open?: boolean) => {
            const willOpen = open ?? !r.expanded
            // A user's open asks the engine again after a failed load (automatic triggers never retry).
            if (willOpen && !childrenOf(r.p)) void load(r.p, 1, true)
            dispatchExp({ sys: system, a: willOpen ? { t: 'open', ids: [r.id] } : { t: 'close', id: r.id } })
          }}
          onSelect={(p) => {
            revealed.current = periodId(p)
            setFocus(p)
          }}
          scroll={scroll}
          band={fit?.band ?? 0}
          link={riverOn ? riverLinks : null}
        />
      </section>
    </div>
  )
}

/**
 * One engine call per candidate birth, kept while the chart's trees are (⌘S keeps them, as it keeps the pick: model/
 * dashaCandidates `pickedSeed`); a failure is asked again on the next pick.
 */
const candidateCharts = new WeakMap<object, Map<string, Promise<ChartResult>>>()

/**
 * A picked candidate's explorer: the chart's own tree when the candidate holds the working moment, else the engine's
 * chart of a birth at the middle of its span (`candidateInput`; same place, clock and settings), checked to be the
 * candidate's (`candidateTreeHolds`). The chooser stays up, the pick marked busy, until it is there.
 */
function CandidateExplorer({ chart, system, state, row, onSub, onPick }: { chart: ChartResult; system: DashaSystem; state: Extract<DashaCandidateState, { kind: 'choose' }>; row: DashaCandidateRow; onSub?: (s: string) => void; onPick: (id: string | null) => void }): React.JSX.Element {
  const { api, display, mode } = useApp()
  const [got, setGot] = useState<{ chart: ChartResult } | { error: string } | null>(row.working ? { chart } : null)
  // A pick of the same seed after a failure asks the engine again.
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (row.working) return
    let live = true
    const m = candidateCharts.get(chart.dashas) ?? new Map<string, Promise<ChartResult>>()
    candidateCharts.set(chart.dashas, m)
    let p = m.get(row.id)
    if (!p) {
      p = api.computeChart({ input: candidateInput(chart, row.at), settings: chart.settings, opts: { sensitivity: false } }).then(unwrap)
      m.set(row.id, p)
      p.catch(() => m.delete(row.id))
    }
    p.then(
      (c) => {
        if (!live) return
        if (candidateTreeHolds(c.dashas[system], row)) setGot({ chart: c })
        else {
          m.delete(row.id)
          setGot({ error: `A birth at ${dashaDateTime(row.at, dashaZone(chart), display)} does not give the seed ${seedLordName(row, mode)}.` })
        }
      },
      (e: unknown) => {
        if (live) setGot({ error: errorText(e) })
      },
    )
    return () => {
      live = false
    }
  }, [api, chart, row, system, display, mode, attempt])
  if (got && 'chart' in got) return <Explorer chart={got.chart} natal={chart} system={system} onSub={onSub} candidate={{ row, onChoose: () => onPick(null) }} />
  const again = (id: string): void => {
    if (id !== row.id) onPick(id)
    else if (got) {
      setGot(null)
      setAttempt((n) => n + 1)
    }
  }
  return <DashaChooser chart={chart} system={system} state={state} onSub={onSub} onPick={again} pending={got ? null : row.id} failed={got && 'error' in got ? { id: row.id, text: got.error } : null} />
}

/**
 * The chooser (UX-011): no lanes and no tree while the birth time is unknown and no seed is picked. Each candidate is
 * one button, its seed lord and years, the basis (the Moon's nakṣatras over its span of the day) and where the first
 * mahādaśā ends over that span (the engine's bounds); the one holding the working moment is marked. A system whose
 * seed is the lagna has none, and says so.
 */
function DashaChooser(props: {
  chart: ChartResult
  system: DashaSystem
  state: Exclude<DashaCandidateState, { kind: 'known' }>
  onSub?: (s: string) => void
  onPick: (id: string) => void
  /** The candidate whose periods are being computed. */
  pending?: string | null
  /** The candidate whose periods could not be computed, and why. */
  failed?: { id: string; text: string } | null
}): React.JSX.Element {
  const { chart, system, state, onSub, onPick } = props
  const { display, mode } = useApp()
  const headId = useId()
  // No tree is drawn while the chooser shows: a period still in the tab's focus (a seed's tree left for the list, a
  // system switched from) is on no screen, so it leaves the focus and the inspector says how to go on (model/
  // dashaCandidates `dashaChooserHint`). A selected graha or bhāva stays.
  const ws = useWorkspace()
  const tab = ws.state.tabs.find((t) => t.chart === chart) ?? null
  const stale = tab?.period ? tab.id : null
  useEffect(() => {
    if (stale) ws.dispatch({ t: 'period', id: stale, period: null })
  }, [ws, stale])
  const sysLabel = DASHA_SYSTEMS.find((d) => d.id === system)!
  const zone = dashaZone(chart)
  const ut = chart.unknownTime
  const numerals = display.format.numerals
  const day = ut ? dashaDate(ut.workingJdUt, zone, display) : ''
  const seedName = system === 'ashtottari' ? 'the lord of the Moon’s group of nakṣatras' : 'the lord of the Moon’s nakṣatra'
  const why =
    state.kind === 'unavailable'
      ? system === 'chara'
        ? 'The birth time is unknown, and Cara starts from the Lagna sign, which changes during the day: there are no Cara periods to draw.'
        : `The birth time is unknown, and this Viṃśottarī is seeded by the Lagna (Settings › ${settingPointer('dasha.vimshottari.seed')}), which changes during the day: there are no periods to draw.`
      : state.rows.length === 1
        ? // One seed covers the day (the candidates tile it, UT-6), yet where the first mahādaśā ends still moves with the time.
          `The birth time is unknown. On ${day} the Moon gives ${toNumerals('1', numerals)} seed of the ${sysLabel.label} daśā, ${seedName}, all day, but how much of its first mahādaśā is left at birth depends on the time. Pick it to draw its periods.`
        : `The birth time is unknown, so the seed of the ${sysLabel.label} daśā, ${seedName}, is open: on ${day} the Moon gives ${toNumerals(String(state.rows.length), numerals)} seeds. Pick one to draw its periods.`
  return (
    <div className="view-dashas dx-root dx-choosing">
      <ViewBarSlot>
        <div className="view-dashas dx-vb">
          <Segmented<DashaSystem>
            label="Daśā system"
            small
            value={system}
            onChange={(v) => onSub?.(v)}
            options={DASHA_SYSTEMS.map((d) => ({ value: d.id, label: <span lang="sa-Latn">{d.label}</span> }))}
          />
        </div>
      </ViewBarSlot>
      <section className="panel dx-choose" aria-labelledby={`${headId}-h`}>
        <div className="dx-head">
          <h2 id={`${headId}-h`}>
            <span lang="sa-Latn">{sysLabel.label}</span>
            <span className="visually-hidden"> </span>
            <span className="deva-gloss" lang={langOf('hi')}>
              {sysLabel.deva}
            </span>
          </h2>
        </div>
        <p className="dx-why" id={`${headId}-why`}>
          <Icon name={state.kind === 'unavailable' ? 'info' : 'warn'} size={12} />
          <span>
            <NoteText text={why} />
          </span>
        </p>
        {state.kind === 'choose' && (
          // A header row over the seeds (the tree's header style); each button also says its columns' words.
          <div className="dx-cands-h" aria-hidden="true">
            <span />
            <span>Seed lord</span>
            <span>Moon’s nakṣatra over the day</span>
            <span>First mahādaśā ends</span>
            <span />
          </div>
        )}
        {state.kind === 'choose' && (
          <ul className="dx-cands" aria-label={`${sysLabel.label} seeds`}>
            {state.rows.map((r) => {
              const busy = props.pending === r.id
              const md1 = seedMd1Ends(r, (jd) => dashaDate(jd, zone, display))
              const ends = md1 === null ? '—' : md1.open ? `${md1.earliest} – ${md1.latest}` : md1.earliest
              // A yoginī's key is her graha's (shortKey: the lanes' and the path's short form); her name is the next cell's.
              const short = shortKey({ system, key: r.c.seedLord, planet: seedPlanet(r) }, display)
              return (
                <li key={r.id}>
                  <button type="button" className="dx-cand" data-cand={r.id} aria-busy={busy || undefined} aria-describedby={`${headId}-why`} disabled={busy} onClick={() => onPick(r.id)}>
                    <b className="k">
                      <Nm mode={short ? codeMode(display) : keyMode(system, r.c.seedLord, display, mode)}>{short ?? rulerKey(system, r.c.seedLord, display)}</Nm>
                    </b>
                    <span className="nm">
                      <Nm>{seedLordName(r, mode)}</Nm>
                      <span className="num t3">{` · ${lordYearsText(r.c.years, numerals)}`}</span>
                    </span>
                    <span className="basis">
                      <span className="visually-hidden">the Moon in </span>
                      <Nm mode={nakshatraNameMode(display)}>{candidateNakshatras(r, display)}</Nm>
                      <span className="num t3">{` · ${candidateRange(r, chart, zone, display)}`}</span>
                    </span>
                    <span className="md1">
                      <span className="visually-hidden">, the first mahādaśā ends </span>
                      <span className="num">{ends}</span>
                    </span>
                    <span className="tag">{busy ? <span className="t3">Computing…</span> : r.working ? <span className="nowtag">WORKING MOMENT</span> : null}</span>
                  </button>
                  {props.failed?.id === r.id && (
                    <p className="dx-why warn" role="alert">
                      <Icon name="warn" size={12} />
                      <span>Couldn’t compute these periods. {props.failed.text}</span>
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

/** A candidate's span of the day on the daśā clock, as the chooser's column writes it: `until 01:47`, `01:47–22:50`, `from 22:50`, `all day`. */
function candidateRange(r: DashaCandidateRow, chart: ChartResult, zone: ReturnType<typeof dashaZone>, display: DisplaySettings): string {
  const w = chart.unknownTime?.window
  const first = w !== undefined && r.c.utWindow.start <= w.start
  const last = w !== undefined && r.c.utWindow.end >= w.end
  if (first && last) return 'all day'
  if (first) return `until ${dashaClock(r.c.utWindow.end, zone, display)}`
  if (last) return `from ${dashaClock(r.c.utWindow.start, zone, display)}`
  return `${dashaClock(r.c.utWindow.start, zone, display)}–${dashaClock(r.c.utWindow.end, zone, display)}`
}

/** A keycap that is a button: 24 × 24 hit area, the 17 px cap drawn against its inner edge (`side`), so a pair reads as the reference's ← → caps 2 px apart. */
function KeyButton(props: { icon: 'arrowl' | 'arrowr' | 'arrowu' | 'arrowd'; side: 'l' | 'r'; label: string; keys: string; onClick: () => void }): React.JSX.Element {
  return (
    <button type="button" className={`kcap-btn ${props.side}`} aria-label={props.label} aria-keyshortcuts={props.keys} title={props.label} onClick={props.onClick}>
      <kbd className="kc-ico" aria-hidden="true">
        <Icon name={props.icon} size={10} />
      </kbd>
    </button>
  )
}

interface Fact {
  k: string
  node: React.ReactNode
  title?: string
}

/**
 * The header's fact line (DESIGN §5: Seed, Birth balance, Year, …, Times), engine values only (D24). `seed` is the
 * unknown birth time's picked seed whose birth `chart` is (null for a known time), `natal` the tab's chart.
 */
function useFacts(chart: ChartResult, system: DashaSystem, now: number, seed: DashaCandidateRow | null, natal: ChartResult): Fact[] {
  const { display, mode } = useApp()
  const tree = chart.dashas[system]
  const zone = dashaZone(chart)
  const numerals = display.format.numerals
  const n = (s: string): string => toNumerals(s, numerals)
  const out: Fact[] = []
  const firstMd = tree.periods.find((p) => !p.zeroLength)
  // W8, W14 (QA w2r finU4-q1): under a picked seed the elapsed share and the Birth balance are the tree's, at the one
  // birth its periods assume, and both move with the birth across the seed's span, as far as the note beneath says the
  // first mahādaśā's end moves (model/dashaCandidates `seedBalanceOpen`, the engine's `md1EndEarliest` … `md1EndLatest`
  // compared as the note writes them). Each is then in the shared Varies mark, titled with the birth and that range
  // (`seedRangeTitle`). The sensitivity has its own range (C145, below).
  const natalZone = dashaZone(natal)
  const balanceOpen = seedBalanceOpen(seed, system, (jd) => dashaDate(jd, natalZone, display))
  const rangeTitle = balanceOpen && seed !== null ? seedRangeTitle(seed, natal, display, mode) : null
  const varies = (node: React.ReactNode): React.ReactNode =>
    rangeTitle === null ? (
      node
    ) : (
      <span className="vy" title={rangeTitle}>
        {node}
        <SrText>{VARIES_SR}</SrText>
      </span>
    )
  // While the birth time is unknown the birth is the one these periods assume (the note's), not an instant on record.
  const atBirth = seed === null ? 'at birth' : 'at the birth these periods assume'
  if (system === 'chara' && tree.chara) {
    out.push({ k: 'variant', node: <>Variant <b>{charaVariantName(tree.chara.variant)}</b></> })
    out.push({ k: 'order', node: <>Order <b>{tree.chara.forward ? 'forward' : 'reverse'}</b></>, title: 'The direction the mahādaśā signs follow from the Lagna sign' })
  } else {
    if (tree.seedNakshatra !== undefined) {
      // Only Viṃśottarī may take the lagna as its seed (dashas §2.6); Aṣṭottarī counts the elapsed share over the
      // first lord's group of nakṣatras (§4.2: arc27 and the Abhijit scheme alike), never over one nakṣatra or part.
      const lagnaSeed = system === 'vimshottari' && chart.settings.dasha.vimshottari.seed === 'lagna'
      const group = system === 'ashtottari'
      const nak = <Nm mode={nakshatraNameMode(display)}>{nakshatraName(tree.seedNakshatra, display)}</Nm>
      // W16 (QA w2r reqU4-q1): a picked seed whose span holds more than one nakṣatra (an Aṣṭottarī group: Revatī, Aśvinī
      // and Bharaṇī all day on New Delhi 2025-10-08) leaves the Moon's nakṣatra to the birth time, so the chip's is the
      // birth the periods assume (the working moment's, or the seed's birth's, `seedVariesTitle`), in the shared Varies
      // mark as the note beneath says it; a seed of one nakṣatra (Viṃśottarī, Yoginī) fixes it, plain.
      const nakOpen = seed !== null && seedNakshatraOpen(seed, system)
      out.push({
        k: 'seed',
        node: (
          <>
            <Txt>{lagnaSeed ? 'Seed (Lagna)' : 'Seed'}</Txt>{' '}
            <b>
              {nakOpen ? (
                <span className="vy" title={seed.working ? VARIES_TITLE : seedVariesTitle(seed, natal, display)}>
                  {nak}
                  <SrText>{VARIES_SR}</SrText>
                </span>
              ) : (
                nak
              )}
            </b>{' '}
            {varies(<span className="num">{formatPercent(Math.min(1, Math.max(0, tree.elapsedAtBirth)), 2, numerals)}</span>)} {group ? 'of its group elapsed' : 'elapsed'}
          </>
        ),
        title: group
          ? `The share of the first lord’s group of nakṣatras the Moon had passed ${atBirth} (Aṣṭottarī balances over the group)`
          : `The share of its nakṣatra the ${lagnaSeed ? 'Lagna' : 'Moon'} had passed ${atBirth}`,
      })
    }
    if (firstMd) {
      out.push({
        k: 'balance',
        node: (
          <>
            Birth balance{' '}
            <b>
              <Nm mode={keyMode(system, firstMd.key, display, mode)}>{rulerKey(system, firstMd.key, display)}</Nm>
            </b>{' '}
            {varies(<span className="num">{balanceText(tree, numerals)}</span>)}
          </>
        ),
      })
    }
  }
  // Birth-time sensitivity (E14 `seedSensitivity`, absent while null): `Birth +1 min → −1.98 d`, a birth one minute
  // later moves every daśā date by the signed days (a later birth moves a Moon-seeded tree earlier). The arrow reads the
  // two signed numbers as a relation; it is drawn as an icon (the bundled faces have no →, ≈ or ∓) and spoken as words.
  // C145 (R-K, W8): under a picked seed the figure is the birth's these periods assume, and it moves with the birth over
  // the seed's span: in the shared Varies mark where the engine's least and greatest over the span (unknown-time UT-6.5)
  // print otherwise at two places (`seedRate`; the working seed Ketu on New Delhi 2025-10-08, −2.00 and −1.99), titled
  // with that birth and the range; plain where they print alike (seed Śukra, −5.72 at both ends).
  const s = tree.seedSensitivity
  if (s) {
    const d = s.daysPerMinute
    const signed = (x: number): string => `${x < 0 ? '−' : '+'}${formatTruncated(Math.abs(x), 2)}`
    const mag = n(formatTruncated(Math.abs(d), 2))
    const rate = seedRate(seed, system, signed)
    const rateTitle = rate?.open && seed !== null ? n(seedRateTitle(seed, rate, 'd', tree.yearLength, natal, display, mode)) : null
    // the mark takes the unit too, so the words say `−2.00 d, varies with birth time`
    const fig = (
      <>
        <b className="num">
          {d < 0 ? '−' : '+'}
          {mag}
        </b>{' '}
        d
      </>
    )
    out.push({
      k: 'sens',
      node: (
        <>
          Birth {n('+1')} min <Icon name="arrowr" size={11} className="rel" />
          <span className="visually-hidden">moves every date by</span>{' '}
          {rateTitle === null ? (
            fig
          ) : (
            <span className="vy" title={rateTitle}>
              {fig}
              <SrText>{VARIES_SR}</SrText>
            </span>
          )}
        </>
      ),
      title: `Birth-time sensitivity: a birth one minute later moves every daśā date ${mag} days ${d < 0 ? 'earlier' : 'later'}, one minute earlier ${mag} days ${d < 0 ? 'later' : 'earlier'} (measured at the end of the first mahādaśā, from the ${s.seed === 'lagna' ? 'Lagna' : 'Moon'}’s speed ${atBirth}).`,
    })
  }
  // The year (dashas §1.2): its days where a year is a fixed count of them, else the model's name alone, in the words
  // the status bar uses (YEAR_NAMES: `calendar years (birth anniversaries)`, `true solar return`; statusFacts `dashaYearFact`). Cara under
  // `chara.yearLength = inherit` says it takes the daśā year (§1.2.3; the tree reports the effective length only).
  const model = dashaYearModel(tree.yearLength)
  const yearName = yearLengthName(tree.yearLength)
  const inherited = system === 'chara' && chart.settings.dasha.chara.yearLength === 'inherit'
  const yearTitle = [
    model === 'civilCalendar'
      ? 'Calendar years: each daśā year runs from one birth anniversary to the next, at the birth time.'
      : model === 'trueSolar'
        ? 'Each daśā year runs from one return of the Sun to its sidereal longitude at birth to the next.'
        : `A daśā year of ${yearDaysText(tree.yearDays)} days (${yearName}).`,
    system !== 'chara' ? '' : inherited ? 'Cara takes the daśā year length (Cara daśā year length: “Same as the daśā year”).' : 'Cara’s own year length (Cara daśā year length).',
  ]
    .filter(Boolean)
    .join(' ')
  out.push({
    k: 'year',
    node:
      model === 'linear' ? (
        <>
          Year <b className="num">{n(yearDaysText(tree.yearDays))}</b> d <Txt>{yearName}</Txt>
          {inherited && <>, inherited</>}
        </>
      ) : (
        <>
          Year <b>{yearName}</b>
          {inherited && <>, inherited</>}
        </>
      ),
    title: yearTitle,
  })
  // The tree's source note, the one string the inspector's Derivation also writes (sourceNote: `MD · AD engine, PD–PrD derived`).
  const src = sourceLevels(tree)
  out.push({
    k: 'src',
    node: <>{sourceNote(tree)}</>,
    title: `Computed with the chart: ${src.engine.join(', ')}.${src.derived.length ? ` Derived by the engine from the parent period when a row opens: ${src.derived.join(', ')}.` : ''}`,
  })
  out.push(useTimesFact(chart, tree, zone, now, numerals))
  return out
}

/**
 * The notes under the lanes header: the candidate the tree is for when the birth time is unknown (its seed, its span,
 * the birth it assumes and the first mahādaśā's end over the span), the Aṣṭottarī applicability (model/dasha
 * `ashtottariApplicabilityNote`: while the birth time is unknown, the value of the birth the periods assume in the
 * shared Varies mark, that birth named as the seed note names it, W8, W10, W16; for a known time its value in that
 * mark where the engine reads another within ±U, `spread`, the river's `useAshtottariSpread`), and the engine's
 * warnings for this tree in the user's words (never codes, never `UNVERIFIED` in the sentence: an unverified rule
 * carries the shared Unverified tag, its reason in the title, W6).
 */
function useNotes(chart: ChartResult, system: DashaSystem, now: number, candidate: DashaCandidateRow | null, natal: ChartResult, spread: AshtottariSpread): DashaNote[] {
  const { display, mode } = useApp()
  const tree = chart.dashas[system]
  const out: DashaNote[] = []
  // No period runs now (a historical chart's daśās have all run out, or a future birth's have not begun): said here,
  // so the tree's every row `past`, the absent NOW tag and the lanes without a pin read as what they are.
  const at = timelineState(tree.periods, now)
  if (at.state !== 'running') {
    const zone = dashaZone(chart)
    const when = dashaDateTime(at.jd, zone, display, false, birthAnchor(chart, tree, zone))
    out.push({
      text: at.state === 'ended' ? `No period runs now: the ${SYSTEM_LABEL[system]} daśās of this chart ended on ${when}. The last periods are shown.` : `No period runs yet: the ${SYSTEM_LABEL[system]} daśās of this chart begin on ${when}.`,
      severity: 'info',
      unverified: false,
    })
  }
  if (candidate) {
    const zone = dashaZone(natal)
    const r = candidate
    // The range the fact line's marks read (`seedBalanceOpen`); one date where its two ends read alike.
    const md1 = seedMd1Ends(r, (jd) => dashaDate(jd, zone, display))
    const ends = md1 === null ? '' : md1.open ? `; over that span the first mahādaśā ends between ${md1.earliest} and ${md1.latest}` : `; over that span the first mahādaśā ends on ${md1.earliest}`
    out.push({
      text: `The birth time is unknown. Seed picked: ${seedLordName(r, mode)}, the Moon in ${candidateNakshatras(r, display)} ${candidateSpan(r, natal, display)}. These periods are for a birth at ${dashaDateTime(r.at, zone, display)}, ${r.working ? 'the working moment' : 'the middle of that span'}${ends}.`,
      severity: 'warning',
      unverified: false,
    })
  }
  const warned = tree.warnings.map((w) => dashaWarningNote(w, { sign: (s) => signName(s, mode), point: (id) => pointName(id, mode) }))
  // The tab's chart says whether the birth time leaves the flag open (a candidate birth's chart is a known time). The
  // birth the periods assume: the picked seed's (`row.at`, the working moment for the chart's own tree), else the
  // working moment, whose value is the working chart's.
  const birthAt = candidate?.at ?? natal.unknownTime?.workingJdUt ?? tree.jdBirthUt
  const open = ashtottariApplicabilityOpen(natal) ? { birth: dashaDateTime(birthAt, dashaZone(natal), display), title: candidate ? seedVariesTitle(candidate, natal, display) : VARIES_TITLE } : null
  const varies = open ? null : ashtottariVariesWhy(spread, openWithin(chart, natal, null, display), polarWords(polarNote(chart.warnings)))
  const applicability = system === 'ashtottari' ? ashtottariApplicabilityNote(tree, chart.settings.dasha.ashtottari.applicability, { point: (id) => pointName(id, mode) }, open ?? (varies ? { title: varies } : null)) : null
  // The engine's own note on an undecided Aṣṭottarī applicability says what the view's would, and why.
  if (applicability && !(applicability.undecided && warned.some((w) => w.undecided))) out.push(applicability)
  out.push(...warned)
  return out
}

/** The place an IANA zone is named for, as people say it: `Asia/Kolkata` → `Kolkata`, `America/Argentina/Buenos_Aires` → `Buenos Aires`. */
function zonePlace(id: string): string {
  return (id.split('/').pop() ?? id).replace(/_/g, ' ')
}

/**
 * `Times in IST · UTC+05:30`: the zone the daśā dates are in, by its short name and offset, when one offset holds for
 * every date the tree shows (from the first mahādaśā's start to the last one's end, and now), in the words and order the
 * Pañcāṅga and Transit views write their zone line (`times in IST · UTC+05:30`; `Times in UTC+05:30` when the zone has
 * no short name or the chart keeps a fixed offset); a zone whose offset changes over that span (summer time, or a
 * change of standard time such as Asia/Kolkata before 1906 or Asia/Kathmandu in 1986) is named by its place, `Times in
 * Kolkata, offset varies`, the IANA id in the title; a birthplace clock that changes over that span (an LMT-era or
 * territory birthplace, SCOPE rulings 9 and 11) reads `Times on the birthplace clock`, its clocks in the title. Neither
 * is wider than the words it replaced (`Times Kolkata local, offset varies`, `Times birthplace clock, offset varies`),
 * so a fact line that kept one row beside the title at 1280 still does. A pinned birth's own second on its pinned
 * offset (the engine's birth segment) is no clock the birthplace kept: neither the span test nor the title counts it
 * (SCOPE ruling 13, `spanZone` and `clockNames` with the birth's ms).
 */
function useTimesFact(chart: ChartResult, tree: DashaTree, shown: ReturnType<typeof dashaZone>, now: number, numerals: Numerals): Fact {
  // The one offset of the span, or null when it changes (computed once per chart and tree, not on the clock's tick).
  const fixedOffset = useMemo(() => {
    const first = tree.periods[0]?.startJdUt ?? tree.jdBirthUt
    const last = tree.periods[tree.periods.length - 1]?.endJdUt ?? tree.jdBirthUt
    const z = spanZone(dashaZone(chart), first, last, chart.time.offsetMinutes, birthUtcMs(chart.time))
    if (z.kind !== 'iana') return null
    const off = (jd: number): number => zoneOffsetMs(z, (jd - 2440587.5) * 86_400_000) / 60_000
    const o = off(tree.jdBirthUt)
    // Twice a year (half a year apart) across the span catches summer time and every change of standard offset.
    for (let jd = first; jd < last + 182.62; jd += 182.62) if (off(Math.min(jd, last)) !== o) return null
    return o
  }, [chart, tree])
  // A birthplace clock (SCOPE rulings 9 and 11; astro-core §4.4 LM-10 "Display of other dates") reads as the one segment
  // that holds every date the tree shows and now, else as the clock: each date on the clock the birthplace kept then.
  const birthMs = birthUtcMs(chart.time)
  const zone = spanZone(shown, Math.min(tree.periods[0]?.startJdUt ?? tree.jdBirthUt, now), Math.max(tree.periods[tree.periods.length - 1]?.endJdUt ?? tree.jdBirthUt, now), chart.time.offsetMinutes, birthMs)
  if (zone.kind === 'fixed') return { k: 'times', node: <>Times in <span className="num">{toNumerals(zone.label, numerals)}</span></> }
  if (zone.kind === 'clock') {
    return { k: 'times', node: <>Times on the birthplace clock</>, title: toNumerals(birthplaceClockTitle(zone, birthMs), numerals) }
  }
  const ms = (now - 2440587.5) * 86_400_000
  const nowOff = zoneOffsetMs(zone, ms) / 60_000
  if (fixedOffset === null || nowOff !== fixedOffset || zoneOffsetMs(zone, ms + 182 * 86_400_000) / 60_000 !== fixedOffset) {
    return {
      k: 'times',
      node: <>Times in {zonePlace(zone.zone)}, offset varies</>,
      title: `${zone.zone}: each date is shown in the zone’s offset at that date`,
    }
  }
  const region = zone.zone === chart.input.place.tz ? chart.input.place.countryCode : null
  const abbr = zoneAbbr(now, zone, region, null)
  return {
    k: 'times',
    node: (
      <>
        Times in {abbr ? `${abbr} · ` : ''}
        <span className="num">{toNumerals(formatOffset(nowOff), numerals)}</span>
      </>
    ),
    title: zone.zone,
  }
}
