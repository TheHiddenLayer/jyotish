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
- **Printed figures** (fix round 3): a COMPUTED longitude of a chart point or of a station printed to two decimals is
  truncated there, as the app prints longitudes (IR-DA DA1-D-03 and IR-OV print the polar Lagna as 96.13° too). Every
  other COMPUTED angle, rate and duration is rounded to its last printed place, a vector's six-decimal longitudes
  included. So is every COMPUTED instant (fix round 4): 06:37:09.553 is printed 06:37:10, and 18:57:33.85 keeps its
  two decimals.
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
| LOVA | Light on Vedic Astrology, "The double transit effect of Jupiter and Saturn", https://www.lightonvedicastrology.com/blog/the-double-transit-effect-of-jupiter-and-saturn. Read as a web page | the rule ("every planet aspects its own house and the 7th"; Jupiter also the 5th and 9th, Saturn also the 3rd and 10th; the overlap is the double transit; counted from the Lagna), the author's citation of K. N. Rao's *Ups and Downs in Career*, and five dated periods, each named by the signs that Jupiter and Saturn then hold jointly (read again 2026-12-11, fix rounds 1 and 3). The periods are sign windows, valid for any ascendant: the house a sign is depends on the ascendant, and the article illustrates the Pisces period with a Gemini ascendant, for which Pisces is the 10th house. Its two client anecdotes of 2003 have Gemini and Cancer rising. The periods: Pisces "between July 24th, 2002 and July 30th, 2003"; within it, while Saturn is back in Taurus "between January 9th and April 8th, 2003", Cancer and Scorpio; Leo and Sagittarius "between July 30th 2003 and August 28th 2004"; Virgo and Capricorn "between September 6th, 2004 and September 27th, 2005"; within it, while Saturn is back in Gemini from "January 14th, 2005" to "May 27th", Pisces. So the article prints the split at each of Saturn's retrograde re-entries (V-GO3-02) |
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
  `transits.ts` `scanTransits`, exported for IR-GO by request R1 (§10), which runs the ledger's private `scanBody` for
  each body. It works as follows:
  - **Range and grid.** The scan covers `[lo, t1]` with `lo ≤ t0`. Its grid is `G_B` of T §3.2: step `h_B` (T §3.1:
    Mo 0.5 d, the true node 0.25 d, every other body 1 d), anchored at `t0`. Grid points are the float64 expressions
    `t0 + k·h_B`, plus `lo`, `t1` and `t0`.
  - **Coarse pass.** Where T §3.2 allows the coarse pass, the scan may use it. It changes the cost only, never the
    result, while its premise holds: along a stretch the sampled `retro` changes at most once. T §3.2 also allows it
    for Ma–Sa under the star-anchored ayanāṃśas (`TRUE_CITRA`, `TRUE_REVATI`, `TRUE_PUSHYA`; SE 27, 28, 29). SE forms
    their ayanāṃśa from the reference star's apparent place, which includes the Sun's light deflection of the star (F5).
    Port-C ruling C1 (AC §2.2.1, T §3.2; R8) leaves the deflection out, and the premise holds under these modes too
    (below).
  - **The uniqueness bound (fix round 2).** The sidereal speed is `w = v − ā′`, with v the tropical speed and ā the
    ayanāṃśa, so `w′ = v′ − ā″`. Near a station, while `|ā″|` stays below `|v′|`, w is strictly monotonic and changes
    sign once: the station is single, as under LAHIRI, and the coarse pass's premise holds. COMPUTED (§12
    `bound.py`):
    - the largest `|ā″|` over 1956, 2026 and 2090 is 2.9e-5 °/d² for TRUE_CITRA, 1.92e-2 for TRUE_REVATI and 2.35e-1
      for TRUE_PUSHYA (LAHIRI 2.3e-5, from nutation);
    - the least `|v′|` at a station over 1900–2100 is Ma 1.21e-2, Me 7.38e-2, Ve 3.82e-2, Ju 2.97e-3 and Sa 1.60e-3
      °/d²;
    - the true node's stations count too (fix round 3, F8): they shape `vakra` when `core.nodes.alwaysRetrograde` is
      false, and under either value they bound the monotonic pieces in which crossings, GO5's passes and the departure
      of §5.2 step 5 are found. Over 1900–2100 SE's true node has 10 828 stations (a 0.01-d scan of its tropical speed,
      each sign change bisected). The least `|v′|` at one is 1.88e-4 °/d², at 1916-07-21T22:37Z, one of a pair 6.0 h
      apart (fix round 4: closer pairs exist, the closest the review's 0.0002-d scan found being 145.8 min apart on
      2024-12-22/23; a 0.01-d scan misses a pair less than 0.01 d apart). The median is 1.70e-2 °/d² (§12
      `tn_bound.py`; the review's `tn_near.py`).

    These `|ā″|` are those of SE's own ayanāṃśa of the three modes, the star's apparent place with the Sun's light
    deflection. With it the bound held under `TRUE_CITRA` for every planet, with a margin of at least 55 (Saturn), and
    for the true node, with a margin of 6.5. Spica lies 2° from the ecliptic, and its deflection term changes at most
    3.07e-5 °/d. The term moved a station by `|δ′| / |v′|`, with δ the deflection term: by 20–23 min for the Saturn
    stations of 1973, 1992 and 2051 that fall within a day of the Sun's passage of Spica (§12 `spica_passages.py`).
    Under `TRUE_REVATI` the bound held for Me (margin 3.8) and Ve (2.0) and failed for Ma, Ju, Sa and the true node
    (6 478 of the node's 10 828 stations have `|v′|` below 1.92e-2). Under `TRUE_PUSHYA` it failed for all five
    planets and the true node (10 826 of its stations).
  - **Under Port-C ruling C1** (AC §2.2.1; R8, ruled 2026-12-12) the three modes leave the Sun's light deflection of
    their star out of the ayanāṃśa, and a position's speed is the tropical speed without nutation less the rate of the
    mean ayanāṃśa without the deflection (AC §2.2.1 (3), (4)). The largest `|ā″|` over 1800–2399 is then 2.54e-5 °/d²
    for the true ayanāṃśa of any of the three modes (`LAHIRI` 2.36e-5; AC §2.2.1 "Smoothness"). For the mean one, whose
    rate the speed takes, it is under 2.0e-6 °/d²: 1.89e-6 (`TRUE_CITRA`), 1.88e-6 (`TRUE_REVATI`) and 1.96e-6
    (`TRUE_PUSHYA`), mostly the star's annual aberration, whose term alone gives κω² = 20.4955″ × (2π / 365.25 d)² =
    1.685e-6 °/d². COMPUTED (§12 `port/c/irgo-fix-r1/probe/mpp_all.py`): the mean ayanāṃśa on a 0.25-d grid over 1800-02
    to 2399-12, second differences over 0.25 d and 1 d, which agree to 0.2%. AC §2.2.1 "Smoothness" gives the same three
    figures since C1 wave 3 (R23 (1)). Its figures before that wave, 3.0e-6, 2.8e-6 and 3.7e-6, took the second
    difference over 1/64 d, which reads irregularities of SE's value of about 5e-10° (2 µas): at 2208-01-08T00:00 under
    `TRUE_PUSHYA` it gives −3.70e-6 over 1/64 d, −1.67e-6 over 1/16 d, −1.53e-6 over 0.25 d and −1.52e-6 over 1 d (R23).
    For the true ayanāṃśa the same grid over 0.25 d agrees with AC's figures to 1%: 2.53e-5, 2.49e-5, 2.54e-5 and
    `LAHIRI` 2.36e-5 (`app_all.py`). The bound uses the larger `|ā″|` of the true ayanāṃśa, so it holds for every planet
    and the true node under all three modes, as under `LAHIRI`: with a margin of at least 63 for Saturn (1.60e-3 /
    2.54e-5) and 7.4 for the true node (1.88e-4 / 2.54e-5). GO1 and GO5 are accepted under all three modes (§2.3, §5.4,
    R8's acceptance (a)–(e), §10).
  - Before C1, where the bound failed, a slow planet's sidereal speed changed sign several times within hours of the
    Sun's passage of the star. A station could then be lost, added or moved by hours, and the result depended on the
    window start and on the classifiers scanned (F4, F5, F6). F5 shows it for Ma, Me, Ju and Sa under `TRUE_PUSHYA`,
    and F8 for the true node under `TRUE_PUSHYA` and `TRUE_REVATI`. Under C1 the stations GO1 lists at the
    thirteen passages of §2.4 are, in every window, the planet's or the node's reversals against the stars (the zeros
    of the derivative of its C1 sidereal longitude, §2.4's first column), within 0.95 s, and the Spica shift of up to
    23 min is gone (§2.4, §12 `irgo-c4/stations.mjs`; fix round 7: this item said "within 24 s", measured against a
    reference column that was itself up to 23.8 s from the reversal).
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

**Order of the checks** (fix round 4; the same in all four entries and in `transitContactsAt`, §5.2): the request's
fields first (here `bodies`; GO2 adds `body` and `targetSign`, GO3 `x`, `reference` and `variant`, GO5 `natalPoints`,
each in that order), then the window rule, then cancellation and, for GO3 and GO5, the natal chart. So a request with
an invalid field and a window over 120 years is `INVALID_INPUT` for a direct caller, not `DATE_OUT_OF_RANGE`.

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
| Star-anchored ayanāṃśa (`TRUE_CITRA`, `TRUE_REVATI`, `TRUE_PUSHYA`), with the body slow near a station while the Sun passes the reference star | **Accepted since Port-C ruling C1** (AC §2.2.1; R8, §10). The ayanāṃśa leaves out the Sun's light deflection of the star, so §1's uniqueness bound holds for every planet and the true node, and the scan behaves as under `LAHIRI`: one station per reversal against the stars, wherever the window starts and whatever classifiers are scanned. COMPUTED in the engine (§12 `irgo-c3/inv4c1.mjs`, `examples.mjs`): at the thirteen passages of §2.4 under their star-anchored modes (eight of δ Cnc and the true node's 2027-08-01 under `TRUE_PUSHYA`, Saturn 1918 and the true node's 1986-04-09 under `TRUE_REVATI`, two of Spica under `TRUE_CITRA`), 0 of 406 pairs of windows disagree (the largest difference of two windows' ends is 0.78 s), every one of 29 windows lists the stations against the stars of §2.4's table and no other, and GO1 equals the ledger in every window (INV-GO1-1, INV-GO1-4, INV-GO1-5). The former examples now agree: Jupiter's `vakra` over `[t0, t0 + 60 d)` from JD 2484630.00, 2484630.21 and 2484622.21 is `[[t0, JD 2484634.6861)]` in all three, the direct station 2090-08-06T04:27:57Z; Saturn over 80 d from 2026-06-21T07:00Z and 08:00Z lists the one station 2026-07-26T19:04:34Z in GO1 and in the ledger. Before C1 (F4, F5, F6, F8), SE's ayanāṃśa of these modes followed the star's apparent place, deflection included (±2.7″ within a day of the passage for δ Cnc). Its rate gave a slow planet's sidereal speed the other sign for runs of 0.6 to 11.5 hours, so `vakra` lost, truncated or added stations as the window start and the classifiers scanned decided. Those examples gave `[[t0, JD 2484634.6882)]`, `[]` and `[[t0, JD 2484630.2006)]` for Jupiter, and the ledger listed spurious Saturn stations at 2026-08-01T06:37:10 and 08:32:03 that GO1 did not (F6). |
| The Moon over 120 years | Allowed. About 87 700 grid samples and 16 000 sign crossings, each refined by bisection: about 250 000 evaluations in all, so over a second in-process (§9.3). Cancellable; not refused |

### 2.4 Invariants (tests, §7)

- **INV-GO1-1.** For the same `input`, `settings` and window, and every body B, the span ends `c_1.t … c_n.t` equal,
  bit for bit, the `jdUt` of `transitLedger`'s `sign` events of B. The `vakra` boundaries inside `(t0, t1)` equal its
  `station` events of B. The sign spans' `from`, `to` and `motion` equal its events'. (COMPUTED: 0 mismatches for the
  nine grahas over the bench chart's 36 months, with `scanBody` exported in a scratch copy, §12 `gocost.mjs`.)
  - Since Port-C ruling C1 (AC §2.2.1, R8) it has no exception. Fix round 2 named one under `TRUE_PUSHYA` and
    `TRUE_REVATI` (F6): with SE's deflected ayanāṃśa §1's uniqueness bound failed, and the scans saw different spurious
    stations because they follow different classifiers (§2.3). Under C1 GO1 equals the ledger in every one of the 29
    windows at each of the thirteen passages of INV-GO1-4 and INV-GO1-5 under their star-anchored modes (§12
    `irgo-c3/inv4c1.mjs`), and the exception is withdrawn.
  - The 36-month cases of §7.1 item 1 under `TRUE_PUSHYA` (fix round 3): the reference and bench windows meet no passage
    of δ Cnc with Ma–Sa slow. The polar window, [1995-06-21, 1998-06-21), meets Jupiter's of 1995-08-01 and Saturn's of
    1997-08-01. Under C1, GO1 and the ledger list there the planets' stations against the stars,
    1995-08-02T16:54:06.946Z and 1997-08-01T16:14:00.062Z, 0.10 s and 0.02 s before the reversals of the table below
    (taken from TT with the engine's ΔT), bit for bit alike (§12 `irgo-c3/polar.mjs`, `irgo-c4/reversals.py`). Before C1
    both listed the same wrong stations, 1995-08-02T17:27:34Z and 1997-08-01T00:00:59Z, 33 min and 16.2 h away (§12
    `invwin3.py`), so those cases were green without saying anything. INV-GO1-4's windows test both passages.
- **INV-GO1-2.** The spans tile `[t0, t1)` exactly: the first `start` is `t0`, each `start` equals the previous `end`,
  and the last `end` is `t1`. Consecutive signs differ by ±1 mod 12, in the direction `enteredBy` names.
- **INV-GO1-3.** The reply does not depend on `input.dateTime`, `timeKnown`, `timeMode` or `offsetChoice`. Under
  geocentric positions it does not depend on `input.place` either.
- **INV-GO1-4 (fix round 1; F4, F5).** For Ma–Sa under geocentric positions, `vakra` does not depend on the window
  start. Take two windows and an interval I inside both. Clipped to I, the two `vakra` lists have the same number of
  spans, and each pair of ends agrees within 2 s. 2 s covers the station noise band of T §3.5 (Saturn 1.5 s), inside
  which the reference bisection's choice depends on the grid, so on the window start. The true node is excluded (T
  §3.1: its short reversals depend on the grid), and so are topocentric positions (T §3.5: the parallax wobble).
  - The test windows straddle eight passages of the Sun by δ Cnc at which a planet is slow (F5): Jupiter 2090-08-01
    and 2078-08-01, Saturn 1997-08-01, 1956-07-31 and 2026-08-01; since fix round 2 Mars 2033-08-01 (`tc` JD
    2463810.61) and Mercury 2065-08-01 (`tc` JD 2475498.81), because the invariant is stated for Ma–Sa; and since fix
    round 3 Jupiter 1995-08-01 (`tc` JD 2449930.87), which the polar state's 36-month window meets (INV-GO1-1). `tc` is
    the instant of the steepest fall of SE's own SIDM 29 ayanāṃśa, δ Cnc's apparent place with the Sun's light
    deflection, as before C1 (`get_ayanamsa_ex_ut` with `SEFLG_SWIEPH` alone, its rate a difference over 0.01 d), to
    0.01 d (F5; §12 `passages.py`, `passages3.py`): the instant at which the deflection changes fastest, within hours
    of the Sun's passage of the star. Fix round 7 (IR3 review 1): this item said "the TRUE_PUSHYA ayanāṃśa", which
    since C1 is the one without the deflection; that one has no fall at the passage (its least rate within 3 d of four
    of these passages is positive, +8.8e-6 to +3.6e-5 °/d; the review's `tc_def.py`), so the words no longer gave the
    printed values. The values are unchanged, and the 80-d windows start at `floor(tc) − 40.5 + k/24` for k = 0 … 23 (24
    hourly grid phases) and at `tc − 1`, `tc − 0.25`, `tc − 0.1`, `tc` and `tc + 0.1`: 29 windows, 406 pairs.
  - The same windows test INV-GO1-1 (fix round 2): in each window GO1's crossings, initial state and stations equal
    the ledger's for the same body.
  - **The stations near the passage** (fix round 3: two-sided; fix round 7: within 2 s of the mode's own column). In
    each window, the stations GO1 lists within 1.5 d of `tc` are, one for one and each within 2 s, the planet's
    stations against the stars that lie inside the window: under the passage's star-anchored mode the reversals of
    its C1 sidereal longitude (the table's first column), under `LAHIRI` the zeros of SE's `LAHIRI` sidereal speed,
    where GO1 locates them under that mode (the LAHIRI column). A station lost counts as much as one added.
    - The reversal is the zero of the derivative of the C1 longitude `L(t) = λ(t) − M(t)`, with λ from `calc_ut(t,
      ipl, SEFLG_SWIEPH | SEFLG_NONUT)` and M the mean ayanāṃśa without the deflection (AC §2.2.1 (2), (4)). The
      derivative is a fourth-order central difference with step 1/64 d, so no speed output of SE enters. The LAHIRI
      column is the zero of `calc_ut(t, ipl, SEFLG_SWIEPH | SEFLG_SPEED | SEFLG_SIDEREAL)[3]` under SIDM 1. Each is
      found by a 0.002-d scan of `tc ± 1.5 d` and bisected to 1 ms, with pyswisseph alone (§12
      `irgo-c4/reversals.py`).
    - Each reference is a TT instant, the table's TT JD (pyswisseph's UT plus its ΔT). The test converts it to UT
      with the engine's ΔT, as §6 does for TT values, and the oracle twin with its own. The two ΔT models, SE
      2.10.04's in the engine and pyswisseph 2.10.03's, differ by up to 0.97 s at these passages: +0.966 s at Mars
      2033, +0.643 s at Mercury 2065, +0.511 s at Jupiter 2078, −0.450 s at Saturn 1956 and +0.445 s at the node's
      2027 station (fix round 8, §12 `irgo-c5/dt_engine.mjs`).
    - 2 s is INV-GO1-4's own band, the station noise of T §3.5 (Saturn 1.5 s). AC §2.2.1 (4)'s speed departs from the
      derivative of (4)'s longitude by SE's precision of the planet's speed (AC §2.2.1), so the zero of that speed,
      which GO1 locates, can lie a little off the reversal: by −1.23 s to +0.74 s in `reversals.py`, whose bisection
      lands anywhere in the noise band. GO1's stations lie within 0.95 s of the column of the window's mode in every
      window, at the thirteen passages of this table and of INV-GO1-5, under the passage's mode and under `LAHIRI`
      (§12 `irgo-c4/stations.mjs`).
    - Fix rounds 3 to 6 allowed 30 min against one column for every mode, the zeros of `passages3.py`'s speed (below).
      30 min covered the shift that Spica's deflection made under `TRUE_CITRA` before C1 (up to 23 min, §1), and
      covered LAHIRI's stations, which lie within 80 s of the deflection-free ones at these passages. So a station
      moved by the deflection again would still have passed at Spica. Within 2 s of the mode's column it fails.

    At F5's five passages the planet makes, within a day, none for Jupiter 2090 and Saturn 2026 (its station is on
    2026-07-26), one for the other three. The stations against the stars and LAHIRI's, UT to the second by
    pyswisseph's ΔT with the TT JD to 1e-7 d, and GO1's under the passage's mode since C1, UT by the engine (every one
    of the 29 windows; the spread over the windows is the noise band of T §3.5, under 1 s; §12 `irgo-c3/inv4c1.mjs`):

    | Passage | Reversal against the stars within 1.5 d of `tc` (TT JD) | LAHIRI (TT JD) | GO1 under the mode, C1 |
    |---|---|---|---|
    | Jupiter 2090-08-01 | none | none | none |
    | Saturn 1997-08-01 | R 1997-08-01T16:14:00Z (2450662.1771155) | 16:15:02 (2450662.1778375) | 16:14:00 |
    | Saturn 1956-07-31 | D 1956-07-30T19:06:37Z (2435685.2966290) | 19:07:47 (2435685.2974391) | 19:06:37 |
    | Jupiter 2078-08-01 | D 2078-08-01T17:14:01Z (2480247.2190391) | 17:14:09 (2480247.2191303) | 17:14:00 |
    | Saturn 2026-08-01 | none (its station is on 2026-07-26) | none | none |
    | Mars 2033-08-01 | D 2033-08-01T14:26:23Z (2463811.1024712) | 14:26:15 (2463811.1023703) | 14:26:22 |
    | Mercury 2065-08-01 | D 2065-08-01T10:05:55Z (2475498.9216982) | 10:05:55 (2475498.9216963) | 10:05:55 |
    | Jupiter 1995-08-01 | D 1995-08-02T16:54:07Z (2449932.2049576) | 16:52:48 (2449932.2040394) | 16:54:07 |
    | Saturn 1973-10-17 (Spica) | R 1973-10-17T04:58:06Z (2441972.7075293) | 04:58:00 (2441972.7074543) | 04:58:07 |
    | Jupiter 2021-10-17 (Spica) | D 2021-10-18T05:31:16Z (2459505.7308529) | 05:30:28 (2459505.7302952) | 05:31:16 |
    | Saturn 1918-04-09 (ζ Psc) | D 1918-04-09T13:31:47Z (2421693.0639734) | 13:31:37 (2421693.0638587) | 13:31:46 |

    Fix round 2 printed some of these from a 0.002-d grid as exact minutes; it gave LAHIRI's Mercury station as
    10:07Z, which was wrong. Until fix round 7 (IR3 review 1) the first column printed the zeros of `passages3.py`'s
    speed: SE's analytic tropical speed, nutation included, less a difference over ±0.01 d of the star's longitude
    with `SEFLG_NOGDEFL`, nutation included. The two terms carry different rates of nutation, SE's analytic rate in
    the planet's speed and the derivative of Δψ itself in the star's difference, so they do not cancel. SE's rate is
    off the derivative of Δψ by up to 9.9e-7 °/d (AC §2.2.1, "Why (4) and (5) take these forms"): at Saturn 1997 by
    4.70e-7 °/d, which over Saturn's `|v′|` of 1.73e-3 °/d² is 23.4 s (the review's `nutrate.py`). That column lay
    23.8 s after the reversal at Saturn 1997 (16:14:24), 9.1 s at Saturn 1956 (19:06:46), 2.4 s at Saturn 1918
    (13:31:49) and within 1 s at the other passages (`reversals.py`). Fix round 6 read GO1's distance from that
    column as GO1's ("within 24 s") and named the wrong mechanism, that the column kept SE's rate of nutation in both
    terms: then the two would cancel, and the column would lie where C1's stations do. AC §2.2.1 (4) leaves nutation
    out of both terms, so no rate of nutation enters GO1's stations.
  - It holds under `LAHIRI`: at each of the eight passages 0 of 406 pairs of windows disagree, every window lists the
    stations of the LAHIRI column within 2 s, and GO1 equals the ledger in every window (§7.1).
  - It holds under `TRUE_PUSHYA` since C1 (R8's acceptance (a)): at each of the eight passages 0 of 406 pairs of
    windows disagree (the largest difference of two windows' ends is 0.78 s, Saturn 1956), every window lists the
    reversals of the first column within 2 s and no other station, and GO1 equals the ledger in every window (§12
    `irgo-c3/inv4c1.mjs`, `irgo-c4/stations.mjs`). The oracle twin's `test_inv_go1_4` passes at the same passages
    with R18's check, the mode's column within 2 s (green-up, 2026-12-13; §12 `irgo-g/oracle_r18.out`). Fix round 6
    had passed it with that round's 30 min, and from fix round 7 until R18 landed it failed on this text (§12
    `irgo-c5/oracle_before.out`). Before C1, with SE's deflected ayanāṃśa, the check failed at every one of the eight
    passages. These were the TypeScript engine's counts:

    | Passage | Pairs of windows that disagree (of 406) | Windows with other stations (of 29) | SE's sign changes within 1.5 d of `tc` |
    |---|---|---|---|
    | Jupiter 2090 | 79 | 2 | D 2090-08-01T16:48:51, R 17:25:23 |
    | Saturn 1997 | 248 | 29 | R 1997-07-31T15:56:25, D 18:17:40, R 08-01T00:00:59, D 08:37:26, R 10:31:13 |
    | Saturn 1956 | 198 | 26 | D 1956-07-31T06:37:17, R 11:46:14, D 15:43:22 |
    | Jupiter 2078 | 198 | 28 | D 2078-08-01T13:11:05, R 17:46:16, D 08-02T00:04:14 |
    | Saturn 2026 | 27 | 1 | D 2026-08-01T06:37:10, R 08:32:03 |
    | Mars 2033 | 100 | 29 | D 2033-08-01T01:25:19, R 03:51:53, D 15:11:42 |
    | Mercury 2065 | 204 | 12 | D 2065-08-01T07:00:17, R 08:54:27, D 10:25:51 |
    | Jupiter 1995 | 120 | 29 | D 1995-08-01T07:19:01, R 10:27:33, D 08-02T17:27:34 |

    Two windows of Saturn 2026 also list other stations than the ledger (F6). The oracle twin samples every grid
    point, without the coarse pass, so it finds other counts of disagreeing pairs: 75, 248, 198, 198 and 96 at F5's
    five passages, and seven windows that list extra stations (Jupiter 2090: 3, Saturn 2026: 4), counted by fix round
    2's one-sided check. Both twins reach 0 under C1.
  - Under `TRUE_CITRA` the same check passes at two passages of the Sun by Spica with a station within a day (fix
    round 2; `tc` the fastest change of the Sun's light deflection of Spica, SE's star with minus without
    `SEFLG_NOGDEFL`, which SE's own SIDM 27 ayanāṃśa carried before C1): Saturn 1973-10-17 (`tc` JD 2441972.50) and
    Jupiter 2021-10-17 (JD 2459504.80). Under C1 each window lists the one station, at 1973-10-17T04:58:07Z and
    2021-10-18T05:31:16Z, within 0.8 s of the reversal, and GO1 equals the ledger (R8's acceptance (d); §12
    `irgo-c3/inv4c1.mjs`, `irgo-c4/stations.mjs`). Before C1 §1's bound held there with SE's deflected ayanāṃśa, and
    the stations lay at 05:20:57Z (22.8 min after the reversal) and 05:23:58Z (7.3 min before it) (§12
    `spica_passages.py`, `passages3.py`): within fix rounds 3 to 6's 30 min, outside fix round 7's 2 s.
  - Under `TRUE_REVATI` it holds at the Sun's passage of ζ Psc on 1918-04-09 (`tc` JD 2421692.91, fix round 2; `tc`
    as for Spica, of ζ Psc) since C1: 0 of 406 pairs disagree, every window lists the direct station
    1918-04-09T13:31:46Z (within 0.92 s of the reversal, 13:31:47), and GO1 equals the ledger (R8's acceptance (a)).
    Before C1, with SE's deflected ayanāṃśa, §1's bound failed for Ma, Ju, Sa and the true node, and Saturn's
    sidereal speed changed sign at 06:04:07, 16:12:12 and 17:46:41 UT against the one reversal at 13:31:47 (§12
    `revati_passages.py`, `passages3.py`, `irgo-c4/reversals.py`).
    54 of the 406 pairs of windows disagreed, as the window start decided whether the direct station was listed at
    06:04:07 or at 17:46:42, and all 29 windows listed a station other than the planet's.
- **INV-GO1-5 (fix round 3, F8): the true node's stations near a passage.** For the true node with
  `core.nodes.alwaysRetrograde` false, under geocentric positions, the stations GO1 lists within 1.5 d of a passage
  where the node makes one station against the stars are that station, within 2 s, in every window, and the `vakra` of
  every two windows agree as in INV-GO1-4. The station and its tolerance are INV-GO1-4's (fix round 7: 30 min before):
  the reversal of the node's C1 longitude under the star's mode, the zero of SE's speed under `LAHIRI`, each a TT
  instant converted with the engine's ΔT (in the oracle twin, with its own). The test uses INV-GO1-4's 29 windows at one
  passage of each failing star: δ Cnc on 2027-08-01 (`tc` JD 2461619.07, the steepest fall of SE's own SIDM 29 ayanāṃśa,
  as in INV-GO1-4; the node's station D 2027-08-02T12:33:07Z, LAHIRI 12:31:11) and ζ Psc on 1986-04-09 (`tc` JD
  2446530.34, the fastest change of SE's own SIDM 28 ayanāṃśa's deflection term; D 1986-04-10T03:28:19Z, LAHIRI
  03:28:12) (§12 `passages3.py`). In TT the four are JD 2461620.0237995, 2461620.0224541, 2446530.6453037 and
  2446530.6452141 (§12 `irgo-c4/reversals.py`; at the node's stations the reversal, the zero of AC §2.2.1 (4)'s speed
  and `passages3.py`'s agree within 0.02 s). INV-GO1-4 excludes the true node in general, because a reversal shorter
  than its 0.25-d grid step is listed or not as the window start decides (T §3.1). Under `LAHIRI` the full check
  nevertheless passes at these two passages: 0 of 406 pairs disagree, every window lists the node's station, and GO1
  equals the ledger in every window. Since C1 it passes under `TRUE_PUSHYA` at 2027-08-01 and under `TRUE_REVATI` at
  1986-04-09 too (R8's acceptance (e)): 0 of 406 pairs disagree, every window lists the node's station,
  2027-08-02T12:33:07Z and 1986-04-10T03:28:19Z, each within 0.03 s of the reversal, and GO1 equals the ledger in every
  window (§12 `irgo-c3/inv4c1.mjs`, `irgo-c4/stations.mjs`). The oracle twin's `test_inv_go1_5` passes at both
  passages with R18's 2-s check (green-up, 2026-12-13; §12 `irgo-g/oracle_r18.out`); it passed in fix round 6 with
  that round's 30 min and failed on this text from fix round 7 until R18 landed. Before C1 the check failed at both:
  171 pairs disagreed at 2027-08-01 (SE's speed changed sign at 08-01T11:52:56, 15:42:14 and 08-02T14:58:48) and 147
  at 1986-04-09 (20:04:34, 21:51:43 and 04-10T04:25:07), and all 29 windows listed a station other than the node's.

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
state it; RAO not read). So the reply is tagged `'modern'` (INSTRUMENTS T1-02: the tag `gocara aspects: K. N. Rao`, kind
modern; IN-river §1 "Rule line"). The settings do not change the sets. `drishti.nodes` concerns Rāhu and Ketu, and
`strength.drishti.*` concerns the partial grades, which are not drawn.

The relation sets of a target T are:
- Jupiter in `{T, T − 4, T − 6, T − 8}`;
- Saturn in `{T, T − 2, T − 6, T − 9}`, all mod 12.

For example, Saturn in Aquarius aspects Leo with `houseFrom(4, 10) = ((4 − 10) mod 12) + 1 = 7`.

### 3.2 Algorithm

`gocaraAspectSpans(req: GocaraAspectSpansRequest, opts)` with `req = {input, settings, body, targetSign, startJdUt,
endJdUt}`:

1. Validate. The engine adds `body ∉ {'Ju', 'Sa'}` and `targetSign` not an integer 0…11 to §2.1's table, both
   `INVALID_INPUT`, checked before the window rule (§2.1, order of the checks).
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
   'moon'}`, and `variant ∉ {'x', 'xOrLordSign'}`. They are checked before the window rule (§2.1, order of the checks).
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
   `{'As'} ∪ CANON` to §2.1's table, as `INVALID_INPUT`, checked after `bodies` and before the window rule (§2.1,
   order of the checks).
2. **Natal chart.** `natal` is the natal chart of §1. Cancellation is checked before it.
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
   - **An edge touched at a station** (fix round 4, D12; fix round 5, F10, F11). When P turns at a station in the
     birth day or just outside it, an edge can be P's longitude at that station rather than at U0 or U1. The
     **stations at the birth day** are, in time order:
     - a station within 5 min before the day: when P's speed at `U0 − 5 min` and its speed at `U0` are both nonzero and
       of opposite signs, the station is found by bisecting `[a, b] = [U0 − 5 min, U0]`: while `b − a > 1 ms`, with
       `m = (a + b) / 2`, set `a = m` when the speed at `m` has the sign of the speed at `U0 − 5 min`, else `b = m`
       (a zero speed has neither sign). The station is the final `(a + b) / 2`;
     - the stations of `a.stations` (UT-7.1(a), inside the day);
     - a station within 5 min after the day, found in the same way from `[U1, U1 + 5 min]`.

     The speed and the longitude `λ_P` are those of the position function of step 3 (the chart's settings, with
     `placeGeo(input.place)` as the observer). "5 min" is the float64 expression `5 / 1440` d, `transitSpans.ts`
     `TOUCH_BAND_DAYS`, and "1 ms" is `1 / 86400000` d. In UT-7.1(a)'s unwrapped coordinates,
     `u(λ) = a.startLon + wrap180(λ − a.startLon)`, `u0 = a.startLon` and `u1 = u(a.endLon)`. For each station `s` at
     the birth day, `x_s = u(λ_P(s))`. `wrap180` is `math.ts` `wrap180`. Let `ε = 1e-9`° (`TOUCH_TOLERANCE_DEG`).
     - The upper edge `norm(a.hi)` is touched at the station `s` with the greatest `x_s` (the first in time order on a
       tie) when `x_s ≥ max(u0, u1) − ε`. P arrives there moving direct and leaves retrograde: `s` is a retrograde
       station.
     - The lower edge `norm(a.lo)` is touched at the station `s` with the least `x_s` (the first on a tie) when
       `x_s ≤ min(u0, u1) + ε`. P arrives retrograde and leaves direct: a direct station.
     - Such an edge's time of birth also carries the station: `birth: {start: U0, end: U1, touch: {jdUt: s,
       retrograde}}`, `retrograde` true at the upper edge and false at the lower one. When the two edges collapse to
       one point, that point carries the upper edge's touch, or else the lower edge's.

     These are UT-7.1(a)'s comparisons, by which it takes `lo` and `hi` over `u0`, `u1` and the stations, widened in
     two ways (fix round 5, F10). Fix round 4 compared bit for bit and used only the stations inside the day. Near a
     station SE's longitude carries noise with a standard deviation of 7.5e-12° (the review's second differences at
     0.05-s steps).
     - **The tolerance.** A station seconds from U0 or U1 exceeds P's longitude there by less than that noise. Saturn,
       Tokyo, born 2010-01-14 at an unknown time: its retrograde station 2010-01-13T15:00:03.781Z lies 3.7 s after U0.
       `x_s − u0` is −3.5e-12° in float64 against +1.5e-12° in exact arithmetic, so fix round 4 found no touch. `ε`
       makes the comparison take the station that is the extreme in exact arithmetic. It is over 100 times the noise
       and far below any real difference between a station and an end of the day. A planet is about `|v′|·t²/2` from
       its station longitude a time `t` from the station: for Saturn's least `|v′|`, 1.60e-3 °/d² (§1), that is
       9.6e-9° at 5 min and 2e-4° at half a day.
     - **The band.** A station seconds outside the day leaves P nearly still at U0 or U1. The same noise then decides
       whether the scan sees P's crossing of its edge there and the mirror crossing on the other side of the station
       (F10: Saturn, Kolkata, born 1998-08-15, station 2 s after U1). Outside the band, P's speed at that end is at
       least Saturn's least `|v′|` times 5 min, 5.6e-6 °/d. The noise then moves the scan's crossing at the end by
       1.35e-6 d (0.12 s) per standard deviation, and D11's 1 s is 8.6 of them (§5.2 step 5). The true node's least
       `|v′|`, 1.88e-4 °/d² (§1), is below Saturn's, so this bound does not hold at its slowest stations.

     Under geocentric positions a planet stations at most once at the birth day: its stations are weeks apart. So at
     most one of its edges is touched. The true node can turn twice in a day (the closest pair of its stations in
     1900–2100 lies 145.8 min apart, §1), and then both edges can be touched. Under topocentric positions UT-7.1(a)'s
     stations are those of the topocentric speed. Near a station that speed changes sign up to three times in a day (the
     parallax wobble, §5.3; fix round 5, F11): Saturn at Chennai on 2026-07-27 has three such stations, and Mars at
     Chennai on 2024-12-06 has both edges touched. The comparisons take the extreme station in every case.

### 5.2 Rule

`transitContactsAt(settings, place, bodies, points, startJdUt, endJdUt, opts)` is exported from `transitSpans.ts`.
`transitContacts` calls it with §5.1's points, and the tests call it with any longitude. It takes `points` as a list
of `{point, lon, birth?}`, with `birth = {start, end, touch?}` and `touch = {jdUt, retrograde}`. It refuses with
`INVALID_INPUT` (fix round 3: the label and list rules were applied by the TypeScript twin and not stated here):
- `bodies` as §2.1 does;
- `points` that is not a list;
- an element of `points` that is not an object (`null` included; fix round 4);
- a `point` label other than `'As'` or a graha id of `CANON`. The label names the point in the reply, and a graha's
  label with `birth` names its own point (step 5);
- a `lon` that is not a finite number in `[0, 360)`;
- a `birth` that is present but not an object (`null` included; fix round 4), or whose `start` or `end` is not
  finite, or with `start > end`. `birth` is a closed interval `[start, end]`, not a half-open `Span`. "Present" means
  the key holds a value: in TypeScript a key that is absent or `undefined` is no `birth`;
- a `touch` that is present but not an object, whose `jdUt` is not a finite number in
  `[start − 5 min, end + 5 min]` (`TOUCH_BAND_DAYS`; fix round 5: `[start, end]` before), or whose `retrograde` is not
  a boolean (fix round 4).

Then it applies the window rule of §1 to `[t0, t1)`. A point without `birth` is a plain longitude: step 5's
own-passage rule does not apply to it.

1. **Lookback.** `lo = max(jdUtMin, t0 − 400)`. 400 d is GO5's own constant, `transitSpans.ts`
   `CONTACT_LOOKBACK_DAYS`. Every run lies within its loop's shadow, and the longest shadow, Saturn's 336.5 d (fix
   round 7: this step still printed `loops.py`'s 338 d, which fix round 5 replaced in §5.3), is under 400 d, by 63.5
   d (§5.3 item 4; fix round 4). Fix round 3: it no longer reuses
   `transits.ts` `PASSAGE_EDGE_DAYS`, the G of T §4.2, whose rule is Saturn's exit-to-re-entry gap; a change to G must
   not change GO5's passes.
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
       edge by B on that day is its natal position, wherever the window starts. (A crossing that SE's noise moves
       outside the day ± 1 s is the touch's case below.) Without this rule, a window that starts
       at the chart instant or at U0 lists each graha's arrival at its own edge at U1, nine meaningless contacts.
     - **An edge touched at a station (fix round 4, D12, INV-GO5-6; fix round 5, F10).** At an end of the day with no
       station within 5 min of it, B crosses its edge with its own speed, at least 5.6e-6 °/d for a planet (§5.1 step
       4), and the scan reports that one crossing, within 0.12 s of the end per standard deviation of SE's noise. At a
       station B only touches the edge, its extreme there. The scan compares sampled longitudes with the edge, so it
       reports either a pair of crossings (direct and retrograde) or none, as the grid's phase (and so the window start)
       and SE's noise decide. The noise can place them seconds from the station, outside the day ± 1 s (F10: 3.5 s
       before U0 for Saturn, Kolkata, born 1998-08-16, station 2.2 s after U0). Counted as reported, the pair or its
       absence would shift the pass of every later contact with that edge by 2. So for a point whose `birth` carries a
       `touch` (§5.1 step 4), with B itself transiting, the rule fixes the run instead of the scan:
       - every crossing of that point by B that the scan reports with `T0 − 1 s ≤ jdUt ≤ T1 + 1 s` or with
         `|jdUt − touch.jdUt| ≤ 10 min` is dropped: neither counted nor emitted. "10 min" is the float64 expression
         `10 / 1440` d, `transitSpans.ts` `TOUCH_DROP_DAYS`. It holds SE's noise band about the station (seconds for
         Saturn). For a station up to 5 min outside the day, it also holds the end of the day and that end's mirror
         about the station, where the geometric second crossing lies, with 5 min to spare. Under geocentric positions B
         has no other crossing of that edge in these spans: between two crossings of one level B must station, and B's
         other stations are weeks away for a planet and, in 1900–2100, at least 145.8 min away for the true node (§1);
       - in its place, when `lo ≤ touch.jdUt ≤ t1`, two contacts at `touch.jdUt` are counted in the run, in this
         order, and never emitted: `direct` then `retrograde` when `touch.retrograde` (B arrives at its day's
         greatest longitude and turns back), `retrograde` then `direct` otherwise.

       This is the triple-pass reading. After an upper edge touched at a retrograde station, B's next contact with
       that edge is its return after the direct station, `direct` with pass 3, in every window. A lower edge touched at
       a direct station was crossed `direct` (pass 1) before the retrograde station, so the touch is passes 2 and 3,
       and B's next contact with it starts a new run.
     - Under a known time, the rule covers a window that starts before the chart instant: B passes its own natal
       longitude at the chart instant. A window that starts at the chart instant is the departure's case: the
       departure lies within 1 s after T0 (INV-GO5-4), so both rules drop it.
     - 1 s covers the scan's reporting delay (above: the hold time plus 1 ms, at most 1.0058 ms over F3's 500 cases)
       when B moves at its own point. Outside the station noise band, B cannot come back to its own point within 1 s:
       coming back needs a station. Near a station 1 s is not enough (fix round 5, F10). Under an unknown time the
       touch covers every station of a planet within 5 min of the day. Under a known time the noise band of the
       departure, above, is the accepted case.
     - The rule is a time bound, unlike the departure's (F3), because under an unknown time B is on its point over a
       day, not at one instant. An edge is B's position at U0 or U1 only up to the rounding of UT-7.1(a)'s
       normalisation. An edge at a station in the day or within 5 min of it is touched there, and the scan reports that
       touch as a pair of crossings or not at all (fix round 4; the text said "not crossed", as if the scan never
       reported it). So no place in the scan names these crossings, while the day and the station do.
6. **Order:** by `jdUt`, then the body in `CANON`, then the point (As first, then `CANON`), then `pointLon` ascending.

### 5.3 Pass bounds (why `pass` can exceed 3, request R2)

- **Ma, Me, Ve, Ju, Sa under geocentric positions: at most 3.**
  1. Between two stations the longitude is monotonic, so a level is crossed at most once per motion run.
  2. Consecutive retrograde loops never overlap. Loop k+1's direct-station longitude exceeds loop k's
     retrograde-station longitude, unwrapped, by at least Me 88.8°, Ve 551.7°, Ma 373.9°, Ju 19.9° and Sa 4.67°.
     COMPUTED over every loop 1800–2400 (Me 1 890, Ve 375, Ma 281, Ju 549, Sa 579 loops), §12 `loops.py`.
  3. So a level lies in at most one loop's arc `[λD, λR]`. There it is crossed direct, retrograde, direct (passes 1,
     2, 3); elsewhere it is crossed once (pass 1). Largest loop arc: Ma 19.51°. These are the passes when the
     lookback is not clipped (`t0 − 400 ≥ jdUtMin`). A run already under way at a lookback clipped by `jdUtMin`
     counts from 1 at its first crossing after `jdUtMin` (§5.4, D7), so its pass 1 can be retrograde and its pass 2
     direct (§7.1 item 4 (b)).
  4. Every run lies within its loop's shadow, from the instant the body reaches λD before its retrograde station to the
     instant it reaches λR again after its direct station: a level of `[λD, λR]` is crossed first after the first and
     last before the second. The longest shadow lasts Me 57.3 d, Ve 110.7 d, Ma 214.6 d, Ju 300.1 d and Sa 336.5 d (the
     review's bisection of each crossing, §12 `shadows.py`; fix round 5: `loops.py`'s figures, Me 59 to Sa 338 d, are
     differences of daily samples plus 1 d, up to 2 d high). That is less than the 400-d lookback, so every run with a
     contact in `(t0, t1)` is seen whole whenever `lo = t0 − 400`. Fix round 4: this item gave those shadows as the
     longest runs. A single level's run is shorter, since no level is both λD and λR.
- **Su, Mo, mean nodes: always 1.** They never turn (T §2): every contact of Su and Mo is direct, and every contact of
  a mean node is retrograde.
- **True node: up to 9 observed.** COMPUTED on the 0.25-d grid with SE's speed sign, §12 `truenode.py`:
  - in 2000–2030, 1 581 stations; at 20 000 random levels the runs measured {1: 18 867, 3: 1 025, 5: 99, 7: 8};
  - in 1801–2399, 31 546 stations; the longest run has 9 crossings, and the longest run span is 59.8 d;
  - V-GO5-06 is a run of 7 in 2024.
- **Ma–Sa under topocentric positions.** A natal point within the parallax wobble of a station longitude can be
  crossed more often or in another order. Within ±4 d of a station the wobble |λtopo − λgeo| reaches up to 29.1″
  (Ve); Ma 21.2″, Me 15.1″, Ju 2.0″, Sa 1.1″ (T §3.1). The scan lists one crossing per geocentric monotonic
  sub-interval (T §3.5), so a run of 3 is not guaranteed there. The rule is applied as written.
  - Under an unknown time this includes a graha's own edges near a station (fix round 5, F11). Its edges are then
    extremes of its topocentric longitude, which can lie on the wobble. The scan, split only at geocentric stations,
    reports one crossing of such an edge or none, as the grid's phase decides. So the graha's contacts with its own
    edges and their passes can depend on the window start, and the touch of §5.1 step 4 does not remove this. COMPUTED
    (§12 `irgo-r5/probe.mjs`, `topo.out`): Saturn born at Chennai on 2026-07-26, unknown time, its geocentric station
    2026-07-26T18:57:34Z 27 min after U1. Its topocentric longitude stands above its upper edge 350.519395359 (λ at U1)
    from U1 until 2026-07-26T18:51:57Z. The scan sees that run only from a start whose daily grid has a point inside
    it, as U0 − 10 d + 10 min has (fix round 7): from there GO5 lists that edge as `retrograde` pass 2 on
    2026-07-26T18:51:57Z, and its contact with that edge on 2027-03-15T08:45:27Z is `direct` pass 3. From the 23
    hourly starts U0 − 10 d + k/24, k = 1 … 23, the pass-2 contact is not listed and the 2027-03-15 contact is pass
    1. Under geocentric positions the same chart gives one reply from all 24 (pass 3). Of seven topocentric charts
    near stations of Ma, Me and Sa, four give two replies.
    - Phase 0 itself (k = 0) is decided by SE's noise (fix round 7, IR3 review 1; the review's `topo0.mjs`). Its grid
      point lies 0.28 ms after U1, where the longitude exceeds the edge by 2.8e-13°, so the engine gives the pass-3
      reply there; a start 1 ms earlier puts the grid point 0.72 ms before U1, 7.4e-13° below the edge, and gives the
      pass-1 reply. The oracle twin's U1 falls 0.28 ms on the other side, and its phase 0 gives the pass-1 reply. So
      neither twin pins phase 0: both pin the pass-3 reply at U0 − 10 d + 10 min, where the grid point stands 3.4e-7°
      above the edge, and the pass-1 reply at phase 1 (§7.1 item 4). Fix round 5 printed the pass-3 reply as phase 0's.

`TransitContact.pass` is `number` in `src/shared/types/instruments.ts` and in `IC.md` §4, with R2's comment, and
`INSTRUMENTS.md` (GO5's row) and `INSTRUMENTS-PORT.md:574` name the true node's longer runs: R2 and R4 are applied
(checked in fix round 3).

### 5.4 Edge cases

| Case | Behaviour |
|---|---|
| Unknown time | §5.1 step 4: As refused, two edges per graha (V-GO5-05). A graha's crossings of its own edges on the birth day, `[U0 − 1 s, U1 + 1 s]`, are counted, not listed (§5.2 step 5, D11, INV-GO5-5). An edge that the graha touches at a station in the day or within 5 min of it (fix round 4, D12; fix round 5, F10) has the scan's crossings in that span and within 10 min of the station dropped, and counts the pair at the station instead: direct then retrograde at a retrograde station, retrograde then direct at a direct one, never listed. Under geocentric positions a planet's later passes then do not depend on the window start (INV-GO5-6) |
| Unknown time, topocentric positions (fix round 5, F11) | As above, but a graha's contacts with its own edges near a station, and their passes, can depend on the window start: the edges can lie on the parallax wobble, and the scan reports a crossing there or none as the grid's phase decides (§5.3, Saturn at Chennai, 2026-07-26) |
| A window that starts before the chart instant (known time) | A graha's passage of its own natal longitude at the chart instant, within 1 s, is counted, not listed (§5.2 step 5, D11) |
| Ambiguous or nonexistent local time without `offsetChoice` | `TIME_UNRESOLVED` from the natal chart (V-GO-D-01) |
| Polar birthplace | `As` is the chart's `lagna.lon`. No refusal |
| A point at or near a station longitude (V-GO5-04) | A point just inside the loop is crossed twice within days of the station, passes 1 and 2, then once more after the other station. A point just outside the loop is not crossed near it. A point within about 1e-8° of the station longitude is decided by the slow-bracket bisection (T §3.5): two contacts seconds apart, or none |
| A point on a sign boundary (`P = 30k`) | The contacts equal the ledger's `sign` events at that boundary (INV-GO5-1) |
| A point on a nakṣatra boundary | An ordinary longitude: nakṣatras are not used |
| Retrograde re-entry | The re-entry is pass 2 and the final passage pass 3, when the lookback is not clipped (for a run under way at `jdUtMin`, the next row) |
| A body crossing its own natal longitude (a return) | Listed like any other contact |
| A contact exactly at `t0` | Not emitted, but counted in the run (it lies in `[lo, t1]`). This includes a retrograde body sitting on `P` at `t0`, whose departure the scan reports just after `t0` (§5.2 step 5, F2, F3) |
| Lookback clipped by `jdUtMin` (`t0 − 400 < jdUtMin`: windows starting before `jdUtMin` + 400 d, JD 2378896.548, 1801-02-05T01:09:07Z) | Passes are counted from `jdUtMin`. A run already under way there starts at 1 at its first crossing after `jdUtMin` (§11 D7). That crossing can be retrograde, and the direct return after it is then pass 2: the exception to INV-GO5-2's "pass 2 is retrograde" and to INV-GO5-4's pass 3 (§7.1 item 4 (b)) |
| Ketu as a transiting body | The scan's Ketu (§1): its contacts are Ketu's own longitude crossing P |
| Star-anchored ayanāṃśa (`TRUE_CITRA`, `TRUE_REVATI`, `TRUE_PUSHYA`), with the body slow near a station while the Sun passes the reference star | **Accepted since Port-C ruling C1** (AC §2.2.1; R8, §10). §1's uniqueness bound holds under all three modes, so each station of the scan is single and lies where the body reverses against the stars, wherever the window starts and whatever classifiers are scanned (§2.3, §2.4): the monotonic sub-intervals, the passes and the departure bound of §5.2 step 5 are those of the geometry, as under `LAHIRI`, for the planets and, under either value of `alwaysRetrograde`, for the true node. COMPUTED: the variant sweep of §8.2, whose `TRUE_PUSHYA` patch dumps GO5's contacts of Ju, Sa, Ra and Ke with the Lagna and the nine on 100 cases, has 0 mismatches in every patch (§12 `irgo-c3/var`). Before C1, with SE's deflected ayanāṃśa, a lost, early or spurious station near a passage changed the sub-intervals and the departure bound, so a point within a few arcseconds of the planet's longitude during the passage could be crossed in a different number or order, with other passes, as the window start decided; and GO5's ten arc classifiers could see other stations than GO1's or the ledger's (F4, F5, F6, F8) |

### 5.5 Invariants

- **INV-GO5-1.** For points `P = 30k` (k = 0…11), the contacts of every body over the window equal the ledger's sign
  crossings of that body within 1 ms, and their motions match. COMPUTED bit for bit for the nine grahas over the bench
  chart's 36 months (§12 `gocost.mjs`).
- **INV-GO5-2.** For Ma–Sa under geocentric positions, `pass ≤ 3`, and pass 2 is always retrograde when the lookback is
  not clipped (`t0 − 400 ≥ jdUtMin`). The exception is a run already under way at a lookback clipped by `jdUtMin`
  (windows starting before `jdUtMin` + 400 d, JD 2378896.548, 1801-02-05T01:09:07Z): it counts from 1 at its first
  crossing after `jdUtMin` (§5.4, D7), so its pass 1 can be retrograde and its pass 2 direct (§7.1 item 4 (b)), and its
  passes are still at most 3. For Su, Mo and the mean nodes, `pass = 1`.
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
    the natal point, after the direct station, is direct with pass 3, when the lookback is not clipped (with a run
    under way at a clipped lookback, pass 2: INV-GO5-2's exception, D7).

  The tests cover a chart with Ma, Me, Ju and Sa retrograde at birth (the bench chart).
- **INV-GO5-5 (fix round 2; F7, D11).** For each graha B and each of its own natal points, no contact of B with that
  point is listed within `[T0 − 1 s, T1 + 1 s]`, its time of birth widened by 1 s (§5.2 step 5), wherever the window
  starts. Each such crossing is counted: every other contact has the pass it has when the points are given without
  their time of birth. Tested under an unknown time from the working instant, from U0 and from 10 d before U0, and
  under a known time from 10 d before the chart instant. From the working instant, from U0, and from before the chart
  instant, each of the nine grahas has such a crossing (the review's nine arrivals at U1, F7). An edge touched at a
  station (§5.1 step 4) is the exception to "the pass it has without the time of birth": there the run counts the
  pair at the station, not the scan's crossings, and lists none within 10 min of the station (INV-GO5-6).
- **INV-GO5-6 (fix round 4; D12; fix round 5, F10, F11).** Under an unknown time and geocentric positions, when a
  planet B (Ma–Sa) stations in the birth day or within 5 min of it, B's contacts with its own edges, their motions
  and their passes do not depend on the window start. None is listed within `[U0 − 1 s, U1 + 1 s]` or within 10 min
  of the station. Under topocentric positions this does not hold (§5.3, §5.4). The true node gets the same rule, but
  its slowest stations lie outside §5.1 step 4's bound, so the invariant does not name it. Tested on GO5 of B against
  its own point, over the windows `[U0 − 10 d + k/24, U0 + 400 d)` for k = 0 … 23 (24 hourly grid phases), under the
  default settings. Fix round 4's three births are at Chennai (13.0878° N, 80.2785° E, 6 m, Asia/Kolkata):
  - 2026-06-29, Mercury: its retrograde station at 2026-06-29T17:34:30Z lies in the day, and its upper edge is the
    station longitude. Its next contact with that edge, on 2026-08-07, is `direct` with pass 3 in every window
    (the review's probe found pass 3 in 16 phases and pass 1 in 8 before this rule; `ut_station.mjs`);
  - 2026-07-27, Saturn: its retrograde station at 2026-07-26T18:57:34Z lies in the day (U0 is 2026-07-26T18:30Z).
    The next contacts with its upper edge, the station longitude, and with its lower edge, its longitude at U1, both
    on 2027-03-15, are `direct` with pass 3 in every window (before: the upper edge's was pass 1 in 16 phases);
  - 2026-07-24, Mercury: its direct station at 2026-07-23T22:58:44Z lies in the day (U0 is 2026-07-23T18:30Z), and
    its lower edge is the station longitude, its upper edge its longitude at U1. The touch is passes 2 and 3 of the
    lower edge's run, so its next contact, on 2027-07-26, is `direct` with pass 1, as is the upper edge's. Here the
    later passes were already the same in every window before this rule; the case pins the lower edge's touch.

  Fix round 5 adds four births of Saturn whose station lies within seconds of U0 or U1, where SE's noise decided the
  replies before the band and the tolerance of §5.1 step 4 (F10):
  - Tokyo (35.6895° N, 139.6917° E, 0 m, Asia/Tokyo), 2010-01-14: the retrograde station 2010-01-13T15:00:03.781Z lies
    3.7 s after U0, and its longitude falls 3.5e-12° below λ(U0) in float64. The upper edge carries the touch, and its
    next contact, on 2010-09-05, is `direct` with pass 3 (before: no touch, and pass 1 in 23 phases of 24);
  - Kolkata (22.5726° N, 88.3639° E, 0 m, Asia/Kolkata), 1998-08-15: the retrograde station 1998-08-15T18:30:02Z lies
    2 s after U1, in the band. The upper edge, λ(U1), carries it, and its next contact, on 1999-04-02, is `direct`
    with pass 3 (before: pass 3 in 16 phases and pass 1 in 8);
  - Greenwich (51.4779° N, 0°, 0 m), `timeMode: 'fixedOffset'`, 302.769167 min, 2026-07-26: U1 is
    2026-07-26T18:57:13.953Z, 20 s before the station 2026-07-26T18:57:33.85Z. The upper edge, λ(U1), carries the
    station, and its next contact, on 2027-03-15, is `direct` with pass 3 (before: the arrival at U1 was listed 1–2 s
    after it in 19 phases of 24, in 5 distinct replies);
  - Greenwich, `fixedOffset` 302.1025 min, 2026-07-27: U0 is 2026-07-26T18:57:53.953Z, 20 s after the station, which
    lies in the band before the day. The upper edge, λ(U0), carries it, and its next contact, on 2027-03-15, is
    `direct` with pass 3 (before: the departure at U0 was listed as `retrograde` pass 2 about 2 s before U0 in 10
    phases of 24, in 10 distinct replies).

  In each case the touched edge's point carries the station (§5.1 step 4), every window lists the same contacts
  with the same passes, and no contact of B with either edge is listed within `[U0 − 1 s, U1 + 1 s]` or within 10 min
  of the station (COMPUTED in the engine, §12 `irgo-r4/ut_touch.mjs` and `irgo-r5/probe.mjs`; without the touch,
  `ut_notouch.mjs` reproduces the review's split for Mercury and Saturn at Chennai, and the windows give more than
  one reply for each of fix round 5's births).

---

## 6. External vectors

The fixture is `test/fixtures/external/IR-GO.json`, written from this section with each vector's source and
provenance. Unless a row says otherwise, settings are the defaults: Lahiri, mean nodes, `alwaysRetrograde: true`,
geocentric. "Any place" means the reply does not depend on the place (GO1, GO2). TT values convert to UT with the
engine's ΔT (SE 2.10.04), 69.05 to 69.14 s in 2026 (pyswisseph 2.10.03: 68.80 to 68.90 s; §12
`irgo-c5/dt_engine.mjs`). "IST date" means the UT instant + 5 h 30 min falls on that civil date.

### 6.1 GO1

| Id | Request | Expected | Tolerance | Provenance |
|---|---|---|---|---|
| V-GO1-01 | Sa, window [2022-01-01T00:00Z, 2024-01-01T00:00Z) (JD 2459580.5 … 2460310.5) | signs: Cp `[t0, 2022-04-29T02:24Z)` open→direct; Aq `[…, 2022-07-12T09:17Z)` direct→retrograde; Cp `[…, 2023-01-17T12:34Z)` retrograde→direct; Aq `[…, t1)` direct→open. vakra: `[2022-06-04T21:01Z, 2022-10-23T04:09Z)`, `[2023-06-17T16:19Z, 2023-11-04T07:47Z)` | ±3 min | published (VAYA-SA-SIGN, VAYA-SA-STATION) |
| V-GO1-02 | Ra, Ke, window [2025-01-01T00:00Z, 2026-01-01T00:00Z), `alwaysRetrograde` true and false | Ra: Pi `[t0, 2025-05-18T14:04Z)` open→retrograde, Aq `[…, t1)` retrograde→open. Ke: Vi and Le with the same ends. vakra `[[t0, t1)]` for both, under both settings | ±3 min | published (VAYA-RA-2025, VAYA-KE-2025; the mean node identified by fit, IR-SKY V-GO4-16) |
| V-GO1-03 | Me, window [2026-06-20T00:00Z, 2026-08-10T00:00Z) | signs: Ge `[t0, D1)` open→direct; Cn `[D1, R2)` direct→retrograde; Ge `[R2, D3)` retrograde→direct; Cn `[D3, t1)` direct→open. D1 = 2026-06-22T10:01:49.7 TT, R2 = 2026-07-07T05:17:29.7 TT, D3 = 2026-08-05T14:25:25.3 TT. vakra `[2026-06-29T17:35:38.7 TT, 2026-07-23T22:59:53.2 TT)` | crossings 10 s, stations 60 s | derived from published (PAC-NL26 via E13a's PAC-ME-LOOP-90: an 8-point Lagrange interpolant of the printed 0h TT longitudes, roots by bisection; §12 `pac_contacts.py` reproduces the three crossings to 0.1 s) |
| V-GO1-03b | Me, window [2026-07-01T00:00Z, 2026-08-10T00:00Z) | Cn `[t0, R2)` open→retrograde; Ge `[R2, D3)`; Cn `[D3, t1)`. vakra `[t0, 2026-07-23T22:59:53.2 TT)`, because the initial state is retrograde | as V-GO1-03 | derived from published (PAC-ME-LOOP-90-CUT) |
| V-GO1-04 | Ju, Sa, `core.ayanamsa.mode = 'TRUE_PUSHYA'`, window [2027-01-01T00:00 IST, 2029-01-01T00:00 IST) = [2026-12-31T18:30Z, 2028-12-31T18:30Z) (JD 2461406.2708333 … 2462137.2708333) | Ju: Le open→retrograde, Cn, Le, Vi, Le, Vi, Li →open, with span ends on the IST dates a1 2027-02-03 (retrograde), a2 2027-06-19, a3 2027-11-18, a4 2028-03-08 (retrograde), a5 2028-07-17, a6 2028-12-18. Sa: Pi open→direct, Ar, Pi, Ar →open, with ends b1 2027-05-23, b2 2027-11-03 (retrograde), b3 2028-02-11 | the IST date of each end | published (TEMPORA Table A: each crossing's date, which the page makes the last date of the earlier row) |

V-GO1-04 notes. COMPUTED `TRUE_PUSHYA` instants under Port-C ruling C1 (AC §2.2.1: the ayanāṃśa without the Sun's
light deflection of δ Cnc), for information only. pyswisseph alone, AC §2.2.1 (2)–(4) with SIDM 29, bisection to 1 ms
(§12 `irgo-c3/ingress_c1.py`). Fix round 6 recomputed them: until then they were SE's `SEFLG_SIDEREAL` instants (§12
`ingress.py`), whose ayanāṃśa carries the deflection, and C1 moves them by −5.1 s to +0.5 s (SE's column):

| End | Instant (C1) | SE `SEFLG_SIDEREAL` before C1 |
|---|---|---|
| a1 | 2027-02-02T21:28:18Z | 2027-02-02T21:28:18Z |
| a2 | 2027-06-19T05:17:09Z | 2027-06-19T05:17:10Z |
| a3 | 2027-11-18T10:03:39Z | 2027-11-18T10:03:38Z |
| a4 | 2028-03-08T12:22:17Z | 2028-03-08T12:22:16Z |
| a5 | 2028-07-17T09:24:14Z | 2028-07-17T09:24:19Z |
| a6 | 2028-12-18T02:43:18Z | 2028-12-18T02:43:18Z |
| b1 | 2027-05-22T23:48:59Z | 2027-05-22T23:49:01Z |
| b2 | 2027-11-03T17:21:22Z | 2027-11-03T17:21:23Z |
| b3 | 2028-02-10T22:59:15Z | 2028-02-10T22:59:15Z |

The engine's ends lie 0.4 to 0.6 s before these (§12 `irgo-c3/vgo104.mjs`): its ΔT (SE 2.10.04) exceeds
pyswisseph 2.10.03's by 0.35 to 0.58 s over the window (`irgo-c3/dt.mjs`). All nine IST dates are unchanged.

The test asserts these instants and the `vakra` spans below within 2 s (fix round 7, IR3 review 1; 60 s before).
2 s holds the ΔT difference, the rounding to the second (0.5 s) and Saturn's station noise (T §3.5); the engine lies
within 0.96 s of every printed instant (`irgo-c3/vgo104.out`). At 60 s the check told C1's instants from SE's
deflected ones only at Saturn's station of 2027-08-09 (+100 s); at 2 s it also tells them apart at a5 (−5.1 s) and at
Saturn's station of 2028-08-22 (+13 s). The fixture names them `computed` and the page-minus-instant minutes
`pageMinusComputedMinutes` (fix round 7: `pageMinusSeMinutes`, from before C1).

- **Minutes.** The page prints each crossing to the minute, IST: a1 04:22, a2 11:09, a3 14:59, a4 19:13, a5 15:18,
  a6 07:02, b1 05:29, b2 23:32, b3 02:00. The page's minus the C1 instant's, rounded to the minute: a1 +84, a2 +22,
  a3 −35, a4 +81, a5 +24, a6 −71, b1 +10, b2 +41, b3 −149 min, the same as against SE's instants before C1. So only
  the date is asserted. (Fix round 1: this list
  was in time order without labels, which read wrongly against the table above.)
- **The page's anchor (fix round 2).** The page names its method as the Swiss Ephemeris with True Pushya, but its
  minutes do not come from SE's SIDM 29. COMPUTED (§12 `tempora_anchor.py`): the planet's longitude at each printed
  minute, minus the boundary crossed, in arcseconds:

  | Anchor (δ Cnc at 106°) | a1 | a2 | a3 | a4 | a5 | a6 | b1 | b2 | b3 | Spread |
  |---|---|---|---|---|---|---|---|---|---|---|
  | SE SIDM 29 (the star's apparent place) | −27.1 | +8.9 | −12.8 | −26.1 | +9.3 | −26.0 | +2.7 | −7.5 | −30.4 | 39.7″ |
  | the star without light deflection (`SEFLG_NOGDEFL`) | −27.1 | +8.9 | −12.8 | −26.1 | +9.3 | −26.0 | +2.7 | −7.5 | −30.4 | 39.7″ |
  | the star without annual aberration (`SEFLG_NOABERR`, with or without `SEFLG_NOGDEFL`) | −6.4 | −6.2 | −6.6 | −10.0 | −10.3 | −10.6 | −4.9 | −6.5 | −10.1 | 5.7″ |
  | the star's mean place of date (`SEFLG_NOABERR \| SEFLG_NOGDEFL \| SEFLG_NONUT`), the planet's true longitude of date (fix round 3) | +5.7 | +6.0 | +6.0 | +5.7 | +6.1 | +6.0 | +6.1 | +5.9 | +6.0 | 0.4″ |

  A printed minute is uncertain by 30 s, at most 0.23″ of longitude here, so it cannot explain a spread of 39.7″.
  Fix round 2 found that the page's minutes follow δ Cnc without its annual aberration (±20″ over a year), with a
  smooth further offset of about −6″ in 2027 and −10″ in 2028. Fix round 3: that offset is the nutation in longitude
  (Δψ, +11.0″ to +16.6″ at these nine instants). The page's minutes fit, to 0.4″, the planet's true longitude of date
  (SE's apparent tropical longitude, nutation included) referred to δ Cnc's mean place of date, without annual
  aberration, light deflection or nutation, at 106°, plus a constant of 5.95″ that this fit does not explain. With
  that constant taken out, each printed minute lies 0.2 to 0.8 min after the anchor's own crossing (a1 … b3: +0.7,
  +0.2, +0.2, +0.8, +0.3, +0.2, +0.6, +0.4, +0.5 min; §12 `tempora_anchor3.py`). So the page's ayanāṃśa is the
  star's mean one, without nutation, subtracted from a longitude with nutation. All nine crossing dates agree under SE
  SIDM 29 and under that fitted anchor, so the date-only assertion stands. The vector checks TEMPORA's dates, not SE
  SIDM 29's minutes. R8's second question asked AC about the star's annual aberration and nutation together. C1
  ruled it: they stay, and the +6″ is recorded, not fitted (AC §2.2.1). The app's anchor since C1 is the table's
  second row, the star without the deflection; at these nine minutes it equals the first to the 0.1″ printed.
- **Margin.** The smallest margin of a C1 instant to an IST midnight is 68.6 min (b2, 22:51:22 IST).
- **vakra** (COMPUTED under C1, not on the page; `ingress_c1.py`):
  - Ju: `[t0, 2027-04-13T02:00:04Z)`, `[2028-01-12T08:03:51Z, 2028-05-13T19:42:58Z)`;
  - Sa: `[2027-08-09T17:13:08Z, 2027-12-24T04:21:58Z)`, `[2028-08-22T21:46:23Z, t1)`.

  C1 moves Saturn's retrograde station of 2027-08-09 by +100.2 s against SE's `SEFLG_SIDEREAL` instant
  (17:11:27.558Z), and the second, of 2028-08-22, by +13.1 s; the other stations by under 1 s. Both lie after the
  Sun's passage of δ Cnc, 8 and 21 days after it, where the deflection term of SE's ayanāṃśa still changes by
  2.01e-6 and 2.77e-7 °/d. Divided by Saturn's `|v′|` there, 1.74e-3 and 1.78e-3 °/d², that is 100.1 s and 13.5 s
  (§12 `irgo-c3/shift.py`).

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
LOVA gives its periods as signs that Jupiter and Saturn hold jointly, valid for any ascendant (§0). The vector reads
them as bhāvas from the reference chart's Cancer Lagna, so x = 1 … 12 are Cn … Ge (fix round 3: the spec said LOVA
counts from a Cancer Lagna, which the article does not).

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

LOVA prints five periods. Each printed date is asserted against the matching span end: its UT date and its IST date are
each within one civil day of the printed date. LOVA prints the split at each of Saturn's retrograde re-entries, as the
rule gives it.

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
- **Instrument-states `unknownTime`** (the reference input with `timeKnown: false`). The Moon runs from Cn 106.46° to
  Cn 118.38° over the birth date, and Venus stays in Le. COMPUTED: their signs are not listed in `indeterminate`.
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
| V-GO5-01 | Sa, P = 344°, window [2026-01-01T00:00Z, 2027-01-01T00:00Z) | (D, 1) 2026-04-23T00:16:21.3 TT; (R, 2) 2026-11-22T13:59:27.7 TT; (D, 3) 2026-12-29T07:39:44.8 TT | 210 s, 740 s, 730 s (speeds 0.1174, −0.0325, 0.0331 °/d) | derived from published (PAC-NL26). The PAC interpolant's stations are R 2026-07-26T18:59:11.2 TT at 350.519223° and D 2026-12-11T00:32:31.8 TT at 343.695008° (as PAC-SA-2026). 343.695008 < 344 < 350.519223 gives three crossings. In the lookback (from 2024-11-27) Saturn stays below 344°: its 2025 loop turns at 337.71° (R 2025-07-13, COMPUTED). So the run starts at 1. SE − PAC: +35, −157, +146 s (informational) |
| V-GO5-02 | Me, P = 90°, window [2026-06-20T00:00Z, 2026-08-10T00:00Z) | (D, 1) 2026-06-22T10:01:49.7 TT; (R, 2) 2026-07-07T05:17:29.7 TT; (D, 3) 2026-08-05T14:25:25.3 TT | 10 s (as E13a) | derived from published (PAC-ME-LOOP-90). The lookback holds Mercury's direct crossing of 90° on 2025-06-22T15:58:46Z (COMPUTED). It has the same motion as pass 1, so the run restarts at 1 |
| V-GO5-03 | Sa, P = 0°, window [2027-01-01T00:00Z, 2029-01-01T00:00Z) | (D, 1) on IST date 2027-06-03; (R, 2) 2027-10-20T01:43Z; (D, 3) 2028-02-23T13:54Z; nothing more in the window | pass 1: IST date; 2 and 3: ±3 min | published (DRIK-SA-SIGN-DATES for pass 1, whose minute is not asserted; VAYA-SA-SIGN for 2 and 3). SE: 2027-06-02T23:58:14Z (05:28 IST), 01:42:08Z, 13:53:56Z |
| V-GO5-04 | Sa, P = 350.50° and P = 350.53°, window [2026-01-01T00:00Z, 2027-01-01T00:00Z) | 350.50°: (D, 1) 2026-07-22T01:00:23.0 TT and (R, 2) 2026-07-31T13:04:39.3 TT, about 4.7 d each side of the R station. 350.53°: no contact | 3 000 s (0.0081 °/d) | derived from published (PAC-NL26). 350.53° lies 38.8″ above the station longitude 350.519223°, far beyond PAC's agreement with SE. SE − PAC: +600 s, −639 s. Pass 3 at 350.50° falls on 2027-03-15 (SE), outside the window and the table |
| V-GO5-05 | instrument-states `unknownTime`; Ju; `natalPoints: ['Mo']`; window [1990-06-01T00:00Z, 1992-01-01T00:00Z) (JD 2448043.5 … 2448622.5) | points: `norm(arcs.Mo.lo)` = 106.469847° and `norm(arcs.Mo.hi)` = 118.385321°, the Moon at the chart's own U0 = JD 2447030.2708280645 (1987-08-22T18:29:59.544, UT1: UT1 − UTC = −0.456 s) and U1 = JD 2447031.2708280482 (COMPUTED; the test reads the chart's edges and holds them to these within 1e-6°). Contacts in order: (Mo@106.46, D, 1) 1990-10-13T21:18:13.7Z; (Mo@106.46, R, 2) 1991-01-16T16:11:19.6Z; (Mo@106.46, D, 3) 1991-06-08T10:11:54.6Z; (Mo@118.38, D, 1) 1991-08-07T00:42:56.7Z. Jupiter's stations: R 1990-11-30T04:40:40Z at 109.862°, D 1991-03-30T13:15:42Z at 99.810°, so the lower edge lies in the loop and the upper one above it. Jupiter's next loop opens inside the window, R 1991-12-30T21:10:15Z at 140.879°, far above both edges. `natalPoints: ['As']` is `INVALID_INPUT`. Fix round 3: the values printed before were read at U0 and U1 as UTC instants, 18:30:00Z: edges 106.469910° and 118.385384°, 6.3e-5° higher, and contacts 1990-10-13T21:18:54Z, 1991-01-16T16:10:37Z, 1991-06-08T10:12:27Z and 1991-08-07T00:43:22Z, 25 to 43 s from these | 60 s | derived (COMPUTED SE inputs: the oracle twin's pyswisseph bisection and the engine agree to the 0.1 s printed; §12 `contacts_se.py`, `v5.mjs`) |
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
     `TRUE_PUSHYA` only the polar window meets passages of δ Cnc with a slow planet, Jupiter 1995 and Saturn 1997.
     Since C1 it lists the planets' stations against the stars there (§2.4 INV-GO1-1), and INV-GO1-4's windows test
     both passages.
   - `vakra`: `[]` for Su and Mo; `[[t0, t1)]` for the nodes under `alwaysRetrograde` and for mean nodes under either
     value; otherwise the ledger's stations.
   - Every sign crossing of the mean nodes is `'retrograde'`, and every crossing of Su and Mo `'direct'` (R7).
   - INV-GO1-4 at the eight passages of δ Cnc (§2.4), under LAHIRI and under `TRUE_PUSHYA`, with INV-GO1-1 at each of
     its windows; at the two passages of Spica under `TRUE_CITRA`; and at Saturn 1918-04-09 under `TRUE_REVATI` (fix
     round 2). In each window the stations within 1.5 d of the passage are checked both ways against the table of
     §2.4 (fix round 3), each within 2 s of the column of the window's mode, its TT converted with the engine's ΔT
     (fix round 7).
   - INV-GO1-5 (fix round 3): the true node, not always retrograde, at 2027-08-01 under LAHIRI and `TRUE_PUSHYA` and
     at 1986-04-09 under LAHIRI and `TRUE_REVATI`.
   - The eleven `TRUE_PUSHYA` and `TRUE_REVATI` cases that failed before Port-C ruling C1 (R11) pass since it, with
     fix round 7's 2-s check (R8's acceptance (a) and (e)).
   - V-GO1-04's COMPUTED instants (item 5) are C1's (§6.1, fix round 6), within 2 s (fix round 7).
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
     point is direct with pass 3: the departure was pass 2. Fix round 4: the same request with the points as plain
     longitudes, without their time of birth, so that only the departure rule (D9) can drop the departure, lists
     nothing within 1 s after `t0` and equals the reply with them. Without that request, a TypeScript twin with D9
     deleted passed every test, since D11 dropped the same crossing (the review's mutation run).
   - Each run alternates, and pass 1 opens it.
   - The order of §5.2 step 6.
   - The unknown-time points of §5.1 with their time of birth, and the As refusal with its exact message. The refusals
     of §5.2's first paragraph: a non-list `points`, an element that is not an object, a label outside As and
     `CANON`, a longitude outside `[0, 360)`, a time of birth that is `null`, not an object or not a finite closed
     interval, and a touch that is not a station within 5 min of the time of birth (fix round 5: a touch 1e-6 d before
     `start` or 1.44 min after `end` is accepted, one 14.4 min outside is refused). The lookback constant is 400 d,
     the band 5 min and the drop margin 10 min.
   - The lookback clipped by `jdUtMin` (§5.2 step 1, §5.4, D7; fix after Port-C review 1, which found that the case
     before it had no contact in its clipped lookback, so that it could not tell a clipped lookback from none).
     Derived from the scan, Saturn under the default settings: at `jdUtMin` (JD 2378496.548) it is retrograde at
     107.73°, and it stations direct at `jdUtMin` + 93.5 d (102.26°), retrograde at + 338.1 d (122.95°) and direct at
     + 472.9 d (116.04°), each a station of the scan from `jdUtMin`. (a) A run inside the clipped lookback: 120° lies
     in the loop of + 338.1 d and above 107.73°, so Saturn crosses it only in that loop, direct at + 279.7 d, retrograde
     at + 398.8 d and direct at + 543.1 d. From `t0 = jdUtMin + 300` (`lo = jdUtMin`, since `t0 − 400 < jdUtMin`) the
     first crossing lies in the clipped lookback, so GO5 lists the retrograde contact with pass 2 and the direct one
     with pass 3; the scan from `t0` alone begins with the retrograde crossing, which a twin without the lookback would
     number 1. (b) A run under way at `jdUtMin`: 105° lies between 102.26° and 107.73°, so Saturn, retrograde at
     `jdUtMin` above it, crossed it direct before `jdUtMin`, outside the ephemeris. After `jdUtMin` it crosses it
     retrograde at + 35.0 d and direct at + 150.5 d. From `t0 = jdUtMin + 10` GO5 lists the retrograde contact with
     pass 1 and the direct one with pass 2: the run counts from 1 at its first crossing after `jdUtMin`. From `t0 =
     jdUtMin + 100` it lists the direct contact with pass 2, the retrograde crossing in the clipped lookback being
     pass 1. Geometrically these are passes 2 and 3 of a run whose pass 1 lies before `jdUtMin`: this is the
     exception to INV-GO5-2 that D7 names (fix after Port-C review 2). Each listed contact is the scan's crossing at
     the same instant, and the precondition of each case (the stations, Saturn's state at `jdUtMin`, the crossings
     before and after `t0`) is checked on the scan, each scan's instants within 0.1 d of the days above.
   - INV-GO5-5 (fix round 2): the cases of §5.5, each against the same reply with the points given without their
     time of birth.
   - INV-GO5-6 (fix round 4; fix round 5): the seven charts of §5.5 over the 24 hourly window starts. In each, the
     touched edge's point carries the station, within 2 s of §5.5's instant (SE's speed changes sign back and forth
     for up to 1.5 s about a slow planet's station, T §3.5, so two bisections can differ by that much); every window
     lists the same contacts with the same motions and passes, each instant within 1 ms of the first window's (the
     grid's phase moves a refined crossing within the scan's 1 ms); none lies in `[U0 − 1 s, U1 + 1 s]` or within 10
     min of the station; the first contact with the touched edge after the day has the motion, pass and UTC date of
     §5.5. Without the touch, the windows give two replies that differ in contacts, motions or passes at every
     retrograde station and one at the direct station, which shows that the cases reach the noise band.
   - In the same cases the other edge, which carries no touch (fix round 7, IR3 review 1): each window's reply holds
     contacts with both edges, so "every window lists the same contacts" covers the other edge's too, and the test
     says so per edge; and where §5.5 names the other edge's first contact after the day (Saturn, Chennai,
     2026-07-27: the lower edge, `direct` pass 3 on 2027-03-15; Mercury, Chennai, 2026-07-24: the upper edge, `direct`
     pass 1 on 2027-07-26), its motion, pass and UTC date, as the oracle twin asserts them.
   - Topocentric positions under an unknown time (fix round 5, F11): §5.3's Saturn at Chennai, 2026-07-26. From
     phase 0 + 10 min (U0 − 10 d + 10 min; fix round 7: phase 0's reply is decided by SE's noise, §5.3) the upper
     edge's 2027-03-15 contact is `direct` pass 3 after a listed `retrograde` pass 2 on 2026-07-26; from phase 1 it is
     pass 1 with no pass 2 listed. Under geocentric positions phases 0 and 1 give the same reply, with pass 3, and so
     does phase 0 + 10 min. Phase 0's topocentric reply is not asserted in either twin. This pins the exception: it
     fails when a change makes the topocentric replies agree, and §5.3 is then revised.
   - The station noise band of §5.2 step 5 (fix round 2): Saturn's natal point for births at 18:57:30, 18:57:00 and
     18:50:00 UT on 2026-07-26, Greenwich, Lahiri, before its station at 18:57:33.85 (located within 2 s). From 18:57:30
     no return is listed; from the other two the return is listed, retrograde with pass 2, at the mirror of the birth
     instant about the station within 2 s. Pass 3 falls on 2027-03-15T08:43:01.7Z within 60 s in each case.
5. **External.** V-GO1-01 … V-GO5-06 and V-GO-D-01 … 03, from the fixture.
   - V-GO1-04 also checks its COMPUTED instants within 2 s (fix round 7; 60 s before) and the labelled minute
     differences of §6.1 against the page's printed minutes.
   - V-GO3-02 asserts each of LOVA's printed dates and its two gaps (§6.3).
   - Each vector's provenance is one of the classes at the head of this file.
   - A TT value is compared after subtracting the engine's ΔT.
   - An IST-date vector compares the civil date of `jdUt + 5.5/24`.
6. **Errors and cancellation.**
   - Each row of §2.1, §3.2, §4.2 and §5.1, for the four entries.
   - The order of the checks (§2.1, fix round 4): for each entry, and for `transitContactsAt`, a request with an
     invalid field and a window over 120 years is `INVALID_INPUT`, while the window alone is `DATE_OUT_OF_RANGE`.
   - Through main's handler (`src/main/handlers/engine.ts`, the IC validator first), a window past the range is
     `INVALID_INPUT` at `request.startJdUt` or `request.endJdUt`. A valid request answers `ok: true` with the engine's
     value.
   - An aborted signal gives `CANCELLED`.
7. **Dump** (`test/engine/transitSpans.dump.test.ts`).
   - §8.1's keys, in order at every level, on five cases (J2000 Ujjain, a southern case, a polar case, topocentric
     with true nodes, and `TRUE_PUSHYA`).
   - `contacts` in §8.1's dump order (D10).
   - R0091 (F3): Ketu's departure, 1.006 ms after `t0`, is not listed; and (fix round 4) GO5 of Ketu against its natal
     longitude as a plain point, by D9 alone, lists nothing within 1 s after `t0` and gives the dump's Ketu contacts.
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
  (the latter failing until R8, and passing since C1).
- fix round 2 (R10): the passages of Mars 2033 and Mercury 2065 in INV-GO1-4, with INV-GO1-1 at its windows; the
  Spica passages under `TRUE_CITRA` and Saturn 1918 under `TRUE_REVATI`; §5.2 step 5's own passage at birth (D11) and
  INV-GO5-5; V-GO5-06's new instants.
- fix round 3 (R12): Jupiter 1995 in INV-GO1-4; the two-sided station check of §2.4 against its table, within 30 min,
  at every passage; INV-GO1-5's two true-node passages; the refusals of §5.2's first paragraph; V-GO5-05's values at
  the chart's own U0 and U1.
- fix round 4 (R14): an edge touched at a station (§5.1 step 4, §5.2 step 5, D12) and INV-GO5-6 on its three
  charts; the refusals of a `touch`; the order of the checks of §2.1 in its four entries, with one doubly invalid
  request each.
- fix round 5 (R16): the band and the tolerance of §5.1 step 4, the drop within 10 min of the touch of §5.2 step 5,
  the touch refusal at 5 min, INV-GO5-6 on fix round 5's four births, and §7.1 item 4's topocentric case.
- fix round 6 (R17, Port-C ruling C1): V-GO1-04's COMPUTED instants and vakra spans as §6.1 now prints them (C1's,
  within 1 s; the smallest margin to an IST midnight still 69 min at b2, 22:51 IST).
- fix round 7 (R18, IR3 review 1): INV-GO1-4's and INV-GO1-5's station check against the column of the window's mode,
  within 2 s (§2.4: the reversal of the C1 longitude under a star-anchored mode, the zero of SE's sidereal speed under
  `LAHIRI`, each from its TT JD), with the table's new first column; §5.3's topocentric case pinned at phase 0 + 10
  min and phase 1, not at phase 0. Applied by the oracle twin (green-up, 2026-12-13): the file passes 50 of 50.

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

  Acceptance: 0 mismatches in every patch. Met since Port-C ruling C1 (R8's acceptance (b)): 600 cases (100, seed
  4242, × 6 patches), 0 mismatches and no nulls in either twin; R0044#p5 now lists Jupiter's 3 retrograde spans in
  both, the second ending at JD 2484634.6861 (§12 `irgo-c3/var`). Before C1 the case failed (F4).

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
  the oracle. Port-C ruling C55 (`docs/plan/SCOPE.md`) decides the outcome: the lead's quiet run decides, and a line
  that misses its budget there is named a slow series under R-R, with its figure. No budget changes. No exception is
  proposed before that run.
- **The lead's quiet bench (2026-12-14; Port-C ruling C88).** `npm run bench:host` at load average 2.5 to 3.6 on 11
  cores, under the default settings (`LAHIRI`, geocentric positions, mean nodes), gave host p95 4.38, 259.0, 2.00,
  16.1 and 24.0 ms for lines 10 to 14, each within its budget (§12 `bench-1214/bench.log`). C88 settles C55 on these
  figures: no slow series is named. GO5 under topocentric positions and under an unknown time is measured at the
  final gate. The bench timed no line under another setting; §9.3 gives those rows, and R13 and R19 their state.
- **Under the star-anchored modes** (fix rounds 7 and 8, IR3 reviews 1 and 2; fixes after Port-C reviews 1 and 2 and
  after the fourth wave's review). The figures above are `LAHIRI`'s. Under `TRUE_CITRA`, `TRUE_REVATI` and
  `TRUE_PUSHYA`, which C1 accepts (§10 R8), AC's memo of the ayanāṃśa by instant (R21) has landed and changes no
  value. With it, a first request (the memo empty) of lines 10 to 14 and line 2 costs about 1.4 to 2.8 times its
  `LAHIRI` figure in process, line 11 1.83 to 1.94 times (§9.3). The memo outlives the request, so the same request
  sent again costs about 0.8 times `LAHIRI`'s. Before R21 landed, with the one-slot memo, these lines cost 1.5 to 3.0
  times. §9.3 gives the figures and the cause. R19 asks the lead to time a first request on a quiet machine, with the
  memo emptied before each round. C55 rules R19: AC first takes R23 (3), so that the memo is not cleared partway
  through a request, and then the quiet run decides. AC took R23 (3) in C1 wave 3 (2026-12-13; §9.3 "R23 (3) as
  landed"). The lead's quiet bench of 2026-12-14 (C88, above) ran the default settings only and timed no line under
  these modes, so R19's run has not been made. Scaled from that bench's line-11 figure (host p95 259.0 ms) by 1.83 to
  1.94, a first request of line 11 under these modes is about 474 to 502 ms against 500 ms. This replaces the
  expectation scaled from the review's low-load in-process figure (269.4 ms at load 2 to 3.5, §9.3): about 490 to
  520 ms, and 610 to 750 ms with the one-slot memo. Neither is a judged figure. IR-GO asks the lead whether the final
  gate's bench times a first request of line 11 under these modes (R19).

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
  | the lead's quiet bench, 2026-12-14 (§12 `bench-1214/bench.log`; C88) | 2.5, 3.3, 4.6 (3.6 at the end) | 85.6 ms | 94.1 ms | 84.1 / 92.4 ms |

  The fix-round run used the shared e2e build cache's build `eddc52c241937fc8` (2026-12-11 11:48), because the tree
  did not build at the time (a missing export in another package's renderer files). The engine files that line 2
  runs, `transits.ts` (08:35), `chart.ts` and `ephemeris.ts` (2026-12-10), are older than that build. The same run
  measured lines 10–14 at host p95 4.39, 266.1, 2.06, 14.3 and 22.4 ms, each within its budget.
- **Expectation, now measured.** Line 2 fits ≤ 150 ms on host B at a load within the core count (p95 91.7 ms), and
  misses at about 3.5 times the core count (p95 355.8 ms). The lead's quiet bench of 2026-12-14 gives p95 94.1 ms
  under the default settings, and C88 names no slow series.
- **Under other settings the app offers** (fix round 3; the review's in-process probe at load 2–3.5 on 11 cores, §12
  `irgo-rev3/probe/ledger36.mjs`): median 92.7 ms under the defaults, 136.3 ms with true nodes and 659.5 ms under
  topocentric positions. Topocentric positions cost 4.5 times a geocentric evaluation, and Ma–Sa lose the coarse pass
  (T §3.2), so no remedy in the scan closes that miss, and IR-GO changes nothing in `transits.ts`. IR-GO asked the
  orchestrator for a named exception for line 2 under topocentric positions (R13), as ruling 7 gave the 80-year
  ledger. C55 rules it: the lead's quiet run decides, and if line 2 misses 150 ms there it is named a slow series
  under R-R. These are in-process figures under load, not the judged host run; the lead re-measures them. The judged
  run is S14's (§5.4), at a load within the core count as IC §14 asks. The quiet bench of 2026-12-14 (C88) timed line 2
  under the default settings only. Scaled from its 94.1 ms by these ratios (1.47 with true nodes, 7.11 under
  topocentric positions), line 2 is about 138 ms with true nodes and about 670 ms under topocentric positions. IR-GO
  asks the lead whether the final gate's bench times them (R13).
- **Under the star-anchored modes** (fix rounds 7 and 8, IR3 reviews 1 and 2; fixes after Port-C reviews 1 and 2;
  §9.3): with R21's memo, which has landed, a first request of line 2 under `TRUE_PUSHYA` (the memo empty) costs 2.05
  times `LAHIRI`'s in the same process in both runs (fix round 8's `Map` for one request: 1.89 to 2.05 times), so
  about 190 ms scaled from 92.7 ms (175 to 190 ms by the `Map`), against 150 ms: a miss is expected. The same request
  sent again costs about 0.8 times `LAHIRI`'s (§9.3). Before R21 landed, with the one-slot memo, it cost 2.0 to 2.5
  times, about 190 to 230 ms. R19 asks the lead to time a first request on a quiet machine. C55 rules R19: AC first
  takes R23 (3), the quiet run decides, and a miss is named a slow series under R-R. AC took R23 (3) in C1 wave 3.
  The quiet bench of 2026-12-14 ran the default settings only. Scaled from its 94.1 ms, a first request under
  `TRUE_PUSHYA` is about 193 ms (2.05 times), against 150 ms: a miss is expected (R19).
- **If S14's judged run misses**, the remedy has to match the cost, and no rule changes:
  - R5 alone cannot close a miss of the size measured under load: the natal chart costs 10.9 ms at load 11 and
    28.3 ms at load 25, against a miss of 205.8 ms at p95. R5 is worth taking only with one of the two below.
  - The Moon dominates: its 36 months of nakṣatra and sign events are about 80 ms of 177.5 ms at load 25. A
    per-body request fits that cost, and the IPC `TransitLedgerRequest` already takes `bodies`. S14 would ask first
    for the eight grahas other than the Moon (about 98 ms at load 25, by difference) and then for the Moon, if its
    first paint can show the Moon's strand a little later. IC's line 2 would then measure the first request. That
    split is IC's and S14's decision.
  - Otherwise, by C55, a slow series under R-R, named with these figures. No budget changes.

### 9.3 Recorded, not judged

| Request | Expected |
|---|---|
| GO1 with the Moon over 120 years | about 87 700 grid samples and 16 000 sign crossings, each refined by bisection: about 250 000 evaluations, over 1 s in-process (the same count as §2.3). Cancellable; T1-02 never asks for it (its 120-year call is Ma Ju Sa Ra Ke) |
| GO1 or GO5 under topocentric positions | Ma–Sa lose the coarse pass, and each evaluation costs 4.5× a geocentric one (IR-SKY §9.2). Line 11 under topocentric positions is several seconds: not benched, cancellable, as the ledger's topocentric case |
| GO1, GO5 and the ledger under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` (fix rounds 7 and 8; fixes after Port-C reviews 1 and 2) | Since C1 each evaluation costs `calc_ut`, and at an instant that AC's memo (R21) does not hold three `get_ayanamsa_ex_ut` calls more, M(t), M(t − h) and M(t + h) for the rate of AC §2.2.1 (3): about 2.0 to 2.4 times a `LAHIRI` evaluation. At an instant the memo holds it costs no ayanāṃśa call. As a first request (the memo empty) the bench lines cost about 1.4 to 2.8 times their `LAHIRI` figures in process (1.5 to 3.0 times with the one-slot memo, before R21 landed), and about 0.8 times when the same request is sent again: below, under "the star-anchored modes" |

Fix round 3 measured the bench lines under the other settings the app offers. The figures are in-process medians:
the review's at load 2–3.5 on 11 cores (§12 `irgo-rev3/probe/truenode.mjs`, `s14shape.mjs`, `topo36.mjs`), and this
round's at load 32–37, which give the same ratios (§12 `irgo-r3/truenode_budget.out`, `split.out`). They are
expectations under load, not the judged host runs; the lead re-measures them on a quiet machine. Each miss has a remedy
or a named exception asked of the orchestrator (R13). Port-C ruling C55 rules the exceptions: the lead's quiet run
decides, and a request that misses its budget there is named a slow series under R-R. No budget changes. The lead's
quiet bench of 2026-12-14 (C88, §9.1) timed the bench lines under the default settings only, and C88 names no slow
series. GO5 under topocentric positions and under an unknown time is measured at the final gate. The other rows
below were not timed on that bench; R13, R15 and R19 give their state.

| Request | Defaults | Other setting | Budget | Remedy or exception |
|---|---|---|---|---|
| Line 11, GO1 Ma Ju Sa Ra Ke over 120 years | 269.4 ms (host bench 268.7 ms) | true nodes: 2 134 ms (`alwaysRetrograde` true), 2 121 ms (false). At load 35: 4.6 s and 3.8 s against 500 ms under the defaults | ≤ 500 ms | **Remedy (R13, to S18).** The cost is the true node's 0.25-d grid over 120 years: at load 35, GO1 Ma Ju Sa over 120 years takes 375–385 ms under either node type, Ra Ke over 120 years 30 ms under mean nodes and 3.0 s under true ones, and Ra Ke over 36 months 71 ms under true ones. So S18 asks for Ma, Ju and Sa over 120 years and for Ra and Ke over the window in view. If the River must show the true nodes' 120-year lanes, they are a named slow series under R-R, prefetched on host B: a named exception for the orchestrator. Nothing changes in the scan |
| S14's largest GO5 request: Su Ma Ju Sa Ra Ke against As, Mo and 3 pinned grahas, 36 months | 39.1 ms | topocentric: 257.8 ms, p95 281.7 ms. True nodes, at load 35: 219–239 ms against 80 ms under the defaults | 150 ms, S14's GO5 slot | **Named exception** for topocentric positions (R13): no remedy in the scan (the coarse pass is lost, T §3.2). S14's contacts are then a named slow series under R-R. Under true nodes the review measured no figure at low load; the lead's quiet run decides whether true nodes need the same exception. C55 rules both: the quiet run decides, and a miss of 150 ms there is a named slow series under R-R |
| S14's GO5 request under an unknown time (fix round 4): Su Ma Ju Sa Ra Ke against Mo, Su, Ma and Ju (both edges of each day range; no Lagna), 36 months, on the `unknownTime` state | 39.1 ms (the known-time shape above) | the review's in-process medians, n = 15, interleaved, at load 33–35 (`irgo-rev-r1/perf/unk2.mjs`): 291.7 ms (min 201.4) against 60.3 ms for the known-time shape in the same run, 4.8 times; the natal chart alone 217.2 ms (min 175.2) against 17.8 ms. The unknown-time walk of the natal chart dominates. Scaled by 4.8 from 39.1 ms: about 190 ms | 150 ms, S14's GO5 slot (INSTRUMENTS-PORT §6.6: 500 − 350) | **Recorded for the lead's quiet run (R15).** If it misses 150 ms: GO5 under an unknown time reads only `unknownTime.window` and `arcs`, the positions at the stations of the arcs and the speeds in the 5-min bands about the day (§5.1 step 4; fix round 5), so a natal path that computes only UT-3's window and UT-7.1(a)'s arcs, bit for bit as `computeChart` does, would close it: an R5-like request to INT. Otherwise a named exception for the orchestrator, a slow series under R-R. C55 rules R15: a miss on the quiet run is named a slow series under R-R. No budget changes |
| Line 14 (GO5 Sa Ju Ra Ke against As and the nine, 36 months) | 23.1 ms (§9.1, load 11) | topocentric: 142.4 ms, p95 156.7 ms | ≤ 150 ms | within the budget at the median, over it at p95 under load: recorded for the lead's quiet run |
| Line 2, the ledger | 92.7 ms | topocentric 659.5 ms; true nodes 136.3 ms | ≤ 150 ms | §9.2: **named exception** for topocentric positions (R13; C55: a miss on the quiet run is a named slow series under R-R) |
| Line 11 under the star-anchored modes (fix rounds 7 and 8; fixes after Port-C reviews 1 and 2) | 269.4 ms | With R21's memo, landed: a first request (the memo emptied) 1.83 to 1.94 times `LAHIRI` in the same process, about 490 to 520 ms; the same request sent again 0.74 to 0.84 times, about 200 to 230 ms; the window moved without emptying the memo 2.15 to 2.16 times, about 580 ms, recorded and not judged, measured with the single table that stood before AC took R23 (3), which filled and was cleared partway through about every other such round; with R23 (3)'s two tables no moved round counted makes more ayanāṃśa calls than a first request of its window (below). With the one-slot memo, before R21: 2.26 to 2.77 times, about 610 to 750 ms | ≤ 500 ms | **Recorded for the lead's quiet run, which times a first request with the memo emptied (R19): C55 held it until AC had taken R23 (3), which AC did in C1 wave 3. A miss is a named slow series under R-R (C55). The quiet bench of 2026-12-14 (C88) ran the default settings only; scaled from its 259.0 ms, about 474 to 502 ms (R19)** |
| Line 2 under `TRUE_PUSHYA` (fix rounds 7 and 8; fixes after Port-C reviews 1 and 2) | 92.7 ms | With R21's memo, landed: a first request (the memo emptied) 2.05 times, about 190 ms (fix round 8's `Map` for one request: 1.89 to 2.05 times); sent again 0.76 to 0.87 times, about 70 to 80 ms; the window moved without emptying 1.62 to 1.78 times, about 150 to 165 ms, recorded and not judged, because a third of its instants recur from the round before (below). With the one-slot memo, before R21: 2.02 to 2.51 times, about 190 to 230 ms | ≤ 150 ms | as line 11's row (R19) |
| Lines 12 and 13 under `TRUE_PUSHYA` (fix round 8) | 1.9 ms; 15.8 ms (§9.1, load 11) | with the one-slot memo 2.41 and 1.54 times, with fix round 8's `Map` by instant 2.76 and 1.36 times, one run each: about 5 ms and 21 to 24 ms (below) | ≤ 150 ms | within their budgets by these figures; recorded for the lead's quiet run (R19) |
| Line 14 and S14's largest GO5 request under the star-anchored modes (fix rounds 7 and 8; fix after Port-C review 2) | 23.1 ms; 39.1 ms | line 14 with R21's memo, landed: a first request (the memo emptied) 1.44 times, about 33 ms (fix round 8's `Map`: 1.71 to 1.79 times); the window moved without emptying 1.37 times. With the one-slot memo, before R21: line 14 1.81 to 2.30 times and S14's request 2.06 to 2.29 times, about 42 to 53 ms and 80 to 90 ms (below) | ≤ 150 ms; 150 ms, S14's GO5 slot | within their budgets by these figures; recorded for the lead's quiet run (R19) |

**The close-out's quiet run (2026-12-19; SCOPE C182).** The rows above, timed in process by this section's method at
load 1.2 to 1.9 on 11 cores (`$SCRATCH/gate-go5/gate-rows.mjs`, output `rows.out` and `rows-star.out`; 7 runs a row,
p95, the bench chart V-GO-D-03, each star-anchored request a first request: a chart under another star-anchored mode
empties the memo before it, since LAHIRI reads no memo and leaves it full). Line 11: defaults 257 to 264 ms; true nodes
1 984 ms (`alwaysRetrograde` true) and 2 021 ms (false), R13's remedy; `TRUE_CITRA` 499.7 ms, `TRUE_REVATI` 510.7 ms,
`TRUE_PUSHYA` 510.0 ms (medians 481 to 490 ms). Line 2: defaults 86 to 88 ms; topocentric 631 ms, the named exception;
true nodes 132 ms; `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` 164.5, 161.0 and 162.0 ms. Line 14: defaults 23 ms;
topocentric 123 to 125 ms; true nodes 94 ms; the star-anchored modes 33 to 34 ms; under an unknown time (no Lagna, the
nine) 180 to 190 ms, and 387 to 404 ms with topocentric positions. S14's largest GO5 request: defaults 34 to 36 ms;
topocentric 230 ms; true nodes 100 ms; `TRUE_PUSHYA` 56 ms; S14's request under an unknown time 200 to 202 ms, and 524
ms with topocentric positions. Lines 12 and 13 under `TRUE_PUSHYA`: 4.3 and 19.9 ms. C182 rules on them: each miss is a
named slow series under R-R, and no budget changes. They are GO5 under an unknown time, S14's GO5 under topocentric
positions, line 2 under the star-anchored modes, and line 11 under `TRUE_REVATI` and `TRUE_PUSHYA` at p95. The figures
are engine times; the host adds about 0.4 to 2.5 ms (the same day's `bench:host`, line 14 host p95 21.6 ms).

**The star-anchored modes** (fix rounds 7 and 8, IR3 reviews 1 and 2). C1 accepts GO1 and GO5 under every ayanāṃśa
the app offers (§10 R8), and fix round 6 measured no bench line under `TRUE_CITRA`, `TRUE_REVATI` or `TRUE_PUSHYA`.
Since C1 an evaluation under these modes calls `calc_ut` once and, at an instant the ayanāṃśa's memo does not hold,
`get_ayanamsa_ex_ut` three times: the mean ayanāṃśa M(t) for the position, and M(t − h) and M(t + h) for its rate
(AC §2.2.1 (3), (4); `ephemeris.ts` `starAyanamsaAt`). Until R21 landed (AC, 2026-12-13) that memo held one instant.
That served the nine grahas of one chart, and in a scan it almost never hit: once in line 11's 55 174 calls (the
review's `memo.out`). Since R21 it outlives the request: one table of up to 2^16 instants, and since C1 wave 3 two
such tables (below, "R21 as landed" and "R23 (3) as landed").
- **Shared instants** (fix round 8; fix round 7 said here that in a scan each evaluation falls at a new instant,
  which is false for a request of several bodies). One body's scan evaluates each instant once: under `TRUE_PUSHYA`
  over line 11's 120 years, Ma, Ju and Sa alone repeat no instant, and Ra with Ke 3.5% of theirs. A request for
  several bodies scans them one after the other over the whole window, and their scans meet at the same instants:
  Ma–Sa and the mean nodes step on one 1-d grid from `t0` (`transits.ts` `sampleGrid`), and their coarse passes
  evaluate the same stretch ends (T §3.2). So 32.3% of line 11's 55 174 evaluations fall at an instant already
  evaluated in the same request, 32.3% of line 10's 874, 29.8% of line 14's 2 622 and 27.9% of line 2's 16 383. The
  union of the instants of the bodies scanned alone is exactly the request's 37 340 (§12 `irgo-c5/memo_count.mjs`;
  the review's `memo.mjs` and `memo_one.mjs` give the same shares, and 28.1% to 32.5% under `TRUE_CITRA`). The
  one-slot memo missed these repeats, because an instant recurs only after a whole body's scan.
- **Per evaluation** (the review's `percall.out`, `sepercall.out`): `siderealPosition` 7.0 to 8.9 µs under `LAHIRI`
  and 16.9 to 17.6 µs under `TRUE_PUSHYA`; raw SE, `SEFLG_SIDEREAL` 4.8 µs under Lahiri and 10.8 µs under True Puṣya
  before C1 (SE's own path, one evaluation of the star), and 14.2 to 18.2 µs on the C1 path.
- **Per line, with the one-slot memo** (before R21 landed; fix after Port-C review 2 marks them so). In-process
  medians in ms, the modes interleaved in one process: the review's two runs at load 10 to
  12 (`cost.out`, 7 to 9 repetitions, all four modes), the review's run at load 16 (`perfc1.out`, `ledgerc1.out`),
  fix round 7's at load 10 to 11 (§12 `irgo-c4/cost.out`) and fix round 8's two at load 10 to 12 (`LAHIRI` and
  `TRUE_PUSHYA`, 7 repetitions; §12 `irgo-c5/memo_time.out`, `memo_time2.out`; lines 12 and 13 in the second only).
  Measured under load: the lead re-measures them on a quiet machine (R19). The last column, here and in the next
  table, scales each ratio to the low-load `LAHIRI` figure in parentheses, measured before the lead's quiet bench
  (C88): §9.1's in-process median at load 11 for lines 10, 12, 13 and 14, and the review's in-process median at load 2
  to 3.5 (the settings table above, "Defaults") for line 11, line 2 and S14's GO5 request. The quiet bench's host p95
  (§9.1) gives line 11 259.0 ms and line 2 94.1 ms. Scaled from these, a first request since R21 is about 474 to
  502 ms for line 11 and about 193 ms for line 2, which replace the figures scaled from 269.4 ms and 92.7 ms ("If the
  quiet run misses", below).

  | Line | `LAHIRI` | `TRUE_PUSHYA` | `TRUE_CITRA` | `TRUE_REVATI` | Ratio to `LAHIRI` | Scaled to the low-load `LAHIRI` figure |
  |---|---|---|---|---|---|---|
  | 10, GO1 Sa Ju Ra Ke, 36 months | 7.0, 5.6, 4.5 | 20.3, 13.5, 11.9 | 21.0 | 16.8 | 2.40 to 3.00 | 10 to 13 ms (4.2 ms, §9.1) |
  | 11, GO1 Ma Ju Sa Ra Ke, 120 years | 360.8, 423.0, 401.8, 388.5, 398.2, 362.6 | 960.7, 995.3, 1 070.5, 968.5, 986.7, 935.9 | 902.3, 956.4, 996.1, 960.7 | 887.3, 1 020.0, 1 113.0, 948.7 | 2.26 to 2.77 | 609 to 746 ms (269.4 ms) |
  | 12, GO2 Sa, natal Moon sign, 36 months | 2.0 | 4.8 | — | — | 2.41 | 5 ms (1.9 ms, §9.1) |
  | 13, GO3 x 7, `lagna`, `x`, 36 months | 22.6 | 34.8 | — | — | 1.54 | 24 ms (15.8 ms, §9.1) |
  | 14, GO5 Sa Ju Ra Ke against As and the nine, 36 months | 26.9, 35.7, 34.6, 31.7, 33.4 | 49.0, 65.9, 68.8, 72.9, 70.0 | 70.1 | 62.6 | 1.81 to 2.30 | 42 to 53 ms (23.1 ms) |
  | 2, the ledger, 36 months | 127.5, 159.6, 151.7, 119.4, 136.3, 127.0 | 274.9, 340.2, 307.1, 299.7, 310.9, 279.1 | — | — | 2.02 to 2.51 | 187 to 233 ms (92.7 ms) |
  | S14's largest GO5 request, 36 months | 48.0, 44.7 | 98.7, 102.4 | — | — | 2.06 to 2.29 | 80 to 90 ms (39.1 ms) |

  Each ratio is taken within one run; over all lines they lie between 1.5 and 3.0. With the one-slot memo lines 11 and
  2 were expected to miss on a quiet machine, and lines 10, 12, 13 and 14 and S14's GO5 request were not. Since R21
  landed, scaled from the low-load figures, a first request of line 11 is about 490 to 520 ms against 500 ms and of
  line 2 about 190 ms (175 to 190 ms by fix round 8's `Map`) against 150 ms, a miss expected; scaled from the quiet
  bench, about 474 to 502 ms and 193 ms. Lines 10, 12, 13 and 14 and S14's GO5 request stay within their budgets
  ("R21 as landed", below). No first request under these modes has been timed on a quiet machine (R19).
- **A memo that changes no value (R21; fix round 8, IR3 review 2).** (2) and its rate are a function of the instant,
  the sidereal mode and the SE state alone, the key the one-slot memo checked (`seGeneration`, `seState.sid`,
  `jdUt`). A memo of them by instant, bounded or held for one request, returns the values the function computes, so
  no position, speed, station or reply changes. It needs no new rate, no change to AC §2.2.1's rule and no new
  measure of C1's acceptance. Fix round 8 measured it in process under `TRUE_PUSHYA` before AC applied it: an
  in-memory Vite transform of `ephemeris.ts` added a `Map` for one request, keyed as the one slot was (no repository
  file changed), the three paths ran interleaved in one process, and on every line the replies with and without the
  `Map` were deep-equal (`isDeepStrictEqual`). Medians in ms; the review's run (`memo2.out`, lines 11 and 2, load 12)
  first, then fix round 8's two (§12 `irgo-c5/memo_time.out`, `memo_time2.out`):

  | Line | `LAHIRI` | `TRUE_PUSHYA`, one slot | `TRUE_PUSHYA`, by instant | Change | Ratio to `LAHIRI`, one slot → by instant | Scaled to the low-load `LAHIRI` figure, by instant |
  |---|---|---|---|---|---|---|
  | 10 | 5.6, 4.5 | 13.5, 11.9 | 12.6, 9.4 | −6%, −21% | 2.41 → 2.26, 2.67 → 2.11 | 9 ms (4.2 ms) |
  | 11 | 625.9, 398.2, 362.6 | 1 451.2, 986.7, 935.9 | 1 130.4, 823.1, 757.3 | −22%, −17%, −19% | 2.32 → 1.81, 2.48 → 2.07, 2.58 → 2.09 | 488 to 563 ms (269.4 ms) |
  | 12 | 2.0 | 4.8 | 5.5 | +15% | 2.41 → 2.76 | 5 ms (1.9 ms) |
  | 13 | 22.6 | 34.8 | 30.6 | −12% | 1.54 → 1.36 | 21 ms (15.8 ms) |
  | 14 | 31.7, 33.4 | 72.9, 70.0 | 56.8, 57.0 | −22%, −18% | 2.30 → 1.79, 2.09 → 1.71 | 40 to 41 ms (23.1 ms) |
  | 2 | 204.4, 136.3, 127.0 | 457.5, 310.9, 279.1 | 419.3, 276.4, 239.7 | −8%, −11%, −14% | 2.24 → 2.05, 2.28 → 2.03, 2.20 → 1.89 | 175 to 190 ms (92.7 ms) |

  Line 12 scans one body, which repeats no instant, so the memo can only add its own cost; +15% of a 5-ms request is
  within the noise of a run under load. The memo removes 17 to 22% of line 11's time. Scaled to the low-load `LAHIRI`
  figure (269.4 ms) line 11 then comes to about 490 to 560 ms against 500 ms, so whether it closes the miss is for a
  quiet run under these modes to show (R19). Line 2 comes to about 175 to 190 ms (from 92.7 ms) against 150 ms, still
  a miss.
- **R21 as landed: a first request, a repeated one and a moved one** (fixes after Port-C reviews 1 and 2). AC applied
  R21 as one memo of up to 2^16 instants that outlives the request: `ephemeris.ts` `starAyanamsaEntry` kept (2), and
  its rate once a speed asked for it (`starAyanamsaAt`), by instant, and emptied the memo only when `seGeneration` or
  `seState.sid` changed (the sidereal mode, the ΔT model or the ephemeris path) or when it held
  `STAR_AYANAMSA_MEMO_MAX` = 2^16 instants. R21 allowed this form ("cleared at a fixed size above the distinct
  instants of one request"). That single table stood until C1 wave 3 (2026-12-13), when AC replaced it with R23 (3)'s
  two tables (AC §2.2.1 "Cost"; below, "R23 (3) as landed"). In either form a request for a chart and window already
  asked for finds every instant in the memo and makes no ayanāṃśa call. Its cost is no longer that of a first request
  for a new chart or window, which is what a budget judges. The figures below were measured on the single table. A
  first request (the memo empty) and the same request sent again make the same calls on both forms, since a request of
  at most 2^16 instants on an empty memo neither clears it nor turns the tables over; only the moved rounds differ.
  In-process medians in ms on the engine as shipped then (no transform), `TRUE_PUSHYA` against
  `LAHIRI` interleaved in one process. "Again" is the same request sent each round, as the bench sends lines 2 and 10
  to 14 (no `vary`). "Emptied" is the same request after `withUserDeltaT(0, () => 0)`, which bumps `seGeneration`, so
  that the memo starts empty: a first request. "Moved" moves the window start by 0.001 d each round, so that no grid
  instant repeats (the grid is anchored at `t0`, §1), and never empties the memo: it is not a first request (below).
  The rows are the review's runs at load 11 to 17 (`port/c/green/irgo-r1-adv/` `memo_warm_empty.out`,
  `memo_warm_cold.out`, `memo_landed.out`) and the run of the fix after review 1 at load 4 to 7 (§12
  `port/c/irgo-fix-r1/probe/memo_first.out`). The `memo_warm_empty` and `memo_first` runs compared the replies sent
  again and after emptying with the first reply, and they deep-equal it (`isDeepStrictEqual`); the `memo_warm_cold`
  and `memo_landed` runs timed the requests only:

  | Line | Run | `LAHIRI` | Again | Emptied | Moved, not emptied | Ratio to `LAHIRI`: again; emptied; moved |
  |---|---|---|---|---|---|---|
  | 11 | the review's `memo_warm_empty` | 357.8 | 285.2 | 654.4 | — | 0.80; 1.83; — |
  | 11 | the review's `memo_warm_cold` (two passes) | 410.2; 442.4 | 336.3 | — | 954.7 | 0.82; —; 2.16 |
  | 11 | the review's `memo_landed` | 582.7 | 429.6 | — | — | 0.74; —; — |
  | 11 | review 1's fix, `memo_first` | 287.6 | 242.2 | 557.9 | 617.6 | 0.84; 1.94; 2.15 |
  | 2 | the review's `memo_warm_empty` | 122.9 | 107.5 | 251.7 | — | 0.87; 2.05; — |
  | 2 | the review's `memo_warm_cold` (two passes) | 144.4; 129.1 | 109.3 | — | 229.6 | 0.76; —; 1.78 |
  | 2 | the review's `memo_landed` | 138.9 | 111.6 | — | — | 0.80; —; — |
  | 2 | review 1's fix, `memo_first` | 96.7 | 79.8 | 198.5 | 156.3 | 0.83; 2.05; 1.62 |
  | 14 | review 1's fix, `memo_first` | 24.9 | 20.6 | 35.8 | 34.0 | 0.83; 1.44; 1.37 |

  The `memo_warm_cold` run timed the same window and the moved window in two passes, each against its own `LAHIRI`
  median (410.2 and 442.4 ms for line 11, 144.4 and 129.1 ms for line 2).
  - *A first request* (the memo emptied) costs 1.83 to 1.94 times `LAHIRI` for line 11, 2.05 times for line 2 (both
    runs) and 1.44 times for line 14. Fix round 8's `Map` for one request, which starts empty as well, measured line
    11 at 1.81 to 2.09, line 2 at 1.89 to 2.05 and line 14 at 1.71 to 1.79. Scaled to the low-load `LAHIRI` figures
    (269.4, 92.7 and 23.1 ms; above), a first request of line 11 is about 490 to 520 ms against 500 ms (490 to 560 ms
    by the `Map`), of line 2 about 190 ms against 150 ms (175 to 190 ms by the `Map`), and of line 14 about 33 ms.
    Scaled to the quiet bench's host p95 (259.0, 94.1 and 24.0 ms; C88), which replace them, a first request of line
    11 is about 474 to 502 ms, of line 2 about 193 ms and of line 14 about 35 ms.
  - *The same request sent again* costs 0.74 to 0.84 times `LAHIRI` for line 11 and 0.76 to 0.87 times for line 2:
    about 200 to 230 ms and 70 to 80 ms, within both budgets whatever a first request costs. A run that repeats the
    request would therefore show line 11 and line 2 passing where a first request misses. The review's one run of
    line 14 sent again gave 1.22 times (34.1 ms against 28.0 ms), within the noise of a 30-ms request under load; line
    14 is within its budget either way.
  - *A moved window, the memo never emptied* (fix after Port-C review 2), cost 2.15 to 2.16 times `LAHIRI` for line
    11, 1.62 to 1.78 times for line 2 and 1.37 times for line 14 on the single table: about 580 ms, 150 to 165 ms and
    32 ms. Its cost depends on the memo's history. COMPUTED on the single table by SE's `get_ayanamsa_ex_ut` calls per
    request, at load 6 (§12 `port/c/irgo-fix-r2/probe/memo_methods.out`, `moved_shared.out`):
    - A crossing or station refined in one round is refined to the same instant in the next, wherever the grid
      starts, so the memo already holds it. Of a moved request's distinct instants, 5.5% for line 11, 33.4% for line 2
      and 17.6% for line 14 are the round before's. Each of line 11's, and 3 819 of line 2's 3 949, lies within 1 s
      of an instant of the reply (line 14's reply lists its contacts only, not the scan's other crossings), and for
      lines 2 and 14 the natal chart's instant is among them. The moved rounds start on an empty memo, so the first
      is a first request. After it, a round in which the memo does not fill makes fewer calls than a first request:
      line 11 0.6% to 5.0% fewer (106 476 to 111 342 against 112 020, rounds 3, 5 and 8, each after a round that
      cleared the memo), line 2 30.5% to 33.4% fewer (23 460 to 24 481 against 35 204), except 4.7% fewer (33 547) in
      round 9, after a round that cleared the memo with 2 884 instants left, and line 14 about 15% fewer (4 440 to
      4 557 against 5 289).
    - The single table's cap of 2^16 = 65 536 instants was below two line-11 requests (2 × 37 340 = 74 680). So a
      memo that was never emptied filled partway through about every other moved round of line 11 and was cleared
      there, and the bodies scanned after the clear missed the instants they shared with the bodies scanned before it.
      Of 8 moved rounds, 4 cleared the memo, at 3.0% to 16.7% more calls than a first request (115 347 to 130 686).
      The p95 of line 11's 20 rounds would have fallen on those rounds. Line 2 (11 812 instants per request) cleared
      it once in 8 moved rounds, at 18.9% fewer to 6.1% more calls than a first request (rounds 8, 16 and 24: 28 560,
      37 368 and 35 811), and line 14 (1 841) once in about 40.
    - The third wave's run (§12 `port/c/irgo-w3/landed.out`, load 8 to 9, on the single table) made the same calls in
      every moved round of lines 11 and 2, and compared each with the first request of its own window (the memo
      emptied), which is within 0.1% of the unmoved window's: 4 of line 11's 8 moved rounds and 2 of line 2's 24 made
      more calls than it.

    Moved and emptied, a request is a first request of its own window: its calls are within 0.7% of the unmoved
    window's (line 11 112 125 against 112 020, line 2 35 176 to 35 191 against 35 204, line 14 5 317 to 5 323 against
    5 289). So the moved figure without emptying is recorded beside the judged one, not judged. On the single table it
    was below a first request in most rounds of lines 2 and 14, and above it in line 11's rounds that cleared the memo
    and in two of line 2's 24 rounds (up to 6.1%). On R23 (3)'s two tables no counted round is above it (next item).
  - *R23 (3) as landed* (C1 wave 3, 2026-12-13, under C55; AC §2.2.1 "Cost"). `starAyanamsaEntry` keeps two tables
    of up to 2^16 instants each. A lookup reads the current table, then the previous one, and returns a hit from
    either; a hit in the previous table is not copied into the current one. On a miss, when the current table holds
    2^16 instants, it becomes the previous one, the previous one is dropped and an empty current table starts (a
    turn-over). A change of `seGeneration` or `seState.sid` empties both tables. So, for a request of at most 2^16
    distinct instants (line 11's 37 340 among them):
    - (2) is computed at most once at each of its instants. An instant that the request computed, or found in the
      current table, stays in the memo until the second turn-over after it, and between the first turn-over and the
      second the request must compute more than 2^16 other instants. An instant first found in the previous table was
      not computed by the request then; if a turn-over drops it, the request computes it once.
    - Its rate is computed at most once at each instant, except in one case: the request finds an instant in the
      previous table with no rate yet (an earlier request asked only for its longitude), computes the rate on that
      entry, a turn-over later in the same request drops the previous table, and the request then asks a speed at that
      instant again. That instant then costs 5 calls in the request, where a first request makes 3. A copy of each
      previous-table hit into the current table, condition (ii) of the third wave's R23 (3), removes this case; AC did
      not take (ii), and IR-GO no longer asks for it (R23).
    - A request on an empty memo, which is a first request and the judged round, finds nothing in the previous table
      and never turns the tables over, so (ii) cannot change its calls.

    COMPUTED on the landed engine (§12 `port/c/irgo-w3-fix/landed_r23.out`, load 10 to 14; an in-memory transform
    of `ephemeris.ts` that only counts, no repository file changed), lines 11 and 2 under `TRUE_PUSHYA`, the window
    moved by 0.001 d each round and the memo never emptied: no moved round makes more calls than the first request of
    its own window, 0 of line 11's 8 (0.0% to 5.8% fewer; turn-overs in rounds 2, 4, 6 and 8) and 0 of line 2's 24
    (0.0% to 33.9% fewer; turn-overs in rounds 8 and 17). In no request was (2) computed twice at one instant, and the
    rate case above did not occur. The first requests turned no table over and found nothing in the previous table.
    The replies deep-equal the first requests'. The review's `irgo-w3-adv/ac_landed.out` and `landed_now.out` give
    the same counts. With (ii) added (the form the third wave counted, §12 `irgo-w3/two_tables.out`, and the review's
    `ac_copy.out`), line 11's rounds 4 to 8 make 5.6% to 5.7% fewer calls than their first requests where the landed
    form makes 0.6% to 5.6% fewer, and line 2's round 17 makes 33.4% fewer where the landed form makes 4.6% fewer. An
    instant that recurs round after round is found in the previous table each round and, not being copied, is dropped
    at the next turn-over, so the round with that turn-over computes it again. (ii) therefore keeps more of a moved
    round's gain, up to about 5 points of line 11's; it is not needed for a timed round or for the bound. A first
    request with the memo empty, the judged figure, is no lower than any moved round counted, so it bounds the cost of
    the sequences of distinct requests measured. Only the rate case could put a request of at most 2^16 instants
    above its own first request, by 2 calls at each instant where it occurs.
- **How the quiet run times these lines (R19; fixes after Port-C review 2 and the third wave's second review).** Each
  judged round is a first request with the memo empty, so that the memo's history does not enter the figure.
  - In process, `withUserDeltaT(0, () => 0)` before the round bumps `seGeneration` and so empties the memo.
  - Over IPC, an untimed request under another star-anchored mode, sent to the host of the timed request, empties it
    before each round. Each engine host is a process of its own (`src/main/engineHost.ts`: host A "interactive", host
    B "background"), and `starAyanamsaMemo` is module state of `ephemeris.ts`, so each host keeps its own memo, and a
    request on one host leaves the other host's memo as it was. `requestRole` (`src/engine-host/protocol.ts`) sends a
    request with `prefetch: true` to host B and any other request to its channel's host: lines 10 to 14, as the bench
    sends them, to host A, and line 2 (`transitLedger`) to host B. On that host `starAyanamsaEntry` empties the memo
    when it finds `seState.sid` other than the memo's, so the untimed request leaves the memo under the other mode,
    and the timed request empties it at its first evaluation. One body over one day suffices: GO1 of Saturn over
    `[t0, t0 + 1)` under `TRUE_CITRA` when `TRUE_PUSHYA` is judged, and under `TRUE_PUSHYA` when `TRUE_CITRA` or
    `TRUE_REVATI` is; sent as it is before lines 10 to 14, and with `prefetch: true` before line 2. An untimed
    `transitLedger` request of Saturn over one day under the other mode also runs on host B and empties its memo, at
    7 086 `get_ayanamsa_ex_ut` calls where the GO1 request makes 15; it reaches host B by its channel, so it does not
    depend on whether a prefetch may queue host-B work (C101). A request under `LAHIRI`, or under any other mode
    that is not star-anchored, does not empty the memo, because it never reads it.
    COMPUTED in one process, with one memo (`memo_methods.out` on the single table; `irgo-w3-fix/landed_r23.out` on
    the two tables, lines 11 and 2): after the untimed `TRUE_CITRA` request the timed request makes the calls of a
    first request (line 11 112 020, line 2 35 204, line 14 5 289, as after `withUserDeltaT`); on the two tables it
    turns no table over and finds nothing in the previous table. After an untimed `LAHIRI` request of the same line it
    makes none. The replies deep-equal the first in every case.
    COMPUTED on two processes (§12 `port/c/irgo-w3-fix2/two_hosts.out`: each request routed by `requestRole` to one of
    two forked processes that each load the engine, as the app's two hosts do), line 2 under `TRUE_PUSHYA`: after the
    untimed GO1 request without `prefetch`, which runs on host A, line 2 on host B makes 35 204 calls in its first
    round and none in the next two, each the same request sent again. After the same request with `prefetch: true`,
    or after the untimed `transitLedger` request, every round makes 35 204. Every reply equals the first round's.
  - The window may stay as it is or move by 0.001 d with each round: emptied, both make the calls of a first request
    of their window, within 0.7% of each other (above).
  - C55 held the run until AC had taken R23 (3). AC took it in C1 wave 3. Both ways above empty the landed memo (over
    IPC, the memo of the timed request's host), since a change of `seGeneration` or `seState.sid` empties both tables
    (`ephemeris.ts` `starAyanamsaEntry`; R23 (3) condition (i)), so each timed round is a first request.
  - The lead's quiet bench of 2026-12-14 (C88) ran under the default settings. There the bench's unchanged requests
    are first requests already (below), so it needed none of this. The method stands for a run that times these lines
    under a star-anchored mode (R19, R22).

  Recorded beside the judged figure, not judged: the same request sent again, about 0.8 times `LAHIRI`'s, which
  would hide a miss; and the window moved without emptying the memo, whose cost depends on the memo's history
  (above). Under `LAHIRI` the bench's unchanged requests are first requests already: only the star-anchored modes use
  this memo, and the dump's memo (`withEphemerisMemo`) lasts one request. If the bench itself runs lines 2 and 10 to 14
  under a star-anchored mode, R22 asks IC for the untimed request before each round, on the timed line's host.
- **If the quiet run misses (R19).** R21 has landed, and so has R23 (3), which C55 had AC take first (C1 wave 3); the
  lead measures with both. The quiet bench of 2026-12-14 timed neither line under these modes (C88; §9.1). Scaled
  from its `LAHIRI` figures (259.0 ms and 94.1 ms), a first request of line 11 is about 474 to 502 ms and of line 2
  about 193 ms. If a first request of line 11 misses 500 ms, or of line 2 150 ms, C55 names the
  star-anchored modes' line 11 and line 2 slow series under R-R, as it does for topocentric positions (R13): the
  River's 120-year lanes and S14's ledger paint late under these three modes. The remaining cost is SE's evaluation
  of the star at each distinct instant, which nothing in the scan removes. The alternative that changes values is
  AC's: a cheaper rate in AC §2.2.1 (3), for example fewer ayanāṃśa calls per evaluation. By the per-evaluation
  figures (measured with the one-slot memo), one call instead of three would bring the ratio to about 1.4 to 1.6:
  line 11 to about 380 to 430 ms and line 2 to about 130 to 150 ms, at its limit. But any new rate moves every speed
  and station at the level of SE's noise, so it needs AC's spec, both twins and C1's acceptance measured again (R8 (a)
  to (e), the 500-case cross-check), and the lead's agreement. IR-GO does not ask for it. No budget or timed test
  changes either way.

---

## 10. Requests and findings

| # | To | Request or finding |
|---|---|---|
| R1 | INT (owner of the shipped `src/engine/transits.ts`, E13a) | Export the ledger's scan for GO1 and GO5, behaviour-neutral, as `export function scanTransits(settings: CalcSettings, place: Place, bodies: readonly PlanetId[], lo: JdUt, t0: JdUt, t1: JdUt, classifiers: { kind: 'sign' } \| { kind: 'arc'; b0: readonly number[] }, opts: TransitOptions = {}): TransitScan[]` with `interface TransitScan { body: PlanetId; initial: TransitBodyState; stations: { jdUt: JdUt; retrograde: boolean }[]; crossings: { jdUt: JdUt; from: number; to: number; motion: 'direct' \| 'retrograde' }[][] }`. The body: `checkWindow(t0, t1)`; `INTERNAL` unless `jdUtMin ≤ lo ≤ t0`; `makeCtx(settings, placeGeo(place), opts.signal)`; bodies in `CANON`, Ketu through `ketuFromRahu` when Rāhu is in `bodies`; `scanBody(ctx, body, lo, t1, t0, t1, K)` with `K = [SIGN]` or `b0.map(arcClassifier)`; `initial = initialState(body, sampleAt(scan, t0), settings)`; every located station and every crossing in `(lo, t1]`, ascending, one list per classifier. The ledger keeps its path. Acceptance: `test/transits/*` and the 500-case cross-check unchanged. Merge condition: before IR-GO's code. Status: applied (`transits.ts` `scanTransits`; `scanBody` stays private). |
| R2 | IC (owner of `src/shared/types/instruments.ts` and `IC.md` §4) | `TransitContact.pass: 1 \| 2 \| 3` becomes `pass: number`, commented "position in the run of alternating contacts (IR-GO §5.2): 1, 2, 3 for Ma–Sa under geocentric positions; the true node up to 9 (IR-GO §5.3)". `IC.md` §4 GO5 likewise. Merge condition: before GO5's code. Status (fix round 3): applied to `instruments.ts` and to `IC.md` §4. |
| R3 | IC (owner of `test/integration/instrument-contracts.test.ts`) | `transitSignSpans`, `gocaraAspectSpans`, `doubleTransitSpans` and `transitContacts` answer from the engine once IR-GO lands. The NOT_IMPLEMENTED cases at `:127` (in-process host), `:146` (`CHANNEL_HANDLERS` throws `NotImplementedError`) and `:393` (host A) iterate only the channels not yet landed. For these four they assert `ok: true` with the engine's value for `REQUESTS[n]`. The browser-preview case (`:134`) is unchanged (IC §7.3). Merge condition: in the same merge as IR-GO or before it, as IR-SKY R11. Status (fix round 3): applied. The file asserts `ok: true` with the engine's value on every channel, IR-GO's four included, and its header names IR-GO R3. |
| R4 | the plan owner (`docs/plan/INSTRUMENTS.md`, `docs/plan/INSTRUMENTS-PORT.md`) | `INSTRUMENTS.md:1749` GO5 "with its pass number (1, 2, 3)" becomes "with its pass number (1, 2, 3 for the planets; longer runs for the true node, IR-GO §5.3)". `INSTRUMENTS-PORT.md:574` GO5 acceptance adds "and the true node's longer runs (IR-GO V-GO5-06)". S14's rings (`INSTRUMENTS.md:850`) are unchanged for the planets. A true-node strand's ring shows its pass number. Status (fix round 3): applied in both files. |
| R5 | INT (owner of `src/engine/transits.ts`); contingent on S14's judged line 2 missing | `transitLedger` computes the full natal chart (10.9 ms at load 11, 28.3 ms at load 25) to read three facts: the Moon's sign and longitude and the Lagna's sign (`natalRefOf`). A natal reference computed by the same time resolution, the same `siderealPosition(Mo)` and the same Lagna function as `computeChart` gives the same three numbers bit for bit. Acceptance: `transits-ext` byte-identical on the 500 cases and every variant. Needed only if line 2 misses. |
| R6 | INT | Fold §8 into `docs/ARCHITECTURE.md` "Extension: transit-spans-ext", and §1–§5 into `docs/spec/transits.md` (a new section "Spans and contacts") in 2B. |
| R7 | S14, S18 (informative; no file change now) | S14: GO5 never answers As under an unknown time. It answers both edges of each graha's day range, distinguished by `pointLon`. S14 pins the Moon's two edges. S18: clamp the window to `ephemerisRange()` and start the lanes at birth (`startJdUt = max(birth, view start)`). Each retrograde exit and re-entry is its own GO1/GO2 span. A re-entry is a crossing against the body's mean direction, as the ledger's `contrary` marks it (T §3.4): `enteredBy: 'retrograde'` for Ma–Sa, but `enteredBy: 'direct'` for Ra and Ke. For Ra and Ke a retrograde crossing is the normal ingress, so every ordinary node ingress has `enteredBy: 'retrograde'` (V-GO1-02), and a River that styled it as a re-entry would mark every node ingress as one. The Sun and the Moon never cross backwards. GO3's `source` is the bracket's tag text. Neither consumer receives warnings from GO1–GO5: the true-node grid note stays the ledger's (T §1.5). |
| F2 | (finding, ruled by the lead 2026-12-11) | The cross-check run gateall-21251 matched every `transit-spans-ext` leaf except `contacts` order in 87 of 500 cases. The dump's window starts at the chart instant. Each body retrograde at birth sits on its own natal point at `t0`, so the scan reported a "return" at `t0` + < 1 ms: the mean nodes in every case, and Ju or Sa when retrograde. Several such contacts lie within ~1e-8 d of each other, and step 6 orders by `jdUt` first, so the twins' sub-ms differences flipped their order. Regrouped by (body, point, point_lon, t_jd), both twins agree in all 500 cases. Ruling: the contact is the contact at `t0` and is not emitted (§5.2 step 5, D9, INV-GO5-4). The dump uses a canonical order (§8.1, D10). Both twins apply both. |
| F3 | (finding of the arbitration, 2026-12-11; spec fixed, §5.2 step 5) | With F2's two rules applied by both twins, the 500-case cross-check (seed 4242) matched every `transit-spans-ext` leaf except `contacts` in 6 cases (R0091, R0109, R0167, R0182, R0375, E0485-moon-sign-1s). The TypeScript twin listed a mean node's contact with its own natal point at `t0` + 1.006 ms, past F2's window `(t0, t0 + 1 ms]`, while the oracle's bisection had placed the same departure inside it. SE's mean node holds one longitude for up to 5 JD ulps (0.2 ms) after `t0`, and the scan reports a crossing up to 1 ms after its last sample still in arc 0, so the departure can lie past `t0 + 1 ms`. Also, `t0 + 1 ms` is not itself a JD value: the nearest is `t0` + 25 ulps = 1.0058 ms. Both twins had followed the text, and the text was wrong. The spec now names the departure by its place in the scan (§5.2 step 5, D9, INV-GO5-4), and both twins apply that rule |
| R8 | **Ruled by Port-C ruling C1 and applied (2026-12-12; status at the end of this row).** It was blocking for GO1 and GO5 under `TRUE_PUSHYA` (Ma–Sa and the true node) and `TRUE_REVATI` (Ma, Ju, Sa and the true node), where §1's uniqueness bound failed with SE's deflected ayanāṃśa. `TRUE_CITRA` met the bound for every planet and the true node, and was accepted (fix rounds 2 and 3). To the owner of AC §2.2 (`docs/spec/astro-core.md`, `src/engine/ephemeris.ts`, `oracle/py/astro.py`) and to INT, the owner of T §2–§3 (`docs/spec/transits.md`, `src/engine/transits.ts`, `oracle/py/transits.py`); from F4, F5, F6 and F8. Rewritten in fix rounds 1, 2 and 3 | A ruling first, then the same rule in both twins. **How SE forms these ayanāṃśas** (COMPUTED, §12 `realize.py`, 0.000″ at eight instants in 2027 and 2090): the true ayanāṃśa is the star's apparent longitude (`fixstar2_ut`, `SEFLG_SWIEPH`: precession, nutation, annual aberration and light deflection) minus the mode's fixed longitude (AC §2.4: δ Cnc 106°, Spica 180°, ζ Psc 359°50′). The mean ayanāṃśa is the star with `SEFLG_NONUT` minus the same longitude. `SEFLG_SIDEREAL` positions are the tropical apparent longitude minus the true ayanāṃśa. The engine reads all three (`ephemeris.ts` `trueAyanamsaUt`, `meanAyanamsaUt`, `siderealPosition`). **The question.** At each passage of the Sun by the star the deflection swings by about ±2.7″ within a day (δ Cnc, F5). The ayanāṃśa's rate then reaches −1.54e-2 °/d for δ Cnc and −2.82e-3 °/d for ζ Psc, against at most 1.05e-4 °/d for LAHIRI (1956, 2026, 2090; §12 `bound.py`). Where §1's bound fails, a slow planet's sidereal speed then has the other sign from the deflection-free speed for runs of 0.6 to 11.5 hours, and the stations of `retro` lie up to 20.6 h from the deflection-free ones (F5). Under `TRUE_CITRA` the deflection term changes by at most 3.07e-5 °/d and only moves a station, by up to 23 min (§1). The 1.71e-4 °/d printed here for Spica before fix round 2 was not the deflection: TRUE_CITRA's peak rate, 1.76e-4 °/d on 2090-01-14, the day of LAHIRI's peak, is precession, nutation and the star's annual aberration. Should the motion predicate of T §2, and the positions of AC §2.2, keep the deflection? **IR-GO's answer, for accuracy: no.** A station is the planet's reversal against the stars. The deflection displaces the one reference star by the bending of its light near the Sun, so it says nothing about the planet's motion. A jyotiṣī does not count Saturn as turning retrograde, direct and retrograde again within a day because the Sun passes δ Cnc (F5, Saturn 1997). **A second question (fix round 2, restated in fix round 3): the star's annual aberration and nutation.** The one published True Puṣya source that the fixture cites, TEMPORA, fits to 0.4″ the planet's true longitude of date, nutation included, referred to the star's mean place of date, without annual aberration and without nutation, plus a constant of about +6″ that the fit does not explain. Under SE SIDM 29 its nine printed minutes leave residuals spread over 39.7″, and under the star without aberration alone over 5.7″ (§6.1, §12 `tempora_anchor.py`, `tempora_anchor3.py`). So a ruling on aberration alone would not reproduce the source: AC rules on aberration and nutation together. The apparent place measures the planet from the star as both are seen. A place without aberration and nutation moves smoothly, as a mean ayanāṃśa does. IR-GO makes no proposal on this question. It is independent of the first: leaving out the deflection alone keeps the star's ±20.5″ annual term and its nutation, whose rates are smooth, so §1's premise holds either way. **Proposed rule, with the realizations spelled out (fix round 2).** Under the three modes the ayanāṃśa leaves out the deflection: (1) the true ayanāṃśa is the star's longitude from `fixstar2_ut(star, t, SEFLG_SWIEPH \| SEFLG_NOGDEFL)` minus the fixed longitude; (2) the mean ayanāṃśa is the same with `SEFLG_SWIEPH \| SEFLG_NOGDEFL \| SEFLG_NONUT`; (3) a position is the tropical apparent longitude (`SEFLG_SWIEPH`, with `SEFLG_TOPOCTR` where set) minus the true ayanāṃśa, and its speed the tropical speed minus the true ayanāṃśa's rate. SE's `SEFLG_SIDEREAL` path cannot leave out the star's deflection, so under these modes positions are formed by hand. If AC rules that the annual aberration goes too, `SEFLG_NOABERR` joins the flags of (1) and (2). If AC rules that the ayanāṃśa leaves out nutation while positions keep it, as TEMPORA's fit does, the true ayanāṃśa of (1) takes `SEFLG_NONUT` too and equals the mean one of (2). AC rules on (1), (2) and (3). If AC rules that positions keep SE's ayanāṃśa, at least the motion predicate takes its rate from the deflection-free one. With it the planet reverses at most once within 3 d of each of F5's five passages (§12 `nodefl.py`) and within 1.5 d of Mars 2033, Mercury 2065 and Jupiter 1995, and the true node once within 1.5 d of 2027-08-01 and of 1986-04-09 (§12 `passages.py`, `passages3.py`). The rate is then smooth, like LAHIRI's, so T §3.2's coarse-pass premise holds again: the coarse pass stays, and T §3.2 needs no new exception. **Withdrawn:** the earlier request to take Ma–Sa under these modes out of the coarse pass. It would make the two twins agree, but both would then list spurious station pairs, and on the full grid a pair is listed only when a grid point falls inside a run, that is, depending on the window start. Of 24 hourly window phases, a full-grid point falls in a run for Saturn 1997 in 16, Saturn 1956 in 15, Jupiter 2078 in 11, Saturn 2026 in 2 and Jupiter 2090 in 1 (§12 `phase_free.py`). The current coarse pass hides some of these pairs and makes others (F5), so neither form of the pass is a remedy. **Acceptance:** (a) INV-GO1-4 under `TRUE_PUSHYA` at the eight passages of δ Cnc of §2.4 (Jupiter 2090, 2078 and 1995, Saturn 1997, 1956 and 2026, Mars 2033 and Mercury 2065; `test/engine/transitSpans.test.ts`, failing until then). In every window the stations within 1.5 d of a passage must be the deflection-free ones of §2.4's table, one for one and each within 30 min (none for Saturn on 2026-08-01), and GO1 must equal the ledger bit for bit (INV-GO1-1, F6). The same test runs in the oracle twin. Under `TRUE_REVATI` the same check passes at Saturn 1918-04-09 (§2.4). (e) INV-GO1-5 (fix round 3): the true node, not always retrograde, at 2027-08-01 under `TRUE_PUSHYA` and at 1986-04-09 under `TRUE_REVATI`, in both twins. (b) The variant sweep of §8.2 (`oracle/variants/transitSpans.json`, 100 cases, seed 4242) with 0 mismatches in every patch. (c) The LAHIRI results unchanged: `test/transits/*` and the 500-case cross-check. (d) `TRUE_CITRA`'s two Spica passages of §2.4 still pass. Until then GO1 and GO5 under `TRUE_PUSHYA` and `TRUE_REVATI` are not accepted (§2.3, §5.4). **Status (2026-12-12): ruled and applied.** Port-C ruling C1 (`docs/plan/SCOPE.md`) takes IR-GO's answer: under the three modes the ayanāṃśa leaves out the Sun's light deflection of the star, and the star's annual aberration and nutation stay (the second question). AC applied it in AC §2.2.1 (`ephemeris.ts`, `astro.py`) and INT in T §2 and §3.2 (`transits.ts` unchanged; `transits.py`), in both twins. Acceptance, measured in fix round 6 (§12 `irgo-c3/`): (a) INV-GO1-4 under `TRUE_PUSHYA` at the eight passages of δ Cnc and under `TRUE_REVATI` at Saturn 1918: 0 of 406 pairs disagree at each, every window lists the stations against the stars and no other (within 0.95 s of the reversals of §2.4's first column, fix round 7; fix round 6 printed "within 24 s", against a column that lay up to 23.8 s from them), and GO1 equals the ledger in all 29 windows; the nine test cases pass in `test/engine/transitSpans.test.ts`, with fix round 7's 2-s check. The oracle's `test_inv_go1_4` passed them in fix round 6 with that round's 30 min; it also checks §2.4's text, so on fix round 7's text it failed until R18 landed, and with R18's 2-s check it passes them (green-up, 2026-12-13). (b) The variant sweep of §8.2: 600 cases, 0 mismatches in every patch; R0044#p5 matches (F4). (c) LAHIRI unchanged: the `LAHIRI` cases of INV-GO1-4 and INV-GO1-5 and every other case of `test/engine/transitSpans.test.ts` pass as before (146 of 146 with the new V-GO1-04 instants), the 500-case `transit-spans-ext` cross-check (seed 4242) has 0 mismatches, as at the arbitration (3 545 contact leaves), and fix round 6's 100-case cross-check has 0 mismatches in `transit-spans-ext` and `transits-ext`, and `test/transits/*` passes (176 of 176). (d) `TRUE_CITRA` at the two Spica passages: pass, each station now within 0.8 s of the reversal (before C1: 22.8 min after and 7.3 min before). (e) INV-GO1-5 under `TRUE_PUSHYA` at 2027-08-01 and under `TRUE_REVATI` at 1986-04-09: pass in `test/engine/transitSpans.test.ts`, 0 of 406 pairs, the node's one station in every window. The oracle's `test_inv_go1_5` passed in fix round 6 with that round's 30 min and, like `test_inv_go1_4`, failed on fix round 7's text until R18 landed; it passes with R18's 2-s check (green-up, 2026-12-13). One fixture value moved: V-GO1-04's COMPUTED instants were SE's deflected ones, and C1 moves Saturn's station of 2027-08-09 by +100 s, past their 60 s; §6.1 and `test/fixtures/external/IR-GO.json` print C1's (fix round 6, R17). GO1 and GO5 are accepted under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` (§1, §2.3, §5.4). |
| R9 | the oracle twin (owner of `oracle/tests/test_transit_spans.py`); fix round 1 | Apply §7.2's fix-round-1 items: in `test_go3_lova`, LOVA's printed dates and its two gaps as V-GO3-02 now lists them (§6.3, the fixture's `expected`), each date with both its UT and IST dates within one day, as the test does today; and INV-GO1-4 at F5's five passages under LAHIRI and `TRUE_PUSHYA`, on the same 29 window starts. The `TRUE_PUSHYA` cases fail until R8 is applied in `oracle/py/transits.py` and `oracle/py/astro.py`. |
| F4 | (finding of the arbitration, 2026-12-11; request R8) | The variant sweep (100 cases × 6 patches, seed 4242) matched every leaf except Jupiter's `vakra` in one case, R0044#p5 (TRUE_PUSHYA, window 2089-06-22 … 2092-06-22). The oracle lists 4 retrograde spans, because it has a direct run [JD 2484630.2006, 2484630.2260), 2090-08-01 16:49–17:25 UT (fix round 1: the delta printed 17:10), inside Jupiter's loop. The TypeScript twin lists 3. Cause: at 2090-08-01 17:06 UT the Sun's centre passes 0.081° from δ Cnc, the star of TRUE_PUSHYA, which is inside the solar disk. SE's apparent position of the star includes the Sun's light deflection, which swings from +2.36″ to −2.60″ in the 0.15 d from JD 2484630.15 to 2484630.30. So the TRUE_PUSHYA ayanāṃśa falls by 1.38e-3° in that time, at up to 1.44e-2 °/d. Jupiter's tropical speed is −1.37e-2 °/d. SE's `SEFLG_SIDEREAL` speed, which both twins read, is +3.22e-4 °/d at the grid point JD 2484630.2221, against −1.70e-2 and −1.08e-2 °/d one day either side. The oracle samples every grid point and locates the two stations around that point. The engine's coarse pass skips that stretch's interior, because its ends are both retrograde. The text decides it: T §3.2 requires the pass to give the full grid's result bit for bit, so the engine deviates. The cause is in T, though: §3.2's premise ("along the stretch the sampled `retro` changes at most once") does not hold under the star-anchored modes. A full-grid TypeScript dump of R0044#p5 (the pass switched off in memory, no file changed) matches the oracle with 0 mismatches. The fix is in files IR-GO does not own: R8. Until R8 lands, §8.2's acceptance ("0 mismatches in every patch") fails on this one case. The patch, the case and the tolerances stay as they are. Resolved by Port-C ruling C1 (R8): the sweep's 600 cases match with 0 mismatches, R0044#p5 included (§8.2). |
| F5 | (finding of the review of IR-GO, fix round 1, 2026-12-11; request R8) | F4 is wider than one case, and the coarse pass is not its cause. (1) In 20 random 36-month `TRUE_PUSHYA` windows, GO1 missed stations of SE's sidereal speed in 5 (Ma, Me, Ju, Sa), each at the Sun's annual passage of δ Cnc (sidereal Sun 105.79°–106.46°). The same check found none in 45 other cases: 25 under the defaults and 20 with true nodes (the reviewer's independent check, `$SCRATCH/advgo-r1/indep.py`, sampling every 0.02 d). (2) At INV-GO1-4's five passages the planet's SE sidereal speed changes sign several times within hours, while its deflection-free speed (the tropical speed minus the rate of δ Cnc taken with `SEFLG_NOGDEFL`) changes at most once. Times UT, sampled every 0.002 d, so ±3 min (§12 `nodefl.py`): Jupiter 2090-08-01 (`tc` JD 2484630.21): SE D 16:50, R 17:25; deflection-free none. Saturn 1997 (JD 2450661.38): SE R 07-31 15:59, D 18:20, R 08-01 00:02, D 08:38, R 10:33; deflection-free R 08-01 16:16. Saturn 1956 (JD 2435685.88): SE D 07-31 06:37, R 11:48, D 15:44; deflection-free D 07-30 19:09. Jupiter 2078 (JD 2480247.14): SE D 08-01 13:12, R 17:48, D 08-02 00:05; deflection-free D 08-01 17:16. Saturn 2026 (JD 2461253.8): SE D 08-01 06:37, R 08:32; deflection-free none (the station is on 2026-07-26). The runs in which SE's sign differs from the deflection-free one last 0.58 to 11.47 h. SE's last change lies up to 20.6 h from the deflection-free station (Saturn 1956). The deflection itself swings by ±2.6″ to ±2.7″ within a day of each passage. LAHIRI puts these stations at 08-01 16:15, 07-30 19:07 and 08-01 17:14, within 3 min of the deflection-free ones (§12 `phase3.mjs`). (3) The engine today (coarse pass, §12 `phase3.mjs`, 29 window starts each): Saturn 1997's retrograde station is listed at 07-31 15:56 (6 windows), 08-01 00:00 (17) or 08-01 10:31 (6). Saturn 1956's direct station is at 07-31 06:37 (15) or 15:43 (11). Jupiter 2078's is at 08-01 13:11 (9) or 08-02 00:04 (18). Saturn 2026 gains a spurious retrograde station at 08-01 08:32 in the window that starts inside the run. Jupiter 2090 loses or truncates its retrograde span (§2.3). So INV-GO1-4 fails at all five passages (§2.4), while it holds under LAHIRI. (4) The full grid is no remedy (R8: the withdrawn request). (5) `TRUE_CITRA` and `TRUE_REVATI` follow Spica and ζ Psc by the same mechanism. Fix round 2 corrects the rest of this item: §1's uniqueness bound excludes a lost or spurious station under `TRUE_CITRA` (margin at least 55), and under `TRUE_REVATI` for Me and Ve. It does not exclude one under `TRUE_REVATI` for Ma, Ju and Sa, and Saturn 1918-04-09 shows one (§2.4). R8 states the remedy. Resolved by Port-C ruling C1 (R8): at the eight passages of δ Cnc under `TRUE_PUSHYA` and at Saturn 1918 under `TRUE_REVATI`, 0 of 406 pairs of windows disagree and every window lists the reversals against the stars within 2 s and no other station (§2.4 INV-GO1-4, R8's acceptance (a)); at the two Spica passages under `TRUE_CITRA` the stations lie within 0.8 s of the reversal (R8 (d)). |
| F6 | (finding of the review of IR-GO, fix round 2, 2026-12-11; R8) | Under `TRUE_PUSHYA` GO1 and the transit ledger can list different stations over the same window, so the instrument would contradict its companion table. The coarse pass samples a stretch fully only where a class or the predicate differs at its ends. The ledger scans sign and nakṣatra, GO1 sign only, and GO5 ten arcs, so each sees other spurious stations once §1's bound fails. At INV-GO1-4's windows (§2.4) GO1 equals the ledger in every window under LAHIRI, and under `TRUE_PUSHYA` differs in two: Saturn, 80 d from 2026-06-21T07:00Z and 08:00Z, where GO1 lists the station of 2026-07-26T19:00:52 and the ledger that one and spurious ones at 2026-08-01T06:37:10 and 08:32:03. INV-GO1-1 now names this exception (§2.4), and R8's acceptance (a) checks GO1 against the ledger at each of those windows. Resolved by Port-C ruling C1 (R8): GO1 equals the ledger in every one of the 29 windows at each of the thirteen passages of INV-GO1-4 and INV-GO1-5, these two Saturn windows included, where both list the one station 2026-07-26T19:04:34Z (§2.3), and INV-GO1-1's exception is withdrawn (§2.4) |
| F7 | (finding of the review of IR-GO, fix round 2, 2026-12-11; spec and both twins) | Under an unknown time GO5 listed each graha's contact with an edge of its own day range at the end of the birth day, U1, whether the window started at the working instant or at U0: each graha reaches the edge that its own position at U1 defines. COMPUTED on `unknownTime` (the review's `unk2.mjs`): the nine arrive 0.000 to 0.885 ms after U1. D9 covered only a body on its point at `t0`. Under a known time, a window that starts before the chart instant listed each graha's passage of its own natal longitude at birth in the same way. §5.2 step 5 now drops a graha's crossings of its own point within its time of birth ± 1 s (D11, INV-GO5-5). The TypeScript twin applies it (`transitSpans.ts` `transitContactsAt`, `natalContactPoints`); the oracle twin's request is R10 |
| R10 | the oracle twin (owner of `oracle/py/transit_spans.py` and `oracle/tests/test_transit_spans.py`); fix round 2 | (1) Apply D11 in `_contacts`: each graha's natal point carries its time of birth (§5.1: the chart instant under a known time, `unknown_time` window `[U0, U1]` under an unknown one), and a crossing of that point by the graha itself with `T0 − 1/86400 ≤ t ≤ T1 + 1/86400` is counted in its run and not emitted (§5.2 step 5); add INV-GO5-5's cases (§5.5). (2) Add Mars 2033-08-01 (`tc` JD 2463810.61) and Mercury 2065-08-01 (JD 2475498.81) to the INV-GO1-4 passages, under LAHIRI and `TRUE_PUSHYA`, with INV-GO1-1 against `transits.transit_ledger` at each window; Saturn 1918-04-09 under `TRUE_REVATI` (JD 2421692.91); Saturn 1973-10-17 (JD 2441972.50) and Jupiter 2021-10-17 (JD 2459504.80) under `TRUE_CITRA`, which pass. (3) `test_go5_true_node_run`: V-GO5-06's seven instants as §6.4 now prints them. The `TRUE_PUSHYA` and `TRUE_REVATI` cases fail until R8 is applied in `oracle/py/transits.py` and `oracle/py/astro.py` |
| R11 | the orchestrator (owner of `docs/plan/SCOPE.md`); fix round 2 | R8 is outside IR-GO's files, so IR-GO cannot meet its own §7.3 gate while R8 is unruled: the `TRUE_PUSHYA` and `TRUE_REVATI` cases of INV-GO1-4 fail by design, and §8.2's variant acceptance fails on R0044#p5 (F4). Either rule R8 and have AC and INT apply it in both twins before IR-GO merges, or record in `SCOPE.md` a named exception for exactly these failures, in `test/engine/transitSpans.test.ts` (eleven cases, fix round 3) and their oracle twins (R10, R12): the nine cases of "GO1 vakra does not depend on the window start …" under `TRUE_PUSHYA` (eight passages of δ Cnc) and `TRUE_REVATI` (Saturn 1918-04-09); the two R8 cases of "the true node's stations near a passage do not depend on the window start …" (`TRUE_PUSHYA` 2027-08-01, `TRUE_REVATI` 1986-04-09); and the variant sweep's R0044#p5 (`TRUE_PUSHYA`, Jupiter's `vakra`). The tests stay as they are. The surface (S18 River, S14 Strands) must not offer `TRUE_PUSHYA` or `TRUE_REVATI` results of GO1 or GO5 as accepted while the exception stands **Status (2026-12-12): withdrawn.** R8 is ruled (Port-C ruling C1) and applied in both twins, and the eleven cases and their oracle twins pass, as does R0044#p5, so no named exception is needed or recorded. |
| F8 | (finding of the review of IR-GO, round 3, 2026-12-11; R8) | The true node was missing from the star-anchored defect. GO1 and GO5 locate its stations (§1): they shape `vakra` when `alwaysRetrograde` is false, and under either value they bound the monotonic pieces, the pass order and the departure. §1's bound fails for it under `TRUE_PUSHYA` and `TRUE_REVATI`: over 1900–2100 the least `\|v′\|` at one of its stations is 1.88e-4 °/d² and the median 1.70e-2, against `\|ā″\|` up to 2.35e-1 and 1.92e-2 (§12 `tn_bound.py`). SE's speed and the deflection-free speed reverse a different number of times within a day of 43 of the 201 passages of δ Cnc in 1900–2100, 6 of the 201 of ζ Psc and none of Spica (the review's `truenode_pushya.py`). The engine, 24 hourly window phases (the review's `probe_tn.mjs`, re-run in fix round 3): under `TRUE_PUSHYA` near 2027-08-01, 16 phases list three stations and 8 one, 2.4 h from the node's station against the stars; under `TRUE_REVATI` near 1986-04-09, 20 phases list one station 57 min from it and 4 list three. LAHIRI lists the one station in all 24 at both. Fix round 3 widens §1, §2.3, §5.4, R8 and R11 to the true node, and adds INV-GO1-5 and its tests, which fail under `TRUE_PUSHYA` and `TRUE_REVATI` until R8. Resolved by Port-C ruling C1 (R8's acceptance (e)): under `TRUE_PUSHYA` at 2027-08-01 and under `TRUE_REVATI` at 1986-04-09, 0 of 406 pairs disagree and every window lists the node's one station, within 0.03 s of the reversal (§2.4 INV-GO1-5) |
| R12 | the oracle twin (owner of `oracle/py/transit_spans.py` and `oracle/tests/test_transit_spans.py`); fix round 3 | (1) INV-GO1-4: add Jupiter 1995-08-01 (`tc` JD 2449930.87) to the passages of δ Cnc, and make the station check two-sided: in each window the stations within 1.5 d of `tc` are §2.4's table's stations that lie inside the window, one for one, each within 30 min, at every passage under every mode tested. (2) INV-GO1-5 (§2.4): the true node with `alwaysRetrograde` false at 2027-08-01 (`tc` JD 2461619.07) under LAHIRI and `TRUE_PUSHYA`, and at 1986-04-09 (`tc` JD 2446530.34) under LAHIRI and `TRUE_REVATI`, on INV-GO1-4's 29 windows. The `TRUE_PUSHYA` and `TRUE_REVATI` cases fail until R8. (3) §5.2's refusals in `_check_points`: `points` not a list, and a `point` label other than As or a graha id of `CANON`, each `INVALID_INPUT`, with a test. (4) V-GO5-05 at the chart's own U0 and U1 (§6.4): the edges 106.469847° and 118.385321° and the four contacts as printed there. (5) The comment on `LOOKBACK_DAYS` (`transit_spans.py:56`) names `transitSpans.ts` `CONTACT_LOOKBACK_DAYS`, which replaced `transits.ts` `PASSAGE_EDGE_DAYS` in §5.2 step 1 (fix round 3) |
| R13 | the orchestrator (named exceptions), S18 (`T1-02` River) and S14 (`T1-03` Strands); fix round 3 | From §9.2 and §9.3's figures under the settings the app offers, to be re-measured by the lead on a quiet machine. (1) **To S18, a remedy:** under true nodes, ask GO1 for Ma, Ju and Sa over 120 years and for Ra and Ke over the window in view, so that line 11's 120-year request meets ≤ 500 ms under either node type. If the River must show the true nodes' 120-year lanes, they are a named slow series under R-R: a named exception with the figure (2.1 s in-process at load 2–3.5). (2) **To the orchestrator, named exceptions** under topocentric positions, which no change to the scan can close (Ma–Sa lose the coarse pass, and each evaluation costs 4.5×): S14's largest GO5 request (257.8 ms, p95 281.7 ms, against its 150 ms GO5 slot) and line 2, the ledger (659.5 ms against 150 ms), as ruling 7 gave the 80-year ledger. S14's contacts and strands then paint as named slow series under R-R. (3) Whether S14's GO5 request under true nodes needs the same exception is for the lead's quiet run (219–239 ms at load 35, against 80 ms under the defaults). **Ruled by Port-C ruling C55 (2026-12-13):** the lead's quiet run decides (2) and (3). A request that misses its budget there (line 2 at 150 ms, S14's GO5 at its 150-ms slot) is named a slow series under R-R, with its figure; no budget changes. (1) stays S18's remedy to take. **The lead's quiet bench of 2026-12-14 (C88)** ran the default settings only: line 2 94.1 ms, line 11 259.0 ms and line 14 24.0 ms (§9.1, §9.2). C88 names no slow series and measures S14's GO5 under topocentric positions at the final gate. Line 2 under topocentric positions (about 670 ms, 94.1 ms scaled by §9.2's in-process ratio of 7.11) and with true nodes (about 138 ms, ratio 1.47), and S14's GO5 with true nodes, were not timed. **Ruled by Port-C ruling C125 (2026-12-16):** the final gate's bench times them by §9.3's method, with line 11 under the star-anchored modes (R19), beside GO5 under topocentric positions and under an unknown time. A row that misses its budget there is a slow series under R-R by C55; no budget changes. |
| F9 | (finding of the review of IR-GO, fix round 4, 2026-12-12; spec and both twins) | Under an unknown time, a graha that stations during the birth day gets an edge at its station longitude (UT-7.1(a)). The scan reports that touch as a direct and retrograde pair or not at all, as the grid's phase decides, and D11 counted what it reported. So the pass of every later contact with that edge was 1 or 3 by window start: Mercury born 2026-06-29 at Chennai, its contact of 2026-08-07 with its upper edge, pass 3 in 16 of 24 hourly phases and 1 in 8; Saturn born 2026-07-27, its contact of 2027-03-15, pass 1 in 16 and 3 in 8. The oracle twin split the same way. §5.2 step 5 had said that such an edge is "touched, not crossed". Fixed by D12: the touched edge carries its station (§5.1 step 4), and the run drops the scan's crossings of it in the birth day and counts the pair at the station (§5.2 step 5; INV-GO5-6) |
| R14 | `IR-GO-oracle` (owner of `oracle/py/transit_spans.py` and `oracle/tests/test_transit_spans.py`); fix round 4 | (1) D12 (§5.1 step 4, §5.2 step 5): under an unknown time, an edge touched at a station inside the birth day carries `touch = {jdUt, retrograde}`, found by UT-7.1(a)'s comparisons with the position at each station of `arcs[P].stations`; for such a point, with the graha itself transiting, the scan's crossings within `[U0 − 1 s, U1 + 1 s]` are dropped and the pair at `touch.jdUt` (direct then retrograde when `retrograde`, else retrograde then direct) is counted when `lo ≤ touch.jdUt ≤ t1`, never emitted. Add INV-GO5-6 on its three charts (§5.5). (2) §5.2's refusals of a `touch` that is present but not a station `{jdUt, retrograde}` inside the time of birth. Please confirm that `_check_points` already refuses a `None` element and a `None` birth, as §5.2 now states (the TypeScript twin threw a `TypeError` for both before fix round 4). (3) §2.1's order of the checks: the fields before the window rule, in all four entries (the oracle checks the window first in GO1, GO2 and GO5), with one doubly invalid request per entry in the error tests (§7.1 item 6) |
| R15 | the lead (quiet-machine bench), then INT or the orchestrator; fix round 4 | §9.3's new row: GO5 in S14's shape under an unknown time is about 190 ms by the review's figures under load, against S14's 150-ms GO5 slot, because the natal chart runs the unknown-time walk. The lead measures it on a quiet machine. If it misses, either INT adds a natal path that computes only UT-3's window and UT-7.1(a)'s arcs, bit for bit as `computeChart` does (acceptance: the same `unknownTime.window` and `arcs` on the 500 cases), or the orchestrator names S14's unknown-time contacts a slow series under R-R. No budget or timed test changes. **Ruled by C55 (2026-12-13):** the second branch. If S14's GO5 under an unknown time misses 150 ms on the quiet run, its contacts are named a slow series under R-R; IR-GO asks INT for no natal path. **C88 (2026-12-14):** GO5 under an unknown time is measured at the final gate |
| F10 | (finding of the review of IR-GO, round 2 of Port-C, 2026-12-12; spec and both twins) | D12 still depended on the window start when a slow planet stations within seconds of U0 or U1. (a) Near a station SE's longitude noise (s.d. 7.5e-12°) exceeds the amount by which the station is the day's extreme, so the bit-for-bit comparison missed the touch: Saturn, Tokyo, 2010-01-14, station 3.7 s after U0, the 2010-09-05 contact pass 1 in 23 of 24 phases and 3 in 1. (b) The scan's noise crossings of a touched edge fell seconds outside `[U0 − 1 s, U1 + 1 s]`: Saturn, Kolkata, 1998-08-16, a crossing 3.5 s before U0 listed in 12 phases of 24. (c) A station seconds outside the day: Saturn, Kolkata, 1998-08-15, station 2 s after U1, the 1999-04-02 contact pass 3 in 16 phases and 1 in 8; fixed offsets with U1 20 s before the station or U0 20 s after it gave 5 and 10 distinct replies, the arrival or departure listed 1–2 s outside the day. Real zone-time births meet these: the review found Saturn and Jupiter stations within 6 s of an IST, JST or CET midnight in 1993–2066. Fixed in fix round 5: §5.1 step 4 takes stations up to 5 min outside the day and compares with a tolerance of 1e-9°, and §5.2 step 5 drops the touched edge's crossings within 10 min of the station (INV-GO5-6's four new births) |
| F11 | (finding of the same review; spec) | INV-GO5-6, D12 and §5.4 claimed window-start independence under every setting, and §5.1 step 4 said a planet stations at most once in a day. Under topocentric positions UT-7.1(a)'s stations are those of the topocentric speed, up to three in a day near a station (Saturn at Chennai, 2026-07-27), and the scan, split only at geocentric stations, reports an own-edge crossing on the wobble or not as the grid's phase decides: Saturn at Chennai, 2026-07-26, the 2027-03-15 contact pass 3 from 1 phase of 24 and 1 from 23. Fixed in the spec: INV-GO5-6 is stated for planets under geocentric positions, §5.3 and §5.4 name the topocentric case with its example, §5.1 step 4's sentence is restricted to geocentric positions, and §7.1 item 4 pins the example |
| R16 | `IR-GO-oracle`; fix round 5 | F10 (§5.1 step 4, §5.2, §5.2 step 5, §5.5 INV-GO5-6, §7.2): (1) the stations at the birth day are `arcs[P].stations` plus a station within 5 min before U0 and one within 5 min after U1, each found where the position function's speed at the band's two ends is nonzero with opposite signs, by halving to 1 ms and taking the midpoint; the upper edge is touched at the station with the greatest `x_s` when `x_s ≥ max(u0, u1) − 1e-9`, the lower at the least when `x_s ≤ min(u0, u1) + 1e-9`. (2) For a point with a touch, the scan's crossings with `T0 − 1 s ≤ jdUt ≤ T1 + 1 s` or `|jdUt − touch.jdUt| ≤ 10 min` are dropped, and the pair is counted as in R14. (3) A `touch` is refused when its `jdUt` lies outside `[start − 5 min, end + 5 min]` (it was `[start, end]`). (4) INV-GO5-6 on the four births of fix round 5 (Tokyo 2010-01-14, Kolkata 1998-08-15, Greenwich at 302.769167 min on 2026-07-26 and at 302.1025 min on 2026-07-27, Saturn, 24 hourly phases) and §7.1 item 4's topocentric case. R14 is still to be applied; R16 amends its (1) and (2) |
| R17 | `IR-GO-oracle` (owner of `oracle/tests/test_transit_spans.py`); fix round 6, Port-C ruling C1 (IR-GO's own R17, not IR-SKY's) | `test_go1_computed_notes` (§6.1, §7.2): V-GO1-04's COMPUTED instants are now C1's, `TRUE_PUSHYA` without the Sun's light deflection of δ Cnc (AC §2.2.1 (2)–(4)). Ends a1 … a6: 2027-02-02T21:28:18Z, 2027-06-19T05:17:09Z, 2027-11-18T10:03:39Z, 2028-03-08T12:22:17Z, 2028-07-17T09:24:14Z, 2028-12-18T02:43:18Z; b1 … b3: 2027-05-22T23:48:59Z, 2027-11-03T17:21:22Z, 2028-02-10T22:59:15Z. vakra: Ju `[t0, 2027-04-13T02:00:04Z)`, `[2028-01-12T08:03:51Z, 2028-05-13T19:42:58Z)`; Sa `[2027-08-09T17:13:08Z, 2027-12-24T04:21:58Z)`, `[2028-08-22T21:46:23Z, t1)`. Each within 1 s, as printed. The smallest margin to an IST midnight is still 69 min to the minute, at b2, 22:51 IST. The test's comment and the module docstring's mention of "SE TRUE_PUSHYA instants" become C1's. **Status (fix round 7): applied** by the oracle twin; `test_go1_computed_notes` asserts the nine ends and the four `vakra` spans within 1 s, and its file passes 50 of 50 (`check.sh`, `check-86110`). |
| R18 | `IR-GO-oracle` (owner of `oracle/tests/test_transit_spans.py`); fix round 7, IR3 review 1 | (1) INV-GO1-4 and INV-GO1-5 (§2.4): in each window the stations listed within 1.5 d of `tc` are, one for one and each within 2 s (`STATION_TOL` was 30 min), the reference of the window's mode that lies inside the window: under the passage's star-anchored mode the reversal of the C1 longitude (the table's first column; for the node, INV-GO1-5's TT JD 2461620.0237995 and 2446530.6453037), under `LAHIRI` the zero of SE's `LAHIRI` sidereal speed (the LAHIRI column; for the node 2461620.0224541 and 2446530.6452141). Each reference is the printed TT JD, converted to UT with the oracle's ΔT. The texts the test reads change: INV-GO1-4's "one for one and each within 2 s", INV-GO1-5's "are that station, within 2 s, in every window", and the first column of §2.4's rows. (2) `free_reversals` and `test_star_passages`: the first column is now the reversal, the zero of the derivative of `L(t) = calc_ut(t, ipl, SEFLG_SWIEPH \| SEFLG_NONUT)[0] − M(t)`, M = `get_ayanamsa_ex_ut(t, SEFLG_SWIEPH \| SEFLG_NOGDEFL \| SEFLG_NONUT)` under the passage's mode, the derivative a fourth-order central difference with step 1/64 d, scanned every 0.002 d over `tc ± 1.5 d` and bisected to 1 ms; no speed output of SE. It was the zero of `passages3.py`'s speed, which lies up to 23.8 s from the reversal (§2.4's note). Each row's reversal is within 1 s of the printed UT. LAHIRI's stations still lie within 80 s of the reversals (Jupiter 1995: 79.3 s). (3) §5.3, §7.1 item 4, `test_topocentric_edge_on_the_wobble`: phase 0's topocentric reply is decided by SE's noise in both twins, so neither asserts it: drop the phase-0 topocentric reply and the check that the phase-0 grid point lies before U1. Keep the pass-3 reply at phase 0 + 10 min, the pass-1 reply at phase 1 and one geocentric reply from the three starts. **Status (green-up, 2026-12-13): applied** by the oracle twin: `STATION_TOL` is 2 s against `references`, the window's mode's TT JDs converted with the oracle's ΔT; `free_reversals` is the reversal of the C1 longitude (the fourth-order difference with step 1/64 d, scanned every 0.002 d, bisected to 1 ms); `test_topocentric_edge_on_the_wobble` no longer asserts phase 0's topocentric reply. The file passes 50 of 50 against this text (§12 `irgo-g/oracle_r18.out`). |
| R19 | the lead (quiet-machine bench), then the orchestrator (named exceptions); fix round 7, IR3 review 1; fix round 8, IR3 review 2; fixes after Port-C reviews 1 and 2, after the third wave's second review and after the fourth wave's review | §9.3's star-anchored rows: GO1, GO5 and the ledger cost more under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` than under `LAHIRI` since C1, because an evaluation at an instant AC's memo does not hold makes three `get_ayanamsa_ex_ut` calls (AC §2.2.1 (3)), and one at an instant it holds makes none. By in-process figures under load, a first request (the memo empty) of lines 10 to 14 and line 2 costs about 1.4 to 2.8 times `LAHIRI`'s since R21 landed, and 1.5 to 3.0 times with the one-slot memo before it (lines 12 and 13 measured once, in fix round 8). Scaled to the review's low-load in-process `LAHIRI` figures (load 2 to 3.5: 269.4 ms for line 11, 92.7 ms for line 2; §9.3), a first request of line 11 is about 490 to 520 ms against 500 ms (610 to 750 ms with the one-slot memo) and of line 2 about 190 ms against 150 ms (175 to 190 ms by fix round 8's `Map`; 190 to 230 ms with the one-slot memo); lines 10, 12, 13 and 14 and S14's largest GO5 request stay within theirs. The lead's quiet bench (C88, at the end of this row) replaces these bases. R21's memo by instant changes no value. AC applied it (2026-12-13) as a memo of up to 2^16 instants that outlives the request, so the same request sent again costs about 0.8 times `LAHIRI`'s, about 200 to 230 ms and 70 to 80 ms (§9.3, "R21 as landed"). R19 asks the lead to measure lines 2 and 10 to 14 and S14's GO5 request under the three modes on a quiet machine, timing a first request in each round, with the memo emptied before the round: in process by `withUserDeltaT(0, () => 0)`, over IPC by an untimed request under another star-anchored mode sent to the timed request's host, since each engine host keeps its own memo (before lines 10 to 14 on host A as it is, before line 2 on host B with `prefetch: true`); a `LAHIRI` request does not empty it, nor does a request on the other host (§9.3, "How the quiet run times these lines"). Recorded, not judged: a request sent again, since it would hide a miss, and a window moved without emptying the memo, whose cost depends on the memo's history. A moved request finds the refined instants of the round before in the memo (a third of line 2's). With the single table that stood before R23 (3), the memo's cap of 2^16 was below two line-11 requests, so it was cleared partway through about every other moved round of line 11, at up to 16.7% more ayanāṃśa calls than a first request; with R23 (3)'s two tables no moved round counted makes more calls than a first request of its window (§9.3, "R23 (3) as landed"). If a first request of line 11 or of line 2 misses, IR-GO asks the orchestrator to name the series that miss, under these modes, slow series under R-R, as R13 does for topocentric positions. §9.3 records the alternative that changes values, a cheaper rate in AC §2.2.1 (3), which AC and the lead may take instead; IR-GO does not ask for it, because it changes every speed and C1's acceptance would be measured again. No budget or timed test changes. **Ruled by C55 (2026-12-13):** before the quiet run AC takes R23 (3) (the C1 lane), so that the memo is not cleared partway through a request; the quiet run then decides, timed as above. AC took R23 (3) in C1 wave 3 (2026-12-13); a first request of line 11 over 500 ms or of line 2 over 150 ms under these modes is named a slow series under R-R. No budget changes. **The lead's quiet bench of 2026-12-14 (C88)** ran the default settings only: line 2 94.1 ms, line 11 259.0 ms and line 14 24.0 ms, and C88 names no slow series (§9.1). It timed no round under a star-anchored mode, so the measure R19 asks for has not been made, and no series under these modes is named slow. Scaled from these host p95 figures by §9.3's ratios for a first request (1.83 to 1.94 for line 11, 2.05 for line 2), a first request under these modes is about 474 to 502 ms for line 11 against 500 ms and about 193 ms for line 2 against 150 ms; these replace the 490 to 520 ms and 190 ms above. **Ruled by Port-C ruling C125 (2026-12-16):** the final gate's bench times them, by §9.3's method, beside GO5 under topocentric positions and under an unknown time; a row that misses its budget is a slow series under R-R by C55, and no budget changes. |
| R20 | the owner of AC §2.2.1 (`docs/spec/astro-core.md`) and the lead (`docs/plan/SCOPE.md`, C1's parenthesis); fix round 7, IR3 review 1 | AC §2.2.1 "Size" says that the C1 values "equal SE's except within about a day of the Sun's yearly passage of the star" and that "at other times the difference is under 0.01″"; C1 says the same. For δ Cnc that is not so: SE's own `TRUE_PUSHYA` value minus (1), at days from the Sun's 2027 passage (`tc` JD 2461619.07), is +0.48″ one day before it and −0.48″ one day after, and in size 0.24″ at 2 d, 0.12″ at 4 d, 0.060″ at 8 d, 0.034″ at 14 d, 0.023″ at 21 d, 0.016″ at 30 d, 0.0102″ at 45 d and 0.0073″ at 60 d, alike on both sides (§12 `irgo-c4/defl_size.py`; the review's `examples.py`). The difference exceeds 0.01″ for about 45 days on each side. AC's 1 January figures lie about five months from the passage. Please state the size as this fall-off. IR-GO repeats no such claim, and §6.1 shows its effect: C1 moves Saturn's stations 8 and 21 days after a passage by +100 s and +13 s. |
| R21 | the owner of AC §2.2.1's realization (`src/engine/ephemeris.ts`, `starAyanamsaAt`); fix round 8, IR3 review 2 | Memoise (2) and its rate by instant, not in one slot. The memo holds the `{ mean, rate }` that `starAyanamsaAt` computes, under the key the one-slot memo already checks (`seGeneration`, `seState.sid`, `jdUt`), and is bounded so that it does not grow across requests: held for one request (as `withEphemerisMemo` holds the dump's), or cleared at a fixed size above the distinct instants of one request (line 11 under `TRUE_PUSHYA`: 37 340). Why: in a request for several bodies the bodies' scans evaluate the same instants, 32.3% of line 11's 55 174 evaluations and 27.9% of line 2's 16 383, and the one slot misses them because an instant recurs only after a whole body's scan (§9.3 "Shared instants"). It returns the values computed now, so no position, speed, station or reply changes: AC §2.2.1's rule, both twins and C1's acceptance are untouched. By fix round 8's in-process figures it removes 17 to 22% of line 11's time under `TRUE_PUSHYA` and 8 to 14% of line 2's (§9.3). Acceptance: the replies deep-equal with and without it (as §12 `irgo-c5/memo_time.mjs` shows for lines 2 and 10 to 14), the 500-case cross-check with 0 mismatches, and `test/engine/transitSpans.test.ts`, `test/transits/*` and AC's tests passing unchanged. Then R19's quiet run. **Status (2026-12-13): applied** by AC (AC §2.2.1 "Cost"): `ephemeris.ts` `starAyanamsaEntry` and `starAyanamsaAt` keep (2), and its rate once a speed asks for it, by instant, in a memo that outlives the request. As first applied it was one table of up to `STAR_AYANAMSA_MEMO_MAX` = 2^16 instants, emptied when `seGeneration` or `seState.sid` changed or when it was full; since C1 wave 3 it is two such tables (R23 (3), status there). Evidence for IR-GO's keys: the review's check `check-47378` on the tree with the memo (vitest 164 of 164 on IR-GO's three test files, the oracle file 50 of 50, the 100-case cross-check 0 mismatches in `transit-spans-ext` and `transits-ext`), and this fix's check; lines 2, 11 and 14 sent again and after the memo is emptied deep-equal the first reply (§12 `port/c/irgo-fix-r1/probe/memo_first.out`). Because the memo outlives the request, a request sent again is cheaper than a first one; R19's quiet run times a first request (§9.3). The 500-case cross-check is the lead's gate. |
| R22 | IC (owner of `scripts/bench-host.mjs`, IC §14); fixes after Port-C reviews 1 and 2 and after the third wave's second review; needed only if the bench runs lines 2 and 10 to 14 under a star-anchored mode | Under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` AC's memo of the ayanāṃśa (R21) outlives the request, so the bench's unchanged request (`rendererLoop` returns `req` when `vary` is null; lines 2 and 10 to 14 pass none) finds every instant in the memo from round 2 on and times about 0.8 times `LAHIRI`'s cost, against about 1.4 to 2.8 times for a first request (§9.3, "R21 as landed"). If these lines are run under one of these modes, send an untimed request under another star-anchored mode before each timed round, to the host of the timed line. Each engine host is a process with its own memo (`src/main/engineHost.ts`), and `requestRole` (`src/engine-host/protocol.ts`) sends a request with `prefetch: true` to host B and any other to its channel's host: lines 10 to 14 run on host A, and line 2 (`transitLedger`) on host B. The timed request then finds its host's memo under another mode and empties it, so each round is a first request with the memo empty (§9.3, "How the quiet run times these lines"). One body over one day suffices: GO1 of Saturn over `[t0, t0 + 1)` under `TRUE_CITRA` when `TRUE_PUSHYA` is timed, and under `TRUE_PUSHYA` when `TRUE_CITRA` or `TRUE_REVATI` is; sent as it is before lines 10 to 14, and with `prefetch: true` before line 2. Sent without `prefetch` before line 2, it runs on host A and leaves host B's memo as it was, so each round of line 2 after the first is the same request sent again: 0 `get_ayanamsa_ex_ut` calls against a first request's 35 204 (§12 `port/c/irgo-w3-fix2/two_hosts.out`). A `LAHIRI` request does not empty the memo. This replaces the `vary` that moved the window by 0.001 d per round, which the fix after Port-C review 1 asked for: a moved request is not a first request. It finds the refined instants of the round before in the memo (a third of line 2's), and, on the single table that stood until AC took R23 (3) (C55, C1 wave 3), line 11's 37 340 instants filled the memo's 2^16 partway through about every other round, at up to 16.7% more ayanāṃśa calls, where its p95 would have fallen. On the two tables a moved round's calls still depend on the memo's history (§9.3). Under `LAHIRI` the unchanged requests are first requests already, and no change is asked. No budget or timed test changes. **Status (2026-12-14):** the lead's quiet bench (C88) ran these lines under the default settings, so R22 was not needed there; it applies only to a run under a star-anchored mode. |
| R23 | the owner of AC §2.2.1 (`docs/spec/astro-core.md`, `src/engine/ephemeris.ts`); fix after Port-C review 1; (3) ruled by C55 (the C1 lane); (1), (2) and (3) applied by AC in C1 wave 3 (2026-12-13; status at the end of this row) | (1) AC §2.2.1 "Smoothness" gives the largest second derivative of the mean ayanāṃśa (2) as 3.0e-6, 2.8e-6 and 3.7e-6 °/d² (`TRUE_CITRA`, `TRUE_REVATI`, `TRUE_PUSHYA`), from a second difference over 1/64 d. That step reads irregularities of SE's value of about 5e-10°: at 2208-01-08T00:00 under `TRUE_PUSHYA` it gives −3.70e-6, against −1.67e-6 over 1/16 d, −1.53e-6 over 0.25 d and −1.52e-6 over 1 d. Over 0.25 d and 1 d, which agree to 0.2%, the figures on a 0.25-d grid over 1800-02 to 2399-12 are 1.89e-6, 1.88e-6 and 1.96e-6, mostly the star's annual aberration (κω² = 1.685e-6 °/d²) (§12 `port/c/irgo-fix-r1/probe/mpp_all.py`; the review's `port/c/irgo-adv-g1/mpp5.py`). Please recompute (2)'s figures with a step of 0.25 d or 1 d. The figures of (1) stand: the same grid over 0.25 d gives 2.53e-5, 2.49e-5, 2.54e-5 and `LAHIRI` 2.36e-5 (`app_all.py`). No rule, test or tolerance changes. (2) The comment on `starAyanamsaMemo` calls line 11's 37 340 instants those of "the largest request". GO1 accepts all nine grahas, and GO1 with the Moon over 120 years makes about 250 000 evaluations (§9.3), so a larger request empties the memo when it is full on the way. Values are unaffected; please correct the comment to name line 11 as the largest benched request. (3) Fix after Port-C review 2, optional then; **taken by Port-C ruling C55 (2026-12-13): AC applies it before the lead's quiet run (R19)**. IR-GO needs no change for it. The memo was then emptied whole when it was full (`ephemeris.ts` `starAyanamsaEntry` before C1 wave 3). A sequence of distinct requests of line 11's size (37 340 instants, more than half the cap) therefore emptied it partway through about every other request, and the bodies scanned after the clear missed the instants they shared with the bodies scanned before it: up to 16.7% more `get_ayanamsa_ex_ut` calls in that request (§9.3, §12 `port/c/irgo-fix-r2/probe/memo_methods.out`). No value changes. A larger cap alone makes these clears rarer without removing them. Emptying the memo at the start of each request removes them, and the repeated request's gain with them (about 0.8 times `LAHIRI`). A form that removes them and keeps the gain holds two tables: when the current one is full it becomes the previous one and an empty one starts, and a lookup reads both. A request of up to 2^16 instants then never loses its own, at up to twice the heap (a full table of 2^16 entries is 7.3 MiB, §12 `memo_heap.out`). The third wave asked two things of the form AC takes. (i) A change of `seGeneration` or `seState.sid` still empties the whole memo, both tables in the two-table form: R19's quiet run needs this, since it empties the memo so before each timed round (§9.3, "How the quiet run times these lines"). (ii) In the two-table form, a lookup that finds an instant in the previous table copies it into the current one. The third wave called (ii) a need of the quiet run; that was wrong, and (ii) is withdrawn (fix after the third wave's review). A timed round starts on an empty memo, so it finds nothing in the previous table. Without (ii) a request of up to 2^16 instants still computes (2) at most once at each instant; only its rate can be computed twice at one instant, in one case (§9.3, "R23 (3) as landed"). (ii) keeps more of a moved round's gain, up to about 5 points of line 11's (§12 `port/c/irgo-w3/two_tables.out` against `port/c/irgo-w3-fix/landed_r23.out`). Acceptance as R21's: the replies unchanged, the 500-case cross-check with 0 mismatches, and `test/engine/transitSpans.test.ts`, `test/transits/*` and AC's tests passing unchanged. **Status (2026-12-13): (1), (2) and (3) applied** by AC in C1 wave 3 (`docs/spec/astro-core.md` §2.2.1 "Cost" and "Smoothness"; its log entries "The memo (C55: IR-GO R23 (3); R23 (2) and IR-SKY F5)" and "Smoothness (IR-GO R23 (1))"). (1): "Smoothness" prints 1.89e-6, 1.88e-6 and 1.96e-6 on a 0.25-d step, and its κω² as 1.685e-6 °/d² since R24 (1). (2): the comment on `starAyanamsaMemo` names line 11 as "the largest benched request" and names GO4's and a topocentric Moon's larger requests. (3): `starAyanamsaEntry` keeps two tables, a lookup reads both, and a change of `seGeneration` or `seState.sid` empties both, so (i) holds; a hit in the previous table is not copied ((ii), withdrawn above). COMPUTED on the landed engine (§12 `port/c/irgo-w3-fix/landed_r23.out`): no moved round of line 11 (8) or of line 2 (24) makes more calls than the first request of its own window, the replies deep-equal the first requests', and an untimed `TRUE_CITRA` request before a timed one in the same process leaves it a first request (over IPC the untimed request must run on the timed request's host, since each host keeps its own memo: §9.3, "How the quiet run times these lines"). Evidence for IR-GO's keys: this fix's check `check-93074` on the tree with the two tables (vitest 164 of 164 on IR-GO's three test files, `test_transit_spans.py` 50 of 50, lint clean). The lead's quiet bench of 2026-12-14 ran the default settings only (C88; R19). |
| R24 | the owner of AC §2.2.1 (`docs/spec/astro-core.md`, `src/engine/ephemeris.ts`; the C1 lane); (1) fix after the third wave's review, (2) fix after its second review; (1) and (2) applied by AC in the C1 lane (2026-12-14; status at the end of this row) | (1) AC §2.2.1 "Smoothness", recomputed in C1 wave 3 in answer to R23 (1), printed the annual-aberration term as κω² = 1.69e-6 °/d². 20.4955″ × (2π / 365.25 d)² = 0.00569319° × 2.95923e-4 d⁻² = 1.6847e-6 °/d², which is 1.68e-6 to three figures; 1.69e-6 rounds it twice (to 1.685e-6, then to 1.69e-6). IR-GO §1 and R23 print 1.685e-6 °/d². Please print 1.685e-6 °/d² there as well. No value, rule or test changes. (2) The comment on `starAyanamsaMemo` said that a request with at most STAR_AYANAMSA_MEMO_MAX distinct instants "never computes one twice, whatever earlier requests left in the memo". The memo holds (2) and its rate, so "one" reads as an instant's entry. The rate can be computed twice at one instant within such a request, in the one case §9.3 "R23 (3) as landed" names: the request finds the instant in the previous table with no rate yet and computes its rate on that entry (the lookup of `starAyanamsaEntry`, which reads both tables, and the rate of `starAyanamsaAt`), a turn-over later in the same request drops the previous table (`starAyanamsaEntry`, when the current table is full), and a speed asked again at that instant computes (2) and its rate anew. COMPUTED (§12 `port/c/irgo-w3-fix2/rate_case.out`): such a request of 12 distinct instants makes 16 `get_ayanamsa_ex_ut` calls, where the same request on an empty memo makes 14, and its two positions at that instant are equal. AC §2.2.1 "Cost" states the bound precisely: it never computes (2) twice at one instant. Please make the comment read "never computes (2) twice at one instant (its rate twice only in the case IR-GO §9.3 "R23 (3) as landed" names)", or say the same in AC's words. Wording only; no value, rule or test changes. **Status (2026-12-14): (1) and (2) applied by AC in the C1 lane** (`docs/spec/astro-core.md` log entry "Memo wording (IR-GO R24)"), after IR-GO's fourth wave had found both open. (1): §2.2.1 "Smoothness" prints κω² = 1.685e-6 °/d² with the working above. (2): the comment on `starAyanamsaMemo` reads "never computes (2) twice at one instant (its rate twice only in the case IR-GO §9.3 "R23 (3) as landed" names)", and §2.2.1 "Cost" names the rate case in AC's words. No value, rule or test changed. |
| F1 | (finding; corrected in fix round 1) | The spec delta said that LOVA states each double transit as one unbroken period. That misread the article. LOVA prints the split at each of Saturn's retrograde re-entries, with dates: Cancer and Scorpio while Saturn is back in Taurus in 2003, and Pisces while Saturn is back in Gemini in 2005 (§0, V-GO3-02). So both sources read split at re-entries, as TEMPORA's Table A does (rows 2, 5, 8), and GO3 follows them. V-GO3-02 now asserts all of LOVA's printed dates and its two gaps. |

**Merge conditions.** R1 and R2 land before IR-GO's code, and R3 in the same merge or before it. R5 lands only if
S14's judged run of line 2 misses, and §9.2 says why R5 alone could not close a miss. R8 is ruled (Port-C ruling C1)
and applied in both twins, and its acceptance (a)–(e) is met, so GO1 and GO5 are accepted under every ayanāṃśa the
app offers and R11's named exception is withdrawn. R10, R12, R14 and R16 are applied by the oracle twin (checked in
fix round 6), and so is R17 (checked in fix round 7: its test file passed 50 of 50 against fix round 6's text). R18
has landed (green-up, 2026-12-13). From fix round 7 until then the oracle twin's `test_inv_go1_4`, `test_inv_go1_5`
and `test_star_passages` read fix round 6's text and failed on the new one (24 of 50; §12
`irgo-c5/oracle_before.out`), and under C6 IR-GO could not merge. Now `XCHECK=100 check.sh
oracle/tests/test_transit_spans.py oracle/py/transit_spans.py`, run with this spec and the TypeScript tests
(`check-29268`), shows the file passing 50 of 50 and 0 mismatches in `transit-spans-ext` and `transits-ext`, so that
condition is met. Port-C ruling C55 rules R13, R15 and R19: the lead's quiet run decides, and a series that misses
its budget there is named a slow series under R-R; no budget changes. R13's remedy (1) stays S18's to take. R21 has
landed (AC, 2026-12-13), and so has R23 (3), which C55 has AC take before the quiet run (C1 wave 3, 2026-12-13). The
lead's quiet bench of 2026-12-14 ran under the default settings, and C88 names no slow series on its figures (§9.1). A
run under the star-anchored modes times a first request in each round, with the memo emptied before the round (§9.3),
and R22 applies only if the bench runs these lines under one of those modes. R20, R23 (1)
and (2) and R24 change wording in AC's files (R20 also in the lead's), and R23 (3) changed how AC's memo is kept; R23
and R24 are applied, none changes a value, and IR-GO needs no change for them.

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
- **D7. Lookback.** 400 d before `t0`, clipped at `jdUtMin`. A run already under way at `jdUtMin` counts from 1 at its
  first crossing after `jdUtMin`, so its pass 1 can be retrograde and its pass 2 direct (§7.1 item 4 (b)): the one
  exception to INV-GO5-2's "pass 2 is retrograde" and to INV-GO5-4's pass 3. This affects only windows that start
  before `jdUtMin` + 400 d (JD 2378896.548, 1801-02-05T01:09:07Z). No warning is added.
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
- **D12. An edge touched at a station (F9, fix round 4).** Under an unknown time an edge of a graha's day range can be
  its longitude at a station inside the day. The graha only touches it there, and whether the scan sees the touch is
  noise. The run therefore drops the scan's crossings of that edge in the birth day and counts the pair at the station
  that the geometry gives: direct then retrograde at a retrograde station, the reverse at a direct one. This is the
  triple-pass reading, and under geocentric positions the passes of a planet's later contacts no longer depend on the
  window start (not under topocentric positions: F11, §5.3). The touched edge
  is found by UT-7.1(a)'s own comparisons, evaluated again at the stations: the reported `lo` and `hi` are normalised
  and lose the last bits (Mercury on 2026-07-24: `hi` = 82.11746897751823 against `endLon` = 82.11746897751829, its
  longitude at U1), so comparing them with the ends bit for bit would misread an end as a station. Considered and not
  taken: dropping the touched edge's crossings without the pair (the return after a retrograde station would then be
  pass 1, though it is the loop's third passage), and reading the station's direction from the scan's located
  stations (they come from the geocentric predicate, while UT-7.1(a)'s stations come from the chart's position
  function, topocentric under topocentric positions).
  - **Fix round 5 (F10).** The bit-for-bit comparison and the day's own stations left a band of seconds about U0 and
    U1 where SE's noise still decided the touch and the scan's crossings. §5.1 step 4 now compares with a tolerance
    of 1e-9° and adds a station up to 5 min outside the day, and §5.2 step 5 drops the touched edge's crossings within
    10 min of the station as well as within the day ± 1 s. The figures come from SE's noise (s.d. 7.5e-12°) and
    Saturn's least `|v′|` (1.60e-3 °/d², §1): beyond 5 min from a station the crossing at an end of the day is placed
    within 0.12 s per s.d. of the noise, and the touch's crossings lie within 5 min of the station, half the drop
    margin. Considered and not taken: naming the band an accepted exception, as the known-time departure's is
    (§5.2 step 5). Under an unknown time the band is reached by ordinary births at a zone's midnight, and the remedy
    needs no data the natal chart does not have. The known-time band is unchanged: there the natal point is one
    instant's longitude, and a return across a station seconds later is a real contact, listed when the scan sees it.
- **Closed: retrograde re-entries split the double transit (F1).** Both sources read show the split: TEMPORA's Table
  A and LOVA's dated periods (V-GO3-02). GO3 splits there. RAO itself remains unread, so GO3 stays `unverified`.

---

## 12. COMPUTED evidence (scratch scripts under `$SCRATCH`, a throwaway working folder)

| Script | What it measures | Result used |
|---|---|---|
| `$SCRATCH/irgo/loops.py` | retrograde loops of Ma Me Ve Ju Sa, geocentric Lahiri, 1800–2400; per loop the stations, the arc and the shadow (λD reached before the R station to λR reached after the D station); the gap between consecutive loops' arcs | loops Me 1 890, Ve 375, Ma 281, Ju 549, Sa 579; largest arc Ma 19.51°; longest shadow Me 59, Ve 112, Ma 216, Ju 301, Sa 338 d from daily samples plus 1 d (an upper bound; §5.3 prints the review's bisected `shadows.py` figures); least gap Me 88.8°, Ve 551.7°, Ma 373.9°, Ju 19.9°, Sa 4.67° (§5.3) |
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
| `$SCRATCH/irgo-r2/passages.py` (fix round 2) | `tc` of seven δ Cnc passages (the steepest fall of SE's own SIDM 29 ayanāṃśa, with the deflection, 0.01-d grid); the sign changes of SE's TRUE_PUSHYA sidereal speed, of the deflection-free speed and of LAHIRI's within 1.5 d, every 0.002 d | Mars 2033 and Mercury 2065 in INV-GO1-4 (§2.4); confirms the earlier five |
| `$SCRATCH/irgo-r2/spica_passages.py`, `revati_passages.py` (fix round 2) | Sun–Spica and Sun–ζ Psc passages 1900–2100 with Ma, Ju or Sa stationing within 1.5 d: the stations of SE's sidereal speed under the mode, of the deflection-free speed and of LAHIRI's | the TRUE_CITRA shifts of 0–23 min (§1); the Spica and ζ Psc passages of §2.4 |
| `$SCRATCH/irgo-r2/realize.py` (fix round 2) | at eight instants: SE's true and mean TRUE_PUSHYA ayanāṃśa against δ Cnc from `fixstar2_ut` with and without `SEFLG_NOGDEFL`, `SEFLG_NONUT`; SE's sidereal Jupiter against its tropical apparent longitude minus the true ayanāṃśa | R8's account of how SE forms these modes (0.000″) |
| `$SCRATCH/irgo-r2/tempora_anchor.py` (fix round 2, written independently of the review's `tempora_fit.py`) | each of TEMPORA's nine printed minutes against four realizations of a δ Cnc = 106° anchor; the crossings under SE SIDM 29 and the aberration-free anchor | §6.1 "The page's anchor"; R8's second question |
| `$SCRATCH/irgo-r2/truenode_p.py` (fix round 2) | V-GO5-06's seven crossings of P = 351.428114 itself: the ledger's pieces on the window's 0.25-d grid, and a plain 0.002-d scan | V-GO5-06's instants; P's margins 5.0″ … 175.1″ |
| `$SCRATCH/advgo-r2-astro/probe2.mjs`, `probe5.mjs` (the review's, fix round 2) | Saturn's contacts with its own natal point for births seconds before its station of 2026-07-26 | §5.2 step 5's station noise band; §7.1 item 4's test |
| `$SCRATCH/advgo-r2/unk.mjs`, `unk2.mjs` (the review's, fix round 2) | GO5 on `unknownTime`: each graha's contacts with its own edges after U1 | F7 |
| `$SCRATCH/irgo/bench.sh` → `bench1.out`; `$SCRATCH/irgo-r1/bench-cached.sh` → `bench3.out` | `scripts/bench-host.mjs` on a private copy of the build in a shared e2e run slot; the second takes a given build of the shared build cache | §9.2's host-B runs of line 2, and lines 10–14 |
| `$SCRATCH/irgo/probe/ledger36.mjs`, `ledger36b.mjs` | line 2 in-process; per-body shares; the 120-year ledger of Ma Ju Sa Ra Ke (an upper bound for line 11: 507.7 ms median at load 26) | §9.2 |
| `$SCRATCH/irgo-r3/tn_bound.py` → `tn_bound.out` (fix round 3) | SE's true node 1900–2100: every station of its tropical speed (0.01-d scan, bisected) and `\|v′\|` there | 10 828 stations; least `\|v′\|` 1.88e-4 °/d², median 1.70e-2; counts below each mode's `\|ā″\|` (§1, F8) |
| `$SCRATCH/advgo-r3-astro/truenode_pushya.py` → `tn_pushya.out`, `tn_revati.out`, `tn_citra.out` (the review's, round 3) | at each of 201 passages of δ Cnc, ζ Psc and Spica, 1900–2100: the true node's reversals within 1 d under SE's speed and the deflection-free one, every 0.002 d | 43, 6 and 0 passages with different counts (§1, §2.3, F8) |
| `$SCRATCH/irgo-r3/probe_tn.mjs` (the review's `probe_tn.mjs`, re-run in fix round 3) → `probe_tn.out` | GO1's true-node stations near seven passages, 24 hourly phases of 40-d windows, under `TRUE_PUSHYA`, `TRUE_REVATI` and LAHIRI | §2.3's example, F8 |
| `$SCRATCH/irgo-r3/passages3.py` → `passages3.out` (fix round 3) | at INV-GO1-4's passages, Jupiter 1995 and the two true-node passages: the sign changes of SE's speed under the mode, of the deflection-free speed and of LAHIRI's within 1.5 d of `tc`, bisected to 0.01 s; `tc` of Jupiter 1995 and 2027 | §2.4's tables and INV-GO1-5; the test's stations until fix round 7. Its "deflection-free speed" is SE's tropical speed, nutation included, less a 0.01-d difference of the star with `SEFLG_NOGDEFL`: two rates of nutation that do not cancel, so its zeros lie up to 23.8 s from the reversal (§2.4's note; replaced by `irgo-c4/reversals.py`) |
| `$SCRATCH/irgo-r3/invwin3.py` → `invwin3.out` (fix round 3) | §7.1 item 1's three 36-month windows under `TRUE_PUSHYA`: the passages of δ Cnc in them with Ma–Sa reversing within 1.5 d | only the polar window: Jupiter 1995, Saturn 1997 (§2.4 INV-GO1-1) |
| `$SCRATCH/irgo-r3/inv4count.mjs` → `inv4count.out` (fix round 3) | INV-GO1-4's test restated: per failing passage, the windows whose stations near the passage are not the planet's, and those not equal to the ledger | §2.4's table of counts |
| `$SCRATCH/irgo-r3/tempora_anchor3.py` → `tempora_anchor3.out` (fix round 3) | `tempora_anchor.py` with two more anchors: the star's mean place of date (`SEFLG_NOABERR \| SEFLG_NOGDEFL \| SEFLG_NONUT`) against the planet's true longitude, and both without nutation; the fitted constant and the crossings with it taken out | §6.1's 0.4″ fit and its +0.2 … +0.8 min; R8's second question |
| `$SCRATCH/irgo-r3/v5.mjs`, `angles.mjs` (fix round 3) | the engine's `unknownTime` day range, Moon edges, Jupiter's contacts and stations (V-GO5-05); the reference and polar charts' Lagna, Moon and Venus | V-GO5-05; the printed two-decimal longitudes |
| `$SCRATCH/irgo-rev3/probe/truenode.mjs`, `s14shape.mjs`, `topo36.mjs`, `ledger36.mjs` (the review's, round 3); `$SCRATCH/irgo-r3/split.mjs` → `truenode_budget.out`, `split.out` (fix round 3, the first re-run at load 34) | the bench lines under true nodes and topocentric positions; GO1 split into Ma Ju Sa and Ra Ke | §9.2, §9.3, R13 |
| `$SCRATCH/irgo-r4/ut_touch.mjs` → `ut_touch_Me_2026-06-29.out`, `ut_touch_Sa_2026-07-27.out`, `ut_touch_Me_2026-07-24.out` (fix round 4) | the engine: the stations of Mercury and Saturn in mid-2026 (`find`); for an unknown-time birth at Chennai whose day holds one, the day range, the touched edge and GO5 of the graha against its own point from 24 hourly window starts | INV-GO5-6: every phase lists the same contacts and passes (Mercury's R station 2026-06-29T17:34:30Z, D station 2026-07-23T22:58:44Z; Saturn's R station 2026-07-26T18:57:34Z) |
| `$SCRATCH/irgo-r4/ut_notouch.mjs` → `ut_notouch_*.out` (fix round 4) | the same with the touches removed, D11 alone | two replies over the 24 phases for Mercury 2026-06-29 and Saturn 2026-07-27 (the review's split, F9), one for Mercury 2026-07-24 |
| `$SCRATCH/irgo-r4/mut/` (fix round 4): `transitSpans.noD9.ts`, `transitSpans.noTouch.ts`, `vitest.mut.config.mjs` (the review's redirect) → `noD9.out`, `noTouch.out` | the engine with D9's `c !== departure` removed, and with D12's touch block removed, against this round's tests | noD9: 14 failures (INV-GO5-4 on every known-time case, R0091); noTouch: the two retrograde-station cases of INV-GO5-6 fail |
| `$SCRATCH/irgo-r5/probe.mjs` with `cases.json`, `cases2.json`, `topo.json`, `tn.json` → `geo.out`, `geo2.out`, `topo.out`, `tn.out` (fix round 5) | the engine: for unknown-time births whose day lies within seconds of a station, the arc, the points with their touch and GO5 of the graha against its own edges from 24 hourly window starts; default, topocentric and true-node settings | geocentric: one reply from all 24 starts at each of the 13 births of `cases.json` and 7 of `cases2.json` (Saturn and Jupiter, stations 3.7 s to 6 min from U0 or U1, and fix round 4's three); topocentric: two replies at 4 of 7 charts, Saturn at Chennai 2026-07-26 as §5.3 gives it; true node: one reply at 3 charts (§5.1 step 4, §5.3, INV-GO5-6) |
| the review's `$SCRATCH/advgo-c2-astro/`: `probe4.mjs` → `zone_cases.out`; `tokyo.py`; `near_midnight.py`; `shadows.py` → `shadows_sid.out`, `shadows_trop.out`; `topo_st.py` (Port-C round 2) | the engine before fix round 5 at the Tokyo, Kolkata and Berlin births; SE's noise near Saturn's 2010-01-13 station (s.d. of the second differences at 0.05-s steps); Saturn and Jupiter stations near a whole or half hour UT, 1950–2100; each loop's shadow with each crossing bisected, 1800–2400; topocentric speed sign changes within a day | F10's splits and the noise s.d. 7.5e-12°; F10's real dates; §5.3 item 4's shadows Me 57.3, Ve 110.7, Ma 214.6, Ju 300.1, Sa 336.5 d (Lahiri; tropical within 0.2 d); F11's three stations in a day |
| `$SCRATCH/port/c/advgo-c1-astro/ut_station.mjs`, `ut_station_oracle.py`, `runs.py`, `tn_near.py`, `stations.py`; `$SCRATCH/irgo-rev-r1/perf/unk2.mjs`, `nullpts.mjs`, `mut/` (the review's, fix round 4) | the station-edge split in both twins; single-level runs against loop shadows; close true-node station pairs; SE's stations at the passages; GO5's cost under an unknown time; the `null` points; the D9 mutation | F9, §5.3 item 4, §1, §9.3, §5.2's refusals, §7.1 item 4 |
| `$SCRATCH/irgo-c3/inv4c1.mjs` → `inv4c1.out` (fix round 6, Port-C ruling C1) | the engine: INV-GO1-4's and INV-GO1-5's check restated at the thirteen passages of §2.4 under their star-anchored modes: pairs of the 29 windows that disagree, the largest difference of two windows' ends, windows with other stations than the table's, windows not equal to the ledger, and every station listed within 1.5 d of `tc` with its offset from the table's | 0 of 406 pairs at every passage (largest 0.78 s, Saturn 1956); 0 windows with other stations; GO1 equals the ledger in all 29; stations within 23.8 s of the table's first column as it then stood, `passages3.py`'s zeros (Saturn 1997), 9.6 s (Saturn 1956), 3.3 s (Saturn 1918) and 1.8 s elsewhere: the column's own distance from the reversal, not GO1's (fix round 7, §2.4; §1, §2.3, R8) |
| `$SCRATCH/irgo-c3/polar.mjs`, `examples.mjs` → `polar.out`, `examples.out` (fix round 6) | the engine under `TRUE_PUSHYA`: the polar state's 36-month GO1 and ledger stations near 1995-08-01 and 1997-08-01; §2.3's former examples (Jupiter's `vakra` from three starts near 2090-08-01, Saturn's stations from 2026-06-21T07:00Z and 08:00Z) | 1995-08-02T16:54:06.946Z and 1997-08-01T16:14:00.062Z in both; Jupiter `[[t0, JD 2484634.6861)]` from all three starts; Saturn 2026-07-26T19:04:34Z alone, in GO1 and in the ledger (§2.3, §2.4 INV-GO1-1) |
| `$SCRATCH/irgo-c3/ingress_c1.py` → `ingress_c1.out`; `vgo104.mjs` → `vgo104.out`; `dt.mjs`; `shift.py` → `shift.out` (fix round 6) | V-GO1-04's window under `TRUE_PUSHYA`: pyswisseph alone with AC §2.2.1 (2)–(4) (C1) beside SE's `SEFLG_SIDEREAL`, stations and sign crossings bisected to 1 ms; the engine's GO1 over the same window; the two ΔT; the deflection term's rate and Saturn's `\|v′\|` at its two stations | §6.1's C1 instants (C1 − SE: −5.1 s to +0.5 s at the ends, +100.2 s and +13.1 s at Saturn's two retrograde stations, predicted 100.1 s and 13.5 s); the engine 0.36–0.59 s earlier, its ΔT 0.35–0.58 s larger |
| `$SCRATCH/irgo-c3/var/` (`irgo-arb/xvar.sh`), `$SCRATCH/irgo-c3/x500/` (`irgo-arb/x500.sh`) (fix round 6) | the variant sweep of §8.2 (100 cases, seed 4242, × 6 patches) and the 500-case `transit-spans-ext` cross-check (seed 4242), both twins | 600 cases, 0 mismatches, no nulls; R0044#p5 Jupiter's 3 retrograde spans in both. 500 cases, 0 mismatches (contacts 3 545 leaves, `t_jd` max \|diff\| 9.779e-09 d) (§8.2, R8 (b), (c)) |
| `$SCRATCH/irgo-c3/geo.out`, `geo2.out` (fix round 6, `irgo-r5/probe.mjs` re-run on `cases.json`, `cases2.json`) | F10's 20 geocentric births, 24 hourly window starts each | one reply at every birth, identical to fix round 5's `geo.out` and `geo2.out` (§5.1 step 4, INV-GO5-6) |
| `$SCRATCH/irgo-c4/reversals.py` → `reversals.out` (fix round 7) | pyswisseph alone, at the thirteen passages of §2.4 and INV-GO1-5: the reversal of the C1 longitude (the zero of a fourth-order difference, step 1/64 d, of `calc_ut(…, SEFLG_NONUT)[0] − M`), the zero of AC §2.2.1 (4)'s speed, the zero of `passages3.py`'s speed and the zero of SE's `LAHIRI` sidereal speed, each by a 0.002-d scan of `tc ± 1.5 d` bisected to 1 ms, in UT and TT; SE's own ayanāṃśa rate and C1's at `tc` | §2.4's first and LAHIRI columns and INV-GO1-5's TT JDs; (4)'s zero −1.23 s to +0.74 s from the reversal; `passages3.py`'s +23.8 s (Saturn 1997), +9.1 s (Saturn 1956), +2.4 s (Saturn 1918), under 1 s elsewhere; C1's rate at `tc` +1.3e-5 to +7.1e-5 °/d against SE's −1.4e-2 to −1.5e-2 under `TRUE_PUSHYA` |
| `$SCRATCH/irgo-c4/stations.mjs` → `stations.out` (fix round 7) | the engine: GO1's stations within 1.5 d of `tc` in each of INV-GO1-4's 29 windows at the thirteen passages, under the passage's mode and under `LAHIRI`, against `reversals.py`'s TT converted with the engine's ΔT | every window lists the reference's count; largest distance 0.95 s (Saturn 1956, both modes), 0.92 s (Saturn 1918), under 0.8 s elsewhere (§2.4, INV-GO1-5, the 2-s check) |
| `$SCRATCH/irgo-c4/edges.mjs` → `edges.out` (fix round 7) | the engine: GO5 of the graha against both of its own edges from phase 0 at INV-GO5-6's seven births | each edge, touched or not, has contacts in the reply (1 to 3); the untouched edge's first contact after the day (§7.1 item 4) |
| `$SCRATCH/irgo-c4/defl_size.py` → `defl_size.out` (fix round 7) | SE's own `TRUE_PUSHYA` ayanāṃśa minus AC §2.2.1 (1) at 0.5 to 150 days either side of the Sun's 2027 passage of δ Cnc | 0.48″ at 1 d, 0.060″ at 8 d, 0.0102″ at 45 d, 0.0073″ at 60 d (R20) |
| `$SCRATCH/irgo-c4/oracle7.out` (fix round 7) | the oracle twin's `oracle/tests/test_transit_spans.py` (pytest) against this text, before R18 | 26 of 50 pass; the 24 failures are checks of the spec's old text (the 30-min phrases of INV-GO1-4 and INV-GO1-5, §2.4's first column), and their computed checks pass (the review log, fix round 7) |
| `$SCRATCH/irgo-c4/cost.out` (fix round 7; the review's `cost.mjs` and `ledgerc1.mjs` re-run, load 10 to 11) | line 11 under the four modes interleaved, 7 repetitions; line 2 and S14's largest GO5 request under `LAHIRI` and `TRUE_PUSHYA` | line 11 388.5, 968.5, 960.7, 948.7 ms (`LAHIRI`, `TRUE_PUSHYA`, `TRUE_CITRA`, `TRUE_REVATI`); line 2 119.4 and 299.7 ms; S14's GO5 44.7 and 102.4 ms (§9.3, R19) |
| the review's `$SCRATCH/port/c/ir3/go-adv-astro/` (`cost.mjs`, `cost2.mjs` → `cost.out`; `passages.py`, `nutrate.py`, `tc_def.py`, `examples.py`, `vgo104.py` with `c1lib.py`) and `$SCRATCH/port/c/ir3/irgo-adv-r1/` (`perfc1.mjs`, `ledgerc1.mjs`, `percall.mjs`, `sepercall.py`, `topo0.mjs`) (IR3 review 1) | the bench lines under the star-anchored modes; per-evaluation costs; the reversal against `passages3.py`'s column and the nutation rates behind it; `tc` under SE's own SIDM 29 and under C1; the deflection's fall-off; V-GO1-04 under C1 and SE; the topocentric phase-0 grid point against U1 | §9.1, §9.2, §9.3, R19; §2.4's note (4.70e-7 °/d, 23.4 s); §2.4's `tc` (C1's least rate positive); R20; §6.1's 2 s; §5.3's phase 0 (0.28 ms after U1, 2.8e-13° above the edge) |
| `$SCRATCH/irgo-c5/oracle_before.out` (fix round 8) | the oracle twin's `oracle/tests/test_transit_spans.py` (`python -I`) against fix round 7's text, before R18 | 24 failed, 26 passed: `test_inv_go1_4` (19), `test_inv_go1_5` (4) and `test_star_passages` (1). Every failing check reads the spec's text: INV-GO1-4's 30-min phrase in the 23 cases that run `check_window_starts`, INV-GO1-5's in its 4, and nine rows of §2.4's first column; the computed checks pass (§2.4, §10 merge conditions) |
| `$SCRATCH/irgo-c5/dt_engine.mjs` → `dt_engine.out`; `dt_py.py` → `dt_cmp.out` (fix round 8) | the engine's ΔT (`sweDeltaTSeconds`, SE 2.10.04) and pyswisseph 2.10.03's `deltat` at the TT JDs of §2.4 and INV-GO1-5, at V-GO1-04's window ends and at three instants of 2026 | engine minus pyswisseph +0.966 s at Mars 2033, +0.643 s at Mercury 2065, +0.511 s at Jupiter 2078, −0.450 s at Saturn 1956, +0.445 s at the node's 2027 station, within 0.03 s at the other six; 2026: the engine 69.05 to 69.14 s, pyswisseph 68.80 to 68.90 s (§2.4, §6 head) |
| `$SCRATCH/irgo-c5/memo_count.mjs` → `memo_count.out` (fix round 8) | the engine under `TRUE_PUSHYA`, with an in-memory Vite transform of `ephemeris.ts` that records `starAyanamsaAt`'s instants (no repository file changed): calls and distinct instants for line 11 with its five bodies together and each alone, and for lines 2, 10 and 14 | line 11: 55 174 calls at 37 340 instants (32.3% repeats); Ma, Ju and Sa alone 0%, Ra with Ke 3.5%; the union of the bodies' instants is the request's; line 10 32.3%, line 14 29.8%, line 2 27.9% (§9.3) |
| `$SCRATCH/irgo-c5/memo_time.mjs` → `memo_time.out`, `memo_time2.out` (fix round 8, load 10 to 12) | lines 2 and 10 to 14 in process (lines 12 and 13 in the second run only): `LAHIRI`, `TRUE_PUSHYA` with the one-slot memo and `TRUE_PUSHYA` with a `Map` memo by instant (an in-memory Vite transform), interleaved, 7 repetitions; the two `TRUE_PUSHYA` replies compared with `isDeepStrictEqual` | replies equal on every line; line 11 −17% and −19% (ratio 2.48 → 2.07, 2.58 → 2.09), line 2 −11% and −14%, line 14 −22% and −18% (§9.3, R21) |
| `$SCRATCH/irgo-c5/phrases.py` (fix round 8) | every string literal of `oracle/tests/test_transit_spans.py` (25 characters or more, and adjacent literals joined) looked up in this spec's whitespace-normalized text before and after fix round 8's edits; R18's two new phrases; the stamps and JDs of the old text | 895 literals, none whose presence changed; R18's phrases present; no stamp or JD lost |
| the review's `$SCRATCH/port/c/ir3/irgo-adv-r2/` (`memo.mjs`, `memo_one.mjs`, `memo2.mjs`, `dt.mjs`, `dt2026.mjs`, `rev_check.py`) and `$SCRATCH/advgo-ir3r2/` (`rev.py` → `rev.out`) (IR3 review 2) | the shared instants and the memo by instant; the two ΔT models; §2.4's references recomputed | `memo.out`: the shares of `memo_count.out`, and 28.1% to 32.5% under `TRUE_CITRA`; `memo_one.out`: Saturn alone 0%; `memo2.out`: line 11 −22% (2.32 → 1.81), line 2 −8% (2.24 → 2.05), replies equal; `rev.out`: the eleven TT JDs of §2.4's first column and INV-GO1-5's reproduced to 1e-7 d, the LAHIRI column within 0.44 s |
| `$SCRATCH/irgo-g/oracle_r18.out`; `IR-GO.before.md` with `irgo-c5/phrases.py`; `xcheck100.log` (the green-up, 2026-12-13) | the oracle twin's `oracle/tests/test_transit_spans.py` (`python -I`) against this text after R18; every phrase the oracle test reads, before and after the green-up's edits; the 100-case cross-check (`check-29268`, seed 4242) | 50 passed, before and after the edits; 918 literals compared, 0 changed, no stamp or JD lost; `transit-spans-ext` and `transits-ext` 0 mismatches (the run's only mismatch is `series-ext.transit.elongation[*].sense`, IR-SU's leaf, C30) |
| `$SCRATCH/port/c/irgo-fix-r1/probe/memo_first.mjs` → `memo_first.out` (fix after Port-C review 1, load 4 to 7) | lines 11, 14 and 2 in process on the shipped engine with R21's memo (no transform): `LAHIRI`; `TRUE_PUSHYA` with the same request again, with the memo emptied first (`withUserDeltaT(0, () => 0)`) and with the window moved 0.001 d per round; interleaved, 5 repetitions; the replies sent again and after emptying compared with the first (`isDeepStrictEqual`) | line 11 0.84, 1.94 and 2.15 times `LAHIRI` (287.6 ms); line 2 0.83, 2.05 and 1.62 (96.7 ms); line 14 0.83, 1.44 and 1.37 (24.9 ms); replies equal (§9.3 "R21 as landed", R19, R21) |
| the review's `$SCRATCH/port/c/green/irgo-r1-adv/` (`memo_warm_empty.mjs`, `memo_warm_cold.mjs`, `memo_landed.mjs`, `clip_probe.mjs`) (Port-C review 1) | lines 11, 14 and 2 with R21's memo sent again, after emptying and with a moved window; the contacts of the D7 test before this fix | line 11 0.74 to 0.82 again, 1.83 emptied, 2.16 moved; line 2 0.76 to 0.87 again, 2.05 emptied, 1.78 moved; the old D7 request has no contact in its clipped lookback (§7.1 item 4) |
| `$SCRATCH/port/c/irgo-fix-r1/probe/loops2.mjs` → `loops2.out`; `mutant.mjs` → `mutant.out` (fix after Port-C review 1) | Saturn's stations and their longitudes near `jdUtMin` under the default settings; the crossings of 105° and 120° from `jdUtMin` and from `t0` alone, with GO5's contacts; the new D7 requests under two mutants of `transitSpans.ts` (an in-memory transform: `lo = t0` always, and `lo = t0` whenever the lookback leaves the range) | the stations and crossings of §7.1 item 4; shipped: 120° from + 300 d retrograde 2, direct 3, 105° from + 10 d retrograde 1, direct 2, from + 100 d direct 2; both mutants: retrograde 1, direct 2 and direct 1, so the test fails on each |
| `$SCRATCH/port/c/irgo-fix-r1/probe/mpp_all.py` → `mpp_all.out`; `app_all.py` → `app_all.out` (fix after Port-C review 1; pyswisseph 2.10.03) | the largest second derivative over 1800-02 to 2399-12 on a 0.25-d grid of the mean ayanāṃśa (2) of the three star-anchored modes (second differences over 0.25 d and 1 d) and of the true ayanāṃśa (1) and `LAHIRI`'s (over 0.25 d); the second difference at 2208-01-08T00:00 under `TRUE_PUSHYA` over four steps | (2): 1.89e-6, 1.88e-6, 1.96e-6 °/d², the two steps agreeing to 0.2%; (1): 2.53e-5, 2.49e-5, 2.54e-5, `LAHIRI` 2.36e-5; at 2208-01-08 −3.70e-6 over 1/64 d, −1.67e-6 over 1/16 d, −1.53e-6 over 0.25 d and −1.52e-6 over 1 d (§1, R23) |
| `$SCRATCH/port/c/irgo-fix-r2/probe/memo_methods.mjs` → `memo_methods.out`; `moved_shared.mjs` → `moved_shared.out`; `memo_heap.mjs` → `memo_heap.out` (fix after Port-C review 2, load 6) | lines 11, 2 and 14 under `TRUE_PUSHYA` on the bench chart, in one process with one memo, with an in-memory Vite transform of `ephemeris.ts` that counts `get_ayanamsa_ex_ut` calls and the clears of a full memo, or records the instants asked of the memo (no repository file changed): per request, the same request after `withUserDeltaT(0, () => 0)`, after an untimed one-day GO1 Saturn request under `TRUE_CITRA` and after an untimed `LAHIRI` request of the same line; the window moved by 0.001 d per round without emptying (line 11 8 rounds, lines 2 and 14 24) and with emptying; the replies after either way of emptying and after the `LAHIRI` request compared with the first (`isDeepStrictEqual`); the instants a moved request shares with the round before and their distance to the reply's instants; the heap of a full memo of 2^16 entries | a first request: line 11 112 020 calls at 37 340 instants, line 2 35 204 at 11 812, line 14 5 289 at 1 841, the same after either way of emptying; after a `LAHIRI` request, 0 calls; moved without emptying, line 11: 4 of 8 rounds clear the memo, 115 347 to 130 686 calls, the others 106 476 to 112 038 (the first round 112 038); line 2: the first round 35 224, then 23 460 to 24 481 calls, except round 9, 33 547 after a late clear, and the 3 rounds that clear the memo (one in 8), 28 560, 37 368 and 35 811; line 14: the first round 5 323, then 4 440 to 4 557; moved and emptied within 0.7% of a first request of the unmoved window (line 14 5 317 to 5 323 against 5 289; lines 11 and 2 within 0.1%); shared with the round before 5.5%, 33.4% and 17.6% of the instants; a full memo 7.3 MiB; the compared replies equal the first (§9.3, R19, R22, R23) |
| `$SCRATCH/port/c/irgo-w3/two_tables.mjs` → `landed.out`, `two_tables.out` (third wave, load 8 to 9; run against `ephemeris.ts` as it stood before AC's change of 2026-12-13 20:06, the single table. The script patches that file's lookup `m.at.get(jdUt)`, which the two-table code no longer has, so it does not run against the current file) | lines 11 and 2 under `TRUE_PUSHYA` on the bench chart, the window moved by 0.001 d per round without emptying the memo (line 11 8 rounds, line 2 24), each round's calls compared with the first request of its own window (the memo emptied) and its reply with that request's (`isDeepStrictEqual`); in-memory Vite transforms of `ephemeris.ts` (no repository file changed): `landed`, the memo as shipped then (the single table), counting its clears; `twoTables`, R23 (3)'s two tables with the copy of (ii), which AC did not take: the current one turned over to the previous one when it holds 2^16 instants, a lookup reading both and copying a hit in the previous table into the current one, both emptied when `seGeneration` or `seState.sid` changes | `landed`: every count as `memo_methods.out`; above its window's first request in 4 of line 11's 8 rounds (+3.0% to +16.6%) and 2 of line 2's 24 (+1.7%, +6.1%). `twoTables`: 0 of 8 and 0 of 24 above it; from the second round on line 11 5.4% to 5.8% and line 2 32.7% to 33.9% below it; turn-overs in 4 and 3 rounds. The replies deep-equal the first requests' in both forms (§9.3, R23 (3)) |
| `$SCRATCH/port/c/irgo-w3-fix/landed_r23.mjs` → `landed_r23.out` (fix after the third wave's review, load 10 to 14; against `ephemeris.ts` with R23 (3) as landed) | the same rounds as `two_tables.mjs`, in one process with one memo, on the landed two tables with no copy of a previous-table hit, by an in-memory Vite transform that only counts (no repository file changed): per request, `get_ayanamsa_ex_ut` calls, turn-overs, hits in the previous table, (2) computed a second time at one instant and a rate computed a second time at one instant; then, for lines 11 and 2, a first request, the same request after an untimed GO1 Saturn request over `[t0, t0 + 1)` under `TRUE_CITRA`, and after an untimed `LAHIRI` request of the same line | no moved round above the first request of its own window: line 11 0 of 8 (0.0% to 5.8% below it; turn-overs in rounds 2, 4, 6 and 8), line 2 0 of 24 (0.0% to 33.9% below; turn-overs in rounds 8 and 17, round 17 4.6% below); (2) computed twice at one instant in no request, a rate twice in none; the first requests turn no table over and find nothing in the previous table; after the `TRUE_CITRA` request line 11 112 020 calls and line 2 35 204, as a first request, with no turn-over or previous-table hit; after the `LAHIRI` request 0 calls; every reply deep-equal to the first request's (§9.3, R23) |
| `$SCRATCH/port/c/irgo-w3-fix2/two_hosts.mjs` with `host.mjs` → `two_hosts.out` (fix after the third wave's second review, load 4 to 7) | two forked processes, each loading the engine once through a Vite module runner with an in-memory transform that counts `get_ayanamsa_ex_ut` calls (no repository file changed), stand for the app's two engine hosts; each request goes to the process `requestRole` (`src/engine-host/protocol.ts`) names. Line 2 (`transitLedger`, the nine grahas, 36 months) under `TRUE_PUSHYA`, three rounds each after an untimed request under `TRUE_CITRA`: (a) GO1 of Saturn over `[t0, t0 + 1)` without `prefetch`, (b) the same with `prefetch: true`, (c) `transitLedger` of Saturn over one day | (a) the untimed request on host A, line 2 on host B: 35 204 calls in round 1, 0 in rounds 2 and 3; (b) the untimed request on host B (15 calls): 35 204 in each round; (c) on host B (7 086 calls): 35 204 in each round; every reply equal to round 1's (§9.3, R19, R22) |
| `$SCRATCH/bench-1214/bench.log` (the lead's quiet bench, 2026-12-14, `npm run bench:host`, 11 cores, load average 2.5, 3.3, 4.6 at the start and 3.6 at the end; read by the fourth wave, not run by IR-GO) | IC §14's lines on the bench natal chart under the default settings (`LAHIRI`, geocentric, mean nodes), host p95 | line 2 94.1 ms (p50 85.6, engine 84.1 / 92.4); lines 10 to 14: 4.38, 259.0, 2.00, 16.1 and 24.0 ms (§9.1, §9.2, R13, R19; C88) |
| `$SCRATCH/port/c/irgo-w3-fix2/rate_case.mjs` → `rate_case.out` (fix after the third wave's second review) | on the landed memo under `TRUE_CITRA`, by exported `ephemeris.ts` calls and the same counting transform: longitudes at an instant t* and 2^16 − 1 others, then at 2^16 − 10 new instants (a turn-over), then a request of 12 distinct instants: the full position at t*, longitudes at 11 new instants (the 11th turns the tables over), the full position at t* again; and the same request on an empty memo | 16 `get_ayanamsa_ex_ut` calls against 14 on the empty memo: t* costs 5 calls where a first request makes 3, its rate computed twice and (2) once in the request; the two positions at t* equal (§9.3 "R23 (3) as landed", R24 (2)) |
| `$SCRATCH/port/c/irgo-w4r1-fix/tbl.md` → `tbl.html` (fix after the fourth wave's review) | §9.2's "Host-B runs" item, from its bullet to the note after the table, rendered by `pandoc -f gfm -t html` | one `<table>` of three body rows (IR-GO landing, fix round 1, the lead's quiet bench), and the note after it inside the same `<li>` |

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


### IR-GO fix round 2 (2026-12-11, oracle side)

Recorded by the TypeScript side at the oracle twin's request.
- R9 is applied in `oracle/tests/test_transit_spans.py`. `test_go3_lova` checks all ten of LOVA's printed dates, the
  table's notes and its three gap rows, each matched to §6.3's table and to the fixture's `expected`.
- `test_inv_go1_4` runs at F5's five passages over the 29 window starts: LAHIRI passes, and `TRUE_PUSHYA` fails until
  R8. `test_delta_cnc_passages` reproduces F5 (2) and (3).
- R10 (Mars 2033, Mercury 2065, the Spica and ζ Psc passages, D11 and INV-GO5-5, V-GO5-06's new instants) was not yet
  applied at fix round 3: the oracle's passages are still F5's five, and `_contacts` has no time of birth.

### IR-GO fix round 3 (2026-12-11, TypeScript side)

The review left three blockers (one on the spec, two on R8's ruling), three majors and eleven minors, and the oracle
twin sent four requests. Each spec change came before the code and the tests.
- **The true node in the star-anchored defect** (blocker, F8). §1's bound now covers the true node: it holds under
  `TRUE_CITRA` (margin 6.5) and fails under `TRUE_PUSHYA` and `TRUE_REVATI`. §2.3, §5.4, R8 and R11 name the node, and
  INV-GO1-5 tests it at one passage of δ Cnc and one of ζ Psc: green under LAHIRI, red under the two modes until R8.
- **R8 is still unruled** (two blockers): IR-GO cannot close them. The eight red cases are now eleven (Jupiter 1995
  and the two true-node cases), and R11 names them exactly for the orchestrator.
- **INV-GO1-4's station check is two-sided** (two minors). Each window must list, one for one and within 30 min, the
  planet's stations against the stars that lie inside it, from a table bisected to 0.01 s (§2.4). A lost station now
  fails as an added one does. Under LAHIRI and `TRUE_CITRA` every window passes.
- **The polar window** (major). §2.4 and §7.1 no longer claim that the 36-month `TRUE_PUSHYA` windows meet no
  passage: the polar one meets Jupiter 1995 and Saturn 1997, where GO1 and the ledger agree on the same wrong station.
  Jupiter 1995 joins INV-GO1-4's passages.
- **TEMPORA's anchor** (major). Its minutes fit, to 0.4″, the planet's true longitude referred to δ Cnc's mean place
  without aberration and nutation, plus about +6″ (§6.1). R8's second question now asks AC about aberration and
  nutation together.
- **Budgets under other settings** (major). §9.2 and §9.3 record the review's figures under true nodes and topocentric
  positions, with this round's ratios at load 35. R13 asks S18 for a remedy (Ra and Ke over the window in view) and
  the orchestrator for named exceptions under topocentric positions. No budget or timed test changed.
- **Minors.** Bisected instants to the second in §2.4 (LAHIRI's Mercury station is 10:05:55Z, not 10:07Z). LOVA's
  periods are signs held jointly, valid for any ascendant (§0, §6.3, the fixture, the test title). The topocentric
  wobble's largest value is Venus's 29.1″ (§5.3). §2.3 cites §9.3 for the Moon, with one count. `ContactPoint.birth` is
  a closed interval with its own type, not `Span`. The two source strings and the 1-s margin are no longer exported,
  and the dump unit uses the engine's `signsOf`. GO5's lookback is its own constant, `CONTACT_LOOKBACK_DAYS` (§5.2
  step 1). §5.2 states the label and list refusals that the engine applies. The test file's header names its cases.
- **The oracle twin's requests.** The dump order (F2) was already in §8.1 and D10. V-GO5-05 now prints the chart's
  own edges and contacts, at U0 and U1 in UT1, and notes Jupiter's second loop. The printed-figures rule is stated
  under the labels at the head of this file, and Saturn's 2025 station longitude now reads 337.71°. §2.4 gives the
  oracle's own counts of pairs. The oracle side's round 2 is recorded above. The oracle's part of this round is R12.

### IR-GO fix round 4 (2026-12-12, TypeScript side)

The review found two blockers on the spec, one on R8's ruling, two majors and eight minors. Each spec change came
before the code and the tests.
- **An edge touched at a station** (blocker, F9). §5.1 step 4 marks an edge that a graha touches at a station inside
  the birth day, by UT-7.1(a)'s own comparisons; §5.2 step 5 drops the scan's crossings of it in the day and counts
  the pair at the station (D12). §5.4 and the new INV-GO5-6 state it; the false sentence ("touched, not crossed") is
  corrected. `transitSpans.ts` applies it (`edgeTouches`, `natalContactPoints`, the run in `transitContactsAt`), and
  the test checks the review's two charts and a direct station over 24 hourly phases. R14 sends it to the oracle twin.
- **R8 and R11** (two blockers): still unruled, and outside IR-GO's files. The eleven red cases stay as they are, red
  by design, until the orchestrator rules R8 or records R11's named exception.
- **D9 isolated** (major). INV-GO5-4's test and the R0091 regression now also ask with plain points, so a twin without
  the departure rule fails 14 cases (§12 `irgo-r4/mut`).
- **GO5 under an unknown time** (major). §9.3 records the review's figures (about 190 ms against S14's 150-ms slot)
  and R15 asks the lead's quiet run, with the remedy or the exception if it misses. No budget changed.
- **Minors.** `transitContactsAt` refuses a `null` or non-object point or `birth` with `INVALID_INPUT` (§5.2), as the
  oracle does. §2.1 fixes the order of the checks, the fields before the window, and each entry has a doubly invalid
  test. INV-GO1-3 now runs under the four settings over 36 months, as §7.1 item 1 says. §5.1 step 2 checks
  cancellation before the chart. §5.3 item 4 bounds runs by the loop shadows. §1 drops "the closest pair found".
  §2.4 prints 16.2 h. Instants are rounded, as the printed-figures rule now says, and §2.3 and F6 print Saturn's
  spurious stations as 06:37:10 and 08:32:03, as §2.4 does.

### IR-GO fix round 5 (2026-12-12, TypeScript side)

Port-C review round 2 raised five blockers, two majors and two minors; several repeat each other. Each spec change
came before the code and the tests.
- **The station noise band at U0 and U1** (blocker, F10). Reproduced with the review's births and the engine's own
  probe (`irgo-r5/probe.mjs`). §5.1 step 4 now compares with a tolerance of 1e-9° and adds a station up to 5 min
  outside the day; §5.2 step 5 drops the touched edge's crossings within 10 min of the station, and its sentence
  "the scan reports that one crossing" now names the speed bound that makes it true. The "1 s covers" sentence is
  conditional, and the touch refusal moves to 5 min. D12 records why, and why the band was not named an accepted
  exception. `transitSpans.ts` applies it (`bandStation`, `edgeTouches`, `checkBirth`, the run in
  `transitContactsAt`). INV-GO5-6's test adds the four births of §5.5. Without the touch each gives two replies that
  differ in contacts or passes (2, 7, 5 and 10 when the instants to the second count too), which shows that each
  reaches the noise band. The geocentric probe gives one reply at all
  20 births, the Jupiter and Kolkata 2040 births among them.
- **Topocentric positions** (two majors, F11). Reproduced (`topo.out`: four of seven charts give two replies).
  INV-GO5-6, D12's claim and §5.4 are stated for planets under geocentric positions; §5.3 and a new §5.4 row name
  the topocentric case with Saturn at Chennai, 2026-07-26; §5.1 step 4's "at most once in a day" is restricted to
  geocentric positions; a new test pins the example's replies from phases 0 and 1, and its geocentric reply.
- **The oracle twin** (two blockers). Confirmed from the files: R14 is not applied. Not IR-GO TS's files; R16
  amends R14 for the oracle twin.
- **R8 and R11** (two blockers). Still unruled and outside IR-GO's files. The eleven cases stay red by design.
- **The shadows** (minor). §5.3 item 4, §12 and `CONTACT_LOOKBACK_DAYS`'s comment print the review's bisected
  figures (Sa 336.5 d); the 400-d lookback still covers them.
- **The unknown-time edge 1–2 s outside the day** (minor, the review's `ts_edge.mjs`). It is F10's band case: both of
  its births are now in INV-GO5-6 with one reply each.


### IR-GO fix round 6 (2026-12-12, TypeScript side; Port-C ruling C1)

The lead ruled R8 (Port-C ruling C1, `docs/plan/SCOPE.md`): under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` the
ayanāṃśa leaves out the Sun's light deflection of the reference star, and the star's annual aberration and nutation
stay. AC (AC §2.2.1, `ephemeris.ts`, `astro.py`), INT (T §2, §3.2, `transits.py`) and the oracle twin applied it before
this round. This round re-ran R8's acceptance and brought the spec in line, spec first; no engine source changed.
- **R8's acceptance (a)–(e), measured** (§10 R8's status, §12 `irgo-c3/`). The eleven cases of R11 pass unchanged in
  `test/engine/transitSpans.test.ts`, and their oracle twins in `test_inv_go1_4` and `test_inv_go1_5`. At the thirteen
  passages under their star-anchored modes, 0 of 406 pairs of windows disagree, every window lists the stations
  against the stars and no other, and GO1 equals the ledger. The variant sweep has 0 mismatches in 600 cases
  (R0044#p5 included), and the 500-case `transit-spans-ext` cross-check 0 in 500.
- **Spec.** §1 states the bound under C1 (margins 63 for Saturn and 7.4 for the true node) and keeps the deflected
  figures as history. §2.3's and §5.4's known-defect rows become "accepted since C1" rows with the measured figures and
  the former examples re-run. INV-GO1-1's named exception is withdrawn. INV-GO1-4's table gains GO1's stations under
  C1; INV-GO1-4 under `TRUE_PUSHYA` and `TRUE_REVATI` and INV-GO1-5 are stated as holding, with the counts before C1 as
  history. §7.1, §7.2 and §8.2 follow. R11 is withdrawn, F4 resolved, and the merge conditions updated.
- **V-GO1-04** (the one test that C1 turned red). Its COMPUTED instants were SE's `SEFLG_SIDEREAL` ones, which carry the
  deflection. C1 moves Saturn's station of 2027-08-09 by +100.2 s, past the vector's 60 s, and the other instants by
  −5.1 s to +13.1 s. They are recomputed under C1 from pyswisseph alone (`ingress_c1.py`), with the shift explained by
  the deflection term's rate over Saturn's `|v′|` (100.1 s and 13.5 s predicted), in §6.1 and in
  `test/fixtures/external/IR-GO.json`. The 60-s tolerance and TEMPORA's dates are unchanged, and the page-minus-instant
  minutes are the same. R17 asks the oracle twin to follow in `test_go1_computed_notes`.
- **F10's band fix holds.** `irgo-r5/probe.mjs` on F10's 20 geocentric births gives one reply from all 24 window starts
  at every birth, identical to fix round 5's output (§12 `irgo-c3/geo.out`, `geo2.out`).
- **The oracle twin.** R10, R12, R14 and R16 are applied: `edge_touches` with the 5-min band and the 1e-9° tolerance,
  `_touched_run` with the 10-min drop and the counted pair, the touch refusals at 5 min, and the fields before the
  window in all four entries. Its test file passed 49 of 50 at this round; the one failure, `test_go1_computed_notes`,
  waited for R17, which the oracle twin has since applied (50 of 50; fix round 7).
- **Checks.** `check.sh` with the 100-case cross-check: `test/engine/transitSpans.test.ts` 146 of 146, lint passes,
  and `transit-spans-ext` and `transits-ext` have 0 mismatches (match pairs 324, 0 mismatches); `test/transits/*` 176
  of 176. The typecheck error and the cross-check's other mismatches are in other packages' files.


### IR-GO fix round 7 (2026-12-12, TypeScript side; IR3 review 1)

IR3 review 1 raised two majors and ten minors. Each was reproduced before its fix; the spec changed first, then the
tests. No engine source changed.
- **The cost under the star-anchored modes** (the two majors; the cause is AC's `starAyanamsaAt`, three
  `get_ayanamsa_ex_ut` calls per evaluation and a memo of one instant). Reproduced (§12 `irgo-c4/cost.out`, in
  process, load 10–11): line 11's request 949–969 ms under the three modes against 388.5 ms under `LAHIRI`, the ledger
  299.7 ms against 119.4 ms, S14's GO5 102.4 ms against 44.7 ms. §9.1, §9.2 and §9.3 now record the three modes: the
  per-line ratios of every run, and the quiet `LAHIRI` figures scaled by them (line 11 609–746 ms against 500 ms, line
  2 187–233 ms against 150 ms; lines 10 and 14 and S14's GO5 stay within theirs). The figures were taken under load,
  so no budget and no timed test changed. R19 asks the lead for a quiet run and, if line 11 or line 2 misses, the
  orchestrator for a named slow series under R-R. §9.3 records AC's alternative, one call instead of three (about
  1.4–1.6×), which IR-GO does not request.
- **The reference column of §2.4** (minor). Reproduced (`irgo-c4/reversals.py`): `passages3.py`'s "deflection-free
  speed" is SE's tropical speed, with its analytic nutation rate, less a finite difference of the star, so its zeros
  lie up to 23.8 s from the reversal (Saturn 1997; 9.1 s at Saturn 1956, 2.4 s at Saturn 1918). GO1's stations lie
  within 0.95 s of the reversal (`irgo-c4/stations.mjs`, Saturn 1956). §1, §2.4's table and its note, INV-GO1-5, R8's
  status (a) and (d), and §12 now give the reversal, the zero of the derivative of the C1 longitude, with TT JDs, and
  the LAHIRI column in TT. The test's references are these TT JDs, through the engine's ΔT.
- **`tc`** (minor). Reproduced: C1's `TRUE_PUSHYA` ayanāṃśa has a positive least rate at the passage (the review's
  `tc_def.py`), so "its steepest fall" no longer yields the printed `tc`. INV-GO1-4 and INV-GO1-5 define `tc` from SE's
  own SIDM 29 and SIDM 28, and from Spica's deflection (SE's star with less without `SEFLG_NOGDEFL`); the values are
  unchanged, and the test's comments follow.
- **The tolerances and the names** (three minors). Reproduced: the 30-min station check passed the deflected Spica
  stations (22.8 and 7.3 min from the reversal), and V-GO1-04's 60 s told C1's instants from SE's only at Saturn's
  station of 2027-08-09 (the review's `vgo104.py`). INV-GO1-4, INV-GO1-5 and §7.1 items 1 and 5 now ask 2 s, SE's
  station noise band: each listed station against the reference of the window's mode (under `LAHIRI` the zero of SE's
  sidereal speed, under the passage's mode the reversal). The test replaces `STATION_TOLERANCE_DAYS` by
  `TWO_SECONDS_DAYS`, so a station moved by the deflection (minutes) fails it. V-GO1-04's `computed.seconds` is 2,
  pinned by the test, which now also tells C1 from SE at a5 (−5.1 s) and at Saturn's station of 2028-08-22 (+13 s).
  `seEnds` and `pageMinusSeMinutes` become `computedEnds` and `pageMinusComputedMinutes`.
- **The size of the deflection term** (minor; AC's and the lead's text). Reproduced (`irgo-c4/defl_size.py`): SE's
  `TRUE_PUSHYA` value minus C1's exceeds 0.01″ for about 45 d on each side of the 2027 passage, not about a day. R20
  asks the owners of AC §2.2.1 and of C1's parenthesis to state the fall-off.
- **Topocentric phase 0** (minor). Reproduced with the review's `topo0.mjs`: phase 0's grid point lies 0.28 ms after
  U1, 2.8e-13° above the edge, and a start 1 ms earlier gives the other reply. §5.3 and §7.1 item 4 say so; the test
  pins the pass-3 reply at phase 0 + 10 min, the pass-1 reply at phase 1 and the geocentric reply at all three, and no
  longer asserts phase 0's topocentric reply. R18 (3) asks the oracle twin the same.
- **Saturn's 338 d** (minor). §5.2 step 1 now prints 336.5 d, under 400 d by 63.5 d.
- **INV-GO5-6's other edge** (minor). Partly refuted: the test compares the whole reply, both edges, across the 24
  phases (`shape(r)` against `shape(first)`), so the other edge's contacts and passes were already covered, and each
  untouched edge has 2 or 3 contacts in the reply (`irgo-c4/edges.out`). Without the touch the phases differ by design,
  which the count of replies asserts. What was missing is added, §7.1 item 4 first: each edge has contacts in the
  reply, and the other edge's first contact after the day where §5.5 names it (Saturn, Chennai, 2026-07-27; Mercury,
  Chennai, 2026-07-24), as the oracle twin asserts it.
- **§10** (minor). R15 follows R14; R17 is marked applied (50 of 50); the merge conditions and fix round 6's status
  line are updated.
- **Requests.** R18 to the oracle twin: the 2-s station check against the mode's reference, `free_reversals` as the
  reversal, and no phase-0 topocentric assertion. Until it lands, the oracle's `test_inv_go1_4`, `test_inv_go1_5` and
  `test_star_passages` fail on the new text of §2.4. R19 to the lead and the orchestrator, R20 to AC and the lead.
- **Checks.** `check.sh test/engine/transitSpans.test.ts`: typecheck and lint pass, 146 of 146 tests
  (`check-57902`). No engine source changed, so the cross-check was not run. The oracle's test file against this text:
  26 of 50 pass; the 24 failures are `test_inv_go1_4` (19), `test_inv_go1_5` (4) and `test_star_passages` (1), and
  every failing check reads the spec's old text (the 30-min phrases and §2.4's first column), which R18 replaces; their
  computed checks pass (§12 `irgo-c4/oracle7.out`).

### IR-GO fix round 8 (2026-12-12, TypeScript side; IR3 review 2)

IR3 review 2 raised two blockers (one problem, reported twice), one major and three minors. Each was reproduced
before its fix. Only this spec changed: no engine source, test or fixture.
- **The oracle check is red until R18 lands** (the two blockers; the oracle twin's file). Reproduced (§12
  `irgo-c5/oracle_before.out`): 24 of 50 fail, and every failing check reads the spec's text, fix round 7's 2-s
  phrases of INV-GO1-4 and INV-GO1-5 and §2.4's first column, which the oracle file, last changed before that text,
  does not read yet. R18 covers every failing check: both phrases, the first column, `free_reversals` as the reversal
  of the C1 longitude, the 2-s check against the reference of the window's mode converted with the oracle's ΔT, and
  no phase-0 topocentric assertion. The review's `rev.out` reproduces its eleven TT JDs to 1e-7 d. R18 stays with the
  oracle twin, unchanged. The merge conditions now say that IR-GO does not merge until it lands and the oracle file
  passes 50 of 50 under `XCHECK=100 check.sh`.
- **The oracle's status in §2.4 and R8** (minor, and the spec part of the blockers). Four sentences said that
  `test_inv_go1_4` and `test_inv_go1_5` pass. They passed in fix round 6; on fix round 7's text they fail until R18
  lands. INV-GO1-4's `TRUE_PUSHYA` item, INV-GO1-5 and R8's status (a) and (e) now say so, and (a) no longer says that
  the TypeScript cases pass "unchanged", since fix round 7 gave them the 2-s check.
- **§9.3's memo** (major). Reproduced (§12 `irgo-c5/memo_count.out`): in a request for several bodies the scans
  share instants, 32.3% of line 11's evaluations, 29.8% of line 14's, 27.9% of line 2's and 32.3% of line 10's, while
  each body alone repeats none (Ra with Ke 3.5%). §9.3's sentence that in a scan each evaluation falls at a new
  instant was false, and so the claim that nothing could close the miss without changing values. A memo by instant
  changes no value: in fix round 8's two runs (`memo_time.out`, `memo_time2.out`) the replies are deep-equal on lines
  2 and 10 to 14, and line 11 loses 17% and 19% (the review's run 22%). Scaled to the quiet `LAHIRI` figure, line 11
  then comes to 488 to 563 ms: under 500 ms in the review's run (487.6 ms), over it in these two, so §9.3 leaves the
  verdict to the lead's quiet run. Line 2 stays over its 150 ms (175 to 190 ms). §9.3 records the shared instants
  and the memo with its figures, R21 asks AC's owner for the memo, and R19 has the lead measure with it before any
  named slow series.
- **The ratio range** (part of the major). §9.1 said 1.8 to 3.0, R19 1.8 to 2.8, and lines 12 and 13 had no figure.
  Fix round 8 measured them under `TRUE_PUSHYA` (2.41 and 1.54, one run each), so the range is 1.5 to 3.0, now the
  same in §9.1, §9.3 and R19. With the two new runs line 14's range is 1.81 to 2.30.
- **ΔT** (minor). Reproduced (§12 `irgo-c5/dt_cmp.out`): the engine's ΔT less pyswisseph's is up to +0.966 s at
  these passages (Mars 2033), not 0.6 s, and the engine's ΔT is 69.05 to 69.14 s in 2026, not 68.8 s (that is
  pyswisseph's). §2.4 and §6's head give the figures. No test changes: each twin converts TT with its own ΔT.
- **§12 and the line width** (minor). The blank line that split §12's table is gone, so the rows of fix rounds 4 to 7
  are table rows again, and a blank line now separates the table from the rule below it. The prose lines over 120
  columns (§2.4 three, §5.1 step 4, §5.3, §6.3 and fix round 6's log) are rewrapped with their words unchanged. The
  `source` lines of §3.2 and §4.3 stay whole: they are the exact strings the dump compares, inside code blocks.
- **Requests.** R18 to the oracle twin, unchanged. R21 to the owner of `src/engine/ephemeris.ts`. R19 amended.
- **Checks.** `check.sh docs/spec/redesign/IR-GO.md test/engine/transitSpans.test.ts
  test/engine/transitSpans.dump.test.ts oracle/tests/test_transit_spans.py` (`check-88449`; `check-91511` after the last
  edit): typecheck and lint pass, vitest 150 of 150. The oracle file: 24 failed and 26 passed, the same cases and the
  same messages as before this round's edits (`irgo-c5/oracle_before.out`), all of them R18's. Each string the oracle
  test reads is present in the new text exactly when it was in the old, and no stamp or JD of the old text is lost
  (`irgo-c5/phrases.py`: 895 literals, 0 changed); R18's two new phrases are present. No engine source changed, so the
  cross-check was not run.

### IR-GO green-up (2026-12-13, TypeScript side)

The green-up list held IR3 review 2's major (fix round 8 fixed it without a re-review), the notDone of fix round 8 and
five requests from C1's lanes. Each was checked against the files as they stand. Only this spec changed: no engine
source, test or fixture.
- **§9.3's memo** (IR3 review 2, major). The fix holds. §9.3 no longer says that a scan evaluates each instant once:
  "Shared instants" gives 32.3% of line 11's evaluations and 27.9% of line 2's, the counts of `irgo-c5/memo_count.out`
  and of the review's `memo.out` (read again). The remedy that changes no value is recorded with the review's
  `memo2.out` and fix round 8's two runs, and every ratio and scaled figure of §9.3's two tables follows from the
  medians printed beside it. R21 asks the owner of `ephemeris.ts` for the memo, R19 has the lead measure with it
  before any named slow series, and the ratio range is 1.5 to 3.0 in §9.1, §9.3 and R19, with lines 12 and 13
  measured. R21 was still open when this entry was written: `starAyanamsaAt` kept its one slot (`ephemeris.ts:339–362`
  then). AC applied R21 later the same day; R21's status and §9.3's "R21 as landed" record it (fix after Port-C
  review 1).
- **R18** (fix round 8's notDone). Landed. The oracle twin checks 2 s against the reference of the window's mode,
  `free_reversals` is the reversal of the C1 longitude, and phase 0's topocentric reply is not asserted. Its file
  passes 50 of 50 against this text (§12 `irgo-g/oracle_r18.out`). §2.4's INV-GO1-4 and INV-GO1-5, §7.2, R8's status
  (a) and (e), R18's row and the merge conditions now say so.
- **V-GO1-04's computed instants** (C1-ts). Already applied in fix rounds 6 and 7: `computed.by` names C1, the nine
  ends and four `vakra` spans are C1's (pyswisseph alone), and the test asserts them within 2 s. The request's
  instants are the engine's: 1 s earlier at six ends and at Saturn's stations of 2027-08-09 and 2027-12-24, from the
  engine's larger ΔT (§6 head), and within the 2 s. The page-minus-instant minutes are the same under both sets
  (recomputed), and the fixture names them `pageMinusComputedMinutes`. No change.
- **R8 ruled and applied** (C1-ts). §1, §2.3, §5.4 and R8's status said so since fix round 6. F5, F6 and F8 still
  read as open findings, and F4's resolution lacked the full stop before it. Each now ends with its resolution under
  C1, with the figures of R8's acceptance (§12 `irgo-c3/inv4c1.mjs`, `examples.out`).
- **§6.1 under C1** (C1-oracle). Already applied in fix round 6: C1's instants beside SE's, the shift of Saturn's two
  stations, and the margin, 68.6 min at b2 (22:51:22 IST; b2 moved −1 s, so the margin is unchanged to the tenth).
- **The `TRUE_CITRA` bullet and the "until R8" phrases** (C1-oracle). Already applied in fix rounds 6 and 7: the
  bullet gives the stations against the stars, 04:58:07Z and 05:31:16Z, within 0.8 s of the reversal, and no "fails
  until R8" or "not accepted" stands outside R8's own history, which its status closes. The per-passage figures of
  the request are against the column that fix round 7 replaced by the reversal; the oracle's `test_star_passages`
  checks the reversal within 1 s and passes.
- **R11's named exception** (C1-ts, to the orchestrator). Nothing to withdraw: `SCOPE.md` records no IR-GO
  exception, R11 was withdrawn in fix round 6, and the cases it named pass in both twins: the TypeScript test file,
  the oracle's 50 of 50, and the variant sweep's 600 cases with R0044#p5 (`irgo-c3/var/xvar.out`, run after the last
  change to any file it reads).
- **Checks.** `XCHECK=100 check.sh docs/spec/redesign/IR-GO.md test/engine/transitSpans.test.ts
  test/engine/transitSpans.dump.test.ts test/shared/doubleTransit.test.ts oracle/tests/test_transit_spans.py
  oracle/py/transit_spans.py` (`check-29268`): typecheck and lint pass, vitest 164 of 164, the oracle file 50 of 50,
  and the 100-case cross-check 0 mismatches in `transit-spans-ext` and `transits-ext`. The run's one mismatching
  pattern, `series-ext.transit.elongation[*].sense` (400 leaves), is IR-SU's leaf under C30, not IR-GO's. After the
  last edit of this text the same files without the cross-check (`check-38039`): lint passes, vitest 164 of 164, the
  oracle file 50 of 50; the typecheck fails only in `test/ui/instruments/river.test.ts` (S18's file, mid-edit). Every
  phrase the oracle test reads is unchanged (`irgo-c5/phrases.py`: 918 literals, 0 changed).

### IR-GO fix after Port-C review 1 (2026-12-13, TypeScript side)

Seven problems, each reproduced first. Only this spec and `test/engine/transitSpans.test.ts` changed: no engine
source or fixture.
- **R21 landed as a memo that outlives the request** (major). Reproduced (§12
  `port/c/irgo-fix-r1/probe/memo_first.out`, load 4 to 7): the same request sent again costs 0.84 times `LAHIRI` for
  line 11 and 0.83 for line 2, a first request 1.94 to 2.15 and 1.62 to 2.05 times, with the replies deep-equal; the
  review's three runs give the same picture. Scaled to the quiet figures a first request of line 11 is about 490 to 580 ms and of line 2
  about 150 to 190 ms, while a request sent again is about 200 to 230 ms and 70 to 80 ms, so a run that repeats the
  request would hide both misses. The bench sends lines 2 and 10 to 14 unchanged each round, which is honest under
  `LAHIRI` (only the star-anchored modes use this memo) but not under a star-anchored mode. §9.3 now records the
  memo as landed with these figures ("R21 as landed") and states how the quiet run times a first request (the memo
  emptied before each round, or the window moved by 0.001 d per round; the fix after Port-C review 2 drops the moved
  window, which is not a first request), §9.1, §9.2, R19 and the merge conditions follow, and R22 asks IC for the
  moving window only if the bench runs these lines under one of these modes (since review 2's fix: an untimed request
  that empties the memo). AC's memo is kept as it is: R21 allowed it, it changes no value, and a repeated request in
  the app gains from it. No budget or timed test changes.
- **The D7 test** (major). Reproduced: from `jdUtMin + 10` the clipped lookback holds no contact, and the reply is
  the same from `jdUtMin` itself (the review's `clip_probe.out`), so the test could not tell a clipped lookback from
  none. §7.1 item 4 now names the cases, with their derived working, and the test asserts them: (a) 120° from
  `jdUtMin + 300`, whose direct crossing lies in the clipped lookback, so the listed contacts are retrograde pass 2
  and direct pass 3; (b) 105°, a run under way at `jdUtMin`, retrograde pass 1 and direct pass 2 from `jdUtMin + 10`,
  and direct pass 2 from `jdUtMin + 100`. Each precondition is checked on the scan. Under two mutants of
  `transitSpans.ts` (no lookback; no lookback when it would leave the range), (a) and (b) from `jdUtMin + 100` give
  passes 1 and 2 and pass 1, so the test fails on each (§12 `mutant.out`).
- **R21's status** (minor, two problems). R21's row now carries its status, applied by AC, with this check and the
  review's `check-47378` as evidence. §9.3's per-evaluation sentence and table row describe the memo by instant, the
  one-slot memo is history, and the "once it has landed" clauses of §9.1, §9.2, §9.3, R19 and the merge conditions
  say that it has landed and that the quiet run can proceed now. The green-up entry above keeps its text as of its
  time, with a note that R21 landed after it.
- **§1's 3.7e-6** (minor). Reproduced with pyswisseph (§12 `mpp_all.out`): the largest second derivative of the mean
  ayanāṃśa over 1800-02 to 2399-12 is 1.89e-6, 1.88e-6 and 1.96e-6 °/d² over 0.25 d and 1 d, and the 1/64-d step
  gives −3.70e-6 at 2208-01-08 where the coarser steps give −1.53e-6 (0.25 d) and −1.52e-6 (1 d). §1 now prints these figures and the aberration
  term; the bound keeps the true ayanāṃśa's 2.54e-5, whose figure the same grid confirms. R23 asks AC's owner to
  recompute "Smoothness" with a coarser step, and to correct the memo's comment that calls line 11 the largest
  request.
- **§1's `scanBody`** (minor). §1 now names `scanTransits` (R1), which runs the private `scanBody` per body, and R1
  carries its status.
- **§7.1's "unchanged"** (minor). §7.1 item 1 now says "with fix round 7's 2-s check", as R8 (a) does.
- **Requests.** R22 to IC (conditional), R23 to AC's owner. The green-up's request to AC's owner for R21 is
  withdrawn: it has landed.
- **Checks.** `check.sh docs/spec/redesign/IR-GO.md test/engine/transitSpans.test.ts
  oracle/tests/test_transit_spans.py` (`check-11282`, and `check-16990` after the last edit but this line):
  typecheck and lint pass, vitest 146 of 146, the oracle file 50 of 50. Every phrase the oracle test reads is
  unchanged (`irgo-c5/phrases.py`: 918 literals, 0 changed, no stamp or JD lost). No engine source changed, so the
  cross-check was not run.

### IR-GO fix after Port-C review 2 (2026-12-13, TypeScript side)

Eight problems, each reproduced first. Problems 3 and 4 are one defect, and problems 2 and 5 overlap. Only this spec
and `test/engine/transitSpans.test.ts` changed: no engine source or fixture.
- **A moved window is not a first request** (major). Reproduced (§12 `port/c/irgo-fix-r2/probe/memo_methods.out`,
  load 6). With the window moved by 0.001 d per round and the memo never emptied, line 11 cleared the memo in 4 of 8
  rounds, at 3.0% to 16.7% more `get_ayanamsa_ex_ut` calls than a first request (112 020), because the cap of 2^16 is
  below two line-11 requests. A moved request also shares the refined instants of the round before (5.5% of line
  11's, 33.4% of line 2's and 17.6% of line 14's instants, `moved_shared.out`), so line 2 moved makes about 33% fewer
  calls than a first request. The moved figure is therefore neither a first request nor a bound on one. §9.3 "R21 as
  landed" now gives the emptied, sent-again and moved figures as separate ranges, with this cause. "How the quiet run
  times these lines" names one judged method, the memo emptied before every round: in process by `withUserDeltaT`,
  over IPC by an untimed request under another star-anchored mode (on the timed request's host, since each host keeps
  its own memo: the fix after the third wave's second review). The same run, in one process, shows that such a request
  empties the memo and that a `LAHIRI` request does not. The moved figure is recorded, not judged. R19 and R22 follow:
  R22 now asks IC for the untimed request instead of the moving window. R23 (3) asks AC's owner, optionally, to weigh a
  memo that is never cleared partway through a request (two tables), with the trade-off. The review's alternative, a
  cap at least twice the largest request, would make those clears rarer but not remove them: a memo cleared whole
  when full is cleared partway through some request of any long sequence of distinct ones. No budget or timed test
  changes.
- **One-slot figures in the present tense** (minor; problems 2 and 5). §9.1, §9.2, §9.3's first row, its summary
  rows for lines 11, 2, 12 and 13, and 14, the "Per line" table and its conclusion, and R19 now give the landed memo's
  first request (the memo empty). Over lines 2 and 10 to 14 it is about 1.4 to 2.8 times `LAHIRI`: line 13 1.36 by
  fix round 8's `Map`, line 14 1.44 on the landed memo, line 12 2.76 by the `Map` (a 5-ms request). Line 11 is 1.83
  to 1.94 times (about 490 to 520 ms), and line 2 2.05 times (about 190 ms; 1.89 to 2.05 by the `Map`, 175 to
  190 ms). The one-slot figures (1.5 to 3.0 times; line 11 about 610 to 750 ms, "expected to miss") are marked as
  from before R21. R19 says that the three ayanāṃśa calls are made only at an instant the memo does not hold. The
  line-11 row prints 1.83 and names fix round 8's `Map` as the source of 1.81. Problem 5's "R22 reads 1.4 to 2.2"
  leaves out line 10 (2.11 to 2.26 by the `Map`) and line 12 (2.76), which R22 covers, so R22 reads "about 1.4 to
  2.8".
- **The equality claim** (minor; problems 2 and 6). Reproduced: `memo_warm_cold.mjs` and `memo_landed.mjs` compare
  no reply. §9.3 now says that the `memo_warm_empty` and `memo_first` runs compared the replies and that the other
  two timed requests only. This fix's `memo_methods` run compared them as well.
- **INV-GO5-2 against D7** (minor; problems 3 and 4). Reproduced by the D7 test itself, which asserts Saturn's direct
  pass 2 at 105° from `jdUtMin + 10` and from `jdUtMin + 100` and passes, and by the review's pyswisseph working
  (105° was crossed direct before `jdUtMin`). INV-GO5-2 now states "pass 2 is always retrograde" for a lookback that
  is not clipped (`t0 − 400 ≥ jdUtMin`) and names the exception of a run under way at a clipped lookback. §5.3 item
  3, INV-GO5-4's last bullet, §5.4's rows "Retrograde re-entry" and "Lookback clipped by `jdUtMin`", D7 and §7.1 item
  4 (b) say the same. The rule and the engine are unchanged.
- **κω²** (minor). 20.4955″ × (2π / 365.25 d)² = 1.6847e-6 °/d². §1 and R23 now print 1.685e-6 °/d².
- **The D7 test's craft** (minor). `atPoint` uses the file's `atPointOf`. The instants of the scans from `jdUtMin + 10`
  and from `jdUtMin + 100` are now checked to 0.1 d against + 35.0 d and + 150.5 d, with their motions. The check that
  the retrograde crossing lies before `jdUtMin + 100` follows from that one and is removed. The comment says that
  every scan instant is checked and that each listed contact is a scan crossing.
- **Requests.** IR-GO-oracle: INV-GO5-2's exception (§5.3 item 3, §5.4, §5.5 INV-GO5-2 and INV-GO5-4, D7, §7.1 item
  4 (b)). Its test needs no change, because it checks INV-GO5-2 on the bench chart, whose lookback is not clipped.
  IC: R22 as revised. AC's owner: R23 (3), optional.
- **Checks.** `check.sh docs/spec/redesign/IR-GO.md test/engine/transitSpans.test.ts
  oracle/tests/test_transit_spans.py` (`check-44533`, and `check-49621` after the last edit but this line): typecheck and lint pass,
  vitest 146 of 146, the oracle file 50 of 50. Every phrase the oracle test reads is unchanged (`irgo-c5/phrases.py`
  against the text before this fix: 918 literals, 0 changed, no stamp or JD lost). No engine source changed, so the
  cross-check was not run.

### IR-GO third wave (2026-12-13, TypeScript side; Port-C ruling C55)

The list held the eight open findings of Port-C review 2 (the fix after it addressed each, and no one reviewed that
fix), the green-up's carried requests to the lead and the questions that C55 answers. Each finding was checked against
the files as they stand. Only this spec and `test/engine/transitSpans.test.ts` changed: no engine source or fixture.
- **The eight findings.** Each fix holds:
  - The moved window apart from a first request (major): §9.3 "R21 as landed" gives the emptied, sent-again and
    moved figures as separate ranges, with the cap's cause and its counts. "How the quiet run times these lines" names
    one judged method, and R19 and R22 match.
  - The one-slot figures (minor, two findings): §9.1, §9.3's first row and "Per line" mark them as from before R21.
    The ranges are 1.4 to 2.8 in §9.1, §9.3 and R22, and 1.83 to 1.94 in the line-11 row, which names the source of
    1.81 (fix round 8's `Map`). R19 says when the three calls are made.
  - The equality claim (minor): §9.3 names the two runs that compared replies.
  - INV-GO5-2 against D7 (minor, two findings): §5.3 item 3, §5.4, INV-GO5-2, INV-GO5-4, D7 and §7.1 item 4 (b) all
    give the clipped-lookback exception, and the oracle twin's `test_pass_invariants` cites it
    (`oracle/tests/test_transit_spans.py:1333-1345`).
  - κω² (minor): §1 and R23 print 1.685e-6 °/d².
  - The D7 test's craft (minor): `atPoint` uses `atPointOf`, and the scans from `jdUtMin + 10` and `jdUtMin + 100`
    are checked to 0.1 d.

  Three residuals were found and fixed:
  - §9.3's moved rounds (in the major's area). The text gave line 2's moved rounds that do not fill the memo as
    23 460 to 24 481 calls, and said that the moved figure is below a first request for line 2. The cited
    `memo_methods.out` has round 1 at 35 224 and round 9 at 33 547 (after a late clear), and two clearing rounds
    above a first request: 37 368 (+6.1%) and 35 811 (+1.7%). The text also said "moved and emptied … to 0.1%", but
    line 14 is at +0.64%. This wave's `landed.out` reproduces every count and compares each moved round with its own
    window's first request: 4 of 8 line-11 rounds and 2 of 24 line-2 rounds are above it. §9.3 and §12's row now say
    so.
  - Line 2's first request in §9.2 and R19. Both merged fix round 8's `Map` (1.89) with the landed memo's 2.05 into
    one range, "1.89 to 2.05, 175 to 190 ms". They now read 2.05, about 190 ms, with the `Map`'s range beside it, as
    §9.3 does.
  - The D7 test. §7.1 item 4 says that each scan's instants are checked to 0.1 d, but the two scans without the
    lookback (120° from `jdUtMin + 300`, 105° from `jdUtMin + 100`) were checked by motion only. Their instants are
    now checked against + 398.8 d and + 543.1 d, and against + 150.5 d.
- **C55 applied** (R13, R15, R19; the green-up's question on R23 (3)). The lead's quiet run decides. Before it, AC
  takes R23 (3) (the C1 lane), so that the memo is not cleared partway through a request. A line that misses its
  budget there is named a slow series under R-R, and no budget changes. C55 lists line 11 at 500 ms, line 2 at 150 ms
  and S14's GO5 under topocentric positions or an unknown time; R13 (3)'s true-node case falls under the same rule.
  The following now say so: §9.1, §9.2, §9.3 (the settings table and its
  head, the star-anchored line-11 row, "How the quiet run times these lines", "If the quiet run misses"), R13, R15
  (C55 takes its second branch, so IR-GO asks INT for no natal path), R19, R22, R23 and the merge conditions.

  R23 (3) states what the quiet run needs of the form AC chooses. First, a change of `seGeneration` or `seState.sid`
  must still empty the whole memo. Second, in the two-table form, a hit in the previous table must be copied into the
  current one, so that a request never loses its own instants at a turn-over.

  COMPUTED (§12 `port/c/irgo-w3/two_tables.out`): with R23 (3)'s two tables, no moved round of line 11 or line 2
  makes more calls than its own window's first request, and the replies deep-equal. The judged figure, a first
  request, then bounds what a sequence of distinct requests costs in the app. This closes the gap that the fix after
  Port-C review 2 left to the lead.
- **The last full gate's `test/engine/transitSpans.test.ts` failure** does not reproduce. Before any edit in this
  wave, `check.sh test/engine/transitSpans.test.ts test/engine/transitSpans.dump.test.ts
  test/shared/doubleTransit.test.ts` (`check-86101`) passed: typecheck, lint, and vitest 164 of 164.
- **Requests.**
  - AC's owner (the C1 lane): R23 (3) under C55, with (i) and (ii); R23 (1) and (2), still open.
  - The lead: the quiet run of R19 once R23 (3) has landed, timed as §9.3 says.
  - IR-GO-oracle: none. No rule changed, and every phrase the oracle test reads is unchanged (`irgo-c5/phrases.py`
    against the text before this wave: 919 literals, 0 changed, no stamp or JD lost).

### IR-GO fix after the third wave's review (2026-12-13, TypeScript side)

The review raised six problems, all in this spec's text: one major and five minor. Each was checked against the files
as they stand. Only this spec changed: no engine source, test or fixture.
- **R23 (3) had landed and the spec still waited for it** (major). The C1 lane landed R23 (3) after this spec's last
  edit (`IR-GO.md` 19:59:04, `ephemeris.ts` 20:06:39, `astro-core.md` 20:26:38). `starAyanamsaEntry` keeps two tables
  (`ephemeris.ts:363-380`), and a change of `seGeneration` or `seState.sid` empties both (`:365-370`), so condition (i)
  holds. A hit in the previous table is returned and not copied (`:371-372`), so (ii) was not taken. (ii) was wrongly
  called a need of the quiet run. A timed round starts on an empty memo and so finds nothing in the previous table.
  Without (ii), a request of up to 2^16 instants still computes (2) at most once at each instant. Only its rate can be
  computed twice at one instant, at an instant read from the previous table before its rate was computed and dropped by
  a turn-over later in the same request (5 calls where a first request makes 3). Reproduced on the landed engine (§12
  `irgo-w3-fix/landed_r23.out`). No moved round is above its own first request: 0 of 8 and 0 of 24. Neither (2) nor a
  rate was computed twice at one instant in any request. In the same process, an untimed `TRUE_CITRA` request leaves the
  timed one a first request, and the replies deep-equal. The counts equal the review's `ac_landed.out` and
  `landed_now.out`. With (ii) added, the counts equal `two_tables.out` (the review's `ac_copy.out`), so (ii) is a gain
  of up to about 5 points of a moved line-11 round and not a bound. Fixed:
  - §9.3 "R21 as landed" and the single table's cap are now in the past tense, as the form that stood until C1 wave 3.
    The text says which of its figures hold for both forms: a first request and the same request sent again.
  - "Once AC takes R23 (3)" is now "R23 (3) as landed", with the landed form, the two bounds and their one exception,
    and the counts above.
  - §9.1, §9.2, the line-11 row, "How the quiet run times these lines", "If the quiet run misses", R19, R21, R22 and
    the merge conditions now say that R23 (3) has landed and the quiet run can proceed now.
  - R23 withdraws (ii) and gives the status of (1), (2) and (3). §12's `two_tables.mjs` row now says that it ran
    against `ephemeris.ts` before 20:06 and no longer runs (its needle `m.at.get(jdUt)` is gone). A new row gives
    `landed_r23.mjs`.
- **R23's status against the tree** (minor; the same change). (1) and (2) are no longer called open: AC §2.2.1
  "Smoothness" prints 1.89e-6, 1.88e-6 and 1.96e-6, and the comment on `starAyanamsaMemo` names "the largest benched
  request" (`ephemeris.ts:343`). Neither "its one table now" nor "still open" remains in the text.
- **AC's κω²** (minor; AC's file). `astro-core.md:1012-1013` prints 1.69e-6 °/d², and
  20.4955/3600 × (2π/365.25)² = 1.6847e-6. New request R24 to the C1 lane: print 1.685e-6 °/d².
- **The clipped lookback's date** (minor). `t0 − 400 < jdUtMin` means windows starting before JD 2378896.548,
  1801-02-05T01:09:07Z (`jdUtMin` = JD 2378496.548, 1800-01-01T01:09:07Z), not "before 1801-02". §5.4, INV-GO5-2 and
  D7 now give `jdUtMin` + 400 d with that JD and date. The rule is unchanged.
- **Line 2 in "Per line"** (minor). The conclusion read "175 to 190 ms" for the landed memo. It now reads "about
  190 ms (175 to 190 ms by fix round 8's `Map`)", as §9.2, §9.3 and R19 do.
- **§1's 1/64-d figures** (minor). They are now described as AC's figures before C1 wave 3; AC §2.2.1 gives 1.89e-6,
  1.88e-6 and 1.96e-6 since then (R23 (1)).
- **Check.** `check.sh docs/spec/redesign/IR-GO.md test/engine/transitSpans.test.ts
  test/engine/transitSpans.dump.test.ts test/shared/doubleTransit.test.ts oracle/tests/test_transit_spans.py`
  (`check-93074`, on the final text but this line and the check id in R23): lint passes, vitest 164 of 164, and the
  oracle file 50 of 50. Typecheck fails only in `test/ui/instruments/strands.test.ts:1906-1909` (`Map.groupBy` under
  the test tsconfig's library), S14's file, not IR-GO's. Every phrase the oracle test reads is unchanged
  (`irgo-c5/phrases.py` against the text before this fix: 919 literals, 0 changed, no stamp or JD lost).
- **Requests.**
  - AC's owner (the C1 lane): R24 (κω² at `astro-core.md:1013`). The requests of the third wave for R23 (1), (2) and
    (3), and for (ii), are withdrawn: (1) to (3) are applied, and (ii) is not needed.
  - The lead: C55's precondition is met, so the quiet run of R19 can proceed now, timed as §9.3 says. No budget or
    timed test changes.
  - IR-GO-oracle: none. No rule changed. The clipped-lookback date is the same rule (`t0 − 400 < jdUtMin`), stated
    exactly.

### IR-GO fix after the third wave's second review (2026-12-14, TypeScript side)

The review raised five problems: one major and four minor, all in this spec's text or in a comment of AC's file. Each
was checked against the files as they stand, and each is real. Only this spec changed: no engine source, test or
fixture.
- **Two hosts, two memos** (major). Reproduced (§12 `port/c/irgo-w3-fix2/two_hosts.out`). The app runs the engine in
  two utility processes (`src/main/engineHost.ts`), and `starAyanamsaMemo` is module state of `ephemeris.ts`, so each
  host keeps its own memo. `requestRole` (`src/engine-host/protocol.ts`) sends `transitSignSpans` to host A and
  `transitLedger` to host B, and any request with `prefetch: true` to host B. With two forked processes routed by
  `requestRole`, the untimed GO1 request without `prefetch` ran on host A, and line 2 on host B made 35 204
  `get_ayanamsa_ex_ut` calls in its first round and none in the next two: each was the same request sent again, which
  would hide a miss. With `prefetch: true`, or with an untimed `transitLedger` request (7 086 calls where the GO1
  request makes 15), the untimed request ran on host B and every round made a first request's 35 204. Fixed: §9.3 "How
  the quiet run times these lines" now says that each host keeps its own memo, that the untimed request goes to the
  timed request's host, and that before line 2 it carries `prefetch: true`; it marks `memo_methods.out` and
  `landed_r23.out` as runs in one process with one memo and gives the two-process counts. R19, R22 and R23's status
  follow, and so do §12's rows for the two in-process runs and the log entry of the fix after Port-C review 2.
- **R24's middle factor** (minor). (2π / 365.25 d)² = 2.959234e-4 d⁻², so R24 now prints 2.95923e-4 d⁻². The product,
  1.6847e-6 °/d², was right and is unchanged.
- **−1.53e-6 over 1 d** (minor). `mpp_all.out:10-11` gives −1.5350e-6 over 0.25 d and −1.5249e-6 over 1 d. §1, R23 (1)
  and the log entry of the fix after Port-C review 1 now print −1.53e-6 over 0.25 d and −1.52e-6 over 1 d. The
  conclusion holds: the 1/64-d step reads SE's irregularities.
- **The memo comment's "one"** (minor; AC's file). Reproduced (§12 `port/c/irgo-w3-fix2/rate_case.out`): a request of
  12 distinct instants, one of them found in the previous table without a rate and dropped by a turn-over later in the
  request, makes 16 calls where the same request on an empty memo makes 14; its rate is computed twice at that instant
  and (2) once. The comment at `ephemeris.ts:342-343` ("never computes one twice") reads as both; AC §2.2.1 "Cost"
  says (2). R24 (2) asks the C1 lane to make the comment say (2) and name the rate case.
- **"Never reads the previous table"** (minor). `starAyanamsaEntry` reads the previous table on every miss in the
  current one (`ephemeris.ts:371`). §9.3 "R23 (3) as landed", R23 and the log entry of the fix after the third wave's
  review now say that a first request finds nothing in the previous table.
- **Check.** `check.sh docs/spec/redesign/IR-GO.md test/engine/transitSpans.test.ts
  test/engine/transitSpans.dump.test.ts test/shared/doubleTransit.test.ts oracle/tests/test_transit_spans.py`
  (`check-23357`, on the final text but this line, the requests below and one load figure in §12): typecheck and lint
  pass, vitest 164 of 164 on the three test files, and the oracle file 50 of 50, which reads this spec's phrases.
- **Requests.**
  - IC (owner of `scripts/bench-host.mjs`): R22 as corrected, needed only if the bench runs lines 2 and 10 to 14 under
    a star-anchored mode. Before each timed round, the untimed request goes to the timed line's host: as it is before
    lines 10 to 14 (host A), with `prefetch: true` before line 2 (host B).
  - The lead: R19 over IPC as corrected in §9.3 "How the quiet run times these lines": the untimed request on the
    timed request's host, so with `prefetch: true` before line 2. In process, `withUserDeltaT` as before. No budget,
    value or timed test changes.
  - AC's owner (the C1 lane): R24 (1) with the corrected working (2.95923e-4 d⁻²; still 1.685e-6 °/d² at
    `astro-core.md:1013`), and R24 (2), the wording of the comment on `starAyanamsaMemo`.
  - IR-GO-oracle: none. No rule changed.

### IR-GO fourth wave (2026-12-14, TypeScript side; Port-C rulings C55 and C88)

The list held the five open findings of the third wave's second review (the fix after it addressed each, and no one
reviewed that fix), the two requests to the lead carried from that fix, and C55 as the lead's quiet bench of
2026-12-14 decided it (C88). Each item was checked against the files as they stand. Only this spec changed: no engine
source, test or fixture.
- **The five findings.** Each fix holds:
  - Two hosts, two memos (major): §9.3 "How the quiet run times these lines", R19, R22 and R23's status send the
    untimed request to the timed request's host, with `prefetch: true` before line 2, and mark `memo_methods.out` and
    `landed_r23.out` as in-process runs with one memo. `requestRole` still sends a request with `prefetch: true` to
    host B (`src/engine-host/protocol.ts:204-206`). C101 rules when a prefetch may queue host-B work, so §9.3 now
    adds that the untimed `transitLedger` request reaches host B by its channel, whatever is done with prefetches.
    `two_hosts.out` gives the counts the text cites (35 204, then 0 and 0 without `prefetch`; 35 204 in each round
    with it, and after the untimed `transitLedger` request).
  - R24's middle factor (minor): R24 prints 2.95923e-4 d⁻², and no 2.95925e-4 is left in the file.
  - −1.52e-6 over 1 d (minor): §1, R23 (1) and the log entry of the fix after Port-C review 1 print it. One residual
    was found and fixed: §12's row for `mpp_all.py` still gave "−1.53e-6 over 0.25 d and 1 d". It now reads
    "−1.53e-6 over 0.25 d and −1.52e-6 over 1 d", as `mpp_all.out:10-11` gives (−1.5350e-6 and −1.5249e-6).
  - The memo comment's "one" (minor; AC's file): `ephemeris.ts:342-343` still reads "never computes one twice", and
    `astro-core.md:1013` still prints κω² as 1.69e-6 °/d². R24 (1) and (2) are open in the C1 lane; R24 now says so.
  - "Never reads the previous table" (minor): the phrase is gone, and §9.3, R23 and the log say that a first request
    finds nothing in the previous table, as `ephemeris.ts:371` and `landed_r23.out` show.
- **C55 as the quiet bench decided it (C88).** The bench ran IC §14's lines under the default settings (`LAHIRI`,
  geocentric positions, mean nodes; `scripts/bench-host.mjs` `natal` reads the stored settings, and `sky.ts:41` makes
  `LAHIRI` the default). Host p95: line 2 94.1 ms against 150 ms, lines 10 to 14 4.38, 259.0, 2.00, 16.1 and 24.0 ms.
  C88 names no slow series, and measures GO5 under topocentric positions and under an unknown time at the final gate.
  §9.1, §9.2 (a row in the host-B table), §9.3's settings table (its head and the star-anchored line-11 row), "How
  the quiet run times these lines", "If the quiet run misses", R13, R15, R19, R22, R23's status, the merge conditions
  and §12 now record these figures. Outside the earlier log entries, which keep their text as of their dates, no text
  says any longer that the quiet run "can proceed now".

  The bench timed no line under another setting. Scaled from its figures by the in-process ratios of §9.2 and §9.3, a
  first request under the star-anchored modes is about 474 to 502 ms for line 11 (against 500 ms) and about 193 ms for
  line 2 (against 150 ms); line 2 is about 670 ms under topocentric positions and about 138 ms with true nodes. These
  are expectations, not judged figures. IR-GO asks the lead whether the final gate's bench times them beside GO5's
  topocentric and unknown-time cases (R13, R19). No budget, value or timed test changes.
- **Check.** `check.sh docs/spec/redesign/IR-GO.md test/engine/transitSpans.test.ts
  test/engine/transitSpans.dump.test.ts test/shared/doubleTransit.test.ts oracle/tests/test_transit_spans.py`
  (`check-36889`, on the final text but this line): typecheck and lint pass, vitest 164 of 164 on the three test
  files, and the oracle file 50 of 50, which reads this spec's phrases. Every phrase the oracle test reads is
  unchanged (`irgo-c5/phrases.py` against the text before this wave: 919 literals, 0 changed, no stamp or JD lost).
- **Requests.**
  - The lead: whether the final gate's bench times R19's star-anchored first requests (lines 2 and 11, by §9.3's
    method) and R13's line 2 under topocentric positions and with true nodes. The two carried requests are answered by
    C88.
  - AC's owner (the C1 lane): R24 (1) and (2), unchanged and still open.
  - IR-GO-oracle: none. No rule changed.

### IR-GO fix after the fourth wave's review (2026-12-14, TypeScript side)

The review raised six minor findings, all in this spec's text; findings 1 and 4 are one, and so are 2 and 3. Each was
reproduced before it was fixed. Only this spec changed: no engine source, test or fixture.
- **R24's status (findings 1 and 4).** AC applied R24 (1) and (2) in the C1 lane after the fourth wave's text was
  written. `astro-core.md` §2.2.1 "Smoothness" prints κω² = 1.685e-6 °/d² with its working, "Cost" names the rate
  case, the comment on `starAyanamsaMemo` reads as R24 (2) asked, and AC's log has the entry "Memo wording (IR-GO
  R24)"; `grep '1\.69e-6' docs/spec/astro-core.md` finds nothing. R24's status now says both are applied. R24 cites
  AC's files by section and function name, since the line numbers it gave had moved, and describes the old wording in
  the past tense. R23's status gives κω² as 1.685e-6 °/d² since R24 (1), R23 (2) drops its line citation, and the
  merge conditions say that R23 and R24 are applied. The fourth wave's entry keeps its text as of its date. Its
  requests to the C1 lane are withdrawn.
- **The quiet bench's row in the host-B table (findings 2 and 3).** The row began at column 0 inside a list item, so
  a GFM renderer ended the table and the list before it: `pandoc -f gfm -t html` gave it as a paragraph of pipes. It
  is now indented by two spaces, as the other rows are. `pandoc` renders the three rows in one table, with the note
  after it inside the list item (§12 `port/c/irgo-w4r1-fix/tbl.html`), and no other table row in the file differs in
  indent from the row above it. The figures stand (`bench-1214/bench.log`: host p50 85.6 ms, p95 94.1 ms, engine
  84.1 / 92.4 ms; load average 2.5, 3.3, 4.6 at the start and 3.61 at the end).
- **Two bases called "the quiet `LAHIRI` figure" (finding 5).** Before C88 the phrase named the lowest-load `LAHIRI`
  figures then measured: the review's in-process medians at load 2 to 3.5 (§9.3's settings table, "Defaults":
  269.4 ms for line 11, 92.7 ms for line 2, 39.1 ms for S14's GO5 request) and §9.1's in-process medians at load 11
  for lines 10, 12, 13 and 14. After C88 the same words also named the quiet bench's host p95 (259.0 ms and 94.1 ms).
  The first is now "the low-load `LAHIRI` figure", with its value, and the second "the quiet bench's host p95", in
  §9.1, §9.3 (the last column of both ratio tables, defined once above the first, the text under each, and the
  first-request bullet of "R21 as landed") and R19. Each of these places says that the figures scaled from C88 replace
  those scaled from the low-load figures: about 474 to 502 ms for line 11 (259.0 × 1.83 to 1.94) and 193 ms for line
  2 (94.1 × 2.05), and, newly printed, about 35 ms for line 14 (24.0 × 1.44). §9.1 no longer says that the lead's
  quiet run "decides it", and R19 no longer asks for the measure "now, before any named slow series". Both now say
  that C88 timed no line under these modes, so R19's run has not been made, and ask the lead whether the final gate's
  bench times it.
- **C101 in "How the quiet run times these lines" (finding 6).** C101 rules when a prefetch may queue host-B work,
  not how a prefetch is routed: `requestRole` still sends a request with `prefetch: true` to host B
  (`src/engine-host/protocol.ts`). The clause now says that the untimed `transitLedger` request does not depend on
  whether a prefetch may queue host-B work (C101).
- **Check.** `check.sh docs/spec/redesign/IR-GO.md test/engine/transitSpans.test.ts
  test/engine/transitSpans.dump.test.ts test/shared/doubleTransit.test.ts oracle/tests/test_transit_spans.py`
  (`check-96245`, on the final text but this line): lint passes, vitest 164 of 164 on the three test files, and the
  oracle file 50 of 50, which reads this spec's phrases. Typecheck fails on one error in another lane's file
  (`test/ui/instruments/kit/ruleLine.test.ts:666`), none in IR-GO's. Every phrase the oracle test reads is unchanged
  (`irgo-c5/phrases.py` against the text before this fix: 919 literals, 0 changed, no stamp or JD lost).
- **Requests.**
  - AC's owner (the C1 lane): none. The fourth wave's requests, R24 (1) and (2), are withdrawn: AC applied both.
  - The lead: as in the fourth wave, whether the final gate's bench times R19's star-anchored first requests (lines 2
    and 11, by §9.3's method) and R13's line 2 under topocentric positions and with true nodes.
  - IR-GO-oracle: none. No rule changed.

### IR-GO close-out wave (2026-12-15, TypeScript side)

The close-out wave's items were the fourth wave's six review findings, the lead's question on the final gate's bench
and S18's two requests on §3's tag quote. Each was checked against the files as they stand. Only this spec changed:
no engine source, test or fixture.
- **The fourth wave's six findings: fixed by the fix after the fourth wave's review**, each confirmed again.
  - R24's status says (1) and (2) are applied. R24 and R23 cite AC's files by section and function name, with no line
    number. `astro-core.md` §2.2.1 prints κω² = 1.685e-6 °/d² with its working, and `grep '1\.69e-6'` finds nothing
    there. The comment on `starAyanamsaMemo` reads as R24 (2) asked.
  - The quiet bench's row in §9.2's host-B table is indented as the rows above it. Run again on the current text,
    `pandoc -f gfm -t html` gives what §12 `port/c/irgo-w4r1-fix/tbl.html` records: one table of a header and three
    rows, the quiet bench's row among them. No table row in the file differs in indent from the row above it.
  - §9.1, §9.2, §9.3 and R19 name each base with its value: the low-load `LAHIRI` figures (269.4 and 92.7 ms) and
    the quiet bench's host p95 (259.0 and 94.1 ms; C88). The phrase "the quiet `LAHIRI` figure" stands only in dated
    log entries.
  - §9.3 "How the quiet run times these lines" cites C101 for whether a prefetch may queue host-B work.
- **The final gate's bench (R13, R19).** Rulings C102 to C116 do not answer it. C88 stands as given: it timed lines 2
  and 10 to 14 under the default settings only, and it names no slow series. The question to the lead stands as the
  fourth wave put it.
- **§3's tag quote (S18's requests, IN-river §1 "Rule line").** §3 quoted the River's tag as `[modern: K. N. Rao]`.
  The River draws `gocara aspects: K. N. Rao`, kind modern, because a tag's words hold no bracket (IK §11). §3 now
  quotes the drawn words. INSTRUMENTS T1-02's rule line and INSTRUMENTS-PORT §6.10 still print the bracket form.
  They are the lead's files, so IR-GO passes S18's request on to the lead.
- **Requests.**
  - The lead: INSTRUMENTS.md T1-02's rule line (`gocara aspects [modern: K. N. Rao]`, :848-849) and
    INSTRUMENTS-PORT.md :1835 (`[modern: K. N. Rao]`) to read `gocara aspects: K. N. Rao`, kind modern (S18's request).
    The question on the final gate's bench, as above.
  - IR-GO-oracle: none. No rule changed.
