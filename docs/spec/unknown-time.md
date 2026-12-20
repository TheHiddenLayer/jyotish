# Spec: Unknown birth time (`timeKnown: false`) and the duties of `chart.ts`

Added 2026-12-07 (plan package E15; plan-fixes E15; NORTH-STAR §2.17 "Unknown-time mode", CAN-060, UX-011, INV-057,
ORC-DS8; decisions D14, D22, D24, D36). Rule ids UT-1 … UT-13 are referenced by the tests and by the external
vectors in `test/fixtures/external/E15.json` (ids `E15-V01` …).

What this spec covers:
- a chart whose birth **date** is known and whose birth **time** is not (`ChartInput.timeKnown === false`);
- the duties of `src/engine/chart.ts` that are not astrological rules: the resolution order, the gating of the
  birth-time sensitivity pass, and warning de-duplication.

What it does not cover:
- Partial dates (month or year only): NS §2.17 gives them `unavailable: 'too-many-segments'`. `ChartInput` has no
  partial date, so the rule is deferred.
- Time windows (NS `time.window`, the asymmetric uncertainty presets). `ChartInput` has neither.

---

## 0. Sources, notation, conventions

### 0.1 Citation keys

| Key | Source |
|---|---|
| DRIK-DP | Drik Panchang day panchang, `https://www.drikpanchang.com/panchang/day-panchang.html?geoname-id=<id>&date=DD/MM/YYYY`. Geoname 1261481 is New Delhi (28°38′08″ N, 77°13′28″ E, Asia/Kolkata), as printed on the page. Geoname 5128581 is New York City. Read 2026-12-07. Times are whole minutes; "upto … , <date>" means the element ends on that later date. |
| DRIK-VT | Drik Panchang "Vedic Time – Ishtakala", `https://www.drikpanchang.com/utilities/vedic-time/vedic-time-ishtakala.html` (New Delhi, 2026-12-07; sunrise printed with seconds). Already cited by astro-core §4.1.1. |
| JPL-H | JPL Horizons API (`https://ssd.jpl.nasa.gov/api/horizons.api`), DE441, Moon (301), geocentric (500@399), observer quantity 31: apparent ecliptic-of-date longitude. |
| JPL-HZ | JPL Horizons API, the Sun (10) from a geodetic site (`coord@399`), quantity 4 (azimuth, elevation), `APPARENT='AIRLESS'`, 1-minute steps: the instant the elevation of the Sun's centre crosses 0, interpolated linearly. That is the `hinduGeometric` sunrise (astro-core §6.1) seen topocentrically. SE's event, which the engine uses, is geocentric. The solar parallax (8.8″) moves the crossing by the time the Sun takes to climb 8.8″: about 1 s for an ordinary rise (Belfast 1870: 1.3 s), but a minute or more for a grazing polar one (Vorkuta 2020-07-07: about 27 s; Norilsk 2031-05-23: about 93 s, Horizons 18:08:42.7Z against the geocentric 18:07:09.9Z). So E15-V17/V18 (Vorkuta) allow 60 s, and E15-V19 (Norilsk) uses the geocentric crossing that E5 derived from the Horizons rows (E5-VD-15, tolerance 10 s), not the topocentric instant. The Vorkuta and Norilsk instants are astro-core's E5-VD-12, -13 and -15 (queried by E5); the Belfast 1870 one was queried for E15-V20 on 2026-12-07, and the 118° E, 10° N one of 1844-12-30 for E15-V25 (about 0.7 s of parallax). Changed 2026-12-07 (E15 fix round 1): this row said "1–30 s", which understates the grazing cases. |
| TZDB | The IANA time zone database, `https://raw.githubusercontent.com/eggert/tz/main/{asia,northamerica,australasia}`, read 2026-12-07. |
| TAD | timeanddate.com: Tromsø sun tables for November and December 2026 (astro-core §4.1.1; upper limb, refracted, whole minutes), and `https://www.timeanddate.com/time/change/usa/new-york?year=2025` for the New York 2025 clock changes. |
| IERS-C52 | IERS Bulletin C 52 (Observatoire de Paris, 2016-07-06), `https://hpiers.obspm.fr/iers/bul/bulc/bulletinc.52`: a positive leap second 2016-12-31 23:59:60 UTC; UTC−TAI −36 s before, −37 s from 2017-01-01. |
| ASTRO-FAQ | Astrodienst FAQ, `https://www.astro.com/cgi/xa.cgi/faq/fq_de_time_e.htm`: "This automatically assumes a hypothetical time of 12.00 h (noon)." |
| TAP-270 | The Astrology Podcast, episode 270, "How to Read a Natal Chart With No Birth Time" (2020-09-08), show notes: noon chart preferred, "Some people use a Sunrise chart". |
| dashas, panchanga, astro-core, vargas, jaimini-misc, functional, yogas | The repository specs. Every rule this spec uses from them is cited by section; none is restated with different numbers. |

### 0.2 Notation

- All instants are JD UT (IEEE double, days). `U0`, `U1` are the ends of the window (UT-3). `W` is the working
  moment (UT-4). `D` is the civil birth date.
- **Chart longitude function** `λ_P(t)`: the sidereal longitude of graha `P` that `bodies.P.lon` would hold for a
  chart computed at `t` with the chart's settings. That means the same ayanamsa and node type, and topocentric
  when `core.positions.topocentric` is on. `v_P(t)` is the matching `bodies.P.speedLon`.
- **chartGeo** and **calendar** basis are the settings variants of panchanga §2.5.1 (`G`, `C`).
- `norm360(x)` is in `[0, 360)`; `wrap180(x)` is panchanga §9.1's, in `[−180, 180)`.
- **transitionAfter** is panchanga §9.1. It returns the first instant at which the new element holds, refined
  to 10 ms, with STEP 0.25 d for Moon functions.
- **Exact-first rule** (panchanga §2.2; vargas §1.3; astro-core): a value exactly on a boundary belongs to the
  **later** element or part.
- Index expressions are panchanga §8's, with the §2.2 clamps:
  - sign: `floor(λ/30)`;
  - nakṣatra: `floor(λ·3/40)`;
  - pada: `floor(λ·3/10) mod 4 + 1`.
- Every interval is half-open, `[start, end)`. A change at an instant `τ` changes a fact on the window iff
  `U0 < τ < U1`.

### 0.3 Settings read

There is no new key. The spec reads these existing keys:
- `core.time.unknownAnchor`: `localNoon` (default) or `sunrise` (D14).
- `core.time.lmtPolicy`, `core.time.jdConversion`, `core.time.indiaHistoricalWarning`,
  `core.time.historicalZoneWarning`.
- `core.sunrise.*`.
- The `dasha.*`, `vimshottari.*`, `yogini.*` and `ashtottari.*` keys of dashas §0.
- The keys each cited module reads.

`core.time.ambiguityResolution` is **not** read (UT-2).

---

## 1. Input (UT-1)

| Input | Rule |
|---|---|
| `timeKnown` absent or `true` | Known time. Nothing in this spec applies, and `ChartResult` has neither `indeterminate` nor `unknownTime` (UT-10.4). |
| `timeKnown` present but not a boolean | `TimeError('INVALID_INPUT', 'input.timeKnown must be true, false or absent (got <JSON of the value>)')`. Checked in `chart.ts` `checkInput`, before any resolution. |
| `timeKnown === false`, `timeMode: 'ishtakala'` | `resolveUnknownTime` returns `null`. `resolveTimeInput` (E4c) then refuses the input under astro-core §4.1.1 IK-7 step 6, with `INVALID_INPUT` "an iṣṭakāla is a known birth time (timeKnown: false cannot be used with timeMode "ishtakala")". There is one source of that rule and its message. |
| `timeKnown === false`, `timeMode` `zone`, `fixedOffset` or `lmt` | This spec applies. |

Read for an unknown time:
- `D` = (`dateTime.year`, `dateTime.month`, `dateTime.day`). It must be a real Gregorian date within
  `CIVIL_DATE_MIN … CIVIL_DATE_MAX` (astro-core §1.3; `DATE_OUT_OF_RANGE` with the §1.3 message).
- `place`, validated as `resolveTime` validates it.
- `timeMode`, and `fixedOffsetMinutes` (for `fixedOffset`).

Validated, then ignored:
- `dateTime.hour`, `.minute` and `.second` must pass the same checks as for a known time (astro-core §4.1;
  `INVALID_INPUT` with `resolveTime`'s messages). They are otherwise ignored. The intake (S7) stores `12:00:00`.

Ignored:
- `offsetChoice`: no clock reading is entered, so there is nothing to choose.
- `pinnedResolution`: it pins one offset, but the window may span two (UT-3).
- `timeAccuracyMin`: the sensitivity pass is off (UT-10.2).

---

## 2. Clock operators (UT-2)

`R(X)` is `resolveTime` (astro-core §4) applied to the input with `dateTime := X`, without `offsetChoice` and
`pinnedResolution` (UT-1), and with `core.time.ambiguityResolution := 'ask'`, so an ambiguous or nonexistent reading
is reported, never resolved. (`R(X, 'earlier')`, the same with `'earlier'`, is used only to build the record `N` of
UT-4.2, whose instant it must equal.) The
mode, the zone, `lmtPolicy` and `jdConversion` are the chart's. `fixedOffset` and `lmt` always give `status: 'ok'`.
`R(X).candidates` are sorted earlier instant first (astro-core §4.2).

The astro-core §1.3 civil-date range check applies to `D` only. The internal resolution of `D+1 00:00:00` is exempt:
for `D = CIVIL_DATE_MAX` it lies inside the §1.3 margins. `R` therefore calls `resolveDerivedClockTime` (E4b, §16),
which is `resolveTime` without that check.

**The chart clock `f`** (UTC ms → offset minutes east), the clock that `R` reads:
- `zone`: `effectiveOffsetFn(zone, λ, lmtPolicy, φ)` (astro-core §4.4 LM-5, Review log 9). The birthplace latitude
  `φ` places the LM-10 territories exactly as `resolveTime` does (astro-core §4.4 LM-10): an Irish birthplace under
  Europe/London before 1880-08-02 keeps its own mean time, not GMT (vector E4b-LM10-10; E15-V20), and from
  1880-08-02 to 1916-10-01 reads Dublin time, the territory's legal clock (owner ruling 3, 2026-12-08; astro-core §4.4
  LM-10 "Applied legal time"; E4b-R3-01: Belfast 1900, `UTC−00:25:21`, `offsetSource: 'territoryLegal'`), under either
  `lmtPolicy`; likewise German time in Alsace-Moselle from 1893-04-01 to 1918-11-11T11:00Z.
- `fixedOffset`: `fixedOffsetMinutes`. `lmt`: `4·λ`.

Every offset this spec reads off the clock outside `R` (UT-2 `lastExitOf`, the UT-4.2 sunrise record, the UT-9
clock readings) is `f` at that instant, so it always agrees with `R`.
- Changed 2026-12-07 (E15 integration with E4b fix round 2): `f` was called without `φ`, so inside a territory it
  read the zone's own line while `R` read the territory's. Example: Belfast 1870-06-01 with the `sunrise` anchor
  gave a record on GMT (`UTC+0:00`, `offsetSource: 'iana'`) while the window and the noon record were on Belfast
  mean time (`UTC−0:23:42`); E15-V20 pins the corrected record.

**`firstInstantAtOrAfter(X)`**: the first instant at which the clock reads `X`, or the first reading after `X` if
`X` was skipped. It returns `(jd, kind)`.

| `R(X).status` | Result | `kind` |
|---|---|---|
| `ok` | `R(X).jdUt` | `single` |
| `ambiguous` | `R(X).candidates[0].jdUt` (the earlier instant) | `firstOfTwo` |
| `nonexistent` | `Y = R(B)` with `B = R(X).gap.wallAfter`, the first reading after the jump, whose instant is the transition. If `Y` is itself `nonexistent` **in the same gap** (same `transitionUtcIso`), `B := B + 1 s` and `Y = R(B)` again (see below). The result is `Y.jdUt` if `Y` is `ok`, else `Y.candidates[0].jdUt` (and the record `N` of UT-4.2 is `R(B)` under `ambiguityResolution: 'earlier'`). `Y` nonexistent in another gap, or still nonexistent after the one-second step, is an `INTERNAL` error. | `afterGap` |

**The one-second step.** `gap.wallAfter` is the reading at the transition **truncated** to the whole second
(astro-core §4.2). When the new offset is a whole number of seconds, that reading occurs exactly at the transition.
When it is not (a birthplace mean time, astro-core §4.4 LM-4), the truncated reading lies a fraction of a second
before the transition and is itself skipped. Example: America/Santiago 1916-07-01 at λ = −70.28062° under the
default `lmtPolicy: 'birthplaceLongitude'`. TZDB has −5:00 until 1916-07-01 00:00, then Santiago Mean Time, which
this policy replaces with 4λ = −281.1225 min (−4:41:07.35). The reading at the 05:00:00Z transition is 00:18:52.65,
so `wallAfter = 00:18:52` is skipped. The first whole-second reading after the jump is `00:18:53`, 0.35 s after the
transition. That reading is the `B` the UT-9 sentence names. (Unit test in `test/unknown-time/duties.test.ts`.)

**`lastExitOf(X)`**, used only with `X = D+1 00:00:00`: the end of the last stretch of instants at which the clock
reads date `D`.

| `R(X).status` | Result |
|---|---|
| `ok` | `R(X).jdUt` |
| `nonexistent` | `firstInstantAtOrAfter(X).jd`: the clock jumped from date `D` (or from `X`'s own date) over `X`, and the jump instant ends date `D`. After the one-second step this is the first whole-second reading after the jump, a fraction of a second after it; `U1` of `D` is then still `U0` of `D+1`, and the window of `D` holds that fraction of a second of `D+1` readings (covering). The day's length (UT-9 `windowSeconds`) is measured to the jump instant itself, not to this `U1` (changed 2026-12-08). |
| `ambiguous` (`c1 < c2`) | `c2.jdUt` if `offsetAt(utcMs(c2) − 1) = c2.offsetMinutes`, else `c1.jdUt`. Here `offsetAt` is the chart clock `f` of UT-4.2 (in `zone` mode `effectiveOffsetFn(zone, λ, lmtPolicy, φ)`, astro-core §4.4) and `utcMs(c) = Date.parse(c.utcIso)`. In words: if the clock read date `D` just before the second `X`, date `D` ends there. If the fold begins exactly at the first `X`, date `D` ends at the first `X`. |

---

## 3. The window (UT-3)

```
U0 = firstInstantAtOrAfter(D 00:00:00).jd
U1 = lastExitOf(D+1 00:00:00)
if U1 <= U0:  TimeError('INVALID_INPUT', 'The date <YYYY-MM-DD> did not occur at this place: the clocks skipped it')
window = [U0, U1)
```

- **Meaning.** `[U0, U1)` is the smallest interval that contains every instant at which the birthplace clock read
  date `D`. That is the whole of what "born on `D`, time unknown" tells us.
- **Covering, not tiling.** In a fold that crosses midnight, the windows of `D` and `D+1` overlap. America/St_Johns
  1990-10-28 is an example (E15-V10). The overlap holds the instants whose reading can be either date. A tiling
  rule that gave each instant one date would cut off clock readings that really were date `D`. The user knows only
  the printed date, so covering is the faithful choice.
- **Length.** `L = U1 − U0`.
  - 1 d in `fixedOffset` and `lmt` modes, and for zones without a change that day.
  - 23 h or 25 h on ordinary DST days (E15-V06, V07, V08, V09).
  - 22 h and 26 h on the St John's double-daylight days of 1988 (E15-V11). A larger jump that keeps the date
    sequence gives a shorter day, for example, under `lmtPolicy: 'zoneLmt'` (tzdata's offsets, the same in ICU and in
    Python's zoneinfo): Antarctica/Macquarie 14 h (1899-11-01, 1948-03-25), Antarctica/Casey 16 h (1969-01-01),
    Antarctica/Mawson 18 h (1954-02-13), America/Danmarkshavn 21 h (1996-01-01) and Asia/Ust-Nera 21 h (1981-04-01).
    Under the default `birthplaceLongitude` the clock reads the birthplace mean time 4λ until a zone's first `-00`
    line ends (astro-core §4.4 LM-3 step 4, LM-5), so the length of the day it ends depends on the birthplace. At the
    zone.tab coordinates Macquarie 1899-11-01 is 24.60 h, Casey 1969-01-01 23.37 h and Mawson 1954-02-13 22.19 h.
    The other days named are the same under both policies (IR-AV §6.3 item 2, measured with `computeChart`). The
    date-line slivers of UT-4.1 are shorter still: 712 s (E15-V25), 139 s (E15-V26) and 2 s (E15-V28).
  - LMT-to-standard days differ from 24 h by the jump from the LMT to the zone's next offset. That is minutes or
    seconds where the LMT is near the next offset (E15-V13). Under the default `birthplaceLongitude` the LMT is the
    birthplace mean time 4λ, so far from the zone's meridian the jump is hours: Antarctica/South_Pole
    (Pacific/Auckland) on 1868-11-01 is 12.50 h at lon 0, and 24.15 h under `zoneLmt` (IR-AV §6.3 item 2).
  - **The days at a per-birthplace `From`** (astro-core §4.4 LM-10, ruling R8): the territory's legal time begins at
    00:00 of the birthplace's mean time, so the eve runs from 00:00 to 00:00 of that mean time, exactly 24 h, and the
    jump skips `D+1 00:00:00` to a fractional reading (Strasbourg 1893-04-01 00:29:01.07, Derry 1880-08-02
    00:03:53.24). `U1` of the eve is the first whole-second reading after the jump (UT-2), up to 1 s after it; UT-9
    measures the length to the jump (E15-V30, V32, V34: 86 400 s). The first day is measured from the jump (E15-V31:
    84 659 s; V33: 86 167 s).
  - **A repeated date** (a date-line move that turns the clocks back a whole day): the clock reads the date `D`
    twice, a day apart, so the covering window spans both, about 48 h. Example: Pacific/Apia 1892-07-04, when Samoa
    went from +12:33:04 to −11:26:56 at 1892-07-05 00:00 (TZDB; these are the offsets under `lmtPolicy: 'zoneLmt'`;
    under the default `birthplaceLongitude` both are replaced by the birthplace mean time 4λ, ± 24 h). Noon occurred twice, so `noonResolution = 'firstOfTwo'` with the first noon (UT-4), and
    the UT-9 sentences report both offsets and the window length. UT-5's counts are larger on such a day (UT-5
    Counts). Unit test in `test/unknown-time/duties.test.ts`; the T2 sweep met one such case in 30 000.
- **A skipped day**, such as Pacific/Apia 2011-12-30, gives `U1 = U0`, which is refused (E15-V12).
- **A leap second is not a clock change.** The window is measured on the clock's own timeline (POSIX UTC
  milliseconds, `reading − offset`), on which every UTC day has 86 400 s. A UTC leap second inside `[U0, U1)`
  makes the JD UT window about 1 s longer (UT1 runs on through it), but no clock was changed, so `windowSeconds`
  (UT-9) does not count it and the "lasted" sentence is not printed. Example: New Delhi 2017-01-01 holds the leap
  second 2016-12-31T23:59:60Z (05:29:60 IST; IERS-C52); `windowSeconds` is 86 400 in `zone`, `fixedOffset` and
  `lmt` mode, and `(U1 − U0)·86400` is 86 401 s (E15-V23). The leap second is not mentioned in the warning: it does
  not move any reading of the birth clock, and every fact is computed on the JD UT window, which includes it.

---

## 4. Working moment (UT-4)

### 4.1 Rule

```
(Wn, noonKind) = firstInstantAtOrAfter(D 12:00:00)
if not (U0 <= Wn < U1):
    TimeError('INVALID_INPUT', 'The date <YYYY-MM-DD> did not reach noon at this place: the clocks went from <A> straight to <B>, so it has no working moment for an unknown birth time')
    // One gap covers both 12:00 of D and 00:00 of D+1: the clock left the date before its noon. J is that gap's
    // transition (the first instant of its new offset, astro-core §4.3); <A> and <B> are the readings of f at J − 1 ms
    // and at J, printed YYYY-MM-DD HH:MM:SS by astro-core §4.1.1 IK-8's echo rule (seconds truncated), as IK-7 step 7.
anchor = settings.core.time.unknownAnchor
if anchor == 'localNoon':
    W = Wn; anchorUsed = 'localNoon'; fallback = null
else:  // 'sunrise'
    c   = N.offsetMinutes                                  // the offset at Wn: the clock that read D's noon (UT-4.2 N)
    k   = dateLineShift(c, λ)                              // astro-core §6.2 Review log 10, as IK-3
    geo = {lat: φ, lon: λ, elevation: elevation ?? 0, dateLineShift: k}   // astro-core §4.1 PL-3: null is 0 m
    S   = sunriseOnCivilDate(D, geo, settings)             // astro-core §6.4.1
    if S is NONE:              W = Wn; anchorUsed = 'localNoon'; fallback = 'noSunrise'
                               cs  = clockDaySunrise(D, {start: U0, end: U1}, geo, settings).clockSunrise
    elif not (U0 <= S < U1):   W = Wn; anchorUsed = 'localNoon'; fallback = 'sunriseOutsideDay'
    else:                      W = S;  anchorUsed = 'sunrise';   fallback = null
```

- Invariant: `U0 ≤ W < U1`.
- **`c`, the clock of the sunrise search,** is the offset at `Wn`, the instant of the record `N` (UT-4.2): the noon's
  for `single`, the first noon's (`candidates[0]`) for `firstOfTwo`, that of the first reading after the jump for
  `afterGap`. In `fixedOffset` and `lmt` mode it is `fixedOffsetMinutes` and 4λ.
  - On a date whose noon the clock reads once, `k` is the one that astro-core's `civilNoonOffset(D)` gives, the `c` of
    `dayPanchanga(D)` and of IK-3, so `S` is the sunrise the day Pañcāṅga shows for `D`. Sweep (E15 fix round 4,
    COMPUTED, TypeScript engine, `unknownDay` against `civilNoonOffset`): every zone of zone.tab at its zone.tab
    coordinates, the dates from two days before to three days after each of the 919 clock changes of 90 min or more
    in 1800–2399 that the system `zdump` lists (the change dated on the clock before it), under both `lmtPolicy`
    values. All 10 982 (date, policy) pairs with one noon have the same `k`; 20 are refused as skipped dates, and 26
    have two noons (below).
  - **A repeated date** (UT-3) has two noons on clocks a day apart. `c` is the first noon's, as the `localNoon` anchor
    uses the first noon (`firstOfTwo`, UT-2), so `S` is the sunrise of the date's first occurrence and UT-9 says so
    (sentence 2). astro-core §4.4 LM-5 `civilNoonOffset(D)` takes the first reading of a noon read twice too, so on
    a repeated date the day Pañcāṅga of `D` shows the same sunrise as this anchor; the iṣṭakāla refuses such a date
    (astro-core §4.1.1 IK-7, "occurred twice").
  - Changed 2026-12-07 (E4b fix round 5, Request E4b of §16): `civilNoonOffset(D)`, then defined only as "the civil
    offset at local noon", returned the second clock on 11 of the 12 repeated dates of IK-7's sweep (the seven Alaskan
    zones on 1867-10-19, Pacific/Apia, Pago_Pago and Midway on 1892-07-04 and Pacific/Rarotonga on 1899-12-25, under
    both policies) and the first only at Pacific/Kwajalein 1969-09-30. On those 11 dates the day Pañcāṅga of `D` and
    this anchor showed different sunrises, a day apart. (Pacific/Kanton 1937-08-30, a 12-hour setback from "-00" to
    −12:00, has two noons with `k = 0` and was already on the first.)
    Example (E15-V27, JPL-HZ): Pacific/Apia 1892-07-04 (13.83333° S, 171.76667° W). The sunrise of the first
    occurrence is 1892-07-03T17:55:02.9Z, 06:27:58 on the first 1892-07-04 under the default `birthplaceLongitude`
    (UTC+12:32:56) and 06:28:06 under `zoneLmt` (UTC+12:33:04); that of the second is a day later, 1892-07-04T17:55:07Z.
  - Changed 2026-12-07 (E15 fix round 4): in `zone` mode `c` was `civilNoonOffset(D)`. On Apia 1892-07-04 that is the
    second clock, so the TypeScript engine took the second occurrence's sunrise, under both LMT policies, while the
    oracle took the first (§15 item 12).
- **A window without noon** is a date that a date-line change skipped, all but a few seconds or minutes near the
  zone's mean-time meridian. Under the default `lmtPolicy`, at a birthplace far west of that meridian, the part kept
  is hours long, up to 12 h (Asia/Manila 1844-12-31 at lon 0: 8.06 h; IR-AV §6.3 item 2). tzdata's
  date-line changes jump at midnight and skip the whole date (UT-3), but the default `lmtPolicy:
  'birthplaceLongitude'` replaces the LMT offsets by the birthplace mean time and keeps the TZDB transition instant
  (astro-core §4.4 LM-4), which can leave a sliver of the date around the jump. Asia/Manila 1844-12-31 (TZDB:
  −15:56:08 LMT until 1844-12-31 00:00, then +8:03:52; the proclamation of 1844-08-16 made 1844-12-30 be followed by
  1845-01-01; E15-V24):
  - At Manila (λ 120.9822°, 4λ = 483.9288 min) the clock reads 1844-12-31 00:00:00 … 00:00:03.7 and then 1845-01-01
    00:00:03.7. The 3.7 s have no noon, so no working moment: refused with `The date 1844-12-31 did not reach noon at
    this place: the clocks went from 1844-12-31 00:00:03 straight to 1845-01-01 00:00:03, so it has no working moment
    for an unknown birth time`. The same holds for any birthplace east of the zone's mean-time meridian, 120°58′ E
    (Davao, 7.07306 N 125.61278 E: 18 min 35 s of the date, `… from 1844-12-31 00:18:35 straight to 1845-01-01
    00:18:35 …`; E15-V24). A known clock time in the sliver still resolves (astro-core §4.3: Davao 1844-12-31 00:10 is
    1844-12-31T15:47:32.933Z), because the clock did read it.
  - West of it the sliver is at the end of the date, after the jump, and the noon resolves there (`afterGap`): at
    118° E the clock reads 1844-12-30 23:48:08 at the transition, then 1844-12-31 23:48:08, and the window is those
    11 min 52 s (Vigan: 139 s, E4c-P25); the farther west, the longer: 8:03:52 − 4λ, so 8.06 h at lon 0 and 11.93 h
    at lon −58°. West of −59.03° the clock leaves the date before its noon, and the date is refused as above; the next
    date, 1845-01-01, then starts at the jump and keeps its noon, and lasts 8:03:52 − 4λ: 12.06 h at lon −60°,
    13.73 h at lon −85° and 20.06 h at lon −179.9° (IR-AV §6.3 item 2, measured with `computeChart`; the first two
    asserted in `test/unknown-time/av6.test.ts`). East of −59.03° 1844-12-31 gives a chart, because the birthplace
    clock did read it: a known time in it resolves (astro-core §4.3), and E4c-P25 enters such a birth by iṣṭakāla
    from the Vedic day of 1844-12-30. The working moment is the first reading after the jump, 23:48:08 at 118° E, and the UT-9 message
    does not call it noon (E15-V25; Vigan, with the UT-2 one-second step, E15-V26).
  - Under `zoneLmt` the date has no instant at all (UT-3); 1844-12-30 and 1845-01-01 are 24 h days. Under
    `birthplaceLongitude` 1845-01-01 at Manila starts at the first whole-second reading after the jump, 00:00:04,
    and lasts 24 h − 4 s (UT-9 sentence 4). Whether LM-4 should keep the transition instant at a date-line change is
    astro-core's question (Request to E4b, §16).
  - Changed 2026-12-07 (E15 fix round 1): the rule said "Noon did not occur at this place on <D>", with a note that
    no tzdata day reaches it; Manila 1844-12-31 under the default policy does. The message is now UT-3's, which says
    what the user needs to know (the date was skipped there).
  - Changed 2026-12-07 (E15 fix round 5): UT-3's message, "The date <D> did not occur at this place: the clocks
    skipped it", is false for these dates: the birthplace clock did read them (3.7 s at Manila, 18 min 35 s at Davao),
    and a known clock time in them gives a chart. The refusal now names what is missing, the noon, and the jump, in
    IK-7 step 7's words. Under `zoneLmt` no instant reads 1844-12-31, so UT-3 refuses it with its own message.
- **Why noon is the default.** ASTRO-FAQ uses a hypothetical 12.00 h for an unknown time, and TAP-270 prefers a
  noon chart. Noon is at most about 12 h from any birth on the day, which bounds the Moon's error at about half
  a day's motion. TAP-270 says some astrologers use a sunrise chart instead, which `sunrise` provides (D14). Both
  sources are Western; no Jyotiṣa source found prescribes either (§15 item 1), so the default is this app's
  convention, not a Jyotiṣa rule, and the settings catalogue marks it disputed (§16, S8).
  - Changed 2026-12-07 (E15 fix round 3): this paragraph called the sunrise chart "a minority practice" on the
    strength of TAP-270 alone.
- `sunrise` uses the same sunrise as the day Pañcāṅga and the iṣṭakāla (astro-core §6.4.1, §4.1.1 IK-3), except on a
  repeated date (`c` above). `core.sunrise.definition` therefore moves `W` visibly, and the warning names it (UT-9).
- **A NONE `S` is not always "the Sun does not rise"** (astro-core §6.4.1 "two frames", consumer duty). `S` is the
  sunrise of the Vedic day named for `D`, dated by local mean time. The Sun can still rise while the clock reads `D`:
  - kind (a) `startsNextDay`: the sunrise begins the Vedic day of `D+1` (a clock behind local mean time; Vorkuta on
    Moscow time, 2020-07-07, E15-V17);
  - kind (b) `beforeLocalMeanMidnight`: the sunrise begins the Vedic day of `D` but falls before local mean midnight,
    which the PF bound `r ≥ jd0` rejects (Norilsk on Krasnoyarsk time, 2031-05-24, E15-V19).

  `cs` is that sunrise and its kind, or NONE when the Sun does not rise while the clock reads `D`. It is read from
  E5's flag through `clockDaySunrise` (astro-core §4.1.1 IK-6, E4c), which asks `civilDaySunrise` (§6.4.1 "The flag")
  about the clock day `[U0, U1)` also when its length is not 0.9 … 1.1 d. In terms of the windows of astro-core §6.4:
  with `n`, `jd0` the window and local mean midnight of `D` (with `k`), `cs` is `R(n)` with kind (b) if
  `R(n) ≠ NONE`, `R(n) < jd0` and `U0 ≤ R(n) < U1`; else `R(n+1)` with kind (a) if `U0 ≤ R(n+1) < U1`; else NONE.
  `cs` changes only the UT-9 sentence and data: `W` is still local noon, because the anchor is the sunrise of `D`'s
  own Vedic day, which `D` does not have (kind (a)) or which this app does not count for `D` (kind (b), the same
  convention as the day Pañcāṅga and the iṣṭakāla).
- A sunrise `S` outside `[U0, U1)` lies on another clock date (Vorkuta 2020-07-08: 23:04 MSK on 2020-07-07,
  E15-V18). The UT-9 sentence names its clock reading and date (the same consumer duty).

### 4.2 The resolution record (`ChartResult.time`, `TimeResolution`)

**`anchorUsed = 'localNoon'`.** Start from `N`, the `resolveTime` record whose instant is `Wn`:
- `R(D 12:00)` for `single`;
- `R(D 12:00)` under `ambiguityResolution: 'earlier'` for `firstOfTwo`. Its instant is `candidates[0]` bit for bit
  (checked; a mismatch is `INTERNAL`), and it carries that instant's own notes (LM-8 and the mean-time line) rather
  than the `TIME_AMBIGUOUS` record's;
- `R(B)` for `afterGap`, with `B` after the UT-2 one-second step if it applied, and under `'earlier'` if `B` is
  itself ambiguous.

Then apply these changes:
- `status: 'ok'`. `jdUt`, `jdTt`, `utcIso`, `offsetMinutes`, `deltaTSeconds` and `lmtEra` are those of the
  instant `Wn` (for `firstOfTwo`, from `candidates[0]`).
- `candidates` is as `R(D 12:00)` reported it (two entries for `firstOfTwo`).
- `gap` is `R(D 12:00).gap` (non-null only for `afterGap`).
- `offsetSource` takes the single-solution label of astro-core §4.1 step 5: `iana`, `iana-zoneLmt`,
  `birthplaceLmt`, `territoryLegal` (astro-core §4.4 LM-7, owner ruling 3), `fixedOffset` or `lmt`. It is never
  `iana-choice`, because no choice was made: an `iana-choice` label of `N` (from the `'earlier'` resolution) is
  relabelled `birthplaceLmt` or `iana-zoneLmt` in an LMT era (by `lmtPolicy`), else `iana`. A chosen candidate on a
  territory's legal clock is already labelled `territoryLegal` (LM-7) and keeps it.
- `unpinned` is removed (no pin is read, UT-1).
- `warnings` is `[TIME_UNKNOWN]` followed by `N.warnings` without `TIME_AMBIGUOUS` and `TIME_NONEXISTENT`. Those
  two are replaced by the `TIME_UNKNOWN` sentences of UT-9.
- `historicalAlternatives`, `zone`, `tzdataVersion`, `zoneRules` and `jdConversion` are copied from `N`.

**`anchorUsed = 'sunrise'`.** The record is built as astro-core §4.1.1 IK-8 builds it for an iṣṭakāla instant,
with `t = S` and these differences:
- `offsetMinutes = f(utcMs)` with the chart clock `f` of UT-2, and `lmtEra = isLmtEra(zone, utcMs, (φ, λ))` in `zone`
  mode (false otherwise): the birthplace places the LM-10 territories, as IK-8 says. Example (E15-V20): Belfast
  1870-06-01 is on Belfast mean time, `UTC−00:23:42`, `offsetSource: 'birthplaceLmt'`, `lmtEra: true`, like the noon
  record and the window. `offsetSource` in `zone` mode is LM-7's single-solution label at that instant, with owner
  ruling 3's `territoryLegal` (and `lmtEra: false`) on a territory's legal clock: Belfast 1900 is on Dublin time,
  `UTC−00:25:21`, as the noon record is (`test/regression/chart-zone-lmt.test.ts`, all paths);
- no `ishtakala` field;
- `offsetSource` for `fixedOffset` and `lmt` mode is that mode's label;
- `historicalAlternatives` are copied from `N`;
- `warnings` is `[TIME_UNKNOWN]` followed by `N.warnings` without `TIME_AMBIGUOUS`, `TIME_NONEXISTENT` and a
  `TIME_TERRITORY_LEGAL_TIME` of an applied legal clock (`data.legalApplied: true`), which is about `N`'s instant. In
  `zone` mode, when `S` is on a territory's legal clock (astro-core §4.4 LM-10, `inside`, `From ≤ S < Until`), IK-8's
  `TIME_TERRITORY_LEGAL_TIME` for `t = S` and `o = offsetMinutes` (astro-core §4.1.1) follows them at ZR-5's position 8
  (before `TIME_ZONE_MEAN_TIME_ALTERNATIVE`, else last), with `the working moment` in place of `the birth` in both of
  its sentences:
  `<S>: the clock times shown are <T> (UTC<±h:mm[:ss]> at the working moment).`, continued, when `h = f₀(S)` differs
  from `o` by 0.5 min or more, by ` On <N> (UTC<±h:mm[:ss]> at that instant) the working moment was at <HH:MM:SS> on
  <YYYY-MM-DD>.` The data are IK-8's (`zoneWall` as there). Example (E15-V29): Strasbourg 1918-11-11. The window is
  1918-11-10T23:00Z to 1918-11-12T00:00Z (25 h: German time until the Armistice bound 11:00Z, then France's). The
  sunrise, about 06:35:20Z, is 07:35:20 on German time, `territoryLegal`. Noon is 12:00Z on France's time (12:00 on
  German time would be 11:00Z, which is not before `Until`), `iana`, with no territory note. So the sunrise record
  carries `TIME_TERRITORY_LEGAL_TIME` (`… (UTC+01:00 at the working moment). On France's time (UTC+00:00 at that instant)
  the working moment was at 06:35:19 on 1918-11-11.`) and the noon record does not. On 1918-11-10 both records are on
  German time. The noon record keeps `N`'s LM-10 note, which offers France's time for entry. The sunrise record
  carries IK-8's note instead, which offers nothing: the working moment is an assumption, not a clock reading to
  re-enter.
  - Changed 2026-12-08 (owner ruling 3, fix round): the sunrise record copied `N`'s notes only. On 1918-11-11 at
    Strasbourg it was on German time (`territoryLegal`) with no `TIME_TERRITORY_LEGAL_TIME`: the ruling's "info note
    naming the law" was missing. On days inside a territory it carried `N`'s note about the noon instant, worded for an
    entered clock time ("+1:00 was used … enter +0:00 as a fixed offset").

The window and the zone's clock are a fact of the day, so `N`'s clock notes (for example `TIME_LMT_BIRTHPLACE` and
`TIME_INDIA_HISTORICAL`) stay.

`ChartResult.input` is the input as given, with `timeKnown: false` and the stored `dateTime`. The working moment is
in `time` and `unknownTime.workingJdUt`. The `resolveTime` IPC channel returns this same record (D35), through
`resolveChartTime`.

The record's `offsetMinutes` is the working moment's offset, not the date's: a date the clocks change on holds two
(New York 2021-11-07 begins on UTC−04:00 and ends on UTC−05:00, 25 h; its noon is on UTC−05:00). So a view prints it
only as the working moment's (SCOPE C170, 2026-12-18): the chart header's Born line sets it inside the working span,
under its title, `time unknown · working 12:00 EST (UTC−05:00)`, as UT-9's lead sentence does
(`local noon, 12:00:00 (UTC−05:00)`), on every date (U1 Chart header), and the command palette's chart preview, in
the header's Born grammar, writes it the same way (U1 Palette); the library row, which has no clock for it, states
none (U7); the intake's Resolved panel prints the date's offsets at its two ends where they differ (DESIGN §5, C164,
C171). Before, the header printed it as a field of its own (`working 12:00 EST · UTC−05:00`), which read as the
chart's one offset on such a date.

---

## 5. Moon alternatives (UT-5)

`f = λ_Mo` is the chart Moon (§0.2).

```
segments(f, span, count):                          // span 30 (signs, count 12), 40/3 (nakshatras, count 27) or
                                                   // 10/3 (pādas, count 108)
  i = index(f(U0))                                 // §0.2 expressions, exact-first
  start = U0; out = []
  loop:
    e = transitionAfter(f, (i+1)·span, start)      // panchanga §9.1; (count)·span ≡ 0 (mod 360) via wrap180
    if e >= U1: out.push({value: i, start, end: U1}); return out
    out.push({value: i, start, end: e}); start = e; i = (i+1) mod count
moonSigns       = segments(λ_Mo, 30, 12)
moonNakshatras  = segments(λ_Mo, 40/3, 27)
moonPadas       = segments(λ_Mo, 10/3, 108)        // value q = floor(λ·108/360), the chart's `bodies.Mo.nakshatra.padaIndex`:
                                                   // nakṣatra floor(q/4), pāda (q mod 4) + 1
```

Properties:
- The segments tile the window exactly: `out[0].start = U0`, `out[j].end = out[j+1].start` bit for bit, and the
  last `end = U1`.
- Consecutive values are distinct. The Moon never stops or regresses, so each list holds distinct values, and its
  length is the number of values over the day. compatibility §5.2 `MATCH_TIME_UNKNOWN` relies on this.
- With `core.positions.topocentric = false` the lists equal panchanga `elementsInWindow('moonRashi' |
  'nakshatra', U0, U1, chartGeo)` with the first `start` and last `end` clipped to `[U0, U1]`. That is the same
  loop over the same root finder. With topocentric on, the chart Moon (and so the daśā seed) is topocentric,
  while the pañcāṅga Moon stays geocentric (D6). This list follows the chart Moon. The loop above is the only new
  code, and its root finder is the shared panchanga §9.1 one (D24).
- **Counts (INV-057).**
  - On an ordinary day `L ≤ 26 h` (UT-3), and the Moon's daily motion is at most about 15.4° (NS §2.17). The JPL arc over the
    E15-V01 day is 15.203°.
  - So the arc over a window is at most 15.4 × 26/24 = 16.7°.
  - That is less than 2 × 13°20′ = 26.67°, which gives at most 3 nakṣatras, and less than 60°, which gives at most
    2 signs.
  - **Exception: a repeated date** (UT-3, about 48 h). The arc is then at most 15.4 × 50/24 ≈ 32.1°. That gives at
    most 4 nakṣatras (< 3 × 13°20′ = 40°) and at most 3 signs. Aṣṭottarī candidates: a group spans at least 3
    nakṣatras, so 4 consecutive nakṣatras touch at most 2 groups. INV-057 states the ordinary-day bound; this
    exception is documented, not capped (NS gives no cap in the type, §15 item 2; CAN-060 does not cap the list).
  - `moonPadas`: the same arcs (16.7°, 32.1°) cross at most 6 and 10 pāda boundaries (10/3° apart), so the list holds
    at most 7 entries on an ordinary day and 11 on a repeated date.
- `moonPadas` was added on 2026-12-13 (Port-C, INT; the S12 request of IN-sandhi §10): the day ladder's pāda row
  (IN-sandhi §11) reads it. Its entries refine `moonNakshatras`: every nakṣatra boundary is a pāda boundary, so each
  `moonNakshatras` entry is the union of consecutive `moonPadas` entries with `floor(value/4)` equal to its value.

### 5.1 The vāra's day ranges (`varas`)

The vāra a birth at each instant of the window would carry (`panchanga.vara.index`, 0 = Sunday; panchanga §7), in
time order. It changes only at a sunrise (astro-core §6.4.3), and under an unknown time the sunrise of the civil day
falls inside the window, so the day ladder draws a day row turning there (IN-sandhi §11, its DAY group).

```
varas:
  p_0 = U0 < p_1 < … < p_m             // the points P of the day walk (UT-7.1(c)), sorted
  sr_j = panchangaSunriseBefore(p_j)    // null at an instant in no Vedic day (astro-core §6.4.1)
  one entry per maximal run of consecutive points with the same sr (null equal to null):
    {value, start = the run's first point, end = the next run's first point, or U1 for the last run}
  value = varaOfSunrise(sr, λ, k(sr))   // panchanga §7; null when sr is null
  k(sr) = the date-line shift of the chart's clock at sr (UT-10.7): timeMode 'zone', the birthplace clock read at
          sr; 'fixedOffset' and 'lmt', the one shift of the offset
```

Properties:
- The entries tile the window exactly: the first `start = U0`, each `end` is the next `start`, and the last
  `end = U1`.
- Each entry's value is the working chart's `panchanga.vara.index` (`null` where that is `null`) for a birth at any
  instant of its span: P holds every sunrise of `panchangaSunriseBefore` in the window (the closure of UT-7.1(c)), and
  the vāra reads `sr` and the shift at `sr` alone (UT-10.7).
- `panchanga.vara` is listed (UT-7.2) iff the list has more than one entry: the row is flagged when `sr` takes more
  than one value over P. Two consecutive entries share a value only where the clock's date-line shift changes between
  their sunrises (UT-10.7: the vāra repeats); they are still two Vedic days, and the key is listed.
- Vectors: Chennai 1980-03-16 with an unknown time (the `upagrahas.<u>` row's day): `[{6 (Saturday), U0, 06:19:15
  IST}, {0 (Sunday), 06:19:15 IST, U1}]`. E15-V22, Tromsø 2026-11-28 under `upperLimbRefracted`: `[{5 (Friday), U0,
  the Friday sunrise + 1 d}, {null, that instant, U1}]` (Friday's Vedic day has no next sunrise and ends 1 d after its
  sunrise; after it the instant is in no Vedic day).
- Added 2026-12-13 (Port-C, INT; the S12 request of IN-sandhi §10).

---

## 6. Daśā seed candidates (UT-6)

### 6.1 Systems

The systems run in this order:
1. **Vimśottarī.** If `vimshottari.seed = 'lagna'`, it has no candidates and gives `unavailable {system:
   'vimshottari', reason: 'lagnaSeed'}` (dashas §2.6), because the seed is the Lagna.
2. **Yoginī.**
3. **Aṣṭottarī.** Candidates are given whether or not the system applies. Its applicability is itself
   indeterminate (UT-7.2 `dashas.ashtottari`).

Chara always gives `unavailable {system: 'chara', reason: 'lagnaSeed'}`. `unavailable` is in system order: the
Vimśottarī entry (Lagna seed only) before the Chara entry.

### 6.2 One candidate per seed segment

- **Vimśottarī** has one candidate per `moonNakshatras` segment `{value: n, start: s, end: e}`:
  - `starNak = (n + startStar − 1) mod 27`;
  - `seedLord = VIM_ORDER[starNak mod 9]`;
  - `years = VIM_YEARS[seedLord]` (dashas §2.2, §2.6).
- **Yoginī** has one candidate per `moonNakshatras` segment:
  - `r = (n + 1 + 3) mod 8`, and `r = 8` when that is 0;
  - `seedLord` and `years` are `YOGINI[r − 1]` (dashas §3).
- **Aṣṭottarī.** Each segment's lord is `ASH_GROUP[n].lord` (dashas §4.2). Lords change only at group boundaries,
  and those are the same under `arc27` and `bphs28Abhijit`. Consecutive segments with the same lord merge into
  one candidate:
  - `s` is the first segment's start;
  - `e` is the last segment's end;
  - `nakshatras` is their values in time order;
  - `years = ASH_YEARS[seedLord]`.

  The Rahu group wraps 0° (UBha, Revati, Aśvinī, Bharaṇī; E15-V02).
- Candidates are ordered by system (above), then by time. `utWindow = {start: s, end: e}`.

### 6.3 First-mahādaśā end bounds

- `mdEnd(t, y)` is the dashas module's end of a period of `y` years that starts at `t`:
  - `t + y × yd` for a linear `dasha.yearLength`, with `y × yd` evaluated first (dashas §1.2);
  - `instant_t(y)` for `trueSolarSidereal`, with the Sun's advance counted from `t` (dashas §1.2), and for
    `calendarYear`, with the anniversaries of `t` (dashas §1.2.2, `t` in the place of the birth). It is `null`
    where dashas R1 makes it undefined.
- `firstMdEnd(t)` is the end of the first mahādaśā that the dashas module computes for this system for a birth at
  `jdBirthUt = t`, with `λ_Mo(t)` and the chart's daśā settings. That is dashas §1.3–§1.4, with `balanceMethod`
  and the Aṣṭottarī scheme honoured. It is `null` where dashas R1 makes it undefined. One implementation (D24).
- **How both are computed** (no second implementation of the daśā arithmetic):
  - `firstMdEnd(t)`: the system's own tree builder (`vimshottari`, `yogini`, `ashtottari` of the dashas module) at
    `eagerLevels = 1`, with `jdBirthUt = t` and `moonLon = λ_Mo(t)`. The first mahādaśā is the level-1 period with
    `startYearsFromBirth ≤ 0 < endYearsFromBirth`; its `endJdUt` is the value, and its key is the lord. Aṣṭottarī
    applicability inputs are irrelevant to the timeline (dashas §4.4 is a flag) and are passed as neutral values.
  - `mdEnd(t, y)`: the dashas module's year context for a period starting at `t` (`makeContext`): its `instant(y)`
    for `trueSolarSidereal` and `calendarYear`, else `t + y × yearDays`.
  - The **calendar zone** (dashas §1.2.2, read by `calendarYear`) is the chart's calendar zone without the birth
    instant: `dashaCalendarZone(input, time)` minus `birthUtcMs` (`birthUtcMs` belongs to one birth, and the
    candidates are births at other instants of the window). That is the birthplace clock `{kind: 'clock', segments}`
    when the record carries `birthplaceClock` (astro-core §4.4 LM-10 "Display of other dates", "Which charts"; SCOPE
    rulings 9, 11 and 13: "The daśā calendar-year boundaries of such charts follow the same clock"), else
    `{kind: 'iana', zone}` in `zone` mode and `{kind: 'fixed', offsetMinutes}` otherwise (dashas §1.2.2's rule). The
    record is the one the chart carries: `resolveChartTime`'s, the UT-4.2 record with the birthplace clock added by
    its presence rule (`withBirthplaceClock`, `src/engine/time/birthplaceClock.ts`). The chart's seam
    (`chartUnknownTime`, UT-10.6) reads it from the chart's `time`; `unknownTimeAlternatives` (the candidates without
    a chart) takes it through the same `withBirthplaceClock`, so both give the same candidates, and the same record
    as the `resolveTime` channel (vector E15-V36). The cross-check (UT-12) uses the case's fixed offset.
  - Changed 2026-12-08 (time group, after SCOPE ruling 13): the bullet read "the chart's clock without the birth
    instant: `{kind: 'iana', zone}` in `zone` mode", which rulings 9, 11 and 13 had superseded, and
    `unknownTimeAlternatives` built the zone from the UT-4.2 record without `birthplaceClock`. Where the window
    reaches the zone's LMT era it read U0's anniversaries on another clock than the chart's: the zone's LMT line, or,
    where the working noon itself falls in that era (record `offsetSource` `birthplaceLmt`), the birthplace's fixed mean
    time. Buffalo 1883-11-18 under `calendarYear` (E15-V36): every anniversary of U0 is 00:00:00 EST on 18 November
    (05:00:00Z) on the birthplace clock and 05:19:28.809Z on New York's LMT line (−4:56:02 against Buffalo mean time
    −5:15:30.809), so the alternatives' `md1EndLatest` were 1 168.809 s later than the chart's (Vimśottarī Jupiter,
    Yoginī Piṅgalā, Aṣṭottarī Sun). Ottawa 1895-01-01: Toronto's LMT line (−5:17:32 against Ottawa mean time
    −5:02:47.549) put each anniversary at 04:45:15.549Z instead of 05:00:00Z, so the ends were 884.451 s earlier, on all
    three candidates. Mumbai 1854-06-27: the fixed mean time +4:51:31.826 instead of the clock's HMT (+5:53:20) and MMT
    (+5:21:10) segments, so the ends were later by 3 708.174 s (Jupiter, Dhanyā, Sun), 1 778.174 s (Saturn, whose
    anniversaries fall in MMT) and 3 502.4 s (Piṅgalā, n = 0). The chart's own candidates were right.
  - The trees are built on the chart's SE daśā ephemeris (`seDashaEphemeris`, as the chart's own daśās). Under
    `balanceMethod = time` the Moon's ingress and egress (dashas §1.3) are therefore those of the chart Moon `λ_Mo`
    (topocentric when `core.positions.topocentric` is on), the same Moon as the segments of UT-5.
- **Float guard at `U0`.** When `s = U0` (the segment holds `U0`), `firstMdEnd(U0)` is used only if its lord is the
  candidate's `seedLord`. Otherwise `U0` lies within an ulp of the ingress (the dashas module's nakṣatra at `U0` is
  the previous one), the segment effectively starts at `U0`, and `md1EndLatest = mdEnd(U0, years)`.
- **`seed(U1)`** is the nakṣatra of `λ_Mo(U1)` (dashas `nakshatraFraction`, exact-first) mapped to the system's lord
  as in UT-6.2.

```
md1EndLatest   = (s > U0) ? mdEnd(s, years)        // s is an ingress: elapsed = 0 exactly (the full first MD)
                          : firstMdEnd(U0)
md1EndEarliest = (e < U1) ? e                      // e is an egress: elapsed → 1, the first MD ends at the egress
                          : (seed(U1) == seedLord ? firstMdEnd(U1) : U1)
```

- `seed(U1)` is the system's seed lord from `λ_Mo(U1)` by the exact-first rule.
- The `U1` branch covers a boundary that lies within the 10 ms root tolerance before `U1`. There the computed
  Moon at `U1` is already in the next nakṣatra, and the true egress is `U1` to within 10 ms.
- **Ingress and egress are the computed transitions** (§5). The equalities above are exact by definition. They do
  not evaluate `elapsed` at a computed root, which would give about 1e-7 instead of 0 and move a 20-year bound by
  about 0.7 d.

**Monotonicity.**
- For a linear year, `d firstMdEnd/dt = 1 − years · yd · d(elapsed)/dt`.
- A nakṣatra lasts at most about 27.4 h at the slowest Moon (11.7°/d). So `d(elapsed)/dt ≥ 1/1.14` per day for
  Vimśottarī and Yoginī (`years ≥ 1`). For Aṣṭottarī it is `≥ 1/(4 × 1.14)` per day, because a group spans at most
  4 nakṣatras (and at most 13°20′ per `bphs28Abhijit` part), with `years ≥ 6`. The same bounds hold for
  `balanceMethod = time`, where `elapsed` is linear in `t`.
- So with `yd ≥ 1.14 d`, `firstMdEnd` is strictly decreasing over a segment. This holds for every
  built-in year length and for `trueSolarSidereal` (the Sun moves about 1°/d). In those cases `md1EndEarliest ≤
  md1EndLatest`, and they are the extreme first-MD ends over the segment.
- With `dasha.customYearDays < 1.14` the two values would be reported as defined but would not be guaranteed
  extremes. The settings schema bounds `customYearDays` to [300, 400] (`src/shared/settings/dasha.ts`), so this case cannot
  occur; the
  property test (UT-13 T3) includes `custom` at the minimum, 300 d.

The earlier stub's `DashaSeedCandidate` gains `years` and `nakshatras`, and its bounds become nullable (UT-11).

### 6.4 A candidate's own facts (Wave 2A residue, 2026-12-10, ruling W14)

A picked seed (UX-011) narrows the birth to the candidate's span. On the chart's candidates (not on
`unknownTimeAlternatives`, which has no chart) the engine gives what holds over that span:
- `indeterminate`: the UT-7.2 keys of the working chart with the window `[U0, U1)` replaced by the candidate's
  `[utWindow.start, utWindow.end)`: the same date D, settings, clock and chart; every rule of UT-7 read on the span
  (its samples, arcs, day walk, state walk), then kept only where the chart's `indeterminate` lists the key too: a
  fact the chart leaves unlisted holds at every instant of the window (soundness, §7), so over the span. This drops a
  conservative rule's false positive on the span, and lets an implementation skip a family of which the chart lists
  no key (the engine does: the pañcāṅga rows, the strength and time-based upagraha keys, the state walk's families
  and vargas, the co-lord variants of a varga whose co-lord keys are unlisted, and the rest of an ārūḍha walk once
  every listed key of its varga has moved). The always-flagged keys are the chart's
  (*conservative* on a short span: a Lagna that keeps its sign over the span is still listed). Sorted. A candidate
  whose span is the whole window carries the chart's `indeterminate`.
- `arcs`: UT-8 over the span (UT-7.1(a) with `U0 = utWindow.start`, `U1 = utWindow.end`), latitude ranges included.
- An end `e < U1` is a computed transition (§5), at which the next segment's element already holds: the crossing
  lies in `[e − 10 ms, e]` (panchanga §9.1). Both lists read the span to `e − 10 ms`, so the walk never reaches the
  next segment's cell (a Moon read at `e` itself can stand a few thousandths of an arc-second past the boundary).

Vector (pyswisseph 2.10.03, Lahiri, geocentric Moon; New Delhi 28.6139° N 77.2090° E, IST) 2025-10-08 with an unknown
time (times on the window's clock, seconds after U0 = 00:00 IST): the Moon is in Pi 29°04′52″ at 00:00 and enters Ar
at 01:28:12.94, so the Vimśottarī candidates are Budha (Revatī) [00:00, 01:28:12.94), Ketu (Aśvinī) to 22:45:00.58
and Śukra (Bharaṇī) to 24:00. Her D9 sign is Mīna until 01:28:12.94 (Pisces, watery, counts from Cancer: part 8),
then Meṣa to 06:47:53.48, Vṛṣabha to 12:07:08.43, Mithuna to 17:26:07.55 and Karka to 22:45:00.58. On the Budha
candidate she is vargottama in Mīna all along: neither
`vargas.vargottama.D9.Mo` nor `bodies.Mo.sign` is in its `indeterminate` (both are in the chart's). Ketu (mean node)
is at Le 22°27′ at both ends of that span (142.4654° → 142.4621°): its arc reads 22°27′ at `lo` and `hi`.

### 6.5 The seed sensitivity over a candidate's span (Port-C ruling C145, 2026-12-17)

A picked seed's tree is built for one birth of its span (the working moment, or the middle of the span), and its
`seedSensitivity.daysPerMinute` (dashas §1.8) is that birth's. Over the span it changes with the birth: with the
Moon's speed, and where the balance span of dashas §1.8 changes inside the candidate. Every candidate carries
`sensitivityRange: {lo, hi}`, the least and the greatest `daysPerMinute` over its span, or `null`.

- `sens(t)` is the `seedSensitivity.daysPerMinute` of the tree that UT-6.3's `firstMdEnd(t)` builds: the system's
  builder at `eagerLevels = 1`, `jdBirthUt = t`, `moonLon = λ_Mo(t)`, the chart's daśā settings, calendar zone and SE
  daśā ephemeris. A read is *valid* when that tree's first mahādaśā is the candidate's `seedLord` and its sensitivity
  is not `null`. An invalid read is left out: it occurs only at `U0` within the float error of an ingress (UT-6.3's
  float guard) and at `U1` behind a boundary within the root tolerance.
- `key(t)` is that sensitivity's pair `(spanDeg, spanDays)`. Inside a candidate it changes only at a nakṣatra boundary
  of an Aṣṭottarī group under `balanceMethod = time` (each nakṣatra has its own bhabhog) and at a part boundary of the
  Saturn group under `bphs28Abhijit`. Where it holds, a linear year makes `sens` a function of the Moon's speed λdot
  alone: `(1 − λdot / spanDeg × n × yd) / 1440` under the longitude method, a constant under the time method.
- The read span is `[a, b]`: `a = utWindow.start`, and `b = utWindow.end − 10 ms` when `utWindow.end < U1`, else `U1`
  (as UT-6.4 reads a span).

```
t_j = a + j·(b − a)/48,  j = 0..47;  t_48 = b
reads R = the valid reads at t_0 … t_48
for each j with t_j and t_{j+1} valid and key(t_j) ≠ key(t_{j+1}):
    bisect on [t_j, t_{j+1}], 40 halvings, keeping the bracket end whose key is t_j's;
    add the reads at both ends of the final bracket
pieces: R in time order, split between two reads whose keys differ
in each piece r_0 … r_m, for each r_i whose sens is ≥ the sens of each neighbour in the piece and > that of one of
them (a maximum), or ≤ each and < one (a minimum):
    golden-section search for that extreme over [r_{i−1}, r_{i+1}] (r_i itself where it ends the piece):
        g = (√5 − 1)/2; [l, r] the bracket; c = r − g(r − l), d = l + g(r − l), both read;
        20 times, a maximum: if sens(c) > sens(d) then r = d, d = c, c = r − g(r − l), read c
                             else l = c, c = d, d = l + g(r − l), read d
                  (a minimum: sens(c) < sens(d)); the point kept keeps its read (g² = 1 − g)
    add the read at (l + r)/2
the reads: R, both ends of each final bracket and each search's (l + r)/2; a golden step's own reads (c, d) are not
among them
lo = the least sens of the reads; hi = the greatest
```

- **Why these reads find the least and the greatest.** In a piece, `sens` is a smooth function of the Moon's speed.
  The Moon's geocentric speed turns at least 10.9 d apart (pyswisseph, 1900–2100, a 30-minute scan); the topocentric
  Moon's parallax adds a turn about every 12 h (New Delhi, 1900–1950). A step is at most `(b − a)/48`, under 35 min
  for one nakṣatra (at most about 27.4 h) and under 63 min for the longest span (50 h, a repeated date, UT-3), so
  the two steps around a read hold at most one turn. Of the two reads around a turn, the one nearer the turn's value
  is then an extreme of the reads (at a piece's end, the end's read), and the golden-section search over its two
  steps holds the turn and no other. The search's last bracket is below `126 min × g^20`, about 0.5 s; `sens`'s
  second derivative is at most 0.42 × 6.5 °/d × (2π/d)², about 108 d per minute per day² (the topocentric swing
  below; the geocentric one is far smaller), so the read at its middle is within 1e-9 d per minute of the turn's
  value. A key change is found to `(b − a)/48 / 2^40`, under 4e-9 s. So `lo` and `hi` are the least and the
  greatest over `[a, b]`, to the precision of the reads themselves. Two topocentric turns within two steps of each
  other come only where the parallax's daily swing of the Moon's speed is under about 0.17 °/d (it must be no more
  than the geocentric change of the speed, under 1 °/d per day, over the swing's 2π/d); the bump between them is
  then under 2.3e-3 °/d, under 1e-3 d per minute, inside the topocentric precision below. Cost: 95 reads a candidate
  without a key change or an inner turn (49 on the grid and 23 for each of its two extremes: `c`, `d`, the 20 steps
  and the middle), 118 with one inner turn (three extremes), each about 11 µs (two SE calls and a one-level tree); New
  Delhi 2025-10-08 (seven candidates, three of which hold the Moon's one turn: Ketu, Bhrāmarī and Aṣṭottarī Rāhu,
  whose one candidate spans the day) takes about 734 reads (4 × 95 + 3 × 118), about 15 ms of a 220 ms chart (this
  engine, a loaded host). Changed 2026-12-17 (detail-QA): the sentence said "two inner turns" and "about 710 reads";
  the turn at about 20:46 IST lies inside three candidates' spans.
- **Precision.** Under the longitude method `sens` moves by `n·ydEff/(spanDeg·1440)` d per minute per °/d of error in
  the Moon's speed (0.38 for Viṃśottarī Venus under the sidereal year; at most 0.42, the 400-day custom year). SE's
  geocentric speed is smooth to about 2e-8 °/d: second differences of at most 1.95e-8 °/d on 1-second steps over
  40 000 s at 12 random places and dates, 1800–2400 (this engine). SE's topocentric speed is not smooth below a few
  seconds: the same scan gives second differences of up to 3.6e-3 °/d, so jumps of up to about 7.2e-3 °/d (near
  London 1900-05-26 at 1763 m it reads 10.7615, 10.7552 and 10.7567 °/d within 2e-5 d). So `lo` and `hi` are the
  least and the greatest within `4e-8 °/d` geocentric, `8e-3 °/d` topocentric, times that factor (under 1.7e-8 and
  3.4e-3 d per minute), and a birth's `sens` lies outside `[lo, hi]` by no more. Under the time method `sens` does not
  read the speed, and each piece is one value.
- **`null`** where the year is not linear (`calendarYear`, `trueSolarSidereal`, dashas §1.2.1 and §1.2.2). There `sens`
  also follows the civil year (its `ydEff`) or the Sun's speed at the first mahādaśā's end, which sweeps `n` years
  over the span: the jumps and turns come up to about `2n` times per span, and a `calendarYear` read on an IANA zone
  costs about 4.7 ms (73 zone lookups per anniversary; New Delhi 2025-10-08, Ketu), so these reads would cost seconds
  per chart. Ruled C150 (option (a)): under these two years there is no range. A reader marks the printed rate on
  any seed whose span has a length, and the mark's title names no range and says in words that the range is not
  worked out under that year, naming the setting and its option as Settings labels them (`…; its range over that span
  is not worked out under the Daśā year length “Calendar years (birth anniversaries)”.`; C158; U4 §2, IN-river §8). An exact range there needs a pure first-mahādaśā evaluation (§16)
  and goes to 2B. Also `null` where any read's sensitivity is `null` (dashas R1 leaves the first mahādaśā undefined)
  and where no read is valid. A reader then marks the printed rate whenever the span has a length (U4 §2, IN-river
  §8).
- A reader compares the text it prints for `lo` with the text it prints for `hi` (C145): the Daśā view's chip at two
  places, the River's rate at one, each truncated.

Vector (pyswisseph 2.10.03, Lahiri, SWIEPH, geocentric Moon, UT1 through `utc_to_jd`; derived: the formula of
dashas §1.8 with `a = 1`, `yd = 365.256363004`, `spanDeg = 40/3` read on a 1-minute scan of the Moon's speed, the turn
by golden-section) for New Delhi 2025-10-08 (the place of E15-V02; a geocentric Moon makes the place matter only
through the window), an unknown time. Clock times are civil IST (UTC+05:30) through `utc_to_jd`, as in UT-6.4
(UT1 − UTC is +0.260 s that day). The Moon enters Aśvinī at 01:28:12.94 IST and Bharaṇī at 22:45:00.58 IST.
Viṃśottarī Ketu (n = 7) reads −1.997154 at the span's start and −2.003773 at its end; the Moon's speed turns inside,
at about 20:46:15 IST (15.052884 °/d; SE's speed is within 4e-10 °/d of that peak from about 20:46:09 to 20:46:21,
so the turn is not fixed to the second), where it reads −2.003844. So `{lo: −2.003844, hi: −1.997154}`: at two places
−2.00 and −1.99, at one place −2.0 and −1.9. Yoginī Bhrāmarī (n = 4) on the same span: the same turn,
`{lo: −1.144756, hi: −1.140933}`, −1.14 at both ends at two places. Viṃśottarī Śukra (n = 20, Bharaṇī to 24:00):
`{lo: −5.726357, hi: −5.726023}`, no turn, −5.72 at both ends. Budha (n = 17, Revatī to 01:28):
`{lo: −4.851223, hi: −4.848668}`, −4.85 and −4.84. Changed 2026-12-17 (detail-QA): the times were the IST clock read
as UT1, 01:28:13.20, 22:45:00.84 and 20:46:16.74, the first two about 0.26 s off the civil times UT-6.4 gives (the
turn is not fixed that finely); `lo` and `hi` are unchanged. Changed 2026-12-18 (detail-QA): the turn was given to
hundredths of a second (20:46:15.47 from SE's speed, 20:46:15.28 from a central difference), finer than SE's speed
fixes it.

---

## 7. Indeterminate facts (UT-7)

`ChartResult.indeterminate` lists the facts of the chart (computed at `W`) whose value is not the same at every
instant of the window.
- A key names a field or record of `ChartResult` (table below). The list is sorted by code unit (JS default `sort`,
  equal to Python `sorted` for these ASCII keys) and has no duplicates.
- **Soundness** is required. A fact **not** listed is the same for a chart computed at any `t ∈ [U0, U1)` (UT-13
  T4). Three exceptions come from SE's own numerics (E15 fix round 2; the third since the Wave 2A residue):
  - a cell boundary less than 6e-5° beyond either end of the true node's arc, where a reversal and its return
    inside one sample step can reach (UT-7.1(a) note; the default mean node has none);
  - a `stationary` threshold crossing within about a second of `U0` or `U1`, where noise in SE's speed makes the
    label chatter (UT-7.2 note on `bodies.<P>.motion`);
  - a graha-yuddha separation less than 0.001° beyond the orb, where the light deflection behind the Sun can turn
    the relative speed of a pair twice inside one sample step (UT-7.2 `dignity` test (d)).
- **Completeness** holds except where a rule below is marked *conservative*, or where a boundary lies within the
  10 ms root tolerance of `U0` or `U1`.
- Continuous values (longitudes, speeds, degrees, sphuṭas, strengths in rūpas) are not keys. Their ranges are given
  by `unknownTime.arcs` (UT-7.1).

### 7.1 Building blocks

**(a) Graha arcs.** For each `P` in `PLANET_IDS`:
- Ketu is Rahu + 180° with Rahu's speed.
- Each Sun-based upagraha `X ∈ {Dh, Vy, Pv, IC, UK}` is treated as a body with `λ_X = map_X(λ_Su)` and speed
  `±v_Su`. The maps are the jaimini-misc §9.1 chain, with slopes +1 (Dh, IC, UK) and −1 (Vy, Pv).

```
t_j = U0 + j·(U1 − U0)/24,  j = 0..23;  t_24 = U1 exactly (not the expression, which can miss U1 by an ulp)
stations ST = []
for j in 0..23:
    if v(t_j) == 0:                       ST.push(t_j)
    elif v(t_{j+1}) != 0 and sign(v(t_j)) != sign(v(t_{j+1})):
        bisect v on [t_j, t_{j+1}], 40 halvings; ST.push(midpoint of the final bracket)
u(t) = λ(U0) + wrap180(λ(t) − λ(U0))           // unwrapped (|motion| < 180° per window)
u0 = u(U0), u1 = u(U1)
ST empty and v(U0) > 0:   A = [u0, u1)          // direct
ST empty and v(U0) < 0:   A = (u1, u0]          // retrograde
ST not empty:             A = [lo, hi], lo = min(u0, u1, u(ts) for ts in ST), hi = max(…)   // closed: conservative
```

- Stations of Me–Sa are weeks apart (at least 19.75 d, Me, over 1800–2399), so the sampling step, `L/24` (about
  1 h; 2 h on a repeated date), never holds two.
- The true node's stations can be seconds apart. Changed 2026-12-07 (E15 fix round 2): this note said a reversal
  and its return within one step are "not seen in practice". A survey over 1800-01-31 … 2399-11-30 (pyswisseph,
  0.01 d scan, refined) finds 204 pairs of consecutive true-node stations less than 50/24 h apart. That is a lower
  bound: the scan sees a 17-s pair only when a grid point falls inside it. They are of two kinds:
  - Near-stations: the speed crosses zero and back within 10–50 min, staying within about 1e-6 °/d of it; the node
    moves about 1e-8° between the two (2001-09-24, 2024-12-23).
  - 17-second artifacts. SE's true node jumps by about 1.4e-5° or less (−3.1e-6° and +1.4e-5° in the cases below) where
    two segments of the Moon's ephemeris meet. Its speed, a numerical difference across the jump, has the other sign
    for about 17 s (2024-04-06 17:39:41 UT: +0.0024 °/d, then −0.0130 °/d, then +0.0024 °/d; 1950-05-02 06:37:22
    UT).

  When both stations fall in one step, `ST` misses them. Then the arc can miss at most the longitude between them,
  below 6e-5° in the survey (UT-7 lists this exception). `bodies.<P>.motion` does not rely on the sampling: for
  the true node with `alwaysRetrograde` off it is always flagged (UT-7.2).
- `unknownTime.arcs[P] = {startLon: λ(U0), endLon: λ(U1), lo, hi, stations: ST, latLo, latHi}`, normalised by
  `lo' = norm360(lo)`, `hi' = lo' + (hi − lo)`. The upagraha arcs are not reported. Their varga keys use them
  internally.
- **Latitude range** (`latLo`, `latHi`; UT-8). The least and the greatest of the chart's ecliptic latitude β of P
  (`bodies.<P>.lat`: the chart's frame, topocentric when the chart is) over `[U0, U1]`, taken over:
  - β at the samples `t_0 … t_24` (the same instants as the longitude; `t_24 = U1`);
  - β at each turn of the latitude inside a step: where the latitude speed (`speedLat` of the same SE call) has opposite
    nonzero signs at `t_j` and `t_{j+1}`, the turn is bisected as a station is (40 halvings, keeping the bracket end
    whose speed has the sign of `t_j`'s) and β is read at the midpoint of the final bracket; a sample whose speed is
    exactly 0 is itself a turn and already a sample.

  Rahu and Ketu: 0 and 0 (the chart gives the nodes latitude +0, astro-core §2.7). Error bound: SE's own numerics, and
  `|β̇| · step/2^40` (below 1e-12°) at a bisected turn. A step holds at most one turn: latitude turns of one body are
  at least about half a day apart (a graha's geocentric latitude turns twice per orbit or per retrograde loop, days
  apart; the topocentric Moon's parallax adds one turn about every 12 h), while a step is at most 50/24 h ≈ 2.1 h (a
  repeated date, UT-3). Changed 2026-12-09 (Wave 2A residue, ruling W14): the arcs had no latitude, so the inspector
  marked every Latitude as varying, the Sun's 0°00′00″ (−0.05″ to −0.19″ on Chennai 1980-03-16) included.

**(b) Cell walk.**
- A partition of the circle into cells `[β_c, β_{c+1})`, extended periodically along the unwrapped line, and a
  value `val(x)`.
- A cell is **touched** when it meets `A`:

  | `A` | touched iff |
  |---|---|
  | `[u0, u1)` | `β_c < u1` and `β_{c+1} > u0` |
  | `(u1, u0]` | `β_c ≤ u0` and `β_{c+1} > u1` |
  | `[lo, hi]` | `β_c ≤ hi` and `β_{c+1} > lo` |

- A cell's value is `val(norm360((β_c + β_{c+1})/2))`, its midpoint, so a float boundary never decides it.
- The key is flagged iff the touched cells have more than one distinct value.

Boundaries, each expression evaluated exactly as written:

| Partition | Boundaries |
|---|---|
| Signs | `30·g` |
| Nakṣatras | `g·40/3` |
| Padas | `g·10/3` |
| Equal varga with `N` parts per sign | `30·floor(g/N) + (g mod N)·30/N` |
| D30 | `30·s` plus the vargas §2.1 table (odd signs 0, 5, 10, 18, 25; even signs 0, 5, 12, 20, 25) |
| Bālādi | `30·s + 6·k`, k = 0..4 |
| D1 partition of a graha `P` | the sign starts plus `P`'s jaimini-misc §2.2 degree breaks: Su Le 20°; Mo Ta 3°; Ma Ar 12°; Me Vi 15° and 20°; Ju Sg 10°; Ve Li 15°; Sa Aq 20°. Mo Ta 3° and Me Vi 15° matter only under `exaltationScope: bphsSplit`; they are always included, which is harmless: a break where the class does not change gives two cells of the same value. |

**(c) Day walk** (vāra, Vedic-day times, day/night). `geo` is `ChartContext.geo`.
- `P` holds `U0`, plus every instant in `(U0, U1)` among the following, for each civil date `n` from `D−2` to
  `D+2`:
  - `Rn = sunriseOnCivilDate(n, geo, settings)`;
  - `vedicDayAt(Rn).sunset`;
  - `Rn + 1` when `vedicDayAt(Rn).nextSunrise` is null (the `ishta` fallback end of astro-core §6.2).
- **Closure.** The facts are read as `birthPanchanga` reads them: `sr = panchangaSunriseBefore(p)`, `st =
  panchangaSunTimes(sr)`, vāra from `sr`, the triple `(st.sunrise, st.sunset, st.nextSunrise)`, and day/night =
  `p < st.sunset` (`null` when `sr` or `st.sunset` is null). Each point's own `st.sunset`, `st.nextSunrise`, and
  `sr + 1` when `st.nextSunrise` is null, are added to `P` when they lie in `(U0, U1)`, until no new point appears.
  This makes `P` hold every breakpoint of the functions evaluated, even where the panchanga's sunrise-before chain
  and the civil-date sunrises differ (polar edges).
- Each fact is evaluated at every point of `P`, which is the start of a sub-interval. The day changes only at a
  sunrise, which belongs to the new day (exact-first), and day/night changes at a sunset. These functions use
  bit-identical sunrises (astro-core §6.4.1), so evaluating exactly at the breakpoints is consistent.

**(d) State walk** (since the Wave 2A residue, 2026-12-10, ruling W14: the per-fact keys of `karakas`, `arudhas`,
`argala`, `ashtakavarga`, `dignity.aspects` and `vargas.<K>.occupants`). For a varga K (D1 included):
- *Interpolant.* `u_P(t)`, P of the nine grahas: the cubic Hermite interpolant of P's unwrapped longitude through the
  samples `t_0 … t_24` of (a) (each sample's λ, unwrapped as in (a), and its `speedLon`). No ephemeris call between
  the samples. Its error is far below the 10 ms root tolerance on every body (the Moon's fourth derivative gives
  about 4e-10° on a 1-hour step; the topocentric Moon's daily parallax term about 1e-5°).
- *Grid.* The samples, each step cut into six equal sub-steps (ten minutes on a 24-hour window), and the stations of
  (a) inside the window. A function read on the grid is taken as monotonic between two grid points.
- *Cuts.* The instants in `(U0, U1)` at which some `u_P` reaches a boundary of K's partition ((b) table; signs for
  D1): on each grid step whose two values bracket a boundary, 50 bisection halvings on `u_P` (the new cell holds
  from that instant). A key may add cuts of its own.
- *States.* The pieces `[ta, tb)` of `[U0, U1)` between consecutive cuts. A state holds the nine longitudes
  `norm360(u_P(m))` at the piece's midpoint m (every graha's K sign holds on the whole piece) and Λ, the K signs the
  Lagna takes on the piece (exact, at every latitude):
  - *Lagna walk.* λ(t), μ(t) and θ(t) are the Lagna, the MC and the ARMC of the chart's call (`lagnaAndMc(t)`). SE
    keeps the Lagna on the eastern horizon (astro-core §5.1), so it moves with the ecliptic's intersection with the
    horizon: in the direction of the sign of `h(θ) = cos ε·cos φ + sin φ·sin ε·sin θ` (the sign of the
    nonagesimal's `dλ/dθ`; astro-core §1.4.4: `dλ/dθ > 0` iff `|tan φ·tan ε| < 1`), φ the latitude, ε SE's true
    obliquity at the window's midpoint (`calc_ut(t, SE_ECL_NUT)` element 0). Where h changes sign the ecliptic meets
    the horizon in its north and south points, the MC lies on the horizon, and the Lagna, which has come to rest
    there on the MC (`λ − μ → 0⁺`), jumps to `μ + 180°` (a *flip*). The flips are the instants at which
    `sin θ = −cos ε·cos φ / (sin φ·sin ε)`: two per sidereal day where |φ| > 90° − ε, none elsewhere. Each is found on
    the step of the samples over which the ARMC (unwrapped increasing from the step's start) passes the root, by 50
    bisection halvings. Between two flips the Lagna takes each longitude at most once (each point of the ecliptic
    reaches the eastern horizon once a sidereal day), so it moves less than 360° in the one direction.
  - *Λ.* The walk's points are ta, the samples between, the flips between and tb. On each step `[a, b)` the Lagna
    moves from `λ(a)` (`μ(a) + 180°` when a is a flip) to `λ(b)` (`μ(b)` when b is a flip) in the direction of h at
    the step's midpoint, by the travel in `[0°, 360°)` in that direction; Λ = the `vargaSign` of the midpoint of every
    cell of K's partition ((b)) that one of these arcs (its start included, its end not) touches. Where there is no
    flip (|φ| < 90° − ε, about 66.56°) this is the arc `[λ(ta), λ(tb))` unwrapped step by step increasing (the
    ascendant always increases there). Changed 2026-12-10 (Wave 2A residue, ruling W14): at |φ| ≥ 66° Λ was every K
    sign (conservative), so a polar chart's Aṣṭakavarga grid marked cells that hold all day, read with a Lagna in signs
    that never rise there.
  - Vector (pyswisseph 2.10.03, Lahiri; worked by hand): Tromsø (69.6492° N 18.9553° E, Europe/Oslo, CEST) on
    2026-07-21, time unknown. ε = 23.43799°, so `sin θ = −0.85559`: θ = 238.82° and 301.18°. The flips fall at
    00:53:56.52 CEST (λ Cp 4.80° → Cn 4.80°) and 20:41:17.33 CEST (Sc 6.73° → Ta 6.73°); at each the MC (tropical
    299.03° and 240.96°) has δ = −20.351°, that is −(90° − φ): on the horizon at the south point. (The engine's SE
    2.10.04 takes ΔT 0.24 s larger than pyswisseph 2.10.03 here, 69.08 s against 68.84 s, so on its clock the same
    ARMC falls at 00:53:56.76 and 20:41:17.58 CEST.) The Lagna takes Cp, then Cn, Le, Vi, Li and Sc increasing,
    then Ta, Ar, Pi, Aq and Cp decreasing: never Ge or Sg. By hand: sidereal Gemini is tropical 84.23° … 114.23°
    (ayanāṃśa 24.228°), where `δ = asin(sin ε·sin λ) ≥ 21.27°` > 90° − φ = 20.35°, and Sagittarius likewise
    (δ ≤ −21.27°): no point of either sign reaches the horizon. Keys: the Aṣṭakavarga values that differ only with a
    Lagna in Ge or Sg (`ashtakavarga.ekadhipatya` Ju.6, Ma.10, Me.5, Me.8, Mo.8, Su.2, Su.8, Ve.3 and
    `ashtakavarga.trikona` Ma.10, Me.5, Su.2, Ve.3) are not listed; every `ashtakavarga.*`, `arudhas.D1.*`,
    `argala.*`, `dignity.aspects.*` and `karakas.*` key equals a value that moves in a 1441-point sweep of known-time
    charts.
- A fact that reads only K signs (the grahas' and the Lagna's) takes on a state exactly the values it has at
  (each sign of Λ, the grahas' K signs): those signs hold on the piece, and the Lagna takes each sign of Λ at some
  instant of it. A key is flagged iff the values over all states are more than one. A key that also reads a
  continuous quantity says how (co-lord rule 5, the kāraka advancements).

### 7.2 Keys and rules

`P` ranges over `PLANET_IDS` (Su Mo Ma Me Ju Ve Sa Ra Ke) unless stated. `K` ranges over the keys of
`vargas.charts`. A key is emitted only when the field it names exists in the chart: a seam that returned nothing
gives no key.

**Always flagged.** Each depends on the Lagna, the houses, or the time of day.

| Key | Why |
|---|---|
| `lagna`, `houses` | Lagna, cusps and bhāvas |
| `specialLagnas` | HL, GL, BL, PP from time since sunrise; SL and VL from the Lagna (jaimini-misc §8) |
| `strength` | The whole record: Dig and bhāva bala, the kāla components and the kāla context (strength spec). Each Ṣaḍbala and Iṣṭa/Kaṣṭa value also has its own key (`strength.shadbala.*`, `strength.ishtaKashta.*`, conditional table and the strength keys paragraph after it), so a surface marks only the values the day can move. |
| `dashas.vimshottari`, `dashas.yogini`, `dashas.ashtottari`, `dashas.chara` | No tree is chosen until the user picks a candidate (UX-011). Aṣṭottarī applicability and Chara's seed read the Lagna. |
| `vargas.<K>.<X>` for every point id `X` of `charts[K].positions` other than the nine grahas and the five Sun-based upagrahas: As, HL, GL, BL, SL, VL, PP, Gk, Md, Kl, Mr, Ap, Yg and any other point a seam adds | Lagna- or time-of-day points. Each key covers the whole `VargaPosition` (sign, part, `vargaDeg`, deity and lord, dignity). `charts[K].lagnaSign` is covered by `vargas.<K>.As`. For `K ≠ D1` and X one of As, HL, GL, BL, SL, VL, PP (and any other point a seam adds) the sign-only key `vargas.<K>.<X>.sign` is listed too (each such point crosses every sign within the day), so a surface that states a varga sign alone reads one family for every point. Changed 2026-12-09 (Wave 2A close): the sign-only keys were listed for the grahas only, so the Lagna's varga signs read as fixed on a surface keyed by them (U8a `signKeyed`). For the same X and `K ≠ D1` the key `vargas.<K>.<X>.sameAsD1` (conditional table) is listed too, for the same reason: such a point crosses every sign within the day, in signs where its K sign is its D1 sign and in signs where it is not (Wave 2A residue, ruling W14). The six time-based upagrahas (Gk, Md, Kl, Mr, Ap, Yg) do not sweep the signs: they take one value per day or night portion, and their `.sign` and `.sameAsD1` keys are conditional (the `upagrahas.<u>` row below). |
| `vargas.vargottama.<K>.<X>` and `vargas.shashtiamsa.<X>` for the points above, where present; with `vargas.shashtiamsa.<X>.nature` (the §5.1 nature alone) beside each `vargas.shashtiamsa.<X>` | as above. The chart's Ṣaṣṭyaṃśa record holds the Lagna among these points (vargas §5.1, "planets and lagna"), which crosses every D60 part, benefic and malefic, within the day. Changed 2026-12-10 (Wave 2A residue, ruling W14): the nature had no key of its own. |
| `vargas.amsaGroups` and every `vargas.amsaGroups.<S>.<P>`, when `vargas.amsa.goodVarga = 'bphsWithArudha'` | vargas §8 counts kendra lords from the Ārūḍha Lagna, which the Lagna moves. Otherwise conditional (below). |
| `dignity`, when `core.combustion.measure = 'kalamsha'` | The kālāṃśa distance moves with the hour angle (astro-core §7.2). Otherwise conditional (below). Changed 2026-12-09 (Wave 2A close, ruling W8): `avasthas.jagradadi` was listed here too, following `dignity`, although Jāgradādi reads no combustion; it is now decided per graha (below). |
| `functional`, `yogas`, `kuja`, `points` | functional §2.1 (Lagna); yogas §4 (the items that read the Lagna are `'undetermined'`, and the record's `presentCount` is `null`); compatibility §5 (As reference); points (Lagna). Changed 2026-12-10 (Wave 2A residue, ruling W14): `arudhas`, `ashtakavarga` and `argala` were listed here as whole records; each fact now has its key (conditional table, state walk) and the record's key is listed with them. Changed 2026-12-09 (Wave 2A close, ruling W8; E7c closed): `avasthas.deeptadi` was listed here (conservative, pending E7c); Dīptādi reads no Lagna, and jaimini-misc §11.3.2 names its inputs, so it is decided per graha (below). |
| `points.pushkara.As` (when `points` exists) | points §6: the Lagna's navāṃśa moves with the Lagna. The nine grahas' flags are conditional (below). |

**Conditional (exact unless marked).**

| Key | Flagged iff |
|---|---|
| `bodies.<P>.sign` and `vargas.D1.<P>` (both keys, same rule) | P = Mo: `moonSigns.length > 1`. Otherwise a cell walk over signs on P's arc. |
| `bodies.<P>.nakshatra` (index and lord) | P = Mo: `moonNakshatras.length > 1`. Otherwise a cell walk over nakṣatras. |
| `bodies.<P>.pada` | Cell walk over padas. Always true for the Moon, which moves at least about 11.7°/d. |
| `bodies.<P>.motion` (`retrograde`, `stationary`) | Ra and Ke: never under `core.nodes.alwaysRetrograde` (the pair is constant); otherwise always for the true node (its speed can change sign and back within seconds, UT-7.1(a)), and as below for the mean node. Every other P: `ST` is not empty; or the pair (astro-core §7.1) differs between two of the samples `t_0 … t_24` (`U1` included); or P is Ma, Me or Ve, `core.motion.stationaryFraction ≥ 0.49`, and some sample has `abs(abs(v(t_j)) − θ_P) ≤ a_P·(U1 − U0)/24`, with `θ_P = stationaryFraction × meanSpeed[P]` and `a_P` = 0.04 (Ma), 0.4 (Me), 0.1 (Ve) °/d². See the note after the table. |
| `bodies.Mo.phase` (the discrete fields `waxing` and `frame`; the fraction, elongation and phase angle are continuous) | The `natures.Mo` test below (the elongation crosses 180° or 360° in the window). |
| `vargas.<K>.<P>` for `K ≠ D1` (the varga sign **and part**; `vargaDeg` is continuous) | Cell walk over K's parts, `val = (sign, part)` of `vargaPosition(x, K, settings)` (vargas §2–§4, configured method). For the nine grahas and the Sun-based upagrahas (Dh, Vy, Pv, IC, UK), on their arcs. The part matters on its own: a graha moving from the last part of one sign to the first part of the next can keep its varga sign (D2: Pisces part 2 and Aries part 1 are both Leo) while `part` changes. |
| `vargas.<K>.<P>.sign` for `K ≠ D1` (the varga sign alone, without the part; nine grahas and Sun-based upagrahas) | Exact: a cell walk over K's parts (the partition of the `vargas.<K>.<P>` row), `val = vargaSign(x, K, settings)` (vargas §2–§4, configured method), on P's arc. Flagged only when the walk gives more than one sign, so a graha whose part changes while its varga sign holds has `vargas.<K>.<P>` flagged and this key not. Vector (pyswisseph, Lahiri; worked by hand): Chennai 1980-03-15 with an unknown time. Saturn moves retrograde from Vi 0°01′ into Le (05:07:39 IST; Le 29.995° R at 06:45 IST). D2: Virgo is even, its first half is the Moon's (Cancer); Leo is odd, its second half is the Moon's (Cancer). D24: Virgo is even and counts from Cancer, part 0 → Cancer; Leo is odd and counts from Leo, part 23 → Cancer. So `vargas.D2.Sa` and `vargas.D24.Sa` are flagged (the sign and the part move) and `vargas.D2.Sa.sign` and `vargas.D24.Sa.sign` are not. Changed 2026-12-09 (Wave 2A close, ruling W8; U8a f2 request): a surface that states a varga sign alone (the Vargas grid and matrix) read `vargas.<K>.<P>`, which a change of part raises, and marked as varying a sign that holds all day. |
| `vargas.<K>.<P>.signLord` (the lord of P's K sign, `SIGN_LORD[sign]`; the nine grahas, every K of `vargas.charts`, D1 included) | Exact: the walk of the `vargas.<K>.<P>.sign` row (K's parts on P's arc; for D1 the signs on P's arc, and for the Moon the values of `moonSigns`, as the `vargas.D1.<P>` row reads them), `val = SIGN_LORD[vargaSign(x, K, settings)]` (`floor(x/30)` for D1). Flagged only when the walk gives more than one lord, so a graha whose sign moves between two signs of one lord (Capricorn and Aquarius, Saturn's; in a varga, any two signs of one lord) has its sign key listed and not this one. It is the key of the Viṃśopaka contributions' Lord column (VA2, IR-BT §6.1), which marks a lord apart from its sign. Other points (the Lagna, the special lagnas, the upagrahas) have no such key: a surface that shows the lord of their sign reads their sign's key. Vectors (pyswisseph 2.10.03, Lahiri; worked by hand from vargas §2): Chennai 1980-03-14 with an unknown time, the Moon moves Cp 287.60° → Aq 302.28° (Aquarius from 20:18:55 IST): `vargas.D1.Mo` is listed, `vargas.D1.Mo.signLord` is not (Saturn both). Chennai 1980-05-17: the Sun moves Ta 2.44° → 3.40° and its navāṃśa from Capricorn to Aquarius at Ta 3°20′ (22:14:52 IST; Taurus is earthy, its navāṃśas count from Capricorn): `vargas.D9.Su.sign` is listed, `vargas.D9.Su.signLord` is not. Chennai 1980-03-16: the Moon moves Aq → Pi (20:04:48 IST), Saturn's sign to Jupiter's: `vargas.D1.Mo.signLord` is listed. Added 2026-12-13 (Port-C, INT; the S9-VA-fix3 request, W8): the Lord column was marked with the sign, so a day whose signs share a lord was over-marked. |
| `vargas.<K>.<P>.amsa` (`deity` and the part `lord`, where `vargaPosition` gives either; nine grahas and Sun-based upagrahas) | Cell walk over K's parts, `val = (deity, lord)` of `vargaPosition(x, K, settings)`. Emitted only when the walk gives more than one value, so never for a varga without deities or lords. |
| `vargas.<K>.<P>.dignity` (the position's dignity `display`, vargas §1.5.2, the one label a surface shows; nine grahas, every K including D1, where the position carries a dignity) | Exact, in time order. On each piece of the viṃśopaka walk (below: `[U0, U1)` cut at every instant at which one of the seven grahas changes D1 sign; on a piece the seven D1 signs `d1` are constant, read at its midpoint), the `display` of `vargaDignity(P, vargaSign(x, K, settings), d1', settings, x if K = D1)` (vargas §1.5) at the midpoint x of every cell that P's arc over the piece touches (the walk's arc: UT-7.1(a) from λ_P at the piece's two ends and the window's stations inside it) in the walk over K's parts (the `vargas.<K>.<P>` row's partition), cut for the seven grahas also at P's D1 partition (UT-7.1(b); D1 reads it as `partition`), with `d1'` = the piece's `d1` and `d1'[P]` = the sign of x. Flagged iff two evaluations differ. The label reads P's K sign and D1 cell and the D1 sign of the K sign's lord L (tatkālika); on a cell of a piece all three are constant, and every instant of the window lies in a piece where P is in a touched cell, so each label that holds at some instant is evaluated and only those. A sign change of P or of L that leaves the label alone does not raise the key. The rest of the record changes only where another key says so: `lord`, the four booleans and `naisargika` with the K sign (`vargas.<K>.<P>`); `tatkalika` and `compound` with the K sign's lord (`vargas.<K>.<P>`) or a D1 sign (`dignity`, test (a)); `partition` with the D1 partition (`dignity`, test (b)). Vectors (pyswisseph, Lahiri; worked by hand with the BPHS 3.55–3.57 pañcadhā relations, jaimini-misc §3): Chennai 1980-03-16 with an unknown time. The Moon is in Kumbha until 20:04:48 IST and in Mīna after; Saturn (Le 29.94° → 29.86° R) and Jupiter (Le 9.20° → 9.09° R) stay in Leo all day. In Kumbha her lord Saturn stands 7th from her (tatkālika enemy) and is her natural neutral: compound enemy (Śatru). In Mīna her lord Jupiter stands 6th (enemy) and is her natural neutral: Śatru. So `vargas.D1.Mo.dignity` is not listed (`vargas.D1.Mo` and `bodies.Mo.sign` are). Chennai 1980-03-25: the Moon moves Ge 25.35° → Cn 7.71° (Cancer from 08:58:02 IST); in Gemini her lord Mercury (Aq, the 9th: enemy; a natural friend) gives compound neutral (Sama), in Cancer she is in her own sign: `vargas.D1.Mo.dignity` is listed. Sydney 1966-08-16 (33.8688° S 151.2093° E, 58 m, AEST): Venus moves Cn 6.67° → 7.89° and the Moon Cn 16.04° → Le 1.17° (Leo from 22:09:17). Venus's D16 sign is Cancer until 16:15:49 and Leo after (Cancer is movable and counts from Aries: its 4th part, Cancer, then the 5th, Leo, from 7°30′), her D27 sign Cancer until 21:43:55 and Leo after (Cancer is watery and counts from Capricorn: its 7th part, Cancer, then the 8th, Leo, from 7°46′40″). Cancer's lord, the Moon, is in Cancer with her whenever her D16 or D27 sign is Cancer (the 1st from her: tatkālika enemy; a natural enemy: Adhiśatru), and Leo's lord, the Sun, is in Cancer all day (likewise Adhiśatru): `greatEnemy` at every instant, so `vargas.D16.Ve.dignity` and `vargas.D27.Ve.dignity` are not listed. New York 2033-12-11 (40.7128° N 74.0060° W, 10 m, EST): Venus moves Sc 19.38° → 20.64°, the Moon Cn 27.60° → Le 10.14° (Leo from 04:31:52), Mercury in Scorpio all day. Venus's D12 and D27 signs are Gemini until 11:45:32 and Cancer after (at Scorpio 20°: its 8th and 9th twelfths, counted from Scorpio itself; its 18th and 19th twenty-sevenths, counted from Capricorn, Scorpio being watery), her D16 sign Gemini until 23:40:48 and Cancer after (Scorpio is fixed and counts from Leo: its 11th part, then the 12th from 20°37′30″). Gemini's lord Mercury stands with her (tatkālika enemy; a natural friend: Sama), and from 04:31:52 on, before any of the three becomes Cancer, Cancer's lord the Moon stands in Leo, the 10th from her (friend; a natural enemy: Sama): `neutral` at every instant, so none of the three keys is listed. Changed 2026-12-09 (Wave 2A residue, ruling W14): the key was raised whenever P's sign or part or its lord's D1 sign changed, so on Chennai 1980-03-16 the Grahas table and the inspector marked the Moon's Śatru, which holds all day. Changed again (Wave 2A residue, the same ruling): the rule combined every sign the lord could hold in the window with every cell of P (conservative), so on the two days above the enlarged varga's Dignity column marked Venus's Adhiśatru and Sama, which hold all day (the Moon in Leo was combined with Venus's Cancer cells, which she leaves before the Moon arrives, Sydney, or reaches only after the Moon has left Cancer, New York). |
| `vargas.vargottama.<K>.<P>` | Cell walk over K's parts, `val = (floor(x/30) == vargaSign(x, K, settings))`. K's parts refine the signs for every method in vargas §1.3, so the walk is exact. |
| `vargas.<K>.<P>.sameAsD1` (K ≠ D1 of `vargas.charts`; the nine grahas and the Sun-based upagrahas: whether P's K sign is its D1 sign, which the Vargas matrix outlines) | Exact: the walk of the `vargas.vargottama.<K>.<P>` row (K's parts on P's arc, `val = (floor(x/30) == vargaSign(x, K, settings))`) gives both values. It exists for every K of `vargas.charts`, whatever `vargas.vargottama.charts` holds; `vargas.vargottama.<K>.<P>` is unchanged. The Lagna and the special lagnas: always (first table); the time-based upagrahas: their `upagrahas.<u>` row. Vectors (pyswisseph, Lahiri; worked by hand from vargas §2): Chennai 1980-03-15 with an unknown time, Saturn moves retrograde from Vi 0°01′ into Le (05:07:39 IST). Its D2 sign is Cancer all day (Virgo even, its first half the Moon's; Leo odd, its second half the Moon's), its D10 sign Taurus (Virgo even counts from its 9th, Taurus, part 0; Leo odd counts from itself, part 9), its D24 sign Cancer (Virgo even from Cancer, part 0; Leo odd from Leo, part 23): none is Leo or Virgo, so `vargas.D2.Sa.sameAsD1`, `vargas.D10.Sa.sameAsD1` and `vargas.D24.Sa.sameAsD1` are not listed. Chennai 1980-03-25: the Moon moves Ge 25.35° → Cn 7.71°; her D2 sign is Cancer all day (Gemini odd, its second half the Moon's; Cancer even, its first half the Moon's), her D1 sign from 08:58:02 IST: `vargas.D2.Mo.sameAsD1` is listed and `vargas.D2.Mo.sign` is not. Changed 2026-12-09 (Wave 2A residue, ruling W14; U8a): "same sign as D1" was decided only for the vargas of `vargas.vargottama.charts` (D9 by default), so the Matrix outline of the other vargas had no key and was marked from the D1 sign alone (Saturn's D2, D10 and D24 on 1980-03-15). |
| `vargas.shashtiamsa.<P>` | Cell walk over D60 parts, `val =` the vargas §5.1 number |
| `vargas.shashtiamsa.<P>.nature` (the vargas §5.1 nature alone, benefic or malefic under `vargas.shashtiamsa.natureSource`; nine grahas and Sun-based upagrahas) | Exact: cell walk over D60 parts, `val =` the nature. Listed only when the walk gives both natures: a graha whose number changes between parts of one nature keeps `vargas.shashtiamsa.<P>` and not this key, so a surface that shows the nature alone marks it only when the nature can change. Vector (pyswisseph, Lahiri, Santhanam natures, §5.1 table), Chennai 1980-03-15: Mars #12 Purishaka → #11 Maya, Mercury #31 Mrityu → #30 Gulika, Venus #31 → #32 Kaala → #33 Davagni, all malefic: the number keys, not the nature keys. The Sun #59 Bhramana (M) → #58 Payodhi (B) → #57 Amrita (B), the Moon #5 … #35 (benefic and malefic parts): both keys. Jupiter, Saturn, Rahu and Ketu keep one number: neither key. Changed 2026-12-10 (Wave 2A residue, ruling W14): the nature was read from the number key, so a surface that shows the nature marked it on every graha whose number moved. |
| `upagrahas.gulika`, `upagrahas.mandi`, `upagrahas.kaala`, `upagrahas.mrityu`, `upagrahas.ardhaprahara`, `upagrahas.yamaghantaka` (the whole record: `lon`, `instantJdUt`, `portion`, `night`, or `null`; jaimini-misc §9.2–§9.4), and for their points X (Gk, Md, Kl, Mr, Ap, Yg) and `K ≠ D1`: `vargas.<K>.<X>.sign` and `vargas.<K>.<X>.sameAsD1` | Exact. A record reads only the Vedic day of the birth and whether the birth is before that day's sunset, so it takes one value per day or night portion the window touches. The values: at every point of the day walk (UT-7.1(c)), closed under each point's own sunset and next sunrise, the record computed as the chart computes it (jaimini-misc §9.2–§9.4: `upagrahasFromDay` of that point, its Vedic day read as the strength keys read it, with the shift of the clock at the sunrise that began it, UT-10.7); a record that is `null` there (a day without day parts or a night without a next sunrise, §9.4) is the value `null`. The record key is flagged iff two values differ; `vargas.<K>.<X>.sign` iff two values of `vargaSign(lon, K, settings)` differ, and `vargas.<K>.<X>.sameAsD1` iff two values of `floor(lon/30) == vargaSign(lon, K, settings)` differ (`null` for a `null` record, a value of its own). Each key only when the working chart has its field. `vargas.<K>.<X>` (the whole position, with its continuous `vargaDeg`) stays always flagged (first table). Vector (pyswisseph, Lahiri; worked by hand from jaimini-misc §9.2–§9.3 with the default points, Gulika at the start of Saturn's part, Kāla at the middle of the Sun's): Chennai 1980-03-16 with an unknown time touches three portions: Saturday night (sunset 1980-03-15 18:15:57 IST; night parts from the 5th weekday lord counted from Saturn, Mercury: Me Ju Ve Sa Su Mo Ma), Sunday day (sunrise 06:19:15 IST, sunset 18:16:02: Su Mo Ma Me Ju Ve Sa) and Sunday night (Ju Ve Sa Su Mo Ma Me). Gulika rises at Sc 6.72° (22:47:12, Saturn's 4th night part), Cn 19.16° (15:16:51, the 7th day part), Li 16.63° (21:16:41, the 3rd night part): D2 Cancer, Leo, Cancer (Scorpio even, first half the Moon's; Cancer even, second half the Sun's; Libra odd, second half the Moon's), never its D1 sign, so `vargas.D2.Gk.sameAsD1` is not listed and `vargas.D2.Gk.sign` is. Kāla rises at Sg 7.57° (01:02:49, the Sun's 5th night part), Pi 15.61° (07:04:03, the 1st day part), Sc 17.83° (23:32:10, the 4th night part): D2 Leo every time, the Sun's half (Sagittarius odd, first half; Pisces even, second half; Scorpio even, second half), so `vargas.D2.Kl.sign` is not listed. Changed 2026-12-09 (Wave 2A residue, ruling W14): the six records and these points' `.sign` and `.sameAsD1` keys were always flagged with the Lagna's, so a time-based upagraha's D2 sign or "same as D1" outline that holds all day was marked as varying. |
| `upagrahas.dhuma`, `upagrahas.vyatipata`, `upagrahas.parivesha`, `upagrahas.indrachapa`, `upagrahas.upaketu` (the point's longitude as shown; jaimini-misc §9.1) | The point's UT-7.1(a) arc (the §9.1 map of the Sun's arc, slope ±1) is not a single value: `u1 ≠ u0`. True on every window, the Sun never standing still. The longitude is a continuous value; it has a key so that a surface that states one row per point reads one key per row, as the time-based upagrahas' keys (the row above) do for their whole records. |
| `upagrahas.<name>.sign` (the same five; the sign of that longitude) | Exact: the walk over signs on the point's arc gives more than one sign. Dhūma, Vyatīpāta, Pariveṣa and Indracāpa change sign together, when the Sun reaches 16°40′ of a sign (λ_Su + 133°20′ ≡ 0 mod 30°; the other three are 360° − Dhūma, that + 180° and 360° − that); Upaketu (λ_Su − 30°) at the Sun's saṃkrānti. Vectors (pyswisseph, Lahiri; Chennai with an unknown time): 1980-03-16, the Sun Pi 1.75° → 2.75°, Dhūma Cn 15.08° → 16.08°: `upagrahas.dhuma` is listed and no `.sign` key of the five; 1980-03-31, the Sun Pi 16.63° → 17.61°: Dhūma Cn → Le, Vyatīpāta Sg → Sc, Pariveṣa Ge → Ta and Indracāpa Cp → Aq, so their four `.sign` keys are listed, and Upaketu's (Aq 16.63° → 17.61°) is not; 1980-03-14, the Mīna saṃkrānti, the Sun Aq 29.76° → Pi 0.76°: `upagrahas.upaketu.sign` alone (Cp 29.76° → Aq 0.76°). Changed 2026-12-09 (Wave 2A residue, ruling W14): the Sun-based points had no key, so the Upagraha card could not mark their rows. |
| `vargas.vimshopaka`, `vargas.amsaGroups` (the whole records, with each score's per-varga `contributions` and each group's `goodVargas`; the latter not under `bphsWithArudha`, above) | Some `vargas.<K>.<P>` or `vargas.<K>.<P>.dignity` is flagged for a graha P present in that record and a K that belongs to any vimśopaka scheme. *Conservative*: a sign change can leave the points unchanged. Under `vimshopaka.horaSpecial` the hora lord is read from the D2 part, which `vargas.D2.<P>` covers (D2 is in every scheme). Since the Wave 2A residue (ruling W14) the rule reads the narrowed `vargas.<K>.<P>.dignity` (the label alone); it stays sound because the vishwa reads only P's K signs and D2 part (`vargas.<K>.<P>`) and the D1 signs of P and of its lords (vargas §7.2 `compound`), and a lord L is itself a graha of the record whose D1 sign change raises `vargas.D1.<L>` (D1 is in every scheme). |
| `vargas.vimshopaka.<S>.<P>` (the `score` of P under scheme S) and `vargas.vimshopaka.<S>.<P>.grade` (its `grade`), for each S and P of `vargas.vimshopaka` | Exact: the score takes more than one value in the window (compared rounded to 1e-6: every score is a multiple of 1/40, so two different scores differ by at least 0.025); the grade, more than one grade. Walk below. |
| `vargas.amsaGroups.<S>.<P>` (P's `goodCount` and `name` under scheme S; not under `bphsWithArudha`, above) | Exact: the walk below, `val = (goodCount, name)` of `amsaGroup` (vargas §8), on P's whole arc: under `ownExaltMt` the group reads P's varga signs only. |
| `tara.<P>`, P ≠ Mo | `bodies.Mo.nakshatra` or `bodies.<P>.nakshatra` is flagged. *Conservative* when both change at the same instant. |
| `tara.Mo` | Never: the Moon's own tārā is always Janma (jaimini-misc §10.2). |
| `avasthas.baladi.<P>` | Cell walk over Bālādi cells, `val =` the jaimini-misc §11.1 name. Mṛta→Mṛta and Bāla→Bāla across a sign start are no change. |
| `avasthas.jagradadi.<P>` (P's jaimini-misc §11.2 state; the nine grahas) | Exact but for the lord's sign: the state `jagradadiAvastha(P, x, signs)` (jaimini-misc §11.2 through §2.4 `dignityOf`) at the midpoint x of every cell that P's arc touches in the walk over P's D1 partition (the `vargas.<K>.<P>.dignity` row's; the signs for Ra and Ke), with the other grahas' D1 signs `signs` of the working chart, except that for the seven grahas under `relationshipMode: panchadha`, when the lord L of the cell's sign is not P and `bodies.<L>.sign` is flagged, L takes every sign it can hold in the window (the Moon: the values of `moonSigns`; another graha: the signs its arc touches) (*conservative*: tatkālika reads L's sign, which may change at another instant than P's). Flagged iff two evaluations differ. Vector: see `avasthas.deeptadi.<P>`. |
| `avasthas.jagradadi` (the whole record) | Some `avasthas.jagradadi.<P>` is flagged. Changed 2026-12-09 (Wave 2A close, ruling W8): it followed `dignity`, which combustion, any war and any sign change raise. |
| `avasthas.deeptadi.<P>` (P's state of the active scheme: `key`, `ruleId`, `restsOnVargaTest`; P of Su … Sa; the nodes' state is always null and has no key) | The state at the midpoint x of every cell P's arc touches, under every combination of the values the other jaimini-misc §11.3.2 inputs can take in the window; flagged iff two evaluations differ. Cells: under `bphs45` the signs; under `phaladeepika3` every sign cut at P's §11.3.5 portion bounds and at every part start of the PD ṣaḍvarga D2, D3, D9, D12, D30 under the pinned default rules (§11.3.5; D1 is the sign). The alternatives: `combust` both values if `dignity.combustion.<P>` is flagged; `retro` both if P's arc holds a station (UT-7.1(a) `ST`: the speed's sign, astro-core §7.1, turns only there); `defeated` both if `dignity.yuddha.<P>` is flagged; the natures of the Moon and of Mercury (read by `malCo` and by B) both if `natures.Mo` resp. `natures.Me` is flagged; each other graha's D1 sign (read by `rel` for the lord of the cell's sign and by `malCo` for the co-tenants) every sign it can hold if `bodies.<G>.sign` is flagged (as in the `avasthas.jagradadi.<P>` row); every other input the working chart's. *Conservative*: an alternative is combined with every other one, though they may hold at different instants. Vector (pyswisseph, Lahiri; worked by hand): Chennai 1980-03-03 with an unknown time. The Moon moves Le 28.46° → Vi 10.28°, waning all day (malefic); all day the Sun, Mercury (retrograde, combust) and Ketu are in Aq, Mars and Jupiter (both retrograde) and Rahu in Le, Venus in Ar, Saturn (retrograde) in Vi. Under `bphs45` Saturn, in Mercury's sign, is Dīna (Mercury a natural friend, 6th from Virgo: tatkālika enemy, compound neutral) until the Moon joins it: Vikala. The Moon is Vikala on both sides (Mars and Rahu in Le, Saturn in Vi), Mars and Jupiter stay Vikala with Rahu after she leaves, the Sun stays Khala (Saturn its great enemy), Mercury Kopa, Venus Duḥkhita: `avasthas.deeptadi.Sa` (and `avasthas.deeptadi`) is the only Dīptādi key. Under `phaladeepika3` none is listed (the Moon Khala in both signs, compound neutral to the Sun and to Mercury, B below 1.75 in every cell). No `avasthas.jagradadi.<P>` either: the Moon is Svapna in Le and in Vi. Jāgradādi vector: Chennai 1980-03-25, the Moon moves Ge 25.35° → Cn 7.71°: Svapna in Mercury's sign (natural friend, Mercury in Aq 9th from Gemini: tatkālika enemy, compound neutral), Jāgrat in her own Cancer; `avasthas.jagradadi.Mo` is listed, and under `bphs45` `avasthas.deeptadi.Mo` (Dīna, then Svastha). A sweep of 240 unknown-time Chennai charts (1980, every 3 days, both schemes and both relationship modes) × 97 known-time charts missed no change; flagged per-graha keys that really change: Jāgradādi 72 of 72, Dīptādi `bphs45` 83 of 94, `phaladeepika3` 87 of 132 (the conservative inputs: a yuddha pair entering the orb, Mercury's or the Moon's nature). Changed 2026-12-09 (Wave 2A close, ruling W8; E7c): `avasthas.deeptadi` was always flagged, so every unknown-time chart marked every Dīptādi state as varying. |
| `avasthas.deeptadi` (the whole record) | Some `avasthas.deeptadi.<P>` is flagged (the scheme is a setting). |
| `dignity` (the whole `DignityResult`) | Any of the four tests below. |
| `dignity.<P>.exalted` (whether P's D1 dignity label `dignity.dignity[P]`, jaimini-misc §2.4 `dignityOf`, is `exalted`: the fact the D1 exaltation arrow draws; the nine grahas) | Exact: a cell walk (UT-7.1(b)) over P's arc (UT-7.1(a)), `val = exalted(P, x)`. `exalted` heads `dignityOf`'s precedence and reads P's longitude alone, never another graha's sign. For P of the seven, `exalted(P, x) = inExaltation(P, floor(x/30), x − 30·floor(x/30), jaimini.dignity.exaltationScope)` (jaimini-misc §2.4: P's exaltation sign, BPHS 3.49–50; under `bphsSplit` the Moon only in Ta [0°, 3°) and Mercury only in Vi [0°, 15°)), on the cells of P's D1 partition (UT-7.1(b), the partition of the `vargas.<K>.<P>.dignity` row). For Ra and Ke, `exalted(P, x) = (floor(x/30)` is the node's exaltation sign under `jaimini.dignity.nodeScheme`) (jaimini-misc §2.3: Ra Ta and Ke Sc under `bphs47` and `bphs47AltOwn`, Ra Ge and Ke Sg under `pvr`), on the signs; never listed under `nodeScheme: 'none'`. Listed iff the walk gives both values: P is exalted for part of the window and not for the rest. `dignity` is listed whenever this key is (test (a) or (b)). Vectors (pyswisseph 2.10.03, Lahiri, mean node, geocentric; worked by hand from jaimini-misc §2.3–§2.4; IR-BT §10.5 EX-D-01 and EX-D-02): Chennai 1987-03-06 with an unknown time: the Moon moves Ta 1.75° → Ta 13.94°, exalted until Ta 3° at 02:25:58 IST and in mūlatrikoṇa after; no other graha stands in its exaltation sign (Su Aq, Ma Ar, Me Aq, Ju Pi, Ve Cp, Sa Sc, Ra Pi, Ke Vi). So `dignity.Mo.exalted` is the one key of the family listed, and `bodies.Mo.sign` is not; under `exaltationScope: 'wholeSign'` the Moon is exalted all day and none is listed. Chennai 1987-09-16: Mercury moves Vi 18.99° → Vi 20.46°, in its exaltation sign all day but past 15°: in mūlatrikoṇa until Vi 20° at 16:23:48 IST and in its own sign after, never exalted. `vargas.D1.Me.dignity` is listed and `dignity.Me.exalted` is not; under `wholeSign` Mercury is exalted all day and is not listed either. No graha of that day has the key (Su Le, Mo Ge, Ma Le, Ju Ar, Ve Vi, Sa Sc, Ra Pi, Ke Vi). Added 2026-12-15 (SCOPE C98): the D1 arrow had no key of its own, and the Vargas surfaces read `vargas.D1.<P>.dignity` for it. That key also moves between two labels neither of which is `exalted`, so on 1987-09-16 the surfaces said that whether Mercury is exalted varies with the birth time, although it is never exalted that day. |
| `dignity.combustion.<P>.orb` (P's combustion orb `orbDeg`; P of Mo, Ma, Me, Ju, Ve) | Exact: `core.combustion.useRetrogradeOrbs` is on, P's direct and retrograde orbs differ, and P's arc holds a station (test (c) below). |
| `dignity.combustion.<P>` (P's combustion record without its orb: `combust`, `measure`, `fellBackToLongitude`; P of Mo, Ma, Me, Ju, Ve, Sa) | `core.combustion.measure = 'kalamsha'`; or P's `combust` differs between two of P's combustion points (test (c) below: the samples `t_0 … t_24` of UT-7.1(a), `U1` included; inside a sample step, P's conjunction with the Sun and P's greatest elongation; and P's stations, each read with P's direct and with its retrograde orb). Exact under the longitude measure with geocentric settings; under topocentric settings two cases stay open (test (c) below: rule B's sub-step form, SCOPE C68, and a station the topocentric speed hides). Under `measure: 'kalamsha'` all six keys are listed without sampling, a known limit (SCOPE C105, which extends C68 by name to these keys): a graha no kālāṃśa orb reaches on the day still says varies (Śani, about 49° of longitude from the Sun all day on Chennai 2024-04-25, is listed). Sampling each graha's flag, as `kalamshaCombustCuts` cuts it, is 2B work, with C33. Never for Su, Ra, Ke, whose records are constant (never combust, no orb). Changed 2026-12-13 (IR-SU Request 16): the samples alone were compared, so under an orb the settings accept a change of `combust` and its return inside one sample step left the key unlisted. Changed 2026-12-13 (Port-C hub review 2, ruling W8): P's orb key flagged it too, so under the default orbs every Mercury or Venus station marked C as varying where `combust` holds all day (Chennai 2024-04-25, test (c)). |
| `dignity.yuddha.<P>` (P's entries in `dignity.yuddha` and `dignity.yuddhaExcluded`: pair, winner, loser, deciding rule, exclusion reason and combust flags; separations, latitudes and magnitudes are continuous; P of Ma, Me, Ju, Ve, Sa) | The per-pair decision of test (d) below flags some pair that holds P: a pair inside the orb all window by its outcome at the samples and the closeness guard; a pair that enters or leaves the orb, or meets under a longitude rule, always (*conservative*). |
| `points.pushkara.<P>` (P of the nine grahas, when `points` exists) | Cell walk over the equal 9-part partition of every sign (UT-7.1(b) "equal varga", N = 9: `partIndex(d, 9)` whatever the D9 method), `val =` points §6 `pushkara`. Exact. |
| `karakas.<role>` (the grahas assigned to `role`, one of `karakaNames(scheme)`: AK, AmK, BK, MK, PiK, PK, GK, DK, or `MK/PK`), `karakas.karakamsha` (the kārakāṃśa candidates: graha and D9 sign) | Exact, in time order (state walk, UT-7.1(d), D1): `[U0, U1)` cut where a participant (jaimini-misc §6.1: Su–Sa, Ra under `eight`) changes sign or D9 part, and where two participants' advancements cross: `h = adv_p − adv_q` (Rahu `30 − d`) changes sign between two grid points of a piece on which both signs hold (bisected, 50 halvings; under `tiePrecision: arcsecond` also where `h = ±1/3600`). At each piece's midpoint `charaKarakas` gives the roles and `karakamshaOf` the candidates. Under `arcsecond`, a piece whose midpoint holds a pair within 1″ also gives the assignments with that pair tied and in both orders (conservative). Vectors (pyswisseph, Lahiri, `eight`): Chennai 1980-03-15, Saturn (Vi 0.02°, retrograde) enters Le at 05:07:39 IST and its advancement goes from 0.02 to 29.99, above Rāhu's 25.59 (Le 4.41°): AK Rāhu, then Saturn, and the kārakāṃśa Ta (Rāhu's D9: Leo fixed, from Ar, part 2) then Sg (Saturn's: part 9): `karakas.AK` and `karakas.karakamsha` listed. Chennai 2010-04-05, 1990-06-10 and 1995-01-20: the Moon passes other kārakas, so `karakas` and some roles are listed, while the AK and the kārakāṃśa hold all day (`karakas.AK`, `karakas.karakamsha` not listed). |
| `karakas.<P>.advancement` (P a participant: the degrees its rank reads) | P's arc is not a single value (`lo ≠ hi`): a continuous value. |
| `karakas` (the whole `KarakasResult`) | Some key above is flagged. Changed 2026-12-10 (Wave 2A residue, ruling W14): the record had one key, flagged by three conservative tests (a participant changing sign, a pair whose advancements could cross, the AK's D9 sign), so the Jaimini page marked every role on a day only the Moon's rank changed. |
| `arudhas.<K>.A<n>` (pada n's sign and whether the 10th was taken, `exceptionApplied`), `arudhas.<K>.A<n>.lord` (`lordUsed`), `arudhas.<K>.UL` (`ul` and `ulHouse`), `arudhas.<K>.colord.scorpio` and `.colord.aquarius` (the resolution's `lord` and `rule`), for every K of `arudhas.byVarga` (D1 is the top-level set) | State walk of K (UT-7.1(d)). The places: each graha's K sign and `vargaDeg` at the midpoint (D1: sign and degrees); on each, `coLordFromPlaces` and, with each sign L of Λ, `arudhaSetFromPlaces(L, places)`. Co-lord rule 5 (and its fallback) reads `vargaDeg`, which moves on the piece: when either resolution at the midpoint is decided so, the places at `ta + 1e-9`, at `tb − 1e-9` and at the grid points inside also give values (paired with every L of the piece's Λ: conservative). Vector (pyswisseph, Lahiri, D1): Chennai 1980-03-15, Scorpio's co-lords Mars (Le) and Ketu (Aq) tie on rules 0–4 until Saturn enters Leo at 05:07:39 IST (rule 1: Mars then has three co-tenants, Ketu two): `arudhas.D1.colord.scorpio` listed; every `A<n>`, `.lord` and `UL` of D1 listed (the Lagna passes every sign). |
| `arudhas` | Some `arudhas.*` key is flagged. |
| `argala.<R>` (the whole `ArgalaAtReference` at reference R, 1–12 or `AL`) and `argala.<R>.<a>/<b>` (its entry for the pair of houses a/b, as `houses.join('/')`), when the chart has `argala` | State walk of D1 (UT-7.1(d)), cut also where `e = u_Mo − u_Su` reaches a multiple of 180° (the Moon's nature, functional §1.2). On each state: the D1 signs; the natures at the midpoint (`computeNatures`; the nodes malefic, points §7.3), with Mercury's both ways when its nature came from the `nearest` tie-break (`mercury-tie-nearest`, `-equidistant`: that distance moves on the piece; conservative); for each L of Λ the ĀL is pada 1 of `arudhaSetFromPlaces(L, places)` with the place variants of the `arudhas` row; `computeArgala`. On a full day below the polar circle (|φ| < 90° − ε) every key is listed: the Lagna passes every sign, and with it every house's second, fourth and eleventh. Beyond it the Lagna misses the signs that never rise (the Lagna walk, UT-7.1(d)). |
| `argala` | Some `argala.*` key is flagged. |
| `ashtakavarga.bav.<P>.<s>`, `ashtakavarga.trikona.<P>.<s>`, `ashtakavarga.ekadhipatya.<P>.<s>` (P of Su–Sa, s = 0–11), `ashtakavarga.sav.<s>`, `ashtakavarga.trikona.<P>.total`, `ashtakavarga.ekadhipatya.<P>.total`, `ashtakavarga.prastara.<C>` (C a contributor, Su–Sa or As: its rows in all seven prastāras), `ashtakavarga.prastara.<P>.<C>.<s>` (one cell of those rows: P's prastāra, C's bindu in sign s; IR-AV §6.5, ruling C9), `ashtakavarga.pinda.<P>.rasi`, `.graha`, `.shodhya` | State walk of D1 (UT-7.1(d)): `computeAshtakavarga` with each state's D1 signs and each L of Λ as the Lagna's. A raw BAV total has no key: each contributor gives its fixed count of bindus wherever it stands (strength §A3), so the totals never move. Vectors (pyswisseph, Lahiri): Chennai 1980-03-15 (Saturn Vi → Le at 05:07:39 IST, no other graha changes sign): of the per-contributor keys `prastara.<C>` only `prastara.As` and `prastara.Sa`; 1980-03-16 (the Moon Aq → Pi at 20:04:48 IST): of the per-contributor keys only `prastara.Mo` and `prastara.As`. Per cell: 1980-03-15 lists 40 of Saturn's 84 cells and all 84 of the Lagna's; 1980-03-16 lists 50 of the Moon's and all 84 of the Lagna's (IR-AV §10.5). |
| `ashtakavarga` | Some `ashtakavarga.*` key is flagged. Changed 2026-12-10 (Wave 2A residue, ruling W14): always flagged as a whole; no value had a key. |
| `dignity.aspects.<X>.full` (the grahas casting a full dṛṣṭi on X's sign) and `dignity.aspects.<X>.partial` (the grahas casting a partial one, with its grade), X of the nine grahas and As | State walk of D1 (UT-7.1(d)): `grahaAspects` of the state's D1 signs (jaimini-misc §4, BPHS 26.2–5), read on X's sign (As: each L of Λ); X never aspects its own sign. Vector (pyswisseph, Lahiri): Chennai 1980-03-16, the Moon Aq → Pi at 20:04:48 IST: Jupiter's Le loses her full dṛṣṭi (the 7th from Aq; from Pi the 6th casts none), so `dignity.aspects.Ju.full` is listed; Venus's Ar loses her ¼ (the 3rd from Aq), `dignity.aspects.Ve.partial`; the Sun's Pi receives none from her either way and nothing else changes sign: neither Sun key. Changed 2026-12-10 (Wave 2A residue, ruling W14): the renderer paired the day's signs of each graha against the clock. |
| `vargas.<K>.occupants.<s>` (the nine grahas whose K sign is s, s = 0–11), for every K of `vargas.charts` | State walk of K (UT-7.1(d)). Vector: Chennai 1980-03-16, D1: `occupants.10` (Aq) and `occupants.11` (Pi), the Moon's two signs, and no other D1 sign. |
| `natures.Mo` (only when `chart.natures` exists, as every `natures.*` key) | Let `e(t) = norm360(λ_Mo(t) − λ_Su(t))` (chart bodies). Let `k = 1` if `e(U0) < 180`, else `k = 2`. Flagged iff `transitionAfter(e, 180·k, U0) < U1` (the functional §1.2 boundary: 180° is waning). |
| `natures.Me` | Any of the three tests below. |
| `natures.<other>` | Never: those natures are fixed (functional §1.2). |
| `strength.shadbala.<C>.<P>` (P of the seven grahas; C a `ShadbalaPlanet` value: `uchcha`, `saptavargaja`, `ojayugma`, `kendradi`, `drekkana`, `sthana`, `dig`, `natonnata`, `paksha`, `tribhaga`, `abda`, `masa`, `vara`, `hora`, `ayana`, `yuddha`, `kala`, `cheshta` (with `cheshtaKendra`), `naisargika`, `drik`, `total` (with `rupas` and `ratio`), `required`), `strength.shadbala.saptavargaja.<V>.<P>` (V of D1, D2, D3, D7, D9, D12, D30: P's entry of `saptavargajaByVarga`), `strength.ishtaKashta.<P>` (`ishta` and `kashta`); and the same keys without `.<P>` (the row of seven) | Only when `strength.shadbala` is not null. The key without `.<P>`: some graha's key of that value is flagged. Each graha's key: the strength keys paragraph after the table. Never `naisargika` or `required` while the record exists at every instant of the window. |
| `strength.ahargana` (the Kāla context's `ahargana`, strength §B3.4) and `strength.moonPakshaBenefic` (the context's `moonPakshaBenefic`: whether the Moon's own Pakṣa bala takes x or 60 − x, §B3.2) | Only when `strength.shadbala` is not null. The strength keys paragraph after the table (*The context*). |
| `panchanga.tithi`, `panchanga.karana`, `panchanga.yoga` | `elementsInWindow(el, U0, U1, B).length > 1`, with `B` = chartGeo for tithi and karana and calendar for yoga (panchanga §8) |
| `panchanga.nakshatra` (index, pada, lord) | `elementsInWindow('pada', U0, U1, chartGeo).length > 1`. Always true. |
| `panchanga.moonSign` | With topocentric off: same as `bodies.Mo.sign`. With topocentric on: `elementsInWindow('moonRashi', U0, U1, chartGeo).length > 1`. |
| `panchanga.sunSign`, `panchanga.paksha`, `panchanga.masa`, `panchanga.year`, `panchanga.ayana`, `panchanga.ritu` | `F(U0) ≠ F(U1)`, with `F` the panchanga module's own function for that field, called as `birthPanchanga` calls it (`amantaMonth`/`purnimantaMonth`, `yearInfoAt`, `ayanaAt`, `rituAt`, paksha of the tithi index, the `sunRashi` index on chartGeo). `F` is the record's discrete fields: for masa the amānta name, adhika and kṣaya-follows flags and the pūrṇimānta name and adhika flag, plus the month's start compared within 1e-3 d (two root searches of the same new moon differ by noise); for year the Śaka, both Vikrama years, Kali, the three saṃvatsara names and the running Jovian year. See the note after the table. |
| `panchanga.vara`, `panchanga.sun`, `panchanga.dayNight` | Day walk (UT-7.1(c)): the vāra of the day's sunrise, the triple `(sunrise, sunset, nextSunrise)`, and the panchanga §8 day/night class take more than one value over `P`. Polar with no sunrise in reach: one point, so not flagged (E15-V14). |
| `panchanga.topocentric` (when present) | On the chart (topocentric) functions: a cell walk over padas on λ_Mo's arc, or over karaṇas (6°) on the elongation arc `[E(U0), E(U1))`, or over yogas on the calendar-basis sum arc `[Y(U0), Y(U1))`, touches more than one cell. E and Y only increase. |

**Viṃśopaka walk** (the table's per-graha rows: `vargas.vimshopaka.<S>.<P>`, its `.grade`, and
`vargas.amsaGroups.<S>.<P>`). The score of P is a function of λ_P and of the D1 signs of the seven grahas: each
varga's sign, the D2 part under `horaSpecial`, and the tatkālika relation, which reads the D1 signs of P and of the
lord of P's varga sign (vargas §7.2, §1.5.3).
- *Pieces.* Split `[U0, U1)` at every instant at which one of the seven grahas changes D1 sign. The Moon: the starts of
  `moonSigns` after the first. Another graha G whose `bodies.<G>.sign` is flagged: cut G's arc at its stations (UT-7.1(a)
  `ST`) into pieces on which λ_G is monotonic; in each piece G reaches each sign start `30·g` it crosses once, at the
  instant found by the UT-7.1(a) bisection (40 halvings; the new sign holds from that instant, exact-first). In each
  piece the seven D1 signs are constant: read them at the piece's midpoint.
- *Cells.* The union partition of the vargas of the four schemes: each sign split at every part boundary of every member
  varga under its configured method (UT-7.1(b) table; vargas §1.3). On it every member varga's sign and the D2 part are
  constant.
- *Walk.* In each piece, P's arc over the piece (UT-7.1(a) from λ_P at the piece's two ends and the stations inside it;
  the whole-window arc when there is one piece) touches cells (UT-7.1(b)). At each touched cell's midpoint `x`,
  evaluate `vimshopakaForPlanet(P, x, S, d1)` (vargas §7.3), with `d1` the piece's D1 signs and P's own D1 sign that of
  `x`. The values are those of every touched cell of every piece.
- Changed 2026-12-09 (Wave 2A engine pass; QA U8a f3/f4): only the coarse keys existed, so the view marked a score
  "may change" whenever a varga sign under it moved, also where the score did not (Ṣaḍvarga Su and Ve, Chennai
  1980-03-15: 16 of 84 scores, grades and groups marked, none of them moving). The per-graha keys name the scores,
  grades and groups that the day really moves; the coarse keys still cover the records' breakdowns.
- Changed 2026-12-09 (Wave 2A engine QA): this paragraph sat inside the Conditional table, which cut the table in two
  (the rows from `tara.<P>` on rendered as text); it now follows the table's last row.

**Strength keys** (the table's `strength.shadbala.*` and `strength.ishtaKashta.*` rows; strength §B1–§B8). Read only
when the working chart's `strength.shadbala` is not null.
- *The record's existence.* The strength §B3.0 test (the record is null unless the Vedic day has its parts, a sunrise,
  a sunset and a vāra, and a birth at or after the sunset has a night with a next sunrise) is evaluated at every point
  of the day walk (UT-7.1(c)), closed also under each point's `vedicDayAt` sunset and next sunrise. Each point's day is
  read as the chart at that instant reads it (UT-10.7): `vedicDayAt(p)` with the date-line shift of the birthplace
  clock at `sunriseBefore(p)` (the shift of the clock at p when there is none; in `fixedOffset` and `lmt` mode the one
  shift). If the test does not hold at every point, every key is flagged, `naisargika` and `required` included, and
  `strength.ahargana` and `strength.moonPakshaBenefic` with them: the record exists at some birth times only. The rest of this paragraph assumes it holds at every point.
- *Never*: `naisargika` (BPHS 27.14: a constant per graha) and `required` (a constant per graha under the setting).
- *Always*, each for its reason: `uchcha` (λ_P moves), `kendradi` (P's house from the Lagna, which passes every sign
  within the day), `sthana` (holds both), `dig` (the Lagna and the MC), `natonnata` (the hour angle) except Mercury's,
  which is 60 at every hour, `paksha` (the elongation moves), `tribhaga` (each of the day's and night's six parts falls
  in the window and gives its lord 60, the others 0) except Jupiter's, which is 60 at every hour (*conservative*
  where the window misses a whole part, a polar edge), `hora` (each lord holds three or more of the 24 horās),
  `ayana` (the declination moves), `kala` (holds natonnata and paksha), `cheshta` (the motion and the mean longitudes
  move; for the Sun and the Moon their ayana and paksha) except the Sun's and the Moon's under
  `sunMoonCheshta = raman`, which are 0, `drik` (the aspect values read moving longitudes), `total`, `ishtaKashta`
  (reads uchcha and cheshta).
- *By a walk* (UT-7.1(b) on P's arc; exact unless marked):
  - `ojayugma.<P>`: the Parashari D9 parts (they refine the signs), `val =` strength §B1.3 of the cell's midpoint.
  - `drekkana.<P>`: the three equal parts of each sign, `val =` §B1.5 under `drekkanaOrder`.
  - `saptavargaja.<V>.<P>`, in time order: the window is cut into pieces on which the sign the score reads for the
    lord L of P's V sign is constant for every graha (under `temporalBasis = d1` its D1 sign: the viṃśopaka walk's
    pieces; under `eachVarga` its V sign: `[U0, U1)` cut at every instant at which one of the seven grahas reaches a
    boundary of V's Parashari parts, found as the viṃśopaka walk finds a sign start, on the monotonic pieces of its
    arc), with the seven longitudes read at each piece's midpoint. On each piece, the cells are the union of the seven
    vargas' Parashari parts, cut also at P's moolatrikoṇa degree bounds under `moolatrikonaScope = d1Degrees`; at the
    midpoint x of each cell that P's arc over the piece touches (as in the `vargas.<K>.<P>.dignity` row), the §B1.2
    score of V with P at x and the piece's longitudes for the others. Exact: the score reads P's V sign and D1 degree
    and L's D1 (or V) sign, constant on a cell of a piece.
  - `saptavargaja.<P>` (the total, the sum of the seven scores), in time order: on pieces on which the sign every
    score reads for every lord is constant at once (under `temporalBasis = d1` the pieces above; under `eachVarga`
    `[U0, U1)` cut at every instant at which one of the seven grahas reaches a boundary of the Parashari parts of any
    of the seven vargas), at the midpoint x of each cell of the union partition above that P's arc over the piece
    touches, the sum of the seven §B1.2 scores with P at x and the piece's longitudes for the others. Flagged iff two
    sums differ. Exact: on a cell of such a piece all seven scores are constant, so the sums are every total the window
    holds. The per-varga keys are unchanged, so a day on which two parts change at one instant and cancel lists them
    and not the total.
    - Vectors (pyswisseph, Lahiri; worked by hand from strength §B1.2 with the BPHS points and the defaults; each
      checked against the oracle's own Ṣaḍbala at the 1 441 minutes of the day): Chennai 1980-03-15 with an unknown
      time. Mercury moves retrograde from Aq 15.02° to Aq 14.58° and reaches 15° at about 01:12 IST. Aquarius is odd:
      above 15° its D2 is the Moon's horā (Cancer), the Moon in Aquarius with him (the 1st: tatkālika enemy; a natural
      enemy: great enemy, 2), below 15° the Sun's (Leo), the Sun in Pisces, the 2nd (friend; a natural friend: great
      friend, 20); its D12 part 6 counted from Aquarius is Leo (the Sun: 20), part 5 Cancer (the Moon: 2). The other
      five scores hold (D1 4, D3 30, D7 20, D9 4, D30 4), so the total is 84 all day: `saptavargaja.D2.Me` and
      `saptavargaja.D12.Me` are listed, `saptavargaja.Me` is not. Sydney 2062-04-08 (33.8688° S 151.2093° E, 58 m,
      AEST): Venus moves Aq 8.97° → 10.09° and reaches 10° at about 22:11. Her D3 lord goes from Saturn (Aquarius; in
      Gemini, the 5th: enemy; a natural friend: neutral, 10) to Mercury (Gemini; in Aries, the 3rd: friend; a natural
      friend: great friend, 20); D9 (Aquarius counts from Libra) from Sagittarius (Jupiter in Cancer, the 6th: enemy;
      a natural neutral: enemy, 4) to Capricorn (Saturn: 10); D12 from Taurus (her own: 30) to Gemini (Mercury: 20);
      D30 (odd sign) from Saturn's 5°–10° (10) to Jupiter's 10°–18° (4). +10 +6 −10 −6: 89 all day, and
      `saptavargaja.D3.Ve`, `.D9.Ve`, `.D12.Ve` and `.D30.Ve` are listed, `saptavargaja.Ve` is not.
    - Changed 2026-12-10 (Wave 2A residue, ruling W14): the total was flagged whenever a per-varga key was
      (*conservative*: two parts that change at one instant could cancel), so the Components card marked Mercury's
      Saptavargaja on the e2e chart (Chennai 1980-03-15), 84.00 all day. A sweep of 100 days found one such day under
      the defaults and 5 under `eachVarga` with `allVargasSign`.
    - Vectors (pyswisseph, Lahiri; worked by hand from strength §B1.2, the default `temporalBasis = d1`, BPHS points):
      see the strength keys vector below for Chennai 1980-03-16. London 2038-11-23 (51.5074° N 0.1278° W, 11 m,
      GMT): Mars moves Li 29.59° → Sc 0.29° (Scorpio from 14:06:53) and keeps D2 Cancer (Libra odd, its second half
      the Moon's; Scorpio even, its first half the Moon's); the Moon, its lord, moves Vi → Li at 22:25:19. She is the
      12th from his Libra, then the 11th and the 12th from his Scorpio: a temporal friend on every piece, with the
      natural friend a great friend, 20, so `saptavargaja.D2.Ma` is not listed (the Moon in Libra with Mars in Libra,
      the 1st: enemy, neutral 10, never holds). New York 2033-12-11 (EST): Venus (Sc 19.38° → 20.64°) has D12 Gemini
      until 11:45:32 and Cancer after; Gemini's lord Mercury stays in Scorpio with her (the 1st: enemy; a natural
      friend: neutral, 10), Cancer's lord the Moon is in Leo from 04:31:52, the 10th from Scorpio (friend; a natural
      enemy: neutral, 10), so `saptavargaja.D12.Ve` is not listed (the Moon in Cancer, the 9th, under Venus's D12
      Cancer: great enemy, never holds).
    - Changed 2026-12-09 (Wave 2A residue, ruling W14): the lord's D1 (or V) signs over the window were combined with
      every cell of P's arc (*conservative*), so a relation that never holds flagged the varga (the two vectors above).
- *By the lords* (exact): `abda.<P>` and `masa.<P>`: the §B3.4 year and month lords (`aharganaLords`) on each piece of
  the window between the instants at which the place's local mean date `floor(t + 0.5 + λ/360) + k` turns, read at
  the piece's midpoint: the turns of `floor(…)` (`t = n − 0.5 − λ/360`), and those of `k`, the shift of the birthplace
  clock at t (zone mode; the chart reads k at the birth instant), found by the UT-7.1(a) bisection (40 halvings)
  between two samples `t_j`, `t_{j+1}` whose k differ (a step holds at most one clock change); `vara.<P>`: the vāra
  lords of the days of the day walk's points (read as above). Flagged for P iff the lords are more than one and P is
  one of them.
- *The context* (exact): `strength.ahargana`: the count `aharganaLords` gives (under `abdaMasa.aharganaCount`) on
  each piece of the *By the lords* walk, read at the piece's midpoint; flagged iff two pieces differ, that is iff the
  local mean date turns inside the window (`inclusive` adds one to every piece and turns at the same instants).
  `strength.moonPakshaBenefic`: let `e(t) = norm360(λ_Mo(t) − λ_Su(t))` (chart bodies, as the `natures.Mo` row); the
  value turns where e reaches 84° or 264° under `paksha.moonMode = ramanAshtami` (half-open `[84, 264)` benefic) and
  180° or 360° under `byNature` (`e < 180` benefic). With `b` the first of those two angles above `e(U0)` (the smaller
  one plus 360° when there is none), flagged iff `transitionAfter(e, b, U0) < U1`. Never under `alwaysBenefic` (true
  at every instant).
  - Vectors (pyswisseph, Lahiri; strength §B3.4 with λ = 80.2785° E, the local mean date turning at
    `n − 0.5 − λ/360`, 00:08:53 IST): Chennai 1980-03-15, A = 714,404,152,474 until 00:08:53 IST and 475 after (A mod
    360: 34 → 35; A mod 30: 4 → 5, so the Abda and Māsa lords, Saturn and the Moon, hold); 1980-03-16 475 → 476.
    `strength.ahargana` listed on both, and on every Chennai day. A place on the meridian of Greenwich (51.4769° N,
    0° E) in GMT, 2020-01-15: under `jdConversion = julday` the window is `[2458863.5, 2458864.5)` and the local mean
    date turns at its two ends, never inside, so `strength.ahargana` is not listed; under the default `utcToJd`
    (astro-core §4.1) 00:00 UTC is 23:59:59.821 UT1 (UT1 − UTC = −0.179 s), so the date turns 0.179 s after the
    window opens: listed. Chennai 1980-03-09: e 255.73° → 267.38°, 264° at 17:06:14 IST, so
    under `ramanAshtami` the Moon's own value turns from x to 60 − x and `strength.moonPakshaBenefic` is listed; on
    1980-03-23 e reaches 84° at 06:05:20 IST (listed). 1980-03-15 (e 331.52° → 345.53°): not listed under any mode.
  - Changed 2026-12-10 (Wave 2A residue, ruling W14): neither value had a key of its own; the Strength view could
    mark the Ahargaṇa only by `strength`, always flagged, and the Moon's own value under `ramanAshtami` not at all.
- *Yuddha*: `yuddha.<P>`: P is in a pair that test (d) of `dignity` flags (its minimum separation over the window,
  read at the samples and at the turns of the pair's relative speed, comes below the orb). Otherwise P is in no war at
  any instant and its Yuddha bala is 0 all day; in a war its share reads the pair's balas, which move.
  *Conservative*: a pair excluded from war all day (astro-core §7.4) gives no Yuddha bala.
- Vector (pyswisseph, Lahiri; worked by hand from strength §B; Chennai 1980-03-16 with an unknown time, the record
  defined all day): the window holds the sunrise of the 16th (about 06:19 IST), so the vāra is Śanivāra before it and
  Ravivāra after, and `vara.Sa` and `vara.Su` are the only `vara` keys; no star-planet pair comes within 1° (Mars and
  Jupiter, the closest, stay about 4° apart), so no `yuddha` key; the local mean date turns at 00:08:53 IST, between
  two days that begin no new 30-day month or 360-day year, so no `abda` or `masa` key; Jupiter (Le 9.20° → 9.09°,
  D9 Gemini) keeps 30 in Ojayugma (`ojayugma.Ju` absent) and Saturn (Le 29.94° → 29.86°) keeps every Saptavargaja
  sign and lord relation (`saptavargaja.Sa` absent), while the Sun's D2 lord, the Moon, moves from the 12th from him
  (friend; with natural friend: great friend, 20) to his own sign (the 1st: enemy; friend + enemy: neutral, 10), so
  `saptavargaja.D2.Su` is listed; `natonnata.Me`, `tribhaga.Ju`, `naisargika` and `required` are absent and `sthana`,
  `dig`, `kala`, `cheshta`, `drik`, `total` and `ishtaKashta` present.
- Changed 2026-12-09 (Wave 2A residue, ruling W14): Strength had the one key `strength`, always flagged, so the
  Components card marked Naisargika and Required, constants per graha, as varying with the birth time.

Note on `bodies.<P>.motion` (E15 fix round 2):
- For Me–Sa, `retrograde` changes only at a station, which `ST` holds. `stationary` is a threshold on `|v|` and
  changes without one, at `|v| = θ_P`. At the default fraction (0.05), Mercury turns stationary about 10 h before
  its station (2024-04-01: from 12:17 UT; the station is at 22:14 UT, astro-core §7.1).
- Changed 2026-12-07 (E15 fix round 2): the row compared the samples `t_0 … t_23` only, so a turn in the last step
  was missed: Sydney 2024-04-01 (Me is stationary from 23:17 AEDT, the working chart is not) and New Delhi
  2026-12-11 (Ju is stationary at 23:59 IST). About 0.2% of dates in any zone (adversarial review probe: 10 of 246
  threshold crossings of Me–Sa in 2020–2029 fall in the last IST hour). Now `t_24 = U1` is compared too. A turn
  exactly at `U1` is the one false positive (conservative). Both dates are T4 edge cases.
- Between two samples, the pair could turn and turn back only if `|v|` crosses `θ_P` twice inside one step
  (≤ 50/24 h) with no station. Then either `|v|` dips below `θ_P` (so `v` has an extremum with `|v| < θ_P`), or
  `|v|` rises above it and falls back (so a whole stretch between two stations with `|v| ≥ θ_P`, which holds an
  extremum of `v`, lasts less than one step).
- Survey over the ephemeris range (1800-01-31 … 2399-11-30, pyswisseph 2.10.03, Lahiri, SWIEPH|SPEED|SIDEREAL;
  every extremum of `v` from a 0.25 d scan, refined):
  - The smallest `|v|` at an extremum is 0.2637 °/d for Ma (0.503 × meanSpeed, a retrograde peak in 1845),
    0.5594 for Me (0.568 ×), 0.6065 for Ve (0.615 ×), 0.1273 for Ju (1.53 ×) and 0.0737 for Sa (2.20 ×).
  - Where `|v| ≤ 1.1 × meanSpeed`, `|dv/dt|` is at most 0.0152 (Ma), 0.1987 (Me) and 0.0424 (Ve) °/d² (0.01 d grid).
    `a_P` is twice that.
  - Over the whole orbit, `|dv/dt|` reaches 0.40 (Ju) and 0.53 (Sa) °/d² (0.05 d grid; the peaks are the Sun's light
    deflection at superior conjunction, where `|v|` is near its maximum).
- So the pair cannot turn and turn back inside a step:
  - Ju and Sa: never. Every extremum lies above meanSpeed ≥ `θ_P` (the fraction is at most 1), and going from
    `θ_P` up to one and back down within one step would need `|dv/dt|` of about 1 °/d².
  - Ma, Me and Ve below fraction 0.49: `θ_P < m_P − a_P·h/2`, with `m_P` the smallest extremum above and
    `h = 50/24/24` d. No extremum lies below `θ_P`, and a stretch above it lasts at least `2(m_P − θ_P)/a_P > h`.
  - From 0.49 on, the threshold can lie just below a retrograde peak. Example: Kathmandu 2020-10-12 under fraction
    0.611276632. Mars is above the threshold from about 01:23 to 01:48 UT, between the hourly samples at 01:15 and
    02:15 UT, which stay stationary (T4 edge case). The third clause catches it. A turn and a return inside one step
    bring both end samples within `a_P·h` of `θ_P`, since `|dv/dt| ≤ a_P` there. The clause flags a little more
    than needed (conservative).
- SE's speed has noise of about 1e-8 °/d (seen at that Mars peak). `a_P·h` (at least 1.7e-3 °/d) absorbs it.
  Near a crossing, the noise makes `|v| − θ_P` change sign many times within a second or less (Ju 2026-12-11
  18:06:20 UT: 41 times within 0.56 s; Sa 2025-07-12 03:31:39 UT: 7 times within 0.05 s; Me 2024-04-01: once). So a
  crossing within about a second of `U0` or `U1` can escape the samples (UT-7 lists this exception).

Note on the `F(U0) ≠ F(U1)` rows:
- Each of these fields changes at most once in a window ≤ 50 h (UT-3): new moons and full moons are 14 days apart,
  Jovian years 361 days, and the Sun's 30° and 60° boundaries are 30 days apart. The counters only move forward,
  so a change and a return within the window cannot happen.
- `F(U1)` uses the panchanga's own boundary searches. A change exactly at `U1` is the one false positive, which
  is conservative.

Tests for `dignity`. It is flagged iff any of these holds:
- (a) `bodies.<P>.sign` is flagged for some graha. That moves the D1 signs, the tatkālika relations, and the graha
  and rāśi aspects.
- (b) For some graha of the seven, the D1 partition walk gives more than one jaimini-misc §2.4 class.
- (c) The combustion record of some graha (astro-core §7.2, strict `<`; its discrete fields `combust`, `orbDeg`,
  `measure`, `fellBackToLongitude`) differs between two of the samples `t_0 … t_24` of UT-7.1(a); or Me or Ve has a
  station in the window while `core.combustion.useRetrogradeOrbs` is on; or some `dignity.combustion.<P>` is flagged
  (below: this adds a change of `combust` and its return inside one sample step). (Under `measure: 'kalamsha'`,
  `dignity` is always flagged, above.)
  - *The combustion points of P* (P of Mo, Ma, Me, Ju, Ve, Sa; the longitude measure). Let `e = wrap180(λP − λSu)` be
    P's signed elongation and `r = vP − vSu` its rate (the chart's longitudes and speeds; astro-core §7.2: P is
    combust iff `|e| < o`, with o P's orb). P's combustion points, in time order, are the samples `t_0 … t_24` and,
    inside a sample step `[t_j, t_j+1]`:
    - *Rule A, a conjunction*: where e has opposite nonzero signs at `t_j` and `t_j+1` with `|e| < 90°` at both, the
      zero of e. There `|e| = 0`, so P is combust there iff its orb there is above 0. (Near ±180° a sign change of e
      is the jump of `wrap180` at an opposition, where P is never combust: no orb exceeds 30°.)
    - *Rule B, a greatest elongation*: where r has opposite nonzero signs at `t_j` and `t_j+1`, the zero of r, with
      P's `combust` read there (astro-core §7.2). Only Mercury and Venus have one: the Moon is always faster than the
      Sun, and Mars, Jupiter and Saturn are always slower. Under topocentric settings (`core.positions.topocentric`;
      SCOPE C68) Mercury's and Venus's step is cut into the state walk's six equal sub-steps (UT-7.1(d) *Grid*: the
      ends `t_j + (t_j+1 − t_j)·k/6`, k = 1 … 5, and the two samples) and the rule is applied to each sub-step: where
      r has opposite nonzero signs at a sub-step's two ends, the zero of r in it; and an inner end where r = 0 is such
      a zero itself. P's `combust` is read at each zero. Under geocentric settings the step's two ends decide, as above.
      The others' r keeps its sign under topocentric settings too: the parallax changes a body's speed by at most about
      2π times its horizontal parallax a day, about 6.5°/d for the Moon (never slower than 11.76°/d) and under
      0.06°/d for Mars and the Sun together (Mars never faster than 0.79°/d, the Sun never slower than 0.95°/d;
      pyswisseph 2.10.03, Lahiri, 1800–2400 every 12 h). Vector (COMPUTED with the engine, and with pyswisseph 2.10.03
      on a 0.5-s scan): New Delhi 2023-10-26, three days after Venus's greatest western elongation, topocentric
      settings. In the step 05:00–06:00 IST Venus's r is positive at both samples (+2.561·10⁻⁴ and +1.588·10⁻⁵ °/d)
      and at the sub-step ends 05:10, 05:20 and 05:30, negative at 05:40 and 05:50: its zeros lie at 05:36:08.5 to
      05:36:21.2 IST and at 05:54:47.6 to 05:54:56.2 IST (bands of sign changes from the speed's numerical noise, as
      IR-SU §4 names), and rule B gives one combustion point in each; the samples alone gave none.
    - *A station of P* (UT-7.1(a) `ST`; the Moon never stations): two readings at the station `ts`, P's `combust`
      with its direct orb and with its retrograde orb (`|e(ts)| < o_direct` and `|e(ts)| < o_retro`: the
      astro-core §7.2 flag with P's retrograde flag set false, then true). The two orbs are those the record applies
      (astro-core §7.2): they differ only under `useRetrogradeOrbs` with P's two columns different, and never for
      Saturn (`saturnOrb` serves both), where the two readings agree.
    Each zero is bisected as a station is (40 halvings; the bracket end with `t_j`'s sign is kept; the midpoint of the
    final bracket).
  - Exact under geocentric settings. Between two consecutive points e keeps its sign (a conjunction is a point, and
    the jump at an opposition lies where P is not combust) and so does r (a greatest elongation is a point; Mercury's
    and Venus's are weeks apart, so a step holds at most one), so `|e|` is monotonic there. P's orb is one value there
    as well: it follows P's retrograde flag, which turns only at a station (astro-core §7.1), and a station is a
    point. So `combust` changes at most once between two consecutive points, and its values next to each point are
    the point's readings: at a station, `|e|` is continuous and the orb is the direct one on the side where P is
    direct and the retrograde one on the other, so the two readings are the flag's values on the two sides. Comparing
    the readings at all the points therefore finds every change in the window, and lists none that does not happen
    (each reading is a strict inequality, which holds near the point too, unless `|e|` there equals the orb exactly).
  - Why the samples alone do not suffice. The orbs `core.combustion.orbs` are any number in [0, 30] (Saturn's
    `saturnOrb` is 15 or 16). With an orb o, P can enter and leave combustion inside one step around a conjunction
    only when e moves by more than 2o in the step (the Moon's moves by about 0.5° in an hour, and by up to about
    1.25° in a step of 50/24 h on a repeated date, at most about 14.4°/d). Around a greatest elongation, where `|e|`
    peaks, P leaves and re-enters combustion inside one step when o lies between the samples' `|e|` and the peak's.
    Under the default orbs neither happens: the Moon would need 24° of elongation in one step, and Mercury's and
    Venus's greatest elongations (about 18° to 28° and 45° to 47°) lie far outside their orbs. Across a station of P
    whose two orbs differ, the flag can change and return inside one step: `|e|` passes the orb of one side before
    the station, and the other side's orb turns the flag back at the station (New Delhi 2024-04-02 below).
  - *Topocentric settings.* Two cases stay open, so the comparison is exact under geocentric settings only. The
    second closes when IR-SU Request 7 and transits §12 item 7 land (the chart's R flag and UT-7.1(a)'s `ST` then read
    the geocentric speed); the first stays a known limit (SCOPE C68). (1) Near a greatest elongation the parallax can
    turn the chart's r more than once inside one step (IR-SU §2.11), so `|e|` can have a local minimum there as well
    as its maximum. Rule B's topocentric form reads r's sign at the six sub-steps' ends: it finds every zero of r that
    is alone in its sub-step, and with it the extreme of `|e|` there, but two zeros inside one sub-step (ten minutes on
    a 24-hour window) leave its ends with one sign and are not seen, so it is not provably exact. (2) Near a station of
    P the chart's R flag, which picks P's orb under `useRetrogradeOrbs`, reads the topocentric speed. That speed can
    turn and turn back inside one step while both samples read one sign, so the orb switches and returns where
    neither `ST` nor these points see it (IR-SU Request 16: 2399-04-06 at 40° S 140° E, Venus's orbs {29.5, 30}).
  - Vectors (pyswisseph 2.10.03, Lahiri, geocentric; worked by hand, IR-SU Request 16's three days). New Delhi
    28.6139° N 77.2090° E, 216 m, Asia/Kolkata, an unknown time: the window is 00:00 to 24:00 IST and the samples
    fall on the hour. Each day lists the key named, which the samples alone missed; under the default orbs none of
    the three keys is listed on these days.
    - 2026-12-09, the Moon's orbs {0.1, 0.1} (rule A): e −0.16632° at 06:00 IST and +0.29016° at 07:00 IST, so the
      Moon is not combust at either sample, nor at any other; the new moon at 06:21:51.49 IST; combust from
      06:08:42.9 to 06:35:00.1 IST: `dignity.combustion.Mo`. The engine (Swiss Ephemeris 2.10.04, whose ΔT
      for 2026 differs from 2.10.03's) puts each instant about 0.4 s earlier; on the two 2399 days below it agrees
      with these figures within 1 ms.
    - 2399-04-29, Venus's orbs {0.03, 0.03} (rule A): e +0.03243° at 11:00 IST and −0.03447° at 12:00 IST, not
      combust at any sample; the inferior conjunction at 11:29:05.014 IST; combust from 11:02:10.786 to
      11:55:59.265 IST: `dignity.combustion.Ve`.
    - 2399-11-18, Mercury's orbs {22.738147, 22.738147} (rule B): e 22.73814491° at 18:00 IST and 22.73812776° at
      19:00 IST, combust at every sample; r +7.142·10⁻⁴ °/d and −1.540·10⁻³ °/d there; the greatest elongation at
      18:19:02.436 IST, e 22.73814964°, not combust; not combust from 18:04:48.937 to 18:33:17.002 IST:
      `dignity.combustion.Me`.
  - Vectors of a station (pyswisseph 2.10.03, Lahiri, geocentric; worked by hand: the station is the zero of
    Mercury's sidereal speed, bisected; Mercury's orb is the direct one while its speed is ≥ 0 and the retrograde one
    while it is < 0; a 1-s scan of the station's step and a 10-s scan of the day check the flag). Each is an unknown
    time with the window 00:00 to 24:00 IST.
    - Chennai 13.0878° N 80.2785° E, 2024-04-25, the default orbs (Mercury 14/12, `useRetrogradeOrbs` on). Mercury's
      direct station is at 18:24:52.824 IST, with `|e|` 19.8233° there (19.0520° at 00:00 IST, 20.0475° at 24:00).
      Both readings are false, and Mercury is not combust all day, while its orb turns from 12° to 14°:
      `dignity.combustion.Me.orb` is listed, `dignity.combustion.Me` is not.
    - New Delhi 2024-04-02, Mercury's orbs {14.57, 12} (direct, retrograde). Mercury's retrograde station is at
      03:43:42.162 IST (astro-core §7.1), and `|e|` falls all day: 14.70417° at 00:00 IST, 14.582237° at 03:00,
      14.552354° at the station, 14.541182° at 04:00. Mercury is combust at no sample (`|e|` above 14.57 while it is
      direct, above 12 while it is retrograde). The station's readings are combust (direct orb) and not combust
      (retrograde orb): Mercury is combust from 03:17:54.907 IST to the station, and `dignity.combustion.Me` is
      listed. Under the default orbs both readings are false (14.552354 ≥ 14) and the key is not listed.
  - Changed 2026-12-13 (IR-SU Request 16): this test compared the samples alone, on the claim that between two
    samples a graha cannot enter and leave combustion. That holds for the default orbs only (the Moon would need 24°
    of elongation in one step), not for every orb the settings accept.
  - Changed 2026-12-13 (SCOPE C68): under topocentric settings rule B read the sign of r at the samples only, and
    so missed both zeros where the parallax turns r twice inside one sample step.
  - Changed 2026-12-13 (Port-C hub review 2, ruling W8): a station of P was not a combustion point; instead P's orb
    key flagged `dignity.combustion.<P>`. That listed the key wherever the orb turns, so under the default orbs every
    Mercury or Venus station marked C as varying, and with it the Dīptādi state (its `combust` input), where `combust`
    holds all day (Chennai 2024-04-25 above).
  - The orb alone has its own key, `dignity.combustion.<P>.orb` (the `orbDeg` of P's combustion record), for P of
    Mo, Ma, Me, Ju, Ve. It is flagged iff `core.combustion.useRetrogradeOrbs` is on, P's two orbs differ
    (`core.combustion.orbs.<P>.direct ≠ .retrograde`: Mercury 14/12 and Venus 10/8 by default), and P's arc holds a
    station (UT-7.1(a) `ST` not empty). Exact: the orb follows P's retrograde flag (astro-core §7.2), which turns
    only at a station, and at a station it takes both values in the window. Never for Saturn (its one
    `core.combustion.saturnOrb` serves both columns), the Sun, Rahu or Ketu (no orb), and never under any other
    condition, also where `dignity` is flagged: the distance and the combust flag can move while the orb stays the
    rule's one value at every hour (Jupiter on Chennai 1980-03-16: 11° all day). It is a conditional key under either
    `measure`.
  - The flag alone has its own key, `dignity.combustion.<P>`, for P of Mo, Ma, Me, Ju, Ve, Sa: P's `combust`,
    `measure` and `fellBackToLongitude`. Under the longitude measure it is flagged iff P's `combust` differs between
    two of P's combustion points (above, a station's two readings included); under `measure: 'kalamsha'` always.
    That is a known limit, not an exact rule (SCOPE C105, extending C68 by name to `dignity.combustion.<P>` under
    kālāṃśa): the key does not say whether P's flag can change on the day, so a graha the kālāṃśa orb cannot reach is
    listed too (Chennai 2024-04-25: Śani, about 49° of longitude from the Sun all day, is listed with the other five;
    under the longitude measure the list is empty). Sampling P's flag at the samples and at the instants where
    astro-core §7.2's hour-angle rule switches (as `kalamshaCombustCuts` does) is 2B work, with C33.
    Exact under the longitude measure with geocentric settings (above: `combust` changes at most once between two
    consecutive points). P's orb key does not flag it: where `|e|` at a station lies above both orbs, or below both,
    `combust` holds across the station although the orb turns (Chennai 2024-04-25 above). Chennai 1980-03-16 flags
    only the Moon (14.47° from the Sun at 00:00 IST, 0.27° at 23:59, orb 12°; Ma, Me, Ju, Ve and Sa stay 152–158°,
    17–18.5°, 156–158°, 44.7° and 177–178° away); Chennai 1980-03-03 flags none, Mercury being combust all day
    (6.69° → 4.84°, orb 14°).
  - Changed 2026-12-09 (Wave 2A close, ruling W8; U2 and U3 requests): combustion was covered only by `dignity`, which
    any graha's sign change, any yuddha proximity or any combustion change raises, so the chart and the Grahas table
    marked C as varying for grahas that cannot change (the five on Chennai 1980-03-16). `dignity` keeps covering the
    whole record.
  - Changed 2026-12-09 (Wave 2A close, ruling W8: a fact that varies over the birth day is marked, a fact that
    cannot vary never is): the view marked a graha's orb as changing wherever `dignity` was flagged, e.g. Jupiter's
    11° on Chennai 1980-03-16, where it cannot change. The new key names the orb exactly; `dignity` still covers the
    whole record.
- (d) Some pair eligible for graha yuddha (jaimini-misc §12) has minimum separation below
  `core.grahaYuddha.maxSeparationDeg` somewhere in the window. The separation is `|δ(t)|`, with
  `δ = wrap180(λa − λb)` and its rate `ρ = va − vb` (the chart's longitudes and speeds, astro-core §7.4.3). Its range
  over the window is read at the points `E`, in time order:
  - the samples `t_0 … t_24` of UT-7.1(a) (`t_24 = U1`);
  - in each step `[t_j, t_{j+1}]` where `ρ` has opposite nonzero signs at the two ends, the zero of `ρ` (the
    separation's turn), bisected as a station is (40 halvings, keeping the bracket end whose `ρ` has the sign of
    `t_j`'s; the midpoint of the final bracket). A sample where `ρ` is exactly 0 is itself a turn and already a point.

  The pair **meets** if `δ` has opposite nonzero signs at two consecutive points of `E` where `|δ| < 90°` at both: λa
  passes λb between them. Its minimum separation is then 0; otherwise it is the least `|δ|` over `E`, and its maximum
  is always the greatest `|δ|` over `E`.
  - Between two consecutive points of `E`, `ρ` keeps its sign (below), so `δ` is monotonic: `|δ|` lies between its two
    end values, or falls to 0 between them where the pair meets.
  - A sign change of `δ` with `|δ|` near 180° is the jump of `wrap180` at an opposition, not a meeting. The relative
    motion of two star-planets in one step is below 0.4° (|ρ| at most about 3.8 °/d, Mercury against Venus, over a
    step of at most 50/24 h), so where `δ` changes sign the two points are both within 0.4° of 0° or both within 0.4°
    of ±180°.
  - A step holds at most one zero of `ρ`, except where the Sun's light deflection swings a planet's speed as it passes
    behind the Sun (superior conjunction). Survey (pyswisseph 2.10.03, geocentric, the ten pairs, 1800-01-31 …
    2399-11-30, a 0.02 d scan; every zero bisected, and every scanned extremum of `ρ` within 0.03 °/d of 0 refined on a
    0.0005 d grid): consecutive zeros of one pair are at least 3.80 h apart (Ma–Ju), more than the longest step,
    except one pair of zeros 99 s apart (Ju–Sa, 2285-01-16 03:32 UT, Saturn 0.003° from the Sun's direction and 104°
    from Jupiter), between which `δ` moves 2.2e-5°. Deflection moves an apparent longitude by at most 1.75″ (0.0005°),
    so a turn missed there misplaces the separation by less than 0.001° (UT-7 lists this exception).

  A pair in yuddha over the whole window is flagged too, because its winner can depend on positions.
  - Per graha: `dignity.yuddha.<P>` is flagged iff some pair that holds P is flagged by the per-pair decision below
    (both members of the pair). A graha in no pair this test flags never comes within the orb, so it has no war or
    exclusion at any instant of the window. Per pair (a, b) that this test flags:
    - **Inside the orb all window**: the pair's maximum separation (over `E`, above) is below `maxSeparationDeg`, so
      it qualifies at every instant; and it does not meet, or it meets under `victorRule` `northernLatitude` or
      `brightness`, whose chains read no longitude (astro-core §7.4.4: only `lesserLongitude` and `higherLongitude`
      read the sign of `δ`). The pair's outcome at a sample is its record of astro-core §7.4.5 without the continuous fields: war
      (winner, loser, deciding rule) or exclusion (reason, `combustA`, `combustB`), from the sample's longitudes,
      latitudes, combustion flags (UT-7.1(a) samples, as test (c)) and, under `victorRule: brightness`, magnitudes.
      The pair is flagged iff its outcome differs between two of the samples `t_0 … t_24` (`U1` included); or some
      sample is *close*: a step of the victor chain evaluated at it (the steps before the deciding one, and the
      deciding one) has `|latA − latB| ≤ (Ḃa + Ḃb)·h` (`northernLatitude`) or `|magA − magB| ≤ (Ṁa + Ṁb)·h`
      (`brightness`), with `h = (U1 − U0)/24` and the bounds below; or the chain reaches `brightness` while
      `victorRule` is not `brightness` (the magnitudes are not read then; it needs a latitude tie, which is close
      anyway); or the pair is a samāgama at some sample; or `core.grahaYuddha.excludeCombust` is on and
      `dignity.combustion.<a>` or `.<b>` is flagged.
      The longitude steps cannot turn inside: a pair inside under `lesserLongitude` or `higherLongitude` does not meet,
      so the sign of `δ` holds all window. The record reads the members' combust flags only under `excludeCombust`
      (astro-core §7.4.3, step 1: an exclusion with `combustA` and `combustB`; a war carries no flag, and a samāgama
      is flagged above), and then every change of one changes the record. A flag that differs between two samples
      changes it at the samples; the last condition adds a flag that changes and returns inside one sample step (test
      (c)), exactly under the longitude measure with geocentric settings and conservatively under `measure: 'kalamsha'`,
      where every `dignity.combustion.<P>` is flagged (a conservatism SCOPE C68 accepts for test (d): there, under
      `excludeCombust`, every pair inside the orb all window is flagged; C105 extends it by name to the
      `dignity.combustion.<P>` keys themselves). Changed 2026-12-13 (IR-SU Request 16):
      that condition was missing, on test (c)'s former claim that a combust flag changes at most once between two
      samples. The record holds no orb, so a member's orb key does not flag the pair: the orb reaches the record only
      through the combust flag, which that condition covers (test (c) reads a station's two orbs). Changed 2026-12-13
      (Port-C hub review 2, ruling W8): a member's orb key flagged the pair too, so under the default orbs a Mercury or
      Venus station marked the yuddha of a pair whose record holds all day, under `excludeCombust` off as well, where
      the record reads no combust flag.
      A flip of the latitude (or magnitude) order and its return between two samples would bring both end samples
      within the bound of a tie, so it is close.
    - **Any other pair the test flags** (it enters or leaves the orb, or it meets under a longitude rule): flagged
      (conservative: the war begins or ends, or its longitude step turns at the meeting).
    - Bounds (twice the surveyed maxima; pyswisseph 2.10.03, geocentric; latitudes 1800-02-01 … 2399-11-30 every
      0.5 d, magnitudes `swe_pheno_ut` attribute 4 1900–2100 every 0.125 d): `|dβ/dt|` at most 0.0818 (Ma), 0.3458
      (Me), 0.0074 (Ju), 0.2621 (Ve), 0.0084 (Sa) °/d, so Ḃ = 0.17, 0.7, 0.015, 0.53, 0.017 °/d (the doubling also
      covers the topocentric parallax's daily turn, below 0.06 °/d); `|dm/dt|` at most 0.0351, 1.339, 0.0082, 0.4049,
      0.0414 mag/d, so Ṁ = 0.071, 2.7, 0.017, 0.81, 0.083 mag/d.
    - Vector (pyswisseph, Lahiri; worked by hand): Chennai 1987-08-23 with an unknown time. Mars and Venus are inside
      the 1° orb all day (0.97° at 00:00 IST, 0.37° at 23:59, closing); at the working moment Δβ = 1.349° − 1.129° =
      0.220°, and at every sample Venus is the northern one by far more than (0.17 + 0.53)/24 = 0.029°: Venus wins by
      `northernLatitude` all day, so neither `dignity.yuddha.Ma` nor `dignity.yuddha.Ve` is listed (`dignity` still is:
      Moon combustion).
    - Vector (pyswisseph 2.10.03, Lahiri, geocentric; worked by hand; 2026-12-13): the same day with
      `excludeCombust` on and Venus's orbs {0.0005, 0.0005}. Mars is combust all day (e +0.83417° at 00:00 IST,
      +0.50647° at 24:00, orb 17°). Venus is combust at no sample (e −0.01041° at 11:00 IST, +0.00103° at 12:00) but
      from 11:51:59.517 to 11:57:14.302 IST, around its superior conjunction at 11:54:36.910 IST. So the pair is an
      exclusion with `combustA` true and `combustB` false at every sample and with both true inside that span:
      `dignity.combustion.Ve`, `dignity.yuddha.Ma` and `dignity.yuddha.Ve` are listed. With `excludeCombust` off the
      record reads no combust flag (Venus wins by `northernLatitude` all day): `dignity.combustion.Ve` is listed and
      neither yuddha key.
    - Vector (pyswisseph 2.10.03, Lahiri, geocentric; worked by hand; 2026-12-13, Port-C hub review 2): New Delhi
      2024-04-02 with an unknown time and `maxSeparationDeg` 21. Four pairs are inside the orb all day, none meeting:
      Ma–Ve 18.19°–18.65°, Ma–Sa 5.41°–6.08°, Me–Ju 20.30°–20.56° and Ve–Sa 12.12°–13.24° at the 25 hourly samples.
      At every sample the first-named graha is the northern one, by at least 0.19° (Ve–Sa; Me–Ju by 4.09°), far more
      than any guard ((0.7 + 0.015)/24 = 0.030° at most), so each war has one outcome all day. Mercury stations at
      03:43:42 IST and its orb key is listed, but no `dignity.yuddha.<P>` is.
    - Vectors of the separation range (pyswisseph, Lahiri, geocentric; worked by hand), each an unknown time (New York
      40.7128° N 74.0060° W, 10 m, America/New_York; New Delhi 28.6139° N 77.2090° E, 216 m, Asia/Kolkata):
      - New York 1998-08-28 (window 04:00 UT to 04:00 UT). Mars and Mercury are 12.41° apart at `U0` and 12.39° at
        `U1`; their relative speed turns from +0.081 to −0.050 °/d at 14:47 EDT (Mercury speeding up from 0.559 to
        0.689 °/d past Mars's 0.640), where they are closest, 12.38° apart. Not a pair of the test: no
        `dignity.yuddha.Ma` and no `strength.shadbala.yuddha.Ma`. Mercury and Venus are 0.97° apart at `U0` and draw
        apart (1.58° at `U1`), Venus north by 1.78° or more: `dignity.yuddha.Me`, `.Ve` (the war ends) and
        `strength.shadbala.yuddha.Me`, `.Ve` are listed.
      - New Delhi 1973-04-05: Mars and Mercury turn at 14:44 IST 41.71° apart (41.72° at both ends): no key for
        Mercury. Mars and Jupiter close from 1.21° to 0.65° (the war begins): `dignity.yuddha.Ma`, `.Ju` and their
        Yuddha bala keys are listed.
      - New York 1953-05-10: Jupiter and Venus turn at 16:32 EDT 44.56° apart (44.55° at both ends; here the turn is
        the greatest separation): no yuddha key at all.
      - New York 1971-05-22: Mercury and Venus turn at 13:41 EDT, 0.927° apart, the least separation of the day
        (0.934° at `U0`, 0.931° at `U1`): inside the orb all day, Venus north by 1.58° or more at every sample, so the
        outcome (Venus wins by `northernLatitude`) holds: no `dignity.yuddha.<P>`; the pair's balas move, so
        `strength.shadbala.yuddha.Me` and `.Ve` are listed.
      - New York 2020-12-21 (the great conjunction): Jupiter and Saturn are 0.062° apart at `U0` and 0.050° at `U1`
        and meet between 13:15 and 13:30 EST; Saturn is north by 0.1018° at every sample (the guard is
        (0.015 + 0.017)/24 = 0.0013°): inside under `northernLatitude`, no `dignity.yuddha.<P>`;
        `strength.shadbala.yuddha.Ju` and `.Sa` are listed.
    - Changed 2026-12-09 (Wave 2A residue, ruling W14): the minimum separation was 0 whenever `va − vb` changed sign
      between `U0` and `U1`, so a pair 12°, 41° or 44° apart whose relative speed turned was taken as possibly at war,
      and the Yuddha bala of a graha in no war, 0 all day, was listed (the three vectors above; 5 of 36 random days),
      while a relative speed that turned twice was read at the window's ends only; a pair that met inside the orb,
      the commonest war day, was flagged whatever its outcome. The separation is now read at the samples and turns.
    - Changed 2026-12-09 (Wave 2A close, ruling W8; U3 request): only `dignity` covered yuddha, so the Grahas table
      marked Yd as varying for every graha whenever any pair, combustion or sign moved; the first per-graha rule
      flagged both members of every pair inside the orb, so Chennai 1987-08-23 marked Mars's and Venus's Yd although
      Venus wins at every instant. A sweep of 30 random days × 97 instants found 8 per-graha keys flagged and 2 that
      really change; the outcome is now decided.

Tests for `natures.Me`. It is flagged iff any of these holds:
- (i) `bodies.Me.sign` is flagged; or a graha G that counts as Mercury's co-tenant (functional §1.3 step 1: Rahu and
  Ketu only under `strength.common.nodesCountForMercury`) has `bodies.<G>.sign` flagged and lies in Mercury's sign at
  some instant of the window (it enters or leaves it): for the Moon, some value of `moonSigns` is Mercury's sign; for
  another graha, some cell its arc touches in the walk over signs (UT-7.1(b)) is Mercury's sign. Mercury's sign is then
  constant, so its co-tenants change only when such a graha crosses into or out of it.
- (ii) The Moon shares Mercury's constant sign and `natures.Mo` is flagged.
- (iii) Under `mercuryRule = majority` and `mercuryTieRule = nearest`, the working chart's Mercury nature came from
  the tie rule (`ruleId` `mercury-tie-nearest` or `mercury-tie-nearest-equidistant`; functional §1.3 step 4). The
  nearest co-tenant can change as the grahas move (conservative).
- Changed 2026-12-09 (Wave 2A close, ruling W8: a fact that cannot vary is never marked): (i) read "some
  `bodies.<P>.sign` is flagged", so every Moon-ingress day marked Mercury's nature (the Natures page's Natural cell,
  Adhi's applicability) although no co-tenant of Mercury changes. Vector (pyswisseph, Lahiri; worked by hand): Chennai
  1980-03-03 with an unknown time. The Moon moves Le → Vi and never reaches Aq; Mercury, the Sun and Ketu stay in Aq
  (Rahu in Le), with no other graha there, so Mercury is malefic (`mercury-majority`, its co-tenants the Sun and Ketu,
  both malefic) at every instant, and `natures.Me` is not listed (`bodies.Mo.sign` is). With (ii) and (iii) the rule stays sound: with Mercury's sign and its co-tenants constant,
  the counts of §1.3 change only with the Moon's nature, when she is one of them (ii); the nearest co-tenant only
  under the tie (iii).

---

## 8. Graha arcs in the result (UT-8)

`unknownTime.arcs` (UT-7.1(a)) is the continuous counterpart of `indeterminate`. The UI shows a graha's degree range
instead of one degree (for example "Moon Ge 18°52′ → Cn 4°04′"). It carries no rule of its own.
- `latLo`, `latHi` (UT-7.1(a) latitude range; Wave 2A residue, ruling W14): the least and the greatest ecliptic latitude
  of the graha over the window, 0 and 0 for the nodes. A surface that states a latitude at a precision may compare the
  two formatted at that precision (presentation only, D24). Vector (pyswisseph 2.10.03, Lahiri; Chennai 1980-03-16
  with an unknown time, the latitude falling all day for both): the Sun −0.1872″ … −0.0518″ (both read 0°00′00″ at the
  arc-second), the Moon −2°22′35.6″ … −1°03′55.9″ (−8555.6″ … −3835.9″). A turn inside the window: Chennai 1980-04-04,
  the Moon reaches its northern extreme at about 18:29 IST, so its range +5°03′44.6″ … +5°07′56.1″ ends above both
  end values (+5°03′44.6″ at U0, +5°07′33.4″ at U1); on 1980-04-17 Mercury turns at about 08:49 IST (−2°37′35.9″,
  below both ends, −2°37′33.8″ and −2°37′29.6″).
- `vargaDegArcs[K][P]` (Wave 2A residue, 2026-12-10, ruling W14; requested by U2 item 23): for every K of
  `vargas.charts` and every graha, `{lo, hi}`, the range of P's `vargaDeg` (vargas §1.4, an app convention: equal
  parts `d·N − 30p`, D30 proportional `(d − segStart)/(segEnd − segStart)·30`) over the window. From the graha's arc
  A (UT-7.1(a), its stations included) and the cells of K's partition (UT-7.1(b)) that A touches: in one cell
  vargaDeg grows with λ from 0 to 30, so over m touched cells the range is `[vd(lo), 30) ∪ [0, 30) ∪ … ∪ [0,
  vd(hi)]`, written unwrapped as `lo = vd(λ_lo)`, `hi = 30(m − 1) + vd(λ_hi)`, where `vd` is `vargaPosition(x, K,
  settings).vargaDeg` and an upper end excluded at its cell's end (a direct arc's `λ(U1)` on a boundary) gives 30;
  `{lo: 0, hi: 30}` when `hi − lo ≥ 30` (every value). So `lo ∈ [0, 30)`, `lo ≤ hi ≤ lo + 30`, and `hi > 30` means
  the range passes a part boundary, where vargaDeg wraps from 30 to 0. A surface compares the two formatted at its
  unit as it compares a D1 arc's (presentation only, D24). Vector (pyswisseph 2.10.03, Lahiri; Chennai 1980-03-16
  with an unknown time, all retrograde unless said): Saturn Le 29.938° → 29.859°, D9 part 8 (from 26°40′, `9d −
  240`): 28.73 … 29.44; Jupiter Le 9.203° → 9.091°, D30 Saturn's 5°–10° of an odd sign (`(d − 5)/5·30`): 24.54 …
  25.22; Mars Le 5.267° → 4.999°, D30 across 5°: 29.99 … 31.60 (`[29.99, 30) ∪ [0, 1.60]`); the Sun (direct)
  Pi 1.752° → 2.748°, D9 part 0: 15.76 … 24.73; the Moon (Aq 17.28° → Pi 2.49°) crosses many navāṃśas: D9 `{0, 30}`.

### 8.1 The ayanāṃśa over the window (`ayanamsaRange`; Port-C ruling C149, 2026-12-17)

The chart states its ayanāṃśa at the working moment (`ChartResult.ayanamsa.displayDeg`: the true value, or the mean
under `core.ayanamsa.display = 'mean'`, astro-core §2.2), and the status bar and the chart header print it to the
arcsecond. It moves with the birth time: by precession about 0.138″ a day, and the true value also by nutation, whose
rate can exceed precession's and turn the sum (astro-core §2.2: over the year centred on J2000 the true Lahiri value
changed by 46.97″, the mean by 50.29″). So on about one birth date in seven its printed arcsecond changes within the
day. `unknownTime.ayanamsaRange: {lo, hi}` is the least and the greatest of that value over `[U0, U1]`, in degrees.

- `A(t)` is `ayanamsa.displayDeg` of the chart computed at `t` with the chart's settings: `get_ayanamsa_ex_ut(t,
  SEFLG_SWIEPH)`, with `SEFLG_NOGDEFL` added under the three star-anchored modes and `SEFLG_NONUT` for the mean
  (astro-core §2.2, §2.2.1). It does not read the place.
- `s(t)`, the sign of its rate, is the sign of `A(b) − A(a)`, `a = max(t − h, jdUtMin)`, `b = min(t + h, jdUtMax)`,
  `h = 2^-10 d`: the central difference of astro-core §2.2.1 (3).

```
t_j = U0 + j·(U1 − U0)/24,  j = 0..23;  t_24 = U1 exactly          // the UT-7.1(a) samples
reads = A(t_0) … A(t_24)
for j in 0..23:
    if s(t_j) ≠ 0 and s(t_{j+1}) ≠ 0 and s(t_j) ≠ s(t_{j+1}):
        bisect on [t_j, t_{j+1}], 40 halvings, keeping the bracket end whose s is s(t_j);
        add A at the midpoint of the final bracket
lo = the least of the reads; hi = the greatest
```

- A sample at which `s` is 0 is itself a turn, and already read (the UT-7.1(a) station rule).
- In the bisection a midpoint whose `s` is not `s(t_j)`, 0 included, becomes the bracket's other end (UT-7.1(a)'s
  rule; SCOPE C160).
- **Why these reads find the least and the greatest.** Between two turns of its rate `A` is monotone, so on a step
  that holds no turn its extremes are the step's ends. A step whose ends' signs differ holds an odd number of turns;
  the bisection finds one. SE's values are smooth at this half-step: their fourth differences over 2^-10 d are at most
  7.0e-13° at 3000 random instants per mode and kind, 1800–2399 (`LAHIRI`, `RAMAN`, `KRISHNAMURTI` and the three
  star-anchored modes; pyswisseph 2.10.03), so their irregularity is of the order of 1e-13°; the true `TRUE_CITRA`
  value alone has rare steps of the order of 1e-10° (one fourth difference of 5.2e-10° in its 3000). So `s` can be
  wrong only where the rate is under about 1e-10 °/d (1e-7 °/d for the true `TRUE_CITRA`), and over such a stretch,
  at most one step long, `A` moves by under 1e-11° (under 1e-8°, 3.6e-5″). Turns the end signs do not see come in
  pairs inside one step. The rate is 0 at both turns of a pair, so `A` between them moves by at most `|Ä|·Δ²/4`,
  with Δ their distance; with `|Ä|` at most 2.54e-5 °/d² (astro-core §2.2.1 "Smoothness": the true value's largest
  over 1800–2399, `TRUE_PUSHYA`; 2.36e-5 for `LAHIRI`) and Δ under one step, `(U1 − U0)/24`, that is under 1.1e-8°
  (4.0e-5″) on a 24-h window and under 4.8e-8° (1.7e-4″) on the 50-h window of a repeated date (UT-3). So `lo` and
  `hi` are the least and the greatest over `[U0, U1]` within those figures (1e-8° more under the true `TRUE_CITRA`),
  and a birth's value lies outside `[lo, hi]` by no more. The mean value of every
  mode but the three star-anchored ones moves about 3.8e-5 °/d with a second derivative under 1e-11 °/d²
  (astro-core §2.2.1), so its rate never turns and `{lo, hi}` is `{A(U0), A(U1)}`. Under the star-anchored modes the
  mean value carries the star's annual aberration, whose rate (up to 9.8e-5 °/d) exceeds precession's, so it turns
  twice a year, and the rule finds those turns as it finds the true value's.
- **Cost.** 25 reads, 50 more for the samples' signs and 81 for each turn bisected, each `ayanamsaValue` (two SE
  calls): well under a millisecond.
- The chart's window only: a candidate (UT-6.4) carries no range, because no surface that prints the ayanāṃśa reads
  a picked seed.
- A reader compares the text it prints for `lo` with the text it prints for `hi` (C149): the status bar's item and
  the header chip at the arcsecond, truncated (`degMinSec`), the inspector's birth Pañcāṅga in the display's angle
  format (truncated to the display's `secondsDecimals` places, or rounded to the whole second under
  `round-sec-keep-sign`). Either form keeps the order, so where the two texts are equal every value over the window
  prints the same, the working moment's included (within the bound above); where they differ, the printed value takes
  the shared Varies mark, and its title names the two (U1 §10, Status bar). Each surface compares its own text, so
  with one or two places of the second the Pañcāṅga's value can be marked while the status bar's and the chip's
  whole-second value is plain (1980-03-16 below, at two places: 23°34′41.20″ and 23°34′41.21″).

Vectors (pyswisseph 2.10.03, SWIEPH, `LAHIRI`, true; derived: a 1-second scan of `A` over the window, each turn
refined by golden-section; Chennai 13.08784° N 80.27847° E, Asia/Kolkata, default settings, an unknown time; clock
times civil IST through `utc_to_jd`):
- 1974-08-23: `A(U0)` 84627.9472″ (23°30′27″), `A(U1)` 84628.0708″ (23°30′28″), no turn: `{lo, hi}` = {84627.9472″,
  84628.0708″}, printed 23°30′27″ and 23°30′28″, marked. The value reaches 23°30′28″ at about 11:14:32 IST.
- 1980-03-16 (the e2e chart's date): `A(U0)` 84881.2072″, `A(U1)` 84881.2087″, and a turn at about 12:19 IST, a
  maximum of 84881.2117″ above both ends: {84881.2072″, 84881.2117″}, 23°34′41″ at both, plain.
- 1990-10-04: `A(U0)` 85434.0043″ and `A(U1)` 85434.0005″, both 23°43′54″, and a turn at about 16:24 IST, a minimum of
  85433.9987″: {85433.9987″, 85434.0043″}, marked by the turn alone (23°43′53″ from about 09:10 to 22:56 IST). A range
  read at the window's ends alone would leave it plain.

Changed 2026-12-17 (C149): there was no range, and the status bar and the header chip printed and spoke the working
moment's value as known. On Chennai 1974-08-23 they read 23°30′28″, the noon value, though a birth before about
11:15 IST that day has 23°30′27″.

---

## 9. Warning `TIME_UNKNOWN` (UT-9)

There is exactly one per unknown-time chart. It is the first entry of `time.warnings`, and so of
`ChartResult.warnings`.

| Field | Value |
|---|---|
| `code` | `TIME_UNKNOWN` |
| `severity` | `warning` (D22: shown as a banner) |
| `source` | `unknown-time §9` |
| `data` | `{anchor, anchorUsed, fallback, noonResolution, civilDate: 'YYYY-MM-DD', workingJdUt, windowStartJdUt, windowEndJdUt, windowSeconds, moonSignCount, moonNakshatraCount, sunriseJdUt, clockSunriseJdUt, clockSunriseKind}` |

- `noonResolution` is the UT-2 `kind` of `Wn` when `anchorUsed = 'localNoon'`, else `null`.
- `windowSeconds = floor((u1 − u0)/1000 + 0.5)`, with `u0`, `u1` the window ends on the clock's own timeline
  (POSIX UTC milliseconds, `reading − offset`, as UT-2 resolves them), except that an end in a gap is measured at the
  gap's change instant `J` (`R(X).gap.transitionUtcIso`, the first ms on the new offset): `u0 = J` when
  `D 00:00:00` is `afterGap`, `u1 = J` when `lastExitOf(D+1 00:00:00)` resolves through `nonexistent`. `U0` and `U1`
  (the JD UT window, `windowStartJdUt`, `windowEndJdUt`) are unchanged. A UTC leap second is therefore not counted
  (UT-3 "A leap second is not a clock change"; E15-V23).
  - Changed 2026-12-08 (SCOPE ruling 11 task; astro-core Review log "Routed, not changed here: UT-9 `windowSeconds`
    on the eve of a per-birthplace `From`"): `u0` and `u1` were the instants of `U0` and `U1`. After a jump to a
    fractional reading UT-2's one-second step puts that instant up to 1 s after the jump, and the rounding counted
    it: on the eve of a per-birthplace `From` (astro-core §4.4 LM-10, ruling R8), a day that ran from 00:00 to 00:00
    of the birthplace's mean time, every chart said "The civil day <D> lasted 24 h 0 min 1 s at this place (clock
    change)": Strasbourg and Mulhouse 1893-03-31, Derry and Galway (Europe/London) 1880-08-01 (86 401 s; now 86 400,
    no sentence; E15-V30, V32, V34). The day after lost the same fraction: Strasbourg 1893-04-01 84 658 s (now 84 659,
    "23 h 30 min 59 s", E15-V31), Derry 1880-08-02 86 166 (now 86 167, "23 h 56 min 7 s", E15-V33), Galway 85 748
    (now 85 749). Every other E15 vector is unchanged: V08, V25, V26 and V28 start in a gap and give 82 800, 712, 139
    (139.134 s from the jump) and 2 (2.4 s) either way.
  - Changed 2026-12-07 (E15 fix round 1): it was `floor((U1 − U0)·86400 + 0.5)` on JD UT, which counts the leap
    second. On the civil date that holds each of the 27 leap seconds (1972-06-30 … 2016-12-31 UTC; the next date
    east of Greenwich) every chart then said "The civil day <D> lasted 24 h 0 min 1 s at this place (clock
    change)", which is false.
- The two counts are the lengths of the UT-5 lists.
- `sunriseJdUt` is `S` of UT-4.1 when it was computed and is not NONE (the `sunrise` anchor: `W` itself, or the
  sunrise outside the day for `sunriseOutsideDay`), else `null`.
- `clockSunriseJdUt` and `clockSunriseKind` (`'startsNextDay'` or `'beforeLocalMeanMidnight'`) are `cs` of UT-4.1
  for the fallback `noSunrise`, and `null` otherwise (also when `cs` is NONE). The names are astro-core §4.1.1's
  `TIME_ISHTAKALA_POLAR` details.
- The views show these instants on the chart's own clock. When the birthplace clock (astro-core §4.4 LM-5, the
  chart's `lmtPolicy`) is a clock of the birthplace's own anywhere from `W` minus the daśā look-back bound (dashas
  §1.4 `MAX_PRE_BIRTH_PERIOD_DAYS`, 8400 days) to the end of the chart's forward range (2400-01-01), a span that holds
  `windowStartJdUt`, `windowEndJdUt`, `sunriseJdUt` and `clockSunriseJdUt`, the chart carries
  `TimeResolution.birthplaceClock` even when `W` is not in the LMT era (astro-core §4.4 LM-10 "Display of other
  dates", "Which charts", third case; SCOPE rulings 11 and 13, 2026-12-08). Buffalo (GN 5110629) 1883-11-18 under
  `birthplaceLongitude`: `W` is EST's 12:00:00 (17:00:00Z, the first instant after America/New_York's LMT, zdump -v),
  and `U0` is 00:00:00 of Buffalo's mean time (05:15:30.809Z), shown as 00:00:00 (New York's LMT would read 00:19:28;
  E15-V35, `test/core/time.test.ts`). Under ruling 13 the unknown time on 1883-11-19, on EST from end to end, carries
  the same clock (its daśās can have begun in the LMT era); before it, it carried none. Under `zoneLmt` outside an
  LM-10 territory the model is the zone throughout, so neither carries one.

**Message.** The pieces below are concatenated, each sentence separated by one space.
- Time and offset formats:
  - `<T>` is the wall time of `W`, `HH:MM:SS`, by the IK-8 echo rule: milliseconds rounded, then seconds
    truncated.
  - `<O>` is the offset at `W`, written as astro-core formats offsets (§4.4 LM-8 `F`, after `UTC`): sign, two-digit
    hours and minutes, `:ss` only when non-zero (`UTC+05:30`, `UTC−04:00`, `UTC−00:25:21`; U+2212 for minus), the
    chart header's form. Changed 2026-12-09 (engine cohesion pass): the hours were unpadded (`UTC+5:30`), so the
    banner and the header on the same screen wrote one offset two ways.
  - `<L>` is the `core.sunrise.definition` label of astro-core §4.1.1 IK-8.
  - `<r>` (the clock sunrise `cs`) and `<s>` (the sunrise `S`) are clock readings of other instants, written
    `HH:MM:SS on YYYY-MM-DD` by the same echo rule, with the chart clock's offset `f` (UT-2) at that instant.
  - `<D1>` is the civil date after `<D>`.
  - `<N>` names the working moment when `anchorUsed = 'localNoon'`:
    - `local noon, <T> (<O>)` when the noon was resolved `single` or `firstOfTwo` (the clock read 12:00:00 at `W`);
    - `the first reading of <D> after the jump, <T> (<O>)` when it was resolved `afterGap`. The clock never read
      12:00:00 on `<D>` (sentence 3), so `W` is not called noon. On the date-line slivers of UT-4.1 it is not near
      noon at all: 23:48:08 at 118° E on 1844-12-31 (E15-V25).
1. Lead sentence, one of:
   - `localNoon`, no fallback, noon `single` or `firstOfTwo`:
     `Birth time unknown: the chart is computed for local noon, <T> (<O>) on <D>, as a working assumption.`
   - `localNoon`, no fallback, noon `afterGap`:
     `Birth time unknown: the chart is computed for the first reading of <D> after the jump, <T> (<O>), as a working assumption.`
   - `sunrise`:
     `Birth time unknown: the chart is computed for sunrise, <T> (<O>) on <D> (sunrise: <L>), as a working assumption.`
   - Fallback `noSunrise`, `cs` NONE (the Sun does not rise while the clock reads `D`):
     `Birth time unknown: there is no sunrise at this place on <D> (sunrise: <L>), so the chart is computed for <N>, as a working assumption.`
   - Fallback `noSunrise`, `cs` of kind `startsNextDay`:
     `Birth time unknown: the sunrise at this place at <r> (sunrise: <L>) begins the Vedic day of <D1>, and no Vedic day is named for <D>, so the chart is computed for <N>, as a working assumption.`
   - Fallback `noSunrise`, `cs` of kind `beforeLocalMeanMidnight`:
     `Birth time unknown: the sunrise at this place at <r> (sunrise: <L>) begins the Vedic day of <D>, but it falls before local mean midnight, and this app dates sunrises by local mean time, so <D> has no sunrise of record and the chart is computed for <N>, as a working assumption.`
   - Fallback `sunriseOutsideDay`:
     `Birth time unknown: the sunrise counted for <D> at this place (sunrise: <L>) is at <s>, outside that civil day, so the chart is computed for <N>, as a working assumption.`
   - The two `cs` sentences follow astro-core §4.1.1 IK-6 messages 2 and 3, so the iṣṭakāla refusal and this
     fallback describe the same sunrise in the same words.
   - Changed 2026-12-07 (E15 integration with E5 fix round 1): the `noSunrise` sentence said "there is no sunrise at
     this place on <D>" also when the Sun rises on that clock date, and the `sunriseOutsideDay` sentence did not say
     where the sunrise falls. astro-core §6.4.1's consumer duty forbids the first and asks for the second.
   - Changed 2026-12-07 (E15 fix round 3): every `localNoon` lead said "local noon, <T>", also after a jump over
     12:00:00. At 118° E on 1844-12-31 the default chart read "computed for local noon, 23:48:08 (UTC+7:52)", and so
     did the `sunriseOutsideDay` fallback of the `sunrise` anchor. `<N>` replaces it.
2. When the noon was resolved with `firstOfTwo` (`anchorUsed = 'localNoon'`):
   `12:00:00 occurred twice that day (<O1> and <O2>); the first is used.` `<O1>` and `<O2>` are the two candidates'
   offsets of `R(D 12:00:00)`.
   When `anchorUsed = 'sunrise'` on a repeated date, that is, `Wn` was resolved `firstOfTwo` and
   `dateLineShift(<O1>, λ) ≠ dateLineShift(<O2>, λ)` (the test of astro-core §4.1.1 IK-7's fourth case, "occurred
   twice"):
   `The date <D> occurred twice at this place (<O1> and <O2>); the sunrise of the first is used.` (UT-4.1 `c`;
   E15-V27.) A setback that repeats only some hours of the date, with D's noon read once, keeps one noon and one
   sunrise and prints nothing here (New York 1883-11-18, E15-V13; Pacific/Kanton 1937-08-30; America/Sitka
   1867-10-18, whose repeated hours are on another date-line shift).
   - Changed 2026-12-07 (E15 fix round 4): the second form is new. The sunrise anchor on Apia 1892-07-04 named one
     sunrise and did not say that the date, and its sunrise, occurred twice (§15 item 12).
   - Changed 2026-12-07 (E15 fix round 5): the last sentence said such a setback "keeps one `k` and one sunrise". That
     is false for America/Sitka 1867-10-18: TZDB keeps +14:58:47 LMT until 1867-10-19 15:30, then −9:01:13, so the
     hours from 15:30 of 1867-10-18 were read again on a clock with `k` 0 after `k` 1. The date's noon is read once,
     before the repeat, so the date has one noon and one sunrise and nothing is printed; only the stated reason
     changed.
3. When the noon was resolved with `afterGap`:
   `12:00:00 did not occur that day (the clocks jumped from <A> to <B>); the first reading after the jump, <U>, is used.`
   - `<A>` and `<B>` are the readings `gap.wallBefore` and `gap.wallAfter`. When the two have the same date, each is
     written `HH:MM:SS`. When their dates differ, each is written `HH:MM:SS on YYYY-MM-DD`, the format of `<r>` and
     `<s>`. A date-line change moves the clock by a whole day, so the times of day alone can be equal. At 118° E on
     1844-12-31 (UT-4.1) the clocks jumped from `23:48:08 on 1844-12-30` to `23:48:08 on 1844-12-31` (E15-V25).
     astro-core §4.3 dates the readings of a gap for the same reason. It writes them `YYYY-MM-DD hh:mm:ss`; this
     message keeps the format of its own `<r>` and `<s>`.
   - `<U>` is the reading UT-2 used, `HH:MM:SS`: `<B>`, or `<B>` + 1 s after the one-second step (Vigan, E15-V26).
     It is a reading of `<D>`, the date the lead sentence names: a jump that carried the noon of `D` into `D+1`
     also carried `D+1 00:00:00`, so `W` is not before `U1` and UT-4.1 refuses the date (Manila, E15-V24).
   - Changed 2026-12-07 (E15 fix round 3): `<A>` and `<B>` were always the time of day alone. On the 1844-12-31
     slivers the sentence read "the clocks jumped from 23:48:08 to 23:48:08" (118° E) and "from 23:57:40 to
     23:57:40" (Vigan).
4. When `windowSeconds ≠ 86400` (a clock change; never a leap second, UT-3):
   `The civil day <D> lasted <len> at this place (clock change).`
   - `H = floor(windowSeconds/3600)`, `M = floor((windowSeconds mod 3600)/60)`, `S = windowSeconds mod 60`.
   - `<len>` starts at the first unit that is not zero, and leaves out none after it except a zero `S`:
     - `H > 0`: `<H> h <M> min[ <S> s]` (23 h 0 min, E15-V06; 24 h 3 min 58 s, E15-V13);
     - `H = 0`, `M > 0`: `<M> min[ <S> s]` (11 min 52 s, E15-V25; 2 min 19 s, E15-V26);
     - `H = 0`, `M = 0`: `<S> s` (2 s, E15-V28).
   - ` <S> s` after a minute count is printed only when `S ≠ 0`.
   - Changed 2026-12-07 (E15 fix round 4): the length always began with `<H> h <M> min`, so the date-line slivers
     read "lasted 0 h 11 min 52 s" (E15-V25), "0 h 2 min 19 s" (E15-V26) and "0 h 0 min 2 s" (Pacific/Guam at
     144.74° E, E15-V28). Lengths of an hour or more read as before.
5. Always: `Facts that depend on the birth time are marked undetermined.` ("undetermined" is the word every view
   uses for these facts; until 2026-12-09 the sentence said "indeterminate", the name of the `indeterminate` key list,
   which no view shows.)

Example (E15-V01, defaults):
`Birth time unknown: the chart is computed for local noon, 12:00:00 (UTC+05:30) on 2026-12-25, as a working
assumption. Facts that depend on the birth time are marked undetermined.`

Example (E15-V06):
`Birth time unknown: the chart is computed for local noon, 12:00:00 (UTC−04:00) on 2025-03-09, as a working
assumption. The civil day 2025-03-09 lasted 23 h 0 min at this place (clock change). Facts that depend on the birth
time are marked undetermined.`

Example (E15-V25, 118° E, zone Asia/Manila, 1844-12-31, defaults):
`Birth time unknown: the chart is computed for the first reading of 1844-12-31 after the jump, 23:48:08 (UTC+07:52),
as a working assumption. 12:00:00 did not occur that day (the clocks jumped from 23:48:08 on 1844-12-30 to 23:48:08
on 1844-12-31); the first reading after the jump, 23:48:08, is used. The civil day 1844-12-31 lasted 11 min 52 s at
this place (clock change). Facts that depend on the birth time are marked undetermined.`

Example (E15-V27, Pacific/Apia, 1892-07-04, `unknownAnchor: 'sunrise'`, otherwise defaults; `<T>` within 60 s of
the JPL-HZ rise):
`Birth time unknown: the chart is computed for sunrise, 06:27:58 (UTC+12:32:56) on 1892-07-04 (sunrise: Hindu (disc
centre, no refraction)), as a working assumption. The date 1892-07-04 occurred twice at this place (UTC+12:32:56 and
UTC−11:27:04); the sunrise of the first is used. The civil day 1892-07-04 lasted 48 h 0 min at this place (clock
change). Facts that depend on the birth time are marked undetermined.`

---

## 10. Duties of `chart.ts` (UT-10)

### 10.1 Resolution order

`resolveChartTime = resolveUnknownTime ?? resolveTimeInput ?? resolveTime` is unchanged.
- `resolveUnknownTime` returns `null` for a known time and for `timeMode: 'ishtakala'` (UT-1).
- Otherwise it returns the UT-4.2 record.
- It is the only entry for both `computeChart` and the `resolveTime` IPC channel (D35).
- The seam's record then gets `birthplaceClock` by its presence rule (astro-core §4.4 LM-10 "Which charts";
  `withBirthplaceClock`, `src/engine/time/birthplaceClock.ts`, called by `resolveChartTime`). `unknownTimeAlternatives`
  calls the same function on the same record, so its `time` is `resolveChartTime`'s and its UT-6.3 calendar zone the
  chart's (E15-V36).

`resolveTimeInput` (E4c) is wired already. `pakshaForDashas` (E6) is passed to `computeDashas` already. Both stay.

**The iṣṭakāla echo** (astro-core §4.1.1 IK-8, E4c). For `timeMode: 'ishtakala'` the caller's `dateTime` is a
placeholder (IK-7: not read; the intake sends `vedicDayDate` at 12:00:00). `computeChart` therefore computes with
`{...input, dateTime: time.ishtakala.wall}`: `ChartResult.input.dateTime` is the echo, and panchanga §8's civil
weekday reads the echo's date. (The other readers of `dateTime` already skip an iṣṭakāla input: the daśā calendar
zone, dashas §1.2.2, and the sensitivity pass's birth wall time, astro-core §1.4.7, use the resolution instead.)
Nothing else of the input changes (`timeMode`, `ishtakala`, the place). A clock-mode or unknown-time input is passed
through unchanged.
- Example (E15-V21, from E4c-P2): New Delhi, `vedicDayDate` 2026-12-07, 52 ghaṭī 28 1/12 vighaṭī (`mean24min`,
  `upperLimbRefracted`), placeholder 2026-12-07 12:00:00. The echo is 04:00:00 on Tuesday 2026-12-08, before that
  day's sunrise (DRIK-VT 07:01:28), so the vāra is Monday and differs from the civil weekday. Before this duty the
  chart reported 2026-12-07 12:00:00 and `differsFromCivil: false`.
- Changed 2026-12-07 (E15 integration with E4c fix round 1, which asked for it; astro-core §4.1.1 IK-8 "Pending").

### 10.2 Gating for an unknown time

- `ChartContext.opts.sensitivity` is forced to `false`. `chart.sensitivity` is then what the E12 seam returns
  for `false`: `null` per astro-core §1.4.1 (`chartSensitivity` also returns `null` for `timeKnown === false` on its
  own).
- No astro-core §1.4 boundary warning is emitted. The old `sensitivityWarnings` call is gone from `chart.ts` (it
  returned `[]` since D37 and E12 removed it); the §1.4.8 warnings come only from the sensitivity result, which is
  `null` here. Boundary closeness at a working moment is not information about the birth: `indeterminate`
  replaces it.
- Every other module runs unchanged at `W`.

### 10.3 Warning de-duplication

This applies to every chart, known time or not.
- After all seams have run, `ChartResult.warnings` drops every entry that equals an earlier entry. The order of
  the rest is kept.
- Two warnings are equal iff their canonical forms are the same string. The canonical form is `JSON.stringify` of
  `{code, severity, message, source, data}`:
  - keys sorted recursively;
  - absent fields omitted;
  - `data: {}` is distinct from no `data`.
- Warnings that share a code but differ in message or data are **not** merged. For example, the `SUNRISE_POLAR`
  notes of different modules each name their own missing quantity. The UI groups banners by code (Request
  U1b/S1).
- Daśā-tree warnings are not chart-level and are not touched.
- **Open decision for the owner: exact de-duplication deviates from the plan's example.** The plan (PF E15 item 4)
  says "Deduplicate identical warnings per chart (e.g. two `SUNRISE_POLAR`)". In the engine no two `SUNRISE_POLAR`
  notes are identical: each module names what it did not compute. Tromsø 2026-12-07 12:00 (known time, defaults)
  carries four, all severity `warning` (jaimini-misc §8.7 special lagnas, §9.4 upagrahas, panchanga §7, strength
  §B3.0), and exact de-duplication keeps all four. Under D22 they would be four banners. The choices:
  - (a) **chosen here**: the engine keeps each note, because each says something different, and the UI shows one
    banner per code with the notes listed under it (an acceptance item of U1b/S1, §16);
  - (b) the engine merges same-code notes into one combined note. That changes the other modules' warnings, which
    this package does not own.
  Until U1b/S1 ships the grouped banner, a polar chart shows the notes one by one. The decision and the acceptance
  item are tracked in §15 item 6 and §16 (U1b / S1).

### 10.4 Known-time charts are unchanged

For `timeKnown !== false`, the steps run in this order, then de-duplication (§10.3) runs:
1. `chartUnknownTime` returns `undefined`.
2. `chart.indeterminate` and `chart.unknownTime` stay **absent**.
3. Nothing else of this spec changes.

The unknown-time seam is therefore invisible in a known-time chart, except that exact duplicate warnings, if any,
are dropped. The type comments that said "empty" and "null for a known time" are corrected to "absent" (UT-11).

**The iṣṭakāla echo is an intended known-time change** (§10.1, UT-10.1). An iṣṭakāla chart is a known-time chart, and
for it `ChartResult.input.dateTime` is now the resolved wall time (the echo) instead of the caller's placeholder. So
panchanga §8's civil weekday, and with it `vara.differsFromCivil`, read the echo's date. E15-V21: New Delhi,
placeholder 2026-12-07 12:00:00, echo 2026-12-08 04:00:00; `input.dateTime` changes to the echo, the civil weekday
from Monday to Tuesday, and `differsFromCivil` from `false` to `true`. Nothing else of the chart changes: the instant,
and so every position, was already the resolved one. The T6 corpus below predates this duty and has no iṣṭakāla
input, so it neither shows nor checks the change. Two tests do: E15-V21 in `test/unknown-time/vectors.test.ts`, and
the iṣṭakāla case of `test/integration/chart.test.ts` (added at E15 fix round 3; until then this sentence cited that
file, which had no such case). The second uses the same external values: `input.dateTime` equals `time.ishtakala.wall`
and lies within 10 s of 2026-12-08 04:00:00, the vāra is `{index 1, lord Mo, civilWeekday 2, differsFromCivil true}`,
and the echo entered as a clock time gives the same instant (to the truncated second) and the same vāra.

**The Vedic day's date-line shift is the second intended known-time change** (UT-10.7, E15 fix round 4). It changes a
chart only when the clock crossed the date line between the sunrise that began the birth's Vedic day and the birth:
then the vāra, its lord, and what reads them through `ChartContext.day` (the weekday of the time-based upagrahas,
jaimini-misc §9.2; strength §B3.0's vāra and hora lords) take the sunrise's clock. Checked by E4c-C1 and E4c-C2 in
`test/integration/chart.test.ts` and by E15-V25's vāra in `test/unknown-time/vectors.test.ts`.

**The Wave-1 integration (E15 is the only package that edits `chart.ts`).** In the same change, `chart.ts` wires
the Wave-1 engine modules through `ChartContext`. These change known-time charts by design, and are listed so the
difference from the pre-E15 output is accounted for:
- `arudhas.byVarga`: the ārūḍha padas of every charted varga (jaimini-misc §7.4; `byVarga.D1` is the D1 set). This
  is a new field.
- Chara kārakas receive the chart's warnings list, so a tie emits `KARAKA_TIE` (jaimini-misc §6.1).
- jaimini (`computeSpecialLagnas`, `computeUpagrahas`) receives `ctx.day` (§10.5).
- `computeStrength` receives the chart's `bodies`, Vedic day and `dignity.yuddha` (strength §D), so Part B reuses
  the chart's values instead of recomputing them.
- `computeDashas` receives `calendarZone = dashaCalendarZone(input, time)` (dashas §1.2.2, for `calendarYear`).

Evidence (T6, §13): over a corpus of 220 known-time charts (the 200 dump cases through `computeChartForInstant`,
plus 20 `computeChart` inputs: zones in several eras, a DST gap with an offset choice, a fold with an offset
choice, fixed offset, LMT, polar day and night, topocentric, RAMAN, Lagna seed, time balance, true-solar years, mean
nodes, the last supported year), reverting each
item above in a scratch copy of `chart.ts` gives byte-identical JSON for de-duplication, kārakas, strength options
and the calendar zone, and differs only at `arudhas.byVarga` when that item is reverted. No chart of the corpus had
an exact duplicate warning.

### 10.5 The Vedic day

`ChartContext.day` (vedicDayAt at the chart instant) is the seam value. E8 changed `computeSpecialLagnas` and
`computeUpagrahas` to take `VedicDay`, so `chart.ts` passes `ctx.day` and the old field-for-field view `jaiminiDay`
is deleted. The values are identical (T6).

### 10.6 Order of the unknown-time seam

The seam has two halves, both from one window computation (`chartUnknownTime`, UT-3–UT-8):
1. **First**, before every other extension seam: `chart.unknownTime` (UT-11), whose `moonSigns`, `moonNakshatras`,
   `dashaCandidates`, `unavailable` and `arcs` come from UT-5–UT-8. It reads only the base chart and the window, so
   the later seams can read it: compatibility §4.6 (`chartKuja`).
2. **After the natures seam, before the yogas seam**: the keys of the base chart and `natures` (the always-flagged
   keys of the fields that exist so far, `lagna` among them, and every conditional key except `points.pushkara.<P>`
   and the `avasthas.deeptadi` keys),
   which the yogas seam reads (yogas §4: an item is applicable when none of the keys of the facts it reads is listed).
   Each of these keys names a field the base chart or the natures seam computes, so none changes after this point;
   they are computed once and reused in step 3. With them the yogas seam reads the window's yoga segments
   (`UnknownTimeExtension.yogaWindow`, yogas §4.1: the catalog's facts between consecutive cuts of the window), which
   decide `presenceVaries` and `participantsVary` of each undetermined item; computed from the same window on the
   first call, only when some item is undetermined.
3. **Last**, after every other seam: `chart.indeterminate` (UT-7), because its "always flagged" list names the seam
   fields that exist (`functional`, `yogas`, `kuja`, `points`, `argala`), `points.pushkara.<P>` needs `points`, and
   `avasthas.deeptadi.<P>` needs `avasthas.deeptadi` (its scheme) and reads the step-2 keys of its inputs.

The order in `applySeams` is therefore: unknown-time record, natures, functional, the base keys, yogas, kuja, special
points, argala, deeptadi, sensitivity, indeterminate keys.
- Changed 2026-12-09 (Wave 2A close, ruling W8; yogas §4): the yogas seam read only `unknownTime`, so every item of an
  unknown-time chart was undetermined, also where nothing it reads varies (Sunaphā on Chennai 1987-08-23). Step 2 is
  new; the keys themselves are unchanged. The yoga segments (yogas §4.1, S2 R14) are new in the same round.
- Changed 2026-12-07 (E15 integration with E10b, which requested it, yogas §4 [IMPL]): the whole seam ran last, so
  the yogas seam could not read `unknownTime`. The values of both fields are unchanged; only `unknownTime` is now set
  earlier. A seam that does not read it gives the same output as before.

### 10.7 The date-line shift of the birth's Vedic day

The vāra is the weekday of the sunrise that began the Vedic day (astro-core §6.4.3), on the clock in force at that
sunrise: panchanga §15.14 reads the date-line shift `k` "at the sunrise, not at t", and astro-core §4.1.1 IK-8
records the same rule for the chart (its "Changed 2026-12-07 (E15 `chart.ts`, recorded in E4c fix round 5)" item,
vectors E4c-C1 and E4c-C2). `computeChartAt` therefore computes the Vedic day
(`ChartContext.day`, which the special lagnas, the upagrahas and strength §B3.0 read; of these, the upagrahas'
weekday, jaimini-misc §9.2, and strength's vāra and hora lords read the vāra) and the birth Pañcāṅga's `vara` with the
observer `dayGeo`, which is `geo` with `k_day` in place of `k_t`:

```
k_t   = dateLineShift(time.offsetMinutes, λ)        // 0 when the offset is null (astro-core §6.2 Review log 10)
S     = sunriseBefore(t)                             // the sunrise of vedicDayAt(t); found without k
k_day = dateLineShift(civilNoonOffset(vedicDayDate), λ)   timeMode 'ishtakala' (the k of IK-3)
      = dateLineShift(f(S), λ)                             timeMode 'zone', S not NONE (f: the birthplace clock,
                                                           effectiveOffsetFn(zone, λ, lmtPolicy, φ), astro-core §4.4)
      = k_t                                                otherwise: fixedOffset and lmt read one offset all along,
                                                           and an instant in no Vedic day has no sunrise
```

- An unknown-time chart is a clock reading (its record is the working moment's, UT-4.2), so it follows the `zone`,
  `fixedOffset` or `lmt` line.
- Everything else keeps `geo` and `k_t`: the civil date of the instant is the clock's date at birth. That is the date
  of strength §B3.4's ahargana ("the civil date at the place"), and `ChartContext.geo`, which the seams read.
- `k_day ≠ k_t` only when the clock crossed the date line between `S` and `t`. Examples:
  - E4c-C1 (`test/fixtures/external/E4c.json`; TZ-ZDUMP): Pacific/Apia 2011-12-31 03:00 on the +14:00 clock
    (`k_t = 1`), before that date's sunrise. The Vedic day began at the sunrise of Thursday 2011-12-29 on the −10:00
    clock (`k_day = 0`), so the vāra is Thursday (index 4); with `k_t` the chart said Friday, a weekday Samoa skipped.
    E4c-C2 is the same birth entered as an iṣṭakāla from 2011-12-29 (IK-3's `k = 0`).
  - E15-V25: 118° E, 10° N, Asia/Manila, the 1844-12-31 sliver (`k_t = 0` on +7:52). The Vedic day began at the
    sunrise of 1844-12-30T22:28:28Z (JPL-HZ), which the clock before the jump (−16:08, `k = −1`) read as 06:20:28 on
    Monday 1844-12-30. The vāra is Monday (index 1); the civil weekday of 1844-12-31 is Tuesday (2). With `k_t` a birth
    at 1844-12-30 23:40 (15:48Z) had Monday and one at 1844-12-31 23:55 (16:03Z) Tuesday, in the same Vedic day and
    with no sunrise between them.
- With `k_day` the vāra is a function of the Vedic day's sunrise alone, which is what UT-7.2's `panchanga.vara` rule
  (flagged iff the window holds more than one Vedic day, UT-7.1(c)) assumes. With `k_t` a date-line jump inside one
  Vedic day changed the vāra without a sunrise.
- For every chart whose clock keeps one date-line shift from the sunrise to the birth, which is every chart outside
  the few date-line changes of TZDB (astro-core §4.1.1 IK-7's sweep), `k_day = k_t` and nothing changes.
- Changed 2026-12-07 (E15 fix round 4): the Vedic day and the vāra used `k_t`. The request of this round (§16) to
  amend astro-core §6.2 Review log 10 ("For a chart, `offsetMinutes` is the resolved birth offset") and the IK-8
  "Pending" paragraph is done: both were amended in E4b/E4c fix round 5 (2026-12-07). Review log 10's rule now takes
  the vāra's and Vedic day's offset from the clock in force at the sunrise that began the Vedic day (this section),
  and IK-8's Pending item became a "Changed 2026-12-07" record. Review log 10's "Consequences" was qualified in fix
  round 6 (2026-12-08): consecutive windows give consecutive vāras only while `k` is constant; where it changes
  between two sunrises the vāra repeats (`k` falls by 1) or skips a weekday (`k` rises by 1), as astro-core §1.4.4
  says.

---

## 11. Types (UT-11; `src/shared/types/unknownTime.ts`, `chart.ts`)

```ts
// noSunrise: no sunrise is counted for D (S is NONE). The Sun may still rise while the clock reads D:
// UT-4.1 "A NONE S is not always 'the Sun does not rise'"; the TIME_UNKNOWN data name that sunrise (§9).
export type UnknownTimeFallback = 'noSunrise' | 'sunriseOutsideDay'
export type NoonResolution = 'single' | 'firstOfTwo' | 'afterGap'

export interface UnknownTimeAlternative<T> { value: T; start: JdUt; end: JdUt }   // clipped to the window

export interface DashaSeedCandidate {
  system: 'vimshottari' | 'yogini' | 'ashtottari'
  seedLord: PlanetId | YoginiName
  /** Full mahadasha length of seedLord in years (dashas §2.1, §3, §4.1). */
  years: number
  /** The Moon's nakshatras (0..26) in this candidate's span, in time order: 1 for Vimshottari/Yogini, 1..3 for Ashtottari (1..4 on a repeated date, UT-5). */
  nakshatras: number[]
  utWindow: { start: JdUt; end: JdUt }
  /** UT-6.3; null only where dashas R1 leaves a trueSolarSidereal boundary undefined. */
  md1EndEarliest: JdUt | null
  md1EndLatest: JdUt | null
  /** UT-6.5: the least and the greatest seedSensitivity.daysPerMinute over the span; null under a non-linear year. */
  sensitivityRange: { lo: number; hi: number } | null
  /** UT-6.4: the UT-7.2 keys over utWindow; on the chart's candidates only. */
  indeterminate?: string[]
  /** UT-6.4: UT-8 arcs over utWindow; on the chart's candidates only. */
  arcs?: Record<PlanetId, GrahaArc>
}

export interface DashaUnavailable { system: 'vimshottari' | 'chara'; reason: 'lagnaSeed' }

export interface GrahaArc {
  startLon: number          // λ(U0)
  endLon: number            // λ(U1)
  lo: number                // [0, 360)
  hi: number                // lo ≤ hi < lo + 360; may exceed 360
  stations: JdUt[]
  latLo?: number            // least ecliptic latitude over [U0, U1] (UT-7.1(a)); 0 for the nodes
  latHi?: number            // greatest. Both always set by the engine and the renderer mock; optional in the type only
                            // until two UI test literals carry them (test/ui/shell.test.ts, test/ui/planetTable.test.ts)
}

export interface UnknownTimeResult {
  anchor: UnknownTimeAnchor              // the setting
  anchorUsed: UnknownTimeAnchor          // after the polar fallback
  fallback: UnknownTimeFallback | null
  noonResolution: NoonResolution | null  // null when anchorUsed = 'sunrise'
  civilDate: CivilDate
  workingJdUt: JdUt
  window: { start: JdUt; end: JdUt }
  moonSigns: UnknownTimeAlternative<SignIndex>[]
  moonNakshatras: UnknownTimeAlternative<number>[]
  moonPadas: UnknownTimeAlternative<number>[]                  // UT-5: 0..107, the pāda index (since 2026-12-13)
  varas: UnknownTimeAlternative<WeekdayIndex | null>[]         // UT-5.1 (since 2026-12-13)
  dashaCandidates: DashaSeedCandidate[]
  unavailable: DashaUnavailable[]
  arcs: Record<PlanetId, GrahaArc>
  // UT-8; always set by the engine, optional in the type only for the renderer mock
  vargaDegArcs?: Partial<Record<VargaKey, Record<PlanetId, VargaDegArc>>>
  ayanamsaRange: AyanamsaRange                                 // UT-8.1 (since 2026-12-17, C149)
}

export interface AyanamsaRange { lo: number; hi: number }   // degrees, lo ≤ hi: the displayed ayanāṃśa over [U0, U1]

export interface VargaDegArc { lo: number; hi: number }   // lo in [0, 30), lo ≤ hi ≤ lo + 30; {0, 30}: every value
```

`ChartResult.indeterminate?: string[]` and `ChartResult.unknownTime?: UnknownTimeResult` are present iff
`input.timeKnown === false`.

The `TIME_UNKNOWN` warning's `data` (§9) is a plain record on the shared `Warning` type, not a type of this unit.

---

## 12. Cross-check section `unknown-ext` (UT-12)

The section is computed for **every** dump case. A case is an instant with a fixed offset, so its civil date is
treated as an unknown-time birth date, and the case's `timeKnown` field is not read. This deviates from the PF
wording "cases with `timeKnown=false`", which would make the 500-case sweep all `null` and the "0 diffs"
acceptance empty.

```
o = tz_offset_hours;  x = jd_ut + 0.5 + o/24;  JDN = floor(x);  D = the proleptic-Gregorian date of JDN
U0 = JDN − 0.5 − o/24;   U1 = U0 + 1;   noon = U0 + 0.5
anchor = core.time.unknownAnchor of the case's settings
sunrise anchor: k = dateLineShift(o·60, lon); S = sunriseOnCivilDate(D, {lat, lon, alt, k}); fallback as UT-4
```

- `λ_Mo` is the case's chart Moon. It is geocentric unless the case's `calc` turns topocentric on.
- Output, in this key order:

```
{ date: 'YYYY-MM-DD', window_start_jd, window_end_jd, anchor, anchor_used, fallback, working_jd,
  moon_signs: [{value, start_jd, end_jd}], moon_nakshatras: [{value, start_jd, end_jd}],
  dasha_candidates: [{system, seed_lord, years, nakshatras, start_jd, end_jd,
                      md1_end_earliest_jd, md1_end_latest_jd, sensitivity_range: {lo, hi} | null}],
  unavailable: [{system, reason}],
  indeterminate_conditional: [ sorted keys ],
  lat_range: { Su: {lat_lo, lat_hi}, …, Ke: {lat_lo, lat_hi} },
  varga_deg_arcs: { <K>: { Su: {lo, hi}, …, Ke: {lo, hi} }, … },
  moon_padas: [{value, start_jd, end_jd}],
  varas: [{value, start_jd, end_jd}],
  ayanamsa_range: {lo, hi} }
```

- `indeterminate_conditional` holds the UT-7.2 conditional keys of these families only:
  - `bodies.<P>.{sign, nakshatra, pada, motion}`;
  - `vargas.<K>.<P>` for the K of the core dump's `vargas` section and the nine grahas (the UT-7.2 rule: the walk's
    value is the varga sign **and part**), and `vargas.<K>.<P>.sign` for the same K other than D1 (the varga sign
    alone; since the Wave 2A close, 2026-12-09); `vargas.<K>.<P>.signLord` for the same K, D1 included (the sign's
    lord; since 2026-12-13);
  - `tara.<P>`, `avasthas.baladi.<P>`, `natures.Mo`, and `natures.Me` (since the Wave 2A close, 2026-12-09);
  - `panchanga.{tithi, karana, yoga, nakshatra, moonSign, sunSign, paksha, vara, sun, dayNight}`;
  - `dignity.combustion.<P>.orb` (since the Wave 2A close, 2026-12-09);
  - `dignity.combustion.<P>`, `dignity.yuddha.<P>` and `points.pushkara.<P>` for the nine grahas (since the Wave 2A
    close, ruling W8, 2026-12-09; the oracle reads the combust flag with the settings' per-graha orbs at P's
    combustion points of UT-7.2 test (c), the arcs' own samples and, since 2026-12-13, rules A and B, and the kālāṃśa
    measure is not one of its variants);
  - `dignity.<P>.exalted` for the nine grahas (since 2026-12-15, SCOPE C98; IR-BT §6.3);
  - `avasthas.jagradadi.<P>` (nine grahas) and `avasthas.deeptadi.<P>` (Su … Sa) (since the Wave 2A close, ruling W8,
    2026-12-09; the oracle evaluates the constant inputs at `U0`, where they equal the working chart's);
  - `vargas.<K>.<P>.dignity` (every K of the core dump's `vargas` section, the nine grahas), `vargas.<K>.<P>.sameAsD1`
    (the same K other than D1), and `upagrahas.<name>` and `upagrahas.<name>.sign` for the five Sun-based upagrahas
    (since the Wave 2A residue, ruling W14, 2026-12-09);
  - `strength.shadbala.<C>.<P>`, `strength.shadbala.saptavargaja.<V>.<P>`, `strength.ishtaKashta.<P>` (the seven
    grahas) and each row's key without `.<P>` (the strength keys paragraph of UT-7.2), and `strength.ahargana` and
    `strength.moonPakshaBenefic` (its *The context* bullet, since 2026-12-10), under the default strength settings:
    the oracle declares no `strength.*` leaf in `VARIANTS`, so a case patching one nulls its section (since the Wave
    2A residue, 2026-12-09). The case is an instant with a fixed offset: its clock is that offset (one date-line
    shift all window), and the chart whose Ṣaḍbala record decides whether the keys exist (strength §B3.0) is the
    case's own chart at `jd_ut`;
  - `upagrahas.<u>` for the six time-based upagrahas (`gulika`, `mandi`, `kaala`, `mrityu`, `ardhaprahara`,
    `yamaghantaka`) and, for their points X (Gk, Md, Kl, Mr, Ap, Yg) and the K of the core dump's `vargas` section
    other than D1, `vargas.<K>.<X>.sign` and `vargas.<K>.<X>.sameAsD1` (the conditional table's time-based upagraha
    row; since the Wave 2A residue, 2026-12-10);
  - the per-fact keys of the state walk (UT-7.1(d); since the Wave 2A residue, ruling W14, 2026-12-10):
    `karakas.<role>`, `karakas.karakamsha`, `karakas.<P>.advancement`; `arudhas.<K>.A<n>`, `arudhas.<K>.A<n>.lord`,
    `arudhas.<K>.UL`, `arudhas.<K>.colord.scorpio`, `arudhas.<K>.colord.aquarius` and `vargas.<K>.occupants.<s>` for
    the K of the core dump's `vargas` section; `argala.<R>` and `argala.<R>.<a>/<b>`; the `ashtakavarga.*` values;
    `dignity.aspects.<X>.full` and `.partial`; under the default `jaimini.arudha`, `points.argala`,
    `strength.ashtakavarga` and `jaimini.drishti` settings (none is a `VARIANTS` leaf). The record keys (`karakas`,
    `arudhas`, `argala`, `ashtakavarga`) are not in the section.

  The always-flagged keys depend on which seams exist and are not compared.
- `lat_range`: each graha's UT-8 `latLo` and `latHi` (UT-7.1(a): the latitude at the samples and at each turn of its
  latitude speed, bisected as a station is; the nodes 0 and 0), as `lat_lo` and `lat_hi`, in `PLANET_IDS` order
  (since the Wave 2A residue, 2026-12-09).
- `varga_deg_arcs`: UT-8 `vargaDegArcs` for the K of the core dump's `vargas` section and every graha (since the
  Wave 2A residue, 2026-12-10), compared within 1e-6 (N ≤ 60 times a longitude of the longitudes' class).
- `moon_padas` (UT-5 `moonPadas`) and `varas` (UT-5.1, the case's clock: the fixed offset o, one date-line shift
  `k = dateLineShift(o·60, lon)` all window; `value` the weekday index or `null`) (since 2026-12-13).
- `sensitivity_range`: UT-6.5 `sensitivityRange` of each candidate, compared within 1e-6 d per minute (since
  2026-12-17, C145): both sides take the same reads of one SE call; a refinement's last bracket (UT-6.5) holds a
  turn's value within 1e-9 d per minute.
- `ayanamsa_range`: UT-8.1 `ayanamsaRange` over the case window, `lo` and `hi` in degrees, compared within 1e-6° (the
  class of the core dump's `ayanamsa`; since 2026-12-17, C149). Both sides read `A` with the same SE function at the
  same instants; the case's settings choose the mode and the true or mean value.
- Tolerances are the existing contract of `oracle/compare.py`: `_jd` keys 1e-5 d; `lat_lo` and `lat_hi` 1e-6° (the
  latitudes come from the same SE call; a turn is bisected to 40 halvings on both sides, and a latitude moves at
  most about 1.2 °/d (the Moon's), so the bisection's last interval, below 1e-12 d, moves it less than 1e-11°; 1e-6°
  is the longitudes' class; the oracle's `TOLERANCE` hook); other floats 1e-9; integers, strings, booleans, nulls and
  lists of them exact. Seed lords use the TS ids (`Su` … `Ke`) and the Yoginī names. Nothing is
  loosened.
- An unsupported `dump_settings.calc` leaf makes the oracle section `null` (`VARIANTS`, ARCHITECTURE). So does
  `dasha.dasha.balanceMethod: 'time'` together with `core.positions.topocentric: true`: the oracle's ingress and
  egress Moon is geocentric. `oracle/variants/unknown.json` never patches the two together.
- Acceptance: 0 diffs over the standard sweep, and over a sweep with `core.time.unknownAnchor: 'sunrise'`.
- Status after reconciliation (2026-12-07): 0 diffs on every field of the section, `indeterminate_conditional`
  included, over the 500-case standard sweep (seed 4242) and over the `oracle/variants/unknown.json` sweep (12
  patches; 100 cases each for the first 10, 150 for the two time-balance patches: the sunrise anchor, its upper-limb and refraction variants, topocentric, true nodes with
  `alwaysRetrograde` off, the RAMAN calendar ayanāṃśa, the Lagna seed, start star 4 with `bphs28Abhijit`,
  `calendarYear`, a custom year, and `balanceMethod: time` alone and with `calendarYear`). The md1 bounds agree bit
  for bit. Two differences were resolved on the way:
  - The oracle walked `vargas.<K>.<P>` on the varga sign alone; it now uses `(sign, part)` as this section says.
    The keys this adds (413 in the standard sweep, 680 in the first 10 variant patches) were each checked by
    sampling the graha every minute of the window and at `U1 − 1e-8 d`: the varga sign stays the same and the part
    changes, every time.
  - Under the RAMAN calendar ayanāṃśa, `panchanga.sunSign` differed in 6 of 60 cases while the pañcāṅga module's
    `sunRashi` element resolved the calendar basis by itself. It now uses the basis it is given (panchanga §2.5.3),
    so `elementIndexAt('sunRashi', t, chartGeo)` is the chart-basis Sun sign of the birth record, as UT-7.2 says.
- Re-run after the integration with E4b, E4c, E5 and E10b (2026-12-07): 0 diffs over the 500-case standard sweep and
  over all 12 variant patches (100 cases each, 150 for the two time-balance patches). At the time the 1 200-case
  variant batch did not fit one TypeScript dump (`JSON.stringify` "Invalid string length"), and a 300-case batch
  could exceed the dump test's 60 s timeout, so the patches were run in four batches of 2–4, the TypeScript dump
  through vitest with a longer `--testTimeout` (the same test file and engine; requested from INT, §16).
  - Changed 2026-12-08 (time group, after owner ruling 3): both limits are gone. INT's `scripts/dump-ts.mjs` runs the
    TypeScript dump outside the test runner (no per-test time limit) and `test/integration/dump-runner.ts` writes it
    entry by entry (`JSON.stringify` of one entry at a time), so `oracle/variants/run.py
    oracle/variants/unknown.json` runs the whole batch as written (`oracle/variants/unknown.json` `$comment` updated).
- **The fixed polar batch** (E15 fix round 1). `oracle/gen_cases.py` draws latitudes up to 66°, so no sweep reaches
  the polar edges of the day walk (UT-7.1(c)). `test/unknown-time/polar-cases.json` is a fixed batch of 200 cases:
  50 (place, date) pairs at the edges of the polar day and night (Vorkuta, Norilsk, Tromsø on its own clock and on
  clocks 5 h east and 5 h west of it, Longyearbyen, Utqiaġvik, McMurdo), each at 15:00 by its fixed clock, under 4
  patches (sunrise anchor with `hinduGeometric`, `upperLimbRefracted` and `discCentreRefracted`, and `localNoon`).
  Run it like a sweep: `node scripts/dump-ts.mjs test/unknown-time/polar-cases.json ts.json`, `oracle/dump.py` on the
  same file, and `oracle/compare.py` on the `unknown-ext` section (the other sections belong to other packages).
  `oracle/variants/run.py` takes only generated cases, so it cannot run this batch (requested from INT, §16).
  - Before the fix: 386 differences, all in `panchanga.{vara, sun, dayNight}`. The oracle's walk read day/night
    from astro-core §6.4.3 `vedicDayAt` (which is `null` after a sunset without a next sunrise) instead of
    panchanga §8's `t < sunset` (130 differences, Tromsø), and it had no closure, so it missed the kind-(b) sunrise
    that no civil date claims (256, Norilsk). The TypeScript engine followed UT-7.1(c) as written.
  - After: 0 differences over the 200 cases; the oracle's `test_day_walk_polar_batch` checks the same 200 cases
    against the known-time `vara`, `sun` and `dayNight` sampled every minute (flagged exactly when the value changes),
    and E15-V19, -V22 pin the instants against JPL Horizons and timeanddate.com.
  - Re-run 2026-12-10 (Wave 2A residue, ruling W14; the Lagna walk of UT-7.1(d) on both sides): every case of the
    batch lies beyond 90° − ε, so it exercises the walk's flips. 0 differences in `unknown-ext` over the 200 cases. On
    the way, 13 cases (a working moment without day parts or without a next sunrise, jaimini-misc §9.4) differed by
    228 keys each: the oracle listed `vargas.<K>.<X>.sign` and `.sameAsD1` of the six time-based upagrahas although
    the working chart has no such position (its record is `null`); it now follows "each key only when the working
    chart has its field" (UT-7.2, the `upagrahas.<u>` row), as the engine does.
- Re-run at E15 fix round 1 (2026-12-07), after the leap-second and date-line changes (UT-3, UT-9, which a fixed-
  offset dump case does not reach): 0 differences over the 500-case standard sweep (seed 4242) and over the polar
  batch.
- Re-run at E15 fix round 3 (2026-12-07), after the UT-9 message change (which the section does not carry): 0
  differences over the 500-case standard sweep (seed 4242), every section; `unknown-ext` 15 keys, 22 921 values. The
  message itself was compared outside the dump, TypeScript `computeChart` against the oracle's `resolve_unknown` +
  `analyse` on the same zone clock, for 14 dates under both anchors: the 1844-12-31 slivers at 116°, 118° (10° and
  15° N), 119.5° E, Vigan and Pacific/Guam 141.75° E; Manila 1845-01-01; 118° E 1844-12-30; and E15-V01, V06, V13,
  V14, the St John's 1988-04-03 gap and Apia 1892-07-04. 26 of the 28 messages and `data` blocks are identical
  (JD fields within 1e-5 d). The two others are not about the message (§15 item 12):
  - New York 2025-03-09, `sunrise`: `<T>` is 07:21:18 in TypeScript and 07:21:17 in the oracle. The sunrise JD
    agrees to 3e-9 d, but JD UT ↔ UTC differs by 0.14 s between the two Swiss Ephemeris builds (TypeScript's
    `sweph` 2.10.4, the oracle's pyswisseph 2.10.03; ΔT for recent years, 0.34 s at 2026-12-25), so the echo rounds
    to different seconds.
  - Apia 1892-07-04 under `zoneLmt`, `sunrise`: the two take the sunrise of different occurrences of the repeated date.
    The same holds under the default `birthplaceLongitude` (found by the round-3 review; the round-3 comparison ran
    Apia under `zoneLmt` only): TypeScript 06:28:03 (UTC−11:27:04), the oracle 06:27:58 (UTC+12:32:56), working
    moments a day apart. Resolved at fix round 4 (UT-4.1 `c`, E15-V27).
- Re-run at E15 fix round 4 (2026-12-07), after the UT-9 length format, the sunrise of a repeated date (UT-4.1 `c`,
  UT-9 sentence 2) and the Vedic day's date-line shift (UT-10.7). A dump case has a fixed offset, so none of the three
  reaches the section: 0 mismatches over the 500-case standard sweep (seed 4242), every section; `unknown-ext` 15
  keys, 22 921 values, as at round 3. The messages were compared outside the dump as at round 3, TypeScript
  `computeChart` against the oracle's `resolve_unknown` + `analyse` on the same zone clock, for 22 dates under both
  anchors (44 inputs): the 14 round-3 dates; Apia 1892-07-04 now also under the default `birthplaceLongitude`;
  Pacific/Guam 1844-12-31 at 140°, 144° and 144.74° E and at Hagåtña; America/Sitka 1867-10-19 under both policies;
  and Pacific/Kwajalein 1969-09-30. 43 messages and `data` blocks (or refusals) are identical. The other is New York
  2025-03-09 under `sunrise`, round 3's 0.14-s difference between the two Swiss Ephemeris builds. The five sunrise
  messages on a repeated date (Apia and Sitka under both policies, Kwajalein) carry sentence 2's new form in both.
- The chart's vāra (UT-10.7, fix round 4) was compared the same way: TypeScript `computeChart` against the oracle's
  `chart_vara` on known-time charts at 17 minutes past every hour, for three or four days around nine date-line
  changes (Pacific/Apia 2011-12-30 and 1892-07-04; Asia/Manila 1844-12-31 at Manila and at 118° E; Pacific/Guam
  1844-12-31; America/Sitka 1867-10-19; Pacific/Kwajalein 1969-09-30 and 1993-08-21; Pacific/Kiritimati
  1994-12-31), with New Delhi 2026-12-24 … 27 as a control, under both LMT policies; readings of a repeated date are
  entered with an offset choice. 1 680 charts, the same instant in both (within 1 s), 0 differences in the vāra index,
  the civil weekday and `differsFromCivil`. 136 charts have `k_day ≠ k_t`, and on each of them the vāra differs from
  the one `k_t` gives; none is at New Delhi.

---

## 13. Tests (UT-13)

| Id | Test | Kind |
|---|---|---|
| T1 | ORC-DS8 (E15-V01): 3 contiguous Vimśottarī candidates [Ra, Ju, Sa] covering the day; boundaries against DRIK-DP. 2026-12-08: the calendar zone of UT-6.3 (E15-V36, Buffalo 1883-11-18 under `calendarYear`): the latest first-MD ends of Jupiter and Piṅgalā against the vector, and against `A(n) + f (A(n+1) − A(n))` on the birthplace clock's 05:00:00Z anniversaries with each implementation's own Moon (TS and oracle); `unknownTimeAlternatives` carries `resolveChartTime`'s record and gives the chart's candidates (TS; a probe that dropped the birthplace clock from the alternatives failed all four TS tests by 1 168 809 ms) | external |
| T2 | INV-057 property, 2000 random (date, zone, place) cases by default (`E15_T2_CASES`), seed 57: 26 zones with DST, half- and quarter-hour offsets, date-line moves and LMT eras; about a third of the dates are clock-change days; 85% `zone`, 10% `fixedOffset`, 5% `lmt`; every fifth case topocentric. Vimśottarī and Yoginī 1–3, Aṣṭottarī 1–2, `moonSigns` 1–2; on a repeated date (window over 26 h, checked to be a `firstOfTwo` noon with the two noons over 23 h apart and the window at most 50 h) Vimśottarī and Yoginī 1–4, Aṣṭottarī 1–2, `moonSigns` 1–3. Each list tiles `[U0, U1)` bit for bit, values advance, counts equal the number of distinct values, and for geocentric charts the lists equal panchanga `elementsInWindow` bit for bit. Evidence run: 30 000 cases, all pass (6110 clock-change days, 13 299 with two Moon signs, 902 with three nakṣatras, one repeated date). | property |
| T3 | For every candidate, `t = s + q(e − s)` for `q ∈ {0, 0.25, 0.5, 0.75, 0.999}`: a known-time chart at `t` has the first MD lord `seedLord` and the first MD end in `[md1EndEarliest − 1e-6, md1EndLatest + 1e-6]`. One case per settings variant by default (`E15_T3_CASES`): every year length (custom at 300 d), time balance, `bphs28Abhijit`, start stars 4, 5, 8, topocentric. Evidence run: 150 cases, all pass. | property |
| T4 | Soundness: random unknown-time charts, one per settings variant by default (12; `E15_T4_CHARTS`), 200 in the evidence run, plus 24 edge cases always (the repeated date Apia 1892-07-04 under both LMT policies, with the `localNoon` anchor and, from fix round 4, with the `sunrise` anchor (E15-V27), Santiago 1916-07-01, St John's 1988-10-29, New York 1883-11-18; the day walk's polar edges, fix round 1: Norilsk 2031-05-24 and 05-25, Tromsø 2026-11-28 under `upperLimbRefracted`; and the `bodies.<P>.motion` rule, fix round 2: Sydney 2024-04-01 (Me) and New Delhi 2026-12-11 (Ju) with extra known-time charts at 23:30 and 23:59, Kathmandu 2020-10-12 (Ma) under `stationaryFraction` 0.611276632 with an extra one at 07:20 NPT, New Delhi 2024-04-06 (Ra, Ke) under the true node with `alwaysRetrograde` off with an extra one at 23:09:50 IST, inside a 17-s artifact; and, from the Wave 2A close, New Delhi 2024-04-02, a Mercury station, for `dignity.combustion.Me.orb`; Chennai 1980-03-16 for `dignity.combustion.Mo` and `points.pushkara.Mo`; Chennai 1980-03-03, where Mercury is combust all day and no combustion key may be flagged, and where the Moon's sign change does not reach Mercury's sign, so `natures.Me` is not flagged; and Chennai 1987-08-23, where Mars and Venus are inside the yuddha orb all day with one outcome, so no `dignity.yuddha.<P>` is flagged; and, from 2026-12-13 (IR-SU Request 16), test (c)'s three New Delhi days under their orbs, for `dignity.combustion.<P>` changing and returning inside one sample step: 2026-12-09 (Mo, orbs {0.1, 0.1}), 2399-04-29 (Ve, {0.03, 0.03}) and 2399-11-18 (Me, {22.738147, 22.738147}), each with an extra known-time chart in the middle of the span the hourly samples miss (06:20, 11:29 and 18:19 IST), and test (d)'s Chennai 1987-08-23 under `excludeCombust` with Venus's orbs {0.0005, 0.0005}, for `dignity.yuddha.Ma` and `.Ve`, with an extra one at 11:54:37 IST; and, from Port-C hub review 2 (2026-12-13), test (c)'s two station days: Chennai 2024-04-25 under the default orbs, where Mercury's orb turns and its flag holds, and New Delhi 2024-04-02 under Mercury's orbs {14.57, 12}, combust only from 03:17:55 IST to its station at 03:43:42, with an extra known-time chart at 03:30 IST; each asserts that its keys are flagged and really change). The key-to-extractor map has the families `dignity.combustion.<P>` (`combust`, `measure`, `fellBackToLongitude`), `dignity.yuddha.<P>` (P's wars and exclusions without the continuous fields), `points.pushkara.<P>` (As and the nine grahas), `vargas.<K>.<P>.sign` (the varga sign alone, K ≠ D1) and `vargas.<K>.<P>.signLord` (the lord of the varga sign, every K; since 2026-12-13). The oracle checks the same four cases (`test_motion_rule_last_step_and_guard`), and that the true node under `alwaysRetrograde` is never flagged on a day with a station (New Delhi 2024-12-08). The oracle runs the day-walk part of T4 on the fixed polar batch (§12): 200 cases, the known-time `vara`, `sun` and `dayNight` every minute, flagged exactly when they change. Known-time charts at `U0 + j(U1 − U0)/48`, `j = 0..47`: every key **not** in `indeterminate` has the working chart's value. A key-to-extractor map covers every key family of UT-7.2, and the test asserts that every top-level, body and varga field of the chart is either covered by a family or listed as continuous. Evidence run (re-run at fix round 2, 2026-12-07): 212 charts × 48 plus the edge cases' extra charts, 11.9 M comparisons, all pass; per family, how often a flagged key really changed at a sample is printed (for example `vargas.<K>.<P>` 86 112 of 86 417, `dignity` 132 of 143, `bodies.<P>.motion` 19 of 51). | property |
| T5 | Completeness on the external vectors (each flagged key listed in E15.json is present; each "not flagged" key is absent). | external |
| T6 | Known-time charts: in the suite, a known-time chart has neither field, keeps its sensitivity result, `timeKnown: true` equals an absent `timeKnown`, and no chart has an exact duplicate warning. The pre-E15 byte-identity of §10.4 was checked once as evidence (the reverted-item variants over the 220-chart corpus, §10.4), because the pre-E15 output cannot be regenerated inside the suite. | regression |
| T7 | De-duplication: a synthetic list with exact and near duplicates (same code, other message); a Tromsø chart keeps one of each distinct `SUNRISE_POLAR`. | unit |
| T8 | `TIME_UNKNOWN` messages and data for E15-V01 (noon), V05 (sunrise), V14 (fallback), V13 (firstOfTwo), V06 (23 h), V11 (22 h, 26 h); the two-frame sunrises V17 (`startsNextDay`), V18 (`sunriseOutsideDay`) and V19 (`beforeLocalMeanMidnight`); the territory clock V20 (Belfast LMT, both anchors); the territory clock ending within the window V29 (Strasbourg on Armistice day: the sunrise record's own `TIME_TERRITORY_LEGAL_TIME`, none on the noon record, 2026-12-08), and in the oracle the UT-4.2 note rule's other branches; the iṣṭakāla echo V21 (also in `test/integration/chart.test.ts`); the leap second V23 (no "lasted" sentence; `windowSeconds` 86 400 in all three modes); the noon after a date-line jump, fix round 3: V25 (118° E, both anchors, the whole message) and V26 (Vigan, the one-second step, the whole message), and in the oracle synthetic `afterGap` leads (no fallback and `noSunrise`) and a dated jump; fix round 4: the length without leading zero units (V25, V26, and V28, Pacific/Guam at 144.74° E, "lasted 2 s"; in the oracle synthetic windows of 2 s, 19 min, 11 min 52 s and 23 h 0 min), the sunrise of a repeated date's first occurrence and its sentence (V27, Apia 1892-07-04, both LMT policies), and the vāra of the 118° E sliver chart (V25, Monday, UT-10.7); 2026-12-08: the days at a per-birthplace `From`, `windowSeconds` measured to and from the jump (V30 … V34: the eve 86 400 with no "lasted" sentence, the first day 84 659 and 86 167), the oracle's clock built from the spec (4λ until `From`, then the legal clock); a window that starts in the zone's LMT era and a noon after it (V35, Buffalo 1883-11-18: 23 h 44 min 29 s; the oracle's clock 4λ until the zdump instant, then EST), and its birthplace clock (TS). | unit/external |
| T9 | Errors: E15-V12 (skipped day); E15-V24 (Manila 1844-12-31, skipped under both LMT policies, also at Davao; not refused in `lmt` and `fixedOffset` mode; at 118° E the 11 min 52 s after the jump give a chart with an `afterGap` noon); `timeKnown: 'no'`; `timeKnown: false` with `timeMode: 'ishtakala'` (IK-7.6 message). Also the clock edge cases: the repeated date (Apia 1892-07-04), the one-second step (Santiago 1916-07-01; Manila 1845-01-01 under `birthplaceLongitude`, 24 h − 4 s), the 118° E neighbour 1844-12-30 (23 h 48 min 08 s), and in the oracle a synthetic gap over 12:00 of D and 00:00 of D+1 (UT-4.1); fix round 4: Hagåtña 1844-12-31 (E15-V28), where the birthplace clock reads the date for 0.27 s and no whole second, refused with UT-3's message. | unit |
| T10 | Gating: unknown time gives `sensitivity` null, no astro-core §1.4 or §1.4.8 warning, and `ChartResult.time` equals the `resolveTime` IPC result. | unit |
| T11 | `unknown-ext` 0 diffs (UT-12). | cross-check |
| T12 | The lists and keys added on 2026-12-13 (TS `test/integration/unknown-time-day-ranges.test.ts`; oracle `test_moon_padas_and_varas`, `test_sign_lord_key`, `test_combustion_points`). UT-5 `moonPadas` and UT-5.1 `varas`: 10 random unknown-time charts (properties: each list tiles `[U0, U1)` bit for bit; `moonPadas` advances by one pāda, has at most 7 entries (11 on a repeated date) and, merged by nakṣatra, equals `moonNakshatras` bit for bit; `panchanga.vara` is listed iff `varas` has more than one entry) and the vectors Chennai 1980-03-16 (Saturday until the 06:19:15 IST sunrise, then Sunday) and E15-V22 Tromsø 2026-11-28 (Friday until its Vedic day ends 1 d after its sunrise, then no vāra); each entry's value is the known-time chart's at its span's start and middle. UT-7.2 `vargas.<K>.<P>.signLord`: the row's three Chennai vectors (1980-03-14, 05-17, 03-16), each with a sweep of known-time charts over the day (TS 97 points, oracle 289): a `signLord` key is listed iff the sweep sees the lord move. UT-7.2 test (c), the combustion points: its three New Delhi vectors (rules A and B, `dignity.combustion.<P>` listed under the vectors' orbs and not under the defaults), the listed flag really changing at the span's middle, and yogas §4.1's combust cuts at the span's two ends (TS, 0.01 s against the engine's own flag); its two station vectors (Chennai 2024-04-25 under the default orbs: `dignity.combustion.Me.orb` listed, `dignity.combustion.Me` and `avasthas.deeptadi.Me` not; New Delhi 2024-04-02 under Mercury's orbs {14.57, 12}: `dignity.combustion.Me` listed, the station's two readings different and the flag combust inside the span; under the default orbs not listed); and test (d)'s New Delhi 2024-04-02 under `maxSeparationDeg` 21 (four wars with one outcome all day: Mercury's orb key listed, no `dignity.yuddha.<P>`); oracle `test_combustion_station_points`. Rule B's topocentric form (SCOPE C68): New Delhi 2023-10-26 under topocentric settings, Venus's two inner points in 05:00–06:00 IST each inside its band of r's sign changes (an independent pyswisseph scan), none under geocentric settings (TS `combustPoints`; oracle `test_combustion_points_topocentric`).
| T13 | The D1 exaltation key `dignity.<P>.exalted` (UT-7.2; added 2026-12-15, SCOPE C98; IR-BT §11 item 9): IR-BT §10.5's EX-D-01 and EX-D-02 under both `exaltationScope` values (TS `test/unknown-time/exaltedKey.test.ts`; the oracle's test of the same vectors); on days chosen for each branch (the Moon entering Taurus and passing Ta 3°, Mercury passing Vi 15° and Vi 20°, the Sun entering and leaving Aries, the mean Rāhu entering Taurus under every `nodeScheme`) and on seeded random unknown-time charts, the key is listed iff P's label read directly at 5-min steps and at `U1 − 1 ms` is `exalted` at some instants and not at others. | unit |
| T14 | UT-6.5 `sensitivityRange` (TS `test/unknown-time/sensitivityRange.test.ts`; C145): the §6.5 vector (New Delhi 2025-10-08: Ketu's interior turn, Bhrāmarī, Śukra, Budha) within 1e-5 d per minute, and a known-time chart's sensitivity at three instants of each span equal to the test's own read there; on every candidate of that day, of New Delhi 2025-10-02 under `bphs28Abhijit` (three pieces in the Saturn candidate) and of seeded random unknown-time charts under each linear year, both balance methods, `bphs28Abhijit` and topocentric settings, `lo ≤ sens(t) ≤ hi` at 1441 instants of the read span (its ends included), and `lo` and `hi` equal to the least and the greatest of those reads, each key change bisected and each extreme refined; each within the §6.5 "Precision" bound of the candidate (4e-8 °/d geocentric, 8e-3 °/d topocentric, times the largest `n·ydEff/(spanDeg·1440)` of the reads); `null` under `calendarYear` and `trueSolarSidereal`. | unit |
| T15 | UT-8.1 `ayanamsaRange` (TS `test/unknown-time/ayanamsaRange.test.ts`; C149): the §8.1 vectors (Chennai 1974-08-23; 1980-03-16, whose interior maximum is the greatest; 1990-10-04, marked by its interior minimum alone) within 2e-4″, with their printed arcseconds; on seeded random unknown-time charts under `LAHIRI`, `RAMAN`, `TRUE_CITRA` and `TRUE_PUSHYA`, true and mean, `lo ≤ A(t) ≤ hi` within the §8.1 bound at 1441 instants of the window (its ends included), and `lo` and `hi` equal to the least and the greatest of those reads within that bound; the mean value of `LAHIRI` gives `{A(U0), A(U1)}` exactly. The renderer (TS `test/ui/ayanamsaVaries.test.ts`): the status bar's item, its `+n` list entry, the header chip in its full and bare forms and the inspector's birth Pañcāṅga carry the shared Varies mark, with the range in its title, on 1974-08-23 and 1990-10-04, and no mark on 1980-03-16 or a known time. | unit |
---

## 14. External vectors (`test/fixtures/external/E15.json`)

Values come from DRIK-DP, DRIK-VT, JPL-H, TZDB, TAD, ASTRO-FAQ and TAP-270, plus the published rules applied by
hand: clock arithmetic, `Y × 365.256363004 d`, and linear interpolation where marked. E15-V36 also takes the Moon's
longitude at one instant from the Swiss Ephemeris (Astrodienst, through pyswisseph on this machine) and applies
dashas §1.2.2's calendar-year rule by hand. None comes from this repository's code.
- Tolerance for E15-V36's first-MD ends: 5e-6° of Moon longitude through the balance arc. The engine's Swiss
  Ephemeris build and pyswisseph 2.10.03 differ in ΔT by 0.0156 s at U0, which moves the Moon 2.6e-6°.
- Tolerance for DRIK-DP times: ±2 min. Drik prints whole minutes; its nakṣatra ends sit about 0.5 min from SE
  Lahiri (panchanga §1.4).
- Tolerance for interpolated first-MD ends: stated per vector. It is 0.03° of Moon longitude (Drik's minute
  rounding at both ends of the interpolation span, the Drik–SE offset, and the curvature of the Moon's motion)
  carried through the balance arc.

| Id | Case | Rules |
|---|---|---|
| E15-V01 | New Delhi 2026-12-25. ORC-DS8: Ārdrā, Punarvasu and Puṣya; Vimśottarī [Ra, Ju, Sa]; Yoginī [Maṅgalā, Piṅgalā, Dhānyā]; Aṣṭottarī [Su]; two Moon signs; JPL arc 15.203°. Flags: tithi, karaṇa, yoga, vāra. Not flagged: paksha, masa. | UT-3, 5, 6, 7 |
| E15-V02 | New Delhi 2025-10-08. Revatī→Aśvinī wrap: [Me, Ke, Ve], [Ulkā, Bhrāmarī, Bhadrikā], Aṣṭottarī [Ra] across 0° | UT-5, 6 |
| E15-V03 | New Delhi 2025-10-07. Full moon: paksha, tithi and masa (pūrṇimānta) flagged; Moon sign constant | UT-7 |
| E15-V04 | New Delhi 2026-06-03. One nakṣatra all day: one candidate per system; `arc27` vs `bphs28Abhijit` bounds | UT-6, 7 |
| E15-V05 | New Delhi 2026-12-07. Aṣṭottarī 2 candidates [Ma, Me]; sunrise anchor (DRIK-VT 07:00:46) vs noon; Moon sign differs between the two anchors | UT-4, 6 |
| E15-V06 / V07 | New York 2025-03-09 (23 h) and 2025-11-02 (25 h) | UT-3, 9 |
| E15-V08 / V09 | Asia/Kolkata 1941-10-01 (23 h) and 1942-05-14 (25 h) | UT-3 |
| E15-V10 | America/St_Johns 1990-10-27 and 1990-10-28: overlapping windows (covering) | UT-2, 3 |
| E15-V11 | America/St_Johns 1988-04-03 (22 h) and 1988-10-29 (26 h) | UT-3, 9 |
| E15-V12 | Pacific/Apia 2011-12-30: skipped day, refused | UT-3 |
| E15-V13 | New York and Chicago 1883-11-18 ("day of two noons"): `firstOfTwo` | UT-2, 4, 9 |
| E15-V14 | Tromsø 2026-12-07, sunrise anchor, polar night: fallback to noon; vāra not flagged | UT-4, 7 |
| E15-V15 | New Delhi 2026-01-14, Makara saṃkrānti 15:13. Flagged: sunSign, ayana (sidereal), Su sign, Su pada, Su D9, dignity, solar-sidereal ṛtu. Not flagged: lunar ṛtu, tropical ayana, solar-tropical ṛtu. With the RAMAN calendar ayanāṃśa: sunSign, Su sign and Su D9 still flagged (chart basis); sidereal ayana and solar-sidereal ṛtu not flagged (the calendar saṃkrānti falls about 1.4 d earlier, before the window). | UT-7 |
| E15-V16 | Anchor convention (ASTRO-FAQ, TAP-270) | UT-4 |
| E15-V17 | Vorkuta (Europe/Moscow, UTC+3:00) 2020-07-07, sunrise anchor. JPL-HZ (from E5): the Sun-centre rise of 2020-07-07T20:04:01.3Z reads 23:04:01 on 2020-07-07 but belongs to the 2020-07-08 Vedic day, so S is NONE, `cs` is `startsNextDay`, and the fallback noon is 09:00:00Z. `panchanga.vara` is flagged. | UT-4, 9 |
| E15-V18 | Vorkuta 2020-07-08, sunrise anchor: the sunrise counted for that date is the same 20:04:01.3Z of the day before, outside `[U0, U1)`: `sunriseOutsideDay`, message names the reading. | UT-4, 9 |
| E15-V19 | Norilsk (Asia/Krasnoyarsk, UTC+7:00) 2031-05-24, sunrise anchor. JPL-HZ (from E5): rise 2031-05-23T18:07:09.9Z, clock 01:07:09 on 2031-05-24, before local mean midnight (λ 88.2°): S NONE, `cs` `beforeLocalMeanMidnight`. | UT-4, 9 |
| E15-V20 | Belfast (zone Europe/London) 1870-06-01, Irish LMT territory (TZDB, E4b-LM10-10: −23.70164 min). Noon: 12:23:42.098Z, `UTC−00:23:42`, `birthplaceLmt`. Sunrise: JPL-HZ rise 04:02:24.8Z ±60 s, clock 03:38:42. Warnings `TIME_UNKNOWN`, `TIME_LMT_BIRTHPLACE`, `TIME_TERRITORY_LEGAL_TIME`. | UT-2, 4.2, 9 |
| E15-V21 | New Delhi, iṣṭakāla 52 ghaṭī 28 1/12 vighaṭī after the 2026-12-07 sunrise (`mean24min`, `upperLimbRefracted`; E4c-P2): the chart is computed at the echoed wall 2026-12-08T04:00:00 (±10 s), not the placeholder 2026-12-07T12:00:00; vāra Monday (index 1) though the civil day is Tuesday. | UT-10.1 |
| E15-V22 | Tromsø (Europe/Oslo, UTC+1:00) 2026-11-28, `upperLimbRefracted`, the first day of the polar night. TAD: 27 Nov sunrise 11:20, sunset 11:42 CET; 28–30 Nov "Down, doesn't rise". Friday's Vedic day has no next sunrise and ends 1 d after its sunrise, near 10:20Z on the 28th, inside the window: before it vāra 5 and night, after it no Vedic day (`null`, `null`). `panchanga.vara`, `sun`, `dayNight` flagged; ±300 s (TAD's whole minutes, upper limb). | UT-7 |
| E15-V23 | New Delhi 2017-01-01 holds the UTC leap second 2016-12-31T23:59:60Z (IERS-C52; 05:29:60 IST). `windowSeconds` 86 400 and no "lasted" sentence in `zone`, `fixedOffset` and `lmt` mode; the JD UT window is 86 401 s (±0.05 s). | UT-3, 9 |
| E15-V24 | Manila 1844-12-31 (TZDB: −15:56:08 LMT until 1844-12-31 00:00, then +8:03:52; the 1844 proclamation). Refused as skipped under `zoneLmt` (no instant reads the date) and under `birthplaceLongitude` (3.7 s of the date at Manila, before the jump, without a noon). Under `zoneLmt`, 1844-12-30 and 1845-01-01 are 24 h days around the transition 1844-12-31T15:56:08Z. | UT-3, 4 |
| E15-V25 | Manila 1844-12-31 at 118° E (10° N), default `birthplaceLongitude`: the window is the 11 min 52 s after the jump (15:56:08Z … 16:08:00Z), the noon `afterGap` at 23:48:08 (UTC+7:52). The whole `TIME_UNKNOWN` message (UT-9 `<N>`, dated `<A>`/`<B>`) under both anchors; under `sunrise` the fallback is `sunriseOutsideDay`, with JPL-HZ's rise 1844-12-30T22:28:28.2Z (geocentric), 06:20:28 on 1844-12-30 by the clock before the jump (±60 s). Fix round 4: the vāra of the chart is Monday (index 1, civil weekday Tuesday 2), the weekday of that sunrise on the clock in force at it (UT-10.7). | UT-2, 3, 4, 9, 10.7 |
| E15-V26 | Manila 1844-12-31 at Vigan (GeoNames 1679980), default `birthplaceLongitude`: 4λ = +8:01:32.8656, the reading at the jump 23:57:40.87 truncates to a skipped 23:57:40, so the date and the noon start at 23:57:41 (15:56:08.134Z, the UT-2 one-second step); 139 s; the whole message. | UT-2, 3, 4, 9 |
| E15-V27 | Pacific/Apia 1892-07-04, `unknownAnchor: 'sunrise'`, under `birthplaceLongitude` and `zoneLmt`: the date occurred twice (TZDB: +12:33:04 until 1892-07-05 00:00, then −11:26:56; the birthplace mean time 4λ = −11:27:04 and +12:32:56). The sunrise is the first occurrence's, JPL-HZ 1892-07-03T17:55:02.9Z (geocentric) ±60 s, read 06:27:58 (UTC+12:32:56) and 06:28:06 (UTC+12:33:04); the second occurrence's is a day later. The message says the date occurred twice. Vāra Monday. | UT-4, 9, 10.7 |
| E15-V28 | Pacific/Guam 1844-12-31 under the default `birthplaceLongitude` (TZDB: −14:21:00 LMT until 1844 Dec 31, then +9:39:00 LMT until 1901). At 144.74° E (4λ = +9:38:57.6) the reading at the jump, 23:59:57.6, truncates to a skipped 23:59:57: the date is read from 23:59:58 (14:21:00.4Z) to 1845-01-01 00:00 (14:21:02.4Z), 2 s, "lasted 2 s" (measured from the jump at 14:21:00.000Z since 2026-12-08: 2.4 s, still 2). At Hagåtña (GeoNames 4044012, 144.74886° E) the clock reads the date for 0.27 s only, no whole second of it: refused. | UT-2, 3, 9 |
| E15-V29 | Strasbourg (GeoNames 2973783) 1918-11-11, Europe/Paris, owner ruling 3: German legal time until the Armistice bound 11:00Z, then France's (zdump Europe/Berlin CET +1:00, Europe/Paris WET +0:00). The window is 1918-11-10T23:00Z … 1918-11-12T00:00Z, 25 h. Noon: 12:00:00Z on France's time, `iana`, no territory note. Sunrise (MEEUS by hand, 06:35:19.6Z ±60 s): 07:35:19.6 on German time, `territoryLegal`, with IK-8's `TIME_TERRITORY_LEGAL_TIME` worded for the working moment (UT-4.2, fix of 2026-12-08). | UT-2, 3, 4, 9 |
| E15-V30 | Strasbourg (GeoNames 2973783) 1893-03-31, the eve of German legal time (LM-10, ruling R8: From 00:00 of Strasbourg mean time on 1893-04-01, 1893-03-31T23:29:01.0728Z). The window is 1893-03-30T23:29:01.073Z … 1893-03-31T23:29:02.000Z (`U1` after the one-second step); `windowSeconds` 86 400 measured to the jump (86 401 before 2026-12-08); no "lasted" sentence. Noon 11:29:01.073Z, UTC+0:30:59. | UT-2, 3, 9 |
| E15-V31 | Strasbourg 1893-04-01, the first day of German time: `afterGap` start 00:29:02 (23:29:02.000Z), end 1893-04-01T23:00Z; 84 659 s from the jump, "lasted 23 h 30 min 59 s" (84 658, "23 h 30 min 58 s" before). Noon 11:00:00Z, UTC+1:00. | UT-2, 3, 9 |
| E15-V32 | Derry (GeoNames 2643736) 1880-08-01, Europe/London, the eve of Dublin Mean Time (From 1880-08-02T00:29:14.2416Z): window 00:29:14.242Z … 1880-08-02T00:29:15.000Z; 86 400 to the jump (86 401 before); no sentence. Noon 12:29:14.242Z, UTC−0:29:14. | UT-2, 3, 9 |
| E15-V33 | Derry 1880-08-02: `afterGap` start 00:03:54 (00:29:15.000Z), end 1880-08-03T00:25:21Z; 86 167 s from the jump, "lasted 23 h 56 min 7 s" (86 166 before). Noon 12:25:21Z, UTC−0:25:21. | UT-2, 3, 9 |
| E15-V34 | Mulhouse (GeoNames 2991214) 1893-03-31, the eve of German time (From 23:30:41.1216Z): window 1893-03-30T23:30:41.122Z … 1893-03-31T23:30:42.000Z; 86 400 to the jump (86 401 before); no sentence. Noon 11:30:41.122Z, UTC+0:29:19. | UT-2, 3, 9 |
| E15-V35 | Buffalo (GeoNames 5110629) 1883-11-18 under `birthplaceLongitude`: America/New_York's LMT ends at 17:00:00Z (TZDB, zdump -v), where Buffalo's clock went forward from 11:44:29.19 of its mean time (−5:15:30.8088) to 12:00:00 EST. Window 05:15:30.809Z (00:00 Buffalo mean time, `single`) … 1883-11-19T05:00:00.000Z; 85 469 s, "lasted 23 h 44 min 29 s". Noon 17:00:00Z (EST's first reading, `single`), UTC−5:00. The chart carries the birthplace clock `[{null, fixed −315.51348}, {17:00:00Z, zone}]` (astro-core §4.4 LM-10 "Which charts"; the TS tests, and the oracle's presence twin `oracle/py/timeinput_clock.py` since 2026-12-08), so the window start reads 00:00:00, not 00:19:28 (New York's LMT). | UT-2, 3, 4, 9 |
| E15-V36 | E15-V35's day under `dasha.yearLength = calendarYear` (UT-6.3's calendar zone): the candidates count their calendar years on the chart's birthplace clock, so every anniversary of U0 is 00:00:00 EST on 18 November (05:00:00Z; on New York's LMT line it would be 05:19:28.809Z, 1 168 809 ms later). The Moon at U0 (81.92721281°, Punarvasu; Swiss Ephemeris through pyswisseph, not this repository's code) gives Vimśottarī Jupiter's latest first-MD end 1897-07-27T02:08:20.285Z and Yoginī Piṅgalā's 1885-08-04T16:38:32.535Z (5e-6° of Moon longitude through the balance arc: 0.0022 d and 0.00028 d); with each implementation's own Moon the end is `A(n) + f (A(n+1) − A(n))` on those anniversaries to 1 ms. `unknownTimeAlternatives` carries `resolveChartTime`'s record (the birthplace clock included) and the chart's candidates. | UT-6, 10.1 |

Corrections made to the fixture at implementation (none changes a sourced value):
- The settings patches of the V01 and V04 variants are under `dasha.` (`dasha.vimshottari.startStar`,
  `dasha.ashtottari.nakshatraScheme`), the actual `CalcSettings` paths; they had been written without the prefix.
- `tara.Mo` moved from V01's flagged list to its "not flagged" list: the Moon's own tārā is Janma at every instant
  (jaimini-misc §10.2), so it can never be indeterminate. `tara.Su` (the Moon changes nakṣatra) is flagged instead.
- V15 gains a RAMAN calendar-ayanāṃśa variant (reconciliation, 2026-12-07). It pins the basis of the birth
  `sunSign` (chart) against ayana and ṛtu (calendar), which an earlier pañcāṅga element function had mixed up (§12
  status). The RAMAN ayanāṃśa is 1°26′46″ smaller than Lahiri's (Erlewine's B1950 table, astro-core §2.5.1), so the
  RAMAN sidereal Sun is that much further along and reaches 270° about 1.4 d before the chart Sun: near
  2026-01-13 05:00 IST, about 19 h before the window starts.
- V17–V21 were added at the integration with E4b, E4c and E5 (2026-12-07). The schema gains
  `expected.warningMessagePattern` (a message with `<T>`, `<r>` or `<s>` standing for a clock reading checked to
  the vector's tolerance) and `tolerance.instantSeconds`. The Belfast sunrise was read from JPL-HZ by this package:
  the airless Sun-centre altitude is −0.04562747° at 04:02 UT and +0.064875759° at 04:03 UT, so the crossing is at
  04:02:24.8 UT (linear; the topocentric-to-geocentric shift is about 1.3 s, inside ±60 s).
- Fix round 1 (2026-12-07): V22–V24 added. V19 gains `indeterminateIncludes` (`panchanga.vara`, `panchanga.sun`) and
  `expected.dayChange`, the known-time vāra on each side of the JPL-HZ rise (not Saturday before, Saturday after);
  V22 has one too. The schema gains `expected.dayChange`, `expected.error` (with the `errorUnder` settings), `expected.jdWindowSeconds`, and `tolerance.instantSeconds` 300 s for TAD. The JPL-HZ
  source text gives the parallax shift of a grazing rise (§0.1).
- V15 gains `sankrantiDrikMinusEngineMinutes: [+5, +12]`. The vector's ±2 min tolerance is for Drik's Moon times. The
  Drik saṃkrānti instant is 7–11 min later than SE Lahiri in 2024–2025 (panchanga §1.4), and panchanga §17 CAL-06
  accepts Drik − engine in [+5, +12] min; the engine gives +5.7 min for 2026-01-14 (Drik 15:13).
- Fix round 3 (2026-12-07): V25 and V26 added for the UT-9 message after a jump over noon (the round-2 review found
  "the clocks jumped from 23:48:08 to 23:48:08" and "local noon, 23:48:08"). Their values are clock arithmetic on the
  TZDB lines and the birthplace mean time (Python datetime), and for the V25 sunrise variant a JPL-HZ query made for
  it (rows in `sources.JPL-HZ`). V25 keeps the pre-fix message under `expected.beforeFix`.
- Fix round 4 (2026-12-07): the V25 and V26 messages say "lasted 11 min 52 s" and "lasted 2 min 19 s" (UT-9
  sentence 4; the clock arithmetic is unchanged). V25 gains `expected.vara` (UT-10.7). V27 and V28 added: V27 from TZDB
  and a JPL-HZ query made for it (rows in `sources.JPL-HZ`), V28 from TZDB by clock arithmetic (Python datetime).
- Owner ruling 3, fix round (2026-12-08): V29 added for the UT-4.2 sunrise record's territory note. The clock is from
  the E4b-R3 sources (RG-1893, the Armistice bound of TZ-EU, zdump of Europe/Berlin and Europe/Paris), by clock
  arithmetic. No download was allowed in that round, so the sunrise is not a JPL-HZ query. It is a hand computation
  from Meeus's published algorithms (`sources.MEEUS`, as for E4c-P35), good to a few seconds, inside the ±60 s
  tolerance. The policy text says so. V29 keeps the pre-fix record codes under `expected.beforeFix`.

---

## 15. Open questions and choices

1. **Noon or sunrise.**
   - ASTRO-FAQ and TAP-270 use noon. TAP-270 says some astrologers use a sunrise chart. Both are Western sources.
     No Jyotiṣa source found prescribes either for an unknown time.
   - **Choice:** default `localNoon` (D14), with `sunrise` offered. Noon bounds the Moon's error by about half a
     day's motion from any birth on the date. The default is therefore a disputed convention, not a Jyotiṣa rule,
     and the settings catalogue says so (§16, S8).
2. **Maximum lunar speed.**
   - NS §2.17 cites about 15.4°/d. That figure was not found in a primary source. JPL-H shows 15.203° over the
     E15-V01 day.
   - **Choice:** no cap in the type (NS). INV-057's bound holds for any speed below 15.5°/d over the longest civil
     ordinary civil day (26 h); a repeated date has the larger bounds of UT-5.
3. **Covering or tiling windows in a fold** (UT-3). **Covering**, so that no clock reading of the stated date is
   excluded.
4. **The plan's list against completeness.**
   - PF E15 item 2 lists the Moon's varga placements.
   - **Choice:** every graha is treated the same way, because any graha can change sign on the day (E15-V15: the
     Sun). Karakas, dignity, the daśā trees, ashtakavarga and the Lagna seams are added. Rules marked
     *conservative* may flag a fact that does not change in fact. None may omit one that does.
5. **Drik against SE.** About 0.5 min on nakṣatra ends and about 5 s on the sunrise (DRIK-VT 07:00:46 against
   07:00:41 SE). Both are covered by ±2 min and ±10 s.
6. **De-duplication.** Exact equality only. Merging by code would drop information, because the `SUNRISE_POLAR`
   variants differ.
   - **Open for the owner** (§10.3): this deviates from the plan's example ("e.g. two `SUNRISE_POLAR`", PF E15 item
     4). A polar chart keeps every module's note: four `SUNRISE_POLAR` warnings at Tromsø 2026-12-07. One banner per
     code, listing the notes, is a tracked acceptance item of U1b/S1 (§16); until it ships the notes show one by one.
7. **The dump's case scope** (UT-12): every case, not only `timeKnown=false` cases.
8. **The fallback for a day without noon** (UT-4.1): refuse, with UT-3's skipped-date message.
   - Fix round 1: the spec said no tzdata day needs it, but Asia/Manila 1844-12-31 under the default
     `birthplaceLongitude` does (3.7 s of the date at Manila, before the jump to 1845-01-01; E15-V24). TZDB and the
     1844 proclamation skip that date, so the message says it was skipped.
   - Considered and not taken: refusing every date the zone's own clock (`zoneLmt`) skipped, which would also refuse
     the sliver after the jump west of 120°58′ E (11 min 52 s at 118° E, 139 s at Vigan). The birthplace clock did
     read those minutes, a known time in them resolves, and E4c-P25 relies on unknown time accepting Vigan's 139 s
     (`test/core/timeInput.test.ts`, IK-INV1). Refusing them is LM-4's choice to make for both paths (Request E4b).
9. **A repeated date** (UT-3). The covering window spans both occurrences (about 48 h) and the first noon is used.
   The alternative, choosing one occurrence, would drop clock readings that really were date `D`. INV-057's
   counts are exceeded on such a day and the spec documents the larger bounds (UT-5).
10. **What `vargas.<K>.<P>` covers** (UT-7.2). The varga sign and the part, because both are discrete fields of the
    `VargaPosition` the key names, and the part can change while the sign does not (T4 found this as a soundness
    failure before the rule covered it). `vargaDeg` is continuous; deity and lord, and dignity, have their own keys.
11. **A leap second** (UT-3, UT-9). The window is measured on the clock's timeline, so a UTC leap second is neither
    counted in `windowSeconds` nor mentioned. It is not a clock change and moves no reading of the birth clock; the
    facts are computed on the JD UT window, which contains it (E15-V23).
12. **The sunrise anchor on a repeated date** (UT-3, UT-4.1; found at E15 fix round 3, resolved at fix round 4). On
    Apia 1892-07-04 noon occurred twice, at +12:33:04 and at −11:26:56 (`zoneLmt`; +12:32:56 and −11:27:04 under the
    default `birthplaceLongitude`), and so did the sunrise. `c` of UT-4.1 was `civilNoonOffset`, which astro-core
    describes only as "the civil offset at local noon". TypeScript's `civilNoonOffset` takes the second clock (`k = 0`)
    and so the sunrise of the second occurrence, 06:28:11 (UTC−11:26:56); the oracle took the first noon's offset
    (`k = 1`) and the sunrise of the first occurrence, 06:28:06 (UTC+12:33:04). Both sunrises lie in the 48-h window,
    so both passed the UT-4.1 test, and neither message said that the date had two sunrises. The default policy was
    affected in the same way (06:28:03 against 06:27:58, §12), not only `zoneLmt`.
    - **Choice:** the first occurrence, as `localNoon` takes the first noon (`firstOfTwo`, UT-2). UT-4.1 now defines
      `c` as the offset at `Wn`, the instant of the noon record, which on a repeated date is the first noon's; UT-9
      sentence 2 says that the date occurred twice and that the sunrise of the first is used. The alternative, the
      second occurrence, would put the sunrise anchor and the noon anchor a day apart on the same date.
    - Evidence: E15-V27 (JPL-HZ, both LMT policies), T4's two Apia edge cases with the `sunrise` anchor, and the
      round-4 message cross-check (§12), which adds America/Sitka 1867-10-19 and Pacific/Kwajalein 1969-09-30 (the
      other kinds of repeated date of IK-7's sweep) under both policies.
    - What astro-core's `civilNoonOffset` should give for an ambiguous noon is astro-core's to say (Request E4b, §16).
      UT-4.1 no longer depends on it.

---

## 16. Requests to other packages

Done (status at implementation):
- **E4b (time).** `resolveDerivedClockTime` resolves a derived reading without the §1.3 range check; UT-2's `R`
  uses it.
- **E8 (jaimini).** `computeSpecialLagnas` and `computeUpagrahas` take `VedicDay` (UT-10.5).
- **E12 (sensitivity).** `chartSensitivity` returns `null` for `false` and for an unknown time; `sensitivityWarnings`
  is gone.
- **E14 (dashas).** No new export was needed: UT-6.3 calls the system tree builders at `eagerLevels = 1` and
  `makeContext` (§6.3), the one implementation (D24). A pure `firstMahadashaEnd` / `periodEndAfter` pair would still
  be cheaper than a one-level tree, and is welcome.
- **E4b (time, LM-10).** `effectiveOffsetFn` and `isLmtEra` take the latitude, which places the LM-10 territories;
  the chart clock `f` (UT-2) passes it, and the sunrise record reads it (UT-4.2, E15-V20).
- **E4c (time input).** `clockDaySunrise` (astro-core §6.4.1 through E5's `civilDaySunrise`) names the sunrise of the
  clock date when `sunriseOnCivilDate` is NONE; UT-4.1 and UT-9 use it (E15-V17, -V19). E4c asked for the iṣṭakāla
  echo (UT-10.1, E15-V21); it is in `computeChart`.
- **E10b (yogas).** The seam order is changed as asked: the `unknownTime` record is set first (UT-10.6), so every
  later seam, the yogas seam included, may read `chart.unknownTime`.
- **E17 (saved charts).** `test/regression/saved-chart-reopen.test.ts` now expects the IK-8 echo as a saved
  iṣṭakāla file's `input.dateTime` (`expect(file.input).toEqual({ ...LONDON_IK, dateTime: echo })`, echo
  2000-03-21 06:04:57), not the form's placeholder 2000-03-20 12:00:00 (UT-10.1). `saveRequestOf` saves
  `chart.input`, and nothing reads that field on reopening (IK-7: `fieldsFromInput` takes the date from
  `vedicDayDate`). Checked at E15 fix round 3: the file passes, 27 of 27.

- **+O (oracle, `oracle/py/unknown_time.py`).** `unknown_ext` walks `vargas.<K>.<P>` on `(sign, part)` (UT-7.2),
  compares the masa start within 1e-3 d, and declares `balanceMethod` (§12). The UT-2 one-second step and the UT-3
  repeated date need no oracle change: a dump case's clock is a fixed offset, so no case reaches them.
- **E4c (time input; fix rounds 3–5).** The iṣṭakāla echo (UT-10.1) and the vāra's date-line shift (UT-10.7) have
  landed, and E4c closed both: `test/core/timeInput.test.ts` has no `it.fails` left, E4c-C1 and E4c-C2 carry no
  `pending` field in `test/fixtures/external/E4c.json` and run as ordinary tests (also in
  `test/integration/chart.test.ts` and `oracle/tests/test_timeinput.py`), and astro-core §4.1.1 IK-8's "Pending"
  paragraph is a "Changed 2026-12-07 (E15 `chart.ts` …)" note.
- **E4b / E5 (astro-core; fix round 5).** §6.2 Review log 10 now says that a chart's vāra and Vedic day take the
  offset of the clock at the sunrise that began the Vedic day (UT-10.7; IK-3's `c` for an iṣṭakāla) and its civil
  date the birth offset. The civil-date sunrise part of the old IK-8 item is not the chart's (`computeChartAt` reads
  no civil-date sunrise); the day Pañcāṅga's `k` is `civilNoonOffset(D)`, E5/E6a's.
- **E4b (time; fix round 5).** astro-core §4.4 LM-5 now defines `civilNoonOffset(D)`: a noon read twice takes the
  first reading (as UT-4.1's `c`), a noon the clock jumped over the offset just after the jump (UT-4.2 `afterGap`).
  On the 11 repeated dates where it took the second clock the day Pañcāṅga of `D` now shows the same sunrise as the
  unknown-time sunrise anchor (Pacific/Apia 1892-07-04: 1892-07-03T17:55:02.9Z, E15-V27; `test/core/time.test.ts`).
- **E12 (sensitivity; fix rounds 4–5, done in the E15/E4b group's fix round 5).** The vāra track reads each Vedic
  day's weekday with `k` of the clock at its sunrise, as UT-10.7 does (astro-core §1.4.5 "Vāra"), and a sunrise whose
  day has the vāra of the day before is no edge. Before: Pacific/Apia 2011-12-31 08:00 (+14:00, ±6 h) reported the
  change at the 2011-12-30 sunrise "from 5 to 6" (a Friday Samoa did not have); now from 4 to 6. Apia 1892-07-04
  03:00 on the second clock (±6 h) was `unstable` with a change from 1 to 1; now `stable`. `test/sensitivity/
  result.test.ts` (also E4c-C1, E4c-C2 and a fixed +14:00 offset); the direct classification of
  `test/sensitivity/helpers.ts` takes `k` at each sunrise too.

Open:
- **E7a (vargas).** Export the part-start list per varga and method (the sign-change-edge generator of vargas §1.3),
  so the UT-7.1 cell walk uses vargas' own boundaries. Today it imports the D30 tables and builds equal parts as
  in the §7.1 table; parts are equal for every method except D30 Parāśara (checked against `vargaCore`).
- **E7c (avasthas).** Closed 2026-12-09 (Wave 2A close): jaimini-misc §11.3.2 names the inputs and §11.3.5 the
  portions and the ṣaḍvarga, so `avasthas.deeptadi.<P>` is conditional (UT-7.2 table) and `avasthas.deeptadi` is
  their union.
- **E10b (yogas).** Per-graha sign alternatives now exist (`unknownTime.arcs`, `indeterminate` `bodies.<P>.sign`)
  for the yogas §4 upgrade it requested, and `chart.unknownTime` is set before the yogas seam (UT-10.6). yogas.md §4
  [IMPL] still names the seam order as "the remaining blocker"; that sentence is now stale.
- **U1b / S1.** Group banners by warning code. Grey the fields named by `indeterminate`. Show `arcs` ranges.
  - **Acceptance item (tracked; §10.3, §15 item 6):** one banner per warning code, listing that code's notes. Check:
    Tromsø 2026-12-07 12:00 (Europe/Oslo, known time, default settings) shows **one** `SUNRISE_POLAR` banner with
    four notes (jaimini-misc §8.7 special lagnas, §9.4 upagrahas, panchanga §7, strength §B3.0), not four banners.
    The engine keeps the four notes on purpose (exact de-duplication); the owner may still choose an engine-side
    merge (§10.3 choice (b)), which would be a request to those modules.
- **S4.** The candidate chooser reads `years`, `nakshatras` and the nullable md1 bounds. No tree is drawn until a
  candidate is picked.
- **S7.** The intake stores `12:00:00` with `timeKnown: false`.
- **I2 / S7 (BirthForm, iṣṭakāla echo).** The save handler of `src/renderer/src/views/BirthForm.tsx`,
  `onDone({ chart: { ...c, input: frozen }, id: file.id, asNew })`, hands the tab the form's frozen input in place of
  the engine's `c.input`. For an iṣṭakāla chart that puts the placeholder `dateTime` back (UT-10.1: the engine's
  `c.input.dateTime` is the echo). `src/renderer/src/components/PrepBrief.tsx` reads `chart.input.dateTime` (`civilWd`)
  for the civil weekday next to the vāra and for the "civil, no sunrise" stand-in, so after Save an iṣṭakāla chart
  shows the placeholder's weekday: for E15-V21, Monday 2026-12-07 instead of Tuesday 2026-12-08, and the vāra
  (Monday) looks equal to it. Keep the engine's `dateTime` for `timeMode: 'ishtakala'` (for example
  `{ ...frozen, dateTime: c.input.dateTime }`). The ⌘S path already keeps it: `saveRequestOf(chart)`
  (`src/renderer/src/model/openChart.ts`) takes `chart.input`. What the file stores is IK-7's concern (not read); the
  E17 test expects the echo on the ⌘S path (Done above).
- **S8 (settings catalogue).** Activate `core.time.unknownAnchor`, `src/renderer/src/model/settingsMeta/time.ts:12`:
  the rule is specified (UT-4) and implemented. Replace `SPEC_PENDING` by the cite `'unknown-time §4 (UT-4)'` and drop
  `pending('E15', 'S8', 'plan D14; plan-final E15')`. Help text to carry the convention (§4.1 "Why noon is the
  default", §15 item 1): "When the birth time is unknown, the chart is computed at local noon of the birth date or at
  its sunrise, and says which. Noon is the Western convention (Astrodienst FAQ; The Astrology Podcast, episode 270)
  and is at most about 12 hours from any birth on that date. No classical Jyotiṣa text prescribes either. With the
  default sunrise (Hindu: disc centre, no refraction) the sunrise chart puts the Sun exactly on the Lagna. With a
  refracted sunrise the Sun is still just below the horizon: the Lagna falls short of it by about a degree in India
  and by several degrees at high latitudes."
  - Why the default is exact: Swiss Ephemeris' Hindu rising (`SE_BIT_HINDU_RISING`, the `hinduGeometric` definition,
    astro-core §6.1) is `SE_BIT_DISC_CENTER | SE_BIT_NO_REFRACTION | SE_BIT_GEOCTR_NO_ECL_LAT` (256 | 512 | 128 = 896,
    `swephexp.h`; pyswisseph's `BIT_HINDU_RISING` is 896). The last bit makes the rise use the geocentric position
    and ignore the Sun's ecliptic latitude, so the event is the instant at which the Sun's ecliptic longitude is on
    the horizon, which is how the Lagna is defined (the ecliptic point rising in the east).
  - Derivation (pyswisseph 2.10.03 with this repository's ephemeris files, not its code; settings defaults: 1013.25
    hPa, 15 °C; the script is in the fix-round-4 report): Lagna − Sun at every sunrise of 2026 at New Delhi,
    London and Oslo.
    - `hinduGeometric`: within 0.000012° on every day, never in another sign.
    - `discCentreRefracted` (the Sun's centre about 0.6° below the true horizon) and `upperLimbRefracted` (about
      0.8°): the Lagna has not reached the Sun. The Sun is further along by 0.56–0.91° and 0.83–1.34° at New Delhi,
      0.63–2.15° and 0.93–3.18° at London, 0.69–4.82° and 1.02–7.14° at Oslo, the most near the March equinox. It is
      in the sidereal sign after the Lagna's on 8 and 12 days at New Delhi, 16 and 23 at London, 29 and 42 at Oslo.
  - Changed 2026-12-07 (E15 fix round 4): the text said "The sunrise chart puts the Sun on the Lagna" for every
    sunrise definition, and the note gave as the reason that the Sun's ecliptic latitude is under 1″. The latitude
    is not what makes it exact (the flag ignores it), and the refracted definitions miss by up to 7° at Oslo.
  - Mark the default as disputed in the catalogue entry, with the `disputed` field the catalogue already has
    (`settingsMeta/meta.ts`): `disputed: { sources: ['Noon: Astrodienst FAQ ("a hypothetical time of 12.00 h");
    The Astrology Podcast, episode 270 ("We prefer to use a noon chart"). Western practice', 'Sunrise: The Astrology
    Podcast, episode 270 ("Some people use a Sunrise chart")', 'No classical Jyotiṣa text found prescribes either
    for an unknown time'] }`. The default `localNoon` is this app's choice (plan D14), not a Jyotiṣa rule.
  - Changed 2026-12-07 (E15 fix round 3): the requested text called noon "the usual convention" and the sunrise
    chart "a minority practice", on two Western sources only.
- **S1 / renderer mock.** `src/renderer/src/mock/mockApi.ts` still answers an unknown birth time as not implemented;
  it should return the engine's result shape (UT-11).
- **INT (cross-check harness). Done** (recorded 2026-12-08 by the time group): `scripts/dump-ts.mjs` now runs the
  TypeScript dump outside vitest, with no per-test time limit, and `test/integration/dump-runner.ts` writes each
  entry with its own `JSON.stringify(entry, null, 1)`, so `oracle/variants/run.py oracle/variants/unknown.json` runs
  as written. The request was: `test/integration/dump-runner.ts` wrote the whole dump with one
  `JSON.stringify(out, null, 1)`, which threw "Invalid string length" for the 1 200-case `unknown.json` batch, and
  `test/integration/dump.test.ts` ran the dump under vitest's 60 s default timeout, which a 300-case topocentric
  batch exceeded (97 s; E13a reported the same). Recorded at fix round 1 and unchanged: `unknown-ext`
  costs 22.8 ms per case in TypeScript (200 standard cases, against 10.7 ms for the chart itself; the window facts,
  the UT-7.2 walks and the three systems' candidate bounds), about 11 s per 500-case sweep, which is what pushes a
  large batch past the timeout. A cheaper dump-only path (computing only the UT-12 families) is possible but would
  be a second code path for the same keys, so it is not taken.
- **INT (fixed batches).** `oracle/variants/run.py` builds its cases with `gen_cases` only and globs every
  `oracle/variants/*.json` as a variant file, so the fixed polar batch (§12, `test/unknown-time/polar-cases.json`) is
  run by hand. Accept a fixed case file (for example a `"cases"` entry in a variant file) so that batch joins the
  sweep.
- **E4b (time, LM-4 at a date-line change).** Under `birthplaceLongitude` the end of an LMT era keeps the TZDB
  transition instant, so at Asia/Manila's 1844 date-line change the birthplace clock keeps a sliver of the skipped
  1844-12-31 (3.7 s at its start at Manila, 11 min 52 s at its end at 118° E, 139 s at Vigan), and 1845-01-01 at
  Manila lasts 24 h − 4 s. Unknown time refuses the noon-less sliver (UT-4.1, E15-V24) and keeps the other, as the
  known-time path does: 1844-12-31 00:00:02 at Manila resolves to 15:56:06.272Z, 23:50:00 at 118° E to 15:58:00Z.
  Consider keeping the TZDB wall reading of a transition under `birthplaceLongitude`, at least for a jump of a whole
  day, so that the birthplace clock skips the same dates as the zone; UT-4.1 and E4c-P25 would follow.
- **C2 / INT.** Document the `unknown-ext` fields (UT-12) in ARCHITECTURE "Extension registry", and replace the
  ARCHITECTURE module-table and mock notes that still say `resolveUnknownTime` throws `NotImplementedError`. One C2
  stub test still expects the seam unimplemented and fails now that it is live:
  `test/integration/dump.test.ts` "every extension section is null until its package lands" (`unknown-ext` is
  computed for every case, UT-12). Turn it into a check of the landed behaviour. (The other,
  `test/core/tz-seam.test.ts` "unknown birth time (plan E15)", is done: since 2026-12-07 it checks the landed
  iṣṭakāla, pinned-zone and unknown-time seams.) The
  ARCHITECTURE "ChartContext" seam order ("natures, functional, yogas, kuja, points, argala, deeptadi, sensitivity,
  unknown time") should read as UT-10.6: the `unknownTime` record first, then natures … sensitivity, then the
  `indeterminate` keys.
- **`src/main/validate/engine.ts`** (done): it accepts a boolean `timeKnown` and refuses other types at the IPC
  boundary ("expected a boolean"); the engine's UT-1 message covers direct callers.
- **Lead (C145, the non-linear years). Ruled C150, option (a), 2026-12-17.** UT-6.5 gives `sensitivityRange: null`
  under `calendarYear` and `trueSolarSidereal`, where the readers mark the printed rate on every seed with a span and
  its title says in words that the range is not worked out under that year. The exact least and greatest there need
  the year model at every read (about 4.7 ms a read under `calendarYear` on an IANA zone) and up to about `2n`
  refinements per span. A pure first-mahādaśā evaluation in the dashas module (E14's welcome `firstMahadashaEnd`,
  above) with its `ydEff` would let UT-6.5 cover them; it goes to 2B.
- **+O (oracle, `oracle/py/unknown_time.py`; C145).** `unknown_ext` adds each candidate's `sensitivity_range`
  (UT-6.5, UT-12) from its own trees' seed sensitivity, and the `TOLERANCE` hook compares its `lo` and `hi` within
  1e-6 d per minute.
- **+O (oracle, `oracle/py/unknown_time.py`; C149).** `unknown_ext` adds `ayanamsa_range` (UT-8.1, UT-12) from §8.1
  alone: `A` the case settings' displayed ayanāṃśa (`get_ayanamsa_ex_ut` with the flags of astro-core §2.2.1 and
  §2.2), read at the 25 samples of the case window and at each turn its rate's sign brackets, bisected 40 times; the
  `TOLERANCE` hook compares `lo` and `hi` within 1e-6°; a test checks the three §8.1 vectors. It declares
  `core.ayanamsa.display` in `VARIANTS['unknown-ext']`, so the sweep's mean-display patch (`oracle/variants/unknown.json`,
  C160) is compared, not nulled.
