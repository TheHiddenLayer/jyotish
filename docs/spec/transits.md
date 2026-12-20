# Spec: Transits (ledger, Saturn cycle, gocara, kakṣyā)

Status: research spec, authoritative for the E13a implementation (`src/engine/transits.ts`,
`src/engine/dumpExt/transits.ts`, `src/shared/astro/kakshya.ts`, `src/shared/astro/gochara.ts`,
`src/shared/settings/transits.ts`, `src/shared/types/transits.ts`) and for the independent oracle
`oracle/py/transits.py`. Topic owner: `transits`.
Plan: plan-final §5 E13a; plan-fixes E13 items 1–4 (Phase a). Eclipses, returns and varṣaphal (E13b/E13c) are
deferred (SCOPE) and are not specified here.

Two programmers who follow this document MUST produce the same event set, the same classifications and instants that
agree within 1 ms (the dump tolerance is 1e-5 d); station instants agree exactly when both use the reference bisection
that §3.5 mandates for them. Every numbered rule below is either sourced (§11) or marked
**[CONVENTION]** (an app rule with no classical source, chosen so the result is deterministic).

---------------------------------------------------------------------------------------------------

## 0. Conventions, sources, notation

### 0.1 Notation

- Angles in degrees, float64. `norm(x)` and `splitLongitude(λ)` exactly as astro-core §1.4 and vargas §1.2
  (`splitLongitude` returns `{sign 0..11, deg ∈ [0, 30)}` with its guards). Sign index 0 = Aries … 11 = Pisces.
- Nakshatra index 0 = Aśvinī … 26 = Revatī, exactly as jaimini-misc §10.1 (27 nakṣatras, no Abhijit):
  `p = floor(norm(λ)·108/360)` clamped to `0..107`, `nak = floor(p/4)`. The multiply-first form is mandatory
  (jaimini-misc §0.2).
- "n-th from sign A" is `(A + n − 1) mod 12`; "house of sign S counted from sign A" is `h(A, S) = ((S − A) mod 12) + 1`
  (1..12), jaimini-misc §0.2.
- Graha order (sorting and output order): `Su Mo Ma Me Ju Ve Sa Ra Ke`. The kakṣyā order is a different list (§6).
- Instants are `jdUt` (UT1 Julian Day, float64). `1 ms = 1/86 400 000 d = 1.1574074074074074e-8 d`.
- Every interval is half-open `[start, end)`. A value exactly on a boundary belongs to the later segment
  (jaimini-misc §0.2, vargas §1.3).
- "λ(t)" is the sidereal longitude of a body at `t`, and "v(t)" its sidereal speed (°/day), both from the engine's
  position function with the **same settings snapshot** as the natal chart (§1.2). "v_geo(t)" is the same speed with
  `core.positions.topocentric` off (equal to v(t) under geocentric settings); it drives the motion predicate (§2).

### 0.2 Citation keys

| Key | Source | How consulted |
|---|---|---|
| PD | Mantreśvara, *Phaladīpikā*, tr. V. Subrahmanya Sastri, 2nd ed. (1950). Ch. 1 (Definitions), ch. 23 (Aṣṭakavarga), ch. 26 (Transits of Planets). | OCR text read 2026-12-07 on wisdomlib: `https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation/d/doc1621573.html` (ch. 1, p. 46), `…/doc1621595.html` (ch. 23, pp. 300–302), `…/doc1621598.html` (ch. 26, pp. 321–323). wisdomlib marks the OCR "not proofread"; every number used here was checked against the Sanskrit (PD-SKT). Ch. 26 ślokas 2–8 re-read 2026-12-08 in the archive.org text of the same edition (item `Phaladeepika2ndEd.1950ByVSubrahmanyaSastri`, djvu OCR; cached in the session scratchpad as `e7c/dl_pd/pd_djvu.txt`) for ruling 1 (§5.2). **Page numbers:** "p. 46", "pp. 300–302" and "pp. 321–323" (here, in E13A-X and in `docs/plan/SCOPE.md` ruling 1) are wisdomlib's numbering, not the printed page. The printed pages of that scan, read from its running heads (2026-12-08): ch. 1 śl. 17 on p. 9; ch. 23 śl. 16–19 on pp. 263–265; ch. 26 śl. 1–2 on p. 286 (after ch. 25's colophon; the head before it reads "Sl. 27-30 285"), śl. 3–5 on p. 287, the end of śl. 5 and śl. 6–8 on p. 288 (śl. 9 opens p. 289). This spec cites PD by adhyāya and śloka, with both page numbers where it names a page. |
| PD-SKT | *Phaladīpikā* Sanskrit text with English and Hindi renderings, siva.sh reader | Read 2026-12-07: `https://www.siva.sh/phaladeepika/26/1-5`, `…/26/2`, `…/26/5`, `…/26/6-10`, `…/26/8`. The English rendering on this site names no translator; only the Sanskrit is relied on. |
| SS | *Sūrya Siddhānta*, tr. E. Burgess (1860), ch. 12 | `https://www.swaveda.com/texts/surya-siddhanta/12/`, v. 12.31, read 2026-12-07. |
| DEKHO | dekhopanchang.com, "Ashtakavarga" lesson, kakṣyā table | `https://dekhopanchang.com/en/learn/ashtakavarga`, read 2026-12-07 (secondary). |
| PAC-NL26 | Positional Astronomy Centre (IMD, Kolkata), "Sidereal (Nirayana) Longitude of Sun, Moon and all planets", daily at 0h TT | `https://packolkata.imd.gov.in/download/nirlon/nlongitude.htm` → `Sun.pdf`, `Moon.pdf`, `Mercury.pdf`, `Venus.pdf`, `Mars.pdf`, `Jupiter.pdf`, `Saturn.pdf`, retrieved 2026-12-07 (SHA-256 in E13A-X). Rows 2025-12-29 … 2027-01-11 (Moon … 2027-02-02), longitudes printed to 0.0001″. PAC produces the Rashtriya Panchang and the Indian Astronomical Ephemeris. |
| VAYA | vaya.so transit archive, `https://vaya.so/astrology/transits/<year>/<body>` | Pages for Saturn 2022, 2023, 2025–2030, 2032, 2034; Jupiter 2025, 2026; Mercury 2026; Venus 2026; Rahu 2025; Ketu 2025. Read 2026-12-07. The page says its positions are sidereal and use NASA JPL ephemeris data; times rendered in UTC for our fetch (§11.2). |
| DRIK-TR | Drik Panchang transit pages, New Delhi, IST | `https://www.drikpanchang.com/planet/transit/shani-transit-date-time.html?year=<Y>` (2022, 2023, 2025, 2027), `…/guru-transit-date-time.html?year=2025`, `…/planet/transit/nakshatra/shani-nakshatra-transit-date-time.html?year=2025`, `…/planet/retrograde/shani-retrograde-date-time.html?year=2025`. Read 2026-12-07. |
| DRIK-SS | Drik Panchang, "About Shani Sadesati" | `https://www.drikpanchang.com/jyotisha/sadesati/info/about-shani-sadesati.html`, read 2026-12-07. |
| AS-SS | AstroSage Sade Sati tables | `https://astrosage.com/sadesati/pisces.asp`, `…/leo.asp`, read 2026-12-07. |
| HP-SS | HinduPad, "Sadesati for Meena Rashi" | `https://hindupad.com/sadesati-meena-rashi/`, read 2026-12-07. |
| WP-SS | Wikipedia, "Sade Sati" | `https://en.wikipedia.org/wiki/Sade_Sati`, read 2026-12-07 (secondary; the 45° passage is uncited there). |
| PVR-C6 | P.V.R. Narasimha Rao, *Vedic Astrology: An Integrated Approach*, Chart 6: BAV, SAV and the Sun's prastāra | As transcribed and verified in strength §A8.1 [PUBLISHED]. |
| E13A-X | `test/fixtures/external/E13a.json`: every external vector of this spec, with input, expected value, tolerance, source and how it was obtained. | — |

### 0.3 What this spec changes elsewhere (requests, not edits)

- NORTH-STAR §2.23 gocara table: the nodes row and two Venus vedha pairs disagreed with PD 26.2 and PD 26.8, and the
  node-vedha variant line gave Saturn's pairs, which since ruling 1 apply only under `asSaturn` (§5.5, §12 item 3).
  Applied to `docs/NORTH-STAR.md` on 2026-12-08, with the requirement rows that depended on it.
- strength §A3: the kakṣyā order is now sourced (PD 23.16–19, SS 12.31); the "UNVERIFIED" tag can go (§6.1).
- display §8.4(b) vs strength §A3 (prastāra row order): resolved in §6.4.
- astro-core §7.1: under `core.positions.topocentric` the chart's R flag reads the topocentric speed, which the
  diurnal parallax swings through zero around a station; the ledger's motion predicate is the geocentric speed (§2).

---------------------------------------------------------------------------------------------------

## 1. Inputs, settings snapshot, errors, cancellation

### 1.1 Entry points

```
transitLedger(input: ChartInput, settings: CalcSettings, startJdUt, endJdUt, bodies?, opts?) → TransitLedger
transitLedgerForChart(natal: ChartResult, startJdUt, endJdUt, bodies?, opts?)          → TransitLedger
saturnCycle(natal: NatalRef, startJdUt, endJdUt, settings, opts?)                   → SaturnCycle      (§4)
gochara(natal: NatalRef, transitSigns: Record<PlanetId, SignIndex>, settings)        → GocharaRow[]     (§5; pure)
kakshyaOf(λ) / kakshyaRow(body, λ, av: AshtakavargaResult)                           → KakshyaInfo / row (§6; pure)

NatalRef = { moonSign, moonLon, lagnaSign }   // from the natal chart computed with `settings`
opts     = { signal?: { readonly aborted: boolean } }      // saturnCycle also takes geo?: GeoPosition
```

- `transitLedger` computes the natal chart of `input` with `settings`, then the ledger (§3), the Saturn cycle (§4)
  and the warnings (§1.5). `bodies` absent means all nine grahas; when given, it filters events and `initial` only.
  The Saturn cycle is always computed (it depends on Saturn alone).
- `transitLedgerForChart` is the same ledger for an already computed natal chart: it uses `natal.settings`, the natal
  place as observer and the chart's Moon, Lagna and Aṣṭakavarga, and equals `transitLedger(natal.input,
  natal.settings, …)`. Under an unknown birth time it reads the chart's `unknownTime.moonSigns` for
  `saturnByMoonSign` (§4.6).
- `saturnCycle` needs `opts.geo` (the natal place) when `core.positions.topocentric` is on; without it the call is
  `INVALID_INPUT`. Geocentric settings ignore `geo`.
- `gochara` and `kakshyaOf`/`kakshyaRow` are pure and DOM-safe; the renderer imports them (D24: one implementation).
  `kakshyaOf`/`kakshyaRow` live in `src/shared/astro/kakshya.ts`, `gochara` (with its §5.2–§5.3 tables) in
  `src/shared/astro/gochara.ts`. The shared modules throw a plain `RangeError` for invalid input; the engine
  re-exports `gochara` and maps that error to `INVALID_INPUT`.

### 1.2 Same settings snapshot (PF E13 item 1)

Transit positions use exactly the settings of the natal chart: `core.ayanamsa.*`, `core.nodes.type`,
`core.nodes.alwaysRetrograde`, `core.positions.topocentric` (observer = the natal `place`; residence history is deferred,
so the birth place is the only place available), and the engine's ΔT. The natal Moon sign, Moon longitude, Lagna sign
and Aṣṭakavarga come from that natal chart. Ketu is `λKe = norm(λRa + 180)` with Rahu's speed (astro-core §3.1).
The result echoes the basis: `basis = { ayanamsa: mode, nodes: type, nodesAlwaysRetrograde, topocentric }`.

### 1.3 Window and range

- Require `startJdUt < endJdUt`, `endJdUt − startJdUt ≤ 120 × 365.25 d` (the IPC validator already enforces both),
  and `jdUtMin ≤ startJdUt` and `endJdUt ≤ jdUtMax` of `ephemerisRange()` (astro-core §1.3.1). Otherwise the error code
  is `DATE_OUT_OF_RANGE` (or `INVALID_INPUT` for a non-finite or reversed window).
- Write `t0 = startJdUt`, `t1 = endJdUt`. The window is `[t0, t1)`.

### 1.4 Cancellation (PF E13 "loops take a cancel flag")

`opts.signal` is an AbortSignal-like object supplied by the engine host (E18). The engine reads `signal.aborted`
before each body and at least once every 1 000 ephemeris evaluations. When it is `true`, the call throws an error with
code `CANCELLED` (EngineErrorCode) and returns no partial result. Without `opts.signal` nothing is checked.

### 1.5 Warnings (`TransitLedger.warnings`, ChartWarning shape)

| Code | Severity | When | Suggested message |
|---|---|---|---|
| `TRANSIT_SEARCH_CLIPPED` | info | the Saturn-cycle search range (§4.1) was cut by `jdUtMin` or `jdUtMax` | "Saturn periods near the ephemeris limit (1800 or 2400) may extend beyond it." |
| `TRANSIT_TRUE_NODE_GRID` | info | `core.nodes.type = 'true'` and Ra or Ke is followed | "True nodes are sampled every 6 hours: a reversal of Rāhu and Ketu that begins and ends between two samples is not listed, so short reversals, and the instants listed near them, can depend on the window start." (§3.1) |
| `TRANSIT_TOPOCENTRIC_STATIONS` | info | `core.positions.topocentric` and at least one followed body whose motion predicate is geocentric while its topocentric speed can have the other sign: Ma, Me, Ve, Ju, Sa (the parallax swing, §3.1), or Ra/Ke when `core.nodes.type = 'true'` and `core.nodes.alwaysRetrograde = false` (SE's topocentric node speed, §2; fix round 3). Not for mean nodes (their speed stays negative) or always-retrograde nodes (their R flag never turns) | "Topocentric positions: stations (vakra) and the retrograde state follow each body's geocentric motion, not its topocentric speed, which can change sign near a station; sign and nakṣatra changes use the topocentric longitude." (§2, §3.1, §3.6). Until Request 7 (E5) lands, the chart's R flag reads the topocentric speed, so near a station it can disagree with the ledger's `initial.retrograde` and stations; this note is what tells the user. (Strings pass, 2026-12-08: the engine wrote "body’s" with U+2019 and the oracle "nakshatra"; the engine, the oracle and this text now read as here, with this spec's ASCII apostrophe, and a test on each side compares the whole text.) |
| `UNVERIFIED_RULE` (general) | info | one per active rule without a verified classical source: `transits.sadeSati.basis = 'degreeWindow'`, `transits.kantaka.reference = 'lagna'`, `transits.gochara.nodes = 'asSaturn'` (the DISPUTED variant; the DEFAULT `asSun` raises none), `transits.vedha.nodes = 'included'`. `data: { setting }` names the key | names the setting and its source status (§9). For `asSaturn`: "Gocara of Rāhu and Ketu as Saturn (3rd, 6th, 11th from the Moon): no verse for it located; Phaladīpikā 26.2 judges the nodes like the Sun (3rd, 6th, 10th, 11th)." (Strings pass, 2026-12-08: it began `Gochara`; the IAST `Gocara` is how the Transits panel titles it.) |

Warnings are listed in the order of this table (one `UNVERIFIED_RULE` per rule, in the order given). Each `UNVERIFIED_RULE`
depends on the settings only, not on the bodies followed.
`transits.gochara.nodes = 'asSaturn'` raises its note when it is chosen, and only then: it is DISPUTED (§5.2, §9) and no
verse for it is located (§11.4). The DEFAULT `asSun` has a verse (PD 26.2) and raises none, so under the default
settings the ledger carries no `UNVERIFIED_RULE` at all (orchestrator ruling 1 of 2026-12-08, `docs/plan/SCOPE.md`
"Orchestrator rulings after the Wave 1 engine integration"; fix rounds 5–6 had `asSaturn` as the DEFAULT and raised
the note for it there, per NORTH-STAR R34).
`TransitsWarningCode = 'TRANSIT_SEARCH_CLIPPED' | 'TRANSIT_TRUE_NODE_GRID' | 'TRANSIT_TOPOCENTRIC_STATIONS'`.

---------------------------------------------------------------------------------------------------

## 2. Classification predicates

For a body B and instant t, with `λ = λ_B(t)`:

| Kind K | Class `c_K(λ)` | Classes N_K | Unit |
|---|---|---|---|
| `sign` | `splitLongitude(λ).sign` | 12 | 30° |
| `nakshatra` | `floor(min(107, floor(norm(λ)·108/360)) / 4)` | 27 | 13°20′ |
| `arc(b0)` (Sāṛhe Sātī degree window, §4.3) | `splitLongitude(λ − b0).sign` | 12 | 30° from `b0` |

- These are the chart's own classifiers, so the ledger and a chart computed at the same instant always agree
  (INV-T4).
- **Motion predicate.** `retro_B(t) = v_geo,B(t) < 0` (`v = 0` counts as direct), where `v_geo` is the **geocentric
  sidereal** speed: the speed of the chart's own position function (same ayanāṃśa and node settings) without
  `SEFLG_TOPOCTR`, that is the `SEFLG_SIDEREAL` call's speed, or under the star-anchored ayanāṃśas `TRUE_CITRA`,
  `TRUE_REVATI` and `TRUE_PUSHYA` the speed of astro-core §2.2.1 (4) (Port-C ruling C1: the mean-equinox speed minus
  the rate of the ayanāṃśa without the Sun's deflection of the star). Under geocentric settings it is the chart's own
  speed `v`, the quantity that sets the chart's R flag (astro-core §7.1). The station of a body is a change of
  `retro_B`. Stations are roots of the **sidereal** speed, not of the tropical speed; for Saturn the two differ by up
  to about 76 min over 1990–2049 (59 min at both 2026 stations), and by near zero where the nutation rate cancels the
  precession rate (IR-SU §0.3; COMPUTED, pyswisseph 2.10.03, Lahiri, geocentric; §11.3, open question 1).
- **Why geocentric under topocentric positions.** Vakra is the planet's own apparent motion against the stars. The
  diurnal parallax swings a planet's topocentric speed through zero several times a day for up to 2.5 days around a
  station (§3.1); that is the observer turning with the Earth, not a reversal of the planet. SE's topocentric speed of
  the true node also differs from the geocentric one by up to 0.0052 °/day (mean node 2.1e-6 °/day) while the
  longitude is identical (COMPUTED, pyswisseph 2.10.03, Lahiri, 2 000 random instants 1900–2100, New Delhi), so it is
  not the derivative of the node's longitude. Positions, classes and the station `lon` stay those of the chart's
  position function (topocentric when the setting is on). [CONVENTION, fix round 1; §11.3 open question 9.]
- **Sun and Moon** never change `retro` (astro-core §7.1). **Mean nodes** have constant negative speed
  (−0.05299 °/d, astro-core §3.2) and never change `retro`.

---------------------------------------------------------------------------------------------------

## 3. The transit ledger (PF E13 item 1; NS §2.23 search algorithm)

### 3.1 Per-body grid step

The event set is defined on a canonical sample grid. The steps are chosen so that (a) no motion episode (direct or
retrograde run) is shorter than one step and (b) a body moves less than half a nakṣatra in one step. Both bounds were
measured over the whole bundled range (COMPUTED, pyswisseph 2.10.03, Lahiri, 1800-01-01 … 2400-01-01, 0.25-d scan;
`$SCRATCH/e13a/episodes.py`):

| Body | `h_B` (d) | max \|v\| °/d | shortest retrograde run | shortest direct run | stations located | slow below (°/d, §3.5) |
|---|---|---|---|---|---|---|
| Su | 1 | 1.0198 | — | — | no | — |
| Mo | 0.5 | 15.4008 | — | — | no | — |
| Me | 1 | 2.2033 | 19.75 d | 87.75 d | yes | 0.4 |
| Ve | 1 | 1.2624 | 40.75 d | 538.0 d | yes | 0.4 |
| Ma | 1 | 0.7915 | 59.75 d | 684.0 d | yes | 0.4 |
| Ju | 1 | 0.2427 | 117.5 d | 272.25 d | yes | 0.04 |
| Sa | 1 | 0.1341 | 133.5 d | 235.25 d | yes | 0.04 |
| Ra, Ke (mean) | 1 | 0.0530 | — | — | no | — |
| Ra, Ke (true) | 0.25 | 0.5059 | ≤ 0.01 d (see below) | ≤ 0.01 d | yes | — (bisection only, §3.5) |

Per-step motion is at most 7.70° (Moon), below the 13°20′ nakṣatra, so at most one boundary of each kind is crossed
per monotonic sub-interval.

**True node.** Its speed changes sign about 54 times a year, and runs as short as the scan resolution exist (1 612
runs in 2000–2030 at a 0.005-d scan; 46 direct runs shorter than 0.5 d). Some of the shortest runs are numerical: the
SE speed is positive while the longitude decreases by 0.12″. The event set for the true node is therefore *defined* by
the 0.25-d grid: reversals that start and end inside one grid step are not listed, and `TRANSIT_TRUE_NODE_GRID` says so.
[CONVENTION; NS §2.23 asks for a step ≤ 0.5 d.]

**Topocentric positions.** The table above is geocentric. With `core.positions.topocentric` the diurnal parallax adds
a daily wobble to the longitude and the speed. Measured (COMPUTED, pyswisseph 2.10.03, Lahiri, every geocentric
station 1900–2100 at four observers: 0° N 0° E, New Delhi, 60° N 18.95° E and 45° S 70° W, elevation 0; 10-min scan
of the topocentric position within ±4 d of the station; fix round 1, `$SCRATCH/e13a-fix1/wobble3.py`):

| Body | stations × observers | with more than one sign change of the topocentric speed | most sign changes | farthest change from the geocentric station | \|λtopo − λgeo\| within ±4 d | boundaries crossed more than once in one geocentric monotonic stretch (sign / nakṣatra) |
|---|---|---|---|---|---|---|
| Ma | 752 | 749 | 11 | 2.47 d | ≤ 21.2″ | 0 / 0 |
| Me | 5 040 | 129 | 3 | 0.33 d | ≤ 15.1″ | 0 / 0 |
| Ve | 1 000 | 914 | 5 | 1.17 d | ≤ 29.1″ | 0 / 0 |
| Ju | 1 464 | 1 285 | 5 | 1.06 d | ≤ 2.0″ | 0 / 0 |
| Sa | 1 544 | 1 322 | 5 | 1.04 d | ≤ 1.1″ | 0 / 0 |

These sign changes are the observer turning with the Earth, not vakra, so the motion predicate is the geocentric
speed (§2): stations, the monotonic sub-intervals (§3.3) and `initial.retrograde` are the geocentric ones and do not
depend on the place or on the window start (beyond the noise band of §3.5), while positions, classes and crossings are
topocentric. (Before fix round 1 the predicate was the topocentric speed: a grid interval with an odd number of its
sign changes gave one station, so a Mars station fell up to 1.9 d from the geocentric one and moved with the window
start.) Inside a geocentric monotonic sub-interval the topocentric longitude is monotonic except in the wobble next to
a station, where a class boundary lying inside the wobble is crossed three times. No sign or nakṣatra boundary did so
in the 9 800 station passages of the table; a boundary of the degree-window Sāṛhe Sātī (§4.3) can, since it lies
anywhere (the §3.5 evidence was built that way). §3.5 therefore fixes the refinement of every predicate of these bodies
to the reference bisection, which lists one of the three changes. The Sun's and the Moon's topocentric speeds never
change sign (COMPUTED, 1-h scan 1990–2030 at latitudes 0°, 28.6° N, 33.9° S, 66° N, 78.2° N: Sun 0.938–1.035 °/d,
Moon 6.20–21.44 °/d, so a Moon step moves at most 10.72° < 13°20′), and SE returns the same node longitude with and
without the topocentric flag (only its node speed differs, §2; the mean node's stays negative, and the true node is
refined by bisection anyway). [CONVENTION.]

### 3.2 Sample set

For a body B and a scan range `[lo, hi]` (the ledger uses `lo = t0`, `hi = t1`; the Saturn cycle §4.1 uses a wider
range):

```
G_B = {lo, hi} ∪ { t0 + k·h_B : k ∈ ℤ, lo < t0 + k·h_B < hi } ∪ ({t0, t1} ∩ (lo, hi))
```

Grid points are evaluated as the float64 expression `t0 + k*h_B` (never by repeated addition), always anchored at
`t0`. Sorted ascending, consecutive samples form the **grid intervals**.

**Coarse pass (cost only; the event set is that of the full grid).** For Ma, Me, Ve, Ju and Sa under geocentric
positions, and for the Sun and the mean nodes under any positions, an implementation may examine G_B in **stretches**
of at most 8 consecutive grid intervals (stretch ends are grid points). When the two ends of a stretch agree in `retro`
and in every class the scan follows, the grid points inside the stretch need not be evaluated, because the full grid
has no station and no crossing there. For Ma–Sa:

- A stretch spans at most 8 d, less than the shortest motion run of these bodies (19.75 d, Mercury retrograde, §3.1),
  so it holds at most one station.
- At most one grid point lies inside the noise band of that station (about 1.5 s, §3.5, far less than a grid step),
  so along the stretch the sampled `retro` changes at most once; equal ends mean it does not change.
- Without a station the sampled geocentric longitudes are monotonic. (If a station lies inside the noise band of a
  stretch end, the longitude moves less than 1e-12° before it turns, while the next grid step moves it more than
  1e-4°: Saturn, the slowest reversal, about 8e-4°.) They travel at most 8 × 2.21° < 330°, so a class equal at both
  ends is the same at every grid point: leaving a class and re-entering it takes more than 360° − 30°.

The Sun and the mean nodes never turn (`h_B = 1`, §3.1), so their `retro` is the same at both ends of every stretch,
and their sampled longitudes are strictly monotonic: the Sun's speed stays within 0.938–1.035 °/d forward, geocentric
or topocentric (§3.1, COMPUTED); the mean node moves about 0.053 °/d backward and SE gives it no parallax (§3.1). Along
a stretch they travel at most 8 × 1.035° < 330°, so the class argument above holds for them under topocentric
positions too. Ketu under
mean nodes takes its own stretches (its nakṣatra boundaries are not Rāhu's) on the same grid, and each Ketu sample it
evaluates is `Rāhu + 180°` from Rāhu's sample at that instant, or from a new Rāhu evaluation there (§3.3): the sample
the full scan would use, bit for bit. [Fix round 5 / xcheck+perf.]

Every sample that is evaluated, every bracket and every refinement is then the one of the full scan, so the result is
bit-identical. The TypeScript engine uses the coarse pass with stretch ends at every 8th grid point, at `t0`, at `t1`
and at `hi`; the oracle scans the full grid, and the 500-case cross-check compares the two. The pass does not apply:

- to Ma–Sa under `core.positions.topocentric`, where the parallax wobble next to a station can cross a class boundary
  and back between two grid points (§3.1);
- to true nodes, whose reversals can be shorter than a stretch (§3.1);
- to the Moon, which changes nakṣatra about every second grid step.

[CONVENTION, fix round 2; the Sun and the mean nodes added in fix round 5.]

**Under the star-anchored ayanāṃśas** (`TRUE_CITRA`, `TRUE_REVATI`, `TRUE_PUSHYA`) the premise above holds since
Port-C ruling C1 (astro-core §2.2.1). The premise needs each station to be single: near a station the sidereal speed
`w = v − ā′` must be monotonic, which holds while the ayanāṃśa's `|ā″|` stays below the planet's `|v′|` there (IR-GO
§1). SE's own ayanāṃśa of these modes follows the star's apparent place with the Sun's light deflection, which reaches
`|ā″|` = 2.35e-1 °/d² for δ Cnc and 1.92e-2 for ζ Psc (IR-GO §1). A slow planet's speed then changed sign several
times within hours of the Sun's passage of the star, so a stretch could hold two stations and equal ends hid them
(IR-GO F4–F6). Since C1 the ayanāṃśa leaves the deflection out: its `|ā″|` over 1800–2399 is at most 2.54e-5 °/d²
for all three modes, against 2.36e-5 for `LAHIRI` (astro-core §2.2.1 "Smoothness"). The least `|v′|` at a station over
1900–2100 is 1.60e-3 °/d² (Saturn), so every station of Ma–Sa is single under these modes as under `LAHIRI`, and the
coarse pass applies to them unchanged. The true node stays out of the pass under every mode, as above. [C1, 2026-12-12.]

### 3.3 Stations

For bodies with "stations located = yes" (Ra/Ke only when `core.nodes.type = 'true'`): for each grid interval
`[a, b]` with `retro(a) ≠ retro(b)` there is exactly one station `s ∈ (a, b]`, located by the reference bisection of
§3.5 on `retro` (the geocentric predicate of §2, whatever `core.positions.topocentric` says), so that
`retro(s) = retro(b)` and an evaluated instant in `[s − 1 ms, s)` has `retro = retro(a)`.

- A station is **emitted** as an event `{kind: 'station', body, jdUt: s, station: retro(b) ? 'retrograde' : 'direct',
  lon: λ(s)}` (λ the chart's position, so topocentric when that setting is on) when `t0 < s < t1`, except for Ra/Ke
  when `core.nodes.alwaysRetrograde = true` (the chart then never flips their R flag, so a ledger station would
  contradict it). Located but unemitted stations still split intervals.
- Inserting every located station into G_B gives the **monotonic sub-intervals**.
- Ketu's grid samples and stations are Rahu's (`λKe = norm(λRa + 180)`, Rahu's speed, §1.2; same grid), so an
  implementation may derive them from Rahu's scan instead of evaluating Ketu: the result is bit-identical. Ketu's
  crossings are refined on Ketu's own classes.

### 3.4 Crossings

For each monotonic sub-interval `[a, b]` and each kind K ∈ {sign, nakshatra}: if `c_K(a) ≠ c_K(b)` there is exactly
one crossing.

```
from = c_K(λ(a)), to = c_K(λ(b))
require to ≡ from ± 1 (mod N_K)                         // else INTERNAL: the step bounds of §3.1 were violated
motion   = (to ≡ from + 1) ? 'direct' : 'retrograde'
contrary = B ∈ {Ra, Ke} ? motion = 'direct' : motion = 'retrograde'   // against the body's mean direction
t_e      = refine(c_K, a, b)                             // §3.5: c_K(t_e) = to, c_K(t_e − 1 ms) = from
emit {kind: K, body, jdUt: t_e, from, to, motion, contrary}  if t0 < t_e < t1
```

- A retrograde exit and the following re-entry are separate events (CAN-055); `contrary` marks the crossing made
  against the mean direction (for Saturn 2022: Aquarius entered 2022-04-29 `contrary: false`; Capricorn re-entered
  2022-07-12 `motion: 'retrograde', contrary: true`; Aquarius re-entered 2023-01-17 `contrary: false`). This is the
  same marking DRIK-TR uses (the ↺ sign sits on the retrograde crossing only).
- At 0°, 120° and 240° a sign boundary coincides with a nakṣatra boundary: two events are emitted (one per kind).
- Ketu's sign crossings coincide with Rahu's (signs are 180° = 6 signs apart); its nakṣatra crossings do not
  (180° = 13.5 nakṣatras).

### 3.5 Refinement and the instant contract (R36, INV-059)

`refine(pred, a, b)` returns `t ∈ (a, b]` with `pred(t) = pred(b)`, and an instant in `[t − 1 ms, t)` at which `pred`
was evaluated and equals `pred(a)`, where `pred` is `retro` or `c_K` (or `arc`). When `pred` changes once in `(a, b]`
at 1-ms resolution this is `pred(t − 1 ms) = pred(a)`: every crossing of the Sun, the Moon and the mean nodes, and the
crossings of Ma, Me, Ve, Ju and Sa with geocentric positions outside slow brackets (below). Reference algorithm:

```
pa = pred(a)
while (b − a) > 1 ms:
    m = (a + b)/2
    if pred(m) == pa: a = m else b = m
return b
```

For crossings that the paragraphs below do not reserve to the bisection, any faster method (secant/Brent bracketing
followed by this bisection) is allowed if it returns an instant with the same contract. The engine places up to 8 guided evaluations (a Newton step on `λ − boundary` from the
bracket end nearer the boundary, else a secant step; each kept at least 1/8 ms from the bracket ends; once an estimate
lies within 1e-5 d of an end, a companion probe 0.9 ms to its far side closes the bracket) and finishes with the
bisection. The engine MUST use one deterministic refine function for the ledger and the Saturn cycle, so that
identical brackets give bit-identical instants (INV-T1). Two independent implementations agree within 1 ms on
crossings (the 500-case cross-check: at most 1.1e-8 d).

**Stations MUST use the reference bisection, for every body.** The motion predicate is not well-conditioned at 1 ms:
near zero the ephemeris sidereal speed carries noise of up to about 3e-8 °/day (COMPUTED, SE 2.10.04 via sweph,
stations 2020–2026, largest residual from a straight-line fit over ±60 s: Ma 1.9e-8, Me 2.4e-8, Ve 2.2e-8, Ju 2.6e-8,
Sa 2.8e-8, true node 2.5e-9), while near a station the speed changes by only 8.7e-10 (Me) to 1.9e-11 (Sa) °/day per ms.
So the sign of `v` flips back and forth within about 0.03 s (Mercury), 0.13 s (Mars), 0.7 s (Jupiter) and 1.5 s
(Saturn) of the reversal, and `retro(s − 1 ms)` need not be the old motion. The station instant is the flip that the
reference bisection selects on the grid interval. Two implementations that bisect the same grid interval evaluate the
same instants and agree exactly (cross-check difference 0); a secant or Newton method may select another flip up to
about 1.5 s away, more than the dump tolerance. A station instant is meaningful to about a second (the UI shows
minutes). The predicate is geocentric also under `core.positions.topocentric` (§2), so these bounds hold there too.
(The topocentric speed, no longer used for stations since fix round 1, carries noise of the order of 1e-5 °/day near
zero besides the parallax reversals of §3.1: reconcile step, `$SCRATCH/e13a-rec/tools/topo_band.py`.)

**Slow brackets (fix round 3).** The ephemeris longitude itself is not smooth at the millisecond scale: a 1-ms step of
λ deviates from the neighbouring steps by up to D = 1.0e-9° (Ma), 1.7e-9° (Me), 2.1e-9° (Ve), 1.3e-10° (Ju) and
6.9e-11° (Sa) (COMPUTED, Lahiri, geocentric, 2 000 consecutive 1-ms steps at each of 1 600 random instants 1800–2400
with pyswisseph 2.10.03 and 300 with the engine's SE 2.10.04; `$SCRATCH/e13a-fix3/tools/jump.py`,
`probe/jump.probe.ts`). Where |v| · 1 ms < D (below 0.089, 0.150, 0.182, 0.0112 and 0.0059 °/day) a step can go
backwards, so a boundary inside such a step is crossed three times within a few ms. Within seconds of a station, where
v → 0, a boundary within about 1e-8° of the station longitude changes class back and forth for seconds. The verifier of
fix round 3 placed a degree-window boundary at Saturn's station longitude: 88 changes within ±20 s, and the guided refine
and the bisection chose crossings 5.79 s apart (more than the 1e-5 d dump tolerance); at 1e-8° off, 0.16 s; at 1e-7° to
1e-3° off, at most 0.8 ms. A crossing bracket `[a, b]` of Ma, Me, Ve, Ju or Sa is **slow** when `|v(a)|` or `|v(b)|`
(the speed of the chart's position at the bracket ends) is below the body's "slow below" value of §3.1: 0.4 °/day for
Ma, Me and Ve, 0.04 °/day for Ju and Sa, at least 2.2 times the speeds above. The refine of a slow bracket MUST be the
reference bisection started on `[a, b]`, so the change listed is fixed by the algorithm and implementations agree bit for
bit; the contract is then the evaluated one, and `pred(t − 1 ms)` need not equal `pred(a)`. Outside slow brackets no
1-ms step went backwards in these measurements. (Under topocentric positions every bracket of Ma–Sa is bisected
anyway, below.) Before fix round 3 this section claimed one change per bracket for every geocentric crossing of the
seven grahas, which the verifier's probe disproved. The rule adds about 2 % of evaluations (§3.9).

For the true node a bracket may hold more than one change of `retro` or of a class (§3.1), and for Ma, Me, Ve, Ju and
Sa under `core.positions.topocentric` a bracket next to a station may hold three changes of a class whose boundary lies
inside the parallax wobble (§3.1); the contract then admits several instants. For Ra/Ke with
`core.nodes.type = 'true'`, and for Ma, Me, Ve, Ju and Sa when `core.positions.topocentric` is on, the refine of every
predicate (crossings and arcs as well as stations) MUST be the reference bisection above, started on the bracket
`[a, b]` itself, so that the chosen change is fixed by the algorithm (as for the slow brackets above). (Reconcile evidence: `saturnCycle` with
`degreeWindow`, topocentric New Delhi, natal Moon 152.96369100729248°, window JD 2464695.5 … 2464895.5, puts an arc
boundary inside Saturn's wobble before the 2036-04-12 station; the guided refine chose the crossing at JD 2464795.5645
and the bisection the one at JD 2464795.7716, 5.0 h apart. With the bisection on both sides and a fixed ΔT both
implementations give JD 2464795.7713265424, bit for bit. Measured then with the topocentric motion predicate; with the
geocentric one of fix round 1 the bracket [grid point, station] still holds the three changes, and both test suites
check that the raw edge is its bisection.) Which of the three changes is listed depends on the grid, hence on the
window start, by at most the wobble span of §3.1. For the other bodies and settings (outside slow brackets) §3.1 and
the measurements above give one change per bracket at 1-ms resolution, and the instant is unique to 1 ms.

### 3.6 Window membership, initial state, ordering

- Events satisfy `t0 < jdUt < t1`. A change exactly at `t0` is represented by the initial state; an event at or after
  `t1` belongs to the next window.
- `initial[B] = { body, sign: c_sign(λ(t0)), nakshatra: c_nak(λ(t0)), lon: λ(t0), retrograde }`, where `retrograde`
  follows the chart rule on the motion predicate of §2: Ma–Sa `v_geo < 0`; Su, Mo `false`; Ra, Ke `true` when
  `core.nodes.alwaysRetrograde`, else `v_geo < 0`. So the first emitted station of a body always turns away from its
  initial motion. Under geocentric settings this is the chart's R flag; under topocentric ones it can differ from the
  chart's flag (astro-core §7.1 reads the topocentric speed) within the parallax swing of §3.1, and for true nodes
  that are not always retrograde wherever SE's topocentric node speed has the other sign (§2; e.g. New Delhi,
  JD 2462871.7083: geocentric +0.001706 °/d, topocentric −0.000829 °/d). `TRANSIT_TOPOCENTRIC_STATIONS` notes both
  (§1.5, §0.3, §12 item 7).
- `events` are sorted by `jdUt`, then graha order, then kind (`station` < `sign` < `nakshatra`).

### 3.7 Output record (replaces the C1 stub in `types/transits.ts`)

```ts
interface TransitStation  { kind: 'station'; body: PlanetId; jdUt: JdUt; station: 'retrograde' | 'direct'; lon: number }
interface TransitCrossing { kind: 'sign' | 'nakshatra'; body: PlanetId; jdUt: JdUt; from: number; to: number;
                            motion: 'direct' | 'retrograde'; contrary: boolean }
type TransitEvent = TransitStation | TransitCrossing
interface TransitBodyState { body: PlanetId; sign: SignIndex; nakshatra: number; lon: number; retrograde: boolean }
interface TransitLedger {
  start: JdUt; end: JdUt; bodies: PlanetId[]
  basis: { ayanamsa: AyanamsaMode; nodes: 'mean' | 'true'; nodesAlwaysRetrograde: boolean; topocentric: boolean }
  natal: { moonSign: SignIndex; moonLon: number; lagnaSign: SignIndex }
  initial: TransitBodyState[]          // graha order, filtered by `bodies`
  events: TransitEvent[]
  saturn: SaturnCycle                  // §4
  saturnByMoonSign: SaturnMoonSignZones[]   // §4.6: [] at a known birth time or under one Moon sign
  warnings: ChartWarning[]
}
```

The C1 field `retrogradeReentry` is replaced by `motion` and `contrary` (no consumer reads it yet).

### 3.8 Display (UX, not engine)

Times are UTC JD in the engine; the UI shows them in a labelled zone (the chart's zone by default) and truncates to
the displayed unit (astro-core §1.4). Sign and nakṣatra names come from the label tables, never raw indices.
For a chart whose birth time was read on a territory's legal clock (astro-core §4.4 LM-10, `offsetSource
'territoryLegal'`), "the chart's zone" means the clock the birthplace kept at each instant shown: the territory's legal
clock inside the territory's window, the chart's IANA zone outside it (orchestrator ruling 9, 2026-12-08). The engine
exposes that clock in the chart result (astro-core; the time group's change) and the renderer only formats with it; the
ledger itself is unchanged (its instants are UT).

### 3.9 Cost

Budget (PF E13 acceptance, E18 bench): an 80-year ledger for all nine grahas in < 3 s in host B, main thread never
blocked > 5 ms. Bracket detection on G_B is fixed by §3.2; crossing refinement may use the faster methods of §3.5
where §3.5 allows them.
Measured (E13a TS, Apple Silicon, under parallel load): 80 years, mean nodes, about 2.4–2.8 s; true nodes about
4.4 s (the 0.25-d grid and bisection-only node refinement); topocentric about 16.7 s, of which about 4.9 s is the
bisection-only refinement of Ma–Sa (§3.5; 11.9 s with the guided refine, which is not deterministic there; reconcile
step, 2-year ledger 0.66 s vs 0.12 s geocentric). Fix round 1 (geocentric motion predicate: one extra geocentric call
per grid sample of Ma–Sa, station bisection on geocentric calls only), measured while the variant sweep ran: 80 years
geocentric 3.4 s, topocentric 16.4 s; 2 years 0.22 s and 0.83 s. The true-node and topocentric figures are over
budget; the host-B bench reports them explicitly (§12 item 10, resolved by ruling 7; budget status below).
One `transits-ext` dump case (§8: two-year window plus the 20-year Saturn search) cost about 20 000 evaluations before
fix round 2, 9 200 of them in Saturn's search. With the coarse pass of §3.2 it costs about 12 500, 2 600 of them in
Saturn's search. (COMPUTED: exact counts, mean of the first 100 cases of seed 4242; interleaved on 60 cases at load
about 20, 151 ms → 97 ms per case; `$SCRATCH/e13a-fix2/probe/{count,cmp}.probe.ts`.) The output did not change: the
`transits-ext` sections of the 500 default cases, of 40 cases under each of six variants (degree window, Kaṇṭaka from
the Lagna, true nodes, topocentric, topocentric with true nodes and the degree window, Raman), an 80-year ledger and ten
Saturn cycles (five cut at 1800, five over 120 years) are byte-identical before and after (`$SCRATCH/e13a-fix2/snap-*.json`,
one SHA-256). The cost is dominated by the ephemeris call (4.5–9 µs under load).

Measured at load about 20 after the change:
- `transits-ext` is 90 ms of about 209 ms per dump case (43 %; it was 52 % at load 6 before the change).
- The 80-year default ledger takes 3.01 s instead of 3.55 s, with identical output.
- The 500-case gate dump took 120 s at load 20–44, then over vitest's 60 s per-test timeout (§12 item 9; resolved in
  fix round 5, which moved the dump out of vitest into `scripts/dump-ts.mjs`).

Fix round 3 (slow brackets, §3.5): the same workload on the first 100 gate cases (two-year ledger of the nine grahas
and the Saturn search, fixed ΔT) costs 12 819 evaluations per case instead of 12 531 (+2.3 %; 74.0 ms against 73.1 ms
interleaved at load about 10). 779 ledger instants moved, by at most 0.845 ms (the guided refine replaced by the
bisection in slow brackets). A uniform 0.2 °/day for all five planets would have cost +13 % (Saturn and most of Jupiter
are always that slow); hence the two values of §3.1 (`$SCRATCH/e13a-fix3/probe/cost.probe.ts`, `cost.out`).

Fix round 5 (xcheck+perf; the coarse pass for the Sun and the mean nodes, §3.2, and Saturn's nakṣatra class followed
inside the window only, §4.1): one dump case (first 100 cases of seed 4242) costs about 11 650 evaluations instead of
about 12 880. Per case: Saturn's search grid 1 702 → 1 461 and its refinement 1 453 → 1 266, the Sun's grid 732 → 532,
the nodes' grids 732 → 137 (Ketu included). The Moon (about 1 460 grid and 3 230 refinement evaluations) and the station
bisections are untouched. Output unchanged: the 500 cases of seed 4242 (full dump, one SHA-256), 1 912 variant cases (8
cases × all 239 patches of `oracle/variants/*.json`) and 80-year ledgers under the defaults, true nodes and topocentric
positions are byte-identical before and after.
80-year ledger of the nine grahas after fix round 5 (Apple Silicon, load 8–15, same output hash before and after):
defaults 2.0–2.1 s, true nodes 3.3–3.8 s, topocentric 15.0–16.1 s. The Moon's refinement dominates the first two and
the Ma–Sa bisection refinement (§3.5) the third, which fix round 5 does not change: the true-node and topocentric
ledgers stay over the < 3 s budget.

**Budget status (orchestrator ruling 7, 2026-12-08, `docs/plan/SCOPE.md` "Orchestrator rulings after the Wave 1 engine
integration"): a performance exception, recorded, not hidden.** The 80-year ledger meets its < 3 s budget on the
default settings at a load no higher than the core count on the charts of this pass, and one default run of 3.02 s at
load about 9 missed it by 0.02 s ("Machine load" below); with true nodes or topocentric positions it exceeds it. It
runs off the main thread (host B), and the UI must show progress for it (a request to the surface that starts it, §12
item 10). `scripts/bench-host.mjs` now reports all three on their own lines: the default settings are judged
against < 3 s; true nodes (stations emitted,
`core.nodes.alwaysRetrograde = false`) and topocentric positions print `EXC` with their figure and the ruling when over
budget, and the summary lists them as recorded exceptions (they do not fail the run). Measured 2026-12-08 on the
built app (`node scripts/bench-host.mjs --rounds 20 --no-control` against a snapshot of `npm run build`; Apple M3 Pro,
11 cores, load average about 10; the e2e natal chart, Chennai 1980-03-15 06:45; the 80-year window from birth):

| Settings | Events | Renderer round trip | Engine in host B | Budget < 3 s |
|---|---|---|---|---|
| Default | 55 735 | 1.82 s | 1.71 s | met (judged) |
| True nodes, stations emitted | 64 127 | 3.28 s | 3.18 s | exceeded: ruling 7 exception |
| Topocentric positions | 55 734 | 13.50 s | 13.39 s | exceeded: ruling 7 exception |

The default ledger with host A answering charts meanwhile (the bench's earlier phase) took 1.95 s (engine 1.85 s). The
same three ledgers computed directly in Node (`$SCRATCH/xc-r6/tools/ledger80.mjs`: a 1990 chart at New Delhi, two runs
each, load 8–10, same session) took 1.86 / 1.91 s, 3.38 / 3.29 s and 21.42 / 20.83 s: the topocentric figure moves most
with the machine's load (15.0–16.1 s at load 8–15 in fix round 5, 29.3 s at load about 9 in the fix-round-6 review),
which brought it within about 0.7 s of host B's 30 s answer timeout (`HOST_TIMEOUT_MS.background`). Since orchestrator
ruling 10 a ledger longer than two years waits 120 s ("Answer timeout" below).

**Machine load (added 2026-12-08, integration fix round).** The < 3 s budget, and the bench's judged default line,
assume a 1-minute load average no higher than the core count (11 on this M3 Pro). On a busier machine the default
ledger of a slower chart can miss it. The bench judges the default line whatever the load (the budget is not loosened)
and prints the 1-minute load average before and after each budget line against the core count, adding "above the core
count the budget assumes" when it is (`ledgerLoad` in `scripts/bench-host.mjs`; also `phases.ledger80Budget[].loadavg1`
in the JSON report), so that a miss on a busy machine can be told from a slower engine. Measured 2026-12-08, 80 years
from the birth instant, all nine grahas:

- In-process in Node (vitest module runner; `$SCRATCH/tr-r7/probe/ledger80.probe.ts`, `ledger80.out.json`), load 8–11
  on 11 cores, two runs each (topocentric one run):

  | Chart | Default | True nodes, stations emitted | Topocentric |
  |---|---|---|---|
  | Chennai 1980-03-15 06:45 (the bench chart) | 1.94 / 1.87 s | 3.88 / 4.33 s | 22.26 s |
  | Santiago 1971-12-31 23:59 | 2.72 / 2.40 s | 3.99 / 4.19 s | 17.79 s |
  | Reykjavik 2004-06-21 00:00 | 2.34 / 2.93 s | 4.32 / 4.95 s | 19.47 s |
  | Kolkata 1890-03-01 05:30 | 2.14 / 2.50 s | 4.81 / 4.36 s | 16.63 s |

  Every default run met < 3 s; the slowest (Reykjavik, 2.93 s at load 10.7–11.1) by 0.07 s. The bench chart's event
  counts (55 735, 64 127, 55 734) are those of the host-B table above.
- In-process in Node, the fix-round-6 review (`$SCRATCH/xc-r6/tools/ledger80.mjs`: a 1990-03-07 04:13:21 UT chart at
  New Delhi, the 80-year window from 2026-01-01 0h UT, two runs each), load about 9 on 11 cores: default 2.19 / 3.02 s,
  true nodes (stations emitted, `core.nodes.alwaysRetrograde = false`) 5.49 / 6.40 s, topocentric 29.34 / 19.93 s.
  The second default run missed < 3 s by 0.02 s, and the first topocentric run came within about 0.7 s of host B's 30 s
  answer timeout, both below the core count.
- In-process at load 22–25 (the reviewer's probe of the rulings pass, `$SCRATCH/vtr1/probe/p2.out.json`, the same three
  charts but a window starting at the birth's wall-clock date read as UT): default 2.70 / 3.17 / 3.09 s (Santiago /
  Reykjavik / Kolkata: two of three over 3 s), true nodes 4.35 / 4.82 / 4.50 s, topocentric 18.4 / 23.5 / 24.8 s.
- The bench on host B (`node scripts/bench-host.mjs --rounds 20 --no-control` on a fresh build snapshot,
  `$SCRATCH/tr-r7/bench.log`, `bench.json`), load 20–28, above the core count on every line: default 2.42 s round trip
  (engine 2.31 s), judged and met; true nodes 4.67 s (4.53 s) and topocentric 16.28 s (16.16 s), both `EXC`. The first
  80-year ledger of that run, with host A answering charts meanwhile, took 3.52 s (engine 3.40 s); that phase is checked
  against the ledger's answer timeout only (host B's 30 s then; 120 s since ruling 10, "Answer timeout" below).

So the budget is met on the default settings at a load no higher than the core count on the charts of this pass; one
default run of 3.02 s at load about 9 (fix-round-6 review) missed it by 0.02 s. At load 20–25 the bench chart still
meets it on host B (2.42 s), but slower charts miss it by up to 0.17 s in-process. The 80-year ledger alone, measured
since fix round 5: defaults 1.82–3.17 s, true nodes ≈ 3.3–6.4 s, topocentric positions ≈ 13.5–29.3 s, depending
on the chart and the machine's load. The topocentric ledger came within about 0.7 s of host B's 30 s answer timeout
(29.3 s at load about 9; 24.8 s at load 22–25), and the 29.3 s run was below the core count, so the risk was not only
a busy machine's. That margin is now moot: since orchestrator ruling 10 an 80-year ledger waits 120 s, not 30 s
("Answer timeout" below).

**Answer timeout (orchestrator ruling 10, 2026-12-08, `docs/plan/SCOPE.md`).** A `transitLedger` request whose window
(`endJdUt − startJdUt`) is longer than two Julian years (`LONG_LEDGER_MIN_DAYS` = 730.5 d) gets its own answer timeout
of 120 s (`LONG_LEDGER_TIMEOUT_MS`) in place of host B's 30 s (`HOST_TIMEOUT_MS.background`); a window of two years or
less, and every other request, keeps its host's timeout (`isLongLedger`, `answerTimeoutMs` in
`src/engine-host/protocol.ts`, applied per request by `src/main/engineHost.ts`; ARCHITECTURE "Engine host",
"Failures"). On host B every answer timeout counts from when the host starts work on the request, not from when main
accepted it (ruling 10, last sentence; `ANSWER_TIMEOUT_FROM.background = 'started'` in `protocol.ts`). Host B runs one
request at a time, in arrival order, so a ledger requested while another one runs waits for it, up to that one's 120 s;
the wait is not counted, and a two-year ledger queued behind an 80-year one gets its full 30 s once host B starts it.
Main counts a request as started once it is the oldest unanswered request it has sent to the running host B, that is,
once the request before it has answered or timed out. That can be up to the grace period (`ABORT_GRACE_MS`, 1 s)
before host B really starts it, while a cancelled job is still stopping. A job that does not stop in that time gets
host B restarted (`stuck`). The wait for host B to start or restart is not counted either: the 20 s start timeout
bounds it (`ENGINE_UNAVAILABLE`), and a request sent again after a crash or a restart (`stuck`, or no message from
host B within the grace period after a timeout) counts from zero on the new host. Hang
detection is unchanged: a request that runs past its own limit answers `TIMEOUT`, and host B is told to stop it. Host A
still counts from acceptance (`'accepted'`): its requests take milliseconds, nothing long queues in front of them, and
a chart is never waited for longer than 5 s. The timeout only bounds how long main waits: a newer request with the same
`coalesceKey` still cancels a long ledger at once (CANCELLED, its cancel flag raised, §1.4), and a long ledger that does
time out is cancelled in the host like any other request. The surface must show indeterminate progress meanwhile, for
a ledger waiting behind another one too (§12 item 10). Measured in-process for the
choice (`$SCRATCH/r10/ledgerspan.mjs`, `ledgerspan.out`: the fix-round-6 review's New Delhi chart, the window from
1986-01-01 0h UT, one run each, load 3.5 on 11 cores):

| Window | Default | True nodes, stations emitted | Topocentric |
|---|---|---|---|
| 2 years | 0.11 s | 0.11 s | 0.53 s |
| 120 years (the longest window the validator accepts, §1.3) | 2.96 s | 4.61 s | 21.92 s |

So a ledger of two years or less stays far inside 30 s under every setting, and the slowest ledger the validator
accepts (120 years, topocentric) took 21.9 s at a low load. Scaled by the widest spread of the 80-year topocentric
runs above (13.50 s to 29.34 s, × 2.2) it would take about 48 s, well inside 120 s (an estimate, not a measurement).
Tests: `test/integration/engine-host.test.ts` ("routing": the constants, `ANSWER_TIMEOUT_FROM` and the two-year
boundary). On a fake clock with the app's own timeouts, the "ruling 10" tests check six cases:
- A one-year ledger queued behind an 80-year one has not timed out 119 s after both were accepted. Once host B starts
  it, it is still waited for at 30 s less 1 ms.
- A ledger that never answers times out at exactly 120 s after its start, and host B is told to stop it. The one-year
  ledger behind it hangs too and times out at exactly 30 s, counted from the long one's timeout. Nothing is restarted.
- A newer request with the same key cancels a long ledger 45 s in. The ledger that waited behind the long one then
  gets its own 30 s, and the newer long ledger gets its own 120 s from its start, 150 s after it was accepted.
- The 19 s and 5 s that host B takes to start and to restart are not counted, and a ledger sent again after a crash
  counts from zero on the new host.
- An 80-year ledger times out at 120 s and its engine ignores the cancel, so host B is restarted 1 s later: by its
  `stuck` report in one test, and in the other because host B sends nothing at all within that second. The one-year
  ledger it held had counted for that 1 s; on the new host it is still waited for at 30 s less 1 ms, and it times out
  at exactly 30 s after the new host starts it.
- Host A still times out a request queued behind a hung one 5 s after accepting it.

"a long ledger's timeout can be shortened …" checks the `longLedgerTimeoutMs` option. Mutants fail them: counting host
B from acceptance (7 tests, "routing" included), counting host A from the start (2), arming every request sent instead
of the oldest (5), never arming the next request after an answer (hangs), keeping a request's count across a crash (1)
and across a restart (2). Measured 2026-12-08 on a copy of the sources in `$SCRATCH/hostfix3/mut`.

---------------------------------------------------------------------------------------------------

## 4. Saturn cycle (PF E13 item 2; NS §2.23)

### 4.1 Search range

Intervals are reported in full, not clipped to the window, because a Sāṛhe Sātī that started before `t0` must show its
real start.

```
M  = 3653 d          // > 8.95 y, the longest 3-sign Saturn passage in 1800–2400 (COMPUTED, satpass.py; 1-sign max 3.70 y)
lo = max(jdUtMin, t0 − M),  hi = min(jdUtMax, t1 + M)
```

Saturn's samples, stations and crossings on `[lo, hi]` follow §3.2–§3.5 with `h_Sa = 1` and the grid anchored at `t0`;
inside `(t0, t1)` they are therefore identical to the ledger's Saturn events (INV-T1). `clippedLo = (lo > t0 − M)`,
`clippedHi = (hi < t1 + M)`; either raises `TRANSIT_SEARCH_CLIPPED`.

Saturn's nakṣatra crossings serve only the ledger's events, which lie in `(t0, t1)` (§3.6); the cycle uses the sign
(or arc, §4.3) crossings. So an implementation may follow the nakṣatra class only on grid intervals inside `[t0, t1]`,
in the coarse pass's stretch test of §3.2 too: `t0` and `t1` are grid points and stretch ends, so every grid interval
and every stretch lies inside or outside, and a nakṣatra crossing of an interval outside has its instant at or before
`t0` or at or after `t1`. Stations, sign and arc crossings are followed on all of `[lo, hi]`. The output is unchanged (cost
only; TypeScript since fix round 5, the oracle follows the class everywhere).

### 4.2 Zones, raw intervals, passages, merged spans

A **zone** is a set of consecutive classes of Saturn's position: signs (or arcs, §4.3) counted from a reference sign R.

- **Raw interval**: a maximal interval in `[lo, hi)` during which Saturn's class stays one fixed member of the zone.
  Its ends are Saturn crossing instants (§3.4), or `lo`/`hi` when Saturn is already/still there (`openStart`,
  `openEnd`). A crossing refined to exactly `hi` (a change in the last ms of the range) lies outside `[lo, hi)`: the
  interval then ends at `hi` with `openEnd`. It carries `sign` (null for arcs), `house = h(R, sign)` (null for arcs), and `phase` (Sāṛhe Sātī only).
- **Passage**: consecutive raw intervals of the zone are joined into one passage when Saturn left the zone and came
  back **through the same edge** (a retrograde exit through the near edge followed by a direct re-entry, or a direct
  exit through the far edge followed by a retrograde re-entry). Adjacent raw intervals with no gap (a phase change
  inside the zone) are always in the same passage. A new passage starts only with an entry through the near edge after
  an exit through the far edge (one full cycle later). [CONVENTION; threshold-free, so implementations cannot differ.]
- **Merged span** of a passage: `[first raw start, last raw end)`.
  - `openStart` = `clippedLo` and (its first raw interval is `openStart` or `start − lo < 400 d`).
  - `openEnd` = `clippedHi` and (its last raw interval is `openEnd` or `hi − end < 400 d`).
  - 400 d exceeds Saturn's synodic period (378.09 d), the longest possible exit-to-re-entry gap.
- **Reported**: every passage whose merged span intersects `[t0, t1)` (`start < t1` and `end > t0`), with all of its raw
  intervals (also those outside the window). Lists are sorted by start.

### 4.3 Sāṛhe Sātī (`transits.sadeSati.basis`)

**`sign` (DEFAULT).** Reference R = natal Moon sign. Zone = signs 12th, 1st, 2nd from R; `phase = 1, 2, 3`
respectively (rising, peak, setting). Sources: DRIK-SS (Saturn in the Moon sign and in the signs before and after it;
three Ḍhaiyās: 12th, own, 2nd), AS-SS (Rising / Peak / Setting on the 12th / 1st / 2nd), WP-SS.

**`degreeWindow` (variant).** `b0 = norm(λMo,natal − 45)`; classes are `arc(b0)` (§2); zone = arcs 0, 1, 2 (Saturn
within `[λMo − 45°, λMo + 45°)`), `phase = arc + 1`. Source: WP-SS (an uncited variant: it starts
when Saturn is 45° before the natal Moon; worked example: Moon 3° Taurus, start at Saturn 18° Pisces, end at 18°
Gemini). The split into three 30° thirds (boundaries at λMo − 15°, λMo + 15°) is [CONVENTION], by analogy with the
sign basis; it raises `UNVERIFIED_RULE`.

**Merged phases** (PF "the merged span and its phases"). For each merged span, `phases` partitions it by first entry:
the phases present in the passage are listed in the order of their first raw interval (normally 1, 2, 3; a passage cut
at `lo` may start with 2 or 3); each starts at the start of its first raw interval (the span start for the first one
listed) and ends where the next one listed starts (the span end for the last). [CONVENTION.] The raw list stays
authoritative for where Saturn actually is (e.g. it shows Saturn back in the 1st sign during the setting phase).

### 4.4 Aṣṭama, Kaṇṭaka, Ḍhaiyā (sign basis only)

| Output | Reference R | Zones (each a separate one-sign zone) | Source |
|---|---|---|---|
| `ashtama` | natal Moon sign | {8} | DRIK-SS, WP-SS (Aṣṭama Śani), AS-SS |
| `kantaka` | natal Moon sign (DEFAULT) or natal Lagna sign (`transits.kantaka.reference = 'lagna'`) | from the Moon {4}, {7}, {10}; from the Lagna {1}, {4}, {7}, {10} | PD 1.17 (p. 46): the 1st, 10th, 7th and 4th houses are called kendra, kaṇṭaka and catuṣṭaya. From the Moon the 1st is the Sāṛhe Sātī peak (reported in `sadeSati`), so Kaṇṭaka Śani lists 4, 7, 10; from the Lagna no other output reports the 1st, so all four kendras are listed (fix round 1) |
| `dhaiya` | natal Moon sign | {4}, {8} | DRIK-SS (Laghu Kalyāṇī Ḍhaiyā: Saturn 4th or 8th from the Moon), AS-SS (Small Panoti: 4th and 8th from the Moon), WP-SS (Ḍhaiyā / Small Panoti) |

Each output has `{ reference: 'moon' | 'lagna', referenceSign, raw, merged }` (§4.2); `house` tells the zones apart.
Sources disagree on which houses "Kaṇṭaka" names (§11.3, open question 4): the 8th is always available as `ashtama`.
With the Lagna sign equal to the Moon sign, the 1st-house raws of `kantaka` (Lagna) are exactly the phase-2 raws of
the sign-basis Sāṛhe Sātī (test on both sides).

### 4.5 Output record

```ts
interface SaturnRaw    { start: JdUt; end: JdUt; openStart: boolean; openEnd: boolean
                         sign: SignIndex | null; house: number | null; phase: 1 | 2 | 3 | null }
interface SaturnMerged { start: JdUt; end: JdUt; openStart: boolean; openEnd: boolean
                         phases: { phase: 1 | 2 | 3; start: JdUt; end: JdUt }[] }   // [] outside Sāṛhe Sātī
interface SaturnZone   { reference: 'moon' | 'lagna'; referenceSign: SignIndex; raw: SaturnRaw[]; merged: SaturnMerged[] }
interface SaturnCycle  { search: { lo: JdUt; hi: JdUt; clippedLo: boolean; clippedHi: boolean }
                         sadeSati: SaturnZone & { basis: 'sign' | 'degreeWindow' }
                         ashtama: SaturnZone; kantaka: SaturnZone; dhaiya: SaturnZone }
interface SaturnMoonSignZones { moonSign: SignIndex                      // §4.6
                         sadeSati: SaturnZone | null                  // null under 'degreeWindow'
                         ashtama: SaturnZone
                         kantaka: SaturnZone | null                   // null when counted from the Lagna
                         dhaiya: SaturnZone }
```

### 4.6 Per Moon sign under an unknown birth time (`TransitLedger.saturnByMoonSign`)

Under an unknown birth time the natal Moon can change sign within the birth date: `unknownTime.moonSigns` lists the
signs it holds over the birth window, in time order, each with the stretch of birth instants that gives it
(unknown-time UT-5). The Moon-counted zones (Sāṛhe Sātī on the sign basis, Aṣṭama, Ḍhaiyā, and Kaṇṭaka from the
Moon) then turn on a sign the date does not settle, and `saturn`, counted from the chart's working-moment Moon, would
state as known what the birth time decides (R-K). So the ledger also returns `saturnByMoonSign` (Port-C close-out,
2026-12-15; IN-strands §9's request):

- When the natal chart has `unknownTime` and its `moonSigns` lists two or more alternatives: one entry per
  alternative, in that order. Each entry's zones are §4.2–§4.4's, from the same search range and the same Saturn sign
  crossings as `saturn`, with R = the entry's `moonSign`: the same reported passages, raw intervals, merged spans and
  phases, `reference: 'moon'` and `referenceSign = moonSign`.
  - `sadeSati` is the sign basis's zone when `transits.sadeSati.basis = 'sign'`, and null under `'degreeWindow'`,
    whose window turns on the Moon's degree, which its sign does not settle (`saturn.sadeSati` stays the window of
    the working-moment degree; IN-strands §9 draws it from the Moon's day arc).
  - `kantaka` is the Moon's when `transits.kantaka.reference = 'moon'`, and null when Kaṇṭaka is counted from the
    Lagna (`saturn.kantaka` is then the Lagna's; under an unknown time the Lagna varies, `lagna` in
    `chart.indeterminate`).
- Otherwise `[]`: at a known birth time, and where the Moon holds one sign over the whole window (`saturn` is then
  counted from the sign every birth instant gives).

A stretch inside a zone under every entry holds whatever the birth time; a stretch inside it under some entries only
holds for those Moon signs, and `moonSigns` gives the birth instants of each. The engine returns each sign's zones as
the rule gives them and forms no intersection. An entry equals the same zones of `saturnCycle` called with that
`moonSign` (any `moonLon` in it under the sign basis) and the same window, settings and observer (INV-T10).

Vectors (COMPUTED: `transitLedgerForChart` and the oracle's `transit_ledger` given the chart's Moon signs; the two
twins agree within 1 ms). IN-strands §9's worked example: Chennai 13.0878 N 80.2785 E, elevation 6 m, 1987-08-24,
time unknown, zone Asia/Kolkata, default settings. `moonSigns`: Karka (3) to 1987-08-23 21:44:27.323 UT (03:14:27
IST), then Siṃha (4). The ledger is computed under a fixed ΔT of 8e-4 d (69.12 s, `swe_set_delta_t_userdef`, as the
dump fixes it per case, §8), because SE 2.10.03 (the oracle) and SE 2.10.04 (the engine) extrapolate ΔT up to 0.95 s
apart over these years. Merged spans, UT to the millisecond, `start → end`, passages joined by `;`; `none` is an
empty zone. The tests read these tables and hold each end within 5 ms.

Window [2025-01-01, 2030-01-01) UT (JD 2460676.5 … 2462502.5):

| Moon sign | `sadeSati` | `ashtama` | `kantaka` | `dhaiya` |
|---|---|---|---|---|
| 3 Karka | none | 2022-04-29 02:23:42.119 → 2025-03-29 16:15:09.070 | 2027-06-02 23:58:13.780 → 2030-04-17 03:37:47.006 | 2022-04-29 02:23:42.119 → 2025-03-29 16:15:09.070 |
| 4 Siṃha | none | 2025-03-29 16:15:09.070 → 2028-02-23 13:53:56.165 | 2022-04-29 02:23:42.119 → 2025-03-29 16:15:09.070; 2029-08-08 07:01:59.857 → 2032-05-30 21:30:53.717 | 2025-03-29 16:15:09.070 → 2028-02-23 13:53:56.165 |

Window [2002-01-01, 2040-01-01) UT (JD 2452275.5 … 2466154.5), Sāṛhe Sātī:

| Moon sign | `sadeSati` |
|---|---|
| 3 Karka | 2002-07-23 02:39:41.269 → 2009-09-09 18:30:42.226; 2032-05-30 21:30:53.717 → 2039-07-12 20:28:44.944 |
| 4 Siṃha | 2004-09-05 23:03:59.427 → 2012-08-04 03:17:59.290; 2034-07-12 22:53:03.456 → 2041-09-26 00:52:25.506 |

In the first window no Moon sign of the date gives Sāṛhe Sātī, so the zone holds under no birth time; Aṣṭama runs to
2025-03-29 under Karka and from that day to 2028-02-23 under Siṃha; Kaṇṭaka from 2027-06-02 23:58:13.780 UT is Karka's
alone. In the second, Sāṛhe Sātī holds under both signs only where the raw intervals of both entries overlap.


---------------------------------------------------------------------------------------------------

## 5. Gocara from the natal Moon (PF E13 item 3; PD 26)

### 5.1 Frame

PD 26.1 (Sastri tr., Adh. XXVI śl. 1: printed p. 286 in the archive.org 1950 scan; p. 321 in wisdomlib's numbering):
transit results are judged from the Moon sign, not from the Lagna. Houses are counted from the natal Moon sign:
`houseFromMoon = h(moonSign, transitSign)`. `houseFromLagna = h(lagnaSign, transitSign)` is reported for reference
(NS §2.23) and is not classified.

### 5.2 Favourable houses (PD 26.2)

PD-SKT 26.2: *sūryaḥ ṣaṭ-tri-daśa-sthitas tri-daśa-ṣaṭ-saptādya-gaś candramāḥ / jīvas tv asta-tapo-dvi-pañcama-gato
vakrārkajau ṣaṭ-trigau / saumyaḥ ṣaṭ-sva-catur-daśāṣṭama-gataḥ sarve 'py upānta-sthitāḥ / śukraḥ khāsta-ripūn vihāya
śubhadas tigmāṃśuvad bhoginau*. Every graha is good in the 11th (*upānta*); the two serpents (Rāhu, Ketu) are like the Sun
(*tigmāṃśuvad bhoginau*).

| Graha | Favourable houses from the natal Moon |
|---|---|
| Su | 3, 6, 10, 11 |
| Mo | 1, 3, 6, 7, 10, 11 |
| Ma | 3, 6, 11 |
| Me | 2, 4, 6, 8, 10, 11 |
| Ju | 2, 5, 7, 9, 11 |
| Ve | 1, 2, 3, 4, 5, 8, 9, 11, 12 (all but 6, 7, 10) |
| Sa | 3, 6, 11 |
| Ra, Ke | as Su: 3, 6, 10, 11 (DEFAULT `transits.gochara.nodes = 'asSun'`, PD 26.2 *tigmāṃśuvad bhoginau*; orchestrator ruling 1, 2026-12-08); DISPUTED variant `'asSaturn'`: both nodes as Sa, 3, 6, 11 (plan-fixes E13 item 3; NS §2.23 ★, CAN-068, VER-008; no verse for it located in PD 26) |

The DEFAULT is the cited text: PD 26.2 says *tigmāṃśuvad bhoginau*, and the Sastri translation (2nd ed. 1950,
Adhyāya XXVI śloka 2: printed p. 286 in the archive.org scan; p. 321 in wisdomlib's numbering, §0.2) renders it "Rahu
and Ketu are similar to the Sun". **Orchestrator ruling 1 (2026-12-08,
`docs/plan/SCOPE.md`, "Orchestrator rulings after the Wave 1 engine integration") makes `asSun` the DEFAULT and
overrides plan-final E13a**, which had adopted PF E13 item 3 ("nodes as Saturn by default"): no verse for "both nodes as
Saturn" was located. `asSaturn` stays selectable as a DISPUTED variant with its sources and raises `UNVERIFIED_RULE`
when chosen (§1.5, §9, §11.3 #3). History: fix rounds 1–4 had `asSun`; fix rounds 5–6 applied the plan's `asSaturn`;
the ruling restores `asSun`.

Under `'asSaturn'` both nodes take Saturn's row: its favourable houses here and, with node vedha (§5.4), its vedha
pairs and its exemption from the Sun. "Rāhu like Saturn, Ketu like Mars" is a different rule: NS §2.9 uses it ("Rahu
as Saturn, Ketu as Mars", VER-001) for the natural relationships of the nodes. It is not used for gocara, and Ketu
never takes Mars's row here (Mars has no exemption, PD 26.5, so under that rule the Sun–Ketu vedha would count). Fix
round 1 had mislabelled the variant with it (fix round 3).

The output is a classification ("favourable house per the table"), never interpretation text.

### 5.3 Vedha pairs (PD 26.3–26.8; favourable house → obstructing house, from the natal Moon)

| Graha | Pairs | PD | Exemption |
|---|---|---|---|
| Su | 11→5, 3→9, 10→4, 6→12 | 26.3 | not obstructed by Sa (26.3) |
| Mo | 7→2, 1→5, 6→12, 11→8, 10→4, 3→9 | 26.4 | not obstructed by Me (26.4) |
| Ma | 3→12, 11→5, 6→9 | 26.5 | none |
| Sa | 3→12, 11→5, 6→9 (26.5 gives Saturn the pairs of Mars) | 26.5 | not obstructed by Su (26.5: *dharmaghṛṇinā na vidhyate*) |
| Me | 2→5, 4→3, 6→9, 8→1, 10→8, 11→12 | 26.6 | not obstructed by Mo (26.6) |
| Ju | 2→12, 11→8, 9→10, 5→4, 7→3 | 26.7 | none |
| Ve | 1→8, 2→7, 3→1, 4→10, 5→9, 8→5, 9→11, **12→6, 11→3** | 26.8 | none |

PD-SKT 26.8 lists the Venus houses as *ā-suta-aṣṭama-tapo-vyaya-āya* (1–5, 8, 9, 12, 11) and the vedha houses as
*naidhana-asta-tanu-karma-dharma-dhī-lābha-ari-sahaja* (8, 7, 1, 10, 9, 5, 11, 6, 3), paired in order. So 12→6 and
11→3. The Sastri translation (Adh. XXVI śl. 8: printed p. 288 in the archive.org 1950 scan; p. 323 in wisdomlib's
numbering) gives the same pairs.

### 5.4 Evaluation

```
gochara(natal, transitSigns, settings) → 9 rows in graha order:
  T(p) = p for the seven; for Ra/Ke: 'Su' if transits.gochara.nodes = 'asSun' else 'Sa'   // DEFAULT 'asSun' (PD 26.2)
  h    = h(natal.moonSign, sign_p);  hL = h(natal.lagnaSign, sign_p)
  favourable = h ∈ FAV[T(p)]
  subject    = p ∈ seven  or  (p ∈ {Ra, Ke} and transits.vedha.nodes = 'included')
  vedhaHouse = (favourable and subject) ? VEDHA[T(p)][h] : null        // defined for every favourable house
  vedhaBy    = vedhaHouse == null ? [] :
               [ q in graha order : q ≠ p, q is an obstructor, h(natal.moonSign, sign_q) = vedhaHouse,
                                    not exempt(T(p), T(q)) ]
  obstructors: the seven grahas; plus Ra and Ke when transits.vedha.nodes = 'included'
  exempt(x, y): {x, y} = {Su, Sa} or {Mo, Me}       // PD 26.3–26.6, both directions
  Ra and Ke never obstruct each other.
row = { body: p, sign: sign_p, houseFromMoon: h, houseFromLagna: hL, favourable, vedhaHouse, vedhaBy,
        obstructed: vedhaBy.length > 0 }
```

- `vedha.nodes = 'excluded'` (DEFAULT): PD 26.3–26.8 give vedha for the seven grahas only, so the nodes neither receive
  nor cause vedha.
- `vedha.nodes = 'included'` [CONVENTION, no classical source; `UNVERIFIED_RULE`]: a node is treated as T(node) in both
  roles (its pairs and its exemptions: as Sun it is not obstructed by Saturn and does not obstruct Saturn; as Saturn,
  likewise with the Sun). Rahu and Ketu are always 7 signs apart, so under Saturn's 11→5 pair Ketu would always
  obstruct Rahu (and the reverse); the rule "never each other" removes that artefact.
- *Vipārīta vedha* (an unfavourable house relieved by a planet in its paired house) is not computed.

### 5.5 Conflicts with NORTH-STAR §2.23 (applied to NORTH-STAR 2026-12-08)

| NS §2.23 | This spec | Evidence |
|---|---|---|
| Ra, Ke ★ as Sa: 3, 6, 11 | DEFAULT as Su: 3, 6, 10, 11 (PD 26.2; orchestrator ruling 1, 2026-12-08); as Sa is the DISPUTED variant | PD-SKT 26.2 *tigmāṃśuvad bhoginau* (the two serpents are like the Sun), and the Sastri translation (Adhyāya XXVI śloka 2: printed p. 286 in the archive.org 1950 scan; p. 321 in wisdomlib's numbering, §0.2) says the same; no verse for "as Saturn" located. NS should give the ★ row as Su and mark "as Sa" DISPUTED (§12 item 3) |
| Ve 11→6, 12→3 | Ve 12→6, 11→3 | PD-SKT 26.8 lists in order (above); Sastri tr. Adh. XXVI śl. 8 (printed p. 288; p. 323 in wisdomlib's numbering) |
| Nodes: variant `vedha.nodes-as-sa` (3→12, 6→9, 11→5) | `vedha.nodes = 'included'`: each node takes the pairs and exemptions of its gocara row: the Sun's 11→5, 3→9, 10→4, 6→12 (and the Sun's exemption from Saturn) under the DEFAULT `asSun` (ruling 1); Saturn's 3→12, 6→9, 11→5 (and Saturn's exemption from the Sun) only with `asSaturn` | §5.4 [CONVENTION]: T(node) in both roles. NS's variant gives Saturn's pairs, as its ★ "as Sa" node row did; ruling 1 made the Sun's row the DEFAULT, so NS should tie the variant to the node's gocara row (§12 item 3) |

Every other NS pair and exemption agrees with PD 26; for the nodes the exception is the variant row above. The ★ "no
vedha" for the nodes (NS §2.23) agrees with the DEFAULT `vedha.nodes = 'excluded'` (PD 26.3–26.8 name the seven grahas
only). The left column is NS §2.23 as it read before 2026-12-08; on that date NORTH-STAR took this spec's column, as
§12 item 3 gives it word for word.

---------------------------------------------------------------------------------------------------

## 6. Kakṣyā (PF E13 item 4; `src/shared/astro/kakshya.ts`)

### 6.1 Definition and source

PD 23.16–23.19 (pp. 300–302): to time the fruit of a bindu, a sign is split into 8 equal parts in kakṣyā (orbit)
order: the first part belongs to Saturn, the second to Jupiter, the rest follow the orbits, the last belongs to the
Lagna. SS 12.31 (Burgess 1860) gives the orbit order Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon. Each division
is 30°/8 = 3°45′ (DEKHO table: Saturn 0°–3°45′ … Lagna 26°15′–30°).

```
KAKSHYA_ORDER = ['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo', 'As']
kakshyaOf(λ):
  {sign, deg} = splitLongitude(λ)                 // vargas §1.2
  index = floor((deg * 8) / 30)                   // vargas §1.3 partIndex(deg, 8), multiply first
  index = min(7, max(0, index))
  return { sign, index, lord: KAKSHYA_ORDER[index] }
```

`floor(deg/3.75)` gives the same float result (3.75 and ×8 are exact in binary), but the partIndex form is the one
specified, for one expression across the code base. Boundaries are half-open: 3°45′ exactly is index 1 (Jupiter).

### 6.2 Row for a transiting body

```
kakshyaRow(p, λ, av) where av = natal chart.ashtakavarga (strength §A3, the chart's bavVariant):
  {sign, index, lord} = kakshyaOf(λ)
  bindu = p ∈ seven ? av.prastara[p][lord][sign] : null      // lord 'As' reads the Lagna contributor row
  bav   = p ∈ seven ? av.bav[p][sign] : null                  // raw BAV, never the reduced (śodhita) rows
  sav   = av.sav[sign]
```

Ra and Ke have no aṣṭakavarga of their own, so `bindu` and `bav` are null for them (the UI shows "—").

### 6.3 Invariant

The eight kakṣyā lords are exactly the eight prastāra contributors, so for p in the seven grahas and any sign s,
`Σ_index av.prastara[p][KAKSHYA_ORDER[index]][s] = av.bav[p][s]` (INV-T7).

### 6.4 Prastāra row order (display §8.4(b) vs strength §A3)

Contributor order `Su Mo Ma Me Ju Ve Sa As` stays the DEFAULT (display §8.4(b)). Kakṣyā order is a display toggle:
rows from the top `Sa Ju Ma Su Ve Me Mo As`. PD 23.18 lists the row lords from south to north as Lagna, Moon, Mercury,
Venus, Sun, Mars, Jupiter, Saturn, which drawn north-up puts Saturn on top. The toggle is a display setting owned by
U8a/S8 (request §12); no computed number depends on it.

### 6.5 Boundary vectors (rule-derived, not external)

| λ in sign | index | lord |
|---|---|---|
| 0° | 0 | Sa |
| 3°45′ − 1e-9° | 0 | Sa |
| 3°45′ | 1 | Ju |
| 26°15′ | 7 | As |
| 29°59′59″ | 7 | As |
| 359.99999999999994 (abs) | 7 (sign 11) | As |

---------------------------------------------------------------------------------------------------

## 7. Invariants (property tests; bit-exact unless stated)

| ID | Statement |
|---|---|
| INV-059 | Every emitted crossing instant e (also a raw-interval edge that is not `lo`/`hi`): `pred(e − 1 ms)` = the old value, `pred(e)` = the new one; except in a slow bracket of geocentric Ma–Sa (§3.5), where e is instead the reference bisection of its sub-interval, bit for bit (the class can change more than once there), with `pred(e)` = the new value. Every station s: `retro(s)` = the new motion; s equals the reference bisection of `retro` on its grid interval, bit for bit; for Ma–Sa, `retro(s − 10 s)` = the old motion and `retro(s + 10 s)` = the new one (beyond the speed-noise band of §3.5; `retro` is geocentric also under topocentric positions, §2; the true node's short runs do not allow a fixed clearance). |
| INV-042 | (a) Chain: for each body and kind, events in time order satisfy `e1.from = initial class`, `e_i.to = e_{i+1}.from`, and the last `to` equals `c_K(λ(t1 − 1 ms))` when no event lies in the last ms. (b) Each `to ≡ from ± 1 (mod N_K)` and `motion` matches the sign. (c) Parity: let `U = #direct − #retrograde` for (body, kind). For each boundary k (between class k−1 and class k), the number of crossings of k is odd exactly when k occurs an odd number of times in the net path `c0+1, …, c0+U` (U > 0) or `c0, c0−1, …, c0+U+1` (U < 0), indices mod N_K, `c0` the initial class. (d) Within each monotonic sub-interval a boundary is crossed at most once. Fixtures: 3-crossing retrograde loops and windows that cut them to 2 crossings (E13A-X `PAC-ME-LOOP-90`, `PAC-ME-LOOP-90-CUT`, `PAC-VE-LOOP-180`, `PAC-VE-LOOP-180-CUT`). |
| INV-T1 | Saturn crossings inside `(t0, t1)` in the ledger equal the Saturn-cycle raw edges inside `(t0, t1)`, bit for bit. |
| INV-T2 | Raw intervals of one zone are disjoint and sorted; each lies inside its passage's merged span; `phases` partition the span (contiguous, first start = span start, last end = span end). |
| INV-T3 | Sign-basis Sāṛhe Sātī raw: `sign ∈ {R−1, R, R+1} (mod 12)` with phase 1, 2, 3 respectively; `house` 12, 1, 2. |
| INV-T4 | `initial` equals the classification of a chart computed at `t0` with the same input place and settings; `retrograde` equals the R flag of that chart computed with geocentric positions (§3.6). |
| INV-T5 | Stations: `retro(s − 10 s) ≠ retro(s)` for Ma–Sa (§3.5: not `s − 1 ms`, inside the noise band; INV-059); the first emitted station of a body turns away from `initial.retrograde`, and consecutive emitted stations alternate between `'retrograde'` and `'direct'`; every crossing between two stations has the motion the earlier one turns to. The last clause holds for geocentric Ma–Sa; for the true node a crossing made during an unlisted reversal (two sign changes of the speed inside one grid interval, §3.1), and under `core.positions.topocentric` a crossing of a boundary that lies inside the parallax wobble next to a station (§3.1), can have the other motion. |
| INV-T6 | `kakshyaOf(λ).index = partIndex(deg, 8)` (vargas §1.3) for every λ; §6.5 vectors. |
| INV-T7 | §6.3 kakṣyā bindu sum. |
| INV-T8 | The FAV and VEDHA tables equal §5.2–§5.3 (fixture E13A-X `PD26-*`). |
| INV-T9 | Ketu sign events equal Rahu sign events within 1 ms, with the same `motion` and `contrary`. |
| INV-T10 | §4.6: `saturnByMoonSign` is `[]` unless the natal chart has `unknownTime` with two or more `moonSigns`; then its entries' `moonSign` are those alternatives' values in order, and each entry's `sadeSati` (sign basis), `ashtama`, `kantaka` (from the Moon) and `dhaiya` equal those of `saturnCycle({ moonSign, moonLon, lagnaSign }, t0, t1, settings, { geo })` with `moonLon` inside `moonSign`; `sadeSati` is null under `'degreeWindow'` and `kantaka` null under `kantaka.reference = 'lagna'`. |

---------------------------------------------------------------------------------------------------

## 8. Cross-check section `transits-ext` (dump; ARCHITECTURE extension registry)

One object per case (null if the case errors):

```
transits-ext = {
  window:  { start_jd, end_jd }                    // [case jd_ut, jd_ut + 730.5)
  natal:   { moon_sign, lagna_sign, moon_lon }
  initial: [ { body, sign, nakshatra, retrograde, lon } ]                                    // 9 rows, graha order
  events:  { <body>: { station:   [ { t_jd, station, lon } ],
                       sign:      [ { t_jd, from, to, motion, contrary } ],
                       nakshatra: [ { t_jd, from, to, motion, contrary } ] } }               // 9 bodies; lists by t_jd
  saturn:  { search: { lo_jd, hi_jd, clipped_lo, clipped_hi },
             sade_sati: { basis, reference, reference_sign, raw: [...], merged: [...] },
             ashtama: {...}, kantaka: {...}, dhaiya: {...} }
             // raw:    { start_jd, end_jd, open_start, open_end, sign, house, phase }
             // merged: { start_jd, end_jd, open_start, open_end, phases: [ { phase, start_jd, end_jd } ] }
  gochara: [ { t_jd, rows: [ { body, sign, house_moon, house_lagna, favourable, vedha_house, vedha_by } ] } ]  // 8 instants
  kakshya: [ { t_jd, rows: [ { body, index, lord, bindu, bav, sav } ] } ]                                    // 8 instants
}
```

- Sample instants for `gochara` and `kakshya`: `t_i = start + (i + 0.5)·730.5/8`, i = 0..7; positions at `t_i` with the
  case settings. `vedha_by` is a list of graha ids in graha order.
- Events are grouped per body and kind and sorted by `t_jd`, so two events of different bodies within 1 ms cannot
  swap places between implementations.
- Tolerances (the `TOLERANCE` hook of `oracle/py/transits.py`, read by compare.py): keys ending in `_jd` 1e-5 d; `lon`
  and `moon_lon` 1e-6° circular; any other float 1e-9; integers, booleans and strings exact; list lengths exact.
- The case's fixed ΔT (`swe_set_delta_t_userdef`) applies to the whole ledger and Saturn search on both sides.
- `saturnByMoonSign` (§4.6) is not dumped: every case has a known birth time, so it is `[]` on both sides. Its zones
  are §4.2–§4.4's with R = each Moon sign, which `saturn` already compares for every case's own R; INV-T10 ties an
  entry to `saturnCycle` in each twin, and both twins' tests read §4.6's vectors.
- `oracle/py/transits.py` declares in `VARIANTS['transits-ext']` the calc leaves it implements, at least
  `transits.sadeSati.basis`, `transits.kantaka.reference`, `transits.gochara.nodes`, `transits.vedha.nodes`, and
  `core.nodes.type`, `core.nodes.alwaysRetrograde`, `core.positions.topocentric` if its position module supports true
  nodes and the observer; any other leaf makes the section null (PF §0.3). The variant sweep
  `oracle/variants/transits.json` covers each of these leaves.

---------------------------------------------------------------------------------------------------

## 9. Settings unit `transits` (`src/shared/settings/transits.ts`)

| Key | Values (DEFAULT first) | Section | Source status |
|---|---|---|---|
| `transits.sadeSati.basis` | `sign` \| `degreeWindow` | §4.3 | sign: DRIK-SS, AS-SS; degreeWindow: WP-SS (uncited) + thirds [CONVENTION] → `UNVERIFIED_RULE` |
| `transits.kantaka.reference` | `moon` \| `lagna` | §4.4 | moon (4, 7, 10): PD 26.1 frame, PD 1.17 kendras; lagna (1, 4, 7, 10): secondary mentions only → `UNVERIFIED_RULE` |
| `transits.gochara.nodes` (new) | `asSun` \| `asSaturn` | §5.2 | DISPUTED. asSun (DEFAULT): PD 26.2 *tigmāṃśuvad bhoginau* (Sastri tr., Adh. XXVI śl. 2: printed p. 286 in the archive.org 1950 scan; p. 321 in wisdomlib's numbering), per orchestrator ruling 1 (2026-12-08, `docs/plan/SCOPE.md`), which overrides plan-final E13a. asSaturn: both nodes as Saturn, plan-fixes E13 item 3, NS §2.23 ★ / CAN-068 / VER-008; no verse located in PD 26. `asSaturn` raises `UNVERIFIED_RULE` when it is chosen, and only then (§1.5); `asSun` none; the catalogue lists `asSun` first and shows the dispute |
| `transits.vedha.nodes` (value set changed) | `excluded` \| `included` | §5.4 | excluded: PD 26.3–26.8; included: [CONVENTION] → `UNVERIFIED_RULE` |

- C1 declared the group at epoch 1 (`UPGRADES[1].added: transits`), which has not shipped, so the new key, the
  renamed value (`asSaturn` → `included`) and the DEFAULT of `gochara.nodes` (`asSaturn` in fix rounds 5–6, `asSun`
  again since ruling 1 of 2026-12-08) need no REMOVED or DEFAULT_CHANGES entry.
- `transits.vedha.nodes = 'included'` with `gochara.nodes = 'asSaturn'` reproduces the C1 meaning of the old
  `'asSaturn'` value, except that the nodes also obstruct the seven grahas.

---------------------------------------------------------------------------------------------------

## 10. External vectors (summary; full records in E13A-X)

| Group | Rule | Source | Count | Tolerance |
|---|---|---|---|---|
| `PAC-*` | §3 sign and nakṣatra crossings, stations and the initial state of Su, Mo, Ma, Me, Ve, Ju, Sa in 2026: complete annual lists (one Moon list per day-long window), the 0° and 120°/240° coincidences, three Mercury loops, the Venus loops, and four loop windows (two cut to 2 crossings) | PAC-NL26; instants by 8-point Lagrange interpolation of the daily 0h TT tables (§11.1) | 12 vectors, 195 events, 12 initial states | TT, converted to UT with the engine ΔT: ±10 s (Su, Mo, Ma, Me, Ve crossings), ±60 s and 0.0005° (Me, Ve stations), ±120 s (Ju), ±180 s (Sa) |
| `VAYA-*` | §2–§3: Saturn sign crossings 2022–2034 incl. three contrary re-entries; 13 Saturn stations (sidereal frame); Saturn and Jupiter 2025; mean Rāhu and Ketu 2025 | VAYA | 6 vectors, 38 events | UT ±3 min; the two plan-fixes E13 instants, Saturn into Pisces 2025-03-29T16:15Z and Jupiter into Gemini 2025-05-14T17:06Z, ±2 min (each event's own `minutes` in E13A-X; engine +0.15 and +0.80 min). The others keep ±3 min because VAYA's Saturn into Taurus 2029-08-08T07:04Z is 2.0 min after SE `LAHIRI` (07:01:59.8Z, pyswisseph 2.10.03; engine −2.01 min) |
| `DRIK-*` | §3 civil dates of Saturn and Jupiter crossings; Saturn stations 2025 (the frame disagreement, `asserted: false`) | DRIK-TR | 3 asserted vectors (11 events) + 1 reference | same IST date |
| `SADE-*`, `DHAIYA-*`, `KANTAKA-*` | §4 raw intervals, same-edge passage merge, merged span and phases, empty zones (Moon in Pisces 2026 and 2033, Moon in Leo 2026); kaṇṭaka houses | VAYA, AS-SS, HP-SS, DRIK-TR, PD 1.17 | 6 vectors | UT ±3 min; the 2027-06-03 edge by IST date; AS-SS ±1 day; HP-SS same IST date |
| `SADE-DEG-WP` | §4.3 degree window edges | WP-SS | 1 vector | exact |
| `PD26-*` | §5 favourable houses, the six vedha tables with exemptions, two composed cases | PD, PD-SKT | 9 vectors | exact |
| `KAK-*` | §6 kakṣyā lords, ranges, bindu lookup on PVR Chart 6 (Sun in Aries, Mercury in Gemini) | PD 23, SS 12.31, DEKHO, PVR-C6 | 3 vectors | exact |

Total: 41 vectors (40 asserted). Nothing in E13A-X was computed with this repository's code; the `check` fields are an
independent pyswisseph computation used only to size tolerances.

---------------------------------------------------------------------------------------------------

## 11. Evidence and open questions

### 11.1 How the PAC vectors were obtained

PAC-NL26 tables are daily nirayana longitudes at 0h TT (panchanga §1.1 established the TT basis for Sun and Moon;
for the planets, SE `LAHIRI` at 0h TT matches PAC with mean/sd: Sa −0.226″/0.038″, Ju −0.017″/0.077″,
Me −0.004″/0.030″, Ve +0.012″/0.041″, Ma +0.002″/0.025″, Mo −0.196″; at 0h UT the misfit grows to 0.5″–6.3″,
COMPUTED `$SCRATCH/e13a`). Each event instant was found by 8-point Lagrange interpolation of the unwrapped daily
series (crossing: root of λ(t) − boundary; station: root of dλ/dt), solved by bisection, and is stated in TT. The test
converts TT to UT with the engine's ΔT (as E5 did). As a check only, the same events computed with pyswisseph `LAHIRI`
fall within 1.9 s (Su, Mo, Ma, Me, Ve crossings), 5.6 s (Me, Ve stations), 41 s (Ju) and 79 s (Sa) of the PAC-derived
instants (E13A-X `check` fields); the tolerances in §10 cover these with margin.

### 11.2 VAYA reliability

VAYA's times agree with the PAC-derived instants converted to UT (2026: Saturn, Jupiter, Mercury, Venus) within about
1 min, and with pyswisseph `LAHIRI` UT within 2.0 min for all 38 VAYA events of E13A-X (2022–2034). Entries displayed
as exactly "12:00 AM" are unreliable: Venus "Mar 26, 12:00 AM Enters Aries" is 20 min after the PAC-derived 2026-03-25 23:40 TT
crossing, and Jupiter "Aug 13 12:00 AM Enters Punarvasu" (2025) is about 24 min off. All "12:00 AM" entries are excluded.

### 11.3 Open questions (sources disagree; choice and reason)

| # | Question | Choice | Why |
|---|---|---|---|
| 1 | Station frame: sidereal speed (VAYA, PAC sidereal tables) vs tropical speed (DRIK-TR: Saturn R 2025-07-13 09:36 IST, D 2025-11-28 09:20 IST, within 2 min of the tropical-speed roots 09:37 / 09:21 IST, while the sidereal roots are 08:58 / 09:45 IST per VAYA) | Sidereal | It is the quantity behind the chart's R flag (astro-core §7.1), so the ledger never contradicts a geocentric chart (topocentric: #9); it is the motion relative to the stars; VAYA (13 Saturn stations 2022–2030) and the PAC-derived stations agree with it within 1 min. |
| 2 | Drik Panchang ingress times vs Lahiri (Saturn → Pisces 2025: Drik 23:01 IST, VAYA 21:45 IST) | Engine = SE `LAHIRI` (official PAC values); Drik used for civil dates only | panchanga §1.4: Drik ≈ `LAHIRI_VP285` mean ayanamsa on apparent longitude (Δψ drift ≈ 5″/yr), not reproducible by any engine mode; for Saturn this is 1–4 h. |
| 3 | Gocara of the nodes: like the Sun (PD 26.2) vs like Saturn (NS §2.23 ★ and plan-fixes E13 item 3: both nodes as Saturn, 3, 6, 11; no classical source located for it) | DEFAULT like the Sun (both nodes); Saturn is the DISPUTED variant, raising `UNVERIFIED_RULE` when chosen; DISPUTED in the settings catalogue | **Orchestrator ruling 1 (2026-12-08, `docs/plan/SCOPE.md`, which ranks above plan-final): a classical text beats an unsourced convention.** The cited text says *tigmāṃśuvad bhoginau* (PD-SKT 26.2; Sastri tr., Adhyāya XXVI śloka 2, printed p. 286 in the archive.org 1950 scan and p. 321 in wisdomlib's numbering: the nodes "similar to the Sun"); no verse for "both nodes as Saturn" was located, so plan-final E13a's adoption of PF E13 item 3 ("nodes as Saturn by default", applied in fix rounds 5–6) is overridden. NS §2.9's "Rāhu as Saturn, Ketu as Mars" (VER-001) is the nodes' natural relationship, not a gocara rule (§5.2). |
| 4 | Which houses "Kaṇṭaka Śani" names: 4, 7, 10 (NS, PF), 4, 8, 10 (DRIK-SS), 4 only (WP-SS), 4, 10 | 4, 7, 10 from the Moon (DEFAULT); 1, 4, 7, 10 from the Lagna; 8th always available as `ashtama`, 4th/8th as `dhaiya` | PD 1.17 defines kaṇṭaka as the kendras. From the Moon the 1st is already Sāṛhe Sātī; from the Lagna nothing else reports it, so it is listed. No information is lost under the other readings. |
| 5 | Does the brief pre-retrograde stint count as the start of Sāṛhe Sātī (Moon in Pisces: Saturn in Aquarius 2022-04-29 … 07-12)? AS-SS yes; HP-SS starts 2023-01-17 | Yes: it is a raw interval and the merged span starts 2022-04-29 | The sign rule is literal; the passage rule joins it (same edge). The raw list lets the reader see the gap. |
| 6 | Venus vedha 11/12 pairs (NS vs PD) | PD 26.8 | §5.5. |
| 7 | Sāṛhe Sātī degree window phases | Thirds of the ±45° window | No source gives inner boundaries; [CONVENTION] flagged `UNVERIFIED_RULE`. |
| 8 | True-node reversals shorter than the grid | Grid-defined (0.25-d grid): a reversal that begins and ends between two samples is not listed; one that spans a sample is (15 runs shorter than 6 h among 1 581 stations in 2000–2030, the shortest 17 s at 2029-06-20/21 across the 00:00 sample, a tangency of the speed to zero) | Some are numerical (speed sign opposite to the longitude change). Dropping listed pairs closer than one step would add a threshold of its own and a new dependence at the window ends (a pair that straddles `t0` or `t1` cannot be paired without scanning beyond the window); the warning states the grid dependence instead. |
| 9 | Stations under topocentric positions: roots of the topocentric speed (the chart's speed then) vs of the geocentric speed | Geocentric (§2) | Vakra is the planet's motion; the parallax swing is the observer's (up to 11 sign changes of the topocentric speed within ±2.47 d of a Mars station, §3.1), and listing it made a station move by up to 1.9 d with the window start (fix round 1, reviewer probe). The geocentric predicate gives the geocentric station to the noise band of §3.5 at any window start and any place. |

### 11.4 UNVERIFIED register

- The degree-window Sāṛhe Sātī (WP-SS has no citation) and its thirds.
- Kaṇṭaka from the Lagna (secondary mentions only).
- Node vedha (`included`).
- Nodes as Saturn in gocara, the DISPUTED variant `asSaturn` (both nodes take Saturn's row; PF E13 item 3, NS §2.23 ★;
  no classical verse located; VER-008). Not the DEFAULT since orchestrator ruling 1 (2026-12-08): the DEFAULT `asSun`
  is PD 26.2. It raises `UNVERIFIED_RULE` when chosen (§1.5). For R34, the ★ node row of NS §2.23 must become "as Su"
  (PD 26.2) so that no ★ value rests on this unverified rule (§12 item 3).
- Kaṇṭaka from the Lagna including the 1st (PD 1.17 names the 1st a kaṇṭaka; the Lagna reference itself is secondary).
- VAYA's method (it states JPL data and sidereal positions; ayanamsa not named; agreement with `LAHIRI` measured).

---------------------------------------------------------------------------------------------------

## 12. Requests (outside E13a's files)

1. **Resolved by orchestrator ruling 1 (2026-12-08): `transits.gochara.nodes` DEFAULT is `asSun`.**
   `docs/plan/SCOPE.md`, "Orchestrator rulings after the Wave 1 engine integration", ruling 1 (final; it overrides
   plan-final E13a): Phaladīpikā 26.2 says *tigmāṃśuvad bhoginau* (the two serpents are like the Sun: 3, 6, 10, 11 from
   the Moon; Sastri tr., Adh. XXVI śl. 2: printed p. 286 in the archive.org 1950 scan, p. 321 in wisdomlib's numbering,
   which is the "p. 321" of SCOPE.md ruling 1, §0.2), and no verse was located for "both nodes as Saturn" (PF E13 item
   3, NS §2.23 ★). `asSaturn` stays a DISPUTED variant and raises `UNVERIFIED_RULE` when chosen, and only then. "Rāhu
   like Saturn, Ketu like Mars" (NS §2.9) is the nodes' natural relationship, not a gocara rule. History: fix rounds 1–4 had `asSun`;
   fix rounds 5–6 applied plan-final E13a's `asSaturn` and marked it with `UNVERIFIED_RULE` as the DEFAULT. Done on both
   sides, each from this spec:
   - Defaults: `DEFAULTS` (its comment, the DISPUTED mark above the key, and the SCHEMA value order, `asSun` first) in
     `src/shared/settings/transits.ts`; `TRANSIT_DEFAULTS` and the `TRANSIT_ENUMS` order in `oracle/py/transits.py`;
     the doc comment of `gochara.nodes` in `src/shared/types/transits.ts`; the `tableOf` comment of
     `src/shared/astro/gochara.ts` and the `table_role` docstring of the oracle.
   - Warning: the `t.gochara.nodes === 'asSaturn'` block of `ledgerWarnings` (`src/engine/transits.ts`) and the
     `("transits.gochara.nodes", "asSaturn")` entry of `UNVERIFIED_VARIANTS` stay; with `asSaturn` no longer the
     DEFAULT, the default ledger carries no `UNVERIFIED_RULE` (§1.5).
   - Tests (expected values from PD 26.2–26.8 as printed, never from the code): `test/transits/ledger.test.ts` (the
     DEFAULT, no note under it, the note when `asSaturn` is chosen, the §1.5 order, the topocentric, true-node and
     clipped-search code lists; the hand-derived rows of PD 26.2/26.3/26.5 under both values; the catalogue lists
     `asSun` first); `test/transits/external.test.ts` and oracle `test_gochara_vectors` (PD26-CASE-1/2 under the DEFAULT
     settings, their own basis again, and under `asSaturn` with the one cell PD 26.2 changes: CASE-1's Rāhu in the 10th
     is not favourable); oracle `test_errors_cancel_warnings`, `test_topocentric_stations`,
     `test_saturn_cycle_invariants` and `test_gochara_node_variants`; `test/core/settings.test.ts` DISPUTED_DEFAULTS.
   - Variant coverage of the non-default value: `asSaturn` in the case "variants, true nodes, topocentric" of
     `test/transits/dump.test.ts`, in the variant loop of oracle `test_dump_section`, and in two patches of
     `oracle/variants/transits.json` (`asSaturn` alone, and with node vedha), whose `$comment` is corrected.
   - `test/fixtures/external/E13a.json` PD26-CASE-1/2: `settings: {}` (the DEFAULT) is again their basis; their rows
     were re-verified by hand against the Sastri translation (Adhyāya XXVI ślokas 2–8), and their rule text names the
     basis ("default settings: nodes as the Sun, PD 26.2").
   - `src/renderer/src/model/settingsMeta/transits.ts` already lists `asSun` first (test/ui `settings.test.ts` "enum
     defaults: the first option is the default value" passes again); its notes and its DISPUTED entry stay valid. Its
     DISPUTED source "Sastri tr., p. 321" gives wisdomlib's page number without saying so: request to the renderer
     workflow to cite the śloka with both pages, as §0.2 does.
   - Done 2026-12-08 (request 3): NORTH-STAR §2.23 (the node row, the Venus pairs and the node-vedha variant line),
     the Transits row of the requirements summary, CAN-068, VER-008, VER-020 and C-E17.
2. U5/S5: `model/gochara.ts` imports `gochara` from `src/shared/astro/gochara.ts` (created by E13a, fix round 1; D24),
   never a copy of the PD 26 tables. The module throws `RangeError` on invalid input.
3. **Done 2026-12-08: applied to `docs/NORTH-STAR.md` word for word**, each line found by its text (the line numbers
   were still those below). NORTH-STAR, each line as it read on 2026-12-08 and what it became (orchestrator ruling 1,
   2026-12-08; §5.5):
   - §2.23 gochara table (l. 973) `| Ra, Ke | ★ as Sa: 3, 6, 11 |` becomes `| Ra, Ke | ★ as Su: 3, 6, 10, 11
     (Phaladeepika 26.2, tigmāṃśuvad bhoginau); both nodes as Sa: 3, 6, 11 is DISPUTED, no verse located (VER-008) |`.
   - §2.23 vedha table (l. 984), Ve: `… 9→11, 11→6, 12→3` becomes `… 9→11, 12→6, 11→3` (PD 26.8 pairs its two lists
     in order, §5.3).
   - §2.23 (l. 987): "- Nodes: ★ **no vedha**, because the classical table lists seven grahas. Variant
     `vedha.nodes-as-sa` (3→12, 6→9, 11→5) is source-tagged (VER-020)." becomes "- Nodes: ★ **no vedha**, because
     the classical table lists seven grahas. Variant `vedha.nodes` included: each node takes the vedha pairs and
     exemptions of its gochara row (the Sun's 3→9, 6→12, 10→4, 11→5 by default; Saturn's 3→12, 6→9, 11→5 under the
     DISPUTED as-Sa row), source-tagged (VER-020)."
   - Requirements summary, Transits row (l. 1110): "Gochara table, nodes as Sa (VER-008)." becomes "Gochara table,
     nodes as Su (Phaladeepika 26.2; as Sa DISPUTED, VER-008)."
   - CAN-068 (l. 2975): "(nodes ★ as Sa, VER-008)" becomes "(nodes ★ as Su, Phaladeepika 26.2; as Sa DISPUTED,
     VER-008)".
   - VER-008 (l. 3203): "and the ★ node rule (as Saturn)." becomes "and the node rule: ★ as the Sun (Phaladeepika
     26.2), with as Saturn DISPUTED (no verse located)."
   - VER-020 (l. 3215): "The vedha node variant (as Saturn)" becomes "The vedha node variant (each node takes the vedha
     pairs of its gochara row: the Sun by default, Saturn under the DISPUTED as-Sa row)".
   - C-E17 (l. 3258): "§2.23: ★ none, variant as Saturn; VER-020." becomes "§2.23: ★ none; variant: each node takes
     its gochara row's pairs (the Sun by default); VER-020."
4. strength §A3 and `src/engine/ashtakavarga.ts` (E7b): replace "source of this order is UNVERIFIED" by PD 23.16–19 and
   SS 12.31, and replace the engine's own `KAKSHYA_ORDER` constant by `export { KAKSHYA_ORDER } from
   '@shared/astro/kakshya'` (or delete it: nothing in src/ imports it), so there is one definition (D24). Until then
   `test/transits/kakshya.test.ts` ties the two.
5. U8a/S8: display setting `display.av.prastaraRowOrder: 'contributor' | 'kakshya'` (§6.4), DEFAULT `contributor`.
6. S5 (corrected in fix round 3): draw the vakra mark (℞ / ↺) from `motion === 'retrograde'` only, never from
   `contrary`. For the Sun to Saturn the two coincide. For Rāhu and Ketu `contrary` is a direct (mārgī) crossing,
   against the nodes' mean retrograde direction (§3.4): label it "direct (mārgī)" or "against the mean direction", and
   never give it the retrograde mark; their ordinary retrograde crossings are `contrary: false`. Also render the Sāṛhe
   Sātī raw intervals and the merged span with its phases, `openStart`/`openEnd` as "before"/"after", the four
   `UNVERIFIED_RULE` notes (none under the DEFAULT settings; the `transits.gochara.nodes` one when `asSaturn` is
   chosen, §1.5) and the two grid/frame notes of §1.5 (`TRANSIT_TRUE_NODE_GRID`,
   `TRANSIT_TOPOCENTRIC_STATIONS`).
7. E5 / astro-core §7.1: under `core.positions.topocentric`, base the chart's R flag (and `stationary`) on the
   geocentric speed, as §2 does, so the chart and the ledger agree within the parallax swing of a station (up to
   ±2.5 d for Mars); today the chart reads the topocentric speed, whose sign the parallax flips several times a day there
   (and SE's topocentric speed of the true node differs from the geocentric one although the longitude does not).
8. Done. C2 / INT (frozen stub tests that E13a's landing turned red): `test/integration/main-handlers.test.ts` no
   longer treats `transitLedger` as a stub; `test/integration/dump.test.ts` no longer has the "null until its package
   lands" loop (fix round 5 replaced it by a test that every extension section is computed with the oracle's top-level
   keys).
9. **Resolved in fix round 5 (xcheck+perf): dump-runner timeout.** `test/integration/dump.test.ts` wrote the env-driven
   dump in one test under vitest's 60 s per-test timeout, and the 500-case gate dump (`gate.sh full` stage
   `xcheck-ts`) took 79–149 s under load, so `dump-ts.mjs` exited 1 and the gate stopped before `dump.py` and
   `compare.py`. Now:
   - `node scripts/dump-ts.mjs <cases> <out> [--jobs N]` runs the dump outside vitest (the Vite module runner with the
     vitest aliases), in N worker processes (default `min(4, cores − 1)`; `JYOTISH_DUMP_JOBS`), each taking blocks of
     cases and streaming its entries to a part file; the parent joins the parts in case order. No per-test timeout
     applies, and the output is the same `JSON.stringify(entries, null, 1)` text, without building one string of the
     whole dump. Exit 0 on success (errors stay inside their entries, as before); 1 when the case file is empty or a
     worker fails; 2 on usage errors.
   - Each case runs inside a per-case ephemeris memo (`withEphemerisMemo`, cross-check harness only): repeated
     `swe_calc_ut` / `swe_rise_trans` calls with the same arguments and the same SE state (sidereal mode, observer, ΔT)
     return the stored result. About 30 % of a case's calls were repeats (sections recompute the same positions).
   - Measured (500 cases, seed 4242, Apple Silicon, load 4–8): before 74.2 s in one vitest test (exit 1 on the
     timeout); after 59.8 s with one job and 16.0–16.4 s with four, exit 0. CPU per case 151 ms → 104 ms (−31 %):
     `transits-ext` 65.8 → 61.5 ms, `unknown-ext` 25.2 → 10.2, `panchanga2-ext` 20.0 → 7.0, `sky-ext` 12.4 → 7.0,
     the core sections 15.7 → 7.0, the chart 11.8 → 11.2. Byte-identical output: the 500 cases (one SHA-256 for the
     old runner, the new one with one job and with four) and 1 912 variant cases (8 cases × all 239 patches).
   - `test/integration/dump.test.ts` checks the memo against uncached calls (defaults and a variant with KP ayanamsa,
     true nodes, topocentric positions and the upper-limb sunrise; each piece of SE state that keys it) and runs
     `scripts/dump-ts.mjs` end to end with two jobs against the in-process dump.
   - Fix round 6: the workers no longer run Vite's client dependency optimizer (`optimizeDeps: { noDiscovery: true,
     include: [] }`, Vite's documented off switch; the runner uses the SSR environment only). Concurrent workers had
     raced on the shared `node_modules/.vite/deps` (ENOTEMPTY "error while updating dependencies" on stderr, leaked
     `deps_temp_*` directories, a rewritten `_metadata.json`) while the dump itself still succeeded. Reproduced with
     four concurrent loaders on a fresh cache directory: 1–2 of 4 printed the error and 1–2 temp directories stayed in
     each of three batches; with the switch, 0 errors and nothing written to the cache. The two-worker test now also
     requires an empty stderr. Output unchanged (500 cases of seed 4242: same SHA-256 as before the change).
   - The 60 s limit and the one-string limit are both gone: the 1 400-case batch of `oracle/variants/unknown.json` at
     `--cases 100` (seed 4242) dumps in 57 s on four workers to a 702 MB file, longer than V8's longest string
     (fix round 6, request to E15 to update unknown-time §12/§16 and the `unknown.json` `$comment`).
10. **Resolved by orchestrator rulings 7 and 10 (2026-12-08): the 80-year ledger's budget under the costly settings,
   and its answer timeout.**
   - The budget (PF E13 acceptance, §3.9): an 80-year ledger of all nine grahas in < 3 s in host B. Ruling 7 records
     the miss under true nodes and topocentric positions as a performance exception: met on the default settings (at a
     load no higher than the core count on the charts of this pass; one default run of 3.02 s at load about 9 missed
     it by 0.02 s, §3.9), exceeded with true nodes (≈ 3.3–6.4 s) and topocentric positions (≈ 13.5–29.3 s,
     load-dependent), off the main thread, with progress shown in the UI.
   - Done (this group owns `scripts/bench*.mjs` since the ruling): `scripts/bench-host.mjs` runs the 80-year ledger
     alone on host B under the default settings, true nodes with `core.nodes.alwaysRetrograde = false` (node stations
     emitted) and `core.positions.topocentric = true`, and reports each on its own line against the < 3 s budget,
     with the renderer round trip and the engine time in host B. The default line is judged; the two others print `EXC`
     with the ruling when over budget and are listed as recorded exceptions in the summary and in the JSON report
     (`summary.exceptions`, `phases.ledger80Budget`). Each budget line also prints the 1-minute load average before
     and after its run against the core count (observability only; it judges nothing). Its two checks that an 80-year
     ledger answers at all now name the timeout they are held to, 120 s (ruling 10). Figures in §3.9. The bench
     writes its JSON report wherever `--json` says; `bench-*.json` is in `.gitignore`, so a report written into the
     repository is never committed by accident (three stray reports had landed in the repository root).
   - Still open, outside these files: the progress indication. The surface that starts an 80-year (or any long) ledger
     must show progress while host B computes it, and must not block on it (ruling 7; S5 / the renderer workflow). The
     IPC sends no progress events, so the indicator is indeterminate. A ledger longer than two years now answers
     within 120 s of host B starting it, or with `TIMEOUT` (ruling 10); a newer request with the same `coalesceKey`
     cancels it at once. Host B runs one ledger at a time, so a ledger requested while another one runs (a two-year
     window while the lifetime ledger computes) is answered only after that one: the surface keeps its indicator for it
     as well. There is no cancel call: to have it sooner, the surface can send it under the lifetime ledger's
     `coalesceKey`, which answers the lifetime ledger `CANCELLED` and drops it. The renderer request carries the exact
     text.
   - **Done (orchestrator ruling 10, 2026-12-08).** The topocentric 80-year ledger came within about 0.7 s of host B's
     30 s answer timeout (29.3 s at load about 9, below the core count of 11, in the fix-round-6 review; §3.9). A
     `transitLedger` request whose window is longer than two years now has its own 120 s answer timeout; the 30 s
     background timeout stays for everything else, and a newer request with the same `coalesceKey` still cancels a
     long ledger (§3.9 "Answer timeout": `src/engine-host/protocol.ts` `LONG_LEDGER_MIN_DAYS`, `LONG_LEDGER_TIMEOUT_MS`,
     `isLongLedger`, `answerTimeoutMs`; `src/main/engineHost.ts`; `test/integration/engine-host.test.ts`; ARCHITECTURE
     "Engine host", "Failures").
   - **Done (orchestrator ruling 10, last sentence, 2026-12-08).** Before this, every timeout of host B counted from
     when main accepted the request. Since ruling 10 a long ledger can hold host B for more than 30 s. A ledger of two
     years or less (another `coalesceKey`) queued behind it then failed with `TIMEOUT` "within 30 s" although it
     computes in 0.11–0.83 s (§3.9). A 120-year topocentric ledger took 37.18 s at load 9.1–14.5 in the review that
     found this (`$SCRATCH/vh1/probe/ledgermax.out`).
     Now host B's timeouts count from when host B starts work on the request (§3.9 "Answer timeout":
     `ANSWER_TIMEOUT_FROM` in `src/engine-host/protocol.ts`; `src/main/engineHost.ts` arms the timer of the oldest
     unanswered request sent to the running host B). The wait in the queue, and the wait for host B to start, are not
     counted, and a request that host B held when it crashed or was restarted (`stuck`, or silent after a timeout)
     counts from zero on the new host. A request that runs past its own limit still times out. A newer request with
     the same `coalesceKey` still cancels. Host A still counts from acceptance.
   - Not affected: the 2-year S5 window (0.22 s and 0.83 s in fix round 1; 0.11 s and 0.53 s for ruling 10), as long as
     it is 730.5 d (two Julian years) or shorter, which keeps host B's 30 s. A window of two calendar years that
     contains 29 February (731 d) counts as long and gets 120 s: harmless, since the limit only bounds the wait for an
     answer that takes under a second.

---------------------------------------------------------------------------------------------------

## Review log

### E13a spec delta (2026-12-07)

- New file. Ledger (§3), Saturn cycle (§4), gocara (§5), kakṣyā (§6), invariants (§7), dump section (§8), settings
  (§9), external vectors (§10, E13A-X), evidence and open questions (§11).
- Research scripts (throwaway): `$SCRATCH/e13a/{ingress,station,episodes,truenode,satpass}.py`,
  `$SCRATCH/e13a/tools/{pdftext,pac_parse,pac_events}.py`; `$SCRATCH` = the session scratchpad.

### E13a TypeScript step (2026-12-07)

- §3.5: stations use the reference bisection for every body. Measured: the sidereal speed is noisy near zero (up to
  about 3e-8 °/day), so `retro` flips within about 1.5 s of a Saturn station. The old contract
  `retro(s − 1 ms) = retro(a)` cannot hold there. The contract is restated on the evaluated bracket, and INV-059 and
  INV-T5 now test stations at ±10 s plus bit-equality with the bisection. Crossings keep the 1 ms contract; the guided
  refinement the engine uses is described.
- §3.3: Ketu's samples and stations may be derived from Rahu's.
- §1.1: `transitLedgerForChart`; `saturnCycle` takes `opts.geo` for topocentric settings.
- §4.2: a crossing at exactly `hi` is outside `[lo, hi)`.
- §4.3: merged phases are listed in order of first entry.
- §3.1: topocentric stations of Jupiter and Saturn (diurnal parallax: 3–5 sign changes of the speed within ±2 days,
  measured) are defined by the grid; their instants are meaningful to about a day.
- §3.9: measured cost.
- Cross-check `transits-ext` (24 cases, then 500, seed 4242) against `oracle/py/transits.py`: every key within
  tolerance; crossings within 1.1e-8 d; stations exact.

### E13a reconcile step (2026-12-07)

- Cross-check `transits-ext`, 500 cases, seed 4242 (gen_cases → dump-ts → dump.py → compare.py): 0 mismatches,
  696 557 events per side; crossings and raw edges within 1.07e-8 d (the guided refine against the bisection);
  stations, station `lon`, `initial.lon`, `natal.moon_lon` and every non-instant leaf identical.
- Ambiguity found (topocentric, the oracle had left `core.positions.topocentric` undeclared for this reason): §3.5
  claimed one change of class per crossing bracket for every body but the true node. Under topocentric positions Ma,
  Me, Ve, Ju and Sa reverse several times around a station (§3.1 table) and their longitude wobbles, so a bracket can
  hold three changes. Shown by construction (§3.5 evidence): the TypeScript guided refine and the oracle's bisection
  chose crossings 5.0 h and 3.7 h apart. Resolution: §3.5 mandates the reference bisection for every predicate of
  Ma–Sa under topocentric positions (TS `referenceOnly`); §3.1 gives the measured table and the Sun/Moon bounds; the
  oracle declares `core.positions.topocentric`.
- §3.5, INV-059, INV-T5: the ±10 s station clearance and "crossings between stations share one motion" hold for
  geocentric Ma–Sa only (topocentric speed noise about 1e-5 °/d, old motion up to 40 s after a Mercury station;
  parallax and true-node reversals inside one grid step). Tests on both sides follow.
- §8: the tolerance list names `moon_lon` (the oracle hook already treated it as a longitude) and the variant sweep
  `oracle/variants/transits.json`; §3.9: topocentric cost.
- Variant sweep `oracle/variants/transits.json` (100 cases × 8 patches: degree window, Kaṇṭaka from the Lagna, nodes as
  Saturn with node vedha, node vedha, true nodes, mean nodes not always retrograde, topocentric, topocentric with
  true nodes and the degree window): 0 mismatches, 1 156 906 events per side; topocentric Ma–Sa crossings, Sāṛhe Sātī
  raw edges and all stations identical bit for bit.

### E13a fix round 1 (2026-12-07)

- §2, §3.1, §3.3, §3.5, §3.6, §1.5: the motion predicate is the geocentric sidereal speed, also under topocentric
  positions (stations, monotonic sub-intervals, `initial.retrograde`); positions, classes and station longitudes stay
  topocentric. Reviewer evidence: with the topocentric predicate a Mars station (0° N 0° E) fell up to 1.892 d from the
  geocentric one and moved over four civil dates as the window start moved by 0.25 d, with no warning. Now every
  topocentric station of Ma–Sa 2000–2030 equals the geocentric one exactly, and the 2018 Mars station is
  2018-06-26T20:57:04Z at every window offset. New info warning `TRANSIT_TOPOCENTRIC_STATIONS`. Request to E5 (§12.7).
- §1.5, §3.1, §11.3 #8: `TRANSIT_TRUE_NODE_GRID` reworded; the old text ("reversals shorter than 6 hours are not
  listed") was false for a short reversal that spans a grid sample.
- §4.4, §9, §11.3 #4, E13A-X `KANTAKA-PD117`: Kaṇṭaka from the Lagna lists the 1st as well (1, 4, 7, 10).
- §5.2, §9, §11.3 #3, §11.4: `asSaturn` described as the common "Rāhu like Saturn, Ketu like Mars" rule; DISPUTED in
  the settings catalogue; the change of the planned default is raised for an owner decision (§12.1).
- §1.1, §12.2: `gochara` and its tables moved to the pure `src/shared/astro/gochara.ts` (RangeError on invalid input);
  the engine re-exports it and maps the error to `INVALID_INPUT`.
- §12.4, §12.8: requests for the second `KAKSHYA_ORDER` (E7b) and the frozen stub tests (C2/INT).
- Evidence: oracle `test_transits.py` 80336 vectors, 0 failed; vitest `test/transits` 126 passed; variant sweep
  `oracle/variants/transits.json` 100 cases × 8 patches all OK; default cross-check 500 cases (seed 4242)
  `transits-ext` 116 keys, 2 364 020 leaves, max |diff| 1.07e-8 d, no mismatches.

### E13a fix round 2 (2026-12-07)

- Reviewer finding: since `transits-ext` landed, the 500-case gate dump (`gate.sh full` stage `xcheck-ts`) has exceeded
  vitest's 60 s per-test timeout under the parallel-agent load. `dump-ts.mjs` then exits 1 after writing the dump, so
  the gate stops before `compare.py`. `transits-ext` was the largest section, and the earlier cross-checks had passed
  only through a wrapper that tolerates exactly that timeout. Neither this spec nor the report said so.
- §12 item 9: request to C2/INT for an explicit timeout on the dump-runner test, with the failure and the
  verification procedure stated.
- §3.2 coarse pass, §3.9: geocentric Ma–Sa are scanned in stretches of 8 grid intervals, and stretches whose ends agree
  in the motion predicate and in every class are not sampled inside. The proof that the event set is unchanged is in
  §3.2. TS only; the oracle keeps the full grid, so the cross-check tests the pass. Evaluations per dump case go from
  20 034 to 12 531 (Saturn's search from 9 247 to 2 643). The output is byte-identical (§3.9).
- Tests: `test/transits/ledger.test.ts` "coarse pass" checks the full-grid event set, restated in the test from
  §3.2–§3.4, against the ledger of Ma–Sa over 2000–2024 (defaults) and 1801–1821 (Raman, degree window, search cut
  at the ephemeris start). It also guards the cost. The cancellation test's lower bound now counts only the grids
  the pass never skips.
- Evidence:
  - vitest `test/transits`: 129 passed, 3 of them new.
  - Oracle `test_transits.py`: 80 336 vectors, 0 failed. The oracle itself did not change.
  - 500-case cross-check (seed 4242): `dump-ts.mjs` exited 1 on the 60 s timeout after printing "[dump-ts] 500 cases,
    0 errors" (120 s at load 20–44), and the written dump was compared as §12 item 9 describes. `transits-ext`:
    116 keys, 2 364 020 leaves, 0 mismatches, max |diff| 1.07e-8 d (Mercury nakṣatra crossings), stations identical.
    The whole compare.py run: no mismatches. The dump's `transits-ext` equals the in-process snapshot in all 500 cases.
  - Variant sweep `oracle/variants/transits.json` (100 cases × 8 patches, run with `JYOTISH_NODE` =
    `$SCRATCH/e13a-rec/node-tolerant.sh`): all OK.

### E13a fix round 3 (2026-12-07)

- Item 1, `asSaturn` label: §5.2, §9, §11.3 #3, §11.4 and §12.1 now describe the variant as "both nodes as Saturn"
  (3, 6, 11, Saturn's vedha pairs and its exemption from the Sun). Fix round 1 had called it the "Rāhu like Saturn,
  Ketu like Mars" rule of NS §2.9, a different rule, and the label was wrong in the settings catalogue, the
  `UNVERIFIED_RULE` message, the `DEFAULTS` comment and the oracle's `table_role` docstring. Tests: vitest gochara
  "nodes as Saturn with node vedha: Ketu takes Saturn's row …" and "the asSaturn variant is described as both nodes as
  Saturn …", and oracle `test_gochara_node_variants`. Expected values: PD 26.3–26.5 (Sun–Saturn exempt; Mars, the
  control, has no exemption).
- Item 2, §12.6: the request to S5 is corrected. The vakra mark is drawn from `motion === 'retrograde'`. A node's
  `contrary` crossing is a direct (mārgī) one. Test: "true nodes: a contrary node crossing is a direct (mārgī) one …"
  in ledger.test.ts. Expected values: December 2040 true-node crossings, derived independently by bisection of the
  pyswisseph node longitude.
- Item 3, §1.5, §3.6: `TRANSIT_TOPOCENTRIC_STATIONS` is also raised for Ra/Ke when `core.nodes.type = 'true'` and
  `core.nodes.alwaysRetrograde = false`, with a reworded message. The engine and the oracle each have their own
  condition. Tests: the warnings test, "true nodes only: where SE's topocentric node speed has the other sign …", and
  oracle `test_topocentric_stations`. Expected values: JD 2462871.7083, from pyswisseph, with geocentric speed
  +0.001706 °/d and topocentric speed −0.000829 °/d.
- Item 4, §10, E13A-X: the two PF-named VAYA instants are checked to ± 2 min through a per-event `minutes` field:
  Saturn into Pisces 2025-03-29T16:15Z and Jupiter into Gemini 2025-05-14T17:06Z. The other VAYA rows keep ± 3 min,
  and their reasons are written into the fixture. Tests: external.test.ts "plan-fixes E13: …" and oracle
  `test_vaya_vectors`.
- Item 5, §12 item 10: request to E18 to bench the 80-year ledger with true nodes and with topocentric positions.
- Item 6: the stale "grid-defined" comments are reworded in `oracle/py/transits.py` and
  `oracle/variants/transits.json`.
- Item 7, §12.1: the default of `transits.gochara.nodes` is unchanged and still awaits the owner's decision. §12.1
  now lists what to flip together if the owner decides.
- Item 8, §3.1 ("slow below"), §3.5 ("Slow brackets"), §3.9, INV-059. The one-change-per-bracket claim was false near
  stations, where the ephemeris' millisecond noise lets a boundary near the station longitude flip for seconds. In the
  verifier's probe, the guided refine and the bisection chose crossings 5.79 s apart.
  - Rule: crossing brackets of Ma/Me/Ve with an end speed below 0.4 °/d, and of Ju/Sa below 0.04 °/d, are refined by
    the reference bisection on both sides.
  - Measured noise thresholds: 0.089, 0.150, 0.182, 0.0112 and 0.0059 °/d (`$SCRATCH/e13a-fix3/tools/jump.py`).
  - Cost: 12 531 to 12 819 evaluations per dump case (+2.3 %). 779 of the default ledger events moved, by at most
    0.845 ms.
  - Tests in ledger.test.ts: "geocentric Ma–Sa: every crossing in a slow sub-interval … is the reference bisection,
    bit for bit" (at least 5 slow crossings per body; measured Ma 30, Me 29, Ve 9, Ju 14, Sa 14), and "Saturn: an arc
    boundary on a station longitude flips within the noise band …" (6 stations, ±1e-12°, more than 2 flips). The
    oracle already refines every bracket by the reference bisection, so only its docstring changed.
- Evidence:
  - vitest `test/transits`: 136 passed. eslint on the package files: exit 0.
  - `tsc` node and web configs: the only errors are in `src/renderer/src/api.ts` and
    `src/renderer/src/mock/engineLite.ts`. Neither file is E13a's, and the same errors appear in the log from before
    fix round 3.
  - Oracle `test_transits.py`: 80 347 vectors, 0 failed.
  - 500-case cross-check (seed 4242): `dump-ts.mjs` printed "[dump-ts] 500 cases, 0 errors" and then exited 1 on the
    §12 item 9 timeout. `compare.py` reported no mismatches. `transits-ext`: 116 keys, 2 364 020 leaves, max |diff|
    1.071e-8 d (Mercury nakṣatra crossings).
  - Variant sweep of `oracle/variants/transits.json` (100 cases × 8 patches, `JYOTISH_NODE` =
    `$SCRATCH/e13a-rec/node-tolerant.sh`): all OK. The dump has no warnings, so item 3 is checked by the unit tests on
    each side.

### E13a fix round 4 (2026-12-07)

- `UNVERIFIED_RULE` message for `transits.gochara.nodes = 'asSaturn'` (`ledgerWarnings`, `src/engine/transits.ts`):
  fix round 3 had given the nodes Saturn's vedha pairs and exemption with no condition. Under the DEFAULT
  `transits.vedha.nodes = 'excluded'` the nodes have no vedha (§5.4), and the settings catalogue note already says
  "with node vedha". The message now reads "both nodes take Saturn's houses (3rd, 6th, 11th) and, with node vedha,
  Saturn's vedha pairs and its exemption from the Sun", the condition §5.2 states. The oracle's message is generic
  (it names the setting only), so it did not change. Test: ledger.test.ts "the asSaturn note gives the nodes Saturn's
  vedha only with node vedha, as gochara does and as the catalogue says". Expected values are hand-derived from PD 26.2,
  26.3–26.8 and 26.5: natal Moon in Aries, Rāhu in the 11th, and the Sun, Mars and Ketu in the 5th. Without node vedha,
  Rāhu is favourable with no vedha house. With node vedha its vedha house is 5 and only Mars obstructs it. The oracle's
  `gochara` gives the same rows. The test fails on the round-3 wording (mutation run).
- §12.1: the list of what to flip if the owner chooses `asSaturn` is now complete. It adds the engine's
  `ledgerWarnings` block and the oracle's `UNVERIFIED_VARIANTS` entry, which go away under §1.5 as written. It also adds
  the warning tests on both sides, the oracle's default-reliant `asSun` cases, the variant patches (sweep, oracle dump
  loop, dump.test.ts), the types doc comment, §5.5 and request 3. PD26-CASE-1 changes and CASE-2 does not, checked by
  hand. The default itself is unchanged and still awaits the owner.
- §12 item 9 (dump-runner timeout, C2/INT) is still open. No E13a file can close it. The latest evidence is recorded
  there.
- Evidence:
  - vitest `test/transits`: 137 passed.
  - eslint on the package files: exit 0.
  - `tsc -p tsconfig.node.json`: errors only in `src/renderer/src/api.ts` and `src/renderer/src/mock/engineLite.ts`,
    which are not E13a's files.
  - Oracle `test_transits.py`: 80 347 vectors, 0 failed.
  - 500-case cross-check (seed 4242, load 17 → 10):
    - `dump-ts.mjs` printed "[dump-ts] 500 cases, 0 errors" and then exited 1 on the item 9 timeout (tests 117.8 s).
    - `dump.py` exit 0. `compare.py` exit 0, "OK: no mismatches".
    - `transits-ext`: 116 keys, 2 364 020 leaves, max |diff| 1.071e-8 d (Mercury nakṣatra crossings). It is
      byte-identical to the fix-round-3 dump of the same cases.

### E13a fix round 5 (xcheck+perf, 2026-12-07)

- **Default of `transits.gochara.nodes` is now `asSaturn`** (§5.2, §9, §11.3 #3, §12 item 1). Plan-final E13a adopts
  PF E13 items 1–4, and item 3 reads "nodes as Saturn by default"; the plan ranks above this spec, so rounds 1–4's
  `asSun` default (PD 26.2) is replaced by the plan's value. The setting stays DISPUTED with both sources: PD-SKT 26.2
  *tigmāṃśuvad bhoginau* and the Sastri translation p. 321 for `asSun`; PF E13 item 3, NS §2.23 ★, CAN-068 and VER-008
  for `asSaturn`, for which no verse is located (§11.4 records it as a release item under R34). §1.5 as written then
  raises no `UNVERIFIED_RULE` for the key (the non-default `asSun` has a verse), so the warning was removed on both
  sides. Epoch 1 has not shipped: no DEFAULT_CHANGES entry.
  - Tests (expected values from PD 26.2 / 26.5 and the plan text, never from the code): the DEFAULT itself; Rāhu in the
    10th from the Moon is not favourable under the DEFAULT and favourable under `asSun`; no warning for either value
    (both sides); the PD26-CASE vectors run under their own basis (`asSun`) and, under the DEFAULT, give the vector's
    rows with the one cell PD 26.2 changes (CASE-1 Rāhu `favourable: false`; CASE-2 unchanged). The non-default value
    is now the one in the variant cases of `test/transits/dump.test.ts` and oracle `test_dump_section`.
  - Cross-check of the non-default value: 30 cases of seed 5151 with `{gochara.nodes: asSun, vedha.nodes: included}`,
    `transits-ext` only: 0 mismatches (480 node rows, 33 with a node favourable in the 10th, 141 with a node vedha
    house).
- **Coarse pass for the Sun and the mean nodes; Saturn's nakṣatra class inside the window only** (§3.2, §4.1, §3.9):
  cost only, output byte-identical (500 cases of seed 4242, 1 912 variant cases, 80-year ledgers under three settings).
- **§12 item 9 resolved** (the dump runner no longer runs inside a vitest test; §12 item 9 has the measurements), item
  8 done, item 10 still open with fix round 5's figures.
- Evidence:
  - vitest `test/transits`, `test/integration/dump.test.ts`, `test/core/settings*.test.ts`: all pass.
    `test/ui/settings.test.ts` "enum defaults: the first option is the default value" fails on
    `transits.gochara.nodes` until the renderer's catalogue lists `asSaturn` first (request in §12 item 1).
  - Oracle `oracle/tests`: 519 passed.
  - 200-case cross-check (seed 5151): `dump-ts.mjs` exit 0 in 10.2 s ("[dump-ts] 200 cases, 0 errors"), `dump.py`
    exit 0, `compare.py --stats` exit 0, "OK: no mismatches" (`transits-ext` max |diff| 1.071e-8 d).
  - Variant sweep `oracle/variants/run.py oracle/variants/transits.json --cases 20 --seed 5151` through the new runner:
    all 8 patches OK (patches 2 and 3 now coincide; §12 item 1 asks for patch 2 to become `asSun`).

### E13a fix round 6 (xcheck+perf, 2026-12-08)

- **`transits.gochara.nodes = 'asSaturn'` raises `UNVERIFIED_RULE` again, as the DEFAULT too** (§1.5, §9, §12 item 1).
  Fix round 5 removed the note when the DEFAULT flipped, because §1.5 then read "non-default variant"; that left the
  ledger silent about a DEFAULT that has no located verse and is DISPUTED against PD 26.2 (§11.4). NORTH-STAR R34:
  "During development, unverified components are flagged `unverified:<component>` and marked, never hidden". The note
  is restored on both sides (`ledgerWarnings` in `src/engine/transits.ts`; `UNVERIFIED_VARIANTS` in
  `oracle/py/transits.py`), in the §1.5 order (after Kaṇṭaka, before node vedha), for the value whatever the DEFAULT.
  `asSun` raises none. The dump has no warnings, so `transits-ext` is unchanged. Tests: `test/transits/ledger.test.ts`
  (the DEFAULT's note, its source and message, none for `asSun`, the four notes in order, and the code lists of the
  topocentric, true-node and clipped-search tests, which now end with the DEFAULT's note); oracle
  `test_errors_cancel_warnings`, `test_topocentric_stations` and `test_saturn_cycle_invariants` likewise.
- **Dump runner** (§12 item 9): Vite's client dependency optimizer is off in the workers (no more ENOTEMPTY races on
  the shared `node_modules/.vite`); the two-worker test requires an empty stderr. Output byte-identical (500 cases of
  seed 4242, SHA-256 `4fffc20e…43d5` before and after).
- Found while checking the E15 request: the `panchanga-ext` dump read the saṃkrāntis of `solar_month` on the chart
  basis, wrong under a calendar ayanāṃśa other than the chart's; fixed in `src/engine/dump.ts` (panchanga Review log
  R3). `oracle/variants/panchanga.json` (40 cases × 7 patches, seed 4242): all OK after the fix; before it the RAMAN
  patch gave `sankranti_jd` about 1.5 d early in every case and a null section in 3 of 20 edge cases.
- Still open, outside this group's files: the renderer catalogue order (test/ui `settings.test.ts` stays red until
  `asSaturn` is listed first), `oracle/variants/transits.json` patch 2, the `src/shared/types/transits.ts` doc comment,
  the PD26-CASE fixture text (§12 item 1), and E18's bench lines (§12 item 10, fresh figures there).

### Orchestrator rulings 1 and 7 (2026-12-08)

`docs/plan/SCOPE.md`, "Orchestrator rulings after the Wave 1 engine integration (2026-12-08)": final, and above
plan-final where they say so.

- **Ruling 1: `transits.gochara.nodes` DEFAULT is `asSun` again** (§1.5, §5.2, §5.4, §5.5, §9, §11.3 #3, §11.4, §12 items
  1, 3 and 6). Phaladīpikā 26.2, *tigmāṃśuvad bhoginau*, overrides plan-final E13a's adoption of PF E13 item 3. `asSaturn`
  is a DISPUTED variant that raises `UNVERIFIED_RULE` when chosen, and only then, so the default ledger carries no
  `UNVERIFIED_RULE`. Source re-read for this pass: the Sastri translation (2nd ed. 1950, archive.org text cached as
  `$SCRATCH/e7c/dl_pd/pd_djvu.txt`), Adhyāya XXVI śloka 2: "Rahu and Ketu are similar to the Sun". Ślokas 3–8 give the
  vedha pairs and exemptions of §5.3 unchanged.
  - Code: the DEFAULT, its DISPUTED comment and the SCHEMA order (`asSun` first) in `src/shared/settings/transits.ts`;
    the `gochara.nodes` doc comment in `src/shared/types/transits.ts`; comments in `src/shared/astro/gochara.ts` and
    `ledgerWarnings`. Oracle: `TRANSIT_DEFAULTS`, the `TRANSIT_ENUMS` order and the docstrings. The warning logic itself
    (`asSaturn` → `UNVERIFIED_RULE`) did not change on either side.
  - E13A-X PD26-CASE-1/2: `settings: {}` is again the vectors' own basis. All 18 rows were re-derived by hand from
    ślokas 2–8. A throwaway script whose tables were typed from the translation, not from this repository
    (`$SCRATCH/transits-r1/pd26_cases.py`), gives the fixture rows exactly. Under `asSaturn` only CASE-1's Rāhu in the
    10th changes (`favourable: false`). Rule texts name the basis, and the `obtained` fields record the re-verification.
  - Variant sweep: `oracle/variants/transits.json` now has 9 patches. `asSaturn` alone and `asSaturn` with node vedha
    cover the non-default value, node vedha alone runs with the DEFAULT, and the `$comment` says so.
  - The renderer catalogue already lists `asSun` first, so test/ui `settings.test.ts` "enum defaults" passes again.
- **Ruling 7: the 80-year ledger's performance exception is recorded** (§3.9 budget status, §12 item 10).
  `scripts/bench-host.mjs` runs the 80-year ledger alone on host B under three settings: the defaults (judged against
  < 3 s), true nodes with stations emitted, and topocentric positions. When the last two are over budget they print
  `EXC` with the ruling and are listed as recorded exceptions in the summary; they do not fail the run. Bench figures
  are in §3.9. The progress indication the ruling requires belongs to the surface (§12 item 10).
- Evidence:
  - vitest `test/transits`, `test/core/settings.test.ts`, `test/core/settings-epoch.test.ts`: 209 passed.
    `test/ui/settings.test.ts`, `test/integration/dump.test.ts`, `test/regression/settings-store.test.ts` and
    `test/ui/gochara.test.ts` (read only): 82 passed.
  - Oracle `test_transits.py`: 80 542 vectors, 0 failed.
  - Cross-check, 200 cases, seed 7171 (`gen_cases` → `dump-ts.mjs` → `dump.py` → `compare.py --stats`): 0 errors on
    either side, "OK: no mismatches". `transits-ext` was computed in all 200 cases. 315 node rows are favourable in the
    10th (only `asSun` gives that), so the default path itself is compared.
  - Variant sweep `oracle/variants/run.py oracle/variants/transits.json --cases 20 --seed 7171`: all 9 patches OK.
    Under the two `asSaturn` patches none of the 26 node rows in the 10th is favourable on either side; under every other
    patch all of them are (24 to 27 rows per patch).
  - The bench (`--rounds 20 --no-control`, load about 10) exits 1, as before this change, on the main-thread checks
    of E18's `STRUCTURAL` 80-year ledger and on chart and scrub stalls of 5.3–6.9 ms. Its three 80-year ledger budget
    lines behave as above.

### Integration fix round after rulings 1 and 7 (2026-12-08)

The four open items of the integration review of rulings 1 and 7. No engine or oracle logic changed; `transits-ext`
is unchanged.

- **§5.5 node-vedha row.** NORTH-STAR §2.23's variant line `vedha.nodes-as-sa` (3→12, 6→9, 11→5) had no row. Under
  `vedha.nodes = 'included'` a node is T(node) in both roles (§5.4), so its pairs are those of its gocara row: the
  Sun's 11→5, 3→9, 10→4, 6→12 under the DEFAULT `asSun`, and Saturn's only under `asSaturn`. §5.5 now has the row, and
  its closing sentence names it as the exception. §0.3 and §12 item 3 now list every NORTH-STAR line to change, each
  with its text before and after: l. 973, 984, 987, 1110, CAN-068, VER-008, VER-020 and C-E17. New tests, typed from the
  translation of PD 26.3 and 26.5 and not from §5.3 or the code: `test/transits/gochara.test.ts` "§5.5 node-vedha
  row" and oracle `test_gochara_node_variants`. For each value of `gochara.nodes`, each node is placed in all 12
  houses and its favourable-house → vedha-house map is checked. They also check that Rāhu in the 11th with the Sun and
  Mars in the 5th has `vedhaBy [Su, Ma]` under the DEFAULT and `[Ma]` under `asSaturn`, and that Saturn in the 5th
  does not obstruct under the DEFAULT but does (`[Sa]`) under `asSaturn`. Both sides fail against a mutant whose nodes
  always take Saturn's row. The TS test also fails against a mutant without the Sun–Saturn exemption.
- **PD page numbers (§0.2).** "Sastri p. 321" was wisdomlib's numbering. Read from the running heads of the cached
  archive.org scan of the same 1950 edition, the printed pages are: ch. 26 śl. 1–2 on p. 286 (the head before them
  reads "Sl. 27-30 285"), śl. 3–5 on p. 287, the end of śl. 5 and śl. 6–8 on p. 288, and śl. 9 opens p. 289. Also
  ch. 23 śl. 16–19 on pp. 263–265 and ch. 1 śl. 17 on p. 9. §0.2 now says which numbering each page uses. §5.1,
  §5.2, §5.3, §5.5, §9, §11.3 #3 and §12 item 1 cite the śloka with both pages. E13A-X: the PD source `citation`
  and the `obtained` fields of the nine PD26-* vectors, KANTAKA-PD117 (PD 1.17) and KAK-ORDER (PD 23.16–19) do the
same. Only these text fields
  changed: a script checked that the fixture parses to the same values otherwise. The `src/shared/settings/transits.ts`
  comment is updated too. Two citations are outside these files: SCOPE.md ruling 1's "p. 321" is wisdomlib's
  numbering (§12 item 1 says so), and the renderer catalogue's DISPUTED source (request to the renderer workflow).
- **PD26-CASE-1/2 re-verified against PD 26.2.** An independent script, `$SCRATCH/tr-r7/probe/pd26_indep.py`, holds
  tables typed from the OCR text of ślokas 2–8 and does not use the repository's tables. It reproduces all 18 rows
  of both vectors under the DEFAULT, PD26-FAV, and the six PD26-VEDHA-* pair tables. Under `asSaturn` it changes
  only CASE-1's Rāhu (10th, not favourable), which matches the fixtures' `obtained` notes and the tests' delta.
- **Machine load (§3.9).** "Met" now carries its load condition: a load no higher than the core count. §3.9 adds the
  in-process figures for four charts at load 8–11 (default 1.87–2.93 s), the reviewer's figures at load 22–25 (two of
  three default ledgers over 3 s), and a bench run at load 20–28 (default 2.42 s on host B, judged and met; true nodes
  4.67 s and topocentric 16.28 s, `EXC`). `scripts/bench-host.mjs` prints the 1-minute load average before and after
  each budget line against the core count and stores it as `phases.ledger80Budget[].loadavg1`. This is
  observability only: nothing new is judged and the budget is unchanged. The topocentric ledger's margin to host B's
  30 s timeout is routed to E18 / INT (§12 item 10).
- Evidence: vitest `test/transits`, `test/core/settings.test.ts`, `test/core/settings-epoch.test.ts`, and, read
  only, `test/ui/settings.test.ts`, `test/ui/gochara.test.ts`, `test/integration/dump.test.ts` and
  `test/regression/settings-store.test.ts`: 11 files, 292 passed. Oracle `test_transits.py`: 80 585 vectors, 0 failed.
  Variant sweep `oracle/variants/run.py oracle/variants/transits.json --cases 20 --seed 8383`: all 9 patches OK.
  eslint on the changed files: clean. The bench (`--rounds 20 --no-control`,
  `$SCRATCH/tr-r7/bench.log`) exits 1, as before this change. The failures are E18's `STRUCTURAL` 80-year-ledger
  main-thread checks (25.9 ms of work on main, a 27.9 ms stall) and a 7.31 ms scrub stall, 5.11 ms of it GC. Its three
  budget lines and their load columns behave as described above.

### Orchestrator rulings 8–10 and the host + transits pass (2026-12-08, orchestrator)

`docs/plan/SCOPE.md`, "Orchestrator rulings after the Wave 1 engine integration (2026-12-08)", rulings 8–10, recorded
here as given by the orchestrator on 2026-12-08 (final):

- **Ruling 8 (territory From instant).** Both territories of ruling 3 start their legal clock at 00:00 of the
  birthplace's local mean time on the statutory date (Ireland 1880-08-02, as backzone Europe/Belfast "LMT 1880 Aug 2";
  Alsace-Moselle 1893-04-01). Owned by astro-core (the time group). Nothing changes here: the ledger takes the birth
  instant the chart resolved.
- **Ruling 9 (later dates of a territory-legal chart).** Daśā dates, transits and every instant other than the birth
  are shown on the clock the birthplace kept at that instant: the territory's legal clock inside its window, the
  chart's IANA zone outside it. The engine exposes that clock in the chart result; the renderer only formats. §3.8
  now says so for the ledger's instants (UT in the engine, unchanged).
- **Ruling 10 (long ledgers).** A `transitLedger` request longer than about two years gets its own 120 s answer
  timeout on the engine host; the 30 s background timeout stays for everything else; a newer request with the same
  `coalesceKey` still cancels it; the renderer shows indeterminate progress (already requested). Done: §3.9 "Answer
  timeout", §12 item 10; `src/engine-host/protocol.ts` (`LONG_LEDGER_MIN_DAYS` = 2 × 365.25 d, the window strictly
  longer; `LONG_LEDGER_TIMEOUT_MS` = 120 000; `isLongLedger`; `answerTimeoutMs`), `src/main/engineHost.ts` (each
  request's timer, and its TIMEOUT message, use the request's own timeout; option `longLedgerTimeoutMs` for tests),
  ARCHITECTURE "Engine host" → "Failures", and the bench's two "answers within …" checks, which now name the 120 s.
  Tests in `test/integration/engine-host.test.ts`: the constants and the boundary (730.5 d keeps 30 s, one second more
  gets 120 s; malformed requests and every other channel keep their host's timeout), and, on a fake clock
  (`vi.useFakeTimers` for `setTimeout` only, so the in-memory host still runs) with the app's own timeouts: an 80-year
  ledger is still waited for at 119 s and answers, while a one-year ledger queued behind it times out at 30 s and is
  dropped in the host; a long ledger that never answers times out at exactly 120 s ("within 120 s") and its flag is
  raised; a long ledger 45 s in is cancelled at once by a newer request with the same key, which then gets its own
  120 s; nothing is restarted. A mutant `answerTimeoutMs` that always returns the host's timeout fails three tests.

The rest of this pass, from the open items of the integration review:

- **Performance record (§3.9, §12 item 10), as the review asked.** Added the fix-round-6 review's run (load about 9,
  `$SCRATCH/xc-r6/tools/ledger80.mjs`: default 2.19 / 3.02 s, true nodes 5.49 / 6.40 s, topocentric 29.34 / 19.93 s).
  The conclusion now says the budget is met on the default settings at a load no higher than the core count on the
  charts of this pass, and that one default run of 3.02 s at load about 9 missed it by 0.02 s. The timeout margin is
  corrected: the 29.3 s run came within about 0.7 s of the 30 s (the old text said "about 5 s"), at a load below the
  core count, and the margin is moot under ruling 10. §12 item 10's ranges are widened to true nodes ≈ 3.3–6.4 s and
  topocentric ≈ 13.5–29.3 s, and the renderer request is re-filed with them.
- **Ruling 1's option order is pinned on both sides:** `test/transits/ledger.test.ts` expects
  `schemaAt(CALC_SETTINGS_SCHEMA, 'transits.gochara.nodes')` to equal `{ kind: 'enum', values: ['asSun', 'asSaturn'] }`
  (§9, "Values (DEFAULT first)"), and oracle `test_gochara_node_variants` checks `TRANSIT_ENUMS` order `("asSun",
  "asSaturn")`. Before this, flipping either order back would have passed every test.
- **NORTH-STAR (§12 item 3) applied word for word**, each line found by its text: §2.23 node row, Venus vedha pairs
  (12→6, 11→3; re-read in the cached Sastri OCR, Adh. XXVI śl. 8: "1st, 2nd, 3rd, 4th, 5th, 8th 9th, 12th and 11th …
  8th, 7th, 1st, 10th, 9th, 5th, 11th, 6th and 3rd respectively"), the node-vedha variant line, the Transits row of
  the requirements summary, CAN-068, VER-008, VER-020 and C-E17. NS §2.9 and VER-001 ("Rahu as Saturn, Ketu as Mars")
  are the nodes' natural relationships and stay (ruling 1). §0.3, §5.5 and §12 items 1 and 3 now say it is done.
- **`.gitignore`**: `bench-*.json`, so a bench report written into the repository (three had landed in its root) is
  never committed.
- Evidence: vitest `test/transits`, `test/integration/engine-host.test.ts`, `test/integration/main-engine-host.test.ts`,
  `test/core/settings.test.ts`: 8 files, 210 passed; `test/integration/main-handlers.test.ts` (it starts the utility
  hosts): 36 passed. Oracle `test_transits.py`: 80 586 vectors, 0 failed. eslint on the changed TS and JS files: clean.
  `tsc --noEmit -p tsconfig.web.json`: clean; `-p tsconfig.node.json`: 7 errors, all in `test/ui/wheel.test.ts` and
  `test/ui/zz_u5fuzz.test.ts` (renderer files under concurrent edit), none in this pass's files. Cross-check, 200
  cases, seed 8181 (`gen_cases` → `dump-ts.mjs` → `dump.py` → `compare.py --stats --require-match-pairs`): 0 error
  entries on either side, "OK: no mismatches", 424 match pairs with 0 mismatches; `transits-ext` computed in 200 of
  200 cases on both sides, 14 400 gocara rows identical (favourable, vedha house, vedha by), and all 263 node rows in
  the 10th favourable on both sides, so the DEFAULT `asSun` path itself was compared. No calculation changed in this
  pass, on either side; only the host's answer timeout, tests, the bench's labels and documents did.

### Orchestrator ruling 10, last sentence: host B counts from the start (2026-12-08)

- **Rule.** Ruling 10's last sentence (`docs/plan/SCOPE.md`): the answer timeout counts from when the host starts work
  on a request, not from when it was accepted. On host B (`ANSWER_TIMEOUT_FROM.background = 'started'`) main arms a
  request's timer once it is the oldest unanswered request sent to the running host; host A keeps `'accepted'`. §3.9
  "Answer timeout" and §12 item 10 say so; ARCHITECTURE "Engine host", "Failures".
- **Fix round (review of that pass).** A request that goes back unsent stops counting (protocol `ANSWER_TIMEOUT_FROM`),
  but only the crash path was tested: a mutant that kept the count across a restart (`stuck`, or no message within the
  grace period after a timeout) passed every test. Two fake-clock tests now cover both restart causes: an 80-year
  ledger times out at 120 s, its engine ignores the cancel, host B is restarted 1 s later, and the one-year ledger it
  held is still waited for at 30 s less 1 ms on the new host and times out at exactly 30 s (§3.9 "Tests"). The text of
  §3.9, §12 item 10 and ARCHITECTURE now names the restart beside the crash. No code changed.
- Evidence: `test/integration/engine-host.test.ts` 56 tests, with `main-engine-host.test.ts` and
  `main-handlers.test.ts` 94 passed. Mutants run on a copy of the sources (`$SCRATCH/hostfix3/mut`, the repository
  untouched): keeping the count across a restart fails the 2 new tests (the review found that it passed every test
  before); the counts of the other mutants are in §3.9 "Tests".

### Port-C ruling C1: the coarse pass under the star-anchored ayanāṃśas (2026-12-12)

- **Rule.** Ruling C1 (`docs/spec/astro-core.md` §2.2.1): under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` the
  ayanāṃśa leaves out the Sun's deflection of the reference star's light, and a position's speed takes the
  ayanāṃśa's rate by one rule. §2's motion predicate now names the chart's own position function and its speed, and
  §3.2 says that the coarse pass's premise holds under these modes: |ā″| ≤ 2.54e-5 °/d² over 1900–2100 (`LAHIRI`
  2.36e-5), where SE's deflected `TRUE_PUSHYA` reached 2.55e-1 °/d² near the Sun's passage of δ Cnc. The true node
  stays out of the coarse pass as before.
- **Text from IR-SU.** §2's sentence on how far Saturn's station moves with the frame no longer says "about an hour":
  it gives the computed span (up to about 76 min over 1990–2049, 59 min at both 2026 stations, near zero where the rate
  of nutation cancels the rate of precession), with its source.
- **Code.** `src/engine/transits.ts` is unchanged: it reads positions and speeds through `siderealPosition`, which
  carries C1.
- **Evidence.** `test/core/ephemeris.test.ts`: Saturn's 1997 turn under `TRUE_PUSHYA` happens once, at 1997-08-01
  16:16 UT within 4 min (SE's own speed turned five times), and the second derivative of the ayanāṃśa stays below
  5e-5 °/d² through the 2026 passage. In `test/engine/transitSpans.test.ts` the eleven cases of IR-GO §10 R11 (R8's
  acceptance (a), (d) and (e)) pass unchanged, 145 of 146 tests. The one failure is V-GO1-04's COMPUTED instants,
  which are SE's deflected ones: under C1 Saturn's retrograde station of 2027-08-09 moves by +100 s (17:13:07 UT), past
  their 60 s, and the other fourteen by −5 s to +14 s (IR-GO's fixture; request to IR-GO). The 100-case cross-check
  has no mismatches. Status 2026-12-13: IR-GO has recomputed V-GO1-04 under C1, and `test/engine/transitSpans.test.ts`
  passes in full.

### Port-C ruling C79: one spelling, `Sāṛhe Sātī` (2026-12-14)

- **Text.** Ruling C79 (ruling 14, spellings): the zone is `Sāṛhe Sātī` (साढ़े साती) everywhere. ढ़ is ṛh in ISO
  15919, the scheme the app uses for letters IAST lacks; the form with ḍ dropped both the flap and the aspiration.
  This file, the engine's degree-window note (`UNVERIFIED_RULE`, §4.3), the comments and error texts of
  `src/engine/transits.ts` and `src/shared/types/transits.ts`, the tests under `test/transits/` and the oracle twin's
  comments and check labels now use it. The source titles of §0 (AS-SS, WP-SS) are quoted as their publishers spell
  them.
- **Code.** No rule changed, and the dump is unchanged. `test/integration/spellings-c79.test.ts` fails on the old
  forms (ḍ for ṛh, or the plain-ASCII pair) in the code, comments, tests and specs (`src/`, `docs/spec/`, the test
  sources and `oracle/`), except a short list of quoted third-party titles.
