/**
 * The Bhāva River's engine requests (R-R; docs/spec/redesign/IN-river.md §4, §11): DA1 `bhavaLinks` for the reference,
 * the PD row from one DA3 `expandDashaWindow` call for the ADs in view, the all-three row's PDs (the shipped
 * `expandDasha`, one call per AD whose MD and AD lords are both solid, shared with the treegrid's cache), GO1
 * `transitSignSpans` for Guru and Śani, GO2 `gocaraAspectSpans` for each, GO3 `doubleTransitSpans`, and last DA2
 * `dashaBoundaryEnvelope` for the caution bands, all through the kit's cache (coalesced, tab-scoped, keyed on the
 * chart's own settings). Each series paints only when every request it reads has landed. The transits are asked for the
 * window in view (from birth, snapped out by `transitWindow`), never the 120-year call on the default view. The
 * prefetcher asks DA1 and the default window's transits while the tab's Daśā lanes are on Bhāva.
 */
import { useMemo, useSyncExternalStore } from 'react'
import type { JyotishApi } from '@shared/api'
import type { BhavaLinks, BhavaLinkX, ChartInput, ChartResult, DashaBoundaryEnvelope, DashaPeriod, DashaSystem, DisplaySettings, DoubleTransitSpans, GocaraAspectSpans, TransitSignSpans } from '@shared/types'
import { unwrap } from '../../api'
import { candidateSpan } from '../../components/Dasha'
import { periodId } from '../../model/dasha'
import { candidateInput, seedLordName, type DashaCandidateRow } from '../../model/dashaCandidates'
import { labelModeOf, pointName, type LabelMode } from '../../model/names'
import { instrumentView, subscribe, tabBus, type TimeWindow } from '../kit/bus'
import { ENGINE_CACHE, registerPrefetch, useEngineRequests, type EngineRequest, type Route } from '../kit/cache'
import { settingsHash } from '../kit/series'
import { uWithin } from '../sandhi/model'
import { ashtottariOpen, charaVaries, defaultWindow, isSegment, LABEL, lagnaOff, laneLabel, lifeSpan, openWhy, optOffer, optOpenKey, OPT_SYSTEMS, RIVER_ID, riverAsk, riverOpen, riverRef, riverX, transitWindow, treeLevels, type AshtottariSpread, type OpenFacts, type OptLinkFacts, type OptSystem, type RiverAsk, type RiverRef } from './model'

const YEAR = 365.2425

/** The chart's request body (its input and its own settings) and the cache key's prefix for it. */
function keyBase(tabId: string, chart: RiverAsk): string {
  return `${RIVER_ID}|${tabId}|${settingsHash({ input: chart.input, settings: chart.settings })}`
}

const opts = (route: Route): { prefetch?: true } => (route === 'prefetch' ? { prefetch: true } : {})

export function linksRequest(api: JyotishApi, tabId: string, chart: RiverAsk, ref: RiverRef): EngineRequest<BhavaLinks> {
  return {
    key: `${keyBase(tabId, chart)}|DA1|${ref}`,
    tabId,
    label: LABEL.links,
    years: 0,
    run: async (route) => unwrap(await api.bhavaLinks({ input: chart.input, settings: chart.settings, reference: ref, ...opts(route) })),
  }
}

/**
 * Whether the cache holds every one of a series' requests, answered or on its way (IN-river §4): asking them sends the
 * engine nothing, so the series reads them at once, never held back for the order the later series are asked in. Read
 * at render: an entry that lands later is read when the series is asked in its turn.
 */
export function cached(reqs: readonly EngineRequest[]): boolean {
  return reqs.length > 0 && reqs.every((r) => {
    const e = ENGINE_CACHE.entry(r.key)
    return e !== undefined && e.status !== 'failed'
  })
}

/**
 * DA1 for the birth at another instant of the span it can fall in (`input`, the chart's at `at`; IN-river §4): the card's
 * dṛṣṭi row reads it at the span's two ends.
 */
export function linksAtRequest(api: JyotishApi, tabId: string, chart: ChartResult, input: ChartInput, at: number, ref: RiverRef): EngineRequest<BhavaLinks> {
  return {
    key: `${keyBase(tabId, chart)}|DA1@${at}|${ref}`,
    tabId,
    label: LABEL.card,
    years: 0,
    run: async (route) => unwrap(await api.bhavaLinks({ input, settings: chart.settings, reference: ref, ...opts(route) })),
  }
}

export function signSpansRequest(api: JyotishApi, tabId: string, chart: RiverAsk, w: TimeWindow): EngineRequest<TransitSignSpans> {
  return {
    key: `${keyBase(tabId, chart)}|GO1|${w.start}|${w.end}`,
    tabId,
    label: 'Gocara signs',
    years: (w.end - w.start) / YEAR,
    run: async (route) => unwrap(await api.transitSignSpans({ input: chart.input, settings: chart.settings, bodies: ['Ju', 'Sa'], startJdUt: w.start, endJdUt: w.end, ...opts(route) })),
  }
}

/** GO2 for one graha; `mode`, the label mode its series is named in (`laneLabel`). */
export function aspectSpansRequest(api: JyotishApi, tabId: string, chart: RiverAsk, body: 'Ju' | 'Sa', targetSign: number, w: TimeWindow, mode: LabelMode): EngineRequest<GocaraAspectSpans> {
  return {
    key: `${keyBase(tabId, chart)}|GO2|${body}|${targetSign}|${w.start}|${w.end}`,
    tabId,
    label: laneLabel(pointName(body, mode)),
    years: (w.end - w.start) / YEAR,
    run: async (route) => unwrap(await api.gocaraAspectSpans({ input: chart.input, settings: chart.settings, body, targetSign, startJdUt: w.start, endJdUt: w.end, ...opts(route) })),
  }
}

export function doubleTransitRequest(api: JyotishApi, tabId: string, chart: RiverAsk, x: number, ref: RiverRef, w: TimeWindow): EngineRequest<DoubleTransitSpans> {
  return {
    key: `${keyBase(tabId, chart)}|GO3|${x}|${ref}|${w.start}|${w.end}`,
    tabId,
    label: LABEL.both,
    years: (w.end - w.start) / YEAR,
    run: async (route) => unwrap(await api.doubleTransitSpans({ input: chart.input, settings: chart.settings, x, reference: ref, variant: 'x', startJdUt: w.start, endJdUt: w.end, ...opts(route) })),
  }
}

/**
 * The PD row (IN-river §11.1): DA3 `expandDashaWindow` for Viṃśottarī at depth 3 over `w` (one call of the window's
 * chunks; `pdFetchWindow`), its MDs with their ADs and PDs that meet it.
 */
export function windowRequest(api: JyotishApi, tabId: string, chart: RiverAsk, w: TimeWindow): EngineRequest<DashaPeriod[]> {
  return {
    key: `${keyBase(tabId, chart)}|DA3|${w.start}|${w.end}`,
    tabId,
    label: LABEL.pd,
    years: (w.end - w.start) / YEAR,
    run: async (route) => unwrap(await api.expandDashaWindow({ input: chart.input, settings: chart.settings, system: 'vimshottari', startJdUt: w.start, endJdUt: w.end, depth: 3, ...opts(route) })),
  }
}

/**
 * The caution bands (IN-river §11.2): DA2 `dashaBoundaryEnvelope` for one system at `depth` over `w` (a chunk of at most
 * 120 years, `bandWindow`, `chunks`) with the chart's U in whole seconds. `label`, the series it is joined to: the
 * bands', or the all-three row's for the pointer's boundary (`pointerWindow`, ruling C44).
 */
export function envelopeRequest(api: JyotishApi, tabId: string, chart: RiverAsk, system: DashaSystem, depth: 1 | 2 | 3, uSec: number, w: TimeWindow, label: string = LABEL.bands): EngineRequest<DashaBoundaryEnvelope> {
  return {
    key: `${keyBase(tabId, chart)}|DA2|${system}|${depth}|${uSec}|${w.start}|${w.end}`,
    tabId,
    label,
    years: (w.end - w.start) / YEAR,
    run: async (route) => unwrap(await api.dashaBoundaryEnvelope({ input: chart.input, settings: chart.settings, system, uncertaintySec: uSec, depth, startJdUt: w.start, endJdUt: w.end, ...opts(route) })),
  }
}

/**
 * The engine's Aṣṭottarī applicability at another instant of ±U (IN-river §11.3): the trial chart at the recorded
 * instant plus `offsetMs` (BT6, `opts.trialOffsetMs`), its `dashas.ashtottari.applicable`.
 */
export function applicableAtRequest(api: JyotishApi, tabId: string, chart: ChartResult, offsetMs: number): EngineRequest<boolean | null> {
  return {
    key: `${keyBase(tabId, chart)}|ASH@${offsetMs}`,
    tabId,
    label: LABEL.appl,
    years: 0,
    run: async (route) => unwrap(await api.computeChart({ input: chart.input, settings: chart.settings, opts: { sensitivity: false, trialOffsetMs: offsetMs }, ...opts(route) })).dashas.ashtottari.applicable ?? null,
  }
}

/**
 * Whether the engine's Aṣṭottarī applicability varies within ±U (IN-river §11.3; W8), for the river's Aṣṭottarī block
 * and the Daśā view's note (`AshtottariSpread`; `none` too without a chart or tab): the trial charts at
 * `ashtottariOpen`'s instants through the kit's cache. The same object while its state holds, so a memo that reads it
 * keeps.
 */
export function useAshtottariSpread(api: JyotishApi, tabId: string | null, chart: ChartResult | null, off: 'unknown' | 'polar' | null): AshtottariSpread {
  const plan = useMemo(() => (chart && tabId !== null ? ashtottariOpen(chart, off) : null), [chart, tabId, off])
  const reqs = useMemo(() => (plan?.kind === 'read' && chart && tabId !== null ? plan.at.map((t) => applicableAtRequest(api, tabId, chart, Math.round((t - chart.time.jdUt) * 86400000))) : []), [plan, chart, tabId, api])
  const j = useEngineRequests<(boolean | null)[]>(reqs)
  const state = !chart || !plan || plan.kind === 'none' ? 'none' : plan.kind === 'polar' ? 'polar' : j.status
  const at = chart?.dashas.ashtottari.applicable ?? null
  const read = j.status === 'done' ? j.values : []
  // the values read other than the birth's, in a fixed order (applies, does not apply, undecided)
  const others = ([true, false, null] as const).filter((v) => v !== at && read.includes(v))
  const key = others.map(String).join()
  return useMemo((): AshtottariSpread => (state === 'done' ? { state, others: key ? key.split(',').map((v) => (v === 'null' ? null : v === 'true')) : [] } : { state }), [state, key])
}

/** The PDs of one AD: the treegrid's own loader (one engine call per AD, cached per tree), as a kit request. */
export function pdRequest(tabId: string, chart: ChartResult, ad: DashaPeriod, id: string, load: (p: DashaPeriod) => Promise<DashaPeriod[] | undefined>): EngineRequest<DashaPeriod[]> {
  return {
    key: `${keyBase(tabId, chart)}|PD|${id}`,
    tabId,
    label: LABEL.pd,
    years: 0,
    run: async () => {
      const kids = await load(ad)
      if (!kids) throw new Error(`the sub-periods of ${String(ad.key)} could not be loaded`)
      return kids
    },
  }
}

// ---------------------------------------------------------------------------------------------- the prefetcher

/**
 * The engine bridge the prefetch function asks through: the kit's context carries the tab, its chart and its bus state
 * but not the bridge, so the river's mount hands it here (a request to IK: `PrefetchContext.api`).
 */
let bridge: JyotishApi | null = null
let bridgeMode: LabelMode = 'iast'
export function setRiverBridge(api: JyotishApi, mode: LabelMode): void {
  bridge = api
  bridgeMode = mode
}

/**
 * While a tab's Daśā lanes are on Bhāva and its birth time is known: DA1 for the tab's reference, then GO1 and Guru's
 * and Śani's GO2 for the tab's window (the default: the running MD), under 120 years.
 */
registerPrefetch(RIVER_ID, ({ tabId, chart }) => {
  const api = bridge
  const mode = bridgeMode
  const v = instrumentView(tabId, RIVER_ID)
  if (!api || !isSegment(v.segment) || v.segment !== 'bhava' || chart.input.timeKnown === false) return []
  const tree = chart.dashas.vimshottari
  if (!tree) return []
  const ref = riverRef(lagnaOff(chart, chart) === null, v)
  const [md] = treeLevels(tree, periodId)
  const life = lifeSpan(md)
  const win = v.window ?? defaultWindow(md, Date.now() / 86400000 + 2440587.5)
  const out: EngineRequest[] = [linksRequest(api, tabId, chart, ref)]
  const tw = transitWindow(win, tree.jdBirthUt, life)
  const x = riverX(v)
  const house = chart.bhavesha?.reference === 'lagna' && ref === 'lagna' ? chart.bhavesha.houses[x - 1] : undefined
  if (tw) {
    out.push(signSpansRequest(api, tabId, chart, tw))
    if (house) for (const b of ['Ju', 'Sa'] as const) out.push(aspectSpansRequest(api, tabId, chart, b, house.sign, tw, mode))
  }
  return out
})

// ---------------------------------------------------------------------------------------------- the companions' links

/**
 * Where the birth can fall, in the words every surface uses (W9, W10, W17): under an unknown time the picked seed's
 * span with the seed named (`the span of seed Sūrya (from 00:05 to 04:35)`; the birth day before a pick); about a known
 * time ±U as the ±U chip says it (`the assumed ±5 min` from Settings, `±15 min` as recorded; uWithin).
 */
export function openWithin(chart: ChartResult, natal: ChartResult, row: DashaCandidateRow | null, display: DisplaySettings): string {
  if (lagnaOff(chart, natal) === 'unknown') return row ? `the span of seed ${seedLordName(row, labelModeOf(display))} (${candidateSpan(row, natal, display)})` : 'the birth day'
  const sens = chart.sensitivity
  return sens && sens.uncertaintySec > 0 ? uWithin(sens, display.format.numerals) : 'the birth-time window'
}

/**
 * The tab each chart is drawn in, noted by the river's mount (`noteRiverTab`): the period inspector is mounted by the
 * shell's Inspector, which passes it the tab's chart but not the tab, so it finds the tab's river through its chart
 * (`useRiverTab`), as the Daśā view finds its tab (`t.chart === natal`). The river mounts only on Bhāva, where the
 * inspector's Link rows apply.
 */
const chartTabs = new WeakMap<ChartResult, string>()
const tabListeners = new Set<() => void>()
export function noteRiverTab(natal: ChartResult, tabId: string): void {
  if (chartTabs.get(natal) === tabId) return
  chartTabs.set(natal, tabId)
  for (const l of [...tabListeners]) l()
}
function subscribeTabs(l: () => void): () => void {
  tabListeners.add(l)
  return () => tabListeners.delete(l)
}
/** The tab whose river drew this chart, or null (no river yet in its tab). */
export function useRiverTab(natal: ChartResult): string | null {
  const read = (): string | null => chartTabs.get(natal) ?? null
  return useSyncExternalStore(subscribeTabs, read, read)
}

/**
 * The tab's X, reference and DA1 house while its Daśā lanes are on Bhāva (`house` null until DA1 lands and, while X
 * itself is open, DA1 at the span's other instants with it).
 */
export interface RiverLinkView {
  x: number
  ref: RiverRef
  jdBirth: number
  house: BhavaLinkX | null
  /** What the birth time leaves open: a link it can change (`linkOpen`) is drawn dotted and its cell carries the Varies mark. */
  open: OpenFacts
  /** While X itself is open, DA1's house X at the span's other instants (`riverOpen` reads, `linkOpen`'s `at`); else null. */
  at: readonly BhavaLinkX[] | null
  /** Why (`openWhy`), or null when nothing is open. */
  unsure: string | null
  /**
   * DA1, or DA1 at the span's other instants the cells wait for, could not be computed (C165): `house` stays null and
   * the cells say so, never `computing`.
   */
  failed: boolean
  /**
   * The opt-in systems whose rows the river shows in this tab (`optOffer`, the tab's row toggles) and what their periods'
   * links read (`OptLinkFacts`, null while DA1 is on its way): the inspector's Link rows for such a period (ruling C45).
   */
  opt: { shown: readonly OptSystem[]; facts: OptLinkFacts | null }
}

/** One value of the tab bus, re-rendering only when it changes (a string, number or boolean snapshot). */
function useBusValue<T extends string | number | boolean | undefined>(read: () => T): T {
  return useSyncExternalStore(subscribe, read, read)
}

/**
 * The treegrid's `Link to X` column and the period inspector's Link rows (T-TRAD, T-EQ): DA1 for the tab's reference,
 * the same request (and cache entry) the river reads; null while the lanes are on Periods. The tab's segment, X,
 * reference and opt-in rows are read each alone, never the river's whole view: the river writes its window there on
 * every pan, wheel and SHIFT frame, which re-rendered the Daśā view and its treegrid on each; the result is kept while
 * what it reads holds.
 */
export function useRiverLinks(api: JyotishApi, chart: ChartResult | null, natal: ChartResult, tabId: string | null, display: DisplaySettings): RiverLinkView | null {
  const segment = useBusValue(() => instrumentView(tabId, RIVER_ID).segment)
  const vx = useBusValue(() => instrumentView(tabId, RIVER_ID).x)
  const vref = useBusValue(() => instrumentView(tabId, RIVER_ID).reference)
  // the opt-in rows the tab shows, by their toggles' keys
  const rowsOn = useBusValue(() => OPT_SYSTEMS.filter((sy) => tabBus(tabId).open[optOpenKey(sy)] === true).join(' '))
  const on = chart !== null && tabId !== null && segment === 'bhava' && chart.dashas.vimshottari.maxLevels >= 3
  // the river's reference: Candra under an unknown birth time (the tree a picked seed's) or a polar one (`lagnaOff`)
  const ref = riverRef(chart === null || lagnaOff(chart, natal) === null, { ...(vref !== undefined ? { reference: vref } : {}) })
  const x = riverX({ ...(vx !== undefined ? { x: vx } : {}) })
  const ro = useMemo(() => (on && chart ? riverOpen(chart, natal, ref) : null), [on, chart, natal, ref])
  // the river's own request: under an unknown time the seed's birth with its time known (`riverAsk`, C165)
  const reqs = useMemo(() => (ro && chart && tabId ? [linksRequest(api, tabId, riverAsk(chart, natal, ro.row), ref)] : []), [ro, api, tabId, chart, natal, ref])
  const j = useEngineRequests<BhavaLinks[]>(reqs)
  const off = chart ? lagnaOff(chart, natal) : null
  // while X itself is open, DA1 at the span's other instants: the river's own requests (BhavaRiver `endReqs`, one cache
  // entry each), which a cell's Varies mark reads (`linkOpen`)
  const atReqs = useMemo(() => (chart && tabId && ro?.open.ref ? ro.reads.map((t) => linksAtRequest(api, tabId, chart, candidateInput(off === 'unknown' ? natal : chart, t), t, ref)) : []), [chart, tabId, ro, api, off, natal, ref])
  const atJ = useEngineRequests<BhavaLinks[]>(atReqs)
  const shown = useMemo(() => optOffer(off).filter((q) => q.why === null && rowsOn.split(' ').includes(q.sy)).map((q) => q.sy), [off, rowsOn])
  const all = j.status === 'done' ? (j.values[0] ?? null) : null
  const mode = labelModeOf(display)
  const facts = useMemo((): OptLinkFacts | null => (all && chart && ro ? { links: all, occ: ro.occ, caraVaries: charaVaries(chart, off), name: (g) => pointName(g, mode) } : null), [all, chart, ro, off, mode])
  return useMemo((): RiverLinkView | null => {
    if (!on || !chart || !ro) return null
    // the river's own words for why (BhavaRiver `unsureWhy`, W17)
    const unsure = openWhy(ro.open, ref, openWithin(chart, natal, ro.row, display), mode)
    // the cells wait for those instants as the river's links do
    const at = atReqs.length ? (atJ.status === 'done' ? atJ.values.map((v) => v.houses[x - 1]!) : undefined) : null
    const house = at === undefined ? null : (all?.houses[x - 1] ?? null)
    const failed = j.status === 'failed' || atJ.status === 'failed'
    return { x, ref, jdBirth: chart.dashas.vimshottari.jdBirthUt, house, open: ro.open, at: at ?? null, unsure, failed, opt: { shown, facts } }
  }, [on, chart, ro, ref, natal, display, mode, x, all, shown, facts, atReqs, atJ, j.status])
}

export { LABEL }
