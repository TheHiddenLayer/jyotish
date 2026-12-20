"""Independent oracle: the transit series (GO4, with the SU2 elongation), the Sun–Moon series (PA1), the inclusive sign
count (GO6 `houseFrom`, DA4 `lordRelation`) and the `series-ext` cross-check section (package IR-SKY, "+O").

Written only from docs/spec/redesign/IR-SKY.md (cited as SKY §x), with existing oracle helpers for the quantities the
spec delegates elsewhere:
- astro.py: norm and signedDiff (AC §1.4), the settings snapshot `sky_settings` (core.ayanamsa.*, core.nodes.type,
  core.positions.topocentric, read from the dump case's calc patch), the sidereal-mode set-up `apply_sidereal_mode`
  (AC §2.4, the USER parameters of §2.4.1 included), the range assertion `check_range` and the usable range
  JD_MIN / JD_MAX (AC §1.3.1: 2378496.548 / 2597641.493), and the Moon phase `moon_phase` (AC §2.8);
- dump_settings.py: the dump case's calc patch;
- synodic.py: `leg_sense`, the `sense` of each elongation series (IR-SU §4.1, SCOPE C3, C29; field owner IR-SU),
  written from docs/spec/redesign/IR-SU.md with SU1's own r and bisection.
The TypeScript sources of the package (src/engine/series.ts, src/engine/dumpExt/series.ts,
src/shared/astro/houseFrom.ts, and src/engine/synodic.ts for `sense`) were NOT read (N-version discipline,
plan-fixes §0.2 rule 2).

Instants are JD UT (float64). Every expression is evaluated as SKY §1 writes it, one IEEE-754 rounding per operation,
so the patches and the sample instants equal the engine's bit for bit (SKY §2.1).

Public entry points:
    settings(overrides)                                          -> flat settings dict (SKY §3.1, §4.1)
    grid(start, end, h)                                          -> [(t0, stepDays, n)]               (SKY §2.1)
    transit_series(bodies, start, end, s, place, elongation)     -> TransitSeries                     (SKY §3)
    sun_moon_series(start, end, s)                               -> SunMoonSeries                     (SKY §4)
    phase_k_rate(su, mo)                                         -> k̇ per day                         (SKY §4.4)
    interpolate(patches, values, rates, t, angle)                -> the interpolated value or None    (SKY §2.4)
    day_range(patches, values, rates, u0, u1, m)                 -> (lo, hi) unwrapped, or None       (SKY §3.9)
    distance_range(lo, hi)                                       -> (least, greatest) |e|             (SKY §3.9)
    house_from(sign, ref_sign), lord_relation(a_sign, b_sign)    -> the inclusive counts              (SKY §5.1)
    series_ext(case)                                             -> the `series-ext` dump object      (SKY §8)
    TOLERANCE(path), VARIANTS                                    -> compare.py / dump.py hooks        (SKY §8.2, §8.3)
"""

import math

import swisseph as swe

import astro
import dump_settings
import synodic

# ---------------------------------------------------------------------------------------------
# SKY §1 conventions
# ---------------------------------------------------------------------------------------------

CANON = ("Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke")  # PLANET_IDS
JD_MIN = astro.JD_MIN  # jdUtMin, the static copy of ephemerisRange() (AC §1.3.1)
JD_MAX = astro.JD_MAX
MAX_WINDOW_DAYS = 120 * 365.25  # SKY §3.1

# SKY §1 P(t, B, s, geo): swe_calc_ut(t, ipl, SEFLG_SWIEPH | SEFLG_SPEED | SEFLG_SIDEREAL [| SEFLG_TOPOCTR]). Under
# TRUE_CITRA, TRUE_REVATI and TRUE_PUSHYA, SKY §1 gives P as AC §2.2.1 (4) (Port-C ruling C1): the call with
# SEFLG_NONUT in place of SEFLG_SIDEREAL, lon = norm(xx[0] − M(t)), speedLon = xx[3] − Ṁ(t). astro.calc_ut forms
# either from these flags.
FLAGS = swe.FLG_SWIEPH | swe.FLG_SPEED | swe.FLG_SIDEREAL
SE_ID = {"Su": swe.SUN, "Mo": swe.MOON, "Ma": swe.MARS, "Me": swe.MERCURY, "Ju": swe.JUPITER, "Ve": swe.VENUS,
         "Sa": swe.SATURN}
NODE_ID = {"mean": swe.MEAN_NODE, "true": swe.TRUE_NODE}  # Rāhu by core.nodes.type (AC §3.1, §3.2)

HALF_SPAN = 0.125  # SKY §3.2: the true node's central difference over t ± 1/8 d

# SKY §3.3 steps (days), and SKY §4.2
GEO_STEP = 1.0
TOPO_STEP = 0.25
TOPO_MOON_STEP = 0.0625
SUN_MOON_STEP = 0.25

# SKY §3.4 declared errors M_B (degrees): (geocentric, topocentric); Ra and Ke by node type, the same in both bases
MAX_ERROR = {"Su": (1e-6, 1e-4), "Mo": (5e-4, 5e-4), "Ma": (2e-3, 5e-4), "Me": (3e-3, 1e-3), "Ju": (6e-3, 2e-3),
             "Ve": (1.5e-3, 5e-4), "Sa": (6e-3, 2e-3)}
NODE_MAX_ERROR = {"mean": 1e-6, "true": 5e-4}

# SKY §4.5
SUN_MOON_MAX_ERROR_DEG = 1e-5
SUN_MOON_MAX_ERROR_PHASE = 1e-6

# SKY §8.1: the dump's windows, [jd_ut, jd_ut + 8.3] and [jd_ut, jd_ut + 2.3] (one float add each)
DUMP_TRANSIT_DAYS = 8.3
DUMP_SUN_MOON_DAYS = 2.3

# ---------------------------------------------------------------------------------------------
# SKY §3.1, §4.1 settings; SKY §8.2 the calc-patch leaves this section implements
# ---------------------------------------------------------------------------------------------

ALWAYS_RETRO_KEY = "core.nodes.alwaysRetrograde"  # changes no value (SKY §3.1); declared so the sweep proves that
CALENDAR_KEY = "panchanga.calendarAyanamsa"
EXTRA_DEFAULTS = {ALWAYS_RETRO_KEY: True, CALENDAR_KEY: "LAHIRI"}  # AC §3.2; panchanga §2.5.7

VARIANTS = {"series-ext": [
    "core.ayanamsa.mode", "core.ayanamsa.userT0JdTt", "core.ayanamsa.userAyanT0Deg", "core.ayanamsa.userAyanT0Kind",
    "core.nodes.type", ALWAYS_RETRO_KEY, "core.positions.topocentric", CALENDAR_KEY,
]}


class SeriesError(Exception):
    """An engine error with an EngineErrorCode (`INVALID_INPUT`, `DATE_OUT_OF_RANGE`, `EPHEMERIS_ERROR`,
    `EPHEMERIS_FILE`)."""

    def __init__(self, code, message):
        Exception.__init__(self, "%s: %s" % (code, message))
        self.code = code


def settings(overrides=None):
    """The flat settings snapshot: astro.sky_settings (core.ayanamsa.*, core.nodes.type, core.positions.topocentric),
    core.nodes.alwaysRetrograde and panchanga.calendarAyanamsa, each read from the current dump case's calc patch, then
    `overrides` ({dotted path: value}; an unknown path raises KeyError). Validated (ValueError)."""
    overrides = dict(overrides or {})
    for k in overrides:
        if k not in astro.SKY_DEFAULTS and k not in EXTRA_DEFAULTS:
            raise KeyError("series oracle: unsupported setting %s" % k)
    s = astro.sky_settings({k: v for k, v in overrides.items() if k in astro.SKY_DEFAULTS})
    for k, d in EXTRA_DEFAULTS.items():
        s[k] = overrides.get(k, dump_settings.value(k, d))
    if not isinstance(s[ALWAYS_RETRO_KEY], bool):
        raise ValueError("invalid %s %r" % (ALWAYS_RETRO_KEY, s[ALWAYS_RETRO_KEY]))
    cal = s[CALENDAR_KEY]
    if cal != "chart" and cal not in astro.AYANAMSA_SE_ID:
        raise ValueError("unknown %s %r" % (CALENDAR_KEY, cal))
    return s


def cal_a(s):
    """SKY §4.1 calA(s): s.panchanga.calendarAyanamsa, with 'chart' resolved to s.core.ayanamsa.mode."""
    return s["core.ayanamsa.mode"] if s[CALENDAR_KEY] == "chart" else s[CALENDAR_KEY]


def cal_settings(s):
    """SKY §4.1 calSettings(s): s with core.positions.topocentric := false and core.ayanamsa.mode := calA(s) (the USER
    parameters are s's own)."""
    c = dict(s)
    c["core.positions.topocentric"] = False
    c["core.ayanamsa.mode"] = cal_a(s)
    return c


# ---------------------------------------------------------------------------------------------
# SKY §1 the chart's position function
# ---------------------------------------------------------------------------------------------


def position(t, ipl, flags):
    """SKY §1 P(t, B): one swe_calc_ut under the sidereal mode (and the observer, with SEFLG_TOPOCTR in `flags`) set by
    the caller, through astro.calc_ut (AC §2.2.1 (4) under TRUE_CITRA, TRUE_REVATI and TRUE_PUSHYA). lon = norm(xx[0]);
    lat = xx[1] (nodes +0); distanceAu = xx[2]; speedLon = xx[3]; speedLat = xx[4] (nodes +0); speedDist = xx[5]
    (AU/day). An SE error (flag < 0) is EPHEMERIS_ERROR; a result without
    SEFLG_SWIEPH (the Moshier fallback, never accepted) is EPHEMERIS_FILE (SKY §1, §3.1; AC §1.3)."""
    astro.check_range(t)
    try:
        xx, ret = astro.calc_ut(t, ipl, flags)
    except swe.Error as e:  # pyswisseph raises where SE returns a negative flag
        raise SeriesError("EPHEMERIS_ERROR", str(e))
    if (ret & swe.FLG_SWIEPH) == 0:
        raise SeriesError("EPHEMERIS_FILE", "calc_ut gave no Swiss Ephemeris result for body %d (flag %d)"
                          % (ipl, ret))
    node = ipl in (swe.MEAN_NODE, swe.TRUE_NODE)
    return {"lon": astro.norm(xx[0]), "lat": 0.0 if node else xx[1], "distanceAu": xx[2], "speedLon": xx[3],
            "speedLat": 0.0 if node else xx[4], "speedDist": xx[5]}


def _apply(s, place):
    """Sets the sidereal mode of s and, when s is topocentric, the observer placeGeo(place) = (lon, lat, elevation ?? 0)
    (AC §2.1, PL-3); returns the calc flags."""
    astro.apply_sidereal_mode(s)
    if not s["core.positions.topocentric"]:
        return FLAGS
    swe.set_topo(place["lon"], place["lat"], float(place.get("alt", 0.0) or 0.0))
    return FLAGS | swe.FLG_TOPOCTR


# ---------------------------------------------------------------------------------------------
# SKY §2 the sampling grid
# ---------------------------------------------------------------------------------------------


def grid(start, end, h):
    """SKY §2.1: the patches (t0, stepDays, n) of the epoch-anchored grid g(k) = k·h over [start, end], in time order:
    a low edge patch only when the first grid point inside the range is after `start`, the uniform patch when it has at
    least two points, a high edge patch only when the last grid point inside the range is before `end`."""
    k0 = math.floor(start / h)
    k1 = math.ceil(end / h)
    a = k0 if k0 * h >= JD_MIN else k0 + 1
    b = k1 if k1 * h <= JD_MAX else k1 - 1
    out = []
    if a * h > start:
        out.append((start, a * h - start, 2))
    if b > a:
        out.append((a * h, h, b - a + 1))
    if b * h < end:
        out.append((b * h, end - b * h, 2))
    return out


def instants(t0, step, n):
    """SKY §2.1: t_j = t0 + j·stepDays (one multiply, then one add), j = 0 … n − 1."""
    return [t0 + j * step for j in range(n)]


def _check_window(start, end):
    """SKY §3.1 window rows (PA1 the same, SKY §4.1)."""
    for name, v in (("startJdUt", start), ("endJdUt", end)):
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
            raise SeriesError("INVALID_INPUT", "%s must be a finite JD UT" % name)
    if start >= end:
        raise SeriesError("INVALID_INPUT", "startJdUt must be before endJdUt")
    if end - start > MAX_WINDOW_DAYS:
        raise SeriesError("INVALID_INPUT", "the window must not exceed 120 years")
    if start < JD_MIN or end > JD_MAX:
        raise SeriesError("DATE_OUT_OF_RANGE", "the window must lie within the ephemeris range")


# ---------------------------------------------------------------------------------------------
# SKY §2.4 the interpolant (the kit's, reimplemented for the tests)
# ---------------------------------------------------------------------------------------------


def wrap180(x):
    """SKY §1: ((((x + 180) rem 360) + 360) rem 360) − 180."""
    return math.fmod(math.fmod(x + 180.0, 360.0) + 360.0, 360.0) - 180.0


def wrap360(x):
    """SKY §1: (((x rem 360) + 360) rem 360)."""
    return math.fmod(math.fmod(x, 360.0) + 360.0, 360.0)


def interpolate(patches, values, rates, t, angle):
    """SKY §2.4: the cubic Hermite value at t of channel `values` with derivative channel `rates`, from the first patch
    (in t0 order) with t0 ≤ t ≤ t0 + (n − 1)·stepDays; None outside every patch (no extrapolation). An angle channel
    unwraps by the nearest difference and returns a value in [0, 360)."""
    for p in patches:
        h, n = p["stepDays"], p["n"]
        if p["t0"] <= t <= p["t0"] + (n - 1) * h:
            break
    else:
        return None
    j = min(math.floor((t - p["t0"]) / h), n - 2)
    ta = p["t0"] + j * h
    s = (t - ta) / h
    y, v = p[values], p[rates]
    ya = y[j]
    yb = ya + wrap180(y[j + 1] - ya) if angle else y[j + 1]
    s2 = s * s
    s3 = s2 * s
    out = ((2 * s3 - 3 * s2 + 1) * ya + (s3 - 2 * s2 + s) * h * v[j] + (-2 * s3 + 3 * s2) * yb
           + (s3 - s2) * h * v[j + 1])
    return wrap360(out) if angle else out


# ---------------------------------------------------------------------------------------------
# SKY §3.9 the day range of an elongation (the consumer's arithmetic, reimplemented for the tests)
# ---------------------------------------------------------------------------------------------


def _unit_roots(a, b, c):
    """The real roots s in (0, 1) of a·s² + b·s + c (SKY §3.9 item 1: when a = 0 the root is −c/b, none when b = 0
    too)."""
    if a == 0.0:
        roots = [] if b == 0.0 else [-c / b]
    else:
        disc = b * b - 4.0 * a * c
        if disc < 0.0:
            roots = []
        else:  # the cancellation-free pair: q = −(b + sign(b)·√disc)/2, roots q/a and c/q
            q = -0.5 * (b + math.copysign(math.sqrt(disc), b))
            roots = [q / a] + ([c / q] if q != 0.0 else [])
    return [s for s in roots if 0.0 < s < 1.0]


def extrema(patches, values, rates):
    """SKY §3.9 item 1: the instants ta + s·h of the interior extrema of every cubic piece [ta, ta + h] of an angle
    channel, s the roots in (0, 1) of H′(s) = A·s² + B·s + C with A = 6(ya − yb) + 3h(va + vb),
    B = 6(yb − ya) − 2h(2va + vb), C = h·va (yb unwrapped from ya, SKY §2.4)."""
    out = []
    for p in patches:
        h, y, v = p["stepDays"], p[values], p[rates]
        for j in range(p["n"] - 1):
            ta = p["t0"] + j * h
            ya = y[j]
            yb = ya + wrap180(y[j + 1] - ya)
            va, vb = v[j], v[j + 1]
            a = 6 * (ya - yb) + 3 * h * (va + vb)
            b = 6 * (yb - ya) - 2 * h * (2 * va + vb)
            out += [ta + s * h for s in _unit_roots(a, b, h * va)]
    return out


def day_range(patches, values, rates, u0, u1, m):
    """SKY §3.9: the range of the interpolant of an angle channel over [u0, u1], widened by the declared error m, as
    (lo, hi) in unwrapped degrees (lo < hi, hi − lo < 360); None when [u0, u1] is not inside the series. The
    candidates, in time order: the value at u0, at every sample instant strictly inside (u0, u1), at every interior
    extremum of a cubic piece strictly inside (u0, u1), and at u1; unwrapped from v₀ = wrap180(e(u0)) by
    vₖ = vₖ₋₁ + wrap180(eₖ − vₖ₋₁)."""
    if interpolate(patches, values, rates, u0, True) is None or interpolate(patches, values, rates, u1, True) is None:
        return None
    inside = [t for p in patches for t in instants(p["t0"], p["stepDays"], p["n"]) if u0 < t < u1]
    inside += [t for t in extrema(patches, values, rates) if u0 < t < u1]
    v = [wrap180(interpolate(patches, values, rates, u0, True))]
    for t in sorted(inside) + [u1]:
        v.append(v[-1] + wrap180(interpolate(patches, values, rates, t, True) - v[-1]))
    return min(v) - m, max(v) + m


def distance_range(lo, hi):
    """SKY §3.9 last paragraph: the range of |e| over the arc [lo, hi] (unwrapped degrees): the least is 0 when the arc
    contains a multiple of 360°, else the smaller of |wrap180(lo)| and |wrap180(hi)|; the greatest is 180 when the arc
    contains an odd multiple of 180°, else the larger of the two."""
    ends = (abs(wrap180(lo)), abs(wrap180(hi)))
    least = 0.0 if math.floor(hi / 360.0) * 360.0 >= lo else min(ends)
    greatest = 180.0 if math.floor((hi - 180.0) / 360.0) * 360.0 + 180.0 >= lo else max(ends)
    return least, greatest


# ---------------------------------------------------------------------------------------------
# SKY §3 GO4 transitSeries (with SU2 elongation)
# ---------------------------------------------------------------------------------------------


def step_of(body, topocentric):
    """SKY §3.3: geocentric 1 d; topocentric 1/16 d for the Moon, 1/4 d for the rest."""
    if not topocentric:
        return GEO_STEP
    return TOPO_MOON_STEP if body == "Mo" else TOPO_STEP


def max_error(body, topocentric, node_type):
    """SKY §3.4 M_B, a constant of (body, basis, node type)."""
    if body in ("Ra", "Ke"):
        return NODE_MAX_ERROR[node_type]
    return MAX_ERROR[body][1 if topocentric else 0]


def _check_bodies(bodies):
    """SKY §3.1 bodies row."""
    if not isinstance(bodies, (list, tuple)) or not 1 <= len(bodies) <= 9:
        raise SeriesError("INVALID_INPUT", "bodies must list 1 to 9 grahas")
    for b in bodies:
        if b not in CANON:
            raise SeriesError("INVALID_INPUT", "bodies: unknown graha %r" % (b,))
    if len(set(bodies)) != len(bodies):
        raise SeriesError("INVALID_INPUT", "bodies must not repeat a graha")


def _sample(t, body, node_type, flags):
    """SKY §3.2: (lon, speed) of one body at a sample instant t: the chart's own values for Su … Sa and the mean node;
    for the true node SE's longitude with the central difference over [max(t − 1/8, jdUtMin), min(t + 1/8, jdUtMax)];
    Ketu from Rāhu's sample, lon = norm(lon_Ra + 180), speed = speed_Ra."""
    if body == "Ke":
        lon, speed = _sample(t, "Ra", node_type, flags)
        return astro.norm(lon + 180.0), speed
    if body != "Ra":
        p = position(t, SE_ID[body], flags)
        return p["lon"], p["speedLon"]
    ipl = NODE_ID[node_type]
    p = position(t, ipl, flags)
    if node_type == "mean":
        return p["lon"], p["speedLon"]
    lo = max(t - HALF_SPAN, JD_MIN)
    hi = min(t + HALF_SPAN, JD_MAX)
    return p["lon"], astro.signed_diff(position(hi, ipl, flags)["lon"], position(lo, ipl, flags)["lon"]) / (hi - lo)


def transit_series(bodies, start, end, s=None, place=None, elongation=False):
    """SKY §3 TransitSeries for `bodies` over [start, end] under the settings snapshot s (settings() when None); the
    observer is `place` ({lat, lon, alt}, the natal place) when s is topocentric. Each elongation series carries its
    `sense` (SKY §3.5; IR-SU §4.1). Raises SeriesError."""
    s = settings() if s is None else s
    _check_window(start, end)
    _check_bodies(bodies)
    topo = s["core.positions.topocentric"]
    node_type = s["core.nodes.type"]
    flags = _apply(s, place)
    series, elong = [], []
    for body in (b for b in CANON if b in bodies):
        patches, epatches = [], []
        for t0, step, n in grid(start, end, step_of(body, topo)):
            lon, speed = [], []
            for t in instants(t0, step, n):
                lam, v = _sample(t, body, node_type, flags)
                lon.append(lam)
                speed.append(v)
            patches.append({"t0": t0, "stepDays": step, "n": n, "lon": lon, "speed": speed})
            if elongation and body != "Su":  # SKY §3.5: e on B's instants, the Sun at the same instants and basis
                e, rate = [], []
                for j, t in enumerate(instants(t0, step, n)):
                    su = position(t, swe.SUN, flags)
                    e.append(astro.signed_diff(lon[j], su["lon"]))
                    rate.append(speed[j] - su["speedLon"])
                epatches.append({"t0": t0, "stepDays": step, "n": n, "e": e, "eRate": rate})
        m = max_error(body, topo, node_type)
        series.append({"body": body, "patches": patches, "maxErrorDeg": m})
        if elongation and body != "Su":
            elong.append({"body": body, "patches": epatches, "maxErrorDeg": m + max_error("Su", topo, node_type)})
    for b in elong:  # SKY §3.5 `sense` (IR-SU §4.1), after every sample, so it never interleaves with their SE state
        b["sense"] = synodic.leg_sense(b["body"], start, end, s)
    return {"start": start, "end": end,
            "basis": {"ayanamsa": s["core.ayanamsa.mode"], "nodes": node_type, "topocentric": topo},
            "series": series, "elongation": elong if elongation else None}


# ---------------------------------------------------------------------------------------------
# SKY §4 PA1 sunMoonSeries
# ---------------------------------------------------------------------------------------------


def _unit(p):
    """SKY §4.4 u = (cos β cos λ, cos β sin λ, sin β) and its time derivative u̇ (per day)."""
    lam, bet = math.radians(p["lon"]), math.radians(p["lat"])
    cl, sl, cb, sb = math.cos(lam), math.sin(lam), math.cos(bet), math.sin(bet)
    lr = p["speedLon"] * math.pi / 180.0
    br = p["speedLat"] * math.pi / 180.0
    u = (cb * cl, cb * sl, sb)
    du = (lr * (-cb * sl) + br * (-sb * cl), lr * (cb * cl) + br * (-sb * sl), br * cb)
    return u, du


def _dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def phase_k_rate(su, mo):
    """SKY §4.4 k̇ (per day) from the Sun and Moon positions (lon, lat, distanceAu, speedLon, speedLat, speedDist):
    k̇ = [R²(D·c − R)·ċ + R²(1 − c²)·Ḋ − R·D·(1 − c²)·Ṙ] / (2ρ³), c = uM·uS, ċ = u̇M·uS + uM·u̇S,
    ρ = √(R² + D² − 2RDc), R and Ṙ the Sun's distance and its rate, D and Ḋ the Moon's."""
    us, dus = _unit(su)
    um, dum = _unit(mo)
    c = _dot(um, us)
    dc = _dot(dum, us) + _dot(um, dus)
    r, d = su["distanceAu"], mo["distanceAu"]
    dr, dd = su["speedDist"], mo["speedDist"]
    rho = math.sqrt(r * r + d * d - 2 * r * d * c)
    return (r * r * (d * c - r) * dc + r * r * (1 - c * c) * dd - r * d * (1 - c * c) * dr) / (2 * rho ** 3)


def sun_moon_series(start, end, s=None):
    """SKY §4 SunMoonSeries over [start, end] on the calendar basis calSettings(s), geocentric, h = 1/4 d (the place is
    not read, SKY §4.1). Raises SeriesError."""
    s = settings() if s is None else s
    _check_window(start, end)
    cs = cal_settings(s)
    flags = _apply(cs, None)
    patches = []
    for t0, step, n in grid(start, end, SUN_MOON_STEP):
        ch = {k: [] for k in ("sunLon", "sunSpeed", "moonLon", "moonSpeed", "elong", "elongRate", "yogaSum",
                              "yogaRate", "phaseK", "phaseKRate")}
        for t in instants(t0, step, n):
            su = position(t, swe.SUN, flags)
            mo = position(t, swe.MOON, flags)
            ch["sunLon"].append(su["lon"])
            ch["sunSpeed"].append(su["speedLon"])
            ch["moonLon"].append(mo["lon"])
            ch["moonSpeed"].append(mo["speedLon"])
            ch["elong"].append(astro.norm(mo["lon"] - su["lon"]))
            ch["elongRate"].append(mo["speedLon"] - su["speedLon"])
            ch["yogaSum"].append(astro.norm(su["lon"] + mo["lon"]))
            ch["yogaRate"].append(su["speedLon"] + mo["speedLon"])
            ch["phaseK"].append(astro.moon_phase(su, mo, "geocentric")["illuminatedFraction"])
            ch["phaseKRate"].append(phase_k_rate(su, mo))
        patch = {"t0": t0, "stepDays": step, "n": n}
        patch.update(ch)
        patches.append(patch)
    return {"start": start, "end": end, "calendarAyanamsa": cs["core.ayanamsa.mode"], "topocentric": False,
            "patches": patches, "maxErrorDeg": SUN_MOON_MAX_ERROR_DEG, "maxErrorPhase": SUN_MOON_MAX_ERROR_PHASE}


# ---------------------------------------------------------------------------------------------
# SKY §5 GO6 houseFrom, DA4 lordRelation
# ---------------------------------------------------------------------------------------------


def _check_sign(name, x):
    """SKY §5.1 domain: a number that is an integer in 0 … 11 (−0 counts as 0); else ValueError (the engine's
    RangeError) with the message `<name> must be a sign index 0..11`."""
    ok = (isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x) and x == math.floor(x)
          and 0 <= x <= 11)
    if not ok:
        raise ValueError("%s must be a sign index 0..11" % name)
    return int(x)


def house_from(sign, ref_sign):
    """SKY §5.1 houseFrom(sign, refSign) = ((((sign − refSign) rem 12) + 12) rem 12) + 1: the house `sign` occupies
    counted from `ref_sign`, the reference counted as 1. The first argument is checked first."""
    a = _check_sign("sign", sign)
    r = _check_sign("refSign", ref_sign)
    return int(math.fmod(math.fmod(a - r, 12) + 12, 12)) + 1


def lord_relation(a_sign, b_sign):
    """SKY §5.1 lordRelation(aSign, bSign) = {bFromA: houseFrom(bSign, aSign), aFromB: houseFrom(aSign, bSign)}."""
    _check_sign("aSign", a_sign)
    _check_sign("bSign", b_sign)
    return {"bFromA": house_from(b_sign, a_sign), "aFromB": house_from(a_sign, b_sign)}


# ---------------------------------------------------------------------------------------------
# SKY §8 the `series-ext` cross-check section
# ---------------------------------------------------------------------------------------------


def _transit_json(tr):
    def patch(p, values, rates, keys):
        return {"t0_jd": p["t0"], "step_days": p["stepDays"], "n": p["n"], keys[0]: p[values], keys[1]: p[rates]}
    return {
        "start_jd": tr["start"], "end_jd": tr["end"],
        "basis": {"ayanamsa": tr["basis"]["ayanamsa"], "nodes": tr["basis"]["nodes"],
                  "topocentric": tr["basis"]["topocentric"]},
        "series": [{"body": b["body"], "max_error_deg": b["maxErrorDeg"],
                    "patches": [patch(p, "lon", "speed", ("lon", "speed")) for p in b["patches"]]}
                   for b in tr["series"]],
        "elongation": [{"body": b["body"], "max_error_deg": b["maxErrorDeg"],
                        "patches": [patch(p, "e", "eRate", ("e", "e_rate")) for p in b["patches"]],
                        "sense": _sense_json(b["sense"])}
                       for b in tr["elongation"]],
    }


def _sense_json(sense):
    """IR-SU §8.4: the `sense` leaf, null or {at_start, turns: [{t_jd, sense}]}."""
    if sense is None:
        return None
    return {"at_start": sense["atStart"], "turns": [{"t_jd": t["jdUt"], "sense": t["sense"]} for t in sense["turns"]]}


SUN_MOON_KEYS = (("sun_lon", "sunLon"), ("sun_speed", "sunSpeed"), ("moon_lon", "moonLon"), ("moon_speed", "moonSpeed"),
                 ("elong", "elong"), ("elong_rate", "elongRate"), ("yoga_sum", "yogaSum"), ("yoga_rate", "yogaRate"),
                 ("phase_k", "phaseK"), ("phase_k_rate", "phaseKRate"))


def _sun_moon_json(sm):
    patches = []
    for p in sm["patches"]:
        out = {"t0_jd": p["t0"], "step_days": p["stepDays"], "n": p["n"]}
        out.update((snake, p[camel]) for snake, camel in SUN_MOON_KEYS)
        patches.append(out)
    return {"start_jd": sm["start"], "end_jd": sm["end"], "calendar_ayanamsa": sm["calendarAyanamsa"],
            "topocentric": sm["topocentric"], "max_error_deg": sm["maxErrorDeg"],
            "max_error_phase": sm["maxErrorPhase"], "patches": patches}


def series_ext(case):
    """ARCHITECTURE "Extension registry" entry for `series-ext` (SKY §8.1) under the defaults with the case's calc patch
    (dump.py has already nulled the section for any leaf outside VARIANTS) and its fixed ΔT: transitSeries of all nine
    over [jd_ut, jd_ut + 8.3] with elongation, at the case place; sunMoonSeries over [jd_ut, jd_ut + 2.3]. None when
    either request errors (DATE_OUT_OF_RANGE near the range ends)."""
    s = settings()
    jd = case["jd_ut"]
    place = {"lat": case["lat"], "lon": case["lon"], "alt": case.get("alt", 0.0)}
    try:
        tr = transit_series(list(CANON), jd, jd + DUMP_TRANSIT_DAYS, s, place, elongation=True)
        sm = sun_moon_series(jd, jd + DUMP_SUN_MOON_DAYS, s)
    except SeriesError:
        return None
    finally:
        astro.init()
    return {"transit": _transit_json(tr), "sun_moon": _sun_moon_json(sm)}


ANGLE_LEAVES = ("lon", "e", "sun_lon", "moon_lon", "elong", "yoga_sum")
RATE_LEAVES = ("speed", "e_rate", "sun_speed", "moon_speed", "elong_rate", "yoga_rate")


def TOLERANCE(path):
    """SKY §8.3 / compare.py hook, by the last key name of the path (a list element's path ends in its index, an int
    when compared and a digit string in compare.print_stats): the angle lists 1e-6° circular; the rate lists 1e-6 °/d;
    a turn's `t_jd` 1e-5 d (IR-SU §8.4: both sides bisect the same brackets, as `synodic-ext`'s `_jd` keys);
    everything else that is a float (phase_k, phase_k_rate, start_jd, end_jd, t0_jd, step_days, max_error_deg,
    max_error_phase) 1e-9. Ints, bools, strings (`at_start`, `sense`) and list lengths are compared exactly by
    compare.py."""
    name = next((p for p in reversed(path) if isinstance(p, str) and not p.isdigit()), "")
    if name in ANGLE_LEAVES:
        return 1e-6, True
    if name in RATE_LEAVES:
        return 1e-6, False
    if name == "t_jd":
        return 1e-5, False
    return 1e-9, False
