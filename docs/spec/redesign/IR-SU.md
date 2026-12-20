# IR-SU: the synodic cycle (SU1) and the combustion orbs (SU3)

Status: spec delta of package IR-SU (INSTRUMENTS-PORT §5.3, §5.4; phase 2A-1), written before the code it describes.
It fixes the rules of request SU1 `synodicCycle` and field SU3 `CombustionInfo.orbs`, the use of SU1 over the birth day
under an unknown birth time (R-U), the final `SynodicEvent.kind` enum (IC §18.10), the `synodic-ext` cross-check
section, the SU3 field of `graha-ext`, the variant sweeps and the bench budget. The consumer is S16, the Sūryāntara Dial
(INSTRUMENTS T1-10, INSTRUMENTS-PORT §6.8). No unit spec owns a synodic-cycle section, so this file is the spec (IC
§18.13: INT later folds it into astro-core §7 and ARCHITECTURE, and its §8.2 into vargas §1.5.5, Request 11). Where
this file and astro-core §7.1–§7.2 or transits §2–§3 seem to differ, those sections stand and this file is wrong:
report it.

| What | File (IR-SU's under INSTRUMENTS-PORT §3.3, §3.4) |
|---|---|
| SU1 engine entry and rules | `src/engine/synodic.ts` (`synodicCycle`) |
| SU1 dump unit | `src/engine/dumpExt/synodic.ts` (`synodicExtDump`) |
| SU3 field and the orb function SU1 shares | `src/engine/dignity.ts` (`combustionOrbs`, `computeDignity`) |
| SU3 dump field | `src/engine/dumpExt/graha.ts` (`combustionOrbs`) |
| SU2's leg sense of SU1's six grahas (§4.1, SCOPE C3 and C29) | `src/engine/synodic.ts` (`legSense`), called from the SU2 block of `src/engine/series.ts` (IR-SKY's file); the field `ElongationSeries.sense` (IC §2, IR-SKY §3.5); its dump leaf is `series-ext`'s (§8.4; IR-SKY's `src/engine/dumpExt/series.ts`, which IR-SU edits under SCOPE C30) |
| Oracle | `oracle/py/synodic.py` (`synodic_cycle`, `synodic_ext`, `TOLERANCE`, `VARIANTS`); `oracle/py/dignity.py` (`combustion_orbs`, `graha_ext`, the orb leaves); `oracle/py/series.py` (the `sense` of `transit_series` and of `series_ext`, §4.1, §8.4) |
| Variant sweeps | `oracle/variants/synodic.json`, `oracle/variants/synodic-frame.json` |
| Tests | `test/instruments/synodic.test.ts`, `test/instruments/synodic-vectors.test.ts`, `test/dignity/combustion-orbs.test.ts`; `oracle/tests/test_synodic.py`, `oracle/tests/test_combustion_orbs.py`; external records `test/fixtures/external/IR-SU.json` |

## 0. Conventions, citation keys, notation

### 0.1 Citation keys

| Key | Source |
|---|---|
| SS | Sūrya Siddhānta, tr. E. Burgess (1860), read at swaveda.com (chapters 2, 9, 10). Cited by chapter and verse. |
| BPHS-S | Bṛhat Parāśara Horā Śāstra, tr. R. Santhanam, ch. 7 vv. 28–29 with notes (as cited in astro-core §7.2). |
| NAO-PH | National Astronomical Observatory of Japan (NAO), Koyomi Station, "Celestial Phenomena in 2026", `https://eco.mtk.nao.ac.jp/cgi-bin/koyomi/cande/phenomena_fy_en.cgi?year=2026`, read 2026-12-10. Times in JST (UT+9), to the minute; the page does not say whether the minute is rounded or truncated (§7.1 infers rounding from the instants). |
| NAO-MP | NAO Koyomi Station, moon phases 2026, `https://eco.mtk.nao.ac.jp/cgi-bin/koyomi/cande/phenomena_p_en.cgi?year=2026`, read 2026-12-10. JST, to the minute; rounding inferred from the instants, as for NAO-PH (§7.1), not stated by the page. |
| NAO-FAQ | NAO Koyomi Station, FAQ on phenomena, `https://eco.mtk.nao.ac.jp/koyomi/faq/phenomena.html.en`, read 2026-12-10: conjunction and opposition are defined in ecliptic longitude; greatest elongation is the greatest angular distance from the Sun; stationary points are defined in right ascension. |
| AM-COMB | Astromitra, "Combust planets", `https://www.astromitra.com/transit/combust-planets.php`, read 2026-12-10. States the orbs Ju 11, Ve 10 (8 retrograde), Sa 15, Ma 17, Me 14 (12 retrograde), "Sidereal, Lahiri", IST, to the minute; truncation is inferred from the instants (§7.4), not stated by the page. |
| VM-COMB | Vedicmarga, Venus combust 2026, `https://vedicmarga.com/transit/venus/combust/2026/`, read 2026-12-10. Nepal time (UT+5:45). Corroboration only. |
| DRIK-ASTA | Drik Panchang, Śukra asta 2025, `https://www.drikpanchang.com/planet/asta/shukra-asta-date-time.html?year=2025`, read 2026-12-10. New Delhi; the page says its timings are calculated for the observer's location. Contrast only (§7.7). |
| PAC-NL26 | Positional Astronomy Centre (IMD Kolkata), daily nirayana longitudes for 2026 at 0h TT, the tables E13a read (SHA-256 in `test/fixtures/external/E13a.json`; transits §11.1). |
| E13A-X | `test/fixtures/external/E13a.json` (transits §10): the PAC-NL26 and VAYA station vectors. |

### 0.2 Notation

- P is the graha asked for; Su is the Sun. JD UT throughout; a grid point is an integer JD UT (12:00 UT).
- `signedDiff(a, b) = norm(a − b + 180) − 180`, in [−180, 180) (astro-core §1.4).
- `pos(t, B)` is the chart's position function: `siderealPosition(t, B, settings, geo)` in the engine and
  `astro.body_position(t, B, topo)` in the oracle, giving the sidereal longitude λ and its speed. It is topocentric when
  `core.positions.topocentric` is on, with the chart's observer `geo = placeGeo(input.place)` (the observer of
  `transitLedgerForChart`); otherwise geocentric.
- `vgeo(t, B)` is the speed of the same call without the topocentric flag (transits §2). Under geocentric settings it
  is the speed of `pos(t, B)` itself.
- **Elongation** `e(t) = signedDiff(λ_P(t), λ_Su(t))`, both from `pos`: positive when P is east of the Sun (an evening
  graha), negative when west (a morning graha).
- **Elongation rate** `r(t) = vgeo(t, P) − vgeo(t, Su)`, in °/day.
- `refine(pred, a, b)` is the reference bisection of transits §3.5, used for **every** SU1 instant:
  ```
  pa = pred(a)
  while (b − a) > 1 ms:  m = (a + b)/2;  if pred(m) == pa: a = m  else: b = m
  return b                                   // pred(b) is the value pred had at the bracket's right end
  ```
  1 ms = 1/86 400 000 d. No guided or secant refine is allowed anywhere in SU1: the brackets are fixed (§2.2), so two
  implementations evaluate the same instants and agree to within the ephemeris noise.

### 0.3 Frames

- **e is frame-independent between tropical and sidereal.** SE subtracts one value, evaluated at t, from both
  longitudes (the ayanāṃśa plus the nutation in longitude: SE's sidereal frame has no nutation), so e is the same in
  both frames up to rounding, 1.4e-13° over 2026–2027 (COMPUTED, pyswisseph 2.10.03; no ayanāṃśa of the app uses the
  SE projection bits `SE_SIDBIT_ECL_T0` or `SE_SIDBIT_SSY_PLANE`). Conjunctions, oppositions and the combustion test
  therefore match a tropical almanac. r is not, for two separate reasons (COMPUTED, pyswisseph 2.10.03, Lahiri):
  - SE's speeds are not exactly the derivatives of SE's positions, so a zero of SU1's (sidereal) r, a greatest
    elongation (§2.2 item 3), lies within about 8 s (Venus) and 2 s (Mercury) of the extremum of e computed from
    positions (over 2020–2030 at most 7.2 s and 1.6 s).
  - SE's sidereal speeds are not its tropical speeds less one common rate, so r differs between the frames: by up to
    2.2e-6 °/d for Venus and 1.2e-6 °/d for Mercury over 2026–2027, at instants away from any greatest elongation
    (Venus's largest at 2026-10-27, near its inferior conjunction), and by at most 6.5e-7 °/d at the eight greatest
    elongations of §7.3. So the instants of §7.3 (2026-02 to 2027-01) differ between the frames by up to 4 s
    (2.2 s in 2026; 4.9 s over 2020–2030). e at the instants compared differs by less than 1e-10°, nothing visible.
- **Stations are not frame-independent.** A station is a zero of P's own sidereal speed, which differs from the
  tropical speed by the rate of that common value: the precession rate plus the nutation rate (6.95e-5 °/d at
  2026-07-26 19h UT, against 3.82e-5 °/d of ayanāṃśa rate; COMPUTED). The instants differ by that rate over dv/dt.
  The nutation rate (−4.4e-5 to +6.8e-5 °/d over 1990–2049, sampled daily) can cancel the precession rate or add
  nearly twice it, so the difference ranges widely (COMPUTED, pyswisseph 2.10.03, Lahiri, geocentric, zeros of SE's
  sidereal and tropical speeds, 1990–2049): 3 to 85 s for Mercury in 2026 (at most 107 s), and up to about 76 min for
  Saturn (59 min at both of its 2026 stations), near zero where the nutation rate cancels the precession rate (8.6 s
  at the least for Saturn; transits §2, §11.3 question 1). Station vectors are therefore sidereal (PAC-NL26), never
  tropical.
- **Which frame each SU1 quantity uses.** e, λ, the conjunctions, the oppositions and the combustion test use the chart
  frame: topocentric when the setting is on, as the chart's `dignity.combustion` does. The motion (vakra) and the
  greatest elongations use the geocentric speeds, because the parallax swings a topocentric speed through zero several
  times a day near a station (transits §2, §3.1) and through a greatest elongation in the same way. This is the
  ledger's rule: positions topocentric, motion geocentric.

## 1. SU1 inputs, refusals, errors and cancellation

Entry (IC §7.2): `synodicCycle(req: SynodicCycleRequest, opts?: { signal?: CancelSignal }): SynodicCycle`, synchronous.

- **What SU1 reads.** `req.settings`, `req.body`, `req.jdUt`, and `req.input.place` (only when
  `core.positions.topocentric` is on). It never reads the birth date, the birth time, `timeKnown` or any other input
  field, and it never computes the chart. Hence the same reply for a known and an unknown birth time (§4).
- **Settings.** The entry asserts the calc settings as `computeChart` does (`assertCalcSettings`: INVALID_SETTINGS).
- **Bodies.** P ∈ {Mo, Ma, Me, Ju, Ve, Sa}. The IPC validator accepts any `PlanetId` (IC §6). The entry refuses Su, Ra
  and Ke with INVALID_INPUT, as IC §6 allows: `The synodic cycle is defined for the Moon, Mars, Mercury, Jupiter, Venus
  and Saturn, not for <id>`. The Sun has no elongation from itself; the nodes are never combust (astro-core §7.2) and
  the dial draws no track for them (T1-10).
- **Instant.** A `jdUt` that is not finite fails with INVALID_INPUT: `The synodic cycle needs a finite instant`.
- **Range.** SU1 evaluates grid points only inside `ephemerisRange()` (astro-core §1.3.1; for the bundled files
  [2378496.548, 2597641.493], so grid points 2378497 … 2597641). If the cycle containing `jdUt` needs a grid point
  outside it (§2.3), the request fails with DATE_OUT_OF_RANGE: `The synodic cycle of <id> at JD_UT <jdUt> reaches
  beyond the ephemeris range JD_UT <min>..<max>`. A cycle is at most 803.6 days long (Mars, §2.11), so this happens
  only within about 2.2 years of the range ends. It does happen for birth dates the app accepts (`CIVIL_DATE_MIN`
  1800-02-01 … `CIVIL_DATE_MAX` 2399-11-30, `src/shared/constants/time.ts`). The served instants of a body run from the
  first start-kind conjunction SU1 finds inside the range up to (not including) the last one; COMPUTED with the engine
  and, independently, with pyswisseph 2.10.03 (the two agree within 0.3 s: their ΔT differs by 0.1 to 0.3 s in 1800
  and not at all in 2399), in UT rounded to the minute (so each printed instant is within 30 s of the conjunction; Ma's
  last, 21:26:25.4, comes closest to that limit, 4.6 s inside it):

  | Body | Served from | Served until |
  |---|---|---|
  | Mo | 1800-01-25 03:21 | 2399-12-27 23:54 |
  | Ma | 1801-10-23 12:53 | 2399-09-30 21:26 |
  | Me | 1800-03-04 19:40 | 2399-10-02 23:09 |
  | Ju | 1800-07-05 12:56 | 2398-12-14 14:32 |
  | Ve | 1800-08-05 08:52 | 2398-07-10 10:00 |
  | Sa | 1800-08-06 15:08 | 2399-12-18 02:20 |

  So the Moon is served on every accepted date, and a chart of 1800-06-01 has no cycle for Ma, Ju, Ve and Sa, one of
  2399-06-01 none for Ju and Ve. The dial's state for a refused cycle is **Request 14**. The refusal carries no data
  (SCOPE C3): the sense of the graha's leg there comes with SU2's elongation series (§4.1; SCOPE C29 for the Moon,
  Mars, Jupiter and Saturn).
- **Cancellation.** `opts.signal` is polled before the first evaluation and then every `CANCEL_CHECK_EVALS` (1000)
  position evaluations, as the ledger does (transits §1.4). A raised signal gives CANCELLED.
- **INTERNAL.** Thrown in exactly two cases, each a broken structural assumption that the survey of §2.11 never met:
  an opposition of Mercury or Venus (§2.2 item 1), and a Mercury or Venus cycle without exactly one `maxElongEast`
  before one `maxElongWest` (§2.6). Nothing else is checked at run time: the alternations of §2.7 hold by construction.

## 2. SU1 rules

### 2.1 Predicates

| Name | Definition | Bodies |
|---|---|---|
| `east(t)` | `e(t) ≥ 0` | all six |
| `retro(t)` | `vgeo(t, P) < 0` (a speed of exactly 0 is direct, astro-core §7.1) | Ma, Me, Ju, Ve, Sa; the Moon is never retrograde |
| `rising(t)` | `r(t) > 0` | Me, Ve; all six for SU2's `sense` (§4.1) |
| `C_o(t)` | `abs(e(t)) < o` (strict, astro-core §7.2), for an orb o | all six, under `core.combustion.measure = 'longitude'` |

### 2.2 The grid and the events found on it

The grid is every integer JD UT k, with grid intervals `I_k = [k, k+1]`, the same for every body, request and setting.
On each grid interval the scan finds these events, independently of one another:

1. **Conjunction or opposition**, when `east(k) ≠ east(k+1)`: `t = refine(east, k, k+1)`.
   - If `abs(e(k)) < 90` it is a conjunction. For Me and Ve it is `conjSup` when `east(k+1)` is true (e rises through
     0: P moves east faster than the Sun, the superior conjunction) and `conjInf` otherwise. For Mo, Ma, Ju and Sa it is
     `conj`.
   - Otherwise it is an `opposition` (e passes ±180). For Me or Ve this is INTERNAL (their |e| stays below 47.3°).
   - The 90° test is sound because |e| changes by at most 14.39° per day (the Moon; §2.11), so a bracket of a
     conjunction has |e| < 15 at both ends and a bracket of an opposition has |e| > 165.
2. **Station** (P ≠ Mo), when `retro(k) ≠ retro(k+1)`: `t = refine(retro, k, k+1)`; `stationRetro` when `retro(k+1)`,
   else `stationDirect`. This is transits §3.3 on the same predicate: on a ledger window whose t0 is an integer JD
   (so that its grid is this grid), the ledger's stations and SU1's are bit-identical.
3. **Greatest elongation in longitude** (Me, Ve), when `rising(k) ≠ rising(k+1)`: `t = refine(rising, k, k+1)`;
   `maxElongEast` when `rising(k)` (r turns from + to −, a maximum of e), else `maxElongWest`. [CONVENTION: the
   extremum of e in ecliptic longitude, the quantity the dial plots; almanacs (NAO-FAQ) tabulate the greatest
   angular distance instead, which differs by hours (§7.7). SU1 takes it as the zero of r, the difference of SE's
   sidereal speeds, which lies within about 8 s (Venus) and 2 s (Mercury) of the extremum of e computed from positions,
   where e differs by less than 1e-10° (§0.3).]

Each grid interval holds at most one event of each of the three kinds: the shortest motion run is 19.75 days (transits
§3.1), and every cycle has exactly one maximum and one minimum of e for Me and Ve (§2.11).

### 2.3 The canonical event set and its invariance

The events of §2.2 over the whole grid form one fixed set for a body and settings, whatever the request instant. The
**start kind** is `conjSup` for Me and Ve and `conj` for Mo, Ma, Ju and Sa.

- `start` = the latest start-kind conjunction instant `c ≤ jdUt`; `end` = the earliest start-kind conjunction instant
  `c > jdUt`. So `jdUt ∈ [start, end)`, the half-open span of IC §2. A request exactly at a conjunction gets the cycle
  that begins there.
- `K` = the left grid point of the interval in which `start` was found (`start ∈ (K, K+1]`).
- An implementation scans grid intervals backwards from `floor(jdUt)` until it finds the start conjunction and forwards
  until it finds `end`, then works on the grid intervals from K to the interval holding `end`. Every evaluated grid
  point must lie in the ephemeris range (§1).
- **Invariance.** Every instant of the reply comes from a bisection on a fixed bracket, so any two requests with
  `jdUt` in the same `[start, end)` return the same reply, `legAt` aside, bit for bit.

### 2.4 Combustion: `asta` and `udaya`

`asta` is the instant P enters combustion and `udaya` the instant it leaves, under astro-core §7.2's rule with the
longitude measure: the SS heliacal distances applied to |e|. They are not observed heliacal settings and risings
(DRIK-ASTA computes those; §7.7).

1. **Orb per motion.** The orb o for a motion is `orbs.retrograde` when the motion is retrograde and `orbs.direct`
   when it is direct, with `orbs = combustionOrbs(P, settings)` (§3, the SU3 function). So: Saturn `saturnOrb` either
   way; the Moon its direct orb; the others `core.combustion.orbs.<P>`, the R column only when `useRetrogradeOrbs` is
   on.
2. **Sub-intervals.** Cut `[start, end]` at every grid point inside it and at every event of §2.2 inside it. Each piece
   `[a, b]` with `a < b` lies in one grid interval `I_k`. Its motion is `retro(k)` if `I_k` holds no station or
   `b ≤ s`, and `retro(k+1)` if `a ≥ s`, where s is the station in `I_k`. Its orb o follows from the motion (item 1).
   On a piece o is constant and, under geocentric settings, |e| is monotonic (e is monotonic between the zeros of r,
   and the cuts at conjunctions and oppositions are |e|'s other turning points), so `C_o` changes at most once. Under
   topocentric settings the parallax can break this near a greatest elongation only (§5).
3. **Flips.** For each piece in time order, when `C_o(a) ≠ C_o(b)`: `t = refine(C_o, a, b)`, emitted as `asta` when
   `C_o(b)` is true and `udaya` otherwise.
4. **Orb switch at a station.** At each station s in the cycle, with orbs o1 (the motion before s) and o2 (after):
   when `C_o1(s) ≠ C_o2(s)`, emit at s exactly an `asta` when `C_o2(s)` is true, else an `udaya`. Both use the one
   value e(s). With the default orbs this never happens: Mercury stations at |e| ≥ 14.55° (above both its orbs) and
   Venus at |e| ≥ 28.32° (§2.11).
5. **Orb 0** means never combust (`abs(e) < 0` is never true): no asta or udaya events and no asta arcs.
6. **Under `core.combustion.measure = 'kalamsha'`** the chart measures the distance in oblique ascension, with a side
   switch at the meridian (astro-core §7.2; `combustion` in `src/engine/ephemeris.ts`). That distance depends on the
   hour angle and is not a function of e. SU1 then emits **no** asta or udaya events and **no** asta arcs; every other
   event, the legs and the vakra arcs are unchanged. The C state is the chart's (T1-10: the asta arc is not drawn).
7. **Initial and final state.** `C(start)` is `C_o(start)` with the orb of the first piece, and `C(end)` is `C_o(end)`
   with the orb of the last. With any orb above 1.7e-7° the cycle starts and ends combust, since `abs(e(start))` is
   below `abs(r)·1 ms`: 1.7e-7° for the Moon (r ≤ 14.39 °/d), below 3e-8° for the others.

### 2.5 The event list

- `events` holds every event of §2.2 and §2.4 with `start ≤ jdUt < end`, so the start conjunction is the first event and
  the closing conjunction (the next cycle's first) is absent.
- **Order.** By `jdUt`. At equal instants, in this order: a flip found on the piece ending at that instant (§2.4 item
  3); a conjunction or opposition; a greatest elongation; a station; the station's orb switch (§2.4 item 4). A tie
  needs a flip within 1 ms of another event, so it is rare, but the order is fixed so that both sides agree.
- **Fields.** `jdUt` = the refined instant; `e` = e(jdUt) and `lon` = λ_P(jdUt), both in the chart frame. An asta or
  udaya has `abs(e)` equal to its orb, a conjunction has e equal to 0 and an opposition has `abs(e)` equal to 180, each
  to within `abs(r)·1 ms` with r at the event (at most 1.7e-7°, the Moon). `refine` returns the bracket's right end, so
  e lies on the side `east` has there: e ≥ 0 at a `conjSup` and at the Moon's `conj`, e < 0 at a `conjInf` and at the
  `conj` of Ma, Ju and Sa (e falls through 0), e near −180 at the Moon's `opposition` (e rises through +180 and wraps)
  and near +180 at the `opposition` of Ma, Ju and Sa (e falls through −180 and wraps).
- **Id.** `` `${P}.${K}.${kind}.${n}` ``, n = the number of earlier events of the same kind in the list (0-based), K
  as in §2.3. Example: `Me.2461062.asta.1`. Unique across replies (K names the cycle) and stable for every request
  instant in the cycle.
- **Kinds per body.** Mo: `conj`, `opposition`, `asta`, `udaya`. Ma, Ju, Sa: `conj`, `stationRetro`, `opposition`,
  `stationDirect`, `asta`, `udaya`. Me, Ve: `conjSup`, `maxElongEast`, `stationRetro`, `conjInf`, `stationDirect`,
  `maxElongWest`, `asta`, `udaya`.

### 2.6 Legs

- **Me and Ve.** The cycle must hold exactly one `maxElongEast` at g_E and then one `maxElongWest` at g_W, with
  `start < g_E < g_W < end`; anything else is INTERNAL. The legs are
  `far [start, g_E)` sense `east`, `near [g_E, g_W)` sense `west`, `far [g_W, end)` sense `east`. They are named by the
  conjunction they pass (R15): the far legs hold the superior conjunctions at their outer ends; the near leg holds the
  inferior one. The sense is the sign of r on the leg.
- **Mo, Ma, Ju, Sa.** One leg `[start, end)` with `leg: null` (**Request 1**): there is only one kind of conjunction, so
  neither name applies (Mars at opposition is nearer to the Earth than the Sun). Sense `east` for the Moon (r > 0
  always) and `west` for Ma, Ju and Sa (r < 0 always; §2.11).
- `e0 = e(t0)`, `e1 = e(t1)`, and `sweep = e1 − e0 + 360·n·σ`, where σ = +1 for `east` and −1 for `west`, and n is the
  number of `opposition` events in `[t0, t1)`. The sweep is the signed angle e turns through: about +360 for a
  lunation, about −360 for a Ma, Ju or Sa cycle; for Me and Ve the three sweeps add up to e(end) − e(start), about 0.
- The legs tile `[start, end)`: the first `t0` is `start`, the last `t1` is `end`, and each `t1` equals the next `t0`
  bit for bit.
- `legAt` = the `leg` of the leg with `t0 ≤ jdUt < t1`: `'far'` or `'near'` for Me and Ve, `null` for the others
  (**Request 1**).

### 2.7 Arcs

- **asta arcs.** The maximal spans in `[start, end)` where C holds (§2.4): each begins at `start` (when `C(start)`) or
  at an `asta` event, and ends at the next `udaya` event or at `end`.
- **vakra arcs.** The maximal spans in `[start, end)` of retrograde motion: each begins at a `stationRetro` (or at
  `start` if the first piece is retrograde) and ends at the next `stationDirect` (or at `end`). For Ma–Sa this is the
  dial's "between the two stations' e". The survey found every vakra span inside its cycle (§2.11), so vakra arcs are
  never clipped there; the rule is general all the same.
- **Pairing.** An arc opens at an opening event (`asta`, `stationRetro`) and closes at the next closing event (`udaya`,
  `stationDirect`). The events alternate by construction, so no check is made at run time (§1): the asta and udaya
  events alternate from C(start), because two pieces of §2.4 item 2 that meet at an instant read C there with the same
  orb unless a station lies there, where item 4 emits the change; and `stationRetro` and `stationDirect` alternate from
  the motion of the first piece, because the motion of the pieces changes only at a station (§2.2 item 2).
- **Clipping.** `clipStart` is true exactly when the arc begins at `start` because its span began before the cycle;
  `clipEnd` is true exactly when the arc ends at `end` because its span continues past it. The renderer draws those
  ends open (INSTRUMENTS-PORT §6.8).
- **Cut at the leg ends (Me, Ve).** An arc with `t0 < g < t1` for a leg boundary g (g_E or g_W) is split into
  `[t0, g)` and `[g, t1)`, so that every arc lies in one leg (one lane of the dial). The cut is not a clip: the inner
  ends get `clipEnd = false` and `clipStart = false`, the outer ends keep the original flags, and the cut instant is the
  leg boundary bit for bit. With the default orbs nothing is cut (§2.11); an orb above Mercury's greatest elongation is
  (Mercury's orb may be set up to 30°, and its greatest elongations range from 17.8° to 27.8°).
- `e0 = e(t0)`, `e1 = e(t1)` in the chart frame (at `end`, e(end)). Arcs with `t0 = t1` are omitted. Order: by `t0`,
  then `asta` before `vakra`.

### 2.8 `source`

The constant `'IR-SU §2: elongation from the Sun in the chart frame · combustion astro-core §7.2 (Sūrya Siddhānta
9.2–9.9, 10.1) · stations transits §2–§3'`. SS 10.1 gives the Moon's orb (§3), which chapter 9 does not.

### 2.9 Final `SynodicEvent.kind` enum (IC §18.10)

The enum stays exactly as IC §4 declares it: `'conjSup' | 'conjInf' | 'conj' | 'opposition' | 'stationRetro' |
'stationDirect' | 'asta' | 'udaya' | 'maxElongEast' | 'maxElongWest'`. Every value is used (§2.5 "Kinds per body"),
and no other is needed. The `// final enum in the spec delta` comment can be dropped when INT next edits
`types/instruments.ts` (Request 1).

### 2.10 Worked example (the Mercury cycle of 2026-01-21; vector SU1-ME-2026A, §7.6)

Default settings, geocentric; instants UT, from the vectors of §7 (seconds from the checks where the source prints
minutes). `start` = the superior conjunction 2026-01-21 15:48:54 (JD 2461062.159; K = 2461062), `end` = the next one,
2026-05-14 14:24:23. Events in order: `conjSup`; `udaya` 02-09 22:46:00 (e = +14, direct orb); `maxElongEast`
02-19 14:35:21 (e = +18.0865); `stationRetro` 02-26 06:47:29 (e = +14.888: outside both orbs, so no switch); `asta`
02-28 16:37:48 (e = +12, retrograde orb); `conjInf` 03-07 11:01:44; `udaya` 03-13 16:39:58 (e = −12);
`stationDirect` 03-20 19:32:57; `maxElongWest` 04-03 18:48:27 (e = −27.7709); `asta` 05-01 17:46:46 (e = −14).
Legs: far `[start, 02-19 14:35:21)` east, sweep +18.0865; near `[02-19 14:35:21, 04-03 18:48:27)` west, sweep
−45.8574; far `[04-03 18:48:27, end)` east, sweep +27.7709. Arcs by `t0`: asta `[start, 02-09 22:46:00)` clipStart;
vakra `[02-26 06:47:29, 03-20 19:32:57)`; asta `[02-28 16:37:48, 03-13 16:39:58)`; asta `[05-01 17:46:46, end)`
clipEnd. A request at 2026-03-01 00:00 gets `legAt: 'near'`.

### 2.11 Measured structure (the survey)

COMPUTED with pyswisseph 2.10.03, Lahiri, geocentric, SE default ΔT, the grid of §2.2 over JD 2378528 … 2597610
(1800-02 … 2399-11) and the reference bisection; `$SCRATCH/irsu/survey.py`. Used to justify §2.2–§2.7, not as vectors.

| Body | Cycles | Length (d) | Event order in every cycle | \|e\| at the stations | Greatest elongation \|e\| | r (°/d) over the grid | Largest daily \|Δe\| |
|---|---|---|---|---|---|---|---|
| Me | 1 890 | 104.51–131.69 | conjSup, maxElongEast, stationRetro, conjInf, stationDirect, maxElongWest | 14.55–21.83 | 17.83–27.79 | −2.404 … +1.247 | 2.40 |
| Ve | 374 | 575.60–591.74 | the same | 28.32–29.22 | 45.33–47.28 | −1.636 … +0.277 | 1.64 |
| Ma | 280 | 766.37–803.55 | conj, stationRetro, opposition, stationDirect | 129.06–146.39 | — | −1.421 … −0.199 | 1.42 |
| Ju | 548 | 395.35–402.96 | the same | 113.89–117.37 | — | −1.155 … −0.723 | 1.16 |
| Sa | 578 | 376.32–380.16 | the same | 108.52–109.11 | — | −1.103 … −0.821 | 1.10 |
| Mo | 7 418 | 29.27–29.83 | conj, opposition | — | — | +10.741 … +14.391 | 14.38 |

- At both conjunctions of each of the 2 264 Me and Ve cycles the class by the direction of e (§2.2) equals the class
  by distance (the planet farther than the Sun at a superior conjunction): 0 disagreements.
- The shortest leg (§2.6) lasts 24 ± 1 days (a far leg of Mercury; Venus's shortest is a near leg of 141). COMPUTED
  on the daily grid with pyswisseph 2.10.03 over the same range, leg ends to the grid day (±1 d;
  `$SCRATCH/irsu-fix1/ut3/legs.py`).
- With the default orbs no orb switch at a station changes C, no asta span crosses a greatest elongation, and every
  vakra span lies inside the near leg (Me, Ve) or around the opposition (Ma, Ju, Sa). Custom orbs (0–30°) can produce
  the first two; §2.4 and §2.7 cover them.
- **Topocentric** (COMPUTED, pyswisseph 2.10.03, Lahiri, 2020–2030, a global grid of 2 664 observers: latitudes ±89°,
  ±85° and every 5° between, longitudes every 5°, elevation 0; `$SCRATCH/irsu-fix2/topo_grid.py`, `ceiling.py`).
  - *Lane-end overshoot.* At each of the decade's 63 Mercury and 13 Venus greatest elongations g (geocentric, §2.2
    item 3), the topocentric |e| within ±1 d (Me) or ±2.5 d (Ve) of g, sampled every 15 min and refined to 1 s,
    exceeds |e(g)| (the lane end) by at most **0.00065°** (Me; 0° N 20° E, at GE-02 of 2026-04-03 18:48 UT, §7.3) and
    **0.0045°** (Ve; 0° N 30° E, at the western greatest elongation of 2022-03-20 21:35 UT): the grid's maxima.
  - *The Moon's conjunction.* The topocentric conjunction lies at most **1.993 h** from the geocentric one (5° N 65° W,
    the new moon of 2027-01-07 20:24 UT), over the decade's 123 new moons. The largest offset per latitude is
    1.98–1.99 h within 25° of the equator and falls to 0.82 h at ±89°.
  - *Bounds used in this file and its tests* (the grid's maxima with a margin for the grid's spacing and for an
    observer's elevation, which scales the parallax by (R + h)/R, 1.0014 at 9 km): **0.0007° (Me), 0.005° (Ve) and
    2.0 h (the Moon)**, for 2020–2030.
  - *Ceilings* (for every observer). e at g is the geocentric extremum, so the topocentric e can exceed it only by
    the change of the parallax of e, at most about twice its largest value (P's horizontal parallax plus the Sun's):
    0.0108° for Mercury and 0.0122° for Venus at the decade's greatest elongations. The window ±1 d (Me) or ±2.5 d
    (Ve) holds every overshoot, because the geocentric fall of |e| at its ends is at least 0.0214° (Me) and 0.0201°
    (Ve), above those ceilings, at every greatest elongation of the decade. The topocentric conjunction lies within
    (the Moon's largest horizontal parallax, about 1.03°) / (its least rate of e, 10.74 °/d in the table above) of the
    geocentric one: about 2.3 h.
  - The five observers of the first survey (0° N 0° E, 28.6° N 77.2° E, 60° N 18.95° E, 45° S 70° W, 78.2° N 15.6° E)
    gave 0.00062°, 0.0043° and 1.97 h: maxima for those five, which other observers exceed.

## 3. SU3: `CombustionInfo.orbs`

**Rule.** `combustionOrbs(P, settings)`, a pure function exported from `src/engine/dignity.ts`, with
`cs = settings.core.combustion`:

| P | `direct` | `retrograde` |
|---|---|---|
| Ma, Me, Ju, Ve | `cs.orbs[P].direct` | `cs.useRetrogradeOrbs ? cs.orbs[P].retrograde : cs.orbs[P].direct` |
| Mo | `cs.orbs.Mo.direct` | `cs.orbs.Mo.direct` (the Moon is never retrograde, astro-core §7.1; `cs.orbs.Mo.retrograde` is never applied) |
| Sa | `cs.saturnOrb` | `cs.saturnOrb` |
| Su, Ra, Ke | none: `combustionOrbs` returns null (never combust, `orbDeg: null`) | |

- `computeDignity` sets `orbs = combustionOrbs(P, settings)` on every `dignity.combustion` record (`combustion` in
  `ephemeris.ts` returns the records without `orbs`, `Omit<CombustionInfo, 'orbs'>`). So every chart, every trial
  chart and the shadbala war path carry it. The records of Su, Ra and Ke carry `orbs: null`: an orb for them would be
  a value the sources do not give. The field is `orbs: { direct: number; retrograde: number } | null` (**Request 2**,
  applied).
- **Invariant.** For every P whose record carries `orbs`: `orbDeg === (bodies[P].retrograde ? orbs.retrograde :
  orbs.direct)`. That is the orb `combustion` in `ephemeris.ts` applies, so the dial's two orb rings and the C test
  cannot disagree.
- **Unit.** The numbers are the settings' numbers. Under `measure = 'kalamsha'` they are read as kālāṃśas (the
  unit of `distanceDeg`), under `'longitude'` as degrees of longitude; IC's "in the unit of `measure`".
- **Unknown birth time.** `orbs` depends on the settings only, so it never varies within a window and has no
  `indeterminate` key. (`dignity.combustion.<P>.orb`, UT-7.2, is about `orbDeg`, which follows the R flag.)
- **Classical basis.** The defaults are astro-core §7.2's table: SS 9.6–9.8 (Ju 11, Sa 15, Ma 17; Ve 10, or 8 near the
  inferior conjunction while retrograde; Me 14, or 12 while retrograde), SS 10.1 (Moon 12), BPHS-S 7.28–29 (the same,
  with Saturn 15 or 16, `saturnOrb`).

## 4. Unknown birth time: the birth-day window (R-U; INSTRUMENTS-PORT §5.4)

- SU1 ignores the birth time (§1), so its reply for a chart with `timeKnown: false` equals the reply for the same place
  and settings with any time. Nothing in SU1 is `indeterminate`.
- **How S16 uses it** (the §5.4 comment, restated precisely). With the window `[U0, U1) = unknownTime.window`:
  1. Ask SU1 at `jdUt = U0`. Call the reply A.
  2. If `A.end < U1`, a new cycle begins inside the day: ask SU1 again at `jdUt = U1` (reply B; then `B.start = A.end`,
     because the window is shorter than any cycle, so no cycle lies wholly inside it). If `A.end ≥ U1`, A covers the
     whole window and there is no second request.
  3. The C and R change times of the day are the events of kinds `stationRetro`, `stationDirect`, `asta` and `udaya` of
     A and B with `U0 < jdUt < U1`. An event exactly at `U0` is the state at the window's start, not a change (the
     ledger's convention, transits §3.6). The capsule's e range is SU2's (IR-SKY), not SU1's.
  4. **The lane and the travel chevron (Mercury and Venus).** `A.legAt`, and the sense of A's leg there, are the values
     at U0 only. Over the day they are read from the legs of A and B that meet `[U0, U1)`. The lane and chevron change
     times of the day are the events of kinds `maxElongEast` and `maxElongWest` of A and B with `U0 < jdUt < U1`: they
     are exactly the leg boundaries inside the window where the leg or the sense changes (§2.6). At a `maxElongEast` the
     graha passes from the far lane (sense east) to the near lane (sense west); at a `maxElongWest` from the near lane
     (west) to the far lane (east). The boundary at a superior conjunction (`A.end = B.start`) joins two far legs of
     sense east, so it changes neither. Every leg lasts more than 20 days (§2.11), so a window holds at most one such
     change. e is at its extremum there (the lane end ±GE; under topocentric settings within 0.005° over 2020–2030
     and never more than about 0.012°, §2.11), so the dot runs along one lane to the connector and back along the
     other, and the day's e range ends at the connector
     (Request 6). An event exactly at `U0` is the state at the window's start, as in item 3. For the Moon, Mars,
     Jupiter and Saturn the one leg (`leg: null`) and its sense hold all day, B's included (§2.6). Mercury has about
     six such birth days a year and Venus about one. SU2's `sense` over `[U0, U1]` gives the same sense at U0 and the
     same change times, bit for bit, for all six grahas (§4.1; for the Moon, Mars, Jupiter and Saturn the one leg's
     sense and no change); where SU1 refuses, it is the only source (item 6).
  5. The event ids of A and B never collide (K differs).
  6. **A refused call** (DATE_OUT_OF_RANGE, §1; only near the range ends, §1's table). If A is refused there is no
     second request. When A is refused, or A is served and B is refused, the graha takes Request 14's refused state for
     the whole day (SCOPE C2: a mixed day is refused whole, so a graha has one source for its C and R within a day): no
     SU1 event, leg or arc is used for it, A's served part up to `A.end` included, and its C and R come from the
     unknown-time keys (Request 14), never from the chart's values at the chart's instant alone (R-K). Its travel
     chevron, and for Mercury and Venus the lane, come from SU2's `sense` over `[U0, U1]` (§4.1, SCOPE C3 and C29):
     the sense at U0 and each change time inside the window (none for the Moon, Mars, Jupiter and Saturn). A served A
     with a refused B happens only on the day that holds the body's last served conjunction (`A.end`); a refused A
     with a cycle beginning inside the day only on the day that holds its first.
- **Stations against `unknownTime.arcs.<P>.stations`.** UT-7.1(a) bisects the chart's speed on its own 24-step window
  grid; SU1 bisects `vgeo` on the integer grid. Both select one sign change of the speed inside the station's noise
  band (transits §3.5: about 0.03 s Me, 0.13 s Ma, 0.7 s Ju, 1.5 s Sa; Venus about 0.05 s, from its noise of
  2.2e-8 °/d there and its speed change of 4.5e-10 °/d per ms at the 2026 stations, COMPUTED), so they agree within
  twice that band: 1 s for Me, Ve and Ma, 1.4 s for Ju and 3 s for Sa. Under topocentric settings UT-7.1(a) reads
  the topocentric speed, whose sign the parallax flips several times a day near a station (up to 2.47 d from the
  geocentric station for Mars, transits §3.1), so the two lists then differ. **Request 6** and **Request 7** settle
  both points.
- **Greatest elongations: the zero of r is a noise band** (a known limit, SCOPE C6). Near a greatest elongation SE's r
  changes sign many times within a short span, so a bisection selects one sign change inside that band, and which one
  depends on its bracket. At Mercury's of 2399-11-18, r changes sign 191 times between 12:49:02.431 and 12:49:02.462
  UT: the grid pair [2597598, 2597599] gives 12:49:02.460 UT (SU1 and SU2, §4.1), the sample step 18:00–19:00 IST
  gives 12:49:02.436 UT. The band is at most 74 ms wide for Mercury (2026-10-12) and 0.49 s for Venus (2027-01-03)
  over the greatest elongations of 2020–2030 and the four of §4.1 in 2399 (COMPUTED with the engine: every
  representable instant within ±0.5 s, Venus ±3 s, of each instant scanned, each band well inside its scan;
  `$SCRATCH/irsu-ts-ir3r2/geband.probe.ts`). SU1 and SU2 bisect the same integer pairs, so they agree bit for bit; a
  bisection on any other bracket agrees with them within the band. No shown value changes: a lane change prints to
  the minute, and e varies by under 1e-10° across the band (under 5e-11° over the scans of the widest Mercury and
  Venus bands and of 2399-11-18).
- **Combustion under kālāṃśa.** SU1 lists no asta or udaya (§2.4 item 6), while UT-7.2 always flags
  `dignity.combustion.<P>` under kālāṃśa. S16 must then show C as varying, from the unknown-time key, with no change
  times (**Request 6**).

### 4.1 The leg sense with SU2's elongation (SCOPE C3, C29)

SU1 refuses a cycle that needs a grid point beyond the ephemeris (§1), but the sense of a graha's leg needs none. SU1
cuts Mercury's and Venus's legs exactly at the zeros of the geocentric r (§2.2 item 3, §2.6), so the leg is far with
sense `east` where `rising` holds (§2.1) and near with sense `west` where it does not; the one leg of the Moon, Mars,
Jupiter and Saturn has the sign of r for its sense, `east` for the Moon and `west` for the other three (§2.6). SU2's
elongation series, which is served wherever SU1 refuses, therefore carries that sense over its own window, and T1-10
reads a refused graha's travel chevron from it, and Mercury's and Venus's lane (Request 14). SCOPE C3 gave the field
to Mercury and Venus; SCOPE C29 extends it to the Moon, Mars, Jupiter and Saturn by the same rule, so that no
refused graha's chevron comes from the renderer (D24). A refusal's details stay data-free.

- **Field** (IC §2; IR-SKY §3.5): `ElongationSeries.sense: ElongSense | null`, with
  `ElongSense = { atStart: 'east' | 'west'; turns: { jdUt: JdUt; sense: 'east' | 'west' }[] }`. It is an object for
  the six grahas of SU1 (Mo, Ma, Me, Ju, Ve, Sa; §1) and `null` for Rāhu and Ketu (SU2 has no elongation series of
  the Sun, IR-SKY §3.5). `atStart` is the sense at the series' `start` (the request's `startJdUt`). Each entry of
  `turns` is a zero of r inside the window, a greatest elongation in longitude, with the sense from that instant on;
  only Mercury and Venus have one (below). `east` means r > 0 (`rising`), `west` means r ≤ 0.
- **Rule** (the same for all six). S = `startJdUt` and E = `endJdUt` (the series checks S < E inside the range,
  IR-SKY §3.1); r, `rising` and `refine` are those of §0.2 and §2.1, so r is the difference of the geocentric speeds
  under every setting (§0.3).
  1. The points p_0 < p_1 < … < p_m are the distinct sample instants of the step-1 grid of IR-SKY §2.1 over [S, E]:
     the integers from floor(S) to ceil(E), except that S replaces floor(S) when floor(S) lies before the ephemeris
     range and E replaces ceil(E) when ceil(E) lies after it. So every point lies in the range, p_0 ≤ S < p_1 and
     p_(m−1) < E ≤ p_m.
  2. Each pair (p_i, p_(i+1)) with rising(p_i) ≠ rising(p_(i+1)) holds one turn, at g_i = refine(rising, p_i, p_(i+1)),
     with the sense `east` from g_i on when rising(p_(i+1)) and `west` when not.
  3. `atStart` is the sense from g_0 on when the pair (p_0, p_1) holds a turn with g_0 ≤ S; otherwise it is `east`
     when rising(p_0) and `west` when not.
  4. `turns` lists the turns with S < g_i < E, in time order. A turn at exactly S is `atStart`'s; a turn at exactly E
     is left out (the window's end is not inside it, as in §4 item 3).
- **Agreement with SU1.** Where the pairs are integer grid intervals (everywhere except within a day of a range end),
  the pairs, the predicate and the bisection are SU1's (§2.2 item 3). So every turn is an SU1 `maxElongEast` (sense
  `west` from then) or `maxElongWest` (sense `east` from then) at the same instant, bit for bit, and `atStart` is the
  `sense` of the SU1 leg that holds S (§2.6). Over a birth day `[U0, U1]` the turns are §4 item 4's lane and chevron
  change times. Where SU1 refuses, the rule needs no grid point outside [floor(S), ceil(E)], so it answers on every
  date the series accepts. Two windows that both hold a turn give it the same instant, bit for bit, except within a
  day of a range end, where a pair can begin at S or end at E.
- **The Moon, Mars, Jupiter and Saturn never turn.** r keeps one sign at every point of the step-1 grid of the whole
  range (`jdUtMin`, every integer JD from 2378497 to 2597641, `jdUtMax`; COMPUTED with the engine, Lahiri, geocentric,
  `$SCRATCH/irsu-ts-c29/rsign.probe.ts`, the same extremes as §2.11's pyswisseph survey): the Moon +10.741 to
  +14.391 °/d, Mars −1.421 to −0.199, Jupiter −1.155 to −0.723, Saturn −1.103 to −0.821. Between two neighbouring
  points r changes by at most 0.513 (Mo), 0.016 (Ma), 0.023 (Ju) and 0.011 °/d (Sa), far less than its least
  distance from 0, so no pair holds a turn: for these four `sense` is `{ atStart: 'east', turns: [] }` for the Moon
  and `{ atStart: 'west', turns: [] }` for Mars, Jupiter and Saturn on every window, the sense of SU1's one leg
  (§2.6). r does not depend on the ayanāṃśa. Under every mode the app offers, a body's speed is SE's speed of date
  without nutation less one rate that every body shares, so that rate cancels in r: SE's sidereal modes and USER
  subtract the ayanāṃśa's rate (SE's sidereal frame has no nutation, §0.3), and the star-anchored modes subtract Ṁ by
  hand (astro-core §2.2.1). So r is the same under all of them up to rounding, at most 1.6e-14 °/d apart (the
  twelve SE sidereal modes of astro-core §2.4 other than the star-anchored three, USER at its astro-core §2.4.1
  default, and the star-anchored modes' basis `SEFLG_NONUT`; every integer JD of the range and both range ends;
  COMPUTED, pyswisseph 2.10.03, `$SCRATCH/irsu-ts-r2fix/rsettings_all.py`, `rsettings_all.out`). Only the tropical
  frame of date, with nutation, gives a different r (§0.3), by up to 2.542e-6 °/d (Mars at JD 2568284, 2319-08-16,
  against Lahiri, every integer JD), and no setting uses that frame. The least |r| is 0.199 °/d (Mars at JD 2500973,
  2135-05-01). Nor does r depend on the observer: it is geocentric under every setting (§0.3). So this holds under
  every setting. The rule still reads r at every point, as for Mercury and Venus: it is not replaced by a constant.
- **Frames.** r is geocentric under topocentric settings too, so the field is the same under both, bit for bit.
- **Cost.** Under geocentric settings the step-1 grid is every graha's own sample grid (IR-SKY §3.3), and `eRate`
  there is r (IR-SKY §3.5: the difference of the chart's geocentric speeds), so the points cost no evaluation; each
  turn costs 27 halvings of 2 geocentric calls (1 day to 1 ms). A window of IC §14 line 6's length (1095.75 d) from
  2026-01-01 holds 19 turns of Mercury and 4 of Venus, so 1 242 calls more, against line 6's 8 784 (IR-SKY §9.1;
  COMPUTED with the engine); the Moon, Mars, Jupiter and Saturn add none. Under topocentric settings each point costs
  one geocentric call for each of the six and one for the Sun, whose geocentric speed at an instant the request
  evaluates once and every body's r reads (IR-SKY §3.5): 7 × 1 098 = 7 686 on line 6's window from 2026-01-01, and
  with the 1 242 of the bisections 8 928 geocentric calls beside 61 370 topocentric ones, the geocentric calls about
  31 ms at 3.5 µs each against the request's about 1 s there (IR-SKY §9.2, not benched). COMPUTED with the engine
  (`$SCRATCH/irsu-ts-r1fix/calls.probe.ts`, all nine bodies with `elongation: true` from 2026-01-01; the same figures
  as IR-SKY §12 `irsky-r1fix-green/probe/benchcalls.probe.ts`): 10 026 geocentric calls under geocentric settings, as
  before C29, and 8 928 geocentric with 61 370 topocentric under topocentric settings. Before the Sun was shared
  (Port-C green-up review 1) each of the six evaluated it again at each point, 14 418 geocentric calls, with the same
  values. `test/engine/series-evals.test.ts` (IR-SKY's) holds these counts: under geocentric settings Mo, Ma, Ju and
  Sa add no evaluation to the same request without `elongation`; under topocentric settings they add one geocentric
  call each per point and the Sun one, shared; a turn of Mercury adds 54.
- **Where SU1 refuses** (COMPUTED with the engine and, independently, by the same bisection in pyswisseph 2.10.03,
  Lahiri, geocentric; the two give the same instants to the millisecond, `$SCRATCH/irsu-c3/turns2399.py`). Venus is in
  its near leg, sense `west`, from 2399-02-16 09:22:06.839 UT (a turn of the pair [2597322, 2597323]) until
  2399-07-08 09:19:13.194 UT ([2597464, 2597465]); its SU1 cycle is refused from 2398-07-10 10:00 UT on (§1). Mercury
  turns `west` at 2399-11-18 12:49:02.460 UT ([2597598, 2597599]), after its last served instant (2399-10-02 23:09 UT),
  and stays west to the last accepted birth date (a birth dated 2399-11-30 lies before 2399-12-05 UT, §9 item 6). It
  turns `east` again at 2399-12-27 11:14:59.237 UT ([2597636, 2597637]; the engine, `$SCRATCH/irsu-ts-ir3r2/`, and the
  review's pyswisseph bisection give the same millisecond), before the range ends at 2399-12-31 23:49:55 UT. No chart
  reaches that turn. A birth chart's date is at most 2399-11-30. The transit chart (Transit mode's `computeChart` at
  the transit instant, its input the instant's whole second) is dated in UTC (a fixed offset of 0), and the engine
  refuses a civil date outside `ephemerisRange().civilMin … civilMax` (astro-core §1.3.1 item 4: each accepted date's
  whole UT day ends at least 30 days inside the range; 1800-02-01 … 2399-11-30 for the bundled files, the renderer's
  `CIVIL_DATE_MIN` and `CIVIL_DATE_MAX`) with DATE_OUT_OF_RANGE. So a transit chart exists only for transit instants
  in [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT: the one at 1800-02-01 00:00:00 UT and the one at 2399-11-30
  23:59:59 UT are served, the one at 1800-01-31 23:59:59 UT and the one at 2399-12-01 00:00:00 UT are refused. At the
  span's last instant Mercury is still in its near leg, sense `west` (at Transit 2399-11-20 12:00 UT too). On
  1800-06-01, where SU1 also refuses Venus, Venus is in a far leg, sense `east`, with no turn in the first 300 days of
  the range (to 1800-10-28). Mars, Jupiter and Saturn read `west` wherever SU1 refuses them (on 1800-06-01 all three,
  on 2399-06-01 Jupiter, at Transit 2399-11-20 12:00 UT Mars and Jupiter), and the Moon `east` (refused only before
  its first served conjunction, 1800-01-25 03:20:59.669 UT, and from its last, 2399-12-27 23:53:43.851 UT, which §1's
  table rounds to the minute; COMPUTED with the engine, `$SCRATCH/irsu-w3fix2/eng/edges.out`: served at the first
  and 1 ms before the last, refused 1 ms before the first and at the last; no chart reaches either span, the transit
  chart included, next bullet; SU2 serves its `sense` there).
- **Transit mode where no transit chart exists** (Request 14; ruled, SCOPE C90, option (a): it does not arise, but for
  `'now'` under a clock outside the span). Transit mode's instant is the tab's view instant, and `kit/bus.ts`
  `setInstant` holds it to the transit chart's span, [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT (IK, landed:
  `instantInRange`, `INSTANT_MIN`, `INSTANT_END`). A move to any other number leaves the instant where it was and
  returns `false`. The kit's status item (`onInstantRefused`, `InstrumentStatus`) then announces `DATE_RANGE_MESSAGE`
  once, and the writer reads the return and neither says nor changes anything of its own for the move (Request 14's
  rule). IK reads the bound to the millisecond (Request 23, IK item 1, applied 2026-12-15), so every number a tab
  holds has a transit chart, and no number the tab is set to lies in the two gaps below or beyond the range. Two cases
  stand apart:
  - `'now'` is always taken. Under a machine clock outside the span, Transit's instant at now (the start of the
    clock's minute, IN-suryantara §9 delta 31) has no transit chart: it is the one Transit instant without one. There
    the dial keeps IN-suryantara §9 delta 75's beyond state (ruling C65; delta 88 keeps it for `now` and for the
    engine's own refusal of the transit chart, and the dial takes it wherever its `chartCovers` fails): it asks
    nothing, draws its frame and no graha, and states that the engine computes no chart there. It is not a gap state:
    it is the same in the gaps and beyond the range, and it draws nothing from SU2.
  - The bound reads the instant to the nearest millisecond (`instantMs`, display §9.6.0, the reading `jdToMs` gives),
    as `transitInput` dates the transit chart, never as the raw JD. The two readings differ at the representable JDs
    less than 0.5 ms below either bound, 12 at each, which read as the bound itself: the bus refuses those below
    2399-12-01 00:00 UT, whose transit chart, dated 2399-12-01, is refused (DATE_OUT_OF_RANGE), and takes those below
    1800-02-01 00:00 UT, whose chart is served. The bound as first landed (2026-12-14) compared the raw JD, which took
    the first 12 and refused the second, and the dial's day step reached the first (from each of 12 JDs that read
    2399-11-30 00:00:00.000 UT, `→` was taken and its transit chart refused). The landed predicate disagrees with the
    transit chart at none of them (COMPUTED with the kit's `instantInRange` against the engine's own answer,
    `computeChart` on `transitInput`, at the 801 representable JDs from 16.093 ms below to 16.093 ms above each bound:
    0 of 1 602 differ; `$SCRATCH/irsu-w5r2v/eng/span.out`). S16's `chartCovers` is the kit's `instantInRange` itself
    (`suryantara/requests.ts`), so the dial and the bus read one bound.

  The two gaps still matter to SU2 and to birth charts: a birth dated 1800-02-01 or 2399-11-30 has its UT instant in
  [D − 2 d, D + 5 d) (§9 item 6), which reaches into them, and so does its birth day's window under an unknown time;
  there the chart's own state applies, with a refused graha's sense from SU2 (Request 14). The engine in the three
  regions (`JD_UT_MIN` is 2378496.548, 1800-01-01 01:09:07.2 UT, and `JD_UT_MAX` 2597641.493, 2399-12-31 23:49:55.2
  UT; COMPUTED with the engine,
  `$SCRATCH/irsu-w3fix1/eng/gap.out` and `$SCRATCH/irsu-w3fix2/eng/edges.out`; the senses and turns also by the same
  bisection in pyswisseph 2.10.03, Lahiri, geocentric, `$SCRATCH/irsu-w3fix1/lowgap.out`):
  - The low gap, [`JD_UT_MIN`, 1800-02-01 00:00:00) UT. SU2 serves there. SU1 refuses Mars, Mercury, Jupiter, Venus and
    Saturn, and the Moon before its first served conjunction, 1800-01-25 03:20:59.669 UT. Mercury is `west` until it
    turns `east` at 1800-01-17 09:38:05.913 UT ([2378512, 2378513]). pyswisseph's bisection in UT gives 09:38:05.642
    UT, 0.271 s earlier, nearly all of it ΔT: there the engine's ΔT is 18.607 s and pyswisseph's 18.882 s (as in §1).
    The rest is the zero of r, a noise band as at a greatest elongation (§4): in pyswisseph, r changes sign 61 times
    between 09:38:05.636 and 09:38:05.641 UT, at each representable instant there (40 µs apart), a band 5.7 ms wide,
    and a bisection lands in it where its bracket and its time scale take it. In TT the engine's turn (its UT plus its
    ΔT: TT JD 2378512.901672679, 09:38:24.520 TT) lies inside that band, 1.9 ms after its start; pyswisseph's UT
    bisection of the same pair (SU1's `refine`, as the oracle's `leg_sense` runs it) lies 4.2 ms after the engine's
    turn in TT, and its TT bisection of that pair 3.0 ms after it (`$SCRATCH/irsu-w3fix2/py/band.out`). Venus is
    `east`, with no turn.
  - The high gap, [2399-12-01 00:00:00 UT, `JD_UT_MAX`]. SU2 serves there. SU1 refuses Mars, Mercury, Jupiter and
    Venus, Saturn from its last served conjunction, 2399-12-18 02:19:59.403 UT, and the Moon from its last,
    2399-12-27 23:53:43.851 UT (§1's table rounds both to the minute), so all six from then on. Mercury is `west` until
    its turn `east` of 2399-12-27 11:14:59.237 UT (above). Venus is `east`, with no turn.
  - In both gaps the Moon is `east` and Mars, Jupiter and Saturn `west`, with no turn.
  - Beyond the range: before `JD_UT_MIN` and after `JD_UT_MAX`. Nothing serves there: the transit chart, SU1 for each
    of the six grahas, and SU2 over a minute from the instant all answer DATE_OUT_OF_RANGE (at 1799-12-31 12:00 UT, at
    1800-01-01 01:09:07 UT, 0.2 s before `JD_UT_MIN`, and at 2400-01-01 12:00 UT). There no graha has an e, C, R or
    sense from any source. No chart reaches it, the transit chart included. The Bhāva River's daśā boundaries reach
    years past either end, and its boundary step to one is refused (Request 14's cost (2)). Take charts dated
    2399-11-30 and 1800-02-01, each at 12:00 UT at Greenwich. The first has its next Vimśottarī mahādaśā boundary at
    2404-08-20 13:03:24 UT, and the second's first mahādaśā starts at 1793-10-17 14:46:37 UT (COMPUTED with the
    engine and its ΔT, `$SCRATCH/irsu-w4fix1/eng/w4fix.out`). The 1800 figure depends on the ΔT model. There
    pyswisseph's ΔT is 0.271 s greater than the engine's (18.863 s against 18.592 s; §1), which moves the Moon, at
    11.8122°/day, by 0.13″, and a Venus mahādaśā of 20 years scales that to 29 min: 14:17:21.803 UT. At 2399 the two ΔT models agree,
    and so do the two figures (an independent Vimśottarī in pyswisseph, `$SCRATCH/adv-irsu-w4r1-astro/vim.out`).

  In the gaps no graha has the transit chart's e, C or R, and beyond the range nothing has a source at all, so no
  Transit-mode state could be drawn there. SCOPE C90 takes Request 14's choice (a): the tab's instant is held to the
  transit chart's span. The other choice, a stated dial state in the gaps with the instant held to [`JD_UT_MIN`,
  `JD_UT_MAX`], is not taken, so the dial has no gap state; `'now'` under a clock outside the span takes delta 75's
  beyond state (above).

## 5. Edge cases

| Case | Rule |
|---|---|
| Polar place | SU1 uses no sunrise, house or local time. Topocentric positions work at any latitude (measured at ±89°, §2.11). Under kālāṃśa, where the chart may fall back to longitude, SU1 lists no asta anyway (§2.4 item 6). |
| Unknown time | §4: the same reply as a known time; at most two requests per birth day; Mercury and Venus change lane and chevron at a greatest elongation inside the day (§4 item 4). |
| DST, time zones | Not applicable: all instants are JD UT. The renderer converts to local time. |
| A station | Found on the geocentric speed by the reference bisection (§2.2). The orb may switch there (§2.4 item 4). Under topocentric settings the chart's own R flag reads the topocentric speed until transits §12 item 7 lands; within that parallax swing the chart's orb can differ from SU1's, which matters only if abs(e) there lies between P's two orbs (never with the defaults). Then the chart's C and SU1's asta arcs disagree for a while: MEASURED with the engine, New Delhi, topocentric, Mercury's orbs {direct 15, retrograde 12}, for the 102 minutes before the stationRetro of 2026-02-26 06:47:29 UT (e = +14.889), where the chart's R flag (the topocentric speed) already reads retrograde, so the chart applies the retrograde orb 12 and reads not combust, while SU1's motion (the geocentric speed) is still direct, with the orb 15, inside its asta arc. T1-10's rule line and inspector name the disagreement then (Request 6). |
| Retrograde re-entry into combustion | Custom orbs can give several asta spans in one cycle, e.g. Mercury direct 15, retrograde 12 in vector SU1-SWITCH (§7.5): asta, udaya at the station, asta again. Each span is its own arc; events alternate asta and udaya by construction. |
| Sign or nakṣatra boundary | Not an SU1 event; `lon` is reported as is. Sign and nakṣatra crossings are the ledger's (transits §3.4). |
| A request at a conjunction | `jdUt = c` gets the cycle starting at c (half-open, §2.3). |
| Near the range ends | DATE_OUT_OF_RANGE when the cycle needs a grid point outside the range (§1), which includes birth dates the app accepts (§1's table: Ma, Ju, Ve and Sa on 1800-06-01; Ju and Ve on 2399-06-01). The dial's state for a refused cycle is Request 14; the graha's chevron, and Mercury's and Venus's lane, then come from SU2's `sense` (§4.1; SCOPE C3 and C29). |
| Orb 0 / orb above a greatest elongation | No asta at all / asta through the whole far or near leg, cut at the leg ends (§2.4 item 5, §2.7). |
| Topocentric e at a lane end | Can exceed abs(e) at the greatest elongation by at most 0.005° (Venus, over 2020–2030 on a global grid of observers; never more than about 0.012°, the ceiling of §2.11): about 0.01 px on the dial. An orb within that distance of a greatest elongation can make abs(e) cross it up to three times inside one piece; the bisection lists one change or none ([CONVENTION], as transits §3.5 for boundaries inside the parallax wobble). Never with the default orbs. |
| The Moon under topocentric positions | Its cycle runs from topocentric conjunction to topocentric conjunction, up to 2.0 h (over 2020–2030 on a global grid of observers; never more than about 2.3 h, §2.11) from the panchanga's geocentric new moon (the panchanga stays geocentric, panchanga §2.1). The dial plots topocentric e, so its cycle must be the topocentric one. |
| `measure = 'kalamsha'` | No asta or udaya events, no asta arcs (§2.4 item 6); the orbs (SU3) are the same numbers. |

## 6. Sources

| Rule | Source |
|---|---|
| Elongation e, conjunction, opposition (§2.2 item 1) | NAO-FAQ (both defined in ecliptic longitude); the Moon's conjunction is the end of the 30th tithi (panchanga §2.2: the tithi is e/12°). |
| Asta and udaya, their direction (§2.4) | SS 9.2–9.3: Mars, Jupiter and Saturn set in the west when their longitude exceeds the Sun's and rise in the east when it is less, as do Venus and Mercury while retrograde; the Moon, Mercury and Venus moving fast do the reverse. Our e and r give exactly these directions (asta at e > 0 with r < 0, and at e < 0 with r > 0). |
| The orbs and the strict test (§2.4, §3) | SS 9.6–9.9 and 10.1; BPHS-S 7.28–29; astro-core §7.2 (with Burgess's note that the SS distances are kālāṃśas, hence the `measure` setting). |
| Motion and stations (§2.2 item 2) | SS 2.12 begins the list of the eight motions with vakra; BPHS 27.21–23 (astro-core §7.1); the ledger's motion predicate and bisection (transits §2, §3.3, §3.5). |
| Greatest elongation in longitude (§2.2 item 3) | [CONVENTION] for the dial's lanes (T1-10: the lanes span [−GE, +GE] in e); the astronomical greatest elongation (NAO-FAQ) is angular and is not used. |
| Legs named by the conjunction they pass | R15 (INSTRUMENTS-PORT §6.8, ratified). |

## 7. External vectors

Records go to `test/fixtures/external/IR-SU.json` (fields: `id`, `rule`, `source`, `provenance` (`published` or
`derived`), `asserted`, the expected values, the tolerance, and for derived vectors the working). The `check` values
below are an independent pyswisseph 2.10.03 computation (Lahiri, geocentric, SE default ΔT) used only to size
tolerances; none was computed with this repository's code. TT is converted to UT with the engine's ΔT, as E13A-X does:
69.05–69.14 s in 2026. The UT columns of the derived vectors below were converted with pyswisseph 2.10.03's default
ΔT (68.80–68.88 s), so they sit 0.1–0.4 s after the engine's conversion of the same TT; the TT instant is the
expected value.

### 7.1 Conjunctions and oppositions: NAO-PH (published; §2.2 item 1)

Tolerance ±35 s. NAO prints the minute and does not say how it was reached; the instants below show that it is
rounded, so the printed instants are good to ±30 s; 5 s more allow for the almanac's ephemeris and ΔT. The check
rounds to NAO's minute in every row, and so do the engine's instants: they lie −16.5 to +22.6 s from the printed
minute in the 13 rows below and within ±28.9 s of it in the 25 of SU1-NAO-14, on both sides of it, so NAO rounds and
does not truncate. UT = JST − 9 h.

| Id | Event | NAO (JST) | UT | Check (UT) |
|---|---|---|---|---|
| SU1-NAO-01 | Me conjSup | 2026-01-22 00:49 | 01-21 15:49 | 15:48:54 |
| SU1-NAO-02 | Me conjInf | 2026-03-07 20:02 | 03-07 11:02 | 11:01:44 |
| SU1-NAO-03 | Me conjSup | 2026-05-14 23:24 | 05-14 14:24 | 14:24:23 |
| SU1-NAO-04 | Me conjInf | 2026-07-13 10:26 | 07-13 01:26 | 01:25:46 |
| SU1-NAO-05 | Me conjSup | 2026-08-28 02:04 | 08-27 17:04 | 17:03:48 |
| SU1-NAO-06 | Me conjInf | 2026-11-04 23:24 | 11-04 14:24 | 14:24:19 |
| SU1-NAO-07 | Ve conjSup | 2026-01-07 01:36 | 01-06 16:36 | 16:36:00 |
| SU1-NAO-08 | Ve conjInf | 2026-10-24 12:44 | 10-24 03:44 | 03:44:07 |
| SU1-NAO-09 | Ma conj | 2026-01-09 20:41 | 01-09 11:41 | 11:41:13 |
| SU1-NAO-10 | Ju opposition | 2026-01-10 17:42 | 01-10 08:42 | 08:42:10 |
| SU1-NAO-11 | Ju conj | 2026-07-29 21:18 | 07-29 12:18 | 12:17:53 |
| SU1-NAO-12 | Sa conj | 2026-03-25 17:55 | 03-25 08:55 | 08:55:14 |
| SU1-NAO-13 | Sa opposition | 2026-10-04 21:29 | 10-04 12:29 | 12:29:14 |

SU1-NAO-14 (NAO-MP, the Moon): the 12 new moons (`conj`) and 13 full moons (`opposition`) of 2026, JST.
New: 01-19 04:52, 02-17 21:01, 03-19 10:23, 04-17 20:52, 05-17 05:01, 06-15 11:54, 07-14 18:44, 08-13 02:37,
09-11 12:27, 10-11 00:50, 11-09 16:02, 12-09 09:52. Full: 01-03 19:03, 02-02 07:09, 03-03 20:38, 04-02 11:12,
05-02 02:23, 05-31 17:45, 06-30 08:57, 07-29 23:36, 08-28 13:19, 09-27 01:49, 10-26 13:12, 11-24 23:54, 12-24 10:28.
Tolerance ±35 s; the check rounds to NAO's minute in all 25 (e.g. 12-09: 00:51:51.5 UT, NAO 09:52 JST).

### 7.2 Stations: E13A-X (derived from PAC-NL26 by E13A-X; VAYA's published; §2.2 item 2)

PAC-NL26 prints daily longitudes, never station instants. E13A-X worked its PAC-NL26 stations from those rows
(E13a.json PAC-ME-2026 … PAC-SA-2026, `obtained`: the 8-point Lagrange interpolant of the printed 0h TT longitudes,
each station the root of its derivative by bisection, 60 halvings), so vector SU1-ST-PAC is derived (provenance
`derived`, with that working). VAYA prints its station times, so SU1-ST-VAYA is published.

The PAC-NL26 sidereal stations of E13A-X are reused with their transits §10 tolerances (Me, Ve ±60 s; Ju ±120 s; Sa
±180 s), as SU1 `stationRetro` / `stationDirect` events: Me R 02-26T06:48:37.8, D 03-20T19:34:06.3, R 06-29T17:35:38.7,
D 07-23T22:59:53.2, R 10-24T07:13:47.8, D 11-13T15:55:33.1; Ve R 10-03T07:14:33.1, D 11-14T00:30:53.0; Ju D
03-11T03:54:04.2, R 12-13T00:31:31.2; Sa R 07-26T18:59:11.2, D 12-11T00:32:31.8 (all 2026, TT). And the VAYA Saturn
stations of E13A-X with their ±3 min (e.g. D 2025-11-28T04:15Z). By §2.2 item 2 these are also the ledger's stations.

### 7.3 Greatest elongations in longitude (derived from PAC-NL26; §2.2 item 3)

No almanac prints the extremum of e in longitude (NAO-PH prints the angular one, §7.7), so these are hand-worked from
the published daily rows. **Working:** e_k = signedDiff(λ_P, λ_Su) at each 0h TT row; the 8-point Lagrange interpolant
of e through the rows k0−3 … k0+4 around the extreme row k0; the instant is the root of its derivative in
[k0−1, k0+1] (bisection, 60 halvings), the value is the interpolant there. `$SCRATCH/irsu/pac_ge.py`.

Mercury, east, rows 2026-02-17 … 02-24 (λ_Me, λ_Su as printed, d m s):

| Row (0h TT) | λ_Me | λ_Su | e_k |
|---|---|---|---|
| 02-17 | 321 47 54.248 | 304 5 53.809 | +17.700122 |
| 02-18 | 323 2 33.1046 | 305 6 28.3236 | +17.934661 |
| 02-19 | 324 10 51.953 | 306 7 1.303 | +18.064069 |
| 02-20 | 325 12 9.6515 | 307 7 32.6305 | +18.076950 |
| 02-21 | 326 5 46.5282 | 308 8 2.2372 | +17.962303 |
| 02-22 | 326 51 5.7342 | 309 8 30.0392 | +17.709915 |
| 02-23 | 327 27 34.537 | 310 8 55.983 | +17.310709 |
| 02-24 | 327 54 45.7826 | 311 9 19.9696 | +16.757170 |

The derivative's root lies 2.60868 d after 02-17 0h TT: 02-19 14:36:29.9 TT = 14:35:21.0 UT, e = +18.086504.

| Id | Event | TT | UT | e (°) | Rows e_k (0h TT, k0−3 … k0+4) | Derived − check |
|---|---|---|---|---|---|---|
| SU1-GE-01 | Me maxElongEast | 2026-02-19 14:36:29.9 | 14:35:21.0 | +18.086504 | above | +2.2 s, +2.6e-8° |
| SU1-GE-02 | Me maxElongWest | 2026-04-03 18:49:35.8 | 18:48:26.9 | −27.770898 | 04-01 … 04-08: −27.578446, −27.693275, −27.756157, −27.769804, −27.736677, −27.659038, −27.538936, −27.378232 | −0.9 s, +1.0e-5° |
| SU1-GE-03 | Me maxElongEast | 2026-06-15 22:41:21.0 | 22:40:12.1 | +24.497814 | 06-13 … 06-20: +24.252423, +24.389932, +24.472133, +24.497728, +24.465309, +24.373341, +24.220193, +24.004156 | +1.8 s, +1.5e-6° |
| SU1-GE-04 | Me maxElongWest | 2026-08-02 13:55:47.6 | 13:54:38.7 | −19.390052 | 07-31 … 08-07: −19.064557, −19.268571, −19.373759, −19.381591, −19.293880, −19.112818, −18.840967, −18.481304 | +0.1 s, −1.0e-6° |
| SU1-GE-05 | Me maxElongEast | 2026-10-12 05:51:25.6 | 05:50:16.8 | +25.004542 | 10-09 … 10-16: +24.787974, +24.898097, +24.970909, +25.003211, +24.991385, +24.931368, +24.818563, +24.647856 | −9.8 s, +1.8e-6° |
| SU1-GE-06 | Me maxElongWest | 2026-11-21 00:34:57.9 | 00:33:49.1 | −19.484080 | 11-18 … 11-25: −19.032128, −19.290789, −19.436856, −19.484055, −19.445068, −19.331418, −19.153441, −18.920291 | +0.0 s, −2.7e-6° |
| SU1-GE-07 | Ve maxElongEast | 2026-08-14 22:00:02.0 | 21:58:53.2 | +45.875999 | 08-12 … 08-19: +45.846431, +45.863092, +45.873015, +45.875974, +45.871735, +45.860037, +45.840614, +45.813190 | −3.3 s, −9.4e-7° |
| SU1-GE-08 | Ve maxElongWest | 2027-01-03 18:23:13.8 | 18:22:05.0 | −46.856456 | 2027-01-01 … 01-08: −46.830166, −46.845872, −46.854491, −46.856276, −46.851480, −46.840328, −46.823040, −46.799830 | −14.4 s, −2.5e-6° |

The check is pyswisseph's zero of r and its e (the derived instant and value minus the check's): |Δt| ≤ 14.4 s,
|Δe| ≤ 1.0e-5°. The engine's instants minus the derived ones: −2.2 to +9.8 s (Me), +3.3 and +14.4 s (Ve).
**Tolerance:** e ±3e-5°; time ±30 s (Me) and ±60 s (Ve). The time of an extremum is ill-conditioned: |e″| there is
small and differs from one greatest elongation to the next. At these eight (COMPUTED, pyswisseph 2.10.03,
r(t + 0.5 d) − r(t − 0.5 d)) it is 0.045 to 0.123 °/d² for Mercury (GE-05 0.0451, GE-02 0.0473, GE-03 0.0579, GE-06
0.0858, GE-04 0.0964, GE-01 0.1233) and about 0.007 °/d² for Venus (GE-07 0.0072, GE-08 0.0066). So a rate difference
of 1e-5 °/d moves the instant by 7 to 19 s (Me) and about 2 min (Ve) while e moves by less than 1e-8°. Read through
the same curvatures, the rows' |derived − check| show a PAC-NL26 − SE rate difference of at most about 5e-6 °/d for
Mercury (GE-05: 9.8 s at 0.0451 °/d²) and 1.1e-6 °/d for Venus (GE-08: 14.4 s at 0.0066 °/d²). The tolerances are
about three (Me) and four (Ve) times the largest |derived − check|, and admit a rate error of 1.6e-5 °/d (GE-02,
GE-05) to 4.3e-5 °/d (GE-01) for Mercury and about 5e-6 °/d for Venus.

### 7.4 Combustion entry and exit: AM-COMB (published; §2.4)

Expected: each SU1 `asta` / `udaya` instant lies in [printed, printed + 60 s) IST, widened by 5 s each way for the
almanac's ephemeris and ΔT: [printed − 5 s, printed + 65 s). AM-COMB truncates; the page says only that its times are to
the minute, so this is inferred from the instants: 23 of the 24 engine instants lie 0.15
to 59.3 s after the printed minute, twelve of them more than 30 s after it (AM-01's asta 52.7 s after 18:03, which
rounding would print as 18:04), which rules out rounding. The 24th, AM-12's asta, lies 0.26 s before its printed 00:55
under the engine's ΔT (§7) and 0.06 s after it under pyswisseph's (the check), inside the 5 s allowed for ΔT. Default
settings, geocentric, longitude measure. Each period is an `asta` then an `udaya`; the orb follows the motion (the
retrograde ones are around an inferior conjunction).

| Id | Graha | asta (IST, printed) | Check | udaya (IST, printed) | Check | Orb |
|---|---|---|---|---|---|---|
| SU1-AM-01 | Ju | 2026-07-14 18:03 | 18:03:53 | 2026-08-13 15:53 | 15:53:06 | 11 |
| SU1-AM-02 | Ve | 2025-11-26 11:51 | 11:51:38 | 2026-02-17 15:08 | 15:08:19 | 10 |
| SU1-AM-03 | Ve | 2026-10-19 08:15 | 08:15:38 | 2026-10-29 09:39 | 09:39:58 | 8 (R) |
| SU1-AM-04 | Sa | 2026-03-08 09:34 | 09:34:35 | 2026-04-12 00:04 | 00:04:59 | 15 |
| SU1-AM-05 | Ma | 2025-11-06 23:51 | 23:51:11 | 2026-03-26 14:07 | 14:07:06 | 17 |
| SU1-AM-06 | Me | 2025-12-28 00:15 | 00:15:04.5 | 2026-02-10 04:16 | 04:16:00 | 14 |
| SU1-AM-07 | Me | 2026-02-28 22:07 | 22:07:48 | 2026-03-13 22:09 | 22:09:58 | 12 (R) |
| SU1-AM-08 | Me | 2026-05-01 23:16 | 23:16:46 | 2026-05-26 23:24 | 23:24:09 | 14 |
| SU1-AM-09 | Me | 2026-07-05 09:12 | 09:12:41 | 2026-07-21 14:08 | 14:08:27 | 12 (R) |
| SU1-AM-10 | Me | 2026-08-14 01:28 | 01:28:26 | 2026-09-13 18:35 | 18:35:57 | 14 |
| SU1-AM-11 | Me | 2026-10-30 06:04 | 06:04:13 | 2026-11-10 15:54 | 15:54:10 | 12 (R) |
| SU1-AM-12 | Me | 2026-12-07 00:55 | 00:55:00.06 | 2027-01-23 18:51 | 18:51:45 | 14 |

These 24 instants are also the evidence for the SU3 vector SU3-AM-ORBS. AM-COMB prints seven numbers: one orb each for
Jupiter (11), Saturn (15) and Mars (17), and a direct and a retrograde orb for Venus (10, 8) and Mercury (14, 12); its
R periods use 12 (Me) and 8 (Ve). SU3-AM-ORBS asserts exactly these seven against `combustionOrbs` under the default
settings: Me {14, 12}, Ve {10, 8}, and the direct orbs Ma 17, Ju 11, Sa 15. The retrograde orbs of Mars, Jupiter and
Saturn are not printed, so they are not asserted (those grahas are retrograde only at |e| ≥ 108°, §2.11, far beyond
any orb, so the page has no retrograde period that would show them).
VM-COMB corroborates SU1-AM-03 in Nepal time (2026-10-19 08:31 and 10-29 09:55 NPT; the check, 08:30:38 and
09:54:58 NPT, rounds to them); not asserted.

### 7.5 The orb switch at a station (derived; §2.4 item 4)

Settings: `core.combustion.orbs.Me = {direct: 15, retrograde: 12}`, `useRetrogradeOrbs` on. Mercury stations
retrograde at |e| = 14.888° (between the two orbs), so C turns false at the station itself. **Working**
(`$SCRATCH/irsu/pac_switch.py`): PAC-NL26 rows 02-22 … 03-01 (0h TT), e_k = +17.709915, +17.310709, +16.757170,
+16.043700, +15.167058, +14.126714, +12.925216, +11.568422 (from λ_Me 326 51 5.7342 … 327 44 56.5207 and λ_Su
309 8 30.0392 … 316 10 50.2027, printed); 8-point Lagrange; the station instant is E13A-X's.

| Id | Event | TT | UT | e | Tolerance |
|---|---|---|---|---|---|
| SU1-SWITCH-1 | asta (e falls through 15, direct orb) | 2026-02-26 04:07:18.5 | 04:06:09.6 | +15 | ±10 s (a crossing, as transits §10); check 04:06:09.9 |
| SU1-SWITCH-2 | stationRetro, then udaya at the same instant (switch to 12) | 2026-02-26 06:48:37.8 | 06:47:28.9 | +14.888424 | ±60 s, e ±0.0005° (as the E13A-X stations); check 06:47:30.7, +14.888406 |
| SU1-SWITCH-3 | asta (e falls through 12, retrograde orb) | 2026-02-28 16:38:56.9 | 16:37:48.0 | +12 | AM-COMB SU1-AM-07 (published: 22:07 IST) |

Order at 06:47:28.9: `stationRetro` before `udaya` (§2.5). The asta arcs around them: `[02-26 04:06:09.6,
02-26 06:47:28.9)` and `[02-28 16:37:48.0, 03-13 16:39:58)` (the second ends at AM-07's udaya, unchanged: the
retrograde orb is still 12). With the default orbs only SU1-SWITCH-3 and that second arc exist (14.888 ≥ 14).

### 7.6 Whole cycles (§2.3–§2.7)

Assembled from the vectors above, so each instant keeps its own source and tolerance; the structure (the order of
events, the legs, the arcs, the flags, `legAt`) is asserted exactly.

- **SU1-ME-2026A** (the Mercury cycle of §2.10): start NAO-01, then AM-06 udaya, GE-01, the E13A-X station R
  02-26, AM-07 asta, NAO-02, AM-07 udaya, the E13A-X station D 03-20, GE-02, AM-08 asta; end NAO-03. Requests at
  2026-01-21 16:00 UT, 03-01 00:00 UT and 05-14 14:00 UT give the same reply with `legAt` far, near, far. Ten events;
  ids `Me.2461062.conjSup.0`, `Me.2461062.udaya.0`, `Me.2461062.maxElongEast.0`, `Me.2461062.stationRetro.0`,
  `Me.2461062.asta.0`, `Me.2461062.conjInf.0`, `Me.2461062.udaya.1`, `Me.2461062.stationDirect.0`,
  `Me.2461062.maxElongWest.0`, `Me.2461062.asta.1`. Sweeps: +18.0865, −45.8574, +27.7709 (each ±1e-4 against the
  derived values, which carry the GE tolerance).
- **SU1-VE-2026** (prefix of the Venus cycle starting at NAO-07): conjSup, AM-02 udaya, GE-07, station R 10-03,
  AM-03 asta, NAO-08, AM-03 udaya, station D 11-14, GE-08, in this order; the first arc is asta `[start, AM-02 udaya)`
  clipStart. (The cycle ends in August 2027, beyond the published tables, so `end` is not asserted.)
- **SU1-MO-2026-11** (the lunation from the new moon of 2026-11-09; NAO-MP and derived from PAC-NL26 rows 11-06 …
  11-13 and 12-05 … 12-12 as in §7.3, `$SCRATCH/irsu/pac_moon*.py`): start 2026-11-09 07:02 UT (NAO 16:02 JST;
  derived 07:02:06.9 UT); `udaya` 2026-11-10 08:30:37.2 UT (e = +12; derived, ±10 s); `opposition` 11-24 14:54 UT
  (NAO 23:54 JST); `asta` 2026-12-07 22:43:03.5 UT (e = −12; derived, ±10 s); end 2026-12-09 00:52 UT (NAO 09:52
  JST). One leg, `leg: null`, sense east, sweep 360 ± 1e-6 (e(start) and e(end) are both within 1.7e-7° of 0); arcs
  asta `[start, 11-10 08:30:37.2)` clipStart and asta `[12-07 22:43:03.5, end)` clipEnd; `legAt: null`.
- **SU1-JU-2026** (the Jupiter cycle ending at NAO-11; its 2025 start is not asserted): its events from 2026-01-01
  on are NAO-10 opposition, the E13A-X station D 03-11 and AM-01 asta, in this order; end NAO-11; the last arc is asta
  `[AM-01 asta, end)` clipEnd. **SU1-SA-2026** (the cycle starting at NAO-12; its 2027 end is not asserted): NAO-12,
  AM-04 udaya, the E13A-X station R 07-26, NAO-13 opposition, the E13A-X station D 12-11, in this order; the cycle
  before it ends at NAO-12 with AM-04 asta its last event. **SU1-MA-2026**: the cycle starting at NAO-09 has AM-05
  udaya as its second event; the cycle before it ends at NAO-09, with AM-05 asta its last event and asta
  `[AM-05 asta, end)` clipEnd its last arc. Leg `null`, sense west, in all three.

### 7.7 Contrasts (published; `asserted: false`)

They record definitions SU1 does not follow, so that nobody "fixes" SU1 against them. Only the source's side is
published. SU1's side is a vector of §7.2 or §7.3, which the record names (`su1.from`) and does not restate; the test
finds SU1's event with that vector's tolerance.

- **Angular greatest elongation** (NAO-PH, JST): Me E 02-20 03h 18°07′ (SU1-GE-01: 02-19 23:35 JST, 18.0865°); Me W
  04-04 07h 27°49′ (GE-02: 03:48 JST, 27.7709°); Me E 06-16 05h 24°31′ (GE-03: 07:40 JST, 24.4978°); Me W 08-02 17h
  19°28′ (GE-04: 22:54 JST, 19.3901°); Me E 10-12 19h 25°10′ (GE-05: 14:50 JST, 25.0045°); Me W 11-21 08h 19°37′
  (GE-06: 09:33 JST, 19.4841°); Ve E 08-15 15h 45°53′ (GE-07: 06:58 JST, 45.8760°). The angular distance includes the
  latitude, so its extremum differs by up to about 8 h and 0.16° (NAO prints the hour).
- **Stations in right ascension** (NAO-PH): e.g. Me 02-26 01:46 JST against the sidereal-longitude station 02-26
  06:48:37.8 TT (SU1-ST-PAC, E13A-X); Sa 07-28 08:09 JST against 07-26 18:59:11.2 TT.
- **Observed heliacal setting and rising** (DRIK-ASTA, New Delhi): Śukra asta 2025-03-19 19:00 IST to 03-23 05:52 IST
  and 2025-12-11 06:35 IST to 2026-02-01 18:27 IST. At those instants |e| is 5.6°, 0.05°, 6.4° and 6.2° (check), not
  the 8° or 10° of the rule: the page computes visibility for an observer. SU1's are AM-COMB's (2025-11-26 to
  2026-02-17). Only the published instants are expected values: at each, |e| is more than 1° inside Venus's orb, no
  SU1 asta or udaya lies within a day, and SU1's asta span contains Drik's. The |e| values above are checks and are
  not asserted.

### 7.8 The birth-day window (derived from the vectors above; §4)

Births in Asia/Kolkata (IST, UT+5:30) with an unknown time, default settings unless stated; the window of a date D is
`[D 00:00 IST, D+1 00:00 IST)` (unknown-time UT-3), so U0 = D−1 18:30 UT.

- **SU1-UT-1, one request** (D = 2026-02-26, Mercury): A = the cycle of SU1-ME-2026A (`A.end` 2026-05-14 ≥ U1), so
  no second request. The one C/R event in the window is `stationRetro` at 06:47:29 UT (E13A-X ±60 s): R reads direct
  until 12:17 IST and retrograde from then. e falls all day, from +15.3817 at U0 to +14.888 at the station and
  +14.3786 at U1 (check, `$SCRATCH/irsu/ut_check.py`), so C is false all day: above the direct orb 14 before the
  station and above the retrograde orb 12 after it. With Mercury's orbs {direct 15, retrograde 12} (§7.5): `asta`
  04:06:10 UT and `udaya` 06:47:29 UT, so C reads combust from 09:36 IST until 12:17 IST. The window lies inside the
  near leg (GE-01 is before it, GE-02 after it): `A.legAt` is `near`, sense west, all day, with no lane change.
- **SU1-UT-2, two requests** (D = 2026-12-09, the Moon): A = the lunation ending at the new moon 2026-12-09 00:52 UT
  (NAO-MP; 06:22 IST), inside the window, so S16 asks again at U1, and B is the lunation from A.end
  (`B.start = A.end`). No C/R event lies in the window: A's last asta (2026-12-07 22:43:03.5 UT, §7.6, derived) is
  before U0, and B's first udaya (2026-12-10 03:16:33 UT, e = +12; check only, `$SCRATCH/irsu/ut_check.py`) is after
  U1. e runs from −2.9089 at U0 through 0 to +8.0247 at U1 (check), so C reads combust all day. A new synodic cycle
  begins in the day (T1-10 States). A and B each have one leg, `leg: null`, sense east: no lane or chevron change.
- **SU1-UT-3, a lane change** (D = 2026-02-19, Mercury): A = the cycle of SU1-ME-2026A again (`A.end` 2026-05-14 ≥
  U1), so no second request. U0 = 2026-02-18 18:30 UT lies before GE-01, so `A.legAt` is `far`. The one lane and
  chevron change in the window is GE-01, the `maxElongEast` at 14:35:21.0 UT (derived, §7.3, ±30 s; 20:05 IST): the
  far lane with sense east until then, the near lane with sense west from then (§4 item 4). No C/R event lies in the
  window: Mercury is direct all day (it stations on 02-26), and e stays above the direct orb 14, from +18.0444 at U0
  to +18.0865 at GE-01 and +18.0849 at U1 (check, `$SCRATCH/irsu-fix1/ut3/ut3_check.py`), so C is false all day.
  Reading `A.legAt` alone would draw the capsule on the far lane all day with an eastward chevron, and speak "far
  side": the value at U0 shown as known for the whole day (R-K).

## 8. Cross-check

### 8.1 Extension: `synodic-ext` (ARCHITECTURE text; IC §13)

Top-level key `"synodic-ext"` of each case in the canonical dump (same case input, same fixed ΔT). TypeScript:
`src/engine/dumpExt/synodic.ts` `synodicExtDump`; oracle: `oracle/py/synodic.py` `synodic_ext`. Rules: this file
(IR-SU §2). Settings: the defaults with the case's calc patch.

```
"synodic-ext": {
  "jd_ut": <the case's jd_ut>,
  "cycles": [                                      // Mo, Ma, Me, Ju, Ve, Sa, in this order, each asked at jd_ut
    { "body": "Me", "start_jd", "end_jd", "leg_at": "far" | "near" | null,
      "legs":   [ { "leg", "t0_jd", "t1_jd", "e0", "e1", "sweep", "sense" } ],
      "events": [ { "id", "kind", "t_jd", "e", "lon" } ],
      "arcs":   [ { "kind", "t0_jd", "t1_jd", "e0", "e1", "clip_start", "clip_end" } ] }
  | { "body": "Ma", "error": "DATE_OUT_OF_RANGE" }  // a refused cycle: the error code only, same on both sides
  ]
}
```

- **Errors.** A cycle that SU1 refuses with DATE_OUT_OF_RANGE (§1) is the row
  `{ "body", "error": "DATE_OUT_OF_RANGE" }`. That is the only error a row carries. Any other error of SU1 (none is
  expected: the bodies, the instant and the case's settings are valid, and INTERNAL marks a broken assumption, §1)
  fails the whole section, which the runner writes as null with a note on stderr, as for every section that throws
  (`dumpExtSections`, `oracle/dump.py`). compare.py counts a section null on both sides as a mismatch, so such an error
  cannot pass the cross-check unseen, as two equal error rows would.
- Lists in the reply's order (§2.5, §2.6, §2.7).
- `TOLERANCE(path)` in `synodic.py` (read by compare.py): keys ending in `_jd` 1e-5 d; `e`, `e0`, `e1` and `lon` 1e-6°
  circular; `sweep` 1e-6; any other float 1e-9; integers, booleans and strings (`id`, `kind`, `leg`, `sense`,
  `error`) exact; list lengths exact. These are the `transits-ext` tolerances (transits §8): both sides bisect the same
  brackets.
- `VARIANTS['synodic-ext']`: `core.combustion.measure`, `core.combustion.useRetrogradeOrbs`,
  `core.combustion.saturnOrb`, `core.combustion.orbs.<P>.direct` and `.retrograde` for P of Mo, Ma, Me, Ju, Ve, and
  `core.positions.topocentric`. Like `transits.py`, the module does not declare `core.ayanamsa.mode` (it waits on
  astro.PENDING_LEAVES, AC §6.6), although e does not depend on it.
- Cost: about 7 000 position calls per case (the six cycles; Mars about 2 000, Venus about 1 700), roughly half of
  `transits-ext`'s 12 500 (transits §3.9).
- `ORACLE_EXT_SECTION_KEYS['synodic-ext'] = ['jd_ut', 'cycles']` (**Request 3**, ruling 16).

### 8.2 `graha-ext` gains `combustionOrbs` (SU3)

`graha-ext` (vargas §1.5.5) gains a fourth key, after `yuddhaExcluded`: `combustionOrbs`, the nine grahas Su … Ke in
order, each `{direct, retrograde}`, or `null` for a graha whose record has `orbs: null` (Su, Ra, Ke; §3). Compared
exactly (the numbers are settings). The oracle
(`dignity.py`): `combustion_orbs(p, s)` implements §3; `GRAHA_DEFAULTS` gains the ten leaves
`core.combustion.orbs.<P>.direct` / `.retrograde` (defaults as `src/shared/settings/sky.ts`; each a number in
[0, 30], validated as the TypeScript schema does), and `combustion()` reads the orbs from them instead of the fixed
`COMBUSTION_ORBS` table, which goes (it would be dead code). `VARIANTS['graha-ext']` is `sorted(GRAHA_DEFAULTS)`, so it
gains them. The key lists that name `graha-ext`'s keys change with it (**Request 3**).

### 8.3 Variant sweeps (IR-SU's files)

- `oracle/variants/synodic.json`, sections `["synodic-ext", "graha-ext"]` (leaves both modules implement):
  1. `{"core":{"combustion":{"useRetrogradeOrbs":false}}}`
  2. `{"core":{"combustion":{"saturnOrb":16}}}`
  3. `{"core":{"combustion":{"orbs":{"Me":{"direct":15,"retrograde":12},"Ve":{"direct":29,"retrograde":8}}}}}`
     (orb switches at the stations with |e| below 15 (Me) or 29 (Ve))
  4. `{"core":{"combustion":{"orbs":{"Mo":{"direct":0,"retrograde":0},"Ma":{"direct":30,"retrograde":0},"Me":{"direct":30,"retrograde":30},"Ju":{"direct":0,"retrograde":30},"Ve":{"direct":30,"retrograde":30}}}}}`
     (no combustion; combustion through the whole Mercury cycle, cut at the leg ends)
  5. `{"core":{"combustion":{"useRetrogradeOrbs":false,"orbs":{"Me":{"direct":20,"retrograde":5}}}}}`
     (`orbs.retrograde` reported as the direct orb)
- `oracle/variants/synodic-frame.json`, sections `["synodic-ext"]` (`graha-ext`'s oracle implements neither leaf):
  1. `{"core":{"positions":{"topocentric":true}}}`
  2. `{"core":{"combustion":{"measure":"kalamsha"}}}`
  3. `{"core":{"positions":{"topocentric":true},"combustion":{"orbs":{"Me":{"direct":15,"retrograde":12}}}}}`

### 8.4 `series-ext` gains `sense` (§4.1)

Each entry of `series-ext`'s `transit.elongation` list (IR-SKY §8.1; the window [jd_ut, jd_ut + 8.3]) gains a fourth
key after `patches`, the field of §4.1:

```
"sense": null                                                    // Ra and Ke
       | { "at_start": "east" | "west",
           "turns": [ { "t_jd": <g>, "sense": "east" | "west" } ] }  // Mo, Ma, Me, Ju, Ve, Sa: the turns with
                                                                     // S < g < E, in order (none for Mo, Ma, Ju, Sa)
```

- Tolerances: `t_jd` 1e-5 d (both sides bisect the same brackets, as `synodic-ext`'s `_jd` keys, §8.1); `at_start`
  and `sense` exact; the list length exact.
- Owners: the dump unit `src/engine/dumpExt/series.ts` and IR-SKY §8.1 (IR-SKY, **Request 15**; IR-SU edits the
  dump unit and `test/engine/series-dump.test.ts` under SCOPE C30); the oracle's `transit_series` and `series_ext` in
  `oracle/py/series.py`, through `leg_sense` in `oracle/py/synodic.py` (IR-SU-oracle). Both sides land together: the
  leaf on one side alone is a cross-check mismatch on every case. SCOPE C29 changes the leaf of Mo, Ma, Ju and Sa
  from `null` to an object, on both sides together (**Request 19**, applied 2026-12-13: the 100-case cross-check is
  at 0 mismatches on the leaf).
- A turn falls in about one case in seven for Mercury (a greatest elongation every 58 days on average, against the
  8.3-day window) and one in thirty-five for Venus (two in 584 days). The 100 cases of seed 4242 hold 13 Mercury turns
  and 3 Venus turns, one per case, 7 to `west` and 9 to `east` (COMPUTED with the engine), so they meet both senses
  and both bodies. Every case also carries the four objects of Mo (`east`), Ma, Ju and Sa (`west`), with no turn.

## 9. Tests

TypeScript (`test/instruments/synodic*.test.ts`, `test/dignity/combustion-orbs.test.ts`) and the oracle
(`oracle/tests/test_synodic.py`, `test_combustion_orbs.py`) each assert, from their own implementation:

1. Every vector of §7 with its tolerance (`asserted: false` ones assert the stated difference instead).
2. **Invariance**: for each body, the replies at 40 random instants of one cycle are deep-equal except `legAt`.
3. **Ledger agreement**: SU1's stations equal `transitLedger`'s, bit for bit, on a window with an integer-JD t0, under
   geocentric and topocentric settings (TypeScript only).
4. **Chart agreement** (geocentric, longitude measure, 2020–2030, all six bodies): for every `asta` / `udaya` at t,
   `computeChart`'s `dignity.combustion[P].combust` is false at t − 1 s and true at t + 1 s for asta, the reverse for
   udaya (the §5.3 "within 1 s"; TypeScript only).
5. **Structure**: the per-body kinds and order of §2.11; `start ≤` every event `< end`; ids unique; legs tile
   `[start, end)`; each Me/Ve arc inside one leg; asta and udaya alternate from `C(start)`; `abs(e)` = orb within 1e-6°
   at asta and udaya; vakra arcs between a `stationRetro` and the next `stationDirect`. The §2.7 pairing also under
   the orb patches of §8.3 that switch the orb at a station (Mercury and Venus, 2020–2030): the asta and udaya events
   alternate from `C(start)` and the stations from the first piece's motion.
6. **Refusals**: Su, Ra, Ke INVALID_INPUT; NaN INVALID_INPUT; invalid settings INVALID_SETTINGS; a raised signal
   CANCELLED. Range (COMPUTED: the first Mars conjunction of the range lies in the grid interval [2379157, 2379158],
   at 1801-10-23 12:53 UT, and the last in [2597549, 2597550], at 2399-09-30 21:26 UT, as §1's table gives them):
   Mars at JD_UT_MIN + 100 and at JD_UT_MAX − 10 is DATE_OUT_OF_RANGE; Mars at 2379200 and at 2597500 is served.
   **§1's table**, read from this file, for every body: a request a day before its first served instant and a day
   after its last is DATE_OUT_OF_RANGE; a request a day after the first is served with that conjunction as its
   `start`, and a day before the last with it as its `end`, each within 30 s of the printed minute (rounded). The
   refused sets of §1 at every UT instant a birth dated D can have: 1800-06-01 Ma, Ju, Ve, Sa; 2399-06-01 Ju, Ve.
   These instants lie in [D − 2 d, D + 5 d), D the date's 00:00 UT, so each side asserts that no row of §1's table
   has an end inside that span and that the set holds at both of its ends. The span is that wide because a clock's
   offset is under 28 h in magnitude (fixed offsets within ±18 h, the IPC and engine limit of astro-core §4.1; tzdb
   offsets within 15:56:08 of UTC, at Asia/Manila before 1845; LM-4's birthplace mean time within 12 h of its zone's
   offset, astro-core §4.4, which the engine takes for any birthplace: 1800-06-01 00:00 under America/Metlakatla at
   0° E is +24:00, so 1800-05-31 00:00 UT, and 23:59 under Asia/Manila at 40° W is −26:40, so 1800-06-03 02:39 UT;
   COMPUTED), and an iṣṭakāla dated D lies in a Vedic day that begins at D's sunrise, dated in local mean time
   (IK-3), and is shorter than 2 d (astro-core §4.1.1 IK-7 step 3). Each side also asserts the set at those two
   births of 1800-06-01 and, on both dates, at D 00:00 under +18 h and at D 23:59 under −18 h. The mixed birth days
   of §4 item 6 (Mars, New Delhi 77.209° E, an unknown time; U1 = U0 + 1 d): on 1801-10-23 (local mean time,
   U0 = 1801-10-22 18:51:09.84 UT) the request at U0 is refused and one at U1 is served, its `start` (the first
   served conjunction) inside the window; on 2399-10-01 (IST, U0 = 2399-09-30 18:30 UT) the request at U0 is served,
   its `end` (the last served conjunction) lies inside the window, and the request at U1 is refused.
7. **Unknown time**: the same reply with `timeKnown: false` and with any birth time; the §4 rule applied to the three
   windows of §7.8 gives their request counts, their C/R change times and their lane and chevron change times
   (TypeScript only; S16 owns the window).
8. **Frames**: under topocentric settings, the stations and greatest elongations equal the geocentric ones bit for bit;
   over 2020–2030, at the five survey observers of §2.11 and at the observer where the grid found each maximum (0° N
   20° E, 0° N 30° E, 5° N 65° W), the lane-end overshoot and the Moon's conjunction offset are within the §2.11
   bounds (0.0007°, 0.005°, 2.0 h) and reach at least 98 % of the grid's maxima (0.00065°, 0.0045°, 1.993 h), so that
   a bound met only at a few observers cannot pass; under kālāṃśa there are no asta, udaya or asta arcs and everything
   else equals the longitude reply.
9. **SU3**: `combustionOrbs` over the variant patches of §8.3, the §3 invariant on every chart of the 500 cases, `null`
   from `combustionOrbs` and `orbs: null` on the records of Su, Ra and Ke (`null` in the dump, §8.2), the same numbers
   under kālāṃśa, and no `orbs` key in `indeterminate` (`ChartResult.indeterminate`).
10. **The cross-check section** (§8.1): its keys and order; a cycle beyond the ephemeris range is the error row; any
    other error of SU1 fails the section instead of becoming a row.
11. **SU2's leg sense** (§4.1): `sense` an object for Mo, Ma, Me, Ju, Ve and Sa and `null` for Ra and Ke; for all six
    over 2020–2030 (one window over the whole span, windows of 1, 8.3 and 40 days at random instants, a quarter of them
    starting on an integer JD, and windows that start or end exactly at a greatest elongation of Me or Ve), `atStart` the
    `sense` of SU1's leg that holds S and `turns` SU1's `maxElongEast` (`west`) and `maxElongWest` (`east`) with
    S < jdUt < E, bit for bit (no turn for Mo, Ma, Ju and Sa); the same field under topocentric settings; over the birth
    days of §7.8, the sense at U0 and the lane changes of §4 item 4 (the Moon of SU1-UT-2 `east`, no change); for Mo,
    Ma, Ju and Sa, r's sign at every point of the step-1 grid of the whole range, the series' field over windows at
    both range ends, and `west` for Ma, Ju and Sa where SU1 refuses them on 1800-06-01 and Ju on 2399-06-01, Ma at
    Request 14's Transit-mode chart of 1801-10-01 12:00 UT, and `east` for the Moon where SU1 refuses it; where SU1
    refuses, §4.1's COMPUTED turns within 1 ms (Mercury's of 1800-01-17 as below), with SU1 refusing at each of them,
    and the Request 14 test charts
    (2399-04-01: Venus `west`; 1800-06-01: Venus `east`;
    2399-02-16 at New Delhi with an unknown time: Venus `east` at U0, turning `west` at 09:22:06.839 UT; 2399-10-03 at
    New Delhi with an unknown time, Mercury's mixed day: `east` all day); Mercury's turn `east` of 2399-12-27
    11:14:59.237 UT within 1 ms, SU1 refusing there; its turn `east` of 1800-01-17, the only turn over [`JD_UT_MIN`,
    1800-02-01 00:00:00 UT] (`atStart` `west`), in the grid pair [2378512, 2378513], SU1 refusing there, each side in
    its own time scale (§4.1: the two ΔT models differ by 0.275 s there, and the zero of r is a band 5.7 ms wide):
    TypeScript at 1800-01-17 09:38:05.913 UT within 1 ms; the oracle in TT, its turn plus its own ΔT within 7 ms of the
    engine's turn plus the engine's ΔT (18.607 s), TT JD 2378512.901672679 (a bisection ends within `refine`'s last
    step, 0.64 ms, after a sign change in the band, so two of them lie at most the band's width plus that step apart;
    the oracle's lies 4.2 ms from it, §4.1); Request 14's
    Transit-mode chart near the range end, 2399-11-20 12:00 UT (Mercury refused, `west`; Venus refused, `east`; Mars
    and Jupiter refused, `west`; the Moon and Saturn served); the transit chart's span to the second (§4.1; the chart
    itself TypeScript only: it is the renderer's `computeChart` request dated in UTC, and the bound it meets is
    astro-core §1.3.1 item 4's, which each side's astro-core tests hold): refused with DATE_OUT_OF_RANGE at 1800-01-31
    23:59:59 UT and at 2399-12-01 00:00:00 UT, served at 1800-02-01 00:00:00 UT and at 2399-11-30 23:59:59 UT, where
    Mercury is refused and `west`; at the two instants just outside that span, which Request 14's Tests refuse as
    Transit instants (SCOPE C90) and which birth instants reach (§4.1), SU1's refusals and the senses of
    §4.1's gaps (2399-12-01 00:00:00 UT: Ma, Me, Ju and Ve refused, Mo and Sa served, Me `west`, Ve `east`;
    1800-01-31 23:59:59 UT: Ma, Me, Ju, Ve and Sa refused, Mo served, Me and Ve `east`); beyond the range (§4.1), at
    1799-12-31 12:00 UT and at 2400-01-01 12:00 UT, SU1 refusing each of the six and SU2 over a minute from the
    instant refusing, each with DATE_OUT_OF_RANGE; windows
    at both range ends (the points the series passes are item 1's, with S in place of floor(S) and E in
    place of ceil(E), and inside the range the integers from floor(S) to ceil(E); a turn in such an end pair is found; a
    120-day Mercury window that reaches a range end gives the turns of the same window cut at the nearest integer); and
    the boundary cases of the rule (a turn at exactly S is `atStart`'s, one at exactly E is left out, r = 0 is `west`, a
    repeated point counts once). §4.1's cost is held by IR-SKY's `test/engine/series-evals.test.ts` (TypeScript
    only): no evaluation for Mo, Ma, Ju and Sa under geocentric settings, under topocentric settings one geocentric
    call per point for each body and one for the Sun, shared, and 54 per turn.
12. **Request 14's C days** (TypeScript only; the C state is S16's and the key is UT-7.2's, Request 16): on
    2399-04-29 (Venus's orbs {0.03, 0.03}) and 2399-11-18 (Mercury's orbs {22.738147, 22.738147}) at New Delhi with an
    unknown time, SU1 refuses the graha at U0 and at U1; the chart's `combust` is the same at the 25 samples
    `t_0 … t_24` of UT-7.1(a) (false for Venus, true for Mercury), and it changes and returns within 1 s of Request
    14's COMPUTED instants, both inside one sample step: the day's C varies where no sample sees it. Request 16's
    geocentric half has landed (UT-7.2 test (c), 2026-12-13), so the chart's `indeterminate` lists
    `dignity.combustion.Ve` on 2399-04-29 and `dignity.combustion.Me` on 2399-11-18, and Request 14's state reads C
    varying there. Under topocentric settings, on 2399-04-06 at 40° S 140° E (UTC−6:15) with Venus's orbs {29.5, 30}
    and an unknown time (Request 16, third case; it waits on Request 7): SU1 refuses Venus at U0 and at U1; at the 25
    samples Venus is direct and not combust; at 23:30 local time, inside the last step, the chart reads it retrograde
    with the orb 30 and combust; `unknownTime.arcs.Ve.stations` is empty and `dignity.combustion.Ve` is not listed (ST
    reads the topocentric speed's sign at the samples and misses both turns); the geocentric speed is direct at the
    samples and at that instant (so with Request 7 Venus is not combust all day, the key rightly unlisted, and this
    case then asserts that instead).
13. **Request 14's cost (1), the Pañcāṅga day** (TypeScript only; W is panchanga §15.0.3's, and its own tests are the
    panchanga lanes'; these are the figures Request 14 states). `dayPanchanga` under the default settings, at each
    place's zone: for the day dated 2399-11-30, W.end within 1 ms of the stated instant and whether it falls after
    2399-12-01 00:00 UT, with whether sr0 and sr1 exist and whether 2399-12-01 has a sunrise of its own
    (`sunriseOnCivilDate` on the record's k) (Greenwich, New Delhi and New York through the sunrise of 2399-12-01;
    68.29° N 15° E through sr0 + 1 d, with no sunrise in window n + 1; 68.30° S 120° W on Etc/GMT+8 through sr1, which
    falls before 2399-12-01's local-mean midnight, so that 2399-12-01 has no sunrise of its own; Utqiaġvik through its
    local-mean midnight, with no sunrise on 2399-11-30; Tokyo, 68.35° S 0° on Etc/UTC through sr1 with no sunrise of
    2399-12-01's own, and 71° N 178.5° W on Asia/Anadyr's clock with no sunrise, not after); for the day dated
    1800-02-01, W.start within 1 ms and whether it falls before 1800-02-01 00:00 UT (Tokyo and, on clocks a day ahead
    of local mean time, Utqiaġvik and Sitka through their sunrises; Longyearbyen through its local-mean midnight, with
    no sunrise; Greenwich, New Delhi and New York not before).

## 10. Bench budget

- **IC §14 line 15**: `synodicCycle` at the reference chart's t₀, each of Ma, Me, Ju, Ve and Sa in turn, on host A,
  p95 ≤ 150 ms per request, on landing. Measured in IR-SU's TypeScript step: host p95 8.56 ms (engine 8.29 ms,
  overhead 0.41 ms).
- **The Moon and topocentric settings** (not bench lines; MEASURED by a scratch timing of the engine in-process,
  `$SCRATCH/irsu-fix1/bench/timing.ts`, 2026-12-11: New Delhi, 20 requests per body at instants 37.3 days apart after
  one warm-up, p95 of 20; host A adds about 0.4 ms, line 15's overhead). At a load average of 17.7–18.0 on 11 cores
  every p95 is within 150 ms: geocentric Mo 3.7, Ma 22.0, Me 10.5, Ju 14.5, Ve 27.0, Sa 17.6 ms; topocentric Mo 14.2,
  Ma 75.8, Me 30.3, Ju 80.7, Ve 88.9, Sa 41.1 ms. At 39.5–41.0 the geocentric p95 stay within it (the largest Ma
  130.1 ms) but the topocentric ones of Ju (219.1 ms), Ve (293.3), Sa (296.7) and Ma (357.3) do not; Mo 90.5 and Me
  143.6 do. A topocentric request costs 2–6 times a geocentric one, mostly because SE's topocentric call with
  `SEFLG_SPEED` costs about 4 times one without (110–126 µs against 30–35 µs per call at a load of 42;
  `$SCRATCH/irsu-fix1/bench/micro.cjs`), and SU1 never reads the topocentric speed (§0.3; Request 12).
- **Expected cost** (derived from §2): one geocentric grid point is 2 position calls (P and the Sun; each gives λ and
  speed). Under topocentric settings it is 2 for the Moon (no speed is read, astro-core §7.1), 3 for Ma, Ju and Sa
  (plus P's geocentric speed) and 4 for Me and Ve (plus the Sun's). A cycle has at most 806 grid points (Mars). Each
  event costs about 27 halvings (1 day to 1 ms) of 1 or 2 calls. Mars: about 1 612 + 7 × 27 × 2 ≈ 2 000 calls
  geocentric; Venus about 3 000 topocentric, half of them topocentric calls. At the measured 4.5–9 µs per geocentric
  call under load (transits §3.9) Mars costs about 9–18 ms; Venus under topocentric settings costs several times its
  geocentric figure (above). The 150 ms budget is the S16 plan's per-call figure (INSTRUMENTS-PORT §6.8 Performance:
  the k-th graha at k × 150 + 50 ms).
- SU3 adds nine object spreads per chart: nothing measurable.

## 11. Requests (files outside IR-SU's)

**Status (2026-12-16).** Applied: Requests 1 and 2 (INT; IC §18.10 and §18.11: the types now admit `null`, and the
typecheck names neither `synodic.ts` nor `dignity.ts`), 3 (`dump.test.ts:55`, `graha-ext.test.ts:34`,
`test_graha_e7a.py:729–739`), 4's `graha-ext` note (`docs/ARCHITECTURE.md:586–589`), 5 (`INSTRUMENTS-PORT.md:575`), the
first five bullets of 6 (in INSTRUMENTS-PORT §6.8 and INSTRUMENTS T1-10, at the lines each names), 8 (IR-SKY's frame of
`eRate`), 9 (the help text of `settingsMeta/sky.ts`), 10 (`instrument-contracts.test.ts`), 11 (vargas §1.5.5), the three
lines Request 13 first named, 15 (remedy (a), SCOPE C30: both sides emit the leaf), 17 (PORT §5.2,
`INSTRUMENTS-PORT.md:553–558`, as IC §2 stood under C3), 18 (IR-SKY §3.7 and the `series.ts` header; IR-SKY §10 SU-18),
19 (IR-SU-oracle: C29 in `leg_sense`, with IR-SKY §10 R29 in the same round), 16's geocentric half (UT-7.2 test (c):
rules A and B and a station's two readings) and 16's topocentric rule B (SCOPE C68; INT, Port-C wave 3: UT-7.2 test (c),
`combustPoints` and `combust_points` on the state walk's six sub-steps, a TS and an oracle vector at New Delhi
2023-10-26; not provably exact, C68), 20 (the orchestrator, 2026-12-15: both of its confirming commands pass), 21 and
22 (IR-SU-oracle, 2026-12-14: `test_synodic.py` `test_sense_where_su1_refuses` reads the Transit-mode chart of
2399-11-20 12:00 UT, and `test_sense_transit_gaps` holds §9 item 11's clauses for Mercury's turn of 1800-01-17 in TT,
the two instants outside the transit chart's span, its last instant and the instants beyond the range; 22's docstring
under C90, 2026-12-15, and the stale parenthesis dropped, `test_synodic.py:1474–1476`, checked 2026-12-16), and 23's
IK, S14, S15, S16, S18 and orchestrator parts (2026-12-14 and 2026-12-15: C90's bound in `setInstant`, read to the
millisecond, its unit test and IK.md §10's bullet, the kit's status announcing each refusal, each writer bound, and
PORT §4.8's sentence; S15's cost in terms of the Pañcāṅga day's window W, IN-orrery §5; S16's three edge steps, run on
the reference chart at Chennai, which Request 14's Tests now admit, and delta 88's bus instants read to the
millisecond; 2026-12-16: IK's summary of the cost, `IK.md:603–604`, and delta 88's sentence on the Chennai form,
`IN-suryantara.md:1116–1118`). Open: 4's "Extension: synodic-ext" fold (INT, in 2B,
`ARCHITECTURE.md:584–585`), 6's last bullet (the rule line under topocentric settings at a station; the orchestrator,
then S16), 7, 12, the lines Request 13 now adds, 14 (its three rulings are made, SCOPE C2, C3 and C29, and the field C3
and C29 name has landed in the engine, §4.1; the state itself is S16's; its C is exact under geocentric settings, and
under topocentric settings waits on 7, and then is not provably exact near a greatest elongation of Mercury or Venus,
C68; its Transit mode where no transit chart exists is ruled, SCOPE C90, option (a), and has landed). No ruling is
owed. The 100-case cross-check is at 0 mismatches on every IR-SU leaf, the `sense` of all six grahas
included (`$SCRATCH/check-92526/xcheck-compare.log`, seed 4242), so C30's acceptance is met.

1. **Applied.** **Orchestrator ruling, then INT, before IR-SU's merge** (IC §18.10): `src/shared/types/instruments.ts`:
   `SynodicLeg.leg: 'far' | 'near'` becomes `'far' | 'near' | null`, and `SynodicCycle.legAt: 'far' | 'near'` becomes
   `'far' | 'near' | null` (null for Mo, Ma, Ju, Sa, §2.6); drop the `// final enum in the spec delta` comment (the
   enum is final as declared, §2.9). The comment above `SynodicCycleRequest` gains, after its C / R sentence: `Its
   maxElongEast and maxElongWest events inside the window are T1-10's lane and chevron change times for Mercury and
   Venus (IR-SU §4 item 4).` The same text in IC §4 and INSTRUMENTS-PORT §5.4.
2. **Applied.** **Orchestrator ruling, then INT** (IC §18.11 amended): `src/shared/types/dignity.ts`
   `CombustionInfo.orbs?: { direct: number; retrograde: number }` becomes
   `orbs?: { direct: number; retrograde: number } | null` (the Sun and the nodes have no orb, as `orbDeg: null`), with
   the JSDoc saying so; the required form of IC §18.11 and ruling 16 becomes
   `orbs: { direct: number; retrograde: number } | null`. With it, `computeDignity` in `src/engine/dignity.ts` sets
   `orbs: combustionOrbs(p, settings)` on all nine records, a one-line change the typecheck names once the field is
   required (today it leaves the key out for Su, Ra and Ke), and the `graha-ext` dump does not change (§8.2). The
   non-null required form has no value for Su, Ra and Ke. When INT makes it required, `combustion` in
   `src/engine/ephemeris.ts` (and the `combustAt` samples of `src/engine/unknownTime.ts`) return
   `Omit<CombustionInfo, 'orbs'>` records, the type `DignityInput.combustion` in `dignity.ts` already has, so
   `computeDignity` stays the one place that adds `orbs`. `src/renderer/src/mock/engineLite.ts` fills `orbs` as §3
   says.
3. **Applied.** **INT (ruling 16 covers the first row)**: `test/integration/dump.test.ts` `ORACLE_EXT_SECTION_KEYS`:
   `'synodic-ext': ['jd_ut', 'cycles']` and `'graha-ext': ['vargaDignity', 'yuddha', 'yuddhaExcluded',
   'combustionOrbs']`; the same fourth key in `test/dignity/graha-ext.test.ts:34` and
   `oracle/tests/test_graha_e7a.py:737` (E7a's tests of the `graha-ext` key list); and in
   `oracle/tests/test_graha_e7a.py:729–732` the expected `VARIANTS['graha-ext']` list gains the ten leaves
   `core.combustion.orbs.<P>.direct` and `.retrograde` for P of Mo, Ma, Me, Ju and Ve (§8.2: the list is
   `sorted(GRAHA_DEFAULTS)`).
4. **INT** (IC §18.13): `docs/ARCHITECTURE.md`: the §8.1 text as "Extension: synodic-ext", and the `graha-ext` row's
   note that IR-SU's `combustionOrbs` was added (owner E7a, field IR-SU). **The note is applied**
   (`ARCHITECTURE.md:586–589`); the fold of the Extension text is open, deferred to 2B with the other IR keys'
   (`ARCHITECTURE.md:584–585`).
5. **Applied** (`INSTRUMENTS-PORT.md:575`). **Orchestrator / INT**: `docs/plan/INSTRUMENTS-PORT.md` §5.3, the SU1 row's
   check: replace "conjunctions, oppositions, stations and greatest elongations vs a tropical almanac within 1 min" by
   "conjunctions and oppositions vs a tropical almanac (NAO) within 1 min; stations vs PAC-NL26 (sidereal: stations
   depend on the frame) with the transits §10 tolerances; greatest elongations in longitude derived from PAC-NL26
   (almanacs print the angular one)". Keep "asta entry/exit vs `dignity.combustion` flips within 1 s", for geocentric
   settings and the longitude measure. The row as written cannot be met: a tropical almanac's station is not SU1's
   (sidereal) station (§0.3: 3 to 85 s apart for Mercury in 2026, up to about 76 min for Saturn over 1990–2049 and
   59 min at both of its 2026 stations), NAO prints stations in right ascension and the angular greatest elongation
   (§7.7), and no almanac prints the extremum of e in longitude. What is met: conjunctions and oppositions ±35 s (NAO,
   published); greatest elongations ±30 s (Me) and ±60 s (Ve) (§7.3, derived); stations ±60 s (Me, Ve), ±120 s (Ju),
   ±180 s (Sa) (§7.2, the transits §10 tolerances; derived from PAC-NL26, VAYA's published).
6. **S16 (INSTRUMENTS T1-10 Tests and States; INSTRUMENTS-PORT §6.8)**. The first five bullets are **applied**, the
   last is open (lines as of 2026-12-12):
   - (Applied: `INSTRUMENTS-PORT.md:1464–1466`, `INSTRUMENTS.md:1753–1755`.) T-STATE "each R change time equals the
     station in `unknownTime.arcs.<P>.stations` within 1 s" holds within 1 s for Me, Ve and Ma, 1.4 s for Ju and 3 s for
     Sa (§4: two bisections inside the station noise band), and only under geocentric settings until Request 7 lands.
   - (Applied: `INSTRUMENTS-PORT.md:1460–1461` and `:1482`, `INSTRUMENTS.md:1747`.) The travel chevron reads the `sense`
     of SU1's leg at the instant, not the sign of SU2's `eRate`: under topocentric settings a topocentric rate changes
     sign several times near a greatest elongation, for up to a few days around Venus's (an estimate: the diurnal swing
     of the parallax of e, between half the overshoot and half the ceiling of §2.11, moves the rate by about 0.014 to
     0.038 °/d, which the geocentric rate, changing by 0.007 °/d a day there, exceeds only 2 to 5.5 days from the
     greatest elongation).
   - (Applied: `INSTRUMENTS-PORT.md:1507–1508`, `INSTRUMENTS.md:1727–1728`.) Under `combustion.measure = 'kalamsha'`
     with an unknown birth time, C reads varying (from `indeterminate`, `dignity.combustion.<P>`) with no change
     times: SU1 lists no asta or udaya then.
   - (Applied: `INSTRUMENTS-PORT.md:1463–1464` and `:1504–1506`, `INSTRUMENTS.md:1752–1753`.) The change times are SU1
     events with `U0 < jdUt < U1` (§4).
   - (Applied: `INSTRUMENTS-PORT.md:1466–1469` and `:1508–1513`, `INSTRUMENTS.md:1729–1734` and `:1756–1758`.) **The
     lane and the chevron over an unknown birth day (Mercury and Venus; §4 item 4, vector SU1-UT-3).** They are read
     from the legs of A and B over the window, never from `A.legAt` alone, which is the value at U0. A `maxElongEast` or
     `maxElongWest` event with `U0 < jdUt < U1` changes the lane (far ↔ near) and the chevron (east ↔ west) at its local
     time: the capsule runs from the day's first e along one lane to the ±GE connector and back along the other lane to
     the day's last e, and the label, the spoken text and Copy as text state the change ("far side until 20:05, near
     side from then" for SU1-UT-3), never one lane and one chevron for the whole day (R-K). This amends INSTRUMENTS-PORT
     §6.8 (Data, Performance's "Me's and Ve's lane is SU1's `legAt`", States, T-STATE) and INSTRUMENTS T1-10 States and
     Tests (orchestrator).
   - (Open: neither INSTRUMENTS nor INSTRUMENTS-PORT has it.) **The rule line under topocentric settings at a station**
     (§5 "A station"). Until Request 7 and transits §12 item 7 land, the chart's R flag reads the topocentric speed and
     SU1's motion the geocentric one. Where a station's abs(e) lies between P's two orbs (never with the default orbs),
     the chart's C and SU1's asta arc disagree for a while around the station (102 minutes before the stationRetro of
     2026-02-26 for Mercury {15, 12} at New Delhi, §5). In that span T1-10's rule line does not print
     `asta spans = engine ✓`: it and the inspector name the disagreement (the chart's C against SU1's asta arc, and the
     reason: the two motions read different speeds near the station). INSTRUMENTS T1-10 Rule line and INSTRUMENTS-PORT
     §6.8 States change with it (orchestrator).
7. **E15 / INT** (`docs/spec/unknown-time.md` UT-7.1(a), `src/engine/unknownTime.ts`, `oracle/py/unknown_time.py`):
   with transits §12 item 7 (the chart's R flag from the geocentric speed), find the stations ST on the geocentric speed
   too, so that `unknownTime.arcs.<P>.stations`, the ledger and SU1 name the same stations under topocentric settings.
   With it P's orb turns only at a station that ST finds, so Request 16's rules (rules A and B inside a sample step,
   and a station's two readings) close Request 16's third case under topocentric settings too. `dignity.combustion.<P>`
   is then exact there except near a greatest elongation of Mercury or Venus, where rule B's topocentric form (SCOPE
   C68: the sign changes of the chart's r that the state walk's six sub-steps see, bisected; applied in Port-C wave 3)
   applies and is not provably exact (Request 16, status). §9 item 12's 2399-04-06 day changes: Venus is then not combust all
   day there, and IR-SU changes that test with the landing.
8. **IR-SKY** (SU2, `ElongPatch.eRate`): state the frame of `eRate`. If it is the derivative of the topocentric e,
   say that its sign is not the leg sense near a greatest elongation (Request 6).
9. **Settings owner** (`src/renderer/src/model/settingsMeta/sky.ts`, if it shows the field): `core.combustion.orbs.Mo
   .retrograde` is never applied (the Moon is never retrograde, astro-core §7.1); the settings UI should not offer it
   as if it did.
10. **IC's contracts test, with IR-SU's landing** (`test/integration/instrument-contracts.test.ts`; IC / INT):
    `synodicCycle` answers from the engine once IR-SU lands, so its NOT_IMPLEMENTED cases fail: `:127` (the in-process
    host), `:139` (`CHANNEL_HANDLERS.synodicCycle` throws `NotImplementedError`) and `:393` (host A). These cases
    should iterate only the channels not yet landed; for `synodicCycle` assert `ok: true` with the value
    `synodicCycle(REQUESTS.synodicCycle)` through both hosts, and that `CHANNEL_HANDLERS.synodicCycle` returns that
    value. The browser-preview case (`:134`) is unchanged.
11. **E7a / INT** (`docs/spec/vargas.md` §1.5.5, the normative text of `graha-ext`, which IR-SU's §8.2 changes): the
    block gains a fourth key after `yuddhaExcluded`,
    `"combustionOrbs": { "<graha>": { "direct", "retrograde" } | null }`, for the nine grahas Su … Ke in order (field
    owner IR-SU, IR-SU §3 and §8.2; null for Su, Ra and Ke; compared exactly). The sentence
    "Oracle `VARIANTS` for `graha-ext` (`oracle/py/dignity.py`, exactly these nine leaves)" becomes:
    `VARIANTS['graha-ext']` is `sorted(GRAHA_DEFAULTS)`, the nine leaves listed plus the ten
    `core.combustion.orbs.<P>.direct` and `.retrograde` for P of Mo, Ma, Me, Ju and Ve (19 leaves; the orbs also give
    `combustionOrbs`). The sweep files gain `oracle/variants/synodic.json` (§8.3), on `synodic-ext` and `graha-ext`,
    beside `yuddha.json` and `vargas.json`. `oracle/tests/test_graha_e7a.py`'s docstring cites this section as the
    source of the expected key list and `VARIANTS` (Request 3), so the two change together.
12. **INT (owner of `src/engine/ephemeris.ts`), optional, for the topocentric figures of §10**: a position call for
    the chart frame without `SEFLG_SPEED` (λ only), for callers that read the motion from the geocentric speed (SU1,
    and the transit ledger under transits §12 item 7). SU1 would then use it for its topocentric λ. It changes no
    result of SU1 if SE's λ is the same with and without the flag; that must be shown (the 500-case cross-check, the
    synodic-frame sweep) before SU1 switches.
13. **Orchestrator, before S16 copies the caption** (`docs/plan/INSTRUMENTS.md` T1-10, `docs/plan/INSTRUMENTS-PORT.md`
    R-series notes): the word is kālāṃśa (kāla + aṃśa, Burgess's "degrees of time"), as astro-core §7.2, the settings
    label (`settingsMeta/sky.ts`) and the Inspector write it. INSTRUMENTS.md line 1591, the T1-10 caption string
    `orb measured in kalāṃśa, not drawn in longitude`, becomes `orb measured in kālāṃśa, not drawn in longitude`;
    INSTRUMENTS.md line 1646 ("the kalāṃśa distance") and INSTRUMENTS-PORT.md line 1938 ("under kalāṃśa") take the
    same spelling. **Applied** for those three lines (now INSTRUMENTS.md 1628 and 1691, INSTRUMENTS-PORT.md 1999).
    The other occurrences of `kalāṃśa` in the tree (grep of 2026-12-11), each to its owner, text only, none
    user-visible (all are comments or spec prose): `docs/spec/redesign/U2.md:429` (U2),
    `src/renderer/src/model/labels.ts:597` (a JSDoc comment; its owner), `src/engine/unknownTime.ts:1488` and `:2309`
    and `oracle/py/unknown_time.py:1248` (comments; the owners of the two unknown-time files, together).
14. **Orchestrator, then S16 (INSTRUMENTS T1-10 States and Tests; INSTRUMENTS-PORT §6.8 States, T-STATE): a refused
    cycle.** SU1 refuses a cycle that needs a grid point beyond the ephemeris (DATE_OUT_OF_RANGE, §1), and that happens
    on birth dates the app accepts (§1's table). T1-10 makes each graha's dot, label, chevron and C / R one series on
    its SU1 call, and defines only a pending state for it, so such a graha would stay pending for good: never drawn,
    against "every graha always drawn" and R-R. The final state for a **refused graha** (its three rulings are made:
    SCOPE C2, C3 and C29):
    - *Which graha is refused.* In Birth mode with a known birth time, and in Transit mode whatever the birth time, a
      graha whose SU1 call (at the chart's instant, or at the transit instant) answers DATE_OUT_OF_RANGE. In Birth
      mode with an unknown birth time, a graha whose call at U0 (A) answers it, or whose call at U1 (B, made when
      `A.end < U1`, §4) does; when A is refused no second call is made. The whole day is then refused, A's served part
      up to `A.end` included (**ruling 1, SCOPE C2**: one source for a graha's C and R within a day; the alternative,
      not taken, showed A's events, legs and arcs until `A.end` and the refused state after it, a cycle cut at `A.end`
      that no other T1-10 state draws). Such a mixed day is rare: a served A with a refused B falls only on the day
      that holds the body's last served conjunction, a refused A with a cycle beginning inside the day only on the day
      that holds its first (§4 item 6).
    - *Every refused graha.* Its track is drawn plain, with no asta or vakra arc and no arc end ticks; the label's
      title, the spoken list and Copy as text say `beyond ephemeris` (T1-03's wording, INSTRUMENTS-PORT §6.6).
    - *The lane and the travel chevron of a refused Mercury or Venus* come from SU2's `ElongationSeries.sense`
      (§4.1; **ruling 2, SCOPE C3**; the refusal's details stay data-free): the lane is far with an east chevron where
      the sense is `east`, near with a west chevron where it is `west`, drawn as for a served cycle. SU1 cuts its legs
      exactly at the zeros of the geocentric r, and `sense` bisects the same r, so where SU1 serves the two agree bit
      for bit; where it refuses, `sense` is the only source, and it matters there: Venus is in its near leg from
      2399-02-16 09:22 UT to 2399-07-08 09:19 UT (142 days) and Mercury from 2399-11-18 12:49 UT to 2399-12-27
      11:15 UT (39 days, running past the last date the app accepts for a birth and past the last instant with a
      transit chart, 2399-11-30 23:59:59 UT; Mercury is back in a far leg before the range ends, where no chart
      reaches, the transit chart included, but an SU2 window does; §4.1, COMPUTED); one fixed lane would draw them on
      the wrong side for weeks or months. Which request carries it:
      - Birth mode, known birth time: S16 asks GO4 with `elongation: true` for the refused graha over a window that
        starts at the chart's instant (any E > S, for example S + 1 min); the lane and chevron are `sense.atStart`.
      - Transit mode: the GO4 with SU2 the view already asks (each dot's e at the instant), its window starting at or
        before the transit instant t; the sense at t is that of the last entry of `turns` at or before t, else
        `atStart`.
      - Birth mode, unknown birth time: the GO4 with SU2 over `[U0, U1]` the view already asks; `atStart` holds at U0
        and each entry of `turns` changes the lane and the chevron at its local time, stated as in §4 item 4 (for
        Venus on 2399-02-16 at New Delhi: `far side until 14:52, near side from then`).
    - *The chevron of a refused Moon, Mars, Jupiter or Saturn* (**ruling 3, SCOPE C29**). `sense` covers these four
      bodies too, by the same rule (§4.1): their one leg's sense never changes (the Moon `east`, the others `west`: r
      keeps one sign at every point of the range, §4.1), so their `turns` is always empty, and under geocentric
      settings the field costs no evaluation. The chevron comes from `sense` through the same request as Mercury's and
      Venus's above (they have no lane: `leg: null`, §2.6), never from the renderer (D24). Not taken: drawing them
      without a chevron, the label saying why.
    - *Known birth time, Birth mode.* The dot and label stand at the chart's e, with C and R from the chart
      (`dignity.combustion[P].combust`, `bodies[P].retrograde`), and the motion table's row keeps its chart values.
    - *Transit mode*, whatever the natal chart's birth time. The refused graha takes the known-time state at the
      transit instant: its dot and label stand at the e of the transit chart (the `computeChart` at the committed
      instant, INSTRUMENTS-PORT §6.8 Data), with C and R and the motion table's row from that chart, never from the
      natal chart and never the unknown-time capsule below (the transit instant is known). This needs a transit
      chart, which exists only for transit instants in [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT (§4.1). The
      tab's instant is held to that span, read to the millisecond (next bullet), so the transit chart exists at
      every number the tab holds.
    - *Transit mode where no transit chart exists* (**ruled, SCOPE C90: option (a)**; IK's bound, read to the
      millisecond, and the writers' refusals have landed, but for Request 23's open items). It does not arise at a
      number. Transit mode's instant, the tab's view instant, is held to the transit chart's span inside `kit/bus.ts`
      `setInstant` (IK), so every writer is bound, the dial's step and the River's boundary step included. The dial has
      no state of its own for a number without a transit chart: none would have a source (§4.1), and the other choice,
      a stated state in the gaps, is not taken. The rule:
      - `'now'` is always taken. A number x is taken when it is finite and its instant to the nearest millisecond
        (`jdToMs`, display §9.6.0 `instantMs`, the reading from which `transitInput` dates the transit chart, to the
        whole second) lies in [1800-02-01 00:00:00.000, 2399-12-01 00:00:00.000) UT: from `CIVIL_DATE_MIN` at
        00:00 UT to the day after `CIVIL_DATE_MAX` at 00:00 UT, the bounds S16's `CHARTS_FROM` and `CHARTS_UNTIL`
        hold. So x is taken exactly when the transit chart at x is served (§4.1): 2399-11-30 23:59:59.999 UT and
        1800-02-01 00:00:00.000 UT are taken; 2399-12-01 00:00:00.000 UT and 1800-01-31 23:59:59.999 UT are not.
        The kit's `instantInRange` reads it so (Request 23, IK item 1, applied): of the representable JDs less than
        0.5 ms below a bound, it refuses the 12 below 2399-12-01 00:00 UT, whose transit chart is refused, and takes
        the 12 below 1800-02-01 00:00 UT, whose chart is served (§4.1).
      - `'now'` under a machine clock outside the span has no transit chart (Transit's instant at now is the start of
        the clock's minute, IN-suryantara §9 delta 31): it is the one Transit instant without one. There the dial
        keeps IN-suryantara §9 delta 75's beyond state (ruling C65; delta 88 keeps it for `now` and for the engine's
        own refusal of the transit chart): it asks nothing, draws its frame and no graha, and says that the engine
        computes no chart there.
      - Any other value leaves the bus as it was, and `setInstant` returns `false` (`true` for a value taken or
        already held). The kit's status item hears each refusal (`onInstantRefused`, `InstrumentStatus`) and
        announces `DATE_RANGE_MESSAGE` (the message that names the dates 1800-02-01 to 2399-11-30) once. The writer
        reads the return. On `false` it says nothing of its own for the move, never a second message, and changes
        nothing beside the instant: no transit line or `Transits at …` for an instant not taken, no
        `boundaryStepSay`, no window that follows a boundary not set, and no date or follow state that moves without
        the instant (IK.md §14's wave-4 note on S16 and S18).
      - The writers, each bound (Request 23, applied): the Transits view's `setAt` (its day stepper, its typed
        instant, and the Strands' writes through it; S14), the dial's `toInstant` (S16), the Pañcāṅga view's numeric
        writes (its day stepper, its typed date, its alignment of the instant to the day, and the Orrery's moves;
        S15) and the Bhāva River's `boundaryGo` (C74; S18). Each reads the return, except where it asks only for an
        instant the bus takes: the Pañcāṅga view's day stepper and typed date take the same clock on the new date
        where the bus takes it, else the span's nearest instant, and say so once (IN-orrery §5, `inRangeNearest`).
      - So a refused Moon, Mercury's near leg before 1800-01-17 and its far leg after 2399-12-27 are never drawn in
        Transit mode: they lie outside the span (§4.1).
      - *Cost* (SCOPE C90). The Transits view computes the same UTC transit chart and shows only its error outside
        the span, so one bound serves every view. It costs three things.
        1. The ends of a local day. The bound is in UT, so a day on a local clock is cut where the clock is not UT.
           - *A civil day* (the Transits view's typed instant and day stepper, the dial's day step). Under a clock h
             hours west of UTC, 2399-12-01 00:00 UT is 2399-11-30 (24 − h):00 local time, so the last h hours of the
             civil day 2399-11-30 cannot be the instant. Under a clock h hours east of UTC, 1800-02-01 00:00 local
             time is 1800-01-31 (24 − h):00 UT, so the first h hours of the civil day 1800-02-01 cannot (under New
             Delhi's local mean time, +5:08:50.16: 1800-02-01 00:00 to 05:08:50.16 local time, 1800-01-31 18:51:09.84
             UT to 1800-02-01 00:00 UT).
           - *The Pañcāṅga day* (the Pañcāṅga view and its Orrery; the instants its day holds, `dayHolds`). It is the
             day record's window W (panchanga §15.0.3): from the date's sunrise sr0 to sr1 = R(n + 1), the sunrise
             that starts the next Vedic day (panchanga §15.0.1), where both exist; [sr0, sr0 + 1 d) where sr0 exists
             and window n + 1 has no sunrise; and from the local-mean midnight that starts the date to the one that
             ends it where the date has no sunrise. That midnight is jd0 =
             julday(Y, M, D, 0) − k − λ/360 (λ east-positive), where k is the whole days by which the record's clock
             date runs ahead of local mean time's (panchanga §15.0.5, δ = offset − 4λ − 1440·k with |δ| ≤ 12 h). So
             the clock, not the longitude alone, decides on which side of a bound it falls: k = 0 on most clocks, and
             k = 1 where a place west of Greenwich keeps a clock of the far side of the date line (Asia/Anadyr's
             UTC+12 at 178.5° W; Alaska's local mean times before 1867, which tzdb puts on the Russian date, SCOPE
             C82).
             - The last day the view accepts, dated 2399-11-30, loses [2399-12-01 00:00 UT, W.end) wherever W.end
               falls after that instant, under any clock, UTC and east of it included. W.end is the local-mean
               midnight that ends 2399-11-30 where that date has no sunrise (jd0 + 1: it falls after 2399-12-01
               00:00 UT exactly where k + λ/360 < 0, so west of Greenwich where k = 0, and never where k = 1). Else
               it is sr1, the sunrise that starts the next Vedic day, where window n + 1 has a sunrise, and the
               sunrise of 2399-11-30 plus one day where it has none. sr1 is the sunrise of 2399-12-01 wherever that
               date has one. It can also fall in the 6 h before jd0 + 1, the local-mean midnight that starts
               2399-12-01; that date then has no sunrise of its own (astro-core §6.4.1: a sunrise R(n) < jd0 is not
               the sunrise of its date, but it still starts Vedic day n), and W still ends at sr1, not at sr0 + 1 d.
               Through the sunrise of 2399-12-01: at Greenwich from 2399-12-01 00:00 to 07:48:07.818 GMT (7.80 h),
               at New Delhi from 05:30 to 06:59:17.695 IST
               (01:29:17.695 UT, 1.49 h), at New York from 2399-11-30 19:00 to 2399-12-01 07:04:28.919 EST
               (12.07 h). Through sr0 + 1 d: at 68.29° N 15° E (Europe/Oslo), where 2399-11-30 has its sunrise at
               10:18:53.591 UT and window n + 1 has none, from 2399-12-01 01:00 to 11:18:53.591 CET (10.31 h).
               Through sr1 where 2399-12-01 has no sunrise of its own: at 68.30° S 120° W on Etc/GMT+8 (UTC−8, the
               place's local mean time), sr1 falls at 2399-11-30 23:52:21.993 local time (2399-12-01 07:52:21.993
               UT), 7 min 38.007 s before the local-mean midnight that starts 2399-12-01, and the day loses 2399-11-30
               16:00 to 23:52:21.993 local time (7.87 h; sr0 + 1 d would give 8.29 h). At 68.35° S 0° on Etc/UTC,
               sr1 falls at 2399-11-30 23:53:42.863 UT, 6 min 17.137 s before that midnight and inside the span, and
               nothing is lost (sr0 + 1 d, 2399-12-01 00:17:32.854 UT, would lose 0.29 h). Through the local-mean
               midnight: at Utqiaġvik (71.2906° N 156.7886° W, America/Anchorage), where 2399-11-30
               has no sunrise, from 2399-11-30 15:00 to 2399-12-01 01:27:09.264 AKST (10:27:09.264 UT, 10.45 h). At
               Tokyo the sunrise of 2399-12-01 falls at 2399-11-30 21:35:35.558 UT, inside the span, and nothing is
               lost. At 71° N 178.5° W on Asia/Anadyr's clock (UTC+12, k = 1), where 2399-11-30 has no sunrise, W
               ends at its local-mean midnight, 2399-11-30 11:54:00 UT (23:54 local time), and nothing is lost,
               although the place lies west of Greenwich.
             - The first day the view accepts, dated 1800-02-01, loses [W.start, 1800-02-01 00:00 UT) wherever
               W.start falls before that instant. W.start is its sunrise, or the local-mean midnight that starts it
               where it has none (jd0: it falls before 1800-02-01 00:00 UT exactly where k + λ/360 > 0, so east of
               Greenwich where k = 0, and everywhere where k = 1). At Tokyo, under its local mean time (+9:18:36.07),
               from 07:05:27.770 to 09:18:36.072 local time (1800-01-31 21:46:51.698 UT to 1800-02-01 00:00 UT,
               2.22 h). At Longyearbyen (78.2232° N 15.6267° E), where 1800-02-01 has no sunrise, from its local-mean
               midnight, 1800-02-01 00:00 local mean time (1800-01-31 22:57:29.592 UT), to 01:02:30.408 local mean
               time (1.04 h). West of Greenwich on a clock with k = 1: at Utqiaġvik, whose clock in 1800 is its local
               mean time on the Russian date (+13:32:50.736), from its sunrise, 10:39:58.419 local time (1800-01-31
               21:07:07.683 UT), to 13:32:50.736 (2.88 h), and at Sitka (57.0531° N 135.33° W, +14:58:40.8) from
               08:08:49.466 local time (1800-01-31 17:10:08.666 UT) to 14:58:40.800 (6.83 h). At Greenwich, New Delhi
               and New York the sunrise of 1800-02-01 falls after 00:00 UT, and nothing is lost. The view does not
               accept the day dated 1800-01-31.
             - COMPUTED with the engine (`dayPanchanga`, the default settings, each place's zone, or its local mean
               time where the record holds one; `$SCRATCH/irsu-w4fix1/eng/w4fix.out`, for 68.29° N, Utqiaġvik and
               Longyearbyen `$SCRATCH/irsu-w4fix2/eng/w4r2.out`, and every figure here again, with k and jd0, in
               `$SCRATCH/irsu-w5/eng/w5.out`; the two southern places, with `sunriseOnCivilDate` of 2399-12-01 on the
               record's k, `$SCRATCH/irsu-cw/eng/rows.out`). The polar sunrises and their absence agree with pyswisseph
               2.10.03 (`rise_trans`, `BIT_HINDU_RISING`, from each date's local-mean midnight jd0; the sunrise of
               68.29° N to the millisecond, those of Utqiaġvik and Sitka in 1800 within 3 ms, and none at 71° N
               178.5° W on 2399-11-30 or 2399-12-01; `$SCRATCH/irsu-w4fix2/rise.out`, `$SCRATCH/irsu-w5/py/rise.out`;
               the southern places' sr0 and sr1 to the millisecond, from the window starts A(n) and A(n + 1),
               `$SCRATCH/irsu-cw/py/rise.out`). §9 item 13 holds these windows.
        2. The River's boundary steps. `[` and `]` cannot set a daśā boundary outside the span: such a step leaves the
           instant and the window where they were, and the River says nothing of its own. Charts dated near either end
           have such boundaries. Of charts dated 2399-11-30 and 1800-02-01, each at 12:00 UT at Greenwich, the first
           has its next Vimśottarī mahādaśā boundary at 2404-08-20 13:03:24 UT, and the second's first mahādaśā starts
           at 1793-10-17 14:46:37 UT (COMPUTED with the engine and its ΔT; pyswisseph's ΔT moves the 1800 boundary
           29 min earlier; §4.1).
        3. The Strands' gaps. The Gocara Strands draw engine values over the whole ephemeris range, [`JD_UT_MIN`,
           `JD_UT_MAX`] (SU2 and GO4 serve in both gaps, §4.1). That is 30.952 days wider than the span at the low end,
           [1800-01-01 01:09:07.2, 1800-02-01 00:00) UT, and 30.993 days at the high end, [2399-12-01 00:00,
           2399-12-31 23:49:55.2] UT. No click, key, drag or Event `[` / `]` step can set an instant there, and no
           Ledger event drawn there can be the instant. Among those events are, at the high end, Mercury's direct
           station of 2399-12-18 08:29:35 UT and the Sun's ingress into Dhanu of 2399-12-21 20:32:23 UT, and at the
           low end Mercury's direct station of 1800-01-06 04:05:08 UT and the Sun's ingress into Makara (Makara
           saṅkrānti) of 1800-01-11 10:25:41 UT (COMPUTED with the engine's `transitLedger`, Lahiri,
           `$SCRATCH/irsu-w4fix1/eng/gap.out`). S14 chose to keep drawing the gaps and to hold the instant to the span
           (IN-strands §6): a click or a key past the span sets the span's first or last instant, and a Ledger row
           outside it moves nothing.
      T-STATE gains Transit mode at the edges of the transit chart's span, on any natal chart (Tests below).
    - *Unknown birth time, Birth mode* (R-K: no noon value). The chart's e is a value at the chart's instant and is
      never shown. The graha keeps what the unknown-time state of INSTRUMENTS-PORT §6.8 takes from SU2, which SU1's
      refusal does not touch: the hollow `--caution` capsule over the day range of e of the SU2 interpolant in
      `unknownTime.window`, and the motion table's From Sun as the same day range, with Motion / day `undetermined`.
      C and R come from the unknown-time keys, never from the chart alone: C is the chart's `combust` for the whole day
      only when `dignity.combustion.<P>` is not in `indeterminate` (`ChartResult.indeterminate`, UT-7.2 test (c)); when
      it is listed, C reads varying with no change times, as under kālāṃśa (§4). Under geocentric settings an unlisted
      key means that C holds over the window: test (c) compares `combust` at P's combustion points, the samples
      `t_0 … t_24`, inside a sample step P's conjunction (rule A) and greatest elongation (rule B), and P's stations,
      each read with both orbs (UT-7.2, applied 2026-12-13; **Request 16**, status). Under topocentric settings it
      means that only once Request 7 and transits §12 item 7 have landed, with rule B's topocentric form (SCOPE C68,
      applied), and even then not provably (Request 16). Before Request 16 test (c) compared the samples alone, so a
      change of C and its return inside one sample step left the key unlisted, and this state would have printed the
      working instant's C for the whole day (R-K). Two such days fall where SU1 refuses, under orbs the settings accept
      (any number in [0, 30]), New Delhi, an unknown time (COMPUTED with the engine and, independently, with pyswisseph
      2.10.03, Lahiri, geocentric; the two within 1 ms, `$SCRATCH/irsu-ts-ir3r1/`): 2399-04-29 with Venus's orbs {0.03,
      0.03}, combust from 11:02:10.786 to 11:55:59.264 IST (around the inferior conjunction, 05:59:05.013 UT) and at no
      sample; 2399-11-18 with Mercury's orbs {22.738147, 22.738147}, combust at every sample but not from 18:04:48.936
      to 18:33:17.002 IST (around the greatest elongation, 18:19:02.460 IST, §4.1's turn, e 22.73814964°). Test (c)
      now lists `dignity.combustion.Ve` on the first and `dignity.combustion.Me` on the second (rules A and B; §9 item
      12), so this state reads C varying on both. Under topocentric settings a third case remains with Request 16's
      rules in: P's orb follows the chart's R flag
      (astro-core §7.2), which reads the topocentric speed, and near a station that speed can turn and turn back inside
      one sample step while every sample reads the same sign, so the orb switches and returns where no sample sees it.
      On 2399-04-06 at 40° S 140° E (UTC−6:15), with Venus's orbs {29.5, 30}, SU1 refuses Venus, Venus is direct and not
      combust at every sample, and it is retrograde and combust (the orb 30, abs(e) 29.81–29.83) from about 23:16 to
      23:43 local time (05:31 to 05:58 UT on 04-07), inside the last step (COMPUTED with the engine, Request 16): the
      key stays unlisted, and this state would print `not combust` for the whole day. With Request 7 the R flag reads
      the geocentric speed, which is direct all that day (Venus's geocentric station falls on 2399-04-08 at 01:02:52
      UT), so Venus is then not combust all day and the unlisted key is right. R is the chart's `retrograde` for the
      whole day only when `unknownTime.arcs.<P>.stations` is empty (the sign of the speed turns only at a station,
      astro-core §7.1); otherwise R reads varying, and its change times are those stations (T1-08's station times),
      named without a direction word, as T1-08's inspector Motion names them. R's rule is exact under geocentric
      settings, where stations are weeks apart (UT-7.1(a)). Under topocentric settings the chart's R flag reads the
      topocentric speed, whose sign the parallax turns several times near a station (up to 7 times within 3 days of a
      Mars station at New Delhi over 2020–2030, the closest two turns there 92 min apart, Jupiter 2020-09-12; COMPUTED).
      Elsewhere two turns can fall inside one sample step: Venus on 2399-04-07 at 40° S 140° E, about 27 min apart
      (above). They leave `stations` empty, until Request 7 and transits §12 item 7 land.
    - *Tests.* Charts of 1800-06-01 with a known and with an unknown time (Ma, Ju, Ve and Sa refused; Mo and Me served;
      Venus far and east, Ma, Ju and Sa a west chevron, all day, from `sense`), 2399-06-01 (Ju and Ve refused; Jupiter
      a west chevron from `sense`), and the two mixed days of §9 item 6 with an unknown time at New Delhi, Mars
      refused all day on both, a west chevron from `sense`: 1801-10-23 (the window starts at 1801-10-22 18:51:09.84 UT,
      New Delhi's local mean time; A is refused, and Mars's first served conjunction, 1801-10-23 12:53 UT, lies inside the window) and 2399-10-01 (IST;
      A is served and ends at Mars's last served conjunction, 2399-09-30 21:26 UT, inside the window; B is refused).
      2399-04-01 with a known time (Ju and Ve refused; Venus in its near leg: the near lane and a west chevron, from
      `sense.atStart`). 2399-02-16 with an unknown time at New Delhi (Venus refused all day; far side until 14:52, near
      side from then, from `sense`). 2399-10-03 with an unknown time at New Delhi, Mercury's mixed day (A served until
      Mercury's last served conjunction, 2399-10-02 23:09 UT, inside the window; B refused): Mercury refused all day,
      the far lane and an east chevron all day from `sense`. Transit mode at 1801-10-01 12:00 UT on any natal chart
      (Mars refused: its dot, label, C and R from the transit chart, a west chevron from `sense`). Transit mode at
      2399-11-20 12:00 UT on any natal chart (Mercury refused, in its near leg since its turn of 2399-11-18 12:49 UT: the
      near lane and a west chevron; Venus refused, the far lane and an east chevron; Mars and Jupiter refused, a west
      chevron; each from `sense`, with the dot, label, C and R from the transit chart; the Moon and Saturn served).
      A transit chart exists only in [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT (§4.1): the transit chart at
      1800-02-01 00:00:00 UT and the one at 2399-11-30 23:59:59 UT are served, the one at 1800-01-31 23:59:59 UT and
      the one at 2399-12-01 00:00:00 UT are DATE_OUT_OF_RANGE. Transit mode at the edges of that span, on any natal
      chart (SCOPE C90). The dial's step asks `setInstant` for its instant ± 1 d (`t + days`, a JD) and decides
      nothing itself, and the e2e stands the dial at an instant through now with the clock frozen at the step's start,
      which holds the start of the clock's minute (IN-suryantara §9 delta 31). So the dial tests each edge to within a
      minute, one step landing on the bound itself: `→` from 2399-11-30 00:00:00 UT (to 2399-12-01 00:00:00) and `←`
      from 1800-02-01 23:59:00 UT (to 1800-01-31 23:59:00) leave the instant where it was, the live region taking only
      the range message, which the kit's status announces, while `→` from 2399-11-29 23:59:00 UT (to 2399-11-30
      23:59:00) and `←` from 1800-02-02 00:00:00 UT (to 1800-02-01 00:00:00) move it, the mode line moving to the
      target. The mode line reads each instant in the chart's zone, so each check names its step's UT instant and reads
      the line in the zone's offset at that instant. The place's zone does not change the targets, which the frozen
      clock and the step fix in UT, so any zone pins the same bounds. The e2e runs on the reference chart at Chennai
      (Asia/Kolkata: +05:30 in 2399, and in 1800 tzdb's +05:53:28, Kolkata's local mean time; one offset over each
      step), where the four lines read `2399-12-01 05:29` (taken), `2399-11-30 05:30` (unchanged), `1800-02-02 05:52`
      (unchanged) and `1800-02-01 05:53` (taken). A zone east of UT also tells the bound in UT from a bound wrongly
      held on the zone's civil date [1800-02-01, 2399-11-30], which a UTC place cannot: 2399-11-30 23:59 UT is
      2399-12-01 05:29 IST, a local date past the range, and is taken, and 1800-01-31 23:59 UT is 1800-02-01 05:52:28
      at +05:53:28, a local date in the range, and is refused (Request 23, S16 item; the first text asked for a UTC
      place, so that the line would read the UT instant itself). Each edge to the millisecond on both sides
      is `setInstant`'s own test (below), which every writer's step reaches unchanged. The Transits view's typed
      instant takes whole minutes (`YYYY-MM-DD HH:MM`): it refuses 2399-12-01 00:00, 1800-01-31 23:59 and 2399-12-31
      12:00 UT with that message and accepts 2399-11-30 23:59 and 1800-02-01 00:00 UT (S14,
      `test/ui/transit-instant-span.test.ts`). The River's `]` on a chart dated 2399-11-30, from the last boundary of
      its deepest drawn level before 2399-12-01 00:00:00 UT, leaves the instant and the window where they were and
      says nothing of its own. `setInstant` itself takes 2399-11-30 23:59:59.999 UT, 1800-02-01 00:00:00.000 UT and
      the JD 2378527.499999999 (0.08 ms before 1800-02-01 00:00 UT, read as 00:00:00.000) and leaves the instant where
      it was for 2399-12-01 00:00:00.000 UT, the JD 2597610.499999999 (read as 2399-12-01 00:00:00.000), 1800-01-31
      23:59:59.999 UT, 2400-01-01 12:00 UT, 1799-12-31 12:00 UT, NaN and ±Infinity (IK's unit test, Request 23).
      §9 item 11 asserts the engine's side of these instants (the transit chart's span to the second; beyond the
      range, SU1 and SU2 refuse).
      The two days above with an unknown time at New Delhi (2399-04-29, Venus's orbs {0.03, 0.03}; 2399-11-18,
      Mercury's orbs {22.738147, 22.738147}; Request 16's geocentric half has landed): Venus resp. Mercury refused all
      day, C varying with no change times. Once Request 7 and transits §12 item 7 land, 2399-04-06 with an unknown time at 40° S 140° E (UTC−6:15, a fixed offset), topocentric settings, Venus's orbs
      {29.5, 30}: Venus refused all day and not combust all day, the key unlisted (until then this state prints `not
      combust` all day where the chart reads combust for about 27 minutes). §9 item 12 asserts the engine's side of
      these three days.
    - Not taken: an IC contract change in which SU1 serves the part of the cycle inside the range with `clipStart` /
      `clipEnd` set, which would change §2.3's cycle (no start conjunction, so no K for the ids).
15. **Applied** (SCOPE C30, remedy (a)). **IR-SKY, with IR-SU-oracle in the same round** (`docs/spec/redesign/IR-SKY.md` §8.1,
    `src/engine/dumpExt/series.ts`, `test/engine/series-dump.test.ts`; the oracle's `oracle/py/series.py`): the
    `series-ext` leaf `sense` of §8.4, after `patches` in each `transit.elongation` entry, `null` or
    `{ at_start, turns: [{ t_jd, sense }] }` from `ElongationSeries.sense` (`atStart`, `turns[].jdUt`,
    `turns[].sense`), with the tolerances of §8.4. The two sides land together, since the leaf on one side alone is a
    mismatch on every case. IR-SKY §9.1's line 6 cost note ("Ketu and the eight elongation series add none") gains the
    refines of §4.1's cost bullet: 54 geocentric calls per turn, 1 242 for a 36-month window from 2026-01-01.
    The TypeScript side, exactly: in `DumpSeriesExt`, the `elongation` entry gains
    `sense: { at_start: 'east' | 'west'; turns: { t_jd: number; sense: 'east' | 'west' }[] } | null`; `seriesExtDump`
    sets, after `patches`, `sense: s.sense === null ? null : { at_start: s.sense.atStart, turns: s.sense.turns.map((t)
    => ({ t_jd: t.jdUt, sense: t.sense })) }`; `series-dump.test.ts` asserts the key order and the values; IR-SKY §8.1
    gains the leaf and §8.3 its tolerances (`t_jd` 1e-5 d; `at_start`, `sense` and the list length exact).
    **Status (2026-12-13).** The oracle side landed first, so the 100-case cross-check reported 800 leaves
    `series-ext.transit.elongation[*].sense` "missing in B" until IR-SKY's IR3 fix 1 landed the TypeScript side as
    written above (`src/engine/dumpExt/series.ts` `DumpSeriesSense` and the `sense` line after `patches`;
    `test/engine/series-dump.test.ts`; IR-SKY §8.1, §8.3 and §10 SU-15). SCOPE C30 then ruled remedy (a): both sides
    emit the leaf, and IR-SU owns it end to end, editing those two IR-SKY files where the leaf changes (C29, Request
    19). The other remedy (IR-SU-oracle holding the key back) is not taken. IR-SU's own 100-case runs are
    `$SCRATCH/check-48116/xcheck-compare.log` (the green-up round) and `$SCRATCH/check-26894/xcheck-compare.log`
    (green-up review 1); the reviewers' run of green-up review 2 is `$SCRATCH/check-68370/xcheck-compare.log`. All
    three show the same state: every IR-SU leaf at 0 mismatches except the `sense` of Mo, Ma, Ju and Sa (400 leaves),
    `null` on the oracle side until Request 19 lands. Request 19 landed on 2026-12-13, and the 100-case cross-check is
    at 0 mismatches on all 800 `sense` leaves (IR-SU-oracle's `$SCRATCH/check-91934/xcheck-compare.log` and IR-SU's
    `$SCRATCH/check-92526/xcheck-compare.log`).
16. **E15 / INT, before S16 builds Request 14's C** (`docs/spec/unknown-time.md` UT-7.2 test (c) and the
    `dignity.combustion.<P>` row, `src/engine/unknownTime.ts`, `oracle/py/unknown_time.py`, their tests): make
    `dignity.combustion.<P>` exact under the longitude measure, as the row claims. Test (c)'s premise ("between two
    samples a graha cannot enter and leave combustion") holds for the default orbs only; the orbs `core.combustion.orbs`
    are any number in [0, 30] (Saturn's `saturnOrb` is 15 or 16). With P's orb o constant over a step [t_j, t_{j+1}]
    (where it turns at a station, test (c) reads P's flag there with both orbs, status below: under geocentric
    settings, where UT-7.1(a)'s ST holds every station; under topocentric settings see the topocentric case below),
    P's `combust` can change and return inside the step, equal at both samples, in two places, and each must raise the
    key:
    - *A combust span inside the step*: P is not combust at either sample, o > 0, and e changes sign between them
      with |e| < 90 at both (a conjunction; the ±180 wrap at an opposition is never combust and fails |e| < 90).
      Exact: r has no zero within weeks of a conjunction, so e is monotonic over the step and |e| falls to 0 < o and
      rises again inside it.
    - *At a greatest elongation* (Me and Ve only), where |e| has a local maximum inside the step (a zero of the
      chart's r). Under geocentric settings r changes sign once between the samples, and P combust at both samples but
      not at that zero raises the key. Under topocentric settings the parallax can turn the chart's r more than once
      inside a step near a greatest elongation (§2.11), so |e| can also have a local minimum there. SCOPE C68 rules
      the form: each sample step is cut into the state walk's six equal sub-steps (UT-7.1(d): ten minutes on a 24-hour
      window); a sub-step whose two ends give the chart's r opposite nonzero signs holds a zero of r, bisected as a
      station is, and a sub-step end where r = 0 is itself such a zero; P's `combust` read at each zero is a combustion
      point. Two sign changes of r inside one sub-step are not seen, so this form is not provably exact (C68).
    In every other step the samples decide: there |e| is monotonic, or it falls through 0 between two combust samples
    (combust throughout), or, under geocentric settings, it peaks between two samples out of combustion (out
    throughout). Vectors, New Delhi, an unknown time (COMPUTED with the engine; the first two also with pyswisseph
    2.10.03, Lahiri, geocentric, within 1 ms; `$SCRATCH/irsu-ts-ir3r1/`), each listing the key it names, which today
    is not listed:
    - 2399-04-29, Venus's orbs {0.03, 0.03}: e +0.03243° at 11:00 IST and −0.03447° at 12:00 IST (not combust at
      either sample, nor at any other); the inferior conjunction 05:59:05.013 UT; combust from 11:02:10.786 to
      11:55:59.264 IST: `dignity.combustion.Ve`.
    - 2399-11-18, Mercury's orbs {22.738147, 22.738147}: e 22.73814491° at 18:00 IST and 22.73812776° at 19:00 IST
      (combust at every sample); the greatest elongation 18:19:02.460 IST (§4.1's turn; bisected on this step's
      bracket it is 18:19:02.436, inside the noise band of r, §4), e 22.73814964°; not combust from
      18:04:48.936 to 18:33:17.002 IST: `dignity.combustion.Me`.
    - 2026-12-09, the Moon's orbs {0.1, 0.1}: e −0.16627° at 06:00 IST and +0.29021° at 07:00 IST (not combust at
      any sample); the new moon 00:51:51.160 UT; combust from 06:08:42.589 to 06:34:59.799 IST: `dignity.combustion.Mo`
      (the Moon is served by SU1; every unknown-time surface that marks C reads this key).
    *Under topocentric settings, near a station* (P of Ma, Me, Ju, Ve and Sa, with `useRetrogradeOrbs` on and P's two
    orbs different), o is not constant over the step until Request 7 and transits §12 item 7 land. The chart's R
    flag, and so o (astro-core §7.2), reads the topocentric speed, whose sign the parallax can turn and turn back
    inside one step while both samples read the same sign. ST then misses the station, neither
    `dignity.combustion.<P>.orb` nor `dignity.combustion.<P>` is listed, and `combust` changes and returns inside the
    step wherever abs(e) lies between P's two orbs. Neither rule above sees this, and no rule that reads only the
    samples can: the change is in the sign of the speed between the samples, not in e. Request 7 removes the cause
    (the R flag and ST on the geocentric speed, whose stations are weeks apart and each found by ST), so no third
    rule is proposed; until it lands the key is exact under geocentric settings only, as R's rule is (Request 14).
    Two days (COMPUTED with the engine, a 1-s and a 0.25-s scan of the speed, `$SCRATCH/irsu-ts-ir3r2/`; the
    review's pyswisseph scans, `$SCRATCH/adv-irsu-ir3r2-astro/`, put each end inside the band named here):
    - 2399-04-06 at 40° S 140° E, UTC−6:15 (a fixed offset), Venus's orbs {29.5, 30}: Venus direct and not combust
      at all 25 samples (abs(e) 29.80 to 30.74); its topocentric speed retrograde from about 05:31 to 05:58 UT on
      04-07, inside the last step (05:15–06:15 UT), each end a band of sign changes about 2.5 min wide (05:28:37 to
      05:31:01 and 05:58:31 to 06:00:58 UT); there the orb is 30 and Venus combust (abs(e) 29.81 to 29.83). SU1
      refuses Venus (Request 14). With Request 7 the R flag reads the geocentric speed, direct all day (the
      geocentric station is 2399-04-08 01:02:52 UT), so Venus is not combust all day and no key is due.
    - Chennai 1954-10-27 (IST), Venus's orbs {27, 28.5}: Venus retrograde and combust at all 25 samples; its
      topocentric speed direct from about 01:05 to 01:56 IST, inside the step 01:00–02:00 (the ends 01:04:28 to
      01:05:27 and 01:56:02 to 01:57:05 IST); there the orb is 27 and abs(e) 27.15 to 27.18, so Venus is not combust.
      SU1 serves Venus, and its asta arc covers the whole day (its motion is geocentric: §5 "A station", Request 6).
      Under geocentric settings Venus is retrograde and combust all day.
    The row's "Exact under the longitude measure" holds under geocentric settings with rules A and B and a station's
    two readings (all three applied, status below). Under
    topocentric settings it is not provably exact until Request 7 and transits §12 item 7 have landed (SCOPE C68), and
    then holds except where rule B's topocentric form (applied) misses two sign changes of r inside one sub-step
    (status below). The soundness test (UT-13 T4) gains the three days, and the two topocentric days once
    Request 7 lands.
    **Status (2026-12-13): the geocentric half applied** (INT, Port-C). Unknown-time UT-7.2 test (c) compares P's flag
    at P's *combustion points*: the samples and, inside a step, rule A (a sign change of e with |e| < 90 at both
    samples: the conjunction, combust iff o > 0) and rule B (a sign change of r: the greatest elongation, bisected,
    its |e| against o); the row says exact under geocentric settings, the two topocentric cases above open. The same
    points serve `dignity`'s test (c), yogas §4.1's combust cuts, and test (d) (under `excludeCombust` a pair is also
    flagged when a member's `dignity.combustion.<P>` is). The oracle twin (`oracle/py/unknown_time.py`
    `combust_points`), the three days as TS and oracle vectors and as T4 edge cases (with Chennai 1987-08-23 for test
    (d)) landed with it. Rule B under topocentric settings is ruled (SCOPE C68, worded in the bullet *At a greatest
    elongation* above) and applied (INT, Port-C wave 3): UT-7.2 test (c) states it, for Mercury and Venus (the others'
    r never turns, with the bound it gives), and `combustPoints` in `src/engine/unknownTime.ts` and `combust_points` in
    `oracle/py/unknown_time.py` read Mercury's and Venus's r on the six sub-steps under topocentric settings, with a TS
    and an oracle vector (New Delhi 2023-10-26, Venus's two zeros of r in one sample step). Port-C hub review 2 (2026-12-13): where
    P's orb turns, at a station, test (c) reads P's flag with its direct and with its retrograde orb (the station is a
    combustion point); P's orb key no longer flags `dignity.combustion.<P>`, which it listed at every Mercury or Venus
    station under the default orbs although the flag held (Chennai 2024-04-25), and test (d) no longer flags a pair
    for a member's orb key (the yuddha record holds no orb).
17. **Applied** (`INSTRUMENTS-PORT.md:553–558`, as IC §2 stood under SCOPE C3; Request 20 carries C29's comments).
    **Orchestrator** (`docs/plan/INSTRUMENTS-PORT.md` §5.2, line 550): declare `ElongSense` and the required
    `ElongationSeries.sense: ElongSense | null` exactly as IC §2 (IC.md:77–82) and
    `src/shared/types/instruments.ts:34–39` do, their comments included, as Request 1 did for `SynodicLeg`. S16 builds
    from PORT, and Request 14 tells it to read this field.
18. **Applied** (IR-SKY §10 SU-18; IR-SKY §3.7 was reworded again in its IR3 review 2, so the text proposed below is
    no longer IR-SKY's: its first bullet now ends "found by SU1's bisection of the sign of the geocentric r on the
    step-1 grid (under geocentric positions the grid's r is the `eRate` samples), never from the interpolant or from a
    topocentric `eRate`", and under SCOPE C29 it names SU1's six grahas, IR-SKY §10 SU-C29).
    **IR-SKY** (`docs/spec/redesign/IR-SKY.md` §3.7; the module comment of `src/engine/series.ts`, lines 8–10): text
    only. Since SCOPE C3 the series carries one rule result, `ElongationSeries.sense`, so §3.7's "no motion state" and
    "nothing in it is a rule result", and the header's "not a motion state", contradict §3.5. Proposed: §3.7's first
    bullet ends "The one exception is `sense` (§3.5; IR-SU §4.1): the leg sense of Mercury and Venus, found on the
    geocentric r by SU1's bisection, never on the samples."; its last bullet becomes "It draws; T1-05's transit
    triangle and T1-03's strands read it; apart from `sense`, which T1-10 reads for the lane and the travel chevron
    where SU1 refuses (IR-SU Request 14), nothing in it is a rule result."; the header's sentence becomes "Apart from
    `ElongationSeries.sense` (§3.5), a series is not a motion state and not a boundary source (§3.7): …".
19. **Applied** (2026-12-13, with IR-SKY §10 R29 in the same round: `leg_sense` returns `None` only outside
    `BODIES`, every line listed below reads as C29, and `test_series.py`'s `test_section_sense` checks "sense null for
    Ra and Ke only"; the 100-case cross-check shows 0 mismatches, `$SCRATCH/check-91934/xcheck-compare.log` and
    IR-SU's own run named in the review log).
    **IR-SU-oracle, this round** (`oracle/py/synodic.py` `leg_sense`, which `oracle/py/series.py` calls for each
    elongation series; `oracle/tests/test_synodic.py`, which expects `None` outside Mercury and Venus at this revision;
    IR-SKY §10 R28 asks the same): SCOPE C29, §4.1 as it now stands. Every line of the two files that states the
    pre-C29 rule changes in the same landing, so that none contradicts C29 (line numbers at this revision):
    - `oracle/py/synodic.py:1–2`, the module docstring: "the leg sense of Mercury and Venus that SU2's elongation
      series carries (SU §4.1, SCOPE C3)" becomes "the leg sense of SU1's six grahas that SU2's elongation series
      carries (SU §4.1, SCOPE C3, C29)".
    - `oracle/py/synodic.py:440`, the section banner: "SU §4.1 the leg sense of Mercury and Venus over an SU2 window
      (SCOPE C3)" becomes "SU §4.1 the leg sense of SU1's six grahas over an SU2 window (SCOPE C3, C29)".
    - `oracle/py/synodic.py:458–459`, `leg_sense`'s docstring: "None for every body other than Mercury and Venus; for
      them {atStart, turns: [{jdUt, sense}]}" becomes "None for every body other than SU1's six grahas (SU §1: Mo, Ma,
      Me, Ju, Ve, Sa), so for Rāhu and Ketu; for the six {atStart, turns: [{jdUt, sense}]}".
    - `oracle/py/synodic.py:467–468`: `if body not in INFERIOR: return None` returns `None` only for a body outside
      SU §1's six (`BODIES`), with no other special case.
    - `oracle/tests/test_synodic.py:1226`, the section banner: "(SCOPE C3)" becomes "(SCOPE C3, C29)".
    - `oracle/tests/test_synodic.py:1262–1280`, `test_sense_field`: its docstring (:1263–1265) says "an object
      {atStart, turns} for Mo, Ma, Me, Ju, Ve and Sa and null for Ra and Ke (leg_sense: null for every body outside
      SU §1's six)"; the per-body check (:1271–1273) expects `["atStart", "turns"]` for each of the six and `None` for
      the others; "sense null except Me and Ve" (:1276) becomes "sense null except SU1's six" and expects
      `["Mo", "Ma", "Me", "Ju", "Ve", "Sa"]`; "Me and Ve: leg_sense over the window" (:1278–1279) compares the six
      non-null entries with `leg_sense` of the six over the window, and asserts `{atStart: 'east', turns: []}` for Mo
      and `{atStart: 'west', turns: []}` for Ma, Ju and Sa; the Mercury turn check (:1280) and the topocentric check
      stay.
    `oracle/tests/test_series.py` is
    IR-SKY's oracle twin's file, not IR-SU-oracle's, and C30's leave covers only IR-SKY's two TypeScript files: its
    `test_section_sense` ("sense null except Me and Ve", which fails once `leg_sense` lands) changes under IR-SKY §10
    R29, in the same landing (it then expects `sense` for Mo, Ma, Me, Ju, Ve and Sa, and `turns == []` with `at_start`
    `'east'` for Mo and `'west'` for Ma, Ju and Sa). `sense` is §4.1's object for each of SU1's six
    grahas (Mo, Ma, Me, Ju, Ve, Sa) and `None` for every other body, by the one rule of §4.1 (the points of item 1,
    `rising` on r = vgeo(P) − vgeo(Su) of §0.2, one turn per pair whose `rising` differs, `atStart` and `turns` as
    items 3 and 4), with no special case for the four that never turn: r is read at every point for them as for
    Mercury and Venus. Expected values (§4.1, §9 item 11): over every window the Moon `{atStart: east, turns: []}`
    and Mars, Jupiter and Saturn `{atStart: west, turns: []}`, the sense of SU1's one leg (§2.6); r keeps its sign at
    every point of the step-1 grid of the range (the Moon +10.741 to +14.391 °/d, Ma −1.421 to −0.199, Ju −1.155 to
    −0.723, Sa −1.103 to −0.821, as §2.11's survey); the same where SU1 refuses (1800-06-01: Ma, Ju, Sa; 2399-06-01:
    Ju; 1801-10-01 12:00 UT: Ma; the Moon at `jdUtMin + 1` and at 2399-12-29 12:00 UT) and under topocentric settings.
    The `series-ext` leaf keeps its shape (§8.4): 400 of the 800 `sense` leaves of the 100 cases (four bodies per
    case) change from `null` to an object, compared exactly. The TypeScript side has landed (`src/engine/series.ts`
    calls `legSense` for the six), so until this lands the 100-case cross-check reports each `sense` leaf of Mo, Ma,
    Ju and Sa as `null` (oracle) against an object (TypeScript).
20. **Applied** (the orchestrator, 2026-12-15: the first confirming command below prints nothing, and the second prints
    each of its twelve strings once). **Orchestrator** (SCOPE C29 and C90 in the plan's text; S16 builds from these
    lines). Line numbers are those of
    2026-12-13 23:00, re-checked on 2026-12-14; where they drift, the quoted text governs.
    - `docs/plan/INSTRUMENTS-PORT.md` §5.2 (lines 555–559): the two comments above `ElongSense` and
      `ElongationSeries` as IC §2 now reads them: "SU2: the sense of a graha's leg over the series window (IR-SU §4.1,
      SCOPE C3, C29): `'east'` where the geocentric elongation rate is positive, `'west'` where it is not; `atStart`
      at `start`, and at each greatest elongation in longitude inside (start, end) a turn with the sense from then on
      (only Mercury and Venus turn)." and "`sense`: the Moon, Mars, Mercury, Jupiter, Venus and Saturn; null for Rāhu
      and Ketu."
    - `docs/plan/INSTRUMENTS-PORT.md` §6.8 Data (lines 1563–1564): "Me's and Ve's lane and chevron from SU2's
      `ElongationSeries.sense` (§5.2)" becomes "each refused graha's travel chevron, and Me's and Ve's lane, from SU2's
      `ElongationSeries.sense` (§5.2; C3, C29)". §6.8 States (lines 1646–1647): "Me's and Ve's lane and chevron follow
      SU2's `sense` (C3); the chevron of a refused Mo, Ma, Ju or Sa is open (IR-SU Request 14 ruling 3)" becomes "every
      refused graha's chevron, and Me's and Ve's lane, follow SU2's `sense` (C3, C29: east for Mo, west for Ma, Ju and
      Sa, never turning)". T-STATE's refused list (lines 1582–1588) gains the chevrons Request 14's Tests now name
      (Ma, Ju and Sa west on 1800-06-01; Ju west on 2399-06-01; Mars west on the mixed days and at Transit
      1801-10-01), and its last two items change: "Transit at 2399-12-29 12:00 UT, Mercury far and east from `sense`"
      (line 1586) becomes "Transit at 2399-11-20 12:00 UT, Mercury near and west, Venus far and east, Mars and Jupiter
      west, each from `sense`" (no transit chart exists at 2399-12-29: the engine refuses it with DATE_OUT_OF_RANGE,
      IR-SU §4.1), and "the Request 16 and Request 7 days once those land" becomes "the Request 16 days (its
      geocentric half has landed) and the Request 7 day once it lands". After the 2399-11-20 item the list gains
      (SCOPE C90; Request 14's Tests): "Transit at the edges of the transit chart's span (SCOPE C90: `setInstant`
      holds the tab's instant to [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT, read to the millisecond): the dial's
      `→` from 2399-11-30 00:00:00 UT and `←` from 1800-02-01 23:59:00 UT leave the instant where it was, the kit's
      status announcing the range message and the dial nothing of its own, and `→` from 2399-11-29 23:59:00 UT and `←`
      from 1800-02-02 00:00:00 UT move it (the dial stands at the start of a minute; the last millisecond on either
      side is `setInstant`'s own test)".
    - `docs/plan/INSTRUMENTS-PORT.md` §6.8 Performance (lines 1615–1617): "a refused Me or Ve in Birth mode with a
      known time waits on one more GO4 `elongation` request for its lane and chevron (its `sense.atStart`)" becomes "a
      refused graha in Birth mode with a known time waits on one more GO4 `elongation` request for its chevron, and
      Me's and Ve's lane (its `sense.atStart`; C3, C29)". The rest of the sentence stays: the request is issued after
      the refusal, and the graha lands within one more 150 ms step of its SU1 figure (on 1800-06-01 with a known time
      Ma, Ju, Ve and Sa wait on it, on 2399-06-01 Ju and Ve).
    - `docs/plan/INSTRUMENTS.md` T1-10 States (lines 1925–1927): "*The chevron of a refused Candra, Maṅgala, Guru or
      Śani* is open (IR-SU Request 14, ruling 3): …" becomes "*The chevron of a refused Candra, Maṅgala, Guru or Śani*
      comes from SU2's `ElongationSeries.sense` too (C29; by the same rule, it never turns for them: `east` for Candra,
      `west` for the others), read through the same request as Budha's and Śukra's; they have no lane. Under D24 the
      renderer never supplies the sense." The GO4 row of the request table (line 2056): "and for Mercury and Venus the
      leg sense over the window (`ElongationSeries.sense`, ruling C3)" becomes "and for each of SU1's six grahas the
      leg sense over the window (`ElongationSeries.sense`, rulings C3 and C29)". T1-10 Tests' T-STATE list (lines
      1959–1972), which PORT's T-STATE follows, gains the same chevrons as PORT's: on 1800-06-01 "Maṅgala, Guru and
      Śani a west chevron, Śukra far and east, all day, from `sense`"; on 2399-06-01 "Guru a west chevron from
      `sense`"; on the two mixed days "Maṅgala a west chevron from `sense`"; at Transit 1801-10-01 "a west chevron
      from `sense`". Its Transit item at 2399-12-29 (lines 1967–1968: "Transit mode at 2399-12-29 12:00 UT (Budha
      refused, in a far leg since its turn of 2399-12-27 11:15 UT: the far lane and an east chevron, from `sense`)")
      becomes "Transit mode at 2399-11-20 12:00 UT on any natal chart (Budha refused, in its near leg since its turn
      of 2399-11-18 12:49 UT: the near lane and a west chevron; Śukra refused, the far lane and an east chevron;
      Maṅgala and Guru refused, a west chevron; each from `sense`, the dot, label, C and R from the transit chart;
      Candra and Śani served). No transit chart exists outside [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT: it is
      dated in UTC, and the engine refuses a civil date outside its range (DATE_OUT_OF_RANGE)." (S16 found 2399-12-29
      without a transit chart: IN-suryantara §9 delta 57; IR-SU §4.1.) After it the list gains (SCOPE C90; Request
      14's Tests): "The tab's instant is held to that span (SCOPE C90), read to the millisecond, so Transit mode stands
      where no transit chart exists only at now under a clock outside it (the dial's beyond state): the dial's `→` from
      2399-11-30 00:00:00 UT and `←` from 1800-02-01 23:59:00 UT leave the instant where it was, the kit's status
      announcing the range message and the dial nothing of its own, and `→` from 2399-11-29 23:59:00 UT and `←` from
      1800-02-02 00:00:00 UT move it."
      "Once IR-SU Request 16 lands, 2399-04-29" (line 1968) becomes "With IR-SU Request 16's geocentric half (landed),
      2399-04-29".
    - The orchestrator then confirms both edits with the two commands below. Each joins the two files into one line
      (`tr` turns each line break and its indent into one space), so a sentence wrapped across lines is still found.
      The first prints nothing once every old text is gone; today it prints twelve matches of ten strings, at PORT
      555, 559, 1564, 1586, 1587, 1615 and 1646–1647 (two) and INSTRUMENTS 1925, 1967, 1968 and 2056. The second
      prints each of its twelve strings once Request 20's new text is in, and nothing today:
      `cat docs/plan/INSTRUMENTS-PORT.md docs/plan/INSTRUMENTS.md | tr -s '\n ' '  ' | grep -o 'Venus; null for every other body\|is open (IR-SU Request 14\|refused Me or Ve in\|2399-12-29\|Once IR-SU Request 16 lands\|sense of Mercury.s or Venus.s leg\|lane and chevron from SU2\|lane and chevron follow SU2\|Request 14 ruling 3\|for Mercury and Venus the leg sense\|Request 16 and Request 7 days' | sort | uniq -c`
      `cat docs/plan/INSTRUMENTS-PORT.md docs/plan/INSTRUMENTS.md | tr -s '\n ' '  ' | grep -o "SU2: the sense of a graha's leg\|the Moon, Mars, Mercury, Jupiter, Venus and Saturn; null for Rāhu and Ketu\|each refused graha's travel chevron, and Me's and Ve's lane, from SU2's\|every refused graha's chevron, and Me's and Ve's lane, follow SU2's\|Transit at 2399-11-20 12:00 UT, Mercury near and west\|a refused graha in Birth mode with a known time waits on one more GO4\|Śani\* comes from SU2's .ElongationSeries.sense. too\|for each of SU1's six grahas the leg sense\|Transit mode at 2399-11-20 12:00 UT on any natal chart (Budha refused\|With IR-SU Request 16's geocentric half (landed)\|SCOPE C90: .setInstant. holds the tab's instant\|The tab's instant is held to that span (SCOPE C90)" | sort | uniq -c`
21. **Applied** (IR-SU-oracle, 2026-12-14: `test_sense_where_su1_refuses` reads the 2399-11-20 chart for Me and Ve,
    the Mars and Jupiter spans and the expected list as below, and its docstring as below).
    **IR-SU-oracle** (`oracle/tests/test_synodic.py` `test_sense_where_su1_refuses`, line numbers of 2026-12-13): §4.1
    and §9 item 11 as they now stand. No transit chart exists after 2399-11-30 23:59:59 UT (the engine refuses its
    UTC date, SU §4.1), so 2399-12-29 12:00 UT is not Request 14's Transit-mode chart; the series still serves it.
    - The docstring (:1380–1390): "then east from 2399-12-27 (Transit mode) to the range end" becomes "then east from
      2399-12-27 to the range end (no chart reaches it; a series window does, SU §4.1)"; "and 2399-12-29 12:00 UT (Transit
      mode) Mercury east" becomes "and Request 14's Transit-mode chart of 2399-11-20 12:00 UT: Mercury west, Venus
      east, Mars and Jupiter west (the Moon and Saturn served)"; "and for the Moon at JD_UT_MIN + 1 and 2399-12-29
      12:00 UT" stays, read as two series instants.
    - The chart loop (:1410–1418): the item `("Me", "2399-12-29 12:00", "Transit mode", "east")` becomes
      `("Me", "2399-11-20 12:00", "Transit mode", "west")` and `("Ve", "2399-11-20 12:00", "Transit mode", "east")`;
      each still asserts that SU1 refuses the graha there and the one-minute window's sense. Mars and Jupiter at
      2399-11-20 12:00 UT join the `spans` of the four that never turn (`west`, no turn, SU1 refusing at both ends):
      `spans += [(b, t, t + 60 * SEC) for b in ("Ma", "Ju")]` with `t = jd_of("2399-11-20 12:00")`, after the Mars
      span of 1801-10-01 and before the Moon's two, so the expected list of the check "the refused Mo, Ma, Ju and Sa
      of SU §4.1" (:1436–1439) gains `("Ma", "2399-11-20 12:00"), ("Ju", "2399-11-20 12:00")` between
      `("Ma", "1801-10-01 12:00")` and `("Mo", "1800-01-02 01:09")`. Without that the check fails on landing.
      Mercury's `east` from 2399-12-27 stays asserted by the range-end window above it (`windows["Me"]`).
    Expected values (COMPUTED with the engine, `test/instruments/synodic.test.ts`): at 2399-11-20 12:00 UT SU1
    refuses Me, Ve, Ma and Ju and serves Mo and Sa; the senses are Me `west`, Ve `east`, Ma and Ju `west`, with no turn
    in the minute. No oracle value of the cross-check changes.
22. **Applied** (IR-SU-oracle, 2026-12-14: `test_sense_transit_gaps` and the constants `LOW_GAP_TURN_TT`,
    `LOW_GAP_TT_MS` and `GAP_INSTANTS`). Under SCOPE C90 the two gap instants are not Transit instants, and the
    clauses stand as engine facts (§4.1: birth instants reach the gaps). Applied too (IR-SU-oracle, 2026-12-15):
    `test_sense_transit_gaps`'s docstring (`oracle/tests/test_synodic.py:1474–1477`), "where Transit mode's instant has
    no transit chart", became "outside the transit chart's span, which birth instants reach and, under SCOPE C90, a
    Transit instant reaches only as `now` under a clock outside the span", with §4.1's second case beside it (the 12 JDs
    below 2399-12-01 00:00 UT, until Request 23's IK item 1 lands). IK's item 1 has landed (2026-12-15), and that
    parenthesis is now stale: **IR-SU-oracle** drops "(and, until Request 23's IK item 1 lands, as the 12 JDs below
    2399-12-01 00:00 UT that read as that instant; SU §4.1 "Transit mode where no transit chart exists")" and keeps
    the reference as "(SU §4.1 "Transit mode where no transit chart exists")". No assertion changes. **Applied**
    (`test_synodic.py:1474–1476`, checked 2026-12-16: the docstring keeps the reference alone).
    **IR-SU-oracle** (`oracle/tests/test_synodic.py`, `test_sense_where_su1_refuses` or a test beside it; §4.1 and §9
    item 11 as they stand on 2026-12-14). §9 item 11 binds both sides except where it says TypeScript only, and its
    clauses below are new for the oracle:
    - *Mercury's turn of 1800-01-17* (§4.1, the low gap). Over [`JD_MIN`, 1800-02-01 00:00 UT] the sense is `west` at
      the start with one turn, `east`, in the grid pair [2378512, 2378513], SU1 refusing at it. The oracle asserts its
      instant in TT: its turn plus its own ΔT (`swe.deltat`) within 7 ms of TT JD 2378512.901672679 (the engine's turn,
      1800-01-17 09:38:05.913 UT, plus the engine's ΔT, 18.607 s). Not in UT, and not in `REFUSED_TURNS`, whose check
      reads UT within `MS_S`: there the oracle's ΔT is 0.275 s greater than the engine's (§1), so its turn falls at
      09:38:05.642 UT. COMPUTED with the oracle's own `leg_sense` (`$SCRATCH/irsu-w3fix2/py/band.out`): 4.22 ms after
      the engine's turn in TT; the engine's turn lies inside the 5.7-ms band of §4.1, and the oracle's 0.4 ms after
      the band's last sign change, inside `refine`'s last step.
    - *The two gap instants.* At 2399-12-01 00:00:00 UT SU1 refuses Ma, Me, Ju and Ve and serves Mo and Sa, and the
      senses over a minute from the instant are Mo `east`, Ma `west`, Me `west`, Ju `west`, Ve `east` and Sa `west`, with
      no turn. At 1800-01-31 23:59:59 UT SU1 refuses Ma, Me, Ju, Ve and Sa and serves Mo, and the senses are Mo `east`,
      Ma `west`, Me `east`, Ju `west`, Ve `east` and Sa `west`, with no turn.
    - *The last instant with a transit chart*, 2399-11-30 23:59:59 UT: SU1 refuses Mercury, and its sense is `west`.
      The transit chart's own span is TypeScript only (§9 item 11).
    - *Beyond the range.* At 1799-12-31 12:00 UT and at 2400-01-01 12:00 UT SU1 refuses each of the six grahas, and
      the series over a minute from the instant refuses, each with DATE_OUT_OF_RANGE.
    Expected values COMPUTED with the engine (`test/instruments/synodic.test.ts`; `$SCRATCH/irsu-w3fix2/eng/edges.out`).
    No oracle value of the cross-check changes.
23. **Applied** (2026-12-14: IK's bound in `kit/bus.ts`, its unit test, the kit's status item and IK.md §10's
    *The instant's span* bullet; S14, S15, S16 and S18 bound by `setInstant`; 2026-12-15: the orchestrator's PORT §4.8
    sentence and IK's items 1–3; S16's edge steps and delta 88's millisecond reading; IN-orrery §5's cost, checked
    2026-12-16; 2026-12-16: IK's item 3, the summary of the cost, and S16's item 3, delta 88's sentence on the
    Chennai form). Nothing is open.
    **IK, then S14, S15, S16, S18 and the orchestrator** (SCOPE C90; Request 14's *Transit mode where no transit chart
    exists*: its rule, its cost and its Tests). Line numbers of 2026-12-15 (S15's and S16's of 2026-12-16); where they
    drift, the quoted text governs.
    - **IK. Applied** (2026-12-14; items 1–3 on 2026-12-15, `kit/bus.ts` and `bus.test.ts` at 15:13, IK.md at 15:23).
      `src/renderer/src/instruments/kit/bus.ts` exports `INSTANT_MIN` (JD 2378527.5) and `INSTANT_END` (JD
      2597610.5), built from `CIVIL_DATE_MIN` and `CIVIL_DATE_MAX`, and the predicate `instantInRange`. `setInstant`
      returns `false` for a refused value, leaves the record as it was, calls no change listener, and calls each
      `onInstantRefused` listener with the tab. `InstrumentStatus` (`useInstantRefusals`) announces
      `DATE_RANGE_MESSAGE` for each refusal, so a writer gives no second message (IK.md §14's wave-4 note).
      1. *The predicate reads the instant to the millisecond* (Request 14's rule, §4.1). `instantInRange` takes
         `'now'`, and a number whose `instantMs` (`src/shared/format.ts`, display §9.6.0) lies in
         [`Date.UTC` of `CIVIL_DATE_MIN`, `Date.UTC` of the day after `CIVIL_DATE_MAX`) (`bus.ts:37–41`, `SPAN_MS` at
         `:20`); NaN and ±∞ fail the two comparisons. Its doc comment and `setInstant`'s say that the instant is read
         to the millisecond, as `transitInput` dates the transit chart. At the 801 representable JDs from 16.093 ms
         below to 16.093 ms above each bound it agrees with the engine's own answer, `computeChart` on
         `transitInput` (§4.1, `$SCRATCH/irsu-w5r2v/eng/span.out`: 0 of 1 602 differ). S16's `chartCovers` is
         `instantInRange` itself.
      2. *The unit test* (`test/ui/instruments/kit/bus.test.ts`). `INSTANT_MIN - 1e-9` is taken and
         `INSTANT_END - 1e-9` refused (`:138`). `setInstant` itself takes 2399-11-30 23:59:59.999 UT, 1800-02-01
         00:00:00.000 UT and JD 2378527.499999999, and refuses, with the record unchanged and no change listener
         called, 2399-12-01 00:00:00.000 UT, JD 2597610.499999999, 1800-01-31 23:59:59.999 UT, 2400-01-01 12:00 UT,
         1799-12-31 12:00 UT, NaN, Infinity and −Infinity (`:140–155`).
      3. *IK.md §10's* The instant's span *bullet* (`IK.md:581–594`) states the bound, the refusal, the status item's
         `DATE_RANGE_MESSAGE`, the writer reading the return, the millisecond reading, `'now'` always taken, C90's
         reason beside "so every writer is bound", and a pointer to Request 14's cost. **Applied** (2026-12-16,
         `IK.md:603–604`, word for word): the pointer's summary of the cost (then `IK.md:588–589`, "a Transit
         instant at now under a clock outside the span, the River's boundary steps past either end") was not
         Request 14's *Cost*. That has three items: (1) the ends of a local day, the civil day and the Pañcāṅga day;
         (2) the River's boundary steps; (3) the Strands' gaps. `'now'` under a clock outside the span is in the
         rule's second bullet, not in the cost. The sentence became "The bound's cost (the ends of a local day, the
         River's boundary steps, the Strands' gaps) is stated in IR-SU Request 14's *Cost*."
    - **S14. Applied.** `Transits.tsx` `setAt` returns the bus's answer and holds the view's own instant by
      `instantInRange`. `strands/model.ts` `clampInstant` holds to [`INSTANT_MIN`, `INSTANT_LAST`], and a Ledger row
      outside the span moves nothing. IN-strands §6 states the bound and its cost: the strands are drawn some 31 days
      wider at each end than the span, where the instant cannot stand (Request 14's cost (3)), and the civil-day ends
      (cost (1)). The tests are `test/ui/transit-instant-span.test.ts` and `test/ui/instruments/strands.test.ts`. For
      the gaps S14 chose to keep drawing them and to hold the instant to the span. Nothing is open.
    - **S15. Applied:** `Panchanga.tsx`'s day stepper and typed date ask only for an instant the bus takes: the same
      clock on the new date where the bus takes it, else the span's nearest instant (1800-02-01 00:00 UT, or
      2399-11-30 23:59 UT, its last whole minute), said once (`orrery/names.ts` `inRangeNearest`, `heldWords`), so a
      date in range is never refused. The alignment of the instant to the day takes the same clock a day on or back
      only where the record holds it and the bus takes it, else the record's sunrise. The Orrery's moves read
      `setInstant`'s return. IN-orrery §5 states the bound and the kit's one message. The cost, as asked below, is
      **applied** (IN-orrery.md:395–414, checked 2026-12-16: the Pañcāṅga day's window W, each end's rule, every figure
      listed here, and the record's clock deciding, not the side of Greenwich). As asked: IN-orrery
      §5 states the cost in terms of the Pañcāṅga day, the day record's window W (panchanga §15.0.3; Request 14's cost
      (1), *The Pañcāṅga day*, with its figures). Its sentence "east of Greenwich the civil day 1800-02-01 begins
      before its 00:00 UT, and west of it the Vedic day of 2399-11-30 runs past 2399-12-01 00:00 UT (Los Angeles before
      sunrise: …)" (IN-orrery.md:386–388) holds only in part. The day dated 2399-11-30 loses [2399-12-01 00:00 UT,
      W.end) wherever W.end falls after that instant, under any clock: W.end is the local-mean midnight that ends
      2399-11-30 where that date has no sunrise, else sr1, the sunrise that starts the next Vedic day (panchanga
      §15.0.1), where window n + 1 has a sunrise, and the sunrise of 2399-11-30 plus one day where it has none. sr1 is
      the sunrise of 2399-12-01 wherever that date has one, and it can fall in the 6 h before the local-mean midnight
      that starts 2399-12-01, where that date has no sunrise of its own (astro-core §6.4.1) and W still ends at sr1
      (Greenwich 7.80 h, New Delhi 1.49 h, New York 12.07 h, 68.29° N 15° E 10.31 h through sr0 + 1 d, 68.30° S 120° W
      on Etc/GMT+8 7.87 h through sr1 with no sunrise of 2399-12-01's own, Utqiaġvik 10.45 h; not Tokyo, nor 68.35° S
      0° on Etc/UTC, whose sr1 falls at 2399-11-30 23:53:42.863 UT). The day dated 1800-02-01 loses [W.start,
      1800-02-01 00:00 UT) wherever W.start falls before that instant: W.start is its sunrise, or the local-mean
      midnight that starts it where it has none (Tokyo 2.22 h, Longyearbyen 1.04 h). The side of Greenwich does not
      decide either end, nor the civil day's: the record's clock does. Where it runs a day ahead of local mean time
      (k = 1, panchanga §15.0.5), a place west of Greenwich loses the start of 1800-02-01 (Utqiaġvik 2.88 h and Sitka
      6.83 h, on their clocks of 1800, the Russian date) and nothing of 2399-11-30 (71° N 178.5° W on Asia/Anadyr's
      clock).
    - **S16. Applied** (IN-suryantara §9 delta 88; item 3, its one sentence, on 2026-12-16). `toInstant` reads the
      return, and a refused step announces nothing of its own and leaves the focus where it was. Delta 75's beyond
      state stays for `'now'` under a clock outside the span and for the engine's own refusal of the transit chart
      (§4.1). With IK's item 1 landed, `chartCovers` and `instantInRange` agree on every number (§4.1), so only `'now'`
      leads to the beyond state. The e2e's edge block (`test/e2e/steps/instruments/suryantara.mjs:1948–2150`) tests
      the refusals `→` from 2399-11-30 12:00 and from 2399-11-30 00:00:00 UT and `←` from 1800-02-01 00:00:00 UT, and
      the beyond state with the clock frozen.
      1. *The three edge steps* (applied; the Chennai form accepted 2026-12-16, S16's request of wave 5). The block
         gained the three steps of Request 14's Tests (`:2075–2081`, `:2134–2145`), each from now with the clock
         frozen at its instant (now is the start of the clock's minute, delta 31): `←` from 1800-02-01 23:59:00 UT (to
         1800-01-31 23:59:00) is refused, the mode line unchanged and the live region taking only
         `DATE_RANGE_MESSAGE`; `→` from 2399-11-29 23:59:00 UT (to 2399-11-30 23:59:00) and `←` from 1800-02-02
         00:00:00 UT (to 1800-02-01 00:00:00) are taken, the mode line moving to the target. With `→` from 2399-11-30
         00:00:00 UT refused, the dial pins the high bound to (2399-11-30 23:59:00, 2399-12-01 00:00:00] UT and the
         low one to (1800-01-31 23:59:00, 1800-02-01 00:00:00] UT; `setInstant`'s own test (IK item 2) pins each to
         the millisecond. The steps run on the reference chart at Chennai, not at the UTC place this item first
         asked for. Request 14's Tests now admit that form: the frozen clock and the step (`t + days`, a JD) fix each
         target in UT whatever the zone, each check names its step's UT instant and reads the mode line in the
         zone's offset at it (+05:30 in 2399; tzdb's +05:53:28 in 1800), so the bounds pinned are the same, and the
         east zone also tells a bound in UT from one wrongly held on the local date, which a UTC place cannot. The
         lines read `2399-11-30 05:29` → `2399-12-01 05:29` (taken), `1800-02-02 05:52` (refused, unchanged) and
         `1800-02-02 05:53` → `1800-02-01 05:53` (taken). Run `S16-w7-r1` (2026-12-16 01:42, steps `strength` and
         `instruments/suryantara`; `$SCRATCH/port/c/runs/S16-w7-r1.log:884`, `:886`, `:902`, `:919`, `:931`, `:933`,
         `:935`): the four refused steps, the refusal from the host and the two taken steps pass. Its five failures
         are the Transit scrub frame's p95 at 1280 (three readings, 8.20 to 9.10 ms against 8, under load; reported,
         not judged) and the two state lines that count them.
      2. *Delta 88's* Tests (applied, IN-suryantara.md:1101–1121) name the steps, and its last sentence reads the
         bus's instants to the millisecond, as asked: "2399-12-01 00:00:00.000 UT refused and 2399-11-30
         23:59:59.999 UT taken; 1800-02-01 00:00:00.000 UT taken and 1800-01-31 23:59:59.999 UT refused, each instant
         read to the millisecond (a JD less than 0.5 ms before 1800-02-01 00:00 UT reads 00:00:00.000 and is taken;
         IR-SU Requests 14 and 23)".
      3. **Applied** (2026-12-16, `IN-suryantara.md:1116–1118`, word for word). Delta 88's "They pin the same bounds;
         the UTC place is not met as written and is left to 2B." became "They pin the same bounds, and IR-SU accepts
         this form (Request 14's Tests; Request 23, S16 item 1): the zone does not move the targets, and an east zone
         also tells a bound in UT from one on the local date."
    - **S18. Applied.** `river/model.ts` `boundaryGo` and `BhavaRiver.tsx`: a refused boundary step keeps the instant
      and the window and says nothing of its own. IN-river §6 states the bound and the two charts of Request 14's cost
      (2), and `river.test.ts` tests it ("C90: a boundary step the tab bus refuses …"). Nothing is open.
    - **Orchestrator. Applied** (2026-12-15, `INSTRUMENTS-PORT.md:405–409`, word for word).
      (`docs/plan/INSTRUMENTS-PORT.md` §4.8 *View instant*, line 405). After "per tab (keyed by
      the tab id carried in `idPrefix`)," add "held to the transit chart's span, [1800-02-01 00:00:00, 2399-12-01
      00:00:00) UT, read to the millisecond, inside `setInstant`, which leaves the instant where it was for any other
      number and returns false, while the kit's status item announces the range message once and the writer adds none
      (SCOPE C90; IR-SU Request 14),". T-STATE's items for the edges are Request 20's.

## 12. Choices where the sources leave room

1. **Greatest elongation in longitude, not angular** (§2.2 item 3). The dial plots e in longitude, so its lane ends
   must be extrema of that e; the angular extremum (NAO) would put the lane end at a value e never reaches. Recorded as
   a convention with derived vectors only (§7.3).
2. **Motion and greatest elongations geocentric, positions in the chart frame** (§0.3): the ledger's rule, for the
   same reason (the parallax reverses the topocentric rates several times a day near a turning point).
3. **The Moon's retrograde orb is its direct orb** (§3): the orb the engine would apply, not an unused setting.
4. **`leg: null` for one-conjunction cycles** (§2.6) rather than a name that is false for Mars at opposition.
5. **No combustion events under kālāṃśa** (§2.4 item 6) rather than a longitude approximation the chart does not use.

## Review log

### IR-SU spec delta (2026-12-10)

Written from the sources of §0.1 and the experiments in `$SCRATCH/irsu/` (`survey.py`, `topo.py`, `ev2026.py`,
`pac_ge.py`, `pac_switch.py`, `pac_moon.py`, `pac_moon2.py`; throwaway, not in the repository). No code yet.

### IR-SU TypeScript step (2026-12-10)

- §7: the engine's ΔT is 69.05–69.14 s in 2026, not the 68.80–68.88 s of pyswisseph 2.10.03 that the UT columns
  used; stated, with the TT instants as the expected values. No rule changed.

### IR-SU arbitration (2026-12-11)

- The TypeScript and oracle sides, written separately from this file, agree everywhere: the 500-case cross-check
  (seed 4242) has 0 mismatches in `synodic-ext` and `graha-ext` (every numeric leaf of both sections bit-identical);
  the §8.3 sweeps have 0 mismatches over 100 cases × 8 patches (the orb switch at a station, the cut at a leg end and
  the kālāṃśa case each occur in them); and cases at the range ends (§9 item 6: Mars refused at JD_UT_MIN + 100,
  served at 2379200 and 2597500) give the same served and refused cycles on both sides. No rule changed.
- Request 3 now also names the `VARIANTS['graha-ext']` list of `test_graha_e7a.py`; Request 10 added (IC's contracts
  test).

### IR-SU fix round 1 (2026-12-11; the adversarial review's findings)

- **§4 item 4 (rule added).** A greatest elongation inside an unknown birth day moves Mercury or Venus to the other
  lane and reverses its chevron, so `A.legAt` is the value at U0 only: the lane and chevron change times are the
  `maxElongEast` / `maxElongWest` events inside the window (Mercury about six birth days a year, Venus about one).
  Vector SU1-UT-3 (§7.8, Mercury 2026-02-19 IST, GE-01 at 20:05 IST); §2.11 gains the shortest leg (24 ± 1 days);
  Request 6 extended; Request 1 names the type comment.
- **§1, §2.7 (rule stated).** INTERNAL is thrown in exactly the two cases §2 names. The asta / udaya and station
  alternations hold by construction, so the arcs pair each opening event with the next closing one and nothing is
  checked at run time; the TypeScript check that threw INTERNAL there is removed, so both sides pair alike.
- **§8.1 Errors (rule stated).** Only DATE_OUT_OF_RANGE becomes an error row; any other error fails the section (null
  on both sides, which compare.py counts as a mismatch). The TypeScript side already did this. The oracle's
  `synodic_ext` turns every `SynodicError` into a row and must follow this text (IR-SU's oracle side).
- **Provenance.** SU1-ST-PAC is derived (E13A-X worked the PAC-NL26 stations by hand) and quotes E13A-X's working;
  §7.2's heading says so. SU3-AM-ORBS asserts only the seven numbers AM-COMB prints (no retrograde orb for Ma, Ju, Sa).
  SU1-CX-DRIK's |e| values are checks, moved out of the expected items.
- **Text.** §2.11 counts both conjunctions of each Me and Ve cycle; §10's cost names the Moon's 2 calls, records the
  Moon and topocentric timings (scratch run; topocentric exceeds 150 ms at p95 only under a load near four times the
  core count) and adds Request 12; Request 11 (vargas §1.5.5) added; the blocking typecheck of Requests 1 and 2 is
  stated above them.

### IR-SU fix round 2 (2026-12-11; the second review's findings)

- **§3, §8.2, §9 item 9 (SU3, rule changed until Request 2 lands).** The records of Su, Ra and Ke carry no `orbs` key
  instead of `orbs: null`, which the declared `orbs?: {…}` does not admit; `combustionOrbs` still returns null for
  them, the `graha-ext` dump still writes null, so the cross-check and the oracle are unchanged. The typecheck error
  at `dignity.ts:683` is gone. Request 2 is no longer blocking; Request 1 still is (§11).
- **§2.11, §4 item 4, §5, §9 item 8, Request 6 (bounds restated).** The topocentric figures 0.00062°, 0.0043° and
  1.97 h were maxima over five observers, not bounds: other observers exceed them. Re-measured over a global grid of
  2 664 observers (pyswisseph, 2020–2030): 0.00065° (Me), 0.0045° (Ve), 1.993 h (the Moon); the file now uses the
  bounds 0.0007°, 0.005° and 2.0 h for that decade, and states the ceilings that hold for every observer (about
  0.011°, 0.012° and 2.3 h). The engine reproduces the three maxima at the grid's observers (0.000649°, 0.004493°,
  1.99292 h). §9 item 8's tests add those observers and must reach 98 % of each maximum.
- **§7.1 (tolerance changed).** NAO prints the minute rounded, so its vectors allow ±35 s (±30 s for the rounding, 5 s
  for the almanac's ephemeris and ΔT) instead of ±60 s, which let a 31–60 s regression pass. The engine's 38 instants
  lie within ±28.9 s of the printed minute, on both sides of it.
- **§7.4 (evidence restated).** AM-COMB's truncation rests on 23 of 24 engine instants lying 0.15–59.3 s after the
  printed minute (twelve of them more than 30 s after); AM-12's asta lies 0.26 s before it under the engine's ΔT,
  inside the 5 s slack. No rule changed.
- **§7.7, IR-SU.json (provenance).** The contrasts SU1-CX-NAO-GE and SU1-CX-NAO-RA name the vectors their SU1 side
  comes from (`su1.from`: SU1-GE-01 … 07, SU1-ST-PAC) instead of restating derived values in a published record; the
  test matches SU1's event with that vector's tolerance (the GE vectors' ±120 s and ±300 s, not ±60 s), and a policy
  test checks that every `su1` value of a published record is such a reference.
- **Spelling.** kālāṃśa (kāla + aṃśa), as astro-core §7.2 writes it; Request 13 asks the same in INSTRUMENTS and
  INSTRUMENTS-PORT before S16 copies the T1-10 caption.

### IR-SU Port-C round (2026-12-11; the third review's findings)

- **§7.3 (tolerance changed).** The greatest-elongation times allow ±30 s (Me) and ±60 s (Ve) instead of ±120 s and
  ±300 s, which were about 12 (Me: 120 s against GE-05's 9.8 s) and 21 (Ve: 300 s against GE-08's 14.4 s) times the
  largest |derived − check|, so they admitted a rate error that many times the PAC-NL26 − SE rate difference at those
  greatest elongations (corrected in the fix round of 2026-12-12). The engine's instants lie
  −2.2 to +9.8 s (Me) and +3.3 to +14.4 s (Ve) from the derived ones. The oracle's `GE_TOL` follows this text.
- **§2.8 (source changed).** `source` cites Sūrya Siddhānta 9.2–9.9, 10.1: 10.1 is the Moon's orb. Both sides.
- **§2.5 (stated, no rule changed).** The side of e at each conjunction and opposition kind, which `refine`'s right end
  already fixes; the tests assert it, and the bound |r|·1 ms with r at the event.
- **§1, §5, Request 14 (consumer state).** The served instants of each body for the dates the app accepts (the Moon
  always; Ma, Ju, Ve and Sa refused on 1800-06-01, Ju and Ve on 2399-06-01), and a request for T1-10's state when SU1
  refuses a cycle, which T1-10 does not define.
- **§5 "A station", Request 6 (consumer rule).** Measured: under topocentric settings, Mercury {15, 12}, New Delhi, the
  chart's C and SU1's asta arc disagree for the 102 minutes before the stationRetro of 2026-02-26; T1-10's rule line
  names the disagreement instead of a check.
- **§0.1, §7.1, §7.4, IR-SU.json (provenance).** NAO's rounding and AstroMitra's truncation are inferred from the
  instants; neither page states them, and the records now say so.
- **§8.2, §9 item 9, §11.** Requests 1, 2, 3, 8, 9, 10, 11 and Request 13's first three lines are applied; the records
  of Su, Ra and Ke carry `orbs: null`. Request 5 states what is met and why the row as written cannot be; Request 13
  lists the remaining occurrences.

### IR-SU Port-C fix round (2026-12-12; the review of the Port-C round)

- **Request 14, §4 item 6 (consumer state changed).** For an unknown birth time the refused state no longer takes the
  chart's e, C and R, which are values at the chart's instant (R-K): the graha keeps the SU2 capsule and the SU2 day
  range in the motion table, C and R come from the unknown-time keys (`dignity.combustion.<P>`;
  `unknownTime.arcs.<P>.stations`), and the whole day is refused when either call is (ruling 1, proposed; the
  alternative shows A's part up to `A.end`). The test charts gain 1800-06-01 with an unknown time and the two mixed
  days at New Delhi (1801-10-23: A refused; 2399-10-01: A served, B refused), whose SU1 facts §9 item 6 asserts.
- **§9 item 6, §1 (tests added; text corrected).** Item 6 dated the first and last Mars conjunctions of the range by
  their grid intervals' right ends (1801-10-24, 2399-10-01); they fall on 1801-10-23 12:53 UT and 2399-09-30 21:26 UT,
  as §1's table gives them. §1 states that the table's minutes are rounded (Mo 03:20:59.7 prints 03:21). Item 6 now
  asserts the whole table on both sides, within 30 s: a day outside each end refused, a day inside served with that
  conjunction as `start` or `end`; the refused sets of 1800-06-01 and 2399-06-01 at every UT instant of those dates;
  and the mixed days. The oracle's `test_served_range` can tighten from ±60 s to ±30 s.
- **§7.3 (justification corrected; tolerances unchanged).** The curvature e″ was taken as −0.12 °/d² at every Mercury
  greatest elongation; it is 0.045 to 0.123 °/d² in magnitude (−0.12 only at GE-01), so 1e-5 °/d moves the instant by
  7 to 19 s, GE-05's 9.8 s is a rate difference of about 5e-6 °/d (not 1.3e-5), and ±30 s admits 1.6e-5 to
  4.3e-5 °/d (not 4e-5). The tolerances stay about three (Me) and four (Ve) times the largest |derived − check|.
- **§0.3, §2.2 item 3 (stated, no rule changed).** e is frame-independent (1.4e-13°); r is not (up to 2.2e-6 °/d), so
  SU1's greatest elongation, the zero of SE's sidereal r, lies within about 8 s (Ve) and 2 s (Me) of the extremum of e
  computed from positions, where e differs by less than 1e-10°. The tropical − sidereal speed difference is the
  precession rate plus the nutation rate (SE's sidereal frame has no nutation): Mercury's 2026 stations shift by 3 to
  85 s, not about 44 s; Request 5's figure follows.
- **§11 (status).** Requests 4 (the `graha-ext` note), 5 and the first five bullets of 6 are marked applied with their
  lines; 4's Extension fold (2B), 6's rule-line bullet and 14 stay open. Two prose lines rewrapped at 120 columns.

### IR-SU fix round 3 (2026-12-12; the review of the Port-C fix round)

- **§9 item 6 (test scope corrected; both sides).** The refused sets of 1800-06-01 and 2399-06-01 were asserted over
  zones UTC−12 to UTC+14, but the app's clocks reach further: fixed offsets ±18 h, LM-4's birthplace mean time
  −15:56:04 at Manila before 1845 and +15:02:19 at Juneau before 1867, and up to 12 h from its zone's offset for any
  birthplace (+24:00 and −26:40 for the two births item 6 names), and an iṣṭakāla up to 2 d after D's sunrise. Item 6
  now asserts the sets over [D − 2 d, D + 5 d), with no served end inside it, and at the extreme births it names. The
  result is unchanged: the nearest served end is 34 days away (Ju, 1800-07-05).
- **§0.3 (figures corrected; no rule changed).** Saturn's tropical − sidereal station shift is up to about 76 min over
  1990–2049 and near zero where the nutation rate cancels the precession rate, not "half an hour to an hour"; Request
  5 follows. The r bullet now states its two effects apart: SE's speeds against its positions (8 s, 2 s) and the frame
  difference of r, which is at most 6.5e-7 °/d at the greatest elongations of §7.3, so their instants differ between
  the frames by up to 4 s (GE-08, 2027-01-03; 2.2 s in 2026), not "the 2026 instants ... up to 4 s".
- **§1 (provenance).** The engine and pyswisseph agree on the served ends within 0.3 s, not "to the grid day".
- **Request 14 (consumer state).** The lane and the travel chevron of a refused Mercury or Venus follow the sign of the
  geocentric r, which needs no grid point beyond the range; ruling 2 is now where the engine supplies that sign, not
  which lane to choose. Transit mode takes the known-time state at the transit instant, whatever the birth time.
- **§4 item 6.** One prose line rewrapped at 120 columns.

### IR-SU Port-C rulings C2 and C3 (2026-12-12)

- **§4 item 6, Request 14 ruling 1 (ruled, SCOPE C2).** A mixed unknown-time day is refused whole: one source for a
  graha's C and R within a day. The word "proposed" goes; the alternative is recorded as not taken.
- **§4.1 new, §1, §4 items 4 and 6, §5, Request 14 ruling 2 (ruled, SCOPE C3; field added).** SU2's elongation series
  carries the sense of Mercury's and Venus's leg over its window, `ElongationSeries.sense = { atStart, turns }`
  (`null` for the other bodies): the sign of the geocentric r at the window's start and each zero of r inside it,
  found by SU1's own bisection on the step-1 grid, so equal to SU1's legs and greatest elongations bit for bit where
  SU1 serves, and served where it refuses. The refusal's details stay data-free. IC §2 and §4 and IR-SKY §3.5 name the
  field; `src/shared/types/instruments.ts` declares it; `legSense` in `synodic.ts` implements it, called from SU2's
  block of `series.ts`. COMPUTED where SU1 refuses (engine and pyswisseph, the same to the millisecond): Venus's near
  leg 2399-02-16 09:22:06.839 to 2399-07-08 09:19:13.194 UT, Mercury west from 2399-11-18 12:49:02.460 UT.
- **§8.4 new, Request 15 new.** The `series-ext` leaf of the field, for IR-SKY's dump unit and the oracle together.
- **§9 item 11 new.** The field's tests (TypeScript: `synodic.test.ts` §9 item 11 and the §7.8 birth days in
  `synodic-vectors.test.ts`).
- **Request 14.** Names the field and the request that carries it in each mode, adds the test charts 2399-02-16 (an
  unknown time, a lane change inside the refused day) and 2399-10-03 (Mercury's mixed day), and opens ruling 3: the
  chevron of a refused Moon, Mars, Jupiter or Saturn, which C3 does not cover.

### IR-SU IR3 fix round 1 (2026-12-12; the review of the C2 and C3 round)

- **Request 14 (consumer state; a false premise removed).** "(the flag then holds over the window)" is gone: UT-7.2
  test (c) compares `combust` at the samples alone, so under orbs the settings accept a change of C and its return
  inside one sample step leave `dignity.combustion.<P>` unlisted, and a refused graha would print the working
  instant's C all day. Two such days where SU1 refuses, COMPUTED with the engine and pyswisseph (within 1 ms): Venus
  {0.03, 0.03} on 2399-04-29, combust 11:02:10.786–11:55:59.264 IST around its inferior conjunction and at no sample;
  Mercury {22.738147, 22.738147} on 2399-11-18, combust at every sample but not 18:04:48.936–18:33:17.002 IST around
  its greatest elongation. The second is a case the review's proposed rule (a sign change of e between two samples)
  does not catch. Request 16 asks the unknown-time owner for both rules; the two days join the test charts. R's rule
  is stated exact under geocentric settings, and under topocentric settings only once Request 7 lands.
- **§9 item 12 new (TypeScript).** The engine's side of those two days: SU1 refuses all day, `combust` is the same at
  the 25 samples, and it changes and returns within 1 s of the stated instants inside one step.
- **§9 item 9, Request 6, Request 14 (field path).** The unknown-time keys are `ChartResult.indeterminate`;
  `unknownTime.indeterminate` does not exist.
- **Request 15 (status; the TypeScript change written out).** The oracle side landed alone, so the 100-case
  cross-check reports 800 `series-ext.transit.elongation[*].sense` leaves missing in B. The lead routes the dump unit
  to IR-SKY in the same round, or IR-SU-oracle holds the key back until it lands; never both.
- **Requests 17 and 18 new.** PORT §5.2 declares `ElongSense` and `ElongationSeries.sense` as IC §2 does; IR-SKY §3.7
  and the `series.ts` header name `sense` as the series' one rule result.
- **Tests (no rule changed).** The range-end test of §9 item 11 reads r through the file's `rateAt` instead of a
  second copy of it.

### IR-SU IR3 fix round 2 (2026-12-12; the second review of the C2 and C3 round)

- **Requests 16, 14 and 7, §9 item 12 (a false claim removed).** Request 16 said `dignity.combustion.<P>` is exact
  once its two rules are in. Under topocentric settings it is not: P's orb follows the chart's R flag, which reads the
  topocentric speed, and near a station that speed can turn and turn back inside one sample step while every sample
  reads the same sign, so ST misses the station, neither key is listed, and C changes and returns unseen. Two days,
  COMPUTED with the engine: 2399-04-06 at 40° S 140° E (UTC−6:15), Venus {29.5, 30}, refused, retrograde and combust
  from about 05:31 to 05:58 UT inside the last step; Chennai 1954-10-27, Venus {27, 28.5}, served, direct and not
  combust from about 01:05 to 01:56 IST. Request 16 gains this third case; the key is exact under geocentric settings
  and waits on Request 7 under topocentric settings, as R's rule does. No third rule is proposed: the samples cannot
  see a sign change of the speed between two samples that agree, and Request 7 removes the cause. Request 14 states
  the limit, Request 7 its consequence, and Request 14's test charts and §9 item 12 gain 2399-04-06.
- **§4 (a known limit, SCOPE C6).** The zero of r is a noise band: at Mercury's greatest elongation of 2399-11-18, r
  changes sign 191 times within 31 ms, so the grid pair gives 12:49:02.460 UT (SU1 and SU2) and the sample step
  12:49:02.436 UT. The band is at most 74 ms (Mercury) and 0.49 s (Venus) over 2020–2030 and the four 2399 turns.
  Requests 14 and 16 now quote §4.1's 12:49:02.460 UT (18:19:02.460 IST) and name the .436 figure as the sample
  step's.
- **§4.1 and Request 14 (figures corrected).** Mercury stays west to the last accepted birth date, not to the last
  accepted date: it turns east at 2399-12-27 11:14:59.237 UT, inside the range that Transit mode reaches; Request 14's
  test charts gain Transit mode at 2399-12-29 12:00 UT (the far lane). The closest two topocentric turns at New Delhi
  are 92 min apart, not 93, and elsewhere two turns can fall inside one step.
- **§11 status.** Request 14 lists its open ruling 3; the status names the two rulings the orchestrator owes (Request
  14's ruling 3 and Request 15's remedy). Request 15's status records that neither remedy has landed.
- **Tests.** §9 item 11's range-end test asserts what its title claims: the points the series hands `legSense` (S in
  place of floor(S), E in place of ceil(E), and floor(S) … ceil(E) inside the range, read through a pass-through spy), a
  turn inside an end pair, and a range-end Mercury window's turns against the cut window's; it also asserts Mercury's
  turn of 2399-12-27 and the Transit-mode chart of 2399-12-29. §9 item 12 asserts t_j < t0 < t1 < t_(j+1) instead of "no
  sample between t0 and t1", and gains the topocentric day. The mixed-days test reads its windows through `birthDay`,
  and the synodic-ext test's local array is `refusedBodies`, no longer shadowing the file's `refused`.

### IR-SU Port-C green-up (2026-12-13; SCOPE C29 and C30, IR3's open findings)

- **§4.1, §1, §2.1, §4 items 4 and 6, §5, §8.4, §9 item 11, Request 14 ruling 3 (ruled, SCOPE C29).** `sense` covers
  the Moon, Mars, Jupiter and Saturn by the same rule, and stays `null` for Rāhu and Ketu. Their r keeps one sign at
  every point of the step-1 grid of the range, far from 0 against its change between neighbours (COMPUTED with the
  engine, `$SCRATCH/irsu-ts-c29/rsign.probe.ts`; the extremes equal §2.11's pyswisseph survey), so the Moon is `east`
  and the others `west` on every window, with no turn: the sense of SU1's one leg. A refused graha's chevron comes
  from `sense` for every body, never from the renderer (D24). Cost: none under geocentric settings; under topocentric
  settings 2 geocentric calls per step-1 point for each of the six (COMPUTED, `calls.probe.ts`: 14 418 geocentric
  calls on line 6's window from 2026-01-01, 8 784 more than before; since review 1 the six share the Sun's, so 7 per
  point and 8 928 in all, §4.1 Cost). Code: `legSense`'s comment (`synodic.ts`), the
  SU2 block of `series.ts` calls it for SU1's six grahas, the comments of `dumpExt/series.ts`, the IC type comments
  (`src/shared/types/instruments.ts`, IC.md §2 and its history note), all targeted edits under C29 and C30 and IR-SKY
  §10 SU-C29. Tests: §9 item 11 for the six (the 2020–2030 windows against SU1, r's sign over the whole range, the
  range ends, the charts where SU1 refuses Mo, Ma, Ju or Sa, the mixed days), the §7.8 birth days for every body, and
  `series-dump.test.ts` (`SENSE_BODIES`, and Mo `east`, Ma, Ju and Sa `west` with no turn in every case). Request 19
  asks IR-SU-oracle for `leg_sense`; Request 20 asks the orchestrator for PORT §5.2 and §6.8 and INSTRUMENTS T1-10.
  The 100-case cross-check with the engine's side of C29 (seed 4242, `$SCRATCH/check-48116/xcheck-compare.log`) has
  one mismatching key pattern, `series-ext.transit.elongation[*].sense`, 400 leaves: in every case the Moon's,
  Mars's, Jupiter's and Saturn's `null` (oracle, before Request 19) against `{at_start: east | west, turns: []}`; the
  16 turns of Mercury and Venus at a `t_jd` difference of 0, and every `synodic-ext` and `graha-ext.combustionOrbs`
  leaf, match.
- **Request 15 (applied, SCOPE C30), Requests 17 and 18 (applied), §11 status.** IR-SKY's IR3 fix 1 landed the
  TypeScript leaf; C30 ruled remedy (a) and gave IR-SU the leaf end to end. Request 17 is in PORT §5.2 as C3 left it;
  Request 18 is in IR-SKY §3.7 and the `series.ts` header, and IR-SKY's later wording of §3.7 is quoted. The
  orchestrator owes no ruling.
- **IR3's open finding on Request 16 (verified as fixed in IR3 fix round 2; no change).** Request 16 states the key
  exact under geocentric settings once both rules are in, and under topocentric settings only once Request 7 lands;
  its parenthetical names geocentric settings; Request 14's C bullet and test charts, Request 7 and §9 item 12 carry
  2399-04-06 at 40° S 140° E (UTC−6:15) with Venus {29.5, 30}, waiting on Request 7, and `synodic.test.ts` asserts
  that day.

### IR-SU Port-C green-up review 1 (2026-12-13)

- **§4.1 "never turn" (changed; corrected in review 2).** The finding held that "r does not depend on the ayanāṃśa
  (the two speeds share its rate)" contradicted §0.3, and the sentence was changed to say that only r's sign is
  independent of the frame, r spreading by at most 2.4e-6 °/d across Lahiri, Raman, Krishnamurti, tropical and
  tropical without nutation (every third integer JD, `$SCRATCH/irsu-ts-r1fix/rframe.py`, `rframe.out`). That premise
  was false: §0.3's difference lies between SE's sidereal frame and the tropical frame of date with nutation, which no
  setting uses, and under every ayanāṃśa of the app r is the same up to rounding. The 2.4e-6 bound was also a
  sampling's: every integer JD gives 2.542e-6 °/d against the tropical frame. Review 2 states r's independence with
  that evidence (§4.1). The least |r|, 0.199 °/d (Mars), was right.
- **§4.1 Cost and the C29 entry (fixed; IR-SKY §10 R30).** IR-SKY's §3.5 and `go4Run` now evaluate the geocentric
  Sun's speed once per instant for every body's r, so under topocentric settings a point costs 7 geocentric calls,
  not 12: 8 928 on line 6's window from 2026-01-01 (7 686 + 1 242), not 14 418, with the same values (COMPUTED with
  the engine, `$SCRATCH/irsu-ts-r1fix/calls.probe.ts`, `calls.out`: 10 026 geocentric calls under geocentric
  settings; 8 928 geocentric and 61 370 topocentric under topocentric settings; Mo east, Ma, Ju, Sa west with no
  turn, Me 19 turns, Ve 4). §4.1 Cost and §9 item 11 cite `test/engine/series-evals.test.ts` (IR-SKY's), which now
  holds the counts C29's "no evaluation under geocentric settings" rests on. At that revision two of its three
  `sense` cases failed on their baselines, not on the engine: the elongation of the Moon samples the Sun at the Moon's
  1/16-d instants too (481 topocentric Sun calls over 30 days against the 121 of its own 1/4-d grid, so 360 more), and
  a request for Mercury alone samples the Sun on Mercury's grid (10 calls in GE-01's window, so 64 against 54); the
  `sense` calls themselves are 5 × 32 and 54 as stated (COMPUTED, `$SCRATCH/irsu-ts-r1fix/evals.probe.ts`,
  `evals.out`). IR-SKY then corrected both baselines (the Moon elongation's own topocentric Sun calls,
  `moonSunCalls`; Su with Me), and its three `sense` cases pass, holding 0 evaluations under geocentric settings,
  5·n₁ for the four under topocentric settings, and 54 per turn (review 2). No request to IR-SKY remains on them.
- **Request 19 (rerouted).** `oracle/tests/test_series.py` is IR-SKY's oracle twin's file; C30's leave covers only
  IR-SKY's two TypeScript files. Its "sense null except Me and Ve" check now goes through IR-SKY §10 R29, in the same
  landing as `leg_sense` (IR-SKY §10 R28 asks IR-SU-oracle for the same change as Request 19).
- **§11 status.** The cross-check is still red on the `sense` leaf of Mo, Ma, Ju and Sa (400 leaves) until Request 19
  lands; C30's acceptance is met only then, and the lane does not close before it. Request 20 (PORT §5.2, §6.8,
  INSTRUMENTS T1-10 and the GO4 row) is still unapplied: the lines it names still read as before C29.

### IR-SU Port-C green-up review 2 (2026-12-13)

- **`leg_sense` and the oracle tests (two findings; owed by IR-SU-oracle, not fixed here).** Verified:
  `oracle/py/synodic.py` is unchanged since 2026-12-12 08:38 and still returns `None` outside Mercury and Venus, and
  `test_sense_field` still asserts that, so the 100-case cross-check stays red on
  `series-ext.transit.elongation[*].sense` (400 leaves, the four bodies that never turn) while every other IR-SU leaf
  is at 0 (`$SCRATCH/check-26894/` and the reviewers' `$SCRATCH/check-68370/`). Request 19 now names every oracle
  line that states the pre-C29 rule: the module docstring, both section banners, `leg_sense`'s docstring and its
  `INFERIOR` test, and each check of `test_sense_field` (the third finding on Request 19). IR-SKY §10 R28 asks the
  same and needs the same list. C30's acceptance is not met, and the lane does not close, until Request 19 and IR-SKY
  R29 land together.
- **PORT §5.2 and §6.8, INSTRUMENTS T1-10 and the GO4 row (two findings; owed by the orchestrator).** Verified: the
  lines still read as before C29. Request 20 gains the two places it missed: PORT §6.8 Performance (a refused Mo, Ma,
  Ju or Sa waits on the same GO4 `elongation` request for its chevron) and T1-10 Tests' T-STATE list, which PORT's
  T-STATE follows. It also gives the `grep` that must print nothing once it is applied.
- **§4.1, r and the ayanāṃśa (fixed).** Reproduced independently (`$SCRATCH/irsu-ts-r2fix/rsettings_all.py`, every
  integer JD of the range): across every ayanāṃśa setting r agrees within 1.6e-14 °/d, and only the tropical frame of
  date differs, by up to 2.542e-6 °/d (Mars, 2319-08-16). The reviewers' figures are sampled too: every 11th JD gives
  1.42e-14 for the settings, and their largest tropical spread, 2.4374e-6 at JD 2527725, is not the largest. §4.1
  now says that r does not depend on the ayanāṃśa, with these figures; review 1's entry is corrected.
- **Review 1's note on `series-evals.test.ts` (two findings; fixed).** Verified: the three `sense` cases pass
  (`$SCRATCH/check-63793/`: `series-evals.test.ts` with `series-dump`, `synodic`, `synodic-vectors` and
  `combustion-orbs`, 163 tests; the whole-project typecheck passes, so the last gate's `synodic.ts:313–314` error is
  gone). The note now records IR-SKY's correction, and no request to IR-SKY remains.
- **Request 15's status (fixed).** It named "§12's" log; IR-SU's §12 is its choices list. It now names the logs:
  `check-48116`, `check-26894` and `check-68370`.

### IR-SU Port-C green-up wave 3 (2026-12-13)

- **Request 19 (applied by IR-SU-oracle; verified).** `leg_sense` returns `None` only outside `BODIES`, the module
  docstring, both section banners and `leg_sense`'s docstring read as C29, and `test_sense_field` (and IR-SKY R29's
  `test_section_sense`) expect the six objects. IR-SU's own 100-case run (seed 4242,
  `$SCRATCH/check-92526/xcheck-compare.log`) reads "OK: no mismatches" for the whole cross-check, as IR-SU-oracle's
  `check-91934` does: the 800 `series-ext.transit.elongation[*].sense` leaves agree, 600 objects (the six grahas in
  each case) and 200 `null` (Ra and Ke) on both sides, and the 16 turns of Mercury and Venus at a `t_jd` difference
  of 0. C30's acceptance is met. §8.4, §11's status and Requests 15 and 19 say so.
- **Request 20 (still owed by the orchestrator; extended).** The confirming `grep` still prints
  `INSTRUMENTS-PORT.md:557` and `:1608` and `INSTRUMENTS.md:1925`. Request 20 now also carries S16's finding below
  (PORT's T-STATE at :1579, INSTRUMENTS T1-10 Tests at :1967) and the T-STATE wording for Request 16's landed days;
  its `grep` also catches `2399-12-29` and `Once IR-SU Request 16 lands`.
- **§4.1, §9 item 11 and Request 14's Tests (S16's finding; fixed).** "Transit mode, which reaches the range end" was
  false. Transit's chart is dated in UTC, and the engine refuses a civil date after 2399-11-30 with
  DATE_OUT_OF_RANGE, so no transit chart exists after 2399-11-30 23:59:59 UT, and the Transit-mode chart of
  2399-12-29 12:00 UT does not exist. (This entry first said that Transit mode reaches no instant after 2399-11-30
  23:59:59 UT, so that Mercury's far leg after 2399-12-27 and a refused Moon are never drawn. That was false: wave 3
  review 1 below.) It becomes 2399-11-20 12:00 UT (Mercury refused, near and west; Venus refused, far and east; Mars and
  Jupiter refused, west; the Moon and Saturn served), as IN-suryantara §9 delta 57 draws it. `synodic.test.ts`
  asserts that the transit chart at 2399-12-29 is DATE_OUT_OF_RANGE, that the one at 2399-11-30 23:59:59 UT is served
  with Mercury refused and `west`, and the 2399-11-20 chart; the Moon's case at the range end reads `jdUtMax − 1`.
  Request 21 asks IR-SU-oracle for the same chart in `test_synodic.py`.
- **Request 14's C bullet, Request 7 and Request 16 (the hub's three requests; SCOPE C68; fixed).** Request 16's
  geocentric half has landed. The C bullet now says what an unlisted key means under geocentric settings (C compared
  at P's combustion points) and that test (c) lists the key on the two New Delhi days. Request 7 now says that with it
  Request 16's rules (rules A and B, and a station's two readings) close the third case, and that the key is then
  exact under topocentric settings except near a greatest elongation of Mercury or Venus, where rule B's topocentric
  form is not provably exact. Request 16 words C68's form (the chart's r read at the state walk's six sub-steps of
  each sample step, each sign change bisected) and records it as ruled, not applied: UT-7.2 test (c) still says it
  waits on a ruling, and `combustPoints` and `combust_points` read r's sign at the samples only. §9 item 12 asserts the
  keys listed on 2399-04-29 and 2399-11-18, and, on 2399-04-06 under topocentric settings, empty stations and the
  key unlisted.
- **Verified, no change.** IR-SKY's citation request: §4.1 Cost cites IR-SKY §9.1 for line 6 under geocentric
  settings and §9.2 for the topocentric row, with R30's counts (the Sun shared: 8 928 geocentric and 61 370
  topocentric calls from 2026-01-01), which supersede the 75 797 that request quoted. R30's note and the review-1
  entry on `series-evals.test.ts` (corrected in review 2). r and the ayanāṃśa in §4.1 and the review-1 entry
  (corrected in review 2; `rsettings_all.out` gives 1.599e-14 °/d across the settings, 2.5421e-6 °/d against the
  tropical frame at JD 2568284, and the least |r| 0.1994 °/d at JD 2500973, as printed). Request 20's Performance and
  T1-10 Tests bullets, Request 15's log names and Request 19's line list (all added in review 2). §9 item 12's
  "not combust all day" once Request 7 lands, and `saturnOrb`'s "15 or 16" in Request 16 (both present).

### IR-SU Port-C green-up wave 3, review 1 (2026-12-13)

- **§4.1, Request 14, Requests 20 and 21: "Transit mode reaches no instant after 2399-11-30 23:59:59 UT" (major;
  fixed in the spec, the choice open).** Reproduced: it holds of the transit chart, not of Transit mode. The transit
  chart is dated in UTC, and the engine refuses a civil date outside `ephemerisRange().civilMin … civilMax`, so it
  exists only in [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT. Transit mode's instant is the tab's view instant,
  which the Transits view's `inRange` accepts anywhere in [`JD_UT_MIN`, `JD_UT_MAX`] and which the dial's Transit
  step moves with no range check, so it reaches two gaps with no transit chart (and, which this entry missed, the
  instants beyond the range: review 2 below) (COMPUTED,
  `$SCRATCH/irsu-w3fix1/eng/gap.out`: the transit chart refused at 1800-01-31 23:59:59 and 2399-12-01 00:00:00 UT,
  served at 1800-02-01 00:00:00 and 2399-11-30 23:59:59 UT). In the gaps SU1 refuses the Moon (before 1800-01-25
  03:21 UT, from 2399-12-27 23:54 UT) and Saturn (from 2399-12-18 02:20 UT), and Mercury turns twice: `east` at
  1800-01-17 09:38:05.913 UT (new; pyswisseph's UT bisection gives 09:38:05.642 UT, the ΔT models differing there
  by 0.275 s, and in TT pyswisseph's turn lies 0.97 ms from the engine's, `$SCRATCH/irsu-w3fix1/lowgap_tt.out`; that
  is one bisection's landing in a band of sign changes 5.7 ms wide, review 2 below) and `east` at 2399-12-27
  11:14:59.237 UT.
  §4.1 now states the span and the gaps (a new bullet), and cites astro-core §1.3.1 item 4 for the bound instead of
  `CIVIL_DATE_MAX` (the engine reads `ephemerisRange().civilMax`; the constant is the renderer's copy). Request 14
  gains *Transit mode where no transit chart exists*, open for a ruling: (a) every writer of the tab instant holds it
  to the transit chart's span (proposed), or (b) a stated state there; its Tests gain the two gap instants, worded
  for each choice. Request 20 no longer asks the orchestrator to write that Transit mode cannot reach those instants,
  and adds them to T-STATE only with the ruling. Request 21 no longer says it.
- **Request 20's line numbers (fixed).** They had drifted with PORT's edit of 20:11. They now read PORT 555–559,
  1563–1564, 1582–1588 (the 2399-12-29 item at 1586), 1615–1617 and 1646–1647, INSTRUMENTS 1925–1927, 1959–1972
  (the 2399-12-29 item at 1967–1968) and 2056, dated 23:00, with the quoted text governing where they drift. Applying
  Request 20 stays the orchestrator's.
- **§11 status and C68 (fixed).** The status still listed 16's topocentric rule B as open and not applied, while
  Requests 7, 14 and 16 said it was applied. It now lists it as applied (INT, Port-C wave 3: UT-7.2 test (c) states
  it, `docs/spec/unknown-time.md` with its change note of 2026-12-13; `combustPoints` in `src/engine/unknownTime.ts`
  and `combust_points` in `oracle/py/unknown_time.py` cut Mercury's and Venus's sample steps into `STATE_SUBSTEPS`
  under topocentric settings; the vector New Delhi 2023-10-26). 14's C reads "waits on 7, and then is not provably
  exact near a greatest elongation of Mercury or Venus". C68 landed after the wave-3 entry above, which recorded it
  as ruled and not applied; that was true when it was written. The request to the hub to apply C68 is withdrawn.
- **`synodic.test.ts`, the transit chart's bound (two findings; fixed).** The case asserted one refused instant,
  2399-12-29 12:00 UT, 29 days past the bound. It now asserts the span to the second at both ends (refused at
  1800-01-31 23:59:59 and 2399-12-01 00:00:00 UT, served at 1800-02-01 00:00:00 and 2399-11-30 23:59:59 UT; 2399-12-29
  stays refused), and SU1's refusals and SU2's senses at the two gap instants. The turn test gains Mercury's turn of
  1800-01-17 within 1 ms. The helper's parameter `iso`, which shadowed the imported `iso()`, is now `at`.
- **Request 21 and the oracle's expected `spans` list (fixed).** Adding Mars and Jupiter at 2399-11-20 12:00 UT to
  `spans` changes the list that the check "the refused Mo, Ma, Ju and Sa of SU §4.1" (`test_synodic.py:1436–1439`)
  pins exactly. Request 21 now gives the line to add and where the two entries go in that list.

### IR-SU Port-C green-up wave 3, review 2 (2026-12-14)

- **§4.1 and Request 14: Transit mode's instant reaches beyond the range (two majors; fixed in the spec, the choice
  open).** Reproduced (`$SCRATCH/irsu-w3fix2/eng/edges.out`). `kit/bus.ts` `setInstant` stores any instant, and two
  of its writers check no range: the dial's `←` / `→` and the Bhāva River's `[` / `]` (C74, `BhavaRiver.tsx`
  `boundary`). So from 2399-12-31 12:00 UT, which the Transits view accepts, the dial's `→` sets 2400-01-01 12:00 UT,
  and the River sets daśā boundaries years past either end (a chart dated 2399-11-30 has its next mahādaśā boundary
  at 2404-08-20, one dated 1800-02-01 its first mahādaśā start at 1793-10-17). There the transit chart, SU1 for all
  six grahas and SU2 all answer DATE_OUT_OF_RANGE (at 1799-12-31 12:00, 1800-01-01 01:09:07 and 2400-01-01
  12:00 UT). §4.1 now states three regions (the two gaps, SU2 serving, and the instants beyond the range, nothing
  serving), names every writer of the instant and what range each holds, and writes the low end as `JD_UT_MIN`
  (01:09:07.2 UT). Request 14's (a) proposes the bound inside `setInstant` itself, so that no writer can bypass it,
  lists the River among the writers with the owners of each, and adds the east-of-Greenwich cost (the civil day
  1800-02-01 at New Delhi's local mean time starts at 1800-01-31 18:51:09.84 UT; written 18:51:10 until wave 4's
  review 1). Its (b) now holds the instant to
  [`JD_UT_MIN`, `JD_UT_MAX`], since beyond it no state has a source.
- **Request 14 (b) under kālāṃśa (minor; fixed).** SU1 lists no asta arcs then (§2.4 item 6), so (b) now says a
  served graha's C has no source in the gaps under kālāṃśa and reads as not known; R still comes from SU1's vakra
  arcs.
- **Request 14's Tests (two minors, one finding; fixed).** The steps it named landed 12 h inside the gaps. Under (a)
  each edge is now tested to the second (`→` from 2399-11-30 00:00:00 UT refused and from 2399-11-29 23:59:59 UT
  accepted; `←` from 1800-02-01 23:59:59 UT refused and from 1800-02-02 00:00:00 UT accepted; the typed instants on
  both sides of each edge, and 2399-12-31 12:00 UT; the River's `]` past the span). Under (b), `→` from 2399-12-31
  12:00 UT and `←` from 1800-01-01 12:00 UT, and the River's `]` past `JD_UT_MAX`, are refused.
- **§9 item 11 binds the oracle (two majors; fixed in the spec, routed).** The clauses added in review 1 were not
  marked TypeScript only, and the oracle cannot meet the 1800-01-17 turn in UT: its ΔT puts the turn 0.271 s earlier.
  §9 item 11 now gives each side its own form (TypeScript in UT within 1 ms; the oracle in TT within 7 ms of the
  engine's turn plus the engine's ΔT, TT JD 2378512.901672679, the band's width plus `refine`'s last step), marks the
  transit chart's own span TypeScript only (astro-core §1.3.1 item 4's tests hold the bound on both sides), and adds
  the instants beyond the range (SU1 and SU2 refusing). Request 22 routes the oracle's new clauses to IR-SU-oracle.
- **§4.1's evidence for the 1800-01-17 turn (minor; fixed).** Reproduced (`$SCRATCH/irsu-w3fix2/py/band.out`, a scan
  of every representable instant, 40 µs apart): in pyswisseph r changes sign 61 times between 09:38:05.636 and
  09:38:05.641 UT, a band 5.7 ms wide. The 1-ms scan saw one change only because its step was coarser than the band.
  The engine's turn in TT lies inside the band, 1.9 ms after its start; pyswisseph's UT bisection of the pair lies
  4.2 ms after it in TT, and its TT bisection of the pair 3.0 ms after (the 0.97 ms of review 1 came from a finer TT
  bisection on another bracket). §4.1 now says so, and the review-1 entry points here.
- **The Moon's and Saturn's refusal instants (minor; fixed).** §4.1 and Request 14 gave §1's rounded minutes as
  bounds. They now give the last served conjunctions to the millisecond (the Moon 1800-01-25 03:20:59.669 and
  2399-12-27 23:53:43.851 UT, Saturn 2399-12-18 02:19:59.403 UT), each checked 1 ms on both sides.
- **Request 20 (still owed by the orchestrator; its check extended).** Re-checked on 2026-12-14: none of its edits is
  in PORT or INSTRUMENTS, and its line numbers still hold. Its confirming `grep` missed the sentences wrapped across
  a line break (PORT §6.8 States 1646–1647, Data 1563–1564) and the lines with none of its patterns (PORT 555,
  INSTRUMENTS 2056, PORT 1587). It now joins the files into one line before matching, adds those old texts, and adds
  a second command that prints Request 20's ten new strings once they are in.
- **Request 21 (still owed by IR-SU-oracle).** `test_synodic.py` still names the Transit-mode chart of 2399-12-29
  12:00 UT; Request 21 stands as written, and Request 22 adds §9 item 11's new oracle clauses.
- **`synodic.test.ts` (minor; fixed).** Review 1's rename of the helper's parameter to `at` hid the test's own `at`
  date helper in four places; the string bindings are now `utc`. The transit-chart case also asserts the instants
  beyond the range (SU1 refusing all six, SU2 refusing), and the turn test's comment states the band.

### IR-SU Port-C green-up wave 4 (2026-12-14; SCOPE C90 and the open items of wave 3's review 2)

- **Request 14, *Transit mode where no transit chart exists* (ruled, SCOPE C90, option (a)).** §4.1's bullet states
  the ruling: `setInstant` holds the tab's instant to the transit chart's span, so every Transit instant has a transit
  chart, and neither gap nor the instants beyond the range is a Transit instant. Request 14 replaces its open choice
  with the rule, read on the instant to the nearest millisecond (`jdToMs`, the reading `transitInput` dates the chart
  by, so a value is taken exactly when its transit chart is served), the refusal (`DATE_RANGE_MESSAGE` in place of the
  writer's own words), the writers, and the cost: under a clock h hours west of UTC the last h hours of the civil day
  2399-11-30, under one h hours east the first h hours of 1800-02-01, and the River's boundary steps past the span.
  Choice (b) and its gap state are dropped, and so are the Tests written for it. (a)'s edge tests stay, and
  `setInstant`'s own test is added. Request 23 routes the work: IK (`setInstant`, IK.md §10, the bus's unit test),
  S14, S15, S16, S18 and the orchestrator (PORT §4.8). §9 item 11 keeps the engine's assertions at the two instants
  outside the span and beyond the range, because birth instants reach the gaps (a birth dated 1800-02-01 or
  2399-11-30 has its UT instant in [D − 2 d, D + 5 d), §9 item 6).
- **Requests 21 and 22 (applied by IR-SU-oracle; verified).** `test_synodic.py` (2026-12-14) reads the 2399-11-20
  chart, the Mars and Jupiter spans and their entries in the expected list, and Request 21's docstring; no
  `"2399-12-29 12:00", "Transit mode"` item remains. `test_sense_transit_gaps` holds Request 22's clauses: the
  1800-01-17 turn in TT within 7 ms of TT JD 2378512.901672679, read from §4.1's printed text, the two gap instants,
  the span's last instant and the instants beyond the range. One docstring of `test_sense_transit_gaps` still says
  Transit mode's instant reaches the gaps. Request 22 gives the replacement (text only, IR-SU-oracle).
- **Request 20 (still owed by the orchestrator; C90's edges added).** Re-checked on 2026-12-14: none of its edits is
  in PORT or INSTRUMENTS, and every line number it cites still holds. The T-STATE items for the span's edges, which
  waited on the ruling, are now given word for word. The second confirming command prints twelve strings once they
  are in, and nothing today (run on Request 20's own text, it finds each of the twelve once).
- **Verified, no change: wave 3 review 2's other findings, fixed in wave 3's last round.** §9 item 11 gives each side
  its own form of the 1800-01-17 turn (TypeScript in UT within 1 ms, the oracle in TT within 7 ms). The River is among
  the writers, and the east-of-Greenwich cost is stated. The edges are tested to the second. §4.1's band evidence
  matches `$SCRATCH/irsu-w3fix2/py/band.out`: 61 sign changes between 09:38:05.636 and 09:38:05.641 UT, and in TT
  pyswisseph's UT bisection lies 4.22 ms after the engine's turn and its TT bisection 2.98 ms after it. The Moon's and
  Saturn's refusal instants are given to the millisecond. Request 20's joined grep prints twelve matches of ten
  strings today. `synodic.test.ts` binds `utc`, not `at`. (b)'s kālāṃśa clause went with (b).
- **`synodic.test.ts` (C90).** Four comments and the case's name said that Transit mode's instant reaches the gaps
  and beyond the range, as an open choice. They now say that the tab's instant is held to the span (SCOPE C90), and
  that the two instants outside it are reached by birth instants. No assertion changes.
- **The last full gate's typecheck failure at `synodic.ts:313–314`** does not reproduce: `npm run typecheck`
  passes, since Request 1's types admit `null`.

### IR-SU Port-C green-up wave 4, review 1 (2026-12-14)

- **IK's bound had landed before wave 4's text (three majors; fixed in the spec, the rounding routed).** Reproduced:
  `kit/bus.ts` (13:46) exports `INSTANT_MIN`, `INSTANT_END`, `instantInRange` and `onInstantRefused`; `setInstant`
  returns `false` for a refused value, and `InstrumentStatus` announces `DATE_RANGE_MESSAGE` for each refusal, while
  wave 4's §4.1 still said "Until IK's bound lands … stores any value" and Request 14 told each writer to announce
  the message itself. §4.1 and Request 14 now describe the landed bus: the status item announces once, and a writer
  reads the return and says and changes nothing of its own on a refusal. The paragraph on the writers before the bound
  is gone; the three regions stay as engine facts. Request 23 marks IK, S14, S15, S16 and S18 applied (each writer
  reads the return; IN-strands §6, IN-orrery §5, IN-river §6 and IN-suryantara §9 delta 88 state the bound) and keeps
  open IK's three items, S15's cost text and PORT §4.8. Its proposed `instantInSpan` gives way to the landed names.
- **The bound compares the raw JD, the rule `jdToMs` (major; routed to IK).** Reproduced with the kit's own
  `instantInRange` against S16's `chartCovers` (`$SCRATCH/irsu-w4fix1/eng/w4fix.out`): of the 801 representable JDs
  within 16 ms of each bound, the two disagree at 12, all less than 0.5 ms below it. Below 2399-12-01 00:00 UT the bus
  takes them and their transit chart is refused; below 1800-02-01 00:00 UT the bus refuses them and their chart is
  served. `setInstant(INSTANT_END - 1e-9)` returns `true` and holds an instant whose chart is DATE_OUT_OF_RANGE; 12
  JDs that read 2399-11-30 00:00:00.000 UT give a taken day step with a refused chart. A predicate on `jdToMs`
  disagrees at none. Request 14's rule stays as written (choice (a) of the finding: the instant is taken exactly when
  its transit chart is served), §4.1 states the difference, and Request 23 item 1 gives IK the predicate and item 2
  the unit test's instants, `bus.test.ts:149`'s `INSTANT_MIN - 1e-9` among them, which the rule takes.
- **The Pañcāṅga view's cost (two majors; fixed).** Reproduced with the engine's `dayPanchanga`
  (`$SCRATCH/irsu-w4fix1/eng/w4fix.out`): the view's day runs from sunrise to sunrise, so the day dated 2399-11-30
  loses its last hours wherever the sunrise of 2399-12-01 falls after 2399-12-01 00:00 UT, at Greenwich (7.80 h) and
  New Delhi (1.49 h) as well as west of UTC (New York, 12.07 h, not the 5 h of the civil-day rule); not at Tokyo. The
  day dated 1800-02-01 loses its start where its window starts before 1800-02-01 00:00 UT (Tokyo, 2.22 h; this
  round wrote "only where its sunrise falls before", which review 2 found false at a place with no sunrise). The
  engine's sunrise, not pyswisseph's upper limb with refraction, sets the view's day, so the figures are the
  engine's. Request 14's cost (1) now has a civil-day part and a Pañcāṅga-day part; §4.1's sentence that the view sets
  instants "inside a civil day it accepts" went with the paragraph on the writers before the bound. Request 23 asks
  S15 to restate IN-orrery §5's cost in these terms.
- **The Strands' cost (major; fixed).** Reproduced: the Strands draw engine values over [`JD_UT_MIN`, `JD_UT_MAX`],
  30.952 days wider than the span at the low end and 30.993 at the high end, and no instant there can be set. The
  engine's ledger (`$SCRATCH/irsu-w4fix1/eng/gap.out`) has, in the gaps, Mercury's direct stations of 2399-12-18
  08:29:35 UT and 1800-01-06 04:05:08 UT and the Sun's ingresses into Dhanu (2399-12-21 20:32:23 UT) and Makara
  (1800-01-11 10:25:41 UT). Request 14 gains cost (3) with these and with S14's choice (IN-strands §6: the gaps are
  drawn, the instant held, a click past the span set to its first or last instant, a Ledger row outside it moving
  nothing). The reviewer's `model.ts:94` reading was S14's earlier build; `clampInstant` now holds to the span.
- **`'now'` outside the span (minor; fixed).** `setInstant` always takes `'now'`, so under a machine clock outside the
  span Transit's instant has no transit chart. §4.1 and Request 14 now say so and name its state: IN-suryantara §9
  delta 75's beyond state, kept by delta 88 for that case (IN-suryantara §11 asked IR-SU to name it). "No Transit
  instant reaches" becomes "no chart reaches, the transit chart included", in §4.1, Request 14 and two comments of
  `synodic.test.ts`; Request 20's INSTRUMENTS item and Request 22's docstring say where `now` reaches.
- **New Delhi's local mean time to the hundredth of a second (minor; fixed).** 77.209° E × 240 s is 5:08:50.16, so
  1800-02-01 00:00 local mean time is 1800-01-31 18:51:09.84 UT (`w4fix.out`), as §9 item 6 writes it. Cost (1), the
  1801-10-23 test day of Request 14 and wave 3 review 2's log entry wrote 18:51:10 UT and 05:08:50.
- **The River's example charts (minor; fixed).** Both charts are at 12:00 UT at Greenwich (`w4fix.out`), now said of
  both. The 1800 boundary is the engine's, with its ΔT: pyswisseph's ΔT, 0.271 s greater, gives 14:17:21.803 UT, 29 min
  earlier (the reviewer's independent Vimśottarī, `$SCRATCH/adv-irsu-w4r1-astro/vim.out`, which also reproduces the
  engine's 14:46:37.009 with the engine's ΔT); the 2399 boundary is the same under both.
- **Request 20 and PORT §4.8 (still owed by the orchestrator).** Re-checked: the first confirming command prints the
  same twelve matches of ten strings, the second nothing, and PORT §4.8 lacks the sentence. Request 20's T-STATE items
  and Request 23's §4.8 sentence now name the kit's status as the one that announces.
- **`test_sense_transit_gaps`'s docstring (two minors; still owed by IR-SU-oracle).** `test_synodic.py:1474` still
  reads "where Transit mode's instant has no transit chart"; Request 22's replacement is restated for `now`.

### IR-SU Port-C green-up wave 4, review 2 (2026-12-15)

- **The Pañcāṅga-day cost at polar places (major; fixed).** Reproduced with the engine (`dayPanchanga`, the default
  settings; `$SCRATCH/irsu-w4fix2/eng/w4r2.out`), and the sunrises and their absence with pyswisseph 2.10.03
  (`rise_trans`, `BIT_HINDU_RISING`; `$SCRATCH/irsu-w4fix2/rise.out`). The view's day is the record's window W
  (panchanga §15.0.3), which runs from sunrise to sunrise only where both exist. At Utqiaġvik and at Alert 2399-11-30
  has no sunrise, W runs from local-mean midnight to local-mean midnight, and the day loses 10.45 h and 4.16 h past
  2399-12-01 00:00 UT. At Longyearbyen 1800-02-01 has no sunrise, and the day loses 1.04 h before 1800-02-01 00:00
  UT. At 68.29° N 15° E 2399-11-30 has a sunrise (10:18:53.591 UT, the same to the millisecond in pyswisseph) and
  2399-12-01 none, so W is [sr0, sr0 + 1 d) and the day loses 10.31 h. Request 14's *The Pañcāṅga day* now states
  the cost through W with each form of W.end and W.start and these figures, and Request 23's S15 item carries the
  same rule to IN-orrery §5. Wave 4 review 1's log entry is corrected.
- **The bus's raw-JD bound (two majors; still owed by IK).** Re-checked: `kit/bus.ts` (13:46) and `bus.test.ts`
  (13:47) are unchanged, and `bus.test.ts:149` still lists `INSTANT_MIN - 1e-9` among the refused values. Request 23
  items 1 and 2 stand. Item 1's proposed code loses `Number.isFinite(instant) &&` (minor; fixed): NaN and ±∞ already
  fail the two comparisons on `instantMs` (`w4r2.out`), and item 2's NaN and ±∞ cases stay as the evidence.
- **Request 20 and PORT §4.8 (two majors; still owed by the orchestrator).** Re-checked: `INSTRUMENTS-PORT.md` (Dec 14
  01:48) and `INSTRUMENTS.md` (Dec 13 20:12) are unchanged. The first confirming command prints the same twelve
  matches of ten strings, and the second prints nothing. Request 20's T-STATE items now name the dial's edge steps
  that the e2e can stand (next item), and its §4.8 sentence and INSTRUMENTS item say that the bound reads the
  instant to the millisecond.
- **The dial's edge steps to the second (major; fixed in the spec, routed to S16).** Reproduced: no test or spec
  outside IR-SU names `2399-11-29 23:59:59`, `1800-02-01 23:59:59` or `1800-02-02 00:00:00`. The e2e's edge block
  tests three refusals, the low edge only 24 h away, no taken step, and runs on Chennai's chart. The e2e stands the
  dial at an instant through now with the clock frozen, which holds the start of the clock's minute (IN-suryantara §9
  delta 31), and the Transits view types whole minutes, so Request 14's Tests now name the steps at the minute: `→` from 2399-11-30 00:00:00 UT and `←` from 1800-02-01 23:59:00 UT
  refused, `→` from 2399-11-29 23:59:00 UT and `←` from 1800-02-02 00:00:00 UT taken, at a UTC place. The edges to
  the millisecond are `setInstant`'s own test, which the dial's step reaches unchanged. Request 23 marks S16 open for
  the three new steps and for delta 88's bus sentence, which it reads to the millisecond.
- **IN-orrery §5's cost (major; still owed by S15).** Re-checked: `IN-orrery.md` (Dec 14 19:31) still holds the
  west-only sentence at :359–361. Request 23's S15 item now quotes it and gives the rule through W.
- **"Every number a tab holds has a transit chart" (two minors; fixed).** §4.1, Request 14 and two comments of
  `synodic.test.ts` stated C90's goal as true of the landed bus, and called `'now'` the one Transit instant without a
  transit chart. Today the bus also holds the 12 JDs below 2399-12-01 00:00 UT that read as that instant, whose chart
  is refused, and the dial shows delta 75's beyond state there (`SuryantaraDial.tsx`: beyond wherever `chartCovers`
  fails). Each sentence is now conditional on IK's item 1, names those JDs as today's second case, and follows delta
  88's two cases (`now` and the engine's own refusal of the transit chart). No assertion changes.
- **Request 23's IK item 3 (two minors; fixed).** IK.md §10 now has *The instant's span* bullet (Dec 14 20:42), with
  the bound, the refusal, the status item's message and the writer reading the return. Item 3 is marked applied in
  part and keeps four pieces: the millisecond reading, `'now'` always taken, C90's reason and the pointer to Request
  14's cost. The §11 status line says the same.
- **The Transits view's typed instants (minor; fixed).** `parseWall` (`Transits.tsx:113`) takes `YYYY-MM-DD HH:MM`
  only, so Request 14's Tests now name the typed instants at the minute, as S14's `transit-instant-span.test.ts`
  tests them.
- **Figures (two minors; fixed).** The Moon at 1800-02-01 12:00 UT moves at 11.8122°/day (the engine, `w4r2.out`), so
  0.271 s of ΔT moves it 0.133″, not 0.14″. The JD 2378527.499999999 lies 0.0805 ms before 1800-02-01 00:00 UT (two
  steps of 2^-31 d), so Request 14 writes 0.08 ms, not 0.09.
- **`test_sense_transit_gaps`'s docstring (two minors; still owed by IR-SU-oracle).** Re-checked:
  `test_synodic.py` (Dec 14 12:09) still reads "where Transit mode's instant has no transit chart" at :1474–1475.
  Request 22's replacement stands.

### IR-SU Port-C close-out (2026-12-15; wave 4 review 2's findings, the open requests, S16's request)

- **The Pañcāṅga day's local-mean midnight is the clock's, not the longitude's (accuracy; fixed, with a test).** Wave 4
  review 2's polar rule is right, and every figure it gives reproduces under the current engine to the millisecond
  (`$SCRATCH/irsu-w5/eng/w5.out`). Its two asides were not: "it falls after 2399-12-01 00:00 UT exactly where the place
  lies west of Greenwich" and "that midnight falls before 1800-02-01 00:00 UT exactly where the place lies east of
  Greenwich". The midnight is jd0 = julday(Y, M, D, 0) − k − λ/360 (panchanga §15.0.3, §15.0.5), and k is 1 on a clock
  a day ahead of local mean time. At 71° N 178.5° W on Asia/Anadyr's UTC+12, 2399-11-30 has no sunrise, and W ends at
  2399-11-30 11:54 UT: nothing is lost, west of Greenwich. Utqiaġvik and Sitka keep their local mean time on the
  Russian date in 1800 (k = 1): the record's midnight that starts 1800-02-01 falls on 1800-01-31 at 10:27:09 and
  09:01:19 UT, and their days lose 2.88 h and 6.83 h through their sunrises (pyswisseph within 3 ms,
  `$SCRATCH/irsu-w5/py/rise.out`). Request 14's *The Pañcāṅga day* now states jd0 with k, each side by k + λ/360,
  and these three places. Request 23's S15 item says that the clock decides, and §9 item 13 (new,
  `synodic.test.ts`) holds every window Request 14 names to 1 ms, with which side of the bound it falls on.
- **Request 20 and PORT §4.8 (four majors and two notDone; applied by the orchestrator).** `INSTRUMENTS-PORT.md` and
  `INSTRUMENTS.md` (2026-12-15 12:07): Request 20's first confirming command prints nothing, the second prints each of
  its twelve strings once, and PORT:405–409 holds Request 23's §4.8 sentence word for word. Request 20 and Request
  23's orchestrator item are marked applied, and the §11 status follows.
- **`test_sense_transit_gaps`'s docstring (two minors and two notDone; applied by IR-SU-oracle).**
  `test_synodic.py:1474–1477` (2026-12-15 08:43) holds Request 22's text, with §4.1's second case beside it (the 12 JDs
  below 2399-12-01 00:00 UT until IK's item 1 lands). Request 22 is marked applied.
- **Verified, fixed in wave 4 review 2's fix:** the Moon's 0.133″ (§4.1), the JD 0.08 ms below 1800-02-01 00:00 UT, the
  predicate without `Number.isFinite`, the conditional "once IK's item 1 lands" in §4.1, Request 14 and
  `synodic.test.ts`, Request 23's IK item 3 as the four missing pieces, the Transits view's typed instants at the
  minute, the dial's edge steps at the minute in Request 14's Tests, and the polar W rule with its figures in Request
  14 and Request 23's S15 item. S16's request to name `'now'` (§4.1) was met in wave 4 review 1: `'now'` is always
  taken, and §4.1 and Request 14 name its state.
- **Request 23's S15 item, as built (doc; fixed).** The Pañcāṅga view's day stepper and typed date no longer meet a
  refusal: they ask for the same clock where the bus takes it, else the span's nearest instant, and say so
  (`orrery/names.ts` `inRangeNearest`, `heldWords`). The item and Request 14's list of writers say so.
- **Still owed by other lanes (re-checked 2026-12-15, routed again).** IK: `kit/bus.ts` (Dec 14 13:46) still compares
  the raw JD, `bus.test.ts:149` (13:47) still lists `INSTANT_MIN - 1e-9` as refused, and IK.md §10's bullet (05:01)
  still lacks the four pieces (IK landed all three items later that day, at 15:13 and 15:23; next section). S15:
  `IN-orrery.md:386–388` (08:25) still states the cost by the side of Greenwich. S16: `IN-suryantara.md` delta 88
  (10:33) and the e2e's edge block (09:58) still lack the three steps and the millisecond reading; only IR-SU and the
  plan's T-STATE items (Request 20) name `2399-11-29 23:59`, `1800-02-01 23:59` or `1800-02-02 00:00` as a dial step,
  and no test does.

### IR-SU Port-C close-out, review 1 (2026-12-15; four findings)

- **W.end where 2399-12-01 has no sunrise of its own (major, accuracy; fixed in the spec, with test rows).** Reproduced.
  Request 14's *The Pañcāṅga day* and Request 23's S15 item said that the day dated 2399-11-30 ends at sr0 + 1 d
  "where 2399-12-01 has none". W.end is sr1 = R(n + 1), the sunrise that starts the next Vedic day (panchanga §15.0.1,
  §15.0.3), and sr0 + 1 d only where window n + 1 has no sunrise. R(n + 1) can fall in the 6 h before the local-mean
  midnight that starts 2399-12-01, where `sunriseOnCivilDate` of that date is NONE (astro-core §6.4.1), and W still
  ends at it. At 68.35° S 0° on Etc/UTC, sr1 is 2399-11-30 23:53:42.863 UT and nothing is lost, where the old text gave
  0.29 h; at 68.30° S 120° W on Etc/GMT+8, sr1 is 2399-12-01 07:52:21.993 UT and the day loses 7.87 h, where the old
  text gave 8.29 h (the engine, `$SCRATCH/irsu-cw/eng/rows.out`, every row of §9 item 13 with the next date's own
  sunrise; pyswisseph 2.10.03 from the window starts to the millisecond, `$SCRATCH/irsu-cw/py/rise.out`). Request 14
  states sr1 by its window and gives both places; 68.29° N 15° E, the sr0 + 1 d case, stands (window n + 1 has no
  sunrise there). Request 23's S15 item carries the corrected rule, and the request to S15 is routed again. §9 item 13
  and `synodic.test.ts` gain both places, and each row now asserts sr0, sr1 and the next date's own sunrise apart.
- **IK's items 1–3 have landed (minor, status; fixed).** `kit/bus.ts` and `bus.test.ts` (15:13) and IK.md (15:23)
  landed Request 23's IK items 1–3 after IR-SU.md (15:12) was written. The bus reads the instant to the millisecond
  (`bus.ts:37–41`), and at every representable JD within 16 ms of each bound it agrees with S16's `chartCovers`
  (`$SCRATCH/irsu-cw/eng/ms.out`: 0 of 1 602 differ). `chartCovers` is now `instantInRange` itself
  (`suryantara/requests.ts`), so a comparison of the two cannot test the bound; the engine's own answer, `computeChart`
  on `transitInput`, agrees with `instantInRange` at the same 1 602 JDs (`$SCRATCH/irsu-w5r2v/eng/span.out`). §4.1,
  Request 14, the §11 status, Request 23's IK part and S16 bullet, and the comments of `synodic.test.ts` no longer
  name the raw JD or a second Transit instant without a transit chart: `'now'` under a clock outside the span is the
  one. The close-out's re-check above stood when it was written. No assertion changes. Request 22 asks IR-SU-oracle
  to drop the docstring's stale parenthesis.
- **IK.md's summary of the cost (minor; routed to IK).** `IK.md:588–589` names the cost as "a Transit instant at now
  under a clock outside the span, the River's boundary steps past either end". Request 14's *Cost* has three items:
  the ends of a local day, the River's boundary steps and the Strands' gaps; `'now'` is in the rule, not in the cost.
  Request 23's IK item 3 gives the sentence.
- **The header of `synodic.test.ts` (minor; fixed).** It now names §9 item 13.

### IR-SU freeze pass (2026-12-16; S16's request of wave 5 on Request 23)

- **The edge steps at Chennai (S16's request; accepted, spec first).** S16 asked IR-SU to accept the Chennai form of
  the C90 edge steps or to keep Request 23 open for 2B. Verified against the files: the e2e's edge block
  (`suryantara.mjs:2075–2081`, `:2134–2145`) holds the three steps Request 23 asked for, each from now with the clock
  frozen at the start of its minute, beside the refusal `→` from 2399-11-30 00:00:00 UT. The dial's step is `t + days`,
  a JD (`SuryantaraDial.tsx:538`), so the frozen clock and the step fix each target in UT whatever the chart's zone,
  and the steps pin the same bounds, (2399-11-30 23:59:00, 2399-12-01 00:00:00] UT and (1800-01-31 23:59:00,
  1800-02-01 00:00:00] UT. Each check names its step's UT instant and reads the mode line in Asia/Kolkata's offset
  at it (+05:30 in 2399, tzdb's +05:53:28 in 1800): `2399-12-01 05:29` taken, `1800-02-02 05:52` refused and
  unchanged, `1800-02-01 05:53` taken. The east zone does more than a UTC place can: it tells the bound in UT from
  one wrongly held on the local date, since 2399-11-30 23:59 UT (2399-12-01 05:29 IST) is taken and 1800-01-31
  23:59 UT (1800-02-01 05:52:28 at +05:53:28) is refused. Run `S16-w7-r1` (2026-12-16 01:42) passes all seven edge
  checks (`$SCRATCH/port/c/runs/S16-w7-r1.log:884–935`); its five failures are the Transit scrub frame's p95 at 1280
  and the two state lines that count it (performance; reported, not judged). Request 14's *Tests* now admit any zone
  and name the Chennai readings; Request 23's S16 item is applied, its delta 88 *Tests* item checked applied
  (`IN-suryantara.md:1101–1120` as it then stood), and one sentence of delta 88 that leaves the UTC place to 2B
  (`:1116–1117`) is routed to S16 as text only (item 3).
- **Status re-checked while editing Request 23 (no change of rule).** S15's item is applied (`IN-orrery.md:395–414`
  states the cost through the Pañcāṅga day's window W, with every figure of Request 14 and the record's clock
  deciding). Request 22's stale docstring parenthesis is gone (`test_synodic.py:1474–1476`). IK's item 3 is still
  open (`IK.md:588–589` still names `now` under a clock outside the span as a cost). The §11 status reads so.

### Land pass (2026-12-16; SCOPE C133–C138's preamble, cluster G3)

- **Request 23 closed (text only; no rule changes).** IK's item 3 has landed: `IK.md:603–604` reads, word for word,
  "The bound's cost (the ends of a local day, the River's boundary steps, the Strands' gaps) is stated in IR-SU
  Request 14's *Cost*." S16's item 3 has landed: delta 88's *Tests* (`IN-suryantara.md:1101–1121`) now say "They pin
  the same bounds, and IR-SU accepts this form …" at `:1116–1118`, and the 2B deferral is gone. Request 23's header,
  its IK item 3, its S16 items 2 and 3 and the §11 status say so; nothing of Request 23 is open. The freeze pass's
  citations of delta 88 were one line early (`:1100–1119`, `:1115–1116`); its log above now cites the lines as they
  stood then.
