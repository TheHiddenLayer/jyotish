"""Independent reference implementation of the panchanga (N-version oracle).

Written ONLY from docs/spec/panchanga.md, docs/spec/astro-core.md and the
"Cross-check canonical dump" section of docs/ARCHITECTURE.md.  It imports no
other oracle module (positions are computed here with pyswisseph directly).

Main entry point: panchanga(case) -> dump object
  { sunrise_jd, sunset_jd, next_sunrise_jd, vara 0..6, tithi 1..30, tithi_end_jd,
    nakshatra 0..26, nakshatra_end_jd, yoga 0..26, yoga_end_jd, karana 0..59, karana_end_jd }

Interpretation (see the module report for the recorded ambiguity): the dump is the
"panchanga at an instant" of panchanga.md §8 evaluated at case.jd_ut.  The day
boundaries are those of the Hindu day containing the instant: sunrise_jd =
sunriseBefore(jd_ut) (astro-core §6.2, which also defines vara), sunset_jd = first
sunset after it, next_sunrise_jd = next sunrise after it (panchanga.md §7).
"""

import math
import os

import swisseph as swe

import sunwin

# ---------------------------------------------------------------------------
# Ephemeris access (astro-core §1.1-§1.3, panchanga.md Conventions)
# ---------------------------------------------------------------------------

_HERE = os.path.dirname(os.path.abspath(__file__))
EPHE_PATH = os.path.normpath(os.path.join(_HERE, "..", "..", "resources", "ephe"))

FLAGS_SID = swe.FLG_SWIEPH | swe.FLG_SPEED | swe.FLG_SIDEREAL  # astro-core §1.2
JD_MIN_USABLE = 2378496.548  # astro-core §1.3
JD_MAX_USABLE = 2597641.493

# astro-core §6.1 sunrise definitions -> SE rsmi bits (DEFAULT hinduGeometric)
SUNRISE_BITS = {
    "hinduGeometric": swe.BIT_HINDU_RISING,
    "discCentreRefracted": swe.BIT_DISC_CENTER,
    "upperLimbRefracted": 0,
}
DEFAULT_SUNRISE = "hinduGeometric"
PRESSURE_HPA = 1013.25  # astro-core §6.1 sunrise.pressureHPa
TEMPERATURE_C = 15.0    # astro-core §6.1 sunrise.temperatureC
# astro-core §6.1 sunrise.useElevation = false -> geopos altitude 0 (case.alt is ignored)


class EphemerisError(Exception):
    """astro-core §1.3."""


def _init_ephemeris():
    # astro-core §1.1: path + LAHIRI sidereal mode set before every computation.
    swe.set_ephe_path(EPHE_PATH)
    swe.set_sid_mode(swe.SIDM_LAHIRI, 0, 0)


def _check_range(jd_ut):
    # astro-core §1.3
    if not (JD_MIN_USABLE <= jd_ut <= JD_MAX_USABLE):
        raise EphemerisError("JD_UT %r outside usable SE range" % jd_ut)


def _sid_lon(jd_ut, body):
    """panchanga.md Conventions: calc_ut(jdUt, body, SWIEPH|SIDEREAL|SPEED) longitude."""
    _check_range(jd_ut)
    xx, retflag = swe.calc_ut(jd_ut, body, FLAGS_SID)
    if retflag < 0 or (retflag & swe.FLG_SWIEPH) == 0:
        raise EphemerisError("Swiss Ephemeris file not used (flag %d)" % retflag)
    return xx[0]


def sun_moon(jd_ut):
    """Sidereal (lambda_S, lambda_M), both normalised (astro-core §1.4, §2)."""
    _init_ephemeris()
    return norm(_sid_lon(jd_ut, swe.SUN)), norm(_sid_lon(jd_ut, swe.MOON))


# ---------------------------------------------------------------------------
# Angle helpers (astro-core §1.4, panchanga.md §9.1)
# ---------------------------------------------------------------------------

def norm(x):
    """astro-core §1.4: [0, 360) with the r >= 360 guard (JS-style remainder)."""
    r = math.fmod(x, 360.0)
    if r < 0:
        r = r + 360.0
    if r >= 360.0:
        r = r - 360.0
    return r


def wrap180(x):
    """panchanga.md §9.1: ((x + 180) mod 360 + 360) mod 360 - 180, in [-180, 180)."""
    return math.fmod(math.fmod(x + 180.0, 360.0) + 360.0, 360.0) - 180.0


# ---------------------------------------------------------------------------
# Element angle functions and indices (panchanga.md §2.2)
# ---------------------------------------------------------------------------

def elong(lam_s, lam_m):
    """E = norm(lambda_M - lambda_S) (tithi, karana)."""
    return norm(lam_m - lam_s)


def yoga_angle(lam_s, lam_m):
    """Y = norm(lambda_M + lambda_S)."""
    return norm(lam_m + lam_s)


def _clamp(i, count):
    # panchanga.md §2.2: clamp to count-1
    return count - 1 if i > count - 1 else i


def tithi_index(E):
    return _clamp(int(math.floor(E / 12)), 30)


def karana_index(E):
    return _clamp(int(math.floor(E / 6)), 60)


def nakshatra_index(lam_m):
    # panchanga.md §2.2 exact expression L*3/40
    return _clamp(int(math.floor(lam_m * 3 / 40)), 27)


def pada_in_nak(lam_m):
    # panchanga.md §2.2: floor(L*3/10) mod 4 + 1
    return _clamp(int(math.floor(lam_m * 3 / 10)), 108) % 4 + 1


def yoga_index(Y):
    return _clamp(int(math.floor(Y * 3 / 40)), 27)


def indices(lam_s, lam_m):
    """panchanga.md §8 index block (0-based)."""
    lam_s = norm(lam_s)
    lam_m = norm(lam_m)
    E = elong(lam_s, lam_m)
    Y = yoga_angle(lam_s, lam_m)
    return {"tithi": tithi_index(E), "karana": karana_index(E), "nakshatra": nakshatra_index(lam_m),
            "pada": pada_in_nak(lam_m), "yoga": yoga_index(Y), "E": E, "Y": Y}


# angle functions f(t) of time, and their spans / STEP (panchanga.md §2.2, §9.1 table)
def f_elong(t):
    s, m = sun_moon(t)
    return elong(s, m)


def f_moon(t):
    return sun_moon(t)[1]


def f_yoga(t):
    s, m = sun_moon(t)
    return yoga_angle(s, m)


def f_sun(t):
    return sun_moon(t)[0]


STEP = {f_elong: 0.25, f_moon: 0.25, f_yoga: 0.25, f_sun: 2.0}


# ---------------------------------------------------------------------------
# Root finding (panchanga.md §9.1)
# ---------------------------------------------------------------------------

class NoBracket(Exception):
    pass


def _refine(g, a, b):
    """panchanga.md §9.1: bisection until (b - a) * 86400 <= 0.01 s; returns b (g(b) >= 0)."""
    while (b - a) * 86400 > 0.01:
        m = (a + b) / 2
        if g(m) < 0:
            a = m
        else:
            b = m
    return b


def transition_after(f, target, t0):
    """panchanga.md §9.1 transitionAfter: first t > t0 with f(t) == target (mod 360)."""
    def g(t):
        return wrap180(f(t) - target)
    h = STEP[f]
    a = t0
    ga = g(a)
    if ga == 0:
        a = t0 + 1e-9
        ga = g(a)
    for _ in range(200):
        b = a + h
        gb = g(b)
        if ga < 0 and gb >= 0:
            return _refine(g, a, b)
        a, ga = b, gb
    raise NoBracket("transitionAfter: no bracket")


def transition_before(f, target, t0):
    """panchanga.md §9.1 transitionBefore: last t <= t0 with f(t) == target (mirror image)."""
    def g(t):
        return wrap180(f(t) - target)
    h = STEP[f]
    b = t0
    gb = g(b)
    for _ in range(200):
        a = b - h
        ga = g(a)
        if ga < 0 and gb >= 0:
            return _refine(g, a, b)
        b, gb = a, ga
    raise NoBracket("transitionBefore: no bracket")


# ---------------------------------------------------------------------------
# Sunrise / sunset / vara (astro-core §6.2, panchanga.md §7)
# ---------------------------------------------------------------------------

def _rise_set(jd_start, lat, lon, event, definition):
    """astro-core §6.2 nextRise / nextSet; returns None for circumpolar (flag -2)."""
    _init_ephemeris()
    _check_range(jd_start)
    rsmi = event | SUNRISE_BITS[definition]
    res, tret = swe.rise_trans(jd_start, swe.SUN, rsmi, (lon, lat, 0.0), PRESSURE_HPA, TEMPERATURE_C,
                               swe.FLG_SWIEPH)
    if res == -2:
        return None
    if res != 0:
        raise EphemerisError("rise_trans error %d" % res)
    _check_range(tret[0])
    return tret[0]


# SE quirk found while testing (not in the spec): with SE_BIT_HINDU_RISING, rise_trans started
# within ~8 minutes AFTER a sunrise returns a wrong "next sunrise" (e.g. Trondheim 2025-06-21:
# 18 min late, Sun centre ~1 deg above the horizon; New Delhi: 0.4 s; London: 14 s).  Starting the
# search from the preceding sunset gives the correct instant (verified with swe.azalt).
_QUIRK_WINDOW = 10.0 / 1440  # days


def next_rise(jd_start, lat, lon, definition=DEFAULT_SUNRISE):
    """astro-core §6.2 nextRise: first sunrise after jd_start (robust against the SE quirk above).

    Not used for the day's sun times any more: those follow the canonical search of astro-core §6.2 Review log 7
    (sunrise_before / sunrise_on_civil_date / day_bounds below), which never starts inside the quirk window.
    """
    # Probe from 10 min earlier.  If that finds no sunrise in (start-10min, start], then no sunrise
    # lies within the quirk window before jd_start and the plain search from jd_start is safe.
    # (If the probe itself was hit by the quirk, a sunrise lay 10-18 min before jd_start, which
    # again makes the plain search safe.)
    q = _rise_set(jd_start - _QUIRK_WINDOW, lat, lon, swe.CALC_RISE, definition)
    if q is None or q > jd_start:
        return _rise_set(jd_start, lat, lon, swe.CALC_RISE, definition)
    # A (correct) sunrise happened at q, just before jd_start: restart from the following sunset.
    s = next_set(q, lat, lon, definition)
    start = s if (s is not None and s > jd_start) else jd_start
    return _rise_set(start, lat, lon, swe.CALC_RISE, definition)


def next_set(jd_start, lat, lon, definition=DEFAULT_SUNRISE):
    return _rise_set(jd_start, lat, lon, swe.CALC_SET, definition)


def _raw_rise(lat, lon, definition):
    return lambda t: _rise_set(t, lat, lon, swe.CALC_RISE, definition)


def sunrise_before(jd_ut, lat, lon, definition=DEFAULT_SUNRISE):
    """astro-core §6.2 sunriseBefore: the sunrise that starts the Hindu day containing jd_ut.

    Canonical search (astro-core §6.2 Review log 7, sunwin.py): every search starts at 18:00 LMT, so it is never
    inside the SE quirk window above and the result does not depend on jd_ut.
    """
    return sunwin.sunrise_before(jd_ut, lon, _raw_rise(lat, lon, definition))


def sunrise_on_civil_date(year, month, day, lat, lon, definition=DEFAULT_SUNRISE, shift=0):
    """astro-core §6.2 sunriseOnCivilDate: first sunrise from local mean midnight (canonical search, RL7) of the LMT
    date D - k (Review log 10, k = date-line shift)."""
    return sunwin.sunrise_on_civil_date(swe.julday(year, month, day, 0.0, swe.GREG_CAL) - shift, lon,
                                        _raw_rise(lat, lon, definition))


def weekday(jd_sunrise, lon, shift=0):
    """astro-core §6.2 Review log 10: (floor(jd + 0.75 + lon/360) + 1 + k) mod 7, 0 = Sunday (weekday of the
    canonical sunrise window; k = date-line shift)."""
    return (int(math.floor(jd_sunrise + 0.75 + lon / 360)) + 1 + shift) % 7


def date_line_shift(tz_offset_hours, lon):
    """astro-core §6.2 Review log 10: k = round((offsetMinutes - 4 lon) / 1440)."""
    k = (tz_offset_hours * 60.0 - 4.0 * lon) / 1440.0
    return int(math.floor(k + 0.5))


def day_bounds(sr0, lat, lon, definition=DEFAULT_SUNRISE):
    """panchanga.md §7: ss0 = first sunset after sr0, sr1 = next sunrise after sr0."""
    if sr0 is None:
        return None, None
    ss0 = next_set(sr0, lat, lon, definition)
    # "next sunrise after sr0": the next canonical sunrise (astro-core §6.2 Review log 7).
    sr1 = sunwin.next_sunrise_after(sr0, lon, _raw_rise(lat, lon, definition))
    return ss0, sr1


# ---------------------------------------------------------------------------
# Panchanga at an instant (panchanga.md §8) -> ARCHITECTURE dump object
# ---------------------------------------------------------------------------

def panchanga_at(jd_ut, lat, lon, definition=DEFAULT_SUNRISE, shift=0):
    """panchanga.md §8 plus §9.1 end instants and astro-core §6.2 day boundaries."""
    lam_s, lam_m = sun_moon(jd_ut)
    ix = indices(lam_s, lam_m)
    t_idx, n_idx, y_idx, k_idx = ix["tithi"], ix["nakshatra"], ix["yoga"], ix["karana"]

    sr0 = sunrise_before(jd_ut, lat, lon, definition)
    ss0, sr1 = day_bounds(sr0, lat, lon, definition)
    vara = None if sr0 is None else weekday(sr0, lon, shift)  # panchanga.md §7 polar: UNDEFINED; shift: AC §6.2 RL 10

    return {
        "sunrise_jd": sr0,
        "sunset_jd": ss0,
        "next_sunrise_jd": sr1,
        "vara": vara,
        "tithi": t_idx + 1,  # dump uses 1..30
        "tithi_end_jd": transition_after(f_elong, (t_idx + 1) * 12, jd_ut),
        "nakshatra": n_idx,
        "nakshatra_end_jd": transition_after(f_moon, (n_idx + 1) * 40 / 3, jd_ut),
        "yoga": y_idx,
        "yoga_end_jd": transition_after(f_yoga, (y_idx + 1) * 40 / 3, jd_ut),
        "karana": k_idx,
        "karana_end_jd": transition_after(f_elong, (k_idx + 1) * 6, jd_ut),
    }


def panchanga(case, definition=DEFAULT_SUNRISE):
    """ARCHITECTURE dump entry point. case = {id, jd_ut, lat, lon, alt, tz_offset_hours}."""
    return panchanga_at(case["jd_ut"], case["lat"], case["lon"], definition,
                        date_line_shift(case.get("tz_offset_hours", 0.0), case["lon"]))


# ---------------------------------------------------------------------------
# Day panchanga helpers for spec vectors (panchanga.md §9.2, §9.3)
# ---------------------------------------------------------------------------

_ELEMENTS = {
    # name: (angle function, span S, count, index function)
    "tithi": (f_elong, 12.0, 30, lambda s, m: tithi_index(elong(s, m))),
    "karana": (f_elong, 6.0, 60, lambda s, m: karana_index(elong(s, m))),
    "nakshatra": (f_moon, 40 / 3, 27, lambda s, m: nakshatra_index(m)),
    "yoga": (f_yoga, 40 / 3, 27, lambda s, m: yoga_index(yoga_angle(s, m))),
}


def element_index_at(element, t):
    s, m = sun_moon(t)
    return _ELEMENTS[element][3](s, m)


def element_span(element, t):
    """panchanga.md §8: [start, end) of the element running at t."""
    f, S, _count, _ix = _ELEMENTS[element]
    i = element_index_at(element, t)
    return i, transition_before(f, i * S, t), transition_after(f, (i + 1) * S, t)


def day_elements(element, sr0, sr1):
    """panchanga.md §9.2 dayElements, with the §9.3 kshaya flag."""
    f, S, _count, _ix = _ELEMENTS[element]
    out = []
    t = sr0
    while True:
        i = element_index_at(element, t)
        s = transition_before(f, i * S, sr0) if t == sr0 else t
        e = transition_after(f, (i + 1) * S, t)
        out.append({"idx": i, "start": s, "end": e, "pastNextSunrise": e >= sr1,
                    "kshaya": s > sr0 and e <= sr1})
        if e >= sr1:
            break
        t = e
    return out


def udaya_status(element, sr0, sr1):
    """panchanga.md §9.3 integer test on udaya indices."""
    n = _ELEMENTS[element][2]
    u0 = element_index_at(element, sr0)
    u1 = element_index_at(element, sr1)
    d = (u1 - u0) % n
    status = {0: "vriddhi", 1: "normal", 2: "kshaya"}.get(d, "multiple")
    return u0, status


def day_panchanga(year, month, day, lat, lon, definition=DEFAULT_SUNRISE):
    """Subset of panchanga.md §16 DayPanchanga used by the §17.4 vectors."""
    sr0 = sunrise_on_civil_date(year, month, day, lat, lon, definition)
    if sr0 is None:
        return {"sunrise": None, "polarUndefined": True}
    ss0, sr1 = day_bounds(sr0, lat, lon, definition)
    out = {"sunrise": sr0, "sunset": ss0, "nextSunrise": sr1, "vara": weekday(sr0, lon), "polarUndefined": False}
    for el in ("tithi", "nakshatra", "yoga"):
        u0, st = udaya_status(el, sr0, sr1)
        out["udaya_" + el] = u0
        out[el + "_status"] = st
        out[el + "_list"] = day_elements(el, sr0, sr1)
    return out


if __name__ == "__main__":
    # Usage: python -I panchanga.py < case.json   -> {"panchanga": {...}} (ARCHITECTURE dump fragment)
    import json
    import sys

    print(json.dumps({"panchanga": panchanga(json.load(sys.stdin))}, indent=1))
