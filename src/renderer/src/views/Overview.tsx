/**
 * Overview (DESIGN §5 Chart card, Legend, Planet table; plan-redesign §3.1; docs/spec/redesign/U3.md): the chart
 * slots, one legend line and the Grahas table, on the canvas beside the inspector.
 *
 * Slots: D1 Rāśi, the Candra lagna (U2's Moon reference: the Moon's sign is house 1, D1 positions), then the varga of
 * `display.ui.overviewSlot2` (default D9) with its quick-switcher (DESIGN chips mode: D9 D10 D7 D60 and ⌄ for every
 * varga the engine charted; also `v` + digits and the palette), or the Bhāveśa Web (T1-08, the switcher's `Bhāveśa`
 * chip; docs/spec/redesign/IN-bhavesha.md), whose card keeps the chart cards' height. Each card's heading names the chart in IAST
 * (`lang="sa-Latn"`) with its Devanagari and method, over the caption `Lagna Cn 19°24′ · lord Mo in 1 · Moon in 1`
 * (U2's ChartView heading). Formatting and lookups only (D24).
 *
 * The table's sort lives here: while the rows are sorted, Reset sort sits at the right end of the legend line, so
 * sorting never moves the table (no extra row) and the canvas keeps its fit.
 *
 * The Sandhi state (T1-06; docs/spec/redesign/IN-sandhi.md §2, §7): opened by ⌘K `Birth-time sensitivity` (the tab's
 * bus key `open.sandhi`, through `openSandhiState`), it shows D1, D9 and the varga whose Lagna flips nearest the
 * recorded time (the Candra lagna beyond the polar limit) at the ladder's trial time (BT6, IC §10.1), and the Sandhi
 * Ladder card in the Grahas table's place; the slots yield the card the height of its whole stack (never below 216).
 * Collapsed, the card is a control row under the table. With the time unknown the slots' row is the Candra lagna chart
 * and the card, and the table keeps its place. Closing restores the user's slots: the stored `overviewSlot2` is never
 * written by it.
 *
 * An opening tab (SCOPE C129; IN-sandhi §2): while the tab's chart is computed and saved (`chart` null, the shell's view
 * request `the chart`) and the intake's Expand has opened the Sandhi state, the intake's preview of the same instant
 * under the same settings lays the state out at the landed chart's sizes, and nothing of it is shown: the slots, the
 * legend line and the card's title row past its title held hidden in their places, the card's body one area held for
 * `the chart`. The same canvas and card then take the landed chart (one element each). With no preview, or the state
 * not opened, the canvas is empty and busy until the chart lands.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type KeyboardEvent, type ReactNode, type RefObject, type SetStateAction } from 'react'
import { flushSync } from 'react-dom'
import type { CalcSettings, ChartResult, VargaKey } from '@shared/types'
import { unwrap } from '../api'
import { SHODASHAVARGA_KEYS } from '@shared/types'
import { ChartLegend, legendClassAt } from '../components/chartSymbols'
import { ChartView } from '../components/ChartView'
import { Icon } from '../components/Icon'
import { PlanetTable } from '../components/PlanetTable'
import { CANONICAL_SORT, isSorted, sortStatement, type LegendClass, type LegendSlot, type SortState } from '../components/planetFacts'
import { CANDRA_NAME, chartNote, VARGA_IAST } from '../model/labels'
import { VARGA_ORDER } from '../model/vargaNames'
import type { Command } from '../shell/commands'
import { useApp, useSelection, useVargaSequence, useViewCommands } from '../state'
import { toNumerals, type Numerals } from '@shared/format'
import { setView, tabIdOf, useTabBus } from '../instruments/kit/bus'
import { recordViewRequest } from '../instruments/kit/audit'
import { nearestFlipVarga, offsetSec, TRIAL_LABEL } from '../instruments/sandhi/model'
import { openSandhiState, SANDHI_OPEN } from '../instruments/sandhi/open'
import { restingCard, type SandhiNeed } from '../instruments/sandhi/layout'
import { fitLadder, kitMeasure } from '../instruments/kit/measure'
import { useFontsReady } from '../measure'
import { SANDHI_ID, SandhiLadder } from '../instruments/sandhi/SandhiLadder'
import { BhaveshaWeb } from '../instruments/bhavesha/BhaveshaWeb'
import { chartEdge } from '../instruments/bhavesha/layout'
import { BW_IAST, BW_SHED, BW_TITLE } from '../instruments/bhavesha/model'
import { useSwr } from '../model/swr'

/** What the slot charts draw, for the legend: degrees anywhere, and their size class (D26 markers, the arrows). */
export interface SlotMarks {
  deg: boolean
  z: LegendClass
}
/** The designed slot (s = 324, size class M at DPR 2) until the figures are measured. */
const SLOT_MARKS_M: SlotMarks = { deg: true, z: legendClassAt(324, 2) }

/**
 * The slot charts' marks from their figures (`data-deg`, and the size class of the first one's edge `data-s` at its
 * `data-dpr`: the three slots share one edge). A figure not yet measured leaves the M default.
 */
function slotMarks(figs: readonly HTMLElement[]): SlotMarks {
  const s = Number(figs[0]?.dataset.s)
  const dpr = Number(figs[0]?.dataset.dpr) || 2
  return {
    deg: figs.some((f) => f.dataset.deg === '1'),
    z: Number.isFinite(s) && s > 0 ? legendClassAt(s, dpr) : SLOT_MARKS_M.z,
  }
}

const sameMarks = (a: SlotMarks, b: SlotMarks): boolean =>
  a.deg === b.deg && a.z.k === b.z.k && a.z.mk === b.z.mk && a.z.superscript === b.z.superscript && a.z.marks === b.z.marks && a.z.arrows === b.z.arrows && a.z.dpr === b.z.dpr

/** The three slot charts (U3.md §1): D1, the Candra lagna (D1 positions from the Moon), then the switchable varga. */
export function overviewSlots(slotVarga: VargaKey): readonly LegendSlot[] {
  return [
    { varga: 'D1', from: 'lagna', chartId: 'ov-D1' },
    { varga: 'D1', from: 'moon', chartId: 'ov-moon' },
    { varga: slotVarga, from: 'lagna', chartId: `ov-${slotVarga}` },
  ]
}

/** The D1 card's method: the chart's house rule (astro-core §5.2 `houses.rasiChart`), in the reference renders' words. */
const RASI_CHART_NOTE: Readonly<Record<CalcSettings['core']['houses']['rasiChart'], string>> = { wholeSign: 'whole sign' }

/** The slot quick-switcher's chips (DESIGN chips mode, D1 excluded: the first slot is always the Rāśi). */
const CHIPS: readonly VargaKey[] = ['D9', 'D10', 'D7', 'D60']

/** What the switchable slot shows: a varga, or the Bhāveśa Web (T1-08). */
type SlotPick = VargaKey | 'bhavesha'

/** `D9 Navāṃśa` (a chart's accessible title and a command's name). */
function vargaTitleIast(v: VargaKey): string {
  return `${v} ${VARGA_IAST[v].iast}`
}

/** The least edge the Sandhi state's slots yield to (T1-06 Placement: size class S's floor). */
const SANDHI_SLOT_FLOOR = 216
/** The slot's designed edge (DESIGN §4.1), the most a yielding slot is drawn at. */
const SLOT_REF = 324
/** How long the canvas and the workspace stand unresized before a resize's held scroll is re-tested (IN-bhavesha §1). */
const SETTLE_MS = 150

/**
 * The edge the Sandhi state's slots are drawn at (IN-sandhi §2): the edge that leaves the card its whole stack, or,
 * where that would take the slots under 216, the tallest of its rests that leaves them 216 or more (a scrolling body
 * whose view ends under a whole row; the slots take the rest), from the slots' edge now and the card row's height now
 * (the two add to a constant while the canvas keeps its height), within 216 … 324; the slot's width caps it further
 * (ChartView). Undefined while the card states no need (collapsed).
 */
export function sandhiSlotEdge(edgeNow: number, rowNow: number, need: SandhiNeed | null): number | undefined {
  if (need === null) return undefined
  const total = edgeNow + rowNow
  return Math.max(SANDHI_SLOT_FLOOR, Math.min(SLOT_REF, Math.floor(total - restingCard(total - SANDHI_SLOT_FLOOR, need))))
}

/** The Sandhi state's slots: D1, D9 and slot 3 (the nearest-flip varga, or the Candra lagna beyond the polar limit). */
export function sandhiSlots(slot3: VargaKey | null): readonly LegendSlot[] {
  return [
    { varga: 'D1', from: 'lagna', chartId: 'ov-D1' },
    { varga: 'D9', from: 'lagna', chartId: 'ov-D9' },
    slot3 ? { varga: slot3, from: 'lagna', chartId: `ov-${slot3}` } : { varga: 'D1', from: 'moon', chartId: 'ov-moon' },
  ]
}

export function Overview({ chart, preview = null, idPrefix }: { chart: ChartResult | null; preview?: ChartResult | null; idPrefix?: string }): React.JSX.Element {
  const tabId = idPrefix ? tabIdOf(idPrefix) : null
  const bus = useTabBus(tabId)
  // the Sandhi state an opening tab lays out from the intake's preview (the time known: the ladder reads its sensitivity)
  const opening = chart === null && tabId !== null && bus.open[SANDHI_OPEN] === true && preview?.sensitivity ? preview : null
  const shown = chart ?? opening
  if (!shown) return <div className="view-overview ov-canvas" aria-busy="true" />
  // one component at one place for the opening and the landed chart, so React keeps the canvas and the card's element
  return <OverviewCanvas chart={shown} pending={chart === null} idPrefix={idPrefix} />
}

/** The Overview's canvas for `chart`; `pending`: `chart` is an opening tab's preview (above), nothing of it shown. */
function OverviewCanvas({ chart, pending, idPrefix }: { chart: ChartResult; pending: boolean; idPrefix?: string }): React.JSX.Element {
  const { api, display, setDisplay, notify } = useApp()
  const tabId = idPrefix ? tabIdOf(idPrefix) : null
  const bus = useTabBus(tabId)
  const sandhi = tabId !== null && bus.open[SANDHI_OPEN] === true && (!!chart.sensitivity || !!chart.unknownTime)
  // The ladder's trial chart (BT6): the recorded input at the probe's offset, superseded as the probe moves; each slot
  // names the offset of the chart it draws (its `meta.trialOffsetMs`), so a slot still on the last trial is never
  // mislabelled while the next one computes. BT6 is the view's first request (INSTRUMENTS-PORT §6.4 Performance),
  // recorded as the kit records a view request, so the e2e times the state's first paint off t₀ and its named
  // exceptions from it (IK.md §13); it is not kept in the kit's cache, whose 256 entries would then hold up to 256
  // trial charts of about 440 kB each (IN-sandhi §2). An opening tab asks none: the trial waits for the landed chart.
  const trialMs = sandhi && chart.sensitivity && !pending ? bus.trialOffsetMs : 0
  const chartKey = useMemo(() => JSON.stringify([chart.input, chart.settings]), [chart])
  const trial = useSwr(trialMs !== 0 ? `${chartKey}|${trialMs}` : null, () => {
    recordViewRequest(TRIAL_LABEL, performance.now())
    return api
      .computeChart({
        input: chart.input,
        settings: chart.settings,
        opts: { sensitivity: false, trialOffsetMs: trialMs },
        coalesceKey: `sandhi-trial-${tabId ?? ''}`.slice(0, 64),
      })
      .then(unwrap)
  })
  const trialChart = trialMs !== 0 && trial.value && trial.valueKey?.startsWith(`${chartKey}|`) ? trial.value : null
  const slot3 = useMemo(() => (chart.sensitivity ? nearestFlipVarga(chart.sensitivity) : null), [chart])
  const computed = useMemo(() => VARGA_ORDER.filter((v) => v !== 'D1' && chart.vargas.charts[v]), [chart])
  const stored = display.ui.overviewSlot2
  // The Candra lagna has a slot of its own, so a stored 'moon' (or D1) leaves the switchable slot on its default; a
  // stored 'bhavesha' draws the Bhāveśa Web there (T1-08), its chips naming D9 as the varga a chip press returns to.
  const web = stored === 'bhavesha'
  const slotVarga: VargaKey = stored !== 'moon' && stored !== 'D1' && stored !== 'bhavesha' && chart.vargas.charts[stored] ? stored : 'D9'
  const pick = useCallback((v: SlotPick) => setDisplay({ ui: { overviewSlot2: v } }), [setDisplay])
  // Where the keyboard goes once a pick lands: a pick onto or off the web swaps the slot's card (Slot and BhaveshaWeb),
  // so the picker that took the key is gone; the new card's picker takes the focus back (IN-bhavesha §1).
  const pickFocus = useRef<PickFocus>(null)
  // how many of the web's name parts its r1 sheds before a chip folds (the gloss, then the name; IN-bhavesha §1), so
  // picking `Bhāveśa` leaves the D9 card's chips in place
  const [bwShed, setBwShed] = useState(0)
  // how many of the slot's varga chips are folded, for the row they were measured on (a list of chips' keys): the
  // slot's, not the card's, so the card shown after a swap keeps the chips the other folded (IN-bhavesha §1)
  const [slotFold, setSlotFold] = useState<ChipFold>({ key: '', n: 0 })
  const fold = useMemo(() => ({ ...slotFold, set: setSlotFold }), [slotFold])

  const onSequence = useCallback(
    (n: number) => {
      const v = `D${n}` as VargaKey
      if (v !== 'D1' && chart.vargas.charts[v]) pick(v)
      else notify(n === 1 ? 'The Rāśi is always the first chart.' : `D${n} is not a varga this chart has.`)
    },
    [chart, pick, notify],
  )
  useVargaSequence(onSequence)
  const cmds = useMemo<Command[]>(
    () => [
      ...computed.map((v): Command => ({
        id: `overview.slot.${v}`,
        group: 'Commands',
        title: `Overview chart: ${vargaTitleIast(v)}`,
        detail: !web && v === slotVarga ? 'showing' : undefined,
        keywords: ['varga', 'slot', VARGA_IAST[v].iast, v.toLowerCase()],
        icon: 'grid',
        run: () => pick(v),
      })),
      {
        id: 'overview.slot.bhavesha',
        group: 'Commands',
        title: `Overview chart: ${BW_TITLE}`,
        detail: web ? 'showing' : undefined,
        keywords: ['bhavesha', 'bhāveśa', 'lords', 'lordship', 'web', 'slot'],
        icon: 'grid',
        run: () => pick('bhavesha'),
      },
    ],
    [computed, slotVarga, pick, web],
  )
  const sandhiCmds = useMemo<Command[]>(
    () =>
      tabId !== null && (chart.sensitivity || chart.unknownTime)
        ? [
            {
              id: 'overview.sandhi',
              group: 'Commands',
              title: 'Birth-time sensitivity',
              detail: sandhi ? 'showing' : 'Sandhi Ladder',
              keywords: ['sandhi', 'ladder', 'birth time', 'trial', 'uncertainty', 'rectification'],
              icon: 'clock',
              run: () => openSandhiState(tabId),
            },
          ]
        : [],
    [tabId, chart, sandhi],
  )
  const allCmds = useMemo(() => [...sandhiCmds, ...cmds], [sandhiCmds, cmds])
  useViewCommands('overview', allCmds)

  // The legend explains what the slot charts draw (DESIGN §5 Legend), read from the charts themselves: the degrees key
  // only where a figure drew degrees (`data-deg`, size classes M and up), and the samples set as the slots' size class
  // sets their marks (D26: the marker a superscript from M up, raised to the cap line in XS and S, the compact tier's
  // 270 px charts; C and the arrows only where the class draws them).
  const canvasRef = useRef<HTMLDivElement>(null)
  const [drawn, setDrawn] = useState<SlotMarks>(SLOT_MARKS_M)
  // A layout effect, as the canvas's `--fill` (CanvasFill): both read the committed DOM before the first paint (no flash
  // of the degrees key, no jump of the table panel).
  useLayoutEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const read = (): void => {
      const figs = [...el.querySelectorAll<HTMLElement>('.slots figure.chart')]
      const next = slotMarks(figs)
      setDrawn((d) => (sameMarks(d, next) ? d : next))
    }
    read()
    const mo = new MutationObserver(read)
    mo.observe(el, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-deg', 'data-s', 'data-dpr'],
    })
    return () => mo.disconnect()
  }, [])
  const deg = drawn.deg

  // The Sandhi state's slot edge (IN-sandhi §2): the card states its need (its whole stack, and the heights a scrolling
  // body rests at), and the slots are drawn at the edge that leaves it that much, re-measured as the canvas resizes. The
  // edge and the card's row add to a constant, so the measure settles in one step.
  const [need, setNeedNow] = useState<SandhiNeed | null>(null)
  // the card states its need after every layout: a need equal to the last keeps its value, so nothing re-renders
  const setNeed = useCallback((n: SandhiNeed | null) => setNeedNow((o) => (o && n && o.whole === n.whole && o.rests.join() === n.rests.join() ? o : n)), [])
  const [edge, setEdge] = useState<number | undefined>(undefined)
  // a chart with the time unknown carries `sensitivity: null` (the time-known ladder needs the engine's result)
  const timeKnownSandhi = sandhi && !!chart.sensitivity
  useLayoutEffect(() => {
    const el = canvasRef.current
    if (!el || !timeKnownSandhi || need === null) {
      setEdge(undefined)
      return
    }
    const fit = (): void => {
      const row = el.querySelector<HTMLElement>(':scope > .ov-sl-row')
      const s = Number(el.querySelector<HTMLElement>(':scope > .slots figure.chart')?.dataset.s)
      if (!row || !Number.isFinite(s) || s <= 0) return
      const next = sandhiSlotEdge(s, row.getBoundingClientRect().height, need)
      setEdge((e) => (e === next ? e : next))
    }
    fit()
    // the canvas (a window resize) and the card's row (the slots' edge landing, a width class change)
    // committed before the paint (flushSync), so an Expand never paints a frame for the old slot edge (detail-QA
    // overview-19; IN-sandhi §8's frame check at 1366 × 768 and 1280 × 800)
    const ro = new ResizeObserver(() => flushSync(fit))
    ro.observe(el)
    const row = el.querySelector<HTMLElement>(':scope > .ov-sl-row')
    if (row) ro.observe(row)
    return () => ro.disconnect()
  }, [timeKnownSandhi, need])

  // Chips mode (DESIGN §5 Chart card): the switchable slot's r1 is the chip row with the varga's name on the right; the
  // method moves to the name's title.
  const nm = VARGA_IAST[slotVarga]
  const nameTitle = `${nm.iast} ${nm.deva} · ${chartNote(chart, slotVarga, 'lagna').full}`
  const switcher = useMemo(
    () => (
      <>
        <VargaChips value={slotVarga} computed={computed} onPick={pick} focusAfterRef={pickFocus} fold={fold} />
        <span className="vn-grow" />
        <span className="vn" title={nameTitle}>
          <VargaGloss iast={nm.iast} deva={nm.deva} />
        </span>
      </>
    ),
    [slotVarga, computed, pick, nameTitle, nm, fold],
  )

  // The D1 card's r1 (DESIGN §5 Chart card): key, name and Devanagari, and on the right the chart's house method,
  // `whole sign` (the engine's `houses.rasiChart`), as the reference renders write it. ChartView's own note for D1 is
  // the Vargas tile's caption `sign` (DESIGN 08: the D1 mapping, "the sign itself"), the right words in a 202 px tile and
  // the wrong ones over the Rāśi card, whose houses are whole signs (Request U2: a note override, so this node can go).
  const rasiNote = RASI_CHART_NOTE[chart.settings.core.houses.rasiChart]
  const d1Heading = useMemo(
    () => (
      <>
        <SlotName code="D1" iast={VARGA_IAST.D1.iast} deva={VARGA_IAST.D1.deva} />
        <span className="vn-grow" />
        <span className="h-note" title={rasiNote}>
          {rasiNote}
        </span>
      </>
    ),
    [rasiNote],
  )

  // The table's sort (the Lagna row stays first). Reset sort unmounts with the sort, so a keyboard user's focus moves
  // to the Graha header (which then carries aria-sort) instead of dropping to the page body (WCAG 2.4.3).
  const [sort, setSort] = useState<SortState>(CANONICAL_SORT)
  const grahaHead = useRef<HTMLButtonElement>(null)
  const resetSort = (): void => {
    if (document.activeElement instanceof HTMLElement && document.activeElement.classList.contains('reset-sort')) grahaHead.current?.focus({ preventScroll: true })
    setSort(CANONICAL_SORT)
  }
  const tableHead = useId()
  // The Sandhi state's first paint off t₀ (a first mount with the probe off t₀, IN-sandhi §2) waits for BT6: the frame,
  // slots and card together, so no frame draws the recorded charts beside a card that reads the trial (R-R: a partial
  // paint is a wrong paint, and BT6 is no slow request). Once the frame has painted, a probe move keeps it: each slot
  // keeps the chart it draws, named by its own offset, until the next trial chart lands. A BT6 that fails lets the
  // frame paint the recorded charts, each named as the recorded one.
  const [framed, setFramed] = useState(false)
  const held = timeKnownSandhi && trialMs !== 0 && trialChart === null && trial.error === null && !framed
  // the frame counts as painted from the first render not held, and is forgotten when the state closes: adjusted while
  // rendering (React's way to keep state that follows other state), so no commit draws the frame before it is known
  const framedNext = timeKnownSandhi && (framed || !held)
  if (framedNext !== framed) setFramed(framedNext)
  // The slot charts, one list for the cards and for what the legend reads off them.
  const timeSandhi = timeKnownSandhi
  const daySandhi = sandhi && !timeSandhi
  // with the Bhāveśa Web in the third slot the legend reads the two charts
  const slots = useMemo(
    () => (timeSandhi ? sandhiSlots(slot3?.varga ?? null) : daySandhi ? [CANDRA_SLOT] : web ? overviewSlots(slotVarga).slice(0, 2) : overviewSlots(slotVarga)),
    [timeSandhi, daySandhi, slot3, slotVarga, web],
  )
  const slotChart = trialChart ?? chart
  const slotIds = useMemo(() => Object.fromEntries(slots.filter((x) => x.from === 'lagna').map((x) => [x.varga, x.chartId])) as Partial<Record<VargaKey, string>>, [slots])
  // Off t₀ the slots draw the trial chart and the inspector reads the recorded one, so a house, sign or graha chosen in
  // a slot (or still chosen there from t₀) is not pushed to the inspector: the ladder selects its varga's Lagna row
  // instead, and the slot's selection is cleared (IN-sandhi §6, R19), before the paint
  const { selection, select } = useSelection()
  useLayoutEffect(() => {
    if (!trialChart || tabId === null || !selection?.chartId) return
    const sl = slots.find((x) => x.chartId === selection.chartId)
    if (!sl) return
    if (sl.from === 'lagna') setView(tabId, SANDHI_ID, { segment: `lagna-${sl.varga}` })
    select(null)
  }, [trialChart, tabId, selection, slots, select])
  // the canvas alone while BT6 is in flight at the first paint off t₀ (above)
  if (held)
    return (
      <div className="view-overview ov-canvas ov-sandhi" ref={canvasRef} data-deg={deg ? '1' : '0'} aria-busy="true">
        <CanvasFill />
      </div>
    )
  const table = (
    <section className="panel lower" aria-labelledby={tableHead}>
      <h2 className="visually-hidden" id={tableHead}>
        Grahas
      </h2>
      <PlanetTable chart={chart} sort={sort} onSort={setSort} grahaHeadRef={grahaHead} />
    </section>
  )

  return (
    <div className={`view-overview ov-canvas${sandhi ? ' ov-sandhi' : ''}${pending ? ' ov-pending' : ''}`} ref={canvasRef} data-deg={deg ? '1' : '0'} aria-busy={pending || undefined}>
      {/* first, so the canvas's `--fill` is set before the slot charts measure */}
      <CanvasFill />
      {timeSandhi ? (
        <div className="slots">
          {slots.map((sl, i) => {
            const rule = i === 2 && slot3 && sl.varga === slot3.varga ? slot3Note(slot3, slotChart, display.format.numerals) : null
            const name = trialTitle(sl.from === 'moon' ? CANDRA_NAME.iast : vargaTitleIast(sl.varga), slotChart, display.format.numerals)
            return (
              <Slot
                key={sl.chartId}
                chart={slotChart}
                slot={sl}
                size={edge}
                title={rule ? `${name}, ${rule.name}` : name}
                heading={
                  <TrialHeading
                    varga={sl.varga}
                    moon={sl.from === 'moon'}
                    chart={slotChart}
                    note={sl.varga === 'D1' && sl.from === 'lagna' ? { rungs: [rasiNote], title: rasiNote } : rule && { ...rule, keep: true }}
                  />
                }
              />
            )
          })}
        </div>
      ) : daySandhi && tabId !== null ? (
        <div className="slots ov-sl-day">
          <Slot chart={chart} slot={CANDRA_SLOT} title={CANDRA_NAME.iast} />
          <SandhiLadder chart={chart} tabId={tabId} slot3={null} slotIds={NO_SLOT_IDS} />
        </div>
      ) : (
        <div className="slots">
          <Slot chart={chart} slot={slots[0]!} title={vargaTitleIast('D1')} heading={d1Heading} />
          <Slot chart={chart} slot={slots[1]!} title={CANDRA_NAME.iast} />
          {web ? (
            <BhaveshaWeb
              chart={chart}
              tabId={tabId}
              shed={bwShed}
              picker={
                <VargaChips
                  value="bhavesha"
                  computed={computed}
                  onPick={pick}
                  focusAfterRef={pickFocus}
                  fold={fold}
                  shed={{ n: bwShed, max: BW_SHED, set: setBwShed }}
                  twin={{ v: slotVarga, ...VARGA_IAST[slotVarga] }}
                />
              }
            />
          ) : (
            <Slot chart={chart} slot={slots[2]!} title={vargaTitleIast(slotVarga)} heading={switcher} />
          )}
        </div>
      )}
      <div className="ov-mid">
        {/* the legend keys the slots shown (IN-sandhi §2): in a trial, the trial chart they draw (its Lagna lord, R, C and
            degree samples), never the recorded one (S12 review 2 of wave 4: past a D1 flip it named the recorded lord) */}
        <OverviewLegend chart={timeSandhi ? slotChart : chart} marks={drawn} slots={slots} />
        {isSorted(sort) && (
          <button type="button" className="reset-sort" title={`${sortStatement(sort)}; Reset sort returns to graha order`} onClick={resetSort}>
            Reset sort
          </button>
        )}
      </div>
      {timeSandhi && tabId !== null ? (
        <div className="ov-sl-row">
          {table}
          <SandhiLadder chart={chart} tabId={tabId} slot3={slot3} slotIds={slotIds} onNeed={setNeed} pending={pending} />
        </div>
      ) : (
        table
      )}
    </div>
  )
}

/**
 * The canvas's `--fill` (DESIGN §3): the canvas is at least the workspace's content height and the table panel takes
 * whatever the slots leave, so its bottom edge meets the canvas padding level with the inspector's (none at 1440 × 900,
 * 54 px at 1280 × 900). It is measured here because the canvas sits in a tab host of no definite height. Drawn as the
 * canvas's first child, before the slots: React runs an earlier sibling's layout effects before a later sibling's
 * subtree, so `--fill` is set before the slot charts measure their stages (U1 Chart tabs stay mounted, SCOPE C148).
 * Set after them, a re-shown Overview at 1440 × 900 overflowed the workspace in its first frame, whose classic
 * scrollbar took 11 px from the slots and drew each chart 4 px small (322 px for 326). It finds the canvas from an
 * element of its own, whose ref is attached before its layout effect runs (the canvas's ref is attached only after its
 * children's layout effects).
 *
 * A shown tab's host joins the document before its content's layout effects run (AppShell `HostAttach`, SCOPE C147), so
 * the first measure finds the workspace. The workspace is still looked up on every measure, as in Yogas' and Transit's
 * copies of this measure: a canvas measured out of the document is measured again by its own resize once it joins. A
 * hidden or detached canvas drops its measure (as the Yogas row does, S2 §3.3), so it is measured afresh when it shows,
 * never laid out at a height the workspace has since lost.
 */
function CanvasFill(): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current?.closest<HTMLElement>('.ov-canvas')
    if (!el) return
    let ws: HTMLElement | null = null
    // the workspace's border box at the last measure, whether a resize's hold is still to be re-tested, and its timer
    let box = ''
    let fresh = false
    let retest = 0
    const ro = new ResizeObserver(() => fit())
    // the spacer that holds a scroll (below): its height, or none
    const hold = (px: number): void => {
      if (px > 0) {
        el.setAttribute('data-bar-hold', '')
        el.style.setProperty('--bar-hold', `${px}px`)
      } else {
        el.removeAttribute('data-bar-hold')
        el.style.removeProperty('--bar-hold')
      }
    }
    const fit = (): void => {
      const host = el.closest<HTMLElement>('.workspace')
      if (host !== ws) {
        if (ws) ro.unobserve(ws)
        ws = host
        if (ws) ro.observe(ws)
      }
      if (!ws || !el.getClientRects().length) {
        el.style.removeProperty('--fill') // detached or a hidden tab: measured when it shows
        hold(0)
        return
      }
      // The workspace's height as laid out (to 1/64 px), not `clientHeight`, which is rounded to a whole pixel: under a
      // banner of fractional height the rounded height can be half a pixel more than the content box, the canvas then
      // ends past it, and the workspace's auto scrollbar takes 11 px from the slots (S2 found it in Yogas, QA S2-q1).
      const cs = getComputedStyle(ws)
      const wr = ws.getBoundingClientRect()
      const inner = wr.height - (parseFloat(cs.borderTopWidth) || 0) - (parseFloat(cs.borderBottomWidth) || 0)
      const pb = parseFloat(cs.paddingBottom) || 0
      const top = el.getBoundingClientRect().top - wr.top - ws.clientTop + ws.scrollTop
      el.style.setProperty('--fill', `${Math.max(0, Math.floor(inner - pb - top))}px`)
      // The scroll is held (IN-sandhi §6): a classic bar takes its width from the slots, and each row of slot charts
      // loses up to that width in height; while the bar shows, the canvas ends in a spacer that tall
      // (`data-bar-hold`), so a scroll that the bar's own loss would end stays, and the bar never comes and goes each
      // frame. An overlay bar takes no width: no spacer.
      const bar = ws.offsetWidth - ws.clientWidth - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(cs.borderRightWidth) || 0)
      const rows = new Set([...el.querySelectorAll(':scope > .slots > *')].map((c) => Math.round(c.getBoundingClientRect().top))).size
      // A resize re-tests the hold once the layout settles (IN-bhavesha §1): its passing layout (the slots narrowed
      // before their charts re-measure) can begin a bar that the spacer then keeps where the content fits without it.
      // With no resize of the canvas or the workspace for `SETTLE_MS`, the spacer goes: the bar stays where the content
      // overflows with it, or goes, and comes back held where the charts' regrowth overflows. Once a resize, never a
      // loop. The workspace's border box is the window's share; the bar never changes it.
      const size = `${wr.width}×${wr.height}`
      if (size !== box) {
        box = size
        fresh = true
      }
      window.clearTimeout(retest)
      if (fresh)
        retest = window.setTimeout(() => {
          fresh = false
          hold(0)
        }, SETTLE_MS)
      hold(bar > 0.5 ? Math.ceil(bar) * rows : 0)
    }
    ro.observe(el)
    fit()
    return () => {
      window.clearTimeout(retest)
      ro.disconnect()
      el.style.removeProperty('--fill')
      hold(0)
    }
  }, [])
  return <span hidden ref={ref} />
}

/**
 * A slot heading's name (DESIGN §5 Chart card): the varga's key (none for the Candra lagna), its IAST name and its
 * Devanagari; the D1 card's r1 and the Sandhi state's slots write it.
 */
function SlotName({ code, iast, deva, show = 0, nameRef }: { code: string | null; iast: string; deva: string; show?: NameShown; nameRef?: RefObject<HTMLSpanElement | null> }): React.JSX.Element {
  return (
    <span className="vn-name" ref={nameRef}>
      {code && <b>{code}</b>}
      {/* a no-break space, as ChartView's name: `.vn-name` is a flex box, where a plain space is not rendered */}
      {code && show < 2 && '\u00a0'}
      {show < 2 && <span lang="sa-Latn">{iast}</span>}
      {show < 1 && (
        <span className="deva" lang="sa-Deva">
          {deva}
        </span>
      )}
    </span>
  )
}

/**
 * The varga slot's name in its chips-mode r1 (DESIGN §5 Chart card): its IAST name and its Devanagari; the web's row
 * sets the same name unseen to measure the D9 card's row (VargaChips' `twin`), so both are this one markup.
 */
function VargaGloss({ iast, deva }: { iast: string; deva: string }): React.JSX.Element {
  return (
    <>
      <span lang="sa-Latn">{iast}</span>
      <span className="deva" lang="sa-Deva">
        {deva}
      </span>
    </>
  )
}

/** How much of a slot's name its heading shows (IN-sandhi §2, §9 R36): 0 whole, 1 without its Devanagari, 2 its key. */
type NameShown = 0 | 1 | 2

/** The Candra lagna's slot, the unknown-time Sandhi state's one chart (IN-sandhi §7). */
const CANDRA_SLOT: LegendSlot = {
  varga: 'D1',
  from: 'moon',
  chartId: 'ov-moon',
}
const NO_SLOT_IDS: Readonly<Partial<Record<VargaKey, string>>> = {}

/** `Trial +4:12`: a trial chart's offset as the card writes it, truncated toward t₀ to the second (IN-sandhi §5). */
function trialWords(chart: ChartResult, numerals: Numerals): string | null {
  const off = chart.meta.trialOffsetMs ?? 0
  return off === 0 ? null : `Trial ${toNumerals(offsetSec(off), numerals)}`
}

/**
 * Slot 3's note (IN-sandhi §2): why its varga is shown, by rungs that always keep the rule's words, `nearest flip ·
 * −0:17` then `nearest flip`, and in a trial `t₀’s nearest flip · −0:17` first (the varga is chosen at t₀); its title
 * the rule whole. Not `of 16`: D1 and D9 are not candidates (R32). `name` is the rule as the slot's chart name carries
 * it (`D45 Akṣavedāṃśa, nearest flip −0:17`), so the words stay in the drawing's title and the card's heading where the
 * row has no room for the note (C21).
 */
function slot3Note(slot3: { varga: VargaKey; atMs: number }, chart: ChartResult, numerals: Numerals): { rungs: string[]; title: string; name: string } {
  const off = toNumerals(offsetSec(slot3.atMs), numerals)
  const rungs = [`nearest flip · ${off}`, 'nearest flip']
  const trial = trialWords(chart, numerals) !== null
  return {
    rungs: trial ? [`t₀’s nearest flip · ${off}`, ...rungs] : rungs,
    title: `Of the sixteen varga Lagnas other than D1 and D9 (the slots beside it), the one whose listed flip is nearest the recorded time: ${slot3.varga}, ${off}`,
    name: `${trial ? 't₀’s ' : ''}nearest flip ${off}`,
  }
}

/** A Sandhi slot's chart name, with the trial it draws: `D9 Navāṃśa, trial +4:12` (IN-sandhi §5). */
function trialTitle(name: string, chart: ChartResult, numerals: Numerals): string {
  const t = trialWords(chart, numerals)
  return t ? `${name}, ${t.toLowerCase()}` : name
}

/**
 * A Sandhi-state slot's r1 (DESIGN §5 Chart card): key, name and Devanagari, and on the right `Trial +4:12` in
 * `--caution` while the chart it draws is a trial chart (its own `meta.trialOffsetMs`), beside the D1 card's method,
 * which the trial chart keeps (IN-sandhi §5).
 */
function TrialHeading({
  varga,
  moon,
  chart,
  note,
}: {
  varga: VargaKey
  moon: boolean
  chart: ChartResult
  note: { rungs: readonly string[]; title: string; keep?: boolean } | null
}): React.JSX.Element {
  const nm = moon ? { iast: CANDRA_NAME.iast, deva: CANDRA_NAME.deva } : VARGA_IAST[varga]
  const { display } = useApp()
  const trial = trialWords(chart, display.format.numerals)
  const mark = trial && (
    <span className="h-note ov-trial" title={`${trial} · not the recorded time`}>
      {trial}
    </span>
  )
  if (note?.keep && !moon) return <RuleHeading code={varga} iast={nm.iast} deva={nm.deva} mark={mark} rungs={note.rungs} title={note.title} />
  return (
    <>
      <SlotName code={moon ? null : varga} iast={nm.iast} deva={nm.deva} />
      <span className="vn-grow" />
      {mark}
      {note && <FitHNote rungs={note.rungs} title={note.title} />}
    </>
  )
}

/**
 * Slot 3's r1 in the Sandhi state (IN-sandhi §2, §9 R36): its name, the trial mark and the rule's note, whose words
 * always stand. The note takes the fullest rung that fits beside the whole name; where none does, the name gives way,
 * its Devanagari first, then its IAST name (the key stays), and the note takes the fullest rung that then fits. Where
 * none fits even beside the key, the name stays whole and the note is hidden. Measured before the paint, again as the
 * row resizes; the name's parts are measured with the name whole and laid out, once for its words and the faces
 * loaded. A heading that mounts out of the document measures nothing and fits nothing until its row is laid out: a fit
 * from zero widths kept the name whole beside a note 44 px past its row (G1 verify 2 of wave 7, when an opening tab's
 * pane joined the document after its content's layout effects; since SCOPE C147 it joins before them, AppShell
 * `HostAttach`).
 */
function RuleHeading({ code, iast, deva, mark, rungs, title }: { code: string; iast: string; deva: string; mark: ReactNode; rungs: readonly string[]; title: string }): React.JSX.Element {
  const noteRef = useRef<HTMLSpanElement>(null)
  const nameRef = useRef<HTMLSpanElement>(null)
  const fonts = useFontsReady()
  // the rungs and the name by value: new arrays of the same words measure nothing again
  const key = JSON.stringify([rungs, code, iast, deva, fonts])
  const parts = useRef<{
    key: string
    widths: readonly [number, number, number]
  } | null>(null)
  const [at, setAt] = useState<{
    key: string
    show: NameShown
    i: number
  } | null>(null)
  const fit = at?.key === key ? at : null
  useLayoutEffect(() => {
    const note = noteRef.current
    const name = nameRef.current
    const row = note?.parentElement
    if (!note || !name || !row) return undefined
    const list = (JSON.parse(key) as [string[]])[0]
    // with the name whole (no fit of these words yet, fit null) and laid out: its width, less its Devanagari, its key
    // alone; null while the name has no box (out of the document)
    const measured = (): readonly [number, number, number] | null => {
      if (parts.current?.key === key) return parts.current.widths
      const whole = name.getBoundingClientRect().width
      if (whole <= 0) return null
      const dv = name.querySelector('.deva')
      const gap = parseFloat(getComputedStyle(name).columnGap) || 0
      const less = dv ? dv.getBoundingClientRect().width + parseFloat(getComputedStyle(dv).marginLeft) + gap : 0
      parts.current = {
        key,
        widths: [whole, whole - less, name.querySelector('b')?.getBoundingClientRect().width ?? whole],
      }
      return parts.current.widths
    }
    const place = (): void => {
      const widths = measured()
      if (!widths) return
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0
      let used = 0
      for (const c of Array.from(row.children)) if (c !== note && c !== name && !c.classList.contains('vn-grow')) used += c.getBoundingClientRect().width
      const room = row.clientWidth - used - gap * (row.children.length - 1) - 0.5
      const size = parseFloat(getComputedStyle(note).fontSize)
      const next = ([0, 1, 2] as const)
        .map((show) => ({
          show,
          i: fitLadder(list, room - widths[show], (t) => kitMeasure(t, size, 400)),
        }))
        .find((x) => x.i >= 0) ?? { show: 0 as const, i: -1 }
      setAt((a) => (a && a.key === key && a.show === next.show && a.i === next.i ? a : { key, ...next }))
    }
    place()
    // a resize after the mount (the slots' edge settling as the card states its need) is fitted in the same frame,
    // before its paint: an update from the observer would otherwise commit a frame later, so one frame showed the rung
    // of the edge before (S12 review 1 of wave 4: Expand's `nothing moves` read `span.h-note 58×14 → 99×14`)
    const ro = new ResizeObserver(() => flushSync(place))
    ro.observe(row)
    return () => ro.disconnect()
  }, [key])
  const shown = fit ? (rungs[fit.i] ?? null) : (rungs[0] ?? null)
  return (
    <>
      <SlotName code={code} iast={iast} deva={deva} show={fit?.show ?? 0} nameRef={nameRef} />
      <span className="vn-grow" />
      {mark}
      <span ref={noteRef} className="h-note" title={title} hidden={shown === null}>
        {shown}
      </span>
    </>
  )
}

/**
 * A heading note that shows the fullest of its rungs the heading row leaves room for (never an ellipsis, never cut;
 * IN-sandhi §2): measured before the paint against the row's width less its other items and gaps, again as the row
 * resizes; where none fits, the note is left out, hidden, so it leaves no empty box and no gap in the row.
 */
function FitHNote({ rungs, title }: { rungs: readonly string[]; title: string }): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  const [at, setAt] = useState<{ key: string; i: number } | null>(null)
  // the rungs by value: a new array of the same words measures nothing again
  const key = JSON.stringify(rungs)
  // measured again when a face finishes loading (its widths change)
  const fonts = useFontsReady()
  useLayoutEffect(() => {
    const el = ref.current
    const row = el?.parentElement
    if (!el || !row) return
    void fonts
    const list = JSON.parse(key) as string[]
    const fit = (): void => {
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0
      let used = 0
      for (const c of Array.from(row.children)) if (c !== el && !c.classList.contains('vn-grow')) used += c.getBoundingClientRect().width
      const room = row.clientWidth - used - gap * (row.children.length - 1)
      const i = fitLadder(list, room - 0.5, (t) => kitMeasure(t, parseFloat(getComputedStyle(el).fontSize), 400))
      setAt((a) => (a && a.key === key && a.i === i ? a : { key, i }))
    }
    fit()
    // fitted in the frame of the resize, before its paint (RuleHeading above)
    const ro = new ResizeObserver(() => flushSync(fit))
    ro.observe(row)
    return () => ro.disconnect()
  }, [key, fonts])
  const shown = at?.key === key ? (rungs[at.i] ?? null) : (rungs[0] ?? null)
  return (
    <span ref={ref} className="h-note" title={title} hidden={shown === null}>
      {shown}
    </span>
  )
}

/**
 * One chart card (DESIGN §5 Chart card): U2's ChartView with its r1 / r2 heading (key, IAST, Devanagari, method; the
 * caption `Lagna Cn 19°24′ · lord Mo in 1 · Moon in 1`), drawn at the slot's measured edge. The card follows the
 * design's slot (no "Show as table" toggle; the chart's visually hidden list stays for assistive technology).
 */
function Slot(props: { chart: ChartResult; slot: LegendSlot; title: string; heading?: ReactNode; size?: number }): React.JSX.Element {
  const { chart, title, heading, size } = props
  const { varga, chartId, from } = props.slot
  // A heading for the outline (H1 chart name, then one H2 per chart and the Grahas table): the card's visible r1 is
  // U2's heading row, not a heading element.
  const hid = useId()
  return (
    <section className="panel slot" aria-labelledby={hid}>
      <h2 className="visually-hidden" id={hid}>
        {title}
      </h2>
      <ChartView chart={chart} varga={varga} chartId={chartId} title={title} reference={from} heading={heading ?? true} table={false} {...(size !== undefined ? { size } : {})} />
    </section>
  )
}

/**
 * The slot's quick-switcher (DESIGN chips mode): a radio group of D9 D10 D7 D60 (plus the varga showing, when it is
 * another) and `Bhāveśa` (the Bhāveśa Web, T1-08), then ⌄, a menu of every varga the engine charted. Arrow keys move
 * within the radio group (APG radio).
 *
 * The row never runs past its card (IN-bhavesha §1): where the heading row overflows, the last varga chips that are not
 * checked fold into ⌄, which lists every varga already (at 1280 the D9 card's `D60` goes, so `Navāṃśa` stays whole in
 * the 273 px box). The checked chip and `Bhāveśa`, which the menu does not list, never fold, and the name is never
 * shrunk. On the web (`shed`) the name's parts go first, one at a time (its gloss, then its name, which repeats the
 * checked `Bhāveśa` chip), so its row keeps the D9 card's chips beside Copy as text. The fold is the slot's (`fold`,
 * Overview's), so the card shown after a swap starts from the chips the other folded, and it is a function of the
 * row's width, never of the path to it: the web first folds what the D9 card would fold at its width (`twin`: the D9
 * card's name, measured unseen, beside the web's own chips, against the D9 card's row, the chart's edge + 2), then sheds,
 * then folds more only where its row still overflows; whichever card is shown first. Measured before paint; a row of
 * another width (wider or narrower), or a face loaded, refits from no chip folded and no part shed.
 */
/**
 * The picker part that takes the keyboard once a pick lands (the checked chip, or ⌄ after a menu pick), or none: set by
 * the picker that took the key, read by whichever picker shows the picked value (the same one, or the new card's).
 */
type PickFocus = 'chip' | 'menu' | null

/** The slot's folded chips: how many, for the row of chips (their keys joined) they were measured on. */
type ChipFold = { key: string; n: number }

function VargaChips({
  value,
  computed,
  onPick,
  focusAfterRef,
  fold,
  shed,
  twin,
}: {
  value: SlotPick
  computed: readonly VargaKey[]
  onPick: (v: SlotPick) => void
  focusAfterRef: RefObject<PickFocus>
  fold: ChipFold & { set: Dispatch<SetStateAction<ChipFold>> }
  shed?: { n: number; max: number; set: (n: number) => void }
  /** On the web: the varga the slot's card returns to (D9) and its name, whose card's fold the web's row takes first. */
  twin?: { v: VargaKey; iast: string; deva: string }
}): React.JSX.Element {
  const all = useMemo((): SlotPick[] => {
    const base: SlotPick[] = CHIPS.filter((v) => computed.includes(v))
    return (base.includes(value) ? base : [...base, value]).filter((v) => v !== 'bhavesha')
  }, [computed, value])
  const foldable = all.length - (all.includes(value) ? 1 : 0)
  // how many chips are folded, for the row it was measured on (another row of chips starts from none folded)
  const key = all.join()
  const setFold = fold.set
  const n = fold.key === key ? Math.min(fold.n, foldable) : 0
  const chips = useMemo((): SlotPick[] => {
    const shed = all.filter((v) => v !== value).slice(foldable - n)
    return [...all.filter((v) => !shed.includes(v)), 'bhavesha']
  }, [all, value, foldable, n])
  const row = useRef<HTMLDivElement>(null)
  const twinRef = useRef<HTMLSpanElement>(null)
  // the most chips the twin's card folds (its checked chip never folds)
  const twinFoldable = twin ? all.filter((v) => v !== twin.v).length : 0
  // measured before paint: on the web, while the D9 card's row would overflow at this width (its chips, which are the
  // web's, its name group's two gaps and its name, against its r1: the chart's edge + 2, as the web's body), one more
  // chip folds; then while the heading row overflows, or the name group in it does (the web's `.vname`, whose overflow
  // stays inside r1 and ran its gloss into Copy as text's target), the web sheds a name part, else one more chip folds;
  // `seen` re-measures on a resize of the row or of the chips; a row of another width, or a face loaded, refits from
  // none folded and none shed
  const [seen, setSeen] = useState(0)
  const shedN = shed?.n ?? 0
  const shedMax = shed?.max ?? 0
  const setShed = shed?.set
  useLayoutEffect(() => {
    const r1 = row.current?.closest<HTMLElement>('.r1')
    const name = row.current?.closest<HTMLElement>('.vname')
    const over = (el: HTMLElement | null | undefined): boolean => !!el && el.scrollWidth > el.clientWidth
    const overflows = over(r1) || over(name)
    const twinOver = (): boolean => {
      const t = twinRef.current
      if (!t || !r1 || !name || !row.current) return false
      const w = r1.getBoundingClientRect().width
      const gap = parseFloat(getComputedStyle(name).columnGap) || 0
      return row.current.getBoundingClientRect().width + 2 * gap + t.getBoundingClientRect().width > Math.min(w, chartEdge(w) + 2) + 0.5
    }
    if (n < twinFoldable && twinOver()) setFold({ key, n: n + 1 })
    else if (overflows && setShed && shedN < shedMax) setShed(shedN + 1)
    else if (overflows && n < foldable) setFold({ key, n: n + 1 })
  }, [key, n, foldable, twinFoldable, seen, shedN, shedMax, setShed, setFold])
  useLayoutEffect(() => {
    const r1 = row.current?.closest<HTMLElement>('.r1')
    if (!r1 || !row.current) return
    // a web mounted again measures its name afresh, as its chips are (a shed left from another width is not kept)
    setShed?.(0)
    let last = r1.getBoundingClientRect().width
    const refit = (): void => {
      setFold((f) => ({ key: f.key, n: 0 }))
      setShed?.(0)
    }
    const ro = new ResizeObserver(() => {
      const now = r1.getBoundingClientRect().width
      if (now !== last) refit()
      last = now
      setSeen((x) => x + 1)
    })
    ro.observe(r1)
    ro.observe(row.current)
    document.fonts.addEventListener('loadingdone', refit)
    return () => {
      ro.disconnect()
      document.fonts.removeEventListener('loadingdone', refit)
    }
  }, [setShed, setFold])
  const refs = useRef(new Map<SlotPick, HTMLButtonElement>())
  // a pick by arrow key: the checked chip takes the focus, in this row or, where the pick swapped the card, the new one's
  useLayoutEffect(() => {
    if (focusAfterRef.current !== 'chip') return
    focusAfterRef.current = null
    refs.current.get(value)?.focus()
  }, [value, focusAfterRef])
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const i = chips.indexOf(value)
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    focusAfterRef.current = 'chip'
    onPick(chips[(i + d + chips.length) % chips.length]!)
  }
  return (
    <>
      <div ref={row} className="vchips">
        <div role="radiogroup" aria-label="Varga in this slot" className="vchip-group" onKeyDown={onKey}>
          {chips.map((v) => (
            <button
              key={v}
              ref={(el) => {
                if (el) refs.current.set(v, el)
                else refs.current.delete(v)
              }}
              type="button"
              role="radio"
              aria-checked={v === value}
              tabIndex={v === value ? 0 : -1}
              className={v === 'bhavesha' ? 'vchip vchip-bw' : 'vchip'}
              title={v === 'bhavesha' ? `${BW_TITLE}: where each bhāva's lord sits` : vargaTitleIast(v)}
              onClick={() => onPick(v)}
            >
              {v === 'bhavesha' ? <span lang="sa-Latn">{BW_IAST}</span> : v}
            </button>
          ))}
        </div>
        <VargaMenu value={value} computed={computed} onPick={onPick} focusAfterRef={focusAfterRef} />
      </div>
      {/* the twin's name as its card's r1 sets it (a sibling after the chips, so the compact tier drops its gloss as
          there), measured and never drawn or read: base.css's `.visually-hidden` box (which the page audits know is not
          drawn), its words on one line, `aria-hidden` (overview.css `.vn-twin`) */}
      {twin && (
        <span className="vn vn-twin visually-hidden" aria-hidden="true">
          <span ref={twinRef}>
            <VargaGloss iast={twin.iast} deva={twin.deva} />
          </span>
        </span>
      )}
    </>
  )
}

/**
 * ⌄: every varga the engine charted, as a menu of radio items (APG menu button): Enter, Space or ↓ open it on the
 * checked item, ↑ on the last; ↑ ↓ Home End move; Esc closes it back to the button; Tab closes it and moves on.
 */
function VargaMenu({
  value,
  computed,
  onPick,
  focusAfterRef,
}: {
  value: SlotPick
  computed: readonly VargaKey[]
  onPick: (v: SlotPick) => void
  focusAfterRef: RefObject<PickFocus>
}): React.JSX.Element {
  // null: closed; otherwise the item that takes focus when it opens.
  const [open, setOpen] = useState<null | 'checked' | 'last'>(null)
  const btn = useRef<HTMLButtonElement>(null)
  // a pick from the menu: ⌄ takes the focus back, this one or, where the pick swapped the card, the new card's
  useLayoutEffect(() => {
    if (focusAfterRef.current !== 'menu') return
    focusAfterRef.current = null
    btn.current?.focus()
  }, [value, focusAfterRef])
  const menu = useRef<HTMLDivElement>(null)
  const items = (): HTMLButtonElement[] => [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [])]
  // Two groups in their display order (VARGA_ORDER): the sixteen of BPHS ch. 6, then the extras under a rule and their
  // caption, so `D60` followed by `D5` reads as a new group, not a sorting slip.
  const groups = useMemo(() => {
    const six = computed.filter((v) => SHODASHAVARGA_KEYS.includes(v))
    const rest = computed.filter((v) => !SHODASHAVARGA_KEYS.includes(v))
    return [
      { id: 'shodasha', label: 'Ṣoḍaśavarga', caption: false, list: six },
      { id: 'other', label: 'Other vargas', caption: true, list: rest },
    ].filter((g) => g.list.length > 0)
  }, [computed])
  // The list takes the room down to the canvas padding (the workspace clips at its edge): every item shows without a
  // scrollbar at the designed windows (1440 or 1280 × 900); a shorter window scrolls the list itself. It also ends at
  // the canvas's right edge: hung from the ⌄ of the third slot it ran past it at 1280, under the workspace's clip
  // (`Dvādaśa-dvādaśāṃśa` cut), so there it moves left by what it would overrun.
  useLayoutEffect(() => {
    const m = menu.current
    const ws = m?.closest<HTMLElement>('.workspace')
    if (!open || !m || !ws) return
    const wb = ws.getBoundingClientRect()
    const cs = getComputedStyle(ws)
    const floor = wb.top + ws.clientTop + ws.clientHeight - (parseFloat(cs.paddingBottom) || 0)
    m.style.maxHeight = `${Math.max(120, Math.floor(floor - m.getBoundingClientRect().top))}px`
    m.style.left = ''
    const edge = wb.left + ws.clientLeft + ws.clientWidth - (parseFloat(cs.paddingRight) || 0)
    const over = m.getBoundingClientRect().right - edge
    if (over > 0) m.style.left = `${-Math.ceil(over)}px`
  }, [open])
  useEffect(() => {
    if (!open) return
    const list = items()
    const first = open === 'last' ? list[list.length - 1] : (list.find((b) => b.getAttribute('aria-checked') === 'true') ?? list[0])
    first?.focus()
    const away = (e: PointerEvent): void => {
      if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(null)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])
  const close = (): void => {
    setOpen(null)
    btn.current?.focus()
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const list = items()
    const i = list.indexOf(document.activeElement as HTMLButtonElement)
    let j = -1
    if (e.key === 'ArrowDown') j = (i + 1) % list.length
    else if (e.key === 'ArrowUp') j = (i - 1 + list.length) % list.length
    else if (e.key === 'Home') j = 0
    else if (e.key === 'End') j = list.length - 1
    else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
      return
    } else if (e.key === 'Tab') {
      // APG: Tab closes the menu and focus moves on as Tab would move it (no preventDefault).
      setOpen(null)
      return
    }
    if (j < 0) return
    e.preventDefault()
    list[j]?.focus()
  }
  return (
    <span className="vmenu">
      <button
        ref={btn}
        type="button"
        className="vchip more"
        aria-label="All vargas"
        title="All vargas"
        aria-haspopup="menu"
        aria-expanded={open !== null}
        onClick={() => setOpen((o) => (o ? null : 'checked'))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setOpen(e.key === 'ArrowUp' ? 'last' : 'checked')
          }
        }}
      >
        <Icon name="chevd" size={12} />
      </button>
      {open && (
        <div ref={menu} role="menu" aria-label="All vargas" className="vmenu-list" onKeyDown={onKey}>
          {groups.map((g) => (
            <div key={g.id} role="group" className="vmenu-group" aria-label={g.label}>
              {/* the group's name, shown over the extras (the group carries it for a screen reader) */}
              {g.caption && (
                <div className="vmenu-cap" aria-hidden="true">
                  {g.label}
                </div>
              )}
              {g.list.map((v) => (
                <button
                  key={v}
                  type="button"
                  role="menuitemradio"
                  aria-checked={v === value}
                  tabIndex={-1}
                  className="vmenu-item"
                  onClick={() => {
                    if (v === value) {
                      close()
                      return
                    }
                    focusAfterRef.current = 'menu'
                    setOpen(null)
                    onPick(v)
                  }}
                >
                  <span className="k">{v}</span>
                  <span lang="sa-Latn">{VARGA_IAST[v].iast}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </span>
  )
}

/**
 * DESIGN §5 Legend under the slots: U2's chart legend (`ChartLegend`, the one legend grammar of the app, the Transit
 * view's too; issue U2-w2r-7) for the Overview's three slot charts, keyed by what their figures draw (`data-deg` and
 * the size class of their measured edge). The Overview keeps no legend of its own.
 */
export function OverviewLegend({ chart, marks, slots }: { chart: ChartResult; marks: SlotMarks; slots: readonly LegendSlot[] }): React.JSX.Element {
  return <ChartLegend chart={chart} slots={slots} z={marks.z} deg={marks.deg} />
}

