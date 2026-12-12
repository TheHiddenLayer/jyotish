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
| Oracle | `oracle/py/synodic.py` (`synodic_cycle`, `synodic_ext`, `TOLERANCE`, `VARIANTS`); `oracle/py/dignity.py` (`combustion_orbs`, `graha_ext`, the orb leaves) |
| Variant sweeps | `oracle/variants/synodic.json`, `oracle/variants/synodic-frame.json` |
| Tests | `test/instruments/synodic.test.ts`, `test/instruments/synodic-vectors.test.ts`, `test/dignity/combustion-orbs.test.ts`; `oracle/tests/test_synodic.py`, `oracle/tests/test_combustion_orbs.py`; external records `test/fixtures/external/IR-SU.json` |

## 0. Conventions, citation keys, notation

### 0.1 Citation keys

| Key | Source |
|---|---|
| SS | Sūrya Siddhānta, tr. E. Burgess (1860), read at swaveda.com (chapters 2, 9, 10). Cited by chapter and verse. |
| BPHS-S | Bṛhat Parāśara Horā Śāstra, tr. R. Santhanam, ch. 7 vv. 28–29 with notes (as cited in astro-core §7.2). |
| NAO-PH | National Astronomical Observatory of Japan (NAO), Koyomi Station, "Celestial Phenomena in 2026", `https://eco.mtk.nao.ac.jp/cgi-bin/koyomi/cande/phenomena_fy_en.cgi?year=2026`, read 2026-12-10. Times in JST (UT+9), to the minute. |
| NAO-MP | NAO Koyomi Station, moon phases 2026, `https://eco.mtk.nao.ac.jp/cgi-bin/koyomi/cande/phenomena_p_en.cgi?year=2026`, read 2026-12-10. JST, to the minute. |
| NAO-FAQ | NAO Koyomi Station, FAQ on phenomena, `https://eco.mtk.nao.ac.jp/koyomi/faq/phenomena.html.en`, read 2026-12-10: conjunction and opposition are defined in ecliptic longitude; greatest elongation is the greatest angular distance from the Sun; stationary points are defined in right ascension. |
| AM-COMB | Astromitra, "Combust planets", `https://www.astromitra.com/transit/combust-planets.php`, read 2026-12-10. States the orbs Ju 11, Ve 10 (8 retrograde), Sa 15, Ma 17, Me 14 (12 retrograde), "Sidereal, Lahiri", IST; the minute is printed truncated (§7.4). |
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

- **e is frame-independent between tropical and sidereal.** SE subtracts one ayanāṃśa value, evaluated at t, from both
  longitudes, so e is the same in both frames up to rounding (no ayanāṃśa of the app uses the SE projection bits
  `SE_SIDBIT_ECL_T0` or `SE_SIDBIT_SSY_PLANE`). Conjunctions, oppositions and the combustion test therefore match a
  tropical almanac. So does r, and with it the greatest elongations in longitude.
- **Stations are not frame-independent.** A station is a zero of P's own sidereal speed, which differs from the
  tropical speed by the ayanāṃśa rate. The instants differ by (dA/dt)/(dv/dt): about 44 s for Mercury, and half an
  hour to an hour for Saturn (transits §2, §11.3 question 1). Station vectors are therefore sidereal (PAC-NL26), never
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
  only within about 2.2 years of the range ends.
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
| `rising(t)` | `r(t) > 0` | Me, Ve |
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
   angular distance instead, which differs by hours (§7.7).]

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
  udaya has `abs(e)` equal to its orb, and a conjunction has e equal to 0 (on the side `east` gives), each to within
  `abs(r)·1 ms` (at most 1.7e-7°, the Moon).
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
9.2–9.9) · stations transits §2–§3'`.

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
     six such birth days a year and Venus about one.
  5. The event ids of A and B never collide (K differs).
- **Stations against `unknownTime.arcs.<P>.stations`.** UT-7.1(a) bisects the chart's speed on its own 24-step window
  grid; SU1 bisects `vgeo` on the integer grid. Both select one sign change of the speed inside the station's noise
  band (transits §3.5: about 0.03 s Me, 0.13 s Ma, 0.7 s Ju, 1.5 s Sa; Venus about 0.05 s, from its noise of
  2.2e-8 °/d there and its speed change of 4.5e-10 °/d per ms at the 2026 stations, COMPUTED), so they agree within
  twice that band: 1 s for Me, Ve and Ma, 1.4 s for Ju and 3 s for Sa. Under topocentric settings UT-7.1(a) reads
  the topocentric speed, whose sign the parallax flips several times a day near a station (up to 2.47 d from the
  geocentric station for Mars, transits §3.1), so the two lists then differ. **Request 6** and **Request 7** settle
  both points.
- **Combustion under kālāṃśa.** SU1 lists no asta or udaya (§2.4 item 6), while UT-7.2 always flags
  `dignity.combustion.<P>` under kālāṃśa. S16 must then show C as varying, from the unknown-time key, with no change
  times (**Request 6**).

## 5. Edge cases

| Case | Rule |
|---|---|
| Polar place | SU1 uses no sunrise, house or local time. Topocentric positions work at any latitude (measured at ±89°, §2.11). Under kālāṃśa, where the chart may fall back to longitude, SU1 lists no asta anyway (§2.4 item 6). |
| Unknown time | §4: the same reply as a known time; at most two requests per birth day; Mercury and Venus change lane and chevron at a greatest elongation inside the day (§4 item 4). |
| DST, time zones | Not applicable: all instants are JD UT. The renderer converts to local time. |
| A station | Found on the geocentric speed by the reference bisection (§2.2). The orb may switch there (§2.4 item 4). Under topocentric settings the chart's own R flag reads the topocentric speed until transits §12 item 7 lands; within that parallax swing the chart's orb can differ from SU1's, which matters only if abs(e) there lies between P's two orbs (never with the defaults). |
| Retrograde re-entry into combustion | Custom orbs can give several asta spans in one cycle, e.g. Mercury direct 15, retrograde 12 in vector SU1-SWITCH (§7.5): asta, udaya at the station, asta again. Each span is its own arc; events alternate asta and udaya by construction. |
| Sign or nakṣatra boundary | Not an SU1 event; `lon` is reported as is. Sign and nakṣatra crossings are the ledger's (transits §3.4). |
| A request at a conjunction | `jdUt = c` gets the cycle starting at c (half-open, §2.3). |
| Near the range ends | DATE_OUT_OF_RANGE when the cycle needs a grid point outside the range (§1). |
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

Tolerance ±35 s. NAO prints the minute rounded, so its instants are good to ±30 s; 5 s more allow for the almanac's
ephemeris and ΔT. The check rounds to NAO's minute in every row, and so do the engine's instants: they lie −16.5 to
+22.6 s from the printed minute in the 13 rows below and within ±28.9 s of it in the 25 of SU1-NAO-14, on both sides
of it, so NAO rounds and does not truncate. UT = JST − 9 h.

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
|Δe| ≤ 1.0e-5°. **Tolerance:** e ±3e-5°; time ±120 s (Me) and ±300 s (Ve). The time of an
extremum is ill-conditioned: near it e″ is only about −0.12 °/d² for Mercury and −0.007 °/d² for Venus, so a rate
difference of 1e-5 °/d moves the instant by 7 s (Me) and 2 min (Ve) while e moves by less than 1e-8°.

### 7.4 Combustion entry and exit: AM-COMB (published; §2.4)

Expected: each SU1 `asta` / `udaya` instant lies in [printed, printed + 60 s) IST, widened by 5 s each way for the
almanac's ephemeris and ΔT: [printed − 5 s, printed + 65 s). AM-COMB truncates: 23 of the 24 engine instants lie 0.15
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
VM-COMB corroborates SU1-AM-03 in Nepal time (2026-10-19 08:31 and 10-29 09:55 NPT, rounded; check 08:30:38 and
09:54:58 NPT); not asserted.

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
  chevron change in the window is GE-01, the `maxElongEast` at 14:35:21.0 UT (derived, §7.3, ±120 s; 20:05 IST): the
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
order, each `{direct, retrograde}`, or `null` for a graha whose record carries no `orbs` (Su, Ra, Ke; §3). Compared
exactly (the numbers are settings). The row stays the same when Request 2 lands. The oracle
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
   1801-10-24, and the last in [2597549, 2597550], 2399-10-01): Mars at JD_UT_MIN + 100 and at JD_UT_MAX − 10 is
   DATE_OUT_OF_RANGE; Mars at 2379200 and at 2597500 is served.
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
   from `combustionOrbs` and no `orbs` key on the records of Su, Ra and Ke (`null` in the dump, §8.2), the same numbers
   under kālāṃśa, and no `orbs` key in `unknownTime.indeterminate`.
10. **The cross-check section** (§8.1): its keys and order; a cycle beyond the ephemeris range is the error row; any
    other error of SU1 fails the section instead of becoming a row.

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

**Blocking.** Until Request 1 lands, the typecheck (`npx tsc --noEmit -p tsconfig.node.json`) names
`src/engine/synodic.ts:313–314` (`leg(null, …)`, `legAt = null`): the value §2.6 prescribes for the Moon, Mars,
Jupiter and Saturn is not assignable to the type IC declared, so IR-SU cannot pass the gate. The change is not ratified:
IC §18.10 delegates only the `kind` enum to this file. It needs an orchestrator ruling, then INT's edit. The
alternative, a leg name for one-conjunction cycles, would be a value the sources do not give (§12 item 4), and no
type-valid value exists for `legAt`, which is required. SU3 no longer blocks: until Request 2 lands, the records of
Su, Ra and Ke carry no `orbs` key, which the optional declaration allows (§3).

1. **Orchestrator ruling, then INT, before IR-SU's merge** (IC §18.10): `src/shared/types/instruments.ts`:
   `SynodicLeg.leg: 'far' | 'near'` becomes `'far' | 'near' | null`, and `SynodicCycle.legAt: 'far' | 'near'` becomes
   `'far' | 'near' | null` (null for Mo, Ma, Ju, Sa, §2.6); drop the `// final enum in the spec delta` comment (the
   enum is final as declared, §2.9). The comment above `SynodicCycleRequest` gains, after its C / R sentence: `Its
   maxElongEast and maxElongWest events inside the window are T1-10's lane and chevron change times for Mercury and
   Venus (IR-SU §4 item 4).` The same text in IC §4 and INSTRUMENTS-PORT §5.4.
2. **Orchestrator ruling, then INT** (IC §18.11 amended; not blocking, §3): `src/shared/types/dignity.ts`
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
3. **INT (ruling 16 covers the first row)**: `test/integration/dump.test.ts` `ORACLE_EXT_SECTION_KEYS`:
   `'synodic-ext': ['jd_ut', 'cycles']` and `'graha-ext': ['vargaDignity', 'yuddha', 'yuddhaExcluded',
   'combustionOrbs']`; the same fourth key in `test/dignity/graha-ext.test.ts:34` and
   `oracle/tests/test_graha_e7a.py:737` (E7a's tests of the `graha-ext` key list); and in
   `oracle/tests/test_graha_e7a.py:729–732` the expected `VARIANTS['graha-ext']` list gains the ten leaves
   `core.combustion.orbs.<P>.direct` and `.retrograde` for P of Mo, Ma, Me, Ju and Ve (§8.2: the list is
   `sorted(GRAHA_DEFAULTS)`).
4. **INT** (IC §18.13): `docs/ARCHITECTURE.md`: the §8.1 text as "Extension: synodic-ext", and the `graha-ext` row's
   note that IR-SU's `combustionOrbs` was added (owner E7a, field IR-SU).
5. **Orchestrator / INT**: `docs/plan/INSTRUMENTS-PORT.md` §5.3, the SU1 row's check: replace "conjunctions,
   oppositions, stations and greatest elongations vs a tropical almanac within 1 min" by "conjunctions and oppositions
   vs a tropical almanac (NAO) within 1 min; stations vs PAC-NL26 (sidereal: stations depend on the frame) with the
   transits §10 tolerances; greatest elongations in longitude derived from PAC-NL26 (almanacs print the angular one)".
   Keep "asta entry/exit vs `dignity.combustion` flips within 1 s", for geocentric settings and the longitude measure.
6. **S16 (INSTRUMENTS T1-10 Tests and States; INSTRUMENTS-PORT §6.8)**:
   - T-STATE "each R change time equals the station in `unknownTime.arcs.<P>.stations` within 1 s" holds within
     1 s for Me, Ve and Ma, 1.4 s for Ju and 3 s for Sa (§4: two bisections inside the station noise band), and only
     under geocentric settings until Request 7 lands.
   - The travel chevron reads the `sense` of SU1's leg at the instant, not the sign of SU2's `eRate`: under topocentric
     settings a topocentric rate changes sign several times near a greatest elongation, for up to a few days around
     Venus's (an estimate: the diurnal swing of the parallax of e, between half the overshoot and half the ceiling of
     §2.11, moves the rate by about 0.014 to 0.038 °/d, which the geocentric rate, changing by 0.007 °/d a day there,
     exceeds only 2 to 5.5 days from the greatest elongation).
   - Under `combustion.measure = 'kalamsha'` with an unknown birth time, C reads varying (from
     `unknownTime.indeterminate`, `dignity.combustion.<P>`) with no change times: SU1 lists no asta or udaya then.
   - The change times are SU1 events with `U0 < jdUt < U1` (§4).
   - **The lane and the chevron over an unknown birth day (Mercury and Venus; §4 item 4, vector SU1-UT-3).** They are
     read from the legs of A and B over the window, never from `A.legAt` alone, which is the value at U0. A
     `maxElongEast` or `maxElongWest` event with `U0 < jdUt < U1` changes the lane (far ↔ near) and the chevron
     (east ↔ west) at its local time: the capsule runs from the day's first e along one lane to the ±GE connector
     and back along the other lane to the day's last e, and the label, the spoken text and Copy as text state the
     change ("far side until 20:05, near side from then" for SU1-UT-3), never one lane and one chevron for the whole
     day (R-K). This amends INSTRUMENTS-PORT §6.8 (Data, Performance's "Me's and Ve's lane is SU1's `legAt`", States,
     T-STATE) and INSTRUMENTS T1-10 States and Tests (orchestrator).
7. **E15 / INT** (`docs/spec/unknown-time.md` UT-7.1(a), `src/engine/unknownTime.ts`, `oracle/py/unknown_time.py`):
   with transits §12 item 7 (the chart's R flag from the geocentric speed), find the stations ST on the geocentric speed
   too, so that `unknownTime.arcs.<P>.stations`, the ledger and SU1 name the same stations under topocentric settings.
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
    owner IR-SU, IR-SU §3 and §8.2; null for Su, Ra and Ke; compared exactly). The sentence "Oracle `VARIANTS` for `graha-ext` (`oracle/py/dignity.py`, exactly these nine leaves)"
    becomes: `VARIANTS['graha-ext']` is `sorted(GRAHA_DEFAULTS)`, the nine leaves listed plus the ten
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
    same spelling.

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
