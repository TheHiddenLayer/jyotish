# IR-PA3: the calendar year (PA3 `calendarYear`)

Status: the spec delta of Wave 2A package IR-PA3, written on 2026-12-11 before its code. It covers INSTRUMENTS-PORT
§5.3 row PA3, IC §3 row 4, IC §6 (`calendarYearRequest`), IC §13 (`calendar-year-ext`) and IC §14 line 9. Its consumer
is INSTRUMENTS T1-01's Year scope. No section of a `docs/spec/<unit>.md` owns this entry, so this file is its spec. Fix
round 1 (2026-12-11) corrected §4.8's Adhika Kārtika count and §3's range of the dropped Caitra, gave "kṣaya month" one
meaning (§2.2 "Terms") and extended R4 and R8 (new R9). Fix round 2 (2026-12-11) translated SSŚ's *sphuṭam* (§0),
said where the second adhika month of a kṣaya year lies under each `startsAtAdhikaChaitra` (§0, §3, X7, §4.8), renamed
the lunation of refusals (a) and (b) by the Terms (Caitra dropped, a kṣaya Phālguna), split refusal (c) by the end of
the range it needs, added the float guards of §2.4 and restated its sign rule (I4, I5, §4.7's 10 ms vectors), corrected
§4.8's note on the nearest pair by arc, and added requests R10 and R11. IR-PA3's acceptance waits on request R2
(§1 (a)). It builds on these sections:

- panchanga.md: §2.2 the index rule, §2.5 the calendar basis, §9.1 roots, §12.2 the amānta month, §13.1 the year start.
- IR-SKY.md: §2.1 the grid, §2.4 the interpolant, §3.2–§3.4 the samples and declared error of one body.

Where this file restates one of their rules, theirs wins. The oracle twin is written from this text alone. The
TypeScript side landed on 2026-12-11. The 500-case cross-check gives 0 `calendar-year-ext` mismatches, and so does
the variant sweep of §6 (100 cases on each of its nine patches). INT folds
§6 into `docs/ARCHITECTURE.md` ("Extension: calendar-year-ext") and the rest into panchanga.md in 2B.

| What | File |
|---|---|
| The entry `calendarYear` (replaces IC's stub) | `src/engine/calendarYear.ts` |
| The dump section | `src/engine/dumpExt/calendarYear.ts` (`calendarYearExtDump`; `DumpCalendarYearExt` becomes §6's shape) |
| Oracle | `oracle/py/calendar_year.py` (new: `calendar_year`, `calendar_year_ext`, `TOLERANCE`, `VARIANTS`) |
| Variant sweep | `oracle/variants/calendarYear.json` (new) |
| Tests | `test/panchanga/calendar-year.test.ts`, `oracle/tests/test_calendar_year.py` (new); the `calendar-year-ext` row of `ORACLE_EXT_SECTION_KEYS` (SCOPE ruling 16) |
| Almanac transcription (§5.1) | `test/fixtures/calendar-year/naoj-iae.json` (new) |

Every file above is IR-PA3's (INSTRUMENTS-PORT §3.3). Every other change is a request (§9).

## 0. Conventions and sources

- The notation is panchanga.md §0's:
  - indices are 0-based;
  - every span is half-open `[start, end)`;
  - instants are JD UT;
  - `norm(x)` folds into `[0, 360)` and `wrap180(x)` into `[−180, 180)`.
- Month index `name`: 0 Caitra, 1 Vaiśākha, 2 Jyeṣṭha, 3 Āṣāḍha, 4 Śrāvaṇa, 5 Bhādrapada, 6 Āśvina, 7 Kārtika,
  8 Mārgaśīrṣa, 9 Pauṣa, 10 Māgha, 11 Phālguna (panchanga §12.1).
- Sign index: 0 Meṣa, 1 Vṛṣabha, 2 Mithuna, 3 Karka, 4 Siṃha, 5 Kanyā, 6 Tulā, 7 Vṛścika, 8 Dhanu, 9 Makara,
  10 Kumbha, 11 Mīna.
- **Calendar basis.** `C = calendarSettings(settings)` (panchanga §2.5.1): the request's settings with
  `core.positions.topocentric` false and the ayanāṃśa mode set to `calA = effectiveCalendarAyanamsa(settings)`
  ('chart' resolved to the chart's mode). Every angle in this file is the geocentric sidereal longitude on `C`:
  - `λS(t)`, the Sun's longitude;
  - `E(t) = norm(λM − λS)`, the elongation;
  - `r(t) = min(floor(norm(λS(t)) / 30), 11)`, the Sun's sign (panchanga §2.2: index from `norm` first, then clamp).
- **Roots.** `transitionAfter(f, x, t)` and `transitionBefore(f, x, t)` are panchanga §9.1's: STEP 0.25 d for `E` and
  2 d for `λS`, refined to ≤ 10 ms. Each returns the bracket end `b` with `g(b) ≥ 0`, so a returned instant lies at
  most 10 ms after the true crossing.
  - TypeScript: `angleCrossingAfter('tithi' | 'sunRashi', x, t, C)` and `angleCrossingBefore(…)` in
    `src/engine/panchanga.ts`.
  - Oracle: `transition_after(f_elong | f_sun, x, t)` and `transition_before(…)` in `oracle/py/panchanga.py`, inside
    `with basis(cal_settings(s)):`.
- **E does not depend on the ayanāṃśa.** Every mode the app offers subtracts one angle from both tropical longitudes
  at the same instant: the engine sets no `SE_SIDBIT_*` option (astro-core §1.1 forbids 8192, and no other is used).
  So the new moons are the same under every calendar ayanāṃśa, up to the root tolerance, and only the saṃkrāntis
  move.
- **Provenance** (as IR-SKY §0):
  - **published**: the source prints the value tested;
  - **derived from published**: arithmetic on printed values, with the working shown;
  - **derived**: computed by the author with the oracle's helpers (pyswisseph 2.10.03 with its built-in ΔT,
    `resources/ephe`): `transition_after`, `transition_before`, `f_sun`, `f_elong` of `oracle/py/panchanga.py` and
    `transit_series`, `interpolate` of `oracle/py/series.py`. Scripts: `$SCRATCH/irpa3/cy.py` (the rule of §2),
    `scan.py` (§4.8), `edge.py`, `edge3.py`, `edge4.py`, `edge5.py` (§4.7), `sun2.py` (§4.2), `bounds.py` (§2.1),
    `count.py` (§8), `$SCRATCH/irpa3-fix1/derive.py` (§4.7's dropped Caitras at −30° and −90°; §4.8's Adhika
    Kārtika of 2321 and 2340), and `$SCRATCH/irpa3-fix2/x7.py` (§4.8: the adhika months of each kṣaya-year record
    under both `af`), `chk.py` (§4.8: the nearest pairs by arc) and `enddetail.py` (§4.7: refusal (c) at the end of
    the range), with `$SCRATCH = <scratch>`.
  - **derived (engine)**: computed at test time with this repository's TypeScript, for a vector that has to be placed
    on the engine's own new moon to float precision (§4.7, the 10 ms vectors). The test states the construction; no
    number is copied from elsewhere.
  - **derived (independent)**: the review's pyswisseph scripts, which use none of the oracle's helpers (their own
    Newton roots on SE's speeds): `$SCRATCH/irpa3-rev1/scan.py` and `kn.py` (§4.8: the kṣaya months' kept and
    dropped names, and Adhika Kārtika in 1800–2398).
- Instants are shown in IST (UTC+05:30) to 0.01 s, with the JD UT where a test needs it. A derived instant is compared
  at 1 s: the pyswisseph built-in ΔT and the app's differ by up to 0.33 s (IR-PA §6).

Citation keys. Those of panchanga.md §0 (PAC-PH, DRIK-DP, E6A-X) keep their meaning. New keys:

| Key | Source |
|---|---|
| SSŚ | Bhāskara II, *Siddhānta Śiromaṇi*, Gaṇitādhyāya, Madhyamādhikāra, Adhikamāsādinirṇaya, verse 6: असंक्रान्तिमासोऽधिमासः स्फुटं स्याद् द्विसंक्रान्तिमासः क्षयाख्यः कदाचित् । क्षयः कार्तिकादित्रये नान्यतः स्यात् तदा वर्षमध्येऽधिमासद्वयं च ॥ Read on Sanskrit Wikisource, `https://sa.wikisource.org/wiki/पृष्ठम्:सिद्धान्तशिरोमणिः.djvu/129` (printed page 84, running head "सिद्धान्तशिरोमणौ ग्रहगणिते"), on 2026-12-11. The page's text is uncorrected OCR. [VERIFIED: the verse as printed] |
| NAOJ-R | National Astronomical Observatory of Japan, Koyomi wiki, page "Rāśi", `https://eco.mtk.nao.ac.jp/koyomi/wiki/A5A4A5F3A5C9CEF12FRasi.html`, last modified 2017-10-12, read 2026-12-11. Two tables of new moons and saṃkrāntis with their month labels, 1963–64 and 1982–83, given to 0.1 min. The page attributes them to the Indian Astronomical Ephemeris (The Indian Ephemeris and Nautical Almanac) and does not name the time zone. The times agree with IST (§5.1). |
| HP-K | HinduPad (Naveen Sanagala), "Kshaya Masa", `https://hindupad.com/kshaya-masa/`, last updated 2026-05-06, read 2026-12-11. Secondary. |
| HP-GA | HinduPad, "Gujarati Adhik Maas", `https://hindupad.com/gujarati-adhik-maas/`, read 2026-12-11. Secondary. |
| OJ-K | Online Jyotish, "Kshaya Masa", `https://www.onlinejyotish.com/articles/kshaya-masa.php`, dated 2026-09-01, read 2026-12-11. Secondary. |

SSŚ, in plain English: a lunar month with no saṃkrānti is an adhimāsa (adhika) in true (*sphuṭa*) reckoning; a lunar
month with two saṃkrāntis is called kṣaya, and occurs only sometimes. A kṣaya falls only in the three months from
Kārtika, never elsewhere, and then two adhimāsas fall within the year (*varṣamadhye*).

- *Sphuṭam* is read here as the technical term for true reckoning, as against *madhyama*, mean reckoning. The
  commentary on the same page draws that contrast: it speaks of the true adhimāsa (स्पष्टाधिमासवशेन) against the mean
  measure (मध्यममानेन), and of the true motion of the Sun and Moon (स्फुटगत्या). This is the textual warrant for
  panchanga §12.2's rule on true longitudes (moderate confidence in the reading; no computation depends on it).
- The first sentence is panchanga §12.2's rule. The rest is a property of the ephemeris, which §4.8 checks. The two
  adhika months lie on either side of the kṣaya month, one to four lunations away. Whether both fall within one record
  of §2 depends on `startsAtAdhikaChaitra` (§3 "A kṣaya year", §4.8): with `af` false they always do (under Lahiri,
  1800–2398); with `af` true (the default) the second is often an Adhika Caitra, which opens the next record.
- Its traditional terms: the adhika month before a kṣaya is *saṃsarpa*, the kṣaya month *aṃhaspati* (NAOJ-R uses
  both).

## 1. The entry

`calendarYear(req: CalendarYearRequest, opts: { signal?: CancelSignal } = {}): CalendarYear`

- **Input.** `req.place`, `req.settings` and `req.year`. IC §6 has already validated each of them; `year` is an
  integer in 1800…2398.
- **`place` is not read.** Every quantity is geocentric on `C` (panchanga §0, §2.5.3), as for PA1's pañcāṅga angles.
  Two requests that differ only in `place` give bit-identical records. IC keeps the field for coalescing and the
  host's routing.
- **Settings read:**
  - `panchanga.calendarAyanamsa`, through `calA`;
  - `core.ayanamsa.mode`, when `calendarAyanamsa` is 'chart';
  - `core.ayanamsa.userT0JdTt`, `userAyanT0Deg` and `userAyanT0Kind`, when `calA` is USER;
  - `panchanga.year.startsAtAdhikaChaitra` (`af`).

  No other key changes the record. In particular `core.positions.topocentric` changes nothing, because `C` is
  geocentric.
- **Refusals (more than IC §6 refuses).**
  - (a) **No start.** No amānta month of `year` is named Caitra: one lunation holds both the Mīna and the Meṣa
    saṃkrāntis, so it is the kṣaya month Phālguna and Caitra is its dropped name (§2.2 "Terms", §3 "Caitra dropped",
    §4.7). `yearStart` throws, and the entry passes the error on. After request R2 that is
    `TimeError('INVALID_INPUT', 'no amānta month of <year> is named Caitra under the calendar ayanāṃśa <calA> (Caitra
    is the dropped name of a kṣaya month)')`. Until R2 lands `yearStart` throws a plain `Error`, which reaches IPC as
    INTERNAL against IC §6; IR-PA3's acceptance waits on R2.
  - (b) **No end.** The chain of §2.1 finds no next Caitra run, for the same reason. The entry throws
    `TimeError('INVALID_INPUT', 'request.year: the year after <year> has no Caitra under the calendar ayanāṃśa <calA>
    (Caitra is the dropped name of a kṣaya month), so the calendar year <year> has no end')`.
  - (c) **Range.** An evaluation outside `[JD_UT_MIN, JD_UT_MAX]` raises the ephemeris layer's
    `EphemerisError('DATE_OUT_OF_RANGE', …)` (astro-core §1.3). The entry catches that code alone and throws
    `TimeError('INVALID_INPUT', …)`, since IC §6 lets an entry refuse more only with INVALID_INPUT. The message names
    the end of the range the computation needed:
    - (c1) raised inside `yearStart`: `'request.year: finding the start of the calendar year <year> under the
      calendar ayanāṃśa <calA> needs an instant before the start of the ephemeris range'`. For a `year` in 1800…2398
      `yearStart` can leave the range only at its start: its search for the new moon at or before the Mīna saṃkrānti
      `tM` steps back from `tM`, and nothing in it reaches past the first months of `year + 1`.
    - (c2) raised after `yearStart` has returned: `'request.year: computing the calendar year <year> under the
      calendar ayanāṃśa <calA> needs an instant after the end of the ephemeris range'`. Once `start` is found, no
      search can leave the range at its start:
      - the chain, the saṃkrāntis and every "first one after" margin search forward from `start` or later;
      - a "last one at or before" margin at `nm[i]` steps back to the 2 d bracket below its saṃkrānti. That saṃkrānti
        is `tM` (an Adhika Caitra at `start`, `i = 0`) or lies after `nm[i − 1] ≥ start`. `yearStart` has already
        evaluated the new moon at or before `tM`, `nm0`, and both lie more than 2 d after it: an Adhika Caitra needs
        `nm0` at least 27 d before `tM` (its two new moons fit in Mīna's solar month, under 31.49 d), and `start` is a
        lunation after `nm0`.
    - The year is not said to lie outside the range: in §4.7's (c1) vector the Caitra year 1800 lies wholly inside it,
      and only the anchor's search steps before it (request R4 asks whether §13.1 should start that walk inside the
      range).
  - The oracle raises `CalendarYearError(code, message)` (new, in `oracle/py/calendar_year.py`) with the same code
    and message in all four cases.
  - Under every named mode none of them occurs for any year in 1800…2398 (§4.8: earliest start JD
    2378579.848105, latest end JD 2597372.709507, no dropped Caitra). Only a USER calendar ayanāṃśa reaches them
    (§4.7).
- **Cancellation.** The entry polls `opts.signal` before `yearStart`, before each new-moon search of §2.1, before
  the saṃkrānti chain, before the margins and before the Sun series. On `aborted` it throws
  `TransitError('CANCELLED', 'The calendar year was cancelled')`, as `transitLedger` does (transits §1.4). The Sun
  series polls on its own (IR-SKY §2.3).
- The result depends only on the settings read and `year`.

## 2. The record

### 2.1 Bounds: `start`, `end` and the new-moon chain

```
start = yearStart(year, settings)                 // panchanga §13.1: the Caitra run of year, first or last per af
nm[0] = start
for j = 1 … 14:
  poll signal
  nm[j] = transitionAfter(E, 0, nm[j−1] + 26)     // the next new moon
  if af     and r(nm[j]) = 11 and r(nm[j−1]) ≠ 11:            J = j;     stop   // first new moon of the next run
  if not af and r(nm[j−1]) = 11 and r(nm[j]) ≠ 11 and j ≥ 2:  J = j − 1; stop   // last new moon of the next run
if no J: refusal (b)
end = nm[J]
```

- **The year start** is panchanga §13.1's, computed by the shipped `yearStart` (`chaitraStarts`):
  - `T = max(1 January 0h UT of year, JD_UT_MIN + 1e-3)`;
  - `tM = transitionAfter(λS, 330, T)`, the first Mīna saṃkrānti after `T`;
  - from `newMoonAtOrBefore(tM)`, the new moons are walked forward (at most 5, that one included; the walk stops at
    the first new moon past the run) and the consecutive ones with `r = 11` collected: the Caitra run, one new moon or
    two (an Adhika Caitra and the nija Caitra);
  - `start` is the run's first new moon when `af` is true (the default) and its last when `af` is false.

  The oracle implements this rule as written here. It must not use `oracle/py/panchanga_ext.py` `year_start`, whose
  anchor (the amānta month holding 15 February) and fixed `af` differ (request R5).
- **Bounds used below** (derived, `bounds.py`, Lahiri, every lunation and every half day of the range): lunations
  last 29.2734 d (1885-06-12) to 29.8316 d (1805-12-21); the Sun's sidereal speed is 0.95277 to 1.01984 °/d.
- **Why `nm[j−1] + 26`.** No lunation in the range is shorter than 29.27 d, so the first new moon after
  `nm[j−1] + 26` is the first after `nm[j−1]`. The result is the same crossing; only the bracket differs, so the
  instant agrees with `nextNewMoon(nm[j−1])` within 10 ms. The start saves about 1 350 of 1 840 elongation
  evaluations a year (§8). It is normative, so the engine and the oracle bracket alike.
- **`J` is 12 or 13.** At `nm[0]` and at `nm[J]` the Sun is in Mīna, and `J` is the first index past the own run at
  which that holds again. So the Sun advances by more than 330° and less than 390° in `J` lunations:
  - any 360° of sidereal solar motion takes one sidereal year, 365.256 d, to within an hour;
  - 30° takes between 29.42 d (at 1.01984 °/d) and 31.49 d (at 0.95277 °/d);
  - so 330° takes at least 365.256 − 31.49 = 333.77 d (a full circle less the 30° that follows, at its slowest) and
    390° at most 365.256 + 31.49 = 396.75 d (a full circle and 30° more, at its slowest), and the span lies between
    333.77 d and 396.75 d;
  - with lunations between 29.2734 d and 29.8316 d, `J > 333.77 / 29.8316 = 11.19` and `J < 396.75 / 29.2734 = 13.55`.

  The loop's bound of 14 searches covers `af` false (one search past the run). Reaching it without `J` means that
  the next year has no Caitra run, which is refusal (b).
- **Tiling.** For every named mode, `end(year)` equals `start(year + 1)` within 10 ms: the two are the same crossing
  reached from different brackets, and each lies within 10 ms after it. §4.8 checks it at 0.02 s for all of
  1800–2398, every named mode, and both `af` under LAHIRI. Under some USER calendar
  ayanāṃśas §13.1's anchor repeats or skips a Caitra run (§4.7); `end` is then still the next run's new moon, and
  `start(year + 1)` is not.

### 2.2 `months`

For `i = 0 … J − 1`, with `r1 = r(nm[i])` and `r2 = r(nm[i+1])`:

```
k = (r2 − r1) mod 12                // saṃkrāntis in (nm[i], nm[i+1]]: 0, 1 or 2
month = { name: (r1 + 1) mod 12, adhika: k = 0, kshayaFollows: k = 2, start: nm[i], end: nm[i+1] }
```

- This is panchanga §12.2's `amantaMonth`, applied to the chain. A saṃkrānti exactly at a new moon counts as having
  occurred (the half-open rule): `r` is read at the new-moon instant itself.
- `kshayaFollows` is always a boolean (`CalendarMonth` requires it). It marks the two-saṃkrānti lunation and that
  the name `(name + 1) mod 12` is dropped. The lunation keeps `name`, the name of its first saṃkrānti (panchanga
  §12.2). Other naming conventions exist (§5.1, request R4).
- **Terms.** In this file the *kṣaya month* is always the two-saṃkrānti lunation itself, the month with
  `kshayaFollows` true: SSŚ's *kṣaya* and NAOJ-R's *aṃhaspati*. Its *kept name* is `name`; its *dropped name* is
  `(name + 1) mod 12`. The lunation after it is an ordinary or an adhika month, never a kṣaya one (1963: Pauṣa;
  1983: Adhika Phālguna). panchanga §12.2 ("marks `name+1` as kshaya") and the doc comment of
  `MasaInfo.kshayaFollows` ("the following month name is kshaya") call the dropped name kṣaya; request R4 asks to
  align them.
- `k = 3` cannot occur: three saṃkrāntis would need two solar months shorter than one lunation.
- The months tile `[start, end)`: `months[0].start = start`, each `end` is the next `start` (the same number), and
  the last `end` is `end`. `months.length = J`, 12 or 13.
- Source: SSŚ 6 for adhika and kṣaya; panchanga §12.2 for the names.

### 2.3 `sankrantis`

```
s[0] = transitionAfter(λS, 0, start)            // Meṣa: r(start) = 11, so the first crossing after start is 0°
for k = 1 … 11:  s[k] = transitionAfter(λS, 30·k, s[k−1])
sankrantis = [ { jdUt: s[k], sign: k } for k = 0 … 11 ]
```

- Exactly 12 entries, Meṣa to Mīna, strictly ascending, with `start < s[0]` and `s[11] ≤ end + 10 ms`. The Sun is in
  Mīna at `start` and again at `end`, so these are all the saṃkrāntis in `(start, end]`.
- `sign` is the sign the Sun enters.

### 2.4 `margins`

A margin is the decisive saṃkrānti of a new moon that bounds an adhika month or a `kshayaFollows` month. For each
`nm[i]` (`0 ≤ i ≤ J`) that starts or ends such a month of `months`:

With `t = nm[i]`, `r = r(t)` and `g(x) = wrap180(λS(t) − x)`:

| The month at `nm[i]` | Decisive saṃkrānti `s` | `sign` |
|---|---|---|
| an adhika month starts at `nm[i]`, or a `kshayaFollows` month ends there | the start of the Sun's sign `r` that holds at the new moon, the last saṃkrānti at or before it: `t` if `g(30·r) < 0`, else `transitionBefore(λS, 30·r, t)` | `r` |
| an adhika month ends at `nm[i]`, or a `kshayaFollows` month starts there | the end of that sign, the first saṃkrānti after the new moon: `t` if `g(30·(r + 1)) ≥ 0`, else `transitionAfter(λS, 30·(r + 1), t)` | `(r + 1) mod 12` |

```
margin = { newMoonJdUt: nm[i], sankrantiJdUt: s, sign,
           hours:  (s − nm[i]) · 24,
           arcmin: wrap180(30·sign − λS(nm[i])) · 60 }
```

- **The guards.** The two rows are the start and the end of the Sun's sign at the new moon as panchanga.ts computes
  them (`elementStart('sunRashi', r, t)` and `elementEnd('sunRashi', r, t)`, with their float guards). `r` reads the
  sign with `floor` (panchanga §2.2), and the root finder tests `wrap180(λS − x) ≥ 0` (§9.1). Within float rounding
  of a boundary, about 1e-13°, the two can disagree.
  - Without the second guard, a new moon whose λS lies a rounding error below `30·(r + 1)` makes `g` exactly 0, and
    `transitionAfter` skips that crossing as an exact hit at its start (§9.1) and returns the next year's. The
    review's probe (USER 23.678678307741954°, T0 J2000, mean, year 2026) got `hours` 8 766.045 and `arcmin` 0. With
    the guard the saṃkrānti is the new moon itself: `hours` 0 and `arcmin` 0 or a rounding error above it (§4.7).
  - The first guard mirrors it. For the Sun's signs `floor(λS / 30)` is exact one ulp below every boundary, so it
    never fires in this record; it is kept because the rows are panchanga's functions, not copies.
  - Away from a boundary neither guard fires, and the rows are `transitionBefore` and `transitionAfter` from the new
    moon itself.
  - `30·(r + 1)` is 360 for `r = 11`; `wrap180` makes it the Meṣa boundary, and `sign` is `(r + 1) mod 12`.

- **One margin per new moon.** Both rows can hold at one `nm[i]` only if two adhika months, or two `kshayaFollows`
  months, were consecutive. Neither can occur: an adhika pair needs a solar month longer than two lunations, a kṣaya
  pair three solar months inside two lunations. Where one row holds twice (an adhika month next to a `kshayaFollows`
  month, as in 1963 and 1982, §4.3, §4.4), it is the same root, listed once.
- `margins` is in ascending `newMoonJdUt`. It is empty in a year with no adhika and no kṣaya month.
- **Signs.** `hours` and `arcmin` never have opposite signs. In the second row (the saṃkrānti after the new moon)
  both are ≥ 0; in the first (at or before it) both are ≤ 0. Away from the boundary both are non-zero, because λS
  increases strictly. One can be 0 while the other is not only when the saṃkrānti lies within 10 ms of the new moon:
  - `hours` is 0 in the first row when the crossing precedes the new moon by less than the root tolerance:
    `transitionBefore` returns its bracket end, the new moon itself, while `arcmin` is a few 1e-6′ below 0 (§4.7);
  - `arcmin` is 0 when λS at the new moon lies within float rounding of the boundary; in the second row the guard then
    makes `hours` 0 as well.

  So `hours = 0` with `arcmin < 0` means a saṃkrānti 0 to 10 ms before the new moon, and `arcmin = 0` never comes
  with `|hours|` above 10 ms.
- **`arcmin` is exact.** It is the arc the Sun still has to run at the new moon to reach the sign boundary. The new
  moon does not move with the ayanāṃśa (§0), so lowering the calendar ayanāṃśa by `arcmin` (raising it by `|arcmin|`
  when negative) puts this saṃkrānti exactly on the new moon. Example: KRISHNAMURTI lies 5.81′ below Lahiri in 2026,
  and its Mithuna margin is 10.70′ − 5.81′ = 4.89′ (§4.2).
- **A margin's saṃkrānti may lie outside `[start, end]`.** An Adhika Caitra that starts the year has its Mīna
  saṃkrānti before `start` (1964, §4.3); with `af` false, an Adhika Caitra that ends the year has its Meṣa saṃkrānti
  after `end` (2028, §4.5).
- **Size.** An adhika month lies inside one solar month, so its two margins together are at most a solar month minus
  a lunation: under 31.49 − 29.27 = 2.22 d. A kṣaya month holds a whole solar month, so its two margins together are
  at most a lunation minus a solar month: under 29.84 − 29.42 = 0.42 d.
- The consumer writes a margin as T1-01 does: `new moon 4.48 h before Mithuna saṃkrānti (10.7′)` for
  `hours = +4.480612`, `arcmin = +10.704843`.

### 2.5 `sun`

`sun` is the `BodySeries` that `transitSeries` returns for `Su` over `[start, end]` under `C` (IR-SKY §2.1, §3.2–§3.4):

- the epoch-anchored grid with `h = 1` d (geocentric, IR-SKY §3.3): `a = floor(start)`, `b = ceil(end)`;
- one uniform patch `{ t0: a, stepDays: 1, n: b − a + 1 }`. An edge patch would need `floor(start) < JD_UT_MIN` or
  `ceil(end) > JD_UT_MAX`, which no year of a named mode reaches (§1); IR-SKY §2.1's edge rule applies as written if
  a USER year does;
- `lon[j] = λS(t_j)` and `speed[j]` = SE's `speedLon` at `t_j = t0 + j·stepDays`, on `C`;
- `maxErrorDeg = 1e-6` (IR-SKY §3.4, Su geocentric).

The Hermite interpolant (IR-SKY §2.4) of this series gives λS at any instant of the year within 1e-6°. The spiral of
T1-01 is drawn from it, and its value at each `sankrantis[k].jdUt` is `30·k` within that error (§4.2).

The engine obtains the series from IR-SKY's code, not from a copy of the grid. Until request R1 lands it calls
`transitSeries({ input, settings: C, bodies: ['Su'], startJdUt: start, endJdUt: end }, opts).series[0]`, the form of I8.
Under `C`, which is geocentric, `transitSeries` reads nothing of `input` (IR-SKY §3.8: the place only for topocentric
positions, never the birth instant). So `input` carries `req.place` and inert birth fields (`name` 'calendarYear',
1 January 0:00 of `year`, `timeMode` 'zone'). R1 replaces this with an entry that takes no `ChartInput`, with the
same values bit for bit.

### 2.6 Echoes and `source`

- `calendarAyanamsa = calA = effectiveCalendarAyanamsa(settings)` (panchanga §2.5.4).
- `source` is the fixed string `Siddhānta Śiromaṇi, Gaṇitādhyāya, Madhyamādhikāra, Adhikamāsādinirṇaya 6; panchanga
  §12.2, §13.1` (UTF-8; `ā` U+0101, `Ś` U+015A, `ṇ` U+1E47, `§` U+00A7, no other non-ASCII character).

### 2.7 Identities (asserted by the tests, §7)

- **I1.** `months` tiles `[start, end)` with identical numbers, and `12 ≤ months.length ≤ 13`.
- **I2.** Each month equals `amantaMonth(t, settings)` at `t = (start + end) / 2` of the month: `name`, `adhika` and
  `kshayaFollows` exactly, `start` and `end` within 10 ms.
- **I3.** `sankrantis` has 12 entries with `sign = 0 … 11`, strictly ascending, `start < s[0]`, `s[11] ≤ end + 10 ms`.
  Each `s[k]` equals `nextSankranti(s[k−1] or start, settings).jdUt` within 10 ms.
- **I4.** For each month `m` with no saṃkrānti within 10 ms of `m.start` or `m.end`, the number of entries of
  `sankrantis` in `(m.start, m.end]` is `1 − adhika + kshayaFollows`.
  - Within 10 ms the root tolerance (§0 "Roots") may return the instant on the other side of the new moon from the
    one `r` reads, and `r` decides the month (I2).
  - §4.7's 10 ms vectors: I4 holds with the saṃkrānti 5 ms before and 5 ms after the new moon. It fails in the float
    case of §2.4 "The guards": the root finder returns the saṃkrānti at the new moon itself, so it counts in the
    month that ends there, while `r` reads the Sun before the boundary and makes that month adhika. Request R10 asks
    the panchanga owner to make the two predicates agree.
  - `months.length = 12 + (number of adhika months) − (number of kshayaFollows months)` always: it reads only `r`
    (the `k` of §2.2 sum to the 12 signs from Mīna at `start` to Mīna at `end`).
- **I5.** `margins`: strictly ascending `newMoonJdUt`, each a boundary of an adhika or `kshayaFollows` month, and every
  such boundary present. With `r = r(newMoonJdUt)`:
  - a margin with `sign = r` (the first row of §2.4) has `hours ≤ 0`, `arcmin ≤ 0` and `sankrantiJdUt =
    elementStart('sunRashi', r, newMoonJdUt)`; one with `sign = (r + 1) mod 12` (the second row) has `hours ≥ 0`,
    `arcmin ≥ 0` and `sankrantiJdUt = elementEnd('sunRashi', r, newMoonJdUt)`, both bit for bit on `C`;
  - a 0 beside a non-zero value only with `|hours| ≤ 10 ms`;
  - `arcmin / 60 = wrap180(30·sign − λS(newMoonJdUt))` within 1e-9°.
- **I6.** `start = yearStart(year, settings)` bit for bit, and `end` = `yearStart(year + 1, settings)` within 10 ms
  for every named mode.
- **I7.** Every `months[i].start` and `end` is the same instant, within 10 ms, under every calendar ayanāṃśa that
  gives the same chain (the new moons do not depend on the ayanāṃśa, §0).
- **I8.** `sun` equals `transitSeries({ input, settings: C, bodies: ['Su'], startJdUt: start, endJdUt: end }).series[0]`
  bit for bit (any `input`: a geocentric series reads none of it). The interpolant at each saṃkrānti returns
  `30·sign` within 1e-6°, and at each margin's new moon `30·sign − arcmin/60` within 1e-6°.
- **I9.** Changing `place`, `core.positions.topocentric`, the sunrise settings or any other key not listed in §1
  changes nothing, bit for bit.

## 3. Edge cases

| Case | Rule |
|---|---|
| A saṃkrānti at a new moon | The half-open rule, read by `r` at the new-moon instant: if λS is at or past the boundary there, the saṃkrānti has occurred and belongs to the month that ends there (panchanga §12.2); its margin, when it is decisive, is of §2.4's first row, with `arcmin ≤ 0` and `hours ≤ 0` (0 when the crossing precedes the new moon by less than 10 ms). If λS is below the boundary, by any amount, it belongs to the next month; its margin is of the second row, with `hours ≥ 0` and `arcmin ≥ 0` (both 0 in the float case of §2.4 "The guards"). The instant in `sankrantis` may fall on either side of the new moon within 10 ms (I4). Vectors §4.7 |
| A saṃkrānti within 60 s of a new moon | panchanga §12.2's near-boundary case (`MASA_NEAR_BOUNDARY` on the day and birth records). The record names the month by the rule all the same and carries no flag (the contract has none); when the saṃkrānti decides an adhika or kṣaya month, its margin shows the gap. Among the named modes only SS_CITRA has such a pair in 1800–2398; the nearest is its 2020 margin of 30.45 s (§4.6). No other named mode has a saṃkrānti within 80 s of a new moon in 1800–2398 (§4.8) |
| An Adhika Caitra | With `af` true it is the year's first month and its Mīna margin precedes `start` (1964, 2029). With `af` false the year starts at the nija Caitra, and the Adhika Caitra closes the previous year (2028, §4.5) |
| A kṣaya year | One `kshayaFollows` month, with an adhika month on each side (SSŚ, HP-K). Under Lahiri, each of the five kṣaya months of 1800–2398 has an adhika month starting one to four lunations before it and another one to four after it (§4.8). Whether the record holds both depends on `af` (§4.8): with `af` false it does in all five years; with `af` true (the default) only in 1982. In 1822, 1963, 2123 and 2283 the second adhika month is an Adhika Caitra, which opens the next record as its `months[0]`, so the kṣaya year's record holds one adhika month. SSŚ's "within the year" therefore holds within one record only with `af` false; with `af` true it holds across the kṣaya year's record and the next. The year has 12 or 13 months (`af` true: 1963 12, 1982 13; `af` false: 13 in all five) |
| Caitra dropped (a kṣaya Phālguna) | One lunation runs from a new moon with the Sun in Kumbha to one with the Sun in Meṣa, so it holds the Mīna and the Meṣa saṃkrāntis. By §2.2 "Terms" it is the kṣaya month Phālguna (`name` 11, `kshayaFollows`), and Caitra is its dropped name: no new moon has the Sun in Mīna, so no amānta month is named Caitra. The lunation holds Mīna's whole solar month, so that month must be shorter than the lunation: solar months last 29.42 d or more and lunations at most 29.83 d (§2.1 "Bounds"), and only months near perihelion are that short. No named mode puts Mīna there in 1800–2398 (§4.8); a USER calendar ayanāṃśa can. Observed with the engine's `yearStart` (derived, `$SCRATCH/irpa3-fix1/vt/test/probe.test.ts`, output `probe-results.txt`; USER, T0 = J2000, mean, every 5°, years 1801–2397): a dropped Caitra at every value from −105° to −20°, none from −130° to −110° or from −15° to +10°. The year has no start (refusal (a)) and the year before has no end (refusal (b)). Vectors §4.7 (−30°, −57.5°, −90°) |
| §13.1's anchor repeats or skips a run | When the Mīna saṃkrānti falls within about a day of 1 January (a USER calA near −50°), two consecutive `year` values can get the same start, and the run before it is no year's start. The record follows `yearStart` for `start` and the chain for `end`. Vector §4.7 |
| The ends of the ephemeris | Refusal (c1) at the start of the range and (c2) at its end, only under a USER calendar ayanāṃśa (§4.7). Every named mode stays inside the range for 1800…2398 |
| Polar places, unknown birth time, DST and clock changes, the date line | Do not apply: the record reads no place, no birth and no clock. Every instant is JD UT; the consumer shows them on its own clock |
| Stations and retrograde re-entries | Do not apply: the Sun never stations, and E and λS increase strictly, so each crossing occurs once |
| A nakṣatra boundary | Does not apply: no nakṣatra enters the record |
| A sign boundary | The saṃkrāntis are the Sun's sign boundaries (§2.3); the margins expose the decisive ones (§2.4) |

## 4. Vectors

Tolerances, unless a vector says otherwise: names, flags, signs and counts exact; derived instants 1 s; `hours`
1 s / 3600 = 2.8e-4 h; `arcmin` 1e-3′ (1 s of solar motion is under 7.1e-4′).

### 4.1 Year bounds and months: the published values

| Id | Claim | Value | Source | Engine (derived) |
|---|---|---|---|---|
| X1 | 2026 has Adhika Jyeṣṭha | DRIK-DP 2026-06-05 and 2026-06-15 print "Jyeshtha (Adhik)" (panchanga §17.6) | published | Adhika Jyeṣṭha 2026-05-17 01:31:03.13 to 06-15 08:24:10.45 |
| X2 | Adhika Jyeṣṭha 2026 runs 17 May to 15 June | "Gujarati Adhik Jyeshta Maas 2026 begins on 17 May and ends on 15 June" (HP-GA) | published | as X1 |
| X3 | The 2026 boundaries are the new moons | PAC-PH (panchanga §17.3), IST to the minute: 03-19 06:53, 04-17 17:22, 05-17 01:31, 06-15 08:24, 07-14 15:14, 08-12 23:07, 09-11 08:57, 10-10 21:20, 11-09 12:32, 12-09 06:22, 2027-01-08 01:54 | published; ±1 min | 06:53:29.04, 17:21:48.56, 01:31:03.13, 08:24:10.45, 15:13:37.27, 23:06:45.34, 08:57:00.28, 21:20:05.44, 12:32:07.29, 06:21:51.49, 01:54:23.61 |
| X4 | 2029 starts with Adhika Caitra, then nija Caitra | DRIK-DP 2029-03-20 "Chaitra (Adhik)", Śaka 1951; 2029-04-20 "Chaitra" (panchanga §13.1, §17.6; E6A-X CAL-07) | published | `start` 2029-03-15 09:49:15.88 (Adhika Caitra, to 04-14 03:10:11.27) |
| X5 | 1963–64 and 1982–83, every new moon, saṃkrānti and status | NAOJ-R (§5.1) | published; ±0.5 min | §4.3, §4.4 |
| X6 | Kṣaya years | 1823, 1963, 1983, 2124, 2284 (OJ-K; HP-K lists 1983, 2124, 2284) | published (secondary) | Lahiri `kshayaFollows` lunations end in exactly these civil years: 1823-01-12, 1963-12-16, 1983-02-13, 2124-01-16, 2284-02-17 (§4.8) |
| X7 | Two adhika months lie on either side of a kṣaya month, one before and one after it (SSŚ: "within the year"); the two-saṃkrānti (kṣaya) lunation's kept name is Kārtika, Mārgaśīrṣa or Pauṣa (§2.2 "Terms") | SSŚ 6; HP-K: "one preceding it and another one following it", and the kṣaya "occurs only in one of the three Chandramana Months – Kartika Month, Margashirsha Month or Poush Month" | published | §4.8: one to four lunations away on each side. Both lie in the kṣaya year's record with `af` false; with `af` true (the default) the second is an Adhika Caitra that opens the next record in 1822, 1963, 2123 and 2283 (§3 "A kṣaya year") |
| X8 | A year has 12 or 13 months, never fewer | timeanddate, "Hindu leap year", `https://www.timeanddate.com/date/hindu-leap-year.html`, read 2026-12-11 | published (secondary) | §2.1 proof; §4.8 |
| X9 | Adhika Kārtika is rare; in 1901–2150 it occurs once, in 1963 | Wikipedia, "Adhika-masa", `https://en.wikipedia.org/wiki/Adhika-masa`, read 2026-12-11 | published (secondary) | Lahiri 1800–2398: Adhika Kārtika in 1963, 2321 and 2340; in 1901–2150 only in 1963 (§4.8) |

Raman, Yukteshwar and True Puṣya: no almanac on these ayanāṃśas was found, so their Adhika Āṣāḍha (INSTRUMENTS-PORT
§5.3) is derived (§4.2). panchanga's E6A-X CAL-04 contrast (an independent pyswisseph script) also gives Adhika
Āṣāḍha for Raman.

### 4.2 V1 (derived): 2026, the T1-01 acceptance

Settings: defaults (`calendarAyanamsa` LAHIRI, `af` true). The place is not read; T1-01 names Delhi.

- `start` = JD 2461118.557974994 = 2026-03-19 06:53:29.04; `end` = JD 2461502.493867159 = 2027-04-07 05:21:10.12.
  `J` = 13 (the chain from §2.1 ends at the first Mīna new moon of 2027).

| i | start (IST) | end (IST) | `r1`, `r2` | month |
|---|---|---|---|---|
| 0 | 2026-03-19 06:53:29.04 | 04-17 17:21:48.56 | 11, 0 | Caitra |
| 1 | 04-17 17:21:48.56 | 05-17 01:31:03.13 | 0, 1 | Vaiśākha |
| 2 | 05-17 01:31:03.13 | 06-15 08:24:10.45 | 1, 1 | **Adhika Jyeṣṭha** |
| 3 | 06-15 08:24:10.45 | 07-14 15:13:37.27 | 1, 2 | Jyeṣṭha |
| 4 | 07-14 15:13:37.27 | 08-12 23:06:45.34 | 2, 3 | Āṣāḍha |
| 5 | 08-12 23:06:45.34 | 09-11 08:57:00.28 | 3, 4 | Śrāvaṇa |
| 6 | 09-11 08:57:00.28 | 10-10 21:20:05.44 | 4, 5 | Bhādrapada |
| 7 | 10-10 21:20:05.44 | 11-09 12:32:07.29 | 5, 6 | Āśvina |
| 8 | 11-09 12:32:07.29 | 12-09 06:21:51.49 | 6, 7 | Kārtika |
| 9 | 12-09 06:21:51.49 | 2027-01-08 01:54:23.61 | 7, 8 | Mārgaśīrṣa |
| 10 | 2027-01-08 01:54:23.61 | 02-06 21:26:07.64 | 8, 9 | Pauṣa |
| 11 | 02-06 21:26:07.64 | 03-08 14:59:29.37 | 9, 10 | Māgha |
| 12 | 03-08 14:59:29.37 | 04-07 05:21:10.12 | 10, 11 | Phālguna |

- `sankrantis` (IST): Meṣa 2026-04-14 09:32:39.08, Vṛṣabha 05-15 06:22:02.28, Mithuna 06-15 12:53:00.65, Karka
  07-16 23:39:22.86, Siṃha 08-17 07:58:45.86, Kanyā 09-17 07:52:57.82, Tulā 10-17 19:51:42.10, Vṛścika 11-16
  19:43:12.89, Dhanu 12-16 10:25:02.64, Makara 2027-01-14 21:10:25.64, Kumbha 02-13 10:09:05.04, Mīna 03-15
  07:00:05.95. These agree with panchanga §17.5's independent `solcross_ut` values (2026 rows) to the second.
- `margins`:

| newMoonJdUt | sankrantiJdUt | sign | hours | arcmin |
|---|---|---|---|---|
| 2461177.334063947 (05-17 01:31:03.13) | 2461175.536137462 (Vṛṣabha 05-15 06:22:02.28) | 1 | −43.150236 | −104.063661 |
| 2461206.620954275 (06-15 08:24:10.45) | 2461206.807646453 (Mithuna 06-15 12:53:00.65) | 2 | +4.480612 | +10.704843 |

  Working of the second: `hours = (2461206.807646453 − 2461206.620954275) · 24 = 4.480612`; at the new moon
  λS = 59.821585961° (the series interpolant; the ephemeris value is the same within 1.2e-8°), so
  `arcmin = (60 − 59.821585961) · 60 = 10.7048`. T1-01 shows `new moon 4.48 h before Mithuna saṃkrānti` and 10.7′.
- **External checks of V1.** The month statuses: X1, X2. The month boundaries: X3; engine − PAC is −0.38 to +0.48 min.
  The decisive Mithuna saṃkrānti: DRIK-DP 2026-06-15 prints Sun "Vrishabha upto 12:59 PM" (panchanga §17.5), +5.98 min
  after the engine's 12:53:00.65, inside panchanga §2.5.9's band for Drik saṃkrāntis, [+5, +12] min. Drik's lag cannot
  change the status: the margin is 4.48 h.
- **`sun`.** One patch `{ t0: 2461118.0, stepDays: 1, n: 386 }` (`floor(2461118.557974994)` to
  `ceil(2461502.493867159) = 2461503`), `maxErrorDeg` 1e-6. Samples (derived): `lon[0] = 333.671141041`,
  `speed[0] = 0.995184057`; `lon[192] = 159.190114064`, `speed[192] = 0.979943692`; `lon[385] = 353.209093366`,
  `speed[385] = 0.984076590`. The interpolant at the Mithuna and Vṛṣabha saṃkrāntis gives 60.000000020° and
  30.000000077° (errors 2.0e-8° and 7.7e-8°).

**The same year under the other calendar ayanāṃśas.** The chain, `start`, `end` and every month boundary are those
of V1 (§0). Only the names and the margins change:

| calA | Adhika month | margins (IST saṃkrānti; hours; arcmin) |
|---|---|---|
| RAMAN | **Adhika Āṣāḍha** 06-15 08:24:10.45 to 07-14 15:13:37.27 | Mithuna 06-14 00:33:57.89, −31.836821, −76.073234; Karka 07-15 11:17:02.90, +20.057118, +47.849032 |
| YUKTESHWAR | **Adhika Āṣāḍha**, the same span | Mithuna 06-14 02:16:25.27, −30.129217, −71.992514; Karka 07-15 12:59:40.61, +21.767594, +51.929752 |
| TRUE_PUSHYA | **Adhika Āṣāḍha**, the same span | Mithuna 06-14 08:17:25.46, −24.112497, −57.618657; Karka 07-15 18:58:59.74, +27.756240, +66.218987 |
| KRISHNAMURTI | Adhika Jyeṣṭha, as Lahiri | Vṛṣabha 05-15 03:57:30.97, −45.558932, −109.874798; Mithuna 06-15 10:27:04.29, +2.048288, +4.893706 |

Under the three Adhika Āṣāḍha modes, the Mithuna saṃkrānti precedes the new moon of 06-15, so Jyeṣṭha (05-17) holds it
and the next lunation holds none.

### 4.3 V2 (published and derived): 1963–64, a kṣaya year (the literature vector)

Lahiri, `af` true. Year 1963: `start` 1963-03-25 17:39:38.17 (JD 2438114.006691754), `end` 1964-03-14 07:43:46.34
(JD 2438468.592897475), 12 months.

| Lunation from (IST) | Engine month | NAOJ-R label of that new moon |
|---|---|---|
| 1963-09-18 02:20:42.59 | Āśvina | — (before the table) |
| 1963-10-17 18:12:39.56 | **Adhika Kārtika** | Kārtika (Saṃsarpa), 18h12.6m |
| 1963-11-16 12:20:16.50 | Kārtika, `kshayaFollows` (Mārgaśīrṣa dropped) | Mārgaśīrṣa (Kṣaya – Aṃhaspati), or second Kārtika, 12h20.3m |
| 1963-12-16 07:36:15.04 | Pauṣa | Pauṣa, 7h36.2m |
| 1964-01-15 02:13:28.49 | Māgha | Māgha, 2h13.4m |
| 1964-02-13 18:31:08.99 | Phālguna | Phālguna, 18h31.1m |
| 1964-03-14 07:43:46.34 | (year 1964) **Adhika Caitra** | Caitra (Mala/Adhika), 7h43.7m |
| 1964-04-12 18:07:23.52 | (year 1964) Caitra | Caitra (Śuddha/Nija), 18h07.3m |
| 1964-05-12 02:31:36.79 | (year 1964) Vaiśākha | Vaiśākha, 2h31.6m |

- `sankrantis` of 1963 (IST): Meṣa 04-14 05:39:31.81, Vṛṣabha 05-15 02:33:32.39, Mithuna 06-15 09:13:03.70, Karka
  07-16 20:08:54.62, Siṃha 08-17 04:34:44.59, Kanyā 09-17 04:29:55.57, Tulā 10-17 16:24:28.58, Vṛścika 11-16
  16:09:36.80, Dhanu 12-16 06:46:24.84, Makara 1964-01-14 17:29:39.95, Kumbha 02-13 06:28:52.12, Mīna 03-14
  03:21:48.68. NAOJ-R prints Tulā 16h24.4m, Vṛścika 16h09.5m, Dhanu 6h46.4m, Makara 17h29.6m, Kumbha 6h28.8m, Mīna
  3h21.7m, and for 1964 Meṣa 04-13 11h51.9m (engine 11:52:06.36).
- `margins` of 1963 (three; the Vṛścika one is shared by the adhika month's end and the kṣaya month's start):

| newMoonJdUt | saṃkrānti (IST) | sign | hours | arcmin | from NAOJ-R (derived from published) |
|---|---|---|---|---|---|
| 2438320.029624581 | Tulā 10-17 16:24:28.58 | 6 | −1.803052 | −4.474730 | 16h24.4m − 18h12.6m = −1h48.2m = −1.803 h |
| 2438349.784913182 | Vṛścika 11-16 16:09:36.80 | 7 | +3.822305 | +9.633048 | 16h09.5m − 12h20.3m = +3h49.2m = +3.820 h |
| 2438379.587674081 | Dhanu 12-16 06:46:24.84 | 8 | −0.830611 | −2.113483 | 6h46.4m − 7h36.2m = −49.8 min = −0.830 h |

- Year 1964 opens with Adhika Caitra 1964-03-14 07:43:46.34 to 04-12 18:07:23.52. Its margins: Mīna 03-14 03:21:48.68
  (before `start`), −4.366018 h, −10.884096′; Meṣa 04-13 11:52:06.36, +17.745234 h, +43.492713′.
- This is SSŚ's pattern: a saṃsarpa (Adhika Kārtika) before the kṣaya and a second adhika (Adhika Caitra) after it.
  Under `af` true the Adhika Caitra is the first month of the record of 1964, so the record of 1963 holds one adhika
  month (12 months); under `af` false it is the last month of 1963's record (13 months, both adhika months; §4.8).

### 4.4 V3 (published and derived): 1982–83, a kṣaya year with 13 months

Lahiri, `af` true. Year 1982: `start` 1982-03-25 15:47:28.44 (JD 2445053.928801358), `end` 1983-04-13 13:28:18.86
(JD 2445437.832162738), 13 months.

| Lunation from (IST) | Engine month | NAOJ-R label of that new moon |
|---|---|---|
| 1982-09-17 17:39:05.39 | **Adhika Āśvina** | Āśvina (Saṃsarpa), 17h39.1m |
| 1982-10-17 05:34:06.67 | Āśvina | Kārtika, 5h34.1m |
| 1982-11-15 20:39:54.17 | Kārtika | Mārgaśīrṣa, 20h39.9m |
| 1982-12-15 14:48:03.55 | Mārgaśīrṣa | Pauṣa, 14h48.0m |
| 1983-01-14 10:37:46.70 | Pauṣa, `kshayaFollows` (Māgha dropped) | Māgha (Kṣaya – Aṃhaspati), 10h37.7m |
| 1983-02-13 06:01:49.33 | **Adhika Phālguna** | Phālguna (Mala/Adhika), 6h01.8m |
| 1983-03-14 23:13:25.67 | Phālguna | Phālguna (Śuddha/Nija), 23h13.4m |
| 1983-04-13 13:28:18.86 | (year 1983) Caitra | Caitra, 13h28.3m |

- `sankrantis` (IST, those NAOJ-R prints): Kanyā 1982-09-17 01:22:57.66 (NAOJ-R 1h25.8m), Tulā 10-17 13:16:57.32
  (13h16.8m), Vṛścika 11-16 13:01:35.08 (13h01.5m), Dhanu 12-16 03:37:43.08 (3h37.7m), Makara 1983-01-14 14:20:41.75
  (14h20.7m), Kumbha 02-13 03:20:33.88 (3h20.4m), Mīna 03-15 00:14:56.30 (0h14.8m).
- `margins` (five; the Kumbha one is shared by the kṣaya month's end and Adhika Phālguna's start): Kanyā −16.268814 h,
  −39.690992′; Tulā +7.714070 h, +19.142769′; Makara +3.715293 h, +9.464834′; Kumbha −2.687625 h, −6.795618′; Mīna
  +1.025175 h, +2.555675′.
- `months.length = 13 = 12 + 2 − 1` (I4).

### 4.5 V4 (derived): 2029 and `startsAtAdhikaChaitra`

- **2029, Lahiri, `af` true.** `start` 2029-03-15 09:49:15.88 (JD 2462210.680044949), Adhika Caitra to 2029-04-14
  03:10:11.27, `end` 2030-04-03 03:32:33.22 (JD 2462594.418440104), 13 months. Margins: Mīna 2029-03-14 19:23:30.98
  (before `start`), −14.429139 h, −35.964311′; Meṣa 04-14 03:54:10.68, +0.733167 h, +1.796543′. The 44 min gap is
  panchanga §17.6's case, and the nearest decisive pair of 2020–2030. External: X4.
- **2029, KRISHNAMURTI.** The same `start` and `end`; Caitra 2029-03-15 to 04-14 (the KP Meṣa saṃkrānti 04-14
  01:31:53.38 precedes the 03:10:11.27 new moon), then **Adhika Vaiśākha** 04-14 03:10:11.27 to 05-13 19:12:09.55.
  Margins: Meṣa −1.638303 h, −4.014593′; Vṛṣabha 05-14 22:21:25.74, +27.154495 h, +65.523863′. This is E6A-X
  CAL-07's contrast.
- **2028, Lahiri, `af` false.** `start` 2028-03-26 10:01:19.94 (JD 2461856.688425243), `end` 2029-04-14 03:10:11.27
  (JD 2462240.402908266, the nija Caitra), 13 months, the last **Adhika Caitra** 2029-03-15 09:49:15.88 to 04-14
  03:10:11.27. Its Meṣa margin's saṃkrānti (04-14 03:54:10.68) lies after `end`.
- **2029, Lahiri, `af` false.** `start` 2029-04-14 03:10:11.27, `end` 2030-04-03 03:32:33.22. So `end(2028) =
  start(2029)` under `af` false as under `af` true.

### 4.6 V5 (derived): a saṃkrānti within 60 s of a new moon

`calendarAyanamsa` SS_CITRA, year 2020: `start` 2020-03-24 14:58:12.62 (JD 2458932.894590497), `end` 2021-04-12
08:00:50.68 (JD 2459316.604753196), 13 months, **Adhika Kārtika** 2020-10-17 01:01:02.79 to 11-15 10:37:11.09.

| newMoonJdUt | saṃkrānti (IST) | sign | hours | arcmin |
|---|---|---|---|---|
| 2459139.313226700 (10-17 01:01:02.79) | Tulā 10-16 10:30:14.78 | 6 | −14.513336 | −36.005008 |
| 2459168.713322759 (11-15 10:37:11.09) | Vṛścika 11-15 10:37:41.54 | 7 | +0.008459 | +0.021308 |

The Vṛścika saṃkrānti follows the new moon by 30.45 s, so `sankrantiWithin60s` is true at that new moon. Were it
30.45 s earlier or more, the lunation from 10-17 would hold it and would not be adhika. Lahiri gives Adhika Āśvina in 2020 instead (2020-09-17 16:30:12.46 to
10-17 01:01:02.79; panchanga §17.6's list).

### 4.7 V6 (derived): USER calendar ayanāṃśas, the refusals and §13.1's anchor

USER with `userT0JdTt = 2451545.0`, `userAyanT0Kind = 'mean'` and `userAyanT0Deg` as given; `calendarAyanamsa`
USER. Instants in UT.

- **A repeated and a skipped run (`userAyanT0Deg = −49.6`).** The Mīna saṃkrānti falls near 1 January:
  - year 2020: the first Mīna saṃkrānti after 2020-01-01 0h UT is 2020-01-01 15:39:45.60, and `start(2020)` =
    2020-01-24 21:41:59.52 (JD 2458873.404161155);
  - the next Mīna saṃkrānti is 2020-12-31 21:51:31.93, before 2021-01-01 0h UT, so year 2021's anchor skips it and
    finds 2022-01-01 04:06:19.60, as year 2022's does: `start(2021) = start(2022)` = 2022-01-02 18:33:30.28
    (JD 2459582.273267090), bit for bit;
  - the Caitra run after 2020-12-31 is no year's start. The chain gives `end(2020)` = its new moon, 2021-01-13
    05:00:10.57 (JD 2459227.708455682, `J` = 12), not `start(2021)`.

  The same happens every four years (2025 and 2026, 2029 and 2030). The test asserts `end(2020)` above, that
  `calendarYear(2021)` and `calendarYear(2022)` are equal, and that `end(2020) < start(2021)`.
- **Caitra dropped (`userAyanT0Deg = −57.5`).** New moon 2011-12-24 18:06:23.31 UT with the Sun in Kumbha; Mīna
  saṃkrānti 20:26:04.14; Meṣa saṃkrānti 2012-01-23 07:11:37.60; next new moon 07:39:16.59 with the Sun in Meṣa. That
  lunation holds two saṃkrāntis: it is the kṣaya month Phālguna, Caitra is its dropped name, and no new moon has the
  Sun in Mīna (§3).
  - `calendarYear(2011)`: refusal (a).
  - `calendarYear(2010)`: `start` 2011-01-04 09:02:36.62; the chain's 13 new moons have signs 0, 1, 2, 3, 4, 5, 6, 7,
    8, 9, 9, 10, 0 (an Adhika Māgha, then the kṣaya Phālguna), so no `J`: refusal (b).
  - `calendarYear(2012)`: `start` 2013-01-11 19:43:37.21, `J` = 12, `end` 2014-01-01.
- **Caitra dropped elsewhere (derived with the oracle's helpers, `$SCRATCH/irpa3-fix1/derive.py`).** The same
  structure, a lunation from a new moon with the Sun in Kumbha to one with the Sun in Meṣa:
  - `userAyanT0Deg = −30`: new moon 1958-01-19 22:07:47.09 UT; Mīna saṃkrānti 23:44:22.61; Meṣa saṃkrānti
    1958-02-18 13:58:13.44; next new moon 15:38:10.10. `calendarYear(1958)`: refusal (a).
  - `userAyanT0Deg = −90`: new moon 1938-11-22 00:04:40.44 UT; Mīna saṃkrānti 02:54:47.50; Meṣa saṃkrānti
    1938-12-21 16:13:36.35; next new moon 18:06:40.02 (Mīna falls in November and December). `calendarYear(1938)`:
    refusal (a).
- **The start of the range (`userAyanT0Deg = −45.6`).** Year 1800: the first Mīna saṃkrānti after JD_UT_MIN + 1e-3 is
  1800-01-02 03:40:41.04. The new moon at or before it, 1799-12-26 14:55:46.10 (the review's independent script,
  `$SCRATCH/advrev-irpa3-r2-astro/kc.out`, and `$SCRATCH/irpa3-fix2/start1800.py`), precedes JD_UT_MIN
  (1800-01-01 01:09 UT); the search evaluates JD 2378496.403. Refusal (c1), INVALID_INPUT. The year's Caitra itself,
  the next new moon 1800-01-25 03:20:59.40 (JD 2378520.639576, the Sun in Mīna), lies inside the range: only the
  anchor's search leaves it.
- **The end of the range (`userAyanT0Deg = −57.5`, `$SCRATCH/irpa3-fix2/enddetail.py`).** Year 2398: the Mīna
  saṃkrānti after 2398-01-01 is 2398-12-30 02:14:30.73, and `start(2398)` = 2399-01-07 22:38:56.14 (JD
  2597283.443705, the Sun in Mīna). The chain's twelfth new moon is 2399-12-27 23:53:43.86 (JD 2597637.495646), with
  the Sun in Kumbha (λS 327.61°), so the next Caitra run lies after it; the thirteenth search starts at JD
  2597663.4956, past JD_UT_MAX (2597641.493, 2399-12-31 23:49:55 UT). Refusal (c2), INVALID_INPUT.
- **A saṃkrānti within 10 ms of a new moon (derived (engine) in the TS test; the oracle test builds the same on its
  own new moon).** On V1's chain, the new moon of 2026-06-15 (`nm`, the start of V1's `months[3]`), with `d0 = 24 +
  λS(nm) − 60`, λS read under `userAyanT0Deg = 24`. Lowering the ayanāṃśa by `x` raises λS by `x` at every instant and
  leaves the new moons where they are (§0), so `userAyanT0Deg = d0` puts λS(nm) at 60° to float rounding. Year 2026:
  - **5 ms after** (`d0 + 5.5e-8`; λS(nm) 5.5e-8° below 60°, about 5 ms of solar motion at 0.957 °/d): `months[2]`
    is Adhika Jyeṣṭha; the margin at `nm` has `sign` 2, `0 < hours · 3600 ≤ 0.01` and `arcmin` +3.3e-6′; I4 holds.
  - **5 ms before** (`d0 − 5.5e-8`): `months[2]` is Jyeṣṭha and `months[3]` Adhika Āṣāḍha; the margin at `nm` has
    `sign` 2, `−0.01 ≤ hours · 3600 ≤ 0` and `arcmin` −3.3e-6′ (`hours` is 0 when `transitionBefore` returns the
    new moon itself, §2.4 "Signs"); I4 holds.
  - **The float case** (`d0` moved by a few ulps until `floor(λS(nm) / 30)` is 1 and `wrap180(λS(nm) − 60)` is 0;
    the test asserts that it gets there): `months[2]` is Adhika Jyeṣṭha, as `r` reads; the margin at `nm` has
    `sign` 2, `sankrantiJdUt = nm`, `hours` 0 and `arcmin` ≥ 0 within 1e-9′ of 0 (§2.4 "The guards"; before them,
    `hours` 8 766.045). `sankrantis[2]` lies within 10 ms of `nm`, and I4 holds for every month but `months[2]` and
    `months[3]`, whose shared bound has the saṃkrānti within 10 ms (I4; request R10).

### 4.8 The scan, 1800–2398 (derived)

`$SCRATCH/irpa3/scan.py`: every year 1800…2398 under each of the 15 named calendar ayanāṃśas with `af` true, and
LAHIRI with `af` false (599 years each). In every run:

- `months.length` is 12 in 378 years and 13 in 221, and every year has 12 saṃkrāntis. The total is fixed: the first
  `start` and the last `end` are the same new moons under every mode (§0), 7 409 lunations.
- `end(year) = start(year + 1)` within 0.02 s for every year (no gap, no repeat), and the chain's `end` equals
  `yearStart(year + 1)` within 0.02 s.
- The two-saṃkrānti (kṣaya) lunation's kept name is Kārtika, Mārgaśīrṣa or Pauṣa (SSŚ's "three months from
  Kārtika", §2.2 "Terms"). Read by the dropped name, Lahiri's 1982 and 2283 kṣaya months (dropped name Māgha) would
  fall outside it.
- adhika − kṣaya = 221 in every mode (I4 summed).
- Earliest `start` JD 2378579.848105, latest `end` JD 2597372.709507.

The last column is the margin with the smallest `|hours|` in the 599 years: its new moon (IST), its saṃkrānti and its
`hours` in seconds. In every mode but LAHIRI and TRUE_CITRA it is also the saṃkrānti nearest to any new moon (by arc).
Under LAHIRI and TRUE_CITRA the pair nearest by arc is decisive too (it bounds an Adhika Śrāvaṇa) but is not the
table's: the table ranks by `|hours|`, and these pairs have the smaller arc but the larger `|hours|`, because the Sun
is slower in July and August (about 0.955 °/d) than in October and January (derived, `$SCRATCH/irpa3-fix2/chk.py`;
the review's independent script agrees to 3e-6′):

| calA | Nearest pair by arc | Margin | Table's pair |
|---|---|---|---|
| LAHIRI | Adhika Śrāvaṇa from 2137-07-18 10:29:30.01; Karka 10:15:05.31 | −864.70 s, −0.573085′ | 2284, +822.98 s, +0.582284′ |
| TRUE_CITRA | Adhika Śrāvaṇa 2389-07-23 23:32:00.67 to 08-22 07:27:48.66; Siṃha 08-22 07:41:19.51 | +810.85 s, +0.541422′ | 2359, −787.23 s, −0.542312′ |

The smallest arc of any pair, outside
SS_CITRA, is 0.0598′ (TRUE_PUSHYA, 2262); at the Sun's fastest, 1.02 °/d, that is 84 s, so no other mode has a
saṃkrānti within 80 s of a new moon.

| calA | adhika | kṣaya years (`year` of the record) | nearest decisive pair |
|---|---|---|---|
| LAHIRI (both `af`) | 226 | 1822, 1963, 1982, 2123, 2283 | 2284-01-18 18:56:41.43, Makara, +822.98 s |
| LAHIRI_ICRC | 226 | as LAHIRI | 2284-01-18 18:56:41.43, Makara, +797.26 s |
| LAHIRI_1940 | 226 | as LAHIRI | 2359-10-23 04:00:04.85, Tulā, +166.21 s |
| LAHIRI_VP285 | 226 | as LAHIRI | 2137-07-18 10:29:30.01, Karka, −287.28 s |
| TRUE_CITRA | 226 | as LAHIRI | 2359-10-23 04:00:04.85, Tulā, −787.23 s |
| KRISHNAMURTI | 226 | as LAHIRI | 2283-10-21 14:40:08.55, Tulā, +186.36 s |
| KRISHNAMURTI_VP291 | 226 | as LAHIRI | 2237-09-20 07:35:52.64, Kanyā, +887.46 s |
| RAMAN | 226 | 1814, 1955, 2096, 2115, 2256 | 1877-06-11 20:02:36.23, Mithuna, −108.76 s |
| YUKTESHWAR | 225 | 1955, 2096, 2115, 2256 | 2294-10-20 03:14:24.13, Tulā, +329.70 s |
| TRUE_PUSHYA | 227 | 1936, 1955, 2096, 2237, 2256, 2397 | 2262-06-17 19:42:33.08, Mithuna, +90.01 s |
| TRUE_REVATI | 227 | 1825, 1901, 2042, 2061, 2202, 2362 | 2306-03-16 00:36:24.99, Mīna, −99.54 s |
| USHA_SHASHI | 227 | as TRUE_REVATI | 2346-08-18 09:07:45.07, Siṃha, −449.81 s |
| FAGAN_BRADLEY | 229 | 1849, 1868, 2009, 2150, 2169, 2310, 2329, 2386 | 1955-08-18 01:27:59.56, Siṃha, −142.07 s |
| SURYASIDDHANTA | 226 | 1928, 1947, 2088, 2248, 2389 | 2389-12-18 14:26:48.39, Dhanu, +562.93 s |
| SS_CITRA | 231 | 1841, 1860, 1917, 1936, 2001, 2077, 2096, 2161, 2237, 2397 | 2020-11-15 10:37:11.09, Vṛścika, +30.45 s (V5) |

Lahiri's five kṣaya months each have an adhika month before them (Āśvina or Kārtika) and one after them (Caitra or
Phālguna). Counted in lunations from the kṣaya month's start to the adhika month's start:

| Kṣaya month starts | Kept name, dropped name | Adhika before | Lunations | Adhika after | Lunations |
|---|---|---|---|---|---|
| 1822-12-13 | Mārgaśīrṣa, Pauṣa | Āśvina, 1822-09-15 | 3 | Caitra, 1823-03-13 | 3 |
| 1963-11-16 | Kārtika, Mārgaśīrṣa | Kārtika, 1963-10-17 | 1 | Caitra, 1964-03-14 | 4 |
| 1983-01-14 | Pauṣa, Māgha | Āśvina, 1982-09-17 | 4 | Phālguna, 1983-02-13 | 1 |
| 2123-12-18 | Mārgaśīrṣa, Pauṣa | Āśvina, 2123-09-20 | 3 | Caitra, 2124-03-16 | 3 |
| 2284-01-18 | Pauṣa, Māgha | Āśvina, 2283-09-22 | 4 | Caitra, 2284-03-18 | 2 |

The names are also the independent script's (`$SCRATCH/irpa3-rev1/kn.out`); NAOJ-R prints the dropped names of 1963
and 1983 (§5.1).

Which record holds the two adhika months (derived, `$SCRATCH/irpa3-fix2/x7.py`; the review's independent run,
`$SCRATCH/advrev-irpa3-r2-astro/x7.out`, agrees):

| Kṣaya year (record) | `af` true: months, adhika months in the record | `af` true: `months[0]` of `year + 1` | `af` false: months, adhika months in the record |
|---|---|---|---|
| 1822 | 12; Adhika Āśvina | Adhika Caitra 1823-03-13 | 13; Adhika Āśvina, Adhika Caitra |
| 1963 | 12; Adhika Kārtika | Adhika Caitra 1964-03-14 | 13; Adhika Kārtika, Adhika Caitra |
| 1982 | 13; Adhika Āśvina, Adhika Phālguna | Caitra 1983-04-13 | 13; the same months as `af` true |
| 2123 | 12; Adhika Āśvina | Adhika Caitra 2124-03-16 | 13; Adhika Āśvina, Adhika Caitra |
| 2283 | 12; Adhika Āśvina | Adhika Caitra 2284-03-18 | 13; Adhika Āśvina, Adhika Caitra |

`start` is the same under both `af` in all five (no year among them begins with an Adhika Caitra); `end` differs where
`year + 1` begins with one. An Adhika Caitra after a kṣaya month thus closes the kṣaya year with `af` false and opens
the next year with `af` true; which year the tradition assigns it to is request R4's question.

Adhika Kārtika under Lahiri, 1800–2398 (derived: the `calendarYear` records of every year, and an independent
pyswisseph script with its own Newton roots, `$SCRATCH/irpa3-rev1/adhika-kartika.out`): 1963, 2321 and 2340; in
1901–2150 only 1963 (X9). The scan above counted adhika months per mode, not their names, so these figures come from a
separate count. The instants below are the independent script's; the oracle (`$SCRATCH/irpa3-fix1/derive.out`) and the
engine (§7) agree within 1 s.

| Record year | Adhika Kārtika (IST) | Its margins (saṃkrānti; hours) |
|---|---|---|
| 1963 | 1963-10-17 18:12:39.56 to 11-16 12:20:16.50 | Tulā 10-17 16:24:28.58, −1.803052; Vṛścika 11-16 16:09:36.80, +3.822305 (§4.3) |
| 2321 | 2321-10-22 11:01:47.51 to 11-20 20:45:01.57 | Tulā 10-22 10:43:40.08, −0.302066; Vṛścika 11-21 11:01:54.76, +14.281443 |
| 2340 | 2340-10-22 10:32:24.11 to 11-20 21:16:43.21 | Tulā 10-22 07:36:04.49, −2.938782; Vṛścika 11-21 07:54:44.35, +10.633651 |

## 5. The almanac comparison (PA3 acceptance)

### 5.1 NAOJ-R (the Indian Astronomical Ephemeris), 1963–64 and 1982–83

- **Transcription.** `test/fixtures/calendar-year/naoj-iae.json` holds each printed row: the instant (IST, to 0.1 min),
  its kind (new moon or saṃkrānti with its sign) and the printed month label of each new moon. It records the URL, the
  access date and that the page states no zone.
- **Reading.** The page was read as text, in which the labels stand in rows beside the instants. Each label is
  assigned to the new moon that opens its lunation: the only assignment under which every lunation from the saṃsarpa
  to the next Caitra carries exactly one label. The instants do not depend on it; the flags and names do, so the
  fixture records the assignment with each label. A check against a scan of the printed Ephemeris is part of R4.
- **The zone.** With IST every printed instant agrees with the engine (§4.3, §4.4). Engine − printed, in minutes:
  −0.025 to +0.206 for 29 of the 30 rows (1963–64, 15 rows: −0.025 to +0.206; 1982–83, 14 rows: −0.010 to +0.165).
- **The exception.** Kanyā 1982-09-17: printed 1h25.8m, engine 01:22:57.66, −2.84 min. No other row differs by more
  than 0.21 min, and this one decides nothing: its margin is 16.27 h. The fixture keeps the printed value and marks the
  row `notCompared` with that reason.
- **The labels.** NAOJ-R and the engine agree on:
  - every new moon instant and every saṃkrānti instant (±0.5 min, the row above excepted);
  - the saṃsarpa: Adhika Kārtika 1963 and Adhika Āśvina 1982 are adhika in the engine;
  - the kṣaya month (aṃhaspati): the engine's `kshayaFollows` lunation, 1963-11-16 and 1983-01-14;
  - the dropped name: Mārgaśīrṣa (1963) and Māgha (1983);
  - Mala/Adhika and Śuddha/Nija: Adhika Caitra and Caitra 1964, Adhika Phālguna and Phālguna 1983.

  They differ in naming, which is a convention (panchanga §12.2: "Kshaya masa naming … differs among almanacs";
  §19 item 3):
  - NAOJ-R names the kṣaya lunation by its second saṃkrānti, which is the engine's dropped name (Mārgaśīrṣa, Māgha);
    the engine names it by its first saṃkrānti (Kārtika, Pauṣa) with `kshayaFollows`. For 1963 NAOJ-R gives "second Kārtika" as an alternative, which is the
    engine's name.
  - In 1982 the three lunations between the saṃsarpa and the aṃhaspati (from 10-17, 11-15 and 12-15) carry the next
    name in NAOJ-R (Kārtika, Mārgaśīrṣa, Pauṣa) and §12.2's in the engine (Āśvina, Kārtika, Mārgaśīrṣa). NAOJ-R counts
    the saṃsarpa as the month Āśvina itself; the engine follows §12.2 and calls it Adhika Āśvina, with the nija
    Āśvina next.
  - This is not peculiar to 1982. Read by NAOJ-R's convention, every lunation strictly between the saṃsarpa and the
    aṃhaspati takes the next name, and the aṃhaspati itself its second saṃkrānti's. With §4.8's distances (saṃsarpa
    to aṃhaspati, in lunations), Lahiri's kṣaya years differ from the engine's labels as follows: 1822 (3
    lunations: 2 lunations renamed, and the aṃhaspati), 1963 (1: the aṃhaspati only), 1982 (4: 3 and the aṃhaspati),
    2123 (3: 2 and the aṃhaspati), 2283 (4: 3 and the aṃhaspati). Only 1963 and 1982 are checked against print
    (this section); the other three are the convention applied to §4.8's table (derived).

  The test therefore compares instants, the adhika and `kshayaFollows` flags and the dropped name, and records the
  label differences in the fixture as `convention` rows. Whether to offer the IAE convention is the panchanga
  owner's question (R4).
- **Status: met.** Every compared row passes.

### 5.2 The T1-01 acceptance

2026, Lahiri: Adhika Jyeṣṭha with the Mithuna margin +4.480612 h, +10.704843′ (V1); under RAMAN, YUKTESHWAR and
TRUE_PUSHYA Adhika Āṣāḍha (§4.2). External support: X1–X3 and Drik's Mithuna saṃkrānti for Lahiri; none for the other
three (derived only).

## 6. Extension: `calendar-year-ext`

- **Producers.** TypeScript: `src/engine/dumpExt/calendarYear.ts`, `calendarYearExtDump`. Oracle:
  `oracle/py/calendar_year.py`, `calendar_year_ext` (registered by IC). Per case, with the case's calc settings and ΔT.
- **The year.** `N = floor(jd_ut + tz_offset_hours/24 + 0.5)`; `year` is the proleptic Gregorian year of the civil
  date N (as IR-PA §8 "Day"). The section is `calendarYear({ place: <the case place>, settings, year })`.
- **Refusal.** When the entry refuses (§1), the section is `null`. No generated case (1900–2100, named modes) is
  refused.

```
"calendar-year-ext": {
  "year": int,
  "start_jd", "end_jd", "calendar_ayanamsa",
  "months":     [ { "name", "adhika", "kshaya_follows", "start_jd", "end_jd" } ],
  "sankrantis": [ { "at_jd", "sign" } ],
  "margins":    [ { "new_moon_jd", "sankranti_jd", "sign", "hours", "arcmin" } ],
  "sun": { "body", "max_error_deg", "patches": [ { "t0_jd", "step_days", "n", "lon": [n], "speed": [n] } ] },
  "source"
}
```

- Field names are the contract's in snake case; lists keep their order.
- **Tolerances.** `oracle/py/calendar_year.py` defines `TOLERANCE(path)`:
  - elements of `lon`: `(1e-6, True)`, degrees, circular; elements of `speed`: `(1e-6, False)` (IR-SKY §8.3);
  - keys ending in `_jd`: `(1e-5, False)`;
  - `hours`: `(5e-4, False)`, two `_jd` tolerances in hours (2 × 1e-5 × 24 = 4.8e-4);
  - `arcmin`: `(1e-3, False)`, one `_jd` tolerance of solar motion (1e-5 d × 1.02 °/d × 60 = 6.1e-4);
  - every other float (`step_days`, `max_error_deg`): `(1e-9, False)`.
- Ints, bools, strings, nulls and list lengths are compared exactly.
- **Keys.** The top-level keys are `["year", "start_jd", "end_jd", "calendar_ayanamsa", "months", "sankrantis",
  "margins", "sun", "source"]`. IR-PA3 writes them into its row of `ORACLE_EXT_SECTION_KEYS` in
  `test/integration/dump.test.ts` (R3) and into the key-order check of `oracle/tests/test_calendar_year.py`.
- **Variants.** `VARIANTS = {"calendar-year-ext": p.BASIS_PATHS + ["panchanga.year.startsAtAdhikaChaitra"]}`, with
  `p.BASIS_PATHS` the calendar-basis paths of `oracle/py/panchanga.py` (the USER keys, `core.positions.topocentric`,
  `panchanga.calendarAyanamsa`). `core.ayanamsa.mode` is not declared, as in the panchanga precedent.
- **Variant file** `oracle/variants/calendarYear.json`, `sections: ["calendar-year-ext"]`, patches:
  - `calendarAyanamsa` RAMAN, KRISHNAMURTI, YUKTESHWAR, TRUE_PUSHYA, SS_CITRA and 'chart';
  - `calendarAyanamsa` USER with `userT0JdTt` 2435553.5, `userAyanT0Deg` 23.5, `userAyanT0Kind` 'mean' (as
    `panchangaCycle.json`);
  - `year.startsAtAdhikaChaitra` false;
  - `core.positions.topocentric` true, which must change nothing.
- **Acceptance.** The 500-case cross-check (`gen_cases.py 500 --seed 4242`) gives 0 `calendar-year-ext` mismatches,
  and the sweep gives 0 mismatches on every patch.

## 7. Tests

- **`test/panchanga/calendar-year.test.ts`:**
  - V1 (2026, Lahiri): every instant to 1 s; names, flags, signs and counts exact; margins to §4's tolerances; the
    `sun` patch, the three samples and the interpolant at the two saṃkrāntis. The samples are values at fixed UT
    instants, so the ΔT difference of §0 moves them by up to 0.33 s of solar motion (measured in 2026: 2.07e-6°). The
    engine's test compares them at 1 s of solar motion, 1.2e-5°, and 1 s of the Sun's acceleration, 1e-8 °/d. The
    oracle, which shares the derivation's ΔT, compares them at 1e-9° and 1e-9 °/d.
  - V1 under RAMAN, YUKTESHWAR, TRUE_PUSHYA and KRISHNAMURTI (§4.2).
  - X3: the 11 PAC-PH new moons of V1 within ±1 min.
  - V2 and V3 against the NAOJ-R fixture (§5.1): instants ±0.5 min, the flags and the dropped names; the
    `notCompared` row is asserted to differ by more than 2 min, so that a correction of the fixture is seen; and the
    derived values of §4.3–§4.4 to 1 s.
  - V4 (2029 Lahiri and KRISHNAMURTI; 2028 and 2029 with `af` false), V5 (SS_CITRA 2020, with
    `sankrantiWithin60s` true at the Vṛścika margin's new moon and `amantaMonth(…).nearBoundary` true for the Adhika
    Kārtika), V6 (the repeat; the dropped Caitras at −30°, −57.5° and −90°, each lunation a kṣaya Phālguna; the four
    refusals (a), (b), (c1) and (c2) with their codes and messages; the three 10 ms vectors, with the margin's
    saṃkrānti equal to `elementStart` or `elementEnd`, the sign rule of §2.4 and I4 as §4.7 states it). Refusal (a)'s
    code and message are asserted as §1 (a) states them, at the entry for the three dropped Caitras and through main's
    handler for 2011. Those assertions fail until R2 lands: the entry passes on `yearStart`'s plain `Error`, which
    reaches IPC as INTERNAL, against IC §6. They are kept failing on purpose, so that the break stays visible.
  - Each margin of V2 and V3 that NAOJ-R prints both ends of (the printed saṃkrānti minus the printed new moon, derived
    from published) within 1 min of the engine's `hours`, the two instants' tolerances added, with the same sign:
    five in 1963–64, four in 1982–83 (the Kanyā row is not compared).
  - I1–I9 for every year 1990–2035 under LAHIRI and RAMAN, and for the ten kṣaya years of §4.8 under LAHIRI and
    RAMAN; I5 with its sign rule and its `elementStart` / `elementEnd` equality. I9 changes, at once, the chart's ayanāṃśa mode and display, the three USER parameters, the nodes,
    topocentric positions, the houses, the sunrise, and every `panchanga` key but `calendarAyanamsa` and
    `year.startsAtAdhikaChaitra`, and moves the place; the other units' keys keep their defaults.
  - The SSŚ properties on Lahiri's five kṣaya years: the kṣaya month's kept and dropped names (§4.8's table), the
    kept name Kārtika, Mārgaśīrṣa or Pauṣa, and an adhika month starting one to four lunations before it and another
    one to four after it (§4.8's table, exactly). And which record holds them (§4.8's second table): with `af` true
    the kṣaya year's record holds both only in 1982, and in the other four one, the second being `months[0]` of
    `year + 1`, an Adhika Caitra; with `af` false the record holds both in all five.
  - X9: Adhika Kārtika in 1901–2150 only in 1963; and the Adhika Kārtika of 2321 and 2340 with its bounds and margins
    (§4.8).
  - §4.8's pairs nearest by arc: LAHIRI 2137 and TRUE_CITRA 2389, each a margin of an Adhika Śrāvaṇa, against the
    table's pairs (2283's Makara and 2359's Tulā): the smaller arc and the larger `|hours|`.
  - R8's rule for the year that holds an instant: 2026-02-01 lies in the Caitra year 2025 (`end(2025)` = V1's
    `start`), 2026-06-15 in 2026; under USER −49.6° (§4.7) 2021-06-01 lies in none and 2020-06-01 in 2020.
  - Cancellation: a signal already aborted throws CANCELLED, and so does one aborted after the first polls.
  - The answer over IPC (main's handler, IC's validator first): a valid request gives `{ ok: true }` with the entry's
    value, `year` 1799 gives INVALID_INPUT at `request.year`, and refusals (a) and (b) give INVALID_INPUT with their
    messages ((a) after R2).
  - The section `calendar-year-ext` (§6): registered under its key; present in every case's dump with the §6 keys in
    order at every level; `year` the year of the case's civil date (2024-12-31 19:12 UT is 2025 at UTC+05:30 and 2024
    at UTC−04:30); the entry's record field for field under the case's settings and ΔT (a fixed-ΔT case included);
    'chart' on RAMAN gives RAMAN, and topocentric positions change nothing.
- **`oracle/tests/test_calendar_year.py`:** V1–V6 on the oracle (the 10 ms vectors built on the oracle's own new
  moon, the four refusals), I1–I5 for 2020–2030 and the kṣaya years (I5's sign rule; its equality with panchanga.ts's
  functions is the engine's test), X7 with both `af`, §4.8's pairs nearest by arc, and the section's key order.
- **The `calendar-year-ext` row** of `ORACLE_EXT_SECTION_KEYS` (R3).
- The 599-year scan of §4.8 is not a test (it takes minutes); its script stays in the scratchpad and its figures here.

## 8. Bench budget

- **IC §14 line 9**: `calendarYear` at the bench natal place, the civil year of t₀, host A, p95 ≤ 150 ms, judged on
  landing. S15's named exception for the Year spiral is 200 ms end to end (INSTRUMENTS-PORT §6.7); it does not relax
  line 9.
- **The cost model** (derived, `count.py`, 2026 Lahiri, with panchanga §9.1's steps):
  - `yearStart`: 66 Sun and 408 Sun–Moon evaluations;
  - the chain: 13 Sun and 490 Sun–Moon evaluations with §2.1's `+ 26` start (1 842 without it);
  - the saṃkrāntis: 497 Sun evaluations;
  - the margins: about 40 Sun evaluations each, at most 6 a year (2 in 2026);
  - the Sun series: 386 Sun evaluations.
  - In all about 1 050 Sun-only and 900 Sun–Moon evaluations, about 2 850 ephemeris calls.
- For comparison, `panchangaCycle` makes about 2 200 Sun–Moon evaluations (4 400 calls) and 50 sunrise searches, at a
  measured host p95 of 20.9 ms (IR-PA §10). Line 9 is expected well inside its budget, of the order of 15 ms.
- **Landing measurement** (2026-12-11, `bench:host` on the built app, 11 CPUs (Apple M3 Pro), load average 38 to 50
  from the other packages' runs): line 9, the bench natal chart's civil year, host p95 12.3 ms (engine p95 12.0 ms,
  overhead 0.36 ms), renderer round trip p95 13.0 ms, against ≤ 150 ms. The host serialises the answer in 8.5 KB. In
  vitest, in process, a year takes 13 to 25 ms.
- **Answer size.** 13 months, 12 saṃkrāntis, at most 6 margins and 2 × 386 floats: about 15 KB of JSON.

## 9. Requests

- **R1, to IR-SKY (not blocking: §2.5 calls `transitSeries` until it lands).** File `src/engine/series.ts`. Export the series of one body without a `ChartInput`, so
  that PA3 does not keep a second copy of `grid` and `instants`. For example:

  ```ts
  /**
   * IR-SKY §2.1, §3.2–§3.4 for one body: the BodySeries that transitSeries returns for `body` over
   * [startJdUt, endJdUt] under `settings`, the observer `place` read only when settings are topocentric. The same
   * window checks and cancellation (§2.3).
   */
  export function bodySeries(body: PlanetId, startJdUt: number, endJdUt: number, settings: CalcSettings, place: Place,
    opts: { signal?: CancelSignal } = {}): BodySeries
  ```

  such that each entry `x` of `transitSeries(req).series` equals
  `bodySeries(x.body, req.startJdUt, req.endJdUt, req.settings, req.input.place)` bit for bit. PA3 calls
  `bodySeries('Su', start, end, C, req.place, opts)`. The oracle already has `transit_series`, which PA3's twin calls.
- **R2, to the owner of `src/engine/panchanga.ts` (IR-PA in 2A-1, then INT).** Line 622, in `chaitraStarts`: replace
  `` throw new Error(`no Chaitra new moon found in ${gregorianYear}`) `` with
  `` throw new TimeError('INVALID_INPUT', `no amānta month of ${gregorianYear} is named Caitra under the calendar ayanāṃśa ${effectiveCalendarAyanamsa(settings)} (Caitra is the dropped name of a kṣaya month)`) ``,
  the message of §1 (a) word for word (IAST `Caitra` both times, as in refusal (b)). `TimeError` and
  `effectiveCalendarAyanamsa` are already imported there. Fix round 2 changed the parenthesis from "(a kṣaya Caitra)"
  to fit §2.2 "Terms": the lunation is the kṣaya month Phālguna, and Caitra is its dropped name.
  - Why: a dropped Caitra is reachable through a valid USER setting (§4.7). Today `yearStart` throws a plain `Error`,
    which reaches IPC as an internal error from `calendarYear`, `dayPanchanga` and every other caller of §13.1.
  - **Blocking IR-PA3's acceptance.** Without it the channel answers a request that IC's validator accepts with
    INTERNAL, which IC §6 does not allow (probe: `{ place: Delhi, settings: USER −57.5°, year: 2011 }` gives
    `{"ok":false,"error":{"code":"INTERNAL","message":"no Chaitra new moon found in 2011"}}`).
  - `test/panchanga/calendar-year.test.ts` already asserts §1 (a)'s code and message (four cases: V6 at −30°, −57.5°
    and −90°, and main's handler for 2011). They fail until R2 lands and pass with it, with no further test change.
- **R3, IR-PA3's own row at landing (SCOPE ruling 16).** `test/integration/dump.test.ts` line 77: change
  `'calendar-year-ext': [],` to
  `'calendar-year-ext': ['year', 'start_jd', 'end_jd', 'calendar_ayanamsa', 'months', 'sankrantis', 'margins', 'sun', 'source'],`.
- **R4, to the owner of `docs/spec/panchanga.md`.**
  - §12.2 "Rule sources" and §19 item 2: the rule's classical source is SSŚ 6 (§0); the chapter and verse are no
    longer unverified.
  - §17.6: 1963's and 1983's dropped names are published (NAOJ-R: Mārgaśīrṣa, Māgha), so "UNVERIFIED which name" can
    go.
  - §19 item 3: record the IAE convention of §5.1 (the kṣaya lunation named by its second saṃkrānti; in a kṣaya year
    the saṃsarpa counted as the month itself), confirm it against a scan of the printed Indian Astronomical
    Ephemeris, and decide whether the app offers it. PA3 follows §12.2 until then. What is at stake under Lahiri,
    1800–2398 (§5.1): in all five kṣaya years the aṃhaspati's label differs (the engine's kept name against the
    IAE's second-saṃkrānti name); in four of them the lunations between the saṃsarpa and the aṃhaspati are named
    one month apart as well: 1822 and 2123 two lunations each, 1982 and 2283 three each; 1963 differs only in the
    aṃhaspati's label. On those
    lunations the Year spiral (T1-01) would contradict the Indian Astronomical Ephemeris.
  - §12.2 (the pseudocode comment "month name (r1 + 2) mod 12 is skipped (kshaya masa)" and the bullet "marks
    `name+1` as kshaya") and the doc comment of `MasaInfo.kshayaFollows` in `src/shared/types/panchanga.ts` ("the
    following month name is kshaya") call the dropped name the kṣaya month. SSŚ 6 and NAOJ-R call the two-saṃkrānti
    lunation itself kṣaya (aṃhaspati). Reword both to "this lunation holds two saṃkrāntis: it is the kṣaya month, and
    the name `name+1` is dropped" (§2.2 "Terms").
  - An Adhika Caitra after a kṣaya month (1823, 1964, 2124 and 2284 under Lahiri, §4.8): with `af` true it opens the
    year after the kṣaya year, with `af` false it closes the kṣaya year. SSŚ 6 says that the two adhimāsas fall
    "within the year" (*varṣamadhye*). Decide which year the tradition assigns that Adhika Caitra to, and whether
    `startsAtAdhikaChaitra`'s default should follow from it; §13.1 states the default without that case.
  - §13.1: under a USER calendar ayanāṃśa whose Mīna saṃkrānti falls within about a day of 1 January, the
    "first Mīna saṃkrānti after 1 January 0h UT" anchor repeats one Caitra run and skips the one before (§4.7). The Śaka
    and Vikrama numbers of §13.1 inherit this. State it as a known limit, or choose an anchor that cannot skip.
  - §13.1, the start of the range: when the new moon at or before the Mīna saṃkrānti precedes JD_UT_MIN, the walk
    cannot start, and `yearStart` refuses a year whose Caitra lies inside the range (§4.7: USER −45.6°, 1800, whose
    Caitra is 1800-01-25). Starting the walk at the first new moon inside the range in that case would answer it;
    PA3 refuses with (c1) until §13.1 says otherwise.
- **R5, to the owner of `oracle/py/panchanga_ext.py` (informative).** `year_start(G)` anchors on the amānta month
  holding 15 February and ignores `startsAtAdhikaChaitra`. It agrees with the engine for every named mode and the
  default, but not under §4.7's USER settings, where the Caitra run lies in January. PA3's twin does not use it.
- **R6, to INT (owner of `test/integration/instrument-contracts.test.ts`).** `calendarYear` answers from the engine
  once IR-PA3 lands. Three cases fail until this is applied: the NOT_IMPLEMENTED case through `createHandlers` and the
  in-process host (line 127), the `CHANNEL_HANDLERS` loop that expects `NotImplementedError` (lines 145–147), and the
  NOT_IMPLEMENTED case on host A (line 393). Each should iterate only the channels not yet landed; for `calendarYear`
  each should assert `ok: true` with the value `calendarYear(REQUESTS.calendarYear)` (exported by `@engine/index`).
  The browser-preview case (line 134) is unchanged. This is IR-PA's R6 for one more channel.
- **R7, to INT (fold).** Fold §6 into `docs/ARCHITECTURE.md` as "Extension: calendar-year-ext", and §1–§5 into
  panchanga.md (a new §13.5 "The calendar year") in 2B.
- **R8, to S15 (informative).**
  - The record carries no near-boundary flag. A margin with `|hours| · 3600 < 60` is panchanga §12.2's case (V5);
    show its gap in seconds there rather than as `0.01 h`. A margin with `hours` 0 is a saṃkrānti within 10 ms of
    the new moon, on the side its `arcmin` and `sign` give (§2.4 "Signs"); write it as at the new moon, never as
    "0.00 h before".
  - A kṣaya year under the default `af` true holds one adhika month in four of Lahiri's five (§4.8): the second is
    an Adhika Caitra, the next record's first month. If the Year scope names SSŚ's pair, it reads it across the
    two records (or says that the second opens the next year), never as two adhika months inside the record.
  - The month labels come from `name`, `adhika` and `kshayaFollows` only. The arc that crosses two saṃkrānti spokes
    is the `kshayaFollows` month, and it is the kṣaya (aṃhaspati) month itself (§2.2 "Terms"; SSŚ 6; NAOJ-R). It
    carries both names, its kept name and the dropped one, for example `Pauṣa · kṣaya (Māgha omitted)` ⟨format⟩.
    The next arc is not labelled kṣaya: it is an ordinary month (1963: Pauṣa) or an adhika one (1983: Adhika
    Phālguna). T1-01's sentence "one that crosses two is followed by a kṣaya month per `MasaInfo.kshayaFollows`"
    says the opposite; R9 asks to amend it.
  - **Which year to request.** The Caitra year that holds an instant `t` is the `Y` with `start(Y) ≤ t < end(Y)`.
    Request the civil year of `t` (on the consumer's clock); if `t < start`, request the year before. Under every
    named mode that record holds `t`, because `end(Y) = start(Y + 1)` (§2.1 "Tiling") and every `start` falls
    between 8 March and 21 April of its `year` on any clock from UTC−12:00 to UTC+14:00 (derived with the engine's
    `yearStart`, every named mode, both `af`, years 1800–2399, `$SCRATCH/irpa3-fix1/vt/test/probe.test.ts`).
    Under a USER calendar ayanāṃśa §13.1's anchor can repeat or skip a run (§4.7), so check that the record's
    `[start, end)` holds `t`; when neither record does, no calendar year of §13.1 holds `t`, and the Year scope says
    so instead of drawing a year that does not contain the instant. IC §14 line 9's "civil year of t₀" is a cost
    measurement and needs no change.
- **R9, to the owner of `docs/plan/INSTRUMENTS.md` (T1-01, Year scope).** Replace "one that crosses two is
  followed by a kṣaya month per `MasaInfo.kshayaFollows`" with "one that crosses two is the kṣaya month
  (`kshayaFollows`) and carries both names, the kept and the omitted one (`Pauṣa · kṣaya (Māgha omitted)`
  ⟨format⟩); the next arc is not kṣaya". The two-saṃkrānti lunation is itself the kṣaya month in SSŚ 6
  (*dvisaṃkrāntimāsaḥ kṣayākhyaḥ*) and in the Indian Astronomical Ephemeris (NAOJ-R, §5.1: its aṃhaspati is that
  lunation); the lunation after it is Pauṣa in 1963 and Adhika Phālguna in 1983 (ruling R-E). Until R9 and R4's
  rewording of §12.2 and of the `MasaInfo.kshayaFollows` doc comment land, the contract has two readings of
  `kshayaFollows`, and a Year scope built from INSTRUMENTS.md as it stands would label the next arc kṣaya (Pauṣa in
  1963, Adhika Phālguna in 1983). R11 makes them an entry condition of S15's Year scope.
- **R10, to the owner of `src/engine/panchanga.ts` and `docs/spec/panchanga.md` (§2.2, §9.1).** The index rule reads
  a sign with `floor` (`elementIndexFromAngle`), and the root finder tests `wrap180(f − x) ≥ 0`, with the exact-hit
  skip at `g = 0` (`transitionAfter` in `src/engine/math.ts`). Within float rounding below a boundary (about 1e-13°)
  `floor` reads the earlier element while `g` is exactly 0. Then `transitionAfter` from that instant skips the
  crossing, and a root found from before it can land on the instant itself. PA3 guards its margins (§2.4 "The
  guards", through `elementStart` and `elementEnd`), but its `sankrantis` come from the root finder as I3 requires,
  so I4 fails in that case (§4.7's float vector: Adhika Jyeṣṭha by `r` with the Mithuna saṃkrānti returned at its
  last instant). Make the two predicates agree on one float test, for example by deciding the root finder's
  `g ≥ 0` with the index rule's comparison, so that an element's index at an instant and the crossings found
  around it cannot contradict each other. No named mode reaches the case in 1800–2398 (the nearest pair is 30.45 s,
  §4.6).
- **R11, to the owner of `docs/plan/INSTRUMENTS-PORT.md`.** The S15 row (§3, "2A-3; Year after IR-PA3") and S15's
  phase line ("Year scope after IR-PA3 (2A-4)"): make R9 and R4's `kshayaFollows` rewording (panchanga §12.2 and the
  `MasaInfo.kshayaFollows` doc comment) an entry condition of the Year scope, beside IR-PA3. Without them the Year
  scope's kṣaya label has two readings in its own sources (R9).
