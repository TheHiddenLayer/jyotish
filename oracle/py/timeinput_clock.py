"""Independent oracle: which zone charts carry the birthplace clock, and the list they carry (astro-core §4.4 LM-10
"Display of other dates", "Which charts"; SCOPE ruling 13, 2026-12-08), for a birthplace outside the LM-10 territories.

Written from the spec text (astro-core LM-3, LM-4, LM-5, LM-10 "Which charts"; dashas §0.3, §1.2, §1.4) and the external
vectors E4b-R13-* of test/fixtures/external/E4b.json. The TypeScript of the rule (`withBirthplaceClock`, written in
src/engine/chart.ts and since moved unchanged to src/engine/time/birthplaceClock.ts; src/engine/time/lmt.ts,
src/engine/dasha/lookBack.ts) was not read for it (N-version discipline, plan-final §2 rule 2). The oracle does no zone lookup (ARCHITECTURE "Cross-check canonical dump"): a zone's clock is its
`zdump -v` listing, which the caller passes (`parse_zdump`).

What is here:
- `look_back_days()`: L, the longest period any offered daśā can have begun before the birth (dashas §1.4): the largest
  mahādaśā of the three nakṣatra tables (dashas.py `VIM_YEARS`, `YOG_YEARS`, `ASH_YEARS`; Chara starts at the birth,
  dashas §5.2) times the longest daśā year any `dasha.yearLength` can have (`CUSTOM_YEAR_DAYS_MAX`, a leap civil year,
  dashas.py `YEAR_DAYS`, a true solar year).
- `parse_zdump`, `wall_to_utc_ms`: the listing as intervals of one UTC offset, and a clock time's instants on it.
- `model`: LM-5's clock of a birthplace outside a territory as a segment list: under `birthplaceLongitude` the
  birthplace's mean time 4λ + 1440k (LM-4) while the zone is in its LMT era (LM-3: before the start of its first line
  that is not LMT), then the zone; under `zoneLmt` the zone at every instant.
- `birthplace_clock`: the presence test of "Which charts" for such a birthplace and the list a chart carries, or None.
"""

import calendar
import math
import re
from fractions import Fraction

import dashas

MS_PER_DAY = 86400000

# dashas §0.3: `dasha.customYearDays` is a "number 300 … 400"; the `custom` year at its maximum is the longest year a
# daśā can have (dashas §1.2)
CUSTOM_YEAR_DAYS_MAX = 400
# dashas §1.2.2: `calendarYear` counts civil years of 365 or 366 days
LEAP_CIVIL_YEAR_DAYS = 366
# dashas §1.2.1: `trueSolarSidereal` counts returns of the true Sun to its sidereal longitude at the birth. Measured with
# pyswisseph (Lahiri, 24 longitudes, every return 1800-2400) they differ from the mean sidereal year by at most 0.011 d;
# one day bounds them.
TRUE_SOLAR_YEAR_BOUND_DAYS = dashas.SIDEREAL_YEAR + 1

# astro-core §4.4 LM-10 "Which charts": the end of the span, 2400-01-01T00:00Z (the clock model has no change after it)
CLOCK_SCAN_END_MS = calendar.timegm((2400, 1, 1, 0, 0, 0, 0, 0, 0)) * 1000

LMT = "LMT"


def look_back_years():
    """The largest mahādaśā of the nakṣatra daśā tables, in daśā years (dashas §1.4): a first period begins
    elapsed × years before the birth with elapsed < 1 (§2.2, §3, §4.2), and Chara at the birth (§5.2)."""
    return max(max(dashas.VIM_YEARS.values()), max(dashas.YOG_YEARS.values()), max(dashas.ASH_YEARS.values()))


def look_back_days():
    """L in days (dashas §1.4): `look_back_years()` daśā years of the longest year any `dasha.yearLength` can have."""
    longest = max(CUSTOM_YEAR_DAYS_MAX, LEAP_CIVIL_YEAR_DAYS, TRUE_SOLAR_YEAR_BOUND_DAYS, *dashas.YEAR_DAYS.values())
    return look_back_years() * longest


_MON = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}
_LINE = re.compile(r"^(\S+)\s+\w{3} (\w{3})\s+(\d+) (\d\d):(\d\d):(\d\d) (-?\d+) UT = .* (\S+) isdst=\d gmtoff=(-?\d+)$")


def parse_zdump(lines):
    """[(UTC ms of the line's start or None for the first line, gmtoff in s, abbreviation)] of one zone's `zdump -v`
    lines, in time order. zdump prints each change as two lines, the last second of the old offset and the first of the
    new one; a line starts an interval when its offset or abbreviation differs from the previous line's. A first line
    before year 1600 (zdump's year -2147481748) starts the listing; zdump's closing line (year 2147485547, after
    every change) is skipped."""
    out = []
    zone = None
    for ln in lines:
        m = _LINE.match(ln)
        if m is None:
            raise ValueError("not a zdump -v line: %r" % ln)
        z, mo, d, h, mi, s, y, abbr, g = m.groups()
        if zone is None:
            zone = z
        if z != zone:
            raise ValueError("one zone per listing: %s and %s" % (zone, z))
        if int(y) > 9999:
            continue
        t = None if int(y) < 1600 else calendar.timegm((int(y), _MON[mo], int(d), int(h), int(mi), int(s), 0, 0, 0)) * 1000
        if not out:
            out.append((t, int(g), abbr))
        elif (int(g), abbr) != out[-1][1:]:
            if t is None:
                raise ValueError("a change before 1600")
            out.append((t, int(g), abbr))
    if not out or out[0][0] is not None:
        raise ValueError("the listing must start with zdump's first line (year -2147481748)")
    return zone, out


def lmt_end_ms(listing):
    """LM-3: the end of the zone's LMT era, the start of its first line that is not LMT (None: LMT throughout)."""
    if listing[0][2] != LMT:
        raise ValueError("the zone's first line is not LMT")
    return next((t for t, _g, abbr in listing if abbr != LMT), None)


def _interval_ends(listing):
    starts = [t for t, _g, _a in listing]
    return list(zip(starts, starts[1:] + [None]))


def wall_to_utc_ms(listing, wall_ms):
    """The UTC ms of every reading of a clock time (its ms as if UTC) on the listing, earliest first: u = wall - gmtoff
    for each interval of the listing that holds u."""
    out = []
    for (a, b), (_t, g, _abbr) in zip(_interval_ends(listing), listing):
        u = wall_ms - g * 1000
        if (a is None or u >= a) and (b is None or u < b):
            out.append(u)
    return sorted(out)


def lm4_k(zone_offset_minutes, lon):
    """LM-4: k = floor((zone offset - 4λ) / 1440 + 1/2), the day the birthplace's mean time is shifted by."""
    return math.floor((Fraction(zone_offset_minutes) - 4 * Fraction(repr(lon))) / 1440 + Fraction(1, 2))


def model(zone, listing, lon, policy):
    """LM-5's clock of a birthplace outside an LM-10 territory, as LM-10's segment list [{fromUtcMs, kind, ...}] (the
    first from None): under `birthplaceLongitude` the birthplace's mean time 4λ + 1440k minutes while the zone is in its
    LMT era, then the zone; under `zoneLmt` the zone at every instant. 4λ is exact (λ as written). The LMT era is the
    listing's lines named LMT before its first other line (LM-3; a city mean-time line of LM-6 or LM-7 is not handled
    here), and k must be one value over it (LM-4: no date-line history such as Asia/Manila's)."""
    if policy == "zoneLmt":
        return [{"fromUtcMs": None, "kind": "zone", "zone": zone}]
    if policy != "birthplaceLongitude":
        raise ValueError("unknown lmtPolicy %r" % policy)
    end = lmt_end_ms(listing)
    ks = {lm4_k(Fraction(g, 60), lon) for t, g, _abbr in listing if end is None or t is None or t < end}
    if len(ks) != 1:
        raise ValueError("LM-4's k changes inside the LMT era: not handled here")
    k = ks.pop()
    fixed = {"fromUtcMs": None, "kind": "fixed", "offsetMinutes": 4 * Fraction(repr(lon)) + 1440 * k}
    return [fixed] if end is None else [fixed, {"fromUtcMs": end, "kind": "zone", "zone": zone}]


def _fixed_within(segments, frm, to):
    """Is the model `fixed` at some ms of [frm, to] (both ends in)? A segment holds from its start to the next one's."""
    for i, s in enumerate(segments):
        a = s["fromUtcMs"]
        b = segments[i + 1]["fromUtcMs"] if i + 1 < len(segments) else None
        if s["kind"] == "fixed" and (a is None or a <= to) and (b is None or b > frm):
            return True
    return False


def birthplace_clock(zone, listing, lon, policy, birth_ms, reported_ms=()):
    """astro-core §4.4 LM-10 "Which charts" for a zone-mode chart whose birthplace lies outside every LM-10 territory and
    whose birth keeps the model's offset (no pin, no reading chosen in a gap): the list the chart carries, or None.

    The chart carries the model when the birth is in the zone's LMT era (the first case), or when the model is `fixed`
    at some ms of the span from min(birth - L, the instants the resolution reports) to max(2400-01-01, those instants),
    both ends in (the third case, SCOPE ruling 13; L = `look_back_days()`), and the list is not the zone alone. The
    reported instants are an unknown time's window ends and the sunrises its warning names, an iṣṭakāla's sunrise and
    the next one; the birth is one."""
    segs = model(zone, listing, lon, policy)
    end = lmt_end_ms(listing)
    reported = [birth_ms, *reported_ms]
    frm = min(birth_ms - look_back_days() * MS_PER_DAY, *reported)
    to = max(CLOCK_SCAN_END_MS, *reported)
    lmt_era_birth = end is None or birth_ms < end
    if not (lmt_era_birth or _fixed_within(segs, frm, to)):
        return None
    if len(segs) == 1 and segs[0]["kind"] == "zone":
        return None
    return segs
