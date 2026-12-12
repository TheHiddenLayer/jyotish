"""E14 formatting vectors for oracle/py/dasha_format.py
(display §9.6.0 - §9.6.4; docs/spec/dashas.md §1.7).

Every expected value comes from test/fixtures/external/E14.json (published / derived sources), never from the
TypeScript code.  Wall dates use the system tzdata through zoneinfo, only to turn the fixture's local times into
instants and to supply offMs(u) (the oracle itself does no zone lookup).

    python -I -m pytest oracle/tests/test_dasha_format.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import json
import math
import os
import random
import re
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import _vec
from _vec import Checker

import dashas as d
import dasha_format as F

FIXTURE = os.path.join(_vec.ROOT, "test", "fixtures", "external", "E14.json")
with open(FIXTURE, encoding="utf-8") as _f:
    FX = json.load(_f)
VEC = {v["id"]: v for v in FX["vectors"]}

YEARS = {"sidereal": 365.256363004, "julian": 365.25, "gregorian": 365.2425, "tropical": 365.24219, "savana": 360.0,
         "suryaSiddhanta": 1577917828 / 4320000}
EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)


def arith(expr):
    """Left-to-right evaluation of 'a*b/c*...' fixture expressions (float64, like the spec's 'as written')."""
    toks = re.findall(r"[*/]|[0-9.]+", expr.replace(" ", ""))
    acc = float(toks[0])
    for op, num in zip(toks[1::2], toks[2::2]):
        acc = acc * float(num) if op == "*" else acc / float(num)
    return acc


def zi_off(zone):
    z = ZoneInfo(zone)

    def off(u):
        return int((EPOCH + timedelta(milliseconds=u)).astimezone(z).utcoffset() / timedelta(milliseconds=1))
    return off


def jd_local(s, zone):
    """'YYYY-MM-DD HH:MM[:SS]' wall time in an IANA zone -> float64 of (UTC ms / 86400000 + 2440587.5)."""
    parts = [int(x) for x in re.findall(r"\d+", s)]
    while len(parts) < 6:
        parts.append(0)
    wall = datetime(*parts[:6], tzinfo=ZoneInfo(zone))
    ms = int((wall - EPOCH) / timedelta(milliseconds=1))
    return ms / 86400000 + 2440587.5


def ymd(s):
    return tuple(int(x) for x in s.split("-"))


# ---------------------------------------------------------------------------------------------------------------------
# §9.6.1 durations
# ---------------------------------------------------------------------------------------------------------------------


def test_dur_01_02_published_lengths():
    ck = Checker("E14-DUR-01/02 published AD lengths")
    for vid in ("E14-DUR-01", "E14-DUR-02"):
        v = VEC[vid]
        for yl in v["input"]["yearLengths"]:
            Y = YEARS[yl]
            for i, expr in enumerate(v["input"]["yearsL"]):
                L = arith(expr)
                ck.eq("%s %s %s compact" % (vid, yl, expr), F.format_duration(L, Y), v["expected"]["compact"][i])
                if "full" in v["expected"]:
                    ck.eq("%s %s %s full" % (vid, yl, expr), F.format_duration(L, Y, form="full"),
                          v["expected"]["full"][i])
    ck.done()


def test_dur_03_05_published_balances():
    ck = Checker("E14-DUR-03/04/05 balances, ghati, AIFAS")
    v = VEC["E14-DUR-03"]
    r = F.ymd_from_years(v["input"]["yearsL"], v["input"]["yearDays"])
    ck.eq("DUR-03 compact", F.format_ymd(r["years"], r["months"], r["days"]), v["expected"]["compact"])
    ck.close("DUR-03 dayFraction", r["dayFraction"], v["expected"]["dayFraction"], 1e-6)
    ck.eq("DUR-03 ghati/pala", F.ghati_pala(r["dayFraction"]), (v["expected"]["ghati"], v["expected"]["pala"]))
    v = VEC["E14-DUR-04"]
    for i, L in enumerate(v["input"]["yearsL"]):
        r = F.ymd_from_years(L, v["input"]["yearDays"])
        ck.eq("DUR-04 compact %d" % i, F.format_duration(L, 360.0), v["expected"]["compact"][i])
        ck.eq("DUR-04 full %d" % i, F.format_duration(L, 360.0, form="full"), v["expected"]["full"][i])
        gh, pa = F.ghati_pala(r["dayFraction"])
        ck.eq("DUR-04 ghati/pala %d (spec: truncated)" % i, [gh, pa], v["expected"]["ghatiPala"][i])
        # published: balance "0/1/23/37/55", expired "6/10/6/22/5" (Santhanam rounds the last unit): within 1 pala
        pub = [int(x) for x in v["published"]["balance" if i == 0 else "expired"].split("/")]
        ck.eq("DUR-04 published y/m/d/gh %d" % i, [r["years"], r["months"], r["days"], gh], pub[:4])
        ck.eq("DUR-04 published pala within 1 %d" % i, abs(pa - pub[4]) <= 1, True)
    v = VEC["E14-DUR-05"]
    for i, expr in enumerate(v["input"]["yearsL"]):
        L = arith(expr)
        r = F.ymd_from_years(L, v["input"]["yearDays"])
        ck.eq("DUR-05 compact %s" % expr, F.format_duration(L, 360.0), v["expected"]["compact"][i])
        ck.close("DUR-05 dayFraction %s" % expr, r["dayFraction"], v["expected"]["dayFraction"][i], 1e-6)
    ck.done()


def test_dur_06_07_subday_and_days_input():
    ck = Checker("E14-DUR-06/07 sub-day clock, days input")
    v = VEC["E14-DUR-06"]
    Y = YEARS["sidereal"]
    lengths = [6 * (6 / 120) ** 3, 6 ** 5 / 120 ** 4, 7 ** 5 / 120 ** 4]  # dashas §2.3 closed form
    for i, E in enumerate(v["input"]["elapsedDays"]):
        ck.eq("DUR-06 %s from E" % v["input"]["paths"][i], F.format_subday(E), v["expected"]["text"][i])
        ck.close("DUR-06 %s E = L*Y" % v["input"]["paths"][i], lengths[i] * Y, E, 1e-12)
        ck.eq("DUR-06 %s via format_duration" % v["input"]["paths"][i], F.format_duration(lengths[i], Y),
              v["expected"]["text"][i])
    v = VEC["E14-DUR-07"]
    for i, Y in enumerate(v["input"]["yearDays"]):
        r = F.ymd_from_days(v["input"]["days"], Y)
        ck.eq("DUR-07 Y=%s" % Y, F.format_ymd(r["years"], r["months"], r["days"], "full"), v["expected"]["full"][i])
    # forms and the never-'0d' rule (display §9.6.1)
    ck.eq("compact examples", [F.format_ymd(20, 0, 0), F.format_ymd(3, 0, 4), F.format_ymd(0, 10, 0),
                               F.format_ymd(0, 4, 16), F.format_ymd(0, 0, 27)],
          ["20y 0m 0d", "3y 0m 4d", "10m 0d", "4m 16d", "27d"])
    ck.eq("full form", F.format_ymd(0, 10, 0, "full"), "0y 10m 0d")
    ck.eq("under a minute", F.format_subday(30.4 / 86400), "30s")
    ck.eq("one hour exactly", F.format_subday(1 / 24), "1h 00m")
    ck.eq("zero length is not '0d'", F.format_duration(0.0, YEARS["sidereal"], E=0.0), "0s")
    ck.done()


def test_dur_snap_whole_numbers():
    """display §9.6.1: whole numbers snap under every year length; a period 1 s short of a unit is not rounded up."""
    ck = Checker("display §9.6.1 snapping, epsilon bounds")
    for yl, Y in list(YEARS.items()) + [("calendarYear", 365.2425)]:
        for n in range(1, 21):
            ck.eq("%s %dy" % (yl, n), F.format_duration(float(n), Y), "%dy 0m 0d" % n)
            # float noise of a year-offset difference (dashas §1.7): (-e*n + n) - (-e*n)
            e = 0.1 + 0.8 * (n / 21)
            L = (-(e * n) + n) - (-(e * n))
            ck.eq("%s %dy from offsets" % (yl, n), F.format_duration(L, Y), "%dy 0m 0d" % n)
        for months in range(1, 12):
            L = months / 12
            ck.eq("%s %dm" % (yl, months), F.format_duration(L, Y), "%dm 0d" % months)
        one_sec_short = 1.0 - (1 / 86400) / Y
        ck.eq("%s 1 s short of a year is not rounded up" % yl, F.format_duration(one_sec_short, Y) != "1y 0m 0d",
              True)
        r = F.ymd_from_years(one_sec_short, Y)
        ck.eq("%s 1 s short of a year is 0y 11m" % yl, (r["years"], r["months"]), (0, 11))
    ck.done()


# ---------------------------------------------------------------------------------------------------------------------
# §9.6.2 calendar differences
# ---------------------------------------------------------------------------------------------------------------------


def test_cal_vectors():
    ck = Checker("E14-CAL-01/02/03, E14-AGE-01")
    v = VEC["E14-CAL-01"]
    r = F.cal_diff(ymd(v["input"]["a"]), ymd(v["input"]["b"]))
    ck.eq("CAL-01", r, (v["expected"]["y"], v["expected"]["m"], v["expected"]["d"]))
    ck.eq("CAL-01 compact", F.format_ymd(*r), v["expected"]["compact"])
    v = VEC["E14-CAL-02"]
    for i, (a, b) in enumerate(v["input"]["pairs"]):
        r = F.cal_diff(ymd(a), ymd(b))
        ck.eq("CAL-02 %s..%s" % (a, b), list(r), v["expected"]["ymd"][i])
        ck.eq("CAL-02 compact %s..%s" % (a, b), F.format_ymd(*r), v["expected"]["compact"][i])
        iso = "P" + "".join("%d%s" % (x, u) for x, u in zip(r, "YMD") if x)
        ck.eq("CAL-02 ISO %s..%s" % (a, b), iso, v["published"]["iso"][i])
    v = VEC["E14-CAL-03"]
    a, k = v["input"]["plusMonths"]
    ck.eq("CAL-03 plusMonths", "%04d-%02d-%02d" % F.plus_months(ymd(a), k), v["expected"]["plusMonths"])
    a, k = v["input"]["plusYears"]
    ck.eq("CAL-03 plusYears", "%04d-%02d-%02d" % F.plus_years(ymd(a), k), v["expected"]["plusYears"])
    v = VEC["E14-AGE-01"]
    b = ymd(v["input"]["birth"])
    for i, dt in enumerate(v["input"]["dates"]):
        ck.eq("AGE-01 %s" % dt, list(F.calendar_age(b, ymd(dt))), v["expected"]["ymd"][i])
    # the documented deviation is the only one: java.time on 2025-02-28 gives P11M30D
    ck.eq("AGE-01 java.time on 2025-02-28", F.cal_diff(b, (2025, 2, 28)), (0, 11, 30))
    ck.done()


def test_cal_diff_against_python_dates():
    """calDiff invariants (independent of the vectors): plusMonths(a, total) + days lands on b; days in range."""
    ck = Checker("calDiff invariants (random dates)")
    rng = random.Random(14)
    for _ in range(4000):
        a = date.fromordinal(rng.randint(date(1800, 1, 1).toordinal(), date(2400, 12, 31).toordinal()))
        b = date.fromordinal(a.toordinal() + rng.randint(0, 50000))
        y, m, dd = F.cal_diff((a.year, a.month, a.day), (b.year, b.month, b.day))
        land = F.plus_months((a.year, a.month, a.day), 12 * y + m)
        ok = (0 <= m <= 11 and dd >= 0 and
              date(*land).toordinal() + dd == b.toordinal() and
              (dd < 31))
        ck.eq("calDiff %s..%s" % (a, b), ok, True)
        ck.eq("civilDays %s..%s" % (a, b), F.civil_days((a.year, a.month, a.day), (b.year, b.month, b.day)),
              b.toordinal() - a.toordinal())
    ck.done()


# ---------------------------------------------------------------------------------------------------------------------
# §9.6.3 countdowns
# ---------------------------------------------------------------------------------------------------------------------


def test_cd_01_countdowns():
    ck = Checker("E14-CD-01 countdown / time left")
    v = VEC["E14-CD-01"]
    zone = v["input"]["now"]["zone"]
    off = zi_off(zone)
    now = jd_local(v["input"]["now"]["local"].replace(" IST", ""), zone)
    for i, t in enumerate(v["input"]["targetsLocal"]):
        target = jd_local(t, zone)
        r = F.format_countdown(now, target, off)
        ck.eq("CD-01 text %s" % t, r["text"], v["expected"]["text"][i])
        ck.eq("CD-01 exact %s" % t, r["exact"], v["expected"]["exact"][i])
        ck.eq("CD-01 left %s" % t, F.format_left(now, target, off), v["expected"]["left"][i])
    for i, t in enumerate(v["input"]["yearsMonthsTargets"]):
        r = F.format_countdown(now, jd_local(t, zone), off, years_months=True)
        ck.eq("CD-01 yearsMonths %s" % t, r["text"], v["expected"]["yearsMonthsText"][i])
    le = v["input"]["leapEdge"]
    r = F.format_countdown(jd_local(le["now"], zone), jd_local(le["target"], zone), off, years_months=le["yearsMonths"])
    ck.eq("CD-01 leap edge", r["text"], v["expected"]["leapEdgeText"])
    # past instants with yearsMonths, and the c = 0 'ago' clock
    ck.eq("yearsMonths ago", F.format_countdown(now, jd_local("2025-10-01 09:00", zone), off, True)["text"],
          "1y 2m ago")
    ck.eq("now itself", F.format_countdown(now, now, off)["text"], "<1m ago")
    ck.eq("left at end", F.format_left(now, now, off), None)
    # §9.6.3 (SCOPE ruling 12): under 24 h of elapsed time the clock form, across midnight too; from 23:30 IST, 00:12
    # the next date is "in 42m" (time left "42m"), 23:42 the same date "in 12m"; 23:59 the date before "23h 31m ago";
    # 00:00 the same date "23h 30m ago"; exactly 24 h either way "in 1 d" / "1 d ago" (time left "1d").
    late = jd_local("2026-12-07 23:30", zone)
    ck.eq("next date, 42 min", F.format_countdown(late, jd_local("2026-12-08 00:12", zone), off)["text"], "in 42m")
    ck.eq("next date, 42 min, left", F.format_left(late, jd_local("2026-12-08 00:12", zone), off), "42m")
    ck.eq("next date, 24 h", F.format_countdown(late, jd_local("2026-12-08 23:30", zone), off)["text"], "in 1 d")
    ck.eq("next date, 24 h, left", F.format_left(late, jd_local("2026-12-08 23:30", zone), off), "1d")
    ck.eq("next date, 1 s short of 24 h", F.format_countdown(late, jd_local("2026-12-08 23:29:59", zone), off)["text"],
          "in 23h 59m")
    ck.eq("date before, 24 h", F.format_countdown(late, jd_local("2026-12-06 23:30", zone), off)["text"], "1 d ago")
    ck.eq("same date, 12 min", F.format_countdown(late, jd_local("2026-12-07 23:42", zone), off)["text"], "in 12m")
    ck.eq("same date, 12 min, left", F.format_left(late, jd_local("2026-12-07 23:42", zone), off), "12m")
    ck.eq("date before, 23 h 31 min", F.format_countdown(late, jd_local("2026-12-06 23:59", zone), off)["text"],
          "23h 31m ago")
    ck.eq("same date 00:00", F.format_countdown(late, jd_local("2026-12-07 00:00", zone), off)["text"], "23h 30m ago")
    ck.done()


def test_cd_civil_days_on_the_chart_clock():
    """SCOPE ruling 12: from 24 h on the civil days are counted on the chart's clock, here Belfast's birthplace clock
    (SCOPE rulings 9, 11), not on its IANA zone Europe/London. Both clocks are written by hand from zdump -v (this
    machine, 2026-12-08), not looked up: Europe/Dublin DMT gmtoff=-1521 from 1880-08-02T00:25:21Z, IST gmtoff=2079 from
    1916-05-21T02:25:21Z until 1916-10-01T02:25:20Z, then Europe/London; Europe/London BST gmtoff=3600 from
    1916-05-21T02:00:00Z until 1916-10-01T01:59:59Z, GMT 0 from 02:00:00Z, BST again from 1917-04-08T02:00:00Z until
    1917-09-17T01:59:59Z.

    now 1916-09-30T23:10Z, target 1916-10-01T23:20Z, 24 h 10 min apart (S = 87 000 s). On the clock: now on IST,
    23:44:39 on 30 Sep; target on GMT, 23:20 on 1 Oct; c = 1: "in 1 d", time left calDiff(30 Sep, 1 Oct) = "1d". On
    Europe/London: now on BST, 00:10 on 1 Oct; target 23:20 on 1 Oct; c = 0: the clock form "in 24h 10m", "24h 10m"."""
    ck = Checker("SCOPE ruling 12: civil days on the chart's clock")
    ms = d.ms_of_utc_iso
    london = {"initialOffsetMs": 0, "transitions": [[ms("1916-05-21T02:00:00.000Z"), 3600000],
                                                    [ms("1916-10-01T02:00:00.000Z"), 0],
                                                    [ms("1917-04-08T02:00:00.000Z"), 3600000],
                                                    [ms("1917-09-17T02:00:00.000Z"), 0]]}
    belfast = d.zone_offset_fn({"kind": "clock", "segments": [
        {"fromUtcMs": None, "kind": "fixed", "offsetMinutes": 4 * -5.92541},
        {"fromUtcMs": ms("1880-08-02T00:23:42.099Z"), "kind": "fixed", "offsetMinutes": -1521 / 60},
        {"fromUtcMs": ms("1916-05-21T02:25:21.000Z"), "kind": "fixed", "offsetMinutes": 2079 / 60},
        dict(london, fromUtcMs=ms("1916-10-01T02:25:21.000Z"), kind="zone", zone="Europe/London")]})
    zone = d.zone_offset_fn(dict(london, kind="iana", zone="Europe/London"))

    def jd(iso):
        return ms(iso) / 86400000 + 2440587.5
    now, target = jd("1916-09-30T23:10:00.000Z"), jd("1916-10-01T23:20:00.000Z")
    def walls(off):
        return [F.format_wall(F.wall_parts(now, off)), F.format_wall(F.wall_parts(target, off))]
    ck.eq("clock: now and target", walls(belfast), ["1916-09-30 23:44:39", "1916-10-01 23:20:00"])
    ck.eq("zone: now and target", walls(zone), ["1916-10-01 00:10:00", "1916-10-01 23:20:00"])
    ck.eq("clock: countdown", F.format_countdown(now, target, belfast),
          {"text": "in 1 d", "exact": "1d 0h 10m 00s from now"})
    ck.eq("clock: time left", F.format_left(now, target, belfast), "1d")
    ck.eq("zone: countdown", F.format_countdown(now, target, zone),
          {"text": "in 24h 10m", "exact": "1d 0h 10m 00s from now"})
    ck.eq("zone: time left", F.format_left(now, target, zone), "24h 10m")
    ck.eq("backwards", [F.format_countdown(target, now, off)["text"] for off in (belfast, zone)],
          ["1 d ago", "24h 10m ago"])
    ck.done()


# ---------------------------------------------------------------------------------------------------------------------
# §9.6.0 wall time, §9.6.4 decimals
# ---------------------------------------------------------------------------------------------------------------------


def test_wall_01():
    ck = Checker("E14-WALL-01 wall time from the nearest ms")
    v = VEC["E14-WALL-01"]
    for i, c in enumerate(v["input"]["cases"]):
        off = zi_off(c["zone"]) if c["zone"] != "UTC" else (lambda u: 0)
        got = F.format_wall(F.wall_parts(c["jdUt"], off))
        ck.eq("WALL-01 %s" % c["jdUt"], got, v["expected"]["wall"][i])
        # the old floor rule (floor at the ms) shows the published 'oldFloorRule' value
        ms_old = int(math.floor((c["jdUt"] - 2440587.5) * 86400000))
        w = ms_old + off(ms_old)
        day = w // 86400000
        rem = w - day * 86400000
        old = "%04d-%02d-%02d %02d:%02d:%02d" % (d.civil(day) + (rem // 3600000, (rem // 60000) % 60,
                                                                  (rem // 1000) % 60))
        exp_old = v["expected"]["oldFloorRule"][i]
        ck.eq("WALL-01 old rule %s" % c["jdUt"], old if len(exp_old) > 8 else old[-8:], exp_old)
    # every whole second of a random sample round-trips (the 48.9 % failure of the floor rule is gone)
    rng = random.Random(7)
    for _ in range(20000):
        ms = rng.randint(-5364662400, 13569465600) * 1000  # 1800 .. 2400, whole seconds
        jd = ms / 86400000 + 2440587.5
        ck.eq("round trip %d" % ms, F.instant_ms(jd), ms)
    ck.done()


def test_days_01():
    ck = Checker("E14-DAYS-01 formatDays, percent")
    v = VEC["E14-DAYS-01"]
    for i, expr in enumerate(v["input"]["days"]):
        ck.eq("DAYS-01 %s" % expr, F.format_days(arith(expr)), v["expected"]["days"][i])
    for i, (f, k) in enumerate(v["input"]["fractions"]):
        ck.eq("DAYS-01 %s k=%d" % (f, k), F.format_percent(f, k), v["expected"]["percent"][i])
    # without the 1e-9 the float product 28.999999999999996 would print 28 % (display §9.6.4)
    ck.eq("29 % product is below 29", 100 * 0.29 < 29, True)
    ck.eq("elapsedFraction clamp", [F.elapsed_fraction(5, 0, 10), F.elapsed_fraction(-1, 0, 10),
                                    F.elapsed_fraction(11, 0, 10), F.elapsed_fraction(3, 3, 3)], [0.5, 0.0, 1.0, None])
    ck.eq("rounding would print 137.99", round(arith(v["input"]["days"][1]), 2), 137.99)
    ck.done()
