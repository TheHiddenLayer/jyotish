# IR-SKY: the transit and Sun–Moon series (GO4 + SU2, PA1) and the inclusive sign count (GO6 `houseFrom`, DA4 `lordRelation`)

Status: spec delta of Wave 2A package IR-SKY (phase 2A-1; `docs/plan/INSTRUMENTS-PORT.md` §1.3, §3.1, §3.4, §5.4
lines GO4, PA1, GO6 and DA4; `docs/plan/INSTRUMENTS.md` §5 GO4, PA1, GO6, DA4 and the consumers T1-01, T1-02, T1-03,
T1-05, T1-10), written 2026-12-10 before any code; revised 2026-12-11 after review round 1 (§3.4 figures, §3.9 new,
§6.1 tolerances and V-GO4-21, §7.1 items 3 and 6, §8.2, §9, §10 R2 and R12–R14, §12), and again after review round 2
(the provenance classes, §3.1 errors over IPC, §3.4 the topocentric Moon, §6.1 V-GO4-16 … 21, §6.2 V-PA1-10, §6.3
V-DA4-05, §7.1 items 3–5, §9, §10 R2, R15, R16 and the merge conditions, §11, §12), and again after review round 3
(§1 and §3.1 the ephemeris codes, §3.2 `bodySeries`, §3.4 and §3.8 the topocentric Moon, §3.5 and §3.7 the frame of
`eRate`, §3.10 new, §4.5, §5.4, §6.1, §6.2, §7, §8.2, §9.3, §10 F3, F4, R17–R24, §12), and in Port-C after review
round 1 (§3.2 carry-over, §3.5, §3.10, §7.1 items 1–2, §9.2, §10, §12) and round 2 (§3.10 the mechanism, the observer
and the consequences, §4.5, §7.1 item 3, §10 R2, R5, R12–R14, R17, R25 and the merge conditions, §12) and round 3
(ruling C1 applied: §3.3, §3.4, §3.10 re-measured, §4.5, §7.1 item 3, §7.2, §8.2, §10 R17, R26 and the merge
conditions, §12), and after IR3 review 1 (§1 P under ruling C1, §3.7 (IR-SU Request 18), §3.10 the passage dates,
§8.1 and §8.3 the `sense` leaf (IR-SU Request 15), §9.1 line 6, §9.2 the star-anchored modes, §10 SU-15, SU-18, R27
and the merge conditions, §11 the cost under a star-anchored ayanāṃśa, §12), and after IR3 review 2 (§3.5 and §3.7
the frame of `eRate` and the source of `sense`, §9.1 lines 6 and 7 counted from the bench's t₀, §9.2 the true-node,
topocentric and star-anchored rows, §10 SU-15 and R27 item 4, §12), and in the Port-C green-up (SCOPE C29: §3.5,
§3.7, §8.1, §9.1 line 6, §9.2 the topocentric row, §10 SU-C29 and the merge conditions), and after its wave 3
review 1 (AC's memo under ruling C55: §3.5, §9.2 the star-anchored and 120-year rows, §10 F5, §11, §12; §10 SU-15,
R5, R6, R22, R30–R32 and F4 brought up to date, R33 new), and in Port-C wave 4 (§3.5 the ayanāṃśa calls per
instant, whose clause on the rate was wrong until wave 4 review 1; §9.1 line 7
the lead's quiet bench, SCOPE C88; §10 R16 and R27 marked applied, the line citations of R2, R13, R14, R23 and R27–R32 and F5
brought up to date, SU-C29 and the merge conditions with the sweep run again; §12), and after its review 1 (§3.2,
§3.4, §3.8 and §7.1 item 3 the true node in the edge patches; §3.5 the rate of AC's memo, which can be computed twice
at one instant; §5.4, §7.3 and the merge conditions: the deleted copies stay deleted; §10 F4 and F5 brought up to
date, R18 and R22 marked applied, R30 and R32 cited by section, R34 and R35 new; §12), and in the Port-C close-out
(§10 R5, R19–R21 and R31–R34 marked applied, F4 brought up to date and the mock's `mod12(…) + 1` copies listed, R2
and R14 cited by section, R6 and R23 cited by name, R15 recorded as still unruled), and after ruling C126
(2026-12-16: §9.2 the topocentric row, §10 R15 marked ruled, §11), and on 2026-12-18 (§5.4 and §10 F4: the mock's
seventh copy, `mockKuja`'s arrow, and the grep that finds it). No unit spec under
`docs/spec/` owns these rules, so they live here.
This file is the single source for the TypeScript engine (`src/engine/series.ts`, `src/engine/dumpExt/series.ts`,
`src/shared/astro/houseFrom.ts`) and for the independent oracle (`oracle/py/series.py`, `oracle/tests/test_series.py`).
Two programmers working only from this text must produce `series-ext` dumps that agree within the §8.3 tolerances. The
contract (types, channels, stubs, dump key, bench lines) is IC's and is not changed here: `docs/spec/redesign/IC.md` §2,
§4 (`TransitSeriesRequest`, `TransitSeries`, `SunMoonSeriesRequest`, `SunMoonPatch`, `SunMoonSeries`, `houseFrom`,
`lordRelation`), §7 (stubs), §13 (the key), §14 lines 6 and 7. INT folds §8 into `docs/ARCHITECTURE.md` ("Extension:
series-ext") and the rest into the unit specs in 2B.

Labels, as in `docs/spec/yogas.md` and `IR-OV.md`:
- **[VERIFIED x]**: the cited text was read at the place given (in this session, or by the spec named, which records
  its own reading).
- **[IMPL]**: an implementation choice where the sources are silent; §11 records the choice and its reason.
- **COMPUTED**: measured with pyswisseph 2.10.03 and `resources/ephe` (or with `sweph` in Node, or with the engine under
  vitest, where stated), in the session scratchpad, independent of the TypeScript engine unless stated. Scripts: §12.
- Vector provenance (§6), one class per vector:
  - **published**: the source prints the value tested.
  - **derived from published**: the source prints the inputs, not the value tested; the value is arithmetic on the
    printed inputs, worked in this file (the working is shown).
  - **derived**: worked in this file from a rule (the working is shown), with no printed input; where the rule is
    applied to COMPUTED inputs, the vector names them.
  - **independent ephemeris**: computed in this repository from a published ephemeris by a program independent of SE
    and of the engine (V-GO4-18: JPL DE440 through skyfield, `oracle/jpl_check.py`). It is not a printed value.

  A vector may also carry COMPUTED values (SE through pyswisseph). The vector names them. They test the rule and its
  agreement with SE, not agreement with an external source.

---

## 0. Sources (citation keys)

| Key | Source | Exact location read (2026-12-10) |
|---|---|---|
| AC | `docs/spec/astro-core.md` | §1.2 (flags), §1.3.1 (range), §2 (sidereal positions), §2.8 (`moonPhase`), §3.1–§3.2 (Ketu, node type), §7.1 (motion flag); code `src/engine/ephemeris.ts` `siderealPosition`, `moonPhase`, `assertJdUtInRange` |
| T | `docs/spec/transits.md` | §1.2 (same settings snapshot, observer = natal place), §1.3 (window), §1.4 (cancellation), §2 (topocentric node speed), §3.1 (per-body steps; true-node runs; parallax), §5.1–§5.2 (gocara counts, PD 26.2), §11 item 8 |
| PC | `docs/spec/panchanga.md` | §2.5.1 (`calA`, `calSettings`), §2.5.3 (bases), §8.2 (pañcāṅga geocentric; its TOPO-04 row), §2.5.9 (the E6A-X vectors: BIRTH-01, CAL-05), §17.2 (element transition instants with the DRIK-DP cross-check), §17.3 (PAC-PH table) |
| JM, Y, CM, DSP, FN | `docs/spec/jaimini-misc.md` §0.2; `docs/spec/yogas.md` §1.1; `docs/spec/compatibility.md` §2.7 and the bhakūṭa exception readings; `docs/spec/display.md` §5.2; `docs/spec/functional.md` §0 | the inclusive count in each |
| IK | `docs/spec/redesign/IK.md` §3; code `src/renderer/src/instruments/kit/series.ts` | the interpolant, its refusals, `fetchWindow` |
| MEEUS | J. Meeus, *Astronomical Algorithms*, 2nd ed. (1998), ch. 48 (via `test/fixtures/external/E5.json`, source `MEEUS`) | Example 48.a: k = 0.6786 at 1992-04-12 0h TD |
| USNO-PHASES | USNO API v4.0.1 primary Moon phases (via E5.json, retrieved 2026-12-07) | FM 2024-12-15 09:02, FQ 2025-01-06 23:56, LQ 2025-01-21 20:31, NM 2025-01-29 12:36 UT |
| JPL-HZ | NASA/JPL Horizons (DE441) observer tables (via E5.json) | E5-PH-01 … E5-PH-09 illuminated fractions and elongations |
| DE440 | JPL DE440 (`oracle/de440s.bsp`) apparent geocentric ecliptic-of-date longitudes, computed in this repository by `oracle/jpl_check.py` (skyfield 1.55) and committed in `test/fixtures/jpl-de440.json`: an independent ephemeris, not a printed value | all 28 cases (among them `ref-2000`, `ref-2025`, `r050`) |
| PAC-NL26 | Positional Astronomy Centre, IMD Kolkata: *Sidereal (Nirayana) Longitude of Sun, Moon and all planets*, daily at 0h TT, 2025-12-29 … 2027-01-11, to 0.0001″ (E13A-X sources in `test/fixtures/external/E13a.json`; PDF SHA-256 there; downloaded by E13a 2026-12-07; the parsed printed values read here, not downloaded again) | the rows of §6.1 |
| PAC-PH | PAC *Phases of the Moon*, IST to the minute (PC §17.3) | new moon 2026-12-09 06:22, first quarter 2026-01-26 10:17 |
| DRIK-DP | Drik Panchang day pages, IST to the minute (PC §17.2 and §2.5.9 BIRTH-01) | 2026-06-15 New Delhi; 2025-01-14 (BIRTH-01) |
| VAYA | vaya.so transit archive (E13a.json `VAYA-RA-2025`, `VAYA-KE-2025`) | Rāhu ("North Node") enters Aquarius on May 18, 2:04 PM (page read again 2026-12-11). The page says its positions are sidereal but names no node type, no ayanāṃśa and no time zone: it shows times "in your local timezone", and E13a.json records "ayanamsa not named". The mean node and UTC are identified by fit (§6.1 V-GO4-16) |
| AS-SS, DRIK-SS | AstroSage Sade Sati table for Pisces; Drik Panchang *About Shani Sadesati* (E13a.json `SADE-PI-AS`; T §4.3) | rows 8–10: Aquarius Rising, Pisces Peak, Aries Setting |
| MC, PYD, TIWARI | *Muhūrta Cintāmaṇi* 6.31 with the Pīyūṣadhārā commentary (MC-KDJ pp. 340–342), and Tiwari's ready-reckoner p. 158, as **[VERIFIED]** in CM §2.7 | the bhakūṭa pairs |
| PD | *Phaladīpikā* 26.2 (Sanskrit as quoted in T §5.2) | *tri-daśa-ṣaṭ-saptādya-gaś candramāḥ* |
| SWE | pyswisseph 2.10.03 + `resources/ephe`; `sweph` (Node) for timing | COMPUTED evidence, §12 |

---

## 1. Conventions (normative)

- Arithmetic is IEEE-754 binary64. Every expression below is evaluated as written, left to right, one rounding per
  operation; the oracle reproduces the same operations.
- `norm(x)`: `r = x rem 360` (truncated remainder: JavaScript `%`, C `fmod`, Python `math.fmod`, **not** Python `%`);
  if `r < 0` then `r = r + 360`; if `r >= 360` then `r = r − 360`; the result is `r + 0`. In `[0, 360)`. (This is
  `math.ts` `norm`, AC §1.4.)
- `signedDiff(a, b) = norm(a − b + 180) − 180`, in `[−180, 180)` (`math.ts` `signedDiff`).
- `wrap180(x) = ((((x + 180) rem 360) + 360) rem 360) − 180`, `wrap360(x) = (((x rem 360) + 360) rem 360)` (kit
  `frames.ts`; used only by the interpolant, §2.4).
- Graha ids and the canonical order `CANON = Su Mo Ma Me Ju Ve Sa Ra Ke` (`PLANET_IDS`).
- Instants are JD UT. `[jdUtMin, jdUtMax]` is `ephemerisRange()` (AC §1.3.1; static copies `JD_UT_MIN = 2378496.548`,
  `JD_UT_MAX = 2597641.493`). Every JD in it lies in `[2^21, 2^22)`, so the spacing of doubles there is `2^−31` d
  (about 40 µs) everywhere in the range.
- **The chart's position function** `P(t, B, s, geo)` is `siderealPosition(t, B, s, geo)` (AC §1.2, §2, §3; code
  `ephemeris.ts`): `swe_set_sid_mode` from `s.core.ayanamsa` (AC §2.4, USER parameters included); when
  `s.core.positions.topocentric`, `swe_set_topo(geo.lon, geo.lat, geo.elevation)` and the flag `SEFLG_TOPOCTR`;
  `swe_calc_ut(t, ipl, SEFLG_SWIEPH | SEFLG_SPEED | SEFLG_SIDEREAL [| SEFLG_TOPOCTR])`; an SE error (`flag < 0`) is
  `EPHEMERIS_ERROR`, and a result without `SEFLG_SWIEPH` (the Moshier fallback, never accepted) is `EPHEMERIS_FILE`
  (AC §1.3; `ephemeris.ts` `checkEphemerisFlag`); `lon = norm(xx[0])`, `lat = xx[1]` (nodes: `+0`),
  `distanceAu = xx[2]` (AU), `speedLon = xx[3]`, `speedLat = xx[4]` (nodes: `+0`), and, after request R1 (§10),
  `speedDistAu = xx[5]` (AU/day): the fields of `RawEcliptic`. `ipl` for Rāhu is `SE_MEAN_NODE` or `SE_TRUE_NODE` by
  `s.core.nodes.type`; Ketu is `norm(lon_Ra + 180)` with Rāhu's speed and distance (AC §3.1).
  Under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` (Port-C ruling C1) P is AC §2.2.1 (4) instead:
  `swe_calc_ut(t, ipl, SEFLG_SWIEPH | SEFLG_SPEED | SEFLG_NONUT [| SEFLG_TOPOCTR])`, `lon = norm(xx[0] − M(t))`,
  `speedLon = xx[3] − Ṁ(t)`, where `M(t) = get_ayanamsa_ex_ut(t, SEFLG_SWIEPH | SEFLG_NOGDEFL | SEFLG_NONUT)` is the
  mean ayanāṃśa of AC §2.2.1 (2) and `Ṁ(t)` its rate by AC §2.2.1 (3) (the central difference at h = 2⁻¹⁰ d, one-sided
  at a range end). The other fields, the nodes, Ketu and the error codes are as above (each `get_ayanamsa_ex_ut` result
  is checked like the position's). `SEFLG_SIDEREAL` is not used under these three modes: even weeks from the Sun's
  passage of the reference star it differs from (4) by more than §8.3's 1e-6° in `lon` (the Sun on 2050-07-13 under
  `TRUE_PUSHYA`, 19 days before the passage of δ Cnc: 6.8e-6°; COMPUTED at seven instants 1900–2132, §12
  `sidflag.py`). Every other mode is as above, bit for bit.
- ΔT is SE's own, as for the chart; in the cross-check the case's fixed ΔT applies on both sides (§8).
- Error codes are `EngineErrorCode` values (`INVALID_INPUT`, `DATE_OUT_OF_RANGE`, `CANCELLED`, `EPHEMERIS_ERROR`,
  `EPHEMERIS_FILE`).

---

## 2. The sampling grid (shared by GO4 and PA1)

### 2.1 Rule

A series of step `h` (always a power of two, §3.3 and §4.2) over a request window `[S, E]` (`S = startJdUt`,
`E = endJdUt`, `S < E`) is built on the **epoch-anchored grid** `g(k) = k·h`, k an integer. Because h is a power of two,
`S/h` and `E/h` are exact, and so is every `k·h` in the range.

```
k0 = floor(S / h)                      k1 = ceil(E / h)
a  = k0      if k0·h ≥ jdUtMin  else k0 + 1
b  = k1      if k1·h ≤ jdUtMax  else k1 − 1
```

The patches, in time order (each one a `LonPatch`, `ElongPatch` or `SunMoonPatch` with `t0`, `stepDays`, `n`):

1. **Low edge**, only when `a·h > S` (that is, only when `k0·h < jdUtMin`): `t0 = S`, `stepDays = a·h − S`, `n = 2`.
2. **Uniform**, only when `b > a`: `t0 = a·h`, `stepDays = h`, `n = b − a + 1`.
3. **High edge**, only when `b·h < E` (only when `k1·h > jdUtMax`): `t0 = b·h`, `stepDays = E − b·h`, `n = 2`.

The sample instants of a patch are `t_j = t0 + j·stepDays` (one multiply, then one add), j = 0 … n − 1: the
expression the kit uses (`ta = p.t0 + j * p.stepDays`), so the engine samples exactly the instants the kit
interpolates between.

Properties (each is a test, §7.1):
- `a ≤ b` always, because `jdUtMax − jdUtMin` (about 600 years) is far longer than any step; so at least one patch
  exists, and `n ≥ 2` in every patch.
- Away from the range ends the series is one uniform patch from `floor(S/h)·h ≤ S` to `ceil(E/h)·h ≥ E`: it covers the
  window and at most one step beyond each end. At the range ends an edge patch starts at `S` or ends at `E` instead.
- All instants are exact: `k·h` exactly; `a·h − S` and `E − b·h` are exact by Sterbenz's lemma; `S + (a·h − S)`
  rounds to `a·h` exactly. Adjacent patches share their end instant, and there both give the same sample (the
  Hermite at `s = 1` returns `yb` exactly).
- **Window independence.** On the uniform patch the samples, so the interpolated value at any instant, depend only on
  the instant, the settings, the observer and ΔT, not on the request window. Two requests that overlap give
  bit-identical values over the overlap (outside edge patches). A pan or a refetch never moves a drawn curve.

The returned `start` and `end` fields echo `startJdUt` and `endJdUt`; the patches may extend beyond them as above.

### 2.2 Derived grid vectors (provenance derived; the working is the rule above)

| Window `[S, E]` | h | k0, k1 → a, b | Patches `(t0, stepDays, n)` |
|---|---|---|---|
| `S = 2460676.5` (2025-01-01T00:00Z), `E = S + 8.3` (= 2460684.8 as a double) | 1 | 2460676, 2460685 | `(2460676.0, 1, 10)` |
| same | 1/4 | 9842706, 9842740 | `(2460676.5, 0.25, 35)` |
| same | 1/16 | 39370824, 39370957 | `(2460676.5, 0.0625, 134)` |
| `S = jdUtMin = 2378496.548`, `E = S + 2` | 1 | 2378496 → a = 2378497 (2378496.0 < jdUtMin); 2378499 | `(2378496.548, 0.4520000000484288, 2)`, `(2378497.0, 1, 3)` |
| `E = jdUtMax = 2597641.493`, `S = E − 2` | 1 | 2597639; 2597642 → b = 2597641 (2597642.0 > jdUtMax) | `(2597639.0, 1, 3)`, `(2597641.0, 0.49299999978393316, 2)` |
| `S = 2460676.6`, `E = 2460676.7` (inside one step) | 1 | 2460676, 2460677 | `(2460676.0, 1, 2)` |

(Checked with `$SCRATCH/irsky/grid.py`, which implements this rule.)

### 2.3 Cancellation

`opts.signal` as T §1.4: the engine reads `signal.aborted` before each body (GO4) or before the series (PA1), and at
least once every 1 000 ephemeris evaluations; when it is true the call throws `CANCELLED` and returns nothing.

### 2.4 The interpolant (normative for consumers and tests; implemented by the kit, IK §3)

For an instant `t` with `t0 ≤ t ≤ t0 + (n − 1)·stepDays` in a patch (the first such patch in `t0` order; patches never
overlap except at a shared end):

```
j  = min(floor((t − t0) / stepDays), n − 2)        ta = t0 + j·stepDays        s = (t − ta) / stepDays
H(s) = (2s³ − 3s² + 1)·ya + (s³ − 2s² + s)·h·va + (−2s³ + 3s²)·yb + (s³ − s²)·h·vb        (h = stepDays)
angles  (lon, e, sunLon, moonLon, elong, yogaSum):  ya = y[j], yb = ya + wrap180(y[j+1] − ya), result wrap360(H)
scalars (phaseK):                                    ya = y[j], yb = y[j+1], result H
va = rate[j], vb = rate[j+1]
```

No extrapolation: outside every patch there is no value. The kit refuses a series whose `maxErrorDeg` is over 0.01,
negative or NaN, whose patch has `n < 2`, a non-finite field, or a step with `|rate|·stepDays ≥ 180` (IK §3); every
series of this spec passes those checks (§3.6, §4.5). The kit returns an elongation in `[0, 360)`; the samples are in
`[−180, 180)` (§3.5), and `wrap180` of the kit's value recovers that range.

---

## 3. GO4 `transitSeries` (with SU2 elongation)

### 3.1 Request, basis and errors

`transitSeries(req: TransitSeriesRequest, opts: {signal?} = {}): TransitSeries` with
`req = {input, settings, bodies, startJdUt, endJdUt, elongation?}`.

- **Settings snapshot** (T §1.2): positions use exactly `req.settings`: `core.ayanamsa.*`, `core.nodes.type`,
  `core.positions.topocentric`, with the observer `geo = placeGeo(req.input.place)` when topocentric (the natal place;
  T §1.2: residence history is deferred). Nothing else of `input` is read: the series does not depend on the birth
  instant, so an unknown birth time changes nothing (§3.8).
- `basis = { ayanamsa: settings.core.ayanamsa.mode, nodes: settings.core.nodes.type, topocentric:
  settings.core.positions.topocentric }`. `core.nodes.alwaysRetrograde` does not affect any value: the series carries
  no motion flag (§3.7).
- **Validation by the engine** (the codes a direct caller sees: the dump, the tests):

| Condition | Code |
|---|---|
| `startJdUt` or `endJdUt` not finite, or `startJdUt ≥ endJdUt`, or `endJdUt − startJdUt > 120 × 365.25` (the transit ledger's `TRANSIT_MAX_WINDOW_DAYS`, T §1.3) | `INVALID_INPUT` |
| `startJdUt < jdUtMin` or `endJdUt > jdUtMax` | `DATE_OUT_OF_RANGE` |
| `bodies` empty, longer than 9, with a duplicate, or with an id outside `CANON` | `INVALID_INPUT` |
| SE returns an error (`flag < 0`) | `EPHEMERIS_ERROR` (AC §1.3) |
| SE returns a result without `SEFLG_SWIEPH` (the Moshier fallback) | `EPHEMERIS_FILE` (AC §1.3) |

- **Over IPC** the IC validator runs first (IC §6; `src/main/validate/engine.ts` `transitSeriesRequest` and
  `sunMoonSeriesRequest`) and refuses every row above except the two ephemeris rows with `INVALID_INPUT` (a
  `ValidationError`) naming the path. An instant outside
  `[JD_UT_MIN, JD_UT_MAX]` is `INVALID_INPUT` at `request.startJdUt` or `request.endJdUt`. So a renderer consumer never
  sees `DATE_OUT_OF_RANGE` from this channel: it clamps its window to `ephemerisRange()` before asking (R2), and a
  "beyond ephemeris" label comes from that clamp, never from an error code.

  No further refusal [IMPL, §11 D6]: the cost of the longest window is bounded and cancellable (§9.3).

### 3.2 Samples of one body

For each body B in `bodies` and each sample instant t of B's patches (§2.1 with `h = h_B`, §3.3):

- **Su, Mo, Ma, Me, Ju, Ve, Sa**: `lon = P(t, B).lon`, `speed = P(t, B).speedLon` — the chart's own values at t.
- **Rāhu, mean node**: `lon = P(t, Ra).lon`, `speed = P(t, Ra).speedLon`.
- **Rāhu, true node**: `lon = P(t, Ra).lon`; `speed` is the **central difference** [IMPL, §11 D2]

  ```
  lo = max(t − 0.125, jdUtMin)     hi = min(t + 0.125, jdUtMax)
  speed = signedDiff(P(hi, Ra).lon, P(lo, Ra).lon) / (hi − lo)
  ```

  Inside the range `t ± 0.125` and `hi − lo = 0.25` are exact. On the uniform patch of the topocentric grid
  (h = 1/4) the `hi` of one sample is the `lo` of the next, bit for bit; the engine evaluates that longitude once and
  reads it for the second difference, which leaves every speed unchanged (§9.2). The reason for the central
  difference: SE's `speedLon` of `SE_TRUE_NODE` is not the derivative of its longitude at isolated instants (COMPUTED,
  §10 F1: e.g. +0.128223 °/d at 2029-06-21 00:00 UT, for 17.3 s, where the longitude falls at −0.00556 °/d), and under
  `SEFLG_TOPOCTR` it differs from the derivative by up to 0.0052 °/d although the longitude is the geocentric one
  (T §2). With SE's speeds the true-node Hermite error reaches
  0.0188° at h = 1 d; with the central difference it is 1.29e-4° on the uniform grid, and 1.69e-4° in the edge patch
  at the start of the range, where the difference is one-sided (§3.4 "The edge patches").
- **Ketu**: from Rāhu's samples at the same instants: `lon = norm(lon_Ra + 180)`, `speed = speed_Ra` (AC §3.1).
  Rāhu's samples are computed whenever Ra or Ke is requested.

`BodySeries = { body: B, patches: [LonPatch …], maxErrorDeg: M_B }`, `LonPatch = { t0, stepDays, n, lon, speed }`.
`series` lists the requested bodies in CANON order (whatever the order of `bodies`).

**One body** (engine only, for IR-PA3 §2.5; request IR-PA3 R1): `bodySeries(B, startJdUt, endJdUt, settings, place,
opts)` returns the `BodySeries` of B that `transitSeries` returns for a request with the same window and settings and
`input.place = place`, bit for bit. It applies the same checks (the window rows of §3.1, and B one id of CANON) and the
same cancellation (§2.3). It is not an IPC channel and has no dump key; the oracle's `transit_series` serves IR-PA3's
twin.

### 3.3 Steps

| Basis | Mo | Su, Ma, Me, Ju, Ve, Sa, Ra, Ke |
|---|---|---|
| geocentric (`topocentric = false`) | 1 d | 1 d |
| topocentric | 1/16 d | 1/4 d |

The step does not depend on the ayanāṃśa or the node type: every ayanāṃśa is smooth over a step (the star-anchored
ones since ruling C1, §3.10). In the geocentric basis every body shares one
grid, so the Sun's samples serve every elongation series (§3.5) with no further evaluation.

### 3.4 Declared errors `maxErrorDeg`

`M_B` is a constant of (body, basis, node type), not a measurement of the request [IMPL, §11 D3]. The figures below
hold for every ayanāṃśa, since each is smooth over a step; the star-anchored modes are smooth at the Sun's passage of
their reference star since ruling C1, which §3.10 measures:

| Body | M_B geocentric | worst measured, geocentric: the engine's grid (other grid phases) | M_B topocentric | worst measured, topocentric: parallax + deflection (the Moon: parallax + SE's speed, F3) |
|---|---|---|---|---|
| Su | 1e-6 | 8.6e-8 | 1e-4 | 3.8e-5 |
| Mo | 5e-4 | 1.76e-4 | 5e-4 | 1.19e-4 (near a close perigee; random intervals: 1.15e-4) |
| Ma | 2e-3 | 9.80e-4 (1.13e-3) | 5e-4 | 9.8e-5 + 1.26e-4 = 2.2e-4 |
| Me | 3e-3 | 1.69e-3 (1.86e-3) | 1e-3 | 6.9e-5 + 4.46e-4 = 5.2e-4 |
| Ju | 6e-3 | 3.07e-3 (4.06e-3) | 2e-3 | 1e-5 + 9.93e-4 = 1.0e-3 |
| Ve | 1.5e-3 | 6.42e-4 (7.30e-4) | 5e-4 | 1.44e-4 + 8.9e-5 = 2.3e-4 |
| Sa | 6e-3 | 2.49e-3 (4.16e-3) | 2e-3 | 1e-5 + 1.262e-3 = 1.27e-3 |
| Ra, Ke (mean node) | 1e-6 | 3.3e-8 | 1e-6 | 1.1e-7 |
| Ra, Ke (true node) | 5e-4 | 1.29e-4 | 5e-4 | 1.08e-4 |

Every `M_B ≤ 0.01` (the kit's limit, IC §2), with a margin of at least 1.5× over the worst case measured on the
engine's grids over the whole range 1800–2400 (the edge patches included, below), and of at least 1.4× over the other
grid phases measured.

**The edge patches** (§2.1) at the two ends of the range are part of the engine's grids. In them the true node's speed
at the range end is a one-sided difference over 1/8 d (§3.2): at `jdUtMin` it is −0.055368 °/d against SE's
`speedLon` −0.057874 (2.5e-3 apart, where the central difference stays within 8.2e-4 of SE's speed away from the
outliers, §11 D2), and at `jdUtMax` +0.024370 against +0.025111 (7.4e-4 apart). A rate error δv enters the Hermite as
up to `(4/27)·h·|δv|` ("What the errors are made of", below): 1.67e-4 at the low end, where `h = 0.452` and
`|δv| = 2.5e-3`, above the uniform grid's worst. Measured, geocentric: 1.69e-4 in the low edge patch and 5.35e-5 in
the high one. These are the worst over every `S` (every `E`) on a 1/256-d lattice of the edge, found at `S = jdUtMin`,
where the patch is `(jdUtMin, 0.452, 2)`, and at `E = jdUtMax`, where it is `(2597641.0, 0.493, 2)`.
Topocentric (New Delhi, §7.1 item 3): 7.53e-5 and 2.63e-5, at the same `S` and `E`. The largest, 1.69e-4, is 0.34 of
`M = 5e-4`, a margin of 2.95×; the true node's elongations follow (0.34 of `M_Ra + M_Su` geocentric). Every other
series and elongation in the edge patches (the other bodies and the mean node, in both bases) stays within 0.15 of its
declared error. (COMPUTED with the engine every 1/1024 d inside each edge patch, §12 `irsky-w4fix/probe/edge.probe.ts`,
`elong.probe.ts` and `rate.probe.ts`; independently with pyswisseph, Port-C wave 4 review 1's
`irsky-w4-adv1/ra_edge_scan.py` gives the same 1.693e-4 and 5.349e-5.) No `M_B` changes.

**What the errors are made of** (COMPUTED, §12). Cubic Hermite is linear in its data, so the error of a sum is at most
the sum of the errors. For Ma … Sa the geocentric longitude is a smooth part plus SE's **gravitational light deflection
by the Sun**, `D(t) = λ(default flags) − λ(SEFLG_NOGDEFL)`. D is at most 4.1″ (Saturn), but it changes within hours when
the planet passes behind the Sun: evaluated every 1/1024 d, its speed reaches 0.032 °/d (Ju), 0.0077 (Ma) and 0.0064
(Ve), and in the minutes of a passage behind the solar disc 0.055 (Me) and 0.097 (Sa). A sample taken in that spike
carries the spike's speed into the next interval, so the Hermite error grows with the step (up to about
`(4/27)·h·|D′|` at the sample), not with its fourth power, and it depends on where the samples fall. The figures are
therefore measured on the engine's own grids, at every superior conjunction 1800–2400 (Me 1 891, Ve 375, Ma 281, Ju
549, Sa 580 events), every 1/1024 d over [conjunction − 3 d, conjunction + 4 d]:
- **Geocentric**: the full longitude on the grid `k·1 d`, whose instants are fixed (§2.1), so the figure is the
  engine's. Away from the conjunctions the error is the smooth part's (`SEFLG_NOGDEFL`, whole range, at most 2.45e-5,
  Me). The bracketed figure is the worst over the other grid phases measured (every phase on a 1/32-d lattice, and
  every phase within ±6/1024 d of the engine's): M_B does not hang on the epoch anchoring at the phases measured.
- **Topocentric**: the samples stay on `k/4 d`, but the parallax moves the conjunction against them by minutes: the
  relative parallax of the planet and the Sun (under 8.8″) over their relative motion is at most 2.1 min (Me), 3.8
  (Sa), 4.0 (Ju), 6.4 (Ve) and 9.6 (Ma) at the conjunctions of 2000–2030 (§12 `relpar.py`). The deflection term is the
  larger of the worst over every grid phase within ±6/1024 d (8.4 min; ±12/1024 d, 16.9 min, for Ve and Ma) of the
  engine's and the worst over every phase on a 1/32-d lattice; the parallax term is the diurnal parallax's (largest at
  the equator; six observers from the equator to 78.22° N, 20 000 random intervals each).
- **The topocentric Moon** has two terms. The first is the truncation of the diurnal parallax: with the derivative of
  the topocentric longitude as the rates, the Hermite error at h = 1/16 is 5.66e-5 over random intervals on the
  equator and 2.8e-5 at 60° N (§12 `moontopo2.py`). The second is SE's topocentric `speedLon` of the Moon, which is not
  that derivative: it differs from it by up to 7.0e-3 °/d on the equator and 5.3e-3 °/d at the poles (F3, §12
  `polespeed.py`), and a rate error δv enters the Hermite as up to `(4/27)·h·|δv|`, about 6.5e-5 at h = 1/16. The series
  takes SE's speeds, as the chart does (§3.2), so its figure holds both: 1.15e-4 over the random intervals of the six
  observers (1.183e-4 on the equator alone, 7.7e-5 at 60° N). A scan of the 40 closest perigees of 2000–2030 for
  equatorial observers at eight longitudes, every 1/1024 d over ±0.5 d, gives 1.186e-4 (JD 2451919.844, observer at
  180° E on the equator; §12 `moontopo.py`), of which the parallax term alone is 6.08e-5 (§12 `moontopo_speed.py`).
  The perigee barely raises the figure because the speed term does not depend on it. 1.186e-4 is 4.2 times below
  `M_Mo`.

The Sun and the Moon have no deflection term (default − NOGDEFL = 0 at 2 000 instants). The deflection is part of the
chart's own position function, so the series represents it; the alternative, finer patches near each conjunction, is
§11 D1.

### 3.5 Elongation (SU2)

When `req.elongation` is true, `elongation` lists, in CANON order, one `ElongationSeries` for every requested body
other than the Sun; when it is false or absent, `elongation` is `null`. (`bodies = ['Su']` with `elongation: true`
gives `[]`.)

For body B ≠ Su, the patches are B's patches (same `t0`, `stepDays`, `n`), and at each sample instant t:

```
e     = signedDiff(lon_B(t), lon_Su(t))          in [−180, 180)
eRate = speed_B(t) − speed_Su(t)
```

where `lon_Su(t)`, `speed_Su(t)` are the Sun's values from the chart's position function at the **same instant t and
basis** (geocentric or topocentric with the same observer). In the geocentric basis these are the Sun series' own
samples; under topocentric the Moon's instants (step 1/16) need Sun evaluations of their own. The Sun is evaluated
whether or not it is in `bodies`; an instant that another of the request's Sun grids already holds is read from there,
not evaluated again (§9.3).

**The frame of `eRate`** (IR-SU §11 Request 8). `eRate` is the difference of the two series speeds in the series'
basis (§3.2: the chart's `speedLon`, except the true node's central difference). Under geocentric positions it is the
derivative of the geocentric e (the true node's to the accuracy of its central difference). Under topocentric
positions it is the difference of SE's topocentric speeds: they carry the diurnal parallax swing (T §2), and the Moon's
also SE's topocentric speed error (F3), so it is not exactly the derivative of the topocentric e. It is the rate the
interpolant needs (§2.4). Under topocentric positions its sign is not a leg sense (§3.7): near a greatest elongation
of Venus a topocentric `eRate` changes sign about twice a day for up to about four days (2025-01-10: 9 changes over
3.6 d at New Delhi, 3.7 d on the equator, where the geocentric rate changes sign once); at Mercury's (2025-03-08,
2025-07-04) the geocentric turn is fast enough that the parallax adds none (COMPUTED, §12 `erate2.py`; IR-SU §11
item 6). Under geocentric positions the sign of a Mercury or Venus `eRate` sample is the leg sense at its instant
(`east` where the geocentric elongation rate r is > 0, IR-SU §4.1), but the samples do not place the turns between
them. So T1-10 reads the leg sense,
and with it the travel chevron and lane, from SU1's legs, or from `sense` below where SU1 refuses, never from
`eRate`.

`ElongationSeries = { body: B, patches: [ElongPatch …], maxErrorDeg: M_B + M_Su, sense }` (the float sum of the two
§3.4 constants of the same basis). Hermite is linear and the unwrap is consistent (no step turns 180°), so the
interpolated e is the interpolated `λ_B` minus the interpolated `λ_☉` at the same instants; its error is at most `M_B`
plus the Sun's error at B's step, which is at most `M_Su` because B's step is never longer than the Sun's (§3.3).

**The leg sense (`sense`; SCOPE C3, C29).** For B = Me, Ve, Mo, Ma, Ju and Sa, `sense` is
`{ atStart: 'east' | 'west', turns: [{ jdUt, sense } …] }`: the sense of B's leg at S, and each zero of the geocentric
elongation rate inside (S, E) (a greatest elongation in longitude) with the sense from then on. For Ra and Ke it is
`null`. SCOPE C29 adds the Moon, Mars, Jupiter and Saturn by the same rule: their r keeps one sign over the whole
range (the Moon `east`, r > 0; Ma, Ju and Sa `west`, r < 0; IR-SU §2.6, §2.11), so their `turns` is always empty.
The rule is IR-SU §4.1's (field owner IR-SU, which applies C29 as it applied C3 and C30, with targeted edits in this
spec's files): it bisects the sign of the geocentric r on the step-1 grid of §2.1, never the interpolant and never a
topocentric `eRate`, so it equals SU1's legs and greatest elongations bit for bit where SU1 serves and is served where
SU1 refuses a cycle beyond the ephemeris (IR-SU §1, Request 14). Under geocentric positions the step-1 grid is B's own
(§3.3) and B's `eRate` samples are the geocentric r at its instants, bit for bit (both are `speedLon(B) −
speedLon(Su)` of the chart's position function at the same instant; §12 `benchcalls.probe.ts`), so the rule reads r
there from the samples and only the bisections evaluate (2 calls per halving; none for Mo, Ma, Ju and Sa, which never
turn). Under topocentric positions `eRate` is not r, so r is evaluated at each step-1 instant too. Wherever the rule
evaluates r, the geocentric Sun's `speedLon` is shared as the Sun's samples are above: a request evaluates it at most
once per instant and every body's `sense` reads it from there. Under topocentric positions all six bodies therefore
cost 7 geocentric calls per step-1 instant, not 12. The values are those of one evaluation per body, bit for bit (the
same call at the same instant). The count is held by `test/engine/series-evals.test.ts` (§7.1 item 2, §9.2).

**The ayanāṃśa calls under a star-anchored mode** (AC §2.2.1 "Cost", ruling C55, §9.2). In a request of at most 2^16
distinct instants, AC's memo by instant computes the ayanāṃśa (AC §2.2.1 (2)) at most once per instant, whatever the
memo held at the request's start. It computes the rate of (2) at most once per instant too, except in the one case AC
§2.2.1 "Cost" names, where it computes the rate twice at one instant: the request finds the instant in the memo's
previous table without its rate and computes the rate there, a turn-over later in the request drops that table, and a
body that asks for the instant again computes (2) and its rate anew. GO4 meets that case, because its bodies ask for
the same instants one body after another. COMPUTED with the engine (§12 `irsky-w4fix/probe/rate.probe.ts`): Su and Mo over
31 instants under `TRUE_CITRA` make 93 ayanāṃśa calls from an empty memo, and 123 (two more at each of 15 instants)
when the previous table holds 15 of those instants without a rate and the current one is 5 short of full; the two
replies are equal. So the number of calls depends on what the memo holds at the request's start (a repeat makes none,
§9.2) and, in that case only, on the order of the calls; no value depends on either.

### 3.6 Turn per step

The largest `|rate|·stepDays` is the Moon's: 15.40 °/d × 1 d = 15.4° geocentric (T §3.1), and under 1.4° topocentric
(the topocentric Moon's speed reached 21.48 °/d at 180 000 random instants for three observers at low latitude,
COMPUTED; step 1/16); elongation rates are at most the Moon's longitude rate plus 1.02 °/d. All are far below the
kit's 180° (§2.4).

### 3.7 What the series is not

- It carries **no motion state**: the sign of a `speed` sample is not the chart's R flag (the true node's is a central
  difference; under topocentric the speeds include the parallax swing, T §2). Retrograde spans, stations and their
  dashes come from the ledger and GO1 (`transitSignSpans`), never from the series. Likewise `eRate` is not SU1's leg
  sense: under topocentric positions its sign carries the parallax swing, and under geocentric positions the samples
  give the sense at their own instants only, not the turns between them (§3.5). The one exception is `sense` (§3.5;
  IR-SU §4.1): the leg sense of Me and Ve (SCOPE C3) and of Mo, Ma, Ju and Sa (SCOPE C29), found by SU1's bisection
  of the sign of the geocentric r on the step-1 grid (under geocentric positions the grid's r is the `eRate` samples),
  never from the interpolant or from a topocentric `eRate`.
- It is **not a boundary source**: a value interpolated within `M_B` of a sign or nakṣatra boundary can classify
  differently from the chart at that instant. Sign and nakṣatra change instants come from the ledger and GO1.
- It draws; T1-05's transit triangle and T1-03's strands read it; apart from `sense`, which T1-10 reads for the lane
  and the travel chevron where SU1 refuses (IR-SU Request 14), nothing in it is a rule result.

### 3.8 Edge cases

| Case | Rule |
|---|---|
| Polar observer (topocentric) | No special case: SE's topocentric positions are defined at every latitude and the series has no rise or set. The measured topocentric errors include 60° N, Longyearbyen (78.22° N) and the poles. The parallax term shrinks with latitude; SE's topocentric speed error of the Moon (F3) does not: at ±90° the Moon's error at h = 1/16 is still 4.3e-5 to 5.0e-5, all of it from the speed (§12 `polar.py`), within `M_Mo`. |
| Unknown birth time | The series does not read the birth instant; it is the same for every time of the birth day. T1-10 asks SU2 over `[U0, U1] = [unknownTime.window.start, unknownTime.window.end]` (IC §4) and reads each graha's day range of e by §3.9, from the interpolant, never from the samples alone: a birth day of about 24 h holds only the one or two samples of the geocentric grid (12:00 UT) that fall in it, in general at neither end, and the reply's other samples lie up to a day outside it. |
| DST, time zones | None: the request is in JD UT; civil-time windows are converted by the consumer. |
| Station | The speed samples go through zero; the cubic follows the turn (Mercury's loops are inside the measured errors). No sample or patch is placed at a station. |
| Retrograde re-entry into a sign | Nothing special: the series draws the longitude; the crossings are the ledger's (§3.7). |
| 0°/360° and ±180° | `lon` is in `[0, 360)`, `e` in `[−180, 180)`; a full Moon gives e next to −180 (e.g. −179.99715 just after it, §6.1 V-GO4-12). The interpolant unwraps by the nearest difference (§2.4); a day range across ±180° is unwrapped (§3.9). |
| Window shorter than a step | One uniform patch of two samples around it (§2.2). |
| Range ends | Edge patches (§2.1); the true node's central difference is one-sided there (§3.2), and its Hermite error in the edge patches reaches 1.69e-4 at `S = jdUtMin` and 5.35e-5 at `E = jdUtMax`, within `M = 5e-4` (§3.4 "The edge patches"). T1-03's "beyond ephemeris" label is the consumer's, from its clamp (§3.1). |
| Ketu = Rāhu + 180° | By construction at every sample; the interpolated values agree to rounding (§7.1). |

### 3.9 The day range of an elongation (T1-10 under an unknown birth time)

T1-10 draws each graha, under an unknown birth time, as a capsule from the least to the greatest e of the birth day
(INSTRUMENTS T1-10 States, R-K, R-U). For an `ElongationSeries` with declared error `M` (§3.5) and the window
`[U0, U1]` (which the reply covers, §2.1), the **day range** is the range of the interpolant (§2.4) over the window,
widened by `M`:

1. **Candidates**, in time order: the interpolated value at U0; at every sample instant strictly inside `(U0, U1)`;
   at every interior extremum of a cubic piece whose instant lies strictly inside `(U0, U1)`; and at U1. The extrema of
   the piece `[ta, ta + h]` are the instants `ta + s·h` for the real roots `s` in `(0, 1)` of
   `H′(s) = A·s² + B·s + C`, with `A = 6(ya − yb) + 3h(va + vb)`, `B = 6(yb − ya) − 2h(2va + vb)`, `C = h·va` (`ya`,
   `yb`, `va`, `vb`, `h` as §2.4, `yb` unwrapped from `ya`); when `A = 0` the root is `−C/B` (none when `B = 0` too).
2. **Unwrap** from the first: `v₀ = wrap180(e(U0))`, then `vₖ = vₖ₋₁ + wrap180(eₖ − vₖ₋₁)`. Between two successive
   candidates a piece moves one way and by less than one step's turn (under 16°, §3.6), so this follows the curve.
3. The day range is `[lo, hi] = [min vₖ − M, max vₖ + M]`. Its ends are unwrapped degrees (`lo < hi`, `hi − lo < 360`).
   It is an enclosure to draw: no figure is printed, spoken or copied from its ends (SCOPE C162). T1-10 prints values
   e takes: for a path e at U0 and at U1 from the engine's positions at those instants, for a span the least and the
   greatest candidate without the widening, each end's value the engine's (IN-suryantara §9 delta 106); a consumer
   printing a bound prints `wrap180` of it.

The interpolant lies within M of the chart's e at every instant (§3.4, §3.5), so `[lo, hi]` contains e of the chart's
position function at every instant of the day: a range that covers the day (R-U), never a single value at a working
instant (R-K). Without the widening it could miss the true range by up to M at each end; without the extrema it misses a
turn of e inside the day (Mercury or Venus near greatest elongation, V-GO4-21b); from the samples alone it collapses to
one or two values at 12:00 UT, and the reply's samples outside the window overstate it (V-GO4-21a).

The **distance from the Sun** over the day (T1-10's graha inspector under `combustion.measure = 'longitude'`) is the
range of |e| over the arc of the printed bounds, never the widened one (SCOPE C162): for that arc `[lo, hi]` its least
value is 0 when the arc contains a multiple of 360°, else the smaller of `|wrap180(lo)|` and `|wrap180(hi)|`; its
greatest is 180 when the arc contains an odd multiple of 180°, else the larger of the two.

The rule is the consumer's arithmetic on the reply (a kit helper, request R12); the engine returns the series only.

### 3.10 The star-anchored ayanāṃśas at the Sun's passage of their star (ruling R17 = C1, option (a))

The bounds of §3.4 and §4.5 assume an ayanāṃśa that is smooth over a step. SE forms the ayanāṃśas of `TRUE_PUSHYA`
(δ Cnc at 106°), `TRUE_REVATI` (ζ Psc at 359°50′) and `TRUE_CITRA` (Spica at 180°; AC §2.4) from the reference star's
apparent place, which includes the Sun's light deflection of the star (IR-GO R8, its §12 `realize.py`). δ Cnc (ecliptic
latitude about +0.08°) and ζ Psc (about −0.2°) pass behind or close to the solar disc at the Sun's yearly passage
(δ Cnc between 29 July in 1800 and 6 August in 2399, ζ Psc between 7 and 15 April over the same years; the date moves
later by about a day every 72 years). There the deflection swings SE's own ayanāṃśa within hours, by 2.41″–2.85″
(δ Cnc) and 1.07″–1.15″ (ζ Psc) at the passages of 1800, 1900, 2026, 2200 and 2399, at up to 0.0124–0.0167 °/d and
0.0026–0.0031 °/d; Spica, 2° from the ecliptic, by 0.11″ (COMPUTED, §12 `ayan.py`, `passage.py`, `swingrate.py`).
On that ayanāṃśa no step of §3.3 or §4.2 followed the swing: a sample inside it carried the swing's rate into the next
step, and the Hermite error reached about `(4/27)·h·|ȧ|` at h = 1/4 and up to the swing's full excursion at h = 1
(§12 `swing_h1.py`). Before C1, at the 2026 passage of δ Cnc, the geocentric Sun's error was 1.476e-3 (`M_Su` 1e-6) and
PA1's `yogaSum` 1.048e-3 (1e-5); element boundaries found on PA1's interpolant lay up to 7.22 s (yoga) and 3.83 s
(nakṣatra) from the exact crossings under `TRUE_PUSHYA`, and the Meṣa saṃkrānti up to 1.23 s under `TRUE_REVATI`, over
T1-01's 1 s (Port-C round 2; §12 `truestar.probe.ts`, `boundary2.py`).

**Ruling.** R17 is ruled option (a) by Port-C ruling C1 (`docs/plan/SCOPE.md`; IR-GO R8 is the same ruling): under the
three star-anchored modes the ayanāṃśa leaves out the Sun's deflection of the reference star. AC §2.2.1 realizes it in
both twins: the true ayanāṃśa is `get_ayanamsa_ex_ut(t, SEFLG_SWIEPH | SEFLG_NOGDEFL)`, a sidereal position is the
tropical position with `SEFLG_NONUT` minus the mean ayanāṃśa (the same flags with `SEFLG_NONUT`), and its speed the
tropical speed minus that ayanāṃśa's rate, a central difference at h = 2⁻¹⁰ d (AC §2.2.1 (1)–(4)). This spec's rule
does not change: the series sample the chart's position function (§3.2, §4.3), which no longer carries the swing. The
ayanāṃśa is smooth over every step, §3.4 and §4.5 hold for these modes without an exception, and GO4 and PA1 are
accepted under every ayanāṃśa.

**Measured under C1.** Worst `|H − P|` every 1/1024 d over the passage ± 1 d (COMPUTED with the engine, §12
`irsky-c3/probe/truestar.probe.ts`; topocentric at the observer of §7.1 item 3, 28.6139° N, 77.209° E, 216 m), against
the declared bound. Every figure is within it, and each `TRUE_PUSHYA` figure equals `LAHIRI`'s over the same span to
0.3%. The passage is the instant at which the Sun's sidereal longitude (AC §2.2.1 (4)) equals the star's fixed place;
each probe is centred on the passage's JD to three decimals, which lies within 41 s of it (COMPUTED by bisection to
1e-9 d with pyswisseph 2.10.03; SE's own `SEFLG_SIDEREAL | SEFLG_NOGDEFL` path gives the same instants to 0.01 s; §12
`irsky-r1fix-green/passage2.py`):

| Series (bound) | `TRUE_PUSHYA`: passage 2026-08-01 07:34:12 UT; probe centre JD 2461253.815, 36 s before it | `TRUE_REVATI`: passage 2025-04-09 20:20:22 UT; JD 2460775.347, 41 s before | `TRUE_CITRA`: passage 2025-10-17 07:44:43 UT; JD 2460965.823, 24 s after |
|---|---|---|---|
| GO4 geocentric Su (1e-6) | 3.762e-8 | 3.626e-8 | 4.810e-8 |
| GO4 geocentric Mo (5e-4) | 6.816e-6 | 1.821e-5 | 1.800e-5 |
| GO4 geocentric Ju (6e-3) | 1.503e-7 | 2.703e-9 | 4.906e-9 |
| GO4 geocentric Ra, mean node (1e-6) | 5.730e-9 | 2.899e-9 | 4.520e-9 |
| GO4 topocentric Su (1e-4) | 2.631e-5 | 2.726e-5 | 2.669e-5 |
| GO4 topocentric Mo (5e-4) | 7.814e-5 | 7.120e-5 | 7.182e-5 |
| GO4 topocentric Ju (2e-3) | 4.791e-6 | 4.633e-6 | 5.945e-6 |
| GO4 topocentric Ra, mean node (1e-6) | 9.329e-9 | 2.492e-8 | 1.107e-8 |
| PA1 `sunLon` (1e-5) | 8.874e-9 | 8.939e-9 | 1.084e-8 |
| PA1 `moonLon` (1e-5) | 1.188e-6 | 9.206e-7 | 9.645e-7 |
| PA1 `yogaSum` (1e-5) | 1.183e-6 | 9.124e-7 | 9.565e-7 |
| PA1 `elong` (1e-5) | 1.193e-6 | 9.287e-7 | 9.725e-7 |

PA1 is under the calendar ayanāṃśa `'chart'`. The elongations of Mo, Ju and Ra stay within their bounds in both bases
at the three passages (the largest share is 0.27 of the bound: topocentric `e` of Ra under `TRUE_REVATI`, 2.725e-5
against 1.01e-4). Over every passage 1800–2399 of δ Cnc and of ζ Psc (600 each), every 1/512 d over ± 1 d (COMPUTED
with the engine, §12 `irsky-c3/probe/sweep.probe.ts`): GO4 geocentric Su at most 7.23e-8 (0.072 of `M_Su`), Mo
1.70e-4 (0.34 of `M_Mo`), topocentric Su 2.75e-5 (0.28 of its 1e-4); PA1 `sunLon` 1.65e-8, `moonLon` 2.17e-6, `yogaSum`
2.18e-6 (0.22 of 1e-5): the figures of §3.4 and §4.5 for a smooth ayanāṃśa.

**Consequence for T1-01** (§4.5). Every yoga, nakṣatra, tithi and solar sign boundary within ± 1.5 d of each passage
1800–2398, found on the h = 1/4 Hermite (§2.1, §2.4), lies within 0.014 s of the crossing of the exact positions
(COMPUTED with pyswisseph and AC §2.2.1 (4) written out, which equals SE's `SEFLG_SIDEREAL | SEFLG_NOGDEFL` for the Sun
and the Moon to 6e-14° at the five instants checked; §12 `irsky-c3/boundary3.py`): under `TRUE_PUSHYA` yoga 0.012 s,
nakṣatra 0.012 s and tithi 0.013 s (5 522 boundaries); under `TRUE_REVATI` yoga 0.012 s, nakṣatra 0.012 s, tithi
0.013 s and the Meṣa saṃkrānti 0.0013 s (6 113). Round 2's examples are now within 0.003 s: yoga 160° on 1986-08-01 02:45:57 UT −0.0008 s, yoga
200° on 2027-08-01 13:49:50 UT −0.003 s, the Meṣa saṃkrānti of 2011-04-10 10:04:39 UT −0.0009 s. Their instants move
with the ayanāṃśa: the 2011 saṃkrānti by 26 s, the time the Sun takes to cover the 1.061″ by which SE's own ayanāṃśa
leaves (1) at that instant (§12 `irsky-c3/swing3.py`).

**What the tests hold** (§7.1 item 3, §7.2). The three passages stay as probes, and every series probed stays within
its bound. The probe finds at least 95% of each figure of the table from 1e-7 up. The figures below 1e-7 (geocentric
Su, Ra in both bases, geocentric Ju under `TRUE_REVATI` and `TRUE_CITRA`, PA1 `sunLon`) are where the twins' SE builds
(sweph 2.10.04, pyswisseph 2.10.03) part: the oracle's own figures for them are 0.25 to 1.19 times these, while every
figure from 1e-7 up agrees within 0.7% (COMPUTED, §12 `irsky-c3/oracle_figs.py`). The `TRUE_PUSHYA` and `TRUE_REVATI`
probes also show that the passage is there: SE's own ayanāṃśa (`get_ayanamsa_ex_ut(t, SEFLG_SWIEPH)`, with the
deflection) leaves AC §2.2.1 (1) by as much as 2.668″ (`TRUE_PUSHYA`, at JD 2461253.912) and 1.095″ (`TRUE_REVATI`, at
JD 2460775.131), every 1/1440 d over the passage ± 1 d, against 0.016″ thirty days earlier (COMPUTED, §12
`irsky-c3/swing3.py`); a series sampled on SE's own ayanāṃśa fails the probes, as it did before C1. Spica's swing peaks 2.07 d from the
passage, where the Sun is 2.06° from Spica in longitude and in latitude (0.114″; §12 `irsky-c3/swing3.py`), outside the
probe's ± 1 d, so the `TRUE_CITRA` probe checks the figures and bounds only.

---

## 4. PA1 `sunMoonSeries`

### 4.1 Request, basis and errors

`sunMoonSeries(req: SunMoonSeriesRequest, opts: {signal?} = {}): SunMoonSeries`, `req = {place, settings, startJdUt,
endJdUt}`.

- **Calendar basis, geocentric** (PC §2.5.1, §8.2): all positions use `cs = calSettings(settings)`: `settings` with
  `core.positions.topocentric := false` and `core.ayanamsa.mode := calA(settings)`, where `calA(s) =
  (s.panchanga.calendarAyanamsa = 'chart') ? s.core.ayanamsa.mode : s.panchanga.calendarAyanamsa`. The USER parameters
  apply as in PC §2.5.1.
- `calendarAyanamsa = calA(settings)`; `topocentric = false` always. `place` is validated at the IPC boundary and not
  read: the pañcāṅga is geocentric, so every place gives the same series.
- Validation: the window rules of §3.1 (`INVALID_INPUT`, `DATE_OUT_OF_RANGE` for direct callers; over IPC the IC
  validator's `INVALID_INPUT`, as there), the two ephemeris rows (`EPHEMERIS_ERROR`, `EPHEMERIS_FILE`) as there.

### 4.2 Grid

`h = 1/4` d, the grid of §2.1. One `SunMoonPatch` per patch of the grid.

### 4.3 Channels

At each sample instant t, with `☉ = P(t, Su, cs)` and `☾ = P(t, Mo, cs)` (geocentric):

| Channel | Value | Rate channel | Rate |
|---|---|---|---|
| `sunLon` | `☉.lon` | `sunSpeed` | `☉.speedLon` |
| `moonLon` | `☾.lon` | `moonSpeed` | `☾.speedLon` |
| `elong` | `norm(☾.lon − ☉.lon)` | `elongRate` | `☾.speedLon − ☉.speedLon` |
| `yogaSum` | `norm(☉.lon + ☾.lon)` | `yogaRate` | `☉.speedLon + ☾.speedLon` |
| `phaseK` | `moonPhase(☉, ☾, 'geocentric').illuminatedFraction` (AC §2.8) | `phaseKRate` | §4.4 |

`elong` and `yogaSum` are the tithi and yoga angles of the pañcāṅga in the calendar basis (PC §2.5.3); `phaseK` at a
sample instant equals the chart's `bodies.Mo.phase.illuminatedFraction` for the same instant under geocentric
settings (it is the same function of the same positions).

### 4.4 `phaseKRate` (derived, analytic)

AC §2.8: `uX = (cos β cos λ, cos β sin λ, sin β)` for the Sun (λ☉, β☉, R = ☉.dist) and the Moon (λ☾, β☾, D = ☾.dist);
`c = uM·uS = cos ψ`; the phase angle i satisfies `cos i = (D − R c)/ρ` with `ρ = √(R² + D² − 2RDc)` (the law of cosines
in the Earth–Moon–Sun triangle; the same angle as AC's `atan2(R sin ψ, D − R cos ψ)`); `k = (1 + cos i)/2`.

Differentiating `k = ½ + (D − Rc)/(2ρ)` with `ρ̇ = (RṘ + DḊ − (ṘD + RḊ)c − RDċ)/ρ` and collecting terms:

```
k̇ = [ R²(D·c − R)·ċ + R²(1 − c²)·Ḋ − R·D·(1 − c²)·Ṙ ] / (2ρ³)                       per day
ċ = u̇M·uS + uM·u̇S
u̇ = λ̇r·(−cos β sin λ, cos β cos λ, 0) + β̇r·(−sin β cos λ, −sin β sin λ, cos β)     λ̇r = speedLon·π/180, β̇r = speedLat·π/180
Ṙ = ☉.speedDist,  Ḋ = ☾.speedDist                                                      AU/day (request R1, §10)
```

(Coefficient check: the Ḋ terms of `ḟρ² − fρρ̇` with `f = D − Rc` are `(R² + D² − 2RDc) − (D − Rc)² = R²(1 − c²)`; the Ṙ
terms `−c(R² + D² − 2RDc) − (D − Rc)(R − Dc) = −RD(1 − c²)`; the ċ terms `−R(R² + D² − 2RDc) + RD(D − Rc) = R²(Dc − R)`.)
COMPUTED: against a central difference of k (±0.001 d) at 40 000 random instants 1800–2400 the formula differs by at
most 6.4e-7 per day. The rate is exact for SE's positions; the distance rates contribute up to about 3e-5 per day.
Worked example: V-PA1-08 (§6.2).

### 4.5 Declared errors

`maxErrorDeg = 1e-5` (the channels `sunLon`, `moonLon`, `elong`, `yogaSum`) and `maxErrorPhase = 1e-6` (`phaseK`).
COMPUTED (40 000 random intervals 1800–2400, Lahiri, h = 1/4): Moon 2.19e-6°, elong 2.18e-6°, yogaSum 2.19e-6°, Sun
2.9e-8°, phaseK 3.67e-8. Every calendar ayanāṃśa is smooth over a step (the star-anchored ones since ruling C1,
§3.10), so it shifts every sidereal longitude by a smooth function of time and changes none of these figures
materially. The turn per step is at most 15.4 × 0.25 + 1.02 × 0.25 < 4.2°.

Consequence for T1-01: an element boundary found on the interpolant (a crossing of `elong` by a multiple of 12° or 6°,
of `moonLon` or `yogaSum` by a multiple of 13°20′, of `sunLon` by a multiple of 30°) lies within
`2.2e-6° / (10.8 °/d) = 0.018 s` (the slowest elongation rate) of the crossing of the exact positions, inside the 1 s
INSTRUMENTS T1-01 allows against `dayPanchanga`; for the Sun within `3e-8 / 0.95 °/d < 0.01 s`. This holds for every
calendar ayanāṃśa: within ± 1.5 d of the Sun's passages of δ Cnc and ζ Psc, 1800–2398, every element boundary lies
within 0.014 s under ruling C1 (`TRUE_PUSHYA`, `TRUE_REVATI`; §3.10).

### 4.6 Edge cases

| Case | Rule |
|---|---|
| Polar place | Not read (geocentric, §4.1); no sunrise is involved. |
| Unknown birth time | Not read: the request has no birth instant. |
| DST | None (JD UT). |
| Station | Sun and Moon never turn (AC §7.1). |
| New moon, full moon | `elong` wraps 360 → 0 at the new moon (the interpolant unwraps); k is smooth there, also at a central eclipse (k ≈ ψ²(R/(R − D))²/4 depends on ψ², which is smooth). The interpolated k may stray outside [0, 1] by at most `maxErrorPhase`; consumers clamp for display. |
| Sign and nakṣatra boundaries | `sunLon`, `moonLon`, `yogaSum` wrap at 360 like longitudes. Boundary instants for the pañcāṅga's own records are `dayPanchanga`'s (IR-PA); PA1 draws. |
| Calendar basis differs from the chart's | Intended (PC §2.5.2): BIRTH-01 (chart RAMAN, calendar LAHIRI) puts the Vaidhṛti end at 04:38:56 IST on the calendar basis and at 23:51:47 IST the evening before on the chart's (V-PA1-03). |

---

## 5. GO6 `houseFrom` and DA4 `lordRelation`

### 5.1 Rule

`src/shared/astro/houseFrom.ts` (pure, DOM-safe; the engine and the renderer use the same functions, D24):

```
houseFrom(sign, refSign)  = ((((sign − refSign) rem 12) + 12) rem 12) + 1             1 … 12
lordRelation(aSign, bSign) = { bFromA: houseFrom(bSign, aSign), aFromB: houseFrom(aSign, bSign) }
```

- `houseFrom(sign, refSign)` is the house that `sign` occupies counted from `refSign`, the reference counted as 1
  (inclusive count; JM §0.2 "Count from A to B (inclusive) is ((B − A) mod 12) + 1"; Y §1.1
  `houseFrom(X, R) = ((sign(X) − sign(R)) mod 12) + 1`; FN §0; DSP §5.2; the bhakūṭa counts of CM §2.7). The counted
  sign comes first and the reference second, as in Y §1.1. T §5.1 writes the gocara count reference-first,
  `h(moonSign, transitSign)`, and so does the private helper in `gochara.ts`: the migration swaps their arguments
  (§5.4).
- Domain: each argument must be a `number` that is an integer in 0 … 11 (`Number.isInteger(x) && x >= 0 && x <= 11`;
  `−0` passes and counts as 0). Otherwise a plain `RangeError` with the message `<name> must be a sign index 0..11`,
  `<name>` being `sign`, `refSign`, `aSign` or `bSign`; the first argument is checked first (the pattern of
  `gochara.ts` `checkSign`). No engine caller can reach it with a valid chart (§5.4).
- Identities (tested over all 144 pairs, §7.3): `houseFrom(s, s) = 1`; `houseFrom(r + n − 1 mod 12, r) = n`;
  `bFromA + aFromB = 14` when `aSign ≠ bSign`, and `(1, 1)` when equal; `lordRelation(b, a)` swaps the two fields;
  opposite signs give `(7, 7)`.
- DA4 takes **signs**: the caller resolves each daśā lord to its D1 sign (INSTRUMENTS T1-02 named it
  `dashaLordRelation(a, b)`; IC fixed `lordRelation(aSign, bSign)`). T1-02's "Between the lords" `n/m` is
  `bFromA/aFromB` for the period lords A (outer) and B (inner). T1-03's gutter number for sign s from the reference R
  is `houseFrom(s, R)`.

### 5.2 Sources

- **Inclusive count, the reference as the first**: PD 26.2 (T §5.2, Sanskrit as quoted there): the transiting Moon is
  good *tri-daśa-ṣaṭ-saptādya-gaḥ*, "going in the 3rd, 10th, 6th, 7th and the first (*ādya*)" from the natal Moon;
  the first is the Moon's own sign, so `houseFrom(s, s) = 1`. The Sāṛhe Sātī (DRIK-SS: Saturn in the Moon sign and the
  signs before and after it; AS-SS: Rising, Peak, Setting) counts 12th, 1st, 2nd from the Moon sign (T §4.3).
- **The pair of counts**: MC 6.31 **[VERIFIED MC 6.31, MC-KDJ p. 340, in CM §2.7]** names the pairs 6/8, 9/5 and 2/12;
  each pair is (count of B from A, count of A from B) and sums to 14; Tiwari's ready-reckoner **[VERIFIED TIWARI
  p. 158, in CM §2.7]** lists the other pairs 1/1, 3/11, 4/10, 7/7.

### 5.3 Edge cases

| Case | Rule |
|---|---|
| Same sign | `houseFrom = 1`; `lordRelation = (1, 1)` (TIWARI "1/1"). |
| Wrap past Pisces | `houseFrom(0, 11) = 2` (Aries is 2nd from Pisces; AS-SS "Aries, Setting"). |
| A sign boundary | The functions take sign indices; which sign a body occupies (`[30k, 30k + 30)`, a longitude of exactly 30k in sign k) is the caller's, from the chart. |
| Unknown birth time | The caller passes each candidate sign; the count of each is exact (R-U is the caller's). |
| Polar, DST, station, retrograde | Not applicable (no time and no longitude enter). |

### 5.4 Migration (behaviour-neutral)

Every copy below computes the floored remainder of an integer difference in −11 … 11 plus one, which is `houseFrom`
with the arguments mapped as shown; all callers pass sign indices taken from `splitLongitude(…).sign`, `facts.sign`,
a 0 … 11 loop or `checkSign`, so the new `RangeError` cannot fire. The 500-case cross-check must stay at zero
mismatches and the whole vitest suite green.

| File | Before IR-SKY | After IR-SKY (landed) |
|---|---|---|
| `src/shared/astro/houseFrom.ts` | (new) | `houseFrom`, `lordRelation` (§5.1) |
| `src/engine/math.ts` `countSigns` (`:142`) | `countSigns(from, to) = mod(to − from, 12) + 1` (callers `dignity.ts:213`, `shadbala.ts:787`, `dasha/chara.ts:82`, `dasha/ashtottari.ts:190`, files IR-SKY does not own; each passes chart sign indices) | body `return houseFrom(to, from)`; name and callers unchanged |
| `src/engine/math.ts` `houseOfSign` | `houseOfSign(sign1, lagnaSign1)`, 1-based; no caller in `src`, its display §5.2 vectors in `test/core/math.test.ts` | deleted with R9 (§10), its vectors being V-GO6-05 |
| `src/engine/functional.ts` `houseOfSign` | `export houseOfSign(s, L)`, used by `housesRuled` and imported by `src/engine/bhavesha.ts` (IR-OV) | deleted after R3 (§10); `housesRuled` calls `houseFrom(s, L)` (`:36`) |
| `src/engine/yogas/facts.ts` `countFrom` | `export countFrom(xSign, rSign)`, used in `facts.ts` and in `catalog.ts` (IR-YO) | deleted with R4 (§10); `facts.ts` calls `houseFrom(x, r)` (same order; `:175`, `:190`) |
| `src/shared/astro/gochara.ts` private `houseFrom` | private `houseFrom(ref, sign)` (reference first) | deleted; imports GO6 and **swaps the arguments**: `houseFrom(signs[p], moon)`, `houseFrom(signs[q], moon)`, `houseFrom(signs[p], lagna)` (`:73`, `:89`, `:96`) |

This table is IR-SKY's share: the four engine copies INSTRUMENTS-PORT §1.3 and §3.4 name. The import lines in
`bhavesha.ts` and `catalog.ts` belong to IR-OV and IR-YO (requests R3, R4); the renderer copies are requests R5 and R6.
More copies of the same count exist in files other packages own, found after the table was drawn; each is a finding
(F4, §10) with a request to its owner (R18–R23, R31, R34), so that "the engine uses the same functions"
(INSTRUMENTS-PORT §5.4) comes true file by file; F4 leaves the seven in the browser-preview mock to 2B. Each one is
behaviour-neutral by the argument above.

---

## 6. External vectors

Every vector names its source and its provenance class (the labels at the head of this file). "H" is the interpolated
value (§2.4) of a series built by this spec's rule; "SE" the chart's position function at the same instant. Instants
printed in TT convert to UT with the engine's ΔT (`jd_ut = jd_tt − ΔT(jd_ut)`, iterated; ΔT ≈ 68.9 s in 2026).

### 6.1 GO4 and SU2

Series for V-GO4-01 … 10: geocentric, Lahiri, mean nodes, window `[2461038.0, 2461416.0)` (2025-12-28T12:00Z …
2027-01-10T12:00Z), h = 1 d. The PAC instants (0h TT ≈ 23:58:51 UT) fall at s ≈ 0.4992, the middle of an interval,
where the Hermite error is largest. Tolerance: `|H − PAC| ≤ M_B + 0.001°` (0.001° is E13A-X's tolerance for PAC values;
the offsets SE − PAC are at most 0.24″ in size, the largest −0.236″ at V-GO4-03, §12 `pacoff.py`).

| Id | Body, date (0h TT) | Printed (PAC-NL26) | H − PAC | H − SE | Prov. |
|---|---|---|---|---|---|
| V-GO4-01 | Su 2026-01-01 | 256°20′45.4864″ | −0.014″ | −2.6e-8° | published |
| V-GO4-02 | Mo 2025-12-29 | 358°42′17.0338″ | +0.156″ | +1.04e-4° | published |
| V-GO4-03 | Mo 2025-12-30 (crossed 0° since V-GO4-02) | 12°58′29.4486″ | +0.233″ | +1.30e-4° | published |
| V-GO4-04 | Ve 2026-01-06 (superior conjunction) | 261°16′26.9642″ | −0.023″ | +4.1e-8° | published |
| V-GO4-05 | Ma 2026-01-09 (conjunction) | 264°37′00.846″ | −0.026″ | −7.9e-9° | published |
| V-GO4-06 | Me 2026-01-21 (superior conjunction) | 276°17′07.1806″ | −0.020″ | +1.1e-7° | published |
| V-GO4-07 | Sa 2026-03-25 (conjunction) | 340°26′57.8029″ | −0.173″ | −5.8e-8° | published |
| V-GO4-08 | Ju 2026-07-29 (conjunction; deflection visible) | 102°03′59.296″ | −0.195″ | −7.7e-6° | published |
| V-GO4-09 | Sa 2026-07-26 (retrograde station day) | 350°31′07.2818″ | −0.209″ | −2.9e-10° | published |
| V-GO4-10 | Me 2026-06-29 (retrograde station day) | 92°00′25.9596″ | +0.009″ | −1.4e-6° | published |

Elongation (SU2), same series; expected `e = signedDiff(PAC_B, PAC_Su)` of the two printed values of the day:

| Id | Body, date | Working (printed B − printed Su) | Expected e | H(e) − expected | Prov. |
|---|---|---|---|---|---|
| V-GO4-11a | Sa 2026-03-25 | 340°26′57.8029″ − 340°07′35.9229″ = +19′21.8800″ | +0.3227444° | −0.19″ | derived from published |
| V-GO4-11b | Ju 2026-07-29 | 102°03′59.296″ − 101°41′22.267″ = +22′37.029″ | +0.3769525° | −0.20″ | derived from published |
| V-GO4-11c | Ve 2026-01-06 | 261°16′26.9642″ − 261°26′23.2422″ = −9′56.2780″ | −0.1656328° | −0.01″ | derived from published |
| V-GO4-11d | Ma 2026-01-09 | 264°37′00.846″ − 264°29′46.709″ = +7′14.137″ | +0.1205936° | −0.01″ | derived from published |
| V-GO4-11e | Me 2026-01-21 | 276°17′07.1806″ − 276°43′12.3996″ = −26′05.2190″ | −0.4347831° | −0.01″ | derived from published |

Tolerance `M_B + M_Su + 0.002°`.

The Moon's elongation at the USNO phase instants (USNO-PHASES; a phase is the instant when the Moon's apparent
longitude exceeds the Sun's by 0°, 90°, 180°, 270°, PC §17.3). Series: geocentric, Lahiri, window `[0h UT ten days
before, + 30 d)` (samples at integer JD, §2.1). The instants are printed to the minute, so the phase falls within
30 s of the printed instant, and the tolerance is `ė × 30 s + M_Mo + M_Su`, with ė the Moon's elongation rate over
the printed minute ± 30 s (SE, rounded up to 0.001 °/d; COMPUTED, §12 `usno_rate.py`). The rate is the vector's own:
the Moon's elongation rate ranges from about 10.8 to 14.4 °/d (the largest 1800–2400 at a 1/8-d scan: 14.393 °/d), so
no single rate under 14.4 °/d bounds every vector.

| Id | Phase (UT) | Expected e | ė (°/d) → tolerance | H(e) | Prov. |
|---|---|---|---|---|---|
| V-GO4-12 | Full Moon 2024-12-15 09:02 | ±180 (`signedDiff` gives −180) | 13.265 → 0.00511° | −179.99715 (circular difference 0.0029°) | published |
| V-GO4-13 | First quarter 2025-01-06 23:56 | +90 | 13.060 → 0.00504° | +89.99732 (JPL-HZ elongation 89.9973325, E5-PH-05) | published |
| V-GO4-14 | Last quarter 2025-01-21 20:31 | −90 | 10.807 → 0.00425° | −89.99845 | published |
| V-GO4-15 | New Moon 2025-01-29 12:36 | 0 | 12.935 → 0.00499° | +0.00014 | published |

Nodes and Ketu:

| Id | Vector | Expected | H | Prov. |
|---|---|---|---|---|
| V-GO4-16 | VAYA-RA-2025: Rāhu enters Kumbha (11 → 10) on 2025-05-18 at 2:04 PM, read as 14:04 UTC (JD 2460814.0861111). The page names no node type, ayanāṃśa or time zone; the mean node and UTC are identified by fit (COMPUTED, §12 `vaya.py`): the mean node (Lahiri) reaches 330° at 14:04:33 UT (14:04:33.4), the true node only on 2025-05-29 at 18:47:37 UT, and the minute read as IST (08:34 UT) leaves the mean node 0.012° from 330°, outside the tolerance. The tested value assumes Lahiri, which the page does not name. Series geocentric Lahiri mean nodes, window `[2460810.5, 2460820.5)`, patch `(2460810.0, 1, 12)`; s = 0.0861 between the samples 330.0045837 (−0.0529920 °/d) at JD 2460814.0 and 329.9515917 (−0.0529920 °/d) at 2460815.0 | `λ_Ra = 330°` within `3 min × 0.053 °/d = 1.1e-4°` + `M_Ra` | 330.0000205 | published (node type, ayanāṃśa and zone by fit) |
| V-GO4-17 | VAYA-KE-2025: Ketu 5 → 4 at the same minute, on the same reading | `λ_Ke = 150°` | 150.0000205 | published (as V-GO4-16) |
| V-GO4-18 | DE440, all 28 instants of `test/fixtures/jpl-de440.json` (1900–2100, among them `ref-2000` JD 2451544.5, `ref-2025` 2460676.5 and `r050` 2482076.5087594): `H + trueAyanamsaUt(t) − DE440`, series geocentric Lahiri true nodes, window `[t − 1, t + 1]` (h = 1 d, so s is the instant's fraction of a day after 0h UT) | Su … Sa within `M_B + 0.05″` (the fixture's planets-and-Moon tolerance); the true node against `Ra_osc` within `M_Ra + 0.5″` (its true-node tolerance) | The engine (SE 2.10.04), over all 28 × 7: largest 0.538″ (Ju, r000; `M_Ju` = 21.6″), the Moon 0.423″ (r180; `M_Mo` = 1.8″), the others within 0.041″; the true node 0.090″ (ref-1950). Nearly all of it is the series' own `H − P`: the chart's `P` of Su … Sa differs from DE440 by at most 0.014″. Over the three named cases and Su, Mo, Ju, Sa only: 0.063″ (Mo, ref-2000). The oracle (pyswisseph 2.10.03) finds 0.266″ over those (Mo, r050): its ΔT for 2083 is 0.46 s shorter than SE 2.10.04's, which the fixture's instants carry (`jd_tt = jd_ut + ΔT` of SE 2.10.04) | independent ephemeris |
| V-GO4-19 | True node, central difference at 2029-06-21 00:00 UT (JD 2462308.5): SE `speedLon` = +0.128223 °/d (an outlier: −0.005545 and −0.005840 at ±0.001 d); `λ(t − 0.125)` = 250.4435288118, `λ(t + 0.125)` = 250.4421388573 (the speeds and the two longitudes are COMPUTED with pyswisseph, §12 `vec2.py`) | `speed = (250.4421388573 − 250.4435288118) / 0.25 = −0.0055598 °/d` | — | derived (the §3.2 rule on COMPUTED inputs) |
| V-GO4-20 | Grid rule, §2.2 (six windows) | as tabled there | — | derived |

The day range of §3.9. The windows are civil days at New Delhi (IST = UT + 5:30). What the rows show (one sample
inside the day, an extremum between samples, the arc across ±180) is derived from the §2.1 grid and the §3.9 rule. The
values are COMPUTED with pyswisseph (§12 `dayrange.py`): the true ranges (SE's geocentric Lahiri e at every minute of
the day, 1 441 instants, unwrapped from e(U0)), the end values, the samples and Mercury's turn. They test the rule and
its agreement with SE, not agreement with an external source. Series: geocentric, Lahiri, mean nodes, all nine with
elongation, over `[U0, U1]`:

| Id | Window | Body: true day range; samples strictly inside; reply samples | What it shows | Prov. |
|---|---|---|---|---|
| V-GO4-21a | BIRTH-01's day 2025-01-14 IST: U0 = 2460689.2708333 (2025-01-13T18:30Z), U1 = U0 + 1 | Me: [−16.0792, −15.6110]; −15.7388; −16.2043, −15.7388, −15.2634. Ve: [47.0950, 47.1237]; 47.1036. Mo: [177.9479, 190.2955] unwrapped (e(U0) = 177.9479, e(U1) = −169.7045); −173.0183; 174.5530, −173.0183, −160.9008 | One sample inside: the samples alone give one value (Me misses 0.34° of the day); the reply's three overstate it by more than M; the Moon's range crosses ±180 | derived (values COMPUTED) |
| V-GO4-21b | Delhi civil day 2025-03-08 IST: U0 = 2460742.2708333, U1 = U0 + 1 | Me: [18.1262, 18.1564]; 18.1451; 18.1369, 18.1451, 18.0288. Mercury's e turns (eRate = 0) at JD 2460742.570408 (2025-03-08 01:41 UT), e = 18.156418 | The extremum is inside the day and between samples: e(U0) = 18.1510, the sample and e(U1) = 18.1262 miss the greatest e by 0.0054°, more than M (0.003001) | derived (values COMPUTED) |

Tolerance: `[lo, hi]` of §3.9 contains the chart's e at every minute of the day; `[lo + M, hi − M]` lies within the
true range ± M; the tabled true ranges agree with the engine's minute scan within 1e-4° (printed to 4 decimals).

### 6.2 PA1

Series: the §4 rule (calendar basis, geocentric, h = 1/4), crossing instants found by bisection on the interpolant.
Tolerances:
- **Minute-printed instants (V-PA1-01 … 06): 60 s.** It is the tolerance tested, not a sum of bounds. The printed
  minute is up to 60 s from the instant when the almanac truncates (Drik's V-PA1-04 and V-PA1-06 behave so) and up to
  30 s when it rounds (V-PA1-05), and the almanac's own offset from SE reaches 0.57 min (PC §17.3); the two can add to
  more than 60 s. Observed `H − published`: −8.5, +23.8, −4.3, +30.3, −14.3 and +38.3 s for V-PA1-01 … 06, the largest
  38.3 s; the SE roots agree with the interpolant within 0.01 s (§12 `pa1.py`).
- **V-PA1-07: 10 s**, E13A-X's tolerance for the Sun's crossings (`PAC-SU-2026`), which covers the root of the
  Lagrange interpolant of the printed daily values and the TT → UT conversion. Observed +0.4 s.
- **V-PA1-08, 09**: the source's own precision (MEEUS prints k to 4 decimals: ± 5e-5; JPL-HZ ± 3e-5), plus
  `maxErrorPhase`.
- **V-PA1-10: 1e-6 per day**: §4.4's rate agrees with a central difference of k within 6.4e-7 per day, and the expected
  value is printed to 7 decimals (± 5e-8).

| Id | Vector | Published | H crossing | Prov. |
|---|---|---|---|---|
| V-PA1-01 | PAC-PH new moon (`elong` = 0), Lahiri | 2026-12-09 06:22 IST | 06:21:51.49 IST (SE root 06:21:51, PC §17.3) | published |
| V-PA1-02 | PAC-PH first quarter (`elong` = 90) | 2026-01-26 10:17 IST | 10:17:23.78 IST | published |
| V-PA1-03 | BIRTH-01: settings `core.ayanamsa.mode = RAMAN`, `panchanga.calendarAyanamsa = LAHIRI`; DRIK-DP "Vaidhriti upto 04:39 AM, Jan 14" (`yogaSum` = 360 → 0) | 2025-01-14 04:39 IST | 04:38:55.66 IST (on the chart basis RAMAN it would be 2025-01-13 23:51:47 IST, COMPUTED in PC §2.5.9 CAL-05) | published |
| V-PA1-04 | BIRTH-01: DRIK-DP "Moon enters Karka 04:19" (`moonLon` = 90, calendar Lahiri) | 04:19 IST | 04:19:30.33 IST | published |
| V-PA1-05 | DRIK-DP 2026-06-15: Śūla (yoga 9) ends (`yogaSum` = 120°) | 08:56 IST | 08:55:45.72 IST | published |
| V-PA1-06 | DRIK-DP 2026-06-15: Mṛgaśirā ends (`moonLon` = 66°40′) | 19:08 IST | 19:08:38.28 IST | published |
| V-PA1-07 | PAC-NL26 Sun 8 → 9 (`sunLon` = 270), E13A-X `PAC-SU-2026` (root of the interpolant of the printed daily values) | 2026-01-14T09:38:28.8 TT = 09:37:19.9 UT | 09:37:20.3 UT (+0.4 s) | derived from published |
| V-PA1-08 | `phaseK`, MEEUS Example 48.a, 1992-04-12 0h TD (`jd_ut` = 2448724.4993226, ΔT 58.53 s) | k = 0.6786 (± 5e-5); JPL-HZ 0.6785466 (± 3e-5) | 0.6785630 | published |
| V-PA1-09 | `phaseK`, E5-PH-05, 2025-01-06 23:56 UT | JPL-HZ 0.5012358 (± 3e-5) | 0.5012356 | published |
| V-PA1-10 | `phaseKRate` at the V-PA1-09 instant (2025-01-06 23:56:00 UT, JD 2460682.49722222; the 7-decimal JD 2460682.4972222 is 1.9 ms earlier and moves the Moon by 3e-7°), worked below from COMPUTED positions and rates (§12 `vec3.py`) | — | 0.1139302 /day | derived (the §4.4 formula on COMPUTED inputs) |

V-PA1-10 working (the inputs are SE geocentric Lahiri values, COMPUTED; numbers rounded for print): Sun
λ = 262.7209584°, β = 9.21e-6°, R = 0.9833409495 AU, λ̇ = 1.0191510 °/d, β̇ = 3.618e-5 °/d, Ṙ = 1.14585e-5 AU/d; Moon
λ = 352.7182624°, β = 1.4385621°, D = 0.0024762869 AU, λ̇ = 14.0790111 °/d, β̇ = 1.1937797 °/d, Ḋ = −3.1269e-6 AU/d.
Then c = 4.7043e-5 (ψ = 89.99730°), ċ = −0.2278657 /d, ρ = 0.9833440 AU, cos i from `(D − Rc)/ρ` gives i = 89.85841°
and k = 0.5012356; `k̇ = [R²(Dc − R)ċ + R²(1 − c²)Ḋ − RD(1 − c²)Ṙ] / (2ρ³) = 0.1139302 /d`. A central difference of k
over ±0.001 d gives 0.1139302 /d (agreement 1.2e-8).

Not used: BIRTH-01's DRIK-DP "Sun Makara 09:03". The SE Lahiri root is 08:55:42 IST, 7.3 min (0.0052°) earlier; the
Moon's and the yoga's DRIK instants of the same day agree within a minute, so the Sun's printed instant follows
another convention, and V-PA1-07 tests the Sun instead.

### 6.3 GO6 and DA4

Signs are indices (Ar 0 … Pi 11). The bhakūṭa notation "x/y" is unordered; each row states both counts.

| Id | Source and printed statement | Call → result | Prov. |
|---|---|---|---|
| V-GO6-01 | PD 26.2: the Moon in the 1st (*ādya*) from the natal Moon | `houseFrom(s, s) = 1` for every s | published |
| V-GO6-02 | AS-SS Pisces, row 8: Saturn in Aquarius, "Rising" (12th) | `houseFrom(10, 11) = 12` | published |
| V-GO6-03 | AS-SS Pisces, row 9: Saturn in Pisces, "Peak" (1st) | `houseFrom(11, 11) = 1` | published |
| V-GO6-04 | AS-SS Pisces, row 10: Saturn in Aries, "Setting" (2nd) | `houseFrom(0, 11) = 2` | published |
| V-DA4-01 | PYD p. 342: Ar–Sc in 6/8 | `lordRelation(0, 7) = {bFromA: 8, aFromB: 6}` | published |
| V-DA4-02 | PYD p. 342: Ta–Li in 6/8 | `lordRelation(1, 6) = {6, 8}` | published |
| V-DA4-03 | PYD p. 342: Cp–Aq in 2/12 | `lordRelation(9, 10) = {2, 12}` | published |
| V-DA4-04 | PYD p. 342: Pi–Le (6/8), Ar–Sg (5/9), Pi–Ar (2/12) | `lordRelation(11, 4) = {6, 8}`, `lordRelation(0, 8) = {9, 5}`, `lordRelation(11, 0) = {2, 12}` | published |
| V-DA4-05 | MC 6.31: the doṣa pairs 6/8, 9/5, 2/12, each summing to 14. The verse prints only these three pairs; that every distinct pair of signs sums to 14 is arithmetic on them: `houseFrom(b, a) + houseFrom(a, b) = ((b − a) mod 12) + ((a − b) mod 12) + 2 = 12 + 2` when `a ≠ b` | the three printed pairs occur, and every distinct pair sums to 14 (all 132) | derived from published (MC 6.31 pairs) |
| V-DA4-06 | TIWARI p. 158: 1/1, 3/11, 4/10, 7/7 | `lordRelation(3, 3) = {1, 1}`, `lordRelation(0, 2) = {3, 11}`, `lordRelation(0, 3) = {4, 10}`, `lordRelation(0, 6) = {7, 7}` | published |
| V-GO6-05 | DSP §5.2, 1-based `(s, L) → h`: (1,3)→11, (3,3)→1, (2,3)→12, (12,1)→12, (1,12)→2, (7,7)→1 | `houseFrom(0, 2) = 11`, `houseFrom(2, 2) = 1`, `houseFrom(1, 2) = 12`, `houseFrom(11, 0) = 12`, `houseFrom(0, 11) = 2`, `houseFrom(6, 6) = 1` | derived (spec vectors, 0-based by subtracting 1) |
| V-GO6-06 | Domain | `houseFrom(−1, 0)`, `houseFrom(12, 0)`, `houseFrom(1.5, 0)`, `houseFrom(NaN, 0)`, `houseFrom(0, '3')` throw `RangeError` naming the argument; `houseFrom(−0, 0) = 1` | derived |

---

## 7. Tests

### 7.1 Engine (`test/engine/series.test.ts`, vitest)

1. **Grid**: the §2.2 vectors; for 1 000 random windows (seed fixed in the test) every property of §2.1: patches in
   order, `n ≥ 2`, adjacent patches share their end instant, the window is covered, `t0 + j·stepDays` equals the
   sampled instant bit for bit, and two overlapping requests give identical samples on the overlap.
2. **Samples**: at every sample instant of a 36-month series of all nine (each basis, both node types) `lon` and
   `speed` equal `siderealPosition` exactly (the true node's speed equals the §3.2 central difference exactly); Ketu
   `lon = norm(lon_Ra + 180)` and `speed = speed_Ra` exactly; interpolated Ketu and Rāhu differ by 180° within 1e-9°
   (INSTRUMENTS-PORT §5.3); elongation samples equal `signedDiff` and the rate difference exactly. `bodySeries` (§3.2)
   equals each series of `transitSeries` bit for bit, in each basis, and applies the same checks. The evaluations of
   Rāhu's series (§3.2, §9.2) are counted in `test/engine/series-evals.test.ts`, which wraps `siderealPosition`: n
   samples take 2n + 1 with the true node under topocentric positions, 3n geocentric, and n with the mean node. The
   same file counts the evaluations of `sense` (§3.5, §9.1 line 6, §9.2) against the same request without
   `elongation`. Under geocentric positions, Su, Mo, Ma, Ju and Sa over 30 d add no call. Under topocentric positions
   they add exactly 5·n₁ geocentric calls (n₁ the step-1 instants: one for each of the four bodies and one for the Sun,
   which the four share), the Sun's at n₁ distinct instants; the only topocentric calls `elongation` adds are the Sun's
   at the Moon's instants that the Sun's series lacks (§3.5); and `sense` is the same as under geocentric positions.
   Over the window of SU1-GE-01 (one turn of Mercury), Su and Me add exactly 54 calls under geocentric positions (27
   halvings of 2 calls), and all nine make exactly 7·n₁ + 54 geocentric calls under topocentric positions, the Sun's at
   distinct instants. Before the Sun was shared, the code made 8·n₁ and 12·n₁ + 54 of them, and the test fails on it
   (§12 `irsky-r1fix-green/prefix/evals.out`).
3. **Bound**: `maxErrorDeg ≤ 0.01` for every series returned; at 2 000 random instants (seed fixed) per body and basis,
   `|H − P(t)| ≤ maxErrorDeg` (circular), and for e likewise; plus the probes, each evaluated every 1/1024 d over
   ±2 d of its instant unless stated (an error peak falls near s = 1/3 of a step, between the points of a coarser
   probe). "New Delhi" is the observer at latitude 28.6139° N, longitude 77.209° E, elevation 216 m, in both twins:
   §3.10's topocentric figures were measured there, and the topocentric Moon's moves by 2% at a point 2.9 km away:
   - geocentric, the worst superior conjunction of each body on the engine's grid `k·1 d` (§3.4, §12 `defl2.py`):
     Me JD 2593392.34, Ve 2581916.57, Ma 2477426.42, Ju 2499942.36, Sa 2539401.81; the probe finds at least 95% of the
     §12 figure (it is at the peak) and no more than `M_B`;
   - topocentric (New Delhi), the worst for the step 1/4 d (§12 `defl2.py`, `defl3.py`): Me 2576589.84 and
     2434871.50, Ve 2546302.61, Ma 2402551.95, Ju 2463232.86, Sa 2383620.91 and 2555654.69; no more than `M_B`;
   - topocentric, the Moon at the worst close perigee of §3.4 (JD 2451919.844, observer at 180° E on the equator;
     §12 `moontopo.py`), every 1/1024 d over ±0.5 d: the probe finds at least 95% of 1.186e-4 and more than the
     1.15e-4 of the random intervals, and no more than `M_Mo`;
   - the true-node outlier at JD 2462308.5, in both bases, with requests whose topocentric grid puts a sample on it;
   - the edge patches at both range ends (§3.4 "The edge patches"): the windows `[jdUtMin, jdUtMin + 2]` and
     `[jdUtMax − 2, jdUtMax]`, all nine with their elongations, true nodes, in both bases (New Delhi for topocentric),
     every 1/1024 d inside the edge patch: every series and elongation within its `maxErrorDeg`, and the probe finds at
     least 95% of each of the true node's four figures (1.69e-4 and 5.35e-5 geocentric, 7.53e-5 and 2.63e-5
     topocentric);
   - the star-anchored passages of §3.10 (`TRUE_PUSHYA` at JD 2461253.815, `TRUE_REVATI` at JD 2460775.347,
     `TRUE_CITRA` at JD 2460965.823), every 1/1024 d over ±1 d: GO4 Su, Mo, Ju and Ra (mean nodes) with their
     elongations in both bases (New Delhi, as above, for topocentric), and PA1's four angle channels under the calendar
     ayanāṃśa `'chart'`. Every series probed, elongations included, stays within its `maxErrorDeg` (ruling C1); the
     probe finds at least 95% of each figure of §3.10's table from 1e-7 up. For `TRUE_PUSHYA` and `TRUE_REVATI` the
     passage is there: the largest `|get_ayanamsa_ex_ut(t, SEFLG_SWIEPH) − AC §2.2.1 (1)|` every 1/1440 d over the
     passage ± 1 d is at least 95% of §3.10's 2.668″ and 1.095″.
4. **External**: V-GO4-01 … 21 (fixture `test/fixtures/external/IR-SKY.json`, written from §6 with sources and
   provenance); DE440 at all 28 fixture instants for Su … Sa (and the true node against `Ra_osc` within
   `M_Ra + 0.5″`), with the figures of the V-GO4-18 row reproduced; the VAYA fit of V-GO4-16 (the true node's crossing
   on 2025-05-29, the minute read as IST outside the tolerance); every vector's provenance is one of the classes at the
   head of this file, and each vector that carries COMPUTED values names them.
5. **Errors and cancellation**: each §3.1 row, for both channels, the window limit being the ledger's
   `TRANSIT_MAX_WINDOW_DAYS`. The two ephemeris rows are in `test/engine/series-ephemeris.test.ts`, which points SE at
   a directory without the files (the Moshier fallback: `EPHEMERIS_FILE`) and at one whose files are empty (an SE
   error: `EPHEMERIS_ERROR`) and restores the path; it changes SE's global state, so it is a file of its own (vitest
   runs each file in its own process); through main's handler (`src/main/handlers/engine.ts`, the IC validator first) a window
   past the range is `INVALID_INPUT` at `request.startJdUt` or `request.endJdUt`, never `DATE_OUT_OF_RANGE`, and a
   valid request answers `ok: true` with the engine's value; an aborted signal gives `CANCELLED`.
6. **Day range** (§3.9, V-GO4-21): the rule, written in the test from §3.9, on the engine's reply over each window, for
   all eight elongations: `[lo, hi]` contains the engine's own e at every minute of the day (1 441 instants, unwrapped
   from e(U0)), and `[lo + M, hi − M]` lies within the minute range ± M; the samples strictly inside the window are at
   most two and miss the day range by more than M (V-GO4-21a, Me); the candidates without the extremum miss the greatest
   e by more than M (V-GO4-21b, Me); the Moon's range is unwrapped across ±180.

PA1: the §4.3 identities at every sample (`phaseK` equals `moonPhase(…).illuminatedFraction` of the same positions, and
the chart's `bodies.Mo.phase` at the same instant under geocentric settings; INSTRUMENTS-PORT §5.3), the bounds at
2 000 random instants, `phaseKRate` against a central difference (≤ 1e-6 per day), V-PA1-01 … 10, the calendar basis
(BIRTH-01 settings give `calendarAyanamsa = 'LAHIRI'` and `topocentric = false`; two places give equal series).

### 7.2 Oracle (`oracle/tests/test_series.py`, pytest)

The same §6 vectors (V-GO4-12 … 15 at their own rates ė, V-GO4-21 by its own implementation of §3.9), computed by
`oracle/py/series.py` from this text, with its own implementation of §2.4; the bounds at 2 000 random instants per body
and basis; the probes of §7.1 item 3, each over its own span (the star-anchored passages of §3.10 among them, checked
as there); the two ephemeris rows of §3.1 (an SE error `EPHEMERIS_ERROR`, a Moshier result `EPHEMERIS_FILE`); the
phaseKRate check.

### 7.3 Count (`test/shared/houseFrom.test.ts`)

All 144 pairs against `((s − r) mod 12) + 1` written independently; the identities of §5.1; §6.3 (V-DA4-05: the three
printed pairs occur, and all 132 distinct pairs sum to 14); the domain errors; and that the two copies deleted with
R4 and R9 (§10, applied) stay deleted: no engine file names `countFrom` or `houseOfSign` in code (`facts.ts` and
`math.ts` declared them, `catalog.ts` imported `countFrom`), and `test/core/math.test.ts` does not import
`houseOfSign`. The migration's acceptance is the existing suites unchanged and the 500-case cross-check at zero
mismatches.

---

## 8. Cross-check section `series-ext` (ARCHITECTURE "Extension: series-ext", for INT to fold)

### 8.1 Shape

One object per case (`null` if the case errors), with the case's calc settings and fixed ΔT on both sides:

```
series-ext = {
  transit: {
    start_jd, end_jd,                                        // [jd_ut, jd_ut + 8.3]
    basis: { ayanamsa, nodes, topocentric },
    series:     [ { body, max_error_deg, patches: [ { t0_jd, step_days, n, lon: [n], speed: [n] } ] } ],   // 9, CANON
    elongation: [ { body, max_error_deg, patches: [ { t0_jd, step_days, n, e: [n], e_rate: [n] } ],         // 8, CANON
                    sense: null | { at_start, turns: [ { t_jd, sense } ] } } ]
  },
  sun_moon: {
    start_jd, end_jd,                                        // [jd_ut, jd_ut + 2.3]
    calendar_ayanamsa, topocentric, max_error_deg, max_error_phase,
    patches: [ { t0_jd, step_days, n, sun_lon, sun_speed, moon_lon, moon_speed, elong, elong_rate,
                 yoga_sum, yoga_rate, phase_k, phase_k_rate } ]                                            // lists of n
  }
}
```

- `transit` is `transitSeries` with `input` the case chart's input, the case settings, all nine bodies,
  `startJdUt = jd_ut`, `endJdUt = jd_ut + 8.3` (one float add) and `elongation: true`. `sun_moon` is `sunMoonSeries`
  with the case place and settings over `[jd_ut, jd_ut + 2.3]`. Both windows are inside the range for every generated
  case; a `DATE_OUT_OF_RANGE` makes the section `null` on both sides.
- Field names are the contract's in snake case; lists keep their order. With the default settings a case has one
  patch per series (10 or 11 samples per body, 11 or 12 Sun–Moon samples, by the window's phase on the grid); under
  topocentric the Moon has 134 or 135 samples and the others 35 or 36.
- `sense` (IR-SU §8.4, Request 15; §10 SU-15, SU-C29) is the entry's `ElongationSeries.sense` (§3.5), after
  `patches`: `null` for Ra and Ke; for Me, Ve, Mo, Ma, Ju and Sa `at_start` is `atStart`, and `turns` lists
  `{ t_jd, sense }` for each of its turns in time order, `t_jd` the turn's `jdUt` and `sense` its `sense` (`'east'` or
  `'west'`): the turns with `start_jd < t_jd < end_jd`, often none for Me and Ve and none ever for Mo, Ma, Ju and Sa.

### 8.2 Registry

- TypeScript: `src/engine/dumpExt/series.ts` `seriesExtDump` returns the object (`DumpSeriesExt` becomes this shape).
- Oracle: `oracle/py/series.py` `series_ext(case)`. No registry change: `OMIT_UNTIL_LANDED`
  (`oracle/py/dump_registry.py`) omits a key only while no function resolves for it (IC §13).
- `test/integration/dump.test.ts` `ORACLE_EXT_SECTION_KEYS` row: `'series-ext': ['transit', 'sun_moon']` (one targeted
  edit, IC ruling 16), and the oracle twin's row likewise.
- `VARIANTS = {"series-ext": ["core.ayanamsa.mode", "core.ayanamsa.userT0JdTt", "core.ayanamsa.userAyanT0Deg",
  "core.ayanamsa.userAyanT0Kind", "core.nodes.type", "core.nodes.alwaysRetrograde", "core.positions.topocentric",
  "panchanga.calendarAyanamsa"]}` (`alwaysRetrograde` changes no value; it is declared so the sweep proves that).
  Declaring `core.ayanamsa.mode` has the consequence `sensitivity-ext` already records (R7, §10).
- Variant file `oracle/variants/series.json`, `sections: ["series-ext"]`, patches: true nodes; topocentric; both;
  `alwaysRetrograde: false`; `calendarAyanamsa: 'chart'`; `core.ayanamsa.mode: 'RAMAN'` (the bases differ, as
  BIRTH-01); `TRUE_CITRA` with `calendarAyanamsa: 'chart'`; `TRUE_PUSHYA` with `calendarAyanamsa: 'chart'` (the
  star-anchored mode of §3.10; the sweep compares samples, which both twins take from the chart's position function,
  AC §2.2.1 under ruling C1); `USER` with its defaults. Acceptance: 0 mismatches.

### 8.3 Tolerances (`TOLERANCE(path)` hook in `oracle/py/series.py`)

| Leaves | Tolerance |
|---|---|
| elements of `lon`, `e`, `sun_lon`, `moon_lon`, `elong`, `yoga_sum` | 1e-6°, circular |
| elements of `speed`, `e_rate`, `sun_speed`, `moon_speed`, `elong_rate`, `yoga_rate` | 1e-6 °/d |
| elements of `phase_k`, `phase_k_rate` | 1e-9 |
| `start_jd`, `end_jd`, `t0_jd`, `step_days`, `max_error_deg`, `max_error_phase` | 1e-9 (the same float operations on both sides) |
| `t_jd` (a turn of `sense`) | 1e-5 d (both sides bisect the same brackets, IR-SU §8.4) |
| `n`, `body`, `ayanamsa`, `nodes`, `topocentric`, `calendar_ayanamsa`, `at_start`, a turn's `sense`, a `null` `sense`; list lengths (`turns` included) | exact |

---

## 9. Bench budget

### 9.1 Lines (IC §14, p95 of host latency, 100 rounds, bench natal chart, default settings)

| Line | Request | Budget | Expected work | Measured by the bench (the judged evidence) |
|---|---|---|---|---|
| 6 | `transitSeries`, all nine, `[t₀, t₀ + 1095.75 d)`, `elongation: true` | ≤ 150 ms, judged on landing | one grid of 1 097–1 098 instants; SE evaluations for the samples: Su, Mo, Ma, Me, Ju, Ve, Sa, Ra = 8 × 1 098 = 8 784 (Ketu's are Rāhu's, and the eight elongation series read the samples); `sense` (§3.5) reads r at the step-1 instants from the elongation samples, with no evaluation, and adds the bisections of Mercury's and Venus's turns, 27 halvings of 2 geocentric calls, 54 per turn (Mo, Ma, Ju and Sa, SCOPE C29, never turn and add none; both held by `test/engine/series-evals.test.ts`, §7.1 item 2): from the bench's t₀ (JD 2444313.5520887, 1980-03-15 01:15 UT; IC §14) the window holds 19 turns of Mercury and 4 of Venus, 1 242 calls, 10 026 in all (COMPUTED with the engine, §12 `benchcalls.probe.ts`; the same from 2026-01-01, `secalls.probe.ts`). The samples' SE time alone 31 ms (COMPUTED: 8 776 geocentric `calc_ut` in 31 ms, 3.5 µs each, `sweph` in Node, Apple Silicon at load 2.5); the bisections add about 14% to it | host p95 42.2 ms (p50 39.8 ms) = engine p50 38.7 ms (p95 41.1 ms) + overhead; reply 330 KB. Measured at landing, before `sense` existed: the lead re-measures line 6 with it on a quiet machine, and this cell cites that run |
| 7 | `sunMoonSeries`, natal place, `[t₀ − 45 d, t₀ + 45 d)` | ≤ 150 ms, judged on landing | 361–362 instants × 2 = 722–724 evaluations (362 and 724 at the bench's t₀, §12 `benchcalls.probe.ts`) | host p95 3.49 ms (p50 3.25 ms) = engine p50 2.89 ms (p95 2.99 ms) + overhead; reply 32 KB. The lead's quiet bench of 2026-12-14 (load 3.5): host p95 3.2 ms (SCOPE C88) |

The bench run (§12 `bench.sh`, `bench1.txt`): Electron 45.6.1, Swiss Ephemeris 2.10.04, Apple M3 Pro, 11 cores,
load average 47.7–48.6 (the machine shared with other runs). In-process vitest timings of the same requests are not
evidence for these lines: they vary with the load and with vitest's own overhead (line 6 measured 84.9, 147.0 and
142.4 ms in three runs, §12).

### 9.2 Recorded, not judged

| Request | Work | Expected |
|---|---|---|
| Line 6 with true nodes | Rāhu's 1 098 evaluations become 3 × 1 098 true-node evaluations (the sample and its central difference, §3.2): at the bench's t₀ 10 980 calls without elongation and 12 222 with it (§12 `benchcalls.probe.ts`); in the engine a true-node evaluation costs about twice a mean-node one (COMPUTED, vitest: 18–22 against 10 µs, the machine at load 33) | Not benched. In-process vitest timings, which vary with the load (§12): 123.5, 206.5 and 168.7 ms in three runs, against 84.9, 147.0 and 142.4 ms with mean nodes in the same runs (26–60 ms more) |
| Line 6 under topocentric positions | Mo 17 533–17 534 instants; the Sun at the same instants (§3.5) and at those of its own 4 384–4 385 that lie outside them (each grid reaches at most one of its own steps beyond each end of the window, §2.1: at the bench's t₀ one, from 2026-01-01 none); Ma, Me, Ju, Ve, Sa, Ra 4 384–4 385 each. At the bench's t₀ that is 17 534 + 17 535 + 6 × 4 385 = 61 379 topocentric evaluations at 15.8 µs (COMPUTED: topocentric `calc_ut` costs 4.5× geocentric), and `sense` (§3.5; SCOPE C3, C29) adds 8 928 geocentric ones: at each of the 1 098 step-1 instants one for each of the six bodies (6 588) and one for the Sun, which the six share (1 098), and 54 per turn for Mercury's 19 and Venus's 4 turns (1 242); 70 307 calls in all at the bench's t₀ (61 379 topocentric and 8 928 geocentric) and 70 298 from 2026-01-01 (COMPUTED with the engine, §12 `irsky-r1fix-green/probe/benchcalls.probe.ts`). Before the Sun was shared (Port-C green-up review 1) each body evaluated it at each instant again: 14 418 geocentric calls and 75 797 in all, with the same values | About 1 s: over the 150 ms budget (the `sense` calls, at 3.5 µs each, add about 31 ms, 3%). Not benched. In-process vitest timing (one run under load at landing, before `sense` existed; §12): 2.65 s, the engine's topocentric `siderealPosition` costing 42–44 µs against 5–7 µs geocentric (SE's own topocentric `calc_ut` is 5.4× its geocentric one, and setting the observer once instead of per call changes nothing measurable). With true nodes Rāhu adds its central differences (§3.2): on the 1/4-d grid one sample's `hi` is the next one's `lo` and is evaluated once, so Rāhu takes 2n + 1 evaluations for n samples, 8 771 against the mean node's 4 385, and the request 65 765 topocentric evaluations at the bench's t₀ (about 65 800) and 74 693 calls with `sense`'s 8 928 (from 2026-01-01: 65 755 and 74 683; COMPUTED, §12 `irsky-r1fix-green/probe/benchcalls.probe.ts`); the three evaluations per sample of the first landing would have made it about 70 100. T1-03 never asks for the Moon over more than 3 months; its default strands (Sa, Ju, Ra, Ke) over a 108-month fetch take about 39 400 evaluations with mean nodes (Sa, Ju, Ra, 13 150 each), about 1.6 s at that cost, and about 52 600 with true nodes (Rāhu 2 × 13 150 + 1), about 2.2 s at the same cost per evaluation (not timed: the machine's load average was 28–34). Ruling C126 (§10 R15) names it a slow series under R-R: the figure is recorded here, S14 and S16 hold R-R's pending state for a GO4 series under topocentric positions, and the final gate's bench records it |
| Line 6 under a star-anchored ayanāṃśa (`TRUE_CITRA`, `TRUE_REVATI`, `TRUE_PUSHYA`; ruling C1, §1) | The same 10 026 position calls, each one `calc_ut` (`SEFLG_NONUT`), and three `get_ayanamsa_ex_ut` (M(t) and M(t ± 2⁻¹⁰ d), AC §2.2.1 (2)–(3)) at each instant that AC's memo by instant does not yet hold (AC §2.2.1 "Cost"; IR-PA3 R15, IR-GO R21: two tables of up to 2^16 instants each, ruling C55, kept while the sidereal mode, the ΔT model and the ephemeris path stay the same). Line 6 holds 1 719 distinct instants (§12 `benchcalls.probe.ts`), so a first request makes 5 157 ayanāṃśa calls, about 15 200 SE calls against 10 026 under the other modes, and the same request sent again while the memo holds makes none; without `elongation` 3 294 (1 098 instants) and none (COMPUTED with the engine, the native binding wrapped, the same under each of the three modes at the bench's t₀; §12 `irsky-r2fix-green/probe/ayan.probe.ts`). One such `get_ayanamsa_ex_ut` costs about as much as one `calc_ut` (two runs at load 6.5–8.9: 3.09–6.28 µs against 3.35–5.94 µs for `calc_ut` with `SEFLG_NONUT`; §12 `secost.cjs`). Line 7 under these modes: 724 `calc_ut` and, on a first request, 1 086 ayanāṃśa calls at the bench's t₀ (362 instants; 722 and 1 083 from 2026-01-01), the Sun and the Moon of one instant sharing M | Not benched: the budget line is judged under the default settings. In-process vitest timings vary with the load. Before R21, when `ephemeris.ts` kept M and Ṁ for the last instant only and line 6 made 28 215 ayanāṃśa calls, medians of 7 runs (load 14–15; §12 `cost.probe.ts`): line 6 174.7 and 208.5 ms under `TRUE_CITRA` and 201.4 ms under `TRUE_PUSHYA`, against 72.0 and 80.2 ms under `LAHIRI` in the same runs (about 2.5×); line 7 10.0–12.3 ms against 4.5–5.5 ms. After R21, medians of 7 first requests in one run (load 15.6; §12 `ayan.probe.ts`): line 6 117.8 ms under `TRUE_CITRA` and 133.4 ms under `TRUE_PUSHYA`, against 118.5 ms under `LAHIRI`. The lead measures line 6 under a star-anchored mode on a quiet machine, and this cell cites that run |
| 120-year window, all nine, geocentric | 43 831–43 832 instants × 8 (§2.1: 43 832 from 1950-01-01 0h UT, 350 656 calls). With `elongation`, `sense` adds Mercury's 757 turns and Venus's 150, 54 calls each less the Sun's at the 10 instants two turns share: 399 624 calls at 68 311 instants. Under a star-anchored ayanāṃśa, from an empty memo, 204 933 ayanāṃśa calls, 3 per instant: AC's memo by instant keeps two tables of up to 2^16 instants each (AC §2.2.1 "Cost", ruling C55), which hold all 68 311, and the same request sent again while the memo holds makes none (`TRUE_CITRA`; COMPUTED with the engine, §12 `irsky-w3r1fix/probe/memo120.probe.ts`). The request has more than 2^16 distinct instants, so when the memo already holds instants of earlier requests at its start it can drop some of its own on the way and compute them again, which costs calls and changes no value. Before C55 one table emptied when full: 204 963 calls on a first request and 204 933 on a repeat | about 1.3–2 s, cancellable |

**The close-out's quiet run (2026-12-19; SCOPE C182, C126).** Line 6 (the nine over 36 months with elongation), timed in
process on the bench chart at load 1.2 to 1.9 on 11 cores (`$SCRATCH/gate-go5/gate-rows.mjs`, 7 runs, p95): 43.3 to 43.7
ms under the defaults and 963.8 ms under topocentric positions, against 150 ms. The topocentric series is the slow
series under R-R that C126 names; its budget does not change.

### 9.3 Memory

A geocentric 36-month reply carries 34 lists (a value and a rate for each of the 9 series and the 8 elongations) of
1 097–1 098 doubles: 37 332 doubles, 299 KB as doubles and 338 KB as the engine host's `v8.serialize` payload
(`engineThread.ts`; COMPUTED, §12). The largest possible reply (120 years, topocentric, all nine, elongation) holds 4.03 M samples (the
Moon's series and its elongation 701 281 each at 1/16 d, the other fifteen series and elongations 175 321 each at
1/4 d), 8.06 M doubles, 64.5 MB; the consumers never ask for it (T1-03 limits the Moon to 3-month windows), and the
request is cancellable. No refusal is added (§11 D6).

Besides the reply, a request holds the Sun's samples on each step's grid that its series and elongations read (§3.5),
as two arrays of doubles per patch, until it returns: in the largest request the Sun at 1/16 d for the Moon's
elongation, 2 × 701 281 doubles (11.2 MB), and at 1/4 d, the Sun's own series, which is part of the reply. An instant
that both grids hold is evaluated for the first and read from it for the second. (A map from instant to sample, the form of
the first landing, held about 90 MB for the 701 281 instants: 129 bytes per entry, COMPUTED, §12 `mapmem.mjs`.) With
`elongation`, `sense` (§3.5) holds a map from instant to the geocentric Sun's speed that it has evaluated: one entry per
step-1 instant under topocentric positions, and one per bisection instant (27 per turn of Mercury or Venus) under
either. On line 6's window that is 1 719 entries under topocentric positions (1 098 + 27 × 23) and 621 under geocentric
ones; in a 120-year request from 1950-01-01, 43 832 step-1 instants and 24 479 bisection instants (757 turns of Mercury
and 150 of Venus, 10 instants shared by the two), so 68 311 entries under topocentric positions, about 5.2 MB at 76 bytes
per entry (COMPUTED, §12 `irsky-r2fix-green/probe/split.probe.ts`, `irsky-r2fix-green/mapmem3.mjs`). Under
geocentric positions each body's `sense` also holds, while it runs, a map from each step-1 instant to its r read from
the samples.

---

## 10. Requests and findings

| # | To | Request or finding |
|---|---|---|
| R1 | INT (owner of `src/engine/ephemeris.ts`) | Add `speedDistAu: number` to `RawEcliptic`, set to `at(data, 5)` (AU/day) in `siderealPositionNoSetup`; Ketu copies Rāhu's. Additive and behaviour-neutral. Needed by PA1 `phaseKRate` (§4.4) before IR-SKY's code lands. Applied. |
| F1 | INT, astro-core owner (finding; IR-SKY changes nothing) | SE's `SE_TRUE_NODE` `speedLon` is not the derivative of its longitude at isolated instants: COMPUTED 31 such instants on a 1/16-d grid 1800–2400, the largest deviation 0.334 °/d; at 2029-06-21 00:00 UT (JD 2462308.4999376 … 2462308.5001375, 17.3 s) it reads +0.128 °/d while the longitude falls at −0.0056 °/d, and the speed steps by 2.9e-4 °/d across that instant (the longitude by about 0.1″). The chart's `bodies.Ra.speedLon` and `bodies.Ke.speedLon` show it, and with `core.nodes.alwaysRetrograde = false` its R flag reads direct for those seconds. T §11 item 8 lists "the shortest 17 s at 2029-06-20/21 across the 00:00 sample, a tangency of the speed to zero": it is this outlier, not a tangency. |
| R2 | IK; the plan owner (`docs/plan/INSTRUMENTS-PORT.md`) | None to the kit. Consumer note for S10, S14 and S15: clamp `fetchWindow` to `ephemerisRange()` before asking. A window past the range that is not clamped is refused by the IC validator with `INVALID_INPUT` at `request.startJdUt` or `request.endJdUt`; `DATE_OUT_OF_RANGE` is the engine's code for direct callers only and never reaches the renderer (§3.1), so a consumer never branches on it; motion and boundaries come from the ledger and GO1, not the series (§3.7). S10's loupe takes its default sign, and with it the kakṣyā slot, at the view instant from the ledger / GO1 sign spans or the chart's position function, never from GO4: near a sign boundary the interpolant may fall in the other sign (Sa within `M_Sa` = 0.006° of a boundary at 0.13 °/d is up to about 66 min; measured 2.49e-3° near a conjunction, about 28 min). GO4 draws the triangles only. `INSTRUMENTS-PORT.md:1030–1032` (S10 Performance, "the loupe's default sign (the transiting graha's sign …) ← GO4 at the view instant") becomes "the transit triangles ← GO4 at the view instant; the loupe's default sign (the transiting graha's sign, INSTRUMENTS T1-05 Loupe) ← the ledger's sign span at the view instant (GO1)". Applied: `INSTRUMENTS-PORT.md` S10 reads "Requests GO1 (the loupe's default sign), GO4 (the transit triangles)" and "The loupe's default sign, and with it the kakṣyā slot, never comes from GO4" (§6.2, S10 **Data**), and its named exceptions "the transit triangles ← GO4 at the view instant, and the loupe's default sign … ← the ledger's sign span at the view instant (GO1)" (S10 **Performance**). Cited by section since the Port-C close-out, because the plan's line numbers move with each wave. |
| R3 | IR-OV | `src/engine/bhavesha.ts:18`: import `houseFrom` from `@shared/astro/houseFrom` instead of `houseOfSign` from `./functional`, and call `houseFrom(s, L)` (same argument order). Then IR-SKY deletes `functional.ts` `houseOfSign`. Applied by IR-OV; `houseOfSign` deleted at IR-SKY's landing. |
| R4 | IR-YO | `src/engine/yogas/catalog.ts:511`: `parivartanaClass(houseFrom(facts.sign[a], facts.lagnaSign), houseFrom(facts.sign[b], facts.lagnaSign))` (same argument order as `countFrom`), and drop `countFrom` from the import at `:41`. Then `facts.ts` `countFrom` is deleted (it has no other caller). Merge condition: the deletion lands in the same merge as R4; the guard in `test/shared/houseFrom.test.ts` fails while `countFrom` is exported without an importer, and while it is deleted with one. Applied; `countFrom` deleted, and the guard now holds that it stays deleted (§7.3). |
| R5 | S13 (and the owner of `components/planetFacts.ts`) | Renderer copies: `model/geometry.ts` `houseOfSign` (1-based; applied: it now wraps GO6's `houseFrom`, `:30–31`) and **`components/planetFacts.ts:51` `houseFrom(from, to)`**, a fifth copy that INSTRUMENTS-PORT §1.3 does not list, with the **reference first**: migrating it to GO6 (`houseFrom` from `@shared/astro/houseFrom`; every argument there is a sign 0 … 11) deletes it and swaps the arguments at each call. In `components/Inspector.tsx` (which imports it from `./planetFacts`): `houseFrom(chart.lagna.sign, sg)` becomes `houseFrom(sg, chart.lagna.sign)` (`:1224` at this revision), `houseFrom(lag, sign)` becomes `houseFrom(sign, lag)` (`:2156`), `houseFrom(lag, lordSign)` becomes `houseFrom(lordSign, lag)` (`:2160`), `houseFrom(chart.lagna.sign, sign)` becomes `houseFrom(sign, chart.lagna.sign)` (`:2161`); in `components/planetFacts.ts`: `houseFrom(f, t)` becomes `houseFrom(t, f)` (`:537`) and `houseFrom(lagnaSign, s)` becomes `houseFrom(s, lagnaSign)` (`:663`). **Applied** in the Port-C close-out: `planetFacts.ts` imports GO6's `houseFrom` from `@shared/astro/houseFrom` and its own copy is gone; it calls `houseFrom(t, f)` and `houseFrom(s, lagnaSign)`, and `Inspector.tsx` imports GO6's `houseFrom` too and calls `houseFrom(sg, chart.lagna.sign)`, `houseFrom(sign, lag)`, `houseFrom(lordSign, lag)` and `houseFrom(sign, chart.lagna.sign)`, the sign first. Cited by name since then, because the renderer's line numbers move with each wave. |
| R6 | S18 | `model/dasha.ts:521` `signCount(a, b)` is `houseFrom(b, a)`; `DashaInspector.tsx:500–501` `n = signCount(sa, sb)`, `m = signCount(sb, sa)` become `const { bFromA: n, aFromB: m } = lordRelation(sa, sb)`. Then delete `signCount` from `src/renderer/src/model/dasha.ts` (the doc comment and the function), drop it from the import of `test/ui/dasha.test.ts` and delete that file's case "n/m sign count: same sign 1, the next 2 … the one before 12": it has no other caller, and its six vectors are inclusive counts that `test/shared/houseFrom.test.ts` covers with all 144 pairs (D24: one implementation). **Applied** in full: `DashaInspector.tsx` imports `lordRelation` from `@shared/astro/houseFrom` and reads `const { bFromA: n, aFromB: m } = lordRelation(sa, sb)`, and `grep -rn signCount src test` finds nothing. The stale phrase in the header comment of `test/ui/dasha.test.ts` went with R33. Cited by name since the Port-C close-out, because S18's line numbers move with its waves. |
| R7 | INT | `series-ext` declares `core.ayanamsa.mode` in `VARIANTS`, which the frozen `oracle/tests/test_dump_registry.py` uses as its example of an unimplemented leaf; the same request is open for `sensitivity-ext` (`astro.PENDING_LEAVES`). |
| R8 | INT | Fold §8 into `docs/ARCHITECTURE.md` "Extension: series-ext" and the rest of this file into the unit specs in 2B. |
| R9 | INT (owner of `test/core/math.test.ts`) | Drop `houseOfSign` from the import at `test/core/math.test.ts:9` and the case "houseOfSign vectors" at `:174–180`; the same six vectors are V-GO6-05 in `test/shared/houseFrom.test.ts`. Then `math.ts` `houseOfSign` is deleted (no engine caller). Merge condition: the deletion lands in the same merge as R9, guarded as R4. Applied; `houseOfSign` deleted, and the guard now holds that it stays deleted (§7.3). |
| R10 | owner of `test/transits/gochara.test.ts` (E13a; INT) | The case "the shared module is DOM-safe: it imports only the shared types" (`:293–300`) allows only `'../types'`; after §5.4 `gochara.ts` also imports `'./houseFrom'`, itself pure and import-free (asserted in `test/shared/houseFrom.test.ts`). Line `:298` becomes `for (const f of from) expect(['../types', './houseFrom'], f).toContain(f)`. Merge condition: applied in the same merge as IR-SKY or before it; until then that case fails ("./houseFrom: expected './houseFrom' to be '../types'") and the vitest lane is red. Applied. |
| R11 | IC (owner of `test/integration/instrument-contracts.test.ts`) | `transitSeries` and `sunMoonSeries` answer from the engine once IR-SKY lands: the NOT_IMPLEMENTED cases at `:127` (in-process host), `:146` (`CHANNEL_HANDLERS` throws `NotImplementedError`) and `:393` (host A) iterate the channels not yet landed only; for these two, assert `ok: true` with the value `transitSeries(REQUESTS[n])` and `sunMoonSeries(REQUESTS[n])`. The browser-preview case (`:134`) is unchanged. Merge condition: applied in the same merge as IR-SKY or before it; until then the four cases for these two channels and the case "ENGINE_CHANNELS, CHANNEL_ROLE (interactive), CHANNEL_HANDLERS and EngineHost cover each name" fail. `test/engine/series.test.ts` asserts the landed behaviour through main's handler. Applied: every instrument channel now answers from the engine there. |
| R12 | IK (owner of `src/renderer/src/instruments/kit/series.ts`) | A kit helper for the range of an angle channel over `[S, E]`, by §3.9 (candidates at S, E, the samples strictly inside and the interior extrema of each cubic piece; unwrapped from the value at S; widened by the series' declared error), returning `{ lo, hi }` in unwrapped degrees, null when `[S, E]` is not inside the series; and the \|e\| range of §3.9 from it. T1-10 (S16) reads the capsule ends from it. The motion table's From Sun, its spoken and copied words, the hub's readout and the inspector's distance range print values e takes, never the widened ends: e at the window's ends from the engine's positions there, and a turn inside the day unwidened (SCOPE C162, IN-suryantara §9 delta 106). Test vectors: V-GO4-21a, b. Needed before S16 starts, so that T1-10 never computes the range from the samples. Applied: `kit/series.ts` `angleRange` and `absRange` (`:169`, `:214` at this revision). |
| R13 | IC (owner of `docs/spec/redesign/IC.md` and `src/shared/types/instruments.ts`) | `IC.md:153–154` and the same comment in `types/instruments.ts:45–46`: "its capsule spans the least to the greatest e (R-U)" becomes "its capsule spans the day range of e, IR-SKY §3.9: the range of the interpolant over the window, widened by `maxErrorDeg` (R-U)". Needed before S16 starts: until then the contract comment T1-10 builds from contradicts §3.9 (V-GO4-21a: Mercury's one sample inside the day misses its least e by 0.34°). Applied: `IC.md:170` and `types/instruments.ts:51` (at this revision) read "its capsule spans the day range of e, IR-SKY §3.9". |
| R14 | the plan owner (`docs/plan/INSTRUMENTS.md`, `docs/plan/INSTRUMENTS-PORT.md`) | Read "of the SU2 interpolant over" (IR-SKY §3.9) instead of "of the SU2 samples over" / "of the SU2 elongation samples over" / "over the SU2 samples in": `INSTRUMENTS.md:1638–1645` (T1-10 States: the capsule's ends, the motion table's From Sun, the inspector's \|e\| range), `INSTRUMENTS-PORT.md:1404` (S16 T-STATE: "each capsule spans the day range of e of IR-SKY §3.9 over `unknownTime.window` within 0.01°"), `:1439–1446` (S16 States), `:1471` (S16-A6: "the range [min, max] of \|e\| over the day by IR-SKY §3.9") and `:1937` (the same distance range). `IR-SU.md` §4 item 3 ("The capsule's e range is SU2's (IR-SKY), not SU1's") is unchanged: §3.9 is that range. Needed before S16 starts, as R13. Applied: "of the SU2 interpolant" or "the day range of e of IR-SKY §3.9" in T1-10 States and Tests (`INSTRUMENTS.md`) and in S16's unit tests (T-STATE), States and acceptance S16-A6, and in §9.2's entries for T1-10 under an unknown time (`INSTRUMENTS-PORT.md`); neither file says "SU2 samples" or "SU2 elongation samples" any more (`grep -c` gives 0 for each at the Port-C close-out). Cited by section since then, because the plan's line numbers move with each wave. |
| F2 | (observation) | `src/engine/math.ts` `signOfHouse` (1-based) has no caller either; it is not a count copy, so IR-SKY leaves it. |
| R15 | the orchestrator (owner of `docs/plan/SCOPE.md` rulings) | A ruling that names the topocentric series exception with its figures, as ruling 7 does for the ledger: GO4 under `core.positions.topocentric` exceeds the ≤ 150 ms of INSTRUMENTS-PORT §5.4 (line 6: 2.65 s in-process under vitest, about 61 400 topocentric evaluations; T1-03's default strands over its 108-month fetch: about 39 400 evaluations with mean nodes, about 1.6 s, and about 52 600 with true nodes, about 2.2 s; §9.2). Proposed text: "GO4 `transitSeries` under topocentric positions is a slow request in R-R's sense (about 42 µs per topocentric evaluation: 2.65 s in-process for line 6's request, about 1.6 s for T1-03's default strands with mean nodes and about 2.2 s with true nodes): prefetched on host B when a chart opens, cancellable; each GO4 series that waits on it holds R-R's fixed-size pending state, a named exception with this figure; the bench records it, not judged." Until the ruling, S14 (T1-03 strands) and S16 (T1-10 dots and capsules) treat a topocentric GO4 reply as such a pending series. No per-body grid brings the strands within 150 ms (§11 Open). **Ruled by Port-C ruling C126 (2026-12-16):** C55 extends to GO4 `transitSeries` under topocentric positions by name. It is a slow series under R-R: prefetched on host B, cancellable, each series that waits on it held in R-R's fixed-size pending state. S14 and S16 keep the pending state as built, and the final gate's bench records the figure. |
| R16 | the oracle twin (owner of `oracle/tests/test_series.py`) | Follow the round-2 labels and probe: the docstring of `test_go4_de440` (`:498`) reads "independent ephemeris" for "published", and says its 0.266″ is over the three named cases and four bodies; the docstring at `:835` reads "V-DA4-05 derived from published (MC 6.31 pairs)"; and the probes of §7.2 gain the topocentric Moon at the close perigee of §3.4 (JD 2451919.844, observer 180° E on the equator, every 1/1024 d over ±0.5 d: at least 95% of 1.186e-4, at most `M_Mo`). No value changes. **Applied** by the oracle twin (checked against the files at Port-C wave 4; line numbers at this revision): the docstring of `test_go4_de440` (`:560–562`) reads "independent ephemeris" and gives the 0.266″ over the three cases and four bodies; the docstring of `test_house_from_vectors` (`:1186`) reads "V-DA4-05 (derived from published: the MC 6.31 pairs)"; `test_go4_deflection_and_outlier_probes` (`:843–875`) probes the topocentric Moon at `MOON_PERIGEE` (`:824`, JD 2451919 + 864/1024) for 0° N 180° E every 1/1024 d over ±0.5 d, at least 95% of 1.186e-4 and at most `M_Mo`. |
| F3 | INT, astro-core owner (finding; IR-SKY changes nothing) | SE's topocentric `speedLon` of the Moon is not the derivative of its topocentric longitude: COMPUTED, it differs by up to 7.0e-3 °/d on the equator and 5.3e-3 °/d at the poles (2 000 random instants 1800–2400 each, §12 `polespeed.py`), and by 4.8e-3 °/d within ±0.5 d of the §3.4 perigee (`moontopo_speed.py`). It is the same kind of defect as F1 for the true node. The chart's `bodies.Mo.speedLon` under `core.positions.topocentric` carries it. The series takes SE's speeds as the chart does (§3.2); the error is inside `M_Mo` (§3.4). |
| R17 | the orchestrator, with the owner of AC §2.2 (`docs/spec/astro-core.md`, `src/engine/ephemeris.ts`, `oracle/py/astro.py`) and INT | Does a star-anchored ayanāṃśa include the Sun's light deflection of its reference star (§3.10; the same question as IR-GO R8, from the same cause)? (a) No (`SEFLG_NOGDEFL` in the ayanāṃśa only): this spec's rule is unchanged, and the cases §7.1 item 3 pinned at the passages become bounds. (b) Yes: `M_B` and PA1's `maxErrorDeg` become constants per ayanāṃśa class, and T1-01's 1 s needs an exception for these modes. **Ruled (a)** by Port-C ruling C1 (`docs/plan/SCOPE.md`), which covers `TRUE_CITRA` too, and **applied**: AC §2.2.1 in the engine (`src/engine/ephemeris.ts`) and the oracle (`oracle/py/astro.py`). Re-measured under it (§3.10): every figure of the three passages within its bound, every passage 1800–2399 within 0.34 of the bound, every T1-01 element boundary near them within 0.014 s. The cases of §7.1 item 3 are bounds (`test/engine/series.test.ts`), and the oracle's by R26. GO4 and PA1 are accepted under every ayanāṃśa. |
| F4 | (finding) | Copies of the inclusive count beyond §5.4's table, in files other packages own, found with `grep -rnE "mod\([^)]*, 12\) \+ 1\|\+ 12\) % 12\) \+ 1"` over `src` (line numbers at the Port-C close-out). **Migrated**, so the grep no longer lists them: `engine/transits.ts` (a private `houseFrom(ref, sign)` with the **reference first**, the hazard §5.1 removed from `gochara.ts`; R18), `engine/ephemeris.ts` `wholeSignHouse` (R22), `renderer/src/views/Vargas.tsx` (the `houseOf` arrow, a renderer copy beside R5 and R6, D24; R23), `renderer/src/instruments/bhavesha/model.ts` (`threadsCheck`'s count and `focusNode`, two renderer copies found in Port-C green-up review 1; R31) and `engine/ashtakavarga.ts` (`bavOffsetsHoldOf`, IR-AV, ruling C92: "the house over sign s, counted from C's sign", written in Port-C wave 4 and found in its review 1; R34), `engine/matching.ts` (`bhakootCounts`: exactly `lordRelation(b.sign, g.sign)`, the MC 6.31 pair DA4's vectors come from; R19), `engine/kuja.ts` (`kujaHouse`, both counts; R20) and `engine/panchangaPeriods.ts` (the Candra span's house; R21), the last three in the Port-C close-out wave, and `renderer/src/components/planetFacts.ts` (a private `houseFrom(from, to)` with the **reference first**; R5), also in the close-out. No copy is open outside the mock below. The same grep also lists GO6's own body (`shared/astro/houseFrom.ts:21`) and three lines that are not counts: `model/geometry.ts:22` (`signOfHouse`, the sign of a house: the inverse of the count) and `:36` (`wrap12`), and `engine/shadbala.ts:239` (a house number wrapped onto 1 … 12). The grep does not match `mod12(…) + 1`; `grep -rnE "mod12\(.*\) \+ 1" src` lists seven more copies, all in INT's browser-preview mock `renderer/src/mock/engineLite.ts` ("MOCK ONLY", an approximate stand-in for the engine): `saturnZone` (`:1176`), `buildMockChart`'s houses (`:1369`) and temporal relations (`:1385`), `mockAshtakoota`'s bhakūṭa counts (`:1774–1775`), `mockKuja`'s private arrow `houseFrom(r, x)` (`:1851–1852`: the **reference first**, both counts, by sign and by bhāva, on one line; it shadows GO6's `houseFrom`, which the file imports at `:17`) and `mockBhakootDosha`'s (`:2045`). The narrower `mod12\([^)]*\) \+ 1` misses `mockKuja`'s, whose count nests parentheses. One more, in `mockBavOffsetsHold`, now calls GO6's `houseFrom`, as IR-AV asked of INT (IR-AV §14 item 19). The seven are behaviour-neutral to migrate as well (the mock's signs are 0 … 11 and its bhāvas 1 … 12) and are left to 2B with the mock; IR-SKY files no request for them in Port-C. |
| R18 | owner of `src/engine/transits.ts` (INT) | Delete the private `const houseFrom = (ref: SignIndex, sign: SignIndex): number => mod(sign - ref, 12) + 1` (`:785`), import `houseFrom` from `@shared/astro/houseFrom`, and **swap the arguments** at its two calls: `house: (c) => houseFrom(c, ref)` (`:789`) and `house: (c) => houseFrom(c, R)` (`:835`). **Applied** by INT (found in Port-C wave 4 review 1): `transits.ts` imports GO6's `houseFrom` (`:38` at that revision), the private copy is gone, and `oneSign` and the sign-basis Sāṛhe Sātī zone call `houseFrom(c, ref)` (`:788`) and `houseFrom(c, R)` (`:834`). |
| R19 | owner of `src/engine/matching.ts` (INT) | `bhakootCounts` (`:257–259`): `const { bFromA: cBg, aFromB: cGb } = lordRelation(b.sign, g.sign)` then `return { cBg, cGb }`, with `lordRelation` from `@shared/astro/houseFrom`. **Applied** by INT in the Port-C close-out wave. |
| R20 | owner of `src/engine/kuja.ts` (INT) | `kujaHouse`: `:180` `return houseFrom(input.signs.Ma, input.signs[r])`; `:183` `return houseFrom(input.chalit.Ma - 1, from - 1)` (the chalit values are bhāva numbers 1 … 12, so both arguments are 0 … 11). **Applied** by INT in the Port-C close-out wave. |
| R21 | owner of `src/engine/panchangaPeriods.ts` (IR-PA; INT) | `:654` `const h = houseFrom(m.index, natal.sign)`. **Applied** by INT in the Port-C close-out wave. |
| R22 | owner of `src/engine/ephemeris.ts` (INT, astro-core) | `wholeSignHouse` (`:953–955` at this revision, the count at `:954`): `return houseFrom(splitLongitude(lon).sign, splitLongitude(lagna).sign)`. **Applied** by INT (found in Port-C wave 4 review 1): `ephemeris.ts` imports `houseFrom` (`:71` at that revision), and `wholeSignHouse` returns exactly that, its comment naming this request. |
| R23 | owner of `src/renderer/src/views/Vargas.tsx` (S9) | The `houseOf` arrow, `const houseOf = (sign: number): number => ((sign - set.lagnaSign + 12) % 12) + 1` (`:1275` when filed), becomes `const houseOf = (sign: number): number => houseOfSign(sign, set.lagnaSign)`, with `houseOfSign` from `model/geometry` (the 1-based wrapper on GO6: both signs are 1-based here, as `signEnglish(set.lagnaSign - 1)` in the horā label shows). **Applied** by S9: `Vargas.tsx` reads `const houseOf = (sign: number): number => houseOfSign(sign, set.lagnaSign)`, with `houseOfSign` imported from `../model/geometry`. Cited by name since the Port-C close-out, because S9's line numbers move with its waves. |
| R24 | the oracle twin (owner of `oracle/py/series.py`, `oracle/tests/test_series.py`, `oracle/variants/series.json`) | Round 3 of this spec: (1) §1, §3.1: a result without `SEFLG_SWIEPH` is `EPHEMERIS_FILE`, an SE error `EPHEMERIS_ERROR` (`series.py` raises `EPHEMERIS_ERROR` for both today; `test_series.py` expects it for the Moshier case); (2) §3.10, §7.2: the true-star passage probes, pinned as §7.1 item 3 states; (3) §8.2: the `TRUE_PUSHYA` variant with `calendarAyanamsa: 'chart'`; (4) §6.2: V-PA1-10's instant is 2025-01-06 23:56:00 UT, JD 2460682.49722222 (the 7-decimal print is 1.9 ms off); (5) §6.1: the mean node's 330° crossing is 14:04:33 UT. No value of the dump changes. Applied (item 2 short of seven figures: R25). |
| R25 | the oracle twin (owner of `oracle/tests/test_series.py`) | Port-C round 2 of this spec, §3.10 and §7.1 item 3: (1) `TRUE_STAR_PASSAGES` (`:882–891` at this revision) holds `None` for seven figures §3.10's table now gives; put them in, so that the 95% rule checks every figure of the table as the docstring of `test_true_star_passages` says: `TRUE_PUSHYA` topocentric Mo 7.814e-5 and Ju 5.190e-4; `TRUE_REVATI` geocentric Ju 3.483e-4; `TRUE_REVATI` topocentric Su 3.194e-5, Mo 7.120e-5 and Ju 1.530e-5; `TRUE_REVATI` PA1 `elong` 9.287e-7; and print the others at the table's precision (`TRUE_PUSHYA` topocentric Su 5.048e-4, Ra 5.211e-4, PA1 `sunLon` 5.239e-4, `moonLon` 5.242e-4, `elong` 1.193e-6; `TRUE_REVATI` geocentric Mo 3.305e-4, topocentric Ra 1.877e-5, PA1 `sunLon` 1.933e-5, `moonLon` 1.963e-5, `yogaSum` 3.894e-5). Correct the comment above it ("None where the table says within without a figure"): every cell now has a figure. (2) The observer of the topocentric probes is §7.1 item 3's New Delhi, latitude 28.6139° N, longitude 77.209° E, elevation 216 m: `DELHI` (`:67`, today GeoNames 1261481 at 28.63576, 77.22445) moves 2.9 km, where the topocentric Moon's figure is 7.6546e-5 against the table's 7.814e-5 (§12 `topo_obs.py`); the other topocentric figures agree to four digits at both points. No value of the dump changes. |
| R26 | the oracle twin (owner of `oracle/tests/test_series.py`) | Port-C round 3 of this spec, §3.10 ("What the tests hold") and §7.1 item 3, under ruling C1 (R17 option (a)). `test_true_star_passages` checks the bounds and the swing of `TRUE_PUSHYA` and `TRUE_REVATI` today; it also needs the 95% rule on §3.10's new table, from 1e-7 up, so that the probe is shown to measure: for each of the three passages, each figure of the table at or above 1e-7 (GO4 geocentric Mo, and Ju under `TRUE_PUSHYA`; topocentric Su, Mo and Ju; PA1 `moonLon`, `yogaSum` and `elong`) is found to at least 95%. The figures below 1e-7 are not checked against the table: the twins' SE builds part there (§3.10). The oracle's own implementation gives each figure from 1e-7 up within 0.7% of the table (§12 `irsky-c3/oracle_figs.py`: ratios 0.9933 to 1.0015). The R25 figures are void: they were measured before C1. Applied by the twin (`TRUE_STAR_FIGURES`, `TRUE_STAR_FIGURE_FLOOR = 1e-7`: 81 vectors, 0 failed). |
| SU-15 | IR-SKY, from IR-SU (IR-SU §10 Request 15; the oracle side IR-SU-oracle's) | The `series-ext` leaf `sense` of IR-SU §8.4: §8.1 gains it after `patches` in each `transit.elongation` entry, §8.3 its tolerances (`t_jd` 1e-5 d; `at_start`, `sense` and the list length exact), and §9.1 line 6 the cost of the bisections. The two sides land together, since the leaf on one side alone is a mismatch on every case. The oracle side (`series.py` `_transit_json`, `_sense_json`, `TOLERANCE`) landed first, so IR3 review 1 found the 100-case cross-check and the series variant sweep red on this key alone (800 leaves `series-ext.transit.elongation[*].sense` missing on the TypeScript side; 9 patches × 96 or 120). **Applied** in IR3 fix 1 as the request writes it out: `DumpSeriesExt`'s elongation entry gains `sense: { at_start: 'east' \| 'west'; turns: { t_jd: number; sense: 'east' \| 'west' }[] } \| null`, `seriesExtDump` maps `ElongationSeries.sense` to it, and `test/engine/series-dump.test.ts` asserts the key order and the values (a Mercury and a Venus window holding IR-SU's SU1-GE-01 and SU1-GE-07). The other remedy (IR-SU-oracle holding the key back) is therefore not taken. With both sides: the 100-case cross-check (seed 4242) has no mismatch on `series-ext`, its 800 `sense` leaves equal and 16 turns (Me 13, Ve 3) at a `t_jd` difference of 0, and the series variant sweep (15 cases × 9 patches) passes. IR3 review 2's own run of the 100-case cross-check (seed 4242; `oracle/dump.py` unsharded, §12) found no mismatch, its 16 `t_jd` leaves at a difference of 0. |
| SU-18 | IR-SKY, from IR-SU (IR-SU §10 Request 18) | Text only: since SCOPE C3 the series carries one rule result, `ElongationSeries.sense`, so §3.7's "no motion state" and "nothing in it is a rule result" and the module comment of `src/engine/series.ts` contradicted §3.5. **Applied** as proposed: §3.7's first bullet names `sense` as the one exception, its last bullet reads "apart from `sense`, … nothing in it is a rule result", and the header reads "Apart from `ElongationSeries.sense` (§3.5), a series is not a motion state and not a boundary source". |
| SU-C29 | IR-SKY, from SCOPE C29 (IR-SU Request 14, ruling 3) | `sense` covers the Moon, Mars, Jupiter and Saturn by IR-SU §4.1's rule; Rāhu and Ketu keep `null`. Their r keeps one sign (IR-SU §2.6, §2.11), so their `turns` is always empty, and under geocentric positions they cost no evaluation. **The text is applied here**: §3.5, §3.7, §8.1, §9.1 line 6 and §9.2's topocentric row. The field and its leaf are IR-SU's end to end (SCOPE C30), so IR-SU lands the code with targeted edits in this spec's files, as it did for C3. **The TypeScript side has landed** (Port-C green-up): the SU2 block of `src/engine/series.ts` gives `sense` to each body of `SYNODIC_BODIES` (`src/engine/synodic.ts`: Mo, Ma, Me, Ju, Ve, Sa), `test/engine/series-dump.test.ts` checks the six (`SENSE_BODIES`) and `null` for Ra and Ke, and the comments of `src/engine/dumpExt/series.ts` name the six. Under C29 line 6 keeps its 10 026 geocentric calls (Mo, Ma, Ju and Sa: 0 turns each, no evaluation). Under topocentric positions it took 75 797 calls (§12 `irsky-green/probe/benchcalls.probe.ts`), each body evaluating the geocentric Sun again at each step-1 instant; since Port-C green-up review 1 the six share it (§3.5) and the request takes 70 307 with the same values (§9.2; §12 `irsky-r1fix-green/probe/benchcalls.probe.ts`). **The oracle's side has landed** (Port-C green-up wave 3): R28 (IR-SU-oracle) and R29 (the oracle twin) in one landing, so `oracle/py/synodic.py` `leg_sense`, which `oracle/py/series.py` calls for each elongation, serves the six and returns `None` for Ra and Ke only. Before it, the 100-case cross-check (seed 4242) had 400 mismatches, all on `series-ext.transit.elongation[*].sense` (Mo, Ma, Ju and Sa in each case: `null` on the oracle's side against `{at_start, turns: []}` on the TypeScript side), and no other `series-ext` leaf differed (§12 `check-22294`, `check-41561`, `check-65245`); the series variant sweep (§8.2, acceptance 0 mismatches) was red on the same leaf alone under every patch (5 cases × 9 patches: 20 mismatches each, 180 in all; §12 `irsky-r1fix-green/sweep.log`). With it, the cross-check has no mismatch on `series-ext`, its 16 `sense.turns[*].t_jd` leaves at a difference of 0 (§12 `check-84857/xcheck-compare.log`), and the sweep passes under all nine patches (§12 `irsky-w3/sweep.log`; run again at Port-C wave 4 on the tree as it then stood, OK under all nine, §12 `irsky-w4/sweep.log`). No tolerance changes (§8.3); `turns` stays exact in length. |
| R27 | the oracle twin (owner of `oracle/py/series.py`, `oracle/tests/test_series.py`) | IR3 review 1 of this spec. (1) §8.1 and §8.3 now carry the `sense` leaf (SU-15). The oracle already emits and compares it (IR-SU-oracle's `_transit_json`, `_sense_json`, `TOLERANCE`; `ELONG_KEYS` in `test_series.py`): check them against §8.1 and §8.3 as written here; nothing changes if they agree. (2) §1 now states P under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` (AC §2.2.1 (4), ruling C1), which the comment above `FLAGS` (`series.py:51–52` when filed) glosses; it can cite §1 as written. (3) §3.10's table dates its passages in UT, to the second since Port-C green-up review 1: `TRUE_PUSHYA` 2026-08-01 07:34:12 UT, `TRUE_REVATI` 2025-04-09 20:20:22 UT, `TRUE_CITRA` 2025-10-17 07:44:43 UT (it read 2025-10-16, then the clock minutes of the probe-centre JDs, which lie up to 41 s from the passages); a docstring that dates the passages follows (none does at this revision). (4) IR3 review 2: the `$comment` of `oracle/variants/series.json` (`:2`) says the `TRUE_PUSHYA` patch "holds whatever ruling R17 decides"; R17 is ruled (option (a), Port-C ruling C1) and §8.2 now gives the reason as AC §2.2.1 under ruling C1. End that clause "…which both twins take from the chart's position function, AC §2.2.1 under ruling C1", and add that each elongation entry carries `sense` for Mercury and Venus (§8.1, SU-15). No value changes. **Applied** by the oracle twin (checked against the files at Port-C wave 4): (1) `TOLERANCE` (`series.py:563–576` at this revision) gives §8.3's tolerances (`t_jd` 1e-5 d; `at_start`, `sense` and list lengths exact), and `ELONG_KEYS` (`test_series.py:1255`) puts `sense` after `patches`, as §8.1; (2) the comment above `FLAGS` (`series.py:51–54`) states P under the three star-anchored modes as §1 does (AC §2.2.1 (4), ruling C1); (3) no docstring dates the passages (they give the probe-centre JDs), so none follows; (4) the `$comment`'s `TRUE_PUSHYA` clause ends "…which both twins take from the chart's position function, AC §2.2.1 under ruling C1", and its `sense` clause is R29 (2)'s. |
| R28 | IR-SU-oracle (owner of `oracle/py/synodic.py`) | SCOPE C29 (§3.5, §10 SU-C29; IR-SU §4.1): `leg_sense` (`:457` at this revision) returns `None` for Rāhu and Ketu only (`if body not in INFERIOR: return None`, `:467`, becomes a test against SU1's six grahas, Mo, Ma, Me, Ju, Ve and Sa) and serves the Moon, Mars, Jupiter and Saturn by the same rule, with its docstring (`:458–459`: "None for every body other than Mercury and Venus") following. Expected on every window: the Moon `{atStart: 'east', turns: []}`, Mars, Jupiter and Saturn `{atStart: 'west', turns: []}`; r of the Moon is +10.741 … +14.391 °/d and of Ma, Ju and Sa −1.421 … −0.199, −1.155 … −0.723 and −1.103 … −0.821 °/d at every integer JD of the range (IR-SU §2.11, §4.1; Port-C green-up review 1's own pyswisseph scan, `$SCRATCH/irsky-adv-r1/sense.py`, gives the same extremes). Lands with R29. Then the 100-case cross-check and the series variant sweep show 0 mismatches on `series-ext`. **Applied** by IR-SU-oracle, with R29 (Port-C green-up wave 3): `leg_sense` (`:457` at this revision) returns `None` for a body outside `BODIES` (`:35`: Mo, Ma, Me, Ju, Ve, Sa), so for Rāhu and Ketu only, and its docstring, the module docstring (`:1–2`) and the section banner (`:440`) name the six and C29. The other pre-C29 lines of IR-SU Request 19 follow as well: the banners of `oracle/tests/test_synodic.py` (`:1232`, `:1255` at this revision) and `test_sense_field` (`:1287–1314`), which expects the six, the Moon `east` and Mars, Jupiter and Saturn `west`, with no turn. |
| R29 | the oracle twin (owner of `oracle/tests/test_series.py`, `oracle/variants/series.json`, `oracle/py/series.py`) | SCOPE C29, in the same landing as R28 (until then `test_section_sense` passes and the cross-check is red; after R28 alone it fails): (1) `test_section_sense` (`:1322` at this revision): the check "sense null except Me and Ve" (`:1335`) expects `['Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']` and becomes "sense null for Ra and Ke only"; add that `turns == []` with `at_start` `'east'` for Mo and `'west'` for Ma, Ju and Sa; its docstring (`:1323–1324`: "null in every elongation entry other than Me and Ve; for those two …") follows, citing §8.1 and §10 SU-C29. (2) The `$comment` of `oracle/variants/series.json` (`:2`): "Each elongation entry carries `sense` for Mercury and Venus (null for the other bodies; SKY §8.1, §10 SU-15)" becomes "… carries `sense` for the Moon, Mars, Mercury, Jupiter, Venus and Saturn (null for Rāhu and Ketu; SKY §8.1, §10 SU-15, SU-C29)"; this supersedes R27 item (4)'s last clause. (3) `oracle/py/series.py:11` (module docstring): "(IR-SU §4.1, SCOPE C3; field owner IR-SU)" becomes "(IR-SU §4.1, SCOPE C3, C29; field owner IR-SU)". No value of the oracle's own series changes. **Applied** by the oracle twin, with R28 (Port-C green-up wave 3): `test_section_sense` (`:1322–1375` at this revision) checks "sense null for Ra and Ke only" against the six and that Mo, Ma, Ju and Sa never turn (Mo `east`, Ma, Ju and Sa `west`), its docstring cites §8.1 and SU-C29; the `$comment` of `oracle/variants/series.json` and `series.py:11` read as items (2) and (3) write. |
| R30 | IR-SU (owner of `docs/spec/redesign/IR-SU.md`) | §3.5 now shares the geocentric Sun's speed across the six bodies' `sense` (one evaluation per instant per request). IR-SU §4.1 **Cost** read, when this request was filed, "Under topocentric settings each point costs 2 geocentric calls more for each of the six: 6 × 2 × 1 098 = 13 176 …", and the C29 history entry "2 geocentric calls per step-1 point for each of the six (… 14 418 geocentric calls …)". Both become: under topocentric settings each point costs one geocentric call for each of the six and one for the Sun, which the six share: 7 × 1 098 = 7 686 on line 6's window from 2026-01-01, and with the 1 242 of the bisections 8 928 geocentric calls beside 61 370 topocentric ones, about 31 ms at 3.5 µs each (IR-SKY §3.5, §9.2; COMPUTED with the engine, §12 `irsky-r1fix-green/probe/benchcalls.probe.ts`). The values do not change. **Applied** by IR-SU (`IR-SU.md` §4.1 **Cost**, "each point costs one geocentric call for each of the six and one for the Sun", and its C29 entry under "IR-SU Port-C green-up", "since review 1 the six share the Sun's, so 7 per point and 8 928 in all", with its own count, `$SCRATCH/irsu-ts-r1fix/calls.probe.ts`, equal to §12's). Its note that two of the three `sense` cases of `test/engine/series-evals.test.ts` failed on their baselines described an intermediate state of this fix: the cases now count the Moon elongation's own topocentric Sun calls and ask for Su with Me (§7.1 item 2), and all six pass. **Applied** by IR-SU too: the note now says so (`IR-SU.md` under "IR-SU Port-C green-up review 1", the item "§4.1 Cost and the C29 entry (fixed; IR-SKY §10 R30)", which ends "No request to IR-SKY remains on them"). Cited by section and quoted phrase since Port-C wave 4 review 1, because IR-SU's line numbers move with each of its waves. |
| R31 | S17 (owner of `src/renderer/src/instruments/bhavesha/**`) | F4: two renderer copies of the inclusive count (D24, INSTRUMENTS-PORT §5.4: one implementation). With `houseFrom` from `@shared/astro/houseFrom`: in `focusNode` (`model.ts:187` when filed) `return sign === null ? null : houseFrom(sign - 1, refSign)` (`sign` is 1-based, from `mappedSign`; `refSign` 0-based); in `threadsCheck` (`:122`) `const count = houseFrom(r.lordHouse - 1, r.h - 1)`, with the range check at `:121` also requiring `Number.isInteger(r.lordHouse)`, so that a malformed engine row still fails the check (as today) instead of throwing GO6's `RangeError`. Behaviour-neutral for every row the engine gives (§5.4). **Applied** by S17 (found in the Port-C close-out): `model.ts` imports `houseFrom` from `@shared/astro/houseFrom`; `threadsCheck` requires `Number.isInteger(r.lordHouse) && r.lordHouse >= 1 && r.lordHouse <= 12` and counts `houseFrom(r.lordHouse - 1, r.h - 1)`; `focusNode` returns `sign === null ? null : houseFrom(sign - 1, refSign)`. F4's grep no longer lists the file. |
| R32 | the plan owner (`docs/plan/INSTRUMENTS-PORT.md`, `docs/plan/INSTRUMENTS.md`) | SCOPE C29 in the plan's copies of the contract: apply IR-SU Request 20 as written (`IR-SU.md` §11, item 20, "**Orchestrator** (SCOPE C29 and C90 in the plan's text; …)"). Under SCOPE C30 the field `sense` is IR-SU's end to end, so its text governs, and this request adds none of its own. Request 20 covers every place this request named and one it missed: INSTRUMENTS-PORT §5.2 Shared conventions, the comments above `ElongSense` ("the sense of Mercury's or Venus's leg …") and `ElongationSeries` ("`sense`: Mercury and Venus; null for every other body"), which become IC §2's (`IC.md` §2 and `src/shared/types/instruments.ts`: SCOPE C3, C29; the six grahas; only Mercury and Venus turn; null for Rāhu and Ketu); §6.8 Data ("Me's and Ve's lane and chevron from SU2's `ElongationSeries.sense` (§5.2)"), Performance ("a refused Me or Ve in Birth mode with a known time waits on one more GO4 `elongation` request", the place this request missed) and States ("the chevron of a refused Mo, Ma, Ju or Sa is open"); INSTRUMENTS T1-10 States ("*The chevron of a refused Candra, Maṅgala, Guru or Śani* is open") and §5's GO4 row ("and for Mercury and Venus the leg sense over the window"). Request 20 ends with the two `grep` commands that confirm the edit. Until Port-C wave 4 review 1 this request gave replacement texts of its own for five of these places, which differed from Request 20's, and named §5.4 and IC §4 where the comments are in §5.2 and IC §2; those texts are withdrawn, so the plan owner has one text for each line. The renderer already follows C29: `suryantara/model.ts` `refusedAt` takes a refused graha's chevron from SU2's `sense`, whatever the graha, and `laneOfSense` gives a lane to Me and Ve only. **Applied** by the plan owner (found in the Port-C close-out): Request 20's two confirming `grep` commands, run as written, print nothing for the first and each of the second's twelve strings once, and `grep -c C29` gives 4 for `INSTRUMENTS-PORT.md` and 2 for `INSTRUMENTS.md`. |
| R33 | S18 (owner of `test/ui/dasha.test.ts`) | R6 deleted the case "n/m sign count …", but the file's header comment (the phrase on `:4` when filed) still listed "the n/m sign count" among what the file tests. Drop it (`:3–4`): "navigation (siblings across parents, ancestors), the n/m sign count, and a source scan" becomes "navigation (siblings across parents, ancestors), and a source scan". Comment only. **Applied** by S18 (found in the Port-C close-out): the header reads "navigation (siblings across parents, ancestors), and a source scan that the renderer computes no daśā date, balance or sensitivity (D24)". |
| F5 | INT, astro-core owner (owner of `src/engine/ephemeris.ts`; finding, cost only; IR-SKY changes nothing) | The comment of AC's memo by instant said its bound, 2^16 instants, was "above the distinct instants of the largest request (a 120-year sign-span scan of five bodies: 37 340)". GO4's requests can be larger: a 120-year geocentric request with `elongation` holds 68 311 distinct instants (§9.3), and a topocentric one the Moon's 701 281 at 1/16 d. No value depends on the bound. No consumer asks for such a request (T1-03 keeps the Moon to 3 months, §9.2). **Applied** by AC under Port-C ruling C55 (IR-GO R23 (3)): the memo keeps two tables of 2^16 instants each, a lookup reads both, and a full current table becomes the previous one (`ephemeris.ts`: `STAR_AYANAMSA_MEMO_MAX = 2 ** 16`, and the turn-over `m.previous = m.current` in `starAyanamsaEntry`). The comment above `starAyanamsaMemo` and AC §2.2.1 "Cost" (`astro-core.md`; its history item "The memo (C55: IR-GO R23 (3); R23 (2) and IR-SKY F5)") call 37 340 the largest benched request and name GO4's 68 311 instants and the topocentric Moon's 701 281 as larger, at a cost in calls and none in values. From an empty memo the 120-year request under `TRUE_CITRA` now makes 3 ayanāṃśa calls per instant, and none on a repeat (§9.2; §12 `irsky-w3r1fix/probe/memo120.probe.ts`). Within a request of at most 2^16 instants the memo computes (2) at most once per instant, and its rate twice at one instant in the one case AC §2.2.1 "Cost" names (§3.5). Cited by name and quoted phrase since Port-C wave 4 review 1, because both files change in other lanes. |
| R34 | IR-AV (owner of `src/engine/ashtakavarga.ts`) | F4: `bavOffsetsHoldOf` (IR-AV §4.1, ruling C92; `:488` at Port-C wave 4 review 1) reads "the house over sign s, counted from C's sign" with its own copy of the inclusive count, `(listed >> (mod(s - signs[C], 12) + 1)) % 2`, which is `houseFrom(s, signs[C])` (D24, INSTRUMENTS-PORT §5.4: one implementation). Import `houseFrom` from `@shared/astro/houseFrom` and write `(listed >> houseFrom(s, signs[C])) % 2`; `mod` stays imported for its other uses in the file. Behaviour-neutral (§5.4): `s` is a 0 … 11 loop, and every caller passes signs in 0 … 11, so GO6's `RangeError` cannot fire and no guard is needed: `computeAshtakavarga` refuses any other sign before it calls `bavOffsetsHoldOf`, and `test/strength/av-trace.test.ts` passes a chart's signs or one of them moved by one modulo 12. Applied (IR-AV §14 item 19, Port-C wave 4, fix round 2): `ashtakavarga.ts` imports `houseFrom` and `bavOffsetsHoldOf` reads `(listed >> houseFrom(s, signs[C])) % 2`; IR-AV's test now asserts GO6's `RangeError` on a sign outside 0 … 11. |
| R35 | the oracle twin (owner of `oracle/tests/test_series.py`) | Port-C wave 4 review 1, §3.4 "The edge patches" and §7.1 item 3 (which §7.2 follows): a probe of the edge patches at both range ends. The oracle's own series over `[jdUtMin, jdUtMin + 2]` and `[jdUtMax − 2, jdUtMax]`, all nine with their elongations, true nodes, geocentric and topocentric (New Delhi, §7.1 item 3), against its own position function every 1/1024 d inside the edge patch: every series and elongation within its `maxErrorDeg`, and the true node's figure found to at least 95% in each case (1.69e-4 low and 5.35e-5 high geocentric, 7.53e-5 and 2.63e-5 topocentric). pyswisseph gives the same geocentric figures (Port-C wave 4 review 1's `irsky-w4-adv1/ra_edge_scan.py`: 1.693e-4 and 5.349e-5 with ΔT fixed to the engine's). No rule and no value of the dump changes. **Applied** by the oracle twin (checked by the lead after wave 5): `test_go4_edge_patches` in `oracle/tests/test_series.py`, with `EDGE_WINDOWS` and `TRUE_NODE_EDGE_FIGURES` holding these four figures. |

**Merge conditions.** IR-SKY merges green only with R10 and R11 applied in the same merge or before it. R4 and R9 landed
with the deletions they enabled (`countFrom`, `houseOfSign`); `test/shared/houseFrom.test.ts` now holds that neither
copy returns (§7.3). R12, R13 and R14,
needed before S16 starts, have landed. R17 is ruled (Port-C ruling C1, option (a)) and applied, so GO4 and PA1 hold
their bounds under every ayanāṃśa (§3.10); R24, R25 and R26 have landed. SU-15 has landed on both sides (the
oracle's side first); with it, before SCOPE C29, the 100-case cross-check and the series variant sweep had
no mismatch on `series-ext`. SU-C29 has landed on both sides (IR-SU's TypeScript side first, then R28 and R29 in one
landing): at Port-C green-up wave 3 the 100-case cross-check has no mismatch on `series-ext` and the series variant
sweep passes under every patch (§12 `check-84857`, `irsky-w3/sweep.log`; the sweep again at Port-C wave 4,
`irsky-w4/sweep.log`). That cross-check run is red on other
packages' keys only (31 key patterns, none in `series-ext`: `time-ext`, `special_lagnas`, `upagrahas`,
`jaimini2-ext`, `panchanga2-ext`, `panchanga-cycle-ext.places[*].sunrises[*]`, `sensitivity-ext`,
`sensitivity-window-ext`, `strength-ext`).

---

## 11. Decisions [IMPL] and open questions

- **D1. Uniform steps per (body, basis), no time-adaptive refinement.** INSTRUMENTS §5 says "adaptive step"; the steps
  are chosen per body and basis (§3.3) and uniform in time. Finer patches around superior conjunctions would cut the
  deflection term (§3.4) but need an event search that the oracle must replicate to the bit, and the uniform bound is
  already within the kit's limit with margin. Reopen if a consumer needs `M_B` below 0.002° geocentric.
- **D2. True-node speed by central difference** (δ = 1/8 d), §3.2, F1. Measured Hermite error at h = 1: 1.29e-4°
  (δ = 1/8) against 2.60e-4° (δ = 1/32, more exposed to the longitude's small steps) and 0.0188° with SE's speeds.
  Away from the outliers it differs from SE's speed by at most 8.2e-4 °/d.
- **D3. Declared constants, not per-request measurements**, so both implementations emit the same figure and the
  bound is the worst case over the whole range, not a sample's luck.
- **D4. Elongation on the body's grid with the Sun at the same instants**, so e is exact at every sample and the
  bound is a sum (§3.5).
- **D5. PA1 geocentric, `place` unread** (PC §8.2): a topocentric pañcāṅga would be a new rule, not a series.
- **D6. No refusal beyond IC's window and range rules** (§9.3).
- **D7. Epoch-anchored grid** (§2.1) rather than one anchored at the window start: values do not move when a window
  is refetched, and the cost is the same.
- **D8. `houseFrom` throws on a non-sign** (as `gochara.ts` does) rather than wrapping silently.
- Ruled: the topocentric cost (§9.2) is a slow series under R-R (C126, §10 R15). A per-body topocentric grid would cut
  it but not within 150 ms. Part of the cost buys no accuracy: under topocentric positions the nodes'
  longitude is the geocentric one (§12 `nodetopo.py`; the mean node's topocentric speed differs from its geocentric
  speed by at most 2.4e-6 °/d), so Rāhu's own series would meet the same `M_B` at 1 d. Only its elongation needs the
  Sun's 1/4-d instants, which would put the nodes' elongation on a grid of its own (against D4). With the nodes at 1 d,
  T1-03's default strands take about 29 600 evaluations (about 1.24 s); with Ju and Sa at 1/2 d as well, about 16 400
  (about 0.69 s), and `M_Ju`, `M_Sa` would have to be measured again (the deflection term at 1/2 d reaches 1.83e-3 and
  2.12e-3, §12 `defl.py`). Not taken in this wave: it changes the rule both implementations replicate and the
  cross-check, and it still leaves an exception.
- Closed: the cost under a star-anchored ayanāṃśa (§9.2). With the one-instant memo of M and Ṁ that `ephemeris.ts`
  kept before, GO4's body-by-body sampling made line 6 compute them again at 9 405 of its 10 026 calls (28 215
  ayanāṃśa calls), and sampling instant by instant across the bodies was proposed here to cut that to the 1 719
  distinct instants (5 157). IR-PA3 R15 and IR-GO R21 replaced that memo with one by instant (AC §2.2.1 "Cost"; two
tables of 2^16 instants each since ruling C55), which
  gives the 5 157 on a first request and none on a repeat with GO4's order unchanged (§12
  `irsky-r2fix-green/probe/ayan.probe.ts`). Nothing is left to take here; the lead's quiet-machine figure (§9.2) is
  still to come.

---

## 12. COMPUTED evidence (scratch scripts under `$SCRATCH`, a throwaway working folder)

| Script | What it measures | Result used |
|---|---|---|
| `$SCRATCH/irsky/sweep.py` | Hermite error per body and step, geocentric Lahiri, full grid 1800–2400, s = 1/4, 1/2, 3/4 | Su h = 1: 8.6e-8; Mo h = 1: 1.76e-4, 1/2: 1.1e-5, 1/4: 2.3e-6; mean node h = 4: 1.3e-7 (at h = 1 its error does not shrink with the step's fourth power: `mnode2.py`) |
| `$SCRATCH/irsky/smooth.py` | the same for `SEFLG_NOGDEFL` (smooth part), grid 1/8, two phases | h = 1: Me 2.45e-5, Ve 9.6e-7, Ma 1.5e-7, Ju 1.5e-7, Sa 2.0e-7 |
| `$SCRATCH/irsky/defl.py` | light deflection D over every superior conjunction 1800–2400, worst Hermite error of D over every 1/32-d grid phase, the error evaluated every 1/32 d (so at s = q/8 of a 1/4-d step, where a peak near s = 1/3 falls between points; superseded for h = 1/4 and 1 by `defl2.py`) | h = 1/4, 1/2, 1, 2, 4: Me 4.43e-4, 7.67e-4, 1.707e-3, 3.51e-3, 7.06e-3; Ve 7.9e-5, 2.89e-4, 7.29e-4, 1.49e-3, 3.25e-3; Ma 1.21e-4, 4.72e-4, 1.130e-3, 2.05e-3, 4.40e-3; Ju 9.54e-4, 1.833e-3, 3.822e-3, 8.02e-3, 1.617e-2; Sa 1.258e-3, 2.121e-3, 4.162e-3, 8.56e-3, 1.711e-2. The worst event (over every phase) for each step: h = 1/4: Me 2434871.5, Ve 2546303.0, Ma 2402552.0, Ju 2463233.0, Sa 2555655.0; h = 1/2: Me 2497330.0, Ve 2546303.0, Ma 2581158.5, Ju 2463233.0, Sa 2555655.0; h = 1: Me 2497330.0, Ve 2546303.0, Ma 2581158.5, Ju 2463233.0, Sa 2383621.0; h = 2 and 4: Me 2497330.0, Ve 2546303.0, Ma 2402552.0, Ju 2463233.0, Sa 2383621.0. None is the worst on the engine's own grid (`defl2.py`) |
| `$SCRATCH/irsky-r1fix/defl2.py` | every superior conjunction 1800–2400 (Me 1 891, Ve 375, Ma 281, Ju 549, Sa 580), positions every 1/1024 d over [floor(tc) − 3, floor(tc) + 4]; (a) D over every phase on a 1/32-d lattice, (b) the full longitude on the engine's grid `k·h`, the error every 1/1024 d | (a) h = 1/4: Me 4.440e-4 (JD 2434871.50), Ve 8.16e-5 (2546302.61), Ma 1.258e-4 (2402551.95), Ju 9.724e-4 (2463232.86), Sa 1.2619e-3 (2555654.69); h = 1: Me 1.7075e-3 (2497329.19), Ve 7.291e-4 (2546302.70), Ma 1.1297e-3 (2581158.16), Ju 3.8246e-3 (2463232.46), Sa 4.1623e-3 (2383621.32). (b) h = 1: Me 1.6895e-3 (JD 2593392.34), Ve 6.420e-4 (2581916.57), Ma 9.798e-4 (2477426.42), Ju 3.0668e-3 (2499942.36), Sa 2.4875e-3 (2539401.81); h = 1/4: Me 4.360e-4 (2576589.84), Ve 8.16e-5 (2546302.61), Ma 8.00e-5 (2402551.86), Ju 9.724e-4 (2463232.86), Sa 1.0507e-3 (2383620.91). Largest \|D\| 1.1407e-3° (Sa); largest \|D′\| Sa 0.0972 °/d (JD 2555654.648, Saturn behind the solar disc), Me 0.0549, Ju 0.0322, Ma 0.0077, Ve 0.0064 |
| `$SCRATCH/irsky-r1fix/defl3.py` | the same conjunctions; every grid phase within ±6/1024 d of the engine's (±12/1024 d for Ve and Ma: the parallax's reach, §3.4), the full geocentric longitude, the error every 1/1024 d | ±6: h = 1/4: Me 4.462e-4 (2576589.84), Ve 8.85e-5 (2546302.60), Ma 8.76e-5 (2402551.86), Ju 9.929e-4 (2463232.86, phase +5/1024 d), Sa 1.1372e-3 (2383620.91); h = 1: Me 1.8574e-3 (2593391.65), Ve 6.438e-4 (2581916.57), Ma 9.954e-4 (2477426.42), Ju 4.0603e-3 (2530257.35, phase −6/1024 d), Sa 2.5021e-3 (2539401.81). ±12: h = 1/4: Ve 8.85e-5, Ma 9.07e-5; h = 1: Ve 6.49e-4, Ma 9.98e-4 |
| `$SCRATCH/irsky-r1fix/relpar.py` | the conjunction's shift by the parallax: 8.794″ × (1/R☉ − 1/R_B) over \|speed_B − speed☉\|, every superior conjunction 2000–2030 | at most Me 2.1, Ve 6.4, Ma 9.6, Ju 4.0, Sa 3.8 min |
| `$SCRATCH/irsky-r1fix/mnode2.py` | the mean node, 200 000 random instants (seed 11), then every 1/1024 of the worst step | geocentric h = 1: 3.32e-8 (JD 2428609.51; 9 383 instants above 1e-8); topocentric h = 1/4: 1.12e-7 (2419960.91), the same at the equator and New Delhi (the node's longitude is the geocentric one; its topocentric speed is not) |
| `$SCRATCH/irsky-r1fix/dayrange.py` | V-GO4-21: SE geocentric Lahiri e at every minute of the two days, unwrapped; the grid's samples; Mercury's eRate = 0 by bisection | as tabled in §6.1 |
| `$SCRATCH/irsky-r1fix/usno_rate.py` | the Moon's elongation rate at the four USNO minutes ± 30 s; the largest 1800–2400 at a 1/8-d scan | 13.264829, 13.059878, 10.806570, 12.934555 °/d (the larger of the three each); largest 14.3930 °/d (JD 2404168.375) |
| `$SCRATCH/irsky-r1fix/probe/size.probe.ts` (vitest; timings in-process, varying with the load) | §9: reply sizes by the engine; the 120-year topocentric count by the §2.1 rule; line 6 with mean and true nodes, two runs | 36 months geocentric: 34 lists, 37 332 doubles (t₀ + 0.5) or 37 298 (integer t₀), 298 656 bytes as doubles, `v8.serialize` 337 877 bytes; 120 years topocentric: Mo 701 281, the others 175 321 per list, 4 032 377 samples, 64.5 MB; line 6 median 147.0 ms mean nodes, 206.5 ms true nodes (first run), 142.4 and 168.7 ms (second run); `siderealPosition` Ra 10.2 µs mean, 18.5–21.8 µs true (load 33) |
| `$SCRATCH/irsky/topo.py` | topocentric Hermite error, six observers (equator, New Delhi, 60° N, 45° S, Longyearbyen, Quito 2 850 m), random intervals | h = 1/4 (20 000 × 6): Su 3.79e-5, Me 6.9e-5, Ve 1.44e-4, Ma 9.75e-5 (Ju 4.69e-4, Sa 3.08e-4 include deflection hits; their parallax part is below 1e-5); Mo h = 1/16: 1.15e-4 (random intervals; exceeded near close perigees, `moontopo.py`) |
| `$SCRATCH/irsky-r2fix/moontopo.py` | the topocentric Moon at h = 1/16 near the 40 closest perigees of 2000–2030 (local minima of the distance on a 1/4-d scan), equatorial observers at longitudes 0°, 45° … 315°, the error every 1/1024 d over ±0.5 d of each perigee | 1.186e-4 at JD 2451919.844, observer at 180° E (log `moontopo.log`) |
| `$SCRATCH/irsky/nodecd.py` | true node with central-difference speeds, grid 1/32, two runs (start JD 2378500.5 and 2378499.875), two anchor phases each | δ = 1/8, worst of both runs: h = 1/4 1.08e-4, 1/2 1.14e-4, 1 1.29e-4, 2 5.5e-4, 4 7.6e-3 |
| `$SCRATCH/irsky/nodescan.py`, `probe5.py` | SE true-node speed against the longitude's derivative | 31 outliers at 1/16 d, max 0.334 °/d; the 17.3-s window at JD 2462308.5 |
| `$SCRATCH/irsky/nodetopo.py` | topocentric node longitude and speed; deflection of the Sun and the Moon | node longitude unchanged under `SEFLG_TOPOCTR`, true-node speed changed; Sun and Moon deflection 0 |
| `$SCRATCH/irsky-r2fix/mnode.py` | the mean node, geocentric against topocentric (observer on the equator at 0°), 5 000 random instants (seed 3) | longitude difference 0; speed difference at most 2.38e-6 °/d |
| `$SCRATCH/irsky-r2fix/vaya.py` | the instants at which the mean and the true node (Lahiri) reach 330° in 2025, by bisection | mean node 2025-05-18 14:04:33.4 UT (the log prints the minute to two decimals, `14:04.56`; a 60-step bisection, §12 `vaya5.py`, gives 14:04:33.37); true node 2025-05-29 18:47:37 UT (log `vaya.log`) |
| `$SCRATCH/irsky/phase.py` | PA1 channels at h = 1/8 … 1 and the analytic k̇, 40 000 random intervals | h = 1/4: Moon 2.19e-6, elong 2.18e-6, yogaSum 2.19e-6, Sun 2.9e-8, phaseK 3.67e-8; k̇ vs central difference 6.4e-7 /d |
| `$SCRATCH/irsky/spec_impl.py`, `vec_all.py`, `vec_pa1.py`, `vec2.py`, `vec3.py`, `grid.py` | an implementation of §2–§4 written from this text; the §6 vectors and §2.2 computed with it (`vec2.py`: V-GO4-16 and the inputs of V-GO4-19; `vec3.py`: the inputs and the working of V-PA1-10) | as tabled |
| `sweph` in Node (inline) | `calc_ut` cost | 3.5 µs geocentric, 5.3 µs true node, 15.8 µs topocentric |
| `$SCRATCH/irsky-ts/cost.probe.ts`, `topo.probe.ts` (vitest at landing; timings in-process, varying with the load) | the engine's `siderealPosition` and `transitSeries` cost; `calc_ut` with the observer set once and per call | `siderealPosition` Mo 5.4 µs, Sa 7.1 µs geocentric, 44.2 and 41.9 µs topocentric; 36 months, all nine, elongation: 84.9 ms geocentric, 123.5 ms true nodes, 2 652 ms topocentric; `sunMoonSeries` 90 d 7.5 ms; `calc_ut` Mo topocentric 95 µs with the observer set once and 90 µs set per call against 17.6 µs geocentric (the machine under load) |
| `$SCRATCH/irsky-ts/bench.sh` → `bench1.txt` (`npm run bench:host`: `scripts/bench-host.mjs` on the built `out/`, at landing) | IC §14 lines 6 and 7 through the engine hosts: host p50 and p95, engine p50 and p95, the reply's size | line 6: host p95 42.2 ms, p50 39.8 ms, engine p50 38.7 ms, 330 KB; line 7: host p95 3.49 ms, p50 3.25 ms, engine p50 2.89 ms, 32 KB; Electron 45.6.1, SE 2.10.04, Apple M3 Pro, 11 cores, load average 47.7–48.6 |
| `$SCRATCH/irsky-r2fix/probe/de440.probe.ts` (vitest, the engine) | V-GO4-18: `H + trueAyanamsaUt − DE440` at the 28 instants of `test/fixtures/jpl-de440.json`, split into `H − P` and `P − DE440`; the engine's ΔT there | largest 0.538″ (Ju, r000; `H − P` −0.551″); Mo 0.423″ (r180); true node 0.090″ (ref-1950); `P − DE440` at most 0.014″; over the three named cases 0.063″ (Mo, ref-2000); ΔT at r050: engine 86.578 s, pyswisseph 2.10.03 86.118 s |
| `$SCRATCH/irsky-c/ayan.py` (round 3) | `get_ayanamsa_ex_ut` with and without `SEFLG_NOGDEFL`, every 1/48 d over ±2 d of the Sun's passage of each reference star (TRUE_PUSHYA JD 2461253.815, TRUE_REVATI 2460775.347, TRUE_CITRA 2460965.823) | largest difference 2.66″, 1.09″, 0.11″ |
| `$SCRATCH/advrev-irsky-r3-astro/probe/truestar.probe.ts` (vitest, the engine; review round 3) | §3.10: worst `\|H − P\|` every 1/1024 d over the passage ± 1 d, GO4 Su, Mo, Ju, Ra in both bases and PA1's angle channels, under TRUE_PUSHYA, TRUE_REVATI, TRUE_CITRA and LAHIRI (log `truestar.out`) | Before C1 (SE's own ayanāṃśa): §3.10's figures of the swing (GO4 geocentric Su 1.476e-3, PA1 `yogaSum` 1.048e-3); TRUE_CITRA and LAHIRI within every bound. Superseded by `irsky-c3/probe/truestar.probe.ts` |
| `$SCRATCH/irsky-c2fix/boundary2.py` (pyswisseph; Port-C round 2; logs `sweep_*.out`, `near.out`) | §3.10, §4.5: every yoga, nakṣatra, tithi and solar sign boundary within ±1.5 d of the Sun's passage of the reference star, every year 1800–2398, on the h = 1/4 Hermite (§2.1, §2.4) against SE's crossing; a root is taken only where `\|w180(f − target)\|` is under 90° at both ends of its bracket | Before C1 (SE's own ayanāṃśa): TRUE_PUSHYA: yoga up to +7.222 s (160°, 1986-08-01 02:45:48 UT), nakṣatra up to +3.826 s (13°20′, 1907-07-31 20:50:26 UT), tithi within 0.02 s; 133 yoga and 60 nakṣatra boundaries of 5 522 over 1 s; 2027-08-01 yoga 200° +3.552 s, 2022-08-01 Moon 146°40′ +2.533 s; 2026: all within 0.027 s. TRUE_REVATI: the Meṣa saṃkrānti up to +1.225 s (2362-04-15 10:14:15 UT), over 1 s in 78 of 599 years (2011 +1.083 s, 2050 +1.107 s, 2025 −0.046 s); yoga within 0.49 s, nakṣatra 0.27 s, tithi 0.02 s. It replaces `$SCRATCH/advrev-irsky-r3-astro/boundary.py` and `$SCRATCH/irsky-c/revati_boundary.py` (round 3), whose root test `g(a)·g(b) < 0` with `g = w180(f − target)` also fires where `f − target` wraps through ±180° (at the target − 180°): their "yoga 240° on 2026-08-01 02:10:13 UT, +1.05 s" is such a false root (`yogaSum` is 60.000° there), and they scan no solar sign boundary under TRUE_PUSHYA |
| `$SCRATCH/irsky-c2fix/swing_h1.py` (pyswisseph; Port-C round 2; log `swing_h1.out`) | §3.10: at the δ Cnc passages of 1800, 1900, 2025, 2026, 2200 and 2399, the swing (with minus without `SEFLG_NOGDEFL`, every 1/1440 d over ± 1 d), its peak rate, `(4/27)·h·\|ȧ\|`, and the geocentric Sun's worst `\|H − P\|` on the grid `k·h` every 1/1024 d | Before C1 (SE's own ayanāṃśa): swing peak to peak 4.822″–5.695″ (1.340e-3–1.582e-3°); rate 0.0124–0.0167 °/d; `(4/27)·h·\|ȧ\|` 1.84e-3–2.48e-3 (h = 1), 4.59e-4–6.19e-4 (h = 1/4); measured h = 1: 7.29e-4–1.592e-3, h = 1/4: 2.09e-4–5.24e-4 |
| `$SCRATCH/irsky-c2fix/topo_obs.py` (pyswisseph; Port-C round 2; log `topo_obs.out`) | §3.10, §7.1 item 3: TRUE_PUSHYA topocentric Mo (h = 1/16), Su and Ju (h = 1/4) at the 2026 passage, worst `\|H − P\|` every 1/1024 d over ± 1 d, at 28.6139° N 77.209° E and at 28.63576° N 77.22445° E (216 m, 2.9 km apart) | Mo 7.8134e-5 and 7.6546e-5; before C1, Su 5.0481e-4 and Ju 5.1901e-4 at both |
| `$SCRATCH/advrev-irsky-r3-astro/polespeed.py`, `polar.py`, `moontopo2.py`, `moontopo_speed.py` (review round 3) | the topocentric Moon: SE's `speedLon` against a 5-point central difference of the topocentric longitude (2 000 random instants at 90° and 0°); the h = 1/16 Hermite with SE's speeds and with the derivative, at the poles, on the equator and at 60° N (3 000 random intervals), and at the §3.4 perigee | speed difference up to 5.33e-3 °/d at 90°, 7.01e-3 at 0°, 4.8e-3 at the perigee; Hermite error with SE's speeds against the derivative: equator 1.183e-4 against 5.66e-5, 60° N 7.7e-5 against 2.8e-5, the perigee 1.186e-4 against 6.08e-5, the poles 4.3e-5 to 5.0e-5 with SE's speeds |
| `$SCRATCH/advrev-irsky-r3-astro/pacoff.py`, `vaya5.py`, `pa1.py` (review round 3) | SE − PAC at the V-GO4-01 … 10 instants; the mean node's 330° crossing by a 60-step bisection; the §6.2 crossings against the published minutes | SE − PAC at most 0.236″ in size (V-GO4-03); 2025-05-18 14:04:33.37 UT; `H − published` −8.5, +23.8, −4.3, +30.3, −14.3, +38.3 s (V-PA1-01 … 06), +0.4 s (V-PA1-07) |
| `$SCRATCH/irsky-c/mapmem.mjs` (Node 25, `--expose-gc`) | the heap held by a `Map` from 701 281 instants on a 1/16-d grid to `{lon, speed}` objects | 90.4 MB, 129 bytes per entry (§9.3) |
| `$SCRATCH/advrev-irsky-c1-astro/swingrate.py` (pyswisseph; review of Port-C round 1) | the rate of the swing, `d(ayanāṃśa − ayanāṃśa NOGDEFL)/dt` by a 1/2048-d central difference over the passage ± 1 d; the Sun's sidereal `speedLon` against a ±1e-4-d numerical derivative at its peak and 0.1 d either side | TRUE_PUSHYA 0.01488 °/d at JD 2461253.8155, `speedLon` 0.9712262 against 0.9712254 °/d (8.0e-7); TRUE_REVATI 0.00279 °/d at 2460775.3475 (1.3e-6): SE's speed carries the swing's rate |
| `$SCRATCH/advrev-irsky-c1-astro/passage.py` (pyswisseph; same review) | the Sun's passage of δ Cnc (`,deCnc`) and ζ Psc (`,zePsc`) in 1800, 1900, 2025/2026, 2100, 2200 and 2399, the swing and its peak rate at each | δ Cnc 1800-07-29 … 2399-08-06, 2.847″ … 2.411″, 0.0167 … 0.0124 °/d; ζ Psc 1800-04-07 … 2399-04-15, 1.066″ … 1.151″, 0.0026 … 0.0031 °/d |
| `$SCRATCH/irsky-c1fix/swing_tabled.py` (pyswisseph) | the swing every 1/1440 d over ± 1 d of the passages §3.10 tables, and its peak rate | TRUE_PUSHYA 2.668″, 0.01488 °/d; TRUE_REVATI 1.095″, 0.00279 °/d |
| `$SCRATCH/advrev-irsky-c1-astro/probe/edge.probe.ts` (vitest, the engine; same review; log `edge.out`) | the Sun's sidereal `speedLon` under TRUE_PUSHYA and LAHIRI across the 2026 passage; GO4 geocentric Su worst `\|H − P\|` every 1/1024 d at the δ Cnc passages of 1800, 2026 and 2399 | Before C1 (SE's own ayanāṃśa): `speedLon` TRUE_PUSHYA − LAHIRI +1.488e-2 °/d at the peak; Su 1.4763e-3 (2026), 1.5923e-3 (1800), 7.897e-4 (2399) |
| `$SCRATCH/irsky-c3/probe/truestar.probe.ts` (vitest, the engine; Port-C round 3, under C1; log `truestar.out`) | §3.10: worst `\|H − P\|` every 1/1024 d over the passage ± 1 d, GO4 Su, Mo, Ju, Ra and the elongations of Mo, Ju, Ra in both bases (New Delhi, §7.1 item 3), and PA1's four angle channels under `'chart'`, at the passages of TRUE_PUSHYA (2026, and 1800 and 2399), TRUE_REVATI and TRUE_CITRA, and LAHIRI over the TRUE_PUSHYA 2026 span | §3.10's table, every figure within its bound (largest share 0.273: topocentric Su under TRUE_REVATI); TRUE_PUSHYA 2026 equals LAHIRI to 0.3%; at the 1800 and 2399 passages geocentric Su 6.25e-8 and 6.45e-8 |
| `$SCRATCH/irsky-c3/probe/sweep.probe.ts` (vitest, the engine; under C1; log `sweep.out`) | §3.10: every Sun's passage of δ Cnc (TRUE_PUSHYA) and ζ Psc (TRUE_REVATI) 1800–2399, found by Newton on the engine's sidereal Sun; worst `\|H − P\|` every 1/512 d over ± 1 d: GO4 geocentric Su and Mo, topocentric Su (New Delhi), PA1 `sunLon`, `moonLon`, `yogaSum` under `'chart'` | geocentric Su 7.23e-8 (0.072 of 1e-6), Mo 1.70e-4 (0.34 of 5e-4), topocentric Su 2.75e-5 (0.28 of 1e-4); PA1 `sunLon` 1.65e-8, `moonLon` 2.17e-6, `yogaSum` 2.18e-6 (0.22 of 1e-5) |
| `$SCRATCH/irsky-c3/boundary3.py` (pyswisseph; under C1; logs `sweep_*.out`, `near.out`) | §3.10, §4.5: `boundary2.py`'s scan (the same wrap-safe root test) on the Sun and the Moon of AC §2.2.1 (4) written out (`SEFLG_NONUT` tropical minus `get_ayanamsa_ex_ut(t, SWIEPH \| NOGDEFL \| NONUT)`, the speed minus its central difference at 2⁻¹⁰ d), checked against SE's `SIDEREAL \| NOGDEFL` for the Sun and the Moon | (4) equals SE's path to 6e-14° at five instants; TRUE_PUSHYA: yoga 0.0117 s, nakṣatra 0.0118 s, tithi 0.0131 s, none over 1 s of 5 522; TRUE_REVATI: yoga 0.0118 s, nakṣatra 0.0124 s, tithi 0.0126 s, the Meṣa saṃkrānti 0.0013 s, none over 1 s of 6 113; round 2's examples: 1986-08-01 yoga 160° −0.0008 s, 2027-08-01 yoga 200° −0.0029 s, 1907-07-31 Moon 13°20′ −0.0002 s, 2011-04-10 Meṣa saṃkrānti −0.0009 s, 2050 +0.0006 s, 2362 +0.0007 s |
| `$SCRATCH/irsky-c3/swing3.py` (pyswisseph; log `swing3.out`) | §3.10, §7.1 item 3: `\|get_ayanamsa_ex_ut(t, SWIEPH) − get_ayanamsa_ex_ut(t, SWIEPH \| NOGDEFL)\|` every 1/1440 d over the three tabled passages ± 1 d and 30 d earlier; Spica's peak over ± 4 d with the Sun's offsets from Spica there; the value at the 2011 Meṣa saṃkrānti | TRUE_PUSHYA 2.6681″ at JD 2461253.9122, TRUE_REVATI 1.0948″ at 2460775.1310, TRUE_CITRA 0.0892″ at the window's end; 30 d earlier 0.0159″–0.0163″; Spica 0.114″ at ± 2.07 d, the Sun 2.06° from Spica in longitude and in latitude; 2011-04-10 10:04:39 UT −1.061″ (25.9 s of the Sun's motion) |
| `$SCRATCH/irsky-c3/oracle_figs.py` (the oracle twin's own `_true_star_worst`, run read-only; log `oracle_figs.out`) | §3.10, R26: the twin's figures at the three passages against the engine's | from 1e-7 up, ratios 0.9933–1.0015; below 1e-7 (geocentric Su, Ra in both bases, geocentric Ju under TRUE_REVATI and TRUE_CITRA, PA1 `sunLon`) 0.254–1.185 |
| `$SCRATCH/advrev-irsky-c1-astro/erate2.py` (pyswisseph; same review) | the sign changes of the topocentric `eRate` (SE's topocentric speeds, Lahiri), every 10 min over ± 8 d of three greatest elongations, at New Delhi and on the equator | Ve 2025-01-10: 9 changes over 3.62 d (New Delhi) and 3.68 d (equator), the geocentric rate once; Me 2025-03-08 and 2025-07-04: one change each |
| `$SCRATCH/adv-irsky-c1-craft/overlap.mjs`, `$SCRATCH/irsky-c1fix/overlap2.mjs` (Node) | §7.1 item 1: the random windows of the test (seed 20261210) and the §2.1 grid, replayed; the windows that compare at least one common instant, with the second request before Port-C round 1 (clamped to `[jdUtMin + 2, jdUtMax − 30]`) and after it (at `S + len/2`) | before: 323 of 334, 0 of 333, 333 of 333 by kind (near `jdUtMin`, near `jdUtMax`, interior); after: 331, 330, 333, and every window whose two replies hold a uniform patch compares at least one instant |
| `$SCRATCH/advrev-irsky-ir3-craft/sidflag.py` (pyswisseph; IR3 review 1, run again in IR3 fix 1) | §1: the Sun and the Moon at seven instants 1900–2132, `calc_ut` with `SEFLG_SIDEREAL` against AC §2.2.1 (4), under the three star-anchored modes | largest 2.591e-6° (`TRUE_CITRA`, Mo, JD 2500000.5), 1.108e-6° (`TRUE_REVATI`, Su, JD 2470000.5), 6.799e-6° (`TRUE_PUSHYA`, Su, JD 2470000.5 = 2050-07-13) |
| `$SCRATCH/irsky-ir3fix/dates.py` (pyswisseph `revjul`, `julday`; log `dates.out`) | §3.10: the calendar dates of the three probe-centre JDs (2461253.815, 2460775.347, 2460965.823) in UT and IST; SU-15: the UT instants of SU1-GE-01 and SU1-GE-07 (IR-SU §7.3) as JD | the JDs' clock times 2026-08-01 07:33:36 UT, 2025-04-09 20:19:41 UT, 2025-10-17 07:45:07 UT: the dates of the passages, not their times (those are `irsky-r1fix-green/passage2.py`'s); SU1-GE-01 JD 2461091.10788, SU1-GE-07 JD 2461267.41589 |
| `$SCRATCH/irsky-r1fix-green/passage2.py` (pyswisseph 2.10.03; log `passage2.out`; Port-C green-up review 1) | §3.10: the Sun's passage of each reference star, the instant at which its sidereal longitude by AC §2.2.1 (4) equals the star's fixed place (106°, 359°50′, 180°), by bisection to 1e-9 d, and the same on SE's `SEFLG_SIDEREAL \| SEFLG_NOGDEFL` path | `TRUE_PUSHYA` JD 2461253.8154157 = 2026-08-01 07:34:11.91 UT (13:04:12 IST), `TRUE_REVATI` JD 2460775.3474747 = 2025-04-09 20:20:21.81 UT (2025-04-10 01:50:22 IST), `TRUE_CITRA` JD 2460965.8227237 = 2025-10-17 07:44:43.33 UT (13:14:43 IST), both paths alike; the probe-centre JDs lie −35.9 s, −41.0 s and +23.9 s from them |
| `$SCRATCH/irsky-ir3fix/probe/secalls.probe.ts` (vitest, the engine, `siderealPosition` wrapped; log `secalls.out`) | §9.1 line 6 and §9.2: the position calls of line 6 (from 2026-01-01, geocentric) with and without elongation, the calls at an instant other than the previous call's, the distinct instants, and line 7's (90 d about 2026-01-01), under `LAHIRI` and the three star-anchored modes | line 6: 8 784 calls without elongation, 10 026 with it (Me 19 turns, Ve 4: 1 242 more), 9 405 at a new instant, 1 719 distinct instants, the same under all four modes; line 7: 722 calls, 361 at a new instant |
| `$SCRATCH/advrev-irsky-ir3-craft/secost.cjs` (`sweph` in Node; IR3 review 1, run twice in IR3 fix 1, log `$SCRATCH/irsky-ir3fix/secost.out`) | §9.2: the cost of one `calc_ut` (Jupiter, `SEFLG_SIDEREAL` and `SEFLG_NONUT`) and one `get_ayanamsa_ex_ut(SWIEPH \| NOGDEFL \| NONUT)` under `LAHIRI`, `TRUE_CITRA` and `TRUE_PUSHYA`, 20 000 calls each | at load 6.5–8.9, under the two star modes: `get_ayanamsa_ex_ut` 3.09–6.28 µs, `calc_ut` with `SEFLG_NONUT` 3.35–5.94 µs |
| `$SCRATCH/advrev-irsky-ir3-craft/probe/cost.probe.ts` (vitest, the engine; IR3 review 1; log `cost.out`; timings in-process, varying with the load) | §9.2: lines 6 and 7, 7 runs each, under `LAHIRI`, `TRUE_CITRA` and `TRUE_PUSHYA` (`calendarAyanamsa: 'chart'`), load 14–15 | line 6 medians 72.0 and 80.2 ms (`LAHIRI`), 174.7 and 208.5 ms (`TRUE_CITRA`), 201.4 ms (`TRUE_PUSHYA`); line 7 4.54–5.54 ms against 10.04–12.30 ms |
| `$SCRATCH/irsky-ir3r2fix/probe/benchcalls.probe.ts` (vitest, the engine, `siderealPosition` wrapped; IR3 review 2; log `benchcalls.out`) | §3.5, §9.1 lines 6 and 7, §9.2: the position calls of lines 6 and 7 from the bench's t₀ (the bench natal chart computed by the engine: Chennai from the gazetteer, 1980-03-15 06:45 zone time, JD 2444313.552088737), split into topocentric and geocentric calls, with the calls at a new instant, the distinct instants, the samples per body and the turns: geocentric under `LAHIRI` (mean and true nodes) and the three star-anchored modes, topocentric (observer Chennai) with mean and true nodes, also from 2026-01-01; and, under geocentric settings, Mercury's and Venus's `eRate` samples against `speedLon(B) − speedLon(Su)` of `siderealPosition` at the same instant | line 6 geocentric: 8 784 calls without elongation, 10 026 with it (Me 19 turns, Ve 4), 9 405 at a new instant, 1 719 distinct instants, the same under all four modes; true nodes 10 980 and 12 222; line 7: 362 instants, 724 calls, under every mode. Topocentric: samples Mo 17 534, the others 4 385; mean nodes 48 229 calls without elongation (17 535 distinct instants), 67 013 with it (61 379 topocentric, 5 634 geocentric); true nodes 52 615 and 71 399 (65 765 + 5 634). From 2026-01-01: Mo 17 533, the others 4 384; mean nodes 48 221 and 67 004 (61 370 + 5 634), true nodes 52 606 and 71 389 (65 755 + 5 634). The `eRate` samples (1 098 each, step 1) equal r bit for bit: 0 differ |
| `$SCRATCH/advrev-irsky-ir3r2-craft/turns_bench.py` (pyswisseph, independent of the engine; IR3 review 2, run again in its fix) | §9.1 line 6: the sign changes of the geocentric r of Mercury and Venus (Lahiri) on the integer grid over line 6's window, from the bench's t₀ and from 2026-01-01 | both: grid of 1 098 instants, Me 19, Ve 4, 1 242 bisection calls, 10 026 in all |
| `$SCRATCH/advrev-irsky-ir3r2-astro/probe/topocalls.probe.ts`, `$SCRATCH/advrev-irsky-ir3r2-craft/probe/topocalls.probe.ts` (vitest, the engine; IR3 review 2; logs `topocalls.out`) | §9.2: line 6 under topocentric positions, the reviewers' own counts | the figures of `benchcalls.out` (67 004 and 71 389 from 2026-01-01; 48 229 and 67 013 at the bench's t₀) |
| `$SCRATCH/advrev-irsky-ir3r2-astro/xc-compare.log` (IR3 review 2: `oracle/dump.py` unsharded on `$SCRATCH/check-79123/cases.json`, against that run's `ts.json`, `oracle/compare.py --stats --require-match-pairs`) | §10 SU-15: the 100-case cross-check (seed 4242) with the `sense` leaf on both sides | OK: no mismatches; `series-ext.transit.elongation[*].sense.turns[*].t_jd` 16 leaves, largest difference 0 |
| `$SCRATCH/irsky-green/probe/benchcalls.probe.ts` (vitest, the engine, `siderealPosition` wrapped; Port-C green-up, the copy of `irsky-ir3r2fix/probe/benchcalls.probe.ts` run on the engine that carries SCOPE C29; log `benchcalls.out`) | §9.1 line 6, §9.2, §10 SU-C29: the same counts with `sense` on Mo, Ma, Me, Ju, Ve and Sa | geocentric line 6 unchanged under `LAHIRI` and the three star-anchored modes (10 026 calls, 9 405 at a new instant; turns Mo 0, Ma 0, Me 19, Ju 0, Ve 4, Sa 0); topocentric at the bench's t₀ 75 797 (61 379 topocentric, 14 418 geocentric) with mean nodes and 80 183 with true nodes; from 2026-01-01 75 788 and 80 173 |
| `$SCRATCH/check-22294/xcheck-compare.log` (`check.sh` with `XCHECK=100`, seed 4242; Port-C green-up, the engine's C29 side landed and the oracle's not yet) | §10 SU-C29: the 100-case cross-check | 400 mismatches, all on `series-ext.transit.elongation[*].sense` (`null` on the oracle's side against `{at_start, turns: []}` for Mo, Ma, Ju and Sa); every other `series-ext` leaf equal, the 16 `t_jd` leaves of Mercury's and Venus's turns at a difference of 0 |
| `$SCRATCH/irsky-r1fix-green/probe/benchcalls.probe.ts` (vitest, the engine, `siderealPosition` wrapped; Port-C green-up review 1 fix: the copy of `irsky-green/probe/benchcalls.probe.ts` run on the engine whose `sense` shares the geocentric Sun, with the geocentric Sun's calls and distinct instants added; log `benchcalls.out`) | §3.5, §9.1 line 6, §9.2, §9.3: the same counts after the Sun is shared, and a 120-year geocentric request of Me and Ve from 1950-01-01 | geocentric line 6 unchanged (10 026 calls, 9 405 at a new instant, under `LAHIRI` and the three star-anchored modes; the geocentric Sun at 1 719 instants, each once); topocentric line 6 at the bench's t₀ 70 307 calls (61 379 topocentric, 8 928 geocentric; the Sun 1 719 calls at 1 719 instants), 74 693 with true nodes; from 2026-01-01 70 298 and 74 683; 120 years: Me 757 and Ve 150 turns, the geocentric Sun at 68 311 instants, each once |
| `$SCRATCH/irsky-r1fix-green/prefix/evals.probe.ts` (vitest; `test/engine/series-evals.test.ts` run on `series-prefix.ts`, a scratch copy of `src/engine/series.ts` whose `sense` evaluates the geocentric Sun again for each body, as before Port-C green-up review 1; log `evals.out`) | §7.1 item 2: that the count tests of `sense` catch the unshared Sun | the two topocentric cases fail (256 geocentric calls against 5·n₁ = 160; 174 against 7·n₁ + 54 = 124); the other four pass |
| `$SCRATCH/irsky-r1fix-green/mapmem2.mjs` (Node 25, `--expose-gc`; log `mapmem2.out`) | §9.3: the heap held by a `Map` from 68 266 instants (43 831 integers, 24 435 fractions) to a double | 5.16 MB, 75.6 bytes per entry |
| `$SCRATCH/advrev-irsky-green-r1/probe/suncalls.probe.ts` (Port-C green-up review 1; log `suncalls.out`) | §9.2: the geocentric Sun calls of `sense` under topocentric settings, line 6 from 2026-01-01, before the fix | 7 209 Sun calls at 1 719 distinct instants (5 490 repeated); 75 788 calls in all |
| `$SCRATCH/irsky-r1fix-green/sweep.log` (`python -I oracle/variants/run.py oracle/variants/series.json --cases 5`, Port-C green-up review 1 fix, on the engine whose `sense` shares the geocentric Sun) | §8.2, §10 SU-C29: the series variant sweep before IR-SU-oracle's side of C29 | FAILED: 20 mismatches under each of the 9 patches, 180 in all, every one `series-ext.transit.elongation[*].sense` (`null` on the oracle's side against `{at_start, turns: []}` for Mo, Ma, Ju and Sa); no other leaf differs |
| `$SCRATCH/check-41561/xcheck-compare.log` (`check.sh` with `XCHECK=100`, seed 4242; Port-C green-up review 1 fix) | §3.5, §10 SU-C29: the 100-case cross-check on the engine whose `sense` shares the geocentric Sun | 400 mismatches, all on `series-ext.transit.elongation[*].sense` (as `check-22294`); every other `series-ext` leaf at a difference of 0, the 16 `turns[*].t_jd` leaves included |
| `$SCRATCH/check-65245/xcheck-compare.log` (`check.sh` with `XCHECK=100`, seed 4242; Port-C green-up review 2 fix) | §10 SU-C29, merge conditions: the 100-case cross-check, R28 and R29 not yet landed (`oracle/py/synodic.py:467` still `if body not in INFERIOR: return None`) | 400 mismatches, all on `series-ext.transit.elongation[*].sense` (as `check-41561`), and no other mismatch in the whole cross-check; every other `series-ext` leaf at a difference of 0, the 16 `turns[*].t_jd` leaves included |
| `$SCRATCH/irsky-r2fix-green/probe/ayan.probe.ts` (vitest, the engine, the native `sweph` binding wrapped before the engine imports it; Port-C green-up review 2 fix; log `ayan.out`) | §3.5, §9.2, §11: the `calc_ut` and `get_ayanamsa_ex_ut` calls of lines 6 and 7 at the bench's t₀ under `LAHIRI` and the three star-anchored modes, a first request (the memo emptied by a request under another star-anchored mode) and the same request again; in-process medians of 7 first requests of line 6 with `elongation` (`TRUE_CITRA` and `TRUE_PUSHYA` alternating, `LAHIRI` between them) | line 6 with `elongation`: 10 026 `calc_ut` under every mode; `get_ayanamsa_ex_ut` 5 157 first and 0 again under each star-anchored mode, 0 under `LAHIRI`; without `elongation` 8 784, and 3 294 then 0; line 7: 724 `calc_ut`, 1 086 then 0; medians `LAHIRI` 118.5 ms, `TRUE_CITRA` 117.8 ms, `TRUE_PUSHYA` 133.4 ms (load 15.6). The review's own probes agree (`$SCRATCH/advrev-irsky-green-r2/probe/ayan.out`, `$SCRATCH/irsky-r2adv/probe/a_calls2.out`) |
| `$SCRATCH/irsky-r2fix-green/probe/split.probe.ts` (vitest, the engine, `siderealPosition` wrapped; same fix; log `split.out`) | §9.3: the geocentric Sun's instants in a 120-year request of Me and Ve from 1950-01-01 (JD 2433282.5, `[S, S + 43 830 d)`), split into integers (the step-1 grid) and fractions (the bisections), geocentric and topocentric | both bases: 68 311 calls at 68 311 instants, 43 832 integers (2433282 … 2477113) and 24 479 fractions; turns Me 757, Ve 150, so 27 × 907 − 24 479 = 10 bisection instants shared. It replaces the split 43 831 / 24 480 that §9.3 gave before (the total was right); the review's own probe agrees (`$SCRATCH/irsky-r2adv/probe/c_map.out`) |
| `$SCRATCH/irsky-r2fix-green/mapmem3.mjs` (Node 25, `--expose-gc`, three runs; log `mapmem3.out`) | §9.3: `mapmem2.mjs` at the counts of `split.out`, 43 832 integers and 24 479 fractions | 68 311 entries, 5.16 MB, 75.6 bytes per entry, in each run |
| `$SCRATCH/irsky-w3r1fix/probe/memo120.probe.ts` (vitest, the engine, the native `sweph` binding wrapped; Port-C green-up wave 3 review 1 fix, AC's memo under ruling C55; log `memo120.out`, run `memo120.log`) | §9.2, §10 F5: a 120-year request from 1950-01-01, all nine, geocentric, `elongation`, under `TRUE_CITRA`, sent twice in a fresh process (the memo empty at the first) | 399 624 `calc_ut` at 68 311 instants; `get_ayanamsa_ex_ut` 204 933 first (3 × 68 311) and 0 again: AC's two tables of 2^16 instants hold all 68 311. The review's own run agrees (`$SCRATCH/adv-irsky-w3r1-cpc/probe/memo120.out`). The same probe before C55, with one table that emptied when full (`$SCRATCH/irsky-r2fix-green/probe/memo120.out`), gave 204 963 first and 204 933 again |
| `$SCRATCH/check-84857/xcheck-compare.log` (`check.sh` with `XCHECK=100`, seed 4242; Port-C green-up wave 3, R28 and R29 landed) | §10 SU-C29, R28, R29, merge conditions: the 100-case cross-check | no mismatch on `series-ext`: every leaf at a difference of 0 but PA1's `phase_k` (3.3e-16) and `phase_k_rate` (5.6e-17), within 1e-9; the 16 `sense.turns[*].t_jd` leaves at 0. The run's 31 mismatching key patterns are other packages' (`time-ext`, `special_lagnas`, `upagrahas`, `jaimini2-ext`, `panchanga2-ext`, `panchanga-cycle-ext.places[*].sunrises[*]`, `sensitivity-ext`, `sensitivity-window-ext`, `strength-ext`) |
| `$SCRATCH/irsky-w3/sweep.log` (`python -I oracle/variants/run.py oracle/variants/series.json --cases 5`; Port-C green-up wave 3, R28 and R29 landed) | §8.2, §10 SU-C29: the series variant sweep | OK under each of the 9 patches (5 cases each), no mismatch |
| `$SCRATCH/irsky-w4/sweep.log` (`python -I oracle/variants/run.py oracle/variants/series.json --cases 5 --out $SCRATCH/irsky-w4/sweep`; Port-C wave 4, 2026-12-14, on the tree as it then stood; asked by IR-SU) | §8.2, §10 SU-C29, merge conditions: the series variant sweep again | OK under each of the 9 patches (5 cases each), no mismatch; exit 0 |
| `$SCRATCH/irsky-w4fix/probe/edge.probe.ts` (vitest with `probe/vitest.config.mjs`: the engine, and the kit's interpolant for H; Port-C wave 4 review 1 fix; log `edge.out`) | §3.4 "The edge patches", §3.8, §7.1 item 3: \|H − P\| every 1/1024 d inside the edge patches of `[jdUtMin, jdUtMin + 2]` and `[jdUtMax − 2, jdUtMax]`, all nine, true nodes geocentric and topocentric (New Delhi) and mean nodes geocentric; and the true node, geocentric, for every `S` (`E`) on a 1/256-d lattice of the low (high) edge | the true node: geocentric 1.693e-4 (0.339 of M, at JD 2378496.6994 in the patch (2378496.548, 0.452, 2)) and 5.349e-5 (0.107), topocentric 7.533e-5 and 2.627e-5; the lattice's worst at `S = jdUtMin` (1.6933e-4) and at `E = jdUtMax` (5.3487e-5); every other series at most 0.146 of its `M_B` |
| `$SCRATCH/irsky-w4fix/probe/elong.probe.ts` (the same; log `elong.out`) | §3.4 "The edge patches": the elongations in the same edge patches, under the four bases | the true node's elongations 1.693e-4 and 5.347e-5 geocentric (0.338 and 0.107 of `M_Ra + M_Su`), 8.491e-5 and 3.946e-5 topocentric; every other at most 0.145 of its `maxErrorDeg` |
| `$SCRATCH/irsky-w4fix/probe/rate.probe.ts` (the same, the native `sweph` binding wrapped before the engine imports it; log `rate.out`) | §3.5, §10 F5: the rate of AC's memo computed twice at one instant in one GO4 request; §3.4: the true node's one-sided rate at the range ends, and the topocentric lattice of the edges | Su and Mo under `TRUE_CITRA` over `[2460676.5, 2460706.0]`, 31 instants: 93 ayanāṃśa calls from an empty memo, 123 when the previous table holds 15 of the instants without a rate and the current one is 5 short of full, the replies equal; the rate at `jdUtMin` −0.055368 against SE's −0.057874 °/d, at `jdUtMax` +0.024370 against +0.025111; the topocentric lattice's worst 7.5329e-5 at `S = jdUtMin` and 2.6270e-5 at `E = jdUtMax` |
| `$SCRATCH/irsky-w4-adv1/ra_edge_scan.py` (Port-C wave 4 review 1's; pyswisseph 2.10.03, independent of the engine, ΔT fixed to the engine's; log `ra_edge_scan.out`), and its `probe/adv.probe.ts` (log `ratetwice.out`) | §3.4, §3.5: the same two measurements, by the reviewer | 1.693e-4 at `S = 2378496.548` and 5.349e-5 at `E = 2597641.493`; 93 and 123 ayanāṃśa calls, the replies deep-equal |
