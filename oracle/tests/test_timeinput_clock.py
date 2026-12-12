"""Which zone charts carry the birthplace clock (astro-core §4.4 LM-10 "Which charts", SCOPE ruling 13, 2026-12-08):
the E4b-R13 vectors of test/fixtures/external/E4b.json, rebuilt by the independent presence twin
oracle/py/timeinput_clock.py from each vector's frozen zdump -v lines, its GeoNames coordinates and the look-back bound L
the twin derives from oracle/py/dashas.py's tables.

Run with pytest:
    python -I -m pytest oracle/tests/test_timeinput_clock.py

The expected values were worked by hand (Python datetime and Fraction, the vectors' "how"); the twin was written from
the spec text, not from the TypeScript. Where zdump is installed, the frozen lines are compared with this machine's.
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import calendar
import datetime
import json
import os
import subprocess
from fractions import Fraction

import _vec
import timeinput_clock as tc

FIXTURE = os.path.join(_vec.ROOT, "test", "fixtures", "external", "E4b.json")
with open(FIXTURE, encoding="utf-8") as _f:
    VECTORS = [v for v in json.load(_f)["vectors"] if v["kind"] == "birthplaceClock"]


def _wall_ms(text):
    """A wall time "YYYY-MM-DDTHH:MM:SS" as ms, as if UTC."""
    d = datetime.datetime.fromisoformat(text)
    return calendar.timegm(d.timetuple()) * 1000


def _iso(ms):
    if ms is None:
        return None
    s, r = divmod(ms, 1000)
    return datetime.datetime.fromtimestamp(s, datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.") + "%03dZ" % r


def _one(readings, what):
    if len(readings) != 1:
        raise ValueError("%s: %d readings on the listing" % (what, len(readings)))
    return readings[0]


def _listing(v):
    (lines,) = v["published"].values()
    zone, listing = tc.parse_zdump(lines)
    return zone, listing, lines


def test_look_back_bound():
    """dashas §1.4: L = 21 daśā years (Aṣṭottarī's Venus, BPHS 46.17-20; Vimśottarī's largest is Venus 20, BPHS 46.15;
    Yoginī's Saṅkaṭā 8) of 400 days (dashas §0.3 `customYearDays` at most 400): 8400 days, worked by hand."""
    c = _vec.Checker("ruling 13 look-back bound L")
    c.eq("the largest mahādaśā (years)", tc.look_back_years(), 21)
    c.eq("L (days)", tc.look_back_days(), 8400)
    c.eq("Vimśottarī's largest", max(tc.dashas.VIM_YEARS.values()), 20)
    c.eq("Yoginī's largest", max(tc.dashas.YOG_YEARS.values()), 8)
    c.eq("Aṣṭottarī's largest", max(tc.dashas.ASH_YEARS.values()), 21)
    c.done()


def test_e4b_r13_vectors():
    """Each E4b-R13 vector: the birth's instant and offset, and the list (or its absence), from the twin."""
    c = _vec.Checker("E4b-R13 birthplace clock")
    c.eq("the fixture's ruling-13 vectors", [v["id"] for v in VECTORS], ["E4b-R13-%02d" % n for n in range(1, 7)])
    for v in VECTORS:
        vid, i, e = v["id"], v["input"], v["expected"]
        zone, listing, _lines = _listing(v)
        p = i["place"]
        c.eq(vid + " listing zone", zone, p["tz"])
        policy = (i.get("settings") or {}).get("core.time.lmtPolicy", "birthplaceLongitude")
        wall = _wall_ms(i["dateTime"])
        reported = ()
        if i.get("timeKnown") is False:
            # unknown-time UT-3, UT-4 (anchor localNoon): the window is the civil date's 00:00 to the next 00:00 on the
            # clock, the working moment its 12:00 (the vector's stored time is ignored, UT-1)
            day0 = wall - wall % tc.MS_PER_DAY
            u0 = _one(tc.wall_to_utc_ms(listing, day0), vid + " U0")
            u1 = _one(tc.wall_to_utc_ms(listing, day0 + tc.MS_PER_DAY), vid + " U1")
            wall = day0 + tc.MS_PER_DAY // 2
            reported = (u0, u1)
        birth = _one(tc.wall_to_utc_ms(listing, wall), vid + " birth")
        c.eq(vid + " utcIso", _iso(birth), e["utcIso"])
        c.eq(vid + " offsetMinutes", Fraction(wall - birth, 60000), Fraction(repr(e["offsetMinutes"])))
        end = tc.lmt_end_ms(listing)
        c.eq(vid + " lmtEra", end is None or birth < end, e["lmtEra"])
        got = tc.birthplace_clock(zone, listing, p["lon"], policy, birth, reported)
        want = e["birthplaceClock"]
        if want is None:
            c.eq(vid + " birthplaceClock", got, None)
            continue
        c.eq(vid + " segments", None if got is None else len(got), len(want["segments"]))
        for n, (g, w) in enumerate(zip(got or [], want["segments"])):
            at = "%s segment %d" % (vid, n)
            c.eq(at + " fromUtc", _iso(g["fromUtcMs"]), w["fromUtc"])
            c.eq(at + " kind", g["kind"], w["kind"])
            if w["kind"] == "zone":
                c.eq(at + " zone", g["zone"], w["zone"])
            else:
                c.eq(at + " offsetMinutes", g["offsetMinutes"], Fraction(repr(w["offsetMinutes"])))
    c.done()


def test_twin_boundary_and_policy():
    """The twin's own edges, worked by hand on E4b-R13-01's listing (Asia/Shanghai, LMT end E = 1900-12-31T15:54:17Z):
    a birth at E + L - 1 ms carries the list, one at E + L none; under zoneLmt none; a birth in the LMT era carries the
    list whatever L (the first case); and the span's reported instants count (a window start in the LMT era)."""
    c = _vec.Checker("ruling 13 presence twin edges")
    v = next(x for x in VECTORS if x["id"] == "E4b-R13-01")
    zone, listing, _lines = _listing(v)
    lon = v["input"]["place"]["lon"]
    E = calendar.timegm((1900, 12, 31, 15, 54, 17, 0, 0, 0)) * 1000
    L = 8400 * tc.MS_PER_DAY
    c.eq("E", tc.lmt_end_ms(listing), E)
    has = tc.birthplace_clock(zone, listing, lon, "birthplaceLongitude", E + L - 1)
    c.eq("E + L - 1 ms", None if has is None else [s["kind"] for s in has], ["fixed", "zone"])
    c.eq("E + L", tc.birthplace_clock(zone, listing, lon, "birthplaceLongitude", E + L), None)
    c.eq("E + L - 1 ms under zoneLmt", tc.birthplace_clock(zone, listing, lon, "zoneLmt", E + L - 1), None)
    c.eq("a birth in the LMT era", tc.birthplace_clock(zone, listing, lon, "birthplaceLongitude", E - 1) is not None, True)
    c.eq("a reported instant before E", tc.birthplace_clock(zone, listing, lon, "birthplaceLongitude", E + 2 * L, (E - 1,))
         is not None, True)
    c.eq("the model's offset 4λ", tc.model(zone, listing, lon, "birthplaceLongitude")[0]["offsetMinutes"],
         Fraction("465.58892"))
    c.done()


def test_frozen_zdump_is_this_machines():
    """The frozen zdump -v lines of each vector are lines of this machine's zdump -v output."""
    c = _vec.Checker("E4b-R13 zdump input")
    seen = set()
    for v in VECTORS:
        ((label, lines),) = v["published"].items()
        if label in seen:
            continue
        seen.add(label)
        zone = lines[0].split()[0]
        years = label.split(" -c ")[1].split()[0]
        try:
            r = subprocess.run(["zdump", "-v", "-c", years, zone], capture_output=True, text=True, check=True)
        except (OSError, subprocess.CalledProcessError):
            print("zdump is not installed: the frozen lines are not compared")
            break
        live = set(r.stdout.splitlines())
        c.eq(label, [ln for ln in lines if ln not in live], [])
    c.done()
