/**
 * `EngineHost`, the one interface the IPC handlers (src/main/handlers/engine.ts) call, whichever implementation is
 * behind it: the utility hosts (src/main/engineHost.ts) or the in-process host (./inProcess.ts). Every method takes an
 * already validated request and resolves with the engine's value or rejects with the engine's coded error.
 *
 * Pure (types and one factory, no engine and no Electron imports), so main can hold an `EngineHost` without loading
 * the engine.
 */
import type { ComputeChartRequest, ComputeMatchRequest, DayPanchangaRequest, ResolveTimeRequest, TransitLedgerRequest } from '@shared/api'
import type {
  AdvancementRange,
  AdvancementRangeRequest,
  BhavaLinks,
  BhavaLinksRequest,
  CalendarYear,
  CalendarYearRequest,
  ChartResult,
  DashaBoundaryEnvelope,
  DashaBoundaryEnvelopeRequest,
  DashaPeriod,
  DayPanchanga,
  DoubleTransitSpans,
  DoubleTransitSpansRequest,
  ExpandDashaRequest,
  ExpandDashaWindowRequest,
  GocaraAspectSpans,
  GocaraAspectSpansRequest,
  KarakaDay,
  KarakaDayRequest,
  KarakaOrderStability,
  KarakaOrderStabilityRequest,
  MatchResult,
  NextKakshyaBindu,
  NextKakshyaBinduRequest,
  PanchangaCycle,
  PanchangaCycleRequest,
  SensitivityWindow,
  SensitivityWindowRequest,
  SunMoonSeries,
  SunMoonSeriesRequest,
  SynodicCycle,
  SynodicCycleRequest,
  TimeResolution,
  TransitContacts,
  TransitContactsRequest,
  TransitLedger,
  TransitSeries,
  TransitSeriesRequest,
  TransitSignSpans,
  TransitSignSpansRequest,
  WallAt,
  WallAtRequest,
} from '@shared/types'
import type { EngineChannel, EngineRequestMap, EngineResultMap, EngineVersions } from './protocol'

/** Where the engine runs: utility processes (the app, smoke runs included) or the calling thread (vitest, diagnostics). */
export type EngineHostKind = 'utility' | 'in-process'

export interface EngineHost {
  readonly kind: EngineHostKind
  computeChart(req: ComputeChartRequest): Promise<ChartResult>
  resolveTime(req: ResolveTimeRequest): Promise<TimeResolution>
  dayPanchanga(req: DayPanchangaRequest): Promise<DayPanchanga>
  expandDasha(req: ExpandDashaRequest): Promise<DashaPeriod[]>
  computeMatch(req: ComputeMatchRequest): Promise<MatchResult>
  transitLedger(req: TransitLedgerRequest): Promise<TransitLedger>
  // The instrument channels (docs/spec/redesign/IC.md §3).
  transitSeries(req: TransitSeriesRequest): Promise<TransitSeries>
  sunMoonSeries(req: SunMoonSeriesRequest): Promise<SunMoonSeries>
  panchangaCycle(req: PanchangaCycleRequest): Promise<PanchangaCycle>
  calendarYear(req: CalendarYearRequest): Promise<CalendarYear>
  transitSignSpans(req: TransitSignSpansRequest): Promise<TransitSignSpans>
  gocaraAspectSpans(req: GocaraAspectSpansRequest): Promise<GocaraAspectSpans>
  doubleTransitSpans(req: DoubleTransitSpansRequest): Promise<DoubleTransitSpans>
  transitContacts(req: TransitContactsRequest): Promise<TransitContacts>
  synodicCycle(req: SynodicCycleRequest): Promise<SynodicCycle>
  bhavaLinks(req: BhavaLinksRequest): Promise<BhavaLinks>
  dashaBoundaryEnvelope(req: DashaBoundaryEnvelopeRequest): Promise<DashaBoundaryEnvelope>
  expandDashaWindow(req: ExpandDashaWindowRequest): Promise<DashaPeriod[]>
  sensitivityWindow(req: SensitivityWindowRequest): Promise<SensitivityWindow>
  wallAt(req: WallAtRequest): Promise<WallAt>
  karakaOrderStability(req: KarakaOrderStabilityRequest): Promise<KarakaOrderStability>
  advancementRange(req: AdvancementRangeRequest): Promise<AdvancementRange>
  karakaDay(req: KarakaDayRequest): Promise<KarakaDay>
  nextKakshyaBindu(req: NextKakshyaBinduRequest): Promise<NextKakshyaBindu>
  /** Library versions of the engine (AppInfo). */
  versions(): EngineVersions
  /** Releases the host; a disposed host rejects every request. */
  dispose(): Promise<void>
}

/** Sends one validated request to wherever the engine runs. */
export type EngineCall = <C extends EngineChannel>(channel: C, req: EngineRequestMap[C]) => Promise<EngineResultMap[C]>

/** An `EngineHost` whose every channel goes through `call`. */
export function engineHostOf(kind: EngineHostKind, call: EngineCall, versions: () => EngineVersions, dispose: () => Promise<void>): EngineHost {
  return {
    kind,
    computeChart: (req) => call('computeChart', req),
    resolveTime: (req) => call('resolveTime', req),
    dayPanchanga: (req) => call('dayPanchanga', req),
    expandDasha: (req) => call('expandDasha', req),
    computeMatch: (req) => call('computeMatch', req),
    transitLedger: (req) => call('transitLedger', req),
    transitSeries: (req) => call('transitSeries', req),
    sunMoonSeries: (req) => call('sunMoonSeries', req),
    panchangaCycle: (req) => call('panchangaCycle', req),
    calendarYear: (req) => call('calendarYear', req),
    transitSignSpans: (req) => call('transitSignSpans', req),
    gocaraAspectSpans: (req) => call('gocaraAspectSpans', req),
    doubleTransitSpans: (req) => call('doubleTransitSpans', req),
    transitContacts: (req) => call('transitContacts', req),
    synodicCycle: (req) => call('synodicCycle', req),
    bhavaLinks: (req) => call('bhavaLinks', req),
    dashaBoundaryEnvelope: (req) => call('dashaBoundaryEnvelope', req),
    expandDashaWindow: (req) => call('expandDashaWindow', req),
    sensitivityWindow: (req) => call('sensitivityWindow', req),
    wallAt: (req) => call('wallAt', req),
    karakaOrderStability: (req) => call('karakaOrderStability', req),
    advancementRange: (req) => call('advancementRange', req),
    karakaDay: (req) => call('karakaDay', req),
    nextKakshyaBindu: (req) => call('nextKakshyaBindu', req),
    versions,
    dispose,
  }
}
