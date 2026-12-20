# IR-PA: the pañcāṅga cycle (PA2 + PA4) and `yogaVriddhi` (PA5)

Status: the spec delta of Wave 2A package IR-PA, written before its code. It covers INSTRUMENTS-PORT §5.3 rows PA2 + PA4
and PA5, IC §3 row 3, IC §13 (`panchanga-cycle-ext`) and IC §14 line 8. No section of a `docs/spec/<unit>.md` owns
these entries, so this file is their spec. It builds on these sections:

- panchanga.md: §2.2 element functions, §2.5 calendar basis, §6 karaṇa names, §9 roots and the udaya rule, §15.0.2
  availability, §16.1 day record.
- astro-core.md §6.4: canonical sunrises and the Vedic day.

Where this file restates one of their rules, theirs wins. The oracle twin is written from this text alone.

| What | File |
|---|---|
| The entry `panchangaCycle` (replaces IC's stub) | `src/engine/panchangaCycle.ts` |
| PA5 on an ordinary day | `src/engine/panchanga.ts` (`dayPanchanga`) |
| `chaitraStarts`'s refusal of a dropped Caitra (IR-PA3's request R2; the rule and its message are IR-PA3 §1 (a)) | `src/engine/panchanga.ts` |
| The dump section | `src/engine/dumpExt/panchangaCycle.ts` |
| Oracle | `oracle/py/panchanga_cycle.py` (new: `panchanga_cycle`, `panchanga_cycle_ext`, `TOLERANCE`); `oracle/py/panchanga.py` (`day_panchanga` gains `yoga_vriddhi`) |
| Variant sweep | `oracle/variants/panchangaCycle.json` (new) |
| Tests | `test/panchanga/cycle.test.ts`, `test/panchanga/yoga-vriddhi.test.ts`, `oracle/tests/test_panchanga_cycle.py` (new); the `panchanga-cycle-ext` row of `ORACLE_EXT_SECTION_KEYS` (SCOPE ruling 16) |
| Almanac transcription (§7) | `test/fixtures/panchanga-cycle/drik-2025-2027.json` (new) |

Every file above is IR-PA's (INSTRUMENTS-PORT §3.3). Every other change is a request (§11).

## 0. Conventions and sources

- The notation is panchanga.md §0's:
  - indices are 0-based;
  - every span is half-open `[start, end)`, and an instant on a boundary belongs to the later element;
  - instants are JD UT;
  - `norm(x)` folds into `[0, 360)`.
- The sunrise notation is astro-core §6.4's: `w(t)`, `A(n)`, `R(n)`, NONE, `vedicDayIndex(t)` and `k`.
- **Calendar basis.** `C` = `calendarSettings(settings)` (panchanga §2.5.1): the request's settings with the ayanāṃśa
  mode set to `calA`. Every angle in this file is the geocentric sidereal longitude on `C`, whatever
  `core.positions.topocentric` says (panchanga §0). This holds for λ☉ (`λS`), λ☾ (`λM`), the elongation
  `E = norm(λM − λS)` and the yoga angle `Y = norm(λM + λS)`.
- **Roots.** `transitionAfter` and `transitionBefore` are panchanga §9.1's: STEP 0.25 d, refined to ≤ 10 ms, and each
  returns the bracket end `b` with `g(b) ≥ 0`.
  - `elementStart(X, i, t)` and `elementEnd(X, i, t)` are the `src/engine/panchanga.ts` helpers that `dayPanchanga`'s
    lists use, float guards included.
  - The oracle uses `transition_before(f, i·S, t)` and `transition_after(f, (i+1)·S, t)` (`oracle/py/panchanga.py`
    `element_span`).
- **Citation keys** are panchanga.md §0's (SS, SD, ADV-L, WP-KAR, PAC-PH, DRIK-DP), plus two:
  - **DRIK-DP3**: Drik Panchang day pages, with DRIK-DP's URL pattern
    (`https://www.drikpanchang.com/panchang/day-panchang.html?geoname-id=<id>&date=DD/MM/YYYY`).
    - Places and GeoNames ids: Chennai 1264527, New Delhi 1261481, London 2643743.
    - §6's pages are the dates named there, read on 2026-12-10. §7's pages were read on 2026-12-10, 2026-12-11 and
      2026-12-12, and the fixture records each page's access date. Three pages were read on both 2026-12-10 (for §6)
      and 2026-12-11 (for §7): X6's 2025-08-02 and X7's 2025-11-15 and 11-16. Both readings print the same sunrise and
      Yoga row.
    - The site's default sunrise is "Edge", which is `upperLimbRefracted` (panchanga §15.16, DRIK-DP2), and its
      ayanāṃśa is Lahiri.
    - Times are shown to the minute in the place's civil time. London keeps BST from 2026-03-29 to 2026-10-25.
  - **DRIK-MP**: Drik Panchang month pages, `https://www.drikpanchang.com/panchang/month-panchang.html?geoname-id=<id>&date=01/MM/YYYY`.
    - Each day's cell gives the tithi at sunrise, and the nakṣatra at sunrise with its end time on a 24-hour clock.
      `27:04+` means 03:04 the next day. No time means the nakṣatra lasts past the next sunrise.
    - Read: Chennai 2026-11 and 2026-12. Accessed 2026-12-10.
- **derived** marks a value the author computed with the oracle's helpers (pyswisseph 2.10.03 and its built-in ΔT):
  - `oracle/py/panchanga.py`: `transition_after`, `transition_before`, `_raw_rise`;
  - `oracle/py/sunwin.py`: `canonical_sunrise`, `SunDays.vedic_day_index`.

  Each derived vector shows its working. The scans of §2.4 and §2.5 that name the engine were run with this
  repository's TypeScript functions (`canonicalSunrise`, `angleCrossingAfter`), and say so; none of them is a test
  expectation.

## 1. The entry

`panchangaCycle(req: PanchangaCycleRequest, opts: { signal?: CancelSignal } = {}): PanchangaCycle`

- **Input.** `req.place`, `req.settings` and `req.jdUt`. IC §6 has already validated each of them.
- **Settings read:**
  - `core.sunrise.*`: definition, P, T, `useElevation`. An unknown elevation counts as 0 m (PL-3).
  - `panchanga.calendarAyanamsa`, through `calA`.
  - `core.ayanamsa.*`, when `calA` resolves to the chart's mode.
  - `panchanga.nearBoundarySeconds` (`thr`).
  - `panchanga.karana.fixedOrder`.
  - `core.time.lmtPolicy` and `core.time.jdConversion`, for the date labels only (§2.4).
- **Refusal (more than IC §6 refuses).** The entry stops with INVALID_INPUT (`TimeError('INVALID_INPUT', …)`, as
  `dayPanchanga`'s date check does) when `req.jdUt − 70 < JD_UT_MIN` or `req.jdUt + 70 > JD_UT_MAX`. The message is
  `request.jdUt: the pañcāṅga cycle needs 70 days of ephemeris on each side of the instant`. The figure is the reach of
  a rule-faithful implementation that does not take §2.4's shortcut:
  - The tithi cycle reaches up to 29.9 d on either side of `jdUt`. The longest lunation in 1800–2400 is under 29.9 d.
  - The sunrise windows reach 2 d beyond the cycles.
  - A Sun-sign near-boundary search from the first or last sunrise reaches a further 33.5 d. That is one solar month
    of up to 31.5 d, plus one 2-day STEP.
  - In all, at most 29.9 + 2 + 33.5 = 65.4 d. 70 is that, rounded up.
- **Cancellation.** The entry polls `opts.signal` before each cycle's root chain and before each sunrise search it
  makes for a window `n` (§2.3; each window is searched once). On `aborted` it throws
  `TransitError('CANCELLED', 'The pañcāṅga cycle was cancelled')`, as `transitLedger` does (transits §1.4).
  - Not polled: the searches inside §2.6's `vedicDayIndex(record.start)`. That function keeps its own windows, so it
    searches `R(w(start))`, and `R(w(start) − 1)` when `R(w(start))` is NONE or later than `start`, a second time: 3
    to 6 searches per call, of about 50. Request R15 lets the entry pass its own windows to it.
- The result depends only on (place, settings, jdUt).

## 2. PA2: the cycle record

### 2.1 The cycle of a limb

| Limb X | f_X | S_X | N_X | boundary `β(i)` |
|---|---|---|---|---|
| tithi | E | 12 | 30 | `12·i` |
| nakṣatra | λM | 40/3 | 27 | `(40·i)/3` |
| yoga | Y | 40/3 | 27 | `(40·i)/3` |

```
cycle(X, t):
  b[0] = transitionBefore(f_X, 0, t)                 // the last instant ≤ t at which f_X ≡ 0
  for i = 1 … N_X − 1:  b[i] = transitionAfter(f_X, β(i), b[i−1])
  b[N_X] = transitionAfter(f_X, β(N_X), b[N_X − 1])  // β(N_X) = 360 ≡ 0
  record = { start: b[0], end: b[N_X], elements: [ { index: i, start: b[i], end: b[i+1] } for i = 0 … N_X − 1 ] }
```

- The three records are `cycle(tithi, jdUt)`, `cycle(nakshatra, jdUt)` and `cycle(yoga, jdUt)`.
- `jdUt ∈ [start, end)`, and the elements tile `[start, end)`: each `end` is the next element's `start`, the same number.
- An instant on a cycle boundary belongs to the later cycle. If `jdUt` equals a record's computed `end`, the request
  gets the next cycle, whose `start` is within 10 ms of it.
- Source: SS 2.64–2.66 (via panchanga §2.2). The tithi cycle is the synodic month, the nakṣatra cycle the sidereal
  month of the Moon, and the yoga cycle the period of `λM + λS` (about 25.4 d).

### 2.2 `newMoons`

`newMoons = [tithi.start, tithi.end]`: the two instants at which E crosses 0, i.e. the amānta month that contains
`jdUt` (panchanga §11, §12.2).

### 2.3 Sunrises

- `R(n)` is the canonical sunrise of window `n` (astro-core §6.4). It is computed for the request's place and
  `core.sunrise.*` settings. It does not depend on `k`.
- `T0` is the minimum of the three records' starts, and `T1` the maximum of their ends.
- **Candidates.** `Cand = { (n, R(n)) : w(T0) − 1 ≤ n ≤ w(T1) + 1, R(n) ≠ NONE }`.
- **The list.** `sunrises` holds every candidate with `T0 ≤ R(n) < T1`, and every candidate that an element counts
  (§2.5). It is in ascending order. A counted candidate outside `[T0, T1)` lies within 10 ms of `T0`, by the root
  tolerance.

### 2.4 The fields of a sunrise (`CycleSunrise`)

For each listed `R = R(n)`:

- `jdUt = R`.
- `elong = E(R)`, `moonLon = λM(R)` and `yogaSum = Y(R)`, all on `C`.
- `udaya = { tithi: min(floor(elong/12), 29), nakshatra: min(floor(moonLon·3/40), 26), yoga: min(floor(yogaSum·3/40), 26) }`.
  - Each index is computed on the returned value itself, in panchanga §2.2's form: `norm` first, then the floor of
    the angle divided by 12, or multiplied by 3 and divided by 40, then the clamp. Dividing by the float `40/3`
    instead is not the same expression: it can give a different floor on a boundary.
  - This equals `udayaTithi`, `udayaNakshatra` and `udayaYoga` of the day record whose sunrise is `R`, bit for bit.
    Both read the same angle at the same instant.
- **`date`**: `YYYY-MM-DD`, the Gregorian date of JDN `n + k_n`. This is the date for which the Vedic day starting at
  `R` is named (astro-core §6.4.1 G1).
  - `k_n = dateLineShift(F(R), λ)`, with `F = effectiveOffsetFn(zone(place.tz), λ, core.time.lmtPolicy, φ)`, read at
    the UTC instant of `R`, `utcMsOfJdUt(R, core.time.jdConversion)` (astro-core §4.1 step 3). This is the clock in
    force at `R`, by the same rule as the sensitivity vāra (astro-core §1.4, `k_n`).
  - The dump passes the case's fixed offset instead (§8).
  - For one place and clock, the label of window `n` is one day after the label of window `n − 1`. So consecutive
    listed sunrises are labelled one day apart, with two exceptions:
    - windows with no sunrise between them (a polar gap): the labels skip those windows' dates, as in D2, where the
      sunrise labelled 2026-11-22 is followed by the one labelled 2027-01-19;
    - a date-line jump of the zone between two sunrises (`k_n` changes).
  - The label is not always the civil date on which the sunrise falls. Where the zone's clock runs well behind local
    mean time (δ < 0, astro-core §6.4.1) near the polar circles, a sunrise can come before civil midnight and start
    the next civil date's Vedic day.
  - Example (derived): Vorkuta, 67.4974 N 64.0611 E, on Moscow time (UTC+3), `hinduGeometric`, `useElevation` off.
    Local mean time there is UTC+4:16, so the clock runs 1 h 16 min behind it: δ = 180 − 4·64.0611 = −76.2 min.
    - `k = round((180 − 4·64.0611)/1440) = 0`, so the label of window `n` is the date of JDN `n`.
    - Windows 2020-07-05 to 07-07 are NONE (polar day). For `n` = JDN 2459039 (2020-07-08), `A(n) = n − 0.75 −
      64.0611/360`, and the first sunrise after it is JD 2459038.335817144, 23:03:34.60 MSK on 07-07, less than a day
      after `A(n)`. So `R(n)` falls on the civil date 07-07 and is labelled `2020-07-08`.
    - Each window up to 2020-07-14 is the same: its sunrise falls before civil midnight (07-13 23:55:54.52 MSK for
      07-14). The sunrise of 07-15 is at 00:01:52.22 MSK, on its own date.
    - The test checks the labels, the first and last of these instants to 1 s, and the rule: each listed sunrise whose
      civil date differs from its label is labelled with the next civil date, and `dayPanchanga` of the label has that
      sunrise.
- **`nearBoundary`**: a sublist of `tithi:sunrise`, `nakshatra:sunrise`, `yoga:sunrise`, `karana:sunrise`,
  `moonRashi:sunrise`, `sunRashi:sunrise`, in that order.
  - Let `X` be the element type, `i` its index at `R`, `s = elementStart(X, i, R)` and `e = elementEnd(X, i, R)`.
  - The entry for `X` is present iff `|s − R|·86400 < thr` or `|e − R|·86400 < thr`.
  - The list is `[]` when `R(n + 1)` is NONE, as a day record's near check needs `sr0` and `sr1` (panchanga
    §15.0.2, row `kshayaVriddhi`).
  - It never holds `:nextSunrise` entries or `masa`. The next sunrise's own entries cover the first; the masa's flag
    belongs to the day record.
  - It equals the `:sunrise` entries of `flags.nearBoundary` in the day record whose sunrise is `R`. The day check
    reads every start and end of the record's list, not only the first entry's. Every later list entry starts where
    the one before it ends, so the only instant of a later entry that can lie within `thr` of `R` is the first entry's
    end `e`, which this check reads. Every other instant is at least one whole karaṇa after `e`, and `thr ≤ 3600 s`.
    - The argument needs a karaṇa to last more than 1 h. The shortest lasts 10.02 h in 2000–2010 and 10.03 h in
      2025–2027 (derived: every karaṇa of each range, from the engine's root chain and from a pyswisseph bisection,
      which agree within 0.3 s, the difference of their ΔT. The shortest are karaṇa 30 from 2005-07-21 11:00:14.66 to
      21:01:39.16 UT, 10.0235 h, and karaṇa 59 from 2026-06-14 16:52:30 to 06-15 02:54:10 UT, 10.028 h). panchanga
      §9.1's 10.04 h is not the 2000–2010 minimum: ten karaṇas of that range are shorter (R11).
  - **Allowed shortcut** (it gives the same result):
    - Skip both searches for `X` when the angular distance from the angle at `R` to the nearer boundary of element `i`
      is at least `ρ_X·(thr + 1)/86400`. Take `ρ = 17°/d` for E, λM and Y (tithi, karaṇa, nakṣatra, Moon sign,
      yoga), and `ρ = 1.1°/d` for λS (Sun sign).
    - These rates bound the angles' daily motion: λM moves at most 15.41°/d, and Y under 16.5°/d. In 1800–2400 the
      Moon is fastest near 2257-01-01 13:17 UT, at 15.401°/d sidereal (derived: pyswisseph `FLG_SPEED`, sampled
      every 0.25 d, then refined to the minute). The engine's speed peaks at that instant too: it is lower 1 min and
      0.25 d either side.
    - The extra 1 s covers the 10 ms root tolerance.
    - With `thr = 0` no entry is ever present.

### 2.5 Element sunrises, kṣaya and vṛddhi

For element `i` of limb X with span `[s_i, e_i)`:

- `sunrises` holds the candidates `R(n)` with `w(s_i) − 1 ≤ n ≤ w(e_i) + 1` and `udaya.X(R(n)) = i`, in ascending
  order.
  - Counting by the udaya index makes INSTRUMENTS T1-01's check exact: every sunrise lies in exactly one cell, and that
    cell is the engine's udaya.
  - Counting by span containment would give the same list, except for a sunrise within the 10 ms root tolerance of
    `s_i` or `e_i`.
- `kshaya = classified ∧ |sunrises| = 0`.
- `vriddhi = classified ∧ |sunrises| ≥ 2`.
  - Three cannot occur where each `R(n)` is a rising: the Sun's altitude increases through the definition's horizon
    at `R(n)`. Three would be the sunrises of windows `n < n' < n''`, so the element would hold `R(n)` and `R(n'')`
    with `n'' ≥ n + 2`. The gap below shows that no element holds both.
  - **The premise.** SE's `rise_trans` does not check it, and the engine takes its answer as it is (astro-core §6.2).
    Near the poles, in a cold and dense atmosphere, SE returns instants at which the Sun is setting (derived:
    pyswisseph with the engine's call; true altitudes of the Sun's centre, without refraction):
    - 89.14 N 0 E, `discCentreRefracted`, 1100 hPa, −100 °C, `useElevation` off: R(2579448) = 2350-03-10
      17:55:50.14 UT, 17:55 local mean time, at −4.051°, falling (−4.016° 10 min before, −4.086° 10 min after). The
      engine's `canonicalSunrise` gives the same instant to 0.01 s. R(2579448) to R(2579450), three consecutive
      sunrises, lie within 24.72 h, which is shorter than the longest tithi and nakṣatra (below).
    - 89.07 N 100 E, `upperLimbRefracted`, 1100 hPa, −100 °C: R(2461107) = 2026-03-06 13:18:26.79 UT, at −5.952°,
      falling.
    - Over |φ| 89.00° to 89.80° in 0.05° steps, both poles, longitude 0, the 51 windows around each equinox of 2026,
      `upperLimbRefracted` and `discCentreRefracted`: at 1013.25 hPa and −50 °C, 53 of 316 and 44 of 298 returned
      instants are not risings; at −30 °C and at 15 °C none is, nor at 680 hPa and −50 °C, nor at 1100 hPa and
      15 °C.
    - At the default P and T (1013.25 hPa, 15 °C) none was found, from 0 to 9000 m. The scan: |φ| 89.00° to 90.00° in
      0.02° steps, both poles, longitude 0 and 100, the 51 windows around each equinox of 1850, 2026 and 2350, the
      three definitions, `useElevation` off and on at 3000 and 9000 m (`rise_trans_true_hor` with SE's dip, as the
      engine calls it). Of its 28 836 returned instants, none is a setting.
    - So "three cannot occur" is shown where `R(n)` is a rising, which the scans find at the default P and T from 0 to
      9000 m. It is not shown at P and T where SE returns settings: there the cycle lists instants that are not
      sunrises, and three of them can fall within the length of one element. R14 asks the astro-core owner to reject
      them.
  - **The gap.** `R(n'') ≥ A(n + 2)` and `R(n) < A(n + 1)`, so the two are more than 1 d apart. Let `a = 90° − |φ|`.
    - `a ≥ 0.18°`. At a rising the Sun's altitude increases. Between true noon and true midnight (hour angle
      `0 < H < 180°`) that needs `sin H < (|dδ/dt| ÷ cos δ) / (360°/d · cos |φ|)`. As `|dδ/dt| ÷ cos δ ≤ 0.4°/d`,
      `sin H < 0.4 / (360 · sin 0.18°) = 0.354`, so such a rising comes within 20.8° of hour angle (83 min) after true
      noon or before true midnight. True noon is at most 14.3 min after local mean noon, and true midnight at most
      16.5 min before local mean midnight (the equation of time). A rising before true midnight is therefore after
      18:00 local mean time, in window `n + 1`, and every sunrise of window `n` is before 13:38 local mean time on its
      date. So `R(n) − A(n) < 19.7 h` and `R(n'') − R(n) > 48 − 19.7 = 28.3 h`, longer than any element (below).
    - `a < 0.18°`. The altitude is the same at both risings, so
      `|sin δ(R(n'')) − sin δ(R(n))| ≤ 2 cot |φ| < 0.0063`: the declinations differ by less than 0.37°. The Sun rises
      there only while `|δ| < 5°`: at the default P and T the true altitude of the Sun's centre at a rising is above
      −4.5° up to 9000 m (the scan above finds −4.35° at the lowest, `upperLimbRefracted` at 9000 m, |φ| 89.80°). In
      that band the declination moves more than 0.37°/d, so over more than 1 d and less than 27.21 h (no element
      lasts longer, below) it changes by more than 0.37°: `R(n)` and `R(n'')` cannot both lie in one element.
    - This replaces the bound "a sunrise is before 12:17 local mean time" (astro-core §6.4.1), which fails near the
      poles: §5's North Pole sunrise is at 14:45:57.75 local mean time (R12).
    - A derived scan with the engine agrees. It covered |φ| from 89° to 90° in 0.01° steps, both hemispheres, the 41
      windows around each equinox of 2026, under the three definitions and under `upperLimbRefracted` with
      `useElevation` at 3000 m. Where `a ≥ 0.18°`, the latest sunrise is at 12:50 local mean time
      (`discCentreRefracted`, 89.73 N) and the shortest span of three consecutive sunrises is 36.5 h. No latitude with
      `a < 0.18°` has more than two sunrises. At 60° to 89° in 1° steps, over every window of 2026, the latest sunrise
      is at 12:02. The pyswisseph scan of "The premise" agrees too: where `a ≥ 0.18°` its latest sunrise is at 12:50
      local mean time (`upperLimbRefracted`, 89.68 N 100 E, 2350) and its shortest span of three consecutive sunrises
      36.24 h.
  - **The elements** (derived: every element of 1800–2400 from the engine's root chain): the longest tithi lasts
    26.81 h (tithi 26 from 1929-01-06 14:21:26 UT), the longest nakṣatra 27.20 h (nakṣatra 15 from 1910-12-26
    22:12:53 UT) and the longest yoga 25.15 h (yoga 15 from 2138-07-10 11:05:30 UT). panchanga §9.1's 26.76 h is the
    2000–2010 maximum only.
- Source: the udaya rule, panchanga §9.3. The element at sunrise governs the civil day; one that holds no sunrise is
  kṣaya, one that holds two is vṛddhi (SD; DRIK-DP's `upto Full Night`).
- A list sunrise may be counted by no element of some limb. That happens when it lies within 10 ms of that limb's
  cycle start or end and its angle falls on the far side of the computed boundary.

### 2.6 Classification and `polarUndefined`

```
classified(record):
  p = vedicDayIndex(record.start);  if p = NONE: return false
  n = p
  loop: n = n + 1
        if R(n) = NONE:        return false
        if R(n) ≥ record.end:  return true
```

- A record is classified iff every Vedic day that meets `[start, end)` has a sunrise and a next sunrise. Those days
  run from day `p`, which holds `start`, to the day that holds `end − ε`.
- The loop ends by `n = w(end) + 1`, because `R(w(end) + 1) ≥ A(w(end) + 1) > end`.
- Source: INSTRUMENTS T1-01 States ("a cycle holding a day without sunrise has no udaya classification", tracked per
  limb) and R-T.
- In an unclassified record every `kshaya` and `vriddhi` is false. Its elements' `sunrises` lists are still filled, and
  its sunrises are still listed.
- `polarUndefined = ¬(tithi.classified ∧ nakshatra.classified ∧ yoga.classified)`.
- The contract carries the per-record flag as `CycleRecord.classified` (Request R1, applied); the dump carries it too (§8).
- **Where the record and the day record differ.** The rule classifies a whole record, as T1-01 States reads it. So one
  day without a sunrise or a next sunrise anywhere in a record clears every flag of that record. That includes the
  flag of an element whose sunrises fall on ordinary days, which the linked day record does make.
  - Example (derived, D2): at Tromsø under `hinduGeometric`, the tithi record [11-09 08:02:07.29, 12-09 01:51:51.49
    CET) is unclassified, because the polar night begins on 11-23. Its Pratipadā counts the sunrises of 11-09
    09:07:49.82 and 11-10 09:13:51.99 and is not vṛddhi. `dayPanchanga('2026-11-09')` has `tithiVriddhi` true, and
    its `flags.polarUndefined` is false.
  - With R1, a consumer tells such a withheld flag from "not vṛddhi" by the record's `classified`.
  - R10 asks the INSTRUMENTS owner to rule between this rule and a per-element one.

### 2.7 Echoes

- `jdUt = req.jdUt`.
- `calendarAyanamsa = effectiveCalendarAyanamsa(settings)` (panchanga §2.5.4).
- `sunriseDefinition = settings.core.sunrise.definition`.

### 2.8 Identities (asserted by the tests, §9)

- **I1.** For each record: `elements.length = N_X`; `index = 0 … N_X − 1`; the elements tile `[start, end)`; and
  `start ≤ jdUt < end`.
- **I2.** For each listed sunrise `R` whose day record exists (`dayPanchanga(date)` with `sun.sunrise = R`):
  - the record's list entry with index `udaya.X(R)` has `start` and `end` within 1 s of the cycle element's (the PA2
    acceptance row);
  - every kṣaya entry of its list matches an element of the cycle the same way.
- **I3.** In a classified record:
  - `vriddhi` of element `i` equals `tithiVriddhi`, `nakshatraVriddhi` or `yogaVriddhi` of the day record of the
    element's first sunrise;
  - `kshaya` equals that the element appears as a `kshaya` entry in some day record.
  - Both hold except where a boundary lies within 10 ms of a sunrise. A test that sees a disagreement must show such a
    boundary.
- **I4.** `udaya` and `nearBoundary` equal the day record's values (§2.4).
- **I5.** `newMoons` equals `[tithi.start, tithi.end]`, and each instant equals panchanga §11's new moon within 10 ms.
- **I6.** `sunrises` is strictly ascending, and every element's `sunrises` is a sublist of it.
- **I7.** Changing `sunriseDefinition`, P, T or `useElevation` leaves the three records' `start`, `end` and element
  spans unchanged, bit for bit. Only sunrises and flags move.

## 3. PA4: the karaṇa table

Sixty entries, `k = 0 … 59`, independent of place and time:

- `names[k] = karanaName(k, fixedOrder)` (panchanga §6). `fixedOrder` is the echo of `panchanga.karana.fixedOrder`:
  - `k = 0` is Kimstughna;
  - `k = 1 … 56` is `MOVABLE[(k − 1) mod 7]`, with MOVABLE = Bava, Balava, Kaulava, Taitila, Gara, Vanija, Vishti;
  - `k = 57, 58, 59` is Shakuni, Chatushpada, Naga under `shakuniChatushpadaNaga` (the default), and Shakuni, Naga,
    Chatushpada under `suryaSiddhanta`.
- `vishti[k] = (1 ≤ k ≤ 56 ∧ (k − 1) mod 7 = 6)`. That is true at k = 7, 14, 21, 28, 35, 42, 49 and 56, exactly 8
  entries under either order. It equals `isBhadra(k)` (panchanga §15.13).
- `fixed[k] = k ∈ {0, 57, 58, 59}`.
- Sources:
  - SS 2.67: the four fixed karaṇas are counted from the latter half of the fourteenth of the dark half, in Burgess's
    order Shakuni, Naga, Chatushpada, Kimstughna. ADV-L records that practice swaps the 2nd and 3rd.
  - SS 2.68: each movable karaṇa occurs eight times a month.
  - SS 2.69: a karaṇa is half a tithi.
  - WP-KAR and DRIK-DP for the default order.

## 4. PA5: `DayPanchanga.yogaVriddhi`

- **Ordinary day** (`sr0 < ss0 < sr1`, `dayPanchanga`'s own path in `src/engine/panchanga.ts`):
  `yogaVriddhi = isVriddhi(yoga, sr1)`, i.e. `yoga[0].end > sr1`. This is the rule already used for `tithiVriddhi` and
  `nakshatraVriddhi`. `yoga[0]` is the yoga at `sr0`, and its `end` is `elementEnd(yoga, udayaYoga, sr0)`.
- **Any other day** (`dayRecordFromDivisions`): `yogaVriddhi = dd.status.vriddhi.yoga`. This is false unless `sr0` and
  `sr1` both exist, and otherwise the same test on the W list (panchanga §15.0.2). Request R2 applies it.
- Equivalently, up to the 10 ms root tolerance: the yoga at `sr0` is the yoga at `sr1`.
- The oracle's `day_panchanga` gains `"yoga_vriddhi"`: `sr0` and `sr1` exist, and
  `transition_after(f_yoga, (u0 + 1)·40/3, sr0) > sr1`, with `u0` the yoga index at `sr0`. Otherwise it is false.
- Source: panchanga §9.3, as for tithi and nakṣatra. DRIK-DP marks the yoga that holds both sunrises
  `upto Full Night` on the first day.
- Budget: the shipped `dayPanchanga` line (IC §14 line 3, ≤ 150 ms). PA5 adds one comparison.

## 5. Edge cases

| Case | Rule |
|---|---|
| `jdUt` on an element or cycle boundary | It belongs to the later element (the half-open rule); `b[0]` is then `jdUt` itself, within 10 ms (§2.1) |
| A sunrise on a boundary | `udaya` reads the angle at the sunrise. At or past the boundary it is the later element; within 10 ms of a computed boundary, see §2.5 |
| Polar day or night inside a cycle | The record is unclassified (§2.6), `polarUndefined` is true, and its flags are false. Its sunrises are still listed, and a sunrise with no next sunrise has `nearBoundary = []` (§2.4). Vector D2 |
| The poles, or a cycle with no sunrise at all | At a pole every `R(n)` is NONE except in one window a year: near the pole's spring equinox the Sun rises once, for the half-year of polar day. With no sunrise, all three records are unclassified and `sunrises = []` (vector D3, a December instant). A cycle holding the equinox window lists its one sunrise (derived, `hinduGeometric`, longitude 0: North Pole 2026-03-20 14:45:57.75 UT, South Pole 2026-09-23 00:05:13.53 UT, each the only sunrise of the 400 windows around it), and all three records are still unclassified. The records themselves do not depend on the place |
| A sunrise before local mean midnight (astro-core §6.4.1 kind (b)) | Listed, with `date` = the day it starts (G1). `dayPanchanga(date)` has no sunrise for that date, so I2–I4 skip it. The day before has it as its next sunrise. Vector D5 (§6.6) |
| DST and clock changes | Instants are UT and do not depend on the clock. Only `date` reads the clock, at each sunrise (`k_n`). London vector X11 (BST) |
| Date line | `k_n` may change between sunrises (§2.4). The labels then repeat or skip one day, exactly as the zone's civil dates do |
| Unknown birth time | Does not apply: the request carries no chart input. The consumer passes the natal place and its own instant |
| Stations and retrograde re-entries | Do not apply: λ☉ and λ☾ never station, and E, λM and Y increase strictly, so each element occurs once per cycle (panchanga §2.2) |
| Sign or nakṣatra boundary | A nakṣatra boundary is the λM crossing of §2.1. Moon-sign and Sun-sign boundaries enter only through `nearBoundary` |
| `thr = 0` | `nearBoundary = []` for every sunrise |
| Near the ends of the ephemeris | INVALID_INPUT within 70 d (§1) |

## 6. Vectors

Instants are civil time of the place, to 0.01 s for derived values. A derived instant is compared at 1 s: the
pyswisseph built-in ΔT and the app's ΔT differ by up to 0.33 s at the R-J new moon. Drik values are compared at
panchanga §17's tolerances: tithi and karaṇa ±2 min, nakṣatra ±2 min, yoga ±3 min, sunrise ±1 min. Each flag is
compared exactly.

Drik prints whole minutes, and whether it truncates or rounds is not known (panchanga §1.4). So this file states the
offsets as engine − printed minute, measured on its own data, and not as an offset of Drik's instant. The first two
rows were measured on 2026-12-11, and the two day-page rows on 2026-12-12, over every day page of §7's record:

| Values | Count | engine − printed | Median |
|---|---|---|---|
| Tithi ends of X1, X3 and X8 | 7 | +51 to +101 s | +62 s |
| Nakṣatra ends (§7, month cells and one day page) | 2101 | −14 to +84 s | +37 s |
| Yoga ends (§7, day pages) | 402 | −43 to +70 s | +16 s |
| Sunrises (§7, day pages) | 266 | −29 to +36 s | +0.5 s |

Every value is inside its tolerance. X3's Pañcamī end (+101 s: printed 03:56, engine 03:57:41) lies outside
panchanga §1.4's tithi-end intervals under either reading of the minute, so that section's figures are not restated here
(request R7).

### 6.1 D1 (derived): R-J, Chennai under the three sunrise definitions

Inputs:

- Place: Chennai, 13.0878 N 80.2785 E, IST. `useElevation` is off, so the 6 m elevation is not used.
- `k = round((330 − 4·80.2785)/1440) = 0`.
- `jdUt = 2461382.7708333` (2026-12-08 12:00 IST).
- Default settings: Lahiri calendar basis, `thr = 60`.

Working:

1. **The records (§2.1).** They are the same under every definition (I7):
   - tithi: [11-09 12:32:07.29, 12-09 06:21:51.49), JD [2461353.793139981, 2461383.536012636);
   - nakṣatra: [11-22 05:55:08.32, 12-19 15:58:14.38), JD [2461366.517457412, 2461393.936277555);
   - yoga: [12-01 12:15:14.50, 12-27 00:22:35.50), JD [2461375.781417774, 2461401.286522017).
   - `newMoons` = the tithi bounds. INSTRUMENTS-PORT R-J's new moon is JD 2461383.536008808, 06:21:51.16 at the app's
     ΔT; PAC-PH gives 2026-12-09 06:22 IST.
2. **The sunrises (§2.3).** `T0` is the tithi start and `T1` the yoga end. The list holds 47 sunrises, 2026-11-10 …
   12-26:
   - `hinduGeometric`: 06:09:08.85 … 06:32:15.66;
   - `discCentreRefracted`: 06:06:44.80 … 06:29:45.31;
   - `upperLimbRefracted`: 06:05:35.29 … 06:28:32.26.
3. **Classification (§2.6).** All three records are classified at Chennai. `polarUndefined` is false.
4. **Counts (§2.5).** Every flagged element, under each definition (IST):

| Element | Span | `hinduGeometric` | `discCentreRefracted` | `upperLimbRefracted` |
|---|---|---|---|---|
| tithi 8 Śukla Navamī | 11-18 06:05:40.33 → 11-19 07:06:43.35 | vṛddhi (06:12:30.46, 06:12:58.04) | vṛddhi (06:10:04.58, 06:10:31.94) | vṛddhi (06:08:54.06, 06:09:21.30) |
| tithi 11 Śukla Dvādaśī | 11-21 06:32:01.90 → 11-22 04:57:00.79 | kṣaya | kṣaya | kṣaya |
| tithi 19 Kṛṣṇa Pañcamī | 11-28 06:40:21.93 → 11-29 03:57:41.64 | kṣaya | kṣaya | kṣaya |
| tithi 29 Amāvāsyā | 12-08 04:13:04.10 → 12-09 06:21:51.49 | one sunrise (12-08 06:22:52.50): neither | vṛddhi (06:20:22.95, 06:20:56.10) | vṛddhi (06:19:10.41, 06:19:43.49) |
| nakṣatra 21 Śravaṇa | 12-13 06:12:28.36 → 12-14 09:12:28.43 | vṛddhi (06:25:38.13, 06:26:10.85) | vṛddhi (06:23:08.06, 06:23:40.70) | vṛddhi (06:21:55.22, 06:22:27.82) |
| yoga 19 Śiva | 12-20 08:10:13.05 → 12-21 05:07:27.70 | kṣaya | kṣaya | kṣaya |
| yoga 25 Indra | 12-25 08:28:50.10 → 12-26 04:16:33.37 | kṣaya | kṣaya | kṣaya |

No other element of the three records is flagged. This is INSTRUMENTS T1-01's readout example, which is the default
`hinduGeometric` reading (its sunrise 06:22 on 12-07): yoga Śiva and Indra have no sunrise and Śravaṇa has two. Under
the two refracted definitions the readout also names Amāvāsyā (two sunrises). Derived: the 12-07 sunrises are
06:22:19.24 (`hinduGeometric`), 06:19:49.82 (`discCentreRefracted`) and 06:18:37.34 (`upperLimbRefracted`). At the
example's instant, 2026-12-07 10:48 IST, E = 339.93° (tithi 28), so Amāvāsyā is still to come.

5. **The sunrise fields of 12-08 and 12-09 (§2.4).** `date` is `2026-12-08` and `2026-12-09`.

| Definition | Sunrise (IST) | JD UT | elong | moonLon | yogaSum | udaya t / n / y | nearBoundary |
|---|---|---|---|---|---|---|---|
| hinduGeometric | 12-08 06:22:52.50 | 2461382.536718799 | 348.998037 | 220.693475 | 92.388913 | 29 / 16 / 6 | [] |
| hinduGeometric | 12-09 06:23:25.77 | 2461383.537103829 | 0.011956 | 232.723697 | 105.435438 | 0 / 17 / 7 | [] |
| discCentreRefracted | 12-08 06:20:22.95 | 2461382.534987833 | 348.978881 | 220.672561 | 92.366241 | 29 / 16 / 6 | [] |
| discCentreRefracted | 12-09 06:20:56.10 | 2461383.535371481 | 359.992976 | 232.702957 | 105.412938 | 29 / 17 / 7 | [`tithi:sunrise`, `karana:sunrise`] |
| upperLimbRefracted | 12-08 06:19:10.41 | 2461382.534148214 | 348.969589 | 220.662417 | 92.355244 | 29 / 16 / 6 | [] |
| upperLimbRefracted | 12-09 06:19:43.49 | 2461383.534531085 | 359.983769 | 232.692896 | 105.402023 | 29 / 17 / 7 | [] |

How the Amāvāsyā row and the near flag follow:

- **`upperLimbRefracted`.** Both sunrises have `elong` between 348 and 360, so `floor(elong/12) = 29` at both: two
  counted sunrises, vṛddhi.
- **`hinduGeometric`.** The 12-09 sunrise comes 94.3 s after the new moon. `elong` = 0.012 gives index 0, so Amāvāsyā
  counts one sunrise and is neither kṣaya nor vṛddhi.
- **`discCentreRefracted`.** The 12-09 sunrise is 55.4 s before the new moon, which is under 60. The new moon ends both
  tithi 29 and karaṇa 59, so the list holds `tithi:sunrise` and `karana:sunrise`. Under `upperLimbRefracted` the gap is
  128.0 s, and under `hinduGeometric` 94.3 s, so neither is near.
- With the app's ΔT the gaps are 55.1, 127.7 and 94.6 s (R-J).

### 6.2 External vectors

| Id | Page (DRIK-DP3 unless marked) | Printed | Engine or derived, `upperLimbRefracted` (and `hinduGeometric`) | Rule |
|---|---|---|---|---|
| X1 | Chennai 2026-12-08, 2026-12-09 | 12-08: Sunrise `06:19 AM`; tithi `Amavasya upto Full Night`; nakṣatra `Anuradha upto 06:16 PM`; yoga `Sukarma upto 08:07 AM`. 12-09: Sunrise `06:20 AM`; `Amavasya upto 06:21 AM`; `Jyeshtha upto 09:00 PM`; `Dhriti upto 08:40 AM`; karaṇa `Nagava upto 06:21 AM` | D1: Amāvāsyā vṛddhi; udaya 29/16/6 and 29/17/7; new moon 06:21:51 (PAC-PH 06:22) | PA2 vṛddhi, udaya; PA4 `names[59] = Naga` (default order); R-J |
| X2 | DRIK-MP Chennai 2026-11, 2026-12 | Sunrise tithi from Nov 10 to Dec 9: Pratipada … `Navami` on Nov 18 and Nov 19 · Nov 21 `Ekadashi`, Nov 22 `Trayodashi` · Nov 28 `Chaturthi`, Nov 29 `Shashthi` · `Amavasya` on Dec 8 and Dec 9; otherwise one step a day | Tithi record: vṛddhi {8, 29}, kṣaya {11, 19}, nothing else | PA2 tithi record, complete |
| X3 | Chennai 2026-11-18, 11-21, 11-28 | 11-18: Sunrise `06:09 AM`; `Navami upto Full Night`. 11-21: Sunrise `06:10 AM`; `Ekadashi upto 06:31 AM`; `Dwadashi upto 04:56 AM, Nov 22`. 11-28: Sunrise `06:14 AM`; `Chaturthi upto 06:39 AM`; `Panchami upto 03:56 AM, Nov 29` | D1 rows tithi 8, 11, 19 (ends 07:06:43, 06:32:01 → 04:57:00, 06:40:21 → 03:57:41) | PA2 tithi kṣaya, vṛddhi |
| X4 | DRIK-MP Chennai 2026-11, 2026-12; day page 2026-12-13 | Sunrise nakṣatra from Nov 22 to Dec 19: `Ashwini` … Dec 12 `U Ashadha 30:12+`, Dec 13 `Shravana` (no time), Dec 14 `Shravana 09:12`, … Dec 19 `Revati 15:58`; no skip. Day page 12-13: Sunrise `06:22 AM`; `Shravana upto Full Night` | Nakṣatra record: vṛddhi {21} (end 12-14 09:12:28), kṣaya {}; cycle end 12-19 15:58:14 | PA2 nakṣatra record, complete |
| X5 | Chennai 2026-12-20, 2026-12-25 | 12-20: Sunrise `06:26 AM`; `Parigha upto 08:10 AM`; `Shiva upto 05:07 AM, Dec 21`. 12-25: Sunrise `06:28 AM`; `Brahma upto 08:28 AM`; `Indra upto 04:16 AM, Dec 26` | Śiva [12-20 08:10:13, 12-21 05:07:27) and Indra [12-25 08:28:50, 12-26 04:16:33), both kṣaya | PA2 yoga kṣaya. The other yoga days are not read, so the yoga record's lack of vṛddhi is not shown here |
| X6 | New Delhi 2025-08-02, 2025-08-03 | 08-02: Sunrise `05:43`; `Shukla upto Full Night`. 08-03: Sunrise `05:44`; `Shukla upto 06:24 AM` | Śukla (23) [08-02 05:30:14.67, 08-03 06:24:21.80) IST; sunrises 05:43:10.96, 05:43:44.80 (05:47:10.55, 05:47:43.94): `yogaVriddhi` true on 08-02 under both | PA5 |
| X7 | New Delhi 2025-11-15, 2025-11-16 | 11-15: Sunrise `06:44`; `Vishkambha upto Full Night`. 11-16: Sunrise `06:45`; `Vishkambha upto 06:47 AM`, then `Priti` | Viṣkambha (0) [11-15 06:25:42.10, 11-16 06:46:21.39); sunrises 06:43:43.68, 06:44:31.13: `yogaVriddhi` true on 11-15 (margin 1.8 min). `hinduGeometric`: sunrises 11-15 06:47:45.94, 11-16 06:48:33.88, 11-17 06:49:21.99; Viṣkambha one sunrise (false on 11-15); Prīti [11-16 06:46:21.39, 11-17 07:22:48.87) true on 11-16 (margin 2.2 min) | PA5, convention divergence (R-J) |
| X8 | New Delhi 2026-04-20 | Sunrise `05:51`; `Tritiya upto 07:27 AM`; `Chaturthi upto 04:14 AM, Apr 21` | Caturthī (3) [04-20 07:28:00.83, 04-21 04:15:21.46) IST; sunrises 05:50:50.11, 04-21 05:49:50.41 (05:54:41.19, 05:53:41.84): kṣaya under both | PA2 tithi kṣaya |
| X9 | New Delhi 2025-12-06, 2025-12-07 | 12-06: Sunrise `07:00`; `Mrigashira upto 08:48 AM`; `Ardra upto 06:13 AM, Dec 07`. 12-07: Sunrise `07:01` | Ārdrā (5) [12-06 08:48:47.67, 12-07 06:13:35.04) IST; sunrises 07:00:08.13, 07:00:51.52 (07:04:19.32, 07:05:03.00): kṣaya under both | PA2 nakṣatra kṣaya |
| X10 | London 2025-12-16, 2025-12-17 | 12-16: Sunrise `08:01`; `Sukarma upto Full Night`. 12-17: Sunrise `08:01`; `Sukarma upto 08:47 AM` | Sukarmā (6) [12-16 07:53:05.02, 12-17 08:46:42.28) GMT; sunrises 08:00:40.18, 08:01:25.10 (08:07:30.44, 08:08:15.77): `yogaVriddhi` true on 12-16 under both | PA5 |
| X11 | London 2026-06-04, 2026-06-05 (BST) | 06-04: Sunrise `04:47`; `Brahma upto Full Night`. 06-05: Sunrise `04:46`; `Brahma upto 05:13 AM` | Brahmā (24) [06-04 04:33:00.86, 06-05 05:12:39.89) BST; sunrises 04:46:58.58, 04:46:20.85 (04:53:42.30, 04:53:05.79) BST: `yogaVriddhi` true on 06-04 under both; `date` `2026-06-04` (k = round((60 + 0.503)/1440) = 0) | PA5; DST |
| X12 | DRIK-DP 2024-10-31, 2024-11-01 (panchanga §6) | `Shakuni` → 15:52, `Chatushpada` → 05:06, `Nagava` → 18:16 | `names[57..59]` = Shakuni, Chatushpada, Naga under the default order | PA4 |

The day pages of X1 and X3–X11 were read on 2026-12-10 (§0). Five of them fall in a §7 yoga set and are also
transcribed in §7's fixture: X6's 2025-08-02, X7's 2025-11-15 and 11-16, X10's 2025-12-16 and X11's 2026-06-04.

panchanga §17.2 already holds two more: New Delhi 2026-06-15, yoga Gaṇḍa kṣaya, and 2026-06-05, Śravaṇa
`upto Full Night`. The PA2 tests read them again through the cycle record, under both conventions (§9):

- 2026-06-15: Gaṇḍa (9) [06-15 08:55:46, 06-16 04:39:12) IST (Drik: Śūla `08:56`, Gaṇḍa `04:39`) and Pratipadā (0)
  [06-15 08:24:10, 06-16 04:31:22) IST (Drik: Amāvāsyā `08:23`, Pratipadā `04:30`) hold no sunrise: both kṣaya. The
  udaya yoga is Śūla (8) on 06-15 and Vṛddhi (10) on 06-16. Drik's sunrise is `05:23`.
- 2026-06-05: Śravaṇa (21) ends 06-06 06:03:34 IST. It holds the listed sunrises dated 06-05 and 06-06, so it is
  vṛddhi. Drik's sunrise is `05:23`.

### 6.3 D2 (derived): Tromsø, polar night

Inputs: Tromsø, 69.6489 N 18.95508 E, CET; `k = round((60 − 75.82)/1440) = 0`. `hinduGeometric`, with `useElevation`
off. This is S15-A1's polar fixture.

Working:

1. **The windows.** The last sunrise before the polar night is `R` = 2026-11-22 10:58:32.79 CET, JD
   2461366.915657298. Every window from 2026-11-23 to 2027-01-18 is NONE. The next sunrise is 2027-01-19 11:44:43.0
   CET, JD 2461424.947720411.
2. **At `jdUt` = 2461357.0 (2026-11-12 13:00 CET).**
   - **tithi** [11-09 08:02:07.29, 12-09 01:51:51.49 CET): `p` is the day of 11-08. The walk reaches the window of
     11-23, which is NONE, so the record is unclassified and all its flags are false. Tithi 0 counts two sunrises
     (11-09 09:07:49.82, 11-10 09:13:51.99) but is not vṛddhi. Indices 13–29 count none but are not kṣaya.
   - **nakṣatra** [10-25 14:52:19.29, 11-22 01:25:08.32 CET): the walk ends at `R` = 11-22 10:58:32.79, which is past
     the end, so the record is classified.
     - Rohiṇī (3) [10-28 08:56:16.78, 10-29 06:41:45.46) is kṣaya.
     - Jyeṣṭhā (17) [11-11 07:08:23.90, 11-12 09:49:16.34) is vṛddhi (sunrises 11-11 09:20:04.12, 11-12 09:26:27.52).
     - Nothing else is flagged.
   - **yoga** [11-06 00:39:45.57, 12-01 07:45:14.50 CET): unclassified.
   - `polarUndefined` is true. The list holds 28 sunrises, 10-26 07:54:32.41 … 11-22 10:58:32.79 CET. The last of them
     has no next sunrise, so its `nearBoundary` is `[]`.
3. **At `jdUt` = 2461394.9583333 (2026-12-20 12:00 CET).** The records are:
   - tithi [12-09 01:51:51.49, 2027-01-07 21:24:23.61);
   - nakṣatra [12-19 11:28:14.38, 2027-01-15 19:21:18.21);
   - yoga [12-01 07:45:14.50, 12-26 19:52:35.50).

   All three are unclassified, `sunrises` is `[]`, and `polarUndefined` is true.

### 6.4 D3 (derived): the poles

At latitude +90 and −90, longitude 0, `jdUt` = 2461382.7708333, every `R(n)` of the windows `w(T0) − 1 … w(T1) + 1`
is NONE (`rise_trans` returns −2). The three records equal D1's, shifted to UT:

- tithi [11-09 07:02:07.29, 12-09 00:51:51.49);
- nakṣatra [11-22 00:25:08.32, 12-19 10:28:14.38);
- yoga [12-01 06:45:14.50, 12-26 18:52:35.50).

All three are unclassified, `sunrises` is `[]`, and `polarUndefined` is true.

### 6.5 D4 (derived): the karaṇa table and the refusal

- **Default order:** `names[0]` = Kimstughna, `names[1]` = Bava, `names[7]` = Vishti, `names[8]` = Bava,
  `names[56]` = Vishti, `names[57..59]` = Shakuni, Chatushpada, Naga.
- **`suryaSiddhanta` order:** `names[57..59]` = Shakuni, Naga, Chatushpada. Every other entry is the same.
- `vishti` is true at exactly {7, 14, 21, 28, 35, 42, 49, 56}, under both orders. `fixed` is true at exactly
  {0, 57, 58, 59}.
- **Refusal:** `jdUt = JD_UT_MIN + 69.9` gives INVALID_INPUT, and `JD_UT_MIN + 70` is accepted; the same holds at the
  upper end.

### 6.6 D5 (external, E5-VD-15): Norilsk, a sunrise before local mean midnight

Inputs: Norilsk, 69.3558 N 88.1893 E, `Asia/Krasnoyarsk` (UTC+7 in 2031, 67 min ahead of local mean time);
`hinduGeometric`, with `useElevation` off; `jdUt` = 2031-05-24 12:00 KRAT. `k = round((420 − 4·88.1893)/1440) = 0`.

- **The sunrise.** E5-VD-15 (`test/fixtures/external/E5.json`, from JPL Horizons, geocentric, tolerance 10 s) gives
  the sunrise of window 2031-05-24 at 2031-05-23 18:07:09.9 UT, JD 2463010.2549757: 01:07 KRAT on Saturday 05-24,
  4.7 s before the local mean midnight that starts 05-24. It is astro-core §6.4.1 kind (b).
- **The cycle.** The list holds it, labelled `2031-05-24`, the day it starts. It is the last listed sunrise: the
  midnight sun follows, so `R(n + 1)` is NONE and its `nearBoundary` is `[]` (§2.4). `polarUndefined` is true.
- **The day records.** `dayPanchanga('2031-05-24')` has no sunrise (`sun.sunrise` null, `flags.polarUndefined`
  true): by the PF bound the sunrise is not that date's. `dayPanchanga('2031-05-23')` has the previous listed
  sunrise, labelled `2031-05-23`, as its sunrise, and this one as its next sunrise.

## 7. The almanac comparison (PA2 and PA5 acceptance, R-J)

This is run once when IR-PA lands. Its record is `test/fixtures/panchanga-cycle/drik-2025-2027.json`, a transcription
of web pages that were read, not downloaded. Each page entry holds the URL, the access date, and the convention
`{ sunrise: 'upperLimbRefracted', ayanamsa: 'LAHIRI' }`. A test (§9) reads the file.

- **Places.** New Delhi (28.63576 N 77.22445 E, `Asia/Kolkata`, GeoNames 1261481) and London (51.50853 N 0.12574 W,
  `Europe/London`, 2643743).
- **Range.** Every civil date from 2025-01-01 to 2027-12-31.
- **Settings.**
  - Drik is compared only under `upperLimbRefracted` (P and T default, `useElevation` off), with the calendar
    ayanāṃśa Lahiri (`calendarAyanamsa 'chart'` with LAHIRI).
  - The oracle twin takes no part in this comparison. Its own Drik vectors are §6.2's, under the conventions given
    there (§9); its cross-check with the engine runs under the case's settings (§8).
- **Tithi and nakṣatra.** Source: DRIK-MP, 36 month pages per place, giving each day's sunrise tithi and sunrise
  nakṣatra.
  - The engine's `udayaTithi` and `udayaNakshatra` are compared day by day.
  - The kṣaya and vṛddhi flags follow from the sequence: a name repeated on the next day is vṛddhi, and an index
    skipped between two days is kṣaya. The engine's flags (I3) are compared with those.
- **Yoga.** Month pages carry no yoga, so the yoga flags are read from DRIK-DP3 day pages for three sets of days:
  - every day on which the engine flags a yoga kṣaya or vṛddhi;
  - every day with a yoga boundary within 4 min of either sunrise (the yoga and sunrise tolerances added);
  - one more day per month and place, as a control. The control day is the 15th, or the next day in neither set above.

  On any other day, a yoga disagreement would need a Drik yoga instant more than 4 min off, and §17.2 bounds those.
- **Mismatch.**
  - Every disagreement is listed with its date, its limb, both values, and the engine's margin `|boundary − sunrise|`.
  - A disagreement counts as a mismatch unless that margin is under the limb's Drik tolerance plus the sunrise
    tolerance: 3 min for tithi and nakṣatra, 4 min for yoga.
  - Disagreements inside that margin are listed as boundary cases, each with Drik's printed minutes: its sunrise of
    the date, and its end of the element in dispute. Each is checked at §17's tolerance, so the margin is not the
    engine's word alone.
  - In each tithi and nakṣatra case so far, the engine holds the element at the date's sunrise and Drik holds the next
    one. Drik's end then falls before its sunrise of the date, and it is printed on the page of the day before: a day
    page lists the elements from its sunrise to the next. Both pages belong to the record.
  - Acceptance: 0 mismatches over every day of the three yoga sets and the month pages, at both places, with every
    boundary case named in the landing report with its printed end. A day page not read leaves its day open. It is
    listed as not read and is never counted as compared.
- **Coverage.** The size of the job is given by derived day-level counts. They come from the oracle's `day_panchanga`
  for every civil date of 2025–2027. A kṣaya count is the number of days whose list holds a kṣaya entry, and a vṛddhi
  count the number of days that begin a vṛddhi.

| Place | Convention | Tithi kṣaya / vṛddhi | Nakṣatra kṣaya / vṛddhi | Yoga kṣaya / vṛddhi |
|---|---|---|---|---|
| New Delhi | `upperLimbRefracted` | 50 / 33 | 31 / 44 | 77 / 9 |
| New Delhi | `hinduGeometric` | 50 / 33 | 31 / 44 | 77 / 9 |
| London | `upperLimbRefracted` | 52 / 34 | 32 / 45 | 76 / 7 |
| London | `hinduGeometric` | 52 / 34 | 33 / 46 | 76 / 7 |

Equal counts do not mean equal days: X7 swaps a vṛddhi from one yoga to the next. Over the same range, a derived scan
took cycle records every 20 d at both places under both conventions. Its flags matched the day records' with 0
disagreements. Only elements cut off by the scan's end were left out.

**The record.** The fixture holds:

- `monthPages`: one line per day, `DD <tithi> <pakṣa> | <nakṣatra>[ <end>]`, as the cell prints it. The end uses
  DRIK-MP's 24-hour clock; no end means the nakṣatra lasts past the next sunrise.
  - New Delhi's 2027-01 grid has no cell for the 31st. That day comes from its day page.
- `dayPages`: the printed sunrise, and the Yoga row as `<name> <end>` entries followed by the name of the yoga at the
  next sunrise. The first entry is the yoga at sunrise, and `FN` stands for `upto Full Night` (vṛddhi). Every later
  entry with an end holds no sunrise (kṣaya).
- `notRead.dayPages`: the day pages of the three yoga sets, and of the tithi and nakṣatra boundary cases, that were
  not read. Empty since 2026-12-12.
- `notRead.boundaryEnds`: the boundary cases whose printed end was not transcribed, each with the page that prints it.
  Empty since 2026-12-12.
- `boundaryCases`: the landing's boundary cases. Each holds:
  - the place, the date and the limb;
  - `element`: the element whose end is in dispute, in Drik's spelling (a tithi with its pakṣa);
  - Drik's value and the engine's;
  - `margin`: the minutes from the element's end to the nearer of the date's sunrise and next sunrise (derived: the
    oracle's `day_panchanga` under `upperLimbRefracted` and Lahiri, to 0.0001 min). The six tithi and nakṣatra
    margins are 0.2653, 0.2787, 0.7503, 0.6022, 0.0488 and 0.4323 min, in the order of the landing result below, and
    the yoga case's 0.3339 min on both its dates.
    - Working, as (end, sunrise) on the place's clock: New Delhi Pūrṇimā (2026-06-30 05:26:41.54, 05:26:25.62 IST),
      Śravaṇa (2027-09-13 06:05:08.87, 06:04:52.15), Puṣya (2027-12-17 07:07:52.95, 07:07:07.93); London Ekādaśī
      (2025-07-21 05:09:26.38, 05:08:50.25 BST), Punarvasu (2026-08-11 05:39:41.50, 05:39:38.57 BST), Ārdrā
      (2027-01-21 07:54:16.83, 07:53:50.89 GMT); New Delhi Vyāghāta (2026-09-29 06:13:16.35, 06:12:56.32 IST).
  - `printed`: Drik's sunrise nearest the end, whenever the page of its date is read, and Drik's end of the element,
    where a page read prints it. The nearest sunrise is the date's own, except in the yoga case of 2026-09-28, where
    it is the next one (2026-09-29). Each is `{ on, time, source }`: the time on the 24-hour clock of the date `on`,
    and the page (DRIK-MP or DRIK-DP3).

**The test** (§9) checks more than the flags:

- **Engine side.**
  - Tithi, nakṣatra and the yoga sets come from `panchangaCycle` records walked across the range. Each call is made
    at the earliest end of its three records, so every record of every limb is visited.
  - Each date's `udaya` is read from the listed sunrise with that label. By I4 it equals the day record's. The flags
    come from the elements (I3).
  - Yoga comes from `dayPanchanga` on each page's date. That is PA5.
- **Coverage.** For each place, the test computes the three yoga sets from the walk's yoga records. By I3 their flags
  are the day records'.
  - The day-level yoga kṣaya and vṛddhi counts must equal the coverage table's, which the oracle's `day_panchanga`
    gave.
  - The pages read and the pages listed as not read must together be exactly the three sets and the pages of the
    place's tithi and nakṣatra boundary cases (each case's date and the day before). No page may be in both.
  - Each place's yoga test names, in its title, the number of pages it compared and the number not read. A place with
    no page read therefore never passes as compared.
- **Mismatches.** A disagreement is a mismatch unless it is within the tolerance above and named in `boundaryCases`.
  A flag disagreement is allowed only on the day of a tithi or nakṣatra boundary case, or the day before it.
- **Boundary cases.**
  - Each case's margin is recomputed from `dayPanchanga`: the element's end against the nearer of the date's sr0 and
    sr1. It must equal the recorded (derived) margin within 1 s, as a derived instant is compared (§6), and be under
    the limb's limit. Why 1 s and not less (lead's audit of test strength, SCOPE C85; measured 2026-12-14 over the 8
    cases): the recorded margins are in minutes to 4 decimals (a step of 0.006 s), and the oracle's `day_panchanga`
    reproduces them within 0.025 s, so the fixture itself would support a far tighter bound. The engine's margins
    differ from them by 0.11 s to 0.54 s, all one sign, because the derived values carry pyswisseph's built-in ΔT and
    the engine carries the app's (§6). The bound is set by that ΔT difference, not by the fixture's precision, so it
    stays the 1 s of every derived instant.
  - A case whose nearest sunrise falls on a date with a page in `dayPages` must have that page's sunrise as its
    printed sunrise.
  - For a tithi or nakṣatra case, the engine's udaya must be the element, and Drik's month cell the next one.
  - Each printed sunrise must be within 1 min of the engine's, and each printed end within the limb's §17 tolerance.
  - Every case has its printed end. A case without one, or a page or an end listed as not read, fails the test: the
    acceptance needs them all.
- **Printed times**, at panchanga §17's tolerances:
  - every printed nakṣatra end, against the engine's end of the sunrise nakṣatra: 2 min;
  - every printed day-page sunrise, with or without a Yoga row: 1 min;
  - every printed yoga end: 3 min.

  A printed time is converted with the zone offset in force at that instant. London's BST ends inside some `24h+`
  times.

**Landing result (compared 2026-12-11, completed 2026-12-12; the pages' access dates are in the fixture).**

- **Tithi and nakṣatra:** 2 × 1095 days, 0 mismatches. There are 6 boundary cases, each with a margin under 1 min:
  - New Delhi: 2026-06-30 tithi, 2027-09-13 nakṣatra, 2027-12-17 nakṣatra;
  - London: 2025-07-21 tithi, 2026-08-11 nakṣatra, 2027-01-21 nakṣatra.

  The 12 flag disagreements are those 6 boundaries, seen on the day and on the day before.
- **Printed times:**
  - all 2101 printed nakṣatra ends are within 1.4 min;
  - the 266 printed day-page sunrises are within 0.6 min. One page, New Delhi 2027-01-31, has no Yoga row: it fills
    the month grid's missing cell (§7, "The record");
  - the 402 printed yoga ends are within 1.2 min.
- **Yoga:** 265 pages were compared, with 0 mismatches.
  - New Delhi: 136 pages, 2025-01-05 to 2027-12-17: 106 read on 2026-12-11 and the 30 from 2027-05-08 on read on
    2026-12-12. There is one boundary: Vyāghāta's end, 20 s after the 2026-09-29 sunrise (Drik: 06:13, sunrise
    06:13). It is seen on the pages of 09-28 and 09-29.
  - London: 129 pages, 2025-01-02 to 2027-12-21. Two are X10's and X11's first days, read on 2026-12-10 for §6.2:
    `Sukarma upto Full Night` (sunrise 08:01) and `Brahma upto Full Night` (sunrise 04:47 BST), where the engine has
    Sukarmā and Brahmā vṛddhi. The other 127 were read on 2026-12-12. No London yoga disagrees.
- **Coverage.** The yoga sets hold 131 days at New Delhi (77 kṣaya days, 9 vṛddhi days, 16 near days, 36 controls,
  with overlaps) and 123 at London (76, 7, 10, 36). With the boundary-case pages, 136 New Delhi pages and 129 London
  pages are needed, and all are read.
- **Printed ends of the boundary cases.** All eight entries have one:
  - New Delhi 2026-06-30: Pūrṇimā's end, from the Karana row of the 06-29 page, `Bava upto 05:26 AM, Jun 30` (read
    2026-12-11 with that page's Yoga row). Bava, karaṇa 29, is the second half of Pūrṇimā and ends with it (§3). Drik's
    sunrise of 06-30 is also 05:26, and its 06-30 Tithi row reads `Pratipada upto Full Night`. Engine − printed +41 s.
  - New Delhi 2027-09-13: Śravaṇa's end, `30:04+` in the 09-12 cell (DRIK-MP); engine − printed +68 s.
  - New Delhi 2027-12-17: Puṣya's end, `Pushya upto 07:07 AM, Dec 17` on the 12-16 page; Drik's sunrise of 12-17 is
    07:07, and its 12-17 Nakshatra row begins `Ashlesha upto 05:11 AM, Dec 18`. Engine − printed +52 s.
  - London 2025-07-21: Ekādaśī's end, `Ekadashi upto 05:08 AM, Jul 21` on the 07-20 page; Drik's sunrise of 07-21 is
    05:09, and its 07-21 Tithi row begins `Dwadashi upto 02:35 AM, Jul 22`. Engine − printed +86 s.
  - London 2026-08-11: Punarvasu's end, `Punarvasu upto 05:39 AM, Aug 11` on the 08-10 page; Drik's sunrise of 08-11
    is 05:40, and its 08-11 Nakshatra row begins `Pushya upto 03:29 AM, Aug 12`. Engine − printed +41 s.
  - London 2027-01-21: Ārdrā's end, `Ardra upto 07:53 AM, Jan 21` on the 01-20 page; Drik's sunrise of 01-21 is
    07:54, and its 01-21 Nakshatra row begins `Punarvasu upto 04:54 AM, Jan 22`. Engine − printed +77 s.
  - New Delhi 2026-09-28 and 09-29: Vyāghāta's end, `30:13+` on the 09-28 page; engine − printed +16 s.

  Each end is within its limb's §17 tolerance (2 min), and each printed sunrise of the four new pages within 22 s of
  the engine's.
- **Not read:** none. On 2026-12-11 Drik answered requests from the New Delhi page of 2027-05-08 on with a reCAPTCHA
  page, which was not attempted. On 2026-12-12 it served the 157 pages left, which were read then.
  - The page interleaves the Yoga row with the Karana row, so a reading can drop an entry. Eight first readings of
    2026-12-12 lacked the row's last entry, the yoga at the next sunrise; a second reading of each, quoting the page
    text, completed it. Two of them had also dropped a kṣaya entry, which the comparison showed as a kṣaya mismatch:
    London 2025-05-31 `Dhruva upto 04:41 AM, Jun 01` and 2026-12-23 `Shukla upto 07:21 AM, Dec 24`. Every row in the
    record now ends with the yoga at the next sunrise, or with `FN`.
- **Status: accepted (2026-12-12).** The acceptance of PA2's yoga flags and of PA5 (INSTRUMENTS-PORT §5.3) is met at
  both places: every page of the three yoga sets and of the boundary cases is compared with 0 mismatches, and every
  boundary case has Drik's printed end. R8 is closed. The tests assert that `notRead` is empty, so a page dropped
  from the record fails them (§9).

## 8. Extension: `panchanga-cycle-ext`

- **Producers.** TypeScript: `src/engine/dumpExt/panchangaCycle.ts`, `panchangaCycleExtDump`. Oracle:
  `oracle/py/panchanga_cycle.py`, `panchanga_cycle_ext` (registered by IC). Per case, with the case's calc settings
  and ΔT:
- **Places.** As `panchanga2-ext` (panchanga §16.4):
  - P0 is the case's latitude, longitude and altitude.
  - P1 is at `φ1 = s·(64 + (|φ0| mod 8))` and 1000 m, with the case's longitude. P1 makes unclassified records and
    non-ordinary days frequent.
- **Clock.** Every `date` uses the case's fixed offset: `k = dateLineShift(tz_offset_hours·60, λ)` for every sunrise.
  The TypeScript side calls the same computation as the entry, with this offset as its clock (as `dayPanchanga`'s
  `fixedOffsetMinutes` does).
- **Day.** `N = floor(jd_ut + tz_offset_hours/24 + 0.5)`, and `date` is the Gregorian date of N. `yoga_vriddhi` is
  `dayPanchanga(date, P, settings, tz_offset_hours·60).yogaVriddhi`. The oracle uses §4's rule with
  `sr0 = sunrise_on_civil_date` (shift `k`) and `sr1 = R(n + 1)`.
- **Refusal.** When the entry refuses the case's `jd_ut` (§1), the section is `null`.

```
"panchanga-cycle-ext": {
  "jd_ut": number,
  "places": [ place(P0), place(P1) ],
  "karana": { "fixed_order", "names": [60 × name], "vishti": [60 × bool], "fixed": [60 × bool] }
}
place = {
  "lat",
  "calendar_ayanamsa", "sunrise_definition", "polar_undefined",
  "new_moons": [ { "at_jd" }, { "at_jd" } ],
  "tithi" | "nakshatra" | "yoga": {
    "start_jd", "end_jd", "classified",
    "elements": [ { "index", "start_jd", "end_jd", "sunrises": [ { "at_jd" } ], "kshaya", "vriddhi" } ]
  },
  "sunrises": [ { "at_jd", "date", "elong", "moon_lon", "yoga_sum",
                  "udaya": { "tithi", "nakshatra", "yoga" }, "near_boundary": [ string ] } ],
  "day": { "date", "yoga_vriddhi" }
}
```

- **Tolerances.** `oracle/py/panchanga_cycle.py` defines `TOLERANCE(path)`:
  - `elong`, `moon_lon` and `yoga_sum`: `(1e-6, True)`, degrees, circular;
  - keys ending in `_jd`: `(1e-5, False)`;
  - every other float: `(1e-9, False)`.
- Ints, bools, strings, nulls and list lengths are compared exactly.
- **Keys.** The section's top-level keys are `["jd_ut", "places", "karana"]`. IR-PA writes them into its row of
  `ORACLE_EXT_SECTION_KEYS` in `test/integration/dump.test.ts`, and into the key-order check of
  `oracle/tests/test_panchanga_cycle.py`.
- **Acceptance.** The 500-case cross-check (`gen_cases.py 500 --seed 4242`) gives 0 mismatches.
  `oracle/variants/panchangaCycle.json` sweeps these patches, with 0 mismatches:
  - `discCentreRefracted` and `upperLimbRefracted`, each with and without `useElevation` (`upperLimbRefracted` with
    `useElevation` also at P 900 hPa and T 30 °C, which §1 lists among the settings read);
  - `hinduGeometric` with `useElevation`;
  - `karana.fixedOrder` `suryaSiddhanta`;
  - calendar ayanāṃśa RAMAN and USER;
  - `nearBoundarySeconds` 0 and 3600;
  - `core.positions.topocentric` on, which must change nothing.

## 9. Tests

- **`test/panchanga/cycle.test.ts`:**
  - D1 under all three definitions: instants to 1 s; flags, udaya, `nearBoundary` and labels exact.
  - T1-01's readout example (§6.1 step 4) under the three definitions: the 12-07 sunrise and the flagged elements
    still to come at 10:48 IST.
  - The 12-09 sunrise against the new moon: R-J's gaps at the app's ΔT to 0.05 s (R-J prints 0.1 s), and §6.1's
    derived gaps to 1 s.
  - X1–X5 and X8–X9 at the Drik tolerances (§6).
  - panchanga §17.2's New Delhi 2026-06-15 and 2026-06-05 through the cycle record, under both conventions (§6.2):
    Gaṇḍa and Pratipadā kṣaya with their instants to 1 s and Drik's minutes at the §17 tolerances, and Śravaṇa's end
    to 1 s, its vṛddhi, and its two sunrises equal to the listed sunrises dated 06-05 and 06-06.
  - I1–I7 at Chennai, New Delhi, London, Tromsø and both poles, at every 7th day of 2025–2027 under `hinduGeometric`
    and `upperLimbRefracted`.
  - D2, D3, D4 and the refusal.
  - The labels across D2's polar gap: 2026-11-22, then 2027-01-19 (§2.4).
  - The poles at their spring equinox: one sunrise, all three records unclassified (§5).
  - §2.6's divergence at Tromsø: Pratipadā of the unclassified tithi record is not vṛddhi, while the day record of
    2026-11-09 has `tithiVriddhi` true.
  - The shortcut's rate bound (§2.4): the Moon's sidereal speed at 2257-01-01 13:17 UT is above 15.4°/d and at most
    15.41°/d, and lower 1 min and 0.25 d either side.
  - A boundary `jdUt`.
  - The date label of a sunrise before civil midnight (§2.4, Vorkuta).
  - D5, a sunrise before local mean midnight (§5, §6.6, Norilsk): its instant at 10 s, its label, and the two day
    records.
  - Cancellation: a signal already aborted throws CANCELLED, and so does one aborted after the first polls.
  - The §7 transcription: 0 mismatches; the coverage of the three yoga sets, exact per place; the pages compared and
    not read, per place; the boundary cases' margins (within 1 s of the derived ones), their printed sunrises (the
    read page's) and their printed minutes (§7, "The test").
  - The acceptance (§7 Status): per place, `notRead.dayPages` is empty; every boundary case has its printed end, and
    `notRead.boundaryEnds` is empty. These replaced the `todo` entries that marked the acceptance open until
    2026-12-12.
- **`test/panchanga/yoga-vriddhi.test.ts`:**
  - X6, X7, X10 and X11 under both conventions.
  - The §6.2 PA5 pages that fall in a §7 yoga set are transcribed in the fixture with the same printed sunrise and
    Yoga row, and are not listed as not read: X6's 2025-08-02, X7's 2025-11-15 and 11-16, X10's 2025-12-16 and X11's
    2026-06-04.
  - A polar day: Tromsø 2026-12-01, no sunrise, false.
  - No test for a day with `sr0` and `sr1` but no sunset: no such day was found, so the bullet that asked for one is
    withdrawn. Between two consecutive canonical sunrises the Sun crosses the same altitude downward, and `ss0` is
    searched from `sr0` itself (astro-core §6.4.2). Such a day could only come from a set search that misses that
    crossing. A derived scan looked for one and found none. It covered 2 244 888 days: 2025-01-01 to 2027-12-30, all
    three definitions, `useElevation` off and on (1000 m), φ = ±58° to ±72° in 0.25° steps, and λ = 0°, 100° and
    −120°. The 500 cross-check cases at P1 gave none either. The polar day above still runs the divisions path.
  - `yogaVriddhi` ⇔ the yoga at `sr0` is the yoga at `sr1`, every day of 2025–2027 at New Delhi.
- **`oracle/tests/test_panchanga_cycle.py`:** D1–D5, X6, X7, X10 and X11 on the oracle, and the section's key order.
- **The `panchanga-cycle-ext` row** of `ORACLE_EXT_SECTION_KEYS` (§8).

## 10. Bench budget

- **IC §14 line 8**: `panchangaCycle` at the bench natal place, `jdUt` t₀, host A, p95 ≤ 150 ms, judged on landing.
  - Landing measurement (2026-12-11, `node scripts/bench-host.mjs` on the build of that day's sources, 100 rounds,
    Apple M3 Pro, load average 15–31 on 11 cores): host p95 20.9 ms (engine p95 20.3 ms, host overhead p95
    0.45 ms), renderer round trip p95 21.7 ms, 12.7 KB per answer. The line passes. The run's other failures are
    other lines' (main-thread stalls and the 80-year ledger).
- **The cost model**, for one call with `thr` = 60:
  - 87 roots: 84 `transitionAfter` and 3 `transitionBefore`. At about 25 Sun–Moon evaluations each (panchanga §9.1),
    that is about 2 200 evaluations.
  - About 50 sunrise searches, for the windows `w(T0) − 1 … w(T1) + 1`.
  - One evaluation per sunrise for the three angles.
  - The `nearBoundary` root searches. The §2.4 shortcut leaves almost none: a search needs an angle within
    `ρ·61 s` (0.012° for the Moon's angles) of a boundary.
- That is about 2.3 times the root work of one `dayPanchanga`, without its moonrise, muhūrta and masa searches.
- S15's named exception for PA2 is 500 ms end to end (INSTRUMENTS-PORT §6.7). It does not relax line 8.
- PA5 rides on IC §14 line 3 (`dayPanchanga`, ≤ 150 ms) and adds one comparison.

## 11. Requests

- **R1, to INT (IC §18.10: a type change after IC). Applied.** File: `src/shared/types/instruments.ts`, line 72.
  - Change
    `export interface CycleRecord { start: JdUt; end: JdUt; elements: CycleElement[] }`
    to
    `export interface CycleRecord { start: JdUt; end: JdUt; classified: boolean; elements: CycleElement[] }`
  - Add the comment `// false: a Vedic day meeting [start, end) lacks a sunrise or a next sunrise (IR-PA §2.6); every
    kshaya and vriddhi is then false`.
  - On `PanchangaCycle.polarUndefined`, add the comment `// some record is not classified (IR-PA §2.6)`.
  - Why: without the flag, S15 cannot name the unclassified limbs, as INSTRUMENTS T1-01 line 3 (i) and States require.
    Deriving it in the renderer is barred (D24).
  - On `CycleSunrise.date` (line 74), replace the comment `// civil date at the place` with
    `// the date of the Vedic day this sunrise starts (astro-core §6.4.1 G1); near the polar circles it can be the civil
    date after the sunrise's own (IR-PA §2.4)`. Why: a consumer that follows the present comment would label such a
    sunrise with the wrong day. S15 should show `jdUt` on the place's clock and say "on the previous civil date" where
    the two differ (astro-core §6.4.1).
- **R2, to the owner of `src/engine/panchangaPeriods.ts` (INT). Applied.** In `dayRecordFromDivisions`, insert
  `yogaVriddhi: dd.status.vriddhi.yoga,` after `udayaYoga: dd.status.udaya?.yoga ?? null,`.
  - Why: PA5 on every day that is not ordinary. `dayPanchanga`, `dayPanchangaFull` and `vedicDayPanchanga` all build
    those days there; `applyDayDivisions` keeps an ordinary record's field through `...base`.
  - Blocking. §4's ordinary-day half lands with IR-PA, so until R2 lands the two paths disagree on the key: 7 tests of
    `test/panchanga-periods/record.test.ts` (each compares a divisions record with `dayPanchanga` by `toStrictEqual`)
    and the polar-day test of `test/panchanga/yoga-vriddhi.test.ts` fail, and the TypeScript dump's P1 `yoga_vriddhi`
    is absent on days that are not ordinary (109 cross-check leaves at landing).
  - IR-PA does not merge without R2: R2, R3 and R6 go into the same merge as IR-PA.
  - Checked on 2026-12-11 on a scratch copy of the sources with R2 applied:
    - the two test files go from 8 failed of 26 to 26 passed;
    - the 500-case cross-check (`gen_cases.py 500 --seed 4242`) has 0 `panchanga-cycle-ext` mismatches, against
      109 without R2;
    - the `oracle/variants/panchangaCycle.json` sweep passes all 11 patches with 0 mismatches.
- **R3, to INT (IC §18.11, already recorded). Applied.** Make `yogaVriddhi: boolean` required in
  `src/shared/types/panchanga.ts`, and drop "absent until it lands" from its comment. Its producers:
  - `src/engine/panchanga.ts`: IR-PA, §4;
  - `src/engine/panchangaPeriods.ts`: R2;
  - `src/renderer/src/mock/engineLite.ts`: on the line `yoga, udayaYoga: sr0 === null ? null : (yoga[0]?.index ?? null), karana,`
    insert `yogaVriddhi: false,` after the `udayaYoga` value, as its `tithiVriddhi: false` and
    `nakshatraVriddhi: false` do.
- **R4, IR-PA's own row at landing (SCOPE ruling 16). Applied.** `test/integration/dump.test.ts`: change
  `'panchanga-cycle-ext': [],` to `'panchanga-cycle-ext': ['jd_ut', 'places', 'karana'],`.
- **R5, to the owner of `src/renderer/src/model/panchangaDay.ts` (S15 at its handoff, INT before). Applied.** The traditional
  day panel reads its kṣaya and vṛddhi words from `dayFlags`, which hard-codes the yoga's vṛddhi to false. On a day
  such as X6 (New Delhi 2025-08-02), the panel then stays silent where Drik prints `Shukla upto Full Night`, while the
  instrument's readout (INSTRUMENTS-PORT §6.7, line 3) names the vṛddhi. An instrument and its linked traditional
  companion must never disagree (INSTRUMENTS-PORT §2).
  - Line 410: add `'yogaVriddhi'` to the `Pick` of `dayFlags`.
  - Line 415: change `['yoga', p.yoga, false],` to `['yoga', p.yoga, p.yogaVriddhi],`.
  - Doc comment, lines 404–409: name `yogaVriddhi` with `tithiVriddhi` and `nakshatraVriddhi`.
  - `test/ui/panchangaDay.test.ts`: add `yogaVriddhi` to the three existing `dayFlags` calls, and add a case with
    `yogaVriddhi: true` that gives `{ kind: 'vriddhi', limb: 'yoga', at: 0 }`.
  - It lands with R2 and R3 (the field is then required).
- **R6, to INT (owner of `test/integration/instrument-contracts.test.ts`). Applied.** `panchangaCycle` answers from the engine
  once IR-PA lands. Three cases fail until this is applied:
  - the NOT_IMPLEMENTED case through `createHandlers` and the in-process host (line 127);
  - the `CHANNEL_HANDLERS` loop that expects `NotImplementedError` (lines 145–147);
  - the NOT_IMPLEMENTED case on host A (line 393).

  Each should iterate only the channels not yet landed. For `panchangaCycle`, each should assert `ok: true` with the
  value `panchangaCycle(REQUESTS.panchangaCycle)` (exported by `@engine/index`). The browser-preview case (line 134)
  is unchanged. This is the change IR-SKY's R11 asks for its two channels.
- **R7, to the owner of `docs/spec/panchanga.md`.** §1.4's tithi-end intervals (Drik −35 to −27 s if it truncates,
  −65 to −57 s if it rounds, from §17.2's 17 values) do not hold X3's Pañcamī end. Drik prints 03:56 on the 2026-11-28
  page at Chennai, and the engine's end is 03:57:41, so Drik's instant is 41 to 101 s early if it truncates and 71 to
  131 s early if it rounds. Restate §1.4 from the wider data (§6's table), or mark its intervals as those of the 17
  values only.
- **R8, to the user (reading) or the owner (a ruling). Closed 2026-12-12.** The 157 DRIK-DP3 pages and the four
  boundary ends that §7 lacked were read on 2026-12-12, when Drik served them (§7, "Not read"), so no ruling on a
  second almanac is needed. The prokerala.com pages read on 2026-12-11 as a candidate are not part of the record.

- **R9, to IR-PA's oracle owner. Applied:** the sentence on 127.9 s is gone from `oracle/tests/test_panchanga_cycle.py`,
  which keeps `D1_GAPS` with §6.1's 128.0 s.
- **R10, to the INSTRUMENTS owner (a ruling on T1-01 States).** §2.6 classifies a whole record. One day without a
  sunrise anywhere in a cycle therefore withholds every kṣaya and vṛddhi of that limb, including flags that the linked
  traditional day record makes on ordinary days. In §2.6's Tromsø example, the day panel of 2026-11-09 names
  Pratipadā vṛddhi, while the Orrery's line 3 says `tithi, yoga: not classified (a day of the cycle has no sunrise)`.
  Rule one of:
  - keep the per-record rule (T1-01 States as written), and have S15 state that the day record's flags on the
    ordinary days of such a cycle still stand; or
  - classify per element: an element is classified iff every Vedic day that meets [the day holding `s_i`, `e_i`) has
    a sunrise and a next sunrise. This keeps D2's refusal for the elements near the polar night and agrees with the
    day record elsewhere. It would change §2.6, the oracle twin, the dump's `classified` (then per element) and R1's
    type.

  Until the ruling, IR-PA ships the per-record rule, with R1 in the same merge so that S15 can name the unclassified
  limbs.
- **R11, to the owner of `docs/spec/panchanga.md`.** §9.1's step table (line 986, "karana 10.04 h") and change-log
  item 1 (line 2692) give 10.04 h as the 2000–2010 minimum karaṇa. It is not: ten karaṇas of that range are shorter,
  the shortest 10.0235 h (karaṇa 30, 2005-07-21 11:00:14.66 to 21:01:39.16 UT), from both the engine's root chain and
  a pyswisseph bisection (§2.4). Correct both lines, and re-check that scan's tithi, nakṣatra and yoga minima the same
  way. Its tithi maximum, 26.76 h, holds for 2000–2010 only: over 1800–2400 the longest tithi is 26.81 h (§2.5).
- **R12, to the owner of `docs/spec/astro-core.md` (and of the comment above `sunriseWindowOf` in
  `src/engine/ephemeris.ts`).** §6.4.1's "A sunrise is before 12:17 local mean time" (line 4610), and the statements
  that rest on it (lines 4622 and 4728–4729), fail near the poles. §5's North Pole sunrise of 2026-03-20 is at
  14:45:57.75 local mean time (longitude 0), and a derived scan with the engine finds 16:24 at the South Pole under
  `upperLimbRefracted` with `useElevation` at 3000 m. A polar qualifier is needed. §2.5 gives a bound that holds where
  `90° − |φ| ≥ 0.18°`: every sunrise of window `n` is before 13:38 local mean time on its date (at 60°–89.82° the scan's
  latest is 12:50). The comment in `ephemeris.ts` ("A sunrise is at local apparent time 0h..12h … so A(n) is ≥ 5.7 h
  from every sunrise") needs the same qualifier.
- **R13, to IR-PA's oracle owner.**
  - `oracle/py/panchanga_cycle.py`, module docstring (lines 19–20): it says that IR-PA §2.4 writes the udaya index as
    `idx(a, S, N)`. §2.4 now gives the exact expressions instead. Change the reading to: "The index of a limb at a
    sunrise is IR-PA §2.4's (PS §2.2's exact expressions: min(floor(E/12), 29), min(floor(λM·3/40), 26),
    min(floor(Y·3/40), 26))."
  - `oracle/variants/panchangaCycle.json`, `$comment`: the fourth patch also sets `pressureHPa` 900 and
    `temperatureC` 30, which the comment does not say. After "each with and without useElevation", add "(the
    upperLimbRefracted patch with useElevation also at 900 hPa and 30 °C)", as §8 now says.
- **R14, to the owner of `docs/spec/astro-core.md` §6.2 and of `riseSetEvent` in `src/engine/ephemeris.ts`.** SE's
  `rise_trans` can return an instant at which the Sun is setting. It does so near the poles in a cold, dense
  atmosphere that the settings accept (`pressureHPa` 0 to 1100, `temperatureC` −100 to 100,
  `src/shared/settings/sky.ts`), and `canonicalSunrise` then lists it as R(n). Evidence (§2.5, "The premise"):
  - 89.14 N 0 E, `discCentreRefracted`, 1100 hPa, −100 °C, `useElevation` off: the engine's R(2579448) is
    2350-03-10 17:55:50.14 UT, with the Sun's centre at a true altitude of −4.051° and falling. Its R(2579448) to
    R(2579450) fall within 24.72 h.
  - 89.07 N 100 E, `upperLimbRefracted`, 1100 hPa, −100 °C: the engine's R(2461107) is 2026-03-06 13:18:26.80 UT, at
    −5.952° and falling.
  - At 1013.25 hPa and −50 °C, 53 of 316 `upperLimbRefracted` instants at |φ| 89.00° to 89.80° around the 2026
    equinoxes are settings. At the default P and T none was found from 0 to 9000 m.

  Either reject a result at which the Sun's altitude is not increasing (search on from it, or return NONE), or bound
  the accepted P and T to a range where none occurs. Until then IR-PA §2.5's "three cannot occur" is shown only where
  R(n) is a rising.
  Ruled (Port-C ruling C27) and applied in the engine: astro-core §6.2.1 accepts a refracted result only when it is a
  rising or a setting, and `riseSetEvent` (`src/engine/ephemeris.ts`) applies it. The oracle twin (`oracle/py/astro.py`
  `_rise_trans` and its callers) is astro-core §6.2.1's request to C1-oracle and is open (2026-12-13).
- **R15, to the owner of `src/engine/ephemeris.ts` (astro-core).** Export `vedicDayIndexWith` (line 1025) and its
  `WindowSunrise` type (line 985), unchanged.
  - IR-PA then computes §2.6's `p` as `vedicDayIndexWith(start, lon, R)` with the entry's own windows `R`
    (`src/engine/panchangaCycle.ts`, `classifiedRecord`), and drops §1's "Not polled" sub-bullet.
  - Why: `vedicDayIndex` keeps its own windows, so each record's classification searches `R(w(start))`, and often
    `R(w(start) − 1)`, a second time, outside the entry's windows and its cancellation polls: 3 to 6 of about 50
    sunrise searches per call.
  - Applied on the astro-core side (Port-C): both are exported unchanged (`src/engine/ephemeris.ts`
    `vedicDayIndexWith`, `WindowSunrise`). IR-PA's own half, the call in `src/engine/panchangaCycle.ts`, is open.
- **R16, to the owner of `src/engine/panchangaPeriods.ts`.** `isoDate` (line 1353) re-implements
  `formatCivilDate(civilDateOfJdn(n))` (`src/engine/time/civil.ts`). Call that instead, as IR-PA's entry now does.
  Applied (Port-C round 3): `src/engine/panchangaPeriods.ts` no longer has `isoDate`; `vedicDayOf` calls
  `formatCivilDate(civilDateOfJdn(...))` from `src/engine/time/civil.ts`.
