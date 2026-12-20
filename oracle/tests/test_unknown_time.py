"""E15 oracle tests: unknown birth time (docs/spec/unknown-time.md, UT-1 … UT-13; external vectors
test/fixtures/external/E15.json).

Run with pytest:
    python -I -m pytest oracle/tests/test_unknown_time.py

Expected values come only from the fixture's "expected" blocks (Drik Panchang, IANA tz database, timeanddate.com, JPL
Horizons) and from the spec text. The property tests (INV-057, T3, T4) check properties the spec states, never values
produced by the TypeScript engine.

Zones. The oracle module does no zone lookup: every clock operator takes the effective offset function
`off(utcMs) -> minutes`. The tests build that function from the system IANA database (Python zoneinfo), checked first
against the TZDB offsets the vectors quote (test_zone_offsets_match_tzdb). The `birthplaceLongitude` LMT policy
(astro-core §4.4) is applied on the zone's first (LMT) line, or up to an explicit end of the LMT era (Asia/Manila
has two LMT lines); the SEGMENTS / LEGAL tables are not modelled (no
vector needs them).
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
from datetime import datetime, timedelta, timezone


from zoneinfo import ZoneInfo

import swisseph as swe

import _vec
import astro
import dashas as ds
import dump
import dump_registry
import dump_settings
import panchanga as p
import panchanga_ext as px
import strength as st
import timeinput as ti
import unknown_time as ut
import vargas as vg

FIXTURE = os.path.join(_vec.ROOT, "test", "fixtures", "external", "E15.json")
with open(FIXTURE, encoding="utf-8") as _f:
    FIX = json.load(_f)
VEC = {v["id"]: v for v in FIX["vectors"]}
SEEN = set()  # vector ids exercised (test_every_vector_exercised)

EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
MS_PER_DAY = 86400000
NAK_NAMES = ["Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha",
             "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha",
             "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha",
             "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"]
SIGN_NAMES = ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrishchika", "Dhanu", "Makara",
              "Kumbha", "Meena"]
MASA = ["Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada", "Ashwina", "Kartika",
        "Margashirsha", "Pausha", "Magha", "Phalguna"]


# ------------------------------------------------------------------------------------------------- helpers


def iso_ms(s):
    """UTC ms of an ISO string 'YYYY-MM-DDTHH:MM:SS.sssZ' (exact integer)."""
    d = datetime.strptime(s, "%Y-%m-%dT%H:%M:%S.%fZ").replace(tzinfo=timezone.utc)
    delta = d - EPOCH
    return (delta.days * 86400 + delta.seconds) * 1000 + delta.microseconds // 1000


def jd_ms(jd, conv="utcToJd"):
    """UTC ms of a JD UT1 instant (IK-8 inverse of the clock path)."""
    return ti.utc_ms_of(jd, conv)


def zone_offset(tz):
    """IANA offset (minutes east of UTC) at a UTC ms instant, from the system tz database."""
    Z = ZoneInfo(tz)

    def off(u):
        return (EPOCH + timedelta(milliseconds=u)).astimezone(Z).utcoffset().total_seconds() / 60.0
    return off


def first_line_end(tz):
    """UTC ms at which the zone's first (LMT) line ends: the first offset change after 1700."""
    off = zone_offset(tz)
    lo = int((datetime(1700, 1, 1, tzinfo=timezone.utc) - EPOCH).total_seconds() * 1000)
    o0 = off(lo)
    hi = lo
    step = 365 * MS_PER_DAY
    while off(hi) == o0:
        hi += step
        if hi > 0:
            return None
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if off(mid) == o0:
            lo = mid
        else:
            hi = mid
    return hi


def effective_offset(tz, lon, policy, lmt_end=None):
    """astro-core §4.4 offsetAt(u) for the tests: the zone offset, or under `birthplaceLongitude` the birthplace LMT
    4·lon + 1440·k on the zone's first (LMT) line (k = round((zoneOffset − 4·lon)/1440)). `lmt_end`: the UTC ms at
    which the zone's LMT era ends when it has more than one LMT line (Asia/Manila: 1899-09-06T04:00Z)."""
    off = zone_offset(tz)
    if policy != "birthplaceLongitude":
        return off
    end = first_line_end(tz) if lmt_end is None else lmt_end

    def eff(u):
        o = off(u)
        if end is not None and u < end:
            k = math.floor((o - 4.0 * lon) / 1440.0 + 0.5)
            return 4.0 * lon + 1440.0 * k
        return o
    return eff


def flat_patch(patch, prefix=""):
    """Nested settings patch -> {dotted path: value}. The fixture writes daśā leaves without the 'dasha.' prefix."""
    out = {}
    for k, v in (patch or {}).items():
        path = prefix + k
        if isinstance(v, dict):
            out.update(flat_patch(v, path + "."))
        else:
            out[path] = v
    fixed = {}
    for k, v in out.items():
        if k.startswith("vimshottari.") or k.startswith("ashtottari."):
            k = "dasha." + k
        fixed[k] = v
    return fixed


def run(place, date, patch=None, full=True, tz=None, mode="zone", lmt_end=None):
    """resolve + analyse one unknown-time input. Returns (res, analysis, settings)."""
    s = ut.settings(flat_patch(patch))
    ymd = tuple(int(x) for x in date.split("-"))
    off = (effective_offset(tz or place["tz"], place["lon"], s["core.time.lmtPolicy"], lmt_end) if mode == "zone"
           else None)
    inp = {"date": ymd, "place": place, "timeMode": mode, "timeKnown": False}
    res = ut.resolve_unknown(inp, s, off)
    cz = (lambda u: int(math.floor(off(u) * 60000 + 0.5))) if off else None
    a = ut.analyse(res, place, full, calendar_zone=cz)
    return res, a, s


def check_window(c, label, res, exp, tol_ms=1):
    c.close(label + " U0 (clock ms)", res["u0_ms"], iso_ms(exp["start"]), tol_ms)
    c.close(label + " U1 (clock ms)", res["u1_ms"], iso_ms(exp["end"]), tol_ms)
    c.close(label + " U0 (JD round trip)", jd_ms(res["U0"]), iso_ms(exp["start"]), tol_ms)
    c.close(label + " U1 (JD round trip)", jd_ms(res["U1"]), iso_ms(exp["end"]), tol_ms)
    if "windowSeconds" in exp:
        c.eq(label + " windowSeconds", ut.window_seconds(res["w0_ms"], res["w1_ms"]), exp["windowSeconds"])


def check_segments(c, label, got, exp, tol_days, names, res):
    c.eq(label + " values", [g["value"] for g in got], [e["value"] for e in exp])
    for g, e in zip(got, exp):
        c.eq(label + " name %d" % g["value"], names[g["value"]], e["name"])
        c.close(label + " %d start" % g["value"], jd_ms(g["start"]) / MS_PER_DAY, iso_ms(e["start"]) / MS_PER_DAY,
                tol_days)
        c.close(label + " %d end" % g["value"], jd_ms(g["end"]) / MS_PER_DAY, iso_ms(e["end"]) / MS_PER_DAY,
                tol_days)
    # UT-5: exact tiling of [U0, U1)
    c.eq(label + " first start = U0", got[0]["start"], res["U0"])
    c.eq(label + " last end = U1", got[-1]["end"], res["U1"])
    c.eq(label + " contiguous", all(got[i]["end"] == got[i + 1]["start"] for i in range(len(got) - 1)), True)


def by_system(cands):
    out = {}
    for x in cands:
        out.setdefault(x["system"], []).append(x)
    return out


def check_candidates(c, label, a, exp, tol_days):
    got = by_system(a["dashaCandidates"])
    for system, lst in exp.items():
        g = got.get(system, [])
        c.eq("%s %s lords" % (label, system), [x["seedLord"] for x in g], [x["seedLord"] for x in lst])
        for gx, ex in zip(g, lst):
            tag = "%s %s.%s" % (label, system, ex["seedLord"])
            c.eq(tag + " years", gx["years"], ex["years"])
            c.eq(tag + " nakshatras", gx["nakshatras"], ex["nakshatras"])
            for key in ("md1EndEarliest", "md1EndLatest"):
                if key in ex:
                    c.close(tag + " " + key, jd_ms(gx[key]) / MS_PER_DAY, iso_ms(ex[key]) / MS_PER_DAY, tol_days)
    # time order and tiling of each system's candidates
    for system, g in got.items():
        c.eq("%s %s candidates tile" % (label, system),
             all(g[i]["utWindow"]["end"] == g[i + 1]["utWindow"]["start"] for i in range(len(g) - 1)), True)


def candidate(a, system, lord):
    for x in a["dashaCandidates"]:
        if x["system"] == system and x["seedLord"] == lord:
            return x
    return None


def check_interpolated(c, label, a, block, place, date):
    for key, spec in block.items():
        base = key.split("[")[0]
        system, lord, which = base.split(".")
        aa = a
        if "settings" in spec:
            aa = run(place, date, spec["settings"])[1]
        x = candidate(aa, system, lord)
        if x is None:
            c.eq("%s %s present" % (label, key), None, lord)
            continue
        c.close("%s %s" % (label, key), jd_ms(x[which]) / MS_PER_DAY, iso_ms(spec["value"]) / MS_PER_DAY,
                spec["toleranceDays"])


def check_keys(c, label, keys, includes=(), excludes=()):
    ks = set(keys)
    for k in includes:
        c.eq("%s includes %s" % (label, k), k in ks, True)
    for k in excludes:
        c.eq("%s excludes %s" % (label, k), k in ks, False)


def element_counts(res, s):
    """len(elementsInWindow) for tithi and karana (chartGeo basis) and yoga (calendar basis), panchanga §8."""
    ps = ut.panchanga_part(s)
    U0, U1 = res["U0"], res["U1"]
    with p.basis(p.chart_geo(ps)):
        tithi = ut.element_count(p.f_elong, 12, 30, p.tithi_index, U0, U1)
        karana = ut.element_count(p.f_elong, 6, 60, p.karana_index, U0, U1)
    with p.basis(p.cal_settings(ps)):
        yoga = ut.element_count(p.f_yoga, 40 / 3, 27, p.yoga_index, U0, U1)
    return {"tithi": tithi, "karana": karana, "yoga": yoga}


def pipeline_vector(vid, c):
    """The checks shared by the New Delhi pipeline vectors (V01 … V05)."""
    SEEN.add(vid)
    v = VEC[vid]
    inp, exp, tol = v["input"], v["expected"], v.get("tolerance") or {}
    place = inp["place"]
    res, a, s = run(place, inp["date"], inp["settings"])
    tol_i = tol.get("instantDays", exp.get("instantToleranceDays"))
    tol_md = tol.get("md1ExactRelationDays", tol_i)
    check_window(c, vid, res, exp["window"])
    if "working" in exp:
        w = res["working"]
        c.eq(vid + " anchorUsed", w["anchorUsed"], exp["working"]["anchorUsed"])
        c.close(vid + " working utc", jd_ms(w["jd"]), iso_ms(exp["working"]["utc"]), tol.get("windowMs", 1))
        if "noonResolution" in exp["working"]:
            c.eq(vid + " noonResolution", w["noonResolution"], exp["working"]["noonResolution"])
    check_segments(c, vid + " moonNakshatras", a["moonNakshatras"], exp["moonNakshatras"], tol_i, NAK_NAMES, res)
    check_segments(c, vid + " moonSigns", a["moonSigns"], exp["moonSigns"], tol_i, SIGN_NAMES, res)
    check_candidates(c, vid, a, exp["dashaCandidates"], tol_md)
    if "dashaCandidatesInterpolated" in exp:
        check_interpolated(c, vid, a, exp["dashaCandidatesInterpolated"], place, inp["date"])
    if "unavailable" in exp:
        c.eq(vid + " unavailable", a["unavailable"], exp["unavailable"])
    check_keys(c, vid, a["indeterminate"], exp.get("indeterminateIncludes", ()), exp.get("indeterminateExcludes", ()))
    if "elementCounts" in exp:
        c.eq(vid + " elementCounts", element_counts(res, s), exp["elementCounts"])
    if "warningMessage" in exp:
        c.eq(vid + " message", a["warning"]["message"], exp["warningMessage"])
    if "warningSeverity" in exp:
        c.eq(vid + " severity", a["warning"]["severity"], exp["warningSeverity"])
    # TIME_UNKNOWN data (UT-9) agrees with the lists
    d = a["warning"]["data"]
    c.eq(vid + " data counts", (d["moonSignCount"], d["moonNakshatraCount"]),
         (len(a["moonSigns"]), len(a["moonNakshatras"])))
    return res, a, s


# ------------------------------------------------------------------------------------------------- zones


def test_zone_offsets_match_tzdb():
    """The system tz database gives the TZDB offsets the vectors quote (precondition of the arithmetic vectors)."""
    c = _vec.Checker("E15 zone offsets (TZDB)")
    cases = [
        ("Asia/Kolkata", "2026-12-25T06:30:00.000Z", 330), ("Asia/Kolkata", "1941-09-30T18:29:59.999Z", 330),
        ("Asia/Kolkata", "1941-09-30T18:30:00.000Z", 390), ("Asia/Kolkata", "1942-05-14T17:29:59.999Z", 390),
        ("Asia/Kolkata", "1942-05-14T17:30:00.000Z", 330),
        ("America/New_York", "2025-03-09T06:59:59.999Z", -300), ("America/New_York", "2025-03-09T07:00:00.000Z", -240),
        ("America/New_York", "2025-11-02T05:59:59.999Z", -240), ("America/New_York", "2025-11-02T06:00:00.000Z", -300),
        ("America/New_York", "1883-11-18T16:59:59.999Z", -(4 * 60 + 56 + 2 / 60)),
        ("America/New_York", "1883-11-18T17:00:00.000Z", -300),
        ("America/Chicago", "1883-11-18T17:59:59.999Z", -(5 * 60 + 50 + 36 / 60)),
        ("America/Chicago", "1883-11-18T18:00:00.000Z", -360),
        ("America/St_Johns", "1988-04-03T03:30:59.999Z", -210), ("America/St_Johns", "1988-04-03T03:31:00.000Z", -90),
        ("America/St_Johns", "1988-10-30T01:30:59.999Z", -90), ("America/St_Johns", "1988-10-30T01:31:00.000Z", -210),
        ("America/St_Johns", "1990-10-28T02:30:59.999Z", -150), ("America/St_Johns", "1990-10-28T02:31:00.000Z", -210),
        ("Pacific/Apia", "2011-12-30T09:59:59.999Z", -600), ("Pacific/Apia", "2011-12-30T10:00:00.000Z", 840),
        ("Europe/Oslo", "2026-12-07T11:00:00.000Z", 60), ("Europe/Oslo", "2026-11-28T11:00:00.000Z", 60),
        ("Asia/Kolkata", "2017-01-01T06:30:00.000Z", 330),
        ("Asia/Manila", "1844-12-31T15:56:07.999Z", -(15 * 60 + 56 + 8 / 60)),
        ("Asia/Manila", "1844-12-31T15:56:08.000Z", 8 * 60 + 3 + 52 / 60),
        ("Asia/Manila", "1899-09-06T03:59:59.999Z", 8 * 60 + 3 + 52 / 60), ("Asia/Manila", "1899-09-06T04:00:00.000Z", 480),
        # E15-V27, V28 (fix round 4): TZDB australasia
        ("Pacific/Apia", "1892-07-04T11:26:55.999Z", 12 * 60 + 33 + 4 / 60),
        ("Pacific/Apia", "1892-07-04T11:26:56.000Z", -(11 * 60 + 26 + 56 / 60)),
        ("Pacific/Apia", "1911-01-01T11:26:55.999Z", -(11 * 60 + 26 + 56 / 60)),
        ("Pacific/Apia", "1911-01-01T11:26:56.000Z", -690),
        ("Pacific/Guam", "1844-12-31T14:20:59.999Z", -(14 * 60 + 21)),
        ("Pacific/Guam", "1844-12-31T14:21:00.000Z", 9 * 60 + 39),
        ("Pacific/Guam", "1900-12-31T14:20:59.999Z", 9 * 60 + 39), ("Pacific/Guam", "1900-12-31T14:21:00.000Z", 600),
    ]
    for tz, when, exp in cases:
        c.close("%s %s" % (tz, when), zone_offset(tz)(iso_ms(when)), exp, 1e-9)
    c.done()


# ------------------------------------------------------------------------------------------------- vectors


def test_v01_new_delhi_fast_moon():
    c = _vec.Checker("E15-V01 New Delhi 2026-12-25")
    res, a, s = pipeline_vector("E15-V01", c)
    exp = VEC["E15-V01"]["expected"]
    inp = VEC["E15-V01"]["input"]
    tol_md = VEC["E15-V01"]["tolerance"]["md1ExactRelationDays"]
    # startStar 4 (dashas §2.6)
    var = exp["variantStartStar4"]
    a4 = run(inp["place"], inp["date"], var["settings"])[1]
    check_candidates(c, "V01 startStar4", a4, {"vimshottari": var["vimshottari"]}, tol_md)
    # the JPL sidereal arc of the Moon over the window (UT-7.1(a) arc of Mo)
    arc = a["arcs"]["Mo"]
    c.close("V01 Moon arc (deg)", arc["hi"] - arc["lo"], exp["moonArcJplSiderealDeg"]["value"],
            exp["moonArcJplSiderealDeg"]["tolerance"])
    c.eq("V01 Moon arc kind", (arc["kind"], arc["stations"]), ("direct", []))
    c.done()


def test_v02_rahu_group_wraps():
    c = _vec.Checker("E15-V02 Ashtottari Rahu group wraps 0 deg")
    res, a, s = pipeline_vector("E15-V02", c)
    # the fixture's interpolated elapsed values for the merged Rahu group (dashas §4.2 arc27)
    blk = VEC["E15-V02"]["expected"]["dashaCandidatesInterpolated"]
    dst = ut.dasha_part(s)
    lam0, lam1 = a["sky"].moon(res["U0"]), a["sky"].moon(res["U1"])
    c.close("V02 elapsed(U0)", ds.ashtottari_seed(lam0, res["U0"], dst["ashtottari.nakshatraScheme"])["elapsed"],
            blk["ashtottari.Ra.md1EndLatest"]["elapsed"], 0.03 / (4 * 40 / 3) * 2)
    c.close("V02 elapsed(U1)", ds.ashtottari_seed(lam1, res["U1"], dst["ashtottari.nakshatraScheme"])["elapsed"],
            blk["ashtottari.Ra.md1EndEarliest"]["elapsed"], 0.03 / (4 * 40 / 3) * 2)
    c.done()


def test_v03_full_moon_paksha_masa():
    c = _vec.Checker("E15-V03 full moon in the window")
    res, a, s = pipeline_vector("E15-V03", c)
    exp = VEC["E15-V03"]["expected"]
    tol = VEC["E15-V03"]["tolerance"]["instantDays"]
    ps = ut.panchanga_part(s)
    U0, U1 = res["U0"], res["U1"]
    with p.basis(p.chart_geo(ps)):
        fm = p.transition_after(p.f_elong, 180.0, U0)
        c.close("V03 full moon", jd_ms(fm) / MS_PER_DAY, iso_ms(exp["fullMoon"]) / MS_PER_DAY, tol)
        c.eq("V03 paksha at U0", p.paksha_of(p.f_elong(U0)), exp["pakshaAtStart"])
        c.eq("V03 paksha at U1", p.paksha_of(p.f_elong(U1)), exp["pakshaAtEnd"])
    with p.basis(p.cal_settings(ps)):
        A0, A1 = px.amanta_month(U0), px.amanta_month(U1)
        P0, P1 = px.purnimanta_month(U0, A0), px.purnimanta_month(U1, A1)
    c.eq("V03 amanta masa (U0, U1)", (MASA[A0["name"]], MASA[A1["name"]]), (exp["amantaMasa"], exp["amantaMasa"]))
    c.eq("V03 purnimanta masa before", MASA[P0["name"]], exp["purnimantaMasa"]["before"])
    c.eq("V03 purnimanta masa after", MASA[P1["name"]], exp["purnimantaMasa"]["after"])
    c.done()


def test_v04_one_nakshatra_all_day():
    c = _vec.Checker("E15-V04 one nakshatra all day")
    pipeline_vector("E15-V04", c)
    c.done()


def test_v05_noon_and_sunrise_anchors():
    c = _vec.Checker("E15-V05 anchors")
    res, a, s = pipeline_vector("E15-V05", c)
    v = VEC["E15-V05"]
    place, date = v["input"]["place"], v["input"]["date"]
    for name, spec in v["expected"]["anchors"].items():
        r2, a2, s2 = run(place, date, spec["settings"])
        w = r2["working"]
        c.eq("V05 %s anchorUsed" % name, w["anchorUsed"], spec["anchorUsed"])
        if "fallback" in spec:
            c.eq("V05 %s fallback" % name, w["fallback"], spec["fallback"])
        tol_ms = spec.get("workingToleranceSeconds", 0.001) * 1000
        c.close("V05 %s working utc" % name, jd_ms(w["jd"]), iso_ms(spec["workingUtc"]), tol_ms)
        c.eq("V05 %s Moon sign at W" % name, ut.sign_idx(a2["sky"].moon(w["jd"])), spec["moonSign"])
        msg = a2["warning"]["message"]
        if "warningMessagePrefix" in spec:
            c.eq("V05 %s message prefix" % name, msg.startswith(spec["warningMessagePrefix"]), True)
            c.eq("V05 %s message suffix" % name, msg.endswith(spec["warningMessageSuffix"]), True)
            c.eq("V05 %s message seconds" % name, len(msg) - len(spec["warningMessagePrefix"])
                 - len(spec["warningMessageSuffix"]), 2)
        c.eq("V05 %s data.noonResolution" % name, a2["warning"]["data"]["noonResolution"],
             None if w["anchorUsed"] == "sunrise" else "single")
    c.done()


def arithmetic_one(c, label, place, date, exp, patch=None, tz=None, lmt_end=None):
    res, a, s = run(place, date, patch, full=False, tz=tz, lmt_end=lmt_end)
    check_window(c, label, res, exp["window"])
    w = res["working"]
    wexp = exp["working"]
    c.close(label + " working utc", jd_ms(w["jd"]), iso_ms(wexp["utc"]), 1)
    c.close(label + " working utc (clock ms)", w["utcMs"], iso_ms(wexp["utc"]), 1)
    if "offset" in wexp:
        c.eq(label + " offset", ti.format_offset(w["offsetMinutes"]), wexp["offset"])
    if "anchorUsed" in wexp:
        c.eq(label + " anchorUsed", w["anchorUsed"], wexp["anchorUsed"])
    nr = exp.get("noonResolution", wexp.get("noonResolution"))
    if nr is not None:
        c.eq(label + " noonResolution", w["noonResolution"], nr)
    if "dayStartKind" in exp:
        c.eq(label + " dayStartKind", res["startKind"], exp["dayStartKind"])
    if "warningMessage" in exp:
        c.eq(label + " message", a["warning"]["message"], exp["warningMessage"])
    if "warningDaySentence" in exp:
        c.eq(label + " day sentence", exp["warningDaySentence"] in a["warning"]["message"].split(". ")[0] + "."
             or (" " + exp["warningDaySentence"] + " ") in a["warning"]["message"], True)
    return res, a, s


def test_v06_new_york_spring_forward():
    vid = "E15-V06"
    SEEN.add(vid)
    v = VEC[vid]
    c = _vec.Checker(vid + " New York 23 h day")
    res, a, s = arithmetic_one(c, vid, v["input"]["place"], v["input"]["date"], v["expected"])
    exp = v["expected"]
    a = ut.analyse(res, v["input"]["place"], full=False,
                   calendar_zone=lambda u: int(math.floor(zone_offset("America/New_York")(u) * 60000 + 0.5)))
    tol = exp["instantToleranceDays"]
    check_segments(c, vid + " moonNakshatras", a["moonNakshatras"], exp["moonNakshatras"], tol, NAK_NAMES, res)
    check_segments(c, vid + " moonSigns", a["moonSigns"], exp["moonSigns"], tol, SIGN_NAMES, res)
    check_candidates(c, vid, a, exp["dashaCandidates"], tol)
    c.done()


def test_v07_new_york_fall_back():
    vid = "E15-V07"
    SEEN.add(vid)
    v = VEC[vid]
    c = _vec.Checker(vid + " New York 25 h day")
    arithmetic_one(c, vid, v["input"]["place"], v["input"]["date"], v["expected"])
    c.done()


def test_v08_v09_kolkata_war_time():
    c = _vec.Checker("E15-V08/V09 Kolkata war time")
    for vid in ("E15-V08", "E15-V09"):
        SEEN.add(vid)
        v = VEC[vid]
        arithmetic_one(c, vid, v["input"]["place"], v["input"]["date"], v["expected"])
    c.done()


def test_v10_v11_st_johns():
    c = _vec.Checker("E15-V10/V11 St John's folds and gaps")
    for vid in ("E15-V10", "E15-V11"):
        SEEN.add(vid)
        v = VEC[vid]
        got = {}
        for date in v["input"]["dates"]:
            got[date] = arithmetic_one(c, "%s %s" % (vid, date), v["input"]["place"], date, v["expected"][date])[0]
        if "overlap" in v["expected"]:
            d1, d2 = v["input"]["dates"]
            ov = v["expected"]["overlap"]
            c.close(vid + " overlap start = U0(D+1)", got[d2]["u0_ms"], iso_ms(ov["start"]), 1)
            c.close(vid + " overlap end = U1(D)", got[d1]["u1_ms"], iso_ms(ov["end"]), 1)
            c.eq(vid + " windows overlap (covering, not tiling)", got[d2]["U0"] < got[d1]["U1"], True)
    c.done()


def test_v12_apia_skipped_day():
    vid = "E15-V12"
    SEEN.add(vid)
    v = VEC[vid]
    c = _vec.Checker(vid + " Apia 2011-12-30")
    try:
        run(v["input"]["place"], v["input"]["date"], v["input"]["settings"], full=False)
        c.eq(vid + " raises", "no error", v["expected"]["error"])
    except ti.TimeError as e:
        c.eq(vid + " code", e.code, v["expected"]["error"])
        c.eq(vid + " message", e.message, v["expected"]["message"])
    c.done()


def test_v13_lmt_to_standard():
    vid = "E15-V13"
    SEEN.add(vid)
    v = VEC[vid]
    c = _vec.Checker(vid + " 1883-11-18 LMT to standard time")
    inp = v["input"]
    for key, exp in v["expected"].items():
        city = key.split("[")[0]
        place = inp["places"][city]
        patch = exp.get("settings", inp["settings"])
        res, a, s = arithmetic_one(c, "%s %s" % (vid, key), place, inp["date"], exp, patch)
        w = res["working"]
        if "secondNoonUtc" in exp:
            c.close("%s %s second noon" % (vid, key), w["noon"]["R"]["candidates"][-1][1], iso_ms(exp["secondNoonUtc"]),
                    1)
        if "offsetMinutes" in exp:
            c.close("%s %s offsetMinutes" % (vid, key), w["offsetMinutes"], exp["offsetMinutes"], 1e-5)
    c.done()


def test_v14_polar_no_sunrise():
    vid = "E15-V14"
    SEEN.add(vid)
    v = VEC[vid]
    exp = v["expected"]
    c = _vec.Checker(vid + " Tromso polar night")
    place = v["input"]["place"]
    res, a, s = run(place, v["input"]["date"], v["input"]["settings"])
    w = res["working"]
    c.eq(vid + " anchor", w["anchor"], exp["anchor"])
    c.eq(vid + " anchorUsed", w["anchorUsed"], exp["anchorUsed"])
    c.eq(vid + " fallback", w["fallback"], exp["fallback"])
    c.eq(vid + " noonResolution", w["noonResolution"], exp["noonResolution"])
    c.close(vid + " working utc", jd_ms(w["jd"]), iso_ms(exp["working"]["utc"]), 1)
    c.eq(vid + " offset", ti.format_offset(w["offsetMinutes"]), exp["working"]["offset"])
    check_window(c, vid, res, exp["window"])
    c.eq(vid + " message", a["warning"]["message"], exp["warningMessage"])
    check_keys(c, vid, a["indeterminate"], (), exp["indeterminateExcludes"])
    c.eq(vid + " day walk has one point", len(a["detail"]["dayWalk"]["points"]), 1)
    for d in exp["alsoForDefinitions"]:
        patch = {"core": {"time": {"unknownAnchor": "sunrise"}, "sunrise": {"definition": d}}}
        r2, a2, s2 = run(place, v["input"]["date"], patch, full=False)
        c.eq("%s %s fallback" % (vid, d), (r2["working"]["anchorUsed"], r2["working"]["fallback"]),
             (exp["anchorUsed"], exp["fallback"]))
        c.eq("%s %s message" % (vid, d), a2["warning"]["message"],
             exp["warningMessage"].replace("Upper limb, refracted", ti.DEFINITION_LABELS[d]))
    c.done()


def test_v15_sankranti():
    vid = "E15-V15"
    SEEN.add(vid)
    v = VEC[vid]
    exp = v["expected"]
    c = _vec.Checker(vid + " Makara sankranti in the window")
    place, date = v["input"]["place"], v["input"]["date"]
    res, a, s = run(place, date, v["input"]["settings"])
    check_window(c, vid, res, exp["window"])
    # The saṃkrānti instant. panchanga §1.4: Drik's saṃkrānti times are reproduced by "SE LAHIRI_VP285 sidereal + Δψ"
    # (mean VP285 ayanamsa), and are later than SE LAHIRI. So the Drik value is checked, at the fixture's tolerance,
    # against that model; the engine-basis (SE LAHIRI, chartGeo) saṃkrānti must lie in the window and before Drik's.
    with p.basis(p.chart_geo(ut.panchanga_part(s))):
        sk = p.transition_after(p.f_sun, 270.0, res["U0"])
    drik_basis = dict(p.chart_geo(ut.panchanga_part(s)), **{"core.ayanamsa.mode": "LAHIRI_VP285"})
    with p.basis(drik_basis):
        sk_drik = ut.transition_after(lambda t: p.f_sun(t) + p.nutation_longitude(t + swe.deltat(t)), 270.0,
                                      res["U0"], 2.0)
    c.close(vid + " sankranti (panchanga §1.4 Drik model)", jd_ms(sk_drik) / MS_PER_DAY,
            iso_ms(exp["sankranti"]) / MS_PER_DAY, v["tolerance"]["instantDays"])
    c.eq(vid + " sankranti (SE LAHIRI) inside the window", res["U0"] < sk < res["U1"], True)
    c.eq(vid + " sankranti (SE LAHIRI) earlier than Drik (panchanga §1.4)", jd_ms(sk) < iso_ms(exp["sankranti"]), True)
    check_keys(c, vid, a["indeterminate"], exp["indeterminateIncludes"], exp["indeterminateExcludes"])
    for i, var in enumerate(exp["variants"]):
        a2 = run(place, date, var["settings"])[1]
        check_keys(c, "%s variant %d" % (vid, i), a2["indeterminate"], var.get("indeterminateIncludes", ()),
                   var.get("indeterminateExcludes", ()))
    c.done()


def test_v16_anchor_convention():
    vid = "E15-V16"
    SEEN.add(vid)
    exp = VEC[vid]["expected"]
    c = _vec.Checker(vid + " anchor convention")
    c.eq("default anchor", ut.settings(flat_patch(VEC[vid]["input"]["settings"]))["core.time.unknownAnchor"],
         exp["defaultAnchor"])
    c.eq("anchors offered", list(ut.ANCHORS), exp["anchorsOffered"])
    c.done()


# ------------------------------------------------------------------------------------------------- unit tests


def test_clock_operators_synthetic():
    """UT-2 / UT-3 on synthetic offset functions (exact integers): ok, gap at midnight, fold at midnight (both
    lastExitOf branches), a whole skipped day."""
    c = _vec.Checker("E15 clock operators (synthetic)")
    D = (2020, 6, 10)
    W0 = ut.wall_ms(*D)
    W1 = ut.wall_ms(*ut.next_date(D))
    c.eq("wall_ms epoch", ut.wall_ms(1970, 1, 1), 0)
    c.eq("next_date leap", ut.next_date((2024, 2, 28)), (2024, 2, 29))

    def step(T, a, b):
        return lambda u: a if u < T else b
    # constant +60
    w = ut.civil_window(D, lambda u: 60)
    c.eq("fixed window", (w["u0_ms"], w["u1_ms"], w["startKind"]), (W0 - 3600000, W1 - 3600000, "single"))
    # gap at the start of D: 00:00 -> 01:00 at T = W0 - 0 (offset 0 -> +60)
    T = W0  # instant at which wall (offset 0) reads 00:00 of D
    w = ut.civil_window(D, step(T, 0, 60))
    c.eq("gap at D 00:00: start", (w["u0_ms"], w["startKind"]), (T, "afterGap"))
    c.eq("gap at D 00:00: end", w["u1_ms"], W1 - 3600000)
    # gap at the end of D: offset 0 -> +60 at the instant D+1 00:00 (offset 0)
    T = W1
    w = ut.civil_window(D, step(T, 0, 60))
    c.eq("gap at D+1 00:00: end = jump instant", w["u1_ms"], T)
    # fold ending exactly at D+1 00:00 (+60 -> 0 at T = W1 - 1 h: the clock reaches 00:00 and is set back to 23:00):
    # the first 00:00 is never read (offsetAt(T) = 0), so R(X) is ok and D ends at the second 00:00
    T = W1 - 3600000
    r = ut.resolve_wall(W1, step(T, 60, 0))
    c.eq("fold ending at X: R(X) single", (r["status"], r["candidates"]), ("ok", [(0, W1)]))
    c.eq("fold ending at X: end", ut.civil_window(D, step(T, 60, 0))["u1_ms"], W1)
    # fold beginning exactly at the first X (+60 -> 0 at T = W1: 00:00 .. 00:59:59 of D+1 are read twice):
    # offsetAt(c2 - 1 ms) = +60 != 0, so D ends at the first X (c1)
    T = W1
    r = ut.resolve_wall(W1, step(T, 60, 0))
    c.eq("fold at X: ambiguous", (r["status"], r["candidates"]), ("ambiguous", [(60, W1 - 3600000), (0, W1)]))
    c.eq("fold begins exactly at the first X: c1", ut.civil_window(D, step(T, 60, 0))["u1_ms"], W1 - 3600000)
    # fold that ends just after the second midnight: +60 -> 0 at T = W1 - 3600000 + 1800000 (wall 00:30 -> 23:30)
    T = W1 - 1800000
    w = ut.civil_window(D, step(T, 60, 0))
    c.eq("fold across midnight: c2", w["u1_ms"], W1)
    # the next day starts at its first 00:00 (firstOfTwo)
    w2 = ut.civil_window(ut.next_date(D), step(T, 60, 0))
    c.eq("fold across midnight: next day firstOfTwo", (w2["u0_ms"], w2["startKind"]), (W1 - 3600000, "firstOfTwo"))
    # a whole skipped day (-600 -> +840 at D 00:00 under -600)
    T = W0 + 600 * 60000
    try:
        ut.civil_window(D, step(T, -600, 840))
        c.eq("skipped day raises", False, True)
    except ti.TimeError as e:
        c.eq("skipped day", (e.code, e.message),
             ("INVALID_INPUT", "The date 2020-06-10 did not occur at this place: the clocks skipped it"))
    # gap info (astro-core §4.3): readings on both sides of the transition
    g = ut.resolve_wall(W0 + 1800000, step(W0, 0, 60))["gap"]
    c.eq("gap info", (g["transitionMs"], g["wallBefore"], g["wallAfter"], g["offsetBefore"], g["offsetAfter"]),
         (W0, W0, W0 + 3600000, 0, 60))
    c.done()


def test_input_rules():
    """UT-1: timeKnown handling, ishtakala passes through, date validation."""
    c = _vec.Checker("E15 UT-1 input rules")
    place = {"lat": 28.63576, "lon": 77.22445, "elevation": 0}
    off = zone_offset("Asia/Kolkata")
    base = {"date": (2026, 12, 25), "place": place, "timeMode": "zone"}
    c.eq("timeKnown absent -> known", ut.resolve_unknown(dict(base), off=off), None)
    c.eq("timeKnown true -> known", ut.resolve_unknown(dict(base, timeKnown=True), off=off), None)
    c.eq("ishtakala -> not this rule", ut.resolve_unknown(dict(base, timeKnown=False, timeMode="ishtakala"), off=off),
         None)
    try:
        ut.resolve_unknown(dict(base, timeKnown="no"), off=off)
        c.eq("timeKnown 'no' raises", False, True)
    except ti.TimeError as e:
        c.eq("timeKnown 'no'", (e.code, e.message),
             ("INVALID_INPUT", 'input.timeKnown must be true, false or absent (got "no")'))
    for bad in ((2026, 2, 30), (1800, 1, 31), (2399, 12, 1)):
        try:
            ut.resolve_unknown(dict(base, timeKnown=False, date=bad), off=off)
            c.eq("%r raises" % (bad,), False, True)
        except ti.TimeError as e:
            c.eq("%r code" % (bad,), e.code, "INVALID_INPUT" if bad[1] == 2 else "DATE_OUT_OF_RANGE")
    # fixedOffset and lmt modes: 1-day windows at the given offset
    r = ut.resolve_unknown(dict(base, timeKnown=False, timeMode="fixedOffset", fixedOffsetMinutes=330))
    c.eq("fixedOffset window", (r["u0_ms"], r["u1_ms"]),
         (iso_ms("2026-12-24T18:30:00.000Z"), iso_ms("2026-12-25T18:30:00.000Z")))
    r = ut.resolve_unknown(dict(base, timeKnown=False, timeMode="lmt"))
    c.eq("lmt window length", r["u1_ms"] - r["u0_ms"], MS_PER_DAY)
    c.close("lmt window start", r["u0_ms"], iso_ms("2026-12-25T00:00:00.000Z") - 4 * place["lon"] * 60000, 1e-6)
    c.done()


def test_messages():
    """UT-9 sentences not reached by a vector: afterGap noon, sunriseOutsideDay, a seconds remainder."""
    c = _vec.Checker("E15 UT-9 message pieces")
    s = ut.settings()
    w = {"anchor": "localNoon", "anchorUsed": "localNoon", "fallback": None, "noonResolution": "afterGap",
         "jd": 2459000.5, "utcMs": (2459000.5 - 2440587.5) * MS_PER_DAY, "offsetMinutes": 60, "sunrise": None,
         "noon": {"R": {"gap": {"wallBefore": ut.wall_ms(2020, 5, 31, 12, 0, 0),
                                "wallAfter": ut.wall_ms(2020, 5, 31, 13, 0, 0)}}}}
    m = ut.time_unknown_warning((2020, 5, 31), w, 0.0, 1.0 - 1 / 24, 0, MS_PER_DAY - 3600000, 1, 1, s)["message"]
    c.eq("afterGap sentence", "12:00:00 did not occur that day (the clocks jumped from 12:00:00 to 13:00:00); the "
         "first reading after the jump, 13:00:00, is used." in m, True)
    # UT-9 <N> (fix round 3): the working moment after a jump over noon is not called local noon. Synthetic W: JD
    # 2459000.5 is 2020-05-31T00:00Z, which the +60 clock reads 01:00:00.
    c.eq("afterGap lead", m.startswith("Birth time unknown: the chart is computed for the first reading of 2020-05-31 "
                                       "after the jump, 01:00:00 (UTC+01:00), as a working assumption. "), True)
    c.eq("afterGap lead: not local noon", "local noon" in m, False)
    wn = dict(w, anchor="sunrise", fallback="noSunrise", clockSunrise=None)
    mn = ut.time_unknown_warning((2020, 5, 31), wn, 0.0, 1.0 - 1 / 24, 0, MS_PER_DAY - 3600000, 1, 1, s)["message"]
    c.eq("noSunrise + afterGap lead", mn.startswith(
        "Birth time unknown: there is no sunrise at this place on 2020-05-31 (sunrise: Hindu (disc centre, no "
        "refraction)), so the chart is computed for the first reading of 2020-05-31 after the jump, 01:00:00 "
        "(UTC+01:00), as a working assumption. 12:00:00 did not occur that day"), True)
    # <A>, <B> dated when the jump changes the date (a date-line change by a whole day)
    wd = dict(w, noon={"R": {"gap": {"wallBefore": ut.wall_ms(2020, 5, 30, 23, 30, 0) + 250,
                                     "wallAfter": ut.wall_ms(2020, 5, 31, 23, 30, 0) + 250}}})
    md = ut.time_unknown_warning((2020, 5, 31), wd, 0.0, 1.0 - 1 / 24, 0, MS_PER_DAY - 3600000, 1, 1, s)["message"]
    c.eq("dated jump", "(the clocks jumped from 23:30:00 on 2020-05-30 to 23:30:00 on 2020-05-31); the first "
         "reading after the jump, 23:30:00, is used." in md, True)
    c.eq("23 h sentence", "The civil day 2020-05-31 lasted 23 h 0 min at this place (clock change)." in m, True)
    w2 = dict(w, fallback="sunriseOutsideDay", noonResolution="single", anchor="sunrise", sunrise=2459000.4,
              sunriseReading="23:36:00 on 2020-05-30")
    d2 = ut.time_unknown_warning((2020, 5, 31), w2, 0.0, 1.0 + 61 / 86400, 0, MS_PER_DAY + 61000, 1, 1, s)
    m2 = d2["message"]
    c.eq("sunriseOutsideDay lead", m2.startswith(
        "Birth time unknown: the sunrise counted for 2020-05-31 at this place (sunrise: Hindu (disc centre, no "
        "refraction)) is at 23:36:00 on 2020-05-30, outside that civil day, so the chart is computed for local noon, "),
        True)
    c.eq("sunriseOutsideDay data", (d2["data"]["sunriseJdUt"], d2["data"]["clockSunriseJdUt"],
                                    d2["data"]["clockSunriseKind"]), (2459000.4, None, None))
    c.eq("seconds printed", "lasted 24 h 1 min 1 s at this place" in m2, True)
    c.eq("closing sentence", m2.endswith("Facts that depend on the birth time are marked undetermined."), True)
    # UT-9 sentence 4 <len> (fix round 4): from the first unit that is not zero; a zero seconds count left out. The
    # expected strings are the spec's rule applied by hand to each length.
    for secs, text in ((2, "2 s"), (59, "59 s"), (60, "1 min"), (1140, "19 min"), (712, "11 min 52 s"),
                       (139, "2 min 19 s"), (3600, "1 h 0 min"), (3601, "1 h 0 min 1 s"), (82800, "23 h 0 min"),
                       (86638, "24 h 3 min 58 s"), (86396, "23 h 59 min 56 s"), (172800, "48 h 0 min")):
        c.eq("length %d s" % secs, ut.day_length(secs), text)
        ms = ut.time_unknown_warning((2020, 5, 31), w, 0.0, secs / 86400.0, 0, secs * 1000, 1, 1, s)["message"]
        c.eq("length %d s in the message" % secs,
             "The civil day 2020-05-31 lasted %s at this place (clock change)." % text in ms, True)
    # UT-9 sentence 2, sunrise form (fix round 4): a repeated date under the sunrise anchor names both clocks
    wr = {"anchor": "sunrise", "anchorUsed": "sunrise", "fallback": None, "noonResolution": None,
          "jd": 2459000.5, "utcMs": (2459000.5 - 2440587.5) * MS_PER_DAY, "offsetMinutes": 780, "sunrise": 2459000.5,
          "repeatedDate": (780, -660), "noon": {"R": {"candidates": [(780, 0), (-660, 0)]}}}
    mr = ut.time_unknown_warning((2020, 5, 31), wr, 0.0, 2.0, 0, 2 * MS_PER_DAY, 1, 1, s)["message"]
    c.eq("repeated date, sunrise", "as a working assumption. The date 2020-05-31 occurred twice at this place (UTC+13:00 "
         "and UTC\u221211:00); the sunrise of the first is used. The civil day 2020-05-31 lasted 48 h 0 min at this "
         "place (clock change)." in mr, True)
    c.eq("repeated date, sunrise: no noon sentence", "12:00:00" in mr, False)
    wr1 = dict(wr)
    del wr1["repeatedDate"]  # a setback that repeats some hours of the date: one k, one sunrise, no sentence
    c.eq("setback, sunrise: no repeated-date sentence", "occurred twice" in ut.time_unknown_warning(
        (2020, 5, 31), wr1, 0.0, 1.0 + 1 / 24, 0, MS_PER_DAY + 3600000, 1, 1, s)["message"], False)
    c.done()


# ------------------------------------------------------------------------------------------------- properties

PROP_ZONES = ["Asia/Kolkata", "America/New_York", "Europe/London", "Australia/Sydney", "America/St_Johns",
              "Pacific/Chatham", "Asia/Tehran", "America/Sao_Paulo", "Europe/Oslo", "Pacific/Apia", "Asia/Kathmandu",
              "America/Los_Angeles"]


def random_unknown_case(rng):
    """A random (date, zone, place); about a third of the dates are a DST transition day of the zone."""
    tz = rng.choice(PROP_ZONES)
    off = zone_offset(tz)
    y = rng.randint(1950, 2080)
    if rng.random() < 0.35:
        # look for an offset change in that year and take its civil date
        t = int((datetime(y, 1, 1, tzinfo=timezone.utc) - EPOCH).total_seconds() * 1000)
        o = off(t)
        date = None
        for _ in range(366):
            t2 = t + MS_PER_DAY
            if off(t2) != o:
                lo, hi = t, t2
                while hi - lo > 60000:
                    mid = (lo + hi) // 2
                    if off(mid) == o:
                        lo = mid
                    else:
                        hi = mid
                wall = hi + off(hi) * 60000
                date = ti.utc_fields(int(wall))[:3]
                break
            t = t2
        if date is None:
            date = (y, rng.randint(1, 12), rng.randint(1, 28))
    else:
        date = (y, rng.randint(1, 12), rng.randint(1, 28))
    lat = rng.uniform(-60, 66)
    lon = rng.uniform(-180, 180)
    return tz, tuple(int(x) for x in date), {"lat": lat, "lon": lon, "elevation": 0}


def test_inv057_property():
    """UT-13 T2 (INV-057): Vimshottari and Yogini 1-3 candidates, Ashtottari 1-2, moonSigns 1-2; each list tiles
    [U0, U1) bit for bit; consecutive values distinct; counts in TIME_UNKNOWN data."""
    c = _vec.Checker("E15 T2 INV-057 property")
    rng = random.Random(1507)
    s = ut.settings()
    n_dst = 0
    for i in range(160):
        tz, date, place = random_unknown_case(rng)
        off = zone_offset(tz)
        try:
            res = ut.resolve_unknown({"date": date, "place": place, "timeMode": "zone", "timeKnown": False}, s, off)
        except ti.TimeError as e:
            c.eq("case %d %s %r unexpected error" % (i, tz, date), e.message, None)
            continue
        if ut.window_seconds(res["u0_ms"], res["u1_ms"]) != 86400:
            n_dst += 1
        sky = ut.ChartSky(s, place["lat"], place["lon"])
        signs = ut.moon_signs(sky, res["U0"], res["U1"])
        naks = ut.moon_nakshatras(sky, res["U0"], res["U1"])
        cands, _u = ut.dasha_candidates(naks, res["U0"], res["U1"], sky, s, lambda u: off(u) * 60000)
        sysn = {k: len(v) for k, v in by_system(cands).items()}
        tag = "case %d %s %r" % (i, tz, date)
        c.eq(tag + " counts in range", (1 <= len(signs) <= 2, 1 <= len(naks) <= 3, 1 <= sysn["vimshottari"] <= 3,
                                        1 <= sysn["yogini"] <= 3, 1 <= sysn["ashtottari"] <= 2),
             (True, True, True, True, True))
        for name, lst in (("signs", signs), ("naks", naks)):
            ok = (lst[0]["start"] == res["U0"] and lst[-1]["end"] == res["U1"]
                  and all(lst[j]["end"] == lst[j + 1]["start"] for j in range(len(lst) - 1))
                  and all(lst[j]["value"] != lst[j + 1]["value"] for j in range(len(lst) - 1))
                  and len({g["value"] for g in lst}) == len(lst)
                  and all(g["start"] < g["end"] for g in lst))
            c.eq(tag + " " + name + " tile", ok, True)
        c.eq(tag + " Moon value at segment starts", all(ut.nak_idx(sky.moon(g["start"])) == g["value"]
                                                        for g in naks[1:]), True)
    c.eq("some DST days sampled", n_dst >= 10, True)
    c.done()


def test_t3_first_md_within_bounds():
    """UT-13 T3: for t = s + q(e - s), the known-time first MD (dashas helpers, chart Moon at t) has the candidate's
    lord and ends within [md1EndEarliest - 1e-6, md1EndLatest + 1e-6]."""
    c = _vec.Checker("E15 T3 first-MD bounds")
    rng = random.Random(2207)
    for i in range(40):
        tz, date, place = random_unknown_case(rng)
        patch = {}
        r = rng.random()
        if r < 0.2:
            patch = {"dasha.dasha.yearLength": rng.choice(["julian", "savana", "suryaSiddhanta", "tropical"])}
        elif r < 0.3:
            patch = {"dasha.ashtottari.nakshatraScheme": "bphs28Abhijit"}
        elif r < 0.4:
            patch = {"dasha.vimshottari.startStar": rng.choice([4, 5, 8])}
        s = ut.settings(patch)
        off = zone_offset(tz)
        res = ut.resolve_unknown({"date": date, "place": place, "timeMode": "zone", "timeKnown": False}, s, off)
        sky = ut.ChartSky(s, place["lat"], place["lon"])
        naks = ut.moon_nakshatras(sky, res["U0"], res["U1"])
        cands, _u = ut.dasha_candidates(naks, res["U0"], res["U1"], sky, s)
        dst = ut.dasha_part(s)
        for x in cands:
            st, en = x["utWindow"]["start"], x["utWindow"]["end"]
            for q in (0, 0.25, 0.5, 0.75, 0.999):
                t = st + q * (en - st)
                lam = sky.moon(t)
                lord = ut.seed_lord(x["system"], lam, dst)
                end = ut.first_md_end(x["system"], t, lam, dst)
                tag = "case %d %s %s q=%g" % (i, x["system"], x["seedLord"], q)
                c.eq(tag + " lord", lord, x["seedLord"])
                c.eq(tag + " within bounds", x["md1EndEarliest"] - 1e-6 <= end <= x["md1EndLatest"] + 1e-6, True)
    c.done()


# ------------------------------------------------------------------------------------------------- UT-6.5


def test_sensitivity_range_vector():
    """UT-6.5 vector (pyswisseph, Lahiri, geocentric Moon; derived in the spec from dashas §1.8 with a = 1,
    yd = 365.256363004 and spanDeg = 40/3): New Delhi 2025-10-08, an unknown time. Vimśottarī Ketu (Aśvinī, n = 7)
    reads −1.997154 at its span's start and −2.003773 at its end; the Moon's speed turns inside, at about 20:46:15 IST
    (15.052884 °/d), where it reads (1 − 15.052884 / (40/3) × 7 × 365.256363004) / 1440 = −2.003844. So
    {lo: −2.003844, hi: −1.997154}: −2.00 and −1.99 at two places, −2.0 and −1.9 at one. Yoginī Bhrāmarī (n = 4) on
    the same span {−1.144756, −1.140933}; Śukra (n = 20, Bharaṇī to 24:00) {−5.726357, −5.726023}, −5.72 at both
    ends at two places (Venus does not change); Budha (n = 17, Revatī to 01:28) {−4.851223, −4.848668}. Null under
    calendarYear and trueSolarSidereal."""
    c = _vec.Checker("E15 UT-6.5 sensitivityRange vector")
    res, a, s = run(NEW_DELHI, "2025-10-08", {}, full=False)
    got = {(x["system"], x["seedLord"]): x for x in a["dashaCandidates"]}
    for key, (lo, hi) in ((("vimshottari", "Ke"), (-2.003844, -1.997154)),
                          (("yogini", "Bhramari"), (-1.144756, -1.140933)),
                          (("vimshottari", "Ve"), (-5.726357, -5.726023)),
                          (("vimshottari", "Me"), (-4.851223, -4.848668))):
        c.close("%s %s lo" % key, got[key]["sensitivityRange"]["lo"], lo, 1e-6)
        c.close("%s %s hi" % key, got[key]["sensitivityRange"]["hi"], hi, 1e-6)
    ke = got[("vimshottari", "Ke")]
    rng = ke["sensitivityRange"]
    sky, yd = a["sky"], 365.256363004

    def sens(t, n):  # dashas §1.8, a = 1, a linear year, spanDeg = 40/3
        return (1 - sky.body(t, "Mo")["speedLon"] / (40 / 3) * n * yd) / 1440
    a_, b_ = ke["utWindow"]["start"], ke["utWindow"]["end"] - 0.01 / 86400
    c.close("Ketu read at the span's start", sens(a_, 7), -1.997154, 1e-6)
    c.close("Ketu read at the span's end", sens(b_, 7), -2.003773, 1e-6)
    c.eq("Ketu hi is the start's read", rng["hi"], sens(a_, 7))
    c.close("Ketu lo from the turn's speed", rng["lo"], (1 - 15.052884 / (40 / 3) * 7 * yd) / 1440, 1e-6)
    c.eq("Ketu lo below the end's read (the turn is inside)", rng["lo"] < sens(b_, 7), True)

    def text(x, places):  # the printed digits, truncated (C145)
        return math.trunc(x * 10 ** places)
    c.eq("Ketu at two places", (text(rng["lo"], 2), text(rng["hi"], 2)), (-200, -199))
    c.eq("Ketu at one place", (text(rng["lo"], 1), text(rng["hi"], 1)), (-20, -19))
    ve = got[("vimshottari", "Ve")]["sensitivityRange"]
    c.eq("Venus at two places", (text(ve["lo"], 2), text(ve["hi"], 2)), (-572, -572))
    for year in ("calendarYear", "trueSolarSidereal"):
        _r, a2, _s2 = run(NEW_DELHI, "2025-10-08", {"dasha": {"dasha": {"yearLength": year}}}, full=False)
        c.eq(year + ": null", [x["sensitivityRange"] for x in a2["dashaCandidates"]], [None] * 7)
    c.done()


def _independent_read(system, lord, sky, dst, topocentric):
    """sens(t) of UT-6.5 for a candidate, read without unknown_time: (key, daysPerMinute, factor) or None (another
    first lord). Geocentric: the dashas helpers' own E14 tree (nakshatra_dasha, its seed_sensitivity; its Moon is the
    chart Moon with topocentric off). Topocentric: dashas §1.8 from the chart Moon's speed and the dashas seed
    helpers. factor = n·yd/(spanDeg·1440), the §6.5 "Precision" factor (0 under the time method)."""
    yd = ds.year_days(dst["dasha.yearLength"], dst["dasha.customYearDays"])

    def read(t):
        if not topocentric:
            tree = ds.nakshatra_dasha(system, t, dst)
            seed, sn = tree.info["seed"], tree.info["seed_sensitivity"]
            if seed["first"] != lord or sn is None:
                return None
            deg = sn["spanDeg"]
            return (deg, sn["spanDays"]), sn["daysPerMinute"], (seed["n"] * yd / (deg * 1440) if deg else 0.0)
        b = sky.body(t, "Mo")
        if system == "vimshottari":
            first, deg = ds.vimshottari_seed(b["lon"], t, "longitude", dst["vimshottari.startStar"])["lord"], 40 / 3
            n = ds.VIM_YEARS[first]
        elif system == "yogini":
            first, deg = ds.yogini_seed(b["lon"], t, "longitude")["yogini"], 40 / 3
            n = ds.YOG_YEARS[first]
        else:
            sd = ds.ashtottari_seed(b["lon"], t, dst["ashtottari.nakshatraScheme"], "longitude")
            first, n = sd["lord"], ds.ASH_YEARS[sd["lord"]]
            deg = 4 * (sd["part"]["hi"] - sd["part"]["lo"]) if sd["part"] else sd["c"] * 40 / 3
        if first != lord:
            return None
        return (deg, None), ds.days_per_minute(1, b["speedLon"] / deg, n, yd), n * yd / (deg * 1440)
    return read


def _sweep(read, a, b, steps, refine):
    """The valid reads {t: read} of a sweep of [a, b]: steps + 1 instants (the ends included); each key change between
    two of them bisected to the float resolution of t (both ends of the last bracket); and, with `refine`, around the
    least and the greatest read inside a piece, two finer sweeps of 100 points over the two steps about it."""
    out = {}
    for t in [a + k * (b - a) / steps for k in range(steps)] + [b]:
        r = read(t)
        if r is not None:
            out[t] = r
    ts = sorted(out)
    for t0, t1 in zip(ts, ts[1:]):
        if out[t0][0] != out[t1][0]:
            lo, hi = t0, t1
            while lo < (lo + hi) / 2 < hi:
                mid = (lo + hi) / 2
                r = read(mid)
                if r is not None and r[0] == out[t0][0]:
                    lo = mid
                else:
                    hi = mid
            out.update({t: read(t) for t in (lo, hi) if read(t) is not None})
    for pick in ((min, max) if refine else ()):
        for _ in range(2):
            ts = sorted(out)
            k = ts.index(pick(ts, key=lambda t: out[t][1]))
            l = ts[k - 1] if k > 0 and out[ts[k - 1]][0] == out[ts[k]][0] else ts[k]
            r = ts[k + 1] if k + 1 < len(ts) and out[ts[k + 1]][0] == out[ts[k]][0] else ts[k]
            for j in range(101):
                t = l + j * (r - l) / 100
                x = read(t)
                if x is not None and x[0] == out[ts[k]][0]:
                    out[t] = x
    return out


def test_sensitivity_range_property():
    """UT-6.5 (the oracle's twin of T14): on every candidate, lo ≤ sens(t) ≤ hi over a sweep of its read span (1441
    instants, ends included; 97 under the time method, whose pieces are constant), each key change bisected to the
    float resolution and, but under the time method, each least and greatest read refined by two finer sweeps; and lo
    and hi equal the least and the greatest of those reads. Bound: the §6.5 "Precision" (4e-8 °/d geocentric, 8e-3 °/d
    topocentric, times the largest n·yd/(spanDeg·1440) of the reads); exact under the time method. sens(t) is read
    independently (_independent_read). Days: New Delhi 2025-10-08 (Ketu's interior turn), 2025-10-02 under
    bphs28Abhijit (three pieces in the Saturn candidate), 2025-10-08 under the time method (Aṣṭottarī Rahu: three
    pieces) and on the topocentric Moon; and seeded random unknown-time charts under each linear year, both balance
    methods, bphs28Abhijit and topocentric settings."""
    c = _vec.Checker("E15 UT-6.5 sensitivityRange property")
    runs = [("New Delhi 2025-10-08", NEW_DELHI, (2025, 10, 8), {}),
            ("New Delhi 2025-10-02 bphs28Abhijit", NEW_DELHI, (2025, 10, 2),
             {"dasha.ashtottari.nakshatraScheme": "bphs28Abhijit"}),
            ("New Delhi 2025-10-08 time", NEW_DELHI, (2025, 10, 8), {"dasha.dasha.balanceMethod": "time"}),
            ("New Delhi 2025-10-08 topocentric", NEW_DELHI, (2025, 10, 8), {"core.positions.topocentric": True})]
    rng = random.Random(6505)
    for i, patch in enumerate(({"dasha.dasha.yearLength": "julian"}, {"dasha.dasha.yearLength": "savana"},
                               {"dasha.dasha.yearLength": "custom", "dasha.dasha.customYearDays": 300},
                               {"dasha.dasha.yearLength": "custom", "dasha.dasha.customYearDays": 400},
                               {"dasha.dasha.yearLength": "suryaSiddhanta", "dasha.dasha.balanceMethod": "time",
                                "dasha.ashtottari.nakshatraScheme": "bphs28Abhijit"},
                               {"dasha.dasha.yearLength": "tropical", "core.positions.topocentric": True,
                                "dasha.vimshottari.startStar": 5})):
        tz, date, place = random_unknown_case(rng)
        runs.append(("random %d %s %04d-%02d-%02d" % ((i, tz) + date), dict(place, tz=tz), date, patch))
    pieces = {}
    for label, place, date, patch in runs:
        s = ut.settings(patch)
        res = ut.resolve_unknown({"date": date, "place": place, "timeMode": "zone", "timeKnown": False}, s,
                                 zone_offset(place["tz"]))
        sky = ut.ChartSky(s, place["lat"], place["lon"], place["elevation"])
        naks = ut.moon_nakshatras(sky, res["U0"], res["U1"])
        cands, _u = ut.dasha_candidates(naks, res["U0"], res["U1"], sky, s)
        dst = ut.dasha_part(s)
        topo, time_method = s["core.positions.topocentric"], dst["dasha.balanceMethod"] == "time"
        for x in cands:
            tag = "%s %s %s" % (label, x["system"], x["seedLord"])
            rg = x["sensitivityRange"]
            a_, e_ = x["utWindow"]["start"], x["utWindow"]["end"]
            b_ = e_ - 0.01 / 86400 if e_ < res["U1"] else res["U1"]
            reads = _sweep(_independent_read(x["system"], x["seedLord"], sky, dst, topo), a_, b_,
                           96 if time_method else 1440, not time_method)
            vals = [r[1] for r in reads.values()]
            tol = 0.0 if time_method else (8e-3 if topo else 4e-8) * max(r[2] for r in reads.values())
            pieces[tag] = len({r[0] for r in reads.values()})
            c.eq(tag + " lo <= sens <= hi", [v for v in vals if not rg["lo"] - tol <= v <= rg["hi"] + tol], [])
            c.close(tag + " lo = the least read", rg["lo"], min(vals), tol)
            c.close(tag + " hi = the greatest read", rg["hi"], max(vals), tol)
    c.eq("key changes met", (pieces["New Delhi 2025-10-02 bphs28Abhijit ashtottari Sa"],
                             pieces["New Delhi 2025-10-08 time ashtottari Ra"]), (3, 3))
    c.done()


# ------------------------------------------------------------------------------------------------- UT-8.1

AYAN_CHENNAI = {"lat": 13.08784, "lon": 80.27847, "elevation": 0.0, "tz": "Asia/Kolkata"}  # the UT-8.1 vectors' place
AYAN_MODES = {"LAHIRI": swe.SIDM_LAHIRI, "RAMAN": swe.SIDM_RAMAN, "TRUE_CITRA": swe.SIDM_TRUE_CITRA,
              "TRUE_PUSHYA": swe.SIDM_TRUE_PUSHYA}
AYAN_ACCEL = 2.54e-5  # UT-8.1, °/d²: the true value's largest |Ä| over 1800–2399 (astro-core §2.2.1 "Smoothness")


def _ayanamsa_reader(mode, kind):
    """A(t) of UT-8.1 read straight from SE, without unknown_time: the mode set through astro (whose record of it the
    oracle's positions read), the flags built here from astro-core §2.2 and §2.2.1 (1), (2). Valid until another call
    sets SE's sidereal mode."""
    astro.init(AYAN_MODES[mode])
    flags = swe.FLG_SWIEPH | (swe.FLG_NONUT if kind == "mean" else 0)
    if mode in ("TRUE_CITRA", "TRUE_PUSHYA"):
        flags |= swe.FLG_NOGDEFL
    return lambda t: swe.get_ayanamsa_ex_ut(t, flags)[1]


def _dms(deg):
    """The status bar's and the header chip's text of the ayanāṃśa: degrees, minutes and seconds, truncated (C149)."""
    s = int(deg * 3600)
    return "%d°%02d′%02d″" % (s // 3600, s // 60 % 60, s % 60)


def _ayanamsa_scan(read, U0, U1, n):
    """The n + 1 reads of `read` at U0 + k (U1 − U0)/n (k < n) and U1, and the least and the greatest over [U0, U1]:
    an interior least or greatest read refined by 60 golden-section steps over the two steps about it."""
    ts = [U0 + k * (U1 - U0) / n for k in range(n)] + [U1]
    vals = [read(t) for t in ts]
    g = (math.sqrt(5) - 1) / 2
    out = []
    for sign in (-1, 1):
        k = max(range(n + 1), key=lambda j: sign * vals[j])
        if 0 < k < n:
            a, b = ts[k - 1], ts[k + 1]
            for _ in range(60):
                x, y = b - g * (b - a), a + g * (b - a)
                if sign * read(x) > sign * read(y):
                    b = y
                else:
                    a = x
            out.append(read((a + b) / 2))
        else:
            out.append(vals[k])
    return vals, out[0], out[1]


def _ist(res, t):
    """Seconds after the window's start (IST midnight on the UT-8.1 vector dates)."""
    return (t - res["U0"]) * 86400


def _crossing(read, a, b, x):
    """The instant in [a, b] where read passes x (read(a) and read(b) on either side), by bisection to 1e-9 d."""
    below = read(a) < x
    while b - a > 1e-9:
        m = (a + b) / 2
        if (read(m) < x) == below:
            a = m
        else:
            b = m
    return a


def test_ayanamsa_range_vectors():
    """UT-8.1 vectors (pyswisseph 2.10.03, LAHIRI true; Chennai 13.08784 N 80.27847 E, Asia/Kolkata, default settings,
    an unknown time), within 2e-4″: 1974-08-23 {84627.9472″, 84628.0708″}, no turn, printed 23°30′27″ and 23°30′28″;
    1980-03-16 {84881.2072″, 84881.2117″}, the greatest a turn at about 12:19 IST above both ends, 23°34′41″ at both;
    1990-10-04 {85433.9987″, 85434.0043″}, the least a turn at about 16:24 IST, both ends 23°43′54″ and the least
    23°43′53″. The oracle's own figures (derived: a scan of A at every second of the window, each interior extreme
    refined by golden-section; the arcsecond crossings bisected): 1980-03-15 {84881.1647″, 84881.2072″}, no turn,
    23°34′41″ at both; on 1974-08-23 A reaches 23°30′28″ at 11:14:31.4 IST, and on 1990-10-04 it prints 23°43′53″ from
    09:10:01.1 to 22:56:19.4 IST. Each range also equals the test's own scan of A at every minute of the window within
    the UT-8.1 bound."""
    c = _vec.Checker("E15 UT-8.1 ayanamsaRange vectors")
    rows = (("1974-08-23", (84627.9472, 84628.0708), ("23°30′27″", "23°30′28″"), None),
            ("1980-03-15", (84881.1647, 84881.2072), ("23°34′41″", "23°34′41″"), None),
            ("1980-03-16", (84881.2072, 84881.2117), ("23°34′41″", "23°34′41″"), ("hi", 12 * 3600 + 19 * 60)),
            ("1990-10-04", (85433.9987, 85434.0043), ("23°43′53″", "23°43′54″"), ("lo", 16 * 3600 + 24 * 60)))
    for date, (lo, hi), texts, turn in rows:
        res, a, _s = run(AYAN_CHENNAI, date, {}, full=False)
        rg = a["ayanamsaRange"]
        c.close(date + " lo (″)", rg["lo"] * 3600, lo, 2e-4)
        c.close(date + " hi (″)", rg["hi"] * 3600, hi, 2e-4)
        c.eq(date + " printed", (_dms(rg["lo"]), _dms(rg["hi"])), texts)
        read = _ayanamsa_reader("LAHIRI", "true")
        vals, s_lo, s_hi = _ayanamsa_scan(read, res["U0"], res["U1"], 1440)
        bound = AYAN_ACCEL * ((res["U1"] - res["U0"]) / 24) ** 2 / 4
        c.close(date + " lo = the scan's least", rg["lo"], s_lo, bound)
        c.close(date + " hi = the scan's greatest", rg["hi"], s_hi, bound)
        ends = (min(vals[0], vals[-1]), max(vals[0], vals[-1]))
        if turn is None:
            c.eq(date + " no turn: the ends", (rg["lo"], rg["hi"]), ends)
        else:
            end, at = turn
            k = max(range(1441), key=lambda j: vals[j] if end == "hi" else -vals[j])
            c.close(date + " the turn (s after 00:00 IST)", _ist(res, res["U0"] + k / 1440), at, 60)
            c.eq(date + " the turn beyond both ends", rg[end] > ends[1] if end == "hi" else rg[end] < ends[0], True)
    res, _a, _s = run(AYAN_CHENNAI, "1974-08-23", {}, full=False)
    read = _ayanamsa_reader("LAHIRI", "true")
    c.close("1974-08-23 23°30′28″ from (s)", _ist(res, _crossing(read, res["U0"], res["U1"], 84628 / 3600)),
            11 * 3600 + 14 * 60 + 31.4, 0.1)
    res, a, _s = run(AYAN_CHENNAI, "1990-10-04", {}, full=False)
    read = _ayanamsa_reader("LAHIRI", "true")
    t_min = res["U0"] + (16 * 3600 + 24 * 60) / 86400
    c.close("1990-10-04 23°43′53″ from (s)", _ist(res, _crossing(read, res["U0"], t_min, 85434 / 3600)),
            9 * 3600 + 10 * 60 + 1.1, 0.1)
    c.close("1990-10-04 23°43′53″ to (s)", _ist(res, _crossing(read, t_min, res["U1"], 85434 / 3600)),
            22 * 3600 + 56 * 60 + 19.4, 0.1)
    c.eq("1990-10-04 the ends alone print one text", (_dms(read(res["U0"])), _dms(read(res["U1"]))),
         ("23°43′54″", "23°43′54″"))
    c.done()


def _mean_pushya_turn_day():
    """A UTC day [U0, U0 + 1] of 2026 on which the mean TRUE_PUSHYA value's rate changes sign (the star's annual
    aberration, UT-8.1): the first change of the sign of A(t + h) − A(t − h), h = 2^-10 d, at noon of each day."""
    read = _ayanamsa_reader("TRUE_PUSHYA", "mean")
    h = 2.0 ** -10
    t0 = swe.julday(2026, 1, 1, 12.0)
    signs = [read(t0 + d + h) > read(t0 + d - h) for d in range(366)]
    d = next(d for d in range(365) if signs[d] != signs[d + 1])
    return t0 + d, t0 + d + 1


def test_ayanamsa_range_property():
    """UT-8.1 (the oracle's twin of T15): under LAHIRI, RAMAN, TRUE_CITRA and TRUE_PUSHYA, true and mean, on the §8.1
    vector dates, seeded random unknown-time charts, Apia's repeated date 1892-07-04 (a 48-h window, UT-3) and a day on
    which the mean TRUE_PUSHYA value turns: lo ≤ A(t) ≤ hi at 1441 instants of the window (its ends included), and lo
    and hi equal to the least and the greatest of those reads, within the UT-8.1 bound |Ä|·Δ²/4 (Δ one step,
    (U1 − U0)/24), 1e-8° more under the true TRUE_CITRA. The mean LAHIRI value gives {A(U0), A(U1)} exactly. A is
    read straight from SE (_ayanamsa_reader)."""
    c = _vec.Checker("E15 UT-8.1 ayanamsaRange property")
    windows = []
    for date in ("1974-08-23", "1980-03-16", "1990-10-04"):
        res, _a, _s = run(AYAN_CHENNAI, date, {}, full=False)
        windows.append(("Chennai " + date, res["U0"], res["U1"]))
    rng = random.Random(8101)
    for i in range(4):
        tz, date, place = random_unknown_case(rng)
        s = ut.settings()
        res = ut.resolve_unknown({"date": date, "place": dict(place, tz=tz), "timeMode": "zone", "timeKnown": False},
                                 s, zone_offset(tz))
        windows.append(("random %d %s %04d-%02d-%02d" % ((i, tz) + date), res["U0"], res["U1"]))
    v = VEC["E15-V27"]
    policy = next(iter(v["expected"]["policies"].values()))
    res, _a, _s = run(v["input"]["place"], v["input"]["date"], policy["settings"], full=False,
                      lmt_end=iso_ms(APIA_LMT_END))
    c.eq("Apia 1892-07-04 is a 48-h window", round((res["U1"] - res["U0"]) * 24), 48)
    windows.append(("Apia 1892-07-04", res["U0"], res["U1"]))
    windows.append(("the mean TRUE_PUSHYA turn day",) + _mean_pushya_turn_day())
    turns = set()
    for label, U0, U1 in windows:
        for mode in AYAN_MODES:
            for kind in ("true", "mean"):
                tag = "%s %s %s" % (label, mode, kind)
                rg = ut.ayanamsa_range(ut.settings({"core.ayanamsa.mode": mode, "core.ayanamsa.display": kind}), U0, U1)
                read = _ayanamsa_reader(mode, kind)
                vals = [read(U0 + k * (U1 - U0) / 1440) for k in range(1440)] + [read(U1)]
                bound = AYAN_ACCEL * ((U1 - U0) / 24) ** 2 / 4 + (1e-8 if (mode, kind) == ("TRUE_CITRA", "true") else 0)
                c.eq(tag + " lo <= A <= hi", [x for x in vals if not rg["lo"] - bound <= x <= rg["hi"] + bound], [])
                c.close(tag + " lo = the least read", rg["lo"], min(vals), bound)
                c.close(tag + " hi = the greatest read", rg["hi"], max(vals), bound)
                if rg["lo"] < min(vals[0], vals[-1]) or rg["hi"] > max(vals[0], vals[-1]):
                    turns.add((label, mode, kind))
                if (mode, kind) == ("LAHIRI", "mean"):
                    c.eq(tag + " the ends exactly", rg, {"lo": read(U0), "hi": read(U1)})
    c.eq("interior turns met", [(label, "LAHIRI", "true") in turns for label in ("Chennai 1980-03-16",
                                                                                   "Chennai 1990-10-04")]
         + [("the mean TRUE_PUSHYA turn day", "TRUE_PUSHYA", "mean") in turns], [True] * 3)
    c.done()


# T4: dump-family extractors of the known-time chart at t (the value each conditional key names)
def _facts(t, ctx):
    sky, s = ctx["sky"], ctx["s"]
    out = {}
    lons = {}
    for P in ut.PLANET_IDS:
        b = sky.body(t, P)
        lam = b["lon"]
        lons[P] = lam
        out["bodies.%s.sign" % P] = ut.sign_idx(lam)
        out["bodies.%s.nakshatra" % P] = ut.nak_idx(lam)
        out["bodies.%s.pada" % P] = ut.pada_global(lam)
        out["bodies.%s.motion" % P] = ut.motion_pair(P, b["speedLon"], s)
        for K in vg.DUMP_VARGAS:
            # UT-7.2: the key covers the varga sign and the part (D1: the sign)
            out["vargas.%s.%s" % (K, P)] = vg.varga_sign(lam, K) if K == "D1" else ut.varga_sign_part(K)(lam)
        out["avasthas.baladi.%s" % P] = ut.baladi_name(lam)
    # ruling W14: the label shown (vargas §1.5.2 display), the vargottama test, the Sun-based upagrahas
    d1 = {P: ut.sign_idx(lons[P]) for P in ut.PLANET_IDS}
    gs = ut.graha_part(s)
    for P in ut.PLANET_IDS:
        for K in vg.DUMP_VARGAS:
            vs = vg.varga_sign(lons[P], K)
            out["vargas.%s.%s.dignity" % (K, P)] = vg.varga_dignity(P, vs, d1, gs,
                                                                     lons[P] if K == "D1" else None)["display"]
            if K != "D1":
                out["vargas.%s.%s.sameAsD1" % (K, P)] = vs == d1[P]
            out["vargas.%s.%s.signLord" % (K, P)] = ut.dg.LORD[vs]  # 2026-12-13
    for X, name in ut.UPAGRAHA_NAMES.items():
        u = ut.upagraha_lon(X, lons["Su"])
        out["upagrahas." + name] = u
        out["upagrahas.%s.sign" % name] = ut.sign_idx(u)
    for P in ut.PLANET_IDS:
        out["tara.%s" % P] = (ut.nak_idx(lons[P]) - ut.nak_idx(lons["Mo"])) % 27
    out["natures.Mo"] = ut.norm360(lons["Mo"] - lons["Su"]) < 180
    ps = ut.panchanga_part(s)
    with p.basis(p.chart_geo(ps)):
        ls, lm = p.sun_moon(t)
        E = p.elong(ls, lm)
        out["panchanga.tithi"] = p.tithi_index(E)
        out["panchanga.karana"] = p.karana_index(E)
        out["panchanga.nakshatra"] = ut.pada_global(lm)
        out["panchanga.moonSign"] = p.sign_index(lm)
        out["panchanga.sunSign"] = p.sign_index(ls)
        out["panchanga.paksha"] = p.paksha_of(E)
    with p.basis(p.cal_settings(ps)):
        ls, lm = p.sun_moon(t)
        out["panchanga.yoga"] = p.yoga_index(p.yoga_angle(ls, lm))
    out.update(day_keys(ctx["days"], t))
    return out


def day_keys(days, t):
    """panchanga.vara / sun / dayNight of the known-time chart at t (panchanga §8: day/night = t < sunset)."""
    d = ut.day_facts(days, t)
    return {"panchanga.vara": d["vara"], "panchanga.sun": (d["sunrise"], d["sunset"], d["next_sunrise"]),
            "panchanga.dayNight": d["day_night"]}


def test_t4_soundness_dump_families():
    """UT-13 T4 (dump families): a fact whose key is not flagged has the same value at U0 + j(U1 - U0)/48."""
    c = _vec.Checker("E15 T4 soundness (dump families)")
    rng = random.Random(4807)
    flagged_seen = set()
    for i in range(18):
        tz, date, place = random_unknown_case(rng)
        patch = {}
        if i % 6 == 5:
            patch = {"core.nodes.type": "true"}
        elif i % 6 == 4:
            patch = {"core.positions.topocentric": True}
        s = ut.settings(patch)
        off = zone_offset(tz)
        res = ut.resolve_unknown({"date": date, "place": place, "timeMode": "zone", "timeKnown": False}, s, off)
        a = ut.analyse(res, place, full=False)
        flagged = set(a["conditional"])
        flagged_seen |= flagged
        k = ut.date_line_shift_minutes(res["working"]["offsetMinutes"], place["lon"])
        ctx = {"sky": a["sky"], "s": s,
               "days": astro.sun_days(place["lat"], place["lon"], astro.sun_opts(ut.sky_part(s), 0.0), shift=k)}
        U0, U1 = res["U0"], res["U1"]
        ref = _facts(res["working"]["jd"], ctx)
        bad = set()
        for j in range(48):
            f = _facts(U0 + j * (U1 - U0) / 48, ctx)
            for key, val in f.items():
                if key not in flagged and val != ref[key]:
                    bad.add(key)
        c.eq("case %d %s %r unflagged keys constant" % (i, tz, date), sorted(bad), [])
    c.eq("families exercised", {k.split(".")[0] for k in flagged_seen} >= {"bodies", "vargas", "tara", "panchanga",
                                                                            "upagrahas"}, True)
    c.eq("ruling W14 suffixes exercised", {k.rsplit(".", 1)[1] for k in flagged_seen} >= {"dignity", "sameAsD1"}, True)
    c.done()


def test_motion_rule_last_step_and_guard():
    """UT-7.2 bodies.<P>.motion (fix round 2). `stationary` is a threshold on |v| (astro-core §7.1) and turns without a
    station: in the last sample step (Sydney 2024-04-01 Me, New Delhi 2026-12-11 Ju: stationary at 23:59, not at the
    working chart) the pair at t_24 = U1 is needed; with stationaryFraction 0.611276632 the Mars threshold lies about
    4e-8 deg/d below the 2020-10-12 retrograde speed peak (01:39 UT), between the hourly samples of the Kathmandu day,
    so only the guard sees it. The true node with alwaysRetrograde off is always flagged: New Delhi 2024-04-06 is
    direct all day but for about 17 s at 23:09:41-23:09:58 IST, where SE's true node jumps at a Moon ephemeris segment
    boundary and its speed reads -0.013 deg/d. Each case: the key is flagged, and the known-time pair at the named
    instants differs from the working chart's. And under alwaysRetrograde the nodes are never flagged (the pair is
    constant), true node or not."""
    c = _vec.Checker("E15 UT-7.2 motion rule (fix round 2)")
    cases = [
        ("Sydney", {"lat": -33.86785, "lon": 151.20732, "elevation": 0.0, "tz": "Australia/Sydney"}, "2024-04-01", {},
         "Me", ((23, 30), (23, 59))),
        ("New Delhi", {"lat": 28.63576, "lon": 77.22445, "elevation": 0.0, "tz": "Asia/Kolkata"}, "2026-12-11", {},
         "Ju", ((23, 59),)),
        ("Kathmandu", {"lat": 27.70169, "lon": 85.3206, "elevation": 0.0, "tz": "Asia/Kathmandu"}, "2020-10-12",
         {"core": {"motion": {"stationaryFraction": 0.611276632}}}, "Ma", ((7, 20), (7, 30))),
        ("New Delhi true node", {"lat": 28.63576, "lon": 77.22445, "elevation": 0.0, "tz": "Asia/Kolkata"},
         "2024-04-06", {"core": {"nodes": {"type": "true", "alwaysRetrograde": False}}}, "Ra", ((23, 9, 50),)),
    ]
    for name, place, date, patch, P, walls in cases:
        res, a, s = run(place, date, patch, full=False)
        U0, U1 = res["U0"], res["U1"]
        c.close(name + " ordinary day (min of JD UT)", (U1 - U0) * 1440, 1440.0, 1e-3)
        flagged = set(a["conditional"])
        c.eq("%s bodies.%s.motion flagged" % (name, P), "bodies.%s.motion" % P in flagged, True)
        sky = a["sky"]
        w = ut.motion_pair(P, sky.body(res["working"]["jd"], P)["speedLon"], s)
        for wall in walls:
            t = U0 + (wall[0] * 3600 + wall[1] * 60 + (wall[2] if len(wall) > 2 else 0)) / 86400.0
            c.eq("%s %s %s pair differs from the working chart's %r" % (name, wall, P, w),
                 ut.motion_pair(P, sky.body(t, P)["speedLon"], s) != w, True)
        if name == "New Delhi true node":
            # direct at every sample, no station: only the true-node clause flags it
            c.eq("true node samples all direct", {ut.motion_pair(P, v, s) for (_t, _l, v) in a["arcs"][P]["samples"]},
                 {(False, False)})
            c.eq("true node no station", a["arcs"][P]["stations"], [])
            c.eq("Ke flagged too", "bodies.Ke.motion" in flagged, True)
            # 2024-12-08: the true node turns direct in the IST day (a station between two samples)
            _r, a2, _s = run(place, "2024-12-08", {"core": {"nodes": {"type": "true"}}}, full=False)
            c.eq("2024-12-08 true node has a station", len(a2["arcs"]["Ra"]["stations"]) >= 1, True)
            c.eq("true node under alwaysRetrograde: never", [k for k in a2["conditional"] if k.endswith(".motion")
                                                                and k.split(".")[1] in ("Ra", "Ke")], [])
        if name == "Kathmandu":
            # no sample sees the turn: the guard is what flags it
            pairs = {ut.motion_pair(P, v, s) for (_t, _l, v) in a["arcs"][P]["samples"]}
            c.eq("Kathmandu samples all (retrograde, stationary)", pairs, {(True, True)})
            c.eq("Kathmandu no station", a["arcs"][P]["stations"], [])
    c.done()


def test_varga_walk_sign_and_part():
    """UT-7.2 `vargas.<K>.<P>`: the walk value is (varga sign, part). Hand-derived from the vargas §2 rules (BPHS):
    D2 Parāśara gives an odd sign's 2nd half and an even sign's 1st half to Cn, so a graha moving Ar 29.9° → Ta 0.1°
    keeps the D2 sign Cn while its part goes 1 → 0 (flagged); D9 (movable Ar from Ar, fixed Ta from Cp) moves
    Sg → Cp across the same boundary; inside Ar 3°20′–6°40′ (D9 part 1, Ta) nothing changes; D30 Ar 4.9° → 5.1°
    crosses the 5° segment start (Ma → Sa: Ar → Aq)."""
    c = _vec.Checker("E15 UT-7.2 varga walk (sign, part)")

    def arc(a, b):
        return {"kind": "direct", "a": a, "b": b}
    d2 = ut.varga_sign_part("D2")
    c.eq("D2 Ar 29.9", d2(29.9), (3, 1))
    c.eq("D2 Ta 0.1", d2(30.1), (3, 0))
    c.eq("D2 sign-only walk sees one value", ut.walk_flag(arc(29.9, 30.1), ut.partition_varga("D2"),
                                                          lambda x: vg.varga_sign(x, "D2")), False)
    c.eq("D2 (sign, part) walk flags", ut.walk_flag(arc(29.9, 30.1), ut.partition_varga("D2"), d2), True)
    d9 = ut.varga_sign_part("D9")
    c.eq("D9 Ar 29.9 / Ta 0.1", (d9(29.9), d9(30.1)), ((8, 8), (9, 0)))
    c.eq("D9 across Ar/Ta flags", ut.walk_flag(arc(29.9, 30.1), ut.partition_varga("D9"), d9), True)
    c.eq("D9 inside one part", ut.walk_flag(arc(3.5, 6.5), ut.partition_varga("D9"), d9), False)
    d30 = ut.varga_sign_part("D30")
    c.eq("D30 Ar 4.9 / 5.1", (d30(4.9), d30(5.1)), ((0, 0), (10, 1)))
    c.eq("D30 Ta 11.9 / 12.1 (even: 5-12 Vi, 12-20 Pi)", (d30(41.9), d30(42.1)), ((5, 1), (11, 2)))
    c.eq("D30 across 5 deg flags", ut.walk_flag(arc(4.9, 5.1), ut.partition_varga("D30"), d30), True)
    c.done()


# ------------------------------------------------------------------------------------------------- dump section


def _gen_case(i, jd, lat, lon, calc=None):
    case = {"id": "ut-%d" % i, "jd_ut": jd, "lat": lat, "lon": lon, "alt": 0.0,
            "tz_offset_hours": round(lon / 15 * 2) / 2, "delta_t": swe.deltat(jd)}
    if calc is not None:
        case["dump_settings"] = {"calc": calc}
    return case


def test_dump_section():
    """UT-12: key order, window from the case's fixed offset, sorted families only, VARIANTS behaviour, and the
    registry entry."""
    c = _vec.Checker("E15 UT-12 unknown-ext dump")
    c.eq("registry", dump_registry.EXTERNAL.get("unknown-ext"), [("unknown_time", "unknown_ext")])
    c.eq("registry EXT_KEYS", "unknown-ext" in dump_registry.EXT_KEYS, True)
    keys = ["date", "window_start_jd", "window_end_jd", "anchor", "anchor_used", "fallback", "working_jd", "moon_signs",
            "moon_nakshatras", "dasha_candidates", "unavailable", "indeterminate_conditional", "lat_range",
            "varga_deg_arcs",  # UT-8 vargaDegArcs, since the Wave 2A residue
            "moon_padas", "varas",  # UT-5 moonPadas and UT-5.1 varas, since 2026-12-13
            "ayanamsa_range"]  # UT-8.1 ayanamsaRange, since 2026-12-17 (C149)
    cand_keys = ["system", "seed_lord", "years", "nakshatras", "start_jd", "end_jd", "md1_end_earliest_jd",
                 "md1_end_latest_jd", "sensitivity_range"]  # UT-6.5 sensitivity_range since C145
    # UT-12 families (dignity.combustion.<P>[.orb], dignity.yuddha.<P>, points.pushkara.<P>, natures.Me and the
    # per-graha avasthas.jagradadi.<P> / avasthas.deeptadi.<P> since the Wave 2A close; this list lacked natures.Me,
    # which became a family in the same round; ruling W14 added vargas.<K>.<P>.dignity, vargas.<K>.<P>.sameAsD1 and
    # the Sun-based upagrahas.<name>[.sign]; in the same residue the strength keys strength.shadbala.<C>[.<P>],
    # strength.shadbala.saptavargaja.<V>[.<P>] and strength.ishtaKashta[.<P>], and the lat_range field)
    families = ("bodies.", "vargas.", "tara.", "avasthas.baladi.", "avasthas.jagradadi.", "avasthas.deeptadi.",
                "natures.Mo", "natures.Me", "panchanga.", "dignity.combustion.", "dignity.yuddha.", "points.pushkara.",
                "upagrahas.", "strength.shadbala.", "strength.ishtaKashta", "strength.ahargana",
                "strength.moonPakshaBenefic",
                # the state walk (UT-7.1(d), Wave 2A residue): per-fact keys, never the record keys
                "karakas.", "arudhas.", "argala.", "ashtakavarga.", "dignity.aspects.")
    grahas = "(%s)" % "|".join(ut.PLANET_IDS)
    rng = random.Random(1212)
    for i in range(6):
        jd = rng.uniform(2415020.5, 2488069.5)
        lat, lon = rng.uniform(-60, 66), rng.uniform(-180, 180)
        case = _gen_case(i, jd, lat, lon)
        with dump_settings.case_scope(case):
            out = ut.unknown_ext(case)
        c.eq("case %d keys" % i, list(out), keys)
        o = case["tz_offset_hours"]
        jdn = math.floor(jd + 0.5 + o / 24)
        c.eq("case %d window" % i, (out["window_start_jd"], out["window_end_jd"]),
             (jdn - 0.5 - o / 24, jdn - 0.5 - o / 24 + 1))
        c.eq("case %d working = noon" % i, out["working_jd"], out["window_start_jd"] + 0.5)
        c.eq("case %d window holds the case instant" % i, out["window_start_jd"] <= jd < out["window_end_jd"], True)
        c.eq("case %d date" % i, out["date"], "%04d-%02d-%02d" % px.civil_date(jd, o))
        c.eq("case %d candidate keys" % i, all(list(x) == cand_keys for x in out["dasha_candidates"]), True)
        c.eq("case %d sorted keys" % i, out["indeterminate_conditional"], sorted(set(out["indeterminate_conditional"])))
        c.eq("case %d families only" % i, all(k.startswith(families) for k in out["indeterminate_conditional"]), True)
        # the .dignity keys are the per-varga labels of the nine grahas (ruling W14; this check read "no .dignity key"
        # before vargas.<K>.<P>.dignity became a dump family)
        c.eq("case %d dignity keys per varga and graha" % i,
             [k for k in out["indeterminate_conditional"]
              if k.endswith(".dignity") and not re.fullmatch(r"vargas\.D\d+\.%s\.dignity" % grahas, k)], [])
        c.eq("case %d Moon pada always flagged" % i, "bodies.Mo.pada" in out["indeterminate_conditional"], True)
        # the strength keys (the case's record exists at jd_ut for these latitudes): Uccha always, Naisargika never
        c.eq("case %d strength keys" % i,
             ["strength.shadbala.uchcha.Mo" in out["indeterminate_conditional"],
              "strength.ishtaKashta.Su" in out["indeterminate_conditional"],
              [k for k in out["indeterminate_conditional"] if k.startswith("strength.shadbala.naisargika")]],
             [True, True, []])
        # UT-8 latitude range: PLANET_IDS order, lo <= hi, the nodes 0, the case instant's latitude inside
        lr = out["lat_range"]
        c.eq("case %d lat_range keys" % i, [list(lr), [list(v) for v in lr.values()]],
             [ut.PLANET_IDS, [["lat_lo", "lat_hi"]] * 9])
        c.eq("case %d lat_range nodes" % i, [lr["Ra"], lr["Ke"]], [{"lat_lo": 0.0, "lat_hi": 0.0}] * 2)
        sky = ut.ChartSky(ut.settings(), lat, lon, 0.0)
        c.eq("case %d lat at jd_ut inside" % i,
             [P for P in ut.SEVEN if not lr[P]["lat_lo"] <= sky.body(jd, P)["lat"] <= lr[P]["lat_hi"]], [])
        c.eq("case %d unavailable" % i, out["unavailable"], [{"system": "chara", "reason": "lagnaSeed"}])
        # UT-8.1 ayanamsa_range: {lo, hi}, the case instant's true LAHIRI value inside
        ar = out["ayanamsa_range"]
        c.eq("case %d ayanamsa_range" % i, (list(ar), ar["lo"] <= _ayanamsa_reader("LAHIRI", "true")(jd) <= ar["hi"]),
             (["lo", "hi"], True))
        json.dumps(out)  # JSON-serialisable
        # sunrise anchor: S in the window, or a fallback with W = noon
        case2 = _gen_case(i, jd, lat, lon, {"core": {"time": {"unknownAnchor": "sunrise"}}})
        dump_settings.check(case2, ut.VARIANTS["unknown-ext"])
        with dump_settings.case_scope(case2):
            out2 = ut.unknown_ext(case2)
        if out2["anchor_used"] == "sunrise":
            ok = out2["window_start_jd"] <= out2["working_jd"] < out2["window_end_jd"] and out2["fallback"] is None
        else:
            ok = out2["working_jd"] == out2["window_start_jd"] + 0.5 and out2["fallback"] in ut.FALLBACKS
        c.eq("case %d sunrise anchor" % i, (out2["anchor"], ok), ("sunrise", True))
        c.eq("case %d sunrise keeps lists" % i, out2["moon_nakshatras"], out["moon_nakshatras"])
    # lagna seed: no Vimshottari candidates
    case3 = _gen_case(9, 2460000.3, 28.6, 77.2, {"dasha": {"vimshottari": {"seed": "lagna"}}})
    with dump_settings.case_scope(case3):
        out3 = ut.unknown_ext(case3)
    c.eq("lagna seed unavailable", out3["unavailable"],
         [{"system": "vimshottari", "reason": "lagnaSeed"}, {"system": "chara", "reason": "lagnaSeed"}])
    c.eq("lagna seed: no vimshottari", any(x["system"] == "vimshottari" for x in out3["dasha_candidates"]), False)
    # core.ayanamsa.display is declared (UT-8.1): under 'mean' the LAHIRI range is the window ends' mean values
    case_m = _gen_case(14, 2460000.3, 28.6, 77.2, {"core": {"ayanamsa": {"display": "mean"}}})
    dump_settings.check(case_m, ut.VARIANTS["unknown-ext"])
    with dump_settings.case_scope(case_m):
        out_m = ut.unknown_ext(case_m)
    mean = _ayanamsa_reader("LAHIRI", "mean")
    c.eq("display mean: the ends' mean values", out_m["ayanamsa_range"],
         {"lo": mean(out_m["window_start_jd"]), "hi": mean(out_m["window_end_jd"])})
    # an undeclared leaf nulls the section (dump.py)
    for calc in ({"core": {"ayanamsa": {"mode": "RAMAN"}}}, {"vargas": {"d2": {"method": "parivritti"}}}):
        try:
            dump_settings.check(_gen_case(10, 2460000.3, 28.6, 77.2, calc), ut.VARIANTS["unknown-ext"])
            c.eq("%r rejected" % calc, False, True)
        except dump_settings.UnsupportedVariant:
            c.eq("%r rejected" % calc, True, True)
    # balanceMethod time is declared, but not together with topocentric (the dashas helpers' Moon is geocentric)
    case_t = _gen_case(12, 2460000.3, 28.6, 77.2, {"dasha": {"dasha": {"balanceMethod": "time"}}})
    with dump_settings.case_scope(case_t):
        out_t = ut.unknown_ext(case_t)
    c.eq("time balance: same candidates", [(x["system"], x["seed_lord"]) for x in out_t["dasha_candidates"]],
         [(x["system"], x["seed_lord"]) for x in ut.unknown_ext(_gen_case(12, 2460000.3, 28.6, 77.2))
          ["dasha_candidates"]])
    case_tt = _gen_case(13, 2460000.3, 28.6, 77.2, {"dasha": {"dasha": {"balanceMethod": "time"}},
                                                     "core": {"positions": {"topocentric": True}}})
    try:
        with dump_settings.case_scope(case_tt):
            ut.unknown_ext(case_tt)
        c.eq("time + topocentric rejected", False, True)
    except dump_settings.UnsupportedVariant:
        c.eq("time + topocentric rejected", True, True)
    case4 = _gen_case(11, 2460000.3, 28.6, 77.2, {"core": {"ayanamsa": {"mode": "RAMAN"}}})
    externals = {"unknown-ext": (ut.unknown_ext, tuple(ut.VARIANTS["unknown-ext"]))}
    out4 = dump.dump_case(case4, externals)
    c.eq("undeclared leaf -> null", out4.get("unknown-ext", "missing"), None)
    c.done()


def test_dump_matches_resolution_path():
    """The UT-12 section equals the UT-1 … UT-7 path for a fixedOffset input at the case's offset (same window, same
    lists, same candidates, same families)."""
    c = _vec.Checker("E15 UT-12 = fixedOffset path")
    rng = random.Random(77)
    for i in range(4):
        jd = rng.uniform(2440000.5, 2470000.5)
        lat, lon = rng.uniform(-50, 60), rng.uniform(-170, 170)
        case = _gen_case(i, jd, lat, lon)
        with dump_settings.case_scope(case):
            out = ut.unknown_ext(case)
        o = case["tz_offset_hours"]
        ymd = px.civil_date(jd, o)
        s = ut.settings({"core.time.jdConversion": "julday"})
        res = ut.resolve_unknown({"date": ymd, "place": {"lat": lat, "lon": lon, "elevation": 0.0},
                                  "timeMode": "fixedOffset", "fixedOffsetMinutes": o * 60, "timeKnown": False}, s)
        a = ut.analyse(res, {"lat": lat, "lon": lon, "elevation": 0.0}, full=False,
                       calendar_zone={"kind": "fixed", "offsetMinutes": o * 60})
        c.close("case %d U0" % i, res["U0"], out["window_start_jd"], 1e-9)
        c.close("case %d U1" % i, res["U1"], out["window_end_jd"], 1e-9)
        c.eq("case %d sign values" % i, [g["value"] for g in a["moonSigns"]], [g["value"] for g in out["moon_signs"]])
        c.eq("case %d nak values" % i, [g["value"] for g in a["moonNakshatras"]],
             [g["value"] for g in out["moon_nakshatras"]])
        c.eq("case %d candidates" % i, [(x["system"], x["seedLord"], x["nakshatras"]) for x in a["dashaCandidates"]],
             [(x["system"], x["seed_lord"], x["nakshatras"]) for x in out["dasha_candidates"]])
        for x, y in zip(a["dashaCandidates"], out["dasha_candidates"]):  # UT-6.5 on windows 1e-9 d apart
            for end in ("lo", "hi"):
                c.close("case %d %s %s sensitivity %s" % (i, x["system"], x["seedLord"], end),
                        x["sensitivityRange"][end], y["sensitivity_range"][end], 1e-9)
        c.eq("case %d families" % i, a["conditional"], out["indeterminate_conditional"])
        c.eq("case %d lat_range" % i, {P: list(v) for P, v in a["detail"]["latRange"].items()},
             {P: [v["lat_lo"], v["lat_hi"]] for P, v in out["lat_range"].items()})
        for end in ("lo", "hi"):  # UT-8.1 on windows 1e-9 d apart (the value moves under 1e-6 °/d)
            c.close("case %d ayanamsa %s" % (i, end), a["ayanamsaRange"][end], out["ayanamsa_range"][end], 1e-12)
    c.done()


# ---------------------------------------------------------------- V17 … V21 (integration with E4b, E4c and E5)


def reading_ms(text):
    """A clock reading 'HH:MM:SS on YYYY-MM-DD' (or 'HH:MM:SS') as wall ms (seconds of the day for the bare time)."""
    hms, _, date = text.partition(" on ")
    h, mi, sec = (int(x) for x in hms.split(":"))
    if not date:
        return ((h * 60 + mi) * 60 + sec) * 1000
    y, m, d = (int(x) for x in date.split("-"))
    return iso_ms("%04d-%02d-%02dT%02d:%02d:%02d.000Z" % (y, m, d, h, mi, sec))


def wall_iso_ms(text, bare=False):
    """A fixture wall time 'YYYY-MM-DDTHH:MM:SS(.s)' as wall ms ('bare': its time of day only)."""
    if bare:
        text = "1970-01-01T" + text[11:]
    if "." not in text:
        text += ".0"
    return iso_ms(text + "Z")


def check_pattern(c, label, message, pattern, clocks, tol_s):
    """E15.json schema warningMessagePattern: the message is the pattern with each <r>, <s>, <T> a clock reading within
    tol_s (+1 s for the truncated seconds) of the fixture's wall time."""
    names = []

    def slot(m):
        names.append(m.group(1))
        return r"(\d{2}:\d{2}:\d{2})" if m.group(1) == "T" else r"(\d{2}:\d{2}:\d{2} on \d{4}-\d{2}-\d{2})"
    rx = re.sub(r"<([rsT])>", slot, re.escape(pattern).replace(r"\<", "<").replace(r"\>", ">"))
    m = re.fullmatch(rx, message)
    c.eq(label + " message matches the pattern", m is not None, True)
    if m is None:
        print("  got: %s" % message)
        return
    for i, k in enumerate(names):
        got = reading_ms(m.group(i + 1))
        want = wall_iso_ms(clocks[k], bare=(k == "T"))
        c.close("%s <%s> clock reading (s)" % (label, k), (got - want) / 1000.0, 0.0, tol_s + 1)


def utc_ms_loose(text):
    """UTC ms of 'YYYY-MM-DDTHH:MM:SS(.s)Z'."""
    return wall_iso_ms(text[:-1]) if text.endswith("Z") else wall_iso_ms(text)


def place_days(place, s, offset_minutes):
    """The place's Vedic days (astro-core §6.4) under the settings' sunrise definition, with the date-line shift of
    the clock offset (astro-core §6.2 Review log 10)."""
    k = ut.date_line_shift_minutes(offset_minutes, place["lon"])
    opts = astro.sun_opts(ut.sky_part(s), float(place.get("elevation", 0.0) or 0.0))
    return astro.sun_days(place["lat"], place["lon"], opts, shift=k)


def check_day_change(c, label, place, s, offset_minutes, dc, tol_s):
    """E15.json schema expected.dayChange: the known-time vara / dayNight (panchanga §8) tol_s + 1 s before and after
    the published instant; a value {"not": x} only excludes x."""
    days = place_days(place, s, offset_minutes)
    t = utc_ms_loose(dc["utc"])
    for side, sign in (("before", -1), ("after", 1)):
        d = ut.day_facts(days, ut.ms_to_jd(t + sign * (tol_s + 1) * 1000))
        got = {"vara": d["vara"], "dayNight": d["day_night"]}
        for key, want in dc[side].items():
            if isinstance(want, dict):
                c.eq("%s dayChange %s %s is not %r" % (label, side, key, want["not"]), got[key] != want["not"], True)
            else:
                c.eq("%s dayChange %s %s" % (label, side, key), got[key], want)


def test_v17_v19_polar_edges_clock_frame():
    """UT-4.1 cs and UT-9: the sunrise anchor at Vorkuta (kinds (a) and 'outside the day') and Norilsk (kind (b))."""
    c = _vec.Checker("E15-V17 … V19 polar edges")
    for vid in ("E15-V17", "E15-V18", "E15-V19"):
        SEEN.add(vid)
        v = VEC[vid]
        exp, tol = v["expected"], v["tolerance"]
        res, a, s = run(v["input"]["place"], v["input"]["date"], v["input"]["settings"])
        w = res["working"]
        c.eq(vid + " anchor/anchorUsed/fallback/noonResolution",
             (w["anchor"], w["anchorUsed"], w["fallback"], w["noonResolution"]),
             (exp["anchor"], exp["anchorUsed"], exp["fallback"], exp["noonResolution"]))
        check_window(c, vid, res, exp["window"])
        c.close(vid + " working utc", jd_ms(w["jd"]), iso_ms(exp["working"]["utc"]), 1)
        c.eq(vid + " offset", ti.format_offset(w["offsetMinutes"]), exp["working"]["offset"])
        d = a["warning"]["data"]
        cs = exp["clockSunrise"]
        if cs is None:
            c.eq(vid + " no clock sunrise", (d["clockSunriseJdUt"], d["clockSunriseKind"]), (None, None))
        else:
            c.eq(vid + " clockSunriseKind", d["clockSunriseKind"], cs["kind"])
            c.close(vid + " clockSunrise (s)", (jd_ms(d["clockSunriseJdUt"]) - iso_ms(cs["utc"])) / 1000.0, 0.0,
                    tol["instantSeconds"])
        if "sunrise" in exp:
            c.close(vid + " sunriseJdUt (s)", (jd_ms(d["sunriseJdUt"]) - iso_ms(exp["sunrise"]["utc"])) / 1000.0, 0.0,
                    tol["instantSeconds"])
        else:
            c.eq(vid + " sunriseJdUt", d["sunriseJdUt"], None)
        clocks = {"r": (cs or {}).get("clock"), "s": exp.get("sunrise", {}).get("clock")}
        check_pattern(c, vid, a["warning"]["message"], exp["warningMessagePattern"], clocks, tol["instantSeconds"])
        c.eq(vid + " never 'there is no sunrise'", "there is no sunrise" in a["warning"]["message"], False)
        check_keys(c, vid, a["indeterminate"], exp.get("indeterminateIncludes", ()), ())
        if "dayChange" in exp:
            check_day_change(c, vid, v["input"]["place"], s, w["offsetMinutes"], exp["dayChange"],
                             tol["instantSeconds"])
    c.done()


def ireland_clock(lon):
    """astro-core §4.4 LM-3 step 6 / LM-10 as vector E4b-LM10-10 states it: inside the Ireland ring, from London's
    last LMT moment (1847-12-01T00:01:15Z) until the Irish act (1880-08-02 00:00 of the birthplace's mean time,
    00:00Z - 4 lon: orchestrator ruling R8, 2026-12-08), Europe/London's GMT line is read as the LMT era, so the clock
    is the birthplace mean time 4 lon (k = 0). Defined on that span only."""
    o = 4.0 * lon
    lo, hi = iso_ms("1847-12-01T00:01:15.000Z"), iso_ms("1880-08-02T00:00:00.000Z") - o * 60000.0

    def off(u):
        if not lo <= u < hi:
            raise ValueError("ireland_clock: %r is outside 1847-12-01 … 1880-08-02" % (u,))
        return o
    return off


def test_v20_belfast_territory_clock():
    """UT-2 chart clock f with the birthplace latitude (LM-10), the UT-4.2 records and the UT-9 messages."""
    vid = "E15-V20"
    SEEN.add(vid)
    v = VEC[vid]
    exp, tol = v["expected"], v["tolerance"]
    place = v["input"]["place"]
    c = _vec.Checker(vid + " Belfast 1870-06-01")
    off = ireland_clock(place["lon"])
    for name, spec in exp["anchors"].items():
        s = ut.settings(flat_patch(spec["settings"]))
        inp = {"date": (1870, 6, 1), "place": place, "timeMode": "zone", "timeKnown": False}
        res = ut.resolve_unknown(inp, s, off)
        a = ut.analyse(res, place, False, calendar_zone=lambda u: int(math.floor(off(u) * 60000 + 0.5)))
        w, we = res["working"], spec["working"]
        check_window(c, "%s %s" % (vid, name), res, exp["window"])
        c.eq("%s %s anchorUsed/fallback/noonResolution" % (vid, name),
             (w["anchorUsed"], w["fallback"], w["noonResolution"] if w["anchorUsed"] == "localNoon" else None),
             (spec["anchorUsed"], spec["fallback"], spec["noonResolution"]))
        tol_ms = 1 if "clock" not in we else tol["instantSeconds"] * 1000
        c.close("%s %s working utc" % (vid, name), jd_ms(w["jd"]), iso_ms(we["utc"]), tol_ms)
        c.close("%s %s offsetMinutes" % (vid, name), w["offsetMinutes"], we["offsetMinutes"], tol["offsetMinutes"])
        c.eq("%s %s offset" % (vid, name), ti.format_offset(w["offsetMinutes"]), we["offset"])
        msg = a["warning"]["message"]
        if "warningMessage" in spec:
            c.eq("%s %s message" % (vid, name), msg, spec["warningMessage"])
        if "warningMessagePattern" in spec:
            check_pattern(c, "%s %s" % (vid, name), msg, spec["warningMessagePattern"], {"T": we["clock"]},
                          tol["instantSeconds"])
    c.done()


# astro-core §4.4 LM-10 (owner ruling 3): Alsace-Moselle's <S>, <T> and <Z>
ALSACE = {"id": "ALSACE-MOSELLE",
          "sentence": "Alsace-Moselle was part of the German Empire from 1871-05-10 to 1918-11-11, and from 1893-04-01 "
                      "its legal time was German time (Reich law of 12 March 1893; summer time 1916–1918)",
          "legal_name": "German time", "zone_name": "France's time"}
ARMISTICE_MS = iso_ms("1918-11-11T11:00:00.000Z")  # LM-10 Until (TZ-EU: the Armistice, 11:00 Paris = 11:00Z)


def alsace_armistice_clock():
    """The birthplace clock in Alsace-Moselle around the Armistice (owner ruling 3, LM-10 "Applied legal time"): German
    legal time until Until, then France's. zdump -v Europe/Berlin: CET +1:00 from 1918-09-16T01:00Z; zdump -v
    Europe/Paris: WET +0:00 from 1918-10-06T23:00Z to 1919-03-01T23:00Z. Defined on 1918-10-06T23:00Z …
    1919-03-01T23:00Z."""
    lo, hi = iso_ms("1918-10-06T23:00:00.000Z"), iso_ms("1919-03-01T23:00:00.000Z")

    def off(u):
        if not lo <= u < hi:
            raise ValueError("alsace_armistice_clock: %r is outside 1918-10-06 … 1919-03-01" % (u,))
        return 60.0 if u < ARMISTICE_MS else 0.0
    return off


def test_v29_strasbourg_armistice_sunrise_note():
    """UT-2 window across the Armistice, UT-4.2 records and their notes (fix of 2026-12-08: the sunrise record carries
    IK-8's TIME_TERRITORY_LEGAL_TIME for its own instant), UT-9 messages."""
    vid = "E15-V29"
    SEEN.add(vid)
    v = VEC[vid]
    exp, tol = v["expected"], v["tolerance"]
    place = v["input"]["place"]
    c = _vec.Checker(vid + " Strasbourg 1918-11-11")
    off = alsace_armistice_clock()
    for name, spec in exp["anchors"].items():
        s = ut.settings(flat_patch(spec["settings"]))
        inp = {"date": (1918, 11, 11), "place": place, "timeMode": "zone", "timeKnown": False}
        res = ut.resolve_unknown(inp, s, off)
        a = ut.analyse(res, place, False, calendar_zone=lambda u: int(math.floor(off(u) * 60000 + 0.5)))
        w, we = res["working"], spec["working"]
        check_window(c, "%s %s" % (vid, name), res, exp["window"])
        c.eq("%s %s anchorUsed/fallback/noonResolution" % (vid, name),
             (w["anchorUsed"], w["fallback"], w["noonResolution"] if w["anchorUsed"] == "localNoon" else None),
             (spec["anchorUsed"], spec["fallback"], spec["noonResolution"]))
        tol_ms = 1 if "clock" not in we else tol["instantSeconds"] * 1000
        c.close("%s %s working utc" % (vid, name), jd_ms(w["jd"]), iso_ms(we["utc"]), tol_ms)
        c.close("%s %s offsetMinutes" % (vid, name), w["offsetMinutes"], we["offsetMinutes"], tol["offsetMinutes"])
        c.eq("%s %s offset" % (vid, name), ti.format_offset(w["offsetMinutes"]), we["offset"])
        msg = a["warning"]["message"]
        if "warningMessage" in spec:
            c.eq("%s %s message" % (vid, name), msg, spec["warningMessage"])
        if "warningMessagePattern" in spec:
            check_pattern(c, "%s %s" % (vid, name), msg, spec["warningMessagePattern"], {"T": we["clock"]},
                          tol["instantSeconds"])
        # the record's notes: N (noon, 12:00Z, after the Armistice) has none on France's time; the sunrise record adds
        # IK-8's note when its instant is on German legal time (before Until), h = France's +0:00 there (zdump)
        u = jd_ms(w["jd"])
        if w["anchorUsed"] == "sunrise":
            terr = dict(ALSACE, zone_minutes=0.0) if u < ARMISTICE_MS else None
            notes = ut.sunrise_record_notes([], terr, u, w["offsetMinutes"])
        else:
            notes = []
        c.eq("%s %s record notes" % (vid, name), ["TIME_UNKNOWN"] + [n["code"] for n in notes],
             spec["recordWarningCodes"])
        tn = spec.get("territoryNote")
        if tn is not None and notes:
            n = notes[-1]
            c.eq("%s %s note severity/source" % (vid, name), (n["severity"], n["source"]),
                 (tn["severity"], tn["source"]))
            check_pattern(c, "%s %s note" % (vid, name), n["message"], tn["messagePattern"], {"s": tn["zoneWall"]},
                          tol["instantSeconds"])
            data = dict(n["data"])
            zw = data.pop("zoneWall")
            c.eq("%s %s note data" % (vid, name), data, tn["data"])
            c.close("%s %s note zoneWall (s)" % (vid, name),
                    (wall_iso_ms(zw) - wall_iso_ms(tn["zoneWall"])) / 1000.0, 0.0, tol["instantSeconds"] + 1)
    c.done()


def test_sunrise_record_notes_rule():
    """UT-4.2 sunrise record notes (fix of 2026-12-08), the rule's other branches on hand-made notes: N's applied legal
    note is dropped (it is about N's instant), a non-applied one stays (the LMT era before German legal time), the
    ambiguity codes go, and S's note sits before TIME_ZONE_MEAN_TIME_ALTERNATIVE (ZR-5 positions 8, 9)."""
    c = _vec.Checker("UT-4.2 sunrise record notes")
    applied = {"code": "TIME_TERRITORY_LEGAL_TIME", "data": {"legalApplied": True}}
    era = {"code": "TIME_TERRITORY_LEGAL_TIME", "data": {"legalApplied": False}}
    lmt = {"code": "TIME_LMT_BIRTHPLACE", "data": {}}
    alt = {"code": "TIME_ZONE_MEAN_TIME_ALTERNATIVE", "data": {}}
    amb = {"code": "TIME_AMBIGUOUS", "data": {}}
    t = dict(ALSACE, zone_minutes=0.0)
    u = iso_ms("1918-11-10T06:33:44.000Z")

    def codes(ws):
        return [(w["code"], (w.get("data") or {}).get("legalApplied")) for w in ws]

    c.eq("applied note of N replaced by S's", codes(ut.sunrise_record_notes([amb, applied], t, u, 60.0)),
         [("TIME_TERRITORY_LEGAL_TIME", True)])
    c.eq("S's note is the working moment's", ut.sunrise_record_notes([applied], t, u, 60.0)[0]["message"].endswith(
        "the clock times shown are German time (UTC+01:00 at the working moment). On France's time (UTC+00:00 at that "
        "instant) the working moment was at 06:33:44 on 1918-11-10."), True)
    c.eq("S not on a legal clock: N's applied note dropped, nothing added",
         codes(ut.sunrise_record_notes([applied], None, u, 0.0)), [])
    c.eq("a non-applied note of N stays", codes(ut.sunrise_record_notes([lmt, era], None, u, 30.0)),
         [("TIME_LMT_BIRTHPLACE", None), ("TIME_TERRITORY_LEGAL_TIME", False)])
    c.eq("ZR-5 position 8 before 9", [w["code"] for w in ut.sunrise_record_notes([lmt, alt], t, u, 60.0)],
         ["TIME_LMT_BIRTHPLACE", "TIME_TERRITORY_LEGAL_TIME", "TIME_ZONE_MEAN_TIME_ALTERNATIVE"])
    c.done()


def test_v21_ishtakala_echo_civil_weekday():
    """UT-10.1: the chart's civil birth date is the iṣṭakāla echo. Oracle side: the echo of the E4c-P2 count, the
    Vedic day at that instant and the civil weekday of the echo's date (panchanga §8 vara.civilWeekday)."""
    vid = "E15-V21"
    SEEN.add(vid)
    v = VEC[vid]
    i, exp = v["input"], v["expected"]
    c = _vec.Checker(vid + " ishtakala echo")
    settings = {"core.sunrise.definition": i["settings"]["core"]["sunrise"]["definition"],
                "core.time.ishtakalaGhatiUnit": i["settings"]["core"]["time"]["ishtakalaGhatiUnit"]}
    place = dict(i["place"])
    rec = ti.resolve({"ishtakala": i["ishtakala"], "place": place}, 330, settings)
    wall = rec["wall"]
    got = iso_ms("%04d-%02d-%02dT%02d:%02d:%02d.000Z" % tuple(wall))
    c.close(vid + " echo (s)", (got - wall_iso_ms(exp["dateTime"])) / 1000.0, 0.0, v["tolerance"]["seconds"])
    s = ut.settings({"core.sunrise.definition": settings["core.sunrise.definition"]})
    opts = astro.sun_opts(ut.sky_part(s), place["elevation"])
    k = astro.date_line_shift(rec["offset_minutes"] / 60.0, place["lon"])
    day = astro.vedic_day_at(rec["jd_ut"], place["lat"], place["lon"], opts, shift=k)
    vara = day["vara"]
    c.eq(vid + " vara at the instant", vara, exp["vara"]["index"])
    c.eq(vid + " the instant is before the 2026-12-08 sunrise", rec["jd_ut"] < day["next_sunrise"], True)
    civil = (swe.day_of_week(swe.julday(wall[0], wall[1], wall[2], 12.0, swe.GREG_CAL)) + 1) % 7  # 0 = Sunday
    c.eq(vid + " civil weekday of the echo date", civil, exp["civilWeekday"])
    c.eq(vid + " differsFromCivil", vara != civil, exp["differsFromCivil"])
    placeholder = tuple(int(x) for x in i["placeholderDateTime"][:10].split("-"))
    c.eq(vid + " the placeholder's weekday would hide it",
         (swe.day_of_week(swe.julday(*placeholder, 12.0, swe.GREG_CAL)) + 1) % 7 == vara, True)
    c.done()


def test_v22_tromso_polar_night_day_walk():
    """UT-7.1(c) closure and the panchanga §8 day/night rule: the day of the last sunrise before the polar night ends
    1 d after it, inside the window (timeanddate.com)."""
    vid = "E15-V22"
    SEEN.add(vid)
    v = VEC[vid]
    exp, tol = v["expected"], v["tolerance"]
    c = _vec.Checker(vid + " Tromsø 2026-11-28")
    res, a, s = run(v["input"]["place"], v["input"]["date"], v["input"]["settings"], full=False)
    check_window(c, vid, res, exp["window"])
    w = res["working"]
    c.close(vid + " working utc", jd_ms(w["jd"]), iso_ms(exp["working"]["utc"]), 1)
    c.eq(vid + " offset", ti.format_offset(w["offsetMinutes"]), exp["working"]["offset"])
    check_keys(c, vid, a["indeterminate"], exp["indeterminateIncludes"], ())
    check_day_change(c, vid, v["input"]["place"], s, w["offsetMinutes"], exp["dayChange"], tol["instantSeconds"])
    c.done()


def test_day_walk_norilsk_end_of_polar_day_onset():
    """UT-7.1(c): Norilsk 2031-05-25. The day that began at the kind-(b) sunrise 2031-05-23T18:07:09.9Z (JPL
    Horizons, E15-V19) has no next sunrise, so it ends 1 d later (astro-core §6.4), at 2031-05-24T18:07:09.9Z, inside
    the window of 2031-05-25 (UTC+7): Saturday before, no Vedic day after."""
    c = _vec.Checker("E15 day walk Norilsk 2031-05-25")
    v19 = VEC["E15-V19"]
    place = v19["input"]["place"]
    res, a, s = run(place, "2031-05-25", None, full=False)
    check_keys(c, "Norilsk 2031-05-25", a["indeterminate"], ("panchanga.vara", "panchanga.sun"),
               ("panchanga.dayNight",))
    end = ut.ti.utc_fields(utc_ms_loose(v19["expected"]["dayChange"]["utc"]) + MS_PER_DAY)
    dc = {"utc": "%04d-%02d-%02dT%02d:%02d:%02d.%03dZ" % end, "before": {"vara": 6, "dayNight": None},
          "after": {"vara": None, "dayNight": None}}
    check_day_change(c, "Norilsk 2031-05-25", place, s, res["working"]["offsetMinutes"], dc,
                     v19["tolerance"]["instantSeconds"])
    c.done()


POLAR_CASES = os.path.join(_vec.ROOT, "test", "unknown-time", "polar-cases.json")


def test_day_walk_polar_batch():
    """UT-13 T4 for the day walk on the fixed polar batch (test/unknown-time/polar-cases.json; the unknown-ext cross
    check runs the same cases): panchanga.vara / sun / dayNight are flagged exactly when the known-time value
    (panchanga §8) changes across [U0, U1), sampled every minute."""
    c = _vec.Checker("E15 day walk polar batch")
    with open(POLAR_CASES, encoding="utf-8") as f:
        cases = json.load(f)
    n_flagged = {"panchanga.vara": 0, "panchanga.sun": 0, "panchanga.dayNight": 0}
    for case in cases:
        s = ut.settings(flat_patch(case["dump_settings"]["calc"]))
        ymd, U0, U1, _noon = ut.case_window(case)
        o = 60.0 * case["tz_offset_hours"]
        place = {"lat": case["lat"], "lon": case["lon"], "elevation": case["alt"]}
        days = place_days(place, s, o)
        dw = ut.day_walk(ymd, U0, U1, place["lat"], place["lon"], place["elevation"],
                         ut.date_line_shift_minutes(o, place["lon"]), s)
        flags = {"panchanga.vara": len(set(dw["vara"])) > 1, "panchanga.sun": len(set(dw["sun"])) > 1,
                 "panchanga.dayNight": len(set(dw["dayNight"])) > 1}
        seen = {k: set() for k in flags}
        for j in range(1440):
            for key, val in day_keys(days, U0 + j * (U1 - U0) / 1440).items():
                seen[key].add(val)
        for key, flag in flags.items():
            n_flagged[key] += flag
            c.eq("%s %s" % (case["id"], key), flag, len(seen[key]) > 1)
    c.eq("each key flagged somewhere and constant somewhere",
         all(0 < n < len(cases) for n in n_flagged.values()), True)
    c.done()


def test_v23_leap_second_not_a_clock_change():
    """UT-3 Length / UT-9: a UTC leap second inside the window (IERS Bulletin C 52) is not a clock change."""
    vid = "E15-V23"
    SEEN.add(vid)
    v = VEC[vid]
    exp, tol = v["expected"], v["tolerance"]
    c = _vec.Checker(vid + " New Delhi 2017-01-01 (leap second)")
    place = v["input"]["place"]
    res, a, s = arithmetic_one(c, vid, place, v["input"]["date"], exp)
    c.close(vid + " JD UT window (s)", (res["U1"] - res["U0"]) * 86400.0, exp["jdWindowSeconds"],
            tol["jdWindowSeconds"])
    for mode, m in exp["modes"].items():
        inp = {"date": (2017, 1, 1), "place": place, "timeMode": mode, "timeKnown": False}
        if mode == "fixedOffset":
            inp["fixedOffsetMinutes"] = m["fixedOffsetMinutes"]
        r = ut.resolve_unknown(inp, ut.settings())
        check_window(c, "%s %s" % (vid, mode), r, m["window"])
        if "offset" in m:
            c.eq("%s %s offset" % (vid, mode), ti.format_offset(r["working"]["offsetMinutes"]), m["offset"])
        msg = ut.analyse(r, place, False)["warning"]["message"]
        c.eq("%s %s no 'lasted' sentence" % (vid, mode), "lasted" in msg, False)
    c.done()


# TZDB asia (E15.json source TZDB): "8:03:52 - LMT 1899 Sep 6 4:00u" ends Manila's second LMT line
MANILA_LMT_END = "1899-09-06T04:00:00.000Z"


def test_v24_manila_skipped_date():
    """UT-3 / UT-4.1: the skipped date under zoneLmt, the date without noon under birthplaceLongitude (Manila, Davao;
    fix round 5: its own message); the neighbours under zoneLmt."""
    vid = "E15-V24"
    SEEN.add(vid)
    v = VEC[vid]
    exp = v["expected"]
    c = _vec.Checker(vid + " Manila 1844-12-31")
    lmt_end = iso_ms(MANILA_LMT_END)
    date = v["input"]["date"]
    c.eq("%s refusals" % vid, [(x.get("label", "Manila"), json.dumps(x["settings"])) for x in exp["errors"]],
         [("Manila", "{}"), ("Manila", json.dumps({"core": {"time": {"lmtPolicy": "zoneLmt"}}})), ("Davao", "{}")])
    for x in exp["errors"]:
        label = "%s %s" % (x.get("label", "Manila"), json.dumps(x["settings"]))
        try:
            run(x.get("place", v["input"]["place"]), date, x["settings"], full=False, lmt_end=lmt_end)
            c.eq("%s %s raises" % (vid, label), False, True)
        except ti.TimeError as e:
            c.eq("%s %s" % (vid, label), (e.code, e.message), (x["code"], x["message"]))
    nb = dict(exp["neighbours"])
    patch = nb.pop("settings")
    for d, e in nb.items():
        arithmetic_one(c, "%s %s" % (vid, d), v["input"]["place"], d, e, patch)
    c.done()


def test_birthplace_clock_slivers_manila():
    """UT-4.1 on the birthplace clock (astro-core §4.4 LM-4 keeps the TZDB transition 1844-12-31T15:56:08Z): Manila
    1844-12-31 keeps 3.728 s before the jump (4 x 120.9822 = 483.9288 min) and has no noon, so it is refused; at 118 E
    (472 min) the date is read for 11 min 52 s after the jump, its noon resolves there, and it gives a chart.
    1845-01-01 at Manila starts at the first whole-second reading after the jump, 00:00:04 (UT-2 one-second step)."""
    c = _vec.Checker("E15 birthplace-clock slivers (Asia/Manila 1844)")
    lmt_end = iso_ms(MANILA_LMT_END)
    T = iso_ms("1844-12-31T15:56:08.000Z")
    manila = dict(VEC["E15-V24"]["input"]["place"])
    west = {"lat": 10.0, "lon": 118.0, "elevation": 0.0, "tz": "Asia/Manila"}
    off = effective_offset("Asia/Manila", manila["lon"], "birthplaceLongitude", lmt_end)
    w = ut.civil_window((1844, 12, 31), off)
    c.close("Manila sliver start", w["u0_ms"], T - 3728.0, 0.1)
    # UT-2 lastExitOf of a skipped X: firstInstantAtOrAfter(X), the first whole-second reading after the jump
    # (1845-01-01 00:00:04, 0.272 s after it), which is also where 1845-01-01 begins
    c.close("Manila sliver end", w["u1_ms"], T + 272.0, 0.1)
    try:
        run(manila, "1844-12-31", None, full=False, lmt_end=lmt_end)
        c.eq("Manila sliver raises", False, True)
    except ti.TimeError as e:
        # fix round 5: UT-4.1's own message (readings at J - 1 ms and J, E15-V24)
        c.eq("Manila sliver: no noon (UT-4.1)", (e.code, e.message),
             ("INVALID_INPUT", "The date 1844-12-31 did not reach noon at this place: the clocks went from "
              "1844-12-31 00:00:03 straight to 1845-01-01 00:00:03, so it has no working moment for an unknown "
              "birth time"))
    r, _a, _s = run(west, "1844-12-31", None, full=False, lmt_end=lmt_end)
    c.eq("118 E sliver window", (r["u0_ms"], r["u1_ms"], r["startKind"]),
         (T, iso_ms("1844-12-31T16:08:00.000Z"), "afterGap"))
    c.eq("118 E noon after the jump", (r["working"]["noonResolution"], r["working"]["utcMs"]), ("afterGap", T))
    c.eq("118 E windowSeconds", ut.window_seconds(r["u0_ms"], r["u1_ms"]), 712)
    res, a, _s = run(manila, "1845-01-01", None, full=False, lmt_end=lmt_end)
    c.close("1845-01-01 start (one-second step)", res["u0_ms"], T + 272.0, 0.1)
    c.eq("1845-01-01 startKind", res["startKind"], "afterGap")
    c.eq("1845-01-01 windowSeconds", ut.window_seconds(res["u0_ms"], res["u1_ms"]), 86396)
    c.eq("1845-01-01 day sentence", "The civil day 1845-01-01 lasted 23 h 59 min 56 s at this place (clock change)."
         in a["warning"]["message"], True)
    c.done()


def test_v25_v26_manila_slivers_message():
    """UT-9 after a jump over noon (E15 fix round 3): at 118 E (both anchors) and Vigan (the UT-2 one-second step) the
    birthplace clock reads 1844-12-31 only after the date-line jump. The lead names the working moment as the first
    reading after the jump (not local noon) and sentence 3 dates both readings of the jump."""
    c = _vec.Checker("E15-V25, V26 Manila 1844-12-31 slivers: the TIME_UNKNOWN message")
    lmt_end = iso_ms(MANILA_LMT_END)
    vid = "E15-V25"
    SEEN.add(vid)
    v = VEC[vid]
    exp, tol = v["expected"], v["tolerance"]
    for name, an in exp["anchors"].items():
        label = "%s %s" % (vid, name)
        res, a, _s = run(v["input"]["place"], v["input"]["date"], an["settings"], full=False, lmt_end=lmt_end)
        w = res["working"]
        check_window(c, label, res, exp["window"])
        c.eq(label + " dayStartKind", res["startKind"], exp["dayStartKind"])
        c.eq(label + " anchorUsed/fallback/noonResolution", (w["anchorUsed"], w["fallback"], w["noonResolution"]),
             (an["anchorUsed"], an["fallback"], an["noonResolution"]))
        c.close(label + " working utc", jd_ms(w["jd"]), iso_ms(an["working"]["utc"]), 1)
        c.eq(label + " offset", ti.format_offset(w["offsetMinutes"]), an["working"]["offset"])
        msg = a["warning"]["message"]
        if "warningMessage" in an:
            c.eq(label + " message", msg, an["warningMessage"])
        if "warningMessagePattern" in an:
            check_pattern(c, label, msg, an["warningMessagePattern"], {"s": an["sunrise"]["clock"]},
                          tol["instantSeconds"])
        d = a["warning"]["data"]
        if "sunrise" in an:
            c.close(label + " sunriseJdUt (s)", (jd_ms(d["sunriseJdUt"]) - iso_ms(an["sunrise"]["utc"])) / 1000.0,
                    0.0, tol["instantSeconds"])
        else:
            c.eq(label + " sunriseJdUt", d["sunriseJdUt"], None)
        c.eq(label + " not 'local noon'", "local noon" in msg, False)
        c.eq(label + " not the pre-fix message", msg == exp["beforeFix"]["localNoon"], False)
    vid = "E15-V26"
    SEEN.add(vid)
    v = VEC[vid]
    arithmetic_one(c, vid, v["input"]["place"], v["input"]["date"], v["expected"], v["input"]["settings"],
                   lmt_end=lmt_end)
    c.done()


APIA_LMT_END = "1911-01-01T11:26:56.000Z"  # TZDB: -11:26:56 LMT 1911 (the second LMT line)
GUAM_LMT_END = "1900-12-31T14:21:00.000Z"  # TZDB: 9:39:00 LMT 1901


def test_v27_apia_repeated_date_sunrise():
    """UT-4.1 c (fix round 4): on a repeated date the sunrise anchor takes the sunrise of the first occurrence, as the
    noon anchor takes the first noon, under both LMT policies; UT-9 sentence 2 says the date occurred twice; the
    chart's vara is that sunrise's weekday on the clock in force at it (UT-10.7)."""
    vid = "E15-V27"
    SEEN.add(vid)
    v = VEC[vid]
    exp, tol = v["expected"], v["tolerance"]
    c = _vec.Checker(vid + " Apia 1892-07-04, sunrise anchor")
    place = v["input"]["place"]
    lmt_end = iso_ms(APIA_LMT_END)
    for policy, e in exp["policies"].items():
        label = "%s %s" % (vid, policy)
        res, a, s = run(place, v["input"]["date"], e["settings"], full=False, lmt_end=lmt_end)
        c.eq(label + " policy", s["core.time.lmtPolicy"], policy)
        w = res["working"]
        check_window(c, label, res, e["window"])
        c.eq(label + " noon", w["noon"]["kind"], e["noonResolution"])
        c.eq(label + " anchorUsed/fallback", (w["anchorUsed"], w["fallback"]), (e["anchorUsed"], e["fallback"]))
        c.close(label + " working = first sunrise (s)", (jd_ms(w["jd"]) - utc_ms_loose(e["working"]["utc"])) / 1000.0,
                0.0, tol["instantSeconds"])
        c.close(label + " not the second sunrise (h)",
                abs(jd_ms(w["jd"]) - utc_ms_loose(exp["secondOccurrenceSunrise"])) / 3600000.0, 24.0, 0.01)
        c.eq(label + " offset", ti.format_offset(w["offsetMinutes"]), e["working"]["offset"])
        check_pattern(c, label, a["warning"]["message"], e["warningMessagePattern"], {"T": e["working"]["clock"]},
                      tol["instantSeconds"])
        off = effective_offset(place["tz"], place["lon"], policy, lmt_end)
        vara, k = ut.chart_vara(w["jd"], place, s, off)
        c.eq(label + " vara (UT-10.7)", (vara, k), (exp["vara"]["index"], 1))
        ymd = tuple(int(x) for x in v["input"]["date"].split("-"))
        civil = (datetime(*ymd).isoweekday()) % 7
        c.eq(label + " civil weekday", (civil, vara != civil),
             (exp["vara"]["civilWeekday"], exp["vara"]["differsFromCivil"]))
    c.done()


def test_v28_guam_two_second_day():
    """UT-9 sentence 4 (fix round 4): a two-second date reads "lasted 2 s"; at Hagatna no whole second of the date is
    read after the jump, and it is refused (UT-3)."""
    vid = "E15-V28"
    SEEN.add(vid)
    v = VEC[vid]
    exp = v["expected"]
    c = _vec.Checker(vid + " Guam 1844-12-31")
    lmt_end = iso_ms(GUAM_LMT_END)
    arithmetic_one(c, vid, v["input"]["place"], v["input"]["date"], exp, v["input"]["settings"], lmt_end=lmt_end)
    h = exp["hagatna"]
    try:
        run(h["place"], v["input"]["date"], v["input"]["settings"], full=False, lmt_end=lmt_end)
        c.eq(vid + " Hagatna raises", False, True)
    except ti.TimeError as e:
        c.eq(vid + " Hagatna refused", (e.code, e.message), (h["error"]["code"], h["error"]["message"]))
    c.done()


def test_chart_vara_date_line_shift():
    """UT-10.7 (fix round 4): the chart's vara takes the date-line shift of the clock at the sunrise that began the
    Vedic day. E15-V25 (the 118 E sliver: Monday, the clock before the jump) and E4c-C1 (Apia 2011-12-31 03:00 +14,
    before that date's sunrise: Thursday, the -10 clock), read from the fixtures; the shift of the birth offset gave
    Tuesday and Friday."""
    c = _vec.Checker("E15 UT-10.7 chart vara across a date-line jump")
    v = VEC["E15-V25"]
    e = v["expected"]["vara"]
    place = v["input"]["place"]
    lmt_end = iso_ms(MANILA_LMT_END)
    res, _a, s = run(place, v["input"]["date"], None, full=False, lmt_end=lmt_end)
    off = effective_offset(place["tz"], place["lon"], "birthplaceLongitude", lmt_end)
    t = res["working"]["jd"]
    vara, k = ut.chart_vara(t, place, s, off)
    k_t = ut.date_line_shift_minutes(res["working"]["offsetMinutes"], place["lon"])
    c.eq("E15-V25 vara, k_day, k_t", (vara, k, k_t), (e["index"], -1, 0))
    c.eq("E15-V25 civil weekday", datetime(1844, 12, 31).isoweekday() % 7, e["civilWeekday"])
    c.eq("E15-V25 with k_t (before the fix)", ut.chart_vara(t, place, s, None, k_t)[0], 2)
    # E4c-C1: read-only from the E4c fixture (owned by E4c)
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E4c.json"), encoding="utf-8") as f:
        e4c = {x["id"]: x for x in json.load(f)["vectors"]}
    v1 = e4c["E4c-C1"]
    p1 = v1["input"]["place"]
    dt = v1["input"]["dateTime"]
    off1 = zone_offset(p1["tz"])
    u, o, kind, _r, _y = ut.first_instant_at_or_after(ut.wall_ms(dt["year"], dt["month"], dt["day"], dt["hour"],
                                                                 dt["minute"], dt["second"]), off1)
    c.eq("E4c-C1 resolves on +14:00", (kind, o, u), ("single", 840, iso_ms("2011-12-30T13:00:00.000Z")))
    s1 = ut.settings()
    t1 = ut.ms_to_jd(u, s1["core.time.jdConversion"])
    vara1, k1 = ut.chart_vara(t1, p1, s1, off1)
    c.eq("E4c-C1 vara, k_day", (vara1, k1), (v1["expected"]["vara"]["index"], 0))
    c.eq("E4c-C1 with k_t = 1 (before the fix)", ut.chart_vara(t1, p1, s1, None, 1)[0], 5)
    c.done()


def test_noonless_window_synthetic():
    """UT-4.1 refusal: one gap over 12:00 of D and 00:00 of D+1 (-600 -> +840 at wall 11:00 of D): the clock left the
    date before its noon. Fix round 5: <A> = the -600 reading at T - 1 ms (10:59:59.999, truncated), <B> = the +840
    reading at T (21:00Z + 14 h = 2020-06-11 11:00:00)."""
    c = _vec.Checker("E15 UT-4.1 noon-less window (synthetic)")
    D = (2020, 6, 10)
    T = ut.wall_ms(*D) + 11 * 3600000 + 600 * 60000

    def off(u):
        return -600 if u < T else 840
    w = ut.civil_window(D, off)
    c.eq("window: 00:00 .. the jump", (w["u0_ms"], w["u1_ms"]), (ut.wall_ms(*D) + 600 * 60000, T))
    place = {"lat": 0.0, "lon": -150.0, "elevation": 0.0}
    try:
        ut.resolve_unknown({"date": D, "place": place, "timeMode": "zone", "timeKnown": False},
                           ut.settings({"core.time.unknownAnchor": "localNoon"}), off)
        c.eq("noon-less raises", False, True)
    except ti.TimeError as e:
        c.eq("noon-less", (e.code, e.message),
             ("INVALID_INPUT", "The date 2020-06-10 did not reach noon at this place: the clocks went from "
              "2020-06-10 10:59:59 straight to 2020-06-11 11:00:00, so it has no working moment for an unknown birth "
              "time"))
    c.done()


def from_day_clock(lon, statutory, legal_offset):
    """The birthplace clock around a territory's From (orchestrator ruling R8; astro-core §4.4 LM-9 items 6 and 9,
    LM-10 legalFromAt): the birthplace's mean time 4 lon (LM-4) until 00:00 of it on the statutory date, i.e. until
    statutory 00:00Z - 4 lon min, then the legal clock (IE-1880: Dublin Mean Time -0:25:21, zdump -v Europe/Dublin
    gmtoff=-1521; RG-1893: German time +1:00). Defined on the three days either side."""
    o = 4.0 * lon
    s0 = iso_ms(statutory + "T00:00:00.000Z")
    start = s0 - o * 60000.0
    lo, hi = s0 - 3 * MS_PER_DAY, s0 + 3 * MS_PER_DAY

    def off(u):
        if not lo <= u < hi:
            raise ValueError("from_day_clock: %r is outside three days of %s" % (u, statutory))
        return o if u < start else legal_offset
    return off


def test_v30_v34_window_measured_to_the_jump():
    """UT-2, UT-3, UT-9 (changed 2026-12-08): on the eve of a per-birthplace From the window ends at the first
    whole-second reading after the jump (U1), up to 1 s after it, but windowSeconds is measured to the jump itself: the
    eve lasted 24 h of the birthplace's mean time. The day after is measured from the jump."""
    clocks = {"Europe/Paris": ("1893-04-01", 60.0), "Europe/London": ("1880-08-02", -1521 / 60.0)}
    for vid in ("E15-V30", "E15-V31", "E15-V32", "E15-V33", "E15-V34"):
        SEEN.add(vid)
        v = VEC[vid]
        exp, place = v["expected"], v["input"]["place"]
        c = _vec.Checker(vid + " " + v["input"]["date"])
        statutory, legal = clocks[place["tz"]]
        off = from_day_clock(place["lon"], statutory, legal)
        s = ut.settings(flat_patch(v["input"]["settings"]))
        ymd = tuple(int(x) for x in v["input"]["date"].split("-"))
        res = ut.resolve_unknown({"date": ymd, "place": place, "timeMode": "zone", "timeKnown": False}, s, off)
        a = ut.analyse(res, place, False, calendar_zone=lambda u: int(math.floor(off(u) * 60000 + 0.5)))
        check_window(c, vid, res, exp["window"])
        w, we = res["working"], exp["working"]
        c.eq(vid + " dayStartKind", res["startKind"], exp["dayStartKind"])
        c.eq(vid + " anchorUsed/noonResolution", (w["anchorUsed"], w["noonResolution"]),
             (we["anchorUsed"], we["noonResolution"]))
        c.close(vid + " working utc (clock ms)", w["utcMs"], iso_ms(we["utc"]), 1)
        c.eq(vid + " offset", ti.format_offset(w["offsetMinutes"]), we["offset"])
        c.eq(vid + " message", a["warning"]["message"], exp["warningMessage"])
        c.eq(vid + " data windowSeconds", a["warning"]["data"]["windowSeconds"], exp["window"]["windowSeconds"])
        # before the change: measured between U0 and U1
        old = ut.window_seconds(res["u0_ms"], res["u1_ms"])
        c.eq(vid + " windowSeconds before the change", old, exp["beforeFix"]["windowSeconds"])
        c.eq(vid + " the old sentence is gone", exp["beforeFix"]["warningDaySentence"] in a["warning"]["message"],
             False)
        c.done()


def lmt_end_clock(lon, end_iso, standard_offset):
    """The birthplace clock around the end of a zone's LMT era under birthplaceLongitude (astro-core §4.4 LM-4, LM-5):
    the birthplace's mean time 4 lon until the zone's first standard time at end_iso (from zdump -v), then that standard
    offset. Defined on the three days either side."""
    o = 4.0 * lon
    end = iso_ms(end_iso)
    lo, hi = end - 3 * MS_PER_DAY, end + 3 * MS_PER_DAY

    def off(u):
        if not lo <= u < hi:
            raise ValueError("lmt_end_clock: %r is outside three days of %s" % (u, end_iso))
        return o if u < end else standard_offset
    return off


def test_v35_window_from_the_birthplace_mean_time():
    """UT-2, UT-3, UT-4, UT-9: Buffalo 1883-11-18 under birthplaceLongitude. America/New_York's LMT ends at
    1883-11-18T17:00:00Z (zdump -v: then EST, gmtoff=-18000); Buffalo's clock went forward from 11:44:29 of its mean
    time to 12:00:00 EST, so the window starts at 00:00 of Buffalo mean time and the noon is EST's first reading. The
    vector's birthplace clock (astro-core §4.4 LM-10 "Which charts") is checked by the TS tests and, since the fifth
    time follow-up of 2026-12-08, by the oracle's presence twin (oracle/py/timeinput_clock.py) on zdump -v's lines of
    America/New_York (TZ-MAIN 2026f on this machine, `zdump -v -c 1883,1884`)."""
    from fractions import Fraction

    import timeinput_clock as tc

    vid = "E15-V35"
    SEEN.add(vid)
    v = VEC[vid]
    exp, place = v["expected"], v["input"]["place"]
    c = _vec.Checker(vid + " " + v["input"]["date"])
    off = lmt_end_clock(place["lon"], "1883-11-18T17:00:00.000Z", -300.0)
    s = ut.settings(flat_patch(v["input"]["settings"]))
    ymd = tuple(int(x) for x in v["input"]["date"].split("-"))
    res = ut.resolve_unknown({"date": ymd, "place": place, "timeMode": "zone", "timeKnown": False}, s, off)
    a = ut.analyse(res, place, False, calendar_zone=lambda u: int(math.floor(off(u) * 60000 + 0.5)))
    check_window(c, vid, res, exp["window"])
    w, we = res["working"], exp["working"]
    c.eq(vid + " dayStartKind", res["startKind"], exp["dayStartKind"])
    c.eq(vid + " anchorUsed/noonResolution", (w["anchorUsed"], w["noonResolution"]),
         (we["anchorUsed"], we["noonResolution"]))
    c.close(vid + " working utc (clock ms)", w["utcMs"], iso_ms(we["utc"]), 1)
    c.eq(vid + " offset", ti.format_offset(w["offsetMinutes"]), we["offset"])
    c.eq(vid + " message", a["warning"]["message"], exp["warningMessage"])
    c.eq(vid + " data windowSeconds", a["warning"]["data"]["windowSeconds"], exp["window"]["windowSeconds"])
    # the window start on the first segment of the vector's birthplace clock (Buffalo's mean time) reads 00:00:00
    first = exp["birthplaceClock"]["segments"][0]
    c.eq(vid + " window start on the birthplace clock",
         ti.hms_str(ti.utc_fields(int(math.floor(res["u0_ms"] + first["offsetMinutes"] * 60000 + 0.5)))),
         exp["birthplaceClock"]["windowStartReading"])
    # the descriptor itself (LM-10 "Which charts"): the twin's presence test and list from the zone's zdump lines, the
    # working moment and the window ends (the instants the resolution reports)
    zone, listing = tc.parse_zdump([
        "America/New_York  Thu Jan  1 04:56:02 -2147481748 UT = Thu Jan  1 00:00:00 -2147481748 LMT isdst=0 gmtoff=-17762",
        "America/New_York  Sun Nov 18 16:59:59 1883 UT = Sun Nov 18 12:03:57 1883 LMT isdst=0 gmtoff=-17762",
        "America/New_York  Sun Nov 18 17:00:00 1883 UT = Sun Nov 18 12:00:00 1883 EST isdst=0 gmtoff=-18000",
    ])
    got = tc.birthplace_clock(zone, listing, place["lon"], "birthplaceLongitude", int(round(w["utcMs"])),
                              (int(round(res["u0_ms"])), int(round(res["u1_ms"]))))
    want = exp["birthplaceClock"]["segments"]
    c.eq(vid + " birthplaceClock (twin)",
         None if got is None else [(None if g["fromUtcMs"] is None else g["fromUtcMs"], g["kind"],
                                    g.get("zone", g.get("offsetMinutes"))) for g in got],
         [(None if s_["fromUtc"] is None else iso_ms(s_["fromUtc"]), s_["kind"],
           s_["zone"] if s_["kind"] == "zone" else Fraction(repr(s_["offsetMinutes"]))) for s_ in want])
    c.done()


def test_v36_calendar_year_on_the_birthplace_clock():
    """UT-6.3: E15-V35's day under dasha.yearLength = calendarYear. The candidates' calendar zone is the chart's clock
    without the birth instant (SCOPE rulings 11 and 13: Buffalo mean time 4 lon until 1883-11-18T17:00:00Z, then
    America/New_York), so each anniversary of U0 is 00:00:00 EST on 18 November (05:00:00Z). On the zone's own LMT line
    (the calendar zone the TS alternatives used before 2026-12-08) it is 05:19:28.809Z, 1 168 809 ms later. The clock
    and the zone are this machine's tz database (zoneinfo, TZ-MAIN 2026f) read through astro-core §4.4 LM-5; the Moon
    is the oracle's (pyswisseph)."""
    vid = "E15-V36"
    SEEN.add(vid)
    v = VEC[vid]
    exp, place, tol = v["expected"], v["input"]["place"], v["tolerance"]
    c = _vec.Checker(vid + " calendarYear on the birthplace clock")
    s = ut.settings(flat_patch(v["input"]["settings"]))
    c.eq(vid + " yearLength", s["dasha.dasha.yearLength"], "calendarYear")
    clock = effective_offset(place["tz"], place["lon"], s["core.time.lmtPolicy"])
    zone = zone_offset(place["tz"])
    ymd = tuple(int(x) for x in v["input"]["date"].split("-"))
    res = ut.resolve_unknown({"date": ymd, "place": place, "timeMode": "zone", "timeKnown": False}, s, clock)
    check_window(c, vid, res, exp["window"])
    on_clock = ut.analyse(res, place, False, calendar_zone=lambda u: int(math.floor(clock(u) * 60000 + 0.5)))
    on_zone = ut.analyse(res, place, False, calendar_zone=lambda u: int(math.floor(zone(u) * 60000 + 0.5)))
    # the clock's first segment is the vector's (4 lon until the zone's LMT end)
    first = exp["birthplaceClock"]["segments"][0]
    c.close(vid + " clock at U0 (min)", clock(res["u0_ms"]), first["offsetMinutes"], 1e-9)
    est_from = iso_ms(exp["birthplaceClock"]["segments"][1]["fromUtc"])
    c.close(vid + " clock from its second segment (EST)", clock(est_from), -300.0, 0)
    lam = on_clock["sky"].moon(res["U0"])
    span = 40.0 / 3.0
    c.close(vid + " Moon at U0", lam, exp["moonAtU0"]["lonDeg"], tol["moonLonDeg"])
    c.eq(vid + " nakshatra at U0", int(math.floor(lam / span)), exp["moonAtU0"]["nakshatra"])
    elapsed = (lam - exp["moonAtU0"]["nakshatra"] * span) / span

    def pick(cands, key):
        system, lord = key.split(".")
        return next(x for x in cands if x["system"] == system and x["seedLord"] == lord)

    def anniversary(n, hms):
        return iso_ms("%04d-11-18T%sZ" % (1883 + n, hms))

    for key, want in exp["md1EndLatest"].items():
        got = jd_ms(pick(on_clock["dashaCandidates"], key)["md1EndLatest"])
        before = jd_ms(pick(on_zone["dashaCandidates"], key)["md1EndLatest"])
        c.eq(vid + " " + key + " years", pick(on_clock["dashaCandidates"], key)["years"], want["years"])
        c.close(vid + " " + key + " md1EndLatest", got, iso_ms(want["value"]), want["toleranceDays"] * MS_PER_DAY)
        c.close(vid + " " + key + " md1EndLatest on the zone's LMT line", before,
                iso_ms(exp["beforeFix"]["md1EndLatest"][key]), want["toleranceDays"] * MS_PER_DAY)
        c.close(vid + " " + key + " the two clocks' distance", before - got, exp["calendarZoneShiftMs"],
                tol["anniversaryMs"])
        # dashas §1.2.2 by hand with the oracle's own Moon: A(n) + f (A(n+1) - A(n)) on the 05:00:00Z anniversaries
        y = want["years"] * (1 - elapsed)
        n = int(math.floor(y))
        c.eq(vid + " " + key + " n", n, want["n"])
        f = y - n
        a0, a1 = anniversary(n, exp["anniversaryUtcTime"]), anniversary(n + 1, exp["anniversaryUtcTime"])
        c.close(vid + " " + key + " = A(n) + f (A(n+1) - A(n))", got, a0 + f * (a1 - a0), tol["anniversaryMs"])
        lmt_line = exp["zoneLmtLineAnniversaryUtcTime"]
        z0, z1 = anniversary(n, lmt_line), anniversary(n + 1, lmt_line)
        c.close(vid + " " + key + " on the LMT line = A'(n) + f (A'(n+1) - A'(n))", before, z0 + f * (z1 - z0),
                tol["anniversaryMs"])
    # the candidates whose bounds do not read U0's offset (the egress, U1 on EST) are the same on both clocks
    for x, y in zip(on_clock["dashaCandidates"], on_zone["dashaCandidates"]):
        c.eq(vid + " %s %s md1EndEarliest on both clocks" % (x["system"], x["seedLord"]), x["md1EndEarliest"],
             y["md1EndEarliest"])
    c.done()


# UT-7.2 per-graha vimśopaka keys (2026-12-09): the dates, and the keys a known-time sweep every minute moves. The same
# lists are test/unknown-time/vimshopaka-keys.test.ts's, which checks the engine against them.
VIM_CHENNAI = {"lat": 13.0878, "lon": 80.2785, "elevation": 14, "tz": "Asia/Kolkata"}
VIM_DELHI = {"lat": 28.6139, "lon": 77.209, "elevation": 216, "tz": "Asia/Kolkata"}
VIM_CASES = [
    ("Chennai 1980-03-15 (the e2e chart)", VIM_CHENNAI, "1980-03-15", 50),
    ("Chennai 1987-08-23 (DESIGN 08)", VIM_CHENNAI, "1987-08-23", 35),
    ("New Delhi 2025-01-14 (the Sun enters Makara, a non-Moon D1 sign change)", VIM_DELHI, "2025-01-14", 46),
]


def _per_graha(keys):
    return sorted(k for k in keys if k.count(".") >= 3 and k.split(".")[1] in ("vimshopaka", "amsaGroups"))


def test_vimshopaka_per_graha_keys_exact():
    """UT-7.2 vimśopaka walk: a per-graha score, grade or amśa-group key is flagged exactly when the value changes in
    the window, against the oracle's own vimśopaka at a known time every minute (an independent evaluation: no walk,
    no pieces, no cells)."""
    c = _vec.Checker("UT-7.2 per-graha vimshopaka keys")
    for label, place, date, count in VIM_CASES:
        res, a, _s = run(place, date)
        flagged = _per_graha(a["indeterminate"])
        sky, U0, U1 = a["sky"], res["U0"], res["U1"]
        seen = {}
        n = int(round((U1 - U0) * 1440))
        for j in range(n):
            t = U0 + j * (U1 - U0) / n
            lons = {G: sky.lon_of(G)(t) for G in ut.SEVEN}
            for P in ut.SEVEN:
                signs = {K: vg.varga_sign(lons[P], K) for K in vg.SHODASHAVARGA}
                for S in vg.VIMSHOPAKA_WEIGHTS:
                    score, _parts = vg.vimshopaka(P, lons, S)
                    seen.setdefault("vargas.vimshopaka.%s.%s" % (S, P), set()).add(round(score * 1e6))
                    seen.setdefault("vargas.vimshopaka.%s.%s.grade" % (S, P), set()).add(vg.vimshopaka_grade(score))
                    seen.setdefault("vargas.amsaGroups.%s.%s" % (S, P), set()).add(len(vg.good_vargas(P, signs, S)))
        moving = sorted(k for k, v in seen.items() if len(v) > 1)
        c.eq(label + ": flagged = moved by the minute sweep", flagged, moving)
        c.eq(label + ": count", len(flagged), count)
        # the coarse keys stay (the records' breakdowns), and cover every per-graha key
        c.eq(label + ": coarse keys", ("vargas.vimshopaka" in a["indeterminate"], "vargas.amsaGroups" in a["indeterminate"]),
             (True, True))
    # the grade bands (vargas §7.3): bphs4 <5, [5,10), [10,15], >15; santhanam8 half-open, 20 -> Atipoorna
    c.eq("bphs4 grades", [vg.vimshopaka_grade(x) for x in (4.999, 5, 9.975, 10, 15, 15.025)],
         ["notAuspicious", "someGood", "someGood", "mediocre", "mediocre", "whollyFavourable"])
    c.eq("santhanam8 grades", [vg.vimshopaka_grade(x, "santhanam8") for x in (20, 17.5, 17.475, 5, 2.5, 0)],
         ["Atipoorna", "Atipoorna", "Poorna", "Atiswalpa", "Heena", "Atiheena"])
    c.done()


def test_every_vector_exercised():
    """Every external vector of E15.json is checked by one of the tests above (run last)."""
    c = _vec.Checker("E15 vector coverage")
    c.eq("vectors exercised", sorted(set(VEC) - SEEN), [])
    c.done()


def test_combustion_orb_key():
    """UT-7.2 test (c) dignity.combustion.<P>.orb (Wave 2A close, ruling W8): flagged iff useRetrogradeOrbs is on,
    P's two orbs differ and P's arc holds a station. New Delhi 2024-04-02 (Mercury stations at 03:43:42 IST): Mercury's
    orb is flagged, and over the samples it is 14 and 12; with useRetrogradeOrbs off nothing is flagged and the orb is
    14 all day. Chennai 1980-03-16: no orb key, and Jupiter's orb is 11 at every sample.
    The two orbs are the settings' core.combustion.orbs.<P> leaves (astro-core §7.2), not a fixed table: the same Delhi
    day with Mercury's orbs set equal (14/14) gives no key and 14 all day; New Delhi 2024-12-07, where Mars stations
    retrograde at 04:58:15 IST (pyswisseph 2.10.03, Lahiri: the sidereal speed changes sign), gives no key under the
    default Mars orbs (17/17) and dignity.combustion.Ma.orb under Mars 17/15, the orb 17 before the station and 15
    after it (no other graha with an orb stations that day)."""
    c = _vec.Checker("E15 UT-7.2 combustion orb key")
    delhi = {"lat": 28.6139, "lon": 77.209, "elevation": 216.0, "tz": "Asia/Kolkata"}
    chennai = {"lat": 13.0878, "lon": 80.2785, "elevation": 14.0, "tz": "Asia/Kolkata"}

    def orb_keys(a):
        # the orb keys only (the family also holds the flag keys dignity.combustion.<P>, test_combustion_yuddha_...)
        return sorted(k for k in a["conditional"] if k.startswith("dignity.combustion.") and k.endswith(".orb"))

    def orbs(a, s, P):
        """The orb astro-core §7.2 gives P at each of its arc's samples, from the settings' per-graha orbs."""
        sky, cs = a["sky"], ut.combustion_part(s)
        return {ut.av.combust_orb(P, sky.body(t, P)["retro"], cs) for t, _l, _v in a["arcs"][P]["samples"]}
    _r, a, s = run(delhi, "2024-04-02", {}, full=False)
    c.eq("Delhi: one Mercury station", len(a["arcs"]["Me"]["stations"]), 1)
    c.eq("Delhi: Mercury's orb flagged", orb_keys(a), ["dignity.combustion.Me.orb"])
    c.eq("Delhi: Mercury's orb over the samples", orbs(a, s, "Me"), {14.0, 12.0})
    for P in ("Mo", "Ma", "Ju", "Ve", "Sa"):
        c.eq("Delhi: %s's orb constant" % P, len(orbs(a, s, P)), 1)
    _r, a2, s2 = run(delhi, "2024-04-02", {"core": {"combustion": {"useRetrogradeOrbs": False}}}, full=False)
    c.eq("Delhi, useRetrogradeOrbs off: no key", orb_keys(a2), [])
    c.eq("Delhi, useRetrogradeOrbs off: Mercury 14 all day", orbs(a2, s2, "Me"), {14.0})
    _r, a3, s3 = run(chennai, "1980-03-16", {}, full=False)
    c.eq("Chennai: no orb key", orb_keys(a3), [])
    c.eq("Chennai: Jupiter 11 at every sample", orbs(a3, s3, "Ju"), {11.0})
    _r, a4, s4 = run(delhi, "2024-04-02", {"core": {"combustion": {"orbs": {"Me": {"direct": 14, "retrograde": 14}}}}},
                     full=False)
    c.eq("Delhi, Mercury 14/14: one Mercury station", len(a4["arcs"]["Me"]["stations"]), 1)
    c.eq("Delhi, Mercury 14/14: no key", orb_keys(a4), [])
    c.eq("Delhi, Mercury 14/14: Mercury 14 all day", orbs(a4, s4, "Me"), {14})
    _r, a5, s5 = run(delhi, "2024-12-07", {}, full=False)
    c.eq("Delhi 2024-12-07: one Mars station", len(a5["arcs"]["Ma"]["stations"]), 1)
    c.eq("Delhi 2024-12-07, default Mars 17/17: no key", orb_keys(a5), [])
    c.eq("Delhi 2024-12-07, default: Mars 17 all day", orbs(a5, s5, "Ma"), {17})
    _r, a6, s6 = run(delhi, "2024-12-07", {"core": {"combustion": {"orbs": {"Ma": {"direct": 17, "retrograde": 15}}}}},
                     full=False)
    c.eq("Delhi 2024-12-07, Mars 17/15: Mars's orb flagged", orb_keys(a6), ["dignity.combustion.Ma.orb"])
    c.eq("Delhi 2024-12-07, Mars 17/15: 17 and 15 over the samples", orbs(a6, s6, "Ma"), {17, 15})
    for P in ("Mo", "Me", "Ju", "Ve"):
        c.eq("Delhi 2024-12-07: no %s station" % P, len(a6["arcs"][P]["stations"]), 0)
    c.done()


def test_combustion_yuddha_pushkara_keys():
    """UT-7.2 (Wave 2A close, ruling W8): dignity.combustion.<P> (the combust flag), dignity.yuddha.<P> (test (d) per
    pair) and points.pushkara.<P> against a minute sweep of the oracle's own known-time values (avastha.combustion with
    the settings' orbs and each minute's retrograde flag; points.pushkara; the |signed difference| of each STAR pair
    against core.grahaYuddha.maxSeparationDeg). A combust or puṣkara key is flagged exactly when the minute sweep sees
    the value move; a graha with no yuddha key is never within the orb of another, and a pair whose war-or-exclusion
    outcome (dignity.graha_yuddha on the minute's positions and combust flags) moves at the minute sweep flags both.
    - Chennai 1980-03-16: only the Moon's combustion flag moves (the Moon 14.47 deg from the Sun at 00:00 IST, 0.27 deg
      at 23:59, orb 12); the Moon's puṣkara flag moves and no other graha's: the Sun (Pi 1 deg 45' to 2 deg 45', the
      1st navāṃśa) and Saturn (Le 29 deg 51' to 29 deg 56', the 9th) are Puṣkara all day, Venus (Ar 16 deg 25' to
      17 deg 31') moves from the 5th navāṃśa to the 6th, neither Puṣkara. No yuddha key.
    - Chennai 1980-03-03: Mercury combust all day (6.69 deg to 4.84 deg, orb 14): no combustion key.
    - Chennai 1987-08-23: Mars and Venus within 1 deg all day (0.97 deg to 0.37 deg) and Venus the northern one at
      every sample by more than (0.17 + 0.53)/24 deg: Venus wins by northernLatitude all day, so no yuddha key.
      (Changed 2026-12-09, Wave 2A close: this vector listed dignity.yuddha.Ma and .Ve when the rule flagged both
      members of every pair inside the orb; the outcome never changes, so the keys were not W8-exact.)"""
    c = _vec.Checker("E15 UT-7.2 combustion, yuddha and puṣkara keys")
    import avastha as av
    import dignity as dg
    import points as pts
    chennai = {"lat": 13.0878, "lon": 80.2785, "elevation": 14.0, "tz": "Asia/Kolkata"}

    def fam(keys, prefix):
        return sorted(k for k in keys if k.startswith(prefix) and not k.endswith(".orb"))

    def sweep(res, a, s):
        sky, U0, U1 = a["sky"], res["U0"], res["U1"]
        cs = ut.combustion_part(s)
        n = int(round((U1 - U0) * 1440))
        comb, push, near, outcome = {}, {}, set(), {}
        gs = ut.graha_part(s)
        for j in range(n + 1):
            t = U0 + j * (U1 - U0) / n if j < n else U1 - 1e-9
            lons = {P: sky.body(t, P)["lon"] for P in ut.PLANET_IDS}
            flags = av.combustion(lons, {P: sky.body(t, P)["retro"] for P in ut.SEVEN}, cs)
            for P in ut.COMBUST:
                comb.setdefault(P, set()).add(flags[P])
            for P in ut.PLANET_IDS:
                push.setdefault(P, set()).add(pts.pushkara(lons[P]))
            for i, pa in enumerate(dg_star):
                for pb in dg_star[i + 1:]:
                    if abs(ut.wrap180(lons[pa] - lons[pb])) < 1.0:
                        near |= {pa, pb}
            body = {P: {"lon": lons[P], "lat": sky.body(t, P)["lat"], "mag": None, "combust": bool(flags[P])}
                    for P in dg_star}
            wars, excl = dg.graha_yuddha(body, gs)
            for w in wars:
                outcome.setdefault((w["a"], w["b"]), set()).add(("war", w["winner"], w["rule"]))
            for e in excl:
                outcome.setdefault((e["a"], e["b"]), set()).add(("excluded", e["reason"], e["combustA"], e["combustB"]))
        moved_y = {"dignity.yuddha.%s" % P for (pa, pb), v in outcome.items() if len(v) > 1 for P in (pa, pb)}
        return ({"dignity.combustion.%s" % P for P, v in comb.items() if len(v) > 1},
                {"points.pushkara.%s" % P for P, v in push.items() if len(v) > 1}, near, comb, push, moved_y, outcome)
    dg_star = ["Ma", "Me", "Ju", "Ve", "Sa"]
    for date, want_c, want_y in (("1980-03-16", ["dignity.combustion.Mo"], []), ("1980-03-03", [], []),
                                 ("1987-08-23", ["dignity.combustion.Mo"], [])):
        res, a, s = run(chennai, date, {}, full=True)
        keys = a["indeterminate"]
        moved_c, moved_p, near, comb, push, moved_y, outcome = sweep(res, a, s)
        c.eq(date + ": combustion keys", fam(keys, "dignity.combustion."), want_c)
        c.eq(date + ": combustion keys = moved by the minute sweep", fam(keys, "dignity.combustion."), sorted(moved_c))
        c.eq(date + ": puṣkara keys = moved by the minute sweep, and the Lagna's",
             fam(keys, "points.pushkara."), sorted(moved_p | {"points.pushkara.As"}))
        c.eq(date + ": yuddha keys", fam(keys, "dignity.yuddha."), want_y)
        c.eq(date + ": yuddha keys only for grahas within the orb at some minute",
             sorted(set(fam(keys, "dignity.yuddha.")) - {"dignity.yuddha.%s" % P for P in near}), [])
        c.eq(date + ": a yuddha outcome that moves at the minute sweep is flagged",
             sorted(moved_y - set(fam(keys, "dignity.yuddha."))), [])
        c.eq(date + ": the conditional list carries them", sorted(k for k in a["conditional"] if k.startswith(
            ("dignity.combustion.", "dignity.yuddha.", "points.pushkara."))),
             sorted(k for k in keys if k.startswith(("dignity.combustion.", "dignity.yuddha.", "points.pushkara."))
                    and k != "points.pushkara.As"))
        if date == "1980-03-16":
            sky, U0, U1 = a["sky"], res["U0"], res["U1"]
            el = [abs(ut.wrap180(sky.body(t, "Mo")["lon"] - sky.body(t, "Su")["lon"])) for t in (U0, U1 - 1.0 / 1440)]
            c.eq("1980-03-16: Moon-Sun 00:00 and 23:59 IST", [round(x, 2) for x in el], [14.47, 0.27])
            c.eq("1980-03-16: Su, Sa Puṣkara all day; Ve never", (push["Su"], push["Sa"], push["Ve"]),
                 ({True}, {True}, {False}))
            c.eq("1980-03-16: Ve's navāṃśa 5th then 6th", sorted({int((sky.body(t, "Ve")["lon"] % 30) // (10 / 3))
                                                                   for t in (U0, U1)}), [4, 5])
        if date == "1980-03-03":
            c.eq("1980-03-03: Mercury combust at every minute", comb["Me"], {True})
        if date == "1987-08-23":
            sky, U0, U1 = a["sky"], res["U0"], res["U1"]
            sep = [abs(ut.wrap180(sky.body(t, "Ma")["lon"] - sky.body(t, "Ve")["lon"])) for t in (U0, U1 - 1.0 / 1440)]
            c.eq("1987-08-23: Ma-Ve separation 00:00 and 23:59 IST", [round(x, 2) for x in sep], [0.97, 0.37])
            c.eq("1987-08-23: Ma-Ve outcome at every minute", outcome[("Ma", "Ve")], {("war", "Ve", "northernLatitude")})
            ts = [U0 + j * (U1 - U0) / 24 for j in range(25)]
            gap = min(sky.body(t, "Ve")["lat"] - sky.body(t, "Ma")["lat"] for t in ts)
            c.eq("1987-08-23: Venus northern at every sample by more than the guard 0.029 deg (%.4f)" % gap,
                 gap > (0.17 + 0.53) / 24, True)
    c.done()


def test_combustion_points():
    """UT-7.2 test (c), the combustion points (2026-12-13, IR-SU Request 16): P's combust flag is compared at the
    samples and, inside a sample step, at P's conjunction with the Sun (rule A) and its greatest elongation (rule B),
    so a flag that changes and returns inside one step lists dignity.combustion.<P>. Hand-worked (pyswisseph 2.10.03,
    Lahiri, geocentric; the spec's vectors), New Delhi with an unknown time, hourly samples on the IST hour:
    - 2026-12-09, the Moon's orbs {0.1, 0.1} (A): e -0.16632 at 06:00 IST, +0.29016 at 07:00; combust from
      06:08:42.9 to 06:35:00.1 IST around the new moon at 06:21:51.49 IST.
    - 2399-04-29, Venus's orbs {0.03, 0.03} (A): e +0.03243 at 11:00 IST, -0.03447 at 12:00; combust from
      11:02:10.786 to 11:55:59.265 IST around the inferior conjunction at 11:29:05.014 IST.
    - 2399-11-18, Mercury's orbs {22.738147, 22.738147} (B): combust at every sample; not combust from 18:04:48.937 to
      18:33:17.002 IST around the greatest elongation at 18:19:02.436 IST (e 22.73814964).
    Each: the key listed, the samples' flags all equal, the inner point's the other one, found within 1 s of the
    hand-worked instant, and the oracle's own flag in the span's middle the other one; the default orbs list no key.
    And test (d): Chennai 1987-08-23 with Venus's orbs {0.0005, 0.0005}. Venus is combust at no sample but from
    11:51:59.517 to 11:57:14.302 IST (superior conjunction 11:54:36.910 IST), Mars all day (orb 17): under
    excludeCombust the Mars-Venus exclusion's combustB turns inside that step, so dignity.yuddha.Ma and .Ve are listed;
    with excludeCombust off neither (Venus wins by northernLatitude all day)."""
    c = _vec.Checker("E15 UT-7.2 combustion points")

    def ist(hms, date):
        y, m, d = (int(x) for x in date.split("-"))
        h, mi, se = (float(x) for x in hms.split(":"))
        return swe.julday(y, m, d, h + mi / 60 + se / 3600) - 5.5 / 24

    def flag_at(a, s, t, P):
        sky = a["sky"]
        lons = {Q: sky.body(t, Q)["lon"] for Q in ut.SEVEN}
        return ut.av.combustion(lons, {Q: sky.body(t, Q)["retro"] for Q in ut.SEVEN}, ut.combustion_part(s))[P]
    days = (("Mo", "2026-12-09", 0.1, "06:21:51.49", ("06:08:42.9", "06:35:00.1")),
            ("Ve", "2399-04-29", 0.03, "11:29:05.014", ("11:02:10.786", "11:55:59.265")),
            ("Me", "2399-11-18", 22.738147, "18:19:02.436", ("18:04:48.937", "18:33:17.002")))
    for P, date, orb, inner, span in days:
        tag = "%s %s" % (P, date)
        _r, a, s = run(NEW_DELHI, date, {"core": {"combustion": {"orbs": {P: {"direct": orb, "retrograde": orb}}}}},
                       full=False)
        c.eq(tag + ": dignity.combustion listed", "dignity.combustion.%s" % P in a["conditional"], True)
        ts = [t for t, _l, _v in a["arcs"]["Su"]["samples"]]
        flags = [{P: flag_at(a, s, t, P)} for t in ts]
        sample_flags = {f_[P] for f_ in flags}
        c.eq(tag + ": one flag at every sample", len(sample_flags), 1)
        points = ut.combust_points(a["sky"], ts, flags, ut.combustion_part(s), P)
        other = [t for t, f_ in points if f_ not in sample_flags]
        c.eq(tag + ": one inner point with the other flag", len(other), 1)
        c.close(tag + ": the inner point (s)", other[0] * 86400, ist(inner, date) * 86400, 1.0)
        c.eq(tag + ": the other flag in the span's middle",
             flag_at(a, s, (ist(span[0], date) + ist(span[1], date)) / 2, P) in sample_flags, False)
        _r, a0, _s0 = run(NEW_DELHI, date, {}, full=False)
        c.eq(tag + ": default orbs, no key", "dignity.combustion.%s" % P in a0["conditional"], False)
    chennai = {"lat": 13.0878, "lon": 80.2785, "elevation": 14.0, "tz": "Asia/Kolkata"}
    for excl, want in ((True, ["dignity.combustion.Ve", "dignity.yuddha.Ma", "dignity.yuddha.Ve"]),
                       (False, ["dignity.combustion.Ve"])):
        _r, a, _s = run(chennai, "1987-08-23", {"core": {"combustion": {"orbs": {"Ve": {"direct": 0.0005,
                                                                                         "retrograde": 0.0005}}},
                                                 "grahaYuddha": {"excludeCombust": excl}}}, full=False)
        got = sorted(k for k in a["conditional"] if re.match(r"^dignity\.(combustion|yuddha)\.(Ma|Ve)$", k))
        c.eq("Chennai 1987-08-23, excludeCombust %s: keys" % excl, got, want)
    c.done()


def test_combustion_points_topocentric():
    """UT-7.2 test (c), rule B under topocentric settings (SCOPE C68): Mercury's and Venus's r is read on the state walk's
    six sub-steps of each sample step. New Delhi 2023-10-26 (three days after Venus's greatest western elongation),
    window 00:00 to 24:00 IST, hourly samples. In the step 05:00-06:00 IST Venus's topocentric r is positive at both
    samples and at 05:10, 05:20 and 05:30, negative at 05:40 and 05:50; an independent pyswisseph 2.10.03 scan (0.5 s
    steps, the twin's own calls not used) puts its sign changes at 05:36:08.5-05:36:21.2 and 05:54:47.6-05:54:56.2 IST
    (bands from the speed's numerical noise). Rule B gives one point in each band (here 1 s wider each side), Venus
    not combust there (|e| 46.4 deg); the samples alone gave none, and under geocentric settings there is no inner
    point all day."""
    c = _vec.Checker("E15 UT-7.2 combustion points, topocentric rule B")

    def ist(hms):
        h, mi, se = (float(x) for x in hms.split(":"))
        return swe.julday(2023, 10, 26, h + mi / 60 + se / 3600) - 5.5 / 24

    def inner(patch):
        _r, a, s = run(NEW_DELHI, "2023-10-26", patch, full=False)
        sky, cs = a["sky"], ut.combustion_part(s)
        ts = [t for t, _l, _v in a["arcs"]["Su"]["samples"]]
        flags = [ut.av.combustion({Q: sky.body(t, Q)["lon"] for Q in ut.SEVEN},
                                  {Q: sky.body(t, Q)["retro"] for Q in ut.SEVEN}, cs) for t in ts]
        at_samples = set(ts)
        return [(t, f_) for t, f_ in ut.combust_points(sky, ts, flags, cs, "Ve") if t not in at_samples]
    pts = inner({"core": {"positions": {"topocentric": True}}})
    c.eq("topocentric: two inner points", len(pts), 2)
    for (t, f_), (a, b) in zip(pts, (("05:36:07.5", "05:36:22.2"), ("05:54:46.6", "05:54:57.2"))):
        c.eq("topocentric: the point in %s-%s IST" % (a, b), ist(a) < t < ist(b), True)
        c.eq("topocentric: not combust there", f_, False)
    c.eq("geocentric: no inner point", inner({}), [])
    c.done()


def test_combustion_station_points():
    """UT-7.2 test (c), a station as a combustion point (2026-12-13, Port-C hub review 2): P's flag is read at each of
    P's stations with its direct and with its retrograde orb, and P's orb key no longer flags dignity.combustion.<P>;
    test (d) no longer flags a pair for a member's orb key. Hand-worked (pyswisseph 2.10.03, Lahiri, geocentric; the
    spec's vectors; the station is the zero of Mercury's sidereal speed, the orb the direct one while the speed is
    >= 0), window 00:00 to 24:00 IST, hourly samples:
    - Chennai 2024-04-25, the default orbs (Mercury 14/12): Mercury's direct station at 18:24:52.824 IST, |e| 19.8233
      there (19.0520 at 00:00 IST, 20.0475 at 24:00): not combust all day, its orb 12 before the station and 14 after.
      dignity.combustion.Me.orb listed; dignity.combustion.Me and avasthas.deeptadi.Me not.
    - New Delhi 2024-04-02, Mercury's orbs {14.57, 12}: its retrograde station at 03:43:42.162 IST, |e| 14.582237 at
      03:00 IST, 14.552354 at the station, 14.541182 at 04:00; combust at no sample, combust from 03:17:54.907 IST to
      the station: the station's readings True (direct) and False (retrograde), dignity.combustion.Me listed. Under the
      default orbs both readings are False (14.552354 >= 14) and the key is not listed.
    - New Delhi 2024-04-02 with maxSeparationDeg 21: Ma-Ve (18.19-18.65), Ma-Sa (5.41-6.08), Me-Ju (20.30-20.56) and
      Ve-Sa (12.12-13.24) inside the orb all day, the first-named graha the northern one at every sample by at least
      0.19 deg, far above every guard: no dignity.yuddha.<P> listed, although Mercury's orb key is."""
    c = _vec.Checker("E15 UT-7.2 combustion station points")

    def ist(hms, date):
        y, m, d = (int(x) for x in date.split("-"))
        h, mi, se = (float(x) for x in hms.split(":"))
        return swe.julday(y, m, d, h + mi / 60 + se / 3600) - 5.5 / 24

    def flag_at(a, s, t):
        sky = a["sky"]
        lons = {Q: sky.body(t, Q)["lon"] for Q in ut.SEVEN}
        return ut.av.combustion(lons, {Q: sky.body(t, Q)["retro"] for Q in ut.SEVEN}, ut.combustion_part(s))["Me"]

    def me_keys(a):
        return sorted(k for k in a["conditional"] if re.match(r"^(dignity\.combustion|avasthas\.deeptadi)\.Me", k))
    _r, a, s = run(CHENNAI, "2024-04-25", {}, full=False)
    st_ = a["arcs"]["Me"]["stations"]
    c.eq("Chennai 2024-04-25: one Mercury station", len(st_), 1)
    c.close("Chennai 2024-04-25: the station (s)", st_[0] * 86400, ist("18:24:52.824", "2024-04-25") * 86400, 1.0)
    c.eq("Chennai 2024-04-25: the station's readings", [f_ for _t, f_ in ut.station_points(a["sky"], ut.combustion_part(s),
                                                                                         "Me", st_)], [False, False])
    c.eq("Chennai 2024-04-25: keys", me_keys(a), ["dignity.combustion.Me.orb"])
    orbs = {14.57: ["dignity.combustion.Me", "dignity.combustion.Me.orb"], 14: ["dignity.combustion.Me.orb"]}
    for direct, want in orbs.items():
        tag = "New Delhi 2024-04-02, Mercury {%s, 12}" % direct
        _r, a, s = run(NEW_DELHI, "2024-04-02", {"core": {"combustion": {"orbs": {"Me": {"direct": direct,
                                                                                          "retrograde": 12}}}}},
                       full=False)
        st_ = a["arcs"]["Me"]["stations"]
        c.eq(tag + ": one Mercury station", len(st_), 1)
        c.close(tag + ": the station (s)", st_[0] * 86400, ist("03:43:42.162", "2024-04-02") * 86400, 1.0)
        readings = [f_ for _t, f_ in ut.station_points(a["sky"], ut.combustion_part(s), "Me", st_)]
        c.eq(tag + ": the station's readings", readings, [direct == 14.57, False])
        c.eq(tag + ": combust at no sample", {flag_at(a, s, t) for t, _l, _v in a["arcs"]["Su"]["samples"]}, {False})
        c.eq(tag + ": the flag at 03:30 IST", flag_at(a, s, ist("03:30:00", "2024-04-02")), direct == 14.57)
        c.eq(tag + ": keys", [k for k in me_keys(a) if k.startswith("dignity.")], want)
    _r, a, _s = run(NEW_DELHI, "2024-04-02", {"core": {"grahaYuddha": {"maxSeparationDeg": 21}}}, full=False)
    c.eq("New Delhi 2024-04-02, maxSeparationDeg 21: Mercury's orb key", "dignity.combustion.Me.orb" in a["conditional"],
         True)
    c.eq("New Delhi 2024-04-02, maxSeparationDeg 21: no yuddha key",
         sorted(k for k in a["conditional"] if k.startswith("dignity.yuddha.")), [])
    c.done()


def test_varga_sign_key():
    """UT-7.2 `vargas.<K>.<P>.sign` (K != D1; Wave 2A close, ruling W8): the varga sign alone, flagged exactly when it
    moves. Chennai 1980-03-15 (hand-worked from the vargas §2 rules on pyswisseph positions): Saturn moves retrograde
    from Vi 0 deg 01' into Le. D2: Virgo is even, its first half the Moon's (Cn); Leo is odd, its second half the Moon's
    (Cn). D24: Virgo even counts from Cn, part 0 -> Cn; Leo odd counts from Le, part 23 -> Cn. So vargas.D2.Sa and
    vargas.D24.Sa are flagged (sign and part) and neither .sign key. Every .sign key of the nine grahas over the dump
    vargas equals what a minute sweep of the oracle's own varga_sign sees move."""
    c = _vec.Checker("E15 UT-7.2 varga sign key")
    chennai = {"lat": 13.0878, "lon": 80.2785, "elevation": 14.0, "tz": "Asia/Kolkata"}
    res, a, _s = run(chennai, "1980-03-15", {}, full=False)
    keys = set(a["conditional"])
    sky, U0, U1 = a["sky"], res["U0"], res["U1"]
    c.eq("Sa D1 Vi then Le", sorted({ut.sign_idx(sky.body(t, "Sa")["lon"]) for t in (U0, U1 - 1e-9)}), [4, 5])
    for K in ("D2", "D24"):
        c.eq("vargas.%s.Sa flagged" % K, "vargas.%s.Sa" % K in keys, True)
        c.eq("vargas.%s.Sa.sign not flagged" % K, "vargas.%s.Sa.sign" % K in keys, False)
        c.eq("Sa %s Cancer at both ends" % K, {vg.varga_sign(sky.body(t, "Sa")["lon"], K) for t in (U0, U1 - 1e-9)},
             {3})
    n = int(round((U1 - U0) * 1440))
    moved = set()
    for P in ut.PLANET_IDS:
        lon = sky.lon_of(P)
        lons = [lon(U0 + j * (U1 - U0) / n) for j in range(n)] + [lon(U1 - 1e-9)]
        for K in vg.DUMP_VARGAS:
            if K != "D1" and len({vg.varga_sign(x, K) for x in lons}) > 1:
                moved.add("vargas.%s.%s.sign" % (K, P))
    # the nine grahas' keys (since the Wave 2A residue the section also holds the time-based upagrahas' `.sign` keys,
    # which their own row decides at the day-walk points: test_time_upagraha_keys)
    flagged = {k for k in keys if k.startswith("vargas.") and k.endswith(".sign") and k.split(".")[2] in ut.PLANET_IDS}
    c.eq("1980-03-15: .sign keys = moved by the minute sweep", sorted(flagged), sorted(moved))
    c.eq("1980-03-15: some .sign key (the Moon's)", any(k.endswith(".Mo.sign") for k in flagged), True)
    c.done()


def test_natures_me_cotenant_rule():
    """UT-7.2 `natures.Me` test (i) (Wave 2A close): Mercury's own sign moves, or a graha counting as its co-tenant moves
    sign and lies in Mercury's sign at some instant. Chennai 1980-03-03 (pyswisseph, Lahiri, hand-worked): the Moon
    moves Le -> Vi; Mercury, the Sun and Ketu stay in Aq with no other graha there, so Mercury is malefic
    (mercury-majority, its co-tenants the Sun and Ketu) all day: bodies.Mo.sign is listed, natures.Me is not. Soundness over 1987-01-01 … 03-31
    every 3 days: a day where a minute sweep of functional.chart_natures sees Mercury's nature move is flagged."""
    c = _vec.Checker("E15 UT-7.2 natures.Me co-tenant rule")
    import functional as fn
    chennai = {"lat": 13.0878, "lon": 80.2785, "elevation": 14.0, "tz": "Asia/Kolkata"}
    fs = ut.functional_part(ut.settings({}))

    def natures_over(a, res, n):
        sky, U0, U1 = a["sky"], res["U0"], res["U1"]
        out = []
        for j in range(n + 1):
            t = U0 + j * (U1 - U0) / n if j < n else U1 - 1e-9
            out.append(fn.chart_natures({P: sky.body(t, P)["lon"] for P in ut.PLANET_IDS}, fs)["Me"])
        return out

    res, a, _s = run(chennai, "1980-03-03", {}, full=False)
    keys = set(a["conditional"])
    c.eq("1980-03-03: bodies.Mo.sign listed, natures.Me not", ("bodies.Mo.sign" in keys, "natures.Me" in keys),
         (True, False))
    day = natures_over(a, res, 1440)
    c.eq("1980-03-03: Mercury malefic by mercury-majority with the Sun and Ketu at every minute",
         {(r["nature"], r["ruleId"], tuple(r["coTenants"])) for r in day}, {("malefic", "mercury-majority", ("Su", "Ke"))})
    moved_days, missed = 0, []
    d0 = datetime(1987, 1, 1)
    for i in range(0, 90, 3):
        date = (d0 + timedelta(days=i)).strftime("%Y-%m-%d")
        res, a, _s = run(chennai, date, {}, full=False)
        if len({r["nature"] for r in natures_over(a, res, 288)}) > 1:
            moved_days += 1
            if "natures.Me" not in a["conditional"]:
                missed.append(date)
    c.eq("1987-01-01 … 03-31: every day whose Mercury nature moves is flagged", missed, [])
    c.eq("1987-01-01 … 03-31: some sampled day moves Mercury's nature (the check is not vacuous)", moved_days > 0, True)
    c.done()


def test_avastha_keys():
    """UT-7.2 avasthas.jagradadi.<P> and avasthas.deeptadi.<P> (Wave 2A close, ruling W8; E7c): the state at every cell
    the graha's arc touches under every value the other inputs can take. Hand-worked vectors (pyswisseph, Lahiri):
    - Chennai 1980-03-03, bphs45: the waning Moon moves Le -> Vi and joins Saturn (Vi; Mercury a natural friend, 6th
      from Virgo: compound neutral, Dina) -> Vikala: avasthas.deeptadi.Sa is the only Diptadi key; the Moon is Svapna in
      Le and in Vi (compound neutral to the Sun and to Mercury): no Jagradadi key. phaladeepika3: no Diptadi key.
    - Chennai 1980-03-25: the Moon moves Ge -> Cn: Svapna in Mercury's sign, Jagrat in her own: avasthas.jagradadi.Mo;
      under bphs45 her Diptadi moves too (Dina in Mercury's sign, Svastha in her own): avasthas.deeptadi.Mo.
    Each key list equals what a 15-minute sweep of the oracle's own states (avastha.deeptadi on the sky's positions,
    jagradadi_state on the D1 signs) sees move, both schemes and both relationship modes."""
    c = _vec.Checker("E15 UT-7.2 avastha keys")
    import avastha as av
    chennai = {"lat": 13.0878, "lon": 80.2785, "elevation": 14.0, "tz": "Asia/Kolkata"}

    def fam(keys, prefix):
        return sorted(k for k in keys if k.startswith(prefix))

    def sweep(res, a, s, scheme, mode):
        sky, U0, U1 = a["sky"], res["U0"], res["U1"]
        a_s = av.settings({"jaimini.avastha.deeptadiScheme": scheme, "jaimini.dignity.relationshipMode": mode})
        gs = dict(ut.graha_part(s), **{"jaimini.dignity.relationshipMode": mode})
        seen = {}
        n = 96
        for j in range(n + 1):
            t = U0 + j * (U1 - U0) / n if j < n else U1 - 1e-9
            lons = {P: sky.body(t, P)["lon"] for P in ut.PLANET_IDS}
            lats = {P: sky.body(t, P)["lat"] for P in ut.PLANET_IDS}
            retro = {P: sky.body(t, P)["retro"] for P in ut.PLANET_IDS}
            d = av.deeptadi(lons, lats, retro, None, a_s)[scheme]
            signs = {P: ut.sign_idx(lons[P]) for P in ut.PLANET_IDS}
            for P in ut.SEVEN:
                seen.setdefault("avasthas.deeptadi.%s" % P, set()).add((d[P]["key"], d[P]["ruleId"],
                                                                         d[P].get("restsOnVargaTest", False)))
            for P in ut.PLANET_IDS:
                seen.setdefault("avasthas.jagradadi.%s" % P, set()).add(ut.jagradadi_state(P, lons[P], signs, gs))
        return {k for k, v in seen.items() if len(v) > 1}, seen

    for date, scheme, mode, want in (
            ("1980-03-03", "bphs45", "panchadha", ["avasthas.deeptadi.Sa"]),
            ("1980-03-03", "phaladeepika3", "panchadha", []),
            ("1980-03-03", "bphs45", "naisargika", None),
            ("1980-03-25", "bphs45", "panchadha", ["avasthas.deeptadi.Mo", "avasthas.jagradadi.Mo"]),
            ("1980-03-25", "phaladeepika3", "naisargika", None)):
        patch = {"jaimini": {"avastha": {"deeptadiScheme": scheme}, "dignity": {"relationshipMode": mode}}}
        res, a, s = run(chennai, date, patch, full=True)
        got = fam(a["conditional"], "avasthas.")
        got = [k for k in got if not k.startswith("avasthas.baladi.")]
        moved, seen = sweep(res, a, s, scheme, mode)
        label = "%s %s %s" % (date, scheme, mode)
        if want is not None:
            c.eq(label + ": avastha keys", got, want)
        c.eq(label + ": every state the sweep sees move is flagged", sorted(moved - set(got)), [])
        if want is not None:
            c.eq(label + ": each flagged key moves at the sweep", sorted(set(got) - moved), [])
        c.eq(label + ": the record keys are the union", sorted(k for k in a["indeterminate"] if k in ("avasthas.jagradadi",
                                                                                          "avasthas.deeptadi")),
             sorted({k.rsplit(".", 1)[0] for k in got}))
        if date == "1980-03-03" and scheme == "bphs45" and mode == "panchadha":
            c.eq("1980-03-03: Saturn Dina then Vikala", sorted(x[0] for x in seen["avasthas.deeptadi.Sa"]),
                 ["dina", "vikala"])
        if date == "1980-03-25" and scheme == "bphs45":
            c.eq("1980-03-25: the Moon Svapna then Jagrat", sorted(seen["avasthas.jagradadi.Mo"]), ["JAGRAT", "SWAPNA"])
    c.done()


CHENNAI = {"lat": 13.0878, "lon": 80.2785, "elevation": 14.0, "tz": "Asia/Kolkata"}
TROMSO = {"lat": 69.6489, "lon": 18.95508, "elevation": 0.0, "tz": "Europe/Oslo"}


def _day(res, n):
    """U0 + j(U1 - U0)/n, j = 0..n-1, and U1 - 1e-9 d."""
    U0, U1 = res["U0"], res["U1"]
    return [U0 + j * (U1 - U0) / n for j in range(n)] + [U1 - 1e-9]


def _moved(ts, facts):
    """The keys of facts(t) (a dict) whose value takes more than one value over ts."""
    seen = {}
    for t in ts:
        for k, v in facts(t).items():
            seen.setdefault(k, set()).add(v)
    return sorted(k for k, v in seen.items() if len(v) > 1)


def _w14_varga_facts(sky, s):
    """vargas.<K>.<P>.dignity (the §1.5.2 display) and vargas.<K>.<P>.sameAsD1 of the known-time chart at t."""
    gs = ut.graha_part(s)

    def facts(t):
        lons = {P: sky.body(t, P)["lon"] for P in ut.PLANET_IDS}
        d1 = {P: ut.sign_idx(lons[P]) for P in ut.PLANET_IDS}
        out = {}
        for P in ut.PLANET_IDS:
            for K in vg.DUMP_VARGAS:
                vs = vg.varga_sign(lons[P], K)
                out["vargas.%s.%s.dignity" % (K, P)] = vg.varga_dignity(P, vs, d1, gs,
                                                                         lons[P] if K == "D1" else None)["display"]
                if K != "D1":
                    out["vargas.%s.%s.sameAsD1" % (K, P)] = vs == d1[P]
        return out
    return facts


def _w14_keys(keys, suffix):
    return sorted(k for k in keys if k.startswith("vargas.") and k.endswith("." + suffix)
                  and k.split(".")[2] in ut.PLANET_IDS)


def test_varga_dignity_key():
    """UT-7.2 `vargas.<K>.<P>.dignity` (ruling W14): listed only when the label shown (vargas §1.5.2 display) can
    differ. Hand-worked (pyswisseph, Lahiri): Chennai 1980-03-16, the Moon moves Aq -> Pi; Saturn and Jupiter stay in
    Leo all day; her lord Saturn is 7th from Aquarius, Jupiter 6th from Pisces (tatkalika enemies), both natural
    neutrals: compound enemy (Shatru) in both signs, so bodies.Mo.sign and vargas.D1.Mo are listed and
    vargas.D1.Mo.dignity is not. Chennai 1980-03-25: the Moon moves Ge -> Cn; Mercury stays in Aquarius, 9th from
    Gemini (natural friend + tatkalika enemy: Sama), then she is in her own sign: listed. Each date: the flagged keys
    equal the keys a 289-point known-time sweep sees move."""
    c = _vec.Checker("E15 UT-7.2 varga dignity key")
    for date in ("1980-03-16", "1980-03-25"):
        res, a, s = run(CHENNAI, date, {}, full=True)
        keys = set(a["indeterminate"])
        sky = a["sky"]
        facts = _w14_varga_facts(sky, s)
        if date == "1980-03-16":
            c.eq(date + ": bodies.Mo.sign, vargas.D1.Mo listed; vargas.D1.Mo.dignity not",
                 [k in keys for k in ("bodies.Mo.sign", "vargas.D1.Mo", "vargas.D1.Mo.dignity")], [True, True, False])
            ts = _day(res, 96)
            c.eq(date + ": the Moon Aq then Pi", sorted({ut.sign_idx(sky.body(t, "Mo")["lon"]) for t in ts}), [10, 11])
            c.eq(date + ": Saturn and Jupiter in Leo", {(ut.sign_idx(sky.body(t, "Sa")["lon"]),
                                                        ut.sign_idx(sky.body(t, "Ju")["lon"])) for t in ts}, {(4, 4)})
            c.eq(date + ": the Moon's D1 label enemy all day", {facts(t)["vargas.D1.Mo.dignity"] for t in ts}, {"enemy"})
        else:
            c.eq(date + ": vargas.D1.Mo.dignity listed", "vargas.D1.Mo.dignity" in keys, True)
            c.eq(date + ": the Moon's D1 label neutral then own",
                 sorted({facts(t)["vargas.D1.Mo.dignity"] for t in _day(res, 96)}), ["neutral", "own"])
        moved = [k for k in _moved(_day(res, 288), facts) if k.endswith(".dignity")]
        c.eq(date + ": flagged = moved by the 289-point sweep", _w14_keys(keys, "dignity"), moved)
        c.eq(date + ": the dump families carry the same keys", _w14_keys(a["conditional"], "dignity"), moved)
    c.done()


def test_same_as_d1_key():
    """UT-7.2 `vargas.<K>.<P>.sameAsD1` (K != D1, ruling W14): the vargottama test, listed only when it can change.
    Hand-worked: Chennai 1980-03-15, Saturn moves Vi -> Le (retrograde) and keeps Cancer in D2 and D24 (test
    test_varga_sign_key) and Taurus in D10 (Virgo even counts from its 9th, Taurus, part 0; Leo odd counts from Leo,
    part 9: Taurus): vargas.D2/D10/D24.Sa listed, their sameAsD1 keys not (Cancer and Taurus are neither Virgo nor
    Leo). Chennai 1980-03-25: the Moon keeps Cancer in D2 (Gemini's second half, Cancer's first) and
    enters Cancer in D1: sameAsD1 listed, the D2 sign not. 1980-03-15: flagged = moved by a 289-point sweep; the Lagna
    and the special points always (UT-7.2)."""
    c = _vec.Checker("E15 UT-7.2 sameAsD1 key")
    res, a, s = run(CHENNAI, "1980-03-15", {}, full=True)
    keys = set(a["indeterminate"])
    sky = a["sky"]
    c.eq("1980-03-15: vargas.D2/D10/D24.Sa listed", [("vargas.%s.Sa" % K) in keys for K in ("D2", "D10", "D24")],
         [True, True, True])
    c.eq("1980-03-15: their sameAsD1 keys not", [("vargas.%s.Sa.sameAsD1" % K) in keys for K in ("D2", "D10", "D24")],
         [False, False, False])
    ts = _day(res, 96)
    c.eq("1980-03-15: Saturn Vi then Le", sorted({ut.sign_idx(sky.body(t, "Sa")["lon"]) for t in ts}), [4, 5])
    c.eq("1980-03-15: Saturn's D2, D10, D24 signs",
         [sorted({vg.varga_sign(sky.body(t, "Sa")["lon"], K) for t in ts}) for K in ("D2", "D10", "D24")],
         [[3], [1], [3]])
    moved = [k for k in _moved(_day(res, 288), _w14_varga_facts(sky, s)) if k.endswith(".sameAsD1")]
    c.eq("1980-03-15: flagged = moved by the 289-point sweep", _w14_keys(keys, "sameAsD1"), moved)
    c.eq("1980-03-15: the Lagna's always (K != D1)",
         [K for K in vg.DUMP_VARGAS if K != "D1" and "vargas.%s.As.sameAsD1" % K not in keys], [])
    c.eq("1980-03-15: no D1 key", "vargas.D1.Mo.sameAsD1" in keys, False)
    res, a, s = run(CHENNAI, "1980-03-25", {}, full=True)
    keys = set(a["indeterminate"])
    sky = a["sky"]
    c.eq("1980-03-25: vargas.D2.Mo.sameAsD1 listed, vargas.D2.Mo.sign not",
         ("vargas.D2.Mo.sameAsD1" in keys, "vargas.D2.Mo.sign" in keys), (True, False))
    ts = _day(res, 96)
    c.eq("1980-03-25: the Moon Cancer in D2 all day", {vg.varga_sign(sky.body(t, "Mo")["lon"], "D2") for t in ts}, {3})
    c.eq("1980-03-25: the Moon Ge then Cn", sorted({ut.sign_idx(sky.body(t, "Mo")["lon"]) for t in ts}), [2, 3])
    c.done()


def test_sign_lord_key():
    """UT-7.2 `vargas.<K>.<P>.signLord` (2026-12-13, the S9-VA-fix3 request, W8): the lord of P's K sign, listed only
    when it can change. Hand-worked (pyswisseph 2.10.03, Lahiri; the spec row's vectors): Chennai 1980-03-14, the Moon
    Cp -> Aq (Saturn both): vargas.D1.Mo listed, its signLord not. 1980-05-17: the Sun's navamsa Cp -> Aq at Ta 3 deg
    20' (Taurus earthy, counted from Capricorn): vargas.D9.Su.sign listed, its signLord not. 1980-03-16: the Moon
    Aq -> Pi (Saturn to Jupiter): vargas.D1.Mo.signLord listed. Each day: the signLord keys = the lords moved by a
    289-point sweep."""
    c = _vec.Checker("E15 UT-7.2 signLord key")

    def moved(res, sky):
        lords = {}
        for t in _day(res, 288):
            for P in ut.PLANET_IDS:
                lam = sky.body(t, P)["lon"]
                for K in vg.DUMP_VARGAS:
                    lords.setdefault("vargas.%s.%s.signLord" % (K, P), set()).add(ut.dg.LORD[ut.varga_sign_of(lam, K)])
        return sorted(k for k, v in lords.items() if len(v) > 1)

    for date, listed, not_listed, signs in (
            ("1980-03-14", ["vargas.D1.Mo"], ["vargas.D1.Mo.signLord"], [9, 10]),
            ("1980-05-17", ["vargas.D9.Su.sign"], ["vargas.D9.Su.signLord"], None),
            ("1980-03-16", ["vargas.D1.Mo.signLord"], [], [10, 11])):
        res, a, s = run(CHENNAI, date, {}, full=False)
        keys = set(a["conditional"])
        c.eq(date + " listed", [k in keys for k in listed], [True] * len(listed))
        c.eq(date + " not listed", [k in keys for k in not_listed], [False] * len(not_listed))
        if signs is not None:
            c.eq(date + " the Moon's signs", [m["value"] for m in a["moonSigns"]], signs)
        c.eq(date + " flagged = moved by the sweep", sorted(k for k in keys if k.endswith(".signLord")),
             moved(res, a["sky"]))
    c.done()


def test_moon_padas_and_varas():
    """UT-5 moonPadas and UT-5.1 varas (2026-12-13, the IN-sandhi §10 request). Chennai 1980-03-16: Saturday until the
    06:19:15 IST sunrise (00:49:15Z), then Sunday. E15-V22 Tromsø 2026-11-28 (timeanddate.com): Friday until its Vedic
    day ends 1 d after its sunrise (about 10:20Z), then no Vedic day. moonPadas tiles the window, advances by one pada,
    and merged by nakshatra equals moonNakshatras."""
    c = _vec.Checker("E15 UT-5 moonPadas, UT-5.1 varas")
    res, a, s = run(CHENNAI, "1980-03-16", {}, full=False)
    U0, U1 = res["U0"], res["U1"]
    varas = ut.vara_runs(a["detail"]["dayWalk"], U1)
    c.eq("Chennai values", [v["value"] for v in varas], [6, 0])
    c.close("Chennai sunrise (ms)", jd_ms(varas[1]["start"]), iso_ms("1980-03-16T00:49:15.000Z"), 1000)
    c.eq("Chennai tiles", (varas[0]["start"], varas[0]["end"] == varas[1]["start"], varas[-1]["end"]), (U0, True, U1))
    pads = ut.moon_padas(a["sky"], U0, U1)
    c.eq("Chennai padas tile", [pads[0]["start"], pads[-1]["end"]] + [pads[j]["start"] == pads[j - 1]["end"]
                                                                     for j in range(1, len(pads))],
         [U0, U1] + [True] * (len(pads) - 1))
    c.eq("Chennai padas advance", [(pads[j - 1]["value"] + 1) % 108 == pads[j]["value"] for j in range(1, len(pads))],
         [True] * (len(pads) - 1))
    merged = []
    for g in pads:
        if merged and merged[-1]["value"] == g["value"] // 4:
            merged[-1]["end"] = g["end"]
        else:
            merged.append({"value": g["value"] // 4, "start": g["start"], "end": g["end"]})
    c.eq("Chennai padas refine the nakshatras", merged, a["moonNakshatras"])
    v = VEC["E15-V22"]
    res, a, s = run(v["input"]["place"], v["input"]["date"], v["input"]["settings"], full=False)
    varas = ut.vara_runs(a["detail"]["dayWalk"], res["U1"])
    c.eq("Tromsø values", [x["value"] for x in varas], [5, None])
    c.close("Tromsø day end (ms)", jd_ms(varas[1]["start"]), utc_ms_loose(v["expected"]["dayChange"]["utc"]),
            v["tolerance"]["instantSeconds"] * 1000)
    c.done()


def test_sun_upagraha_keys():
    """UT-7.2 `upagrahas.<name>` and `upagrahas.<name>.sign` (ruling W14), the jaimini-misc §9.1 chain from the Sun.
    Hand-worked (pyswisseph, Lahiri): Chennai 1980-03-16, the Sun Pi 1.75 deg -> 2.75 deg: Dhuma (+133 deg 20') Cn
    15.08 deg -> 16.08 deg, every point a degree's move inside one sign: every longitude listed, no sign. Chennai 1980-03-31: the Sun
    crosses Pi 16 deg 40', where Dhuma crosses Le 0 deg and Vyatipata (360 - Dhuma), Parivesha (+180) and Indracapa
    (360 - Parivesha) cross their sign ends with it; Upaketu (Indracapa + 16 deg 40' = Sun - 30 deg, Aq 16.6 deg) does
    not: four sign keys. Chennai 1980-03-14 (the Mina samkranti): Upaketu alone crosses, Cp -> Aq. Each: flagged = moved by a
    97-point sweep."""
    c = _vec.Checker("E15 UT-7.2 Sun-based upagraha keys")
    names = list(ut.UPAGRAHA_NAMES.items())
    for date, want, signs in (("1980-03-16", [], {"dhuma": [3]}),
                              ("1980-03-31", ["dhuma", "vyatipata", "parivesha", "indrachapa"],
                               {"dhuma": [3, 4], "vyatipata": [7, 8], "parivesha": [1, 2], "indrachapa": [9, 10],
                                "upaketu": [10]}),
                              ("1980-03-14", ["upaketu"], {"upaketu": [9, 10]})):
        res, a, _s = run(CHENNAI, date, {}, full=True)
        keys = set(a["indeterminate"])
        sky = a["sky"]
        ts = _day(res, 96)
        held = {name: sorted({ut.sign_idx(ut.upagraha_lon(X, sky.body(t, "Su")["lon"])) for t in ts})
                for X, name in names}
        c.eq(date + ": every longitude listed", [name for _X, name in names if "upagrahas." + name not in keys], [])
        c.eq(date + ": sign keys", [name for _X, name in names if "upagrahas.%s.sign" % name in keys], want)
        c.eq(date + ": sign keys = moved by the sweep", [name for _X, name in names if len(held[name]) > 1], want)
        c.eq(date + ": signs held", {name: held[name] for name in signs}, signs)
    c.done()


STRENGTH_C = ["uchcha", "saptavargaja", "ojayugma", "kendradi", "drekkana", "sthana", "dig", "natonnata", "paksha",
              "tribhaga", "abda", "masa", "vara", "hora", "ayana", "yuddha", "kala", "cheshta", "naisargika", "drik",
              "total", "required"]


def _strength_moved(place, tz_hours, ts, settings):
    """The per-graha strength keys whose value moves over ts: the oracle's own Shadbala at each known time
    (strength.strength; None where strength §B3.0 does not hold)."""
    seen = {}
    for t in ts:
        r = st.strength({"jd_ut": t, "lat": place["lat"], "lon": place["lon"], "tz_offset_hours": tz_hours},
                        settings)["shadbala"]
        for P in ut.SEVEN:
            cp = None if r is None else r[P]
            for comp in STRENGTH_C:
                seen.setdefault("strength.shadbala.%s.%s" % (comp, P), set()).add(None if cp is None else cp[comp])
            for i, V in enumerate(st.SAPTAVARGAS):
                seen.setdefault("strength.shadbala.saptavargaja.%s.%s" % (V, P), set()).add(
                    None if cp is None else cp["saptavarga_scores"][i])
            seen.setdefault("strength.ishtaKashta." + P, set()).add(None if cp is None else (cp["ishta"], cp["kashta"]))
    return sorted(k for k, v in seen.items() if len(v) > 1), seen


def _per_graha_strength(keys):
    return sorted(k for k in keys if k.startswith("strength.") and k.rsplit(".", 1)[1] in ut.SEVEN)


def test_strength_keys():
    """UT-7.2 strength keys (ruling W14): `strength.shadbala.<C>.<P>`, `strength.shadbala.saptavargaja.<V>.<P>`,
    `strength.ishtaKashta.<P>` and their row keys; never naisargika or required while the record exists all day.
    Hand-worked (pyswisseph, Lahiri), Chennai 1980-03-16 (a Sunday; the window opens before Sunday's sunrise, in
    Saturday's Vedic day): vara.Sa and vara.Su; no Yuddha (no two of Ma..Sa within 1 deg), no Abda or Masa (the
    ahargana lords hold all day); Jupiter keeps Leo and its D9 sign parity (ojayugma.Ju not listed); Saturn's seven
    varga scores hold (saptavargaja.Sa not listed); Mercury's Natonnata is 60 and Jupiter's Tribhaga 60 at every
    instant. The Sun's D2 lord is the Moon (Pisces even, first half: Cancer): 12th from him in Aquarius (natural friend
    + tatkalika friend: great friend, 20), then with him in Pisces (friend + enemy: neutral, 10): saptavargaja.D2.Su
    listed. The
    per-graha keys equal the keys a 289-point sweep of the oracle's own Shadbala sees move. sunMoonCheshta raman: the
    Sun's and the Moon's Cesta are 0. Tromso 2026-11-22: the record exists at noon only (polar night after sunset):
    every key is listed, naisargika and required included."""
    c = _vec.Checker("E15 UT-7.2 strength keys")
    res, a, _s = run(CHENNAI, "1980-03-16", {}, full=True)
    keys = set(a["indeterminate"])

    def has(x):
        return ("strength.shadbala." + x) in keys

    c.eq("vara keys", sorted(k for k in keys if k.startswith("strength.shadbala.vara.")),
         ["strength.shadbala.vara.Sa", "strength.shadbala.vara.Su"])
    c.eq("no yuddha, abda, masa, naisargika, required",
         sorted(k for k in keys if k.split(".")[2:3] and k.split(".")[2] in ("yuddha", "abda", "masa", "naisargika",
                                                                              "required")), [])
    c.eq("ojayugma.Ju, saptavargaja.Sa, saptavargaja.D2.Su, natonnata.Me, tribhaga.Ju",
         [has(x) for x in ("ojayugma.Ju", "saptavargaja.Sa", "saptavargaja.D2.Su", "natonnata.Me", "tribhaga.Ju")],
         [False, False, True, False, False])
    c.eq("row keys", [has(r) for r in ("sthana", "dig", "kala", "cheshta", "drik", "total")], [True] * 6)
    c.eq("strength.ishtaKashta", "strength.ishtaKashta" in keys, True)
    moved, seen = _strength_moved(CHENNAI, 5.5, _day(res, 288), {})
    c.eq("the Sun's D2 score 20 then 10", sorted(seen["strength.shadbala.saptavargaja.D2.Su"]), [10.0, 20.0])
    c.eq("1980-03-16: per-graha keys = moved by the 289-point sweep", _per_graha_strength(keys), moved)
    c.eq("1980-03-16: each per-graha key's row key listed",
         sorted(k for k in _per_graha_strength(keys) if k.rsplit(".", 1)[0] not in keys), [])
    # the raman exception (the oracle's key rule reads the default strength settings; the engine's reads the chart's):
    # the value it rests on
    _m, seen = _strength_moved(CHENNAI, 5.5, _day(res, 24), {"strength.shadbala.sunMoonCheshta": "raman"})
    c.eq("raman: the Sun's and the Moon's Cesta 0 all day",
         (seen["strength.shadbala.cheshta.Su"], seen["strength.shadbala.cheshta.Mo"]), ({0.0}, {0.0}))
    res, a, _s = run(TROMSO, "2026-11-22", {}, full=True)
    keys = set(a["indeterminate"])
    c.eq("Tromso 2026-11-22: naisargika, required, saptavargaja.D1 of every graha listed",
         [P for P in ut.SEVEN for x in ("naisargika", "required", "saptavargaja.D1")
          if "strength.shadbala.%s.%s" % (x, P) not in keys], [])
    _m, seen = _strength_moved(TROMSO, 1.0, _day(res, 48), {})
    c.eq("Tromso 2026-11-22: the sweep sees the record and its absence", seen["strength.shadbala.total.Su"] >= {None}
         and len(seen["strength.shadbala.total.Su"]) > 1, True)
    c.done()


NEW_YORK = {"lat": 40.7128, "lon": -74.006, "elevation": 10.0, "tz": "America/New_York"}
NEW_DELHI = {"lat": 28.6139, "lon": 77.209, "elevation": 216.0, "tz": "Asia/Kolkata"}
SYDNEY = {"lat": -33.8688, "lon": 151.2093, "elevation": 58.0, "tz": "Australia/Sydney"}
LONDON = {"lat": 51.5074, "lon": -0.1278, "elevation": 11.0, "tz": "Europe/London"}


def test_yuddha_separation_range():
    """UT-7.2 test (d) (Wave 2A residue, ruling W14): a pair's separation |wrap180(la - lb)| is read at the samples and
    at the bisected turns of its relative speed, so a pair whose relative speed turns far outside the orb is no pair
    of the test, and a pair that meets inside the orb under a latitude rule keeps its outcome. Hand-worked (pyswisseph,
    Lahiri): New York 1998-08-28, Mars-Mercury turn at 14:47 EDT 12.38 deg apart (12.41 and 12.39 at the ends), and
    Mercury-Venus draw apart from 0.97 deg (1.58 at U1): Me and Ve listed, Ma not. New Delhi 1973-04-05: Mars-Mercury
    turn 41.71 deg apart; Mars-Jupiter close from 1.21 to 0.65 deg: Ma and Ju listed, Me not. New York 1953-05-10:
    Jupiter-Venus turn at 44.56 deg, the greatest separation: no yuddha key. New York 1971-05-22: Mercury-Venus turn
    at 0.927 deg (0.934 and 0.931 at the ends), Venus north by 1.58 deg or more: no dignity.yuddha, the two Yuddha
    bala keys. New York 2020-12-21: Jupiter and Saturn meet (0.062 and 0.050 deg at the ends), Saturn north by 0.1018
    deg: no dignity.yuddha, the two Yuddha bala keys. Each: a minute sweep of the outcome (dignity.graha_yuddha) and
    of the separations agrees."""
    import avastha as av
    import dignity as dg
    c = _vec.Checker("E15 UT-7.2 yuddha separation range")
    star = ["Ma", "Me", "Ju", "Ve", "Sa"]

    def sweep(res, a, s):
        """Per pair: the least and greatest separation and the outcomes over 1441 minutes."""
        sky, U0, U1 = a["sky"], res["U0"], res["U1"]
        cs, gs = ut.combustion_part(s), ut.graha_part(s)
        sep, outcome, lat_gap = {}, {}, {}
        for j in range(1441):
            t = U0 + j * (U1 - U0) / 1440 if j < 1440 else U1 - 1e-9
            b = {P: sky.body(t, P) for P in ut.PLANET_IDS}
            flags = av.combustion({P: b[P]["lon"] for P in ut.PLANET_IDS}, {P: b[P]["retro"] for P in ut.SEVEN}, cs)
            for i, pa in enumerate(star):
                for pb in star[i + 1:]:
                    sep.setdefault((pa, pb), []).append(abs(ut.wrap180(b[pa]["lon"] - b[pb]["lon"])))
                    lat_gap.setdefault((pa, pb), []).append(b[pb]["lat"] - b[pa]["lat"])
            body = {P: {"lon": b[P]["lon"], "lat": b[P]["lat"], "mag": None, "combust": bool(flags[P])} for P in star}
            wars, excl = dg.graha_yuddha(body, gs)
            for w in wars:
                outcome.setdefault((w["a"], w["b"]), set()).add(("war", w["winner"], w["rule"]))
            for e in excl:
                outcome.setdefault((e["a"], e["b"]), set()).add(("excluded", e["reason"]))
        return sep, outcome, lat_gap

    def yk(keys):
        return (sorted(k.split(".")[2] for k in keys if k.startswith("dignity.yuddha.")),
                sorted(k.split(".")[3] for k in keys if k.startswith("strength.shadbala.yuddha.")))

    for place, date, want_d, want_s in ((NEW_YORK, "1998-08-28", ["Me", "Ve"], ["Me", "Ve"]),
                                        (NEW_DELHI, "1973-04-05", ["Ju", "Ma"], ["Ju", "Ma"]),
                                        (NEW_YORK, "1953-05-10", [], []),
                                        (NEW_YORK, "1971-05-22", [], ["Me", "Ve"]),
                                        (NEW_YORK, "2020-12-21", [], ["Ju", "Sa"])):
        res, a, s = run(place, date, {}, full=True)
        keys = set(a["indeterminate"])
        c.eq(date + ": dignity.yuddha and strength.shadbala.yuddha grahas", yk(keys), (want_d, want_s))
        c.eq(date + ": the dump families carry the same", yk(a["conditional"]), (want_d, want_s))
        sep, outcome, lat_gap = sweep(res, a, s)
        near = sorted({P for pr, v in sep.items() if min(v) < 1.0 for P in pr})
        c.eq(date + ": the grahas within the orb at some minute are the Yuddha bala keys", near, want_s)
        moved = sorted({P for pr, v in outcome.items() if len(v) > 1 for P in pr})
        c.eq(date + ": no outcome moves at the minute sweep unflagged", sorted(set(moved) - set(want_d)), [])
        if date == "1998-08-28":
            ms = sep[("Ma", "Me")]
            c.eq(date + ": Ma-Me 12.41, 12.39 at the ends, least 12.38 (two decimals)",
                 [round(ms[0], 2), round(ms[-1], 2), round(min(ms), 2)], [12.41, 12.39, 12.38])
            c.eq(date + ": Me-Ve 0.97 then 1.58", [round(sep[("Me", "Ve")][0], 2), round(sep[("Me", "Ve")][-1], 2)],
                 [0.97, 1.58])
        elif date == "1973-04-05":
            c.eq(date + ": Ma-Me least 41.71", round(min(sep[("Ma", "Me")]), 2), 41.71)
            c.eq(date + ": Ma-Ju 1.21 then 0.65", [round(sep[("Ma", "Ju")][0], 2), round(sep[("Ma", "Ju")][-1], 2)],
                 [1.21, 0.65])
        elif date == "1953-05-10":
            js = sep[("Ju", "Ve")]
            c.eq(date + ": Ju-Ve 44.55 at the ends, greatest 44.56", [round(js[0], 2), round(js[-1], 2),
                                                                      round(max(js), 2)], [44.55, 44.55, 44.56])
        elif date == "1971-05-22":
            ms = sep[("Me", "Ve")]
            c.eq(date + ": Me-Ve 0.934, 0.931, least 0.927", [round(ms[0], 3), round(ms[-1], 3), round(min(ms), 3)],
                 [0.934, 0.931, 0.927])
            c.eq(date + ": the least inside the day", 0 < ms.index(min(ms)) < 1440, True)
            c.eq(date + ": Venus north by 1.58 deg or more", min(lat_gap[("Me", "Ve")]) >= 1.58, True)
            c.eq(date + ": one outcome, Venus by northernLatitude", outcome[("Me", "Ve")],
                 {("war", "Ve", "northernLatitude")})
        else:
            c.eq(date + ": Ju-Sa 0.062 then 0.050", [round(sep[("Ju", "Sa")][0], 3), round(sep[("Ju", "Sa")][-1], 3)],
                 [0.062, 0.05])
            c.eq(date + ": Saturn north by more than 0.1 deg", min(lat_gap[("Ju", "Sa")]) > 0.1, True)
            c.eq(date + ": one outcome, Saturn by northernLatitude", outcome[("Ju", "Sa")],
                 {("war", "Sa", "northernLatitude")})
    c.done()


def test_varga_dignity_time_order():
    """UT-7.2 `vargas.<K>.<P>.dignity` and `strength.shadbala.saptavargaja.<V>.<P>` in time order (Wave 2A residue,
    ruling W14): the lord's D1 sign is read on the piece of the window where P's varga cell lies, not combined with
    every cell. Hand-worked (pyswisseph, Lahiri): Sydney 1966-08-16, Venus (Cn 6.67 -> 7.89 deg) leaves the D16 and
    D27 Cancer for Leo at 16:15:49 and 21:43:55 AEST; Cancer's lord, the Moon, is in Cancer with her until 22:09:17,
    Leo's lord, the Sun, in Cancer all day (the 1st from her and natural enemies: great enemy in every piece, while
    the Moon in Leo under her D16 Cancer never holds): no vargas.D16/D27.Ve.dignity. New York 2033-12-11 (EST): Venus
    (Sc 19.38 -> 20.64 deg) enters the D12 and D27 Cancer at 11:45:32 and the D16 Cancer at 23:40:48; the Moon is
    in Leo from 04:31:52, Mercury in Scorpio with her all day: neutral in every piece, no vargas.D12/D16/D27.Ve.dignity
    and no saptavargaja.D12.Ve. London 2038-11-23: Mars (Li 29.59 -> Sc 0.29 deg) keeps D2 Cancer; the Moon is 12th,
    then 11th and 12th from him (Libra; Scorpio from 14:06:53 GMT; the Moon Libra from 22:25:19): great friend 20 on
    every piece, no saptavargaja.D2.Ma. Chennai 1980-03-25: vargas.D1.Mo.dignity listed (test_varga_dignity_key).
    Each date: the flagged .dignity and saptavargaja keys equal those a 289-point sweep sees move."""
    c = _vec.Checker("E15 UT-7.2 varga dignity in time order")
    for place, date, tz, absent, s_absent in (
            (SYDNEY, "1966-08-16", 10.0, ["vargas.D16.Ve.dignity", "vargas.D27.Ve.dignity"], []),
            (NEW_YORK, "2033-12-11", -5.0, ["vargas.D12.Ve.dignity", "vargas.D16.Ve.dignity", "vargas.D27.Ve.dignity"],
             ["strength.shadbala.saptavargaja.D12.Ve"]),
            (LONDON, "2038-11-23", 0.0, [], ["strength.shadbala.saptavargaja.D2.Ma"])):
        res, a, s = run(place, date, {}, full=True)
        keys = set(a["indeterminate"])
        sky = a["sky"]
        c.eq(date + ": not listed", [k for k in absent + s_absent if k in keys], [])
        ts = _day(res, 288)
        facts = _w14_varga_facts(sky, s)
        moved = [k for k in _moved(ts, facts) if k.endswith(".dignity")]
        c.eq(date + ": .dignity flagged = moved by the 289-point sweep", _w14_keys(keys, "dignity"), moved)
        smoved, seen = _strength_moved(place, tz, ts, {})
        c.eq(date + ": saptavargaja flagged = moved by the 289-point sweep",
             sorted(k for k in _per_graha_strength(keys) if ".saptavargaja.D" in k),
             [k for k in smoved if ".saptavargaja.D" in k])
        if date == "1966-08-16":
            c.eq(date + ": Venus D16 and D27 Cancer then Leo",
                 [sorted({vg.varga_sign(sky.body(t, "Ve")["lon"], K) for t in ts}) for K in ("D16", "D27")],
                 [[3, 4], [3, 4]])
            c.eq(date + ": the labels great enemy all day", {facts(t)["vargas.D16.Ve.dignity"] for t in ts}
                 | {facts(t)["vargas.D27.Ve.dignity"] for t in ts}, {"greatEnemy"})
        elif date == "2033-12-11":
            c.eq(date + ": Venus D12, D16, D27 Gemini then Cancer",
                 [sorted({vg.varga_sign(sky.body(t, "Ve")["lon"], K) for t in ts}) for K in ("D12", "D16", "D27")],
                 [[2, 3]] * 3)
            c.eq(date + ": the labels neutral all day",
                 set().union(*({facts(t)["vargas.%s.Ve.dignity" % K] for t in ts} for K in ("D12", "D16", "D27"))),
                 {"neutral"})
            c.eq(date + ": the D12 score 10 all day", seen["strength.shadbala.saptavargaja.D12.Ve"], {10.0})
        else:
            c.eq(date + ": Mars Li then Sc, D2 Cancer all day",
                 (sorted({ut.sign_idx(sky.body(t, "Ma")["lon"]) for t in ts}),
                  {vg.varga_sign(sky.body(t, "Ma")["lon"], "D2") for t in ts}), ([6, 7], {3}))
            c.eq(date + ": the D2 score 20 all day", seen["strength.shadbala.saptavargaja.D2.Ma"], {20.0})
    c.done()


def test_time_upagraha_keys():
    """UT-7.2 the six time-based upagrahas (Wave 2A residue, ruling W14): `upagrahas.<u>`, `vargas.<K>.<X>.sign` and
    `vargas.<K>.<X>.sameAsD1` are decided over the records of the day or night portions the window touches.
    Hand-worked (pyswisseph, Lahiri, jaimini-misc §9.2-§9.3 default points), Chennai 1980-03-16: Saturday night
    (sunset 1980-03-15 18:15:57 IST; parts from Mercury), Sunday day (06:19:15-18:16:02; from the Sun), Sunday night
    (from Jupiter). Gulika (start of Saturn's part) Sc 6.72, Cn 19.16, Li 16.63 deg: D2 Cancer, Leo, Cancer, never its
    D1 sign: vargas.D2.Gk.sameAsD1 not listed, vargas.D2.Gk.sign listed. Kala (middle of the Sun's part) Sg 7.57,
    Pi 15.61, Sc 17.83 deg: D2 Leo every time, vargas.D2.Kl.sign not listed. The Lagna's keys always. Every key of
    the six equals what a 289-point known-time sweep (jaimini.vedic_day_at and time_upagrahas_full) sees move."""
    import jaimini as jm
    c = _vec.Checker("E15 UT-7.2 time-based upagraha keys")
    res, a, s = run(CHENNAI, "1980-03-16", {}, full=True)
    keys = set(a["indeterminate"])
    c.eq("vargas.D2.Gk.sameAsD1, vargas.D2.Kl.sign not listed; vargas.D2.Gk.sign listed",
         ["vargas.D2.Gk.sameAsD1" in keys, "vargas.D2.Kl.sign" in keys, "vargas.D2.Gk.sign" in keys],
         [False, False, True])
    c.eq("the Lagna's sign and sameAsD1 keys always", [K for K in vg.DUMP_VARGAS if K != "D1" and not (
        "vargas.%s.As.sign" % K in keys and "vargas.%s.As.sameAsD1" % K in keys)], [])
    opts = astro.sun_opts(ut.sky_part(s), CHENNAI["elevation"])
    shift = ut.date_line_shift_minutes(330.0, CHENNAI["lon"])
    astro.set_sid_mode(*a["sky"]._sid)

    def facts(t):
        day = jm.vedic_day_at(t, CHENNAI["lat"], CHENNAI["lon"], opts, shift)
        tu, _w = jm.time_upagrahas_full(t, CHENNAI["lat"], CHENNAI["lon"], day, jm.DEFAULTS)
        out = {}
        for u, X in ut.TIME_UPAGRAHA_IDS.items():
            r = tu[u]
            out["upagrahas." + u] = None if r is None else (round(r["lon"], 9), r["portion"], r["night"])
            for K in vg.DUMP_VARGAS:
                if K != "D1":
                    out["vargas.%s.%s.sign" % (K, X)] = None if r is None else vg.varga_sign(r["lon"], K)
                    out["vargas.%s.%s.sameAsD1" % (K, X)] = None if r is None else \
                        vg.varga_sign(r["lon"], K) == ut.sign_idx(r["lon"])
        return out
    ts = _day(res, 288)
    gk = sorted({round(facts(t)["upagrahas.gulika"][0], 2) for t in ts})
    c.eq("Gulika Sc 6.72, Cn 19.16, Li 16.63", gk, [109.16, 196.63, 216.72])
    kl = sorted({round(facts(t)["upagrahas.kaala"][0], 2) for t in ts})
    c.eq("Kala Sg 7.57, Pi 15.61, Sc 17.83", kl, [227.83, 247.57, 345.61])
    moved = _moved(ts, facts)
    six = sorted(k for k in keys if k.startswith("upagrahas.") and k.split(".")[1] in ut.TIME_UPAGRAHA_IDS
                 or k.startswith("vargas.D") and k.split(".")[2] in ut.TIME_UPAGRAHA_IDS.values()
                 and k.endswith((".sign", ".sameAsD1")))
    c.eq("flagged = moved by the 289-point sweep", six, moved)
    c.done()


def test_lat_range():
    """UT-8 `latLo`, `latHi` (ruling W14): the latitude range over the window (UT-7.1(a) samples and each turn,
    bisected as a station is). Hand-worked (pyswisseph, Lahiri, Chennai): 1980-03-16 the Sun -0.1872" … -0.0518" and
    the Moon -8555.6" … -3835.9" (moving south all day, from -3835.9"); the nodes 0. 1980-04-04: the Moon turns at about 18:29 IST,
    +5 deg 07' 56.1" north of both ends; 1980-04-17: Mercury turns at about 08:49 IST, -2 deg 37' 35.9" south of both.
    Five dates: every latitude of a 97-point sweep lies in the range."""
    c = _vec.Checker("E15 UT-8 latitude range")
    res, a, _s = run(CHENNAI, "1980-03-16", {}, full=True)
    lr = a["detail"]["latRange"]
    c.close("1980-03-16 Su latLo (arcsec)", lr["Su"][0] * 3600, -0.1872, 5e-5)
    c.close("1980-03-16 Su latHi (arcsec)", lr["Su"][1] * 3600, -0.0518, 5e-5)
    c.close("1980-03-16 Mo latLo (arcsec)", lr["Mo"][0] * 3600, -8555.6, 0.05)
    c.close("1980-03-16 Mo latHi (arcsec)", lr["Mo"][1] * 3600, -3835.9, 0.05)
    c.eq("1980-03-16 nodes", [lr["Ra"], lr["Ke"]], [(0.0, 0.0), (0.0, 0.0)])
    for date, P, lo, hi in (("1980-04-04", "Mo", 18224.6, 18476.1), ("1980-04-17", "Me", -9455.9, -9449.6)):
        res, a, _s = run(CHENNAI, date, {}, full=True)
        r = a["detail"]["latRange"][P]
        c.eq("%s %s range (0.1 arcsec)" % (date, P), [round(r[0] * 36000) / 10, round(r[1] * 36000) / 10], [lo, hi])
        lats = [a["sky"].body(t, P)["lat"] * 3600 for t in _day(res, 288)]
        ends = [lats[0], lats[-1]]
        if P == "Mo":
            c.eq(date + ": the turn north of both ends by > 20 arcsec", r[1] * 3600 - max(ends) > 20, True)
            c.close(date + ": the sweep's maximum reaches it", max(lats), r[1] * 3600, 0.05)
        else:
            c.eq(date + ": the turn south of both ends by > 2 arcsec", min(ends) - r[0] * 3600 > 2, True)
            c.close(date + ": the sweep's minimum reaches it", min(lats), r[0] * 3600, 0.05)
    for date in ("1980-03-14", "1980-03-15", "1980-03-16", "1980-03-25", "1980-03-31"):
        res, a, _s = run(CHENNAI, date, {}, full=True)
        lr = a["detail"]["latRange"]
        out = [(P, j) for P in ut.PLANET_IDS for j, t in enumerate(_day(res, 96))
               if not lr[P][0] - 1e-12 <= a["sky"].body(t, P)["lat"] <= lr[P][1] + 1e-12]
        c.eq(date + ": every swept latitude in [latLo, latHi]", out, [])
    c.done()
