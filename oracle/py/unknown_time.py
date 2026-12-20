"""Independent oracle: unknown birth time (plan E15; docs/spec/unknown-time.md, rules UT-1 … UT-13).

Written only from the spec text (cited "UT-n" and "UT §x") and the external vectors in
test/fixtures/external/E15.json, on top of the existing oracle helpers (astro, sunwin, panchanga, panchanga_ext,
dashas, vargas, dignity, functional, timeinput, strength). The TypeScript sources and diff of the package were not read
(N-version discipline, plan-final §2 rule 2). Ambiguities met while writing it are listed in AMBIGUITIES below.

What is here:
- Clock operators (UT-2) on an effective offset function `off(u_ms) -> minutes east of UTC`. The oracle does no zone
  lookup (ARCHITECTURE "Cross-check canonical dump"): the caller passes the function (the tests build it from the
  system tz database, the dump section uses the case's fixed offset). `resolve_wall` is astro-core §4.2's
  resolveOffsets on that function, `first_instant_at_or_after` and `last_exit_of` are UT-2's operators.
- `civil_window` (UT-3), `working_moment` (UT-4.1), `time_unknown_warning` (UT-9) and `resolve_unknown` (UT-1 … UT-4,
  UT-9 for one input).
- `ChartSky`: the chart longitude function λ_P(t) of UT §0.2 (chart ayanamsa, node type, topocentric per settings).
- `transition_after` (panchanga §9.1 with an explicit STEP), `segments` (UT-5), `dasha_candidates` (UT-6), each
  candidate with its `sensitivity_range` (UT-6.5).
- `graha_arc`, `touched_values` and `day_walk` (UT-7.1), `indeterminate` (UT-7.2, conditional and always-flagged keys).
- `ayanamsa_range` (UT-8.1): the least and the greatest of the chart's displayed ayanāṃśa over the window.
- `unknown_ext` (UT-12), `VARIANTS` (dump_settings.calc leaves it implements).
"""

import bisect
import math

import swisseph as swe

import astro
import avastha as av
import dashas as ds
import dignity as dg
import dump_settings
import functional as fn
import jaimini as jm
import panchanga as p
import panchanga_ext as px
import points as pts
import strength as st
import timeinput as ti
import vargas as vg
import yogas as yg

# ------------------------------------------------------------------------------------------------- constants

PLANET_IDS = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]  # UT-7.2 "P ranges over PLANET_IDS"
SEVEN = PLANET_IDS[:7]
COMBUST = ["Mo", "Ma", "Me", "Ju", "Ve", "Sa"]  # astro-core §7.2: the Sun, Rahu and Ketu are never combust
UPAGRAHAS = ["Dh", "Vy", "Pv", "IC", "UK"]  # UT-7.1(a), jaimini-misc §9.1 chain
UPAGRAHA_SLOPE = {"Dh": 1, "Vy": -1, "Pv": -1, "IC": 1, "UK": 1}  # UT-7.1(a): slopes +1 (Dh, IC, UK), -1 (Vy, Pv)
UPAGRAHA_NAMES = {"Dh": "dhuma", "Vy": "vyatipata", "Pv": "parivesha", "IC": "indrachapa", "UK": "upaketu"}
# the six time-based upagrahas (jaimini-misc §9.2-§9.3) and their varga point ids
TIME_UPAGRAHA_IDS = {"gulika": "Gk", "mandi": "Md", "kaala": "Kl", "mrityu": "Mr", "ardhaprahara": "Ap",
                     "yamaghantaka": "Yg"}

ANCHORS = ("localNoon", "sunrise")  # UT §0.3, D14: localNoon (default) or sunrise
DEFAULT_ANCHOR = "localNoon"
NOON_KINDS = ("single", "firstOfTwo", "afterGap")  # UT-2, UT-11 NoonResolution
FALLBACKS = ("noSunrise", "sunriseOutsideDay")  # UT-4.1, UT-11 UnknownTimeFallback

TIME_UNKNOWN = "TIME_UNKNOWN"  # UT-9
TIME_UNKNOWN_SOURCE = "unknown-time §9"
INVALID_INPUT = ti.INVALID_INPUT
INTERNAL = ti.INTERNAL
TimeError = ti.TimeError

MS_PER_DAY = 86400000
MS_PER_HOUR = 3600000
JD_UNIX_EPOCH = 2440587.5
STEP = 0.25  # panchanga §9.1: STEP of the Moon, elongation and yoga functions (days)

# UT-7.1(a): 25 samples t_j = U0 + j (U1 - U0) / 24, station bisection with 40 halvings
SAMPLES = 24
STATION_HALVINGS = 40

# astro-core §7.1 stationary label: meanSpeed (geocentric mean, deg/day)
MEAN_SPEED = {"Me": 0.9856, "Ve": 0.9856, "Ma": 0.5240, "Ju": 0.0831, "Sa": 0.0335}
# UT-7.2 bodies.<P>.motion guard (fix round 2): from this stationaryFraction on, Ma, Me and Ve also flag when a sample's
# |v| lies within accel (deg/d^2) x step of the threshold. The table's values, as written.
MOTION_GUARD_FRACTION = 0.49
MOTION_GUARD_ACCEL = {"Ma": 0.04, "Me": 0.4, "Ve": 0.1}

# vargas §2.1 D30 boundaries in a sign (UT-7.1(b) table): odd signs 0, 5, 10, 18, 25; even signs 0, 5, 12, 20, 25
D30_ODD = (0, 5, 10, 18, 25)
D30_EVEN = (0, 5, 12, 20, 25)
BALADI_STARTS = (0, 6, 12, 18, 24)  # jaimini-misc §11.1, UT-7.1(b) "30 s + 6 k"
BALADI = ["Bala", "Kumara", "Yuva", "Vriddha", "Mrita"]  # jaimini-misc §11.1 (odd-sign order)

# UT-7.1(b) "D1 partition of a graha P": the jaimini-misc §2.2 degree breaks inside one sign (sign -> breaks).
# `bphsSplit` marks the breaks that exist only under jaimini.dignity.exaltationScope = bphsSplit.
D1_BREAKS = {
    "Su": {4: [(20, False)]},
    "Mo": {1: [(3, True)]},
    "Ma": {0: [(12, False)]},
    "Me": {5: [(15, True), (20, False)]},
    "Ju": {8: [(10, False)]},
    "Ve": {6: [(15, False)]},
    "Sa": {10: [(20, False)]},
}

# UT-7.2 always-flagged keys (a full chart: every seam present). The six time-based upagrahas' records are decided at
# the closed day-walk points (time_upagraha_keys; Wave 2A residue, ruling W14).
# arudhas, ashtakavarga and argala are decided by the state walk (state_keys; Wave 2A residue, ruling W14).
ALWAYS_TOP = ["lagna", "houses", "specialLagnas", "strength",
              "dashas.vimshottari", "dashas.yogini", "dashas.ashtottari", "dashas.chara",
              "functional", "yogas", "kuja", "points"]
SPECIAL_POINTS = ["HL", "GL", "BL", "SL", "PP", "Gk", "Md", "Kl", "Mr", "Ap", "Yg"]  # UT-7.2 vargas.<K>.<X>
# the points whose varga sign and "same as D1" keys are always flagged: each crosses every sign within the day
SWEEPING_POINTS = ["As", "HL", "GL", "BL", "SL", "PP"]

# ------------------------------------------------------------------------------------------------- settings

DEFAULTS = {
    "core.time.unknownAnchor": DEFAULT_ANCHOR,  # UT §0.3 (D14)
    "core.time.jdConversion": "utcToJd",  # astro-core §4.1
    "core.ayanamsa.display": "true",  # astro-core §2.2, §10: true or mean, the value UT-8.1 reads
    "core.time.lmtPolicy": "birthplaceLongitude",  # astro-core §10 table
    "core.nodes.alwaysRetrograde": True,  # astro-core §3.2
    "core.motion.stationaryFraction": 0.05,  # astro-core §7.1
    "dasha.dasha.yearLength": ds.DEFAULT_YEAR_LENGTH,  # dashas §0.3 / §1.2
    "dasha.dasha.customYearDays": ds.DEFAULT_CUSTOM_YEAR_DAYS,
    "dasha.dasha.balanceMethod": "longitude",  # dashas §1.3
    "dasha.vimshottari.seed": "moon",  # dashas §2.6
    "dasha.vimshottari.startStar": 1,
    "dasha.ashtottari.nakshatraScheme": "arc27",  # dashas §4.2
    "jaimini.karaka.scheme": "eight",  # jaimini-misc §6.1
    "jaimini.karaka.tiePrecision": "full",
}
DEFAULTS.update(astro.SKY_DEFAULTS)
DEFAULTS.update({k: v for k, v in p.DEFAULTS.items() if k not in DEFAULTS})
DEFAULTS.update({k: v for k, v in dg.GRAHA_DEFAULTS.items() if k not in DEFAULTS})
DEFAULTS.update({k: v for k, v in fn.DEFAULTS.items() if k not in DEFAULTS})
# astro-core §7.2 per-graha combustion orbs (core.combustion.orbs.<P>.direct / .retrograde), read through avastha's
# settings path, the oracle module that implements them (dignity.combustion keeps its fixed table): UT-7.2 test (c)
# dignity.combustion.<P>.orb compares the two (Wave 2A close).
COMBUSTION_ORB_KEYS = [k for k in av.DEFAULTS if k.startswith("core.combustion.orbs.")]
DEFAULTS.update({k: av.DEFAULTS[k] for k in COMBUSTION_ORB_KEYS})
# jaimini-misc §11.3.1 Dīptādi scheme (UT-7.2 avasthas.deeptadi.<P>, Wave 2A close), validated through avastha's path
DEFAULTS["jaimini.avastha.deeptadiScheme"] = av.DEFAULTS["jaimini.avastha.deeptadiScheme"]
# strength §B3.2 the Moon's own Pakṣa value (UT-7.2 `strength.moonPakshaBenefic`, the strength keys paragraph); not a
# VARIANTS leaf (no strength leaf is), so a dump case patching it nulls the section
DEFAULTS["strength.shadbala.paksha.moonMode"] = st.DEFAULT_SETTINGS["strength.shadbala.paksha.moonMode"]

_ENUMS = {
    "core.time.unknownAnchor": ANCHORS,
    "core.time.jdConversion": ("utcToJd", "julday"),
    "core.ayanamsa.display": ("true", "mean"),
    "core.time.lmtPolicy": ("birthplaceLongitude", "zoneLmt"),
    "dasha.dasha.yearLength": tuple(ds.YEAR_LENGTHS),
    "dasha.dasha.balanceMethod": ("longitude", "time"),
    "dasha.vimshottari.seed": ("moon", "lagna"),
    "dasha.vimshottari.startStar": (1, 4, 5, 8),
    "dasha.ashtottari.nakshatraScheme": ("arc27", "bphs28Abhijit"),
    "jaimini.karaka.scheme": ("eight", "sevenNoPitri", "sevenMatruPutraSame"),
    "jaimini.karaka.tiePrecision": ("full", "arcsecond"),
    "strength.shadbala.paksha.moonMode": st.MOON_MODES,
}

# Calc-patch leaves `unknown_ext` implements (py/dump_settings.py). Not declared, so a case patching them nulls the
# section: core.ayanamsa.mode (implemented through astro.sky_settings, but the frozen test_dump_registry example leaf;
# see astro.PENDING_LEAVES) and every varga method key (vargas.py implements the default methods only).
# core.ayanamsa.display is read by `ayanamsa_range` alone (UT-8.1): it never changes a position (astro-core §2.2).
# dasha.dasha.balanceMethod is declared, but `time` needs the ingress and egress of the CHART Moon, which the dashas
# helpers compute on the geocentric Lahiri Moon (AMBIGUITIES 6): that equals the chart Moon only with topocentric off
# (the chart ayanamsa is always the default Lahiri here, core.ayanamsa.mode being undeclared), so `unknown_ext` nulls
# the section for `time` together with core.positions.topocentric = true.
VARIANTS = {"unknown-ext": [
    "core.time.unknownAnchor", "dasha.dasha.balanceMethod", "core.ayanamsa.display",
    "core.ayanamsa.userT0JdTt", "core.ayanamsa.userAyanT0Deg", "core.ayanamsa.userAyanT0Kind",
    "core.positions.topocentric", "core.nodes.type", "core.nodes.alwaysRetrograde", "core.motion.stationaryFraction",
    "core.sunrise.definition", "core.sunrise.pressureHPa", "core.sunrise.temperatureC", "core.sunrise.useElevation",
    "panchanga.calendarAyanamsa",
    "dasha.dasha.yearLength", "dasha.dasha.customYearDays",
    "dasha.vimshottari.seed", "dasha.vimshottari.startStar", "dasha.ashtottari.nakshatraScheme",
    "core.combustion.useRetrogradeOrbs",
] + COMBUSTION_ORB_KEYS}


def settings(overrides=None):
    """Flat settings: DEFAULTS, then the current dump case's calc patch (dump_settings.value), then `overrides`
    ({dotted path: value}; unknown paths raise KeyError). Validated for the keys this module reads itself."""
    s = {k: dump_settings.value(k, v) for k, v in DEFAULTS.items()}
    for k, v in (overrides or {}).items():
        if k not in DEFAULTS:
            raise KeyError("unknown_time oracle: unsupported setting %s" % k)
        s[k] = v
    for k, allowed in _ENUMS.items():
        if s[k] not in allowed or isinstance(s[k], bool):
            raise ValueError("unknown_time oracle: %s = %r is not one of %r" % (k, s[k], allowed))
    for k in ("core.nodes.alwaysRetrograde",):
        if not isinstance(s[k], bool):
            raise ValueError("unknown_time oracle: %s must be a boolean" % k)
    astro.sky_settings({k: s[k] for k in astro.SKY_DEFAULTS})  # validates the sky leaves
    p.settings({k: s[k] for k in p.DEFAULTS})  # validates the panchanga leaves
    combustion_part(s)  # validates the combustion leaves
    return s


def sky_part(s):
    return {k: s[k] for k in astro.SKY_DEFAULTS}


def panchanga_part(s):
    return p.settings({k: s[k] for k in p.DEFAULTS})


def graha_part(s):
    return dg.graha_settings({k: s[k] for k in dg.GRAHA_DEFAULTS})


def combustion_part(s):
    """astro-core §7.2 combustion leaves (useRetrogradeOrbs, saturnOrb, the per-graha orbs) through avastha's settings
    path, which validates them (each orb a number in [0, 30])."""
    return av.settings({k: s[k] for k in av.DEFAULTS if k.startswith("core.combustion.")})


def functional_part(s):
    return fn.settings({k: s[k] for k in fn.DEFAULTS})


def dasha_part(s):
    """dashas.settings_with keys (the oracle's dashas §0.3 names) from the calc paths."""
    return ds.settings_with({
        "dasha.yearLength": s["dasha.dasha.yearLength"],
        "dasha.customYearDays": s["dasha.dasha.customYearDays"],
        "dasha.balanceMethod": s["dasha.dasha.balanceMethod"],
        "vimshottari.seed": s["dasha.vimshottari.seed"],
        "vimshottari.startStar": s["dasha.vimshottari.startStar"],
        "ashtottari.nakshatraScheme": s["dasha.ashtottari.nakshatraScheme"],
    })


# ------------------------------------------------------------------------------------------------- small math


def norm360(x):
    """astro-core §1.4 norm: [0, 360) with the r >= 360 guard."""
    return p.norm(x)


def wrap180(x):
    """panchanga §9.1 wrap180, in [-180, 180)."""
    return p.wrap180(x)


def _sign(x):
    return (x > 0) - (x < 0)


def transition_after(f, target, t0, step=STEP):
    """panchanga §9.1 transitionAfter(f, target, t0): the first t > t0 with f(t) = target (mod 360), refined by
    bisection to 10 ms; returns the first instant at which the new element holds. STEP 0.25 d for the Moon, the
    elongation and the yoga sum (the only functions used here)."""
    def g(t):
        return wrap180(f(t) - target)
    a = t0
    ga = g(a)
    if ga == 0:
        a = t0 + 1e-9
        ga = g(a)
    for _ in range(200):
        b = a + step
        gb = g(b)
        if ga < 0 and gb >= 0:
            while (b - a) * 86400 > 0.01:
                m = (a + b) / 2
                if g(m) < 0:
                    a = m
                else:
                    b = m
            return b
        a, ga = b, gb
    raise p.NoBracket("transitionAfter: no bracket")


# ------------------------------------------------------------------------------------------------- clock (UT-2)


def wall_ms(y, m, d, h=0, mi=0, sec=0):
    """Date.UTC(Y, M-1, D, h, mi, s): a wall clock reading as if it were UTC, in ms (proleptic Gregorian)."""
    days = int(round(swe.julday(y, m, d, 0.0, swe.GREG_CAL) - JD_UNIX_EPOCH))
    return days * MS_PER_DAY + h * MS_PER_HOUR + mi * 60000 + sec * 1000


def date_of_days(days):
    """(Y, M, D) of a whole day count since 1970-01-01 (proleptic Gregorian)."""
    y, m, d, _h = swe.revjul(days + JD_UNIX_EPOCH, swe.GREG_CAL)
    return int(y), int(m), int(d)


def next_date(ymd):
    days = int(round(swe.julday(ymd[0], ymd[1], ymd[2], 0.0, swe.GREG_CAL) - JD_UNIX_EPOCH))
    return date_of_days(days + 1)


def resolve_wall(wall, off):
    """astro-core §4.2 resolveOffsets on the effective offset function `off` (§4.4 Review log 9), with
    ambiguityResolution 'ask' (UT-2: R(X)). Returns {status, candidates: [(offsetMinutes, utcMs)] earlier instant first,
    gap}. A nonexistent reading carries gap = {wallBefore, wallAfter, transitionMs, offsetBefore, offsetAfter}."""
    cands = {off(wall + k * MS_PER_HOUR) for k in range(-36, 37)}
    sols = sorted((o for o in cands if off(wall - o * 60000) == o), reverse=True)  # descending = earlier first
    if len(sols) == 1:
        return {"status": "ok", "candidates": [(sols[0], wall - sols[0] * 60000)], "gap": None}
    if len(sols) >= 2:
        return {"status": "ambiguous", "candidates": [(o, wall - o * 60000) for o in sols], "gap": None}
    return {"status": "nonexistent", "candidates": [], "gap": gap_info(wall, off, cands)}


def gap_info(wall, off, cands):
    """astro-core §4.3: the transition T of a gap (the first integer ms at which the clock's offset is no longer the
    offset before the gap) and the clock readings on both sides of it."""
    u_early = wall - max(cands) * 60000
    u_late = wall - min(cands) * 60000
    before, after = off(u_early), off(u_late)
    lo, hi = int(math.floor(u_early)), int(math.ceil(u_late))
    if off(lo) != before or off(hi) == before:
        raise TimeError(INTERNAL, "gap without a transition between the two interpretations")
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if off(mid) != before:
            hi = mid
        else:
            lo = mid
    T = hi
    return {"wallBefore": T + before * 60000, "wallAfter": T + after * 60000, "transitionMs": T,
            "offsetBefore": before, "offsetAfter": after}


def first_instant_at_or_after(wall, off):
    """UT-2 firstInstantAtOrAfter(X) -> (utcMs, offsetMinutes, kind, R(X), Y). `Y` is R(B) for afterGap (with
    Y["reading"] = B, the reading used), else None.

    afterGap: B = gap.wallAfter, the reading at the transition truncated to the whole second (astro-core §4.2). When the
    new offset is not a whole number of seconds (a birthplace mean time, LM-4), that reading lies a fraction of a
    second before the transition, in the same gap, and B is one second later (UT-2 "The one-second step")."""
    r = resolve_wall(wall, off)
    if r["status"] == "ok":
        o, u = r["candidates"][0]
        return u, o, "single", r, None
    if r["status"] == "ambiguous":
        o, u = r["candidates"][0]
        return u, o, "firstOfTwo", r, None
    B = (int(math.floor(r["gap"]["wallAfter"])) // 1000) * 1000
    y = resolve_wall(B, off)
    if y["status"] == "nonexistent":
        if y["gap"]["transitionMs"] != r["gap"]["transitionMs"]:
            raise TimeError(INTERNAL, "the first reading after a gap lies in another gap")
        B += 1000
        y = resolve_wall(B, off)
        if y["status"] == "nonexistent":
            raise TimeError(INTERNAL, "the reading one second after a gap is itself skipped")
    y = dict(y, reading=B)
    o, u = y["candidates"][0]
    return u, o, "afterGap", r, y


def last_exit_of(wall, off):
    """UT-2 lastExitOf(X), X = D+1 00:00:00: the end of the last stretch of instants at which the clock reads date D
    (utcMs)."""
    r = resolve_wall(wall, off)
    if r["status"] == "ok":
        return r["candidates"][0][1]
    if r["status"] == "nonexistent":
        return first_instant_at_or_after(wall, off)[0]
    c1, c2 = r["candidates"][0], r["candidates"][-1]
    u2 = int(math.floor(c2[1] + 0.5))  # Date.parse(c2.utcIso): the instant rounded to the ms
    return c2[1] if off(u2 - 1) == c2[0] else c1[1]


def ms_to_jd(ms, conversion="utcToJd"):
    """astro-core §4.1 steps 2-3: the clock path from a UTC instant (ms) to JD UT1."""
    if conversion == "julday":
        return JD_UNIX_EPOCH + ms / MS_PER_DAY
    return ti.clock_jd_ut(ms)


def date_str(ymd):
    return "%04d-%02d-%02d" % tuple(ymd)


def hms_of_ms(ms):
    """HH:MM:SS of a wall reading in ms (seconds truncated)."""
    f = ti.utc_fields((int(math.floor(ms)) // 1000) * 1000)
    return "%02d:%02d:%02d" % (f[3], f[4], f[5])


def jump_readings(before_ms, after_ms):
    """UT-9 sentence 3 <A>, <B>: the clock readings on both sides of the transition (gap.wallBefore, gap.wallAfter),
    seconds truncated. 'HH:MM:SS' when the two have the same date; when the jump changed the date (a date-line change,
    which moves the clock by a whole day) each is 'HH:MM:SS on YYYY-MM-DD', the format of <r> and <s>."""
    fa = ti.utc_fields((int(math.floor(before_ms)) // 1000) * 1000)
    fb = ti.utc_fields((int(math.floor(after_ms)) // 1000) * 1000)
    dated = fa[:3] != fb[:3]

    def text(f):
        return "%02d:%02d:%02d" % (f[3], f[4], f[5]) + (" on %04d-%02d-%02d" % (f[0], f[1], f[2]) if dated else "")
    return text(fa), text(fb)


def check_date(ymd):
    """UT-1: D must be a real Gregorian date within CIVIL_DATE_MIN … CIVIL_DATE_MAX (astro-core §1.3)."""
    y, m, d = ymd
    if not (1 <= m <= 12 and 1 <= d <= ds.days_in_month(y, m)):
        raise TimeError(INVALID_INPUT, "%s is not a valid Gregorian date" % date_str(ymd))
    if not (ti.CIVIL_DATE_MIN <= tuple(ymd) <= ti.CIVIL_DATE_MAX):
        raise TimeError(ti.DATE_OUT_OF_RANGE, "date %s outside %s … %s" % (
            date_str(ymd), date_str(ti.CIVIL_DATE_MIN), date_str(ti.CIVIL_DATE_MAX)))


# ------------------------------------------------------------------------------------------------- window (UT-3)


def civil_window(ymd, off):
    """UT-3: U0 = firstInstantAtOrAfter(D 00:00:00), U1 = lastExitOf(D+1 00:00:00), refused when U1 <= U0.
    Returns {u0_ms, u1_ms, w0_ms, w1_ms, startKind}; the range check of astro-core §1.3 applies to D only (UT-2).
    w0_ms, w1_ms: the ends UT-9 measures windowSeconds between (changed 2026-12-08): u0 and u1, except that an end in
    a gap is the gap's transition T (its first integer ms on the new offset): w0 when D 00:00:00 is afterGap, w1 when
    D+1 00:00:00 is skipped. B, the first whole-second reading after a jump to a fractional reading, lies up to 1 s
    after T (UT-2 "The one-second step"); measured from B, the eve of a per-birthplace From lasted 86 401 s."""
    u0, _o, kind, r0, _y = first_instant_at_or_after(wall_ms(*ymd), off)
    x1 = wall_ms(*next_date(ymd))
    u1 = last_exit_of(x1, off)
    if u1 <= u0:
        raise TimeError(INVALID_INPUT, "The date %s did not occur at this place: the clocks skipped it"
                        % date_str(ymd))
    r1 = resolve_wall(x1, off)
    w0 = r0["gap"]["transitionMs"] if kind == "afterGap" else u0
    w1 = r1["gap"]["transitionMs"] if r1["status"] == "nonexistent" else u1
    return {"u0_ms": u0, "u1_ms": u1, "w0_ms": w0, "w1_ms": w1, "startKind": kind}


def window_seconds(w0_ms, w1_ms):
    """UT-9: windowSeconds = floor((w1 - w0)/1000 + 0.5), w0 and w1 the window's measured ends on the clock's own
    timeline (POSIX UTC ms, reading - offset; civil_window): every UTC day has 86 400 s there, so a UTC leap second is
    not counted (UT-3 "Length")."""
    return int(math.floor((w1_ms - w0_ms) / 1000.0 + 0.5))


def date_line_shift_minutes(c, lon):
    """astro-core §6.2 Review log 10: k = round((c - 4 lon) / 1440), Math.round = floor(x + 0.5)."""
    return int(math.floor((c - 4.0 * lon) / 1440.0 + 0.5))


# ------------------------------------------------------------------------------------------ working moment (UT-4)


def wall_reading_text(utc_ms, off):
    """'YYYY-MM-DD HH:MM:SS' of the clock `off` at the UTC instant utc_ms (integer ms): the astro-core IK-8 echo rule,
    w = floor(utc_ms + off*60000 + 0.5) ms, seconds truncated."""
    w = int(math.floor(utc_ms + off(utc_ms) * 60000 + 0.5))
    f = ti.utc_fields((w // 1000) * 1000)
    return "%04d-%02d-%02d %02d:%02d:%02d" % tuple(f[:6])


def no_noon_message(ymd, r, off):
    """UT-4.1: the refusal of a date the clock left before its noon. J is the transition of the gap over D 12:00 (its
    first ms on the new offset); <A> and <B> are the readings at J - 1 ms and at J (as astro-core IK-7 step 7)."""
    if r["status"] != "nonexistent" or r["gap"] is None:
        raise TimeError(INTERNAL, "the noon of %s lies outside its window but in no gap" % date_str(ymd))
    J = r["gap"]["transitionMs"]
    return ("The date %s did not reach noon at this place: the clocks went from %s straight to %s, so it has no "
            "working moment for an unknown birth time" % (date_str(ymd), wall_reading_text(J - 1, off),
                                                          wall_reading_text(J, off)))


def working_moment(ymd, place, off, s, U0, U1, conversion="utcToJd", civil_noon_offset=None):
    """UT-4.1. place = {lat, lon, elevation}. Returns {anchor, anchorUsed, fallback, noonResolution, jd, utcMs,
    offsetMinutes, noon: {...}, sunrise: S or None, repeatedDate: (O1, O2) or absent}. `civil_noon_offset` is c of
    UT-4.1 for fixedOffset (the offset) and lmt (4 lon) mode; in zone mode (None) c is the offset at Wn, the instant of
    the noon record: the first noon's on a date whose noon the clock read twice (fix round 4: on a repeated date,
    Pacific/Apia 1892-07-04, the sunrise of the first occurrence). `repeatedDate` is set under the sunrise anchor when
    the two noons are on clocks with different date-line shifts (astro-core IK-7's fourth case; UT-9 sentence 2)."""
    wn_ms, wn_off, kind, r, y = first_instant_at_or_after(wall_ms(ymd[0], ymd[1], ymd[2], 12, 0, 0), off)
    wn = ms_to_jd(wn_ms, conversion)
    if not (U0 <= wn < U1):
        # UT-4.1: one gap over 12:00 of D and 00:00 of D+1, so the clock left the date before its noon (Asia/Manila
        # 1844-12-31 under birthplaceLongitude keeps 3.7 s of it before the date-line jump, Davao 18 min 35 s; TZDB
        # skips it whole). Fix round 5: the message said the date was skipped, which is false for those seconds.
        raise TimeError(INVALID_INPUT, no_noon_message(ymd, r, off))
    noon = {"jd": wn, "utcMs": wn_ms, "offsetMinutes": wn_off, "kind": kind, "R": r, "Y": y}
    anchor = s["core.time.unknownAnchor"]
    out = {"anchor": anchor, "noon": noon, "sunrise": None}
    if anchor == "localNoon":
        out.update(anchorUsed="localNoon", fallback=None, noonResolution=kind, jd=wn, utcMs=wn_ms,
                   offsetMinutes=wn_off)
        return out
    c = wn_off if civil_noon_offset is None else civil_noon_offset
    k = date_line_shift_minutes(c, place["lon"])
    sky = sky_part(s)
    opts = astro.sun_opts(sky, float(place.get("elevation", 0.0) or 0.0))
    S = astro.sunrise_on_civil_date(ymd[0], ymd[1], ymd[2], place["lat"], place["lon"], opts, shift=k)
    out["sunrise"] = S
    out["dateLineShift"] = k
    if kind == "firstOfTwo":
        o1, o2 = r["candidates"][0][0], r["candidates"][-1][0]
        if date_line_shift_minutes(o1, place["lon"]) != date_line_shift_minutes(o2, place["lon"]):
            out["repeatedDate"] = (o1, o2)
    if S is None:
        out.update(anchorUsed="localNoon", fallback="noSunrise", noonResolution=kind, jd=wn, utcMs=wn_ms,
                   offsetMinutes=wn_off)
        cs = clock_sunrise(ymd, place, opts, k, U0, U1)
        if cs is not None:
            out["clockSunrise"] = {"jd": cs[0], "kind": cs[1], "reading": clock_reading(cs[0], off, conversion)}
    elif not (U0 <= S < U1):
        out.update(anchorUsed="localNoon", fallback="sunriseOutsideDay", noonResolution=kind, jd=wn, utcMs=wn_ms,
                   offsetMinutes=wn_off)
        out["sunriseReading"] = clock_reading(S, off, conversion)
    else:
        u = ti.utc_ms_of(S, conversion)  # astro-core §4.1.1 IK-8 inverse of the clock path
        out.update(anchorUsed="sunrise", fallback=None, noonResolution=None, jd=S, utcMs=u,
                   offsetMinutes=off(u))
    return out


def clock_sunrise(ymd, place, opts, k, U0, U1):
    """UT-4.1 cs (astro-core §6.4.1 "two frames"): for a date with no sunrise of its own, the sunrise while the clock
    reads D, i.e. in [U0, U1). With n the window of D and jd0 its local mean midnight (with k): R(n) of kind (b)
    "beforeLocalMeanMidnight" if it exists, is before jd0 and lies in [U0, U1); else R(n+1) of kind (a)
    "startsNextDay" if it lies in [U0, U1); else None. Returns (jd, kind) or None."""
    days = astro.sun_days(place["lat"], place["lon"], opts, shift=k)
    J = swe.julday(ymd[0], ymd[1], ymd[2], 0.0, swe.GREG_CAL) - k
    n = int(J + 0.5)
    jd0 = J - place["lon"] / 360.0
    r = days.R(n)
    if r is not None and r < jd0 and U0 <= r < U1:
        return r, "beforeLocalMeanMidnight"
    r1 = days.R(n + 1)
    if r1 is not None and U0 <= r1 < U1:
        return r1, "startsNextDay"
    return None


def clock_reading(t, off, conversion="utcToJd"):
    """UT-9 <r>, <s>: the chart clock's reading of the instant t, 'HH:MM:SS on YYYY-MM-DD', by the IK-8 echo rule
    with the clock's offset f at t (UT-2)."""
    u = ti.utc_ms_of(t, conversion)
    y, m, d, h, mi, sec = ti.echo_ms(u, off(u))
    return "%02d:%02d:%02d on %04d-%02d-%02d" % (h, mi, sec, y, m, d)


# ------------------------------------------------------------------------------- the chart's Vedic day (UT-10.7)


def chart_vara(t, place, s, off=None, k_t=0):
    """UT-10.7 (fix round 4): the vara of a chart at t (JD UT). The Vedic day of t began at S = sunriseBefore(t)
    (astro-core §6.4.2, found without k); its weekday is read on the clock in force at S, k_day = dateLineShift(off(S),
    lon), for a zone clock `off` (the birthplace clock, astro-core §4.4). Without `off` (fixedOffset, lmt: one offset
    all along) and when t is in no Vedic day, k_day = k_t, the shift of the birth offset. Returns (index or None,
    k_day); 0 = Sunday."""
    opts = astro.sun_opts(sky_part(s), float(place.get("elevation", 0.0) or 0.0))
    S = astro.sunrise_before(t, place["lat"], place["lon"], opts)
    if S is None:
        return None, k_t
    k = k_t if off is None else date_line_shift_minutes(off(ti.utc_ms_of(S, s["core.time.jdConversion"])),
                                                        place["lon"])
    return astro.weekday(S, place["lon"], k), k


# ------------------------------------------------------------------------------------------------- warning (UT-9)


def wall_echo(w, conversion="utcToJd"):
    """UT-9 <T>: the wall time of W by the IK-8 echo rule (timeinput.echo: utcMs of the JD W, plus the offset at W,
    ms rounded, then seconds truncated)."""
    return "%02d:%02d:%02d" % ti.echo(w["jd"], w["offsetMinutes"], conversion)[3:6]


def day_length(secs):
    """UT-9 sentence 4 <len> (fix round 4): from the first unit that is not zero, a zero seconds count left out:
    '23 h 0 min', '24 h 3 min 58 s', '11 min 52 s', '2 s'."""
    H, rem = divmod(secs, 3600)
    M, S_ = divmod(rem, 60)
    tail = (" %d s" % S_) if S_ else ""
    if H > 0:
        return "%d h %d min%s" % (H, M, tail)
    if M > 0:
        return "%d min%s" % (M, tail)
    return "%d s" % S_


def time_unknown_warning(ymd, w, U0, U1, w0_ms, w1_ms, n_signs, n_naks, s):
    """UT-9: the one TIME_UNKNOWN warning (severity 'warning', D22). U0, U1: the window (JD UT); w0_ms, w1_ms: its
    measured ends on the clock's timeline (civil_window, windowSeconds)."""
    D = date_str(ymd)
    T = wall_echo(w, s["core.time.jdConversion"])
    OFS = ti.format_offset(w["offsetMinutes"])
    L = ti.DEFINITION_LABELS[s["core.sunrise.definition"]]
    # <N>: 'local noon' only if the clock read 12:00:00 at W; after a jump over 12:00:00 (afterGap) W is the first
    # reading of D after the jump (at 118 E on 1844-12-31, Asia/Manila under birthplaceLongitude: 23:48:08)
    after_gap = w["anchorUsed"] == "localNoon" and w["noonResolution"] == "afterGap"
    N = ("the first reading of %s after the jump, %s (%s)" % (D, T, OFS) if after_gap
         else "local noon, %s (%s)" % (T, OFS))
    if w["anchorUsed"] == "sunrise":
        lead = ("Birth time unknown: the chart is computed for sunrise, %s (%s) on %s (sunrise: %s), as a working "
                "assumption." % (T, OFS, D, L))
    elif w["fallback"] == "noSunrise" and w.get("clockSunrise") is None:
        lead = ("Birth time unknown: there is no sunrise at this place on %s (sunrise: %s), so the chart is computed "
                "for %s, as a working assumption." % (D, L, N))
    elif w["fallback"] == "noSunrise" and w["clockSunrise"]["kind"] == "startsNextDay":
        lead = ("Birth time unknown: the sunrise at this place at %s (sunrise: %s) begins the Vedic day of %s, and no "
                "Vedic day is named for %s, so the chart is computed for %s, as a working assumption."
                % (w["clockSunrise"]["reading"], L, date_str(next_date(ymd)), D, N))
    elif w["fallback"] == "noSunrise":
        lead = ("Birth time unknown: the sunrise at this place at %s (sunrise: %s) begins the Vedic day of %s, but it "
                "falls before local mean midnight, and this app dates sunrises by local mean time, so %s has no "
                "sunrise of record and the chart is computed for %s, as a working assumption."
                % (w["clockSunrise"]["reading"], L, D, D, N))
    elif w["fallback"] == "sunriseOutsideDay":
        lead = ("Birth time unknown: the sunrise counted for %s at this place (sunrise: %s) is at %s, outside that "
                "civil day, so the chart is computed for %s, as a working assumption."
                % (D, L, w["sunriseReading"], N))
    elif after_gap:
        lead = "Birth time unknown: the chart is computed for %s, as a working assumption." % N
    else:
        lead = ("Birth time unknown: the chart is computed for local noon, %s (%s) on %s, as a working assumption."
                % (T, OFS, D))
    parts = [lead]
    if w["anchorUsed"] == "localNoon":
        kind = w["noonResolution"]
        if kind == "firstOfTwo":
            c = w["noon"]["R"]["candidates"]
            parts.append("12:00:00 occurred twice that day (%s and %s); the first is used."
                         % (ti.format_offset(c[0][0]), ti.format_offset(c[-1][0])))
        elif kind == "afterGap":
            g = w["noon"]["R"]["gap"]
            used = (w["noon"].get("Y") or {}).get("reading", g["wallAfter"])  # <U>: B, or B + 1 s (UT-2 step)
            A, B = jump_readings(g["wallBefore"], g["wallAfter"])
            parts.append("12:00:00 did not occur that day (the clocks jumped from %s to %s); the first reading after "
                         "the jump, %s, is used." % (A, B, hms_of_ms(used)))
    elif w.get("repeatedDate") is not None:
        o1, o2 = w["repeatedDate"]
        parts.append("The date %s occurred twice at this place (%s and %s); the sunrise of the first is used."
                     % (D, ti.format_offset(o1), ti.format_offset(o2)))
    secs = window_seconds(w0_ms, w1_ms)
    if secs != 86400:
        parts.append("The civil day %s lasted %s at this place (clock change)." % (D, day_length(secs)))
    parts.append("Facts that depend on the birth time are marked undetermined.")
    data = {"anchor": w["anchor"], "anchorUsed": w["anchorUsed"], "fallback": w["fallback"],
            "noonResolution": w["noonResolution"] if w["anchorUsed"] == "localNoon" else None,
            "civilDate": D, "workingJdUt": w["jd"], "windowStartJdUt": U0, "windowEndJdUt": U1,
            "windowSeconds": secs, "moonSignCount": n_signs, "moonNakshatraCount": n_naks,
            "sunriseJdUt": w["sunrise"],
            "clockSunriseJdUt": w["clockSunrise"]["jd"] if w.get("clockSunrise") else None,
            "clockSunriseKind": w["clockSunrise"]["kind"] if w.get("clockSunrise") else None}
    return {"code": TIME_UNKNOWN, "severity": "warning", "source": TIME_UNKNOWN_SOURCE, "message": " ".join(parts),
            "data": data}


# ------------------------------------------------------------------------------------------------- chart longitudes


class ChartSky:
    """The chart longitude function λ_P(t) and speed v_P(t) of UT §0.2: SE sidereal positions under the chart's
    ayanamsa and node type, topocentric when core.positions.topocentric is on (astro-core §2.1, set_topo(lon, lat,
    alt)). Ketu is Rahu + 180° with Rahu's speed (astro-core §3.1). Memoised per (t, P)."""

    def __init__(self, s, lat, lon, alt=0.0):
        self.s = s
        self.sky = sky_part(s)
        self.lat, self.lon, self.alt = lat, lon, float(alt or 0.0)
        self.topo = (lon, lat, self.alt) if self.sky["core.positions.topocentric"] else None
        self.node_type = self.sky["core.nodes.type"]
        astro.apply_sidereal_mode(self.sky)  # ephemeris path and the chart's sidereal mode
        self._sid = astro.sid_mode_args(self.sky)
        self._cache = {}

    def body(self, t, P):
        key = (t, P)
        if key not in self._cache:
            astro.set_sid_mode(*self._sid)  # other helpers (dashas, panchanga) change the global sidereal mode
            self._cache[key] = astro.body_position(t, P, self.topo, self.node_type)
        return self._cache[key]

    def lon_of(self, P):
        if P in UPAGRAHAS:
            return lambda t: upagraha_lon(P, self.body(t, "Su")["lon"])
        return lambda t: self.body(t, P)["lon"]

    def speed_of(self, P):
        if P in UPAGRAHAS:
            return lambda t: UPAGRAHA_SLOPE[P] * self.body(t, "Su")["speedLon"]
        return lambda t: self.body(t, P)["speedLon"]

    def moon(self, t):
        return self.body(t, "Mo")["lon"]


def upagraha_lon(X, lam_su):
    """jaimini-misc §9.1 chain, computed as written."""
    dh = norm360(lam_su + (133 + 1 / 3))
    if X == "Dh":
        return dh
    vy = norm360(360 - dh)
    if X == "Vy":
        return vy
    pv = norm360(vy + 180)
    if X == "Pv":
        return pv
    ic = norm360(360 - pv)
    if X == "IC":
        return ic
    return norm360(ic + (16 + 2 / 3))


# ------------------------------------------------------------------------------------------------- Moon segments (UT-5)


def sign_idx(lam):
    """UT §0.2: floor(λ/30), clamped (panchanga §2.2)."""
    return min(int(math.floor(lam / 30)), 11)


def nak_idx(lam):
    """UT §0.2: floor(λ·3/40), clamped."""
    return min(int(math.floor(lam * 3 / 40)), 26)


def pada_global(lam):
    """floor(λ·3/10), clamped to 107 (the global pada; pada-in-nakṣatra = that mod 4 + 1)."""
    return min(int(math.floor(lam * 3 / 10)), 107)


def segments(f, span, count, index, U0, U1, step=STEP):
    """UT-5 segments(f, span, count): [{value, start, end}] tiling [U0, U1) exactly (end of one = start of the next,
    bit for bit; first start U0, last end U1)."""
    i = index(f(U0))
    start = U0
    out = []
    while True:
        e = transition_after(f, (i + 1) * span, start, step)
        if e >= U1:
            out.append({"value": i, "start": start, "end": U1})
            return out
        out.append({"value": i, "start": start, "end": e})
        start = e
        i = (i + 1) % count


def moon_signs(sky, U0, U1):
    return segments(sky.moon, 30, 12, sign_idx, U0, U1)


def moon_nakshatras(sky, U0, U1):
    return segments(sky.moon, 40 / 3, 27, nak_idx, U0, U1)


def moon_padas(sky, U0, U1):
    """UT-5 moonPadas: the pāda index q = floor(λ·108/360), 0..107 (since 2026-12-13)."""
    return segments(sky.moon, 10 / 3, 108, pada_global, U0, U1)


# ------------------------------------------------------------------------------------------------- daśā (UT-6)


def vim_lord(n, start_star):
    """UT-6.2: starNak = (n + startStar - 1) mod 27; seedLord = VIM_ORDER[starNak mod 9] (dashas §2.1, §2.6)."""
    return ds.VIM_ORDER[((n + start_star - 1) % 27) % 9]


def yogini_of(n):
    """UT-6.2: r = (n + 1 + 3) mod 8, r = 8 when 0; YOGINI[r - 1] (dashas §3)."""
    r = (n + 1 + 3) % 8
    if r == 0:
        r = 8
    return ds.YOG_ORDER[r - 1]


def seed_lord(system, lam, dst):
    """The system's seed lord from a Moon longitude by the exact-first rule (UT-6.3 seed(U1))."""
    n = nak_idx(norm360(lam))
    if system == "vimshottari":
        return vim_lord(n, dst["vimshottari.startStar"])
    if system == "yogini":
        return yogini_of(n)
    return ds.ASH_GROUP[n][0]


def year_model(dst, t, calendar_zone=None):
    return ds.year_model(dst["dasha.yearLength"], t, dst["dasha.customYearDays"], calendar_zone)


def md_end(t, years, dst, calendar_zone=None):
    """UT-6.3 mdEnd(t, y): t + y*yd for a linear year (y*yd first); the year model's instant(y) counted from t
    otherwise (None where dashas R1 leaves it undefined)."""
    m = year_model(dst, t, calendar_zone)
    if m.linear:
        return t + years * m.yd
    return m.instant(years)


def first_md_end(system, t, lam, dst, calendar_zone=None):
    """UT-6.3 firstMdEnd(t): the end of the first mahādaśā the dashas helpers compute for a birth at t with the chart
    Moon λ_Mo(t) = lam (dashas §1.3-§1.4; balanceMethod and the Aṣṭottarī scheme honoured); None under R1."""
    method = dst["dasha.balanceMethod"]
    if system == "vimshottari":
        sd = ds.vimshottari_seed(lam, t, method, dst["vimshottari.startStar"])
        first, order, years = sd["lord"], ds.VIM_ORDER, ds.VIM_YEARS
    elif system == "yogini":
        sd = ds.yogini_seed(lam, t, method)
        first, order, years = sd["yogini"], ds.YOG_ORDER, ds.YOG_YEARS
    else:
        sd = ds.ashtottari_seed(lam, t, dst["ashtottari.nakshatraScheme"], method)
        first, order, years = sd["lord"], ds.ASH_ORDER, ds.ASH_YEARS
    m = year_model(dst, t, calendar_zone)
    mds, _omitted = ds.layout_nakshatra_mds(t, first, sd["elapsed"], order, years, m, 0)
    if not mds or mds[0]["key"] != first or mds[0]["start_y"] != -(sd["elapsed"] * years[first]):
        return None  # the first MD was omitted (R1)
    return mds[0]["end_jd"]


SENS_STEPS = 48  # UT-6.5: grid steps over a candidate's read span
SENS_HALVINGS = 40  # UT-6.5: halvings of a key change's bracket
GOLDEN_STEPS = 20  # UT-6.5: golden-section steps at an extreme
GOLDEN = (math.sqrt(5) - 1) / 2  # UT-6.5 g; g² = 1 − g, so the point kept keeps its read
END_GUARD = 0.01 / 86400  # 10 ms: a computed transition's crossing lies in [e − 10 ms, e] (panchanga §9.1)


def seed_span(system, t, lam, dst):
    """dashas §1.8 for the seed of a birth at t with the chart Moon λ_Mo(t) = lam: (first lord, n, spanDeg, spanDays),
    spanDeg under the longitude method and spanDays under the time method (the other None). The lord and the
    nakṣatra are the dashas module's (nakshatraFraction, exact-first), as the tree of UT-6.3's firstMdEnd(t) reads
    them."""
    nak = ds.nakshatra_frac(lam)[0]
    arc = None  # the bphs28Abhijit part [b[j], b[j+1]) of the Saturn group (dashas §4.2)
    if system == "vimshottari":
        lord = vim_lord(nak, dst["vimshottari.startStar"])
        n, c = ds.VIM_YEARS[lord], 1
    elif system == "yogini":
        lord = yogini_of(nak)
        n, c = ds.YOG_YEARS[lord], 1
    else:
        lord, _k, c = ds.ASH_GROUP[nak]
        n = ds.ASH_YEARS[lord]
        if dst["ashtottari.nakshatraScheme"] == "bphs28Abhijit" and lord == "Sa":
            j = ds.abhijit_part(lam)
            arc = (ds.ABHIJIT_B[j], ds.ABHIJIT_B[j + 1])
    if dst["dasha.balanceMethod"] == "longitude":
        return lord, n, (4 * (arc[1] - arc[0]) if arc else c * 40 / 3), None
    if arc:  # the part's own ingress and egress (dashas §4.2 "use each part's ingress/egress times")
        part = ds.ashtottari_seed(lam, t, "bphs28Abhijit", "time")["part"]
        return lord, n, None, 4 * (part["egress"] - part["ingress"])
    _elapsed, ingress, egress = ds.time_elapsed(t, nak)  # the janma nakṣatra's bhabhog (dashas §1.3)
    return lord, n, None, c * (egress - ingress)


def sensitivity_range(system, lord, s_, e_, U1, sky, dst):
    """UT-6.5 sensitivityRange of a candidate: {lo, hi}, the least and the greatest seed sensitivity daysPerMinute
    (dashas §1.8) over its read span [a, b], or None under a non-linear year or when no read is valid.

    A read sens(t) is the seed sensitivity of a birth at t with the chart Moon and its speed from one SE call
    (topocentric when on); it is valid when the tree's first mahādaśā is `lord`. Its key is (spanDeg, spanDays).
    Reads: the 48-step grid; at a key change between two grid reads, 40 halvings and the reads at both ends of the
    last bracket; in each piece of equal keys, at each strict discrete extreme, a golden-section search over its two
    steps (20 steps, one new read each) and the read at the middle of its last bracket. The golden steps' own reads
    are not among the reads of lo and hi (UT-6.5 adds the middle's read only)."""
    if dst["dasha.yearLength"] in ds.NONLINEAR_YEAR_DAYS:
        return None  # calendarYear and trueSolarSidereal (dashas §1.2.1, §1.2.2)
    yd = ds.year_days(dst["dasha.yearLength"], dst["dasha.customYearDays"])
    memo = {}

    def read(t):
        """(key, sens) at t, or None for an invalid read."""
        if t not in memo:
            b_ = sky.body(t, "Mo")
            first, n, span_deg, span_days = seed_span(system, t, b_["lon"], dst)
            edot = b_["speedLon"] / span_deg if span_days is None else 1 / span_days
            memo[t] = ((span_deg, span_days), ds.days_per_minute(1, edot, n, yd)) if first == lord else None
        return memo[t]

    def sens(t):
        return read(t)[1]

    def golden(l, r, maximum):
        """UT-6.5's golden-section search for a maximum (or a minimum) over [l, r]: the middle of its last bracket."""
        c, d = r - GOLDEN * (r - l), l + GOLDEN * (r - l)
        fc, fd = sens(c), sens(d)
        for _ in range(GOLDEN_STEPS):
            if (fc > fd) if maximum else (fc < fd):
                r, d, fd = d, c, fc
                c = r - GOLDEN * (r - l)
                fc = sens(c)
            else:
                l, c, fc = c, d, fd
                d = l + GOLDEN * (r - l)
                fd = sens(d)
        return (l + r) / 2

    a = s_
    b = e_ - END_GUARD if e_ < U1 else U1
    grid = [a + j * (b - a) / SENS_STEPS for j in range(SENS_STEPS)] + [b]
    reads = {t for t in grid if read(t) is not None}
    for t0, t1 in zip(grid, grid[1:]):
        r0, r1 = read(t0), read(t1)
        if r0 is None or r1 is None or r0[0] == r1[0]:
            continue
        l, r = t0, t1
        for _ in range(SENS_HALVINGS):  # keep the end whose key is t0's
            mid = (l + r) / 2
            x = read(mid)
            if x is not None and x[0] == r0[0]:
                l = mid
            else:
                r = mid
        reads.update(t for t in (l, r) if read(t) is not None)
    if not reads:
        return None
    ts = sorted(reads)
    pieces = [[ts[0]]]
    for t in ts[1:]:
        if read(t)[0] == read(pieces[-1][-1])[0]:
            pieces[-1].append(t)
        else:
            pieces.append([t])
    middles = []
    for piece in pieces:
        for i, t in enumerate(piece):
            v = sens(t)
            nb = [sens(u) for u in piece[max(i - 1, 0):i] + piece[i + 1:i + 2]]
            maximum = all(v >= w for w in nb) and any(v > w for w in nb)
            if maximum or (all(v <= w for w in nb) and any(v < w for w in nb)):
                middles.append(golden(piece[i - 1] if i > 0 else t, piece[i + 1] if i + 1 < len(piece) else t,
                                      maximum))
    values = [sens(t) for t in reads.union(middles)]
    return {"lo": min(values), "hi": max(values)}


def _candidate(system, lord, years, naks, s_, e_, U0, U1, sky, dst, calendar_zone):
    latest = md_end(s_, years, dst, calendar_zone) if s_ > U0 else \
        first_md_end(system, U0, sky.moon(U0), dst, calendar_zone)
    if e_ < U1:
        earliest = e_
    elif seed_lord(system, sky.moon(U1), dst) == lord:
        earliest = first_md_end(system, U1, sky.moon(U1), dst, calendar_zone)
    else:
        earliest = U1
    return {"system": system, "seedLord": lord, "years": years, "nakshatras": list(naks),
            "utWindow": {"start": s_, "end": e_}, "md1EndEarliest": earliest, "md1EndLatest": latest,
            "sensitivityRange": sensitivity_range(system, lord, s_, e_, U1, sky, dst)}


def dasha_candidates(naks, U0, U1, sky, s, calendar_zone=None):
    """UT-6: (dashaCandidates, unavailable). naks = moon_nakshatras(...)."""
    dst = dasha_part(s)
    cands, unavailable = [], []
    if dst["vimshottari.seed"] == "lagna":
        unavailable.append({"system": "vimshottari", "reason": "lagnaSeed"})
    else:
        for seg in naks:
            lord = vim_lord(seg["value"], dst["vimshottari.startStar"])
            cands.append(_candidate("vimshottari", lord, ds.VIM_YEARS[lord], [seg["value"]], seg["start"],
                                    seg["end"], U0, U1, sky, dst, calendar_zone))
    for seg in naks:
        y = yogini_of(seg["value"])
        cands.append(_candidate("yogini", y, ds.YOG_YEARS[y], [seg["value"]], seg["start"], seg["end"], U0, U1, sky,
                                dst, calendar_zone))
    groups = []  # Aṣṭottarī: consecutive segments with the same group lord merge (UT-6.2)
    for seg in naks:
        lord = ds.ASH_GROUP[seg["value"]][0]
        if groups and groups[-1]["lord"] == lord:
            groups[-1]["naks"].append(seg["value"])
            groups[-1]["end"] = seg["end"]
        else:
            groups.append({"lord": lord, "naks": [seg["value"]], "start": seg["start"], "end": seg["end"]})
    for g in groups:
        cands.append(_candidate("ashtottari", g["lord"], ds.ASH_YEARS[g["lord"]], g["naks"], g["start"], g["end"],
                                U0, U1, sky, dst, calendar_zone))
    unavailable.append({"system": "chara", "reason": "lagnaSeed"})
    return cands, unavailable


# ------------------------------------------------------------------------------------------------- arcs (UT-7.1(a))


def graha_arc(lam, v, U0, U1):
    """UT-7.1(a) for one body: samples, stations, the unwrapped arc A. Returns {startLon, endLon, lo, hi (normalised
    per UT-7.1(a)), stations, kind ('direct' | 'retro' | 'closed'), a, b (the unwrapped A: [a, b) | (a, b] | [a, b]),
    samples: [(t, λ, v)]}."""
    L = U1 - U0
    ts = [U0 + j * L / SAMPLES for j in range(SAMPLES)] + [U1]
    lams = [lam(t) for t in ts]
    vs = [v(t) for t in ts]
    stations = []
    for j in range(SAMPLES):
        if vs[j] == 0:
            stations.append(ts[j])
        elif vs[j + 1] != 0 and _sign(vs[j]) != _sign(vs[j + 1]):
            a, b, va = ts[j], ts[j + 1], vs[j]
            for _ in range(STATION_HALVINGS):
                m = (a + b) / 2
                vm = v(m)
                if _sign(vm) == _sign(va):
                    a, va = m, vm
                else:
                    b = m
            stations.append((a + b) / 2)
    l0 = lams[0]

    def u(x):
        return l0 + wrap180(x - l0)
    u0, u1 = u(lams[0]), u(lams[-1])
    if not stations:
        if vs[0] > 0:
            kind, a_, b_ = "direct", u0, u1
        else:
            kind, a_, b_ = "retro", u1, u0
        lo, hi = min(u0, u1), max(u0, u1)
    else:
        us = [u0, u1] + [u(lam(t)) for t in stations]
        lo, hi = min(us), max(us)
        kind, a_, b_ = "closed", lo, hi
    lo_n = norm360(lo)
    return {"startLon": lams[0], "endLon": lams[-1], "lo": lo_n, "hi": lo_n + (hi - lo), "stations": stations,
            "kind": kind, "a": a_, "b": b_, "samples": list(zip(ts, lams, vs))}


# ------------------------------------------------------------------------------------------- ayanāṃśa (UT-8.1)

AYANAMSA_RATE_STEP = 2.0 ** -10  # UT-8.1 h (astro-core §2.2.1 (3)), in days


def ayanamsa_range(s, U0, U1):
    """UT-8.1 ayanamsaRange {lo, hi}, in degrees: the least and the greatest over [U0, U1] of the chart's displayed
    ayanāṃśa A(t) = get_ayanamsa_ex_ut(t, SEFLG_SWIEPH), with SEFLG_NOGDEFL under the star-anchored modes and
    SEFLG_NONUT when core.ayanamsa.display is 'mean' (astro-core §2.2, §2.2.1). The place is not read. A is read at
    the UT-7.1(a) samples and, on each step whose ends' rate signs are nonzero and differ, at the midpoint of the
    final bracket of 40 halvings, each keeping the end whose rate sign is the step start's. The rate sign at t is the
    sign of A(min(t + h, jdUtMax)) − A(max(t − h, jdUtMin)), h = 2^-10 d."""
    astro.apply_sidereal_mode(sky_part(s))
    flags = swe.FLG_SWIEPH
    if s["core.ayanamsa.display"] == "mean":
        flags |= swe.FLG_NONUT
    if astro.star_anchored():
        flags |= swe.FLG_NOGDEFL

    def A(t):
        astro.check_range(t)
        flag, aya = swe.get_ayanamsa_ex_ut(t, flags)
        if flag < 0:
            raise astro.EphemerisError("get_ayanamsa_ex_ut failed (flag %d)" % flag)
        return aya

    def rate_sign(t):
        return _sign(A(min(t + AYANAMSA_RATE_STEP, astro.JD_MAX)) - A(max(t - AYANAMSA_RATE_STEP, astro.JD_MIN)))

    L = U1 - U0
    ts = [U0 + j * L / SAMPLES for j in range(SAMPLES)] + [U1]
    reads = [A(t) for t in ts]
    signs = [rate_sign(t) for t in ts]
    for j in range(SAMPLES):
        sj = signs[j]
        if sj != 0 and signs[j + 1] != 0 and sj != signs[j + 1]:
            a, b = ts[j], ts[j + 1]
            for _ in range(STATION_HALVINGS):
                m = (a + b) / 2
                if rate_sign(m) == sj:
                    a = m
                else:
                    b = m
            reads.append(A((a + b) / 2))
    return {"lo": min(reads), "hi": max(reads)}


# ------------------------------------------------------------------------------------------ cell walk (UT-7.1(b))


def _sign_aligned(offsets_of):
    """Boundaries 30·s + offset for the offsets of sign s mod 12 (ascending, starting at 0)."""
    def gen(lo, hi):
        out = []
        for s_ in range(int(math.floor(lo / 30)) - 1, int(math.floor(hi / 30)) + 2):
            for off in offsets_of(s_ % 12):
                out.append(30 * s_ + off)
        return out
    return gen


def _uniform(num, den):
    """Boundaries g·num/den (evaluated (g*num)/den, as written)."""
    def gen(lo, hi):
        g0 = int(math.floor(lo * den / num)) - 1
        g1 = int(math.floor(hi * den / num)) + 2
        return [(g * num) / den for g in range(g0, g1 + 1)]
    return gen


PARTITION_SIGNS = _sign_aligned(lambda s: (0,))
PARTITION_NAKSHATRAS = _uniform(40, 3)
PARTITION_PADAS = _uniform(10, 3)
PARTITION_D30 = _sign_aligned(lambda s: D30_ODD if s % 2 == 0 else D30_EVEN)
PARTITION_BALADI = _sign_aligned(lambda s: BALADI_STARTS)


def partition_equal(N):
    """Equal varga with N parts per sign: 30·floor(g/N) + (g mod N)·30/N."""
    return _sign_aligned(lambda s: [(k * 30) / N for k in range(N)])


def partition_varga(K):
    if K == "D1":
        return PARTITION_SIGNS
    if K == "D30":
        return PARTITION_D30
    return partition_equal(int(K[1:]))


def partition_d1(P, scope):
    """The D1 partition of graha P: sign starts plus P's jaimini-misc §2.2 degree breaks (UT-7.1(b) table)."""
    breaks = D1_BREAKS.get(P, {})

    def offsets(s):
        extra = [b for b, split_only in breaks.get(s, []) if (scope == "bphsSplit" or not split_only)]
        return [0] + extra
    return _sign_aligned(offsets)


def touched_values(arc, partition, val):
    """UT-7.1(b): the values (at cell midpoints) of the cells the arc touches."""
    a, b = arc["a"], arc["b"]
    lo, hi = min(a, b), max(a, b)
    bs = partition(lo, hi)
    out = []
    for c in range(len(bs) - 1):
        bc, bc1 = bs[c], bs[c + 1]
        if arc["kind"] == "direct":
            hit = bc < b and bc1 > a  # A = [u0, u1)
        else:
            hit = bc <= b and bc1 > a  # (u1, u0] and [lo, hi]
        if hit:
            out.append(val(norm360((bc + bc1) / 2)))
    return out


def touched_cells(arc, partition):
    """UT-7.1(b): the cells [bc, bc1) of the partition the arc touches, in longitude order."""
    a, b = arc["a"], arc["b"]
    lo, hi = min(a, b), max(a, b)
    bs = partition(lo, hi)
    out = []
    for c in range(len(bs) - 1):
        bc, bc1 = bs[c], bs[c + 1]
        if (bc < b and bc1 > a) if arc["kind"] == "direct" else (bc <= b and bc1 > a):
            out.append((bc, bc1))
    return out


def varga_deg_arc(arc, K):
    """UT-8 vargaDegArcs[K][P]: {lo, hi} of vargaDeg (vargas §1.4: equal parts d*N - 30p, D30 proportional) over
    the arc. Within one cell of K's partition vargaDeg grows with the longitude from 0 to 30; over m cells the range
    is [vd(lo), 30) + 30 (m - 2) + [0, vd(hi)], written unwrapped (hi = 30 (m - 1) + vd(hi)); {0, 30} when that
    spans 30 or more. The arc's upper end excluded at a cell's end (a direct arc's U1) gives vd = 30."""
    cells = touched_cells(arc, partition_varga(K))
    lo_l, hi_l = min(arc["a"], arc["b"]), max(arc["a"], arc["b"])
    vlo = jm.varga_deg(norm360(lo_l), K)
    vhi = 30.0 if hi_l == cells[-1][1] else jm.varga_deg(norm360(hi_l), K)
    hi = 30.0 * (len(cells) - 1) + vhi
    if hi - vlo >= 30:
        return {"lo": 0.0, "hi": 30.0}
    return {"lo": vlo, "hi": hi}


def walk_flag(arc, partition, val):
    return len(set(touched_values(arc, partition, val))) > 1


def baladi_name(x):
    """jaimini-misc §11.1: k = floor(d/6); odd sign BALADI[k], even sign BALADI[4 - k]."""
    s_, d = vg.split_longitude(x)
    k = min(int(math.floor(d / 6)), 4)
    return BALADI[k] if s_ % 2 == 0 else BALADI[4 - k]


def d1_class(P, scope):
    """jaimini-misc §2.4 class among {exalted, moolatrikona, own, other} (vargas §1.5.1 partition)."""
    return lambda x: vg.d1_partition(P, x, scope) or "other"


def varga_sign_part(K):
    """UT-7.2 `vargas.<K>.<P>` walk value: the varga sign **and** the 0-based part (vargas §1.3 partIndex; for D30 the
    §2.1 segment index 0..4), both discrete fields of the VargaPosition the key names. The part can change while the
    sign does not (D2: Ar part 1 and Ta part 0 are both Cn)."""
    def val(x):
        s_, d = vg.split_longitude(x)
        if K == "D30":
            bounds = D30_ODD if s_ % 2 == 0 else D30_EVEN
            part = max(i for i, b in enumerate(bounds) if d >= b)
        else:
            part = vg.part_index(d, int(K[1:]))
        return (vg.varga_sign(x, K), part)
    return val


def shashtiamsa_number(x):
    """vargas §5.1: p = partIndex(d, 60); k = odd ? p : 59 - p; number k + 1."""
    s_, d = vg.split_longitude(x)
    pi = vg.part_index(d, 60)
    return (pi if s_ % 2 == 0 else 59 - pi) + 1


# vargas §5.1 table, B/M column (Santhanam's notes, the default natureSource): the malefic numbers
SHASHTIAMSA_MALEFIC = {1, 2, 7, 8, 9, 10, 11, 12, 15, 16, 30, 31, 32, 33, 34, 35, 36, 40, 41, 42, 43, 44, 48, 51, 52,
                       55, 59}


def shashtiamsa_nature(x):
    """vargas §5.1: the nature of the number (Santhanam)."""
    return "malefic" if shashtiamsa_number(x) in SHASHTIAMSA_MALEFIC else "benefic"


# ------------------------------------------------------------------------------------------------- day walk (UT-7.1(c))


def day_facts(days, t):
    """UT-7.1(c) "Closure": the facts at t as the birth pañcāṅga reads them. sr = the sunrise of the Vedic day holding t
    (panchangaSunriseBefore, astro-core §6.4.2), st = that day's (sunrise, sunset, nextSunrise) (panchangaSunTimes,
    §6.4.2 events), the vāra of sr, and day/night = t < st.sunset, None when sr or st.sunset is None (panchanga §8;
    no condition on nextSunrise, unlike the §6.4.3 dayNight of vedicDayAt)."""
    d = days.vedic_day_at(t)
    sr, ss = d["sunrise"], d["sunset"]
    day_night = None if (sr is None or ss is None) else ("day" if t < ss else "night")
    return {"sunrise": sr, "sunset": ss, "next_sunrise": d["next_sunrise"], "vara": d["vara"], "day_night": day_night}


def vara_runs(dw, U1):
    """UT-5.1 varas: one entry per maximal run of the day walk's points (UT-7.1(c), sorted) with the same sunrise
    (panchangaSunriseBefore; None equal to None), from the run's first point to the next run's first point (U1 for the
    last); the value is the vāra of that sunrise (the walk's, with its one date-line shift k), None for an instant in
    no Vedic day."""
    out = []
    for j, t in enumerate(dw["points"]):
        sr = dw["sun"][j][0]
        if j > 0 and sr == dw["sun"][j - 1][0]:
            continue
        if out:
            out[-1]["end"] = t
        out.append({"value": None if sr is None else dw["vara"][j], "start": t, "end": U1})
    return out


def day_walk(ymd, U0, U1, lat, lon, elevation, k, s):
    """UT-7.1(c): the breakpoints P and (vara, sun triple, dayNight) at each. Returns {points, vara, sun, dayNight}.

    P starts with U0 and, for the civil dates D-2 .. D+2, Rn = sunriseOnCivilDate(n), the sunset of the day Rn starts,
    and Rn + 1 when that day has no next sunrise (each only inside (U0, U1)). Then the closure: every point's own sunset,
    next sunrise, and sr + 1 when the next sunrise is None, are added while they lie in (U0, U1), until no new point
    appears. The closure reaches a sunrise that no civil date claims (astro-core §6.4.1 kind (b): before local mean
    midnight; Norilsk 2031-05-23T18:07Z), which the civil-date seeds alone miss."""
    opts = astro.sun_opts(sky_part(s), float(elevation or 0.0))
    days = astro.sun_days(lat, lon, opts, shift=k)
    J = swe.julday(ymd[0], ymd[1], ymd[2], 0.0, swe.GREG_CAL)

    def inside(t):
        return t is not None and U0 < t < U1

    pts = {U0}
    for i in range(-2, 3):
        Rn = days.sunrise_on_civil_date_jd(J + i - k)
        if Rn is None:
            continue
        vd = days.vedic_day_at(Rn)
        for c in (Rn, vd["sunset"], Rn + 1 if vd["next_sunrise"] is None else None):
            if inside(c):
                pts.add(c)
    facts = {}
    while True:
        todo = sorted(t for t in pts if t not in facts)
        if not todo:
            break
        for t in todo:
            f = facts[t] = day_facts(days, t)
            sr = f["sunrise"]
            for c in (f["sunset"], f["next_sunrise"],
                      sr + 1 if (sr is not None and f["next_sunrise"] is None) else None):
                if inside(c):
                    pts.add(c)
    pts = sorted(pts)
    return {"points": pts,
            "vara": [facts[t]["vara"] for t in pts],
            "sun": [(facts[t]["sunrise"], facts[t]["sunset"], facts[t]["next_sunrise"]) for t in pts],
            "dayNight": [facts[t]["day_night"] for t in pts]}


# ------------------------------------------------------------------------------------------------- facts (UT-7.2)


def motion_pair(P, speed, s):
    """astro-core §7.1 (retrograde, stationary) for one speed; §3.2 for the nodes."""
    if P in ("Su", "Mo"):
        return (False, False)
    if P in ("Ra", "Ke"):
        return (True if s["core.nodes.alwaysRetrograde"] else speed < 0, False)
    return (speed < 0, abs(speed) < s["core.motion.stationaryFraction"] * MEAN_SPEED[P])


def motion_flag_of(P, a, s, L):
    """UT-7.2 bodies.<P>.motion (fix round 2): a station; or the pair differs between two of the samples t_0 … t_24
    (U1 included); or, for Ma, Me, Ve with stationaryFraction >= MOTION_GUARD_FRACTION, some sample has
    | |v| - fraction * meanSpeed | <= accel * L / 24. Ra and Ke: never under alwaysRetrograde (the pair is
    constant); otherwise always for the true node, whose reversals can be seconds long."""
    if P in ("Ra", "Ke"):
        if s["core.nodes.alwaysRetrograde"]:
            return False
        if s["core.nodes.type"] == "true":
            return True
    if a["stations"]:
        return True
    if len({motion_pair(P, v, s) for (_t, _l, v) in a["samples"]}) > 1:
        return True
    frac = s["core.motion.stationaryFraction"]
    if P not in MOTION_GUARD_ACCEL or frac < MOTION_GUARD_FRACTION:
        return False
    theta = frac * MEAN_SPEED[P]
    margin = MOTION_GUARD_ACCEL[P] * L / SAMPLES
    return any(abs(abs(v) - theta) <= margin for (_t, _l, v) in a["samples"])


def element_count(f, span, count, index, U0, U1):
    """len(elementsInWindow(el, U0, U1, basis)) under the current panchanga basis."""
    return len(segments(f, span, count, index, U0, U1))


def element_changes(f, span, index, U0, U1):
    """elementsInWindow(...).length > 1  <=>  the first transition after U0 lies before U1."""
    return transition_after(f, (index(f(U0)) + 1) * span, U0) < U1


def indeterminate(ctx, full=True):
    """UT-7.2. ctx = {sky: ChartSky, s, U0, U1, ymd, lat, lon, elevation, k, signs, naks, vargas: [K ...]}.
    Returns {'keys': sorted list, 'conditional': sorted list (the UT-12 families), 'arcs': {P: arc}, 'detail': {...}}.
    With full=False only the UT-12 dump families are evaluated."""
    sky, s, U0, U1 = ctx["sky"], ctx["s"], ctx["U0"], ctx["U1"]
    vkeys = ctx.get("vargas", vg.DUMP_VARGAS)
    keys = set()
    cond = set()
    detail = {}

    arcs = {P: graha_arc(sky.lon_of(P), sky.speed_of(P), U0, U1) for P in PLANET_IDS}
    up_arcs = {X: graha_arc(sky.lon_of(X), sky.speed_of(X), U0, U1) for X in UPAGRAHAS}
    detail["latRange"] = {P: lat_range(sky, P, arcs[P]) for P in PLANET_IDS}

    sign_flag = {}
    nak_flag = {}
    for P in PLANET_IDS:
        a = arcs[P]
        sign_flag[P] = (len(ctx["signs"]) > 1) if P == "Mo" else walk_flag(a, PARTITION_SIGNS, sign_idx)
        nak_flag[P] = (len(ctx["naks"]) > 1) if P == "Mo" else walk_flag(a, PARTITION_NAKSHATRAS, nak_idx)
        pada_flag = walk_flag(a, PARTITION_PADAS, pada_global)
        motion_flag = motion_flag_of(P, a, s, U1 - U0)
        for name, flag in (("sign", sign_flag[P]), ("nakshatra", nak_flag[P]), ("pada", pada_flag),
                           ("motion", motion_flag)):
            if flag:
                cond.add("bodies.%s.%s" % (P, name))
    # vargas.<K>.<P> (K = D1: the bodies.<P>.sign rule; otherwise a walk over K's parts with val = (sign, part)), and
    # vargas.<K>.<P>.sign (K != D1: the same walk, val = the varga sign alone)
    varga_flag = {}
    for K in vkeys:
        for P in PLANET_IDS:
            if K == "D1":
                f_ = sign_flag[P]
            else:
                f_ = walk_flag(arcs[P], partition_varga(K), varga_sign_part(K))
            varga_flag[(K, P)] = f_
            if f_:
                cond.add("vargas.%s.%s" % (K, P))
            # vargas.<K>.<P>.sign (K != D1, Wave 2A close): the same walk with the varga sign alone as its value
            if K != "D1" and walk_flag(arcs[P], partition_varga(K), lambda x, K=K: vg.varga_sign(x, K)):
                cond.add("vargas.%s.%s.sign" % (K, P))
            # vargas.<K>.<P>.sameAsD1 (K != D1, ruling W14): the vargottama walk, for every K of the section
            if K != "D1" and walk_flag(arcs[P], partition_varga(K), lambda x, K=K: sign_idx(x) == vg.varga_sign(x, K)):
                cond.add("vargas.%s.%s.sameAsD1" % (K, P))
            # vargas.<K>.<P>.signLord (every K, D1 included; 2026-12-13): the lords of the signs the sign walk gives (D1:
            # the signs on P's arc; the Moon's, the values of moonSigns)
            if K == "D1" and P == "Mo":
                lord_moves = len({dg.LORD[m["value"]] for m in ctx["signs"]}) > 1
            else:
                lord_moves = walk_flag(arcs[P], PARTITION_SIGNS if K == "D1" else partition_varga(K),
                                       lambda x, K=K: dg.LORD[varga_sign_of(x, K)])
            if lord_moves:
                cond.add("vargas.%s.%s.signLord" % (K, P))
    # vargas.<K>.<P>.dignity (ruling W14): the label shown (vargas §1.5.2 display) at every cell P's arc touches
    gs = graha_part(s)
    cond |= varga_dignity_keys(ctx, arcs, sign_flag, gs, vkeys)
    # upagrahas.<name> and upagrahas.<name>.sign (ruling W14): the Sun-based points' longitude and its sign
    for X in UPAGRAHAS:
        a = up_arcs[X]
        if a["a"] != a["b"]:
            cond.add("upagrahas." + UPAGRAHA_NAMES[X])
        if walk_flag(a, PARTITION_SIGNS, sign_idx):
            cond.add("upagrahas.%s.sign" % UPAGRAHA_NAMES[X])
    for P in PLANET_IDS:
        # tara.Mo is the Moon's tārā counted from its own nakṣatra: always the first (Janma), never indeterminate
        # (E15-V01 indeterminateExcludes tara.Mo; AMBIGUITIES 17)
        if P != "Mo" and (nak_flag["Mo"] or nak_flag[P]):
            cond.add("tara.%s" % P)
        if walk_flag(arcs[P], PARTITION_BALADI, baladi_name):
            cond.add("avasthas.baladi.%s" % P)

    # natures.Mo (functional §1.2): e = norm360(λMo - λSu) of the chart bodies; 180 k from U0
    def elong(t):
        return norm360(sky.body(t, "Mo")["lon"] - sky.body(t, "Su")["lon"])
    k_ = 1 if elong(U0) < 180 else 2
    natures_mo = transition_after(elong, 180 * k_, U0) < U1
    if natures_mo:
        cond.add("natures.Mo")
    # natures.Me (tests i-iii; a UT-12 dump family since the Wave 2A close)
    nme = mercury_flag(arcs, sign_flag, natures_mo, sky, U0, functional_part(s), ctx["signs"])
    detail["naturesMe"] = nme
    if any(nme.values()):
        cond.add("natures.Me")

    # panchanga (panchanga §8 bases)
    ps = panchanga_part(s)
    with p.basis(p.chart_geo(ps)):
        ls0, lm0 = p.sun_moon(U0)
        ls1, lm1 = p.sun_moon(U1)
        flags = {
            "tithi": element_changes(p.f_elong, 12, lambda E: p.tithi_index(E), U0, U1),
            "karana": element_changes(p.f_elong, 6, lambda E: p.karana_index(E), U0, U1),
            "nakshatra": element_changes(p.f_moon, 10 / 3, pada_global, U0, U1),
            "sunSign": p.sign_index(ls0) != p.sign_index(ls1),
            "paksha": (p.tithi_index(p.elong(ls0, lm0)) < 15) != (p.tithi_index(p.elong(ls1, lm1)) < 15),
        }
        if ps["core.positions.topocentric"]:
            flags["moonSign"] = element_changes(p.f_moon, 30, sign_idx, U0, U1)
        else:
            flags["moonSign"] = sign_flag["Mo"]
    with p.basis(p.cal_settings(ps)):
        flags["yoga"] = element_changes(p.f_yoga, 40 / 3, lambda Y: p.yoga_index(Y), U0, U1)
    dw = day_walk(ctx["ymd"], U0, U1, ctx["lat"], ctx["lon"], ctx.get("elevation", 0.0), ctx["k"], s)
    detail["dayWalk"] = dw
    flags["vara"] = len(set(dw["vara"])) > 1
    flags["sun"] = len(set(dw["sun"])) > 1
    flags["dayNight"] = len(set(dw["dayNight"])) > 1
    for name, flag in flags.items():
        if flag:
            cond.add("panchanga." + name)

    # dignity.combustion.<P>.orb (UT-7.2 test (c), Wave 2A close): P's orb follows its retrograde flag under
    # useRetrogradeOrbs, which turns only at a station; never where its two orbs are equal (Saturn: saturnOrb for both).
    # The two orbs are the settings' core.combustion.orbs.<P>.direct / .retrograde, as the rule says (not a fixed table).
    cs = combustion_part(s)
    if cs["core.combustion.useRetrogradeOrbs"]:
        for P in ("Mo", "Ma", "Me", "Ju", "Ve"):
            direct = cs["core.combustion.orbs.%s.direct" % P]
            retro = cs["core.combustion.orbs.%s.retrograde" % P]
            if direct != retro and arcs[P]["stations"]:
                cond.add("dignity.combustion.%s.orb" % P)
    # dignity.combustion.<P> (UT-7.2 test (c), Wave 2A close, ruling W8; the combustion points since 2026-12-13, IR-SU
    # Request 16): P's combust flag at P's combustion points (combust_points: the samples t_0 … t_24 of UT-7.1(a), the
    # arcs' own sample instants, and rules A and B inside a sample step; station_points: P's stations, read with both
    # orbs), with the settings' per-graha orbs and each point's retrograde flag (astro-core §7.2, avastha.combustion).
    # The longitude measure only: kalāṃśa is not a declared variant of this module (VARIANTS), so a case patching it
    # nulls the section.
    ts = [t for t, _l, _v in arcs["Su"]["samples"]]
    flags = [av.combustion({P: sky.body(t, P)["lon"] for P in SEVEN}, {P: sky.body(t, P)["retro"] for P in SEVEN}, cs)
             for t in ts]
    for P in COMBUST:
        points = combust_points(sky, ts, flags, cs, P) + station_points(sky, cs, P, arcs[P]["stations"])
        if len({c_ for _t, c_ in points}) > 1:
            cond.add("dignity.combustion.%s" % P)
    # dignity.yuddha.<P> (UT-7.2 test (d) per pair, Wave 2A close): both members of a pair test (d) flags whose outcome
    # can change: entering or leaving the orb, a member's combust flag key under excludeCombust, or (inside the orb all
    # window) an outcome that differs between the samples or a sample close to a tie of its victor chain
    cond |= yuddha_keys(sky, U0, U1, graha_part(s), ts, flags, cond)
    # dignity.<P>.exalted (UT-7.2, IR-BT §6.3; SCOPE C98, 2026-12-15): whether P's D1 label is `exalted`
    cond |= exalted_keys(arcs, gs)
    # avasthas.jagradadi.<P> and avasthas.deeptadi.<P> (UT-7.2, Wave 2A close, ruling W8): the state at every cell P's
    # arc touches, under every value the other inputs can take in the window
    cond |= {"avasthas.jagradadi.%s" % P for P in jagradadi_keys(arcs, sign_flag, ctx["signs"], graha_part(s))}
    cond |= {"avasthas.deeptadi.%s" % P for P in deeptadi_keys(arcs, sign_flag, ctx["signs"], s, cond, flags[0], sky, U0)}
    # points.pushkara.<P> (points §6): a walk over the equal 9-part partition (partIndex(d, 9), whatever D9's method)
    for P in PLANET_IDS:
        if walk_flag(arcs[P], partition_equal(9), pts.pushkara):
            cond.add("points.pushkara.%s" % P)

    # strength.shadbala.* and strength.ishtaKashta.* (strength §B1–§B8; the strength keys paragraph; a UT-12 dump family
    # since the Wave 2A residue): read only when the chart's clock is known
    if ctx.get("off") is not None:
        cond |= strength_keys(ctx, arcs, sign_flag, dw["points"], yuddha_pairs(sky, ts, graha_part(s)))
    # the time-based upagrahas (jaimini-misc §9.2-§9.4): their records, varga signs and "same as D1" at the closed
    # day-walk points (a UT-12 dump family since the Wave 2A residue, 2026-12-10)
    cond |= time_upagraha_keys(ctx, dw["points"], vkeys)
    # the state walk (UT-7.1(d)): kārakas, ārūḍhas of every K, argalā, Aṣṭakavarga values, dṛṣṭi on each point and the
    # occupants of each K sign (a UT-12 dump family since the Wave 2A residue, 2026-12-10)
    cond |= state_keys(ctx, arcs, vkeys)

    keys |= cond
    # the whole record: some key of it is flagged
    for rec in ("avasthas.jagradadi", "avasthas.deeptadi", "karakas", "arudhas", "argala", "ashtakavarga"):
        if any(k.startswith(rec + ".") for k in cond):
            keys.add(rec)
    out = {"conditional": sorted(cond), "arcs": arcs, "detail": detail}
    if not full:
        out["keys"] = sorted(keys)
        return out

    # ---- the rest of UT-7.2 (not in the UT-12 dump section)
    scope = gs["jaimini.dignity.exaltationScope"]
    with p.basis(p.cal_settings(ps)):
        A0, A1 = px.amanta_month(U0), px.amanta_month(U1)
        P0, P1 = px.purnimanta_month(U0, A0), px.purnimanta_month(U1, A1)
        # UT-7.2: the discrete fields, plus the amānta month's start within 1e-3 d (two root searches of one new moon
        # differ by noise)
        masa = (A0["name"], A0["adhika"], A0["kshayaFollows"], P0["name"], P0["adhika"]) != \
               (A1["name"], A1["adhika"], A1["kshayaFollows"], P1["name"], P1["adhika"]) or \
            abs(A0["start"] - A1["start"]) > 1e-3
        y0 = px.years(U0, civil_year(U0, ctx), A0)
        y1 = px.years(U1, civil_year(U1, ctx), A1)
        year = {k: v for k, v in y0.items() if k != "year_start_jd"} != \
               {k: v for k, v in y1.items() if k != "year_start_jd"}
        ayana = px.ayana(U0, ps["panchanga.ayana.system"]) != px.ayana(U1, ps["panchanga.ayana.system"])
        ritu = px.ritu_of(U0, A0, ps["panchanga.ritu.system"]) != px.ritu_of(U1, A1, ps["panchanga.ritu.system"])
    for name, flag in (("masa", masa), ("year", year), ("ayana", ayana), ("ritu", ritu)):
        if flag:
            keys.add("panchanga." + name)
    if ps["core.positions.topocentric"]:
        if topocentric_changes(sky, U0, U1, ps, arcs["Mo"]):
            keys.add("panchanga.topocentric")

    # always flagged (points §6: the Lagna's puṣkara navāṃśa moves with the Lagna)
    keys.update(ALWAYS_TOP)
    keys.add("points.pushkara.As")
    for K in vkeys:
        keys.add("vargas.%s.As" % K)
        for X in SPECIAL_POINTS:
            keys.add("vargas.%s.%s" % (K, X))
        if K != "D1":
            # the varga sign alone (Wave 2A close) and whether it is the D1 sign (ruling W14): the Lagna and the
            # special lagnas cross every sign within the day (the time-based upagrahas: time_upagraha_keys)
            keys.update("vargas.%s.%s.sign" % (K, X) for X in SWEEPING_POINTS)
            keys.update("vargas.%s.%s.sameAsD1" % (K, X) for X in SWEEPING_POINTS)
            keys.add("vargas.vargottama.%s.As" % K)
            for X in SPECIAL_POINTS:
                keys.add("vargas.vargottama.%s.%s" % (K, X))
    keys.add("vargas.shashtiamsa.As")
    keys.add("vargas.shashtiamsa.As.nature")  # the nature alone (ruling W14): the Lagna crosses both natures
    for X in SPECIAL_POINTS:
        keys.add("vargas.shashtiamsa.%s" % X)

    # Sun-based upagrahas in the varga charts (their arcs)
    for K in vkeys:
        for X in UPAGRAHAS:
            if walk_flag(up_arcs[X], partition_varga(K), varga_sign_part(K)):
                keys.add("vargas.%s.%s" % (K, X))
            if K != "D1" and walk_flag(up_arcs[X], partition_varga(K), lambda x, K=K: vg.varga_sign(x, K)):
                keys.add("vargas.%s.%s.sign" % (K, X))
            if K != "D1" and walk_flag(up_arcs[X], partition_varga(K), lambda x, K=K: sign_idx(x) == vg.varga_sign(x, K)):
                keys.add("vargas.%s.%s.sameAsD1" % (K, X))

    # vargottama and shashtiamsa of the grahas
    for K in vkeys:
        if K == "D1":
            continue
        for P in PLANET_IDS:
            if walk_flag(arcs[P], partition_varga(K), lambda x, K=K: sign_idx(x) == vg.varga_sign(x, K)):
                keys.add("vargas.vargottama.%s.%s" % (K, P))
    for P in PLANET_IDS:
        if walk_flag(arcs[P], partition_equal(60), shashtiamsa_number):
            keys.add("vargas.shashtiamsa.%s" % P)
        if walk_flag(arcs[P], partition_equal(60), shashtiamsa_nature):
            keys.add("vargas.shashtiamsa.%s.nature" % P)

    # vimśopaka and amśa groups: some vargas.<K>.<P> or vargas.<K>.<P>.dignity of a scheme varga (the dignity keys are in
    # the dump families above)
    d1_walk = {P: walk_flag(arcs[P], partition_d1(P, scope), d1_class(P, scope)) for P in SEVEN}
    if any(varga_flag.get((K, P)) or "vargas.%s.%s.dignity" % (K, P) in cond
           for K in vg.SHODASHAVARGA if K in vkeys for P in PLANET_IDS):
        keys.add("vargas.vimshopaka")
        keys.add("vargas.amsaGroups")
    vim_keys = vimshopaka_keys(ctx, arcs, sign_flag)
    detail["vimshopaka"] = vim_keys
    keys.update(vim_keys)

    # dignity (tests a-d) and jagradadi
    dig = dignity_flag(arcs, sign_flag, d1_walk, sky, U0, U1, gs,
                       [k for k in cond if k.startswith("dignity.combustion.") and not k.endswith(".orb")])
    detail["dignity"] = dig
    if any(dig.values()):
        keys.add("dignity")


    out["keys"] = sorted(keys)
    out["upagrahaArcs"] = up_arcs
    return out


def _sign_changes(G, ctx, arcs):
    """UT-7.2 vimśopaka walk, pieces: the instants in (U0, U1) at which graha G's D1 sign changes. The Moon: the UT-5
    sign segments. Another graha: between consecutive stations its λ is monotonic; each sign start 30·g strictly inside
    a piece's range is reached once, found by bisection (STATION_HALVINGS halvings; the new sign holds from it)."""
    if G == "Mo":
        return [seg["start"] for seg in ctx["signs"][1:]]
    lam = ctx["sky"].lon_of(G)
    ends = [ctx["U0"]] + list(arcs[G]["stations"]) + [ctx["U1"]]
    out = []
    for ta, tb in zip(ends, ends[1:]):
        la = lam(ta)

        def u(t, la=la):
            return la + wrap180(lam(t) - la)
        ub = u(tb)
        up = ub > la
        lo, hi = (la, ub) if up else (ub, la)
        g = int(math.floor(lo / 30)) + 1
        while 30 * g < hi:
            B = 30 * g
            x, y = ta, tb
            for _ in range(STATION_HALVINGS):
                m = (x + y) / 2
                if (u(m) >= B) if up else (u(m) < B):
                    y = m
                else:
                    x = m
            out.append((x + y) / 2)
            g += 1
    return out


def _union_partition(keys):
    """UT-7.2 vimśopaka walk, cells: the boundaries of every varga in `keys` (default methods), merged."""
    gens = [partition_varga(K) for K in keys]
    return lambda lo, hi: sorted(set(b for gen in gens for b in gen(lo, hi)))


def vimshopaka_keys(ctx, arcs, sign_flag):
    """UT-7.2 per-graha keys vargas.vimshopaka.<S>.<P>, .grade and vargas.amsaGroups.<S>.<P> (default vargas settings:
    the seven grahas, ownOrRelationship, no horā rule, santhanamTable, bphs4, ownExaltMt). Evaluated on every piece and
    cell, with no shortcut through the coarse keys."""
    sky, U0, U1 = ctx["sky"], ctx["U0"], ctx["U1"]
    cells = _union_partition(vg.SHODASHAVARGA)
    values = {}

    def add(key, v):
        values.setdefault(key, set()).add(v)
    cuts = sorted(set(t for G in SEVEN if sign_flag[G] for t in _sign_changes(G, ctx, arcs) if U0 < t < U1))
    ends = [U0] + cuts + [U1]
    for ta, tb in zip(ends, ends[1:]):
        tm = (ta + tb) / 2
        mid = {G: sky.lon_of(G)(tm) for G in SEVEN}
        for P in SEVEN:
            a = arcs[P] if (ta, tb) == (U0, U1) else graha_arc(sky.lon_of(P), sky.speed_of(P), ta, tb)
            for x in touched_values(a, cells, lambda x: x):
                lons = dict(mid)
                lons[P] = x
                for S in vg.VIMSHOPAKA_WEIGHTS:
                    score, _parts = vg.vimshopaka(P, lons, S)
                    add("vargas.vimshopaka.%s.%s" % (S, P), round(score * 1e6))
                    add("vargas.vimshopaka.%s.%s.grade" % (S, P), vg.vimshopaka_grade(score))
    for P in SEVEN:
        for x in touched_values(arcs[P], cells, lambda x: x):
            signs = {K: vg.varga_sign(x, K) for K in vg.SHODASHAVARGA}
            for S in vg.VIMSHOPAKA_WEIGHTS:
                add("vargas.amsaGroups.%s.%s" % (S, P), len(vg.good_vargas(P, signs, S)))
    return sorted(k for k, v in values.items() if len(v) > 1)


# IR-BT §6 (docs/spec/redesign/IR-BT.md, written from it only; the TypeScript of the package was not read): VA2,
# UnknownTimeResult.vimshopakaDayRange, from the UT-7.2 Viṃśopaka walk under the configured vimśopaka settings.
VIMSHOPAKA_SCHEMES = ["shadvarga", "saptavarga", "dasavarga", "shodasavarga"]  # vargas §7.1, VIMSHOPAKA_SCHEMES order
GRADE_BANDS = {  # vargas §7.3, lowest band first (IR-BT §6.1 "Grades")
    "bphs4": ["notAuspicious", "someGood", "mediocre", "whollyFavourable"],
    "santhanam8": ["Atiheena", "Heena", "Atiswalpa", "Swalpa", "Madhya", "Atimadhya", "Poorna", "Atipoorna"],
}
VIMSHOPAKA_DEFAULTS = {
    "vargas.vimshopaka.saptavargaWeights": "santhanamTable",  # vargas §7.1
    "vargas.vimshopaka.dignityMode": "ownOrRelationship",  # vargas §7.2
    "vargas.vimshopaka.includeNodes": False,
    "vargas.vimshopaka.horaSpecial": False,
    "vargas.vimshopaka.grading": "bphs4",  # vargas §7.3
}
_VIMSHOPAKA_ENUMS = {
    "vargas.vimshopaka.saptavargaWeights": ("santhanamTable", "chapter6Order"),
    "vargas.vimshopaka.dignityMode": ("ownOrRelationship", "exaltMtOwnFull"),
    "vargas.vimshopaka.grading": tuple(GRADE_BANDS),
}


def vimshopaka_settings(overrides=None):
    """VIMSHOPAKA_DEFAULTS, then the current dump case's calc patch, then `overrides` (only these keys are taken from
    it); validated."""
    s = {k: dump_settings.value(k, v) for k, v in VIMSHOPAKA_DEFAULTS.items()}
    for k, v in (overrides or {}).items():
        if k in VIMSHOPAKA_DEFAULTS:
            s[k] = v
    for k, allowed in _VIMSHOPAKA_ENUMS.items():
        if s[k] not in allowed:
            raise ValueError("unknown_time oracle: %s = %r is not one of %r" % (k, s[k], allowed))
    for k in ("vargas.vimshopaka.includeNodes", "vargas.vimshopaka.horaSpecial"):
        if not isinstance(s[k], bool):
            raise ValueError("unknown_time oracle: %s must be a boolean" % k)
    return s


def contribution_order(scheme, saptavarga_weights):
    """The vargas of a scheme in the record's order (IR-BT §6.1 "Contributions"): V §7.1's rows, except the
    santhanamTable Saptavarga, whose weights V §7.1 gives in Santhanam's printed sequence (the Shadvarga order with D7
    appended: D1, D2, D3, D9, D12, D30, D7)."""
    if scheme == "saptavarga" and saptavarga_weights == "santhanamTable":
        return ["D1", "D2", "D3", "D9", "D12", "D30", "D7"]
    return [K for K in vg.SHODASHAVARGA if K in vg.scheme_weights(scheme, saptavarga_weights)]


def vimshopaka_day_range_of(sky, U0, U1, overrides=None):
    """IR-BT §6.1 over the window [U0, U1) of the chart longitudes `sky` (ChartSky): {S: {P: {score: {lo, hi},
    grades, contributions: [{varga, weight, vishwa: {lo, hi}}]}}} for every scheme (VIMSHOPAKA_SCHEMES order) and graha
    with a record (the seven; Rahu and Ketu too under includeNodes), in CANON order.

    The evaluations are the UT-7.2 walk's: the pieces of d1_pieces (cut where one of the seven changes D1 sign, the
    seven D1 signs read at each piece's midpoint), P's arc over each piece (piece_arc: its ends and the window's
    stations inside it), and every cell it touches of the union partition of the sixteen Shodashavarga vargas (the
    members of the four schemes). Every method these vargas can be configured with keeps their equal parts, so the
    default partitions are the cells. At each cell midpoint x: vargas §7.2-§7.3 with each varga's sign under its
    configured method (sensitivity.varga_sign), d1x = d1 and, for one of the seven, d1x[P] = the sign of x.
    score = n / 40 with n the nearest integer to 40·score (exact: IR-BT Q13); the grades of the scores taken, lowest
    band first; the vishwa extremes per varga, in the record's order (contribution_order)."""
    import sensitivity as sn  # imported here, as indeterminate's polar rule is: sensitivity imports this module
    vs = vimshopaka_settings(overrides)
    sens = sn.sens_settings({k: v for k, v in (overrides or {}).items() if k in sn.SENS_DEFAULTS})
    mode, hora = vs["vargas.vimshopaka.dignityMode"], vs["vargas.vimshopaka.horaSpecial"]
    grading = vs["vargas.vimshopaka.grading"]
    ctx = {"sky": sky, "U0": U0, "U1": U1, "signs": moon_signs(sky, U0, U1)}
    arcs = {P: graha_arc(sky.lon_of(P), sky.speed_of(P), U0, U1) for P in PLANET_IDS}
    sign_flag = {P: (len(ctx["signs"]) > 1) if P == "Mo" else walk_flag(arcs[P], PARTITION_SIGNS, sign_idx)
                 for P in SEVEN}
    grahas = PLANET_IDS if vs["vargas.vimshopaka.includeNodes"] else SEVEN
    weights = {S: vg.scheme_weights(S, vs["vargas.vimshopaka.saptavargaWeights"]) for S in VIMSHOPAKA_SCHEMES}
    members = {S: contribution_order(S, vs["vargas.vimshopaka.saptavargaWeights"]) for S in VIMSHOPAKA_SCHEMES}
    cells = _union_partition(vg.SHODASHAVARGA)
    scores = {(S, P): set() for S in VIMSHOPAKA_SCHEMES for P in grahas}
    vishwas = {P: {K: set() for K in vg.SHODASHAVARGA} for P in grahas}
    for ta, tb, mid in d1_pieces(ctx, arcs, sign_flag):
        d1 = {G: sign_idx(x) for G, x in mid.items()}
        for P in grahas:
            for x in touched_values(piece_arc(ctx, arcs, P, ta, tb), cells, lambda x_: x_):
                d1x = dict(d1)
                if P in SEVEN:
                    d1x[P] = sign_idx(x)
                v = {K: vg.vishwa(P, vg.varga_dignity(P, sn.varga_sign(x, K, sens), d1x), K, x, mode, hora)
                     for K in vg.SHODASHAVARGA}
                for K in vg.SHODASHAVARGA:
                    vishwas[P][K].add(v[K])
                for S in VIMSHOPAKA_SCHEMES:
                    score = sum(weights[S][K] * v[K] / 20.0 for K in members[S])
                    scores[(S, P)].add(int(round(40 * score)))
    out = {}
    for S in VIMSHOPAKA_SCHEMES:
        out[S] = {}
        for P in grahas:
            ns = sorted(scores[(S, P)])
            grades = sorted({vg.vimshopaka_grade(n / 40, grading) for n in ns}, key=GRADE_BANDS[grading].index)
            out[S][P] = {"score": {"lo": ns[0] / 40, "hi": ns[-1] / 40}, "grades": grades,
                         "contributions": [{"varga": K, "weight": weights[S][K],
                                            "vishwa": {"lo": min(vishwas[P][K]), "hi": max(vishwas[P][K])}}
                                           for K in members[S]]}
    return out


def vimshopaka_day_range(case):
    """IR-BT §9 "vimshopaka_day_range" of one dump case: VA2 over UT-12's window (case_window) of the case's chart
    bodies (ChartSky under the case's settings), in the dump's shape."""
    s = settings()
    _ymd, U0, U1, _noon = case_window(case)
    sky = ChartSky(s, case["lat"], case["lon"], case.get("alt", 0.0))
    out = {}
    for S, by_graha in vimshopaka_day_range_of(sky, U0, U1).items():
        out[S] = {P: {"score": [r["score"]["lo"], r["score"]["hi"]], "grades": r["grades"],
                      "contributions": [[c["varga"], c["weight"], c["vishwa"]["lo"], c["vishwa"]["hi"]]
                                        for c in r["contributions"]]}
                  for P, r in by_graha.items()}
    return out


def civil_year(t, ctx):
    """Gregorian year of the civil date of t on the chart's clock (yearInfoAt's G); ctx['offsetMinutes'] is the clock
    offset (the working moment's)."""
    jdn = int(math.floor(t + 0.5 + ctx.get("offsetMinutes", 0.0) / 1440.0))
    return int(swe.revjul(float(jdn), swe.GREG_CAL)[0])


def topocentric_changes(sky, U0, U1, ps, moon_arc):
    """UT-7.2 panchanga.topocentric: pada cells on λ_Mo's arc, karaṇa cells (6°) on [E(U0), E(U1)), yoga cells on
    [Y(U0), Y(U1)) (calendar basis); E and Y only increase."""
    if walk_flag(moon_arc, PARTITION_PADAS, pada_global):
        return True
    e0 = norm360(sky.moon(U0) - sky.body(U0, "Su")["lon"])
    e1 = norm360(sky.moon(U1) - sky.body(U1, "Su")["lon"])
    ea = {"kind": "direct", "a": e0, "b": e0 + norm360(e1 - e0)}
    if walk_flag(ea, _uniform(6, 1), lambda x: int(math.floor(x / 6))):
        return True
    with p.basis(ps):
        ys0, ym0 = p.topo_sun_moon(U0, sky.lat, sky.lon, sky.alt)
        ys1, ym1 = p.topo_sun_moon(U1, sky.lat, sky.lon, sky.alt)
    if p.bases_differ(ps):
        with p.basis(p.cal_settings(ps)):
            ys0, ym0 = p.topo_sun_moon(U0, sky.lat, sky.lon, sky.alt)
            ys1, ym1 = p.topo_sun_moon(U1, sky.lat, sky.lon, sky.alt)
    y0, y1 = norm360(ys0 + ym0), norm360(ys1 + ym1)
    ya = {"kind": "direct", "a": y0, "b": y0 + norm360(y1 - y0)}
    return walk_flag(ya, PARTITION_NAKSHATRAS, nak_idx)


def combust_points(sky, ts, flags, cs, P):
    """UT-7.2 test (c), the longitude measure: P's combustion points in time order, as (t, combust). The samples ts
    (t_0 … t_24) with their flags ({P: bool}, avastha.combustion) and, inside each sample step, the zero of P's signed
    elongation e = wrap180(lon_P - lon_Su) where e has opposite nonzero signs at the two samples with |e| < 90 at both
    (rule A, a conjunction: |e| = 0 there, so P is combust iff its orb there is above 0), and the zero of its rate
    r = v_P - v_Su where r has opposite nonzero signs at the two samples (rule B, a greatest elongation: P's flag read
    there), each bisected as a station is (STATION_HALVINGS; the bracket end with t_j's sign is kept; the midpoint of
    the final bracket). Under topocentric settings (sky.topo) rule B reads Mercury's and Venus's r on the state walk's
    STATE_SUBSTEPS equal sub-steps of the step (SCOPE C68): a zero in each sub-step whose ends give r opposite nonzero
    signs, and an inner end where r = 0 (the others' r never turns). cs: the combustion settings (combustion_part)."""
    def er(t):
        b, su = sky.body(t, P), sky.body(t, "Su")
        return wrap180(b["lon"] - su["lon"]), b["speedLon"] - su["speedLon"]

    def zero(a, b, g, s0):
        for _ in range(STATION_HALVINGS):
            m = (a + b) / 2
            if _sign(g(m)) == s0:
                a = m
            else:
                b = m
        return (a + b) / 2

    def flag(z):
        return av.combustion({Q: sky.body(z, Q)["lon"] for Q in SEVEN}, {Q: sky.body(z, Q)["retro"] for Q in SEVEN},
                             cs)[P]
    out = []
    for j, t in enumerate(ts):
        out.append((t, flags[j][P]))
        if j + 1 == len(ts):
            break
        (e0, r0), (e1, r1) = er(t), er(ts[j + 1])
        inner = []
        if e0 != 0 and e1 != 0 and _sign(e0) != _sign(e1) and abs(e0) < 90 and abs(e1) < 90:
            z = zero(t, ts[j + 1], lambda m: er(m)[0], _sign(e0))
            inner.append((z, av.combust_orb(P, sky.body(z, P)["retro"], cs) > 0))
        b = ts[j + 1]
        sub = sky.topo is not None and P in ("Me", "Ve")
        inner_ends = [t + (b - t) * k / STATE_SUBSTEPS for k in range(1, STATE_SUBSTEPS)] if sub else []
        ends = [t] + inner_ends + [b]
        rs = [r0] + [er(m)[1] for m in ends[1:-1]] + [r1]
        for k in range(len(ends) - 1):
            if k > 0 and rs[k] == 0:
                inner.append((ends[k], flag(ends[k])))
            if rs[k] != 0 and rs[k + 1] != 0 and _sign(rs[k]) != _sign(rs[k + 1]):
                z = zero(ends[k], ends[k + 1], lambda m: er(m)[1], _sign(rs[k]))
                inner.append((z, flag(z)))
        out += sorted(inner)
    return out


def station_points(sky, cs, P, stations):
    """UT-7.2 test (c), the longitude measure: P's stations (UT-7.1(a) ST) as combustion points, two readings each, as
    (t, combust): P's flag there with its retrograde flag False and True, so with its direct and its retrograde orb
    (astro-core §7.2, avastha.combustion). They are the flag's values on the station's two sides: |e| is continuous, and
    the orb turns only there. cs: the combustion settings (combustion_part)."""
    out = []
    for t in stations:
        lons = {Q: sky.body(t, Q)["lon"] for Q in SEVEN}
        out += [(t, av.combustion(lons, {P: retro}, cs)[P]) for retro in (False, True)]
    return out


def separation_range(sky, ts, pa, pb):
    """UT-7.2 test (d): (meets, least, greatest) separation |delta| of the pair over the window, delta = wrap180(la - lb)
    of the chart bodies, read at the points E in time order: the samples ts (t_0 … t_24) and, in each step whose
    relative speeds rho = va - vb have opposite nonzero signs, the zero of rho bisected as a station is
    (STATION_HALVINGS; the bracket end with t_j's sign is kept; the midpoint of the final bracket). The pair meets
    where delta has opposite nonzero signs at two consecutive points with |delta| < 90 at both (near 180 it is the
    jump of wrap180); its least separation is then 0."""
    def at(t):
        A, B = sky.body(t, pa), sky.body(t, pb)
        return wrap180(A["lon"] - B["lon"]), A["speedLon"] - B["speedLon"]
    pts = [at(t) for t in ts]
    deltas = []
    for j, (d, r) in enumerate(pts):
        deltas.append(d)
        if j + 1 == len(pts):
            break
        r1 = pts[j + 1][1]
        if r == 0 or r1 == 0 or _sign(r) == _sign(r1):
            continue
        a, b = ts[j], ts[j + 1]
        for _ in range(STATION_HALVINGS):
            m = (a + b) / 2
            if _sign(at(m)[1]) == _sign(r):
                a = m
            else:
                b = m
        deltas.append(at((a + b) / 2)[0])
    meets = any(abs(x) < 90 and abs(y) < 90 and _sign(x) * _sign(y) < 0 for x, y in zip(deltas, deltas[1:]))
    return meets, (0.0 if meets else min(abs(x) for x in deltas)), max(abs(x) for x in deltas)


def yuddha_pairs(sky, ts, gs):
    """UT-7.2 test (d) per pair: the STAR pairs whose least separation over the window (separation_range at the samples
    ts and the turns of the relative speed) is below core.grahaYuddha.maxSeparationDeg, as (a, b, meets, greatest)."""
    mx = gs["core.grahaYuddha.maxSeparationDeg"]
    out = []
    for i, pa in enumerate(dg.STAR):
        for pb in dg.STAR[i + 1:]:
            meets, lo, hi = separation_range(sky, ts, pa, pb)
            if lo < mx:
                out.append((pa, pb, meets, hi))
    return out


# UT-7.2 test (d) bounds (spec text): twice the surveyed maxima of |dβ/dt| (°/d) and |dm/dt| (mag/d), geocentric
YUDDHA_LAT_RATE = {"Ma": 0.17, "Me": 0.7, "Ju": 0.015, "Ve": 0.53, "Sa": 0.017}
YUDDHA_MAG_RATE = {"Ma": 0.071, "Me": 2.7, "Ju": 0.017, "Ve": 0.81, "Sa": 0.083}


def yuddha_keys(sky, U0, U1, gs, ts, comb, cond):
    """UT-7.2 dignity.yuddha.<P>: for each pair test (d) flags, both members unless the pair is inside the orb all window
    (its greatest separation over the samples and turns below maxSeparationDeg, and not meeting unless the victor chain
    reads no longitude), neither member's dignity.combustion.<P> is flagged under excludeCombust (the record reads the
    combust flags then, which can change and return inside one sample step, test (c)) and its outcome is decided
    (yuddha_outcome_moves). The record holds no orb: the orb reaches it only through the combust flags. ts: the samples
    t_0 … t_24; comb: the combust flags at them ({P: bool}, avastha.combustion); cond: the conditional keys so far (the
    combust flag keys)."""
    mx = gs["core.grahaYuddha.maxSeparationDeg"]
    h = (U1 - U0) / 24
    reads_longitude = any(step in ("lesserLongitude", "higherLongitude")
                          for step in dg.VICTOR_CHAINS[gs["core.grahaYuddha.victorRule"]])
    out = set()
    for a, b, meets, greatest in yuddha_pairs(sky, ts, gs):
        inside = greatest < mx and not (meets and reads_longitude)
        flag = gs["core.grahaYuddha.excludeCombust"] and ("dignity.combustion.%s" % a in cond
                                                          or "dignity.combustion.%s" % b in cond)
        if not inside or flag or yuddha_outcome_moves(sky, a, b, gs, ts, comb, h):
            out |= {"dignity.yuddha.%s" % a, "dignity.yuddha.%s" % b}
    return out


def yuddha_outcome_moves(sky, a, b, gs, ts, comb, h):
    """UT-7.2 test (d), a pair inside the orb all window: its astro-core §7.4.5 record without the continuous fields
    (war: winner, loser, rule; exclusion: reason, combustA, combustB) differs between two samples, or some sample is
    close (a victor-chain step up to the deciding one within (rate_a + rate_b)·h of a tie, brightness reached while
    magnitudes are not read, or a samāgama)."""
    rule = gs["core.grahaYuddha.victorRule"]
    reads_mag = rule == "brightness"
    lat_bound = (YUDDHA_LAT_RATE[a] + YUDDHA_LAT_RATE[b]) * h
    mag_bound = (YUDDHA_MAG_RATE[a] + YUDDHA_MAG_RATE[b]) * h
    outcomes = set()
    for t, c in zip(ts, comb):
        body = {p: {"lon": sky.body(t, p)["lon"], "lat": sky.body(t, p)["lat"],
                    "mag": dg.magnitude(t, p) if reads_mag and p in (a, b) else None, "combust": bool(c[p])}
                for p in dg.STAR}
        wars, excluded = dg.graha_yuddha(body, gs)
        war = next((w for w in wars if w["a"] == a and w["b"] == b), None)
        ex = next((e for e in excluded if e["a"] == a and e["b"] == b), None)
        if war is not None:
            outcomes.add(("war", war["winner"], war["loser"], war["rule"]))
            if war["rule"] == "venusAlwaysWins":
                continue
            for step in dg.VICTOR_CHAINS[rule]:
                if step == "northernLatitude" and abs(body[a]["lat"] - body[b]["lat"]) <= lat_bound:
                    return True
                if step == "brightness" and (not reads_mag or abs(body[a]["mag"] - body[b]["mag"]) <= mag_bound):
                    return True
                if step == war["rule"]:
                    break
        elif ex is not None:
            if ex["reason"] == "samagama":
                return True
            outcomes.add(("excluded", ex["reason"], ex["combustA"], ex["combustB"]))
        else:
            raise RuntimeError("the pair %s-%s is inside the orb but has no record" % (a, b))
    return len(outcomes) > 1


def window_signs(arcs, sign_flag, moon_signs, g):
    """The D1 signs graha g can hold in the window: its sign at U0 when bodies.<g>.sign is not flagged; the Moon's
    moonSigns values; otherwise the signs its arc touches (UT-7.1(b) walk over signs)."""
    if not sign_flag[g]:
        return [sign_idx(arcs[g]["startLon"])]
    if g == "Mo":
        return sorted({m["value"] for m in moon_signs})
    return sorted(set(touched_values(arcs[g], PARTITION_SIGNS, sign_idx)))


# ------------------------------------------------------------------------------------------- strength keys (UT-7.2)

SHADBALA_KEYS = ["uchcha", "saptavargaja", "ojayugma", "kendradi", "drekkana", "sthana", "dig", "natonnata", "paksha",
                 "tribhaga", "abda", "masa", "vara", "hora", "ayana", "yuddha", "kala", "cheshta", "naisargika", "drik",
                 "total", "required"]
# the values the birth time always moves while the record exists ("Always"; natonnata.Me and tribhaga.Ju excepted)
SHADBALA_ALWAYS = ["uchcha", "kendradi", "sthana", "dig", "natonnata", "paksha", "tribhaga", "hora", "ayana", "kala",
                   "cheshta", "drik", "total"]


def closed_days(ctx, points):
    """The day walk's points closed under each point's own sunset and next sunrise, each with its Vedic day as the
    chart at that instant reads it: the shift of the clock at the sunrise that began it (UT-10.7, `chart_vara`; at the
    instant when there is none); the window's one shift when the context has no clock. Returns ({t: day}, day_at)."""
    s, U0, U1, lat, lon = ctx["s"], ctx["U0"], ctx["U1"], ctx["lat"], ctx["lon"]
    off, conv = ctx.get("off"), s["core.time.jdConversion"]
    opts = astro.sun_opts(sky_part(s), float(ctx.get("elevation", 0.0) or 0.0))

    def k_at(t):
        return ctx["k"] if off is None else date_line_shift_minutes(off(ti.utc_ms_of(t, conv)), lon)

    def day_at(t):
        S = astro.sunrise_before(t, lat, lon, opts)
        return astro.sun_days(lat, lon, opts, shift=k_at(t if S is None else S)).vedic_day_at(t)

    def inside(t):
        return t is not None and U0 < t < U1

    pts = set(points)
    days = {}
    while True:
        todo = sorted(t for t in pts if t not in days)
        if not todo:
            break
        for t in todo:
            d = days[t] = day_at(t)
            for c in (d["sunset"], d["next_sunrise"]):
                if inside(c):
                    pts.add(c)
    return days, day_at


def time_upagraha_keys(ctx, points, vkeys):
    """UT-7.2 the six time-based upagrahas (jaimini-misc §9.2-§9.4): their record `upagrahas.<u>` and, for K != D1,
    `vargas.<K>.<X>.sign` and `vargas.<K>.<X>.sameAsD1`, decided over the values at the closed day-walk points (one per
    day or night portion the window touches: the record reads only the Vedic day and whether the birth is before its
    sunset). A record that is None at some point (a polar day, §9.4) is the value None. `vargas.<K>.<X>` (the whole
    position, with its continuous varga degree) stays always flagged. Each key only when the working chart (at
    ctx["W"]) has its field."""
    s, lat, lon = ctx["s"], ctx["lat"], ctx["lon"]
    js = dict(jm.DEFAULTS)
    js.update({k: v for k, v in s.items() if k.startswith("jaimini.upagraha.")})
    days, day_at = closed_days(ctx, points)
    astro.set_sid_mode(*ctx["sky"]._sid)  # the chart's sidereal mode (helpers change the global one)

    def records_at(t, d):
        day = {"sunrise": d["sunrise"], "sunset": d["sunset"], "next_sunrise": d["next_sunrise"], "vara": d["vara"],
               "flags": {"dayParts": d["flags"]["day_parts"], "night": d["flags"]["night"]}, "missing": d["missing"]}
        return jm.time_upagrahas_full(t, lat, lon, day, js)[0]
    values = {X: set() for X in TIME_UPAGRAHA_IDS.values()}
    records = {u: set() for u in TIME_UPAGRAHA_IDS}
    for t, d in days.items():
        tu = records_at(t, d)
        for u, X in TIME_UPAGRAHA_IDS.items():
            r = tu[u]
            records[u].add(None if r is None else (r["lon"], r["instant_jd"], r["portion"], r["night"]))
            values[X].add(None if r is None else r["lon"])
    # each key only when the working chart has its field: a point whose record is None at the working moment W (the
    # chart's instant) has no varga position, so no `.sign` or `.sameAsD1` key
    working = records_at(ctx["W"], day_at(ctx["W"])) if ctx.get("W") is not None else None
    out = set()
    for u, X in TIME_UPAGRAHA_IDS.items():
        if len(records[u]) > 1:
            out.add("upagrahas." + u)
        for K in vkeys:
            if K == "D1" or (working is not None and working[u] is None):
                continue
            if len({None if x is None else vg.varga_sign(x, K) for x in values[X]}) > 1:
                out.add("vargas.%s.%s.sign" % (K, X))
            if len({None if x is None else sign_idx(x) == vg.varga_sign(x, K) for x in values[X]}) > 1:
                out.add("vargas.%s.%s.sameAsD1" % (K, X))
    return out


def strength_keys(ctx, arcs, sign_flag, points, wars):
    """UT-7.2 strength keys (the strength keys paragraph), under the default strength settings (the module's settings
    carry no strength leaves): saptavargaja points bphs, temporalBasis d1, moolatrikonaScope d1Degrees, drekkanaOrder
    bphs, sunMoonCheshta bphs, the elapsed ahargana count. `points`: the day walk's points; `wars`: the pairs test (d)
    flags, as yuddha_pairs gives them. The day of an instant is read with the shift of the clock at its sunrise (UT-10.7, `chart_vara`)."""
    s, U0, U1, lon = ctx["s"], ctx["U0"], ctx["U1"], ctx["lon"]
    off, conv = ctx["off"], s["core.time.jdConversion"]

    def k_at(t):
        return date_line_shift_minutes(off(ti.utc_ms_of(t, conv)), lon)

    def inside(t):
        return t is not None and U0 < t < U1

    days, day_at = closed_days(ctx, points)

    def defined(t, d):  # strength §B3.0
        if not d["flags"]["day_parts"] or d["sunrise"] is None or d["sunset"] is None or d["vara"] is None:
            return False
        return t < d["sunset"] or (d["flags"]["night"] and d["next_sunrise"] is not None)

    out = set()

    def flag(c, P):
        out.add("strength.shadbala.%s.%s" % (c, P))
        out.add("strength.shadbala." + c)

    def ishta(P):
        out.add("strength.ishtaKashta." + P)
        out.add("strength.ishtaKashta")

    if "W" in ctx and not defined(ctx["W"], day_at(ctx["W"])):
        return out  # the working chart has no Ṣaḍbala record (the `strength` key covers it)
    if not all(defined(t, d) for t, d in days.items()):
        for P in SEVEN:
            for c in SHADBALA_KEYS + ["saptavargaja." + V for V in st.SAPTAVARGAS]:
                flag(c, P)
            ishta(P)
        out.update(("strength.ahargana", "strength.moonPakshaBenefic"))
        return out
    for P in SEVEN:
        for c in SHADBALA_ALWAYS:
            if (c, P) not in (("natonnata", "Me"), ("tribhaga", "Ju")):
                flag(c, P)
        ishta(P)
        if walk_flag(arcs[P], partition_equal(9), lambda x, P=P: st.ojayugma_bala(P, x)):
            flag("ojayugma", P)
        if walk_flag(arcs[P], partition_equal(3), lambda x, P=P: st.drekkana_bala(P, x)):
            flag("drekkana", P)
    # Saptavargaja, in time order: on each piece of d1_pieces (the seven D1 signs constant; temporalBasis d1 reads the
    # lord's D1 sign), the seven vargas' Parashari parts cut at P's moolatrikona degrees, at the midpoint of every cell
    # P's arc over the piece touches, with the piece's longitudes for the others. The total (Wave 2A residue, ruling
    # W14): the sum of the seven scores on each such cell, so parts that change at one instant and cancel leave it
    pieces = d1_pieces(ctx, arcs, sign_flag)
    for P in SEVEN:
        ms, mlo, mhi = st.MOOLATRIKONA[P]
        mt_cuts = _sign_aligned(lambda s_, ms=ms, mlo=mlo, mhi=mhi:
                                [0] + [b for b in (mlo, mhi) if 0 < b < 30] if s_ == ms else [0])
        cells = union_partitions([partition_varga(V) for V in st.SAPTAVARGAS] + [mt_cuts])
        values = [set() for _ in st.SAPTAVARGAS]
        totals = set()
        for ta, tb, lons in pieces:
            for x in touched_values(piece_arc(ctx, arcs, P, ta, tb), cells, lambda x_: x_):
                sid = dict(lons)
                sid[P] = x
                scores = st.saptavargaja_scores(P, sid)
                totals.add(sum(scores))
                for i, score in enumerate(scores):
                    values[i].add(score)
        for i, V in enumerate(st.SAPTAVARGAS):
            if len(values[i]) > 1:
                flag("saptavargaja." + V, P)
        if len(totals) > 1:
            flag("saptavargaja", P)
    # Abda and Masa: the lords on each piece between the turns of floor(t + 0.5 + lon/360) + k (k's turns bisected
    # between the samples where it differs)
    cuts = set()
    n = int(math.floor(U0 + 0.5 + lon / 360.0))
    while n - 0.5 - lon / 360.0 < U1:
        if inside(n - 0.5 - lon / 360.0):
            cuts.add(n - 0.5 - lon / 360.0)
        n += 1
    ts = [t for t, _l, _v in arcs["Su"]["samples"]]
    for a, b in zip(ts, ts[1:]):
        ka = k_at(a)
        if k_at(b) == ka:
            continue
        for _ in range(STATION_HALVINGS):
            m = (a + b) / 2
            if k_at(m) == ka:
                a = m
            else:
                b = m
        cuts.add(b)
    ends = [U0] + sorted(cuts) + [U1]
    lords = [st.abda_masa_lords((x + y) / 2, lon, k_at((x + y) / 2)) for x, y in zip(ends, ends[1:])]
    for i, c in enumerate(("abda", "masa")):
        held = {lp[i] for lp in lords}
        if len(held) > 1:
            for P in held:
                flag(c, P)
    # the context (exact): the elapsed Ahargana on the same pieces; the Moon's own Paksha value, whose elongation
    # e = norm360(Mo - Su) increases through the window and turns at 84 and 264 (ramanAshtami) or 180 and 360 (byNature)
    if len({st.ahargana((x + y) / 2, lon, k_at((x + y) / 2)) for x, y in zip(ends, ends[1:])}) > 1:
        out.add("strength.ahargana")
    mode = s["strength.shadbala.paksha.moonMode"]
    if mode != "alwaysBenefic":
        sky = ctx["sky"]

        def elong(t):
            return norm360(sky.body(t, "Mo")["lon"] - sky.body(t, "Su")["lon"])
        e0 = elong(U0)
        turns = (st.ASHTAMI_START, st.ASHTAMI_END) if mode == "ramanAshtami" else (180.0, 360.0)
        b = next((x for x in turns if e0 < x), turns[0])
        if transition_after(elong, b, U0) < U1:
            out.add("strength.moonPakshaBenefic")
    # Vara: the lords of the days of the walk's points; Yuddha: the members of a pair that comes within the orb
    vara = {d["vara_lord"] for d in days.values()}
    if len(vara) > 1:
        for P in vara:
            flag("vara", P)
    for a, b, _meets, _greatest in wars:
        flag("yuddha", a)
        flag("yuddha", b)
    return out


def union_partitions(parts):
    """The common refinement of sign-aligned partitions: every boundary of every one of them, merged."""
    return lambda lo, hi: sorted(set(b for gen in parts for b in gen(lo, hi)))


def d1_pieces(ctx, arcs, sign_flag):
    """UT-7.2 vimśopaka walk, pieces: [(ta, tb, lons)] of [U0, U1) cut at every instant at which one of the seven
    grahas changes D1 sign (_sign_changes), with the seven longitudes at each piece's midpoint (their D1 signs hold on
    the whole piece)."""
    return pieces_between(ctx, [t for G in SEVEN if sign_flag[G] for t in _sign_changes(G, ctx, arcs)])


def pieces_between(ctx, cuts):
    """The pieces [(ta, tb, lons)] of [U0, U1) between the instants of `cuts` inside it, with the seven longitudes at
    each piece's midpoint."""
    U0, U1, sky = ctx["U0"], ctx["U1"], ctx["sky"]
    ends = [U0] + sorted(set(t for t in cuts if U0 < t < U1)) + [U1]
    return [(ta, tb, {G: sky.lon_of(G)((ta + tb) / 2) for G in SEVEN}) for ta, tb in zip(ends, ends[1:])]


def piece_arc(ctx, arcs, P, ta, tb):
    """UT-7.2 vimśopaka walk: P's UT-7.1(a) arc over [ta, tb] from its longitude at the two ends and the window's
    stations inside (the whole window: the window's arc), in touched_values' form."""
    if (ta, tb) == (ctx["U0"], ctx["U1"]):
        return arcs[P]
    lam = ctx["sky"].lon_of(P)
    l0 = lam(ta)

    def u(x):
        return l0 + wrap180(x - l0)
    u0, u1 = l0, u(lam(tb))
    stations = [t for t in arcs[P]["stations"] if ta < t < tb]
    if not stations and u1 > u0:
        return {"kind": "direct", "a": u0, "b": u1}
    if not stations and u1 < u0:
        return {"kind": "retro", "a": u1, "b": u0}
    us = [u0, u1] + [u(lam(t)) for t in stations]
    return {"kind": "closed", "a": min(us), "b": max(us)}


def varga_dignity_keys(ctx, arcs, sign_flag, gs, vkeys):
    """UT-7.2 vargas.<K>.<P>.dignity (ruling W14), in time order: on each piece of d1_pieces, the vargas §1.5.2 display
    of vargaDignity(P, varga sign of x, d1, x if K = D1) at the midpoint x of every cell P's arc over the piece touches
    in the walk over K's parts, cut for the seven at P's D1 partition, with d1 the piece's D1 signs and d1[P] = the
    sign of x. The keys whose label takes more than one value."""
    scope = gs["jaimini.dignity.exaltationScope"]
    pieces = [(ta, tb, {G: sign_idx(x) for G, x in lons.items()}) for ta, tb, lons in d1_pieces(ctx, arcs, sign_flag)]
    out = set()
    for K in vkeys:
        for P in PLANET_IDS:
            part = union_partitions([partition_varga(K), partition_d1(P, scope)]) if P in SEVEN else partition_varga(K)
            labels = set()
            for ta, tb, d1 in pieces:
                for x in touched_values(piece_arc(ctx, arcs, P, ta, tb), part, lambda x_: x_):
                    signs = dict(d1)
                    if P in SEVEN:
                        signs[P] = sign_idx(x)
                    labels.add(vg.varga_dignity(P, vg.varga_sign(x, K), signs, gs, x if K == "D1" else None)["display"])
            if len(labels) > 1:
                out.add("vargas.%s.%s.dignity" % (K, P))
    return out


def lat_range(sky, P, arc):
    """UT-7.1(a) latitude range (UT-8 latLo, latHi): beta at the arc's samples and, in each step whose latitude speeds
    have opposite nonzero signs, at the turn bisected as a station is. The nodes: 0 and 0 (astro-core §2.7)."""
    if P in ("Ra", "Ke"):
        return 0.0, 0.0
    ts = [t for t, _l, _v in arc["samples"]]
    lats = [sky.body(t, P)["lat"] for t in ts]
    vs = [sky.body(t, P)["speedLat"] for t in ts]
    seen = list(lats)
    for j in range(len(ts) - 1):
        if vs[j] == 0 or vs[j + 1] == 0 or _sign(vs[j]) == _sign(vs[j + 1]):
            continue
        a, b = ts[j], ts[j + 1]
        for _ in range(STATION_HALVINGS):
            m = (a + b) / 2
            if _sign(sky.body(m, P)["speedLat"]) == _sign(vs[j]):
                a = m
            else:
                b = m
        seen.append(sky.body((a + b) / 2, P)["lat"])
    return min(seen), max(seen)


def jagradadi_state(P, x, signs, gs):
    """jaimini-misc §11.2 through the §2.4 label (dignity.dignity with the profile's mode, scope and node scheme)."""
    ns = gs["jaimini.dignity.nodeScheme"]
    lab = dg.dignity(P, x, signs, gs["jaimini.dignity.relationshipMode"], gs["jaimini.dignity.exaltationScope"], ns)
    ds = dg.dignity_signs(P, ns)
    if lab in (dg.EXALTED, dg.MOOLATRIKONA, dg.OWN_SIGN) or (ds is not None and sign_idx(x) == ds[0]):
        return "JAGRAT"
    if lab in (dg.GREAT_FRIEND, dg.FRIEND, dg.NEUTRAL):
        return "SWAPNA"
    if lab in (dg.ENEMY, dg.GREAT_ENEMY, dg.DEBILITATED):
        return "SUSHUPTI"
    return "UNDEFINED"


def jagradadi_keys(arcs, sign_flag, moon_signs, gs):
    """UT-7.2 avasthas.jagradadi.<P>: the state at the midpoint of every cell of P's D1 partition (the signs for the
    nodes) its arc touches, with the D1 signs at U0, except that under panchadha the lord L != P of the cell's sign
    takes every sign it can hold (window_signs). The grahas whose state takes more than one value."""
    mode = gs["jaimini.dignity.relationshipMode"]
    working = {g: sign_idx(arcs[g]["startLon"]) for g in PLANET_IDS}
    out = []
    for P in PLANET_IDS:
        part = partition_d1(P, gs["jaimini.dignity.exaltationScope"]) if P in SEVEN else PARTITION_SIGNS
        vals = set()
        for x in touched_values(arcs[P], part, lambda x_: x_):
            L = dg.LORD[sign_idx(x)]
            alts = window_signs(arcs, sign_flag, moon_signs, L) if P in SEVEN and mode == "panchadha" and L != P \
                else [working[L]]
            for sl in alts:
                sg = dict(working)
                sg[L] = sl
                vals.add(jagradadi_state(P, x, sg, gs))
        if len(vals) > 1:
            out.append(P)
    return out


def pd3_partition(P):
    """jaimini-misc §11.3.5 cells of P: the signs cut at P's portion bounds and at every part start of the PD ṣaḍvarga
    (D2, D3, D9, D12, D30 by the default rules, which partition_varga implements)."""
    parts = [partition_varga(K) for K, _w in av.SHADVARGA]
    breaks = {}
    for kind in ("exalt", "mt", "own"):
        for sg, lo, hi in av.PD_PORTIONS[P][kind]:
            for b in (lo, hi):
                if 0 < b < 30:
                    breaks.setdefault(sg, set()).add(b)
    parts.append(_sign_aligned(lambda s_: [0] + sorted(breaks.get(s_, ()))))

    def gen(lo, hi):
        return sorted({b for part in parts for b in part(lo, hi)})
    return gen


def deeptadi_state(scheme, P, x, k, mode):
    """jaimini-misc §11.3.1 record (key, ruleId, restsOnVargaTest) of P at x under one combination k of the inputs."""
    s_ = sign_idx(x)
    L = dg.LORD[s_]
    rel = av.relation(P, s_, k["signs"][L], L, mode)
    if scheme == "bphs45":
        malco = [q for q in PLANET_IDS if q != P and k["signs"][q] == s_ and (q in ("Ra", "Ke") or k["nat"][q] == av.MALEFIC)]
        r = av.bphs45_state(P, x, rel, malco, k["combust"])
        return r["key"], r["ruleId"], False
    r = av.pd3_state(P, x, rel, k["retro"], k["defeated"], k["combust"], k["nat"])
    return r["key"], r["ruleId"], r["restsOnVargaTest"]


def deeptadi_keys(arcs, sign_flag, moon_signs, s, cond, comb0, sky, U0):
    """UT-7.2 avasthas.deeptadi.<P> (P of Su..Sa): P's state at the midpoint of every cell its arc touches (signs under
    bphs45, pd3_partition under phaladeepika3), under every combination of the values the other jaimini-misc §11.3.2
    inputs can take: combust both if dignity.combustion.<P> is flagged, retro both if P's arc holds a station, defeated
    both if dignity.yuddha.<P> is flagged, the Moon's and Mercury's natures both if natures.Mo / natures.Me is flagged,
    another graha's sign every window_signs value where rel (the cell's lord, panchadha) or malCo (bphs45) reads it.
    The values at U0 otherwise (constant). The grahas whose state takes more than one value."""
    a_s = av.settings({k: s[k] for k in av.DEFAULTS if k in s})
    scheme = a_s["jaimini.avastha.deeptadiScheme"]
    mode = a_s["jaimini.dignity.relationshipMode"]
    pd = scheme == "phaladeepika3"
    lons0 = {g: sky.body(U0, g)["lon"] for g in PLANET_IDS}
    nat0 = av.natures(lons0, a_s["strength.common.mercuryRule"], a_s["strength.common.mercuryTieRule"],
                      a_s["strength.common.nodesCountForMercury"])
    mag = (lambda q: dg.magnitude(U0, q)) if a_s["core.grahaYuddha.victorRule"] == "brightness" else None
    wars, _excl = av.yuddha(lons0, {g: sky.body(U0, g)["lat"] for g in PLANET_IDS}, comb0, mag, a_s)
    losers = {w["loser"] for w in wars}
    working = {g: sign_idx(lons0[g]) for g in PLANET_IDS}
    signs_of = {g: window_signs(arcs, sign_flag, moon_signs, g) for g in PLANET_IDS}
    out = []
    for P in SEVEN:
        xs = touched_values(arcs[P], pd3_partition(P) if pd else PARTITION_SIGNS, lambda x_: x_)
        cell_signs = {sign_idx(x) for x in xs}
        combos = [{"signs": dict(working), "nat": dict(nat0), "combust": bool(comb0[P]),
                   "retro": P in dg.STAR and bool(sky.body(U0, P)["retro"]), "defeated": P in losers}]

        def expand(opts, field, sub=None):
            out_ = []
            for k in combos:
                for v in opts:
                    k2 = dict(k, signs=dict(k["signs"]), nat=dict(k["nat"]))
                    if sub is None:
                        k2[field] = v
                    else:
                        k2[field][sub] = v
                    out_.append(k2)
            return out_
        if "dignity.combustion.%s" % P in cond:
            combos = expand((False, True), "combust")
        if pd and P in dg.STAR and arcs[P]["stations"]:
            combos = expand((False, True), "retro")
        if pd and "dignity.yuddha.%s" % P in cond:
            combos = expand((False, True), "defeated")
        for g in ("Mo", "Me"):
            if "natures.%s" % g in cond:
                combos = expand((av.BENEFIC, av.MALEFIC), "nat", g)
        for g in PLANET_IDS:
            gs_ = signs_of[g]
            if g == P or len(gs_) < 2:
                continue
            lord = mode == "panchadha" and any(dg.LORD[c] == g for c in cell_signs)
            co = not pd and any(c in cell_signs for c in gs_)
            if lord or co:
                combos = expand(gs_, "signs", g)
        vals = {deeptadi_state(scheme, P, x, k, mode) for x in xs for k in combos}
        if len(vals) > 1:
            out.append(P)
    return out


def dignity_flag(arcs, sign_flag, d1_walk, sky, U0, U1, gs, comb_keys):
    """UT-7.2 `dignity` tests (a) - (d). comb_keys: the flagged dignity.combustion.<P> keys (test (c): a combust flag
    that changes and returns inside one sample step flags its graha's key)."""
    a = any(sign_flag[P] for P in PLANET_IDS)
    b = any(d1_walk.values())
    lons0 = {P: sky.body(U0, P)["lon"] for P in PLANET_IDS}
    lons1 = {P: sky.body(U1, P)["lon"] for P in PLANET_IDS}
    r0 = {P: sky.body(U0, P)["retro"] for P in PLANET_IDS}
    r1 = {P: sky.body(U1, P)["retro"] for P in PLANET_IDS}
    c0 = dg.combustion(lons0, r0, gs)
    c1 = dg.combustion(lons1, r1, gs)
    c = any(c0[P]["combust"] != c1[P]["combust"] for P in PLANET_IDS)
    if gs["core.combustion.useRetrogradeOrbs"] and (arcs["Me"]["stations"] or arcs["Ve"]["stations"]):
        c = True
    if comb_keys:
        c = True
    # (d) some eligible pair's least separation over the samples and the turns of its relative speed is below the orb
    d = bool(yuddha_pairs(sky, [t for t, _l, _v in arcs["Su"]["samples"]], gs))
    return {"a": a, "b": b, "c": c, "d": d}


def exalted_of(P, gs):
    """IR-BT §6.3 exalted(P, x): jaimini-misc §2.4 inExaltation(P, s, x − 30 s) with s = floor(x/30), under the
    settings' exaltationScope (the seven: the Moon only Ta [0°, 3°) and Mercury only Vi [0°, 15°) under bphsSplit) and
    nodeScheme (Ra, Ke: s is the node's exaltation sign, whatever the scope; never under 'none')."""
    scope, ns = gs["jaimini.dignity.exaltationScope"], gs["jaimini.dignity.nodeScheme"]

    def val(x):
        s_ = int(math.floor(x / 30))
        return dg.in_exaltation(P, s_, x - 30 * s_, scope, ns)
    return val


def exalted_keys(arcs, gs):
    """UT-7.2 `dignity.<P>.exalted` (IR-BT §6.3; SCOPE C98, 2026-12-15): UT-7.1(b)'s cell walk over P's arc with
    val = exalted(P, x) at the midpoint of every touched cell, on P's D1 partition for the seven (the sign starts and
    the jaimini-misc §2.2 degree breaks, among them the Moon's Ta 3° and Mercury's Vi 15° under bphsSplit) and on the
    signs for Ra and Ke; exalted is constant on each such cell. The keys whose walk gives both values."""
    scope = gs["jaimini.dignity.exaltationScope"]
    return {"dignity.%s.exalted" % P for P in PLANET_IDS
            if walk_flag(arcs[P], partition_d1(P, scope) if P in SEVEN else PARTITION_SIGNS, exalted_of(P, gs))}


def _adv(P, lam):
    d = vg.split_longitude(lam)[1]
    return 30 - d if P == "Ra" else d


def mercury_flag(arcs, sign_flag, natures_mo, sky, U0, fs, moon_signs):
    """UT-7.2 `natures.Me` tests (i) - (iii). (i), Wave 2A close: Mercury's own sign moves, or a graha that counts as
    its co-tenant (Ra and Ke only under nodesCountForMercury) moves sign and lies in Mercury's sign at some instant:
    the Moon by its UT-5 sign segments, another graha by the signs its arc touches (UT-7.1(b) walk over signs)."""
    lons = {P: arcs[P]["startLon"] for P in PLANET_IDS}
    me_sign = sign_idx(lons["Me"])
    nodes = fs["strength.common.nodesCountForMercury"]

    def touches(g):
        if g == "Mo":
            return any(m["value"] == me_sign for m in moon_signs)
        return me_sign in touched_values(arcs[g], PARTITION_SIGNS, sign_idx)
    i_ = sign_flag["Me"] or any(sign_flag[g] and touches(g) for g in PLANET_IDS
                                if g != "Me" and (nodes or g not in ("Ra", "Ke")))
    ii = sign_idx(lons["Mo"]) == me_sign and natures_mo
    iii = False
    if fs["strength.common.mercuryRule"] == "majority" and fs["strength.common.mercuryTieRule"] == "nearest":
        nodes = fs["strength.common.nodesCountForMercury"]
        co = [g for g in PLANET_IDS if g != "Me" and (nodes or g not in ("Ra", "Ke")) and sign_idx(lons[g]) == me_sign]
        mo = fn.moon_nature(lons)
        nat = {g: (mo if g == "Mo" else fn._FIXED[g][0]) for g in co}
        b = sum(1 for g in co if nat[g] == fn.BENEFIC)
        m = sum(1 for g in co if nat[g] == fn.MALEFIC)
        iii = b == m and b > 0
    return {"i": i_, "ii": ii, "iii": iii}


# ------------------------------------------------------------------- yogas §4.1 (the catalog's facts over the window)


def _bisect_reach(ta, tb, x_reached):
    """The instant in (ta, tb) from which the monotone predicate x_reached(t) holds (STATION_HALVINGS halvings)."""
    x, y = ta, tb
    for _ in range(STATION_HALVINGS):
        m = (x + y) / 2
        if x_reached(m):
            y = m
        else:
            x = m
    return (x + y) / 2


def yoga_window(sky, arcs, U0, U1, lat, lon, s):
    """yogas §4.1: the cuts of the window and the facts' instants. Cuts: each start of a Lagna sign (stable Lagna,
    astro-core §1.4.4: L_j + norm360(L(t) - L_j) increases on [t_j, t_j+1], bisection); each boundary of a graha's
    cells (sign starts; for the seven, the D1 partition breaks of jaimini-misc §2.2 and the equal D9 parts) crossed on
    a piece of its arc between stations (λ monotonic there); the Moon's pakṣa turn (elongation 180 or 360); each change
    of a combust flag that the catalog reads (yogas.COMBUST_READ; the other flags are read at the midpoints and can
    change inside a segment, but no rule reads them) between consecutive instants of the graha's combustion points
    (UT-7.2 test (c), combust_points) and its stations (one orb holds there and the flag changes at most once), and
    those stations. Returns {"points": [(lagna_lon, lons, retro)]
    at the midpoints of the segments, "lagnaFree": the Lagna is not stable} (the input of yogas.window_presence)."""
    import sensitivity as sens  # the oracle's AC §1.4.4 polar rule
    ts = [U0 + j * (U1 - U0) / SAMPLES for j in range(SAMPLES)] + [U1]
    cuts = []

    def lagna_at(t):
        astro.set_sid_mode(*sky._sid)  # the chart's sidereal mode (helpers change the global one)
        return astro.lagna(t, lat, lon)
    stable = sens.lagna_computed_at(U0, lat) and sens.lagna_computed_at(U1, lat)
    if stable:
        for ta, tb in zip(ts, ts[1:]):
            la = lagna_at(ta)

            def u(t, la=la):
                return la + norm360(lagna_at(t) - la)
            ub = u(tb)
            g = int(math.floor(la / 30)) + 1
            while 30 * g <= ub:  # a start reached exactly at t_j+1 is cut here (the next step starts on it)
                cuts.append(_bisect_reach(ta, tb, lambda t, B=30 * g, u=u: u(t) >= B))
                g += 1
    scope = graha_part(s)["jaimini.dignity.exaltationScope"]
    for P in PLANET_IDS:
        if P in SEVEN:
            d1, d9 = partition_d1(P, scope), partition_equal(9)

            def cells(lo, hi, d1=d1, d9=d9):
                return sorted(set(d1(lo, hi)) | set(d9(lo, hi)))
        else:
            cells = PARTITION_SIGNS
        lam = sky.lon_of(P)
        ends = [U0] + list(arcs[P]["stations"]) + [U1]
        for ta, tb in zip(ends, ends[1:]):
            la = lam(ta)

            def u(t, la=la, lam=lam):
                return la + wrap180(lam(t) - la)
            ub = u(tb)
            up = ub > la
            lo, hi = min(la, ub), max(la, ub)
            for B in cells(lo, hi):
                if lo < B < hi:
                    cuts.append(_bisect_reach(ta, tb, (lambda t, B=B, u=u: u(t) >= B) if up
                                              else (lambda t, B=B, u=u: u(t) < B)))

    def elong(t):
        return norm360(sky.body(t, "Mo")["lon"] - sky.body(t, "Su")["lon"])
    cuts.append(transition_after(elong, 180 if elong(U0) < 180 else 360, U0))
    cs = combustion_part(s)

    def combust_at(t):
        return av.combustion({P: sky.body(t, P)["lon"] for P in SEVEN}, {P: sky.body(t, P)["retro"] for P in SEVEN}, cs)
    flags = [combust_at(t) for t in ts]
    for P in yg.COMBUST_READ:
        cuts += arcs[P]["stations"]
        cpts = sorted(combust_points(sky, ts, flags, cs, P) + [(st, combust_at(st)[P]) for st in arcs[P]["stations"]])
        for (ta, c0), (tb, c1) in zip(cpts, cpts[1:]):
            if c0 != c1:
                cuts.append(_bisect_reach(ta, tb, lambda t, P=P, c0=c0: combust_at(t)[P] != c0))
    ends = [U0] + sorted({t for t in cuts if U0 < t < U1}) + [U1]
    points = []
    for ta, tb in zip(ends, ends[1:]):
        t = (ta + tb) / 2
        points.append((lagna_at(t), {P: sky.body(t, P)["lon"] for P in PLANET_IDS},
                       {P: sky.body(t, P)["retro"] for P in PLANET_IDS}))
    return {"points": points, "lagnaFree": not stable}


# ---------------------------------------------------------------------------------------- one input (UT-1 … UT-9)


# ------------------------------------------------------------------------------------- state walk (UT-7.1(d))

STATE_SUBSTEPS = 6  # UT-7.1(d) Grid: each step of the samples cut into six equal sub-steps
STATE_HALVINGS = 50  # UT-7.1(d) Cuts: 50 bisection halvings
STATE_EPS = 1e-9  # UT-7.2 arudhas row: the places at ta + 1e-9 and tb - 1e-9
# display §9.2 (BPHS 26.2-5): the quarter grades by house from the graha, for the seven; the 7th and the special
# aspects of jaimini-misc §4.1 are full; the nodes take their drishti.nodes aspects (default seventhOnly) at full grade
QUARTER_GRADES = {3: 0.25, 10: 0.25, 5: 0.5, 9: 0.5, 4: 0.75, 8: 0.75}


def varga_sign_of(x, K):
    return sign_idx(x) if K == "D1" else vg.varga_sign(x, K)


class StateWalk:
    """UT-7.1(d) on one window: the interpolants u_P, the grid, the crossings, the states of a varga and Λ."""

    def __init__(self, ctx, arcs):
        self.U0, self.U1 = ctx["U0"], ctx["U1"]
        self.lat, self.lon = ctx["lat"], ctx["lon"]
        self.sky = ctx["sky"]
        self.arcs = arcs
        self.ts = [t for t, _l, _v in arcs["Su"]["samples"]]
        self.knots = {}
        for P in PLANET_IDS:
            smp = arcs[P]["samples"]
            l0 = smp[0][1]
            # each sample's λ unwrapped as in (a) (l0 + wrap180(λ - l0)), and its speed
            self.knots[P] = ([l0 + wrap180(lam - l0) for _t, lam, _v in smp], [v for _t, _l, v in smp])
        self._houses = {}
        self._flips = None
        self._states = {}

    def u(self, P, t):
        """The cubic Hermite interpolant of P's unwrapped longitude through the samples."""
        ts = self.ts
        j = min(max(bisect.bisect_right(ts, t) - 1, 0), len(ts) - 2)
        t0, h = ts[j], ts[j + 1] - ts[j]
        x = (t - t0) / h
        us, vs = self.knots[P]
        return ((2 * x ** 3 - 3 * x ** 2 + 1) * us[j] + (x ** 3 - 2 * x ** 2 + x) * h * vs[j]
                + (3 * x ** 2 - 2 * x ** 3) * us[j + 1] + (x ** 3 - x ** 2) * h * vs[j + 1])

    def lons(self, t):
        return {P: norm360(self.u(P, t)) for P in PLANET_IDS}

    def grid(self, bodies):
        out = set()
        for a, b in zip(self.ts, self.ts[1:]):
            for k in range(STATE_SUBSTEPS):
                out.add(a + (b - a) * k / STATE_SUBSTEPS)
        out.add(self.ts[-1])
        for P in bodies:
            out.update(t for t in self.arcs[P]["stations"] if self.U0 < t < self.U1)
        return sorted(out)

    def crossings(self, g, grid, partition):
        """The instants in (U0, U1) at which g reaches a boundary of the partition (monotonic between grid points);
        the new cell holds from the instant found."""
        out = []
        vals = [g(t) for t in grid]
        for i in range(len(grid) - 1):
            ta, tb, ua, ub = grid[i], grid[i + 1], vals[i], vals[i + 1]
            up = ub > ua
            lo, hi = min(ua, ub), max(ua, ub)
            for B in partition(lo, hi):
                if not lo < B < hi:
                    continue
                x, y = ta, tb
                for _ in range(STATE_HALVINGS):
                    m = (x + y) / 2
                    if (g(m) >= B) if up else (g(m) < B):
                        y = m
                    else:
                        x = m
                t = (x + y) / 2
                if self.U0 < t < self.U1:
                    out.append(t)
        return out

    def houses(self, t):
        """The chart's call at t: (Lagna, MC, ARMC), sidereal, houses_ex(..., 'W') ascmc[0], [1], [2]."""
        if t not in self._houses:
            astro.set_sid_mode(*self.sky._sid)  # the chart's sidereal mode (helpers change the global one)
            _cusps, asc, mc, armc = astro.houses(t, self.lat, self.lon, b"W")  # AC §5.1, §2.2.1 (5)
            self._houses[t] = (norm360(asc), norm360(mc), norm360(armc))
        return self._houses[t]

    def lagna_at(self, t):
        return self.houses(t)[0]

    def flips(self):
        """The Lagna walk's flips in (U0, U1) and the direction (+1, -1) on each interval of [U0, flips, U1]: the
        ARMC reaches a root of sin(theta) = -cos(eps) cos(phi) / (sin(phi) sin(eps)), eps the true obliquity at the
        window's midpoint (none where |phi| < 90 - eps); the direction is the sign of
        h = cos(eps) cos(phi) + sin(phi) sin(eps) sin(theta) at the interval's midpoint."""
        if self._flips is None:
            phi = math.radians(self.lat)
            eps = math.radians(swe.calc_ut((self.U0 + self.U1) / 2, swe.ECL_NUT, 0)[0][0])
            sp = math.sin(phi) * math.sin(eps)
            ratio = -(math.cos(eps) * math.cos(phi)) / sp if sp != 0 else -math.inf
            flips = []
            if abs(ratio) < 1:
                r = math.degrees(math.asin(ratio))
                roots = [norm360(r), norm360(180 - r)]
                for a, b in zip(self.ts, self.ts[1:]):
                    th0 = self.houses(a)[2]

                    def up(t, th0=th0):
                        return th0 + norm360(self.houses(t)[2] - th0)
                    thb = up(b)
                    for root in roots:
                        target = th0 + norm360(root - th0)
                        while target <= thb:
                            if target != th0:
                                x, y = a, b
                                for _ in range(STATE_HALVINGS):
                                    m = (x + y) / 2
                                    if up(m) >= target:
                                        y = m
                                    else:
                                        x = m
                                t = (x + y) / 2
                                if self.U0 < t < self.U1:
                                    flips.append(t)
                            target += 360
                flips.sort()
            if not flips:
                dirs = [1]
            else:
                ends = [self.U0] + flips + [self.U1]
                dirs = []
                for x, y in zip(ends, ends[1:]):
                    th = math.radians(self.houses((x + y) / 2)[2])
                    h = math.cos(eps) * math.cos(phi) + math.sin(phi) * math.sin(eps) * math.sin(th)
                    dirs.append(-1 if h < 0 else 1)
            self._flips = (flips, dirs)
        return self._flips

    def lagna_signs(self, K, ta, tb):
        """Λ: the K signs of the cells the Lagna's walk over [ta, tb) touches. Points: ta, the samples and the flips
        between, tb; on each step the Lagna moves from its value at the start (MC + 180 at a flip) to its value at the
        end (the MC at a flip) in the direction of its interval, by the travel in [0, 360) that way. Without flips:
        the arc [L(ta), L(tb)) unwrapped increasing through the samples between."""
        flips, dirs = self.flips()
        if not flips:
            pts_ = [ta] + [t for t in self.ts if ta < t < tb] + [tb]
            l0 = self.lagna_at(ta)
            u = l0
            for x, y in zip(pts_, pts_[1:]):
                u += norm360(self.lagna_at(y) - self.lagna_at(x))
            return sorted(set(touched_values({"kind": "direct", "a": l0, "b": u}, partition_varga(K),
                                             lambda x: varga_sign_of(x, K))))
        flip_set = set(flips)
        pts_ = sorted({ta, tb} | {t for t in self.ts if ta < t < tb} | {t for t in flips if ta < t < tb})
        out = set()
        for a, b in zip(pts_, pts_[1:]):
            va = norm360(self.houses(a)[1] + 180) if a in flip_set else self.lagna_at(a)
            vb = self.houses(b)[1] if b in flip_set else self.lagna_at(b)
            d = dirs[bisect.bisect_right(flips, (a + b) / 2)]
            if d < 0:
                arc = {"kind": "retro", "a": va - norm360(va - vb), "b": va}
            else:
                arc = {"kind": "direct", "a": va, "b": va + norm360(vb - va)}
            out.update(touched_values(arc, partition_varga(K), lambda x: varga_sign_of(x, K)))
        return sorted(out)

    def states(self, K, extra=(), tag=""):
        """The pieces [ta, tb) between the cuts of K (and the `extra` instants), each with the nine longitudes at its
        midpoint."""
        key = (K, tag)
        if key not in self._states:
            grid = self.grid(PLANET_IDS)
            cuts = {t for t in extra if self.U0 < t < self.U1}
            for P in PLANET_IDS:
                cuts.update(self.crossings(lambda t, P=P: self.u(P, t), grid, partition_varga(K)))
            ends = [self.U0] + sorted(cuts) + [self.U1]
            self._states[key] = [(ta, tb, self.lons((ta + tb) / 2)) for ta, tb in zip(ends, ends[1:])]
        return self._states[key]


def grid_roots(h, a, b, grid):
    """The instants in [a, b] at which h changes sign, h monotonic between the grid points inside."""
    pts_ = [a] + [t for t in grid if a < t < b] + [b]
    out = []
    for x, y in zip(pts_, pts_[1:]):
        hx = h(x)
        if _sign(hx) == _sign(h(y)) or hx == 0:
            continue
        for _ in range(STATE_HALVINGS):
            m = (x + y) / 2
            if _sign(h(m)) == _sign(hx):
                x = m
            else:
                y = m
        out.append((x + y) / 2)
    return out


class KeyValues:
    """The values each key takes over a walk; flagged when more than one."""

    def __init__(self):
        self.m = {}

    def add(self, key, value):
        self.m.setdefault(key, set()).add(repr(value))

    def flagged(self):
        return {k for k, v in self.m.items() if len(v) > 1}


def _karaka_groups(adv, participants, tie):
    """jaimini-misc §6.1 from the advancements: groups in descending order (ties under `arcsecond` by whole arcseconds,
    in PLANET_IDS order), each [slot, planets]."""
    key = {P: math.floor(adv[P] * 3600.0) for P in participants} if tie == "arcsecond" else adv
    order = sorted(participants, key=lambda P: -key[P])
    groups, slot, i = [], 0, 0
    while i < len(order):
        g = [order[i]]
        while i + len(g) < len(order) and key[order[i + len(g)]] == key[order[i]]:
            g.append(order[i + len(g)])
        groups.append((slot, g))
        slot += len(g)
        i += len(g)
    return groups


def karaka_state_keys(sw, s):
    """UT-7.2 `karakas.<role>`, `karakas.karakamsha` (the state walk) and `karakas.<P>.advancement`."""
    scheme, tie = s["jaimini.karaka.scheme"], s["jaimini.karaka.tiePrecision"]
    parts = SEVEN + (["Ra"] if scheme == "eight" else [])
    names = jm.KARAKA_NAMES[scheme]
    out = {"karakas.%s.advancement" % P for P in parts if sw.arcs[P]["hi"] != sw.arcs[P]["lo"]}
    grid = sw.grid(parts)
    sign_cuts, cuts = set(), set()
    for P in parts:
        sign_cuts.update(sw.crossings(lambda t, P=P: sw.u(P, t), grid, PARTITION_SIGNS))
        cuts.update(sw.crossings(lambda t, P=P: sw.u(P, t), grid, partition_equal(9)))

    def adv(P, t):
        return _adv(P, norm360(sw.u(P, t)))
    levels = [-1 / 3600, 0.0, 1 / 3600] if tie == "arcsecond" else [0.0]
    ends = [sw.U0] + sorted(sign_cuts) + [sw.U1]
    for ta, tb in zip(ends, ends[1:]):
        for i, p_ in enumerate(parts):
            for q in parts[i + 1:]:
                for c in levels:
                    cuts.update(grid_roots(lambda t, p_=p_, q=q, c=c: adv(p_, t) - adv(q, t) - c,
                                           ta + STATE_EPS, tb - STATE_EPS, grid))
    cuts |= sign_cuts
    pieces = [sw.U0] + sorted(t for t in cuts if sw.U0 < t < sw.U1) + [sw.U1]
    kv = KeyValues()

    def record(a, lons):
        groups = _karaka_groups(a, parts, tie)
        role = {n: [] for n in names}
        for slot, g in groups:
            if slot < len(names):
                role[names[slot]] = list(g)
        for n in names:
            kv.add("karakas." + n, [P for P in PLANET_IDS if P in role[n]])
        kv.add("karakas.karakamsha", [(P, vg.varga_sign(lons[P], "D9")) for P in groups[0][1]])
    for ta, tb in zip(pieces, pieces[1:]):
        lons = sw.lons((ta + tb) / 2)
        a0 = {P: _adv(P, lons[P]) for P in parts}
        record(a0, lons)
        if tie != "arcsecond":
            continue
        # a pair within 1″ at the midpoint: tied, and in both orders (conservative)
        for i, p_ in enumerate(parts):
            for q in parts[i + 1:]:
                if abs(a0[p_] - a0[q]) < 1 / 3600:
                    for aq in (a0[p_], a0[p_] - 2 / 3600, a0[p_] + 2 / 3600):
                        record(dict(a0, **{q: aq}), lons)
    out |= kv.flagged()
    return out


def _places(lons, K):
    """jaimini-misc §7.4: each graha's K sign and degrees in it (D1) or vargaDeg."""
    if K == "D1":
        return {P: sign_idx(lons[P]) for P in PLANET_IDS}, {P: vg.split_longitude(lons[P])[1] for P in PLANET_IDS}
    return {P: vg.varga_sign(lons[P], K) for P in PLANET_IDS}, {P: jm.varga_deg(lons[P], K) for P in PLANET_IDS}


def place_variants(sw, state, K, grid):
    """The places at the midpoint; when a co-lord is decided there by rule 5 (or its fallback, both read the degrees),
    also those at ta + 1e-9, tb - 1e-9 and the grid points inside."""
    ta, tb, lons = state
    out = [_places(lons, K)]
    if any(jm.co_lord_choice(h, *out[0])[1] in (5, "fallback") for h in (7, 10)):
        for t in [ta + STATE_EPS] + [x for x in grid if ta < x < tb] + [tb - STATE_EPS]:
            out.append(_places(sw.lons(t), K))
    return out


def _arudha_padas(L, signs, lords):
    """jaimini-misc §7.1 (exceptions bphs): (sign, exceptionApplied, lordUsed) of A1 … A12 from Lagna sign L."""
    out = []
    for n in range(1, 13):
        h = (L + n - 1) % 12
        lord = lords.get(h, dg.LORD[h])
        c = (signs[lord] - h) % 12
        a = (signs[lord] + c) % 12
        exc = a == h or a == (h + 6) % 12
        out.append(((a + 9) % 12 if exc else a, exc, lord))
    return out


def arudha_state_keys(sw, vkeys):
    """UT-7.2 `arudhas.<K>.A<n>`, `.A<n>.lord`, `arudhas.<K>.UL`, `arudhas.<K>.colord.scorpio` / `.aquarius`."""
    out = set()
    grid = sw.grid(PLANET_IDS)
    for K in vkeys:
        kv = KeyValues()
        for state in sw.states(K):
            signs_l = sw.lagna_signs(K, state[0], state[1])
            for signs, degs in place_variants(sw, state, K, grid):
                lords = {}
                for h, name in ((7, "scorpio"), (10, "aquarius")):
                    lord, rule = jm.co_lord_choice(h, signs, degs)
                    kv.add("arudhas.%s.colord.%s" % (K, name), (lord, rule))
                    lords[h] = lord
                for L in signs_l:
                    padas = _arudha_padas(L, signs, lords)
                    for n, (a, exc, lord) in enumerate(padas, 1):
                        kv.add("arudhas.%s.A%d" % (K, n), (a, exc))
                        kv.add("arudhas.%s.A%d.lord" % (K, n), lord)
                    kv.add("arudhas.%s.UL" % K, (padas[11][0], 12))  # upapadaHouse twelfth (default)
        out |= kv.flagged()
    return out


def d1_state_keys(sw, s):
    """UT-7.2 `dignity.aspects.<X>.full` / `.partial`, the Aṣṭakavarga values and `argala.<R>` / `argala.<R>.<a>/<b>`:
    the D1 state walk cut also where u_Mo - u_Su reaches a multiple of 180°."""
    grid = sw.grid(PLANET_IDS)
    phase = sw.crossings(lambda t: sw.u("Mo", t) - sw.u("Su", t), grid, _uniform(180, 1))
    fs = functional_part(s)
    ps_ = pts.settings()
    kv = KeyValues()
    for state in sw.states("D1", phase, "phase"):
        ta, tb, lons = state
        signs = {P: sign_idx(lons[P]) for P in PLANET_IDS}
        lagnas = sw.lagna_signs("D1", ta, tb)
        offsets = {P: [(h, 1) for h in range(2, 13) if dg.graha_aspects(P, 0, h - 1)] for P in PLANET_IDS}
        for P in SEVEN:
            offsets[P] += [(h, g) for h, g in QUARTER_GRADES.items() if (h, 1) not in offsets[P]]

        def on(X, to):
            full = [P for P in PLANET_IDS if P != X and any((signs[P] + h - 1) % 12 == to for h, g in offsets[P] if g == 1)]
            part = [(P, g) for P in PLANET_IDS if P != X for h, g in offsets[P] if g < 1 and (signs[P] + h - 1) % 12 == to]
            kv.add("dignity.aspects.%s.full" % X, full)
            kv.add("dignity.aspects.%s.partial" % X, sorted(part))
        for P in PLANET_IDS:
            on(P, signs[P])
        for L in lagnas:
            on("As", L)
            av_ = st.ashtakavarga_full(dict(signs, La=L))
            for T in SEVEN:
                for x in range(12):
                    kv.add("ashtakavarga.bav.%s.%d" % (T, x), av_["bav"][T][x])
                    kv.add("ashtakavarga.trikona.%s.%d" % (T, x), av_["trikona"][T][x])
                    kv.add("ashtakavarga.ekadhipatya.%s.%d" % (T, x), av_["ekadhipatya"][T][x])
                kv.add("ashtakavarga.trikona.%s.total" % T, sum(av_["trikona"][T]))
                kv.add("ashtakavarga.ekadhipatya.%s.total" % T, sum(av_["ekadhipatya"][T]))
                rasi, graha, shodhya = av_["pindas"][T]
                kv.add("ashtakavarga.pinda.%s.rasi" % T, rasi)
                kv.add("ashtakavarga.pinda.%s.graha" % T, graha)
                kv.add("ashtakavarga.pinda.%s.shodhya" % T, shodhya)
            for x in range(12):
                kv.add("ashtakavarga.sav.%d" % x, av_["sav"][x])
            dl = dict(signs, La=L)
            pr = {T: st.prastara(T, dl) for T in SEVEN}
            for ci, C in enumerate(st.CONTRIB):
                name = "As" if C == "La" else C
                kv.add("ashtakavarga.prastara.%s" % name, [pr[T][ci] for T in SEVEN])
                for T in SEVEN:  # IR-AV §6.5 (ruling C9): each cell P[T][C][x] by its own key
                    for x in range(12):
                        kv.add("ashtakavarga.prastara.%s.%s.%d" % (T, name, x), pr[T][ci][x])
        # argalā: the natures at the midpoint (nodes malefic); Mercury's both ways under the nearest tie-break
        nat = fn.chart_natures(lons, fs)
        mal = {P: P in ("Ra", "Ke") or nat[P]["nature"] == fn.MALEFIC for P in PLANET_IDS}
        mals = [mal]
        if nat["Me"]["ruleId"] in ("mercury-tie-nearest", "mercury-tie-nearest-equidistant"):
            mals.append(dict(mal, Me=not mal["Me"]))
        variants = place_variants(sw, state, "D1", grid)
        for L in lagnas:
            als = set()
            for vs, vd in variants:
                lords = {h: jm.co_lord_choice(h, vs, vd)[0] for h in (7, 10)}
                als.add(_arudha_padas(L, vs, lords)[0][0])
            for al in sorted(als):
                for m in mals:
                    r = pts.argala(L, al, signs, m, ps_["points.argala.ketuReversal"], ps_["points.argala.rahuReversal"])
                    for at in r["byReference"]:
                        kv.add("argala.%s" % at["reference"], at)
                        for e in at["entries"]:
                            kv.add("argala.%s.%d/%d" % (at["reference"], e["houses"][0], e["houses"][1]), e)
    return kv.flagged()


def occupancy_state_keys(sw, vkeys):
    """UT-7.2 `vargas.<K>.occupants.<s>`: the nine grahas whose K sign is s."""
    out = set()
    for K in vkeys:
        kv = KeyValues()
        for _ta, _tb, lons in sw.states(K):
            sg = {P: varga_sign_of(lons[P], K) for P in PLANET_IDS}
            for x in range(12):
                kv.add("vargas.%s.occupants.%d" % (K, x), [P for P in PLANET_IDS if sg[P] == x])
        out |= kv.flagged()
    return out


def state_keys(ctx, arcs, vkeys):
    """UT-7.1(d) the keys of the state walk (karakas, arudhas, D1 facts, occupancy)."""
    sw = StateWalk(ctx, arcs)
    s = ctx["s"]
    return (karaka_state_keys(sw, s) | arudha_state_keys(sw, vkeys) | d1_state_keys(sw, s)
            | occupancy_state_keys(sw, vkeys))


def resolve_unknown(inp, s=None, off=None):
    """UT-1 … UT-9 for one unknown-time input.

    inp = {date: (Y, M, D), place: {lat, lon, elevation}, timeMode: 'zone' | 'fixedOffset' | 'lmt' | 'ishtakala',
           fixedOffsetMinutes, timeKnown}. `off` is the zone's effective offset function (astro-core §4.4 offsetAt,
    minutes east of UTC at a UTC ms instant) for timeMode 'zone'. Returns None for a known time and for 'ishtakala'
    (UT-1, UT-10.1); raises TimeError for UT-1/UT-3/UT-4 refusals."""
    if "timeKnown" in inp and inp["timeKnown"] is not None and not isinstance(inp["timeKnown"], bool):
        raise TimeError(INVALID_INPUT, "input.timeKnown must be true, false or absent (got %s)"
                        % _json(inp["timeKnown"]))
    if inp.get("timeKnown", True) is not False or inp.get("timeMode") == "ishtakala":
        return None
    s = settings() if s is None else s
    ymd = tuple(inp["date"])
    check_date(ymd)
    place = inp["place"]
    mode = inp.get("timeMode", "zone")
    if mode in ("fixedOffset", "lmt"):
        c = float(inp["fixedOffsetMinutes"]) if mode == "fixedOffset" else 4.0 * place["lon"]

        def off(u):
            """The one offset of a fixed-offset or LMT-mode clock (minutes east), at every instant u."""
            return c
    elif off is None:
        raise ValueError("timeMode 'zone' needs the zone's offset function")
    conv = s["core.time.jdConversion"]
    win = civil_window(ymd, off)
    U0, U1 = ms_to_jd(win["u0_ms"], conv), ms_to_jd(win["u1_ms"], conv)
    w = working_moment(ymd, place, off, s, U0, U1, conv,
                       civil_noon_offset=(None if mode == "zone" else off(0)))
    return {"date": ymd, "U0": U0, "U1": U1, "u0_ms": win["u0_ms"], "u1_ms": win["u1_ms"], "w0_ms": win["w0_ms"],
            "w1_ms": win["w1_ms"], "startKind": win["startKind"], "working": w, "settings": s, "off": off}


def sunrise_record_notes(noon_notes, territory, utc_ms, o):
    """UT-4.2 'anchorUsed = sunrise' (fix of 2026-12-08): the record's notes after TIME_UNKNOWN. noon_notes are the
    noon record N's warnings (dicts with code and data); kept are those other than TIME_AMBIGUOUS, TIME_NONEXISTENT and
    a TIME_TERRITORY_LEGAL_TIME of an applied legal clock (data.legalApplied true), which is about N's instant. When
    the working moment S (utc_ms, chart-clock offset o) is on a territory's legal clock, IK-8's note for t = S
    follows, worded for "the working moment" (territory as timeinput.territory_legal_notice takes it; None when S is
    not on a legal clock), at ZR-5 position 8: before TIME_ZONE_MEAN_TIME_ALTERNATIVE, else last."""
    kept = [w for w in noon_notes
            if w["code"] not in ("TIME_AMBIGUOUS", "TIME_NONEXISTENT")
            and not (w["code"] == ti.TERRITORY_LEGAL_TIME and (w.get("data") or {}).get("legalApplied") is True)]
    own = ti.territory_legal_notice(territory, utc_ms, o, "the working moment")
    at = next((i for i, w in enumerate(kept) if w["code"] == "TIME_ZONE_MEAN_TIME_ALTERNATIVE"), len(kept))
    return kept[:at] + own + kept[at:]


def analyse(res, place, full=True, calendar_zone=None):
    """UT-5 … UT-9 on a resolve_unknown result: Moon alternatives, daśā candidates, indeterminate keys, the
    ayanāṃśa range (UT-8.1) and the warning. calendar_zone is UT-6.3's (read by calendarYear only): the chart's
    calendar zone without the birth instant, i.e. the birthplace clock when the chart carries one (astro-core §4.4
    LM-10 "Which charts"; E15-V36), else the zone's offsets in zone mode, else the fixed offset; the caller passes it
    (the oracle does no zone lookup)."""
    s, U0, U1, ymd = res["settings"], res["U0"], res["U1"], res["date"]
    elevation = 0.0 if place.get("elevation") is None else place["elevation"]  # astro-core §4.1 PL-3: null is 0 m
    sky = ChartSky(s, place["lat"], place["lon"], elevation)
    signs = moon_signs(sky, U0, U1)
    naks = moon_nakshatras(sky, U0, U1)
    cands, unavailable = dasha_candidates(naks, U0, U1, sky, s, calendar_zone)
    w = res["working"]
    k = date_line_shift_minutes(w["offsetMinutes"], place["lon"])
    ctx = {"sky": sky, "s": s, "U0": U0, "U1": U1, "ymd": ymd, "lat": place["lat"], "lon": place["lon"],
           "elevation": elevation, "k": k, "signs": signs, "naks": naks,
           "offsetMinutes": w["offsetMinutes"], "off": res.get("off"), "W": w["jd"]}
    ind = indeterminate(ctx, full)
    warning = time_unknown_warning(ymd, w, U0, U1, res["w0_ms"], res["w1_ms"], len(signs), len(naks), s)
    return {"moonSigns": signs, "moonNakshatras": naks, "dashaCandidates": cands, "unavailable": unavailable,
            "indeterminate": ind["keys"], "conditional": ind["conditional"], "arcs": ind["arcs"],
            "detail": ind["detail"], "ayanamsaRange": ayanamsa_range(s, U0, U1), "warning": warning, "sky": sky,
            "ctx": ctx}


def candidate_facts(a, full=True):
    """UT-6.4 on an `analyse` result: per candidate of a["dashaCandidates"], {keys, conditional, arcs} of UT-7 with
    the window narrowed to its utWindow (the same date, settings, clock and chart), kept where the chart lists the key
    too (a fact the chart leaves unlisted holds all day, so on the span); the whole window gives the chart's own."""
    ctx, cands = a["ctx"], a["dashaCandidates"]
    ind = {"keys": a["indeterminate"], "conditional": a["conditional"], "arcs": a["arcs"]}
    out, by_span = [], {}
    for c in cands:
        span = (c["utWindow"]["start"], c["utWindow"]["end"])
        if span not in by_span:
            if span == (ctx["U0"], ctx["U1"]):
                by_span[span] = {"keys": ind["keys"], "conditional": ind["conditional"], "arcs": ind["arcs"]}
            else:
                a, b = span
                if b < ctx["U1"]:  # a computed transition: the next element holds there (crossing in [b - 10 ms, b])
                    b -= 0.01 / 86400
                sub = dict(ctx, U0=a, U1=b, signs=moon_signs(ctx["sky"], a, b), naks=moon_nakshatras(ctx["sky"], a, b))
                x = indeterminate(sub, full)
                chart_keys, chart_cond = set(ind["keys"]), set(ind["conditional"])
                by_span[span] = {"keys": [k for k in x["keys"] if k in chart_keys],
                                 "conditional": [k for k in x["conditional"] if k in chart_cond], "arcs": x["arcs"]}
        out.append(by_span[span])
    return out


def _json(v):
    """JSON.stringify of a scalar for the UT-1 message."""
    if isinstance(v, str):
        return '"%s"' % v.replace("\\", "\\\\").replace('"', '\\"')
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    return ti.js_str(v)


# ------------------------------------------------------------------------------------------------- dump (UT-12)


def case_window(case):
    """UT-12: D from the case's fixed offset; U0 = JDN - 0.5 - o/24; U1 = U0 + 1; noon = U0 + 0.5."""
    o = float(case.get("tz_offset_hours", 0.0))
    x = case["jd_ut"] + 0.5 + o / 24
    jdn = int(math.floor(x))
    y, m, d, _h = swe.revjul(float(jdn), swe.GREG_CAL)
    U0 = jdn - 0.5 - o / 24
    return (int(y), int(m), int(d)), U0, U0 + 1, U0 + 0.5


def unknown_ext(case):
    """ARCHITECTURE "unknown-ext" section (UT-12) for one dump case. Honours the VARIANTS leaves of
    dump_settings.calc (dump.py rejects any other leaf before calling)."""
    s = settings()
    if s["dasha.dasha.balanceMethod"] == "time" and s["core.positions.topocentric"]:
        # the dashas helpers' ingress/egress Moon is geocentric (VARIANTS note, AMBIGUITIES 6)
        raise dump_settings.UnsupportedVariant("calc variant not implemented: dasha.dasha.balanceMethod time with "
                                               "core.positions.topocentric")
    o = float(case.get("tz_offset_hours", 0.0))
    lat, lon, alt = case["lat"], case["lon"], float(case.get("alt", 0.0) or 0.0)
    ymd, U0, U1, noon = case_window(case)
    anchor = s["core.time.unknownAnchor"]
    k = date_line_shift_minutes(o * 60, lon)
    working, anchor_used, fallback = noon, "localNoon", None
    if anchor == "sunrise":
        opts = astro.sun_opts(sky_part(s), alt)
        S = astro.sunrise_on_civil_date(ymd[0], ymd[1], ymd[2], lat, lon, opts, shift=k)
        if S is None:
            fallback = "noSunrise"
        elif not (U0 <= S < U1):
            fallback = "sunriseOutsideDay"
        else:
            working, anchor_used = S, "sunrise"
    sky = ChartSky(s, lat, lon, alt)
    signs = moon_signs(sky, U0, U1)
    naks = moon_nakshatras(sky, U0, U1)
    cands, unavailable = dasha_candidates(naks, U0, U1, sky, s, ds.case_calendar_zone(case))
    # the case's clock is the fixed offset o (the strength keys read its date-line shift); the chart whose Ṣaḍbala
    # record the strength keys need is the case's own, at jd_ut
    ctx = {"sky": sky, "s": s, "U0": U0, "U1": U1, "ymd": ymd, "lat": lat, "lon": lon, "elevation": alt, "k": k,
           "signs": signs, "naks": naks, "offsetMinutes": o * 60, "off": lambda _u: o * 60, "W": case["jd_ut"]}
    ind = indeterminate(ctx, full=False)
    lat_range = ind["detail"]["latRange"]
    return {
        "date": date_str(ymd),
        "window_start_jd": U0,
        "window_end_jd": U1,
        "anchor": anchor,
        "anchor_used": anchor_used,
        "fallback": fallback,
        "working_jd": working,
        "moon_signs": [{"value": g["value"], "start_jd": g["start"], "end_jd": g["end"]} for g in signs],
        "moon_nakshatras": [{"value": g["value"], "start_jd": g["start"], "end_jd": g["end"]} for g in naks],
        "dasha_candidates": [{"system": c["system"], "seed_lord": c["seedLord"], "years": c["years"],
                              "nakshatras": c["nakshatras"], "start_jd": c["utWindow"]["start"],
                              "end_jd": c["utWindow"]["end"], "md1_end_earliest_jd": c["md1EndEarliest"],
                              "md1_end_latest_jd": c["md1EndLatest"],
                              "sensitivity_range": c["sensitivityRange"]} for c in cands],  # UT-6.5, since C145
        "unavailable": unavailable,
        "indeterminate_conditional": ind["conditional"],
        "lat_range": {P: {"lat_lo": lat_range[P][0], "lat_hi": lat_range[P][1]} for P in PLANET_IDS},
        "varga_deg_arcs": {K: {P: varga_deg_arc(ind["arcs"][P], K) for P in PLANET_IDS} for K in vg.DUMP_VARGAS},
        # UT-5 moonPadas and UT-5.1 varas on the case's clock (one date-line shift k all window), since 2026-12-13
        "moon_padas": [{"value": g["value"], "start_jd": g["start"], "end_jd": g["end"]} for g in moon_padas(sky, U0, U1)],
        "varas": [{"value": g["value"], "start_jd": g["start"], "end_jd": g["end"]}
                  for g in vara_runs(ind["detail"]["dayWalk"], U1)],
        "ayanamsa_range": ayanamsa_range(s, U0, U1),  # UT-8.1, since 2026-12-17 (C149)
    }


def TOLERANCE(path):
    """compare.py hook for "unknown-ext" (UT-12): `lat_lo`, `lat_hi` 1e-6 degree (the latitudes of one SE, read at
    turns bisected to 40 halvings on either side); `varga_deg_arcs` 1e-6; `sensitivity_range` `lo` and `hi` 1e-6 d per
    minute (UT-6.5: the same reads of one SE call, a turn's value within 1e-9 at its last bracket); `ayanamsa_range`
    `lo` and `hi` 1e-6 degree (UT-8.1: the class of the core dump's `ayanamsa`); keys ending in `_jd` 1e-5 d; other
    floats 1e-9. Integers, strings, booleans, nulls and lists of them are exact (compare.py never
    asks for those)."""
    last = path[-1] if path else ""
    if last in ("lat_lo", "lat_hi"):
        return 1e-6, False
    if "varga_deg_arcs" in path:  # N times a longitude (N <= 60 in the dump): 1e-6 as the longitudes' class
        return 1e-6, False
    if "sensitivity_range" in path:
        return 1e-6, False
    if "ayanamsa_range" in path:
        return 1e-6, False
    if isinstance(last, str) and last.endswith("_jd"):
        return 1e-5, False
    return 1e-9, False


# ------------------------------------------------------------------------------------------------- ambiguities

AMBIGUITIES = [
    "1. UT-6.3 mdEnd names a linear year and trueSolarSidereal only. calendarYear (dashas §1.2.2) is non-linear too: "
    "the oracle uses the year model's instant(y) counted from t (the anniversary rule with t as the birth)."
    " Resolved in the spec (reconcile 2026-12-07): UT-6.3 names calendarYear with t as the birth.",
    "2. UT-6.1 does not order `unavailable`: the oracle lists vimshottari (seed = lagna) before chara (system order)."
    " Resolved in the spec (reconcile 2026-12-07): system order.",
    "3. UT-7.2 masa: F = (amantaMonth, purnimantaMonth). Their records carry root-found start/end instants that are "
    "found from different search starts at U0 and U1. Resolved in the spec (reconcile 2026-12-07): the names and "
    "flags, plus the amanta start within 1e-3 d.",
    "4. UT-7.2 dignity (d): 'wrap180(λa − λb) changes sign' is also true across ±180° (an opposition), which "
    "is no conjunction; the oracle follows the text (a conservative over-flag). Resolved in the spec (reconcile "
    "2026-12-07): marked conservative. Superseded (Wave 2A residue, ruling W14): the sign of delta is read at the "
    "samples and the relative-speed turns, and a change with |delta| < 90 at both points is a meeting; near 180 it is "
    "the wrap180 jump, no meeting.",
    "5. UT-7.2 karakas (ii) with tiePrecision full: 'min(|h|) < τ' with τ = 0 never holds; an exact tie is caught by "
    "the sign test (sign(0) differs from ±1). Resolved in the spec (reconcile 2026-12-07): stated there.",
    "6. UT-6.3 firstMdEnd with balanceMethod = time needs the Moon's ingress and egress; the spec says 'λ_Mo(t)' (the "
    "chart Moon, topocentric if on) but the time method's roots are not said to use the chart Moon. Resolved in the "
    "spec (reconcile 2026-12-07): the chart Moon. Declared in VARIANTS; the section is null for time with "
    "topocentric, because the dashas helpers' Moon is geocentric.",
    "7. UT-9 windowSeconds uses JD UT (UT1): a civil day with a UTC leap second lasts 86401 s of UT1 and would print "
    "the 'clock change' sentence. No vector covers it. Resolved in the spec (E15 fix round 1): windowSeconds is "
    "counted on the clock's timeline (POSIX UTC ms), a leap second is not counted; vector E15-V23.",
    "8. UT-4.1 civilNoonOffset(place, D) for zone mode is not defined further than 'the effective offset at local "
    "noon'; the oracle uses the offset of the noon instant Wn. The spec now cites astro-core §6.2 Review log 10 (the "
    "effective offset at local noon of D); the two differ only if noon falls in a gap or fold.",
    "9. UT-7.1(a) t_24: the oracle sets t_24 = U1 exactly (the comment), not U0 + 24 (U1 − U0)/24. Resolved in the "
    "spec (reconcile 2026-12-07): U1 exactly.",
    "10. UT-7.1(a) bisection: the bracket keeps the half whose ends have different speed signs; the midpoint of the "
    "final bracket is the station.",
    "11. UT-7.2 bodies.<P>.motion: astro-core §7.1 defines `stationary` for Me-Sa only; the oracle takes it as false "
    "for Su, Mo, Ra, Ke (nodes: retrograde per §3.2 alwaysRetrograde). Until fix round 2 a true node's speed "
    "reversals still flagged motion through the station rule (ST non-empty) under alwaysRetrograde; the row says "
    "'Never for Ra and Ke under core.nodes.alwaysRetrograde', which the oracle now follows (no sweep patch had the "
    "true node with alwaysRetrograde on; unknown.json has one now). With alwaysRetrograde off, the true node is always "
    "flagged (fix round 2: its reversals can be seconds long).",
    "12. UT-7.2 panchanga.year: 'F called as birthPanchanga calls it'; the oracle evaluates yearInfoAt at U0 and U1 "
    "with the civil year of each instant on the working clock (not at a sunrise). Not in the dump families.",
    "13. UT-7.2 vargas.<K>.<P>.amsa (deity, part lord) is not implemented: the oracle has no deity tables.",
    "14. UT-7.2 vargas.vargottama.<K>.<X>: the oracle emits no K = D1 entry (D1 against itself); the spec does not "
    "say.",
    "15. UT-7.1(c) day walk: geo.dateLineShift for a zone chart is taken from the offset of W (the dump uses o·60, as "
    "UT-12 says).",
    "16. UT-7.2 vargas.vimshopaka / amsaGroups: 'a K that belongs to any scheme in the result' is taken as the "
    "Shodashavarga list (it contains every scheme's vargas).",
    "17. UT-7.2 tara.<P>: the table row ('bodies.Mo.nakshatra or bodies.<P>.nakshatra is flagged', conservative when "
    "both change together) flags tara.Mo on every day the Moon changes nakshatra, but E15-V01 (fixture revised "
    "2026-12-07 11:21) lists tara.Mo under indeterminateExcludes. The Moon's tara from itself is always Janma, so the "
    "oracle follows the fixture and never flags tara.Mo; the spec row should say P != Mo.",
    "18. UT-7.1(c) day walk (fix round 1): the walk took the civil-date seeds only and read day/night from vedicDayAt "
    "(astro-core §6.4.3, null without a next sunrise). The spec's closure step (each point's sunset, next sunrise and "
    "sr + 1) and the panchanga §8 day/night (t < sunset) are now implemented; they matter only at polar edges "
    "(Norilsk 2031-05-24/25: a sunrise no civil date claims; Tromso 2026-11-28: night after the last sunset).",
    "19. UT-2 one-second step (fix round 1): the oracle took gap.wallAfter as the exact reading at the transition; it "
    "now truncates it to the whole second and steps one second when that reading is still in the gap, as UT-2 says "
    "(Asia/Manila 1845-01-01 under birthplaceLongitude, America/Santiago 1916-07-01).",
    "20. UT-4.1 noon-less window (fix round 1): under birthplaceLongitude the birthplace mean time keeps the TZDB "
    "transition instant, so Asia/Manila 1844-12-31 keeps 3.7 s at its start at Manila, without a noon. Resolved in "
    "the spec: refused with the UT-3 skipped-date message. A sliver at the end of the date (west of 120 58 E: 11 min "
    "52 s at 118 E, 139 s at Vigan, E4c-P25) has its noon after the jump and gives a chart, as the clock read it.",
    "21. UT-7.2 per-graha vimshopaka keys (2026-12-09): the oracle walks the default vargas settings only (the seven "
    "grahas, ownOrRelationship, no hora rule, santhanamTable, bphs4, ownExaltMt, default varga methods), the only ones "
    "vargas.py implements; it evaluates every piece and cell (no shortcut through the coarse keys), and a piece's arc "
    "is graha_arc over the piece (its own samples and stations).",
    "22. UT-6.5 (C145) ends with 'lo = the least sens of the reads' after a procedure that adds to the reads the grid's, "
    "both ends of a bisection's last bracket and each golden-section search's middle; the golden steps' own reads (c, "
    "d) are read but not added. The oracle takes lo and hi over the added reads only. Counting c and d too moves lo or "
    "hi by the topocentric speed's sub-second jumps alone: at most 2.4e-7 d per minute over four New Delhi days, below "
    "1e-9 geocentric.",
    "23. UT-8.1 (C149) bisects 'keeping the bracket end whose s is s(t_j)' and does not say where a midpoint whose s is "
    "0 goes. The oracle makes it the other end, as its UT-7.1(a) station bisection does (10). The bracket then still "
    "holds a turn, since a zero rate is one.",
]
