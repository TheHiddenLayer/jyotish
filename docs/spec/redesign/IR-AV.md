# IR-AV: the next bindu entry, the śodhana trace, the BAV offsets, the kakṣyā citation and the per-contributor unknown-time keys (AV1 `nextKakshyaBindu`, AV2 `AshtakavargaResult.shodhanaTrace`, AV3 `bavOffsets`, AV4 `kakshyaSource`, AV6 `ashtakavarga.prastara.<C>`)

Status: spec delta of Wave 2A package IR-AV (phase 2A-1; `docs/plan/INSTRUMENTS-PORT.md` §3.1, §5.3, §5.4;
`docs/plan/INSTRUMENTS.md` T1-05), written 2026-12-11 before any code. No unit spec section owns these five
requests. transits §6 owns the kakṣyā and its row for a transiting body. strength §A1–§A5 own the bindu tables, the
prastāra and the two śodhanas. unknown-time UT-7.1(d) and UT-7.2 own the state walk and its `ashtakavarga.*` keys.
This file reads all three and changes none of their values, so the rules live here. It is the single source for the
TypeScript engine and for the independent oracle:
- TypeScript: `src/engine/kakshyaNext.ts` for AV1, `src/engine/ashtakavarga.ts` for AV2–AV4,
  `src/engine/dumpExt/avTrace.ts`.
- Oracle: `oracle/py/strength.py`.

AV6 needs no code. The keys shipped with the Wave 2A residue (ruling W14, 2026-12-10) in `src/engine/unknownTime.ts`
and `oracle/py/unknown_time.py`. §6 states their rule, proves the two properties IC §4 claims for them, and adds the
tests. Two programmers working only from this text must produce the same `av-trace-ext` dump (§9).

The contract is IC's and is not changed here: `docs/spec/redesign/IC.md`
- §3 row 18 and the AV rows below it;
- §4 and §5 (the types);
- §6 (the validator);
- §7 (the stub);
- §13 (the dump key);
- §14 line 25 (the bench).

One type addition is requested from INT (§14 item 1). INT folds this file into the following, in 2B:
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
| PD | Mantreśvara, *Phaladīpikā*, tr. V. Subrahmanya Sastri (1950), ch. 23, as T §0.2 cites it (wisdomlib OCR, doc1621595) | ślokas 16–19 (wisdomlib pp. 300–301): the bindu's effect is timed by the transit through the kakṣyā; the eight lords from Saturn to the Lagna [VERIFIED] |
| SS | *Sūrya Siddhānta*, tr. E. Burgess (1860), swaveda.com ch. 12 | v. 12.31: the orbit order Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon [VERIFIED] |
| BPHS-S2, BJ | R. Santhanam (tr.), BPHS vol. 2 ch. 66–68; Varāhamihira, *Bṛhat Jātaka* ch. 9 (Neely) | as quoted [VERIFIED] in S §A1, §A2.1, §A2.2, §A4, §A5 |
| PVR | P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach*, ch. 12 | as transcribed and checked against the book text [VERIFIED] in S §A8.1 (Chart 6: BAV, Sun's and Mercury's printed prastāra), §A8.2 (Chart 7: BAV, SoAV and pindas, p. 165), §A8.4 (Examples 40, 41, p. 157–158), §A8.4b (Example 42, pp. 158–159) |
| PAC-NL26 | Positional Astronomy Centre (IMD, Kolkata), daily nirayana longitudes at 0h TT, 2026 | the tables as retrieved for E13a (T §0.2; SHA-256 in E13A-X), rows read 2026-12-11 from that retrieval; no new download |
| E13A-X | `test/fixtures/external/E13a.json` | PAC-SU-2026, PAC-ME-2026, PAC-ME-LOOP-90, PAC-VE-LOOP-180, PAC-SA-2026 (events and tolerances) |
| DRIK-DP | Drik Panchang, day panchang, New Delhi, as quoted [VERIFIED] in astro-core §1.4.13 and `test/fixtures/external/E12.json` (E12-X-M09) | the 04/06/2024 page: the Moon in Meṣa until 04:14 on 5 June 2024 |
| SWE | pyswisseph 2.10.03 with `resources/ephe`, Lahiri, geocentric, mean node, `swe.utc_to_jd` for UT1 | the derived vectors of §10, worked by the method of §10.0 from this text, T, S and UT only (no repository code) |

What the sources say, in short:
- **The kakṣyā times the bindu.** [VERIFIED PD 23.16, Sastri, wisdomlib p. 300] "the effect will occur in the
  transit over the particular division". PD 23.18–19 give the eight lords from 0° of a sign: Saturn first, then by
  orbit, the Lagna last. SS 12.31 gives the orbit order. So T §6.1's `KAKSHYA_ORDER` is sourced, and the
  "UNVERIFIED" tags on it in S §A3 and in `ashtakavarga.ts` are stale (§8, §14 item 5).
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
    settings snapshot of the natal chart, so topocentric positions apply iff `core.positions.topocentric`, with the
    natal place as the observer, exactly as `transitLedgerForChart` uses it.
  - `retro_B(t)` is T §2's motion predicate: for Ma–Sa it is `v_geo,B(t) < 0`, the geocentric sidereal speed. For
    Su and Mo it is always false.
- **Time.** Instants are JD UT (`JdUt`, float64), and `1 ms = 1/86 400 000 d`. `jdUtMin` and `jdUtMax` are
  `ephemerisRange()`'s (JD 2378496.548 … 2597641.493).
- **Purity.** Every result is a pure function of `(input, settings)` and the request's own fields. Nothing is written.

---

## 2. AV1: the next bindu entry (`nextKakshyaBindu`)

### 2.1 Request and refusals

The signature is `nextKakshyaBindu(req: NextKakshyaBinduRequest, opts: { signal?: CancelSignal } = {}):
NextKakshyaBindu` (IC §4). The validator is IC §6: `body` is one of `PLANET_IDS`, and `jdUt` is a number in
`[JD_UT_MIN, JD_UT_MAX]`. The engine checks, in this order, and throws `TransitError` with the code given:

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
4. **Chart errors.** Any error that `computeChart(input, settings, { sensitivity: false })` raises is raised
   unchanged.
5. **Cancellation.** `opts.signal` is read before the search and at least once every 1 000 ephemeris evaluations
   (`CANCEL_CHECK_EVALS`, T §1.4). An aborted signal throws `CANCELLED`, with the message
   `The next-bindu search was cancelled`, and no partial result is returned.

### 2.2 The rule (normative)

Let `B` be the requested body (one of SEVEN), `t₀ = req.jdUt`, and `P` the prastāra of
`computeChart(input, settings, { sensitivity: false })`.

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
        e = bisect(kc ∘ λ_B, x, y)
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

  AV1 uses it everywhere. Two implementations that see the same longitudes then evaluate the same instants and return
  the same entry. It costs about 27 evaluations per crossing, about 2 ms at most per search (§13).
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
  (6.20–21.44 °/d) was measured up to 78.2° N (T §3.1), and the parallax shrinks as the latitude grows, so the grid
  bound holds at every latitude. The geocentric search does not read the place.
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
- The field is present on every chart with a known birth time and absent under an unknown one (§3.5).
- **Open acceptance item (fix rounds 1 and 2).** Today no computed chart carries the field. `chart.ts` calls
  `computeAshtakavarga` without `{ trace }` until INT applies §14 item 2, and the cross-check reaches the trace only
  through `shodhanaTraceOf` (§9). AV2 counts as delivered when that edit lands together with IR-AV's follow-up
  (§14 item 2): the presence tests of §11, and the dump reading the chart's own field. At fix round 2 neither §14
  item 1 nor item 2 had landed, so the follow-up is still pending.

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

### 3.4 The nodes as occupants (normative; carried in the result once INT adds the member, §14 item 1)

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

`bavOffsets` and `kakshyaSource` do not depend on time and are present on unknown-time charts too.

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

## 6. AV6: the per-contributor unknown-time keys (`ashtakavarga.prastara.<C>`)

### 6.1 The rule (normative; shipped, unchanged)

The rule is UT-7.2's `ashtakavarga.*` row with the state walk of UT-7.1(d). For each contributor C in CONTRIB:
- a state is a piece `[ta, tb)` of the window together with each sign L of Λ;
- `computeAshtakavarga` runs with the state's D1 signs and L as the Lagna's sign;
- the key `ashtakavarga.prastara.<C>` takes on each state the value `[P[T][C] for T in SEVEN]`, the 7 × 12 column;
- the key is listed iff the values over all states are more than one.

The record key `ashtakavarga` is listed iff some `ashtakavarga.*` key is: a `prastara.<C>` key, or, under the
occupants `planetsLagnaNodes` or `planetsNodes`, an ekādhipatya or pinda key moved by a node's change of sign.
- The BAV, the SAV and the trikoṇa rows read only the columns.
- The ekādhipatya rows also read the occupied signs (S §A5), and the pindas read the ekādhipatya rows (S §A6). Under
  those two settings Rāhu and Ketu are occupants, and no column carries their signs.
- So a window in which a node changes sign and no contributor does lists `ashtakavarga.ekadhipatya.*` keys and the
  record key with no `prastara.<C>` key, when the node's move changes a pair. In every window UT-3 accepts other than
  the date-line slivers `As` is listed anyway (§6.3 item 2), so this can happen only in a sliver.
- Under `planetsLagna` and `planetsOnly` the record key is listed iff some `prastara.<C>` key is.
- When `As` is listed, the BAV and SAV take the Lagna's points.
- In a window where no column varies and no node changes sign, no key of the family is listed (AV6-GUAM, §6.3 item 2).

This is the code of `unknownTime.ts` (`d1StateKeys`, the `kv.add('ashtakavarga.prastara.' + C, …)` line and the
`out.some(…)` line after the walk) and `unknown_time.py` (the same key, `La` written `As`). IR-AV changes neither
(§14 item 6). Changed in fix round 1: this paragraph said the record key "stays listed", which the date-line slivers
contradict. Changed in fix round 2: it said the record key is listed iff some `prastara.<C>` key is, which the nodes
as occupants contradict.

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
   column, since it reads only C's sign. UT's `bodies.<C>.sign` lists the same fact from C's arc (UT-7.1(a)), so
   `prastara.<C>` is listed iff `bodies.<C>.sign` is.
   - One caveat. The arc is closed and conservative at a station, while the state walk reads a Hermite interpolant
     (error about 4e-10°, UT-7.1(d)). So the two can differ only when a station's extreme longitude lies within that
     error of a sign boundary.
   - In that case the prastāra key follows the state walk, which is normative here, and the sign key follows the arc.
   - No such case occurs in the vectors or in the 30-s soundness sweep (§11).
2. **The Lagna contributor `As` is listed iff Λ, the set of the Lagna's signs over the window, holds at least two
   signs** (by the lemma). That holds for every window longer than the Lagna's longest stay in one sidereal sign,
   which is at most 13.8 h at any latitude (derived below). UT-3 accepts shorter windows: the
   date-line slivers of UT-4.1, 712 s at 118° E (E15-V25), 139 s at Vigan (E15-V26) and 2 s at 144.74° E on Guam
   (E15-V28). In a sliver, `prastara.As` is listed only if a sign change of the Lagna falls inside it. When no graha
   and no node changes sign either, no `ashtakavarga` key is listed (AV6-GUAM: the Lagna stays in Vi; §6.1 for a
   node).
   - **The windows UT-3 accepts** (UT §3). Ordinary days are 23–25 h, and the St John's double-daylight days of 1988
     are 22 h and 26 h. tzdata also has shorter clock-change days. Antarctica/Casey, America/Danmarkshavn
     (1996-01-01) and Asia/Ust-Nera (1981-04-01) have 21-h days, Casey from 2009-10-18 on. Mawson (1954-02-13) has an
     18-h day, and Davis and Vostok have 17-h days. Casey 1969-01-01 is 16 h, and Antarctica/Macquarie 1899-11-01 and
     1948-03-25 are 14 h. These are the days when an Antarctic zone leaves `-00`. A repeated date is about 48 h. All
     of these are longer than 13.8 h. Only the slivers are shorter. (Derived from the system tzdata through Python
     `zoneinfo`, 1800–2100: days shorter than 23 h, the length being the time from D 00:00 to D+1 00:00 on the zone
     clock. The engine reads ICU's tzdata, and a zone that differs there changes a length, not the bound.)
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
  04:24:43 CEST) adds `prastara.Mo` (§10.5).
- **A short clock-change day**: 14 h to 22 h (Antarctic zones, Casey 2009-10-18 21 h; St John's 1988, E15-V11), or 26 h.
  The lists follow the window. Each of these windows is longer than the Lagna's longest stay in one sign, so `As` is
  listed (§6.3 item 2).
- **A date-line sliver** (UT-4.1; E15-V25, V26, V28). The window lasts seconds to minutes. `prastara.As` is listed
  only if the Lagna changes sign inside it. On Guam 1844-12-31 (2 s) nothing changes sign, so no `ashtakavarga` key
  is listed, not even the record key (AV6-GUAM). The Lagna's degree still varies, so `lagna` is listed. A sliver in
  which only a node changes sign would list ekādhipatya and pinda keys and the record key under `planetsLagnaNodes`
  or `planetsNodes`, with no `prastara.<C>` key (§6.1). None of the three slivers has one: all fall on 1844-12-31,
  when Rāhu stood at 221.2° (mean node; 222.5° true), more than 11° inside Vṛścika (derived, SWE, Lahiri, at each
  window's two ends).
- **A repeated date** (about 48 h, UT §3). The Moon may change sign twice in the window, which is still one key.
- **A retrograde graha** that re-enters its sign in the window (an arc with a station) is listed: two signs occur.
- **`varahamihira` and `bphsLiteralText`:** the lemma holds under each.
- **Known birth time:** no key (`indeterminate` is empty of them).

---

## 7. Output (exact strings)

- AV1: `next.lord` ∈ {`Sa`, `Ju`, `Ma`, `Su`, `Ve`, `Me`, `Mo`, `As`}; `next.motion` ∈ {`direct`, `retrograde`}.
  `motion` is the side the slot was entered from, not the graha's vakra state (§2.2): under topocentric positions an
  entry inside the wobble can be `direct` while the graha is geocentrically retrograde. The messages of §2.1:
  - `nextKakshyaBindu: <body> has no aṣṭakavarga of its own`
  - `nextKakshyaBindu: the birth time is unknown`
  - `nextKakshyaBindu: jdUt must be a finite number`
  - `nextKakshyaBindu: jdUt is outside the ephemeris range`
  - `The next-bindu search was cancelled`
  - the INTERNAL message `nextKakshyaBindu: <body> kakṣyā <from> → <to> between <a> and <b>: the step bounds of IR-AV
    §2.4 were violated`
- AV2 branch ids: the 5 of §3.2 and the 11 of §3.3 (`oneLord` included), exactly as written.
- AV3: `variant` ∈ {`bphs`, `varahamihira`, `bphsLiteralText`}.
- AV4: the string of §5.
- The renderer's words for the branches (INSTRUMENTS T1-05 Derive: `Ge 3 → 0: empty, smaller` ⟨format⟩) are S10's.
  They are formatted from the ids and numbers. Nothing in the renderer decides a branch (D24).

---

## 8. The seams and their cost

- **`src/engine/kakshyaNext.ts`** (owned by IR-AV):
  - `nextKakshyaBinduFor(body: SevenPlanetId, prastara: Readonly<Record<AvContributor, readonly number[]>>, jdUt:
    JdUt, settings: CalcSettings, geo: GeoPosition | null, opts: { signal?: CancelSignal } = {}): NextKakshyaBindu`
    is §2.2–§2.4 on a given prastāra. The tests feed it PVR Chart 6's rows (§10.1), and the dump feeds it the case
    chart's.
  - `nextKakshyaBinduOfChart(chart, body, jdUt, opts)` is
    `nextKakshyaBinduFor(body, chart.ashtakavarga.prastara[body], jdUt, chart.settings, geo, opts)`, with
    `geo = placeGeo(chart's place)` when `chart.settings.core.positions.topocentric`, else null. This is the observer
    `transitLedgerForChart` takes for that chart. The request entry and the dump (§9) both search through it.
  - `nextKakshyaBindu(req, opts)`, in this order:
    1. the checks of §2.1;
    2. `computeChart(req.input, req.settings, { sensitivity: false })`;
    3. `nextKakshyaBinduOfChart(chart, body, req.jdUt, opts)`.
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
    (a copy of `bavTable(variant)`, houses ascending) and `kakshyaSource` (`KAKSHYA_SOURCE`). It sets `shodhanaTrace`
    iff `opts.trace`.
  - The state walk calls it with no options, so it traces nothing and pays nothing. `chart.ts` passes
    `{ trace: input.timeKnown !== false }` (§14 item 2).
  - **One code path for rows and branches.** Per-group functions return each trine's and each pair's branch together
    with its values. `trikonaShodhana` and `ekadhipatyaShodhana` keep their signatures and return the values of those
    same functions, so a branch and its row cannot disagree. §3.4's alternative reruns the pair function with
    `occupiedSigns(signs, nodeFree(occupants))`.
  - The file's own `KAKSHYA_ORDER` constant, whose comment still says "UNVERIFIED", is replaced by a re-export of the
    shared module's (T §6.1, D24), so there is one constant. The engine code does not read it.
    `test/transits/kakshya.test.ts` imports it to compare the two, which are now one. The re-export goes once that
    test imports only the shared constant (§14 item 9).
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
- `oracle/py/unknown_time.py` and `src/engine/unknownTime.ts`: no change (§6.1).
- **Nothing in the renderer computes any of this** (D24). S10 formats the records.
- **Cost.** AV1 is one chart (about 10–15 ms, D36) and the search (§13). AV2 is 84 records per chart, a few µs per
  record, well under 0.1 ms. AV3 is one table copy of 56 arrays. AV4 is a constant.

---

## 9. Cross-check section (the ARCHITECTURE text): `av-trace-ext`

`"av-trace-ext"` is an optional top-level key of each case object in the canonical dump (IC §13). It uses the case's
input, its fixed ΔT and its settings, and every case has a known time.
- TypeScript: `src/engine/dumpExt/avTrace.ts` `avTraceExtDump`, from `ctx.chart`. AV1 runs through
  `nextKakshyaBinduFor` with the chart's prastāra, `time.jdUt`, settings and observer. The trace rows come from
  `shodhanaTraceOf` on the chart's BAV rows, D1 signs and settings until §14 item 2 lands. After that they are read
  from `chart.ashtakavarga.shodhanaTrace`, and the dump throws when a known-time chart lacks the field. Only the
  nodes column still comes from `shodhanaTraceOf` until §14 item 1 lands.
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
  "kakshya_source": str
}
```

- **Order.** Keys appear in exactly the order shown, and lists in the order of §3.1 and §4.
- **The nodes column.** The last column is §3.4's member when present, else `null`. The dump always carries it,
  whether or not the result type has the member yet (§14 item 1).
- **Comparison.** There is no `TOLERANCE` hook: compare.py's defaults apply. Keys ending in `_jd` are compared at
  1e-5 d (0.864 s, inside INSTRUMENTS-PORT §5.3's "within 1 s"). Every other leaf is an integer, a string or `null`,
  and is compared exactly.
  - Both sides bisect the same grid sub-intervals, so their instants agree far inside 1e-5 d. The precedent is the
    ledger's 500-case cross-check, at most 1.1e-8 d (T §3.5).
  - A different slot, lord or motion is always reported.
- **Why AV6 is not repeated here.** `unknown-ext` (UT-12) already compares the `ashtakavarga.prastara.<C>` keys of
  every case's civil day treated as an unknown-time birth. The TypeScript `STATE_KEY` pattern admits
  `prastara\.\w\w`, and the oracle lists the keys without a family filter. A second unknown-time chart per case would
  add about 0.13 s per case on each side and compare nothing new (§12 Q10; §14 item 3).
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
- **AV6**: `swe.calc_ut` at 30-s steps over `[U0, U1)`, with each sign change bisected 40 times, and the Lagna's sign
  at 30-s steps (`houses_ex`, whole-sign call, element 0 of `ascmc`).

### 10.1 AV1 (PAC-NL26 + PVR Chart 6; derived [P] where marked)

Kakṣyā-order columns are written Sa Ju Ma Su Ve Me Mo As.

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

| Id | Birth date and place | Graha sign changes in `[U0, U1)` (IST unless stated) | `ashtakavarga.prastara.*` listed |
|---|---|---|---|
| AV6-REF | CHART1: Chennai (13.0878° N, 80.2785° E), 1987-08-23 | none (Su Le, Mo Cn, Ma Le, Me Le, Ju Ar, Ve Le, Sa Sc all day); Λ = all 12 signs | `As` only (the IP §5.3 vector) |
| AV6-CHN15 | Chennai, 1980-03-15 | Saturn Vi → Le at 05:07:39.8 | `As`, `Sa` (UT-7.2's vector) |
| AV6-CHN16 | Chennai, 1980-03-16 | Moon Aq → Pi at 20:04:49.1 | `As`, `Mo` (UT-7.2's vector; the IP §5.3 vector) |
| AV6-DEL | New Delhi (28.6139° N, 77.2090° E), 2024-06-05 | Moon Ar → Ta at 04:13:54.2 [P: DRIK-DP gives Meṣa until 04:14 on 5 June]; no other change | `As`, `Mo` |
| AV6-TRO | Tromsø (69.6492° N, 18.9553° E), Europe/Oslo, 2026-07-21 | Moon Vi → Li at 04:24:43.3 CEST; Λ = Ar Ta Cn Le Vi Li Sc Cp Aq Pi (never Ge or Sg, UT-7.1(d)) | `As`, `Mo` |
| AV6-GUAM | Pacific/Guam at 144.74° E (13.47567° N), 1844-12-31: the 2-s sliver of E15-V28 (14:21:00.400Z … 14:21:02.400Z) | none (Su Sg, Mo Vi, Ma Li, Me Cp, Ju Pi, Ve Sc, Sa Cp); Λ = Vi only | none, and no `ashtakavarga` key (§6.3 item 2) |

The times are SWE's at 30-s steps, bisected. UT-7.2 prints 05:07:39 and 20:04:48 from the same ephemeris with its own
time conversion. The keys, not the seconds, are the vectors. Each vector's `obtained` field in the fixture states its
window, the signs at `U0`, the sign changes found and the Lagna's signs.

---

## 11. Tests

TypeScript (IR-AV's own new files):
- `test/transits/kakshya-next.test.ts` (AV1):
  - the §10.1 vectors through `nextKakshyaBinduFor` with Chart 6's prastāra, TT converted to UT with the engine's ΔT,
    at their tolerances;
  - AV1-BENCH-SA through `nextKakshyaBindu`;
  - the refusals and messages of §2.1 (Ra, Ke, `timeKnown: false`, NaN, out of range), cancellation by an aborted
    signal, and AV1-CLIP; through the IPC handlers, a bad instant refused by IC's validator with INVALID_INPUT at
    `request.jdUt`;
  - §2.6 properties 1–4 on 50 random (chart, body, instant) triples, geocentric and topocentric; under geocentric
    positions, outside slow brackets, `motion` equal to the sign of the geocentric speed at the entry (§2.2);
  - AV1-VE-TOPO-GRAZE, from t₀ and from two later instants before the entry, and its second entry (`direct` while
    `retro_B` is true, §2.2);
  - §2.6 item 5 at the 17 station passages of AV1-TOPO-STATIONS and at the 4 Mars and Saturn passages of
    AV1-TOPO-USER, at five observers;
  - the constants `PARALLAX_RATE_BOUND` (V_B) and `WOBBLE_SUBGRID_DAYS` (δ);
  - the coarse pass equal to the full scan (if used), bit for bit, on the same triples.
- `test/strength/av-trace.test.ts` (AV2–AV4):
  - §10.2–§10.4 vectors;
  - §3.6 properties 1–3 on every chart of S §A8 and on 200 random charts under every setting value of S §A4 and §A5;
  - §3.4's `nodes` rule against a recomputation with the node-free occupants;
  - absence under `timeKnown: false` and presence of `bavOffsets` and `kakshyaSource` there;
  - once §14 item 2 lands: `computeChart` with a known time, with and without sensitivity and under BT6's
    `trialOffsetMs`, carries `shodhanaTrace` equal to `shodhanaTraceOf(bav, signs, settings)`, the `nodes` member
    included once §14 item 1 lands (§14 item 2's follow-up);
  - the AV3 identity under all three variants on the same charts;
  - `kakshyaSource` equal to AV4-SRC's string, on every §A8 and random chart under all three variants (§5: the
    renderer's source is not read);
  - the `av-trace-ext` dump unit: key order, AV1 equal to the request entry's, the rows the chart's, and the nodes
    column present iff the pair changes without the nodes, with its counted node, branch and value against the
    node-free settings.
- `test/unknown-time/av6.test.ts` (AV6):
  - §10.5 vectors;
  - soundness: for 23 unknown-time charts (the six §10.5 dates, the E15-V25 and V26 slivers, and 15 random ones,
    polar included), every contributor whose key is absent gives the same 7 × 12 column at 30-s steps over
    `[U0, U1)` (`computeAshtakavarga` with the sampled D1 signs and Lagna);
  - completeness: each listed graha's `bodies.<C>.sign` is listed and its sign changes in the window;
  - `As` listed iff the sampled Lagna takes two signs, and always in a window longer than 13.81 h (§6.3 item 2);
  - the record key `ashtakavarga` listed iff some `ashtakavarga.*` key is, on the six vectors and the 23 charts; no
    key of the family when no column moves and no node changes sign (AV6-GUAM among them);
  - §6.1's node exception at the level of `computeAshtakavarga`: moving only the nodes changes an ekādhipatya row
    under `planetsLagnaNodes` and `planetsNodes`, under neither of the other two, and never a prastāra column;
  - §6.2's lemma by enumeration.

Oracle (IR-AV's own new files):
- `oracle/tests/test_av_trace.py`: the same vectors and properties for `next_kakshya_bindu`, `shodhana_trace`,
  `bav_offsets` and `bphsLiteralText` (totals 335); `shodhana_trace` against `trikona_shodhana` and
  `ekadhipatya_shodhana`; `av_trace_ext` key order and types.
- `oracle/tests/test_av6.py`: §10.5 through `unknown_time`'s keys (AV6-GUAM included), and the lemma.

Cross-check: `av-trace-ext`, 500 cases with 0 mismatches, and the variant sweep of §9 with 0 mismatches
(INSTRUMENTS-PORT §7.1).

---

## 12. Decisions

| Q | Decision | Reason | Other reading |
|---|---|---|---|
| Q1 | AV1 refuses an unknown birth time. | The As contributor's slots are undetermined over the day (§6), so "the next slot that gave a bindu" has no single answer. W14 forbids presenting a working-moment value as known. The kakṣyā chip has nothing true to show. | Search with the working-moment prastāra and mark the result: rejected, it would assert As-slot bindus the chart does not know. Searching only the determined slots gives a different question's answer. |
| Q2 | The reference bisection for every AV1 bracket. | T §3.5 already requires it for stations, slow brackets and topocentric Ma–Sa. Using it everywhere makes both sides bit-identical on identical longitudes. The cost is about 27 evaluations per crossing, and a search has a handful of crossings. | T §3.5's guided refine: faster per crossing, equal within 1 ms, but not available to IR-AV without editing `transits.ts`, and the cost is not needed. |
| Q3 | AV1 grid 0.125 d for the Moon and 1 d otherwise. | A sub-interval may hold at most one 3°45′ boundary (§2.4). | The ledger's 0.5-d Moon step: up to 10.72° a step, unsound for kakṣyās. |
| Q4 | Retrograde entries and re-entries count, and the current slot does not. | PD 23.16 ties the effect to the transit through the division, with no direction. CAN-055 treats exits and re-entries as events. The slot occupied at t₀ is the initial state (T §3.6), which the transit marker already shows (`KakshyaRow.bindu`). | Direct entries only: some practitioners read effects on forward transit, but no source read here says so. |
| Q5 | Per-body horizons `H_B` (§2.3); `next` is null only when clipped. | The net-360° bound guarantees an answer within `H_B`, so a null always means the ephemeris end. | A fixed horizon (for example 120 years): pointless cost for fast bodies and no better guarantee. |
| Q6 | No `shodhanaTrace` under an unknown birth time. | The raw rows vary with the Lagna, and W14 forbids a card-wide mark. Exact per-record keys would need a new walk to say what the state walk's row keys already say. This matches the prototype. | Trace at the working moment with keys `ashtakavarga.shodhana.<T>.<s>` from the state walk: more machinery for no information the row keys lack. |
| Q7 | Per-sign branch ids with occupied and empty roles (§3.3). | IC's type is per sign. One pair-level id per sign could not say which sign was the empty one, and the renderer must not decide it (D24). | The prototype's pair-level ids with an `emp` index: needs a type change and pair records. |
| Q8 | The `nodes` member is flagged when the branch or the after value differs. | The prototype's rule. The reasoning shown changes even when the numbers do not (AV2-NODES, AV-V1 Mo). | Flag only when a number changes: hides that the result rests on an UNVERIFIED rule. |
| Q9 | `kakshyaSource` is `Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31`. | It names the classical sources (IP §5.3: "names the classical source"), and it is the rule line's existing string, so S10's swap is invisible. | Add translator and page (Sastri pp. 300–302; Burgess): too long for the rule line, and kept in T §0.2. |
| Q10 | `av-trace-ext` carries AV1–AV4. AV6 stays compared by `unknown-ext`. | The keys are already compared on every case's civil day (§9). | Repeat the keys in `av-trace-ext` as IC §13 lists: a second unknown-time chart per case, about 65 s per side for 500 cases, for the same comparison. |
| Q11 | Errors use `TransitError` (`INVALID_INPUT`, `DATE_OUT_OF_RANGE`, `CANCELLED`, `INTERNAL`). | AV1 is a transit search on the ledger's machinery, and `transitSpans.ts` refuses the same way. | `TimeError` for the unknown-time refusal (as `sensitivityWindow`): the code `INVALID_INPUT` is the same over IPC. |

---

## 13. Bench budget

IC §14, host A (`scripts/bench-host.mjs` `instrumentLines`), p95, judged on landing. The bench natal chart is Chennai
1980-03-15 06:45, `zone`, default settings, and t₀ is its `time.jdUt`.

| Line | Request | Budget |
|---|---|---|
| 25 | AV1 `nextKakshyaBindu`, `Sa` at t₀ | ≤ 150 ms |

- **Estimate.** One chart with `sensitivity: false`, about 10–15 ms (D36 line 5), plus the search. The search is
  AV1-BENCH-SA's: 231 days of grid, one station bisection and four crossing bisections. That is about 231 + 27 +
  4 × 27 ≈ 370 evaluations of 4.5–9 µs (T §3.9), 2–4 ms, fewer with the coarse pass.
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
  can exceed that budget, so the chip must stay cancellable (§2.1 item 5) and show its pending state (§14 item 8).
- **AV2–AV4** are fields of the chart. On landing they are recorded as the change of `computeChart` with
  `sensitivity: false` (line 5, ≤ 15 ms), median of 20. The estimate is under 0.1 ms.
- **AV6** rides on the unknown-time walk the chart already runs and adds nothing (IC §14: no request).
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
   - Until this lands the engine leaves the member out of the result. The dump carries it regardless (§9), so the
     cross-check covers §3.4 from IR-AV's landing.
2. **`src/engine/chart.ts`** (INT, the composition hub), the `computeAshtakavarga` call (line 397 today):
   `computeAshtakavarga(avSigns, settings, warnings, { trace: input.timeKnown !== false })` (§3.5, §8).
   - IR-AV's follow-up when this item lands (§3.1 open acceptance item):
     - `test/strength/av-trace.test.ts`: a known-time `computeChart` (with and without sensitivity, and with BT6's
       `trialOffsetMs`) carries `ashtakavarga.shodhanaTrace` deep-equal to `shodhanaTraceOf(bav, signs, av)`. The
       unknown-time absence test then has a known-time counterpart, so it is no longer vacuous;
     - `src/engine/dumpExt/avTrace.ts`: the trace rows come from `chart.ashtakavarga.shodhanaTrace`, and a known-time
       case without it throws. Only the node-free column still comes from `shodhanaTraceOf` on the node-free chart;
     - when item 1 has landed too: `src/engine/ashtakavarga.ts` drops `withoutNodes`, so the result keeps the
       `nodes` member, and the presence test compares it.
   - Until then AV2 is not delivered on the chart. The dump cannot read the field yet, because a dump that throws
     without it would fail every case of the cross-check.
3. **IC §13** (`docs/spec/redesign/IC.md`; INT):
   - the `av-trace-ext` row's ids become AV1–AV4;
   - add "AV6 is compared by `unknown-ext` (UT-12): its `ashtakavarga.prastara.<C>` keys (IR-AV §9, §12 Q10)";
   - the note "VA2, AV6 and JA4 are unknown-time records" loses AV6 for this key.
4. **IC's contracts test** (`test/integration/instrument-contracts.test.ts`; IC / INT), with IR-AV's landing:
   - `nextKakshyaBindu` answers from the engine, so its NOT_IMPLEMENTED cases fail at the in-process host (`:127`),
     at `CHANNEL_HANDLERS` (`:139`–`:146`) and on host A (`:393`);
   - those cases should iterate only the channels not yet landed;
   - for `nextKakshyaBindu`, assert `ok: true` with the engine function's value for `REQUESTS.nextKakshyaBindu`
     (`:104`), through both hosts;
   - the browser-preview case (`:134`) is unchanged.
5. **Spec folds** (INT, 2B):
   - strength §A3: drop "The source of this order is **UNVERIFIED**" and cite transits §6.1 (PD 23.16–19; SS 12.31),
     as T §0.3 already asks;
   - strength §A4 and §A5: a pointer to IR-AV §3 for the branch ids;
   - transits §6: a §6.6 "Next bindu entry", pointing to IR-AV §2;
   - unknown-time §7.2, the `ashtakavarga.*` row: "a graha's `prastara` key is listed iff its sign changes; `As` iff
     the Lagna takes two signs, and `ashtakavarga` iff any `ashtakavarga.*` key is listed (IR-AV §6.3, §6.1)";
   - ARCHITECTURE: "Extension: av-trace-ext" from §9.
6. **`src/engine/unknownTime.ts` and `oracle/py/unknown_time.py`** (IC §18.9; INT): IR-AV makes **no edit** to either
   file. AV6 is the shipped W14 code (§6.1). IR-BT can hold both files for 2A-1 without serialising with IR-AV.
   IR-AV's AV6 tests are in its own new files (§11).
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
   - (e) `bavOffsets` feeds the Stamp. Its identity with `prastara` is the T-EQ check.
   - (f) AV1 can be slow under topocentric positions (§13: a Saturn search far from its next bindu slot measured
     893 ms on a loaded machine). The chip shows a pending state while the request runs and cancels it (§2.1 item 5)
     when the chart, the instant or the settings change.
   - (g) `next.motion` is the side the slot was entered from (§2.2), not the graha's vakra state. Anything that
     shows whether the graha is vakrī reads T §2's motion predicate (the transit snapshot's or the ledger's), never
     `motion`: under topocentric positions an entry inside the wobble can be `direct` while the graha is retrograde
     (AV1-VE-TOPO-GRAZE's second entry). If the chip shows the entry's direction, it words it as the side entered
     from.
9. **`test/transits/kakshya.test.ts`** (E13a's, now INT's): drop the `KAKSHYA_ORDER as ENGINE_KAKSHYA_ORDER` import
   from `@engine/ashtakavarga` and the assertion that compares it with the shared constant (the engine now
   re-exports that constant, §8). IR-AV then removes the re-export.
10. **AV6's Lagna in other owners' documents** (fix round 1; §6.3 item 2). The Lagna is listed iff it takes two signs
    over the window, not always. In the date-line slivers no `ashtakavarga` key is listed (AV6-GUAM).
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
11. **`docs/spec/unknown-time.md` §3, the Length list (line 172; UT's owner).** "22 h and 26 h on the St John's
    double-daylight days of 1988, the most extreme found" is not the shortest UT-3 accepts. tzdata has shorter days
    that keep the date sequence: Antarctica/Macquarie 14 h (1899-11-01, 1948-03-25), Antarctica/Casey 16 h
    (1969-01-01) and 21 h (2009-10-18 and later), Antarctica/Davis and Antarctica/Vostok 17 h, Antarctica/Mawson
    18 h, America/Danmarkshavn 21 h (1996-01-01) and Asia/Ust-Nera 21 h (1981-04-01). The date-line slivers
    (E15-V25 712 s, V26 139 s, V28 2 s) are shorter still. Add them to the list, or bound the list without "the most
    extreme found".
12. **IR-AV's oracle twin** (`oracle/py/strength.py`, `oracle/tests/test_av_trace.py`, `oracle/tests/test_av6.py`;
    IR-AV +O):
    - AV1 in `strength.py` gains §2.4.1: `V_B` (Ma 0.05, Me 0.035, Ve 0.075, Ju 0.005, Sa 0.0025 °/d) and the
      64-step sub-grid on each wobble interval under topocentric positions for Ma–Sa, its points merged with the
      station in time order and repeated instants dropped, as §2.4's code block. A wobble interval is one whose ends
      differ in `retro_B` or where `|v_geo,B| < V_B` at either end: the geocentric sidereal speed, the one the motion
      predicate reads, never the topocentric speed of the chart's positions (§2.4, fix round 2). Until then the
      cross-check can differ on a topocentric case whose search passes a station near a slot boundary.
    - `test_av_trace.py` asserts AV1-VE-TOPO-GRAZE (its second entry included: `motion` `direct` while `retro_B` is
      true, §2.2), AV1-TOPO-USER's Mars and Saturn passages (§2.6 item 5), the full Mo and Ju pairs of AV2-C7, and
      the `PARALLAX_RATE_BOUND` and sub-grid constants. Its `in_spec` literal for AV2-C7's Moon line still occurs in
      §10.2.
    - `test_av6.py` asserts AV6-GUAM (no `ashtakavarga` key), `As` listed iff the Lagna takes two signs, and the
      record key `ashtakavarga` listed iff some `ashtakavarga.*` key is (§6.1, §6.3), on the 23 charts of §11; and,
      with no column moving and no node changing sign, no key of the family. Under `planetsLagnaNodes` and
      `planetsNodes` a node's change of sign alone moves the record (§6.1), so the record key is not tied to the
      `prastara.<C>` keys.
    - `test_av6.py::test_av6_lagna_derived` looks for four sentences of the old §6.3 item 2 (the long polar gap at
      66.57°, 67.0° and 67.18°, and a longest stay of 4.16 h at 66.5°) that fix round 1 removed, so it fails until it
      is rewritten. It should recompute the new item's figures from `swe.houses_armc` as its "Derived" bullet states:
      2.16 h at 0°, 3.25 h at 60°, 4.13 h at 66.45°, 4.25 h at 66.545° (ε = 23.45°), 5.77 h at 70°, 8.45 h at 80°,
      13.51 h at 85°, 12.04 h at 89.75°, and the maximum 13.80 h at 84.09°; and check that each tzdata day the item
      names is longer than 13.8 h.
