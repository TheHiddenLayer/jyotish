"""The calendar year (PA3 `calendarYear`) and the cross-check section "calendar-year-ext" (N-version oracle, IR-PA3).

Written ONLY from docs/spec/redesign/IR-PA3.md (cited "PA3 §x") and the sections of docs/spec/panchanga.md (cited
"PS §x") and docs/spec/redesign/IR-SKY.md (cited "SKY §x") that it names. The TypeScript sources of IR-PA3
(src/engine/calendarYear.ts, src/engine/dumpExt/calendarYear.ts) were not read (INSTRUMENTS-PORT §5.3 "+O"). Builds on
the oracle's own helpers, as PA3 §0 names them:
- panchanga.py: the calendar basis (settings, cal_a, cal_settings, basis; PS §2.5.1), the angle functions f_elong and
  f_sun, the PS §9.1 root finder (transition_after, transition_before), wrap180, sign_index (PS §2.2), and the usable
  range JD_MIN_USABLE (astro-core §1.3);
- series.py: transit_series, the Sun series of SKY §3 (PA3 §2.5);
- panchanga_ext.py: civil_date only, for the dump's year (PA3 §6). Its year_start is not used: its anchor and its fixed
  startsAtAdhikaChaitra differ from PA3 §2.1 (PA3 request R5).

Entry points
- `settings(patch)`: the flat settings the entry reads (PA3 §1 "Settings read").
- `year_start(year, af, cal)`: PS §13.1's year start as PA3 §2.1 states it, under the current basis.
- `calendar_year(year, s)`: the CalendarYear record (PA3 §2), or CalendarYearError (PA3 §1 refusals). The request's
  `place` is not an argument: PA3 §1 reads none of it.
- `calendar_year_ext(case)`: the cross-check section (PA3 §6), with `VARIANTS` and `TOLERANCE`.

Reading of the spec where it leaves a choice:
- PA3 §1 refusals (c1) and (c2) catch the range error alone. panchanga.py raises its EphemerisError both for an
  instant outside the usable range (`_check_range`, message "JD_UT … outside usable SE range") and for a result
  computed without the Swiss Ephemeris files; RANGE_MESSAGE_PREFIX tells the first from the second, and the second
  propagates.

Cross-check section "calendar-year-ext" (PA3 §6). Every instant is a JD UT float under a key ending in "_jd".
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
The section is null when the entry refuses the case's year (PA3 §1).
"""

import swisseph as swe

import astro
import dump_settings
import panchanga as p
import panchanga_ext as x
import series as S

# ------------------------------------------------------------------------------------------------------ the entry

AF_KEY = "panchanga.year.startsAtAdhikaChaitra"  # PS §13.1, default true

# PA3 §2.6, the fixed rule source
SOURCE = ("Siddhānta Śiromaṇi, Gaṇitādhyāya, Madhyamādhikāra, Adhikamāsādinirṇaya 6; panchanga §12.2, "
          "§13.1")

YEAR_START_WALK = 5  # PA3 §2.1: at most five new moons from newMoonAtOrBefore(tM)
CHAIN_START_DAYS = 26  # PA3 §2.1: each new-moon search of the chain starts at nm[j − 1] + 26 d
CHAIN_SEARCHES = 14  # PA3 §2.1: j = 1 … 14
MEENA = 11  # sign index of Mīna (PA3 §0)

# PA3 §1 refusal messages: (a) after request R2, (b), (c1), (c2); each takes (year, calA) or (year, calA, year).
# NO_START is year_start's own message (R2's, without the field path); the entry raises refusal (a) as FIELD + NO_START.
FIELD = "request.year: "
NO_START = ("no amānta month of %d is named Caitra under the calendar ayanāṃśa %s (Caitra is the dropped name of a "
            "kṣaya month)")
NO_END = FIELD + ("the year after %d has no Caitra under the calendar ayanāṃśa %s (Caitra is the dropped name of a "
                  "kṣaya month), so the calendar year %d has no end")
BEFORE_RANGE = FIELD + ("finding the start of the calendar year %d under the calendar ayanāṃśa %s needs an instant "
                        "before the start of the ephemeris range")
AFTER_RANGE = FIELD + ("computing the calendar year %d under the calendar ayanāṃśa %s needs an instant after the end "
                       "of the ephemeris range")

# The start of the message of panchanga.py _check_range (astro-core §1.3), the one EphemerisError that is a range error
RANGE_MESSAGE_PREFIX = "JD_UT "


class CalendarYearError(Exception):
    """PA3 §1: a refusal of the entry, with the engine's code (INVALID_INPUT) and message."""

    def __init__(self, code, message):
        Exception.__init__(self, "%s: %s" % (code, message))
        self.code = code
        self.message = message


def settings(patch=None):
    """The flat settings of PA3 §1: panchanga.py settings(patch) (the calendar basis of PS §2.5.1) and AF_KEY, default
    true. Raises ValueError for an invalid value."""
    patch = dict(patch or {})
    af = patch.setdefault(AF_KEY, True)
    if not isinstance(af, bool):
        raise ValueError("invalid %s %r" % (AF_KEY, af))
    return p.settings(patch)


def sun_sign(lam_s):
    """PA3 §0 r = min(floor(norm(λS) / 30), 11) for a λS that panchanga.py f_sun has already normalised (PS §2.2)."""
    return p.sign_index(lam_s)


def new_moon_after(t):
    """PS §11 the first new moon after t: transitionAfter(E, 0, t), under the current basis."""
    return p.transition_after(p.f_elong, 0.0, t)


def year_start(year, af, cal):
    """PA3 §2.1 (PS §13.1) under the current basis: T = max(1 January 0h UT of `year`, JD_UT_MIN + 1e-3); tM, the first
    Mīna saṃkrānti after T; from the new moon at or before tM, the new moons walked forward (at most YEAR_START_WALK) and
    the consecutive ones with r = 11 collected (the Caitra run). Returns the run's first new moon when `af`, else its
    last. Raises CalendarYearError INVALID_INPUT with NO_START, R2's message without the field path, when no walked new
    moon has r = 11 (Caitra is the dropped name of a kṣaya month, PA3 §3); `cal` is calA, for the message."""
    t = max(swe.julday(year, 1, 1, 0.0, swe.GREG_CAL), p.JD_MIN_USABLE + 1e-3)
    tm = p.transition_after(p.f_sun, 330.0, t)
    nm = p.transition_before(p.f_elong, 0.0, tm)
    run = []
    for k in range(YEAR_START_WALK):
        if k:
            nm = new_moon_after(nm)
        if sun_sign(p.f_sun(nm)) == MEENA:
            run.append(nm)
        elif run:
            break
    if not run:
        raise CalendarYearError("INVALID_INPUT", NO_START % (year, cal))
    return run[0] if af else run[-1]


def new_moon_chain(start, af):
    """PA3 §2.1 under the current basis: nm[0] = start, nm[j] = transitionAfter(E, 0, nm[j − 1] + 26) for j = 1 … 14,
    up to the first new moon of the next Caitra run (`af`) or its last (not `af`). Returns (nm[0 … J], λS at each), or
    None when the fourteen searches find no next run (refusal (b))."""
    nm, lam = [start], [p.f_sun(start)]
    for j in range(1, CHAIN_SEARCHES + 1):
        nm.append(new_moon_after(nm[j - 1] + CHAIN_START_DAYS))
        lam.append(p.f_sun(nm[j]))
        r0, r1 = sun_sign(lam[j - 1]), sun_sign(lam[j])
        if af and r1 == MEENA and r0 != MEENA:
            return nm, lam
        if not af and r0 == MEENA and r1 != MEENA and j >= 2:
            return nm[:j], lam[:j]
    return None


def months_of(nm, lam):
    """PA3 §2.2 (PS §12.2 on the chain): month i from nm[i] to nm[i + 1], k = (r2 − r1) mod 12 saṃkrāntis inside."""
    out = []
    for i in range(len(nm) - 1):
        r1, r2 = sun_sign(lam[i]), sun_sign(lam[i + 1])
        k = (r2 - r1) % 12
        out.append({"name": (r1 + 1) % 12, "adhika": k == 0, "kshayaFollows": k == 2, "start": nm[i],
                    "end": nm[i + 1]})
    return out


def sankrantis_of(start, lam_start):
    """PA3 §2.3 under the current basis (λS(start) = lam_start): s[0] is the end of Mīna at `start`, with §2.4's second
    guard: `start` itself when wrap180(λS(start) − 360) >= 0, else transitionAfter(λS, 0, start); then s[k] =
    transitionAfter(λS, 30·k, s[k − 1]); the sign entered at each. The guard fires only in the float case, λS(start) a
    rounding error below 360°: r reads Mīna there, while transitionAfter would skip the crossing as an exact hit at
    `start` and return the next year's Meṣa saṃkrānti."""
    t = start if p.wrap180(lam_start - 360.0) >= 0 else p.transition_after(p.f_sun, 0.0, start)
    out = [{"jdUt": t, "sign": 0}]
    for k in range(1, 12):
        t = p.transition_after(p.f_sun, 30.0 * k, t)
        out.append({"jdUt": t, "sign": k})
    return out


def _margin(t, s, sign, lam_s):
    """PA3 §2.4: the margin of the decisive saṃkrānti s of the new moon t (λS(t) = lam_s)."""
    return {"newMoonJdUt": t, "sankrantiJdUt": s, "sign": sign, "hours": (s - t) * 24,
            "arcmin": p.wrap180(30 * sign - lam_s) * 60}


def sign_start(t, r, lam_s):
    """PA3 §2.4 first row: the start of the Sun's sign r that holds at t (λS(t) = lam_s), with the float guard: t
    itself when wrap180(λS(t) − 30·r) < 0, else transitionBefore(λS, 30·r, t)."""
    if p.wrap180(lam_s - 30.0 * r) < 0:
        return t
    return p.transition_before(p.f_sun, 30.0 * r, t)


def sign_end(t, r, lam_s):
    """PA3 §2.4 second row: the end of the Sun's sign r that holds at t, with the float guard: t itself when
    wrap180(λS(t) − 30·(r + 1)) >= 0 (r reads the Sun below the boundary, transitionAfter would skip the crossing as an
    exact hit at t), else transitionAfter(λS, 30·(r + 1), t). 30·(r + 1) is 360 for r = 11, the Meṣa boundary."""
    if p.wrap180(lam_s - 30.0 * (r + 1)) >= 0:
        return t
    return p.transition_after(p.f_sun, 30.0 * (r + 1), t)


def margins_of(nm, lam, months):
    """PA3 §2.4 under the current basis, in ascending new moon: at a new moon where an adhika month starts or a
    kshayaFollows month ends, the start of the Sun's sign r there (sign r); where an adhika month ends or a
    kshayaFollows month starts, the end of that sign (sign r + 1 mod 12)."""
    out, n = [], len(months)
    for i, t in enumerate(nm):
        r = sun_sign(lam[i])
        if (i < n and months[i]["adhika"]) or (i > 0 and months[i - 1]["kshayaFollows"]):
            out.append(_margin(t, sign_start(t, r, lam[i]), r, lam[i]))
        if (i > 0 and months[i - 1]["adhika"]) or (i < n and months[i]["kshayaFollows"]):
            out.append(_margin(t, sign_end(t, r, lam[i]), (r + 1) % 12, lam[i]))
    return out


def sun_series(start, end, s):
    """PA3 §2.5: the BodySeries of transitSeries for Su over [start, end] under C = calSettings(s), geocentric (SKY §3);
    the place is not read."""
    ss = S.settings({
        "core.ayanamsa.mode": p.cal_a(s),
        "core.ayanamsa.userT0JdTt": s["core.ayanamsa.userT0JdTt"],
        "core.ayanamsa.userAyanT0Deg": s["core.ayanamsa.userAyanT0Deg"],
        "core.ayanamsa.userAyanT0Kind": s["core.ayanamsa.userAyanT0Kind"],
        "core.positions.topocentric": False,
    })
    try:
        return S.transit_series(["Su"], start, end, ss)["series"][0]
    finally:
        astro.init()


def _refusing_out_of_range(compute, message):
    """PA3 §1 (c): compute(), with the range error of panchanga.py (and no other EphemerisError) turned into
    CalendarYearError INVALID_INPUT with `message`."""
    try:
        return compute()
    except p.EphemerisError as e:
        if not str(e).startswith(RANGE_MESSAGE_PREFIX):
            raise
        raise CalendarYearError("INVALID_INPUT", message) from e


def calendar_year(year, s):
    """PA3 §1-§2: the CalendarYear of the Caitra year `year` under the flat settings s (settings()). Raises
    CalendarYearError INVALID_INPUT for the four refusals of PA3 §1, each message prefixed with the field path FIELD:
    (a) FIELD + NO_START, (b), (c1) when yearStart leaves the range and (c2) when a later search does."""
    cal = p.cal_a(s)
    af = s[AF_KEY]
    with p.basis(p.cal_settings(s)):
        def start_of():
            try:
                return year_start(year, af, cal)
            except CalendarYearError as e:  # refusal (a): the entry prefixes year_start's message with the field path
                raise CalendarYearError(e.code, FIELD + e.message) from e

        start = _refusing_out_of_range(start_of, BEFORE_RANGE % (year, cal))

        def rest():
            chain = new_moon_chain(start, af)
            if chain is None:
                raise CalendarYearError("INVALID_INPUT", NO_END % (year, cal, year))
            nm, lam = chain
            months = months_of(nm, lam)
            return nm, months, sankrantis_of(start, lam[0]), margins_of(nm, lam, months)

        nm, months, sankrantis, margins = _refusing_out_of_range(rest, AFTER_RANGE % (year, cal))
    end = nm[-1]
    return {"start": start, "end": end, "calendarAyanamsa": cal, "months": months, "sankrantis": sankrantis,
            "margins": margins, "sun": sun_series(start, end, s), "source": SOURCE}


# ------------------------------------------------------------------------------------------------------ dump section

# PA3 §6 "Variants": the calendar basis (calendarAyanamsa, the USER parameters, and topocentric, which must change
# nothing) and startsAtAdhikaChaitra. core.ayanamsa.mode is not declared (panchanga.py BASIS_PATHS explains why).
DUMP_PATHS = list(p.BASIS_PATHS) + [AF_KEY]
VARIANTS = {"calendar-year-ext": DUMP_PATHS}

SECTION_KEYS = ["year", "start_jd", "end_jd", "calendar_ayanamsa", "months", "sankrantis", "margins", "sun", "source"]


def TOLERANCE(path):
    """PA3 §6 / compare.py hook, by the last key name of the path (a list element's path ends in its index, an int when
    compared and a digit string in compare.print_stats): elements of `lon` 1e-6° circular and of `speed` 1e-6 °/d;
    keys ending in `_jd` 1e-5 d; `hours` 5e-4 h; `arcmin` 1e-3′; every other float (step_days, max_error_deg) 1e-9.
    Ints, bools, strings, nulls and list lengths are compared exactly by compare.py."""
    name = next((q for q in reversed(path) if isinstance(q, str) and not q.isdigit()), "")
    if name == "lon":
        return 1e-6, True
    if name == "speed":
        return 1e-6, False
    if name.endswith("_jd"):
        return 1e-5, False
    if name == "hours":
        return 5e-4, False
    if name == "arcmin":
        return 1e-3, False
    return 1e-9, False


def dump_settings_flat():
    """The current dump case's settings: settings() with the declared calc leaves of the case's patch."""
    defaults = dict(p.DEFAULTS, **{AF_KEY: True})
    return settings({k: dump_settings.value(k, defaults[k]) for k in DUMP_PATHS})


def _section_json(year, cy):
    sun = cy["sun"]
    return {
        "year": year,
        "start_jd": cy["start"],
        "end_jd": cy["end"],
        "calendar_ayanamsa": cy["calendarAyanamsa"],
        "months": [{"name": m["name"], "adhika": m["adhika"], "kshaya_follows": m["kshayaFollows"],
                    "start_jd": m["start"], "end_jd": m["end"]} for m in cy["months"]],
        "sankrantis": [{"at_jd": k["jdUt"], "sign": k["sign"]} for k in cy["sankrantis"]],
        "margins": [{"new_moon_jd": g["newMoonJdUt"], "sankranti_jd": g["sankrantiJdUt"], "sign": g["sign"],
                     "hours": g["hours"], "arcmin": g["arcmin"]} for g in cy["margins"]],
        "sun": {"body": sun["body"], "max_error_deg": sun["maxErrorDeg"],
                "patches": [{"t0_jd": q["t0"], "step_days": q["stepDays"], "n": q["n"], "lon": q["lon"],
                             "speed": q["speed"]} for q in sun["patches"]]},
        "source": cy["source"],
    }


def calendar_year_ext(case):
    """ARCHITECTURE extension registry entry point (key "calendar-year-ext", PA3 §6), under the case's calc settings
    and ΔT (dump.py fixes it): calendarYear for the proleptic Gregorian year of the civil date
    N = floor(jd_ut + tz_offset_hours/24 + 0.5). Null when the entry refuses that year (PA3 §1)."""
    s = dump_settings_flat()
    year = x.civil_date(case["jd_ut"], case.get("tz_offset_hours", 0.0))[0]
    try:
        cy = calendar_year(year, s)
    except CalendarYearError:
        return None
    return _section_json(year, cy)
