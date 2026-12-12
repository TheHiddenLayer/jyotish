"""E14 rule vectors for the dasha oracle (oracle/py/dashas.py, chara.py, dashas_ext.py).

docs/spec/dashas.md §1.2 (suryaSiddhanta), §1.2.2 (calendarYear), §1.2.3 (chara.yearLength), §1.8 (seed
sensitivity), §2.5 (dasha_at), §5.8, and the plan E14 property tests.  Expected values come from
test/fixtures/external/E14.json (published / derived sources) and from rules re-derived here, never from the
TypeScript code.  zoneinfo (system tzdata) only turns the fixtures' local times into instants, supplies offset
histories as case inputs, and gives an independent PEP 495 reading of the anniversary wall time.

    python -I -m pytest oracle/tests/test_dashas_e14.py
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
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import _vec
from _vec import Checker

import swisseph as swe

import chara as ch
import dasha_format as F
import dashas as d
import dashas_ext as dx

FIXTURE = os.path.join(_vec.ROOT, "test", "fixtures", "external", "E14.json")
with open(FIXTURE, encoding="utf-8") as _f:
    FX = json.load(_f)
VEC = {v["id"]: v for v in FX["vectors"]}

SIGNS = ch.SIGNS
EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
MS = 86400000
ONE_MS = 1 / 86400000
LINEAR = ["sidereal", "julian", "gregorian", "tropical", "savana"]
ALL_YL = ["sidereal", "julian", "gregorian", "tropical", "savana", "suryaSiddhanta", "calendarYear",
          "trueSolarSidereal", "custom"]


# ---------------------------------------------------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------------------------------------------------


def zi_off(zone):
    """offMs(u) from the system tzdata (callable form of the calendar zone)."""
    z = ZoneInfo(zone)

    def off(u):
        return int((EPOCH + timedelta(milliseconds=u)).astimezone(z).utcoffset() / timedelta(milliseconds=1))
    return off


def zi_history(zone, y_from, y_to):
    """The zone's offset history as the case input of dashas §1.2.2: {kind, zone, initialOffsetMs, transitions}."""
    off = zi_off(zone)
    u = int((datetime(y_from, 1, 1, tzinfo=timezone.utc) - EPOCH) / timedelta(milliseconds=1))
    end = int((datetime(y_to, 1, 1, tzinfo=timezone.utc) - EPOCH) / timedelta(milliseconds=1))
    step = 3 * 3600000
    o_init = off(u)
    trans = []
    cur = o_init
    while u < end:
        nxt = u + step
        o = off(nxt)
        if o != cur:
            lo, hi = u, nxt  # off(lo) == cur, off(hi) != cur: first ms with the new offset
            while hi - lo > 1:
                mid = (lo + hi) // 2
                if off(mid) == cur:
                    lo = mid
                else:
                    hi = mid
            trans.append([hi, off(hi)])
            cur = off(hi)
        u = nxt
    return {"kind": "iana", "zone": zone, "initialOffsetMs": o_init, "transitions": trans}


def fixed(minutes):
    return {"kind": "fixed", "offsetMinutes": minutes}


def jd_of_ms(ms):
    return ms / 86400000 + 2440587.5


def ms_of_iso(s):
    """'YYYY-MM-DDTHH:MM:SSZ' -> UTC ms."""
    dt = datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    return int((dt - EPOCH) / timedelta(milliseconds=1))


def local(jd, zone):
    """Wall parts of an instant in a calendar zone (dasha_format §9.6.0 rule)."""
    return F.wall_parts(jd, d.zone_offset_fn(zone))


def ldate(jd, zone):
    return "%04d-%02d-%02d" % local(jd, zone)[:3]


def lhm(jd, zone, seconds=False):
    return F.format_wall(local(jd, zone), seconds)


_SE = {"Su": swe.SUN, "Mo": swe.MOON, "Ma": swe.MARS, "Me": swe.MERCURY, "Ju": swe.JUPITER, "Ve": swe.VENUS,
       "Sa": swe.SATURN, "Ra": swe.MEAN_NODE}


def chart_pl(jd, lat, lon):
    return ch.placements({"jd_ut": jd, "lat": lat, "lon": lon})


# ---------------------------------------------------------------------------------------------------------------------
# civil calendar
# ---------------------------------------------------------------------------------------------------------------------


def test_civil_calendar():
    ck = Checker("dashas §1.2.2 dayIndex / civil / leap")
    base = date(1970, 1, 1).toordinal()
    rng = random.Random(1)
    for _ in range(20000):
        o = rng.randint(date(1, 1, 1).toordinal(), date(9999, 12, 31).toordinal())
        dt = date.fromordinal(o)
        ck.eq("dayIndex %s" % dt, d.day_index(dt.year, dt.month, dt.day), o - base)
        ck.eq("civil %s" % dt, d.civil(o - base), (dt.year, dt.month, dt.day))
    for y in range(-1200, 3000, 7):  # proleptic, including years <= 0
        for (m, dd) in ((1, 1), (2, 28), (3, 1), (12, 31)):
            ck.eq("round trip %d-%d-%d" % (y, m, dd), d.civil(d.day_index(y, m, dd)), (y, m, dd))
    ck.eq("leap", [d.is_leap(y) for y in (1900, 2000, 2004, 2100, 2400, 2023)],
          [False, True, True, False, True, False])
    ck.done()


# ---------------------------------------------------------------------------------------------------------------------
# E14-CY-01 .. 03 (published AIFAS dates), E14-YL-02
# ---------------------------------------------------------------------------------------------------------------------


def _chara_cases(cy_settings):
    """The two settings routes of 'dasha.yearLength or chara.yearLength'."""
    a = dict(cy_settings, **{"dasha.yearLength": "calendarYear"})
    b = dict(cy_settings, **{"dasha.yearLength": "sidereal", "chara.yearLength": "calendarYear"})
    return [("dasha.yearLength", a), ("chara.yearLength", b)]


def test_cy_01_aifas_example3():
    ck = Checker("E14-CY-01 AIFAS Example 3 (Chara, calendarYear)")
    v = VEC["E14-CY-01"]
    b = v["input"]["birth"]
    jd = b["jdUt"]
    ck.eq("jdUt = 1942-10-11T09:30Z", jd, jd_of_ms(ms_of_iso(b["utc"])))
    pl = chart_pl(jd, b["place"]["lat"], b["place"]["lon"])
    exp = v["expected"]
    zones = [("fixed +05:30", fixed(330), "15:00"), ("Asia/Kolkata", zi_history("Asia/Kolkata", 1930, 2050), "16:00")]
    for zname, zone, wall in zones:
        for route, st in _chara_cases({"chara.variant": "knrao", "chara.ketuInSeedReverses": True,
                                       "calendarZone": zone}):
            t = ch.chara_dasha(jd, pl, st)
            tag = "%s / %s" % (zname, route)
            c1 = t.periods[:12]
            ck.eq(tag + " yearLength", (t.year_length, t.year_days), ("calendarYear", 365.2425))
            ck.eq(tag + " MD order", [SIGNS[p["key"]] for p in c1], exp["mdOrder"])
            ck.eq(tag + " MD years", [p["years"] for p in c1], exp["mdYears"])
            ck.eq(tag + " MD start local dates", [ldate(p["start_jd"], zone) for p in c1], exp["mdStartLocalDates"])
            ck.eq(tag + " cycle-1 end", ldate(c1[-1]["end_jd"], zone), exp["cycle1EndLocalDate"])
            ck.eq(tag + " wall time kept", sorted(set(lhm(p["start_jd"], zone)[11:] for p in c1)), [wall])
            ck.eq(tag + " first MD starts at birth", c1[0]["start_jd"], jd)
            # published rows "11 10 1951 Capricorn (8)" ...: date, sign and years together
            rows = v["published"]["rows"][:12]
            got = ["%d %d %d %s (%d)" % (local(p["start_jd"], zone)[2], local(p["start_jd"], zone)[1],
                                         local(p["start_jd"], zone)[0], ch_full(p["key"]), p["years"]) for p in c1]
            ck.eq(tag + " published rows", [r.replace(" DC", "") for r in rows], got)
        if zname == "Asia/Kolkata":  # IST +05:30 after 1945: 16:00 IST = 10:30 UT
            t = ch.chara_dasha(jd, pl, {"chara.ketuInSeedReverses": True, "dasha.yearLength": "calendarYear",
                                        "calendarZone": zone})
            ck.eq("Kolkata post-1945 MDs at 10:30 UT", sorted(set(lhm(p["start_jd"], fixed(0))[11:]
                                                                  for p in t.periods[1:12])), ["10:30"])
    ck.done()


_FULL = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn",
         "Aquarius", "Pisces"]


def ch_full(s):
    return _FULL[s]


def test_cy_02_lata_and_yl_02():
    ck = Checker("E14-CY-02 Lata Mangeshkar; E14-YL-02 chara.yearLength")
    v = VEC["E14-CY-02"]
    b = v["input"]["birth"]
    jd = b["jdUt"]
    ck.eq("jdUt", jd, jd_of_ms(ms_of_iso(b["utc"])))
    pl = chart_pl(jd, b["place"]["lat"], b["place"]["lon"])
    exp = v["expected"]
    n = len(exp["mdOrder"])
    for zname, zone in (("fixed +05:30", fixed(330)), ("Asia/Kolkata", zi_history("Asia/Kolkata", 1920, 2060))):
        for route, st in _chara_cases({"chara.variant": "knrao", "calendarZone": zone}):
            t = ch.chara_dasha(jd, pl, st)
            tag = "%s / %s" % (zname, route)
            c1 = t.periods[:n]
            ck.eq(tag + " MD order", [SIGNS[p["key"]] for p in c1], exp["mdOrder"])
            ck.eq(tag + " MD years", [p["years"] for p in c1], exp["mdYears"])
            ck.eq(tag + " MD end local dates", [ldate(p["end_jd"], zone) for p in c1], exp["mdEndLocalDates"])
            ck.eq(tag + " 22:44:59 on every date", sorted(set(lhm(p["end_jd"], zone, True)[11:] for p in c1)),
                  ["22:44:59"])
    # E14-YL-02: dasha.yearLength sidereal + chara.yearLength calendarYear
    st = {"dasha.yearLength": "sidereal", "chara.yearLength": "calendarYear", "calendarZone": fixed(330)}
    t = ch.chara_dasha(jd, pl, st)
    ck.eq("YL-02 chara effective", (t.year_length, t.year_days), ("calendarYear", 365.2425))
    ck.eq("YL-02 chara dates", [ldate(p["end_jd"], fixed(330)) for p in t.periods[:n]], exp["mdEndLocalDates"])
    for system in ("vimshottari", "yogini", "ashtottari"):
        a = d.nakshatra_dasha(system, jd, st, 22.72, 75.86)
        b0 = d.nakshatra_dasha(system, jd, None, 22.72, 75.86)
        ck.eq("YL-02 %s yearLength" % system, (a.year_length, a.year_days), ("sidereal", 365.256363004))
        ck.eq("YL-02 %s identical to defaults" % system, a.expand(3).periods, b0.expand(3).periods)
    ck.done()


def test_cy_03_aifas_example1_chicago():
    ck = Checker("E14-CY-03 AIFAS Example 1 (Chicago, CST/CDT)")
    v = VEC["E14-CY-03"]
    b = v["input"]["birth"]
    jd = b["jdUt"]
    ck.eq("jdUt", jd, jd_of_ms(ms_of_iso(b["utc"])))
    for label, zone in (("callable", zi_off("America/Chicago")),
                        ("history", zi_history("America/Chicago", 1940, 2020))):
        m = d.CalendarYears(jd, zone)
        for i, Y in enumerate(v["input"]["yearOffsets"]):
            t = m.instant(Y)
            ck.eq("%s Y=%d date" % (label, Y), ldate(t, zone), v["expected"]["localDates"][i])
            ck.eq("%s Y=%d 20:00" % (label, Y), lhm(t, zone)[11:], "20:00")
            cdt = local(t, zone)[0] in (1956, 1963, 1976, 1995, 2007)
            ck.eq("%s Y=%d UT hour (CDT %s)" % (label, Y, cdt), lhm(t, fixed(0))[11:], "01:00" if cdt else "02:00")
    ck.done()


# ---------------------------------------------------------------------------------------------------------------------
# E14-CY-04 .. 09 (derived instants)
# ---------------------------------------------------------------------------------------------------------------------


def test_cy_04_09_instants():
    ck = Checker("E14-CY-04..10 calendarYear instants")
    ny = zi_history("America/New_York", 2010, 2025)
    v = VEC["E14-CY-04"]
    m = d.CalendarYears(v["input"]["birth"]["jdUt"], ny)
    ck.eq("CY-04 birth wall 02:30", lhm(v["input"]["birth"]["jdUt"], ny), "2015-03-13 02:30")
    for i, Y in enumerate(v["input"]["yearOffsets"]):
        t = m.instant(Y)
        ck.eq("CY-04 gap Y=%s" % Y, F.instant_ms(t), ms_of_iso(v["expected"]["instantsUtc"][i]))
        ck.eq("CY-04 03:30 EDT", lhm(t, ny), "2016-03-13 03:30")
    v = VEC["E14-CY-05"]
    for ci, case in enumerate(v["input"]["cases"]):
        m = d.CalendarYears(case["jdUt"], ny)
        for i, Y in enumerate(case["yearOffsets"]):
            ck.eq("CY-05 case %d Y=%s" % (ci, Y), F.instant_ms(m.instant(Y)),
                  ms_of_iso(v["expected"]["cases"][ci]["instantsUtc"][i]))
    v = VEC["E14-CY-06"]
    m = d.CalendarYears(v["input"]["birth"]["jdUt"], v["input"]["calendarZone"])
    for i, Y in enumerate(v["input"]["yearOffsets"]):
        ck.eq("CY-06 Y=%s bit-identical" % Y, m.instant(Y), v["expected"]["jdUt"][i])
        ck.eq("CY-06 Y=%s utc" % Y, F.instant_ms(m.instant(Y)), ms_of_iso(v["expected"]["instantsUtc"][i]))
    v = VEC["E14-CY-07"]
    kol = zi_history("Asia/Kolkata", 1995, 2010)
    m = d.CalendarYears(v["input"]["birth"]["jdUt"], kol)
    for i, Y in enumerate(v["input"]["yearOffsets"]):
        ck.eq("CY-07 Y=%s" % Y, lhm(m.instant(Y), kol), v["expected"]["local"][i])
    v = VEC["E14-CY-08"]
    kol = zi_history("Asia/Kolkata", 1975, 1990)
    for ci, case in enumerate(v["input"]["cases"]):
        m = d.CalendarYears(case["jdUt"], kol)
        ck.eq("CY-08 case %d birth echo" % ci, lhm(case["jdUt"], kol, True), case["birth"].replace(" IST", ""))
        ck.eq("CY-08 case %d" % ci, lhm(m.instant(case["yearOffsets"][0]), kol, True), v["expected"]["local"][ci])
    # §1.2.2 "UT1 and UTC": the birth wall date comes from Z.birthUtcMs when present.  1981-03-01 00:00:00 IST =
    # 1981-02-28T18:30:00Z; a UT1 JD 0.33 s earlier (UT1 - UTC = -0.33 s) reads 1981-02-28 23:59:59.67 IST.
    u_birth = ms_of_iso("1981-02-28T18:30:00Z")
    jd_ut1 = (u_birth - 330) / 86400000 + 2440587.5
    m_utc = d.CalendarYears(jd_ut1, dict(kol, birthUtcMs=u_birth))
    m_ut1 = d.CalendarYears(jd_ut1, kol)
    # §1.2.2 B: A(n != 0) is based on the birth's UTC millisecond, so it reads (as UTC) exactly 00:00:00.000 IST.
    ck.eq("UT1/UTC: A(0) = jdBirthUt exactly", m_utc.A(0), jd_ut1)
    ck.eq("UT1/UTC: A(3) = B + 1096 exactly, B = epoch + birthUtcMs / MS", m_utc.A(3), jd_of_ms(u_birth) + 1096)
    ck.eq("UT1/UTC: A(3) displays 1984-03-01 00:00:00.000", local(m_utc.A(3), kol), (1984, 3, 1, 0, 0, 0, 0))
    ck.eq("UT1/UTC: A(-2) displays 1979-03-01 00:00:00.000", local(m_utc.A(-2), kol), (1979, 3, 1, 0, 0, 0, 0))
    ck.eq("UT1/UTC: without it the UT1 date is 28 Feb (1095 d)", m_ut1.A(3) - m_ut1.A(0), 1095.0)
    for off_ms, ok in ((2000, True), (-2000, True), (2001, False), (-2001, False)):
        try:
            d.CalendarYears(jd_ut1, dict(kol, birthUtcMs=d.CalendarYears(jd_ut1, kol).u0 + off_ms))
            got = True
        except ValueError:
            got = False
        ck.eq("birthUtcMs %+d ms from jdBirthUt accepted" % off_ms, got, ok)
    v = VEC["E14-CY-10"]
    kol = zi_history("Asia/Kolkata", 1970, 2140)
    for ci, case in enumerate(v["input"]["cases"]):
        ck.eq("CY-10 case %d utc ms" % ci, ms_of_iso(case["utc"]), case["birthUtcMs"])
        ck.eq("CY-10 case %d premise: UT1 != UTC" % ci, F.instant_ms(case["jdUt"]) != case["birthUtcMs"], True)
        m = d.CalendarYears(case["jdUt"], dict(kol, birthUtcMs=case["birthUtcMs"]))
        got = ["%04d-%02d-%02d %02d:%02d:%02d.%03d" % local(m.instant(Y), kol) for Y in case["yearOffsets"]]
        ck.eq("CY-10 case %d wall times" % ci, got, v["expected"]["local"][ci])
    v = VEC["E14-CY-09"]
    jd = v["input"]["birth"]["jdUt"]
    z = v["input"]["calendarZone"]
    m = d.CalendarYears(jd, z)
    ck.eq("CY-09 birth echo", lhm(jd, z), "1890-06-15 23:30")
    ck.eq("CY-09 Y=10 bit-exact", m.instant(10), jd + 3652)
    ck.eq("CY-09 Y=10.5 bit-exact", m.instant(10.5), (jd + 3652) + 0.5 * 365)
    ck.eq("CY-09 local", [lhm(m.instant(Y), z) for Y in (10, 10.5)], ["1900-06-15 23:30", "1900-12-15 11:30"])
    ck.done()


def _iso_of_ms(ms):
    """Integer UTC ms -> 'YYYY-MM-DDTHH:MM:SS.mmmZ' (Date.prototype.toISOString for years 0001-9999)."""
    t = EPOCH + timedelta(milliseconds=ms)
    return t.strftime("%Y-%m-%dT%H:%M:%S.") + "%03dZ" % (t.microsecond // 1000)


def test_cy_10_lmt_entered_wall_time():
    """E14-CY-10 lmtCases (dashas §1.2.2 birthUtcMs, E14 fix round 2): an LMT offset (4 x longitude) is not a whole
    number of milliseconds, so the time resolution's utcIso cuts wall - offset; chart_calendar_zone takes the birth ms
    from the entered wall time, and every anniversary reads (display §9.6.0) as the entered time to the millisecond."""
    from fractions import Fraction
    ck = Checker("E14-CY-10 LMT births: anniversaries at the entered wall time (dashas §1.2.2 birthUtcMs)")
    v = VEC["E14-CY-10"]
    missed = {"early": 0, "late": 0}
    for ci, case in enumerate(v["input"]["lmtCases"]):
        dt, place = case["dateTime"], case["place"]
        off = 4 * place["lon"]  # astro-core §4.4: local mean time is 4 minutes per degree east
        ck.eq("CY-10 lmt %d premise: offset = 4 x lon" % ci, abs(off - case["offsetMinutes"]) < 1e-9, True)
        x = Fraction(off) * 60000  # the offset in ms, exactly as the float carries it
        ck.eq("CY-10 lmt %d premise: a fractional ms offset" % ci, x.denominator != 1, True)
        W = int((datetime(dt["year"], dt["month"], dt["day"], dt["hour"], dt["minute"], dt["second"],
                          tzinfo=timezone.utc) - EPOCH) / timedelta(milliseconds=1))
        utc = W - x  # the exact UTC instant of the entered wall time, ms
        cut = {"truncated": int(utc), "floor": math.floor(utc), "rounded": math.floor(utc + Fraction(1, 2))}
        whole = math.floor(x + Fraction(1, 2))  # the offset in whole ms (half up)
        t = EPOCH + timedelta(microseconds=float(utc) * 1000)
        jd_ut = swe.utc_to_jd(t.year, t.month, t.day, t.hour, t.minute,
                              t.second + t.microsecond / 1e6, swe.GREG_CAL)[1]
        inp = {"timeMode": case["timeMode"], "place": {"tz": place["tz"]}, "dateTime": dt}
        zones = set()
        for how, ms in cut.items():
            z = d.chart_calendar_zone(inp, {"offsetMinutes": off, "offsetSource": "lmt", "utcIso": _iso_of_ms(ms)})
            zones.add(json.dumps(z, sort_keys=True))
            ck.eq("CY-10 lmt %d %s: birthUtcMs reads as the entered wall time" % (ci, how),
                  z["birthUtcMs"] + whole, W)
        ck.eq("CY-10 lmt %d: one zone whatever the cut of utcIso" % ci, len(zones), 1)
        z = json.loads(zones.pop())
        ck.eq("CY-10 lmt %d: fixed zone" % ci, (z["kind"], z["offsetMinutes"]), ("fixed", off))
        m = d.CalendarYears(jd_ut, z)
        got = ["%04d-%02d-%02d %02d:%02d:%02d.%03d" % local(m.instant(Y), z) for Y in case["yearOffsets"]]
        ck.eq("CY-10 lmt %d wall times" % ci, got, v["expected"]["lmtLocal"][ci])
        # The defect the vector guards against: anchored to the millisecond of the truncated utcIso (Date), the
        # anniversaries read 1 ms early after 1970 and 1 ms late before (the 1981 case on 28/29 Feb at 23:59:59.999).
        old = d.CalendarYears(jd_ut, dict(z, birthUtcMs=cut["truncated"]))
        delta = local(old.A(1), z)[6] - local(m.A(1), z)[6]  # millisecond fields; the new one is 000
        if delta == 999:
            missed["early"] += 1
        elif delta == 1:
            missed["late"] += 1
    ck.eq("CY-10 lmt: the cases miss in both directions without the entered anchor", missed, {"early": 2, "late": 1})
    # guards and the cases without an entered clock time
    case = v["input"]["lmtCases"][1]
    inp = {"timeMode": "lmt", "place": {"tz": "Asia/Kolkata"}, "dateTime": case["dateTime"]}
    base = {"offsetMinutes": 4 * case["place"]["lon"], "offsetSource": "lmt"}
    entered = ms_of_iso("1990-06-15T10:19:00Z") + 723  # 15:00 LMT - 16859277 ms
    for frac, want in ((721, 721), (722, 723), (723, 723), (724, 723), (725, 725)):
        # within 1 ms: the entered birth ms; further: dateTime is not the resolved wall time, the utcIso ms
        iso = "1990-06-15T10:19:00.%03dZ" % frac
        ck.eq("utcIso %s with the entered 15:00 LMT" % iso,
              d.chart_calendar_zone(inp, dict(base, utcIso=iso))["birthUtcMs"] - entered, want - 723)
    try:
        d.chart_calendar_zone(inp, dict(base, utcIso="not a date"))
        got = "no error"
    except ValueError:
        got = "ValueError"
    ck.eq("unreadable utcIso", got, "ValueError")
    far = dict(base, utcIso="1990-06-15T03:00:00.250Z")
    for label, extra in (("ishtakala", {"timeMode": "ishtakala"}), ("unknown time", {"timeKnown": False})):
        ck.eq("%s keeps the utcIso ms" % label, d.chart_calendar_zone(dict(inp, **extra), far)["birthUtcMs"],
              ms_of_iso("1990-06-15T03:00:00Z") + 250)
    kol = {"timeMode": "zone", "place": {"tz": "Asia/Kolkata"}, "dateTime": case["dateTime"]}
    ck.eq("IANA zone source: iana Z, birthUtcMs = the whole-second birth ms",
          d.chart_calendar_zone(kol, {"offsetMinutes": 330, "offsetSource": "iana", "utcIso": "1990-06-15T09:30:00.000Z"}),
          {"kind": "iana", "zone": "Asia/Kolkata", "birthUtcMs": ms_of_iso("1990-06-15T09:30:00Z")})
    ck.eq("drift: the pinned fixed offset",
          d.chart_calendar_zone(kol, {"offsetMinutes": 330, "offsetSource": "iana", "unpinned": {"drift": True},
                                      "utcIso": "1990-06-15T09:30:00.000Z"})["kind"], "fixed")
    ck.done()


def test_cy_11_entry_modes_war_time():
    """E14-CY-11 (dashas §1.2.2, §8 item 22): AIFAS Example 3 entered as 15:00 at fixed +05:30 and as 16:00 in
    Asia/Kolkata (war time +06:30 until 1945-10-15): each keeps its own wall time, so the two are one instant while war
    time lasts and one hour apart after."""
    ck = Checker("E14-CY-11 entry modes across a standard-offset change")
    v = VEC["E14-CY-11"]
    b = v["input"]["birth"]
    jd = b["jdUt"]
    ck.eq("jdUt = 1942-10-11T09:30Z", jd, jd_of_ms(ms_of_iso(b["utc"])))
    ns = v["input"]["yearOffsets"]
    models = []
    for i, e in enumerate(v["input"]["entries"]):
        z = e["calendarZone"]
        zone = zi_history(z["zone"], 1930, 1980) if z["kind"] == "iana" else z
        ck.eq("entered wall %s" % e["label"], lhm(jd, zone, True)[11:], e["wall"])
        m = d.CalendarYears(jd, zone)
        models.append(m)
        ck.eq("utc %s" % e["label"], [_iso_of_ms(F.instant_ms(m.A(n))) for n in ns], v["expected"]["utc"][i])
        ck.eq("wall kept %s" % e["label"], sorted(set(lhm(m.A(n), zone, True)[11:] for n in ns)), [e["wall"]])
    ck.eq("one instant in war time, 1 h apart after",
          [F.instant_ms(models[1].A(n)) - F.instant_ms(models[0].A(n)) for n in ns],
          [0 if n <= 3 else 3600000 for n in ns])
    ck.done()


def test_zone_01_drifted_pin():
    """E14-ZONE-01 (dashas §1.2.2 "Calendar zone Z"): a pinned resolution whose offset today's rules contradict
    (unpinned.drift) gives the fixed offset; without the pin (offset from the zone's rules, no drift) the IANA zone.
    The time resolutions are the vector's (astro-core ZR-4); zoneinfo confirms the rules' offset differs."""
    ck = Checker("E14-ZONE-01 calendar zone under a drifted pin")
    v = VEC["E14-ZONE-01"]
    exp = v["expected"]
    for i, c in enumerate(v["input"]["cases"]):
        inp, tm = c["input"], c["time"]
        u = ms_of_iso(tm["utcIso"].replace(".000Z", "Z"))
        ck.eq("rules offset %s" % c["label"], zi_off(inp["place"]["tz"])(u), c["rulesOffsetMinutes"] * 60000)
        z = d.chart_calendar_zone(inp, tm)
        ck.eq("pinned Z %s" % c["label"], {k: z[k] for k in ("kind", "offsetMinutes")}, exp["pinnedZone"][i])
        ck.eq("pinned Z birthUtcMs %s" % c["label"], z["birthUtcMs"], u)
        m = d.CalendarYears(d.JD_UNIX_EPOCH + u / d.MS_PER_DAY, z)
        ck.eq("pinned anniversary 1 %s" % c["label"], _iso_of_ms(F.instant_ms(m.A(1))), exp["pinnedAnniversary1Utc"][i])
        plain = {"offsetMinutes": c["rulesOffsetMinutes"], "offsetSource": "iana", "utcIso": None}
        zp = d.chart_calendar_zone(inp, plain)
        ck.eq("unpinned Z %s" % c["label"], zp, exp["unpinnedZone"][i])
        no_drift = dict(tm, unpinned={"drift": False})
        ck.eq("pin without drift keeps the zone %s" % c["label"], d.chart_calendar_zone(inp, no_drift)["kind"], "iana")
    ck.done()



def test_birth_01_periods_at_birth():
    """E14-BIRTH-01 (dashas §1.2.2 A(0) = jdBirthUt, §1.1 / §5.6 first child at the parent's start; display §9.6.0,
    §9.6.2, §9.6.5 item 6): exactly Chara MD 1, its AD 1 and that AD's PD 1 start at the birth's UT1 JD, under the
    default year length and under calendarYear. For these post-1971 local-midnight births UT1 - UTC < 0, so the JD read
    as UTC is 23:59:59 on the previous date, and a row age taken from that date has calDiff(a, b) with a > b.
    Offsets from zoneinfo (zone births) or 4 x longitude (LMT), UT1 from pyswisseph utc_to_jd; never from the TS code."""
    ck = Checker("E14-BIRTH-01 periods that start at the birth")
    v = VEC["E14-BIRTH-01"]
    exp = v["expected"]
    for patch in v["input"]["settings"]:
        cp = patch["dasha"]["chara"]
        for i, c in enumerate(v["input"]["cases"]):
            inp, dt, place = c["input"], c["input"]["dateTime"], c["input"]["place"]
            label = "%s, chara.yearLength %s" % (c["label"], cp.get("yearLength", "inherit"))
            wall = datetime(dt["year"], dt["month"], dt["day"], dt["hour"], dt["minute"], dt["second"])
            if inp["timeMode"] == "lmt":
                off, src = 4 * place["lon"], "lmt"  # astro-core §4.4: 4 minutes per degree east
            else:
                off, src = wall.replace(tzinfo=ZoneInfo(place["tz"])).utcoffset() / timedelta(minutes=1), "iana"
            ck.eq("%s: offset" % label, abs(off - c["offsetMinutes"]) < 1e-9, True)
            u = d.ms_of_utc_iso(exp["birthUtc"][i])
            exact = (wall.replace(tzinfo=timezone.utc) - EPOCH) / timedelta(milliseconds=1) - 60000 * off
            ck.eq("%s: birth UTC = entered wall - offset (1 ms)" % label, abs(exact - u) <= 1, True)
            t = EPOCH + timedelta(milliseconds=u)
            jd = swe.utc_to_jd(t.year, t.month, t.day, t.hour, t.minute, t.second + t.microsecond / 1e6, swe.GREG_CAL)[1]
            dut = (jd - jd_of_ms(u)) * MS
            ck.eq("%s: UT1 - UTC (1 ms)" % label, abs(dut - c["ut1MinusUtcMs"]) < 1, True)
            ck.eq("%s: UT1 - UTC in (-1 s, 0)" % label, -1000 < c["ut1MinusUtcMs"] < 0, True)
            st = {"chara.levels": 3}
            if "yearLength" in cp:
                st["chara.yearLength"] = cp["yearLength"]
                z = d.chart_calendar_zone(inp, {"offsetMinutes": off, "offsetSource": src, "utcIso": exp["birthUtc"][i]})
                if z["kind"] == "iana":
                    z = dict(zi_history(z["zone"], dt["year"] - 1, dt["year"] + 125), birthUtcMs=z["birthUtcMs"])
                st["calendarZone"] = z
            tree = ch.chara_dasha(jd, chart_pl(jd, place["lat"], place["lon"]), st, levels=3).expand(3)
            nodes = []

            def walk(n):
                nodes.append(n)
                for k in n.get("sub", []):
                    walk(k)
            for md in tree.periods:
                walk(md)
            at = [n for n in nodes if n["start_jd"] == jd]
            md1 = tree.periods[0]
            ck.eq("%s: levels at the birth" % label, [n["level"] for n in at], [1, 2, 3])
            ck.eq("%s: MD 1, its AD 1, that AD's PD 1" % label,
                  [a is b for a, b in zip(at, [md1, md1["sub"][0], md1["sub"][0]["sub"][0]])], [True, True, True])
            ck.eq("%s: every other period starts later" % label,
                  all(n["start_jd"] > jd for n in nodes if not any(n is a for a in at)), True)
            o = d.js_round(60000 * off)
            parts = F.wall_parts(jd, zi_off(place["tz"]) if src == "iana" else (lambda _u, o=o: o))
            ck.eq("%s: read as UTC" % label, "%04d-%02d-%02d %02d:%02d:%02d" % parts[:6], exp["readAsUtc"][i])
            entered = (dt["year"], dt["month"], dt["day"])
            ck.eq("%s: entered date" % label, "%04d-%02d-%02d" % entered, exp["enteredDate"][i])
            ck.eq("%s: the date read is before the birth date (calDiff a > b)" % label,
                  d.day_index(*parts[:3]) < d.day_index(*entered), True)
            ck.eq("%s: age from the entered date" % label,
                  F.format_ymd(*F.calendar_age(entered, entered), form="full"), exp["ageFromEnteredDate"])
    ck.done()


def test_calendar_year_pep495_property():
    """PF E14 tests: Chara MD starts equal the birth wall time on each anniversary (29 Feb, midnight, DST zones,
    a date-line skip), against an independent PEP 495 / java.time reading through zoneinfo."""
    ck = Checker("PF E14 Chara anniversaries (random births, 9 zones)")
    rng = random.Random(1402)
    zones = ["Asia/Kolkata", "America/New_York", "Europe/London", "Australia/Lord_Howe", "America/Sao_Paulo",
             "Pacific/Apia", "Asia/Kathmandu", "America/St_Johns", "Europe/Moscow"]
    for zname in zones:
        zi = ZoneInfo(zname)
        hist = zi_history(zname, 1895, 2161)
        births = []
        for _ in range(14):
            births.append(datetime(rng.randint(1900, 2030), rng.randint(1, 12), rng.randint(1, 28),
                                   rng.randint(0, 23), rng.choice([0, 15, 30, 45]), rng.randint(0, 59)))
        births += [datetime(2000, 2, 29, 10, 0, 0), datetime(1981, 3, 1, 0, 0, 0), datetime(1981, 2, 28, 23, 59, 59),
                   datetime(2010, 12, 30, 12, 0, 0), datetime(2015, 3, 13, 2, 30, 0), datetime(1996, 3, 31, 1, 30, 0),
                   datetime(2015, 11, 1, 1, 30, 0), datetime(1999, 10, 31, 1, 30, 0)]
        for wall in births:
            for fold in (0, 1):
                aware = wall.replace(tzinfo=zi, fold=fold)
                o0 = aware.utcoffset()
                back = (aware.astimezone(timezone.utc)).astimezone(zi)
                if back.replace(tzinfo=None) != wall:
                    continue  # the entered wall time does not exist (gap): not a valid birth
                if fold == 1 and wall.replace(tzinfo=zi, fold=0).utcoffset() == o0:
                    continue  # no overlap: fold 1 is the same instant
                ms = int((aware - EPOCH) / timedelta(milliseconds=1))
                jd = jd_of_ms(ms)
                pl = {g: rng.uniform(0, 360) for g in ch.GRAHAS + ["As"]}
                t = ch.chara_dasha(jd, pl, {"dasha.yearLength": "calendarYear", "calendarZone": hist})
                for p in t.periods:
                    n = p["start_y"]
                    y = wall.year + n
                    dd = wall.day
                    if wall.month == 2 and wall.day == 29 and not d.is_leap(y):
                        dd = 28
                    target = wall.replace(year=y, day=dd)
                    # java.time ZonedDateTime.plusYears: overlap keeps the birth offset if valid, else the earlier
                    # offset (fold 0); a gap moves forward by the gap (PEP 495 fold 0 = the pre-transition offset)
                    a0 = target.replace(tzinfo=zi, fold=0)
                    a1 = target.replace(tzinfo=zi, fold=1)
                    exists = a0.astimezone(timezone.utc).astimezone(zi).replace(tzinfo=None) == target
                    overlap = exists and a0.utcoffset() != a1.utcoffset()
                    exp = a1 if (overlap and a1.utcoffset() == o0) else a0
                    exp_ms = int((exp - EPOCH) / timedelta(milliseconds=1))
                    ck.eq("%s %s f%d n=%d" % (zname, wall, fold, n), F.instant_ms(p["start_jd"]), exp_ms)
                # children tile their MD and are monotone
                for p in t.expand(2).periods:
                    if p["start_jd"] != p["end_jd"]:
                        sub = p["sub"]
                        ok = (sub[0]["start_jd"] == p["start_jd"] and sub[-1]["end_jd"] == p["end_jd"] and
                              all(a["end_jd"] == c["start_jd"] and a["start_jd"] < a["end_jd"]
                                  for a, c in zip(sub, sub[1:])))
                        ck.eq("%s %s tiling" % (zname, wall), ok, True)
    ck.done()


def test_calendar_history_equals_callable():
    ck = Checker("calendar zone: offset history == callable")
    rng = random.Random(3)
    for zname in ("America/Chicago", "Europe/Berlin", "Asia/Kolkata", "Australia/Sydney"):
        hist = zi_history(zname, 1850, 2235)  # the span needed: births 1900-2101, anniversaries n = -22 .. 121
        cal = zi_off(zname)
        for _ in range(25):
            jd = rng.uniform(2415020.5, 2488434.5)
            a, b = d.CalendarYears(jd, hist), d.CalendarYears(jd, cal)
            for n in range(-22, 122, 3):
                ck.eq("%s %.6f n=%d" % (zname, jd, n), a.A(n), b.A(n))
            ck.eq("A(0) exact", a.instant(-0.0), jd)
    ck.done()


# ---------------------------------------------------------------------------------------------------------------------
# E14-YL-01 / YL-03
# ---------------------------------------------------------------------------------------------------------------------


def test_yl_01_surya_siddhanta():
    ck = Checker("E14-YL-01 suryaSiddhanta")
    v = VEC["E14-YL-01"]
    yd = d.year_days("suryaSiddhanta")
    ck.eq("yearDays", yd, v["expected"]["yearDays"])
    ck.eq("exact ratio", yd, 1577917828 / 4320000)
    s = (yd - 365) * 86400
    hms = "365 d %d h %d m %.2f s" % (s // 3600, (s % 3600) // 60, s % 60)
    ck.eq("hms", hms, v["expected"]["hms"])
    ck.eq("vs sidereal over 120 y", "%+.4f d" % ((yd - d.year_days("sidereal")) * 120),
          v["expected"]["vsSiderealOver120y"])
    # SSB comparative table: 365 d 15 nadi 31 vinadi 31.4 pala (dashas §1.2): ghati / pala split of the fraction
    frac = yd - 365
    gh = math.floor(frac * 60)
    vi = math.floor((frac * 60 - gh) * 60)
    pa = ((frac * 60 - gh) * 60 - vi) * 60
    ck.eq("15 nadi 31 vinadi 31.4 pala", (gh, vi, round(pa, 1)), (15, 31, 31.4))
    # a tree uses it linearly
    t = d.nakshatra_dasha("vimshottari", 2451545.0, {"dasha.yearLength": "suryaSiddhanta"})
    p = t.periods[1]
    ck.close("MD 2 length", p["end_jd"] - p["start_jd"], d.VIM_YEARS[p["key"]] * yd, 1e-8)
    ck.done()


def test_yl_03_gregorian_drift():
    ck = Checker("E14-YL-03 linear minus calendar anniversary")
    v = VEC["E14-YL-03"]
    yds = v["input"]["yearDays"]

    def cal_days(y0, m0, d0, N):
        y = y0 + N
        dd = 28 if (m0 == 2 and d0 == 29 and not d.is_leap(y)) else d0
        return d.day_index(y, m0, dd) - d.day_index(y0, m0, d0)

    # the anniversary distance depends only on the birth year and on whether the date is before 29 Feb, on it, or
    # after it, so three dates per year reproduce the daily sweep exactly (checked on a daily sub-sweep below)
    ext = {k: [math.inf, None, -math.inf, None] for k in yds}
    for y0 in range(1800, 2401):
        reps = [(1, 1), (3, 1)] + ([(2, 29)] if d.is_leap(y0) else [])
        for (m0, d0) in reps:
            for N in range(1, 121):
                c = cal_days(y0, m0, d0, N)
                for k, yd in yds.items():
                    x = N * yd - c
                    e = ext[k]
                    if x < e[0]:
                        e[0], e[1] = x, (y0, m0, d0, N)
                    if x > e[2]:
                        e[2], e[3] = x, (y0, m0, d0, N)
    g = v["expected"]["gregorian"]
    ck.close("gregorian min", ext["gregorian"][0], g["minLinearMinusCalendarDays"], 1e-9)
    ck.close("gregorian max", ext["gregorian"][2], g["max"], 1e-9)
    ck.close("min at 1903-03-01 N117", 117 * yds["gregorian"] - cal_days(1903, 3, 1, 117),
             g["minLinearMinusCalendarDays"], 1e-9)
    ck.close("max at 2096-02-29 N107", 107 * yds["gregorian"] - cal_days(2096, 2, 29, 107), g["max"], 1e-9)
    for k in ("sidereal", "julian", "tropical"):
        ck.close("%s min (4 dp)" % k, ext[k][0], v["expected"][k][0], 5e-5)
        ck.close("%s max (4 dp)" % k, ext[k][2], v["expected"][k][1], 5e-5)
    # daily sub-sweep 1896..1905 agrees with the three-date reduction
    for o in range(date(1896, 1, 1).toordinal(), date(1906, 1, 1).toordinal()):
        dt = date.fromordinal(o)
        rep = (2, 29) if (dt.month, dt.day) == (2, 29) else ((1, 1) if dt.month <= 2 else (3, 1))
        for N in (1, 4, 53, 96, 117, 120):
            ck.eq("reduction %s N%d" % (dt, N), cal_days(dt.year, dt.month, dt.day, N),
                  cal_days(dt.year, rep[0], rep[1], N))
    pe = v["expected"]["planExample"]
    c = cal_days(1980, 1, 13, 53)
    ck.eq("plan example calendar days", c, pe["calendarDays"])
    ck.close("plan example gregorian days", 53 * yds["gregorian"], pe["gregorianDays"], 1e-9)
    ck.close("plan example deficit", c - 53 * yds["gregorian"], pe["deficitDays"], 1e-9)
    # consequence: a birth before 03:32:24 local prints 2033-01-11 (fixed zone; date of birth + N * 365.2425 d)
    for hms, exp in (("03:32:23", "2033-01-11"), ("03:32:25", "2033-01-12")):
        h, mi, s = (int(x) for x in hms.split(":"))
        ms = (d.day_index(1980, 1, 13) * 86400 + h * 3600 + mi * 60 + s) * 1000
        bjd = jd_of_ms(ms)  # the gregorian boundary is linear arithmetic only
        ck.eq("birth %s -> %s" % (hms, exp), ldate(bjd + 53 * yds["gregorian"], fixed(0)), exp)
    ck.done()


# ---------------------------------------------------------------------------------------------------------------------
# §1.8 seed sensitivity
# ---------------------------------------------------------------------------------------------------------------------


def test_sens_01_pvr_formula():
    ck = Checker("E14-SENS-01 PVR (n x m)/4")
    v = VEC["E14-SENS-01"]
    for i, c in enumerate(v["input"]["cases"]):
        dpm = d.days_per_minute(1, 1, c["n"], 360)
        ck.close("n=%d daysPerMinute" % c["n"], dpm, v["expected"]["daysPerMinute"][i], 1e-12)
        ck.close("n=%d shift for m=%d" % (c["n"], c["m"]), dpm * c["m"], v["expected"]["shiftDaysForM"][i], 1e-12)
        ck.eq("n=%d within PVR tolerance" % c["n"], abs(dpm - (-c["n"] / 4)) <= 1 / 1440 + 1e-12, True)
    ck.done()


def _find_jd(pred, start, step=0.37, limit=4000):
    t = start
    for _ in range(limit):
        if pred(t):
            return t
        t += step
    raise RuntimeError("no instant found")


def _sens_charts():
    """Charts for the finite-difference test: random ones plus one in each Abhijit part of the Saturn group."""
    rng = random.Random(1408)
    charts = [(rng.uniform(2415020.5, 2488434.5), rng.uniform(-50, 60), rng.uniform(-180, 180)) for _ in range(4)]
    t = 2451545.0
    for j in range(4):
        lo, hi = d.ABHIJIT_B[j], d.ABHIJIT_B[j + 1]
        mid = (lo + hi) / 2
        t = _find_jd(lambda x: abs(d.signed_diff(d.moon_longitude(x), mid)) < 0.15 * (hi - lo), t + 1.0)
        charts.append((t, 28.6, 77.2))
    return charts


def _seed_index(system, st, jd, lat, lon):
    s = d.nakshatra_seed(system, jd, d.settings_with(st), lat, lon)
    part = None
    if system == "ashtottari":
        lam = s["lam"]
        if st.get("ashtottari.nakshatraScheme") == "bphs28Abhijit" and d.ASH_GROUP[s["nak"]][0] == "Sa":
            part = d.abhijit_part(d.norm(lam))
        return (d.ASH_GROUP[s["nak"]][0], part if part is not None else -1, s["nak"] if s["method"] == "time" else -1)
    return (s["nak"],)


def test_seed_sensitivity_finite_difference():
    """dashas §1.8 test: (E(+60 s) - E(-60 s)) / 2 within 2 % of daysPerMinute, three systems x both methods x Moon /
    Lagna seed x every year length.

    SPEC ISSUE (reported): with the Lagna seed under trueSolarSidereal the boundary moves by 40-220 days per minute,
    and across +-60 s the Sun's speed at E changes enough that the +-60 s difference misses the derivative by up to
    3.5 % (measured 3.46 %, 1.47 %, 1.13 % on three of four random charts' worst cases), although it converges to it
    (0.18 % at +-10 s, < 0.001 % at +-1 s).  That one combination is checked at +-1 s; every other one at +-60 s."""
    ck = Checker("§1.8 finite difference (+-60 s, 2 %)")
    stats = {"checked": 0, "skipped": 0, "worst": 0.0}
    combos = []
    for yl in ALL_YL:
        for method in ("longitude", "time"):
            combos.append(("vimshottari", {"dasha.balanceMethod": method}))
            combos.append(("yogini", {"dasha.balanceMethod": method}))
            combos.append(("ashtottari", {"dasha.balanceMethod": method}))
            combos.append(("ashtottari", {"dasha.balanceMethod": method,
                                          "ashtottari.nakshatraScheme": "bphs28Abhijit"}))
        combos.append(("vimshottari", {"vimshottari.seed": "lagna"}))
        combos.append(("vimshottari", {"vimshottari.seed": "lagna", "vimshottari.startStar": 5}))
    basis_seen = set()
    for (jd, lat, lon) in _sens_charts():
        zone = fixed(330)
        for system, base in combos:
            for yl in ALL_YL:
                st = dict(base, **{"dasha.yearLength": yl, "calendarZone": zone, "dasha.customYearDays": 365.0})
                dt = (1 if (base.get("vimshottari.seed") == "lagna" and yl == "trueSolarSidereal") else 60) / 86400
                idx = [_seed_index(system, st, jd + k * dt, lat, lon) for k in (-1, 0, 1)]
                same_day = len(set(local(jd + k * dt, zone)[:3] for k in (-1, 0, 1))) == 1
                if len(set(idx)) != 1 or (yl == "calendarYear" and not same_day):
                    stats["skipped"] += 1
                    continue
                t0 = d.nakshatra_dasha(system, jd, st, lat, lon)
                s = t0.info["seed_sensitivity"]
                tp = d.nakshatra_dasha(system, jd + dt, st, lat, lon)
                tm = d.nakshatra_dasha(system, jd - dt, st, lat, lon)
                fd = (tp.info["first_md"]["end_jd"] - tm.info["first_md"]["end_jd"]) / 2 * ((60 / 86400) / dt)
                rel = abs(fd - s["daysPerMinute"]) / abs(s["daysPerMinute"])
                stats["checked"] += 1
                stats["worst"] = max(stats["worst"], rel)
                basis_seen.add((s["basis"], s["method"], s["seed"]))
                ck.eq("%s %s %s jd %.4f rel %.4f" % (system, sorted(base.items()), yl, jd, rel), rel <= 0.02, True)
                ck.eq("measuredAt = first MD end", s["measuredAt"], t0.info["first_md"]["end_jd"])
                ck.eq("signed: later birth moves dates earlier", s["daysPerMinute"] < 0, True)
    ck.eq("every basis / method / seed exercised", sorted(basis_seen),
          sorted([("abhijitPart", "longitude", "moon"), ("abhijitPart", "time", "moon"),
                  ("ashtottariGroup", "longitude", "moon"), ("ashtottariGroup", "time", "moon"),
                  ("nakshatra", "longitude", "lagna"), ("nakshatra", "longitude", "moon"),
                  ("nakshatra", "time", "moon")]))
    print("    finite difference: %d checked, %d skipped, worst relative error %.5f"
          % (stats["checked"], stats["skipped"], stats["worst"]))
    ck.done()


def test_seed_sensitivity_fields():
    ck = Checker("§1.8 output fields and spans")
    jd = VEC["E14-CY-01"]["input"]["birth"]["jdUt"]  # Amitabh: Moon in Swati (Ashtottari Mars group, c = 4)
    t = d.nakshatra_dasha("vimshottari", jd)
    s = t.info["seed_sensitivity"]
    lam, _lat, spd = d.sidereal_body(jd, swe.MOON)
    ck.eq("keys", sorted(s), sorted(["system", "daysPerMinute", "basis", "method", "seed", "spanDeg", "spanDays",
                                     "seedSpeedDegPerDay", "firstLordYears", "yearDaysEff", "measuredAt"]))
    ck.eq("vim", (s["system"], s["basis"], s["method"], s["seed"], s["spanDeg"], s["spanDays"], s["firstLordYears"],
                  s["yearDaysEff"]), ("vimshottari", "nakshatra", "longitude", "moon", 40 / 3, None, 18, 365.256363004))
    ck.eq("Moon speed from the SE call", s["seedSpeedDegPerDay"], spd)
    ck.close("formula", s["daysPerMinute"], (1 - spd / (40 / 3) * 18 * 365.256363004) / 1440, 1e-12)
    a = d.nakshatra_dasha("ashtottari", jd).info["seed_sensitivity"]
    ck.eq("ashtottari group span", (a["basis"], a["spanDeg"], a["firstLordYears"]), ("ashtottariGroup", 4 * 40 / 3, 8))
    tt = d.nakshatra_dasha("vimshottari", jd, {"dasha.balanceMethod": "time"}).info["seed_sensitivity"]
    _e, ing, egr = d.time_elapsed(jd, d.nakshatra_frac(lam)[0])
    ck.eq("time method span", (tt["method"], tt["spanDeg"], tt["spanDays"]), ("time", None, egr - ing))
    ck.eq("Moon speed still reported", tt["seedSpeedDegPerDay"], spd)
    cy = d.nakshatra_dasha("vimshottari", jd, {"dasha.yearLength": "calendarYear", "calendarZone": fixed(330)})
    sc = cy.info["seed_sensitivity"]
    k = math.ceil(cy.info["first_md"]["end_y"]) - 1
    ck.eq("calendarYear ydEff = A(k+1) - A(k)", sc["yearDaysEff"], cy.model.A(k + 1) - cy.model.A(k))
    ck.eq("calendarYear ydEff is a civil year", sc["yearDaysEff"] in (365.0, 366.0), True)
    pl = chart_pl(jd, 25.45, 81.85)
    ck.eq("chara: null", ch.chara_dasha(jd, pl).info["seed_sensitivity"], None)
    tr = d.nakshatra_dasha("vimshottari", jd, {"dasha.yearLength": "trueSolarSidereal"})
    ts = tr.info["seed_sensitivity"]
    sp_b, sp_e = d.sidereal_body(jd, swe.SUN)[2], d.sidereal_body(ts["measuredAt"], swe.SUN)[2]
    ck.eq("trueSolar ydEff = 360 / Sun speed at E", ts["yearDaysEff"], 360 / sp_e)
    ck.eq("trueSolar ydEff within the Sun's speed range", 353 < ts["yearDaysEff"] < 366, True)
    ck.close("trueSolar formula with a = speed(birth) / speed(E)", ts["daysPerMinute"],
             (sp_b / sp_e - spd / (40 / 3) * 18 * (360 / sp_e)) / 1440, 1e-12)
    ck.done()


# ---------------------------------------------------------------------------------------------------------------------
# §2.5 dasha_at
# ---------------------------------------------------------------------------------------------------------------------


def test_at_01_06_published():
    ck = Checker("E14-AT-01..06 published running periods")
    four = ["sidereal", "julian", "gregorian", "savana"]

    def chain(jd, at, st):
        t = d.nakshatra_dasha("vimshottari", jd, st)
        r = d.dasha_at(t, at, depth=2)
        return t, [p["key"] for p in r["chain"]], r

    v = VEC["E14-AT-01"]
    for yl in four:
        _t, c, r = chain(v["input"]["birth"]["jdUt"], v["input"]["at"]["jdUt"], {"dasha.yearLength": yl})
        ck.eq("AT-01 %s" % yl, c, v["expected"]["chain"])
        ck.eq("AT-01 %s status" % yl, (r["status"], r["depth"], r["side"]), ("running", 2, "right"))
    v = VEC["E14-AT-02"]
    t = d.nakshatra_dasha("vimshottari", v["input"]["birth"]["jdUt"],
                          {"vimshottari.startStar": 5, "dasha.yearLength": "savana"})
    ck.eq("AT-02 first dasa", t.info["seed"]["first"], v["expected"]["firstDasaLord"])
    md = d.dasha_at(t, 2450249.5, depth=1)["chain"][0]
    ck.eq("AT-02 MD", md["key"], v["expected"]["md"])
    ck.eq("AT-02 start month (IST)", ldate(md["start_jd"], fixed(330))[:7], v["expected"]["startMonth"])
    ck.eq("AT-02 end month (IST)", ldate(md["end_jd"], fixed(330))[:7], v["expected"]["endMonth"][:7])
    t2 = d.nakshatra_dasha("vimshottari", v["input"]["birth"]["jdUt"], {"vimshottari.startStar": 5})
    ck.eq("AT-02 sidereal does not give Feb 1987", ldate(d.dasha_at(t2, 2450249.5, 1)["chain"][0]["start_jd"],
                                                         fixed(330))[:7] != "1987-02", True)
    for vid in ("E14-AT-03", "E14-AT-06"):
        v = VEC[vid]
        for yl in four:
            _t, c, _r = chain(v["input"]["birth"]["jdUt"], v["input"]["at"]["jdUt"], {"dasha.yearLength": yl})
            ck.eq("%s %s" % (vid, yl), c, v["expected"]["chain"])
    v = VEC["E14-AT-04"]
    for yl in four:
        t, c, _r = chain(v["input"]["birth"]["jdUt"], v["input"]["at"]["jdUt"],
                         {"dasha.yearLength": yl, "vimshottari.startStar": 4})
        ck.eq("AT-04 %s first" % yl, t.info["seed"]["first"], v["expected"]["firstDasaLord"])
        ck.eq("AT-04 %s" % yl, c, v["expected"]["chain"])
    v = VEC["E14-AT-05"]
    jd, at = v["input"]["birth"]["jdUt"], v["input"]["at"]["jdUt"]
    _t, c, _r = chain(jd, at, {"dasha.yearLength": "savana"})
    ck.eq("AT-05 Moon star savana", c, v["expected"]["cases"][0]["chain"])
    for yl in four:
        t, c, _r = chain(jd, at, {"dasha.yearLength": yl, "vimshottari.startStar": 8})
        ck.eq("AT-05 8th star %s first" % yl, t.info["seed"]["first"], v["expected"]["cases"][1]["firstDasaLord"])
        ck.eq("AT-05 8th star %s" % yl, c, v["expected"]["cases"][1]["chain"])
    ck.done()


def _boundaries(tree, depth):
    out = set()

    def rec(nodes, lv):
        for p in nodes:
            out.add(p["start_jd"])
            out.add(p["end_jd"])
            if lv < depth:
                rec(tree.children(p), lv + 1)
    rec(tree.periods, 1)
    return sorted(out)


def test_at_07_boundary_semantics():
    ck = Checker("E14-AT-07 dasha_at boundary semantics, INV-032")
    jd50 = 2451662.909722222  # V-13 Ex50
    t = d.nakshatra_dasha("vimshottari", jd50)
    mds = t.periods
    for a, b in zip(mds, mds[1:]):
        bd = a["end_jd"]
        ck.eq("right at b", d.dasha_at(t, bd, 1)["chain"][0]["key"], b["key"])
        ck.eq("right at b is the MD starting at b", d.dasha_at(t, bd, 1)["chain"][0]["start_jd"], bd)
        left = d.dasha_at(t, bd, 1, "left")["chain"][0]
        ck.eq("left at b", (left["key"], left["end_jd"]), (a["key"], bd))
        ck.eq("b - 1 ms distinct", bd - ONE_MS < bd, True)
        ck.eq("b - 1 ms = left", d.dasha_at(t, bd - ONE_MS, 1)["chain"][0]["start_jd"], left["start_jd"])
    rng = random.Random(32)
    trees = [t, d.nakshatra_dasha("yogini", jd50), d.nakshatra_dasha("ashtottari", jd50),
             d.nakshatra_dasha("vimshottari", jd50, {"dasha.yearLength": "calendarYear", "calendarZone":
                                                     fixed(-240)}),
             ch.chara_dasha(jd50, chart_pl(jd50, 40.7, -74.0))]
    for tr in trees:
        # §2.5: tree.maxLevels is the configured level count (tr.levels; Chara's default chara.levels = 2)
        dd = min(3, tr.levels)
        bset = _boundaries(tr, dd)
        lo, hi = tr.periods[0]["start_jd"], tr.periods[-1]["end_jd"]
        for _ in range(150):
            x = rng.uniform(lo, hi)
            r = d.dasha_at(tr, x)
            ck.eq("%s INV-032 default depth" % tr.system, (r["status"], len(r["chain"])), ("running", dd))
            ck.eq("%s nested" % tr.system, all(p["start_jd"] <= x < p["end_jd"] for p in r["chain"]), True)
            nxt = min(b for b in bset if b > x)
            prv = max(b for b in bset if b < x)
            ck.eq("%s next change" % tr.system, d.next_change(tr, x), nxt)
            ck.eq("%s previous change" % tr.system, d.previous_change(tr, x), prv)
        b = rng.choice([p["start_jd"] for p in tr.periods[1:]])
        ck.eq("%s previous change at a boundary" % tr.system, d.previous_change(tr, b), max(v for v in bset if v < b))
        ck.eq("%s before" % tr.system, (d.dasha_at(tr, lo - 1)["status"], d.dasha_at(tr, lo - 1)["chain"]),
              ("beforeTimeline", []))
        ck.eq("%s left at first start" % tr.system, d.dasha_at(tr, lo, side="left")["status"], "beforeTimeline")
        ck.eq("%s right at last end" % tr.system, d.dasha_at(tr, hi)["status"], "afterTimeline")
        ck.eq("%s left at last end" % tr.system, d.dasha_at(tr, hi, side="left")["chain"][0]["end_jd"], hi)
        ck.eq("%s default depth" % tr.system, d.dasha_at(tr, (lo + hi) / 2)["depth"], min(3, tr.levels))
        ck.eq("%s depth clamp to the configured levels" % tr.system, d.dasha_at(tr, (lo + hi) / 2, 99)["depth"],
              tr.levels)
        ck.eq("%s chain has no children" % tr.system, any("sub" in p for p in d.dasha_at(tr, (lo + hi) / 2)["chain"]),
              False)
    # lazy children are bit-identical to eager ones (dashas §2.4)
    for tr in trees:
        lazy = [p for p in d.dasha_at(tr, tr.periods[2]["start_jd"] + 100.0, tr.levels)["chain"]]
        tr.expand(tr.levels if tr.system != "vimshottari" else 4)
        eager = d.dasha_at(tr, tr.periods[2]["start_jd"] + 100.0, tr.levels)["chain"]
        ck.eq("%s lazy == eager" % tr.system, lazy, eager)
    # zero-length Chara MDs are never returned (C-03: cycle-2 Virgo has 0 years in the Amitabh chart)
    jd = VEC["E14-CY-01"]["input"]["birth"]["jdUt"]
    # cycle 2 stops at Gemini (age 128) under maxAgeYears 120, so the whole 144-year span is generated here
    ct = ch.chara_dasha(jd, chart_pl(jd, 25.45, 81.85), {"dasha.maxAgeYears": 144})
    zero = [p for p in ct.periods if p["start_jd"] == p["end_jd"]]
    ck.eq("C-03 zero-length cycle-2 Virgo", [(SIGNS[p["key"]], p["cycle"]) for p in zero], [("Vi", 2)])
    z = zero[0]["start_jd"]
    for side in ("right", "left"):
        for depth in (1, 2, 3):
            r = d.dasha_at(ct, z, depth, side)
            ck.eq("zero-length never returned %s %d" % (side, depth),
                  any(p["start_jd"] == p["end_jd"] for p in r["chain"]), False)
            ck.eq("chain complete %s %d" % (side, depth), len(r["chain"]), min(depth, ct.levels))
    ck.eq("right of the zero MD = Li cycle 2", SIGNS[d.dasha_at(ct, z, 1)["chain"][0]["key"]], "Li")
    ck.eq("left of the zero MD = Le cycle 2", SIGNS[d.dasha_at(ct, z, 1, "left")["chain"][0]["key"]], "Le")
    empty = d.Tree("vimshottari", d.LinearYears("sidereal", 365.256363004), [], d._vim_rule, 6, 5)
    ck.eq("noTimeline", d.dasha_at(empty, 2451545.0)["status"], "noTimeline")
    # §2.5 depth clamp follows the configured levels, not the system's largest depth (vimshottari.levels = 2 of 6)
    t2 = d.nakshatra_dasha("vimshottari", jd50, {"vimshottari.levels": 2})
    mid = t2.periods[3]["start_jd"] + 10.0
    ck.eq("levels 2: depth 6 clamps to 2", (d.dasha_at(t2, mid, 6)["depth"], len(d.dasha_at(t2, mid, 6)["chain"])), (2, 2))
    ck.eq("levels 2: default depth 2", d.dasha_at(t2, mid)["depth"], 2)
    ck.eq("levels 2: next change at depth 2", d.next_change(t2, mid, 6), d.dasha_at(t2, mid, 2)["chain"][-1]["end_jd"])
    # §2.5 [IMPL]: t finite, depth an integer before clamping
    for bad_t, bad_depth in ((float("nan"), None), (float("inf"), None), (mid, 2.5), (mid, True)):
        try:
            d.dasha_at(t2, bad_t, bad_depth)
            ck.eq("invalid input rejected %r %r" % (bad_t, bad_depth), "accepted", "ValueError")
        except ValueError:
            ck.eq("invalid input rejected %r %r" % (bad_t, bad_depth), "ValueError", "ValueError")
    ck.done()


# ---------------------------------------------------------------------------------------------------------------------
# calendarYear / trueSolar trees: year offsets, durations, R1
# ---------------------------------------------------------------------------------------------------------------------


def test_nonlinear_trees_and_durations():
    ck = Checker("non-linear trees: year offsets, nominal durations")
    rng = random.Random(77)
    for _ in range(6):
        jd = rng.uniform(2415020.5, 2488434.5)
        zone = fixed(rng.choice([0, 330, -300, 345, 570]))
        for yl in ALL_YL:
            st = {"dasha.yearLength": yl, "calendarZone": zone, "dasha.customYearDays": 365.0}
            trees = [d.nakshatra_dasha(s, jd, st, 10.0, 20.0, levels=3) for s in ("vimshottari", "yogini",
                                                                                   "ashtottari")]
            trees.append(ch.chara_dasha(jd, chart_pl(jd, 10.0, 20.0), dict(st, **{"chara.levels": 3})))
            for tr in trees:
                tr.expand(3)
                Y = tr.year_days
                for p in tr.periods:
                    yrs = p["end_y"] - p["start_y"]
                    exp = round(yrs)
                    if exp > 0:  # every MD prints Ny 0m 0d under every year length (display §9.6.1)
                        ck.eq("%s %s MD" % (tr.system, yl), F.format_duration(yrs, Y), "%dy 0m 0d" % exp)
                    if tr.system == "vimshottari":
                        for c in p["sub"]:
                            pair = (p["key"], c["key"])
                            want = {("Mo", "Mo"): "10m 0d", ("Ra", "Ve"): "3y 0m 0d", ("Ra", "Mo"): "1y 6m 0d",
                                    ("Mo", "Ra"): "1y 6m 0d", ("Su", "Mo"): "6m 0d"}.get(pair)
                            if want:
                                ck.eq("%s %s %s/%s" % (tr.system, yl, pair[0], pair[1]),
                                      F.format_duration(c["end_y"] - c["start_y"], Y), want)
                    if not tr.model.linear:
                        ck.eq("%s %s MD JD = instant(Y)" % (tr.system, yl),
                              (p["start_jd"], p["end_jd"]), (tr.model.instant(p["start_y"]),
                                                             tr.model.instant(p["end_y"])))
                    if p["start_jd"] != p["end_jd"]:
                        sub = p["sub"]
                        ck.eq("%s %s tiling" % (tr.system, yl),
                              (sub[0]["start_jd"], sub[-1]["end_jd"], sub[0]["start_y"], sub[-1]["end_y"]),
                              (p["start_jd"], p["end_jd"], p["start_y"], p["end_y"]))
                        ck.eq("%s %s monotone" % (tr.system, yl),
                              all(a["end_jd"] == b["start_jd"] and a["start_jd"] < a["end_jd"]
                                  for a, b in zip(sub, sub[1:])), True)
                for a, b in zip(tr.periods, tr.periods[1:]):
                    ck.eq("%s %s MD chain" % (tr.system, yl), (a["end_jd"], a["end_y"]), (b["start_jd"], b["start_y"]))
                ck.eq("%s %s stop rule" % (tr.system, yl), tr.periods[-1]["end_y"] >= 120 > tr.periods[-2]["end_y"]
                      if tr.system != "chara" else tr.periods[-1]["end_y"] >= 120, True)
                if tr.system == "chara":
                    ck.eq("chara %s starts at birth" % yl, tr.periods[0]["start_jd"], jd)
    ck.done()


def test_true_solar_and_r1():
    ck = Checker("trueSolarSidereal returns, R1 range limit")
    jd = 2451545.0
    m = d.TrueSolarYears(jd)
    ck.eq("instant(0) = birth", m.instant(0), jd)
    for Y in (1, 7, 33, 120, -5):
        t = m.instant(Y)
        ck.close("Sun back at natal longitude Y=%d" % Y, d.sidereal_body(t, swe.SUN)[0], m.lam0, 1e-6, angle=True)
        ck.close("near the mean Y=%d" % Y, t, jd + Y * 365.256363004, 4.0)
    t = m.instant(0.5)
    ck.close("half year = 180 deg", d.signed_diff(d.sidereal_body(t, swe.SUN)[0], m.lam0 + 180), 0.0, 1e-6)
    late = d.JD_MAX_USABLE - 20 * 365.25
    tr = d.nakshatra_dasha("vimshottari", late, {"dasha.yearLength": "trueSolarSidereal"})
    om = tr.info["omitted"]
    ck.eq("R1 omits MDs after the range", (om["before"] == 0, om["after"] > 0), (True, True))
    ck.eq("R1 kept MDs are in range", all(p["end_jd"] + 10 <= d.JD_MAX_USABLE for p in tr.periods), True)
    ck.done()


# ---------------------------------------------------------------------------------------------------------------------
# dashas-ext variants (plan E14 "dashas-ext variant")
# ---------------------------------------------------------------------------------------------------------------------


def test_dump_variants():
    import dump
    ck = Checker("dashas-ext / vimshottari calc variants")
    jd = VEC["E14-CY-01"]["input"]["birth"]["jdUt"]
    base = {"id": "Amitabh", "jd_ut": jd, "lat": 25.45, "lon": 81.85, "alt": 0.0, "tz_offset_hours": 5.5,
            "delta_t": swe.deltat(jd)}
    externals = {k: dump._resolve(k) for k in ("vimshottari", "dashas-ext")}

    def pinned(fn):
        # dump_case fixes SE's ΔT to case["delta_t"] (swe.deltat, default tidal acceleration, ~2 ms from the
        # automatic SWIEPH value here); expectations are computed under the same pin.
        swe.set_delta_t_userdef(base["delta_t"])
        try:
            return fn()
        finally:
            swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)

    def run(calc=None, **extra):
        case = dict(base, **extra)
        if calc is not None:
            case["dump_settings"] = {"calc": calc}
        out = dump.dump_case(case, externals)
        return out.get("vimshottari"), out.get("dashas-ext")

    v0, x0 = run()
    ck.eq("VARIANTS", dx.VARIANTS["dashas-ext"], d.DUMP_LEAVES)
    ck.eq("VARIANTS vimshottari", d.VARIANTS["vimshottari"], d.DUMP_LEAVES)
    ck.eq("DUMP_LEAVES", d.DUMP_LEAVES, [
        "dasha.dasha.yearLength", "dasha.dasha.customYearDays", "dasha.dasha.balanceMethod", "dasha.dasha.maxAgeYears",
        "dasha.vimshottari.seed", "dasha.vimshottari.startStar", "dasha.yogini.subdivision",
        "dasha.ashtottari.nakshatraScheme", "dasha.ashtottari.antardashaStart", "dasha.chara.variant",
        "dasha.chara.secondCycle", "dasha.chara.ketuInSeedReverses", "dasha.chara.yearLength"])
    ck.eq("defaults unchanged by an explicit sidereal patch",
          run({"dasha": {"dasha": {"yearLength": "sidereal"}}}), (v0, x0))
    ck.eq("inherit patch is the default", run({"dasha": {"chara": {"yearLength": "inherit"}}})[1], x0)
    vc, xc = run({"dasha": {"dasha": {"yearLength": "calendarYear"}}})
    zone = fixed(330)
    ck.eq("calendarYear chara MDs on 11 Oct 15:00", sorted(set(lhm(p["start_jd"], zone)[5:] for p in xc["chara"])
                                                          - {"10-11 15:00"}), [])
    ck.eq("calendarYear vimshottari key", vc, pinned(lambda: [dict(p) for p in d.vimshottari_tree(
        jd, d.moon_longitude(jd), 2, year_length="calendarYear", calendar_zone=zone)]))
    ck.eq("calendarYear MDs differ from sidereal", vc[1]["start_jd"] != v0[1]["start_jd"], True)
    hist = zi_history("Asia/Kolkata", 1930, 2070)
    _vh, xh = run({"dasha": {"dasha": {"yearLength": "calendarYear"}}}, calendar_zone=hist)
    ck.eq("calendar_zone case input: 16:00 Kolkata wall time", sorted(set(lhm(p["start_jd"], hist)[11:]
                                                                          for p in xh["chara"])), ["16:00"])
    vcy, xcy = run({"dasha": {"chara": {"yearLength": "calendarYear"}}})
    ck.eq("chara.yearLength only: vimshottari key = default (computed, not null)", vcy, v0)
    ck.eq("chara.yearLength only: nakshatra dashas unchanged", (xcy["yogini"], xcy["ashtottari"],
                                                                xcy["vimshottari_chains"]),
          (x0["yogini"], x0["ashtottari"], x0["vimshottari_chains"]))
    ck.eq("chara.yearLength only: chara = calendarYear chara", xcy["chara"], xc["chara"])
    vk, xk = run({"dasha": {"chara": {"ketuInSeedReverses": True}}})
    ck.eq("ketuInSeedReverses: vimshottari key = default (computed, not null)", vk, v0)
    ck.eq("ketuInSeedReverses: AIFAS order", [SIGNS[p["sign"]] for p in xk["chara"][:12]],
          VEC["E14-CY-01"]["expected"]["mdOrder"])
    vs, xs = run({"dasha": {"dasha": {"yearLength": "suryaSiddhanta"}}})
    first = xs["yogini"][0]
    ck.close("suryaSiddhanta yogini MD length", first["end_jd"] - first["start_jd"],
             d.YOG_YEARS[first["yogini"]] * (1577917828 / 4320000), 1e-8)
    vcu, _x = run({"dasha": {"dasha": {"yearLength": "custom", "customYearDays": 365.0}}})
    ck.close("custom 365", vcu[1]["end_jd"] - vcu[1]["start_jd"], d.VIM_YEARS[vcu[1]["lord"]] * 365.0, 1e-8)
    # oracle/variants/dashas.json: every patch leaf is declared by both swept sections, and no patch nulls them
    with open(os.path.join(_vec.ROOT, "oracle", "variants", "dashas.json")) as f:
        vf = json.load(f)
    ck.eq("variant file sections", vf["sections"], ["dashas-ext", "vimshottari"])

    def leaves(o, pre=""):
        return [x for k, v in o.items() for x in (leaves(v, pre + k + ".") if isinstance(v, dict) else [pre + k])]
    for i, patch in enumerate(vf["patches"]):
        ck.eq("variant #%d leaves declared" % i, sorted(set(leaves(patch)) - set(dx.VARIANTS["dashas-ext"])
                                                        - set(d.VARIANTS["vimshottari"])), [])
        ck.eq("variant #%d not trueSolarSidereal (outside the gate, §1.2.1)" % i,
              "trueSolarSidereal" in json.dumps(patch), False)
        vp, xp = run(patch)
        ck.eq("variant #%d computed" % i, (vp is not None, xp is not None), (True, True))
    # the wider leaves (E14 reconciliation): each is computed and goes through the E14 tree API
    lat, lon = base["lat"], base["lon"]
    vt_, xt_ = run({"dasha": {"dasha": {"balanceMethod": "time"}}})
    ck.eq("balanceMethod time: vimshottari = E14 tree", vt_, pinned(lambda: [d._legacy(p) for p in d.nakshatra_dasha(
        "vimshottari", jd, {"dasha.balanceMethod": "time"}, lat, lon, levels=2).expand(2).periods]))
    ck.eq("balanceMethod time differs from longitude", vt_[0]["start_jd"] != v0[0]["start_jd"], True)
    vl, xl = run({"dasha": {"vimshottari": {"seed": "lagna", "startStar": 5}}})
    ck.eq("lagna seed, star 5: vimshottari", vl, pinned(lambda: [d._legacy(p) for p in d.nakshatra_dasha(
        "vimshottari", jd, {"vimshottari.seed": "lagna", "vimshottari.startStar": 5}, lat, lon, levels=2)
        .expand(2).periods]))
    ck.eq("lagna seed: yogini unchanged", xl["yogini"], x0["yogini"])
    _vb, xb = run({"dasha": {"chara": {"variant": "bphs"}}})
    ck.eq("bphs chara years (C-04)", {SIGNS[p["sign"]]: p["years"] for p in xb["chara"][:12]},
          {"Aq": 9, "Pi": 9, "Ar": 5, "Ta": 3, "Ge": 4, "Cn": 9, "Le": 11, "Vi": 12, "Li": 10, "Sc": 10,
           "Sg": 8, "Cp": 8})
    _va, xa = run({"dasha": {"dasha": {"maxAgeYears": 250}, "chara": {"secondCycle": "repeatSame"}}})
    ck.eq("maxAge 250 repeatSame: chara cycles 1..3 (97 + 97 = 194 < 250)", max(p["cycle"] for p in xa["chara"]), 3)
    ck.eq("maxAge 250: chain depth 5", [len(c["chain"]) for c in xa["vimshottari_chains"]], [5, 5, 5])
    vu, xu = run({"dasha": {"vimshottari": {"levels": 3}}})
    ck.eq("undeclared leaf -> null", (vu, xu), (None, None))
    _v, xbad = run({"dasha": {"dasha": {"yearLength": "lunar"}}})
    ck.eq("invalid value -> null", xbad, None)
    ck.done()
