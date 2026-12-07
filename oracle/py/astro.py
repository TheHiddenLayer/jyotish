"""Independent oracle: astronomical core (positions, ayanamsa, Lagna, nakshatra, sunrise).

Written only from docs/spec/astro-core.md (cited as AC §x) and docs/spec/jaimini-misc.md
(cited as JM §x). Default settings only unless a function takes an explicit option.

Input instant convention: `jd_ut` is JD in UT1 (ARCHITECTURE "Cross-check canonical dump": the
case carries `jd_ut`; AC §4.1 step 4 says planets use calc_ut(jdUt1), houses/sunrise use jdUt1).
"""

import math
import os

import swisseph as swe

import sunwin

# ---------------------------------------------------------------------------------------------
# Ephemeris configuration — AC §1.1, §1.2, §1.3
# ---------------------------------------------------------------------------------------------

_HERE = os.path.dirname(os.path.abspath(__file__))
EPHE_PATH = os.environ.get(
    "JYOTISH_EPHE_PATH", os.path.normpath(os.path.join(_HERE, "..", "..", "resources", "ephe"))
)

# AC §1.2: sidereal ecliptic longitude/latitude/speed flags.
FLAGS_SID = swe.FLG_SWIEPH | swe.FLG_SPEED | swe.FLG_SIDEREAL

# AC §1.3: internal usable range of the shipped SE files (JD UT).
JD_MIN = 2378496.548
JD_MAX = 2597641.493

# Planet codes used throughout the oracle (same as the dump keys).
PLANETS = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]
SEVEN = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"]
_SE_ID = {
    "Su": swe.SUN,
    "Mo": swe.MOON,
    "Ma": swe.MARS,
    "Me": swe.MERCURY,
    "Ju": swe.JUPITER,
    "Ve": swe.VENUS,
    "Sa": swe.SATURN,
    "Ra": swe.MEAN_NODE,  # AC §3.2 DEFAULT nodes.type = "mean"
}


class EphemerisError(Exception):
    """AC §1.3: raised when SE would silently fall back to Moshier or is out of range."""


def init(ayanamsa_mode=swe.SIDM_LAHIRI):
    """AC §1.1: set ephemeris path and sidereal mode before every chart computation.

    DEFAULT ayanamsa.mode = LAHIRI (SE id 1), AC §2.3. Never use SIDBIT 8192 (AC §1.1).
    """
    swe.set_ephe_path(EPHE_PATH)
    swe.set_sid_mode(ayanamsa_mode, 0, 0)


def check_range(jd_ut):
    """AC §1.3: every internal SE call must assert 2378496.548 <= jdUt <= 2597641.493."""
    if not (JD_MIN <= jd_ut <= JD_MAX):
        raise EphemerisError("JD_UT %.6f outside usable SE file range" % jd_ut)


# ---------------------------------------------------------------------------------------------
# Angle helpers — AC §1.4
# ---------------------------------------------------------------------------------------------


def norm(x):
    """AC §1.4 norm(): map any real to [0, 360)."""
    r = math.fmod(x, 360.0)
    if r < 0:
        r += 360.0
    if r >= 360.0:
        r -= 360.0
    return r + 0.0  # turn -0.0 into +0.0


def sign_index(lon):
    """AC §1.4 signIndex(): boundary belongs to the LATER sign."""
    return int(math.floor(norm(lon) / 30.0)) % 12


def deg_in_sign(lon):
    """AC §1.4 degInSign()."""
    x = norm(lon)
    return x - 30.0 * math.floor(x / 30.0)


def is_odd_sign(s):
    """AC §1.4: 'odd sign' = signNo (s+1) odd, i.e. s even."""
    return s % 2 == 0


def signed_diff(a, b):
    """AC §1.4 signedDiff(a,b) = norm(a - b + 180) - 180, in [-180, 180)."""
    return norm(a - b + 180.0) - 180.0


# ---------------------------------------------------------------------------------------------
# Ayanamsa — AC §2.2
# ---------------------------------------------------------------------------------------------


def ayanamsa(jd_ut):
    """AC §2.2: display ayanamsa = get_ayanamsa_ex_ut(jdUt, SEFLG_SWIEPH) (true, with nutation).

    DEFAULT ayanamsa.display = "true".
    """
    check_range(jd_ut)
    _flag, aya = swe.get_ayanamsa_ex_ut(jd_ut, swe.FLG_SWIEPH)
    return aya


# ---------------------------------------------------------------------------------------------
# Body positions — AC §2.1, §2.2, §3, §7.1
# ---------------------------------------------------------------------------------------------


def _calc(jd_ut, ipl):
    """AC §1.3: calc_ut with SWIEPH flag check (no silent Moshier fallback)."""
    check_range(jd_ut)
    xx, flag = swe.calc_ut(jd_ut, ipl, FLAGS_SID)
    if flag < 0:
        raise EphemerisError("calc_ut failed for body %r" % ipl)
    if (flag & swe.FLG_SWIEPH) == 0:
        raise EphemerisError("Swiss Ephemeris file not used for body %r (flag %d)" % (ipl, flag))
    return xx


def body(jd_ut, code):
    """Sidereal geocentric apparent position of one body (AC §2.1, §2.2, §3.1, §7.1).

    Returns {lon, lat, speed, retro}.
    - Ketu: lon = norm(Rahu + 180), lat 0, speed = Rahu speed (AC §3.1).
    - retro: Ma..Sa speed < 0; Su/Mo never (AC §7.1); Ra/Ke always (AC §3.2 nodes.alwaysRetrograde
      DEFAULT true).
    """
    if code == "Ke":
        ra = body(jd_ut, "Ra")
        return {"lon": norm(ra["lon"] + 180.0), "lat": 0.0, "speed": ra["speed"], "retro": True}
    xx = _calc(jd_ut, _SE_ID[code])
    lon, lat, speed = norm(xx[0]), xx[1], xx[3]
    if code in ("Su", "Mo"):
        retro = False
    elif code == "Ra":
        retro = True
    else:
        retro = speed < 0
    return {"lon": lon, "lat": lat, "speed": speed, "retro": retro}


def bodies(jd_ut):
    """All nine grahas, AC §2-§3, §7.1."""
    return {p: body(jd_ut, p) for p in PLANETS}


# ---------------------------------------------------------------------------------------------
# Lagna — AC §5.1
# ---------------------------------------------------------------------------------------------


def lagna(jd_ut, lat, lon):
    """AC §5.1: sidereal Ascendant = houses_ex(jdUt1, SEFLG_SIDEREAL, lat, lon, 'W').ascmc[0].

    East longitude positive, north latitude positive.
    """
    check_range(jd_ut)
    _cusps, ascmc = swe.houses_ex(jd_ut, lat, lon, b"W", swe.FLG_SIDEREAL)
    return norm(ascmc[0])


def mc(jd_ut, lat, lon):
    """AC §5.1: sidereal MC = ascmc[1]."""
    check_range(jd_ut)
    _cusps, ascmc = swe.houses_ex(jd_ut, lat, lon, b"W", swe.FLG_SIDEREAL)
    return norm(ascmc[1])


def house_of(body_lon, lagna_lon):
    """AC §5.2: whole-sign house number 1..12."""
    return ((sign_index(body_lon) - sign_index(lagna_lon) + 12) % 12) + 1


# ---------------------------------------------------------------------------------------------
# Nakshatra / pada — JM §10.1 (multiply-first exactness rule JM §0.2)
# ---------------------------------------------------------------------------------------------


def nakshatra_pada(lon):
    """JM §10.1: q = floor(norm(lon)*108/360); nak = q // 4 (0..26); pada = q % 4 + 1."""
    q = int(math.floor(norm(lon) * 108.0 / 360.0))
    if q > 107:  # defensive clamp (only reachable if norm() returned 360 - tiny that rounds)
        q = 107
    return {"index": q // 4, "pada": (q % 4) + 1}


# ---------------------------------------------------------------------------------------------
# Sunrise / sunset — AC §6.1, §6.2
# ---------------------------------------------------------------------------------------------

SUNRISE_DEFINITIONS = {
    # AC §6.1 table; DEFAULT hinduGeometric = SE_BIT_HINDU_RISING (896)
    "hinduGeometric": swe.BIT_HINDU_RISING,
    "discCentreRefracted": swe.BIT_DISC_CENTER,
    "upperLimbRefracted": 0,
}
DEFAULT_SUNRISE = "hinduGeometric"
DEFAULT_PRESSURE = 1013.25  # AC §6.1 sunrise.pressureHPa
DEFAULT_TEMPERATURE = 15.0  # AC §6.1 sunrise.temperatureC


class SunOpts:
    """Sunrise options (AC §6.1). Altitude 0 because sunrise.useElevation DEFAULT false."""

    def __init__(self, definition=DEFAULT_SUNRISE, pressure=DEFAULT_PRESSURE,
                 temperature=DEFAULT_TEMPERATURE):
        self.definition = definition
        self.pressure = pressure
        self.temperature = temperature


def _rise_set(jd_start, lat, lon, event, opts):
    """AC §6.2 nextRise / nextSet. Returns JD_UT, or None if circumpolar (flag -2)."""
    opts = opts or SunOpts()
    check_range(jd_start)
    rsmi = event | SUNRISE_DEFINITIONS[opts.definition]
    res, tret = swe.rise_trans(jd_start, swe.SUN, rsmi, (lon, lat, 0.0),
                               opts.pressure, opts.temperature, swe.FLG_SWIEPH)
    if res == -2:
        return None
    if res < 0:
        raise EphemerisError("rise_trans error")
    check_range(tret[0])  # AC §6.2: assert result inside usable range (Moshier guard)
    return tret[0]


def next_rise(jd_start, lat, lon, opts=None):
    """AC §6.2 nextRise(jdStartUt)."""
    return _rise_set(jd_start, lat, lon, swe.CALC_RISE, opts)


def next_set(jd_start, lat, lon, opts=None):
    """AC §6.2: same as nextRise with SE_CALC_SET."""
    return _rise_set(jd_start, lat, lon, swe.CALC_SET, opts)


def sunrise_before(jd_ut, lat, lon, opts=None):
    """AC §6.2 sunriseBefore(jdUt): the sunrise starting the Hindu day containing jd_ut (canonical search,
    AC §6.2 Review log 7 -> sunwin.py)."""
    return sunwin.sunrise_before(jd_ut, lon, lambda t: next_rise(t, lat, lon, opts))


def sunrise_on_civil_date(year, month, day, lat, lon, opts=None):
    """AC §6.2 sunriseOnCivilDate (canonical search, Review log 7)."""
    return sunwin.sunrise_on_civil_date(swe.julday(year, month, day, 0.0, swe.GREG_CAL), lon,
                                        lambda t: next_rise(t, lat, lon, opts))


def weekday(jd_ut_sunrise, lon, shift=0):
    """AC §6.2 Review log 10: vara of a canonical sunrise = (floor(jd + 0.75 + lon/360) + 1 + k) mod 7, 0 = Sunday
    (weekday of the sunrise's window; k = date-line shift, 0 for almost every place)."""
    return int((math.floor(jd_ut_sunrise + 0.75 + lon / 360.0) + 1 + shift) % 7)


def date_line_shift(tz_offset_hours, lon):
    """AC §6.2 Review log 10: k = round((offsetMinutes - 4 lon) / 1440), days the civil calendar is ahead of LMT."""
    if tz_offset_hours is None:
        return 0
    return int(math.floor((tz_offset_hours * 60.0 - 4.0 * lon) / 1440.0 + 0.5))


def hindu_day(jd_ut, lat, lon, opts=None, shift=0):
    """Sunrise, sunset and next sunrise bracketing jd_ut (AC §6.2; JM §9.2 inputs).

    Returns dict {sunrise, sunset, next_sunrise, vara} or None in the polar case (AC §6.2:
    vara/hora/ghati-based quantities are UNDEFINED; no silent fallback).
    """
    sr = sunrise_before(jd_ut, lat, lon, opts)
    if sr is None:
        return None
    ss = next_set(sr, lat, lon, opts)  # first sunset after sr, searched from sr
    # "next sunrise after sr" (panchanga §7): the next canonical sunrise (AC §6.2 Review log 7). Its search starts
    # at 18:00 LMT, never within the SE post-sunrise quirk window (a start < ~10 min after a sunrise returns a
    # wrong next sunrise with BIT_HINDU_RISING).
    nsr = sunwin.next_sunrise_after(sr, lon, lambda t: next_rise(t, lat, lon, opts))
    if ss is None or nsr is None:
        return None
    return {"sunrise": sr, "sunset": ss, "next_sunrise": nsr, "vara": weekday(sr, lon, shift)}


# ---------------------------------------------------------------------------------------------
# Dump helpers — ARCHITECTURE "Cross-check canonical dump"
# ---------------------------------------------------------------------------------------------


def positions(case):
    """Return (ayanamsa, bodies-with-As) for a dump case."""
    init()
    jd = case["jd_ut"]
    b = bodies(jd)
    out = {p: dict(b[p]) for p in PLANETS}
    out["As"] = {"lon": lagna(jd, case["lat"], case["lon"])}
    return ayanamsa(jd), out
