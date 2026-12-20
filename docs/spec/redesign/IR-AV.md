# IR-AV: the next bindu entry, the śodhana trace, the BAV offsets, the kakṣyā citation and the per-contributor and per-cell unknown-time keys (AV1 `nextKakshyaBindu`, AV2 `AshtakavargaResult.shodhanaTrace`, AV3 `bavOffsets` and `bavOffsetsHold`, AV4 `kakshyaSource`, AV6 `ashtakavarga.prastara.<C>` and `ashtakavarga.prastara.<P>.<C>.<s>`)

Status: spec delta of Wave 2A package IR-AV (phase 2A-1; `docs/plan/INSTRUMENTS-PORT.md` §3.1, §5.3, §5.4;
`docs/plan/INSTRUMENTS.md` T1-05), written 2026-12-11 before any code. No unit spec section owns these five
requests. transits §6 owns the kakṣyā and its row for a transiting body. strength §A1–§A5 own the bindu tables, the
prastāra and the two śodhanas. unknown-time UT-7.1(d) and UT-7.2 own the state walk and its `ashtakavarga.*` keys.
This file reads all three and changes none of their values, so the rules live here. It is the single source for the
TypeScript engine and for the independent oracle:
- TypeScript: `src/engine/kakshyaNext.ts` for AV1, `src/engine/ashtakavarga.ts` for AV2–AV4,
  `src/engine/dumpExt/avTrace.ts`.
- Oracle: `oracle/py/strength.py`.

AV6's per-contributor keys shipped with the Wave 2A residue (ruling W14, 2026-12-10) in `src/engine/unknownTime.ts`
and `oracle/py/unknown_time.py`. §6.1–§6.4 state their rule, prove the two properties IC §4 claims for them, and add
the tests. Ruling C9 (Port-C) extends AV6 to cells: §6.5 adds the keys `ashtakavarga.prastara.<P>.<C>.<s>`, a
targeted edit of the state walk in both files (`d1StateKeys` in TypeScript; the oracle twin's `unknown_time.py`).
Two programmers working only from this text must produce the same `av-trace-ext` dump (§9) and the same AV6 keys.

The contract is IC's and is not changed here, except where ruling C92 has IR-AV add one field (below):
`docs/spec/redesign/IC.md`
- §3 row 18 and the AV rows below it;
- §4 and §5 (the types);
- §6 (the validator);
- §7 (the stub);
- §13 (the dump key);
- §14 line 25 (the bench).

One type addition was requested from INT (§14 item 1). It is applied in all three places: the types and IC §4 in fix
round 3, and INSTRUMENTS-PORT §5.4 in Port-C. Ruling C9's cell keys are in IC §3 row AV6 and §4's AV6 comment, with no
type change (§14 item 16; applied by INT, seen in Port-C wave 3). A second type addition, AV1's optional `observer`
(§2.1, §2.2), was asked of INT in Port-C wave 3 and has landed (seen in Port-C wave 4; §14 item 17). A third, AV3's
flag `bavOffsetsHold` (§4), IR-AV adds itself in Port-C wave 4, in `src/shared/types/strength.ts` and IC §3, §4 and §5,
as ruling C92 assigns (§14 item 18). INT folds this file into the following, in 2B:
- `docs/ARCHITECTURE.md` ("Extension: av-trace-ext", §9 here);
- transits §6, strength §A3–§A5 and unknown-time §7.2.

Labels, as in `docs/spec/yogas.md`, IR-OV, IR-DA and IR-BT:
- **[VERIFIED x]**: the cited text was read in this session at the place given.
- **[IMPL]**: an implementation choice where the sources are silent; §12 records the choice and its reason.
- **DISPUTED**: the sources or readings disagree; §12 records the **Decision**, its **Reason** and the **Other
  reading**.
- Vector provenance (§10), one of three:
  - **published**: a printed table, a printed worked example, or a published ephemeris or almanac value;
  - **text**: a verse table or a stated rule applied to stated inputs;
  - **derived**: worked by the method of §10.0, with the working shown.
- An entry a published claim states is marked **[P]**.

---

## 0. Sources (citation keys)

| Key | Source | Exact location read (2026-12-11) |
|---|---|---|
| T | `docs/spec/transits.md` | §0.1 (notation, half-open classes), §1.1–§1.4 (entry points, settings snapshot, window, cancellation), §2 (classifiers, the geocentric motion predicate), §3.1–§3.6 (grid steps, sample set and coarse pass, stations, crossings, refinement and the slow-bracket and topocentric rules, window membership), §6.1–§6.5 (kakṣyā), §8 (`transits-ext`, ΔT fixing), §10–§11.1 (PAC vectors and how they were obtained) |
| S | `docs/spec/strength.md` | §A1 (the BPHS table), §A2.1 (the four Bṛhat Jātaka cells), §A2.2 (`bphsLiteralText`), §A3 (prastāra, BAV, SAV and the "UNVERIFIED" kakṣyā order line), §A4 (trikoṇa), §A5 (ekādhipatya and its three settings), §A8.1–§A8.7 (vectors) |
| UT | `docs/spec/unknown-time.md` | §3 (the window `[U0, U1)` and its lengths), §7.1(a) (graha arcs), §7.1(d) (the state walk, the Lagna walk, Λ, the Tromsø vector), §7.2 (the `bodies.<P>.sign` row and the `ashtakavarga.*` row with its Chennai vectors), §12 (`unknown-ext`) |
| IC | `docs/spec/redesign/IC.md` | §3 row 18, §4 (AV1–AV6), §5, §6 (`nextKakshyaBinduRequest`), §7, §13, §14 line 25, §18.9 |
| IP | `docs/plan/INSTRUMENTS-PORT.md`, `docs/plan/INSTRUMENTS.md` | IP §5.3 rows AV1–AV6, §5.4; INSTRUMENTS T1-05 (Derive: Stamp and Śodhana; Rule line; States) |
| PROTO | `docs/plan/design/prototype/instruments/tools/gen_05-kakshya-field.py` (frozen, read only) | `tri_trace`, `ek_trace`, `shod_trace` (the prototype's `av.shodTrace`), `NODES_OFF` |
| PD | Mantreśvara, *Phaladīpikā*, tr. V. Subrahmanya Sastri (1950), ch. 23, as T §0.2 cites it (wisdomlib OCR, doc1621595) | ślokas 16–19 (wisdomlib pp. 300–302; printed pp. 263–265, T §0.2): the bindu's effect is timed by the transit through the kakṣyā; the eight lords from Saturn to the Lagna [VERIFIED]. Page numbers here are wisdomlib's unless marked printed. |
| SS | *Sūrya Siddhānta*, tr. E. Burgess (1860), swaveda.com ch. 12 | v. 12.31: the orbit order Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon [VERIFIED] |
| BPHS-S2, BJ | R. Santhanam (tr.), BPHS vol. 2 ch. 66–68; Varāhamihira, *Bṛhat Jātaka* ch. 9 (Neely) | as quoted [VERIFIED] in S §A1, §A2.1, §A2.2, §A4, §A5 |
| PVR | P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach*, ch. 12 | as transcribed and checked against the book text [VERIFIED] in S §A8.1 (Chart 6: BAV, Sun's and Mercury's printed prastāra), §A8.2 (Chart 7: BAV, SoAV and pindas, p. 165), §A8.4 (Examples 40, 41, p. 157–158), §A8.4b (Example 42, pp. 158–159) |
| PAC-NL26 | Positional Astronomy Centre (IMD, Kolkata), daily nirayana longitudes at 0h TT, 2026 | the tables as retrieved for E13a (T §0.2; SHA-256 in E13A-X), rows read 2026-12-11 from that retrieval; no new download |
| E13A-X | `test/fixtures/external/E13a.json` | PAC-SU-2026, PAC-ME-2026, PAC-ME-LOOP-90, PAC-VE-LOOP-180, PAC-SA-2026 (events and tolerances) |
| DRIK-DP | Drik Panchang, day panchang, New Delhi, as quoted [VERIFIED] in astro-core §1.4.13 and `test/fixtures/external/E12.json` (E12-X-M09) | the 04/06/2024 page: the Moon in Meṣa until 04:14 on 5 June 2024 |
| SWE | pyswisseph 2.10.03 with `resources/ephe`, Lahiri, geocentric, mean node, `swe.utc_to_jd` for UT1 | the derived vectors of §10, worked by the method of §10.0 from this text, T, S and UT only (no repository code) |

What the sources say, in short:
- **The kakṣyā times the bindu.** [VERIFIED PD 23.16, Sastri, wisdomlib pp. 300–301, the sentence on p. 301] "the
  effect will occur in the transit over the particular division". PD 23.18–19 give the eight lords from 0° of a sign:
  Saturn first, then by orbit, the Lagna last. SS 12.31 gives the orbit order. So T §6.1's `KAKSHYA_ORDER` is
  sourced, and the "UNVERIFIED" tag on it in S §A3 is stale (§14 item 5). The one in `ashtakavarga.ts` went with
  that file's own copy of the constant (§8).
- **Śodhana.** BPHS 67 (trikoṇa) and 68 (ekādhipatya), with the settings of S §A4 and §A5. S §A5 marks one rule as a
  convention (`equalOneOccupied`) and one as UNVERIFIED (nodes as occupants). AV2 makes both visible per sign.
- **No text** speaks of a search horizon, a grid or a trace format. Those are app conventions, marked [IMPL].

---

## 1. Conventions (normative)

- **The lists.**
  - SEVEN = Su Mo Ma Me Ju Ve Sa (`SEVEN_PLANET_IDS`).
  - CONTRIB = Su Mo Ma Me Ju Ve Sa As (`AV_CONTRIBUTORS`; the oracle's `La` is `As`).
  - `KAKSHYA_ORDER` = Sa Ju Ma Su Ve Me Mo As, the one constant of `src/shared/astro/kakshya.ts` (T §6.1).
- **Signs.** Sign index 0 = Meṣa … 11 = Mīna. Every class is half-open, and a value on a boundary belongs to the
  later class (T §0.1).
- **The kakṣyā class.** `kc(λ) = 8·sign + index`, where `{sign, index} = kakshyaOf(λ)` (T §6.1: the `partIndex` form,
  multiply first). It has 96 classes, each 3°45′ wide. `slot(c) = c mod 8`, `sign(c) = floor(c / 8)`, and
  `lord(c) = KAKSHYA_ORDER[slot(c)]`.
- **The prastāra.** `P[T][C][s] ∈ {0, 1}` is the natal chart's `ashtakavarga.prastara` (S §A3, under the chart's
  `bavVariant`). A slot class c "gave a bindu" to body B when `P[B][lord(c)][sign(c)] = 1`. The lord `As` reads the
  Lagna contributor's row (T §6.2).
- **Positions and motion.**
  - `λ_B(t)` and `v_B(t)` are the chart's own sidereal longitude and speed of B (T §0.1, §1.2). They use the
    settings snapshot of the natal chart, so topocentric positions apply iff `core.positions.topocentric`. The
    observer is the natal place, exactly as `transitLedgerForChart` uses it, unless the request names another
    (`observer`, §2.2; Port-C wave 3).
  - `retro_B(t)` is T §2's motion predicate: for Ma–Sa it is `v_geo,B(t) < 0`, the geocentric sidereal speed. For
    Su and Mo it is always false.
- **Time.** Instants are JD UT (`JdUt`, float64), and `1 ms = 1/86 400 000 d`. `jdUtMin` and `jdUtMax` are
  `ephemerisRange()`'s (JD 2378496.548 … 2597641.493).
- **Purity.** Every result is a pure function of `(input, settings)` and the request's own fields. Nothing is written.

---

## 2. AV1: the next bindu entry (`nextKakshyaBindu`)

### 2.1 Request and refusals

The signature is `nextKakshyaBindu(req: NextKakshyaBinduRequest, opts: { signal?: CancelSignal } = {}):
NextKakshyaBindu`, with IC §4's `NextKakshyaBinduRequest`. The request is `{ input, settings, body, jdUt, observer? }`:
`observer` is an optional `Place` or null, the place the transits are observed from (§2.2; Port-C wave 3); absent and
null mean the same, the birthplace. The validator is IC §6: `body` is one of `PLANET_IDS`, `jdUt` is a number in
`[JD_UT_MIN, JD_UT_MAX]`, and `observer`, when present and not null, passes IC §6's place check at `request.observer`
and is passed on; a null one is dropped as an absent one is. The engine checks, in this order, and throws
`TransitError` with the code given:

1. **Rāhu and Ketu.** `body` ∈ {Ra, Ke} is `INVALID_INPUT`, with the message
   `nextKakshyaBindu: <body> has no aṣṭakavarga of its own`. The nodes have no BAV and no prastāra (S §0; T §6.2:
   their bindu is null).
2. **Unknown time.** `input.timeKnown === false` is `INVALID_INPUT`, with the message
   `nextKakshyaBindu: the birth time is unknown`. The Lagna contributor's prastāra row is undetermined over the
   birth date, so which slots gave a bindu is not one fact (§12 Q1). [IMPL]
3. **The instant.** A non-finite `jdUt` is `INVALID_INPUT`, with the message
   `nextKakshyaBindu: jdUt must be a finite number`. A `jdUt` outside `[jdUtMin, jdUtMax]` is `DATE_OUT_OF_RANGE`,
   with the message `nextKakshyaBindu: jdUt is outside the ephemeris range`. The validator already enforces both;
   the engine checks them again for an in-process caller.
4. **The observer.** An `observer` that is present and not null must be an object whose `lat` is a finite number in
   [−90, 90], whose `lon` is a finite number in [−180, 180], and whose `elevation` is null or a finite number: the
   checks the engine makes of a chart's `input.place` (astro-core §4.1 PL-1 … PL-3; its `tz` is not read). Otherwise
   it is `INVALID_INPUT`, with the message `nextKakshyaBindu: the observer is not a valid place`. The check is made
   under geocentric positions too, where the observer is not read (§2.2). Over IPC the validator refuses such a
   place first, at `request.observer`; the engine checks it again for an in-process caller.
5. **Chart errors.** Any error that `computeChart(input, settings, { sensitivity: false })` raises is raised
   unchanged.
6. **Cancellation.** `opts.signal` is read before the search and at least once every 1 000 ephemeris evaluations
   (`CANCEL_CHECK_EVALS`, T §1.4). An aborted signal throws `CANCELLED`, with the message
   `The next-bindu search was cancelled`, and no partial result is returned.

Changed in Port-C wave 3: item 4 is new (S10's request, IN-kakshya §12 and §14), so chart errors and cancellation,
items 4 and 5 until then, are items 5 and 6. Changed in Port-C wave 3, fix round 1: the signature and the validator's
part are stated as they stand until §14 item 17 lands; this said that IC §4 declared `observer` and that the
validator checked it, which neither does yet (§8). Changed in Port-C wave 3, fix round 2: the parameter type admits
`observer: null`, which item 4 and §2.2 already read as none; it said `observer?: Place`, and §14 item 17's validator
text refused null, so an IPC request with `observer: null` would have been refused where the same request in-process
searched from the birthplace. Changed in Port-C wave 4: INT's part of §14 item 17 has landed (the type, the validator
and IC §4 and §6), so the parameter type is `NextKakshyaBinduRequest`, and an IPC request carries its observer; this
said the type became `NextKakshyaBinduRequest` once it declared `observer`, and that until then the validator dropped
it.

### 2.2 The rule (normative)

Let `B` be the requested body (one of SEVEN), `t₀ = req.jdUt`, and `P` the prastāra of
`computeChart(input, settings, { sensitivity: false })`.

**The observer** (Port-C wave 3). Under `core.positions.topocentric`, `λ_B` and `v_B` are observed from `req.observer`
when it is present and not null, else from the birthplace `input.place`: `geo = placeGeo(observer ?? input.place)`,
with `elevation` null read as 0 m (astro-core §4.1 PL-3). Under geocentric positions no position depends on a place,
so `geo` is null and `observer` is not read. Only the search moves with the observer. `P` is the natal chart's, at the
birthplace, and `retro_B` reads the geocentric speed (§1), so neither depends on it. The search, its horizon and its
wobble intervals (§2.3, §2.4, §2.4.1) are unchanged. V_B and the bounds of §2.4.1 were measured at observers up to
9 000 m on the equator, where the diurnal rate of the parallax (∝ ρ·cos φ′, §2.5 "Polar latitudes") is largest for any
place the validator accepts, so they hold for any observer as they do for any birthplace. Why: S10's field draws the
transits where the Transits view stands (IN-kakshya §14: under topocentric positions, the place picked in that view,
else the display's home place, else the birthplace). Reckoned at the birthplace, its next point is another observer's
entry, up to several hours away for the Moon. The Moon's parallax (its horizontal parallax is about 0.9°–1.0°) moves
its topocentric longitude either way, so two observers' entries into one kakṣyā differ by up to about 3.7 h. The
spread grows with the Moon's distance r: the parallax shift goes as 1/r and the Moon's angular speed as about 1/r², so
the time shift goes as r, and the spread is largest at the slowest Moons, near apogee. Over 90 sea-level observers
(latitudes −60° … 60° by 30°, longitudes by 20°) and each kakṣyā boundary the Moon crosses in two lunations from JD
2444313.5, the largest spread is 3.64 h, at 146.25° between 30° N 140° W and 30° S 20° W. At the three slowest
geocentric Moons of 1850–2350 (11.760 °/d, at 0.25-d steps; JD 2419033.00, 2412447.50 and 2425618.50), over 2 520
sea-level observers (latitudes −85° … 85° and longitudes by 5°) and each boundary crossed within 0.6 d, the largest
spreads are 3.675 h at 206.25° (JD 2419032.957, 15° N 90° W to 15° S 35° E), 3.675 h at 187.5° (JD 2412446.961, 20° N
100° W to 20° S 25° E) and 3.674 h at 217.5° (JD 2425618.315, 10° N 140° E to 10° S 95° W). A 2.5° grid (latitudes
−40° … 40°) finds no larger spread at 187.5°, and observers at 9 000 m give 3.681 h there. (All derived with
pyswisseph, Lahiri, FLG_TOPOCTR: each observer's crossing bisected to 1e-9 d near the geocentric one.) On
AV1-BENCH-SA's chart (§10.1), the Moon's entry from t₀ = 2444313.552089 into Kumbha slot 4 (Ve, 315°) is at
2444314.153914 from the birthplace and at 2444314.076292 from 0° N 180° E, 1 h 52 min apart (this engine; pyswisseph's
topocentric Moon, bisected on 315°, gives both within 1 ms). Changed in Port-C wave 3, fix round 1: this said "up to
about an hour", after IN-kakshya §14, and §12 Q12 the same. Changed in Port-C wave 3, fix round 2: this said "up to
about 3.6 h", the largest spread of the two lunations scanned, which the slowest Moons exceed.

```
searchEnd = min(t₀ + H_B, jdUtMax)                  // t₀ + H_B evaluated first, as float64; H_B in §2.3
E         = { the kakṣyā crossings of B in (t₀, searchEnd), as §2.4 defines them }
          // each crossing: instant e, classes from → to with to ≡ from ± 1 (mod 96)
next      = the member of E with the least e such that P[B][lord(to)][sign(to)] = 1,
            as { jdUt: e, sign: sign(to), slot: slot(to), lord: lord(to),
                 motion: to ≡ from + 1 (mod 96) ? 'direct' : 'retrograde' }
          ; null when no member qualifies
result    = { body: B, jdUt: t₀, searchEnd, next }
```

- **An entry is a change of class at an instant e with `t₀ < e < searchEnd`** (T §3.6 membership). The class B holds
  at t₀ is its initial state, not an event. So the slot B stands in at t₀ never answers, even when it gave a bindu,
  unless B leaves it and enters it again (below). An entry at exactly `searchEnd` belongs to no search.
- **Retrograde entries count, re-entries included.** A retrograde exit and the following re-entry are separate events
  (T §3.4, CAN-055). Entering a bindu slot from either side is an entry into it. PD 23.16 times the effect by the
  transit through the division and names no direction (§12 Q4).
- **Sign boundaries.** A sign boundary is also a kakṣyā boundary: slot 7 of one sign is followed by slot 0 of the
  next. There is one class and one event, never two. Nakṣatra boundaries play no part.
- **`motion` names the side the slot was entered from.** It is `'direct'` when the class went up by one and
  `'retrograde'` when it went down by one. It is not the graha's vakra state, which is `retro_B` (§1; T §2,
  geocentric). Under geocentric positions the two agree at every listed entry, apart from T §3.5's noise band within
  seconds of a station. Under topocentric positions they can differ inside the parallax wobble (§2.4.1): the second
  entry of AV1-VE-TOPO-GRAZE, at 1993-03-11T11:06:49.5Z, is `'direct'`, 1 h 39 min after Venus's geocentric retrograde
  station (§10.1). A surface that shows whether the graha is vakrī reads `retro_B`, never `motion` (§14 item 8(g)).
- If `searchEnd ≤ t₀` (only when `t₀ = jdUtMax`), then `E` is empty, `next` is null, and no ephemeris call is made.

### 2.3 The horizon `H_B` [IMPL]

| Body | Su | Mo | Me | Ve | Ma | Ju | Sa |
|---|---|---|---|---|---|---|---|
| `H_B` (days) | 400 | 30 | 450 | 450 | 800 | 4 500 | 11 200 |
| longest time to gain a net +360° of sidereal longitude, 1800–2399 (derived) | 366 | 27.5 | 410 | 411 | 712 | 4 369 | 10 913 |

- **Why it is enough.**
  - When B gains a net +360° from `λ_B(t₀)`, it crosses every slot boundary forward at least once. That includes the
    start of the slot it stood in, which lies at most 360° ahead.
  - Every BAV row has at least 39 bindus among its 96 slots, under all three variants (S §A1, §A2.2: the smallest
    totals are Ma and Sa, 39; Ju under `bphsLiteralText` is 54).
  - So a bindu entry exists within that time.
  - Hence **`next` is null only when the search was clipped** by `jdUtMax` (`searchEnd < t₀ + H_B`). Clipping can
    still leave a non-null `next`. A null is never a "no bindu slot" answer.
- **The measurement** (derived, SWE): geocentric Lahiri longitudes, daily steps 1800-02-01 … 2399-11-30, and a 0.05-d
  step over 60 years for the Moon. The unwrapped series, `max over i of (first j with max(u[i..j]) ≥ u[i] + 360) − i`.
- The margins (≥ 2.5 d for the Moon, ≥ 34 d for the Sun, ≥ 39 d for Me and Ve, ≥ 88 d for Ma, ≥ 131 d for Ju and
  ≥ 287 d for Sa) cover three things:
  - the 1-d sampling of the measurement;
  - the topocentric Moon: its parallax moves its longitude by at most about 1°, which is 0.08 d at 12°/d;
  - the topocentric planets' wobble near stations (T §3.1: ≤ 29.1″).
- The horizons are not a classical rule. They only make the search finite, and they never cut an answer that exists.

### 2.4 The search (normative, the reference algorithm of T §3.2–§3.5 with the kakṣyā classifier)

```
h_B   = 0.125 (Mo); 1 (Su, Me, Ve, Ma, Ju, Sa)                        // the AV1 grid step, days
V_B   = 0.05 (Ma); 0.035 (Me); 0.075 (Ve); 0.005 (Ju); 0.0025 (Sa)    // the parallax-rate bound, °/d (§2.4.1)
δ     = 1/64                                                          // the wobble sub-grid step, days (22.5 min)
G     = T §3.2's sample set with lo = t₀, hi = searchEnd, t0 = t₀, t1 = searchEnd, h = h_B
        // grid points t₀ + k·h_B as that float64 expression, never by repeated addition
for each grid interval [a, b] of G in ascending order:
    inner = {}
    if B ∈ {Ma, Me, Ve, Ju, Sa} and retro_B(a) ≠ retro_B(b):
        s = bisect(retro_B, a, b)                                     // T §3.3; geocentric predicate; not emitted
        if s < b: inner = inner ∪ {s}
    if core.positions.topocentric and B ∈ {Ma, Me, Ve, Ju, Sa}
       and (retro_B(a) ≠ retro_B(b) or |v_geo,B(a)| < V_B or |v_geo,B(b)| < V_B):  // a wobble interval (§2.4.1)
        inner = inner ∪ { a + j·δ : j = 1, 2, …, 63 and a + j·δ < b }  // the float64 expression a + j*δ
    pts = [a] + (inner in ascending order, without repeats) + [b]
    for each piece [x, y] of consecutive pts in ascending order:
        from = kc(λ_B(x)), to = kc(λ_B(y))
        if from == to: continue
        require to ≡ from ± 1 (mod 96)        // else TransitError('INTERNAL', '… the step bounds of IR-AV §2.4 were violated')
        e = bisect(kc ∘ λ_B, x, y)            // may be skipped when P[B][lord(to)][sign(to)] = 0 (below)
        if t₀ < e < searchEnd and P[B][lord(to)][sign(to)] == 1: return the entry (e, from, to)
return null

bisect(pred, a, b):                                                   // T §3.5, the reference bisection
    pa = pred(a)
    while (b − a) > 1 ms: m = (a + b)/2; if pred(m) == pa: a = m else b = m
    return b
```

- **The wobble test reads the geocentric speed.** `v_geo,B` is the geocentric sidereal speed, the one whose sign is
  `retro_B` (§1), and the grid samples carry it whatever `core.positions.topocentric` says. The chart's own speed
  `v_B`, topocentric under topocentric settings, is never read by the search. §2.4.1's argument is stated for
  `v_geo,B`. The topocentric speed differs from it by the parallax rate `dp/dt`, up to 0.8·V_B (V_B is 1.25 times its
  largest measured value), so `|v_topo,B|` can lie on the other side of V_B from `|v_geo,B|`, and a test on `v_B` would
  mark a different set of wobble intervals. Where a piece holds three crossings, the listed one depends on the pieces
  (§2.5), so that reading could list a different instant, up to δ apart. Changed in fix round 2: this block read
  `|v_B(a)| < V_B`.
- **The grid step.** A piece must hold at most one kakṣyā boundary. This needs a per-step motion below 3°45′. Using
  T §3.1's measured speeds:
  - the Moon, with its topocentric maximum 21.44 °/d, moves at most 2.68° in 0.125 d (the ledger's 0.5 d would give
    10.72°);
  - Mercury moves at most 2.2033° in 1 d, and topocentric Mercury adds less than 30″;
  - the Sun moves at most 1.035°, Venus 1.2624°, Mars 0.7915°, Jupiter 0.2427° and Saturn 0.1341°.

  So `to ≡ from ± 1 (mod 96)` cannot fail unless an ephemeris speed exceeds those bounds.
- **One crossing per piece.** A piece lies inside one geocentric monotonic run, so under geocentric positions λ_B is
  monotonic on it and a class change in it is one crossing. The exception is T §3.5's noise band: within seconds of a
  station a boundary within about 1e-8° of the station longitude is crossed back and forth, and the bisection lists
  one change. If the evaluated longitude at the station falls back below such a boundary, the piece's ends agree and
  that excursion of under 1e-8° is not listed. Under topocentric positions the parallax can turn Ma–Sa near a station
  (T §3.1), so a piece there can hold a boundary crossed twice; §2.4.1 bounds what that can hide.
- **Stations** are T §3.3's: located by the reference bisection on the geocentric `retro_B`, whatever
  `core.positions.topocentric` says, and used only to split grid intervals. AV1 emits none. The Sun and Moon have
  none.
- **Refinement: the reference bisection for every body and every bracket.** [IMPL; §12 Q2] T §3.5 already makes it
  mandatory for:
  - stations;
  - slow brackets, where |v| at either end is below 0.4 °/d for Ma, Me and Ve, or 0.04 °/d for Ju and Sa;
  - every predicate of Ma–Sa under topocentric positions, where the parallax wobble next to a station can cross a
    boundary three times and the bisection fixes which change is listed.

  AV1 uses it for every crossing it refines. Two implementations that see the same longitudes then return the same
  entry, at the same instant.
- **Refining only the candidates (optional).** An implementation may skip the bisection of a crossing whose new class
  `to` gave no bindu (`P[B][lord(to)][sign(to)] = 0`), because such a crossing can never be returned: the test
  `t₀ < e < searchEnd` matters only for a crossing into a bindu slot, and a bisection has no other effect. The entry
  returned, its instant included, is the same bit for bit. Only the number of evaluations differs: a bisection costs
  about 27 evaluations (a 1-d bracket halved to 1 ms) per skipped crossing. The bench request skips 3 (§13). In 60
  random charts, for Sa, Ju and Ma under geocentric and topocentric positions, the most was 17 (Saturn, an answer
  853 days ahead), about 460 evaluations: 2–4 ms geocentric and about 9 ms topocentric at §13's costs per
  evaluation (measured in Port-C fix round 2, by counting the oracle's refinements). The TypeScript engine skips them.
  The oracle refines every crossing. Added in fix round 3: the Refinement bullet above said that the two
  implementations "evaluate the same instants", which the skip makes false. Changed in Port-C fix round 2: this
  bullet bounded the difference at "about 2 ms at most per search", which the 17-crossing searches exceed.
- **Coarse pass (cost only; optional).** T §3.2's coarse pass applies unchanged, with stretches of 8 grid intervals
  for Ma, Me, Ve, Ju and Sa under geocentric positions and for the Sun under any positions. When the two ends of a
  stretch agree in `retro_B` and in `kc`, the stretch holds no station and no crossing, and its inner grid points need
  not be evaluated. The argument is T §3.2's with 96 classes:
  - a stretch holds at most one station, because 8 d is less than the shortest motion run, 19.75 d;
  - without a station the sampled longitudes are monotonic and travel at most 8 × 2.21° = 17.7°;
  - leaving a class and entering it again in one direction takes more than 360° − 3.75°.

  The pass does not apply to the Moon, to Ma–Sa under topocentric positions, or across `t₀` or `searchEnd`, which
  are stretch ends. The result is that of the full grid, bit for bit. The oracle scans the full grid.
- **Order.** Grid intervals ascend, pieces ascend within one, and each piece lists at most one crossing. So the first
  qualifying crossing found is the earliest listed. The search stops there.
- **ΔT.** The engine's ΔT applies. In the cross-check the case's fixed ΔT applies to both sides, as in T §8.

#### 2.4.1 The wobble intervals (topocentric Ma–Sa) [IMPL]

Under `core.positions.topocentric`, `λ_B = λ_geo,B + p`, where p is the diurnal parallax in longitude. Near a station
the geocentric motion is slower than p's, so the topocentric longitude turns back and forth (T §3.1: up to 11 sign
changes of the topocentric speed for Mars). A boundary inside that wobble can be crossed an even number of times on
one side of the station. Then the two ends of the geocentric sub-interval are in one class, and an entry is lost. The
Venus station of 1993-03-11 is such a case (AV1-VE-TOPO-GRAZE): the geocentric station lies 22.5″ beyond 356°15′, but
at 0° N 160° E topocentric Venus is 1.6″ below it at that instant. It enters Pi slot 7 and leaves it once before the
station and once after it. Without the sub-grid, the search from t₀ = station − 10 d skipped both entries and answered
76 days later.

- **V_B bounds the parallax rate.** `|dp/dt|` peaks at a body's closest approach to the Earth, and it is about
  Ω·ρ·R/Δ there (Ω the Earth's turning rate, R its radius, Δ the distance). The largest values measured are Ma 0.0395,
  Me 0.0280, Ve 0.0585, Ju 0.00368 and Sa 0.00200 °/d. V_B is 1.25 times these, rounded up. Measured (derived, SWE):
  1-min central differences of `λtopo − λgeo`, at 10-min steps over 3 d around each body's 12 closest approaches over
  the bundled range. The observers were at 9 000 m on the equator and at latitudes −60°, −30°, 15°, 30°, 60° and 78°.
  The same runs give `|λtopo − λgeo|` ≤ 23.7″ (Ma), 16.0″ (Me), 33.3″ (Ve), 2.24″ (Ju) and 1.14″ (Sa).
- **Outside the wobble intervals the topocentric longitude is monotonic.** Where `|v_geo,B| ≥ V_B`, `v_topo,B` has
  the sign of `v_geo,B`. Every maximal run of instants with `|v_geo,B| < V_B` holds exactly one station. Measured
  (derived, SWE): every such run over the bundled range, 562 for Ma, 3 783 for Me, 750 for Ve, 1 099 for Ju and 1 159
  for Sa, by a 0.25-d scan with a threshold of 3·V_B and then a 0.002-d scan of each neighbourhood. No run held no
  station or two. So a grid interval that meets such a run either holds its station (`retro_B` differs at its ends)
  or has an end inside the run (`|v_geo,B| < V_B` there), and it is a wobble interval. Every other grid interval has
  `|v_geo,B| ≥ V_B` throughout, and a class change on it is one crossing.
- **Inside a wobble interval the pieces are at most δ = 22.5 min long.** Each sampled change of class is bisected and
  tested in time order. Entries of a slot that the body leaves again within one piece are not listed. Such an
  excursion lasts less than δ, and it reaches less than `K·δ²/8` beyond the boundary, where K bounds
  `|d²λtopo/dt²|` in the wobble. K was measured at 60 stations per body, at 8 equatorial observers at 9 000 m, by
  0.01-d second differences: at most Ma 0.230, Me 0.310, Ve 0.353, Ju 0.025 and Sa 0.014 °/d². So the excursion
  reaches less than 0.04″. That is AV1's resolution under topocentric positions.
- **A piece with three changes** (a boundary at a turning point of the wobble) lists the one the bisection selects,
  at most δ after the first.
- **The runs are short.** The longest runs are Ma 8.29 d, Me 0.95 d, Ve 3.93 d, Ju 3.35 d and Sa 3.11 d. So a station
  makes at most 10 (Ma), 2 (Me) or 5 (Ve, Ju, Sa) wobble intervals of 63 extra evaluations each (§13).
- The Sun and the Moon never turn, geocentric or topocentric (T §3.1). Their topocentric speeds stay within
  0.938–1.035 and 6.20–21.44 °/d, so they need no sub-grid.

### 2.5 Edge cases

- **Station inside the current slot** (AV1-SA-STATION, AV1-BENCH-SA). The body turns without leaving its slot. The
  slot is not entered again and does not answer. The next entry is the neighbouring slot on the far side of the
  turn.
- **Retrograde loop back into the starting slot** (AV1-ME-LOOP). The body leaves its bindu slot forward, enters a
  slot without a bindu, stations and re-enters the starting slot backward. That re-entry is `next`, with
  `motion: 'retrograde'`.
- **Slots without a bindu are skipped** (AV1-SU-SKIP, AV1-MO-SKIP, AV1-VE-RETRO-SKIP). Those entries are crossings
  of E that do not qualify.
- **Sign boundary** (AV1-SU-SANKRANTI, AV1-ME-LOOP, AV1-VE-SIGN-RETRO). There is one entry, into slot 0 of the next
  sign (direct) or slot 7 of the previous one (retrograde).
- **Slow bracket next to a station** (T §3.5). A slot boundary within about 1e-8° of a station longitude changes
  class back and forth for seconds. The bisection on the grid sub-interval fixes the instant, so both sides list the
  same change.
- **Topocentric.** Positions and classes are topocentric. Stations and the motion predicate stay geocentric (T §2).
  Near a station a boundary inside the parallax wobble can be crossed several times. The wobble intervals of §2.4.1
  are split on the 22.5-min sub-grid, so every entry of a slot that the body stays in for more than 22.5 min is
  found, and the first is listed (AV1-VE-TOPO-GRAZE, AV1-TOPO-STATIONS). When a piece holds three crossings, the
  bisection lists one of them, at most 22.5 min after the first. Which one it lists depends on the grid, hence on
  `t₀`. Before fix round 1 this item claimed the answer moved with `t₀` "by at most the wobble span of T §3.1". That was
  false: a slot entered only inside the wobble could be skipped altogether, and the answer then came one loop later
  (76 days for the Venus vector).
- **Polar latitudes.** Only the topocentric parallax depends on the place. The Moon's topocentric speed bound
  (6.20–21.44 °/d) was measured up to 78.2° N (T §3.1). The parallax itself does not shrink with the latitude (the
  Moon's horizontal parallax is about 57′ everywhere). What bounds the topocentric speed is the diurnal rate of the
  parallax, which is proportional to the observer's distance from the Earth's axis (∝ ρ·cos φ′, φ′ the geocentric
  latitude) and so shrinks as the latitude grows. So the speed bound, and with it the grid bound, hold at every
  latitude. The geocentric search does not read the place. Changed in fix round 3: this item said "the parallax
  shrinks as the latitude grows".
- **Unknown birth time:** refused (§2.1 item 2).
- **DST, clock changes, leap seconds:** none apply. The request and the result are JD UT. The chart's time
  resolution happens inside `computeChart`.
- **The ephemeris end.** `searchEnd = jdUtMax` when `t₀ + H_B` passes it. `next` may then be null (§2.3).
  `t₀ = jdUtMax` gives `searchEnd = t₀` and a null `next` with no ephemeris call.
- **A `t₀` exactly on a slot boundary.** The body is in the later slot (half-open). If the body moves forward, the
  next crossing is that slot's end. If it moves backward, it is the boundary at t₀ itself, crossed at some e > t₀ as
  soon as λ falls below it. That backward crossing is an entry into the earlier slot.
- **`bavVariant`.** The search reads the chart's prastāra, so all three variants work unchanged.

### 2.6 Derived properties (tested, §11)

1. `next` non-null ⇒ `t₀ < next.jdUt < searchEnd`, `P[B][next.lord][next.sign] = 1`,
   `next.lord = KAKSHYA_ORDER[next.slot]`, and `kakshyaOf(λ_B(next.jdUt))` is `{next.sign, next.slot}`. The class
   just before, `kc(λ_B(next.jdUt − 1 ms))`, is the neighbouring one on the `motion` side. This last check is only
   asserted outside slow and topocentric brackets (T §3.5).
2. `next` null ⇒ `searchEnd < t₀ + H_B` (clipped).
3. No qualifying entry is skipped (geocentric). A scan of `kc(λ_B)` over `(t₀, next.jdUt − 1 s)`, at steps in which
   B moves at most 0.11° (Su 0.1 d, Mo 1/144 d, Ma 0.1 d, Me 0.05 d, Ju 0.25 d, Ve 0.05 d, Sa 0.5 d, from T §3.1's
   speeds), finds no class change into a bindu slot. Such a scan misses a change only if the body crosses a boundary
   and comes back within one step. Under geocentric positions that needs a station less than 0.055° beyond the
   boundary, and the search lists that entry anyway, because its station splits the grid interval (§2.4). This is a
   test only.
4. The entry agrees with the ledger. Under geocentric settings, when `next` crosses a sign boundary (slot 0 entered
   directly, or slot 7 entered retrograde), it equals the ledger's sign crossing of B in a `transitLedger` window
   holding both instants, within 1 ms. The ledger's crossings may use its guided refine, which T §3.5 holds to 1 ms.
5. No qualifying entry is skipped (topocentric, at the stations where it can happen). For each station passage of
   AV1-TOPO-STATIONS (Lahiri) and of AV1-TOPO-USER (Mars and Saturn, each under its own USER ayanāṃśa), take the slot
   on the far side of the nearby boundary as the only bindu slot and `t₀ = s − 6 d`. Search at five observers: the
   equator at 0°, 90° E, 180° and 90° W, and 45° S 70° W, all at elevation 0. Scan `kc(λ_B)` at 5-min steps over
   `[t₀, s + 6 d]` and bisect each change to 1 ms. Then `next` lies no later than the first scanned entry into that
   slot whose stay there lasts at least δ (§2.4.1). The class at `next` is that slot. This is a test only.
   - No Lahiri station of Mars or Saturn in 1800–2399 lies within its amplitude of a boundary (§10.1), so
     AV1-TOPO-STATIONS alone never reaches their wobble branch. The ayanāṃśa does not enter §2.4.1's rule, so
     AV1-TOPO-USER moves a boundary into the wobble instead. For those passages the test also checks the scan against
     the fixture's SWE entries (5 s) and their `gridMisses` flags. At each passage the search's own entry, at some
     observer, lies in a grid interval whose two ends are both outside the slot, so only the sub-grid finds it.
6. The observer (§2.2; Port-C wave 3). Under topocentric positions, `nextKakshyaBindu` with an `observer` equals
   `nextKakshyaBinduFor` on the natal chart's prastāra and settings with `placeGeo(observer)`, and with none (absent or
   null) the same with `placeGeo(input.place)`. Under geocentric positions the answer is the same with any valid
   observer and with none.

---

## 3. AV2: the śodhana trace (`AshtakavargaResult.shodhanaTrace`)

### 3.1 The record (normative)

```
shodhanaTrace: Record<T ∈ SEVEN, TraceRecord[12]>        // keys in SEVEN order; records in sign order 0…11
TraceRecord = { sign: s,
                trikona:     { branch: TrikonaBranch,     before: bav[T][s],     after: trikona[T][s] },
                ekadhipatya: { branch: EkadhipatyaBranch, before: trikona[T][s], after: ekadhipatya[T][s],
                               nodes?: NodeAlternative } }                     // nodes: §3.4 (§14 item 1)
```

- `bav`, `trikona` and `ekadhipatya` are the result's own rows (S §A3–§A5), under the chart's settings. So every
  `before` and `after` is the shipped number, by construction (§8: one code path).
- The field is present on every chart with a known birth time and absent under an unknown one (§3.5). `chart.ts`
  asks for it with `{ trace: input.timeKnown !== false }` (§14 item 2, applied by INT in fix round 3).
- **Acceptance (fix round 3).** §14 items 1 and 2 have landed, with IR-AV's follow-up: the result keeps §3.4's
  `nodes` member; the presence tests of §11 (a known-time chart, with and without sensitivity and under BT6's
  `trialOffsetMs`, carries the trace of its own rows and signs, `nodes` included); and the dump reading every column
  from the chart's own field (§9). Changed in fix round 3: this item said that no computed chart carried the field.

### 3.2 Trikoṇa branches (S §A4; BPHS 67)

The trine of s is `{g, g + 4, g + 8}` with `g = s mod 4`. Let `v` be its three raw values, `bav[T][g]`,
`bav[T][g+4]` and `bav[T][g+8]`, and `z` the number of zeros among them. All three signs of a trine carry the same
branch.

| Branch | Condition | Effect on the three values |
|---|---|---|
| `twoZerosToZero` | z = 2 and `trikona.twoZerosRule = 'zeroThird'` | all three → 0 |
| `twoZerosKept` | z = 2 and `twoZerosRule = 'noChange'` | unchanged |
| `zero` | z = 1 or z = 3 | unchanged |
| `allEqual` | z = 0 and `v[0] = v[1] = v[2]` | all three → 0 |
| `subtractSmallest` | z = 0, not all equal | each − min(v) |

### 3.3 Ekādhipatya branches (S §A5; BPHS 68)

The pairs are `(0, 7)`, `(1, 6)`, `(2, 5)`, `(8, 11)` and `(9, 10)` (`EKADHIPATYA_PAIRS`). `r` is the row after
trikoṇa, and `occ` is `occupiedSigns(signs, ekadhipatya.occupants)` (S §A5). For s ∈ {3, 4}, Karka and Siṃha, the
branch is `oneLord`, and `after = before`. Otherwise let `(a, b)` be the pair holding s:

| Branch | Condition (checked in this order) | On which sign | Effect |
|---|---|---|---|
| `zero` | `r[a] = 0` or `r[b] = 0` | both | unchanged |
| `bothOccupied` | `occ[a]` and `occ[b]` | both | unchanged |
| `bothEmptyEqual` | neither occupied, `r[a] = r[b]` | both | both → 0 |
| `bothEmptyUnequal` | neither occupied, `r[a] ≠ r[b]` | both | both → min |
| `occupiedKept` | exactly one occupied | the occupied sign o | unchanged |
| `emptySmaller` | exactly one occupied, `r[e] < r[o]` | the empty sign e | → 0 |
| `emptyEqualToZero` | exactly one occupied, `r[e] = r[o]`, `equalOneOccupied = 'emptyToZero'` | e | → 0 (the S §A5 convention: the outlined `conv` chip of INSTRUMENTS T1-05) |
| `emptyEqualKept` | exactly one occupied, `r[e] = r[o]`, `equalOneOccupied = 'noChange'` | e | unchanged |
| `emptyGreaterMadeEqual` | exactly one occupied, `r[e] > r[o]`, `emptyGreaterRule = 'makeEqual'` | e | → `r[o]` |
| `emptyGreaterReduced` | exactly one occupied, `r[e] > r[o]`, `emptyGreaterRule = 'subtractOccupied'` | e | → `r[e] − r[o]` |

The branch names state the rule taken, not whether a number moved. For example, `bothEmptyUnequal` leaves the smaller
sign's number as it was.

### 3.4 The nodes as occupants (normative; carried in the result since fix round 3, §14 item 1)

Under `occupants` `planetsLagnaNodes` or `planetsNodes`, Rāhu and Ketu count as occupants. S §A5 marks this
UNVERIFIED: PVR's charts do not discriminate it. INSTRUMENTS T1-05 asks the Śodhana readout to flag a node "where
that changes a pair", with the result without the nodes in the title. So:

```
nodeFree(occupants) = { planetsLagnaNodes: 'planetsLagna', planetsNodes: 'planetsOnly' }[occupants]   // else none
occ′ = occupiedSigns(signs, nodeFree(occupants))
for each pair (a, b): recompute the §3.3 branches and values of a and b on the same r with occ′
    if, on a or on b, the branch or the after value differs:
        on both records a and b:  ekadhipatya.nodes = { counted: the nodes (Ra, then Ke) whose sign is a or b,
                                                        branch: this sign's branch under occ′,
                                                        after:  this sign's value under occ′ }
```

- The member is absent everywhere else. That covers Karka and Siṃha, pairs the nodes do not change, and every pair
  under `planetsLagna` or `planetsOnly`.
- **Properties.**
  - `counted` has exactly one member. Rāhu and Ketu are 6 signs apart, and no pair is: the pairs are 7, 5, 3, 3 and
    1 signs apart.
  - The node in `counted` stands in a sign that no other counted occupant holds, because only such a sign changes
    occupancy.
  - The pair's own branch and values are always those of the setting in force.
- The condition is the prototype's (PROTO `shod_trace`: a pair is flagged when its rule or its values differ). A
  pair whose numbers agree both ways but whose rule differs is still flagged, because the reasoning shown changed.

### 3.5 Unknown birth time

`shodhanaTrace` is absent when `input.timeKnown === false`. [IMPL; §12 Q6]
- The Lagna is undetermined over the birth date, so the raw BAV of nearly every sign varies: the As contributor puts
  its bindus in different signs.
- The trikoṇa and ekādhipatya rows are then keyed per value by the state walk (UT-7.2). A trace at the working moment
  would be a single reading of facts that vary, which W14 forbids showing as known.
- The prototype makes the same choice (PROTO: "Śodhana needs whole rows, so trikoṇa and ekādhipatya are null under
  unknown time").

`bavOffsets` and `kakshyaSource` do not depend on time and are present on unknown-time charts too, and so is
`bavOffsetsHold` (§4), which reads the working moment's prastāra.

### 3.6 Derived properties and edge cases (tested, §11)

1. `trikona.before = bav[T][s]`, `trikona.after = trikona[T][s]`, `ekadhipatya.before = trikona.after` and
   `ekadhipatya.after = ekadhipatya[T][s]` for all 84 records.
2. Each branch's effect is its table row's. This is checked from the record alone, as PROTO's `tri_ok` and `ek_ok`
   do:
   - `subtractSmallest`: z = 0, at least one `after` is 0, and the three differences are equal;
   - `allEqual`: equal non-zero `before`, all `after` 0;
   - `zero`: z ∈ {1, 3}, `after = before`;
   - `twoZerosKept`: z = 2, the setting is `noChange`, `after = before`;
   - `twoZerosToZero`: z = 2, the setting is `zeroThird`, all `after` 0;
   - the ekādhipatya rows likewise against the pair, `occ` and the two settings.
3. The branches are consistent across a group. All signs of a trine carry one branch. The two signs of a pair carry
   one branch among `zero`, `bothOccupied`, `bothEmptyEqual` and `bothEmptyUnequal`, or else exactly one carries
   `occupiedKept` and the other one of the five `empty*` branches.
4. **Edge cases:**
   - all three trine values zero (`zero`, z = 3);
   - two zeros under both `twoZerosRule` values;
   - equal values in a trine;
   - a pair with a zero;
   - Karka and Siṃha;
   - each ekādhipatya setting value;
   - a node alone in a sign of a pair (§3.4);
   - `bphsLiteralText` (Ju total 54; the trace is unchanged in form).

### 3.7 The prototype's ids (PROTO) and these

The prototype records per trine and per pair. IC's type is per sign, so the occupied and empty signs of a pair need
names of their own:

| PROTO trine `r` | AV2 | PROTO pair `r` | AV2 (per sign) |
|---|---|---|---|
| `sub` | `subtractSmallest` | `zero` | `zero` (both) |
| `eq0` | `allEqual` | `both` | `bothOccupied` (both) |
| `zero` | `zero` | `noneEq` / `none` | `bothEmptyEqual` / `bothEmptyUnequal` (both) |
| `z2keep` | `twoZerosKept` | `less` | `occupiedKept` + `emptySmaller` |
| `z2zero` | `twoZerosToZero` | `eq1` | `occupiedKept` + `emptyEqualToZero` or `emptyEqualKept` |
| — (no record) | — | `greater` | `occupiedKept` + `emptyGreaterMadeEqual` or `emptyGreaterReduced` |
| — | — | (Karka, Siṃha: no record) | `oneLord` |

PROTO's `alt {r, a, emp}` and `nodes` are §3.4's `nodes` member, given per sign.

---

## 4. AV3: the BAV offsets (`AshtakavargaResult.bavOffsets`)

```
bavOffsets = { variant: settings.strength.ashtakavarga.bavVariant,
               table: { T ∈ SEVEN: { C ∈ CONTRIB: houses } } }       // key orders as listed
houses     = the houses n ∈ 1…12, ascending, no repeats, for which contributor C gives target T a bindu,
             counted inclusively from C's sign (S §0: the n-th from X is (s_X + n − 1) mod 12)
```

- The table is the one in force: S §A1 for `bphs`; the four cells of S §A2.1 for `varahamihira`; S §A2.2's literal
  readings for `bphsLiteralText`. The latter takes Me←Su without 5, Me←Sa with 5, and Ju←Ju without 1 and 4.
- **Identity (normative, tested on both sides).** For every T, C and s:
  `prastara[T][C][s] = 1 ⇔ ((s − sign_C) mod 12) + 1 ∈ table[T][C]`. Here `sign_C` is the chart's D1 sign of C (the
  Lagna's for `As`; the working moment's under an unknown time). It holds under all three variants.
- **Counts.** `Σ_C |table[T][C]| = expectedTotals.bav[T]`: 48 49 39 54 56 52 39, or Ju 54 under
  `bphsLiteralText`.
- **Present on every chart** (known or unknown time). It is a constant of the variant.
- Edge cases:
  - `varahamihira` swaps exactly four cells (Mo←Mo, Mo←Ma, Mo←Ju, Ve←Ma) and keeps every count;
  - `bphsLiteralText` changes three cells and Jupiter's count;
  - contributor `As` is keyed `As`, never `La`.

### 4.1 The flag `bavOffsetsHold` (normative; ruling C92, Port-C wave 4)

The result states whether the identity above holds on it. The renderer reads this one engine field where it compared
two (S10's `stampHolds`, D24): the Kakṣyā Field offers its Stamp iff the flag is true (IN-kakshya §16).

```
bavOffsetsHold = for every T ∈ SEVEN and every C ∈ CONTRIB:
                   table[T][C] is a list of integers in 1…12, strictly ascending, and
                   for every s ∈ 0…11:  prastara[T][C][s] = (((s − sign_C) mod 12) + 1 ∈ table[T][C] ? 1 : 0)
```

- `table` and `prastara` are the result's own `bavOffsets.table` and `prastara`, as returned. `sign_C` is the sign
  that `computeAshtakavarga` was given for C: the chart's D1 sign of C (the Lagna's for `As`), the working moment's
  under an unknown time. `mod` is the non-negative remainder, so `((s − sign_C) mod 12) + 1` is GO6's inclusive count
  `houseFrom(s, sign_C)` (IR-SKY §5.1), which the engine calls (§8; IR-SKY R34). The comparison is exact: a cell other
  than 0 or 1, or a missing list for some T and C, makes the flag false.
- **Present wherever `bavOffsets` is**, on every chart, known or unknown time, under all three variants.
- **Its value.** On every result this engine returns the flag is true: the prastāra is the table in force turned by
  each contributor's sign (S §A3), and `bavOffsets` is a copy of that table. It is still computed from the two fields
  as returned (`bavOffsetsHoldOf`, §8), never set to a constant, so any disagreement between them, or with the signs,
  makes it false. The tests (§11) show both values of `bavOffsetsHoldOf`, true on each result's own fields and false
  for each fault planted in them, and the field true on every result and equal to `bavOffsetsHoldOf` on that result's
  fields. No test can show the field false or tell it from a constant: the engine has no input whose two fields
  disagree, and the oracle's flag is true on every case too (§9). That the field is the rule's value
  rests on the code (§8: `computeAshtakavarga` passes its own `prastara`, `bavOffsets.table` and signs). Changed in
  Port-C wave 4, fix round 2: this bullet said "The tests show both values", which read as if a result's field were
  shown false.
- **Under an unknown time** it covers every contributor at the working moment, those whose sign the day moves
  included. The Stamp turns only the others (IN-kakshya §16), so the flag covers more than the Stamp draws, and its
  being true implies S10's former check, which skipped them (§12 Q13).
- **Not an unknown-time key.** It is not one of §6.1's `ashtakavarga.*` keys, and the state walk lists no key for it.
- **The cross-check** compares it as `bav_offsets_hold` in `av-trace-ext` (§9), from the Port-C close-out, in which
  the oracle twin computes it and IR-AV's dump emits it (§14 item 18).

---

## 5. AV4: the kakṣyā citation (`AshtakavargaResult.kakshyaSource`)

```
kakshyaSource = 'Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31'          // U+2013 in "16–19"; present on every chart
```

- The string is the renderer's `RULE_SOURCE` at IR-AV's landing (`src/renderer/src/instruments/kakshya/Kakshya.tsx`),
  letter for letter. It names the texts that define the division and its order (§0 PD, SS; T §6.1). S10 then swaps the
  constant for the engine's string with no visible change (IN-kakshya §8).
- The engine's tests pin the string with the AV4-SRC vector only. They do not read the renderer's source, which S10
  owns and changes. S10's T-EQ test checks that the rule line shows `chart.ashtakavarga.kakshyaSource` (§14 item 8(d)).
- It names the classical sources, not a spec section or a translation (§12 Q9). [IMPL]

---

## 6. AV6: the per-contributor and per-cell unknown-time keys (`ashtakavarga.prastara.<C>`, `ashtakavarga.prastara.<P>.<C>.<s>`)

### 6.1 The rule (normative; shipped, unchanged)

The rule is UT-7.2's `ashtakavarga.*` row with the state walk of UT-7.1(d). For each contributor C in CONTRIB:
- a state is a piece `[ta, tb)` of the window together with one sign L that the Lagna takes on that piece (UT-7.1(d)
  calls the set of those signs the piece's Λ);
- `computeAshtakavarga` runs with the state's D1 signs and L as the Lagna's sign;
- the key `ashtakavarga.prastara.<C>` takes on each state the value `[P[T][C] for T in SEVEN]`, the 7 × 12 column;
- the key is listed iff the values over all states are more than one.

Elsewhere in this file (§6.3 item 2, §6.4, §6.5 and §10.5) Λ names the window-wide set: the signs the Lagna takes over
the whole window, the union of the pieces' Λ. Changed in Port-C fix round 5: the first bullet paired each piece with
"each sign L of Λ", the window-wide set. UT-7.1(d) and the code (`lagnaSignsOver(f, 'D1', st.ta, st.tb)` in
`d1StateKeys`) pair a piece only with the signs the Lagna takes on it. For the `prastara.<C>` keys and the cell keys
of §6.5 both readings list the same keys, since each key reads one contributor's sign. For the BAV, SAV, śodhana and
pinda keys, which read all the signs together, only the per-piece reading is UT's.

The record key `ashtakavarga` is listed iff some `ashtakavarga.*` key is: a `prastara.<C>` key, or, under the
occupants `planetsLagnaNodes` or `planetsNodes`, an ekādhipatya or pinda key moved by a node's change of sign.
- The BAV, the SAV and the trikoṇa rows read only the columns.
- The ekādhipatya rows also read the occupied signs (S §A5), and the pindas read the ekādhipatya rows (S §A6). Under
  those two settings Rāhu and Ketu are occupants, and no column carries their signs.
- So a window in which a node changes sign and no contributor does lists `ashtakavarga.ekadhipatya.*` keys and the
  record key with no `prastara.<C>` key, when the node's move changes a pair. In such a window the Lagna also stays
  in one sign, so the window is no longer than the Lagna's longest stay in one sign, at most 13.8 h (§6.3 item 2).
  Only two kinds of window UT-3 accepts are that short, both under the default `lmtPolicy` (§6.3 item 2): the dates
  on either side of a date-line jump of UT-4.1, and the day an LMT line ends at a birthplace far west of its zone's
  meridian. Of the dates beside a date-line jump, the one whose noon the clock skipped is seconds long near the zone's
  meridian and up to 12 h far west of it; the date before the jump and, west of a cutoff, the date after it keep
  their noon and last at least 12 h. In the windows measured here (§6.3 item 2, §6.4) the Lagna changes sign or the
  nodes keep theirs, so none of them shows the case. Changed in Port-C fix round 2: this bullet said that `As` is
  listed in every window UT-3 accepts other than the date-line slivers, which the LMT-era windows contradict. Changed
  in Port-C fix round 4: it named the first kind "a date-line sliver", which leaves out the hours-long date-line days
  and the dates that keep their noon beside the jump.
- Under `planetsLagna` and `planetsOnly` the record key is listed iff some `prastara.<C>` key is.
- When `As` is listed, the BAV and SAV take the Lagna's points.
- In a window where no column varies and no node changes sign, no key of the family is listed (AV6-GUAM, §6.3 item 2).

This is the code of `unknownTime.ts` (`d1StateKeys`, the `kv.add('ashtakavarga.prastara.' + C, …)` line and the
`out.some(…)` line after the walk) and `unknown_time.py` (the same key, `La` written `As`). Ruling C9 keeps each
contributor's distinct columns beside that line, reads the cell keys of §6.5 from them after the walk, and changes
nothing of this rule (§14 item 6). Changed in fix round 1: this paragraph said the record key "stays listed", which the
date-line slivers contradict. Changed in fix round 2: it said the record key is listed iff some `prastara.<C>` key is,
which the nodes as occupants contradict.

### 6.2 Lemma: a contributor's column names its sign (derived, from the tables alone)

Fix a contributor C and a variant. Rotating every row `P[T][C]` by `d ∈ {1, …, 11}` signs changes the 7 × 12
column. Equivalently, for each d some target T has `table[T][C] + d ≢ table[T][C] (mod 12)` as sets.

Checked by enumeration for all 8 contributors under all 3 variants, 8 × 3 × 11 cases, all true.

A single row can be invariant under a rotation:
- Sa←Ju = {5, 6, 11, 12} has period 6 in all three variants;
- Ve←Ma = {3, 5, 6, 9, 11, 12} has period 6 under `varahamihira`.

The seven rows together never are.

### 6.3 Consequences (the IC §4 claims; tested)

1. **A graha C (Su–Sa) is listed exactly when its D1 sign takes more than one value over the window.** By the lemma,
   two states with C in different signs give different columns. Two states with C in the same sign give the same
   column, since it reads only C's sign. UT's `bodies.<C>.sign` lists the same fact from C's arc (UT-7.1(a)) for Su
   and Ma–Sa, and from UT-5's `moonSigns` for the Moon (more than one entry, UT-7.2). So `prastara.<C>` is listed iff
   `bodies.<C>.sign` is, with two caveats. Both lie inside a numerical tolerance and are known limits (ruling C6).
   - **A station** (Su, Ma–Sa). The arc is closed and conservative at a station, while the state walk reads a Hermite
     interpolant (error about 4e-10°, UT-7.1(d)). So the two can differ only when a station's extreme longitude lies
     within that error of a sign boundary. In that case the prastāra key follows the state walk, which is normative
     here, and the sign key follows the arc. No such case occurs in the vectors or in the 30-s soundness sweep (§11).
   - **A Moon sign boundary less than 10 ms before U1.** UT-5 finds each boundary with panchanga §9.1's root finder,
     which returns an instant `e` at or after the true boundary and less than 10 ms after it, and `moonSigns` cuts a
     segment only where `e < U1` (UT §7: completeness fails within the 10 ms root tolerance of `U0` or `U1`). When
     the boundary lies less than 10 ms before U1, `e` can reach U1: `moonSigns` keeps one entry and
     `bodies.Mo.sign` is not listed, while the state walk sees the new sign on the last piece of the window and lists
     `prastara.Mo`. The converse cannot occur: a root `e < U1` has its boundary in `(U0, e]`, which the state walk
     sees. Near U0 the two agree, since UT-5 reads the Moon's sign at U0 exactly. Measured (`computeChart`, Port-C
     fix round 4; Asia/Kolkata in 1850, the LMT era, under the default `lmtPolicy`, latitude 22.57°, the longitude
     chosen to put U1 a time d after a sidereal Moon ingress): at the Kumbha → Mīna ingress of 1850-03-13 and the
     Meṣa → Vṛṣabha ingress of 1850-04-14, d = 0.5, 1, 2 and 5 ms list `prastara.Mo` without `bodies.Mo.sign`, and
     from d = 9 ms on both are listed; with U0 0.5 s or 2 ms before or after the ingress the two agree. The 1-ms and
     20-ms cases at the first ingress are asserted in `test/unknown-time/av6.test.ts`, and so is the absence of a
     Moon sign boundary in the last 10 ms of each of the 23 windows of §11, on which the iff is asserted.
   - Changed in Port-C fix round 4: this item said the Moon's key also comes from its arc, and named the station as
     the only caveat.
2. **The Lagna contributor `As` is listed iff Λ, the set of the Lagna's signs over the window, holds at least two
   signs** (by the lemma). That holds for every window longer than the Lagna's longest stay in one sidereal sign,
   which is at most 13.8 h at any latitude (derived below). UT-3 accepts shorter windows of two kinds, both under the
   default `lmtPolicy` (below). The first kind is a date beside a date-line jump (UT-4.1). The date whose noon the
   clock skipped runs from the jump to 24:00. Near the zone's meridian it is a sliver of seconds to minutes: 712 s at
   118° E (E15-V25), 139 s at Vigan (E15-V26) and 2 s at 144.74° E on Guam (E15-V28). Far west of it, it is hours
   long but shorter than 12 h (Asia/Manila 1844-12-31 at lon 0: 8.06 h). The date before the jump and, west of a
   cutoff, the date after it keep their noon, and can still be shorter than 13.8 h (Asia/Manila 1844-12-30 at lon
   −58°: 12.07 h; 1845-01-01 at lon −60°: 12.06 h). The second is the day an LMT line ends at a birthplace far west
   of its zone's meridian (below). In such a window `prastara.As` is listed only if a sign change of the Lagna falls
   inside it. When no graha and no node changes sign either, no `ashtakavarga` key is listed (AV6-GUAM: the Lagna
   stays in Vi; §6.1 for a node).
   - **The windows UT-3 accepts** (UT §3). What bounds `As` is the engine's window, `unknownTime.window` = `[U0, U1)`.
     Its clock is tzdata's offsets, except in two cases. In an LMT era under the default `core.time.lmtPolicy:
     'birthplaceLongitude'` it is the birthplace mean time 4λ, ± 24 h (astro-core §4.4 LM-4, LM-5). Inside an LM-10
     territory during its period it is the territory's legal time under either policy (owner ruling 3; UT §2's chart
     clock): Ireland under Europe/London from 1880-08-02 to 1916-10-01, and Alsace-Moselle from 1893-04-01 to
     1918-11-11. No such day is shorter than 23 h. Measured with `computeChart` at Belfast, Derry, Strasbourg and Metz
     under both policies, on the dates on either side of every change of that clock in the periods (Port-C fix round
     3): the shortest are the 23-h days on which summer time began, and the dates around the start and the end of the
     legal time are 23.41 h (Metz 1893-04-01) to 25 h (Alsace-Moselle 1918-11-11). A zone's first `-00` line ("local
     time unknown", offset 0) is read as an LMT line (LM-3 step 4), so there the default reads 4λ and `zoneLmt` reads
     0.
     - **Ordinary days** are 23–25 h. A change of 2 h gives 22 h and 26 h: for example, the St John's
       double-daylight days of 1988 are 22 h and 26 h (E15-V11), and Antarctica/Troll has a 22-h and a 26-h day
       every year since 2005 (2024-03-31 and 2024-10-27, read with Python `zoneinfo`).
     - **tzdata's shorter days** (Python `zoneinfo`, the system tzdata: every day of 1800–2399 shorter than 22 h
       that keeps the date sequence, found from the transitions whose forward jump exceeds 2 h; the length is the time
       from D 00:00 to D+1 00:00 on the zone clock). Asia/Yangon and Indian/Cocos (1942-05-01) and Pacific/Nauru
       (1945-09-08) have 21.5-h days. Antarctica/Casey, America/Danmarkshavn (1996-01-01) and Asia/Ust-Nera
       (1981-04-01) have 21-h days, Casey from 2009-10-18 on: eight days (2009-10-18, 2011-10-28, 2016-10-22,
       2018-10-07, 2019-10-04, 2020-10-04, 2021-10-03 and 2022-10-02) and none later through 2399, each followed by a
       27-h day when the clock went back (2010-03-05 to 2023-03-09). Mawson (1954-02-13) has an 18-h day, and Davis and
       Vostok have 17-h days (Davis 1957-01-13 and 1969-02-01, Vostok 1957-12-16 and 1994-11-01). Casey 1969-01-01 is
       16 h, and Antarctica/Macquarie 1899-11-01 and 1948-03-25 are 14 h. The shortest is Macquarie's 14 h. ICU's
       tzdata, which the engine reads, has the same offsets on the Antarctic days (read with `Intl.DateTimeFormat`,
       `timeZoneName: 'longOffset'`: Casey goes from +00:00 to +08:00, Macquarie to +10:00, Mawson to +06:00, Davis
       and Vostok to +07:00).
     - **The engine's windows on the days dated above** (`computeChart` with `timeKnown: false` at the zone.tab
       coordinates; asserted in `test/unknown-time/av6.test.ts` under both policies). Under `zoneLmt` they are the
       lengths above. Under the default, the five days that end a zone's first `-00` line read 4λ before the line's
       end, so the jump is the new offset less 4λ: Macquarie 1899-11-01 24.60 h, Casey 1969-01-01 23.37 h, Davis
       1957-01-13 22.20 h, Vostok 1957-12-16 24.13 h and Mawson 1954-02-13 22.19 h. The other days are outside an LMT
       era (a later `-00` line is not one, LM-3 step 4) and are the same under both policies: Macquarie 1948-03-25
       14.00 h, Davis 1969-02-01 and Vostok 1994-11-01 17 h, Casey's eight days from 2009-10-18 to 2022-10-02,
       Danmarkshavn 1996-01-01 and Ust-Nera 1981-04-01 21 h, Yangon and Cocos 1942-05-01 and Nauru 1945-09-08 21.5 h,
       Troll 2024-03-31 22 h and 2024-10-27 26 h, St John's 1988-04-03 22 h and 1988-10-30 26 h, and Casey's 27-h
       days at the ends of their range, 2010-03-05 and 2023-03-09. The engine lists `As` on every one of them, under
       both policies. Its shortest window among them is Macquarie 1948-03-25, 14.00 h, under both policies.

     A repeated date is about 48 h. All of these are longer than 13.8 h, under both policies.
     - **The day an LMT line ends, far from the zone's meridian** (the default only). The clock jumps from 4λ to the
       zone's next offset, so the day is 24 h less that jump. Near the zone's meridian that is minutes or seconds
       (E15-V13). West of it the day is shorter by hours. Example: Antarctica/South_Pole, a link to Pacific/Auckland,
       on 1868-11-01. New Zealand's LMT (+11:39:04) ended at 12:20:56 UT, and the clock went to +11:30. At lon 0 the
       clock reads UT, reaches the date's noon, and jumps to 23:50:56, so the window is 00:00–12:30 UT, 12.50 h. It
       is 13.17 h at lon 10°, 13.83 h at lon 20° and 12.15 h at lon −5.2°. Under `zoneLmt` the day is 24.15 h.
       - **How short** (derived from LM-4). LM-4 keeps the birthplace mean time `bLmt` within 12 h of the zone's
         offset, adding or subtracting 24 h. So the jump is at most 12 h plus the zone's own change to the next offset,
         and a day the jump does not leave is at least 12 h less that change. For New Zealand the change is −9 min 4 s,
         so the bound is 12 h 9 min 4 s = 12.15 h, approached as lon nears −5.23° from the east. From there west
         `bLmt` is 4λ + 24 h, the clock jumps back, and the window is long: 36.10 h at lon −6° (measured). A date the
         jump leaves is at least 12 h long if it reaches its noon, and UT-4.1 refuses it if it does not. At a
         date-line change the zone's own change is about a day, and this bound says nothing (next bullet).
       - **A date-line change** (UT-4.1; the default only). Asia/Manila's −15:56:08 LMT line (TZDB) ends at
         1844-12-31T15:56:08Z, and the zone goes to +8:03:52. For λ in (−59.03°, 120.97°) LM-4 reads 4λ − 24 h before
         the change and 4λ after it, so the clock jumps a whole day at 15:56:08 + 4λ. 1844-12-31 runs from the jump to
         24:00, 8:03:52 − 4λ: 712 s at 118° E (E15-V25), but 1 h 23 min 52 s at 100° E, 8.06 h at lon 0 and 11.93 h
         at lon −58°. Its noon was skipped, so such a date is shorter than 12 h. 1844-12-30 runs from 00:00 to the
         jump, 15:56:08 + 4λ: 12.07 h at lon −58°, and shorter than 13.8 h for λ in (−59.03°, −32.03°).
         - West of −59.03° LM-4 reads 4λ before the change and 4λ + 24 h after it, so the clock still jumps a whole
           day at 15:56:08 + 4λ, now before 12:00. It leaves 1844-12-31 before its noon, and UT-4.1 refuses that date.
           The date after the jump, 1845-01-01, runs from the jump to 24:00, again 8:03:52 − 4λ: 12.06 h at lon −60°,
           13.73 h at lon −85° and 20.06 h at lon −179.9°, shorter than 13.8 h for λ in (−86.03°, −59.03°). Its noon is
           kept, so it is neither a date whose noon the clock skipped nor the day an LMT line ends (that day is
           1844-12-31, refused).
         - Pacific/Guam, Pacific/Palau and Pacific/Kosrae changed sides of the date line on the same date (TZDB, each
           at its LMT midnight: −14:21 to +9:39, −15:02:04 to +8:57:56 and −13:08:04 to +10:51:56) and have the same
           shape: west of their cutoffs 1845-01-01 lasts the new offset less 4λ, 12.32 h at Guam (lon −40°), 13.63 h
           at Palau (lon −70°) and 12.87 h at Kosrae (lon −30°), and 1844-12-31 is refused.
         - Under `zoneLmt` 1844-12-31 has no instant (UT-3), and 1844-12-30 and 1845-01-01 last 24 h.
         - The two intervals are derived from the two lengths (15:56:08 + 4λ is 13.8 h at −32.03°, and 8:03:52 − 4λ
           at −86.03°) and measured on either side of each end: 1844-12-30 lasts 13.8022 h at −32° and 13.7956 h at
           −32.1°, and 1845-01-01 13.7978 h at −86° and 13.8044 h at −86.1°.
         - Measured (`computeChart`, Port-C fix rounds 3 and 4) and asserted in `test/unknown-time/av6.test.ts`, Manila
           at latitude 14.6°: the windows at 100° E, at lon 0 and at −58° (both dates), at −60° and at −85°, Guam's,
           Palau's and Kosrae's. On each the Lagna takes two signs and `prastara.As` is listed. The refusals of
           1844-12-31 at Manila (lon −60°) and at Guam (lon −40°) are asserted too.
       - Near the pole these windows can be shorter than the Lagna's stay in one sign (13.80 h at 84.09°). Measured
         (`computeChart`, Port-C fix round 2): `prastara.As` is listed at (−89.99°, 0°), (−84.09°, 10°) and
         (−89.99°, −5.2°), because each window contains a flip. The first two are asserted in
         `test/unknown-time/av6.test.ts`. An independent pyswisseph search on that date found no window with one Lagna
         sign: latitudes −84° to −90° in 0.1° steps, longitudes −5.2° to 20° in 0.5° steps, the Lagna every 60 s over
         `[00:00 − 4λ, 12:30 UT)`.

     Changed in fix round 3: this bullet gave only the zoneinfo lengths, as "the windows UT-3 accepts". Changed in
     Port-C fix round 2: it ascribed the engine's other lengths on five days to ICU's tzdata. ICU has zoneinfo's
     offsets there, and the difference is the LMT policy. It also said that only the date-line slivers are shorter
     than 13.8 h, and it gave St John's 1988 as the only 22-h and 26-h days and an incomplete list of the days shorter
     than 23 h. Changed in Port-C fix round 3: the window's clock left out LM-10's legal time; "Casey from 2009-10-18
     on" did not say which days; the date-line days were given only as slivers of seconds to minutes; and the
     engine's windows on Casey's later days and its two dated 27-h days, the 21.5-h days and Troll's days were said to
     be asserted but were not. Changed in Port-C fix round 4: the shorter windows were said to be of two kinds, "the
     date-line days of UT-4.1, whose noon the clock skipped" and the day an LMT line ends. That left out the dates
     beside a date-line jump that keep their noon: 1844-12-30 east of −59.03°, and 1845-01-01 west of it, at Manila
     and on Guam, Palau and Kosrae.
   - **Below the polar circle** (|φ| < 90° − ε ≈ 66.56°), the Lagna increases through every sign once per sidereal
     day. Its longest stay in one sidereal sign grows with the latitude: 2.16 h at the equator, 3.25 h at 60°,
     4.13 h at 66.45° and 4.25 h at 66.545°, just below the circle (ε = 23.45°).
   - **Beyond the polar circle**, the Lagna flips twice per sidereal day (UT-7.1(d)), at the ARMC θ with
     `sin θ = −k`, `k = cot φ · cot ε`. Each flip jumps it by exactly 180°, into a different sign, so a stay ends at
     the next flip at the latest. The two gaps between flips are `(180° ∓ 2·asin k) / 360°` of a sidereal day.
     Towards the pole the Lagna hardly moves between flips (at the pole the horizon is the equator, and it meets the
     ecliptic at the equinoxes). So a whole long gap can lie inside one sign. The longest stay is 13.80 h, at 84.09°.
     That is the lowest latitude at which the Lagna's travel over the long gap fits in a 30° arc, and the long gap
     there is 13.80 h. The longest stay is 5.77 h at 70°, 8.45 h at 80°, 13.51 h at 85° and 12.04 h at 89.75°.
   - **Derived:** SE's ascendant (`swe.houses_armc`, whole sign, the Asc routine of `houses_ex2`, flips included), at
     ARMC steps of 0.05° (12 s of time) over two turns, with ε = 23.43° and 23.45°. Latitudes ran from 0° to 89.95° in
     0.05° steps, and from 83.900° to 84.300° in 0.005° steps, in both hemispheres, and at 66.48°, 66.52°, 66.54° and
     66.545° next to the polar circle. For each latitude the result is the longest stretch without a flip in which the
     tropical ascendant stays within some 30° arc. That is the longest stay in one sign under the most unfavourable
     ayanāṃśa, so it bounds every ayanāṃśa.
   - Changed in fix round 1. This item said "`As` is always listed", on the premise that every UT-3 window is at least
     22 h long. The date-line slivers and the 14-h to 21-h days disprove the premise. The engine's rule (§6.1, listed
     iff the values are more than one) was right throughout, and only the claimed consequence was wrong.

### 6.4 Edge cases

- **Polar day** (Tromsø 2026-07-21). Λ misses Ge and Sg. `prastara.As` is still listed, and the Moon (Vi → Li at
  04:24:43.0 CEST, §10.5) adds `prastara.Mo`. Changed in Port-C fix round 6: the time read 04:24:43, which was the
  UT1 Julian date read as a clock (§10.5).
- **A clock-change day of unusual length**: an engine window of 14 h to 22 h (Macquarie 1948-03-25 14 h, Davis
  1969-02-01 and Vostok 1994-11-01 17 h, Casey 2009-10-18 21 h, St John's 1988-04-03 22 h, E15-V11), or of 26 h or
  27 h (St John's 1988-10-30, Casey 2010-03-05). On the days that end a zone's first `-00` line the length depends
  on `lmtPolicy` (Casey 1969-01-01: 16 h under `zoneLmt`, 23.37 h under the default; §6.3 item 2 gives both). The
  lists follow the window. Each of these windows is longer than the Lagna's longest stay in one sign, so `As` is
  listed (§6.3 item 2).
- **The day an LMT line ends, far west of the zone's meridian** (the default `lmtPolicy`; §6.3 item 2). The window
  can be shorter than 13.8 h without a date-line jump: Antarctica/South_Pole 1868-11-01 at lon 0, 12.50 h.
  `prastara.As` is listed only if the Lagna changes sign inside it; in the measured cases it does.
- **A date-line day** (UT-4.1; E15-V25, V26, V28; the default `lmtPolicy`, §6.3 item 2). The date whose noon the
  clock skipped lasts seconds to minutes near the zone's meridian, and hours far west of it, but less than 12 h
  (Asia/Manila 1844-12-31 at lon 0: 8.06 h, measured). The date before the jump and, west of −59.03° at Manila, the
  date after it keep their noon and last at least 12 h, which can still be shorter than 13.8 h (1844-12-30 at lon
  −58°: 12.07 h; 1845-01-01 at lon −60°: 12.06 h and at lon −85°: 13.73 h; up to 20.06 h at lon −179.9°).
  `prastara.As` is listed only if the Lagna changes sign inside the window; in the measured cases it does. On Guam
  1844-12-31 (2 s) nothing changes sign, so no `ashtakavarga` key is listed, not even the record key (AV6-GUAM). The
  Lagna's degree still varies, so `lagna` is listed. A sliver in which only a node changes sign would list
  ekādhipatya and pinda keys and the record key under `planetsLagnaNodes` or `planetsNodes`, with no `prastara.<C>`
  key (§6.1). None of the three slivers has one: all fall on 1844-12-31, when Rāhu stood at 221.2° (mean node; 222.5°
  true), more than 11° inside Vṛścika (derived, SWE, Lahiri, at each window's two ends).
- **A repeated date** (about 48 h, UT §3). The Moon may change sign twice in the window, which is still one key.
- **A retrograde graha** that re-enters its sign in the window (an arc with a station) is listed: two signs occur.
- **`varahamihira` and `bphsLiteralText`:** the lemma holds under each.
- **Known birth time:** no key (`indeterminate` is empty of them).

### 6.5 Per cell (ruling C9; normative, Port-C)

A contributor's key says only that some of its 84 cells move. A cell the tables fix for the whole day is then drawn
open with the rest (IN-kakshya §9: on AV6-CHN16, 34 of the Moon's 84 slots are fixed and 12 of them hold a point all
day). Ruling C9 lists each cell by its own key (W8, W14).

**The rule.** In the state walk of §6.1, on each state (a piece `[ta, tb)` and a sign L that the Lagna takes on that
piece, with the state's D1 signs and L as the Lagna's sign), for each target T in SEVEN, each contributor C in CONTRIB
and each sign s in 0–11:
- the key `ashtakavarga.prastara.<T>.<C>.<s>` takes the value `P[T][C][s]`, 0 or 1 (§1);
- the key is listed iff it takes both values over the states.

The key is the ruling's `ashtakavarga.prastara.<P>.<C>.<s>`, with P the target:
- `<T>` is one of `Su Mo Ma Me Ju Ve Sa`;
- `<C>` is one of `Su Mo Ma Me Ju Ve Sa As` (the oracle's `La` is written `As`);
- `<s>` is the sign index in decimal, 0 to 11, without padding, as in `prastara[T][C][s]`.

For example, `ashtakavarga.prastara.Su.Mo.8` is the Moon's bindu in the Sun's prastāra in Dhanu. There are at most
7 × 8 × 12 = 672 such keys. Under a known birth time there are none.

**The per-contributor key stays.** It is the union of its contributor's cells: `ashtakavarga.prastara.<C>` is listed
iff some `ashtakavarga.prastara.<T>.<C>.<s>` is. The column of §6.1 is the tuple of its 84 cells, so two states give
different columns iff some cell differs between them. The record key `ashtakavarga` keeps §6.1's rule: a cell key is
listed only together with its contributor's key, so the cell keys never decide whether the record key is listed.

**A cell from the signs** (derived from strength §A3). Let C stand in sign σ, and let `H[T][C]` be the houses of the
table in force (strength §A1, §A2: the `bavVariant`'s, as `bavOffsets` gives them, §4). Then `P[T][C][s] = 1` iff
`((s − σ) mod 12) + 1 ∈ H[T][C]`. Let Σ_C be the set of signs C takes over the states: for a graha, the D1 signs of
its state walk (§6.3 item 1); for `As`, Λ (the window-wide set, §6.1). Then the cell (T, C, s) is listed iff the
houses `((s − σ) mod 12) + 1` for σ in Σ_C include both a house of `H[T][C]` and a house outside it.

**Consequences** (tested, §11):
1. **A graha in two adjacent signs** (one ingress, either way). Row T lists exactly the cells where one sign's house
   lies in `H[T][C]` and the other's does not. As s runs over the 12 signs, the house from one sign is 1 to 12 and
   the house from the other is the one before it, around the circle (12 before 1). So the row lists 2 × runs(H[T][C])
   cells, where runs(H) is the number of maximal runs of consecutive houses of H read around the circle. Every row of
   the three variants has 3 to 9 houses, so it is never empty or full and the count is never 0. Under `bphs` the
   Moon's rows give runs 3, 4, 3, 5, 5, 2, 3 (targets Su–Sa): 50 cells listed and 34 fixed, 12 of them a point all
   day (AV6-CHN16, AV6-DEL, AV6-TRO). Saturn's rows give runs 3, 3, 3, 3, 3, 2, 3: 40 cells listed and 44 fixed, 22
   of them a point all day (AV6-CHN15). Example: on AV6-CHN16 the Moon is in Aq (10) or Pi (11), and `H[Su][Mo]` is
   {3, 6, 10, 11}. Dhanu (8) is the 11th house from Aq and the 10th from Pi, so `ashtakavarga.prastara.Su.Mo.8` holds
   a point all day and is not listed.
2. **The Lagna.** The cell (T, As, s) is fixed iff the houses `((s − σ) mod 12) + 1` for σ in Λ lie all inside
   `H[T][As]` or all outside it. Each row has 3 to 9 houses, and Λ gives one house per sign in it, so a Λ of 10 signs
   or more lists all 84 cells. That holds on AV6-REF, CHN15, CHN16 and DEL (Λ all 12 signs) and on AV6-TRO (Λ of 10
   signs, no Ge or Sg). A Λ of two adjacent signs lists 2 × runs(H[T][As]) cells per row. Under `bphs` the runs are
   3, 3, 4, 5, 3, 3, 4, so 50 cells are listed.
3. **The caveats of §6.3 item 1 carry over.** A cell key follows the state walk, as `prastara.<C>` does. At a station
   whose extreme longitude lies within the interpolant's error of a sign boundary, or at a Moon sign boundary less than
   10 ms before U1, a cell can be listed while `bodies.<C>.sign` is not. The 1-ms case of §6.3 item 1 lists Moon cells
   together with `prastara.Mo`.
4. **Nothing else moves a cell.** A cell reads only its contributor's sign (strength §A3). So the nodes, which no
   column reads, move no cell, and the node exception of §6.1 is untouched.

Changed in Port-C (ruling C9): §6 listed contributors only. Changed in Port-C fix round 5: the rule paired a piece
with "a sign L of Λ", the window-wide set; the state is a piece and a sign the Lagna takes on it (§6.1).

---

## 7. Output (exact strings)

- AV1: `next.lord` ∈ {`Sa`, `Ju`, `Ma`, `Su`, `Ve`, `Me`, `Mo`, `As`}; `next.motion` ∈ {`direct`, `retrograde`}.
  `motion` is the side the slot was entered from, not the graha's vakra state (§2.2): under topocentric positions an
  entry inside the wobble can be `direct` while the graha is geocentrically retrograde. The messages of §2.1:
  - `nextKakshyaBindu: <body> has no aṣṭakavarga of its own`
  - `nextKakshyaBindu: the birth time is unknown`
  - `nextKakshyaBindu: jdUt must be a finite number`
  - `nextKakshyaBindu: jdUt is outside the ephemeris range`
  - `nextKakshyaBindu: the observer is not a valid place`
  - `The next-bindu search was cancelled`
  - the INTERNAL message `nextKakshyaBindu: <body> kakṣyā <from> → <to> between <a> and <b>: the step bounds of IR-AV
    §2.4 were violated`
- AV2 branch ids: the 5 of §3.2 and the 11 of §3.3 (`oneLord` included), exactly as written.
- AV3: `variant` ∈ {`bphs`, `varahamihira`, `bphsLiteralText`}; `bavOffsetsHold` a boolean (§4.1).
- AV4: the string of §5.
- The renderer's words for the branches (INSTRUMENTS T1-05 Derive: `Ge 3 → 0: empty, smaller` ⟨format⟩) are S10's.
  They are formatted from the ids and numbers. Nothing in the renderer decides a branch (D24).

Changed in Port-C wave 3, fix round 1: AV1's list carries §2.1 item 4's message, in §2.1's order. Changed in Port-C
wave 4: AV3's flag (ruling C92).

---

## 8. The seams and their cost

- **`src/engine/kakshyaNext.ts`** (owned by IR-AV):
  - `nextKakshyaBinduFor(body: SevenPlanetId, prastara: Readonly<Record<AvContributor, readonly number[]>>, jdUt:
    JdUt, settings: CalcSettings, geo: GeoPosition | null, opts: { signal?: CancelSignal } = {}): NextKakshyaBindu`
    is §2.2–§2.4 on a given prastāra. The tests feed it PVR Chart 6's rows (§10.1), and the dump feeds it the case
    chart's.
  - `nextKakshyaBinduOfChart(chart, body, jdUt, observer = null, opts)` is
    `nextKakshyaBinduFor(body, chart.ashtakavarga.prastara[body], jdUt, chart.settings, geo, opts)`, with
    `geo = placeGeo(observer ?? chart's place)` when `chart.settings.core.positions.topocentric`, else null (§2.2).
    With no observer this is the observer `transitLedgerForChart` takes for that chart. The request entry and the dump
    (§9, at the chart's place) both search through it.
  - `nextKakshyaBindu(req, opts)`, in this order:
    1. the checks of §2.1 items 1–4;
    2. `computeChart(req.input, req.settings, { sensitivity: false })`;
    3. `nextKakshyaBinduOfChart(chart, body, req.jdUt, req.observer ?? null, opts)`.

    Its parameter type is IC §4's `NextKakshyaBinduRequest`, which declares `observer?: Place | null` (§14 item 17).
    Changed in Port-C wave 3: the observer; fix round 2: `| null` (§2.1). Changed in Port-C wave 4: the type was
    `NextKakshyaBinduRequest & { observer?: Place | null }` until IC §4's type declared `observer`.
  - Constants: `NEXT_BINDU_HORIZON_DAYS` (H_B, §2.3), `KAKSHYA_GRID_DAYS` (h_B, §2.4), `PARALLAX_RATE_BOUND` (V_B,
    §2.4.1) and `WOBBLE_SUBGRID_DAYS` (δ, §2.4).
  - Imports:
    - `siderealPosition` from `ephemeris.ts` (the chart's position; a second geocentric call for the motion predicate
      under topocentric settings, as T §2);
    - `TransitError`, `CancelSignal`, `CANCEL_CHECK_EVALS`, `ONE_MS_DAYS` and `sampleGrid` from `transits.ts`;
    - `kakshyaOf` and `KAKSHYA_ORDER` from `@shared/astro/kakshya`.

    No transits file changes (§14 item 7).
- **`src/engine/ashtakavarga.ts`** (owned by IR-AV):
  - `computeAshtakavarga(signs, settings, warnings = [], opts: { trace?: boolean } = {})` always sets `bavOffsets`
    (a copy of `bavTable(variant)`, houses ascending), `bavOffsetsHold` and `kakshyaSource` (`KAKSHYA_SOURCE`). It
    sets `shodhanaTrace` iff `opts.trace`.
  - `bavOffsetsHoldOf(prastara, table, signs)` is §4.1's rule on a prastāra, a house table and the contributors'
    signs. `computeAshtakavarga` passes its own result's `prastara`, `bavOffsets.table` and the signs it was given;
    the tests pass faulty ones (§11). Added in Port-C wave 4 (ruling C92). It counts each house with GO6's
    `houseFrom(s, sign_C)` from `@shared/astro/houseFrom` (D24, INSTRUMENTS-PORT §5.4: one implementation). So a sign
    outside 0…11 throws `houseFrom`'s RangeError; `computeAshtakavarga` refuses such a sign before it calls the rule,
    so no result changes. Changed in Port-C wave 4, fix round 2 (IR-SKY R34, §14 item 19): the rule had its own copy
    of the count, `mod(s − sign_C, 12) + 1`, which read such a sign modulo 12.
  - The state walk calls it with no options, so it traces nothing. It still pays for `bavOffsets`, a copy of 56
    arrays: 1.5–2.5 µs a call, measured on loaded machines (fix round 3). The Chennai 1980-03-15 unknown-time chart
    calls `computeAshtakavarga` 30 times in all, so about 0.1 ms, against some 250 ms for the whole chart.
  - `chart.ts` passes `{ trace: input.timeKnown !== false }` (§14 item 2, applied by INT in fix round 3).
  - Changed in fix round 3: this item said that the state walk "pays nothing".
  - **One code path for rows and branches.** Per-group functions return each trine's and each pair's branch together
    with its values. `trikonaShodhana` and `ekadhipatyaShodhana` keep their signatures and return the values of those
    same functions, so a branch and its row cannot disagree. §3.4's alternative reruns the pair function with
    `occupiedSigns(signs, nodeFree(occupants))`.
  - The file's own `KAKSHYA_ORDER` constant, whose comment said "UNVERIFIED", was replaced by a re-export of the
    shared module's (T §6.1, D24), so there is one constant. The engine code does not read it. Once
    `test/transits/kakshya.test.ts` imported only the shared constant (§14 item 9, applied by INT), the re-export was
    removed (fix round 3). `src/shared/astro/kakshya.ts` is the only definition and the only source to import.
- **`src/engine/dumpExt/avTrace.ts`** (owned by IR-AV): `avTraceExtDump(ctx)` and the `DumpAvTraceExt` type (§9). Its
  header comment drops "AV6" (§9, §14 item 3).
- **Oracle `oracle/py/strength.py`** (IR-AV's +O). Written from this text only:
  - `bav_houses('bphsLiteralText')`, the S §A2.2 readings. It now raises only on an unknown name.
  - `bav_from_signs` checks the totals of the variant (Ju 54 and SAV 335 under `bphsLiteralText`) in place of the
    fixed 337. `bhava_links.py` keeps its own `bphs` call and is unaffected.
  - `shodhana_trace(signs, settings)`, with §3.2–§3.4's branches computed per group independently of
    `trikona_shodhana` and `ekadhipatya_shodhana`. The tests compare the two.
  - `bav_offsets(variant)` and `KAKSHYA_SOURCE`.
  - `next_kakshya_bindu(body, rows, jd_ut, settings, place)`: §2.4 on the full grid, with the bisection everywhere,
    `rows` in `CONTRIB` order. It may use `transits.grid` and `transits.refine`, which are T §3.2's sample set and
    T §3.5's reference bisection, and its own position track with the case settings.
  - `av_trace_ext(case)`, and `VARIANTS['av-trace-ext']` (§9).
- `src/engine/unknownTime.ts` and `oracle/py/unknown_time.py`: one targeted edit each, for ruling C9's cell keys
  (§6.5; §14 items 6 and 16). The per-contributor rule of §6.1 is unchanged. Changed in Port-C fix round 6: this
  bullet said "no change (§6.1)", which ruling C9 had made false.
- **Nothing in the renderer computes any of this** (D24). S10 formats the records.
- **Cost.** AV1 is one chart (about 10–15 ms, D36) and the search (§13). AV2 is 84 records per chart, under 1 µs a
  record, about 0.03–0.04 ms per chart (measured on a loaded machine), and about 11 KB of the chart's 444 KB. AV3 is one
  table copy of 56 arrays, and its flag (§4.1) 672 cell comparisons: `bavOffsetsHoldOf` takes about 10 µs a call
  (median of 9 rounds of 50 000 calls, 7.6–14.5 µs, against about 31 µs for the whole `computeAshtakavarga`; a
  rolldown bundle of the engine module run under Node, load average 13 on 11 cores, Port-C wave 4). The state walk
  pays it once a state, about 0.3 ms on the Chennai 1980-03-15 unknown-time chart's 30 calls, against some 250 ms.
  GO6's `houseFrom` (Port-C wave 4, fix round 2; §14 item 19) leaves the cost as it was: in one run, 9 rounds of
  50 000 calls each through Vite's module runner under Node at load average 8, the median was 14.0 µs a call with
  `houseFrom` and 14.1 µs with the former copy of the count, alternating in each round.
  AV4 is a constant. Changed in Port-C fix round 1: this bullet said "a few µs per record, well under 0.1 ms", which
  contradicts itself.

---

## 9. Cross-check section (the ARCHITECTURE text): `av-trace-ext`

`"av-trace-ext"` is an optional top-level key of each case object in the canonical dump (IC §13). It uses the case's
input, its fixed ΔT and its settings, and every case has a known time.
- TypeScript: `src/engine/dumpExt/avTrace.ts` `avTraceExtDump`, from `ctx.chart`. AV1 runs through
  `nextKakshyaBinduFor` with the chart's prastāra, `time.jdUt`, settings and observer. The trace rows, the nodes
  column included, are read from `chart.ashtakavarga.shodhanaTrace` (§14 items 1 and 2, fix round 3), and the dump
  throws when the chart lacks the field, which a case, always of known time, never does.
- Python: `oracle/py/strength.py` `av_trace_ext(case)`, from the oracle's own D1 signs, nodes, Lagna and positions.
  It reads nothing from the TypeScript side.

```
"av-trace-ext": {
  "next_bindu": { "<B>": { "search_end_jd": float,
                           "next": null | { "t_jd": float, "sign": int, "slot": int, "lord": str, "motion": str } },
                  … },                                   // B in SEVEN order; t₀ = the case's chart jd_ut
  "trace": { "<T>": [ [sign, tri_branch, tri_before, tri_after, eka_branch, eka_before, eka_after,
                       null | [ [counted…], node_free_branch, node_free_after ] ], … ×12 ], … },   // T in SEVEN order
  "bav_offsets": { "variant": str, "table": { "<T>": { "<C>": [houses…], … }, … } },     // CONTRIB order
  "bav_offsets_hold": bool,                                // §4.1 (ruling C92): "The flag" below
  "kakshya_source": str
}
```

- **Order.** Keys appear in exactly the order shown, and lists in the order of §3.1 and §4. Four key-order checks
  pin the five keys: the unit's and the canonical dump's in `test/strength/av-trace.test.ts`, `SECTION_KEYS` in
  `oracle/tests/test_av_trace.py`, and INT's `ORACLE_EXT_SECTION_KEYS['av-trace-ext']` in
  `test/integration/dump.test.ts` (the oracle's key order of every section; §14 item 18). Changed in the Port-C
  close-out: until then both twins emitted, and the checks pinned, the four keys without `bav_offsets_hold` (the
  flag, below).
- **The nodes column.** The last column is §3.4's member when present, else `null`.
- **The flag** `bav_offsets_hold` is the chart's `ashtakavarga.bavOffsetsHold` (§4.1, ruling C92); the dump throws
  when the chart lacks it, as it does for `bavOffsets`. The oracle computes it by §4.1's rule from its own prastāra
  rows, `bav_offsets(variant)` and D1 signs (`La` read as `As`). Both twins added the leaf in one barrier, the Port-C
  close-out (§14 item 18), because compare.py reports a key that one side lacks as missing, which would fail every
  case. Added to this text in Port-C wave 4; in that wave neither side emitted it, so the cross-check compared no
  flag and the TypeScript tests alone checked it (§11). The comparison is exact (a boolean). In the close-out's
  100-case cross-check (seed 4242, 2026-12-15) both sides carry the leaf in all 100 cases, `true` on both, with 0
  mismatches; with one case's TypeScript value set to `false`, compare.py reports
  `av-trace-ext.bav_offsets_hold: true vs false (exact)`, so the leaf is compared. Both twins' flags are
  true on every case (§4.1), so the comparison shows that each side's rule holds on its own fields, not that the two
  rules agree on a fault: the faults are each twin's own tests (§11).
- **Comparison.** There is no `TOLERANCE` hook: compare.py's defaults apply. Keys ending in `_jd` are compared at
  1e-5 d (0.864 s, inside INSTRUMENTS-PORT §5.3's "within 1 s"). Every other leaf is an integer, a string, a boolean
  or `null`, and is compared exactly.
  - Both sides bisect the returned crossing on the same piece, so their instants agree far inside 1e-5 d. The
    precedent is the ledger's 500-case cross-check, at most 1.1e-8 d (T §3.5).
  - A different slot, lord or motion is always reported.
- **Why AV6 is not repeated here.** `unknown-ext` (UT-12) already compares the `ashtakavarga.prastara.<C>` keys of
  every case's civil day treated as an unknown-time birth. The TypeScript `STATE_KEY` pattern admits
  `prastara\.\w\w`, and the oracle lists the keys without a family filter. A second unknown-time chart per case would
  add about 0.13 s per case on each side and compare nothing new (§12 Q10; §14 item 3).
  - The cell keys of §6.5 are compared the same way. The oracle lists them with the rest, and `STATE_KEY` admits
    `prastara\.\w\w\.\w\w\.\d+` (§14 item 16; both landed in Port-C wave 3, ruling C53). In that wave's
    100-case cross-check, `unknown-ext` and `av-trace-ext` have 0 mismatches, with 11 508 cell keys compared in 100 of
    100 cases. Before `STATE_KEY` landed, the TypeScript dump left the cell keys out while the oracle's listed them,
    and `unknown-ext.indeterminate_conditional` differed in 100 of 100 cases.
- **Cost of the section.** It is dominated by AV1, seven searches per case. The TypeScript side takes about 1 500
  evaluations at 5–9 µs, about 10 ms per case. The oracle takes about 30–50 ms per case in Python, so 500 cases add
  about 15–25 s to the oracle dump.
- **Variant sweep.** IR-AV's own new file `oracle/variants/avTrace.json` (`sections: ["av-trace-ext"]`), in
  `avastha.json`'s format. Its patches:
  - `strength.ashtakavarga.bavVariant` = `varahamihira`, `bphsLiteralText`;
  - `strength.ashtakavarga.trikona.twoZerosRule = 'zeroThird'`;
  - `strength.ashtakavarga.ekadhipatya.emptyGreaterRule = 'subtractOccupied'`;
  - `strength.ashtakavarga.ekadhipatya.equalOneOccupied = 'noChange'`;
  - `strength.ashtakavarga.ekadhipatya.occupants` = `planetsLagna`, `planetsNodes`, `planetsOnly`;
  - `core.nodes.type = 'true'`;
  - `core.positions.topocentric = true`;
  - `core.ayanamsa.mode = 'RAMAN'`. Every sidereal longitude is 1.446° greater than under the default LAHIRI. This
    moves AV1's crossings, and the natal signs and Lagna that lie near a sign boundary, so the prastāra and the
    trace (§1).

  `VARIANTS['av-trace-ext']` in `oracle/py/strength.py` declares exactly these leaves. Any other leaf nulls the
  section (PF §0.3). The ayanāṃśa's USER parameters (`core.ayanamsa.userT0JdTt`, `userAyanT0Deg`, `userAyanT0Kind`)
  are not declared, so a patch of them nulls the section.

---

## 10. External vectors (`test/fixtures/external/IR-AV.json`, written in the code step)

### 10.0 Method of the derived values

- **AV1 from PAC-NL26** (the E13A-X method, T §11.1):
  - the daily 0h TT nirayana longitudes of the body, unwrapped;
  - an 8-point Lagrange interpolant on the 8 rows nearest the instant;
  - the kakṣyā class scanned from t₀ (converted to TT with SWE's ΔT) in steps of 0.01 d (Moon 0.002 d);
  - each class change bisected 60 times on the interpolant;
  - the search stopped at the first change into a slot whose prastāra cell is 1.

  The instants are **TT**, and the test converts them to UT with the engine's ΔT, as E13A-X does. The prastāra is
  PVR Chart 6's, with contributor signs (0-based) Su 2, Mo 11, Ma 2, Me 2, Ju 4, Ve 0, Sa 4, As 5:
  - the Sun's and Mercury's prastāra are **printed** (S §A8.1, and reproduced by S §A3 here);
  - the others are derived from the published signs by S §A3.

  As a check only, the same boundary crossing found with `swe.calc` (TT, Lahiri) is given as "SWE − PAC". The
  tolerances are E13A-X's for crossings: 10 s for Su, Mo, Me and Ve, and 180 s for Sa.
- **AV1 with SWE** (AV1-BENCH-SA): §2.4 run in Python on `swe.calc_ut` (geocentric, `FLG_SIDEREAL | FLG_SPEED`),
  with the chart's signs from `swe.calc_ut` and `swe.houses_ex(…)[1][0]`. The instants are UT. The topocentric
  vectors (AV1-VE-TOPO-GRAZE, AV1-TOPO-STATIONS, AV1-TOPO-USER) use `swe.set_topo` and `FLG_TOPOCTR` and a 30-s scan
  instead of §2.4's grid, so they do not share §2.4's sampling.
- **AV2 and AV3**: the rules of §3 and §4 applied by hand-written Python to published sign placements and published
  BAV rows. Each derived trace reproduces the published after-values where they exist.
- **AV6**: `swe.calc_ut` at 30-s steps over `[U0, U1)`, with each sign change bisected 40 times and printed as a
  civil time (UT1 to UTC with `swe.jdut1_to_utc`, then the zone's offset; §10.5), and the Lagna's sign
  at 30-s steps (`houses_ex`, whole-sign call, element 0 of `ascmc`). The cells (§6.5): from those signs and
  strength §A1's table alone, by §6.5's rule (§10.5).

### 10.1 AV1 (PAC-NL26 + PVR Chart 6; derived [P] where marked)

Kakṣyā-order columns are written Sa Ju Ma Su Ve Me Mo As.

**AV1-C6-COLUMNS** (derived, with [P] for the Sun's and Mercury's columns): the prastāra columns the AV1 vectors read,
computed by S §A3 from PVR Chart 6's contributor signs (§10.0). The Sun's and Mercury's are also printed, and the
test checks them against the print. Saturn's, the Moon's and Venus's are derived only. Added in Port-C fix round 2:
the fixture carried this vector as 'published' and the spec did not name it.

**Mercury** (printed prastāra [P]):
- Ge column: 1 1 1 0 1 1 1 1.
- Cn column: 0 1 1 0 1 0 0 1.

**Sun** (printed prastāra [P]):
- Pi column: 1 0 1 1 1 1 0 0.
- Ar column: 1 1 1 1 0 1 0 0.
- Ta column: 1 0 0 0 0 1 1 0.

**Derived columns:**
- Saturn, Pi column: 0 0 1 1 1 1 0 0.
- Moon, Vi column: 0 1 0 0 0 1 1 0.
- Venus, Vi column: 0 0 1 0 0 0 0 1.
- Venus, Li column: 1 0 0 0 0 1 1 1.

**AV1-ME-LOOP** (Mercury)
- t₀ = 2026-06-20T00:00Z, λ₀ = 88.486° (PAC 06-20 0h TT 88°29′7.4502″). The body is in Ge slot 7 (As, bindu, the
  current slot).
- Path:
  1. direct into Cn slot 0 (Sa, no bindu) at 2026-06-22T10:01:49.7 TT. This is E13A-X PAC-ME-LOOP-90's sign 2 → 3.
     PAC rows: 06-22 89°45′59.185″, 06-23 90°18′18.3327″.
  2. Station retrograde at 2026-06-29T17:35:38.7 TT, at 92.0279°, inside Cn slot 0 (90°–93.75°) (E13A-X).
- Expected: `next = {sign 2, slot 7, lord 'As', motion 'retrograde'}` at 2026-07-07T05:17:29.7 TT,
  jdTt 2461228.720483. This is PAC-ME-LOOP-90's sign 3 → 2.
- PAC rows: 07-07 90°6′39.1588″, 07-08 89°35′20.8033″. SWE − PAC: +1.0 s. Tolerance 10 s.

**AV1-ME-RETRO** (Mercury)
- t₀ = 2026-07-08T00:00Z, λ₀ = 89.589°, retrograde. The body is in Ge slot 7 (As, bindu, current).
- Expected: `{sign 2, slot 6, lord 'Mo', motion 'retrograde'}` at 86.25°, 2026-07-13T09:45:17.3 TT,
  jdTt 2461234.906450.
- PAC rows: 07-13 86°30′39.6233″, 07-14 85°52′20.6568″. SWE − PAC: +0.8 s. Tolerance 10 s.

**AV1-SU-SANKRANTI** (Sun; the Meṣa saṃkrānti)
- t₀ = 2026-04-13T00:00Z, λ₀ = 358.854° (PAC 04-13 358°51′12.968″). The body is in Pi slot 7 (As, no bindu).
- Expected: `{sign 0, slot 0, lord 'Sa', motion 'direct'}` at 2026-04-14T04:03:48.5 TT, jdTt 2461144.669311. This
  is PAC-SU-2026's sign 11 → 0.
- PAC rows: 04-14 359°50′2.5711″, 04-15 0°48′50.4128″. SWE − PAC: −0.6 s. Tolerance 10 s.

**AV1-SU-SKIP** (Sun)
- t₀ = 2026-05-05T00:00Z, λ₀ = 20.297° (PAC 05-05 20°17′44.8575″). The body is in Ar slot 5 (Me, bindu, current).
- Path:
  1. into slot 6 (Mo, 0) at 2026-05-07T06:37:53.7 TT (PAC 05-07 22°13′57.1787″);
  2. into slot 7 (As, 0) at 2026-05-11T03:41:28.2 TT (PAC 05-11 26°6′4.9104″).
- Expected: `{sign 1, slot 0, lord 'Sa', motion 'direct'}` at 2026-05-15T00:53:11.5 TT, jdTt 2461175.536939.
- PAC rows: 05-15 29°57′51.673″, 05-16 30°55′45.0704″. SWE − PAC: −0.4 s. Tolerance 10 s.

**AV1-SA-STATION** (Saturn)
- t₀ = 2026-07-01T00:00Z, λ₀ = 349.957° (PAC 07-01 349°57′26.0451″). The body is in Pi slot 5 (Me, bindu, current,
  348.75°–352.5°).
- Path: station retrograde at 2026-07-26T18:59:11.2 TT, at 350.5192° (E13A-X PAC-SA-2026; PAC rows 07-26
  350°31′7.2818″, 07-27 350°31′9.0681″). This is a slow bracket.
- Expected: `{sign 11, slot 4, lord 'Ve', motion 'retrograde'}` at 348.75°, 2026-09-12T03:42:00.4 TT,
  jdTt 2461295.654171.
- PAC rows: 09-12 348°45′37.8993″, 09-13 348°41′30.7189″. SWE − PAC: −78.9 s. Tolerance 180 s (E13A-X Saturn).

**AV1-MO-SKIP** (Moon)
- t₀ = 2026-01-09T00:00Z, λ₀ ≈ 155.73° (PAC 01-09 0h TT 155°43′1.5442″ = 155.7171°, plus the 69 s from 0h TT to t₀
  at 12.43 °/d). The body is in Vi slot 1 (Ju, bindu, current).
- Path: into slot 2 (Ma, 0) at 03:24:17.2, slot 3 (Su, 0) at 10:36:32.4 and slot 4 (Ve, 0) at 17:52:08.8 TT.
- Expected: `{sign 5, slot 5, lord 'Me', motion 'direct'}` at 2026-01-10T01:10:54.6 TT, jdTt 2461050.549243.
- PAC rows: 01-09 155°43′1.5442″, 01-10 168°8′44.5126″. SWE − PAC: +0.4 s for each crossing. Tolerance 10 s.

**AV1-VE-SIGN-RETRO** (Venus)
- t₀ = 2026-11-01T00:00Z, λ₀ = 182.013°, retrograde since the 10-03 station. The body is in Li slot 0 (Sa, bindu,
  current).
- Expected: `{sign 5, slot 7, lord 'As', motion 'retrograde'}` at 180°, 2026-11-05T19:35:29.1 TT,
  jdTt 2461350.316309. This is PAC-VE-LOOP-180's sign 6 → 5.
- PAC rows: 11-05 180°17′0.9631″, 11-06 179°56′22.8377″. SWE − PAC: +0.9 s. Tolerance 10 s.

**AV1-VE-RETRO-SKIP** (Venus)
- t₀ = 2026-10-20T00:00Z, λ₀ = 189.006° (PAC 10-20 189°0′20.959″). The body is in Li slot 2 (Ma, no bindu).
- Path: retrograde into slot 1 (Ju, 0) at 187.5°, 2026-10-22T13:05:05.5 TT (PAC 10-22 187°49′44.4042″, 10-23
  187°13′25.598″).
- Expected: `{sign 6, slot 0, lord 'Sa', motion 'retrograde'}` at 183.75°, 2026-10-28T18:25:56.8 TT,
  jdTt 2461342.268019.
- PAC rows: 10-28 184°11′41.237″, 10-29 183°37′3.5689″. SWE − PAC: +0.3 s. Tolerance 10 s.

**AV1-BENCH-SA** (derived, SWE; the bench's line 25 request)
- Chart: Chennai (13.08784° N, 80.27847° E), 1980-03-15 06:45 IST (`zone`, Asia/Kolkata), so jdUt 2444313.552089.
  Signs: Su 11, Mo 10, Ma 4, Me 10, Ju 4, Ve 0, Sa 4, As 11.
- t₀ = the chart's jdUt. Saturn is at 149.99464°, Le slot 7 (As, the only bindu slot of its Le column 0 0 0 0 0 0 0
  1), moving at −0.0792 °/d. It entered Leo retrograde at 05:07:39 IST.
- Path:
  1. station direct at 1980-05-22T12:09:06Z, at 146.6134°, still in Le slot 7;
  2. into Vi slot 0 (Sa, 0) at 1980-07-27T03:59:22Z;
  3. into Vi slot 1 (Ju, 0) at 1980-08-30T16:03:01Z;
  4. into Vi slot 2 (Ma, 0) at 1980-09-30T04:46:17Z.
- Expected: `{sign 5, slot 3, lord 'Su', motion 'direct'}` at 1980-10-31T20:03:48.5Z, jdUt 2444544.335979.
  Tolerance 5 s, SWE against SE with each side's own tabulated ΔT for 1980.
- `searchEnd = jdUt + 11 200`.

**AV1-VE-TOPO-GRAZE** (derived, SWE; topocentric, §2.4.1)
- Request: Venus, `core.positions.topocentric` on, observer 0° N, 160° E, 0 m. The prastāra has every cell 0 except
  the Lagna contributor's in Mīna, so the only bindu slot is Pi slot 7 (As), 356°15′–360°.
- Station: retrograde at 1993-03-11T09:27:20.3Z (jdUt 2449057.8939846614), at 356.25625407° geocentric, 22.515″
  beyond 356°15′. At that instant topocentric Venus is 1.616″ short of 356°15′.
- t₀ = station − 10 d = 1993-03-01T09:27:20.3Z. Venus is in Pi slot 6 (Mo, no bindu).
- Path (topocentric): into Pi slot 7 at 1993-03-10T17:19:10.4Z, back to slot 6 at 03-11T08:03:02.6Z, into slot 7
  again at 03-11T11:06:49.5Z, back to slot 6 at 03-12T01:42:31.3Z. The 1-d grid samples on 03-10 09:27 and 03-11
  09:27 both lie in slot 6, so a search without §2.4.1 misses both entries and returns a later one.
- Expected: `{sign 11, slot 7, lord 'As', motion 'direct'}` at 1993-03-10T17:19:10.4Z, jdUt 2449057.221648348.
  Tolerance 5 s (SWE's ΔT against SE's, 59.29 s in 1993).
- Geocentric, for information: one entry, at 1993-03-10T20:06:52.2Z (jdUt 2449057.3381036483).
- **The second entry and `motion`** (§2.2). From t₀ = the station instant (topocentric Venus in Pi slot 6, class
  94), the next entry is the second one of the path: `{sign 11, slot 7, lord 'As', motion 'direct'}` at
  1993-03-11T11:06:49.5Z (jdUt 2449057.9630724955), class 94 → 95. Venus has been geocentrically retrograde since
  09:27:20.3Z, so `retro_B` is true at the entry while `motion` is `direct`. Tolerance 5 s.
- Working: the station is found by a 1-d scan of the sign of the geocentric sidereal speed and 45 bisections; the
  topocentric longitude (`swe.set_topo(160, 0, 0)`, `FLG_SIDEREAL | FLG_TOPOCTR`) is scanned at 30-s steps from
  station − 10 d to station + 4 d, each class change bisected to 1 ms.

**AV1-TOPO-STATIONS** (derived, SWE; the inputs of §2.6 item 5)
- Every geocentric station of Ma, Me, Ve, Ju and Sa over jdUt 2378497 … 2597640 (1800–2399), found as above, whose
  longitude lies within the body's amplitude of a multiple of 3°45′: beyond it (the body crossed it and turns back)
  or short of it (it turns before it). The amplitudes are Ma 24″, Me 16.5″, Ve 34″, Ju 2.3″ and Sa 1.2″, each at
  least the largest |λtopo − λgeo| measured in §2.4.1.
- 17 passages qualify: Mercury 8, Venus 7, Jupiter 2, Mars and Saturn none. The fixture lists each with its jdUt,
  motion after the station, geocentric longitude, side and distance in arcseconds. AV1-VE-TOPO-GRAZE is the Venus
  passage of 1993-03-11.
- The expected answers are not stored: §2.6 item 5 computes them by the 5-minute scan it describes.

**AV1-TOPO-USER** (derived, SWE; Mars and Saturn for §2.6 item 5)
- AV1-TOPO-STATIONS has no Mars or Saturn passage. §2.4.1's rule does not read the ayanāṃśa, so a USER ayanāṃśa
  (astro-core §2.4.1) moves a kakṣyā boundary B into the wobble of four stations instead. `userAyanT0Kind` is `mean`,
  so the engine passes `userAyanT0Deg` to SE unchanged, and `swe.set_sid_mode(SIDM_USER, t0, A)` is the same mode.
- Working, per station:
  1. the geocentric station under Lahiri, found as for AV1-TOPO-STATIONS;
  2. P, the largest `|λtopo − λgeo|` at the five observers of §2.6 item 5 over s ± 1 d at 10-min steps, and
     d = 0.4·P rounded to 0.01″;
  3. B, the multiple of 3°45′ nearest the Lahiri longitude; `userT0JdTt` = the station's JD TT (UT + `swe.deltat`),
     and A iterated four times as `A += λ(s) − (B ± d)`, so that the station lies d beyond or short of B;
  4. the station found again under that ayanāṃśa (it moves by at most 0.13 s), and its distance from B;
  5. at each observer, the topocentric class scanned at 30-s steps over [s − 6 d, s + 6 d], each change bisected to
     1 ms: the first entry into the slot beyond B (above B at a retrograde station, below it at a direct one) that
     stays at least δ, and whether the 1-d grid points `t₀ + k` and `t₀ + k + 1` on either side of it (t₀ = s − 6 d)
     both lie outside that slot.

| Station (UT) | Body, turn | B | Side, d | P | `userAyanT0Deg` | Observers whose first long entry the 1-d grid cannot see |
|---|---|---|---|---|---|---|
| 2003-07-29T07:30:24.2Z | Ma, retrograde | 315° | short, 7.71″ | 19.285″ | 25.139514361614 | 0°, 90° E, 90° W, 45° S 70° W |
| 2003-09-27T07:52:12.9Z | Ma, direct | 307°30′ | beyond, 7.64″ | 19.105″ | 22.624564424359 | 90° E, 180° |
| 2003-10-25T23:20:08.1Z | Sa, retrograde | 78°45′ | beyond, 0.42″ | 1.062″ | 24.493971284891 | 180° |
| 2004-03-07T16:49:06.8Z | Sa, direct | 71°15′ | short, 0.43″ | 1.064″ | 25.039019900910 | 0°, 90° W |

- The fixture gives each station's full settings (`userT0JdTt` and `userAyanT0Deg` to float64) and, per observer, the
  first long entry (UT, SWE's ΔT) and its stay. At 45° S 70° W the Saturn passage of 2004-03-07 has no entry into the
  slot at all.
- The test holds the engine to these within 5 s. At each station it also requires that some observer's answer lies
  in a grid interval whose two ends are outside the slot, so the answer is the sub-grid's.

**AV1-CLIP** (text)
- `jdUt = jdUtMax` for any body: `searchEnd = jdUtMax`, `next = null`, and the ephemeris is never called.
- `jdUt = jdUtMax − 1` for Saturn: `searchEnd = jdUtMax`, and `next` is null unless Saturn enters a bindu slot in
  that day.

### 10.2 AV2

**AV2-P40/41** (published [P]; PVR Examples 40 and 41, p. 157–158; S §A8.4)
- Mercury's BAV of Chart 6 is 7 4 7 4 4 3 4 4 4 3 6 4.
- Trines:
  - (Ar, Le, Sg) 7 4 4 → 3 0 0, `subtractSmallest`;
  - (Ta, Vi, Cp) 4 3 3 → 1 0 0, `subtractSmallest`;
  - (Ge, Li, Aq) 7 4 6 → 3 0 2, `subtractSmallest`;
  - (Cn, Sc, Pi) 4 4 4 → 0 0 0, `allEqual`.
- After trikoṇa: 3 1 3 0 0 0 0 0 0 0 2 0 [P].
- Ekādhipatya: every pair holds a zero, so all five pairs are `zero` and Cn and Le are `oneLord`. The row is unchanged
  [P Example 41].

**AV2-P42** (published [P]; PVR Example 42, pp. 158–159; S §A8.4b). Pair (Ta, Li), with values after trikoṇa:

| Case | Ta / Li (occupants) | Expected (Ta, Li) | Ta branch | Li branch |
|---|---|---|---|---|
| (a) | 4 (Ma) / 2 (Ju, Sa) | (4, 2) | `bothOccupied` | `bothOccupied` |
| (b) | 4 (Ma) / 2 (empty) | (4, 0) | `occupiedKept` | `emptySmaller` |
| (c) | 4 (empty) / 2 (Ju, Sa) | (2, 2) | `emptyGreaterMadeEqual` | `occupiedKept` |
| (d) | 4 / 2, both empty | (2, 2) | `bothEmptyUnequal` | `bothEmptyUnequal` |
| (e) | 2 / 2, both empty | (0, 0) | `bothEmptyEqual` | `bothEmptyEqual` |

Under `subtractOccupied`, case (c) is `emptyGreaterReduced` with the same (2, 2), so it does not discriminate the
setting (S §A8.4b).

**AV2-S67** (published [P]; Santhanam's example in BPHS 67, S §A4): Cp 5, Ta 3, Vi 2 → 3, 1, 0, which is
`subtractSmallest` on the trine (Ta, Vi, Cp).

**AV2-C7** (after-values published [P], branches derived; PVR Chart 7, S §A8.2)
- Occupants: Ar Sa Mo Ra, Li Ke Ju, Sc Lagna, Sg Me Ma, Cp Su, Aq Ve. The occupied signs are Ar, Li, Sc, Sg, Cp and
  Aq.
- The BAV has no zero, so every trine is `subtractSmallest`.
- Ekādhipatya:
  - Su and Sa: (Ar, Sc) and (Cp, Aq) `bothOccupied`, every other pair `zero`.
  - Mo: (Ge, Vi) 1 2 both empty, `bothEmptyUnequal` → 1 1; (Ar, Sc) 3 1, `bothOccupied`; every other pair `zero`.
  - Ju: (Sg, Pi) 2 2, Sg occupied: Sg `occupiedKept`, **Pi `emptyEqualToZero` 2 → 0**; every other pair `zero`.
  - Ma, Me and Ve: every pair `zero`.
- Working for Mo and Ju (by hand from the printed BAV):
  - Mo 6 3 5 3 5 5 6 3 3 4 4 2. Trikoṇa gives 3 0 1 1 2 2 2 1 0 1 0 0. (Ta, Li), (Sg, Pi) and (Cp, Aq) hold a zero.
  - Ju 4 4 3 5 6 5 6 4 6 4 3 6. Trikoṇa gives 0 0 0 1 2 1 3 0 2 0 0 2. Every pair but (Sg, Pi) holds a zero.
  - Changed in fix round 2: the Moon's (Ar, Sc) pair was missing, and the Moon's and Jupiter's other pairs were not
    stated.
- The after rows equal the printed SoAV (p. 165) for all seven grahas [P].
- Under `equalOneOccupied = 'noChange'`, Pi is `emptyEqualKept` (stays 2), and Jupiter's rasi pinda would be 92.
  PVR prints 68 [P], which needs the convention branch (S §A8.2's sensitivity table). So the published answer to
  Exercise 22 itself requires `emptyEqualToZero`.
- No `nodes` member: Rāhu and Ketu share their signs with grahas.

**AV2-C6** (derived from published BAV [P]; PVR Chart 6, S §A8.1)
- Occupants: Ar Ke Ve, Ge Ma Su Me, Le Sa Ju, Vi Lagna, Li Ra, Pi Mo.

| T | trikoṇa (branches other than `subtractSmallest`) | ekādhipatya (pairs that are not `zero`) |
|---|---|---|
| Su | — | (Ge, Vi) `bothOccupied` 3 1; (Sg, Pi) Sg `emptySmaller` 1 → 0, Pi `occupiedKept` 2; (Cp, Aq) `bothEmptyUnequal` 1 3 → 1 1 |
| Mo | — | (Ge, Vi) `bothOccupied` 2 1; (Sg, Pi) Sg `emptyEqualToZero` 2 → 0, Pi `occupiedKept` 2 |
| Ma | (Ta, Vi, Cp) `allEqual` 3 3 3 → 0 | (Ar, Sc) Ar `occupiedKept` 3, Sc `emptySmaller` 2 → 0 |
| Me | (Cn, Sc, Pi) `allEqual` | — (AV2-P40/41) |
| Ju | — | (Ge, Vi) `bothOccupied` 1 4; (Sg, Pi) Sg `emptyEqualToZero` 2 → 0, Pi `occupiedKept` 2; (Cp, Aq) `bothEmptyUnequal` 3 1 → 1 1 |
| Ve | (Ge, Li, Aq) `allEqual` 4 4 4 → 0 | (Ar, Sc) Ar `occupiedKept` 5, Sc `emptySmaller` 3 → 0 |
| Sa | — | (Sg, Pi) Sg `emptyGreaterMadeEqual` 2 → 1, Pi `occupiedKept` 1; (Cp, Aq) `bothEmptyUnequal` 2 1 → 1 1 |

- The full after-trikoṇa rows are:
  - Su 1 0 3 0 0 1 0 0 1 1 3 2;
  - Mo 0 0 2 0 3 1 1 2 2 3 0 2;
  - Ma 3 0 2 0 3 0 0 2 0 0 1 1;
  - Ju 1 0 1 3 0 4 0 0 2 3 1 2;
  - Ve 5 5 0 0 0 0 0 3 1 2 0 0;
  - Sa 1 0 2 0 0 0 0 0 2 2 1 1.
- Rāhu stands alone in Li, but (Ta, Li) holds a zero in every row, so there is no `nodes` member. The chart does not
  discriminate the occupants setting, as S §A5 says.

**AV2-NODES** (derived; S §A8.7 COMPUTED rows, default settings)

AV-V1 is 1947-08-14 18:30 UT, New Delhi. Signs (0-based): Su 3, Mo 3, Ma 2, Me 3, Ju 6, Ve 3, Sa 3, Ra 1, Ke 7,
As 1, so Ketu stands alone in Sc.
- **Mo**, after trikoṇa Ar 4, Sc 1:
  - result: Ar `emptyGreaterMadeEqual` 4 → 1, Sc `occupiedKept` 1;
  - node-free: both `bothEmptyUnequal` → 1 1, the same numbers by another rule;
  - so both records carry `nodes {counted ['Ke'], branch 'bothEmptyUnequal', after 1}`.
- **Ve**, Ar 1, Sc 1:
  - result: Ar `emptyEqualToZero` 1 → 0, Sc `occupiedKept` 1;
  - node-free: `bothEmptyEqual` → 0 0;
  - so Ar carries `nodes {['Ke'], 'bothEmptyEqual', 0}` and Sc carries `nodes {['Ke'], 'bothEmptyEqual', 0}`.
- S §A8.7's COMPUTED after-rows show the same values (Mo Ar 1, Ve Sc 1). They are the setting in force, not the
  node-free ones.

AV-V2 is 2000-01-01 12:00 UT, Ujjain. Signs: Su 8, Mo 6, Ma 10, Me 8, Ju 0, Ve 7, Sa 0, Ra 3, Ke 9, As 2, so Ketu
stands alone in Cp.
- **Ve**, Cp 3, Aq 2:
  - result: `bothOccupied` (3, 2);
  - node-free: Cp `emptyGreaterMadeEqual` 3 → 2, Aq `occupiedKept` 2;
  - so Cp carries `nodes {['Ke'], 'emptyGreaterMadeEqual', 2}` and Aq carries `nodes {['Ke'], 'occupiedKept', 2}`.
- No other row of either chart carries the member.

**AV2-TEXT** (text, S §A4 and §A8.6):
- (0, 0, 5) is `twoZerosKept` (0, 0, 5) under `noChange` and `twoZerosToZero` (0, 0, 0) under `zeroThird`.
- (0, 0, 0) is `zero`.
- Ar 2 (occupied) and Sc 5 (empty) give Sc `emptyGreaterMadeEqual` → 2, or `emptyGreaterReduced` → 3 under
  `subtractOccupied`.
- Ar 3 (occupied) and Sc 3 (empty) give Sc `emptyEqualToZero` → 0, or `emptyEqualKept` → 3 under `noChange`.
- Cn 4 and Le 2, with nothing occupied, are `oneLord` and unchanged.

### 10.3 AV3

**AV3-BPHS** (published [P]; BPHS ch. 66 via S §A1):
- `table.Su.Su = [1, 2, 4, 7, 8, 9, 10, 11]`;
- `table.Me.Su = [5, 6, 9, 11, 12]`;
- `table.Ju.Ju = [1, 2, 3, 4, 7, 8, 10, 11]`;
- `table.Mo.Mo = [1, 3, 6, 7, 9, 10, 11]`;
- `table.Ve.Ma = [3, 4, 6, 9, 11, 12]`;
- the counts are 48 49 39 54 56 52 39.

**AV3-BJ** (published [P]; Bṛhat Jātaka 9.2 and 9.6 via S §A2.1), under `varahamihira`:
- `Mo.Mo = [1, 3, 6, 7, 10, 11]`;
- `Mo.Ma = [2, 3, 5, 6, 9, 10, 11]`;
- `Mo.Ju = [1, 4, 7, 8, 10, 11, 12]`;
- `Ve.Ma = [3, 5, 6, 9, 11, 12]`;
- every other cell as BPHS.

**AV3-LIT** (text; S §A2.2), under `bphsLiteralText`:
- `Me.Su = [6, 9, 11, 12]`;
- `Me.Sa = [1, 2, 4, 5, 7, 8, 9, 10, 11]`;
- `Ju.Ju = [2, 3, 7, 8, 10, 11]`;
- the counts are Me 54 and Ju 54.

**AV3-IDENT** (published [P] on both sides)
- The BPHS offsets, rotated by Chart 6's signs (Su 2, Mo 11, Ma 2, Me 2, Ju 4, Ve 0, Sa 4, As 5), give PVR's
  **printed** Sun's and Mercury's prastāra exactly (S §A8.1).
- For example, Sun's row Su is `{(2 + n − 1) mod 12 : n ∈ [1, 2, 4, 7, 8, 9, 10, 11]}` = {Ge, Cn, Vi, Sg, Cp, Aq, Pi,
  Ar}, that is 1 0 1 1 0 1 0 0 1 1 1 1 [P].
- Mercury's row La (Lagna in Vi, sign 5) is `{(5 + n − 1) mod 12 : n ∈ [1, 2, 4, 6, 8, 10, 11]}` = {Vi, Li, Sg, Aq,
  Ar, Ge, Cn}, that is 1 0 1 1 0 1 1 0 1 0 1 0 [P].

### 10.4 AV4

**AV4-SRC** (text): the string of §5, equal to `RULE_SOURCE` at IR-AV's landing. Its two references are the ones read
in §0 (PD 23.16–19; SS 12.31).

### 10.5 AV6 (derived, SWE; unknown birth time, zone time)

| Id | Birth date and place | Graha sign changes in `[U0, U1)` (IST unless stated) | Contributors listed (`ashtakavarga.prastara.<C>`) |
|---|---|---|---|
| AV6-REF | CHART1: Chennai (13.0878° N, 80.2785° E), 1987-08-23 | none (Su Le, Mo Cn, Ma Le, Me Le, Ju Ar, Ve Le, Sa Sc all day); Λ = all 12 signs | `As` only (the IP §5.3 vector) |
| AV6-CHN15 | Chennai, 1980-03-15 | Saturn Vi → Le at 05:07:39.3 | `As`, `Sa` (UT-7.2's vector) |
| AV6-CHN16 | Chennai, 1980-03-16 | Moon Aq → Pi at 20:04:48.6 | `As`, `Mo` (UT-7.2's vector; the IP §5.3 vector) |
| AV6-DEL | New Delhi (28.6139° N, 77.2090° E), 2024-06-05 | Moon Ar → Ta at 04:13:54.1 [P: DRIK-DP gives Meṣa until 04:14 on 5 June]; no other change | `As`, `Mo` |
| AV6-TRO | Tromsø (69.6492° N, 18.9553° E), Europe/Oslo, 2026-07-21 | Moon Vi → Li at 04:24:43.0 CEST; Λ = Ar Ta Cn Le Vi Li Sc Cp Aq Pi (never Ge or Sg, UT-7.1(d)) | `As`, `Mo` |
| AV6-GUAM | Pacific/Guam at 144.74° E (13.47567° N), 1844-12-31: the 2-s sliver of E15-V28 (14:21:00.400Z … 14:21:02.400Z) | none (Su Sg, Mo Vi, Ma Li, Me Cp, Ju Pi, Ve Sc, Sa Cp); Λ = Vi only | none, and no `ashtakavarga` key (§6.3 item 2) |

The times are civil times, UTC plus the zone's offset (IST UTC+5:30, CEST UTC+2), rounded to 0.1 s. Each crossing is
SWE's at 30-s steps, bisected, and is a Julian date in UT1, the scale of the engine's `jdUt`. It is converted to UTC
with SE's UT1 − UTC (`swe.jdut1_to_utc`, the inverse of the `swe.utc_to_jd` that the engine's default conversion
`utcToJd` uses, astro-core §4.1). To the ms, truncated, they are 05:07:39.289, 20:04:48.616, 04:13:54.088 and
04:24:42.967. UT-7.2's 05:07:39 and 20:04:48 are the first two truncated to the second. The keys are the vectors; the
times are checked to 0.1 s (§11). Each vector's `obtained` field in the fixture states its window, the signs at `U0`,
the sign changes found and the Lagna's signs. The last column names the per-contributor keys only. The cell keys each
listed contributor adds are in the table below: on AV6-CHN15, for example, the 2 contributor keys come with 40 of
Saturn's cells and 84 of the Lagna's, 126 `ashtakavarga.prastara.` keys in all.

**The cells (§6.5; derived, Port-C).** The signs Σ_C are the table's above. The cells are computed from strength §A1's
`bphs` table by §6.5's rule: for each target T, list each sign s whose houses `((s − σ) mod 12) + 1`, σ in Σ_C, fall
both in and outside `H[T][C]`. The working is the rule itself, in Python, with `H[T, C]` the set of houses n whose
`Hn` is 1 in §A1's row `| T | C | … |` (contributor `La` read as `As`):

```python
SEVEN = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
def cells(C, signs):  # C's listed cells over the signs C takes, per target
    return {T: [s for s in range(12) if len({(s - g) % 12 + 1 in H[T, C] for g in signs}) == 2] for T in SEVEN}
def runs(h):  # the maximal runs of consecutive houses of h, around the circle
    return sum(1 for x in h if (x - 2) % 12 + 1 not in h)
```

`cells('Sa', [5, 4])` gives AV6-CHN15's Saturn row below, `cells('Mo', [10, 11])` AV6-CHN16's, and so on; `runs`
gives §6.5 item 1's counts. Each vector's `expected.cells` in the fixture holds the rows below, the contributors with
no listed cell left out.

| C over Σ_C | Id | Listed signs, by target (Su; Mo; Ma; Me; Ju; Ve; Sa) | Listed / fixed (a point all day) |
|---|---|---|---|
| As over all 12 | AV6-REF | every sign, in every row | 84 / 0 |
| Sa over Vi (5), Le (4) | AV6-CHN15 | Cn Le Li Sc Sg Aq; Ge Cn Li Sc Sg Aq; Cn Le Vi Sc Sg Aq; Cn Le Li Sc Sg Aq; Cn Le Li Sc Sg Aq; Cn Li Cp Pi; Ge Cn Li Sc Sg Aq | 40 / 44 (22) |
| As over all 12 | AV6-CHN15 | every sign, in every row | 84 / 0 |
| Mo over Aq (10), Pi (11) | AV6-CHN16 | Ar Ta Cn Le Sc Cp; Ar Ta Cn Vi Li Cp Aq Pi; Ar Ta Cn Le Sg Cp; Ar Ta Ge Cn Le Vi Li Sc Cp Pi; Ar Ge Cn Le Vi Li Sc Sg Cp Pi; Cn Vi Sc Sg; Ar Ta Cn Le Sg Cp | 50 / 34 (12) |
| As over all 12 | AV6-CHN16 | every sign, in every row | 84 / 0 |
| Mo over Ar (0), Ta (1) | AV6-DEL | Ge Cn Vi Li Cp Pi; Ar Ta Ge Cn Vi Sc Sg Pi; Ge Cn Vi Li Aq Pi; Ta Ge Cn Le Vi Li Sc Sg Cp Pi; Ta Ge Le Vi Li Sc Sg Cp Aq Pi; Vi Sc Cp Aq; Ge Cn Vi Li Aq Pi | 50 / 34 (12) |
| As over all 12 | AV6-DEL | every sign, in every row | 84 / 0 |
| Mo over Vi (5), Li (6) | AV6-TRO | Ge Le Sc Sg Aq Pi; Ar Ta Le Vi Li Sc Sg Aq; Cn Le Sc Sg Aq Pi; Ar Ta Ge Le Li Sc Sg Cp Aq Pi; Ar Ta Ge Cn Le Li Sc Cp Aq Pi; Ar Ge Cn Aq; Cn Le Sc Sg Aq Pi | 50 / 34 (12) |
| As over Λ (10 signs, no Ge or Sg) | AV6-TRO | every sign, in every row | 84 / 0 |
| none | AV6-GUAM | none | 0 |

No other contributor has a cell listed in these vectors. On AV6-CHN16, Dhanu is absent from the Sun's row: the
Moon's cell there holds a point all day (§6.5 item 1's example). IN-kakshya §9 counted the same 34 and 12 for the
Moon on Chennai 1980-03-16, and the same 44 for Saturn on 1980-03-15, by hand from `BAV_BPHS`.

Changed in Port-C fix round 5: the first table's last column was headed "`ashtakavarga.prastara.*` listed", which
since ruling C9 also counts the cell keys. The cells paragraph said they were "applied by hand", and named as the
working a script kept outside the repository; the working is now printed above, and it reproduces every vector's
`expected.cells`.

Changed in Port-C fix round 6: the four times were the UT1 Julian date of each crossing read as a clock and shifted
by the zone's offset, so each was late by SE's UT1 − UTC on its date (+0.467 s, +0.463 s, +0.125 s and +0.347 s):
05:07:39.8, 20:04:49.1, 04:13:54.2 and 04:24:43.3. The paragraph under the first table put the 1-s gap to UT-7.2's
20:04:48 down to UT-7.2's "own time conversion"; UT-7.2's times are the civil times, and IR-AV's were not. No key
changes.

---

## 11. Tests

TypeScript (IR-AV's own new files):
- `test/transits/kakshya-next.test.ts` (AV1):
  - the §10.1 vectors through `nextKakshyaBinduFor` with Chart 6's prastāra, TT converted to UT with the engine's ΔT,
    at their tolerances;
  - AV1-BENCH-SA through `nextKakshyaBindu`;
  - the refusals and messages of §2.1 (Ra, Ke, `timeKnown: false`, NaN, out of range), cancellation by an aborted
    signal, and AV1-CLIP; through the IPC handlers, a bad instant refused by IC's validator with INVALID_INPUT at
    `request.jdUt`, and the observer (Port-C wave 4, once §14 item 17 landed): New York's topocentric Moon answer
    through the handler equals the engine's from New York and differs from the birthplace's, `observer: null` and an
    absent one give the birthplace's, and `lat: 91` is refused with INVALID_INPUT at `request.observer.lat`;
  - §2.6 properties 1–4 on 50 random (chart, body, instant) triples, geocentric and topocentric; under geocentric
    positions, outside slow brackets, `motion` equal to the sign of the geocentric speed at the entry (§2.2);
  - AV1-VE-TOPO-GRAZE, from t₀ and from two later instants before the entry, and its second entry (`direct` while
    `retro_B` is true, §2.2);
  - §2.6 item 5 at the 17 station passages of AV1-TOPO-STATIONS and at the 4 Mars and Saturn passages of
    AV1-TOPO-USER, at five observers;
  - the constants `PARALLAX_RATE_BOUND` (V_B) and `WOBBLE_SUBGRID_DAYS` (δ);
  - the coarse pass equal to the full scan (if used), bit for bit, on the same triples;
  - the observer (Port-C wave 3): §2.1 item 4's refusals, geocentric and topocentric (a latitude or longitude out of
    range or not finite, an elevation not finite or absent, a value that is not an object), its place in the order of
    §2.1 (after the instant, before a chart error), the poles and the date line accepted; and §2.6 item 6 on the
    Chennai bench chart, for the Moon, the Sun and Venus at New York and at the birthplace, and for the seven bodies
    under geocentric positions; New York's Moon answer differs from the birthplace's. That the prastāra is the natal
    chart's and not that of a chart cast at the observer (§12 Q12), for the Moon, topocentric and geocentric, at two
    instants where one of the two prastāras answers an `As` slot (at t₀ every answer above is a graha's slot, where
    they agree): from 2444314.75 at New York, against a chart cast there in Chennai's zone (Lagna Kanyā against the
    natal Mīna; cast in its own zone, at 06:45 there, its Lagna is Mīna too; the natal answer is Mīna slot 1 (Ju), the
    cast one Kumbha slot 7 (As)); and from t₀ + 7 d at Madrid, against a chart cast there in its own zone (Lagna
    Kumbha; the natal answer is Vṛṣabha slot 7 (As), the cast one Mithuna slot 0 (Sa)). Changed in Port-C wave 3, fix
    round 1: that last case is new; the first case's title claimed it, and no answer it reads could tell the two
    prastāras apart. §2.2's figures (Port-C wave 3, fix round 2): the bench Moon's entries into Kumbha slot 4 (Ve)
    from the birthplace and from 0° N 180° E, each within 1 ms of pyswisseph's; and, on a prastāra whose only point
    for the Moon is Mars's cell in Tula, the entries into 187.5° from t₀ = 2412446.5 at 20° N 100° W and at 20° S
    25° E (sea level), 3.675 h to 3.676 h apart under the engine's own ΔT, and each within 1 ms of pyswisseph's under
    pyswisseph's ΔT there (`withUserDeltaT`: the engine's SE 2.10.04 table gives −4.634 s in 1892, pyswisseph
    2.10.03's −4.645 s, which moves both entries by 11 ms).
- `test/transits/kakshya-next-cancel.test.ts` (AV1, §2.1 item 6; its own file, because it wraps `siderealPosition` to
  count the evaluations): `CANCEL_CHECK_EVALS` = 1 000; on Saturn's 15-year search from the bench t₀, geocentric and
  topocentric, the signal read before the first evaluation, at most `CANCEL_CHECK_EVALS` evaluations between reads and
  after the last; an abort seen at any read (geocentric) or at the third (topocentric) throws `CANCELLED` with no
  further evaluation.
- `test/strength/av-trace.test.ts` (AV2–AV4):
  - §10.2–§10.4 vectors;
  - §3.6 properties 1–3 on every chart of S §A8 and on 200 random charts under every setting value of S §A4 and §A5;
  - §3.4's `nodes` rule against a recomputation with the node-free occupants;
  - absence under `timeKnown: false` and presence of `bavOffsets`, `bavOffsetsHold` and `kakshyaSource` there;
  - `computeChart` with a known time, with and without sensitivity and under BT6's `trialOffsetMs`, carries
    `shodhanaTrace` strictly equal to `shodhanaTraceOf(bav, signs, settings)`, the `nodes` member included (§14 items
    1 and 2's follow-up);
  - the AV3 identity under all three variants on the same charts, and `bavOffsetsHold` true on each of them;
  - §4.1's flag (ruling C92, Port-C wave 4): on PVR Chart 6 under each variant, the field true and equal to
    `bavOffsetsHoldOf` on the result's own fields, and `bavOffsetsHoldOf` true there and false for each fault: each of
    the 672 prastāra cells flipped alone, each listed house dropped alone, a house added to each list, a list out of
    order, a repeated house, a house 0, 13 or 1.5 in ascending place, a cell of 2 where no house is listed, each
    contributor's sign moved by one, a missing list and a missing row. The false values are the rule's, on faulted
    copies: no result's field is false (§4.1). `bavOffsetsHoldOf` throws `houseFrom`'s RangeError on a sign of 12, −1,
    1.5 or NaN, which `computeAshtakavarga` refuses too (§8; Port-C wave 4, fix round 2). On the computed charts below,
    the field true under a known time and under an unknown one, where the working moment's prastāra holds the
    contributors the day moves (AV6-CHN15's `As` and `Sa`);
  - `kakshyaSource` equal to AV4-SRC's string, on every §A8 and random chart under all three variants (§5: the
    renderer's source is not read);
  - the `av-trace-ext` dump unit: key order, AV1 equal to the request entry's, every row (nodes column included) the
    chart's own trace, and the nodes column present iff the pair changes without the nodes, with its counted node,
    branch and value against the node-free settings; `bav_offsets_hold` the chart's `bavOffsetsHold` (true), and the
    unit throwing on a chart without it, as on one without `bavOffsets` (§9; the Port-C close-out);
  - the key in the canonical dump (IC §13), through `dumpCases`: registered in `DUMP_EXT`, present and not null, with
    §9's keys in order, and equal to the unit on the case chart, under a calc patch (topocentric, true node and
    `planetsNodes`; RAMAN and `bphsLiteralText`), a fixed ΔT and BT6's trial offset.
- `test/unknown-time/av6.test.ts` (AV6):
  - §10.5 vectors; and each printed sign change a civil time rounded to 0.1 s: through the engine's own conversion
    (`utcToJd`), the graha is in its old sign 50 ms before the printed time and in its new sign 50 ms after it (Port-C
    fix round 6);
  - soundness: for 23 unknown-time charts (the six §10.5 dates, the E15-V25 and V26 slivers, and 15 random ones,
    polar included), every contributor whose key is absent gives the same 7 × 12 column at 30-s steps over
    `[U0, U1)` (`computeAshtakavarga` with the sampled D1 signs and Lagna);
  - completeness: each listed graha's `bodies.<C>.sign` is listed and its sign changes in the window, with no Moon
    sign boundary in the last 10 ms of the window (§6.3 item 1's second caveat); and that caveat itself, a Moon
    ingress 1 ms before U1 (`prastara.Mo` listed, `bodies.Mo.sign` not) and 20 ms before it (both listed);
  - `As` listed iff the sampled Lagna takes two signs, and always in a window longer than 13.81 h (§6.3 item 2);
  - on each tzdata day §6.3 item 2 dates (Casey's eight 21-h days and its two dated 27-h days, the 21.5-h days, and
    Troll's and St John's 22-h and 26-h days among them), the engine's window of the length stated there under both
    policies, and `As` listed;
  - the LMT-era windows at the South Pole and the date-line windows at Asia/Manila (100° E and far west of the zone's
    meridian), Guam, Palau and Kosrae (§6.3 item 2): the lengths stated there under the default, and `As` listed iff
    the Lagna takes two signs; the refusal of 1844-12-31 west of the cutoff at Manila and Guam;
  - the record key `ashtakavarga` listed iff some `ashtakavarga.*` key is, on the six vectors and the 23 charts; no
    key of the family when no column moves and no node changes sign (AV6-GUAM among them);
  - §6.1's node exception at the level of `computeAshtakavarga`: moving only the nodes changes an ekādhipatya row
    under `planetsLagnaNodes` and `planetsNodes`, under neither of the other two, and never a prastāra column;
  - §6.2's lemma by enumeration;
  - the cells (§6.5, Port-C):
    - each §10.5 vector's cell keys equal the fixture's `expected.cells`, with the counts of §10.5, and
      `ashtakavarga.prastara.Su.Mo.8` unlisted on AV6-CHN16 with a point at every sample;
    - every listed `ashtakavarga.prastara.` key has one of the two spellings of §6.1 and §6.5;
    - on the 23 charts, a cell is listed iff its bindu takes both values at the 30-s samples, which is soundness and
      completeness per cell; the cell keys also equal §6.5's rule applied to the sampled signs Σ_C with `bavTable`;
    - `prastara.<C>` is listed iff some cell of C is (the union);
    - the 1-ms Moon caveat lists Moon cells with `prastara.Mo` (§6.5 item 3);
    - every row of the three variants has 3 to 9 houses, and 2 × runs counts a row's cells for two adjacent signs,
      under all three variants (§6.5 items 1 and 2).

Oracle (IR-AV's own new files):
- `oracle/tests/test_av_trace.py`: the same vectors and properties for `next_kakshya_bindu`, `shodhana_trace`,
  `bav_offsets` and `bphsLiteralText` (totals 335); `shodhana_trace` against `trikona_shodhana` and
  `ekadhipatya_shodhana`; `av_trace_ext` key order and types. With ruling C92 (§14 item 18, asked of the oracle
  twin in Port-C wave 4, landed in the Port-C close-out): §4.1's flag true on every §A8 chart under all three
  variants, false for the faults the TypeScript test lists, and `bav_offsets_hold` in `av_trace_ext` in §9's key
  order.
- `oracle/tests/test_av6.py`: §10.5 through `unknown_time`'s keys (AV6-GUAM included), and the lemma; with ruling
  C9, the cell keys of §10.5 (`expected.cells` and the printed cells table), the per-cell soundness and completeness
  and the union on the 23 charts (the default `bphs`, `_cell_checks`), and §6.5 items 1 and 2's 2 × runs counts under
  all three variants (`test_av6_cell_runs`); and the sign-change times compared as civil times, UT1 with UT1
  (`_local_jd`). Landed by the oracle twin (§14 items 12 and 16), seen in Port-C wave 3.

Cross-check: `av-trace-ext`, 500 cases with 0 mismatches, and the variant sweep of §9 with 0 mismatches
(INSTRUMENTS-PORT §7.1).

---

## 12. Decisions

| Q | Decision | Reason | Other reading |
|---|---|---|---|
| Q1 | AV1 refuses an unknown birth time. | The As contributor's slots are undetermined over the day (§6), so "the next slot that gave a bindu" has no single answer. W14 forbids presenting a working-moment value as known. The kakṣyā chip has nothing true to show. | Search with the working-moment prastāra and mark the result: rejected, it would assert As-slot bindus the chart does not know. Searching only the determined slots gives a different question's answer. |
| Q2 | The reference bisection for every AV1 bracket. | T §3.5 already requires it for stations, slow brackets and topocentric Ma–Sa. Using it for every refined crossing makes both sides' entries bit-identical on identical longitudes. The cost is about 27 evaluations per refined crossing. The TypeScript engine refines only the crossings into a bindu slot, usually the answer alone (§2.4: a crossing into a slot without a bindu need not be refined); the oracle refines every crossing, up to 17 more in 60 random charts (§2.4). | T §3.5's guided refine: faster per crossing, equal within 1 ms, but not available to IR-AV without editing `transits.ts`, and the cost is not needed. |
| Q3 | AV1 grid 0.125 d for the Moon and 1 d otherwise. | A sub-interval may hold at most one 3°45′ boundary (§2.4). | The ledger's 0.5-d Moon step: up to 10.72° a step, unsound for kakṣyās. |
| Q4 | Retrograde entries and re-entries count, and the current slot does not. | PD 23.16 ties the effect to the transit through the division, with no direction. CAN-055 treats exits and re-entries as events. The slot occupied at t₀ is the initial state (T §3.6), which the transit marker already shows (`KakshyaRow.bindu`). | Direct entries only: some practitioners read effects on forward transit, but no source read here says so. |
| Q5 | Per-body horizons `H_B` (§2.3); `next` is null only when clipped. | The net-360° bound guarantees an answer within `H_B`, so a null always means the ephemeris end. | A fixed horizon (for example 120 years): pointless cost for fast bodies and no better guarantee. |
| Q6 | No `shodhanaTrace` under an unknown birth time. | The raw rows vary with the Lagna, and W14 forbids a card-wide mark. Exact per-record keys would need a new walk to say what the state walk's row keys already say. This matches the prototype. | Trace at the working moment with keys `ashtakavarga.shodhana.<T>.<s>` from the state walk: more machinery for no information the row keys lack. |
| Q7 | Per-sign branch ids with occupied and empty roles (§3.3). | IC's type is per sign. One pair-level id per sign could not say which sign was the empty one, and the renderer must not decide it (D24). | The prototype's pair-level ids with an `emp` index: needs a type change and pair records. |
| Q8 | The `nodes` member is flagged when the branch or the after value differs. | The prototype's rule. The reasoning shown changes even when the numbers do not (AV2-NODES, AV-V1 Mo). | Flag only when a number changes: hides that the result rests on an UNVERIFIED rule. |
| Q9 | `kakshyaSource` is `Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31`. | It names the classical sources (IP §5.3: "names the classical source"), and it is the rule line's existing string, so S10's swap is invisible. | Add translator and page (Sastri, printed pp. 263–265 (wisdomlib pp. 300–302); Burgess): too long for the rule line, and kept in T §0.2. |
| Q10 | `av-trace-ext` carries AV1–AV4. AV6 stays compared by `unknown-ext`. | The keys are already compared on every case's civil day (§9). | Repeat the keys in `av-trace-ext` as IC §13 lists: a second unknown-time chart per case, about 65 s per side for 500 cases, for the same comparison. |
| Q11 | Errors use `TransitError` (`INVALID_INPUT`, `DATE_OUT_OF_RANGE`, `CANCELLED`, `INTERNAL`). | AV1 is a transit search on the ledger's machinery, and `transitSpans.ts` refuses the same way. | `TimeError` for the unknown-time refusal (as `sensitivityWindow`): the code `INVALID_INPUT` is the same over IPC. |
| Q12 | AV1 takes an optional `observer` for the search; the prastāra stays the natal chart's (§2.2; Port-C wave 3, S10's request). The dump keeps the case chart's place. | Under topocentric positions S10's field draws the transits where the Transits view stands, so the next point belongs to that observer's sky. Only the search reads the observer; the oracle's `next_kakshya_bindu` already takes any place, so the cross-check of the search is unchanged and the request's choice of place is tested in TypeScript (§11). | S10 asks with an input whose place is the home place, as it asks GO4: rejected, the natal chart's Lagna and prastāra would change. Keep the birthplace and say so in a title (S10's interim form): the next point then disagrees with the pins by up to several hours for the Moon (up to about 3.7 h, §2.2). |
| Q13 | AV3 carries `bavOffsetsHold`, §4's identity checked on the result (§4.1; ruling C92, Port-C wave 4), over every contributor at the working moment, and named for that fact. | C92 moves S10's comparison (`stampHolds`) into the engine, so the renderer decides nothing from two engine fields (D24). The engine knows the identity, not which contributors a surface turns: checked over all of them, the flag implies S10's check, which skipped the contributors whose sign the day moves, and adds nothing the renderer must know. | Keep the comparison in the renderer (C92's option a): ruled out. A flag that leaves out the contributors the day moves: it would read the unknown-time keys in the AV3 code and say less. Name it `stampHolds`: it would name one instrument's surface in the engine's contract; S10's own question proposed `bavOffsetsHold`. |

---

## 13. Bench budget

IC §14, host A (`scripts/bench-host.mjs` `instrumentLines`), p95, judged on landing. The bench natal chart is Chennai
1980-03-15 06:45, `zone`, default settings, and t₀ is its `time.jdUt`.

| Line | Request | Budget |
|---|---|---|
| 25 | AV1 `nextKakshyaBindu`, `Sa` at t₀ | ≤ 150 ms |

- **Estimate.** One chart with `sensitivity: false`, about 10–15 ms (D36 line 5), plus the search. The search is
  AV1-BENCH-SA's: 231 days of grid, one station bisection and four crossings, of which only the last, into Vi slot 3,
  enters a bindu slot. The TypeScript engine refines only that one (§2.4): 287 evaluations, counted (fix round 3,
  every `siderealPosition` call of the search). That is 1.3–2.6 ms at 4.5–9 µs an evaluation (T §3.9). The oracle
  refines all four crossings, about 287 + 3 × 27 ≈ 370 evaluations. Changed in fix round 3: the estimate counted four
  crossing bisections for both sides.
- **Measured** (fix round 1, 2026-12-11): `node scripts/bench-host.mjs --rounds 20 --no-control` on a build snapshot
  (`E2E_APP_DIR`), line 25: host p95 12.4 ms (engine p95 11.4 ms, overhead p95 0.89 ms), renderer round trip p95
  12.9 ms. The machine was not quiet: load average 17–19 on 11 cores.
- **The worst case** is Saturn far from its next bindu slot under topocentric positions, with no coarse pass: 11 201
  grid samples of two calls each (one topocentric, one geocentric), plus §2.4.1's sub-grid, plus the bisections.
  Counted from the bench chart's t₀ over the whole horizon: 59 stations make 226 wobble intervals, so 14 238
  sub-grid calls. A topocentric call costs about 4 times a geocentric one (18.7 µs against 4.8 µs, measured on a
  machine at load average 27–38, so slower than quiet). Measured with a prastāra of zeros, so that the search runs to
  `searchEnd` (Chennai observer, median of 7, same load): Saturn 893 ms, Jupiter 356 ms, Mars 94 ms, Venus 39 ms and
  Mercury 42 ms topocentric; Saturn 71 ms and Jupiter 42 ms geocentric. The sub-grid is about 270 ms of Saturn's 893.
  A real chart's Saturn row has 39 bindus, so its search stops well before `searchEnd`, and a searchEnd clipped at
  `jdUtMax` is shorter. This is not the bench's request. It is recorded for S10, whose chip waits on AV1 (IP S10
  performance, 350 ms after GO4): under topocentric positions a Saturn or Jupiter search far from its next bindu slot
  can exceed that budget, so the chip must stay cancellable (§2.1 item 6) and show its pending state (§14 item 8).
- **AV2–AV4** are fields of the chart. On landing they are recorded as the change of `computeChart` with
  `sensitivity: false` (line 5, ≤ 15 ms), median of 20. The estimate is under 0.1 ms. AV3's flag adds about 10 µs a
  chart (§8, Port-C wave 4).
- **AV6** rides on the unknown-time walk the chart already runs and adds no request (IC §14). The cell keys of §6.5
  are read after the walk from each contributor's distinct columns: at most 84 comparisons per column, and a column
  per sign the contributor takes. Measured (Port-C, `computeChart` with an unknown time on AV6-CHN15, CHN16 and TRO,
  25 runs each, alternating runs without and with the cell keys, load average 13 on 11 cores): medians 159–194 ms
  with them and 174–190 ms without, so no difference shows above the machine's noise.
- **The dump.** `av-trace-ext` adds about 10 ms per case in TypeScript and 30–50 ms per case in the oracle (§9).

---

## 14. Requests (files IR-AV does not own)

1. **Types** (`src/shared/types/strength.ts`; INT; IC §5 row AV2–AV4):
   - add to the ekādhipatya member of `shodhanaTrace`'s records
     `nodes?: { counted: ('Ra' | 'Ke')[]; branch: string; after: number }` (§3.4);
   - comments:
     - `shodhanaTrace`: "AV2 (IR-AV §3): per target in SEVEN order, 12 records in sign order; branch ids of §3.2–§3.3;
       absent when the birth time is unknown (§3.5)";
     - `nodes`: "the pair's branch and value without the nodes as occupants, where that differs (S §A5 UNVERIFIED;
       IR-AV §3.4)";
     - `bavOffsets`: "the table in force, houses ascending; rotated by each contributor's sign it is `prastara`
       (IR-AV §4)";
     - `kakshyaSource`: "AV4: the classical sources of the kakṣyā order (IR-AV §5)".
   - The same member in IC §4 and INSTRUMENTS-PORT §5.4.
   - **Applied by INT in fix round 3** to `src/shared/types/strength.ts` (`AshtakavargaResult.shodhanaTrace`) and IC §4
     (the same member). **Applied** (seen in Port-C fix round 5) to the copy in INSTRUMENTS-PORT §5.4: the
     `ekadhipatya` member of the `shodhanaTrace` records in its `AshtakavargaResult` block declares
     `ekadhipatya: { branch: string; before: number; after: number; nodes?: { counted: ('Ra' | 'Ke')[]; branch: string; after: number } }`,
     the same text as the same member of IC §4's `AshtakavargaResult` block and of `AshtakavargaResult.shodhanaTrace` in
     `src/shared/types/strength.ts`. This item said it was open in Port-C fix rounds 1 to 3. (Port-C wave 4, fix round
     1: the citations are by symbol; the line numbers moved when IC §4 gained the `observer` and `bavOffsetsHold`
     lines.)
   - Until fix round 3 the engine left the member out of the result (`withoutNodes`), and the dump took the column
     from `shodhanaTraceOf`. IR-AV then removed `withoutNodes`, so the result keeps the member, and the dump reads it
     from the chart (item 2's follow-up).
2. **`src/engine/chart.ts`** (INT, the composition hub), the `computeAshtakavarga` call:
   `computeAshtakavarga(avSigns, settings, warnings, { trace: input.timeKnown !== false })` (§3.5, §8). **Applied by
   INT in fix round 3** (`chart.ts:402`).
   - IR-AV's follow-up, applied in fix round 3 (§3.1):
     - `src/engine/ashtakavarga.ts`: `withoutNodes` removed (item 1 has landed), so the result keeps the `nodes`
       member;
     - `test/strength/av-trace.test.ts`: a known-time `computeChart` (with and without sensitivity, with BT6's
       `trialOffsetMs`, and under `varahamihira`, `zeroThird` and `planetsNodes`) carries `ashtakavarga.shodhanaTrace`
       strictly equal to `shodhanaTraceOf(bav, signs, av)`, `nodes` included. The unknown-time absence test now has
       this known-time counterpart, so it is no longer vacuous;
     - `src/engine/dumpExt/avTrace.ts`: every column of the trace rows, the nodes column included, comes from
       `chart.ashtakavarga.shodhanaTrace`, and a chart without it throws.
3. **IC §13** (`docs/spec/redesign/IC.md`; INT):
   - the `av-trace-ext` row's ids become AV1–AV4;
   - add "AV6 is compared by `unknown-ext` (UT-12): its `ashtakavarga.prastara.<C>` keys (IR-AV §9, §12 Q10)";
   - the note "VA2, AV6 and JA4 are unknown-time records" loses AV6 for this key.
   - **Applied** (seen in Port-C fix round 2): in IC §13 the `av-trace-ext` row (AV1–AV4), the note (it names VA2 and
     JA4 only) and the AV6 line; and the `av-trace-ext` entry of `oracle/py/dump_registry.py`.
4. **IC's contracts test** (`test/integration/instrument-contracts.test.ts`; IC / INT), with IR-AV's landing:
   - `nextKakshyaBindu` answers from the engine, so its NOT_IMPLEMENTED cases fail at the in-process host (`:127`),
     at `CHANNEL_HANDLERS` (`:139`–`:146`) and on host A (`:393`);
   - those cases should iterate only the channels not yet landed;
   - for `nextKakshyaBindu`, assert `ok: true` with the engine function's value for `REQUESTS.nextKakshyaBindu`
     (`:104`), through both hosts;
   - the browser-preview case (`:134`) is unchanged.
   - **Applied** (seen in Port-C fix round 2): the file's header cites "IR-AV item 4", `nextKakshyaBindu` is in its
     engine table, and its cases expect `ok: true` with the engine's value through both hosts. For
     `nextKakshyaBindu` only the browser-preview case still expects NOT_IMPLEMENTED.
5. **Spec folds** (INT, 2B):
   - strength §A3: drop "The source of this order is **UNVERIFIED**" and cite transits §6.1 (PD 23.16–19; SS 12.31),
     as T §0.3 already asks;
   - strength §A4 and §A5: a pointer to IR-AV §3 for the branch ids;
   - transits §6: a §6.6 "Next bindu entry", pointing to IR-AV §2;
   - unknown-time §7.2, the `ashtakavarga.*` row: "a graha's `prastara` key is listed iff its sign changes; `As` iff
     the Lagna takes two signs, and `ashtakavarga` iff any `ashtakavarga.*` key is listed (IR-AV §6.3, §6.1)";
   - ARCHITECTURE: "Extension: av-trace-ext" from §9.
6. **`src/engine/unknownTime.ts` and `oracle/py/unknown_time.py`** (IC §18.9; INT): IR-AV makes one targeted edit in
   each file, for ruling C9's cell keys (§6.5). In `unknownTime.ts` it is in `d1StateKeys`: each contributor's distinct
   columns are kept during the walk, and the cell keys are read from them after it. Its oracle twin makes the same edit
   in `unknown_time.py`'s D1 state walk (item 16). No other code in either file changes, and IR-BT's VA2 code is not
   touched. AV6's per-contributor keys are the shipped W14 code (§6.1), and IR-AV's AV6 tests are in its own new files
   (§11).
   - Changed in Port-C (ruling C9): this item said IR-AV makes **no edit** to either file, so that IR-BT could hold
     both for 2A-1 without serialising with IR-AV. That held until ruling C9.
   - Asked of INT (`docs/spec/redesign/IC.md` §18.9, filed in Port-C fix round 5): its "**Closed:**" sentence cited
     this item for "IR-AV edits neither file". Replace "AV6 is the shipped W14 code, so IR-AV edits neither file
     (IR-AV §14 item 6) and IR-BT alone edited them, for VA2 (IR-BT §14 item 4)." with "IR-BT edited both files for
     VA2 (IR-BT §14 item 4), and AV6's per-contributor keys are the shipped W14 code. Ruling C9 (Port-C) adds one
     targeted IR-AV edit in each, the cell keys of the D1 state walk (IR-AV §6.5, §14 item 6). Both packages now edit
     the two files, each only its own lines: IR-BT the Viṃśopaka walk, IR-AV the D1 walk's prastāra lines."
     **Applied** (seen in Port-C wave 3): IC §18.9's **Closed:** sentence carries the new text, and the old sentence
     is gone.
   - The oracle twin's edit has landed (seen in Port-C wave 3): `unknown_time.py:2755–2761` (lines as of Port-C wave
     3, fix round 1) adds the cell keys beside each contributor's key in the D1 walk (item 16).
7. **`src/engine/transits.ts`** (E13a's, now INT's): no edit. AV1 imports only its exports (§8). If a later package
   wants the ledger's guided refine for AV1, that is an export request then.
8. **S10 (2A-4) notes** (INSTRUMENTS-PORT S10; no file change now):
   - (a) Under an unknown time there is no trace and no AV1 (refused). The Śodhana stepper and the next-entry chip
     show their unavailable state, and the open slots follow AV6.
   - (b) The trine and pair grouping for the hub's per-trine and per-pair lines is S §A4's and §A5's fixed table. If
     the renderer needs it, it comes from a shared pure constant (an IK or INT request), never recomputed in the
     renderer.
   - (c) `next = null` means the search reached the ephemeris end (§2.3). The chip can say so with `searchEnd`.
   - (d) `kakshyaSource` replaces `RULE_SOURCE`. The strings are equal, so the swap is invisible. S10's T-EQ test
     asserts that the rule line shows `chart.ashtakavarga.kakshyaSource`; IR-AV's tests pin the string by AV4-SRC
     only.
   - (e) `bavOffsets` feeds the Stamp. Its identity with `prastara` was S10's T-EQ check (`stampHolds`); by ruling
     C92 it is the engine's flag `bavOffsetsHold` (§4.1), which S10 reads in its place (item 18).
   - (f) AV1 can be slow under topocentric positions (§13: a Saturn search far from its next bindu slot measured
     893 ms on a loaded machine). The chip shows a pending state while the request runs and cancels it (§2.1 item 6)
     when the chart, the instant or the settings change.
   - (g) `next.motion` is the side the slot was entered from (§2.2), not the graha's vakra state. Anything that
     shows whether the graha is vakrī reads T §2's motion predicate (the transit snapshot's or the ledger's), never
     `motion`: under topocentric positions an entry inside the wobble can be `direct` while the graha is retrograde
     (AV1-VE-TOPO-GRAZE's second entry). If the chip shows the entry's direction, it words it as the side entered
     from.
9. **`test/transits/kakshya.test.ts`** (E13a's, now INT's): drop the `KAKSHYA_ORDER as ENGINE_KAKSHYA_ORDER` import
   from `@engine/ashtakavarga` and the assertion that compares it with the shared constant (the engine now
   re-exports that constant, §8). IR-AV then removes the re-export. **Applied** (fix round 3): the test imports only
   `@shared/astro/kakshya`, and IR-AV removed the re-export from `ashtakavarga.ts`.
10. **AV6's Lagna in other owners' documents** (fix round 1; §6.3 item 2). The Lagna is listed iff it takes two signs
    over the window, not always. In Guam's 2-s sliver no `ashtakavarga` key is listed (AV6-GUAM); a date-line window
    lists `As` when the Lagna changes sign inside it (Asia/Manila 1844-12-31 at 100° E: 1 h 23 min 52 s, `As`
    listed). Changed in Port-C fix round 4: this said that no `ashtakavarga` key is listed in the date-line slivers,
    which holds for the three named slivers (712 s, 139 s and 2 s) but not for date-line windows in general.
    - `docs/spec/redesign/IC.md:386–387` (IC / INT), and its copy at `docs/plan/INSTRUMENTS-PORT.md:855–856`: replace
      "As always;" with "As when the Lagna takes two signs over the window;", and replace "The record key
      'ashtakavarga' stays listed (the BAV and SAV take the Lagna's points)." with "The record key 'ashtakavarga' is
      listed iff some 'ashtakavarga.*' key is."
    - `docs/plan/INSTRUMENTS-PORT.md:595` (the AV6 row): replace "the Lagna always listed" with "`As` listed iff the
      Lagna takes two signs over the window (none listed in the date-line slivers, AV6-GUAM)".
    - `docs/plan/INSTRUMENTS-PORT.md:1040`: replace "the As slots always and" with "the As slots where AV6 lists `As`
      and".
    - `docs/plan/INSTRUMENTS-PORT.md:1253` and `:1268`: replace "(the As kakṣyā always)" with "(the As kakṣyā where
      AV6 lists `As`)".
    - `docs/plan/INSTRUMENTS.md:1130` (T1-05 States): replace "the As slot in every sign (the Lagna takes every sign
      over the day)" with "the As slot in every sign where AV6 lists `As` (the Lagna takes two signs over the window,
      which fails in the date-line slivers)".
    - `docs/plan/INSTRUMENTS.md:1782` (the AV6 row): replace "listed for the Lagna always" with "listed for the Lagna
      iff it takes two signs over `unknownTime.window`".
    - **Applied** (seen in Port-C fix round 2; the lines have moved): `IC.md:451–452` and its copy at
      `INSTRUMENTS-PORT.md:874–875`, `INSTRUMENTS-PORT.md:595`, `:1073`, `:1304–1305` and `:1320`, and
      `INSTRUMENTS.md:1174` and `:1879`. None of the five old phrases occurs in INSTRUMENTS-PORT.md, INSTRUMENTS.md,
      IC.md, IN-kakshya.md or unknown-time.md.
    - **Port-C fix round 4** (**applied**, seen in the Port-C close-out, 2026-12-15: INSTRUMENTS-PORT §5.3's AV6 row
      reads "(none listed in Guam's 2-s date-line sliver, AV6-GUAM)", and INSTRUMENTS T1-05 States "which can fail in a
      date-line window, AV6-GUAM", through item 16's T1-05 bullet; neither old phrase occurs in either file; open until
      Port-C wave 4, fix round 2). Two of the texts this item asked for state the slivers' case as a
      general rule of date-line windows, which a date-line window of hours, or even of minutes, contradicts (above;
      §6.3 item 2). No test and no `in_spec` literal reads either sentence:
      - `docs/plan/INSTRUMENTS-PORT.md` (INT), the AV6 row of the acceptance table (line 605 on 2026-12-14): replace
        "(none listed in the date-line slivers, AV6-GUAM)" with "(none listed in Guam's 2-s date-line sliver,
        AV6-GUAM)".
      - `docs/plan/INSTRUMENTS.md` (lead / INT), T1-05 States: superseded in Port-C wave 4, fix round 2, by item 16's
        T1-05 bullet, which replaces the whole sentence these words stand in and carries this change. This bullet
        asked to replace "which fails in the date-line slivers" with "which can fail in a date-line window, AV6-GUAM".
11. **`docs/spec/unknown-time.md` §3, the Length list (its third and fourth bullets; UT's owner, INT).** The list
    states the engine's `L = U1 − U0`. Its third bullet read "for example in tzdata: Antarctica/Macquarie 14 h
    (1899-11-01, 1948-03-25), Antarctica/Casey 16 h (1969-01-01), Antarctica/Mawson 18 h (1954-02-13),
    America/Danmarkshavn 21 h (1996-01-01) and Asia/Ust-Nera 21 h (1981-04-01)". Those are the engine's lengths under
    `lmtPolicy: 'zoneLmt'`: ICU's tzdata has zoneinfo's offsets on those days. Under the default `birthplaceLongitude`
    three of them are longer, because the clock reads the birthplace mean time 4λ until a zone's first `-00` line ends
    (astro-core §4.4 LM-3 step 4, LM-5): at the zone.tab coordinates, Macquarie 1899-11-01 is 24.60 h, Casey
    1969-01-01 23.37 h and Mawson 1954-02-13 22.19 h (§6.3 item 2; asserted in `test/unknown-time/av6.test.ts` under
    both policies). So the bullet is right under `zoneLmt` and wrong only in not naming the policy. The fourth bullet,
    "LMT-to-standard days differ by minutes or seconds (E15-V13)", holds only where the LMT is near the next offset.
    Under the default the LMT is 4λ, and the day an LMT line ends is 24 h less the jump from 4λ to the next offset:
    12.50 h at Antarctica/South_Pole (lon 0) on 1868-11-01 (§6.3 item 2).
    - **Do not apply** the replacement this item gave in Port-C fix round 1 ("in the engine's tzdata (ICU's):
      Antarctica/Macquarie 14.00 h (1948-03-25), …"). It ascribed the default's lengths to ICU's tzdata, dropped the
      `zoneLmt` lengths, and called the others zoneinfo-only days. All three were wrong.
    - In the third bullet, replace "for example in tzdata: Antarctica/Macquarie 14 h (1899-11-01, 1948-03-25),
      Antarctica/Casey 16 h (1969-01-01), Antarctica/Mawson 18 h (1954-02-13), America/Danmarkshavn 21 h (1996-01-01)
      and Asia/Ust-Nera 21 h (1981-04-01) (IR-AV §14 item 11; read with Python's zoneinfo, 2026-12-11)." with "for
      example, under `lmtPolicy: 'zoneLmt'` (tzdata's offsets, the same in ICU and in Python's zoneinfo):
      Antarctica/Macquarie 14 h (1899-11-01, 1948-03-25), Antarctica/Casey 16 h (1969-01-01), Antarctica/Mawson 18 h
      (1954-02-13), America/Danmarkshavn 21 h (1996-01-01) and Asia/Ust-Nera 21 h (1981-04-01). Under the default
      `birthplaceLongitude` the clock reads the birthplace mean time 4λ until a zone's first `-00` line ends (astro-core
      §4.4 LM-3 step 4, LM-5), so the length of the day it ends depends on the birthplace. At the zone.tab coordinates
      Macquarie 1899-11-01 is 24.60 h, Casey 1969-01-01 23.37 h and Mawson 1954-02-13 22.19 h. The other days named
      are the same under both policies (IR-AV §6.3 item 2, measured with `computeChart`). The date-line slivers of
      UT-4.1 are shorter still: 712 s (E15-V25), 139 s (E15-V26) and 2 s (E15-V28)."
    - In the fourth bullet, replace "LMT-to-standard days differ by minutes or seconds (E15-V13)." with
      "LMT-to-standard days differ from 24 h by the jump from the LMT to the zone's next offset. That is minutes or
      seconds where the LMT is near the next offset (E15-V13). Under the default `birthplaceLongitude` the LMT is the
      birthplace mean time 4λ, so far from the zone's meridian the jump is hours: Antarctica/South_Pole
      (Pacific/Auckland) on 1868-11-01 is 12.50 h at lon 0, and 24.15 h under `zoneLmt` (IR-AV §6.3 item 2)."
    - **Applied** (seen in Port-C fix round 3): the third and fourth bullets of UT §3's Length list carry both
      replacements word for word. Changed in fix round 3: this item gave the zoneinfo lengths as the engine's.
      Changed in Port-C fix round 1: it said "four other dates" for the five it lists. Changed in Port-C fix round 2:
      the round-1 wording ascribed the policy's effect to ICU's tzdata (above); this item now names the policy, and
      adds the fourth bullet.
12. **IR-AV's oracle twin** (`oracle/py/strength.py`, `oracle/tests/test_av_trace.py`, `oracle/tests/test_av6.py`;
    IR-AV +O):
    - AV1 in `strength.py` gains §2.4.1: `V_B` (Ma 0.05, Me 0.035, Ve 0.075, Ju 0.005, Sa 0.0025 °/d) and the
      64-step sub-grid on each wobble interval under topocentric positions for Ma–Sa, its points merged with the
      station in time order and repeated instants dropped, as §2.4's code block. A wobble interval is one whose ends
      differ in `retro_B` or where `|v_geo,B| < V_B` at either end: the geocentric sidereal speed, the one the motion
      predicate reads, never the topocentric speed of the chart's positions (§2.4, fix round 2).
    - `test_av_trace.py` asserts AV1-VE-TOPO-GRAZE (its second entry included: `motion` `direct` while `retro_B` is
      true, §2.2), AV1-TOPO-USER's Mars and Saturn passages (§2.6 item 5), the full Mo and Ju pairs of AV2-C7, and
      the `PARALLAX_RATE_BOUND` and sub-grid constants. Its `in_spec` literal for AV2-C7's Moon line still occurs in
      §10.2.
    - `test_av6.py` asserts AV6-GUAM (no `ashtakavarga` key), `As` listed iff the Lagna takes two signs, and the
      record key `ashtakavarga` listed iff some `ashtakavarga.*` key is (§6.1, §6.3), on the 23 charts of §11; and,
      with no column moving and no node changing sign, no key of the family. Under `planetsLagnaNodes` and
      `planetsNodes` a node's change of sign alone moves the record (§6.1), so the record key is not tied to the
      `prastara.<C>` keys.
    - `test_av6.py::test_av6_lagna_derived` recomputes §6.3 item 2's figures from `swe.houses_armc` as its "Derived"
      bullet states: 2.16 h at 0°, 3.25 h at 60°, 4.13 h at 66.45°, 4.25 h at 66.545° (ε = 23.45°), 5.77 h at 70°,
      8.45 h at 80°, 13.51 h at 85°, 12.04 h at 89.75°, and the maximum 13.80 h at 84.09°; and checks that each
      zoneinfo day the item names is longer than 13.8 h.
    - **Applied** by the oracle twin in fix rounds 2 and 3 (`strength.py` `_BinduTrack.wobble` and the `a + j·δ`
      sub-grid; `test_av_trace.py` `test_av1_wobble_constants`, `test_av1_topo_graze`, `test_av1_topo_user`,
      `test_av2_chart7`; `test_av6.py` `test_av6_charts`, `test_av6_lagna_derived`). Nothing here is pending.
    - Fix round 3 asks nothing new of the oracle's code. §2.4 now lets an implementation skip refining a crossing into
      a slot without a bindu; the oracle refines every crossing, which stays valid.
    - **Port-C fix round 2** (**Applied** by the oracle twin, seen in Port-C fix round 3: `TZ_NAMED` and `TZ_DATED`
      hold the days below, `test_av6_short_days_complete` checks the list over `zoneinfo.available_timezones()`,
      1800–2399, and `test_av6_lmt_windows` the South Pole windows; tests only). §6.3 item 2 was rewritten: the
      engine's lengths now name `lmtPolicy`, and the item names more tzdata days and the LMT-era windows. Every
      sentence `test_av6_lagna_derived` reads with `in_spec` is kept word for word. Asked of `test_av6.py`:
      - `TZ_NAMED` and `TZ_DATED` gain the days the item now names: Asia/Yangon 21.5 h and Indian/Cocos 21.5 h
        (1942-05-01), Pacific/Nauru 21.5 h (1945-09-08), Antarctica/Troll 22 h (its shortest; 2024-03-31) with its
        26-h day 2024-10-27. Each is longer than 13.8 h.
      - The item now says the list of days shorter than 22 h is complete over 1800–2399. `_day_lengths` reads
        1800–2100. Check the claim over all of `zoneinfo.available_timezones()`, 1800–2399: every day shorter than
        22 h that keeps the date sequence is one the item names (Asia/Rangoon is a link to Yangon), and the shortest is
        Macquarie's 14 h.
      - The LMT-era windows of §6.3 item 2 (`_run` with `lmt_end` 1868-11-01T12:20:56Z, the end of New Zealand's
        LMT line in TZDB): Antarctica/South_Pole 1868-11-01 at (−89.99°, 0°) is 12.50 h with `prastara.As` listed
        under the default, and 24.15 h under `zoneLmt`; at (−84.09°, 10°) it is 13.17 h with `As` listed.
    - **Port-C fix round 3** (**Applied** by the oracle twin, seen in Port-C fix round 5: `CASEY_21` is the
      exemption of `test_av6_short_days_complete`, `TZ_DATED` holds 2010-03-05 and 2023-03-09, `CASEY_27` and
      `test_av6_lagna_derived` check the 27-h days, and `test_av6_dateline_windows` runs the Manila windows; tests
      only, no rule of the oracle's code changes). §6.3 item 2 and §6.4 were
      corrected; every sentence `test_av6.py` reads with `in_spec` is kept word for word ("Casey from 2009-10-18 on"
      is now followed by the eight dates). Asked of `test_av6.py`:
      - In `test_av6_short_days_complete`, the exemption "Casey's 21-h days from 2009-10-18 on" becomes the eight
        dates §6.3 item 2 names (2009-10-18, 2011-10-28, 2016-10-22, 2018-10-07, 2019-10-04, 2020-10-04, 2021-10-03,
        2022-10-02), each 21 h, with none later through 2399.
      - The date-line windows of §6.3 item 2 (the bullet "A date-line change"; `_run` with the `lmt_end` of E15-V25,
        `LMT_END["E15-V25"]`), Asia/Manila at latitude 14.6° under the default `lmtPolicy`:
        1844-12-31 at lon 0 is 8.06 h and at lon −58° 11.93 h; 1844-12-30 at lon −58° is 12.07 h. In each `As` is
        listed iff the sampled Lagna takes two signs, and it is listed in all three.
      - `TZ_DATED` gains Casey's two dated 27-h days, 2010-03-05 and 2023-03-09 (27 h each by `_day_lengths`). The
        item's "each followed by a 27-h day when the clock went back" is checked too: between each two of the eight
        21-h days, and after the last, Casey has exactly one 27-h day, and these are 2010-03-05, 2012-02-22,
        2018-03-11, 2019-03-17, 2020-03-08, 2021-03-13, 2022-03-12 and 2023-03-09 (read with Python `zoneinfo`,
        Port-C fix round 3).
    - **Port-C fix round 4** (**Applied** by the oracle twin, seen in Port-C fix round 5: `DATELINE_WINDOWS` holds
      the three rows, `test_av6_dateline_windows` asserts the refusal at lon −60°, and `_iff_checks` the Moon's sign at
      `U1 − 10 ms`; tests only, no rule of the oracle's code changes). §6.1, §6.3 items 1 and 2 and
      §6.4 were corrected; every sentence `test_av6.py` reads with `in_spec` is kept word for word. Asked of
      `test_av6.py`:
      - The date-line windows of round 3 gain three rows, the same way (`LMT_END["E15-V25"]`, Asia/Manila at
        latitude 14.6°, the default `lmtPolicy`): 1844-12-31 at lon 100° is 5032 s (1 h 23 min 52 s);
        1845-01-01 at lon −60° is 12.06 h and at lon −85° 13.73 h. In each `As` is listed iff the sampled Lagna
        takes two signs, and it is listed in all three. 1844-12-31 at lon −60° is refused (UT-4.1: the clock leaves
        the date before its noon).
      - §6.3 item 1's second caveat (a Moon sign boundary less than 10 ms before U1). Where `test_av6_vectors` and
        `test_av6_charts` check "`prastara.<C>` listed iff `bodies.<C>.sign`", assert its premise: the Moon's
        sidereal sign at `U1 − 10 ms` equals its sign at `_samples`' last instant, `U1 − 1 ms`, so no Moon sign
        boundary lies in the last 10 ms of those windows.
    - **Port-C fix round 6** (**Applied** by the oracle twin, seen in Port-C wave 3: `VECTORS` at
      `test_av6.py:105–112` prints the four clocks, `_local_jd` at `:146–154` converts with `swe.utc_to_jd(…)[1]`, and
      `test_av6.py` passes; tests only, no rule of the oracle's code changes). §10.5's four sign-change times
      are now civil times, UTC plus the zone's offset, rounded to 0.1 s; they were the UT1 Julian date read as a clock
      (§10.5's change note). `test_av6.py` enshrines the same slip: `_local_jd` passes the zone clock, converted to
      UTC, to `swe.julday`, which reads it as UT1, and `test_av6_vectors` compares that at 0.05 s with the bisected
      crossing, a UT1 Julian date. Asked of `test_av6.py`:
      - in `VECTORS` (`oracle/tests/test_av6.py:95–98` then), the clocks become `05:07:39.3` (AV6-CHN15),
        `20:04:48.6` (AV6-CHN16), `04:13:54.1` (AV6-DEL) and `04:24:43.0` (AV6-TRO), the strings §10.5's table now
        prints, so that the check "`<from> → <to> at <clock>` printed" finds them;
      - in `_local_jd` (`:134–141` then), convert the UTC clock to a UT1 Julian date with
        `swe.utc_to_jd(utc.year, utc.month, utc.day, utc.hour, utc.minute, utc.second + utc.microsecond / 1e6, 1)[1]`
        in place of `swe.julday`, so that the 0.05-s check compares UT1 with UT1. The AV6-DEL check against Drik's
        minute `(04:13, 04:14]` uses the same function and still holds (04:13:54.088).
      - Until both landed, `test_av6_vectors` failed on AV6-CHN15, CHN16, DEL and TRO: the old clocks were no longer
        printed, and the new ones read as UT1 were 0.125–0.467 s early.

13. **The browser-preview mock** (`src/renderer/src/mock/engineLite.ts`, `ashtakavarga()`; INT).
    §4 and §5 make `bavOffsets` and `kakshyaSource` present on every chart, and the mock's result has neither. In
    `ashtakavarga()`'s returned object, add `kakshyaSource: 'Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31'` (§5,
    letter for letter, U+2013 in "16–19") and `bavOffsets: { variant: s.strength.ashtakavarga.bavVariant, table }`,
    where `table[T][C] = houses(T, C)` for T in SEVEN and C in CONTRIB, in those key orders: the mock's own house
    table, ascending, so that the mock's offsets rotated by its signs give its own `prastara` (§4's identity). Without
    them S10's rule line has no source in the preview once it reads `chart.ashtakavarga.kakshyaSource` (item 8(d)).
    As filed, the mock's trace (`shodhanaTrace`) was to stay absent, its trikoṇa and ekādhipatya rows then being
    approximations without branches, so that S10 would show the Śodhana stepper's unavailable state in the preview
    (item 8(a)); the next bullet records what superseded that. Filed in fix round 3; open in Port-C fix rounds 1 and 2.
    **Applied** (seen in Port-C fix round 3): `ashtakavarga()`'s returned object has `bavOffsets: { variant, table }`
    and `kakshyaSource`, whose code points equal `KAKSHYA_SOURCE`'s in `src/engine/ashtakavarga.ts`;
    `test/ui/mock-api.test.ts` asserts both under all three variants (the source equal to `KAKSHYA_SOURCE`, the offsets
    rotated by the mock's signs equal to its `prastara`).
    - **The trace, superseded in Port-C** (S10's request, IN-kakshya §12; seen in Port-C wave 4, fix round 1,
      2026-12-14). The mock now reduces its own BAV rows by the engine's rules (strength §A4 and §A5, with §3's branch
      ids and §3.4's `nodes` member) and carries `shodhanaTrace` under a known birth time; under an unknown one it is
      absent, as the engine's (§3.5). `test/ui/mock-api.test.ts` holds the trace equal to the engine's
      `shodhanaTraceOf` on the mock's rows, signs and settings, under six śodhana settings on 40 known-time charts
      each, with every ekādhipatya branch and the `nodes` member seen, and asserts it absent on an unknown-time chart.
      So the preview's Śodhana stepper steps the mock's trace under a known time, and shows its unavailable state only
      under an unknown one. Until Port-C wave 4, fix round 1, this item said that the trace stays absent and that the
      test asserts its absence.
    - Asked of INT (`docs/spec/redesign/IC.md` §7.3, the paragraph on the mock's AV3 and AV4; item 18's INT bullet
      edits the same paragraph): replace "Its `shodhanaTrace` stays absent, because its śodhana rows are approximations
      without branches: S10 shows the Śodhana stepper's unavailable state in the preview, as under an unknown birth
      time." with "Its `shodhanaTrace` is present under a known birth time and absent under an unknown one: the mock
      reduces its own BAV rows by the engine's rules, and `test/ui/mock-api.test.ts` holds the trace equal to the
      engine's `shodhanaTraceOf` on the mock's rows, signs and settings (S10's request, IN-kakshya §12; IR-AV §14 item
      13)."
    - Asked of S10 (`docs/spec/redesign/IN-kakshya.md` §15, the bullet "Without a trace"): replace "(an unknown birth
      time, IR-AV §3.5; the mock preview)" with "(an unknown birth time, IR-AV §3.5, in the app and in the mock
      preview)". §12's INT bullet already records the trace as landed in the preview.
    - **Status in the Port-C close-out** (read 2026-12-15, after IN-kakshya.md's write of 18:36). Every request of
      this item has landed. INT's IC §7.3 replacement is **applied**: IC.md (written 2026-12-14 23:20) no longer says
      that the mock's `shodhanaTrace` stays absent; its §7.3 paragraph says the trace is present under a known birth
      time and absent under an unknown one, held equal to the engine's `shodhanaTraceOf`, and that the preview's Stamp
      is offered where the app offers it. S10's IN-kakshya §15 replacement is **applied**: §15's bullet "Without a
      trace" reads "(an unknown birth time, IR-AV §3.5, in the app and in the mock preview)", and the old text no
      longer stands. Until the close-out this status listed S10's replacement as open: the old text still stood once
      after IN-kakshya.md's writes of 2026-12-14 19:36 and 2026-12-15 09:28.
    - Asked of INT besides (IC §17, the line on `test/ui/mock-api.test.ts`, which names only AV3 and AV4 while the test
      also holds the mock's trace and its flag): replace "the mock's AV3 and AV4 (§7.3; IR-AV §14 item 13)." with "the
      mock's AV2, AV3 (with `bavOffsetsHold`) and AV4 (§7.3; IR-AV §14 items 13 and 18).". **Applied** (seen in the
      Port-C close-out, 2026-12-15; IC.md written 2026-12-15 05:04): IC §17's line on `test/ui/mock-api.test.ts` reads
      the new text, and the old text no longer stands.
14. **The AV request names in the instrument spec** (`docs/plan/INSTRUMENTS.md`, T1-05 Data and the request table;
    lead / INT). The table names a field and a call shape the contract does not have (IC §4; INSTRUMENTS-PORT §5.4),
    and S10 reads T1-05:
    - T1-05 Data (the text "**AV3** `bavOffsetTable`") and the request table's AV3 row: replace `bavOffsetTable` with
      `bavOffsets` (`AshtakavargaResult.bavOffsets`, §4).
    - The request table's AV1 row: replace `nextKakshyaBindu(chartId, body, instant)` with
      `nextKakshyaBindu({ input, settings, body, jdUt })` (`NextKakshyaBinduRequest`, IC §4; §2.1).
    - **Applied** (seen in Port-C fix round 5): `docs/plan/INSTRUMENTS.md` has neither `bavOffsetTable` nor
      `nextKakshyaBindu(chartId`. T1-05 Data (line 1257) and the request table's AV3 row (line 2091) read `bavOffsets`,
      and its AV1 row (line 2089) reads `nextKakshyaBindu({ input, settings, body, jdUt })`. This item said all three
      names were still there in Port-C fix rounds 1 to 3.
15. **UT-4.1's date-line window** (`docs/spec/unknown-time.md`, UT-4.1, the bullet "**A window without noon**"; UT's
    owner, INT; filed in Port-C fix round 3). The bullet's first sentence says such a date was skipped "all but a few
    seconds or minutes". That holds near the zone's mean-time meridian only. Under the default `lmtPolicy`, at a
    birthplace west of it, the date runs from the jump to 24:00, 8:03:52 − 4λ for Asia/Manila 1844-12-31 with λ in
    (−59.03°, 120.97°): 8.06 h at lon 0 and 11.93 h at lon −58° (§6.3 item 2, the bullet "A date-line change";
    measured with `computeChart` and asserted in `test/unknown-time/av6.test.ts`). Nothing the engine computes is
    wrong; only the stated length is.
    - Replace "is a date that a date-line change skipped, all but a few seconds or minutes." with "is a date that a
      date-line change skipped, all but a few seconds or minutes near the zone's mean-time meridian. Under the
      default `lmtPolicy`, at a birthplace far west of that meridian, the part kept is hours long, up to 12 h
      (Asia/Manila 1844-12-31 at lon 0: 8.06 h; IR-AV §6.3 item 2)."
    - In the bullet "West of it the sliver is at the end of the date", after "(Vigan: 139 s, E4c-P25)", add "; the
      farther west, the longer: 8:03:52 − 4λ, so 8.06 h at lon 0 and 11.93 h at lon −58°. West of −59.03° the clock
      leaves the date before its noon, and the date is refused as above".
    - **Port-C fix round 4** (filed with that round's §6.3 item 2 change; applied, last bullet). The addition above
      stops at the refused date; the next date has a length of its own west of −59.03°. At its end, after "and the
      date is refused as above", add "; the next date, 1845-01-01, then starts at the jump and keeps its noon, and
      lasts 8:03:52 − 4λ: 12.06 h at lon −60°, 13.73 h at lon −85° and 20.06 h at lon −179.9° (IR-AV §6.3 item 2,
      measured with `computeChart` and asserted in `test/unknown-time/av6.test.ts`)". The bullet "Under `zoneLmt` the
      date has no instant at all" is unchanged: its "lasts 24 h − 4 s" is Manila's own longitude, east of the cutoff.
    - Applied (INT, Port-C 2026-12-13): the round 3 and round 4 additions are in UT-4.1. The 20.06 h at lon −179.9° is
      measured with `computeChart` (20.0578 h) but not asserted in `av6.test.ts`, which asserts 12.06 h and 13.73 h,
      so UT-4.1 names the first two as asserted. The sentence that followed, "That date gives a chart", now names its
      date, "East of −59.03° 1844-12-31 gives a chart", since the 1845-01-01 clause stands between them.
16. **Ruling C9: the cell keys of §6.5** (filed in Port-C with the TypeScript landing). The TypeScript engine lists
    `ashtakavarga.prastara.<P>.<C>.<s>` since Port-C, and the oracle since Port-C wave 3. Ruling C53: nothing is held;
    the hub applies its parts in the barrier that carries IR-AV's C9 hunks (TypeScript and oracle), and the gate is
    green with all of them.
    - **Status in Port-C wave 3** (read 2026-12-13, after the hub's edits of 20:00–20:02; the open parts read again on
      2026-12-14). Every part below that a test or the cross-check reads has landed: the oracle twin, `STATE_KEY`,
      INT's three tests, IC §3, §4, §13 and §18.9, UT §7.2, INSTRUMENTS-PORT §5.4, and the consumers (S10, the
      Aṣṭakavarga view, S14 and the Transits view). The lead's two bullets below have **landed** too (seen in the
      Port-C close-out, 2026-12-15; both files last written at 12:07 that day): INSTRUMENTS-PORT §5.3's AV6 row and
      §5.4's last sentence, and INSTRUMENTS T1-05 Data, States and T-STATE, T1-03 States and the request table's AV6
      row carry the filed texts, and no old text of either bullet occurs. Until the close-out they were open, read by
      no test. One leftover is the lead's (the Lead / INT bullet on INSTRUMENTS-PORT below): §5.4's paragraph now says
      twice that S10 opens per cell. The evidence is in each bullet and in §9 (the cross-check).
    - **IR-AV's oracle twin** (`oracle/py/unknown_time.py`, `oracle/tests/test_av6.py`; IR-AV +O). **Applied** (seen
      in Port-C wave 3): the D1 state walk in `unknown_time.py` adds the cell keys beside each contributor's key
      (`ashtakavarga.prastara.%s.%s.%d`, after `ashtakavarga.prastara.%s`); in `test_av6.py`, `_keys` keeps the
      three-part keys as contributors, `_cells` reads the five-part ones, `test_av6_vectors` asserts §10.5's cells
      against the printed table and `expected.cells`, `_cell_checks` the per-cell soundness, completeness, rule and
      union on the 23 charts, and `test_av6_cell_runs` the 2 × runs counts under all three variants; `test_av6.py`
      passes. The filed text, for the record: in the D1 state walk, beside the line that adds
      `ashtakavarga.prastara.<C>` for each contributor (then `unknown_time.py:2729–2731`: `for ci, C in
      enumerate(st.CONTRIB): kv.add("ashtakavarga.prastara.%s" % …, [st.prastara(T, dl)[ci] for T in SEVEN])`), add
      for each T in SEVEN and each sign x in 0–11 the key `"ashtakavarga.prastara.%s.%s.%d" % (T, C_name, x)` with
      value `st.prastara(T, dl)[ci][x]`, where `C_name` is `As` for `La`. The keys then reach
      `indeterminate_conditional` with the rest, since the oracle lists the state keys without a family filter. That
      changes the dump, so it lands in the same round as the `STATE_KEY` change below; 100 cases with 0 mismatches on
      both, with cell leaves present. In `test_av6.py`:
      - `_keys` returns as contributors only the keys with three parts. When filed it returned `k.split(".")[-1]` for
        every `ashtakavarga.prastara.` key, which would read `8` from `ashtakavarga.prastara.Su.Mo.8`.
      - Assert §10.5's cells (each vector's `expected.cells` in `test/fixtures/external/IR-AV.json`), the union
        (`prastara.<C>` listed iff one of C's cells is) on the 23 charts, and §6.5 item 1's 2 × runs counts from the
        tables under all three variants.
    - **INT** (`src/engine/dumpExt/unknownTime.ts`, `STATE_KEY`, UT-12, in the same round as the oracle twin). Replace
      `prastara\\.\\w\\w` with `prastara\\.\\w\\w(\\.\\w\\w\\.\\d+)?`, so that `unknown-ext` compares the cell keys
      (§9). **Applied** (seen in Port-C wave 3): `STATE_KEY` has the new pattern, and the wave's 100-case cross-check
      has 0 mismatches on `unknown-ext`, 11 508 cell keys compared in 100 of 100 cases (§9). Before it landed, the
      same cases differed on `unknown-ext.indeterminate_conditional` in 100 of 100, the oracle's cell keys alone.
    - **INT** (`test/unknown-time/soundness.test.ts`, T4). **Applied** (seen in Port-C wave 3): the cell entry of
      the key-to-extractor map and the cell loop in `universe`. The filed text: the test fails as soon as the engine
      lists a cell, at its key-to-extractor check, with "indeterminate key ashtakavarga.prastara.Ju.As.0 is not in the
      key-to-extractor map" (the first cell key of the chart). Two changes:
      - after the `/^ashtakavarga\.prastara\.(\w\w)$/` entry of the key-to-extractor map, add
        `[/^ashtakavarga\.prastara\.(\w\w)\.(\w\w)\.(\d+)$/, (c, m) => c.ashtakavarga.prastara[g(m, 1) as 'Su'][g(m, 2) as 'Su'][Number(g(m, 3))]]`;
      - in `universe`, after the line that pushes `ashtakavarga.prastara.${C}`, add
        `for (const T of SEVEN_PLANET_IDS) for (const C of [...SEVEN_PLANET_IDS, 'As']) for (let s = 0; s < 12; s++) k.push(`ashtakavarga.prastara.${T}.${C}.${s}`)`.
    - **INT** (`test/unknown-time/w14-items.test.ts`). **Applied** (seen in Port-C wave 3): the cell facts in
      `avFacts` and in the Tromsø case's `facts`, and the three-part regex in the Chennai case. The filed text: the
      Chennai prastāra case read every key that starts `ashtakavarga.prastara.` as a contributor's key. That case and
      the D1 state-walk case after it (Tromsø 2026-07-21) compare the listed keys with the moved facts, and their fact
      maps have no cell facts. Two changes, the first in both maps:
      - in `avFacts`, and in the later case's `facts`, after the `ashtakavarga.prastara.${C}` line, add
        `for (const T of SEVEN_PLANET_IDS) for (const C of [...SEVEN_PLANET_IDS, 'As'] as const) for (let s = 0; s < 12; s++) out[`ashtakavarga.prastara.${T}.${C}.${s}`] = av.prastara[T][C][s]`;
      - in the Chennai case, replace the regex `/^ashtakavarga\.prastara\./` with
        `/^ashtakavarga\.prastara\.\w\w$/`.
    - **Evidence for the two INT test changes.** Before INT applied them, copies of the files patched with the filed
      diffs passed against the engine of each round (56 of 56 in Port-C fix round 6), and the unpatched files failed
      36 of 56. Port-C wave 3: the files carry the changes, and `soundness.test.ts`, `w14-items.test.ts` and
      `av6.test.ts` pass, 152 of 152 cases.
    - **INT** (`oracle/tests/test_unknown_time_items.py`; with the oracle twin's landing). **Applied** (seen in Port-C
      wave 3): the cells in `test_ashtakavarga_state_keys`'s `facts` and in `_av_facts`, and the three-part filter in
      `test_ashtakavarga_state_keys`. Before it landed, with the oracle twin's cell keys, the file failed 2 of 10
      cases (5 checks: `test_ashtakavarga_state_keys` and `test_polar_lagna_walk`); a copy patched with this text
      passed 10 of 10. The filed text: two cases read the `ashtakavarga.` keys against moved facts, and both fact maps
      need the cells:
      - `test_ashtakavarga_state_keys` (the Chennai case): in `facts` add
        `out["ashtakavarga.prastara.%s.%s.%d" % (T_, Cn, x)] = st.prastara(T_, sg)[ci][x]` for T_ in SEVEN, x in 0–11,
        with `Cn` the contributor's name (`As` for `La`); and compare `_listed(a, "ashtakavarga.prastara.")`
        filtered to keys with three parts.
      - `test_polar_lagna_walk` (Tromsø 2026-07-21): in `_av_facts` add the same cells.
    - **IC** (`docs/spec/redesign/IC.md`). **Applied** (seen in Port-C wave 3): §3's AV6 row, §4's AV6 comment,
      §13's AV6 line and §18.9 carry the texts below. In §3, the AV6 row: replace "keys `ashtakavarga.prastara.<C>`
      in `ChartResult.indeterminate`" with "keys `ashtakavarga.prastara.<C>` and `ashtakavarga.prastara.<P>.<C>.<s>`
      in `ChartResult.indeterminate`". In §4, the AV6 comment: replace "a graha C exactly when
      `bodies.<C>.sign` is listed." with "a graha C when `bodies.<C>.sign` is listed, up to the known limits of IR-AV
      §6.3 item 1 (a station within the interpolant's error of a sign boundary; a Moon ingress less than 10 ms before
      U1)."; and at the end of the comment add: "Per cell (ruling C9, IR-AV §6.5): 'ashtakavarga.prastara.<P>.<C>.<s>'
      (target P of Su–Sa, contributor C, sign s of 0–11, as prastara[P][C][s]) is listed exactly where that cell's
      bindu differs over the window; 'ashtakavarga.prastara.<C>' is listed iff one of C's cells is." In §13, the AV6
      line: replace "its `ashtakavarga.prastara.<C>` keys" with "its `ashtakavarga.prastara.<C>` keys
      and, once both twins list them, its cell keys". §18.9: item 6's replacement. (Port-C fix
      round 6: the first filings kept "a graha C exactly when `bodies.<C>.sign` is listed", which §6.3 item 1's two
      known limits contradict; `av6.test.ts` asserts one of them, the Moon ingress 1 ms before U1.)
    - **INT** (`docs/spec/unknown-time.md` §7.2, the `ashtakavarga.*` row). **Applied** (seen in Port-C
      wave 3): the row carries the three changes below. After
      "`ashtakavarga.prastara.<C>` (C a contributor, Su–Sa or As: its rows in all seven prastāras)," add
      "`ashtakavarga.prastara.<P>.<C>.<s>` (one cell of those rows: P's prastāra, C's bindu in sign s; IR-AV §6.5,
      ruling C9),". In the vectors, the family now holds cell keys too, so name the per-contributor keys: replace "of
      the `prastara` keys only `prastara.As` and `prastara.Sa`" with "of the per-contributor keys `prastara.<C>` only
      `prastara.As` and `prastara.Sa`", and "only `prastara.Mo` and `prastara.As`" with "of the per-contributor keys
      only `prastara.Mo` and `prastara.As`". After the vectors, add: "Per cell: 1980-03-15 lists 40 of Saturn's 84
      cells and all 84 of the Lagna's; 1980-03-16 lists 50 of the Moon's and all 84 of the Lagna's (IR-AV §10.5)."
      (Port-C fix round 5: the first filing left the two vector sentences as they were, which read as if no cell key
      were listed.)
    - **Lead / INT** (`docs/plan/INSTRUMENTS-PORT.md`).
      - §5.4, the paragraph "AV6 per cell (ruling C9; not yet in IC §4)". Once IC §4 carries it: "(ruling C9; IC §4,
        IR-AV §6.5)", and "The unknown-time engine will also list" becomes "The unknown-time engine also lists".
        **Applied** (seen in Port-C wave 3). The paragraph's last sentence, "Until S10's read side lands (ruling C57),
        a listed contributor opens every one of its slots.", was past once S10's read side landed (the S10 bullet
        below); replace it with "S10 opens the field's and the prastāra's slots per cell (`kxInput.open`, IN-kakshya
        §9)." **Applied** (seen in the Port-C close-out). The sentence before it already says "S10 then opens the
        field's and the prastāra's cells per cell (§6.2).", so the paragraph now says it twice. Asked of the lead
        (filed in the Port-C close-out): replace "S10 then opens the field's and the prastāra's cells per cell (§6.2).
        S10 opens the field's and the prastāra's slots per cell (`kxInput.open`, IN-kakshya §9)." with "S10 then opens
        the field's and the prastāra's slots per cell (`kxInput.open`, IN-kakshya §9; §6.2)."
      - §5.4, the copy of IC §4's AV6 comment: the same replacement as IC §4's, "a graha C exactly when
        `bodies.<C>.sign` is listed." becomes "a graha C when `bodies.<C>.sign` is listed, up to the known limits of
        IR-AV §6.3 item 1 (a station within the interpolant's error of a sign boundary; a Moon ingress less than 10 ms
        before U1)." (Port-C fix round 6.) **Applied** (seen in Port-C wave 3, in §5.4's copy of the comment).
      - §5.3, the AV6 row's acceptance (read 2026-12-14, `:605`): replace "the reference chart with an unknown time
        lists `As` only, Chennai 1980-03-16 lists `As` and `Mo`" with "the reference chart with an unknown time lists
        the contributor `As` only (and its 84 cells), Chennai 1980-03-16 the contributors `As` and `Mo`", and add at
        the end "; per cell (IR-AV §6.5): a cell is listed iff its bindu takes both values at 30-s steps, and
        `prastara.<C>` iff one of its cells is; Chennai 1980-03-16 lists 50 of the Moon's cells and not
        `prastara.Su.Mo.8`". (Port-C fix round 5: the first filing only appended, and left "lists `As` only", which
        the 84 cell keys contradict.) The same row's "(none listed in the date-line slivers, AV6-GUAM)" is item 10's.
        Half applied in Port-C wave 3 (the appended text was there, and "lists `As` only, Chennai 1980-03-16 lists `As`
        and `Mo`" still stood before it); **applied** (seen in the Port-C close-out): the row reads "lists the
        contributor `As` only (and its 84 cells), Chennai 1980-03-16 the contributors `As` and `Mo`".
    - **Lead / INT** (`docs/plan/INSTRUMENTS.md`; filed in Port-C wave 3, fix round 1). Two States paragraphs (and,
      since Port-C wave 4, fix round 2, T1-05 Data's AV6 entry) still describe what held before AV6 and its cells
      shipped: that the engine flags the whole record, and that a listed contributor opens every one of its slots. AV6
      lists the cells (§6.5) and S10 and S14 open per cell (the S10 and S14 bullets below). No test reads either
      sentence. **Applied** (seen in the Port-C close-out, 2026-12-15): T1-05 Data, States and T-STATE, the request
      table's AV6 row and T1-03 States carry the texts below, and none of their old texts occurs in INSTRUMENTS.md.
      - T1-05 Data (read 2026-12-15, line 1258): replace "**AV6** per-contributor unknown-time keys
        (`ashtakavarga.prastara.<C>`; States)" with "**AV6** per-contributor and per-cell unknown-time keys
        (`ashtakavarga.prastara.<C>` and `ashtakavarga.prastara.<P>.<C>.<s>`; States)".
      - T1-05 States (read 2026-12-15, lines 1263–1275). Changed in Port-C wave 4, fix round 2: the bullet asked only
        for the last two replacements below and for "; until AV6 ships the engine flags the whole `ashtakavarga`
        record, and every slot is open." to become "."; with those alone the paragraph would still open by saying that
        a graha whose sign changes opens all its slots, the Moon's whenever `moonSigns` has two entries, against its
        own later sentence and ruling C9 (Chennai 1980-03-16 lists 50 of the Moon's 84 cells; IN-kakshya §17's T-STATE
        and T1-03's replacement below are per cell). The first replacement also carries item 10's change to "which
        fails in the date-line slivers". No test reads the paragraph. Four replacements, each old text occurring once:
        - replace "a contributor's slots are **open** where its own prastāra column can change over the birth day: the
          As slot in every sign where AV6 lists `As` (the Lagna takes two signs over the window, which fails in the
          date-line slivers), and a graha's slot where that graha's sign changes during the day (the Moon whenever
          `unknownTime.moonSigns` has more than one entry)." with "a slot is **open** where its own prastāra cell can
          change over the birth day: only a contributor whose sign changes can open slots (`As` where the Lagna takes
          two signs over the window, which can fail in a date-line window, AV6-GUAM; a graha where its sign changes
          during the day, the Moon whenever `unknownTime.moonSigns` has more than one entry), and only in the cells
          whose bindu differs between its signs (ruling C9; IR-AV §6.5: on Chennai 1980-03-16 AV6 lists 50 of the
          Moon's 84 cells and all 84 of the Lagna's).";
        - replace "Which contributors are open is the engine's, never the renderer's (SCOPE W14): request **AV6** lists
          the key `ashtakavarga.prastara.<C>` for each open contributor C; until AV6 ships the engine flags the whole
          `ashtakavarga` record, and every slot is open." with "Which slots are open is the engine's, never the
          renderer's (SCOPE W14): request **AV6** lists the key `ashtakavarga.prastara.<C>` for each contributor C
          with an open slot.";
        - replace "Once IR-AV lands it, a slot is open exactly where its cell is listed," with "A slot is open exactly
          where its cell is listed,";
        - replace "; until then a listed contributor opens every one of its slots." with ".".
      - T1-05 T-STATE (read 2026-12-15, lines 1290–1294; added in Port-C wave 4, fix round 2, the same past tense):
        replace "the open slots are exactly those of the contributors AV6 lists (every slot before AV6), each a dotted
        stroke;" with "the open slots are exactly the cells AV6 lists (`ashtakavarga.prastara.<P>.<C>.<s>`, ruling C9),
        each a dotted stroke;", and replace "opens the As slots only, once AV6 ships; once the cell keys of ruling C9
        land, the open slots are exactly the listed cells (on Chennai 1980-03-16 the Sun's ring's Dhanus slot from
        Candra stays solid: a point all day)." with "opens the As slots only, and on Chennai 1980-03-16 the Sun's ring's
        Dhanus slot from Candra stays solid (a point all day)." IN-kakshya §17's T-STATE states the same.
      - The request table's AV6 row (read 2026-12-15, line 2094; added in Port-C wave 4, fix round 2): replace "| AV6 |
        per-contributor unknown-time keys |" with "| AV6 | per-contributor and per-cell unknown-time keys |", and
        replace "; until it ships the whole `ashtakavarga` key stands. Ruling C9 extends it to cells:" with ". Ruling C9
        extends it to cells:".
      - T1-03 States (read 2026-12-14, `:965–967`): replace "drawn where their contributor's prastāra column holds all
        day and as dotted `--caution` open dots where it is open (the Lagna's kakṣyā always, a graha's whose sign
        changes in the day; AV6); until AV6 ships the engine flags the whole record, so every kakṣyā is open." with
        "drawn where their prastāra cell holds all day and as dotted `--caution` open dots where AV6 lists the cell
        (`ashtakavarga.prastara.<focus>.<C>.<s>`, ruling C9, IR-AV §6.5)." The Lagna's kakṣyā is not open always (§6.3
        item 2: `As` is listed iff the Lagna takes two signs over the window), and S14 opens a dot iff its cell is
        listed (`kakshyaDots` in `strands/model.ts`, and the S14-A2 case of `strands.test.ts`).
    - **S10** (consumes the keys; IN-kakshya §12's read plan). The keys: `ashtakavarga.prastara.<P>.<C>.<s>` for P in
      Su–Sa, C in `Sa Ju Ma Su Ve Me Mo As`, s in 0–11; listed exactly where `chart.ashtakavarga.prastara[P][C][s]`
      changes over the day. A ring slot of target P, contributor C, sign s is open iff its key is listed, so
      `kxInput.open` becomes per cell, and the prastāra's varying cell takes the undetermined mark in place of its
      digit. `ashtakavarga.prastara.<C>` stays listed as the union, for a row head. **Applied** (seen in Port-C fix
      round 6): `prastaraCell(p, c, s)` in `src/renderer/src/model/ashtakavarga.ts` reads the cell key; `kxInput`'s
      `open` in `src/renderer/src/instruments/kakshya/model.ts` is
      `(g, c, s) => vm.whole || vm.prastaraCell(g, c, s)`; the Aṣṭakavarga view marks a prastāra cell by its own key
      (`cellOn` in `src/renderer/src/views/Ashtakavarga.tsx`); in `test/ui/instruments/kakshya.test.ts`, `cellKeys`
      and the S10-AV6 T-STATE cases open exactly the listed cells, and their contributor list keeps only the
      per-contributor keys (`.filter((x) => !x.includes('.'))`). Port-C fix round 5 still asked for the filter and for
      `kxInput.open` per cell.
    - **S14** (`src/renderer/src/instruments/strands/model.ts` `kakshyaDots`, and
      `test/ui/instruments/strands.test.ts` S14-A2). The focus graha's kakṣyā dots opened a whole contributor
      (`vm.prastara(c)`). By C9 a cell the tables fix for the day is never drawn open: open the dot of (focus, c, s)
      iff `ashtakavarga.prastara.<focus>.<c>.<s>` is listed, and in S14-A2 read the same key per dot. **Applied**
      (seen in Port-C fix round 6): `kakshyaDots` opens a dot iff `vm.whole || vm.prastaraCell(focus, c, s)`, and the
      S14-A2 case of `strands.test.ts` follows the rule per cell.
    - **The Transits view** (`src/renderer/src/views/Transits.tsx`, the kakṣyā column; its owner). The cell shows one
      prastāra cell, `prastara[body][lord][sign]` (its title: whether the kakṣyā lord gave the body a point in the
      sign). Under an unknown time it must be marked by that cell's key, not by the lord's contributor key: on Chennai
      1980-03-16 (AV6-CHN16) the Sun in Dhanu in the Moon's kakṣyā is `prastara.Su.Mo.8`, a point all day and not
      listed, while `prastara.Mo` is. Filed in Port-C fix round 6, which found it already **applied**: the
      `KakshyaCell`'s `varies` in `Transits.tsx` reads `av?.prastaraCell(r.body, r.kakshya.lord, r.sign)`, guarded by
      `r.kakshya.bindu !== null`, which excludes the nodes. The test that reads the mark (S14's, seen in the Port-C
      close-out): in `test/ui/instruments/strands.test.ts`, "the gocara table’s kakṣyā cell under an unknown time is
      marked by its own prastāra key: AV6-CHN16’s Sun in Dhanu in the Moon’s kakṣyā stands plain, each listed cell is
      marked with its words" renders the view's `GocharaTable` for AV6-CHN16 at 2027-01-08 12:00 UT. The Sun's row,
      in Dhanu in the Moon's kakṣyā (`prastara.Su.Mo.8`, a point all day, not listed, while `prastara.Mo` is), carries
      no varies mark, and each row whose cell key is listed carries it with its title and spoken words, so the case
      fails under the contributor-key rule. Until the close-out this bullet said that no test read the mark (none in
      `test/` named the cell's title on 2026-12-14).
17. **AV1's observer** (Port-C wave 3; S10's request in IN-kakshya §12 and §14; §2.1 item 4, §2.2, §2.6 item 6, §12
    Q12). The engine reads `req.observer` from that wave on. Absent and null mean the same, the birthplace (§2.1,
    §2.2), in the engine, the type and the validator.
    - **Status in Port-C wave 4** (read 2026-12-14). INT's three parts have **landed**: `NextKakshyaBinduRequest` in
      `src/shared/types/instruments.ts` declares `observer?: Place | null`; `nextKakshyaBinduRequest` in
      `src/main/validate/engine.ts` passes a place on and drops null; IC §4 and §6 carry both; and the observer case
      of `test/integration/instrument-contracts.test.ts` checks a place, null, absent and `lat: 91`. IR-AV then
      narrowed the entry's parameter type to `NextKakshyaBinduRequest` (§2.1, §8) and added the case through the IPC
      handler (§11). The copy of the type in INSTRUMENTS-PORT §5.4 (the lead's) is **applied** too (seen in the Port-C
      close-out, 2026-12-15): its `NextKakshyaBinduRequest` declares `observer?: Place | null` with IC §4's comment.
      Until then it was open (read in Port-C wave 4, fix round 1, unchanged).
    - **S10's two bullets below: Applied** (seen in Port-C wave 4, fix round 1, 2026-12-14). In
      `src/renderer/src/instruments/kakshya/requests.ts`, `observerOf` gives the pins' place under topocentric positions
      and null under geocentric ones, and `nextRequest` sends that place as `observer` and puts it in the request's key
      (`observerKey`), as does `knownKey`; the prefetch of AV1 (`registerPrefetch(KAKSHYA_ID, …)` in `Kakshya.tsx`)
      passes `transitPlace(chart, bus.place ?? home)`, the place the view asks with. The title "The next point is
      reckoned at the birthplace" is gone from `src/renderer` and `test/ui`. IN-kakshya §14 says the parallax moves
      the Moon's entry "by several hours between two observers (up to about 3.7 h, IR-AV §2.2)". Until this round
      this status said that `nextRequest` sent no observer, that the title stood, and that IN-kakshya §14 said "by up
      to about an hour for the Moon".
    - **INT** (`src/shared/types/instruments.ts`, `NextKakshyaBinduRequest`; IC §4). Add `observer?: Place | null`,
      with the comment "AV1 (IR-AV §2.2): the place the search observes from under topocentric positions; absent or
      null, the birthplace. Not read under geocentric positions." Then IR-AV narrows the entry's parameter type to
      `NextKakshyaBinduRequest`.
    - **INT** (`src/main/validate/engine.ts`, `nextKakshyaBinduRequest`; IC §6). Pass `observer` on when it is present
      and not null, checked as a place at `request.observer`, and drop a null one as an absent one is dropped: build
      the request as now, but in `const out: NextKakshyaBinduRequest = { … }`; then `const observer = r['observer']`,
      `if (observer !== undefined && observer !== null) out.observer = place(observer, 'request.observer')` and
      `return coalesceKey(r, out)`, as `transitSeriesRequest` passes `elongation` on. `optional` alone does not do it:
      it passes null on to `place`, whose `record` refuses null with "expected an object"
      (`src/main/validate/core.ts`). The validator's test (beside the `nextKakshyaBindu` rows of
      `test/integration/instrument-contracts.test.ts`): an observer with `lat: 91` refused with INVALID_INPUT at
      `request.observer.lat`, a valid one passed on unchanged, and `observer: null` passed on as a request without an
      `observer` member.
    - **IC** (`docs/spec/redesign/IC.md`; INT): §4, the `NextKakshyaBinduRequest` line, gains
      `observer?: Place | null` with the comment above; §6, the `nextKakshyaBinduRequest` row (now "`body`; `jdUt`"),
      becomes "`body`; `jdUt`; `observer` when present and not null, as a place at `request.observer` (null is dropped:
      like an absent one, the birthplace)". The copy of the type in INSTRUMENTS-PORT §5.4 (lead) follows.
    - **S10** (`nextRequest` in `src/renderer/src/instruments/kakshya/requests.ts`, `KxSky.nextAt` and `brRows` in
      `layout.ts`; IN-kakshya §14) once INT's part has landed: under topocentric positions ask with
      `observer: transitPlace(chart, at)`, the place the pins use, and add that place to the request's key; under
      geocentric positions send no observer, so one key serves every place. Then the bottom-right row's title "The
      next point is reckoned at the birthplace, <name>." goes, with its test. The prefetch of AV1
      (`registerPrefetch(KAKSHYA_ID, …)` in `Kakshya.tsx`) asks with the same observer
      (`transitPlace(chart, bus.place ?? home)`, as its GO4 request does), so that the view finds the prefetched
      answer.
    - **S10, now** (`docs/spec/redesign/IN-kakshya.md` §14, the sentence on AV1 at the birthplace; filed in Port-C wave
      3, fix round 2, after §2.2's bound). Replace "by up to about an hour for the Moon (an observer place for AV1 is a
      request, §12)" with "by several hours for the Moon (up to about 3.7 h between two observers, IR-AV §2.2; an
      observer place for AV1 is a request, §12)". The parallax moves the Moon's entry by up to about 3.7 h, not an
      hour (§2.2).
    - **IR-AV's oracle twin:** nothing. `next_kakshya_bindu` already takes any place, and `av_trace_ext` keeps the case
      chart's place (§12 Q12).
    - Changed in Port-C wave 3, fix round 2: the filing said `observer?: Place` and
      `optional(r['observer'], (x) => place(x, 'request.observer'))`. That refuses `observer: null` over IPC with
      INVALID_INPUT at `request.observer`, while the same request in-process searches from the birthplace (§2.1 item
      4; the observer case of `kakshya-next.test.ts`, "absent or null"). The file citations are now by symbol: the
      line numbers moved as other lanes edited the files.
18. **AV3's flag `bavOffsetsHold`** (ruling C92, Port-C wave 4; §4.1, §9, §11, §12 Q13). C92 makes S10's renderer
    comparison `stampHolds` an engine flag, which IR-AV adds with its oracle twin, its IC type and IC.md's rows. IR-AV
    made, in Port-C wave 4: the field and its comment in `src/shared/types/strength.ts`
    (`AshtakavargaResult.bavOffsetsHold?: boolean`); `bavOffsetsHoldOf` and the field in `src/engine/ashtakavarga.ts`;
    IC §3's AV2–AV4 row, §4's `AshtakavargaResult` block and §5's `AshtakavargaResult` row; and the tests of §11. The
    rest belongs to other owners.
    - **Status in Port-C wave 4, fix round 2** (read 2026-12-15 01:10). S10's bullet has **landed** (below), and so
      has INT's: `ashtakavarga()` in `src/renderer/src/mock/engineLite.ts` sets
      `bavOffsetsHold: mockBavOffsetsHold(prastara, table, signs)`, §4.1's rule over the mock's own fields and signs
      (each list integers in 1…12, strictly ascending; every s in 0…11); `test/ui/mock-api.test.ts` asserts it true,
      and the engine's `bavOffsetsHoldOf` true on the same fields, under all three variants and under a known and an
      unknown time, and the mock's rule false, with the engine's, for each fault §11 lists; IC §7.3 carries the clause. So the preview offers
      the Stamp where the app does. The mock's rule writes its own inclusive count (item 19). Until Port-C wave 4, fix
      round 2, this status listed INT's bullet as open.
    - **Status in the Port-C close-out** (read 2026-12-15, after `test/integration/dump.test.ts`'s write of 16:00).
      Every bullet below has landed:
      - the oracle twin's: `bav_offsets_hold(rows, table, signs)` in `oracle/py/strength.py`, which `av_trace_ext`
        emits between `bav_offsets` and `kakshya_source`, and `SECTION_KEYS` with the key, and the fault tests, in
        `oracle/tests/test_av_trace.py` (both written that day at 08:46 and 08:48; `test_av_trace.py` passes);
      - IR-AV's, in the same barrier (below);
      - INT's line in `dump.test.ts` (the INT bullet on `ORACLE_EXT_SECTION_KEYS`, below);
      - the lead's: §5.4's copy of `AshtakavargaResult` declares `bavOffsetsHold?: boolean` with IC §4's comment;
      - INT's mock now counts with GO6's `houseFrom` (item 19).
      The 100-case cross-check compares `av-trace-ext.bav_offsets_hold` in 100 of 100 cases with 0 mismatches (§9).
      Until the close-out the oracle twin's bullet was open (no flag under `oracle/`), IR-AV's leaf was held, and
      the cross-check compared no flag. Until INT's line landed (2026-12-15 16:00), this status listed it as open.
    - **IR-AV's oracle twin** (`oracle/py/strength.py`, `oracle/tests/test_av_trace.py`). Compute §4.1's flag in the
      oracle from the prastāra rows it computes for the case, `bav_offsets(variant)` and the case's D1 signs and
      Lagna, by §4.1's rule as written: for every T in SEVEN and C in CONTRIB (`La` read as `As`), the list is
      strictly ascending integers in 1…12, and each cell s equals 1 if `((s − sign_C) mod 12) + 1` is listed, else 0.
      `av_trace_ext` emits it as `"bav_offsets_hold"`, between `"bav_offsets"` and `"kakshya_source"` (§9). Tests:
      true on every §A8 chart under all three variants; false for each fault §11 lists (a cell flipped, a house
      dropped or added, a list out of order, a repeated house, a house 0, 13 or 1.5, a cell of 2 where no house is
      listed, a contributor's sign moved by one, a missing list, a missing row); and §9's key order.
      `VARIANTS['av-trace-ext']` is unchanged. (Port-C wave 4, fix round 1: "a missing row" added, as §11 and the
      TypeScript test have it.)
    - **IR-AV, in the same barrier as the oracle twin's** (`src/engine/dumpExt/avTrace.ts` and its test; §9). Add
      `bav_offsets_hold: boolean` to `DumpAvTraceExt` between `bav_offsets` and `kakshya_source`, emit it as
      `av.bavOffsetsHold` (the dump throws when it is absent, as for `bavOffsets`), and add the key to the two key-order
      checks of `test/strength/av-trace.test.ts`. Held until the oracle twin's lands, so that a one-sided leaf never
      fails the cross-check (§9). **Applied** in the Port-C close-out: `DumpAvTraceExt` declares
      `bav_offsets_hold: boolean` between `bav_offsets` and `kakshya_source`; `avTraceExtDump` emits
      `av.bavOffsetsHold` and throws "av-trace-ext: the chart has no bavOffsets, bavOffsetsHold or kakshyaSource" when
      one of the three is absent; `av-trace.test.ts` pins the five keys in both key-order checks, asserts the leaf
      equal to the chart's flag (true) and true in the canonical dump, and asserts the throw for each of the three
      fields removed.
    - **INT** (`test/integration/dump.test.ts`, `ORACLE_EXT_SECTION_KEYS`; filed in the Port-C close-out, with the
      leaf). The table pins every section's top-level keys in the oracle's order, so the case "every extension section
      is computed for every built-in case, with the oracle's top-level keys in order" failed on the five keys both
      twins now emit ("J2000-Ujjain av-trace-ext": the received keys have `bav_offsets_hold` after `bav_offsets`) until
      this bullet landed. Replace `'av-trace-ext': ['next_bindu', 'trace', 'bav_offsets', 'kakshya_source'],` with
      `'av-trace-ext': ['next_bindu', 'trace', 'bav_offsets', 'bav_offsets_hold', 'kakshya_source'],` (§9's order;
      `oracle/tests/test_av_trace.py` `SECTION_KEYS`). **Applied** (seen in the Port-C close-out, 2026-12-15;
      `dump.test.ts` written 16:00): `ORACLE_EXT_SECTION_KEYS` pins the five keys in that order, and the case passes.
    - **INT** (`src/renderer/src/mock/engineLite.ts` `ashtakavarga()`, `test/ui/mock-api.test.ts`, and IC §7.3's mock
      paragraph). The mock's chart carries `bavOffsetsHold` by §4.1's rule over its own `prastara`, its `bavOffsets`
      table and its signs (the Lagna's for `As`), never a constant, so that the preview offers the Stamp where the app
      does. The test asserts it true under all three variants, beside the offsets' rotation check. In IC §7.3, after
      "so that it rotated by the mock's signs gives the mock's `prastara`", add "; and `bavOffsetsHold` is IR-AV
      §4.1's rule over those two and the mock's signs, never a constant (IR-AV §14 item 18)". (Port-C wave 4, fix
      round 1: the filed clause said "§4.1's rule over those two", which in IC names IC's own §4.1, and left out the
      signs.) Item 13's IC §7.3 replacement edits the same paragraph, the sentence after this one. **Applied** (seen
      in Port-C wave 4, fix round 2, 2026-12-15): `ashtakavarga()` in `engineLite.ts` sets
      `bavOffsetsHold: mockBavOffsetsHold(prastara, table, signs)`, `mock-api.test.ts` asserts it true under all three
      variants and under a known and an unknown time, and IC §7.3 carries the clause. Until it landed the field was
      absent in the preview, and S10, reading it fail closed, did not offer the Stamp there; that was the preview's
      state from S10's landing (Port-C wave 4, fix round 1) to fix round 2.
    - **S10** (`src/renderer/src/instruments/kakshya/Kakshya.tsx` `stampOk`, `model.ts` `stampHolds`,
      `layout.ts`'s comment on the Stamp, `test/ui/instruments/kakshya.test.ts`'s `stampHolds` cases, and IN-kakshya
      §16 and its Deviations). The flag's name is `bavOffsetsHold`. Offer the Stamp iff
      `chart.ashtakavarga.bavOffsetsHold === true` (absent reads as false, fail closed), and remove `stampHolds`, the
      renderer's comparison; the Stamp's other readers of the natal signs and of `moves` are unchanged. The test: the
      Stamp is offered on a chart whose flag is true and not on one whose flag is false or absent. In IN-kakshya §16,
      the sentence on `stampHolds` becomes "and where the engine's `bavOffsetsHold` (IR-AV §4.1, ruling C92) is true";
      the Deviations bullet on `stampHolds` is resolved by C92 (option b) and goes.
      - **Applied** (seen in Port-C wave 4, fix round 1, 2026-12-14): `stampOffered` in `Kakshya.tsx` is
        `shodOffered && av.bavOffsetsHold === true`; `stampHolds` is gone from `src/renderer` and `test/ui`;
        `layout.ts`'s comment on the Stamp cites the flag; in `kakshya.test.ts` the case "S10-AV3 the Stamp is offered
        on a chart whose `bavOffsetsHold` is true, and not where it is false or absent" renders the card three times;
        IN-kakshya §16 reads the flag, and its Deviations keep no bullet on `stampHolds`.
    - **Lead** (`docs/plan/INSTRUMENTS-PORT.md` §5.4, the copy of `AshtakavargaResult`): after the `bavOffsets?` line,
      add `bavOffsetsHold?: boolean` with IC §4's comment. The same section's `NextKakshyaBinduRequest` line gains
      `observer?: Place | null` with IC §4's comment (item 17). **Applied** (seen in the Port-C close-out, 2026-12-15):
      §5.4's `AshtakavargaResult` declares `bavOffsetsHold?: boolean` after `bavOffsets?`, and its
      `NextKakshyaBinduRequest` declares `observer?: Place | null`, each with IC §4's comment.
19. **IR-SKY's R34: the flag's count is GO6's `houseFrom`** (IR-SKY's requests, R34, and its finding F4; filed in
    Port-C wave 4, review 1). **Applied** by IR-AV in Port-C wave 4, fix round 2: `bavOffsetsHoldOf` imports
    `houseFrom` from `@shared/astro/houseFrom` and reads the cell as `(listed >> houseFrom(s, signs[C])) % 2`, in place
    of its own copy `mod(s − signs[C], 12) + 1` (§4.1, §8; D24, INSTRUMENTS-PORT §5.4). `mod` stays imported for its
    other uses. No result changes: `computeAshtakavarga` refuses a sign outside 0…11 before it calls the rule, and
    `test/strength/av-trace.test.ts` asserts that the rule now throws `houseFrom`'s RangeError on such a sign (§11).
    - Asked of IR-SKY's owner (`docs/spec/redesign/IR-SKY.md`): in R34's row, "Open." becomes "Applied (IR-AV §14 item
      19, Port-C wave 4, fix round 2)."; in F4, `engine/ashtakavarga.ts:488` moves from **Open** to **Migrated**.
      **Applied** (seen in the Port-C close-out, 2026-12-15): R34's row ends "Applied (IR-AV §14 item 19, Port-C wave
      4, fix round 2)", and F4 lists `engine/ashtakavarga.ts` (`bavOffsetsHoldOf`) under **Migrated**.
    - Asked of INT (`src/renderer/src/mock/engineLite.ts`, `mockBavOffsetsHold`, which item 18's INT bullet added): the
      mock's rule has the same copy, `hs.includes(mod12(s - signs[c]) + 1)`. The file already imports `houseFrom`
      (D24: one implementation). Replace it with `hs.includes(houseFrom(s, signs[c]))`; behaviour-neutral, since the
      mock's signs and `s` are in 0…11. F4's grep, `mod\([^)]*, 12\) \+ 1`, does not match `mod12(…) + 1`, so F4 does
      not list it; the same file has other `mod12(…) + 1` counts (IR-SKY's to list, not this item's). **Applied**
      (seen in the Port-C close-out, 2026-12-15): `mockBavOffsetsHold` reads each cell as
      `row[s] === (hs.includes(houseFrom(s, signs[c])) ? 1 : 0)` for every s in 0…11, and IR-SKY's F4 lists the six
      other `mod12(…) + 1` copies of the mock, left to 2B.
