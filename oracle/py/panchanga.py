"""Independent reference implementation of the panchanga (N-version oracle).

Written ONLY from docs/spec/panchanga.md, docs/spec/astro-core.md and the
"Cross-check canonical dump" section of docs/ARCHITECTURE.md.  Positions are computed here with pyswisseph
directly; the only oracle modules imported are sunwin.py (canonical sunrise search), dump_settings.py (the
dump harness's per-case calc patch) and astro.py, through which the sidereal mode is set and the sidereal positions
are read (astro-core §2.2.1, Port-C ruling C1: under TRUE_CITRA, TRUE_REVATI and TRUE_PUSHYA they leave out the
Sun's light deflection of the reference star; every other mode is SE's own call).

Main entry point: panchanga(case) -> dump object
  { sunrise_jd, sunset_jd, next_sunrise_jd, vara 0..6, tithi 1..30, tithi_end_jd,
    nakshatra 0..26, nakshatra_end_jd, yoga 0..26, yoga_end_jd, karana 0..59, karana_end_jd }

Interpretation (see the module report for the recorded ambiguity): the dump is the
"panchanga at an instant" of panchanga.md §8 evaluated at case.jd_ut.  The day
boundaries are those of the Hindu day containing the instant: sunrise_jd =
sunriseBefore(jd_ut) (astro-core §6.2, which also defines vara), sunset_jd = first
sunset after it, next_sunrise_jd = next sunrise after it (panchanga.md §7).

Ayanamsa bases (plan E6a; panchanga.md Conventions, §2.5, §8, §8.2; astro-core §2.4, §2.4.1), written from the spec
text and test/fixtures/external/E6a.json only:
- every sidereal longitude below is computed under the CURRENT basis, set with `with basis(s):` (default LAHIRI, so
  callers that never name a basis get the release-before-E6a behaviour bit for bit);
- `settings()`, `chart_a`, `cal_a`, `chart_geo`, `cal_settings` are §2.5.1; the dump section reads the
  `dump_settings.calc` leaves listed in VARIANTS;
- `topocentric_dual` is §8.2 (the only topocentric values; the panchanga itself stays geocentric).
"""

import contextlib
import math
import os

import swisseph as swe

import astro
import dump_settings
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
    # astro-core §1.1: path + sidereal mode set before every computation. The mode is the current basis (§2.5),
    # LAHIRI unless a `with basis(s):` block is active.
    swe.set_ephe_path(EPHE_PATH)
    astro.set_sid_mode(*_SID[0])


# ---------------------------------------------------------------------------
# Settings and the two ayanamsa bases (panchanga.md §2.1, §2.5.1; astro-core §2.4, §2.4.1)
# ---------------------------------------------------------------------------

# astro-core §2.4 table: setting value -> SE sidereal-mode id
AYANAMSA_SE_ID = {
    "LAHIRI": 1, "LAHIRI_ICRC": 46, "LAHIRI_1940": 43, "LAHIRI_VP285": 44, "TRUE_CITRA": 27,
    "KRISHNAMURTI": 5, "KRISHNAMURTI_VP291": 45, "RAMAN": 3, "YUKTESHWAR": 7, "TRUE_PUSHYA": 29,
    "TRUE_REVATI": 28, "SURYASIDDHANTA": 21, "SS_CITRA": 26, "FAGAN_BRADLEY": 0, "USHA_SHASHI": 4,
    "USER": 255,
}

# The settings this module reads, as flat dotted calc paths (the app's CalcSettings keys), with their defaults for
# NEW settings: panchanga §2.1 / §2.5.7 (calendarAyanamsa LAHIRI), astro-core §2.1 (topocentric off), §2.3 (LAHIRI),
# §2.4.1 (USER t0, V and kind for fresh settings), panchanga §14 (ayana sidereal, ritu lunar).
DEFAULTS = {
    "core.ayanamsa.mode": "LAHIRI",
    "core.ayanamsa.userT0JdTt": 2435553.5,
    "core.ayanamsa.userAyanT0Deg": 23.250221199425269,
    "core.ayanamsa.userAyanT0Kind": "true",
    "core.positions.topocentric": False,
    "panchanga.calendarAyanamsa": "LAHIRI",
    "panchanga.ayana.system": "sidereal",
    "panchanga.ritu.system": "lunar",
    "panchanga.karana.fixedOrder": "shakuniChatushpadaNaga",  # §6 (names in the §8.2 message only)
}

# Calc leaves the dump sections of this module and of panchanga_ext.py implement (ARCHITECTURE "dump_settings.calc").
# `core.ayanamsa.mode` is implemented too (settings(), basis()) but NOT declared: the frozen
# oracle/tests/test_dump_registry.py::test_dump_case_calc_variants uses it as its example of a leaf that no section
# implements. Until that test names another leaf (request to INT), the dump sweeps keep chartA = LAHIRI and vary
# panchanga.calendarAyanamsa; the chart-ayanamsa side is covered by oracle/tests/test_panchanga_cal.py.
BASIS_PATHS = [
    "core.ayanamsa.userT0JdTt", "core.ayanamsa.userAyanT0Deg", "core.ayanamsa.userAyanT0Kind",
    "core.positions.topocentric", "panchanga.calendarAyanamsa",
]
# The ayana / ritu systems (panchanga §14) change no field of the "panchanga" section; they are declared so that one
# variant file can sweep both sections (panchanga_ext.py implements them).
SYSTEM_PATHS = ["panchanga.ayana.system", "panchanga.ritu.system"]
VARIANTS = {"panchanga": BASIS_PATHS + SYSTEM_PATHS}

_CHOICES = {
    "core.ayanamsa.userAyanT0Kind": ("true", "mean"),
    "core.positions.topocentric": (True, False),
    "panchanga.ayana.system": ("sidereal", "tropical"),
    "panchanga.ritu.system": ("lunar", "solarSidereal", "solarTropical"),
    "panchanga.karana.fixedOrder": ("shakuniChatushpadaNaga", "suryaSiddhanta"),
}


def settings(patch=None):
    """Flat settings: DEFAULTS overlaid with `patch` ({dotted path: value}; other keys are kept and ignored here)."""
    s = dict(DEFAULTS)
    if patch:
        s.update(patch)
    if s["core.ayanamsa.mode"] not in AYANAMSA_SE_ID:
        raise ValueError("unknown core.ayanamsa.mode %r" % (s["core.ayanamsa.mode"],))
    cal = s["panchanga.calendarAyanamsa"]
    if cal != "chart" and cal not in AYANAMSA_SE_ID:
        raise ValueError("unknown panchanga.calendarAyanamsa %r" % (cal,))
    for key, allowed in _CHOICES.items():
        if s[key] not in allowed or isinstance(s[key], bool) != isinstance(allowed[0], bool):
            raise ValueError("invalid %s %r" % (key, s[key]))
    return s


def chart_a(s):
    """§2.5.1 chartA(s) = core.ayanamsa.mode."""
    return s["core.ayanamsa.mode"]


def cal_a(s):
    """§2.5.1 calA(s): the calendar ayanamsa with 'chart' resolved (never 'chart')."""
    v = s["panchanga.calendarAyanamsa"]
    return chart_a(s) if v == "chart" else v


def bases_differ(s):
    """§2.5.1: the two bases differ iff calA != chartA (string comparison of the resolved modes)."""
    return cal_a(s) != chart_a(s)


def chart_geo(s):
    """§2.5.1 chartGeo(s) = s with core.positions.topocentric := false."""
    g = dict(s)
    g["core.positions.topocentric"] = False
    return g


def cal_settings(s):
    """§2.5.1 calSettings(s) = chartGeo(s) with core.ayanamsa.mode := calA(s). Every other key (the one set of USER
    parameters included) is the one in s."""
    c = chart_geo(s)
    c["core.ayanamsa.mode"] = cal_a(s)
    return c


def nutation_longitude(t0_tt):
    """astro-core §2.4.1: Δψ(t0) = swe_calc(t0, SE_ECL_NUT, SEFLG_SWIEPH).data[2], degrees."""
    swe.set_ephe_path(EPHE_PATH)
    xx, retflag = swe.calc(t0_tt, swe.ECL_NUT, swe.FLG_SWIEPH)
    if retflag < 0:
        raise EphemerisError("SE_ECL_NUT failed (flag %d)" % retflag)
    return xx[2]


def sid_mode_args(s):
    """(sid_mode, t0, ayan_t0) for set_sid_mode under s's core.ayanamsa.mode (astro-core §2.4, §2.4.1)."""
    mode = s["core.ayanamsa.mode"]
    if mode != "USER":
        return (AYANAMSA_SE_ID[mode], 0.0, 0.0)
    t0 = float(s["core.ayanamsa.userT0JdTt"])
    v = float(s["core.ayanamsa.userAyanT0Deg"])
    kind = s["core.ayanamsa.userAyanT0Kind"]
    ayan_t0 = v if kind == "mean" else v - nutation_longitude(t0)  # one IEEE subtraction (astro-core §2.4.1)
    return (swe.SIDM_USER, t0, ayan_t0)


_SID = [(swe.SIDM_LAHIRI, 0.0, 0.0)]  # current basis: set_sid_mode arguments


@contextlib.contextmanager
def basis(s):
    """Evaluate every sidereal longitude inside the block under s's core.ayanamsa.mode (use chart_geo(s) for the
    chart basis and cal_settings(s) for the calendar basis). Restores the previous basis on exit."""
    prev = _SID[0]
    _SID[0] = sid_mode_args(s)
    try:
        yield
    finally:
        _SID[0] = prev


def _check_range(jd_ut):
    # astro-core §1.3
    if not (JD_MIN_USABLE <= jd_ut <= JD_MAX_USABLE):
        raise EphemerisError("JD_UT %r outside usable SE range" % jd_ut)


def _sid_lon(jd_ut, body):
    """panchanga.md Conventions: calc_ut(jdUt, body, SWIEPH|SIDEREAL|SPEED) longitude (astro.calc_ut: astro-core
    §2.2.1 (4) under the star-anchored modes)."""
    _check_range(jd_ut)
    xx, retflag = astro.calc_ut(jd_ut, body, FLAGS_SID)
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


def sign_index(lam):
    """panchanga.md §2.2 Moon/Sun rashi: floor(L/30), clamped to 11."""
    return _clamp(int(math.floor(lam / 30)), 12)


def paksha_of(E):
    """panchanga.md §11: Shukla iff E < 180."""
    return "shukla" if E < 180 else "krishna"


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
    """astro-core §6.2 nextRise / nextSet, SE's slow search (SE_BIT_FORCE_SLOW_METHOD, Port-C ruling C51); returns None
    for circumpolar (flag -2)."""
    _init_ephemeris()
    _check_range(jd_start)
    rsmi = event | SUNRISE_BITS[definition] | swe.BIT_FORCE_SLOW_METHOD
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

def panchanga_at(jd_ut, lat, lon, definition=DEFAULT_SUNRISE, shift=0, s=None):
    """panchanga.md §8 plus §9.1 end instants and astro-core §6.2 day boundaries.

    §8 / §2.5.3: tithi, karana and nakshatra (and their ends) under chartGeo(s); the yoga under calSettings(s).
    s = settings() (flat dict) or None for the defaults (LAHIRI on both bases)."""
    s = settings() if s is None else s
    with basis(chart_geo(s)):
        lam_s, lam_m = sun_moon(jd_ut)
        ix = indices(lam_s, lam_m)
        t_idx, n_idx, k_idx = ix["tithi"], ix["nakshatra"], ix["karana"]
        tithi_end = transition_after(f_elong, (t_idx + 1) * 12, jd_ut)
        nakshatra_end = transition_after(f_moon, (n_idx + 1) * 40 / 3, jd_ut)
        karana_end = transition_after(f_elong, (k_idx + 1) * 6, jd_ut)
    with basis(cal_settings(s)):
        c_s, c_m = sun_moon(jd_ut)
        y_idx = yoga_index(yoga_angle(c_s, c_m))
        yoga_end = transition_after(f_yoga, (y_idx + 1) * 40 / 3, jd_ut)

    sr0 = sunrise_before(jd_ut, lat, lon, definition)
    ss0, sr1 = day_bounds(sr0, lat, lon, definition)
    vara = None if sr0 is None else weekday(sr0, lon, shift)  # panchanga.md §7 polar: UNDEFINED; shift: AC §6.2 RL 10

    return {
        "sunrise_jd": sr0,
        "sunset_jd": ss0,
        "next_sunrise_jd": sr1,
        "vara": vara,
        "tithi": t_idx + 1,  # dump uses 1..30
        "tithi_end_jd": tithi_end,
        "nakshatra": n_idx,
        "nakshatra_end_jd": nakshatra_end,
        "yoga": y_idx,
        "yoga_end_jd": yoga_end,
        "karana": k_idx,
        "karana_end_jd": karana_end,
    }


def dump_calc(paths=BASIS_PATHS):
    """The current dump case's settings (py/dump_settings.py value() for each implemented leaf; defaults otherwise)."""
    return settings({k: dump_settings.value(k, DEFAULTS[k]) for k in paths})


def panchanga(case, definition=DEFAULT_SUNRISE):
    """ARCHITECTURE dump entry point. case = {id, jd_ut, lat, lon, alt, tz_offset_hours}. Honours the VARIANTS leaves
    of the case's dump_settings.calc (dump.py rejects any other leaf before calling)."""
    return panchanga_at(case["jd_ut"], case["lat"], case["lon"], definition,
                        date_line_shift(case.get("tz_offset_hours", 0.0), case["lon"]), dump_calc())


# ---------------------------------------------------------------------------
# Topocentric dual values (panchanga.md §8.2; North Star §2.2, CAN-058; astro-core §2.1)
# ---------------------------------------------------------------------------

FLAGS_TOPO = FLAGS_SID | swe.FLG_TOPOCTR
TOPO_LIMBS = ["nakshatra", "pada", "moonSign", "tithi", "karana", "yoga", "paksha"]  # §8.2 fixed order


def topo_sun_moon(jd_ut, lat, lon, elevation_m):
    """Topocentric sidereal (lambda_S, lambda_M) under the current basis: set_topo(lon, lat, elevation) and
    SEFLG_SWIEPH|SIDEREAL|SPEED|TOPOCTR (§8.2 pseudo-code)."""
    _check_range(jd_ut)
    _init_ephemeris()
    swe.set_topo(lon, lat, elevation_m)
    out = []
    for body in (swe.SUN, swe.MOON):
        xx, retflag = astro.calc_ut(jd_ut, body, FLAGS_TOPO)
        if retflag < 0 or (retflag & swe.FLG_SWIEPH) == 0:
            raise EphemerisError("Swiss Ephemeris file not used (flag %d)" % retflag)
        out.append(norm(xx[0]))
    return out[0], out[1]


def topocentric_dual(jd_ut, lat, lon, elevation_m, s):
    """§8.2: indices from the chart's own topocentric Sun and Moon, each limb on the basis of its geocentric
    counterpart (yoga on calA, the others on chartA); None when core.positions.topocentric is off."""
    if not s["core.positions.topocentric"]:
        return None
    elev = 0.0 if elevation_m is None else float(elevation_m)  # §8.2: the place's elevation, 0 if absent
    with basis(s):  # chartA
        ts, tm = topo_sun_moon(jd_ut, lat, lon, elev)
    if bases_differ(s):
        with basis(cal_settings(s)):  # calA
            ys, ym = topo_sun_moon(jd_ut, lat, lon, elev)
    else:
        ys, ym = ts, tm
    E = elong(ts, tm)
    return {
        "nakshatra": nakshatra_index(tm), "pada": pada_in_nak(tm), "moonSign": sign_index(tm),
        "tithi": tithi_index(E), "karana": karana_index(E), "yoga": yoga_index(yoga_angle(ys, ym)),
        "paksha": paksha_of(E),
    }


# IAST names for the §8.2 message, transcribed from docs/spec/display.md §2.2 (signs), §2.3 (nakshatras), §2.4
# (tithis, yogas, karanas, pakshas); karana names per panchanga.md §6 under panchanga.karana.fixedOrder.
SIGN_IAST = ["Meṣa", "Vṛṣabha", "Mithuna", "Karka (Karkaṭa)", "Siṃha", "Kanyā", "Tulā", "Vṛścika", "Dhanus (Dhanu)",
             "Makara", "Kumbha", "Mīna"]
NAKSHATRA_IAST = ["Aśvinī", "Bharaṇī", "Kṛttikā", "Rohiṇī", "Mṛgaśirā", "Ārdrā", "Punarvasu", "Puṣya", "Āśleṣā",
                  "Maghā", "Pūrvaphalgunī", "Uttaraphalgunī", "Hasta", "Citrā", "Svātī", "Viśākhā", "Anurādhā",
                  "Jyeṣṭhā", "Mūla", "Pūrvāṣāḍhā", "Uttarāṣāḍhā", "Śravaṇa", "Dhaniṣṭhā", "Śatabhiṣaj",
                  "Pūrvabhādrapadā", "Uttarabhādrapadā", "Revatī"]
TITHI_IAST = ["Pratipadā", "Dvitīyā", "Tṛtīyā", "Caturthī", "Pañcamī", "Ṣaṣṭhī", "Saptamī", "Aṣṭamī", "Navamī",
              "Daśamī", "Ekādaśī", "Dvādaśī", "Trayodaśī", "Caturdaśī"]  # t and t+15, t = 1..14
YOGA_IAST = ["Viṣkambha", "Prīti", "Āyuṣmān", "Saubhāgya", "Śobhana", "Atigaṇḍa", "Sukarmā", "Dhṛti", "Śūla",
             "Gaṇḍa", "Vṛddhi", "Dhruva", "Vyāghāta", "Harṣaṇa", "Vajra", "Siddhi", "Vyatīpāta", "Varīyān",
             "Parigha", "Śiva", "Siddha", "Sādhya", "Śubha", "Śukla", "Brahmā", "Indra", "Vaidhṛti"]
MOVABLE_KARANA_IAST = ["Bava", "Bālava", "Kaulava", "Taitila", "Gara", "Vaṇija", "Viṣṭi (Bhadrā)"]
FIXED_KARANA_IAST = {"shakuniChatushpadaNaga": ["Śakuni", "Catuṣpada", "Nāga"],
                     "suryaSiddhanta": ["Śakuni", "Nāga", "Catuṣpada"]}
PAKSHA_IAST = {"shukla": "Śukla", "krishna": "Kṛṣṇa"}
TOPO_LABELS = {"nakshatra": "nakṣatra", "pada": "pāda", "moonSign": "Moon sign", "tithi": "tithi",
               "karana": "karaṇa", "yoga": "yoga", "paksha": "pakṣa"}


def tithi_iast(i):
    """§8.2 / display §8.3: '<Pakṣa> <Tithi>' for 0-based tithi i; Pūrṇimā (14) and Amāvāsyā (29) alone."""
    if i == 14:
        return "Pūrṇimā"
    if i == 29:
        return "Amāvāsyā"
    return "%s %s" % (PAKSHA_IAST["shukla" if i < 15 else "krishna"], TITHI_IAST[i % 15])


def karana_iast(k, fixed_order):
    """§6 karanaName(k) for k = 0..59, as its display §2.4 IAST name."""
    if k == 0:
        return "Kiṃstughna"
    if k <= 56:
        return MOVABLE_KARANA_IAST[(k - 1) % 7]
    return FIXED_KARANA_IAST[fixed_order][k - 57]


def _limb_name(limb, v, fixed_order):
    if limb == "nakshatra":
        return NAKSHATRA_IAST[v]
    if limb == "pada":
        return str(v)
    if limb == "moonSign":
        return SIGN_IAST[v]
    if limb == "tithi":
        return tithi_iast(v)
    if limb == "karana":
        return karana_iast(v, fixed_order)
    if limb == "yoga":
        return YOGA_IAST[v]
    return PAKSHA_IAST[v]


def topocentric_warning(geo, topo, fixed_order="shakuniChatushpadaNaga"):
    """§8.2 PANCHANGA_TOPOCENTRIC_DIFFERS: geo/topo = {limb: value} for TOPO_LIMBS; None if topo is None or D empty.
    The message is the §8.2 exact text (no U+2192 arrow)."""
    if topo is None:
        return None
    d = [k for k in TOPO_LIMBS if topo[k] != geo[k]]
    if not d:
        return None
    items = ["%s geocentric %s, topocentric %s" % (TOPO_LABELS[k], _limb_name(k, geo[k], fixed_order),
                                                   _limb_name(k, topo[k], fixed_order)) for k in d]
    message = ("With topocentric positions these birth pañcāṅga limbs differ from the geocentric ones: %s. "
               "The pañcāṅga shows the geocentric values (almanac convention); the planet table, the daśā seed, the "
               "daśā pakṣa and the tārās use the topocentric Moon." % "; ".join(items))
    if "nakshatra" in d:
        message += (" The janma nakṣatra, and with it the Viṃśottarī lord and the tārā count, differ from a "
                    "geocentric reading.")
    return {"code": "PANCHANGA_TOPOCENTRIC_DIFFERS", "severity": "warning",
            "source": "panchanga §8.2; astro-core §2.1", "data": {"limbs": ",".join(d)},
            "limbs": [(k, geo[k], topo[k]) for k in d], "message": message}


# ---------------------------------------------------------------------------
# Day panchanga helpers for spec vectors (panchanga.md §9.2, §9.3)
# ---------------------------------------------------------------------------

_ELEMENTS = {
    # name: (angle function, span S, count, index function)
    "tithi": (f_elong, 12.0, 30, lambda s, m: tithi_index(elong(s, m))),
    "karana": (f_elong, 6.0, 60, lambda s, m: karana_index(elong(s, m))),
    "nakshatra": (f_moon, 40 / 3, 27, lambda s, m: nakshatra_index(m)),
    "yoga": (f_yoga, 40 / 3, 27, lambda s, m: yoga_index(yoga_angle(s, m))),
    "moonRashi": (f_moon, 30.0, 12, lambda s, m: sign_index(m)),  # §2.2 Moon rashi, §10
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


def yoga_vriddhi(sr0, sr1):
    """docs/spec/redesign/IR-PA.md §4 (PA5), under the current basis: sr0 and sr1 exist and
    transition_after(Y, (u0 + 1)·40/3, sr0) > sr1, u0 the yoga index at sr0 (panchanga.md §9.3, as for tithi and
    nakshatra: the yoga at sr0 still holds at sr1). False otherwise."""
    if sr0 is None or sr1 is None:
        return False
    u0 = element_index_at("yoga", sr0)
    return transition_after(f_yoga, (u0 + 1) * 40 / 3, sr0) > sr1


def day_panchanga(year, month, day, lat, lon, definition=DEFAULT_SUNRISE):
    """Subset of panchanga.md §16 DayPanchanga used by the §17.4 vectors and IR-PA §4 (yoga_vriddhi)."""
    sr0 = sunrise_on_civil_date(year, month, day, lat, lon, definition)
    if sr0 is None:
        return {"sunrise": None, "polarUndefined": True, "yoga_vriddhi": False}
    ss0, sr1 = day_bounds(sr0, lat, lon, definition)
    out = {"sunrise": sr0, "sunset": ss0, "nextSunrise": sr1, "vara": weekday(sr0, lon), "polarUndefined": False,
           "yoga_vriddhi": yoga_vriddhi(sr0, sr1)}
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
