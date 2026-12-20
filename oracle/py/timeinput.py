"""Independent oracle: iṣṭakāla time input (plan E4c; docs/spec/astro-core.md §4.1.1, rules IK-1 … IK-9).

Written only from the spec text (cited "AC §x" and "IK-n") and the external vectors in
test/fixtures/external/E4c.json. The TypeScript sources of the package were not read (N-version discipline, plan-final §2
rule 2). Julian-calendar input is deferred (docs/plan/SCOPE.md): there is no Julian code here.

What is here:
- `Sky`: the sunrise events of one place under one set of `core.sunrise.*` settings. nextRise is AC §6.2 with the
  definition, P and T of AC §6.1 and Review log 11 for `useElevation`. `sunrise_on_civil_date` is AC §6.4.1,
  `vedic_day_index` / `vedic_day_at` are AC §6.4.2 / §6.4.3. All three sit on sunwin.py's canonical window primitives
  w(t), A(n) and R(n) (AC §6.2 Review log 7).
- `outcome`: IK-6, IK-4 and IK-5 for one count against a given S and N (generic arithmetic: the tests also run it on
  exact fractions).
- `resolve`: the full resolver for one input (IK-7 checks, IK-3, IK-4 to IK-6, IK-8 echo and messages). The oracle
  does no zone lookup (ARCHITECTURE "Cross-check canonical dump"), so the civil offset, which stands in for both
  civilNoonOffset (IK-3) and effectiveOffsetFn (IK-8, and the clock day of IK-6), is an argument. Two optional
  arguments stand in for the zone where a rule needs more than one offset: `clock`, a function UTC ms -> offset
  minutes, for IK-7 step 7 (a date the clock skips, leaves before noon, enters only at or after noon, or reads at noon
  on two clocks a day apart; the tests build it from tzdb's zdump listings), and `zone_notice`, the table ZR-T1 row of
  the zone with its BACKZONE_LEGAL / BACKZONE_STANDARD entry and ZR-2's bound E, for IK-8's TIME_HISTORICAL_ZONE. A
  third, `legacy`, the LEGACY_IDS row of a three-letter id, gives IK-8's TIME_LEGACY_ZONE_ID (AC §4.7 ZR-6). A fourth,
  `territory`, the LM-10 territory whose legal clock the birth is on (owner ruling 3, 2026-12-08), with the zone's own
  reading f0 at the birth, gives IK-8's TIME_TERRITORY_LEGAL_TIME; the civil offset is then the legal clock's.
- `no_sunrise`: the IK-6 missing-sunrise text, from `Sky.civil_day_sunrise` (AC §6.4.1 "two frames": does the Sun rise
  during the clock date, and which kind).
- `time_ext`: the "time-ext" cross-check section (IK-9), `VARIANTS` (dump_settings.calc leaves it implements) and
  `TOLERANCE` (floats at 1e-9).
- `india_clocks_offered`: AC §4.5 "Which clocks are offered" (Port-C rulings C87 and C123), the one-click clocks of an
  Indian zone's reading before 1956 by period and by place. The zone test is an argument (the oracle does no zone
  lookup).
"""

import math
from decimal import Decimal
from fractions import Fraction

import swisseph as swe

import astro
import dump_settings
import sunwin

# ------------------------------------------------------------------------------------------------- constants

MEAN = "mean24min"
DAY_FRACTION = "dayFraction"
UNITS = (MEAN, DAY_FRACTION)  # IK-1 table; IK-9 probe order
DEFAULT_UNIT = MEAN  # IK-1: `mean24min` (DEFAULT)

RANGE = "TIME_ISHTAKALA_RANGE"  # IK-5
POLAR = "TIME_ISHTAKALA_POLAR"  # IK-6
RESOLVED = "TIME_ISHTAKALA_RESOLVED"  # IK-8
INVALID_INPUT = "INVALID_INPUT"  # IK-7
DATE_OUT_OF_RANGE = "DATE_OUT_OF_RANGE"  # IK-7 steps 2 and 8
HISTORICAL_ZONE = "TIME_HISTORICAL_ZONE"  # IK-8 (AC §4.7 ZR-2 extended to iṣṭakāla)
LEGACY_ZONE_ID = "TIME_LEGACY_ZONE_ID"  # IK-8 (AC §4.7 ZR-6 on the iṣṭakāla path, fix round 5)
TERRITORY_LEGAL_TIME = "TIME_TERRITORY_LEGAL_TIME"  # IK-8 (AC §4.4 LM-10 "Applied legal time", owner ruling 3)
INTERNAL = "INTERNAL"  # IK-3: day.sunrise != S

CIVIL_DATE_MIN = (1800, 2, 1)  # AC §1.3 (civilMin of the bundled files, §1.3.1 item 5)
CIVIL_DATE_MAX = (2399, 11, 30)  # AC §1.3 (civilMax)

# AC §6.1 / §6.2: `core.sunrise.*` leaves and their defaults
SUNRISE_DEFAULTS = {
    "core.sunrise.definition": astro.DEFAULT_SUNRISE,  # hinduGeometric
    "core.sunrise.pressureHPa": astro.DEFAULT_PRESSURE,  # 1013.25
    "core.sunrise.temperatureC": astro.DEFAULT_TEMPERATURE,  # 15
    "core.sunrise.useElevation": False,
    "core.sunrise.polarFallback": "none",  # AC §6.2: the only value
}
UNIT_PATH = "core.time.ishtakalaGhatiUnit"  # IK-1
JD_CONVERSION_PATH = "core.time.jdConversion"  # AC §4.1, IK-8 (echo only)
HISTORICAL_ZONE_PATH = "core.time.historicalZoneWarning"  # AC §4.7 ZR-2 (DEFAULT true), IK-8

# IK-8 message pieces
DEFINITION_LABELS = {
    "hinduGeometric": "Hindu (disc centre, no refraction)",
    "discCentreRefracted": "Disc centre, refracted",
    "upperLimbRefracted": "Upper limb, refracted",
}
UNIT_PHRASES = {MEAN: "mean ghaṭī of 24 min", DAY_FRACTION: "ghaṭī = 1/60 of sunrise to next sunrise"}

JD_UNIX_EPOCH = 2440587.5  # 1970-01-01T00:00Z (IK-8 "julday" closed form)
MS_PER_DAY = 86400000
GHATI_MAX = 999  # IK-7 step 3 (E4c fix round 3)


class TimeError(Exception):
    """IK-7, IK-5, IK-6 and IK-3 failures: `code`, `message`, `details` (EngineErrorInfo.details)."""

    def __init__(self, code, message, details=None):
        Exception.__init__(self, "%s: %s" % (code, message))
        self.code = code
        self.message = message
        self.details = details or {}


# ------------------------------------------------------------------------------------------------- sunrise settings


class SunSettings:
    """The `core.sunrise.*` settings a sunrise depends on (AC §6.1, §6.2, Review log 11)."""

    def __init__(self, definition=astro.DEFAULT_SUNRISE, pressure_hpa=astro.DEFAULT_PRESSURE,
                 temperature_c=astro.DEFAULT_TEMPERATURE, use_elevation=False, polar_fallback="none"):
        if definition not in astro.SUNRISE_DEFINITIONS:
            raise ValueError("core.sunrise.definition %r" % (definition,))
        if polar_fallback != "none":  # AC §6.2: "none" is the only value
            raise ValueError("core.sunrise.polarFallback %r" % (polar_fallback,))
        if not isinstance(use_elevation, bool):
            raise ValueError("core.sunrise.useElevation %r" % (use_elevation,))
        self.definition = definition
        self.pressure_hpa = float(pressure_hpa)
        self.temperature_c = float(temperature_c)
        self.use_elevation = use_elevation

    @classmethod
    def from_flat(cls, flat):
        """From a flat {dotted path: value} dict; missing leaves take SUNRISE_DEFAULTS."""
        s = dict(SUNRISE_DEFAULTS)
        s.update({k: v for k, v in flat.items() if k in SUNRISE_DEFAULTS})
        return cls(s["core.sunrise.definition"], s["core.sunrise.pressureHPa"], s["core.sunrise.temperatureC"],
                   s["core.sunrise.useElevation"], s["core.sunrise.polarFallback"])

    @classmethod
    def from_dump(cls):
        """From the current dump case's calc patch (dump_settings.value)."""
        return cls.from_flat({p: dump_settings.value(p, d) for p, d in SUNRISE_DEFAULTS.items()})

    @property
    def label(self):
        return DEFINITION_LABELS[self.definition]


# ------------------------------------------------------------------------------------------------- Vedic day (AC §6.4)


class Sky:
    """Sunrise events at one place (φ, λ east positive, elevation in metres) with date-line shift k (AC §6.2 Review log
    10) under one SunSettings. R(n) is memoised: every value of one window is one canonical search (Review log 7)."""

    def __init__(self, lat, lon, elevation, k, sun):
        self.lat = lat
        self.lon = lon
        self.elevation = elevation
        self.k = k
        self.sun = sun
        self._r = {}

    def next_rise(self, jd_start):
        """AC §6.2 nextRise(jdStartUt) for the Sun, through astro.next_rise: geopos = [λ, φ, useElevation ?
        elevation : 0] (AC §6.5 "Elevation and dip", Review log 11; the §6.2 observer range), the horizon dip under
        Review log 11's rule, and AC §6.2.1's accepted events (C27). NONE (circumpolar) is None; an error raises.
        AC §1.3: the search start and the result must lie in the usable range."""
        s = self.sun
        return astro.next_rise(jd_start, self.lat, self.lon,
                               astro.SunOpts(s.definition, s.pressure_hpa, s.temperature_c, s.use_elevation,
                                             self.elevation))

    def R(self, n):
        """AC §6.4 notation: R(n) = nextRise(A(n)) if not NONE and < A(n) + 1, else NONE (sunwin.canonical_sunrise)."""
        if n not in self._r:
            self._r[n] = sunwin.canonical_sunrise(n, self.lon, self.next_rise)
        return self._r[n]

    def sunrise_on_civil_date(self, year, month, day):
        """AC §6.4.1: J = julday(Y, M, D, 0h) - k; n = J + 0.5; jd0 = J - λ/360; R(n) if it is >= jd0, else NONE."""
        J = swe.julday(year, month, day, 0.0, swe.GREG_CAL) - self.k
        n = int(J + 0.5)  # an integer, exact in IEEE
        jd0 = J - self.lon / 360.0
        r = self.R(n)
        return r if (r is not None and r >= jd0) else None

    def vedic_day_index(self, t):
        """AC §6.4.2 vedicDayIndex(t) (no w - 2 look-back; PF margin 0)."""
        w = sunwin.window_of(t, self.lon)
        rw = self.R(w)
        if rw is not None and rw <= t:
            return w
        rw1 = self.R(w - 1)
        if rw1 is None:
            return None
        if rw is not None:
            return w - 1  # t is before this window's sunrise
        if t < rw1 + 1:
            return w - 1  # window w has no sunrise: day w - 1 lasts at most 1 d
        return None

    def vedic_day_at(self, t):
        """The AC §6.4.3 fields this module needs: index n, sunrise R(n), nextSunrise R(n + 1) (no further
        look-ahead) and flags.ishta (true exactly when the day exists)."""
        n = self.vedic_day_index(t)
        if n is None:
            return {"index": None, "sunrise": None, "next_sunrise": None, "ishta": False}
        return {"index": n, "sunrise": self.R(n), "next_sunrise": self.R(n + 1), "ishta": True}

    def civil_day_sunrise(self, year, month, day, start, end):
        """AC §6.4.1 "two frames", "The flag": the day view of clock date (Y, M, D) whose clock runs [start, end)
        (JD UT). Returns (sunrise, clock_sunrise): sunrise = sunriseOnCivilDate; when it is NONE, clock_sunrise is the
        first sunrise during [start, end) and its kind, else None. Only windows n and n + 1 are searched: R(n) on the
        clock date but before jd0 is kind (b) "beforeLocalMeanMidnight" (the date's own Vedic day, rejected by the PF
        bound); R(n + 1) on the clock date is kind (a) "startsNextDay" (it starts the next date's Vedic day)."""
        J = swe.julday(year, month, day, 0.0, swe.GREG_CAL) - self.k
        n = int(J + 0.5)
        jd0 = J - self.lon / 360.0
        r = self.R(n)
        if r is not None and r >= jd0:
            return r, None
        if r is not None and start <= r < end:
            return None, (r, "beforeLocalMeanMidnight")
        r1 = self.R(n + 1)
        if r1 is not None and start <= r1 < end:
            return None, (r1, "startsNextDay")
        return None, None

    def day_of_civil_date(self, year, month, day):
        """IK-3: (S, N) for vedicDayDate (Y, M, D). S = sunriseOnCivilDate; N = vedicDayAt(S).nextSunrise.
        day.sunrise must equal S bit for bit; otherwise INTERNAL (an engine invariant, never a user error)."""
        S = self.sunrise_on_civil_date(year, month, day)
        if S is None:
            return None, None
        d = self.vedic_day_at(S)
        if d["sunrise"] != S:
            raise TimeError(INTERNAL, "vedicDayAt(S).sunrise %r != sunriseOnCivilDate %r" % (d["sunrise"], S))
        return S, d["next_sunrise"]


# ------------------------------------------------------------------------------------------------- IK-4 … IK-6


def elapsed_vighati(ghati, vighati):
    """IK-1: E = ghati*60 + vighati."""
    return ghati * 60 + vighati


def instant(S, N, E, unit):
    """IK-4, in this order: mean24min L = (N - S)*3600, t = S + E/3600; dayFraction L = 3600, t = S + (E/3600)*(N - S).
    Returns (t, L). Under mean24min N may be None (then L is None): the arithmetic-tier vectors that give no next
    sunrise test IK-4 alone."""
    if unit == MEAN:
        L = None if N is None else (N - S) * 3600
        return S + E / 3600, L
    if unit == DAY_FRACTION:
        return S + (E / 3600) * (N - S), 3600
    raise ValueError("ghaṭī unit %r" % (unit,))


def in_vedic_day(E, L, t, N):
    """IK-5: valid only if E < L and t < N (the half-open day [S, N))."""
    return E < L and t < N


def outcome(S, N, ghati, vighati, unit):
    """IK-6, then IK-4 and IK-5, for one count. Never raises for a range or polar outcome.

    Returns {"jd_ut": t | None, "error": None | RANGE | POLAR, "missing": None | "sunrise" | "nextSunrise",
    "E": E, "L": L | None}."""
    E = elapsed_vighati(ghati, vighati)
    if S is None:
        return {"jd_ut": None, "error": POLAR, "missing": "sunrise", "E": E, "L": None}
    if N is None:
        return {"jd_ut": None, "error": POLAR, "missing": "nextSunrise", "E": E, "L": None}
    t, L = instant(S, N, E, unit)
    if not in_vedic_day(E, L, t, N):
        return {"jd_ut": None, "error": RANGE, "missing": None, "E": E, "L": L}
    return {"jd_ut": t, "error": None, "missing": None, "E": E, "L": L}


# ------------------------------------------------------------------------------------------------- IK-8 clock


def _ymd_of_days(days):
    """Proleptic Gregorian (Y, M, D) of a whole day count since 1970-01-01."""
    y, m, d, _h = swe.revjul(days + JD_UNIX_EPOCH, swe.GREG_CAL)
    return y, m, d


def utc_fields(ms):
    """UTC calendar fields (Y, M, D, h, mi, s, msec) of an integer ms count since 1970-01-01T00:00Z."""
    ms = int(ms)
    days, rem = divmod(ms, MS_PER_DAY)
    y, m, d = _ymd_of_days(days)
    h, rem = divmod(rem, 3600000)
    mi, rem = divmod(rem, 60000)
    s, msec = divmod(rem, 1000)
    return y, m, d, h, mi, s, msec


def clock_jd_ut(utc_ms):
    """AC §4.1 steps 2-3 under jdConversion "utcToJd" for a (fractional) UTC ms instant: the UTC fields of the whole
    minute, the rest as fractional seconds, then swe_utc_to_jd(..., SE_GREG_CAL) -> jdUt1."""
    minute = math.floor(utc_ms / 60000) * 60000
    y, m, d, h, mi, _s, _ms = utc_fields(minute)
    sec = (utc_ms - minute) / 1000
    _jd_tt, jd_ut1 = swe.utc_to_jd(y, m, d, h, mi, sec, swe.GREG_CAL)
    return jd_ut1


def utc_ms_of(t, jd_conversion="utcToJd"):
    """IK-8: "julday" utcMs = (t - 2440587.5)*86 400 000; "utcToJd" starts from that and applies exactly three steps
    utcMs <- utcMs + (t - utcMsToJd(utcMs).jdUt)*86 400 000."""
    u = (t - JD_UNIX_EPOCH) * MS_PER_DAY
    if jd_conversion == "julday":
        return u
    if jd_conversion != "utcToJd":
        raise ValueError("core.time.jdConversion %r" % (jd_conversion,))
    for _ in range(3):
        u = u + (t - clock_jd_ut(u)) * MS_PER_DAY
    return u


def jd_ut_of_utc_ms(utc_ms, jd_conversion="utcToJd"):
    """AC §4.1 steps 2-3: the clock path from a UTC ms instant to JD UT1 ("julday": the closed form, civil UTC read as
    UT1)."""
    if jd_conversion == "julday":
        return utc_ms / MS_PER_DAY + JD_UNIX_EPOCH
    if jd_conversion != "utcToJd":
        raise ValueError("core.time.jdConversion %r" % (jd_conversion,))
    return clock_jd_ut(utc_ms)


def midnight_ms(ymd):
    """UTC ms of (Y, M, D) 00:00:00 read as UTC (the wall time W of IK-6)."""
    return int(round((swe.julday(ymd[0], ymd[1], ymd[2], 0.0, swe.GREG_CAL) - JD_UNIX_EPOCH) * MS_PER_DAY))


def next_date(ymd):
    """The civil date after (Y, M, D)."""
    y, m, d, _h = swe.revjul(swe.julday(ymd[0], ymd[1], ymd[2], 12.0, swe.GREG_CAL) + 1, swe.GREG_CAL)
    return y, m, d


def echo_ms(utc_ms, offset_minutes):
    """IK-8 echo rule at a UTC ms instant: w = floor(utcMs + offsetMinutes*60 000 + 0.5); the UTC calendar fields of
    floor(w / 1000)*1000 (seconds truncated). Returns (Y, M, D, h, mi, s)."""
    w = math.floor(utc_ms + offset_minutes * 60000 + 0.5)
    y, m, d, h, mi, s, _ms = utc_fields((w // 1000) * 1000)
    return y, m, d, h, mi, s


def echo(t, offset_minutes, jd_conversion="utcToJd"):
    """IK-8 wall-time echo of the instant t (JD UT1)."""
    return echo_ms(utc_ms_of(t, jd_conversion), offset_minutes)


# ------------------------------------------------------------------------------------------------- IK-6 / IK-7 clock


def resolve_offsets(f, wall_ms):
    """AC §4.2 for a clock f (UTC ms -> offset minutes): the offsets f(wall + k*3 600 000), k in -36..36, that are
    self-consistent (f(wall - o*60 000) == o), sorted descending (the earlier instant first)."""
    cands = {f(wall_ms + k * 3600000) for k in range(-36, 37)}
    return sorted((o for o in cands if f(wall_ms - o * 60000) == o), reverse=True)


def first_reading_ms(f, wall_ms):
    """IK-6 m(X): the UTC instant (ms) at which the clock f first reads the wall time X (UTC-encoded ms) or later:
    W - o*60 000 for the first (largest) self-consistent o; when X is skipped, the instant of that clock change (AC
    §4.3), here the first whole millisecond u whose reading u + f(u)*60 000 is X or later. Between u0 = W - max*60 000
    (reading below W, else max would be self-consistent) and u1 = W - min*60 000 (reading W or later) the reading
    crosses W once, at the jump."""
    sols = resolve_offsets(f, wall_ms)
    if sols:
        return wall_ms - sols[0] * 60000
    cands = {f(wall_ms + k * 3600000) for k in range(-36, 37)}
    lo = math.floor(wall_ms - max(cands) * 60000)
    hi = math.ceil(wall_ms - min(cands) * 60000)
    if not (lo + f(lo) * 60000 < wall_ms <= hi + f(hi) * 60000):
        raise TimeError(INTERNAL, "the clock never reads %s and no clock change is near" % (wall_ms,))
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if mid + f(mid) * 60000 >= wall_ms:
            hi = mid
        else:
            lo = mid
    return hi


def reading_text(f, utc_ms):
    """IK-7 step 7: 'YYYY-MM-DD HH:MM:SS', the clock f at utc_ms by the echo rule."""
    w = echo_ms(utc_ms, f(utc_ms))
    return "%s %s" % (date_str(w[:3]), hms_str(w))


def first_change_ms(f, start, stop):
    """IK-7 step 7, fourth case: J, the first whole millisecond after start at which f differs from f(start), searched
    up to stop (the spec: hourly steps from m12, then bisection to 1 ms)."""
    lo = math.floor(start)
    stop = math.ceil(stop)
    o = f(lo)
    hi = min(lo + 3600000, stop)
    while f(hi) == o:
        if hi >= stop:
            raise TimeError(INTERNAL, "the clock reads noon twice but keeps one offset from %s to %s" % (start, stop))
        lo, hi = hi, min(hi + 3600000, stop)
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if f(mid) == o:
            lo = mid
        else:
            hi = mid
    return hi


def check_date_occurs(ymd, f, lon):
    """IK-7 step 7: the clock f must read vedicDayDate D before its noon and reach that noon (or the jump over it) on D,
    m(D) < m12 < m(D1); else INVALID_INPUT: 'did not occur' when m(D) >= m(D1), else 'did not reach noon' when
    m12 >= m(D1), else 'did not begin before noon'. A and B are the readings at J - 1 ms and J, with J = m(D1) in the
    first two cases and J = m(D) in the third.

    Fourth case (E4c fix round 3): a date that passes must name one Vedic day. O = resolve_offsets(f, D 12:00:00),
    largest first; if two of them give different k = dateLineShift(o, lon) (AC §6.2 Review log 10), D 'occurred twice'.
    J is then the first instant after m12 at which f differs from f(m12), and the text names O in order."""
    D1 = next_date(ymd)
    noon_wall = midnight_ms(ymd) + 12 * 3600000
    start = first_reading_ms(f, midnight_ms(ymd))
    noon = first_reading_ms(f, noon_wall)
    end = first_reading_ms(f, midnight_ms(D1))
    if not start < noon < end:
        if start >= end:
            what, jump = "did not occur", end
        elif noon >= end:
            what, jump = "did not reach noon", end
        else:
            what, jump = "did not begin before noon", start
        raise TimeError(INVALID_INPUT, "ishtakala.vedicDayDate %s %s at this place: the clocks went from %s straight "
                                       "to %s" % (date_str(ymd), what, reading_text(f, jump - 1), reading_text(f, jump)))
    offsets = resolve_offsets(f, noon_wall)
    if len({astro.date_line_shift(o / 60.0, lon) for o in offsets}) < 2:
        return
    # between m12 (the first reading of D 12:00) and the last reading of D 12:00 the clock goes back
    jump = first_change_ms(f, noon, noon_wall - offsets[-1] * 60000)
    d = date_str(ymd)
    raise TimeError(INVALID_INPUT, "ishtakala.vedicDayDate %s occurred twice at this place: the clocks went back from %s "
                                   "to %s, so %s names two Vedic days, one on each clock (%s). Enter the clock time "
                                   "instead" % (d, reading_text(f, jump - 1), reading_text(f, jump), d,
                                                " and ".join(format_offset(o) for o in offsets)))


# ------------------------------------------------------------------------------------------------- IK-7, IK-8 text


def date_str(ymd):
    return "%04d-%02d-%02d" % tuple(ymd)


def hms_str(fields):
    return "%02d:%02d:%02d" % tuple(fields[3:6])


def js_str(x):
    """JavaScript String(x) (ECMA-262 Number::toString(x, 10)) for the values that appear in messages.

    A number is first written as its shortest round-trip decimal digits s (k digits, no leading or trailing zeros) and
    an exponent n with x = 0.s * 10^n; Python's repr gives the same shortest digits. Then: k <= n <= 21 -> s and n - k
    zeros; 0 < n <= 21 -> s with a point after n digits; -6 < n <= 0 -> '0.', -n zeros, s; otherwise exponent form
    d[.ddd]e+E / e-E with E = |n - 1| (no padding: JS '1e-7', Python repr '1e-07'). An int is read as the double JS
    would hold."""
    if isinstance(x, bool):
        return "true" if x else "false"
    if isinstance(x, str):
        return x
    if x is None:
        return "null"
    if isinstance(x, int):
        x = float(x)
    if not isinstance(x, float):
        return str(x)
    if math.isnan(x):
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"  # also -0
    if x < 0:
        return "-" + js_str(-x)
    mant, _, exp = repr(x).partition("e")
    whole, _, frac = mant.partition(".")
    digits = whole + frac
    n = len(whole) + (int(exp) if exp else 0)
    lead = len(digits) - len(digits.lstrip("0"))
    s = digits.strip("0")
    n -= lead
    k = len(s)
    if k <= n <= 21:
        return s + "0" * (n - k)
    if 0 < n <= 21:
        return s[:n] + "." + s[n:]
    if -6 < n <= 0:
        return "0." + "0" * (-n) + s
    e = n - 1
    return "%s%se%s%d" % (s[0], "." + s[1:] if k > 1 else "", "+" if e >= 0 else "-", abs(e))


def _round_v(x):
    """IK-8: x rounded to 0.01 vighaṭī, floor(x*100 + 0.5)/100."""
    return math.floor(x * 100 + 0.5) / 100


def format_gv(E):
    """IK-8 first rule: Er = floor(E*100 + 0.5)/100, G = floor(Er/60), V = Er - 60*G; V with at most two decimals and
    no trailing zeros. Returns '<G> ghaṭī <V> vighaṭī'. This is the day length's format, and the count's while
    Er < Lr (format_count)."""
    er = _round_v(E)
    g = math.floor(er / 60)
    v = er - 60 * g
    vs = ("%.2f" % v).rstrip("0").rstrip(".")
    return "%d ghaṭī %s vighaṭī" % (g, vs)


def plain_decimal(x):
    """IK-8 plain decimal notation (E4c fix round 4): the shortest digit string that reads back as the same double
    (Python repr; JavaScript String(x) finds the same digits), written with no exponent, no trailing zeros after the
    point, no point for a whole number, '0.' before a value below 1, and '0' for -0. Built on decimal.Decimal, which
    writes the repr digits exactly in fixed-point form ('f'); for example 1e-07 -> '0.0000001', 999.0 -> '999'."""
    x = float(x)
    if x == 0:
        return "0"  # also -0, as String(-0)
    s = format(Decimal(repr(x)), "f")
    if "." in s:
        s = s.rstrip("0").rstrip(".")
    return s


def format_count(E, L, ghati, vighati):
    """IK-8 `<G> <V>` (E4c fix rounds 3 and 4): format_gv(E) when Er < Lr (both rounded to 0.01 vighaṭī); otherwise
    the count as entered, ghati and vighati in plain decimal notation (plain_decimal), so that rounding never prints a
    count as its day's length or more, and no count prints with an exponent."""
    if _round_v(E) < _round_v(L):
        return format_gv(E)
    return "%s ghaṭī %s vighaṭī" % (plain_decimal(ghati), plain_decimal(vighati))


def format_offset(minutes):
    """IK-8 / AC §4.4 LM-8 F(m): sign '+' or U+2212, two-digit hours and minutes, ':ss' only when the seconds
    Sec = floor(|m|*60 + 0.5) are not 0 ('UTC+05:30', 'UTC−00:25:21'; the chart header's form, 2026-12-09)."""
    sec = int(math.floor(abs(minutes) * 60 + 0.5))
    h, rem = divmod(sec, 3600)
    mi, s = divmod(rem, 60)
    out = "UTC%s%02d:%02d" % ("−" if minutes < 0 else "+", h, mi)
    return out + (":%02d" % s if s else "")


def _sign_offset(minutes):
    """F(m) without the 'UTC' prefix ('+01:00:14', '−00:25:21')."""
    return format_offset(minutes)[len("UTC"):]


def iso_of_ms(utc_ms):
    """'YYYY-MM-DDTHH:MM:SS.sssZ' of a UTC ms instant (proleptic Gregorian)."""
    y, m, d, h, mi, s, ms = utc_fields(utc_ms)
    return "%04d-%02d-%02dT%02d:%02d:%02d.%03dZ" % (y, m, d, h, mi, s, ms)


def resolved_message(ik, count, S_wall, offset_at_s, unit, sun, birth_date, counted_from_previous):
    """IK-8 TIME_ISHTAKALA_RESOLVED text; count is format_count's '<G> ghaṭī <V> vighaṭī'. When the civil date of S
    (the echo rule at S) is not vedicDayDate (IK-3 polar note) the clock time is followed by ' on <YYYY-MM-DD>', that
    civil date."""
    s_date = tuple(S_wall[:3])
    on = "" if s_date == tuple(ik) else " on %s" % date_str(s_date)
    msg = ("Birth time from iṣṭakāla %s after the sunrise of %s at %s%s (%s); %s; sunrise: %s."
           % (count, date_str(ik), hms_str(S_wall), on, format_offset(offset_at_s), UNIT_PHRASES[unit],
              sun.label))
    if counted_from_previous:
        msg += (" Counted from the previous civil date's sunrise: the birth on %s is before that day's sunrise."
                % date_str(birth_date))
    return msg


def range_message(ik, E, L, S_wall, N_wall, ghati, vighati):
    """IK-5 / Errors TIME_ISHTAKALA_RANGE text. When the civil date of S is not vedicDayDate (IK-3 polar note),
    'sunrise <HH:MM:SS>' reads 'sunrise <YYYY-MM-DD HH:MM:SS>'. <R> (E4c fix round 3): when E < L the count was refused
    because its instant rounds to N (IK-5's second test), and the text says so. Fix round 5: when E >= L but the typed
    count is below L (vighati < L - 60*ghati, an exact subtraction here), only the float sum reached L, and <R> says
    that instead."""
    s_date = tuple(S_wall[:3])
    s_text = hms_str(S_wall) if s_date == tuple(ik) else "%s %s" % (date_str(s_date), hms_str(S_wall))
    if E < L:
        reason = ", and the instant of this count rounds to the next sunrise"
    elif vighati < L - 60 * ghati:
        reason = ", and this count rounds to the day's length in the arithmetic"
    else:
        reason = ""
    return ("Iṣṭakāla %s does not fall in the Vedic day that began at sunrise on %s: that day is %s long (sunrise %s, "
            "next sunrise %s %s)%s. A birth at or after the next sunrise belongs to the next Vedic day."
            % (format_count(E, L, ghati, vighati), date_str(ik), format_gv(L), s_text, date_str(N_wall[:3]),
               hms_str(N_wall), reason))


def no_sunrise(ik, sky, c, jd_conv):
    """IK-6 and Errors, missing sunrise: (message, extra details) for vedicDayDate D whose S is NONE.

    The clock is the constant civil offset c, so m(X) = W(X) - c*60 000 and the clock date D runs
    [jdUt(m(D)), jdUt(m(D1))). civilDaySunrise (AC §6.4.1) says whether the Sun rises during it, and which kind:
    none -> message 1; kind (a) whose sunrise is the IK-3 sunrise of V = D1 -> message 2 (enter V); otherwise
    (kind (b) with V = D, or kind (a) not taken by D1) -> message 3."""
    D1 = next_date(ik)
    start = jd_ut_of_utc_ms(midnight_ms(ik) - c * 60000, jd_conv)
    end = jd_ut_of_utc_ms(midnight_ms(D1) - c * 60000, jd_conv)
    S, cs = sky.civil_day_sunrise(ik[0], ik[1], ik[2], start, end)
    if S is not None:
        raise TimeError(INTERNAL, "civilDaySunrise has a sunrise where sunriseOnCivilDate has none")
    label = sky.sun.label
    if cs is None:
        return (("No sunrise at this place on %s (sunrise: %s), so an iṣṭakāla cannot be counted from it. Enter the "
                 "clock time instead." % (date_str(ik), label)),
                {"clockSunriseJdUt": None, "clockSunriseKind": None, "suggestedVedicDayDate": None})
    r, kind = cs
    V = D1 if kind == "startsNextDay" else tuple(ik)
    w = echo(r, c, jd_conv)
    lead = ("The sunrise at this place at %s on %s (sunrise: %s) begins the Vedic day of %s"
            % (hms_str(w), date_str(w[:3]), label, date_str(V)))
    # with a constant offset D1 has the same k, so its IK-3 sunrise comes from the same Sky
    if kind == "startsNextDay" and sky.sunrise_on_civil_date(*D1) == r:
        msg = ("%s: the clock here runs behind local mean time, by which that sunrise is on %s. No Vedic day is named "
               "for %s. To count an iṣṭakāla from that sunrise, enter %s; otherwise enter the clock time instead."
               % (lead, date_str(V), date_str(ik), date_str(V)))
        suggested = date_str(V)
    else:
        # message 3: by this app's dating (AC §6.4.1, the PF bound) V has no sunrise of record (an app convention,
        # "Where sources disagree" item 6)
        msg = ("%s, but it falls before local mean midnight, and this app dates sunrises by local mean time, so %s has "
               "no sunrise of record from which to count an iṣṭakāla. Enter the clock time instead."
               % (lead, date_str(V)))
        suggested = None
    return msg, {"clockSunriseJdUt": r, "clockSunriseKind": kind, "suggestedVedicDayDate": suggested}


def historical_zone_notice(zone_notice, sunrise_ms, utc_ms, o, enabled=True):
    """IK-8 TIME_HISTORICAL_ZONE: AC §4.7 ZR-2's condition (setting on, a ZR-T1 name, an instant before ZR-2's bound E),
    worded for an iṣṭakāla; always info, nothing offered for entry. The instant tested is the sunrise counted from,
    sunrise_ms (E4c fix round 6: S < E, i.e. min(S, t) < E, as the message shows the sunrise's clock time too); the
    legal and standard readings stay keyed on the birth's UTC instant utc_ms.

    zone_notice stands in for the zone tables the oracle does not hold: None for a name outside ZR-T1, else
    {"name": place.tz as entered, "main": its runtime zone, "version": zoneRules.version,
     "until_ms": E (optional; default 0, 1970-01-01T00:00Z),
     "legal": None | the BACKZONE_LEGAL entry {"name", "abbr", "offset_minutes", "territory", "start", "end", "act",
              "from_ms", "until_ms"},
     "standard": None | the BACKZONE_STANDARD entry {"name", "std_minutes", "summer_text": None | (label, years),
              "summer": [(from_ms, until_ms), ...] (UTC, half-open; ZR-2's zdump intervals)}}.
    o: the echo's offset (minutes). Returns [] or [warning dict]."""
    if not enabled or zone_notice is None:
        return []
    bound = zone_notice.get("until_ms", 0)
    if not min(sunrise_ms, utc_ms) < bound:
        return []
    name, main, version = zone_notice["name"], zone_notice["main"], zone_notice["version"]
    legal = zone_notice.get("legal")
    if legal is not None and not legal["from_ms"] <= utc_ms < legal["until_ms"]:
        legal = None
    st = zone_notice.get("standard")
    data = {"zone": name, "mainDataZone": main, "tzdataVersion": version, "source": "runtime-icu"}
    since = "1970" if bound == 0 else iso_of_ms(bound)[:10]
    if st is None:
        bz = "IANA's backzone file keeps a separate, less reliable history for %s." % name
    else:
        std = st["std_minutes"]
        su = "" if st["summer_text"] is None else (" (with %s, UTC%s, %s)" % (st["summer_text"][0], _sign_offset(std + 60),
                                                                             st["summer_text"][1]))
        bz = ("IANA's backzone file defines %s as the fixed standard time UTC%s%s, extended to every date, which tzdb "
              "calls ahistorical." % (st["name"], _sign_offset(std), su))
    msg = ("Before %s the runtime's tz data (tzdata %s, ICU) gives %s the history of %s. %s The iṣṭakāla instant is "
           "counted from the sunrise and does not depend on it, but the clock times shown for the birth and the "
           "sunrise do; check the time standard on the birth record before comparing them with it."
           % (since, version, name, main, bz))
    if legal is not None:
        g = legal["offset_minutes"]
        data["legalOffsetMinutes"] = g
        if abs(o - g) >= 0.5:
            w = echo_ms(utc_ms, g)
            msg += (" Its backzone history gives %s (%s %s), the legal time of %s from %s to %s (%s): on that clock the "
                    "birth was at %s on %s." % (legal["name"], legal["abbr"], _sign_offset(g),
                                                legal["territory"], legal["start"], legal["end"], legal["act"],
                                                hms_str(w), date_str(w[:3])))
            data["legalWall"] = "%sT%s" % (date_str(w[:3]), hms_str(w))
    if st is not None:
        # ZR-2's s at the instant: the standard offset, plus 1:00 inside a summer interval
        s_t = st["std_minutes"] + (60 if any(a <= utc_ms < b for a, b in st["summer"]) else 0)
        data["standardOffsetMinutes"] = s_t
        if abs(o - s_t) >= 0.5:
            w = echo_ms(utc_ms, s_t)
            msg += " On %s (UTC%s at that instant) the birth was at %s on %s." % (st["name"], _sign_offset(s_t),
                                                                                 hms_str(w), date_str(w[:3]))
            data["standardWall"] = "%sT%s" % (date_str(w[:3]), hms_str(w))
    return [{"code": HISTORICAL_ZONE, "severity": "info", "source": "astro-core §4.7", "message": msg, "data": data}]


def legacy_id_notice(legacy):
    """IK-8 TIME_LEGACY_ZONE_ID (E4c fix round 5): AC §4.7 ZR-6's warning on the iṣṭakāla path. legacy stands in for
    LM-1's LEGACY_IDS, which the oracle does not hold: None, or {"id": place.tz as entered, "zone": its ICU zone}."""
    if legacy is None:
        return []
    i, z = legacy["id"], legacy["zone"]
    return [{"code": LEGACY_ZONE_ID, "severity": "warning", "source": "astro-core §4.7",
             "message": ("%s is a legacy three-letter id, not an IANA zone name: the runtime's ICU data reads it as %s. "
                         "The same letters can name another zone's time; if %s is not the birthplace's zone, enter the "
                         "birthplace's IANA zone name." % (i, z, z)),
             "data": {"id": i, "zone": z}}]


# ------------------------------------------------------------------------------ AC §4.5 India's clocks (C87, C123)

EARTH_RADIUS_KM = 6371.0088  # AC §4.5 "The place test": the gazetteer's mean Earth radius R
CITY_CLOCK_KM = 50  # AC §4.5 "The place test": an [IMPL] convention (Port-C ruling C87)
CALCUTTA_POINT = (22.56263, 88.36304)  # AC §4.5 "Reference points": GeoNames 1275004 "Kolkata"
BOMBAY_POINT = (19.07283, 72.88261)  # GeoNames 1275339 "Mumbai"
# AC §4.5 table, IANA's Zone Asia/Kolkata war-time lines: half-open spans of the reading as entered
WAR_TIME_SPANS = (((1941, 10, 1, 0, 0, 0), (1942, 5, 15, 0, 0, 0)), ((1942, 9, 1, 0, 0, 0), (1945, 10, 15, 0, 0, 0)))
# AC §4.5 "Madras time's period" (C123): IANA's Zone Asia/Kolkata MMT line, half-open on the reading as entered, at any
# place ("Madras time has no place condition")
MADRAS_SPAN = ((1870, 1, 1, 0, 0, 0), (1906, 1, 1, 0, 0, 0))
CLOCK_MINUTES = {  # AC §4.5 table "Offset", minutes east of UTC, exact
    "Calcutta": Fraction(5 * 3600 + 53 * 60 + 20, 60),
    "Bombay": Fraction(4 * 3600 + 51 * 60, 60),
    "Madras": Fraction(5 * 3600 + 21 * 60 + 10, 60),
    "IST": Fraction(5 * 3600 + 30 * 60, 60),
    "WarTime": Fraction(6 * 3600 + 30 * 60, 60),
}


def great_circle_km(lat1, lon1, lat2, lon2):
    """AC §4.5 "The place test": d = 2R asin(min(1, sqrt(sin^2(dphi/2) + cos phi1 cos phi2 sin^2(dlambda/2))))."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    return 2 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(h)))


def india_clocks_offered(reading, lat, lon, india_zone=True, enabled=True):
    """AC §4.5 "Which clocks are offered" (Port-C rulings C87 and C123): [(label, offset minutes)] in the table's
    order, LMT (lon x 4 min) last; [] unless the setting `time.indiaHistoricalWarning` is on (enabled), the zone is one
    of Asia/Kolkata, Asia/Karachi, Asia/Dhaka, Asia/Colombo (india_zone) and the reading is before 1956-01-01.
    reading: (Y, M, D, h, m, s), the birthplace's clock reading as entered."""
    reading = tuple(reading)
    if not enabled or not india_zone or reading[0] >= 1956:
        return []
    year = reading[0]
    out = []
    if 1884 <= year <= 1948 and great_circle_km(lat, lon, *CALCUTTA_POINT) <= CITY_CLOCK_KM:
        out.append("Calcutta")
    if 1884 <= year <= 1955 and great_circle_km(lat, lon, *BOMBAY_POINT) <= CITY_CLOCK_KM:
        out.append("Bombay")
    if MADRAS_SPAN[0] <= reading < MADRAS_SPAN[1]:
        out.append("Madras")
    out.append("IST")
    if any(start <= reading < end for start, end in WAR_TIME_SPANS):
        out.append("WarTime")
    return [(k, CLOCK_MINUTES[k]) for k in out] + [("LMT", lon * 4)]


def territory_legal_notice(territory, utc_ms, o, subject="the birth", sunrise=None):
    """IK-8 TIME_TERRITORY_LEGAL_TIME (owner ruling 3, 2026-12-08; AC §4.4 LM-10 "Applied legal time"): the birth
    instant utc_ms (at the offset o, the echo's) or the sunrise S the count starts from is on a territory's legal clock.
    Always info; nothing is offered for entry, as the instant would not change. territory stands in for LM-10's
    TERRITORIES and LM-5's clocks, which the oracle does not hold: None (neither is on a legal clock), or
    {"id": "IRELAND" | "ALSACE-MOSELLE", "sentence": <S>, "legal_name": <T>,
     "zone_minutes": h = f0 at the birth, "zone_name": <N>, "the birthplace's mean time" or <Z>,
     and, with sunrise, "legal_at_birth", "legal_at_sunrise" (default True) and, for the one not on the legal clock,
     "birth_clock" or "sunrise_clock": the name of its clock, "the birthplace's mean time" or <Z>}.
    subject: "the birth", or "the working moment" for the unknown-time sunrise record (unknown-time §4.2, fix of
    2026-12-08), which passes no sunrise. sunrise: None, or {"utc_ms": S, "offset_minutes": the clock's offset at S}
    (fix of 2026-12-08: S and the birth can be on different clocks, across the legal time's start or the end of the
    territory's period). Returns [] or [warning dict]."""
    if territory is None:
        return []
    h = territory["zone_minutes"]
    at_birth = territory.get("legal_at_birth", True)
    data = {"territory": territory["id"], "position": "inside", "offsetMinutes": o, "legalApplied": True,
            "zoneOffsetMinutes": h}
    if sunrise is None:
        msg = "%s: the clock times shown are %s (%s at %s)." % (territory["sentence"], territory["legal_name"],
                                                               format_offset(o), subject)
    else:
        at_sunrise = territory.get("legal_at_sunrise", True)
        o_s = sunrise["offset_minutes"]
        data.update({"sunriseOffsetMinutes": o_s, "legalAtSunrise": at_sunrise, "legalAtBirth": at_birth})
        if at_sunrise and at_birth:
            if format_offset(o_s) == format_offset(o):
                at = "%s at the sunrise and %s" % (format_offset(o), subject)
            else:
                at = "%s at the sunrise, %s at %s" % (format_offset(o_s), format_offset(o), subject)
            msg = "%s: the clock times shown are %s (%s)." % (territory["sentence"], territory["legal_name"], at)
        else:
            s_clock = territory["legal_name"] if at_sunrise else territory["sunrise_clock"]
            t_clock = territory["legal_name"] if at_birth else territory["birth_clock"]
            msg = "%s: the iṣṭakāla gives the sunrise on %s (%s) and %s on %s (%s)." % (
                territory["sentence"], s_clock, format_offset(o_s), subject, t_clock, format_offset(o))
    if at_birth and abs(o - h) >= 0.5:
        w = echo_ms(utc_ms, h)
        msg += " On %s (%s at that instant) %s was at %s on %s." % (territory["zone_name"], format_offset(h), subject,
                                                                     hms_str(w), date_str(w[:3]))
        data["zoneWall"] = "%sT%s" % (date_str(w[:3]), hms_str(w))
    return [{"code": TERRITORY_LEGAL_TIME, "severity": "info", "source": "astro-core §4.4", "message": msg,
             "data": data}]


def polar_message(ik, missing, sun):
    """Errors, missing next sunrise (the missing-sunrise text is no_sunrise's)."""
    if missing != "nextSunrise":
        raise ValueError(missing)
    return ("No next sunrise after the sunrise of %s at this place (sunrise: %s), so that Vedic day has no length to "
            "check an iṣṭakāla against. Enter the clock time instead."
            % (date_str(ik), sun.label))


def _is_number(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)


def _is_integer(x):
    """JS Number.isInteger: a finite number with no fractional part (2.0 counts)."""
    return _is_number(x) and math.isfinite(x) and float(x).is_integer()


def _days_in_month(y, m):
    leap = (y % 4 == 0 and y % 100 != 0) or y % 400 == 0
    return [31, 29 if leap else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]


def _civil_range_text():
    return "%s .. %s" % (date_str(CIVIL_DATE_MIN), date_str(CIVIL_DATE_MAX))


def validate(inp):
    """IK-7 checks 1 to 6, in order, before any ephemeris call (step 7 is check_date_occurs, which resolve calls next;
    step 8 follows IK-5). Returns ((Y, M, D), ghati, vighati, place)."""
    ik = inp.get("ishtakala")
    if not isinstance(ik, dict):
        raise TimeError(INVALID_INPUT, 'timeMode "ishtakala" needs input.ishtakala')
    # 2. vedicDayDate: integer Y, M, D forming a real Gregorian date, then the civil range
    vd = ik.get("vedicDayDate")
    if not isinstance(vd, dict):
        raise TimeError(INVALID_INPUT, "ishtakala.vedicDayDate must be a date {year, month, day}")
    for f in ("year", "month", "day"):
        if not _is_integer(vd.get(f)):
            raise TimeError(INVALID_INPUT, "ishtakala.vedicDayDate.%s must be an integer (got %s)"
                            % (f, js_str(vd.get(f))))
    y, m, d = int(vd["year"]), int(vd["month"]), int(vd["day"])
    if not 1 <= m <= 12:
        raise TimeError(INVALID_INPUT, "ishtakala.vedicDayDate.month %d out of range 1..12" % m)
    dim = _days_in_month(y, m)
    if not 1 <= d <= dim:  # IK-7 step 2 text (E4c reconciliation): the bound is the month's length
        raise TimeError(INVALID_INPUT, "ishtakala.vedicDayDate.day %d out of range 1..%d" % (d, dim))
    if not CIVIL_DATE_MIN <= (y, m, d) <= CIVIL_DATE_MAX:
        raise TimeError(DATE_OUT_OF_RANGE, "Date %s is outside the supported range %s"
                        % (date_str((y, m, d)), _civil_range_text()))
    # 3. ghati: an integer from 0 to GHATI_MAX (E4c fix round 3; a valid count is below 120 ghaṭī, IK-5 refuses the rest)
    g = ik.get("ghati")
    if not (_is_integer(g) and 0 <= g <= GHATI_MAX):
        raise TimeError(INVALID_INPUT, "ishtakala.ghati must be a whole number of ghaṭīs from 0 to %d (got %s)"
                        % (GHATI_MAX, js_str(g)))
    # 4. vighati: finite, 0 <= vighati < 60, never rounded
    v = ik.get("vighati")
    if not (_is_number(v) and math.isfinite(v) and 0 <= v < 60):
        raise TimeError(INVALID_INPUT, "ishtakala.vighati must be at least 0 and below 60 (got %s); 60 vighaṭī make "
                                       "1 ghaṭī" % js_str(v))
    # 5. place: object; latitude, longitude; elevation finite or null; tz a string (in this order)
    place = inp.get("place")
    if not isinstance(place, dict):
        raise TimeError(INVALID_INPUT, "input.place must be an object")
    lat, lon = place.get("lat"), place.get("lon")
    if not (_is_number(lat) and math.isfinite(lat) and -90 <= lat <= 90):
        raise TimeError(INVALID_INPUT, "latitude %s out of range" % js_str(lat))
    if not (_is_number(lon) and math.isfinite(lon) and -180 <= lon <= 180):
        raise TimeError(INVALID_INPUT, "longitude %s out of range" % js_str(lon))
    # astro-core §4.1 PL-3: a finite number of metres, or None (null) when not known, read as 0 m. A missing key
    # is JavaScript's undefined, which is not null.
    if "elevation" not in place:
        raise TimeError(INVALID_INPUT, "elevation undefined must be a finite number (metres) or null")
    elev = place["elevation"]
    if not (elev is None or (_is_number(elev) and math.isfinite(elev))):
        raise TimeError(INVALID_INPUT, "elevation %s must be a finite number (metres) or null" % js_str(elev))
    tz = place.get("tz")
    if not isinstance(tz, str):
        raise TimeError(INVALID_INPUT, "input.place.tz must be an IANA zone id string")
    if not tz:  # a non-empty name's validity needs a zone lookup, which the oracle does not do
        raise TimeError(INVALID_INPUT, 'Unknown IANA time zone ""')
    # 6. timeKnown false
    if inp.get("timeKnown") is False:
        raise TimeError(INVALID_INPUT, 'an iṣṭakāla is a known birth time (timeKnown: false cannot be used with '
                                       'timeMode "ishtakala")')
    return (y, m, d), g, v, place


def resolve(inp, civil_offset_minutes, settings=None, clock=None, zone_notice=None, legacy=None, territory=None,
            sunrise_offset_minutes=None):
    """Full resolver for one `timeMode: "ishtakala"` input (IK-7, IK-3, IK-4 to IK-6, IK-8).

    inp: {"ishtakala": {vedicDayDate: {year, month, day}, ghati, vighati}, "place": {lat, lon, elevation, tz},
          "timeKnown"?}.
    civil_offset_minutes: the birthplace civil offset (minutes east of UTC), standing in for civilNoonOffset (IK-3) and
          f = effectiveOffsetFn (IK-8); the oracle does no zone lookup, so it must be constant over the Vedic day and
          over the clock date of vedicDayDate (IK-6).
    settings: flat {dotted calc path: value} for core.sunrise.*, core.time.ishtakalaGhatiUnit, core.time.jdConversion,
          core.time.historicalZoneWarning.
    clock: optional f (UTC ms -> offset minutes) for IK-7 step 7 only; default the constant civil offset, on which
          every date is read once from its midnight through its noon, so step 7 always passes.
    zone_notice: optional table row for IK-8's TIME_HISTORICAL_ZONE (see historical_zone_notice); None: not a ZR-T1
          name.
    legacy: optional LEGACY_IDS row for IK-8's TIME_LEGACY_ZONE_ID (see legacy_id_notice); None: not a legacy id.
    territory: optional LM-10 row for IK-8's TIME_TERRITORY_LEGAL_TIME (see territory_legal_notice); None: neither the
          birth nor the sunrise is on a territory's legal clock. civil_offset_minutes is the birth's clock offset.
    sunrise_offset_minutes: the clock's offset at the sunrise S, for its echo and IK-8's texts, when it differs from the
          birth's (a sunrise before a legal time's start or before the end of a territory's period, the birth after
          it; fix of 2026-12-08); default civil_offset_minutes.
    """
    settings = settings or {}
    ik, ghati, vighati, place = validate(inp)
    c = civil_offset_minutes
    # IK-7 step 7, before any ephemeris call (the fourth case reads k = dateLineShift(o, λ) of each noon offset)
    check_date_occurs(ik, clock if clock is not None else (lambda _u: c), place["lon"])
    unit = settings.get(UNIT_PATH, DEFAULT_UNIT)
    if unit not in UNITS:
        raise ValueError("%s %r" % (UNIT_PATH, unit))
    jd_conv = settings.get(JD_CONVERSION_PATH, "utcToJd")
    sun = SunSettings.from_flat(settings)
    astro.init()
    k = astro.date_line_shift(c / 60.0, place["lon"])  # IK-3: k = dateLineShift(c, λ)
    sky = Sky(place["lat"], place["lon"], 0 if place["elevation"] is None else place["elevation"], k, sun)
    S, N = sky.day_of_civil_date(*ik)
    o = outcome(S, N, ghati, vighati, unit)
    details = {"vedicDayDate": date_str(ik), "ghati": ghati, "vighati": vighati, "ghatiUnit": unit,
               "sunriseDefinition": sun.definition}
    if o["error"] == POLAR:
        details["missing"] = o["missing"]
        if o["missing"] == "sunrise":
            msg, extra = no_sunrise(ik, sky, c, jd_conv)
            details.update(extra)
            raise TimeError(POLAR, msg, details)
        raise TimeError(POLAR, polar_message(ik, o["missing"], sun), details)
    c_s = c if sunrise_offset_minutes is None else sunrise_offset_minutes
    S_wall = echo(S, c_s, jd_conv)  # IK-8: the echo rule at S gives the sunrise's own civil date and clock time
    if o["error"] == RANGE:
        details.update({"elapsedVighati": o["E"], "dayVighati": o["L"], "sunriseJdUt": S, "nextSunriseJdUt": N})
        raise TimeError(RANGE, range_message(ik, o["E"], o["L"], S_wall, echo(N, c, jd_conv), ghati, vighati), details)
    t = o["jd_ut"]
    wall = echo(t, c, jd_conv)
    birth = wall[:3]
    if not CIVIL_DATE_MIN <= birth <= CIVIL_DATE_MAX:  # IK-7 step 8
        raise TimeError(DATE_OUT_OF_RANGE, "The birth falls on %s at this place, outside the supported range %s"
                        % (date_str(birth), _civil_range_text()))
    # IK-8: the sentence's condition is "the echo's civil date is later than vedicDayDate" (not the civil date of S,
    # which differs in the IK-3 polar note).
    counted = birth > tuple(ik)
    jd_tt = t + swe.deltat(t)  # IK-4: jdTt = t + ΔT(t)/86400 (pyswisseph returns ΔT in days)
    return {
        "jd_ut": t,
        "jd_tt": jd_tt,
        "delta_t_seconds": (jd_tt - t) * 86400,
        "sunrise": S,
        "next_sunrise": N,
        "elapsed_vighati": o["E"],
        "day_vighati": o["L"],
        "unit": unit,
        "offset_minutes": c,
        "wall": wall,
        "wall_iso": "%sT%s" % (date_str(birth), hms_str(wall)),
        "birth_civil_date": date_str(birth),
        "counted_from_previous_civil_date": counted,
        "sunrise_wall": S_wall,
        "message": resolved_message(ik, format_count(o["E"], o["L"], ghati, vighati), S_wall, c_s, unit, sun, birth,
                                    counted),
        # IK-8: the warnings after TIME_ISHTAKALA_RESOLVED, in ZR-5's order (fix round 5: TIME_LEGACY_ZONE_ID, then
        # TIME_HISTORICAL_ZONE; owner ruling 3: then TIME_TERRITORY_LEGAL_TIME)
        "notices": legacy_id_notice(legacy) + historical_zone_notice(zone_notice, utc_ms_of(S, jd_conv),
                                                                     utc_ms_of(t, jd_conv), c,
                                                                     settings.get(HISTORICAL_ZONE_PATH, True))
                   + territory_legal_notice(territory, utc_ms_of(t, jd_conv), c,
                                            sunrise={"utc_ms": utc_ms_of(S, jd_conv), "offset_minutes": c_s}),
    }


# ------------------------------------------------------------------------------------------------- IK-9 dump section

# dump_settings.calc leaves this section implements (IK-9: it reads only core.sunrise.*; it probes both units, so
# core.time.ishtakalaGhatiUnit has no effect and is listed as supported).
VARIANTS = {"time-ext": list(SUNRISE_DEFAULTS) + [UNIT_PATH]}


def TOLERANCE(path):
    """IK-9: floats are compared at 1e-9 (sunrise, next_sunrise, jd_ut, vighati); integers, strings and null exactly
    (compare.py never asks for those)."""
    return 1e-9, False


def _date_of_jdn(jdn):
    """The proleptic Gregorian date whose 12:00 UT is JD = jdn (an integer)."""
    y, m, d, _h = swe.revjul(float(jdn), swe.GREG_CAL)
    return y, m, d


def time_ext(case):
    """ARCHITECTURE dump entry point (key "time-ext"); IK-9 line by line, left to right, in IEEE doubles."""
    astro.init()
    sun = SunSettings.from_dump()
    dump_settings.value(UNIT_PATH, DEFAULT_UNIT)  # read and ignored: both units are probed
    jd = case["jd_ut"]
    tz = case["tz_offset_hours"]
    lat, lon = case["lat"], case["lon"]
    k = astro.date_line_shift(tz, lon)  # k = dateLineShift(o, lon), o = tz_offset_hours*60
    sky = Sky(lat, lon, case.get("alt", 0.0), k, sun)

    x = jd + 0.5 + tz / 24
    jdn = math.floor(x)
    f = x - jdn
    D = _date_of_jdn(jdn)
    S, N = sky.day_of_civil_date(*D)

    Ec = f * 3600
    gc = math.floor(Ec / 60)
    vc = Ec - 60 * gc
    probes = []
    for g, v in ((0, 0), (gc, vc), (29, 59.75), (59, 59.5), (60, 0), (60, 30)):
        for unit in UNITS:
            o = outcome(S, N, g, v, unit)
            probes.append({"unit": unit, "ghati": g, "vighati": v, "jd_ut": o["jd_ut"], "error": o["error"]})

    St = sky.vedic_day_at(jd)["sunrise"]
    if St is None:
        roundtrip = {"vedic_day_date": None, "ghati": None, "vighati": None, "jd_ut": None, "error": POLAR}
    else:
        Dt = _date_of_jdn(math.floor(St + 0.5 + tz / 24))
        Et = (jd - St) * 3600
        gt = math.floor(Et / 60)
        vt = Et - 60 * gt
        S2, N2 = sky.day_of_civil_date(*Dt)
        o = outcome(S2, N2, gt, vt, MEAN)
        roundtrip = {"vedic_day_date": date_str(Dt), "ghati": gt, "vighati": vt, "jd_ut": o["jd_ut"],
                     "error": o["error"]}

    return {"vedic_day_date": date_str(D), "sunrise": S, "next_sunrise": N, "probes": probes, "roundtrip": roundtrip}
