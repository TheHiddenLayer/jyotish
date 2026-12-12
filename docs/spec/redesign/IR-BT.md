# IR-BT: the sensitivity window, part names, wall-clock readings, varga cells and the Viṃśopaka day range (BT1 `sensitivityWindow`, BT2 `SensitivityChange.part`, BT5 `wallAt`, VA1 `SensitivityResult.vargaCells`, VA2 `UnknownTimeResult.vimshopakaDayRange`)

Status: spec delta of Wave 2A package IR-BT (phase 2A-1; `docs/plan/INSTRUMENTS-PORT.md` §3.1, §5.3, §5.4;
`docs/plan/INSTRUMENTS.md` T1-04 and T1-06), written 2026-12-11 before any code; the code landed the same day and was
reviewed, and fix round 1 added VA1-P-01 (§10.2), the method of the derived values (§10.0), the leap-second row of
§4.3 and the landing figures of §13. Fix round 2 states the leap-second error for both signs of k (§1, §4.3, §14
item 8), the comparison as compare.py makes it (§9, Q13), the oracle's own VA2 walk (§8), the seams' signatures (§8)
and Q12's topocentric bound. No unit spec section owns these five
requests: astro-core §1.4 (E12) owns the birth-time sensitivity of the chart, vargas §5 and §7 own the part names and
the Viṃśopaka score, and unknown-time UT-7.2 owns the Viṃśopaka walk. This file reads them and changes none of their
values. So the rules live here. This file is the single source for the TypeScript engine (`src/engine/sensitivity.ts`
for BT2 and VA1, `src/engine/sensitivityWindow.ts` for BT1 and BT5, `src/engine/unknownTime.ts` for VA2,
`src/engine/dumpExt/sensitivityWindow.ts`) and for the independent oracle (`oracle/py/sensitivity.py`,
`oracle/py/unknown_time.py`). Two programmers working only from this text must produce the same
`sensitivity-window-ext` dump (§9). The contract is IC's and is not changed here: `docs/spec/redesign/IC.md` §3 rows
13 and 14, §4 and §5 (the types), §6 (the validators), §7 (the stubs), §13 (the dump key), §14 lines 20 and 21 (the
bench). INT folds this file into `docs/ARCHITECTURE.md` ("Extension: sensitivity-window-ext", §9 here), astro-core
§1.4.6 and unknown-time §7.2 and §11 in 2B.

Labels, as in `docs/spec/yogas.md`, IR-OV and IR-DA:
- **[VERIFIED x]**: the cited text was read in this session at the place given.
- **[IMPL]**: an implementation choice where the sources are silent; §12 records the choice and its reason.
- **DISPUTED**: the sources or readings disagree; §12 records the **Decision**, its **Reason** and the **Other
  reading**.
- Vector provenance (§10): **published** (a printed statement about a stated birth, or a published almanac's time of a
  stated event), **text** (a statute, a zone-rule line or a verse table applied to a stated instant), **derived**
  (worked with SWE by the method of §10.0, the working shown). An entry a published claim states is marked **[P]**.

---

## 0. Sources (citation keys)

| Key | Source | Exact location read (2026-12-11) |
|---|---|---|
| AC | `docs/spec/astro-core.md` | §1.4 (boundary rule), §1.4.1 (facts), §1.4.2 (U), §1.4.3 (grid, edges, status, cap), §1.4.4 (monotonic motion, polar rule), §1.4.5 (reference algorithm), §1.4.6 (output), §1.4.7 (clock labels), §1.4.10 (`sensitivity-ext`), §1.4.11 (cost), §1.4.13 (E12 vectors), §4.4 LM-4, LM-5 (birthplace mean time, `effectiveOffsetFn`), LM-10 (IE-1880, the IRELAND territory) |
| V | `docs/spec/vargas.md` | §1.3 (`partIndex`, sign-change edges), §2 table (default rules), §2.1 (D30), §5 and §5.1 (part names, BPHS 6.7–41), §7.1–§7.3 (Viṃśopaka weights, viśva, formula, grades) |
| UT | `docs/spec/unknown-time.md` | §3 (the window `[U0, U1)`), §7.1(a) (graha arcs, stations, the true-node survey), §7.1(b) (cell walk, touched cells), §7.2 (the Viṃśopaka walk paragraph; the `vargas.<K>.<P>.dignity` row and its Chennai vectors), §12 (`unknown-ext`, the case window) |
| JM | `docs/spec/jaimini-misc.md` | §3.1–§3.3 (BPHS 3.55–3.58: natural, tatkālika and pañcadhā relations) |
| IC | `docs/spec/redesign/IC.md` | §3 rows 13–14, §4, §5, §6, §7, §10 (BT6), §13, §14 lines 20–21, §18.9 |
| BPHS-S | R. Santhanam, *Brihat Parasara Hora Sastra*, as quoted [VERIFIED] in V §5, §5.1, §7 | ch. 6 vv. 7–41 (names), ch. 7 vv. 17–27 (Viṃśopaka) |
| JHB | P. Chahal, "Is Your Birth Time Correct? … for Jagannatha Hora", as quoted [VERIFIED] in AC §1.4.13 (E12-X-P01) | the Pune worked example: D9 changes at 6:19 and 6:29, D1 "about 6:50" |
| USC-260A, USC-261-263 | 15 U.S.C. § 260a(a), § 261(a), § 263, as quoted [VERIFIED] in AC §1.4.13 and `test/fixtures/external/E12.json` (E12-X-C01) | US daylight time ends "at 2 o'clock antemeridian on the first Sunday of November"; the second zone is UTC "retarded by 5 hours" |
| TZ-MAIN | tzdata 2026f (`/usr/share/zoneinfo/tzdata.zi`, the version line `# version 2026f-rearguard`), read locally | `Z America/New_York -4:56:2 - LMT 1883 N 18 17u` then `-5 u E%sT 1920`; `Z Europe/Dublin -0:25:21 - LMT 1880 Au 2`, `-0:25:21 - DMT 1916 May 21 2s`, `-0:25:21 1 IST 1916 O 1 2s`, `0 G %s 1921 D 6` |
| IE-1880 | Statutes (Definition of Time) Act 1880, as cited in AC LM-10 | Dublin mean time the legal time of Ireland from 1880-08-02 |
| DRIK-DP | Drik Panchang, day panchang, default place New Delhi (`https://www.drikpanchang.com/panchang/day-panchang.html?date=DD%2FMM%2FYYYY`), as quoted [VERIFIED] in AC §1.4.13 and `test/fixtures/external/E12.json` (E12-X-M01, E12-X-M09: page text read with a web fetch 2026-12-07; a re-read on 2026-12-11 met the site's robot check and was not attempted further) | the 01/06/2024 page, Rashi and Nakshatra section, first pada: "Uttara Bhadrapada upto 10:25 AM"; the 04/06/2024 page, the same section, Krittika's first pada and the Moonsign line: "Krittika upto 04:14 AM, Jun 05", "Mesha upto 04:14 AM, Jun 05" |
| SWE | pyswisseph 2.10.03 with `resources/ephe`, Lahiri, mean node, geocentric unless stated, `swe.utc_to_jd` for UT1 (the app's default `core.time.jdConversion = 'utcToJd'`), worked by the method of §10.0 from this text and V, JM and UT only (no repository code) | the derived vectors of §10 |

What the sources say, in short:
- **The windows are app conventions.** [VERIFIED AC §1.4.1] "The windows, the status rule and the warning thresholds
  are app conventions: no classical text defines them. The classifications they test are the classical ones." BT1
  and VA1 are the same kind of quantity over a wider window (BT1) or for the grahas (VA1).
- **Part names.** [VERIFIED V §5, BPHS-S ch. 6] D3 Nārada, Agastya, Durvāsā; the D9 deva, manuṣya and rākṣasa
  navāṃśas by modality; the D10, D7, D16, D24 and D27 lists "reversed in even signs"; the D30 segment deities; the
  Ṣaṣṭyaṃśa names 1–60, "The reverse is the order for even signs" (BPHS 6.33–41, Santhanam p. 83). The names are
  attached only under the default methods (V §5; `vargaPosition`).
- **Viṃśopaka.** [VERIFIED V §7.3, BPHS 7.26–27] "Multiply the figure due to full strength for the division by the
  Varga Viswa and divide by 20"; the viśva from the pañcadhā relation of the natal D1 signs (V §7.2, BPHS 3.55–3.57).
- **Clocks.** [VERIFIED USC-260A] the New York change of 2024-11-03 at 06:00 UTC; [VERIFIED TZ-MAIN] the end of New
  York mean time at 1883-11-18 17:00 UTC and Dublin's DMT, Irish summer time and GMT in 1916.

---

## 1. Conventions (normative)

- `jd(k) = jdUt + k / 86400000` for an integer k in ms, the quotient first, then the sum (AC §1.4.3; `jdAtMs`). `jdUt`
  is `ChartResult.time.jdUt` of the request's chart. A change "at k" means `c(k − 1) ≠ c(k)` (AC §1.4.3).
- `wall(k)` is AC §1.4.7's clock reading of grid instant k, an integer of UTC-encoded ms:
  `wall(k) = birthWallMs + k + floor(60000·(clock(k) − o) + 0.5)`, with `o`, `birthWallMs`, `u0`, `F` and `clock(k)`
  exactly as AC §1.4.7 defines them (`src/engine/sensitivity.ts` `wallLabeller`). k is UT1-elapsed, while the clock
  also shows each inserted leap second, so a leap second between the birth and the reading puts the reading off by
  1 s: `reading − clock` is +1 000 ms per leap second inserted in `(u0, u0 + k]` when k > 0, and −1 000 ms per leap
  second inserted in `(u0 + k, u0]` when k < 0. This is a limitation of AC §1.4.7's definition, stated here (§4.3)
  and referred to INT (§14 item 8).
- **Chart order** of vargas: `SHODASHAVARGA_KEYS`, then `EXTRA_VARGA_KEYS`, D150 only when `vargas.experimental`
  (AC §1.4.1; `chartedVargaKeys`). **CANON** = Su Mo Ma Me Ju Ve Sa Ra Ke (`PLANET_IDS`).
- `λ_b(t)` is the chart's own sidereal longitude function of body b, the function that gives `bodies.<b>.lon`
  (AC §2.1; topocentric iff `core.positions.topocentric`; Rāhu by `core.nodes.type`; Ketu = `norm(Rāhu + 180°)`).
  `λ_As(t)` is the AC §5.1 Lagna.
- `c_{V,b}(k) = vargaSign(λ_b(jd(k)), V, settings)`: the V sign of body b at grid instant k, with the configured
  method of V (V §2–§4).
- **The part name** `name_V(λ)`: `vargaPosition(λ, V, settings).deity` (V §5, §5.1; D60 through
  `vargas.shashtiamsa.natureSource`), or none where that field is absent: under a method that is not V's default
  (`isDefaultMethod`: D60 `parashara` or `fromAries`, every other varga `parashara`), and for D1, D2 and the V §4
  extras, which have no name list.
- Every result is a pure function of `(input, settings)` and the request's own fields. None of the requests writes
  anything.

---

## 2. BT1: the sensitivity window (`sensitivityWindow`)

### 2.1 Request and refusals

`sensitivityWindow(req: SensitivityWindowRequest, opts: { signal?: CancelSignal } = {}): SensitivityWindow` (IC §4;
validator IC §6: `windowSec` an integer 1…7200).

1. **Unknown time.** `input.timeKnown === false` is INVALID_INPUT (`TimeError('INVALID_INPUT')`), message
   `sensitivityWindow: the birth time is unknown`. There is no recorded instant to centre a window on; the unknown-time
   day ladder of T1-06 reads `unknownTime` (UT §3, §5, §6, §8). [IMPL; §12 Q9]
2. **The window.** A `windowSec` that is not an integer from 1 to 7200 is INVALID_INPUT, message
   `sensitivityWindow: windowSec must be an integer from 1 to 7200` (the validator's bound, checked again by the engine
   for an in-process caller). [IMPL]
3. Any error `computeChart(input, settings, { sensitivity: true })` raises is raised unchanged (an unresolved time, an
   invalid `timeAccuracyMin`, AC §1.4.2; an instant outside the ephemeris).
4. `opts.signal`: checked before each fact; an aborted signal throws as the other cancellable requests do
   (`TransitError('CANCELLED')`, message `The sensitivity window was cancelled`).

### 2.2 The record (normative)

Let `S = ChartResult.sensitivity` of `computeChart(input, settings, { sensitivity: true })` (AC §1.4.6), `U_ms` its
`1000 · uncertaintySec`, and `W_ms = 1000 · windowSec`.

```
SensitivityWindow = { windowSec, facts }
facts[i]          = S.facts[i] with `changes` replaced:
  changes = [ {atMs: k, wallMs: wall(k), from: c(k − 1), to: c(k), part?} : −W_ms < k ≤ W_ms, c(k − 1) ≠ c(k) ]
            ascending in k; null when that set has more than 64 members (MAX_BT1_CHANGES = 64)
```
- **The fact set and every other field are the chart's**: the same facts in the same order (AC §1.4.1: the `lagna`
  facts in chart order unless `lagnaComputed` is false, then `moonSign`, `moonNakshatra`, `moonPada`, and `vara` iff
  `day.vara` is non-null), and the same `value`, `prevMs`, `nextMs`, `prevWallMs`, `nextWallMs`, `horizonMs` and
  `status`. The `status` stays relative to the chart's U, not to W (§12 Q1).
- `c` is the fact's own classification (AC §1.4.1), the window is half-open as AC §1.4.3's (a change at `−W_ms` is
  not listed, one at `+W_ms` is), and `part` is BT2's (§3).
- Every W of the validator lies inside every horizon (W ≤ 2 h < the Lagna's 6 h and the Moon's 36 h; the vāra has
  none), so no change inside the window is hidden by a horizon.
- **Relation to the chart.** (a) When `W_ms ≥ U_ms` and neither list is null, the members of BT1's list with
  `atMs > −U_ms` and `atMs ≤ U_ms` are exactly `S.facts[i].changes`, field for field. (b) When `W_ms ≤ U_ms` and
  `S.facts[i].changes` is not null (at most 16 changes), BT1's list is not null and is the chart's list restricted to
  `(−W_ms, W_ms]`. (c) When `W_ms ≤ U_ms` and BT1's list is null (more than 64 changes), the chart's list is null.
  All three follow from the definitions; §11 tests them.

### 2.3 Reference algorithm (non-normative)

AC §1.4.5 with `W_ms` in place of `U_ms` in "The window changes" and 64 in place of 16: from `nextMs` continue forward
while the change stays `≤ W_ms`, from `prevMs` backward while it stays `> −W_ms`, and stop at the 65th change (then
`changes = null`). One Lagna root per distinct boundary longitude serves every varga that changes there. The vāra
track is AC §1.4.5's (canonical sunrises, the date-line shift `k_n` of each day). `wall` is evaluated once per
distinct reported k.

### 2.4 Edge cases

| Case | Result |
|---|---|
| Unknown time | INVALID_INPUT (§2.1). |
| Polar, `|lat| + ε_true ≥ 89.99°` (AC §1.4.4) | No `lagna` fact, as the chart; the Moon facts and the vāra are listed. |
| A clock change inside ±W (DST, the end of an LMT era) | `wallMs` carries it (AC §1.4.7; BT5 §4); `atMs` is elapsed time and never jumps. |
| A birth exactly on a boundary (`prevMs = 0`) | The change at k = 0 is listed (`0 > −W_ms`). |
| A sign or nakṣatra junction | One change per fact at the shared k (the Moon's sign change is also a nakṣatra and a pāda change; a Lagna sign start is a change of most vargas, V §1.3); each fact lists its own. |
| A station or a retrograde re-entry | Never for these facts: the Lagna is monotonic inside the polar rule and the Moon never moves backwards (AC §1.4.4). |
| `U > W` | `changes` is the chart's restricted to (−W, W]; `status` may be `unstable` with an empty BT1 list. |
| Lagna D60 from W ≈ 1 h, D150 from W ≈ 30 min | Often more than 64 changes: `changes = null` (§10 BT1-P-01: D60 has 38 changes at W = 30 min and 147 at W = 2 h). |
| The vāra on a polar day without a following sunrise | `from` / `to` null as in the chart (AC §1.4.6). |

---

## 3. BT2: part names at each change (`SensitivityChange.part`)

### 3.1 Rule (normative)

For a change at k of a `lagna` fact of varga V, with `λ⁻ = λ_As(jd(k − 1))` and `λ⁺ = λ_As(jd(k))`:
```
part = { fromName: name_V(λ⁻), toName: name_V(λ⁺) }     present iff name_V is defined for V under the settings
```
- **Where.** On every change of a `lagna` fact: in the chart's own `ChartResult.sensitivity.facts[].changes` (the ±U
  list), in BT1's lists, and in VA1's lists (§5) with the body's longitude in place of the Lagna's. Never on
  `moonSign`, `moonNakshatra`, `moonPada` or `vara`: their values are already the sign, the nakṣatra and the pāda (an
  index the renderer names from its tables), and the weekday.
- **Which vargas.** D3, D4, D7, D9, D10, D12, D16, D20, D24, D27, D30, D40, D45 and D60, each under its default method
  (§1). Under a non-default method (for example `vargas.d3.method = 'jagannatha'`) and for D1, D2 and the extras the
  field is absent, exactly where `VargaPosition.deity` is absent.
- **The strings** are the V §5 and §5.1 table strings byte for byte, as the engine's name lists hold them (for
  example `Chandrarekha (Indurekha)`, `Aswini Kumara`).
- **Ṣaṣṭyaṃśa names** follow `vargas.shashtiamsa.natureSource` (V §5.1): `santhanam` (default) reverses the list in
  even signs (`k = odd ? p : 59 − p`); `phaladeepika` reads `SHASHTIAMSA_NAMES[p]` in every sign. Under
  `vargas.d60.countFrom = 'aries'` the D60 sign changes (V §3.6) but the names do not (they depend on p and the
  sign's parity only).
- **The D30 even-sign deities** follow their lords (V §2.1): an UNVERIFIED reading of BPHS 6.28 that BT2 inherits.

### 3.2 Derived properties (tested, §11)

- **One name per segment.** Under the default methods a varga's part start with no sign change occurs only in D2
  (unnamed), D10 and D24 at the start of an even sign (V §1.3), and there the two parts carry the same name (D10:
  `D10_DEITIES[9]` then `[(10 − 1 − 0)] = [9]`; D24: `[23 mod 12] = [11]` then `[11 − 0] = [11]`). So between two
  consecutive changes the name is constant, the next change's `fromName` equals the previous one's `toName`, and a
  lane segment can carry one name.
- **`fromName = toName` across a sign change** (the flip is real: the varga sign changes) at every sign start for D7,
  D16, D27, D30 and D60 (`santhanam`), at the start of an odd sign for D10 and D24, and at the start of a movable sign
  for D9 (dual Deva → movable Deva). Example: §10 BT2-T-01, D60 at Aq → Pi, `Chandrarekha (Indurekha)` on both sides.
  The UI may print one name there; the record keeps both.

---

## 4. BT5: the birthplace clock's reading (`wallAt`)

### 4.1 Request and refusals

`wallAt(req: WallAtRequest, opts: { signal?: CancelSignal } = {}): WallAt` (IC §4; validator IC §6: `ms` holds 1…512
integers, each in [−7 200 000, 7 200 000]).

1. **Unknown time.** `input.timeKnown === false` is INVALID_INPUT, message `wallAt: the birth time is unknown` (there
   is no t₀). [IMPL; §12 Q9]
2. Any error of the time resolution (AC §4.1–§4.4, §4.1.1 for an iṣṭakāla) is raised unchanged. A resolved time
   always has an offset `o`, so `birthWallMs` is never null for an answered request and every reading is a number.
3. `opts.signal`: checked once, before the time is resolved (the readings themselves take about 1 ms, §13); an aborted
   signal throws `TransitError('CANCELLED')`, message `The wall-clock reading was cancelled`. [IMPL]

### 4.2 Rule (normative)

```
WallAt = { wallMs: [ wall(ms[0]), wall(ms[1]), … ] }      same length and order as req.ms (duplicates kept)
```
`wall` is AC §1.4.7's function of the chart's input, its `ChartResult.time` (`offsetMinutes`, `jdUt`, `unpinned`)
and `settings.core.time` (`lmtPolicy`, `jdConversion`): the same function that gives `SensitivityChange.wallMs`,
`prevWallMs` and `nextWallMs`, so `wallAt` at any `atMs` of the chart equals that change's `wallMs`.
- `timeMode` `fixedOffset` and `lmt`: `wall(k) = birthWallMs + k` (one clock throughout).
- `timeMode` `zone`: `clock(k) = F(u0 + k)`, `F = effectiveOffsetFn(zone(place.tz), place.lon, lmtPolicy, place.lat)`
  (AC LM-5, with LM-4's birthplace mean time and LM-10's territories); with `time.unpinned.drift`,
  `o + F(u0 + k) − F(u0)`.
- `timeMode` `ishtakala`: `o + F(u0 + k) − F(u0)` with AC §4.1.1 IK-8's `u0`; `wall(0) = birthWallMs`, the IK-8 echo.
- Only the time is resolved: no position is computed, so BT5 is cheap (§13).
- Use (T1-06): the axis ticks at multiples of the tick step from t₀, and the probe's readout at BT6's
  `trialOffsetMs` (IC §10). A tick whose `wall(k) − birthWallMs − k` is not 0 carries its offset
  `o + change/60000` (AC §1.4.7 "Marking").

### 4.3 Edge cases

| Case | Result |
|---|---|
| A fall-back hour (New York 2024-11-03, Dublin 1916-10-01) | Readings repeat: two different k read the same wall time (BT5-T-01, T-03). |
| A spring-forward gap (Dublin 1916-05-21) | Readings jump: `wall(k) − wall(k − 1)` is 1 + 3 600 000 ms at the change (BT5-T-04). |
| A recorded time in a gap (AC §4.3, E12-X-C03) | `F(u0) ≠ o`: the readings are the zone's clock's, not `birthWallMs + k`. |
| The end of an LMT era (New York 1883-11-18) | The reading steps back by `60000·(o − F(after))` ms; under the default `birthplaceLongitude` `o = 4λ` (LM-4), under `zoneLmt` the zone's LMT (BT5-T-02). |
| An Irish birth 1880–1916 | DMT and Irish summer time from Europe/Dublin's own lines; a Belfast birth (Europe/London) reads the IRELAND territory's legal clock (AC LM-10). |
| A pinned offset with drift | Today's rules' changes added to the pinned offset (AC §1.4.7). |
| A leap second inserted between the birth and `u0 + k` (for example 2016-12-31 23:59:60 UTC) | A stated limitation of AC §1.4.7's definition: k counts UT1-elapsed ms (§1), while the clock also showed the inserted second. So `reading − clock` is +1 000 ms per leap second inserted in `(u0, u0 + k]` for k > 0, and −1 000 ms per leap second inserted in `(u0 + k, u0]` for k < 0 (none was inserted after 2016-12-31). **k > 0:** a `fixedOffset` 0 birth at 2016-12-31 23:30:00 reads 00:30:00.000 at k = 3 600 000, where the clock showed 00:29:59.000 (SWE: `swe.utc_to_jd` gives 3 599.99999 s of UT1 from 23:30:00 to 00:29:59 UTC); at k = 1 200 000, before the leap second, the reading (23:50:00.000) and the clock agree to well under 1 ms. **k < 0:** a `fixedOffset` 0 birth at 2017-01-01 00:30:00 reads 23:30:00.500 at k = −3 599 500, where the clock showed 23:30:01.49996 (SWE: `swe.utc_to_jd` gives 3 599.49997 s of UT1 from 23:30:01.5 to 00:30:00 UTC), so the label reads 23:30:00 where the clock's second was 23:30:01; at k = −1 200 000, after the leap second, the reading (00:10:00.000) and the clock agree to well under 1 ms. §14 item 8 asks INT to settle it in AC §1.4.7. |
| Polar, unknown anchor, sunrise | Not read: BT5 reads no position. |

---

## 5. VA1: the varga cells of the grahas (`SensitivityResult.vargaCells`)

### 5.1 Rule (normative)

Computed with `ChartResult.sensitivity` (AC §1.4.1 "When it is computed"), so never under an unknown time and never
for a BT6 trial chart (`sensitivity: false`). With `U_ms` the chart's:
```
vargaCells = [ { varga: V, body: b, changes: Ch(V, b) } : V in chart order, b in CANON, Ch(V, b) not empty ]
Ch(V, b)   = [ {atMs: k, wallMs: wall(k), from: c_{V,b}(k − 1), to: c_{V,b}(k), part?} :
               −U_ms < k ≤ U_ms, c_{V,b}(k − 1) ≠ c_{V,b}(k) ]         ascending in k
```
- Ordered by varga (chart order), then body (CANON). A cell with no change has no entry, so an absent entry means "the
  sign holds over ±U". `U = 0` gives `[]`.
- `part` is BT2's rule with `λ_b` in place of `λ_As` (§3.1).
- **The bodies** are the nine grahas, whatever `vargas.vimshopaka.includeNodes` says (T1-04 draws the node rows'
  sign glyphs). The Lagna's varga signs are not repeated here: they are the `lagna` facts, with their status, cap and
  polar rule (§12 Q10).
- **No cap.** A graha's list is short. The fastest, the Moon, moves at most 15.4°/day geocentric and, with AC §1.4.4's
  parallax rate of at most about 0.26°/h, about 21.6°/day topocentric (SWE, hourly over 2000–2003: 21.3 at the
  equator, 19.6 at 45°). Over ±6 h (U ≤ 21 600 s, AC §1.4.2) that is at most 7.7° or about 10.7°, so a cell has at
  most 39 or about 54 changes (D150, 0.2° parts) and at most 16 or about 22 in the Ṣoḍaśavarga (D60, 0.5° parts).
- A graha may change and change back: a station inside ±U (a retrograde re-entry, VA1-D-03), or under topocentric
  positions the diurnal parallax near a station (VA1-D-04). Each crossing on the grid is a change.

### 5.2 Reference algorithm (non-normative)

For each body b:
1. **Samples.** `k_j = −U_ms + j·3 600 000` for `j = 0, 1, …` while below `U_ms`, then `U_ms` itself; λ_b and its
   speed (SE's speed of the same call) at each.
2. **Stations.** In each step whose end speeds have opposite non-zero signs, find the station by bisection of the
   speed's sign on the integer grid; a sample with speed exactly 0 is a station. The stations cut `[−U_ms, U_ms]` into
   pieces on which λ_b is monotonic.
   - One station per 1-h step is assumed. It holds for the Sun, the Moon and the mean node (no station), for Me–Sa
     geocentric (stations at least 19.75 d apart, UT-7.1(a)), and for the topocentric diurnal stations near a
     planet's station, which are hours apart (VA1-D-04: 454 to 984 min). It fails for the true node's near-stations
     and 17-second artifacts (UT-7.1(a): the node moves below 6e-5° between the two stations in its survey; SWE puts
     the jump of the 2024-04-06 17:39:41 UT artifact at −3.1e-6° and of the 1950-05-02 06:37:22 UT one at +1.4e-5°,
     each inside 18 s of reversed speed) and for a merging pair of topocentric stations (two stations in one step,
     whose arc is below about 1.4e-5°, as worked below).
     - The merging-pair bound (derived). Let the two zeros of the speed f = λ′ lie Δ ≤ 1 h = 1/24 d apart. With
       |f″| ≤ M, |f(t)| ≤ M·(t − a)(b − t)/2 between them, so the arc between the stations is at most M·Δ³/12. Near a
       station the diurnal term dominates λ‴: M ≈ p·ω³ with the planet's horizontal parallax p ≤ 34″ (Venus at
       0.26 AU: 8.794″/0.26) = 9.4e-3° and ω = 6.30 rad/d, so M ≈ 2.4 °/d³ and the arc is at most about
       2.4 × (1/24)³ / 12 = 1.4e-5°.
   - **A bounded, accepted exception** (as UT-7.1(a)'s for the arcs). A crossing hidden by these failures is
     reported by the cross-check only when the two sides' samplings differ in whether they see the stations: the
     TypeScript samples every hour, the oracle every 30 min (`VA1_STEP_MS`), so an 18-s reversal usually falls
     between the samples of both. Where both miss it, both lists omit the change and its reversal and nothing reports
     it. That can happen only where a sign-change edge lies inside the hidden arc: within 6e-5° of the true node's
     longitude, or 1.4e-5° of a topocentric planet's, at the instant of the stations.
   - **A sample inside a reversal.** The samples lie at `−U_ms + j·3 600 000` from the birth, so one can fall inside
     a reversal (when U is a multiple of 3 600 s the birth itself, k = 0, is a sample). Then each step on either side
     of it ends in speeds of opposite signs and holds one station, found by bisection, and the arc is cut at both. A
     crossing inside the hidden arc stays the exception above. §11 item 3 checks two such births (2024-04-06 17:39:45
     and 17:39:50 UT, true node, U = 3 600 s, `vargas.experimental`) against a 1-s scan.
3. **Crossings.** On each piece, every part start of every charted varga between the piece's end longitudes (in its
   direction of motion) that is a sign-change edge of its varga (V §1.3): one root per distinct boundary longitude
   (bracketed in the piece, to below 0.1 ms), shared by the vargas that change there.
4. **Snap** on `c_{V,b}` as AC §1.4.5 snaps, in time order within the piece: `k = ceil(1000·s*)`; while
   `c(k − 1) ≠ v_before` decrement; while `c(k) = v_before` increment. Keep `−U_ms < k ≤ U_ms`.
5. Merge the pieces' changes per (V, b) in ascending k.

### 5.3 Edge cases

| Case | Result |
|---|---|
| Polar | Computed: no graha reads the Lagna (only the `lagna` facts are dropped, AC §1.4.4). |
| A station inside ±U near a part start | Two changes, the second reversing the first (VA1-D-03). |
| Retrograde motion (Ma–Sa in retrogression; the mean node always) | `from` is the later part's sign, `to` the earlier one's. |
| Ketu | Its own longitude `Rāhu + 180°`; its varga signs are not Rāhu's mirrored (V §2). |
| A body exactly on a boundary at the birth | The change at k = 0 is listed. |
| Merged parts (D2, D10, D24, V §1.3) | No change where the sign does not change. |
| The true node's jumps (UT-7.1(a)) | A jump across a part start is a grid change; §5.2 may miss it (§5.2 step 2: the bounded, accepted exception). |

---

## 6. VA2: the Viṃśopaka day range (`UnknownTimeResult.vimshopakaDayRange`)

### 6.1 Rule (normative)

Present whenever `UnknownTimeResult` is (an unknown birth time), always, whether or not any
`vargas.vimshopaka.*` key of UT-7.2 is listed. For each scheme S in `VIMSHOPAKA_SCHEMES` order (`shadvarga`,
`saptavarga`, `dasavarga`, `shodasavarga`) and each graha P with `chart.vargas.vimshopaka[S][P]` defined, in CANON
order (the seven; Rāhu and Ketu too under `vargas.vimshopaka.includeNodes`):

- **Evaluations** `E(S, P)`: the UT-7.2 Viṃśopaka walk, exactly. `[U0, U1)` (UT §3) cut at every instant at which one
  of the seven grahas changes D1 sign (the pieces; on a piece the seven D1 signs `d1` are read at its midpoint); the
  cells of the union partition of the vargas of the four schemes under their configured methods (UT-7.1(b)); on each
  piece, P's arc over the piece (UT-7.1(a), from λ_P at the piece's two ends and the stations inside it) and its
  touched cells; at each touched cell's midpoint x, `r = vimshopakaForPlanet(P, x, S, d1x, settings)` with
  `d1x = d1` and `d1x[P] = floor(x/30)` for a graha of the seven. Every touched cell of every piece is one evaluation.
- **Score.** `n(r) = the nearest integer to 40·r.score` (every score is a whole number of fortieths: the weights are
  multiples of ½ and the viśvas integers, V §7.1–§7.3, so `40·r.score` is within 1e-11 of an integer and no tie
  arises). `score = { lo: min n / 40, hi: max n / 40 }` over `E(S, P)`.
- **Grades.** The distinct values of `vimshopakaGrade(n / 40, vargas.vimshopaka.grading)` over `E(S, P)`, sorted by
  their band, lowest first (`bphs4`: notAuspicious, someGood, mediocre, whollyFavourable; `santhanam8`: Atiheena,
  Heena, Atiswalpa, Swalpa, Madhya, Atimadhya, Poorna, Atipoorna; V §7.3). Equivalently the grades of the distinct
  scores in ascending order, since the grade is non-decreasing in the score. A band the day skips is not listed.
- **Contributions.** One entry per varga of `chart.vargas.vimshopaka[S][P].contributions`, in that order:
  `{ varga, weight, vishwa: { lo, hi } }`, `weight` the record's and `lo` / `hi` the least and greatest
  `contributions[j].vishwa` over `E(S, P)` (integers 0–20).
- **Consequences** (tested, §11):
  - `score.lo < score.hi` iff `vargas.vimshopaka.<S>.<P>` is listed in `indeterminate`, and `grades.length > 1` iff
    `vargas.vimshopaka.<S>.<P>.grade` is. So `lo = hi` exactly where the key is not listed (IC §5).
  - The working chart's own score lies in `[lo, hi]` (its instant is in the window and its cell is touched).
  - `Σ weight · vishwa.lo / 20 ≤ score.lo` and `score.hi ≤ Σ weight · vishwa.hi / 20` (T1-04: the step fill at
    `vishwa.lo` lies at or under the lowest score). Equality needs every lowest viśva at one instant, which the day
    need not give.

### 6.2 Edge cases

| Case | Result |
|---|---|
| The score changes while P stays in its cells | A D1 sign change of the lord of one of P's varga signs flips the tatkālika relation (BPHS 3.56): VA2-D-01, the Sun on 1980-03-16 (12.8 → 10.0 when the Moon enters Pisces). |
| P changes D1 sign | Its own d1 changes on the cell's side (the pieces cut there; `d1x[P]` from x). Saturn 1980-03-15 (Vi → Le R). |
| A station inside the window | P's arc is UT-7.1(a)'s closed `[lo, hi]` over the samples and stations: every cell the graha reaches is evaluated. |
| The true node with `includeNodes` | UT-7.1(a)'s near-station exception applies (an arc short by below 6e-5°). |
| A repeated or a short civil date (UT §3: Apia 1892, a DST day) | The window is that date's `[U0, U1)`, up to 50 h, or 23 h. |
| Polar | Computed: Viṃśopaka reads no Lagna and no sunrise. |
| `dignityMode = exaltMtOwnFull` | Viśva 0 in debilitation, so a score below 5 and `notAuspicious` / `Heena` can occur. |
| `horaSpecial` | The D2 part is read from x; every scheme holds D2, so its 15° boundaries are cell boundaries. |

---

## 7. Output (exact strings)

BT1, BT5, VA1 and VA2 return numbers, sign indices and the IC types; their only strings are:
- BT2 `fromName` / `toName`: V §5 and §5.1 table strings (§3.1).
- VA2 `grades`: the `vimshopakaGrade` values (`notAuspicious`, `someGood`, `mediocre`, `whollyFavourable`;
  `Atiheena` … `Atipoorna`). The renderer's words (`GRADE_WORDS`, `gradeBandsTitle`) are unchanged.
- The refusal messages of §2.1 and §4.1 (ASCII): the two unknown-time refusals, the `windowSec` refusal and the two
  cancellations.

---

## 8. The seams and their cost

- `src/engine/sensitivity.ts`:
  - the changes of one fact over (−limit, limit] with a cap: `windowChanges(plan, prevMs, nextMs, limitMs, cap, wall)`.
    The chart's ±U lists take it through `factWindow` (U, 16) and BT1's through `sensitivityWindowFacts` (W, 64), so
    the two share one code path;
  - BT2: `windowChanges`' change builder sets `part` from `name_V` at k − 1 and k (the fact plan's `partName`);
  - VA1: `vargaCellsOf(src, uMs, wall)`, called by `computeSensitivity` after the facts;
  - BT1's core, `sensitivityWindowFacts(chart, wMs, cap, beforeFact)`: the facts of a chart computed with
    `sensitivity: true` (the one check that it has a sensitivity result is here), with `changes` replaced by
    `windowChanges`' over (−W, W], every other field kept; the fact plans are rebuilt from the chart itself;
    `beforeFact` is the request's cancellation check. (`windowFacts` in `unknownTime.ts` is another function: the
    unknown-time window builder.)
  - the clock labels: `wallLabeller(input, time, settings)` (AC §1.4.7; null readings when the time has no offset)
    and `resolvedWallLabeller`, the same function typed for a time with an offset, which every resolved time has,
    so its readings are never null.
- `src/engine/sensitivityWindow.ts`: `sensitivityWindow(req, opts)` computes the chart (`sensitivity: true`) and
  replaces each fact's `changes` with `sensitivityWindowFacts`' (§2.2); `wallAt(req, opts)` resolves the time only
  and applies `resolvedWallLabeller` to the request's input and its resolved time (§4.2; for an iṣṭakāla the labeller
  reads the resolved JD, never `input.dateTime`).
- `src/engine/unknownTime.ts`: the Viṃśopaka walk (UT-7.2) runs for VA2 whether or not a key is open, and collects
  `n`, the grades and the viśva extremes per (S, P) from the evaluations it already makes; the keys are then read off
  the same evaluations (§6.1 consequences). Shared file with IR-AV (IC §18.9; §14 item 4).
- `src/engine/dumpExt/sensitivityWindow.ts`: `sensitivityWindowExtDump` (§9).
- Oracle: `oracle/py/sensitivity.py` gains `sensitivity_window_ext(case)`, the BT1 window, the V §5 name tables (the
  oracle's `vargas.py` has none; written from V §5 and §5.1) and VA1; `oracle/py/unknown_time.py` gains
  `vimshopaka_day_range_of(sky, U0, U1, overrides)` and `vimshopaka_day_range(case)`: its own Viṃśopaka walk (UT-7.2's
  pieces, `d1_pieces`, the arcs, `piece_arc`, and the touched cells) under the configured `vargas.vimshopaka.*`
  settings and varga methods. It stands beside `vimshopaka_keys`, the oracle's walk for the UT-7.2 keys, which reads
  the default settings and collects its own values (a score as `round(score·1e6)`). So on the oracle side §6.1's
  "listed iff `lo < hi`" consequence links two walks and holds under the default settings only, where the oracle
  tests check it (`oracle/tests/test_vimshopaka_day_range.py`).
- Nothing in the renderer computes any of this (D24): S9 and S12 format the records.

---

## 9. Cross-check section (the ARCHITECTURE text): `sensitivity-window-ext`

Optional top-level key `"sensitivity-window-ext"` of each case object in the canonical dump (IC §13; the case's
input, ΔT fixing and settings; `opts.sensitivity = true`; U is the case's `core.birthTimeUncertaintySec`, dump cases
carrying no `timeAccuracyMin`). TypeScript: `src/engine/dumpExt/sensitivityWindow.ts` `sensitivityWindowExtDump`.
Python: `oracle/py/sensitivity.py` `sensitivity_window_ext(case)`, from the oracle's own Lagna, Moon, grahas
(`astro.positions`), varga signs and name tables, and for `vimshopaka_day_range` `oracle/py/unknown_time.py`
`vimshopaka_day_range(case)`; it reads nothing from the TypeScript side.

```
"sensitivity-window-ext": {
  "window": {                                                   // BT1 + BT2, W = 3600 s
    "window_sec": 3600,
    "facts": [ { "fact": str, "varga": str | null, "value": int,
                 "prev_ms": int | null, "next_ms": int | null, "horizon_ms": int | null,
                 "status": "stable" | "unstable" | "belowResolution",
                 "changes": [ [at_ms, from, to, from_name, to_name], … ] | null }, … ] },
  "varga_cells": [ [varga, body, [ [at_ms, from, to, from_name, to_name], … ] ], … ],    // VA1 + BT2, at U
  "vimshopaka_day_range": {                                     // VA2, the case's civil day as UT-12's window
    "<scheme>": { "<P>": { "score": [lo, hi], "grades": [str, …],
                           "contributions": [ [varga, weight, vishwa_lo, vishwa_hi], … ] }, … }, … }
}
```
- Keys in exactly this order; `facts` in AC §1.4.1 order; `varga_cells` in §5.1's order; schemes in
  `VIMSHOPAKA_SCHEMES` order and grahas in CANON order, only those with a record; `contributions` in the record's
  order. `from_name` and `to_name` are `null` where `part` is absent. `from` / `to` are `null` only for the vāra
  (AC §1.4.6).
- **Comparison.** Every leaf is an int, a string, `null`, a `weight` (a multiple of ½, exact in binary) or a VA2
  score bound (`n / 40` with integer n). Integers (a number both sides write as one), strings and `null` are
  compared exactly. The other numbers, a `weight` that is not whole and the score bounds, are the same double on
  both sides, and compare.py compares them at its 1e-9 absolute float default (the section has no `TOLERANCE` hook).
  That is far below their steps (½ and 1/40 = 0.025), so a different weight or n is always reported. On the 1-ms grid
  both sides return the same integers as long as they see the same SE values (the pinned-ΔT contract), as for
  `sensitivity-ext` (AC §1.4.10); a 1-ms difference is reported, never absorbed.
- **Not dumped.** BT5 and every `wallMs`: a dump case is an instant with a fixed offset and a synthetic place, so its
  clock never changes and `wall(k) = birthWallMs + k`; AC §1.4.10 leaves the wall labels out for the same reason.
  BT5 is checked by both sides' unit tests on the §10.3 zone vectors (§11). The chart's own ±U change names are the
  same function as BT1's and are checked by a TypeScript unit test.
- **VA2's window** is `unknown-ext`'s (UT-12): `x = jd_ut + 0.5 + o/24`, `JDN = floor(x)`, `U0 = JDN − 0.5 − o/24`,
  `U1 = U0 + 1`, the case's fixed offset `o` and its settings; the walk is UT-7.2's on the case's chart bodies.
- **Variant sweep** (IR-BT's own new file `oracle/variants/sensitivityWindow.json`, `sections:
  ["sensitivity-window-ext"]`), patches: `core.birthTimeUncertaintySec` 0, 3600 and 21600 (U = 0, U = W, U > W);
  `vargas.experimental = true` (D150: BT1's cap and VA1's longest lists); `core.positions.topocentric = true`;
  `core.nodes.type = 'true'`; `vargas.d3.method = 'jagannatha'` (D3 names absent); `vargas.d60.countFrom = 'aries'`;
  `vargas.shashtiamsa.natureSource = 'phaladeepika'`; `vargas.vimshopaka.saptavargaWeights = 'chapter6Order'`,
  `includeNodes = true`, `dignityMode = 'exaltMtOwnFull'`, `horaSpecial = true`, `grading = 'santhanam8'`;
  `core.sunrise.definition = 'upperLimbRefracted'` (the vāra changes); `core.ayanamsa.mode = 'RAMAN'`. Each module's
  `VARIANTS` declares exactly the leaves it honours for this section.
- Dump cases have a known time (UT-12 derives VA2's window from the case's instant), so BT1's and BT5's refusals are
  unit-tested only.

---

## 10. External vectors (`test/fixtures/external/IR-BT.json`, written in the code step)

Every derived value below is worked with SWE by the method of §10.0, from §1–§6, V, JM and UT only (no repository
code). Ms values are from the birth; a wall reading is printed as the birthplace clock's time to the ms, and its label
is that time truncated to the second (AC §1.4.7).

### 10.0 Method of the derived values

Stated so that a reader can re-derive every derived value with SWE alone.
- **Set-up.** `swe.set_ephe_path('resources/ephe')`, `swe.set_sid_mode(swe.SIDM_LAHIRI)`. A birth's `jdUt` is
  `swe.utc_to_jd(y, m, d, h, mi, s, swe.GREG_CAL)[1]` of its UTC instant (the wall time minus the offset), and grid
  instant k is `jd(k) = jdUt + k / 86400000` (§1).
- **Longitudes.** A graha: `swe.calc_ut(jd(k), body, FLG_SWIEPH | FLG_SIDEREAL | FLG_SPEED)`, the longitude `x[0]`
  and the speed `x[3]`; Rāhu `MEAN_NODE`, Ketu Rāhu + 180°; VA1-D-04 adds `FLG_TOPOCTR` after
  `swe.set_topo(lon, lat, elevation)`. The Lagna (BT1-P-01, BT2-T-01): `swe.houses_ex2(jd(k), lat, lon, b'W',
  FLG_SIDEREAL)`, the ascendant `ascmc[0]`.
- **Varga signs and names.** V §1.3, §2, §2.1, §5 and §5.1 as written: `s = floor(λ / 30)`, `d = λ − 30·s`, the part
  `p = min(floor(d·N / 30), N − 1)`, and V §2.1's D30 segments.
- **Changes on the grid** (BT1, BT2, VA1). `c(k)` is read at a fixed step over the window (the Lagna every 1 000 ms,
  a graha every 60 000 ms, VA1-D-04's Mars every 10 000 ms); in each step whose two ends differ, a bisection on the
  integer grid finds the first k at which `c(k)` differs from the step's start. The change is `(k, c(k − 1), c(k))`
  with the names of `λ(jd(k − 1))` and `λ(jd(k))`, and its wall reading `birthWallMs + k` (Asia/Kolkata had no
  clock change). A change and its reversal inside one step would be missed: the stations of VA1-D-03 and D-04 were
  located first (below), and the changes near them lie hours apart. VA1-P-01's Moon: a bisection on the integer
  grid over ±1 h for the first k at which `λ_Mo(jd(k))` has reached the boundary (Pi 6°40′, Ta 0°).
- **Stations.** VA1-D-03: the speeds of Me–Sa sampled daily from 1970-01-01 to 2030-01-01, each sign change bisected
  (60 halvings), and a station kept when its D60 sign differs from the D60 sign 6 h before and 6 h after, these two
  being equal. VA1-D-04: the sign of Mars's topocentric speed at 1-min steps over ±36 h.
- **The Viṃśopaka day range** (VA2, §10.4): §6.1 with V's and JM's tables, under the defaults.
  - The window: `U0 = swe.utc_to_jd` of (D − 1) 18:30 UTC and `U1` of D 18:30 UTC, the IST civil day D.
  - The pieces: the seven grahas at the 25 hourly instants from U0 to U1; in a step whose D1 signs differ, the
    crossing bisected (50 halvings) and the window cut there; the seven D1 signs `d1` read at each piece's midpoint.
    (No speed changed sign at 15-min steps, so no station falls inside either window.)
  - The cells: P's arc on a piece runs from `λ_P` at the piece's start `la` to `la + wrap180(λ_P(end) − la)`; every
    cell of the union partition (every part start `30·s + j·30/N` of the 16 Ṣoḍaśavarga vargas and V §2.1's D30
    segment starts) that meets the arc is evaluated at its midpoint x, with `d1x = d1` and `d1x[P] = floor(x / 30)`.
  - The viśva of P in a varga sign v (V §7.2): 20 when P owns v (Su Le; Mo Cn; Ma Ar, Sc; Me Ge, Vi; Ju Sg, Pi;
    Ve Ta, Li; Sa Cp, Aq). Otherwise, with L the lord of v: the natural relation of L to P (JM §3.1's table, row P)
    and the tatkālika one, friend iff `(d1x[L] − d1x[P]) mod 12 + 1` is 2, 3, 4, 10, 11 or 12 (JM §3.2), combined as
    JM §3.3: friend and friend 18, neutral and friend 15, friend and enemy or enemy and friend 10, neutral and enemy
    7, enemy and enemy 5.
  - The score: `n = Σ 2·weight·viśva` (= 40·score, an integer) with V §7.1's default weights in the record's order:
    V §7.1's row order, except `saptavarga` (`santhanamTable`), whose order is D1, D2, D3, D9, D12, D30, D7.
  - Per scheme and graha: the least and the greatest n over the evaluations (`score = n / 40`); the `bphs4` grades of
    the distinct scores (V §7.3: below 5 notAuspicious, [5, 10) someGood, [10, 15] mediocre, above 15
    whollyFavourable); each contribution's least and greatest viśva; and `scoresTaken`, every distinct score,
    ascending.
  - An independent check in the review of 2026-12-11 sampled the seven longitudes every 30 s over `[U0, U1)`,
    bisected each step in which a D1 sign or a scheme varga sign changed, evaluated both sides of each change, and
    reproduced every VA2-D-03 score, viśva range and `scoresTaken` exactly.

### 10.1 BT1 and BT2

**BT1-P-01** (published, JHB; positions derived). Pune 1991-03-14 06:22:00 IST (GeoNames Pune 18.51957° N
73.85535° E, Asia/Kolkata, as E12-X-P01), `core.birthTimeUncertaintySec` 180, `windowSec` 1800. SWE: jdUt (UT1)
2448329.5361166038; Lagna 321.05157604837166° (Aq 21.0516°): D1 Aq, D9 Ar (Aquarius is airy and counts its D9 from
Libra, part 6).
- `lagna` D9: `value` 0 (Ar), `prevMs` −200 760, `nextMs` 434 162, `status` `stable` (both edges beyond ±180 s; the
  chart's own list is `[]`). BT1 `changes`, six (at, from → to, `part`, wall):

  | atMs | from → to | Lagna | fromName → toName | wall (IST) |
  |---:|---|---|---|---|
  | −1 485 535 | Cp → Aq | Aq 13°20′ | Manushya → Rakshasa | 05:57:14.465 |
  | −840 350 | Aq → Pi | Aq 16°40′ | Rakshasa → Deva | 06:07:59.650 |
  | −200 760 | Pi → Ar | Aq 20° | Deva → Manushya | 06:18:39.240 **[P]** 6:19 |
  | 434 162 | Ar → Ta | Aq 23°20′ | Manushya → Rakshasa | 06:29:14.162 **[P]** 6:29 |
  | 1 065 359 | Ta → Ge | Aq 26°40′ | Rakshasa → Deva | 06:39:45.359 |
  | 1 693 783 | Ge → Cn | Pi 0° | Deva → Rakshasa | 06:50:13.783 |

  The names: Aquarius is fixed (Manushya, Rakshasa, Deva by `p mod 3`), Pisces dual (Rakshasa first) (V §5, BPHS 6.12).
- `lagna` D1: `value` 10, `prevMs` −4 140 031 (05:12:59.969), `nextMs` 1 693 783, `stable`; BT1 `changes` one,
  1 693 783 Aq → Pi, wall 06:50:13.783 **[P]** "about 6:50", no `part`.
- Tolerances on the published times as E12-X-P01 (D9 ±60 s, D1 ±90 s against the label); the derived ms exactly.
- The same birth at `windowSec` 7200: D1 two changes (−4 140 031 Cp → Aq, 1 693 783 Aq → Pi); D3 seven; D9 22; D60
  147, so `changes = null`.
- SWE note: E12's informational figures (−200.3 s, +434.6 s, +1694.3 s) used `julday` (UTC as UT); UT1 − UTC was
  +0.47 s, which moves every edge 0.47 s earlier from the birth: −200.76, +434.16, +1693.78 s here.

**BT2-T-01** (text: BPHS 6.7–8, 6.33–41 through V §5, §5.1; the same instants). At W = 1800 s the same birth's D60
fact has 38 changes (listed, ≤ 64) and D3 two:
- −200 760 (Aq 20°): D60 Ta → Ge, `Vishadagdha` → `Kulanasa` (Aquarius odd: parts 39 → 40, #40 → #41); D3 Ge → Li,
  `Agastya` → `Durvasa`.
- 1 693 783 (Aq 30° = Pi 0°): D60 Cp → Pi, `Chandrarekha (Indurekha)` → `Chandrarekha (Indurekha)` (Aquarius odd part
  59 = #60; Pisces even part 0 = `59 − 0` = #60): a flip with one name (§3.2); D3 Li → Pi, `Durvasa` → `Narada`.
- −9 836 (06:21:50.164, Aq 21°): D60 Cn → Le, `Vamsakshaya` → `Utpata`; +85 477 (06:23:25.477, Aq 21°30′): Le → Vi,
  `Utpata` → `Kaala`. Under `natureSource = 'phaladeepika'` Aquarius is odd, so the names are the same; under it a
  Pisces part p reads `SHASHTIAMSA_NAMES[p]`, so at 1 693 783 the names are `Chandrarekha (Indurekha)` → `Ghora`.
- With `vargas.d3.method = 'jagannatha'` the D3 changes carry no `part`.

### 10.2 VA1

**VA1-P-01** (published, DRIK-DP; ms derived). New Delhi (Drik Panchang's printed place 28°38′08″ N 77°13′28″ E,
216 m, Asia/Kolkata, as E12-X-M01), `zone`, `core.birthTimeUncertaintySec` 900. A nakṣatra pāda is 3°20′ of the
Moon's longitude from Ar 0°, the span of one navāṃśa, so a pāda end is a change of the Moon's D9 sign (its D9 sign is
`padaIndex mod 12`), and a Moonsign end is a change of its D1 sign. Births 10 min before and 10 min after each
published minute M put the change inside ±U, as E12-X-M01 … M12 do. The Moon's D1 and D9 entries of `vargaCells`
are exactly these (no D1 entry on 06-01):

| published (DRIK-DP) | birth (IST) | entry | atMs | from → to | names | wall (IST) |
|---|---|---|---:|---|---|---|
| "Uttara Bhadrapada upto 10:25 AM" (2024-06-01; pāda 100 → 101) | 10:15 | D9 Mo | 641 104 | Le → Vi | Manushya → Deva | 10:25:41.104 **[P]** 10:25 |
| the same | 10:35 | D9 Mo | −558 896 | Le → Vi | Manushya → Deva | 10:25:41.104 **[P]** 10:25 |
| "Krittika upto 04:14 AM, Jun 05" and "Mesha upto 04:14 AM, Jun 05" (pāda 8 → 9; Ar → Ta) | 06-05 04:04 | D1 Mo, D9 Mo | 594 089 | Ar → Ta; Sg → Cp | none; Rakshasa → Manushya | 04:13:54.089 **[P]** 04:14 |
| the same | 06-05 04:24 | D1 Mo, D9 Mo | −605 912 | Ar → Ta; Sg → Cp | none; Rakshasa → Manushya | 04:13:54.088 **[P]** 04:14 |

- Working (V §2, §5, BPHS 6.12): pāda 100 (Uttara Bhadrapada 1) is Pi 3°20′–6°40′. Pisces is watery and counts its
  D9 from Cancer: part 1 Le, part 2 Vi; Pisces is dual (Rakshasa, Manushya, Deva by `p mod 3`): Manushya → Deva.
  Pāda 8 (Kṛttikā 1) is Ar 26°40′–30°: Aries counts from itself, part 8 Sg, movable (Deva, Manushya, Rakshasa):
  Rakshasa. Pāda 9 (Kṛttikā 2) is Ta 0°–3°20′: Taurus is earthy and counts from Capricorn, part 0 Cp, fixed
  (Manushya, Rakshasa, Deva): Manushya. D1 carries no names.
- Tolerance as E12-X-M01: the label (the wall reading truncated to the second) minus the published minute within
  ±60 s, so `atMs` in [540 000, 660 999] for the earlier birth and [−660 000, −539 001] for the later. SWE puts the
  crossings 41.1 s after and 5.9 s before the published minutes (AC §1.4.13 reports −15.8 to +41.2 s over E12's
  twelve rows). The derived ms hold exactly with either build's ΔT: the geocentric Moon follows TT, which
  `swe.utc_to_jd` fixes from UTC alone (as VA1-D-03).

**VA1-D-01** (derived). The reference chart (Chennai 13.0878° N 80.2785° E, 6 m, 1987-08-23 04:52:00 IST, jdUt
2447030.473605839; default U = 300 s). The Ṣoḍaśavarga entries of `vargaCells` are exactly one:
`{varga: 'D27', body: 'Mo', changes: [{atMs: 57 972, from: 1 (Ta), to: 2 (Ge), part: {Bhaga → Pitara}}]}`, wall
04:52:57.972. Working: the Moon reaches 108.888888939° = Cn 18°53′20″; Cancer is watery and counts its D27 from
Capricorn, parts 16 → 17 give Ta → Ge; Cancer is even, so the names read `list[26 − p]`: `[10]` Bhaga, `[9]` Pitara
(V §5, BPHS 6.24–26). (The extras D5–D144 are compared by the cross-check, not by this vector.)

**VA1-D-02** (derived). The same chart with `core.birthTimeUncertaintySec` 3600. Ṣoḍaśavarga entries, in order:

| varga, body | atMs | from → to | λ at the change | names |
|---|---:|---|---|---|
| D16 Su | −1 424 203 | Li → Sc | Le 5°37′30″ | Siva → Surya |
| D16 Mo | −950 814 | Cp → Aq | Cn 18°45′ | Siva → Vishnu |
| D24 Mo | −950 814 | Vi → Li | Cn 18°45′ | Govinda → Vrishadhwaja |
| D27 Mo | 57 972 | Ta → Ge | Cn 18°53′20″ | Bhaga → Pitara |
| D27 Ve | −332 854 | Le → Vi | Le 5°33′20″ | Chandra → Isa |
| D40 Mo | −950 814 | Li → Sc | Cn 18°45′ | Vishnu → Chandra |
| D45 Mo | −1 556 114; 3 285 703 | Cn → Le; Le → Vi | Cn 18°40′; Cn 19°20′ | Brahma → Siva; Siva → Vishnu |
| D60 Mo | −2 766 772; 864 960 | Cn → Le; Le → Vi | Cn 18°30′; Cn 19° | Maheswara → Vishnu; Vishnu → Brahma |
| D60 Me | 3 451 876 | Sg → Cp | Le 8°30′ | Amrita → Indu |

Working (V §2 and §5): Leo is fixed (D16 from Le: parts 2 → 3; odd: `list[p mod 4]`); Cancer movable (D16 from Ar,
parts 9 → 10; even: `list[(15 − p) mod 4]`); Cancer even (D24 from Cn, parts 14 → 15; `list[11 − (p mod 12)]`;
D40 from Li, parts 24 → 25; `list[p mod 12]`); Leo fiery (D27 from Ar, parts 4 → 5; odd: `list[p]`); Cancer movable
(D45 from Ar, parts 27 → 28 → 29; `list[p mod 3]`); D60 from the sign itself (Cancer even: #24 → #23 → #22; Leo odd:
#17 → #18).

**VA1-D-03** (derived; a station and a retrograde re-entry). New Delhi (28.6139° N 77.2090° E, 216 m, Asia/Kolkata)
2020-09-10 03:48:00 IST, jdUt 2459102.429164505, `core.birthTimeUncertaintySec` 21600, geocentric. Mars stands
still at Ar 4.000253606° (speed +9.56e-7 °/day at the birth; retrograde from +5 586 ms); at ±6 h it is at
3.999793456° and 3.999793522°. Ar 4° is a part start of D45 (`4·45/30 = 6`) and of D60 (`4·60/30 = 8`) and of no
other Ṣoḍaśavarga varga. Mars's entries:
- D45: −16 033 119 Vi → Li (`Vishnu` → `Brahma`), wall 2020-09-09 23:20:46.881; +16 039 078 Li → Vi (`Brahma` →
  `Vishnu`), wall 08:15:19.078. Aries is movable: parts 5 → 6, `list[p mod 3]` of Brahma, Siva, Vishnu.
- D60: the same two instants, Sc → Sg (`Kulaghna` → `Garala`, #8 → #9) and Sg → Sc (`Garala` → `Kulaghna`).
- How the birth was found: an SWE search over the stations of Me–Sa from 1970 to 2030 (daily speed samples, the
  station bisected) for a station whose D60 sign differs from the D60 sign 6 h before and 6 h after, these two being
  equal. It found three: Venus 2014-01-31 20:50 UT (Sg 19.4995°), Mars 2020-09-09 22:18 UT (Ar 4.000254°) and
  Mercury 2028-06-14 06:06 UT (Ta 13.4980°). The birth is the Mars station's minute.

**VA1-D-04** (derived; topocentric). VA1-D-03 with `core.positions.topocentric = true`. Over ±36 h the topocentric
speed of Mars changes sign at −1 679, −1 225, −367, +350, +955 and +1 939 min from the birth (the diurnal parallax
near the geocentric station; consecutive ones 454 to 984 min apart, so at most one per 1-h step). Inside ±6 h one
station falls (+350 min) and the longitude passes Ar 4° once: D45 −4 425 557 Li → Vi (`Brahma` → `Vishnu`) and D60
−4 425 557 Sg → Sc (`Garala` → `Kulaghna`), wall 02:34:14.443. The geocentric re-entry pair of VA1-D-03 is gone: the
same birth, two position settings, different lists.
- **ΔT.** The topocentric instant depends on ΔT through the Earth's rotation (the parallax), the geocentric ones of
  VA1-D-03 do not (they follow TT, which `swe.utc_to_jd` fixes from UTC alone). SWE's ΔT at this birth is
  69.37076335253535 s (pyswisseph 2.10.03); the engine's sweph 2.10.04 has 69.37110 s (ARCHITECTURE: the two builds'
  ΔT tables differ), so its jdUt is 0.34 ms earlier and its change falls at −4 425 556. The unit test runs VA1-D-04
  with ΔT pinned to SWE's value (`withUserDeltaT`, the dump's pinned-ΔT contract) and expects −4 425 557 exactly; it
  also checks that the engine's own ΔT moves the change by at most the 1 ms that a 0.34 ms shift of the grid can.

### 10.3 BT5 (text: the clock rules applied; every reading worked from AC §1.4.7)

**BT5-T-01** (USC-260A, USC-261-263; E12-X-C01's birth). New York (40.7128° N 74.0060° W, 10 m), `zone`
America/New_York, 2024-11-03 01:30:00, `offsetChoice` −240 (EDT): `o = −240`, `u0 = 05:30:00Z`. US clocks went from
02:00 EDT to 01:00 EST at 06:00:00Z.

| ms | u0 + ms | clock | wallMs (2024-11-03) | change |
|---:|---|---:|---|---:|
| −1 800 000 | 05:00:00Z | −240 | 01:00:00.000 | 0 |
| 0 | 05:30:00Z | −240 | 01:30:00.000 | 0 |
| 1 799 999 | 05:59:59.999Z | −240 | 01:59:59.999 | 0 |
| 1 800 000 | 06:00:00Z | −300 | 01:00:00.000 | −3 600 000 |
| 7 474 000 | 07:34:34Z | −300 | 02:34:34.000 | −3 600 000 |

The last row is AC §1.4.7's example (the D1 Lagna change). As `fixedOffset` −240 the same `ms` read 01:00:00.000,
01:30:00.000, 01:59:59.999, 02:00:00.000 and 03:34:34.000.

**BT5-T-02** (TZ-MAIN `Z America/New_York -4:56:2 - LMT 1883 N 18 17u`; AC LM-4, LM-5). The same place, `zone`,
1883-11-18 11:30:00.
- Default `lmtPolicy = 'birthplaceLongitude'`: `o = 4λ = −296.024` (LM-4, `k = 0`), `u0 = 11:30:00 + 4:56:01.440 =
  16:26:01.440Z`. `ms` 2 030 000: `u = 16:59:51.440Z`, mean time, wall 12:03:50.000. `ms` 2 040 000: `u =
  17:00:01.440Z`, EST: change `floor(60000·(−300 + 296.024) + 0.5) = −238 560`, wall 11:30:00 + 34:00 − 3:58.560 =
  12:00:01.440.
- `lmtPolicy = 'zoneLmt'`: `o = −296.0333…` (−4:56:02), `u0 = 16:26:02Z`; the same `ms` read 12:03:50.000 and
  12:00:02.000 (change −238 000). The clocks of the day read noon twice.

**BT5-T-03** (TZ-MAIN Europe/Dublin `-0:25:21 1 IST 1916 O 1 2s`, then `0 G %s`: Irish summer time, +0:34:39, ended at
02:00 DMT = 02:25:21Z and the clocks went from 03:00:00 back to 02:25:21 GMT). Dublin (53.3331° N 6.2489° W),
`zone` Europe/Dublin, 1916-10-01 02:30:00, a repeated wall time:
- `offsetChoice` 34.65 (the first 02:30, IST): `u0 = 01:55:21Z`. `ms` 1 799 999 → 02:59:59.999; 1 800 000 → 02:25:21.000
  (change `floor(60000·(0 − 34.65) + 0.5) = −2 079 000`); 3 600 000 → 02:55:21.000.
- `offsetChoice` 0 (the second 02:30, GMT): `u0 = 02:30:00Z`. `ms` −279 001 (`u = 02:25:20.999Z`, IST) → 02:59:59.999
  (change +2 079 000); −279 000 → 02:25:21.000; −1 → 02:29:59.999.

**BT5-T-04** (TZ-MAIN `-0:25:21 - DMT 1916 May 21 2s`; IE-1880 for DMT's legal status). Dublin, `zone`, 1916-05-21
01:30:00 (DMT, `o = −25.35`, `u0 = 01:55:21Z`): `ms` 1 799 999 → 01:59:59.999; 1 800 000 (`u = 02:25:21Z`, IST) →
03:00:00.000 (change `floor(60000·(34.65 + 25.35) + 0.5) = +3 600 000`). The wall times 02:00:00–02:59:59.999 never
showed.

### 10.4 VA2 (derived; Chennai with an unknown time, UT's own vectors' dates)

Chennai (13.0878° N 80.2785° E, 6 m, Asia/Kolkata), `timeKnown = false`, defaults (`bphs4`, `santhanamTable`,
`ownOrRelationship`, no nodes). The window is the IST civil day, `[U0, U1)` = `[D−1 18:30Z, D 18:30Z)`. Over it
(SWE): 1980-03-15, Saturn retrograde Vi 0.0169° → Le 29.9377° (Leo from 05:07:39 IST), the Moon Aq 2.28° → 17.28°,
the Sun Pi 0.76° → 1.75°, Mars Le 5.55° → 5.27° R, Mercury Aq 15.02° → 14.58° R, Jupiter Le 9.32° → 9.20° R, Venus
Ar 15.32° → 16.42°; 1980-03-16, the Moon Aq 17.28° → Pi 2.49° (Pisces from 20:04:48 IST), the Sun Pi 1.75° → 2.75°,
Mars Le 5.27° → 5.00° R (Le 4.9985° at the end: it passes Le 5°, a part start of D12, D24, D30 and D60), Mercury
Aq 14.58° → 14.23° R, Jupiter Le 9.20° → 9.09° R, Venus Ar 16.42° → 17.51°, Saturn Le 29.94° → 29.86° R; no other D1
change. No station inside either window (speed signs at 15-min steps).
- The two ingress times are IST clock readings (UTC + 5:30) truncated to the second, as UT-7.2 prints the Moon's. SE's
  UT1 instants of the crossings, through `swe.jdut1_to_utc`, are 23:37:39.290 UTC on 03-14 and 14:34:48.616 UTC on
  03-16, so 05:07:39.290 and 20:04:48.616 IST. (UT1 + 5:30 read as a clock would give 05:07:39.757 and 20:04:49.079:
  UT1 − UTC was about +0.47 s. AC §1.4.7's labels, which add UT1-elapsed ms to the window's start, would read
  05:07:39.289 and 20:04:48.614; the 1 and 2 ms are UT1 − UTC's drift since the window's start.)

**VA2-D-01** (1980-03-16, `shadvarga`, every graha: `score`, `grades`, then viśva lo–hi in the record's order
D1, D2, D3, D9, D12, D30; weights 6, 2, 4, 5, 2, 1):

| P | score | grades | D1 | D2 | D3 | D9 | D12 | D30 |
|---|---|---|---|---|---|---|---|---|
| Su | 10.0–12.8 | mediocre | 10 | 10–18 | 10 | 10–18 | 10 | 10 |
| Mo | 9.2–12.3 | someGood, mediocre | 7 | 20 | 7–15 | 7–20 | 7–18 | 7–15 |
| Ma | 8.8–9.25 | someGood | 10 | 10 | 10 | 7 | 5–7 | 7–20 |
| Me | 10.5–11.0 | mediocre | 7 | 18 | 20 | 7 | 5–10 | 7 |
| Ju | 8.6–8.6 | someGood | 10 | 10 | 10 | 5 | 10 | 7 |
| Ve | 9.95–11.95 | someGood, mediocre | 7 | 10 | 10 | 10–18 | 7–20 | 7 |
| Sa | 5.75–5.75 | someGood | 5 | 5 | 5 | 7 | 5 | 10 |

Working, the Sun (Pi 1.75° → 2.75°; JM §3: the Sun's natural friends Mo, Ma, Ju, enemies Ve, Sa): D1 Pi, lord
Jupiter in Le, the 6th from Pi: tatkālika enemy, natural friend: Sama 10. D2: Pisces is even, its first half the
Moon's, drawn in Cancer; D9: Pisces is watery and counts from Cancer, part 0. Both read the Moon: in Aquarius (the 12th
from Pi) a tatkālika friend, so Adhimitra 18; from 20:04:48 IST in Pisces (the 1st) an enemy, so Sama 10. D3 Pi
(Ju, 10); D12 Pi, then Ar from Pi 2°30′ (Ma in Le, the 6th: 10 both); D30 Pisces 0–5° Taurus (Venus in Ar, the 2nd:
friend; natural enemy: Sama 10). Score `(6·10 + 2·18 + 4·10 + 5·18 + 2·10 + 1·10)/20 = 256/20 = 12.8` until the Moon
moves, then `200/20 = 10.0`. Saturn (Le 29.9° R; natural enemies Su, Mo, Ma): D1 Le (Su in Pi, the 8th: Adhiśatru 5);
D2 Leo odd, second half: Cancer (Mo in Aq, the 7th, then Pi, the 8th: 5 both); D3 Ar (Ma in Le, the 1st: 5); D9 Leo
fiery, from Ar, part 8: Sg (Ju in Le, the 1st, natural neutral: Śatru 7); D12 Cn (5); D30 Leo odd 25–30°: Libra (Ve in
Ar, the 9th, natural friend: Sama 10): `115/20 = 5.75` all day. So `vargas.vimshopaka.shadvarga.Sa` and `.Ju` are not
listed (`lo = hi`) while the Moon changes sign, and the Sun's is.

**VA2-D-02** (1980-03-15, `shadvarga`): Saturn 5.75–12.0, grades someGood, mediocre; viśva D1 5–10, D2 5, D3 5–10,
D9 7–20, D12 5–10, D30 10. Working: in Virgo (until 05:07:39 IST) D1 Vi (Me in Aq, the 6th; natural friend: 10), D2
Cancer (5), D3 Vi (10), D9 Virgo earthy, from Cp, part 0: Cp, its own sign (20), D12 Vi (10), D30 Virgo even 0–5°: Taurus
(Ve in Ar, the 8th, natural friend: 10): `240/20 = 12.0`; in Leo as on 03-16, 5.75. Jupiter 8.6–9.0 (D30 Leo odd 5–10°
Aquarius, lord Saturn, natural neutral: in Virgo the 2nd from Le, Mitra 15; in Leo the 1st, Śatru 7): the score moves
because Saturn's D1 sign moves, though Jupiter's cells do not.

**VA2-D-03** (all four schemes, `score` lo–hi; `grades` where more than one: s = someGood, m = mediocre, w =
whollyFavourable):

| P | 03-15 shad | sapta | dasa | shodasa | 03-16 shad | sapta | dasa | shodasa |
|---|---|---|---|---|---|---|---|---|
| Su | 12.8–12.8 | 12.05–12.05 | 11.575–12.825 | 11.925–12.85 | 10.0–12.8 | 10.25–12.05 | 12.45–13.7 | 11.75–13.35 |
| Mo | 8.1–10.1 s,m | 8.1–11.875 s,m | 7.825–13.35 s,m | 7.55–12.175 s,m | 9.2–12.3 s,m | 9.575–12.25 s,m | 9.925–15.05 s,m,w | 9.15–14.0 s,m |
| Ma | 8.8–9.2 | 8.4–9.2 | 7.1–8.95 | 8.025–9.675 | 8.8–9.25 | 8.4–9.25 | 7.1–8.425 | 7.7–8.95 |
| Me | 10.5–10.5 | 10.15–11.775 | 9.95–12.075 s,m | 9.175–11.4 s,m | 10.5–11.0 | 10.15–11.275 | 9.95–14.075 s,m | 9.175–12.975 s,m |
| Ju | 8.6–9.0 | 8.825–9.625 | 9.025–11.625 s,m | 9.625–11.625 s,m | 8.6–8.6 | 8.825–8.825 | 9.025–9.025 | 9.625–9.625 |
| Ve | 9.95–9.95 | 11.2–11.2 | 9.7–12.95 s,m | 9.175–11.9 s,m | 9.95–11.95 s,m | 9.275–12.2 s,m | 9.55–11.275 s,m | 9.45–11.6 s,m |
| Sa | 5.75–12.0 s,m | 6.5–11.0 s,m | 7.025–11.125 s,m | 6.3–11.625 s,m | 5.75–5.75 | 6.5–6.5 | 7.025–7.025 | 6.3–6.3 |

Single grades: every score in [5, 10) is someGood, in [10, 15] mediocre. The Moon's Daśavarga on 03-16 reaches 15.05
(`whollyFavourable`, over 15). The full viśva lists of every scheme, worked by §10.0's method, are in the fixture (VA2-D-03 `days[].expected`).

---

## 11. Tests

1. `test/sensitivity/window.test.ts` (BT1, BT2):
   - BT1-P-01 field by field (D1, D3, D9, D60 facts; the published times within E12-X-P01's tolerances; the derived
     ms exactly), at `windowSec` 1800 and 7200; BT2-T-01's names, also under `phaladeepika` and `jagannatha`.
   - On the reference chart and 50 seeded charts (|lat| ≤ 60°), W ∈ {300, 900, 1800, 3600, 7200} s and U ∈ {0, 300,
     3600, 21600} s: every non-`changes` field equals the chart's; §2.2's relation to the chart's list; every change
     re-derived by direct evaluation, `c(at − 1) = from ≠ to = c(at)`; completeness: c is constant between consecutive
     listed changes at 1-s samples (Lagna) and 10-s samples (Moon); a null list has more than 64 changes (counted by
     the 1-s scan); the vāra on Pacific/Apia 2011-12-31 (AC §1.4.5).
   - Polar (Tromsø, AC E12-X-W01): no `lagna` fact. Unknown time: INVALID_INPUT with §2.1's message. A cancelled
     signal aborts.
   - BT2: on every listed `lagna` change of those charts, `fromName` / `toName` equal `vargaPosition(λ_As(jd(at − 1)),
     V).deity` / at `at`, and the field is absent exactly where that is; §3.2's one-name-per-segment property; the
     chart's own ±U changes carry the same `part` as BT1's at the same `atMs`.
2. `test/sensitivity/wallAt.test.ts` (BT5): BT5-T-01 … T-04 exactly (both policies of T-02, both choices of T-03); at
   every change, `prevMs` and `nextMs` of the reference chart and of E12-X-C01 … C04, `wallAt` equals the chart's
   `wallMs` / `prevWallMs` / `nextWallMs`; `fixedOffset` and `lmt` read `birthWallMs + k`; an iṣṭakāla's
   `wallAt([0])` is its `birthWallMs`, whose second is the IK-8 echo's, and its readings do not depend on
   `input.dateTime` (the labeller reads the resolved JD); the leap-second row of §4.3 for both signs of k (from
   2016-12-31 23:30:00, k > 0: the reading 1 s more than the UTC clock across the inserted second, equal before it;
   from 2017-01-01 00:30:00, k < 0: 1 s less across it, equal after it); order and duplicates kept; unknown time
   refused.
3. `test/sensitivity/vargaCells.test.ts` (VA1): VA1-P-01 (the Moon's D1 and D9 entries: the published times within
   ±60 s, the signs, the names and the derived ms exactly); VA1-D-01 … D-04 (the Ṣoḍaśavarga entries; for D-03 and
   D-04 Mars's); the bounded exception of §5.2 step 2 (the two true-node artifacts: reversed speed for under 30 s,
   a jump below 6e-5°, one speed sign at ±15 and ±30 min around each) and a sample inside a reversal (§5.2 step 2:
   the births at 2024-04-06 17:39:45 and 17:39:50 UT, whose k = 0 sample has the reversed speed; Rāhu's and Ketu's
   cells complete against a 1-s scan of every charted varga and at each station ± 1 ms);
   on 50 seeded charts at U ∈ {300, 3600, 21600} s and both `core.nodes.type`: each change re-derived at `at − 1` and
   `at`; the sign at −U equal to the first `from` and at +U to the last `to` (INSTRUMENTS-PORT §5.3); completeness
   at 10-s samples of every graha and charted varga, and at each station ± 1 ms; ordering; no empty entry; `[]` at
   U = 0; computed at Tromsø.
4. `test/unknown-time/vimshopakaDayRange.test.ts` (VA2): VA2-D-01 … D-03 for every scheme and graha, with every viśva
   range; the dual computation of INSTRUMENTS-PORT §5.3: `score` and `vishwa` bounds equal the extremes of direct
   `vimshopakaForPlanet` recomputations (with the D1 signs at the same instant) at 30-s steps over `[U0, U1)` and at
   every piece and cell edge ± 1 ms, and `grades` the grades of those scores; §6.1's consequences (listed iff
   `lo < hi`; the working chart's score inside; the Σ bounds); under `includeNodes`, `exaltMtOwnFull` and
   `santhanam8`; the D1 changes of §10.4 (Saturn on 03-15, the Moon on 03-16) at the fixture's IST clock readings,
   truncated to the second.
5. Oracle (+O): `oracle/tests/test_sensitivity_window.py` (BT1-P-01, BT2-T-01, VA1-P-01, VA1-D-01 … D-04, BT5-T-01
   … T-04 with the oracle's `clock_wall_ms` on zoneinfo; T-02's `birthplaceLongitude` reading with LM-4's `4λ` before
   the zone's first non-LMT transition) and `oracle/tests/test_vimshopaka_day_range.py` (VA2-D-01 … D-03); the
   section keys of §9.
6. The cross-check: 500 cases, 0 mismatches for `sensitivity-window-ext`, and the variant sweep of §9.
7. On landing (ruling 16): `test/integration/dump.test.ts`'s row `'sensitivity-window-ext': ['window',
   'varga_cells', 'vimshopaka_day_range']` and its oracle twin's row.
8. Cost (§13): the two bench lines; the chart's sensitivity budget of AC §1.4.11 still met with VA1 and BT2.

---

## 12. Decisions

| Q | Question | Sources | Label | Decision |
|---|---|---|---|---|
| Q1 | BT1's `status`: relative to the chart's U or to the window W? | IC §5 ("same fact set"); INSTRUMENTS-PORT §5.3 ("equals `sensitivity.facts` inside ±U"); T1-06 (the resolution bar reads the chart's statuses); the S12 prototype's emulation ran the sensitivity pass with U = W | **DISPUTED** | **Decision:** U: every field but `changes` is the chart's. **Reason:** one fact has one status in the app; the status is a statement about the user's uncertainty, which W (a view zoom) does not change, and T1-06's bar and the intake banner read the chart's. **Other reading:** statuses relative to W (the frozen prototype tool `docs/plan/design/prototype/instruments/tools/gen_06-sandhi-ladder.py`, line 168: "the oracle's sensitivity pass with U = W"); rejected, because the same row would then be `stable` in the bar and `unstable` in the ladder. |
| Q2 | BT1's cap | IC §5 ("capped at 64, null beyond"); T1-06 ("more than 64 flips in ±2 h") | [VERIFIED IC] | More than 64 changes in (−W, W] gives null; the search stops at the 65th. |
| Q3 | BT2 on which changes? | IC §5; T1-06 ("D60 (and other named-part) names at each flip"); V §5 | [IMPL] | Every `lagna` change (the chart's ±U list, BT1's) and every VA1 change, for the vargas whose default method carries names; never on the Moon facts or the vāra. |
| Q4 | A flip whose two names are equal | V §5 (reversed lists) | [IMPL] | Both names kept (§3.2); the record does not hide a real sign change. |
| Q5 | Names under non-default methods | V §5; `vargaPosition` | [VERIFIED V §5] | Absent, as `VargaPosition.deity`: the BPHS lists belong to the BPHS rules. |
| Q6 | The D30 even-sign deity | V §2.1 (UNVERIFIED as a printed table) | inherited | Followed as V §2.1 gives it; its UNVERIFIED status is V's. |
| Q7 | BT5 in the dump? | AC §1.4.10 (labels not dumped); IC §13 (key covers BT5) | [IMPL] | Not dumped: a dump case's clock is a fixed offset, so the reading is `birthWallMs + k`; BT5 is unit-tested on both sides on the §10.3 zone vectors. IC §13's coverage note changes (§14 item 3). |
| Q8 | BT5's ms beyond ±2 h | IC §6 | [VERIFIED IC] | The validator bounds them; the engine reads any integer the validator passes. |
| Q9 | Unknown time | UT §3, §7.2 | [IMPL] | BT1 and BT5 refuse (no t₀). VA1 is absent (no sensitivity). VA2 exists only then. |
| Q10 | VA1's `'As'` | IC §5 (`body: PlanetId \| 'As'`); T1-04 (strata for the grahas, node glyph rows) | [IMPL] | Never emitted: the Lagna's varga signs are the `lagna` facts, which carry the status, the 16-change cap and the polar rule that a non-nullable list cannot. **Other reading:** repeat each `lagna` fact as an `'As'` cell; rejected (a capped fact has no list to repeat). §14 item 2 asks INT to narrow the type. |
| Q11 | VA1's vargas and bodies | T1-04 ("per varga and graha") | [IMPL] | Every charted varga and the nine grahas, whatever the scheme: the Strata columns, the node rows and any later Grid or Matrix layer read one record. |
| Q12 | VA1's empty cells and cap | IC §5 (non-nullable list) | [IMPL] | Only cells with a change; no cap (at most 39, or about 54 under topocentric positions, §5.1). |
| Q13 | VA2's score values | V §7.3 (multiples of 1/40 by construction) | [IMPL] | `n / 40` with `n = round(40·score)`: exact, so `lo = hi` holds bit for bit where the key is not listed, and both sides dump the same double (compare.py compares it at its 1e-9 float default, far below 1/40: §9). |
| Q14 | VA2 when no key is open | IC §5; UT-7.2 (the walk runs only when a scheme varga moves) | [IMPL] | The walk runs for VA2 always; when nothing moves every evaluation equals the working chart's and `lo = hi`. |
| Q15 | VA2's `grades` | IC §5 ("every grade the score takes over the window, in band order") | [VERIFIED IC] | The grades taken, lowest band first; a skipped band is not listed (T1-04 reads the first and last for `bands a–b of 4`). |
| Q16 | VA1 and the true node's and topocentric stations | UT-7.1(a) survey; §10 VA1-D-04 | [IMPL] | The grid definition is normative; the reference algorithm's one-station-per-hour assumption and its bounded exceptions are stated (§5.2 step 2). A crossing hidden by them is reported only where the two sides' samplings differ; where both miss it, it is a bounded, accepted exception (an edge within 6e-5° of the true node or 1.4e-5° of a topocentric planet at a pair of stations), as UT-7.1(a)'s for the arcs. |

---

## 13. Bench budget

IC §14, host A (`scripts/bench-host.mjs` `instrumentLines`), p95, judged on landing, on the bench natal chart
(Chennai 1980-03-15 06:45, `zone`, the defaults: IC §14's t₀ chart):

| Line | Request | Budget |
|---|---|---|
| 20 | BT1 `sensitivityWindow`, `windowSec` 3600 (W = 60 min) | ≤ 150 ms |
| 21 | BT5 `wallAt`, `ms = 30 000·k` for k = −120 … 120 (241 offsets) | ≤ 150 ms |

- Estimate, BT1: one chart with sensitivity (computeChart, about 15 ms) plus the window roots. At W = 60 min the
  window spans 2 h of Lagna motion (30° on average); the search stops at the 65th change of a fact, and one root
  serves every varga that changes at its boundary longitude. Unit costs from AC §1.4.11: 4–5 `houses_ex2`
  evaluations of about 9 µs per root. The bound without any sharing is 23 Lagna facts × 65 roots × 5 × 9 µs, about
  67 ms; sharing lowers it.
- Estimate, BT5: one time resolution and 241 evaluations of `F` (about 4 µs each, AC §1.4.11): about 1 ms; the rest
  is IPC.
- VA1 and BT2 are fields of the chart: recorded on landing as the change of AC §1.4.11's measure (sensitivity true
  minus false, ≤ 15 ms, median of 20). Estimate: VA1 at U = 300 s reads two samples per body (16 `calc_ut` calls of
  about 4 µs, Ketu from Rāhu) and a few roots, well under 1 ms; at U = 21 600 s, 13 samples per body (104 calls) and
  the Moon's crossings over 7.7° (about 16 in D60, 39 more in D150 under `vargas.experimental`), a few ms.
- VA2 is a field of the unknown-time chart (IC §14: no request): the walk's evaluations already run whenever a key is
  open; recorded on landing as the change of the unknown-time chart's computeChart time.
- Not judged here, recorded on landing for S12 (INSTRUMENTS-PORT §6.4, timed from BT6): the flips beyond ±U 215 ms
  (15 + 150 + 50), the wall-clock axis labels 365 ms on a cold switch.

**Measured on landing** (2026-12-11, by the package's review). The bench: `node scripts/bench-host.mjs --app <a
snapshot of the cached build eddc52c241937fc8> --rounds 20 --no-control`, Apple M3 Pro, 11 cores, load average 3.2
at the start; host = main accepts the request → main holds the decoded value; engine = the host's own compute time.

| Line | Request | Host p95 | Engine p95 | Renderer round trip p95 | Budget |
|---|---|---:|---:|---:|---|
| 20 | BT1, `windowSec` 3600 | 28.8 ms | 28.2 ms | 29.9 ms | ≤ 150 ms: met |
| 21 | BT5, 241 offsets | 1.10 ms | 0.95 ms | 1.50 ms | ≤ 150 ms: met |
| D36 | `computeChart` with sensitivity (VA1 and BT2 included) | 14.5 ms | 12.1 ms | 19.5 ms | ≤ 35 ms: met |
| IC 1 | the BT6 trial chart | 12.9 ms | 10.3 ms | 18.1 ms | ≤ 15 ms: met |

- AC §1.4.11's measure, sensitivity true minus false: engine p50 11.8 − 9.35 = 2.5 ms on the bench natal chart,
  against ≤ 15 ms; `test/sensitivity/result.test.ts`'s case for that budget passes when run alone (the gate's
  timed lane; on a machine loaded beyond its cores it can exceed 15 ms). VA1 alone (`vargaCellsOf`, in
  process, median of 20, the bench natal chart): 0.20 ms at U = 300 s, 0.56 ms at 3 600 s, 2.83 ms at 21 600 s.
- VA2 (in process, median of 10): the Viṃśopaka walk 2.88 ms (p95 3.43 ms) of the unknown-time chart's 127 ms
  (`computeChart` with `timeKnown: false`, the bench natal place and date).
- BT1 at its heaviest (W = 7 200 s with U = 21 600 s, `vargas.experimental` (D150) and topocentric positions; in
  process): median 81 ms, p95 87 ms, inside line 20's budget.
- For S12: the chart and BT1 together take 14.5 + 28.8 = 43 ms host p95 (renderer round trips 19.5 + 29.9 = 49 ms)
  against the 165 ms of the 215 ms estimate that are engine work (15 + 150); BT5 adds 1.10 ms (1.50 ms round trip)
  against its 150 ms. The 50 ms paint and the cold switch itself are S12's to measure.

---

## 14. Requests (files IR-BT does not own)

1. **IC's contracts test, with IR-BT's landing** (`test/integration/instrument-contracts.test.ts`; IC / INT):
   `sensitivityWindow` and `wallAt` answer from the engine once IR-BT lands, so their NOT_IMPLEMENTED cases fail at
   `:127` (the in-process host), `:139`–`:146` (`CHANNEL_HANDLERS` throws `NotImplementedError`) and `:393` (host A). Those
   cases should iterate only the channels not yet landed; for these two assert `ok: true` with the engine function's
   value for `REQUESTS[n]` (`:99`, `:100`), through both hosts. The browser-preview case (`:134`) is unchanged. The
   seam case "UnknownTimeResult.vimshopakaDayRange has its §5.4 type and is absent until IR-BT lands" (`:357`–`:362`)
   fails too: VA2 is present on every unknown-time chart (§6.1), so it should keep the type assertion and expect the
   field present.
2. **Types** (`src/shared/types/sensitivity.ts`, `src/shared/types/instruments.ts`, `src/shared/types/unknownTime.ts`;
   INT; IC §5 row):
   - `vargaCells[].body`: narrow `PlanetId | 'As'` to `PlanetId` (§12 Q10), or else comment "never 'As': the Lagna's
     varga changes are the `lagna` facts (IR-BT §5.1)";
   - comments: `vargaCells` "per charted varga (chart order) and graha (PLANET_IDS), only cells with a change inside
     (−U, U]; no cap (IR-BT §5.1)"; `part` "on `lagna` and VA1 changes under the varga's default method; absent
     elsewhere (IR-BT §3.1)"; `SensitivityWindow.facts` "the chart's facts; `changes` over (−W, W], null beyond 64;
     `status` the chart's, relative to U (IR-BT §2.2)"; `VimshopakaDayRange.score` "n/40, exact (IR-BT §6.1)";
   - `UnknownTimeResult.vimshopakaDayRange` (`unknownTime.ts`, the comment ending "Absent until IR-BT fills it", now
     false): "VA2 (IR-BT §6.1): always set by the engine on an unknown-time chart; optional in the type only because
     the renderer mock (`mock/engineLite.ts`) does not fill it", as `vargaDegArcs` says above it.
3. **IC §13 coverage** (`docs/spec/redesign/IC.md`; INT): `sensitivity-window-ext` covers BT1, BT2, VA1 and VA2;
   BT5 is unit-tested on both sides (§12 Q7), as AC §1.4.10 does for the wall labels.
4. **`src/engine/unknownTime.ts` and `oracle/py/unknown_time.py`** (IC §18.9; INT): IR-BT's edits are confined to the
   Viṃśopaka walk block (`unknownTime.ts`, the `vimOpen` block after `unionPartition`) and a new
   `vimshopaka_day_range` beside `vimshopaka_keys`; serialise with IR-AV's AV6 edits or name one owner for both
   files, the same order on both sides.
5. **Spec folds** (INT, 2B): astro-core §1.4.6 gains `part` and `vargaCells` (§3, §5) and §1.4.11 their cost;
   unknown-time §7.2's Viṃśopaka walk paragraph gains "always run; VA2's ranges are read from its evaluations" and
   §11 the field.
6. **S12** (informative, no file change now): BT1's statuses are the chart's; BT5 refuses an unknown time, so the
   unknown-time day ladder's labels come from `unknownTime` (UT §3, §5) or, if it needs clock readings of window
   instants, from a new request taking JD instants, which this package does not define. The probe readout at BT6's
   `trialOffsetMs` is `wallAt([Δ])`.
7. **S9** (informative): VA1 lists no `'As'` and no empty cell; a column's title reads `D60 Sg → Cp at +3:12` from
   `changes[i].from`, `.to` and `.atMs`. VA2's step fill at `vishwa.lo` may lie below `score.lo` (§6.1).
8. **AC §1.4.7, the leap second** (`docs/spec/astro-core.md`; INT): `wall(k) = birthWallMs + k + clock change` takes
   k as UTC-elapsed, but k is UT1-elapsed (`jd(k) = jdUt + k/86400000`), so a label is 1 s off per leap second
   between the birth and the reading: `reading − clock` is +1 000 ms per leap second inserted in `(u0, u0 + k]` for
   k > 0, and −1 000 ms per leap second inserted in `(u0 + k, u0]` for k < 0 (§4.3's row: 2016-12-31 for k > 0,
   2017-01-01 for k < 0). Either correct the reading by that error, subtracting 1 000 ms per leap second in
   `(u0, u0 + k]` for k > 0 and adding 1 000 ms per leap second in `(u0 + k, u0]` for k < 0 (a change of
   `wallLabeller` in `src/engine/sensitivity.ts`, which IR-BT then makes, with its oracle twin and the §4.3 tests), or
   state the 1-s limitation, for both signs of k, in AC §1.4.7 and its edge cases. Until INT rules, BT5 and every
   `wallMs` keep AC §1.4.7's definition.
9. **Unknown-time spec, two ingress labels** (`docs/spec/unknown-time.md`; INT): the rows of `vargas.<K>.<P>.sign`
   and `vargas.<K>.<P>.sameAsD1` print Saturn's Leo ingress on 1980-03-15 as "05:07:40 IST", the UT1 instant read as
   a clock; the IST clock reading truncated to the second is 05:07:39 (§10.4; the same table's `karakas` and
   `arudhas` rows already print 05:07:39).
10. **Unknown-time spec, the 1950 true-node jump** (`docs/spec/unknown-time.md` UT-7.1(a), the "17-second artifacts"
    item; INT): it gives the 1950-05-02 06:37:22 UT jump as +1.1e-5°, and the artifacts' jumps as "about 1e-5° or
    less". SWE (pyswisseph 2.10.03, `TRUE_NODE`, 0.01-s steps from 30 s before to 30 s after the cited instant) puts
    the largest 0.01-s step at +1.3641e-5° (8.73 s after it), and the 2024-04-06 one at −3.0775e-6° (8.37 s after
    17:39:41 UT), as §5.2 step 2 cites them. Change "+1.1e-5°" to "+1.4e-5°" and "about 1e-5° or less" to "about
    1.4e-5° or less"; the 2024 figure (−3e-6°) is right.
11. **One shared bound for the ladder window** (`src/shared/types/ipc.ts`, `src/main/validate/engine.ts`; IC): the
    validator's `LADDER_WINDOW_SEC_MAX = 7_200` (`src/main/validate/engine.ts`, file-local) and BT1's `MAX_WINDOW_SEC`
    (`src/engine/sensitivityWindow.ts`, file-local) hold the same IC §6 bound twice. Export it once from
    `src/shared/types/ipc.ts` beside `TRIAL_OFFSET_MAX_MS` and read it in the validator; IR-BT then replaces its
    `MAX_WINDOW_SEC` with it (one targeted edit). Until then the two are kept equal by `test/sensitivity/window.test.ts`
    (the engine refuses 7 201 and accepts 7 200) and `test/integration/instrument-contracts.test.ts` (the validator
    refuses `windowSec: 7201`).
