"""Independent reference implementation of the nakshatra dashas (N-version oracle).

Written ONLY from docs/spec/dashas.md, docs/spec/astro-core.md and the
"Cross-check canonical dump" section of docs/ARCHITECTURE.md.  It deliberately
imports no other oracle rule module so that it stays independent (the dump-settings
reader is imported lazily, for the dump section only).

Implemented (spec DEFAULT settings unless a keyword argument overrides them):
  * Vimshottari  (dashas.md §2)  - vimshottari(case) gives the 2-level dump list,
                                   vimshottari_levels(case, depth) any depth 1..6,
                                   vimshottari_running(case, jd, depth) lazy path lookup.
  * Yogini       (dashas.md §3)  - yogini(case, levels=3)
  * Ashtottari   (dashas.md §4)  - ashtottari(case, levels=3), ashtottari_applicable(...)
  * Year lengths (dashas.md §1.2) - the six linear lengths, `custom`, and the two non-linear
                                   ones: `calendarYear` (§1.2.2) and `trueSolarSidereal` (§1.2.1).
  * Calendar zone (dashas.md §1.2.2 "Calendar zone Z", "Z.birthUtcMs") - chart_calendar_zone(input, time).
  * Year offsets (dashas.md §1.2 "Year offsets") - every period carries start_y / end_y.
  * dasha_at     (dashas.md §2.5) - running chain at an instant, any system (also chara.py trees).
  * Seed sensitivity (dashas.md §1.8) - seed_sensitivity(tree).

The tree API used by E14 is nakshatra_dasha(system, jd_birth, settings, lat, lon) -> Tree.

All instants are Julian Days in UT (dashas.md §0.2 "Time base").
"""

import bisect
import math
import os
import re

import swisseph as swe

# ---------------------------------------------------------------------------
# Ephemeris access (astro-core §1.1-§1.3, §2.1-§2.3, §3.2)
# ---------------------------------------------------------------------------

_HERE = os.path.dirname(os.path.abspath(__file__))
EPHE_PATH = os.path.normpath(os.path.join(_HERE, "..", "..", "resources", "ephe"))

# astro-core §1.2: SEFLG_SWIEPH | SEFLG_SPEED | SEFLG_SIDEREAL
FLAGS_SID = swe.FLG_SWIEPH | swe.FLG_SPEED | swe.FLG_SIDEREAL

# astro-core §1.3: usable JD_UT range of the shipped SE files
JD_MIN_USABLE = 2378496.548
JD_MAX_USABLE = 2597641.493


class EphemerisError(Exception):
    """astro-core §1.3: never fall back to Moshier silently."""


def _init_ephemeris():
    # astro-core §1.1: set path and sidereal mode before every chart computation.
    # Default ayanamsa = LAHIRI (astro-core §2.3), t0/ayan_t0 = 0 (predefined mode).
    swe.set_ephe_path(EPHE_PATH)
    swe.set_sid_mode(swe.SIDM_LAHIRI, 0, 0)


def _check_range(jd_ut):
    # astro-core §1.3: every SE call must lie inside the usable file range.
    if not (JD_MIN_USABLE <= jd_ut <= JD_MAX_USABLE):
        raise EphemerisError("JD_UT %r outside usable SE range" % jd_ut)


def sidereal_body(jd_ut, body):
    """Sidereal (lon, lat, speed) of an SE body; astro-core §1.2, §1.3, §2.1."""
    _init_ephemeris()
    _check_range(jd_ut)
    xx, retflag = swe.calc_ut(jd_ut, body, FLAGS_SID)
    if retflag < 0:
        raise EphemerisError("calc_ut failed")
    if (retflag & swe.FLG_SWIEPH) == 0:
        raise EphemerisError("Swiss Ephemeris file not used (flag %d)" % retflag)
    return norm(xx[0]), xx[1], xx[3]


def moon_longitude(jd_ut):
    """Sidereal apparent geocentric Moon longitude, astro-core §2.1 (dashas.md intro)."""
    return sidereal_body(jd_ut, swe.MOON)[0]


def ascendant_longitude(jd_ut, lat, lon):
    """Sidereal Lagna, astro-core §1.2 houses_ex(..., SEFLG_SIDEREAL).

    The Ascendant does not depend on the house system; 'E' (equal) is used so the
    call cannot fail at high latitude.
    """
    _init_ephemeris()
    _check_range(jd_ut)
    _cusps, ascmc = swe.houses_ex(jd_ut, lat, lon, b"E", swe.FLG_SIDEREAL)
    return norm(ascmc[0])


# ---------------------------------------------------------------------------
# Numeric conventions (dashas.md §0.2, astro-core §1.4)
# ---------------------------------------------------------------------------

def norm(x):
    """astro-core §1.4: map any real to [0, 360) with the r >= 360 guard."""
    r = math.fmod(x, 360.0)
    if r < 0:
        r = r + 360.0
    if r >= 360.0:
        r = r - 360.0
    return r


def signed_diff(a, b):
    """astro-core §1.4: signedDiff(a, b) in [-180, 180)."""
    return norm(a - b + 180.0) - 180.0


def sign_index(lon):
    """astro-core §1.4: boundary belongs to the later sign."""
    return int(math.floor(norm(lon) / 30.0))


def nakshatra_frac(lon):
    """dashas.md §0.2: exact-first nakshatra index and elapsed fraction (no epsilon).

    q = norm(lon) * 27 / 360 (multiply FIRST), nak = floor(q), frac = q - nak.
    """
    q = norm(lon) * 27 / 360
    nak = int(math.floor(q))
    if nak > 26:  # defensive, per spec
        nak = 26
    frac = q - nak
    return nak, frac


# ---------------------------------------------------------------------------
# Year length (dashas.md §1.2) and generation horizon (§1.5)
# ---------------------------------------------------------------------------

SIDEREAL_YEAR = 365.256363004
YEAR_DAYS = {
    "sidereal": SIDEREAL_YEAR,  # DEFAULT
    "julian": 365.25,
    "gregorian": 365.2425,
    "tropical": 365.24219,
    "savana": 360.0,
    # §1.2 E14-YL-01 [SSB I.29, I.37]: civil days per Mahayuga / solar revolutions per Mahayuga, evaluated as that
    # float64 division (exact integers, so Python's int true division equals the IEEE division).
    "suryaSiddhanta": 1577917828 / 4320000,
}
# §1.2 / §1.7: the two non-linear lengths report a yearDays that no boundary uses (month -> day conversion only)
NONLINEAR_YEAR_DAYS = {"calendarYear": 365.2425, "trueSolarSidereal": SIDEREAL_YEAR}
YEAR_LENGTHS = ["sidereal", "julian", "gregorian", "tropical", "savana", "suryaSiddhanta", "calendarYear",
                "trueSolarSidereal", "custom"]
DEFAULT_YEAR_LENGTH = "sidereal"
DEFAULT_MAX_AGE_YEARS = 120
DEFAULT_CUSTOM_YEAR_DAYS = 365.256363004


def year_days(year_length=DEFAULT_YEAR_LENGTH, custom_year_days=DEFAULT_CUSTOM_YEAR_DAYS):
    """DashaTree.yearDays of a year length (dashas.md §1.2 table; §1.7 for the two non-linear lengths)."""
    if year_length == "custom":
        v = float(custom_year_days)
        if not (v > 0 and math.isfinite(v)):
            raise ValueError("dasha.customYearDays must be a finite number > 0")
        return v
    if year_length in YEAR_DAYS:
        return YEAR_DAYS[year_length]
    if year_length in NONLINEAR_YEAR_DAYS:
        return NONLINEAR_YEAR_DAYS[year_length]
    raise ValueError("unsupported year length %r" % year_length)


# ---------------------------------------------------------------------------
# Proleptic Gregorian civil calendar (dashas.md §1.2.2; display §9.6.2)
# ---------------------------------------------------------------------------

MS_PER_DAY = 86400000
MS_PER_HOUR = 3600000
JD_UNIX_EPOCH = 2440587.5  # 1970-01-01T00:00Z


def is_leap(y):
    """§1.2.2 leap(y)."""
    return (y % 4 == 0 and y % 100 != 0) or y % 400 == 0


def days_in_month(y, m):
    if m == 2:
        return 29 if is_leap(y) else 28
    return 30 if m in (4, 6, 9, 11) else 31


def day_index(y, m, d):
    """§1.2.2 dayIndex: days from 1970-01-01 to (y, m, d), proleptic Gregorian (days_from_civil, floor division)."""
    y = y - 1 if m <= 2 else y
    era = y // 400
    yoe = y - era * 400                                   # [0, 399]
    doy = (153 * ((m + 9) % 12) + 2) // 5 + d - 1         # [0, 365], March-based
    doe = yoe * 365 + yoe // 4 - yoe // 100 + doy         # [0, 146096]
    return era * 146097 + doe - 719468


def civil(z):
    """§1.2.2 civil(D): inverse of day_index -> (y, m, d)."""
    z = z + 719468
    era = z // 146097
    doe = z - era * 146097
    yoe = (doe - doe // 1460 + doe // 36524 - doe // 146096) // 365
    y = yoe + era * 400
    doy = doe - (365 * yoe + yoe // 4 - yoe // 100)
    mp = (5 * doy + 2) // 153
    d = doy - (153 * mp + 2) // 5 + 1
    m = mp + 3 if mp < 10 else mp - 9
    return (y + 1 if m <= 2 else y), m, d


def js_round(x):
    """Math.round (half up, ties toward +infinity), exact for the magnitudes used here (|x| < 2^52 ms).

    §1.2.2 rounds 60000 x offsetMinutes: for whole-second offsets it only removes float noise; for an LMT offset
    (4 x longitude, fractions of a millisecond) it is the offset in whole ms that the display rule also applies."""
    return int(math.floor(x + 0.5))


def zone_offset_fn(zone):
    """Calendar zone Z (dashas.md §1.2.2) -> offMs(u): integer ms east of UTC at the UTC instant u (integer ms).

    Accepted forms (the oracle never looks a zone up; §1.2.2 "N-version check"):
      {"kind": "fixed", "offsetMinutes": m}                          -> round(60000 * m), constant
      {"kind": "iana", "zone": name, "initialOffsetMs": o0,
       "transitions": [[utcMs, offsetMs], ...]}                       -> offset history: the offset of the last
                                                                         transition with utcMs <= u, else o0
      {"kind": "clock", "segments": [seg, ...]}                     -> a birthplace clock (SCOPE rulings 9, 11):
                                                                         the offset of its last segment whose
                                                                         "fromUtcMs" is None or <= u; a segment is
                                                                         {"fromUtcMs", "kind": "fixed", "offsetMinutes"}
                                                                         or {"fromUtcMs", "kind": "zone", "zone",
                                                                         "initialOffsetMs", "transitions"} (its history,
                                                                         as the "iana" form)
      a callable u -> offset ms                                       -> used as is (tests)
    A dict form may also carry "birthUtcMs" (integer), the birth's UTC millisecond, read by CalendarYears
    (§1.2.2 "UT1 and UTC"); it does not change the offsets.
    """
    if callable(zone):
        return zone
    if not isinstance(zone, dict):
        raise ValueError("calendar zone must be an object")
    kind = zone.get("kind")
    if kind == "fixed":
        o = js_round(60000 * float(zone["offsetMinutes"]))
        return lambda u: o
    if kind in ("iana", "history"):
        o_init = int(zone["initialOffsetMs"])
        trans = sorted((int(a), int(b)) for a, b in zone.get("transitions", []))
        times = [a for a, _b in trans]
        offs = [b for _a, b in trans]

        def off(u):
            i = bisect.bisect_right(times, u) - 1
            return o_init if i < 0 else offs[i]
        return off
    if kind == "clock":
        segs = zone.get("segments")
        if not isinstance(segs, list) or not segs or len(segs) > MAX_CLOCK_SEGMENTS:
            raise ValueError("calendarYear: a clock needs 1 to %d segments" % MAX_CLOCK_SEGMENTS)
        starts, fns = [], []
        for i, seg in enumerate(segs):
            frm = seg.get("fromUtcMs")
            if i == 0:
                ok = frm is None
            else:
                ok = (isinstance(frm, int) and not isinstance(frm, bool) and abs(frm) <= 2 ** 53 - 1
                      and (starts[-1] is None or frm >= starts[-1]))
            if not ok:
                raise ValueError("calendarYear: clock segment %d starts at %r" % (i, frm))
            if seg.get("kind") == "fixed":
                m = seg.get("offsetMinutes")
                if isinstance(m, bool) or not isinstance(m, (int, float)) or not math.isfinite(m) or abs(m) >= 1440:
                    raise ValueError("calendarYear: clock segment %d offset %r" % (i, m))
                fns.append(zone_offset_fn({"kind": "fixed", "offsetMinutes": m}))
            elif seg.get("kind") == "zone":
                fns.append(zone_offset_fn({"kind": "iana", "initialOffsetMs": seg["initialOffsetMs"],
                                           "transitions": seg.get("transitions", [])}))
            else:
                raise ValueError("calendarYear: clock segment %d kind %r" % (i, seg.get("kind")))
            starts.append(frm)
        later = starts[1:]  # non-decreasing integers

        def off(u):
            # the last segment whose start is None (the first) or <= u
            return fns[bisect.bisect_right(later, u)](u)
        return off
    raise ValueError("unsupported calendar zone %r" % (zone,))


IANA_OFFSET_SOURCES = ("iana", "iana-choice", "iana-zoneLmt")
MAX_CLOCK_SEGMENTS = 256  # §1.2.2 "Where Z comes from at run time"
# §1.2.2 birthUtcMs: utcIso is wall - 60000 x offsetMinutes cut to a whole ms, the entered birth ms is
# wall - round(60000 x offsetMinutes); they are at most 1 ms apart when dateTime is the resolved wall time. Further
# apart, dateTime carries only the civil date (a resolution given with the input) and the utcIso ms is used.
MAX_ENTERED_UTC_MS = 1
_UTC_ISO = re.compile(r"^([+-]\d{6}|\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?Z$")


def ms_of_utc_iso(text):
    """ISO-8601 UTC string (as Date.prototype.toISOString writes it) -> integer ms since 1970-01-01T00:00Z."""
    m = _UTC_ISO.match(text) if isinstance(text, str) else None
    if m is None:
        raise ValueError("calendar zone: unreadable utcIso %r" % (text,))
    y, mo, d, h, mi, s = (int(g) for g in m.groups()[:6])
    frac = int((m.group(7) or "0").ljust(3, "0"))
    return day_index(y, mo, d) * MS_PER_DAY + ((h * 60 + mi) * 60 + s) * 1000 + frac


def chart_calendar_zone(inp, time):
    """dashas.md §1.2.2 "Calendar zone Z" and "birthUtcMs": the calendar zone of a chart from its input and its time
    resolution (the rule dashaCalendarZone implements in the engine), written from the spec text.

    inp:  {"timeMode", "place": {"tz"}, "dateTime": {"year", "month", "day", "hour", "minute", "second"},
           "timeKnown" (optional)}
    time: {"offsetMinutes", "offsetSource", "utcIso", "unpinned" (optional, {"drift": bool}),
           "birthplaceClock" (optional, a list of segments)}

    Returns {"kind": "clock", "segments": the time's birthplaceClock} when the time carries one, the birth is resolved
    (offsetMinutes not None) and timeMode is neither "fixedOffset" nor "lmt" (SCOPE rulings 9, 11; before the two
    rules below); else {"kind": "iana", "zone": tz} (timeMode "zone", or "ishtakala": an iṣṭakāla whose offset came from
    the zone's rules is a zone chart, SCOPE ruling 13) or {"kind": "fixed", "offsetMinutes": m}; plus "birthUtcMs" when utcIso is
    set. birthUtcMs is wall - round(60000 x offsetMinutes) (wall = the entered date and time as UTC-encoded ms) for an
    entered clock time (timeMode != "ishtakala", timeKnown not false) whose wall is the resolved one (within 1 ms of
    utcIso), so that its reading under the offset used at birth is exactly the entered wall time; otherwise the ms of
    utcIso. ValueError (INVALID_INPUT) when a fixed zone has no offset. An IANA zone still needs its offset history
    (zone_offset_fn) before CalendarYears reads it (§1.2.2 "N-version check")."""
    off_min = time.get("offsetMinutes")
    utc_iso = time.get("utcIso")
    birth_ms = None
    if utc_iso is not None:
        birth_ms = ms_of_utc_iso(utc_iso)
        if inp.get("timeKnown") is not False and inp["timeMode"] != "ishtakala" and off_min is not None:
            dt = inp["dateTime"]
            wall = (day_index(dt["year"], dt["month"], dt["day"]) * MS_PER_DAY
                    + ((dt["hour"] * 60 + dt["minute"]) * 60 + dt["second"]) * 1000)
            entered = wall - js_round(60000 * float(off_min))
            if abs(entered - birth_ms) <= MAX_ENTERED_UTC_MS:
                birth_ms = entered
    drift = (time.get("unpinned") or {}).get("drift") is True
    clock = time.get("birthplaceClock")
    if clock is not None and off_min is not None and inp["timeMode"] not in ("fixedOffset", "lmt"):
        z = {"kind": "clock", "segments": clock}
    elif inp["timeMode"] in ("zone", "ishtakala") and time.get("offsetSource") in IANA_OFFSET_SOURCES and not drift:
        z = {"kind": "iana", "zone": inp["place"]["tz"]}
    else:
        if off_min is None:
            raise ValueError("calendar zone: the birth time is not resolved")
        z = {"kind": "fixed", "offsetMinutes": off_min}
    if birth_ms is not None:
        z["birthUtcMs"] = birth_ms
    return z


# ---------------------------------------------------------------------------
# Year models: linear, calendarYear (§1.2.2), trueSolarSidereal (§1.2.1)
# ---------------------------------------------------------------------------

class LinearYears:
    """`sidereal`, `julian`, `gregorian`, `tropical`, `savana`, `suryaSiddhanta`, `custom`: jd = jdBirth + Y * yd."""
    linear = True

    def __init__(self, year_length, yd):
        self.year_length = year_length
        self.year_days = yd
        self.yd = yd


class CalendarYears:
    """dashas.md §1.2.2: whole years on the birth anniversary at the birth wall time in zone Z; fractions scaled by the
    civil year that follows the last whole anniversary."""
    linear = False
    year_length = "calendarYear"
    year_days = NONLINEAR_YEAR_DAYS["calendarYear"]

    def __init__(self, jd_birth, zone):
        if zone is None:
            raise ValueError("calendarYear needs the calendar zone Z (dashas.md §1.2.2)")
        self.jd_birth = jd_birth
        self.zone = zone
        self.off = zone_offset_fn(zone)
        # Birth wall time, computed once per tree
        uJ = int(math.floor((jd_birth - JD_UNIX_EPOCH) * MS_PER_DAY + 0.5))  # nearest ms of jdBirthUt
        # §1.2.2 "UT1 and UTC": u0 = Z.birthUtcMs (the birth's UTC millisecond) when Z carries it, else uJ;
        # INVALID_INPUT when the two are more than 2000 ms apart (they would describe different births).
        bu = zone.get("birthUtcMs") if isinstance(zone, dict) else None
        if bu is None:
            u0 = uJ
        else:
            if isinstance(bu, bool) or not isinstance(bu, int):
                raise ValueError("calendar zone birthUtcMs must be an integer")
            u0 = bu
            if abs(u0 - uJ) > 2000:
                raise ValueError("calendarYear: birthUtcMs is %d ms away from jdBirthUt" % (u0 - uJ))
        o0 = self.off(u0)
        w0 = u0 + o0
        D0 = w0 // MS_PER_DAY
        t0 = w0 - D0 * MS_PER_DAY
        self.u0, self.o0, self.w0, self.D0, self.t0 = u0, o0, w0, D0, t0
        self.y0, self.m0, self.d0 = civil(D0)
        # §1.2.2 B, the base of A(n) for n != 0: the birth's UTC millisecond as a JD when Z carries birthUtcMs (so an
        # anniversary read as UTC is exactly the birth wall time although jdBirthUt is UT1), else jdBirthUt itself.
        self.B = jd_birth if bu is None else JD_UNIX_EPOCH + bu / MS_PER_DAY
        self._A = {0: jd_birth}  # A(0) = jdBirthUt exactly, never recomputed

    def anniversary_date(self, n):
        y, m, d = self.y0 + n, self.m0, self.d0
        if m == 2 and d == 29 and not is_leap(y):
            d = 28  # 29 Feb birth: 28 Feb in common years
        return y, m, d

    def A(self, n):
        n = int(n)
        if n in self._A:
            return self._A[n]
        off, o0 = self.off, self.o0
        y, m, d = self.anniversary_date(n)
        Dn = day_index(y, m, d)
        L = Dn * MS_PER_DAY + self.t0  # the birth wall time on that date, UTC-encoded
        O = set(off(L + k * MS_PER_HOUR) for k in range(-36, 37))  # every offset in force within +-36 h of L
        V = [o for o in O if off(L - o) == o]  # offsets under which the wall time L exists
        if V:  # 1 element normally; 2 in a DST overlap
            o_star = o0 if o0 in V else max(V)  # overlap: keep the birth offset if possible, else the earlier one
        else:  # L falls in a DST gap: the offset before the transition, wall time moves forward by the gap
            o_star = off(L - max(O))
        a = (self.B + (Dn - self.D0)) + (o0 - o_star) / MS_PER_DAY  # evaluate in this order, float64
        self._A[n] = a
        return a

    def instant(self, Y):
        n = math.floor(Y)
        f = Y - n
        if f == 0:
            return self.A(n)
        a = self.A(n)
        return a + f * (self.A(n + 1) - a)  # evaluate exactly in this form


class TrueSolarYears:
    """dashas.md §1.2.1: Y years after birth = the instant the sidereal Sun has advanced 360*Y degrees.

    R1 (Review log): instant(Y) is None when t0 = jdBirth + Y*365.256363004 is within 10 days of the usable range ends.
    Excluded from the N-version zero-mismatch gate (tolerance 1e-5 d against an independent root finder)."""
    linear = False
    year_length = "trueSolarSidereal"
    year_days = NONLINEAR_YEAR_DAYS["trueSolarSidereal"]

    def __init__(self, jd_birth):
        self.jd_birth = jd_birth
        self.lam0, _lat, self.speed0 = sidereal_body(jd_birth, swe.SUN)
        self._cache = {}

    def in_range(self, Y):
        t0 = self.jd_birth + Y * SIDEREAL_YEAR
        return not (t0 - 10 < JD_MIN_USABLE or t0 + 10 > JD_MAX_USABLE)

    def instant(self, Y):
        if Y in self._cache:
            return self._cache[Y]
        if not self.in_range(Y):
            return None
        t = self.jd_birth + Y * SIDEREAL_YEAR
        target = self.lam0 + 360.0 * Y
        for _ in range(60):
            lon, _lat, spd = sidereal_body(t, swe.SUN)
            dt = signed_diff(lon, target) / spd  # A(t) - 360Y, folded (|A - 360Y| < 4 deg near t0)
            t = t - dt
            if abs(dt) < 1e-7:
                self._cache[Y] = t
                return t
        raise RuntimeError("true solar return did not converge")

    def sun_speed(self, jd):
        return sidereal_body(jd, swe.SUN)[2]


def year_model(year_length=DEFAULT_YEAR_LENGTH, jd_birth=None, custom_year_days=DEFAULT_CUSTOM_YEAR_DAYS,
               calendar_zone=None):
    if year_length == "calendarYear":
        return CalendarYears(jd_birth, calendar_zone)
    if year_length == "trueSolarSidereal":
        return TrueSolarYears(jd_birth)
    return LinearYears(year_length, year_days(year_length, custom_year_days))


# ---------------------------------------------------------------------------
# Common machinery (dashas.md §1.1 proportional subdivision)
# ---------------------------------------------------------------------------

def subdivide(p_start, p_end, order, years, total, first_key):
    """dashas.md §1.1: children of one period (linear year lengths).

    Boundary i = parentStart + D * cum / total with an integer cumulative sum;
    last child's end is exactly parent end.  Returns [(key, start, end), ...].
    """
    n = len(order)
    k0 = order.index(first_key)
    D = p_end - p_start
    cum = 0
    out = []
    for i in range(n):
        r = order[(k0 + i) % n]
        s = p_start + D * cum / total
        cum += years[r]
        e = p_end if i == n - 1 else p_start + D * cum / total
        out.append((r, s, e))
    return out


def subdivide_equal(p_start, p_end, order, first_key):
    """dashas.md §3 yogini.subdivision = "equal": boundaries parentStart + D*i/8."""
    n = len(order)
    k0 = order.index(first_key)
    D = p_end - p_start
    out = []
    for i in range(n):
        r = order[(k0 + i) % n]
        s = p_start + D * i / n
        e = p_end if i == n - 1 else p_start + D * (i + 1) / n
        out.append((r, s, e))
    return out


def rotate(order, first_key):
    k0 = order.index(first_key)
    return [order[(k0 + i) % len(order)] for i in range(len(order))]


def period(key, level, start_y, end_y, start_jd, end_jd, **extra):
    """dashas.md §0.5 period plus the §1.2 year offsets (start_y / end_y = startYearsFromBirth / endYearsFromBirth)."""
    p = {"key": key, "level": level, "start_jd": start_jd, "end_jd": end_jd, "start_y": start_y, "end_y": end_y}
    p.update(extra)
    return p


def child_periods(parent, keys, weights, total, model):
    """dashas.md §1.1 and §1.2 "Year offsets": the children of `parent`.

    Year offsets: parentStartY + (DY * cum) / total, DY = parentEndY - parentStartY, cum = integer cumulative weight.
    Linear lengths: JD = parentStart + D * cum / total (float JD arithmetic, §1.1); non-linear: JD = instant(Y).
    The last child ends exactly at the parent's end (Y and JD).  A zero-length parent gives every boundary = its start.
    """
    s, e, sY, eY = parent["start_jd"], parent["end_jd"], parent["start_y"], parent["end_y"]
    D = e - s
    DY = eY - sY
    level = parent["level"] + 1
    n = len(keys)
    cum = 0
    out = []
    for i in range(n):
        csY = sY + (DY * cum) / total
        cs = s + D * cum / total if model.linear else model.instant(csY)
        cum += weights[i]
        if i == n - 1:
            ceY, ce = eY, e
        else:
            ceY = sY + (DY * cum) / total
            ce = s + D * cum / total if model.linear else model.instant(ceY)
        if cs is None or ce is None:
            raise RuntimeError("R1: an interior boundary of a kept MD is undefined (internal error)")
        out.append(period(keys[i], level, csY, ceY, cs, ce))
    return out


def _r1_side(model, Y):
    """'before' / 'after': which end of the usable range made instant(Y) undefined (R1)."""
    return "before" if model.jd_birth + Y * SIDEREAL_YEAR - 10 < JD_MIN_USABLE else "after"


def layout_nakshatra_mds(jd_birth, first, elapsed, order, years, model, max_age_years):
    """dashas.md §1.4 + §1.5 + §2.2: MD list from the nominal (virtual) start of the first MD.

    Linear: t = jdBirth - (elapsed * years) * yd (V-23(e): left to right), end = start + years * yd (running float sum).
    Non-linear: start_y = -(elapsed * years[first]), end_y = start_y + years (running sum); JD = instant(Y).
    Stop after the first MD with end_y >= maxAge (§1.5, Review log C1: on years, never on the float JD sum).
    Returns (mds, omitted) with omitted = {"before": n, "after": n} (R1, trueSolarSidereal only).
    """
    ey = elapsed * years[first]
    sy = -ey
    t = jd_birth - ey * model.yd if model.linear else model.instant(sy)
    k0 = order.index(first)
    mds = []
    omitted = {"before": 0, "after": 0}
    i = 0
    while True:
        lord = order[(k0 + i) % len(order)]
        y_end = sy + years[lord]
        end = t + years[lord] * model.yd if model.linear else model.instant(y_end)
        if t is None or end is None:
            omitted[_r1_side(model, sy if t is None else y_end)] += 1
        else:
            mds.append(period(lord, 1, sy, y_end, t, end))
        t = end
        sy = y_end
        i += 1
        if sy >= max_age_years:
            break
    return mds, omitted


class Tree:
    """A dasha tree (dashas.md §0.5): MD periods (eager to `levels` when built so), the child rule for lazy expansion
    (§2.4), the year model, and per-system information."""

    def __init__(self, system, model, periods, child_rule, max_levels, levels, **info):
        self.system = system
        self.model = model
        self.year_length = model.year_length
        self.year_days = model.year_days
        self.periods = periods
        self.child_rule = child_rule  # (key) -> (keys, weights, total)
        self.max_levels = max_levels
        self.levels = levels
        self.calendar_zone = getattr(model, "zone", None)
        self.info = info

    def children(self, node):
        """Eager children when present, else the system's child rule through lazy expansion (bit-identical)."""
        if "sub" in node:
            return node["sub"]
        keys, weights, total = self.child_rule(node["key"])
        return child_periods(node, keys, weights, total, self.model)

    def expand(self, depth):
        """Materialise `sub` down to `depth` levels (1 = MDs only)."""
        def rec(node):
            if node["level"] < depth:
                node["sub"] = self.children(node)
                for c in node["sub"]:
                    rec(c)
        for p in self.periods:
            rec(p)
        return self


# ---------------------------------------------------------------------------
# Running-period lookup (dashas.md §2.5 dashaAt, all four systems)
# ---------------------------------------------------------------------------

def _matches(p, t, side):
    s, e = p["start_jd"], p["end_jd"]
    if s == e:  # a zero-length period never matches
        return False
    if side == "right":
        return s <= t < e
    return s < t <= e


def dasha_at(tree, t, depth=None, side="right"):
    """dashas.md §2.5: {system, jdUt, side, depth, status, chain}; chain entries carry no children.

    tree.maxLevels of §2.5 is the configured level count (`tree.levels`: vimshottari.levels, yogini.levels,
    ashtottari.levels, chara.levels), not the system's largest depth (`tree.max_levels`)."""
    if not (isinstance(t, (int, float)) and math.isfinite(t)):
        raise ValueError("dashaAt: instant must be finite")
    if side not in ("right", "left"):
        raise ValueError("side must be 'right' or 'left'")
    configured = tree.levels
    if depth is None:
        depth = min(3, configured)
    if isinstance(depth, bool) or not (isinstance(depth, int) or (isinstance(depth, float) and depth.is_integer())):
        raise ValueError("dashaAt: depth must be an integer")
    depth = max(1, min(int(depth), configured))
    lst = tree.periods
    chain = []
    for level in range(1, depth + 1):
        hit = None
        for p in lst:
            if _matches(p, t, side):
                hit = p
                break
        if hit is None:
            break
        chain.append({k: v for k, v in hit.items() if k != "sub"})
        if level < depth:
            lst = tree.children(hit)
    if not tree.periods:
        status = "noTimeline"
    elif chain:
        status = "running"
    else:
        first = tree.periods[0]["start_jd"]
        status = "beforeTimeline" if (t < first if side == "right" else t <= first) else "afterTimeline"
    return {"system": tree.system, "jdUt": t, "side": side, "depth": depth, "status": status, "chain": chain}


def next_change(tree, t, depth=None):
    """§2.5: the earliest boundary strictly after t at any level <= depth: chain[last].endJdUt."""
    at = dasha_at(tree, t, depth, "right")
    return at["chain"][-1]["end_jd"] if at["chain"] else None


def previous_change(tree, t, depth=None):
    """§2.5: chain[last].startJdUt if it is < t, else dashaAt(t, left).chain[last].startJdUt."""
    at = dasha_at(tree, t, depth, "right")
    if at["chain"] and at["chain"][-1]["start_jd"] < t:
        return at["chain"][-1]["start_jd"]
    left = dasha_at(tree, t, depth, "left")
    return left["chain"][-1]["start_jd"] if left["chain"] else None


def running_path(tree, t):
    """§2.5: runningPath = dashaAt(tree, t, {depth: levels, side: 'right'}).chain."""
    return dasha_at(tree, t, tree.levels, "right")["chain"]


# ---------------------------------------------------------------------------
# Moon-ingress time method (dashas.md §1.3, balanceMethod = "time"; NOT default)
# ---------------------------------------------------------------------------

def _moon_cross(target, t0):
    """dashas.md §1.3: Newton on signedDiff(lambda_MO(t), target) / speed, |dt| < 1e-10 d."""
    # NOTE: 1e-10 d is below the float64 resolution of a JD near 2.4e6 (ulp ~4.7e-10 d), so the
    # iteration is also stopped once the correction is within one ulp of t (it can only oscillate
    # between neighbouring representable instants from there).  Recorded as a spec ambiguity.
    t = t0
    for _ in range(100):
        lon, _lat, spd = sidereal_body(t, swe.MOON)
        dt = signed_diff(lon, target) / spd
        t_new = t - dt
        if abs(dt) < 1e-10 or abs(dt) <= math.ulp(t) or t_new == t:
            return t_new
        t = t_new
    raise RuntimeError("Moon crossing did not converge")


def time_elapsed(jd_birth, nak):
    """dashas.md §1.3 `time` algorithm: (birth - ingress) / (egress - ingress)."""
    ingress = _moon_cross(nak * 40 / 3, jd_birth - 0.5)
    egress = _moon_cross(((nak + 1) % 27) * 40 / 3, jd_birth + 0.5)
    return (jd_birth - ingress) / (egress - ingress), ingress, egress


# ---------------------------------------------------------------------------
# Vimshottari (dashas.md §2)
# ---------------------------------------------------------------------------

# dashas.md §2.1: rotation starting at Ashwini.  Codes follow the ARCHITECTURE dump ("Su".."Ke").
VIM_ORDER = ["Ke", "Ve", "Su", "Mo", "Ma", "Ra", "Ju", "Sa", "Me"]
VIM_YEARS = {"Ke": 7, "Ve": 20, "Su": 6, "Mo": 10, "Ma": 7, "Ra": 18, "Ju": 16, "Sa": 19, "Me": 17}
VIM_TOTAL = 120


def vim_lord_of_nak(nak):
    """dashas.md §2.1: lordOfNak(nak) = VIM_ORDER[nak mod 9]."""
    return VIM_ORDER[nak % 9]


def vimshottari_seed(lam, jd_birth=None, balance_method="longitude", start_star=1):
    """dashas.md §2.2 first half: (L0, elapsed, balanceYears, nak, frac)."""
    nak, frac = nakshatra_frac(lam)
    if balance_method == "time":
        elapsed = time_elapsed(jd_birth, nak)[0]
    else:
        elapsed = frac
    star_nak = (nak + start_star - 1) % 27  # §2.6
    L0 = VIM_ORDER[star_nak % 9]
    balance = (1 - elapsed) * VIM_YEARS[L0]
    return {"lord": L0, "elapsed": elapsed, "balance_years": balance, "nak": nak, "frac": frac}


def _model_from_kwargs(jd_birth, year_length, custom_year_days, calendar_zone, model):
    if model is not None:
        return model
    return year_model(year_length, jd_birth, custom_year_days, calendar_zone)


def vimshottari_mds(jd_birth, lam, year_length=DEFAULT_YEAR_LENGTH, max_age_years=DEFAULT_MAX_AGE_YEARS,
                    balance_method="longitude", start_star=1, custom_year_days=DEFAULT_CUSTOM_YEAR_DAYS,
                    calendar_zone=None, model=None):
    """dashas.md §2.2: list of (lord, start, end) mahadashas."""
    seed = vimshottari_seed(lam, jd_birth, balance_method, start_star)
    m = _model_from_kwargs(jd_birth, year_length, custom_year_days, calendar_zone, model)
    mds, _om = layout_nakshatra_mds(jd_birth, seed["lord"], seed["elapsed"], VIM_ORDER, VIM_YEARS, m, max_age_years)
    return [(p["key"], p["start_jd"], p["end_jd"]) for p in mds]


def _vim_rule(key):
    """dashas.md §2.3: each child sequence starts with the parent's own lord; total 120."""
    keys = rotate(VIM_ORDER, key)
    return keys, [VIM_YEARS[k] for k in keys], VIM_TOTAL


def _vim_children(key, start, end):
    """dashas.md §2.3 (linear JD form)."""
    return subdivide(start, end, VIM_ORDER, VIM_YEARS, VIM_TOTAL, key)


def _legacy(node):
    """Period -> the ARCHITECTURE dump node {lord, start_jd, end_jd[, sub]}."""
    out = {"lord": node["key"], "start_jd": node["start_jd"], "end_jd": node["end_jd"]}
    if "sub" in node:
        out["sub"] = [_legacy(c) for c in node["sub"]]
    return out


def _tree(key, start, end, depth, child_fn):
    """Recursive period tree; child_fn(key, start, end) -> [(key, s, e)]."""
    node = {"lord": key, "start_jd": start, "end_jd": end}
    if depth > 1:
        node["sub"] = [_tree(k, s, e, depth - 1, child_fn) for (k, s, e) in child_fn(key, start, end)]
    return node


def vimshottari_tree(jd_birth, lam, depth=2, **settings):
    """dashas.md §2.2-§2.4: nested list down to `depth` levels (1..6)."""
    if not 1 <= depth <= 6:
        raise ValueError("depth must be 1..6")
    t = _vimshottari_tree_obj(jd_birth, lam, depth, **settings).expand(depth)
    return [_legacy(p) for p in t.periods]


def _vimshottari_tree_obj(jd_birth, lam, levels, year_length=DEFAULT_YEAR_LENGTH,
                          max_age_years=DEFAULT_MAX_AGE_YEARS, balance_method="longitude", start_star=1,
                          custom_year_days=DEFAULT_CUSTOM_YEAR_DAYS, calendar_zone=None, model=None):
    seed = vimshottari_seed(lam, jd_birth, balance_method, start_star)
    m = _model_from_kwargs(jd_birth, year_length, custom_year_days, calendar_zone, model)
    mds, omitted = layout_nakshatra_mds(jd_birth, seed["lord"], seed["elapsed"], VIM_ORDER, VIM_YEARS, m,
                                        max_age_years)
    return Tree("vimshottari", m, mds, _vim_rule, 6, levels, seed=seed, omitted=omitted)


def vimshottari(case, **settings):
    """ARCHITECTURE dump: [{lord, start_jd, end_jd, sub: [{lord, start_jd, end_jd}]}] (2 levels).

    Without keyword settings (the dump): the dasha settings of the case's dump_settings.calc patch (DUMP_LEAVES,
    dump_dasha_settings) through the E14 tree API; with keyword settings, the legacy vimshottari_tree API."""
    jd = case["jd_ut"]
    if not settings:
        t = nakshatra_dasha("vimshottari", jd, dump_dasha_settings(case), case.get("lat"), case.get("lon"), levels=2)
        return [_legacy(p) for p in t.expand(2).periods]
    return vimshottari_tree(jd, moon_longitude(jd), 2, **settings)


def vimshottari_levels(case, depth=5, **settings):
    """Full tree down to `depth` (default 5 = vimshottari.levels default, dashas.md §2.4)."""
    jd = case["jd_ut"]
    return vimshottari_tree(jd, moon_longitude(jd), depth, **settings)


def vimshottari_running_at(jd_birth, lam, jd, depth=5, **settings):
    """dashas.md §2.5: descend picking the child with start <= jd < end (lazy, no full tree)."""
    t = _vimshottari_tree_obj(jd_birth, lam, depth, **settings)
    return [{"lord": p["key"], "start_jd": p["start_jd"], "end_jd": p["end_jd"]}
            for p in dasha_at(t, jd, depth, "right")["chain"]]


def vimshottari_running(case, jd, depth=5, **settings):
    jd_b = case["jd_ut"]
    return vimshottari_running_at(jd_b, moon_longitude(jd_b), jd, depth, **settings)


# ---------------------------------------------------------------------------
# Yogini (dashas.md §3)
# ---------------------------------------------------------------------------

# (name, planet, years); dashas.md §3, BPHS 46.195-199
YOGINI = [("Mangala", "Mo", 1), ("Pingala", "Su", 2), ("Dhanya", "Ju", 3), ("Bhramari", "Ma", 4),
          ("Bhadrika", "Me", 5), ("Ulka", "Sa", 6), ("Siddha", "Ve", 7), ("Sankata", "Ra", 8)]
YOG_ORDER = [y[0] for y in YOGINI]
YOG_YEARS = {y[0]: y[2] for y in YOGINI}
YOG_PLANET = {y[0]: y[1] for y in YOGINI}
YOG_TOTAL = 36


def yogini_seed(lam, jd_birth=None, balance_method="longitude"):
    """dashas.md §3: n = nak+1; r = (n+3) mod 8 (0 -> 8); first = YOGINI[r-1]."""
    nak, frac = nakshatra_frac(lam)
    elapsed = time_elapsed(jd_birth, nak)[0] if balance_method == "time" else frac
    r = (nak + 1 + 3) % 8
    if r == 0:
        r = 8
    first = YOG_ORDER[r - 1]
    return {"yogini": first, "lord": YOG_PLANET[first], "elapsed": elapsed,
            "balance_years": (1 - elapsed) * YOG_YEARS[first], "nak": nak, "frac": frac}


def _yogini_rule(subdivision):
    def rule(key):
        keys = rotate(YOG_ORDER, key)
        if subdivision == "equal":  # §3: 8 equal children, boundaries parentStart + D*i/8 (cum = i, total = 8)
            return keys, [1] * 8, 8
        return keys, [YOG_YEARS[k] for k in keys], YOG_TOTAL
    return rule


def _yogini_tree_obj(jd_birth, lam, levels=3, year_length=DEFAULT_YEAR_LENGTH, max_age_years=DEFAULT_MAX_AGE_YEARS,
                     subdivision="proportional", balance_method="longitude",
                     custom_year_days=DEFAULT_CUSTOM_YEAR_DAYS, calendar_zone=None, model=None):
    if subdivision not in ("proportional", "equal"):
        raise ValueError("unsupported yogini.subdivision %r" % subdivision)
    seed = yogini_seed(lam, jd_birth, balance_method)
    m = _model_from_kwargs(jd_birth, year_length, custom_year_days, calendar_zone, model)
    mds, omitted = layout_nakshatra_mds(jd_birth, seed["yogini"], seed["elapsed"], YOG_ORDER, YOG_YEARS, m,
                                        max_age_years)
    return Tree("yogini", m, mds, _yogini_rule(subdivision), 5, levels, seed=seed, omitted=omitted)


def _yogini_legacy(node):
    out = {"lord": YOG_PLANET[node["key"]], "start_jd": node["start_jd"], "end_jd": node["end_jd"],
           "yogini": node["key"]}
    if "sub" in node:
        out["sub"] = [_yogini_legacy(c) for c in node["sub"]]
    return out


def yogini_tree(jd_birth, lam, levels=3, **settings):
    """dashas.md §3: MDs cycle Mangala..Sankata; AD/PD proportional (total 36) by default."""
    t = _yogini_tree_obj(jd_birth, lam, levels, **settings).expand(levels)
    return [_yogini_legacy(p) for p in t.periods]


def yogini(case, levels=3, **settings):
    jd = case["jd_ut"]
    return yogini_tree(jd, moon_longitude(jd), levels, **settings)


# ---------------------------------------------------------------------------
# Ashtottari (dashas.md §4)
# ---------------------------------------------------------------------------

ASH_ORDER = ["Su", "Mo", "Ma", "Me", "Sa", "Ju", "Ra", "Ve"]
ASH_YEARS = {"Su": 6, "Mo": 15, "Ma": 8, "Me": 17, "Sa": 10, "Ju": 19, "Ra": 12, "Ve": 21}
ASH_TOTAL = 108
# §4.2 bphs28Abhijit part boundaries of the Saturn group (degrees)
ABHIJIT_B = [253 + 1 / 3, 266 + 2 / 3, 276 + 2 / 3, 280 + 8 / 9, 293 + 1 / 3]


def _build_ash_group():
    """dashas.md §4.2 arc27 group table: groups start at Ardra (idx 5), sizes 4,3,4,3,3,3,4,3."""
    sizes = {"Su": 4, "Mo": 3, "Ma": 4, "Me": 3, "Sa": 3, "Ju": 3, "Ra": 4, "Ve": 3}
    table = {}
    nak = 5
    for lord in ASH_ORDER:
        c = sizes[lord]
        for k in range(c):
            table[nak % 27] = (lord, k, c)
            nak += 1
    assert len(table) == 27
    return table


ASH_GROUP = _build_ash_group()


def abhijit_part(lamn):
    """§4.2 bphs28Abhijit: j with b[j] <= lambda < b[j+1] (0 when no part contains it, as before)."""
    for jj in range(4):
        if ABHIJIT_B[jj] <= lamn < ABHIJIT_B[jj + 1]:
            return jj
    return 0


def ashtottari_seed(lam, jd_birth=None, scheme="arc27", balance_method="longitude"):
    """dashas.md §4.2: elapsed = (k + frac) / c (arc27, DEFAULT) or the bphs28Abhijit split."""
    nak, frac = nakshatra_frac(lam)
    L, k, c = ASH_GROUP[nak]
    if scheme not in ("arc27", "bphs28Abhijit"):
        raise ValueError("unsupported ashtottari.nakshatraScheme %r" % scheme)
    part = None
    if scheme == "bphs28Abhijit" and L == "Sa":
        lamn = norm(lam)
        j = abhijit_part(lamn)
        lo, hi = ABHIJIT_B[j], ABHIJIT_B[j + 1]
        if balance_method == "time":
            # §4.2: "With balanceMethod = time, use each part's ingress/egress times in the same way."
            ingress = _moon_cross(lo, jd_birth - 0.5)
            egress = _moon_cross(hi, jd_birth + 0.5)
            within = (jd_birth - ingress) / (egress - ingress)
            part = {"j": j, "lo": lo, "hi": hi, "ingress": ingress, "egress": egress}
        else:
            within = (lamn - lo) / (hi - lo)
            part = {"j": j, "lo": lo, "hi": hi}
        elapsed = (j + within) / 4
    else:
        if balance_method == "time":
            frac = time_elapsed(jd_birth, nak)[0]
        elapsed = (k + frac) / c
    return {"lord": L, "elapsed": elapsed, "balance_years": (1 - elapsed) * ASH_YEARS[L],
            "nak": nak, "frac": frac, "k": k, "c": c, "part": part}


def ashtottari_ad_first(md_lord, antardasha_start="dashaLord"):
    """dashas.md §4.3: dashaLord (DEFAULT) or nextLord."""
    if antardasha_start == "nextLord":
        return ASH_ORDER[(ASH_ORDER.index(md_lord) + 1) % len(ASH_ORDER)]
    if antardasha_start != "dashaLord":
        raise ValueError("unsupported ashtottari.antardashaStart %r" % antardasha_start)
    return md_lord


def _ashtottari_rule(antardasha_start):
    def rule(key):
        # §4.3: "Deeper levels use the same rule recursively" -> same start rule at every level.
        keys = rotate(ASH_ORDER, ashtottari_ad_first(key, antardasha_start))
        return keys, [ASH_YEARS[k] for k in keys], ASH_TOTAL
    return rule


def _ashtottari_tree_obj(jd_birth, lam, levels=3, year_length=DEFAULT_YEAR_LENGTH,
                         max_age_years=DEFAULT_MAX_AGE_YEARS, scheme="arc27", antardasha_start="dashaLord",
                         balance_method="longitude", custom_year_days=DEFAULT_CUSTOM_YEAR_DAYS, calendar_zone=None,
                         model=None):
    seed = ashtottari_seed(lam, jd_birth, scheme, balance_method)
    m = _model_from_kwargs(jd_birth, year_length, custom_year_days, calendar_zone, model)
    mds, omitted = layout_nakshatra_mds(jd_birth, seed["lord"], seed["elapsed"], ASH_ORDER, ASH_YEARS, m,
                                        max_age_years)
    return Tree("ashtottari", m, mds, _ashtottari_rule(antardasha_start), 5, levels, seed=seed, omitted=omitted)


def ashtottari_tree(jd_birth, lam, levels=3, **settings):
    """dashas.md §4: 108-year cycle repeated; proportional subdivision with total 108."""
    t = _ashtottari_tree_obj(jd_birth, lam, levels, **settings).expand(levels)
    return [_legacy(p) for p in t.periods]


def ashtottari(case, levels=3, **settings):
    jd = case["jd_ut"]
    return ashtottari_tree(jd, moon_longitude(jd), levels, **settings)


# dashas.md §4.4 [IMPL]: single Parashari lord (Sc -> Ma, Aq -> Sa)
SIGN_LORD = ["Ma", "Ve", "Me", "Mo", "Su", "Me", "Ve", "Ma", "Ju", "Sa", "Sa", "Ju"]


def ashtottari_applicable_signs(lagna_sign, lagna_lord_sign, rahu_sign):
    """dashas.md §4.4 rahuFromLagnaLord: RA not in Lagna AND count(LL->RA) in {1,4,7,10,5,9}."""
    if rahu_sign == lagna_sign:
        return False
    count = ((rahu_sign - lagna_lord_sign) % 12) + 1  # §0.2 inclusive forward count
    return count in (1, 4, 7, 10, 5, 9)


_BODY_ID = {"Su": swe.SUN, "Mo": swe.MOON, "Ma": swe.MARS, "Me": swe.MERCURY, "Ju": swe.JUPITER,
            "Ve": swe.VENUS, "Sa": swe.SATURN}


def ashtottari_applicable(case):
    """dashas.md §4.4 for a chart: Lagna sign, its lord's D1 sign, mean-node Rahu sign (astro-core §3.2)."""
    jd = case["jd_ut"]
    lag = sign_index(ascendant_longitude(jd, case["lat"], case["lon"]))
    ll = SIGN_LORD[lag]
    ll_sign = sign_index(sidereal_body(jd, _BODY_ID[ll])[0])
    ra_sign = sign_index(sidereal_body(jd, swe.MEAN_NODE)[0])
    return ashtottari_applicable_signs(lag, ll_sign, ra_sign)


# ---------------------------------------------------------------------------
# E14 tree API with the spec's setting names (dashas.md §0.3)
# ---------------------------------------------------------------------------

DEFAULT_SETTINGS = {
    "dasha.yearLength": DEFAULT_YEAR_LENGTH,
    "dasha.customYearDays": DEFAULT_CUSTOM_YEAR_DAYS,
    "dasha.balanceMethod": "longitude",
    "dasha.maxAgeYears": DEFAULT_MAX_AGE_YEARS,
    "vimshottari.levels": 5,
    "vimshottari.seed": "moon",
    "vimshottari.startStar": 1,
    "yogini.levels": 3,
    "yogini.subdivision": "proportional",
    "ashtottari.nakshatraScheme": "arc27",
    "ashtottari.antardashaStart": "dashaLord",
    "ashtottari.levels": 3,
    "chara.variant": "knrao",
    "chara.secondCycle": "twelveMinusFirst",
    "chara.ketuInSeedReverses": False,
    "chara.levels": 2,
    "chara.yearLength": "inherit",
}

LAGNA_DT = 60.0 / 86400  # §1.8: Lagna speed by central difference over +-60 s


def settings_with(patch=None):
    st = dict(DEFAULT_SETTINGS)
    for k, v in (patch or {}).items():
        if k not in st and k != "calendarZone":
            raise ValueError("unknown dasha setting %r" % k)
        st[k] = v
    if st["dasha.yearLength"] not in YEAR_LENGTHS:
        raise ValueError("unsupported dasha.yearLength %r" % st["dasha.yearLength"])
    if st["chara.yearLength"] != "inherit" and st["chara.yearLength"] not in YEAR_LENGTHS:
        raise ValueError("unsupported chara.yearLength %r" % st["chara.yearLength"])
    if st["dasha.balanceMethod"] not in ("longitude", "time"):
        raise ValueError("unsupported dasha.balanceMethod %r" % st["dasha.balanceMethod"])
    if st["vimshottari.seed"] not in ("moon", "lagna"):
        raise ValueError("unsupported vimshottari.seed %r" % st["vimshottari.seed"])
    if isinstance(st["vimshottari.startStar"], bool) or st["vimshottari.startStar"] not in (1, 4, 5, 8):
        raise ValueError("unsupported vimshottari.startStar %r" % st["vimshottari.startStar"])
    return st


def lagna_speed(jd_birth, lat, lon):
    """§1.8: signedDiff(lambda_LAGNA(jd + 60 s), lambda_LAGNA(jd - 60 s)) / (120 / 86400), degrees per day."""
    a = ascendant_longitude(jd_birth + LAGNA_DT, lat, lon)
    b = ascendant_longitude(jd_birth - LAGNA_DT, lat, lon)
    return signed_diff(a, b) / (120 / 86400)


def nakshatra_seed(system, jd_birth, st, lat=None, lon=None):
    """The seed of a nakshatra dasha with everything §1.8 needs.

    Returns {first, n, elapsed, balanceYears, method, seed, basis, spanDeg, spanDays, speed, lam, nak, frac}.
    """
    method = st["dasha.balanceMethod"]
    seed_kind = "moon"
    if system == "vimshottari" and st["vimshottari.seed"] == "lagna":
        seed_kind = "lagna"
        method = "longitude"  # §2.6: `time` is not defined for the lagna seed and falls back to longitude
        lam = ascendant_longitude(jd_birth, lat, lon)
        speed = lagna_speed(jd_birth, lat, lon)
    else:
        lam, _lat, speed = sidereal_body(jd_birth, swe.MOON)
    nak, frac = nakshatra_frac(lam)
    span_deg = span_days = None
    if system == "vimshottari":
        s = vimshottari_seed(lam, jd_birth, method, st["vimshottari.startStar"])
        first, n, elapsed, basis = s["lord"], VIM_YEARS[s["lord"]], s["elapsed"], "nakshatra"
        c = 1
    elif system == "yogini":
        s = yogini_seed(lam, jd_birth, method)
        first, n, elapsed, basis = s["yogini"], YOG_YEARS[s["yogini"]], s["elapsed"], "nakshatra"
        c = 1
    elif system == "ashtottari":
        s = ashtottari_seed(lam, jd_birth, st["ashtottari.nakshatraScheme"], method)
        first, n, elapsed = s["lord"], ASH_YEARS[s["lord"]], s["elapsed"]
        c = s["c"]
        basis = "abhijitPart" if s["part"] is not None else "ashtottariGroup"
    else:
        raise ValueError("not a nakshatra dasha: %r" % system)
    if method == "longitude":
        if basis == "abhijitPart":
            span_deg = 4 * (s["part"]["hi"] - s["part"]["lo"])
        else:
            span_deg = c * 40 / 3
    else:
        if basis == "abhijitPart":
            span_days = 4 * (s["part"]["egress"] - s["part"]["ingress"])
        else:
            _e, ingress, egress = time_elapsed(jd_birth, nak)
            span_days = c * (egress - ingress)
    return {"first": first, "n": n, "elapsed": elapsed, "balanceYears": (1 - elapsed) * n, "method": method,
            "seed": seed_kind, "basis": basis, "spanDeg": span_deg, "spanDays": span_days, "speed": speed,
            "lam": lam, "nak": nak, "frac": frac}


def effective_year_length(system, st):
    """§1.2.3: chara.yearLength replaces dasha.yearLength for Chara only; 'inherit' never leaves the settings."""
    if system == "chara" and st["chara.yearLength"] != "inherit":
        return st["chara.yearLength"]
    return st["dasha.yearLength"]


def nakshatra_dasha(system, jd_birth, settings=None, lat=None, lon=None, levels=None):
    """E14 tree of a nakshatra dasha (vimshottari / yogini / ashtottari) with seed info and seed sensitivity."""
    st = settings_with(settings)
    seed = nakshatra_seed(system, jd_birth, st, lat, lon)
    model = year_model(effective_year_length(system, st), jd_birth, st["dasha.customYearDays"],
                       st.get("calendarZone"))
    if system == "vimshottari":
        order, years, rule, maxl, lv = VIM_ORDER, VIM_YEARS, _vim_rule, 6, st["vimshottari.levels"]
    elif system == "yogini":
        order, years, rule, maxl, lv = YOG_ORDER, YOG_YEARS, _yogini_rule(st["yogini.subdivision"]), 5, \
            st["yogini.levels"]
    else:
        order, years, rule, maxl, lv = ASH_ORDER, ASH_YEARS, _ashtottari_rule(st["ashtottari.antardashaStart"]), 5, \
            st["ashtottari.levels"]
    mds, omitted = layout_nakshatra_mds(jd_birth, seed["first"], seed["elapsed"], order, years, model,
                                        st["dasha.maxAgeYears"])
    tree = Tree(system, model, mds, rule, maxl, levels if levels is not None else lv, seed=seed, omitted=omitted,
                jd_birth=jd_birth, balance_years=seed["balanceYears"])
    first_y = -(seed["elapsed"] * seed["n"])
    tree.info["first_md"] = next((p for p in mds if p["start_y"] == first_y and p["key"] == seed["first"]), None)
    tree.info["seed_sensitivity"] = seed_sensitivity(tree)
    return tree


# ---------------------------------------------------------------------------
# Seed sensitivity (dashas.md §1.8)
# ---------------------------------------------------------------------------

def days_per_minute(a, edot, n, yd_eff):
    """§1.8: (a - edot * n * ydEff) / 1440, evaluated left to right."""
    return (a - edot * n * yd_eff) / 1440


def seed_sensitivity(tree):
    """§1.8 DashaSeedSensitivity, or None (Chara; first MD omitted under R1)."""
    if tree.system == "chara":
        return None
    md = tree.info.get("first_md")
    if md is None:
        return None
    seed = tree.info["seed"]
    E = md["end_jd"]
    Y_E = md["end_y"]
    n = seed["n"]
    model = tree.model
    if seed["method"] == "longitude":
        edot = seed["speed"] / seed["spanDeg"]
    else:
        edot = 1 / seed["spanDays"]
    if model.linear:
        a, yd_eff = 1, model.yd
    elif model.year_length == "calendarYear":
        k = math.ceil(Y_E) - 1
        a, yd_eff = 1, model.A(k + 1) - model.A(k)
    else:  # trueSolarSidereal
        sp_e = model.sun_speed(E)
        a, yd_eff = model.speed0 / sp_e, 360 / sp_e
    return {"system": tree.system, "daysPerMinute": days_per_minute(a, edot, n, yd_eff), "basis": seed["basis"],
            "method": seed["method"], "seed": seed["seed"], "spanDeg": seed["spanDeg"], "spanDays": seed["spanDays"],
            "seedSpeedDegPerDay": seed["speed"], "firstLordYears": n, "yearDaysEff": yd_eff, "measuredAt": E}


# ---------------------------------------------------------------------------
# Dump-settings variants (ARCHITECTURE "dump_settings.calc")
# ---------------------------------------------------------------------------

# Calc-patch leaves the dump sections "vimshottari" and "dashas-ext" implement (ARCHITECTURE "dump_settings.calc"):
# every §0.3 setting that changes a dumped boundary, except the *.levels counts (the dumped depths are fixed by the
# dump contract) and the display-only dasha.displayTimeZone / ashtottari.applicability (the dumped flag is always
# rahuFromLagnaLord).  The Yogini / Ashtottari / Chara leaves never change Vimshottari; they are declared so a patch
# of the dashas variant sweep (oracle/variants/dashas.json) still compares this key, which must then equal the
# default.
DUMP_LEAVES = ["dasha.dasha.yearLength", "dasha.dasha.customYearDays", "dasha.dasha.balanceMethod",
               "dasha.dasha.maxAgeYears", "dasha.vimshottari.seed", "dasha.vimshottari.startStar",
               "dasha.yogini.subdivision", "dasha.ashtottari.nakshatraScheme", "dasha.ashtottari.antardashaStart",
               "dasha.chara.variant", "dasha.chara.secondCycle", "dasha.chara.ketuInSeedReverses",
               "dasha.chara.yearLength"]
VARIANTS = {"vimshottari": list(DUMP_LEAVES)}


def calc_value(path, default):
    """dump_settings.value(path, default), imported lazily so the rule code stays free of oracle imports."""
    try:
        import dump_settings
    except ImportError:
        return default
    return dump_settings.value(path, default)


def case_calendar_zone(case):
    """Calendar zone Z of a dump case (§1.2.2 "N-version check": Z is a case input).

    `case["calendar_zone"]` when present (fixed offset or offset history, see zone_offset_fn); otherwise the case's
    resolved fixed offset `tz_offset_hours` (the cross-check case has no IANA zone)."""
    z = case.get("calendar_zone")
    if z is not None:
        return z
    return {"kind": "fixed", "offsetMinutes": float(case.get("tz_offset_hours", 0.0)) * 60}


def dump_dasha_settings(case):
    """Flat E14 settings (settings_with) of a dump case under its calc patch: every DUMP_LEAVES leaf, defaults
    otherwise; "calendarZone" (case_calendar_zone) when dasha.yearLength or chara.yearLength is calendarYear."""
    patch = {}
    for path in DUMP_LEAVES:
        flat = path[len("dasha."):]  # "dasha.yearLength", "vimshottari.seed", "chara.variant", ...
        patch[flat] = calc_value(path, DEFAULT_SETTINGS[flat])
    st = settings_with(patch)
    cyd = st["dasha.customYearDays"]
    if isinstance(cyd, bool) or not isinstance(cyd, (int, float)) or not (cyd > 0 and math.isfinite(cyd)):
        raise ValueError("dasha.dasha.customYearDays must be a finite number > 0")
    age = st["dasha.maxAgeYears"]
    if isinstance(age, bool) or not isinstance(age, (int, float)) or age != int(age) or not 1 <= age <= 250:
        raise ValueError("dasha.dasha.maxAgeYears must be an integer 1..250")
    if not isinstance(st["chara.ketuInSeedReverses"], bool):
        raise ValueError("dasha.chara.ketuInSeedReverses must be a boolean")
    for key, allowed in (("yogini.subdivision", ("proportional", "equal")),
                         ("ashtottari.nakshatraScheme", ("arc27", "bphs28Abhijit")),
                         ("ashtottari.antardashaStart", ("dashaLord", "nextLord")),
                         ("chara.variant", ("knrao", "bphs")),
                         ("chara.secondCycle", ("twelveMinusFirst", "repeatSame"))):
        if st[key] not in allowed:
            raise ValueError("unsupported dasha.%s %r" % (key, st[key]))
    if "calendarYear" in (st["dasha.yearLength"], st["chara.yearLength"]):
        st["calendarZone"] = case_calendar_zone(case)
    return st


if __name__ == "__main__":
    # Usage: python -I dashas.py < case.json   -> {"vimshottari": [...]} (ARCHITECTURE dump fragment)
    import json
    import sys

    print(json.dumps({"vimshottari": vimshottari(json.load(sys.stdin))}, indent=1))
