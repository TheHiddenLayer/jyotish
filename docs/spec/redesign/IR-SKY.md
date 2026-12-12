# IR-SKY: the transit and Sun–Moon series (GO4 + SU2, PA1) and the inclusive sign count (GO6 `houseFrom`, DA4 `lordRelation`)

Status: spec delta of Wave 2A package IR-SKY (phase 2A-1; `docs/plan/INSTRUMENTS-PORT.md` §1.3, §3.1, §3.4, §5.4
lines GO4, PA1, GO6 and DA4; `docs/plan/INSTRUMENTS.md` §5 GO4, PA1, GO6, DA4 and the consumers T1-01, T1-02, T1-03,
T1-05, T1-10), written 2026-12-10 before any code; revised 2026-12-11 after review round 1 (§3.4 figures, §3.9 new,
§6.1 tolerances and V-GO4-21, §7.1 items 3 and 6, §8.2, §9, §10 R2 and R12–R14, §12), and again after review round 2
(the provenance classes, §3.1 errors over IPC, §3.4 the topocentric Moon, §6.1 V-GO4-16 … 21, §6.2 V-PA1-10, §6.3
V-DA4-05, §7.1 items 3–5, §9, §10 R2, R15, R16 and the merge conditions, §11, §12). No unit spec under `docs/spec/`
owns these rules, so they live here.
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
  `swe_calc_ut(t, ipl, SEFLG_SWIEPH | SEFLG_SPEED | SEFLG_SIDEREAL [| SEFLG_TOPOCTR])`; a result without
  `SEFLG_SWIEPH` is `EPHEMERIS_ERROR` (no Moshier fallback); `lon = norm(xx[0])`, `lat = xx[1]` (nodes: `+0`),
  `dist = xx[2]` (AU), `speedLon = xx[3]`, `speedLat = xx[4]` (nodes: `+0`), and, after request R1 (§10),
  `speedDist = xx[5]` (AU/day). `ipl` for Rāhu is `SE_MEAN_NODE` or `SE_TRUE_NODE` by `s.core.nodes.type`; Ketu is
  `norm(lon_Ra + 180)` with Rāhu's speed and distance (AC §3.1).
- ΔT is SE's own, as for the chart; in the cross-check the case's fixed ΔT applies on both sides (§8).
- Error codes are `EngineErrorCode` values (`INVALID_INPUT`, `DATE_OUT_OF_RANGE`, `CANCELLED`, `EPHEMERIS_ERROR`).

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
| SE returns an error or a Moshier result | `EPHEMERIS_ERROR` (AC §1.3) |

- **Over IPC** the IC validator runs first (IC §6; `src/main/validate/engine.ts` `transitSeriesRequest` and
  `sunMoonSeriesRequest`) and refuses every row above except `EPHEMERIS_ERROR` with `INVALID_INPUT` (a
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

  Inside the range `t ± 0.125` and `hi − lo = 0.25` are exact. The reason: SE's `speedLon` of `SE_TRUE_NODE` is not the
  derivative of its longitude at isolated instants (COMPUTED, §10 F1: e.g. +0.128223 °/d at 2029-06-21 00:00 UT, for
  17.3 s, where the longitude falls at −0.00556 °/d), and under `SEFLG_TOPOCTR` it differs from the derivative by up to
  0.0052 °/d although the longitude is the geocentric one (T §2). With SE's speeds the true-node Hermite error reaches
  0.0188° at h = 1 d; with the central difference it is 1.29e-4° (§3.4).
- **Ketu**: from Rāhu's samples at the same instants: `lon = norm(lon_Ra + 180)`, `speed = speed_Ra` (AC §3.1).
  Rāhu's samples are computed whenever Ra or Ke is requested.

`BodySeries = { body: B, patches: [LonPatch …], maxErrorDeg: M_B }`, `LonPatch = { t0, stepDays, n, lon, speed }`.
`series` lists the requested bodies in CANON order (whatever the order of `bodies`).

### 3.3 Steps

| Basis | Mo | Su, Ma, Me, Ju, Ve, Sa, Ra, Ke |
|---|---|---|
| geocentric (`topocentric = false`) | 1 d | 1 d |
| topocentric | 1/16 d | 1/4 d |

The step does not depend on the ayanāṃśa or the node type. In the geocentric basis every body shares one grid, so the
Sun's samples serve every elongation series (§3.5) with no further evaluation.

### 3.4 Declared errors `maxErrorDeg`

`M_B` is a constant of (body, basis, node type), not a measurement of the request [IMPL, §11 D3]:

| Body | M_B geocentric | worst measured, geocentric: the engine's grid (other grid phases) | M_B topocentric | worst measured, topocentric: parallax + deflection |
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
engine's grids over the whole range 1800–2400, and of at least 1.4× over the other grid phases measured.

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
  the equator; six observers from the equator to 78.22° N, 20 000 random intervals each). The Moon's parallax term is
  largest where the Moon is nearest, which random intervals rarely reach: a scan of the 40 closest perigees of
  2000–2030 for equatorial observers at eight longitudes, every 1/1024 d over ±0.5 d, gives 1.186e-4 (JD 2451919.844,
  observer at 180° E on the equator; §12 `moontopo.py`), above the 1.15e-4 of the random intervals and 4.2 times
  below `M_Mo`.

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
whether or not it is in `bodies`.

`ElongationSeries = { body: B, patches: [ElongPatch …], maxErrorDeg: M_B + M_Su }` (the float sum of the two §3.4
constants of the same basis). Hermite is linear and the unwrap is consistent (no step turns 180°), so the interpolated
e is the interpolated `λ_B` minus the interpolated `λ_☉` at the same instants; its error is at most `M_B` plus the
Sun's error at B's step, which is at most `M_Su` because B's step is never longer than the Sun's (§3.3).

### 3.6 Turn per step

The largest `|rate|·stepDays` is the Moon's: 15.40 °/d × 1 d = 15.4° geocentric (T §3.1), and under 1.4° topocentric
(the topocentric Moon's speed reached 21.48 °/d at 180 000 random instants for three observers at low latitude,
COMPUTED; step 1/16); elongation rates are at most the Moon's longitude rate plus 1.02 °/d. All are far below the
kit's 180° (§2.4).

### 3.7 What the series is not

- It carries **no motion state**: the sign of a `speed` sample is not the chart's R flag (the true node's is a central
  difference; under topocentric the speeds include the parallax swing, T §2). Retrograde spans, stations and their
  dashes come from the ledger and GO1 (`transitSignSpans`), never from the series.
- It is **not a boundary source**: a value interpolated within `M_B` of a sign or nakṣatra boundary can classify
  differently from the chart at that instant. Sign and nakṣatra change instants come from the ledger and GO1.
- It draws; T1-05's transit triangle and T1-03's strands read it; nothing in it is a rule result.

### 3.8 Edge cases

| Case | Rule |
|---|---|
| Polar observer (topocentric) | No special case: SE's topocentric positions are defined at every latitude and the series has no rise or set. The measured topocentric errors include 60° N and Longyearbyen (78.22° N); they are smallest there (parallax in longitude shrinks with latitude). |
| Unknown birth time | The series does not read the birth instant; it is the same for every time of the birth day. T1-10 asks SU2 over `[U0, U1] = [unknownTime.window.start, unknownTime.window.end]` (IC §4) and reads each graha's day range of e by §3.9, from the interpolant, never from the samples alone: a birth day of about 24 h holds only the one or two samples of the geocentric grid (12:00 UT) that fall in it, in general at neither end, and the reply's other samples lie up to a day outside it. |
| DST, time zones | None: the request is in JD UT; civil-time windows are converted by the consumer. |
| Station | The speed samples go through zero; the cubic follows the turn (Mercury's loops are inside the measured errors). No sample or patch is placed at a station. |
| Retrograde re-entry into a sign | Nothing special: the series draws the longitude; the crossings are the ledger's (§3.7). |
| 0°/360° and ±180° | `lon` is in `[0, 360)`, `e` in `[−180, 180)`; a full Moon gives e next to −180 (e.g. −179.99715 just after it, §6.1 V-GO4-12). The interpolant unwraps by the nearest difference (§2.4); a day range across ±180° is unwrapped (§3.9). |
| Window shorter than a step | One uniform patch of two samples around it (§2.2). |
| Range ends | Edge patches (§2.1); the true node's central difference is one-sided there (§3.2). T1-03's "beyond ephemeris" label is the consumer's, from its clamp (§3.1). |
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
3. The day range is `[lo, hi] = [min vₖ − M, max vₖ + M]`. Its ends are unwrapped degrees (`lo < hi`, `hi − lo < 360`);
   a consumer printing an end prints `wrap180` of it.

The interpolant lies within M of the chart's e at every instant (§3.4, §3.5), so `[lo, hi]` contains e of the chart's
position function at every instant of the day: a range that covers the day (R-U), never a single value at a working
instant (R-K). Without the widening it could miss the true range by up to M at each end; without the extrema it misses a
turn of e inside the day (Mercury or Venus near greatest elongation, V-GO4-21b); from the samples alone it collapses to
one or two values at 12:00 UT, and the reply's samples outside the window overstate it (V-GO4-21a).

The **distance from the Sun** over the day (T1-10's graha inspector under `combustion.measure = 'longitude'`) is the
range of |e| over the same arc: its least value is 0 when the arc `[lo, hi]` contains a multiple of 360°, else the
smaller of `|wrap180(lo)|` and `|wrap180(hi)|`; its greatest is 180 when the arc contains an odd multiple of 180°, else
the larger of the two.

The rule is the consumer's arithmetic on the reply (a kit helper, request R12); the engine returns the series only.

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
  validator's `INVALID_INPUT`, as there), `EPHEMERIS_ERROR` as there.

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
2.9e-8°, phaseK 3.67e-8. The calendar ayanāṃśa shifts every sidereal longitude by a smooth function of time and
changes none of these figures materially. The turn per step is at most 15.4 × 0.25 + 1.02 × 0.25 < 4.2°.

Consequence for T1-01: an element boundary found on the interpolant (a crossing of `elong` by a multiple of 12° or 6°,
of `moonLon` or `yogaSum` by a multiple of 13°20′, of `sunLon` by a multiple of 30°) lies within
`2.2e-6° / (10.8 °/d) = 0.018 s` (the slowest elongation rate) of the crossing of the exact positions, inside the 1 s
INSTRUMENTS T1-01 allows against `dayPanchanga`; for the Sun within `3e-8 / 0.95 °/d < 0.01 s`.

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
  the first is the Moon's own sign, so `houseFrom(s, s) = 1`. The Sāḍe Sātī (DRIK-SS: Saturn in the Moon sign and the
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

| File | Today | After IR-SKY |
|---|---|---|
| `src/shared/astro/houseFrom.ts` | (new) | `houseFrom`, `lordRelation` (§5.1) |
| `src/engine/math.ts:138` | `countSigns(from, to) = mod(to − from, 12) + 1` (callers `dignity.ts:212`, `shadbala.ts:787`, `dasha/chara.ts:82`, `dasha/ashtottari.ts:190`, files IR-SKY does not own; each passes chart sign indices) | body `return houseFrom(to, from)`; name and callers unchanged |
| `src/engine/math.ts:153` | `houseOfSign(sign1, lagnaSign1)`, 1-based; no caller in `src`, its display §5.2 vectors in `test/core/math.test.ts:174–180` | body `return houseFrom(sign1 − 1, lagnaSign1 − 1)`; deleted after R9 (§10), its vectors being V-GO6-05 |
| `src/engine/functional.ts:30` | `export houseOfSign(s, L)`, used at `:37` and imported by `src/engine/bhavesha.ts:18` (IR-OV) | deleted after R3 (§10); `housesRuled` calls `houseFrom(s, L)` |
| `src/engine/yogas/facts.ts:149` | `export countFrom(xSign, rSign)`, used at `:179`, `:194` and in `catalog.ts:511` (IR-YO) | deleted after R4 (§10); `facts.ts` calls `houseFrom(x, r)` (same order) |
| `src/shared/astro/gochara.ts:36` | private `houseFrom(ref, sign)` (reference first), used at `:75`, `:91`, `:98` | deleted; imports GO6 and **swaps the arguments**: `houseFrom(signs[p], moon)`, `houseFrom(signs[q], moon)`, `houseFrom(signs[p], lagna)` |

The count copies in the engine are IR-SKY's (INSTRUMENTS-PORT §3.4); the import lines in `bhavesha.ts` and
`catalog.ts` belong to IR-OV and IR-YO (requests R3, R4). The renderer copies are requests R5 and R6.

---

## 6. External vectors

Every vector names its source and its provenance class (the labels at the head of this file). "H" is the interpolated
value (§2.4) of a series built by this spec's rule; "SE" the chart's position function at the same instant. Instants
printed in TT convert to UT with the engine's ΔT (`jd_ut = jd_tt − ΔT(jd_ut)`, iterated; ΔT ≈ 68.9 s in 2026).

### 6.1 GO4 and SU2

Series for V-GO4-01 … 10: geocentric, Lahiri, mean nodes, window `[2461038.0, 2461416.0)` (2025-12-28T12:00Z …
2027-01-10T12:00Z), h = 1 d. The PAC instants (0h TT ≈ 23:58:51 UT) fall at s ≈ 0.4992, the middle of an interval,
where the Hermite error is largest. Tolerance: `|H − PAC| ≤ M_B + 0.001°` (0.001° is E13A-X's tolerance for PAC values;
PAC − SE fit offsets are below 0.23″).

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
| V-GO4-16 | VAYA-RA-2025: Rāhu enters Kumbha (11 → 10) on 2025-05-18 at 2:04 PM, read as 14:04 UTC (JD 2460814.0861111). The page names no node type, ayanāṃśa or time zone; the mean node and UTC are identified by fit (COMPUTED, §12 `vaya.py`): the mean node (Lahiri) reaches 330° at 14:04:34 UT, the true node only on 2025-05-29 at 18:47:37 UT, and the minute read as IST (08:34 UT) leaves the mean node 0.012° from 330°, outside the tolerance. The tested value assumes Lahiri, which the page does not name. Series geocentric Lahiri mean nodes, window `[2460810.5, 2460820.5)`, patch `(2460810.0, 1, 12)`; s = 0.0861 between the samples 330.0045837 (−0.0529920 °/d) at JD 2460814.0 and 329.9515917 (−0.0529920 °/d) at 2460815.0 | `λ_Ra = 330°` within `3 min × 0.053 °/d = 1.1e-4°` + `M_Ra` | 330.0000205 | published (node type, ayanāṃśa and zone by fit) |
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
Tolerance for minute-printed instants: 60 s (rounding to the minute plus PAC/DRIK − SE offsets of up to 0.57 min, PC
§17.3).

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
| V-PA1-10 | `phaseKRate` at the V-PA1-09 instant (JD 2460682.4972222), worked below from COMPUTED positions and rates (§12 `vec3.py`) | — | 0.1139302 /day | derived (the §4.4 formula on COMPUTED inputs) |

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
   (INSTRUMENTS-PORT §5.4); elongation samples equal `signedDiff` and the rate difference exactly.
3. **Bound**: `maxErrorDeg ≤ 0.01` for every series returned; at 2 000 random instants (seed fixed) per body and basis,
   `|H − P(t)| ≤ maxErrorDeg` (circular), and for e likewise; plus the probes, each evaluated every 1/1024 d over
   ±2 d of its instant (an error peak falls near s = 1/3 of a step, between the points of a coarser probe):
   - geocentric, the worst superior conjunction of each body on the engine's grid `k·1 d` (§3.4, §12 `defl2.py`):
     Me JD 2593392.34, Ve 2581916.57, Ma 2477426.42, Ju 2499942.36, Sa 2539401.81; the probe finds at least 95% of the
     §12 figure (it is at the peak) and no more than `M_B`;
   - topocentric (New Delhi), the worst for the step 1/4 d (§12 `defl2.py`, `defl3.py`): Me 2576589.84 and
     2434871.50, Ve 2546302.61, Ma 2402551.95, Ju 2463232.86, Sa 2383620.91 and 2555654.69; no more than `M_B`;
   - topocentric, the Moon at the worst close perigee of §3.4 (JD 2451919.844, observer at 180° E on the equator;
     §12 `moontopo.py`), every 1/1024 d over ±0.5 d: the probe finds at least 95% of 1.186e-4 and more than the
     1.15e-4 of the random intervals, and no more than `M_Mo`;
   - the true-node outlier at JD 2462308.5, in both bases, with requests whose topocentric grid puts a sample on it.
4. **External**: V-GO4-01 … 21 (fixture `test/fixtures/external/IR-SKY.json`, written from §6 with sources and
   provenance); DE440 at all 28 fixture instants for Su … Sa (and the true node against `Ra_osc` within
   `M_Ra + 0.5″`), with the figures of the V-GO4-18 row reproduced; the VAYA fit of V-GO4-16 (the true node's crossing
   on 2025-05-29, the minute read as IST outside the tolerance); every vector's provenance is one of the classes at the
   head of this file, and each vector that carries COMPUTED values names them.
5. **Errors and cancellation**: each §3.1 row, for both channels, the window limit being the ledger's
   `TRANSIT_MAX_WINDOW_DAYS`; through main's handler (`src/main/handlers/engine.ts`, the IC validator first) a window
   past the range is `INVALID_INPUT` at `request.startJdUt` or `request.endJdUt`, never `DATE_OUT_OF_RANGE`, and a
   valid request answers `ok: true` with the engine's value; an aborted signal gives `CANCELLED`.
6. **Day range** (§3.9, V-GO4-21): the rule, written in the test from §3.9, on the engine's reply over each window, for
   all eight elongations: `[lo, hi]` contains the engine's own e at every minute of the day (1 441 instants, unwrapped
   from e(U0)), and `[lo + M, hi − M]` lies within the minute range ± M; the samples strictly inside the window are at
   most two and miss the day range by more than M (V-GO4-21a, Me); the candidates without the extremum miss the greatest
   e by more than M (V-GO4-21b, Me); the Moon's range is unwrapped across ±180.

PA1: the §4.3 identities at every sample (`phaseK` equals `moonPhase(…).illuminatedFraction` of the same positions, and
the chart's `bodies.Mo.phase` at the same instant under geocentric settings; INSTRUMENTS-PORT §5.4), the bounds at
2 000 random instants, `phaseKRate` against a central difference (≤ 1e-6 per day), V-PA1-01 … 10, the calendar basis
(BIRTH-01 settings give `calendarAyanamsa = 'LAHIRI'` and `topocentric = false`; two places give equal series).

### 7.2 Oracle (`oracle/tests/test_series.py`, pytest)

The same §6 vectors (V-GO4-12 … 15 at their own rates ė, V-GO4-21 by its own implementation of §3.9), computed by
`oracle/py/series.py` from this text, with its own implementation of §2.4; the bounds at 2 000 random instants per body
and basis; the probes of §7.1 item 3 (the same instants, every 1/1024 d over ±2 d); the phaseKRate check.

### 7.3 Count (`test/shared/houseFrom.test.ts`)

All 144 pairs against `((s − r) mod 12) + 1` written independently; the identities of §5.1; §6.3 (V-DA4-05: the three
printed pairs occur, and all 132 distinct pairs sum to 14); the domain errors; and the guard of the merge conditions
(§10): `facts.ts` exports `countFrom` exactly while `catalog.ts` imports it, and `math.ts` keeps `houseOfSign` exactly
while `test/core/math.test.ts` holds its vectors, with no other engine user. The migration's acceptance is the
existing suites unchanged and the 500-case cross-check at zero mismatches.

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
    elongation: [ { body, max_error_deg, patches: [ { t0_jd, step_days, n, e: [n], e_rate: [n] } ] } ]     // 8, CANON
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
  BIRTH-01); `TRUE_CITRA` with `calendarAyanamsa: 'chart'`; `USER` with its defaults. Acceptance: 0 mismatches.

### 8.3 Tolerances (`TOLERANCE(path)` hook in `oracle/py/series.py`)

| Leaves | Tolerance |
|---|---|
| elements of `lon`, `e`, `sun_lon`, `moon_lon`, `elong`, `yoga_sum` | 1e-6°, circular |
| elements of `speed`, `e_rate`, `sun_speed`, `moon_speed`, `elong_rate`, `yoga_rate` | 1e-6 °/d |
| elements of `phase_k`, `phase_k_rate` | 1e-9 |
| `start_jd`, `end_jd`, `t0_jd`, `step_days`, `max_error_deg`, `max_error_phase` | 1e-9 (the same float operations on both sides) |
| `n`, `body`, `ayanamsa`, `nodes`, `topocentric`, `calendar_ayanamsa`; list lengths | exact |

---

## 9. Bench budget

### 9.1 Lines (IC §14, p95 of host latency, 100 rounds, bench natal chart, default settings)

| Line | Request | Budget | Expected work | Measured by the bench (the judged evidence) |
|---|---|---|---|---|
| 6 | `transitSeries`, all nine, `[t₀, t₀ + 1095.75 d)`, `elongation: true` | ≤ 150 ms, judged on landing | one grid of 1 097–1 098 instants; SE evaluations: Su, Mo, Ma, Me, Ju, Ve, Sa, Ra = 8 × 1 098 = 8 784 (Ketu and the eight elongation series add none); SE alone 31 ms (COMPUTED: 8 776 geocentric `calc_ut` in 31 ms, 3.5 µs each, `sweph` in Node, Apple Silicon at load 2.5) | host p95 42.2 ms (p50 39.8 ms) = engine p50 38.7 ms (p95 41.1 ms) + overhead; reply 330 KB |
| 7 | `sunMoonSeries`, natal place, `[t₀ − 45 d, t₀ + 45 d)` | ≤ 150 ms, judged on landing | 361–362 instants × 2 = 724 evaluations | host p95 3.49 ms (p50 3.25 ms) = engine p50 2.89 ms (p95 2.99 ms) + overhead; reply 32 KB |

The bench run (§12 `bench.sh`, `bench1.txt`): Electron 45.6.1, Swiss Ephemeris 2.10.04, Apple M3 Pro, 11 cores,
load average 47.7–48.6 (the machine shared with other runs). In-process vitest timings of the same requests are not
evidence for these lines: they vary with the load and with vitest's own overhead (line 6 measured 84.9, 147.0 and
142.4 ms in three runs, §12).

### 9.2 Recorded, not judged

| Request | Work | Expected |
|---|---|---|
| Line 6 with true nodes | Rāhu's 1 098 evaluations become 3 × 1 098 true-node evaluations (the sample and its central difference, §3.2); in the engine a true-node evaluation costs about twice a mean-node one (COMPUTED, vitest: 18–22 against 10 µs, the machine at load 33) | Not benched. In-process vitest timings, which vary with the load (§12): 123.5, 206.5 and 168.7 ms in three runs, against 84.9, 147.0 and 142.4 ms with mean nodes in the same runs (26–60 ms more) |
| Line 6 under topocentric positions | Mo 17 533 instants, the Sun at the same instants (its own 4 384–4 385 are among them, §3.5), Ma, Me, Ju, Ve, Sa, Ra 4 384–4 385 each: 2 × 17 533 + 6 × 4 385 = about 61 400 evaluations at 15.8 µs (COMPUTED: topocentric `calc_ut` costs 4.5× geocentric) | About 1 s: over the 150 ms budget. Not benched. In-process vitest timing (one run under load, §12): 2.65 s, the engine's topocentric `siderealPosition` costing 42–44 µs against 5–7 µs geocentric (SE's own topocentric `calc_ut` is 5.4× its geocentric one, and setting the observer once instead of per call changes nothing measurable). T1-03 never asks for the Moon over more than 3 months; its default strands (Sa, Ju, Ra, Ke) over a 108-month fetch take about 39 400 evaluations (Sa, Ju, Ra, 13 150 each), about 1.6 s at that cost. No ruling covers this: SCOPE ruling 7 names only the 80-year ledger. Request R15 asks for one; until it lands, the figure is recorded here and S14 and S16 hold R-R's pending state for a GO4 series under topocentric positions (§10 R15) |
| 120-year window, all nine, geocentric | 43 830 instants × 8 | about 1.3–2 s, cancellable |

### 9.3 Memory

A geocentric 36-month reply carries 34 lists (a value and a rate for each of the 9 series and the 8 elongations) of
1 097–1 098 doubles: 37 332 doubles, 299 KB as doubles and 338 KB as the engine host's `v8.serialize` payload
(`engineThread.ts`; COMPUTED, §12). The largest possible reply (120 years, topocentric, all nine, elongation) holds 4.03 M samples (the
Moon's series and its elongation 701 281 each at 1/16 d, the other fifteen series and elongations 175 321 each at
1/4 d), 8.06 M doubles, 64.5 MB; the consumers never ask for it (T1-03 limits the Moon to 3-month windows), and the
request is cancellable. No refusal is added (§11 D6).

---

## 10. Requests and findings

| # | To | Request or finding |
|---|---|---|
| R1 | INT (owner of `src/engine/ephemeris.ts`) | Add `speedDistAu: number` to `RawEcliptic`, set to `at(data, 5)` (AU/day) in `siderealPositionNoSetup`; Ketu copies Rāhu's. Additive and behaviour-neutral. Needed by PA1 `phaseKRate` (§4.4) before IR-SKY's code lands. Applied. |
| F1 | INT, astro-core owner (finding; IR-SKY changes nothing) | SE's `SE_TRUE_NODE` `speedLon` is not the derivative of its longitude at isolated instants: COMPUTED 31 such instants on a 1/16-d grid 1800–2400, the largest deviation 0.334 °/d; at 2029-06-21 00:00 UT (JD 2462308.4999376 … 2462308.5001375, 17.3 s) it reads +0.128 °/d while the longitude falls at −0.0056 °/d, and the speed steps by 2.9e-4 °/d across that instant (the longitude by about 0.1″). The chart's `bodies.Ra.speedLon` and `bodies.Ke.speedLon` show it, and with `core.nodes.alwaysRetrograde = false` its R flag reads direct for those seconds. T §11 item 8 lists "the shortest 17 s at 2029-06-20/21 across the 00:00 sample, a tangency of the speed to zero": it is this outlier, not a tangency. |
| R2 | IK; the plan owner (`docs/plan/INSTRUMENTS-PORT.md`) | None to the kit. Consumer note for S10, S14 and S15: clamp `fetchWindow` to `ephemerisRange()` before asking. A window past the range that is not clamped is refused by the IC validator with `INVALID_INPUT` at `request.startJdUt` or `request.endJdUt`; `DATE_OUT_OF_RANGE` is the engine's code for direct callers only and never reaches the renderer (§3.1), so a consumer never branches on it; motion and boundaries come from the ledger and GO1, not the series (§3.7). S10's loupe takes its default sign, and with it the kakṣyā slot, at the view instant from the ledger / GO1 sign spans or the chart's position function, never from GO4: near a sign boundary the interpolant may fall in the other sign (Sa within `M_Sa` = 0.006° of a boundary at 0.13 °/d is up to about 66 min; measured 2.49e-3° near a conjunction, about 28 min). GO4 draws the triangles only. `INSTRUMENTS-PORT.md:1030–1032` (S10 Performance, "the loupe's default sign (the transiting graha's sign …) ← GO4 at the view instant") becomes "the transit triangles ← GO4 at the view instant; the loupe's default sign (the transiting graha's sign, INSTRUMENTS T1-05 Loupe) ← the ledger's sign span at the view instant (GO1)". |
| R3 | IR-OV | `src/engine/bhavesha.ts:18`: import `houseFrom` from `@shared/astro/houseFrom` instead of `houseOfSign` from `./functional`, and call `houseFrom(s, L)` (same argument order). Then IR-SKY deletes `functional.ts` `houseOfSign`. Applied by IR-OV; `houseOfSign` deleted at IR-SKY's landing. |
| R4 | IR-YO | `src/engine/yogas/catalog.ts:511`: `parivartanaClass(houseFrom(facts.sign[a], facts.lagnaSign), houseFrom(facts.sign[b], facts.lagnaSign))` (same argument order as `countFrom`), and drop `countFrom` from the import at `:41`. Then `facts.ts` `countFrom` is deleted (it has no other caller). Merge condition: the deletion lands in the same merge as R4; the guard in `test/shared/houseFrom.test.ts` fails while `countFrom` is exported without an importer, and while it is deleted with one. |
| R5 | S13 (and the owner of `components/planetFacts.ts`) | Renderer copies: `model/geometry.ts:25` `houseOfSign` (1-based) and **`components/planetFacts.ts:51` `houseFrom(from, to)`**, a fifth copy that INSTRUMENTS-PORT §1.3 does not list, with the **reference first**: migrating it to GO6 swaps the arguments at every call (`Inspector.tsx:1028, 1880, 1884, 1885`, `planetFacts.ts:545, 646`). |
| R6 | S18 | `model/dasha.ts:521` `signCount(a, b)` is `houseFrom(b, a)`; `DashaInspector.tsx:500–501` `n = signCount(sa, sb)`, `m = signCount(sb, sa)` become `const { bFromA: n, aFromB: m } = lordRelation(sa, sb)`. |
| R7 | INT | `series-ext` declares `core.ayanamsa.mode` in `VARIANTS`, which the frozen `oracle/tests/test_dump_registry.py` uses as its example of an unimplemented leaf; the same request is open for `sensitivity-ext` (`astro.PENDING_LEAVES`). |
| R8 | INT | Fold §8 into `docs/ARCHITECTURE.md` "Extension: series-ext" and the rest of this file into the unit specs in 2B. |
| R9 | INT (owner of `test/core/math.test.ts`) | Drop `houseOfSign` from the import at `test/core/math.test.ts:9` and the case "houseOfSign vectors" at `:174–180`; the same six vectors are V-GO6-05 in `test/shared/houseFrom.test.ts`. Then `math.ts` `houseOfSign` is deleted (no engine caller). Merge condition: the deletion lands in the same merge as R9, guarded as R4. |
| R10 | owner of `test/transits/gochara.test.ts` (E13a; INT) | The case "the shared module is DOM-safe: it imports only the shared types" (`:293–300`) allows only `'../types'`; after §5.4 `gochara.ts` also imports `'./houseFrom'`, itself pure and import-free (asserted in `test/shared/houseFrom.test.ts`). Line `:298` becomes `for (const f of from) expect(['../types', './houseFrom'], f).toContain(f)`. Merge condition: applied in the same merge as IR-SKY or before it; until then that case fails ("./houseFrom: expected './houseFrom' to be '../types'") and the vitest lane is red. |
| R11 | IC (owner of `test/integration/instrument-contracts.test.ts`) | `transitSeries` and `sunMoonSeries` answer from the engine once IR-SKY lands: the NOT_IMPLEMENTED cases at `:127` (in-process host), `:146` (`CHANNEL_HANDLERS` throws `NotImplementedError`) and `:393` (host A) iterate the channels not yet landed only; for these two, assert `ok: true` with the value `transitSeries(REQUESTS[n])` and `sunMoonSeries(REQUESTS[n])`. The browser-preview case (`:134`) is unchanged. Merge condition: applied in the same merge as IR-SKY or before it; until then the four cases for these two channels and the case "ENGINE_CHANNELS, CHANNEL_ROLE (interactive), CHANNEL_HANDLERS and EngineHost cover each name" fail. `test/engine/series.test.ts` asserts the landed behaviour through main's handler. |
| R12 | IK (owner of `src/renderer/src/instruments/kit/series.ts`) | A kit helper for the range of an angle channel over `[S, E]`, by §3.9 (candidates at S, E, the samples strictly inside and the interior extrema of each cubic piece; unwrapped from the value at S; widened by the series' declared error), returning `{ lo, hi }` in unwrapped degrees, null when `[S, E]` is not inside the series; and the \|e\| range of §3.9 from it. T1-10 (S16) reads the capsule ends, the motion table's From Sun range and the inspector's distance range from it. Test vectors: V-GO4-21a, b. Needed before S16 starts, so that T1-10 never computes the range from the samples. |
| R13 | IC (owner of `docs/spec/redesign/IC.md` and `src/shared/types/instruments.ts`) | `IC.md:153–154` and the same comment in `types/instruments.ts:45–46`: "its capsule spans the least to the greatest e (R-U)" becomes "its capsule spans the day range of e, IR-SKY §3.9: the range of the interpolant over the window, widened by `maxErrorDeg` (R-U)". Needed before S16 starts: until then the contract comment T1-10 builds from contradicts §3.9 (V-GO4-21a: Mercury's one sample inside the day misses its least e by 0.34°). |
| R14 | the plan owner (`docs/plan/INSTRUMENTS.md`, `docs/plan/INSTRUMENTS-PORT.md`) | Read "of the SU2 interpolant over" (IR-SKY §3.9) instead of "of the SU2 samples over" / "of the SU2 elongation samples over" / "over the SU2 samples in": `INSTRUMENTS.md:1638–1645` (T1-10 States: the capsule's ends, the motion table's From Sun, the inspector's \|e\| range), `INSTRUMENTS-PORT.md:1404` (S16 T-STATE: "each capsule spans the day range of e of IR-SKY §3.9 over `unknownTime.window` within 0.01°"), `:1439–1446` (S16 States), `:1471` (S16-A6: "the range [min, max] of \|e\| over the day by IR-SKY §3.9") and `:1937` (the same distance range). `IR-SU.md` §4 item 3 ("The capsule's e range is SU2's (IR-SKY), not SU1's") is unchanged: §3.9 is that range. Needed before S16 starts, as R13. |
| F2 | (observation) | `src/engine/math.ts` `signOfHouse` (1-based) has no caller either; it is not a count copy, so IR-SKY leaves it. |
| R15 | the orchestrator (owner of `docs/plan/SCOPE.md` rulings) | A ruling that names the topocentric series exception with its figures, as ruling 7 does for the ledger: GO4 under `core.positions.topocentric` exceeds the ≤ 150 ms of INSTRUMENTS-PORT §5.4 (line 6: 2.65 s in-process under vitest, about 61 400 topocentric evaluations; T1-03's default strands over its 108-month fetch: about 39 400 evaluations, about 1.6 s; §9.2). Proposed text: "GO4 `transitSeries` under topocentric positions is a slow request in R-R's sense (about 42 µs per topocentric evaluation: 2.65 s in-process for line 6's request, about 1.6 s for T1-03's default strands): prefetched on host B when a chart opens, cancellable; each GO4 series that waits on it holds R-R's fixed-size pending state, a named exception with this figure; the bench records it, not judged." Until the ruling, S14 (T1-03 strands) and S16 (T1-10 dots and capsules) treat a topocentric GO4 reply as such a pending series. No per-body grid brings the strands within 150 ms (§11 Open). |
| R16 | the oracle twin (owner of `oracle/tests/test_series.py`) | Follow the round-2 labels and probe: the docstring of `test_go4_de440` (`:498`) reads "independent ephemeris" for "published", and says its 0.266″ is over the three named cases and four bodies; the docstring at `:835` reads "V-DA4-05 derived from published (MC 6.31 pairs)"; and the probes of §7.2 gain the topocentric Moon at the close perigee of §3.4 (JD 2451919.844, observer 180° E on the equator, every 1/1024 d over ±0.5 d: at least 95% of 1.186e-4, at most `M_Mo`). No value changes. |

**Merge conditions.** IR-SKY merges green only with R10 and R11 applied in the same merge or before it. R4 and R9 each
land in the same merge as the deletion they enable (`countFrom`, `houseOfSign`); the guard in
`test/shared/houseFrom.test.ts` holds each copy to its last importer, so neither ships as dead code. R12, R13 and R14
land before S16 starts.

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
- Open: the topocentric cost (§9.2) waits on ruling R15. A per-body topocentric grid would cut it but not within
  150 ms, so the ruling is needed either way. Part of the cost buys no accuracy: under topocentric positions the nodes'
  longitude is the geocentric one (§12 `nodetopo.py`; the mean node's topocentric speed differs from its geocentric
  speed by at most 2.4e-6 °/d), so Rāhu's own series would meet the same `M_B` at 1 d. Only its elongation needs the
  Sun's 1/4-d instants, which would put the nodes' elongation on a grid of its own (against D4). With the nodes at 1 d,
  T1-03's default strands take about 29 600 evaluations (about 1.24 s); with Ju and Sa at 1/2 d as well, about 16 400
  (about 0.69 s), and `M_Ju`, `M_Sa` would have to be measured again (the deflection term at 1/2 d reaches 1.83e-3 and
  2.12e-3, §12 `defl.py`). Not taken in this wave: it changes the rule both implementations replicate and the
  cross-check, and it still leaves an exception.

---

## 12. COMPUTED evidence (scratch scripts, `$SCRATCH = <scratch>`)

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
| `$SCRATCH/irsky-r2fix/vaya.py` | the instants at which the mean and the true node (Lahiri) reach 330° in 2025, by bisection | mean node 2025-05-18 14:04:34 UT; true node 2025-05-29 18:47:37 UT (log `vaya.log`) |
| `$SCRATCH/irsky/phase.py` | PA1 channels at h = 1/8 … 1 and the analytic k̇, 40 000 random intervals | h = 1/4: Moon 2.19e-6, elong 2.18e-6, yogaSum 2.19e-6, Sun 2.9e-8, phaseK 3.67e-8; k̇ vs central difference 6.4e-7 /d |
| `$SCRATCH/irsky/spec_impl.py`, `vec_all.py`, `vec_pa1.py`, `vec2.py`, `vec3.py`, `grid.py` | an implementation of §2–§4 written from this text; the §6 vectors and §2.2 computed with it (`vec2.py`: V-GO4-16 and the inputs of V-GO4-19; `vec3.py`: the inputs and the working of V-PA1-10) | as tabled |
| `sweph` in Node (inline) | `calc_ut` cost | 3.5 µs geocentric, 5.3 µs true node, 15.8 µs topocentric |
| `$SCRATCH/irsky-ts/cost.probe.ts`, `topo.probe.ts` (vitest at landing; timings in-process, varying with the load) | the engine's `siderealPosition` and `transitSeries` cost; `calc_ut` with the observer set once and per call | `siderealPosition` Mo 5.4 µs, Sa 7.1 µs geocentric, 44.2 and 41.9 µs topocentric; 36 months, all nine, elongation: 84.9 ms geocentric, 123.5 ms true nodes, 2 652 ms topocentric; `sunMoonSeries` 90 d 7.5 ms; `calc_ut` Mo topocentric 95 µs with the observer set once and 90 µs set per call against 17.6 µs geocentric (the machine under load) |
| `$SCRATCH/irsky-ts/bench.sh` → `bench1.txt` (`npm run bench:host`: `scripts/bench-host.mjs` on the built `out/`, at landing) | IC §14 lines 6 and 7 through the engine hosts: host p50 and p95, engine p50 and p95, the reply's size | line 6: host p95 42.2 ms, p50 39.8 ms, engine p50 38.7 ms, 330 KB; line 7: host p95 3.49 ms, p50 3.25 ms, engine p50 2.89 ms, 32 KB; Electron 45.6.1, SE 2.10.04, Apple M3 Pro, 11 cores, load average 47.7–48.6 |
| `$SCRATCH/irsky-r2fix/probe/de440.probe.ts` (vitest, the engine) | V-GO4-18: `H + trueAyanamsaUt − DE440` at the 28 instants of `test/fixtures/jpl-de440.json`, split into `H − P` and `P − DE440`; the engine's ΔT there | largest 0.538″ (Ju, r000; `H − P` −0.551″); Mo 0.423″ (r180); true node 0.090″ (ref-1950); `P − DE440` at most 0.014″; over the three named cases 0.063″ (Mo, ref-2000); ΔT at r050: engine 86.578 s, pyswisseph 2.10.03 86.118 s |
