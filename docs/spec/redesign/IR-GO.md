# IR-GO: transit sign spans (GO1), Gocara aspect spans (GO2), the double transit (GO3), natal contacts (GO5) and the Strands ledger budget

Status: spec delta of Wave 2A package IR-GO (phases 2A-1 and 2A-2; `docs/plan/INSTRUMENTS-PORT.md` §1.3, §5.3 rows
GO1, GO2, GO3, GO5, §5.4 contracts and engine budgets; `docs/plan/INSTRUMENTS.md` §5 GO1, GO2, GO3, GO5 and the
consumers T1-02 River and T1-03 Strands). Written 2026-12-11, before any code. No unit spec under `docs/spec/` owns
these rules, so they live here.

This file is the single source for:
- the TypeScript engine: `src/engine/transitSpans.ts`, `src/engine/dumpExt/transitSpans.ts` and
  `src/shared/astro/doubleTransit.ts`;
- the independent oracle: `oracle/py/transit_spans.py` and `oracle/tests/test_transit_spans.py`.

Two programmers working only from this text must produce `transit-spans-ext` dumps that agree within the §8.3
tolerances. The contract is IC's and is not changed here, except by the requests of §10:
- the types, channels, stubs and validators: `docs/spec/redesign/IC.md` §2, §3 rows 5–8, §4, §6, §7;
- the dump key: IC §13;
- the bench lines: IC §14, lines 2 and 10–14.

INT folds §8 into `docs/ARCHITECTURE.md` ("Extension: transit-spans-ext") and the rest into `docs/spec/transits.md`
in 2B.

Labels, as in `IR-SKY.md`:
- **[VERIFIED x]**: the cited text was read at the place given, in this session or by the spec named, which records its
  own reading.
- **[UNVERIFIED]**: the primary source was not read. The rule rests on the secondary sources named.
- **[IMPL]**: an implementation choice where the sources are silent. §11 records the choice and its reason.
- **COMPUTED**: measured in the session scratchpad. The tools are pyswisseph 2.10.03 with `resources/ephe`, or the
  engine under Node, where stated. The pyswisseph scripts are independent of the TypeScript engine. Scripts: §12.
- Vector provenance (§6), one class per vector:
  - **published**: the source prints the value tested.
  - **derived from published**: the source prints the inputs, not the value tested. The value is arithmetic on the
    printed inputs, worked in this file.
  - **derived**: worked in this file from a rule, with no printed input. Where the rule is applied to COMPUTED
    inputs, the vector names them.

---

## 0. Sources (citation keys)

| Key | Source | Exact location read (2026-12-11) |
|---|---|---|
| T | `docs/spec/transits.md` | §1.1–§1.4 (entry points, settings snapshot, window, cancellation), §2 (classifiers, motion predicate), §3.1–§3.6 (grid, stations, crossings, refinement, window membership, initial state), §3.9 (cost), §8 (`transits-ext`); code `src/engine/transits.ts` |
| AC | `docs/spec/astro-core.md` | §1.3.1 (range), §3.1 (Ketu), §4.3 (nonexistent and ambiguous local times: "No default is applied silently"), §7.1 (R flag) |
| UT | `docs/spec/unknown-time.md` | UT-3 (window), UT-7.2 (keys `lagna`, `bodies.<P>.sign`: for the Moon `moonSigns.length > 1`, else a cell walk over the signs on P's arc), UT-8 (`arcs`: `lo`, `hi`, `stations`) |
| SKY | `docs/spec/redesign/IR-SKY.md` §5 | GO6 `houseFrom(sign, refSign) = ((sign − refSign) mod 12) + 1` in `src/shared/astro/houseFrom.ts` (a RangeError for a non-sign) |
| JM | `docs/spec/jaimini-misc.md` §4.1 | whole-sign graha dṛṣṭi, **[VERIFIED BPHS 26.2–5]**: "All Grahas give a Drishti to the 7th fully. Sani, Guru and Mangal have special Drishtis, respectively, on the 3rd and the 10th, the 5th and the 9th and the 4th and the 8th." |
| DA | `docs/spec/redesign/IR-DA.md` §2.1 item 5, §10 Q1 | single Parāśarī sign lords (`SIGN_LORD`, `src/shared/constants/tables.ts`), no node co-lordship |
| IC | `docs/spec/redesign/IC.md` | §4 (the GO contracts), §6 (validators; window rules; "An IR package may refuse more in its engine entry, with INVALID_INPUT"), §7 (stubs, entry signature), §13 (key), §14 (bench lines) |
| PAC-NL26 | Positional Astronomy Centre, IMD Kolkata, *Sidereal (Nirayana) Longitude of Sun, Moon and all planets*, daily at 0h TT, 2025-12-29 … 2027-01-11, to 0.0001″ (source record and PDF SHA-256 in `test/fixtures/external/E13a.json` `sources`). E13a downloaded it on 2026-12-07; here only its parsed printed values were read (`$SCRATCH/e13a/pac_<Body>.clean.json`), not downloaded again. E13a.json: the PAC values agree with SE Lahiri at 0h TT to Sa −0.226″, Me −0.004″ mean | the Saturn and Mercury rows around the crossings of §6.4 |
| VAYA | vaya.so transit archive, transcribed in E13a.json (`VAYA-SA-SIGN`, `VAYA-SA-STATION`, `VAYA-JU-2025`, `VAYA-RA-2025`, `VAYA-KE-2025`). UTC to the minute. Sidereal; the ayanāṃśa is not named. It fits Lahiri within 1.22 min (E13a.json `check`) | the events quoted in §6 |
| DRIK-TR | Drik Panchang Shani transit pages, IST (E13a.json `DRIK-SA-SIGN-DATES`). The civil date only | Saturn into Aries 2027-06-03 |
| TEMPORA | Tempora Research, "Jupiter and Saturn double transit 2027 by ascendant", https://www.tempora.ltd/findings/jupiter-saturn-double-transit-2027-by-ascendant, first published 7 November 2026. Read as a web page | the rule paragraph ("both influence the house or its lord at the same time"; influence = occupation or Jupiter's 5/7/9, Saturn's 3/7/10 aspects; counted from the ascendant), the method note (Swiss Ephemeris, True Pushya Paksha, IST, sampled at midnight IST and refined to the minute) and Table A (ten rows, 1 Jan 2027 onward, with the crossing times and the jointly held signs). The page labels no table: "Table A" is this spec's name for its first table, under the heading "The sign pairs, computed", with the columns "Span (IST)", "Jupiter", "Saturn", "Jointly held signs" and "How the hold is made" (checked in fix round 1). The page attributes the rule to K. N. Rao and the Delhi school |
| LOVA | Light on Vedic Astrology, "The double transit effect of Jupiter and Saturn", https://www.lightonvedicastrology.com/blog/the-double-transit-effect-of-jupiter-and-saturn. Read as a web page | the rule ("every planet aspects its own house and the 7th"; Jupiter also the 5th and 9th, Saturn also the 3rd and 10th; the overlap is the double transit; counted from the Lagna), the author's citation of K. N. Rao's *Ups and Downs in Career*, and five periods counted from a Cancer Lagna (read again 2026-12-11, fix round 1): Pisces "between July 24th, 2002 and July 30th, 2003"; within it, while Saturn is back in Taurus "between January 9th and April 8th, 2003", Cancer and Scorpio; Leo and Sagittarius "between July 30th 2003 and August 28th 2004"; Virgo and Capricorn "between September 6th, 2004 and September 27th, 2005"; within it, while Saturn is back in Gemini from "January 14th, 2005" to "May 27th", Pisces. So the article prints the split at each of Saturn's retrograde re-entries (V-GO3-02) |
| RAO | K. N. Rao, *Ups and Downs in Career: Replicable Astrological Techniques Using Transits of Saturn and Jupiter*, Vani Publications, 1st ed. 1993 (ISBN 8190037609, 160 pp.; identified from a bookseller's listing) | **not read**: the rule text of GO3 is [UNVERIFIED] and rests on TEMPORA and LOVA |
| SWE | pyswisseph 2.10.03 + `resources/ephe`; the engine under Node for timings | COMPUTED evidence, §12 |

---

## 1. Conventions (normative)

- Arithmetic is IEEE-754 binary64. `norm(x)` is `math.ts` `norm` (IR-SKY §1: truncated remainder, then `+360` if
  negative, `−360` if `≥ 360`, result `+0`). The graha ids and the canonical order are `CANON = Su Mo Ma Me Ju Ve Sa Ra
  Ke` (`PLANET_IDS`).
- Instants are JD UT. A `Span` is half-open `[start, end)` (IC §2). The window is `[t0, t1)` with `t0 = startJdUt` and
  `t1 = endJdUt`.
- `houseFrom` is GO6 (SKY), and `SIGN_LORD` is the single Parāśarī lord of each sign (DA).
- **The ledger's scan** `scan(B, lo, t0, t1, K)` is the scan of transits §3.2–§3.5 for one body B. In the engine it is
  `transits.ts` `scanBody`, exported for IR-GO by request R1 (§10). It works as follows:
  - **Range and grid.** The scan covers `[lo, t1]` with `lo ≤ t0`. Its grid is `G_B` of T §3.2: step `h_B` (T §3.1:
    Mo 0.5 d, the true node 0.25 d, every other body 1 d), anchored at `t0`. Grid points are the float64 expressions
    `t0 + k·h_B`, plus `lo`, `t1` and `t0`.
  - **Coarse pass.** Where T §3.2 allows the coarse pass, the scan may use it. It changes the cost only, never the
    result, while its premise holds: along a stretch the sampled `retro` changes at most once. T §3.2 also allows it
    for Ma–Sa under the star-anchored ayanāṃśas (`TRUE_CITRA`, `TRUE_REVATI`, `TRUE_PUSHYA`; SE 27, 28, 29). SE forms
    their ayanāṃśa from the reference star's apparent place, which includes the Sun's light deflection of the star (F5,
    R8).
  - **The uniqueness bound (fix round 2).** The sidereal speed is `w = v − ā′`, with v the tropical speed and ā the
    ayanāṃśa, so `w′ = v′ − ā″`. Near a station, while `|ā″|` stays below `|v′|`, w is strictly monotonic and changes
    sign once: the station is single, as under LAHIRI, and the coarse pass's premise holds. COMPUTED (§12
    `bound.py`):
    - the largest `|ā″|` over 1956, 2026 and 2090 is 2.9e-5 °/d² for TRUE_CITRA, 1.92e-2 for TRUE_REVATI and 2.35e-1
      for TRUE_PUSHYA (LAHIRI 2.3e-5, from nutation);
    - the least `|v′|` at a station over 1900–2100 is Ma 1.21e-2, Me 7.38e-2, Ve 3.82e-2, Ju 2.97e-3 and Sa 1.60e-3
      °/d².

    So under `TRUE_CITRA` the bound holds for every planet, with a margin of at least 55 (Saturn). Spica lies 2° from
    the ecliptic, and its deflection term changes at most 3.07e-5 °/d. The term moves a station by
    `|δ′| / |v′|`, with δ the deflection term: by 20–23 min for the Saturn stations of 1973, 1992 and 2051 that fall
    within a day of the Sun's passage of Spica (§12 `spica_passages.py`). It never adds or removes one. GO1 and GO5
    are accepted under `TRUE_CITRA`; whether the shift should stay is R8's question for all three modes. Under
    `TRUE_REVATI` the bound holds for Me (margin 3.8) and Ve (2.0) and fails for Ma, Ju and Sa. Under `TRUE_PUSHYA` it
    fails for all five planets.
  - Where the bound fails, a slow planet's sidereal speed can change sign several times within hours of the Sun's
    passage of the star. A station can then be lost, added or moved by hours, and the result depends on the window
    start and on the classifiers scanned (F4, F5, F6). F5 shows it for Ma, Me, Ju and Sa under `TRUE_PUSHYA`. Under
    `TRUE_PUSHYA` (Ma–Sa) and `TRUE_REVATI` (Ma, Ju, Sa), GO1 and GO5 are not accepted until the blocking request R8
    is ruled and applied (§2.3, §5.4).
  - **Stations.** They are located by the reference bisection of the motion predicate `retro = v_geo < 0` (T §2, §3.3,
    §3.5). Ma–Sa always have stations located, Ra and Ke only for true nodes, the Sun, the Moon and the mean nodes
    never.
  - **Crossings.** In each monotonic sub-interval there is at most one crossing per classifier `K` (T §3.4). Its
    `from`, `to` and `motion` follow the class order: `motion = 'direct'` when `to ≡ from + 1 (mod N_K)`, else
    `'retrograde'`. Its instant comes from `refine` (T §3.5), with the reference bisection in slow brackets, for the
    true node, and for Ma–Sa under topocentric positions.
  - **Ketu.** Ketu is `norm(λRa + 180)` with Rāhu's speed (AC §3.1). When Rāhu is scanned in the same call, Ketu's
    samples and stations come from Rāhu's scan (T §3.3; bit-identical to evaluating Ketu).
  - **Positions.** They come from the chart's position function with `settings`. Under
    `core.positions.topocentric` the observer is `placeGeo(input.place)` (T §1.2), while the motion predicate stays
    geocentric (T §2).

  The classifiers used here are T §2's `sign` (12 classes) and `arc(b0)`, defined as
  `arcClass(λ, b0) = splitLongitude(λ − b0).sign` (12 arcs of 30° starting at `b0`).
- **The ledger's retrograde state** of a body over `[t0, t1)` is the state of T §3.6.
  - It starts from `initial.retrograde`: Ma–Sa `v_geo(t0) < 0`; Su and Mo `false`; Ra and Ke `true` when
    `core.nodes.alwaysRetrograde`, else `v_geo(t0) < 0`.
  - It is toggled at each station the ledger emits, that is each located station with `t0 < s < t1`. None are emitted
    for Ra and Ke when `core.nodes.alwaysRetrograde`.
- **Window rule** (T §1.3, `transits.ts` `checkWindow`, for direct callers):
  - a non-finite or reversed window is `INVALID_INPUT`;
  - a window longer than `120 × 365.25 d`, or outside `ephemerisRange()`, is `DATE_OUT_OF_RANGE`.

  Over IPC the IC validator runs first (IC §6) and refuses each of these with `INVALID_INPUT` at `request.startJdUt`
  or `request.endJdUt`. A consumer clamps its window to `ephemerisRange()` before asking (IR-SKY R2).
- **Cancellation** (T §1.4): `opts.signal` is read before each body and at least once every 1 000 ephemeris
  evaluations. An aborted signal gives `CANCELLED` and no partial result.
- **Errors** are `TransitError(code, message)` (`transits.ts`, `EngineErrorCode` codes), as the ledger's.
- **The natal chart** (GO3, GO5 only) is `computeChart(input, settings, { sensitivity: false })`, exactly as
  `transitLedger` computes it (T §1.1). Its errors propagate with their own codes. For example, an ambiguous or
  nonexistent local time without a valid `offsetChoice` is `TimeError('TIME_UNRESOLVED')` (AC §4.3). GO1 and GO2
  never compute it.

---

## 2. GO1 `transitSignSpans`

### 2.1 Request and errors

`transitSignSpans(req: TransitSignSpansRequest, opts: { signal? } = {}): TransitSignSpans` with
`req = {input, settings, bodies, startJdUt, endJdUt}`.

- **Inputs read.**
  - `req.settings`: `core.ayanamsa.*`, `core.nodes.type`, `core.nodes.alwaysRetrograde`,
    `core.positions.topocentric`.
  - `req.input.place`, as the observer, under topocentric positions only.

  Nothing else of `input` is read: not the birth date or time, `timeKnown`, `timeMode` or `offsetChoice`.
- **Engine validation:**

| Condition | Code |
|---|---|
| the window rule of §1 | `INVALID_INPUT` or `DATE_OUT_OF_RANGE` (T §1.3) |
| `bodies` empty, longer than 9, with a duplicate, or with an id outside `CANON` | `INVALID_INPUT` |
| SE returns an error or a Moshier result | `EPHEMERIS_ERROR` (AC §1.3) |

### 2.2 Rule

For each body B of `bodies`, taken in `CANON` order:

1. **Scan.** Run `scan(B, t0, t0, t1, [sign])`, so that `lo = t0`. Let `c_1 … c_n` be its sign crossings with
   `t0 < c.t < t1`, ascending.
2. **Sign spans.** They tile `[t0, t1)`:
   - `s_0 = signClass(λ_B(t0))`, from the scan's sample at `t0`.
   - The spans are `[t0, c_1.t), [c_1.t, c_2.t), …, [c_n.t, t1)`, with signs `s_0, c_1.to, …, c_n.to`.
   - Span i has `enteredBy = c_i.motion` and `leftBy = c_{i+1}.motion`. The first span is `enteredBy: 'open'` and the
     last `leftBy: 'open'`; no other field is `'open'`.
   - Invariant: `c_i.from` equals the sign of span i − 1. A violation is `INTERNAL`.
   - With no crossing, there is one span `[t0, t1)` with `enteredBy: 'open'` and `leftBy: 'open'`.
3. **`vakra`.** It holds the maximal sub-intervals of `[t0, t1)` on which the ledger's retrograde state (§1) is true,
   ascending:
   - If the initial state is retrograde, a span opens at `t0`.
   - Each emitted station `s` toggles the state. A retrograde station opens a span at `s`; a direct station closes the
     open span at `s`.
   - A span still open at `t1` closes there.
   - Invariant: the emitted stations alternate, the first turning away from the initial state. A violation is
     `INTERNAL`.

   Consequences:
   - Su and Mo: `[]`.
   - Ra and Ke under `alwaysRetrograde: true`, with either node type: `[[t0, t1)]`.
   - Mean nodes under `alwaysRetrograde: false`: also `[[t0, t1)]`. The mean node's speed is always negative (T §2),
     and no station is located.
   - True nodes under `alwaysRetrograde: false`: the spans between their emitted stations.
4. **Output.**

   ```
   { start: t0, end: t1,
     basis: { ayanamsa: settings.core.ayanamsa.mode, nodes: settings.core.nodes.type,
              topocentric: settings.core.positions.topocentric },
     spans: [{ body, signs, vakra }] }
   ```

   `spans` is in `CANON` order, one entry per requested body.

A retrograde exit and the re-entry that follows are two crossings, so they end and start separate spans (INSTRUMENTS
T1-02: "Each retrograde exit and re-entry is its own span"). `enteredBy` and `leftBy` are the crossing's direction (T
§3.4, the class order). They are not the motion predicate: a true node that briefly moves forward across a boundary
shows `'direct'` whatever `alwaysRetrograde` says.

### 2.3 Edge cases

| Case | Behaviour |
|---|---|
| Unknown birth time | No effect: the instant is not read. The reply equals the one for the same input with a known time |
| Ambiguous or nonexistent local time (DST) without `offsetChoice` | Answered, since the instant is not read. Equal to the reply with either `offsetChoice` (V-GO-D-01) |
| Polar birthplace | No special case. Only the topocentric observer reads the place |
| A station on or near a sign boundary | One crossing per monotonic sub-interval. In slow brackets (Ma–Ve below 0.4 °/d, Ju and Sa below 0.04 °/d) the reference bisection fixes which of several 1-ms class changes is listed (T §3.5). A span can be minutes long when a body turns just past a boundary |
| Retrograde re-entry (V-GO1-01, V-GO1-03, V-GO1-04) | Separate spans: `leftBy: 'retrograde'` closes the span the body leaves backwards, and the re-entered sign's span has `enteredBy: 'retrograde'` |
| A crossing exactly at `t0` | Not a crossing of the window. The first span's sign is the class at `t0` (T §3.6) |
| A crossing exactly at `t1` | Not listed (events need `jdUt < t1`). The last span keeps the old sign on `[c_n.t, t1)` |
| Nakṣatra boundaries | Not used by GO1 |
| Topocentric positions | Crossings follow the topocentric longitude, and stations and `vakra` the geocentric predicate (T §2, §3.1, §3.6). The same sets as the ledger's |
| True node | Reversals that begin and end inside one 0.25-d grid step are not listed. The spans then depend on the window start (T §3.1, `TRANSIT_TRUE_NODE_GRID`). GO1 carries no warnings (§11 D5) |
| Star-anchored ayanāṃśa where §1's uniqueness bound fails (`TRUE_PUSHYA`: Ma–Sa; `TRUE_REVATI`: Ma, Ju, Sa), with the planet slow near a station while the Sun passes the reference star | **Known defect; not accepted until R8 is ruled and applied.** SE's ayanāṃśa of these modes follows the star's apparent position, which includes the Sun's light deflection: ±2.7″ within a day of the passage for δ Cnc. Its rate then gives a slow planet's sidereal speed the other sign from the deflection-free speed for runs of 0.6 to 11.5 hours (F5). So `vakra` can lose a retrograde span, end one days early, gain a spurious pair of stations hours apart, or put a station hours away from the planet's reversal against the stars. Which of these happens depends on the window start (INV-GO1-4 fails; F4, F5). It also depends on the classifiers scanned, because the coarse pass samples a stretch fully only where a class or the predicate differs at its ends. The ledger scans sign and nakṣatra, GO1 sign only, so the two can list different stations over the same window, and INV-GO1-1 fails too (F6). Examples under `TRUE_PUSHYA`: Jupiter, windows `[t0, t0 + 60 d)`: t0 = JD 2484630.00 gives `[[t0, JD 2484634.6882)]`; t0 = JD 2484630.21 (2090-08-01T17:02Z) gives `[]`; t0 = JD 2484622.21 gives `[[t0, JD 2484630.2006)]`, which ends 4.49 d before Jupiter's direct station. Saturn, windows of 80 d from 2026-06-21T07:00Z and 08:00Z: GO1 lists the station of 2026-07-26T19:00:52, and the ledger that one and spurious ones at 2026-08-01T06:37:09 and 08:32:02 (F6). The sign spans change only when a sign boundary lies within a few arcseconds of the planet's longitude during the passage. For δ Cnc the passage falls on 31 July or 1 August each year, and for ζ Psc on about 10 April. `TRUE_CITRA` meets §1's bound: accepted |
| The Moon over 120 years | Allowed. About 250 000 evaluations, so over a second (§9.2). Cancellable; not refused |

### 2.4 Invariants (tests, §7)

- **INV-GO1-1.** For the same `input`, `settings` and window, and every body B, the span ends `c_1.t … c_n.t` equal,
  bit for bit, the `jdUt` of `transitLedger`'s `sign` events of B. The `vakra` boundaries inside `(t0, t1)` equal its
  `station` events of B. The sign spans' `from`, `to` and `motion` equal its events'. (COMPUTED: 0 mismatches for the
  nine grahas over the bench chart's 36 months, with `scanBody` exported in a scratch copy, §12 `gocost.mjs`.)
  - Exception (fix round 2, F6): under `TRUE_PUSHYA` and `TRUE_REVATI`, where §1's uniqueness bound fails, it fails
    until R8 is applied. The scans see different spurious stations because they follow different classifiers (§2.3).
    For the same reason GO5, which follows ten arc classifiers, can list stations that neither GO1 nor the ledger
    lists. The 36-month cases of §7.1 item 1 under `TRUE_PUSHYA` pass only because their windows meet no passage
    with a slow planet. INV-GO1-4's windows test it at the passages.
- **INV-GO1-2.** The spans tile `[t0, t1)` exactly: the first `start` is `t0`, each `start` equals the previous `end`,
  and the last `end` is `t1`. Consecutive signs differ by ±1 mod 12, in the direction `enteredBy` names.
- **INV-GO1-3.** The reply does not depend on `input.dateTime`, `timeKnown`, `timeMode` or `offsetChoice`. Under
  geocentric positions it does not depend on `input.place` either.
- **INV-GO1-4 (fix round 1; F4, F5).** For Ma–Sa under geocentric positions, `vakra` does not depend on the window
  start. Take two windows and an interval I inside both. Clipped to I, the two `vakra` lists have the same number of
  spans, and each pair of ends agrees within 2 s. 2 s covers the station noise band of T §3.5 (Saturn 1.5 s), inside
  which the reference bisection's choice depends on the grid, so on the window start. The true node is excluded (T
  §3.1: its short reversals depend on the grid), and so are topocentric positions (T §3.5: the parallax wobble).
  - The test windows straddle seven passages of the Sun by δ Cnc at which a planet is slow (F5): Jupiter 2090-08-01
    and 2078-08-01, Saturn 1997-08-01, 1956-07-31 and 2026-08-01, and, since fix round 2, Mars 2033-08-01 (`tc` JD
    2463810.61) and Mercury 2065-08-01 (`tc` JD 2475498.81), because the invariant is stated for Ma–Sa. `tc` is the
    instant of the steepest fall of the TRUE_PUSHYA ayanāṃśa, to 0.01 d (F5; §12 `passages.py`), and the 80-d windows
    start at `floor(tc) − 40.5 + k/24` for k = 0 … 23 (24 hourly grid phases) and at `tc − 1`, `tc − 0.25`,
    `tc − 0.1`, `tc` and `tc + 0.1`: 29 windows, 406 pairs.
  - The same windows test INV-GO1-1 (fix round 2): in each window GO1's crossings, initial state and stations equal
    the ledger's for the same body.
  - It holds under `LAHIRI`: at each of the seven passages 0 of 406 pairs of windows disagree, and GO1 equals the
    ledger in every window (§7.1).
  - The same test asserts that no window lists more stations within 1 d of the passage than the planet makes there
    against the stars, that is with the deflection left out of the ayanāṃśa: none for Jupiter 2090 and Saturn 2026
    (its station is on 2026-07-26), one for the other three of F5's passages, and one each for Mars 2033 and Mercury
    2065 (§12 `nodefl.py`, `passages.py`, F5). LAHIRI puts Mars's direct station at 2033-08-01T14:26Z and Mercury's
    at 2065-08-01T10:07Z, as the deflection-free predicate does.
  - It fails under `TRUE_PUSHYA` at every one of the seven passages until R8 is applied. Of the 406 pairs of windows,
    79 disagree for Jupiter 2090, 248 for Saturn 1997, 198 for Saturn 1956, 198 for Jupiter 2078, 27 for Saturn 2026,
    100 for Mars 2033 and 204 for Mercury 2065. These are the TypeScript engine's counts. The oracle twin samples
    every grid point, without the coarse pass, so it finds other counts (75 for Jupiter 2090, 96 for Saturn 2026). Three windows list extra stations (F5), and two windows of Saturn 2026
    list other stations than the ledger (F6). SE's sidereal speed changes sign at Mars 2033-08-01T01:26, 03:53 and
    15:12Z, and at Mercury 2065-08-01T07:00, 08:55 and 10:27Z, each against one deflection-free station (§12
    `passages.py`).
  - Under `TRUE_CITRA`, where §1's bound holds, the same check passes at two passages of the Sun by Spica with a
    station within a day (fix round 2; `tc` the fastest change of the deflection term): Saturn 1973-10-17 (`tc` JD
    2441972.50) and Jupiter 2021-10-17 (JD 2459504.80). Each window lists the one station, and GO1 equals the ledger
    (§12 `spica_passages.py`).
  - Under `TRUE_REVATI`, where §1's bound fails for Ma, Ju and Sa, it fails at the Sun's passage of ζ Psc on
    1918-04-09 (`tc` JD 2421692.91, fix round 2) until R8 is applied. SE's sidereal speed of Saturn changes sign at
    06:05, 16:13 and 17:48 UT against one deflection-free station at 13:32 (§12 `revati_passages.py`), and 54 of the
    406 pairs of windows disagree: the direct station is listed at 06:04:07 or at 17:46:42, as the window start decides.

---

## 3. GO2 `gocaraAspectSpans`

### 3.1 Rule and sources

A transiting graha G in sign `s` relates to a target sign T in one of two ways:
- it **occupies** T when `houseFrom(T, s) = 1`;
- it **aspects** T, with `nth = houseFrom(T, s)`, when that house is in `GOCARA_ASPECT_HOUSES[G]`.

`GOCARA_ASPECT_HOUSES` is `{ Ju: [5, 7, 9], Sa: [3, 7, 10] }`. These are BPHS 26.2–5's whole-sign dṛṣṭi of Jupiter
and Saturn [VERIFIED JM §4.1, BPHS 26.2–5]: the 7th for every graha, the 5th and 9th for Jupiter, the 3rd and 10th for
Saturn. The count is inclusive: the target is the nth sign counted from G's sign, which counts as 1.

The verse defines natal dṛṣṭi. Reading the aspect in transit is modern practice, taught by K. N. Rao (TEMPORA and LOVA
state it; RAO not read). So the reply is tagged `'modern'` (INSTRUMENTS T1-02: `[modern: K. N. Rao]`). The settings do
not change the sets. `drishti.nodes` concerns Rāhu and Ketu, and `strength.drishti.*` concerns the partial grades,
which are not drawn.

The relation sets of a target T are:
- Jupiter in `{T, T − 4, T − 6, T − 8}`;
- Saturn in `{T, T − 2, T − 6, T − 9}`, all mod 12.

For example, Saturn in Aquarius aspects Leo with `houseFrom(4, 10) = ((4 − 10) mod 12) + 1 = 7`.

### 3.2 Algorithm

`gocaraAspectSpans(req: GocaraAspectSpansRequest, opts)` with `req = {input, settings, body, targetSign, startJdUt,
endJdUt}`:

1. Validate. The engine adds `body ∉ {'Ju', 'Sa'}` and `targetSign` not an integer 0…11 to §2.1's table, both
   `INVALID_INPUT`.
2. `spans` = GO1's sign spans of `body` over the same window (§2.2, `bodies = [body]`).
3. For each span `[a, b)` with sign `s`, in order, let `n = houseFrom(targetSign, s)`:
   - `n = 1`: append `{start: a, end: b}` to `occupy`;
   - `n ∈ GOCARA_ASPECT_HOUSES[body]`: append `{start: a, end: b, nth: n}` to `aspect`;
   - otherwise nothing.
4. Reply:

   ```
   { body, targetSign, occupy, aspect, tag: 'modern',
     source: 'BPHS 26.2–5 (graha dṛṣṭi, whole sign: Jupiter the 5th, 7th and 9th; Saturn the 3rd, 7th and 10th); aspect in transit as K. N. Rao teaches it [modern]; IR-GO §3' }
   ```

   The source string is exact, with ASCII apostrophes, and is compared exactly in the dump.

**No merge is needed.** No two signs of one relation set are adjacent. Jupiter's offsets `{0, 4, 6, 8}` and Saturn's
`{0, 2, 6, 9}` contain no two values 1 apart mod 12. Consecutive GO1 spans are in adjacent signs (INV-GO1-2), so two
consecutive spans are never both related to T. Each list therefore holds GO1's spans unchanged and never touching. A
retrograde exit and re-entry give two spans with the same `nth`, and the span between them is in a sign with no
relation.

### 3.3 Edge cases

| Case | Behaviour |
|---|---|
| Unknown time, DST, polar | As GO1 (§2.3): the birth instant is not read |
| Retrograde re-entry (V-GO2-01, V-GO2-02) | Each pass is its own span |
| `targetSign` that the body never relates to in the window | `occupy: []`, `aspect: []` |
| Window ends | Spans are clipped to `[t0, t1)` as GO1's are. There is no `'open'` field: the consumer reads GO1 for that |

---

## 4. GO3 `doubleTransitSpans`

### 4.1 Rule and sources

The double transit of a bhāva X holds while **both** Jupiter and Saturn relate to it in the GO2 sense: occupation or
their whole-sign aspects. TEMPORA states the rule with "the house or its lord", LOVA with the house only. Both
attribute it to K. N. Rao. RAO was not read, so the reply always carries `unverified: true`.

Two variants:
- **`'x'`**: relate to X's sign. This is the default reference (INSTRUMENTS T1-02).
- **`'xOrLordSign'`**: relate to X's sign or to the natal D1 sign of X's lord, TEMPORA's "the house or its lord".
  T1-02 tags it `[modern · unverified]`.

Two readings of the second variant are possible:
- **Inclusive** [IMPL, §11 D3]: each graha may relate to a different target. Jupiter may aspect X while Saturn occupies
  the lord's sign.
- **Strict**: both relate to one common target.

TEMPORA's sentence ("both influence the house or its lord at the same time") admits both. The inclusive reading is
taken, and V-GO3-04 pins the difference.

### 4.2 Targets

`doubleTransitSpans(req: DoubleTransitSpansRequest, opts)` with `req = {input, settings, x, reference, variant,
startJdUt, endJdUt}`:

1. **Validate.** The engine adds to §2.1's table, each `INVALID_INPUT`: `x` not an integer 1…12, `reference ∉ {'lagna',
   'moon'}`, and `variant ∉ {'x', 'xOrLordSign'}`.
2. **Natal chart.** `natal` is the natal chart of §1. Cancellation is checked before it.
3. **Unknown time** (`input.timeKnown === false`). `INVALID_INPUT`, with the exact message, when:

   | Condition | Message |
   |---|---|
   | `reference = 'lagna'` | `doubleTransitSpans: the birth time is unknown, so the Lagna is not known` |
   | `reference = 'moon'` and `natal.indeterminate` lists `bodies.Mo.sign` (UT-7.2: `unknownTime.moonSigns.length > 1`) | `doubleTransitSpans: the birth time is unknown and the Moon changes sign during the birth date` |
   | `variant = 'xOrLordSign'` and `natal.indeterminate` lists `bodies.<L>.sign` for `L = SIGN_LORD[Sx]` | `doubleTransitSpans: the birth time is unknown and <L>'s sign changes during the birth date` |

   `<L>` is the graha id, for example `Ve`. Otherwise the signs read below hold all day, and the reply is the same at
   every instant of the birth date.
4. **Reference sign.**
   - `R = natal.lagna.sign` for `'lagna'`, or `natal.bodies.Mo.sign` for `'moon'`.
   - `Sx = (R + x − 1) mod 12`. Equivalently, `houseFrom(Sx, R) = x`.
5. **Targets.**
   - `'x'`: `[Sx]`.
   - `'xOrLordSign'`: with `L = SIGN_LORD[Sx]` and `Ls = natal.bodies[L].sign`, `[Sx, Ls]`; `[Sx]` when `Ls = Sx`.

### 4.3 Spans (`src/shared/astro/doubleTransit.ts`, pure)

The shared module (D24: one implementation; pure and DOM-safe; it imports only `'../types'` and `'./houseFrom'`):

```ts
/** IR-GO §3.1 (BPHS 26.2–5): the houses, counted inclusively from the transiting graha's sign, that it aspects. */
export const GOCARA_ASPECT_HOUSES: Readonly<{ Ju: readonly [5, 7, 9]; Sa: readonly [3, 7, 10] }>
/** IR-GO §3.1: 1 when `body` in `sign` occupies `target`, the aspected house when it aspects it, else null. */
export function gocaraRelation(body: 'Ju' | 'Sa', sign: number, target: number): 1 | 3 | 5 | 7 | 9 | 10 | null
/** IR-GO §4.2 step 5: [xSign] or [xSign, lordSign] (one entry when equal). */
export function doubleTransitTargets(xSign: number, variant: 'x' | 'xOrLordSign', lordSign: number): number[]
/** IR-GO §4.3: the maximal spans of [start, end) in which Jupiter and Saturn both relate to some target. */
export function doubleTransitSpansOf(
  ju: readonly { start: number; end: number; sign: number }[],
  sa: readonly { start: number; end: number; sign: number }[],
  targets: readonly number[],
): { start: number; end: number }[]
```

- **Domain.** A non-sign argument, an empty `targets`, or `ju` and `sa` that do not tile the same `[start, end)`
  throw a plain `RangeError`, as `houseFrom` does. The engine maps it to `INTERNAL`, since its own inputs can never
  trigger it.
- **`gocaraRelation`** returns `houseFrom(target, sign)` when that value is 1 or is in
  `GOCARA_ASPECT_HOUSES[body]`, else `null`. GO2 (§3.2 step 3) uses the same function.
- **`doubleTransitSpansOf`:**
  1. `B` = the sorted distinct instants of every `start` and `end` of `ju` and `sa`. Both tile the same interval, so
     `B` begins with its start and ends with its end.
  2. For each elementary interval `[B_i, B_{i+1})`, take Jupiter's sign `j` and Saturn's sign `k` on it: the spans
     that contain it.
  3. The interval is **in** when `∃ T ∈ targets: gocaraRelation('Ju', j, T) ≠ null` and
     `∃ T′ ∈ targets: gocaraRelation('Sa', k, T′) ≠ null`. This is the inclusive reading: `T` and `T′` may differ.
  4. Return the maximal unions of consecutive intervals that are in, in time order. Touching pieces merge.
     - With one target, no two related signs of either graha are adjacent (§3.2). Each boundary in `B` is one graha's
       move to an adjacent sign, so two in-intervals never touch.
     - With two targets, a graha's union of relation sets can hold adjacent signs. For `{Ta, Le}`, Saturn's union is
       `{Ta, Pi, Sc, Le} ∪ {Le, Ge, Aq, Sc}`, which holds Aq and Pi. So the pieces on either side of Saturn's Aq → Pi
       crossing merge (V-GO3-04).
- **The engine entry** computes GO1 for `bodies = ['Ju', 'Sa']` over the window, then `doubleTransitSpansOf` with the
  targets. Reply:

  ```
  { spans, variant, unverified: true,
    source: "K. N. Rao's double transit (Ups and Downs in Career, Vani Publications, 1993; the rule as two of his readers state it, the book not read) [unverified]; X or its lord's sign [modern · unverified]; aspects BPHS 26.2–5; IR-GO §4" }
  ```

  The source string is exact, with ASCII apostrophes, and is the same for both variants.

### 4.4 Edge cases

| Case | Behaviour |
|---|---|
| Unknown time | §4.2 step 3. `'moon'` answers on a day the Moon keeps its sign (V-GO3-05). The renderer's River shows the daśā candidates under an unknown time (IR-DA §11 Q7), so S18 does not normally ask |
| Ambiguous or nonexistent local time without `offsetChoice` | `TimeError('TIME_UNRESOLVED')` from the natal chart (AC §4.3), as `transitLedger`. With `offsetChoice` the chart's instant is used (V-GO-D-01) |
| Polar birthplace | Computed with the chart's Lagna, which SE gives at any latitude. No refusal, as IR-DA and IR-OV (V-GO3-04, Tromsø) |
| Retrograde re-entry of either graha | Splits a span where the re-entered sign has no relation, and restarts it on the return (V-GO3-03 Sg). LOVA prints both of its splits: Pisces in 2003 and Virgo and Capricorn in 2005 (V-GO3-02) |
| Lord in X's own sign | One target: both variants give the same spans (V-GO3-04, Tromsø) |
| Nakṣatra boundaries, stations | Not used directly. The span ends are GO1's sign crossings, with GO1's edge cases |
| A window in which neither graha changes sign | Either `[[t0, t1)]` or `[]` |

### 4.5 The oracle's independent path

`oracle/py/transit_spans.py` must not port `doubleTransit.ts`. It computes GO3 by interval algebra on its own GO2
replies:
1. For each target T: `J_T` = the union of `occupy` and `aspect` of GO2 (Jupiter, T), and likewise `S_T` for Saturn.
2. `J = ∪_T J_T` and `S = ∪_T S_T`, each merged where spans touch.
3. `spans = J ∩ S`, merged where spans touch.

Every boundary is a GO1 crossing instant of Jupiter or Saturn, or `t0` or `t1`. So the two paths agree exactly when
their GO1 instants agree.

---

## 5. GO5 `transitContacts`

### 5.1 Natal points

`transitContacts(req: TransitContactsRequest, opts)` with `req = {input, settings, bodies, natalPoints, startJdUt,
endJdUt}`.

1. **Validate.** The engine adds `natalPoints` empty, longer than 10, with a duplicate, or with a value outside
   `{'As'} ∪ CANON` to §2.1's table, as `INVALID_INPUT`.
2. **Natal chart.** `natal` is the natal chart of §1.
3. **Points with a known time.** For each requested point `p`, in the order As, then `CANON`:
   - `{point: 'As', lon: natal.lagna.lon}`;
   - `{point: P, lon: natal.bodies[P].lon}`.

   Under topocentric positions these longitudes are the chart's topocentric ones, the same position function as the
   transits. Each graha's point carries its time of birth, `birth: {start: natal.time.jdUt, end: natal.time.jdUt}`,
   which step 5 of §5.2 reads (fix round 2, D11). The Lagna's carries none: the Lagna never transits.
4. **Points with an unknown time** (`input.timeKnown === false`).
   - `'As'` is `INVALID_INPUT` with the message
     `transitContacts: the birth time is unknown, so the Lagna is not a natal point`. INSTRUMENTS T1-03 States: "no
     Lagna (no staff, contacts …)".
   - Each graha P gives the edges of its day range (UT-8): `{point: P, lon: norm(a.lo)}` and
     `{point: P, lon: norm(a.hi)}` with `a = natal.unknownTime.arcs[P]`, in ascending `lon`. The two collapse to one
     when the longitudes are equal.
   - For the Moon these are "contacts with both edges" of T1-03.
   - Each edge carries the birth day as its time of birth, `birth: natal.unknownTime.window` (`{start: U0, end: U1}`).

### 5.2 Rule

`transitContactsAt(settings, place, bodies, points, startJdUt, endJdUt, opts)` is exported from `transitSpans.ts`.
`transitContacts` calls it with §5.1's points, and the tests call it with any longitude. It takes `points` as
`{point, lon, birth?}[]`, each `lon` finite in `[0, 360)` and each `birth`, when present, with finite `start ≤ end`
(`INVALID_INPUT` otherwise), and applies the window rule of §1 to `[t0, t1)`. A point without `birth` is a plain
longitude: step 5's own-passage rule does not apply to it.

1. **Lookback.** `lo = max(jdUtMin, t0 − 400)`. 400 d is `transits.ts` `PASSAGE_EDGE_DAYS`, longer than the longest run
   of §5.3.
2. **Scan.** For each body B of `bodies` in `CANON` order, run `scan(B, lo, t0, t1, [arc(p.lon) for p in points])`.
   Each point gets one classifier, and the grid is anchored at `t0`.
3. **Contacts.** A crossing of classifier `arc(P)` is a **contact** when it passes the boundary at P itself:
   - `from = 11, to = 0` is `motion: 'direct'`;
   - `from = 0, to = 11` is `motion: 'retrograde'`.

   The other eleven boundaries of the classifier, at `P + 30k`, are ignored.
4. **Pass.** Take the contacts of B with point p in `[lo, t1]`, in time order, the lookback included. The first has
   `pass = 1`. Each later contact has `pass = previous.pass + 1` when its motion differs from the previous contact's,
   and `pass = 1` when the motion is the same. A **run** is a maximal sequence of alternating contacts. Equivalently,
   it holds all crossings of one unwrapped longitude `P + 360n`: a run starts and ends in the body's net direction, so
   two runs at levels 360° apart meet with equal motions.
5. **Emit** each contact with `t0 < jdUt < t1` as `{body, point, pointLon: lon, jdUt, motion, pass}`, except a
   departure and a graha's own passage at birth (both below).
   - **A contact at `t0` (F2, F3, D9).** A contact's instant is the root of `λ_B(t) = P`. Let B's longitude at `t0`
     (the position function of §5.1 step 3 at `t0`, the scan's initial `lon`) equal `P` bit for bit. Then B is on `P`
     at `t0`, and the root is `t0` itself.
     - Moving direct, B is in arc 0 from `t0` on. The scan reports that contact at `t0` or before it, so it is not
       emitted, and no special case arises.
     - Moving retrograde, B leaves `P` backwards, and the scan reports that contact at its first evaluated instant in
       arc 11, after `t0`. This crossing is the **departure**: B's first crossing at `P` after `t0`, when that crossing
       is retrograde and comes before B's first located station after `t0` (§1). The Sun, the Moon and the mean nodes
       have no located station, so for them the bound is the window's end.
   - The departure is the contact at `t0` of §5.4: counted in the run, not emitted.
   - The rule names the departure by its place in the scan, not by a time bound (F3). Between `t0` and B's next
     station B's geocentric longitude moves one way (T §3.5). Moving retrograde from `P`, its one crossing at `P` there
     is the departure. Moving direct, B stays above `P` there, and the scan finds none, except in the station noise
     band (fix round 2). When `t0` lies within about a minute of B's next located station (Saturn), the ephemeris's
     millisecond noise decides what the scan sees. It can report a retrograde crossing at `P` before the located
     station, which this rule then takes as the departure and drops; B's geometric return after the station is then
     not listed. Or it can report that return, seconds to minutes after `t0`, with pass 2. COMPUTED, Saturn's
     retrograde station of 2026-07-26T18:57:33.85Z, Greenwich, Lahiri (§12 `probe2.mjs`, `probe5.mjs`): from a birth at
     18:57:30 no return is listed; from 18:57:00 a return is listed at 18:58:08.668, and from 18:50:00 at 19:05:07.391,
     each retrograde with pass 2. Pass 3 falls on 2027-03-15T08:43:01.7 in every case.
   - The departure is not always within 1 ms of `t0`. The scan reports a crossing up to 1 ms after its last evaluated
     instant still in arc 0 (T §3.5), and the position function can still equal `P` after `t0`. SE's mean node keeps
     one longitude for up to 5 JD ulps (one ulp of a 20th- or 21st-century JD is 40.2 µs) and then steps by about
     1.3e-10° (COMPUTED, §12 `nodestep.py`).
   - The departure belongs to a body that is retrograde at the chart instant, against its own natal point, in a window
     that starts at the chart instant: always the mean nodes; Ma–Sa, and the true node, when retrograde at birth. It is
     the natal position, not a return.
   - **A graha's own passage at birth (fix round 2, F7, D11).** For a point of graha B with a time of birth
     `birth = {start: T0, end: T1}` (§5.1 steps 3–4), and B itself transiting, the crossings of that point by B with
     `T0 − 1 s ≤ jdUt ≤ T1 + 1 s` are counted in the run but not emitted. `[T0, T1]` is the chart instant
     `natal.time.jdUt` (T0 = T1) under a known time, and the birth day `natal.unknownTime.window` = `[U0, U1]` under an
     unknown one. "1 s" is the float64 expression `1 / 86400` d, subtracted from T0 and added to T1.
     - Under an unknown time, B moves over its own day range on the birth day. It is inside the range all day and
       reaches an edge only at an end of the day (U0 or U1) or at a station inside the day. So every crossing of an
       edge by B on that day is its natal position, wherever the window starts. Without this rule, a window that starts
       at the chart instant or at U0 lists each graha's arrival at its own edge at U1, nine meaningless contacts.
     - Under a known time, the rule covers a window that starts before the chart instant: B passes its own natal
       longitude at the chart instant. A window that starts at the chart instant is the departure's case: the
       departure lies within 1 s after T0 (INV-GO5-4), so both rules drop it.
     - 1 s covers the scan's reporting delay (above: the hold time plus 1 ms, at most 1.0058 ms over F3's 500 cases).
       Outside the station noise band, B cannot come back to its own point within 1 s: coming back needs a station.
     - The rule is a time bound, unlike the departure's (F3), because under an unknown time B is on its point over a
       day, not at one instant. An edge is B's position at U0 or U1 only up to the rounding of UT-7.1(a)'s
       normalisation, and an edge at a station inside the day is touched, not crossed. So no place in the scan names
       these crossings, while the day does.
6. **Order:** by `jdUt`, then the body in `CANON`, then the point (As first, then `CANON`), then `pointLon` ascending.

### 5.3 Pass bounds (why `pass` can exceed 3, request R2)

- **Ma, Me, Ve, Ju, Sa under geocentric positions: at most 3.**
  1. Between two stations the longitude is monotonic, so a level is crossed at most once per motion run.
  2. Consecutive retrograde loops never overlap. Loop k+1's direct-station longitude exceeds loop k's
     retrograde-station longitude, unwrapped, by at least Me 88.8°, Ve 551.7°, Ma 373.9°, Ju 19.9° and Sa 4.67°.
     COMPUTED over every loop 1800–2400 (Me 1 890, Ve 375, Ma 281, Ju 549, Sa 579 loops), §12 `loops.py`.
  3. So a level lies in at most one loop's arc `[λD, λR]`. There it is crossed direct, retrograde, direct (passes 1,
     2, 3); elsewhere it is crossed once (pass 1). Largest loop arc: Ma 19.51°.
  4. The longest run, from the first to the third crossing of a level, lasts Me 59 d, Ve 112 d, Ma 216 d, Ju 301 d and
     Sa 338 d. That is less than the 400-d lookback, so every run with a contact in `(t0, t1)` is seen whole whenever
     `lo = t0 − 400`.
- **Su, Mo, mean nodes: always 1.** They never turn (T §2): every contact of Su and Mo is direct, and every contact of
  a mean node is retrograde.
- **True node: up to 9 observed.** COMPUTED on the 0.25-d grid with SE's speed sign, §12 `truenode.py`:
  - in 2000–2030, 1 581 stations; at 20 000 random levels the runs measured {1: 18 867, 3: 1 025, 5: 99, 7: 8};
  - in 1801–2399, 31 546 stations; the longest run has 9 crossings, and the longest run span is 59.8 d;
  - V-GO5-06 is a run of 7 in 2024.
- **Ma–Sa under topocentric positions.** A natal point within the parallax wobble of a station longitude can be
  crossed more often or in another order. The wobble is |λtopo − λgeo| ≤ 21.2″ (Ma) … 1.1″ (Sa) within ±4 d of a
  station (T §3.1). The scan lists one crossing per geocentric monotonic sub-interval (T §3.5), so a run of 3 is not
  guaranteed there. The rule is applied as written.

`TransitContact.pass` is `number` in `src/shared/types/instruments.ts`, with R2's comment: IC applied R2 to the type
before GO5's code landed. `IC.md` §4 still prints `pass: 1 | 2 | 3`, `INSTRUMENTS.md:1749` still says "(1, 2, 3)",
and `INSTRUMENTS-PORT.md:574` does not name the true node's longer runs. So R2 (for `IC.md`) and R4 stay open.

### 5.4 Edge cases

| Case | Behaviour |
|---|---|
| Unknown time | §5.1 step 4: As refused, two edges per graha (V-GO5-05). A graha's crossings of its own edges on the birth day, `[U0 − 1 s, U1 + 1 s]`, are counted, not listed (§5.2 step 5, D11, INV-GO5-5) |
| A window that starts before the chart instant (known time) | A graha's passage of its own natal longitude at the chart instant, within 1 s, is counted, not listed (§5.2 step 5, D11) |
| Ambiguous or nonexistent local time without `offsetChoice` | `TIME_UNRESOLVED` from the natal chart (V-GO-D-01) |
| Polar birthplace | `As` is the chart's `lagna.lon`. No refusal |
| A point at or near a station longitude (V-GO5-04) | A point just inside the loop is crossed twice within days of the station, passes 1 and 2, then once more after the other station. A point just outside the loop is not crossed near it. A point within about 1e-8° of the station longitude is decided by the slow-bracket bisection (T §3.5): two contacts seconds apart, or none |
| A point on a sign boundary (`P = 30k`) | The contacts equal the ledger's `sign` events at that boundary (INV-GO5-1) |
| A point on a nakṣatra boundary | An ordinary longitude: nakṣatras are not used |
| Retrograde re-entry | The re-entry is pass 2 and the final passage pass 3 |
| A body crossing its own natal longitude (a return) | Listed like any other contact |
| A contact exactly at `t0` | Not emitted, but counted in the run (it lies in `[lo, t1]`). This includes a retrograde body sitting on `P` at `t0`, whose departure the scan reports just after `t0` (§5.2 step 5, F2, F3) |
| Lookback clipped by `jdUtMin` (`t0 − 400 < jdUtMin`, windows starting before 1801-02) | Passes are counted from `jdUtMin`. A run already under way there starts at 1 (§11 D7) |
| Ketu as a transiting body | The scan's Ketu (§1): its contacts are Ketu's own longitude crossing P |
| Star-anchored ayanāṃśa where §1's uniqueness bound fails (`TRUE_PUSHYA`: Ma–Sa; `TRUE_REVATI`: Ma, Ju, Sa), with the planet slow near a station while the Sun passes the reference star | **Known defect; not accepted until R8 is ruled and applied** (§2.3, F4, F5, F6). A lost, early or spurious station changes the monotonic sub-intervals and the departure bound of §5.2 step 5. A point within a few arcseconds of the planet's longitude during the passage can then be crossed in a different number or order, with other passes. Which of these happens depends on the window start. GO5's scan follows ten arc classifiers, so its coarse pass samples other stretches fully than GO1's or the ledger's, and its stations can differ from theirs over the same window (F6). `TRUE_CITRA` meets the bound: accepted (§1) |

### 5.5 Invariants

- **INV-GO5-1.** For points `P = 30k` (k = 0…11), the contacts of every body over the window equal the ledger's sign
  crossings of that body within 1 ms, and their motions match. COMPUTED bit for bit for the nine grahas over the bench
  chart's 36 months (§12 `gocost.mjs`).
- **INV-GO5-2.** For Ma–Sa under geocentric positions, `pass ≤ 3`, and pass 2 is always retrograde. For Su, Mo and the
  mean nodes, `pass = 1`.
- **INV-GO5-3.** Contacts inside `(t0, t1)` do not depend on the lookback, and passes do not depend on `t1`.
- **INV-GO5-4 (F2, F3).** With `startJdUt` the chart instant and `natalPoints` the nine:
  - each body's natal longitude equals its position at `t0` bit for bit, under geocentric and topocentric positions
    and with mean and true nodes;
  - no body has a listed contact with its own natal point within 1 s after `t0`. 1 s is far beyond the scan's delay
    in reporting the departure (§5.2 step 5: at most the time the position function holds `P` plus 1 ms; over the 500
    cases of F3, 1.0058 ms in the engine and 0.6437 ms in the oracle) and far below the time any body takes to come
    back to its natal point when it is not at a station. Within about a minute of a located station (Saturn), the
    return across the station can come seconds after `t0`, or be dropped, as the ephemeris's millisecond noise decides
    (§5.2 step 5, fix round 2). The test charts have no birth that close to a station, and §7.1 item 4 pins the
    behaviour at one;
  - under geocentric positions, the scan of a body moving retrograde at `t0` (Ma–Sa retrograde at birth, the mean
    nodes) has the departure just after `t0`;
  - the departure is still counted. For Ma–Sa retrograde at birth under geocentric positions, the next contact with
    the natal point, after the direct station, is direct with pass 3.

  The tests cover a chart with Ma, Me, Ju and Sa retrograde at birth (the bench chart).
- **INV-GO5-5 (fix round 2; F7, D11).** For each graha B and each of its own natal points, no contact of B with that
  point is listed within `[T0 − 1 s, T1 + 1 s]`, its time of birth widened by 1 s (§5.2 step 5), wherever the window
  starts. Each such crossing is counted: every other contact has the pass it has when the points are given without
  their time of birth. Tested under an unknown time from the working instant, from U0 and from 10 d before U0, and
  under a known time from 10 d before the chart instant. From the working instant, from U0, and from before the chart
  instant, each of the nine grahas has such a crossing (the review's nine arrivals at U1, F7).

---

## 6. External vectors

The fixture is `test/fixtures/external/IR-GO.json`, written from this section with each vector's source and
provenance. Unless a row says otherwise, settings are the defaults: Lahiri, mean nodes, `alwaysRetrograde: true`,
geocentric. "Any place" means the reply does not depend on the place (GO1, GO2). TT values convert to UT with the
engine's ΔT, about 68.8 s in 2026. "IST date" means the UT instant + 5 h 30 min falls on that civil date.

### 6.1 GO1

| Id | Request | Expected | Tolerance | Provenance |
|---|---|---|---|---|
| V-GO1-01 | Sa, window [2022-01-01T00:00Z, 2024-01-01T00:00Z) (JD 2459580.5 … 2460310.5) | signs: Cp `[t0, 2022-04-29T02:24Z)` open→direct; Aq `[…, 2022-07-12T09:17Z)` direct→retrograde; Cp `[…, 2023-01-17T12:34Z)` retrograde→direct; Aq `[…, t1)` direct→open. vakra: `[2022-06-04T21:01Z, 2022-10-23T04:09Z)`, `[2023-06-17T16:19Z, 2023-11-04T07:47Z)` | ±3 min | published (VAYA-SA-SIGN, VAYA-SA-STATION) |
| V-GO1-02 | Ra, Ke, window [2025-01-01T00:00Z, 2026-01-01T00:00Z), `alwaysRetrograde` true and false | Ra: Pi `[t0, 2025-05-18T14:04Z)` open→retrograde, Aq `[…, t1)` retrograde→open. Ke: Vi and Le with the same ends. vakra `[[t0, t1)]` for both, under both settings | ±3 min | published (VAYA-RA-2025, VAYA-KE-2025; the mean node identified by fit, IR-SKY V-GO4-16) |
| V-GO1-03 | Me, window [2026-06-20T00:00Z, 2026-08-10T00:00Z) | signs: Ge `[t0, D1)` open→direct; Cn `[D1, R2)` direct→retrograde; Ge `[R2, D3)` retrograde→direct; Cn `[D3, t1)` direct→open. D1 = 2026-06-22T10:01:49.7 TT, R2 = 2026-07-07T05:17:29.7 TT, D3 = 2026-08-05T14:25:25.3 TT. vakra `[2026-06-29T17:35:38.7 TT, 2026-07-23T22:59:53.2 TT)` | crossings 10 s, stations 60 s | derived from published (PAC-NL26 via E13a's PAC-ME-LOOP-90: an 8-point Lagrange interpolant of the printed 0h TT longitudes, roots by bisection; §12 `pac_contacts.py` reproduces the three crossings to 0.1 s) |
| V-GO1-03b | Me, window [2026-07-01T00:00Z, 2026-08-10T00:00Z) | Cn `[t0, R2)` open→retrograde; Ge `[R2, D3)`; Cn `[D3, t1)`. vakra `[t0, 2026-07-23T22:59:53.2 TT)`, because the initial state is retrograde | as V-GO1-03 | derived from published (PAC-ME-LOOP-90-CUT) |
| V-GO1-04 | Ju, Sa, `core.ayanamsa.mode = 'TRUE_PUSHYA'`, window [2027-01-01T00:00 IST, 2029-01-01T00:00 IST) = [2026-12-31T18:30Z, 2028-12-31T18:30Z) (JD 2461406.2708333 … 2462137.2708333) | Ju: Le open→retrograde, Cn, Le, Vi, Le, Vi, Li →open, with span ends on the IST dates a1 2027-02-03 (retrograde), a2 2027-06-19, a3 2027-11-18, a4 2028-03-08 (retrograde), a5 2028-07-17, a6 2028-12-18. Sa: Pi open→direct, Ar, Pi, Ar →open, with ends b1 2027-05-23, b2 2027-11-03 (retrograde), b3 2028-02-11 | the IST date of each end | published (TEMPORA Table A: each crossing's date, which the page makes the last date of the earlier row) |

V-GO1-04 notes. COMPUTED SE TRUE_PUSHYA instants, for information only (§12 `ingress.py`):

| End | Instant |
|---|---|
| a1 | 2027-02-02T21:28:18Z |
| a2 | 2027-06-19T05:17:10Z |
| a3 | 2027-11-18T10:03:38Z |
| a4 | 2028-03-08T12:22:16Z |
| a5 | 2028-07-17T09:24:19Z |
| a6 | 2028-12-18T02:43:18Z |
| b1 | 2027-05-22T23:49:01Z |
| b2 | 2027-11-03T17:21:23Z |
| b3 | 2028-02-10T22:59:15Z |

- **Minutes.** The page prints each crossing to the minute, IST: a1 04:22, a2 11:09, a3 14:59, a4 19:13, a5 15:18,
  a6 07:02, b1 05:29, b2 23:32, b3 02:00. The page's minus SE's, rounded to the minute: a1 +84, a2 +22, a3 −35,
  a4 +81, a5 +24, a6 −71, b1 +10, b2 +41, b3 −149 min. So only the date is asserted. (Fix round 1: this list
  was in time order without labels, which read wrongly against the table above.)
- **The page's anchor (fix round 2).** The page names its method as the Swiss Ephemeris with True Pushya, but its
  minutes do not come from SE's SIDM 29. COMPUTED (§12 `tempora_anchor.py`): the planet's longitude at each printed
  minute, minus the boundary crossed, in arcseconds:

  | Anchor (δ Cnc at 106°) | a1 | a2 | a3 | a4 | a5 | a6 | b1 | b2 | b3 | Spread |
  |---|---|---|---|---|---|---|---|---|---|---|
  | SE SIDM 29 (the star's apparent place) | −27.1 | +8.9 | −12.8 | −26.1 | +9.3 | −26.0 | +2.7 | −7.5 | −30.4 | 39.7″ |
  | the star without light deflection (`SEFLG_NOGDEFL`) | −27.1 | +8.9 | −12.8 | −26.1 | +9.3 | −26.0 | +2.7 | −7.5 | −30.4 | 39.7″ |
  | the star without annual aberration (`SEFLG_NOABERR`, with or without `SEFLG_NOGDEFL`) | −6.4 | −6.2 | −6.6 | −10.0 | −10.3 | −10.6 | −4.9 | −6.5 | −10.1 | 5.7″ |

  A printed minute is uncertain by 30 s, at most 0.23″ of longitude here, so it cannot explain a spread of 39.7″.
  The page's minutes fit an anchor that follows δ Cnc without its annual aberration (±20″ over a year), with a
  smooth further offset of about −6″ in 2027 and −10″ in 2028. Under that anchor the page minus the crossing is +20,
  −15, −18, +31, −26, −29, −18, +35 and −50 min. All nine crossing dates agree under SE SIDM 29 and under the
  aberration-free anchor, so the date-only assertion stands. The vector checks TEMPORA's dates, not SE SIDM 29's
  minutes. R8 asks whether the star's annual aberration is to stay in the ayanāṃśa.
- **Margin.** The smallest margin of an SE instant to an IST midnight is 69 min (b2, 22:51 IST).
- **vakra** (COMPUTED, not on the page):
  - Ju: `[t0, 2027-04-13T02:00:05Z)`, `[2028-01-12T08:03:51Z, 2028-05-13T19:42:59Z)`;
  - Sa: `[2027-08-09T17:11:27Z, 2027-12-24T04:21:59Z)`, `[2028-08-22T21:46:10Z, t1)`.

### 6.2 GO2

Working, from §3.1:
- Saturn in Aq aspects Le `houseFrom(4, 10) = 7`, Ar `= 3` and Sc `= 10`. From Cp, Saturn reaches Pi as
  `houseFrom(11, 9) = 3`. From Pi it is in Pi (1); Le from Pi is the 6th (none).
- Jupiter in Ge occupies Ge and aspects Sg (7th). In Cn it aspects Pi (9th). In Ta it aspects Vi (5th). In Le it
  aspects Ar (9th), in Li Ar (7th).
- Saturn in Ar aspects Cp (10th). From Pi, Cp is the 11th (none).

| Id | Request | Expected | Tolerance | Provenance |
|---|---|---|---|---|
| V-GO2-01 | Sa, window [2022-01-01T00:00Z, 2026-01-01T00:00Z), targets Le (4), Pi (11), Sc (7) | Le: occupy `[]`; aspect `[2022-04-29T02:24Z, 2022-07-12T09:17Z)` nth 7, `[2023-01-17T12:34Z, 2025-03-29T16:15Z)` nth 7. Pi: occupy `[2025-03-29T16:15Z, t1)`; aspect `[t0, 2022-04-29T02:24Z)` nth 3, `[2022-07-12T09:17Z, 2023-01-17T12:34Z)` nth 3. Sc: occupy `[]`; aspect the two Aquarius spans, nth 10 | ±3 min (±2 min at 2025-03-29T16:15Z, as VAYA-SA-SIGN) | derived from published (VAYA-SA-SIGN) |
| V-GO2-02 | Ju, window [2025-01-01T00:00Z, 2026-01-01T00:00Z), targets Ge (2), Sg (8), Pi (11), Vi (5) | Ge: occupy `[2025-05-14T17:06Z, 2025-10-18T14:18Z)`, `[2025-12-05T11:56Z, t1)`; aspect `[]`. Sg: aspect the same two spans, nth 7. Pi: aspect `[2025-10-18T14:18Z, 2025-12-05T11:56Z)` nth 9. Vi: aspect `[t0, 2025-05-14T17:06Z)` nth 5 | ±3 min (±2 min at 2025-05-14T17:06Z) | derived from published (VAYA-JU-2025; the Gemini re-entry of 2025-12-05 is a retrograde re-entry) |
| V-GO2-03 | V-GO1-04's window and settings: Ju with target Ar (0), Sa with target Cp (9) | Ju/Ar: aspect `[t0, a1)` nth 9, `[a2, a3)` nth 9, `[a4, a5)` nth 9, `[a6, t1)` nth 7; occupy `[]`. Sa/Cp: aspect `[b1, b2)` nth 10, `[b3, t1)` nth 10 | IST date of each end | derived from published (TEMPORA) |

### 6.3 GO3

The engine vectors use the instrument-states `reference` input (`test/fixtures/instrument-states.json`: Chennai
1987-08-23 04:52 IST). Its Lagna and Moon are in Cn under Lahiri (109.40°, 108.88°) and under TRUE_PUSHYA (110.54°,
110.02°), COMPUTED. So `x = houseFrom(T, 3)` reaches target T, and `'moon'` gives the same replies as `'lagna'`.

**V-GO3-01** (published, TEMPORA Table A; TRUE_PUSHYA; V-GO1-04's window; `'lagna'`, variant `'x'`; the IST date of
every span end, with a1 … a6 and b1 … b3 as in V-GO1-04):

| x | X | Spans |
|---|---|---|
| 1, 2, 5, 8 | Cn, Le, Sc, Aq | `[]` |
| 3 | Vi | `[a3, b3)` |
| 4 | Li | `[a6, t1)` |
| 6 | Sg | `[t0, a1)`, `[b2, a3)` |
| 7 | Cp | `[b1, a2)`, `[b3, a4)`, `[a5, a6)` |
| 9 | Pi | `[a1, b1)`, `[a3, b3)` |
| 10 | Ar | `[a2, b2)`, `[a4, a5)`, `[a6, t1)` |
| 11 | Ta | `[a3, b3)` |
| 12 | Ge | `[a6, t1)` |

Working: Table A's ten rows give the jointly held signs below. Each agrees with §4.3:

| Row | Jupiter | Saturn | Jointly held signs |
|---|---|---|---|
| 1 | Le {Le, Sg, Aq, Ar} | Pi {Pi, Ta, Vi, Sg} | Sg |
| 2 | Cn {Cn, Sc, Cp, Pi} | Pi | Pi |
| 3 | Cn | Ar {Ar, Ge, Li, Cp} | Cp |
| 4 | Le | Ar | Ar |
| 5 | Le | Pi | Sg |
| 6 | Vi {Vi, Cp, Pi, Ta} | Pi | Ta, Vi, Pi |
| 7 | Vi | Ar | Cp |
| 8 | Le | Ar | Ar |
| 9 | Vi | Ar | Cp |
| 10 | Li {Li, Aq, Ar, Ge} | Ar | Ar, Ge, Li |

The spans of each sign are the union of its rows.

**V-GO3-02** (published, LOVA; Lahiri; window [2002-01-01T00:00Z, 2006-01-01T00:00Z); `'lagna'`, variant `'x'`).
LOVA counts from a Cancer Lagna, so x = 1 … 12 are Cn … Ge.

| x | X | Rule's spans (COMPUTED SE instants, §12 `ingress.py`; the engine agrees within 1 s, §12 `lova.mjs`) |
|---|---|---|
| 9 | Pi | `[2002-07-23T02:39:46Z, 2003-01-08T08:22:30Z)`, `[2003-04-07T14:42:05Z, 2003-07-30T06:26:08Z)`, `[2004-08-27T18:08:40Z, 2004-09-05T23:04:04Z)`, `[2005-01-13T09:34:24Z, 2005-05-26T01:53:13Z)` |
| 1, 5 | Cn, Sc | `[2002-07-05T06:51:56Z, 2002-07-23T02:39:46Z)`, `[2003-01-08T08:22:30Z, 2003-04-07T14:42:05Z)` |
| 2, 6 | Le, Sg | `[2003-07-30T06:26:08Z, 2004-08-27T18:08:40Z)` |
| 3, 7 | Vi, Cp | `[2004-09-05T23:04:04Z, 2005-01-13T09:34:24Z)`, `[2005-05-26T01:53:13Z, 2005-09-28T00:04:57Z)` |

Working, from the signs each graha relates to (§3.1: Jupiter in s relates to s, s + 4, s + 6 and s + 8; Saturn in s
to s, s + 2, s + 6 and s + 9):
- Ju Ge {Ge, Li, Sg, Aq} with Sa Ta {Ta, Cn, Sc, Aq}: Aq, until Jupiter enters Cancer on 2002-07-05.
- Ju Cn {Cn, Sc, Cp, Pi} with Sa Ta: Cn and Sc. This holds until Saturn enters Gemini on 2002-07-23, and again while
  Saturn is back in Taurus, 2003-01-08 to 2003-04-07.
- Ju Cn with Sa Ge {Ge, Le, Sg, Pi}: Pi.
- Ju Le {Le, Sg, Aq, Ar} with Sa Ge: Le and Sg.
- Ju Vi {Vi, Cp, Pi, Ta} with Sa Ge: Pi. With Sa Cn {Cn, Vi, Cp, Ar}: Vi and Cp. Saturn is in Cancer from
  2004-09-05, back in Gemini from 2005-01-13 to 2005-05-26, then in Cancer again.
- Ju Li {Li, Aq, Ar, Ge} with Sa Cn: Ar, from 2005-09-28.

LOVA prints five periods. Each printed date is asserted against the matching span end: its UT date and its IST date
are each within one civil day of the printed date. LOVA prints the split at each of Saturn's retrograde re-entries, as the rule gives it.

| LOVA's period | x | Asserted |
|---|---|---|
| Pisces "between July 24th, 2002 and July 30th, 2003" | 9 | the start of the span that holds 2002-10-01 (UT 2002-07-23); the end of the span that holds 2003-07-01 |
| Cancer and Scorpio while Saturn is back in Taurus "between January 9th and April 8th, 2003" | 1, 5 | the start and the end of the span that holds 2003-02-15 (UT 2003-01-08 and 2003-04-07) |
| the same Saturn retrograde, for Pisces | 9 | no span meets [2003-01-09T00:00Z, 2003-04-07T00:00Z] |
| Leo and Sagittarius "between July 30th 2003 and August 28th 2004" | 2, 6 | the start and the end of the span that holds 2004-01-01 (IST 2004-08-27 23:38 for the end) |
| Virgo and Capricorn "between September 6th, 2004 and September 27th, 2005" | 3, 7 | the start of the span that holds 2004-11-01 (IST 2004-09-06 04:34); the end of the span that holds 2005-09-01 (UT and IST date 2005-09-28) |
| Pisces while Saturn is back in Gemini from "January 14th, 2005" to "May 27th" | 9 | the start and the end of the span that holds 2005-03-01 (UT 2005-01-13 and 2005-05-26) |
| the same Saturn retrograde, for Virgo and Capricorn | 3, 7 | no span meets [2005-01-14T00:00Z, 2005-05-26T00:00Z] |

Each gap interval runs from LOVA's first printed date to the day before its last one, so that the one-day tolerance
of the span ends stays outside it.

Not printed by LOVA, so not asserted against it: Aquarius before 2002-07-05; Cancer and Scorpio from 2002-07-05 to
2002-07-23, before the article's first period; Pisces from 2004-08-27 to 2004-09-05, between its third and fourth
periods (Jupiter has entered Virgo, and Saturn is still in Gemini); Aries from 2005-09-28.

**V-GO3-03** (derived from published, VAYA-SA-SIGN and VAYA-JU-2025; Lahiri; window [2025-01-01T00:00Z,
2026-01-01T00:00Z); `'lagna'`, variant `'x'`; ±3 min, ±2 min at 16:15Z and 17:06Z).

Working, the five pieces of the window:
- P1 `[t0, 03-29T16:15Z)`, Ju Ta {Ta, Vi, Sc, Cp} with Sa Aq {Aq, Ar, Le, Sc}: Sc.
- P2 `[…, 05-14T17:06Z)`, Ju Ta with Sa Pi {Pi, Ta, Vi, Sg}: Ta, Vi.
- P3 `[…, 10-18T14:18Z)`, Ju Ge {Ge, Li, Sg, Aq} with Sa Pi: Sg.
- P4 `[…, 12-05T11:56Z)`, Ju Cn {Cn, Sc, Cp, Pi} with Sa Pi: Pi.
- P5 `[…, t1)`, Ju Ge with Sa Pi: Sg.

| x | X | Spans |
|---|---|---|
| 5 | Sc | `[t0, 2025-03-29T16:15Z)` |
| 11 | Ta | `[2025-03-29T16:15Z, 2025-05-14T17:06Z)` |
| 3 | Vi | `[2025-03-29T16:15Z, 2025-05-14T17:06Z)` |
| 6 | Sg | `[2025-05-14T17:06Z, 2025-10-18T14:18Z)`, `[2025-12-05T11:56Z, t1)`: Jupiter's retrograde return to Gemini restarts it |
| 9 | Pi | `[2025-10-18T14:18Z, 2025-12-05T11:56Z)` |
| every other x | | `[]` |

**V-GO3-04** (derived from published plus COMPUTED natal signs; V-GO3-03's window and tolerance).
- **Reference chart**, x = 11: X = Ta, whose lord Venus is in Le (125.56°). Variant `'x'` gives
  `[2025-03-29T16:15Z, 2025-05-14T17:06Z)`. Variant `'xOrLordSign'` (targets {Ta, Le}) gives
  `[t0, 2025-05-14T17:06Z)`:
  - In P1 Jupiter in Ta relates to Ta (it occupies it) and Saturn in Aq relates to Le (the 7th). Under the inclusive
    reading P1 is in, and it merges with P2 where Saturn's sign changes.
  - The strict reading would give `[2025-03-29T16:15Z, 2025-05-14T17:06Z)`: this vector pins §4.1's choice.
  - In P3–P5 Jupiter relates to neither Ta nor Le.
- **Polar** (instrument-states `polar`: Tromsø 69.65° N, 1995-06-21 03:30 CEST; Lagna Cn 96.13°, Venus in Ta, as
  IR-DA DA1-D-03), x = 11: both variants give `[2025-03-29T16:15Z, 2025-05-14T17:06Z)`. The lord is in X's own sign,
  and the polar Lagna is used as computed.

**V-GO3-05** (derived; unknown time; V-GO3-03's window).
- **Instrument-states `unknownTime`** (the reference input with `timeKnown: false`). The Moon runs from Cn 106.47° to
  Cn 118.39° over the birth date, and Venus stays in Le. COMPUTED: their signs are not listed in `indeterminate`.
  - `'lagna'`: `INVALID_INPUT` with §4.2's message.
  - `'moon'`, x = 6, `'x'`: equals the reference chart's reply (V-GO3-03 Sg).
  - `'moon'`, x = 11, `'xOrLordSign'`: equals V-GO3-04's `[t0, 2025-05-14T17:06Z)`.
- **Chennai 1980-03-16 with an unknown time.** UT §7.2's vector, in which the Moon moves from Aq to Pi at 20:04:48 IST.
  `'moon'` is `INVALID_INPUT` with the Moon message.

### 6.4 GO5

The tests call `transitContactsAt` (§5.2) with the point named, `point: 'Su'` as a label. Speeds at the crossings are
COMPUTED (SE Lahiri). A tolerance is the time the body needs to move 1″ there, rounded up, and at least the source's
own. PAC agrees with SE to about 0.2″ (E13a.json).

| Id | Request | Expected (body, motion, pass, instant) | Tolerance | Provenance |
|---|---|---|---|---|
| V-GO5-01 | Sa, P = 344°, window [2026-01-01T00:00Z, 2027-01-01T00:00Z) | (D, 1) 2026-04-23T00:16:21.3 TT; (R, 2) 2026-11-22T13:59:27.7 TT; (D, 3) 2026-12-29T07:39:44.8 TT | 210 s, 740 s, 730 s (speeds 0.1174, −0.0325, 0.0331 °/d) | derived from published (PAC-NL26). The PAC interpolant's stations are R 2026-07-26T18:59:11.2 TT at 350.519223° and D 2026-12-11T00:32:31.8 TT at 343.695008° (as PAC-SA-2026). 343.695008 < 344 < 350.519223 gives three crossings. In the lookback (from 2024-11-27) Saturn stays below 344°: its 2025 loop turns at 337.72° (R 2025-07-13, COMPUTED). So the run starts at 1. SE − PAC: +35, −157, +146 s (informational) |
| V-GO5-02 | Me, P = 90°, window [2026-06-20T00:00Z, 2026-08-10T00:00Z) | (D, 1) 2026-06-22T10:01:49.7 TT; (R, 2) 2026-07-07T05:17:29.7 TT; (D, 3) 2026-08-05T14:25:25.3 TT | 10 s (as E13a) | derived from published (PAC-ME-LOOP-90). The lookback holds Mercury's direct crossing of 90° on 2025-06-22T15:58:46Z (COMPUTED). It has the same motion as pass 1, so the run restarts at 1 |
| V-GO5-03 | Sa, P = 0°, window [2027-01-01T00:00Z, 2029-01-01T00:00Z) | (D, 1) on IST date 2027-06-03; (R, 2) 2027-10-20T01:43Z; (D, 3) 2028-02-23T13:54Z; nothing more in the window | pass 1: IST date; 2 and 3: ±3 min | published (DRIK-SA-SIGN-DATES for pass 1, whose minute is not asserted; VAYA-SA-SIGN for 2 and 3). SE: 2027-06-02T23:58:14Z (05:28 IST), 01:42:08Z, 13:53:56Z |
| V-GO5-04 | Sa, P = 350.50° and P = 350.53°, window [2026-01-01T00:00Z, 2027-01-01T00:00Z) | 350.50°: (D, 1) 2026-07-22T01:00:23.0 TT and (R, 2) 2026-07-31T13:04:39.3 TT, about 4.7 d each side of the R station. 350.53°: no contact | 3 000 s (0.0081 °/d) | derived from published (PAC-NL26). 350.53° lies 38.8″ above the station longitude 350.519223°, far beyond PAC's agreement with SE. SE − PAC: +600 s, −639 s. Pass 3 at 350.50° falls on 2027-03-15 (SE), outside the window and the table |
| V-GO5-05 | instrument-states `unknownTime`; Ju; `natalPoints: ['Mo']`; window [1990-06-01T00:00Z, 1992-01-01T00:00Z) (JD 2448043.5 … 2448622.5) | points: `norm(arcs.Mo.lo)` = 106.469910° and `norm(arcs.Mo.hi)` = 118.385384° (λ at U0 = 1987-08-22T18:30Z and U1 = 1987-08-23T18:30Z; COMPUTED; the test reads the chart's own). Contacts in order: (Mo@106.47, D, 1) 1990-10-13T21:18:54Z; (Mo@106.47, R, 2) 1991-01-16T16:10:37Z; (Mo@106.47, D, 3) 1991-06-08T10:12:27Z; (Mo@118.39, D, 1) 1991-08-07T00:43:22Z. Jupiter's stations: R 1990-11-30T04:40:40Z at 109.862°, D 1991-03-30T13:15:42Z at 99.810°, so the lower edge lies in the loop and the upper one above it. `natalPoints: ['As']` is `INVALID_INPUT` | 60 s | derived (COMPUTED SE inputs; §12 `contacts_se.py`) |
| V-GO5-06 | true nodes (`alwaysRetrograde` true or false); Ra; P = 351.428114°; window [2024-01-01T00:00Z, 2024-06-01T00:00Z) | seven contacts, passes 1…7: (R) 2024-03-22T23:50:57.1Z, (D) 2024-04-01T02:46:27.1Z, (R) 2024-04-03T11:22:14.4Z, (D) 2024-04-06T05:43:52.6Z, (R) 2024-04-09T23:29:31.0Z, (D) 2024-04-19T23:12:48.8Z, (R) 2024-04-24T12:30:13.7Z. No other crossing of P in [2022-11-27, 2024-06-01) | 60 s | derived (COMPUTED SE inputs on the window's 0.25-d grid; P lies at least 5.0″ inside the range of each of the five middle monotonic pieces; §12 `truenode_run.py` found the level). The instants are the crossings of the printed P itself, computed two independent ways that agree to 0.1 s (§12 `truenode_p.py`: the ledger's pieces on the 0.25-d grid, and a plain 0.002-d scan). Fix round 2: the earlier instants were computed for the unrounded level, 0.0015″ from P. These lie +1.2, −12.0, +23.9, −18.0, +5.9, −1.7 and +1.1 s from them, because the node moves slowly near its reversals. Depends on the window start (T §3.1) |

### 6.5 Derived edge-case vectors at the fixture states

- **V-GO-D-01 (DST).** America/New_York 2021-11-07 01:30:00, the hour repeated when DST ends (AC §4.3).
  - Without `offsetChoice`: GO3 and GO5 are `TIME_UNRESOLVED`. GO1 and GO2 answer, and equal their replies for
    `offsetChoice: {offsetMinutes: −240}` and `{offsetMinutes: −300}`.
  - With either offset, GO3 and GO5 answer from that chart.
- **V-GO-D-02 (no effect of the birth instant).** GO1 and GO2 for `reference`, `unknownTime` and `polar` with the
  place of `reference` give identical replies under geocentric settings (INV-GO1-3).
- **V-GO-D-03 (INV-GO1-1, INV-GO5-1).** The bench natal chart: Chennai 1980-03-15 06:45 IST (`scripts/bench-host.mjs`),
  36 months, the nine grahas, under the default settings, true nodes and topocentric positions.

---

## 7. Tests

### 7.1 Engine (`test/engine/transitSpans.test.ts`, vitest)

1. **GO1.**
   - INV-GO1-1, INV-GO1-2 and INV-GO1-3 on the three instrument states and the bench chart, over 36 months, the nine
     grahas, under these settings: default; true nodes with `alwaysRetrograde` false; topocentric; `TRUE_PUSHYA`. Under
     `TRUE_PUSHYA` these windows meet no passage of δ Cnc with a slow planet; INV-GO1-4's windows test INV-GO1-1 there.
   - `vakra`: `[]` for Su and Mo; `[[t0, t1)]` for the nodes under `alwaysRetrograde` and for mean nodes under either
     value; otherwise the ledger's stations.
   - Every sign crossing of the mean nodes is `'retrograde'`, and every crossing of Su and Mo `'direct'` (R7).
   - INV-GO1-4 at the seven passages of δ Cnc (§2.4), under LAHIRI and under `TRUE_PUSHYA`, with INV-GO1-1 at each of
     its windows; at the two passages of Spica under `TRUE_CITRA`; and at Saturn 1918-04-09 under `TRUE_REVATI` (fix
     round 2). The `TRUE_PUSHYA` and `TRUE_REVATI` cases fail until R8 is applied.
2. **GO2.**
   - All 12 targets × Ju, Sa over the same windows: each list is exactly GO1's spans filtered by §3.2, never touching.
   - `gocaraRelation` against the relation sets of §3.1 for all 144 (sign, target) pairs × 2 bodies.
   - `source` and `tag` are exact.
3. **GO3.**
   - The pure module (`test/shared/doubleTransit.test.ts`): all 144 × 2 relations; `doubleTransitTargets`; the span
     algebra on hand-written tilings, with merges, a single elementary interval and an empty result; the domain errors;
     its imports only `'../types'` and `'./houseFrom'`, as `test/transits/gochara.test.ts` checks for `gochara.ts`.
   - The engine: a brute-force check that each span equals the set of elementary intervals whose midpoint satisfies
     §4.3 step 3. It runs for every x, both references and both variants, on the three states (`unknownTime` with
     `'moon'` only).
   - The refusals of §4.2 step 3, with their exact messages.
4. **GO5.**
   - INV-GO5-1, INV-GO5-2 and INV-GO5-3, under the same settings as item 1.
   - INV-GO5-4 on `reference`, `polar` and the bench chart, under the same settings. The bench chart has Ma, Me, Ju and
     Sa retrograde at birth. Under geocentric positions, the first listed contact of each of them with its own natal
     point is direct with pass 3: the departure was pass 2.
   - Each run alternates, and pass 1 opens it.
   - The order of §5.2 step 6.
   - The unknown-time points of §5.1 with their time of birth, and the As refusal with its exact message. A point's
     time of birth, when given, must be a finite span.
   - INV-GO5-5 (fix round 2): the cases of §5.5, each against the same reply with the points given without their
     time of birth.
   - The station noise band of §5.2 step 5 (fix round 2): Saturn's natal point for births at 18:57:30, 18:57:00 and
     18:50:00 UT on 2026-07-26, Greenwich, Lahiri, before its station at 18:57:33.85 (located within 2 s). From 18:57:30
     no return is listed; from the other two the return is listed, retrograde with pass 2, at the mirror of the birth
     instant about the station within 2 s. Pass 3 falls on 2027-03-15T08:43:01.7Z within 60 s in each case.
5. **External.** V-GO1-01 … V-GO5-06 and V-GO-D-01 … 03, from the fixture.
   - V-GO1-04 also checks the labelled minute differences of §6.1 against the page's printed minutes.
   - V-GO3-02 asserts each of LOVA's printed dates and its two gaps (§6.3).
   - Each vector's provenance is one of the classes at the head of this file.
   - A TT value is compared after subtracting the engine's ΔT.
   - An IST-date vector compares the civil date of `jdUt + 5.5/24`.
6. **Errors and cancellation.**
   - Each row of §2.1, §3.2, §4.2 and §5.1, for the four entries.
   - Through main's handler (`src/main/handlers/engine.ts`, the IC validator first), a window past the range is
     `INVALID_INPUT` at `request.startJdUt` or `request.endJdUt`. A valid request answers `ok: true` with the engine's
     value.
   - An aborted signal gives `CANCELLED`.
7. **Dump** (`test/engine/transitSpans.dump.test.ts`).
   - §8.1's keys, in order at every level, on five cases (J2000 Ujjain, a southern case, a polar case, topocentric
     with true nodes, and `TRUE_PUSHYA`).
   - `contacts` in §8.1's dump order (D10).
   - On the reference chart, each part equals the four engine entries for the same requests. `contacts` equals GO5's
     reply re-sorted into the dump order.
   - `null` when the window, with the lookback, leaves `ephemerisRange()`.

### 7.2 Oracle (`oracle/tests/test_transit_spans.py`, pytest)

The oracle computes from this text alone:
- the same §6 vectors, through `oracle/py/transit_spans.py`, built on `oracle/py/transits.py` `scan` (E13a's
  independent ledger);
- GO3 by §4.5's interval algebra;
- the invariants INV-GO1-1/2 (against `transits.transit_ledger`), INV-GO5-1/2 and §4.3's brute-force check on 20
  generated cases × every x × both variants (INSTRUMENTS-PORT §5.3 GO3: "span equality on 20 charts × 2 variants");
- INV-GO5-4 on the bench chart under the settings of §7.1 item 1, with the pass 3 of §7.1 item 4;
- the dump section's `contacts` in §8.1's dump order, equal to GO5's reply re-sorted.
- fix round 1 (R9): V-GO3-02's printed dates and gaps, and INV-GO1-4 at F5's passages under LAHIRI and `TRUE_PUSHYA`
  (the latter failing until R8).
- fix round 2 (R10): the passages of Mars 2033 and Mercury 2065 in INV-GO1-4, with INV-GO1-1 at its windows; the
  Spica passages under `TRUE_CITRA` and Saturn 1918 under `TRUE_REVATI`; §5.2 step 5's own passage at birth (D11) and
  INV-GO5-5; V-GO5-06's new instants.

`SECTION_KEYS = ["window", "sign_spans", "aspect_spans", "double_transit", "contacts"]` is the twin of §8.2's row.

---

## 8. Cross-check section `transit-spans-ext` (ARCHITECTURE "Extension: transit-spans-ext", for INT to fold)

### 8.1 Shape

There is one object per case. It is `null` when the case errors or when its window, with GO5's lookback, leaves
`ephemerisRange()`. The case's calc settings and fixed ΔT apply on both sides.

```
transit-spans-ext = {
  window: { start_jd, end_jd },                                    // [jd_ut, jd_ut + 730.5)
  sign_spans: {                                                    // GO1, the nine grahas
    basis: { ayanamsa, nodes, topocentric },
    spans: [ { body, signs: [ { start_jd, end_jd, sign, entered_by, left_by } ],
               vakra: [ { start_jd, end_jd } ] } ]                // CANON
  },
  aspect_spans: [                                                  // GO2: (Ju, Mo sign), (Ju, Lagna sign),
    { body, target_sign, occupy: [ { start_jd, end_jd } ],        //      (Sa, Mo sign), (Sa, Lagna sign)
      aspect: [ { start_jd, end_jd, nth } ], tag, source } ],
  double_transit: [                                                // GO3: (7, lagna, x), (7, lagna, xOrLordSign),
    { x, reference, variant, spans: [ { start_jd, end_jd } ],     //      (10, moon, x), (10, moon, xOrLordSign)
      unverified, source } ],
  contacts: [ { body, point, point_lon, t_jd, motion, pass } ]    // GO5: Sa Ju Ra Ke against As and the nine
}
```

- **Window.** `t0 = jd_ut`, `t1 = jd_ut + 730.5`, one float add: the window of `transits-ext`. Every generated case
  lies in 1900–2100, so the window and the 400-d lookback are inside the range.
- **`sign_spans`.** GO1 for the nine grahas.
- **`aspect_spans`.** GO2 with the natal Moon's and the natal Lagna's signs as targets, in the order shown. When the
  two signs are equal, both entries are kept.
- **`double_transit`.** GO3 for the four (x, reference, variant) triples, in the order shown.
- **`contacts`.** GO5 with `bodies = [Sa, Ju, Ra, Ke]` (in `CANON` order: Ju, Sa, Ra, Ke) and
  `natalPoints = [As, Su, Mo, Ma, Me, Ju, Ve, Sa, Ra, Ke]`.
  - **Dump order (F2, D10).** The dump lists the contacts by body (`CANON`), then point (As first, then `CANON`), then
    `point_lon` ascending, then `t_jd`. One body's contacts with one point then form a contiguous run in time order.
  - The order of the dump therefore does not turn on sub-millisecond differences between the twins' crossing times.
    Such differences can reorder contacts of different bodies that fall at almost the same instant, such as the true
    Rāhu's and Ketu's contacts with their own natal points, which fall at the same instant.
  - The engine reply keeps §5.2 step 6's order, which §7.1 tests. Every field is compared at §8.3's tolerances as
    before.
- **Names.** Field names are the contract's in snake case. `t_jd` is `jdUt` and `point_lon` is `pointLon`. Lists keep
  the order of §2.2, §3.2 and §4.3, and `contacts` the dump order above.
- **Cost.** COMPUTED, in-process at load 11: GO1 for the nine over 730.5 d takes under 40 ms, GO5 about 20 ms and the
  rest under 5 ms, so a case adds about 60 ms. The section's size is dominated by the Moon's ~330 sign spans.

### 8.2 Registry

- **TypeScript.** `src/engine/dumpExt/transitSpans.ts` `transitSpansExtDump` returns the object, and
  `DumpTransitSpansExt` becomes this shape.
- **Oracle.** `oracle/py/transit_spans.py` `transit_spans_ext(case)`. No registry change: IC §13's
  `OMIT_UNTIL_LANDED` omits the key only while no function resolves for it.
- **`test/integration/dump.test.ts`.** The `ORACLE_EXT_SECTION_KEYS` row becomes
  `'transit-spans-ext': ['window', 'sign_spans', 'aspect_spans', 'double_transit', 'contacts']`. This is IR-GO's own
  row (ruling 16), and the oracle twin's `SECTION_KEYS` gets the same edit.
- **`VARIANTS`.** `{"transit-spans-ext": ["core.ayanamsa.mode", "core.nodes.type", "core.nodes.alwaysRetrograde",
  "core.positions.topocentric"]}`. `core.ayanamsa.mode` is declared as `series-ext` declares it (IR-SKY §8.2). The
  frozen registry test no longer uses it as its undeclared example (`oracle/py/transits.py` note on `VARIANTS`).
- **Variant file.** `oracle/variants/transitSpans.json` with `sections: ["transit-spans-ext"]` and these patches:
  - true nodes;
  - true nodes with `alwaysRetrograde: false`;
  - `alwaysRetrograde: false`;
  - topocentric;
  - topocentric with true nodes and `alwaysRetrograde: false`;
  - `core.ayanamsa.mode: 'TRUE_PUSHYA'`, TEMPORA's basis.

  Acceptance: 0 mismatches in every patch.

### 8.3 Tolerances (`TOLERANCE(path)` hook in `oracle/py/transit_spans.py`)

| Leaves | Tolerance |
|---|---|
| keys ending in `_jd` | 1e-5 d (0.86 s: INSTRUMENTS-PORT §5.3 "within 1 s"; the `transits-ext` value) |
| `point_lon` | 1e-6°, circular |
| `sign`, `target_sign`, `nth`, `x`, `pass`, `body`, `point`, `motion`, `entered_by`, `left_by`, `reference`, `variant`, `tag`, `source`, `unverified`, the basis fields; list lengths | exact |

---

## 9. Bench budget

### 9.1 Lines

IC §14 gives the measure: the p95 of host latency, 100 rounds (line 11: 20), on the bench natal chart (Chennai
1980-03-15 06:45 IST) with the default settings. 36 months is `[t₀, t₀ + 1095.75 d)`.

The in-process figures below are COMPUTED with the engine under Node. They use the vite module runner and a scratch
copy of `transits.ts` that exports `scanBody`, running the algorithms of §2–§5 (§12 `gocost.mjs`). Two runs were made,
at load average 11 and at load 36 on 11 cores. They are expectations, not the judged evidence: in IR-SKY's experience
the host bench measured 2–4 times below in-process timings under load (IR-SKY §9.1).

| Line | Request | Host | Budget | Expected work | In-process median / p95, load 11 | load 36 |
|---|---|---|---|---|---|---|
| 10 | GO1, Sa Ju Ra Ke, 36 months | A | ≤ 150 ms | four coarse scans, sign classifier only (no chart) | 4.2 / 4.6 ms | 4.4 / 10.7 ms |
| 11 | GO1, Ma Ju Sa Ra Ke, 120 years | A | ≤ 500 ms | about 50 000 evaluations: stretch ends 4 × 5 479, about 1 100 sign crossings and 280 stations, each with its stretch sampled | 307.1 / 309.1 ms | 432.2 / 468.2 ms |
| 12 | GO2, Sa, natal Moon sign, 36 months | A | ≤ 150 ms | one scan | 1.9 / 2.1 ms | 2.1 / 4.8 ms |
| 13 | GO3, x 7, `lagna`, `x`, 36 months | A | ≤ 150 ms | the natal chart and two scans | 15.8 / 17.2 ms | 21.0 / 25.5 ms |
| 14 | GO5, Sa Ju Ra Ke against As and the nine, 36 months | A | ≤ 150 ms | the natal chart, and four scans over 36 months + 400 d with ten arc classifiers each (7 contacts, the largest pass 3) | 23.1 / 27.3 ms | 32.3 / 41.5 ms |

- **Line 11** is the one with little margin: 432 ms in-process at load 36. IR-GO runs `npm run bench:host` at
  landing. Lines 10–14 are judged from the first value they answer (IC §14 "on landing").
- **If line 11 misses on host A**, no rule may change. §1's scan is the ledger's, and the cross-check compares it to
  the oracle. The miss goes to the orchestrator with these figures, as a named exception like ruling 7's for the
  80-year ledger. No exception is proposed now.

### 9.2 Line 2: the Strands ledger (`transitLedger`, 36 months, the nine grahas, host B, ≤ 150 ms)

- **Ownership.** INSTRUMENTS-PORT §5.4 names this budget: "IC adds the case, S14 enforces it". IC §14 line 2 prints
  it as `REC` until S14 merges. IR-GO records the expected figure here because GO5's consumer, S14's strands, issues it
  first. IR-GO changes nothing in `transits.ts` for it.
- **In-process figures** (`transitLedger`, the natal chart included), COMPUTED:

  | Load | Median | p95 |
  |---|---|---|
  | 11 | 95.2 ms | 99.4 ms |
  | 25–26 | 183.8 ms | 232.5 ms |
  | 36 | 147.1 ms | 176.6 ms |

  (§12 `ledger36.mjs`, `gocost.mjs`.)
- **Per-body share** at load 25, each row with the natal chart given and Saturn's 20-year search included
  (`ledger36b.mjs`):

  | Row | Median |
  |---|---|
  | All nine | 177.5 ms |
  | Saturn alone, which is mostly the search | 32.9 ms |
  | Mo | 111.2 ms |
  | Me | 53.8 ms |
  | Ve | 42.3 ms |
  | Su | 40.9 ms |
  | Ma | 39.0 ms |
  | Ra and Ke | 30.8 ms |
  | Ju | 26.1 ms |

  The natal chart alone took 10.9 ms at load 11 and 28.3 ms at load 25. The Moon's 36 months (1 083 nakṣatra and 481
  sign crossings of 2 092 events) are about 80 ms of the total at load 25.
- **Host-B runs** (`scripts/bench-host.mjs`, 100 rounds, the bench natal chart, 11 cores):

  | Run | Load average at the start | Host p50 | Host p95 | Engine p50 / p95 |
  |---|---|---|---|---|
  | IR-GO landing (§12 `bench1.out`) | 34.8, 41.9, 41.6 | 212.2 ms | 355.8 ms | 203.9 / 344.9 ms |
  | fix round 1 (§12 `bench3.out`) | 2.9, 6.8, 19.3 (4.8 at the end) | 84.9 ms | 91.7 ms | 83.5 / 89.9 ms |

  The fix-round run used the shared e2e build cache's build `eddc52c241937fc8` (2026-12-11 11:48), because the tree
  did not build at the time (a missing export in another package's renderer files). The engine files that line 2
  runs, `transits.ts` (08:35), `chart.ts` and `ephemeris.ts` (2026-12-10), are older than that build. The same run
  measured lines 10–14 at host p95 4.39, 266.1, 2.06, 14.3 and 22.4 ms, each within its budget.
- **Expectation, now measured.** Line 2 fits ≤ 150 ms on host B at a load within the core count (p95 91.7 ms), and
  misses at about 3.5 times the core count (p95 355.8 ms). The judged run is S14's (§5.4), at a load within the core
  count as IC §14 asks.
- **If S14's judged run misses**, the remedy has to match the cost, and no rule changes:
  - R5 alone cannot close a miss of the size measured under load: the natal chart costs 10.9 ms at load 11 and
    28.3 ms at load 25, against a miss of 205.8 ms at p95. R5 is worth taking only with one of the two below.
  - The Moon dominates: its 36 months of nakṣatra and sign events are about 80 ms of 177.5 ms at load 25. A
    per-body request fits that cost, and the IPC `TransitLedgerRequest` already takes `bodies`. S14 would ask first
    for the eight grahas other than the Moon (about 98 ms at load 25, by difference) and then for the Moon, if its
    first paint can show the Moon's strand a little later. IC's line 2 would then measure the first request. That
    split is IC's and S14's decision.
  - Otherwise, a named exception with these figures.

### 9.3 Recorded, not judged

| Request | Expected |
|---|---|
| GO1 with the Moon over 120 years | about 87 700 grid samples and 16 000 sign crossings: over 1 s in-process. Cancellable; T1-02 never asks for it (its 120-year call is Ma Ju Sa Ra Ke) |
| GO1 or GO5 under topocentric positions | Ma–Sa lose the coarse pass, and each evaluation costs 4.5× a geocentric one (IR-SKY §9.2). Line 11 under topocentric positions is several seconds: not benched, cancellable, as the ledger's topocentric case |

---

## 10. Requests and findings

| # | To | Request or finding |
|---|---|---|
| R1 | INT (owner of the shipped `src/engine/transits.ts`, E13a) | Export the ledger's scan for GO1 and GO5, behaviour-neutral, as `export function scanTransits(settings: CalcSettings, place: Place, bodies: readonly PlanetId[], lo: JdUt, t0: JdUt, t1: JdUt, classifiers: { kind: 'sign' } \| { kind: 'arc'; b0: readonly number[] }, opts: TransitOptions = {}): TransitScan[]` with `interface TransitScan { body: PlanetId; initial: TransitBodyState; stations: { jdUt: JdUt; retrograde: boolean }[]; crossings: { jdUt: JdUt; from: number; to: number; motion: 'direct' \| 'retrograde' }[][] }`. The body: `checkWindow(t0, t1)`; `INTERNAL` unless `jdUtMin ≤ lo ≤ t0`; `makeCtx(settings, placeGeo(place), opts.signal)`; bodies in `CANON`, Ketu through `ketuFromRahu` when Rāhu is in `bodies`; `scanBody(ctx, body, lo, t1, t0, t1, K)` with `K = [SIGN]` or `b0.map(arcClassifier)`; `initial = initialState(body, sampleAt(scan, t0), settings)`; every located station and every crossing in `(lo, t1]`, ascending, one list per classifier. The ledger keeps its path. Acceptance: `test/transits/*` and the 500-case cross-check unchanged. Merge condition: before IR-GO's code. |
| R2 | IC (owner of `src/shared/types/instruments.ts` and `IC.md` §4) | `TransitContact.pass: 1 \| 2 \| 3` becomes `pass: number`, commented "position in the run of alternating contacts (IR-GO §5.2): 1, 2, 3 for Ma–Sa under geocentric positions; the true node up to 9 (IR-GO §5.3)". `IC.md` §4 GO5 likewise. Merge condition: before GO5's code. Status (fix round 1): applied to `instruments.ts`, not to `IC.md`, whose §4 GO5 still reads `pass: 1 \| 2 \| 3`. |
| R3 | IC (owner of `test/integration/instrument-contracts.test.ts`) | `transitSignSpans`, `gocaraAspectSpans`, `doubleTransitSpans` and `transitContacts` answer from the engine once IR-GO lands. The NOT_IMPLEMENTED cases at `:127` (in-process host), `:146` (`CHANNEL_HANDLERS` throws `NotImplementedError`) and `:393` (host A) iterate only the channels not yet landed. For these four they assert `ok: true` with the engine's value for `REQUESTS[n]`. The browser-preview case (`:134`) is unchanged (IC §7.3). Merge condition: in the same merge as IR-GO or before it, as IR-SKY R11. Status (fix round 2): not applied. `test/integration/instrument-contracts.test.ts` fails 9 cases on IR-GO's channels: the four in-process, the four on host A and the `CHANNEL_HANDLERS` check. |
| R4 | the plan owner (`docs/plan/INSTRUMENTS.md`, `docs/plan/INSTRUMENTS-PORT.md`) | `INSTRUMENTS.md:1749` GO5 "with its pass number (1, 2, 3)" becomes "with its pass number (1, 2, 3 for the planets; longer runs for the true node, IR-GO §5.3)". `INSTRUMENTS-PORT.md:574` GO5 acceptance adds "and the true node's longer runs (IR-GO V-GO5-06)". S14's rings (`INSTRUMENTS.md:850`) are unchanged for the planets. A true-node strand's ring shows its pass number. Status (fix round 1): not applied. |
| R5 | INT (owner of `src/engine/transits.ts`); contingent on S14's judged line 2 missing | `transitLedger` computes the full natal chart (10.9 ms at load 11, 28.3 ms at load 25) to read three facts: the Moon's sign and longitude and the Lagna's sign (`natalRefOf`). A natal reference computed by the same time resolution, the same `siderealPosition(Mo)` and the same Lagna function as `computeChart` gives the same three numbers bit for bit. Acceptance: `transits-ext` byte-identical on the 500 cases and every variant. Needed only if line 2 misses. |
| R6 | INT | Fold §8 into `docs/ARCHITECTURE.md` "Extension: transit-spans-ext", and §1–§5 into `docs/spec/transits.md` (a new section "Spans and contacts") in 2B. |
| R7 | S14, S18 (informative; no file change now) | S14: GO5 never answers As under an unknown time. It answers both edges of each graha's day range, distinguished by `pointLon`. S14 pins the Moon's two edges. S18: clamp the window to `ephemerisRange()` and start the lanes at birth (`startJdUt = max(birth, view start)`). Each retrograde exit and re-entry is its own GO1/GO2 span. A re-entry is a crossing against the body's mean direction, as the ledger's `contrary` marks it (T §3.4): `enteredBy: 'retrograde'` for Ma–Sa, but `enteredBy: 'direct'` for Ra and Ke. For Ra and Ke a retrograde crossing is the normal ingress, so every ordinary node ingress has `enteredBy: 'retrograde'` (V-GO1-02), and a River that styled it as a re-entry would mark every node ingress as one. The Sun and the Moon never cross backwards. GO3's `source` is the bracket's tag text. Neither consumer receives warnings from GO1–GO5: the true-node grid note stays the ledger's (T §1.5). |
| F2 | (finding, ruled by the lead 2026-12-11) | The cross-check run gateall-21251 matched every `transit-spans-ext` leaf except `contacts` order in 87 of 500 cases. The dump's window starts at the chart instant. Each body retrograde at birth sits on its own natal point at `t0`, so the scan reported a "return" at `t0` + < 1 ms: the mean nodes in every case, and Ju or Sa when retrograde. Several such contacts lie within ~1e-8 d of each other, and step 6 orders by `jdUt` first, so the twins' sub-ms differences flipped their order. Regrouped by (body, point, point_lon, t_jd), both twins agree in all 500 cases. Ruling: the contact is the contact at `t0` and is not emitted (§5.2 step 5, D9, INV-GO5-4). The dump uses a canonical order (§8.1, D10). Both twins apply both. |
| F3 | (finding of the arbitration, 2026-12-11; spec fixed, §5.2 step 5) | With F2's two rules applied by both twins, the 500-case cross-check (seed 4242) matched every `transit-spans-ext` leaf except `contacts` in 6 cases (R0091, R0109, R0167, R0182, R0375, E0485-moon-sign-1s). The TypeScript twin listed a mean node's contact with its own natal point at `t0` + 1.006 ms, past F2's window `(t0, t0 + 1 ms]`, while the oracle's bisection had placed the same departure inside it. SE's mean node holds one longitude for up to 5 JD ulps (0.2 ms) after `t0`, and the scan reports a crossing up to 1 ms after its last sample still in arc 0, so the departure can lie past `t0 + 1 ms`. Also, `t0 + 1 ms` is not itself a JD value: the nearest is `t0` + 25 ulps = 1.0058 ms. Both twins had followed the text, and the text was wrong. The spec now names the departure by its place in the scan (§5.2 step 5, D9, INV-GO5-4), and both twins apply that rule |
| R8 | **Blocking** for GO1 and GO5 under `TRUE_PUSHYA` (Ma–Sa) and `TRUE_REVATI` (Ma, Ju, Sa), where §1's uniqueness bound fails. `TRUE_CITRA` meets the bound and is accepted (fix round 2). To the owner of AC §2.2 (`docs/spec/astro-core.md`, `src/engine/ephemeris.ts`, `oracle/py/astro.py`) and to INT, the owner of T §2–§3 (`docs/spec/transits.md`, `src/engine/transits.ts`, `oracle/py/transits.py`); from F4, F5 and F6. Rewritten in fix rounds 1 and 2 | A ruling first, then the same rule in both twins. **How SE forms these ayanāṃśas** (COMPUTED, §12 `realize.py`, 0.000″ at eight instants in 2027 and 2090): the true ayanāṃśa is the star's apparent longitude (`fixstar2_ut`, `SEFLG_SWIEPH`: precession, nutation, annual aberration and light deflection) minus the mode's fixed longitude (AC §2.4: δ Cnc 106°, Spica 180°, ζ Psc 359°50′). The mean ayanāṃśa is the star with `SEFLG_NONUT` minus the same longitude. `SEFLG_SIDEREAL` positions are the tropical apparent longitude minus the true ayanāṃśa. The engine reads all three (`ephemeris.ts` `trueAyanamsaUt`, `meanAyanamsaUt`, `siderealPosition`). **The question.** At each passage of the Sun by the star the deflection swings by about ±2.7″ within a day (δ Cnc, F5). The ayanāṃśa's rate then reaches −1.54e-2 °/d for δ Cnc and −2.82e-3 °/d for ζ Psc, against at most 1.05e-4 °/d for LAHIRI (1956, 2026, 2090; §12 `bound.py`). Where §1's bound fails, a slow planet's sidereal speed then has the other sign from the deflection-free speed for runs of 0.6 to 11.5 hours, and the stations of `retro` lie up to 20.6 h from the deflection-free ones (F5). Under `TRUE_CITRA` the deflection term changes by at most 3.07e-5 °/d and only moves a station, by up to 23 min (§1). The 1.71e-4 °/d printed here for Spica before fix round 2 was not the deflection: TRUE_CITRA's peak rate, 1.76e-4 °/d on 2090-01-14, the day of LAHIRI's peak, is precession, nutation and the star's annual aberration. Should the motion predicate of T §2, and the positions of AC §2.2, keep the deflection? **IR-GO's answer, for accuracy: no.** A station is the planet's reversal against the stars. The deflection displaces the one reference star by the bending of its light near the Sun, so it says nothing about the planet's motion. A jyotiṣī does not count Saturn as turning retrograde, direct and retrograde again within a day because the Sun passes δ Cnc (F5, Saturn 1997). **A second question (fix round 2): the star's annual aberration.** The one published True Puṣya source that the fixture cites, TEMPORA, fits an anchor without the star's annual aberration: its nine printed minutes leave residuals spread over 5.7″ under that anchor, against 39.7″ under SE SIDM 29 (§6.1, §12 `tempora_anchor.py`). The apparent place measures the planet from the star as both are seen. A place without aberration moves smoothly, as LAHIRI's ayanāṃśa does, and matches that source. IR-GO makes no proposal on this question; AC rules on it. The two questions are independent: leaving out the deflection alone keeps the star's ±20.5″ annual term, whose rate is smooth, so §1's premise holds either way. **Proposed rule, with the realizations spelled out (fix round 2).** Under the three modes the ayanāṃśa leaves out the deflection: (1) the true ayanāṃśa is the star's longitude from `fixstar2_ut(star, t, SEFLG_SWIEPH \| SEFLG_NOGDEFL)` minus the fixed longitude; (2) the mean ayanāṃśa is the same with `SEFLG_SWIEPH \| SEFLG_NOGDEFL \| SEFLG_NONUT`; (3) a position is the tropical apparent longitude (`SEFLG_SWIEPH`, with `SEFLG_TOPOCTR` where set) minus the true ayanāṃśa, and its speed the tropical speed minus the true ayanāṃśa's rate. SE's `SEFLG_SIDEREAL` path cannot leave out the star's deflection, so under these modes positions are formed by hand. If AC rules that the annual aberration goes too, `SEFLG_NOABERR` joins the flags of (1) and (2). AC rules on (1), (2) and (3). If AC rules that positions keep SE's ayanāṃśa, at least the motion predicate takes its rate from the deflection-free one. With it the planet reverses at most once within 3 d of each of F5's five passages (§12 `nodefl.py`) and within 1.5 d of Mars 2033 and Mercury 2065 (§12 `passages.py`). The rate is then smooth, like LAHIRI's, so T §3.2's coarse-pass premise holds again: the coarse pass stays, and T §3.2 needs no new exception. **Withdrawn:** the earlier request to take Ma–Sa under these modes out of the coarse pass. It would make the two twins agree, but both would then list spurious station pairs, and on the full grid a pair is listed only when a grid point falls inside a run, that is, depending on the window start. Of 24 hourly window phases, a full-grid point falls in a run for Saturn 1997 in 16, Saturn 1956 in 15, Jupiter 2078 in 11, Saturn 2026 in 2 and Jupiter 2090 in 1 (§12 `phase_free.py`). The current coarse pass hides some of these pairs and makes others (F5), so neither form of the pass is a remedy. **Acceptance:** (a) INV-GO1-4 under `TRUE_PUSHYA` at the seven passages of δ Cnc of §2.4 (Jupiter 2090 and 2078, Saturn 1997, 1956 and 2026, Mars 2033 and Mercury 2065; `test/engine/transitSpans.test.ts`, failing until then). No window may list more stations within 1 d of a passage than the deflection-free predicate gives (none for Saturn on 2026-08-01), and in every window GO1 must equal the ledger bit for bit (INV-GO1-1, F6). The same test runs in the oracle twin. Under `TRUE_REVATI` the same check passes at Saturn 1918-04-09 (§2.4). (b) The variant sweep of §8.2 (`oracle/variants/transitSpans.json`, 100 cases, seed 4242) with 0 mismatches in every patch. (c) The LAHIRI results unchanged: `test/transits/*` and the 500-case cross-check. (d) `TRUE_CITRA`'s two Spica passages of §2.4 still pass. Until then GO1 and GO5 under `TRUE_PUSHYA` and `TRUE_REVATI` are not accepted (§2.3, §5.4). |
| R9 | the oracle twin (owner of `oracle/tests/test_transit_spans.py`); fix round 1 | Apply §7.2's fix-round-1 items: in `test_go3_lova`, LOVA's printed dates and its two gaps as V-GO3-02 now lists them (§6.3, the fixture's `expected`), each date with both its UT and IST dates within one day, as the test does today; and INV-GO1-4 at F5's five passages under LAHIRI and `TRUE_PUSHYA`, on the same 29 window starts. The `TRUE_PUSHYA` cases fail until R8 is applied in `oracle/py/transits.py` and `oracle/py/astro.py`. |
| F4 | (finding of the arbitration, 2026-12-11; request R8) | The variant sweep (100 cases × 6 patches, seed 4242) matched every leaf except Jupiter's `vakra` in one case, R0044#p5 (TRUE_PUSHYA, window 2089-06-22 … 2092-06-22). The oracle lists 4 retrograde spans, because it has a direct run [JD 2484630.2006, 2484630.2260), 2090-08-01 16:49–17:25 UT (fix round 1: the delta printed 17:10), inside Jupiter's loop. The TypeScript twin lists 3. Cause: at 2090-08-01 17:06 UT the Sun's centre passes 0.081° from δ Cnc, the star of TRUE_PUSHYA, which is inside the solar disk. SE's apparent position of the star includes the Sun's light deflection, which swings from +2.36″ to −2.60″ in the 0.15 d from JD 2484630.15 to 2484630.30. So the TRUE_PUSHYA ayanāṃśa falls by 1.38e-3° in that time, at up to 1.44e-2 °/d. Jupiter's tropical speed is −1.37e-2 °/d. SE's `SEFLG_SIDEREAL` speed, which both twins read, is +3.22e-4 °/d at the grid point JD 2484630.2221, against −1.70e-2 and −1.08e-2 °/d one day either side. The oracle samples every grid point and locates the two stations around that point. The engine's coarse pass skips that stretch's interior, because its ends are both retrograde. The text decides it: T §3.2 requires the pass to give the full grid's result bit for bit, so the engine deviates. The cause is in T, though: §3.2's premise ("along the stretch the sampled `retro` changes at most once") does not hold under the star-anchored modes. A full-grid TypeScript dump of R0044#p5 (the pass switched off in memory, no file changed) matches the oracle with 0 mismatches. The fix is in files IR-GO does not own: R8. Until R8 lands, §8.2's acceptance ("0 mismatches in every patch") fails on this one case. The patch, the case and the tolerances stay as they are |
| F5 | (finding of the review of IR-GO, fix round 1, 2026-12-11; request R8) | F4 is wider than one case, and the coarse pass is not its cause. (1) In 20 random 36-month `TRUE_PUSHYA` windows, GO1 missed stations of SE's sidereal speed in 5 (Ma, Me, Ju, Sa), each at the Sun's annual passage of δ Cnc (sidereal Sun 105.79°–106.46°). The same check found none in 45 other cases: 25 under the defaults and 20 with true nodes (the reviewer's independent check, `$SCRATCH/advgo-r1/indep.py`, sampling every 0.02 d). (2) At INV-GO1-4's five passages the planet's SE sidereal speed changes sign several times within hours, while its deflection-free speed (the tropical speed minus the rate of δ Cnc taken with `SEFLG_NOGDEFL`) changes at most once. Times UT, sampled every 0.002 d, so ±3 min (§12 `nodefl.py`): Jupiter 2090-08-01 (`tc` JD 2484630.21): SE D 16:50, R 17:25; deflection-free none. Saturn 1997 (JD 2450661.38): SE R 07-31 15:59, D 18:20, R 08-01 00:02, D 08:38, R 10:33; deflection-free R 08-01 16:16. Saturn 1956 (JD 2435685.88): SE D 07-31 06:37, R 11:48, D 15:44; deflection-free D 07-30 19:09. Jupiter 2078 (JD 2480247.14): SE D 08-01 13:12, R 17:48, D 08-02 00:05; deflection-free D 08-01 17:16. Saturn 2026 (JD 2461253.8): SE D 08-01 06:37, R 08:32; deflection-free none (the station is on 2026-07-26). The runs in which SE's sign differs from the deflection-free one last 0.58 to 11.47 h. SE's last change lies up to 20.6 h from the deflection-free station (Saturn 1956). The deflection itself swings by ±2.6″ to ±2.7″ within a day of each passage. LAHIRI puts these stations at 08-01 16:15, 07-30 19:07 and 08-01 17:14, within 3 min of the deflection-free ones (§12 `phase3.mjs`). (3) The engine today (coarse pass, §12 `phase3.mjs`, 29 window starts each): Saturn 1997's retrograde station is listed at 07-31 15:56 (6 windows), 08-01 00:00 (17) or 08-01 10:31 (6). Saturn 1956's direct station is at 07-31 06:37 (15) or 15:43 (11). Jupiter 2078's is at 08-01 13:11 (9) or 08-02 00:04 (18). Saturn 2026 gains a spurious retrograde station at 08-01 08:32 in the window that starts inside the run. Jupiter 2090 loses or truncates its retrograde span (§2.3). So INV-GO1-4 fails at all five passages (§2.4), while it holds under LAHIRI. (4) The full grid is no remedy (R8: the withdrawn request). (5) `TRUE_CITRA` and `TRUE_REVATI` follow Spica and ζ Psc by the same mechanism. Fix round 2 corrects the rest of this item: §1's uniqueness bound excludes a lost or spurious station under `TRUE_CITRA` (margin at least 55), and under `TRUE_REVATI` for Me and Ve. It does not exclude one under `TRUE_REVATI` for Ma, Ju and Sa, and Saturn 1918-04-09 shows one (§2.4). R8 states the remedy. |
| F6 | (finding of the review of IR-GO, fix round 2, 2026-12-11; R8) | Under `TRUE_PUSHYA` GO1 and the transit ledger can list different stations over the same window, so the instrument would contradict its companion table. The coarse pass samples a stretch fully only where a class or the predicate differs at its ends. The ledger scans sign and nakṣatra, GO1 sign only, and GO5 ten arcs, so each sees other spurious stations once §1's bound fails. At INV-GO1-4's windows (§2.4) GO1 equals the ledger in every window under LAHIRI, and under `TRUE_PUSHYA` differs in two: Saturn, 80 d from 2026-06-21T07:00Z and 08:00Z, where GO1 lists the station of 2026-07-26T19:00:52 and the ledger that one and spurious ones at 2026-08-01T06:37:09 and 08:32:02. INV-GO1-1 now names this exception (§2.4), and R8's acceptance (a) checks GO1 against the ledger at each of those windows |
| F7 | (finding of the review of IR-GO, fix round 2, 2026-12-11; spec and both twins) | Under an unknown time GO5 listed each graha's contact with an edge of its own day range at the end of the birth day, U1, whether the window started at the working instant or at U0: each graha reaches the edge that its own position at U1 defines. COMPUTED on `unknownTime` (the review's `unk2.mjs`): the nine arrive 0.000 to 0.885 ms after U1. D9 covered only a body on its point at `t0`. Under a known time, a window that starts before the chart instant listed each graha's passage of its own natal longitude at birth in the same way. §5.2 step 5 now drops a graha's crossings of its own point within its time of birth ± 1 s (D11, INV-GO5-5). The TypeScript twin applies it (`transitSpans.ts` `transitContactsAt`, `natalContactPoints`); the oracle twin's request is R10 |
| R10 | the oracle twin (owner of `oracle/py/transit_spans.py` and `oracle/tests/test_transit_spans.py`); fix round 2 | (1) Apply D11 in `_contacts`: each graha's natal point carries its time of birth (§5.1: the chart instant under a known time, `unknown_time` window `[U0, U1]` under an unknown one), and a crossing of that point by the graha itself with `T0 − 1/86400 ≤ t ≤ T1 + 1/86400` is counted in its run and not emitted (§5.2 step 5); add INV-GO5-5's cases (§5.5). (2) Add Mars 2033-08-01 (`tc` JD 2463810.61) and Mercury 2065-08-01 (JD 2475498.81) to the INV-GO1-4 passages, under LAHIRI and `TRUE_PUSHYA`, with INV-GO1-1 against `transits.transit_ledger` at each window; Saturn 1918-04-09 under `TRUE_REVATI` (JD 2421692.91); Saturn 1973-10-17 (JD 2441972.50) and Jupiter 2021-10-17 (JD 2459504.80) under `TRUE_CITRA`, which pass. (3) `test_go5_true_node_run`: V-GO5-06's seven instants as §6.4 now prints them. The `TRUE_PUSHYA` and `TRUE_REVATI` cases fail until R8 is applied in `oracle/py/transits.py` and `oracle/py/astro.py` |
| R11 | the orchestrator (owner of `docs/plan/SCOPE.md`); fix round 2 | R8 is outside IR-GO's files, so IR-GO cannot meet its own §7.3 gate while R8 is unruled: the `TRUE_PUSHYA` and `TRUE_REVATI` cases of INV-GO1-4 fail by design, and §8.2's variant acceptance fails on R0044#p5 (F4). Either rule R8 and have AC and INT apply it in both twins before IR-GO merges, or record in `SCOPE.md` a named exception for exactly these failures: the eight cases of "GO1 vakra does not depend on the window start …" under `TRUE_PUSHYA` (seven) and `TRUE_REVATI` (one) in `test/engine/transitSpans.test.ts` and their oracle twins (R10), and the variant sweep's R0044#p5 (`TRUE_PUSHYA`, Jupiter's `vakra`). The tests stay as they are. The surface (S18 River, S14 Strands) must not offer `TRUE_PUSHYA` or `TRUE_REVATI` results of GO1 or GO5 as accepted while the exception stands |
| F1 | (finding; corrected in fix round 1) | The spec delta said that LOVA states each double transit as one unbroken period. That misread the article. LOVA prints the split at each of Saturn's retrograde re-entries, with dates: Cancer and Scorpio while Saturn is back in Taurus in 2003, and Pisces while Saturn is back in Gemini in 2005 (§0, V-GO3-02). So both sources read split at re-entries, as TEMPORA's Table A does (rows 2, 5, 8), and GO3 follows them. V-GO3-02 now asserts all of LOVA's printed dates and its two gaps. |

**Merge conditions.** R1 and R2 land before IR-GO's code, and R3 in the same merge or before it. R5 lands only if
S14's judged run of line 2 misses, and §9.2 says why R5 alone could not close a miss. R8 blocks the acceptance of GO1
and GO5 under `TRUE_PUSHYA` and `TRUE_REVATI`: INV-GO1-4's cases under those modes fail until it is ruled and applied
in both twins, and §8.2's variant acceptance waits for it too. Until then IR-GO merges only under R11's named
exception. R10 lands with the oracle twin's next round.

---

## 11. Decisions [IMPL] and open questions

- **D1. Reuse the ledger's scan** for GO1 and GO5 (R1), not a second search. Span ends then equal the ledger's
  crossings bit for bit (INV-GO1-1), which is stronger than INSTRUMENTS-PORT §5.3's "within 1 s", and no rule is
  duplicated.
- **D2. GO1 and GO2 do not compute the natal chart.** They need only the place and the settings, and the chart would
  cost 11–28 ms per call. So an unresolved local time does not refuse them, while it refuses GO3 and GO5 (V-GO-D-01).
- **D3. The inclusive reading of `'xOrLordSign'`.** The sources state "the house or its lord" without saying whether
  both grahas must relate to the same one. The inclusive reading is the wider one, and the bracket is tagged
  `[modern · unverified]`. Open question for a later wave: read RAO and decide. V-GO3-04 shows the difference.
- **D4. Window codes of the ledger** (T §1.3): a window over 120 years is `DATE_OUT_OF_RANGE` for a direct caller.
  IR-SKY's series give `INVALID_INPUT` there. Over IPC both are the validator's `INVALID_INPUT`.
- **D5. No warnings field.** The contracts carry none. The consumers already hold the ledger, whose warnings say what
  the true-node grid and topocentric stations mean.
- **D6. Unknown time.** GO3 refuses only when a sign it reads changes during the birth date. Otherwise the reply holds
  at every instant of the day. GO5 gives both edges of every graha's day range, which is what T1-03 draws for the
  Moon. IR-DA refuses every unknown-time request, but those read the Lagna or a daśā seed.
- **D7. Lookback.** 400 d before `t0`, clipped at `jdUtMin`. A run already under way at a clipped start counts from 1.
  This affects only windows that start before 1801-02. No warning is added.
- **D8. `pass` counts every alternation.** It is not capped at 3 and not reset for the true node. A cap would number
  different crossings alike, and S14 numbers what it is given (R2, R4).
- **D9. A contact at the window start (F2, F3).** Its instant is the root, not the scan's first sample in the new
  arc. A body on `P` at `t0` moving retrograde is reported just after `t0`, which would emit a "return" at birth. That
  contradicts §5.4 and is meaningless to a jyotiṣī. Whether B is on `P` at `t0` is decided by bit-for-bit equality of
  the natal longitude and the position at `t0` (the same position function, §5.1 step 3), with no tolerance.
  INV-GO5-4 holds the equality under every position setting. The departure is then named by its place in the scan
  (B's first crossing at `P` after `t0`, retrograde, before B's first located station after `t0`), not by a time
  bound: the reporting delay depends on how long the position function holds `P` after `t0` (F3).
- **D10. Dump order of `contacts` (F2).** The order is by (body, point, point_lon, t_jd), so the cross-check compares
  the same contacts pairwise. The engine's time order is a unit-test property (§7.1), not a cross-check one.
- **D11. A graha's own passage at birth (F7, fix round 2).** A graha crossing its own natal point at birth is where it
  stands at birth, not a contact. D9 drops it when the window starts at the chart instant, by its place in the scan.
  Two cases remained: a window that starts before the chart instant, and an unknown time, under which each graha
  reaches an edge of its own day range at the end of the birth day (U1) whatever the window start. §5.2 step 5 drops
  the crossings of a graha's own point within its time of birth, widened by 1 s at each end (`T0 − 1 s ≤ jdUt ≤ T1 +
  1 s`). The bound is the time of birth itself: under an unknown time no single instant or place in the scan names the
  passage (§5.2 step 5). The alternative the review offered, listing under an unknown time only the contacts after
  U1, was not taken. It would also hide every other graha's contacts on the birth day, and the arrival at U1 is
  reported up to a few ms after U1, so it would still need a margin. The cross-check is unchanged: its windows start
  at the chart instant, where D9 already drops these crossings, and its cases have a known time.
- **Closed: retrograde re-entries split the double transit (F1).** Both sources read show the split: TEMPORA's Table
  A and LOVA's dated periods (V-GO3-02). GO3 splits there. RAO itself remains unread, so GO3 stays `unverified`.

---

## 12. COMPUTED evidence (scratch scripts, `$SCRATCH = <scratch>`)

| Script | What it measures | Result used |
|---|---|---|
| `$SCRATCH/irgo/loops.py` | retrograde loops of Ma Me Ve Ju Sa, geocentric Lahiri, 1800–2400; per loop the stations, the arc and the shadow (λD reached before the R station to λR reached after the D station); the gap between consecutive loops' arcs | loops Me 1 890, Ve 375, Ma 281, Ju 549, Sa 579; largest arc Ma 19.51°; longest shadow Me 59, Ve 112, Ma 216, Ju 301, Sa 338 d; least gap Me 88.8°, Ve 551.7°, Ma 373.9°, Ju 19.9°, Sa 4.67° (§5.3) |
| `$SCRATCH/irgo/truenode.py` → `truenode-1801-2399.out` | true-node runs on the 0.25-d grid with SE speed-sign stations | 2000–2030: 1 581 stations, runs {1: 18 867, 3: 1 025, 5: 99, 7: 8} at 20 000 levels; 1801–2399: 31 546 stations, longest run 9, longest span 59.8 d |
| `$SCRATCH/irgo/truenode_run.py` | the first level crossed in five consecutive monotonic pieces in 2024, with every crossing in [2022-11-27, 2024-06-01) | V-GO5-06 |
| `$SCRATCH/irgo/ingress.py` (`SIDM` 1 Lahiri, 29 True Puṣya) | SE sign ingresses and stations, bisection to 1 ms | V-GO1-04, V-GO2-03, V-GO3-01 (TRUE_PUSHYA 2026-12-31 … 2029-01-01); V-GO3-02 (Lahiri 2002–2006) |
| `$SCRATCH/irgo/contacts_se.py` | SE crossings of a fixed longitude with stations split, bisection to 1 ms, §5.2's pass rule | V-GO5-01 … 05 SE values and the Mercury lookback crossing |
| `$SCRATCH/irgo/pac_contacts.py` | PAC-NL26 crossings of a fixed longitude by E13a's method (8-point Lagrange of the unwrapped 0h TT series, 60 bisection halvings); reproduces PAC-ME-LOOP-90 and PAC-SA-2026's stations | V-GO5-01, V-GO5-02, V-GO5-04 |
| inline pyswisseph | the reference chart's Lagna and Moon (Lahiri, TRUE_PUSHYA); the `unknownTime` Moon at U0, U1; the speeds at the V-GO5 crossings | §6.3 head, V-GO5-05, §6.4 tolerances |
| `$SCRATCH/irgo/probe/gocost.mjs` with `transitsCopy.ts` (a copy of `transits.ts` exporting `scanBody`, `makeCtx`, `SIGN`, `arcClassifier`, `ketuFromRahu`, `sampleAt`) | §2 and §5 written on the exported scan; INV-GO1-1 and INV-GO5-1; IC §14 lines 2 and 10–14 in-process | 0 mismatches each; the §9 figures (loads 11 and 36) |
| `$SCRATCH/irgo-arb/nodestep.py` | SE's mean node (Lahiri) at 400 consecutive float64 JD UT values from an instant: how many ulps it holds one longitude, and its steps | at JD 2487486.76 and 2476741.04 it holds a value for up to 5 ulps (0.201 ms) and steps by about −1.325e-10°, once by +5.7e-14°; at 2437561.63 up to 3 ulps; at J2000 1 ulp (steps −2.46e-11°) (§5.2 step 5, F3) |
| `$SCRATCH/irgo-arb/probe-case.mjs`, `probe-fine.mjs`, `probe-t0.mjs` | in the dump runner's frame, each natal longitude against the scan's at `t0`, and the departures' delays; R0091's Ketu at `t0 + k` ms | equal bit for bit in every case probed; R0091's Ketu holds `P` at `t0` + 0.12 ms and its departure is reported at `t0` + 1.006 ms (F3) |
| `$SCRATCH/irgo-arb/xvar.sh` (with `x500.py`) | the variant sweep of `oracle/variants/transitSpans.json`: `gen_cases.py 100 --seed 4242`, `run.build_batch` over the six patches, `dump-ts.mjs`, the oracle's `transit-spans-ext` sharded, `compare.compare_dumps` | 600 cases: 4 leaf mismatches, all Jupiter's `vakra` in R0044#p5 (F4) |
| `$SCRATCH/irgo-arb/pushya_speed.py`, `pushya-ts.mjs` | Jupiter at R0044#p5's grid points under TRUE_PUSHYA (SIDM 29, the case's ΔT): SE's `SEFLG_SIDEREAL` speed and the tropical speed (oracle), and `siderealPosition(Ju).speedLon` (engine) | both read +3.22e-4 °/d at JD 2484630.2221, against −1.70e-2 at 2484629.2221 and −1.08e-2 at 2484631.2221. The tropical speed there is −1.37e-2 (F4) |
| `$SCRATCH/irgo-arb/pushya_deflect.py` | the Sun, δ Cnc (`,deCnc`) with and without `SEFLG_NOGDEFL`, and the TRUE_PUSHYA ayanāṃśa, JD 2484629.2 … 2484631.2 | the Sun's centre passes 0.081° from the star; the deflection swings from +2.36″ to −2.60″ and the ayanāṃśa falls by 1.38e-3° from JD 2484630.15 to 2484630.30 (F4) |
| `$SCRATCH/irgo-arb/star_aya_rate.py` | peak ayanāṃśa rate over 2090, in 0.005-d steps | TRUE_CITRA 1.71e-4, TRUE_REVATI −2.82e-3, TRUE_PUSHYA −1.44e-2, LAHIRI 7.45e-5 °/d. Fix round 2: TRUE_CITRA's peak is precession, nutation and the star's annual aberration, not the deflection (R8, `bound.py`) |
| `$SCRATCH/irgo-arb/fullgrid-dump.mjs`, `cmp-one.py` | R0044#p5's TypeScript dump with `COARSE_STRETCH_STEPS` set to 1 by an in-memory Vite transform (the full grid; no file changed), compared with the oracle's | 0 mismatches. Jupiter's `vakra` matches the oracle's 4 spans (F4, R8) |
| `$SCRATCH/irgo-r1/nodefl.py` | around F5's five passages, every 0.002 d over ±3 d: the changes of sign of SE's `TRUE_PUSHYA` sidereal speed and of the deflection-free speed (tropical speed minus the rate of δ Cnc with `SEFLG_NOGDEFL`), the runs in which they differ, and the deflection's swing | F5 (2); INV-GO1-4's counts of reversals; R8's runs of 0.58–11.47 h and the 20.6-h offset |
| `$SCRATCH/irgo-r1/phase_free.py` | for 24 hourly window phases, whether a point of the 1-day grid falls in a run of F5 (2) | R8: 16, 15, 11, 2 and 1 of 24 for Saturn 1997, Saturn 1956, Jupiter 2078, Saturn 2026 and Jupiter 2090 |
| `$SCRATCH/irgo-r1/phase3.mjs` (and `phase2.mjs`) | GO1 under `TRUE_PUSHYA` and LAHIRI at INV-GO1-4's 29 window starts per passage: the distinct stations listed within 1.5 d of the passage | F5 (3); LAHIRI's stations |
| `$SCRATCH/irgo-r1/lova.mjs` | GO3 for every x from the reference chart's Cancer Lagna, Lahiri, 2002–2006, with UT and IST | V-GO3-02's spans for x 1, 2, 5, 6 and the printed dates' margins |
| `$SCRATCH/irgo-r2/bound.py` (fix round 2) | for TRUE_CITRA, TRUE_REVATI, TRUE_PUSHYA and LAHIRI over 1956, 2026 and 2090: the largest `\|ā″\|`, the peak `ā′` and its date, and the largest rate of the deflection term; Ma–Sa stations 1900–2100 and the least `\|v′\|` at one | §1's uniqueness bound; R8's rates (matches the review's `bound.py`, `rates.py`) |
| `$SCRATCH/irgo-r2/passages.py` (fix round 2) | `tc` of seven δ Cnc passages (the steepest fall of the TRUE_PUSHYA ayanāṃśa, 0.01-d grid); the sign changes of SE's TRUE_PUSHYA sidereal speed, of the deflection-free speed and of LAHIRI's within 1.5 d, every 0.002 d | Mars 2033 and Mercury 2065 in INV-GO1-4 (§2.4); confirms the earlier five |
| `$SCRATCH/irgo-r2/spica_passages.py`, `revati_passages.py` (fix round 2) | Sun–Spica and Sun–ζ Psc passages 1900–2100 with Ma, Ju or Sa stationing within 1.5 d: the stations of SE's sidereal speed under the mode, of the deflection-free speed and of LAHIRI's | the TRUE_CITRA shifts of 0–23 min (§1); the Spica and ζ Psc passages of §2.4 |
| `$SCRATCH/irgo-r2/realize.py` (fix round 2) | at eight instants: SE's true and mean TRUE_PUSHYA ayanāṃśa against δ Cnc from `fixstar2_ut` with and without `SEFLG_NOGDEFL`, `SEFLG_NONUT`; SE's sidereal Jupiter against its tropical apparent longitude minus the true ayanāṃśa | R8's account of how SE forms these modes (0.000″) |
| `$SCRATCH/irgo-r2/tempora_anchor.py` (fix round 2, written independently of the review's `tempora_fit.py`) | each of TEMPORA's nine printed minutes against four realizations of a δ Cnc = 106° anchor; the crossings under SE SIDM 29 and the aberration-free anchor | §6.1 "The page's anchor"; R8's second question |
| `$SCRATCH/irgo-r2/truenode_p.py` (fix round 2) | V-GO5-06's seven crossings of P = 351.428114 itself: the ledger's pieces on the window's 0.25-d grid, and a plain 0.002-d scan | V-GO5-06's instants; P's margins 5.0″ … 175.1″ |
| `$SCRATCH/advgo-r2-astro/probe2.mjs`, `probe5.mjs` (the review's, fix round 2) | Saturn's contacts with its own natal point for births seconds before its station of 2026-07-26 | §5.2 step 5's station noise band; §7.1 item 4's test |
| `$SCRATCH/advgo-r2/unk.mjs`, `unk2.mjs` (the review's, fix round 2) | GO5 on `unknownTime`: each graha's contacts with its own edges after U1 | F7 |
| `$SCRATCH/irgo/bench.sh` → `bench1.out`; `$SCRATCH/irgo-r1/bench-cached.sh` → `bench3.out` | `scripts/bench-host.mjs` on a private copy of the build in a shared e2e run slot; the second takes a given build of the shared build cache | §9.2's host-B runs of line 2, and lines 10–14 |
| `$SCRATCH/irgo/probe/ledger36.mjs`, `ledger36b.mjs` | line 2 in-process; per-body shares; the 120-year ledger of Ma Ju Sa Ra Ke (an upper bound for line 11: 507.7 ms median at load 26) | §9.2 |

---

## Review log

### Lead ruling on F2 (2026-12-11)

- The question was asked as dump order only. The cause is a contact the spec already says is not emitted (§5.4, a
  contact at `t0`), which the scan reports up to 1 ms after `t0` when the body is retrograde. So the ruling is
  twofold:
  - the engine stops emitting it, in both twins (§5.2 step 5, D9, INV-GO5-4);
  - the dump takes a canonical order (§8.1, D10), because the true nodes still give same-instant contacts.
- The TS owner applies the TS side, the §7.1 tests and the dump test. The oracle twin applies the same two rules in
  `oracle/py/transit_spans.py` from this text.

### IR-GO spec delta (2026-12-11)

- Written before any code, from the sources of §0. Everything RAO says remains [UNVERIFIED]: only the bookseller's
  listing was read.
- One PDF (an article on transits by another author) was fetched by mistake while searching. It was not read or used:
  downloading files is not allowed in this step.
- The vectors were checked against independent computations. All nine TEMPORA crossing dates match SE TRUE_PUSHYA. The
  LOVA ends lie within one day. The VAYA- and PAC-derived spans and contacts were worked from the printed values. Every
  derived vector's working is in §6.

### IR-GO arbitration (2026-12-11)

- The arbiter got two reports: the TypeScript side "partial", and the oracle twin "done" with one request (F2: the
  §8.1 contacts order in 87 of 500 cases). The lead's ruling on F2 (D9, D10) was in place in both twins.
- **500-case cross-check, run 1** (`gen_cases.py 500 --seed 4242`, `dump-ts.mjs`, the oracle's `transit-spans-ext`,
  `compare.compare_dumps`; §12 `x500.py`). 10 leaf mismatches, all in `contacts`, in 6 cases. This is F3: the text's
  1-ms window was wrong. Resolution, spec first:
  - the departure is now named by its place in the scan (§5.2 step 5, §5.4, D9, INV-GO5-4, §7.1 item 4);
  - both twins apply that rule (`src/engine/transitSpans.ts` `transitContactsAt`, `oracle/py/transit_spans.py`
    `_contacts`);
  - INV-GO5-4 is tested in both: the departure of each retrograde mover lies within 1 s after `t0`, and its next own
    contact is direct with pass 3;
  - R0091 is a regression test in `test/engine/transitSpans.dump.test.ts`.

  Over the 500 cases both twins drop the same 1 321 departures. The latest is at `t0` + 1.0058 ms in the engine and
  `t0` + 0.6437 ms in the oracle. No tolerance or vector changed.
- **The oracle's `test_pass_invariants`** had required pass 1 for the mean nodes within 36 months. On the bench chart,
  that 1 came only from the departure that D9 drops. The test now requires the passes in 36 months to be a subset of
  {1}, and adds a 19-year nodal-cycle check: every point is crossed, retrograde, with pass 1. The test is stronger
  than before, not weaker.
- **500-case cross-check, run 2.** 0 mismatches. Contacts: 3 545 leaves; `t_jd` max |diff| 9.779e-09 d; `point_lon` 0.
  Sign spans: 214 965 leaves, max |diff| 1.071e-08 d. Every section was computed, with no nulls.
- **The variant sweep of §8.2** (100 cases × 6 patches; §12 `xvar.sh`). 4 leaf mismatches, all Jupiter's `vakra` in
  R0044#p5 under TRUE_PUSHYA. This is F4. By T §3.2's text the engine is wrong: its coarse pass must equal the full
  grid bit for bit, and it does not. The cause lies in T: the pass's premise fails under the star-anchored
  ayanāṃśas, through the Sun's light deflection of the reference star. A full-grid engine dump of the case matches
  the oracle. The fix is outside IR-GO's files, so it is request R8. Until R8 lands, §8.2's acceptance fails on this
  one case.
- **Mutation checks** (oracle, monkeypatched in scratch; no repository file changed):
  - with D9 removed, `test_contact_at_t0` and `test_pass_invariants` fail;
  - with the dump in time order, `test_dump_section` fails.

  The engine was not mutated in place, because the worktree's gates are shared. The equivalent evidence is the
  pre-fix probes, which reported departures at +0.121, +0.644 and +1.006 ms (§12 `probe-t0.mjs`).
- **Gate** (`gate-q.sh`, run gateall-7924, after the arbitration). Lint passes, and so do the timed vitest files. In
  the cross-check, `transit-spans-ext` has 0 mismatches over 500 cases, with the same leaf counts as run 2, and the
  match pairs give 724 pairs with 0 mismatches. Every failure belongs to another package:
  - typecheck: `src/engine/synodic.ts`, `src/renderer/src/instruments/kit/*`, `instruments/yoga/model.ts`;
  - vitest:
    - `instrument-contracts`: the landed channels, including IR-GO's four, still expected as NOT_IMPLEMENTED (R3);
    - `graha-ext` and `dump.test.ts` (graha-ext's `combustionOrbs`);
    - `gochara.test.ts` (`gochara.ts` imports `./houseFrom`, GO6);
    - `dasha/window*`, `panchanga-periods`, `yoga-vriddhi`, `unknown-time/soundness`;
    - the `ui/` tests `jaimini`, `wheel-stellia` and `yogas`;
  - oracle: `test_bhava_links`, `test_graha_e7a`;
  - cross-check: `dasha-window-ext` `pieces` missing in the oracle, and `panchanga-cycle-ext` `yoga_vriddhi`.

### IR-GO fix round 1 (2026-12-11, TypeScript side)

The review raised three blockers, four major findings and three minor ones. Each spec change came before the tests.
- **Star-anchored ayanāṃśas** (two blockers, two majors).
  - F4 was confirmed and widened as F5: SE's ayanāṃśa of these modes carries the Sun's light deflection of the star.
    At the Sun's passage of δ Cnc this reverses slow planets for hours, so GO1's `vakra` depends on the window start.
  - R8 is rewritten as a blocking request for a ruling to the owners of AC §2.2 and T §2–§3. IR-GO's answer is to
    leave the deflection out. The coarse-pass exception is withdrawn, because the full grid lists spurious pairs that
    depend on the grid phase.
  - §2.3 and §5.4 now state the known defect, and §1 records that these modes are not accepted until R8.
  - INV-GO1-4 (window-start independence) is tested at five passages. It passes under LAHIRI and fails under
    `TRUE_PUSHYA`, as it must until R8. F4's "16:49–17:10" is corrected to 17:25, and R8's "under an hour" to runs
    of 0.58–11.47 h.
- **LOVA** (major). The article prints both splits. §0, V-GO3-02, F1 and §11 are corrected, the open question is
  closed, and the fixture and the engine test assert all ten printed dates and both gaps. The oracle twin's test is
  request R9.
- **§9.2** (major). Line 2 was run on host B at a load within the core count: p95 91.7 ms against ≤ 150 ms. The remedy
  now matches the cost: R5 alone cannot close a miss, and the Moon's events dominate, so the remedy is a per-body
  request or a named exception.
- **Minors.**
  - V-GO1-04's minute differences now carry their labels, and the test checks them against the page's minutes.
  - R2 and R4 are only half applied: their status is recorded, and they go back to IC and the plan owner.
  - R7 warns S18 that a node's ordinary ingress is `'retrograde'`, and a test pins it.
  - TEMPORA's "Table A" is defined as this spec's name for the page's unlabelled first table.
- **R3** (blocker, IC's file). It is unchanged here and goes back to IC.

### IR-GO fix round 2 (2026-12-11, TypeScript side)

The review raised three blockers, six major findings and three minor ones. Each spec change came before the code and
the tests, and each defect has a test that shows it.
- **Star-anchored ayanāṃśas.**
  - §1 states the uniqueness bound. `TRUE_CITRA` meets it and is accepted; the known defect and R8's blocking scope
    narrow to `TRUE_PUSHYA` (Ma–Sa) and `TRUE_REVATI` (Ma, Ju, Sa). A test runs INV-GO1-4 at two Spica passages under
    `TRUE_CITRA` (passes) and at Saturn 1918-04-09 under `TRUE_REVATI` (fails until R8).
  - The Spica rate in R8 was the star's aberration and nutation, not the deflection: corrected, and F5 (5) too.
  - INV-GO1-4 now includes Mars 2033 and Mercury 2065 (Ma–Sa, as stated); under LAHIRI they pass.
  - GO1 and the ledger can disagree under `TRUE_PUSHYA` (F6). INV-GO1-1 names the exception, the INV-GO1-4 windows
    check GO1 against the ledger, and R8's acceptance includes it.
  - R8 spells out SE's realization of these modes and the proposed one, flag by flag, and asks AC a second question,
    the star's annual aberration, with TEMPORA's fit (§6.1) as its evidence.
  - The five TRUE_PUSHYA cases stay red, now seven, with the TRUE_REVATI case eight; R11 asks the orchestrator for
    the ruling or a named exception. The tests stay as they are.
- **GO5 under an unknown time** (F7). §5.2 step 5 and D11 drop a graha's crossings of its own point within its time
  of birth ± 1 s, under an unknown time and under a known time whose window starts before birth. `transitSpans.ts`
  applies it (the points carry `birth`); INV-GO5-5 tests it against the same reply without the rule. The oracle
  twin's part is R10.
- **Minors.** §5.2 step 5 and INV-GO5-4 name the station noise band, with a test at Saturn's station of 2026-07-26.
  V-GO5-06's instants are recomputed for the printed P (up to 24 s), in the spec and the fixture.
- **R3** (blocker, IC's file) is unchanged here and goes back to IC, with its status.

