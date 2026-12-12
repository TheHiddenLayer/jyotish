# Jyotish: North Star Specification

**Status:** authoritative v1.1 (2026-12-07), revised after two red-team reviews (correctness, product).
**Sources:** four first-principles lenses (Computational canon, Data architecture, Practitioner UX & IA, Visual system & performance), an adversarial critique of each, and two red-team adversaries (§11 ledger), merged into one specification.
**Method:** written without reference to any existing implementation. The aim is the ideal, against which an existing codebase can be audited.

## How to use this document

- **§9 is the audit contract.** Every checklist item points back to the section that defines it.
- **Keywords:**
  - MUST / SHOULD / COULD follow RFC 2119.
  - ★ marks the value used in the shipped default profile (§2.28).
  - **VERIFY** marks a sourced value or table that must be checked against its cited text, with a worked-example fixture, before it is relied on.
    - **Release gate (R34):** no ★ value may carry VERIFY at release. Every VERIFY item reachable from a MUST feature or from the ★ profile is a release-blocking verification task, listed as a VER row in §9.9.
    - If such an item cannot be verified in time, it leaves the ★ profile: the affected output is computed without it, flagged `partial:<component>`, and rendered with a "partial" marker. The removal is recorded in the ledger.
    - During development, outputs that use an unverified component carry `unverified:<component>` in their flags and render with an "unverified component" marker. They are never silently hidden.
    - VERIFY items reachable only from SHOULD or COULD features stay behind a source tag and out of default outputs until verified.
- **Notation:** `[P]` after an invariant means it must be covered by a property-based test.
- **Milestones:** §10 assigns every checklist row to a milestone (v1.0 core through v1.3). A MUST row blocks the milestone it is assigned to.

---

## 0. Conflict and correction ledger

This ledger records every place where the lenses disagreed, and every critique correction that changed a lens. Where a critique was itself wrong, the original was kept and the reason is given in one line.

| # | Topic | Positions | Resolution (normative) | Why |
|---|---|---|---|---|
| R1 | Discrete classification arithmetic | Canon: `round(λ·3.6e6)` mas. Visual critique: `floor`. Data critique: µas. UX critique: int mas, no epsilon. | One integer quantization: `q = round(λ·3,600,000) mod 1,296,000,000`, in mas, no epsilon. All bins **and all displayed DMS** derive from `q`. All arithmetic on `q` uses exact-integer doubles (< 2^53) or int64; int32 arithmetic is banned (§2.0). | `round` snaps float representation error in DMS-entered boundaries (Cancer 3°20′00″ = 93.33333333333333) onto the boundary, where `floor` would misclassify. 1 mas is far below ephemeris accuracy. `q` itself is < 2^31, but `qMo + qSu`, `r·N` and `q·27` are not. The visual critique's `floor` is rejected. |
| R2 | What a saved chart is | Data lens: recompute the instant from tzdb on every load. Canon and UX critiques: freeze it. | Persist `BirthInput` **plus a frozen `ResolvedMoment`** (`utcOffsetSec`, `jdUt`, source, `tzdbVersion`) and a pinned profile hash. tzdb is consulted only at intake and in an explicit re-resolution audit that shows a diff. | tzdb releases rewrite pre-1970 history, and a silent instant shift would change Lagna and dashas the practitioner has already interpreted. |
| R3 | Profile binding | Data lens: chart uses the global default unless pinned. Red team: pinning a bare hash makes "apply to profile" a no-op. | Every chart pins `{lineageId, revisionHash}` at creation. "Apply to profile" creates revision n+1 and offers a bulk move of that lineage's charts with a per-chart diff of discrete facts; charts with sessions or notes must opt in, all others move by default. "Follow default" is an explicit opt-in shown in the Changes indicator. Cross-chart features compare only the profile slices they read. | A mutable default is a hidden third source of truth, and a frozen hash per chart cannot evolve with the practitioner's settings. |
| R4 | Vimshottari year | Canon ★365.2425. Canon critique: sidereal. UX: 365.25. Visual critique: 365.25. | ★ **365.25 d** in the default profile, kept only after a recorded comparison against named programs and their settings (VER-006). Named alternatives: 365.256363 (modern sidereal), 365.258756 (Surya Siddhanta sidereal), 365.2425 (Gregorian mean), `calendar-year` (add civil years), 365.2422 (tropical), 360 (savana), sidereal solar return. The value in use is shown in every dasha header, the status bar and the report. | No option has a unique classical claim. ★ is chosen for agreement with reference software, and that claim must be recorded, not asserted. |
| R5 | Chara karakas | UX: 7 (its attribution is backwards per critique). Canon and visual critique: 8. | ★ **8** (BPHS; Rahu ranked by `30 − d`). Variant 7: AK AmK BK MK PK GK DK. | BPHS lists eight. |
| R6 | Node aspects | Canon: none. UX: 7th. Visual: every graha aspects the 7th, which silently includes the nodes. | ★ **none**. Enum: `none` / `7` / `5-7-9` / `5-7-9-12`. Always shown in the profile chip. | Contested in the tradition. The default is explicit and visible, never implied. |
| R7 | Sunrise definition | Canon: astronomical. UX sample: disc centre. Data lens: unstated. | ★ **visible**: upper limb, refraction, 1013.25 hPa, 15 °C, ecliptic latitude included, observer altitude off. Preset **hindu**: disc centre, no refraction, ignore ecliptic latitude. One definition for every module. | Matches published Indian almanacs, which are used as the panchanga oracle. |
| R8 | Hora | Canon: unequal hours for everything. Canon critique: Shadbala needs the BPHS hora. | Kala-bala hora ★ = ahoratra/24 from sunrise. Display hora table ★ = unequal (day/12, night/12). Clock-hour hora is **not offered**. | Both 24-part schemes satisfy the "25th hora" invariant; a variant known to fail INV-029 does not ship. |
| R9 | Dignity precedence | UX: "exaltation sign wins". Canon: degree ranges decide. | BPHS **degree partition** (§2.9). Moon at Ta 15° is **moolatrikona**, not exalted. | The UX lens's precedence is wrong under every mainstream reading. |
| R10 | Node exaltation | UX: none. Canon and data critique: Ta/Sc. | ★ Rahu exalted in Taurus, Ketu exalted in Scorpio. Alternatives: Gemini/Sagittarius, none. | Majority practice. Always visible. |
| R11 | Kuja dosha houses | Canon ★ includes the 2nd. UX critique: depends on region. | House set follows the region: North ★ {1,4,7,8,12}. South {1,2,4,7,8,12}. Kuja is a natal MUST fact (§2.25a); compatibility reuses it. | Counting the 2nd is a South Indian convention, and mixing regions over-flags. |
| R12 | Colour roles | UX: saffron = now. Visual: saffron = Lagna, accent = now/selection/data. | Saffron belongs **only to Lagna**. Accent is for interaction, selection, focus and the now-line (a line with a label, never a fill). Data visualization uses a neutral data-ink ramp. Caution moves to olive plus an icon. Retrograde and combust are glyphs only. | Removes the confusable pairs: saffron with amber, violet with indigo, data with selection. |
| R13 | Fonts | UX: SF Pro. Visual: bundled Inter. UX critique: SF licence problems in PDFs. | Bundled **Inter (OFL)** for UI and print, bundled **Noto Sans Devanagari**; regional Noto scripts are deferred. A build-time "Inter Tab" face with `tnum`/`cv05` frozen is used for Canvas and metric tables. | Deterministic metrics, legal embedding, and Canvas cannot apply OpenType features. |
| R14 | Transit scrubbing | UX: Hermite interpolation in the renderer. Visual: worker per frame. | The worker computes exactly for every frame (about 12 bodies, ≤1 ms), latest request wins. The renderer only displays. | Interpolating in the renderer is astrology in the presentation layer and gets ingress frames wrong. |
| R15 | Timeline budget | Canon: 100 years of all bodies in ≤200 ms. | Windowed and streamed. A 5-year window of all bodies takes ≤50 ms warm. Longer ranges run in the background, can be cancelled, and report progress. | 100 years means roughly 50k Moon events, so 200 ms is infeasible. |
| R16 | Where L1–L3 run | Data lens: worker. Visual critique: L1 could run in the renderer. | L0–L3 run in the compute worker. Results are **copied** (structured clone, never transferred from caches) and cached in the renderer by content key. L4 runs in the renderer, together with the pure `jyotish-core` package (tables, integer math, dasha partition), which never imports `astro`; a bundle analysis enforces this. | Keeps the renderer free of astronomy and avoids detached-buffer bugs. |
| R17 | Cache granularity | Data lens: per-node Merkle keys over profile slices. | Memo key `(momentKey, profileHash, engineVersion, nodeId, params)`, with early cutoff on the resolved `jdUt`. Slice-level keys only for expensive nodes (transits, sensitivity, varshaphal, panchanga end-times). | Hashing the key cost more than recomputing a 5 ms chart. |
| R18 | Unknown or window time | Data lens: unordered candidate sets. | Piecewise time partitions (`Piecewise<T>`). In unknown-time mode Vimshottari and Yogini are *indeterminate*, with one candidate start lord per nakshatra segment the Moon touches in the civil-day window (1–3); Ashtottari has 1–2. | Candidate sets lose time correlation and invent combinations. The Moon can cross more than one nakshatra in a day. |
| R19 | Session restore | UX: auto-restore client tabs. | Relaunch lands on Home with a **Restore last session (n tabs)** action. | Auto-restore can expose another client on a shared screen. |
| R20 | Library search over derived facts | UX: computed on the fly within 30 ms. Red team: a 10k rebuild in 10 s is infeasible at the stated compute budgets. | v1.0: search over name, place label and tags, plus a notes-present flag, all held in the encrypted chart index; note full text is searched asynchronously. v1.3 (SHOULD): an encrypted, disposable **derived-facts index** over a reduced node set (≤ 1 ms per chart), rebuilt in the background. | Recomputing 10k charts per query is infeasible; facets are valuable but not core. |
| R21 | Dasha date timezone | UX: viewer's zone. | ★ **Birth zone** for natal period tables and reports, with a viewer-zone toggle. The zone is labelled in every header. | Matches reference programs. Avoids off-by-one-day disagreements. |
| R22 | Moshier fallback display | UX: persistent banner. UX critique: a chip. | Provenance chip, a non-blocking `warn` diagnostic, and a Calculation-details note in reports. Hard stop outside the range read from the pinned SE build (§2.2). | Moshier is accurate to arcseconds, well below the spread between ayanamsa variants. |
| R23 | Frame budgets | 16 ms vs 8 ms vs ≤3 ms at 120 Hz. | Interaction to paint ≤16 ms p95. Main-thread work per frame ≤6 ms. PR CI gates only **relative** regressions of the kernel microbenchmarks (same-runner A/B against main). Absolute budgets are a release gate on the reference hardware. | Crisp on ProMotion displays without flaky CI. |
| R24 | Data animation | Visual: 80 ms crossfade allowed. | **0 ms** for data swaps. Only chrome animates. | A crossfade briefly shows a graha in two houses. |
| R25 | Lens dimming | UX: everything else at 40%. Red team: 40% chart lines measure about 1.6:1. | 40% only for fills, hatches, dots and bar segments. Structural lines (frame, house outlines) never dim. Dimmed text uses `--text-secondary`. De-emphasized non-text is declared "inactive" and exempted explicitly in the contrast lint; the focused/related set stays ≥3:1 (non-text) and ≥4.5:1 (text). | 40% text measures 2.49:1 and fails WCAG. |
| R26 | Presentation-mode exit | UX: Esc exits. | Esc only clears focus. Exit with ⌥⌘P. | Esc doubles as "clear the laser pointer", so it would expose private panes. |
| R27 | Chart hit-testing | Visual: transparent hit polygons above the tokens. | JS hit-test against Scene geometry: tokens first, then houses. | A DOM hit layer swallows token hover and click. |
| R28 | East Indian style | Visual: v1. UX critique: v1.x. | North and South are MUST. East is SHOULD. | Ship two styles pixel-perfect first. |
| R29 | Sankhya yoga | Canon: "always exactly one present". Red team: the residual rule needs the full Nabhasa set. | The count is always computed. `applicable` is `'undetermined'` (reason `nabhasa-catalog-incomplete`) until all 25 non-Sankhya Nabhasa predicates are evaluated; from then on it is false whenever another Nabhasa yoga applies. | Classical residual rule. A partial catalog makes `applicable` wrong by construction. |
| R30 | AV totals check | UX: a "live self-check". | Label it **table integrity**. It detects table typos, never placement bugs. Per-contributor goldens and a rotation property are added. | The totals hold for any placement. |
| R31 | **Critique error kept out** | Canon critique: "126°40′00″ → D9 Scorpio". | That example is wrong. Leo 6°40′ starts the 3rd navamsa of a fixed sign, so it is **Gemini** (`floor(126.6̅/3.3̅) = 38 ≡ 2`). The DMS-boundary method is kept and the example corrected (ORC-V-D). It is a correctness oracle, not a float-binning detector (both methods give Gemini). | Checked numerically. |
| R32 | Moon cheshta | Canon: Moon cheshta = paksha bala, with doubling. Critique: the range breaks. | ★ Moon cheshta = **undoubled** paksha value (0–60). Doubling applies only inside paksha bala (flag). Verified against Raman's worked example (VER-005). | Keeps component ranges consistent. |
| R33 | Overreach removed or deferred | — | Deferred: JPL mode, Vertex/East Point, xxh64, V8 snapshot, native-addon fallback, Touch-ID "re-lock" presented as security, a Kunda rectification heuristic, Shayanadi/Lajjitadi avasthas, Mudda/Kalachakra, D5/D6/D8/D11 in defaults, per-instance stored provenance (explanation is generated on demand), eager stability windows for D45/D40, a library-wide counterfactual explain, a font byte budget, and "fine lines". **After the red team:** the whole KP block (sub-lords, sub-subs, the 249-row table, significators, preset); the 8-fold motionClass; Hindu-calendar-date input; clock-hour hora; online place lookup; the keyring rollback MAC and any `F_FULLFSYNC` native call; split view; compare-tab dasha concurrency; Essential and Learning density modes; regional Noto scripts; the reorderable report builder and branding; timeline rows for Prana/Deha; a third (gazetteer) worker. | Low value, a determinism risk, or no v1 consumer. |
| R34 | VERIFY vs MUST | Draft: VERIFY items stay out of all defaults, yet ★ Shadbala, ★ node relations and the Ashtakoota total depend on them. | Release gate: no ★ value carries VERIFY at release. Every VERIFY item reachable from a MUST feature or the ★ profile is a VER row (§9.9). An item that misses the gate leaves the ★ profile; the output is computed without it and flagged `partial:<component>`. During development, unverified components are flagged `unverified:<component>` and marked, never hidden. | The draft's rule made its own MUST features unshippable. |
| R35 | Key loss | Draft: the DEK is wrapped only by the login Keychain; backups are opt-in. | First run creates a **recovery key** (a second DEK wrap), confirmed by a test unwrap. Encrypted backups are **on by default** (daily, user-chosen folder, keep ★ 14). The lock screen tells "key missing" apart from "access denied" and offers recovery-key unlock and restore. | A new Mac, an OS reinstall or a keychain reset would otherwise lose the whole library. |
| R36 | Event instants vs classification | Draft: float root-finding to 1 s; facts from `q`. | Every emitted boundary is the boundary of the q-based predicate: bracket with the float root-finder, then bisect on `classify(q(t))` to ≤ 1 ms. | Otherwise a panel can show a tithi whose stated end time has already passed. |
| R37 | Memory budget | Draft: renderer ≤ 180 MB, with workers inside it. | Renderer main-thread JS heap ≤ 120 MB; whole app (all processes) ≤ 400 MB with 5 charts; worker LRU ★ 32 MB. | Dedicated workers live in the renderer process, so the draft budget was infeasible. |
| R38 | Place for cursor-dependent facts | Draft: home place vs client residence unstated. | One **cursor place** per tab: ★ the client's residence at the cursor date, else the birth place. It drives sunrise, kalams, the cursor panchanga and date labels, and is shown with its zone in the cursor pill. The home place applies only to Home/Today. | Avoids New York kalams labelled in IST. |
| R39 | Scrub cost | Draft: everything follows the cursor every frame. | Per frame: L2 positions and their sign, house and nakshatra facts only. Panchanga, kalams, ledger and the dasha inspector update on settle (≥ 150 ms idle) and show a "settling" state meanwhile. | A cursor panchanga is 5–15 ms of root-finding. |
| R40 | Release phasing | Draft: about 150 MUST rows and no milestones. | §10 assigns each row to v1.0 (core) through v1.3. A MUST row blocks its milestone. | A solo-maintained project needs a shippable core. |

---

## 1. Principles

1. **Two sources of truth.** The only sources of truth are *what the human entered* (`BirthInput`, with its frozen `ResolvedMoment`) and *which conventions they chose* (a pinned, immutable `CalculationProfile`). Every position, sign, period and pixel is a pure, versioned function of those two. Derived data is never persisted as truth.
2. **Raw data is decoupled from presentation.** The engine emits only typed numbers, enums, integer-quantized longitudes, half-open time intervals, rule IDs and structured diagnostics. It never emits strings. Layers import strictly downward, and tooling enforces this.
3. **Exact discrete arithmetic.** Every longitude is quantized once to integer milliarcseconds. Every classification, every displayed DMS and every event instant comes from that integer. Intervals are half-open, there is no epsilon, and a displayed sign or end time can never contradict the computed one.
4. **Every convention is a named, visible parameter.** Nothing is hard-coded and nothing is resolved silently. Ambiguities (DST folds, Moshier fallback, polar houses, near-boundary placements, unknown times) become structured diagnostics.
5. **Reproducible by construction.** Every result carries provenance (engine, ephemeris files, tzdb, profile hash). The same build on the same input gives byte-identical canonical output.
6. **Every number can be explained.** The code that computes a value also explains it, through a no-op tracer on the hot path.
7. **Uncertainty is computed, not described.** Birth-time uncertainty propagates as stability windows, ≈ marks and ± bands, and resolution that does not exist is never shown.
8. **Instant and calm.** All computation runs off the UI thread. Data changes never animate. Interactions paint within one 60 Hz frame. One accent colour, and typography does the work.
9. **Private and recoverable by construction.** The app is offline and encrypted at rest. Nothing leaks through logs, crash dumps, window titles or recents, and nothing leaves the machine without an explicit export that warns first. A recovery key and default-on encrypted backups mean that losing one keychain item never loses the library.
10. **Computation, not prophecy.** The app computes and explains rules. It produces no scores, verdicts, generated readings or remedies.

---

## 2. Computational canon

> The engine outputs raw facts only. Names, glyphs, rounding and localisation belong to the presentation layer. Where classical sources disagree, the rule is selectable by ID, the active ID is recorded in the output, and the profile chip shows it.

### 2.0 Notation and exact arithmetic

| Symbol | Meaning |
|---|---|
| `norm(x)` | `x − 360·floor(x/360)`. If the result is `360.0`, return `0`. JS `%` is wrong for negative numbers. |
| `Q` | 1,296,000,000 mas (= 360°). One sign = 108,000,000 mas. One nakshatra = 48,000,000. One pada = 12,000,000. One tithi = 43,200,000. One karana = 21,600,000. |
| `q(λ)` | `round(λ·3,600,000) mod Q`, an integer in `[0, Q)`. Computed **once per body per instant** at the start of L3. |
| `s` | Sign index `q div 108e6`, 0..11 (Aries = 0). |
| `r` | Offset within the sign: `q − s·108e6`. |
| **odd sign** | 1-based odd (Ar, Ge, Le…), which means **index `s` is even**. This is the most common off-by-one in the domain. |
| modality | `s mod 3`: 0 movable, 1 fixed, 2 dual. |
| element | `s mod 4`: 0 fire, 1 earth, 2 air, 3 water. |
| `h(a,b)` | Inclusive house count `((b−a) mod 12) + 1`. |
| `fwd(a,b)` | Zodiacal arc `norm(b − a)` (in integer space: `(qb − qa) mod Q`). |
| `sep(a,b)` | `min(fwd, 360 − fwd)` ∈ [0, 180]. |
| Graha IDs | `Su Mo Ma Me Ju Ve Sa Ra Ke` (Parashari order). Swiss Ephemeris body numbers (Sun 0, Moon 1, Mercury 2, Venus 3, Mars 4, …, mean node 10, true node 11) are a **different type** and never leave the astro package. |
| Weekday | 0 = Sunday … 6 = Saturday. Lords: Su Mo Ma Me Ju Ve Sa. |
| Sign lords | ★ **single lordship everywhere**: Ar Ma, Ta Ve, Ge Me, Cn Mo, Le Su, Vi Me, Li Ve, Sc Ma, Sg Ju, Cp Sa, Aq Sa, Pi Ju. Co-lords (Sc: Ma+Ke, Aq: Sa+Ra) sit behind the `jaimini.dualLords` flag and are read **only** by arudha padas, Chara/Narayana dashas and Jaimini sign strength. |

**Integer rules (MUST).**

- **Equal-division varga part:** `k = (r·N) div 108e6`. This is exact because `r·N < 1.62e10 < 2^53` for N ≤ 150.
- **Nakshatra and pada:**
  - `nak = q div 48e6`
  - `pada = (q mod 48e6) div 12e6 + 1`
  - elapsed fraction = `(q mod 48e6)/48e6`
- **Elongation-based limbs:** quantize each body first, then work in integers.
  - Tithi: `e = (qMo − qSu) mod Q`, `tithiIdx = e div 43.2e6`.
  - Karana: `karanaHalf = e div 21.6e6`.
  - Yoga: `(qMo + qSu) mod Q div 48e6`.
- **KP** (deferred with the whole KP block, §2.7):
  - Sub edges inside a nakshatra lie at cumulative-years × 400,000 mas, which are integers.
  - Sub-sub edges are compared as scaled integers, `120·r_sub` against `Y1·ΣY2·400,000`, because `Y1·Y2·10,000/3` mas is not an integer.
- **Ketu:** `qKe = (qRa + 648,000,000) mod Q`.
- **Forbidden:** `floor(d/(30/N))`, `floor(λ·N/30)` on floats, `floor(λ/(40/3))`, or any epsilon-adjusted comparison.
  - Computed evidence: entering every whole-arcsecond equal-division boundary of D2, D3, D4, D7, D9, D10, D12, D16, D20, D24, D27, D30 (as 30 equal parts, for this count only), D40, D45 and D60 as DMS (`s·30 + deg + min/60 + sec/3600`) gives 3,636 boundaries. The in-sign form `floor(d/(30/N))` misclassifies 312 of them (D9 32, D27 119, D45 161), and the absolute form `floor(λ·N/30)` misclassifies 34 (all D27).
  - Tests generate this boundary set constructively and assert whatever count the generator produces. The numbers above are illustrative and never hard-coded.
  - Example: Cancer 3°20′00″ gives navamsa part 0 instead of 1, which produces a false vargottama.
- **Boundary proximity** is a separate fact: margin in mas to the nearest edge for each classified quantity. It never changes the classification.
- **Display:** DMS is formatted by **truncating `q`**, never from float λ. A body at 29°59′59.9997″ whose `q` rounds onto the boundary is both classified and displayed in the next sign at 0°00′00″, so the two always agree.
- **Integer width.** `q < 2^31`, but intermediate values do not fit in int32: `qMo + qSu` reaches 2.59e9, `r·N` 1.62e10 and `q·27` 3.5e10. All integer arithmetic uses exact-integer doubles (< 2^53) or int64. A lint bans bitwise operators, `Math.imul` and `Int32Array` on q-typed values in `jyotish-core/` and `jyotish/`; any port uses 64-bit integers (never C `int` or Rust `i32`).
- **Event instants (R36).** Every emitted interval boundary (limb end, sankranti, ingress, Sade Sati edge, stability-window edge, dasha-seed change) is the boundary of the q-based predicate. Bracket it with the float root-finder, then bisect on `classify(q(t))` to ≤ 1 ms, so that `classify(end − 1 ms)` is the current value and `classify(end)` the next (INV-059).

**Units.**
- Angles: float64 degrees for continuous use, plus `q` for discrete use.
- Instants: `jdUt` (float64). `jdTt` is derived.
- Durations: days.
- Strengths: virupas (60 virupas = 1 rupa).
- NaN, ±Infinity and −0 are invalid everywhere.

### 2.1 Time: civil input to instant

**Time bases (`TimeReference`).**

| Basis | Priority | Notes |
|---|---|---|
| `zone` | ★ MUST | An IANA ID, suggested offline from coordinates via zone-boundary polygons. Plausibility check: the zone must contain the coordinates. |
| `offset` | MUST | Seconds east of UTC, for transcribed charts ("+05:30", "Bombay Time +4:51"). |
| `lmt` | MUST | Offset = birth longitude / 15 h, from the **birth longitude**, never from the zone's reference city. |
| `ut` | MUST | |
| `lat` | SHOULD | Local apparent (sundial) time = LMT + equation of time. Needs the ephemeris, so it is resolved in L1b. |
| `ishtakala` | SHOULD | `{vedicDayDate, ghati, vighati}`, counted from the sunrise that begins the Vedic day `vedicDayDate`. For a pre-dawn birth that is the **previous** civil date's sunrise, and the UI says so. Valid only if `0 ≤ ghati·60 + vighati <` (sunrise → next sunrise) in vighatis under the profile's ghati definition (★ mean 24 min; variant ahoratra/60); otherwise `time.ishtakalaRange` (block). Needs sunrise, so it is resolved in L1b. |
| Hindu-calendar date | Deferred | Samvat, masa, paksha, tithi, vara → instant. Deferred past v1: the inverse mapping is ambiguous around adhika and kshaya months and kshaya tithis. |

**Civil time → UTC.**

- **Use the app-pinned tzdb**, compiled *with backzone* (`PACKRATDATA=backzone PACKRATLIST=zone.tab`). The tzdb version and build options are recorded.
- Never use Chromium ICU or `Intl` time zones, never the device zone, and never JS `new Date(y,m,d,…)` local constructors.
- **DST gap:** reject with a `block` diagnostic. A `shift-forward` policy is allowed only if the user chooses it explicitly.
- **DST overlap:** a `fold` (`earlier` or `later`) is required and stored.
- **Offset bounds:** |offset| < 16 h for zone-derived offsets (historical LMTs such as Asia/Manila −15:56 exist). Longitude LMT is within ±12 h. Manual offsets are in [−12 h, +14 h] unless explicitly flagged.

**India facts (oracles, ORC-T4..T7).** tzdb `Asia/Kolkata` resolves as follows:

| Period | Offset |
|---|---|
| until 1854-06-28 | LMT +5:53:28 |
| until 1870 | HMT +5:53:20 |
| until 1906-01-01 | MMT (Madras) +5:21:10 |
| 1906 onward | IST +5:30, except the war-time periods below |
| 1941-10 to 1942-05-15 | +6:30 |
| 1942-05-15 to 1942-09-01 | +5:30 |
| 1942-09-01 to 1945-10-15 | +6:30 |

- tzdb does **not** model Bombay Time (+4:51) or Calcutta Time (+5:53:20). The diagnostic is scoped by region (data table VER-009):
  - Births in the Bombay/Mumbai region before ★ 1955 and in the Calcutta/Bengal region before ★ 1948 raise `tz.india.cityTime` (warn) and require an explicit choice between IST and the city time at intake. The choice is stored like a DST fold, and the intake shows the Lagna under both choices.
  - Births elsewhere in India from 1906 (for example Madras or Delhi) do not raise it.
  - Each choice is recorded in `ResolvedMoment.transition`.
  - Births from 1941 to 1945 also raise `tz.india.warTimeDisputed`.
- **Zone history is not birth-place time.** Before standard time, a zone's offset reflects whichever city time tzdb assigns for that period (Kolkata LMT, HMT, MMT), not the birth place. A Mumbai birth in 1880 under zone `Asia/Kolkata` resolves to **+5:21:10** (MMT, Madras time). `tz.refCityMismatch` is raised whenever the resolved segment predates standard time and |zoneOffset − lonDeg/15 h| > 5 min. Under the `lmt` basis at 72.878°E the same birth resolves to **≈ +4:51:31**.

**UTC → UT → JD → TT.**

- Use `swe_utc_to_jd` for 1972 onward. Before 1972, civil time is treated as UT. UT1 − UTC is ignored, and this is documented.
- `swe_julday` is called with the calendar flag:
  - ★ Gregorian from 1582-10-15; Julian is selectable.
  - The UI asks for the calendar before the country's adoption date (Britain and colonies: 1752).
  - Years use astronomical numbering (1 BCE = 0).
- ΔT comes from `swe_deltat_ex` with the **same ephemeris flag** as the positions. Store `deltaTSec`.
- `swe_calc_ut` takes UT and `swe_calc` takes TT. Mixing them is about a 69 s error, which moves the Moon about 35″.
- **The Vedic day** runs from sunrise to sunrise (§2.15).
- **Civil weekday** = `floor(jdLocalMidnight + 1.5) mod 7`. Check: JD 2451544.5 → Saturday.

### 2.2 Reference frame and ephemeris

- **Positions** are apparent geocentric ★ (light-time, aberration, nutation).
- **Topocentric** (`SEFLG_TOPOCTR` + `swe_set_topo`) is optional, off ★. It matters only for the Moon: up to about 1° of parallax, and 1° of Moon arc is 7.5% of the nakshatra lord's years. When it is on and a **Moon-derived discrete fact** (nakshatra, pada, tithi, karana, yoga, Vimshottari seed) differs from the geocentric value, both are reported. Other facts are not doubled.
- **RA and declination:** `SEFLG_EQUATORIAL` **without** `SEFLG_SIDEREAL`.
- **Swiss Ephemeris global state** (`swe_set_sid_mode` including t0 and ayan_t0, `swe_set_topo`, ephemeris path) is configured at the **start of every batch** in one serialized worker. No result may depend on earlier state.
- **Check every return flag.** If SWIEPH was requested but Moshier was used, record `ephemerisSource = MOSHIER` and raise `eph.moshierFallback` (warn). Outside the supported range, raise `eph.outOfRange` (block).
- **Bundled files:**
  - `sepl_18`/`semo_18` (1800–2400) MUST be bundled.
  - `sepl_12`, `sepl_24` and the matching `semo` files (1200–3000) SHOULD be bundled.
  - `sefstars.txt` MUST be bundled, because True Chitra is a v1 MUST ayanamsa. If it is missing, raise `eph.starsMissing`; never fall back silently.
  - File SHA-256 hashes are recorded **at build time** into provenance (the **ephemeris fingerprint**). At runtime, integrity relies on asar integrity (`EmbeddedAsarIntegrityValidation`). An optional background check with WebCrypto SHA-256 raises `eph.fileHashMismatch`. Nothing is hashed synchronously on the startup path.
- **Supported range.** SWIEPH with the bundled files covers 1200–3000 CE (1800–2400 if only the `_18` files ship). Outside the bundled files, Moshier is used within the pinned SE build's `MOSHPLEPH_START…MOSHPLEPH_END` (about −3000 to +3000 CE), with `eph.moshierFallback`. Outside that range, `eph.outOfRange` blocks. The limits are read from the pinned build, never hard-coded, and shown in About.
- **Outer planets** (Uranus, Neptune, Pluto) are display-only, off ★, and never enter classical computations.

### 2.3 Ayanamsa

- **Definition:** `λ_sid = λ_trop,apparent − A_true`, where `A_true = A_mean + Δψ`.
- **Computation:** sidereal positions are computed **only** with `SEFLG_SIDEREAL`. If a tropical value must also be shown, the ayanamsa comes from `swe_get_ayanamsa_ex_ut` with the identical `iflag`.
  - Subtracting a mean ayanamsa from apparent positions is forbidden, because it is wrong by up to 17″.
  - A legacy "apparent − mean" convention may exist only as a named compatibility mode with a permanent diagnostic.
- **Lahiri ★** is pinned to `SE_SIDM_LAHIRI`.
  - Swiss Ephemeris defines it at t0 = JD 2435553.5 (1956-03-21 0h) with mean value 23.245524743° (23°14′43.889″) plus nutation 0.004658035°, so the **true** value there is 23.250182778° = **23°15′00.658″**.
  - Expected at J2000: mean ≈ 23.857°, true ≈ 23.853°.
  - Swiss variants (`LAHIRI_1940`, `LAHIRI_VP285`, `LAHIRI_ICRC`) are separate IDs.
- **v1 MUST ayanamsas (5):** Lahiri ★, True Chitra, Raman, Krishnamurti, Sri Yukteshwar. Their details:
  - True Chitra (Spica held at exactly 180° sidereal).
  - Raman (≈ Lahiri − 1°27′).
  - Krishnamurti (≈ Lahiri − 6′). `KRISHNAMURTI_VP291` is a separate ID.
  - Sri Yukteshwar (`SE_SIDM_YUKTESHWAR`).
  - SHOULD: Fagan-Bradley, True Revati, True Pushya, Usha-Shashi.
- **Consistency:** the same ayanamsa applies to planets, houses (`swe_houses_ex2` with the sidereal flag), special lagnas, transits and Varshaphal.
- **Recorded on every chart:** `{sidModeId, t0, ayanT0 (custom only), valueTrueDeg, valueMeanDeg}`. The UI shows the true value (the value effectively subtracted), labelled "true (incl. nutation)".
- **Dependence on ayanamsa:**
  - Invariant under the ayanamsa choice: tithi, karana, paksha (elongations).
  - Not invariant: yoga (a sum, so it carries 2·A), nakshatras, signs, vargas.

### 2.4 Grahas

**Computation.** `swe_calc_ut(jdUt, ipl, SWIEPH|SPEED|SIDEREAL[|TOPOCTR])` returns λ, β, distance, dλ/dt, dβ/dt and d(dist)/dt. A second call (equatorial, not sidereal) returns α and δ.

**Stored fields per body:** `q, lonDeg, latDeg, distAu, speedLonDegPerDay, speedLatDegPerDay, raDeg, declDeg, retro, station?, oob`.

**Nodes.**
- Mean node ★: speed is about −0.05295°/day and is always negative.
- True node: oscillates by up to about 1¾° around the mean and can briefly be stationary or direct. Store its actual speed, plus `conventionallyRetrograde: true`.
- **One node type is used in every module.**

**Ketu** is derived and never queried:

| Field | Ketu value |
|---|---|
| `q` | `qRa + 648e6` (mod Q) |
| λ | λ_Ra + 180° |
| β | −β_Ra |
| α | α_Ra + 180° |
| δ | −δ_Ra |
| longitude speed | equal to Rahu's |
| latitude speed | negated |
| distance | equal to Rahu's |

**Motion.**
- `retro = speed < 0`. The Sun and Moon are never retrograde.
- **Stationary** is decided per planet, never by one global threshold. ★ The instant lies within ±N days of a root-found station, with N = Me 1, Ve 2, Ma 3, Ju 5, Sa 7. Variant: `|speed| < k·meanMotion`.
- The 8-fold `motionClass` (Vakra, Anuvakra, Vikala, Mandatara, Manda, Sama, Chara, Atichara) is **deferred**: its threshold table is unsourced. v1 ships retrograde plus the per-planet stationary flag.
- Mean motions (°/day): Su 0.9856, Mo 13.1764, Ma 0.5240, Me 0.9856, Ju 0.0831, Ve 0.9856, Sa 0.0335.
- Stations are root-found on speed.

**Out of bounds:** `oob = |δ| > ε_true`.

### 2.5 Angles and special lagnas

**Ascendant and MC.**
- `swe_houses_ex2` with the sidereal flag. Keep Asc, MC and ARMC. Vertex and East Point are not used.
- INV: `Asc_sid == norm(Asc_trop − A_true)` within 0.01″.
- Polar latitudes (|φ| > 66.5°): flag quadrant flips and instability, and never crash.

**Time-based lagnas.** λ☉sr is the Sun's sidereal longitude at the sunrise of the Vedic day; Δt is the time since that sunrise.

| Lagna | Formula | Rate (with ★ mean ghati) |
|---|---|---|
| Bhava (BL) | `λ☉sr + 30°·Δt/(5 ghati)` | 1 sign per 120 min |
| Hora (HL) | `λ☉sr + 30°·Δt/(2.5 ghati)` | 1 sign per 60 min |
| Ghati (GL) | `λ☉sr + 30°·Δt/(1 ghati)` | 1 sign per 24 min |

- Ghati definition: ★ mean 24 min; variant (sunrise→sunrise)/60.
- Start point: ★ the Sun at sunrise. Other start rules are named variants.

**Other special lagnas.**
- **Sree Lagna:** `Asc + 360°·(elapsed fraction of the Moon's nakshatra)`.
- **Indu Lagna:** kalas Su 30, Mo 16, Ma 6, Me 8, Ju 10, Ve 12, Sa 1. `K = kala(9th lord from Lagna) + kala(9th lord from Moon)`, `r = K mod 12` (0 → 12), `IL = moonSign + r − 1`. Uses **single lordship**, so a node can never be chosen.
- **Varnada:**
  - ★ Rath's method: n1 is the count for Lagna (from Aries if odd, backward from Pisces if even), n2 the same for HL. Add them when parities match; otherwise subtract the smaller from the larger.
  - Normalize with `((x − 1) mod 12) + 1`, mapping 0 to 12.
  - Count the result from Aries (odd Lagna) or backward from Pisces (even Lagna).
  - Edge-case oracles: ORC-L3.
- **Pranapada:** COULD, with a rule ID.

### 2.6 Houses (bhava)

`Houses = { systemId, madhyaQ[12], sandhiQ[12], semantics: 'cusp-is-start' | 'cusp-is-middle', fallback? }`. `sandhi[i]` is the start of house i.

| System ID | Definition |
|---|---|
| `whole-sign` ★ | House n = sign `s(Asc) + n − 1`. Default for D1 and the **only** system for vargas. |
| `sripati` | Madhyas: Asc, MC, Desc, IC, with each quadrant trisected equally (= Swiss `'O'`). Sandhis are the midpoints between madhyas (= Swiss `'S'` cusps). |
| `equal-madhya` | `madhya_n = Asc + 30(n−1)`, sandhi = madhya ± 15°. |
| `equal-cusp` | `cusp_n = Asc + 30(n−1)`, cusp is the start of the house. |
| `placidus` | Swiss `'P'`, cusp is the start (used by KP). |

- **"Bhava Chalit" is a view**, not a system: it places planets by the selected bhava system and can be drawn as a chart in any slot (§5.4.4). The UI always names the underlying system ID.
- **Placement** uses the half-open interval `[sandhi_i, sandhi_{i+1})` with `fwd`.
- **Polar fallback:** only Placidus, Koch and Gauquelin fail inside the polar circles (threshold from the true obliquity). For those, fall back to Porphyry and raise `houses.polarFallback`. Other systems never use the fallback.

### 2.7 Nakshatras, padas, KP

- Vimshottari lord sequence starting at Ashwini: Ke Ve Su Mo Ma Ra Ju Sa Me, repeating.
- **Navamsa from pada:** `(4·nak + pada − 1) mod 12`.

| # | Nakshatra | Lord | Gana | Nadi | Yoni |
|---|---|---|---|---|---|
| 1 | Ashwini | Ke | Deva | Adi | Horse |
| 2 | Bharani | Ve | Manushya | Madhya | Elephant |
| 3 | Krittika | Su | Rakshasa | Antya | Sheep |
| 4 | Rohini | Mo | Manushya | Antya | Serpent |
| 5 | Mrigashira | Ma | Deva | Madhya | Serpent |
| 6 | Ardra | Ra | Manushya | Adi | Dog |
| 7 | Punarvasu | Ju | Deva | Adi | Cat |
| 8 | Pushya | Sa | Deva | Madhya | Sheep |
| 9 | Ashlesha | Me | Rakshasa | Antya | Cat |
| 10 | Magha | Ke | Rakshasa | Antya | Rat |
| 11 | P.Phalguni | Ve | Manushya | Madhya | Rat |
| 12 | U.Phalguni | Su | Manushya | Adi | Cow |
| 13 | Hasta | Mo | Deva | Adi | Buffalo |
| 14 | Chitra | Ma | Rakshasa | Madhya | Tiger |
| 15 | Swati | Ra | Deva | Antya | Buffalo |
| 16 | Vishakha | Ju | Rakshasa | Antya | Tiger |
| 17 | Anuradha | Sa | Deva | Madhya | Deer |
| 18 | Jyeshtha | Me | Rakshasa | Adi | Deer |
| 19 | Mula | Ke | Rakshasa | Adi | Dog |
| 20 | P.Ashadha | Ve | Manushya | Madhya | Monkey |
| 21 | U.Ashadha | Su | Manushya | Antya | Mongoose |
| 22 | Shravana | Mo | Deva | Antya | Monkey |
| 23 | Dhanishta | Ma | Rakshasa | Madhya | Lion |
| 24 | Shatabhisha | Ra | Rakshasa | Adi | Horse |
| 25 | P.Bhadrapada | Ju | Manushya | Adi | Lion |
| 26 | U.Bhadrapada | Sa | Manushya | Madhya | Cow |
| 27 | Revati | Me | Deva | Antya | Elephant |

- **28-nakshatra scheme** (`Nakshatra28Idx`) for Ashtottari, muhurta and Sarvatobhadra. Abhijit spans 276°40′00″–280°53′20″: the last quarter of Uttarashadha plus the first 1/15 of Shravana.
- **KP (deferred as one block).** None of the following ships in v1; it is recorded so that a later KP release starts from exact arithmetic. The KP ayanamsa remains available as an ayanamsa option.
  - Each nakshatra splits into 9 subs, with width = Y·400,000 mas, starting from the nakshatra lord. Sub-subs split the same way recursively.
  - The table has exactly **249** (sign, star, sub) rows: the 243 subs plus 6 split at sign boundaries. Sun-star subs split at 3°20′ (Krittika, U.Phalguni, U.Ashadha), Jupiter-star subs at 10° (Punarvasu, Vishakha, P.Bhadrapada). Mars stars are not split.
  - Significators (4-level), ruling planets and a KP preset come with the same release. Sub-lords computed under Lahiri with whole-sign houses would mislead KP users, so none are shown before then.

**Avakahada chakra** (SHOULD, VER-019). From the Moon's sign, nakshatra and pada: varna, vashya, yoni, gana, nadi, tattva, paya and the namakshara syllable, plus the ghatak table for the Moon sign. Each is a source-tagged data table; the namakshara (108 syllables) and ghatak tables are VERIFY. It is shown on the Overview "Birth particulars" card and in the natal report template when enabled.

### 2.8 Divisional charts (vargas)

Notation: `s` is the sign, `k = (r·N) div 108e6`, and all results are taken mod 12.

| D | Name | ★ Parashari rule | Formula |
|---|---|---|---|
| D1 | Rashi | identity | `s` |
| D2 | Hora | Odd sign: 0–15 Sun (Leo), 15–30 Moon (Cancer). Even sign: the reverse. | always Cn or Le |
| D3 | Drekkana | 1st, 5th, 9th from `s` | `s + 4k` |
| D4 | Chaturthamsha | 1st, 4th, 7th, 10th | `s + 3k` |
| D7 | Saptamsha | Odd: from `s`. Even: from the 7th. | odd `s+k`; even `s+6+k` |
| D9 | Navamsha | Movable from `s`, fixed from the 9th, dual from the 5th | `(q·9) div 108e6 mod 12` |
| D10 | Dashamsha | Odd: from `s`. Even: from the 9th. | odd `s+k`; even `s+8+k` |
| D12 | Dvadashamsha | from `s` | `s + k` |
| D16 | Shodashamsha | Movable from Ar, fixed from Le, dual from Sg | `{0,4,8}[s mod 3] + k` |
| D20 | Vimshamsha | Movable from Ar, fixed from Sg, dual from Le | `{0,8,4}[s mod 3] + k` |
| D24 | Chaturvimshamsha | Odd from Le, even from Cn | odd `4+k`; even `3+k` |
| D27 | Bhamsha | Fire Ar, earth Cn, air Li, water Cp | `(q·27) div 108e6 mod 12` |
| D30 | Trimshamsha | Odd: 0–5 Ar, 5–10 Aq, 10–18 Sg, 18–25 Ge, 25–30 Li. Even: 0–5 Ta, 5–12 Vi, 12–20 Pi, 20–25 Cp, 25–30 Sc. | table, on integer `r` |
| D40 | Khavedamsha | Odd from Ar, even from Li | odd `k`; even `6+k` |
| D45 | Akshavedamsha | Movable Ar, fixed Le, dual Sg | `{0,4,8}[s mod 3] + k` |
| D60 | Shashtyamsha | `k` from `s` | `s + k` |

- **Varga point:** `{sign, amshaIdx, amshaLonDeg}`, where `amshaLonDeg = 30·vargaSign + 30·(fraction elapsed within the amsha)`. D30 uses its unequal spans. INV: `floor(amshaLon/30) == vargaSign`.
- **Amsha degrees** are hidden by default in varga charts. They are shown only for equal-division schemes when the user turns them on.
- **Variants by ID:**
  - SHOULD: Parivritti D2 `(2s+k) mod 12`, Parivritti D3 `(3s+k) mod 12`, Somanatha, Jagannatha, Parivritti D30.
  - COULD: D5, D6, D8, D11 and D150, each with a source tag and never in the defaults.
- **D60 deity table** (60 names, odd-sign order reversed for even signs) and the drekkana nature table are VERIFY data (VER-015).

### 2.9 Dignity, relationships, natural and functional nature

**Exaltation and debilitation.** The deep points below give the sign-level status. Debilitation is exactly opposite exaltation.

| | Su | Mo | Ma | Me | Ju | Ve | Sa |
|---|---|---|---|---|---|---|---|
| Exaltation | Ar 10° | Ta 3° | Cp 28° | Vi 15° | Cn 5° | Pi 27° | Li 20° |
| Debilitation | Li 10° | Sc 3° | Cn 28° | Pi 15° | Cp 5° | Vi 27° | Ar 20° |

**Nodes** ★: Rahu exalted in Taurus and debilitated in Scorpio; Ketu exalted in Scorpio and debilitated in Taurus. Alternatives: Gemini/Sagittarius, or none.
- Node own sign and moolatrikona are profile tables, ★ **none**. Variants, each with a source tag: Ra own Aq / MT Ge and Ke own Sc / MT Sg.
- For the nodes `uchchaArcFromDeepDeg = null` and `partition = null` (no deep points are defined). Nodes are excluded from uchcha bala.

**D1 dignity uses the BPHS degree partition (★).**

| Planet | Partition |
|---|---|
| Su | Le 0–20 moolatrikona (MT), 20–30 own |
| Mo | Ta 0–3 exalted, 3–30 MT |
| Ma | Ar 0–12 MT, 12–30 own |
| Me | Vi 0–15 exalted, 15–20 MT, 20–30 own |
| Ju | Sg 0–10 MT, 10–30 own |
| Ve | Li 0–15 MT, 15–30 own |
| Sa | Aq 0–20 MT, 20–30 own |

- Elsewhere, exaltation and debilitation apply to the whole sign.
- Variants: Moon MT 4–20; whole-sign exaltation wins.
- Vargas use **sign-based** dignity: exaltation sign, MT sign, own sign, compound relation.

**The dignity fact is structured**, never one enum. This is the one normative shape (CAN-028):

`{ inExaltSign, inDebilSign, inMtSign, inOwnSign: boolean; partition: 'uccha' | 'mt' | 'own' | null; naisargika: 'friend'|'neutral'|'enemy'; tatkalika: 'friend'|'enemy'; compound: Rel5 | null; uchchaArcFromDeepDeg: number | null; ruleId }`, where `Rel5` is adhimitra, mitra, sama, shatru or adhishatru.

- The sign-level booleans state sign membership only.
- `partition` applies **only in D1**, and only to a planet in its exaltation, MT or own sign. It comes from the BPHS degree table above and is `null` elsewhere and in every varga.
  - Moon at Ta 15°: `inExaltSign` and `inMtSign` true, `partition = 'mt'`.
  - Mercury at Vi 25°: `inExaltSign`, `inMtSign` and `inOwnSign` true, `partition = 'own'`.
- **Display precedence** (exalted > MT > own > compound relation; debilitated overrides) lives only in `vm`/`format`. In D1 it reads `partition` first. In vargas it reads the sign-level booleans, so the Moon in Taurus in D9 displays as exalted.

**Natural relationships** (★ BPHS; deliberately asymmetric):

| Planet | Friends | Neutral | Enemies |
|---|---|---|---|
| Su | Mo Ma Ju | Me | Ve Sa |
| Mo | Su Me | Ma Ju Ve Sa | — |
| Ma | Su Mo Ju | Ve Sa | Me |
| Me | Su Ve | Ma Ju Sa | Mo |
| Ju | Su Mo Ma | Sa | Me Ve |
| Ve | Me Sa | Ma Ju | Su Mo |
| Sa | Me Ve | Ju | Su Mo Ma |

- Rahu and Ketu use a configurable table: ★ Rahu as Saturn, Ketu as Mars (VER-001).
- The table above is the normative data, guarded by a snapshot test. The BPHS derivation (lordships counted from the moolatrikona sign) is a documentation note only, because it does not reproduce the table for every graha (for example, the table gives the Moon no enemies).

**Temporal (tatkalika) relationships.**
- Friend if the other planet is in the 2nd, 3rd, 4th, 10th, 11th or 12th; otherwise enemy. This relation is symmetric.
- It is **always computed from D1 placements**, even when dignity is evaluated in a varga.

**Compound (panchadha) relationships:**

| Natural \ Temporal | Friend | Enemy |
|---|---|---|
| Friend | Adhimitra | Sama |
| Neutral | Mitra | Shatru |
| Enemy | Sama | Adhishatru |

**Natural benefic/malefic** is a derived, profile-driven fact. It is used by yogas, drik bala, argala and kartari.
- Ju and Ve are benefics. Su, Ma, Sa, Ra and Ke are malefics.
- Moon ★: benefic when `fwd(Su,Mo) < 180°` (Shukla paksha). Variants: elongation ≥ 72°, or the Krishna-ashtami-to-Shukla-ashtami rule.
- Mercury ★: benefic unless associated with a natural malefic. The association rule is explicit in the profile and shown in the profile chip:
  - `mercuryAssociation = { basis: 'same-sign' ★ | 'majority', countSun: true ★, countWaningMoon: true ★ (follows the active Moon rule), countNodes: true ★ }`.
  - Mercury shares the Sun's sign in roughly half of all charts, so `countSun` alone flips yogas, drik bala, argala, kartari and paksha bala for many charts. ORC-B1 covers Mercury with only the Sun in its sign under both values.

**Functional nature** (Laghu Parashari, per lagna):
- Trikona lords are benefic. Lords of the 3rd, 6th and 11th are malefic.
- Natural benefics that own kendras carry kendradhipati dosha.
- The 8th lord is malefic unless it is also the lagna lord. **The Sun and Moon are exempt from the 8th-lord blemish.**
- The 2nd and 12th lords take on the nature of their other house.
- Yogakarakas: Saturn for Ta/Li, Mars for Cn/Le, Venus for Cp/Aq.
- Marakas: lords of the 2nd and 7th.
- Badhaka: 11th lord for movable lagnas, 9th for fixed, 7th for dual.

**Sign attributes** (data):
- Odd signs are male.
- Shirshodaya: Ge Le Vi Li Sc Aq. Prishtodaya: Ar Ta Cn Sg Cp. Ubhayodaya: Pi.
- Bhava dig-bala classes are listed in §2.19.

### 2.10 Combustion, planetary war, sensitive zones

**Combustion.**
- Measured as `sep` in **sidereal ecliptic longitude** ★. Great-circle separation is a variant.
- ★ Surya Siddhanta orbs:

  | Mo | Ma | Me | Ju | Ve | Sa |
  |---|---|---|---|---|---|
  | 12° | 17° | 14° (12° when retrograde) | 11° | 10° (8° when retrograde) | 15° |

- The retrograde orb is chosen from the planet's motion **at the instant**.
- The Sun and the nodes are never combust.
- The Moon's state is computed with its 12° orb, but it is flagged `kind: 'lunar-asta'` so the UI labels it "near Amavasya" rather than "combust".
- Output: `{combust, sepMas, orbDeg, depth = 1 − sep/orb}`.

**Graha yuddha (planetary war).**
- Participants: Ma, Me, Ju, Ve, Sa only.
- Condition: `sep < 1°` in longitude, across sign boundaries ★.
- Winner ★: the more northern ecliptic latitude.
- Tie-break by brightness: COULD.
- Whether a combust planet can take part is a flag.
- Output: `{pair, winner, loser, criterion}`.

**Sensitive zones.**
- **Gandanta** ★ ±3°20′ around 0°, 120° and 240°. That is the last pada of Ashlesha, Jyeshtha and Revati, plus the first pada of Magha, Mula and Ashwini. Variants: ±48′ and ±1°.
- **Rashi sandhi** ★ `d < 1°` or `d ≥ 29°`.
- **Pushkara navamsha**:

  | Element | Navamsas |
  |---|---|
  | Fire | 7th, 9th |
  | Earth | 3rd, 5th |
  | Air | 6th, 8th |
  | Water | 1st, 3rd |

- **Pushkara bhaga** and **Mrityu bhaga** are VERIFY tables (VER-017), off by default.
- **64th navamsha / 22nd drekkana**: the D9 and D3 signs of `λ + 210°`, computed from **both** the Lagna and the Moon (4 points), with their lords.
- **Boundary-precision flag** is separate from the classical sandhi. Its threshold is `max(ayanamsa-variant spread ≈ 20″, body rate × birth-window half-width)`.

### 2.11 Aspects and argala

**Graha drishti** (sign-based) ★:
- Every graha aspects the 7th.
- Mars also aspects the 4th and 8th, Jupiter the 5th and 9th, Saturn the 3rd and 10th.
- Nodes follow the profile (★ none).
- Partial strengths (shown in the inspector only): 3rd/10th ¼, 4th/8th ¾, 5th/9th ½, 7th full. The specials listed above are full.
- Aspects are always counted by sign, never by chalit house.

**Sputa drishti** (virupas; feeds drik bala and bhava bala). With `x = fwd(from, to)`:

```
[0,30):0  [30,60):(x−30)/2  [60,90):x−45  [90,120):30+(120−x)/2
[120,150):150−x  [150,180):2(x−150)  [180,300):(300−x)/2  [300,360):0
```

- **Special aspects** are one rule ID with three named variants (VER-007, against BPHS and Raman):

  | Variant | Rule | Range |
  |---|---|---|
  | `additive` | The bonus is added to the general value: Saturn +45 on [60,90) ∪ [270,300); Jupiter +30 on [120,150) ∪ [240,270); Mars +15 on [90,120) ∪ [210,240). | Saturn 0..90 (it rises 60 → 90 on [60,90)); others 0..60 |
  | `full` | The value is 60 everywhere inside the planet's special ranges. | 0..60 |
  | `additive-capped` ★ | `min(60, general + bonus)`. Equal to `additive` everywhere except Saturn's [60,90), where it is 60. | 0..60 |

- The general curve is in [0, 60] and continuous at 30, 60, 90, 120, 150, 180 and 300°. Under `full` and `additive-capped` every planet's value is in [0, 60] for every x (INV-058).
- The sign-count variant and Raman's curves have separate rule IDs.

**Jaimini rashi drishti.**
- Movable signs aspect the fixed signs except the adjacent one.
- Fixed signs aspect the movable signs except the adjacent one.
- Dual signs aspect the other dual signs.
- Planets aspect through their sign.
- The relation is symmetric, with exactly 3 aspected signs per sign.

**Argala.**
- Planets in the 2nd, 4th and 11th from a point give argala. The 5th is a secondary argala.
- Malefics in the 3rd give vipareeta argala.
- Obstruction (virodha) comes from the 12th, 10th, 3rd, 9th and 11th respectively.
- Each side counts its planets; the stronger side wins, and ties are recorded.
- Ketu reverses the counting (variant flag).

### 2.12 Karakas

**Chara karakas** ★ 8-karaka scheme:
- Su through Sa plus Ra. The key is degrees within the sign; for Rahu the key is `30 − d`.
- Ketu is never included.
- Sort descending: AK AmK BK MK PiK PK GK DK.
- The 7-karaka variant drops Rahu: AK AmK BK MK PK GK DK.
- Ties are compared at full `q` precision. An exact tie sets `tie: true` and applies a named tie policy.
- **Karakamsha** is the sign of the AK in D9. "Karakamsha lagna (D1)" is that sign used as the lagna of the rashi chart. **Swamsha** is that sign used as the lagna of the navamsha chart. Some authors use the terms interchangeably, so the convention is a rule ID (★ `jaimini.karakamsha.rath-pvr`) and the UI names the chart it applies to.

**Sthira and naisargika karakas** are data tables.

### 2.13 Arudha padas

**Rule.**
- For a house sign H whose lord sits in sign L: `n = h(H, L)` and `A = L + n − 1`.
- If A is H itself or the 7th from H, take the 10th from A.

**Dual-lord cascade** (Sc, Aq). Each step is recorded as a rule ID.

| Step | Rule |
|---|---|
| 0 | Both lords in the sign: the pada falls in the 10th from the sign. |
| 1 | One lord in the sign: use the other. |
| 2 | Prefer the lord conjoined with more planets. |
| 3 | Prefer the exalted lord. |
| 4 | Prefer the lord conjoined with or rashi-aspected by Ju, Me or its dispositor. |
| 5 | Prefer by modality: dual > fixed > movable. |
| 6 | Prefer the higher degree. |
| 7 | Prefer the lord giving the farther pada. |

**Outputs.**
- A1 (AL) through A12 (UL). Write these as AL, A2…A11, UL; do not list A12 twice.
- Graha arudhas (SHOULD).

**ORC.**
- Lord in the 1st or 7th from H → pada in the 10th from H.
- Lord in the 4th or 10th → 4th.
- Lord in the 2nd → 3rd.
- Lord in the 3rd → 5th.

### 2.14 Upagrahas and special points

**Sun-based points.**

| Point | Formula |
|---|---|
| Dhuma | Su + 133°20′ |
| Vyatipata | 360° − Dhuma |
| Parivesha | Vyatipata + 180° |
| Indrachapa | 360° − Parivesha |
| Upaketu | Indrachapa + 16°40′ |

INV: Upaketu = Su − 30°, exactly in mas.

**Kalavelas.**
- The day (sunrise to sunset) is divided into 8 equal parts. Lords run in weekday order from the day lord, and **the 8th part has no lord**.
- The night is divided into 8 parts starting from the lord of the **5th weekday from the day lord**. For example, Sunday night starts with Jupiter.
- The bodies are Kala (Su), Paridhi (Mo), Mrityu (Ma), Ardhaprahara (Me), Yamaghantaka (Ju), Kodanda (Ve), Gulika/Mandi (Sa).
- Each body's longitude is the sidereal ascendant at a chosen instant of its segment.
- **Gulika and Mandi are separate points**, each with its own rule:
  - Gulika ★: start of Saturn's segment.
  - Mandi ★: middle of Saturn's segment.
  - Variant: Mandi from the Phaladeepika ghati table (VER-016): day 26, 22, 18, 14, 10, 6, 2 ghatis for Sun through Saturn, scaled to the actual day length, with a night offset table.

**Other points.**
- Bhrigu Bindu = `Ra + fwd(Ra, Mo)/2`.
- Yogi = `Su + Mo + 93°20′`. Avayogi = Yogi + 186°40′. Yogi and duplicate-Yogi planets are also given.
- Beeja sphuta = Su + Ve + Ju. Kshetra sphuta = Mo + Ma + Ju.

### 2.15 Sunrise and the Vedic day

`SunriseDef = { disc: 'upper'|'center'|'lower', refraction: bool, ignoreEclipticLat: bool, pressureHPa, tempC, useObserverAltitude: bool, polarFallback: 'none'|'lmt-06-18' }`.

**Presets.**
- **visible** ★: upper limb, refraction, 1013.25 hPa, 15 °C, ecliptic latitude included, observer altitude off. This puts the geometric altitude of the disc centre at −50′.
- **hindu**: disc centre, no refraction, ignore ecliptic latitude (`SE_BIT_HINDU_RISING`).
- The two differ by about 3.3 min ÷ (cos φ · cos δ): about 3.3 min at the equator and about 4–6 min at 40–50°.

**Rules.**
- **One definition** is used for vara, hora, kalavelas, kalams, special lagnas, ishta ghati, kala bala and panchanga. All its parameters are part of the L2 key.
- **Vedic day** = the latest sunrise ≤ t, up to the next sunrise. Search starting from t − 1.2 days.
- Noon and midnight are the Sun's apparent upper and lower transits. LMT 12:00/00:00 is a variant.
- **Polar day or night:** `DayFrame` returns `noEvent` with a reason and `sunrise.polar` is raised.
  - ★ Everything anchored to sunrise is then `unavailable` (reason `polar`): vara and hora, kalavelas (Gulika, Mandi) and kalams, the limbs **at sunrise**, ishtakala, special lagnas, and the kala-bala components that need sunrise (nathonnata, tribhaga, vara, hora).
  - The limbs **at birth** stay available, because they depend only on the instant.
  - The 06:00/18:00 LMT fallback is an explicit variant (`polarFallback: 'lmt-06-18'`) that flags every fact it affects.

### 2.16 Panchanga, hora, kalams, muhurta

Every element is computed **at birth** and **at the sunrise of the Vedic day (udaya)**, each labelled. Each has `startJdUt`/`endJdUt`, root-found on the wrapped angle to ≤ 1 s.

| Element | Definition | Count | Crossings per Vedic day | Intervals per Vedic day |
|---|---|---|---|---|
| Tithi | `e div 12°` + 1. Shukla 1–15 (15 = Purnima), Krishna 16–30 (30 = Amavasya). | 30 | 0–2 | 1–3 |
| Vara | weekday of the Vedic day | 7 | — | 1 |
| Nakshatra | Moon, sidereal | 27 | 0–2 | 1–3 |
| Yoga | `(qMo+qSu) mod Q div 48e6`, sidereal | 27 | 0–2 | 1–3 |
| Karana | `k = e div 6°`. k=0 Kimstughna; k=1..56 Bava…Vishti cycle `(k−1) mod 7`; 57 Shakuni; 58 Chatushpada; 59 Naga. | 60 | **1–3** | **2–4** |

For every limb, `intervals.length = crossings + 1`, and the intervals are contiguous and exactly cover `[sunrise, nextSunrise)` (INV-056). Each end time is a q-predicate boundary (R36).

**Calendar.**
- **Kshaya / adhika:** a tithi or nakshatra that contains no sunrise is kshaya; one that spans two sunrises is adhika.
- **Masa** ★ amanta, variant purnimanta. An amanta month is named by the sidereal sankranti that falls inside it:

  | Sun enters (inside the month) | Masa |
  |---|---|
  | Mesha | Chaitra |
  | Vrishabha | Vaishakha |
  | Mithuna | Jyeshtha |
  | Karka | Ashadha |
  | Simha | Shravana |
  | Kanya | Bhadrapada |
  | Tula | Ashvina |
  | Vrishchika | Kartika |
  | Dhanu | Margashirsha |
  | Makara | Pausha |
  | Kumbha | Magha |
  | Meena | Phalguna |

  - A month with **no** sankranti is **adhika** and takes the name of the following regular (nija) month (ORC-P5: 2023 has an Adhika Shravana).
  - A month with **two** sankrantis is **kshaya**. It is represented as `{idx: masa of the first sankranti, kshayaIdx: masa of the second}`, and the next month takes the next name. Kshaya naming is VERIFY (VER-018); such months are rare.
  - Purnimanta months end at the full moon, so each Krishna paksha carries the name of the following amanta month.
- **Samvatsara** (60-year cycle, Prabhava = index 0) enum:
  - ★ `south-lunisolar-chaitra`: the year starts at amanta Chaitra Shukla Pratipada. `idx = (shakaYear + 11) mod 60`, equivalently `(CE year at that start − 1987) mod 60` (ORC-P6: the year from Ugadi 2024 is Krodhi, idx 37).
  - `solar-mesha`: the year starts at Mesha sankranti. `idx = (CE year at that start − 1987) mod 60`.
  - `barhaspatya-mean-jupiter`: one samvatsara per mean-Jupiter sign. `idx = (floor(λ̄♃,cumulative / 30°) + c) mod 60`; the mean-motion model, epoch and `c` are VERIFY data (VER-018).
- **Ritu:** solar or lunar.
- **Ayana** is an enum, and its basis is always shown: ★ `sidereal-sankranti` (Makara/Karka sankranti, a calendrical convention and labelled as such) or `tropical-solstice` (astronomical, currently about 24 days earlier). Ayana bala uses declination and is unaffected.
- **Era years:** Shaka and Vikram samvat.
- **Sankranti** instants at 30k° sidereal.

**Hora.**
- Display ★: unequal day/12 and night/12, starting from the vara lord, then descending Chaldean order Sa→Ju→Ma→Su→Ve→Me→Mo.
- Kala bala ★: ahoratra/24 from sunrise.
- INV: the 25th hora lord is the next vara's lord, and the hora lord at the Vedic-day sunrise is the vara lord (INV-055).
- Clock-hour hora is not offered.

**Kalams.** 1-based segment of the 8-part day:

| | Sun | Mon | Tue | Wed | Thu | Fri | Sat |
|---|---|---|---|---|---|---|---|
| Rahu Kalam | 8 | 2 | 7 | 5 | 6 | 4 | 3 |
| Yamaganda | 5 | 4 | 3 | 2 | 1 | 7 | 6 |
| Gulika Kalam | 7 | 6 | 5 | 4 | 3 | 2 | 1 |

INV: Yamaganda is Jupiter's kalavela segment and Gulika Kalam is Saturn's.

**Muhurta** (SHOULD).
- 15 day and 15 night muhurtas. Abhijit is the 8th day muhurta; Brahma is the 14th night muhurta.
- **Durmuhurta** is keyed by **vara** to muhurta indices (VERIFY table, VER-013).
- **Varjyam** and **Amrita kala** are keyed by nakshatra, as ghati offsets scaled to that nakshatra's actual duration (VER-013).
- **Choghadiya:** 8 slots of 1/8 of the day or night. Steps are taken in the descending Chaldean (hora) order Sa → Ju → Ma → Su → Ve → Me → Mo, never in weekday order.
  - Day: start at the vara lord and step +1.
  - Night: start at the lord of the 5th weekday from the vara lord and step −2 (equivalently +5).
  - Slot 8 repeats slot 1.
  - Names by lord: Su Udvega, Ve Chara, Me Labha, Mo Amrita, Sa Kala, Ju Shubha, Ma Roga (ORC-P4).
- **Tara bala:** 9 taras.
- **Chandra bala:** transit Moon in the 1st, 3rd, 6th, 7th, 10th or 11th from the natal Moon.
- **Ghati** ★ is the mean 24 min, and ishta ghati uses the same definition.
- **Date-window filter** (SHOULD): over a date range at a place, list the intervals in which the chosen limbs (tithi, nakshatra, vara), tara bala and chandra bala for a chosen client, and the absence of Rahu kalam, Yamaganda and Gulika kalam all hold. It is a filter over computed intervals, not a muhurta finder, and it produces no score.

### 2.17 Dashas

**Child partition is a per-system strategy:**
- `proportional(weights, total)` for Vimshottari, Yogini, Ashtottari and Mudda.
- `equal(n, orderFn)` for Chara and Narayana.
- `sequence(tableId)` for Kalachakra.

**Vimshottari** (MUST).
- Years: Ke 7, Ve 20, Su 6, Mo 10, Ma 7, Ra 18, Ju 16, Sa 19, Me 17. Total 120.
- **Seed** ★: the Moon's sidereal nakshatra (`idx`, with elapsed fraction `f` from `q`). The lord is `seq[idx mod 9]`.
- **Start of the first MD:** `MD1.start = birth − f·Y[L]·yearDays`, so the balance at birth is `(1−f)·Y[L]`.
  - Sub-periods of MD1 are laid out from this **virtual start**. They are never compressed into the balance.
- **Children:** `start_i = P.start + (P.end − P.start)·C_i/T`, where `C_i` is the integer cumulative years before child i. The last child's end is set to `P.end` exactly.
  - Children start from the parent's lord and follow the cycle order.
- **Levels:** Maha, Antar, Pratyantar, Sookshma, Prana, Deha.
  - Canonical materialization: levels to **PD** over 120 years.
  - Deeper levels come from deterministic on-demand queries.
- **Year length:** from the profile (★ 365.25 d, VER-006). Options: 365.25, 365.256363, 365.258756 (Surya Siddhanta sidereal), 365.2425, 365.2422, 360, `calendar-year` and `sidereal-solar-return`.
  - `calendar-year`: whole elapsed years add civil years in the birth zone (a 29 Feb birth uses 28 Feb ★ in common years); the fractional remainder is scaled by the length of the following civil year.
  - `sidereal-solar-return`: each boundary is the instant when the Sun's sidereal longitude has advanced by `elapsedYears × 360°` from its natal value. Root-find it; never interpolate linearly.
  - Over 120 years, 360-day years drift by about 1.7 years.
- **Sensitivity:** see §2.26.

**Yogini** (MUST).

| Yogini | Planet | Years |
|---|---|---|
| Mangala | Mo | 1 |
| Pingala | Su | 2 |
| Dhanya | Ju | 3 |
| Bhramari | Ma | 4 |
| Bhadrika | Me | 5 |
| Ulka | Sa | 6 |
| Siddha | Ve | 7 |
| Sankata | Ra | 8 |

- Total 36. Start index: `r = (nak1 + 3) mod 8`, where 1 = Mangala and 0 = Sankata.
- The balance uses the same elapsed fraction as Vimshottari.

**Ashtottari** (SHOULD).
- Years: Su 6, Mo 15, Ma 8, Me 17, Sa 10, Ju 19, Ra 12, Ve 21. Total 108. Uses the 28-nakshatra scheme.
- Groups start from Ardra:

  | Lord | Nakshatras |
  |---|---|
  | Su | Ardra–Ashlesha (4) |
  | Mo | Magha–U.Phalguni (3) |
  | Ma | Hasta–Vishakha (4) |
  | Me | Anuradha–Mula (3) |
  | Sa | P.Ashadha, U.Ashadha, Abhijit, Shravana (4) |
  | Ju | Dhanishta–P.Bhadrapada (3) |
  | Ra | U.Bhadrapada–Bharani (4) |
  | Ve | Krittika–Mrigashira (3) |

- Balance ★: elapsed arc over the whole group span.
- Applicability is **reported**, never enforced; the dasha is still computable on request. Two traditional conditions, each a rule ID:
  - ★ `ashtottari.rahu-kendra-trikona`: Rahu in a kendra or trikona from the lagna lord, not in the lagna.
  - `ashtottari.paksha-daynight`: a day birth in Krishna paksha, or a night birth in Shukla paksha.
  - `ashtottari.either`: either condition holds.

**Chara** (SHOULD).
- ★ K.N. Rao method. Rath method is a variant.
- The sequence starts at the Lagna sign. It runs forward if the 9th sign is in {Ar, Ta, Ge, Li, Sc, Sg}, otherwise in reverse.
- Years for each sign: count to its lord (forward for savya signs, backward otherwise), minus 1. A lord in its own sign gives 12.
- Dual lords use the Jaimini cascade.
- Ranges: K.N. Rao 1..12; Rath ±1 for exalted or debilitated lords gives 0..13.
- Second cycle: `12 − first-cycle years`.
- Antardashas: 12 equal parts. The starting sign is a recorded variant.

**Narayana** SHOULD. Kalachakra, Mudda, Shoola, Sthira, Moola and Patyayini are COULD, behind the same strategy interface.

**Materialization horizon.** Every system is materialized from its virtual start to birth + ★ 120 years. Vimshottari covers one cycle to PD. Yogini (36-year cycle) runs about 3.3 cycles to AD. Chara and Narayana continue into further cycles as needed. Each period carries its `cycle`. Deeper levels are on-demand queries over the visible range.

**Unknown-time mode.**
- The window is the civil day 00:00–24:00 in the birth zone, not the Vedic day. Partial dates widen it to a month or a year.
- Vimshottari, Yogini and Ashtottari are reported as `indeterminate`. Each candidate start lord comes from one `Piecewise` segment of the seed (one nakshatra, or one Ashtottari group, touched by the Moon in the window), together with the date span it implies. The type has no hard cap.
  - In a civil-day window, Vimshottari and Yogini have 1–3 candidates, because the Moon moves up to about 15.4°/day, more than one 13°20′ nakshatra. Ashtottari has 1–2, because its groups span ≥ 40° (INV-057).
  - Month- or year-precision dates give `unavailable: 'too-many-segments'`.
- No period bars are drawn until the user picks a candidate.


### 2.18 Ashtakavarga

**Bindu table.** Contributors are listed down the side (Su through Sa, plus Lagna); each column is the planet whose BAV receives the bindus. Each cell lists the benefic places counted from the contributor's sign. Column totals are shown in the header row.

| BAV of → / from ↓ | Su (48) | Mo (49) | Ma (39) | Me (54) | Ju (56) | Ve (52) | Sa (39) |
|---|---|---|---|---|---|---|---|
| Su | 1,2,4,7,8,9,10,11 | 3,6,7,8,10,11 | 3,5,6,10,11 | 5,6,9,11,12 | 1,2,3,4,7,8,9,10,11 | 8,11,12 | 1,2,4,7,8,10,11 |
| Mo | 3,6,10,11 | 1,3,6,7,10,11 | 3,6,11 | 2,4,6,8,10,11 | 2,5,7,9,11 | 1,2,3,4,5,8,9,11,12 | 3,6,11 |
| Ma | 1,2,4,7,8,9,10,11 | 2,3,5,6,9,10,11 | 1,2,4,7,8,10,11 | 1,2,4,7,8,9,10,11 | 1,2,4,7,8,10,11 | 3,5,6,9,11,12 | 3,5,6,10,11,12 |
| Me | 3,5,6,9,10,11,12 | 1,3,4,5,7,8,10,11 | 3,5,6,11 | 1,3,5,6,9,10,11,12 | 1,2,4,5,6,9,10,11 | 3,5,6,9,11 | 6,8,9,10,11,12 |
| Ju | 5,6,9,11 | 1,4,7,8,10,11,12 | 6,10,11,12 | 6,8,11,12 | 1,2,3,4,7,8,10,11 | 5,8,9,10,11 | 5,6,11,12 |
| Ve | 6,7,12 | 3,4,5,7,9,10,11 | 6,8,11,12 | 1,2,3,4,5,8,9,11 | 2,5,6,9,10,11 | 1,2,3,4,5,8,9,10,11 | 6,11,12 |
| Sa | 1,2,4,7,8,9,10,11 | 3,5,6,11 | 1,4,7,8,9,10,11 | 1,2,4,7,8,9,10,11 | 3,5,6,12 | 3,4,5,8,9,10,11 | 3,5,6,11 |
| Lagna | 3,4,6,10,11,12 | 3,6,10,11 | 1,3,6,10,11 | 1,2,4,6,8,10,11 | 1,2,4,5,6,7,9,10,11 | 1,2,3,4,5,8,9,11 | 1,3,4,6,10,11 |

The column totals above (48/49/39/54/56/52/39 = 337) were checked against this table during synthesis.

**Outputs.**
- BAV: 7×12 values, 0..8.
- Prastara: contributor bit matrix.
- SAV = Σ of the **7 graha BAVs** = 337. Each graha BAV has 8 contributors (the 7 grahas and the Lagna), so the Lagna's bindus are already inside SAV: the Lagna row contributes exactly 45 of the 337. Dropping that row gives 292, which is the classic bug.
- A **Lagna-as-recipient** BAV is not computed in v1, because no sourced table is adopted. If one is added later (COULD, VER-021), it is never added to SAV.
- Kakshya: 8 parts of 3°45′ per sign, with lords in order Sa Ju Ma Su Ve Me Mo La.

**Reductions** (SHOULD).

1. **Trikona shodhana** over the groups {0,4,8}, {1,5,9}, {2,6,10}, {3,7,11}:
   - If any value is 0, nothing changes.
   - If all three are equal, all become 0.
   - Otherwise subtract the minimum from each.
   - This step is idempotent.
2. **Ekadhipatya shodhana**, applied **once** after trikona, to the same-lord pairs Ar/Sc, Ta/Li, Ge/Vi, Sg/Pi and Cp/Aq. Cn and Le are exempt. "Occupied" means occupied by one of the 7 grahas.

   | Case | Action |
   |---|---|
   | Either value is 0, or both signs are occupied | No change. |
   | Both unoccupied, values equal | Both become 0. |
   | Both unoccupied, values unequal | The larger becomes the smaller. |
   | One occupied, occupied value ≥ the other | The unoccupied value becomes 0. |
   | One occupied, occupied value < the other | ★ The unoccupied value becomes the occupied value. |

   This step is **not** idempotent and is never re-applied.
3. **Shodhya pinda** = rashi pinda + graha pinda.
   - Rashi multipliers: Ar 7, Ta 10, Ge 8, Cn 4, Le 10, Vi 5, Li 7, Sc 8, Sg 9, Cp 5, Aq 11, Pi 12.
   - Graha multipliers: Su 5, Mo 5, Ma 8, Me 5, Ju 10, Ve 7, Sa 5.

### 2.19 Shadbala and bhava bala

All values are in virupas. Every sub-component is stored separately.

| Component | ★ Rule |
|---|---|
| Uchcha | `sep(λ, debilitation point)/3`. Range 0–60. |
| Saptavargaja | Over D1, D2, D3, D7, D9, D12, D30, scored by the compound relationship to that varga's dispositor, with temporal relations **from D1**. ★ BPHS values: MT 45 (counted in D1 only, flag), own 30, adhimitra 20, mitra 15, sama 10, shatru 4, adhishatru 2. Variant (Raman): 45, 30, 22.5, 15, 7.5, 3.75, 1.875. |
| Ojayugma | In D1 and D9: Mo and Ve get 15 in an even sign; the others get 15 in an odd sign. Range 0–30. |
| Kendradi | Kendra 60, panapara 30, apoklima 15. ★ Whole-sign houses; variant Sripati. |
| Drekkana | 15 for a male planet (Su, Ma, Ju) in the 1st decanate, a neuter (Me, Sa) in the 2nd, or a female (Mo, Ve) in the 3rd. |
| Dig | `sep(λ, zero point)/3`. Zero points: Ju and Me at Desc; Su and Ma at IC; Sa at Asc; Mo and Ve at MC. |
| Nathonnata | Diurnal planets (Su, Ju, Ve): `2·|Δt from apparent midnight|` in ghatis, capped at 60. Nocturnal planets (Mo, Ma, Sa): 60 minus that. Me: always 60. |
| Paksha | `e = sep(Mo,Su)`. Benefics (Ju, Ve, benefic Me): `e/3`. Malefics (Su, Ma, Sa, malefic Me): `60 − e/3`. Moon: `e/3`, then ×2 (★ flag on, range 0–120). |
| Tribhaga | Day thirds: Me, then Su, then Sa get 60. Night thirds: Mo, then Ve, then Ma get 60. Ju always gets 60. |
| Abda / Masa / Vara / Hora | 15 / 30 / 45 / 60 to the respective lords. The ahargana counts **Vedic (sunrise) days** from an epoch given as a rule ID (★ `kali-ujjain`, VER-002). The hora is the kala-hora (ahoratra/24). |
| Ayana | `60·(24° + k·δ)/48°`. k = +1 for Su, Ma, Ju, Ve; −1 for Mo, Sa; Mercury uses `|δ|`. ★ True declination (classical kranti table is a variant). The Sun is not doubled ★ (doubling is a variant). |
| Yuddha | Difference of the pre-yuddha totals divided by the difference of disc diameters, added to the winner and subtracted from the loser. The diameter table is VERIFY (VER-004). Until it passes, ★ totals exclude yuddha bala and carry `partial:yuddha`. |
| Cheshta | Sun = its ayana bala. Moon = its **undoubled** paksha value (R32, VER-005). For Ma–Sa: cheshta kendra = `norm(sheeghrocca − (mean + true)/2)`, reduced to ≤180, divided by 3. For Ma, Ju and Sa, sheeghrocca is the mean Sun and "mean" is the planet's mean heliocentric longitude. For Me and Ve those two roles are swapped. ★ Modern mean elements of date, sidereal. Raman's worked example is the ORC (VER-003). The speed-class variant is a separate rule ID. |
| Naisargika | Su 60, Mo 51.43, Ve 42.86, Ju 34.29, Me 25.71, Ma 17.14, Sa 8.57. |
| Drik | `(Σ benefic sputa drishti − Σ malefic sputa drishti)/4`, using the active special-aspect variant (★ `additive-capped`, VER-007). Can be negative. |

**Totals and derived outputs.**
- Required minimum (virupas): Su **390**, Mo 360, Ma 300, Me 420, Ju 390, Ve 330, Sa 300. Output `ratio = total/required`.
- Ishta = √(Uchcha·Cheshta). Kashta = √((60−Uchcha)(60−Cheshta)).
- Component ranges are derived from the active flags; for example Moon paksha is 0–120 when doubling is on.
- **Unverified components (R34).** A component with an open VER row is still computed and stored, its key is added to `flags` as `unverified:<component>`, and the total renders with an "unverified component" marker. At release, a component that failed its VER row is excluded from ★ totals and flagged `partial:<component>`.

**Bhava bala** (SHOULD) = bhavadhipati (the house lord's shadbala) + bhava dig bala + bhava drishti bala + named adjustments.
- Bhava drishti is a rule ID: ★ `raman` (net sputa drishti on the madhya ÷ 4, except that the drishti of Jupiter and Mercury is added in full) or `quarter-all` (everything ÷ 4).
- Raman's occupation adjustments and day/night-birth adjustments are separate named components, each with a rule ID.
- All of these are VERIFY against Raman's worked example (VER-012).

| Sign class (on the madhya) | Signs | Strongest house |
|---|---|---|
| Nara | Ge, Vi, Li, Aq, first half of Sg | 1st |
| Jalachara | Cn, Pi, second half of Cp | 4th |
| Keeta | Sc | 7th |
| Chatushpada | Ar, Ta, Le, second half of Sg, first half of Cp | 10th |

Bhava dig bala = 10 × houses from the zero point, maximum 60.

### 2.20 Vimshopaka (SHOULD)

| Scheme | Weights (total 20) |
|---|---|
| Shadvarga | D1 6, D2 2, D3 4, D9 5, D12 2, D30 1 |
| Saptavarga | D1 5, D2 2, D3 3, D7 2.5, D9 4.5, D12 2, D30 1 |
| Dashavarga | D1 3, D60 5, and 1.5 each for D2, D3, D7, D9, D10, D12, D16, D30 |
| Shodashavarga | D1 3.5, D2 1, D3 1, D4 0.5, D7 0.5, D9 3, D10 0.5, D12 0.5, D16 2, D20 0.5, D24 0.5, D27 0.5, D30 1, D40 0.5, D45 0.5, D60 4 |

- Points per varga: own 20, adhimitra 18, mitra 15, sama 10, shatru 7, adhishatru 5. Variant: exaltation scores 20.
- Temporal relations come from D1.
- Score = `Σ weight·points/20`.

### 2.21 Avasthas

- **Baladi** (SHOULD): 6° bands in odd signs: Bala, Kumara, Yuva, Vriddha, Mrita. Reversed in even signs.
- **Jagradadi** (SHOULD): Jagrat (exalted or own sign), Swapna (friend's or neutral sign), Sushupti (enemy's or debilitation sign).
- **Deeptadi** (SHOULD; mapping VER-014).
- **Lajjitadi** and **Shayanadi** are deferred: the sources are parse-ambiguous.

### 2.22 Yogas: declarative predicate engine

**Output** (per yoga): `{id, catalog, present, applicable: boolean | 'undetermined', applicabilityReason?, minor, participants[], evidence[], cancellations[], modifiers[], source{text, ref}, ruleVariant}`. There is no prose and no numeric score. Modifiers are listed and never summed. `minor` yogas are excluded from the "yogas present" count.

**The predicate DSL must express:**
- in-house-from (ref)
- lord-of
- dignity (in a varga)
- conjunct
- aspects (graha or rashi)
- exchange
- count / at-least-N
- house occupied or empty, with exclusions
- hemmed between (kartari)
- degree and orb thresholds
- planet sets (benefics, malefics) resolved from the profile
- not / any / all

**Association** ★ is conjunction in one sign, mutual full aspect, or parivartana. One-way aspect is a variant.

**Core catalog** (`core@1`, classical only ★):

| Yoga | Condition |
|---|---|
| Pancha Mahapurusha | Ma, Me, Ju, Ve or Sa in own sign, MT or exaltation, and in a kendra from the Lagna ★. Variant: or from the Moon. |
| Gajakesari | Ju in a kendra from the Moon. |
| Budhaditya | Su and Me in the same sign. Tagged `minor`: it holds in about half of all charts. |
| Chandra-Mangala | Mo and Ma in the same sign. |
| Parashari Raja | A kendra lord associated with a trikona lord, the Lagna lord not paired with itself. A single planet owning both is reported separately as a Yogakaraka. |
| Dhana | Pairs from a data table among the lords of the 1st, 2nd, 5th, 9th and 11th. |
| Viparita Raja | Harsha, Sarala, Vimala. |
| Neecha-bhanga | Each condition a–f is reported separately: (a) dispositor in a kendra from Lagna or Moon; (b) lord of the exaltation sign in a kendra; (c) the planet exalted in the debilitation sign in a kendra; (d) the dispositor aspects it; (e) exalted in D9; (f) exchange with the dispositor. |
| Parivartana | Maha, Khala and Dainya. |
| Kemadruma | No graha in the 2nd or 12th from the Moon. **Sun and nodes excluded.** Cancellations listed. |
| Sunapha / Anapha / Durudhara | Grahas in the 2nd / 12th / both from the Moon, excluding the Sun and nodes. |
| Vesi / Vasi / Ubhayachari | Grahas in the 2nd / 12th / both from the Sun, excluding the Moon and nodes. |
| Adhi | ★ `adhi.all-benefics-in-6-7-8`: every natural benefic other than the Moon, as resolved by the active profile (so a malefic-associated Mercury is excluded), is in the 6th, 7th or 8th from the Moon. Variants: `adhi.each-house-occupied` (each of the 6th, 7th and 8th holds ≥ 1 natural benefic) and `adhi.any-two`. |
| Amala | Only benefics in the 10th from the Lagna or Moon. |
| Shakata | The Moon in the 6th, 8th or 12th from Jupiter, with its cancellation. |
| Nabhasa Sankhya | Count of distinct signs occupied by the 7 grahas (Vallaki 7 … Gola 1), always computed. `applicable` is `'undetermined'` (reason `nabhasa-catalog-incomplete`) until all 25 non-Sankhya Nabhasa predicates are evaluated; then it is false whenever another Nabhasa yoga applies (rule `nabhasa.sankhya.residual`, INV-039). |
| Nabhasa Ashraya | Rajju, Musala, Nala. The other 22 non-Sankhya Nabhasa yogas (Dala: Mala, Sarpa; the 20 Akriti yogas) are SHOULD. They may stay hidden from the list, but once present they feed the Sankhya residual. |

**Modern constructs** (Kalasarpa with its 12 types, Guru-Chandala) are tagged `modern` and excluded unless the profile's `include = classical+modern`. Kalasarpa ★ is degree-based; a graha exactly conjunct a node makes it "partial", with the margin reported.

**Near-miss** (SHOULD): a yoga with ≥2 primary conditions where all but one hold, and the failing one misses by a bounded margin (one sign, or within N° of an orb). A yoga whose only primary condition fails is never a near-miss.

Every shipped yoga has ≥1 positive and ≥1 negative fixture chart.

### 2.23 Transits (gochara) and timelines

**Inputs.** The engine receives `nowJdUt` and the observer place as **parameters**. It never reads a clock. The place is the tab's **cursor place** (§5.6): ★ the client's residence at that date, taken from the residence history, else the birth place.

**Search algorithm (MUST).**
1. Find stations as roots of `speedλ`, bracketing with a step shorter than the shortest direct or retrograde episode (true node ≤ 0.5 d).
2. This splits time into monotonic segments. In each segment, each boundary is crossed at most once and is solved by Brent's method to ≤ 1 s.
3. The Sun, the Moon and the mean nodes are monotonic, so the segment is the whole window.
4. Predict the next ingress from speed: about 3–5 evaluations per event.

**Reference frames.**
- Houses from the natal Moon ★ and from the Lagna, both shown.
- BAV and SAV of the transit sign, and its kakshya.

**Gochara favourable houses** (MUST; counted from the natal Moon; Phaladeepika ch. 26; VER-008). The output is a classification, "favourable house per table", never interpretation text.

| Planet | Favourable houses from the Moon |
|---|---|
| Su | 3, 6, 10, 11 |
| Mo | 1, 3, 6, 7, 10, 11 |
| Ma | 3, 6, 11 |
| Me | 2, 4, 6, 8, 10, 11 |
| Ju | 2, 5, 7, 9, 11 |
| Ve | 1, 2, 3, 4, 5, 8, 9, 11, 12 |
| Sa | 3, 6, 11 |
| Ra, Ke | ★ as Su: 3, 6, 10, 11 (Phaladeepika 26.2, tigmāṃśuvad bhoginau); both nodes as Sa: 3, 6, 11 is DISPUTED, no verse located (VER-008) |

**Vedha** (SHOULD; favourable house → obstructing house, counted from the Moon):

| Planet | Pairs |
|---|---|
| Su | 3→9, 6→12, 10→4, 11→5 |
| Mo | 1→5, 3→9, 6→12, 7→2, 10→4, 11→8 |
| Ma, Sa | 3→12, 6→9, 11→5 |
| Ju | 2→12, 5→4, 7→3, 9→10, 11→8 |
| Me | 2→5, 4→3, 6→9, 8→1, 10→8, 11→12 |
| Ve | 1→8, 2→7, 3→1, 4→10, 5→9, 8→5, 9→11, 12→6, 11→3 |

There is no vedha between Su and Sa, or between Mo and Me. The table is checked against Phaladeepika ch. 26 in a fixture.
- Nodes: ★ **no vedha**, because the classical table lists seven grahas. Variant `vedha.nodes` included: each node takes the vedha pairs and exemptions of its gochara row (the Sun's 3→9, 6→12, 10→4, 11→5 by default; Saturn's 3→12, 6→9, 11→5 under the DISPUTED as-Sa row), source-tagged (VER-020).

**Sade Sati** ★ is sign-based: Saturn in the 12th, 1st or 2nd from the natal Moon.
- Output **every raw interval**, including retrograde re-entries, plus the merged span and its rising, peak and setting phases.
- A degree-window variant is available.
- Also reported:
  - Ashtama Shani (8th).
  - Kantaka Shani (4th, 7th, 10th; ★ counted from the Moon, variant from the Lagna).
  - Dhaiya (4th and 8th).
- **Tara bala**, **Chandra bala** and **double transit** (Jupiter and Saturn) are SHOULD.

**Eclipses and returns** (SHOULD; used by the ledger and the Today alerts).
- Eclipses come from `swe_sol_eclipse_when_glob` and `swe_lun_eclipse_when`. Local visibility at the cursor place (`swe_sol_eclipse_when_loc`, `swe_lun_eclipse_when_loc`) is a separate flag; ★ global events are listed.
- An eclipse is "near a natal point" when its sidereal longitude (the Sun's for a solar eclipse, the Moon's for a lunar one) is within ★ 3° of natal As, Su or Mo, or falls in the natal Moon's nakshatra. Both thresholds are settings.
- Returns ★: Jupiter and Saturn entering their natal signs, and the sidereal solar return (§2.24). Other bodies are settings.

### 2.24 Varshaphal (SHOULD, minimal)

- **Varsha Pravesha:** the root of `λ☉sid(t) − λ☉sid,natal` (wrapped), bracketed in `jdNatal + n·365.256363 ± 3 d` and computed at the residence for that year. No civil-calendar arithmetic is used, so Feb-29 and Julian-calendar births need no special case. INV: consecutive returns are 365.25636 d apart within 30 min (EMB wobble and perturbations).
- **Muntha:** natal Lagna sign + completed years.
- **Year lord:** chosen from the panchadhikaris.
- **Tajika aspects:**
  - Friendly: 3/11, 5/9. Inimical: 1/7, 4/10. None: 2/12, 6/8.
  - Deeptamsha orbs: Su 15, Mo 12, Ma 8, Me 7, Ju 9, Ve 7, Sa 9. The combined orb is the mean of the two planets' orbs.
- **Punya saham:**
  - Day: Mo − Su + Asc. Night: Su − Mo + Asc.
  - Add 30° if the Asc is not on the arc from the subtracted point to the added point.
- **Deferred:** the other sahams, Tajika yogas, and Mudda and Patyayini dashas.

### 2.25 Compatibility

**Rules.**
- Inputs: both partners' Moon sign and nakshatra.
- Both charts must agree on the profile **slices** the koota computation reads (ayanamsa, node type, nakshatra scheme, koota tables, Kuja region), compared with the INV-050 slice machinery. Otherwise `kuta.profileMismatch` names the differing slices. Whole-hash equality is not required.
- Bride and groom roles are explicit.

**Ashtakoota** (SHOULD in v1):

| Koota | Max | Rule |
|---|---|---|
| Varna | 1 | Water signs Brahmin, fire Kshatriya, earth Vaishya, air Shudra. Scores 1 if the groom's varna ≥ the bride's. |
| Vashya | 2 | Class table (VER-011; directional). |
| Tara | 3 | Count from bride to groom and from groom to bride, inclusive, mod 9. Remainder ∈ {3, 5, 7} scores 0, otherwise 1.5. Sum both directions, so the score is symmetric and ∈ {0, 1.5, 3}. |
| Yoni | 4 | Same yoni 4. Sworn enemies 0: Horse–Buffalo, Elephant–Lion, Sheep–Monkey, Serpent–Mongoose, Dog–Deer, Cat–Rat, Cow–Tiger. Others from a 14×14 table (VER-011). |
| Graha Maitri | 5 | Uses **only** the naisargika table of §2.9 between the two Moon-sign lords, read in both directions (never compound or temporal relations). Same lord 5. Otherwise, by the pair of directional relations: both friend 5; friend + neutral 4; both neutral 3; friend + enemy 1; neutral + enemy 0.5; both enemy 0. |
| Gana | 6 | Table (VER-011; directional). |
| Bhakoot | 7 | 1/1, 7/7, 3/11, 4/10 score 7. 2/12, 5/9, 6/8 score 0. Named cancellations, each a rule ID with a source (VER-011). |
| Nadi | 8 | Same nadi 0, otherwise 8. Named exceptions, each a rule ID with a source (VER-011). |

- Doshas and cancellations are listed separately and are never folded into the total.
- The pass threshold is labelled as a convention.
- The 36-point total becomes a default output only after the Vashya, Yoni and Gana tables and the Nadi and Bhakoot exception lists pass VER-011. Until then it renders as partial.

**Kuja dosha** is a natal, single-chart fact (MUST; §2.25a below). Compatibility reuses it for both partners.

**2.25a Kuja dosha (natal, MUST).** Mars in the region's house set (★ North {1,4,7,8,12}; South {1,2,4,7,8,12}; R11), counted from the Lagna, the Moon and Venus and reported per reference point. Each named cancellation is a rule ID with its source and outcome (VER-010). It appears on the Overview flags line.

**Deferred:** South 10-porutham and Papasamya (until named tables exist).

### 2.26 Birth-time sensitivity and rectification

**Stability windows** `[t−, t+]` are computed by root-finding over a ±6 h horizon.
- Eager: D1, D9 and D10 Lagna signs; Moon nakshatra and pada; vara.
- Lazy, for facts on screen: other varga lagnas, bhava placements, Gulika sign, HL and GL, and graha signs in vargas.
- `null` means stable beyond the horizon.

**Margins.** Every classified longitude reports its distance to the nearest boundary.

**Dasha boundary shift** for a Δt shift in birth time:

`shiftDays(Δt) = Δt − (Δλ_Moon(Δt) / 13°20′)·Y(seed lord)·yearDays`

- The seed lord is the nakshatra lord at birth, never the current MD lord.
- Report the shift per dasha system. Example: a Venus seed with the Moon moving 33″/min gives about 5 d per minute.

**Resolution honesty.** A dasha level (or a D40/D45/D60 placement) whose span is shorter than the uncertainty band is greyed out and marked "below resolution".

**Uncertainty sweep.** Given `uncertaintySec`, list the alternative outcomes for each discrete fact. This drives the rectification lab. Uncertainty is joined in L4 and is not part of the L1–L3 keys.

**Solve from a patrika** (SHOULD). Given a date and place plus one of {Lagna degree, Vimshottari balance at birth (for example "Venus 12y 3m 4d" at a stated year length), ishtakala}, root-find every candidate instant in that date's window. Each candidate is listed with the facts it implies, and the user picks one. Many clients bring only a handwritten kundali.

**Match external software** (SHOULD). Given a dasha date or Lagna degree the client was told elsewhere, list the combinations of year length, ayanamsa and node type that reproduce it within a stated tolerance. It changes no profile; applying one goes through the normal profile flow.

### 2.27 Scope tiers

| Tier | Contents |
|---|---|
| **v1 MUST** (milestones per §10) | Time resolution (including the India city-time choice); frame; 5 ayanamsas (Lahiri, True Chitra, Raman, Krishnamurti, Sri Yukteshwar); grahas; angles; whole-sign + Sripati + equal houses and the Bhava Chalit chart; nakshatras; D1–D60 Parashari; structured dignity; combustion; yuddha; graha, rashi and sputa drishti; chara karakas; arudhas; Sun-based upagrahas and Gulika/Mandi; sunrise; panchanga (birth + udaya, end times, kalams); Vimshottari (PD canonical, 6 levels on demand) and Yogini; AV (BAV/SAV/prastara); Shadbala; core yogas; natal Kuja dosha; transits (ingress, station, Sade Sati, gochara table); sensitivity; unknown-time mode. |
| **v1 SHOULD** | LAT and ishtakala input; special lagnas; Ashtottari; Chara; Narayana; AV reductions and pinda; Bhava bala; Vimshopaka; Baladi, Jagradadi and Deeptadi; masa, samvatsara, choghadiya and muhurta windows; the muhurta date-window filter; vedha, tara and chandra bala; eclipses and returns; Varshaphal (minimal); Ashtakoota; Avakahada chakra; the full Nabhasa catalog; patrika solve; the match-external helper; East Indian style; the derived-facts index. |
| **Deferred** | The whole KP block (sub-lords, significators, preset); 8-fold motionClass; Hindu-calendar-date input; Kalachakra, Mudda, Shoola, Sthira; Tajika yogas and full sahams; South poruthams; D5/D6/D8/D11/D150; Sarvatobhadra; muhurta finder; Lajjitadi and Shayanadi; Lagna-as-recipient BAV; JPL ephemeris. |

### 2.28 Default profile "Parashari-Lahiri v1" (every value shown in the UI)

| Parameter | ★ Value |
|---|---|
| Zodiac / ayanamsa | Sidereal / Lahiri `SE_SIDM_LAHIRI`, true (incl. nutation), applied via `SEFLG_SIDEREAL` |
| Positions | Apparent, geocentric. Topocentric off. |
| Nodes | Mean |
| Outer planets | Off |
| Houses | Whole-sign (D1 and vargas). Bhava view: Sripati. Polar fallback: Porphyry (Placidus only). |
| Sunrise | visible (upper limb, refraction, 1013.25 hPa, 15 °C) |
| Polar sunrise fallback | none |
| Ghati | Mean 24 min |
| Hora | Display unequal. Kala bala ahoratra/24. No clock-hour hora. |
| Vargas | Parashari for all |
| Dignity | BPHS degree partition in D1 only; vargas sign-based. Rahu exalted in Ta, Ketu in Sc; node own/MT none. Nodes' natural relations: Ra as Sa, Ke as Ma (VER-001). |
| Natural benefics | Ju, Ve. Moon by Shukla paksha. Mercury unless in the same sign as a malefic, with `countSun`, `countWaningMoon` and `countNodes` all on. |
| Combustion | Surya Siddhanta orbs, longitude difference, retrograde orbs for Me and Ve. Moon labelled lunar-asta. |
| Yuddha | 1° in longitude, across signs, winner by northern latitude |
| Aspects | Graha drishti sign-based. Node aspects none. Sputa per BPHS, specials `additive-capped` (VER-007). |
| Chara karakas | 8 (Rahu `30 − d`). Tie policy: flag and compare at mas precision. |
| Jaimini | Dual lords on (Jaimini modules only). Arudha exceptions on. Karakamsha/Swamsha per `jaimini.karakamsha.rath-pvr`. |
| Gulika / Mandi | Start / middle of Saturn's segment |
| Special lagnas | Start from the Sun at sunrise |
| Vimshottari | Moon seed, year 365.25 d (VER-006), canonical depth PD, horizon birth + 120 years |
| Yogini / Ashtottari | 365.25 d / applicability `ashtottari.rahu-kendra-trikona` reported, group balance |
| Chara | K.N. Rao |
| Shadbala | BPHS Saptavargaja values. MT in D1 only. Kendradi whole-sign. Moon paksha ×2. Moon cheshta undoubled (VER-005). Kranti = true declination. Ahargana `kali-ujjain` (VER-002). Yuddha bala per VER-004. |
| Bhava bala | Bhava drishti `raman` (VER-012) |
| Ashtakavarga | Parashari tables. Ekadhipatya: smaller occupied value is copied to the unoccupied sign. |
| Yogas | `core@1`, classical only. Adhi `all-benefics-in-6-7-8`. Budhaditya minor. |
| Panchanga | Amanta. Samvatsara `south-lunisolar-chaitra`. Ayana `sidereal-sankranti`, labelled as calendrical. |
| Compatibility | North Ashtakoota (the total is a default output once VER-011 passes). Kuja {1,4,7,8,12} from La, Mo and Ve (VER-010). |
| Transits | Houses from the Moon and the Lagna. Gochara table, nodes as Su (Phaladeepika 26.2; as Sa DISPUTED, VER-008). Vedha without nodes. Sade Sati sign-based. Kantaka from the Moon. Eclipse orb 3°. |
| Time | Pinned tzdb with backzone. India city-time choice required in its regions (VER-009). Unknown-time anchor: local noon; window: the civil day in the birth zone. |
| Date display | Natal tables in the birth zone. Cursor-dependent facts at the cursor place (★ the residence at the cursor date, else the birth place), in its zone. Home/Today at the home place. |

---

## 3. Correctness invariants and test oracles

### 3.1 Invariants (machine-checkable)

`[P]` marks invariants that must have a property-based test. `[P·E]` marks the subset that calls the ephemeris (root-finding, sunrise, houses, positions). Tiering (§3.3): pure integer and table properties run ≥ 10k cases per PR; `[P·E]` properties run about 300 cases per PR with a fixed seed and shrinking, and ≥ 10k cases nightly. The seed of any failure is saved as a regression fixture. Cases cover instants from 1200 to 3000 CE, latitudes within ±66°, and every shipped preset.

| ID | Invariant |
|---|---|
| INV-001 [P] | `norm(x)` ∈ [0,360) for every finite x, including −0, 360, 720, −1e-15 and 359.99999999999994. |
| INV-002 [P] | `q` is an integer in [0, 1,296,000,000). sign ∈ 0..11, nak ∈ 0..26, pada ∈ 1..4, tithiIdx ∈ 0..29, karanaHalf ∈ 0..59, yoga ∈ 0..26. This holds for λ = 359.9999999999° and λ = 0, and at `q = Q − 1` for every derived index, including yoga with `qMo = qSu = Q − 1` (no int32 overflow). |
| INV-003 [P] | DMS formatted from `q` never shows 30°, 60′ or 60″. The sign, nakshatra and pada shown always equal the classified ones. |
| INV-004 [P] | Every N-part equal varga is constant on each integer interval `[k·108e6/N, (k+1)·108e6/N)` within a sign. |
| INV-005 [P] | D9 three ways agree: `(q·9) div 108e6 mod 12` = the movable/fixed/dual rule = `(4·nak + pada − 1) mod 12`. D27 continuous = the element rule. |
| INV-006 [P] | D2 ∈ {Cn, Le}. D30 ∉ {Cn, Le}. Even-sign D30 mirrors odd-sign D30 exactly on integer `r`: `D30even(r) = mapLords(D30odd(30° − r − 1 mas))`, with Ar↔Sc, Aq↔Cp, Sg↔Pi, Ge↔Vi, Li↔Ta. Equivalently, the even boundaries {0, 5, 12, 20, 25} are 30 minus the odd boundaries {30, 25, 18, 10, 5}. |
| INV-007 [P] | Vargottama (D1 = D9) occurs only in the 1st navamsa of movable signs, the 5th of fixed signs and the 9th of dual signs. |
| INV-008 [P] | `floor(amshaLonDeg/30) == vargaSign` for every scheme and point. |
| INV-009 | (Deferred with KP.) The KP table has 249 rows. Splits occur exactly in Krittika, Punarvasu, U.Phalguni, Vishakha, U.Ashadha and P.Bhadrapada. Sub-sub boundaries tile each sub exactly (scaled-integer comparison). |
| INV-010 | Nakshatra attributes: 9 of each gana. 9 of each nadi, following the period-6 pattern A-M-An-An-M-A. Every yoni appears twice except Mongoose. |
| INV-011 [P] | Non-gap civil time → jdUt → civil time round-trips within 1 ms. |
| INV-012 | A DST gap never resolves without a block diagnostic or an explicit policy. A DST overlap always stores its fold. |
| INV-013 | Zone-derived \|offset\| < 16 h. The resolved offset equals the tzdb rule segment for that instant. `Etc/GMT+5` resolves to UTC−5. |
| INV-014 [P·E] | `λ_sid(SEFLG_SIDEREAL) == norm(λ_trop − A_true)` within 0.01″ for every body. `Asc_sid == norm(Asc_trop − A_true)` within 0.01″. |
| INV-015 [P·E] | Tithi, karana and paksha are identical for the same instant under every ayanamsa mode. |
| INV-016 | Mean ayanamsa (Lahiri) increases monotonically over 1800–2200. True Lahiri at JD 2435553.5 = 23.250183° ± 0.0003° (23°15′00.658″). |
| INV-017 [P·E] | `qKe == (qRa + 648e6) mod Q` exactly. β, δ and latitude speed of Ke are negated from Ra. RA(Ke) = RA(Ra) + 180°. |
| INV-018 [P·E] | Mean-node speed < 0. The Sun and Moon are never retrograde. sep(Me,Su) ≤ 28.5°. sep(Ve,Su) ≤ 47.9°. Sun speed ∈ [0.953, 1.020] °/d. Moon speed ∈ [11.7, 15.5] °/d. |
| INV-019 [P·E] | `fwd(MC, Asc)` ∈ (0°, 180°) for \|φ\| < 66°. The sidereal Asc increases monotonically across a sidereal day, apart from flagged polar cases. |
| INV-020 [P·E] | BL = HL = GL = λ☉sr when Δt = 0. |
| INV-021 [P·E] | Sripati: `sandhi_n == midpoint(madhya_{n−1}, madhya_n)`. The 12 bhava arcs sum to 360°. Each body lies in exactly one bhava. |
| INV-022 | Natural friendship is asymmetric (Mo→Me friend, Me→Mo enemy). Temporal friendship is symmetric. Temporal relations used in any varga computation come from D1 placements. |
| INV-023 [P] | Jaimini rashi drishti is symmetric, with exactly 3 aspected signs per sign. |
| INV-024 [P] | After exceptions, every arudha A satisfies A ≠ H and A ≠ H+6. |
| INV-025 [P] | Chara karakas form a permutation of the eligible grahas. AK has the maximum key. Rahu's key is `30 − d`. Ketu never appears. |
| INV-026 [P] | Upaketu == `(qSu − 108e6) mod Q` exactly. |
| INV-027 [P·E] | Exactly one Saturn kalavela segment exists per day half. The 8th day part has no lord. The Yamaganda segment equals Jupiter's day segment. The Gulika Kalam segment equals Saturn's. |
| INV-028 [P·E] | sunrise < sunset < next sunrise. Day length + night length = sunrise-to-sunrise length. |
| INV-029 [P·E] | Under both the unequal and the ahoratra/24 hora definitions, the 25th hora lord is the next vara's lord. |
| INV-030 | At the Swiss Ephemeris new moon, tithi 30 → 1 and karana 59 → 0, within 1 s. |
| INV-031 [P·E] | Tithi duration ∈ [19.5 h, 26.9 h]. Nakshatra duration ∈ [0.86, 1.14] d. Each Vedic day has 0–2 tithi, nakshatra and yoga crossings and 1–3 karana ends. 30 consecutive tithis sum to a value in [29.25, 29.85] d, or within bounds derived by an ephemeris scan over the tested range and pinned as data. |
| INV-032 [P] | Vimshottari: 9 MDs total exactly 120 years. Children are contiguous, the last child's end is bit-identical to its parent's end, and the first child's lord is the parent's lord. Exactly one chain is active at any instant. Birth lies in MD1, whose lord is the lord of the Moon's nakshatra. MD1 sub-periods are laid out from the virtual start. |
| INV-033 [P] | Totals: Yogini 36, Ashtottari 108. Ashtottari group spans sum to 360°. For Yogini and Ashtottari, as for Vimshottari: children are contiguous, the last child's end is bit-identical to the parent's, and the first child's lord is the parent's lord. Yogini MD1 index = `(nak1 + 3) mod 8`. Each Chara cycle has 12 distinct signs, and each MD lies in the variant's range. |
| INV-034 [P] | BAV totals Su 48, Mo 49, Ma 39, Me 54, Ju 56, Ve 52, Sa 39. SAV = Σ of the 7 graha BAVs = 337 for every chart. The Lagna-contributor share of SAV is exactly 45, and SAV recomputed without the Lagna row is 292 (guards against the classic bug). |
| INV-035 [P] | Moving one contributor by k signs rotates exactly its contribution row by k. |
| INV-036 [P] | Trikona shodhana is idempotent. Ekadhipatya shodhana is applied exactly once, after trikona. All reductions are non-increasing and ≥ 0. Cn and Le are untouched by ekadhipatya. |
| INV-037 [P·E] | Each shadbala component is within its flag-dependent range. Naisargika values are constants. Dig = 60 at the maximum point. Uchcha = 60 at deep exaltation and 0 at deep debilitation. |
| INV-038 | Every Vimshopaka scheme's weights sum to exactly 20. Scores ∈ [0, 20]. |
| INV-039 [P] | Exactly one Sankhya count is computed. Quantified over the full Nabhasa set (3 Ashraya, 2 Dala, 20 Akriti): while any of the 25 non-Sankhya predicates is unimplemented, `applicable == 'undetermined'`; once all are implemented, `applicable` is false exactly when another Nabhasa yoga applies. |
| INV-040 [P] | Kuta maxima sum to 36. Each score ∈ [0, max]. Scores are symmetric under swapping partners, except for the directional kootas (Varna, Vashya, Gana, and Bhakoot cancellation when it is lord-directional). Tara is symmetric and ∈ {0, 1.5, 3}. |
| INV-041 | Consecutive Varsha Pravesha instants are 365.25636 d apart within 30 min. |
| INV-042 [P·E] | Transit roots are accurate to ≤ 1 s before refinement and are then q-predicate boundaries (INV-059). Each monotonic segment has ≤ 1 crossing of a given boundary. Over a window, the parity of the total crossing count equals `[side(windowStart) ≠ side(windowEnd)]`. Fixtures cover a 3-crossing retrograde loop and a window that cuts a loop for 2 crossings. |
| INV-043 | Determinism: canonical JSON, continuous values included, is **bit-identical** across runs and across runtimes (Node, worker, packaged app) for the same WASM build. All transcendental math in L2/L3 runs inside the same WASM binary or a pinned JS math library; `Math.sin`, `Math.atan2` and the other transcendental `Math` functions are banned in `time/`, `jyotish-core/` and `jyotish/`. |
| INV-044 | For every fact key in the golden corpus, `explain(key).value` is strictly equal (`===`) to the document value. |
| INV-045 | For golden charts, the text of every `[data-src]` element equals `Formatter(resolve(path))`. |
| INV-046 | Interleaving two chart requests with different sid modes and topo settings yields results identical to isolated runs. |
| INV-047 | Requesting SWIEPH outside the bundled files sets `ephemerisSource = MOSHIER` and raises `eph.moshierFallback`. |
| INV-048 | Editing label, notes, verbatim or accuracy leaves the compute key unchanged. Editing date, time, place or the time reference changes it. |
| INV-049 | Every migrated fixture recomputes to its golden output. |
| INV-050 | For every expensive node with a declared slice (transits, sensitivity, varshaphal, panchanga end-times), the profile fields actually read are a subset of the declared slice. |
| INV-051 | At Hindu-definition sunrise, Asc == λ☉ within root tolerance. At apparent noon, MC == λ☉ within ~1″. |
| INV-052 [P] | `karanaHalf div 2 == tithiIdx`. Paksha is Shukla iff `tithiIdx < 15`. |
| INV-053 [P·E] | Each synodic month (new moon to new moon) contains exactly one each of Kimstughna, Shakuni, Chatushpada and Naga, and Vishti exactly 8 times. At the Swiss Ephemeris full moon, tithi 15 → 16 within 1 s (the full-moon instant starts tithi 16). |
| INV-054 [P·E] | For non-polar dates: visible sunrise < hindu sunrise, and visible sunset > hindu sunset. |
| INV-055 [P·E] | The hora lord at the Vedic-day sunrise is the vara lord. The Vedic vara ∈ {civilWeekday, civilWeekday − 1}, and it is civilWeekday − 1 iff local midnight ≤ birth < sunrise. |
| INV-056 [P·E] | For each panchanga limb, `intervals.length = crossings + 1` (tithi, nakshatra, yoga ≤ 3; karana ≤ 4), the intervals are contiguous, and they exactly cover `[sunrise, nextSunrise)`. |
| INV-057 [P·E] | In unknown-time mode, the candidate count equals the number of seed segments the Moon touches in the window: ≤ 3 for Vimshottari and Yogini and ≤ 2 for Ashtottari in any window ≤ 24 h. |
| INV-058 [P] | The general sputa drishti curve is in [0, 60] and continuous at 30, 60, 90, 120, 150, 180 and 300°. Under `full` and `additive-capped` every planet's value is in [0, 60]; under `additive`, Saturn's is in [0, 90) and the others' in [0, 60]. |
| INV-059 [P·E] | For every emitted interval (panchanga limb, sankranti, transit, ingress, Sade Sati edge, stability window, dasha seed change), `classify(end − 1 ms)` is the current value and `classify(end)` the next. |
| INV-060 [P] | Graha Maitri reads only the naisargika table (never compound or temporal relations). The pair (lord A, lord B) and (lord B, lord A) give the same score. |
| INV-061 | Across density modes, L3 and L4 data are identical. Every lower-density formatted value is a truncation prefix of the Research-density value (never a rounding), and the sets of visible facts nest by density. |

### 3.2 Oracles (concrete expected values)

**Time.**

| ID | Expected |
|---|---|
| ORC-T1 | JD(2000-01-01 12:00 TT) = 2451545.0. The Unix epoch is JD 2440587.5. 1582-10-04 (Julian) = JD 2299159.5. 1582-10-15 (Gregorian) = JD 2299160.5. |
| ORC-T2 | A DST-gap wall time (for example America/New_York 2021-03-14 02:30) is rejected with `tz.gap`. A fall-back overlap (2021-11-07 01:30) requires a fold. |
| ORC-T3 | `Etc/GMT+5` → −18000 s. |
| ORC-T4 | 1943-06-01 12:00, Delhi, zone `Asia/Kolkata` → +6:30. |
| ORC-T5 | 1942-06-15 → +5:30. 1941-12-01 → +6:30. 1945-11-01 → +5:30. |
| ORC-T6 | 1880, Mumbai, zone `Asia/Kolkata` → +5:21:10 (MMT, Madras time) plus `tz.refCityMismatch`. The LMT basis at 72.878°E → +4:51:31 ± 1 s. |
| ORC-T7 | 1900, Chennai, zone `Asia/Kolkata` → +5:21:10. |
| ORC-T8 | Pre-1970 Europe/Amsterdam and Europe/Oslo offsets match backzone values, not Brussels or Berlin. |
| ORC-T9 | A 04:00 IST birth entered as `ishtakala {vedicDayDate: previous civil date, ghati ≈ 55}` resolves to the same `jdUt` (within 1 s) as the same birth entered under the zone basis, given that day's sunrise. |
| ORC-T10 | A 1950 Mumbai birth raises `tz.india.cityTime` and requires a choice; a 1950 Delhi birth does not. |

**Ayanamsa.**

| ID | Expected |
|---|---|
| ORC-A1 | Lahiri on 2000-01-01 ∈ [23.84°, 23.87°]. Mean ≈ 23.857°, true ≈ 23.853°. |
| ORC-A2 | Under True Chitra, Spica's sidereal longitude = 180°00′00.0″ ± 0.1″ when Spica is computed with the same position flags that Swiss Ephemeris uses to define the true-star ayanamsa (recorded in the test). With other flags the tolerance widens to the documented aberration bound. |
| ORC-A3 | With Lahiri, dates in Asia/Kolkata: Mesha Sankranti falls on Apr 13–14 and Makara Sankranti on Jan 14–15 for 1990–2030. |

**Angles.**

| ID | Expected |
|---|---|
| ORC-G1 | Tropical, φ = 0, θ = 0 → MC 0°, Asc 90°. |
| ORC-G2 | Tropical, φ = 0, θ = 90° → MC 90°, Asc 180°. |
| ORC-G3 | Sripati with Asc 0° and MC 270° gives madhyas every 30° and sandhis at ±15°. |

**Vargas.** Required values. These are checked by hand derivation in this spec; recompute them in the oracle harness.

ORC-V-A (non-boundary): λ = 247.3° (Sg 7°18′), nakshatra Mula, pada 3.

| D2 | D3 | D4 | D7 | D9 | D10 | D12 | D16 | D20 | D24 | D27 | D30 | D40 | D45 | D60 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Le | Sg | Sg | Cp | Ge | Aq | Aq | Pi | Sg | Cp | Li | Aq | Cp | Li | Aq |

ORC-V-B (exact boundary, half-open): λ = 100.0° (Cn 10°00′00″). This value tests the half-open semantics. It does **not** detect naive float binning, because 100/(10/3) evaluates to exactly 30.0.

| D2 | D3 | D4 | D7 | D9 | D10 | D12 | D16 | D20 | D24 | D27 | D30 | D40 | D45 | D60 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Cn | Sc | Li | Pi | Li | Ge | Sc | Vi | Li | Pi | Li | Vi | Sc | Cn | Pi |

ORC-V-C:
- λ = 359.9999999° and λ = 0° both yield valid indices (never index 12).
- Pisces 29°59′59.9″ is vargottama in D9 (Pisces).

ORC-V-D (DMS-entered boundaries; these detect naive float binning):

| Input (built as `s·30 + deg + min/60 + sec/3600`) | Expected |
|---|---|
| Cancer 3°20′00″ (93.33333333333333) | D9 **Leo**, not vargottama. The naive `floor((λ−90)/(30/9))` gives Cancer, which is the bug. |
| Leo 6°40′00″ (126.6666…) | D9 **Gemini** (see R31). Not a detector: the naive method also gives Gemini here. |
| Aries 23°20′00″ | D9 **Scorpio** (naive in-sign: Libra). D27 **Capricorn** (naive in-sign: Sagittarius). |
| Taurus 6°40′00″ | D9 **Pisces** (naive: Aquarius) |
| Taurus 2°13′20″ | D27 **Virgo** (naive: Leo) |
| Taurus 1°20′00″ | D45 **Libra** (naive: Virgo) |
| Taurus 4°40′00″ | D45 **Pisces** (naive: Aquarius) |

- The harness asserts that the naive float method fails on at least one ORC-V-D case. This guards the test itself.
- A sweep over the constructively generated boundary set of §2.0 (every `k·30°/N` that is a whole number of arcseconds for the listed vargas, plus the D30 table edges) confirms that the integer method matches the exact definition on every boundary. The harness asserts the count the generator produces and never a hard-coded number.

**Nakshatra / KP.**
- ORC-N1: (deferred with KP) 249 KP rows.
- ORC-N2: pada-derived D9 equals varga D9 on 10k random λ.

**Points.**
- ORC-L1: Moon exactly at a nakshatra start → Sree Lagna = Asc.
- ORC-L2: Indu Lagna is reproduced by hand for 3 charts, including one with Aquarius as the 9th sign. That case must pick Saturn.
- ORC-L3: Varnada edge cases: Lagna Ar with HL Pi gives difference 0 → 12; sum > 12 wraps.

**Aspects.**
- ORC-D1: General sputa drishti values at x = 60/90/120/180/210/240/270° are 15/45/30/60/45/30/15. With specials (any variant), Sa(60°) = 60, Sa(270°) = 60, Ju(120°) = 60, Ju(240°) = 60, Ma(90°) = 60, Ma(210°) = 60.
- ORC-D3 (pins the variant): Saturn at x = 75° and 89°: `additive` 75 and 89; `full` 60 and 60; `additive-capped` ★ 60 and 60. Mars at x = 105°: `additive` 52.5; `full` 60; `additive-capped` 52.5.
- ORC-D2: Rashi drishti: Ar → {Le, Sc, Aq}. Ta → {Cn, Li, Cp}.

**Arudha.** ORC-R1: the four rule cases listed in §2.13.

**Dasha.**

| ID | Moon λ | Expected |
|---|---|---|
| ORC-DS1 | 0° | Ketu MD, balance 7.000 y |
| ORC-DS2 | 6°40′ | Ketu MD, 3.5 y |
| ORC-DS3 | 13°20′ | Venus MD, 20 y |
| ORC-DS4 | 100° (Pushya, half elapsed) | Saturn MD, 9.5 y |
| ORC-DS5 | 359.9999° | Mercury MD, balance ≈ 0 |

- ORC-DS6: Yogini: Ardra, Chitra and Shravana all start Mangala.
- ORC-DS7: The first AD boundary of MD1 equals virtualStart + Y[L]·Y[L]/120 years. It is not computed from birth.
- ORC-DS8: Unknown time, with the Moon in the last 1° of a nakshatra at near-maximum speed: 3 Vimshottari candidates, with contiguous spans covering the civil day.
- ORC-DS9: For Yogini and Ashtottari, the first AD of every MD has the MD's lord, and the last AD ends bit-identically at the MD's end.

**Panchanga.**
- ORC-P1: Tithi end versus the Swiss Ephemeris new and full moons agree within 1 s.
- ORC-P2: At least 10 dates versus a published Rashtriya Panchang or an equivalent reference, using the same sunrise definition and location, with the source's conventions recorded. Tithi end times (ayanamsa-free) and sunrise within 2 min; nakshatra and yoga end times within 2 min under the source's ayanamsa.
- ORC-P3: Equator at equinox: the hindu definition gives day length 12h ± 1 min, and visible gives about 12h07m.
- ORC-P4: Choghadiya for a Sunday. Day: Udvega, Chara, Labha, Amrita, Kala, Shubha, Roga, Udvega. Night: Shubha, Amrita, Chara, Roga, Kala, Labha, Udvega, Shubha.
- ORC-P5: Masa: the amanta month containing Mesha sankranti is Chaitra, and the one containing Makara sankranti is Pausha. 2023 has an Adhika Shravana (VER-018).
- ORC-P6: Samvatsara: the year from Ugadi 1987 is Prabhava (0); from Ugadi 2024, Krodhi (37); from Ugadi 2025, Vishvavasu (38). Under `solar-mesha`, the year from Mesha sankranti 2024 is Krodhi.
- ORC-P7: Polar: at 78°N during polar day, vara, hora, kalams and limbs at sunrise are `unavailable` with reason `polar`, and limbs at birth are present.

**Shadbala.**
- ORC-S1: Raman's worked example (VER-003): every component within 0.1 virupa.
- ORC-S2: The required-minimum constants are pinned.

**Ashtakavarga.**
- ORC-AV1: Per-contributor BAV for 5 golden charts versus a reference program.
- ORC-AV2: A worked reduction example (Raman).
- ORC-AV3: For a golden chart, the Lagna contributor row adds exactly 45 bindus across the 7 BAVs, and SAV without it is 292.

**Benefic status.**
- ORC-B1: A chart with Mercury sharing a sign only with the Sun: Mercury is malefic with `countSun: true` and benefic with `countSun: false`, and dependent facts (Adhi, drik bala signs) change accordingly.

**Cross-implementation golden corpus** (≥ 50 charts). Must include:
- both hemispheres;
- DST fold and gap;
- pre-1970;
- each of the India 1941–45 intervals;
- Mumbai before 1955 and Calcutta before 1948 (city-time choice), and Delhi after 1906 (no prompt);
- |φ| > 60° and one at > 66.5°;
- a Julian date and a BCE date (Moshier);
- births within 0.5″ of 0°, 30°, 13°20′ and 3°20′ edges;
- a birth within 2 min of sunrise, and a pre-dawn birth entered by ishtakala;
- a Moon in the last 1° of a nakshatra at near-maximum speed (unknown time);
- an unknown-time birth.

Checked against:

| Reference | Tolerance |
|---|---|
| A pyswisseph harness with identical flags | 0.001″ |
| One established Jyotish program, with recorded settings | Positions ≤ 1″, events ≤ 1 min, dasha dates exact at the same year length |
| JPL/Skyfield (SHOULD), at identical TT | Band of 1″ near J2000, widening with distance |

### 3.3 Test tiers

| Tier | Gate |
|---|---|
| Unit + oracle (§3.2) | Every PR |
| Property-based, pure (§3.1 `[P]`) | Every PR, ≥ 10k cases |
| Property-based, ephemeris-backed (`[P·E]`) | Every PR at about 300 cases (fixed seed, shrinking); nightly at ≥ 10k cases. Failing seeds become regression fixtures. |
| Golden corpus (discrete exact, continuous toleranced) | Every PR |
| Render contract (INV-045), explain parity (INV-044) | Every PR |
| Determinism (INV-043) | Every PR |
| Migration corpus (INV-049) | Every PR touching the schema |
| VERIFY gate (TST-012) | Every release build |
| Differential clean-room harness (pyswisseph and texts), 1k random sample; near-boundary disagreements reported separately | Release gate (and manual runs) |
| Fuzz (date, DMS, import, IPC validators) | Nightly |
| Mutation testing on vargas, dasha and AV | COULD, manual |
| Visual regression | Pinned default subset per PR with tolerance; full matrix as a release gate |
| Absolute performance budgets on reference hardware (§7.3) | Release gate |

All sample, fixture and wireframe values are **generated by the engine**, never hand-typed.

### 3.4 Classic-bug catalogue (each one is closed by the listed item)

| Bug | Closed by |
|---|---|
| Today's offset used for a historical date. Ignoring Indian war time and city times. Using the reference-city LMT. | CAN-007..011 |
| Host time zone leaking in through JS `Date` | CAN-007, ARCH-019 |
| `Etc/GMT` sign inversion. West longitudes entered as positive. | ORC-T3, ARCH-026 |
| Julian/Gregorian confusion, year 0 | CAN-012 |
| UT passed to `swe_calc`. Silent Moshier fallback. | CAN-013, CAN-014 |
| Mean ayanamsa subtracted from apparent positions. Mixed ayanamsas. Global state races. | CAN-015..017 |
| Yoga computed tropically | CAN-041 |
| Vara starting at midnight | CAN-040 |
| Fixed 06:00/18:00 sunrise | CAN-039 |
| Wrong night Gulika lord, or a lord given to the 8th part | CAN-038 |
| Negative modulo. 360.0. Float binning. | CAN-001..004 |
| Display rounding into the next sign | VIS-005 |
| Odd/even sign off-by-one. D10 and D7 even-sign starts. | CAN-024 |
| Ketu computed independently | CAN-019 |
| Rahu's `30 − d` forgotten | CAN-034 |
| Elapsed fraction used as the dasha balance. Compressed MD1 sub-periods. Float drift. Hidden year length. | CAN-045..047 |
| Topocentric Moon in one module only | CAN-058 |
| SAV computed without the Lagna contributor row (292), or with a Lagna-recipient BAV added | CAN-050, INV-034 |
| Kendradi house system unstated. Paksha doubling inconsistent. | CAN-052 |
| Polar crash; sunrise-anchored facts invented at the poles | CAN-022, CAN-039, CAN-069 |
| Coarse ingress step missing retrograde re-entries | CAN-055 |
| Symmetrized friendship | CAN-029 |
| "Chalit" meaning different things | CAN-023 |
| Saved derived facts, no engine version | ARCH-005, ARCH-010 |
| Choghadiya stepped in weekday order | CAN-043, ORC-P4 |
| Mercury made malefic with the Sun by an unstated rule | CAN-030, ORC-B1 |
| int32 overflow in yoga or varga arithmetic | CAN-064, INV-002 |
| End time shown that has already passed (float root vs q classification) | CAN-066, INV-059 |
| Unknown-time dasha capped at 2 candidates | CAN-060, INV-057 |
| Pre-dawn ishtakala counted from the wrong sunrise | CAN-010, ORC-T9 |
| Saturn sputa drishti above 60 virupas | CAN-065, INV-058 |
| Bombay or Calcutta city time silently treated as IST | CAN-063, ORC-T10 |
| "Ayana" from the sidereal sankranti presented as astronomical | CAN-043 |
| Lost keychain item loses the whole library | SEC-015..017 |

---

## 4. Data architecture

### 4.1 Layers

```
 L0  Inputs (persisted, encrypted)    BirthInput · Subject · ResidenceHistory · LifeEvents · Notes
       │ resolve once at intake (pinned tzdb) → frozen
 L1  ResolvedMoment (persisted, frozen) civil→UT for zone|offset|lmt|ut · provenance
       │ + L1b (needs ephemeris): LAT, ishtakala, ΔT/TT, EoT
 L2  AstroSnapshot (pure astronomy)   bodies(q, λ, β, speeds, α, δ) · angles · houses · dayFrame
       │ derivation DAG (lazy, memoized)
 L3  Jyotish facts (pure)              placements · vargas · bhava · panchanga · dashas · AV · shadbala
                                       · yogas · jaimini · transits · sensitivity · diagnostics
       │ project (pure, locale-free; uses pinned-tzdb civil breakdown)
 L4  ViewModels                        chart geometry · tokens · table rows · timelines · a11y descriptors
       │ format + render (Formatter: catalogs, digits; NEVER Intl timeZone)
 L5  Presentation                      SVG charts · DOM tables · Canvas timelines · print · a11y tree
```

| Layer | Runs in | Pure | Memo key | Persisted |
|---|---|---|---|---|
| L0 | Renderer form → main vault | — | `inputHash = H(computationalInput)` | **Yes (truth)** |
| L1 | Compute worker (at intake) | yes | `H(L0.temporal, place.lonDeg if lmt, tzdbVersion if iana)` | **Yes (frozen truth)** |
| L1b/L2 | Compute worker | yes (pinned SE) | `H(jdUt, place, profile.astro/houses/sunrise slices, ephFingerprint)`. Early cutoff: keyed on the resolved `jdUt`, not the L1 inputs. | No |
| L3 | Compute worker (the pure `jyotish-core` dasha expansion also runs in the renderer) | yes | `(momentKey, profileHash, engineVersion, nodeId, params)`. Expensive nodes use slice keys. | No (disposable encrypted indexes only, §4.7) |
| L4 | Renderer (heavy VMs MAY run in a worker) | yes | Content id of the L3 slice + DisplayPrefs + size + DPR | No |
| L5 | Renderer | — | — | No |

**L1 only does pure civil→UT conversion.** Anything that needs the ephemeris (LAT through EoT, ishtakala through sunrise, ΔT through the ephemeris flag) lives in L1b. L1b's key includes the ephemeris fingerprint and the longitude.

### 4.2 Packages and enforcement

```
schema/       types, branded constructors, validators, canonical JSON (RFC 8785), migrations  (no deps)
time/         pinned tzdb (+backzone) + resolver + civil breakdown (jd → wall time for a TimeReference)
astro/        swisseph.wasm wrapper, EphemerisPort, file manifest, SE id mapping (private)
jyotish-core/ pure tables, integer math on q, dasha partition strategies           (never imports astro)
jyotish/      L3 derivation DAG, nodes, yoga DSL, tracer        (imports astro and jyotish-core)
vm/           L4 builders, chart geometry, packer, token model, a11y descriptors    (no React)
format/       Formatter: message catalogs, digit sets, DMS-from-q, spoken formatters, formatA11y
ui/           React components (consume VMs + Formatter only)
worker/       RPC, scheduler, LRU
main/         Electron main: vault, backups, IPC router, export, protocol, security
oracle/       dev-only: goldens, pyswisseph harness, generators (never shipped)
```

**Enforced in CI.**
- Runtime imports flow `schema ← time ← astro ← jyotish` and `schema ← jyotish-core ← jyotish`. `vm` imports `schema` and `jyotish-core`, and only `import type` from `jyotish`. `ui` imports `vm` and `format`.
- A CI bundle analysis asserts that no `astro/` or `jyotish/` runtime module, and no WASM glue, is in the renderer chunk graph (R16).
- `format` is imported only by `ui`. `main` never imports `jyotish-core`, `jyotish`, `vm` or `ui`.
- In `schema`, `time`, `astro`, `jyotish-core`, `jyotish` and `vm`, the globals and modules `Date`, `Math.random`, `Intl`, `process`, `window`, `document`, `react` and `electron` are banned.
- In `time`, `jyotish-core` and `jyotish`, the transcendental `Math` functions (`sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `atan2`, `exp`, `log`, `pow`) are banned (INV-043), and so are bitwise operators, `Math.imul` and `Int32Array` on q-typed values (§2.0).
- ID registries (graha, sign, nakshatra, karana, yoga, rule IDs, diagnostic codes) are append-only and guarded by a snapshot test.

### 4.3 Primitives

- **Units are branded types, and the unit is also in the field name**: `lonDeg`, `speedLonDegPerDay`, `distAu`, `deltaTSec`, `utcOffsetSec`, `startJdUt`, `strengthVirupa`.
- **Indexing:**
  - 0-based for modular cycles (rashi, nakshatra, tithi, karana, yoga, vara).
  - 1-based for ordinals (house, pada, dasha level).
- **Display names** never appear in data. They live in message catalogs keyed by ID: English, IAST, Devanagari, and SHOULD-level regional scripts.
- **Durations** are never stored next to their endpoints.
- **Canonical JSON:** sorted keys, shortest round-trip floats. NaN and ±Inf are rejected.

### 4.4 Canonical types (normative shapes; names may differ, fields may not be missing)

```ts
// ---- L0 ----
interface BirthInput {
  schema: 'jyotish.input/2';
  calendar: 'gregorian' | 'julian';
  date: { year: number; month: number; day: number } | { year: number; month?: number; precision: 'month' | 'year' };
  time: ClockTime | { kind: 'unknown' } | { kind: 'window'; from: LocalDateTime; to: LocalDateTime };  // window may cross midnight
  clock: TimeReference;
  place: { label: string; latDeg: number; lonDeg: number /* East+ */; altitudeM?: number; source: PlaceSource };
  accuracy?: { rodden?: string; uncertaintySec?: number; uncertaintyBeforeSec?: number; uncertaintyAfterSec?: number;
               timeSource?: 'certificate'|'hospital'|'memory'|'rectified'|'estimated' };
  verbatim?: Record<string, string>;                 // audit only; never parsed downstream
}
type TimeReference =
  | { kind: 'zone'; zoneId: string; fold?: 'earlier' | 'later'; gap?: 'reject' | 'shift-forward' }
  | { kind: 'offset'; utcOffsetSec: number; note?: string /* display only, excluded from hash */ }
  | { kind: 'lmt' } | { kind: 'lat' } | { kind: 'ut' }
  | { kind: 'ishtakala'; vedicDayDate: { year: number; month: number; day: number }; ghati: number; vighati: number };  // counted from that date's sunrise
// computationalInput = input minus { verbatim, accuracy, place.label, place.source, clock.note }

// ---- L1 (frozen at intake, persisted) ----
interface ResolvedMoment {
  schema: 'jyotish.moment/1';
  jdUt: number; utcOffsetSec: number;
  method: TimeReference['kind'];                                           // 'zone' | 'offset' | 'lmt' | 'lat' | 'ut' | 'ishtakala'
  zoneId?: string; tzdbVersion?: string; tzdbBuild?: string;              // e.g. 'backzone'
  segment?: { utcOffsetSec: number; isDst: boolean; abbr: string };
  transition: { kind: 'none' } | { kind: 'fold'; chosen: 'earlier'|'later'; candidatesSec: [number, number] }
            | { kind: 'gap'; policy: 'shift-forward'; shiftedBySec: number }
            | { kind: 'india-city-time'; chosen: 'ist' | 'city'; candidatesSec: [number, number] };
  confidence: 'modern' | 'historical-zone' | 'pre-standard-time';
  lmtOffsetSec: number;                                                    // reference only
  resolvedAt: { appVersion: string };                                      // no wall-clock timestamp in compute paths
  diagnostics: Diagnostic[];
}

// ---- L2 ----
interface BodyState { id: BodyId; q: number; lonDeg: number; latDeg: number; distAu: number;
  speedLonDegPerDay: number; speedLatDegPerDay: number; raDeg: number; declDeg: number;
  tropicalLonDeg?: number; ephemerisUsed: 'SWIEPH' | 'MOSHIER' }           // from RETURNED flags
interface Houses { systemId: HouseSystemId; madhyaQ: number[12]; sandhiQ: number[12];
  semantics: 'cusp-is-start' | 'cusp-is-middle'; fallback?: 'porphyry' }
interface DayFrame { sunriseJdUt: number; sunsetJdUt: number; nextSunriseJdUt: number;
  noonJdUt: number; midnightJdUt: number; isDayBirth: boolean; def: SunriseDef }
  | { noEvent: true; reason: 'polar-day' | 'polar-night' };
interface AstroSnapshot { bodies: Record<BodyId, BodyState>; ascQ: number; mcQ: number; armcDeg: number;
  houses: Houses | null; dayFrame: DayFrame; ayanamsa: { sidModeId: number; valueTrueDeg: number; valueMeanDeg: number };
  deltaTSec: number; jdTt: number; trueObliquityDeg: number; provenanceRef: string; diagnostics: Diagnostic[] }

// ---- L3 (selected) ----
type Rel5 = 'adhimitra' | 'mitra' | 'sama' | 'shatru' | 'adhishatru';
interface Dignity { inExaltSign: boolean; inDebilSign: boolean; inMtSign: boolean; inOwnSign: boolean;
  partition: 'uccha' | 'mt' | 'own' | null;            // D1 only, BPHS degree table; null in vargas and for nodes
  naisargika: 'friend' | 'neutral' | 'enemy'; tatkalika: 'friend' | 'enemy'; compound: Rel5 | null;
  uchchaArcFromDeepDeg: number | null;                 // null for nodes
  ruleId: string }
interface GrahaPlacement { graha: GrahaId; q: number; sign: number; nak: number; pada: 1|2|3|4;
  nakElapsed: number; motion: 'direct' | 'retrograde' | 'stationary'; dignity: Dignity;
  combust: { kind: 'asta' | 'lunar-asta'; isCombust: boolean; sepMas: number; orbDeg: number } | null;
  yuddha: { opponent: 'Ma'|'Me'|'Ju'|'Ve'|'Sa'; won: boolean; criterion: string } | null;
  houseWholeSign: HouseNum; bhava?: HouseNum; vargottama: boolean;
  marginsMas: { sign: number; nak: number; pada: number } }
interface VargaPoint { sign: number; amshaIdx: number; amshaLonDeg: number }
interface Piecewise<T> { status: 'ok'; value: T }
  | { status: 'piecewise'; segments: { fromJdUt: number; toJdUt: number; value: T }[] }
  | { status: 'unavailable'; reason: 'too-many-segments' | 'requires-birth-time' | 'polar' };
interface Panchanga {
  atBirth: Limbs; atSunrise: Limbs; vara: number /* Vedic */; civilWeekday: number;
  masa: { idx: number; adhika: boolean; kshaya: boolean; kshayaIdx?: number; system: 'amanta'|'purnimanta' };
  samvatsara: { idx: number; system: 'south-lunisolar-chaitra'|'solar-mesha'|'barhaspatya-mean-jupiter' };
  ayana: { value: 'uttarayana' | 'dakshinayana'; basis: 'sidereal-sankranti' | 'tropical-solstice' };
  horaDisplay: { lord: SaptaGraha; idx: number }; horaKalaBala: { lord: SaptaGraha; idx: number };
  ishtaGhati: number;
  intervals: { tithi: Interval[] /* ≤3 */; nak: Interval[] /* ≤3 */; yoga: Interval[] /* ≤3 */; karana: Interval[] /* ≤4 */ };  // each = crossings + 1, contiguous, covers [sunrise, nextSunrise)
  kalams: { rahu: Interval; yamaganda: Interval; gulika: Interval; abhijit?: Interval } | null }
interface DashaPeriod { path: DashaLord[]; cycle: number; startJdUt: number; endJdUt: number }   // [start, end)
interface DashaSeed { system: DashaSystemId; fromPoint: PointId; q: number; idx: number; elapsed: number;
  firstLord: DashaLord; virtualStartJdUt: number; year: { days: number } | 'sidereal-solar-return';
  partition: 'proportional' | 'equal' | 'sequence' }
interface Ashtakavarga { prastara: Record<SaptaGraha, Record<SaptaGraha | 'La', boolean[12]>>;
  bav: Record<SaptaGraha, number[12]>;   // each includes the Lagna contributor row
  sav: number[12] /* Σ = 337 = Σ of the 7 graha BAVs */;
  reductions?: { trikona; ekadhipatya; shodhyaPinda } }
interface Shadbala { graha: SaptaGraha;
  sthana: { uchcha; saptavargaja: Record<VargaDivision, number>; ojayugma; kendradi; drekkana };
  dig; kala: { nathonnata; paksha; tribhaga; abda; masa; vara; hora; ayana; yuddha };
  cheshta; naisargika; drik; totalVirupa; requiredVirupa; ishta; kashta;
  flags: string[] /* e.g. 'unverified:cheshta', 'partial:yuddha' (R34) */ }
interface YogaResult { id: string; catalog: string; present: boolean; applicable: boolean | 'undetermined';
  applicabilityReason?: 'nabhasa-catalog-incomplete'; minor: boolean;
  participants: (GrahaId | HouseNum)[]; evidence: Predicate[]; cancellations: { id: string; evidence: Predicate[] }[];
  modifiers: { id: string; sign: '+' | '-'; evidence: Predicate[] }[]; source: { text: string; ref?: string };
  tag: 'classical' | 'modern' }
interface StabilityItem { subject: SensitivitySubject; earlierSec: number | null; laterSec: number | null }

type ProfileRef = { lineageId: string; revisionHash: string } | { follow: 'default' };
interface A11yDescriptor { key: string /* template key */; args: Record<string, number | string /* IDs only */> }  // rendered by ui-side formatA11y()

// ---- diagnostics ----
interface Diagnostic { code: string; severity: 'info' | 'warn' | 'block';
  layer: 'input' | 'moment' | 'astro' | 'derive' | 'vm'; subject?: FieldPath;
  data?: Record<string, number | string | boolean> }
```

### 4.5 CalculationProfile

- **Schema.** `jyotish.profile/1`, with one slice per §2.28 row. The full shape is the union of all parameters named in §2. No parameter may be a placeholder single-value enum that hides a real variant.
- **Identity.** SHA-256 of the RFC 8785 canonical JSON of the profile with `meta` removed (`meta` holds name, presetId, lineageId and note). Use synchronous JS SHA-256; no second hash family.
- **Immutability.** Profiles never change in place. Editing creates a new revision in the same `lineageId`.
  - The vault stores the **full resolved profile**, never overrides relative to defaults.
- **Pinning (R3).** Every chart stores `profileRef = {lineageId, revisionHash}` at creation.
  - **Apply to profile** creates revision n+1 of the lineage and offers a bulk move of that lineage's charts, with a per-chart diff of discrete facts. Charts with sessions or notes are listed and must opt in; all others move by default. A move changes `profileRef` only (no new BirthRecord version) and is logged.
  - `{ follow: 'default' }` is an explicit opt-in. It appears in the Changes indicator and records the resolved hash in provenance.
- **Slices.** Cross-chart features (compatibility, compare, library facets) compare only the profile slices they read, using the INV-050 slice machinery, never whole hashes.
- **Presets.** `parashari-lahiri@1` is the default. `parashari-hindu-sunrise@1`, `sidereal-year@1`, `jaimini@1` and others are frozen and versioned.
  - The UI can show a profile as a diff against the default.
- **Comparison.** Comparing two conventions on one chart is simply the same input with two profile hashes.
- **Migrations.** A newly added parameter takes, in migrated profiles, the value that **reproduces the old behaviour**. New defaults apply only to new profiles.

### 4.6 Provenance and drift

```ts
interface Provenance { engine: { app: string; commit: string; nodeVersions: Record<string, number> };
  ephemeris: { lib: 'swisseph'; version: string; mode: 'SWIEPH' | 'MOSHIER'; files: { name: string; sha256: string }[];
               wasmBuildHash: string };
  tzdb?: { version: string; build: string }; gazetteer?: { db: string; version: string };
  inputHash: string; profileHash: string }       // NO timestamps
```

- **Granularity.** One provenance record exists per (input, profile, engine). Facts reference it by key.
- **Explanation.** The "why" trace for a fact is generated **on demand**, by re-running the same code with a tracer. It is not stored for every fact instance.
- **Drift fingerprint.**
  - On save, store `{engineApp, lagnaSign, d9LagnaSign, moonNak, moonPada, vimMdAtBirth, mdBoundaryJdUt[0..2]}`.
  - On open, recompute and compare. Any difference appears in the Changes indicator (§5.10), naming the changed facts and the likely cause (engine, ephemeris or profile migration).
  - The fingerprint only detects drift. It never overrides a recomputed value.
- **Re-resolution audit.** This is an explicit action, and it also runs in the background after a tzdb update. It re-resolves `BirthInput.clock` and lists the charts whose frozen offset now disagrees. The user confirms each change, which creates a new input revision with reason `corrected`.
- **Input hashes are PII**, since birth data is brute-forceable. Any identifier that leaves the vault (PDF footer, logs, exports, file names) uses `HMAC(vaultKey, inputHash)`, truncated.

### 4.7 Caching

- **Worker:** an in-memory LRU of L2/L3 results keyed as in §4.1, bounded by bytes (★ 32 MB).
- **Renderer:** a facts store indexed by content ids `${chartKey}:${nodeId}:${paramsHash}`, where `chartKey = inputHash + profileHash + engineVersion`. Objects are frozen once on arrival.
- Payloads cross the boundary by **structured clone**. They are never transferred out of a cache, because transferred buffers are detached in the sender.
- **No persistent derived cache.** Two encrypted, rebuildable indexes exist, and neither is authoritative:
  - **Chart index** (v1.0, MUST): per chart, the display name, dates, place label, tags, a notes-present flag, and an encrypted token index over note text. It serves name, place and tag search within B13; full-text note search runs asynchronously with its own budget.
  - **Derived-facts index** (v1.3, SHOULD): per chart, a reduced **index node set**: D1 placements, Moon nakshatra and pada, Vimshottari MD/AD boundaries and D1-only yoga predicates, with no panchanga end times and no sunrise unless the vara facet is requested. It costs ≤ 1 ms per chart (own microbenchmark), is keyed `(inputHash, profileHash, engineVersion)`, is updated incrementally on save, and is fully rebuilt in the background (≤ 30 s for 10k charts) only after an engine or profile change. Facets whose data is not built yet show as unavailable.
- **Saturn ingress windows** for Sade Sati facets are global, so they are computed once and joined on Moon sign.

### 4.8 Purity and determinism

- **L1–L4 functions are pure.**
  - They read no clock (`now` is a parameter), no randomness, no locale and no environment.
  - Swiss Ephemeris is reached only through `EphemerisPort`, whose `fingerprint` is part of every key that uses it.
- **Determinism scope.**
  - Bit-stable within one build and platform.
  - Across runtimes (Node, worker, packaged app), canonical output, continuous values included, is **bit-identical** for the same WASM build. Quantization alone does not guarantee this, because a 1e-12° difference flips `round` near a .5-mas edge. So all transcendental math in L2/L3 runs inside the WASM binary (or a pinned JS math library), and the transcendental `Math` functions are banned there (INV-043).
  - The WASM build is compiled without `-ffast-math` and without FMA contraction, and its build hash is recorded.
- **Single explain/compute implementation.** The tracer is a no-op on the hot path (INV-044).
- **Engine-generated samples.** Every wireframe sample, fixture or demo chart is produced by the engine and marked illustrative.

### 4.9 Runtime topology and IPC

```
┌ MAIN (privileged, thin; never computes astrology) ───────────────┐
│ vault (envelope encryption) · IPC router (ipcMain.handle only,   │
│ sender-origin + schema checks) · export (hidden sandboxed window,│
│ printToPDF) · app://jyotish protocol · security policy           │
└───────────▲──────────────────────────────────────────────────────┘
       contextBridge: typed, versioned, enumerated API (§4.9 table)
┌ RENDERER (sandboxed) ─────────────────────────────────────────────┐
│ React UI · VM builders · facts store · selection/view stores     │
│ jyotish-core dasha expander (pure)                               │
└──▲──────────────────────────▲─────────────────────────▲──────────┘
 Worker A: INTERACTIVE              Worker B: BACKGROUND
 swisseph.wasm + files              transits >5 y, sensitivity sweeps, varshaphal,
 pinned tzdb + resolver             index builds; chunks ≤4 ms; progress + cancel;
 L1–L3 DAG + LRU (★ 32 MB)          place index (lazy-loaded; place queries jump the
 latest-wins per channel            queue; index unloaded after 60 s idle)
```

- **Engine choice: WASM in a worker**, not a native addon. A second, native build would put the "same input → same numbers" promise at risk.
- **Preload API** (the complete privileged surface). Every call is schema-validated and versioned; SEC-006 asserts against this list.

  | Area | Calls |
  |---|---|
  | Vault | `vault.listIndex`, `vault.load(id)`, `vault.save(doc, expectedRevision)`, `vault.trash(id)`, `vault.restore(id)`, `vault.purge(id)` (confirmed), `vault.erasePerson(personId)` |
  | Stores | `store.get(kind)`, `store.put(kind, doc, expectedRevision)` for `profiles`, `people`, `collections`, `templates`, `settings` |
  | Export and import | `export.bundle(ids)`, `export.file(kind, payload)` (main opens the save dialog and returns the chosen path for the warning), `import.pick()`, `import.bundle(path)` |
  | Render | `render.pdf(reportVm)`, `render.png(sceneVm)` |
  | Backup and recovery | `backup.configure(folder, schedule, keep)`, `backup.runNow()`, `backup.list()`, `backup.testRestore(id)`, `backup.restore(id)`, `recovery.create()`, `recovery.confirm(code)`, `recovery.unlock(code)` |
  | Shell | `shell.revealInFinder(path)` (only paths main returned), `clipboard.writeText(text)` |
  | App | `app.version()`, `app.lock()`, `app.onEvent(handler)`: one typed subscription for `open-file`, `lock`, `unlock`, `suspend`, `resume`, `theme`, `engine-updated` |
  | Audit | `audit.reresolve(ids)` (returns diffs; accepted changes are saved through `vault.save`) |

  - There is no generic "invoke channel X".
- **Worker RPC.**
  - `{ seq, op: 'register' | 'get' | 'job' | 'cancel', ... }`.
  - `get` carries `priority: interactive | visible | prefetch` and an optional `channel`. Stale `seq` responses on a channel are dropped (latest wins).
  - Payloads are schema-validated in development builds.
  - Main's IPC handlers validate payloads and check that `senderFrame.url` starts with `app://jyotish/`.
- **Scrubbing (R39)** sends one request per animation frame, for L2 positions and their sign, house and nakshatra facts only. The worker coalesces requests, and only the newest is computed. Panchanga, kalams, the ledger and the dasha inspector are requested once the cursor settles (≥ 150 ms idle).

### 4.10 Persistence

```
~/Library/Application Support/<App>/vault/
  keyring.json       { v, keys: [{ keyId, wraps: { safeStorage, recovery: { kdf: 'argon2id', params, salt } }, status }] }
  records/<uuidv7>.rec   'JYV1' | keyId | nonce(12) | AES-256-GCM ciphertext | tag(16)   (one ChartDocument each)
  people.rec         persons and relationships
  profiles/<lineageId>.rec   immutable profile revisions
  collections.rec · templates.rec · settings.rec   tags and saved queries · report templates · settings (the home place is PII)
  index.rec          encrypted chart index (§4.7) — rebuildable
  derived-index.rec  encrypted derived-facts index (SHOULD) — disposable
  trash/<id>.rec     30-day soft delete; purge requires confirmation
  quarantine/        undecryptable/corrupt records
<user-chosen backup folder>/jyotish-<date>.jyvault   encrypted snapshots (★ daily, keep 14)
```

**Encryption.**
- Envelope encryption: a random 256-bit DEK is wrapped **twice**: by `safeStorage` (Keychain) for everyday unlock, and by a **recovery key** (R35). Records are encrypted with AES-256-GCM using a random 96-bit nonce per write. All files above use the same scheme, AAD and migration chain.
- **Recovery key.** First run generates a 24-word code (or the user sets a passphrase), derives a KEK with Argon2id (★ m = 64 MiB, t = 3, p = 1), wraps the DEK, shows the code once, and confirms it with a test unwrap before continuing. Settings can regenerate it, which rewraps the DEK.
- **AAD** is `jyotish/rec/v1|<id>|<schema>|<revision>`. There is no keyring rollback MAC in v1: a crash between record and manifest writes, or a Time Machine restore, would raise false alarms, and keeping the previous generation of each record is enough.

**Writes.**
- Each write goes temp file → `fsync` → `rename` → `fsync` the directory. The previous generation is kept.
- Durability is limited by macOS `fsync` (Node exposes no `F_FULLFSYNC`). This is documented; no native addon is added.

**Lock, failure and recovery.**
- The lock screen distinguishes two states:
  - **Access denied** (`vault.accessDenied`; the Keychain prompt was refused): retry, or unlock with the recovery key.
  - **Key missing** (`vault.keyMissing`; the Keychain item is gone after a new Mac, an OS reinstall, a keychain reset, re-signing, or a restore of Application Support only): unlock with the recovery key, or restore from a backup.
- The app **never** silently creates a new empty vault. After a recovery-key unlock it re-creates the `safeStorage` wrap.
- A corrupt record moves to quarantine and everything else still loads.
- E2E tests: (a) delete the Keychain item, then recover; (b) copy the vault and a backup to a fresh user account, then recover.

**Backups (R35).**
- On by default. First run asks for a backup folder and suggests one; skipping requires an explicit "No backups" choice, after which `backup.disabled` (warn) stays visible in the status bar.
- ★ Daily while the app runs, plus before every batch migration and every engine update. Keep the last ★ 14.
- A backup is a consistent encrypted snapshot of the vault, including the keyring with its recovery wrap, so it restores on another machine with the recovery key alone.
- **Test restore** decrypts a backup into a scratch location, verifies every record's tag and schema, and reports. `backup.overdue` (warn) appears when the last good backup is older than ★ 3 days.

**ChartDocument** (`jyotish.chart/1`):

| Field | Contents |
|---|---|
| Identity | `id` (UUIDv7), `revision`, `kind` (natal, event, prashna) |
| Subject | `personId` (relationships live in `people.rec`), display name, gender (used only by koota roles and an optional gendered-karaka lens), tags |
| Birth data | `input` (BirthInput), `resolvedMoment` (frozen), `inputHistory` (each with input, resolvedMoment and reason: recorded, rectified or corrected) |
| Profile | `profileRef`: `{lineageId, revisionHash}` or `{follow:'default'}` |
| Places | `residences` (place + validity interval), entered in the intake sheet |
| Events | `lifeEvents` (date + precision + category) |
| Notes | `notes` (markdown body, anchor, `anchorSnapshot{value, inputHash, profileHash, engineVersion}`, visibility private or client) |
| Sessions | `sessions` (start, end, lenses, notes, follow-ups with due dates, `documentHash`, `fingerprint`, and an optional non-authoritative `recordedSnapshot` of the dasha chain and placements discussed) |
| Rectification | `rectificationWorkspace` (non-authoritative): candidate civil times, per-candidate notes, evidence selections. It never affects computed facts until Apply. |
| Other | `fingerprint`, `extensions` (unknown fields are preserved) |

**Note anchors** are semantic: chart, point (+ varga), house (+ varga), dasha `{system, cycle, path}`, yoga ID, or instant. When an anchor's value changes, the note shows an "anchor changed since this note" badge with a diff. A missing anchor shows "not present under this profile" and never hides the note.

**Migrations.**
- Each persisted schema has a chain of pure `up()` functions.
- Records are migrated on read, in memory. Write-back is deferred until the user acknowledges the first-launch report of a new engine version.
- A batch migration takes an encrypted backup first.
- The app refuses to open a newer major version.
- **First launch of a new engineVersion** (kernel, ephemeris or tzdb change): (1) take an automatic backup; (2) compute fingerprint drift across the library in Worker B; (3) show a "what changed" report listing the charts whose discrete facts differ; (4) on acknowledgement, write back the migrated records.

**Export and import.**
- **`.jyotish` bundle:** passphrase-encrypted with Argon2id (stated parameters, ★ m = 64 MiB, t = 3, p = 1) and AES-256-GCM. It has a passphrase-strength gate, a loss warning, and a **test-restore** action.
- **Plain JSON:** opt-in, with a warning. It may embed `derivedSnapshot{nonAuthoritative: true}`. **Import ignores that snapshot and recomputes.**
- **PDF/PNG:** rendered from the same VMs in a hidden sandboxed window with the print theme. Shows an "unencrypted file" warning naming the destination.
- **CSV:** formatted, or raw with full precision and units in the headers.
- **Import pipeline:**
  1. Parse.
  2. Validate the schema.
  3. Migrate.
  4. Dedupe (by `id`, then by computational-input hash).
  5. Review conflicts.
  6. Save.
- **Foreign adapters** (JHora, CSV) convert West+ longitudes and inverted zone signs explicitly. They **preserve the source program's stored offset, DST flag and LMT choice**, and flag any disagreement with tzdb. They never bypass validation.
- **Legacy data** (charts saved by earlier versions of this app, resolved with an unknown tzdb, or by other programs) keeps the instant it was previously resolved to. Import writes a frozen `ResolvedMoment` from the stored offset (method `offset`, note `legacy`), then runs the re-resolution audit and shows the diff. It never silently re-resolves and shifts a Lagna the practitioner has already interpreted.

### 4.11 Security and privacy hardening

**Window and renderer.**
- `webPreferences`: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `nodeIntegrationInWorker: false`, `webSecurity: true`, `spellcheck: false`.
- No `@electron/remote` and no `sendSync`.
- Content is served from a **single origin**, `app://jyotish/…`, registered with `protocol.handle` as privileged `{standard, secure, supportFetchAPI, codeCache}`. Never `file://`. `.wasm` is served as `application/wasm`.

**CSP:**

```
default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self';
img-src 'self' data: blob:; font-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
```

**Network and navigation.**
- Offline by construction: `session.webRequest.onBeforeRequest` with the URL filter `http://*/*, https://*/*, ws://*/*, wss://*/*` cancels every request. An E2E test asserts zero outbound requests. There is no online place lookup in v1.
- `will-navigate` is prevented. `setWindowOpenHandler` denies.
- `setPermissionRequestHandler` and `setPermissionCheckHandler` deny everything except `clipboard-sanitized-write`. Alternatively, clipboard access goes through the preload.

**Startup.**
- `app.on('open-file' | 'open-url')` is registered synchronously at module top level. Paths are queued and drained once the window is ready.
- The application menu is set before first show, so the default menu (with DevTools) never appears in production.

**Packaging.**
- **Fuses:** RunAsNode off, NodeOptions off, NodeCliInspect off, OnlyLoadAppFromAsar on, EmbeddedAsarIntegrityValidation on.
- Hardened runtime and notarization.
- Ephemeris files stay inside the asar and are served via `protocol.handle`.

**Crash reports.** `crashReporter` is **not started** by default. If the user opts in: `uploadToServer: false`, no PII in extras, and dumps can be reviewed and deleted.

**Leak surfaces.** None of these may contain a client name or birth data:
- window titles and `representedFilename`;
- `app.addRecentDocument` and Dock recents;
- macOS saved application state;
- Chromium localStorage and IndexedDB (view preferences are keyed by opaque chart IDs);
- logs;
- file names of exports (default to an HMAC-derived ID unless the user types a name).

**Lifecycle.**
- Per-person export and erasure (India DPDP Act 2023, GDPR), with a documented interaction with backups.
- Auto-lock on idle, sleep and screen lock (delivered through `app.onEvent`) is a UI privacy gate and is documented as such. A real cryptographic lock (the DEK dropped from memory, the recovery passphrase required to reopen) is an option in Settings.
- On the first launch of a new engine version, the flow of §4.10 runs: automatic backup, drift computation, "what changed" report, deferred write-back.

**Licensing.** The About view and exports record the Swiss Ephemeris licence (AGPL or commercial), the GeoNames CC-BY attribution, and the ODbL attribution for the timezone-boundary-builder data (derived from OpenStreetMap).

### 4.12 Diagnostics catalogue (stable codes)

| Area | Codes |
|---|---|
| Time zone | `tz.fold` (block), `tz.gap` (block), `tz.historicalZone`, `tz.refCityMismatch`, `tz.india.cityTime` (block until chosen), `tz.india.warTimeDisputed`, `tz.zoneOutsideCoords`, `tz.reresolveDisagrees` |
| Time | `time.unknown`, `time.window`, `time.ishtakalaRange` (block), `calendar.preAdoption` (block until chosen) |
| Ephemeris | `eph.moshierFallback` (warn), `eph.outOfRange` (block), `eph.fileHashMismatch` (block), `eph.starsMissing` (block for star ayanamsas) |
| Houses / sunrise | `houses.polarFallback`, `sunrise.polar`, `angles.polarInstability` |
| Boundaries | `boundary.precision`, `topo.momentFactDiffers` |
| Panchanga | `vara.preSunrise`, `panchanga.polarUnavailable` |
| Jaimini / yuddha | `jaimini.karakaTie`, `yuddha.ruleApplied` |
| Compatibility | `kuta.profileMismatch` |
| Drift / profile | `drift.engine`, `drift.profileMigration`, `profile.followDefault`, `profile.lineageMoved` |
| Notes / import | `anchor.changed`, `anchor.missing`, `import.offsetDisagrees` |
| Vault / backup | `vault.accessDenied`, `vault.keyMissing`, `backup.overdue` (warn), `backup.disabled` (warn) |
| Verification / yogas | `verify.unverifiedComponent`, `verify.partial`, `yoga.nabhasaIncomplete` |

Every diagnostic carries IDs and numbers only. The UI owns all wording.

---

## 5. Information architecture and UX

### 5.1 The practitioner and the consultation

**Users.**
- **Primary:** a professional jyotishi who runs 10–60 consultations a week, in person or by screen-share, and works fast while a client watches.
- **Secondary:** a serious student. Students change how much is disclosed by default, not which features exist.

**Consultation lifecycle.**

| Phase | Need | Surface |
|---|---|---|
| Prepare | Open the client by name. See the **Prep brief**: current MD/AD/PD with end dates, transit and Sade Sati events in the next 90 days, the last session's notes and open follow-ups. | ⌘K → library preview or Overview card |
| Intake | Fast entry, correct place and zone, capture of uncertainty | Intake sheet |
| Consult | Start the session, follow the client's topic (lens), jump between vargas and periods, scrub time, take anchored notes | Overview, Vargas, Dasha, Transit, Notes |
| Screen-share | Show charts without exposing notes or other clients | Presentation mode |
| Close | Produce a client report | Report builder |
| Between sessions | Follow up when a dasha changes or Sade Sati starts | Due follow-ups on Home (SHOULD); client alerts and smart collections (SHOULD, v1.3) |

### 5.2 Objects

- **Person.** Has relationships (spouse, child, parent). These give one-key access to compatibility and family views.
- **BirthRecord.** Versioned. Each version records a reason (recorded, corrected, rectified). Rectification work in progress is saved as a non-authoritative **RectificationWorkspace** (§4.10).
- **Chart** = BirthRecord × profile revision (pinned by lineage and revision, R3). Always derived. A chart pinned to a non-default profile shows a badge.
- **EventChart.** Sky-now, prashna or muhurta moment. Has a place and a time but no person.
- **Profile.** A named, immutable revision of the calculation settings.
- **Note.** Anchored to an entity or a time range. Visibility is `private` or `for client`; only client notes can appear in reports.
- **LifeEvent.** A date with a precision and a category.
- **Session.** A consultation log entry with explicit Start and Stop, pinned to the document hash and fingerprint it was conducted under.
- **Tag**, **SmartCollection** (a saved query over the derived-facts index; SHOULD, v1.3), **ReportTemplate** (a fixed set in v1), **Lens** (a user-editable highlight definition, §5.5).

### 5.3 Navigation map and window regions

```
Window
├─ Tab strip: ⌂ Home (pinned) │ chart tabs │ compare tabs │ event tabs │ +
├─ Home ─ Today (sky now · today's panchanga · due follow-ups · opt-in client alerts, v1.3) │ Library (collections · tags · trash; smart collections v1.3) + preview (Prep brief)
├─ Chart tab ─ 1 Overview 2 Vargas 3 Dasha 4 Transit 5 Strength 6 Yogas 7 Jaimini 8 Panchanga 9 Notes
│             └ sheets: Edit birth data (⌘E, diff before commit) · Rectification lab · Report builder (⌘P)
├─ Compare tab ─ Ashtakoota · Kuja · cross-chart facts
├─ Event tab ─ same workspace; no person; cursor live or fixed
└─ Settings (⌘,) ─ Profiles · Lenses · Appearance · Names & formats · Locations · Keyboard · Privacy, backup & recovery · Data · About/licences
```

```
┌ toolbar 52: traffic lights · tab strip · ⌘K field ─────────────────────────────────────────────────┐
├ chart header 64 = identity row 28 (name · birth wall time + IANA zone + offset · place · ± badge)  │
│                   + section/view bar 36 (sections 1–9 · slots v · style s · lens l · density)      │
├ canvas (flex) ──────────────────────────────────────────────────────────┬ inspector 320 (⌥⌘I) ──┤
│                                                                         │ focus card · WHY stack │
│                                                                         │ · related · notes      │
├ time bar 44: scrubber · Now and Birth anchors · cursor pill (date · cursor place · zone) ─────────┤
├ status bar 24: Changes indicator · profile chip (ayanamsa + true value · node · houses · dasha     │
│                year) · ephemeris source chip · vault and backup state · compute ms                │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **This is the one canonical shell** (VIS-025). Heights in CSS px: toolbar 52; chart header 64 (28 + 36), compact 56 (24 + 32); time bar 44, compact 36; status bar 24, compact 22. The time bar appears on chart and event tabs.
- **Home** uses the same toolbar and status bar, with sidebar (collections, 248) │ list │ preview (Prep brief). Chart tabs have **no sidebar**.
- **Tab order:** chart tabs go toolbar → chart header → canvas (chart wall, then panels) → time bar → inspector → status bar. Home goes toolbar → sidebar → list → preview → status bar.

- **Tab title:** person name and Lagna/Moon sign glyph abbreviations, plus a profile badge when the chart is pinned to a non-default profile.
  - In presentation mode, and in the window title at all times, the tab shows only a neutral label such as "Chart 3".

### 5.4 Screens (required contents)

**5.4.1 First run.**
- Three actions: New chart (⌘N), Sky now (⌘⇧N), Import.
- Set the home location.
- Show the default profile with a **Review** link.
- **Create the recovery key** (a 24-word code or a passphrase). It is shown once and confirmed by a test unwrap (R35).
- **Choose the backup folder.** Backups are on by default; skipping needs an explicit "No backups" choice.
- Show where data lives.
- No splash screen and no tour. `?` shows the shortcuts.

**5.4.2 Home: Today and Library.**
- **Today:**
  - A sky-now mini chart at the home location.
  - Today's panchanga with kalams at the home location.
  - **Due follow-ups** from sessions (SHOULD).
  - **Opt-in** client alerts (SHOULD, v1.3), computed in the background from the derived-facts index:
    - default: dasha changes within 30 days, Sade Sati phase changes;
    - per-client subscription: returns and eclipses near natal points.
  - Selecting an alert opens that client's tab with the cursor on the event date.
- **Library:** three panes (collections, list, preview).
  - The preview pane shows the selected client's **Prep brief** (MUST): the current MD/AD/PD with end dates; transit and Sade Sati events in the next 90 days (ingresses, stations, phase changes); and the last session's notes and open follow-ups. It is computed on demand for the selected client only.
  - Fuzzy search over name, place label and tags within B13, plus `has:notes`. Note full text is searched asynchronously.
  - (SHOULD, v1.3) A **facet grammar over the derived-facts index**: `lagna:` `moon:` `nak:` `md:` `ad:` `sadesati:active|next6m` `yoga:` `conf:` `born:a..b` `tag:` `has:notes`. Smart collections are saved queries.
  - A ± column shows time confidence (`5m`, `15m`, `R` rectified, `?` unknown).
  - Bulk actions: tag, export, trash. Trash keeps items 30 days, with undo.

**5.4.3 Intake and edit sheet.** One sheet, no wizard. Nothing is saved until ⌘↵.

*Person*
- Name.
- Gender. Shown as "used by: koota roles, optional gendered-karaka lens". No computed fact depends on it.
- Tags.
- Relationships.
- **Residences:** place plus from/to dates (optional). They drive the cursor place (§5.6).
- **Duplicate check** (SHOULD): the same date, time and place, or a similar name, shows the existing chart before ⌘↵.

*Date*
- Accepts natural formats.
- Always echoes the parsed date with the month spelled out and the **civil weekday**.
- Before 1582, or before the country's adoption date, the calendar choice is required and the weekday is shown under both calendars.
- Partial dates (month or year only) open an unknown-time workflow.

*Time*
- 24 h by default; accepts `6:42 am`; seconds optional.
- Uncertainty presets: exact, ±5, ±15, ±30 and ±60 min, an **asymmetric window**, or unknown.
- Time source: certificate, hospital, memory, rectified, estimated.
- Ishtakala entry (SHOULD): Vedic-day date plus ghati and vighati. The sheet states that a pre-dawn birth uses the previous civil date.
- **Solve from kundali** (SHOULD): enter a Lagna degree, a dasha balance or an ishtakala, and pick among the root-found candidate times (§2.26).

*Place*
- Offline gazetteer with historical aliases (Bombay/Mumbai, Madras/Chennai, Calcutta/Kolkata, Poona/Pune), diacritic-insensitive and typo-tolerant: a fixture of 200 misspelled Indian place names must return the intended place in the top 3.
- Data: GeoNames `cities1000` (or `cities500`) with alternate names, plus an India supplement of small towns; zone-boundary polygons from timezone-boundary-builder (ODbL). Disk budget for all geodata ★ ≤ 40 MB.
- Region and country are always shown.
- Coordinates can be pasted in any common format.
- There is no online lookup in v1. When a place is not found, the user pastes coordinates and picks a zone from a list filtered by those coordinates.

*Resolved panel*
- Coordinates and altitude.
- IANA zone, the offset applied, DST state, tzdb version and build.
- Confidence: High from 1970, Medium 1900–1970, Low before standard time or in known-anomaly regions.
- LMT shown for reference.
- Overrides (manual offset, LMT, war time, India city time), each with a reason.
- Checks: unambiguous local time; zone contains the coordinates; inside the ephemeris range.

*Blocking prompts*
- DST overlap: shows both offsets and both UTC instants.
- DST gap: "02:30 did not exist here on this date"; the user picks an interpretation.
- Pre-adoption calendar choice.
- India city time (Bombay region before ★ 1955, Calcutta region before ★ 1948): IST or city time, with the Lagna shown under both (CAN-063).

*Live preview*
- Lagna, Moon and nakshatra/pada, Sun, vara (with the pre-sunrise note), tithi and dasha balance. Recomputed on every keystroke.
- **When editing an existing chart**, the preview becomes a **diff** of the discrete facts that change. Committing creates a new BirthRecord version; the prior version is kept.

*Sensitivity strip*
- Within the stated window, shows where these change: D1, D9, D10 and D60 Lagna; Moon nakshatra and pada; vara; hora lord. It also shows the dasha boundary shift (± days).
- Live per keystroke: D1 and D9 Lagna and the Moon's nakshatra and pada only. D10, D60, vara, hora lord and the full map are computed when the strip is expanded or on save.

*Unknown-time mode (⌘.)*
- Moon-only working chart at local noon, clearly labelled as a working assumption.
- Panels that need the Lagna say "Requires birth time" and list what is still valid.
- If the Moon changes sign that day, both Chandra charts are shown.
- Vimshottari and Yogini are shown as 1–3 candidate start lords with spans. No bars are drawn until one is chosen.

*Quick entry from the palette:* `new asha 14 mar 1987 6:42 pune` → preview → ↵.

**5.4.4 Chart workspace: Overview.**
- **Three chart slots**, default D1, Chandra and D9. Any slot can also show the **Bhava Chalit chart**: planets placed by the profile's bhava system, labelled with its system ID, with madhya degrees in each house.
  - `v` opens a varga picker that captures typed digits until ↵ or a 600 ms pause (`v 1 0 ↵` → D10). `[` and `]` cycle through vargas.
  - In the South style, the Chandra slot keeps the sign grid, numbers the houses from the Moon and marks the Moon's cell as lagna.
- **Planet table** (§6.11.1), with a house table toggled by `h`:
  - Columns: house, sign, lord, the lord's house/sign/dignity, occupants, aspected by, SAV, bhava bala, karaka.
  - With a bhava system it also shows madhya and sandhi degrees, and flags planets whose bhava differs from their rashi house.
- **Dasha strip:** current chain with MD, AD and PD end dates, year length, zone and the ± band.
- **Flags line:** Sade Sati status, natal Kuja dosha (with cancellations), and the number of yogas present (minor yogas such as Budhaditya excluded). Near-misses appear only in Research density.
- **Prep brief** card (collapsible; the same content as the library preview).
- **Birth particulars** card with the Avakahada chakra (SHOULD, once VER-019 passes).
- **Precedence footnotes** for dignity are shown where a profile rule decided the value.
- **Linked focus** (§5.5).

**5.4.5 Vargas.**
- **Grid** (4×4 of the Shodashavarga) and **matrix** (one graha per row × 16 vargas, with dignity glyphs and a same-as-D1 count) views. `m` toggles between them.
- Every header names its scheme, for example "D30 · Parashari trimshamsha".
- Hovering a cell shows its L2 derivation: which part of the sign, and the counting rule.
- Switching vargas is a pure re-projection with no IPC.
- A placement finer than the birth-time uncertainty is marked "below resolution" (≈).

**5.4.6 Dasha explorer.**
- A **life ribbon** of the full 120-year cycle (birth to the end of the last MD).
- A **zoom band**: the selected MD with its ADs, a life-events lane, and the PDs of the selected AD.
- A **tree table** bound to the same period keys, for precise dates and for printing.
- **Header:** system, depth, year length, **zone label** (★ birth zone, viewer toggle), and the birth balance with ± from uncertainty.
- **Levels:** up to 6. Practitioner density shows 3. Levels finer than the uncertainty band are greyed and labelled. Levels 5–6 (Prana, Deha) never get timeline rows; they are on-demand rows in the tree table.
- **Systems:** Vimshottari and Yogini (MUST), Ashtottari, Chara and Narayana (SHOULD).
- **Highlight rule:** lens-driven or explicit, e.g. "lords linked to H10" means owns, occupies, aspects, or is the star lord of an occupant. A legend names the relation that matched.
- **Inspector for the selected period:** lords' natal placements, house relationships between the lords, transits at the period start, and anchored notes.
- **Chart from dasha lord** toggle.
- **Sandhi shading** (SHOULD): a display band over the final ★ 1/12 of each period's span (VER-020), labelled as a convention.
- **Keys:** ←/→ sibling, ↑/↓ level, ↵ zoom or expand, `n` now, `g` date, Home birth.

**5.4.7 Transit.**
- **Modes:** overlay (transit tokens distinguished by weight, case and a hollow-ring prefix), bi-wheel, or side by side.
- **Houses** counted from the Lagna and from the Moon, both shown; any planet as reference is optional.
- **Transit table:**
  - sign, degree, motion (R/S);
  - house from Lagna and from Moon;
  - favourable or not per the gochara table (§2.23), counted from the Moon;
  - BAV of that planet in that sign, and the sign's SAV;
  - vedha status (SHOULD);
  - node type, with a warning when the mean and true node are in different signs.
- **Ledger:** computed events for N months at the cursor place, with no interpretation text: ingresses, stations, Sade Sati / Ashtama / Kantaka phases and dasha changes (MUST); returns and eclipses near natal points (SHOULD, §2.23).
- **Scrubber:** lanes for the slow planets and for derived states (Sade Sati including retrograde pauses), with event markers.
  - Each frame computes positions and their sign, house and nakshatra facts exactly in the worker. The panchanga, kalams, ledger and dasha inspector show a "settling" state and update once the cursor rests ≥ 150 ms (R39).
  - `,` and `.` step, ⇧ multiplies the step by 10, drag scrubs.

**5.4.8 Strength.**
- **Ashtakavarga:**
  - BAV/SAV grid ordered by sign or by house from the Lagna.
  - **Table integrity** line (48/49/39/54/56/52/39; 337).
  - Clicking a cell lists its contributors (prastara).
  - `a` overlays SAV on the chart cells.
  - Research density adds reductions, pinda and kakshya.
- **Shadbala:**
  - Bars in rupas with a required tick, the value/required ratio, rank, and the six components on expand.
  - Ishta and Kashta.
- **Also:** Bhava bala, Vimshopaka and Avasthas as collapsible sections.

**5.4.9 Yogas and the Why ladder.**
- **Rule set** is named and versioned (`core@1`).
- **Each yoga shows:**
  - every condition with ✓/✗ and the fact that decided it (click to focus that fact);
  - modifiers listed with + and −, **never summed**;
  - source and variants;
  - **activation periods**: the MD/AD periods whose MD or AD lord is a participant, linked to the Dasha view.
- Near-misses are hidden by default (⌥N) and follow the formal definition in §2.22.
- **Wording is neutral:** "participant", never "activates". No Western aspect names.
- **Why ladder** (⌥-hover on any explainable value; ⌥-click pins it to the inspector stack, and ⌘[ steps back):

  | Level | Contents |
  |---|---|
  | L1 | The rule in one sentence. A citation is required for data tables, yogas and VERIFY items; other rule IDs carry no citation rather than an invented one. |
  | L2 | The derivation chain; each step is clickable |
  | L3 | Raw values: jdUt, ΔT, tropical λ, ayanamsa value actually subtracted, Swiss Ephemeris flags and version |

  It also shows the profile parameters read, stability across the birth window, and context (for example whether cancellations apply).

**5.4.10 Jaimini.**
- Chara karakas, with the scheme named.
- Karakamsha.
- Arudha padas AL…UL, with the exceptions explained.
- Special lagnas, marked as depending on sunrise.
- Rashi drishti matrix.
- Argala and virodhargala.
- Chara dasha, with its method named.

**5.4.11 Panchanga.**
- **Two columns:** at birth (birth place), and at the cursor (★ today) at the tab's cursor place, with that place and zone named in the column header.
- **Ayana** is shown with its basis (sidereal sankranti or tropical solstice).
- **Each limb** shows % elapsed and its end time in the column's zone.
- **Sunrise and sunset** under the active definition. The alternate definition is shown as reference ("upper limb +refraction" vs "disc centre").
- **Kalams:** Rahu, Yamaganda, Gulika and Abhijit.
- **Hora table** and **Choghadiya** (SHOULD).
- **Masa / samvatsara / ritu / ayana** (SHOULD).
- **Personal for the client:** Tara bala and Chandra bala.
- When any selectable sunrise definition falls inside the birth window, a warning appears: "vara/hora depends on the sunrise definition".
- Month calendar view with end times (SHOULD).

**5.4.12 Notes, sessions, life events.**
- Light Markdown notes with semantic anchors (§4.10). They appear as dots wherever their entity appears.
- **Anchor-changed** and **anchor-missing** badges.
- **Sessions** have explicit Start and Stop actions (SHOULD) and store the document hash and fingerprint. Reopening a session offers **"as recorded then"** (the input and profile from that time, computed on the current engine, labelled with any drift against the stored fingerprint, plus the optional `recordedSnapshot`) or **"now"**. The app never claims "as computed then", because old engines are not kept.
- Follow-ups carry due dates; due items appear on Home (SHOULD).
- Life events appear as pins on the dasha timeline and as evidence rows in the rectification lab.

**5.4.13 Compatibility (compare tab).**
- **Role assignment is explicit.**
- **Koota table:** max, points, each person's attribute, and the **basis**. The pass threshold is labelled as a convention.
- **Kuja:** per reference point for both people, with each named cancellation.
- **Doshas and cancellations** are listed separately from the total.
- **Cross-chart facts,** with no verdicts. Example wording: "Su is 4th from partner's lagna (kendra)".
- Dasha concurrency on a shared axis is deferred (R33).
- If the two charts differ on a profile slice that the kootas read, the tab shows the differing slices and withholds the total until they match (`kuta.profileMismatch`).

**5.4.14 Rectification lab.**
- **Lanes** across a user-set window: D1, D7, D9, D10 and D60 Lagna; Moon nakshatra/pada; vara; hora lord.
- **Candidates:** pin with `p`, nudge ±1 min with ⌥←/→, ±10 s with ⇧⌥←/→. Changed facts flash for 300 ms.
- **Evidence grid:** for each candidate and each life event, the dasha path and the relevant varga lagna.
- **The practitioner gives the verdict. The app never auto-picks a time.**
- **Apply** creates a "rectified" BirthRecord version and shows the diff.
- The workspace (candidates, per-candidate notes, evidence selections) is saved with the chart as non-authoritative data and survives closing the app.
- Classical heuristics such as Kunda are deferred.

**5.4.15 Report and export.**
- **Templates (v1):** three fixed templates: Natal summary, Dasha & transits, and Compatibility (v1.3). Options: chart style, name script, paper size. Reorderable sections and branding are deferred.
- **Preview** uses the same renderers and the print theme.
- **Footer on every page:** profile name and short hash, document ID (HMAC), page n/N.
- **Calculation details** block, on page 1 or a final page: profile name and hash, ayanamsa and its value, node type, house system, year length, engine and Swiss Ephemeris versions, time uncertainty and display zone.
- **Exports:**
  - PDF (with a warning that it is unencrypted, plus the destination path);
  - SVG or PNG of a chart (also copy, ⌘⇧C);
  - CSV;
  - raw JSON (opt-in, with a warning).

**5.4.16 Calculation profile.**
- Every option is visible, with a plain-language note and its alternatives.
- **Change preview** before anything is applied: continuous shifts and discrete facts changed for this chart, and the dasha date shift.
- **Actions:**
  - Apply to profile: creates revision n+1 and offers a bulk move of the lineage's charts with per-chart diffs; charts with sessions or notes must opt in (R3).
  - Save as new.
  - Pin this chart only.
  - Cancel.
- A library-wide impact count is COULD, and runs in the background.

**5.4.17 Command palette (⌘K).**
- **One input**, results grouped as: entities in the current chart (grahas, periods, yogas, varga placements); charts; commands and settings.
- **Typed shortcuts:**
  - `d10`
  - `2031-05` (moves the cursor)
  - `sade sati`
  - `compare ravi`
  - `new 3 jan 1990 5:10pm madurai`
  - `profile raman` (a diff is shown first)
- **Ranking** favours recency and the current scope.
- **Every command shows its key.**

**5.4.18 Presentation mode (⌥⌘P).**
- **Hides:** inspector, notes, other tabs' names, the library, status-bar details, Today alerts and toasts.
- **Neutralizes** the window title.
- **Enlarges** charts and timelines.
- **Focus acts as a laser pointer.** Only notes marked `for client` are visible.
- **Esc clears focus only.** Exit with ⌥⌘P.

**5.4.19 Settings.**
- Profiles; lenses (edit presets, add lenses); appearance (theme, density, chart style, name script, numerals); names and formats; locations (home and saved places); keyboard; privacy, backup and recovery (backup folder, schedule, keep count, test restore, recovery-key regeneration, optional cryptographic lock, auto-lock, crash-report opt-in); data (import/export, re-resolution audit, per-person export and erasure); About (versions, supported ephemeris range, licences, attributions).

### 5.5 Focus, linking, lenses

**Focus.**
- There is one selection model: `focus: FactKey | null`. A selector computes `related(focus)` from this table (UX-022):

  | Focus kind | `related(focus)` |
  |---|---|
  | Graha | its house and sign in every slot; the signs it owns; grahas it aspects and is aspected by (graha drishti); its nakshatra lord and dispositor; dasha periods it rules; yogas it participates in; notes anchored to it |
  | House | its sign, lord and occupants; grahas aspecting it; its BAV/SAV cells; yogas whose evidence names it; notes anchored to it |
  | Sign | its lord, occupants and the house it forms; rashi-drishti partners (Jaimini view only) |
  | Dasha period | its lords and their placements; the houses they own and occupy; the period's span on every timeline |
  | Yoga | its participants and the houses and signs in its evidence |
  | Instant (cursor) | transit positions at that instant; the periods active then |

- **Every view** draws the related set at full emphasis and de-emphasizes the rest: charts in all slots, tables, dasha bands, yogas, transit rows and notes.
  - De-emphasis dims fills, hatches, dots and bar segments to 40%. Structural lines (frame, house outlines) never dim (R25).
  - De-emphasized text switches to `--text-secondary`.
- **⌘Y** (and **Space** wherever Space is not an activation key) opens a quick-look card. **Esc** clears focus.

**Lenses** are deterministic highlight sets and never produce conclusions. They are **user-editable data**, because the house, varga and karaka mappings are interpretive conventions, not classical facts (Principle 10). v1 ships four presets, each labelled "convention" and editable, and users can add their own (for example Health or Education).

| Lens preset | Houses | Varga | Karakas | Dasha highlight |
|---|---|---|---|---|
| Career | 10, 6, 2, 11 | D10 | Su Sa Me Ju | Lords, occupants and aspecters of H10; D10 lagna lord; AmK |
| Marriage | 7, 2, 8, 12 | D9 | Ve, Ju (gendered toggle) | 7th lord and occupants, UL, DK |
| Children | 5, 9 | D7 | Ju | 5th lord, PK |
| Wealth | 2, 11, 9, 5 | D2 | Ju | Dhana yoga participants |

### 5.6 Time cursor

- There is **one cursor per tab**, with one **cursor place** (R38): ★ the client's residence at the cursor date, else the birth place. The cursor place and its zone drive transits (observer place and date labels), the dasha now marker, the cursor panchanga, kalams and the ledger.
- When the cursor ≠ now, a persistent pill reads `Cursor · <date> · <place> · <zone> · +Nd · n = now`.
- "Now" is injected by the app shell. It refreshes on minute boundaries while visible and pauses when hidden.
- The home place and zone apply only to Home/Today.
- During an active scrub only positions and their sign, house and nakshatra facts update per frame; everything else shows "settling" and updates on rest (R39).

### 5.7 Density and learning

v1 ships two density modes. Essential density and Learning mode (glossary, side-by-side Sanskrit and English labels) are deferred (R33).

| Element | Practitioner ★ | Research |
|---|---|---|
| Planet table | graha, sign, degree, nakshatra, pada, star lord, house, owns, dignity, flags, D9 | + compound relation, speed, latitude, avastha, karaka |
| Degrees | `27°04′12″` | `27°04′12″` plus absolute λ |
| Dasha depth | MD/AD/PD | up to 6 levels, other systems |
| Shadbala | rupas vs required, ratio | + sub-components, ishta/kashta |
| Ashtakavarga | BAV/SAV grid | + reductions, pinda, kakshya |
| Yogas | present, conditions, modifiers | + near-misses, rule IDs, variants |
| Why ladder | L1 + L2 | L1–L3 |

- Density changes **visibility only, never any number**. L3 and L4 data are identical across modes, every lower-density formatted value is a truncation prefix of the Research value, and the visible fact sets nest (INV-061).

### 5.8 Undo, navigation, tabs, sessions

- **Undo** (⌘Z) covers **data** only: birth-data versions, notes, events, tags, profile assignment and library operations. Inside a text field, ⌘Z is the native text undo.
- **Navigation history** (⌘[ / ⌘]) covers view state only: section, varga, focus, cursor and the Why stack.
- **Destructive actions** show a 10 s undo toast. Trash keeps items 30 days.
- **Tabs:**
  - Each tab keeps its own section, slots, cursor and focus.
  - Split view is deferred (R33).
  - Relaunch → Home with **Restore last session (n tabs)**. Tabs never auto-open.

### 5.9 Keymap (macOS; one table, including the accessibility bindings; a CI test fails on duplicate bindings or prefix conflicts between key sequences within a scope)

| Scope | Key | Action |
|---|---|---|
| Global | ⌘K | Palette |
| | ⌘N / ⌘⇧N | New chart / Sky-now (prashna) chart |
| | ⌘L | Home, with library search focused |
| | ⌘F | Find in the current view or library |
| | ⌘T / ⌘W / ⌘⇧T | New tab / close / reopen closed |
| | ⌘1–⌘9, ⌃Tab | Switch tab |
| | ⌘[ / ⌘] | Navigation back/forward (only when no text field is focused) |
| | ⌘Z / ⌘⇧Z | Undo/redo data (native text undo inside text fields) |
| | ⌥⌘I | Inspector |
| | ⌃⌘S | Sidebar (Home only) |
| | ⌘D | Density toggle (Practitioner / Research) |
| | ⌘, | Settings |
| | ⌘E | Edit birth data |
| | ⌘P / ⌘⇧E | Report builder / export PDF |
| | ⌘⇧C | Copy chart as SVG/PNG |
| | ⌥⌘P | Presentation mode (enter and exit) |
| | ⌥⌘S | Start / stop session (SHOULD) |
| | ⌘⇧L | Lock vault |
| | ? | Shortcut overlay |
| | ⌃⌥⌘P | Performance HUD (development builds) |
| Chart (no text focus) | 1–9 | Sections |
| | v (digits, then ↵ or 600 ms) / [ / ] | Varga picker / previous / next varga in the focused slot |
| | s | Chart style cycle |
| | l | Lens picker |
| | h / d / a / t | House table / degrees on chart / SAV overlay / transit overlay |
| | m | Vargas grid/matrix toggle |
| | n / g | Cursor to now / go to date |
| | , / . (⇧ ×10) | Step the cursor |
| | ↑ / ↓ | Next/previous graha focus |
| | ⌘Y, or Space where not an activation key / Esc | Quick look / clear focus |
| | ⌥ hold / ⌥-click / ⌥N | Explain mode / pin explanation / near-misses |
| | ; | Add note to focus |
| Chart (roving focus on a house) | ← / → | Previous / next house in bhava order |
| | ↵ or Space | Select the house (`aria-pressed`) |
| | Esc | Clear the selection |
| Dasha | ← → / ↑ ↓ / ↵ / Home | Sibling / level / zoom-expand / birth |
| Rectification | p / ⌥← ⌥→ / ⇧⌥← ⇧⌥→ | Pin candidate / ±1 min / ±10 s |

Plain-letter keys are inert while a text field has focus.

### 5.10 Empty, loading and error states

| Situation | User sees | Way out |
|---|---|---|
| First launch | First-run screen | New / Sky now / Import |
| Empty library | One line plus the three actions | — |
| No search match | "No chart matches '…'" plus a query-grammar hint | ↵ creates a chart with that name |
| Unknown time | Moon-only working chart; requirement notices; candidate dasha lords | Rectification lab |
| Place not found | Paste coordinates; zone picker filtered by those coordinates | — |
| DST fold / gap | Blocking choice showing both candidates | — |
| Pre-1970 / pre-standard time | Confidence badge, known anomalies, LMT offered | Override with reason |
| Pre-adoption date | Calendar choice required; weekday under both calendars | — |
| Moshier fallback | Provenance chip "Moshier (analytic)", report-footer note | — |
| Out of supported range | Hard stop with explanation | — |
| Module failure | Error card for that module (rule ID, diagnostic code); the rest of the chart works | "Copy diagnostics" (contains no birth data) |
| Keychain access denied | Lock screen: retry, or the recovery key; never a new empty vault | Unlock with the recovery key |
| Keychain item missing (new Mac, reinstall, keychain reset) | Lock screen naming the cause | Unlock with the recovery key, or restore from a backup |
| Backups off or overdue | Warning chip in the status bar | Settings → Backup |
| First launch of a new engine version | "What changed" report after an automatic backup | Acknowledge; migrated records are then written back |
| Corrupt record | Quarantine list; everything else loads | Export the ciphertext for support |
| Pinned non-default profile | Tab badge and status chip | Compare with default |
| Cursor ≠ now | Persistent pill | `n` |
| Work over 300 ms | Skeleton in that panel only (after 150 ms) | — |
| Engine or tzdb drift, follow-default profile, anchor changes, lineage moves | One **Changes** indicator in the status bar with a count; a drawer lists each change with its diff. No stacked banners. | Review diff / keep / re-resolve |
| Unverified component | "Unverified component" marker on the total, explained in the Why ladder | — |
| Polar day or night | Sunrise-anchored facts read "unavailable (polar)" | Enable the LMT fallback variant |

### 5.11 What not to build

- **No generated readings.** No AI predictions, remedies, gemstones, lucky numbers or life-area scores. Compatibility gives no verdict beyond the classical total, and its threshold is labelled as a convention.
- **No online services.** No accounts, cloud sync, default-on telemetry, ads, map tiles, or OS notification spam.
- **No Western mode.** No tropical/Western mode and no daily horoscopes.
- **No decorative skeuomorphism.** No parchment, mandalas, spinning wheels or gradients.
- **Nothing outside the practice tool.** No user scripting or free-form formulas in v1. No wizards or splash screens. No CRM, billing, scheduling or messaging. No mobile, web or collaboration in v1.

---

## 6. Visual system

### 6.1 Typography

**Font families.**

| Role | Family | Loading |
|---|---|---|
| UI, data, chart, print | **Inter 4.x Variable** (OFL), wght 100–900, opsz, roman only | Bundled woff2, preloaded, `font-display: block` |
| Canvas text and width tables | **"Inter Tab"**: build-time derivative with `tnum` and `cv05` frozen into the default cmap (or build-time advance tables for that feature set) | Bundled |
| Devanagari | **Noto Sans Devanagari** Variable (OFL) | Bundled, `font-display: block`; preloaded when the script setting is Devanagari |
| Regional scripts | Deferred (R33); v1 ships IAST and Devanagari only | — |
| Raw inspector | `ui-monospace` → Menlo → monospace | System font |

- **Inter `unicode-range`** includes `U+0000-024F, U+0300-0304, U+0323, U+0370-03FF, U+1E00-1EFF, U+2000-206F, U+2190-21FF, U+2212, U+211E`.
- **CI glyph-coverage gate:** `ā ī ū ṛ ṝ ḷ ḹ ṃ ḥ ṅ ñ ṭ ḍ ṇ ś ṣ` (and capitals), `° ′ ″ − U+2007 U+2009 Σ`. Strings are normalized to NFC before rendering.
- **Metric invalidation:** `document.fonts` `loadingdone` invalidates the metric and scene caches.
- **Root:** `font-family: Inter, "Noto Sans Devanagari", system-ui, sans-serif; font-feature-settings: "cv05" 1; -webkit-font-smoothing: antialiased`.
- **Numbers:** every degree, date and number uses `font-variant-numeric: tabular-nums`.
- **Devanagari runs** use `line-height: 1.6`.
- **Weights:** 400 body, 500 labels, 600 emphasis and chart abbreviations. **Never ≥ 700.**
- **Case and style:** sentence-case headers; no tracking-heavy all-caps; Sanskrit terms upright and tagged `lang`.

**Type scale.**

| Token | px / line | Weight | Tracking | Use |
|---|---|---|---|---|
| `--text-2xs` | 10/12 | 500 | +0.01em | chart sign numbers (M), micro labels |
| `--text-xs` | 11/14 | 400–500 | +0.01em | table headers, captions, ticks |
| `--text-sm` | 12/16 | 400 | +0.005em | compact tables |
| `--text-md` | 13/18 | 400 | 0 | body, controls, cells |
| `--text-lg` | 15/20 | 500 | −0.005em | inspector headings |
| `--text-xl` | 17/22 | 600 | −0.01em | panel titles |
| `--text-2xl` | 20/26 | 600 | −0.012em | native name in header |
| `--text-3xl` | 24/30 | 600 | −0.014em | empty states |

### 6.2 Number, angle and time formatting (Formatter in L5; inputs from L3/L4)

| Context | Format | Rule |
|---|---|---|
| In-sign longitude (table) | `␣4°05′07″` | **Truncated from integer `q`**. Degrees padded with U+2007. Prime U+2032, double prime U+2033. |
| Chart L/XL | `14°22′` | Truncated |
| Chart M | `14°` | Truncated |
| Absolute longitude | `254°22′07″` | Truncated |
| Speed | `−0°07′12″/d` | Truncate the magnitude toward zero. U+2212 minus. |
| Dates | `2027-03-14` (tables), `14 Mar 2027` (prose) | From the L4 civil breakdown in the stated zone |
| Birth time | `06:42:10 · Asia/Kolkata · UTC+05:30` | Never an abbreviation alone. Adds `LMT` / `manual offset` / `war time` flags when applicable. |
| Strengths, durations | rounded to the displayed precision | Rounding is allowed only here |
| Screen reader | "14 degrees 22 minutes" | `formatSpoken*` |

**The Formatter never passes `timeZone` to `Intl`.** The L4 builder converts `jdUt` to `{calendar, y, m, d, hh, mm, ss, utcOffsetSec, zoneLabel, refKind}` with the pinned tzdb, or with the chart's resolved `TimeReference` for LMT, LAT or a fixed offset. The Formatter only lays out those fields, using catalogs for month and era names. Julian dates display correctly.

### 6.3 Spacing, layout, radii, elevation

**Spacing scale (px):** 1, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64, as tokens `--space-px` … `--space-16`.

**Layout metrics.**

| Layout metric | Comfortable | Compact |
|---|---|---|
| Window minimum | 1100×720 | 1100×720 |
| Chart header (identity + section/view bar) | 64 (28 + 36) | 56 (24 + 32) |
| Status bar | 24 | 22 |
| Toolbar (hiddenInset) | 52 | 52 |
| Sidebar (resizable 200–360) | 248 | 224 |
| Inspector (resizable 280–440) | 320 | 288 |
| Time bar | 44 | 36 |
| Panel header | 36 | 32 |
| Panel padding / gutter | 16 / 12 | 12 / 8 |
| Controls (mini/default/large) | 22/28/32 | 20/24/28 |
| Table row | 28 | 24 |

**Radii.**
- `xs` 3 (chips, tags), `sm` 5 (buttons, inputs), `md` 8 (panels), `lg` 12 (popovers), `xl` 16 (modals), `full` 9999.
- **Chart frames: 0.**

**Elevation.**
- **Light:** shadows use ink `rgb(20 18 14)`.
  - e1: `0 0 0 1px var(--border-subtle)`
  - e2: `0 0 0 1px rgb(20 18 14/.08), 0 1px 2px rgb(20 18 14/.06), 0 2px 8px rgb(20 18 14/.06)`
  - e3: `0 0 0 1px rgb(20 18 14/.08), 0 4px 12px rgb(20 18 14/.08), 0 12px 32px rgb(20 18 14/.10)`
  - e4: `0 0 0 1px rgb(20 18 14/.08), 0 8px 24px rgb(20 18 14/.12), 0 24px 64px rgb(20 18 14/.16)`
- **Dark:** lightness steps plus an inner highlight.
  - e2 on `--bg-raised`: `inset 0 1px 0 rgb(255 255 255/.04), 0 0 0 1px rgb(255 255 255/.06), 0 2px 8px rgb(0 0 0/.40)`
  - e3 on `--bg-overlay`: `inset 0 1px 0 rgb(255 255 255/.05), 0 0 0 1px rgb(255 255 255/.08), 0 12px 32px rgb(0 0 0/.50)`
  - e4: same as e3 with `0 24px 64px rgb(0 0 0/.60)`
- **Never animate `box-shadow`.**

**Z-index:** base 0, sticky 10, dropdown 100, popover 200, modal 300, toast 400, tooltip 500.

**Reflow breakpoints** (CSS px of viewport width, so they also apply under zoom, A11Y-012):

| Width | Layout |
|---|---|
| ≥ 1280 | Three chart slots, inspector docked |
| 900–1279 | Two chart slots, inspector as an overlay |
| < 900 | Single column: one chart slot, tables stacked below, inspector as an overlay |

### 6.4 Color

- `:root { color-scheme: light dark }`. The theme follows `nativeTheme` (System, Light or Dark). A print theme and an increased-contrast variant also exist.
- **Color budget per view:** outside data-viz regions, at most the accent, the Lagna saffron, and two semantic hues.

| Token | Light | Dark | Allowed meaning |
|---|---|---|---|
| `--bg-canvas` | `#FBFAF8` | `#0E0F12` | window |
| `--bg-surface` | `#FFFFFF` | `#15171C` | panels, charts |
| `--bg-sunken` | `#F4F2EE` | `#0B0C0F` | wells, headers |
| `--bg-raised` | `#FFFFFF` | `#1B1E24` | raised |
| `--bg-overlay` | `#FFFFFF` | `#22252D` | menus, tooltips |
| `--bg-hover` | `rgb(28 27 25/.08)` → `#EDEDED` | `rgb(255 255 255/.08)` → `#282A2E` | hover (1.17:1 / 1.25:1 vs surface) |
| `--bg-active` | `rgb(28 27 25/.12)` | `rgb(255 255 255/.12)` | pressed |
| `--border-subtle` | `#ECE9E4` | `#23262E` | decorative |
| `--border-default` | `#DEDAD3` | `#2E323B` | dividers |
| `--border-strong` | `#C4BEB4` | `#3D424D` | emphasis |
| `--border-control` | `#8C857A` | `#6B7180` | inputs, segment outlines (≥3:1) |
| `--text-primary` | `#1C1B19` | `#ECEDEF` | |
| `--text-secondary` | `#57534C` | `#A9ADB7` | also **all text on tints** and dimmed text |
| `--text-tertiary` | `#736D63` | `#878C96` | only on untinted surfaces listed below |
| `--text-disabled` | `#A8A298` | `#5A5F6A` | exempt |
| `--accent` | `#2F4FD8` | `#7C93FF` | interaction, focus, selection, now-line |
| `--accent-hover` / `-pressed` | `#2843C0` / `#2239A6` | `#93A6FF` / `#6A82F2` | |
| `--accent-subtle-bg` | `#EEF1FD` | `#1C2340` | selected fill (always paired with a 1px accent stroke) |
| `--on-accent` | `#FFFFFF` | `#0B0C0F` | |
| `--lagna` | `#B4500B` | `#F59E54` | **Lagna token, Lagna mark, Lagna-lord underline only** |
| `--positive` / `-bg` | `#1F7A4D` / `#E8F5EE` | `#4CC38A` / `#13291F` | exalted, meets minimum |
| `--negative` / `-bg` | `#B42318` / `#FDECEA` | `#FF7A6B` / `#33171A` | debilitated, below minimum, integrity error |
| `--caution` | `#6E6400` (olive) | `#D4C64A` | always with an icon and text: approximate time, LMT, Moshier |
| `--chart-fill` | `#FFFFFF` | `#15171C` | |
| `--chart-frame` | `#57534C` | `#A9ADB7` | outer square |
| `--chart-line` | `#8C857A` | `#646A77` | internal lines (≥3:1) |

**Data-ink ramp** (BAV 0–8, Shadbala segments, heat). It is neutral and derived from `--text-primary` via `color-mix`. It **never uses the accent**.

| Theme | α steps | Darkest step |
|---|---|---|
| Light | 0, .05, .10, .15, .21, .28, .35, .43, .51 | `#8B8B8A` |
| Dark | 0, .05, .09, .13, .17, .21, .25, .29, .33 | `#5C5E62` |

- `--text-primary` on the darkest step measures **5.05:1** (light) and **5.55:1** (dark). Text never flips colour.
- Values ≥ 5 also get weight 600.

**SAV tint thresholds** are settings, because they are school-dependent. Defaults:

| SAV | Tint |
|---|---|
| ≥ 32 | positive 18% |
| 28–31 | positive 9% |
| 25–27 | none |
| 22–24 | negative 8% |
| ≤ 21 | negative 15% |

Text on these tints uses `--text-primary` or `--text-secondary`, never tertiary.

**Graha hues** ("Classical hues", default **off**) render only as 6 px dots or 2 px underlines, never as text colour.

| Graha | Light | Dark |
|---|---|---|
| Su | `#C8641E` | `#F0954A` |
| Mo | `#8A97A8` | `#C3CCD8` |
| Ma | `#C93A3A` | `#F07272` |
| Me | `#23895E` | `#52C08E` |
| Ju | `#B98A12` | `#E6BE4C` |
| Ve | `#B0629E` | `#DE9ACB` |
| Sa | `#3A4A8C` | `#8C9BE0` |
| Ra | `#5E626C` | `#9AA0AB` |
| Ke | `#8A6A4E` | `#C4A285` |

**Verified contrast** (WCAG relative luminance, computed during synthesis):

| Pair | Light | Dark |
|---|---|---|
| primary / surface | 17.21 | 15.31 |
| secondary / surface | 7.64 | 7.98 |
| tertiary / surface · canvas · sunken | 5.13 · 4.91 · 4.58 | 5.31 · 5.68 · 5.79 |
| tertiary / raised · overlay | 5.13 · 5.13 | 4.95 · 4.54 |
| **tertiary / hover tint** | **4.38 (fails)** | **4.26 (fails)** |
| primary at 40% opacity / surface | **2.49 (fails)** | — |
| accent / surface | 6.50 | 6.38 |
| accent / accent-subtle-bg | 5.77 | 5.48 |
| lagna / surface | 5.13 | 8.45 |
| lagna / 7% accent selection | 4.63 | — |
| positive · negative · caution / surface | 5.32 · 6.57 · 6.02 | 8.09 · 7.04 · 10.23 |
| chart-line / surface (non-text) | 3.65 | 3.30 |
| border-control / surface (non-text) | 3.65 | 3.67 |

The rows marked as failing are why the rules above exist: text on any tint uses `--text-secondary` or stronger, and dimmed text never uses opacity. A **CI contrast lint** composites every tint (hover, selected, SAV, heat) over every surface and checks every declared text pair at ≥ 4.5:1 and every non-text pair at ≥ 3:1, in both themes and increased contrast. De-emphasized non-text (fills, hatches, dots and bar segments at 40%) is declared "inactive" under WCAG 1.4.11 and exempted explicitly by name in the lint; structural lines are never exempt.

### 6.5 State visuals and focus

States must never share a visual.

| State | Visual |
|---|---|
| Hover | neutral `--bg-hover` tint |
| Selected | `--accent-subtle-bg` fill **plus** a 1px inner `--accent` stroke (or `inset 2px 0 var(--accent)` on rows) |
| Focus-visible | `outline: 2px solid var(--accent); outline-offset: 2px`. Inset contexts use `−2px`. Clipping round elements use a double box-shadow ring. SVG houses use a 2px inner ring, clipped to the house. |
| Aspected (dṛṣṭi target) of the selected graha | 45° hatch, 1px `--text-tertiary` lines at 6px pitch, 35% opacity, plus a small aspect glyph. **Never an accent fill.** |
| Current daśā | 1px `--accent` outline plus a "Now" label. No fill. |
| Now line | 1px `--accent` plus a 6px caret plus a "Now" text label |
| Cursor ≠ now pill | `--bg-raised` with `--text-primary` text, a 2px accent left bar and text |
| Lens / focus de-emphasis | fills, hatches, dots and bar segments at 40%; structural lines unchanged; text switches to `--text-secondary` |

### 6.6 Motion

| Token | Value | Use |
|---|---|---|
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | most |
| `--ease-enter` | `cubic-bezier(0.16, 1, 0.3, 1)` | menus and popovers in |
| `--ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | out |
| `--dur-quick` | 80 ms | hover, press colour |
| `--dur-fast` | 120 ms | tooltip, menu, popover enter |
| `--dur-base` | 180 ms | panel collapse, inspector slide |
| `--dur-slow` | 240 ms | modal, sheet |

- Exit takes 0.66× the enter duration.
- Animate **only** `opacity` and `transform`. No bounce, no press-scale.
- Tooltips appear after a 400 ms delay, then instantly for 800 ms after one closes.
- **Data changes (varga, style, chart, theme, profile) are instant: 0 ms, no crossfade.**
- Nothing animates during resizing or scrubbing.
- Facts that change after an edit, a nudge or a profile switch get a 300 ms highlight flash. Numbers themselves never animate.
- **Reduced motion:** all durations go to 0, except opacity fades capped at 80 ms. No translation. `scroll-behavior: auto`.
- No spinner for work under 300 ms. A skeleton appears only after 150 ms, in the affected panel.

### 6.7 Icons and glyphs

- **Icon grid:** 16 px, 1.5 px stroke (1.25 px at 12 px), round caps. Sizes 12/16/20. Colour `--text-secondary`, active `--text-primary`.
- **Graha glyphs**, the warning sign and the check mark are **SVG symbols** on the same grid. Never use font or emoji code points such as ♂ ♀ ⚠ ✓, which can fall back to Apple Color Emoji.
- **Marker letters** R, C, D and `vgt` use Inter.

### 6.8 Chart geometry

**6.8.1 Shared rules.**
- **Size and coordinates:**
  - Each chart is an `<svg>` with `viewBox` equal to its CSS pixel size.
  - Side `s = 12·floor((min(w,h) − 16)/12)`, so every structural vertex lands on an integer CSS pixel.
  - Geometry is computed in L4 from normalized coordinates.
- **Snapping:**
  - `snapStroke(v, dpr, w)`: odd device widths snap to `floor + 0.5`, even widths to `round`.
  - Baselines snap with `round(y·dpr)/dpr`.
  - Re-snap on a DPR change, detected with `matchMedia('(resolution: Xdppx)')`.
- **Strokes:**
  - Frame: 1px `--chart-frame`. Internal lines: 1px `--chart-line`.
  - All orthogonal internal lines form **one** `<path>` with `crispEdges`.
  - Diagonals (North diagonals, East corner diagonals) form a **separate** `<path>` with `geometricPrecision`.
  - `vector-effect: non-scaling-stroke`.
- **Baselines** are explicit: `centerY + 0.364·fontSize`, snapped. Never use `dominant-baseline`.
- **Layer order:**
  1. house fills (state)
  2. dṛṣṭi hatch
  3. lines
  4. Lagna marks
  5. sign/house numbers
  6. tokens
  7. Lagna-lord underline and Chandra ring
  8. focus ring
- **There is no DOM hit layer.** All chart nodes have `pointer-events: none` except the `<svg>`. One delegated listener hit-tests in JS against Scene geometry: token boxes first, then point-in-convex-polygon for houses.
- **Size classes** (by s):

  | Class | s | Abbreviation | Degree | Sign number | Minimum font | Markers |
  |---|---|---|---|---|---|---|
  | XS | < 216 | 10/600 | hidden | 9/500 | 9 (10 at DPR 1) | R |
  | S | 216–323 | 11/600 | tooltip | 9/500 | 9 (10 at DPR 1) | R C |
  | M | 324–443 | 12/600 | `14°` 10/400 | 10/500 | 10 | R C ↑ ↓ |
  | L | 444–599 | 13/600 | `14°22′` 11/400 | 11/500 | 10 | R C ↑ ↓ |
  | XL | ≥ 600 | 14/600 | `14°22′` 12/400, optional nakshatra-pada | 12/500 | 11 | R C ↑ ↓ |
  | Print | s = 312 px (82.55 mm) | 8.5 pt/600 | 7 pt | 7 pt | 6.5 pt | R C ↑ ↓ |

- **Token anatomy:** `[dot?] Abbr [markers] U+2009 degree`.
  - Abbreviation: weight 600, `--text-primary`. The Lagna's "As" uses `--lagna`.
  - Markers: superscript at 0.68 em, weight 600, `--text-secondary`. **Absolute px `dy` is computed in L4**: the raise is −0.42·0.68·F and the reset is the matching value. Never use em-relative `dy` across tspans of different sizes.
  - Degree: 0.85 em, weight 400, `--text-secondary`, tabular.
- **Markers:**
  - `R` retrograde (never on mean nodes; `D` on a true node that is momentarily direct).
  - `C` combust. Lunar asta shows no `C`; it appears in the table as "near Amavasya".
  - `↑` exalted and `↓` debilitated, as SVG symbols, **on by default at M and above**.
  - Yuddha, vargottama and gandanta appear in the table and inspector only.
- **Abbreviations:**

  | Set | La | Su | Mo | Ma | Me | Ju | Ve | Sa | Ra | Ke |
  |---|---|---|---|---|---|---|---|---|---|---|
  | Latin ★ | As | Su | Mo | Ma | Me | Ju | Ve | Sa | Ra | Ke |
  | Devanagari | ल | सू | चं | मं | बु | गु | शु | श | रा | के |

  - Signs (Latin): `Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi`. North charts use numerals 1–12.
- **Token classes:**
  - Primary: As and the grahas.
  - Secondary (hidden ★): Md, Gk, HL, GL, AL, A2…A11, UL. Weight 500, `--text-tertiary`, 0.85×.
  - Overlay: transit and partner tokens. Weight 500, `--text-secondary`, with a 4 px hollow-ring prefix.
- **Order within a cell:** As first, then ascending in-sign longitude. Classical order (Su…Ke) is an option.
- **Orientation aids (default on):**
  - The **Lagna-lord token** gets a 2 px `--lagna` underline. In vargas, this is the varga-lagna's lord.
  - A **hollow Chandra ring** marks the Moon's house.
  - The **caption** reads, for example, `Lagna Le 12°04′ · lord Su in 9 · Moon Ta 3`.
- **Caption** for every style, always showing the same settings: name, varga and its scheme, date/time with zone and offset, place and coordinates, ayanamsa name and value, node type and house system.
  - North: above the chart. South: centre block. East: centre cell at 0.85×.

**6.8.2 North Indian** (fixed houses, rotating signs; house 1 at the top, houses run anticlockwise).

Vertices at s = 1:
- Corners: A(0,0), B(1,0), C(1,1), D(0,1).
- Edge midpoints: T(.5,0), R(1,.5), Bm(.5,1), L(0,.5).
- Centre: O(.5,.5).
- Quarter points: P1(.25,.25), P2(.75,.25), P3(.75,.75), P4(.25,.75).

Lines: the outer square, diagonals A–C and B–D (in the diagonal path), and the inner diamond T–R–Bm–L (in the diagonal path).

| House | Polygon | Content anchor | Sign-number anchor |
|---|---|---|---|
| 1 | T P2 O P1 | (.500,.235) | (.500,.445) |
| 2 | A T P1 | (.250,.085) | (.250,.205) |
| 3 | A P1 L | (.085,.250) | (.205,.250) |
| 4 | L P1 O P4 | (.235,.500) | (.445,.500) |
| 5 | L P4 D | (.085,.750) | (.205,.750) |
| 6 | D P4 Bm | (.250,.915) | (.250,.795) |
| 7 | Bm P4 O P3 | (.500,.765) | (.500,.555) |
| 8 | Bm P3 C | (.750,.915) | (.750,.795) |
| 9 | C P3 R | (.915,.750) | (.795,.750) |
| 10 | R P3 O P2 | (.765,.500) | (.555,.500) |
| 11 | R P2 B | (.915,.250) | (.795,.250) |
| 12 | B P2 T | (.750,.085) | (.750,.205) |

- **Content region:** the polygon minus the sign-number zone, inset by 0.012·s.
  - In triangles, the sign-number box spans depth **0.19–0.22**, where the chord is ≥ 0.06·s.
  - A test asserts that the numeral's bounding box stays inside its polygon at every size class.
- **Lagna mark:** house 1 at the top plus the As token.

**6.8.3 South Indian** (fixed signs, clockwise from Pisces in the top-left). 4×4 grid with cell size `c = s/4`; the centre 2×2 is the caption.

| Row \ Col | 0 | 1 | 2 | 3 |
|---|---|---|---|---|
| 0 | Pi | **Ar** | Ta | Ge |
| 1 | Aq | caption | caption | Cn |
| 2 | Cp | caption | caption | Le |
| 3 | Sg | Sc | Li | Vi |

- **Lagna mark:** two parallel 1 px `--lagna` hairlines across the Lagna cell's top-left corner, at 0.20c and 0.27c, plus the As token leading the cell.
- **Cell furniture:**
  - Sign abbreviation: 10/500 tertiary, bottom-left, on at L and above.
  - Bhava number: bottom-right, toggle.
  - The top-left corner is reserved for the Lagna mark.
- **Content box:** inset 0.08c at the top and sides, 0.20c at the bottom.
- **Overlay lane:** the bottom 40% of the content box, right-aligned.

**6.8.4 East Indian** (SHOULD; fixed signs, anticlockwise from Aries at top-middle). 3×3 grid with `t = s/3`; each corner cell is split diagonally from the outer corner to the inner corner.

| Sign | Polygon | Anchor |
|---|---|---|
| Ar | rect (⅓,0)–(⅔,⅓) | (.500,.167) |
| Ta | (0,0)(⅓,0)(⅓,⅓) | (.236,.098) |
| Ge | (0,0)(⅓,⅓)(0,⅓) | (.098,.236) |
| Cn | rect (0,⅓)–(⅓,⅔) | (.167,.500) |
| Le | (0,⅔)(⅓,⅔)(0,1) | (.098,.764) |
| Vi | (0,1)(⅓,⅔)(⅓,1) | (.236,.902) |
| Li | rect (⅓,⅔)–(⅔,1) | (.500,.833) |
| Sc | (⅔,⅔)(⅔,1)(1,1) | (.764,.902) |
| Sg | (⅔,⅔)(1,⅔)(1,1) | (.902,.764) |
| Cp | rect (⅔,⅓)–(1,⅔) | (.833,.500) |
| Aq | (1,0)(1,⅓)(⅔,⅓) | (.902,.236) |
| Pi | (⅔,0)(1,0)(⅔,⅓) | (.764,.098) |

- Triangle anchors are incentres.
- **Lagna mark:** a 1 px inner `--lagna` stroke (clip technique) plus the As token.

**Golden orientation tests:**
- North: house 1 at the top, house 2 at the top-left.
- South: Aries at row 0, column 1.
- East: Aries at top-middle, Taurus in the top-left upper triangle.

### 6.9 Packing tokens into a house

This is a pure, deterministic packer in L4, memoized on `(regionId, styleId, s, sizeClass, tokenKeys)`.

- **Widths** are arithmetic, from Inter Tab advance tables. There is no DOM measurement.
- **The abbreviation size is uniform across the whole chart.** It changes only with the size class.
- **Degradation is per house, in this order:**
  1. degree detail: deg + min → deg → none;
  2. rows: 1…max;
  3. the first k tokens plus a `+n` chip (10/600, `--text-secondary`, `--bg-sunken` pill), with the full list in the tooltip and inspector.

  A dropped degree remains in the token's tooltip.
- **Rows** are bands centred on the anchor and clamped inside the convex region. Each band's width is the minimum chord across the band.
- **Stress fixtures** (no overlap, no clipping, deterministic):
  - 7 grahas plus As in North house 2;
  - 6 in North house 1;
  - 5 in East Ta;
  - 9 grahas plus As and 6 secondary tokens in one South cell.
- **Cost:** ≤ 0.3 ms per chart scene.

### 6.10 Chart interaction

- **Hover and linked highlight:**
  - The delegated handler writes `root.dataset.hoverGraha` and `hoverHouse`, only when the value changes. They are cleared on `pointerleave` and window `blur`.
  - CSS rules set both `fill` (SVG) and `color` (HTML).
  - The same handler notifies imperative subscribers (the Canvas timeline), which redraw within one rAF.
  - **No React render occurs.**
- **Tooltip:** one shared element, moved by `transform`. Its content is `houseSummaries[id]`, built lazily: sign and bhava, lord and placement, SAV, and occupants with full degree and nakshatra-pada.
- **Selection:** a click locks it, Esc clears it. It lives in a tiny store `{kind, id}` that is separate from chart data.
- **Overlays** are view preferences and never part of chart data: SAV numbers, bhava numbers, transits, arudhas, secondary points, Chandra ring.
  - A chalit shift shows a `→` marker in the tooltip and inspector only.
- **Aspect display:** graha drishti targets of the focused graha are hatched. Aspect lines are never drawn. A rashi-drishti mode is available. Partial strengths appear only in the inspector.

### 6.11 Components

**6.11.1 Planet table.**
- **Rows** are canonical and not sortable by default: As, Su … Sa, then a divider, Ra, Ke, then a collapsed group of secondary points.
- **Styling:** no zebra striping; 1 px subtle dividers; sticky 28 px header at 11/500 tertiary.

| Column | Width | Align | Content |
|---|---|---|---|
| Graha | 72 | left | `Ju` 600, plus the name when wide |
| Rashi | 60 | left | abbreviation or name (setting) |
| Longitude | 88 | right | `14°22′07″`, truncated from `q`, aligned on ° |
| Nakshatra | 136 | left | IAST with `lang="sa-Latn"`, ellipsis |
| Pada | 32 | center | 1–4 |
| Star lord | 40 | left | |
| House | 48 | right | `5`, or `5 → 6` when the bhava differs |
| Owns | 48 | left | |
| Dignity | 100 | left | Exalted · Moolatrikona · Own · Gt friend · Friend · Neutral · Enemy · Gt enemy · Debilitated, plus the precedence footnote. Colour (positive/negative) is used **only** on Exalted and Debilitated, always alongside the text. |
| Karaka | 44 | left | 8-scheme or 7-scheme labels |
| State | 72 | left | `R` `S` `C` `Yd` `Vg` `Gd` as 11/600 tags on `--bg-sunken` |
| D9 | 40 | left | sign, plus ↑/↓/MT glyph |
| Speed / Abs λ / Lat | — | right | hidden ★ |

- Hovering a row sets the hover dataset, which lights up the graha everywhere.
- Column visibility and order are view preferences.

**6.11.2 Dasha timeline.** Canvas 2D at DPR scale for the bands. DOM is used only for the now-line, the cursor, the readout pill and a focus overlay.

| Row | Height | Font |
|---|---|---|
| Axis | 24 | 11/500, tabular |
| MD | 28 | 12/600 |
| AD | 24 | 11/600 |
| PD | 20 | 11/500 |
| SD | 18 | 10/500 |


- **Level of detail:** a level renders only if its median visible segment is ≥ 6 px.
- **Labels by segment width:**

  | Width | Label |
  |---|---|
  | ≥ 24 px | `Ju` |
  | ≥ 96 px | `Ju · 2027-03` |
  | ≥ 200 px | full name and range |

- **Segment fills** alternate between surface and sunken, with 1 px subtle separators and radius 2. Past segments use tertiary text.
- **Current chain:** 1 px accent outline, accent text at weight 600, and a "Now" label.
- **Axis ticks:** the first of {100y, 50y, 20y, 10y, 5y, 1y, 6mo, 3mo, 1mo, 1w, 1d, 6h, 1h} that gives ≥ 64 px spacing.
- **Interaction:** drag or scroll pans. ⌘-scroll or pinch zooms, anchored at the cursor, across 120 y to 1 h. No inertia.
- **Header** states the year length, the zone, and the birth-time sensitivity in days per minute.
- **Accessible alternative:** a virtualized tree-grid.

**6.11.3 Ashtakavarga grid.**
- **Rows:** Su…Sa, then a 2 px rule, then SAV. There is no Lagna-recipient BAV row in v1.
- **Columns:** 12 signs, or houses from the Lagna (toggle), then Σ.
- **Cells:** 34×28 (comfortable) or 28×24 (compact). Values 13/500, tabular, on the data-ink ramp.
- **Column header:** sign plus the bhava number. The Lagna column has a 2 px `--lagna` top bar.
- **Σ column** uses the **table-integrity** check: on a match, value plus a check symbol; on a mismatch, `--negative` with a warning symbol and the tooltip "Expected 48: data integrity error".
- **Drill-down:** an 8×12 prastara dot matrix. Filled 5 px dots in `--text-primary`; absent ones as rings in `--border-control`.

**6.11.4 Strength bars (Shadbala).**
- **Row:** 28 px. Graha, stacked bar, total in rupas, required, ratio (e.g. `1.14×`).
- **Segments:** Sthana, Dig, Kala, Cheshta, Naisargika, Drik, filled from data-ink ramp steps 8, 6, 4, 3, 2, 1. Each has a 1 px `--border-control` outline and a 2 px surface gap, and is labelled in a legend and on hover.
- **The net total is drawn.** Positive components stack from 0. Negative Drik (and yuddha deductions) are drawn as a **hatched deduction running leftward from the stack's end**, so the solid end equals the total.
  - Domain: `[min(0, Σneg), ceil(max(Σpos, required))]`.
- **Required minimum:** a 1×14 px `--text-primary` tick.
- **Ratio:** ≥ 1 shows in primary with a check symbol; < 1 shows `--negative` text. **Bars are never coloured red or green.**
- **Viṃśopaka:** a 0–20 bar with ticks at 5, 10 and 15. Bhava bala uses the same anatomy.

**6.11.5 Inspector and provenance.** The inspector follows the focus.
- **Sections:** summary; classical facts (lordship, structured dignity, nakshatra and lord chain, aspects given and received); strengths; the Why stack; related; notes.
- **⌥-hover provenance** shows the raw → derived chain with **17-significant-digit** doubles, ayanamsa value and flags, jdUt, ΔT, Swiss Ephemeris version and files.
- **Copy raw** copies the L2/L3 JSON slice, in monospace 12/18.

**6.11.6 App shell.**
- **Shell:** exactly the canonical regions and heights of §5.3 (VIS-025). The toolbar holds only the traffic lights, the tab strip and the ⌘K field. The native name lives in the chart header identity row (`--text-2xl`); the varga picker, style, slots, lens and density controls live in the section/view bar.
- **Chart wall layouts:** 1, 1+2, 2×2, 3×2. Each cell is quantized so that s is a multiple of 12.
- **Time bar:** scrubber with Now and Birth anchors and the cursor pill (§5.6).

### 6.12 Print

- **Print composes a dedicated report** in a hidden `BrowserWindow` exported with `printToPDF`. It never prints the live screen.
- **Page:** A4 or Letter by locale, 12 mm margins.
- **Print theme:** `color-scheme: light`. Black frame and lines at 0.5 pt (frame 0.75 pt). Black text with grey secondary and tertiary. **The Lagna is distinguished by its mark and the As token**, not by colour. Only heat cells keep their tint (`print-color-adjust: exact`).
- **Charts:** 82.55 mm (s = 312 px).
- **Layout rules:** `break-inside: avoid` for charts and rows; repeated table headers.
- **Fonts:** bundled OFL fonts are embedded.
- **Default content:**
  - header with native and birth data (zone and offset), place with coordinates, and all profile settings;
  - D1, D9, Chandra and D10 in a 2×2 grid;
  - planet table;
  - MD/AD for ±20 years;
  - the per-page footer and the Calculation details block of §5.4.15.

---

## 7. Performance

### 7.1 Budgets

Measured as p95 on an Apple M1 with 8 GB as the reference machine. The floor machine is a 2019 Intel i5 MBP13.

| ID | Interaction | Reference | Floor | Measured from → to |
|---|---|---|---|---|
| B1 | Cold launch → Home interactive (Keychain prompt excluded; locked state shown during prompt). "Interactive" means the library list and the palette accept input. The Today panel fills within B1 + 300 ms into reserved layout, with no shift. | 800 ms | 1400 ms | `process.getCreationTime()` → `jy:home:interactive` |
| B2 | Window visible, no white flash | 350 ms | 700 ms | → `ready-to-show` (window `backgroundColor` = theme canvas) |
| B3 | Worker warm-up (WASM + ephemeris files), off the critical path | 150 ms | 300 ms | |
| B4 | Core chart compute (placements, all vargas, bhava, panchanga at birth, Vimshottari L1–3, AV) | 5 ms | 10 ms | worker bench |
| B5 | Extended compute (shadbala, yogas, Jaimini, panchanga end times) | 20 ms | 40 ms | worker bench, background priority |
| B6 | Open chart → first chart paint | 50 ms cached / 100 ms cold (decrypt + compute) | 100 / 150 ms | click → `jy:chart-open:painted` |
| B7 | Varga / style / slot / lens switch; focus highlight | ≤16 ms to paint, ≤6 ms main thread, **no IPC** | ≤16 ms, ≤10 ms | key → painted |
| B8 | Hover / linked highlight | next frame, **0 React renders** | same | Profiler |
| B9 | Dasha level expansion (constant-year modes) | 1 ms | 2 ms | renderer, sync |
| B10 | Transit scrub (R39): per frame, positions and their sign/house/nakshatra facts only; panchanga, kalams, ledger and inspector on settle (≥ 150 ms idle) | worker ≤1 ms/frame; ≥58 fps median; 0 LoAF > 50 ms over a 5 s scrub, measured with the Panchanga panel visible | ≤2 ms; ≥50 fps | |
| B11 | Transit timeline window | 5 y all bodies ≤50 ms warm; longer streamed in chunks ≤4 ms | ≤100 ms | |
| B12 | Palette open / keystroke | 50 ms / 16 ms | 80 / 25 ms | |
| B13 | Library filter over the chart index (10k) / place search | 16 ms / 10 ms per keystroke | 25 / 16 ms | |
| B14 | Intake live preview (Lagna and Moon facts) | 30 ms per keystroke | 50 ms | |
| B15 | Why L1 / L3 | 30 / 80 ms | 50 / 120 ms | |
| B16 | PDF report, 8 pages | 1.5 s | 3 s | |
| B17 | Derived-facts index (SHOULD): index node set per chart; full rebuild of 10k charts, only after an engine or profile change, cancellable and progressive; incremental update on save | ≤ 1 ms per chart; ≤ 30 s full rebuild | ≤ 2 ms; ≤ 60 s | microbenchmark; Worker B |
| B18 | Memory, 5 charts open (R37) | renderer main-thread JS heap ≤ 120 MB; whole app (all processes) ≤ 400 MB; worker LRU ★ 32 MB; ≤ 5 MB derived data per tab | heap ≤ 150 MB; app ≤ 500 MB | `performance.memory` / `app.getAppMetrics()` |
| B19 | Scene build + commit per chart | ≤1 ms | ≤2 ms | (replaces node-count caps) |

### 7.2 Techniques

1. **Topology:** compute in Worker A, which is warmed at startup. Background work runs in Worker B in chunks ≤ 4 ms; keystroke work is never queued behind it. The place index is lazy-loaded in Worker B, its queries jump the queue, and it is unloaded after 60 s idle. There is no third worker.
2. **Batching:** one WASM call batch per instant for all bodies. One RPC per request. `register` the input and profile once and reference them by hash.
3. **Laziness:**
   - Computed at open: L1–L3 core.
   - Background: extended nodes, prioritized by visible panel.
   - On demand: dasha levels 4–6, generated per visible range.
   - Stability windows for D45/D60 are computed only when shown.
4. **Rendering discipline:**
   - Hover via dataset + CSS + imperative subscribers.
   - Pointer loops (scrub, pan, resize) write to refs, and a single rAF draws.
   - React sees only committed results.
   - An external store with selectors (`useSyncExternalStore`); context carries only static values.
   - React Compiler or `memo` on leaves, with stable keys (`graha:ju`, `house:3`).
   - `startTransition` for heavy panels; selection stays urgent.
5. **Containment:** `contain: layout paint` on chart cards. `content-visibility: auto; contain-intrinsic-size: auto 480px` on off-screen panels. Layout is read only through a `ResizeObserver` coalesced into rAF.
6. **Virtualization:**

   | Surface | Strategy |
   |---|---|
   | Library | fixed 28 px rows, overscan 8 |
   | Dasha tree | fixed 24 px rows, overscan 8 |
   | Ledgers, yoga lists | measure once and cache |
   | Timeline canvas | binary search per level, O(log n + k) |
   | Small tables (≤ 20 rows) | not virtualized |

7. **Scrub format is stable.** The degree format stays fixed while scrubbing (tabular figures keep widths constant), so the packer never re-flows on settle.
8. **Fonts:** bundled, `block`, preloaded Inter. The first scene waits on a cached `document.fonts.load('600 13px Inter')`. If the 300 ms fallback fires, caches are invalidated on load.
9. **Bundle:**
   - Vite/esbuild targeting the pinned Chromium, with no polyfills.
   - Initial renderer JS ≤ 550 KB minified (raw). CSS ≤ 25 KB. Preload ≤ 5 KB. WASM ≤ 800 KB. A bundle analysis asserts no `astro/` or `jyotish/` runtime module in the renderer chunk graph.
   - Code-split: dasha timeline, AV, Shadbala, transit, report/PDF, settings, intake + gazetteer.
   - **Banned:** moment, full lodash, full d3, chart libraries, CSS-in-JS runtimes.
   - A `size-limit` CI gate plus measurement of V8 compile time and code-cache hit rate in the cold-start flow.
10. **Electron:**
    - `show: false`, shown on `ready-to-show`. `backgroundColor` follows the theme. `titleBarStyle: 'hiddenInset'`. `backgroundThrottling: true`.
    - The live clock and playback stop on `visibilitychange: hidden` and `powerMonitor` `suspend`.
    - Startup order:
      1. Register `open-file`.
      2. `whenReady`.
      3. Set the menu.
      4. Create the window.
      5. Unwrap the DEK.
      6. Decrypt the index.
      7. Home.
    - Sidebar vibrancy is off under `prefers-reduced-transparency`.

### 7.3 Measurement and CI policy

- **Marks:** `jy:<flow>:<phase>`. The `painted` mark is set in a MessageChannel callback after rAF, and `performance.measure` is called **inside** that callback. Marks are cleared after each measurement and carry a per-flow ID.
- **Observers:** `long-animation-frame`, `event` (durationThreshold 16), `longtask`.
- **Dev HUD** (⌃⌥⌘P): p50/p95 per measure, FPS, frame-time histogram, LoAF count, heap, per-process CPU and memory.
- **React Profiler tests:** a hover sweep causes 0 renders. A varga switch re-renders only the chart panels.
- **CI on every PR:** kernel microbenchmarks (B4, B5, B9, B19, packer, and B17's per-chart cost once the index ships), run as a same-runner A/B against main. A run fails if the median regresses > 10%, using ≥ 50 iterations or a bootstrap confidence interval. Absolute budgets do **not** gate PRs (shared runners are noisy).
- **Release gate**, on the reference hardware: Playwright `_electron` flows (cold start, chart switch ×50, varga cycle, 5 s scrub with the Panchanga panel visible, memory with 5 charts). p95 is checked against the absolute budgets with 15% tolerance, and traces are attached to the release.

---

## 8. Accessibility

1. **Contrast.**
   - Text is ≥ 4.5:1 and non-text structure (chart lines, control borders, focus ring, bar segment outlines) is ≥ 3:1, in both themes. De-emphasized fills, hatches, dots and bar segments are "inactive" and explicitly exempt; the focused/related set always meets 3:1 and 4.5:1.
   - The CI lint composites every tint over every surface.
   - `prefers-contrast: more` maps:
     - tertiary → secondary;
     - chart-line → chart-frame;
     - borders up one step;
     - selection fill to 12% with a 1 px accent stroke.
2. **Color is never the only signal.**
   - Dignity is text plus a glyph.
   - R, C and D are letters.
   - The current dasha has a "Now" label.
   - AV cells show numbers, with weight 600 at ≥ 5.
   - The Lagna has its mark and the As token.
   - Integrity errors use an icon plus text.
   - Dṛṣṭi uses a hatch.
   - Caution uses an icon plus text.
3. **Dimming.** Lens and focus de-emphasis never lowers text below 4.5:1; dimmed text uses `--text-secondary`.
4. **Keyboard.**
   - Every function is reachable by keyboard. Tab order follows §5.3 (chart tabs: toolbar → chart header → canvas → time bar → inspector → status bar; Home: toolbar → sidebar → list → preview → status bar).
   - **Each chart is one tab stop** with roving focus over its houses: ←/→ in bhava order, ↵ or Space selects (`aria-pressed`), Esc clears.
   - Focus returns to the equivalent element after a varga or view switch.
   - Hit targets are ≥ 24×24 CSS px.
5. **Chart semantics.**
   - The `<svg>` has `role="group"`, `aria-roledescription="chart"`, and a label naming the varga, style and Lagna.
   - Each house is a `role="button"` with a label: house, sign, lord and its placement, then occupants with degrees, retrograde and combust.
   - Tokens are `aria-hidden`.
   - A visually hidden ordered list mirrors the chart. "Copy chart as text" produces the same string. L4 emits structured **a11y descriptors** (template keys plus IDs and numbers, never strings); one ui-side `formatA11y()` renders the hidden list, every `aria-label` and "Copy chart as text" from the same descriptors (INV-045 covers them).
6. **Language.** IAST runs use `lang="sa-Latn"`. Devanagari runs use `lang="sa-Deva"` (or `hi`). Speech uses the spoken formatters, never `°′″`.
7. **Live regions.**
   - Polite: varga switch ("Navamsha, D9"), and scrub results after a 500 ms settle.
   - Assertive: integrity errors and blocking diagnostics.
8. **Canvas timeline.** The canvas is `aria-hidden`. A focusable overlay with `role="tree"` owns its items and uses `aria-activedescendant`, and a DOM ring shows the focused segment. The tree-grid view is the full equivalent.
9. **Motion and transparency.** `prefers-reduced-motion` and `prefers-reduced-transparency` are honored (§6.6, §7.2).
10. **Zoom and text size.**
    - ⌘+ and ⌘− go through `setZoomLevel`, and charts re-quantize.
    - Text scales to **200%** with reflowing layout, using the breakpoints of §6.3 (single column below 900 CSS px, inspector as an overlay). Tests run at 150% and 200% zoom at the minimum window size. Chart glyphs scale independently.
11. **Screen-share safety and color vision.**
    - Presentation mode never relies on low-contrast dimming.
    - Under deuteranopia, protanopia and tritanopia simulation, every semantic pair (positive/negative, accent/lagna, caution/negative, selection/hover) keeps ΔE00 ≥ 15, checked in CI.

---

## 9. Acceptance checklist

**How to use this checklist.**
- Each row must be verifiable by reading code or running a test.
- **Priorities:**
  - **MUST** blocks the release of the milestone the row is assigned to (§10).
  - **SHOULD** is planned for v1 and can be waived only with a written reason.
  - **COULD** is optional or explicitly post-v1.
- "Ref" points to the section, invariant (INV), oracle (ORC) or ledger row (R) that defines the expected behaviour.
- An item passes only when its test exists in the repository and runs in the gate named in §3.3 or §7.3.
- **VER** rows (§9.9) are verification tasks for VERIFY items. A VER row passes when the citation and a worked-example fixture are in the repository and the fixture passes.
- **Totals:** 267 rows, of which 225 MUST, 39 SHOULD and 3 COULD. By prefix: CAN 77 (61/15/1), ARCH 33 (31/2/0), SEC 19 (19/0/0), TST 12 (9/2/1), UX 50 (42/8/0), VIS 27 (26/1/0), PERF 15 (14/1/0), A11Y 13 (13/0/0), VER 21 (10/10/1).

### 9.1 Computational canon (CAN)

| ID | Pri | Statement | Ref |
|---|---|---|---|
| CAN-001 | MUST | Each longitude used for a discrete fact is quantized once as `q = round(λ·3 600 000) mod 1 296 000 000`. Sign, nakshatra, pada, varga, tithi, karana and yoga indices all come from `q` by integer division. | §2.0, INV-002 |
| CAN-002 | MUST | Every classification interval is half-open `[start, end)`. No epsilon constant appears in classification code under `jyotish-core/` or `jyotish/`. | §2.0 |
| CAN-003 | MUST | ORC-V-D passes: Cn 3°20′ → D9 Le; Le 6°40′ → D9 Ge; Ar 23°20′ → D9 Sc and D27 Cp; Ta 6°40′ → D9 Pi; Ta 2°13′20″ → D27 Vi; Ta 1°20′ → D45 Li; Ta 4°40′ → D45 Pi. The harness shows that naive float binning fails at least one case, and the constructive boundary sweep matches the integer method everywhere, asserting the generator's count rather than a hard-coded number. | §2.0, ORC-V-D |
| CAN-004 | MUST | `norm` returns a value in [0, 360) for every finite double, including −0, 360, 720 and −1e-15. Integer modulo goes through one non-negative `mod` helper. | INV-001 |
| CAN-005 | MUST | Swiss Ephemeris body constants are mapped privately inside `astro/`. Jyotish graha IDs never equal SE constants and never pass through them. | §2.4, §4.2 |
| CAN-006 | MUST | Under the default profile each sign has exactly one lord. Dual lordship of Sc and Aq is read only by Jaimini modules, behind a profile flag. | §2.9, §2.28 |
| CAN-007 | MUST | Civil time → UT uses the bundled, pinned tzdb with backzone. The `time` package never calls `Intl`, never uses local-time `Date` methods, and never reads the host zone. | §2.1 |
| CAN-008 | MUST | A DST gap or fold returns a blocking `tz.gap` or `tz.fold` diagnostic carrying both candidate instants. The resolver never picks one silently. | INV-012, ORC-T2 |
| CAN-009 | MUST | `TimeReference` is exactly the §4.4 union (`zone`, `offset`, `lmt` with offset = lonDeg/15 h, `lat`, `ut`, `ishtakala`), and `ResolvedMoment.method` uses the same literals. `zone`, `offset`, `lmt` and `ut` are MUST. The kind and the applied offset are frozen into ResolvedMoment. | §2.1, §4.4 |
| CAN-010 | SHOULD | L1b computes local apparent time, equation of time and ishtakala from the ephemeris. Ishtakala is `{vedicDayDate, ghati, vighati}` counted from that Vedic day's sunrise (the previous civil date for a pre-dawn birth) and is validated against the sunrise-to-sunrise length (`time.ishtakalaRange`). ORC-T9 passes. | §2.1, §4.1, ORC-T9 |
| CAN-011 | MUST | ORC-T4..T8 pass: Indian war-time +6:30 intervals; pre-standard city times with `tz.refCityMismatch`, raised when the segment predates standard time and \|zoneOffset − lonDeg/15 h\| > 5 min; backzone European offsets. | §2.1, ORC-T4..T8, INV-013 |
| CAN-012 | MUST | Calendar conversion supports proleptic Gregorian and Julian with astronomical year numbering (1 BCE = year 0). ORC-T1 and the civil↔JD round trip pass. | ORC-T1, INV-011 |
| CAN-013 | MUST | ΔT comes from Swiss Ephemeris using the same ephemeris flag. `JdUt` and `JdTt` are distinct branded types, so passing a `JdUt` to a TT-taking call such as `swe_calc` is a compile error, proved by a type-test. | §2.1, §2.2 |
| CAN-014 | MUST | Every SE call checks `retflag` and the error string. If a requested SWIEPH result comes back as Moshier, provenance mode becomes MOSHIER and `eph.moshierFallback` is raised. | INV-047 |
| CAN-015 | MUST | SE global state (sidereal mode, topocentric position, ephemeris path) is set at the start of each batch inside one worker. Interleaved requests with different settings give results identical to running them in isolation. | INV-046 |
| CAN-016 | MUST | Sidereal positions are computed with `SEFLG_SIDEREAL`. Mean ayanamsa is never subtracted from apparent positions. The sidereal result equals tropical minus true ayanamsa within 0.01″. | INV-014 |
| CAN-017 | MUST | Lahiri is `SE_SIDM_LAHIRI`, with true value 23°15′00.658″ at JD 2435553.5 (INV-016); ORC-A1 and ORC-A3 (IST dates) pass. The five MUST ayanamsas (Lahiri, True Chitra, Raman, Krishnamurti, Sri Yukteshwar) are offered. Every body, angle and cusp in one chart uses the identical ayanamsa value, shown in provenance. | §2.3, INV-016 |
| CAN-018 | MUST | Star-based ayanamsas use the bundled `sefstars.txt`; if it is missing, `eph.starsMissing` blocks. ORC-A2 passes with the recorded position flags. | §2.2, §2.3, ORC-A2 |
| CAN-019 | MUST | Ketu is derived as `qKe = (qRa + 648e6) mod Q`, with latitude and declination negated. It is never computed independently. | INV-017 |
| CAN-020 | MUST | The node type (mean or true) is one profile value used by natal, transit, dasha-seed and yoga computations alike. No module has its own node setting. | §2.4, §2.28 |
| CAN-021 | MUST | Retrograde means `speedLonDegPerDay < 0`. The stationary flag uses per-planet thresholds. The Sun and Moon are never retrograde, and mean nodes never show R. No 8-fold motionClass ships in v1. | §2.4, INV-018 |
| CAN-022 | MUST | Houses expose madhya and sandhi arrays. Only Placidus, Koch and Gauquelin fall back (to Porphyry) inside the polar circles, raising `houses.polarFallback`; Sripati and the equal systems never fall back. Nothing throws. | §2.6, INV-019, INV-021, INV-051, ORC-G1..G3 |
| CAN-023 | MUST | "Chalit" means only the profile's bhava view (★ Sripati), labelled with its system. It never changes rashi-house facts. | §2.6 |
| CAN-024 | MUST | Every varga in §2.8 is implemented from its table, with explicit odd/even and movable/fixed/dual starts (including the D7 and D10 even-sign starts). ORC-V-A, ORC-V-B and ORC-V-C pass. | §2.8, INV-004..008 |
| CAN-025 | SHOULD | The variant varga schemes listed in §2.8 can be chosen per profile, and every UI header names the active scheme. | §2.8 |
| CAN-026 | MUST | The nakshatra table (27 × 13°20′, the lord cycle Ke…Me, gana, nadi) matches §2.7. The 28-nakshatra scheme with Abhijit is used only by modules that declare it. | §2.7, INV-010 |
| CAN-027 | COULD | Deferred past v1 with the whole KP block. When KP ships, sub-lords come from integer-mas boundaries (249 rows, INV-009, ORC-N1) together with significators, ruling planets and a KP preset. Until then no KP sub-lord appears anywhere. | §2.7 |
| CAN-028 | MUST | Dignity uses the one normative shape `{inExaltSign, inDebilSign, inMtSign, inOwnSign, partition, naisargika, tatkalika, compound, uchchaArcFromDeepDeg, ruleId}`. `partition` comes from the BPHS degree table in D1 only; vargas use the sign-level booleans; display precedence lives only in `vm`/`format`. Nodes: exalted Ta/Sc ★, own/MT ★ none, `partition` and `uchchaArcFromDeepDeg` null. Fixtures: Moon Ta 15° (`mt`), Mercury Vi 25° (`own`), Moon in Ta in D9 (displays exalted). | §2.9, §4.4 |
| CAN-029 | MUST | Natural friendship is the §2.9 table as data, guarded by a snapshot test (the BPHS derivation is documentation only); it is asymmetric (Mo→Me friend, Me→Mo enemy). Temporal friendship uses houses 2, 3, 4, 10, 11 and 12, always from D1. Compound relations have five levels. | §2.9, INV-022 |
| CAN-030 | MUST | Natural benefic status follows the profile: Moon by paksha; Mercury by `mercuryAssociation {basis, countSun, countWaningMoon, countNodes}`, all shown in the profile chip. ORC-B1 passes. Functional nature is computed from lordship for each lagna and stored as a separate field. | §2.9, ORC-B1 |
| CAN-031 | MUST | Combustion uses the profile's orb table on longitude difference, with retrograde orbs for Me and Ve. The Moon is reported as lunar asta, never as combust. | §2.10 |
| CAN-032 | MUST | Planetary war applies only among Ma, Me, Ju, Ve and Sa, within the profile orb. It names the winner by the profile criterion and raises `yuddha.ruleApplied`. | §2.10 |
| CAN-033 | MUST | Graha drishti is the 7th for all grahas, plus Ma 4/8, Ju 5/9 and Sa 3/10; node aspects are none by default. Rashi drishti follows §2.11. ORC-D2 passes. | §2.11, INV-023 |
| CAN-034 | MUST | Chara karakas default to 8 grahas, with Rahu's key `30° − d`. Ties are compared at mas precision and raise `jaimini.karakaTie`. Karakamsha, Karakamsha lagna (D1) and Swamsha follow rule `jaimini.karakamsha.rath-pvr`. | §2.12, INV-025 |
| CAN-035 | MUST | Arudha padas apply the own-house and 7th-house exceptions of §2.13, so no arudha equals H or H+6. ORC-R1 passes. | §2.13, INV-024 |
| CAN-036 | MUST | Gulika is the rising degree at the start of Saturn's kalavela and Mandi at its middle (★). Upaketu and the other upagrahas follow §2.14. | §2.14, INV-026 |
| CAN-037 | SHOULD | Bhava, Hora and Ghati lagnas start from the Sun's longitude at sunrise. Sree, Indu and Varnada lagnas follow §2.5. ORC-L1..L3 pass. | §2.5, INV-020 |
| CAN-038 | MUST | Kalavelas divide the actual day (sunrise to sunset) and night (sunset to next sunrise) into 8 parts each. Day parts start from the vara lord, and night parts from the lord of the 5th weekday from it. The 8th part has no lord. Rahu, Yamaganda and Gulika kalams follow the §2.16 table. | §2.14, §2.16, INV-027 |
| CAN-039 | MUST | Sunrise and sunset come from `swe_rise_trans` using the profile's SunriseDef (★ visible upper limb with refraction). Polar days raise `sunrise.polar`. There is no hard-coded 06:00 or 18:00 anywhere. INV-054 passes. | §2.15, INV-028, INV-054, ORC-P3 |
| CAN-040 | MUST | The vara changes at local sunrise. A birth before sunrise belongs to the previous vara and raises `vara.preSunrise`. INV-055 passes. | §2.15, INV-055 |
| CAN-041 | MUST | Tithi, karana, nakshatra and yoga use the sidereal-q formulas of §2.0. Yoga uses `(qMo + qSu) mod Q`, never tropical sums. | §2.16, INV-015, INV-030, INV-052 |
| CAN-042 | MUST | Panchanga limb end times are root-found (never linearly extrapolated) and refined to q-predicate boundaries. Per Vedic day, intervals = crossings + 1 (tithi, nakshatra, yoga ≤ 3; karana ≤ 4), contiguous and covering [sunrise, nextSunrise). Kshaya and adhika limbs are reported. | §2.16, INV-031, INV-053, INV-056, ORC-P1, ORC-P2 |
| CAN-043 | SHOULD | Masa (★ amanta) uses the §2.16 sankranti→masa table, names an adhika month after the following nija month, and represents kshaya months. Samvatsara uses the stated epoch formulas. Ayana is an enum with its basis always shown. Choghadiya steps in descending Chaldean order. ORC-P4, ORC-P5 and ORC-P6 pass. | §2.16 |
| CAN-044 | MUST | Displayed hora is unequal (day/12 and night/12) and kala bala uses ahoratra/24; each definition is named where it is used. No clock-hour hora is offered. | §2.16, INV-029, INV-055 |
| CAN-045 | MUST | The Vimshottari seed lord and balance come from the Moon's `q`. MD1 starts at the virtual instant `birth − f·Y[L]·yearDays`, and its sub-periods are laid out from that virtual start. ORC-DS1..DS5 and ORC-DS7 pass. | §2.17, INV-032 |
| CAN-046 | MUST | The dasha year length is a profile value (★ 365.25 d, VER-006) and is printed in every dasha header. The options include 365.258756 (Surya Siddhanta) and `calendar-year`. `sidereal-solar-return` boundaries are root-found. | §2.17, R4 |
| CAN-047 | MUST | Child periods use integer cumulative weights. The last child ends exactly at its parent's end, and contiguity is exact at every level. | §2.17, INV-032 |
| CAN-048 | MUST | Yogini uses the §2.17 table with start index `(nak1 + 3) mod 8` and the Vimshottari elapsed fraction; the cycle totals 36 years. ORC-DS6 and ORC-DS9 pass. | §2.17, INV-033 |
| CAN-049 | SHOULD | Ashtottari (applicability reported under the named rule IDs, ★ `rahu-kendra-trikona`), Chara (★ K.N. Rao) and Narayana are implemented behind the partition-strategy interface and satisfy INV-033. | §2.17, INV-033 |
| CAN-050 | MUST | BAV tables total Su 48, Mo 49, Ma 39, Me 54, Ju 56, Ve 52 and Sa 39. SAV = Σ of the 7 graha BAVs = 337, each BAV including the Lagna contributor row (45 bindus in all). No Lagna-recipient BAV is added to SAV. | §2.18, INV-034, INV-035, ORC-AV1, ORC-AV3 |
| CAN-051 | SHOULD | Trikona and ekadhipatya reductions, pinda and kakshya follow §2.18. Ekadhipatya is applied exactly once, after trikona. | §2.18, INV-036, ORC-AV2 |
| CAN-052 | MUST | Shadbala components follow §2.19, in virupa. The kendradi house system and the Moon's paksha doubling come from the profile. Required minimums are pinned constants. Components with an open VER row carry `unverified:<c>`; ★ totals exclude any component that failed its VER row and carry `partial:<c>`. | §2.19, INV-037, ORC-S1, ORC-S2, R34 |
| CAN-053 | MUST | Cheshta and kala bala use the stated ahargana epoch (★ `kali-ujjain`) and true declination, and the Moon's cheshta is undoubled. VER-002, VER-003 and VER-005 pass. | §2.19, §2.28 |
| CAN-054 | SHOULD | Bhava bala (bhava-drishti rule ID ★ `raman`, named adjustments), Vimshopaka (all scheme weights summing to 20) and avasthas follow §2.19–§2.21. | §2.19–§2.21, INV-038 |
| CAN-055 | MUST | Transit search brackets crossings with a step shorter than the shortest retrograde residence, root-finds each crossing and refines it to a q-predicate boundary. Retrograde re-entries appear as separate events. INV-042 passes. | §2.23, INV-042 |
| CAN-056 | MUST | Sade Sati phases are sign-based (12th, 1st and 2nd from the natal Moon). Each retrograde exit and re-entry is its own interval. | §2.23 |
| CAN-057 | MUST | Yogas are declarative predicates over L3 facts in the versioned rule set `core@1`. Each result lists its conditions with the deciding fact keys; no yoga rule reads raw longitudes. Budhaditya is `minor`, Adhi uses its named ★ rule, and Nabhasa Sankhya's `applicable` is `'undetermined'` until the full Nabhasa set is evaluated. | §2.22, INV-039 |
| CAN-058 | MUST | Topocentric positions, when enabled, come from one profile flag applied in every module. If topocentric and geocentric positions disagree on a discrete fact, `topo.momentFactDiffers` is raised. | §2.2 |
| CAN-059 | MUST | Within the birth window, sensitivity analysis root-finds the instants where the D1, D9, D10 and D60 lagna, the Moon's nakshatra and pada, the vara and the hora lord change. | §2.26 |
| CAN-060 | MUST | Unknown-time mode uses a local-noon working moment, labelled as such, and marks lagna-dependent facts indeterminate. Dashas are `Piecewise` candidates, one per seed segment in the civil-day window in the birth zone: Vimshottari and Yogini 1–3, Ashtottari 1–2, with no hard cap in the type. | §2.17, §2.26, §4.4, INV-057, ORC-DS8 |
| CAN-061 | SHOULD | North Ashtakoota reports each koota's maximum, points and basis (total 36). Graha Maitri reads only the naisargika table; Tara ∈ {0, 1.5, 3}; Nadi and Bhakoot exceptions are sourced rule IDs. Profiles are compared by slice. The total is a default output only after VER-011. | §2.25, INV-040, INV-060 |
| CAN-062 | SHOULD | The Varshaphal year starts at the root of `λ☉sid(t) − λ☉sid,natal`, bracketed at `jdNatal + n·365.256363 ± 3 d`. Muntha and the year lord follow §2.24. | §2.24, INV-041 |
| CAN-063 | MUST | Births in the Bombay region before ★ 1955 and the Calcutta region before ★ 1948 raise `tz.india.cityTime` and require an explicit IST or city-time choice, stored in `ResolvedMoment.transition`. Births elsewhere in India from 1906 do not raise it. ORC-T10 passes and the region data pass VER-009. | §2.1, ORC-T10 |
| CAN-064 | MUST | Integer arithmetic on q-derived values uses exact-integer doubles (or int64). A lint bans bitwise operators, `Math.imul` and `Int32Array` on q-typed values in `jyotish-core/` and `jyotish/`. The INV-002 extreme cases pass. | §2.0, INV-002 |
| CAN-065 | MUST | Sputa drishti uses one special-aspect rule ID with the variants `additive`, `full` and `additive-capped` (★). ORC-D1, ORC-D3 and INV-058 pass, and the ★ variant passes VER-007. | §2.11, INV-058 |
| CAN-066 | MUST | Every emitted boundary (limb end, sankranti, ingress, Sade Sati edge, stability window, dasha-seed change) is refined by bisection on `classify(q(t))` to ≤ 1 ms. | §2.0, R36, INV-059 |
| CAN-067 | MUST | Natal Kuja dosha: Mars in the region's house set (★ North {1,4,7,8,12}), counted from the Lagna, the Moon and Venus, reported per reference point, with each named cancellation as a sourced rule ID (VER-010). | §2.25a |
| CAN-068 | MUST | Gochara classifies each transiting graha as in a favourable house or not, per the §2.23 table counted from the natal Moon (nodes ★ as Su, Phaladeepika 26.2; as Sa DISPUTED, VER-008). The output carries no interpretation text. | §2.23 |
| CAN-069 | MUST | When sunrise does not exist, every sunrise-anchored fact (vara, hora, kalavelas, kalams, limbs at sunrise, ishtakala, special lagnas, sunrise-dependent kala bala) is `unavailable` with reason `polar`; limbs at birth stay available; the LMT fallback is only an explicit, flagged variant. ORC-P7 passes. | §2.15, ORC-P7 |
| CAN-070 | MUST | Every dasha system is materialized to birth + ★ 120 years, each period carrying its `cycle`; deeper levels are on-demand queries. Vimshottari and Yogini (and Ashtottari when shipped) satisfy contiguity, bit-identical last-child ends and first child = parent lord. | §2.17, INV-032, INV-033 |
| CAN-071 | MUST | The supported ephemeris range is read from the pinned SE build: bundled SWIEPH files, then Moshier within `MOSHPLEPH_START…MOSHPLEPH_END` with `eph.moshierFallback`, then `eph.outOfRange` (block). The limits are shown in About. | §2.2 |
| CAN-072 | SHOULD | Eclipses (global events with a separate local-visibility flag) and returns (Jupiter and Saturn sign returns, the solar return) follow §2.23, with the 3° and janma-nakshatra thresholds as settings. | §2.23 |
| CAN-073 | SHOULD | The Avakahada chakra and ghatak table are computed from the Moon's sign, nakshatra and pada with source-tagged tables (VER-019). | §2.7 |
| CAN-074 | SHOULD | Patrika solve root-finds every candidate birth instant in the date's window for a given Lagna degree, Vimshottari balance or ishtakala, and lists the facts each candidate implies. | §2.26 |
| CAN-075 | SHOULD | The match-external helper lists the year-length, ayanamsa and node combinations that reproduce a given dasha date or Lagna degree within a stated tolerance, without changing any profile. | §2.26 |
| CAN-076 | SHOULD | The muhurta date-window filter lists the intervals in which the chosen limbs, tara bala, chandra bala and kalam exclusions all hold. It produces no score. | §2.16 |
| CAN-077 | SHOULD | All 32 Nabhasa yogas are evaluated (they may stay hidden from the list), so that Sankhya's `applicable` becomes a boolean. | §2.22, INV-039 |

### 9.2 Data architecture (ARCH)

| ID | Pri | Statement | Ref |
|---|---|---|---|
| ARCH-001 | MUST | Runtime imports flow `schema ← time ← astro ← jyotish` and `schema ← jyotish-core ← jyotish`. `vm` imports only `schema`, `jyotish-core` and types from `jyotish`. `main` never imports `jyotish-core`, `jyotish`, `vm` or `ui`. A CI lint fails on any violation, and a bundle analysis fails if any `astro/` or `jyotish/` runtime module is in the renderer chunk graph. | §4.2, R16 |
| ARCH-002 | MUST | A lint bans `Date`, `Math.random`, `Intl`, `process`, `window`, `document`, `react` and `electron` in `schema`, `time`, `astro`, `jyotish-core`, `jyotish` and `vm`. | §4.2 |
| ARCH-003 | MUST | L1–L4 functions take `now` as a parameter and read no clock, randomness, locale or environment. Recomputing any node gives byte-identical canonical JSON. | §4.8, INV-043 |
| ARCH-004 | MUST | BirthInput is persisted as `jyotish.input/2`. ResolvedMoment is computed once at intake and stored frozen. Opening a chart never re-resolves time silently. | §4.1, §4.4 |
| ARCH-005 | MUST | A saved chart holds BirthInput, a frozen ResolvedMoment, `profileRef = {lineageId, revisionHash}` and a drift fingerprint. No L2 or L3 fact is persisted as authoritative. | §4.1, §4.10 |
| ARCH-006 | MUST | L0–L3 types carry IDs only. Display names live in message catalogs keyed by ID. | §4.3 |
| ARCH-007 | MUST | Units are branded types and also appear in field names (`lonDeg`, `startJdUt`, `utcOffsetSec`). Durations are never stored next to their endpoints. | §4.3 |
| ARCH-008 | MUST | A profile's identity is the SHA-256 of its RFC 8785 canonical JSON with `meta` removed. Profiles are immutable revisions within a lineage, and the vault stores the full resolved profile. | §4.5 |
| ARCH-009 | MUST | When a parameter is added, migrated profiles get the value that reproduces the old behaviour. Every migrated fixture recomputes to its golden output. | §4.5, INV-049 |
| ARCH-010 | MUST | Provenance records the engine commit, SE version and mode, the ephemeris file SHA-256s (recorded at build time), the WASM build hash, the tzdb version, `inputHash` and `profileHash`. It contains no timestamps. | §4.6 |
| ARCH-011 | MUST | The drift fingerprint is saved with the chart and recomputed on open. Any difference appears in the Changes indicator, naming the changed facts and their likely cause. | §4.6, §5.10 |
| ARCH-012 | MUST | Explanations re-run the production code with a tracer, which is a no-op on the hot path. `explain(key).value === compute(key)` across the golden corpus. | §4.8, INV-044 |
| ARCH-013 | MUST | L1–L3 run in Worker A on `swisseph.wasm`. Background jobs and the lazily loaded place index run in Worker B. There is no third worker and no native addon, and the main process does no astrological computation. | §4.9 |
| ARCH-014 | MUST | Worker RPC implements `register`, `get`, `job` and `cancel`, with priorities. On a channel, responses with a stale `seq` are dropped (latest wins). | §4.9 |
| ARCH-015 | MUST | Background jobs run in Worker B in chunks of ≤ 4 ms, with progress and cancel. Interactive requests and place queries are never queued behind them. | §4.9 |
| ARCH-016 | MUST | The worker LRU is byte-bounded (★ 32 MB) and keyed per §4.1. Non-computational edits (label, notes, accuracy) leave the compute key unchanged. | §4.1, §4.7, INV-048 |
| ARCH-017 | MUST | Payloads cross threads by structured clone, never by transferring buffers owned by a cache. The renderer facts store freezes objects on arrival. | §4.7 |
| ARCH-018 | MUST | L4 builders (chart geometry, tokens, table rows, a11y descriptors) are React-free pure functions in `vm/`, with DOM-free unit tests. They emit IDs, numbers and template keys, never display strings. | §4.1, §4.2, §8 |
| ARCH-019 | MUST | Civil date/time breakdown is produced in L4 from the pinned tzdb or the chart's TimeReference. The Formatter never passes `timeZone` to `Intl`. | §6.2 |
| ARCH-020 | MUST | ID registries (graha, sign, nakshatra, karana, yoga, rule IDs, diagnostic codes) are append-only, enforced by a snapshot test. | §4.2 |
| ARCH-021 | MUST | Diagnostics use only the stable codes of §4.12 and carry only IDs and numbers. All wording lives in the UI catalogs. | §4.12 |
| ARCH-022 | MUST | Canonical JSON sorts keys, writes shortest round-trip floats, and rejects NaN and ±Inf. | §4.3 |
| ARCH-023 | MUST | Each persisted schema has a chain of pure `up()` migrations. Records are migrated in memory on read; write-back waits for acknowledgement of the first-launch report (ARCH-029). A newer major version is refused. | §4.10 |
| ARCH-024 | MUST | Note anchors are semantic and keep an `anchorSnapshot`. A changed anchor shows a diff in the Changes drawer and a badge on the note; a missing anchor shows a badge and never hides the note. | §4.10, §5.4.12 |
| ARCH-025 | SHOULD | The derived-facts index is encrypted, keyed by `(inputHash, profileHash, engineVersion)`, never authoritative, built from the reduced index node set, updated incrementally on save, and fully rebuilt only after an engine or profile change. | §4.7 |
| ARCH-026 | MUST | Import runs parse → validate → migrate → dedupe → review → save. Adapters convert west-positive longitudes and inverted `Etc/GMT` signs explicitly, keep the source offset, and raise `import.offsetDisagrees`. Embedded derived snapshots are ignored. | §4.10, ORC-T3 |
| ARCH-027 | MUST | Charts pin `{lineageId, revisionHash}`. "Apply to profile" creates revision n+1 and offers a bulk move with per-chart diffs, in which charts with sessions or notes must opt in. Cross-chart features compare profile slices, never whole hashes. | §4.5, R3 |
| ARCH-028 | MUST | Legacy charts import with a frozen ResolvedMoment built from their stored offset, followed by a re-resolution diff. Nothing is silently re-resolved. | §4.10 |
| ARCH-029 | MUST | On the first launch of a new engine version: automatic backup, library drift computed in Worker B, a "what changed" report, and write-back only after acknowledgement. | §4.10, §4.11 |
| ARCH-030 | MUST | Canonical output, continuous values included, is bit-identical across Node, worker and packaged runtimes for the same WASM build. The transcendental `Math` functions are banned in `time/`, `jyotish-core/` and `jyotish/`. | §4.8, INV-043 |
| ARCH-031 | MUST | People and relationships, profiles, collections, templates and settings persist in the vault files of §4.10, under the same encryption, AAD and migration scheme as chart records. | §4.10 |
| ARCH-032 | MUST | The chart index holds display name, dates, place label, tags, a notes-present flag and an encrypted note-token index, and it can be rebuilt from the records. | §4.7 |
| ARCH-033 | SHOULD | The RectificationWorkspace persists with the chart as non-authoritative data and never affects computed facts until Apply. | §4.10, §5.4.14 |

### 9.3 Security, privacy and recovery (SEC)

| ID | Pri | Statement | Ref |
|---|---|---|---|
| SEC-001 | MUST | Every window sets `contextIsolation`, `sandbox` and `webSecurity` to true and `nodeIntegration` and `nodeIntegrationInWorker` to false. `@electron/remote` and `sendSync` are not used. | §4.11 |
| SEC-002 | MUST | All content is served from the single origin `app://jyotish/` via `protocol.handle`, never `file://`. `.wasm` is served as `application/wasm`. | §4.11 |
| SEC-003 | MUST | The CSP in §4.11 is applied to every document. A test asserts the exact header string. | §4.11 |
| SEC-004 | MUST | `webRequest` cancels every http, https, ws and wss request. An E2E test records zero outbound requests across the full flow suite. There is no online place lookup. | §4.11, §5.4.3 |
| SEC-005 | MUST | `will-navigate` is prevented and the window-open handler denies. The permission request and check handlers deny everything except sanitized clipboard writes. | §4.11 |
| SEC-006 | MUST | The preload exposes exactly the enumerated §4.9 API, including the single typed `app.onEvent` subscription. Each IPC handler uses `ipcMain.handle`, validates its payload schema, and checks that `senderFrame.url` starts with `app://jyotish/`. | §4.9 |
| SEC-007 | MUST | The packaged app has RunAsNode, NodeOptions and NodeCliInspect fuses off, and OnlyLoadAppFromAsar and EmbeddedAsarIntegrityValidation on. It uses hardened runtime and notarization. | §4.11 |
| SEC-008 | MUST | Records use AES-256-GCM with a fresh 96-bit nonce per write and AAD `jyotish/rec/v1`, id, schema and revision. The DEK is wrapped by `safeStorage` and by the recovery key. No keyring rollback MAC and no native `F_FULLFSYNC` call ship. | §4.10 |
| SEC-009 | MUST | Writes are atomic (temp, fsync, rename, directory fsync) and the previous generation is kept. Corrupt records go to quarantine. The app never creates a new empty vault in place of a locked or unreadable one. | §4.10 |
| SEC-010 | MUST | `crashReporter` is not started by default. With opt-in, `uploadToServer` is false and no PII is attached. | §4.11 |
| SEC-011 | MUST | Window titles, `representedFilename`, recent documents, saved application state, localStorage, IndexedDB, logs and default export file names contain no client names or birth data. | §4.11 |
| SEC-012 | MUST | Every identifier that leaves the vault is a truncated `HMAC(vaultKey, inputHash)`, never a raw hash. | §4.6 |
| SEC-013 | MUST | `.jyotish` bundles use Argon2id (★ m = 64 MiB, t = 3, p = 1) with AES-256-GCM and offer a test-restore action. Plain JSON, PDF and CSV exports show an "unencrypted" warning naming the destination chosen in main's save dialog. | §4.10 |
| SEC-014 | MUST | `open-file` and `open-url` handlers are registered synchronously at module top level. The production menu is set before first show and contains no DevTools entry. | §4.11 |
| SEC-015 | MUST | First run creates a recovery key (a 24-word code or an Argon2id passphrase) as a second DEK wrap, shows it once and confirms it with a test unwrap. Settings can regenerate it. | §4.10, R35 |
| SEC-016 | MUST | Encrypted backups are on by default (★ daily, plus before migrations and engine updates; keep 14) in a user-chosen folder. Disabling them needs an explicit choice and leaves a warning. Test restore verifies every record. `backup.overdue` appears after ★ 3 days without a good backup. | §4.10, R35 |
| SEC-017 | MUST | The lock screen distinguishes `vault.accessDenied` from `vault.keyMissing` and offers recovery-key unlock and restore from backup. E2E tests pass for (a) a deleted Keychain item and (b) the vault and a backup copied to a fresh user account. | §4.10, §5.10 |
| SEC-018 | MUST | Ephemeris file hashes are recorded at build time into provenance. Runtime integrity relies on asar integrity, and no synchronous hashing runs on the startup path. | §2.2 |
| SEC-019 | MUST | Per-person export and erasure (India DPDP Act 2023, GDPR) exist, and their interaction with backups is documented. | §4.11 |

### 9.4 Test infrastructure (TST)

| ID | Pri | Statement | Ref |
|---|---|---|---|
| TST-001 | MUST | Every oracle in §3.2 (except those marked deferred) is an automated test that runs on every PR. | §3.2, §3.3 |
| TST-002 | MUST | Each `[P]` invariant has a property-based test. Pure properties run ≥ 10k cases per PR. `[P·E]` properties run about 300 seeded cases per PR and ≥ 10k nightly. Failing seeds are saved as regression fixtures. | §3.1, §3.3 |
| TST-003 | MUST | The golden corpus compares discrete facts exactly and continuous values within the stated tolerances. It includes the §3.2 cases (city-time births, a pre-dawn ishtakala birth, a fast Moon at a nakshatra end). All fixtures are engine-generated. | §3.2, §3.3, §4.8 |
| TST-004 | MUST | Render contract test: on golden charts, the text of every `[data-src]` element and every a11y string equals the Formatter's (or `formatA11y`'s) output for its source. | INV-045 |
| TST-005 | MUST | Determinism test: fresh workers, Node and the packaged app produce byte-identical canonical JSON for the golden corpus. | INV-043 |
| TST-006 | MUST | The migration corpus runs on every PR that touches a persisted schema. | INV-049 |
| TST-007 | SHOULD | The differential harness against pyswisseph (1k random charts; near-boundary disagreements reported separately) runs as a release gate. | §3.3 |
| TST-008 | SHOULD | Fuzz tests of the date, DMS, import and IPC validators run nightly. | §3.3 |
| TST-009 | COULD | Mutation testing of the varga, dasha and AV modules is available as a manual run. | §3.3 |
| TST-010 | MUST | Visual regression runs a pinned default subset (both themes, North and South styles) on every PR; the full matrix is a release gate. | §3.3 |
| TST-011 | MUST | Every expensive L3 node declares the profile slices it reads. A slice-audit test fails if a node reads an undeclared parameter. | INV-050 |
| TST-012 | MUST | A release-build check fails if any ★ profile value, or any output reachable from a MUST row of the milestone, depends on a rule or table whose VER row is open, unless that component has been removed from the ★ profile and is flagged `partial:<c>`. | R34, §9.9 |

### 9.5 Information architecture and UX (UX)

| ID | Pri | Statement | Ref |
|---|---|---|---|
| UX-001 | MUST | First run shows New chart, Sky now, Import, home-location setup, the default profile with a Review link, recovery-key creation with a test unwrap, and the backup-folder choice. There is no splash screen or tour. | §5.4.1 |
| UX-002 | MUST | Relaunch opens Home with "Restore last session (n tabs)". Chart tabs never open automatically. | §5.8 |
| UX-003 | MUST | Intake and editing use a single sheet with no wizard steps. Nothing is persisted before ⌘↵. | §5.4.3 |
| UX-004 | MUST | Date entry echoes the parsed date with the month spelled out and the civil weekday. Pre-adoption dates require a calendar choice and show the weekday under both calendars. | §5.4.3 |
| UX-005 | MUST | Time entry offers exact, ±5, ±15, ±30 and ±60 min, an asymmetric window, or unknown, and records the time source. | §5.4.3 |
| UX-006 | MUST | Place search uses the offline gazetteer (GeoNames `cities1000` or `cities500` plus an India supplement; geodata ≤ ★ 40 MB): diacritic-insensitive, with historical aliases, always showing region and country. A fixture of 200 misspelled Indian place names returns the intended place in the top 3. Not-found falls back to pasted coordinates and a zone picker filtered by them. | §5.4.3 |
| UX-007 | MUST | The resolved panel shows coordinates, IANA zone, applied offset, DST state, tzdb version, a confidence tier and the LMT reference. Every override requires a reason. | §5.4.3 |
| UX-008 | MUST | A DST fold, a DST gap, a pre-adoption date or an India city-time case opens a blocking choice that shows both candidates with their UTC instants (for city time, also the Lagna under both). | §5.4.3, §5.10 |
| UX-009 | MUST | The live intake preview updates on every keystroke. When editing, it shows a diff of changed discrete facts, and committing creates a new BirthRecord version while keeping the prior one. | §5.4.3 |
| UX-010 | MUST | The sensitivity strip updates D1 and D9 Lagna and the Moon's nakshatra and pada live. On expand or save it shows the change points of the D10 and D60 lagna, the vara and the hora lord within the window, plus the dasha boundary shift. | §5.4.3, §2.26 |
| UX-011 | MUST | Unknown-time mode shows a labelled Moon-only chart and "Requires birth time" notices, both Chandra charts if the Moon changes sign that day, and 1–3 candidate start lords with spans. It draws no dasha bars until a candidate is chosen. | §5.4.3, CAN-060 |
| UX-012 | MUST | Overview shows three chart slots (★ D1, Chandra, D9), the planet table, the dasha strip with MD/AD/PD end dates, the Prep brief card, and the flags line (Sade Sati, natal Kuja, yogas present excluding minor ones). | §5.4.4 |
| UX-013 | MUST | Vargas has a grid and a matrix view (`m`), and every header names its scheme. A varga switch sends no IPC message. | §5.4.5 |
| UX-014 | MUST | The dasha explorer shows a life ribbon, a zoom band with a life-events lane, and a tree table on shared period keys. Its header shows system, depth, year length, zone and the birth balance with ±. Levels 5–6 have no timeline rows. | §5.4.6 |
| UX-015 | MUST | Dasha levels finer than the birth-time uncertainty band are greyed out and labelled as below resolution. | §5.4.6 |
| UX-016 | MUST | The transit table shows houses from both the Lagna and the Moon, the gochara favourable-house classification, BAV and SAV, and the node type (with a warning when mean and true nodes differ in sign). The ledger lists ingresses, stations, Sade Sati/Ashtama/Kantaka phases and dasha changes, with no interpretation text. | §5.4.7, CAN-068 |
| UX-017 | MUST | Each scrub frame computes positions and their sign, house and nakshatra facts exactly in the worker. `,` and `.` step the cursor and ⇧ multiplies the step by 10. | §5.4.7, R39 |
| UX-018 | MUST | The AV grid shows the table-integrity line and drills down to the prastara. | §5.4.8 |
| UX-019 | MUST | Each yoga lists every condition with ✓ or ✗ and the deciding fact, lists modifiers without summing them, and links its activation periods (the MD/AD periods whose MD or AD lord is a participant). Near-misses are hidden by default. | §5.4.9 |
| UX-020 | MUST | ⌥-hover on an explainable value shows Why ladder L1 (the rule; a citation for data tables, yogas and VERIFY items), L2 (clickable derivation) and L3 (raw values, including the ayanamsa value actually subtracted). | §5.4.9 |
| UX-021 | MUST | Panchanga shows a birth column and a cursor column at the cursor place (named, with its zone), each limb's % elapsed and end time, kalams, and the sunrise definition. It warns when the sunrise definition changes the vara or hora within the birth window. | §5.4.11 |
| UX-022 | MUST | There is one focus model: focusing a fact highlights `related(focus)`, as defined by the §5.5 table, in every view, and Esc clears it. | §5.5 |
| UX-023 | MUST | Lenses are user-editable data. Four presets (Career, Marriage, Children, Wealth) ship labelled as conventions, and any lens produces highlight sets only, never conclusion text. | §5.5 |
| UX-024 | MUST | Each tab has one time cursor and one cursor place. When cursor ≠ now, a persistent pill shows the date, cursor place, zone and offset from now, and `n` returns to now. | §5.6 |
| UX-025 | MUST | v1 has two density modes (Practitioner ★, Research). A test asserts identical L3/L4 data across modes, that every Practitioner formatted value is a truncation prefix of the Research value, and that the visible fact sets nest. | §5.7, INV-061 |
| UX-026 | MUST | ⌘Z undoes data changes only (native text undo inside text fields), and ⌘[ / ⌘] move through view history only. Destructive actions show a 10 s undo toast, and trash keeps items 30 days. | §5.8 |
| UX-027 | MUST | The §5.9 keymap, including the accessibility bindings, is implemented. Plain-letter keys do nothing while a text field has focus. A CI test rejects duplicate bindings and prefix conflicts between key sequences within a scope; `v` captures digits until ↵ or 600 ms. | §5.9 |
| UX-028 | MUST | ⌘K searches current-chart entities, charts and commands, accepts typed shortcuts (`d10`, dates, `new …`), and shows each command's key. | §5.4.17 |
| UX-029 | MUST | Presentation mode hides the inspector, private notes, other tab names, library, alerts and toasts, and neutralizes the window title. Esc only clears focus; ⌥⌘P exits. | §5.4.18 |
| UX-030 | MUST | A profile change shows the changed discrete facts and the dasha shift before applying. "Apply to profile" creates revision n+1 and offers a bulk move with per-chart diffs (charts with sessions or notes opt in), and "pin this chart only" is offered. | §5.4.16, R3 |
| UX-031 | SHOULD | The compatibility tab requires explicit roles and shows koota basis and Kuja for each reference point. When profile slices differ, it names them and withholds the total (`kuta.profileMismatch`). | §5.4.13 |
| UX-032 | SHOULD | The rectification lab has fact lanes, pinned candidates, ±1 min and ±10 s nudges, and an evidence grid. Its workspace persists. It never auto-picks a time, and Apply creates a "rectified" version. | §5.4.14 |
| UX-033 | MUST | PDF reports come from fixed templates. Every page footer shows the profile name and short hash, the HMAC document ID and page n/N. A Calculation details block (page 1 or last) shows the profile, ayanamsa and value, node type, house system, year length, engine and SE versions, time uncertainty and display zone. | §5.4.15 |
| UX-034 | MUST | A failing module shows an error card with its rule ID and diagnostic code while the rest of the chart keeps working. "Copy diagnostics" output contains no birth data. | §5.10 |
| UX-035 | MUST | The About view lists the app, engine, SE, tzdb and gazetteer versions, the supported ephemeris range, the Swiss Ephemeris licence (AGPL or commercial), the GeoNames CC-BY attribution, and the ODbL attribution for timezone-boundary-builder. | §4.11, §5.4.19 |
| UX-036 | MUST | The cursor place (★ the client's residence at the cursor date, else the birth place) drives sunrise, kalams, the cursor panchanga, the ledger and date labels. The home place applies only to Home/Today. | §5.6, R38 |
| UX-037 | MUST | The intake and edit sheet has a residences section (place plus from/to dates). | §5.4.3 |
| UX-038 | MUST | The Prep brief (library preview and Overview card) shows the current MD/AD/PD with end dates, transit and Sade Sati events in the next 90 days, and the last session's notes and open follow-ups, computed on demand. | §5.4.2, §5.4.4 |
| UX-039 | MUST | Drift, follow-default, anchor changes and lineage moves surface through one Changes indicator with a drawer of diffs. There are no stacked banners. | §5.10 |
| UX-040 | MUST | Any chart slot can show the Bhava Chalit chart, labelled with its bhava system ID. | §2.6, §5.4.4 |
| UX-041 | MUST | Reopening a session offers "as recorded then" (labelled with drift against the stored fingerprint, plus any `recordedSnapshot`) or "now". Nothing is labelled "as computed then". | §5.4.12 |
| UX-042 | MUST | Library search over name, place label and tags meets B13 using the chart index. Note full text is searched asynchronously. | §5.4.2, §4.7 |
| UX-043 | SHOULD | Sessions have explicit Start and Stop (⌥⌘S). Follow-ups carry due dates, and due items appear on Home. | §5.4.12 |
| UX-044 | SHOULD | Intake warns about a likely duplicate (same date, time and place, or a similar name) before ⌘↵. | §5.4.3 |
| UX-045 | SHOULD | Library facets, smart collections and opt-in Today client alerts run over the derived-facts index. | §5.4.2 |
| UX-046 | SHOULD | The transit table shows vedha status (nodes per the profile, ★ none). | §2.23, §5.4.7 |
| UX-047 | MUST | Shadbala rows show rupas, required minimum, ratio and rank, with the six components on expand and any unverified or partial component marked. | §5.4.8, R34 |
| UX-048 | SHOULD | "Solve from kundali" in the intake sheet lists root-found candidate times for a Lagna degree, a dasha balance or an ishtakala. | §5.4.3, CAN-074 |
| UX-049 | SHOULD | The match-external helper is reachable from the dasha header and the Lagna row of the planet table. | §2.26, CAN-075 |
| UX-050 | MUST | While scrubbing, the panchanga, kalams, ledger and dasha inspector show a "settling" state and update after ≥ 150 ms of rest. | §5.6, R39 |

### 9.6 Visual system (VIS)

| ID | Pri | Statement | Ref |
|---|---|---|---|
| VIS-001 | MUST | Inter Variable, Inter Tab and Noto Sans Devanagari are bundled OFL fonts loaded with `font-display: block`. No regional scripts ship in v1, and no font is fetched from the network. | §6.1 |
| VIS-002 | MUST | A CI glyph-coverage gate covers the IAST diacritics (both cases) and `° ′ ″ − U+2007 U+2009 Σ`. All rendered strings are NFC-normalized. | §6.1 |
| VIS-003 | MUST | Every number uses tabular figures. No font weight is 700 or above. | §6.1 |
| VIS-004 | MUST | The type-scale tokens match the §6.1 table exactly. | §6.1 |
| VIS-005 | MUST | Displayed angles are truncated from integer `q` and never rounded. A value just below a boundary displays below it (for example 29°59′59″, never 30°00′). | §6.2, INV-003 |
| VIS-006 | MUST | Birth time is always shown with its IANA zone and numeric UTC offset, never an abbreviation alone, plus LMT, manual-offset, war-time or city-time flags. | §6.2 |
| VIS-007 | MUST | Colour tokens match §6.4 in both themes. A lint confirms `--lagna` is used only for the Lagna token, the Lagna mark and the Lagna-lord underline. | §6.4 |
| VIS-008 | MUST | The accent appears only for interaction, focus, selection, the current-dasha outline and the now-line. Data-ink ramps are neutral and never use the accent. | §6.4, §6.5 |
| VIS-009 | MUST | Hover, selected, focus-visible, aspected and current-dasha states have distinct visuals per §6.5. Selection always includes a 1 px accent stroke. | §6.5 |
| VIS-010 | MUST | Only `opacity` and `transform` are animated. Data changes (varga, style, chart, theme, profile) take 0 ms. `box-shadow` is never animated. | §6.6 |
| VIS-011 | MUST | Graha glyphs and the warning and check icons are SVG symbols. Rendered output contains no ♂ ♀ ⚠ ✓ code points. | §6.7 |
| VIS-012 | MUST | The chart side `s` is a multiple of 12 and structural vertices land on integer CSS px. Orthogonal lines are one `crispEdges` path; diagonals are a separate `geometricPrecision` path. Strokes re-snap on DPR change. | §6.8.1 |
| VIS-013 | MUST | North geometry matches the §6.8.2 polygons and anchors: house 1 at the top, house 2 at the top-left. At every size class, each sign numeral's bounding box lies inside its polygon. | §6.8.2 |
| VIS-014 | MUST | South geometry places Pi top-left and Ar at row 0, column 1, runs clockwise, and puts the caption in the centre 2×2. The Lagna mark is two `--lagna` hairlines plus the As token. | §6.8.3 |
| VIS-015 | SHOULD | East geometry matches §6.8.4, with Ar at top-middle and Ta in the top-left upper triangle. | §6.8.4 |
| VIS-016 | MUST | Chart size classes, minimum font sizes and marker sets follow §6.8.1. ↑ and ↓ show by default at M and larger. | §6.8.1 |
| VIS-017 | MUST | The packer is pure and memoized, and measures with Inter Tab advance tables (no DOM). Abbreviation size is uniform across a chart, and the per-house degradation order is followed. The four stress fixtures render with no overlap or clipping. | §6.9 |
| VIS-018 | MUST | Chart baselines are explicit (`centerY + 0.364·fontSize`, snapped). No `dominant-baseline` is used, and marker `dy` values are absolute px computed in L4. | §6.8.1 |
| VIS-019 | MUST | Orientation aids are on by default: a 2 px `--lagna` underline on the Lagna lord, a hollow Chandra ring, and the summary caption (Lagna, lord placement, Moon). | §6.8.1 |
| VIS-020 | MUST | Every chart caption names the varga and its scheme (or the bhava system for a Chalit chart), date and time with zone and offset, place and coordinates, ayanamsa name and value, node type and house system. | §6.8.1 |
| VIS-021 | MUST | Planet table columns follow §6.11.1 for the data shipped in the milestone, with no zebra striping. Colour appears only on Exalted and Debilitated, and always alongside text. | §6.11.1, §10 |
| VIS-022 | MUST | Shadbala bars draw the net total, with negative parts as a hatched leftward deduction and a required-minimum tick. Bars are never red or green. | §6.11.4 |
| VIS-023 | MUST | The dasha timeline draws on Canvas. A level renders only if its median visible segment is ≥ 6 px, labels follow the width thresholds, axis ticks keep ≥ 64 px spacing, and levels 5–6 have no rows. | §6.11.2 |
| VIS-024 | MUST | Print renders a dedicated report in a hidden window: print theme, charts at s = 312 px, `break-inside: avoid`, embedded fonts. The Lagna is identified by its mark, not by colour. | §6.12 |
| VIS-025 | MUST | The shell matches the canonical §5.3 regions and heights (toolbar 52; chart header 64, compact 56; time bar 44, compact 36; status bar 24, compact 22; inspector 320), and chart tabs have no sidebar. A layout test asserts it. | §5.3, §6.3, §6.11.6 |
| VIS-026 | MUST | In the AV Σ column, a mismatch shows `--negative` text with a warning symbol and the expected value; a match shows the value with a check symbol. | §6.11.3 |
| VIS-027 | MUST | De-emphasis dims only fills, hatches, dots and bar segments to 40%. Frame and house outlines never dim, and dimmed text switches to `--text-secondary`. | §5.5, §6.5, R25 |

### 9.7 Performance (PERF)

| ID | Pri | Statement | Ref |
|---|---|---|---|
| PERF-001 | MUST | B4: core chart compute is ≤ 5 ms p95 on the reference machine (≤ 10 ms on the floor machine). A microbenchmark gates relative regressions per PR; the absolute budget is a release gate. | §7.1, §7.3 |
| PERF-002 | MUST | B5: extended compute (the shipped subset of shadbala, yogas, Jaimini and panchanga end times) is ≤ 20 ms p95 at background priority. | §7.1 |
| PERF-003 | MUST | B1/B2: cold launch to interactive Home (the library list and palette accept input) is ≤ 800 ms, and the Today panel fills within a further 300 ms into reserved layout. The window is shown on `ready-to-show` with a theme-matched `backgroundColor`, so there is no white flash. | §7.1, §7.2 |
| PERF-004 | MUST | B6: opening a chart paints the first chart in ≤ 50 ms when cached and ≤ 100 ms cold. | §7.1 |
| PERF-005 | MUST | B7: a varga, style, slot or lens switch paints in ≤ 16 ms, uses ≤ 6 ms of main thread, and sends zero IPC messages (asserted). | §7.1 |
| PERF-006 | MUST | B8: a hover sweep causes zero React renders (Profiler test). Linked highlight goes through root dataset attributes and CSS. | §6.10, §7.1 |
| PERF-007 | MUST | B10: during scrubbing the worker spends ≤ 1 ms per frame on positions and their sign, house and nakshatra facts only. The median frame rate is ≥ 58 fps with no LoAF over 50 ms in a 5 s scrub, measured with the Panchanga panel visible. At most one request is sent per animation frame. | §7.1, §4.9, R39 |
| PERF-008 | MUST | B11: a 5-year all-body transit window takes ≤ 50 ms warm. Longer windows stream in chunks of ≤ 4 ms. | §7.1 |
| PERF-009 | MUST | B12–B14: palette open ≤ 50 ms and ≤ 16 ms per keystroke; library filter over the 10k chart index ≤ 16 ms; intake preview ≤ 30 ms per keystroke. | §7.1 |
| PERF-010 | MUST | B19: building and committing a chart scene takes ≤ 1 ms, and the packer ≤ 0.3 ms. | §6.9, §7.1 |
| PERF-011 | MUST | A `size-limit` gate enforces initial renderer JS ≤ 550 KB, CSS ≤ 25 KB, preload ≤ 5 KB and WASM ≤ 800 KB. The banned-library list is enforced. | §7.2 |
| PERF-012 | MUST | The library and the dasha tree are virtualized (fixed rows, overscan 8). Timeline hit lookup is O(log n + k). | §7.2 |
| PERF-013 | MUST | B18: with 5 charts open, the renderer main-thread JS heap is ≤ 120 MB, the whole app (all processes) ≤ 400 MB, and the worker LRU ≤ ★ 32 MB. The live clock and playback stop when the window is hidden or the machine suspends. | §7.1, §7.2, R37 |
| PERF-014 | MUST | Flows are marked `jy:<flow>:<phase>`, with `painted` measured inside a post-rAF MessageChannel callback. PR CI fails on a > 10% median regression in a same-runner A/B against main. Absolute budgets are a release gate on the reference hardware, with traces attached. | §7.3, R23 |
| PERF-015 | SHOULD | B17: the index node set costs ≤ 1 ms per chart (microbenchmark), a full rebuild of 10k charts takes ≤ 30 s in Worker B, and saves update the index incrementally. | §4.7, §7.1 |

### 9.8 Accessibility (A11Y)

| ID | Pri | Statement | Ref |
|---|---|---|---|
| A11Y-001 | MUST | A CI contrast lint composites every tint over every surface, in both themes and increased contrast, and enforces ≥ 4.5:1 for text and ≥ 3:1 for non-text. De-emphasized fills, hatches, dots and bar segments are exempted by name as inactive; structural lines and the focused/related set are never exempt. | §6.4, §8 |
| A11Y-002 | MUST | Text on any tint uses `--text-secondary` or stronger. De-emphasized text changes colour token and never uses opacity. | §6.5, §8 |
| A11Y-003 | MUST | Colour is never the only signal. Dignity uses text and a glyph, motion uses R/C letters, the current dasha has a "Now" label, AV cells show numbers, the Lagna has a mark, warnings have icon and text, and drishti uses a hatch. | §8 |
| A11Y-004 | MUST | `prefers-contrast: more` maps tertiary text to secondary, chart lines to frame, raises borders one step, and sets the selection fill to 12%. | §8 |
| A11Y-005 | MUST | Every function is keyboard-reachable, the tab order follows §5.3, and every hit target is ≥ 24×24 CSS px. | §5.3, §8 |
| A11Y-006 | MUST | Each chart is one tab stop with roving focus over its houses (←/→, ↵ or Space with `aria-pressed`, Esc). Focus is restored after a varga or view switch. | §8, §5.9 |
| A11Y-007 | MUST | Chart SVG markup follows §8 item 5. L4 emits a11y descriptors, and one ui-side `formatA11y()` renders the hidden list, every `aria-label` and "Copy chart as text"; the render-contract test covers them. | §8, INV-045 |
| A11Y-008 | MUST | IAST runs carry `lang="sa-Latn"` and Devanagari runs `lang="sa-Deva"`. Screen-reader text uses the spoken formatters and never contains ° ′ ″. | §8 |
| A11Y-009 | MUST | A polite live region announces varga switches and scrub results after a 500 ms settle. Integrity and blocking diagnostics are assertive. | §8 |
| A11Y-010 | MUST | The timeline canvas is `aria-hidden`, with a focusable `role="tree"` overlay that uses `aria-activedescendant`. The tree-grid view is a full equivalent. | §8 |
| A11Y-011 | MUST | `prefers-reduced-motion` sets durations to 0 (opacity fades ≤ 80 ms) with no translation. `prefers-reduced-transparency` turns off vibrancy. | §6.6, §8 |
| A11Y-012 | MUST | Text scales to 200% with reflow per the §6.3 breakpoints (single column below 900 CSS px, inspector as an overlay), tested at 150% and 200% zoom at the minimum window size. ⌘+ and ⌘− re-quantize the charts. | §6.3, §8 |
| A11Y-013 | MUST | Under deuteranopia, protanopia and tritanopia simulation, every semantic colour pair keeps ΔE00 ≥ 15, checked in CI. | §8 |

### 9.9 Verification tasks (VER)

Each VER row passes when the citation (text, chapter or table, edition) and a worked-example fixture are committed and the fixture passes. MUST rows are release-blocking for their milestone (R34).

| ID | Pri | Item to verify | Ref |
|---|---|---|---|
| VER-001 | MUST | Node natural relationships ★ (Rahu as Saturn, Ketu as Mars), and the source tags of the node own/MT variant tables. | §2.9 |
| VER-002 | MUST | The ahargana epoch `kali-ujjain`: the abda, masa and vara lords match Raman's worked example. | §2.19 |
| VER-003 | MUST | Cheshta bala for Ma–Sa is within 0.1 virupa of Raman's worked example (ORC-S1). | §2.19, ORC-S1 |
| VER-004 | MUST | The yuddha-bala disc-diameter table against its cited source. If it fails, ★ totals exclude yuddha bala (`partial:yuddha`). | §2.19 |
| VER-005 | MUST | The undoubled Moon cheshta and the paksha doubling flag against Raman's worked example. | §2.19, R32 |
| VER-006 | MUST | ★ dasha year 365.25 d: a recorded comparison of MD/AD boundary dates for ≥ 5 golden charts against at least two named programs, with their settings. | §2.17, R4 |
| VER-007 | MUST | The ★ sputa special-aspect variant (`additive-capped`) against BPHS and Raman, with Sa(75°) and Sa(89°) pinned. | §2.11, ORC-D3 |
| VER-008 | MUST | The gochara favourable-house table (Phaladeepika ch. 26) and the node rule: ★ as the Sun (Phaladeepika 26.2), with as Saturn DISPUTED (no verse located). | §2.23 |
| VER-009 | MUST | India city-time regions and end dates (Bombay ★ 1955, Calcutta ★ 1948), with sources. | §2.1 |
| VER-010 | MUST | Kuja dosha house sets by region and every named cancellation, each with its source. | §2.25a |
| VER-011 | SHOULD | Ashtakoota Vashya, Yoni (14×14) and Gana tables and the Nadi and Bhakoot exception lists. This gates the 36-point total. | §2.25 |
| VER-012 | SHOULD | Bhava bala: Raman's bhava drishti (Ju/Me in full), occupation and day/night adjustments. | §2.19 |
| VER-013 | SHOULD | The Durmuhurta table, and the Varjyam and Amrita kala tables. | §2.16 |
| VER-014 | SHOULD | The Deeptadi avastha mapping. | §2.21 |
| VER-015 | SHOULD | The D60 deity table and the drekkana nature table. | §2.8 |
| VER-016 | SHOULD | The Phaladeepika Mandi ghati table (variant). | §2.14 |
| VER-017 | SHOULD | The Pushkara bhaga and Mrityu bhaga tables. | §2.10 |
| VER-018 | SHOULD | Kshaya masa naming, the 2023 Adhika Shravana oracle (ORC-P5), and the Barhaspatya samvatsara constants. | §2.16 |
| VER-019 | SHOULD | The Avakahada tables (vashya, paya, namakshara syllables) and the ghatak table. | §2.7 |
| VER-020 | SHOULD | The vedha node variant (each node takes the vedha pairs of its gochara row: the Sun by default, Saturn under the DISPUTED as-Sa row) and the dasha sandhi width (★ 1/12). | §2.23, §5.4.6 |
| VER-021 | COULD | A Lagna-as-recipient BAV table, if one is ever adopted. | §2.18 |

---

## 10. Release phasing

A MUST row blocks the milestone it is assigned to. Every row not listed below belongs to **v1.0**. Later milestones never ship UI stubs for their features in earlier releases. Lens items and table columns whose data belongs to a later milestone (for example the planet table's Karaka column, AmK, UL and DK) appear only from that milestone.

| Milestone | Scope | Rows assigned (all others are v1.0) |
|---|---|---|
| **v1.0 Core** | Intake and time resolution (including India city time); D1, D9 and all vargas; North and South charts; Bhava Chalit; planet table and dignity; Vimshottari to PD (deeper on demand) and Yogini; panchanga (birth, udaya, end times, kalams); transits, gochara and Sade Sati; AV (BAV/SAV/prastara); natal Kuja; the intake sensitivity strip and unknown-time mode; the Why ladder; name/place/tag search; Prep brief; fixed PDF templates (Natal summary, Dasha & transits); encryption, recovery key and backups. | — |
| **v1.1 Strength and yogas** | Shadbala and drik bala, sputa drishti, core yogas and the full Nabhasa catalog, bhava bala, Vimshopaka and avasthas, eclipses and returns, vedha, Avakahada. | CAN-052, CAN-053, CAN-054, CAN-057, CAN-065, CAN-072, CAN-073, CAN-077, UX-019, UX-046, UX-047, VIS-022, VER-002, VER-003, VER-004, VER-005, VER-007, VER-012, VER-014, VER-019 |
| **v1.2 Jaimini and rectification** | Chara karakas, arudhas, special lagnas, Ashtottari, Chara and Narayana dashas, the rectification lab, patrika solve. | CAN-034, CAN-035, CAN-037, CAN-049, CAN-074, UX-032, UX-048, ARCH-033 |
| **v1.3 Compare, Varshaphal and library intelligence** | Ashtakoota and the compare tab, Varshaphal, the derived-facts index with facets, smart collections and Today alerts, the match-external helper, the muhurta filter, East Indian style. | CAN-061, CAN-062, CAN-075, CAN-076, UX-031, UX-045, UX-049, ARCH-025, PERF-015, VIS-015, VER-011 |
| **Post-v1** | The KP block; mutation testing as a manual run. | CAN-027, TST-009 |

---

## 11. Red-team ledger

The v1.0 draft went through two red teams: correctness (C) and product (P). Findings are numbered in the order each team reported them; E = error, O = omission, X = overreach. Decision: A = accepted, P = partially accepted (the reason gives the part rejected), R = rejected.

### 11.1 Correctness red team

| ID | Finding | Dec. | Where applied / reason |
|---|---|---|---|
| C-E1 | The sputa drishti special-aspect formulas were wrong or not sourced. | A | §2.11 variants table (additive, full, additive-capped ★); CAN-065; VER-007; ORC-D3. |
| C-E2 | The SAV total omitted the Lagna contributor row; 337 is the correct total and 292 is the bug value. | A | §2.18, INV-034, ORC-AV3, CAN-050, VIS-026. |
| C-E3 | Unknown-time candidate counts were wrong. | A | §2.17: 1–3 candidates for Vimshottari and Yogini, 1–2 for Ashtottari; CAN-060, UX-011. |
| C-E4 | The choghadiya sequence did not follow the Chaldean order. | A | §2.16, ORC-P4. |
| C-E5 | The Nabhasa definitions were wrong or incomplete. | A | §2.22: full catalog with predicates (CAN-077); INV-039 asserts `undetermined` and never guesses. |
| C-E6 | Ishtakala was modelled as a single number. | A | §2.1: `{vedicDayDate, ghati, vighati}`. |
| C-E7 | VERIFY items were marked ★ default. | A | R34 VERIFY gate, `unverified:`/`partial:` flags, §9.9 VER rows. |
| C-E8 | Mercury's benefic/malefic status was decided ad hoc. | A | §2.9 `mercuryAssociation` profile fields. |
| C-E9 | Panchanga interval endpoints were ambiguous. | A | §2.16 intervals table (half-open, start ≤ t < end). |
| C-E10 | INV-006's statement was wrong. | A | Rewritten in §3. |
| C-E11 | The miscount figure (312 of 3,528) was wrong. | A | Recounted as 3,636 boundaries with 312 misclassified; tests generate the cases constructively instead of hard-coding a count. |
| C-E12 | int32 overflow risk on q values. | A | §2.0: exact-integer doubles; int32, bitwise operators, `Math.imul` and `Int32Array` banned on q-typed values; CAN-064. |
| C-E13 | The 365.25-day dasha year was asserted as a fact. | A | Kept ★ but marked VERIFY; CAN-046, VER-006. |
| C-E14 | Karakamsha and Swamsha were conflated. | A | §2.12. |
| C-E15 | The Lahiri definition was imprecise. | A | §2.3: true Lahiri, 23.250182778° at JD 2435553.5. |
| C-E16 | Node dignity had no stated source. | A | §2.9 variant tables with source tags; VER-001. |
| C-E17 | Nodes in vedha were left undefined. | A | §2.23: ★ none; variant: each node takes its gochara row's pairs (the Sun by default); VER-020. |
| C-E18 | The Varsha Pravesha search window was wrong. | A | §2.24: bracketing rule; INV-041, CAN-062. |
| C-E19 | The bhava drishti rule had no stated variant. | A | §2.19: ★ Raman; VER-012. |
| C-E20 | Ayana was undefined. | A | §2.16 ayana basis (tropical or sidereal, stated). |
| C-E21 | CAN-028, CAN-009 and the Tara rows contradicted each other. | A | Reconciled in §9.1 and §2.25. |
| C-E22 | The ORC-A2 and ORC-A3 expected values were wrong. | A | Recomputed in §3.2. |
| C-E23 | LMT was referenced to the birth place rather than the zone's reference city. | A | §2.1 reworded; `tz.refCityMismatch`. |
| C-E24 | INV-031's monthly-sum bounds would make the test flaky. | A | INV-031 widened to [29.25, 29.85] d, or ephemeris-scan bounds pinned as data. |
| C-O1 | Masa naming map and adhika/kshaya naming. | A | §2.16; VER-018. |
| C-O2 | Samvatsara epoch constants. | A | §2.16: `(shaka + 11) mod 60`; Barhaspatya constants under VER-018. |
| C-O3 | Exact panchanga invariants (karana/tithi, paksha, fixed karanas, full moon). | P | INV-052 and INV-053 added. The proposed "tithi 15 contains the full moon" is wrong: the full-moon instant starts tithi 16 (INV-053). |
| C-O4 | Sunrise, hora and vara invariants. | A | INV-054, INV-055. |
| C-O5 | Contiguity invariants for Yogini and Ashtottari dashas. | A | INV-033 extended; ORC-DS9. |
| C-O6 | Sputa range invariant. | A | INV-058. |
| C-O7 | Graha Maitri relation basis. | A | §2.25: naisargika only. |
| C-O8 | Tara totals, and Nadi/Bhakoot exception IDs. | A | INV-040 (Tara ∈ {0, 1.5, 3}); INV-060; §2.25 rule IDs; VER-011. |
| C-O9 | Polar behaviour of vara, hora, tithi-at-sunrise and ishtakala. | A | §2.15 polar rules (★ `unavailable`, explicit `lmt-06-18` variant); CAN-069, ORC-P7. |
| C-O10 | Ashtottari second applicability condition. | A | §2.17 rule IDs, ★ marked; CAN-049. |
| C-O11 | Adhi yoga predicate and Mercury. | A | §2.22. |
| C-O12 | Moon in Taurus varga-dignity precedence. | A | §2.9 dignity shape and precedence. |
| C-X1 | Clock-hour hora variant that fails INV-029. | A | Cut. |
| C-X2 | Hindu-calendar-date input. | A | Deferred past v1. |
| C-X3 | 8-fold motionClass. | A | Deferred; v1 ships retrograde plus stationary. |
| C-X4 | Yuddha bala in ★ totals while its table is unverified. | A | `partial:yuddha` until VER-004 passes. |
| C-X5 | KP machinery with no consumer. | A | Deferred as a block (CAN-027, post-v1). |
| C-X6 | Ephemeris-heavy property tests on every PR. | A | §3.3 [P·E] tiering: nightly or release, not per PR. |

### 11.2 Product red team

| ID | Finding | Dec. | Where applied / reason |
|---|---|---|---|
| P-E1 | The DEK was wrapped only by the Keychain, with opt-in backups. | A | §4.10: recovery-key double wrap with a test unwrap; daily encrypted backups on by default; SEC rows, UX-001. |
| P-E2 | Profile pinning was ambiguous (revision or lineage?). | A | `{lineageId, revisionHash}`, revision n+1 plus bulk move; §4.5, UX-030. |
| P-E3 | Unverified rules shipped in MUST features. | A | R34 VERIFY gate. |
| P-E4 | The Saturn special aspect was unresolved. | A | VER-007, with ★ additive-capped. |
| P-E5 | Unknown-time UX. | A | UX-011. |
| P-E6 | Event instants were defined inconsistently with the q-predicate. | A | §2.0: an instant is the boundary of `classify(q(t))`, bisected to ≤ 1 ms; INV-059, CAN-066. |
| P-E7 | B18 memory budget was unrealistic or undefined. | A | Heap ≤ 120 MB, app ≤ 400 MB, LRU ★ 32 MB (PERF-013). |
| P-E8 | B17 index cost was undefined. | A | PERF-015. |
| P-E9 | UX-025 density modes were not auditable. | A | Two modes; INV-061 nesting and truncation prefix. |
| P-E10 | Several dignity shapes coexisted. | A | Single shape in §2.9 and §4.4. |
| P-E11 | Online place lookup leaked birth data. | A | Removed; offline gazetteer only (UX-006). |
| P-E12 | The preload API was open-ended. | A | §4.9 enumerated table. |
| P-E13 | A11y text was produced ad hoc. | A | L4 descriptors plus `formatA11y` (A11Y-007). |
| P-E14 | Dimming broke contrast. | A | VIS-027, A11Y-001 inactive exemption. |
| P-E15 | Nabhasa rules, and a proposal to drop INV-039. | P | Catalog fixed. Dropping INV-039 rejected: it is reformulated to assert `undetermined` rather than removed. |
| P-E16 | Transit and panchanga used the birth place, not the client's current place. | A | Cursor place (§5.6, UX-036). |
| P-E17 | The scrub budget covered derived panels. | A | Positions-only scrub plus "settling" (PERF-007, UX-050). |
| P-E18 | No shared pure core package. | A | `jyotish-core` split (§4.2). |
| P-E19 | India pre-1955 city time. | A | Blocking choice (CAN-063, UX-008); VER-009. |
| P-E20 | Test tiering. | A | §3.3 tiers. |
| P-E21 | Sessions claimed "as computed then". | A | "As recorded then" with drift (UX-041). |
| P-E22 | Rectification state was lost. | A | Workspace persists (UX-032). |
| P-E23 | Timing of the what-changes preview. | A | UX-030. |
| P-E24 | INV-006. | A | Rewritten in §3. |
| P-E25 | INV-042. | A | Rewritten in §3. |
| P-E26 | Determinism scope. | A | §4.8 bit-identical results; transcendental `Math` functions banned in the core packages. |
| P-E27 | int32. | A | Same fix as C-E12. |
| P-E28 | CAN-009. | A | Fixed in §9.1. |
| P-E29 | CAN-029. | A | Fixed in §9.1. |
| P-E30 | CAN-022. | A | Fixed in §9.1. |
| P-E31 | Keymap conflict. | A | Resolved with ⌘Y quick look and a prefix-conflict CI test (UX-027). |
| P-E32 | Zoom and reflow. | A | Breakpoints table; A11Y-012. |
| P-E33 | Shell dimensions inconsistent. | A | Canonical §5.3 shell; VIS-025. |
| P-E34 | KP. | A | Deferred. |
| P-E35 | Ayanamsa set. | A | 5 MUST ayanamsas including True Chitra; CAN-018 is MUST. |
| P-E36 | Kuja and gochara scope. | A | Natal Kuja is MUST (§2.25a); gochara table (§2.23). |
| P-E37 | SAV wording. | A | §2.18. |
| P-E38 | Choghadiya. | A | Same fix as C-E4. |
| P-E39 | Masa. | A | Same fix as C-O1. |
| P-E40 | ORC-P2 and ORC-A3. | A | Recomputed. |
| P-E41 | Boundary count. | A | Same fix as C-E11. |
| P-E42 | SHA-256 usage. | A | Build-time hashes (§2.2). |
| P-E43 | Absolute performance budgets enforced in PR CI. | A | Relative on PRs; absolute as a release gate (PERF-014). |
| P-E44 | B1 definition. | A | PERF-003. |
| P-E45 | Search index. | A | Chart index (§4.7, UX-042). |
| P-E46 | PDF footer. | A | UX-033. |
| P-E47 | MAC on the keyring. | A | Removed (also P-X2). |
| P-E48 | MUST rows without pass criteria. | A | Branded `JdUt` type-test, 200-name fixture, §5.5 `related()` table, activation definition, sandhi VER-020, ΔE00 ≥ 15. |
| P-E49 | Persistence of people, profiles, collections, templates and settings. | A | §4.10 vault layout and ChartDocument rows. |
| P-O1 | Disaster recovery. | A | §4.10 recovery key and backups; UX-001. |
| P-O2 | Legacy import with freeze semantics. | A | §4.10: keep the prior instant and show a re-resolution diff. |
| P-O3 | Eclipses and returns undefined. | A | §2.23 eclipses and returns; CAN-072. |
| P-O4 | Solve birth time from a patrika. | P | Added as SHOULD (CAN-074, UX-048, v1.2), not MUST: root-finding on a dasha balance is ambiguous across year-length and ayanamsa conventions. |
| P-O5 | Avakahada chakra and ghatak. | P | Added as SHOULD (CAN-073, v1.1), not MUST: its tables are VERIFY (VER-019). |
| P-O6 | Chalit as a drawable chart. | A | UX-040. |
| P-O7 | Prep brief, follow-ups and session start/stop. | A | UX-038, UX-043. |
| P-O8 | Muhurta date-window filter. | A | §2.16; CAN-076 (SHOULD, v1.3). |
| P-O9 | Duplicate detection. | A | UX-044. |
| P-O10 | Residence history. | A | UX-037; drives the cursor place. |
| P-O11 | Gazetteer and polygon disk budgets; ODbL attribution. | A | UX-006 (≤ 40 MB), UX-035. |
| P-O12 | Ephemeris range limits. | A | §2.2 supported range; CAN-071. |
| P-O13 | Yogini and Chara materialization horizon. | A | §2.17; CAN-070. |
| P-O14 | Release phasing. | A | §10. |
| P-O15 | Match-external helper. | A | CAN-075, UX-049. |
| P-X1 | Derived-facts index, facets and alerts in v1. | A | Moved to v1.3; v1 ships name/place/tag search. |
| P-X2 | Rollback MAC and F_FULLFSYNC. | A | Dropped. |
| P-X3 | KP sub-lords. | A | Deferred. |
| P-X4 | 11 hard-coded lenses. | A | 4 editable presets (UX-023). |
| P-X5 | Learning density mode. | A | Deferred. |
| P-X6 | Citations on every rule. | A | Required only for tables, yogas and VERIFY items (UX-020). |
| P-X7 | Report builder. | A | Fixed templates (UX-033). |
| P-X8 | Split view and compare dasha concurrency. | A | Deferred. |
| P-X9 | Regional scripts. | A | Deferred (VIS-001). |
| P-X10 | Heavy weekly and nightly CI. | P | Nightly fuzz and [P·E] 10k runs stay on shared runners (cheap, and they catch boundary regressions). The differential harness, full visual matrix and fixed-hardware performance runs become release gates; mutation testing becomes a manual run (TST-009). |
| P-X11 | Third worker for the gazetteer. | A | Dropped; the index lazy-loads in Worker B. |
| P-X12 | Prana and Deha timeline rows. | A | Removed; tree-table queries only. |
| P-X13 | Full live sensitivity map. | A | Live D1/D9 Lagna and Moon only; the rest computes on expand (UX-010). |
| P-X14 | Budhaditya counted in the flags line. | A | Tagged minor and excluded. |
| P-X15 | Stacked banners. | A | Single Changes indicator (UX-039). |
