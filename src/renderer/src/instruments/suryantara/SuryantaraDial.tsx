/**
 * The Sūryāntara Dial (INSTRUMENTS T1-10; INSTRUMENTS-PORT §6.8; docs/spec/redesign/IN-suryantara.md): the Strength
 * view's third segment, Gati. The dial (layout.ts) in the kit's card and measured mount, `Birth · Transit` in the
 * title row (kept per tab, R-Q), one Tab stop over the dialled grahas (↑/↓ outer to inner, Enter / Space the focus,
 * ←/→ the time bar's instant ±1 day and N now, in Transit), and beside it the motion table (the planet table's columns,
 * the same values) and the focus graha's cycle almanac. Each graha is one series (R-R): its dot or capsule, its label,
 * chevron and C / R read its SU1 call (and GO4 with SU2 in Transit and over an unknown birth day), and are a
 * `PendingSeries` until every dialled graha's series has resolved; then the six land together, laid out once (§9
 * delta 72). A graha whose SU1 call is refused beyond the ephemeris is drawn plain (§9 delta 50); a Transit instant
 * beyond the charts' range asks nothing and states it (§9 delta 75). A failed check, or a label with no place,
 * withholds the drawing.
 */
import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type SVGProps } from 'react'
import { EngineCallError } from '../../api'
import type { ChartResult, PlanetId, SynodicCycle, TransitSeries } from '@shared/types'
import { formatDate, toNumerals } from '@shared/format'
import { Icon } from '../../components/Icon'
import { GrahaShort } from '../../components/NameForms'
import { Part } from '../../components/PanchangaBlock'
import { StateTags } from '../../components/PlanetTable'
import { angleFmt, motionText } from '../../components/planetFacts'
import { figure } from '../../components/strengthLayout'
import { Nm, None, Segmented, Txt } from '../../components/ui'
import { isPlanetId } from '../../model/labels'
import { grahaName } from '../../model/nameForms'
import { langOf, pointAbbr, pointEnglish, type LabelMode } from '../../model/names'
import { UNDETERMINED, UNDETERMINED_TITLE } from '../../model/vargaView'
import { displayZone, fmtBirth, fmtDateTime, fmtTime, msToJd } from '../../model/time'
import { loadApi } from '../../bridge'
import { useApp, useNow, useSelection } from '../../state'
import { setInstant, setView, tabIdOf, toNow, useInstrumentView, useTabBus } from '../kit/bus'
import { ENGINE_CACHE, registerPrefetch, useEngineRequests, type EngineRequest } from '../kit/cache'
import { firstFailure, pendingCheck, type CheckResult } from '../kit/checks'
import { noonScan } from '../kit/format'
import { FRAME_CAPTION, resolveDirection } from '../kit/frames'
import { handleInstrumentKey, markFocus, restoreFocus, type FocusMark } from '../kit/keys'
import { pendingText } from '../kit/pending'
import { kitMeasure } from '../kit/measure'
import { SceneBuilder, type HitTarget, type Scene } from '../kit/scene'
import { covers } from '../kit/series'
import { InstrumentCard } from '../ui/InstrumentCard'
import { MeasuredMount, type Size } from '../ui/MeasuredMount'
import { PendingSeries } from '../ui/PendingSeries'
import { Withheld } from '../ui/Withheld'
import { dialKeys, focusOwn } from './keys'
import { BEYOND, CaptionError, LabelPlacementError, dialGeom, dialState, layoutDial, trackR, type DialInput } from './layout'
import { DAY_SERIES, DIALLED, FLAGS_LABEL, ISSUE_ORDER, SUN_LABEL, SU_ID, TRANSIT_CHART, checkFlags, checkSpans, checkSun, isDialled, isInner, seriesName, type DialKind, type DialMode, type Dialled, type GrahaDraw } from './model'
import { bucketWindow, chartCovers, chartsAhead, cycleInstant, cycleRequest, isCancelled, neighbourInstants, seriesRequest, transitChartRequest, transitInstant, type ApiRef } from './requests'
import {
  CESHTA_HEAD,
  DIAL_WORDS,
  IN_DAY_TITLE,
  ORB_HEAD,
  almanac,
  beyondCharts,
  checkSeries,
  cheshtaTitle,
  dialInput,
  eventE,
  eventWords,
  fallbackOf,
  fallbackTag,
  flagName,
  grahaDraws,
  hostLabel,
  KALAMSHA_DAY_LIMIT,
  kalamshaLines,
  kalamshaOf,
  landTogether,
  landedCycles,
  lettersOf,
  motionRows,
  orbTitle,
  rangeText,
  ruleSource,
  signedE,
  spokenLines,
  stateHead,
  stateNoneTitle,
  stateParts,
  timesCaption,
  zoneOver,
  zoneWord,
  type Cell,
  type Fallback,
  type Letters,
  type MotionRow,
  type StatePart,
  type ZoneWords,
} from './view'

/** The card's least width (the 1280 card: B = 520 and its 16 px sides, INSTRUMENTS T1-10 Placement). */
export const DIAL_MIN_W = 554

const MODES: readonly DialMode[] = ['birth', 'transit']

/**
 * The kit's prefetch for a chart's tab (R-R; at module load), from the tab's bus (§9 delta 31): where the tab keeps the
 * dial in Transit, the chart, GO4 and the six SU1 calls at its instant, nothing beyond the charts' range (§9 delta 75);
 * else Birth's six SU1 calls, or the birth day's GO4 and SU1s.
 */
const lazyApi: ApiRef = () => loadApi().then((h) => h.api)
registerPrefetch(SU_ID, ({ tabId, chart, bus }) => {
  const out: EngineRequest[] = []
  if (bus.views[SU_ID]?.mode === 'transit') {
    const t = transitInstant(bus.instant, msToJd(Date.now()))
    if (!chartCovers(t)) return out
    out.push(transitChartRequest(lazyApi, tabId, chart, t), seriesRequest(lazyApi, tabId, chart, bucketWindow(t), 'Elongation'))
    for (const p of ISSUE_ORDER) out.push(cycleRequest(lazyApi, tabId, chart, p, cycleInstant(tabId, chart, p, t)))
    return out
  }
  const w = chart.unknownTime?.window
  const t = w ? w.start : chart.time.jdUt
  if (w) out.push(seriesRequest(lazyApi, tabId, chart, { start: w.start, end: w.end }, DAY_SERIES))
  for (const p of ISSUE_ORDER) out.push(cycleRequest(lazyApi, tabId, chart, p, t))
  return out
})

/**
 * A graha's SU1 requests and GO4's for the kind of dial (R-R order: the transit chart, GO4, then Me, Ve, Sa, Ju, Ma,
 * Mo); none at a Transit instant beyond the charts' range (§9 delta 75).
 */
function useDialRequests(api: ApiRef, tabId: string, chart: ChartResult, kind: DialKind, t: number) {
  const w = chart.unknownTime?.window ?? null
  const asks = kind !== 'transit' || chartCovers(t)
  // Transit's GO4: the bucket's window, else a neighbour's that covers the instant (a scrub stays drawn); the birth day's
  // over the window
  const candidates = useMemo(() => {
    if (kind === 'day' && w) return [seriesRequest(api, tabId, chart, { start: w.start, end: w.end }, DAY_SERIES)]
    if (kind !== 'transit' || !asks) return []
    const near = [-1, 1].map((off) => bucketWindow(t, off)).filter((win) => covers(win, { start: t, end: t }))
    return [bucketWindow(t), ...near].map((win) => seriesRequest(api, tabId, chart, win, 'Elongation'))
  }, [api, tabId, chart, kind, t, w, asks])
  // the first that has landed, else the bucket's own, picked again whenever the cache changes, so a neighbour that lands
  // after the instant moved is drawn at once (IN-suryantara §9 delta 57)
  const picked = useSyncExternalStore(ENGINE_CACHE.subscribe, () => (candidates.find((r) => ENGINE_CACHE.entry(r.key)?.status === 'done') ?? candidates[0])?.key ?? null)
  const series = candidates.find((r) => r.key === picked) ?? null
  const tchart = useMemo(() => (kind === 'transit' && asks ? transitChartRequest(api, tabId, chart, t) : null), [api, tabId, chart, kind, t, asks])
  const cycA = useMemo(() => {
    if (!asks) return {}
    const at = (p: Dialled): number => (kind === 'birth' ? chart.time.jdUt : kind === 'day' && w ? w.start : cycleInstant(tabId, chart, p, t))
    return Object.fromEntries(ISSUE_ORDER.map((p) => [p, cycleRequest(api, tabId, chart, p, at(p))])) as Partial<Record<Dialled, EngineRequest<SynodicCycle>>>
  }, [api, tabId, chart, kind, t, w, asks])
  // the window's end, where the cycle at its start ends inside it (asked once A has landed)
  const [a0, a1, a2, a3, a4, a5] = ISSUE_ORDER.map((p) => done(cycA[p]))
  const cycB = useMemo(() => {
    const out: Partial<Record<Dialled, EngineRequest<SynodicCycle>>> = {}
    if (kind !== 'day' || !w) return out
    ;[a0, a1, a2, a3, a4, a5].forEach((A, i) => {
      const p = ISSUE_ORDER[i]!
      if (A && A.end < w.end) out[p] = cycleRequest(api, tabId, chart, p, w.end)
    })
    return out
  }, [api, tabId, chart, kind, w, a0, a1, a2, a3, a4, a5])
  const all = useMemo(() => {
    const list: EngineRequest[] = []
    if (tchart) list.push(tchart)
    if (series) list.push(series)
    for (const p of ISSUE_ORDER) if (cycA[p]) list.push(cycA[p]!)
    for (const p of ISSUE_ORDER) if (cycB[p]) list.push(cycB[p]!)
    return list
  }, [tchart, series, cycA, cycB])
  const joint = useEngineRequests(all)
  return { series, tchart, cycA, cycB, joint }
}

const done = <T,>(r: EngineRequest<T> | null | undefined): T | null => {
  if (!r) return null
  const e = ENGINE_CACHE.entry<T>(r.key)
  return e?.status === 'done' ? e.value : null
}
/** An SU1 call refused beyond the ephemeris's range (T1-03: `DATE_OUT_OF_RANGE`; §9 delta 50). */
const isRefused = (error: unknown): boolean => error instanceof EngineCallError && error.code === 'DATE_OUT_OF_RANGE'
const refusedOf = (r: EngineRequest | null | undefined): boolean => {
  const e = r ? ENGINE_CACHE.entry(r.key) : undefined
  return e?.status === 'failed' && isRefused(e.error)
}
/** A request that failed, other than by being superseded (a coalesced chart's CANCELLED, §9 delta 31) or refused beyond the ephemeris. */
const failedOf = (r: EngineRequest | null | undefined): boolean => {
  const e = r ? ENGINE_CACHE.entry(r.key) : undefined
  return e?.status === 'failed' && !isCancelled(e.error) && !isRefused(e.error)
}
/** A request answered for good: landed, refused or failed, not superseded (a superseded chart is asked again); one not asked waits on nothing. */
const settledOf = (r: EngineRequest | null | undefined): boolean => {
  if (!r) return true
  const e = ENGINE_CACHE.entry(r.key)
  return e !== undefined && e.status !== 'pending' && !(e.status === 'failed' && isCancelled(e.error))
}

/**
 * The card's clock (IN-suryantara §9 delta 64): the app's now is read here and reaches the dial only as Transit's
 * instant, so the minute tick re-renders nothing in Birth, in Birth day or in Transit at a held instant, and in Transit
 * at now moves the dial once a minute (I5).
 */
export function SuryantaraDial({ chart, idPrefix }: { chart: ChartResult; idPrefix: string }): React.JSX.Element {
  const now = useNow()
  const tabId = tabIdOf(idPrefix)
  const view = useInstrumentView(tabId, SU_ID)
  const bus = useTabBus(tabId)
  const transitAt = view.mode === 'transit' ? transitInstant(bus.instant, now) : null
  return <Dial chart={chart} idPrefix={idPrefix} transitAt={transitAt} />
}

/** The mode control, memoised: a re-render of the dial commits no radio (React writes a radio's name and type at each commit; §9 delta 64). */
const ModeControl = memo(function ModeControl({ value, day, onChange }: { value: DialMode; day: boolean; onChange: (m: DialMode) => void }): React.JSX.Element {
  const options = useMemo(
    () =>
      MODES.map((m) => ({
        value: m,
        label: m === 'birth' ? (day ? 'Birth day' : 'Birth') : 'Transit',
        title: m === 'birth' ? (day ? 'The birth day: the birth time is unknown' : 'The birth moment') : 'The time bar’s instant',
      })),
    [day],
  )
  return <Segmented<DialMode> label="Dial instant" small value={value} onChange={onChange} options={options} />
})

/** The dial; `transitAt` is Transit's instant, null in Birth (and Birth day). */
const Dial = memo(function Dial({ chart, idPrefix, transitAt }: { chart: ChartResult; idPrefix: string; transitAt: number | null }): React.JSX.Element {
  const { api, display, mode: labelMode, announce } = useApp()
  const tabId = tabIdOf(idPrefix)
  const tid = tabId ?? 'none'
  const { selection, hover, select, setHover } = useSelection()
  const view = useInstrumentView(tabId, SU_ID)
  const dialMode: DialMode = transitAt !== null ? 'transit' : 'birth'
  const bus = useTabBus(tabId)
  const w = chart.unknownTime?.window ?? null
  const kind: DialKind = transitAt !== null ? 'transit' : w ? 'day' : 'birth'
  const t = transitAt ?? (w ? w.start : chart.time.jdUt)
  const req = useDialRequests(api, tid, chart, kind, t)

  // what has landed (R-R: a graha whose requests are not all in is absent from the dial)
  const series = done<TransitSeries>(req.series)
  const tchart = done<ChartResult>(req.tchart)
  const [a0, a1, a2, a3, a4, a5] = ISSUE_ORDER.map((p) => done(req.cycA[p]))
  const [b0, b1, b2, b3, b4, b5] = ISSUE_ORDER.map((p) => done(req.cycB[p]))
  const cycles = useMemo(() => landedCycles(kind, w, [a0, a1, a2, a3, a4, a5], [b0, b1, b2, b3, b4, b5]), [kind, w, a0, a1, a2, a3, a4, a5, b0, b1, b2, b3, b4, b5])
  // refused beyond the ephemeris: at the moment, or over the birth day at the window's start or end (C2; §9 delta 50)
  const refusedKey = ISSUE_ORDER.filter((p) => refusedOf(req.cycA[p]) || refusedOf(req.cycB[p])).join(',')
  const refused = useMemo(() => new Set(refusedKey ? (refusedKey.split(',') as Dialled[]) : []), [refusedKey])
  // Birth with a known time: GO4 from the birth instant for a refused graha's sense, once SU1 has refused (C3)
  const senseReq = useMemo(
    () => (kind === 'birth' && refusedKey ? [seriesRequest(api, tid, chart, { start: chart.time.jdUt, end: chart.time.jdUt + 1 }, 'Elongation')] : []),
    [kind, refusedKey, api, tid, chart],
  )
  useEngineRequests(senseReq)
  const sense = done<TransitSeries>(senseReq[0])
  // a Transit instant beyond the charts' range: the dial asks nothing there and states it, the range's bounds as the dial
  // writes an instant (§9 deltas 75, 81)
  const beyond = kind === 'transit' && (!chartCovers(t) || refusedOf(req.tchart))
  const zone = useMemo(() => displayZone(chart.input, chart.time, display), [chart.input, chart.time, display])
  const cc = chart.input.place.countryCode
  const zw = useCallback((jd: number) => zoneWord(jd, zone, cc), [zone, cc])
  const beyondText = beyond ? beyondCharts(zone, display, cc) : null
  const raw = useMemo(() => grahaDraws({ kind, chart, t, cycles, series, tchart, refused, sense }), [kind, chart, t, cycles, series, tchart, refused, sense])
  // a graha with no drawing whose every request has been answered will not land: the others do not wait for it (§9 delta
  // 72), and it is stated, not pending (delta 83)
  const reads = (p: Dialled): (EngineRequest | null | undefined)[] =>
    kind === 'birth' ? [req.cycA[p], senseReq[0]] : kind === 'day' ? [req.series, req.cycA[p], req.cycB[p]] : [req.tchart, req.series, req.cycA[p]]
  const stuckKey = beyond ? '' : DIALLED.filter((p) => !raw[p] && reads(p).every(settledOf)).join(',')
  const stuck = useMemo(() => new Set(stuckKey ? (stuckKey.split(',') as Dialled[]) : []), [stuckKey])
  // the series the motion table reads that will not land: the failed grahas', and the transit chart or the birth day's GO4
  const failedKey = [...(kind === 'transit' && failedOf(req.tchart) ? [TRANSIT_CHART] : []), ...(kind === 'day' && failedOf(req.series) ? [DAY_SERIES] : []), ...[...stuck].map(seriesName)].join(',')
  const failedSeries = useMemo(() => new Set(failedKey ? failedKey.split(',') : []), [failedKey])
  const sources = useMemo(() => ({ kind, chart, t, cycles, series, tchart, refused, sense, beyond: beyondText, failed: failedSeries }), [kind, chart, t, cycles, series, tchart, refused, sense, beyondText, failedSeries])
  // the six land together, laid out once, whatever order their calls landed in (§9 delta 72)
  const draws = useMemo(() => (beyond ? {} : landTogether(raw, (p) => stuck.has(p))), [raw, stuck, beyond])
  const rows = useMemo(() => motionRows(sources, draws, display), [sources, draws, display])

  // the next and previous cycles, and Transit's neighbouring windows, asked ahead on the prefetch route once all six landed
  const allLanded = DIALLED.every((p) => cycles[p] || refused.has(p))
  useEffect(() => {
    if (kind !== 'transit' || !allLanded) return
    for (const p of DIALLED) {
      const c = cycles[p]
      if (c) for (const at of neighbourInstants(c.A)) ENGINE_CACHE.request(cycleRequest(api, tid, chart, p, at), 'prefetch').catch(() => undefined)
    }
    for (const off of [-1, 1]) ENGINE_CACHE.request(seriesRequest(api, tid, chart, bucketWindow(t, off), 'Elongation'), 'prefetch').catch(() => undefined)
  }, [kind, allLanded, cycles, api, tid, chart, t])
  // the charts a step or the next minute will ask, once the instant's has landed (§9 delta 31)
  const tLanded = tchart !== null
  const atNow = bus.instant === 'now'
  useEffect(() => {
    if (kind !== 'transit' || !tLanded) return
    for (const at of chartsAhead(t, atNow)) ENGINE_CACHE.request(transitChartRequest(api, tid, chart, at), 'prefetch').catch(() => undefined)
  }, [kind, tLanded, t, atNow, api, tid, chart])
  // a chart superseded on host A (a held →) is asked again when the dial comes back to its instant
  const tEntry = req.tchart ? ENGINE_CACHE.entry(req.tchart.key) : undefined
  useEffect(() => {
    if (req.tchart && tEntry?.status === 'failed' && isCancelled(tEntry.error)) ENGINE_CACHE.request(req.tchart, 'view').catch(() => undefined)
  }, [req.tchart, tEntry])

  // words and formats
  const f = useMemo(() => angleFmt(display), [display])
  const figs = useCallback((s: string) => toNumerals(s, display.format.numerals), [display.format.numerals])
  const time = useCallback((jd: number) => fmtTime(jd, zone, display), [zone, display])
  const direction = resolveDirection(display.chartStyle, display.wheel.direction)
  // the setting, not a graha's measure (which reads longitude where kālāṃśa fell back; IN-suryantara §9 delta 13)
  const kalamsha = kalamshaOf(chart)
  const letters = useMemo(() => lettersOf(display.labels.script), [display.labels.script])
  // the birth as entered (§9 delta 10): `jdUt` is UT1, a fraction of a second before the clock reading it was entered as.
  // The zone over the dial's times (its moment, or the window's two ends) stands in its own caption; the spoken line and
  // the State column's title name it; the almanac's head names the zone over its rows (§9 deltas 41, 43).
  const zoneOf = useCallback((jds: readonly number[]) => zoneOver(jds, zone, cc), [zone, cc])
  const transitLine = useCallback((jd: number) => `Transit · ${fmtDateTime(jd, zone, display)}`, [zone, display])
  const zoneDial = useMemo(() => zoneOf(kind === 'day' && w ? [w.start, w.end] : [kind === 'transit' ? t : chart.time.jdUt]), [zoneOf, kind, w, t, chart.time.jdUt])
  const zoneNow = zoneDial.words.join(', ')
  const modeLine =
    kind === 'transit'
      ? transitLine(t)
      : kind === 'day' && w
        ? `Birth day · ${formatDate(chart.input.dateTime, display.format.date, display.format.numerals)}`
        : `Birth · ${fmtBirth(chart.input, chart.time, zone, display, false)}`
  const spokenMode = kind === 'day' && w ? `${modeLine} · times ${zoneNow}` : `${modeLine} ${zoneNow}`
  const focus = selection?.kind === 'graha' && isDialled(selection.code) ? selection.code : null
  // the tab's selected graha, dialled or not (the Sun's and the nodes' rows press too; §9 delta 33)
  const selected = selection?.kind === 'graha' && isPlanetId(selection.code) ? selection.code : null
  const linked = hover?.kind === 'graha' && isDialled(hover.code) ? hover.code : null
  // the chart the dial reads (Transit's once landed): kālāṃśa's fallback, which depends on each graha's declination at
  // the moment (over the birth day, the working chart's: §9 delta 15), and the almanac's orbs
  const flagChart = kind === 'transit' ? (tchart ?? chart) : chart
  const fb = useMemo(() => fallbackOf(kind, flagChart), [kind, flagChart])
  const kLines = useMemo(() => (kalamsha ? kalamshaLines(fb, letters) : null), [kalamsha, fb, letters])
  const lines = useMemo(
    () =>
      spokenLines({
        draws,
        kind,
        f,
        time,
        kalamsha: kLines?.spoken ?? null,
        mode: spokenMode,
        direction: `${DIAL_WORDS.east} · ${DIAL_WORDS.west}`,
        beyond: beyondText,
        failed: stuck,
      }).map(figs),
    [draws, kind, f, time, kLines, spokenMode, figs, beyondText, stuck],
  )

  // checks: the flags and the Sun at the top on the chart the dial reads (in Transit the transit chart, computing until it
  // lands and not run where it will not); the arcs on every landed cycle; none beyond the charts' range, where nothing a
  // check reads is drawn (§9 delta 95)
  const atChart = kind === 'transit' ? tchart : chart
  const chartLost = kind === 'transit' && failedSeries.has(TRANSIT_CHART)
  const checks: CheckResult[] = useMemo(() => {
    if (beyond) return []
    const cs = DIALLED.flatMap((p) => {
      const c = cycles[p]
      return c ? (c.B ? [c.A, c.B] : [c.A]) : []
    })
    const read = kind === 'transit' || kind === 'day' ? [checkSeries(sources)] : []
    const flags = atChart ? [checkFlags(atChart)] : chartLost ? [] : [pendingCheck('C/R', FLAGS_LABEL)]
    const sun = atChart ? [checkSun(atChart)] : chartLost ? [] : [pendingCheck('Sun', SUN_LABEL)]
    return [...flags, checkSpans(cs), ...sun, ...read]
  }, [beyond, atChart, chartLost, cycles, kind, sources])
  const failed = firstFailure(checks)

  const input: DialInput = useMemo(
    () =>
      dialInput({
        kind,
        chart,
        draws,
        direction,
        abbr: (p) => pointAbbr(p, display),
        lang: display.labels.script === 'hi' ? 'sa-Deva' : null,
        letters,
        focus,
        // the name without its alias (`Guru`, not `Guru (Bṛhaspati)`), as the app's instruments write it (§9 delta 29)
        focusName: focus ? grahaName(focus, labelMode) : '',
        f,
        time,
        figs,
        modeLine,
        zone: zoneDial,
        frame: FRAME_CAPTION.sun,
        names: (p) => grahaName(p, labelMode),
        kalamshaKey: kLines?.key ?? DIAL_WORDS.kalamshaKey(letters),
        beyond,
        failed: stuck,
      }),
    [kind, chart, draws, direction, display, letters, focus, labelMode, f, time, figs, modeLine, zoneDial, kLines, beyond, stuck],
  )

  // a layout defect (a label with no place) withholds the drawing, naming it (fail closed)
  const [defect, setDefect] = useState<{ on: DialInput; msg: string } | null>(null)
  const layout = useCallback(
    (b: Size): Scene => {
      try {
        return layoutDial(input, b, kitMeasure)
      } catch (e) {
        if (e instanceof LabelPlacementError || e instanceof CaptionError) {
          const msg = e.message
          queueMicrotask(() => setDefect({ on: input, msg }))
          return new SceneBuilder(b.w, b.h, kitMeasure).build()
        }
        throw e
      }
    },
    [input],
  )
  const boxRef = useRef<Size | null>(null)
  const state = useCallback((base: Scene): Scene => dialState(base, input, linked, boxRef.current ?? { w: base.w, h: base.h }, kitMeasure), [input, linked])
  const layoutCheck: CheckResult | null =
    defect && defect.on === input
      ? {
          name: 'Labels',
          ok: false,
          label: 'labels placed',
          text: 'labels placed: fails',
          withheldText: defect.msg,
        }
      : null
  const withheld = failed ?? layoutCheck

  // keys: the cursor (kept per tab), the focus, the instant
  const card = useRef<HTMLDivElement>(null)
  const landed = DIALLED.filter((p) => draws[p])
  // the tab's cursor (kept as the view's reference), else the outermost landed graha; while the reference's graha is
  // pending that fallback is the Tab stop and never rewrites the reference (§9 delta 51)
  const ref: Dialled | null = view.reference && isDialled(view.reference) ? view.reference : null
  const cursor: Dialled | null = ref && draws[ref] ? ref : (landed[0] ?? null)
  const refPending = ref !== null && !draws[ref] && !stuck.has(ref)
  // while no target stands the host is the dial's one Tab stop (§9 delta 84)
  const targets = landed.length > 0 && withheld === null
  const write = useCallback((patch: { mode?: string; reference?: string }) => tabId !== null && setView(tabId, SU_ID, patch), [tabId])
  const onMode = useCallback((m: DialMode) => write({ mode: m }), [write])
  const choose = (p: Dialled): void => {
    if (focus !== p) select({ kind: 'graha', code: p })
  }
  const focusHit = (p: Dialled): void => {
    card.current?.querySelector<SVGElement>(`[data-hit="${p}"]`)?.focus()
  }
  // where focus was before a change of instant: a graha left pending drops its target, and focus comes back to the
  // cursor on the paint where it lands (§9 delta 31)
  const focusMark = useRef<FocusMark | null>(null)
  // the element focus stood on when it was marked, or the host once the dial rested it there
  const focusFrom = useRef<Element | null>(null)
  const toInstant = (to: number | 'now', said: number): void => {
    if (tabId === null) return
    focusMark.current = markFocus(card.current)
    focusFrom.current = document.activeElement
    if (to === 'now') toNow(tabId)
    else if (!setInstant(tabId, to)) {
      // refused outside the charts' range (SCOPE C90): the instant stays, the kit's status says DATE_RANGE_MESSAGE, and
      // the dial neither announces an instant it does not show nor moves the focus (§9 delta 88)
      focusMark.current = null
      return
    }
    announce(`${transitLine(said)} ${zw(said)}`)
  }
  // focus on <body> while the element it stood on is still in the page was moved off the dial in flight (a blur, a
  // click outside), not taken by the dial's commit: nothing to give back (§9 delta 67)
  const movedOff = (a: Element | null): boolean => (a === null || a === document.body) && focusFrom.current?.isConnected === true
  // focus rested on the host while no target stands; a later blur from it is a move off the dial
  const rest = (host: HTMLDivElement): void => {
    host.focus()
    focusFrom.current = host
  }
  const onPaint = (): void => {
    const mark = focusMark.current
    const host = card.current
    if (!mark || !host) return
    const a = document.activeElement
    const resting = a === host
    // focus kept on a target, taken by another control meanwhile, or moved off the dial: nothing to give back
    if ((a && a !== document.body && !resting) || movedOff(a)) {
      focusMark.current = null
      return
    }
    // the cursor's own target where it stands (§9 delta 51), passing over a reference that failed (delta 94)
    const own = focusOwn(ref, cursor, ref !== null && stuck.has(ref))
    const target = own ? host.querySelector<SVGElement>(`[data-hit="${own}"]`) : null
    if (target) {
      target.focus()
      focusMark.current = null
    } else if (!resting && ref === null && restoreFocus(host, mark)) focusMark.current = null
    // no target stands (its graha pending): focus rests on the host, which takes the dial's keys
    else if (!resting && mark.inside) rest(host)
  }
  // the commit that took the focused target away (its graha pending at the new instant) gives focus to the host at once,
  // and the one that brings the cursor's target back gives it focus: no key falls to <body> while the paint's audits
  // (onPaint) wait for an idle moment (§9 delta 51)
  useLayoutEffect(() => {
    const host = card.current
    const mark = focusMark.current
    if (!mark || !host) return
    const a = document.activeElement
    if (a !== null && a !== document.body && a !== host) return
    if (movedOff(a)) {
      focusMark.current = null
      return
    }
    const own = focusOwn(ref, cursor, ref !== null && stuck.has(ref))
    const target = own ? host.querySelector<SVGElement>(`[data-hit="${own}"]`) : null
    if (target) {
      target.focus()
      focusMark.current = null
    } else if (a !== host && mark.inside) rest(host)
  })
  const hitProps = (h: HitTarget): SVGProps<SVGRectElement> => {
    const p = h.key as Dialled
    return {
      role: 'button',
      'aria-pressed': p === focus,
      tabIndex: p === cursor ? 0 : -1,
      // the key focus returns to after a change of instant (kit markFocus; §9 delta 51)
      ...{ 'data-key': p },
      ...(p === linked ? { 'data-linked': '' } : {}),
      ...(p === focus ? { 'data-selected': '' } : {}),
      onClick: () => {
        if (p !== cursor) write({ reference: p })
        choose(p)
      },
      // a focused target is the cursor (§9 delta 85), but while the reference's graha is pending (delta 51)
      onFocus: () => {
        if (p !== ref && !refPending) write({ reference: p })
      },
      onMouseEnter: () => setHover({ kind: 'graha', code: p }),
      onMouseLeave: () => setHover(null),
    }
  }
  // the keys act from the focused target (§9 delta 85); on the host no graha is focused: Enter and Space select nothing
  // there (§5; §9 delta 65)
  const onKeyDown = (e: KeyboardEvent<Element>, onHost = false): void => {
    const key = onHost || !(e.target instanceof Element) ? null : e.target.getAttribute('data-key')
    const at = key !== null && isDialled(key) && draws[key] ? key : cursor
    handleInstrumentKey(
      e,
      dialKeys({
        order: landed,
        at,
        move: (p) => {
          write({ reference: p })
          focusHit(p)
        },
        select: onHost || at === null ? null : () => choose(at),
        step: kind === 'transit' && tabId !== null ? (days) => toInstant(t + days, t + days) : null,
        now: kind === 'transit' && tabId !== null ? () => toInstant('now', transitInstant('now', msToJd(Date.now()))) : null,
      }),
      display.ui.singleKeyShortcuts,
    )
  }

  // Transit's Motion / day is the instant's (a known time): the birth noon scan keeps its positions and lagnas there and
  // drops its motion forms (a mean node moves −0°03′10″ every day; IN-suryantara §9 delta 9)
  const noon = useMemo(() => {
    const scan = noonScan(chart, f, display.labels.script, labelMode)
    return scan && kind === 'transit'
      ? {
          ...scan,
          values: scan.values.filter((v) => !v.format.startsWith('motion')),
        }
      : scan
  }, [chart, f, display.labels.script, labelMode, kind])
  // no PendingSeries beyond the charts' range (§9 delta 75) or over a graha that will not land (delta 83)
  const pending = beyond ? [] : DIALLED.filter((p) => !draws[p] && !stuck.has(p))
  const overlay = (scene: Scene): React.JSX.Element => {
    const g = dialGeom({ w: scene.w, h: scene.h }, direction)
    return (
      <>
        {pending.map((p) => {
          const r = trackR(g, p, isInner(p) ? 'far' : null) + 8
          return <PendingSeries key={p} label={seriesName(p)} box={{ x0: g.cx - r, y0: g.cy - r, x1: g.cx + r, y1: g.cy + r }} />
        })}
      </>
    )
  }
  const anyFailed = [req.series, req.tchart, ...ISSUE_ORDER.map((p) => req.cycA[p]), ...ISSUE_ORDER.map((p) => req.cycB[p]), senseReq[0]].some(failedOf)
  const fellTag = kalamsha ? fallbackTag(fb) : null
  // the host's name: the mode line, and while no graha is drawn the state (§9 delta 93)
  const hostName = figs(hostLabel(modeLine, { drawn: landed.length, beyond, pending: pending.length }))
  const almanacOf = focus ?? (draws.Me ? 'Me' : (landed[0] ?? null))
  // the cycle after the almanac's last: its first event is the conjunction that closes the last drawn (§9 delta 23)
  const almLast = almanacOf ? draws[almanacOf]?.cycles.at(-1) : undefined
  const closeReq = useMemo(() => (almanacOf && almLast ? [cycleRequest(api, tid, chart, almanacOf, almLast.end)] : []), [api, tid, chart, almanacOf, almLast])
  useEngineRequests(closeReq)
  const closing = done(closeReq[0])

  return (
    <div className="sy-grid">
      {/* focus rests here while no target stands, and the host is then the dial's Tab stop and takes its keys, a group named
          by the dial's instant and that state (§9 deltas 51, 65, 75, 79 and 84) */}
      <div
        ref={card}
        className="sy-host"
        tabIndex={targets ? -1 : 0}
        role="group"
        aria-label={hostName}
        onKeyDown={(e) => e.target === e.currentTarget && onKeyDown(e, true)}
      >
        <InstrumentCard
          id={SU_ID}
          surface="strength"
          title="Sūryāntara Dial"
          deva="सूर्यान्तर"
          controls={<ModeControl value={dialMode} day={w !== null} onChange={onMode} />}
          note={
            <span className="sy-note">
              {DIAL_WORDS.nodes}
              {anyFailed ? ' · a series could not be computed' : ''}
            </span>
          }
          spoken={lines}
          rule={{
            what: 'Elongation from the Sun',
            // where the orbs in force come from, as the Settings catalogue cites them, the longitude rule's too where a
            // graha fell back (the list the fallback tag reads); no spec id (SCOPE C46; §9 delta 104)
            source: ruleSource(chart, fb.fell),
            tags: [
              {
                text: `orb\u00a0${kalamsha ? 'kālāṃśa' : 'longitude'}`,
                kind: 'variant',
              },
              {
                text: chart.meta.topocentric ? 'topocentric' : 'geocentric',
                kind: 'variant',
              },
              ...(fellTag ? [{ ...fellTag, kind: 'variant' as const }] : []),
            ],
            checks,
          }}
          minW={DIAL_MIN_W}
        >
          {withheld ? (
            <Withheld check={withheld} companionWhere="beside" />
          ) : (
            <MeasuredMount
              id={SU_ID}
              label={`Sūryāntara dial: each graha at its elongation from the Sun, ${kind === 'transit' ? 'at the time bar’s instant' : kind === 'day' ? 'over the birth day' : 'at birth'}`}
              roleDescription="elongation dial"
              layout={layout}
              state={state}
              hitProps={hitProps}
              onKeyDown={onKeyDown}
              overlay={overlay}
              noon={noon}
              onPaint={(_, scene) => {
                boxRef.current = { w: scene.w, h: scene.h }
                onPaint()
              }}
            />
          )}
        </InstrumentCard>
      </div>
      <section className="panel sy-side" aria-label="Gati">
        {/* the moment the table and the almanac read: the card's mode line (§9 delta 48) */}
        <h2 className="sy-h">
          Gati <span lang="sa-Deva">गति</span> <span className="sy-h-mode">{figs(modeLine)}</span>
        </h2>
        <MotionTable
          rows={rows}
          kind={kind}
          time={time}
          letters={letters}
          script={display.labels.script}
          stateChart={kind === 'transit' ? tchart : chart}
          settingsChart={chart}
          zoneDial={zoneDial}
          selected={selected}
          linked={linked}
          onHover={(p) => setHover(p ? { kind: 'graha', code: p } : null)}
          onSelect={(p) => select({ kind: 'graha', code: p })}
        />
        {beyondText && (
          <p className="t3 sy-tnote" data-note="beyond">
            {beyondText}
          </p>
        )}
        {kalamsha && <OrbNote fb={fb} day={kind === 'day'} letters={letters} />}
        {almanacOf && draws[almanacOf] && (
          <Almanac
            d={draws[almanacOf]!}
            t={t}
            day={kind === 'day' ? w : null}
            closing={closing}
            f={f}
            orbs={flagChart.dignity.combustion[almanacOf].orbs}
            when={(jd) => fmtDateTime(jd, zone, display)}
            zoneOf={zoneOf}
            figs={figs}
            labelMode={labelMode}
          />
        )}
      </section>
    </div>
  )
})

// ---------------------------------------------------------------------------------------------- the motion table

/**
 * The note under the table under kālāṃśa (IN-suryantara §1; §9 deltas 13, 15): the measure of each column, and the
 * grahas measured in longitude because kālāṃśa is undefined; over the birth day (`day`) those are the working chart's,
 * in the Varies mark, and the State column's known limit follows, as its head's title states it (SCOPE C105; §9 delta
 * 105), its letter in the label script.
 */
function OrbNote({ fb, day, letters }: { fb: Fallback; day: boolean; letters: Letters }): React.JSX.Element {
  const names = fb.fell.map(seriesName).join(', ')
  const open = fb.fell.some((p) => fb.open.includes(p))
  if (!open && fb.fell.length === DIALLED.length)
    return (
      <p className="t3 sy-tnote" data-note="orb">
        <span lang="sa-Latn">Kālāṃśa</span> is undefined here for every graha: each orb is in longitude, as From Sun.
      </p>
    )
  return (
    <p className="t3 sy-tnote" data-note="orb">
      Orb in <span lang="sa-Latn">kālāṃśa</span>; From Sun in longitude.
      {fb.fell.length > 0 &&
        (open ? (
          <>
            {' '}
            <span lang="sa-Latn">Kālāṃśa</span> may be undefined over the birth day, the orb then in longitude:{' '}
            <Part on>
              <span lang="sa-Latn">{names}</span>
            </Part>
            .
          </>
        ) : (
          <>
            {' '}
            In longitude here (<span lang="sa-Latn">kālāṃśa</span> undefined): <span lang="sa-Latn">{names}</span>.
          </>
        ))}
      {day && (
        <>
          {' '}
          {/* its closing parenthesis `(a known limit)` never breaks (§9 delta 105) */}
          <span lang={letters.lang ?? undefined}>{letters.C}</span>: {KALAMSHA_DAY_LIMIT.replace(/\([^()]*\)$/, (m) => m.replace(/ /g, '\u00a0'))}.
        </>
      )}
    </p>
  )
}

/**
 * A pending cell (§9 delta 34): its series named to a screen reader and in the title, and `computing` shown where the
 * column holds the word (`narrow`: the Orb and Ceṣṭā columns show nothing beside the row's word, so no cell overflows).
 */
function Pending({ label, narrow = false }: { label: string; narrow?: boolean }): React.JSX.Element {
  return (
    <span className="t3 sy-pending" title={pendingText(label)} data-pending={label}>
      <span className="visually-hidden">{narrow ? pendingText(label) : `${label}: `}</span>
      {narrow ? null : 'computing'}
    </span>
  )
}

function CellText<T>({ c, render, title, narrow = false }: { c: Cell<T>; render: (v: T) => string; title?: (v: T) => string; narrow?: boolean }): React.JSX.Element {
  // the one empty value (W15): heard as "none", its reason in the title
  if (c.kind === 'none') return <None title={c.why} />
  if (c.kind === 'pending') return <Pending label={c.label} narrow={narrow} />
  if (c.kind === 'undetermined')
    return (
      <Part on vyTitle={UNDETERMINED_TITLE}>
        {UNDETERMINED}
      </Part>
    )
  if (c.kind === 'range') return <DayRangeText r={c} />
  return (
    <Part on={c.varies === true} {...(title ? { title: title(c.v) } : {})}>
      <Txt>{render(c.v)}</Txt>
    </Part>
  )
}

/** From Sun over the birth day (§9 delta 14): a path in time order with the arrow, or a span low to high with the en dash; one line (§9 delta 28). */
function DayRangeText({ r }: { r: Extract<Cell<number>, { kind: 'range' }> }): React.JSX.Element {
  const { display } = useApp()
  const t = rangeText(r, angleFmt(display))
  if (t.kind === 'span')
    return (
      <span className="sy-rng" data-range="span">
        <Txt>{`${t.a}–${t.b}`}</Txt>
      </span>
    )
  return (
    <span className="sy-rng" data-range="path">
      <Txt>{t.a}</Txt>
      <Icon name="arrowr" size={10} />
      <span className="visually-hidden"> to </span>
      <Txt>{t.b}</Txt>
    </span>
  )
}

/** What a screen reader says for a flag's tag (the planet table's words). */
const FLAG_SR = { C: 'combust', R: 'retrograde' } as const

/**
 * A State part over the birth day (§9 delta 49): the planet table's tag (its letter, its word to a screen reader, `lang`
 * on a Devanagari letter), greyed (`.tag.vy`) where the day leaves it open. A flag open with no time is the greyed tag
 * alone, as the planet table draws it, heard `combust, undetermined`; a flag with times is followed by its words
 * (`until 18:24`, a refused cycle's `changes at 14:52`), joined to the tag by a no-break space so the tag never ends a
 * line alone. Its title holds no value of the working chart.
 */
function DayTag({ x, script, kalamsha }: { x: StatePart; script: 'en' | 'hi'; kalamsha: boolean }): React.JSX.Element {
  const { display } = useApp()
  const name = flagName(x.flag, script)
  const open = x.words === UNDETERMINED
  // open: no time (`undetermined`), or a refused cycle's station times with no side stated (§9 delta 50); an open C
  // under kālāṃśa states the engine's known limit, not a change within the day (SCOPE C105; §9 delta 105)
  const why = !x.varies
    ? null
    : open
      ? kalamsha && x.flag === 'C'
        ? `The birth time is unknown, and ${KALAMSHA_DAY_LIMIT}.`
        : UNDETERMINED_TITLE
      : 'The birth time is unknown: the flag changes at these times within the birth day, and which side of them the birth falls on depends on the birth time.'
  const title = why === null ? `${name} ${x.words || 'all day'}` : `${name}: ${x.words}. ${why}`
  return (
    <span className="sy-st">
      <span className={x.varies ? 'tag vy' : 'tag'} data-tag={x.flag} title={toNumerals(title, display.format.numerals)}>
        <span aria-hidden="true" lang={script === 'hi' ? langOf('hi') : undefined}>
          {x.letter}
        </span>
        <span className="visually-hidden">{open ? `${FLAG_SR[x.flag]}, ${UNDETERMINED}` : FLAG_SR[x.flag]}</span>
      </span>
      {x.words && !open && (
        <>
          {'\u00a0'}
          <Part on={x.varies} vyTitle={why ?? undefined}>
            {/* a time phrase (`from 15:18`, `until 18:24`) never breaks (§9 delta 59) */}
            <Txt>{toNumerals(x.words.replace(/\b(from|until) /g, '$1\u00a0'), display.format.numerals)}</Txt>
          </Part>
        </>
      )}
    </span>
  )
}

function MotionTable({
  rows,
  kind,
  time,
  letters,
  script,
  stateChart,
  settingsChart,
  zoneDial,
  selected,
  linked,
  onHover,
  onSelect,
}: {
  rows: MotionRow[]
  kind: DialKind
  time: (jd: number) => string
  letters: Letters
  script: 'en' | 'hi'
  stateChart: ChartResult | null
  /** The chart whose settings name the Sun's and the Moon's Ceṣṭā bookkeeping (§9 delta 96). */
  settingsChart: Pick<ChartResult, 'settings'>
  zoneDial: ZoneWords
  selected: PlanetId | null
  linked: PlanetId | null
  onHover: (p: Dialled | null) => void
  onSelect: (p: PlanetId) => void
}): React.JSX.Element {
  const { display } = useApp()
  const f = angleFmt(display)
  const n = (x: number): string => toNumerals(String(x), display.format.numerals)
  const zoneWords = toNumerals(timesCaption(zoneDial), display.format.numerals)
  // over the birth day under kālāṃśa every C is open, a known limit stated by the State column (§9 delta 105)
  const kalamshaDay = kind === 'day' && kalamshaOf(settingsChart)
  const cheshtaOf = (p: PlanetId): { title?: () => string } => {
    const t = cheshtaTitle(p, settingsChart)
    return t === undefined ? {} : { title: () => t }
  }
  return (
    <table className="ptable sy-table" aria-label="Motion and distance from the Sun" data-kind={kind}>
      <thead>
        <tr>
          <th scope="col">Graha</th>
          <th scope="col" className="r" title="Elongation from the Sun: + east (evening), − west (morning)">
            From Sun
          </th>
          <th scope="col" className="r sy-mot" title="Daily motion in longitude">
            Motion / day
          </th>
          <th
            scope="col"
            title={stateHead(
              letters,
              kind === 'day' ? { times: zoneWords, zoneTitle: zoneDial.title ? toNumerals(zoneDial.title, display.format.numerals) : null, kalamsha: kalamshaDay } : null,
            )}
          >
            State
          </th>
          <th scope="col" className="r" title={ORB_HEAD}>
            Orb
          </th>
          <th scope="col" className="r" title={CESHTA_HEAD}>
            <span lang="sa-Latn">Ceṣṭā</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const dialled = isDialled(r.p)
          const state = stateParts(r.C, r.R, time, letters)
          const statePending = r.C.kind === 'pending' ? r.C : r.R.kind === 'pending' ? r.R : null
          return (
            <tr
              key={r.p}
              data-graha={r.p}
              className={`${selected === r.p ? 'sel' : ''}${linked === r.p ? ' linked' : ''}`.trim() || undefined}
              onMouseEnter={dialled ? () => onHover(r.p as Dialled) : undefined}
              onMouseLeave={dialled ? () => onHover(null) : undefined}
            >
              <th scope="row">
                <button type="button" className="row-btn sy-g" aria-pressed={selected === r.p} onClick={() => onSelect(r.p)} title={pointEnglish(r.p)}>
                  <GrahaShort p={r.p} />
                </button>
              </th>
              <td className="r num" data-col="fromSun">
                <CellText c={r.fromSun} render={(e) => signedE(e, f)} />
              </td>
              <td className="r num sy-mot" data-col="motion">
                <CellText c={r.motion} render={(s) => motionText(s, f)} />
              </td>
              <td data-col="state">
                {statePending?.kind === 'pending' ? (
                  <Pending label={statePending.label} />
                ) : state.length > 0 && kind !== 'day' && stateChart ? (
                  // at a moment, the planet table's tags with its titles: the chart the dial reads (§9 delta 49)
                  <StateTags chart={stateChart} p={r.p} tags={state.map((x) => ({ key: x.flag }))} script={script} angles={f} />
                ) : state.length > 0 ? (
                  // each flag by its own Varies mark (§9 deltas 22, 49): an R that holds all day stays in ink beside an open C
                  state.map((x, i) => (
                    <Fragment key={x.flag}>
                      {i > 0 && ' '}
                      <DayTag x={x} script={script} kalamsha={kalamshaDay} />
                    </Fragment>
                  ))
                ) : (
                  // no flag shown: why, each empty value's reason or that the flags read hold neither (§9 delta 100)
                  <None title={stateNoneTitle(r.C, r.R)} />
                )}
              </td>
              <td className="r num" data-col="orb">
                <CellText c={r.orb} render={(o) => `${n(o.orb)}°`} title={(o) => orbTitle(o, o.open)} narrow />
              </td>
              <td className="r num" data-col="cheshta">
                {/* the Sun's and the Moon's cell names its bookkeeping: no motional strength (§9 delta 96) */}
                <CellText c={r.cheshta} render={(v) => figure(v, 2, display.format.numerals)} {...cheshtaOf(r.p)} narrow />
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

// ---------------------------------------------------------------------------------------------- the almanac

function Almanac({
  d,
  t,
  day,
  closing,
  f,
  orbs,
  when,
  zoneOf,
  figs,
  labelMode,
}: {
  d: GrahaDraw
  t: number
  day: { start: number; end: number } | null
  closing: SynodicCycle | null
  f: ReturnType<typeof angleFmt>
  orbs: { direct: number; retrograde: number } | null
  when: (jd: number) => string
  zoneOf: (jds: readonly number[]) => ZoneWords
  figs: (s: string) => string
  labelMode: LabelMode
}): React.JSX.Element {
  const rows = almanac(d, t, day, closing)
  // the zone over every date it prints (§9 delta 43)
  const z = zoneOf(rows.map((r) => r.ev.jdUt))
  return (
    <div className="sy-alm">
      <div className="sy-alm-head">
        {/* the graha in the label mode without its alias, as the table's rows and the hub's readout name it (§9 deltas 20, 29) */}
        <h3 className="sy-h3">
          Cycle · <span lang={langOf(labelMode)}>{grahaName(d.p, labelMode)}</span>
        </h3>
      </div>
      {d.refused ? (
        // refused beyond the ephemeris: no cycle to list (§9 delta 50)
        <p className="t3 sy-alm-none">{BEYOND}</p>
      ) : (
        // the rows scroll in a box of their own, the grid at the panel's width under the scroll bar too (§9 delta 103)
        <div className="sy-alm-scroll">
          <div className="sy-alm-grid">
            {/* the head row on the rows' own columns: the zone of the dates, then the event and its e (§9 delta 48) */}
            <div className="sy-alm-cols t3">
              <span className="sy-alm-zone" {...(z.title ? { title: figs(z.title) } : {})}>
                {figs(timesCaption(z))}
              </span>
              <span>Event</span>
              <span className="e">From Sun</span>
            </div>
            <AlmanacRows rows={rows} d={d} f={f} orbs={orbs} when={when} labelMode={labelMode} />
          </div>
        </div>
      )}
    </div>
  )
}

function AlmanacRows({
  rows,
  d,
  f,
  orbs,
  when,
  labelMode,
}: {
  rows: ReturnType<typeof almanac>
  d: GrahaDraw
  f: ReturnType<typeof angleFmt>
  orbs: { direct: number; retrograde: number } | null
  when: (jd: number) => string
  labelMode: LabelMode
}): React.JSX.Element {
  return (
    <ol className="sy-alm-list" aria-label={`${pointEnglish(d.p)}’s synodic cycle with the Sun`}>
      {rows.map((r) => {
        const [word, gloss, script] = eventWords(d.p, r.ev.kind, labelMode)
        return (
          <li key={r.ev.id} className={`${r.next ? 'next' : ''}${r.inDay ? ' in-day' : ''}`.trim() || undefined} data-event={r.ev.kind} {...(r.inDay ? { title: IN_DAY_TITLE } : {})}>
            <span className="when num">
              <Txt>{when(r.ev.jdUt)}</Txt>
            </span>
            <span className="what">
              <span className="ph">
                {word ? (
                  <>
                    <Nm mode={script}>{word}</Nm> <span className="t3">{gloss}</span>
                  </>
                ) : (
                  gloss
                )}
              </span>
              {(r.next || r.inDay) && (
                // after the name where they fit, on the next line where they do not, so no name wraps (§9 delta 28)
                <span className="sy-alm-tags">
                  {r.next && <span className="sy-alm-tag">next</span>}
                  {r.inDay && <span className="sy-alm-tag">in the day</span>}
                </span>
              )}
            </span>
            <span className="e num">
              <Txt>{eventE(r.ev, orbs, f)}</Txt>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
