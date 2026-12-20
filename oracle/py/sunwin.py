"""Canonical sunrise windows, the Vedic day and its polar predicate, moonrise/moonset windows, and the "sky-ext"
cross-check section.

Written from docs/spec/astro-core.md (cited AC §x) and the external vectors of test/fixtures/external/E5.json only; the
TypeScript sources of plan package E5 were not read (N-version discipline, plan-fixes §0.2 rule 2).

Windows (AC §6.2 Review log change 7, unchanged by E5). SE rise_trans results depend on the search start, and with
SE_BIT_HINDU_RISING a search started < ~10 min after a sunrise can return a wrong "next" sunrise. So every sunrise is the
result of ONE search per local-mean day, from a start that depends only on (day, longitude):

    window index  w(t) = floor(t + 0.75 + λ/360)
    search start  A(n) = (n - 0.75) - λ/360          (18:00 local mean time of the civil day before LMT day n)
    sunrise of n  R(n) = nextRise(A(n)) if that is not NONE and < A(n) + 1, else NONE

The Vedic day and the polar predicate (AC §6.4, E5; replaces Review log 7's sunriseOnCivilDate / sunriseBefore /
nextSunriseAfter):

    sunriseOnCivilDate(Y,M,D) = R(n) if R(n) >= jd0, else NONE    (J = julday(Y,M,D,0h) - k, n = J + 0.5,
                                                                   jd0 = J - λ/360; window n only)    AC §6.4.1
    vedicDayIndex(t)          = w if R(w) <= t; else w - 1 if R(w - 1) exists and (R(w) exists or t < R(w - 1) + 1);
                                else NONE (no w - 2 look-back; PF margin 0)                            AC §6.4.2
    events of day n           = sunrise R(n), nextSunrise R(n + 1), end = nextSunrise ?? sunrise + 1,
                                sunset = nextSet(sunrise) if sunrise < it < end                        AC §6.4.2
    vedicDayAt(t)             = the AC §6.4.3 contract (vara iff sunrise; dayParts iff sunset; night iff sunset and
                                nextSunrise; ishta iff the day exists; dayNight; missing)

Moon events (AC §6.5, E5): the Sun's windows, one chained search per window and kind from A(n) - 2 h (C50), restarted
10 minutes after each event found and never before A(n) - 2β, an event within β = 1 s of a window start A(m) taking
one value, v(m) (Port-C ruling C88): window m's first search F(m), or the boundary search b(m) from A(m) - 2β where F(m)
returns an earlier event of the kind; nextMoonEvent looks through windows w(t) and w(t) + 1 (>= 24 h);
moonEventsBetween covers longer spans.

The primitives take `next_rise(jd_start) -> jd | None` (and `next_set`, `search`) callables, so the same rule serves every
module and every definition. SE calls live in astro.py (imported lazily by `sky_ext` and by `MoonWindows` for its
INTERNAL error, because astro imports this module).
"""

import math

# AC §6.5: a chained Moon search restarts 10 minutes after the event it found (evaluated as JS `e + 10 / 1440`).
MOON_RESTART_DAYS = 10 / 1440
# AC §6.5 (Port-C ruling C50): a window's chain starts 2 h before A(n) (evaluated as JS `start - 2 / 24`).
MOON_CHAIN_LEAD_DAYS = 2 / 24
# AC §6.5 "Boundary events" (Port-C ruling C88): β = 1 s; an event within β of A(m) takes v(m): window m's first
# search F(m), or b(m), the search from A(m) - 2β, where F(m) returns an earlier event of the kind.
MOON_BOUNDARY_DAYS = 1 / 86400
# AC §6.5 moonEventsBetween: requires t0 < t1 and t1 - t0 <= 32 d, else RangeError.
MOON_SPAN_MAX_DAYS = 32

# AC §6.4.3: `missing` member names (the VedicDay field names).
MISSING_SUNRISE = "sunrise"
MISSING_SUNSET = "sunset"
MISSING_NEXT_SUNRISE = "nextSunrise"

# AC §6.4.3: VARA_LORDS[index], 0 = Sunday (BPHS-G Ch. 27: the first hora of the day is ruled by the weekday lord).
VARA_LORDS = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"]


def window_of(t, lon):
    """AC §6.2 RL7: w(t) = floor(t + 0.75 + lon/360)."""
    return int(math.floor(t + 0.75 + lon / 360.0))


def search_start(n, lon):
    """AC §6.2 RL7: A(n) = (n - 0.75) - lon/360 (same operation order as the spec, so the double is reproducible)."""
    return (n - 0.75) - lon / 360.0


def canonical_sunrise(n, lon, next_rise):
    """AC §6.2 RL7 / §6.4 R(n): the sunrise of window n, or None."""
    a = search_start(n, lon)
    r = next_rise(a)
    return r if (r is not None and r < a + 1.0) else None


def vara_index(n, k=0):
    """AC §6.4.3: vara of Vedic day n = (n + 1 + k) mod 7, 0 = Sunday (Review log 10 date-line shift k)."""
    return (n + 1 + k) % 7


class SunDays:
    """The Vedic days of one place (AC §6.4) for one sunrise definition: R(n) is memoised, so every value of one window
    is ONE canonical search, and every instant of a day sees the same events bit for bit (G3)."""

    def __init__(self, lon, next_rise, next_set=None, k=0):
        self.lon = lon
        self.next_rise = next_rise
        self.next_set = next_set
        self.k = k
        self._r = {}
        self._set = {}

    def R(self, n):
        """AC §6.4 notation R(n)."""
        if n not in self._r:
            self._r[n] = canonical_sunrise(n, self.lon, self.next_rise)
        return self._r[n]

    def sunrise_on_civil_date_jd(self, jd_midnight):
        """AC §6.4.1 with J = jd_midnight (= julday(Y, M, D, 0h) - k, ends in .5): n = J + 0.5 (an exact integer),
        jd0 = J - λ/360 (local mean midnight), result R(n) if it is >= jd0, else None. Window n + 1 is never consulted
        (R(n) < A(n) + 1 = jd0 + 0.75, so the PF bound jd0 <= r < jd0 + 1 reduces to r >= jd0)."""
        n = int(jd_midnight + 0.5)
        if n != jd_midnight + 0.5:
            raise ValueError("civil-date JD %r does not end in .5" % (jd_midnight,))
        jd0 = jd_midnight - self.lon / 360.0
        r = self.R(n)
        return r if (r is not None and r >= jd0) else None

    def vedic_day_index(self, t):
        """AC §6.4.2 vedicDayIndex(t)."""
        w = window_of(t, self.lon)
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

    def sunset_of_day(self, n):
        """AC §6.4.2: s = nextSet(sunrise) searched from the canonical sunrise itself; sunset = s iff sunrise < s < end,
        end = nextSunrise ?? sunrise + 1. None if the day has no sunrise."""
        if n not in self._set:
            sunrise = self.R(n)
            sunset = None
            if sunrise is not None:
                nxt = self.R(n + 1)
                end = nxt if nxt is not None else sunrise + 1
                s = self.next_set(sunrise)
                if s is not None and sunrise < s < end:
                    sunset = s
            self._set[n] = sunset
        return self._set[n]

    def vedic_day_at(self, t):
        """AC §6.4.3 vedicDayAt(t): {index, sunrise, sunset, next_sunrise, vara, vara_lord, day_night,
        flags: {day_parts, ishta, night}, missing}. `index` is the window n (the sky-ext dump's day index)."""
        n = self.vedic_day_index(t)
        if n is None:
            return {"index": None, "sunrise": None, "sunset": None, "next_sunrise": None, "vara": None,
                    "vara_lord": None, "day_night": None,
                    "flags": {"day_parts": False, "ishta": False, "night": False}, "missing": [MISSING_SUNRISE]}
        sunrise = self.R(n)
        nxt = self.R(n + 1)
        sunset = self.sunset_of_day(n)
        vara = vara_index(n, self.k)
        day_parts = sunset is not None  # sunrise < sunset < end by construction
        night = sunset is not None and nxt is not None
        if day_parts and t < sunset:
            day_night = "day"
        elif night and t >= sunset:
            day_night = "night"
        else:
            day_night = None
        missing = [name for name, v in ((MISSING_SUNSET, sunset), (MISSING_NEXT_SUNRISE, nxt)) if v is None]
        return {"index": n, "sunrise": sunrise, "sunset": sunset, "next_sunrise": nxt, "vara": vara,
                "vara_lord": VARA_LORDS[vara], "day_night": day_night,
                "flags": {"day_parts": day_parts, "ishta": True, "night": night}, "missing": missing}


class MoonWindows:
    """Moon events of one place (AC §6.5) in the Sun's canonical windows, for one request: each SE search is made once
    (memoised by kind and start), and E(n, kind) is memoised per window."""

    def __init__(self, lon, search_rise, search_set):
        self.lon = lon
        self._search = {"rise": search_rise, "set": search_set}
        self._found = {}
        self._e = {}

    def _search_once(self, kind, s):
        """AC §6.5: moonSearch(s, kind), made once per request for each (kind, start)."""
        key = (kind, s)
        if key not in self._found:
            self._found[key] = self._search[kind](s)
        return self._found[key]

    def _boundary(self, m, kind):
        """AC §6.5 v(m, kind) (Port-C ruling C88), the one value of an event within β of A(m): window m's first search
        F(m) = moonSearch(A(m) - 2 h, kind), the chain's own first search and the same memo entry, when it is not None
        and F(m) >= A(m) - 2β; else b(m) = moonSearch(A(m) - 2β, kind), the boundary search, where F(m) returns an
        earlier event of the kind. b(m) is never None where E(n) asks for it (the event lies 1 to 3 s after its
        start); INTERNAL if it were."""
        a = search_start(m, self.lon)
        f = self._search_once(kind, a - MOON_CHAIN_LEAD_DAYS)
        if f is not None and f >= a - 2 * MOON_BOUNDARY_DAYS:
            return f
        e = self._search_once(kind, a - 2 * MOON_BOUNDARY_DAYS)
        if e is None:
            import astro

            raise astro.EphemerisError("INTERNAL: the boundary search of window %d (%s) found no event" % (m, kind),
                                       "INTERNAL")
        return e

    def E(self, n, kind):
        """AC §6.5 E(n, kind) ("Canonical windows"), the events of one kind in window n, ascending. The chain starts at
        A(n) - 2 h (Port-C ruling C50) and keeps the events from A(n) on. An event within β = 1 s of A(n) or A(n + 1)
        takes that window start's one value, v(n) or v(n + 1) (Port-C ruling C88): window m's first search F(m), or
        b(m), the search from A(m) - 2β, where F(m) returns an earlier event of the kind. So the event has one value
        and lies in one window. Each restart is max(e + 10 min, A(n) - 2β), never before b(n)'s start. A search finds
        every event from its start to 24 h after it ("What one search sees"), so after a NONE whose 24 h end before
        A(n + 1) + β the chain searches on from b(n)'s start (when it started before it), else from b(n + 1)'s. The
        chain ends at the first event >= A(n + 1)."""
        key = (n, kind)
        if key not in self._e:
            a, a1 = search_start(n, self.lon), search_start(n + 1, self.lon)
            floor = a - 2 * MOON_BOUNDARY_DAYS
            out = []
            s = a - MOON_CHAIN_LEAD_DAYS
            while True:
                e = self._search_once(kind, s)
                if e is None:
                    if s + 1 >= a1 + MOON_BOUNDARY_DAYS:
                        break
                    s = floor if s < floor else a1 - 2 * MOON_BOUNDARY_DAYS
                    continue
                if abs(e - a) < MOON_BOUNDARY_DAYS:
                    e = self._boundary(n, kind)
                if abs(e - a1) < MOON_BOUNDARY_DAYS:
                    e = self._boundary(n + 1, kind)
                if e >= a1:
                    break
                if e >= a:
                    out.append(e)
                s = max(e + MOON_RESTART_DAYS, floor)
            self._e[key] = out
        return self._e[key]

    def next_event(self, t, kind):
        """AC §6.5 nextMoonEvent(t, ..., kind): the first e >= t in E(w(t), kind) ++ E(w(t) + 1, kind), else None.
        An event exactly at t counts. None means no event of this kind in at least the next 24 h."""
        w = window_of(t, self.lon)
        for e in self.E(w, kind) + self.E(w + 1, kind):
            if e >= t:
                return e
        return None

    def events_between(self, t0, t1):
        """AC §6.5 moonEventsBetween(t0, t1): every event of both kinds in windows w(t0) ... w(t1) with t0 <= e < t1,
        as [(kind, jd)] sorted by jd. Requires t0 < t1 and t1 - t0 <= 32 d (else ValueError, the spec's RangeError)."""
        if not (t0 < t1 and t1 - t0 <= MOON_SPAN_MAX_DAYS):
            raise ValueError("moonEventsBetween needs t0 < t1 and t1 - t0 <= %d d" % MOON_SPAN_MAX_DAYS)
        out = []
        for n in range(window_of(t0, self.lon), window_of(t1, self.lon) + 1):
            for kind in ("rise", "set"):
                for e in self.E(n, kind):
                    if t0 <= e < t1:
                        out.append((kind, e))
        out.sort(key=lambda ke: ke[1])
        return out


# ---------------------------------------------------------------------------------------------------------------------
# Callable-based entry points (kept for the consumers: panchanga.py, timeinput.py, strength.py, panchanga_periods.py)
# ---------------------------------------------------------------------------------------------------------------------


def sunrise_on_civil_date(jd_midnight, lon, next_rise):
    """AC §6.4.1 sunriseOnCivilDate; jd_midnight = julday(Y, M, D, 0.0) - k."""
    return SunDays(lon, next_rise).sunrise_on_civil_date_jd(jd_midnight)


def vedic_day_index(t, lon, next_rise):
    """AC §6.4.2 vedicDayIndex(t), or None."""
    return SunDays(lon, next_rise).vedic_day_index(t)


def sunrise_before(t, lon, next_rise):
    """AC §6.4.2 sunriseBefore(t) = R(vedicDayIndex(t)): the sunrise starting the Vedic day containing t (None if
    there is no Vedic day)."""
    d = SunDays(lon, next_rise)
    n = d.vedic_day_index(t)
    return None if n is None else d.R(n)


def next_sunrise_after(sr, lon, next_rise):
    """AC §6.4.2 nextSunrise of the day that canonical sunrise sr = R(n) starts: R(n + 1) only, no further look-ahead
    (n = w(sr), because R(n) lies in [A(n), A(n) + 1))."""
    r = canonical_sunrise(window_of(sr, lon) + 1, lon, next_rise)
    return r if (r is not None and r > sr) else None


def vedic_day_at(t, lon, next_rise, next_set, k=0):
    """AC §6.4.3 vedicDayAt(t) for callables (see SunDays.vedic_day_at)."""
    return SunDays(lon, next_rise, next_set, k).vedic_day_at(t)


def next_moon_event(t, lon, search):
    """AC §6.5 nextMoonEvent for one kind's search callable."""
    return MoonWindows(lon, search, search).next_event(t, "rise")


def moon_events_between(t0, t1, lon, search_rise, search_set):
    """AC §6.5 moonEventsBetween for search callables."""
    return MoonWindows(lon, search_rise, search_set).events_between(t0, t1)


# ---------------------------------------------------------------------------------------------------------------------
# Cross-check section "sky-ext" (AC §6.6; ARCHITECTURE "Extension registry")
# ---------------------------------------------------------------------------------------------------------------------

# Calc-settings leaves the section implements (ARCHITECTURE "dump_settings.calc"). `core.ayanamsa.mode` is implemented
# (astro.sky_settings) but not declared: see astro.PENDING_LEAVES (the frozen test_dump_registry example leaf).
VARIANTS = {"sky-ext": [
    "core.ayanamsa.userT0JdTt", "core.ayanamsa.userAyanT0Deg", "core.ayanamsa.userAyanT0Kind",
    "core.positions.topocentric",
    "core.sunrise.definition", "core.sunrise.pressureHPa", "core.sunrise.temperatureC", "core.sunrise.useElevation",
]}

# AC §6.6: the probe instants of each place, in this order (jd_ut + (-0.65) is the IEEE double jd_ut - 0.65).
DAY_PROBE_OFFSETS = (0.0, 0.4, -0.65)
# AC §6.6: P1's elevation in metres (P0 keeps the case's altitude). Read only under core.sunrise.useElevation.
P1_ELEVATION_M = 1000.0


def high_latitude(lat0):
    """AC §6.6 P1: φ1 = s · (64 + (|φ0| mod 8)), s = +1 if φ0 >= 0 else -1 (IEEE remainder of a positive number)."""
    s = 1.0 if lat0 >= 0 else -1.0
    return s * (64 + (abs(lat0) % 8))


def civil_date_of(jd_ut, tz_offset_hours):
    """AC §6.6 civil.date: N = floor(jd_ut + tz_offset_hours/24 + 0.5); the Gregorian date whose julday(..., 0h) is
    N - 0.5. Returns (N - 0.5, 'YYYY-MM-DD')."""
    import swisseph as swe

    n = math.floor(jd_ut + tz_offset_hours / 24 + 0.5)
    j = n - 0.5
    y, m, d, _h = swe.revjul(j, swe.GREG_CAL)
    return j, "%04d-%02d-%02d" % (y, m, d)


def _day_json(t, d):
    return {"t_jd": t, "index": d["index"], "sunrise_jd": d["sunrise"], "sunset_jd": d["sunset"],
            "next_sunrise_jd": d["next_sunrise"], "vara": d["vara"],
            "flags": {"day_parts": d["flags"]["day_parts"], "ishta": d["flags"]["ishta"],
                      "night": d["flags"]["night"]},
            "missing": list(d["missing"]), "day_night": d["day_night"]}


def _place_json(case, lat, alt, k, s):
    import astro

    jd, lon = case["jd_ut"], case["lon"]
    opts = astro.sun_opts(s, alt)
    days = astro.sun_days(lat, lon, opts, k)
    j_date, date = civil_date_of(jd, case["tz_offset_hours"])
    probes = [jd, jd + DAY_PROBE_OFFSETS[1], jd + DAY_PROBE_OFFSETS[2]]  # (jd_ut, jd_ut + 0.4, jd_ut - 0.65)
    moon = astro.moon_windows(lat, lon, opts)
    return {
        "lat": lat,
        "civil": {"date": date, "sunrise_jd": days.sunrise_on_civil_date_jd(j_date - k)},
        "days": [_day_json(t, days.vedic_day_at(t)) for t in probes],
        "moon": {
            "next_rise_jd": moon.next_event(jd, "rise"),
            "next_set_jd": moon.next_event(jd, "set"),
            "events": [{"kind": kind, "at_jd": e} for kind, e in moon.events_between(jd - 1, jd + 1)],
        },
    }


def sky_ext(case):
    """The "sky-ext" object for one dump case (AC §6.6), under the case's calc settings and ΔT (dump.py fixes it)."""
    import astro

    s = astro.sky_settings()
    jd, lat0, lon = case["jd_ut"], case["lat"], case["lon"]
    alt = float(case.get("alt", 0.0) or 0.0)
    k = astro.date_line_shift(case["tz_offset_hours"], lon)
    aya = {"true": astro.ayanamsa_ut(jd, s, "true"), "mean": astro.ayanamsa_ut(jd, s, "mean")}
    b = astro.chart_bodies(jd, lat0, lon, alt, s)
    ph = b["Mo"]["phase"]
    return {
        "ayanamsa": aya,
        "moon_phase": {"illuminated_fraction": ph["illuminatedFraction"], "waxing": ph["waxing"],
                       "elongation_deg": ph["elongationDeg"], "phase_angle_deg": ph["phaseAngleDeg"],
                       "frame": ph["frame"]},
        "places": [_place_json(case, lat0, alt, k, s), _place_json(case, high_latitude(lat0), P1_ELEVATION_M, k, s)],
    }
