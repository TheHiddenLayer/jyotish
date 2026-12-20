# IC: instrument contracts

Status: written by Wave 2A package IC (phase 2A-0; `docs/plan/INSTRUMENTS-PORT.md` §3.3, §5.1–§5.4) before the code
it describes. It is the contract delta of the instrument port: the shared types, the eighteen new IPC channels with
their validation, routing (with the prefetch route of R-R), engine stubs and mocks, the dump keys, the bench cases, the
`'bhavesha'` value of `display.ui.overviewSlot2`, the `'auto'` default of `display.wheel.direction` (ruling I2), the
state fixtures of ruling I7, and BT6 (the trial offset), which IC implements in full. IC's oracle
author writes the oracle twin of BT6 (§11) from this file only. INT folds this file into `docs/ARCHITECTURE.md`
(channels, routing, "Cross-check canonical dump", "Extension registry"), `docs/spec/astro-core.md` (§10, beside the
sensitivity grid of §1.4) and `docs/spec/display.md` (§15) in 2B. Where a rule needs a file outside IC's hub list
(INSTRUMENTS-PORT §3.3), the text says **Request** and §18 gives the file and the exact change. IC's TypeScript side
has landed (2026-12-10), and so has every IR package (2026-12-11). Each §18 item says whether IC or INT applied it
(§18.15 lists what SCOPE ruling 16 ratified) or left it open.

| What | File |
|---|---|
| Shared conventions and every request and result type (§2, §4) | `src/shared/types/instruments.ts` (new), barrel `src/shared/types.ts` |
| `CoalescedRequest` (moved, gains `prefetch`), `ChartRequestOpts.trialOffsetMs` | `src/shared/types/ipc.ts` (re-exported by `src/shared/api.ts`) |
| Optional fields on existing types (§5) | `src/shared/types/{chart,panchanga,dignity,yogas,sensitivity,jaimini,strength,display}.ts` |
| VA2's field on `UnknownTimeResult` (§5) | `src/shared/types/unknownTime.ts` (**Request** §18.4) |
| Channels and API methods (§3) | `src/shared/api.ts`, `src/preload/index.ts`, `src/renderer/src/bridge.ts` (**Request** §18.3) |
| Browser-preview mock (§7.3) | `src/renderer/src/mock/mockApi.ts` |
| Handlers and validators (§6) | `src/main/handlers/engine.ts`, `src/main/validate/engine.ts` |
| Host routing, prefetch route, channel table (§8) | `src/engine-host/{protocol,channels,hostApi}.ts`; `src/main/engineHost.ts` (**Request** §18.1) |
| Engine entry stubs, owned by their IR package after IC merges (§7.2) | `src/engine/{series,panchangaCycle,calendarYear,transitSpans,synodic,bhavesha,bhavaLinks,sensitivityWindow,karakaStability,kakshyaNext}.ts`, `src/engine/dasha/window.ts`; exports in `src/engine/index.ts` |
| BT6 and the bhāveśa seam (§9, §10) | `src/engine/chart.ts` |
| Dump keys (§13) | `src/engine/dumpExt/index.ts` and eleven unit files; `oracle/py/dump_registry.py`; `oracle/dump.py`; `scripts/dump-ts.mjs` (comment); `oracle/compare.py` (docstring) |
| BT6 dump option, oracle twin (§11) | `oracle/dump.py` (+O); `test/integration/dump-runner.ts` (**Request** §18.5) |
| Bench cases (§14) | `scripts/bench-host.mjs` |
| `'bhavesha'` slot value (§15.1) | `src/shared/settings/display.ts`, `src/shared/types/display.ts`; `src/renderer/src/views/Overview.tsx`, `src/renderer/src/components/Inspector.tsx`, `src/renderer/src/model/settingsMeta/display.ts` (**Request** §18.2) |
| `'auto'` wheel direction (§15.2) | `src/shared/settings/display.ts`, `src/shared/types/display.ts`; `src/renderer/src/components/NakshatraWheel.tsx`, `src/renderer/src/model/settingsMeta/display.ts` (**Request** §18.8) |
| State fixtures of ruling I7 (§16) | `test/fixtures/instrument-states.json` |
| Tests (§17) | `test/integration/instrument-contracts.test.ts`, `test/integration/instrument-states.test.ts`, `test/core/trial-offset.test.ts`, `test/core/settings-overview-slot.test.ts`, `test/core/settings-wheel-direction.test.ts`, `test/fixtures/bt6-flips.json`; `oracle/tests/test_trial_offset.py` (+O); by request `test/integration/engine-host.test.ts` (§18.7), `test/integration/dump.test.ts`, `oracle/tests/test_dump_registry.py` and `oracle/tests/test_dashas_ext.py` (§18.6) |

## 1. Scope and the no-change promise

- Every shipped channel answers every request it accepted before exactly as before, with two exceptions. Before IC,
  the shipped validators dropped two keys as unknown; now they read them:
  - `prefetch`, on the shipped coalesced requests (`computeChart`, `resolveTime`, `dayPanchanga`, `transitLedger`),
    routes the request: `prefetch: true` sends it to host B (§8), and a value other than a boolean is INVALID_INPUT at
    `request.prefetch` (§6).
  - `opts.trialOffsetMs`, on `computeChart`, asks for the trial chart (§10). A valid Δ with `sensitivity: false` and a
    known birth time gives the trial chart, where the recorded chart was answered before. Anything else is
    INVALID_INPUT at `request.opts.trialOffsetMs` (§10.1), so `{opts: {trialOffsetMs: 1}}` and
    `{opts: {sensitivity: true, trialOffsetMs: 1}}`, both accepted before, are now refused.

  No shipped caller sends either key, and a request without them is answered as today. The 500-case cross-check stays
  at 0 mismatches, `npm run oracle:sweep` is unchanged, and `bench:host --via-host` stays byte-identical between hosts.
  The new result fields are optional and absent until their IR package lands (§5).
- `'bhavesha'` changes no default (§15.1). `display.wheel.direction` gains `'auto'` and makes it the default
  (§15.2, ruling I2). This changes no computed value. A fresh install draws the nakṣatra wheel in the direction its
  chart style reads, and an existing user whose wheel runs anticlockwise is asked once, through the
  changed-defaults notice (D21).
- Every new channel validates its request. Until its IR package landed, it then answered NOT_IMPLEMENTED (§7); every
  IR package has landed (2026-12-11). An IR package landed by filling in its own engine file (§7.2), its own dump unit
  (§13) and its own oracle function. It edits no file IC owns (INSTRUMENTS-PORT §3.3: the hubs freeze again when IC
  merges; later changes go to INT as requests).
- BT6 is complete in IC: engine, validation, meta echo, dump option, tests and its oracle twin (§10–§12).

## 2. Shared conventions (INSTRUMENTS-PORT §5.2)

`src/shared/types/instruments.ts` holds these declarations verbatim (the elided import path resolves to the unit type
files through the barrel):

```ts
// src/shared/types/instruments.ts (IC)
import type { JdUt, PlanetId, AyanamsaMode, CalcSettings, ChartInput, Place, VargaKey } from './…'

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
```

- `Span` is half-open, `[start, end)`, in JD UT. Sign numbers are `SignIndex` (0 = Meṣa … 11 = Mīna), house numbers
  1…12, instants JD UT (`JdUt`), offsets from a birth in integer milliseconds.
- Every request extends `CoalescedRequest`. Chart-scoped requests take `{input: ChartInput, settings: CalcSettings}`
  (INSTRUMENTS' "chartId"), as `TransitLedgerRequest` does. Every record that states a rule carries `source: string`
  (a spec section or a classical reference) for the rule line. The engine's own test asserts `maxErrorDeg ≤ 0.01`
  before a series is returned.
- `CoalescedRequest` moves from `src/shared/api.ts` to `src/shared/types/ipc.ts`, unchanged except for `prefetch` (§8),
  and `api.ts` re-exports it, so no importer changes. The move lets `types/instruments.ts` and the engine import every
  request type from `@shared/types`; the engine imports nothing from `@shared/api`. INSTRUMENTS-PORT §3.3 puts
  "request types" in `api.ts`; they live in `types/instruments.ts` for this reason, and `api.ts` imports them for
  `JyotishApi`.

## 3. Channels

The IPC key, the `JyotishApi` method, the `EngineHost` method, the `ENGINE_CHANNELS` entry and the engine entry share
one name. The channel string is `jyotish:<name>`. Every channel is `interactive` in `CHANNEL_ROLE` (§8). The last
column is `<what>` in the NOT_IMPLEMENTED message (§7).

| # | Name | Request → value | Id | IR | Engine entry (file: function) | `<what>` |
|---|---|---|---|---|---|---|
| 1 | `transitSeries` | `TransitSeriesRequest` → `TransitSeries` | GO4 (+SU2) | IR-SKY | `src/engine/series.ts`: `transitSeries` | The transit series |
| 2 | `sunMoonSeries` | `SunMoonSeriesRequest` → `SunMoonSeries` | PA1 | IR-SKY | `src/engine/series.ts`: `sunMoonSeries` | The Sun–Moon series |
| 3 | `panchangaCycle` | `PanchangaCycleRequest` → `PanchangaCycle` | PA2 + PA4 | IR-PA | `src/engine/panchangaCycle.ts`: `panchangaCycle` | The pañcāṅga cycle |
| 4 | `calendarYear` | `CalendarYearRequest` → `CalendarYear` | PA3 | IR-PA3 | `src/engine/calendarYear.ts`: `calendarYear` | The calendar year |
| 5 | `transitSignSpans` | `TransitSignSpansRequest` → `TransitSignSpans` | GO1 | IR-GO | `src/engine/transitSpans.ts`: `transitSignSpans` | The transit sign-span search |
| 6 | `gocaraAspectSpans` | `GocaraAspectSpansRequest` → `GocaraAspectSpans` | GO2 | IR-GO | `src/engine/transitSpans.ts`: `gocaraAspectSpans` | The gocara aspect search |
| 7 | `doubleTransitSpans` | `DoubleTransitSpansRequest` → `DoubleTransitSpans` | GO3 | IR-GO | `src/engine/transitSpans.ts`: `doubleTransitSpans` | The double-transit search |
| 8 | `transitContacts` | `TransitContactsRequest` → `TransitContacts` | GO5 | IR-GO | `src/engine/transitSpans.ts`: `transitContacts` | The transit contact search |
| 9 | `synodicCycle` | `SynodicCycleRequest` → `SynodicCycle` | SU1 | IR-SU | `src/engine/synodic.ts`: `synodicCycle` | The synodic cycle |
| 10 | `bhavaLinks` | `BhavaLinksRequest` → `BhavaLinks` | DA1 | IR-DA | `src/engine/bhavaLinks.ts`: `bhavaLinks` | The bhāva link table |
| 11 | `dashaBoundaryEnvelope` | `DashaBoundaryEnvelopeRequest` → `DashaBoundaryEnvelope` | DA2 | IR-DA | `src/engine/dasha/window.ts`: `dashaBoundaryEnvelope` | The daśā boundary envelope |
| 12 | `expandDashaWindow` | `ExpandDashaWindowRequest` → `DashaPeriod[]` (nested to `depth`) | DA3 | IR-DA | `src/engine/dasha/window.ts`: `expandDashaWindow` | Daśā window expansion |
| 13 | `sensitivityWindow` | `SensitivityWindowRequest` → `SensitivityWindow` | BT1 | IR-BT | `src/engine/sensitivityWindow.ts`: `sensitivityWindow` | The sensitivity window |
| 14 | `wallAt` | `WallAtRequest` → `WallAt` | BT5 | IR-BT | `src/engine/sensitivityWindow.ts`: `wallAt` | Wall-clock reading |
| 15 | `karakaOrderStability` | `KarakaOrderStabilityRequest` → `KarakaOrderStability` | JA1 | IR-JA | `src/engine/karakaStability.ts`: `karakaOrderStability` | Kāraka order stability |
| 16 | `advancementRange` | `AdvancementRangeRequest` → `AdvancementRange` | JA2 | IR-JA | `src/engine/karakaStability.ts`: `advancementRange` | The advancement range |
| 17 | `karakaDay` | `KarakaDayRequest` → `KarakaDay` | JA4 | IR-JA | `src/engine/karakaStability.ts`: `karakaDay` | The kāraka day |
| 18 | `nextKakshyaBindu` | `NextKakshyaBinduRequest` → `NextKakshyaBindu` | AV1 | IR-AV | `src/engine/kakshyaNext.ts`: `nextKakshyaBindu` | The next-bindu search |

`JyotishApi` gains one method per row, `<name>(req: <Request>): Promise<Result<<value>>>`, and the preload maps each
to `ipcRenderer.invoke(IPC.<name>, req)`. While an IR package was still to land, the `api.ts` header comment named the
instrument channels among the places where NOT_IMPLEMENTED remained. Every IR package has landed, so the comment names
a vault action without its host and the browser-preview mock (§7.3), and says that each instrument channel answers its
engine entry's value.

The §5.3 requests that are not channels:

| Id | IR | What | Where |
|---|---|---|---|
| GO6, DA4 | IR-SKY | `houseFrom`, `lordRelation` (pure) | `src/shared/astro/houseFrom.ts`, created by IR-SKY, not by IC |
| GO3 (shared part) | IR-GO | double-transit spans (pure) | `src/shared/astro/doubleTransit.ts`, created by IR-GO |
| PA5 | IR-PA | `DayPanchanga.yogaVriddhi` | field (§5) |
| SU3 | IR-SU | `CombustionInfo.orbs` | field (§5) |
| OV1 + OV2 | IR-OV | `ChartResult.bhavesha` | field (§5) and seam (§9) |
| YO1–YO3 | IR-YO | `YogaCondition.refs`, `label`, `fact`; `YogaResultItem.figure` | fields (§5) |
| BT2, VA1 | IR-BT | `SensitivityChange.part`, `SensitivityResult.vargaCells` | fields (§5) |
| VA2 | IR-BT | `UnknownTimeResult.vimshopakaDayRange` | field (§5; **Request** §18.4) |
| JA3 | IR-JA | `KarakasResult.alternates` | field (§5) |
| AV2–AV4 | IR-AV | `AshtakavargaResult.shodhanaTrace`, `bavOffsets`, `bavOffsetsHold` (ruling C92), `kakshyaSource` | fields (§5) |
| AV6 | IR-AV | keys `ashtakavarga.prastara.<C>` and `ashtakavarga.prastara.<P>.<C>.<s>` in `ChartResult.indeterminate` | no type change |

## 4. Exact contracts (INSTRUMENTS-PORT §5.4)

Every request and result interface below is declared verbatim in `src/shared/types/instruments.ts`, together with
`BhaveshaHouse`, `BhaveshaResult` and `VimshopakaDayRange`, comments included. Each `interface <ExistingType> { … }`
line declares a field that §5 adds to the named existing type in its unit file, as an optional field except
`yogaVriddhi` and `orbs`, which became required when they landed (§18.11). `houseFrom` and
`lordRelation` are IR-SKY's functions; IC declares nothing for them. `SynodicEvent.kind` is declared as written here. IR-SU's spec delta fixes the final enum,
and any change to it after IC merges is a `types/instruments.ts` edit by INT (§18.10). IR-SU kept the enum as declared
(IR-SU §2.9); INT's edit made `SynodicLeg.leg` and `SynodicCycle.legAt` null for the Moon, Mars, Jupiter and Saturn,
which have one kind of conjunction (IR-SU §2.6, Request 1). INT added `pieces` to the boundary row of
`DashaBoundaryEnvelope` (IR-DA §12 item 7), so that S18 can draw one caution band per piece (IR-DA §12 item 4), and
widened `TransitContact.pass` to a number (IR-GO R2). IR-SU added `ElongSense` and the required
`ElongationSeries.sense` (§2) under SCOPE C3: SU2 carries the sense of Mercury's and Venus's leg, the sign of the
geocentric elongation rate, over the series window, so that T1-10 can draw them where SU1 refuses (IR-SU §4.1,
IR-SKY §3.5); under SCOPE C29 it carries the sense of the Moon, Mars, Jupiter and Saturn too, by the same rule (they
never turn), and stays null for Rāhu and Ketu. The comments that state an IR package's rule are that package's words (§18.17).

```ts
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

// PA5 — field
interface DayPanchanga { yogaVriddhi: boolean }   // like tithiVriddhi, nakshatraVriddhi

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

// GO6 and DA4 — src/shared/astro/houseFrom.ts (pure; the engine uses the same functions)
export function houseFrom(sign: number, refSign: number): number            // inclusive, 1…12
export function lordRelation(aSign: number, bSign: number): { bFromA: number; aFromB: number }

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

// SU3 — field
interface CombustionInfo { orbs: { direct: number; retrograde: number } | null }  // in `measure`; equal when useRetrogradeOrbs is off; null for Su, Ra, Ke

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
interface ChartResult { bhavesha?: BhaveshaResult }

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

// YO1–YO3 — fields on YogaCondition (and on every cancellation and modifier record)
interface YogaCondition {
  // signs: rāśi (D1) signs for role 'dignity', navāṃśa (D9) signs for role 'navamsha' (IR-YO §2.2, §11 item 6)
  refs?: { grahas: PlanetId[]; houses: number[]; signs: number[]; from: PlanetId | 'As' | null; count: number | null; role: string | null; veto: boolean }
  label?: string      // YO3: the condition in words (yogas §2 grammar)
  fact?: string       // YO3: the evaluated fact in words, e.g. 'Jupiter in house 10 from the Moon'
}
interface YogaResultItem { figure?: { template: string } }   // YO2: family template id per catalog id
// S2 R16 (IR-YO §4.4) — fields present exactly when the item's `applicable` is 'undetermined'. valueVaries: true when
// the condition's `fact`, built from the working moment's fact key, differs between two alternatives of the
// unknown-time window (IR-YO §4.4), which includes every change of `value` and is conservative where yogas §4.1's
// alternatives are; with no window, true for every field except the two fields of a null-valued condition and the
// `passVaries` of a test `always`. passVaries and appliesVaries: as valueVaries, for `pass` and for the check's
// `applies`. Decided over the alternatives, never by sampling.
interface YogaCondition { valueVaries?: boolean; passVaries?: boolean }
interface YogaRuleCheck { appliesVaries?: boolean }

// BT1 — 'jyotish:sensitivityWindow'
export interface SensitivityWindowRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings; windowSec: number } // ≤ 7200
// facts: the chart's facts; `changes` over (−W, W], null beyond 64; `status` the chart's, relative to U (IR-BT §2.2)
export interface SensitivityWindow { windowSec: number; facts: SensitivityFact[] }
// BT2 — field: on `lagna` and VA1 changes under the varga's default method; absent elsewhere (IR-BT §3.1)
interface SensitivityChange { part?: { fromName: string; toName: string } }
// BT5 — 'jyotish:wallAt'
export interface WallAtRequest extends CoalescedRequest { input: ChartInput; settings: CalcSettings; ms: number[] } // offsets from t₀
export interface WallAt { wallMs: number[] }   // same function as SensitivityChange.wallMs
// VA1 — field: per charted varga (chart order) and graha (PLANET_IDS), only cells with a change inside (−U, U]; no cap;
// [] at U = 0 (IR-BT §5.1). Never 'As': the Lagna's varga changes are the `lagna` facts.
interface SensitivityResult { vargaCells?: { varga: VargaKey; body: PlanetId; changes: SensitivityChange[] }[] }
// VA2 — field on UnknownTimeResult (unknown birth time only; from the unknown-time Viṃśopaka walk, so no request)
export interface VimshopakaDayRange {
  // n/40, exact (IR-BT §6.1), over unknownTime.window; lo = hi where `vargas.vimshopaka.<S>.<P>` is not listed
  score: { lo: number; hi: number }
  grades: string[]                    // every grade the score takes over the window, in band order
  contributions: { varga: VargaKey; weight: number; vishwa: { lo: number; hi: number } }[]  // the record's order
}
interface UnknownTimeResult { vimshopakaDayRange?: Record<VimshopakaScheme, Partial<Record<PlanetId, VimshopakaDayRange>>> }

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
// JA3 — field
interface KarakasResult { alternates?: { scheme: KarakasResult['scheme']; assignments: KarakaAssignment[] }[] }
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
// AV2–AV4 — fields on AshtakavargaResult
interface AshtakavargaResult {
  // AV2 (IR-AV §3): per target in SEVEN order, 12 records in sign order; branch ids of §3.2–§3.3; absent when the birth
  // time is unknown (§3.5). `nodes`: the pair's branch and value without the nodes as occupants, where that differs
  // (S §A5 UNVERIFIED; IR-AV §3.4)
  shodhanaTrace?: Record<string, {
    sign: number
    trikona: { branch: string; before: number; after: number }
    ekadhipatya: { branch: string; before: number; after: number; nodes?: { counted: ('Ra' | 'Ke')[]; branch: string; after: number } }
  }[]>
  // AV3 (IR-AV §4): target → contributor → houses: the table in force, houses ascending; rotated by each contributor's
  // sign it is `prastara`
  bavOffsets?: { variant: 'bphs' | 'varahamihira' | 'bphsLiteralText'; table: Record<string, Record<string, number[]>> }
  // AV3 (IR-AV §4.1, ruling C92): true iff every `bavOffsets.table[T][C]` is strictly ascending houses in 1…12 and,
  // turned by C's sign, is exactly `prastara[T][C]`, for every target and contributor. Set wherever `bavOffsets` is;
  // the Kakṣyā Field offers its Stamp only where it is true
  bavOffsetsHold?: boolean
  kakshyaSource?: string   // AV4: the classical sources of the kakṣyā order (IR-AV §5)
}
// AV6 — keys in ChartResult.indeterminate (unknown birth time only): 'ashtakavarga.prastara.<C>' for each contributor
//   C (Su Mo Ma Me Ju Ve Sa As) whose prastāra column can change over unknownTime.window: As when the Lagna takes two
//   signs over the window; a graha C when `bodies.<C>.sign` is listed, up to the known limits of IR-AV §6.3 item 1 (a
//   station within the interpolant's error of a sign boundary; a Moon ingress less than 10 ms before U1). The record
//   key 'ashtakavarga' is listed iff some 'ashtakavarga.*' key is. Per cell (ruling C9, IR-AV §6.5):
//   'ashtakavarga.prastara.<P>.<C>.<s>' (target P of Su–Sa, contributor C, sign s of 0–11, as prastara[P][C][s]) is
//   listed exactly where that cell's bindu differs over the window; 'ashtakavarga.prastara.<C>' is listed iff one of
//   C's cells is.
```

## 5. Fields on existing types

IC declared every field optional, absent until its IR package filled it, so that no existing result changed.
INSTRUMENTS-PORT §5.4 declares `yogaVriddhi` and `orbs` as plain fields, so each became required when it landed
(§18.11). Every IR package has landed; its spec delta and the field's type comment state when an optional field is
set.

| Type (file) | Field | Id |
|---|---|---|
| `DayPanchanga` (`types/panchanga.ts`) | `yogaVriddhi: boolean`, like `tithiVriddhi` and `nakshatraVriddhi` (required since PA5 landed, §18.11) | PA5 |
| `CombustionInfo` (`types/dignity.ts`) | `orbs: { direct: number; retrograde: number } \| null`, in the unit of `measure`; equal when `useRetrogradeOrbs` is off; null for the Sun and the nodes (required since SU3 landed, §18.11) | SU3 |
| `ChartMeta` (`types/chart.ts`) | `trialOffsetMs?: number` (§10) | BT6 |
| `ChartResult` (`types/chart.ts`) | `bhavesha?: BhaveshaResult` | OV1 + OV2 |
| `YogaCondition` (`types/yogas.ts`) | `refs?`, `label?`, `fact?` as in §4. Every cancellation and modifier record is a `YogaRuleCheck` whose `conditions` are `YogaCondition`s, so it gets the fields as well | YO1, YO3 |
| `YogaCondition`, `YogaRuleCheck` (`types/yogas.ts`) | `valueVaries?`, `passVaries?`; `appliesVaries?` as in §4: present exactly when the item is `undetermined`. `valueVaries` is true when the condition's `fact`, built from the working moment's fact key, differs between two alternatives of the unknown-time window, which includes every change of `value` and is conservative where yogas §4.1's alternatives are; `passVaries` and `appliesVaries` likewise for `pass` and `applies`; with no window, true for every field except the two fields of a null-valued condition and the `passVaries` of a test `always` (IR-YO §4.4; §18.17) | S2 R16 |
| `YogaResultItem` (`types/yogas.ts`) | `figure?: { template: string }` | YO2 |
| `SensitivityChange` (`types/sensitivity.ts`) | `part?: { fromName: string; toName: string }` | BT2 |
| `SensitivityResult` (`types/sensitivity.ts`) | `vargaCells?: { varga: VargaKey; body: PlanetId; changes: SensitivityChange[] }[]` (never `'As'`, IR-BT §5.1) | VA1 |
| `UnknownTimeResult` (`types/unknownTime.ts`, **Request** §18.4) | `vimshopakaDayRange?: Record<VimshopakaScheme, Partial<Record<PlanetId, VimshopakaDayRange>>>` | VA2 |
| `UnknownTimeResult` (`types/unknownTime.ts`) | `moonPadas: UnknownTimeAlternative<number>[]` (unknown-time UT-5) and `varas: UnknownTimeAlternative<WeekdayIndex \| null>[]` (UT-5.1, the vāra's day ranges: each Vedic day's from its sunrise, and a span in no Vedic day null from where the previous Vedic day ends, 1 d after its sunrise), required: the engine and the renderer mock fill both; the cross-check dumps them (`moon_padas`, `varas`). Added by INT in Port-C (2026-12-13) for the S12 request (IN-sandhi §10: the day ladder's pāda row and DAY group) | INT |
| `KarakasResult` (`types/jaimini.ts`) | `alternates?: { scheme: KarakasResult['scheme']; assignments: KarakaAssignment[] }[]` | JA3 |
| `AshtakavargaResult` (`types/strength.ts`) | `shodhanaTrace?` (with the ekādhipatya member's `nodes?`, IR-AV §3.4), `bavOffsets?`, `bavOffsetsHold?` (added by IR-AV, ruling C92; IR-AV §4.1), `kakshyaSource?` as in §4 | AV2–AV4 |
| `ChartRequestOpts` (`types/ipc.ts`) | `trialOffsetMs?: number` (§10) | BT6 |
| `CoalescedRequest` (`types/ipc.ts`) | `prefetch?: boolean` (§8) | R-R |
| `DisplaySettings['ui']` (`types/display.ts`) | `overviewSlot2: VargaKey \| 'moon' \| 'bhavesha'` (§15.1) | A8 |

## 6. Validation

Each new channel has a validator in `src/main/validate/engine.ts` named `<name>Request`. It builds its output from the
fields it knows, so unknown keys are dropped, as in every shipped validator. On any failure the request never reaches
an engine host. The error is the shipped validators' for the same field:

- a request field (`place` included) fails with INVALID_INPUT naming its path, `request.<field>: …`;
- an `input` field fails with INVALID_INPUT at `input.<field>: …`, as in `computeChartRequest`;
- `settings` fails with INVALID_SETTINGS, `Invalid settings: …`, which names the settings key and no request path.

Rules shared by every new request:

- `input` passes `chartInput`, `settings` passes `calcSettings`, and `place` passes `place`, as in the shipped
  requests.
- `coalesceKey` is 1…`COALESCE_KEY_MAX` characters (D35). `prefetch` is a boolean: `true` is kept, and `false` is
  dropped because it means the same as absent (§8). Both rules apply to every request that extends
  `CoalescedRequest`, the shipped ones included.
- Each instant (`jdUt`, `startJdUt`, `endJdUt`) is a finite number in [`JD_UT_MIN`, `JD_UT_MAX`]
  (`src/shared/constants/time.ts`).
- A window must have `startJdUt < endJdUt` and `endJdUt − startJdUt ≤ INSTRUMENT_WINDOW_MAX_DAYS`, which is
  `120 × 365.25` days (the shipped ledger's 120 Julian years), exported by `src/main/validate/engine.ts`.
- `bodies` is a list of 1…9 distinct `PlanetId`s, and `body` is one `PlanetId`, unless the table below narrows it.
- No list has a hole. V8's structured clone, which carries every IPC payload, keeps the holes of a sparse array, and
  the shared `list` primitive (`src/main/validate/core.ts`) maps with `Array.prototype.map`, which skips them. So
  each list of the table below (`bodies`, `natalPoints`, `ms`) checks a hole as an `undefined` entry, which fails
  at its index: `[, 'Sa']` gives `request.bodies[0]: expected one of …`. §18.14 asks INT to make `list` itself
  visit every index. That also covers the shipped lists (`transitLedgerRequest.bodies`, `input.tags`, clock
  segments), which IC leaves unchanged (§1).
- An IR package may refuse more in its engine entry, with INVALID_INPUT, and records that in its spec delta. It never
  accepts less than the validator.

| Request | Further fields |
|---|---|
| `transitSeriesRequest` | `bodies`; the window; `elongation`: optional boolean |
| `sunMoonSeriesRequest` | `place`; the window |
| `panchangaCycleRequest` | `place`; `jdUt` |
| `calendarYearRequest` | `place`; `year`: integer 1800…2398, so that the Caitra year lies inside the civil date range 1800-02-01 … 2399-11-30 (astro-core §1.3) |
| `transitSignSpansRequest` | `bodies`; the window |
| `gocaraAspectSpansRequest` | `body`: `'Ju'` or `'Sa'`; `targetSign`: integer 0…11; the window |
| `doubleTransitSpansRequest` | `x`: integer 1…12; `reference`: `'lagna'` or `'moon'`; `variant`: `'x'` or `'xOrLordSign'`; the window |
| `transitContactsRequest` | `bodies`; `natalPoints`: 1…10 distinct values of `'As'` and `PLANET_IDS`; the window |
| `synodicCycleRequest` | `body`; `jdUt` |
| `bhavaLinksRequest` | `reference`: `'lagna'` or `'moon'` |
| `dashaBoundaryEnvelopeRequest` | `system`: `'vimshottari'`, `'yogini'`, `'ashtottari'` or `'chara'`; `uncertaintySec`: integer 0…`UNCERTAINTY_SEC_MAX` = 21600 (the range of U, astro-core §1.4.2), exported by `src/shared/types/ipc.ts` (IR-JA §13 item 10); `depth`: 1, 2 or 3; the window |
| `expandDashaWindowRequest` | `system` as above; the window; `depth`: integer 1…5 (as `expandDasha`) |
| `sensitivityWindowRequest` | `windowSec`: integer 1…`LADDER_WINDOW_SEC_MAX` = 7200, exported by `src/shared/types/ipc.ts` so that BT1's engine entry reads the same bound (IR-BT §14 item 11) |
| `wallAtRequest` | `ms`: 1…512 integers, each in [−7 200 000, 7 200 000] (±2 h, the widest ladder window W) |
| `karakaOrderStabilityRequest` | `windowSec`: integer 1…`LADDER_WINDOW_SEC_MAX` = 7200 |
| `advancementRangeRequest` | `uncertaintySec`: integer 0…`UNCERTAINTY_SEC_MAX` = 21600, the bound JA2's engine entry checks again and reads from `types/ipc.ts` (IR-JA §13 item 10) |
| `karakaDayRequest` | `input.timeKnown` must be `false`; otherwise INVALID_INPUT at `request.input`: "karakaDay needs an unknown birth time" (INSTRUMENTS-PORT §5.4 JA4) |
| `nextKakshyaBinduRequest` | `body`; `jdUt`; `observer` when present and not null, as a place at `request.observer` (null is dropped: like an absent one, the birthplace; IR-AV §14 item 17) |
| `computeChartRequest` (shipped) | `opts.trialOffsetMs` (§10.1) |

The validator does not test `timeKnown` for any other new request. An entry that cannot serve an unknown birth time
refuses it in the engine with INVALID_INPUT, as stated in the IR's spec delta.

## 7. NOT_IMPLEMENTED

Every IR package has landed (2026-12-11), so no channel answers NOT_IMPLEMENTED through IPC: each answers its engine
entry's value (§17). §7.1 and §7.2 record the stub path IC shipped. Nothing constructed `NotImplementedError` once
the last stub was filled in, so INT retired it in Port-C (2026-12-13): `src/engine/notImplemented.ts` and its export
from `src/engine/index.ts` are deleted, with the one test row that built it (`test/integration/main-handlers.test.ts`;
`toErrorInfo`'s mapping of the code `NOT_IMPLEMENTED` stays covered by that test's `ENGINE_ERROR_CODES` loop). The
code itself stays: a vault action without its host answers it (`src/main/storage.ts`), and so does the
browser-preview mock (§7.3).

### 7.1 Through IPC

1. The preload passes the request to main. Main's handler validates it (§6) and stops with INVALID_INPUT on any error.
2. Main sends the request to the host chosen by §8, which runs `CHANNEL_HANDLERS[name](req, ctx)`
   (`src/engine-host/channels.ts`), the same table as the in-process host. The handler calls the engine entry.
3. The stub threw `new NotImplementedError('<what>')` (`src/engine/notImplemented.ts`, since retired): code
   `NOT_IMPLEMENTED`, message `<what> is not available yet`, `<what>` from §3. For example, "The transit series is
   not available yet".
4. The error crossed the host boundary as a `WireError` with its code. Main answered
   `{ok: false, error: {code: 'NOT_IMPLEMENTED', message}}` and did not log it (`QUIET`, `src/main/ipc.ts`).

The in-process host gave the same answer, because it calls the same `CHANNEL_HANDLERS`. Both paths are tested
through `createHandlers` (§17), now with each landed entry's value.

### 7.2 Engine stubs

IC created each engine file named in §3 with its final signature and a body that threw (every body is now filled
in, §7):

```ts
export function transitSeries(_req: TransitSeriesRequest, _opts: { signal?: CancelSignal } = {}): TransitSeries {
  throw new NotImplementedError('The transit series')
}
```

- Every entry has the signature `(req: <Request>, opts?: { signal?: CancelSignal }) => <value>`. It is synchronous,
  like every channel entry (the caller decides which thread blocks). `CancelSignal` is the type in
  `src/engine/transits.ts` (transits §1.4). An entry that runs long polls `opts.signal` and stops with the CANCELLED
  error, as `transitLedger` does. `CHANNEL_HANDLERS` passes `{ signal: ctx.signal }` to every entry. The engine never
  reads `coalesceKey` or `prefetch`.
- `src/engine/index.ts` re-exports the eighteen entries and `chartBhavesha` (§9). `channels.ts` imports them from
  `@engine/index`. An IR package fills in the body and drops the underscores. It never edits `index.ts`,
  `channels.ts` or any other hub.
- Once IC merges, each stub file belongs to the IR package in §3: it is that package's "own new engine file"
  (INSTRUMENTS-PORT §3.3).

### 7.3 Browser-preview mock

`src/renderer/src/mock/mockApi.ts` answers each new method with its existing `notImplemented('<what>')` after the usual
delay: code NOT_IMPLEMENTED, message `<what> is not available in the browser preview`, with `<what>` from §3. The answer
does not change when the IR lands; giving the preview a light computation would be an INT change, and none is planned.
The mock's `computeChart` with `opts.trialOffsetMs` answers NOT_IMPLEMENTED with "A trial chart is not available in the
browser preview". Its light engine cannot shift a chart by milliseconds, and it never returns the recorded chart in
place of a trial chart.

The mock's chart carries AV3 and AV4 as the engine's does (IR-AV §14 item 13): `kakshyaSource` is the engine's text
letter for letter, and `bavOffsets` is the mock's own house table (target in SEVEN order, contributor in Su … Sa, As
order, houses ascending) under the settings' `bavVariant`, so that it rotated by the mock's signs gives the mock's
`prastara`; and `bavOffsetsHold` is IR-AV §4.1's rule over those two and the mock's signs, never a constant (IR-AV §14
item 18), counting each house with GO6's `houseFrom` as the engine's rule does (IR-AV §14 item 19).
`test/ui/mock-api.test.ts` holds the flag true under all three variants, under a known and an unknown birth time, and
the mock's rule (`mockBavOffsetsHold`) false, with the engine's `bavOffsetsHoldOf`, for each fault IR-AV §11 lists in
the prastāra, the table or the signs; on a sign of 12, −1, 1.5 or NaN both throw `houseFrom`'s RangeError (IR-AV §11).
Its `shodhanaTrace` is present under a known birth time and absent under an unknown one: the mock reduces its own BAV
rows by the engine's rules (strength §A4 and §A5, with IR-AV §3's branch ids and §3.4's `nodes` member), and
`test/ui/mock-api.test.ts` holds its trikoṇa and ekādhipatya rows equal to the engine's `trikonaShodhana` and
`ekadhipatyaShodhana`, and the trace equal to the engine's `shodhanaTraceOf`, on the mock's rows, signs and settings
(S10's request, IN-kakshya §12; IR-AV §14 item 13). So the preview's Śodhana stepper steps the mock's trace under a
known time, and its Stamp is offered where the app offers it.

The mock's chart carries `bhavesha` (S17's request; INT, Port-C): `mockBhavesha` (`mock/engineLite.ts`) is IR-OV
§2–§5's rule over the mock's own signs, from the Lagna under a known time; under an unknown time it is counted from
the Candra lagna when the mock lists no `bodies.<P>.sign` key, and absent otherwise (IR-OV §4.1). The mock chart has
no `yogas`, so each exchange's `yogaKey` is null, as the engine's is for a chart without them. §17's test holds it
equal to the engine's `bhaveshaFrom` on the same signs, over sixty charts that reach every kind of terminal and both
unknown-time branches.

## 8. Host routing and the prefetch route (R-R)

- **Roles.** All eighteen channels are `interactive` (host A) in `CHANNEL_ROLE`. Each default-window request is one
  the user waits for, at ≤ 150 ms. The two 120-year calls (GO1 and DA3, ≤ 500 ms) are user zooms, and IK never
  prefetches them (IK §13: `years ≥ 120`). `transitLedger` stays the only `background` channel.
- **Prefetch.** `CoalescedRequest.prefetch?: boolean`. `true` means the request comes from IK's idle prefetcher
  (`run('prefetch')`, IK §13). The pure function `requestRole(channel: EngineChannel, arg: unknown): HostRole` in
  `src/engine-host/protocol.ts` returns `'background'` when `arg` is an object with `prefetch === true`, and
  `CHANNEL_ROLE[channel]` otherwise. Main sends each request to `links[requestRole(channel, req)]` (the `call` of
  `startUtilityEngineHost`, `src/main/engineHost.ts`, **Request** §18.1). A prefetch therefore runs on host B, never
  delays a cold request on host A, and can be cancelled there. Its answer timeout is host B's (`answerTimeoutMs` with
  `HOST_TIMEOUT_MS.background`, 30 s from start). The in-process host ignores `prefetch`.
- **Tested through the real links.** `instrument-contracts.test.ts` starts `startUtilityEngineHost` on in-memory
  utility processes (`memoryFork`, `test/integration/engine-host-harness.ts`) and reads which process each request
  was posted to: with `prefetch: true` host B, without it the channel's role, for `computeChart` and for every
  instrument channel. A revert of the route to `links[CHANNEL_ROLE[channel]]` fails it.
- `expandDasha` and `computeMatch` take no `CoalescedRequest`, so they have no prefetch.
- **Coalescing** stays per host and per channel (`server.ts` unchanged). A prefetch on host B and a view request on host
  A with the same `coalesceKey` never supersede each other. IK's cache keeps one request in flight per key (IK §13).

## 9. The bhāveśa seam

`src/engine/bhavesha.ts` exports
`chartBhavesha(ctx: ChartContext, chart: BaseChart, varying: ReadonlySet<string> | undefined): BhaveshaResult | undefined`.
IC's stub returned `undefined`, so `ChartResult.bhavesha` was absent until IR-OV landed. Now the record is present
from the Lagna for a known birth time, from the Moon for an unknown one when no `bodies.<P>.sign` key is indeterminate,
and absent otherwise (IR-OV §4.1). `applySeams` (`src/engine/chart.ts`) calls it straight after the yogas seam:

```ts
const bhavesha = chartBhavesha(ctx, chart, unknown?.varying(chart))
if (bhavesha !== undefined) chart.bhavesha = bhavesha
```

It comes after the yogas because OV2's `exchanges[].yogaKey` names the `parivartana.*` items. It receives the
unknown-time keys (`varying`) because R-N's Moon reference holds only when every sign holds over the day. Like every
seam it is computed in the trial chart of §10 too. Its cost is part of `computeChart`'s budget (§14 line 5).

## 10. BT6: the trial offset (engine)

INSTRUMENTS-PORT §5.1 (§9 R5): the chart at the recorded instant plus an offset in milliseconds, with every other
input unchanged, and `ChartResult.meta` echoing the offset. `ChartInput` holds whole seconds, but flips lie on a 1 ms
grid (astro-core §1.4.3). With BT6, S12's Sandhi slots show exactly what the ladder rows show at the probe (T-EQ). The
trial chart is a computation, never persisted (INSTRUMENTS T1-06): every other view keeps the recorded time.

### 10.1 Request and errors

`ChartRequestOpts.trialOffsetMs?: number` (`src/shared/types/ipc.ts`) is Δ, an integer number of milliseconds with
|Δ| ≤ `TRIAL_OFFSET_MAX_MS` = 1000 × `UNCERTAINTY_SEC_MAX` = 21 600 000 (exported by `types/ipc.ts` for the validator and the engine; 6 h, the largest birth-time uncertainty U of astro-core §1.4.2). With this
bound every probe position S12 names is valid: ±W ≤ 2 h and ±U. `−0` is read as `0`. The option is valid only with
`opts.sensitivity === false` given explicitly and a known birth time (`input.timeKnown !== false`); an unknown time
has no probe and no trial (unknown-time UT-10.2, INSTRUMENTS-PORT §6.4). Anything else is INVALID_INPUT:

- from the validator, at `request.opts.trialOffsetMs`;
- from the engine, when `computeChart` is called directly: `TimeError('INVALID_INPUT')`.

A trial instant outside the ephemeris range fails as any chart does (DATE_OUT_OF_RANGE). Without `trialOffsetMs`,
nothing in this section applies, and the chart is the one computed today.

### 10.2 Instants

Let R = `resolveChartTime(input, settings)` (unchanged; the chart requires status `ok`) and Δ the offset. The trial
resolution R′ is R with exactly three fields replaced:

| Field | R′ |
|---|---|
| `jdUt` | `R.jdUt + Δ / 86400000`, in IEEE-754 double arithmetic, the quotient first and then the sum. This is exactly `jdAtMs(R.jdUt, Δ)` (astro-core §1.4.3, `src/engine/sensitivity.ts`), the expression that places every sensitivity grid instant |
| `jdTt` | `R.jdTt + Δ / 86400000`, the same expression: ΔT is held at the recorded value |
| `utcIso` | `isoOf(Date.parse(R.utcIso) + Δ)` (`src/engine/time/civil.ts`) when `R.utcIso` is not null, else null |

Every other field of R is kept as recorded: `status`, `offsetMinutes`, `offsetSource`, `deltaTSeconds`, `candidates`,
`gap`, `zone`, `lmtEra`, `tzdataVersion`, `jdConversion`, `historicalAlternatives`, `warnings`, `zoneRules`,
`meanTime`, `ishtakala`, `unpinned`, `birthplaceClock`. The trial chart is
`computeChartAt(chartInput, R′, settings, opts)`, where `chartInput` is the recorded input (for an iṣṭakāla, with the
IK-8 echo, as today). `computeChartAt` reads the clock as in §10.3, so `computeChartForInstant`, which gains an
optional `opts` parameter for the tests of §12, applies the same rule.

### 10.3 What the trial changes and what it keeps

| Read | Recorded chart | Trial chart |
|---|---|---|
| Positions, Lagna, houses, vargas, Vedic day, pañcāṅga limbs, upagrahas, special lagnas, daśā starts, Ṣaḍbala, every seam | at `jdUt` (`jdTt` where read) | at `jdUt′` (`jdTt′`) |
| `geo.dateLineShift`, the k of the civil date at t (astro-core §6.2 Review log 10) | `dateLineShift(R.offsetMinutes, λ)` | the same: R′ keeps `offsetMinutes`, as the sensitivity base keeps the birth's `geo` for every grid instant |
| The vāra's date-line shift (`dayGeo`, unknown-time UT-10.7) | `vedicDayShift` | `fixedOffset`, `lmt`: the recorded k. `zone`: `dateLineShift(F(S′), λ)`, with S′ = `sunriseBefore(jdUt′)` and F the birthplace clock (`effectiveOffsetFn` under `core.time.lmtPolicy`); the recorded k when S′ is null (the shipped rule, evaluated at `jdUt′`). `ishtakala`: IK-3's k, as recorded, when S′ = S (S = `sunriseBefore(R.jdUt)`, so the trial instant lies in the birth's Vedic day); otherwise `dateLineShift(F(S′), λ)`; the recorded k when S′ is null |
| The civil date of panchanga §8 (read only for `vara.civilWeekday` and `differsFromCivil`) | the date of `input.dateTime` | the date of w′ = w0 + wall(Δ) − wall(0), with w0 = `birthWallMs(input, R, settings)` and wall = `wallLabeller(input, R, settings)` (astro-core §1.4.7). This is the birth's wall time moved by Δ and by any change of the birthplace clock between t₀ and t₀ + Δ. When w0 is null the date is the recorded one. At Δ = 0, w′ = w0 |
| Daśā calendar zone (dashas §1.2.2) | `dashaCalendarZone(input, R)` | the same zone, with `birthUtcMs + Δ` when `birthUtcMs` is present. This is the birth's UTC millisecond (`birthUtcMs`, dashas §1.2.2: the UTC instant whose wall reading under the offset used at birth is the entered wall time, or the millisecond of `utcIso` when no wall time was entered, as for an iṣṭakāla) moved by Δ; it is never re-derived from `utcIso′` |
| `ChartResult.sensitivity` | per `opts.sensitivity` | null (`sensitivity: false` is required) |
| `ChartResult.input` | the recorded input | the recorded input, never the trial time |
| `ChartResult.time` | R | R′ |
| `ChartResult.meta.trialOffsetMs` | absent | Δ, present exactly when `opts.trialOffsetMs` was given (0 included) |
| `ChartResult.warnings` | R's warnings, then each module's | R's warnings (recorded), then each module's at `jdUt′` |
| `ChartContext.opts` | `{sensitivity, trialOffsetMs: 0}` | `{sensitivity: false, trialOffsetMs: Δ}` |
| Settings, place, time mode, offset, ayanāṃśa choice | unchanged | unchanged |

The vāra rules in this table are the rules of the sensitivity vāra track (astro-core §1.4.5 "Vāra", `varaDayShift`,
with the birth's own day taking the chart's vāra).

### 10.4 Guarantees and where each is checked

- **Identity.** With Δ = 0 the result is field for field the chart `computeChart` gives with `{sensitivity: false}`,
  plus `meta.trialOffsetMs = 0`. This holds because `x + 0 / 86400000 = x` and `isoOf(Date.parse(utcIso)) = utcIso`.
  Checked by §12 item 4.
- **T-EQ.** Take any fact of astro-core §1.4.1 (the Lagna in each charted varga, the Moon's sign, nakṣatra and pāda,
  and the vāra) and any grid instant k with |k| ≤ `TRIAL_OFFSET_MAX_MS`. The trial chart at Δ = k shows c(k), the
  value of the recorded chart's sensitivity track. In particular, at each change `{atMs, from, to}`, Δ = atMs − 1 shows
  `from` and Δ = atMs shows `to`. Both read the same JD expression, the same `geo` and the same vāra rule. Checked by
  §12 items 3 and 4; item 2 checks the dump's trial option (§11) at the same flips.
- **Never persisted.** Nothing writes a trial chart. A saved chart stays byte-identical through a trial session. In IC
  this holds by construction: IC adds no code that writes a chart, and a trial is only an answer of `computeChart`.
  S12's tests own the check (INSTRUMENTS-PORT §6.4, S12's e2e: the saved chart is byte-identical after the session).
- **Through IPC.** The path S12 uses is main's handler, then `computeChartRequest`, then a host, then
  `CHANNEL_HANDLERS.computeChart`. On it, with either host, a request with `opts {sensitivity: false,
  trialOffsetMs: Δ}` answers `meta.trialOffsetMs = Δ`, `time.jdUt = jdAtMs(R.jdUt, Δ)` and `sensitivity: null`.
  Checked by `instrument-contracts.test.ts` (§17) for Δ ∈ {−1, 0, 3 600 000}. Bench line 1 also fails on an answer
  whose echo differs from the Δ it sent (§14).
- **Budget.** ≤ 15 ms on host A, judged by bench line 1 (§14).

## 11. BT6 in the cross-check dump (the oracle twin)

This section is the complete rule for both dump runners. The oracle author implements it in `oracle/dump.py` from this
text; the TypeScript runner does the same in `test/integration/dump-runner.ts` (**Request** §18.5).

- **Option.** A case may carry `dump_settings.trial_offset_ms`. It must be an integer-valued JSON number:
  - Python: an `int` that is not a `bool`, or a `float` with `is_integer()` true;
  - TypeScript: `Number.isInteger`.
  Its absolute value must be ≤ 21 600 000, and `-0` reads as `0`. Anything else makes the case an error entry
  `{"id", "error"}` on both sides, as a bad `calc` patch does. The option combines freely with `calc` and
  `ashtottari_force`. A case with `dump_settings` is not plain, so it is never in the match leg.
- **Meaning.** The case is dumped exactly as the case with `jd_ut′ = jd_ut + trial_offset_ms / 86400000`, in IEEE-754
  double arithmetic with the quotient first: Python `case["jd_ut"] + v / 86400000` with `v = int(trial_offset_ms)`, and
  TypeScript `jdAtMs(c.jd_ut, v)`. Both quotients are correctly rounded, so both runners get the same double. Every other case
  field is unchanged:
  - `id`;
  - `lat`, `lon`, `alt`;
  - `tz_offset_hours`, so the civil date and the date-line shift are those of `jd_ut′` at that fixed offset, as for any
    case;
  - `delta_t`, so ΔT stays the case's (`swe.set_delta_t_userdef` / `withUserDeltaT`, as today);
  - `dump_settings.calc` and `ashtottari_force`.
  Every section is the shifted case's: the contract keys, `sensitivity-ext` (at the default U) and every extension key.
  The chart's `meta` is not dumped.
- **Why the shifted case.** An instant case has a fixed offset, no zone and no entered wall time. On such a case §10
  differs from the shifted instant in two places only: `jdTt′` rounds differently, by at most an ulp, and the civil
  date can differ within one second after local midnight, because the case's wall time is truncated to the second.
  The dump states the simpler rule, which both runners compute bit for bit. §12 ties it to §10 inside TypeScript.
- **Unchanged.** Cases without the option, the gate's cross-check (its `gen_cases.py` cases carry no `dump_settings`)
  and `npm run oracle:sweep`.

## 12. BT6 evidence: ±1 ms around 20 known flips

**Fixture** `test/fixtures/bt6-flips.json` (IC, generated once and checked by the TypeScript test, so no generator is
committed). The cases are those of `oracle/gen_cases.py 500 --seed 4242`. Each case's chart is computed by the dump path
(`computeChartForInstant` with the case's ΔT fixed), under the default settings with `core.birthTimeUncertaintySec =
3600`. Cases are read in file order, and at most one flip is taken from each. The flip taken is the first change
(facts in §1.4.1 output order, changes in ascending order) whose kind still has quota left. The quotas are Lagna D1 4,
Lagna D9 4, Moon sign 3, Moon nakṣatra 3, Moon pāda 3 and vāra 3, 20 flips in all.

```json
{
  "$comment": "IC §12: 20 sensitivity changes of gen_cases.py 500 --seed 4242 cases at U = 3600 s",
  "flips": [
    {
      "case": { "id": "…", "jd_ut": 0, "lat": 0, "lon": 0, "alt": 0, "tz_offset_hours": 0, "delta_t": 0 },
      "fact": "lagna", "varga": "D9", "atMs": 0, "from": 0, "to": 0
    }
  ]
}
```

`fact` and `varga` are those of `SensitivityFact`, with `varga` null for every Moon fact and for the vāra. `atMs`,
`from` and `to` are those of the `SensitivityChange`: c(atMs − 1) = `from` and c(atMs) = `to`.

**Regenerated 2026-12-14 (Port-C ruling C51).** SE's slow rise and set search at every latitude (astro-core §6.2)
moves each sunrise by up to a few ms, and with it each vāra flip: R0023 2271590 → 2271589, R0026 2415809 → 2415812 and
R0043 1475328 → 1475322 ms. The selection run again by the rule above takes the same 20 cases, facts, `from` and `to`.
The oracle's selection (`test_fixture_is_the_oracle_selection`) and its ±1 ms dumps read the new instants once its
rise and set searches take the same bit (`astro._se_event`, `panchanga._rise_set`); with the bit added, all seven
tests of `test_trial_offset.py` pass on this fixture.

**Trial cases.** Each flip gives three cases, one for each d ∈ {−1, 0, +1}:
`{...case, "id": "<case.id>@<atMs + d>", "dump_settings": {"trial_offset_ms": atMs + d}}`. That makes 60 cases.

**Reading a fact from a dump entry.**

| Fact | Path |
|---|---|
| Lagna in varga V | `vargas[V]["As"]` |
| Moon sign | `vargas["D1"]["Mo"]` |
| Moon nakṣatra | `nakshatra["Mo"]["index"]` |
| Moon pāda | `4 × nakshatra["Mo"]["index"] + nakshatra["Mo"]["pada"] − 1` (the pāda index 0…107) |
| Vāra | `panchanga["vara"]` |

**Expected values.** At d = −1 the fact reads `from`; at d = 0 and at d = +1 it reads `to`. A flip whose next change
falls at atMs + 1 is not taken into the fixture.

**TypeScript, `test/core/trial-offset.test.ts` (IC):**

1. The fixture is the engine's: each flip is a change in its case's sensitivity at U = 3600 s, with the same `atMs`,
   `from` and `to`.
2. The 60 cases go through the dump runner, and the readers give `from`, `to`, `to`.
3. The same cases go through §10, using `computeChartAt` with the case's synthetic input and resolution and
   `opts {sensitivity: false, trialOffsetMs: atMs + d}`. The facts are the same. The chart equals the shifted instant
   chart computed with `{sensitivity: false}` in every field except `input`, `time`, `meta` and `strength`. `strength`
   must agree within 1e-9, because it reads `jdTt′`, which the two paths round differently by an ulp. The test also
   asserts that no trial instant of the fixture lies within one second after local midnight, the only place where the
   civil weekday of the two paths could differ (§11).
4. Clock-mode inputs go through `computeChart`:
   - the reference chart, CHART1 (`zone`), whose input the test reads from `test/fixtures/instrument-states.json`
     (§16);
   - the e2e natal chart (`zone`; Chennai, 1980-03-15 06:45, `test/e2e/steps/new-chart.mjs`);
   - a birth 20 minutes before a DST change (Europe/London, 1990-03-25 00:40 GMT);
   - an LMT chart;
   - an iṣṭakāla chart;
   - two Pacific/Apia charts around the skipped Friday 2011-12-30, a `zone` chart of 2011-12-31 and an iṣṭakāla of
     2011-12-29, which test the vāra's k.
   On each: T-EQ at every listed change of the recorded chart's sensitivity, identity at Δ = 0, `time.utcIso′`, the
   meta echo, `input` unchanged, `sensitivity` null, and the civil date when Δ crosses local midnight. Within ±6 h,
   the birthplace clock passes local midnight for every input but the e2e natal chart (06:45, so its window runs
   from 00:45 to 12:45), and the test asserts which inputs pass it.

   The daśā calendar zone (§10.3) is read only under `dasha.dasha.yearLength: 'calendarYear'`, so the test runs that
   setting on the reference chart and on the London chart. At Δ = 0 it checks identity. For Δ = ±3 600 000 it compares
   the trial chart's `dashas` with those of the chart entered at the shifted wall time: the birthplace clock's reading
   of the recorded UTC instant u0 plus Δ (`DateTime.fromMillis(u0 + Δ, {zone})`, luxon), entered in whole seconds.
   - Exactly: each tree's `calendarZone` has `birthUtcMs` = u0 + Δ and equals the entered chart's, and so every Chara
     mahādaśā end, a whole-year anniversary of the birth on that clock, is the same JD bit for bit.
   - Every other field within 2 s. The trial holds ΔT at the recorded value and sets `jdUt′` by §10.2, so its instant
     differs from the entered chart's by a few ulps of the JD and by ΔT's drift over Δ, about 1e-9 d each. A
     Moon-seeded daśā multiplies that by up to about 9 000 in its boundaries (the Moon crosses a nakṣatra in 0.87 to
     1.13 days, and a first lord rules up to 21 years), which gives about 2e-5 d.

   Without the `birthUtcMs + Δ` of §10.3, a calendar-year trial whose |Δ| exceeds 2 000 ms throws INVALID_INPUT
   (`MAX_UT1_UTC_MS`, `src/engine/dasha/calendarYear.ts`), and this check fails.
5. Validation: a non-integer Δ, |Δ| > 21 600 000, a missing `sensitivity: false`, and an unknown birth time each give
   INVALID_INPUT, both through the validator and from the engine.

**Oracle (+O), `oracle/tests/test_trial_offset.py`:**

1. `dump.py` on the 60 cases: the readers give `from`, `to`, `to` against the fixture. This is the cross-check at ±1 ms
   of INSTRUMENTS-PORT §5.1, and it runs in the gate's oracle lane.
2. Each trial case equals `dump.py` of the plain case with `jd_ut` shifted as in §11.
3. `trial_offset_ms` 0 gives the plain case's dump.
4. `true`, `1.5`, `"1"` and `21600001` each give an error entry.

**Evidence (IC, recorded at merge, not committed).** `scripts/dump-ts.mjs` and `oracle/dump.py` run over the 60
cases, and `oracle/compare.py` (without `--require-match-pairs`, since trial cases have no match leg) must report 0
mismatches.

## 13. Dump keys

Eleven keys are registered on both sides, appended after `panchanga-birth-ext` in this order (`DUMP_EXT_KEYS`,
`EXT_KEYS`, `KEY_ORDER`):

| Key | Ids | IR | TypeScript unit (`src/engine/dumpExt/`) | Oracle (`EXTERNAL`) |
|---|---|---|---|---|
| `series-ext` | GO4 (+SU2), PA1 | IR-SKY | `series.ts`: `seriesExtDump` | `("series", "series_ext")` |
| `panchanga-cycle-ext` | PA2 + PA4, PA5 | IR-PA | `panchangaCycle.ts`: `panchangaCycleExtDump` | `("panchanga_cycle", "panchanga_cycle_ext")` |
| `calendar-year-ext` | PA3 | IR-PA3 | `calendarYear.ts`: `calendarYearExtDump` | `("calendar_year", "calendar_year_ext")` |
| `transit-spans-ext` | GO1, GO2, GO3, GO5 | IR-GO | `transitSpans.ts`: `transitSpansExtDump` | `("transit_spans", "transit_spans_ext")` |
| `synodic-ext` | SU1 | IR-SU | `synodic.ts`: `synodicExtDump` | `("synodic", "synodic_ext")` |
| `bhavesha-ext` | OV1 + OV2 | IR-OV | `bhavesha.ts`: `bhaveshaExtDump` | `("bhavesha", "bhavesha_ext")` |
| `bhava-links-ext` | DA1 | IR-DA | `bhavaLinks.ts`: `bhavaLinksExtDump` | `("bhava_links", "bhava_links_ext")` |
| `dasha-window-ext` | DA2, DA3 | IR-DA | `dashaWindow.ts`: `dashaWindowExtDump` | `("dasha_window", "dasha_window_ext")` |
| `sensitivity-window-ext` | BT1, BT2, VA1, VA2 | IR-BT | `sensitivityWindow.ts`: `sensitivityWindowExtDump` | `("sensitivity", "sensitivity_window_ext")` |
| `karaka-stability-ext` | JA1, JA2, JA3, JA4 | IR-JA | `karakaStability.ts`: `karakaStabilityExtDump` | `("karaka_stability", "karaka_stability_ext")` |
| `av-trace-ext` | AV1–AV4 | IR-AV | `avTrace.ts`: `avTraceExtDump` | `("strength", "av_trace_ext")` |

Two shipped sections gain fields, and they need no registration: `yogas-ext` (YO1–YO3, by IR-YO in
`dumpExt/yogas.ts` and `yogas.py` `yogas_ext`) and `graha-ext` (SU3 orbs, by IR-SU in `dumpExt/graha.ts` and
`dignity.py` `graha_ext`).

The table also covers ruling I3: every golden of S9–S18 comes from one of these keys or from a shipped section.

- VA2 and JA4 are unknown-time records. Their owners compute them for the case's civil day treated as an unknown-time
  birth, as `unknown-ext` does.
- BT5 is not dumped: a dump case's clock is one fixed offset, so its reading is `birthWallMs + k`. BT5 is unit-tested on
  both sides (IR-BT §12 Q7), as AC §1.4.10 does for the wall labels.
- AV6 is compared by `unknown-ext` (UT-12): its `ashtakavarga.prastara.<C>` keys and its cell keys
  `ashtakavarga.prastara.<P>.<C>.<s>` (IR-AV §9, §12 Q10), which both twins list and the dump's state-walk family
  admits since the C9 barrier (Port-C ruling C53).
- Every key has landed on both sides (2026-12-11). BT1 and BT5 are in `src/engine/sensitivityWindow.ts`, BT2 and VA1
  in `src/engine/sensitivity.ts`, and VA2 in `src/engine/unknownTime.ts`; the dump key of all four dumped ids is
  `sensitivity-window-ext` (IR-BT §14 item 3).
- The fields of each section are the IR's: its spec delta carries the ARCHITECTURE "Extension: <key>" text.

**Omitted until landed.** This keeps the gate unchanged while a key has no implementation, without a null that the
gate's `null_sections` rule would count. It works the same way on both sides.

- *TypeScript.* A new key's unit has the type `(ctx: DumpExtContext) => DumpXExt | null | undefined`. IC's empty unit
  returns `undefined` and declares `DumpXExt` as `Record<string, never>`, which the IR replaces with the section's
  type. `dumpExtSections` leaves a key out of a case's dump when its unit returns `undefined`. `null` keeps today's
  meaning: the section threw, or its contract gives null. The fourteen shipped keys cannot return `undefined` (their
  types forbid it), so `CanonicalDump` declares only the eleven new keys optional.
- *Oracle.* `dump_registry.OMIT_UNTIL_LANDED` lists the eleven keys. When `_resolve` finds no function for such a key,
  `dump_case` leaves the key out and prints one note per run: `'<key>' not landed -> omitted`. A shipped key without a
  function stays null with today's note. A landed function that raises gives null, as today.
- *Consequences.*
  - A key not landed on either side is absent from both dumps. `compare.py` compares nothing there and `null_sections`
    does not fire, so the gate is unchanged.
  - A key landed on one side only shows as "missing in A/B" mismatches. An IR package therefore merges with both sides
    landed, which is its INSTRUMENTS-PORT §7.1 condition: 500 cases, 0 mismatches, its key included.
  - A key is all-or-nothing within a dump: present in every case or in none. The registry tests assert this, and each
    IR's own tests assert that its key is present (**Request** §18.6).
- `compare.py` changes only its docstring: its `TOLERANCE` hook already looks up the owning module through `EXTERNAL`,
  so its code needs no change. The docstring says that a key of `OMIT_UNTIL_LANDED` is left out of both dumps until
  landed, so it compares nothing there (and that a key landed on one side only is "missing in A" or "missing in B"),
  and that a case carrying `dump_settings` (a calc patch, or the BT6 trial offset of §11) is not plain and adds no pair
  to the match leg, so the ±1 ms trial cases of §12 are compared without `--require-match-pairs`. `compare.py` is on
  INSTRUMENTS-PORT §3.3's hub list, so this needs no request.
- `scripts/dump-ts.mjs` changes only its header comment: an instrument key that has not landed is left out without a
  note. Only `oracle/dump.py` prints a note, once per run.

## 14. Bench cases (`scripts/bench-host.mjs`)

The instrument budgets of INSTRUMENTS-PORT §5.4 are added to the default run. Each line's figure is the p95 of host
latency as main sees it (request accepted → value decoded), the D36 measure. A line runs `--rounds` requests
(default 100), except lines 11 and 19, which run 20. t₀ is the bench natal chart's `time.jdUt`; "36 months" is
[t₀, t₀ + 1095.75 d).

| # | Line | Request | Host | Budget | Judged |
|---|---|---|---|---|---|
| 1 | BT6 trial chart | `computeChart`, `opts {sensitivity: false, trialOffsetMs: Δ}`, Δ cycling through −3 600 000, −1, 1, 3 600 000; an answer whose `meta.trialOffsetMs` is not the Δ sent is an error of the line | A | ≤ 15 ms | IC, from IC's merge |
| 2 | Strands ledger | `transitLedger`, 36 months, all nine grahas | B | ≤ 150 ms | recorded until S14 merges |
| 3 | Day pañcāṅga | `dayPanchanga`, one day (the bench's existing request, sent again) | A | ≤ 150 ms | recorded until S15 merges |
| 4 | PD row | `expandDasha`, one level down (the bench's existing request, sent again) | A | ≤ 15 ms a call | recorded until S18 merges |
| 5 | Chart without sensitivity | `computeChart`, `sensitivity: false` | A | ≤ 15 ms | already judged (D36); listed for S16 |
| 6 | GO4 | `transitSeries`, all nine, 36 months, `elongation: true` | A | ≤ 150 ms | on landing |
| 7 | PA1 | `sunMoonSeries`, the natal place, [t₀ − 45 d, t₀ + 45 d) | A | ≤ 150 ms | on landing |
| 8 | PA2 + PA4 | `panchangaCycle`, the natal place, `jdUt` t₀ | A | ≤ 150 ms | on landing |
| 9 | PA3 | `calendarYear`, the natal place, the civil year of t₀ | A | ≤ 150 ms | on landing |
| 10 | GO1 | `transitSignSpans`, Sa Ju Ra Ke, 36 months | A | ≤ 150 ms | on landing |
| 11 | GO1, 120 y | `transitSignSpans`, Ma Ju Sa Ra Ke, [t₀, t₀ + 120 × 365.25 d) | A | ≤ 500 ms | on landing |
| 12 | GO2 | `gocaraAspectSpans`, `Sa`, `targetSign` the natal Moon sign, 36 months | A | ≤ 150 ms | on landing |
| 13 | GO3 | `doubleTransitSpans`, x 7, `lagna`, variant `x`, 36 months | A | ≤ 150 ms | on landing |
| 14 | GO5 | `transitContacts`, Sa Ju Ra Ke against As and the nine, 36 months | A | ≤ 150 ms | on landing |
| 15 | SU1 | `synodicCycle` at t₀, each of Ma Me Ju Ve Sa in turn | A | ≤ 150 ms | on landing |
| 16 | DA1 | `bhavaLinks`, `lagna` | A | ≤ 150 ms | on landing |
| 17 | DA2 | `dashaBoundaryEnvelope`, Viṃśottarī, U 300 s, depth 3, the mahādaśā containing t₀ | A | ≤ 150 ms | on landing |
| 18 | DA3 | `expandDashaWindow`, Viṃśottarī, the same window, depth 3 | A | ≤ 150 ms | on landing |
| 19 | DA3, 120 y | `expandDashaWindow`, Viṃśottarī, [t₀, t₀ + 120 × 365.25 d), depth 3 | A | ≤ 500 ms | on landing |
| 20 | BT1 | `sensitivityWindow`, `windowSec` 3600 (W = 60 min) | A | ≤ 150 ms | on landing |
| 21 | BT5 | `wallAt`, `ms` = 30 000·k for k = −120 … 120 | A | ≤ 150 ms | on landing |
| 22 | JA1 | `karakaOrderStability`, `windowSec` 3600 | A | ≤ 150 ms | on landing |
| 23 | JA2 | `advancementRange`, `uncertaintySec` 300 | A | ≤ 150 ms | on landing |
| 24 | JA4 | `karakaDay`, the natal input with `timeKnown: false` | A | ≤ 150 ms | on landing |
| 25 | AV1 | `nextKakshyaBindu`, `Sa` at t₀ | A | ≤ 150 ms | on landing |

- "On landing": while the channel answers NOT_IMPLEMENTED, the line prints `pending (NOT_IMPLEMENTED)`, which is never
  a pass and never a failure. From the first value it answers, the line is judged, and a miss exits 1. So the IR
  package that lands the channel enforces its budget without editing the bench.
- "Recorded until X merges": the line prints its figure as `REC` and never fails. INT marks it judged when X merges,
  as the owner's request, by changing one flag: the line's `mode: 'recorded'` becomes `'judged'`. Lines 3 and 4
  therefore send the bench's existing requests again as lines of their own, with `--rounds` requests each, rather
  than reading the bench's earlier day-pañcāṅga and daśā-expansion phases.
- Any other answer fails the line: an error other than NOT_IMPLEMENTED, an INVALID_INPUT from IC's own validators
  included.
- `--via-host` is unchanged.

## 15. Display settings

### 15.1 `ui.overviewSlot2 = 'bhavesha'` (INSTRUMENTS §1.13 A8)

- **Type and schema.** `DisplaySettings['ui']['overviewSlot2']` becomes `VargaKey | 'moon' | 'bhavesha'`, and the schema
  becomes `e(...ALL_VARGA_KEYS, 'moon', 'bhavesha')`. The default stays `'D9'`.
- **Who uses it.** S17 draws the Bhāveśa web in that slot. S8 labels the option (`Bhāveśa Web`,
  INSTRUMENTS-PORT §8; Port-C ruling C69: a settings select shows option names only, and a colon reads as a note). Until S17 lands, the Overview reads a stored `'bhavesha'` as D9, as it reads `'moon'`
  (**Request** §18.2: the guards that keep the renderer compiling).
- **D21.** The change adds an enum value and leaves the default as it is. So it needs no `UPGRADES` entry, no
  `DEFAULT_CHANGES` entry, no `REMOVED` entry and no epoch change.
- **Epoch-0 upgrade test** (`test/core/settings-overview-slot.test.ts`):
  1. Every `test/fixtures/settings-epoch0-*.json` loads through the settings store with 0 issues. Its
     `display.ui.overviewSlot2` is `'D9'` (the epoch-1 `ui` group's default), and no pending default change has the
     key `ui.overviewSlot2`.
  2. A current-epoch file with `'bhavesha'` loads with 0 issues and keeps it, and
     `saveSettings({display: {ui: {overviewSlot2: 'bhavesha'}}})` round-trips.
  3. `'moon'` and every value of `ALL_VARGA_KEYS` still load unchanged. `'Bhavesha'` is an issue, and the default is
     used.
  4. `DEFAULT_DISPLAY_SETTINGS.ui.overviewSlot2` is `'D9'`. The display unit's `UPGRADES` and `REMOVED` are
     unchanged, and its `DEFAULT_CHANGES` holds no entry for `ui.overviewSlot2` (its one entry is §15.2's).

### 15.2 `wheel.direction = 'auto'` (ruling I2)

- **Type and schema.** `DisplaySettings['wheel']['direction']` becomes `'auto' | 'anticlockwise' | 'clockwise'`, the
  schema `e('auto', 'anticlockwise', 'clockwise')`, and the default `'auto'`.
- **Meaning.** `'auto'` follows `display.chartStyle`: South Indian clockwise, North and East Indian anticlockwise, the
  direction in which each style's chart runs. An explicit `'anticlockwise'` or `'clockwise'` wins. One function
  resolves the setting: `resolveDirection(style, setting)` in
  `src/renderer/src/instruments/kit/frames.ts` (IK §2). Every reader draws with its result and never with the stored
  value. The type enforces this, because `wheelTheta`, `wheelPoint`, `sunTheta` and `countTheta` take a
  `WheelDirection`, which excludes `'auto'`.
- **Source.** PVR-TB (the key of astro-core §4.1.1: P. V. R. Narasimha Rao, *Vedic Astrology: An Integrated
  Approach*, Sagar 2000, re-issued by the author as a free PDF in 2010), §1.3.4 "Chakras (charts)", Figure 1 "Indian
  Chart Styles" (printed p. 9). The figure draws one rāśi chart in the three formats:
  - South Indian: Pi, Ar, Ta, Ge along the top row from left to right, then Cn and Le down the right side, Vi at the
    bottom right, Li, Sc and Sg along the bottom from right to left, and Cp and Aq up the left side: clockwise.
  - North Indian: the 1st house is the top diamond, the 2nd the top-left triangle, the 3rd the left-upper triangle,
    the 4th the left diamond, the 7th the bottom diamond and the 10th the right diamond: anticlockwise. Each house
    holds the next sign, so the signs also run anticlockwise.
  - East Indian: Ar in the top-middle cell, Ta and Ge in the top-left corner, Cn in the middle-left cell, Li in the
    bottom-middle cell and Cp in the middle-right cell: anticlockwise.

  How checked: page 21 of the author's PDF (printed p. 9; the file that astro-core's PVR-TB and dashas' PVR rows
  cite) was rendered and the figure read, 2026-12-10. The text on pp. 8–10 names the three formats and says that the
  South and East Indian charts fix the signs and the North Indian chart fixes the houses. The text does not name the
  direction; it is read from the figure. WIKI-K (display §0) agrees in all three styles. display §3 still cites
  WIKI-K alone for this key. When INT folds this section into display §3 (§18.13), the row cites PVR-TB Figure 1,
  and display §0 gains a PVR-TB row.
- **Readers.** The nakṣatra wheel: `NakshatraWheel.tsx` reads
  `resolveDirection(display.chartStyle, display.wheel.direction)` (in a `useMemo`, so the React compiler keeps the
  memoized layouts that depend on it). Every circular instrument (S10, S15, S16, S17) reads it through IK's
  frames. Settings offers `'auto'` first, labelled `Follow the chart style`
  (`settingsMeta/display.ts`). Both renderer lines are **Request** §18.8.
- **What changes on screen.** The angle mapping of display §9.5 is unchanged; it takes the resolved direction. On a
  fresh install, and after an existing user adopts the change, the wheel beside a South Indian chart (the default
  style) turns clockwise. Beside a North or East Indian chart it stays anticlockwise. Settings' `Nakṣatra wheel
  direction` row offers `Follow the chart style` first, shows it on a fresh install, and has the new help. The
  changed-defaults notice of an epoch-0 settings file on `'anticlockwise'` gains this change as one more item (the
  e2e's epoch-0 file: `6 default settings have changed`, where it read 5). No computed value changes. These are the
  only visible changes of IC, in a phase that otherwise changes nothing on screen (INSTRUMENTS-PORT §7.1: "0
  behaviour change"). Ruling I2 asks for them; the orchestrator records them as an accepted exception before IC
  merges (§18.15).
- **D21.** The default change is declared at `CURRENT_DEFAULTS_EPOCH` (1, which has not shipped; INT owns any later
  bump):

  ```ts
  {
    key: 'wheel.direction', from: 'anticlockwise', to: 'auto', epoch: 1,
    rationale: 'The nakṣatra wheel now turns the way your chart style reads: clockwise beside South Indian charts, ' +
      'anticlockwise beside North and East Indian charts. Your wheel stays anticlockwise until you adopt this.',
    source: 'display §3 (wheel.direction); P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, ' +
      'section 1.3.4, Figure 1 "Indian Chart Styles"',
  }
  ```

  A stored value is never rewritten. A settings file of epoch 0 whose value is `'anticlockwise'` has the change
  pending, so the changed-defaults notice asks once:
  `Nakṣatra wheel direction — “Anticlockwise” becomes “Follow the chart style”.` A stored `'clockwise'` is not
  offered the change. The notice's Technical details name the published source in full,
  `P. V. R. Narasimha Rao, Vedic Astrology: An Integrated Approach, section 1.3.4, Figure 1 “Indian Chart Styles”`,
  and leave out the spec section. The app cites the textbook by section everywhere
  (`src/renderer/src/model/sourceNames.ts`, `PVR_VA`), and this entry adds the figure.
- **Tests** (`test/core/settings-wheel-direction.test.ts`):
  1. The default is `'auto'`. The schema loads each of the three values with 0 issues. `'Auto'` is an issue, and the
     default is used.
  2. `DEFAULT_CHANGES` holds the entry above. The epoch-0 fixtures `settings-epoch0-defaults.json`,
     `settings-epoch0-custom.json` and `settings-epoch0-theme.json` (each `'anticlockwise'`) have it pending. A
     stored `'clockwise'` does not. A fresh install has nothing pending. Adopting gives `'auto'`, and Keep current
     keeps `'anticlockwise'`.
  3. `resolveDirection` maps South with `'auto'` to clockwise, and North and East with `'auto'` to anticlockwise. An
     explicit value wins in every style.
  4. Settings labels `'auto'` `Follow the chart style`. The notice sentence and its Technical details read as above.
  5. In `src/renderer/src`, every line that reads `display.wheel.direction` passes it to `resolveDirection`, with
     `display.chartStyle` as the first argument.

## 16. Rulings that name IC (INSTRUMENTS-PORT §9.1)

- **I2:** §15.2.
- **I3:** §13. The dump keys cover every golden.
- **I7 ("fixtures for the states"):** `test/fixtures/instrument-states.json`. The plan names no file, so IC names this
  one, beside `bt6-flips.json`; §18.12 asks the orchestrator to ratify the name. It holds the inputs of the states
  that every instrument gate covers besides the reference chart. These are the states the prototypes' gates drew
  (`docs/plan/design/prototype/instruments/tools/gen.py`, "states"), so a port gate and its P0 baseline draw the same
  charts. The widths, the 2x scale and the focus sweep are IK's (`test/e2e/lib/instruments.mjs`).

  | Key | State | Input |
  |---|---|---|
  | `reference` | the reference chart, CHART1 | the input of CHART1 (`docs/plan/design/prototype/data.js`): Chennai, 1987-08-23 04:52:00, zone time. Its `name`, `E2E Chennai 1987`, follows the e2e's naming pattern (the e2e's own chart is `E2E Chennai 1980`) in place of CHART1's name, because the prototypes' fixture names are never shipped as data (SCOPE) |
  | `secondChart` | a second chart, CHART2 | the app's sample chart (`SAMPLE_INPUT`, `src/renderer/src/model/sample.ts`), which is the input of CHART2: New Delhi, 2000-01-01 17:30:00. Every e2e run opens it at boot |
  | `unknownTime` | an unknown birth time | `reference` with `timeKnown: false`, named `E2E Chennai 1987, time unknown` (unknown-time UT-1) |
  | `polar` | a polar place | Tromsø, the app gazetteer's row for GeoNames id 3133895 (`resources/geo/places.json`), at 1995-06-21 03:30:00, zone time, named `E2E Tromsø 1995, midnight sun`. The birth's Vedic day has no sunrise |
  | `devanagariLabels` | Devanagari labels | the display patch `{labels: {script: 'hi'}}` |
  | `reducedMotion` | reduced motion | the display patch `{a11y: {reducedMotion: 'on'}}`. Under the default `'system'`, the media emulation `{reducedMotion: 'reduce'}` (Playwright `emulateMedia`) gives the same state |

  Each chart state also records what the engine computes for it under the default settings. Ruling I3 forbids typed
  values, so these values come from the engine and the test compares each one with the engine:

  - every chart: `jdUt` (`time.jdUt`) and `warningCodes` (the distinct `warnings[].code`, sorted);
  - `unknownTime`: `window` (`unknownTime.window`) and `moonSigns` (the values of `unknownTime.moonSigns`, in order);
  - `polar`: `vara` (`panchanga.vara`), which is null. `warningCodes` holds `SUNRISE_POLAR` and
    `SENSITIVITY_LAGNA_POLAR`.

  **Test** (`test/integration/instrument-states.test.ts`):
  1. `reference.input` equals CHART1's input in every field but `name`, and `secondChart.input` equals both
     CHART2's input and `SAMPLE_INPUT`. `unknownTime.input` is `reference.input` with only `name` and
     `timeKnown: false` changed.
  2. `polar.input.place` equals the gazetteer row of `polar.geonameId`, read as the prototypes read it: `n`, `lat`,
     `lon`, `e`, `tz`, `cc` and `r` give `name`, `lat`, `lon`, `elevation`, `tz`, `countryCode` and `admin1`.
  3. Every input passes the IPC validator `chartInput` unchanged.
  4. Every recorded engine value equals the engine's, computed with `DEFAULT_CALC_SETTINGS`.
  5. Each display patch saves through the settings store with 0 issues and reads back.

## 17. Tests IC adds

- **`test/integration/instrument-contracts.test.ts`:**
  - Each channel, given a valid request, answers `ok: true` with its engine entry's value for that request through
    `createHandlers`, with the in-process host and with the utility hosts (`startUtilityEngineHost` on `memoryFork`
    processes running the real supervisor and engine), and `CHANNEL_HANDLERS[name]` returns that value. Every IR
    package has landed, so no channel is left on the NOT_IMPLEMENTED path; while one was, its cases asserted §7.1's
    answer instead (IR-SKY R11, IR-PA R6, IR-PA3 R6, IR-GO R3, IR-SU Request 10, IR-DA §12 item 1, IR-BT §14 item 1,
    IR-JA §13 item 4, IR-AV §14 item 4).
  - The prefetch route through the real host links (§8): with `prefetch: true`, `computeChart` and each instrument
    channel are posted to host B. Without it, they are posted to host A.
  - BT6 through IPC (§10.4): `computeChart` with `opts {sensitivity: false, trialOffsetMs: Δ}` for Δ ∈ {−1, 0,
    3 600 000}, through `createHandlers` with either host, answers `meta.trialOffsetMs = Δ`,
    `time.jdUt = jdAtMs(R.jdUt, Δ)` and `sensitivity: null`.
  - Each rule of §6, broken once, gives its §6 error: INVALID_INPUT with its path for a request or `input` field, and
    INVALID_SETTINGS (`Invalid settings: …`, the settings key named, no request path) for a bad `settings`, on every
    channel, chart-scoped and place-scoped alike, through the validator and through `createHandlers`. A sparse
    `bodies`, `natalPoints` or `ms` that has crossed V8's structured clone fails at its hole.
  - Each mock method answers NOT_IMPLEMENTED with the preview message.
  - `LADDER_WINDOW_SEC_MAX` bounds BT1's and JA1's `windowSec` and `wallAt`'s offsets: the bound passes, one more
    fails. `UNCERTAINTY_SEC_MAX` bounds DA2's and JA2's `uncertaintySec` the same way, and `TRIAL_OFFSET_MAX_MS` is
    1000 times it.
  - `IPC` holds the eighteen keys with these channel strings. Preload, bridge, mock, `ENGINE_CHANNELS`,
    `CHANNEL_ROLE`, `CHANNEL_HANDLERS` and `EngineHost` each cover them.
  - `requestRole` gives `'background'` for `prefetch: true` on every channel, and `CHANNEL_ROLE` otherwise.
  - `ChartResult.bhavesha` is present from the Lagna on the known-time chart (IR-OV §4.1).
    `UnknownTimeResult.vimshopakaDayRange` has VA2's type and is present, for every scheme, on the unknown-time chart
    (IR-BT §6.1); the known-time chart has no `unknownTime`.
- **`test/integration/instrument-states.test.ts`:** §16 (I7).
- **`test/core/trial-offset.test.ts`:** BT6 (§12).
- **`test/fixtures/bt6-flips.json`:** the fixture of §12.
- **`test/fixtures/instrument-states.json`:** the fixture of §16.
- **`test/core/settings-overview-slot.test.ts`:** §15.1.
- **`test/core/settings-wheel-direction.test.ts`:** §15.2.
- **`oracle/tests/test_trial_offset.py` (+O):** §12.
- **`test/ui/mock-api.test.ts`:** the mock's AV2, AV3 (with `bavOffsetsHold`) and AV4 (§7.3; IR-AV §14 items 13 and 18).
- **Changed by request:** `test/integration/dump.test.ts` (§18.6, applied by IC), `oracle/tests/test_dump_registry.py`
  and `oracle/tests/test_dashas_ext.py` (§18.6, applied by IC-O), and `test/integration/engine-host.test.ts` (§18.7,
  applied by IC).

## 18. Requests (files outside INSTRUMENTS-PORT §3.3)

Line numbers drift, so each item names the symbol it changes.

1. **`src/main/engineHost.ts`, the `call` of `startUtilityEngineHost`** (the prefetch route; §5.1 gives the route to
   IC, but the file is not in §3.3): `links[CHANNEL_ROLE[channel]]` becomes `links[requestRole(channel, req)]`,
   importing `requestRole` from `../engine-host/protocol`. It blocks only IK's prefetcher. **Applied by IC.**
2. **`src/renderer/src/views/Overview.tsx` (`slotVarga`) and `src/renderer/src/components/Inspector.tsx` (`slotVarga`
   and `slotV`):** add `!== 'bhavesha'` to the conditions that read the slot as a varga, so a stored `'bhavesha'`
   shows D9 until S17 lands. **This blocks IC:** without it, indexing `chart.vargas.charts` with the wider type fails
   the typecheck (TS7053). The comment above `OVERVIEW_SLOT_OPTIONS` (`src/renderer/src/model/settingsMeta/display.ts`)
   names `'bhavesha'` among the stored values that Settings does not offer and the Overview reads as D9. The owners
   are Overview.tsx (S1, then S12 and S17), Inspector.tsx (S1) and settingsMeta (S8). **Applied by IC.**
3. **`src/renderer/src/bridge.ts`:** add the eighteen method names to `METHODS`, which
   `satisfies Record<keyof JyotishApi, true>`. §3.3 names "renderer `api.ts`", but that file holds no method list, so
   IC treats `bridge.ts` as that hub unless the orchestrator rules otherwise. **This blocks IC** (typecheck).
   **Applied by IC.**
4. **`src/shared/types/unknownTime.ts`:**
   `UnknownTimeResult.vimshopakaDayRange?: Record<VimshopakaScheme, Partial<Record<PlanetId, VimshopakaDayRange>>>`
   (VA2), with type imports of `VimshopakaDayRange` from `./instruments` and `VimshopakaScheme` from `./vargas`.
   §5.1 has IC declare every field of §5.3, and §3.3 bars IR-BT from editing a type hub after IC merges, so the field
   lands with IC. **Applied by IC.**
5. **`test/integration/dump-runner.ts`:** `dumpOne` honours `dump_settings.trial_offset_ms` as in §11. It validates
   the option (a bad one is the case's error), sets `k = Δ === null ? c : {...c, jd_ut: jdAtMs(c.jd_ut, Δ)}`, and
   dumps `k`, both as `computeChartForInstant`'s case and as `kase`. This blocks §12. **Applied by IC**
   (`caseTrialOffset`).
6. **`test/integration/dump.test.ts`, `oracle/tests/test_dump_registry.py` and `oracle/tests/test_dashas_ext.py`.** The
   first two are the tests of IC's dump hubs, and the third reads the dump's key order. The changes block IC, because
   the gate fails without them.
   - `dump.test.ts`: `EXT_KEYS`, `ORACLE_KEY_ORDER` and `ORACLE_EXT_SECTION_KEYS` gain the eleven keys in §13 order.
     "Every extension section has landed" becomes two checks: every shipped key is computed, and each of the eleven is
     all-or-nothing across the cases. Each new key's `ORACLE_EXT_SECTION_KEYS` entry is `[]` until its IR records its
     section's keys there. **Applied by IC.**
   - `test_dump_registry.py`: `test_dump_case_extension_keys_computed` and `test_dump_case_calc_variants` treat a key
     of `OMIT_UNTIL_LANDED` without a function as absent, not None, and `test_omit_until_landed` asserts
     `OMIT_UNTIL_LANDED` = the eleven keys. **Applied by IC-O.**
   - `oracle/tests/test_dashas_ext.py`, `test_dump_wiring` (E14's oracle test, now INT's; not a dump hub, but it reads
     `dump_case`'s key order). A key of `OMIT_UNTIL_LANDED` without a function is absent from the dump (§13), so the
     test now asserts that the keys after `dashas-ext` are the landed keys of `EXT_KEYS`, in order: every key not in
     `OMIT_UNTIL_LANDED`, and each key in it whose function `_resolve` finds. **Applied by IC-O.**
7. **`test/integration/engine-host.test.ts`, the parity test "every engine channel: the Result through the IPC
   handlers is the same with either host":** its case list gains one valid request per instrument channel and the
   BT6 trial chart (`computeChart` with `opts {sensitivity: false, trialOffsetMs: 1}`), so the test covers every
   channel again, the utility host's NOT_IMPLEMENTED path included. **Applied by IC.**
8. **I2 `'auto'` (§15.2):** `src/renderer/src/components/NakshatraWheel.tsx` (`NakshatraWheel`, its `d`) becomes
   `const d = useMemo(() => resolveDirection(display.chartStyle, display.wheel.direction), [display.chartStyle,
   display.wheel.direction])`, importing `resolveDirection` from `../instruments/kit/frames` (owners S5, then
   S14). `src/renderer/src/model/settingsMeta/display.ts` (`wheel.direction`) gains the first option
   `['auto', 'Follow the chart style']` and help that names the rule (S8). The entry is declared at epoch 1, and INT
   owns any later epoch bump (`src/shared/settings/epochs.ts`). **Applied by IC.**
9. **`src/engine/unknownTime.ts` and `oracle/py/unknown_time.py` ownership:** VA2 (IR-BT) and AV6 (IR-AV) both edit
   both files (INSTRUMENTS-PORT §5.3, the Engine and Oracle columns), but §3.4's list of shared engine files names
   neither. INT should serialise the two packages or name one owner, and the same order or owner holds for both
   files, so that each oracle function lands with its TypeScript twin. IR-OV's `bhavesha` under an unknown time may
   also need an `indeterminate` entry in both. **Closed:** IR-BT edited both files for VA2 (IR-BT §14 item 4),
   and AV6's per-contributor keys are the shipped W14 code. Ruling C9 (Port-C) adds one targeted IR-AV edit in each,
   the cell keys of the D1 state walk (IR-AV §6.5, §14 item 6). Both packages now edit the two files, each only its
   own lines: IR-BT the Viṃśopaka walk, IR-AV the D1 walk's prastāra lines. `bhavesha` takes no `indeterminate`
   key: it exists under an unknown time only when no `bodies.<P>.sign` key is listed, and then every fact of it holds
   over the window (IR-OV §4.2). Saying so in unknown-time §7.2 is IR-OV §12 item 2, an INT fold (§18.13).
10. **`SynodicEvent.kind`:** IR-SU's spec delta fixes the final enum. A change after IC merges is a
    `types/instruments.ts` edit through INT. Applied: the enum stands; `SynodicLeg.leg` and `SynodicCycle.legAt` gained
    `null` (IR-SU Request 1, §4).
11. **`DayPanchanga.yogaVriddhi` and `CombustionInfo.orbs` become required when they land.** INSTRUMENTS-PORT §5.4
    declares both as plain fields. IC declares them optional (§5), so that no result changes before PA5 and SU3 land.
    The landing package fills the field in every record the engine builds (IR-PA for PA5, IR-SU for SU3) and, in the
    same landing, files this request with INT:
    - `src/shared/types/panchanga.ts` (`DayPanchanga`): `yogaVriddhi?: boolean` becomes `yogaVriddhi: boolean`;
    - `src/shared/types/dignity.ts` (`CombustionInfo`): `orbs?: { direct: number; retrograde: number }` becomes
      `orbs: { direct: number; retrograde: number } | null` (null for the Sun and the nodes, which have no orb; IR-SU
      Request 2: the non-null form has no value for them).

    The type files are hubs that freeze again when IC merges (§1), so INT applies each change, together with every
    producer that the typecheck then names (the browser-preview mock's `engineLite.ts` builds both `DayPanchanga` and
    `CombustionInfo` records).
    Applied by INT for both fields: `computeDignity` sets `orbs` on all nine records, `combustion` in `ephemeris.ts`
    and the unknown-time `combustAt` samples return `Omit<CombustionInfo, 'orbs'>`, and the mock fills both fields.
12. **I7 (§16):** the plan names no file for the state fixtures. IC chose `test/fixtures/instrument-states.json`,
    beside `bt6-flips.json`, and its inputs are the prototypes' states. Ratified (SCOPE ruling 16).
13. **INT (2B):** fold this file into ARCHITECTURE, astro-core and display.md (Status).
14. **`src/main/validate/core.ts` `list` (INT):** visit every index, so a hole is checked as an `undefined` entry:
    `return Array.from({ length: v.length }, (_, i) => item(v[i], `${path}[${i}]`))` after the length check. That
    closes the hole for every list, the shipped ones included (`transitLedgerRequest.bodies`, `input.tags`,
    `calendarZone.segments`). IC's `denseList` (`src/main/validate/engine.ts`) is then redundant and goes in the
    same change, while IC's sparse-array tests stay. Open: INT.
15. **Ratification.** IC applied §18.1–18.8 in files outside its hub list, chose the file name of §18.12, and made
    the visible change of §15.2. These awaited ratification, and IC was not to merge until the orchestrator recorded
    a ruling in `docs/plan/SCOPE.md`, as ruling 15 did for the third engine follow-up. IC proposed the text below,
    which SCOPE ruling 16 records. It names each edit by file and symbol, so that each line can be checked against
    the diff:

    > **IC's out-of-hub edits (2A-0), ratified** (`docs/spec/redesign/IC.md` §18):
    > - `src/main/engineHost.ts`, `startUtilityEngineHost`'s `call`: routes by `requestRole(channel, req)`, the
    >   prefetch route of R-R (§18.1; E18's file, now INT's).
    > - `src/renderer/src/views/Overview.tsx` (`slotVarga`) and `src/renderer/src/components/Inspector.tsx`
    >   (`slotVarga`, `slotV`): `!== 'bhavesha'`, so a stored `'bhavesha'` shows D9 until S17 lands; the comment above
    >   `OVERVIEW_SLOT_OPTIONS` in `src/renderer/src/model/settingsMeta/display.ts` (§18.2; S1, then S12 and S17; S8).
    > - `src/renderer/src/bridge.ts`, `METHODS`: the eighteen method names. `bridge.ts` is the "renderer `api.ts`" hub
    >   of INSTRUMENTS-PORT §3.3 (§18.3; INT).
    > - `src/shared/types/unknownTime.ts`: `UnknownTimeResult.vimshopakaDayRange?` (VA2) and its two type imports
    >   (§18.4; INT).
    > - `test/integration/dump-runner.ts`: `caseTrialOffset` and its use in `dumpOne` (§18.5; INT).
    > - `test/integration/dump.test.ts`, `oracle/tests/test_dump_registry.py` and `oracle/tests/test_dashas_ext.py`
    >   (`test_dump_wiring`): the eleven instrument keys; a key without a function is absent from the dump. Nothing is
    >   weakened: every shipped key is still asserted computed, in its order (§18.6; INT, and IC-O for the oracle
    >   half).
    > - `test/integration/engine-host.test.ts`, the parity test: one valid request per instrument channel and the BT6
    >   trial chart (§18.7; INT).
    > - `src/renderer/src/components/NakshatraWheel.tsx`: the direction is
    >   `resolveDirection(display.chartStyle, display.wheel.direction)`; `src/renderer/src/model/settingsMeta/display.ts`:
    >   the option `Follow the chart style` first, and the help (§18.8; S5, then S14; S8).
    >
    > Each file returns to its owner with only these lines changed. The state fixtures of ruling I7 are
    > `test/fixtures/instrument-states.json` (§18.12). **Accepted exception to 2A-0's "0 behaviour change"**
    > (INSTRUMENTS-PORT §7.1): ruling I2's `'auto'` default (§15.2). On a fresh install the nakṣatra wheel beside a
    > South Indian chart turns clockwise, and Settings shows `Follow the chart style`. An epoch-0 settings file on
    > `'anticlockwise'` is asked once, as one more item of the changed-defaults notice (the e2e's file: 6 items where
    > it had 5). No computed value changes. The source is PVR-TB §1.3.4, Figure 1.

    The orchestrator also records the request of §18.11, which IC does not apply: IR-PA and IR-SU each land their
    field with the request to make it required, and INT applies it.

    Ratified: SCOPE ruling 16 records the ruling above and the request of §18.11.
16. **`test/e2e/steps/transits.mjs` (S5, then S14):** the `finally` blocks of the steps "the Lagna at the left, both
    directions" and "crowded skies" call `setWheel(ctx, 'direction', 'anticlockwise')`, which restored the old
    default. With §15.2 the default is `'auto'`, so both calls become `setWheel(ctx, 'direction', 'auto')`. Until
    then every later step runs on an explicit `'anticlockwise'`, off the default: the Settings Display section shows
    its modified mark with `Reset this section` enabled, the reset dialog asks `Reset 5 changed display settings?`
    where it asked 4, and no step after Transit sees the `'auto'` default. Applied by the lead (SCOPE ruling 16).
17. **INT's contract edits after the IR landings (Port-C), each the requesting package's text:** in
    `types/instruments.ts` and §4, `DashaBoundaryEnvelope`'s `pieces` and the DA1/DA2 comments (IR-DA §12 items 2
    and 7), the `BhaveshaResult` comments (IR-OV §12 item 3), the JA1/JA4 comments (IR-JA §13 item 2), the
    `SensitivityWindow.facts` and `VimshopakaDayRange.score` comments (IR-BT §14 item 2), `TransitContact.pass` (IR-GO
    R2) and the T1-10 capsule comment (IR-SKY R13); `KarakasResult.alternates` and `api.ts`'s JA1 comment (IR-JA §13
    item 2); `SensitivityResult.vargaCells[].body` narrowed to `PlanetId`, with the VA1 and BT2 comments (IR-BT §14
    item 2); the `UnknownTimeResult.vimshopakaDayRange` comment (IR-BT §14 item 2); the ekādhipatya member's `nodes?`
    and the AV2–AV4 comments (IR-AV §14 item 1); `YogaCondition.valueVaries?` and `passVaries?` and
    `YogaRuleCheck.appliesVaries?` (S2 R16; IR-YO §11 item 5), which IR-YO then specifies in its delta and builds,
    with their comments then reworded to IR-YO §4.4 (IR-YO §11 item 5); `LADDER_WINDOW_SEC_MAX` exported by
    `types/ipc.ts` and read by the validator (IR-BT §14 item 11); BT1's engine entry reads it in place of its own
    `MAX_WINDOW_SEC` (IR-BT's half of item 11, landed); `UNCERTAINTY_SEC_MAX` exported by `types/ipc.ts` and read by
    the validator, with `TRIAL_OFFSET_MAX_MS` derived from it (IR-JA §13 item 10); JA2's engine entry reads it: its
    `MAX_UNCERTAINTY_SEC` is set from it (IR-JA's half of item 10, landed by INT in Port-C); the `MasaInfo.kshayaFollows` comment
    (IR-PA3 R4, with panchanga §12.2); the `reasons` union of `BhavaLinkLord` with the `dusthana` reason's `qualifier`
    (ruling C5; IR-DA §12 item 8, applied by IR-DA). In this file,
    §13's coverage notes (IR-BT §14 item 3; IR-AV §14 item 3) and AV6's Lagna (IR-AV §14 item 10). No computed value
    changes.
