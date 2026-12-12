"""Day divisions, day periods and moon events (N-version oracle, plan E6b): dump key "panchanga2-ext".

Written ONLY from docs/spec/panchanga.md §15-§16 (cited "PS §x"), the parts of docs/spec/astro-core.md (cited
"AC §x") and docs/spec/jaimini-misc.md §10.2 that §15 refers to, and the external vectors in
test/fixtures/external/E6b.json (E6B-X). The TypeScript sources and diff of plan E6b were not read (plan-final §2
rule 2). Builds on the oracle's own panchanga.py (§9.1 root finder, §9.2 day lists, the two ayanamsa bases),
panchanga_ext.py (CHALDEAN / WEEKDAY_LORD / kalam table / nakshatra lords) and sunwin.py (the canonical windows
w(t), A(n), R(n) of AC §6.2 Review log 7).

Entry points
- `SunSky(lat, lon, elevation, k, settings)`: the Sun's canonical events at one place (AC §6.1, §6.2, §6.4.1,
  §6.4.2, Review log 11; through the oracle's sunwin.SunDays) and the PS §15.11 Moon events (AC §6.5, through
  sunwin.MoonWindows).
- `day_record(year, month, day, lat, lon, ..., clock=None)`: the PS §16.1 day record of a civil date (the fields §15
  owns, marked ★ in §16.1, plus the element lists, udaya/kshaya/vriddhi and the flags they need), with the PS §15.0.5
  clock flag of the date on `clock` = (c0, c1) (default: local mean time, (jd0, jd0 + 1)).
- `record_from_sunrise(...)`: the same record for a given sunrise sr0 (PS §15.14 first branch).
- `vedic_day_panchanga(t, ...)`: PS §15.14 (the Hindu day containing an instant).
- `current(list, t)` / `next_after(...)`: PS §15.0.3 current and next items (the Today panel).
- `panchanga2_ext(case)`: the cross-check section (shape below), `VARIANTS`.

Reading of the spec where it leaves a choice (each is listed in the module report):
- Day events (PS §15.0.1, AC §6.4.2): with n = w(sr0), sr1 = R(n + 1) (NONE if window n + 1 has none), ss0 = nextSet(sr0)
  iff sr0 < it < (sr1 ?? sr0 + 1), srP = R(n - 1), ssP = nextSet(srP) iff srP < it < sr0 (day n - 1 ends at R(n) =
  sr0). Reconciliation (E6b step 3, 2026-12-07): the first version of this module read the first text of PS §15.0.1
  (sr1 from windows w + 1 and w + 2, an unbounded ss0, srP from windows w - 1 and w - 2 with r > sr0 - 2); the current
  text takes AC §6.4.2's rule for every consumer. Over the 500-case cross-check (seed 4242, 1000 places) the two
  readings never differed.
- Moon events (PS §15.11): AC §6.5 moonEventsBetween(W.start, W.end) (canonical windows, chained 10-minute
  restarts). Reconciliation (same date): the first version ran the first text's own loop (on flag -2 step 0.25 d,
  restart 1e-4 d after an event); one rise of the 500-case cross-check (R0134, φ = -58.6°) differed by 1.28e-5 d.
- SUNRISE_POLAR `missing` (PS §15.0.2): ['sunrise'] without a sunrise; else sunset, nextSunrise, then previousSunrise or
  else previousSunset. The warning's data values are comma-joined strings (ChartWarning.data holds scalars only); the
  record keeps the list as rec["missing"], and the dump place has a "missing" list (PS §16.4).
- `pastNextSunrise` of an element entry is `end >= W.end` (PS §9.2 with sr1 := W.end, also on polar days).
- padaEnds[p-1] (p = 1..3) = transitionAfter(λM, (4·idx + p)·10/3, entry.start); padaEnds[3] = entry.end (PS §2.2
  pada span, §9.1, §15.13).
- nearBoundary (PS §9.4) lists the elements among tithi, nakshatra, yoga, karana whose first entry starts or ends
  within panchanga.nearBoundarySeconds of sr0; it is [] when kshayaVriddhi is unavailable (PS §15.0.2 table).
- `vara` is defined iff sr0 exists (PS §15.0.2 table, AC §6.4.3, E6B-X POL-TRO-2025-05-17); `flags.unavailable` holds
  "vara" iff sr0 is NONE.
- The record's clock (PS §15.0.5, added at integration with E5's final output, E6b step 3b): the flag follows the
  §15.0.5 pseudo-code over the oracle's own R(n) (sunwin.SunDays); the dump's clock is the case's fixed offset,
  c0 = julday(Y, M, D, 0h) - tz_offset_hours/24, c1 = c0 + 1. With a clock sunrise, the SUNRISE_POLAR data also has
  clockSunrise (JD UT) and clockSunriseKind (PS §15.0.2); on the PS §15.14 second-branch record (no sunrise, while the
  date has one, later than the instant) it has dateSunrise instead. P1 of the dump stands at 1000 m (PS §16.4, as
  AC §6.6).

Cross-check section "panchanga2-ext" (PS §16.4). Every instant is
a JD UT float with the suffix "_jd" (so oracle/compare.py's generic 1e-5 d rule applies; there is no TOLERANCE hook);
every other float (day lengths in days) is compared at 1e-9; ints, bools, strings, nulls and list lengths exactly.
```
"panchanga2-ext": {
  "date": "YYYY-MM-DD",                         // civil date: floor(jd_ut + tz_offset_hours/24 + 0.5), as panchanga-ext
  "places": [ place(P0), place(P1) ],           // P0 = case lat, alt; P1 = s·(64 + (|lat| mod 8)), 1000 m (AC §6.6)
  "vedic_day": { "date", "sunrise_jd" | null, "window": {"start_jd","end_jd"} }   // PS §15.14 at jd_ut, P0
}
place = {
  "lat": φ,
  "sun": { "sunrise_jd", "sunset_jd", "next_sunrise_jd", "previous_sunrise_jd", "previous_sunset_jd" },  // or null
  "clock": { "start_jd", "end_jd" },                              // PS §15.0.5 (c0, c1)
  "sunrise_clock_date": "previous" | "same" | "next" | null,
  "clock_sunrise": { "at_jd", "kind" } | null,                    // kind "startsNextDay" | "beforeLocalMeanMidnight"
  "window": { "start_jd", "end_jd" },
  "day": bool, "night": bool, "prev_night": bool,                 // PS §15.0.2 DAY, NIGHT, PREV_NIGHT
  "vara": 0..6 | null,
  "dinamana": days | null, "ratrimana": days | null,
  "elements": { "tithi"|"nakshatra"|"yoga"|"karana"|"moon_rashi": [ entry ] },
     entry = { "index", "start_jd", "end_jd", "kshaya": bool }   (+ "pada_ends_jd": [4] for nakshatra,
                                                                    + "bhadra": bool for karana; moon_rashi: no kshaya)
  "udaya": { "tithi", "nakshatra", "yoga" } | null,
  "vriddhi": { "tithi", "nakshatra", "yoga" },                     // false when kshayaVriddhi is unavailable
  "following": { "tithi"|"nakshatra"|"yoga"|"karana": [2 × { "index", "start_jd", "end_jd" (+ "bhadra" karana) }] },
  "rahu_kalam", "yamaganda", "gulika_kalam", "abhijit": { "start_jd", "end_jd" } | null,
  "muhurtas": { "day": [15|0 × span], "night": [15|0 × span] } | null,
  "horas": [ { "lord", "start_jd", "end_jd" } ],                   // 24, 12 or 0
  "hora_following": { "lord", "start_jd" } | null,
  "choghadiya": { "day": [ { "lord", "quality", "start_jd", "end_jd" } ], "night": [...] } | null,  // null: off or no DAY
  "choghadiya_following": { "lord", "quality", "start_jd" } | null,
  "periods": { "durmuhurta": [ { "part", "muhurta", "start_jd", "end_jd" } ],
               "nishita": span | null, "brahma_muhurta": span | null,
               "varjyam": [ { "nakshatra", "ghati", "start_jd", "end_jd" } ], "amrita_kala": [ ... ],
               "bhadra": [ span ] },
  "moon_events": { "rises": [ { "at_jd" } ], "sets": [ { "at_jd" } ], "moonrise_jd" | null, "moonset_jd" | null },
  "natal": { "moon_nakshatra", "moon_sign",
             "tara": [ { "nakshatra", "count", "tara", "favourable", "start_jd", "end_jd" } ],
             "chandra": [ { "sign", "house", "favourable", "ashtama", "start_jd", "end_jd" } ] },
  "unavailable": [ key ], "missing": [ event ], "polar_undefined": bool
}
span = { "start_jd", "end_jd" }; lords are the dump planet codes Su Mo Ma Me Ju Ve Sa; "quality" is
"favourable" | "neutral" | "unfavourable"; "part" is "day" | "night".
```
The natal chart of the section is the case's own chart: its Moon at jd_ut as the planet table shows it, on the chart
ayanamsa (topocentric at P0 when core.positions.topocentric is on, PS §8.2, §15.12, §16.4); the transit spans it is
compared with stay on chartGeo.
"""

import math

import swisseph as swe

import dump_settings
import panchanga as p
import panchanga_ext as x
import sunwin

# ------------------------------------------------------------------------------------------------------ settings

# The leaves this module reads (flat dotted CalcSettings paths) and their defaults: AC §6.1 (core.sunrise.*),
# PS §2.1 (panchanga.*). The ayanamsa bases come from panchanga.py (p.settings, p.BASIS_PATHS).
DEFAULTS = {
    "core.sunrise.definition": "hinduGeometric",
    "core.sunrise.pressureHPa": 1013.25,
    "core.sunrise.temperatureC": 15.0,
    "core.sunrise.useElevation": False,
    "panchanga.hora.system": "unequal",
    "panchanga.abhijit.wednesday": "none",
    "panchanga.choghadiya.enabled": True,
    "panchanga.karana.fixedOrder": "shakuniChatushpadaNaga",
    "panchanga.nearBoundarySeconds": 60,
}
_CHOICES = {
    "core.sunrise.definition": ("hinduGeometric", "discCentreRefracted", "upperLimbRefracted"),
    "core.sunrise.useElevation": (True, False),
    "panchanga.hora.system": ("unequal", "equal60"),
    "panchanga.abhijit.wednesday": ("none", "show"),
    "panchanga.choghadiya.enabled": (True, False),
    "panchanga.karana.fixedOrder": ("shakuniChatushpadaNaga", "suryaSiddhanta"),
}

# AC §6.1 table: definition -> SE rsmi bits for the Sun
SUN_BITS = {
    "hinduGeometric": swe.BIT_HINDU_RISING,
    "discCentreRefracted": swe.BIT_DISC_CENTER,
    "upperLimbRefracted": 0,
}

# PS §15.11: the Moon's definition is fixed (topocentric centre, no refraction), whatever core.sunrise.* says
MOON_BITS = swe.BIT_DISC_CENTER | swe.BIT_NO_REFRACTION
MOON_PRESSURE = 1013.25
MOON_TEMPERATURE = 15.0


def settings(patch=None):
    """Flat settings: p.settings (ayanamsa bases) overlaid with this module's DEFAULTS and `patch`."""
    s = dict(DEFAULTS)
    if patch:
        s.update(patch)
    s.update({k: v for k, v in p.settings(patch).items()})
    for key, allowed in _CHOICES.items():
        v = s[key]
        if v not in allowed or isinstance(v, bool) != isinstance(allowed[0], bool):
            raise ValueError("invalid %s %r" % (key, v))
    for key in ("core.sunrise.pressureHPa", "core.sunrise.temperatureC", "panchanga.nearBoundarySeconds"):
        v = s[key]
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
            raise ValueError("invalid %s %r" % (key, v))
    if s["panchanga.nearBoundarySeconds"] < 0:
        raise ValueError("panchanga.nearBoundarySeconds must be >= 0")
    return s


# ------------------------------------------------------------------------------------------------------ tables

CHALDEAN = x.CHALDEAN  # PS §15.4: [Sa, Ju, Ma, Su, Ve, Me, Mo]
WEEKDAY_LORD = x.WEEKDAY_LORD  # PS §15.5 / §7: index = vara (0 = Sunday)
KALAM_PARTS = x.KALAM_PARTS  # PS §15.1: vara -> (Rahu, Yamaganda, Gulika) part 1..8
NAKSHATRA_LORDS = x.NAKSHATRA_LORDS  # PS §4

CHOGHADIYA = x.CHOGHADIYA  # PS §15.5: lord -> (choghadiya name, quality), the one table of panchanga_ext.py

# PS §15.6: vara -> [(part, muhurta number 1..15)] in time order
DURMUHURTA = {
    0: [("day", 14)],
    1: [("day", 9), ("day", 12)],
    2: [("day", 4), ("night", 7)],
    3: [("day", 8)],
    4: [("day", 6), ("day", 12)],
    5: [("day", 4), ("day", 9)],
    6: [("day", 1), ("day", 2)],
}

# PS §15.9: 0-based ghati offsets (each window lasts 4 ghatis of the nakshatra's own duration)
VARJYAM_GHATI = [
    (50,), (24,), (30,), (40,), (14,), (21,), (30,), (20,), (32,), (30,), (20,), (18,), (21,), (20,),
    (14,), (14,), (10,), (14,), (20, 56), (24,), (20,), (10,), (10,), (18,), (16,), (24,), (30,),
]
AMRITA_GHATI = [
    (42,), (48,), (54,), (52,), (38,), (35,), (54,), (44,), (56,), (54,), (44,), (42,), (45,), (44,),
    (38,), (38,), (34,), (38,), (44,), (48,), (44,), (34,), (34,), (42,), (40,), (48,), (54,),
]
WINDOW_GHATI = 4

# PS §6
MOVABLE_KARANAS = ["Bava", "Balava", "Kaulava", "Taitila", "Gara", "Vanija", "Vishti"]
FIXED_KARANAS = {
    "shakuniChatushpadaNaga": ["Shakuni", "Chatushpada", "Naga"],
    "suryaSiddhanta": ["Shakuni", "Naga", "Chatushpada"],
}

# jaimini-misc §10.2: r -> tara name; PS §15.12 favourable sets
TARA_NAMES = ["Janma", "Sampat", "Vipat", "Kshema", "Pratyari", "Sadhana", "Naidhana", "Mitra", "Parama Mitra"]
TARA_FAVOURABLE = (2, 4, 6, 8, 9)
CHANDRA_FAVOURABLE = (1, 3, 6, 7, 10, 11)

# PS §15.0.2: the keys of flags.unavailable, in table order
UNAVAILABLE_ORDER = [
    "vara", "rahuKalam", "yamaganda", "gulikaKalam", "abhijit", "dayMuhurtas", "nightMuhurtas", "dayHoras",
    "nightHoras", "dayChoghadiya", "nightChoghadiya", "durmuhurta", "nishita", "brahmaMuhurta", "dinamana",
    "ratrimana", "horaFollowing", "choghadiyaFollowing", "udaya", "kshayaVriddhi",
]

# PS §15.0.2 the SUNRISE_POLAR message: the item names (its names table, the IAST of the display labels) and the words
# of the missing events; both lists are joined with ", " and a final " and ".
UNAVAILABLE_NAMES = {
    "vara": "the vāra", "rahuKalam": "Rāhu kāla", "yamaganda": "Yamagaṇḍa", "gulikaKalam": "Gulika kāla",
    "abhijit": "Abhijit", "dayMuhurtas": "the day muhūrtas", "nightMuhurtas": "the night muhūrtas",
    "dayHoras": "the day horās", "nightHoras": "the night horās", "dayChoghadiya": "the day Choghaḍiyā",
    "nightChoghadiya": "the night Choghaḍiyā", "durmuhurta": "Durmuhūrta", "nishita": "Niśītha",
    "brahmaMuhurta": "Brāhma muhūrta", "dinamana": "the day length", "ratrimana": "the night length",
    "horaFollowing": "the next day's first horā", "choghadiyaFollowing": "the next day's first Choghaḍiyā",
    "udaya": "the values at sunrise", "kshayaVriddhi": "the kṣaya/vṛddhi tags",
}
MISSING_WORDS = {"sunrise": "sunrise", "sunset": "sunset", "nextSunrise": "next sunrise",
                 "previousSunrise": "previous sunrise", "previousSunset": "previous sunset"}
POLAR_SOURCE = "panchanga §15.0.2; astro-core §6.4"


def _list_text(items):
    """PS §15.0.2: "a", "a and b", "a, b and c"."""
    if len(items) <= 1:
        return "".join(items)
    return "%s and %s" % (", ".join(items[:-1]), items[-1])


def polar_message(date, missing, unavailable, data):
    """PS §15.0.2 the SUNRISE_POLAR message of the record of `date`: the cause (no <missing events>; a clock sunrise of
    kind (a) or (b), PS §15.0.5; before the date's sunrise, PS §15.14), then the items not computed."""
    items = "%s %s not computed" % (_list_text([UNAVAILABLE_NAMES[k] for k in unavailable]),
                                    "is" if len(unavailable) == 1 else "are")
    if data.get("clockSunriseKind") == "startsNextDay":
        return "The Sun rises during %s at this place, but that sunrise starts the next date's Vedic day: %s." % (
            date, items)
    if data.get("clockSunriseKind") == "beforeLocalMeanMidnight":
        return ("The Sun rises during %s at this place, but before local mean midnight, so it is not this date's "
                "sunrise: %s." % (date, items))
    if "dateSunrise" in data:
        return ("At this place no Vedic day is running at this instant, which is before the sunrise that begins the "
                "Vedic day of %s: %s." % (date, items))
    what = "No " + _list_text([MISSING_WORDS[m] for m in missing]) if missing else "Polar day or night"
    return "%s at this place for %s: %s." % (what, date, items)


LIST_ELEMENTS = ("tithi", "nakshatra", "yoga", "karana", "moonRashi")  # PS §16.1 day lists
FOLLOWING_ELEMENTS = ("tithi", "nakshatra", "yoga", "karana")  # PS §15.13
TAGGED_ELEMENTS = ("tithi", "nakshatra", "yoga")  # PS §15.13: kshaya/vriddhi tags (karana kshaya = false)


def karana_name(k, fixed_order="shakuniChatushpadaNaga"):
    """PS §6 karanaName(k), k = 0..59."""
    if k == 0:
        return "Kimstughna"
    if 1 <= k <= 56:
        return MOVABLE_KARANAS[(k - 1) % 7]
    return FIXED_KARANAS[fixed_order][k - 57]


def is_bhadra(k):
    """PS §15.10: the movable karana Vishti, 1 <= k <= 56 and k mod 7 == 0."""
    return 1 <= k <= 56 and k % 7 == 0


def tara_of(n_janma, n_target):
    """jaimini-misc §10.2: c = ((target - janma) mod 27) + 1, r = ((c - 1) mod 9) + 1."""
    c = (n_target - n_janma) % 27 + 1
    r = (c - 1) % 9 + 1
    return c, r


# ------------------------------------------------------------------------------------------------------ the Sun


class SunSky:
    """The Sun's canonical events at one place under one set of core.sunrise.* settings (AC §6.1, §6.2 Review log 7,
    10, 11; §6.4.1, §6.4.2), and the Moon's events of PS §15.11 (AC §6.5 windows). The day events come from the
    oracle's own AC §6.4 implementation (sunwin.SunDays: R(n) and the bounded sunset memoised per window) and the
    Moon events from its AC §6.5 implementation (sunwin.MoonWindows), as PS §15.0.1 and §15.11 require."""

    def __init__(self, lat, lon, elevation=0.0, k=0, s=None):
        self.s = settings() if s is None else s
        self.lat = float(lat)
        self.lon = float(lon)
        self.elevation = 0.0 if elevation is None else float(elevation)
        self.k = int(k)
        self._days = sunwin.SunDays(self.lon, self.next_rise, self.next_set, self.k)
        self._moon = sunwin.MoonWindows(self.lon, lambda t: self.moon_search(t, "rise")[1],
                                        lambda t: self.moon_search(t, "set")[1])

    def _event(self, t, event):
        """AC §6.2 nextRise / nextSet from t (flag -2 -> None; an error raises). Review log 11: with useElevation,
        elevation > 0 and a refracted definition, rise_trans_true_hor with horhgt = -100; geopos altitude is the
        elevation only when useElevation is on (AC §6.1)."""
        s = self.s
        p._init_ephemeris()
        p._check_range(t)
        definition = s["core.sunrise.definition"]
        rsmi = event | SUN_BITS[definition]
        use_el = s["core.sunrise.useElevation"]
        geopos = (self.lon, self.lat, self.elevation if use_el else 0.0)
        P, T = float(s["core.sunrise.pressureHPa"]), float(s["core.sunrise.temperatureC"])
        if use_el and self.elevation > 0 and definition != "hinduGeometric":
            res, tret = swe.rise_trans_true_hor(t, swe.SUN, rsmi, geopos, P, T, -100.0, swe.FLG_SWIEPH)
        else:
            res, tret = swe.rise_trans(t, swe.SUN, rsmi, geopos, P, T, swe.FLG_SWIEPH)
        if res == -2:
            return None
        if res < 0:
            raise p.EphemerisError("rise_trans error %d" % res)
        p._check_range(tret[0])
        return tret[0]

    def next_rise(self, t):
        return self._event(t, swe.CALC_RISE)

    def next_set(self, t):
        return self._event(t, swe.CALC_SET)

    def w(self, t):
        """AC §6.2 Review log 7: w(t) = floor(t + 0.75 + λ/360)."""
        return sunwin.window_of(t, self.lon)

    def R(self, n):
        """AC §6.4: the canonical sunrise of window n, or None (sunwin.SunDays, memoised)."""
        return self._days.R(n)

    def jd0(self, year, month, day):
        """Local mean midnight that starts LMT date (Y, M, D) - k (AC §6.4.1; PS §15.0.3 polar window)."""
        J = swe.julday(year, month, day, 0.0, swe.GREG_CAL) - self.k
        return J - self.lon / 360.0

    def sunrise_on_civil_date(self, year, month, day):
        """AC §6.4.1: n = J + 0.5, jd0 = J - λ/360 with J = julday(Y,M,D,0h) - k; R(n) if it is >= jd0."""
        J = swe.julday(year, month, day, 0.0, swe.GREG_CAL) - self.k
        n = int(J + 0.5)
        jd0 = J - self.lon / 360.0
        r = self.R(n)
        return r if (r is not None and r >= jd0) else None

    def civil_day_sunrise(self, year, month, day, c0, c1):
        """PS §15.0.5 (AC §6.4.1 "The flag"): the day view of civil date (Y, M, D) placed on a clock day [c0, c1).
        Returns {"sunrise", "sunriseClockDate", "clockSunrise": {"at", "kind"} | None}:
          r = R(n)
          r >= jd0            -> sunrise r; 'previous' if r < c0, 'next' if r >= c1, else 'same'
          elif r >= c0        -> no sunrise; clock sunrise r, kind 'beforeLocalMeanMidnight'  (b)
          elif c0 <= R(n + 1) < c1 -> no sunrise; clock sunrise R(n + 1), kind 'startsNextDay'  (a)
          else                -> no sunrise, no clock sunrise"""
        J = swe.julday(year, month, day, 0.0, swe.GREG_CAL) - self.k
        n = int(J + 0.5)
        jd0 = J - self.lon / 360.0
        r = self.R(n)
        if r is not None and r >= jd0:
            where = "previous" if r < c0 else ("next" if r >= c1 else "same")
            return {"sunrise": r, "sunriseClockDate": where, "clockSunrise": None}
        if r is not None and r >= c0:
            return {"sunrise": None, "sunriseClockDate": None,
                    "clockSunrise": {"at": r, "kind": "beforeLocalMeanMidnight"}}
        r1 = self.R(n + 1)
        if r1 is not None and c0 <= r1 < c1:
            return {"sunrise": None, "sunriseClockDate": None, "clockSunrise": {"at": r1, "kind": "startsNextDay"}}
        return {"sunrise": None, "sunriseClockDate": None, "clockSunrise": None}

    def day_events(self, sr0):
        """PS §15.0.1: (ss0, sr1, srP, ssP) of the Vedic day that the canonical sunrise sr0 = R(n) starts, n = w(sr0)
        (R(n) lies in [A(n), A(n) + 1)). From AC §6.4.2 for days n and n - 1:
          sr1 = R(n + 1)                     NONE if window n + 1 has none (no further look-ahead)
          ss0 = nextSet(sr0) iff sr0 < it < (sr1 ?? sr0 + 1)
          srP = R(n - 1)                     NONE if window n - 1 has none (no w - 2 look-back)
          ssP = vedicDayAt(srP).sunset = nextSet(srP) iff srP < it < R(n) = sr0   (day n - 1 ends at sr0)
        All None when sr0 is None."""
        if sr0 is None:
            return None, None, None, None
        n = self.w(sr0)
        if self.R(n) != sr0:
            raise ValueError("sr0 %r is not the canonical sunrise R(%d) = %r (AC §6.4.3 G4)" % (sr0, n, self.R(n)))
        sr1 = self.R(n + 1)
        ss0 = self._days.sunset_of_day(n)
        srP = self.R(n - 1)
        ssP = self._days.sunset_of_day(n - 1) if srP is not None else None
        return ss0, sr1, srP, ssP

    def vara_of(self, sr0):
        """AC §6.2 Review log 10: (w(r) + 1 + k) mod 7, 0 = Sunday."""
        return (self.w(sr0) + 1 + self.k) % 7

    def vedic_day_index(self, t):
        """AC §6.4.2 vedicDayIndex(t)."""
        w = self.w(t)
        rw = self.R(w)
        if rw is not None and rw <= t:
            return w
        rw1 = self.R(w - 1)
        if rw1 is None:
            return None
        if rw is not None:
            return w - 1
        if t < rw1 + 1:
            return w - 1
        return None

    # ---------------------------------------------------------------- the Moon (PS §15.11)

    def moon_search(self, t, kind):
        """AC §6.5 moonSearch(t, kind) under the PS §15.11 fixed definition: rise_trans(t, SE_MOON,
        CALC_RISE|SET | DISC_CENTER | NO_REFRACTION, SWIEPH, [λ, φ, 0], 1013.25, 15) (AC §6.5 hinduGeometric family
        with useElevation = false). Returns (flag, jd): flag -2 -> (-2, None); an error raises."""
        p._init_ephemeris()
        p._check_range(t)
        rsmi = (swe.CALC_RISE if kind == "rise" else swe.CALC_SET) | MOON_BITS
        res, tret = swe.rise_trans(t, swe.MOON, rsmi, (self.lon, self.lat, 0.0), MOON_PRESSURE, MOON_TEMPERATURE,
                                   swe.FLG_SWIEPH)
        if res == -2:
            return -2, None
        if res < 0:
            raise p.EphemerisError("rise_trans (Moon) error %d" % res)
        p._check_range(tret[0])
        return 0, tret[0]

    def moon_events(self, w_start, w_end):
        """PS §15.11: moonEventsBetween(W.start, W.end) of AC §6.5 (canonical windows, chained 10-minute restarts;
        every event e with W.start <= e < W.end), split by kind: (rises, sets), each ascending."""
        events = self._moon.events_between(w_start, w_end)
        return [e for kind, e in events if kind == "rise"], [e for kind, e in events if kind == "set"]


# ------------------------------------------------------------------------------------------------------ records


def _span(a, b):
    return {"start": a, "end": b}


def _ymd(date):
    return tuple(int(v) for v in date.split("-"))


def gregorian(n):
    """PS §15.14: the proleptic Gregorian date whose noon is JD n (n an integer)."""
    y, m, d, _h = swe.revjul(float(n), swe.GREG_CAL)
    return "%04d-%02d-%02d" % (int(y), int(m), int(d))


def _day_lists(W0, W1, s, basis_settings):
    """PS §9.2 dayElements over W for every list element, under the given basis (PS §2.5.3)."""
    with p.basis(basis_settings):
        return {el: p.day_elements(el, W0, W1) for el in LIST_ELEMENTS}


def _pada_ends(e, s):
    """padaEnds[4] of nakshatra entry e (PS §15.13; §2.2 pada boundaries at multiples of 10/3°, §9.1
    transitionAfter), on the CALENDAR basis like the nakshatra list itself (PS §2.5.3, §15.13). The target is
    ((4·idx + p)·10)/3, evaluated in the spec's order.
    Reconciliation (E6b step 3, 2026-12-07): the first version evaluated the three searches outside any basis block,
    i.e. on the module default (Lahiri), so with panchanga.calendarAyanamsa ≠ the chart's mode the pada ends were on
    another zodiac than their nakshatra (up to 0.12 d off in the variant sweep under RAMAN and USER)."""
    with p.basis(p.cal_settings(s)):
        ends = [p.transition_after(p.f_moon, (4 * e["idx"] + q) * 10 / 3, e["start"]) for q in (1, 2, 3)]
    ends.append(e["end"])
    return ends


def _following(element, last, fixed_order):
    """PS §15.13: the two elements after the last entry of a day list."""
    f, S, n, _ix = p._ELEMENTS[element]
    out = []
    idx, start = last["idx"], last["end"]
    for _ in range(2):
        idx = (idx + 1) % n
        end = p.transition_after(f, (idx + 1) * S, start)
        item = {"index": idx, "start": start, "end": end}
        if element == "tithi":
            item["paksha"] = "shukla" if idx < 15 else "krishna"
            item["numberInPaksha"] = idx % 15 + 1
        elif element == "nakshatra":
            item["lord"] = NAKSHATRA_LORDS[idx % 9]
        elif element == "karana":
            item["name"] = karana_name(idx, fixed_order)
            item["bhadra"] = is_bhadra(idx)
        out.append(item)
        start = end
    return out


def _windows(nak_list, table, W0, W1):
    """PS §15.9 for one table (VARJYAM_GHATI or AMRITA_GHATI), ordered by start."""
    out = []
    for e in nak_list:
        L = e["end"] - e["start"]
        for g in table[e["idx"]]:
            a = e["start"] + g * L / 60
            b = e["start"] + (g + WINDOW_GHATI) * L / 60
            if W0 <= a < W1:
                out.append({"nakshatra": e["idx"], "ghati": g, "start": a, "end": b})
    out.sort(key=lambda w: w["start"])
    return out


def _natal(natal, W0, W1, s):
    """PS §15.12 on the chart basis (chartGeo); spans clipped to W."""
    if natal is None:
        return None
    nJ, mJ = natal["moonNakshatra"], natal["moonSign"]
    with p.basis(p.chart_geo(s)):
        naks = p.day_elements("nakshatra", W0, W1)
        signs = p.day_elements("moonRashi", W0, W1)
    tara = []
    for e in naks:
        c, r = tara_of(nJ, e["idx"])
        tara.append({"start": max(e["start"], W0), "end": min(e["end"], W1), "nakshatra": e["idx"],
                     "tara": {"count": c, "tara": r, "name": TARA_NAMES[r - 1]}, "favourable": r in TARA_FAVOURABLE})
    chandra = []
    for m in signs:
        h = (m["idx"] - mJ) % 12 + 1
        chandra.append({"start": max(m["start"], W0), "end": min(m["end"], W1), "sign": m["idx"],
                        "houseFromNatalMoon": h, "favourable": h in CHANDRA_FAVOURABLE, "ashtama": h == 8})
    return {"tara": tara, "chandra": chandra}


def record_from_sunrise(sky, sr0, date, natal=None, clock_flag=None):
    """The PS §16.1 day record (the fields §15 owns and the element lists) for sunrise sr0 (None = polar: no sunrise)
    of civil date `date` ("YYYY-MM-DD"), at the place and settings of `sky` (a SunSky). `clock_flag` is
    {"clock": (c0, c1), "flag": civil_day_sunrise(...)} of the date (PS §15.0.5), or None (no clock: the record then
    has no clock fields and its SUNRISE_POLAR data no clock sunrise)."""
    s = sky.s
    fixed_order = s["panchanga.karana.fixedOrder"]
    hora_system = s["panchanga.hora.system"]
    chog_on = s["panchanga.choghadiya.enabled"]

    # ---- §15.0.1 day events
    ss0, sr1, srP, ssP = sky.day_events(sr0)

    # ---- §15.0.2 availability
    DAY = sr0 is not None and ss0 is not None and sr0 < ss0
    NIGHT = DAY and sr1 is not None and ss0 < sr1
    PREV = (sr0 is not None and srP is not None and ssP is not None and srP < ssP and ssP < sr0)
    D = ss0 - sr0 if DAY else None
    N = sr1 - ss0 if NIGHT else None
    NP = sr0 - ssP if PREV else None

    # ---- §15.0.3 the day window
    if sr0 is not None:
        W0, W1 = sr0, (sr1 if sr1 is not None else sr0 + 1)
    else:
        W0 = sky.jd0(*_ymd(date))
        W1 = W0 + 1

    rec = {
        "date": date,
        "sun": {"sunrise": sr0, "sunset": ss0, "nextSunrise": sr1, "previousSunrise": srP, "previousSunset": ssP},
        "clock": None if clock_flag is None else _span(*clock_flag["clock"]),
        "sunriseClock": None if clock_flag is None else clock_flag["flag"],
        "availability": {"DAY": DAY, "NIGHT": NIGHT, "PREV_NIGHT": PREV},
        "window": _span(W0, W1),
        "dinamana": D,
        "ratrimana": N,
    }
    # vara needs only the sunrise: PS §15.0.2 table row "vara | sr0 ≠ NONE", AC §6.4.3 ("vara is non-null exactly when
    # the sunrise exists") and E6B-X POL-TRO-2025-05-17 (vara 6 on a sunrise without a sunset).
    vara = sky.vara_of(sr0) if sr0 is not None else None
    rec["vara"] = None if vara is None else {"index": vara, "lord": WEEKDAY_LORD[vara]}

    # ---- element lists over W (calendar basis, PS §2.5.3) and the §9.3 / §15.13 tags
    lists = _day_lists(W0, W1, s, p.cal_settings(s))
    kv_ok = sr0 is not None and sr1 is not None
    for el in LIST_ELEMENTS:
        entries = []
        for e in lists[el]:
            item = {"index": e["idx"], "start": e["start"], "end": e["end"], "pastNextSunrise": e["end"] >= W1}
            if el in TAGGED_ELEMENTS:
                item["kshaya"] = bool(kv_ok and e["start"] > sr0 and e["end"] <= sr1)
            if el == "tithi":
                item["paksha"] = "shukla" if e["idx"] < 15 else "krishna"
                item["numberInPaksha"] = e["idx"] % 15 + 1
            elif el == "nakshatra":
                item["lord"] = NAKSHATRA_LORDS[e["idx"] % 9]
                item["padaEnds"] = _pada_ends(e, s)
            elif el == "karana":
                item["name"] = karana_name(e["idx"], fixed_order)
                item["kshaya"] = False
                item["bhadra"] = is_bhadra(e["idx"])
            entries.append(item)
        rec[el] = entries
    with p.basis(p.cal_settings(s)):
        rec["following"] = {el: _following(el, lists[el][-1], fixed_order) for el in FOLLOWING_ELEMENTS}
    rec["udaya"] = None if sr0 is None else {el: rec[el][0]["index"] for el in TAGGED_ELEMENTS}
    rec["vriddhi"] = {el: bool(kv_ok and rec[el][0]["end"] > sr1) for el in TAGGED_ELEMENTS}
    near = []
    if kv_ok:
        lim = s["panchanga.nearBoundarySeconds"] / 86400.0
        for el in ("tithi", "nakshatra", "yoga", "karana"):
            e0 = rec[el][0]
            if abs(sr0 - e0["start"]) < lim or abs(e0["end"] - sr0) < lim:
                near.append(el)

    # ---- §15.1 kalams, §15.3 Abhijit
    if DAY:
        ra, ya, gu = KALAM_PARTS[vara]
        rec["rahuKalam"] = _span(sr0 + (ra - 1) * D / 8, sr0 + ra * D / 8)
        rec["yamaganda"] = _span(sr0 + (ya - 1) * D / 8, sr0 + ya * D / 8)
        rec["gulikaKalam"] = _span(sr0 + (gu - 1) * D / 8, sr0 + gu * D / 8)
        if vara == 3 and s["panchanga.abhijit.wednesday"] == "none":
            rec["abhijit"] = None
        else:
            rec["abhijit"] = _span(sr0 + 7 * D / 15, sr0 + 8 * D / 15)
    else:
        rec["rahuKalam"] = rec["yamaganda"] = rec["gulikaKalam"] = rec["abhijit"] = None

    # ---- §15.2 muhurtas
    day_muh = [_span(sr0 + (k - 1) * D / 15, sr0 + k * D / 15) for k in range(1, 16)] if DAY else []
    night_muh = [_span(ss0 + (k - 1) * N / 15, ss0 + k * N / 15) for k in range(1, 16)] if NIGHT else []
    rec["muhurtas"] = {"day": day_muh, "night": night_muh} if DAY else None

    # ---- §15.4 horas
    horas = []
    hora_following = None
    if DAY:
        k0 = CHALDEAN.index(WEEKDAY_LORD[vara])
        if hora_system == "equal60":
            horas = [{"lord": CHALDEAN[(k0 + i) % 7], "start": sr0 + i / 24, "end": sr0 + (i + 1) / 24}
                     for i in range(24)]
            hora_following = {"lord": CHALDEAN[(k0 + 24) % 7], "start": horas[23]["end"]}
        else:
            horas = [{"lord": CHALDEAN[(k0 + i) % 7], "start": sr0 + i * D / 12, "end": sr0 + (i + 1) * D / 12}
                     for i in range(12)]
            if NIGHT:
                horas += [{"lord": CHALDEAN[(k0 + i) % 7], "start": ss0 + (i - 12) * N / 12,
                           "end": ss0 + (i - 11) * N / 12} for i in range(12, 24)]
                hora_following = {"lord": CHALDEAN[(k0 + 24) % 7], "start": horas[23]["end"]}
    rec["horas"] = horas
    rec["horaFollowing"] = hora_following

    # ---- §15.5 choghadiya
    def _chog(lord, a, b):
        name, quality = CHOGHADIYA[lord]
        return {"lord": lord, "name": name, "quality": quality, "start": a, "end": b}

    if chog_on:
        cday = [_chog(WEEKDAY_LORD[(vara + 5 * j) % 7], sr0 + j * D / 8, sr0 + (j + 1) * D / 8)
                for j in range(8)] if DAY else []
        cnight = [_chog(WEEKDAY_LORD[(vara + 4 + 4 * j) % 7], ss0 + j * N / 8, ss0 + (j + 1) * N / 8)
                  for j in range(8)] if NIGHT else []
        # §16.1: null when no half is computed (NIGHT implies DAY), as muhurtas
        rec["choghadiya"] = {"day": cday, "night": cnight} if DAY else None
        if NIGHT:
            lord = WEEKDAY_LORD[(vara + 1) % 7]
            name, quality = CHOGHADIYA[lord]
            rec["choghadiyaFollowing"] = {"lord": lord, "name": name, "quality": quality, "start": cnight[7]["end"]}
        else:
            rec["choghadiyaFollowing"] = None
    else:
        rec["choghadiya"] = None
        rec["choghadiyaFollowing"] = None

    # ---- §15.6 - §15.10 periods
    dur = []
    dur_complete = DAY
    if DAY:
        for part, k in DURMUHURTA[vara]:
            if part == "day":
                dur.append({"part": "day", "muhurta": k, "start": day_muh[k - 1]["start"],
                            "end": day_muh[k - 1]["end"]})
            elif NIGHT:
                dur.append({"part": "night", "muhurta": k, "start": night_muh[k - 1]["start"],
                            "end": night_muh[k - 1]["end"]})
            else:
                dur_complete = False
    periods = {
        "durmuhurta": dur,
        "nishita": night_muh[7] if NIGHT else None,
        "brahmaMuhurta": _span(ssP + 13 * NP / 15, ssP + 14 * NP / 15) if PREV else None,
        "varjyam": _windows(lists["nakshatra"], VARJYAM_GHATI, W0, W1),
        "amritaKala": _windows(lists["nakshatra"], AMRITA_GHATI, W0, W1),
        "bhadra": [],
    }
    for e in lists["karana"]:
        if is_bhadra(e["idx"]):
            a, b = max(e["start"], W0), min(e["end"], W1)
            if a < b:
                periods["bhadra"].append(_span(a, b))
    rec["periods"] = periods

    # ---- §15.11 moon events
    rises, sets = sky.moon_events(W0, W1)
    rec["moonEvents"] = {"rises": rises, "sets": sets, "moonrise": rises[0] if rises else None,
                         "moonset": sets[0] if sets else None}

    # ---- §15.12 natal
    if natal is not None:
        rec["natal"] = _natal(natal, W0, W1, s)

    # ---- §15.0.2 flags and warnings
    unavailable = []
    if vara is None:
        unavailable.append("vara")
    if not DAY:
        unavailable += ["rahuKalam", "yamaganda", "gulikaKalam", "abhijit", "dayMuhurtas"]
    if not NIGHT:
        unavailable.append("nightMuhurtas")
    if not DAY:
        unavailable.append("dayHoras")
    if hora_system == "unequal" and not NIGHT:
        unavailable.append("nightHoras")
    if chog_on and not DAY:
        unavailable.append("dayChoghadiya")
    if chog_on and not NIGHT:
        unavailable.append("nightChoghadiya")
    if not dur_complete:
        unavailable.append("durmuhurta")
    if not NIGHT:
        unavailable.append("nishita")
    if not PREV:
        unavailable.append("brahmaMuhurta")
    if not DAY:
        unavailable.append("dinamana")
    if not NIGHT:
        unavailable.append("ratrimana")
    if hora_following is None:
        unavailable.append("horaFollowing")
    if chog_on and not NIGHT:
        unavailable.append("choghadiyaFollowing")
    if sr0 is None:
        unavailable.append("udaya")
    if not kv_ok:
        unavailable.append("kshayaVriddhi")
    assert unavailable == [u for u in UNAVAILABLE_ORDER if u in unavailable]
    # PS §15.0.2 SUNRISE_POLAR data.missing: ['sunrise'] without a sunrise (the later events are undefined, not
    # missing: AC §6.4.3); else sunset if ss0 is NONE, nextSunrise if sr1 is NONE, then previousSunrise if srP is
    # NONE, else previousSunset if ssP is NONE.
    if sr0 is None:
        missing = ["sunrise"]
    else:
        missing = [name for name, v in (("sunset", ss0), ("nextSunrise", sr1)) if v is None]
        if srP is None:
            missing.append("previousSunrise")
        elif ssP is None:
            missing.append("previousSunset")
    rec["flags"] = {"nearBoundary": near, "polarUndefined": bool(unavailable), "unavailable": unavailable}
    rec["missing"] = missing
    warnings = []
    if unavailable:
        data = {"missing": ",".join(missing), "unavailable": ",".join(unavailable)}
        # PS §15.0.2 / §15.0.5: a date without a sunrise of its own on which the Sun still rises (on its clock);
        # PS §15.14 second branch: a record without a sunrise for a date that has one (later than the instant)
        cs = None if clock_flag is None else clock_flag["flag"]["clockSunrise"]
        ds = None if clock_flag is None else clock_flag["flag"]["sunrise"]
        if sr0 is None and cs is not None:
            data["clockSunrise"] = cs["at"]
            data["clockSunriseKind"] = cs["kind"]
        elif sr0 is None and ds is not None:
            data["dateSunrise"] = ds
        warnings.append({"code": "SUNRISE_POLAR", "severity": "warning",
                         "message": polar_message(date, missing, unavailable, data), "source": POLAR_SOURCE,
                         "data": data})
    rec["warnings"] = warnings
    return rec


def _clock_flag(sky, year, month, day, clock):
    """PS §15.0.5: {"clock": (c0, c1), "flag": civil_day_sunrise} of a civil date; `clock` None = local mean time
    (jd0, jd0 + 1)."""
    if clock is None:
        j0 = sky.jd0(year, month, day)
        clock = (j0, j0 + 1)
    return {"clock": tuple(clock), "flag": sky.civil_day_sunrise(year, month, day, clock[0], clock[1])}


def day_record(year, month, day, lat, lon, elevation=0.0, k=0, s=None, natal=None, sky=None, clock=None):
    """PS §16.1 day record of civil date (Y, M, D): sr0 = sunriseOnCivilDate (AC §6.4.1), read on `clock` = (c0, c1),
    the UT instants of the date's two midnights on the record's clock (PS §15.0.5; default local mean time)."""
    sky = sky or SunSky(lat, lon, elevation, k, s)
    sr0 = sky.sunrise_on_civil_date(year, month, day)
    cf = _clock_flag(sky, year, month, day, clock)
    if cf["flag"]["sunrise"] != sr0:  # PS §15.0.5: sunriseClock.sunrise = sr0 bit for bit
        raise ValueError("PS §15.0.5: the clock flag's sunrise %r is not sr0 %r" % (cf["flag"]["sunrise"], sr0))
    return record_from_sunrise(sky, sr0, "%04d-%02d-%02d" % (year, month, day), natal, cf)


def vedic_day_panchanga(t, lat, lon, elevation=0.0, k=0, s=None, natal=None, sky=None, clock_of=None):
    """PS §15.14 vedicDayPanchanga(t): the record of the Hindu day containing t. k is the date-line shift (AC §6.2
    Review log 10) of the clock in force at the Hindu day's sunrise (first branch) or at t (second branch); the sky's
    one k serves both, so a caller whose zone clock changes its date-line shift between the two instants (Pacific/Apia
    2011-12-30) passes the k of the sunrise. The dump's clock is a fixed offset, where the two are the same.
    `clock_of(date)` gives the (c0, c1) of the record's date on its clock (PS §15.0.5); None = local mean time. The
    record carries the date's flag as E5 gives it; on the two polar-edge records of §15.14 its sunrise is not sr0: a
    kind (b) Vedic day keeps the date's clockSunrise, and the second-branch record (sr0 NONE) the date's later sunrise,
    which its SUNRISE_POLAR data names as dateSunrise (PS §15.0.2)."""
    sky = sky or SunSky(lat, lon, elevation, k, s)
    n = sky.vedic_day_index(t)
    if n is not None:  # vedicDayAt: sunrise exists and flags.ishta
        sr0 = sky.R(n)
        date = gregorian(sky.w(sr0) + sky.k)
    else:
        sr0 = None
        date = gregorian(int(math.floor(t + 0.5 + sky.lon / 360.0)) + sky.k)
    y, m, d = _ymd(date)
    cf = _clock_flag(sky, y, m, d, None if clock_of is None else clock_of(date))
    return record_from_sunrise(sky, sr0, date, natal, cf)


def natal_of(jd_ut, s, lat=None, lon=None, elevation=0.0):
    """PS §15.12 natal input from a chart instant: the janma nakshatra and Moon sign of the chart's own Moon, as its
    planet table shows it, on the chart ayanamsa. With core.positions.topocentric that Moon is topocentric (PS §8.2:
    "the planet table, the daśā seed and the tārās" use it; set_topo(λ, φ, elevation) as the chart's observer), so
    lat/lon are then required; otherwise it is geocentric (chartGeo).
    Reconciliation (E6b step 3, 2026-12-07): the first version always took the geocentric Moon; the variant sweep
    with topocentric on found 5 of 100 cases whose natal nakshatra or sign (and with them every tārā / candra row)
    differed from the chart's."""
    if s["core.positions.topocentric"]:
        if lat is None or lon is None:
            raise ValueError("natal_of: a topocentric chart Moon needs the observer's lat and lon")
        with p.basis(s):
            _ls, lm = p.topo_sun_moon(jd_ut, lat, lon, 0.0 if elevation is None else float(elevation))
    else:
        with p.basis(p.chart_geo(s)):
            _ls, lm = p.sun_moon(jd_ut)
    return {"moonNakshatra": p.nakshatra_index(lm), "moonSign": p.sign_index(lm)}


# ------------------------------------------------------------------------------------------------------ Today panel


def current(items, t):
    """PS §15.0.3: the item X with X.start <= t < X.end (None if none)."""
    for i, it in enumerate(items):
        if it["start"] <= t < it["end"]:
            return i, it
    return None, None


def next_after(items, i, following):
    """PS §15.0.3: the list successor of items[i], else `following` (following[0], horaFollowing or
    choghadiyaFollowing)."""
    if i is not None and i + 1 < len(items):
        return items[i + 1]
    return following


def current_pada(e, t):
    """PS §15.13: the pada p in 1..4 of nakshatra entry e containing t, with its [since, until)."""
    for q in range(1, 5):
        a = e["start"] if q == 1 else e["padaEnds"][q - 2]
        b = e["padaEnds"][q - 1]
        if a <= t < b:
            return q, a, b
    return None, None, None


# ------------------------------------------------------------------------------------------------------ dump section

DUMP_PATHS = list(p.BASIS_PATHS) + list(DEFAULTS)  # core.ayanamsa.mode is not declared (see panchanga.py)
VARIANTS = {"panchanga2-ext": DUMP_PATHS}


def _jd_span(sp):
    return None if sp is None else {"start_jd": sp["start"], "end_jd": sp["end"]}


def dump_record(rec, lat, natal=None):
    """Project a record onto the "panchanga2-ext" place shape (module docstring); `natal` is the record's natal input
    ({"moonNakshatra", "moonSign"}), echoed in the section."""
    sun = rec["sun"]
    out = {
        "lat": lat,
        "sun": {"sunrise_jd": sun["sunrise"], "sunset_jd": sun["sunset"], "next_sunrise_jd": sun["nextSunrise"],
                "previous_sunrise_jd": sun["previousSunrise"], "previous_sunset_jd": sun["previousSunset"]},
        "clock": _jd_span(rec["clock"]),
        "sunrise_clock_date": rec["sunriseClock"]["sunriseClockDate"],
        "clock_sunrise": (None if rec["sunriseClock"]["clockSunrise"] is None else
                          {"at_jd": rec["sunriseClock"]["clockSunrise"]["at"],
                           "kind": rec["sunriseClock"]["clockSunrise"]["kind"]}),
        "window": _jd_span(rec["window"]),
        "day": rec["availability"]["DAY"], "night": rec["availability"]["NIGHT"],
        "prev_night": rec["availability"]["PREV_NIGHT"],
        "vara": None if rec["vara"] is None else rec["vara"]["index"],
        "dinamana": rec["dinamana"], "ratrimana": rec["ratrimana"],
    }
    elements = {}
    for el in LIST_ELEMENTS:
        rows = []
        for e in rec[el]:
            row = {"index": e["index"], "start_jd": e["start"], "end_jd": e["end"]}
            if el in TAGGED_ELEMENTS:
                row["kshaya"] = e["kshaya"]
            if el == "nakshatra":
                row["pada_ends_jd"] = [{"at_jd": v} for v in e["padaEnds"]]
            if el == "karana":
                row["kshaya"] = e["kshaya"]
                row["bhadra"] = e["bhadra"]
            rows.append(row)
        elements["moon_rashi" if el == "moonRashi" else el] = rows
    out["elements"] = elements
    out["udaya"] = rec["udaya"]
    out["vriddhi"] = rec["vriddhi"]
    fol = {}
    for el in FOLLOWING_ELEMENTS:
        rows = []
        for f in rec["following"][el]:
            row = {"index": f["index"], "start_jd": f["start"], "end_jd": f["end"]}
            if el == "karana":
                row["bhadra"] = f["bhadra"]
            rows.append(row)
        fol[el] = rows
    out["following"] = fol
    for key, name in (("rahuKalam", "rahu_kalam"), ("yamaganda", "yamaganda"), ("gulikaKalam", "gulika_kalam"),
                      ("abhijit", "abhijit")):
        out[name] = _jd_span(rec[key])
    m = rec["muhurtas"]
    out["muhurtas"] = None if m is None else {"day": [_jd_span(v) for v in m["day"]],
                                              "night": [_jd_span(v) for v in m["night"]]}
    out["horas"] = [{"lord": h["lord"], "start_jd": h["start"], "end_jd": h["end"]} for h in rec["horas"]]
    hf = rec["horaFollowing"]
    out["hora_following"] = None if hf is None else {"lord": hf["lord"], "start_jd": hf["start"]}
    c = rec["choghadiya"]
    out["choghadiya"] = None if c is None else {
        part: [{"lord": v["lord"], "quality": v["quality"], "start_jd": v["start"], "end_jd": v["end"]}
               for v in c[part]]
        for part in ("day", "night")}
    cf = rec["choghadiyaFollowing"]
    out["choghadiya_following"] = None if cf is None else {"lord": cf["lord"], "quality": cf["quality"],
                                                           "start_jd": cf["start"]}
    per = rec["periods"]
    out["periods"] = {
        "durmuhurta": [{"part": d["part"], "muhurta": d["muhurta"], "start_jd": d["start"], "end_jd": d["end"]}
                       for d in per["durmuhurta"]],
        "nishita": _jd_span(per["nishita"]),
        "brahma_muhurta": _jd_span(per["brahmaMuhurta"]),
        "varjyam": [{"nakshatra": v["nakshatra"], "ghati": v["ghati"], "start_jd": v["start"], "end_jd": v["end"]}
                    for v in per["varjyam"]],
        "amrita_kala": [{"nakshatra": v["nakshatra"], "ghati": v["ghati"], "start_jd": v["start"],
                         "end_jd": v["end"]} for v in per["amritaKala"]],
        "bhadra": [_jd_span(v) for v in per["bhadra"]],
    }
    me = rec["moonEvents"]
    out["moon_events"] = {"rises": [{"at_jd": v} for v in me["rises"]], "sets": [{"at_jd": v} for v in me["sets"]],
                          "moonrise_jd": me["moonrise"], "moonset_jd": me["moonset"]}
    nat = rec.get("natal")
    if nat is not None:
        out["natal"] = {
            "moon_nakshatra": None if natal is None else natal["moonNakshatra"],
            "moon_sign": None if natal is None else natal["moonSign"],
            "tara": [{"nakshatra": v["nakshatra"], "count": v["tara"]["count"], "tara": v["tara"]["tara"],
                      "favourable": v["favourable"], "start_jd": v["start"], "end_jd": v["end"]} for v in nat["tara"]],
            "chandra": [{"sign": v["sign"], "house": v["houseFromNatalMoon"], "favourable": v["favourable"],
                         "ashtama": v["ashtama"], "start_jd": v["start"], "end_jd": v["end"]}
                        for v in nat["chandra"]],
        }
    out["unavailable"] = list(rec["flags"]["unavailable"])
    out["missing"] = list(rec["missing"])
    out["polar_undefined"] = rec["flags"]["polarUndefined"]
    return out


# PS §16.4 / AC §6.6: P1 stands at a fixed elevation (read only under core.sunrise.useElevation)
P1_ELEVATION_M = 1000.0


def high_latitude(lat0):
    """AC §6.6 sky-ext P1: φ1 = s·(64 + (|φ0| mod 8)), s = +1 if φ0 >= 0 else -1."""
    return (1.0 if lat0 >= 0 else -1.0) * (64.0 + (abs(lat0) % 8))


def dump_settings_flat():
    """The current dump case's settings: DEFAULTS and p.DEFAULTS overlaid with the declared calc leaves."""
    patch = {}
    for path in DUMP_PATHS:
        default = DEFAULTS[path] if path in DEFAULTS else p.DEFAULTS[path]
        patch[path] = dump_settings.value(path, default)
    return settings(patch)


def panchanga2_ext(case):
    """ARCHITECTURE extension registry entry point (key "panchanga2-ext")."""
    s = dump_settings_flat()
    jd, lat0, lon = case["jd_ut"], case["lat"], case["lon"]
    tz = case.get("tz_offset_hours", 0.0)
    alt = case.get("alt", 0.0) or 0.0
    y, m, d = x.civil_date(jd, tz)
    k = p.date_line_shift(tz, lon)
    natal = natal_of(jd, s, lat0, lon, alt)  # the case chart's own Moon (PS §16.4), at P0 = the chart's place
    # PS §16.4: the case's fixed-offset clock (PS §15.0.5)
    c0 = swe.julday(y, m, d, 0.0, swe.GREG_CAL) - tz / 24.0
    places = []
    for lat, el in ((lat0, alt), (high_latitude(lat0), P1_ELEVATION_M)):
        sky = SunSky(lat, lon, el, k, s)
        places.append(dump_record(day_record(y, m, d, lat, lon, natal=natal, sky=sky, clock=(c0, c0 + 1.0)), lat,
                                  natal))
    vsky = SunSky(lat0, lon, alt, k, s)
    n = vsky.vedic_day_index(jd)
    if n is not None:
        sr0 = vsky.R(n)
        vdate = gregorian(vsky.w(sr0) + k)
        sr1 = vsky.R(n + 1)
        win = (sr0, sr1 if sr1 is not None else sr0 + 1)
    else:
        sr0 = None
        vdate = gregorian(int(math.floor(jd + 0.5 + lon / 360.0)) + k)
        j0 = vsky.jd0(*_ymd(vdate))
        win = (j0, j0 + 1)
    return {
        "date": "%04d-%02d-%02d" % (y, m, d),
        "places": places,
        "vedic_day": {"date": vdate, "sunrise_jd": sr0, "window": {"start_jd": win[0], "end_jd": win[1]}},
    }


# ------------------------------------------------------------------------------------------ clock-frame cases


# PS §15.0.5 cross-check cases (E6b fix round 1): places whose zone clock is far from local mean time, on dates around
# the start and end of the midnight sun, so that on the case's fixed-offset clock (the dump's, PS §16.4) the record's
# clock flag takes 'previous', kind (a) 'startsNextDay' and kind (b) 'beforeLocalMeanMidnight'. Offsets as used:
CLOCK_FRAME_PLACES = (
    ("VOR", 67.4974, 64.0611, 3.0),  # Vorkuta, UTC+3 (Moscow time): 76 min behind local mean time; E5-VD-12..14
    ("NOR", 69.3558, 88.1893, 7.0),  # Norilsk, UTC+7 (Krasnoyarsk time): 67 min ahead; E5-VD-15, -16
    ("NAR", 67.6713, 53.087, 3.0),  # Naryan-Mar, UTC+3: 32 min behind
    ("NUU", 64.18347, -51.72157, -2.0),  # Nuuk, UTC-2: 87 min ahead
)
# 2020, 2026, 2031: May 18 + 14 days and July 3 + 12 days.
CLOCK_FRAME_DATES = tuple((y, m, d0 + i) for y in (2020, 2026, 2031) for (m, d0, n) in ((5, 18, 14), (7, 3, 12))
                          for i in range(n))
# The subset wired into the tests (test/panchanga-periods/clock-frame-cases.json, run by oracle/tests and vitest):
# the dates of E5-VD-12..16 and their neighbours.
CLOCK_FRAME_SUBSET = ("VOR-20200706", "VOR-20200707", "VOR-20200708", "VOR-20200709",
                      "NOR-20310523", "NOR-20310524", "NOR-20310525")


def clock_frame_cases(ids=None):
    """The clock-frame cases without delta_t: {id, jd_ut (local noon), lat, lon, alt 0, tz_offset_hours}, in place
    then date order; `ids` keeps only those ids (every id must exist). 4 places x 78 dates = 312 cases."""
    out = []
    for tag, lat, lon, tz in CLOCK_FRAME_PLACES:
        for (y, m, d) in CLOCK_FRAME_DATES:
            cid = "%s-%04d%02d%02d" % (tag, y, m, d)
            if ids is None or cid in ids:
                out.append({"id": cid, "jd_ut": swe.julday(y, m, d, 12.0 - tz, swe.GREG_CAL), "lat": lat, "lon": lon,
                            "alt": 0.0, "tz_offset_hours": tz})
    if ids is not None and len(out) != len(set(ids)):
        raise ValueError("clock_frame_cases: unknown id among %r" % (sorted(ids),))
    return out
