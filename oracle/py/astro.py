"""Independent oracle: astronomical core (positions, ayanamsa, Lagna, nakshatra, sunrise, moonrise).

Written only from docs/spec/astro-core.md (cited as AC §x) and docs/spec/jaimini-misc.md
(cited as JM §x). The E5 parts (AC §1.3.1 ephemerisRange, §2.4-§2.5.1 ayanamsa modes and USER kind, §2.7 planet-table
fields, §2.8 Moon phase, §6.4 polar predicate, §6.5 moonrise/moonset) were written from the spec text and the external
vectors of test/fixtures/external/E5.json only; the TypeScript sources of plan package E5 were not read (N-version
discipline, plan-fixes §0.2 rule 2).

Settings: the functions that take `s` read a flat settings dict from `sky_settings()` (SKY_DEFAULTS overlaid with the
current dump case's calc patch, py/dump_settings.py). Without a dump case every value is the default for NEW settings.

Input instant convention: `jd_ut` is JD in UT1 (ARCHITECTURE "Cross-check canonical dump": the
case carries `jd_ut`; AC §4.1 step 4 says planets use calc_ut(jdUt1), houses/sunrise use jdUt1).
"""

import math
import os

import swisseph as swe

import dump_settings
import sunwin

# ---------------------------------------------------------------------------------------------
# Ephemeris configuration — AC §1.1, §1.2, §1.3
# ---------------------------------------------------------------------------------------------

_HERE = os.path.dirname(os.path.abspath(__file__))
EPHE_PATH = os.environ.get(
    "JYOTISH_EPHE_PATH", os.path.normpath(os.path.join(_HERE, "..", "..", "resources", "ephe"))
)

# AC §1.2: sidereal ecliptic longitude/latitude/speed flags (under the star-anchored modes `calc_ut` forms the same
# quantities by hand, AC §2.2.1 (4)).
FLAGS_SID = swe.FLG_SWIEPH | swe.FLG_SPEED | swe.FLG_SIDEREAL

# AC §2.2.1 (Port-C ruling C1): the star-anchored modes TRUE_CITRA (27), TRUE_REVATI (28) and TRUE_PUSHYA (29). Their
# ayanāṃśa leaves out the Sun's light deflection of the reference star, and their positions and houses are the tropical
# ones minus that ayanāṃśa, formed by hand (SEFLG_SIDEREAL is not used under them). Every other mode is SE's own.
STAR_MODES = (swe.SIDM_TRUE_CITRA, swe.SIDM_TRUE_REVATI, swe.SIDM_TRUE_PUSHYA)
_RATE_STEP = 2.0 ** -10  # AC §2.2.1 (3): h = 2^-10 d (84.375 s)

# The sidereal mode SE holds (AC §1.1: process-global state, which SE gives no call to read back), as last set through
# set_sid_mode; SE's own default before any call is FAGAN_BRADLEY (0).
_SID_MODE = [swe.SIDM_FAGAN_BRADLEY]

# AC §1.3: internal usable range of the shipped SE files (JD UT). AC §1.3.1 derives these from the files present; the
# oracle keeps the bundled values because pyswisseph 2.10.03 cannot reproduce the 2400 end (see ephemeris_range).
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
_NODE_ID = {"mean": swe.MEAN_NODE, "true": swe.TRUE_NODE}  # AC §3.1 / §3.2 nodes.type


class EphemerisError(Exception):
    """AC §1.3: raised when SE would silently fall back to Moshier or is out of range. `code` is the engine error code
    where the spec names one (AC §6.2 "Observer range": INVALID_INPUT), else None."""

    def __init__(self, message, code=None):
        Exception.__init__(self, message)
        self.code = code


def set_sid_mode(mode, t0=0.0, ayan_t0=0.0):
    """AC §1.1: swe.set_sid_mode(mode, t0, ayan_t0), recording `mode` for the AC §2.2.1 branch of calc_ut, houses and
    the ayanāṃśa calls. An oracle module that sets SE's sidereal mode and then reads positions through this module sets
    it here, not on swe directly, or the record goes stale."""
    swe.set_sid_mode(mode, t0, ayan_t0)
    _SID_MODE[0] = mode


def star_anchored():
    """AC §2.2.1: whether the current sidereal mode is TRUE_CITRA, TRUE_REVATI or TRUE_PUSHYA."""
    return _SID_MODE[0] in STAR_MODES


def init(ayanamsa_mode=swe.SIDM_LAHIRI):
    """AC §1.1: set ephemeris path and sidereal mode before every chart computation.

    DEFAULT ayanamsa.mode = LAHIRI (SE id 1), AC §2.3. Never use SIDBIT 8192 (AC §1.1).
    """
    swe.set_ephe_path(EPHE_PATH)
    set_sid_mode(ayanamsa_mode)


def check_range(jd_ut):
    """AC §1.3: every internal SE call must assert 2378496.548 <= jdUt <= 2597641.493."""
    if not (JD_MIN <= jd_ut <= JD_MAX):
        raise EphemerisError("JD_UT %.6f outside usable SE file range" % jd_ut)


# ---------------------------------------------------------------------------------------------
# AC §1.3.1 ephemerisRange(): the usable range of the files present
# ---------------------------------------------------------------------------------------------

# AC §1.3.1 item 3: the bodies whose calc_ut must use the files (the mean node is analytical: AC §1.3 first trap).
RANGE_BODIES = (swe.SUN, swe.MOON, swe.MERCURY, swe.VENUS, swe.MARS, swe.JUPITER, swe.SATURN, swe.TRUE_NODE)
RANGE_BISECTIONS = 40  # AC §1.3.1 item 3: "repeat 40 times"
CIVIL_MARGIN_DAYS = 30  # AC §1.3.1 item 4 (REVIEW change 2 margin)


def present_blocks(ephe_dir=EPHE_PATH):
    """AC §1.3.1 item 1: the 600-year blocks NN (a multiple of 6, two digits) whose planetary file sepl_NN.se1 AND
    Moon file semo_NN.se1 both exist (a file-existence check only; seas_NN.se1 is not required). Ascending."""
    out = []
    for nn in range(0, 100, 6):
        tag = "%02d" % nn
        if (os.path.isfile(os.path.join(ephe_dir, "sepl_%s.se1" % tag))
                and os.path.isfile(os.path.join(ephe_dir, "semo_%s.se1" % tag))):
            out.append(nn)
    return out


def block_run(blocks):
    """AC §1.3.1 item 2: the maximal run NN_lo, NN_lo + 6, ..., NN_hi of present blocks that contains 18.
    Block 18 missing -> EphemerisError('EPHEMERIS_FILE ...') naming the missing file(s); the app never starts on
    Moshier."""
    present = set(blocks)
    if 18 not in present:
        raise EphemerisError("EPHEMERIS_FILE: block 18 (sepl_18.se1 and semo_18.se1) is not present")
    lo = 18
    while lo - 6 in present:
        lo -= 6
    hi = 18
    while hi + 6 in present:
        hi += 6
    return list(range(lo, hi + 1, 6))


def _cal_of_year(year):
    """AC §1.3.1 item 2: Gregorian for years >= 1600, Julian before (as SE's gen_filename_range)."""
    return swe.GREG_CAL if year >= 1600 else swe.JUL_CAL


def nominal_bounds(run):
    """AC §1.3.1 item 2: (T_s, T_e), JD TT at 0h: julday(100*NN_lo, 1, 1, 0, cal), julday(100*NN_hi + 600, 1, 1, 0, cal)."""
    y_s = 100 * run[0]
    y_e = 100 * run[-1] + 600
    return (swe.julday(y_s, 1, 1, 0.0, _cal_of_year(y_s)), swe.julday(y_e, 1, 1, 0.0, _cal_of_year(y_e)))


def usable_ok(t):
    """AC §1.3.1 item 3: ok(t) iff every RANGE_BODIES calc_ut(t, b, SWIEPH|SPEED) has flag >= 0 and the SWIEPH bit."""
    for b in RANGE_BODIES:
        try:
            _xx, flag = swe.calc_ut(t, b, swe.FLG_SWIEPH | swe.FLG_SPEED)
        except swe.Error:
            return False
        if flag < 0 or (flag & swe.FLG_SWIEPH) == 0:
            return False
    return True


def usable_start(t_s, ok=usable_ok):
    """AC §1.3.1 item 3, start: bisect the first usable UT instant around T_s; round INWARD (up) to 0.001 d."""
    lo, hi = t_s - 1, t_s + 1
    if ok(lo) or not ok(hi):
        raise EphemerisError("INTERNAL: start bracket [T_s - 1, T_s + 1] does not straddle the usable range")
    for _ in range(RANGE_BISECTIONS):
        m = (lo + hi) / 2
        if ok(m):
            hi = m
        else:
            lo = m
    return math.ceil(hi * 1000) / 1000


def usable_end(t_e, ok=usable_ok):
    """AC §1.3.1 item 3, end: bisect the last usable UT instant around T_e; round INWARD (down) to 0.001 d."""
    lo, hi = t_e - 1, t_e + 1
    if not ok(lo) or ok(hi):
        raise EphemerisError("INTERNAL: end bracket [T_e - 1, T_e + 1] does not straddle the usable range")
    for _ in range(RANGE_BISECTIONS):
        m = (lo + hi) / 2
        if ok(m):
            lo = m
        else:
            hi = m
    return math.floor(lo * 1000) / 1000


def _ymd(jd_0h):
    y, m, d, _h = swe.revjul(jd_0h, swe.GREG_CAL)
    return {"year": y, "month": m, "day": d}


def civil_limits(jd_ut_min, jd_ut_max):
    """AC §1.3.1 item 4: civilMin = the earliest Gregorian date D with julday(D, 0h) >= jdUtMin + 30;
    civilMax = the latest Gregorian date D with julday(D, 0h) + 1 <= jdUtMax - 30. 0h JDs are x.5."""
    lo = jd_ut_min + CIVIL_MARGIN_DAYS
    j_min = math.ceil(lo - 0.5) + 0.5
    hi = jd_ut_max - CIVIL_MARGIN_DAYS
    j_max = math.floor(hi - 1 - 0.5) + 0.5
    # the defining inequalities, checked on the doubles themselves
    if not (j_min >= lo and j_min - 1 < lo and j_max + 1 <= hi and j_max + 2 > hi):
        raise EphemerisError("INTERNAL: civil limit arithmetic")
    return _ymd(j_min), _ymd(j_max)


def ephemeris_range(ephe_dir=EPHE_PATH, ok=usable_ok):
    """AC §1.3.1 item 5: {blocks, nominalJdTt, jdUtMin, jdUtMax, civilMin, civilMax}, after set_ephe_path(ephe_dir).

    AC §1.3.1 "The oracle does not reproduce this": pyswisseph 2.10.03 selects files by the header range and keeps
    returning SEFLG_SWIEPH past 2400-01-01, so with the library ok() the end bracket check raises INTERNAL here (the
    spec's own guard). Tests pass their own `ok` to exercise the end-side arithmetic."""
    swe.set_ephe_path(ephe_dir)
    run = block_run(present_blocks(ephe_dir))
    t_s, t_e = nominal_bounds(run)
    jd_min = usable_start(t_s, ok)
    jd_max = usable_end(t_e, ok)
    if not (t_s < jd_min < t_s + 0.1 and t_e - 0.1 < jd_max < t_e):
        raise EphemerisError("INTERNAL: usable range not just inside the nominal block")
    cmin, cmax = civil_limits(jd_min, jd_max)
    return {"blocks": run, "nominalJdTt": [t_s, t_e], "jdUtMin": jd_min, "jdUtMax": jd_max,
            "civilMin": cmin, "civilMax": cmax}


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
# Settings read by this module (AC §10) — flat dotted CalcSettings paths, defaults for NEW settings
# ---------------------------------------------------------------------------------------------

# AC §2.4 table: setting value -> SE sidereal-mode id (FAGAN_BRADLEY and USHA_SHASHI added by E5, AC §2.4.2).
AYANAMSA_SE_ID = {
    "LAHIRI": 1, "LAHIRI_ICRC": 46, "LAHIRI_1940": 43, "LAHIRI_VP285": 44, "TRUE_CITRA": 27,
    "KRISHNAMURTI": 5, "KRISHNAMURTI_VP291": 45, "RAMAN": 3, "YUKTESHWAR": 7, "TRUE_PUSHYA": 29,
    "TRUE_REVATI": 28, "SURYASIDDHANTA": 21, "SS_CITRA": 26, "FAGAN_BRADLEY": 0, "USHA_SHASHI": 4,
    "USER": 255,
}

# AC §2.4.1 Defaults: t0 = 1956-03-21 0h TT; V = SE's LAHIRI true ayanamsa at t0 (USER_AYANAMSA_DEFAULT_DEG);
# kind 'true' for fresh settings ('mean' for settings stored before epoch 1, D21 — the dump uses fresh settings).
USER_T0_DEFAULT_JD_TT = 2435553.5
USER_AYANAMSA_DEFAULT_DEG = 23.250221199425269
USER_AYANAMSA_PREVIOUS_DEFAULT_DEG = 23.250182778  # AC §2.4.1: the old default (the IAE value), DEFAULT_CHANGES 'from'

SUNRISE_DEFINITIONS = {
    # AC §6.1 table; DEFAULT hinduGeometric = SE_BIT_HINDU_RISING (896)
    "hinduGeometric": swe.BIT_HINDU_RISING,
    "discCentreRefracted": swe.BIT_DISC_CENTER,
    "upperLimbRefracted": 0,
}
# AC §6.5 table: the Moon's rsmi bits for each sunrise.definition. hinduGeometric maps to topocentric disc centre
# without refraction (768), NOT SE_BIT_HINDU_RISING (which would drop the Moon's parallax and latitude).
MOON_DEFINITIONS = {
    "hinduGeometric": swe.BIT_DISC_CENTER | swe.BIT_NO_REFRACTION,
    "discCentreRefracted": swe.BIT_DISC_CENTER,
    "upperLimbRefracted": 0,
}
REFRACTED_DEFINITIONS = ("discCentreRefracted", "upperLimbRefracted")  # Review log 11: the dip applies to these
DEFAULT_SUNRISE = "hinduGeometric"
DEFAULT_PRESSURE = 1013.25  # AC §6.1 sunrise.pressureHPa
DEFAULT_TEMPERATURE = 15.0  # AC §6.1 sunrise.temperatureC

SKY_DEFAULTS = {
    "core.ayanamsa.mode": "LAHIRI",  # AC §2.3
    "core.ayanamsa.userT0JdTt": USER_T0_DEFAULT_JD_TT,  # AC §2.4.1
    "core.ayanamsa.userAyanT0Deg": USER_AYANAMSA_DEFAULT_DEG,
    "core.ayanamsa.userAyanT0Kind": "true",
    "core.positions.topocentric": False,  # AC §2.1
    "core.nodes.type": "mean",  # AC §3.2
    "core.sunrise.definition": DEFAULT_SUNRISE,  # AC §6.1
    "core.sunrise.pressureHPa": DEFAULT_PRESSURE,
    "core.sunrise.temperatureC": DEFAULT_TEMPERATURE,
    "core.sunrise.useElevation": False,
}

# Calc-settings leaves of the core dump keys this module owns (ARCHITECTURE "dump_settings.calc"; dump_registry
# CORE_OWNERS). `ayanamsa` and `bodies` follow the USER parameters and positions.topocentric; the sunrise leaves change
# neither section, so a sunrise patch must not null them (oracle/variants/sky.json sweeps all three sections).
# NOT declared, though implemented (sky_settings, apply_sidereal_mode): `core.ayanamsa.mode`. The frozen
# oracle/tests/test_dump_registry.py::test_dump_case_calc_variants uses it as its example of a leaf that NO section
# implements (and asserts that `bodies` and every extension key are then null). Request to INT: give that test another
# example leaf, then add PENDING_LEAVES here and in sunwin.VARIANTS, and AC §6.6 patches 4-7 to sky.json.
PENDING_LEAVES = ["core.ayanamsa.mode"]
_USER_LEAVES = ["core.ayanamsa.userT0JdTt", "core.ayanamsa.userAyanT0Deg", "core.ayanamsa.userAyanT0Kind"]
_SUNRISE_LEAVES = ["core.sunrise.definition", "core.sunrise.pressureHPa", "core.sunrise.temperatureC",
                   "core.sunrise.useElevation"]
VARIANTS = {
    "ayanamsa": _USER_LEAVES + ["core.positions.topocentric"] + _SUNRISE_LEAVES,
    "bodies": _USER_LEAVES + ["core.positions.topocentric"] + _SUNRISE_LEAVES,
}


def _is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def sky_settings(overrides=None):
    """SKY_DEFAULTS, then the current dump case's calc patch (dump_settings.value), then `overrides`
    ({dotted path: value}). Validated (AC §10 alternatives)."""
    s = {k: dump_settings.value(k, v) for k, v in SKY_DEFAULTS.items()}
    for k, v in (overrides or {}).items():
        if k not in SKY_DEFAULTS:
            raise KeyError("astro oracle: unsupported setting %s" % k)
        s[k] = v
    if s["core.ayanamsa.mode"] not in AYANAMSA_SE_ID:
        raise ValueError("unknown core.ayanamsa.mode %r" % (s["core.ayanamsa.mode"],))
    if s["core.ayanamsa.userAyanT0Kind"] not in ("true", "mean"):
        raise ValueError("invalid core.ayanamsa.userAyanT0Kind %r" % (s["core.ayanamsa.userAyanT0Kind"],))
    if not _is_num(s["core.ayanamsa.userT0JdTt"]):
        raise ValueError("invalid core.ayanamsa.userT0JdTt %r" % (s["core.ayanamsa.userT0JdTt"],))
    v = s["core.ayanamsa.userAyanT0Deg"]
    if not (_is_num(v) and -360 <= v <= 360):  # AC §10: [-360, 360]
        raise ValueError("invalid core.ayanamsa.userAyanT0Deg %r" % (v,))
    if s["core.nodes.type"] not in _NODE_ID:
        raise ValueError("invalid core.nodes.type %r" % (s["core.nodes.type"],))
    if s["core.sunrise.definition"] not in SUNRISE_DEFINITIONS:
        raise ValueError("invalid core.sunrise.definition %r" % (s["core.sunrise.definition"],))
    for k in ("core.sunrise.pressureHPa", "core.sunrise.temperatureC"):
        if not _is_num(s[k]):
            raise ValueError("invalid %s %r" % (k, s[k]))
    for k in ("core.positions.topocentric", "core.sunrise.useElevation"):
        if not isinstance(s[k], bool):
            raise ValueError("invalid %s %r" % (k, s[k]))
    return s


# ---------------------------------------------------------------------------------------------
# Ayanamsa — AC §2.2, §2.4, §2.4.1
# ---------------------------------------------------------------------------------------------


def nutation_longitude(t0_tt):
    """AC §2.4.1: Δψ(t0) = swe_calc(t0, SE_ECL_NUT, SEFLG_SWIEPH).data[2], nutation in longitude in degrees at JD TT
    t0 (SE model; needs no sidereal mode)."""
    swe.set_ephe_path(EPHE_PATH)
    xx, flag = swe.calc(t0_tt, swe.ECL_NUT, swe.FLG_SWIEPH)
    if flag < 0:
        raise EphemerisError("SE_ECL_NUT failed (flag %d)" % flag)
    return xx[2]


def sid_mode_args(s):
    """(sid_mode, t0, ayan_t0) for set_sid_mode under s (AC §2.4, §2.4.1).

    USER: ayan_t0 = V for kind 'mean'; V - Δψ(t0) for kind 'true' (one IEEE subtraction), because SE reads ayan_t0 as
    the MEAN ayanamsa at t0. Every other mode: (id, 0, 0)."""
    mode = s["core.ayanamsa.mode"]
    if mode != "USER":
        return (AYANAMSA_SE_ID[mode], 0.0, 0.0)
    t0 = float(s["core.ayanamsa.userT0JdTt"])
    v = float(s["core.ayanamsa.userAyanT0Deg"])
    ayan_t0 = v if s["core.ayanamsa.userAyanT0Kind"] == "mean" else v - nutation_longitude(t0)
    return (swe.SIDM_USER, t0, ayan_t0)


def apply_sidereal_mode(s):
    """AC §1.1 / §2.4.1: set_ephe_path + set_sid_mode for s, run before every computation (global SE state)."""
    swe.set_ephe_path(EPHE_PATH)
    set_sid_mode(*sid_mode_args(s))


def _aya_flags(which):
    """AC §2.5: "true" = SEFLG_SWIEPH (with nutation); "mean" = SEFLG_SWIEPH|SEFLG_NONUT. Under the star-anchored modes
    both add SEFLG_NOGDEFL (AC §2.2.1 (1), (2))."""
    if which == "true":
        flags = swe.FLG_SWIEPH
    elif which == "mean":
        flags = swe.FLG_SWIEPH | swe.FLG_NONUT
    else:
        raise ValueError("ayanamsa kind %r" % (which,))
    return (flags | swe.FLG_NOGDEFL) if star_anchored() else flags


def ayanamsa(jd_ut):
    """AC §2.2: display ayanamsa = get_ayanamsa_ex_ut(jdUt, SEFLG_SWIEPH) (true, with nutation), under the CURRENT
    sidereal mode (| SEFLG_NOGDEFL under the star-anchored modes, AC §2.2.1 (1), (7)). DEFAULT ayanamsa.display =
    "true"."""
    check_range(jd_ut)
    _flag, aya = swe.get_ayanamsa_ex_ut(jd_ut, _aya_flags("true"))
    return aya


def ayanamsa_ut(jd_ut, s=None, which="true"):
    """AC §2.5: true or mean ayanamsa at JD UT under s (applies s's sidereal mode and leaves it set)."""
    s = sky_settings() if s is None else s
    apply_sidereal_mode(s)
    check_range(jd_ut)
    flag, aya = swe.get_ayanamsa_ex_ut(jd_ut, _aya_flags(which))
    if flag < 0:
        raise EphemerisError("get_ayanamsa_ex_ut failed (flag %d)" % flag)
    return aya


def ayanamsa_tt(jd_tt, s=None, which="true"):
    """AC §2.4.1 / §2.5.1: true or mean ayanamsa at JD TT (get_ayanamsa_ex) under s (leaves s's mode set)."""
    s = sky_settings() if s is None else s
    apply_sidereal_mode(s)
    flag, aya = swe.get_ayanamsa_ex(jd_tt, _aya_flags(which))
    if flag < 0:
        raise EphemerisError("get_ayanamsa_ex failed (flag %d)" % flag)
    return aya


# ---------------------------------------------------------------------------------------------
# Body positions — AC §2.1, §2.2, §2.7, §3, §7.1
# ---------------------------------------------------------------------------------------------


def _mean_star_ayanamsa(t):
    """AC §2.2.1 (2): M(t) = get_ayanamsa_ex_ut(t, SEFLG_SWIEPH | SEFLG_NOGDEFL | SEFLG_NONUT), current mode."""
    flag, aya = swe.get_ayanamsa_ex_ut(t, swe.FLG_SWIEPH | swe.FLG_NOGDEFL | swe.FLG_NONUT)
    if flag < 0:
        raise EphemerisError("get_ayanamsa_ex_ut failed (flag %d)" % flag)
    return aya


def _mean_star_ayanamsa_rate(t):
    """AC §2.2.1 (3): Ṁ(t) = (M(hi) − M(lo)) / (hi − lo), lo = max(t − h, jdUtMin), hi = min(t + h, jdUtMax), h = 2^-10
    d: the central difference inside the usable range, one-sided at its ends, never evaluated outside it."""
    lo = max(t - _RATE_STEP, JD_MIN)
    hi = min(t + _RATE_STEP, JD_MAX)
    return (_mean_star_ayanamsa(hi) - _mean_star_ayanamsa(lo)) / (hi - lo)


def calc_ut(jd_ut, ipl, flags):
    """swe.calc_ut(jd_ut, ipl, flags) -> (xx, retflag) under the current sidereal mode, ecliptic degrees. With
    SEFLG_SIDEREAL in `flags` under a star-anchored mode it is AC §2.2.1 (4): r = calc_ut(t, ipl, flags without
    SEFLG_SIDEREAL, with SEFLG_NONUT) (SEFLG_TOPOCTR kept), lon = norm(r[0] − M(t)), speedLon = r[3] − Ṁ(t) (with
    SEFLG_SPEED), latitude, distance and their speeds as returned, the flag r's. Otherwise SE's own call."""
    if not (flags & swe.FLG_SIDEREAL and star_anchored()):
        return swe.calc_ut(jd_ut, ipl, flags)
    r, flag = swe.calc_ut(jd_ut, ipl, (flags & ~swe.FLG_SIDEREAL) | swe.FLG_NONUT)
    speed = r[3] - _mean_star_ayanamsa_rate(jd_ut) if flags & swe.FLG_SPEED else r[3]
    return (norm(r[0] - _mean_star_ayanamsa(jd_ut)), r[1], r[2], speed, r[4], r[5]), flag


def _calc(jd_ut, ipl, flags=FLAGS_SID):
    """AC §1.3: calc_ut with SWIEPH flag check (no silent Moshier fallback); sidereal per AC §2.2.1 (calc_ut)."""
    check_range(jd_ut)
    xx, flag = calc_ut(jd_ut, ipl, flags)
    if flag < 0:
        raise EphemerisError("calc_ut failed for body %r" % ipl)
    if (flag & swe.FLG_SWIEPH) == 0:
        raise EphemerisError("Swiss Ephemeris file not used for body %r (flag %d)" % (ipl, flag))
    return xx


def body_position(jd_ut, code, topo=None, node_type="mean"):
    """AC §2.7 per-graha fields from the single calc_ut call (SWIEPH|SPEED|SIDEREAL, + TOPOCTR when `topo` = (lon, lat,
    alt) is given: AC §2.1 set_topo(lon, lat, alt)), under the CURRENT sidereal mode; under the star-anchored modes the
    call of AC §2.2.1 (4) (calc_ut), whose speed is also the motion predicate's (AC §7.1, T §2).

    Returns {lon, lat, speedLon, speedLat, distanceAu, retro}:
    - lon = norm(data[0]); lat = data[1]; speedLon = data[3]; speedLat = data[4]; distanceAu = data[2].
    - Ra: lat and speedLat are exactly +0 (a node is a point of the ecliptic, AC §2.7 / §3.1), whatever the node type.
    - Ke (derived, never queried): lon = norm(lon_Ra + 180), lat = speedLat = +0, speedLon and distanceAu = Rahu's.
    - retro (AC §7.1, §3.2): Su/Mo never; Ra/Ke always (nodes.alwaysRetrograde DEFAULT true); others speedLon < 0.
    """
    if code == "Ke":
        ra = body_position(jd_ut, "Ra", topo, node_type)
        return {"lon": norm(ra["lon"] + 180.0), "lat": 0.0, "speedLon": ra["speedLon"], "speedLat": 0.0,
                "distanceAu": ra["distanceAu"], "retro": True}
    flags = FLAGS_SID
    if topo is not None:
        swe.set_topo(topo[0], topo[1], topo[2])
        flags |= swe.FLG_TOPOCTR
    ipl = _NODE_ID[node_type] if code == "Ra" else _SE_ID[code]
    xx = _calc(jd_ut, ipl, flags)
    lon, speed = norm(xx[0]), xx[3]
    if code == "Ra":
        lat, speed_lat = 0.0, 0.0
    else:
        lat, speed_lat = xx[1], xx[4]
    if code in ("Su", "Mo"):
        retro = False
    elif code == "Ra":
        retro = True
    else:
        retro = speed < 0
    return {"lon": lon, "lat": lat, "speedLon": speed, "speedLat": speed_lat, "distanceAu": xx[2], "retro": retro}


def body(jd_ut, code, topo=None):
    """Sidereal apparent position of one body in the dump's `bodies` shape {lon, lat, speed, retro}
    (ARCHITECTURE "Cross-check canonical dump"; AC §2.7 fields lon, lat, speedLon), under the CURRENT sidereal mode."""
    b = body_position(jd_ut, code, topo)
    return {"lon": b["lon"], "lat": b["lat"], "speed": b["speedLon"], "retro": b["retro"]}


def bodies(jd_ut):
    """All nine grahas, AC §2-§3, §7.1 (dump shape, geocentric, current sidereal mode)."""
    return {p: body(jd_ut, p) for p in PLANETS}


def fixed_star_lon(name, jd_ut):
    """AC §2.5 (Spica table): the sidereal longitude of fixed star `name` under the CURRENT sidereal mode,
    fixstar2_ut(name, t, SEFLG_SWIEPH | SEFLG_SIDEREAL)[0], or under the star-anchored modes AC §2.2.1 (6):
    norm(fixstar2_ut(name, t, SEFLG_SWIEPH | SEFLG_NONUT)[0] − M(t))."""
    check_range(jd_ut)
    if not star_anchored():
        return swe.fixstar2_ut(name, jd_ut, swe.FLG_SWIEPH | swe.FLG_SIDEREAL)[0][0]
    return norm(swe.fixstar2_ut(name, jd_ut, swe.FLG_SWIEPH | swe.FLG_NONUT)[0][0] - _mean_star_ayanamsa(jd_ut))


# ---------------------------------------------------------------------------------------------
# Moon phase — AC §2.8
# ---------------------------------------------------------------------------------------------


def moon_phase(su, mo, frame="geocentric"):
    """AC §2.8 MoonPhase from the chart's own Sun and Moon positions (body_position dicts: lon, lat, distanceAu).

    u(λ, β) = (cos β cos λ, cos β sin λ, sin β); ψ = atan2(|uM × uS|, uM · uS) (MEEUS 48.2, vector form);
    i = atan2(R sin ψ, Δ − R cos ψ) (MEEUS 48.3), R = Sun distance, Δ = Moon distance; k = (1 + cos i) / 2 (MEEUS 48.1).
    elongationDeg = norm(λMo − λSu) from the stored (sidereal) longitudes; waxing = elongationDeg < 180 (half-open:
    exact new moon waxing, exact full moon waning — the śukla/kṛṣṇa split of the tithi)."""
    lm, bm = math.radians(mo["lon"]), math.radians(mo["lat"])
    ls, bs = math.radians(su["lon"]), math.radians(su["lat"])
    um = (math.cos(bm) * math.cos(lm), math.cos(bm) * math.sin(lm), math.sin(bm))
    us = (math.cos(bs) * math.cos(ls), math.cos(bs) * math.sin(ls), math.sin(bs))
    cx = um[1] * us[2] - um[2] * us[1]
    cy = um[2] * us[0] - um[0] * us[2]
    cz = um[0] * us[1] - um[1] * us[0]
    cross = math.sqrt(cx * cx + cy * cy + cz * cz)
    dot = um[0] * us[0] + um[1] * us[1] + um[2] * us[2]
    psi = math.atan2(cross, dot)
    r_sun, d_moon = su["distanceAu"], mo["distanceAu"]
    i = math.atan2(r_sun * math.sin(psi), d_moon - r_sun * math.cos(psi))
    k = (1.0 + math.cos(i)) / 2.0
    elong = norm(mo["lon"] - su["lon"])
    return {"illuminatedFraction": k, "waxing": elong < 180.0, "elongationDeg": elong,
            "phaseAngleDeg": math.degrees(i), "frame": frame}


def chart_bodies(jd_ut, lat, lon, alt=0.0, s=None):
    """AC §2.7/§2.8: the nine BodyPositions under s (sidereal mode applied and left set; topocentric per s), with
    `phase` on the Moon only."""
    s = sky_settings() if s is None else s
    apply_sidereal_mode(s)
    topo = (lon, lat, alt) if s["core.positions.topocentric"] else None
    out = {p: body_position(jd_ut, p, topo, s["core.nodes.type"]) for p in PLANETS}
    out["Mo"]["phase"] = moon_phase(out["Su"], out["Mo"], "topocentric" if topo is not None else "geocentric")
    return out


# ---------------------------------------------------------------------------------------------
# Lagna — AC §5.1
# ---------------------------------------------------------------------------------------------


def houses(jd_ut, lat, lon, hsys):
    """AC §5.1, §5.3: (cusps, asc, mc, armc) of house system `hsys` (bytes) under the CURRENT sidereal mode, sidereal
    except ARMC: houses_ex(jdUt1, lat, lon, hsys, SEFLG_SIDEREAL), or under the star-anchored modes AC §2.2.1 (5): the
    tropical call (flag 0) minus the true ayanāṃśa (1), norm(x − A(t)), for every cusp, the Ascendant and the MC;
    ARMC as returned. `cusps` is None for 'W', whose whole-sign cusps are counted from the Lagna's sign (AC §5.2).

    East longitude positive, north latitude positive."""
    check_range(jd_ut)
    if not star_anchored():
        cusps, ascmc = swe.houses_ex(jd_ut, lat, lon, hsys, swe.FLG_SIDEREAL)
        return (None if hsys == b"W" else list(cusps[:12])), ascmc[0], ascmc[1], ascmc[2]
    cusps, ascmc = swe.houses_ex(jd_ut, lat, lon, hsys, 0)
    a = ayanamsa(jd_ut)
    return ((None if hsys == b"W" else [norm(c - a) for c in cusps[:12]]), norm(ascmc[0] - a), norm(ascmc[1] - a),
            ascmc[2])


def lagna(jd_ut, lat, lon):
    """AC §5.1: sidereal Ascendant = houses_ex(jdUt1, SEFLG_SIDEREAL, lat, lon, 'W').ascmc[0] (AC §2.2.1 (5) under the
    star-anchored modes, `houses`)."""
    return norm(houses(jd_ut, lat, lon, b"W")[1])


def mc(jd_ut, lat, lon):
    """AC §5.1: sidereal MC = ascmc[1] (`houses`)."""
    return norm(houses(jd_ut, lat, lon, b"W")[2])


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
# Sunrise / sunset — AC §6.1, §6.2, §6.4; moonrise / moonset — AC §6.5
# ---------------------------------------------------------------------------------------------


class SunOpts:
    """Sunrise options (AC §6.1, Review log 11). `elevation` (metres) is used only with use_elevation; altitude 0
    otherwise (sunrise.useElevation DEFAULT false)."""

    def __init__(self, definition=DEFAULT_SUNRISE, pressure=DEFAULT_PRESSURE,
                 temperature=DEFAULT_TEMPERATURE, use_elevation=False, elevation=0.0):
        if definition not in SUNRISE_DEFINITIONS:
            raise ValueError("sunrise.definition %r" % (definition,))
        self.definition = definition
        self.pressure = pressure
        self.temperature = temperature
        self.use_elevation = use_elevation
        self.elevation = elevation


def sun_opts(s, elevation=0.0):
    """SunOpts from flat settings s (sky_settings) and the place elevation."""
    return SunOpts(s["core.sunrise.definition"], s["core.sunrise.pressureHPa"], s["core.sunrise.temperatureC"],
                   s["core.sunrise.useElevation"], elevation)


# AC §6.2 "Observer range": the observer's altitude a rise or set search takes, in metres (SE's slow-search range).
OBSERVER_ALT_MIN = -500.0
OBSERVER_ALT_MAX = 25000.0
# AC §6.2.1 constants.
_LAPSE_RATE = 0.0065  # (1), (2): SE_LAPSE_RATE, K/m
_GRID = 2.0 ** -10  # (3), (6): the altitude grid, degrees
_BAND_MARGIN = 0.01  # (5b), (6): degrees
_RATE_HALF = 2.0 ** -13  # (5a): days
_MARCH_MIN_STEP = 2.0 ** -16  # (7c): days
_TWO_HOURS = 1.0 / 12.0  # (7b), (7c): days
_MARCH_SPAN = 2.0  # (7c): days
_RADIUS_KM = {swe.SUN: 696000.0, swe.MOON: 1737.5}  # (4): SE's radii (pla_diam / 2)
_AU_KM = 149597870.7  # (4): SE's au in km
_DEG = math.pi / 180.0

# AC §6.2.1 (3), (5b), (6): the band (L, U) and whether the air has a fold, once per air (a, P, T, dip rule).
_AIR = {}


def _js_number(x):
    """A finite x as JavaScript's String(x) writes it, for the AC §6.2 message (`<a>`): an integral value without
    '.0', any other in its shortest round-trip digits."""
    if math.isfinite(x) and x == int(x) and abs(x) < 1e21:
        return "%d" % x
    return repr(x)


def _observer_altitude(opts):
    """AC §6.2 "Observer range": a = useElevation ? elevation : 0, from -500 m to 25 000 m (both included), else the
    input error INVALID_INPUT, raised before any SE call."""
    a = float(opts.elevation) if opts.use_elevation else 0.0
    if a < OBSERVER_ALT_MIN or a > OBSERVER_ALT_MAX:
        raise EphemerisError("elevation %s m out of range for rise and set (-500 … 25000 m)" % _js_number(a),
                             "INVALID_INPUT")
    return a


def _dip_rule(opts):
    """Review log 11: useElevation, an elevation > 0 and a refracted definition take SE's horizon dip
    (rise_trans_true_hor, horhgt -100)."""
    return opts.use_elevation and opts.elevation > 0 and opts.definition in REFRACTED_DEFINITIONS


def _se_event(jd_start, ipl, rsmi, geopos, opts):
    """AC §6.2 / §6.5 one SE event search from jd_start: rise_trans, or rise_trans_true_hor(..., horhgt = -100) under
    the dip rule, with SE_BIT_FORCE_SLOW_METHOD in rsmi (AC §6.2 "SE's slow search", Port-C ruling C51: SE's slow
    search at every latitude; rise_trans_true_hor reads no such bit). Flag -2 (circumpolar / no event) -> None; flag -1
    raises (pyswisseph raises swe.Error). AC §1.3: the search start and the result must lie inside the usable range
    (the Moshier guard for rise_trans)."""
    check_range(jd_start)
    rsmi |= swe.BIT_FORCE_SLOW_METHOD
    if _dip_rule(opts):
        res, tret = swe.rise_trans_true_hor(jd_start, ipl, rsmi, geopos, opts.pressure, opts.temperature, -100.0,
                                            swe.FLG_SWIEPH)
    else:
        res, tret = swe.rise_trans(jd_start, ipl, rsmi, geopos, opts.pressure, opts.temperature, swe.FLG_SWIEPH)
    if res == -2:
        return None
    if res < 0:
        raise EphemerisError("rise_trans error")
    check_range(tret[0])
    return tret[0]


def _air(a, opts):
    """AC §6.2.1 (1)-(3), (5b), (6) for the air (a, P, T, dip rule): (L, U, fold).

    H = 0, or 0.0001 + D under the dip rule, D = refrac_extended(0, a, P, T, 0.0065, TRUE_TO_APP) dip (1).
    app(h) = refrac_extended(h, a, P', T, 0.0065, TRUE_TO_APP) apparent value, P' = P or SE's estimate when P = 0 (2).
    h_g: from h_0 = H + 1, the first h_k = h_0 - k 2^-10 with app < H, then 50 halvings keeping app >= H at the upper
    end, which is h_g (3), where SE's slow search (every search, C51) puts its events. L and U: the least and the
    greatest of H and h_g (5b). fold: app(L - 0.01 - j 2^-10) >= H for some j >= 1 with that altitude >= -10 (6)."""
    P, T, dip = float(opts.pressure), float(opts.temperature), _dip_rule(opts)
    key = (a, P, T, dip)
    if key in _AIR:
        return _AIR[key]
    H = 0.0001 + swe.refrac_extended(0.0, a, P, T, _LAPSE_RATE, swe.TRUE_TO_APP)[1][3] if dip else 0.0
    P1 = 1013.25 * math.pow(1 - 0.0065 * a / 288, 5.255) if P == 0 else P

    def app(h):
        return swe.refrac_extended(h, a, P1, T, _LAPSE_RATE, swe.TRUE_TO_APP)[0]

    k = 1
    while app(H + 1 - k * _GRID) >= H:
        k += 1
    lo, hi = H + 1 - k * _GRID, H + 1 - (k - 1) * _GRID
    for _ in range(50):
        m = (lo + hi) / 2
        if app(m) >= H:
            hi = m
        else:
            lo = m
    L, U = min(H, hi), max(H, hi)
    fold = False
    j = 1
    while not fold and L - _BAND_MARGIN - j * _GRID >= -10:
        fold = app(L - _BAND_MARGIN - j * _GRID) >= H
        j += 1
    _AIR[key] = (L, U, fold)
    return _AIR[key]


def _true_altitude(t, ipl, geopos, opts):
    """AC §6.2.1 (4): (h, h_ref) at t: the true topocentric altitude of the body's centre, set_topo(pos), calc_ut(t,
    ipl, SWIEPH|EQUATORIAL|TOPOCTR), azalt(t, EQU2HOR, pos, P, T, [ra, dec, dist])[1]; h_ref = h + asin(r / (au_km
    dist)) for the upper limb, h for the disc centre."""
    check_range(t)
    swe.set_topo(geopos[0], geopos[1], geopos[2])
    xx, flag = swe.calc_ut(t, ipl, swe.FLG_SWIEPH | swe.FLG_EQUATORIAL | swe.FLG_TOPOCTR)
    if flag < 0 or (flag & swe.FLG_SWIEPH) == 0:
        raise EphemerisError("Swiss Ephemeris file not used for body %r (flag %d)" % (ipl, flag))
    h = swe.azalt(t, swe.EQU2HOR, geopos, opts.pressure, opts.temperature, (xx[0], xx[1], xx[2]))[1]
    if opts.definition == "upperLimbRefracted":
        return h, h + math.asin(_RADIUS_KM[ipl] / (_AU_KM * xx[2])) / _DEG
    return h, h


def _accepted(t, ipl, rise, geopos, opts, L, U):
    """AC §6.2.1 (5): the centre moves the event's way over [lo, hi] = [max(t - 2^-13, jdUtMin), min(t + 2^-13,
    jdUtMax)], and L - 0.01 <= h_ref(t) <= U + 0.01."""
    h_lo = _true_altitude(max(t - _RATE_HALF, JD_MIN), ipl, geopos, opts)[0]
    h_hi = _true_altitude(min(t + _RATE_HALF, JD_MAX), ipl, geopos, opts)[0]
    if not (h_hi > h_lo if rise else h_hi < h_lo):
        return False
    h_ref = _true_altitude(t, ipl, geopos, opts)[1]
    return L - _BAND_MARGIN <= h_ref <= U + _BAND_MARGIN


def _rise_trans(jd_start, ipl, rsmi, lat, lon, opts):
    """AC §6.2 / §6.5 one event search from s0 = jd_start, geopos = [λ, φ, a] (a of the observer range, checked first).
    `hinduGeometric` takes SE's result unchanged. Every SE search is the slow one (`_se_event`, C51). The refracted
    definitions take AC §6.2.1 rule 7:
    (a) in air without a fold: SE's result from s0 when it is None or passes (5), else the march;
    (b) a rising whose s0 passes (5), in air with a fold: SE's result from s0 when it is not None, lies before s0 + 2 h
        and passes (5), else the march;
    (c) the march, every other search in air with a fold: x_(k+1) = min(x_k + max(2^-16, |h_ref(x_k) - L| / ρ),
        jdUtMax), ρ = 361 |cos φ| + 20 (8); where h_ref crosses L the event's way, SE's search from max(x_(k+1) - 2 h,
        jdUtMin) (a set) or x_k (a rise) gives the event when it is not None, lies after s0 and passes (5); None once
        x_k >= min(s0 + 2, jdUtMax)."""
    geopos = (lon, lat, _observer_altitude(opts))
    check_range(jd_start)
    if opts.definition not in REFRACTED_DEFINITIONS:
        return _se_event(jd_start, ipl, rsmi, geopos, opts)
    rise = bool(rsmi & swe.CALC_RISE)
    L, U, fold = _air(geopos[2], opts)

    def event(t):
        return _accepted(t, ipl, rise, geopos, opts, L, U)

    if not fold:  # (7a)
        r = _se_event(jd_start, ipl, rsmi, geopos, opts)
        if r is None or event(r):
            return r
    elif rise and _accepted(jd_start, ipl, rise, geopos, opts, L, U):  # (7b)
        r = _se_event(jd_start, ipl, rsmi, geopos, opts)
        if r is not None and r < jd_start + _TWO_HOURS and event(r):
            return r
    rho = 361 * abs(math.cos(lat * _DEG)) + 20  # (8)
    end = min(jd_start + _MARCH_SPAN, JD_MAX)
    x = jd_start
    h = _true_altitude(x, ipl, geopos, opts)[1]
    while x < end:  # (7c)
        nx = min(x + max(_MARCH_MIN_STEP, abs(h - L) / rho), JD_MAX)
        hn = _true_altitude(nx, ipl, geopos, opts)[1]
        if (h < L <= hn) if rise else (h >= L > hn):
            r = _se_event(x if rise else max(nx - _TWO_HOURS, JD_MIN), ipl, rsmi, geopos, opts)
            if r is not None and r > jd_start and event(r):
                return r
        x, h = nx, hn
    return None


def _rise_set(jd_start, lat, lon, event, opts):
    """AC §6.2 nextRise / nextSet for the Sun. Returns JD_UT, or None if circumpolar (flag -2)."""
    opts = opts or SunOpts()
    return _rise_trans(jd_start, swe.SUN, event | SUNRISE_DEFINITIONS[opts.definition], lat, lon, opts)


def next_rise(jd_start, lat, lon, opts=None):
    """AC §6.2 nextRise(jdStartUt)."""
    return _rise_set(jd_start, lat, lon, swe.CALC_RISE, opts)


def next_set(jd_start, lat, lon, opts=None):
    """AC §6.2: same as nextRise with SE_CALC_SET."""
    return _rise_set(jd_start, lat, lon, swe.CALC_SET, opts)


def moon_search(jd_start, lat, lon, kind, opts=None):
    """AC §6.5 moonSearch(t, kind): rise_trans(t, SE_MOON, ..., (rise ? CALC_RISE : CALC_SET) | MOON_DEFINITIONS bits
    | SE_BIT_FORCE_SLOW_METHOD, geopos, P, T) — or rise_trans_true_hor per the dip rule. None when SE finds no event
    (flag -2)."""
    opts = opts or SunOpts()
    event = {"rise": swe.CALC_RISE, "set": swe.CALC_SET}[kind]
    return _rise_trans(jd_start, swe.MOON, event | MOON_DEFINITIONS[opts.definition], lat, lon, opts)


def sun_days(lat, lon, opts=None, shift=0):
    """sunwin.SunDays for one place (AC §6.4): memoised canonical sunrises R(n), with nextSet for the sunset."""
    return sunwin.SunDays(lon, lambda t: next_rise(t, lat, lon, opts), lambda t: next_set(t, lat, lon, opts), shift)


def moon_windows(lat, lon, opts=None):
    """sunwin.MoonWindows for one place (AC §6.5)."""
    return sunwin.MoonWindows(lon, lambda t: moon_search(t, lat, lon, "rise", opts),
                              lambda t: moon_search(t, lat, lon, "set", opts))


def sunrise_before(jd_ut, lat, lon, opts=None):
    """AC §6.4.2 sunriseBefore(t) = R(vedicDayIndex(t)), or None (no Vedic day)."""
    return sunwin.sunrise_before(jd_ut, lon, lambda t: next_rise(t, lat, lon, opts))


def sunrise_on_civil_date(year, month, day, lat, lon, opts=None, shift=0):
    """AC §6.4.1 sunriseOnCivilDate (window n only, r >= jd0), LMT date julday(Y, M, D) - k (Review log 10)."""
    return sunwin.sunrise_on_civil_date(swe.julday(year, month, day, 0.0, swe.GREG_CAL) - shift, lon,
                                        lambda t: next_rise(t, lat, lon, opts))


def vedic_day_at(jd_ut, lat, lon, opts=None, shift=0):
    """AC §6.4.3 vedicDayAt(t, geo, settings) (sunwin.SunDays.vedic_day_at)."""
    return sun_days(lat, lon, opts, shift).vedic_day_at(jd_ut)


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
    """Sunrise, sunset and next sunrise bracketing jd_ut (AC §6.4.3 vedicDayAt; JM §9.2 inputs).

    Returns dict {sunrise, sunset, next_sunrise, vara} when the Vedic day of jd_ut has all three events
    (flags.dayParts and flags.night), else None (AC §6.2/§6.4: the quantities needing a missing event are UNDEFINED;
    no silent fallback). Consumers needing the finer flags use vedic_day_at.
    """
    d = vedic_day_at(jd_ut, lat, lon, opts, shift)
    if d["sunrise"] is None or d["sunset"] is None or d["next_sunrise"] is None:
        return None
    return {"sunrise": d["sunrise"], "sunset": d["sunset"], "next_sunrise": d["next_sunrise"], "vara": d["vara"]}


# ---------------------------------------------------------------------------------------------
# Dump helpers — ARCHITECTURE "Cross-check canonical dump"
# ---------------------------------------------------------------------------------------------


def positions(case):
    """Return (ayanamsa, bodies-with-As) for a dump case, under the case's calc settings (VARIANTS): the sidereal mode
    (USER kind applied, AC §2.4.1) is set and LEFT set, so every later core value of the case uses it; bodies are
    topocentric when core.positions.topocentric is on (AC §2.1, set_topo(lon, lat, alt))."""
    s = sky_settings()
    apply_sidereal_mode(s)
    jd = case["jd_ut"]
    topo = (case["lon"], case["lat"], float(case.get("alt", 0.0) or 0.0)) if s["core.positions.topocentric"] else None
    out = {p: body(jd, p, topo) for p in PLANETS}
    out["As"] = {"lon": lagna(jd, case["lat"], case["lon"])}
    return ayanamsa(jd), out
