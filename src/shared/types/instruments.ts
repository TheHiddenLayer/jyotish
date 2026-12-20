/**
 * The instrument contracts (docs/spec/redesign/IC.md §2, §4; INSTRUMENTS-PORT §5.2, §5.4): every request and result of
 * the eighteen instrument channels, and the records that fields of existing types carry (`BhaveshaResult`,
 * `VimshopakaDayRange`). Unit file: types/instruments (owner IC; each record is filled by its IR package, IC §3).
 *
 * Conventions (IC §2): `Span` is half-open [start, end) in JD UT; sign numbers are `SignIndex` (0 = Meṣa … 11 = Mīna),
 * house numbers 1…12, instants JD UT, offsets from a birth integer milliseconds. Every request extends
 * `CoalescedRequest`; a chart-scoped request carries the chart's `input` and `settings`, as `TransitLedgerRequest`
 * does. Every record that states a rule carries `source` (a spec section or a classical reference).
 */
import type { CalcSettings, JdUt, PlanetId } from './core'
import type { ChartInput } from './chart'
import type { DashaSystem } from './dashas'
import type { CoalescedRequest } from './ipc'
import type { KarakaCode, KarakasResult } from './jaimini'
import type { KaranaName, MasaInfo, PanchangaSettings } from './panchanga'
import type { Place } from './place'
import type { AyanamsaMode, SunriseDefinition } from './positions'
import type { SensitivityFact } from './sensitivity'
import type { VargaKey } from './vargas'

// ---------------------------------------------------------------------------------------------------
// Shared conventions (INSTRUMENTS-PORT §5.2)
// ---------------------------------------------------------------------------------------------------

/** Half-open [start, end) in JD UT. */
export interface Span { start: JdUt; end: JdUt }

/** Uniform samples; angles in degrees, rates in degrees per day. */
export interface LonPatch { t0: JdUt; stepDays: number; n: number; lon: number[]; speed: number[] }
export interface ElongPatch { t0: JdUt; stepDays: number; n: number; e: number[]; eRate: number[] } // e in [−180, 180)

export interface BodySeries { body: PlanetId; patches: LonPatch[]; maxErrorDeg: number }
/** SU2: the sense of a graha's leg over the series window (IR-SU §4.1, SCOPE C3, C29): `'east'` where the
 *  geocentric elongation rate is positive, `'west'` where it is not; `atStart` at `start`, and at each greatest
 *  elongation in longitude inside (start, end) a turn with the sense from then on (only Mercury and Venus turn). */
export interface ElongSense { atStart: 'east' | 'west'; turns: { jdUt: JdUt; sense: 'east' | 'west' }[] }
/** `sense`: the Moon, Mars, Mercury, Jupiter, Venus and Saturn; null for Rāhu and Ketu. */
export interface ElongationSeries { body: PlanetId; patches: ElongPatch[]; maxErrorDeg: number; sense: ElongSense | null }

export interface SeriesBasis { ayanamsa: AyanamsaMode; nodes: 'mean' | 'true'; topocentric: boolean }

// ---------------------------------------------------------------------------------------------------
// Exact contracts (INSTRUMENTS-PORT §5.4)
// ---------------------------------------------------------------------------------------------------

// GO4 (+SU2) — IPC 'jyotish:transitSeries'
export interface TransitSeriesRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; bodies: PlanetId[]; startJdUt: JdUt; endJdUt: JdUt
  /** SU2: also return elongation-from-Sun samples for these bodies. Under an unknown birth time T1-10 asks over
   *  [unknownTime.window.start, unknownTime.window.end]; its capsule spans the day range of e, IR-SKY §3.9: the range
   *  of the interpolant over the window, widened by maxErrorDeg (R-U). */
  elongation?: boolean
}
export interface TransitSeries {
  start: JdUt; end: JdUt; basis: SeriesBasis
  series: BodySeries[]
  elongation: ElongationSeries[] | null
}

// PA1 — 'jyotish:sunMoonSeries' (calendar basis)
export interface SunMoonSeriesRequest extends CoalescedRequest { place: Place; settings: CalcSettings; startJdUt: JdUt; endJdUt: JdUt }
export interface SunMoonPatch {
  t0: JdUt; stepDays: number; n: number
  sunLon: number[]; sunSpeed: number[]; moonLon: number[]; moonSpeed: number[]
  elong: number[]; elongRate: number[]          // (λ☾ − λ☉) mod 360
  yogaSum: number[]; yogaRate: number[]         // (λ☉ + λ☾) mod 360
  phaseK: number[]; phaseKRate: number[]        // illuminated fraction, per day
}
export interface SunMoonSeries {
  start: JdUt; end: JdUt; calendarAyanamsa: AyanamsaMode; topocentric: boolean
  patches: SunMoonPatch[]; maxErrorDeg: number; maxErrorPhase: number
}

// PA2 + PA4 — 'jyotish:panchangaCycle'
export interface PanchangaCycleRequest extends CoalescedRequest { place: Place; settings: CalcSettings; jdUt: JdUt }
export interface CycleElement { index: number; start: JdUt; end: JdUt; sunrises: JdUt[]; kshaya: boolean; vriddhi: boolean }
export interface CycleRecord {
  start: JdUt; end: JdUt
  // false: a Vedic day meeting [start, end) lacks a sunrise or a next sunrise (IR-PA §2.6); every kshaya and vriddhi is
  // then false
  classified: boolean
  elements: CycleElement[]
}
export interface CycleSunrise {
  jdUt: JdUt
  // the date of the Vedic day this sunrise starts (astro-core §6.4.1 G1); near the polar circles it can be the civil
  // date after the sunrise's own (IR-PA §2.4)
  date: string
  elong: number; moonLon: number; yogaSum: number // calendar basis, at the sunrise
  udaya: { tithi: number; nakshatra: number; yoga: number }
  nearBoundary: string[]                          // same vocabulary as DayPanchanga.flags.nearBoundary
}
export interface PanchangaCycle {
  jdUt: JdUt; calendarAyanamsa: AyanamsaMode; sunriseDefinition: SunriseDefinition
  polarUndefined: boolean                         // some record is not classified (IR-PA §2.6)
  tithi: CycleRecord; nakshatra: CycleRecord; yoga: CycleRecord
  sunrises: CycleSunrise[]                        // every sunrise from the earliest cycle start to the latest end
  newMoons: [JdUt, JdUt]                          // the lunation containing jdUt
  karana: {                                       // PA4: names under panchanga.karana.fixedOrder; the UI never derives one
    fixedOrder: PanchangaSettings['karana']['fixedOrder']
    names: KaranaName[]                           // 60
    vishti: boolean[]                             // 60, exactly 8 true
    fixed: boolean[]                              // 60
  }
}

// PA3 — 'jyotish:calendarYear'
export interface CalendarYearRequest extends CoalescedRequest { place: Place; settings: CalcSettings; year: number } // Caitra of `year`
export interface CalendarMonth extends MasaInfo { start: JdUt; end: JdUt; kshayaFollows: boolean }
export interface CalendarYear {
  start: JdUt; end: JdUt; calendarAyanamsa: AyanamsaMode
  months: CalendarMonth[]
  sankrantis: { jdUt: JdUt; sign: number }[]
  margins: { newMoonJdUt: JdUt; sankrantiJdUt: JdUt; sign: number; hours: number; arcmin: number }[]
  sun: BodySeries
  source: string
}

// GO1 — 'jyotish:transitSignSpans'
export interface TransitSignSpansRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; bodies: PlanetId[]; startJdUt: JdUt; endJdUt: JdUt
}
export interface SignSpan extends Span { sign: number; enteredBy: 'direct' | 'retrograde' | 'open'; leftBy: 'direct' | 'retrograde' | 'open' }
export interface TransitSignSpans { start: JdUt; end: JdUt; basis: SeriesBasis; spans: { body: PlanetId; signs: SignSpan[]; vakra: Span[] }[] }

// GO2 — 'jyotish:gocaraAspectSpans'
export interface GocaraAspectSpansRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; body: 'Ju' | 'Sa'; targetSign: number; startJdUt: JdUt; endJdUt: JdUt
}
export interface GocaraAspectSpans {
  body: 'Ju' | 'Sa'; targetSign: number
  occupy: Span[]; aspect: (Span & { nth: 3 | 5 | 7 | 9 | 10 })[]
  tag: 'modern'; source: string
}

// GO3 — 'jyotish:doubleTransitSpans' (engine calls src/shared/astro/doubleTransit.ts)
export interface DoubleTransitSpansRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; x: number; reference: 'lagna' | 'moon'
  variant: 'x' | 'xOrLordSign'; startJdUt: JdUt; endJdUt: JdUt
}
export interface DoubleTransitSpans { spans: Span[]; variant: 'x' | 'xOrLordSign'; unverified: true; source: string }

// GO5 — 'jyotish:transitContacts'
export interface TransitContactsRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; bodies: PlanetId[]; natalPoints: (PlanetId | 'As')[]
  startJdUt: JdUt; endJdUt: JdUt
}
export interface TransitContact {
  body: PlanetId; point: PlanetId | 'As'; pointLon: number; jdUt: JdUt
  motion: 'direct' | 'retrograde'
  /** Position in the run of alternating contacts (IR-GO §5.2): 1, 2, 3 for Ma–Sa under geocentric positions; the true node up to 9 (IR-GO §5.3). */
  pass: number
}
export interface TransitContacts { contacts: TransitContact[] }

// SU1 — 'jyotish:synodicCycle'
// Under an unknown birth time T1-10 asks at unknownTime.window.start, and again at window.end where the reply's `end`
// falls inside the window; its stationRetro, stationDirect, asta and udaya events inside the window are T1-10's C / R
// change times (R-U). Its maxElongEast and maxElongWest events inside the window are T1-10's lane and chevron change
// times for Mercury and Venus (IR-SU §4 item 4).
export interface SynodicCycleRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings; body: PlanetId; jdUt: JdUt }
export interface SynodicLeg { leg: 'far' | 'near' | null; t0: JdUt; t1: JdUt; e0: number; e1: number; sweep: number; sense: 'east' | 'west' }
export interface SynodicEvent {
  id: string; jdUt: JdUt; e: number; lon: number
  kind: 'conjSup' | 'conjInf' | 'conj' | 'opposition' | 'stationRetro' | 'stationDirect'
      | 'asta' | 'udaya' | 'maxElongEast' | 'maxElongWest'
}
export interface SynodicArc { kind: 'asta' | 'vakra'; t0: JdUt; t1: JdUt; e0: number; e1: number; clipStart: boolean; clipEnd: boolean }
export interface SynodicCycle { body: PlanetId; start: JdUt; end: JdUt; legs: SynodicLeg[]; events: SynodicEvent[]; arcs: SynodicArc[]; legAt: 'far' | 'near' | null; source: string }

// OV1 + OV2 — ChartResult field (computed with the chart; cheap)
export interface BhaveshaHouse {
  h: number; sign: number; lord: PlanetId; lordHouse: number; countFromHouse: number
  ownHouse: boolean; dusthanaFrom: 6 | 8 | 12 | null; occupants: PlanetId[]
}
export interface BhaveshaResult {
  reference: 'lagna' | 'moon'   // 'moon': time unknown and every sign holds over the day (R-N)
  houses: BhaveshaHouse[]                                     // 12
  cycles: {
    // members from the smallest house in the map's direction; sorted by first member (IR-OV §3.3)
    terminals: { members: number[]; kind: 'own' | 'exchange' | 'cycle'; basin: number[] }[]
    terminalOf: number[]                                      // index h − 1 → terminal index
    // per house h (index h − 1): h, f(h), … up to and including the first repeated house (IR-OV §3.2)
    paths: number[][]
  }
  // one per terminal of kind 'exchange', a < b; yogaKey the chart's `parivartana:X-Y` item key, null only without
  // `yogas` (IR-OV §3.4)
  exchanges: { a: number; b: number; yogaKey: string | null }[]
  source: string
}

// DA1 — 'jyotish:bhavaLinks'
export interface BhavaLinksRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings; reference: 'lagna' | 'moon' }
export interface BhavaLinkLord {
  rules: boolean; occupies: boolean; nodeWithLord: boolean
  aspects: boolean; conjunctLx: boolean; aspectsLx: boolean
  rulesDusthanaFromX: 6 | 8 | 12 | null
  reasons: (
    | { kind: 'rules' | 'occupies' | 'nodeWithLord' | 'aspects' | 'conjunctLx' | 'aspectsLx'; text: string; source: string }
    // the rail's mark (IR-DA §5, ruling C5): 'excepted' (BPHS 34.2–7's 8th-lord exceptions), 'disputed' (IR-DA §10
    // Q3: lordship alone, or a 6th or 12th lord in the bhāva that also rules a koṇa from it), null otherwise; the
    // renderer reads it and never parses `source`
    | { kind: 'dusthana'; text: string; source: string; qualifier: 'excepted' | 'disputed' | null }
  )[]
  indirect: { via: PlanetId; kind: string; source: string }[]   // [] until a sourced rule (IR-DA §10 Q5)
}
export interface BhavaLinkX {
  x: number; sign: number; lord: PlanetId; lordSign: number; lordHouse: number; houseFromLagna: number
  occupants: PlanetId[]; fullDrishti: PlanetId[]; partialDrishti: PlanetId[]; sav: number
  matterVarga: { varga: VargaKey; refSign: number; xSign: number; lord: PlanetId; lordSign: number; house: number; source: string } | null
  // only the grahas with a link, CANON order; undefined = no link (IR-DA §2.3)
  lords: Partial<Record<PlanetId, BhavaLinkLord>>
}
export interface BhavaLinks {
  reference: 'lagna' | 'moon'; houses: BhavaLinkX[]
  coLordVariant: string                             // always 'parashariSingle' (IR-DA §2.1)
  source: string
}
// The bhāva kāraka (BPHS 32.31–34) is added only with a sourced table and external vector (§9 R11).

// DA2 — 'jyotish:dashaBoundaryEnvelope'
export interface DashaBoundaryEnvelopeRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; system: DashaSystem; uncertaintySec: number
  depth: 1 | 2 | 3; startJdUt: JdUt; endJdUt: JdUt
}
export interface DashaBoundaryEnvelope {
  system: DashaSystem; uncertaintySec: number
  boundaries: {
    path: number[]                                  // 0-based: the MD's index in `periods`, then child indices (IR-DA §3.2)
    level: number; jdUt: JdUt
    // the least and greatest shift over every integer ms of [−U, U]; ≤ 0 and ≥ 0; the hull of `pieces`, not itself a
    // band when there are several (IR-DA §3.4)
    shiftMinusDays: number; shiftPlusDays: number
    // the shift's [min, max] over each stretch of trial instants on which the counterpart does not jump: ascending,
    // disjoint, pieces[0][0] = shiftMinusDays, the last max shiftPlusDays, one piece holds 0; zero is +0 (IR-DA §3.4)
    pieces: [number, number][]
  }[]
  maxDevDays: number
}

// DA3 — 'jyotish:expandDashaWindow' (returns the existing DashaPeriod shape, nested to depth)
export interface ExpandDashaWindowRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; system: DashaSystem; startJdUt: JdUt; endJdUt: JdUt; depth: number
}

// BT1 — 'jyotish:sensitivityWindow'
export interface SensitivityWindowRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings; windowSec: number } // ≤ 7200
// facts: the chart's facts; `changes` over (−W, W], null beyond 64; `status` the chart's, relative to U (IR-BT §2.2)
export interface SensitivityWindow { windowSec: number; facts: SensitivityFact[] }
// BT5 — 'jyotish:wallAt'
export interface WallAtRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings; ms: number[] } // offsets from t₀
export interface WallAt { wallMs: number[] }   // same function as SensitivityChange.wallMs
// VA2 — field on UnknownTimeResult (unknown birth time only; from the unknown-time Viṃśopaka walk, so no request)
export interface VimshopakaDayRange {
  // n/40, exact (IR-BT §6.1), over unknownTime.window; lo = hi where `vargas.vimshopaka.<S>.<P>` is not listed
  score: { lo: number; hi: number }
  grades: string[]                    // every grade the score takes over the window, in band order
  contributions: { varga: VargaKey; weight: number; vishwa: { lo: number; hi: number } }[]  // the record's order
}

// JA1 — 'jyotish:karakaOrderStability'
export interface KarakaOrderStabilityRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings; windowSec: number }
export interface KarakaSwapEvent {
  atMs: number; jdUt: JdUt
  kind: 'cross' | 'wrap'                                    // 'wrap' iff a participant changes D1 sign at atMs
  grahas: PlanetId[]                                        // the sign-changers and the pairs whose relation changed, CANON order
  // fromRank, toRank: 0-based slot, the index into karakaNames(scheme); tied grahas share it (IR-JA §2.2)
  moves: { graha: PlanetId; fromRank: number; toRank: number }[]
  tiesStarted: PlanetId[][]; tiesEnded: PlanetId[][]        // CANON-ordered groups, in slot order
  before: PlanetId[]; after: PlanetId[]                     // rank order, 7 or 8
}
export interface KarakaOrderStability {
  windowSec: number; scheme: KarakasResult['scheme']
  events: KarakaSwapEvent[]                                 // every change of the kāraka map in (−W, W] that IR-JA §2.3's search finds, no cap
  epsMs: number
}
// JA2 — 'jyotish:advancementRange'
export interface AdvancementRangeRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings; uncertaintySec: number }
export interface AdvancementRange { uncertaintySec: number; byPlanet: Partial<Record<PlanetId, { intervals: [number, number][]; ends: [number, number]; wraps: boolean }>> }
// JA4 — 'jyotish:karakaDay' (called only when the chart has `unknownTime`; a known-time input is INVALID_INPUT)
export interface KarakaDayRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings }
// one per tied holder over the same interval; null on a vacant rank
export interface KarakaDayStretch { planet: PlanetId | null; start: JdUt; end: JdUt; advancement: { lo: number; hi: number } | null }
export interface KarakaDay {
  scheme: KarakasResult['scheme']; window: { start: JdUt; end: JdUt }   // = unknownTime.window
  ranks: { karaka: KarakaCode; stretches: KarakaDayStretch[] }[]       // scheme order; each rank's stretches tile the window
  karakamsha: { start: JdUt; end: JdUt; atmakaraka: PlanetId; d9Sign: number | null }[]  // one entry per AK-group member; d9Sign null on an AK tie
  epsMs: number; source: string                                         // advancement as KarakaAssignment (Rāhu 30 − d)
}

// AV1 — 'jyotish:nextKakshyaBindu'
export interface NextKakshyaBinduRequest extends CoalescedRequest {
  input: ChartInput; settings: CalcSettings; body: PlanetId; jdUt: JdUt
  /** AV1 (IR-AV §2.2): the place the search observes from under topocentric positions; absent or null, the birthplace. Not read under geocentric positions. */
  observer?: Place | null
}
export interface NextKakshyaBindu {
  body: PlanetId; jdUt: JdUt; searchEnd: JdUt
  next: { jdUt: JdUt; sign: number; slot: number; lord: string; motion: 'direct' | 'retrograde' } | null
}
