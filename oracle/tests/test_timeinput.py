"""E4c oracle tests: iṣṭakāla input (docs/spec/astro-core.md §4.1.1, IK-1 … IK-9; external vectors
test/fixtures/external/E4c.json).

Run with pytest:
    python -I -m pytest oracle/tests/test_timeinput.py

Expected values come only from the fixture's "expected" / "alsoExpected" / "inverse" blocks (PVR-TB, Drik Panchang,
timeanddate.com) and from literal examples in the spec text. The invariant tests (IK-INV1 … INV4, IK-9 shape) check
properties the spec states, never values produced by the TypeScript engine.

Tiers (fixture "schema.tier"):
- arithmetic: the source's own S (and N) on a uniform local-clock scale. Every vector runs twice through the same
  oracle functions: once on exact fractions (days since local midnight of vedicDayDate), which decides the E = L edge of
  E4c-A9 exactly, and once on JD-like doubles of the local clock.
- pipeline: oracle `resolve` with the engine-equivalent sunrise (pyswisseph) for the place. The oracle does no zone
  lookup, so each zone's civil offset for the dates used is an input here (ZONE_OFFSET_MIN).
- chart: the vāra of a chart (E4c-C1, C2; ordinary tests in the TypeScript suite since E15's chart.ts took the vāra's
  k at the sunrise that began the Vedic day, unknown-time UT-10.7). The oracle has no chart; test_chart_tier_vara
  derives the expected vāra from the oracle's own sunrise, the zdump clock and the vāra rule (AC §6.2 Review log 10,
  §6.4.3).
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import calendar
import json
import math
import os
import random
import re
import time
from fractions import Fraction

import swisseph as swe

import _vec
import astro
import dump
import dump_settings
import timeinput as ti
# LM-5 / LM-10's clocks for IK-8's territory note of E4c-P36 … P38 (_pipeline_territory): the external generator of E4b,
# exact arithmetic from the frozen zdump lines (TZ-MAIN 2026f), GN rows and the statutes; it shares no code with timeinput
from tools import e4b_territory as E4B_GEN

FIXTURE = os.path.join(_vec.ROOT, "test", "fixtures", "external", "E4c.json")
with open(FIXTURE, encoding="utf-8") as _f:
    E4C = json.load(_f)
VEC = {v["id"]: v for v in E4C["vectors"]}
SEEN = set()  # vector ids exercised (test_zz_every_vector_exercised)

# Civil offsets of the vectors' zones on the dates used (the oracle does no zone lookup):
# - Asia/Kolkata: IST, UTC+5:30, no DST since 1945;
# - Pacific/Apia: UTC+13, Samoa observes no DST since 2021;
# - Europe/Oslo: CET, UTC+1, outside EU summer time (which ended on 2026-10-25);
# - Europe/Moscow: MSK, UTC+3, no DST since 2014 (the 2020 Vorkuta vectors);
# - Asia/Krasnoyarsk: KRAT, UTC+7, no DST since 2014 (the 2031 Norilsk vector).
# - WET: the runtime reads it as Europe/Lisbon, +1:00 both before and after 1996-03-31T01:00Z (CET, then WEST; the
#   fixture's TZ-ZDUMP listing "Europe/Lisbon 1996"), which covers the 1996-03-30 sunrise and the birth of E4c-P35.
# E4c-P36 (Colmar, Europe/Paris), P37 and P38 (Belfast, Europe/London) are not here: their sunrise and birth are on
# different offsets (on two clocks, one a territory's legal clock, or on the legal clock before and after its summer
# time began; astro-core §4.4 LM-10). Both offsets, the zone's own reading and the clocks' names are derived by
# _pipeline_territory from the external generator's clocks (oracle/tools/e4b_territory.py) at the hand-worked S and t,
# and checked against the vector's expected block (fix of 2026-12-08: they were read from that block before).
ZONE_OFFSET_MIN = {"Asia/Kolkata": 330, "Pacific/Apia": 780, "Europe/Oslo": 60, "Europe/Moscow": 180,
                   "Asia/Krasnoyarsk": 420, "WET": 60}

_LOCAL = re.compile(r"^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?$")


def parse_local(s):
    """'2026-12-08T04:00:36.727' -> ((Y, M, D), exact seconds of day as a Fraction)."""
    m = _LOCAL.match(s)
    if not m:
        raise ValueError("bad local time %r" % s)
    y, mo, d, h, mi, se, ms = m.groups()
    frac = Fraction(int(ms.ljust(3, "0")), 1000) if ms else Fraction(0)
    return (int(y), int(mo), int(d)), Fraction(int(h) * 3600 + int(mi) * 60 + int(se)) + frac


def ymd(s):
    return tuple(int(x) for x in s.split("-"))


def day_number(date):
    """Whole days since 1970-01-01 of a proleptic Gregorian date (JD arithmetic; exact)."""
    return int(swe.julday(date[0], date[1], date[2], 0.0, swe.GREG_CAL) - 2440587.5)


def exact_days(local, origin):
    """Exact days since local midnight of `origin` (a date) of a local clock reading."""
    date, sec = parse_local(local)
    return (day_number(date) - day_number(origin)) + sec / 86400


def float_jd(local):
    """JD-like double on the local clock scale (julday of the local fields)."""
    (y, m, d), sec = parse_local(local)
    return swe.julday(y, m, d, float(sec) / 3600.0, swe.GREG_CAL)


def flat(d, prefix=""):
    out = {}
    for k, v in d.items():
        if isinstance(v, dict):
            out.update(flat(v, prefix + k + "."))
        else:
            out[prefix + k] = v
    return out


def secs_between(local_a, local_b):
    """local_b - local_a in seconds (exact)."""
    da, sa = parse_local(local_a)
    db, sb = parse_local(local_b)
    return (day_number(db) - day_number(da)) * 86400 + (sb - sa)


# ------------------------------------------------------------------------------------------------- arithmetic tier


def _arith_cases(vec):
    """[(label, input, expected)] for a vector with or without sub-cases; input merges vec["common"]."""
    if "cases" in vec:
        return [("%s.%d" % (vec["id"], i + 1), dict(vec["common"], **c["input"]), c["expected"])
                for i, c in enumerate(vec["cases"])]
    out = [(vec["id"], vec["input"], vec["expected"])]
    if "alsoExpected" in vec:
        also = vec["alsoExpected"]
        out.append((vec["id"] + "/" + also["unit"], dict(vec["input"], unit=also["unit"]),
                    {"local": also["local"], "_tol": also["toleranceSeconds"]}))
    return out


def _check_arith(c, label, inp, exp, tol, boundary):
    """One arithmetic case through ti.outcome / ti.instant on exact fractions and on doubles."""
    origin = ymd(inp["vedicDayDate"])
    g, v, unit = inp["ghati"], inp["vighati"], inp["unit"]
    nxt = inp.get("nextSunriseLocal")
    # exact
    S = exact_days(inp["sunriseLocal"], origin)
    N = exact_days(nxt, origin) if nxt else None
    vx = Fraction(v)  # the JSON double, exactly
    if N is None:
        t, _L = ti.instant(S, None, ti.elapsed_vighati(g, vx), unit)  # IK-4 only: the source gives no N
        got = {"jd_ut": t, "error": None}
    else:
        got = ti.outcome(S, N, g, vx, unit)
    if "error" in exp:
        c.eq("%s exact: error" % label, got["error"], exp["error"])
        c.eq("%s exact: no instant" % label, got["jd_ut"], None)
    else:
        c.eq("%s exact: accepted" % label, got["error"], None)
        if got["jd_ut"] is not None:
            want = exact_days(exp["local"], origin)
            c.close("%s exact: local time (s)" % label, float((got["jd_ut"] - want) * 86400), 0.0, tol)
    # doubles on the local clock (JD-like scale); the E = L edge is not representable there (see the module text)
    Sf = float_jd(inp["sunriseLocal"])
    Nf = float_jd(nxt) if nxt else None
    if Nf is None:
        tf, _L = ti.instant(Sf, None, ti.elapsed_vighati(g, v), unit)
        gotf = {"jd_ut": tf, "error": None}
    else:
        gotf = ti.outcome(Sf, Nf, g, v, unit)
    if boundary:
        return got
    if "error" in exp:
        c.eq("%s double: error" % label, gotf["error"], exp["error"])
    else:
        c.eq("%s double: accepted" % label, gotf["error"], None)
        if gotf["jd_ut"] is not None:
            c.close("%s double: local time (s)" % label, (gotf["jd_ut"] - float_jd(exp["local"])) * 86400, 0.0, tol)
    return got


def test_arithmetic_tier():
    """E4c-A1 … A10: IK-1, IK-2, IK-4, IK-5 with the source's own sunrise (tolerance 1 ms)."""
    c = _vec.Checker("E4c arithmetic tier")
    for vid, vec in VEC.items():
        if vec["tier"] != "arithmetic":
            continue
        SEEN.add(vid)
        tol = vec["tolerance"]["seconds"]
        for label, inp, exp in _arith_cases(vec):
            boundary = "E = L exactly" in exp.get("note", "")
            got = _check_arith(c, label, inp, exp, exp.get("_tol", tol), boundary)
            if "birthCivilDate" in exp and got["jd_ut"] is not None:
                origin = ymd(inp["vedicDayDate"])
                day = math.floor(got["jd_ut"])  # whole days after local midnight of vedicDayDate
                birth = ti._ymd_of_days(day_number(origin) + day)
                c.eq("%s birthCivilDate" % label, ti.date_str(birth), exp["birthCivilDate"])
                c.eq("%s countedFromPreviousCivilDate" % label, birth > origin, exp["countedFromPreviousCivilDate"])
    c.done()


def test_arithmetic_inverses():
    """The fixture's "inverse" blocks: elapsed time between the source's sunrise and birth, in ghaṭī / minutes."""
    c = _vec.Checker("E4c arithmetic inverses")
    for vid in ("E4c-A1", "E4c-A2", "E4c-A4"):
        vec = VEC[vid]
        inv = vec["inverse"]
        sec = secs_between(vec["input"]["sunriseLocal"], vec["expected"]["local"])
        ghatis = sec / 1440  # 24 min per ghaṭī (IK-1 mean24min)
        if "elapsedMinutes" in inv:
            c.eq("%s elapsed minutes" % vid, sec / 60, inv["elapsedMinutes"])
        if "elapsedGhatiTolerance" in inv:
            c.close("%s elapsed ghaṭī (printed, rounded)" % vid, float(ghatis), inv["elapsedGhati"],
                    inv["elapsedGhatiTolerance"])
        else:
            c.close("%s elapsed ghaṭī" % vid, float(ghatis), inv["elapsedGhati"], 1e-12)
        g, v = vec["input"]["ghati"], vec["input"]["vighati"]
        c.close("%s input = elapsed ghaṭī" % vid, g + v / 60.0, float(ghatis), 1e-12)
    c.done()


SIGN_NAMES = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn",
              "Aquarius", "Pisces"]
_DEG = re.compile(r"(\d+(?:\.\d+)?) deg (\d+(?:\.\d+)?) min (\w+)")


def _longitude(text):
    d, m, sign = _DEG.search(text).groups()
    return 30 * SIGN_NAMES.index(sign) + float(d) + float(m) / 60.0


def test_pvr_exercise8_count_from_published_answers():
    """E4c-A1: PVR-TB's published HL and GL answers (p. 50) fix the elapsed count at 52.1875 ghaṭī, counted from the
    previous civil date's sunrise (IK-3). Rates: HL one sign per 2.5 ghaṭī (12°/ghaṭī), GL one sign per ghaṭī."""
    c = _vec.Checker("E4c-A1 PVR answers")
    loc = E4C["sources"]["PVR-TB"]["locators"]
    sun = _longitude(loc["p47"][loc["p47"].index("Sun at sunrise"):])
    hl = _longitude(loc["p50"][loc["p50"].index("HL"):])
    gl = _longitude(loc["p50"][loc["p50"].index("GL"):])
    a = ((hl - sun) % 360.0) / 12.0  # G mod 30
    b = ((gl - sun) % 360.0) / 30.0  # G mod 12
    cands = [a + 30 * j for j in range(2) if a + 30 * j < 60
             and min((a + 30 * j - b) % 12, 12 - (a + 30 * j - b) % 12) < 0.01]
    c.eq("one count in [0, 60) fits both answers", len(cands), 1)
    c.close("that count (ghaṭī)", cands[0], VEC["E4c-A1"]["inverse"]["elapsedGhati"], 0.002)
    inp = VEC["E4c-A1"]["input"]
    c.close("vector input = that count", inp["ghati"] + inp["vighati"] / 60.0, cands[0], 0.002)
    c.done()


# ------------------------------------------------------------------------------------------------- pipeline tier


def ymd_of_input(vec):
    d = vec["input"]["ishtakala"]["vedicDayDate"]
    return d["year"], d["month"], d["day"]


def _pipeline_input(vec):
    i = vec["input"]
    return {"timeMode": "ishtakala", "ishtakala": i["ishtakala"], "place": i["place"]}


def _zdump_instant_ms(line):
    """'Fri Dec 30 10:00:00 2011 UT = … gmtoff=50400' -> (UT instant in ms, gmtoff in minutes, abbreviation)."""
    ut, local = line.split(" UT = ")
    t = time.strptime(" ".join(ut.split()), "%a %b %d %H:%M:%S %Y")
    abbr = local.split()[5]
    gmtoff = int(re.search(r"gmtoff=(-?\d+)", local).group(1))
    return calendar.timegm(t) * 1000, gmtoff / 60.0, abbr


def _zdump_clock_for(key, lon, policy):
    """The clock f of IK-7 step 7 as a step function from the fixture's TZ-ZDUMP listing `key` (a zone id, or
    '<zone> <year>' where a zone has more than one listing; the second line is the first second after the jump). Under lmtPolicy birthplaceLongitude (the default) an LMT line reads the
    birthplace's mean time instead, 4λ minutes shifted by whole days to the zone line's side (AC §4.4,
    k = floor((zone offset - 4λ)/1440 + 1/2)); the jump instant stays tzdb's. Returns (f, offset before, jump ms)."""
    before_line, after_line = E4C["sources"]["TZ-ZDUMP"]["listings"][key]
    _u0, before, abbr0 = _zdump_instant_ms(before_line)
    jump, after, abbr1 = _zdump_instant_ms(after_line)

    def own(zo, abbr):
        if policy != "birthplaceLongitude" or abbr != "LMT":
            return zo
        b = 4 * lon
        return b + 1440 * math.floor((zo - b) / 1440 + 0.5)

    before, after = own(before, abbr0), own(after, abbr1)
    return (lambda u: after if u >= jump else before), before, jump


def _zdump_clock(vec):
    """IK-7 step 7 vectors (E4c-P20 … P29): `_zdump_clock_for` the vector's listing (`zdumpListing`, default its
    zone), longitude and lmtPolicy. Returns (f, offset before)."""
    place = vec["input"]["place"]
    policy = flat(vec["input"]["settings"]).get("core.time.lmtPolicy", "birthplaceLongitude")
    f, before, _jump = _zdump_clock_for(vec.get("zdumpListing", place["tz"]), place["lon"], policy)
    return f, before


_ZDUMP_LINE = re.compile(r"^\w{3} (\w{3}) +(\d+) (\d\d):(\d\d):(\d\d) (\d{4}) UT = .* gmtoff=(-?\d+)$")
_MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")


def _listing_changes(lines):
    """A zdump -v listing's pairs -> [(instant ms of the change, gmtoff minutes after it)]: the second line of each
    pair is the first second on the new offset."""
    out = []
    for line in lines[1::2]:
        mo, d, h, mi, se, y, off = _ZDUMP_LINE.match(line).groups()
        ms = calendar.timegm((int(y), _MONTHS.index(mo) + 1, int(d), int(h), int(mi), int(se), 0, 0, 0)) * 1000
        out.append((ms, int(off) // 60))
    return out


def _pipeline_zone_notice(vec):
    """Table ZR-T1's row for a vector with expected.historicalZone (E4c-P35, WET), built from the fixture's own
    listings, as the oracle holds no zone data: E is the first instant from which TZ-BZ's WET and TZ-ZDUMP's
    Europe/Lisbon agree (the first change of each listing, the same instant to the same +1:00); the summer intervals
    are TZ-BZ's (+1:00 from one change to the next). The ZR-2 texts (WET, +0:00, "European summer time", "from 1977")
    are astro-core §4.7's table."""
    if "historicalZone" not in vec["expected"]:
        return None
    src = E4C["sources"]
    bz = _listing_changes(src["TZ-BZ"]["listings"]["WET"])
    main = _listing_changes(src["TZ-ZDUMP"]["listings"][vec["zdumpListing"]])
    assert bz[0] == main[0], (bz, main)  # both on +1:00 from the same instant
    summer = [(a, b) for (a, oa), (b, _ob) in zip(bz, bz[1:]) if oa == 60]
    return {"name": "WET", "main": "Europe/Lisbon", "version": "2026f", "until_ms": bz[0][0], "legal": None,
            "standard": {"name": "WET", "std_minutes": 0, "summer_text": ("European summer time", "from 1977"),
                         "summer": summer}}


def _territory_sentences():
    """The law sentence <S> of each LM-10 territory, from E4b's external vectors E4b-R3-01 (Belfast) and E4b-R3-12
    (Strasbourg): the text before ": " of their TIME_TERRITORY_LEGAL_TIME message."""
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E4b.json"), encoding="utf-8") as f:
        fx = {v["id"]: v for v in json.load(f)["vectors"]}
    out = {}
    for vid in ("E4b-R3-01", "E4b-R3-12"):
        e = fx[vid]["expected"]
        out[e["data"]["TIME_TERRITORY_LEGAL_TIME"]["territory"]] = \
            e["message"]["TIME_TERRITORY_LEGAL_TIME"].split(": ")[0]
    return out


_HAND_S = re.compile(r"\bS = (\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(?:\.(\d+))?Z")


def _hand_worked_S_ms(vec):
    """The sunrise S worked by hand in the vector's "obtained" (MEEUS), as exact UTC ms (a Fraction)."""
    m = _HAND_S.search(vec["obtained"])
    if m is None:
        raise ValueError("%s: no hand-worked S in obtained" % vec["id"])
    y, mo, d, h, mi, s, frac = m.groups()
    whole = Fraction(calendar.timegm((int(y), int(mo), int(d), int(h), int(mi), int(s), 0, 0, 0)) * 1000)
    return whole + (Fraction(int(frac), 10 ** len(frac)) * 1000 if frac else 0)


def _exact(x):
    """A fixture number as the exact decimal it is written as (29.42336 = 4 × 7.35584; 34.65 = 2079/60)."""
    return Fraction(repr(x))


def _clock_name(terr, kind):
    """LM-10 IK-8 clock names: <T> on the legal clock, "the birthplace's mean time" on LM-5's birthplace mean time,
    <Z> on the zone's own clock (its own lines, or its LMT line kept under zoneLmt)."""
    if kind == "legal":
        return E4B_GEN.TNAME[terr]
    return "the birthplace's mean time" if kind == "lmt" else E4B_GEN.ZNAME[terr]


def _pipeline_territory(vec, c):
    """The LM-10 row for a vector with expected.territoryLegal (E4c-P36 … P38; see territory_legal_notice), the
    sunrise's clock offset and the birth's, as the oracle holds no territory data. They are derived, not read from the
    vector (fix of 2026-12-08): the clocks are oracle/tools/e4b_territory.py's (`Clock`, LM-5 and LM-10 in exact
    arithmetic from the frozen zdump lines of TZ-MAIN 2026f, GN's row for the birthplace and the statutes RG-1893 /
    IE-1880), read at the sunrise S worked by hand in the vector's "obtained" (MEEUS) and at t = S + the iṣṭakāla in
    mean ghaṭī of 24 min (IK-4); the law sentence <S> is E4b's (_territory_sentences, checked against the generator's).
    The derived values are checked against the vector's expected block (c); the row is then what resolve gets, so the
    notice the pipeline tier matches is built from them. Returns (row or None, sunrise offset or None, birth offset or
    None)."""
    tl = vec["expected"].get("territoryLegal")
    if tl is None:
        return None, None, None
    vid, i = vec["id"], vec["input"]
    settings = flat(i["settings"])
    if settings.get(ti.UNIT_PATH) != "mean24min":
        raise ValueError("%s: t = S + iṣṭakāla is worked here in mean ghaṭī of 24 min only" % vid)
    p = i["place"]
    name = next(n for n, (lat, lon, _z) in E4B_GEN.PLACES.items() if lat == p["lat"] and float(lon) == p["lon"])
    E4B_GEN.set_place(name)
    policy = settings.get("core.time.lmtPolicy", "birthplaceLongitude")
    clock = E4B_GEN.Clock(name, p["tz"], policy)
    zone = E4B_GEN.Clock(name, p["tz"], policy, legal=False)  # f0, the zone's own reading
    terr = clock.terr
    S = _hand_worked_S_ms(vec)
    ik = i["ishtakala"]
    t = S + (60 * ik["ghati"] + ik["vighati"]) * 24000  # IK-4 mean24min: a ghaṭī is 24 min, a vighaṭī 24 s
    o_s, kind_s, _a, _zo = clock.info(S)
    o_t, kind_t, _a, _zo = clock.info(t)
    h, kind_h, _a, _zo = zone.info(t)
    at_sunrise, at_birth = kind_s == "legal", kind_t == "legal"
    clocks = {"sunrise": _clock_name(terr, kind_s), "birth": _clock_name(terr, kind_t), "zone": _clock_name(terr, kind_h)}
    sentence = _territory_sentences()[terr]
    d = tl["data"]
    c.eq("%s derived territory" % vid, (terr, clock.hit(t) or clock.hit(S)), (d["territory"], d["position"]))
    c.eq("%s derived law sentence (E4b = generator)" % vid, sentence, E4B_GEN.SENT[terr])
    c.eq("%s derived legalAtSunrise, legalAtBirth" % vid, (at_sunrise, at_birth), (d["legalAtSunrise"], d["legalAtBirth"]))
    c.eq("%s derived sunrise offset" % vid, o_s, _exact(d["sunriseOffsetMinutes"]))
    c.eq("%s derived birth offset" % vid, o_t, _exact(vec["expected"]["offsetMinutes"]))
    c.eq("%s derived zone offset h = f0(t)" % vid, h, _exact(d["zoneOffsetMinutes"]))
    c.eq("%s derived clock names" % vid, clocks, tl["clocks"])
    row = {"id": terr, "sentence": sentence, "legal_name": E4B_GEN.TNAME[terr], "zone_minutes": E4B_GEN.num(h),
           "zone_name": clocks["zone"], "legal_at_birth": at_birth, "legal_at_sunrise": at_sunrise,
           "sunrise_clock": clocks["sunrise"], "birth_clock": clocks["birth"]}
    return row, E4B_GEN.num(o_s), E4B_GEN.num(o_t)


def test_pipeline_tier():
    """E4c-P1 … P38: IK-3, IK-5, IK-6, IK-8 with the sunrise of the place (the vector's definition); IK-7 step 7 on a
    clock built from tzdb's zdump listing (P20 … P29). expected.messagePattern is matched (re.search) against the error
    message, or for an accepted input against the TIME_ISHTAKALA_RESOLVED message (P30). expected.warningCodes and
    expected.historicalZone (P35) check IK-8's notices, with table ZR-T1's row built from the fixture's listings;
    expected.territoryLegal (P36 … P38: the sunrise and the birth at different offsets, on two clocks one of which is a
    territory's legal clock, or both on it) checks TIME_TERRITORY_LEGAL_TIME, with the LM-10 row and the two offsets
    derived from the external generator's clocks at the hand-worked S and t (_pipeline_territory)."""
    c = _vec.Checker("E4c pipeline tier")
    for vid, vec in VEC.items():
        if vec["tier"] != "pipeline":
            continue
        SEEN.add(vid)
        i, exp = vec["input"], vec["expected"]
        settings = flat(i["settings"])
        clock = None
        territory, sunrise_off, birth_off = _pipeline_territory(vec, c)
        if "IK-7" in vec["rules"]:
            clock, off = _zdump_clock(vec)
        elif territory is not None:
            off = birth_off
        else:
            off = ZONE_OFFSET_MIN[i["place"]["tz"]]
        zone_notice = _pipeline_zone_notice(vec)
        try:
            rec = ti.resolve(_pipeline_input(vec), off, settings, clock=clock, zone_notice=zone_notice,
                             territory=territory, sunrise_offset_minutes=sunrise_off)
            err = None
        except ti.TimeError as e:
            rec, err = None, e
        if "error" in exp:
            c.eq("%s error" % vid, err.code if err else None, exp["error"])
            if err is not None and "message" in exp:
                c.eq("%s message" % vid, err.message, exp["message"])
            if err is not None and "messagePattern" in exp:
                c.eq("%s message pattern" % vid, bool(re.search(exp["messagePattern"], err.message)), True)
            if exp["error"] == ti.INVALID_INPUT:
                continue
            if err is not None and "missing" in exp:
                c.eq("%s details.missing" % vid, err.details.get("missing"), exp["missing"])
            if err is not None:
                for key in ("vedicDayDate", "ghati", "vighati", "ghatiUnit", "sunriseDefinition"):
                    c.eq("%s details has %s" % (vid, key), key in err.details, True)
            if err is not None and "clockSunriseKind" in exp:
                # IK-6: the Sun rises during that clock date; the details name it, its kind and what to enter
                c.eq("%s clockSunriseKind" % vid, err.details.get("clockSunriseKind"), exp["clockSunriseKind"])
                c.eq("%s suggestedVedicDayDate" % vid, err.details.get("suggestedVedicDayDate"),
                     exp["suggestedVedicDayDate"])
                at = err.details.get("clockSunriseJdUt")
                date, sec = parse_local(exp["clockSunriseLocal"])
                want_ms = day_number(date) * ti.MS_PER_DAY + float(sec) * 1000
                c.close("%s clock sunrise (s)" % vid, (ti.utc_ms_of(at) + off * 60000 - want_ms) / 1000.0, 0.0,
                        vec["tolerance"]["seconds"])
                c.eq("%s message names that sunrise on its clock date" % vid,
                     bool(re.match(r"^The sunrise at this place at \d\d:\d\d:\d\d on %s \(sunrise: "
                                   % re.escape(exp["clockSunriseLocal"][:10]), err.message)), True)
            continue
        c.eq("%s accepted" % vid, err.code if err else None, None)
        if rec is None:
            continue
        date, sec = parse_local(exp["wall"])
        local_ms = ti.utc_ms_of(rec["jd_ut"]) + rec["offset_minutes"] * 60000
        want_ms = day_number(date) * ti.MS_PER_DAY + float(sec) * 1000
        c.close("%s wall (s)" % vid, (local_ms - want_ms) / 1000.0, 0.0, vec["tolerance"]["seconds"])
        if "offsetMinutes" in exp:
            c.eq("%s offsetMinutes" % vid, rec["offset_minutes"], exp["offsetMinutes"])
        if "birthCivilDate" in exp:
            c.eq("%s birthCivilDate" % vid, rec["birth_civil_date"], exp["birthCivilDate"])
        if "countedFromPreviousCivilDate" in exp:
            c.eq("%s countedFromPreviousCivilDate" % vid, rec["counted_from_previous_civil_date"],
                 exp["countedFromPreviousCivilDate"])
        if "sunriseCivilDate" in exp:
            vdd = ti.date_str(ymd_of_input(vec))
            named = "" if exp["sunriseCivilDate"] == vdd else " on %s" % exp["sunriseCivilDate"]
            c.eq("%s message names the sunrise's civil date" % vid,
                 bool(re.search(r"after the sunrise of %s at \d\d:\d\d:\d\d%s \(UTC" % (vdd, re.escape(named)),
                                rec["message"])), True)
        c.eq("%s echo is the truncated wall time" % vid,
             rec["wall_iso"], "%sT%s" % (ti.date_str(rec["wall"][:3]), ti.hms_str(rec["wall"])))
        if "messagePattern" in exp:
            c.eq("%s message pattern" % vid, bool(re.search(exp["messagePattern"], rec["message"])), True)
        if "warningCodes" in exp:
            c.eq("%s warning codes" % vid, ["TIME_ISHTAKALA_RESOLVED"] + [n["code"] for n in rec["notices"]],
                 exp["warningCodes"])
        hz = exp.get("historicalZone")
        if hz is not None:
            n = next((x for x in rec["notices"] if x["code"] == ti.HISTORICAL_ZONE), None)
            c.eq("%s TIME_HISTORICAL_ZONE raised" % vid, n is not None, True)
            if n is not None:
                c.eq("%s severity and source" % vid, (n["severity"], n["source"]), (hz["severity"], "astro-core §4.7"))
                c.eq("%s notice pattern" % vid, bool(re.search(hz["messagePattern"], n["message"])), True)
                c.eq("%s notice data" % vid, {k: n["data"].get(k) for k in hz["data"]}, hz["data"])
                c.eq("%s tzdataVersion" % vid, n["data"]["tzdataVersion"], zone_notice["version"])
                c.eq("%s absent data" % vid, [k for k in hz["absentData"] if k in n["data"]], [])
        tl = exp.get("territoryLegal")
        if tl is not None:
            n = next((x for x in rec["notices"] if x["code"] == ti.TERRITORY_LEGAL_TIME), None)
            c.eq("%s TIME_TERRITORY_LEGAL_TIME raised" % vid, n is not None, True)
            if n is not None:
                c.eq("%s severity and source" % vid, (n["severity"], n["source"]), (tl["severity"], "astro-core §4.4"))
                c.eq("%s notice pattern" % vid, bool(re.search(tl["messagePattern"], n["message"])), True)
                c.eq("%s notice data" % vid, {k: n["data"].get(k) for k in tl["data"]}, tl["data"])
                c.eq("%s absent data" % vid, [k for k in tl.get("absentData", []) if k in n["data"]], [])
    c.done()


def test_step7_manila_1844_no_shared_sunrise():
    """IK-7 step 7 (E4c fix round 2) on the Asia/Manila 1844 jump of the fixture's zdump pair, for birthplaces on both
    sides of the zone's LMT meridian (+8:03:52 = 120.966667° E) under both LMT policies. 1844-12-31 is refused, as
    "did not occur" (zoneLmt, the zone's own LMT lines), "did not reach noon" east of the meridian or "did not begin
    before noon" west of it (birthplaceLongitude: the jump instant reads 4λ − 1440 minutes before and 4λ after). The
    other dates resolve, each with IK-3's c = the clock's offset at its first noon reading, and together they name
    every Vedic day once: S strictly increasing, N of each = S of the next (G1, G2), S on its own clock date."""
    c = _vec.Checker("IK-7 step 7, Manila 1844 on both sides of the meridian")
    dates = [(1844, 12, 29), (1844, 12, 30), (1844, 12, 31), (1845, 1, 1), (1845, 1, 2)]
    meridian = 29032 / 60.0 / 4  # zdump gmtoff 29032 s = +8:03:52
    for policy in ("birthplaceLongitude", "zoneLmt"):
        for lat, lon in ((9.73917, 118.73528), (17.57472, 120.38694), (14.6, 120.96), (14.6, 120.97),
                         (14.6042, 120.9822), (7.0, 125.0), (14.6, 116.5)):
            f, _before, _jump = _zdump_clock_for("Asia/Manila", lon, policy)
            tag = "%s %.5f" % (policy, lon)
            got = []
            for d in dates:
                inp = {"timeMode": "ishtakala", "ishtakala": {"vedicDayDate": {"year": d[0], "month": d[1], "day": d[2]},
                                                              "ghati": 0, "vighati": 0},
                       "place": {"lat": lat, "lon": lon, "elevation": 0, "tz": "Asia/Manila"}}
                noon = ti.first_reading_ms(f, ti.midnight_ms(d) + 12 * 3600000)
                try:
                    rec = ti.resolve(inp, f(noon), {}, clock=f)
                except ti.TimeError as e:
                    if d != (1844, 12, 31):
                        c.eq("%s %s accepted" % (tag, ti.date_str(d)), e.message, None)
                        continue
                    want = ("did not occur" if policy == "zoneLmt"
                            else "did not begin before noon" if lon < meridian else "did not reach noon")
                    c.eq("%s 1844-12-31 refused: %s" % (tag, want),
                         (e.code, e.message.startswith("ishtakala.vedicDayDate 1844-12-31 %s at this place: " % want)),
                         (ti.INVALID_INPUT, True))
                    continue
                c.eq("%s %s is not 1844-12-31" % (tag, ti.date_str(d)), d != (1844, 12, 31), True)
                c.eq("%s %s S on its own clock date" % (tag, ti.date_str(d)), rec["sunrise_wall"][:3], d)
                got.append((d, rec["sunrise"], rec["next_sunrise"]))
            c.eq("%s four dates resolve" % tag, len(got), 4)
            for (d0, s0, n0), (d1, s1, _n1) in zip(got, got[1:]):
                c.eq("%s %s, %s distinct sunrises" % (tag, ti.date_str(d0), ti.date_str(d1)), s1 > s0, True)
                c.eq("%s N(%s) = S(%s)" % (tag, ti.date_str(d0), ti.date_str(d1)), n0, s1)
    c.done()


def _ik_input(d, lat, lon, tz, ghati=0, vighati=0):
    return {"timeMode": "ishtakala", "ishtakala": {"vedicDayDate": {"year": d[0], "month": d[1], "day": d[2]},
                                                   "ghati": ghati, "vighati": vighati},
            "place": {"lat": lat, "lon": lon, "elevation": 0, "tz": tz}}


def _shift_date(d, n):
    y, m, dd = time.gmtime(calendar.timegm((d[0], d[1], d[2], 0, 0, 0)) + n * 86400)[:3]
    return y, m, dd


def test_step7_repeated_dates():
    """IK-7 step 7, fourth case (E4c fix round 3), on clocks built from the fixture's zdump pairs, where the clocks went
    back by about a day: Samoa 1892-07-04 (Pacific/Apia 1892), Kwajalein 1969-09-30 and Alaska 1867-10-19
    (America/Sitka), under both LMT policies. D's noon is read on two clocks whose k differ, so D is refused as
    "occurred twice". The texts are checked against the zdump readings (zone lines) or hand arithmetic on the zdump
    jump instant (birthplaceLongitude, bLmt = 4λ + 1440k). D - 1 and D + 1 resolve, each with c = f at its noon; between
    N(D - 1) and S(D + 1) lie two Vedic days (about 48 h), one holding D's noon on each clock."""
    c = _vec.Checker("IK-7 step 7, repeated dates")
    # (listing, (lat, lon) of E4c-P26 … P29, D, {policy: (A, B, offsets)}); Kwajalein's 1969 lines are not LMT
    apia_zone = ("1892-07-04 23:59:59", "1892-07-04 00:00:00", "UTC+12:33:04 and UTC−11:26:56")  # zdump
    # 4λ = -687.0667 min = -11:27:04; 11:26:55.999 UT + 12:32:56 = 23:59:51.999; 11:26:56 - 11:27:04 = 23:59:52 (07-03)
    apia_lmt = ("1892-07-04 23:59:51", "1892-07-03 23:59:52", "UTC+12:32:56 and UTC−11:27:04")
    kwaj = ("1969-09-30 23:59:59", "1969-09-30 01:00:00", "UTC+11:00 and UTC−12:00")  # zdump
    sitka_zone = ("1867-10-19 15:29:59", "1867-10-18 15:30:00", "UTC+14:58:47 and UTC−09:01:13")  # zdump
    # 4λ = -541.32 min = -9:01:19.2; 00:31:12.999 UT + 14:58:40.8 = 15:29:53.799 (10-19); 00:31:13 - 9:01:19.2 =
    # 15:29:53.8 (10-18); offsets rounded to the second: +14:58:41 (53 920.8 s) and −9:01:19 (32 479.2 s)
    sitka_lmt = ("1867-10-19 15:29:53", "1867-10-18 15:29:53", "UTC+14:58:41 and UTC−09:01:19")
    cases = [
        ("Pacific/Apia 1892", (-13.833333333333334, -171.76666666666668), (1892, 7, 4),
         {"zoneLmt": apia_zone, "birthplaceLongitude": apia_lmt}),
        ("Pacific/Kwajalein 1969", (9.19, 167.42), (1969, 9, 30), {"zoneLmt": kwaj, "birthplaceLongitude": kwaj}),
        ("America/Sitka", (57.0531, -135.33), (1867, 10, 19), {"zoneLmt": sitka_zone, "birthplaceLongitude": sitka_lmt}),
    ]
    astro.init()
    sun = ti.SunSettings.from_flat({})
    for policy in ("zoneLmt", "birthplaceLongitude"):
        for key, (lat, lon), D, texts in cases:
            tz = key.split()[0]
            tag = "%s %s" % (policy, key)
            f, before, jump = _zdump_clock_for(key, lon, policy)
            after = f(jump)
            ks = (astro.date_line_shift(before / 60.0, lon), astro.date_line_shift(after / 60.0, lon))
            c.eq("%s k before and after the jump" % tag, ks, (0, -1) if tz == "Pacific/Kwajalein" else (1, 0))
            noon_wall = ti.midnight_ms(D) + 12 * 3600000
            c.eq("%s D 12:00 is read on both clocks" % tag, ti.resolve_offsets(f, noon_wall), [before, after])
            try:
                ti.resolve(_ik_input(D, lat, lon, tz, 10, 0), before, {}, clock=f)
                c.eq("%s refused" % tag, None, ti.INVALID_INPUT)
                continue
            except ti.TimeError as e:
                a, b, offs = texts[policy]
                d = ti.date_str(D)
                c.eq("%s text" % tag, (e.code, e.message),
                     (ti.INVALID_INPUT, "ishtakala.vedicDayDate %s occurred twice at this place: the clocks went back "
                                        "from %s to %s, so %s names two Vedic days, one on each clock (%s). Enter the "
                                        "clock time instead" % (d, a, b, d, offs)))
            got = {}
            for n in (-1, 1):
                d = _shift_date(D, n)
                c_off = f(ti.first_reading_ms(f, ti.midnight_ms(d) + 12 * 3600000))
                c.eq("%s %s c is the clock %s the jump" % (tag, ti.date_str(d), "before" if n < 0 else "after"), c_off,
                     before if n < 0 else after)
                rec = ti.resolve(_ik_input(d, lat, lon, tz), c_off, {}, clock=f)
                c.eq("%s %s S on its own clock date" % (tag, ti.date_str(d)), tuple(rec["sunrise_wall"][:3]), d)
                got[n] = rec
            gap_start, gap_end = got[-1]["next_sunrise"], got[1]["sunrise"]
            c.close("%s S(D+1) - N(D-1) (d)" % tag, gap_end - gap_start, 2.0, 0.02)
            days = []
            for o in (before, after):
                k = astro.date_line_shift(o / 60.0, lon)
                t = ti.jd_ut_of_utc_ms(noon_wall - o * 60000)
                days.append(ti.Sky(lat, lon, 0, k, sun).vedic_day_at(t))
            c.eq("%s D 12:00 on the first clock: the day after D - 1" % tag, days[0]["sunrise"], gap_start)
            c.eq("%s ... on the second: the day before D + 1" % tag, days[1]["next_sunrise"], gap_end)
            c.eq("%s ... and the two days are adjacent" % tag, days[0]["next_sunrise"], days[1]["sunrise"])
    c.done()


def test_chart_tier_vara():
    """E4c-C1, C2 (tier chart; astro-core §4.1.1 IK-8, "Changed 2026-12-07 (E15 chart.ts)"). The oracle has no
    chart: this derives the expected vāra, echo date and civil weekday from the zdump clock of Pacific/Apia 2011 (the
    fixture's listing), the oracle's own sunrise and the vāra rule (AC §6.2 Review log 10: weekday of the Vedic day's
    sunrise with the k of the clock in force at that sunrise; panchanga §15.14), and checks them against the
    vectors."""
    c = _vec.Checker("E4c chart tier")
    v1, v2 = VEC["E4c-C1"], VEC["E4c-C2"]
    SEEN.update((v1["id"], v2["id"]))
    p = v1["input"]["place"]
    lat, lon = p["lat"], p["lon"]
    f, before, jump = _zdump_clock_for("Pacific/Apia", lon, "birthplaceLongitude")  # 2011: no LMT line
    c.eq("Apia 2011 offsets (zdump)", (before, f(jump)), (-600, 840))
    astro.init()
    sun = ti.SunSettings.from_flat({})
    # C1: the clock birth (AC §4.2 on the zdump clock: one self-consistent offset, +14:00)
    dt = v1["input"]["dateTime"]
    wall = calendar.timegm((dt["year"], dt["month"], dt["day"], dt["hour"], dt["minute"], dt["second"])) * 1000
    offs = ti.resolve_offsets(f, wall)
    c.eq("C1 offset", offs, [840])
    t1 = ti.jd_ut_of_utc_ms(wall - offs[0] * 60000)
    # C2: the iṣṭakāla; IK-3's c is the clock at 2011-12-29's noon (−10:00). The oracle's echo assumes one offset over
    # the Vedic day, which this day crosses, so the echo here reads the zdump clock at the birth instead.
    d29 = (2011, 12, 29)
    c29 = f(ti.first_reading_ms(f, ti.midnight_ms(d29) + 12 * 3600000))
    c.eq("C2 c", c29, -600)
    ik = v2["input"]["ishtakala"]
    rec = ti.resolve(_ik_input(d29, lat, lon, p["tz"], ik["ghati"], ik["vighati"]), c29, {}, clock=f)
    t2 = rec["jd_ut"]
    u2 = ti.utc_ms_of(t2)
    w2 = ti.echo_ms(u2, f(u2))
    c.eq("C2 echoDate", ti.date_str(w2[:3]), v2["expected"]["echoDate"])
    for v, t, birth_date in ((v1, t1, (dt["year"], dt["month"], dt["day"])), (v2, t2, tuple(w2[:3]))):
        day = ti.Sky(lat, lon, 0, 0, sun).vedic_day_at(t)
        S = day["sunrise"]
        c.eq("%s in the Vedic day of the 2011-12-29 sunrise" % v["id"], S, rec["sunrise"])
        k_at_S = astro.date_line_shift(f(ti.utc_ms_of(S)) / 60.0, lon)
        s_date = ti.echo(S, f(ti.utc_ms_of(S)))[:3]
        vara = astro.weekday(S, lon, k_at_S)
        civil = (calendar.weekday(*birth_date) + 1) % 7  # Python Monday = 0; the vāra counts from Sunday = 0
        c.eq("%s k at S, S's clock date" % v["id"], (k_at_S, ti.date_str(s_date)), (0, "2011-12-29"))
        c.eq("%s vāra = weekday of S's clock date" % v["id"], vara, (calendar.weekday(*s_date) + 1) % 7)
        c.eq("%s vara" % v["id"], {"index": vara, "civilWeekday": civil, "differsFromCivil": vara != civil},
             v["expected"]["vara"])
        # the defect E15's chart.ts fixed (UT-10.7): k from the birth's own offset (+14:00, k = 1) names Friday
        c.eq("%s with the birth's k: Friday" % v["id"], astro.weekday(S, lon, astro.date_line_shift(840 / 60.0, lon)), 5)
    c.done()


def test_date_line_shift_matters():
    """E4c-P10 note: without the date-line shift (k = 0) Apia's 2026-12-07 would get the 8 December sunrise."""
    c = _vec.Checker("E4c-P10 k = 0 contrast")
    p = VEC["E4c-P10"]["input"]["place"]
    sun = ti.SunSettings("upperLimbRefracted")
    astro.init()
    k = astro.date_line_shift(780 / 60.0, p["lon"])
    c.eq("k at Apia", k, 1)
    good = ti.Sky(p["lat"], p["lon"], p["elevation"], k, sun).sunrise_on_civil_date(2026, 12, 7)
    bad = ti.Sky(p["lat"], p["lon"], p["elevation"], 0, sun).sunrise_on_civil_date(2026, 12, 7)
    c.eq("with k: civil 2026-12-07", ti.date_str(ti.echo(good, 780)[:3]), "2026-12-07")
    c.eq("without k: civil 2026-12-08", ti.date_str(ti.echo(bad, 780)[:3]), "2026-12-08")
    c.close("without k: one day later (d)", bad - good, 1.0, 2.0 / 1440)
    c.done()


# ------------------------------------------------------------------------------------------------- invariants


def test_orc_t9_mumbai():
    """IK-INV1 ORC-T9 instance: Mumbai 2025-06-22 04:00:00 IST, default settings -> vedicDayDate 2025-06-21, ghati
    about 55; the iṣṭakāla resolves to the clock instant within 1e-9 d, and the echo is 04:00:00 at +5:30."""
    c = _vec.Checker("IK-INV1 ORC-T9")
    astro.init()
    _tt, t0 = swe.utc_to_jd(2025, 6, 21, 22, 30, 0.0, swe.GREG_CAL)  # AC §4.1 clock path, utcToJd
    lat, lon = 19.0760, 72.8777
    sky = ti.Sky(lat, lon, 0.0, 0, ti.SunSettings())
    day = sky.vedic_day_at(t0)
    S0 = day["sunrise"]
    c.eq("next sunrise exists", day["next_sunrise"] is not None, True)
    D = ti.echo(S0, 330)[:3]
    c.eq("vedicDayDate", ti.date_str(D), "2025-06-21")
    c.eq("sunriseOnCivilDate(D) = S0", sky.sunrise_on_civil_date(*D), S0)
    E0 = (t0 - S0) * 3600
    g = math.floor(E0 / 60)
    v = E0 - 60 * g
    c.close("ghati about 55", E0 / 60, 55.0, 1.0)
    inp = {"ishtakala": {"vedicDayDate": {"year": D[0], "month": D[1], "day": D[2]}, "ghati": g, "vighati": v},
           "place": {"lat": lat, "lon": lon, "elevation": 0, "tz": "Asia/Kolkata"}}
    rec = ti.resolve(inp, 330, {})
    c.close("jdUt = t0", rec["jd_ut"], t0, 1e-9)
    c.eq("echo = clock entry", rec["wall"], (2025, 6, 22, 4, 0, 0))
    c.eq("offsetMinutes", rec["offset_minutes"], 330)
    c.eq("counted from the previous civil date", rec["counted_from_previous_civil_date"], True)
    c.eq("birth civil date", rec["birth_civil_date"], "2025-06-22")
    c.done()


def test_round_trip_sweep():
    """IK-INV1 generalised: random clock instants (|φ| ≤ 60°, k = 0, every sunrise definition) round-trip under
    mean24min within 1e-9 d, and the echo equals the instant's own echo to the second."""
    c = _vec.Checker("IK-INV1 sweep")
    astro.init()
    rng = random.Random(20261207)
    skipped = 0
    for i in range(120):
        lat = rng.uniform(-60.0, 60.0)
        lon = rng.uniform(-180.0, 180.0)
        off = round(lon / 7.5) * 30.0  # minutes, nearest half hour of λ/15 h
        t0 = rng.uniform(2378600.0, 2597500.0)  # 1800 .. 2399
        definition = ["hinduGeometric", "discCentreRefracted", "upperLimbRefracted"][i % 3]
        sky = ti.Sky(lat, lon, 0.0, astro.date_line_shift(off / 60.0, lon), ti.SunSettings(definition))
        day = sky.vedic_day_at(t0)
        S0 = day["sunrise"]
        if S0 is None or day["next_sunrise"] is None:
            skipped += 1
            continue
        D = ti.echo(S0, off)[:3]
        if sky.sunrise_on_civil_date(*D) != S0 or not ti.CIVIL_DATE_MIN <= D <= ti.CIVIL_DATE_MAX:
            skipped += 1
            continue
        E0 = (t0 - S0) * 3600
        g = math.floor(E0 / 60)
        v = E0 - 60 * g
        inp = {"ishtakala": {"vedicDayDate": {"year": D[0], "month": D[1], "day": D[2]}, "ghati": g, "vighati": v},
               "place": {"lat": lat, "lon": lon, "elevation": 0.0, "tz": "Etc/Test"}}
        rec = ti.resolve(inp, off, {"core.sunrise.definition": definition})
        c.close("#%d %s jdUt" % (i, definition), rec["jd_ut"], t0, 1e-9)
        c.eq("#%d echo" % (i,), rec["wall"], ti.echo(t0, off))
    c.eq("no instant skipped at |φ| ≤ 60°", skipped, 0)
    c.done()


def _delhi_day(definition="upperLimbRefracted"):
    astro.init()
    sky = ti.Sky(28.635555555555555, 77.22444444444444, 216, 0, ti.SunSettings(definition))
    S, N = sky.day_of_civil_date(2026, 12, 7)
    return sky, S, N


def test_invariants_inv2_inv3():
    """IK-INV2: an accepted input lies in the Vedic day of S (ishta). IK-INV3: E = 0 gives S exactly; t is
    non-decreasing in E. Both units, New Delhi 2026-12-07."""
    c = _vec.Checker("IK-INV2/INV3")
    sky, S, N = _delhi_day()
    for unit in ti.UNITS:
        o = ti.outcome(S, N, 0, 0, unit)
        c.eq("%s E = 0 -> S exactly" % unit, o["jd_ut"], S)
        prev = None
        for E in [0, 1e-9, 0.5, 600, 1799.999, 1800, 3000, 3599, 3599.5, 3599.99, 3600, 3601, 3601.7]:
            g = int(E // 60)
            o = ti.outcome(S, N, g, E - 60 * g, unit)
            if o["jd_ut"] is None:
                continue
            day = sky.vedic_day_at(o["jd_ut"])
            c.eq("%s E=%r day sunrise = S" % (unit, E), day["sunrise"], S)
            c.eq("%s E=%r ishta" % (unit, E), day["ishta"], True)
            if prev is not None:
                c.eq("%s E=%r non-decreasing" % (unit, E), o["jd_ut"] >= prev, True)
            prev = o["jd_ut"]
    c.done()


def test_invariant_inv4_and_rounding_edge():
    """IK-INV4 (reworded in E4c fix round 3): under dayFraction every E < 3600 whose instant t rounds below N is
    accepted when S and N exist. Within about 1e-6 vighaṭī of 3600 (some 20 µs of a 1-day Vedic day, half the spacing
    of JD doubles near 2.46e6) t rounds to N itself and IK-5's second test (t < N) refuses it; the RANGE text then says
    so (<R>) and prints the count as entered."""
    c = _vec.Checker("IK-INV4")
    for definition in ("hinduGeometric", "upperLimbRefracted"):
        _sky, S, N = _delhi_day(definition)
        for g, v in [(0, 0), (0, 1e-9), (30, 0), (59, 0), (59, 59.5), (59, 59.99), (59, 59.995), (59, 59.9999),
                     (59, 59.999999)]:
            c.eq("%s %d:%r accepted" % (definition, g, v), ti.outcome(S, N, g, v, ti.DAY_FRACTION)["error"], None)
        o = ti.outcome(S, N, 59, 59.9999999, ti.DAY_FRACTION)  # E < 3600, but S + (E/3600)(N - S) rounds to N
        c.eq("%s 59:59.9999999 refused by t < N (rounding step)" % definition, o["error"], ti.RANGE)
        c.eq("%s ... although E < L" % definition, o["E"] < o["L"], True)
        c.eq("%s 59:59.9999999999 refused too" % definition,
             ti.outcome(S, N, 59, 59.9999999999, ti.DAY_FRACTION)["error"], ti.RANGE)
        c.eq("%s 60:0 refused" % definition, ti.outcome(S, N, 60, 0, ti.DAY_FRACTION)["error"], ti.RANGE)
        # the JD spacing near 2.46e6 is 2^-31 d (40 µs); half of it, in vighaṭī of this day
        half_ulp_v = 2.0 ** -32 / (N - S) * 3600
        c.eq("%s threshold about 1e-6 vighaṭī (%.3g)" % (definition, half_ulp_v), 5e-7 < half_ulp_v < 2e-6, True)
    settings = {ti.UNIT_PATH: ti.DAY_FRACTION}
    e = _err(_delhi_input(ghati=59, vighati=59.9999999), 330, settings)
    c.eq("RANGE <R> and the count as entered",
         (e.code, e.message.startswith("Iṣṭakāla 59 ghaṭī 59.9999999 vighaṭī does not fall in the Vedic day that "
                                       "began at sunrise on 2026-12-07: that day is 60 ghaṭī 0 vighaṭī long "),
          e.message.endswith("), and the instant of this count rounds to the next sunrise. A birth at or after the "
                             "next sunrise belongs to the next Vedic day.")),
         (ti.RANGE, True, True))
    e = _err(_delhi_input(ghati=60, vighati=0), 330, settings)
    c.eq("RANGE E = L: no <R>", e.message.endswith("). A birth at or after the next sunrise belongs to the next Vedic "
                                                  "day."), True)
    # IK-8 plain decimal notation (E4c fix round 4), accepted under mean24min: New Delhi, upper limb, 2030-06-10 has
    # N - S = 86 400.0486 s, so L = 3600.0020 vighaṭī. E = 60 ghaṭī 1e-7 vighaṭī = 3600.0000001 is below L, and both
    # round to 3600.00, so the count prints as entered: 1e-7 written out is 0.0000001.
    upper = {"core.sunrise.definition": "upperLimbRefracted", ti.UNIT_PATH: ti.MEAN}
    rec = ti.resolve(_delhi_input(vedicDayDate={"year": 2030, "month": 6, "day": 10}, ghati=60, vighati=1e-7), 330,
                     upper)
    c.eq("2030-06-10 day: E < L, and L rounds to 3600.00", 3600 + 1e-7 < rec["day_vighati"] < 3600.005, True)
    pat = (r"^Birth time from iṣṭakāla 60 ghaṭī 0\.0000001 vighaṭī after the sunrise of 2030-06-10 at \d\d:\d\d:\d\d "
           r"\(UTC\+05:30\); mean ghaṭī of 24 min; sunrise: Upper limb, refracted\. Counted from the previous civil "
           r"date's sunrise: the birth on 2030-06-11 is before that day's sunrise\.$")
    c.eq("RESOLVED count as entered, plain decimal", bool(re.match(pat, rec["message"])), True)
    c.done()


# ------------------------------------------------------------------------------------------------- IK-7, IK-8 text


def _delhi_input(**ik):
    base = {"vedicDayDate": {"year": 2026, "month": 12, "day": 7}, "ghati": 10, "vighati": 0}
    base.update(ik)
    return {"ishtakala": base, "place": {"lat": 28.635555555555555, "lon": 77.22444444444444, "elevation": 216,
                                          "tz": "Asia/Kolkata"}}


def _err(inp, off=330, settings=None):
    try:
        ti.resolve(inp, off, settings or {})
    except ti.TimeError as e:
        return e
    return None


def test_validation_ik7():
    """IK-7 checks, their order, and the message texts the spec gives."""
    c = _vec.Checker("IK-7 validation")
    e = _err({"ishtakala": None, "place": {}})
    c.eq("1 no ishtakala", (e.code, e.message), (ti.INVALID_INPUT, 'timeMode "ishtakala" needs input.ishtakala'))
    e = _err(_delhi_input(vedicDayDate={"year": 2026, "month": 13, "day": 1}))
    c.eq("2 month 13", (e.code, e.message),
         (ti.INVALID_INPUT, "ishtakala.vedicDayDate.month 13 out of range 1..12"))
    c.eq("2 2026-02-29 not a date", _err(_delhi_input(vedicDayDate={"year": 2026, "month": 2, "day": 29})).code,
         ti.INVALID_INPUT)
    c.eq("2 2000-02-29 is a date", _err(_delhi_input(vedicDayDate={"year": 2000, "month": 2, "day": 29})), None)
    c.eq("2 1900-02-29 not a date (Gregorian)",
         _err(_delhi_input(vedicDayDate={"year": 1900, "month": 2, "day": 29})).code, ti.INVALID_INPUT)
    c.eq("2 year 2026.5", _err(_delhi_input(vedicDayDate={"year": 2026.5, "month": 1, "day": 1})).code,
         ti.INVALID_INPUT)
    e = _err(_delhi_input(vedicDayDate={"year": 1800, "month": 1, "day": 31}))
    c.eq("2 1800-01-31", (e.code, e.message),
         (ti.DATE_OUT_OF_RANGE, "Date 1800-01-31 is outside the supported range 1800-02-01 .. 2399-11-30"))
    c.eq("2 2399-12-01", _err(_delhi_input(vedicDayDate={"year": 2399, "month": 12, "day": 1})).code,
         ti.DATE_OUT_OF_RANGE)
    c.eq("2 1800-02-01 accepted", _err(_delhi_input(vedicDayDate={"year": 1800, "month": 2, "day": 1})), None)
    for bad in (1.5, -1, float("inf"), float("nan"), True, "3", None, 1000, 1e21, 1e308):
        e = _err(_delhi_input(ghati=bad))
        c.eq("3 ghati %r" % (bad,), e.code if e else None, ti.INVALID_INPUT)
    # step 3's texts (E4c fix round 3: from 0 to 999), with JavaScript's String(x)
    for bad, got in ((1.5, "1.5"), (-1, "-1"), (1000, "1000"), (1e21, "1e+21"), (1e308, "1e+308"),
                     (float("inf"), "Infinity"), (float("nan"), "NaN"), (None, "null")):
        e = _err(_delhi_input(ghati=bad))
        c.eq("3 message %r" % (bad,), e.message, "ishtakala.ghati must be a whole number of ghaṭīs from 0 to 999 "
                                                 "(got %s)" % got)
    c.eq("3 ghati 2.0 is whole", _err(_delhi_input(ghati=2.0)), None)
    # 999 passes step 3 and is refused by IK-5 (a Vedic day is shorter than 120 ghaṭī), its count printed in full
    for g in (120, 999):
        e = _err(_delhi_input(ghati=g, vighati=59.99))
        c.eq("3 ghati %d reaches IK-5" % g, (e.code, e.message.startswith("Iṣṭakāla %d ghaṭī 59.99 vighaṭī does not "
                                                                         "fall in the Vedic day" % g)), (ti.RANGE, True))
        c.eq("3 ghati %d details finite" % g, all(math.isfinite(e.details[k]) for k in
                                                   ("elapsedVighati", "dayVighati", "sunriseJdUt", "nextSunriseJdUt")),
             True)
    for bad in (60, 60.0, -0.001, float("nan"), float("inf"), None, False):
        e = _err(_delhi_input(vighati=bad))
        c.eq("4 vighati %r" % (bad,), e.code if e else None, ti.INVALID_INPUT)
    e = _err(_delhi_input(vighati=60))
    c.eq("4 message", e.message,
         "ishtakala.vighati must be at least 0 and below 60 (got 60); 60 vighaṭī make 1 ghaṭī")
    c.eq("4 vighati 59.999 accepted, never rounded", _err(_delhi_input(vighati=59.999)), None)
    e = _err(_delhi_input(ghati=-1, vighati=99))
    c.eq("order: ghati before vighati", e.message.startswith("ishtakala.ghati"), True)
    inp = _delhi_input()
    inp["place"] = dict(inp["place"], lat=91)
    e = _err(inp)
    c.eq("5 latitude", (e.code, e.message), (ti.INVALID_INPUT, "latitude 91 out of range"))
    inp["place"] = dict(inp["place"], lat=28.6, elevation=float("nan"))
    c.eq("5 elevation NaN", _err(inp).code, ti.INVALID_INPUT)
    inp["place"] = dict(inp["place"], elevation=0, tz=None)
    c.eq("5 tz missing", _err(inp).code, ti.INVALID_INPUT)
    # The texts the spec pins (IK-7 "Messages", E4c reconciliation), exactly.
    exact = [
        ("2 not a date", _delhi_input(vedicDayDate="2026-12-07"),
         "ishtakala.vedicDayDate must be a date {year, month, day}"),
        ("2 year 2026.5 text", _delhi_input(vedicDayDate={"year": 2026.5, "month": 1, "day": 1}),
         "ishtakala.vedicDayDate.year must be an integer (got 2026.5)"),
        ("2 2026-02-29 text", _delhi_input(vedicDayDate={"year": 2026, "month": 2, "day": 29}),
         "ishtakala.vedicDayDate.day 29 out of range 1..28"),
        ("2 2026-04-31 text", _delhi_input(vedicDayDate={"year": 2026, "month": 4, "day": 31}),
         "ishtakala.vedicDayDate.day 31 out of range 1..30"),
        ("2 day 0 text", _delhi_input(vedicDayDate={"year": 2026, "month": 12, "day": 0}),
         "ishtakala.vedicDayDate.day 0 out of range 1..31"),
    ]
    for label, bad_place, text in [
        ("5 place null", None, "input.place must be an object"),
        ("5 longitude", {"lon": -180.5}, "longitude -180.5 out of range"),
        ("5 elevation text", {"elevation": "100"}, "elevation 100 must be a finite number (metres) or null"),
        ("5 elevation NaN", {"elevation": float("nan")}, "elevation NaN must be a finite number (metres) or null"),
        ("5 tz null", {"tz": None}, "input.place.tz must be an IANA zone id string"),
        ("5 tz number", {"tz": 5.5}, "input.place.tz must be an IANA zone id string"),
        ("5 tz empty", {"tz": ""}, 'Unknown IANA time zone ""'),
    ]:
        inp = _delhi_input()
        inp["place"] = None if bad_place is None else dict(inp["place"], **bad_place)
        exact.append((label, inp, text))
    for label, inp, text in exact:
        e = _err(inp)
        c.eq(label, (e.code, e.message) if e else None, (ti.INVALID_INPUT, text))
    inp = _delhi_input()
    inp["place"] = dict(inp["place"], elevation="x", tz=None)
    c.eq("order: elevation before tz", _err(inp).message, "elevation x must be a finite number (metres) or null")
    inp = _delhi_input()
    del inp["place"]["elevation"]
    c.eq("5 elevation missing", _err(inp).message, "elevation undefined must be a finite number (metres) or null")
    # astro-core §4.1 PL-3 (2026-12-09): null is an unknown elevation, read as 0 m: the result equals elevation 0,
    # also under useElevation, where a real height would move the sunrise.
    for use in (False, True):
        st = {"core.sunrise.useElevation": use, "core.sunrise.definition": "discCentreRefracted"}
        a, b, h = _delhi_input(), _delhi_input(), _delhi_input()
        a["place"] = dict(a["place"], elevation=None)
        b["place"] = dict(b["place"], elevation=0)
        ra, rb, rh = (ti.resolve(x, 330, st) for x in (a, b, h))
        c.eq("5 elevation null = 0 m (useElevation %s)" % use, ra, rb)
        # the check has teeth: Delhi's real 216 m moves the refracted sunrise, so the instant, under useElevation
        c.eq("5 elevation 216 m differs (useElevation %s)" % use, ra != rh, use)
    inp = _delhi_input(vighati=99)
    inp["timeKnown"] = False
    c.eq("order: vighati before timeKnown", _err(inp).message.startswith("ishtakala.vighati"), True)
    inp = _delhi_input()
    inp["timeKnown"] = False
    e = _err(inp)
    c.eq("6 timeKnown false", (e.code, e.message), (ti.INVALID_INPUT, 'an iṣṭakāla is a known birth time (timeKnown: '
                                                                     'false cannot be used with timeMode "ishtakala")'))
    inp["timeKnown"] = True
    c.eq("6 timeKnown true accepted", _err(inp), None)
    # 8: a pre-dawn birth entered on 2399-11-30 lands on 2399-12-01
    e = _err(_delhi_input(vedicDayDate={"year": 2399, "month": 11, "day": 30}, ghati=55))
    c.eq("8 echo date out of range", (e.code, e.message),
         (ti.DATE_OUT_OF_RANGE, "The birth falls on 2399-12-01 at this place, outside the supported range "
                                "1800-02-01 .. 2399-11-30"))
    c.eq("8 same day accepted", _err(_delhi_input(vedicDayDate={"year": 2399, "month": 11, "day": 30}, ghati=20)),
         None)
    c.done()


def test_format_and_messages():
    """IK-8 formats (literal spec examples) and the three message templates."""
    c = _vec.Checker("IK-8 text")
    c.eq("G V 52.1875 ghaṭī", ti.format_gv(3131.25), "52 ghaṭī 11.25 vighaṭī")
    c.eq("G V zero", ti.format_gv(0), "0 ghaṭī 0 vighaṭī")
    c.eq("G V dayFraction day", ti.format_gv(3600), "60 ghaṭī 0 vighaṭī")
    c.eq("G V 52:28 1/12", ti.format_gv(3148 + 1.0 / 12), "52 ghaṭī 28.08 vighaṭī")
    c.eq("G V rounds up into the next ghaṭī", ti.format_gv(3599.999), "60 ghaṭī 0 vighaṭī")
    # IK-8 <G> <V> (E4c fix round 3): rounded while Er < Lr, else the count as entered (literal spec examples first)
    c.eq("count 59:59.995 of a dayFraction day", ti.format_count(3599.995, 3600, 59, 59.995), "59 ghaṭī 59.995 vighaṭī")
    c.eq("count 60:5 of a 3601.75 day", ti.format_count(3605, 3601.75, 60, 5), "60 ghaṭī 5 vighaṭī")
    c.eq("count 59:59.99 rounded", ti.format_count(3599.99, 3600, 59, 59.99), "59 ghaṭī 59.99 vighaṭī")
    c.eq("count 59:59.994 rounded", ti.format_count(3599.994, 3600, 59, 59.994), "59 ghaṭī 59.99 vighaṭī")
    c.eq("count 59:59.9999999999 as entered", ti.format_count(59 * 60 + 59.9999999999, 3600, 59, 59.9999999999),
         "59 ghaṭī 59.9999999999 vighaṭī")
    c.eq("count 60:1.745 of a 3601.75 day as entered", ti.format_count(3601.745, 3601.75, 60, 1.745),
         "60 ghaṭī 1.745 vighaṭī")
    c.eq("count 60:1.74 of a 3601.75 day rounded", ti.format_count(3601.74, 3601.75, 60, 1.74), "60 ghaṭī 1.74 vighaṭī")
    c.eq("count 52:28 1/12 rounded", ti.format_count(3148 + 1.0 / 12, 3601.75, 52, 28 + 1.0 / 12),
         "52 ghaṭī 28.08 vighaṭī")
    c.eq("count ints print without .0", ti.format_count(3600.0, 3600.0, 60, 0.0), "60 ghaṭī 0 vighaṭī")
    # IK-8 plain decimal notation (E4c fix round 4): the as-entered count never prints with an exponent. Expected texts
    # are written out by hand from the decimal value of each literal (1e-7 = 0.0000001: seven places, the last a 1).
    c.eq("count 999:1e-7 refused (E > L), as entered", ti.format_count(999 * 60 + 1e-7, 3601.75, 999, 1e-7),
         "999 ghaṭī 0.0000001 vighaṭī")
    c.eq("count 61:1e-7 refused (E > L), as entered", ti.format_count(61 * 60 + 1e-7, 3601.75, 61, 1e-7),
         "61 ghaṭī 0.0000001 vighaṭī")
    c.eq("count 60:1e-7 of a dayFraction day (E > L, Er = Lr)", ti.format_count(3600 + 1e-7, 3600, 60, 1e-7),
         "60 ghaṭī 0.0000001 vighaṭī")
    c.eq("count 60:1e-7 accepted in a day of 3600.003 (E < L, Er = Lr)",
         ti.format_count(3600 + 1e-7, 3600.003, 60, 1e-7), "60 ghaṭī 0.0000001 vighaṭī")
    c.eq("count 61:59.996 refused, as typed (not 62:0)", ti.format_count(61 * 60 + 59.996, 3601.75, 61, 59.996),
         "61 ghaṭī 59.996 vighaṭī")
    for x, want in ((1e-7, "0.0000001"), (1.5e-7, "0.00000015"), (1.234e-10, "0.0000000001234"),
                    (9.99999999999999e-7, "0.000000" + "9" * 15), (1e-6, "0.000001"), (59.995, "59.995"),
                    (59.9999999999, "59.9999999999"), (0.0, "0"), (-0.0, "0"), (999, "999"), (60.0, "60"),
                    (0.5, "0.5"), (5e-324, "0." + "0" * 323 + "5")):
        c.eq("plain_decimal %r" % (x,), ti.plain_decimal(x), want)
    # property sweep: every vighati magnitude from the smallest subnormal to 59.99…: no exponent, no redundant zero,
    # and the text reads back as the same double
    plain = re.compile(r"^(0|[1-9]\d*)(\.\d*[1-9])?$")
    xs = [5e-324, 2.2250738585072014e-308, 59.99999999999999] + [m * 10.0 ** e for e in range(-320, 2)
                                                                   for m in (1.0, 1.5, 3.0000000000000004, 5.9)]
    bad = [x for x in xs if 0 <= x < 60 and not (plain.match(ti.plain_decimal(x))
                                                  and float(ti.plain_decimal(x)) == x)]
    c.eq("plain_decimal sweep (%d values)" % len(xs), bad, [])
    # JavaScript Number::toString (ECMA-262 §6.1.6.1.20): the decimal / exponent switches at 1e21 and 1e-7
    for x, want in ((1e21, "1e+21"), (1e308, "1e+308"), (1e20, "100000000000000000000"), (1.5e300, "1.5e+300"),
                    (123456789012345680000.0, "123456789012345680000"), (1e-7, "1e-7"), (1.5e-7, "1.5e-7"),
                    (1e-6, "0.000001"), (0.00001, "0.00001"), (59.9999999999, "59.9999999999"), (-0.0, "0"),
                    (-1.5, "-1.5"), (2.0, "2"), (1000, "1000"), (0.1 + 0.2, "0.30000000000000004")):
        c.eq("js_str %r" % (x,), ti.js_str(x), want)
    c.eq("offset +05:30", ti.format_offset(330), "UTC+05:30")
    c.eq("offset −00:25:21", ti.format_offset(-(25 + 21 / 60.0)), "UTC−00:25:21")
    c.eq("offset +01:00:14", ti.format_offset(60 + 14 / 60.0), "UTC+01:00:14")
    rec = ti.resolve(_pipeline_input(VEC["E4c-P2"]), 330, flat(VEC["E4c-P2"]["input"]["settings"]))
    pat = (r"^Birth time from iṣṭakāla 52 ghaṭī 28\.08 vighaṭī after the sunrise of 2026-12-07 at 07:00:\d\d "
           r"\(UTC\+05:30\); mean ghaṭī of 24 min; sunrise: Upper limb, refracted\. Counted from the previous civil "
           r"date's sunrise: the birth on 2026-12-08 is before that day's sunrise\.$")
    c.eq("RESOLVED message (P2)", bool(re.match(pat, rec["message"])), True)
    rec = ti.resolve(_pipeline_input(VEC["E4c-P1"]), 330, flat(VEC["E4c-P1"]["input"]["settings"]))
    c.eq("RESOLVED same day has no continuation", rec["message"].endswith("sunrise: Upper limb, refracted."), True)
    e = _err(_pipeline_input(VEC["E4c-P5"]), 330, flat(VEC["E4c-P5"]["input"]["settings"]))
    pat = (r"^Iṣṭakāla 60 ghaṭī 0 vighaṭī does not fall in the Vedic day that began at sunrise on 2026-12-07: that "
           r"day is 60 ghaṭī 0 vighaṭī long \(sunrise 07:00:\d\d, next sunrise 2026-12-08 07:01:\d\d\)\. A birth at "
           r"or after the next sunrise belongs to the next Vedic day\.$")
    c.eq("RANGE message (P5, dayFraction)", bool(re.match(pat, e.message)), True)
    c.eq("RANGE details", sorted(e.details), sorted(["vedicDayDate", "ghati", "vighati", "ghatiUnit",
                                                     "sunriseDefinition", "elapsedVighati", "dayVighati",
                                                     "sunriseJdUt", "nextSunriseJdUt"]))
    e = _err(_pipeline_input(VEC["E4c-P11"]), 60, flat(VEC["E4c-P11"]["input"]["settings"]))
    c.eq("POLAR sunrise message", e.message, "No sunrise at this place on 2026-12-07 (sunrise: Upper limb, "
                                             "refracted), so an iṣṭakāla cannot be counted from it. Enter the clock "
                                             "time instead.")
    c.eq("POLAR sunrise details (no clock sunrise)",
         {k: e.details[k] for k in ("missing", "clockSunriseJdUt", "clockSunriseKind", "suggestedVedicDayDate")},
         {"missing": "sunrise", "clockSunriseJdUt": None, "clockSunriseKind": None, "suggestedVedicDayDate": None})
    e = _err(_pipeline_input(VEC["E4c-P18"]), 180, flat(VEC["E4c-P18"]["input"]["settings"]))
    pat = (r"^The sunrise at this place at 23:0\d:\d\d on 2020-07-07 \(sunrise: Hindu \(disc centre, no refraction\)\) "
           r"begins the Vedic day of 2020-07-08: the clock here runs behind local mean time, by which that sunrise is "
           r"on 2020-07-08\. No Vedic day is named for 2020-07-07\. To count an iṣṭakāla from that sunrise, enter "
           r"2020-07-08; otherwise enter the clock time instead\.$")
    c.eq("POLAR sunrise message, kind (a) (P18)", bool(re.match(pat, e.message)), True)
    rec = ti.resolve(dict(_pipeline_input(VEC["E4c-P18"]),
                          ishtakala={"vedicDayDate": {"year": 2020, "month": 7, "day": 8}, "ghati": 0, "vighati": 0}),
                     180, flat(VEC["E4c-P18"]["input"]["settings"]))
    c.eq("kind (a): entering the suggested date gives that very sunrise", rec["jd_ut"], e.details["clockSunriseJdUt"])
    e = _err(_pipeline_input(VEC["E4c-P19"]), 420, flat(VEC["E4c-P19"]["input"]["settings"]))
    pat = (r"^The sunrise at this place at 01:07:\d\d on 2031-05-24 \(sunrise: Hindu \(disc centre, no refraction\)\) "
           r"begins the Vedic day of 2031-05-24, but it falls before local mean midnight, and this app dates sunrises "
           r"by local mean time, so 2031-05-24 has no sunrise of record from which to count an iṣṭakāla\. Enter the "
           r"clock time instead\.$")
    c.eq("POLAR sunrise message, kind (b) (P19)", bool(re.match(pat, e.message)), True)
    e = _err(_pipeline_input(VEC["E4c-P12"]), 60, flat(VEC["E4c-P12"]["input"]["settings"]))
    c.eq("POLAR nextSunrise message", e.message,
         "No next sunrise after the sunrise of 2026-11-27 at this place (sunrise: Upper limb, refracted), so that "
         "Vedic day has no length to check an iṣṭakāla against. Enter the clock time instead.")
    c.done()


def _iso_ms(iso):
    """'1878-12-31T22:47:48Z' -> ms since 1970-01-01T00:00Z (whole seconds)."""
    return calendar.timegm(time.strptime(iso, "%Y-%m-%dT%H:%M:%SZ")) * 1000


def test_historical_zone_notice():
    """IK-8 TIME_HISTORICAL_ZONE (E4c fix round 1). E4b's external vectors E4b-ZR2-01 (Amsterdam 1937-01-15 12:00,
    runtime offset 0, UTC 12:00:00Z) and E4b-ZR2-11 (Stockholm 1890-06-01 12:00, the birthplace's mean time
    4 x 18.06871 min, UTC 10:47:43.510Z; SET +1:00:14 from TZ-BZ), each entered as an iṣṭakāla from the sunrise of its
    own Vedic day. The zone rows (table ZR-T1, BACKZONE_LEGAL) are given, as the oracle holds no zone data; the texts
    are the IK-8 template."""
    c = _vec.Checker("IK-8 TIME_HISTORICAL_ZONE")
    astro.init()
    version = "2026e"  # any zoneRules.version: the text must carry the one given
    SET = {"name": "Swedish Time", "abbr": "SET", "offset_minutes": 60 + 14 / 60.0, "territory": "Sweden",
           "start": "1879-01-01", "end": "1900-01-01", "act": "law SFS 1878:14",
           "from_ms": _iso_ms("1878-12-31T22:47:48Z"), "until_ms": _iso_ms("1899-12-31T22:59:46Z")}

    def text(name, main):
        return ("Before 1970 the runtime's tz data (tzdata %s, ICU) gives %s the history of %s. IANA's backzone file "
                "keeps a separate, less reliable history for %s. The iṣṭakāla instant is counted from the sunrise and "
                "does not depend on it, but the clock times shown for the birth and the sunrise do; check the time "
                "standard on the birth record before comparing them with it." % (version, name, main, name))

    def round_trip(lat, lon, off, utc, zone_notice, settings=None):
        _tt, t0 = swe.utc_to_jd(utc[0], utc[1], utc[2], utc[3], utc[4], utc[5], swe.GREG_CAL)
        sky = ti.Sky(lat, lon, 0.0, 0, ti.SunSettings())
        S0 = sky.vedic_day_at(t0)["sunrise"]
        D = ti.echo(S0, off)[:3]
        E0 = (t0 - S0) * 3600
        g = math.floor(E0 / 60)
        inp = {"ishtakala": {"vedicDayDate": {"year": D[0], "month": D[1], "day": D[2]}, "ghati": g,
                             "vighati": E0 - 60 * g},
               "place": {"lat": lat, "lon": lon, "elevation": 0, "tz": zone_notice["name"] if zone_notice else "X"}}
        return ti.resolve(inp, off, settings or {}, zone_notice=zone_notice)

    ams = {"name": "Europe/Amsterdam", "main": "Europe/Brussels", "version": version, "legal": None}
    rec = round_trip(52.37403, 4.88969, 0, (1937, 1, 15, 12, 0, 0.0), ams)
    c.eq("Amsterdam echo = clock entry", rec["wall"], (1937, 1, 15, 12, 0, 0))
    c.eq("Amsterdam: one notice", [n["code"] for n in rec["notices"]], ["TIME_HISTORICAL_ZONE"])
    n = rec["notices"][0]
    c.eq("Amsterdam message", n["message"], text("Europe/Amsterdam", "Europe/Brussels"))
    c.eq("Amsterdam severity and source", (n["severity"], n["source"]), ("info", "astro-core §4.7"))
    c.eq("Amsterdam data", n["data"], {"zone": "Europe/Amsterdam", "mainDataZone": "Europe/Brussels",
                                       "tzdataVersion": version, "source": "runtime-icu"})

    sto = {"name": "Europe/Stockholm", "main": "Europe/Berlin", "version": version, "legal": SET}
    rec = round_trip(59.32938, 18.06871, 4 * 18.06871, (1890, 6, 1, 10, 47, 43.510), sto)
    c.eq("Stockholm echo = clock entry", rec["wall"], (1890, 6, 1, 12, 0, 0))
    n = rec["notices"][0]
    # 10:47:43.510Z + 1:00:14 = 11:47:57.510, seconds truncated (hand arithmetic)
    c.eq("Stockholm message", n["message"],
         text("Europe/Stockholm", "Europe/Berlin") + " Its backzone history gives Swedish Time (SET +01:00:14), the "
         "legal time of Sweden from 1879-01-01 to 1900-01-01 (law SFS 1878:14): on that clock the birth was at "
         "11:47:57 on 1890-06-01.")
    c.eq("Stockholm severity", n["severity"], "info")
    c.eq("Stockholm data", (n["data"]["legalOffsetMinutes"], n["data"]["legalWall"]),
         (60 + 14 / 60.0, "1890-06-01T11:47:57"))

    # the entry holds t but the echo's offset is already SET (|o - g| < 0.5 min): no reading, the offset still in data
    u = _iso_ms("1890-06-01T10:47:43Z")
    n = ti.historical_zone_notice(sto, u, u, 60 + 14 / 60.0)[0]
    c.eq("SET clock: no continuation", n["message"], text("Europe/Stockholm", "Europe/Berlin"))
    c.eq("SET clock: legalOffsetMinutes only", sorted(n["data"]), sorted(["zone", "mainDataZone", "tzdataVersion",
                                                                         "source", "legalOffsetMinutes"]))
    # not raised: from 1970, outside ZR-T1, setting off
    c.eq("1970-01-01T00:00Z itself: none", ti.historical_zone_notice(ams, 0, 0, 0), [])
    c.eq("one ms before 1970: raised", len(ti.historical_zone_notice(ams, -1, -1, 0)), 1)
    # E4c fix round 6: the sunrise S is tested (S < E), the birth t is not: a birth from 1970 on counted from a sunrise
    # before it is raised; a sunrise at 1970 itself is not
    c.eq("sunrise before 1970, birth after: raised", len(ti.historical_zone_notice(ams, -1, 3600000, 0)), 1)
    c.eq("sunrise at 1970, birth after: none", ti.historical_zone_notice(ams, 0, 3600000, 0), [])
    c.eq("not a ZR-T1 name: none", round_trip(52.37403, 4.88969, 0, (1937, 1, 15, 12, 0, 0.0), None)["notices"], [])
    c.eq("setting off: none", round_trip(52.37403, 4.88969, 0, (1937, 1, 15, 12, 0, 0.0), ams,
                                         {ti.HISTORICAL_ZONE_PATH: False})["notices"], [])
    c.done()


def test_historical_zone_notice_standard_and_legacy():
    """IK-8 (E4c fix round 5, the E4b fix-round-3 request): ZR-2's bound E, the BACKZONE_STANDARD sentence, the birth's
    reading on the standard clock, and ZR-6's TIME_LEGACY_ZONE_ID, on the iṣṭakāla path. Births: E4b's external vectors
    E4b-ZR2-27 (WET 1975-01-01 12:00 at Lisbon, runtime +1:00, UTC 11:00:00Z) and E4b-ZR6-01 (NST at St. John's,
    ICU's Pacific/Auckland +12:00, UTC 1975-06-01T00:00:00Z), read from E4b.json. Offsets: zdump -v of TZ-MAIN 2026f
    Europe/Lisbon (CET +1:00 1966-10-02 .. 1976-09-26; WEST +1:00 1980-04-06T01:00Z .. 09-28T01:00Z; CEST +2:00
    1993-03-28T01:00Z .. 09-26T01:00Z) and of TZ-BZ 2026f WET compiled with zic (+0:00, +1:00 inside the EU summer
    intervals, each at 01:00Z, listed in ZR-2)."""
    c = _vec.Checker("IK-8 standard name and legacy id")
    astro.init()
    version = "2026e"
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E4b.json"), encoding="utf-8") as f:
        fx = {v["id"]: v for v in json.load(f)["vectors"]}
    # ZR-2's EU summer intervals (zdump of TZ-BZ WET), 1977 .. 1996, each from and until 01:00Z
    eu = [("1977-04-03", "1977-09-25"), ("1978-04-02", "1978-10-01"), ("1979-04-01", "1979-09-30"),
          ("1980-04-06", "1980-09-28"), ("1981-03-29", "1981-09-27"), ("1982-03-28", "1982-09-26"),
          ("1983-03-27", "1983-09-25"), ("1984-03-25", "1984-09-30"), ("1985-03-31", "1985-09-29"),
          ("1986-03-30", "1986-09-28"), ("1987-03-29", "1987-09-27"), ("1988-03-27", "1988-09-25"),
          ("1989-03-26", "1989-09-24"), ("1990-03-25", "1990-09-30"), ("1991-03-31", "1991-09-29"),
          ("1992-03-29", "1992-09-27"), ("1993-03-28", "1993-09-26"), ("1994-03-27", "1994-09-25"),
          ("1995-03-26", "1995-09-24"), ("1996-03-31", "1996-10-27")]
    wet = {"name": "WET", "main": "Europe/Lisbon", "version": version, "until_ms": _iso_ms("1996-03-31T01:00:00Z"),
           "legal": None,
           "standard": {"name": "WET", "std_minutes": 0, "summer_text": ("European summer time", "from 1977"),
                        "summer": [(_iso_ms(a + "T01:00:00Z"), _iso_ms(b + "T01:00:00Z")) for a, b in eu]}}
    cet = {"name": "CET", "main": "Europe/Brussels", "version": version, "legal": None,
           "standard": {"name": "CET", "std_minutes": 60,
                        "summer_text": ("Central European summer time", "in 1916–1918 and 1940–1945"),
                        "summer": [(_iso_ms("1940-04-01T01:00:00Z"), _iso_ms("1942-11-02T01:00:00Z"))]}}
    lead = ("Before 1996-03-31 the runtime's tz data (tzdata %s, ICU) gives WET the history of Europe/Lisbon. IANA's "
            "backzone file defines WET as the fixed standard time UTC+00:00 (with European summer time, UTC+01:00, "
            "from 1977), extended to every date, which tzdb calls ahistorical. The iṣṭakāla instant is counted from "
            "the sunrise and does not depend on it, but the clock times shown for the birth and the sunrise do; check "
            "the time standard on the birth record before comparing them with it." % version)

    def ik_of(lat, lon, off, utc, zone_notice=None, legacy=None, tz="X"):
        """The clock birth at UTC `utc`, entered as an iṣṭakāla from the sunrise of its own Vedic day (k = 0)."""
        _tt, t0 = swe.utc_to_jd(utc[0], utc[1], utc[2], utc[3], utc[4], utc[5], swe.GREG_CAL)
        sky = ti.Sky(lat, lon, 0.0, 0, ti.SunSettings())
        S0 = sky.vedic_day_at(t0)["sunrise"]
        D = ti.echo(S0, off)[:3]
        E0 = (t0 - S0) * 3600
        g = math.floor(E0 / 60)
        inp = {"ishtakala": {"vedicDayDate": {"year": D[0], "month": D[1], "day": D[2]}, "ghati": g,
                             "vighati": E0 - 60 * g},
               "place": {"lat": lat, "lon": lon, "elevation": 0, "tz": tz}}
        return ti.resolve(inp, off, {}, zone_notice=zone_notice, legacy=legacy)

    v = fx["E4b-ZR2-27"]
    lat, lon = v["input"]["place"]["lat"], v["input"]["place"]["lon"]
    c.eq("E4b-ZR2-27 clock", (v["expected"]["offsetMinutes"], v["expected"]["utcIso"]),
         (60, "1975-01-01T11:00:00.000Z"))
    rec = ik_of(lat, lon, 60, (1975, 1, 1, 11, 0, 0.0), wet, tz="WET")
    c.eq("WET 1975 echo = clock entry", rec["wall"], (1975, 1, 1, 12, 0, 0))
    c.eq("WET 1975: one notice", [n["code"] for n in rec["notices"]], ["TIME_HISTORICAL_ZONE"])
    n = rec["notices"][0]
    c.eq("WET 1975 message", n["message"],
         lead + " On WET (UTC+00:00 at that instant) the birth was at 11:00:00 on 1975-01-01.")
    c.eq("WET 1975 severity", n["severity"], "info")
    c.eq("WET 1975 data", n["data"], {"zone": "WET", "mainDataZone": "Europe/Lisbon", "tzdataVersion": version,
                                      "source": "runtime-icu", "standardOffsetMinutes": 0,
                                      "standardWall": "1975-01-01T11:00:00"})
    # 1993-07-01 12:00 at Lisbon: CEST +2:00 (10:00Z); TZ-BZ WET is in summer time, +1:00, so 11:00:00
    rec = ik_of(lat, lon, 120, (1993, 7, 1, 10, 0, 0.0), wet, tz="WET")
    n = rec["notices"][0]
    c.eq("WET 1993 summer reading", n["message"],
         lead + " On WET (UTC+01:00 at that instant) the birth was at 11:00:00 on 1993-07-01.")
    c.eq("WET 1993 data", (n["data"]["standardOffsetMinutes"], n["data"]["standardWall"]), (60, "1993-07-01T11:00:00"))
    # 1980-07-01 12:00: Lisbon WEST +1:00 = TZ-BZ WEST +1:00, so the sentence and no reading
    rec = ik_of(lat, lon, 60, (1980, 7, 1, 11, 0, 0.0), wet, tz="WET")
    n = rec["notices"][0]
    c.eq("WET 1980: no reading", n["message"], lead)
    c.eq("WET 1980: standardOffsetMinutes, no standardWall", (n["data"]["standardOffsetMinutes"],
                                                              "standardWall" in n["data"]), (60, False))
    # the bound E: one ms before 1996-03-31T01:00Z raised, at it none
    u = _iso_ms("1996-03-31T01:00:00Z")
    c.eq("WET: one ms before E raised", len(ti.historical_zone_notice(wet, u - 1, u - 1, 60)), 1)
    c.eq("WET: at E none", ti.historical_zone_notice(wet, u, u, 60), [])
    # E4c fix round 6 (S < E): sunrise 1 ms before E and the birth 20 h later is raised, with s keyed on the birth
    # (+1:00, TZ-BZ WEST from E, the applied +1:00: no reading); a sunrise at E is not
    n = ti.historical_zone_notice(wet, u - 1, u + 72000000, 60)
    c.eq("WET: sunrise before E, birth after: raised, no reading", [x["message"] for x in n], [lead])
    c.eq("WET: data keyed on the birth", (n[0]["data"]["standardOffsetMinutes"], "standardWall" in n[0]["data"]),
         (60, False))
    c.eq("WET: sunrise at E: none", ti.historical_zone_notice(wet, u, u + 72000000, 60), [])
    # CET (E = 1970) in Brussels 1965: +1:00 on both clocks, the sentence, Before 1970, no reading
    u1965 = _iso_ms("1965-01-15T11:00:00Z")
    n = ti.historical_zone_notice(cet, u1965, u1965, 60)[0]
    c.eq("CET 1965 message", n["message"],
         "Before 1970 the runtime's tz data (tzdata %s, ICU) gives CET the history of Europe/Brussels. IANA's backzone "
         "file defines CET as the fixed standard time UTC+01:00 (with Central European summer time, UTC+02:00, in "
         "1916–1918 and 1940–1945), extended to every date, which tzdb calls ahistorical. The iṣṭakāla instant is "
         "counted from the sunrise and does not depend on it, but the clock times shown for the birth and the sunrise "
         "do; check the time standard on the birth record before comparing them with it." % version)
    c.eq("CET 1970 itself: none", ti.historical_zone_notice(cet, 0, 0, 60), [])

    # ZR-6 on the iṣṭakāla path: E4b-ZR6-01's warning, text, severity and data
    v = fx["E4b-ZR6-01"]
    legacy = {"id": v["input"]["place"]["tz"], "zone": v["expected"]["data"]["TIME_LEGACY_ZONE_ID"]["zone"]}
    rec = ik_of(v["input"]["place"]["lat"], v["input"]["place"]["lon"], 720, (1975, 6, 1, 0, 0, 0.0), legacy=legacy,
                tz="NST")
    c.eq("NST: one notice", [n["code"] for n in rec["notices"]], ["TIME_LEGACY_ZONE_ID"])
    n = rec["notices"][0]
    c.eq("NST message", n["message"], v["expected"]["message"]["TIME_LEGACY_ZONE_ID"])
    c.eq("NST severity", n["severity"], v["expected"]["severity"]["TIME_LEGACY_ZONE_ID"])
    c.eq("NST data", n["data"], v["expected"]["data"]["TIME_LEGACY_ZONE_ID"])
    c.eq("NST source", n["source"], "astro-core §4.7")
    # ZR-5's order when both apply (no legacy id is a ZR-T1 name; the order is checked with a synthetic pair)
    rec = ik_of(lat, lon, 60, (1975, 1, 1, 11, 0, 0.0), wet, legacy={"id": "XST", "zone": "Europe/Lisbon"}, tz="XST")
    c.eq("order: legacy id, then historical zone", [n["code"] for n in rec["notices"]],
         ["TIME_LEGACY_ZONE_ID", "TIME_HISTORICAL_ZONE"])
    c.done()


def test_territory_legal_notice():
    """IK-8 TIME_TERRITORY_LEGAL_TIME (owner ruling 3, 2026-12-08; AC §4.4 LM-10 "Applied legal time"): a birth on a
    territory's legal clock, entered as an iṣṭakāla, echoes on that clock, with an info note naming the law and the
    birth's reading on the zone's own clock. Births: E4b's external vectors E4b-R3-01 (Belfast 1900-06-01 12:00 DMT,
    UTC 12:25:21Z), E4b-R3-12 (Strasbourg 1900-06-01 12:00 CET, UTC 11:00Z) and E4b-R3-13 (Metz 1917-07-01 12:00 CEST,
    UTC 10:00Z), read from E4b.json; <S> is the law sentence of their clock-path notes. The zone's own readings: zdump -v
    of TZ-MAIN 2026f Europe/London (GMT +0:00 in 1900) and Europe/Paris (WEST +1:00 1917-03-24T23:00Z .. 10-07T23:00Z;
    PMT +0:09:21 in 1900), and the birthplace's mean time 4 x 7.74553 min at Strasbourg (GN). Each birth's sunrise is
    on the same legal clock at the same offset (Dublin Mean Time all year; CET, and CEST from 1917-04-16 to 09-17), so
    the resolve path's note reads "at the sunrise and the birth" (fix of 2026-12-08); a call without a sunrise, as the
    unknown-time record makes, keeps "at the birth"."""
    c = _vec.Checker("IK-8 territory legal time")
    astro.init()
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E4b.json"), encoding="utf-8") as f:
        fx = {v["id"]: v for v in json.load(f)["vectors"]}
    cases = [
        ("E4b-R3-01", "Dublin time", 0, "Great Britain's time", "12:25:21 on 1900-06-01"),
        ("E4b-R3-12", "German time", 4 * 7.74553, "the birthplace's mean time", "11:30:58 on 1900-06-01"),
        ("E4b-R3-13", "German time", 60, "France's time", "11:00:00 on 1917-07-01"),
    ]
    for vid, legal_name, h, zone_name, reading in cases:
        v = fx[vid]
        p = v["input"]["place"]
        o = v["expected"]["offsetMinutes"]
        sentence = v["expected"]["message"]["TIME_TERRITORY_LEGAL_TIME"].split(": ")[0]
        territory = {"id": v["expected"]["data"]["TIME_TERRITORY_LEGAL_TIME"]["territory"], "sentence": sentence,
                     "legal_name": legal_name, "zone_minutes": h, "zone_name": zone_name}
        u = v["expected"]["utcIso"]
        _tt, t0 = swe.utc_to_jd(int(u[0:4]), int(u[5:7]), int(u[8:10]), int(u[11:13]), int(u[14:16]),
                                float(u[17:23]), swe.GREG_CAL)
        sky = ti.Sky(p["lat"], p["lon"], 0.0, 0, ti.SunSettings())
        S0 = sky.vedic_day_at(t0)["sunrise"]
        D = ti.echo(S0, o)[:3]
        E0 = (t0 - S0) * 3600
        g = math.floor(E0 / 60)
        inp = {"ishtakala": {"vedicDayDate": {"year": D[0], "month": D[1], "day": D[2]}, "ghati": g,
                             "vighati": E0 - 60 * g},
               "place": {"lat": p["lat"], "lon": p["lon"], "elevation": 0, "tz": p["tz"]}}
        rec = ti.resolve(inp, o, {}, territory=territory)
        c.eq("%s echo = the clock entry" % vid, rec["wall_iso"], v["input"]["dateTime"])
        c.eq("%s notices" % vid, [n["code"] for n in rec["notices"]], ["TIME_TERRITORY_LEGAL_TIME"])
        n = rec["notices"][0]
        c.eq("%s message" % vid, n["message"],
             "%s: the clock times shown are %s (%s at the sunrise and the birth). On %s (%s at that instant) the birth "
             "was at %s." % (sentence, legal_name, ti.format_offset(o), zone_name, ti.format_offset(h), reading))
        c.eq("%s severity, source" % vid, (n["severity"], n["source"]), ("info", "astro-core §4.4"))
        c.eq("%s data" % vid, n["data"], {"territory": territory["id"], "position": "inside", "offsetMinutes": o,
                                           "legalApplied": True, "zoneOffsetMinutes": h,
                                           "sunriseOffsetMinutes": o, "legalAtSunrise": True, "legalAtBirth": True,
                                           "zoneWall": "%sT%s" % (reading[-10:], reading[:8])})
        # without a sunrise (the unknown-time record's call), the note names the birth alone
        n0 = ti.territory_legal_notice(territory, ti.utc_ms_of(rec["jd_ut"]), o)[0]
        c.eq("%s message without a sunrise" % vid, n0["message"],
             "%s: the clock times shown are %s (%s at the birth). On %s (%s at that instant) the birth was at %s."
             % (sentence, legal_name, ti.format_offset(o), zone_name, ti.format_offset(h), reading))
        c.eq("%s data without a sunrise" % vid, "sunriseOffsetMinutes" in n0["data"], False)
    # within half a minute of the legal offset, no reading; no territory, no notice
    n = ti.territory_legal_notice({"id": "IRELAND", "sentence": "S", "legal_name": "Dublin time", "zone_minutes": -25.35 + 0.4,
                                   "zone_name": "Z"}, 0, -25.35)
    c.eq("no reading within 0.5 min", (n[0]["message"], "zoneWall" in n[0]["data"]),
         ("S: the clock times shown are Dublin time (UTC−00:25:21 at the birth).", False))
    c.eq("no territory", ti.territory_legal_notice(None, 0, 60), [])
    c.done()


def test_polar_note_messages():
    """IK-3 polar note and IK-8: S is dated by local mean time, so on the clock it can lie on the civil date before
    vedicDayDate. The messages then name the sunrise's own civil date; the previous-date sentence is judged against
    vedicDayDate. Every expected value is the spec's own IK-3 example (66.6° N, 18.95508° E, hinduGeometric,
    vedicDayDate 2026-06-25)."""
    c = _vec.Checker("IK-3 polar note")

    def inp(day, g, v, tz):
        return {"ishtakala": {"vedicDayDate": {"year": 2026, "month": 6, "day": day}, "ghati": g, "vighati": v},
                "place": {"lat": 66.6, "lon": 18.95508, "elevation": 0, "tz": tz}}

    head = "Birth time from iṣṭakāla 0 ghaṭī %d vighaṭī after the sunrise of 2026-06-25 at %s; mean ghaṭī of 24 min; " \
           "sunrise: Hindu (disc centre, no refraction)."
    # The clock UTC+1 (Etc/GMT-1): the sunrise is at 23:52:33 on 2026-06-24.
    r18 = ti.resolve(inp(25, 0, 18, "Etc/GMT-1"), 60)
    c.eq("UTC+1, 18 vighaṭī: echo 23:59:45 on 06-24", tuple(r18["wall"]), (2026, 6, 24, 23, 59, 45))
    c.eq("UTC+1, 18 vighaṭī: message", r18["message"], head % (18, "23:52:33 on 2026-06-24 (UTC+01:00)"))
    c.eq("UTC+1, 18 vighaṭī: no previous-date sentence", r18["counted_from_previous_civil_date"], False)
    r30 = ti.resolve(inp(25, 0, 30, "Etc/GMT-1"), 60)
    c.eq("UTC+1, 30 vighaṭī: echo 00:04:33 on 06-25", tuple(r30["wall"]), (2026, 6, 25, 0, 4, 33))
    c.eq("UTC+1, 30 vighaṭī: message (birth on vedicDayDate: no sentence)", r30["message"],
         head % (30, "23:52:33 on 2026-06-24 (UTC+01:00)"))
    c.eq("UTC+1, 30 vighaṭī: countedFromPreviousCivilDate", r30["counted_from_previous_civil_date"], False)
    c.close("UTC+1: N - S = 24.128 h", (r30["next_sunrise"] - r30["sunrise"]) * 24, 24.128, 0.0005)
    c.eq("UTC+1: N at 00:00:14 on 2026-06-26 (the clock date 06-25 has no sunrise)", tuple(ti.echo(r30["next_sunrise"], 60)),
         (2026, 6, 26, 0, 0, 14))
    # Europe/Oslo (CEST, UTC+2): the same sunrise is at 00:52:33 on 2026-06-25, and the dates agree.
    o30 = ti.resolve(inp(25, 0, 30, "Europe/Oslo"), 120)
    c.eq("UTC+2: same instant", o30["jd_ut"], r30["jd_ut"])
    c.eq("UTC+2: message", o30["message"], head % (30, "00:52:33 (UTC+02:00)"))
    c.eq("UTC+2: no previous-date sentence", o30["counted_from_previous_civil_date"], False)
    # RANGE: 'sunrise <HH:MM:SS>' reads 'sunrise <YYYY-MM-DD HH:MM:SS>' when the dates differ.
    e = _err(inp(25, 61, 0, "Etc/GMT-1"), 60)
    pat = (r"^Iṣṭakāla 61 ghaṭī 0 vighaṭī does not fall in the Vedic day that began at sunrise on 2026-06-25: that day "
           r"is 60 ghaṭī 19\.\d+ vighaṭī long \(sunrise 2026-06-24 23:52:33, next sunrise 2026-06-2[56] \d\d:\d\d:\d\d\)\. "
           r"A birth at or after the next sunrise belongs to the next Vedic day\.$")
    c.eq("UTC+1 RANGE message names the sunrise's date", (e.code, bool(re.match(pat, e.message))), (ti.RANGE, True))
    e = _err(inp(25, 61, 0, "Europe/Oslo"), 120)
    c.eq("UTC+2 RANGE message has no sunrise date", bool(re.search(r"\(sunrise 00:52:33, next sunrise ", e.message)),
         True)
    c.done()


def test_julday_conversion_echo():
    """IK-8: the instant does not depend on core.time.jdConversion; only the echo does (by < 1 s)."""
    c = _vec.Checker("IK-8 jdConversion")
    vec = VEC["E4c-P2"]
    s = flat(vec["input"]["settings"])
    a = ti.resolve(_pipeline_input(vec), 330, s)
    b = ti.resolve(_pipeline_input(vec), 330, dict(s, **{"core.time.jdConversion": "julday"}))
    c.eq("same jdUt", a["jd_ut"], b["jd_ut"])
    c.close("echo within 1 s (s)", (ti.utc_ms_of(a["jd_ut"]) - ti.utc_ms_of(b["jd_ut"], "julday")) / 1000.0, 0.0, 1.0)
    c.close("utcToJd inversion round trip (ms)", ti.utc_ms_of(ti.clock_jd_ut(1765150000123.0)), 1765150000123.0, 0.1)
    c.done()


# ------------------------------------------------------------------------------------------------- IK-9 section


def _section(case):
    """One "time-ext" section exactly as dump.py computes it (ΔT fixed to the case's, calc patch in scope)."""
    fn, supported = dump._resolve("time-ext")
    swe.set_delta_t_userdef(case["delta_t"])
    try:
        with dump_settings.case_scope(case):
            dump_settings.check(case, supported)
            return fn(case)
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
        astro.init()


def _case(cid, y, m, d, hour_local, lat, lon, tz, patch=None):
    jd = swe.julday(y, m, d, hour_local - tz, swe.GREG_CAL)
    c = {"id": cid, "jd_ut": jd, "lat": lat, "lon": lon, "alt": 0.0, "tz_offset_hours": tz, "delta_t": swe.deltat(jd)}
    if patch:
        c["dump_settings"] = {"calc": patch}
    return c


UPPER = {"core": {"sunrise": {"definition": "upperLimbRefracted"}}}
CASES = [
    _case("ujjain-j2000", 2000, 1, 1, 17.5, 23.1765, 75.7885, 5.5),
    _case("mumbai-0400", 2025, 6, 22, 4.0, 19.0760, 72.8777, 5.5),
    _case("delhi-upper", 2026, 12, 8, 4.0, 28.635555555555555, 77.22444444444444, 5.5, UPPER),
    _case("apia", 2026, 12, 7, 9.25, -13.833333333333334, -171.76666666666668, 13.0, UPPER),
    _case("sydney", 2025, 6, 21, 23.9, -33.8688, 151.2093, 10.0),
    _case("oslo-66", 2025, 12, 21, 12.0, 66.0, 10.0, 1.0),
    _case("tromso-polar-night", 2026, 12, 7, 12.0, 69.6489, 18.95508, 1.0, UPPER),
    _case("tromso-no-next", 2026, 11, 27, 11.5, 69.6489, 18.95508, 1.0, UPPER),
    _case("tromso-long-day", 2026, 11, 27, 11.0, 69.6489, 18.95508, 1.0, UPPER),
]
PROBE_GV = [(0, 0), None, (29, 59.75), (59, 59.5), (60, 0), (60, 30)]


def test_time_ext_registry():
    c = _vec.Checker("time-ext registry")
    fn, supported = dump._resolve("time-ext")
    c.eq("dump.py resolves time-ext to timeinput.time_ext", fn is ti.time_ext, True)
    c.eq("declared variants", list(supported), ti.VARIANTS["time-ext"])
    c.eq("unit key declared (no effect)", "core.time.ishtakalaGhatiUnit" in supported, True)
    c.eq("TOLERANCE 1e-9", ti.TOLERANCE(["time-ext", "probes", 0, "jd_ut"]), (1e-9, False))
    c.done()


def test_time_ext_section():
    """IK-9 shape and the properties the spec states (probe order, E = 0, polar nulls, round trip)."""
    c = _vec.Checker("time-ext section")
    for case in CASES:
        cid = case["id"]
        sec = _section(case)
        again = _section(case)
        c.eq("%s deterministic" % cid, json.dumps(sec, sort_keys=True), json.dumps(again, sort_keys=True))
        c.eq("%s keys" % cid, list(sec), ["vedic_day_date", "sunrise", "next_sunrise", "probes", "roundtrip"])
        c.eq("%s 12 probes" % cid, len(sec["probes"]), 12)
        S, N = sec["sunrise"], sec["next_sunrise"]
        x = case["jd_ut"] + 0.5 + case["tz_offset_hours"] / 24
        f = x - math.floor(x)
        for i, p in enumerate(sec["probes"]):
            gv = PROBE_GV[i // 2]
            c.eq("%s probe %d keys" % (cid, i), list(p), ["unit", "ghati", "vighati", "jd_ut", "error"])
            c.eq("%s probe %d unit" % (cid, i), p["unit"], ti.UNITS[i % 2])
            if gv is not None:
                c.eq("%s probe %d g, v" % (cid, i), (p["ghati"], p["vighati"]), gv)
            else:
                c.eq("%s probe %d gc int" % (cid, i), isinstance(p["ghati"], int), True)
                c.close("%s probe %d gc, vc = f*3600" % (cid, i), p["ghati"] * 60 + p["vighati"], f * 3600, 1e-6)
            if S is None or N is None:
                c.eq("%s probe %d polar" % (cid, i), (p["jd_ut"], p["error"]), (None, ti.POLAR))
        if S is not None and N is not None:
            pr = sec["probes"]
            c.eq("%s E = 0 is S (both units)" % cid, (pr[0]["jd_ut"], pr[1]["jd_ut"]), (S, S))
            c.eq("%s dayFraction 60:0 refused" % cid, pr[9]["error"], ti.RANGE)
            c.eq("%s dayFraction 59:59.5 accepted" % cid, pr[7]["error"], None)
            c.eq("%s mean 60:0 iff the day exceeds 24 h" % cid, pr[8]["error"] is None, (N - S) * 3600 > 3600)
            c.eq("%s mean 60:30 iff the day exceeds 24 h 12 min" % cid, pr[10]["error"] is None,
                 (N - S) * 3600 > 3630)
        rt = sec["roundtrip"]
        c.eq("%s roundtrip keys" % cid, list(rt), ["vedic_day_date", "ghati", "vighati", "jd_ut", "error"])
        if rt["error"] is None:
            c.close("%s roundtrip = jd_ut (IK-INV1)" % cid, rt["jd_ut"], case["jd_ut"], 1e-9)
        json.dumps(sec, allow_nan=False)
    by = {case["id"]: _section(case) for case in CASES}
    c.eq("IK-9 example: 04:00 local gives gc 9", by["mumbai-0400"]["probes"][2]["ghati"], 9)
    c.close("IK-9 example: vc 59.9999994…", by["mumbai-0400"]["probes"][2]["vighati"], 59.9999994, 1e-6)
    c.eq("Mumbai 04:00 roundtrip date", by["mumbai-0400"]["roundtrip"]["vedic_day_date"], "2025-06-21")
    c.eq("Apia civil date (k = 1)", by["apia"]["vedic_day_date"], "2026-12-07")
    c.eq("Apia sunrise is 7 Dec civil", ti.date_str(ti.echo(by["apia"]["sunrise"], 780)[:3]), "2026-12-07")
    pn = by["tromso-polar-night"]
    c.eq("polar night: no sunrise", (pn["sunrise"], pn["next_sunrise"]), (None, None))
    c.eq("polar night: roundtrip all null", pn["roundtrip"],
         {"vedic_day_date": None, "ghati": None, "vighati": None, "jd_ut": None, "error": ti.POLAR})
    nn = by["tromso-no-next"]
    c.eq("2026-11-27: sunrise, no next sunrise", (nn["sunrise"] is not None, nn["next_sunrise"]), (True, None))
    c.eq("2026-11-27: roundtrip polar", (nn["roundtrip"]["jd_ut"], nn["roundtrip"]["error"]), (None, ti.POLAR))
    ld = by["tromso-long-day"]  # 11:00 on 27 Nov is before that day's sunrise: still the Vedic day of 26 Nov
    c.eq("2026-11-27 11:00: Vedic day of 26 Nov", ld["roundtrip"]["vedic_day_date"], "2026-11-26")
    c.eq("2026-11-27 11:00: ghati over 60", ld["roundtrip"]["ghati"] >= 60, True)
    c.eq("2026-11-27 11:00: round trip accepted", ld["roundtrip"]["error"], None)
    c.done()


def test_time_ext_no_two_window_look_back():
    """IK-9 round trip: St = vedicDayAt(jd_ut).sunrise, and AC §6.4.2 has no w - 2 look-back. Here windows w and w - 1
    have no sunrise and R(w - 2) is 1.86 d before the instant: the day is NONE, so the round trip is all null with
    TIME_ISHTAKALA_POLAR (the superseded Review log 7 sunriseBefore would have returned R(w - 2))."""
    c = _vec.Checker("time-ext §6.4.2 look-back")
    case = {"id": "polar-lookback", "jd_ut": 2461184.3065624065, "lat": 68.84481, "lon": 20.04212, "alt": 0.0,
            "tz_offset_hours": 1.5, "delta_t": swe.deltat(2461184.3065624065), "dump_settings": {"calc": UPPER}}
    sec = _section(case)
    swe.set_delta_t_userdef(case["delta_t"])
    try:
        astro.init()
        sky = ti.Sky(case["lat"], case["lon"], 0.0, 0, ti.SunSettings("upperLimbRefracted"))
        w = ti.sunwin.window_of(case["jd_ut"], case["lon"])
        c.eq("R(w), R(w - 1) are NONE", (sky.R(w), sky.R(w - 1)), (None, None))
        r2 = sky.R(w - 2)
        c.eq("R(w - 2) exists, < 2 d before", r2 is not None and case["jd_ut"] - r2 < 2.0, True)
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
        astro.init()
    c.eq("round trip all null, polar", sec["roundtrip"],
         {"vedic_day_date": None, "ghati": None, "vighati": None, "jd_ut": None, "error": ti.POLAR})
    c.done()


def test_time_ext_variants():
    """dump_settings.calc: core.sunrise.* changes the section; the ghaṭī unit has none; an undeclared leaf nulls it."""
    c = _vec.Checker("time-ext variants")
    base = _case("v", 2025, 1, 1, 12.0, 28.6139, 77.2090, 5.5)
    plain = _section(base)
    for definition in ("discCentreRefracted", "upperLimbRefracted"):
        v = _section(dict(base, dump_settings={"calc": {"core": {"sunrise": {"definition": definition}}}}))
        c.eq("%s moves the sunrise" % definition, v["sunrise"] < plain["sunrise"], True)
    unit = _section(dict(base, dump_settings={"calc": {"core": {"time": {"ishtakalaGhatiUnit": "dayFraction"}}}}))
    c.eq("ghaṭī unit has no effect", unit, plain)
    pt = _section(dict(base, dump_settings={"calc": {"core": {"sunrise": {"definition": "upperLimbRefracted",
                                                                          "pressureHPa": 900.0,
                                                                          "temperatureC": 35.0}}}}))
    up = _section(dict(base, dump_settings={"calc": UPPER}))
    c.eq("pressure and temperature move the refracted sunrise", pt["sunrise"] != up["sunrise"], True)
    hi = dict(base, alt=2500.0)
    el = _section(dict(hi, dump_settings={"calc": {"core": {"sunrise": {"definition": "upperLimbRefracted",
                                                                        "useElevation": True}}}}))
    c.eq("useElevation with dip: earlier sunrise", el["sunrise"] < up["sunrise"] - 3.0 / 1440, True)
    hg = _section(dict(hi, dump_settings={"calc": {"core": {"sunrise": {"useElevation": True}}}}))
    c.close("useElevation: no effect on hinduGeometric (s)", (hg["sunrise"] - plain["sunrise"]) * 86400, 0.0, 0.01)
    try:
        _section(dict(base, dump_settings={"calc": {"core": {"ayanamsa": {"mode": "RAMAN"}}}}))
        c.eq("undeclared leaf raises UnsupportedVariant", False, True)
    except dump_settings.UnsupportedVariant:
        c.eq("undeclared leaf raises UnsupportedVariant", True, True)
    c.done()


def test_zz_every_vector_exercised():
    c = _vec.Checker("E4c coverage")
    c.eq("every vector id exercised", sorted(SEEN), sorted(VEC))
    c.done()
