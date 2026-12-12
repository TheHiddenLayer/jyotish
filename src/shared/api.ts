/**
 * Typed IPC contract for `window.jyotish` (preload → main). Invoke-only: every method is a request/response
 * `ipcRenderer.invoke(channel, request)` ↔ `ipcMain.handle(channel, handler)` pair. DOM-safe, types + constants only.
 *
 * Every response is a `Result<T>` envelope; the main process never lets an exception cross the bridge. Errors carry an
 * `EngineErrorCode` so the UI can react (e.g. TIME_UNRESOLVED → show the ambiguity dialog with `resolveTime`).
 * NOT_IMPLEMENTED remains for a vault action without its host (tests and smoke helpers), in the browser preview's mock,
 * and on each instrument channel until its IR package lands (docs/spec/redesign/IC.md §7); the renderer shows an error's
 * message alone, its code in the details.
 */
import type {
  AdvancementRange,
  AdvancementRangeRequest,
  AppSettings,
  BhavaLinks,
  BhavaLinksRequest,
  CalcSettings,
  CalendarYear,
  CalendarYearRequest,
  ChartFingerprint,
  ChartInput,
  ChartRequestOpts,
  ChartResult,
  ChartSummary,
  CoalescedRequest,
  DashaBoundaryEnvelope,
  DashaBoundaryEnvelopeRequest,
  DashaPeriod,
  DayPanchanga,
  DeepPartial,
  DisplaySettings,
  DoubleTransitSpans,
  DoubleTransitSpansRequest,
  EngineErrorInfo,
  ExpandDashaRequest,
  ExpandDashaWindowRequest,
  ExportLibraryRequest,
  ExportLibraryResult,
  GocaraAspectSpans,
  GocaraAspectSpansRequest,
  ImportLibraryResult,
  JdUt,
  KarakaDay,
  KarakaDayRequest,
  KarakaOrderStability,
  KarakaOrderStabilityRequest,
  LibraryStatus,
  MatchResult,
  NearestPlace,
  NextKakshyaBindu,
  NextKakshyaBinduRequest,
  PanchangaCycle,
  PanchangaCycleRequest,
  PendingDefaultChange,
  Place,
  PlanetId,
  SavedChartFile,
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
  VaultAction,
  WallAt,
  WallAtRequest,
} from './types'

/** Declared in types/ipc.ts (IC §2), so the engine imports no `@shared/api`; re-exported for this file's importers. */
export type { CoalescedRequest } from './types'

/** Result envelope used by every IPC method. */
export type Result<T> = { ok: true; value: T } | { ok: false; error: EngineErrorInfo }

/** IPC channel names (one per method). */
export const IPC = {
  computeChart: 'jyotish:computeChart',
  resolveTime: 'jyotish:resolveTime',
  searchPlaces: 'jyotish:searchPlaces',
  dayPanchanga: 'jyotish:dayPanchanga',
  expandDasha: 'jyotish:expandDasha',
  listCharts: 'jyotish:listCharts',
  saveChart: 'jyotish:saveChart',
  loadChart: 'jyotish:loadChart',
  deleteChart: 'jyotish:deleteChart',
  getSettings: 'jyotish:getSettings',
  saveSettings: 'jyotish:saveSettings',
  getDefaultSettings: 'jyotish:getDefaultSettings',
  getAppInfo: 'jyotish:getAppInfo',
  // plan C2 channels; NOT_IMPLEMENTED until their package lands (owner in brackets)
  libraryStatus: 'jyotish:libraryStatus', // E1 (D32)
  vaultAction: 'jyotish:vaultAction', // E1
  exportLibrary: 'jyotish:exportLibrary', // E1
  importLibrary: 'jyotish:importLibrary', // E1
  nearestPlaces: 'jyotish:nearestPlaces', // E16
  computeMatch: 'jyotish:computeMatch', // E11
  transitLedger: 'jyotish:transitLedger', // E13a
  pendingDefaultChanges: 'jyotish:pendingDefaultChanges', // D21 (implemented: src/main/settingsStore.ts)
  acceptDefaultChanges: 'jyotish:acceptDefaultChanges', // D21 (implemented)
  // Instrument channels (docs/spec/redesign/IC.md §3); NOT_IMPLEMENTED until their IR package lands (owner in brackets)
  transitSeries: 'jyotish:transitSeries', // GO4 + SU2 (IR-SKY)
  sunMoonSeries: 'jyotish:sunMoonSeries', // PA1 (IR-SKY)
  panchangaCycle: 'jyotish:panchangaCycle', // PA2 + PA4 (IR-PA)
  calendarYear: 'jyotish:calendarYear', // PA3 (IR-PA3)
  transitSignSpans: 'jyotish:transitSignSpans', // GO1 (IR-GO)
  gocaraAspectSpans: 'jyotish:gocaraAspectSpans', // GO2 (IR-GO)
  doubleTransitSpans: 'jyotish:doubleTransitSpans', // GO3 (IR-GO)
  transitContacts: 'jyotish:transitContacts', // GO5 (IR-GO)
  synodicCycle: 'jyotish:synodicCycle', // SU1 (IR-SU)
  bhavaLinks: 'jyotish:bhavaLinks', // DA1 (IR-DA)
  dashaBoundaryEnvelope: 'jyotish:dashaBoundaryEnvelope', // DA2 (IR-DA)
  expandDashaWindow: 'jyotish:expandDashaWindow', // DA3 (IR-DA)
  sensitivityWindow: 'jyotish:sensitivityWindow', // BT1 (IR-BT)
  wallAt: 'jyotish:wallAt', // BT5 (IR-BT)
  karakaOrderStability: 'jyotish:karakaOrderStability', // JA1 (IR-JA)
  advancementRange: 'jyotish:advancementRange', // JA2 (IR-JA)
  karakaDay: 'jyotish:karakaDay', // JA4 (IR-JA)
  nextKakshyaBindu: 'jyotish:nextKakshyaBindu', // AV1 (IR-AV)
} as const

export type IpcChannel = (typeof IPC)[keyof typeof IPC]

// ---------------------------------------------------------------------------------------------------
// Request / response payloads
// ---------------------------------------------------------------------------------------------------

/** Longest `coalesceKey` (`CoalescedRequest`, types/ipc.ts), in UTF-16 code units. */
export const COALESCE_KEY_MAX = 64

export interface ComputeChartRequest extends CoalescedRequest {
  input: ChartInput
  /** Full settings snapshot (the renderer holds the merged settings). */
  settings: CalcSettings
  /** Request options (D36); absent = defaults (`sensitivity: true`). */
  opts?: ChartRequestOpts
}

export interface ResolveTimeRequest extends CoalescedRequest {
  input: ChartInput
  settings: CalcSettings
}

export interface SearchPlacesRequest {
  query: string
  /** Maximum number of results (1..100). */
  limit: number
}

export interface DayPanchangaRequest extends CoalescedRequest {
  /** Civil date "YYYY-MM-DD" at the place. */
  date: string
  place: Place
  settings: CalcSettings
  /**
   * An instant ("now"): when present the record is the Hindu day's that contains it (panchanga §15.14
   * `vedicDayPanchanga`), whatever date it is named for, and `date` is not read. Near the polar circles the record of
   * today's civil date need not contain "now" (Tromsø 2027-01-19 before its 11:44 sunrise).
   */
  instant?: JdUt
}

export interface SaveChartRequest {
  /** Omit `id` to create a new chart file; pass an existing id to overwrite it. */
  id?: string
  input: ChartInput
  /** Resolution shown to the user when saving (stored verbatim, astro-core §4.1 step 5). */
  resolved: SavedChartFile['resolved']
  settings: CalcSettings
  /**
   * The chart's key results as computed with `settings` and `resolved` (plan-fixes E17), written into the file; omitted
   * when the results were not computed as the file will say (main/validate/storage.ts `saveChartRequest`).
   */
  fingerprint?: ChartFingerprint
}

/** `vaultAction` (plan E1 item 3). */
export interface VaultActionRequest {
  action: VaultAction
}

/** `importLibrary` (plan E1 item 7): the backup's passphrase when it is encrypted. The file is chosen in a dialog. */
export interface ImportLibraryRequest {
  passphrase?: string
}

/** `nearestPlaces` (plan E16 item 4): the `k` gazetteer places nearest to a point. */
export interface NearestPlacesRequest {
  lat: number
  lon: number
  /** 1..20 */
  k: number
}

/** `computeMatch` (plan E11 item 2): Aṣṭakūṭa matching of two charts, both computed with `settings`. */
export interface ComputeMatchRequest {
  bride: ChartInput
  groom: ChartInput
  settings: CalcSettings
}

/** `transitLedger` (plan E13a): transit events over [startJdUt, endJdUt) against the natal chart of `input`. */
export interface TransitLedgerRequest extends CoalescedRequest {
  input: ChartInput
  settings: CalcSettings
  startJdUt: JdUt
  endJdUt: JdUt
  /** Bodies to follow; absent = all nine grahas. */
  bodies?: PlanetId[]
}

/** `acceptDefaultChanges` (D21): adopt the named pending changes (`PendingDefaultChange.id`); [] = keep current. */
export interface AcceptDefaultChangesRequest {
  ids: string[]
}

export interface AppInfo {
  appVersion: string
  sweVersion: string
  tzdataVersion: string
  electronVersion: string
  nodeVersion: string
  /** Directory that holds the SE data files. */
  ephePath: string
}

/** The API exposed on `window.jyotish` by the preload script. */
export interface JyotishApi {
  /** Full chart computation (engine chart.ts). Fails with TIME_UNRESOLVED if the local time is ambiguous/nonexistent and no offsetChoice is given. */
  computeChart(req: ComputeChartRequest): Promise<Result<ChartResult>>
  /**
   * astro-core §4: resolve the birth moment exactly as `computeChart` does (the engine's `resolveChartTime`); returns
   * status ok | ambiguous | nonexistent with candidates.
   */
  resolveTime(req: ResolveTimeRequest): Promise<Result<TimeResolution>>
  /** Offline place search (GeoNames-derived database). */
  searchPlaces(req: SearchPlacesRequest): Promise<Result<Place[]>>
  /** panchanga §16: panchanga for one civil day at a place. */
  dayPanchanga(req: DayPanchangaRequest): Promise<Result<DayPanchanga>>
  /** dashas §2.4: children of `parent` down to `depth` more levels. Pure, no chart recomputation. */
  expandDasha(req: ExpandDashaRequest): Promise<Result<DashaPeriod[]>>
  listCharts(): Promise<Result<ChartSummary[]>>
  /** Returns the saved file (with its id and timestamps). */
  saveChart(req: SaveChartRequest): Promise<Result<SavedChartFile>>
  loadChart(id: string): Promise<Result<SavedChartFile>>
  deleteChart(id: string): Promise<Result<void>>
  getSettings(): Promise<Result<AppSettings>>
  /** Validates and persists a patch; returns the full merged settings. Invalid keys → INVALID_SETTINGS. */
  saveSettings(patch: { calc?: DeepPartial<CalcSettings>; display?: DeepPartial<DisplaySettings> }): Promise<Result<AppSettings>>
  getDefaultSettings(): Promise<Result<AppSettings>>
  getAppInfo(): Promise<Result<AppInfo>>
  /** D32: what `listCharts` could not show (unreadable files) and the vault state. */
  libraryStatus(): Promise<Result<LibraryStatus>>
  /** plan E1 item 3: retry the Keychain, or start a new library (old files moved aside). */
  vaultAction(req: VaultActionRequest): Promise<Result<LibraryStatus>>
  /** plan E1 item 7: write a backup of the library (save dialog in main). */
  exportLibrary(req: ExportLibraryRequest): Promise<Result<ExportLibraryResult>>
  /** plan E1 item 7: read a backup (open dialog in main). */
  importLibrary(req: ImportLibraryRequest): Promise<Result<ImportLibraryResult>>
  /** plan E16 item 4: nearest gazetteer places to a point. */
  nearestPlaces(req: NearestPlacesRequest): Promise<Result<NearestPlace[]>>
  /** plan E11 item 2: Aṣṭakūṭa matching. */
  computeMatch(req: ComputeMatchRequest): Promise<Result<MatchResult>>
  /** plan E13a: transit ledger and Saturn cycle. */
  transitLedger(req: TransitLedgerRequest): Promise<Result<TransitLedger>>
  /** D21: default changes waiting for the user's answer. */
  pendingDefaultChanges(): Promise<Result<PendingDefaultChange[]>>
  /** D21: adopt the named pending changes (ids from `pendingDefaultChanges`; [] = keep current); returns the settings. */
  acceptDefaultChanges(req: AcceptDefaultChangesRequest): Promise<Result<AppSettings>>
  // Instrument channels (docs/spec/redesign/IC.md §3, §4); each answers NOT_IMPLEMENTED until its IR package lands.
  /** GO4 (+SU2): sampled longitudes (and elongations from the Sun) of the chart's grahas over a window. */
  transitSeries(req: TransitSeriesRequest): Promise<Result<TransitSeries>>
  /** PA1: the Sun and the Moon sampled in the calendar basis at a place. */
  sunMoonSeries(req: SunMoonSeriesRequest): Promise<Result<SunMoonSeries>>
  /** PA2 + PA4: the tithi, nakṣatra and yoga cycles around an instant, with the sunrises and the karaṇa table. */
  panchangaCycle(req: PanchangaCycleRequest): Promise<Result<PanchangaCycle>>
  /** PA3: the lunisolar months of the year that begins with Caitra of `year`. */
  calendarYear(req: CalendarYearRequest): Promise<Result<CalendarYear>>
  /** GO1: each body's sign spans and vakra spans over a window. */
  transitSignSpans(req: TransitSignSpansRequest): Promise<Result<TransitSignSpans>>
  /** GO2: when Jupiter or Saturn occupies or aspects a sign. */
  gocaraAspectSpans(req: GocaraAspectSpansRequest): Promise<Result<GocaraAspectSpans>>
  /** GO3: the double-transit spans of a house. */
  doubleTransitSpans(req: DoubleTransitSpansRequest): Promise<Result<DoubleTransitSpans>>
  /** GO5: when transiting bodies cross natal points. */
  transitContacts(req: TransitContactsRequest): Promise<Result<TransitContacts>>
  /** SU1: a graha's synodic cycle with the Sun around an instant. */
  synodicCycle(req: SynodicCycleRequest): Promise<Result<SynodicCycle>>
  /** DA1: the bhāva link table from the Lagna or the Moon. */
  bhavaLinks(req: BhavaLinksRequest): Promise<Result<BhavaLinks>>
  /** DA2: how far each daśā boundary moves within the birth-time uncertainty. */
  dashaBoundaryEnvelope(req: DashaBoundaryEnvelopeRequest): Promise<Result<DashaBoundaryEnvelope>>
  /** DA3: the daśā periods over a window, nested to `depth`. */
  expandDashaWindow(req: ExpandDashaWindowRequest): Promise<Result<DashaPeriod[]>>
  /** BT1: the sensitivity facts over a window of ±`windowSec`. */
  sensitivityWindow(req: SensitivityWindowRequest): Promise<Result<SensitivityWindow>>
  /** BT5: the birthplace clock's reading at offsets from the birth. */
  wallAt(req: WallAtRequest): Promise<Result<WallAt>>
  /** JA1: where the chara kāraka order changes within ±`windowSec`. */
  karakaOrderStability(req: KarakaOrderStabilityRequest): Promise<Result<KarakaOrderStability>>
  /** JA2: each graha's advancement range within ±`uncertaintySec`. */
  advancementRange(req: AdvancementRangeRequest): Promise<Result<AdvancementRange>>
  /** JA4: the kāraka holders over the day of an unknown birth time. */
  karakaDay(req: KarakaDayRequest): Promise<Result<KarakaDay>>
  /** AV1: a body's next entry into a kakṣyā whose lord gave a bindu. */
  nextKakshyaBindu(req: NextKakshyaBinduRequest): Promise<Result<NextKakshyaBindu>>
}

declare global {
  interface Window {
    jyotish: JyotishApi
  }
}
