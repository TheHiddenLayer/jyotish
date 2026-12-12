/**
 * Overview (DESIGN §5 Chart card, Legend, Planet table; plan-redesign §3.1; docs/spec/redesign/U3.md): the chart
 * slots, one legend line and the Grahas table, on the canvas beside the inspector.
 *
 * Slots: D1 Rāśi, the Candra lagna (U2's Moon reference: the Moon's sign is house 1, D1 positions), then the varga of
 * `display.ui.overviewSlot2` (default D9) with its quick-switcher (DESIGN chips mode: D9 D10 D7 D60 and ⌄ for every
 * varga the engine charted; also `v` + digits and the palette). Each card's heading names the chart in IAST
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
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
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
import { useApp, useVargaSequence, useViewCommands } from '../state'
import { toNumerals, type Numerals } from '@shared/format'
import { tabIdOf, useTabBus } from '../instruments/kit/bus'
import { nearestFlipVarga, offsetSec } from '../instruments/sandhi/model'
import { openSandhiState, SANDHI_OPEN } from '../instruments/sandhi/open'
import { SandhiLadder } from '../instruments/sandhi/SandhiLadder'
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
  return { deg: figs.some((f) => f.dataset.deg === '1'), z: Number.isFinite(s) && s > 0 ? legendClassAt(s, dpr) : SLOT_MARKS_M.z }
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

/** `D9 Navāṃśa` (a chart's accessible title and a command's name). */
function vargaTitleIast(v: VargaKey): string {
  return `${v} ${VARGA_IAST[v].iast}`
}

/** The least edge the Sandhi state's slots yield to (T1-06 Placement: size class S's floor). */
const SANDHI_SLOT_FLOOR = 216
/** The slot's designed edge (DESIGN §4.1), the most a yielding slot is drawn at. */
const SLOT_REF = 324

/**
 * The edge the Sandhi state's slots are drawn at (IN-sandhi §2): the edge that leaves the card `need` px, from the
 * slots' edge now and the card row's height now (the two add to a constant while the canvas keeps its height), within
 * 216 … 324; the slot's width caps it further (ChartView). Undefined while the card states no need (collapsed).
 */
export function sandhiSlotEdge(edgeNow: number, rowNow: number, need: number | null): number | undefined {
  if (need === null) return undefined
  return Math.max(SANDHI_SLOT_FLOOR, Math.min(SLOT_REF, Math.floor(edgeNow + rowNow - need)))
}

/** The Sandhi state's slots: D1, D9 and slot 3 (the nearest-flip varga, or the Candra lagna beyond the polar limit). */
export function sandhiSlots(slot3: VargaKey | null): readonly LegendSlot[] {
  return [
    { varga: 'D1', from: 'lagna', chartId: 'ov-D1' },
    { varga: 'D9', from: 'lagna', chartId: 'ov-D9' },
    slot3 ? { varga: slot3, from: 'lagna', chartId: `ov-${slot3}` } : { varga: 'D1', from: 'moon', chartId: 'ov-moon' },
  ]
}

export function Overview({ chart, idPrefix }: { chart: ChartResult; idPrefix?: string }): React.JSX.Element {
  const { api, display, setDisplay, notify } = useApp()
  const tabId = idPrefix ? tabIdOf(idPrefix) : null
  const bus = useTabBus(tabId)
  const sandhi = tabId !== null && bus.open[SANDHI_OPEN] === true && (!!chart.sensitivity || !!chart.unknownTime)
  // The ladder's trial chart (BT6): the recorded input at the probe's offset, superseded as the probe moves; each slot
  // names the offset of the chart it draws (its `meta.trialOffsetMs`), so a slot still on the last trial is never
  // mislabelled while the next one computes.
  const trialMs = sandhi && chart.sensitivity ? bus.trialOffsetMs : 0
  const chartKey = useMemo(() => JSON.stringify([chart.input, chart.settings]), [chart])
  const trial = useSwr(trialMs !== 0 ? `${chartKey}|${trialMs}` : null, () =>
    api.computeChart({ input: chart.input, settings: chart.settings, opts: { sensitivity: false, trialOffsetMs: trialMs }, coalesceKey: `sandhi-trial-${tabId ?? ''}`.slice(0, 64) }).then(unwrap),
  )
  const trialChart = trialMs !== 0 && trial.value && trial.valueKey?.startsWith(`${chartKey}|`) ? trial.value : null
  const slot3 = useMemo(() => (chart.sensitivity ? nearestFlipVarga(chart.sensitivity) : null), [chart])
  const computed = useMemo(() => VARGA_ORDER.filter((v) => v !== 'D1' && chart.vargas.charts[v]), [chart])
  const stored = display.ui.overviewSlot2
  // The Candra lagna has a slot of its own, so a stored 'moon' (or D1) leaves the switchable slot on its default; so does
  // 'bhavesha' until S17 draws the Bhāveśa web there (docs/spec/redesign/IC.md §15.1).
  const slotVarga: VargaKey = stored !== 'moon' && stored !== 'D1' && stored !== 'bhavesha' && chart.vargas.charts[stored] ? stored : 'D9'
  const pick = useCallback((v: VargaKey) => setDisplay({ ui: { overviewSlot2: v } }), [setDisplay])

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
    () =>
      computed.map((v) => ({
        id: `overview.slot.${v}`,
        group: 'Commands',
        title: `Overview chart: ${vargaTitleIast(v)}`,
        detail: v === slotVarga ? 'showing' : undefined,
        keywords: ['varga', 'slot', VARGA_IAST[v].iast, v.toLowerCase()],
        icon: 'grid',
        run: () => pick(v),
      })),
    [computed, slotVarga, pick],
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
  // Layout effects: both read the committed DOM before the first paint (no flash of the degrees key, no jump of the
  // table panel).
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
    mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-deg', 'data-s', 'data-dpr'] })
    return () => mo.disconnect()
  }, [])
  const deg = drawn.deg

  // The Sandhi state's slot edge (IN-sandhi §2): the card states its need (its whole stack), and the slots are drawn
  // at the edge that leaves it that much, re-measured as the canvas resizes. The edge and the card's row add to a
  // constant, so the measure settles in one step.
  const [need, setNeed] = useState<number | null>(null)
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
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    const row = el.querySelector<HTMLElement>(':scope > .ov-sl-row')
    if (row) ro.observe(row)
    return () => ro.disconnect()
  }, [timeKnownSandhi, need])

  // DESIGN §3: the canvas is at least the workspace's content height and the table panel takes whatever the slots leave,
  // so its bottom edge meets the canvas padding level with the inspector's (none at 1440 × 900, 54 px at 1280 × 900).
  // `--fill` is that height, measured here because the canvas sits in a tab host of no definite height. The tab's
  // content is attached to the workspace after it renders (TabPane), so the workspace is looked up on every measure:
  // the canvas's own resize (attached, shown) finds it, and from then on its resizes re-measure too. A hidden or detached
  // canvas drops its measure (as the Yogas row does, S2 §3.3), so it is measured afresh when it shows, never laid out at
  // a height the workspace has since lost.
  useLayoutEffect(() => {
    const el = canvasRef.current
    if (!el) return
    let ws: HTMLElement | null = null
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
      hold(bar > 0.5 ? Math.ceil(bar) * rows : 0)
    }
    ro.observe(el)
    fit()
    return () => {
      ro.disconnect()
      el.style.removeProperty('--fill')
      hold(0)
    }
  }, [])

  // Chips mode (DESIGN §5 Chart card): the switchable slot's r1 is the chip row with the varga's name on the right; the
  // method moves to the name's title.
  const nm = VARGA_IAST[slotVarga]
  const nameTitle = `${nm.iast} ${nm.deva} · ${chartNote(chart, slotVarga, 'lagna').full}`
  const switcher = useMemo(
    () => (
      <>
        <VargaChips value={slotVarga} computed={computed} onPick={pick} />
        <span className="vn-grow" />
        <span className="vn" title={nameTitle}>
          <span lang="sa-Latn">{nm.iast}</span>
          <span className="deva" lang="sa-Deva">
            {nm.deva}
          </span>
        </span>
      </>
    ),
    [slotVarga, computed, pick, nameTitle, nm],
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
  // The slot charts, one list for the cards and for what the legend reads off them.
  const timeSandhi = timeKnownSandhi
  const daySandhi = sandhi && !timeSandhi
  const slots = useMemo(() => (timeSandhi ? sandhiSlots(slot3?.varga ?? null) : daySandhi ? [CANDRA_SLOT] : overviewSlots(slotVarga)), [timeSandhi, daySandhi, slot3, slotVarga])
  const slotChart = trialChart ?? chart
  const slotIds = useMemo(() => Object.fromEntries(slots.filter((x) => x.from === 'lagna').map((x) => [x.varga, x.chartId])) as Partial<Record<VargaKey, string>>, [slots])
  const table = (
    <section className="panel lower" aria-labelledby={tableHead}>
      <h2 className="visually-hidden" id={tableHead}>
        Grahas
      </h2>
      <PlanetTable chart={chart} sort={sort} onSort={setSort} grahaHeadRef={grahaHead} />
    </section>
  )

  return (
    <div className={`view-overview ov-canvas${sandhi ? ' ov-sandhi' : ''}`} ref={canvasRef} data-deg={deg ? '1' : '0'}>
      {timeSandhi ? (
        <div className="slots">
          {slots.map((sl) => (
            <Slot
              key={sl.chartId}
              chart={slotChart}
              slot={sl}
              size={edge}
              title={trialTitle(sl.from === 'moon' ? CANDRA_NAME.iast : vargaTitleIast(sl.varga), slotChart, display.format.numerals)}
              heading={<TrialHeading varga={sl.varga} moon={sl.from === 'moon'} chart={slotChart} note={sl.varga === 'D1' && sl.from === 'lagna' ? rasiNote : null} />}
            />
          ))}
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
          <Slot chart={chart} slot={slots[2]!} title={vargaTitleIast(slotVarga)} heading={switcher} />
        </div>
      )}
      <div className="ov-mid">
        <OverviewLegend chart={chart} marks={drawn} slots={slots} />
        {isSorted(sort) && (
          <button type="button" className="reset-sort" title={`${sortStatement(sort)}; Reset sort returns to graha order`} onClick={resetSort}>
            Reset sort
          </button>
        )}
      </div>
      {timeSandhi && tabId !== null ? (
        <div className="ov-sl-row">
          {table}
          <SandhiLadder chart={chart} tabId={tabId} slot3={slot3} slotIds={slotIds} onNeed={setNeed} />
        </div>
      ) : (
        table
      )}
    </div>
  )
}

/**
 * A slot heading's name (DESIGN §5 Chart card): the varga's key (none for the Candra lagna), its IAST name and its
 * Devanagari; the D1 card's r1 and the Sandhi state's slots write it.
 */
function SlotName({ code, iast, deva }: { code: string | null; iast: string; deva: string }): React.JSX.Element {
  return (
    <span className="vn-name">
      {code && <b>{code}</b>}
      {/* a no-break space, as ChartView's name: `.vn-name` is a flex box, where a plain space is not rendered */}
      {code && '\u00a0'}
      <span lang="sa-Latn">{iast}</span>
      <span className="deva" lang="sa-Deva">
        {deva}
      </span>
    </span>
  )
}

/** The Candra lagna's slot, the unknown-time Sandhi state's one chart (IN-sandhi §7). */
const CANDRA_SLOT: LegendSlot = { varga: 'D1', from: 'moon', chartId: 'ov-moon' }
const NO_SLOT_IDS: Readonly<Partial<Record<VargaKey, string>>> = {}

/** `Trial +4:12`: a trial chart's offset as the card writes it, truncated toward t₀ to the second (IN-sandhi §5). */
function trialWords(chart: ChartResult, numerals: Numerals): string | null {
  const off = chart.meta.trialOffsetMs ?? 0
  return off === 0 ? null : `Trial ${toNumerals(offsetSec(off), numerals)}`
}

/** A Sandhi slot's chart name, with the trial it draws: `D9 Navāṃśa, trial +4:12` (IN-sandhi §5). */
function trialTitle(name: string, chart: ChartResult, numerals: Numerals): string {
  const t = trialWords(chart, numerals)
  return t ? `${name}, ${t.toLowerCase()}` : name
}

/**
 * A Sandhi-state slot's r1 (DESIGN §5 Chart card): key, name and Devanagari, and on the right `Trial +4:12` in
 * `--caution` while the chart it draws is a trial chart (its own `meta.trialOffsetMs`), else the D1 card's method.
 */
function TrialHeading({ varga, moon, chart, note }: { varga: VargaKey; moon: boolean; chart: ChartResult; note: string | null }): React.JSX.Element {
  const nm = moon ? { iast: CANDRA_NAME.iast, deva: CANDRA_NAME.deva } : VARGA_IAST[varga]
  const { display } = useApp()
  const trial = trialWords(chart, display.format.numerals)
  return (
    <>
      <SlotName code={moon ? null : varga} iast={nm.iast} deva={nm.deva} />
      <span className="vn-grow" />
      {trial ? (
        <span className="h-note ov-trial" title={`${trial} · not the recorded time`}>
          {trial}
        </span>
      ) : (
        note && (
          <span className="h-note" title={note}>
            {note}
          </span>
        )
      )}
    </>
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
 * The slot's varga quick-switcher (DESIGN chips mode): a radio group of D9 D10 D7 D60 (plus the varga showing, when it
 * is another) and ⌄, a menu of every varga the engine charted. Arrow keys move within the radio group (APG radio).
 */
function VargaChips({ value, computed, onPick }: { value: VargaKey; computed: readonly VargaKey[]; onPick: (v: VargaKey) => void }): React.JSX.Element {
  const chips = useMemo(() => {
    const base = CHIPS.filter((v) => computed.includes(v))
    return base.includes(value) ? base : [...base, value]
  }, [computed, value])
  const refs = useRef(new Map<VargaKey, HTMLButtonElement>())
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const i = chips.indexOf(value)
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const next = chips[(i + d + chips.length) % chips.length]!
    onPick(next)
    requestAnimationFrame(() => refs.current.get(next)?.focus())
  }
  return (
    <div className="vchips">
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
            className="vchip"
            title={vargaTitleIast(v)}
            onClick={() => onPick(v)}
          >
            {v}
          </button>
        ))}
      </div>
      <VargaMenu value={value} computed={computed} onPick={onPick} />
    </div>
  )
}

/**
 * ⌄: every varga the engine charted, as a menu of radio items (APG menu button): Enter, Space or ↓ open it on the
 * checked item, ↑ on the last; ↑ ↓ Home End move; Esc closes it back to the button; Tab closes it and moves on.
 */
function VargaMenu({ value, computed, onPick }: { value: VargaKey; computed: readonly VargaKey[]; onPick: (v: VargaKey) => void }): React.JSX.Element {
  // null: closed; otherwise the item that takes focus when it opens.
  const [open, setOpen] = useState<null | 'checked' | 'last'>(null)
  const btn = useRef<HTMLButtonElement>(null)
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
                    onPick(v)
                    close()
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

