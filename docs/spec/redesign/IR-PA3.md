# IR-PA3: the calendar year (PA3 `calendarYear`)

Status: the spec delta of Wave 2A package IR-PA3, written on 2026-12-11 before its code. It covers INSTRUMENTS-PORT
§5.3 row PA3, IC §3 row 4, IC §6 (`calendarYearRequest`), IC §13 (`calendar-year-ext`) and IC §14 line 9. Its consumer
is INSTRUMENTS T1-01's Year scope. No section of a `docs/spec/<unit>.md` owns this entry, so this file is its spec. Fix
round 1 (2026-12-11) corrected §4.8's Adhika Kārttika count and §3's range of the dropped Caitra, gave "kṣaya month" one
meaning (§2.2 "Terms") and extended R4 and R8 (new R9). Fix round 2 (2026-12-11) translated SSŚ's *sphuṭam* (§0),
said where the second adhika month of a kṣaya year lies under each `startsAtAdhikaChaitra` (§0, §3, X7, §4.8), renamed
the lunation of refusals (a) and (b) by the Terms (Caitra dropped, a kṣaya Phālguna), split refusal (c) by the end of
the range it needs, added the float guards of §2.4 and restated its sign rule (I4, I5, §4.7's 10 ms vectors), corrected
§4.8's note on the nearest pair by arc, and added requests R10 and R11. Fix round 3 (2026-12-11) took `s[0]` as the
end of Mīna at `start`, with §2.4's guard (§2.3, I3, I4, §4.7's float vector at the start, R10), prefixed refusal (a)'s
message with the field path (§1 (a)), corrected §2.4 "Signs" on the bisection step and §2.5 on edge patches, named the
TypeScript roots in §0, said where each part of SSŚ was read, and spelled month 7 Kārttika as the app does. Request
R2 (§1 (a)), on which IR-PA3's acceptance waited, landed in `src/engine/panchanga.ts` during that round. Port-C fix 1
(2026-12-12) gave I2 I4's condition (§2.7, §3, R10), stated IR-SKY's true-star defect for `sun` (§2.5, I8, §3, R8,
new R12), took `sun` from IR-SKY's `bodySeries` (§2.5) and marked R1, R3 and R6 landed. Port-C fix 2 (2026-12-12)
measured that defect over every passage of 1800–2398 and corrected its size, its window (within 2 d of the passage)
and the years in which I8 fails (§2.5, I8, §3, R8, R12), defined §4.7's 1.5 ms vector, marked R9 and R11 landed
(R4 was then the one left of the `kshayaFollows` rewording) and put R11 before R12. Port-C fix 3 (2026-12-12) applied
SCOPE ruling C1, which answers IR-SKY's R17 (= IR-GO R8) with its option (a) and which the engine applies (astro-core
§2.2.1, `src/engine/ephemeris.ts`): under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` the ayanāṃśa leaves out the
Sun's light deflection of the reference star. `sun` now holds `maxErrorDeg` under every calendar ayanāṃśa and I8 has
no exception (§2.5, I8, §3, §7, R8; R12 answered). The record's instants are roots of λS and moved with it (§2.5);
§4.2's `TRUE_PUSHYA` row and §4.8's figures under the three modes are derived again under C1 (§0). The fix also marked
R4's `kshayaFollows` rewording landed (R4, R8, R9, R11) and added R13. Port-C fix 4 (2026-12-12) stated the
twins' current split: the oracle's Sun series follows C1 and its roots do not, so the oracle's record breaks I8 under
the three modes, and the twins differ under `TRUE_REVATI` by about 26 s at the Meṣa saṃkrānti (§2.5 "The twins",
I8, R13). It added `TRUE_REVATI` and `TRUE_CITRA` patches to §6, since the `TRUE_PUSHYA` patch cannot show that
split, and corrected the margins' `arcmin` figure to the deflection term at the margin's new moon (§2.5). It gave the
term's size away from the passage (§2.5, new R14), the star modes' cost (§8, new R15), the TRUE_REVATI vectors
derived under C1 a test (§7), and §2.2 "Terms" the landed R4 wording. Port-C green (2026-12-13) applied SCOPE
ruling C34: the `TRUE_REVATI` and `TRUE_CITRA` patches enter §6's sweep only once C1 reaches the oracle's roots
(R13), and the sweep is never accepted red (§2.5 "The twins", §6, R13). Port-C green fix 1 (2026-12-13) marked
R14 and R15 landed and counted a record's ayanāṃśa calls after R15 (§2.5, §8, R14, R15), gave the green sweep's
saṃkrānti difference as its range and R13's citation of `astro.calc_ut` its full lines (§2.5 "The twins", R13), said
what the oracle's variant-file test holds before and after R13 (§6, §7, R13), and named the edit that lands R13 and
its effect (R13). Port-C green fix 2 (2026-12-13) limited R13's bit-for-bit claim to panchanga.py's own calls, made
R13 land with the four mode resets of `oracle/py/unknown_time.py` that keep `astro.py`'s recorded mode current,
said which of R13's edits make the twins agree (R13), and said what the variant file's `$comment` holds after R13,
that the variant-file test's docstring cites C34 in both states, and how the state at the barrier is read (§6, R13).
Port-C green wave 3 (2026-12-13) found R13 landed by C1's oracle twin, with `unknown_time.py`'s four mode resets
(SCOPE ruling C56), and applied C56: §6's variant file has one state, the eleven patches, and no nine-patch
fallback. It recorded the sweep of the eleven at 0 mismatches and the oracle's own helpers giving the records
"derived under C1" bit for bit, and put the oracle's split before R13 in the past tense (§0, §2.5 "The twins", I8,
§6, §7, R13). Port-C green wave 3 fix 1 (2026-12-13) named `unknown_time.py`'s four mode resets by function in
place of three sets of line numbers, limited R13's "no module reads through `astro.py` after setting SE's mode
directly" to `oracle/py`, listed the oracle's tests that still do and requested their change (R13), and said that each
twin's own test pins §2.5's `TRUE_REVATI` vectors while §6's sweep holds the twins together in the years it draws
(§7). Port-C wave 4 (2026-12-14) found the unknown-time oracle lane's three test changes landed and `test_yogas.py`'s
two still open (R13), and gave line 9's figure from the lead's quiet bench (§8, SCOPE ruling C88). On 2026-12-18
`test_yogas.py`'s two were found landed (R13).
It builds on these sections:

- panchanga.md: §2.2 the index rule, §2.5 the calendar basis, §9.1 roots, §12.2 the amānta month, §13.1 the year start.
- IR-SKY.md: §2.1 the grid, §2.4 the interpolant, §3.2–§3.4 the samples and declared error of one body.
- astro-core.md: §2.2.1, the star-anchored ayanāṃśas under SCOPE ruling C1.

Where this file restates one of their rules, theirs wins. The oracle twin is written from this text alone. The
TypeScript side landed on 2026-12-11. The 500-case cross-check gives 0 `calendar-year-ext` mismatches, and so did
the variant sweep of §6's first nine patches before C1 (100 cases on each). Under C1 those nine give 0 mismatches
again (Port-C fix 4: 20 cases on each, `$SCRATCH/irpa3-c-fix5/sweep9.out`), the `TRUE_PUSHYA` patch included. The
`TRUE_REVATI` and `TRUE_CITRA` patches differed while the oracle's roots lacked C1 (§2.5 "The twins"), so by SCOPE
ruling C34 they stand in the sweep only with R13, and are accepted only at 0 mismatches (§6). R13 landed on
2026-12-13, and the sweep of all eleven patches gives 0 mismatches (20 cases on each, `$SCRATCH/irpa3-w3/sweep20.out`).
INT folds §6 into `docs/ARCHITECTURE.md` ("Extension: calendar-year-ext") and the rest into panchanga.md in 2B.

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
- Month index `name`: 0 Caitra, 1 Vaiśākha, 2 Jyeṣṭha, 3 Āṣāḍha, 4 Śrāvaṇa, 5 Bhādrapada, 6 Āśvina, 7 Kārttika,
  8 Mārgaśīrṣa, 9 Pauṣa, 10 Māgha, 11 Phālguna (panchanga §12.1). The spellings are the app's (display §2.4,
  `MASA_NAMES` in `src/shared/constants/labels.ts`). A quoted source keeps its own: NAOJ-R prints Kārtika, HP-K
  Kartika, and SSŚ कार्तिक.
- Sign index: 0 Meṣa, 1 Vṛṣabha, 2 Mithuna, 3 Karka, 4 Siṃha, 5 Kanyā, 6 Tulā, 7 Vṛścika, 8 Dhanu, 9 Makara,
  10 Kumbha, 11 Mīna.
- **Calendar basis.** `C = calendarSettings(settings)` (panchanga §2.5.1): the request's settings with
  `core.positions.topocentric` false and the ayanāṃśa mode set to `calA = effectiveCalendarAyanamsa(settings)`
  ('chart' resolved to the chart's mode). Every angle in this file is the geocentric sidereal longitude on `C`, which
  under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` is astro-core §2.2.1 (4)'s (SCOPE ruling C1: the ayanāṃśa
  without the Sun's light deflection of the reference star):
  - `λS(t)`, the Sun's longitude;
  - `E(t) = norm(λM − λS)`, the elongation;
  - `r(t) = min(floor(norm(λS(t)) / 30), 11)`, the Sun's sign (panchanga §2.2: index from `norm` first, then clamp).
- **Roots.** `transitionAfter(f, x, t)` and `transitionBefore(f, x, t)` are panchanga §9.1's: STEP 0.25 d for `E` and
  2 d for `λS`, refined to ≤ 10 ms. Each returns the bracket end `b` with `g(b) ≥ 0`, so a returned instant lies at
  most 10 ms after the true crossing.
  - TypeScript, in `src/engine/panchanga.ts`: `angleCrossingAfter('tithi' | 'sunRashi', x, t, C)` for the new moons
    and the saṃkrāntis after the first; `elementStart('sunRashi', r, t, C)` and `elementEnd('sunRashi', r, t, C)`,
    which carry the float guards of §2.4 "The guards", for `s[0]` (§2.3) and the margins (§2.4). `elementStart`
    reaches `transitionBefore` and `elementEnd` reaches `transitionAfter` when their guard does not fire.
  - Oracle: `transition_after(f_elong | f_sun, x, t)` and `transition_before(…)` in `oracle/py/panchanga.py`, inside
    `with basis(cal_settings(s)):`.
- **E does not depend on the ayanāṃśa.** Every mode the app offers subtracts one angle from both tropical longitudes
  at the same instant: the engine sets no `SE_SIDBIT_*` option (astro-core §1.1 forbids 8192, and no other is used),
  and under the three star-anchored modes it subtracts astro-core §2.2.1's `M(t)` from both.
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
    Kārttika of 2321 and 2340), and `$SCRATCH/irpa3-fix2/x7.py` (§4.8: the adhika months of each kṣaya-year record
    under both `af`), `chk.py` (§4.8: the nearest pairs by arc) and `enddetail.py` (§4.7: refusal (c) at the end of
    the range), with `$SCRATCH` a throwaway working folder (README).
  - **derived under C1**: as "derived", with one change made inside the script's own process (no file of
    `oracle/py` is edited): under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` the sidereal longitude that `f_sun`
    and `f_elong` read is astro-core §2.2.1 (4)'s, `calc_ut(t, ipl, SWIEPH | SPEED | NONUT)[0] −
    get_ayanamsa_ex_ut(t, SWIEPH | NOGDEFL | NONUT)`. Run without `SEFLG_NOGDEFL` the same construction reproduces
    `SEFLG_SIDEREAL` within 1.3e-9°. It stood in for the oracle's root helpers until `oracle/py/panchanga.py`
    `_sid_lon` followed C1 (R13, landed 2026-12-13; `oracle/py/series.py` already did). Since R13 the oracle's own
    helpers give the same records bit for bit: under `TRUE_REVATI` 2025, 1994, 2032 and 2023, `TRUE_PUSHYA` 2026 and
    1816, `TRUE_CITRA` 2077 and 2389 and LAHIRI 2026 the record built on the landed `_sid_lon` equals the one built on
    this change, field for field (`$SCRATCH/irpa3-w3/py/landed.py`, output `landed.out`). Scripts in
    `$SCRATCH/irpa3-c-fix3/`, each with its output beside it: `c1patch.py` (the change), `c1derive.py`, `c1extra.py`,
    `c1signs.py` and `c1term.py` (§2.5, §4.2), `scan_c1.py` (§4.8: `scan.py` under the change) and `c1pairs.py`
    (§4.8's pairs); and `$SCRATCH/irpa3-c-fix5/mterm4.py` and `i8.py` (§2.5 "The twins": the oracle's roots with and
    without the change, and I8 on each twin's record).
  - **derived (engine)**: computed at test time with this repository's TypeScript, for a vector that has to be placed
    on the engine's own new moon to float precision (§4.7, the 10 ms vectors). The test states the construction; no
    number is copied from elsewhere.
  - **derived (independent)**: the review's pyswisseph scripts, which use none of the oracle's helpers (their own
    Newton roots on SE's speeds): `$SCRATCH/irpa3-rev1/scan.py` and `kn.py` (§4.8: the kṣaya months' kept and
    dropped names, and Adhika Kārttika in 1800–2398).
- Instants are shown in IST (UTC+05:30) to 0.01 s, with the JD UT where a test needs it. A derived instant is compared
  at 1 s: the pyswisseph built-in ΔT and the app's differ by up to 0.33 s (IR-PA §6).

Citation keys. Those of panchanga.md §0 (PAC-PH, DRIK-DP, E6A-X) keep their meaning. New keys:

| Key | Source |
|---|---|
| SSŚ | Bhāskara II, *Siddhānta Śiromaṇi*, Gaṇitādhyāya, Madhyamādhikāra, Adhikamāsādinirṇaya, verse 6: असंक्रान्तिमासोऽधिमासः स्फुटं स्याद् द्विसंक्रान्तिमासः क्षयाख्यः कदाचित् । क्षयः कार्तिकादित्रये नान्यतः स्यात् तदा वर्षमध्येऽधिमासद्वयं च ॥ Read on Sanskrit Wikisource, `https://sa.wikisource.org/wiki/पृष्ठम्:सिद्धान्तशिरोमणिः.djvu/129` (printed page 84, running head "सिद्धान्तशिरोमणौ ग्रहगणिते"; the section heading, normalised, "मध्यमाधिकारेऽधिकमासादिनिर्णयाध्यायः", is on page 128, where the OCR reads "…निणयाध्यायः"), read 2026-12-11. The page's text layer is uncorrected OCR ("अपरिष्कृतम्"). Where each part was read: the second to fourth pādas and the verse number ॥६॥ from the text layer, which writes the last pāda "तदा वर्षमध्येऽधिमासद्वयञ्च च*" (normalised here to "अधिमासद्वयं च"). In place of the first pāda the text layer has the garble "R ': स्फुटं स्याद्'", which carries only its end, स्फुटं स्याद्; "असंक्रान्तिमासोऽधिमासः" is in neither page 128 nor page 129 of the text layer, and the page image was not read. The first pāda's rule is stated on the same page by Bhāskara's own commentary (वा० भा०): "यस्मिन् शशिमासेऽर्कसंक्रान्तिर्नास्ति सोऽधिमास इति प्रसिद्धम्" (a lunar month in which there is no saṃkrānti of the Sun is known as the adhimāsa; the OCR reads "शशिमासेऽकसंक्रान्तिनस्ति"), and it calls the second adhimāsa "अन्यश्चासंक्रान्तिमासः" (another month with no saṃkrānti). [VERIFIED: pādas 2–4 in the OCR text layer; UNVERIFIED: the wording of pāda 1 before स्फुटं स्याद्, which needs the page image or another edition] |
| NAOJ-R | National Astronomical Observatory of Japan, Koyomi wiki, page "Rāśi", `https://eco.mtk.nao.ac.jp/koyomi/wiki/A5A4A5F3A5C9CEF12FRasi.html`, last modified 2017-10-12, read 2026-12-11. Two tables of new moons and saṃkrāntis with their month labels, 1963–64 and 1982–83, given to 0.1 min. The page attributes them to the Indian Astronomical Ephemeris (The Indian Ephemeris and Nautical Almanac) and does not name the time zone. The times agree with IST (§5.1). |
| HP-K | HinduPad (Naveen Sanagala), "Kshaya Masa", `https://hindupad.com/kshaya-masa/`, last updated 2026-05-06, read 2026-12-11. Secondary. |
| HP-GA | HinduPad (Naveen Sanagala), "Gujarati Adhik Maas", `https://hindupad.com/gujarati-adhik-maas/`, last updated 2023-07-18, read 2026-12-11. Secondary. |
| OJ-K | Online Jyotish, "Kshaya Masa", `https://www.onlinejyotish.com/articles/kshaya-masa.php`, dated 2026-09-01, read 2026-12-11. Secondary. |

SSŚ, in plain English: a lunar month with no saṃkrānti is an adhimāsa (adhika) in true (*sphuṭa*) reckoning; a lunar
month with two saṃkrāntis is called kṣaya, and occurs only sometimes. A kṣaya falls only in the three months from
Kārttika, never elsewhere, and then two adhimāsas fall within the year (*varṣamadhye*).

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
    §4.7). `yearStart` throws (request R2) `TimeError('INVALID_INPUT', 'no amānta month of <year> is
    named Caitra under the calendar ayanāṃśa <calA> (Caitra is the dropped name of a kṣaya month)')`, and the entry
    catches it (that code alone) and throws `TimeError('INVALID_INPUT', 'request.year: ' + <its message>)`, so that all
    four refusals of the field name its path, as IC's validator does: `'request.year: no amānta month of <year> is
    named Caitra under the calendar ayanāṃśa <calA> (Caitra is the dropped name of a kṣaya month)'`. `yearStart`'s
    own message stays without the path, for `dayPanchanga` and its other callers. Before R2 `yearStart` threw a plain
    `Error`, which reached IPC as INTERNAL against IC §6.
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
    (§4.7). The tests check the two ends of the range under LAHIRI, FAGAN_BRADLEY and TRUE_REVATI: the
    engine's with both `af` and over IPC, the oracle's with `af` true (§7).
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
  1983: Adhika Phālguna). panchanga §12.2 and the doc comment of `MasaInfo.kshayaFollows` now use these terms (R4,
  landed); before Port-C fix 3 they called the dropped name kṣaya. panchanga §17.6's two Result cells are the one
  trace left (R4).
- `k = 3` cannot occur: three saṃkrāntis would need two solar months shorter than one lunation.
- The months tile `[start, end)`: `months[0].start = start`, each `end` is the next `start` (the same number), and
  the last `end` is `end`. `months.length = J`, 12 or 13.
- Source: SSŚ 6 for adhika and kṣaya; panchanga §12.2 for the names.

### 2.3 `sankrantis`

```
s[0] = start  if wrap180(λS(start) − 360) ≥ 0     // Meṣa: the end of Mīna, the Sun's sign r(start) = 11, with
       else transitionAfter(λS, 0, start)       //   §2.4's second guard
for k = 1 … 11:  s[k] = transitionAfter(λS, 30·k, s[k−1])
sankrantis = [ { jdUt: s[k], sign: k } for k = 0 … 11 ]
```

- `s[0]` is the end of the Sun's sign at `start`, computed as §2.4's second row computes it (TypeScript:
  `elementEnd('sunRashi', 11, start, C)`; oracle: the same guard, then `transition_after(f_sun, 0, start)`). The
  guard is needed for the same reason as there. In the float case λS(start) lies a rounding error below 360°: `r`
  reads Mīna (`floor` gives 11), so `yearStart` takes that new moon, while `wrap180(λS(start) − 0)` and
  `wrap180(λS(start) − 360)` are exactly 0. Without the guard `transitionAfter` skips the crossing as an exact hit at
  `start` (§9.1) and returns the next year's Meṣa saṃkrānti, and every later `s[k]` chains from it: all twelve land a
  year late, past `end` (the review's probe: USER −1.9165637023880979°, T0 J2000, mean, `af` false, 2026, gave
  `s[0] − start` = 365.25 d and `s[11] − end` = 346.24 d). With the guard `s[0] = start`.
- Away from the float case the guard does not fire (`wrap180(λS(start) − 360)` is below 0 at a Mīna new moon), and
  `s[0]` is `transitionAfter(λS, 0, start)`, the first crossing after `start`.
- The later `s[k]` need no guard: each search starts at `s[k−1]`, where λS lies within 10 ms of solar motion of
  `30·(k − 1)`, 30° from its target.
- Exactly 12 entries, Meṣa to Mīna, strictly ascending, with `start ≤ s[0]` (equal only in the float case) and
  `s[11] ≤ end + 10 ms`. The Sun is in Mīna at `start` and again at `end`, so these are all the saṃkrāntis in
  `(start, end]`, and in the float case the one at `start` itself.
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
  - `hours` can be 0 in the first row when the crossing precedes the new moon by less than the final bisection step,
    which is under the 10 ms of §0 "Roots": 5.15 ms with λS's 2 d step (`transitionBefore` brackets `[t − 2 d, t]`
    and halves it 25 times, to 2 d / 2^25; panchanga §9.1). When the crossing lies in the last step below the new
    moon, `transitionBefore` returns its bracket end, the new moon itself, while `arcmin` is a few 1e-6′ below 0
    (§4.7). A crossing 5.15 to 10 ms before gives `hours · 3600` = −0.00515 (the review's probe, V1's 2026-06-15
    boundary under USER: 2.5 and 5 ms before give 0, 7.5 and 9.5 ms give −0.00515, 12 ms gives −0.01030);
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
  `ceil(end) > JD_UT_MAX`. No record of any calendar ayanāṃśa needs one: `start` and `end` are new moons (§0: the
  same under every ayanāṃśa) evaluated inside the range (§1 (c)), and no new moon in the range lies within a day of
  its ends. The first is 1800-01-25, JD 2378520.6396, 24 d after JD_UT_MIN = 2378496.548; the last is 2399-12-27,
  JD 2597637.4956, 4 d before JD_UT_MAX = 2597641.493 (derived with the engine's `nextNewMoon(JD_UT_MIN)` and
  `newMoonAtOrBefore(JD_UT_MAX − 0.5)`, `$SCRATCH/irpa3-c/probe.test.ts`; the review's independent list of 7 421 new
  moons, `$SCRATCH/advrev-irpa3-r3-astro/scan.py`, agrees: JD 2378520.6395763 and 2597637.4956464);
- `lon[j] = λS(t_j)` and `speed[j]` its rate at `t_j = t0 + j·stepDays`, on `C`: SE's `speedLon`, and under
  `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` astro-core §2.2.1 (4)'s `r[3] − Ṁ(t)` (SCOPE ruling C1);
- `maxErrorDeg = 1e-6` (IR-SKY §3.4, Su geocentric).

The Hermite interpolant (IR-SKY §2.4) of this series gives λS at any instant of the year within 1e-6°, under every
calendar ayanāṃśa. The spiral of T1-01 is drawn from it, and its value at each `sankrantis[k].jdUt` is `30·k` within
that error (§4.2).

**The true-star calendar ayanāṃśas (SCOPE ruling C1).** Before C1, SE formed `TRUE_PUSHYA` and `TRUE_REVATI` from
the reference star's apparent place, which includes the Sun's light deflection of the star (IR-SKY §3.10). At the
Sun's yearly passage of the star (δ Cnc about 1 August, ζ Psc about 10 April) the ayanāṃśa swung within hours, by
2.41″–2.85″ and 1.07″–1.15″ over 1800–2399, and no daily sample follows such a swing. Within 1.67 d of a passage the
interpolant missed λS by up to 2.148e-3° (`TRUE_PUSHYA`) and 4.75e-4° (`TRUE_REVATI`), and I8 failed at
`TRUE_REVATI`'s Meṣa saṃkrānti, 0.17 d after the ζ Psc passage, and at its margins on the Meṣa boundary. SCOPE ruling
C1 answers IR-SKY's R17 (= IR-GO R8) with its option (a): under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` the
ayanāṃśa is the star's place without the deflection, `get_ayanamsa_ex_ut(t, SEFLG_SWIEPH | SEFLG_NOGDEFL)`, and λS
and its speed are astro-core §2.2.1 (4)'s. That ayanāṃśa is as smooth as LAHIRI's (astro-core §2.2.1
"Smoothness"), and the bound holds at every passage. Worst `|H − λS|` every 1/1024 d over the passage ± 1.5 d,
against `maxErrorDeg` = 1e-6:

| Calendar ayanāṃśa, passage | Before C1 (SE's deflected ayanāṃśa) | Under C1 (engine) | Under C1 (the review) |
|---|---|---|---|
| `TRUE_PUSHYA`, 2026 (passage JD 2461253.815) | 1.476e-3° | 3.76e-8° | 3.85e-8° |
| `TRUE_PUSHYA`, 1800 (passage JD 2378705.897) | 1.592e-3° | 6.31e-8° | 6.26e-8° |
| `TRUE_PUSHYA`, 1816 (passage JD 2384550.000), the worst before C1 | 2.148e-3° | 6.21e-8° | 6.23e-8° |
| `TRUE_PUSHYA`, every passage of the 599 records 1800–2398 | 2.148e-3° (1816) | 7.20e-8° (passage JD 2588728.242) | |
| `TRUE_REVATI`, 2025 (passage JD 2460775.347) | 3.48e-4° | 4.27e-8° | 4.31e-8° |
| `TRUE_REVATI`, 2395 (passage JD 2595920.220), the worst before C1 | 4.75e-4° | 5.48e-8° | 5.49e-8° |
| `TRUE_REVATI`, every passage of the 599 records 1800–2398 | 4.75e-4° (2395) | 7.19e-8° (passage JD 2594459.193) | |
| `TRUE_REVATI`, 2025, at `sankrantis[0]` (Meṣa) | 3.42e-4° | 2.4e-9° | 1.05e-8° |
| `TRUE_REVATI`, `sankrantis[0]` of every record 1800–2398 | over the bound in 576 of 599 | within in all 599; 1.07e-7° at worst (1817) | |
| `TRUE_REVATI`, the 38 margins on the Meṣa boundary within 3 d of a passage, 1800–2398 | over the bound at 32: 2.555e-4° (2363), 1.220e-4° (2032), 2.739e-6° (1994) | within at all 38; 2.13e-8° at worst (2344); 2032 1.30e-8°, 1994 1.07e-8° | 2032 1.30e-8°, 1994 1.08e-8° |
| `LAHIRI`, 2026, the `TRUE_PUSHYA` window | 3.8e-8° | 3.8e-8° (unchanged) | |

Before C1: Port-C fixes 1 and 2, with the engine (`$SCRATCH/irpa3-c-fix2/vt/sweep.test.ts`, output `sweep.out`) and
IR-SKY §3.10; the reviews' independent sweeps agreed. Under C1: derived with the engine after
`src/engine/ephemeris.ts` applied C1, the named passages and the 2025 `s[0]` with
`$SCRATCH/irpa3-c-fix3/vt2/passages.test.ts` (output `passages.out`), every passage, `s[0]` and margin with
`$SCRATCH/irpa3-c-fix3/vt/sweep.test.ts` (output `sweep-c1.out`). The review's column is its independent pyswisseph
probe, which implements C1 (1)–(2) on its own roots and IR-SKY §2.4's Hermite (`$SCRATCH/advrev-pa3-ir3-astro/c1.py`,
output `c1.out`); it differs from the engine's only through ΔT and the roots.

**The record's instants follow C1.** The saṃkrāntis and the margins are roots and values of λS itself (§2.3, §2.4),
so they follow its ayanāṃśa; the new moons do not move (§0). C1 moved each root by the deflection term there (SE's
deflected ayanāṃśa minus C1's) divided by the Sun's speed: 1″ is 24.5 s of solar motion at 0.98 °/d. Around the 2026
δ Cnc passage the term is +0.0238″ 20 d before it, +0.0480″ 10 d before and +0.2399″ 2 d before, the same with the
sign reversed after it. The term falls with the Sun's distance from the star: under `TRUE_PUSHYA` it is 0.0156″ at
30 d from its peak and 0.0102″ at 45 d, so it exceeds 0.01″ on about a quarter of each year. In 2026, sampled every
0.01 d, that is 91.5 d under `TRUE_PUSHYA`, 90.1 d under `TRUE_REVATI` and 89.3 d under `TRUE_CITRA`. Spica passes
about 2° from the Sun, so `TRUE_CITRA`'s term peaks at only −0.114″, but it is still +0.0557″ 10 d before that peak
(`$SCRATCH/irpa3-c-fix5/term.py`, output `term.out`). Astro-core §2.2.1 "Size" gives the same fall-off in its table
of the term against the days from the passage for each star in 2026, and the same day counts; SCOPE C1's parenthesis
gives the fall-off for δ Cnc (R14, landed). AC tabulates C1's value minus SE's, the opposite sign to the term here:
its `TRUE_PUSHYA` row reads −0.0238″ at −20 d and +0.2399″ at +2 d. Derived under C1 (§0),
`$SCRATCH/irpa3-c-fix3/c1derive.py`, `c1extra.py` (every year 1800–2398) and `c1signs.py` (every saṃkrānti of
1800–2397), outputs beside them; the review's independent
`$SCRATCH/advrev-pa3-ir3-astro/mesa.py` and `margins-c1.out`, and its `$SCRATCH/rev-pa3-ir3-c/defl.out`, give the same
figures:

- Under `TRUE_REVATI` the Meṣa saṃkrānti, 0.17 d after the ζ Psc passage, moved most: C1 puts it 25.11 s to 27.60 s
  later than SE's deflected ayanāṃśa did, in every year 1800–2398. In 2025 it is JD 2460775.5172436, 2025-04-10
  05:54:49.84 IST, against 05:54:23.87 (+25.98 s). The margins on the Meṣa boundary move with it: in 1994 `hours`
  −22.686283 → −22.679110 (+25.82 s) and `arcmin` −55.684661′ → −55.677832′ (+0.0068′); in 2032 `hours` −7.364277 →
  −7.357065 (+25.97 s) and `arcmin` −18.080319′ → −18.066568′ (+0.0138′). Every other `TRUE_REVATI` saṃkrānti
  moved by under 0.38 s.
- Under `TRUE_PUSHYA` δ Cnc stands at 106°, 14° and more from every sign boundary, so every saṃkrānti lies at least
  13.7 d from the passage (at 1.01984 °/d, §2.1 "Bounds"), and each moved by under 1 s: the two nearest it, Karka
  −0.716 to −0.721 s and Siṃha +0.814 to +0.819 s in every year 1800–2398, the others 0.25 s or less. In 2026
  Mithuna moved −0.237 s and Karka −0.716 s, the term being +0.00945″ and +0.02851″ there, and the margin at the
  07-14 new moon `arcmin` −4.44e-4′ (§4.2).
- Under `TRUE_CITRA` Spica stands on the Tulā boundary. At the Tulā saṃkrānti the Sun has Spica's longitude, where the
  deflection moves the star in latitude only, and that saṃkrānti moved by at most 0.005 s (every year 1800–2398). The
  saṃkrāntis 30° from Spica moved most: Kanyā −0.376 s and Vṛścika +0.366 s at worst; §4.8's Siṃha pair of 2389 moved
  −0.17 s.
- No name, flag or count changed. The names read `r` at the new moons, where C1 moves λS by the term, at most
  2.853″ (0.048′; every passage of 1800–2398 every minute, `c1term.py`), while under these modes no new moon lies
  within 0.0596′ of a sign boundary (§4.8). §4.8's scan under C1
  (`$SCRATCH/irpa3-c-fix3/scan_c1.py`) gives every count, kṣaya year and adhika month of the three modes as before.

**The twins.** The engine applies C1 in `src/engine/ephemeris.ts`, through which both `bodySeries` and panchanga.ts's
λS pass. The oracle applies it in `astro.calc_ut` (astro-core §2.2.1 (4)), through which `oracle/py/series.py`
`position` (hence `calendar_year.py`'s `sun`) and, since R13 landed on 2026-12-13, `oracle/py/panchanga.py`
`_sid_lon` (hence `f_sun`, `f_elong` and `calendar_year.py`'s roots) pass. The twins agree: the sweep of §6's eleven
patches gives 0 mismatches on 20 cases (§6 "Acceptance"), and the oracle's own helpers give the records "derived
under C1" bit for bit (§0). On the sweep's true-star cases each twin's `|λS(s) − 30·sign|` under C1, at every
saṃkrānti and margin saṃkrānti, is at most 5.92e-8° under `TRUE_PUSHYA`, 5.88e-8° under `TRUE_REVATI` and 6.05e-8°
under `TRUE_CITRA`, the same figure on both sides (`$SCRATCH/irpa3-w3/py/i8.py`, output `i8.out`; λS from the
landed `f_sun` under each case's ΔT).

Before R13 the oracle was split (Port-C fix 4, 2026-12-12, to Port-C green fix 2, 2026-12-13: the variant file of
11 patches, 6 cases, seed 4242, `$SCRATCH/irpa3-green/sweep.out`, gave every patch OK but `TRUE_REVATI`'s, with 9
mismatches: `sankrantis[0].at_jd` in all six cases, 2.956e-4 to 3.011e-4 d (25.5 to 26.0 s, the TypeScript root the
later), and one Meṣa-boundary margin's `sankranti_jd`, `hours` and `arcmin`; the same at Port-C green fixes 1 and 2,
3 cases each, `$SCRATCH/irpa3-green-r1fix/sweep.out` and `$SCRATCH/irpa3-green-r2fix/sweep.out`, `TRUE_REVATI` 3
mismatches, all `sankrantis[0].at_jd`, 2.956e-4 to 2.965e-4 d):

- `oracle/py/series.py` `position` already went through `astro.calc_ut`. So the oracle's `sun` followed C1 and
  equalled the engine's: in the 12-case sweep below `sun.lon` and `sun.speed` were the same to the last bit in all
  36 cases.
- `oracle/py/panchanga.py` `_sid_lon` called `swe.calc_ut(…, SEFLG_SIDEREAL)` itself. So the oracle's saṃkrāntis,
  its margins' saṃkrāntis and their `arcmin` were those of SE's deflected ayanāṃśa.

The oracle's record then mixed two ayanāṃśas, C1's Sun series with SE's deflected roots, and broke its own I8. At
the oracle's saṃkrāntis and margins, `|λS(s) − 30·sign|` under C1 reached 2.969e-4° under `TRUE_REVATI` (the Meṣa
saṃkrānti) and 9.09e-6° under `TRUE_PUSHYA` (Siṃha, 1905), against `maxErrorDeg` 1e-6. The engine's stayed under
6e-8° (the 12-case sweep below, `$SCRATCH/irpa3-c-fix5/i8.py`, output `i8.out`).

R13 moved each of the oracle's roots by the deflection term there divided by the Sun's speed (above), and each
margin's `arcmin` by the term at the margin's new moon, because `arcmin` reads λS there (§2.4), not at the
saṃkrānti. So a twin whose roots lack C1 differs from the other by these amounts. Over the margins and saṃkrāntis of
the 599 records 1800–2398 (`$SCRATCH/irpa3-c-fix5/mterm4.py`, the oracle's own roots with and without C1, output
`mterm4.out`), the largest against §6's tolerances are:

| Calendar ayanāṃśa | Saṃkrānti (`_jd`, 0.864 s) | Margin `hours` (5e-4 h, 1.8 s) | Margin `arcmin` (1e-3′) |
|---|---|---|---|
| `TRUE_PUSHYA` | 0.819 s (Siṃha), none over | 0.819 s, none over | 6.32e-4′ (1893, new moon JD 2412687.3665, Siṃha), none over |
| `TRUE_REVATI` | 25.1 s to 27.6 s at the Meṣa saṃkrānti of every year | 27.55 s (2390), 38 of 463 over | 1.842e-2′ (2127, new moon JD 2498031.2644, Meṣa), 38 over |
| `TRUE_CITRA` | 0.376 s (Kanyā), none over | 0.371 s, none over | 1.135e-3′ (2077, new moon JD 2479958.4638, Tulā), 1 over |

- The over-tolerance margins of `TRUE_REVATI` are the 38 on the Meṣa boundary. Every other `TRUE_REVATI` saṃkrānti
  moves under 0.38 s.
- The `TRUE_PUSHYA` patch therefore passes whether or not the oracle's roots follow C1, and cannot show a split.
  The `TRUE_REVATI` patch shows it, and `TRUE_CITRA`'s shows it only at 2077's Tulā margin. §6 holds both since
  `_sid_lon` follows C1 (SCOPE rulings C34 and C56), so they hold the oracle's roots to it.
- Before R13, on 12 cases (seed 4242; `$SCRATCH/irpa3-c-fix5/star.json`, output `sweep.out`): `TRUE_PUSHYA` and
  `TRUE_CITRA` OK; `TRUE_REVATI` 15 mismatches. These were `sankrantis[0].at_jd` in all 12 cases, up to 3.024e-4 d
  (26.1 s), and in 1967 the margin at the Adhika Caitra's end, on the Meṣa boundary: `sankranti_jd` 2.978e-4 d,
  `hours` 7.148e-3 h and `arcmin` 6.843e-3′.

The 500-case cross-check was not affected either way: no generated case sets `panchanga.calendarAyanamsa`, so every
case's record is LAHIRI's. Request R13 (landed).

The engine obtains the series from IR-SKY's code, not from a copy of the grid: it calls
`bodySeries('Su', start, end, C, req.place, opts)` (IR-SKY §3.2, request R1, landed), which IR-SKY's test holds bit for
bit equal to the `Su` entry of `transitSeries({ input, settings: C, bodies: ['Su'], startJdUt: start, endJdUt: end })`,
the form of I8. Under `C`, which is geocentric, neither reads the place (IR-SKY §3.8: the place only for topocentric
positions).

### 2.6 Echoes and `source`

- `calendarAyanamsa = calA = effectiveCalendarAyanamsa(settings)` (panchanga §2.5.4).
- `source` is the fixed string `Siddhānta Śiromaṇi, Gaṇitādhyāya, Madhyamādhikāra, Adhikamāsādinirṇaya 6; panchanga
  §12.2, §13.1` (UTF-8; `ā` U+0101, `Ś` U+015A, `ṇ` U+1E47, `§` U+00A7, no other non-ASCII character).

### 2.7 Identities (asserted by the tests, §7)

- **I1.** `months` tiles `[start, end)` with identical numbers, and `12 ≤ months.length ≤ 13`.
- **I2.** For each month `m` with no saṃkrānti within 10 ms of `m.start` or `m.end`, `m` equals
  `amantaMonth(t, settings)` at `t = (m.start + m.end) / 2`: `name`, `adhika` and `kshayaFollows` exactly, `start`
  and `end` within 10 ms.
  - The condition is I4's, for a cause of the same kind. The chain's new moons come from brackets anchored on the
    chain (§2.1); `amantaMonth(t)` finds its own with `newMoonAtOrBefore(t)` and `nextNewMoon(t)`, from brackets
    anchored at `t`. Each root lies within one final bisection step (2^-24 d, 5.15 ms) after the crossing (§0
    "Roots"), so the two can differ by up to that step; at a month's midpoint they differ by 0 or 2^-25 d (2.575 ms)
    in every case measured (`$SCRATCH/irpa3-c-fix1/vt/i2.test.ts`, output `i2.out`). When a saṃkrānti lies between
    the two instants, `r` reads a different sign at each, and the month's name or flags differ.
  - §4.7's float vector is such a case, and so is its 1.5 ms vector (the Mithuna saṃkrānti 1.5 ms after the 06-15
    new moon, USER `d0 + 1.66e-8`). In both, `amantaMonth` at `months[3]`'s midpoint finds a start 2.575 ms after the chain's new
    moon, past the saṃkrānti, and returns Adhika Āṣāḍha where the record has Jyeṣṭha; at `months[2]`'s midpoint it
    returns Adhika Jyeṣṭha, as the record does. So the day pañcāṅga names two consecutive months adhika, which §2.4
    calls impossible, while the record names Adhika Jyeṣṭha, then Jyeṣṭha (by `r` at the chain's new moon, as
    §2.2 requires). Request R10.
  - Among the named modes no saṃkrānti lies within 10 ms of a new moon in 1800–2398 (the nearest pair is 30.45 s,
    §4.6), so the condition holds for every month of every named-mode record.
- **I3.** `sankrantis` has 12 entries with `sign = 0 … 11`, strictly ascending, `start ≤ s[0]` (equal only in the
  float case of §2.3), `s[11] ≤ end + 10 ms`. Each `s[k]` equals `nextSankranti(s[k−1] or start, settings).jdUt`
  within 10 ms, except in that float case: there `nextSankranti` from `start` (and from `s[0] = start`) reads the
  Sun's sign as Mīna, targets 360°, finds `g` exactly 0 and skips to the next year's Meṣa saṃkrānti (§9.1's exact-hit
  rule, request R10), while `s[0] = start` and `s[1] = nextSankranti(start, settings, 1).jdUt` within 10 ms.
- **I4.** For each month `m` with no saṃkrānti within 10 ms of `m.start` or `m.end`, the number of entries of
  `sankrantis` in `(m.start, m.end]` is `1 − adhika + kshayaFollows`.
  - Within 10 ms the root tolerance (§0 "Roots") may return the instant on the other side of the new moon from the
    one `r` reads, and `r` decides the month (I2).
  - §4.7's 10 ms vectors: I4 holds with the saṃkrānti 5 ms before, 5 ms after and 1.5 ms after the new moon. It
    fails in the float case of §2.4 "The guards": the root finder returns the saṃkrānti at the new moon itself, so
    it counts in the month that ends there, while `r` reads the Sun before the boundary and makes that month adhika.
    It fails for
    `months[0]` in the float case of §2.3: `s[0] = start` lies at the month's start, outside its `(start, end]`, while
    `r` makes the month Caitra (`k` = 1). Request R10 asks the panchanga owner to make the two predicates agree.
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
  `30·sign` within 1e-6°, and at each margin's new moon `30·sign − arcmin/60` within 1e-6°, under every calendar
  ayanāṃśa. Before SCOPE ruling C1 both clauses failed near the reference star's passage under `TRUE_PUSHYA` and
  `TRUE_REVATI`; under C1 they hold there: at `TRUE_REVATI`'s Meṣa saṃkrānti, 0.17 d after the ζ Psc passage, in all
  599 records 1800–2398, and at all 38 of its margins on the Meṣa boundary within 3 d of a passage (§2.5). The
  oracle's record meets I8 under these modes since its roots follow C1 (R13, landed); before R13 it broke I8 there
  (§2.5 "The twins").
- **I9.** Changing `place`, `core.positions.topocentric`, the sunrise settings or any other key not listed in §1
  changes nothing, bit for bit.

## 3. Edge cases

| Case | Rule |
|---|---|
| A saṃkrānti at a new moon | The half-open rule, read by `r` at the new-moon instant: if λS is at or past the boundary there, the saṃkrānti has occurred and belongs to the month that ends there (panchanga §12.2); its margin, when it is decisive, is of §2.4's first row, with `arcmin ≤ 0` and `hours ≤ 0` (0 only when the crossing precedes the new moon by less than the final bisection step, 5.15 ms, §2.4 "Signs"). If λS is below the boundary, by any amount, it belongs to the next month; its margin is of the second row, with `hours ≥ 0` and `arcmin ≥ 0` (both 0 in the float case of §2.4 "The guards"). Within 10 ms two identities need a condition: the instant in `sankrantis` may fall on either side of the new moon (I4), and `amantaMonth`, whose new moons can lie up to 5.15 ms from the chain's, may name a month that starts or ends there differently from the record, even two consecutive months adhika (I2, request R10). Vectors §4.7 |
| A saṃkrānti within 60 s of a new moon | panchanga §12.2's near-boundary case (`MASA_NEAR_BOUNDARY` on the day and birth records). The record names the month by the rule all the same and carries no flag (the contract has none); when the saṃkrānti decides an adhika or kṣaya month, its margin shows the gap. Among the named modes only SS_CITRA has such a pair in 1800–2398; the nearest is its 2020 margin of 30.45 s (§4.6). No other named mode has a saṃkrānti within 80 s of a new moon in 1800–2398 (§4.8) |
| An Adhika Caitra | With `af` true it is the year's first month and its Mīna margin precedes `start` (1964, 2029). With `af` false the year starts at the nija Caitra, and the Adhika Caitra closes the previous year (2028, §4.5) |
| A kṣaya year | One `kshayaFollows` month, with an adhika month on each side (SSŚ, HP-K). Under Lahiri, each of the five kṣaya months of 1800–2398 has an adhika month starting one to four lunations before it and another one to four after it (§4.8). Whether the record holds both depends on `af` (§4.8): with `af` false it does in all five years; with `af` true (the default) only in 1982. In 1822, 1963, 2123 and 2283 the second adhika month is an Adhika Caitra, which opens the next record as its `months[0]`, so the kṣaya year's record holds one adhika month. SSŚ's "within the year" therefore holds within one record only with `af` false; with `af` true it holds across the kṣaya year's record and the next. The year has 12 or 13 months (`af` true: 1963 12, 1982 13; `af` false: 13 in all five) |
| Caitra dropped (a kṣaya Phālguna) | One lunation runs from a new moon with the Sun in Kumbha to one with the Sun in Meṣa, so it holds the Mīna and the Meṣa saṃkrāntis. By §2.2 "Terms" it is the kṣaya month Phālguna (`name` 11, `kshayaFollows`), and Caitra is its dropped name: no new moon has the Sun in Mīna, so no amānta month is named Caitra. The lunation holds Mīna's whole solar month, so that month must be shorter than the lunation: solar months last 29.42 d or more and lunations at most 29.83 d (§2.1 "Bounds"), and only months near perihelion are that short. No named mode puts Mīna there in 1800–2398 (§4.8); a USER calendar ayanāṃśa can. Observed with the engine's `yearStart` (derived, `$SCRATCH/irpa3-fix1/vt/test/probe.test.ts`, output `probe-results.txt`; USER, T0 = J2000, mean, every 5°, years 1801–2397): a dropped Caitra at every value from −105° to −20°, none from −130° to −110° or from −15° to +10°. The year has no start (refusal (a)) and the year before has no end (refusal (b)). Vectors §4.7 (−30°, −57.5°, −90°) |
| §13.1's anchor repeats or skips a run | When the Mīna saṃkrānti falls within about a day of 1 January (a USER calA near −50°), two consecutive `year` values can get the same start, and the run before it is no year's start. The record follows `yearStart` for `start` and the chain for `end`. Vector §4.7 |
| The ends of the ephemeris | Refusal (c1) at the start of the range and (c2) at its end, only under a USER calendar ayanāṃśa (§4.7). Every named mode stays inside the range for 1800…2398 |
| The Sun's passage of a true-star reference star | No special case under SCOPE ruling C1: under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` the ayanāṃśa leaves out the Sun's light deflection of the reference star (astro-core §2.2.1), so `sun` holds `maxErrorDeg` and I8 holds at the passage (δ Cnc about 1 August, ζ Psc about 10 April): 7.20e-8° and 7.19e-8° at worst over every passage of 1800–2398 (§2.5). The record's instants are roots of C1's λS. Under `TRUE_REVATI` the Meṣa saṃkrānti, 0.17 d after the ζ Psc passage, lies 25.1–27.6 s later than under SE's deflected ayanāṃśa, and the margins on the Meṣa boundary with it; under `TRUE_PUSHYA` and `TRUE_CITRA` the instants moved by under 1 s; no name, flag or count changed (§2.5) |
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
| X7 | Two adhika months lie on either side of a kṣaya month, one before and one after it (SSŚ: "within the year"); the two-saṃkrānti (kṣaya) lunation's kept name is Kārttika, Mārgaśīrṣa or Pauṣa (§2.2 "Terms") | SSŚ 6; HP-K: "one preceding it and another one following it", and the kṣaya "occurs only in one of the three Chandramana Months – Kartika Month, Margashirsha Month or Poush Month" | published | §4.8: one to four lunations away on each side. Both lie in the kṣaya year's record with `af` false; with `af` true (the default) the second is an Adhika Caitra that opens the next record in 1822, 1963, 2123 and 2283 (§3 "A kṣaya year") |
| X8 | A year has 12 or 13 months, never fewer | timeanddate, "Hindu leap year", `https://www.timeanddate.com/date/hindu-leap-year.html`, read 2026-12-11 | published (secondary) | §2.1 proof; §4.8 |
| X9 | Adhika Kārttika is rare; in 1901–2150 it occurs once, in 1963 | Wikipedia, "Adhika-masa", `https://en.wikipedia.org/wiki/Adhika-masa`, read 2026-12-11 | published (secondary) | Lahiri 1800–2398: Adhika Kārttika in 1963, 2321 and 2340; in 1901–2150 only in 1963 (§4.8) |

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
| 8 | 11-09 12:32:07.29 | 12-09 06:21:51.49 | 6, 7 | Kārttika |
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
  λS = 59.821585961° (the series interpolant; the ephemeris value is the same within 2e-8°: the interpolant exceeds
  it by 1.77e-8° in the oracle and 1.81e-8° in the engine), so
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
| TRUE_PUSHYA (derived under C1, §0) | **Adhika Āṣāḍha**, the same span | Mithuna 06-14 08:17:25.22, −24.112563, −57.618819; Karka 07-15 18:58:59.02, +27.756041, +66.218543 |
| KRISHNAMURTI | Adhika Jyeṣṭha, as Lahiri | Vṛṣabha 05-15 03:57:30.97, −45.558932, −109.874798; Mithuna 06-15 10:27:04.29, +2.048288, +4.893706 |

Under the three Adhika Āṣāḍha modes, the Mithuna saṃkrānti precedes the new moon of 06-15, so Jyeṣṭha (05-17) holds it
and the next lunation holds none.

The `TRUE_PUSHYA` row follows SCOPE ruling C1 (astro-core §2.2.1; `$SCRATCH/irpa3-c-fix3/c1derive.py`). SE's
deflected ayanāṃśa gave Mithuna 06-14 08:17:25.46, −24.112497, −57.618657 and Karka 07-15 18:58:59.74, +27.756240,
+66.218987: C1 moves the two saṃkrāntis, which lie 48 d and 17 d before the δ Cnc passage, by −0.237 s and −0.716 s
(§2.5). The
engine, which applies C1, lies −0.22 s and −0.24 s from the two saṃkrāntis above (ΔT, §0), its `hours` within
0.005 s and its `arcmin` within 5e-7′ (`$SCRATCH/irpa3-c-fix3/vt3/pushya.test.ts`, output `pushya.out`); against
SE's deflected Karka value it lay −0.96 s, 39 ms inside the 1 s tolerance. T1-01's truncated `27.75 h` and `66.2′`
are the same under both.

### 4.3 V2 (published and derived): 1963–64, a kṣaya year (the literature vector)

Lahiri, `af` true. Year 1963: `start` 1963-03-25 17:39:38.17 (JD 2438114.006691754), `end` 1964-03-14 07:43:46.34
(JD 2438468.592897475), 12 months.

| Lunation from (IST) | Engine month | NAOJ-R label of that new moon |
|---|---|---|
| 1963-09-18 02:20:42.59 | Āśvina | — (before the table) |
| 1963-10-17 18:12:39.56 | **Adhika Kārttika** | Kārtika (Saṃsarpa), 18h12.6m |
| 1963-11-16 12:20:16.50 | Kārttika, `kshayaFollows` (Mārgaśīrṣa dropped) | Mārgaśīrṣa (Kṣaya – Aṃhaspati), or second Kārtika, 12h20.3m |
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
- This is SSŚ's pattern: a saṃsarpa (Adhika Kārttika) before the kṣaya and a second adhika (Adhika Caitra) after it.
  Under `af` true the Adhika Caitra is the first month of the record of 1964, so the record of 1963 holds one adhika
  month (12 months); under `af` false it is the last month of 1963's record (13 months, both adhika months; §4.8).

### 4.4 V3 (published and derived): 1982–83, a kṣaya year with 13 months

Lahiri, `af` true. Year 1982: `start` 1982-03-25 15:47:28.44 (JD 2445053.928801358), `end` 1983-04-13 13:28:18.86
(JD 2445437.832162738), 13 months.

| Lunation from (IST) | Engine month | NAOJ-R label of that new moon |
|---|---|---|
| 1982-09-17 17:39:05.39 | **Adhika Āśvina** | Āśvina (Saṃsarpa), 17h39.1m |
| 1982-10-17 05:34:06.67 | Āśvina | Kārtika, 5h34.1m |
| 1982-11-15 20:39:54.17 | Kārttika | Mārgaśīrṣa, 20h39.9m |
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
08:00:50.68 (JD 2459316.604753196), 13 months, **Adhika Kārttika** 2020-10-17 01:01:02.79 to 11-15 10:37:11.09.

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
  - **1.5 ms after** (`d0 + 1.66e-8`; λS(nm) 1.66e-8° below 60°, the Mithuna saṃkrānti about 1.5 ms after the new
    moon at 0.957 °/d; derived (engine), `$SCRATCH/irpa3-c-fix1/vt/i2.test.ts`, output `i2.out`, the row labelled
    −1.5 ms, built as `d0 + 1.5 × 1.106e-8`). The record is as in "5 ms after": `months[2]` is Adhika Jyeṣṭha and
    `months[3]` Jyeṣṭha; the margin at `nm` has `sign` 2, `0 < hours · 3600 ≤ 0.01` and `arcmin` > 0 (+1.0e-6′); I4
    holds. `amantaMonth` at `months[3]`'s midpoint returns Adhika Āṣāḍha, its `start` 2^-25 d (2.575 ms) after the
    chain's new moon (within 1e-4 s), past the saṃkrānti; at `months[2]`'s midpoint it returns Adhika Jyeṣṭha, as the
    record does, and at every other month's midpoint it agrees with the record (I2). So the day pañcāṅga names two
    consecutive months adhika: the case that gives I2 its condition (§2.7), pinned until R10. Engine only: the
    record's values are the rule's and the same as "5 ms after", which the oracle test covers on its own new moon,
    while `amantaMonth`'s answer depends on the lattice on which the engine's bisection lands each root (§0 "Roots";
    R10). The oracle's `amanta_month` finds its roots with its own brackets, so the oracle test does not reproduce
    this vector, and the oracle twin need not.
  - **The float case** (`d0` moved by a few ulps until `floor(λS(nm) / 30)` is 1 and `wrap180(λS(nm) − 60)` is 0;
    the test asserts that it gets there): `months[2]` is Adhika Jyeṣṭha, as `r` reads; the margin at `nm` has
    `sign` 2, `sankrantiJdUt = nm`, `hours` 0 and `arcmin` ≥ 0 within 1e-9′ of 0 (§2.4 "The guards"; before them,
    `hours` 8 766.045). `sankrantis[2]` lies within 10 ms of `nm`, and I4 holds for every month but `months[2]` and
    `months[3]`, whose shared bound has the saṃkrānti within 10 ms (I4; request R10).
- **The float case at the start (derived (engine) in the TS test; the oracle test builds the same on its own new
  moon).** V1's `start`, the Caitra new moon of 2026-03-19 (`nm`), with `d1 = 24 + λS(nm) − 360`, λS read under
  `userAyanT0Deg = 24`: `d1` puts λS(nm) on 360° to float rounding (as `d0` above), and is moved by multiples of
  4e-15° until `floor(λS(nm) / 30)` is 11 and `wrap180(λS(nm) − 0)` is 0 (the review's probe found such a value at
  −1.9165637023880979°; the oracle's ΔT puts it elsewhere). The test asserts that the entry's `start` under that value
  is `nm` bit for bit. The new moon of 2026-02-17 has the Sun in Mīna as well, so the Caitra run is 02-17 and `nm`.
  - **`af` false**: the year starts at the run's last new moon, `nm`, the nija Caitra. `months[0]` is Caitra (λS(nm)
    reads Mīna), and the year has 12 months, none adhika, to the Mīna new moon of 2027-03-08, and no margin.
    `s[0] = start` (§2.3's guard; without it `s[0]` is the Meṣa saṃkrānti of 2027-03-19 and `s[11] − end` 346.24 d);
    `s[11] ≤ end + 10 ms`; `s[1] = nextSankranti(start, settings, 1).jdUt`; I4 holds for every month but
    `months[0]`, whose start has the saṃkrānti within 10 ms (I4).
  - **`af` true**: the year starts at 02-17 with Adhika Caitra, which ends at `nm`. The float case falls on that
    margin's new moon, in §2.4's second row at the Meṣa boundary (`30·(11 + 1)` = 360): `sign` 0,
    `sankrantiJdUt = nm`, `hours` 0, `arcmin` ≥ 0 within 1e-9′ of 0. `s[0]` lies within 10 ms of `nm`, and I4 holds
    for every month but `months[0]` and `months[1]`, whose shared bound has the saṃkrānti within 10 ms.

### 4.8 The scan, 1800–2398 (derived)

`$SCRATCH/irpa3/scan.py`: every year 1800…2398 under each of the 15 named calendar ayanāṃśas with `af` true, and
LAHIRI with `af` false (599 years each). Under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA` the scan was run again
under SCOPE ruling C1 (derived under C1, §0: `$SCRATCH/irpa3-c-fix3/scan_c1.py`, outputs `scan-c1-<mode>.json`): every
count, kṣaya year, adhika month, `start` and `end` is the same as under SE's deflected ayanāṃśa, and the same pairs
are the nearest. Of the figures shown here only the seconds and arcs of those pairs moved, by under 0.4 s and 3e-4′
(other saṃkrāntis moved more, §2.5 "The record's instants follow C1"); the figures below for the three modes are C1's.
In every run:

- `months.length` is 12 in 378 years and 13 in 221, and every year has 12 saṃkrāntis. The total is fixed: the first
  `start` and the last `end` are the same new moons under every mode (§0), 7 409 lunations.
- `end(year) = start(year + 1)` within 0.02 s for every year (no gap, no repeat), and the chain's `end` equals
  `yearStart(year + 1)` within 0.02 s.
- The two-saṃkrānti (kṣaya) lunation's kept name is Kārttika, Mārgaśīrṣa or Pauṣa (SSŚ's "three months from
  Kārttika", §2.2 "Terms"). Read by the dropped name, Lahiri's 1982 and 2283 kṣaya months (dropped name Māgha) would
  fall outside it.
- adhika − kṣaya = 221 in every mode (I4 summed).
- Earliest `start` JD 2378579.848105, latest `end` JD 2597372.709507.

The last column is the margin with the smallest `|hours|` in the 599 years: its new moon (IST), its saṃkrānti and its
`hours` in seconds. In every mode but LAHIRI and TRUE_CITRA it is also the saṃkrānti nearest to any new moon (by arc).
Under LAHIRI and TRUE_CITRA the pair nearest by arc is decisive too (it bounds an Adhika Śrāvaṇa) but is not the
table's: the table ranks by `|hours|`, and these pairs have the smaller arc but the larger `|hours|`, because the Sun
is slower in July and August (about 0.955 °/d) than in October and January (derived, `$SCRATCH/irpa3-fix2/chk.py`;
the review's independent script agrees to 3e-6′; the TRUE_CITRA row derived under C1, `$SCRATCH/irpa3-c-fix3/c1pairs.py`,
where SE's deflected ayanāṃśa gave +810.85 s, +0.541422′, Siṃha 07:41:19.51, and −0.542312′ for 2359):

| calA | Nearest pair by arc | Margin | Table's pair |
|---|---|---|---|
| LAHIRI | Adhika Śrāvaṇa from 2137-07-18 10:29:30.01; Karka 10:15:05.31 | −864.70 s, −0.573085′ | 2284, +822.98 s, +0.582284′ |
| TRUE_CITRA | Adhika Śrāvaṇa 2389-07-23 23:32:00.67 to 08-22 07:27:48.66; Siṃha 08-22 07:41:19.34 | +810.68 s, +0.541306′ | 2359, −787.23 s, −0.542296′ |

The smallest arc of any pair, outside
SS_CITRA, is 0.0596′ (TRUE_PUSHYA, 2262; 0.0598′ under SE's deflected ayanāṃśa); at the Sun's fastest, 1.02 °/d,
that is 84 s, so no other mode has a saṃkrānti within 80 s of a new moon.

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
| TRUE_PUSHYA | 227 | 1936, 1955, 2096, 2237, 2256, 2397 | 2262-06-17 19:42:33.08, Mithuna, +89.77 s (SE's deflected ayanāṃśa: +90.01 s) |
| TRUE_REVATI | 227 | 1825, 1901, 2042, 2061, 2202, 2362 | 2306-03-16 00:36:24.99, Mīna, −99.91 s (SE's deflected ayanāṃśa: −99.54 s) |
| USHA_SHASHI | 227 | as TRUE_REVATI | 2346-08-18 09:07:45.07, Siṃha, −449.81 s |
| FAGAN_BRADLEY | 229 | 1849, 1868, 2009, 2150, 2169, 2310, 2329, 2386 | 1955-08-18 01:27:59.56, Siṃha, −142.07 s |
| SURYASIDDHANTA | 226 | 1928, 1947, 2088, 2248, 2389 | 2389-12-18 14:26:48.39, Dhanu, +562.93 s |
| SS_CITRA | 231 | 1841, 1860, 1917, 1936, 2001, 2077, 2096, 2161, 2237, 2397 | 2020-11-15 10:37:11.09, Vṛścika, +30.45 s (V5) |

Lahiri's five kṣaya months each have an adhika month before them (Āśvina or Kārttika) and one after them (Caitra or
Phālguna). Counted in lunations from the kṣaya month's start to the adhika month's start:

| Kṣaya month starts | Kept name, dropped name | Adhika before | Lunations | Adhika after | Lunations |
|---|---|---|---|---|---|
| 1822-12-13 | Mārgaśīrṣa, Pauṣa | Āśvina, 1822-09-15 | 3 | Caitra, 1823-03-13 | 3 |
| 1963-11-16 | Kārttika, Mārgaśīrṣa | Kārttika, 1963-10-17 | 1 | Caitra, 1964-03-14 | 4 |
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
| 1963 | 12; Adhika Kārttika | Adhika Caitra 1964-03-14 | 13; Adhika Kārttika, Adhika Caitra |
| 1982 | 13; Adhika Āśvina, Adhika Phālguna | Caitra 1983-04-13 | 13; the same months as `af` true |
| 2123 | 12; Adhika Āśvina | Adhika Caitra 2124-03-16 | 13; Adhika Āśvina, Adhika Caitra |
| 2283 | 12; Adhika Āśvina | Adhika Caitra 2284-03-18 | 13; Adhika Āśvina, Adhika Caitra |

`start` is the same under both `af` in all five (no year among them begins with an Adhika Caitra); `end` differs where
`year + 1` begins with one. An Adhika Caitra after a kṣaya month thus closes the kṣaya year with `af` false and opens
the next year with `af` true; which year the tradition assigns it to is request R4's question.

Adhika Kārttika under Lahiri, 1800–2398 (derived: the `calendarYear` records of every year, and an independent
pyswisseph script with its own Newton roots, `$SCRATCH/irpa3-rev1/adhika-kartika.out`): 1963, 2321 and 2340; in
1901–2150 only 1963 (X9). The scan above counted adhika months per mode, not their names, so these figures come from a
separate count. The instants below are the independent script's; the oracle (`$SCRATCH/irpa3-fix1/derive.out`) and the
engine (§7) agree within 1 s.

| Record year | Adhika Kārttika (IST) | Its margins (saṃkrānti; hours) |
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
  - the saṃsarpa: Adhika Kārttika 1963 and Adhika Āśvina 1982 are adhika in the engine;
  - the kṣaya month (aṃhaspati): the engine's `kshayaFollows` lunation, 1963-11-16 and 1983-01-14;
  - the dropped name: Mārgaśīrṣa (1963) and Māgha (1983);
  - Mala/Adhika and Śuddha/Nija: Adhika Caitra and Caitra 1964, Adhika Phālguna and Phālguna 1983.

  They differ in naming, which is a convention (panchanga §12.2: "Kshaya masa naming … differs among almanacs";
  §19 item 3):
  - NAOJ-R names the kṣaya lunation by its second saṃkrānti, which is the engine's dropped name (Mārgaśīrṣa, Māgha);
    the engine names it by its first saṃkrānti (Kārttika, Pauṣa) with `kshayaFollows`. For 1963 NAOJ-R gives "second Kārtika" as an alternative, which is the
    engine's name.
  - In 1982 the three lunations between the saṃsarpa and the aṃhaspati (from 10-17, 11-15 and 12-15) carry the next
    name in NAOJ-R (Kārtika, Mārgaśīrṣa, Pauṣa) and §12.2's in the engine (Āśvina, Kārttika, Mārgaśīrṣa). NAOJ-R counts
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
  - `core.positions.topocentric` true, which must change nothing;
  - `calendarAyanamsa` TRUE_REVATI and TRUE_CITRA (Port-C fix 4, after the nine above so that their indices stay):
    the true-star modes under which SCOPE ruling C1 moves an instant or an `arcmin` of the record beyond the
    tolerances above. TRUE_PUSHYA cannot show whether the oracle's roots follow C1: C1 moves its instants by at most
    0.82 s, inside the 0.864 s `_jd` tolerance (§2.5 "The twins"). By SCOPE ruling C34 these two patches stand in the
    file only once the oracle's `_sid_lon` (`oracle/py/panchanga.py`) follows C1 (R13), which landed on 2026-12-13.
  - The file has one state, the eleven patches. SCOPE ruling C56 keeps #p9 and #p10 and allows no nine-patch
    fallback. The variant-file test of `oracle/tests/test_calendar_year.py` asserts `len(patches) == 11`, #p9
    TRUE_REVATI and #p10 TRUE_CITRA (`patches[9:]` exactly those two), and the calendar ayanāṃśas in the order
    RAMAN, KRISHNAMURTI, YUKTESHWAR, TRUE_PUSHYA, SS_CITRA, 'chart', USER, TRUE_REVATI, TRUE_CITRA; its docstring
    cites C34. The `$comment` says the two stand in the sweep because R13 has landed (C34), with no sentence that
    accepts a difference.
- **Acceptance.** The 500-case cross-check (`gen_cases.py 500 --seed 4242`) gives 0 `calendar-year-ext` mismatches,
  and the sweep gives 0 mismatches on every patch of the file. The sweep is never accepted red (SCOPE ruling C34).
  C1's oracle twin made `_sid_lon` follow C1 (R13, SCOPE ruling C56), and the TRUE_REVATI and TRUE_CITRA patches
  meet 0 mismatches like the nine before them: `oracle/variants/run.py oracle/variants/calendarYear.json --cases 20
  --seed 4242` on 2026-12-13 gives every one of the eleven patches OK, exit 0 (`$SCRATCH/irpa3-w3/sweep20.out`).
  Without R13 TRUE_REVATI would differ at every Meṣa saṃkrānti (25–28 s) and at the margins on the Meṣa boundary
  (`hours` up to 27.6 s, `arcmin` up to 0.0184′), and TRUE_CITRA at 2077's Tulā margin (`arcmin` 1.135e-3′) when a
  case falls in that year (§2.5 "The twins"). Such a difference means the oracle's roots have left C1; it is never a
  tolerance to widen.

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
    Kārttika), V6 (the repeat; the dropped Caitras at −30°, −57.5° and −90°, each lunation a kṣaya Phālguna; the four
    refusals (a), (b), (c1) and (c2) with their codes and messages; §4.7's four 10 ms vectors (5 ms after, 5 ms
    before, 1.5 ms after, the float case), with the margin's saṃkrānti equal to `elementStart` or `elementEnd`, the
    sign rule of §2.4 and I2 and I4 as §2.7 and §4.7 state them; the float case and the 1.5 ms vector, each with
    `amantaMonth` naming `months[2]` and `months[3]` both adhika, pinned until R10; the float case at the start under
    both `af`, with `s[0] = start`, I3 and I4 as §4.7 states them). Refusal (a)'s
    code and message are asserted as §1 (a) states them, at the entry for the three dropped Caitras and through main's
    handler for 2011. They failed on purpose until R2 landed, so that the break stayed visible, and pass with it.
  - Each margin of V2 and V3 that NAOJ-R prints both ends of (the printed saṃkrānti minus the printed new moon, derived
    from published) within 1 min of the engine's `hours`, the two instants' tolerances added, with the same sign:
    five in 1963–64, four in 1982–83 (the Kanyā row is not compared).
  - I1–I9 for every year 1990–2035 under LAHIRI and RAMAN, and for the ten kṣaya years of §4.8 under LAHIRI and
    RAMAN; I5 with its sign rule and its `elementStart` / `elementEnd` equality. I9 changes, at once, the chart's ayanāṃśa mode and display, the three USER parameters, the nodes,
    topocentric positions, the houses, the sunrise, and every `panchanga` key but `calendarAyanamsa` and
    `year.startsAtAdhikaChaitra`, and moves the place; the other units' keys keep their defaults.
  - The SSŚ properties on Lahiri's five kṣaya years: the kṣaya month's kept and dropped names (§4.8's table), the
    kept name Kārttika, Mārgaśīrṣa or Pauṣa, and an adhika month starting one to four lunations before it and another
    one to four after it (§4.8's table, exactly). And which record holds them (§4.8's second table): with `af` true
    the kṣaya year's record holds both only in 1982, and in the other four one, the second being `months[0]` of
    `year + 1`, an Adhika Caitra; with `af` false the record holds both in all five.
  - X9: Adhika Kārttika in 1901–2150 only in 1963; and the Adhika Kārttika of 2321 and 2340 with its bounds and margins
    (§4.8).
  - §4.8's pairs nearest by arc: LAHIRI 2137 and TRUE_CITRA 2389, each a margin of an Adhika Śrāvaṇa, against the
    table's pairs (2283's Makara and 2359's Tulā): the smaller arc and the larger `|hours|`.
  - §2.5 under SCOPE ruling C1, at the instants where SE's deflected ayanāṃśa broke the bound: the worst `|H − λS|`
    every 1/1024 d over the passage ± 1.5 d within `maxErrorDeg` for `TRUE_PUSHYA` 2026, 1800 and 1816 and
    `TRUE_REVATI` 2025 and 2395 (before C1 1.476e-3°, 1.592e-3°, 2.148e-3°, 3.48e-4° and 4.75e-4°), with the
    passage inside the record's series; `TRUE_REVATI` 2025's Meṣa saṃkrānti 0.17 d after the passage, a root of λS
    within 1.2e-7°, and I8 at all twelve saṃkrāntis and every margin, `s[0]` included (before C1 3.42e-4°);
    `TRUE_REVATI` 2023, whose `s[0]` lies under 0.006 d after a daily sample, with I8 holding there; `TRUE_REVATI`
    1994 and 2032, each a Caitra then an Adhika Vaiśākha, with the margin at the Adhika Vaiśākha's start of `sign` 0,
    its new moon 1.115 d and 0.476 d after the passage (within 0.005 d), and I8 there (before C1 2.739e-6° and
    1.22e-4°); `TRUE_PUSHYA` 2026 with no saṃkrānti or margin within 1.5 d of the passage and I8 at all of them.
    All but the 2023 case and the `TRUE_PUSHYA` I8 case failed under SE's deflected ayanāṃśa, so they show that the
    record follows C1.
  - §2.5's `TRUE_REVATI` vectors derived under C1, where the twins differed while the oracle's roots lacked C1: the
    Meṣa saṃkrānti of 2025, 1994 and 2032 to 1 s, and over 25 s from SE's deflected root; the margins on the Meṣa
    boundary of 1994 and 2032, the saṃkrānti to 1 s and `hours` and `arcmin` to §4's tolerances, with `arcmin` over
    1e-3′ from SE's deflected value. Each twin's own test pins these values: this one, and the oracle's (below), which
    fail if R13 is undone. §6's `TRUE_REVATI` patch holds the twins to each other on the same kind of value in the
    years its cases fall in (SCOPE ruling C34): the Meṣa saṃkrānti of every swept year, and a margin on the Meṣa
    boundary where a swept year has one. At `--cases 20 --seed 4242` the case years run from 1901 to 2084 without 2025,
    1994 or 2032, and two have such a margin, 1967 (`hours` +5.103) and 2043 (+19.878)
    (`$SCRATCH/irpa3-w3r1/mesa_margins.py` on `gen_cases.py`'s cases, output `mesa_margins.out`). The comment above
    the engine's cases says which check holds what.
  - R8's rule for the year that holds an instant: 2026-02-01 lies in the Caitra year 2025 (`end(2025)` = V1's
    `start`), 2026-06-15 in 2026; under USER −49.6° (§4.7) 2021-06-01 lies in none and 2020-06-01 in 2020.
  - The ends of the range (§1): LAHIRI, FAGAN_BRADLEY and TRUE_REVATI, both `af`: `start(1800)` and `end(2398)`
    within 1 s of §4.8's JD 2378579.848105 and JD 2597372.709507, and main's handler answers `ok: true` with the
    entry's record for both years.
  - Cancellation: a signal already aborted throws CANCELLED, and so does one aborted after the first polls.
  - The answer over IPC (main's handler, IC's validator first): a valid request gives `{ ok: true }` with the entry's
    value, `year` 1799 gives INVALID_INPUT at `request.year`, and refusals (a) and (b) give INVALID_INPUT with their
    messages.
  - The section `calendar-year-ext` (§6): registered under its key; present in every case's dump with the §6 keys in
    order at every level; `year` the year of the case's civil date (2024-12-31 19:12 UT is 2025 at UTC+05:30 and 2024
    at UTC−04:30); the entry's record field for field under the case's settings and ΔT (a fixed-ΔT case included);
    'chart' on RAMAN gives RAMAN, and topocentric positions change nothing.
- **`oracle/tests/test_calendar_year.py`:** V1–V6 on the oracle (the 10 ms vectors but the engine-only 1.5 ms one,
  and the float case at the start, built on the oracle's own new moon; the four refusals), the ends of the range under the three modes above (`af`
  true), I1–I5 for 2020–2030 and the kṣaya years (I5's sign rule; its equality with panchanga.ts's
  functions is the engine's test), X7 with both `af`, §4.8's pairs nearest by arc, and the section's key order. Since
  the oracle's roots follow C1 (R13), §2.5's `TRUE_REVATI` vectors derived under C1, as the engine's test has them.
  These tests fail if R13 is undone (the review's in-process simulation, `$SCRATCH/advrev-pa3-w3-r1-ccc/py/undo_r13.py`,
  output `undo_r13.out`: each Meṣa saṃkrānti about 0.0003 d early against the 1.16e-5 d tolerance, and the two margins'
  `hours` 0.0072 h and `arcmin` 0.0068′ and 0.0138′ off). Their docstrings say, as the engine's comment does, that
  each twin's test pins these values and that §6's `TRUE_REVATI` patch holds the twins to each other in the swept
  years only. V1 under `TRUE_PUSHYA` pins §4.2's row as derived under C1, not the superseded values §4.2 lists after the table.
  The superseded values lie 0.24 s and 0.72 s from the C1 saṃkrāntis and `hours` and 1.6e-4′ and 4.4e-4′ from the C1
  `arcmin`, inside the 1 s and 1e-3′ tolerances, so the row passes on both sides of R13; a comment says so, as at
  §4.8's `TRUE_CITRA` row. The variant-file test follows §6 "Variant file": the eleven patches, with its docstring
  citing SCOPE ruling C34.
- **The `calendar-year-ext` row** of `ORACLE_EXT_SECTION_KEYS` (R3).
- The 599-year scan of §4.8 is not a test (it takes minutes); its script stays in the scratchpad and its figures here.

## 8. Bench budget

- **IC §14 line 9**: `calendarYear` at the bench natal place, the civil year of t₀, host A, p95 ≤ 150 ms, judged on
  landing. S15's named exception for the Year spiral is 200 ms end to end (INSTRUMENTS-PORT §6.7); it does not relax
  line 9.
- **The cost model** (derived, `count.py`, 2026 Lahiri, with panchanga §9.1's steps):
  - `yearStart`: 66 Sun and 408 Sun–Moon evaluations;
  - the chain: 13 Sun and 490 Sun–Moon evaluations with §2.1's `+ 26` start (1 842 without it);
  - the saṃkrāntis: 497 Sun evaluations, and one more for the guard of `s[0]` (§2.3);
  - the margins: about 40 Sun evaluations each, at most 6 a year (2 in 2026);
  - the Sun series: 386 Sun evaluations.
  - In all about 1 050 Sun-only and 900 Sun–Moon evaluations, about 2 850 ephemeris calls.
- For comparison, `panchangaCycle` makes about 2 200 Sun–Moon evaluations (4 400 calls) and 50 sunrise searches, at a
  measured host p95 of 20.9 ms (IR-PA §10). Line 9 is expected well inside its budget, of the order of 15 ms.
- **Landing measurement** (2026-12-11, `bench:host` on the built app, 11 CPUs (Apple M3 Pro), load average 38 to 50
  from the other packages' runs): line 9, the bench natal chart's civil year, host p95 12.3 ms (engine p95 12.0 ms,
  overhead 0.36 ms), renderer round trip p95 13.0 ms, against ≤ 150 ms. The host serialises the answer in 8.5 KB. In
  vitest, in process, a year takes 13 to 25 ms.
- **Under the true-star calendar ayanāṃśas** (SCOPE ruling C1) λS and E also read M(t), astro-core §2.2.1 (2). Since
  R15 landed (astro-core §2.2.1 "Cost") a longitude reads it with one `get_ayanamsa_ex_ut` call at a new instant,
  shared by the Sun and the Moon there through the engine's memo by instant, and never forms its rate; only the
  386 samples of the Sun series, full positions, form the rate (§2.2.1 (3)), with two more calls each. Counted with
  a wrapper on the two SE calls, 2026 at Delhi from an empty memo: `get_ayanamsa_ex_ut` 2 584, 2 577 and 2 591
  calls under `TRUE_PUSHYA`, `TRUE_REVATI` and `TRUE_CITRA` (1 158 of them for the series), beside 2 899, 2 875 and
  2 910 `calc_ut` calls; LAHIRI makes no such call and 2 910 `calc_ut` calls
  (`$SCRATCH/irpa3-green-r1fix/vt/count.test.ts`, output `count.out`). Before R15 every new instant formed the rate,
  three calls, about 5 850 a record by §8's cost model. Timings, in process, 15 records of 2026–2028 per mode,
  median (fastest):
  - before R15 (Port-C fix 4, `$SCRATCH/irpa3-c-fix5/vt/cost.test.ts`, output `cost.out`, load average 11.7):
    LAHIRI 21.5 ms (11.4), `TRUE_PUSHYA` 40.8 (28.8), `TRUE_REVATI` 38.6 (27.9), `TRUE_CITRA` 42.8 (33.5); the review
    measured LAHIRI 29.0 ms against `TRUE_PUSHYA` 108.0 ms, `TRUE_REVATI` 103.7 ms and `TRUE_CITRA` 90.8 ms at load
    average 31–37;
  - after R15 (Port-C green fix 1, `count.test.ts` above, the modes taken in turn so that each star-mode record
    starts from an empty memo, load average 15.4): LAHIRI 18.2 ms (12.7), `TRUE_PUSHYA` 28.6 (22.1), `TRUE_REVATI`
    26.3 (16.6), `TRUE_CITRA` 25.5 (19.1).

  All were taken while other packages ran; the lead re-measures them on a quiet machine. Line 9 is measured under the
  default LAHIRI and is not affected: the lead's quiet bench of 2026-12-14 (load average 3.5, SCOPE ruling C88) gives
  line 9 a host p95 of 12.6 ms against ≤ 150 ms. `TRUE_PUSHYA` is one of T1-01's acceptance modes, so S15's 200 ms end to end
  applies to it too.
- **The close-out's quiet run** (2026-12-19, load 1.2 to 1.9 on 11 cores; SCOPE C182; `$SCRATCH/gate-go5/gate-rows.mjs`,
  in process, Delhi, 15 records of 2026–2028 per mode, the modes in turn so that each star-mode record starts from an
  empty memo), median (fastest), p95: LAHIRI 9.9 ms (9.5), 12.2 ms; `TRUE_PUSHYA` 12.7 to 12.8 ms (12.3), 13.9 to 14.8
  ms; `TRUE_REVATI` 12.5 to 12.6 ms (12.1), 13.8 to 14.5 ms; `TRUE_CITRA` 12.7 to 12.8 ms (12.3), 14.8 ms. Every mode is
  far inside line 9's 150 ms. The same day's `bench:host` gives line 9 a host p95 of 11.1 ms.
- **Answer size.** 13 months, 12 saṃkrāntis, at most 6 margins and 2 × 386 floats: about 15 KB of JSON.

## 9. Requests

- **R1, to IR-SKY. Landed (Port-C fix 1, 2026-12-12, found `bodySeries` exported, IR-SKY §3.2, and held bit for bit equal to
  `transitSeries` by `test/engine/series.test.ts`; §2.5 calls it).** File `src/engine/series.ts`. Export the series of
  one body without a `ChartInput`, so that PA3 does not keep a second copy of `grid` and `instants`. For example:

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
- **R2, to the owner of `src/engine/panchanga.ts` (IR-PA in 2A-1, then INT). Landed (fix round 3 found it applied as
  written).** In `chaitraStarts` (line 622 as the file then stood): replace
  `` throw new Error(`no Chaitra new moon found in ${gregorianYear}`) `` with
  `` throw new TimeError('INVALID_INPUT', `no amānta month of ${gregorianYear} is named Caitra under the calendar ayanāṃśa ${effectiveCalendarAyanamsa(settings)} (Caitra is the dropped name of a kṣaya month)`) ``,
  §1 (a)'s message without its field path, which the entry adds (IAST `Caitra` both times, as in refusal (b)). `TimeError` and
  `effectiveCalendarAyanamsa` are already imported there. Fix round 2 changed the parenthesis from "(a kṣaya Caitra)"
  to fit §2.2 "Terms": the lunation is the kṣaya month Phālguna, and Caitra is its dropped name.
  - Why: a dropped Caitra is reachable through a valid USER setting (§4.7). Before R2 `yearStart` threw a plain
    `Error`, which reached IPC as an internal error from `calendarYear`, `dayPanchanga` and every other caller of
    §13.1.
  - It blocked IR-PA3's acceptance: without it the channel answered a request that IC's validator accepts with
    INTERNAL, which IC §6 does not allow (probe: `{ place: Delhi, settings: USER −57.5°, year: 2011 }` gave
    `{"ok":false,"error":{"code":"INTERNAL","message":"no Chaitra new moon found in 2011"}}`).
  - `test/panchanga/calendar-year.test.ts` asserts §1 (a)'s code and message, `request.year: ` and R2's message
    (four cases: V6 at −30°, −57.5° and −90°, and main's handler for 2011). They pass with R2.
- **R3, IR-PA3's own row at landing (SCOPE ruling 16). Landed.** The `calendar-year-ext` row of
  `ORACLE_EXT_SECTION_KEYS` in `test/integration/dump.test.ts` holds
  `['year', 'start_jd', 'end_jd', 'calendar_ayanamsa', 'months', 'sankrantis', 'margins', 'sun', 'source']`.
- **R4, to the owner of `docs/spec/panchanga.md`.**
  - §12.2 "Rule sources" and §19 item 2: the rule's classical source is SSŚ 6 (§0); the chapter and verse are no
    longer unverified.
  - §17.6: 1963's and 1983's dropped names are published (NAOJ-R: Mārgaśīrṣa, Māgha), so "UNVERIFIED which name" can
    go. Its two Result cells still call the dropped name kṣaya, against the rewording below: "month = Kartika,
    Margashirsha **kshaya**" and "month = Pausha, Magha **kshaya**" (§17.6's 1963 and 1983 rows). Write them as the
    rewording does, for example "month = Kārttika, **kṣaya** (Mārgaśīrṣa dropped)" and "month = Pauṣa, **kṣaya**
    (Māgha dropped)".
  - §19 item 3: record the IAE convention of §5.1 (the kṣaya lunation named by its second saṃkrānti; in a kṣaya year
    the saṃsarpa counted as the month itself), confirm it against a scan of the printed Indian Astronomical
    Ephemeris, and decide whether the app offers it. PA3 follows §12.2 until then. What is at stake under Lahiri,
    1800–2398 (§5.1): in all five kṣaya years the aṃhaspati's label differs (the engine's kept name against the
    IAE's second-saṃkrānti name); in four of them the lunations between the saṃsarpa and the aṃhaspati are named
    one month apart as well: 1822 and 2123 two lunations each, 1982 and 2283 three each; 1963 differs only in the
    aṃhaspati's label. On those
    lunations the Year spiral (T1-01) would contradict the Indian Astronomical Ephemeris.
  - **Landed (Port-C fix 3, 2026-12-12, found applied in panchanga §12.2's pseudocode comment on `kshayaFollows` and
    its kṣaya-naming bullet, and in the `MasaInfo.kshayaFollows` doc comment).** §12.2 (the pseudocode comment "month
    name (r1 + 2) mod 12 is skipped (kshaya masa)" and the bullet "marks `name+1` as kshaya") and the doc comment of
    `MasaInfo.kshayaFollows` in `src/shared/types/panchanga.ts` ("the following month name is kshaya") called the
    dropped name the kṣaya month. SSŚ 6 and NAOJ-R call the two-saṃkrānti lunation itself kṣaya (aṃhaspati). Reword
    both to "this lunation holds two saṃkrāntis: it is the kṣaya month, and the name `name+1` is dropped" (§2.2
    "Terms"). Both now read so; §17.6's two Result cells are the one trace left (the §17.6 bullet above).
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
- **R6, to INT (owner of `test/integration/instrument-contracts.test.ts`). Landed.** `calendarYear` answers from the
  engine, and the file asserts the engine's value for every channel, `calendarYear` among them, in place of the
  NOT_IMPLEMENTED stub; its browser-preview case is unchanged. This is IR-PA's R6 for one more channel.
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
    Phālguna). T1-01's Year-scope paragraph (INSTRUMENTS.md, R9), panchanga §12.2 and the `MasaInfo.kshayaFollows` doc
    comment (R4's rewording) all say the same now, so the contract has one reading of `kshayaFollows`.
  - **Which year to request.** The Caitra year that holds an instant `t` is the `Y` with `start(Y) ≤ t < end(Y)`.
    Request the civil year of `t` (on the consumer's clock); if `t < start`, request the year before. Under every
    named mode that record holds `t`, because `end(Y) = start(Y + 1)` (§2.1 "Tiling") and every `start` falls
    between 8 March and 21 April of its `year` on any clock from UTC−12:00 to UTC+14:00 (derived with the engine's
    `yearStart`, every named mode, both `af`, years 1800–2399, `$SCRATCH/irpa3-fix1/vt/test/probe.test.ts`).
    Under a USER calendar ayanāṃśa §13.1's anchor can repeat or skip a run (§4.7), so check that the record's
    `[start, end)` holds `t`; when neither record does, no calendar year of §13.1 holds `t`, and the Year scope says
    so instead of drawing a year that does not contain the instant. IC §14 line 9's "civil year of t₀" is a cost
    measurement and needs no change.
  - **The true-star calendar ayanāṃśas (SCOPE ruling C1).** Under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA`
    the ayanāṃśa leaves out the Sun's light deflection of the reference star, so the record's `sun` holds its
    `maxErrorDeg` at the Sun's passage of the star as everywhere else (§2.5: 7.20e-8° at worst over every passage
    of 1800–2398). The Year scope's held check (INSTRUMENTS T1-01: each spiral mark's angle against F1(λ☉) at the
    time its radius stands for) holds under these modes too, the Meṣa saṃkrānti spoke under `TRUE_REVATI` and
    the new-moon dots of its margins on the Meṣa boundary included. The record's instants changed with C1, and so
    did the values shown from them: under `TRUE_REVATI` the Meṣa saṃkrānti lies 25.1–27.6 s later than under SE's
    deflected ayanāṃśa in every year 1800–2398, and the margins on the Meṣa boundary with it (`hours` by the same
    seconds, `arcmin` by up to +0.014′: 2032 −18.080319′ → −18.066568′); under `TRUE_PUSHYA` and `TRUE_CITRA` the
    instants moved by under 1 s. No month name, flag or count changed (§2.5). T1-01's acceptance under `TRUE_PUSHYA`
    (Adhika Āṣāḍha, §4.2) shows `27.75 h` and `66.2′`, the same before and after.
- **R9, to the owner of `docs/plan/INSTRUMENTS.md` (T1-01, Year scope). Landed (Port-C fix 2, 2026-12-12, found
  applied in T1-01's Year-scope paragraph, with its sources cited).** Replace "one that crosses two is followed by a
  kṣaya month per `MasaInfo.kshayaFollows`" with "one that crosses two is the kṣaya month
  (`kshayaFollows`) and carries both names, the kept and the omitted one (`Pauṣa · kṣaya (Māgha omitted)`
  ⟨format⟩); the next arc is not kṣaya". The two-saṃkrānti lunation is itself the kṣaya month in SSŚ 6
  (*dvisaṃkrāntimāsaḥ kṣayākhyaḥ*) and in the Indian Astronomical Ephemeris (NAOJ-R, §5.1: its aṃhaspati is that
  lunation); the lunation after it is Pauṣa in 1963 and Adhika Phālguna in 1983 (ruling R-E). Before R4's rewording
  of panchanga §12.2 and of the `MasaInfo.kshayaFollows` doc comment (`src/shared/types/panchanga.ts`) landed, the
  contract had two readings of `kshayaFollows`: those two sources called the next month name kṣaya, and a Year scope
  built from them would have labelled the next arc kṣaya (Pauṣa in 1963, Adhika Phālguna in 1983). R4's rewording has
  landed (Port-C fix 3), so the contract has one reading.
- **R10, to the owner of `src/engine/panchanga.ts` and `docs/spec/panchanga.md` (§2.2, §9.1).** The index rule reads
  a sign with `floor` (`elementIndexFromAngle`), and the root finder tests `wrap180(f − x) ≥ 0`, with the exact-hit
  skip at `g = 0` (`transitionAfter` in `src/engine/math.ts`). Within float rounding below a boundary (about 1e-13°)
  `floor` reads the earlier element while `g` is exactly 0. Then `transitionAfter` from that instant skips the
  crossing, and a root found from before it can land on the instant itself. The consequences in PA3:
  - PA3 guards its margins and its first saṃkrānti, `s[0]` (§2.4 "The guards" and §2.3, through `elementStart` and
    `elementEnd`). Without the guard, `s[0]` from a `start` in the float case is the next year's Meṣa saṃkrānti, and
    all twelve `sankrantis` land a year late (§4.7's float vector at the start).
  - Its later `sankrantis` come from the root finder as I3 requires, so I4 fails at a bound in the float case
    (§4.7's float vectors: Adhika Jyeṣṭha by `r` with the Mithuna saṃkrānti returned at its last instant; at the
    start, `s[0] = start` outside `months[0]`).
  - `nextSankranti` (`src/engine/panchanga.ts`) from an instant in the float case reads the earlier sign, targets
    its end, finds `g` exactly 0 and skips to the crossing a year later; I3's `nextSankranti` clause states that
    exception.
  - `amantaMonth(t)` finds its new moons from brackets anchored at `t`, so its roots lie up to one final bisection
    step (2^-24 d, 5.15 ms) from those of any other search; at a month's midpoint, 2^-25 d (2.575 ms) from the
    chain's. Within that distance of a saṃkrānti, `r` at the month's start depends on the query instant, and
    `amantaMonth` can name two consecutive months adhika, which §2.4 calls impossible: with §4.7's float vector, and
    with the Mithuna saṃkrānti 1.5 ms after the 06-15 new moon, it returns Adhika Jyeṣṭha at `months[2]`'s midpoint
    and Adhika Āṣāḍha at `months[3]`'s, where the record names Adhika Jyeṣṭha, then Jyeṣṭha (I2). So the day
    pañcāṅga and the year record can name one lunation differently.

  Make the two predicates agree on one float test, for example by deciding the root finder's `g ≥ 0` with the index
  rule's comparison, so that an element's index at an instant and the crossings found around it cannot contradict
  each other. Once they agree, PA3's guard on `s[0]` and I3's exception can go. For `amantaMonth`, make the month of
  every instant of a lunation the same: for example, anchor its new-moon searches so that one new moon is found as
  one float whatever the query instant, or decide `r` at a new moon in a way that does not depend on the lattice its
  root lands on. Once that holds, I2's condition can go. No named mode reaches either case in 1800–2398 (the nearest
  pair is 30.45 s, §4.6).
- **R11, to the owner of `docs/plan/INSTRUMENTS-PORT.md`. Landed (Port-C fix 2, 2026-12-12, found applied in
  §3.2's S15 row and in S15's "Phase" line, §6.7).** The S15 row (§3.2, "2A-3; Year after
  IR-PA3") and S15's phase line ("Year scope after IR-PA3 (2A-4)"): make R9 and R4's `kshayaFollows` rewording
  (panchanga §12.2 and the `MasaInfo.kshayaFollows` doc comment) an entry condition of the Year scope, beside IR-PA3.
  Without them the Year scope's kṣaya label has two readings in its own sources (R9). R9 and R4's rewording have both
  landed (R4), so S15's second entry condition (INSTRUMENTS-PORT §6.7, the "Phase" line) is met.
- **R12, to the lead (with IR-SKY's ruling R17). Answered by SCOPE ruling C1 (2026-12-12).** R17 (IR-SKY §3.10,
  §10) decided whether a true-star ayanāṃśa includes the Sun's light deflection of its reference star, and R12 asked
  that its scope name PA3's calendar-basis Sun series, which under `TRUE_PUSHYA` and `TRUE_REVATI` exceeded
  `maxErrorDeg` within 2 d of the passage and broke I8 at `TRUE_REVATI`'s Meṣa saṃkrānti and margins (§2.5). C1 chose
  option (a), one value everywhere and in every scan, which covers this series: under C1 the pinned cases of §7 became
  bounds, §2.5's exception and I8's went, and `sun` is accepted under every calendar ayanāṃśa.
- **R13, to C1's oracle twin (SCOPE ruling C1's owner list names `_sid_lon`, and ruling C56 gives it this edit and
  `unknown_time.py`'s four mode resets; ruling C34 orders it before §6's `TRUE_REVATI` and `TRUE_CITRA` patches);
  informative to IR-PA3-oracle. Landed (Port-C green wave 3, 2026-12-13, found applied, with panchanga.py's lines as
  they stood that day: `oracle/py/panchanga.py` imports `astro` (:35), `_init_ephemeris` calls
  `astro.set_sid_mode(*_SID[0])` (:70), `_sid_lon` calls `astro.calc_ut(jd_ut, body, FLAGS_SID)` (:216) and
  `topo_sun_moon` calls `astro.calc_ut(jd_ut, body, FLAGS_TOPO)` (:545), and no `swe.calc_ut` or `swe.set_sid_mode`
  call is left in the file; `oracle/py/unknown_time.py`'s four mode resets, in `ChartSky.body`,
  `time_upagraha_keys`, `yoga_window`'s `lagna_at` and `StateWalk.houses`, call `astro.set_sid_mode(*…_sid)`. The
  sweep of §6's eleven patches gives 0 mismatches on 20 cases (§6 "Acceptance"), and the oracle's own helpers give
  the records "derived under C1" bit for bit (§0)).** The request as sent, with the line numbers of the files as they
  then stood (`unknown_time.py`'s mode resets named by function, since that file is still being edited): C1 asks for
  one value in both twins. The engine has it in `src/engine/ephemeris.ts`, which both `bodySeries` and `src/engine/panchanga.ts`
  read.
  - Landed (found at Port-C fix 4, 2026-12-12): `oracle/py/series.py` `position` (read by `transit_series`, hence by
    `calendar_year.py`'s `sun`) goes through `astro.calc_ut`, which is astro-core §2.2.1 (4) under the three modes
    (`oracle/py/astro.py` `calc_ut`: its branch for `SEFLG_SIDEREAL` under a star-anchored mode is the C1
    construction). The oracle's `sun` equals the engine's.
  - Left: `oracle/py/panchanga.py` `_sid_lon` (:209-215; read by `sun_moon`, `f_sun` and `f_elong`, hence by
    `calendar_year.py`'s roots) called `swe.calc_ut(jd_ut, body, FLAGS_SID)` with `SEFLG_SIDEREAL`. Apply
    astro-core §2.2.1 (4) there under `TRUE_CITRA`, `TRUE_REVATI` and `TRUE_PUSHYA`, or route it through
    `astro.calc_ut`. Under every other mode panchanga.py's own calls stay bit for bit (C1 (3)). The function also
    serves `panchanga_ext.py`, `panchanga_cycle.py`, `panchanga_periods.py` and `unknown_time.py`, whose owners judge
    what moves in their sections. The review measured one such section on 3 cases under `calendarAyanamsa`
    `TRUE_REVATI` (`$SCRATCH/advrev-pa3-green-r2-astro/py/stale_dump.py`, outputs `stale/compare-now.out` and
    `stale/compare-r13.out`): without the edit `panchanga-cycle-ext` differs too (`sunrises` `moon_lon` 4.832e-6°
    and `yoga_sum` 9.665e-6°, against 1e-6), and with it every `calendar-year-ext` and `panchanga*` leaf agrees, the
    largest difference 3.26e-8 d (`panchanga-ext.year.year_start_jd`).
  - The edit (C1-oracle's own text in its IR3 report, and the review's): `import astro` (astro imports only
    `dump_settings` and `sunwin`, so there is no cycle); :67 `swe.set_sid_mode(*_SID[0])` becomes
    `astro.set_sid_mode(*_SID[0])`, so that `astro.star_anchored()` sees the basis mode; :212
    `swe.calc_ut(jd_ut, body, FLAGS_SID)` becomes `astro.calc_ut(jd_ut, body, FLAGS_SID)`; :541
    `swe.calc_ut(jd_ut, body, FLAGS_TOPO)` becomes `astro.calc_ut(jd_ut, body, FLAGS_TOPO)`. Both calls return the
    same `(xx, retflag)`. Under every mode but the three, `astro.calc_ut` is SE's own call, so panchanga.py's results
    under those modes do not change. The :67 and :212 edits, with the import, make the twins agree; the :541 edit
    serves the topocentric path (`topo_sun_moon`), which the calendar basis never reads (§0: `C` is geocentric).
    Simulated in process with no repository file edited, by replacing `_init_ephemeris` (:67) and `_sid_lon` (:212)
    only: the review's `$SCRATCH/advrev-pa3-green-r1-astro/py/r13sim.py` on the `TRUE_PUSHYA`, `TRUE_REVATI` and
    `TRUE_CITRA` cases of a 6-case sweep (18 cases) and this lane's `$SCRATCH/irpa3-green-r1fix/py/r13sim.py` on
    those of a 3-case sweep (9 cases) both give compare.py "OK: no mismatches", every saṃkrānti equal to the last
    bit. Then the sweep at `--cases 20` must give 0 mismatches on every patch.
  - Lands with `oracle/py/unknown_time.py`'s mode resets. After the :67 edit, `astro.py`'s recorded mode
    (`_SID_MODE`, which `astro.star_anchored()` reads) follows panchanga.py's basis. `basis` restores only
    panchanga.py's `_SID[0]` on exit, so after a calendar-basis call under a true-star mode both SE's mode and
    `astro.py`'s record stay at that mode until the next set. A module that then sets SE's mode itself
    (`swe.set_sid_mode`) and reads through `astro.py` takes the C1 branch under a stale record: the tropical
    position less the chart mode's mean ayanāṃśa and its difference rate, where C1 (3) gives that mode (LAHIRI, for
    example) SE's own sidereal call. `unknown_time.py` did this in four places: `ChartSky.body` (then
    `astro.body_position`), `time_upagraha_keys` (then `astro.lagna`, through `jaimini.time_upagrahas_full`),
    `yoga_window`'s `lagna_at` (then `astro.lagna`) and `StateWalk.houses` (then `swe.houses_ex`; it now reads
    `astro.houses`). Measured (this lane's `$SCRATCH/irpa3-green-r2fix/py/stale_mode.py`, output
    `stale_mode.out`; the LAHIRI chart at JD 2460775.6 read before and after one calendar-basis `sun_moon` under
    `TRUE_REVATI`, R13's :67 and :212 edits simulated in process): reset by `swe.set_sid_mode`, the Sun's, Moon's,
    Mars's and Saturn's `speedLon` move by −6.821e-11 °/d and Saturn's `lon` by −5.7e-14° (the Lagna is equal at
    that instant), so the reads are no longer SE's own LAHIRI call; reset by `astro.set_sid_mode`, every read is
    bit-equal, as it is today with either reset. The review's 3-case `TRUE_REVATI` dump (`stale_dump.py` above)
    moved no `unknown-ext` leaf, so this is a broken guarantee, not a measured mismatch. The four calls therefore become
    `astro.set_sid_mode(…)` with the same arguments, in the same change as R13 or before it, so that no module under
    `oracle/py` reads through `astro.py` after setting SE's mode directly. C1-oracle made the four with R13 (SCOPE
    ruling C56; found on 2026-12-13, as the header gives them). The other direct sets under `oracle/py`, and the case
    generator's, read nothing through `astro.py` after them: `dashas.py`'s `_init_ephemeris` (dashas.py imports no
    oracle rule module) and `gen_cases.py`'s `generate`; `strength.py`'s `_init` now sets the mode through
    `astro.set_sid_mode` too.
  - The oracle's tests, found on 2026-12-13 (Port-C green wave 3 fix 1). Two set SE's mode directly and then read SE
    alone: `test_yogas.py`'s `test_vector_inputs` (`swe.set_sid_mode(modes[b["ayanamsa"]], 0, 0)`, then
    `swe.calc_ut`, `swe.houses_ex` and `swe.get_ayanamsa_ut`) and `test_panchanga_periods.py`'s `test_dump_section`
    (`swe.set_sid_mode(swe.SIDM_LAHIRI)`, then `swe.calc_ut`). Five set it directly and then read through `astro.py`,
    the pattern above: in `test_yogas.py`, `_ut_at` (whose `astro.lagna` is read before `sky.body`, and `sky.body`
    resets the record only on a cache miss) and `test_presence_over_window`'s sweep; in `test_unknown_time_items.py`,
    `_known` and `test_polar_lagna_walk`; each `swe.set_sid_mode(*…_sid)` and then `astro.lagna`; and in
    `test_unknown_time.py`, `test_time_upagraha_keys` (`swe.set_sid_mode(*a["sky"]._sid)`, then `astro.lagna` through
    `jaimini.time_upagrahas_full`). No chart in those three files uses a true-star mode, so a stale record changes a
    read only when it is a true-star mode left by an earlier call (a calendar basis, or a chart elsewhere in the same
    process); `astro.lagna` then takes the tropical Ascendant less the chart mode's ayanāṃśa in place of SE's sidereal
    call. Measured (`$SCRATCH/irpa3-w3r1/stale_lagna.py`, output `stale_lagna.out`; a LAHIRI Lagna at
    Chennai and at Tromsø on 400 instants in 1900–2100, SE's mode set by `swe.set_sid_mode` with the record left at
    `TRUE_REVATI`, against the same read after `astro.set_sid_mode`): 294 reads bit-equal, the largest difference
    3.75e-11°, far below what those tests compare (the Tromsø Lagna to 0.005°, the others through the rounded
    longitudes, signs and yogas they derive), so this too is a broken guarantee, not a measured mismatch.
    Each of the five sets the mode through `astro.set_sid_mode` with the same arguments instead, requested of
    IR-YO-oracle (`test_yogas.py`) and the unknown-time oracle lane (`test_unknown_time_items.py`,
    `test_unknown_time.py`). Found on 2026-12-14 (Port-C wave 4): the unknown-time oracle lane's three have landed
    (`_known`, `test_polar_lagna_walk` and `test_time_upagraha_keys` each call `astro.set_sid_mode(*…_sid)`), and
    `test_yogas.py`'s two (`_ut_at` and `test_presence_over_window`) still call `swe.set_sid_mode(*sky._sid)`, so the
    request stands with IR-YO-oracle. Found landed on 2026-12-18: `_ut_at` calls `astro.set_sid_mode(*sky._sid)`
    before its `astro.lagna`, and `test_presence_over_window`'s sweep calls it before each `astro.lagna`;
    `test_vector_inputs`, which reads SE alone, keeps `swe.set_sid_mode(modes[b["ayanamsa"]], 0, 0)`. Nothing of R13
    is open.
  - Owner. SCOPE ruling C1's owner list (`docs/plan/SCOPE.md`, C1, "`oracle/py/panchanga.py` `_sid_lon` (IR-PA3 R13)
    included: the C1 oracle twin routes each through astro.py") gave this edit to C1's oracle twin, and C1-oracle's
    IR3 report sent it on to the owner of `oracle/py/panchanga.py`. SCOPE ruling C56 (2026-12-13) settled it: C1's
    oracle twin owns the panchanga.py edit and `unknown_time.py`'s four mode resets, first in wave 3.
  - Before it, under these modes, the oracle's saṃkrāntis and margins were SE's deflected ones. Under `TRUE_REVATI`
    its Meṣa saṃkrānti was 25.1–27.6 s early in every year 1800–2398, and the 38 margins on the Meṣa boundary moved
    with it (`hours` up to 27.55 s, `arcmin` up to 0.0184′). Its record mixed C1's Sun series with these roots and
    broke its own I8: 2.969e-4° at `s[0]` under `TRUE_REVATI` and 9.09e-6° under `TRUE_PUSHYA`, against 1e-6. §6's
    `TRUE_REVATI` patch failed, and its `TRUE_CITRA` patch would on a case in 2077 (§2.5 "The twins").
  - By SCOPE ruling C34 the two patches stand in `oracle/variants/calendarYear.json` only with R13, and ruling C56
    keeps #p9 and #p10 with no nine-patch fallback (§6 "Variant file"). No tolerance was widened.
- **R14, to AC (owner of `docs/spec/astro-core.md` §2.2.1 "Size") and to the lead (SCOPE ruling C1's parenthesis).
  Landed (Port-C green fix 1, 2026-12-13, found applied: astro-core §2.2.1 "Size" gives the term against the days
  from the passage for each star in 2026 and its days over 0.01″, as below with the opposite sign, and its review
  log's entry "IR-PA3 R14, IR-GO R20" finds no pinned vector of AC or transits.md that relied on the old bound;
  SCOPE ruling C1's parenthesis gives the fall-off for δ Cnc and the day counts; §2.5 cites both).** The request as
  sent: AC's "At other times the difference is under 0.01″" and C1's "under 0.01″ at other times" gave the
  deflection term (SE's true-star ayanāṃśa minus C1's (1)) away from the passage, a figure AC had measured on
  1 January only. The term falls with the Sun's distance from the star and exceeds 0.01″ on about a quarter of each
  year. Measured with pyswisseph
  2.10.03 as `get_ayanamsa_ex_ut(t, SEFLG_SWIEPH)` minus the same with `SEFLG_NOGDEFL`, in 2026:
  - `TRUE_PUSHYA`, from the δ Cnc passage (JD 2461253.815): +0.0238″ at −20 d, +0.0480″ at −10 d, +0.2399″ at −2 d,
    and −0.2400″, −0.0479″ and −0.0238″ at +2, +10 and +20 d (`$SCRATCH/irpa3-c-fix3/c1derive.py`, output
    `c1derive.out`). From the term's peak (JD 2461253.719): ±0.0156″ at 30 d and ±0.0102″ at 45 d.
  - Over 0.01″ on 91.5 d of 2026 under `TRUE_PUSHYA`, 90.1 d under `TRUE_REVATI` and 89.3 d under `TRUE_CITRA`,
    whose term peaks at only −0.114″ (Spica passes about 2° from the Sun) and is still +0.0557″ 10 d before that
    peak (`$SCRATCH/irpa3-c-fix5/term.py`, output `term.out`, every 0.01 d).

  Replace "under 0.01″ at other times" with the size as a function of the distance from the passage, for example
  "0.24″ at 2 d, 0.048″ at 10 d, 0.024″ at 20 d and 0.010″ at 45 d; over 0.01″ on about 90 days of each year".
  Check whether any pinned true-star vector away from the passage (AC, transits, IR-GO, IR-SKY) relied on the old
  bound. For PA3 the size decides how far the twins' roots can differ while one side lacks C1 (§2.5): a root 20 d
  from the δ Cnc passage moves 0.58 s, and `TRUE_PUSHYA`'s Siṃha saṃkrānti, the nearest, 0.82 s. Text only; no
  oracle request.
- **R15, to AC (owner of `src/engine/ephemeris.ts`); informative to the lead (bench). Landed (Port-C green fix 1,
  2026-12-13, found applied: astro-core §2.2.1 "Cost" and its review log's entry "IR-PA3 R15, IR-GO R21"; in
  `src/engine/ephemeris.ts` `siderealLongitude` reads `starMeanAyanamsaAt` alone, and the memo by instant
  (`starAyanamsaMemo`) forms the rate only when a full position asks for it (`starAyanamsaAt`). §8 counts a
  record's calls after it: 2 584 under `TRUE_PUSHYA` in 2026, 1 158 of them for the Sun series).** The request as
  sent: `siderealLongitude`, documented as the "fast path for root finders", calls `siderealPosition`. Under the
  three true-star modes that calls
  `starAyanamsaAt(t)`, which forms M(t) and the rate Ṁ from M(t − h) and M(t + h) (astro-core §2.2.1 (2)–(3)): three
  `get_ayanamsa_ex_ut` calls at each new instant. `siderealLongitude` discards the rate. A PA3 record evaluates λS
  at about 1 050 Sun-only instants and E at about 900 Sun–Moon instants (§8; the Sun and Moon at one instant share
  the memo), so under these modes it makes about 5 850 `get_ayanamsa_ex_ut` calls beside its 2 850 `calc_ut` calls.
  About 3 100 of them serve only the rate: the Sun series' 386 samples are the only evaluations that read it. §8
  gives the measured cost. On the longitude-only path compute M(t) alone and skip Ṁ; the memo can still hold the
  rate when a full position asks for it. No value changes (a longitude never reads Ṁ), so no vector moves and the
  LAHIRI path stays bit for bit. No oracle request.
