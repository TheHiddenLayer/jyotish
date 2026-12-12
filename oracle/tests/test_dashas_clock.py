"""Calendar years on a birthplace clock for the dasha oracle (oracle/py/dashas.py).

docs/spec/dashas.md §1.2.2 "Calendar zone Z" (the birthplace clock, SCOPE rulings 9 and 11, 2026-12-08) and display
§9.6.0 (a clock's segment at an instant).  Expected values come from test/fixtures/external/E14.json (E14-CY-12,
worked by hand from zdump -v) and from zdump facts quoted here, never from the TypeScript code.  zoneinfo (system
tzdata) only supplies the zone segments' offset histories as case inputs and gives an independent reading of the
anniversary wall time.

    python -I -m pytest oracle/tests/test_dashas_clock.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import json
import os
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import _vec
import dasha_format as F
import dashas as d
from _vec import Checker

FIXTURE = os.path.join(_vec.ROOT, "test", "fixtures", "external", "E14.json")
with open(FIXTURE, encoding="utf-8") as _f:
    VEC = {v["id"]: v for v in json.load(_f)["vectors"]}

EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
MS = 86400000


def ms_of_iso(text):
    return int((datetime.strptime(text, "%Y-%m-%dT%H:%M:%S.%fZ").replace(tzinfo=timezone.utc) - EPOCH)
               / timedelta(milliseconds=1))


def iso_of_ms(ms):
    t = EPOCH + timedelta(milliseconds=ms)
    return t.strftime("%Y-%m-%dT%H:%M:%S.") + "%03dZ" % (t.microsecond // 1000)


def jd_of_ms(ms):
    return ms / MS + 2440587.5


def zi_off(zone):
    z = ZoneInfo(zone)
    return lambda u: int((EPOCH + timedelta(milliseconds=u)).astimezone(z).utcoffset() / timedelta(milliseconds=1))


def zi_history(zone, y_from, y_to):
    """The zone's offset history between two years (initialOffsetMs, transitions), by bisection on zoneinfo."""
    off = zi_off(zone)
    u = int((datetime(y_from, 1, 1, tzinfo=timezone.utc) - EPOCH) / timedelta(milliseconds=1))
    end = int((datetime(y_to, 1, 1, tzinfo=timezone.utc) - EPOCH) / timedelta(milliseconds=1))
    o_init = cur = off(u)
    trans = []
    step = 3 * 3600000
    while u < end:
        nxt = u + step
        if off(nxt) != cur:
            lo, hi = u, nxt
            while hi - lo > 1:
                mid = (lo + hi) // 2
                if off(mid) == cur:
                    lo = mid
                else:
                    hi = mid
            cur = off(hi)
            trans.append([hi, cur])
        u = nxt
    return {"initialOffsetMs": o_init, "transitions": trans}


def with_histories(segments):
    """The oracle's clock form: each zone segment carries its zone's history (the oracle never looks a zone up)."""
    out = []
    for s in segments:
        if s["kind"] == "zone":
            out.append(dict(s, **zi_history(s["zone"], 1900, 1960)))
        else:
            out.append(dict(s))
    return out


def wall_hms(ms, segments):
    """HH:MM:SS of the UTC ms on the clock: its last segment whose start is None or <= ms (display §9.6.0), a zone
    segment read with zoneinfo, a fixed one with round(60000 x offset)."""
    seg = None
    for s in segments:
        if s["fromUtcMs"] is None or s["fromUtcMs"] <= ms:
            seg = s
    off = zi_off(seg["zone"])(ms) if seg["kind"] == "zone" else round(60000 * seg["offsetMinutes"])
    return (EPOCH + timedelta(milliseconds=ms + off)).strftime("%H:%M:%S")


def test_cy_12_clock_anniversaries():
    """E14-CY-12: each anniversary is the entered wall time on the clock in force on that date."""
    ck = Checker("E14-CY-12 calendar years on a birthplace clock")
    v = VEC["E14-CY-12"]
    clocks = v["input"]["clocks"]
    for c in v["input"]["cases"]:
        segs = clocks[c["clock"]]
        u0 = ms_of_iso(c["birthUtc"])
        dt = c["input"]["dateTime"]
        wall = "%02d:%02d:%02d" % (dt["hour"], dt["minute"], dt["second"])
        ck.eq("%s: premise, the birth reads the entered time" % c["label"], wall_hms(u0, segs), wall)
        zone = {"kind": "clock", "segments": with_histories(segs), "birthUtcMs": u0}
        m = d.CalendarYears(jd_of_ms(u0), zone)
        got = [iso_of_ms(F.instant_ms(m.A(n))) for n in c["yearOffsets"]]
        ck.eq("%s: anniversaries" % c["label"], got, c["instantsUtc"])
        ck.eq("%s: wall time kept" % c["label"], sorted(set(wall_hms(F.instant_ms(m.A(n)), segs)
                                                           for n in c["yearOffsets"])), [wall])
        fixed = d.CalendarYears(jd_of_ms(u0), {"kind": "fixed", "offsetMinutes": c["birthOffsetMinutes"],
                                               "birthUtcMs": u0})
        ck.eq("%s: the birth's fixed offset" % c["label"],
              [iso_of_ms(F.instant_ms(fixed.A(n))) for n in c["yearOffsets"]], c["fixedOffsetUtc"])
    ck.eq("expected list", [c["instantsUtc"] for c in v["input"]["cases"]], v["expected"]["instantsUtc"])
    ck.done()


def test_clock_pinned_birth_segment():
    """§1.2.2 Z: a pinned birth (Belfast 1900-06-01 12:00 saved at +0:00, SCOPE ruling 11) keeps its offset at the birth
    (a fixed segment over the second on either side); the anniversaries follow the clock: zdump -v Europe/Dublin `DMT
    gmtoff=-1521` to 1916-05-21T02:25:21Z, `IST gmtoff=2079` to 1916-10-01T02:25:21Z, then Europe/London (`BST
    gmtoff=3600` 1920-03-28T02:00Z to 1920-10-25T02:00Z)."""
    ck = Checker("calendar years: a pinned birth on a birthplace clock")
    u0 = ms_of_iso("1900-06-01T12:00:00.000Z")
    dmt = -1521 / 60
    segs = [
        {"fromUtcMs": None, "kind": "fixed", "offsetMinutes": dmt},
        {"fromUtcMs": u0 - 1000, "kind": "fixed", "offsetMinutes": 0},
        {"fromUtcMs": u0 + 1000, "kind": "fixed", "offsetMinutes": dmt},
        {"fromUtcMs": ms_of_iso("1916-05-21T02:25:21.000Z"), "kind": "fixed", "offsetMinutes": 2079 / 60},
        {"fromUtcMs": ms_of_iso("1916-10-01T02:25:21.000Z"), "kind": "zone", "zone": "Europe/London"},
    ]
    m = d.CalendarYears(jd_of_ms(u0), {"kind": "clock", "segments": with_histories(segs), "birthUtcMs": u0})
    ck.eq("A(0) is the birth", iso_of_ms(F.instant_ms(m.A(0))), "1900-06-01T12:00:00.000Z")
    ck.eq("anniversaries", [iso_of_ms(F.instant_ms(m.A(n))) for n in (1, 10, 16, 20)],
          ["1901-06-01T12:25:21.000Z", "1910-06-01T12:25:21.000Z", "1916-06-01T11:25:21.000Z",
           "1920-06-01T11:00:00.000Z"])
    ck.done()


def test_chart_calendar_zone_clock():
    """§1.2.2 Z: a zone-mode chart whose time carries birthplaceClock gets the clock (before the drift rule); fixedOffset
    and LMT mode keep their fixed offset; a clock with no resolved offset is not a zone."""
    ck = Checker("chart_calendar_zone with a birthplace clock")
    v = VEC["E14-CY-12"]
    c = v["input"]["cases"][1]
    segs = v["input"]["clocks"][c["clock"]]
    inp = c["input"]
    tm = {"offsetMinutes": c["birthOffsetMinutes"], "offsetSource": "territoryLegal", "utcIso": c["birthUtc"],
          "birthplaceClock": segs}
    z = d.chart_calendar_zone(inp, tm)
    ck.eq("clock", (z["kind"], z["segments"], z["birthUtcMs"]), ("clock", segs, ms_of_iso(c["birthUtc"])))
    ck.eq("clock under a drifted pin", d.chart_calendar_zone(inp, dict(tm, unpinned={"drift": True}))["kind"], "clock")
    for mode in ("fixedOffset", "lmt"):
        ck.eq("%s keeps one clock" % mode, d.chart_calendar_zone(dict(inp, timeMode=mode), tm)["kind"], "fixed")
    ck.eq("ishtakala on the clock", d.chart_calendar_zone(dict(inp, timeMode="ishtakala"), tm)["kind"], "clock")
    ck.eq("no clock: fixed", d.chart_calendar_zone(inp, {k: tm[k] for k in ("offsetMinutes", "offsetSource",
                                                                              "utcIso")})["kind"], "fixed")
    # SCOPE ruling 13: an iṣṭakāla whose offset came from the zone's rules is a zone chart (dashas §1.2.2 Z); one on
    # the birthplace's mean time keeps its fixed offset. utcIso 1990-06-15T03:00:00.250Z = 645418800250 ms.
    ist = dict(inp, timeMode="ishtakala", place=dict(inp["place"], tz="Asia/Kolkata"))
    for src in ("iana", "iana-choice", "iana-zoneLmt"):
        ck.eq("ishtakala on %s: the zone" % src,
              d.chart_calendar_zone(ist, {"offsetMinutes": 330, "offsetSource": src, "utcIso": "1990-06-15T03:00:00.250Z"}),
              {"kind": "iana", "zone": "Asia/Kolkata", "birthUtcMs": 645418800250})
    ck.eq("ishtakala on birthplaceLmt: fixed",
          d.chart_calendar_zone(ist, {"offsetMinutes": 280.9879528, "offsetSource": "birthplaceLmt",
                                      "utcIso": "1990-06-15T03:00:00.250Z"})["kind"], "fixed")
    try:
        d.chart_calendar_zone(inp, dict(tm, offsetMinutes=None))
        ck.eq("unresolved birth", "no error", "ValueError")
    except ValueError:
        ck.eq("unresolved birth", "ValueError", "ValueError")
    ck.done()


def test_clock_guards():
    """§1.2.2 "Where Z comes from at run time": INVALID_INPUT for a malformed clock."""
    ck = Checker("calendar zone guards for a birthplace clock")
    ok = [{"fromUtcMs": None, "kind": "fixed", "offsetMinutes": 0},
          {"fromUtcMs": 1000, "kind": "fixed", "offsetMinutes": 60}]
    ck.eq("valid clock", d.zone_offset_fn({"kind": "clock", "segments": ok})(1000), 3600000)
    ck.eq("segment start is inclusive, one ms before is the earlier segment",
          d.zone_offset_fn({"kind": "clock", "segments": ok})(999), 0)
    many = [{"fromUtcMs": None if i == 0 else i, "kind": "fixed", "offsetMinutes": 0} for i in range(256)]
    ck.eq("256 segments", d.zone_offset_fn({"kind": "clock", "segments": many})(5), 0)
    bad = {
        "no segments": [],
        "257 segments": many + [{"fromUtcMs": 300, "kind": "fixed", "offsetMinutes": 0}],
        "first not None": [dict(ok[0], fromUtcMs=0)] + ok[1:],
        "out of order": [ok[0], ok[1], dict(ok[1], fromUtcMs=999)],
        "not whole ms": [ok[0], dict(ok[1], fromUtcMs=0.5)],
        "later None": [ok[0], dict(ok[1], fromUtcMs=None)],
        "offset a day": [ok[0], dict(ok[1], offsetMinutes=-1440)],
        "unknown kind": [ok[0], {"fromUtcMs": 0, "kind": "iana", "zone": "Europe/London"}],
    }
    for label, segs in bad.items():
        try:
            d.zone_offset_fn({"kind": "clock", "segments": segs})
            ck.eq(label, "no error", "ValueError")
        except ValueError:
            ck.eq(label, "ValueError", "ValueError")
    # equal starts are allowed (a zero-length segment); the later one is in force
    eq = [ok[0], dict(ok[1], offsetMinutes=30), dict(ok[1], offsetMinutes=90)]
    ck.eq("equal starts: the last", d.zone_offset_fn({"kind": "clock", "segments": eq})(1000), 5400000)
    ck.done()
