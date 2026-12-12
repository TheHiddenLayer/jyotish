"""Oracle tests for transit_spans.py: the transit sign spans GO1, the Gocara aspect spans GO2, the double transit GO3,
the natal contacts GO5 and the `transit-spans-ext` cross-check section, package IR-GO (+O)
(docs/spec/redesign/IR-GO.md, cited "GO §x").

Expected values come from the spec delta's vectors (GO §6), never from the TypeScript engine, whose sources for this
package were not read. Each vector keeps the provenance class GO §6 gives it:
- published: VAYA's Saturn, Jupiter and node crossings and stations (V-GO1-01, 02), TEMPORA's Table A (V-GO1-04,
  V-GO3-01), LOVA's dates (V-GO3-02), Drik Panchang's civil date (V-GO5-03, pass 1);
- derived from published: PAC-NL26's interpolated crossings and stations (V-GO1-03, 03b, V-GO5-01, 02, 04), the GO2 and
  GO3 spans worked from VAYA's and TEMPORA's printed instants (V-GO2-01 .. 03, V-GO3-03, 04);
- derived: the rule applied to COMPUTED inputs (V-GO3-05, V-GO5-05, 06) and the edge cases of GO §6.5 (V-GO-D-01 .. 03).
Three derived checks are this file's own, each saying so where it stands: V-GO5-01's window cut after pass 1 (GO §5.2
step 4), the true node's vakra from inside V-GO5-06's direct stretch (GO §1, §2.2), and GO §4.2 step 3's lord refusal
on two dates whose sign changes unknown_time computes (1987-08-17 and 18 at the reference place).
Each literal instant and date of a vector is also asserted to appear in the spec text, so the transcription cannot drift
from GO §6; LOVA's ten printed dates and three gaps (V-GO3-02) are matched to the rows of GO §6.3's table and to the
fixture's `expected` (test/fixtures/external/IR-GO.json, GO §10 R9). V-GO5-05's printed edges are the Moon's longitudes
at U0 and U1 read as UTC; the chart's own window is UT1, which moves the edges by 6.3e-5° and the contacts by up to
43 s, inside the vector's 60 s (test_go5_unknown_time).
The spec's COMPUTED figures (the SE instants of V-GO1-04 and V-GO3-02, the informational SE − PAC differences of
GO §6.4, F5's deflection-free reversals and LAHIRI stations at INV-GO1-4's passages) are reproduced to the precision
printed: an independent implementation of the same text gives the same figures.
The invariants (GO §2.4, §5.5) and GO §4.3's elementary-interval check run on the oracle's own output: INV-GO1-1/2 and
INV-GO5-1 against transits.transit_ledger on the bench chart (V-GO-D-03), INV-GO5-4 on the same chart (F2), INV-GO1-4
at F5's five passages of the Sun by δ Cnc under LAHIRI and TRUE_PUSHYA, and GO3 against a brute force that reads
Jupiter's and Saturn's signs from the ephemeris at each elementary interval's midpoint, on 20 generated charts x every
x x both references x both variants (GO §7.2). INV-GO1-4 under TRUE_PUSHYA fails at every passage until R8 is ruled and
applied in oracle/py/astro.py and oracle/py/transits.py (GO §2.3, §10 R8, R9).

Run: python -I -m pytest oracle/tests/test_transit_spans.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import contextlib
import json
import math
import os
import random
import re
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest
import swisseph as swe

import _vec
from _vec import Checker

import astro
import compare
import dump
import dump_settings
import gen_cases
import timeinput as ti
import transit_spans as G
import transits
import unknown_time as ut
from variants import run as variants

with open(os.path.join(_vec.ROOT, "docs", "spec", "redesign", "IR-GO.md"), encoding="utf-8") as _f:
    SPEC = _f.read()
SPEC_WORDS = " ".join(SPEC.split())  # the spec's prose with each run of whitespace one space, for wrapped sentences
with open(os.path.join(_vec.ROOT, "test", "fixtures", "instrument-states.json"), encoding="utf-8") as _f:
    STATES = json.load(_f)
with open(os.path.join(_vec.ROOT, "resources", "geo", "places.json"), encoding="utf-8") as _f:
    _CHENNAI = next(p for p in json.load(_f) if p["i"] == 1264527)  # GeoNames 1264527, the bench chart's Chennai

SECTION_KEYS = ["window", "sign_spans", "aspect_spans", "double_transit", "contacts"]  # GO §7.2, the twin of §8.2's
NINE = list(astro.PLANETS)
EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
SEC = 1.0 / 86400.0
IST = 5.5 / 24.0
GEO = G.settings()  # defaults: Lahiri, mean nodes, alwaysRetrograde true, geocentric
PUSHYA = G.settings({"core.ayanamsa.mode": "TRUE_PUSHYA"})
TRUE_NODES = G.settings({"core.nodes.type": "true", "core.nodes.alwaysRetrograde": False})
TOPO = G.settings({"core.positions.topocentric": True})
BENCH_PLACE = {"lat": _CHENNAI["lat"], "lon": _CHENNAI["lon"], "alt": float(_CHENNAI["e"])}
# GO §6.5 V-GO-D-01: a place on America/New_York (the unknown-time spec's New York, 40.7128° N 74.0060° W, 10 m)
NEW_YORK = {"lat": 40.7128, "lon": -74.0060, "elevation": 10}


@pytest.fixture(autouse=True)
def _restore_se():
    """Every test leaves SE's sidereal mode as the other test files expect it."""
    yield
    astro.init()


# ---------------------------------------------------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------------------------------------------------


def S(name):
    return _vec.SIGNS.index(name)


def _parse(stamp):
    """'YYYY-MM-DDTHH:MM[:SS[.f]]' (a trailing Z or TT ignored) -> JD in the same time scale."""
    m = re.fullmatch(r"(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d(?:\.\d+)?))?Z?", stamp)
    y, mo, d, h, mi, s = m.groups()
    return swe.julday(int(y), int(mo), int(d), int(h) + int(mi) / 60.0 + float(s or 0) / 3600.0)


def utc(c, stamp):
    """A UTC instant printed in GO §6 -> JD UT (UT1 − UTC is under 1 s, below every tolerance here)."""
    c.eq("%s printed in GO §6" % stamp, stamp in SPEC, True)
    return _parse(stamp)


def tt(c, stamp):
    """A TT instant printed in GO §6 -> JD UT with SE's ΔT (GO §7.1 item 5: the engine's ΔT)."""
    c.eq("%s TT printed in GO §6" % stamp, stamp in SPEC, True)
    jd_tt = _parse(stamp)
    ut_ = jd_tt
    for _ in range(4):
        ut_ = jd_tt - swe.deltat(ut_)
    return ut_


def ist_date(jd):
    """GO §7.1 item 5: the civil date of jdUt + 5.5/24."""
    y, m, d, _h = swe.revjul(jd + IST)
    return "%04d-%02d-%02d" % (y, m, d)


def ut_date(jd):
    y, m, d, _h = swe.revjul(jd)
    return "%04d-%02d-%02d" % (y, m, d)


def near(c, label, got, exp, tol_s):
    c.close(label + " (s)", (got - exp) / SEC, 0.0, tol_s)


def zone_offset(tz):
    """IANA offset (minutes east of UTC) at a UTC ms instant, from the system tz database."""
    z = ZoneInfo(tz)

    def off(u):
        return (EPOCH + timedelta(milliseconds=u)).astimezone(z).utcoffset().total_seconds() / 60.0
    return off


def state_case(name):
    """The dump-case form of a fixture state's zone-time input (GO §1 natal instant)."""
    inp = STATES[name]["input"]
    return G.birth_case(inp, zone_offset(inp["place"]["tz"]))


def bench_case():
    """GO §6.5 V-GO-D-03: Chennai 1980-03-15 06:45 IST (scripts/bench-host.mjs), the Chennai of the gazetteer."""
    inp = {"dateTime": {"year": 1980, "month": 3, "day": 15, "hour": 6, "minute": 45, "second": 0},
           "place": {"lat": BENCH_PLACE["lat"], "lon": BENCH_PLACE["lon"], "elevation": BENCH_PLACE["alt"]}}
    return G.birth_case(inp, zone_offset("Asia/Kolkata"))


def unknown_natal(ymd, place, tz, s=GEO):
    """GO §1 natal chart of an unknown-time input: unknown_time's window, working moment and analysis (UT-3 .. UT-8),
    with the chart at the working moment."""
    res = ut.resolve_unknown({"date": ymd, "place": place, "timeMode": "zone", "timeKnown": False}, ut.settings(),
                             zone_offset(tz))
    analysis = ut.analyse(res, place, full=False)
    case = {"jd_ut": res["working"]["jd"], "lat": place["lat"], "lon": place["lon"],
            "alt": float(place.get("elevation") or 0.0)}
    return G.natal_chart(case, s, unknown=analysis), analysis


def spans_of(go1, body):
    return next(r for r in go1["spans"] if r["body"] == body)


def refused(fn, *args):
    """(code, message) of the engine error that fn(*args) raises, or None."""
    try:
        fn(*args)
    except (G.TransitError, ti.TimeError) as e:
        return e.code, (e.message if isinstance(e, ti.TimeError) else str(e).split(": ", 1)[1])
    return None


def check_signs(c, vid, rec, t1, exp, tol_s):
    """GO1 sign spans against [(sign, enteredBy, leftBy, end stamp JD | None for t1, tolerance key)], with the tiling of
    INV-GO1-2."""
    got = rec["signs"]
    c.eq(vid + " signs and motions", [(g["sign"], g["enteredBy"], g["leftBy"]) for g in got],
         [(e[0], e[1], e[2]) for e in exp])
    for i, (g, e) in enumerate(zip(got, exp)):
        if e[3] is None:
            c.eq("%s span %d ends at t1" % (vid, i), g["end"], t1)
        else:
            near(c, "%s span %d end" % (vid, i), g["end"], e[3], tol_s(e[3]))
        if i:
            c.eq("%s span %d starts where %d ends" % (vid, i, i - 1), g["start"], got[i - 1]["end"])


# ---------------------------------------------------------------------------------------------------------------------
# GO §3.1, §3.2, §4.3, §5.1: tables and strings, read from the spec
# ---------------------------------------------------------------------------------------------------------------------


def test_tables_and_strings_from_the_spec():
    """The aspect houses, both source strings, the tag, the refusal messages and the SECTION_KEYS line, as GO §3-§7
    print them; gocara_relation against GO §3.1's relation sets for all 144 (sign, target) pairs of each graha;
    GO §3.2's "no merge is needed" and GO §4.3's two-target union."""
    c = Checker("GO §3-§7 tables and strings")
    c.eq("GOCARA_ASPECT_HOUSES", re.search(r"`GOCARA_ASPECT_HOUSES` is `([^`]+)`", SPEC).group(1),
         "{ Ju: [5, 7, 9], Sa: [3, 7, 10] }")
    c.eq("GOCARA_ASPECT_HOUSES value", G.GOCARA_ASPECT_HOUSES, {"Ju": (5, 7, 9), "Sa": (3, 7, 10)})
    sources = re.findall(r"source: (?:'|\")(.+?)(?:'|\") }", SPEC)
    c.eq("GO2 source (GO §3.2 step 4)", sources[0], G.GO2_SOURCE)
    c.eq("GO3 source (GO §4.3)", sources[1], G.GO3_SOURCE)
    c.eq("GO2 tag", G.GO2_TAG, re.search(r"aspect, tag: '(\w+)'", SPEC).group(1))
    c.eq("ASCII apostrophes only", ["’" in G.GO2_SOURCE, "’" in G.GO3_SOURCE], [False, False])
    msgs = re.findall(r"`(doubleTransitSpans: [^`]+)`", SPEC)
    c.eq("GO §4.2 step 3 messages", msgs, [G.MSG_LAGNA, G.MSG_MOON, G.MSG_LORD % "<L>"])
    c.eq("GO §5.1 step 4 message", re.search(r"`(transitContacts: [^`]+)`", SPEC).group(1), G.MSG_AS)
    c.eq("SECTION_KEYS line (GO §7.2)", re.search(r"`SECTION_KEYS = (\[[^\]]+\])`", SPEC).group(1),
         json.dumps(SECTION_KEYS))
    c.eq("ORACLE_EXT_SECTION_KEYS row (GO §8.2)",
         re.search(r"`'transit-spans-ext': (\[[^\]]+\])`", SPEC).group(1).replace("'", '"'), json.dumps(SECTION_KEYS))
    # GO §3.1: Jupiter relates to T from {T, T − 4, T − 6, T − 8}, Saturn from {T, T − 2, T − 6, T − 9} (mod 12)
    offsets = {"Ju": (0, 4, 6, 8), "Sa": (0, 2, 6, 9)}
    for body, offs in offsets.items():
        for target in range(12):
            related = {(target - o) % 12 for o in offs}
            for sign in range(12):
                got = G.gocara_relation(body, sign, target)
                exp = (((target - sign) % 12) + 1) if sign in related else None
                c.eq("%s in %s, target %s" % (body, _vec.SIGNS[sign], _vec.SIGNS[target]), got, exp)
            c.eq("%s target %s: no two related signs adjacent (GO §3.2)" % (body, _vec.SIGNS[target]),
                 [s for s in related if (s + 1) % 12 in related], [])
    c.eq("Saturn in Aq aspects Le with nth 7 (GO §3.1 example)", G.gocara_relation("Sa", S("Aq"), S("Le")), 7)
    union = {(t - o) % 12 for t in (S("Ta"), S("Le")) for o in offsets["Sa"]}
    c.eq("Saturn's union for {Ta, Le} (GO §4.3)", sorted(union),
         sorted(S(x) for x in ("Ta", "Pi", "Sc", "Le", "Ge", "Aq")))
    c.eq("it holds Aq and Pi, adjacent", S("Aq") in union and S("Pi") in union, True)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# GO §6.1 GO1
# ---------------------------------------------------------------------------------------------------------------------


def test_go1_published():
    """V-GO1-01 (VAYA, ±3 min), V-GO1-02 (VAYA, ±3 min, both alwaysRetrograde values), V-GO1-03 and 03b (PAC-NL26:
    crossings 10 s, stations 60 s, after SE's ΔT), V-GO1-04 (TEMPORA, the IST date of each end)."""
    c = Checker("GO §6.1 V-GO1")

    t0, t1 = 2459580.5, 2460310.5  # V-GO1-01: [2022-01-01T00:00Z, 2024-01-01T00:00Z)
    rec = spans_of(G.transit_sign_spans(GEO, None, ["Sa"], t0, t1), "Sa")
    check_signs(c, "V-GO1-01", rec, t1, [
        (S("Cp"), "open", "direct", utc(c, "2022-04-29T02:24Z")),
        (S("Aq"), "direct", "retrograde", utc(c, "2022-07-12T09:17Z")),
        (S("Cp"), "retrograde", "direct", utc(c, "2023-01-17T12:34Z")),
        (S("Aq"), "direct", "open", None)], lambda _t: 180)
    c.eq("V-GO1-01 vakra count", len(rec["vakra"]), 2)
    for v, (a, b) in zip(rec["vakra"], (("2022-06-04T21:01Z", "2022-10-23T04:09Z"),
                                        ("2023-06-17T16:19Z", "2023-11-04T07:47Z"))):
        near(c, "V-GO1-01 vakra start", v["start"], utc(c, a), 180)
        near(c, "V-GO1-01 vakra end", v["end"], utc(c, b), 180)

    t0, t1 = 2460676.5, 2461041.5  # V-GO1-02: [2025-01-01T00:00Z, 2026-01-01T00:00Z)
    for always in (True, False):
        s = G.settings({"core.nodes.alwaysRetrograde": always})
        go1 = G.transit_sign_spans(s, None, ["Ra", "Ke"], t0, t1)
        end = utc(c, "2025-05-18T14:04Z")
        for body, first, second in (("Ra", "Pi", "Aq"), ("Ke", "Vi", "Le")):
            rec = spans_of(go1, body)
            check_signs(c, "V-GO1-02 %s alwaysRetrograde %s" % (body, always), rec, t1, [
                (S(first), "open", "retrograde", end), (S(second), "retrograde", "open", None)], lambda _t: 180)
            c.eq("V-GO1-02 %s vakra, alwaysRetrograde %s" % (body, always), rec["vakra"], [{"start": t0, "end": t1}])

    t0, t1 = 2461211.5, 2461262.5  # V-GO1-03: [2026-06-20T00:00Z, 2026-08-10T00:00Z)
    c.eq("V-GO1-03 window", (t0, t1), (_parse("2026-06-20T00:00Z"), _parse("2026-08-10T00:00Z")))
    d1, r2, d3 = tt(c, "2026-06-22T10:01:49.7"), tt(c, "2026-07-07T05:17:29.7"), tt(c, "2026-08-05T14:25:25.3")
    st_r, st_d = tt(c, "2026-06-29T17:35:38.7"), tt(c, "2026-07-23T22:59:53.2")
    rec = spans_of(G.transit_sign_spans(GEO, None, ["Me"], t0, t1), "Me")
    check_signs(c, "V-GO1-03", rec, t1, [
        (S("Ge"), "open", "direct", d1), (S("Cn"), "direct", "retrograde", r2), (S("Ge"), "retrograde", "direct", d3),
        (S("Cn"), "direct", "open", None)], lambda _t: 10)
    c.eq("V-GO1-03 vakra count", len(rec["vakra"]), 1)
    near(c, "V-GO1-03 vakra start", rec["vakra"][0]["start"], st_r, 60)
    near(c, "V-GO1-03 vakra end", rec["vakra"][0]["end"], st_d, 60)

    t0 = 2461222.5  # V-GO1-03b: [2026-07-01T00:00Z, 2026-08-10T00:00Z)
    c.eq("V-GO1-03b window start", t0, _parse("2026-07-01T00:00Z"))
    rec = spans_of(G.transit_sign_spans(GEO, None, ["Me"], t0, t1), "Me")
    check_signs(c, "V-GO1-03b", rec, t1, [
        (S("Cn"), "open", "retrograde", r2), (S("Ge"), "retrograde", "direct", d3), (S("Cn"), "direct", "open", None)],
        lambda _t: 10)
    c.eq("V-GO1-03b vakra opens at t0 (initial state retrograde)", [rec["vakra"][0]["start"], len(rec["vakra"])],
         [t0, 1])
    near(c, "V-GO1-03b vakra end", rec["vakra"][0]["end"], st_d, 60)

    t0, t1 = swe.julday(2026, 12, 31, 18.5), swe.julday(2028, 12, 31, 18.5)  # V-GO1-04, TRUE_PUSHYA
    c.eq("V-GO1-04 window JD", (round(t0, 7), round(t1, 7)), (2461406.2708333, 2462137.2708333))
    go1 = G.transit_sign_spans(PUSHYA, None, ["Ju", "Sa"], t0, t1)
    for body, exp in (("Ju", [("Le", "open", "retrograde", "2027-02-03"), ("Cn", "retrograde", "direct", "2027-06-19"),
                              ("Le", "direct", "direct", "2027-11-18"), ("Vi", "direct", "retrograde", "2028-03-08"),
                              ("Le", "retrograde", "direct", "2028-07-17"), ("Vi", "direct", "direct", "2028-12-18"),
                              ("Li", "direct", "open", None)]),
                      ("Sa", [("Pi", "open", "direct", "2027-05-23"), ("Ar", "direct", "retrograde", "2027-11-03"),
                              ("Pi", "retrograde", "direct", "2028-02-11"), ("Ar", "direct", "open", None)])):
        got = spans_of(go1, body)["signs"]
        c.eq("V-GO1-04 %s signs and motions" % body, [(g["sign"], g["enteredBy"], g["leftBy"]) for g in got],
             [(S(e[0]), e[1], e[2]) for e in exp])
        for e in exp[:-1]:
            c.eq("%s printed in GO §6" % e[3], e[3] in SPEC, True)
        c.eq("V-GO1-04 %s IST dates of the ends" % body, [ist_date(g["end"]) for g in got[:-1]],
             [e[3] for e in exp[:-1]])
        c.eq("V-GO1-04 %s last end is t1" % body, got[-1]["end"], t1)
    c.done()


def test_go1_computed_notes():
    """GO §6.1 V-GO1-04 notes: the COMPUTED SE TRUE_PUSHYA instants a1 .. b3 and the vakra spans (printed to the second,
    so within 1 s), and the smallest margin of an end to an IST midnight, 69 min (b2, 22:51 IST)."""
    c = Checker("GO §6.1 V-GO1-04 COMPUTED")
    t0, t1 = swe.julday(2026, 12, 31, 18.5), swe.julday(2028, 12, 31, 18.5)
    go1 = G.transit_sign_spans(PUSHYA, None, ["Ju", "Sa"], t0, t1)
    ends = [g["end"] for b in ("Ju", "Sa") for g in spans_of(go1, b)["signs"][:-1]]
    printed = ["2027-02-02T21:28:18Z", "2027-06-19T05:17:10Z", "2027-11-18T10:03:38Z", "2028-03-08T12:22:16Z",
               "2028-07-17T09:24:19Z", "2028-12-18T02:43:18Z", "2027-05-22T23:49:01Z", "2027-11-03T17:21:23Z",
               "2028-02-10T22:59:15Z"]
    c.eq("nine ends", len(ends), 9)
    for name, got, stamp in zip(("a1", "a2", "a3", "a4", "a5", "a6", "b1", "b2", "b3"), ends, printed):
        near(c, "%s %s" % (name, stamp), got, utc(c, stamp), 1.0)
    since = [(e + IST + 0.5) % 1.0 for e in ends]  # the day's fraction since the IST midnight before each end
    margins = [min(f, 1.0 - f) for f in since]
    c.eq("smallest margin to an IST midnight is 69 min (to the minute), at b2",
         (round(min(margins) * 1440), margins.index(min(margins))), (69, 7))
    c.eq("b2 at 22:51 IST", int(since[7] * 1440) // 60 * 100 + int(since[7] * 1440) % 60, 2251)
    vakra = {"Ju": [("t0", "2027-04-13T02:00:05Z"), ("2028-01-12T08:03:51Z", "2028-05-13T19:42:59Z")],
             "Sa": [("2027-08-09T17:11:27Z", "2027-12-24T04:21:59Z"), ("2028-08-22T21:46:10Z", "t1")]}
    for body, exp in vakra.items():
        got = spans_of(go1, body)["vakra"]
        c.eq("%s vakra count" % body, len(got), len(exp))
        for g, (a, b) in zip(got, exp):
            for side, x in (("start", a), ("end", b)):
                if x in ("t0", "t1"):
                    c.eq("%s vakra %s at %s" % (body, side, x), g[side], t0 if x == "t0" else t1)
                else:
                    near(c, "%s vakra %s %s" % (body, side, x), g[side], utc(c, x), 1.0)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# GO §2.4 INV-GO1-4 (F4, F5): vakra does not depend on the window start
# ---------------------------------------------------------------------------------------------------------------------

# GO §2.4 and §10 F5: the five passages of the Sun by δ Cnc, the star of TRUE_PUSHYA, at which a planet is slow:
# (test id, label, body, tc as F5 prints it, the planet's reversal against the stars within 1 d of tc as
# (direction, F5's UT minute) or None, the LAHIRI station F5 (3) prints at that reversal or None).
PASSAGES = [
    ("Ju-2090", "Jupiter 2090-08-01", "Ju", "2484630.21", None, None),
    ("Sa-1997", "Saturn 1997-08-01", "Sa", "2450661.38", ("R", "1997-08-01T16:16"), "1997-08-01T16:15"),
    ("Sa-1956", "Saturn 1956-07-31", "Sa", "2435685.88", ("D", "1956-07-30T19:09"), "1956-07-30T19:07"),
    ("Ju-2078", "Jupiter 2078-08-01", "Ju", "2480247.14", ("D", "2078-08-01T17:16"), "2078-08-01T17:14"),
    ("Sa-2026", "Saturn 2026-08-01", "Sa", "2461253.8", None, None),
]
_SE_BODY = {"Ju": swe.JUPITER, "Sa": swe.SATURN}


def stamp(jd):
    """'YYYY-MM-DDTHH:MM:SSZ' of a JD UT rounded to the second, for labels (a window start k/24 d after midnight then
    reads as the hour)."""
    return (EPOCH + timedelta(seconds=round((jd - 2440587.5) * 86400.0))).strftime("%Y-%m-%dT%H:%M:%SZ")


def free_reversals(body, tc):
    """F5 (2): the instants over [tc − 3 d, tc + 3 d] at which the planet's speed against δ Cnc with the deflection
    left out (its tropical speed minus the rate of the star's longitude computed with SEFLG_NOGDEFL) changes sign:
    [(jd, 'R' | 'D')]. F5 samples every 0.002 d; each change found between two samples is then bisected to 1e-7 d."""
    def speed(t):
        planet = swe.calc_ut(t, _SE_BODY[body], swe.FLG_SWIEPH | swe.FLG_SPEED)[0][3]
        star = swe.fixstar2_ut(",deCnc", t, swe.FLG_SWIEPH | swe.FLG_NOGDEFL | swe.FLG_SPEED)[0][3]
        return planet - star

    out = []
    a = tc - 3.0
    va = speed(a)
    for k in range(1, 3001):
        b = tc - 3.0 + k * 0.002
        vb = speed(b)
        if (va < 0) != (vb < 0):
            lo, hi = a, b
            while hi - lo > 1e-7:
                mid = 0.5 * (lo + hi)
                if (speed(mid) < 0) == (va < 0):
                    lo = mid
                else:
                    hi = mid
            out.append((hi, "R" if vb < 0 else "D"))
        a, va = b, vb
    return out


def listed_stations(vakra, t0, t1):
    """GO1's stations of one body: the vakra boundaries inside (t0, t1), a start retrograde and an end direct."""
    return sorted([(v["start"], "R") for v in vakra if t0 < v["start"] < t1]
                  + [(v["end"], "D") for v in vakra if t0 < v["end"] < t1])


def test_delta_cnc_passages():
    """INV-GO1-4's passages (GO §2.4, F5 (2) and (3)), reproduced: the planet's reversals against the stars over
    tc ± 3 d (F5 samples every 0.002 d, so ±3 min): none for Jupiter 2090 and Saturn 2026, one for the other three,
    at F5's direction and minute and within 1 d of tc; and the LAHIRI station GO1 lists within 1 d of tc: the same
    count, the same direction, at F5's minute (60 s) and within 3 min of the deflection-free reversal."""
    c = Checker("GO §2.4 INV-GO1-4 passages (F5)")
    for text in ("Jupiter 2090-08-01 and 2078-08-01, Saturn 1997-08-01, 1956-07-31 and 2026-08-01",
                 "none for Jupiter 2090 and Saturn 2026 (its station is on 2026-07-26), one for the other three",
                 "LAHIRI puts these stations at 08-01 16:15, 07-30 19:07 and 08-01 17:14, within 3 min of the "
                 "deflection-free ones"):
        c.eq("'%s' in GO §2.4 or F5" % text, text in SPEC_WORDS, True)
    for _id, label, body, tc_text, free, lahiri in PASSAGES:
        tc = float(tc_text)
        m = re.search(r"JD %s\): SE [^.]*?; deflection-free (none|[RD] \d\d-\d\d \d\d:\d\d)" % re.escape(tc_text),
                      SPEC)
        c.eq("%s: F5's deflection-free reversal at tc JD %s" % (label, tc_text), m.group(1) if m else None,
             "none" if free is None else "%s %s" % (free[0], free[1][5:].replace("T", " ")))
        got = free_reversals(body, tc)
        c.eq("%s: deflection-free reversals over tc ± 3 d" % label, [d for _t, d in got],
             [] if free is None else [free[0]])
        t0 = math.floor(tc) - 40.5
        listed = [x for x in listed_stations(spans_of(G.transit_sign_spans(GEO, None, [body], t0, t0 + 80.0), body)
                                             ["vakra"], t0, t0 + 80.0) if abs(x[0] - tc) <= 1.0]
        c.eq("%s: LAHIRI stations within 1 d of tc" % label, [d for _t, d in listed],
             [] if free is None else [free[0]])
        if free is None or len(got) != 1 or len(listed) != 1:
            continue
        near(c, "%s: deflection-free reversal %s" % (label, stamp(got[0][0])), got[0][0], _parse(free[1]), 180)
        c.eq("%s: deflection-free reversal within 1 d of tc" % label, abs(got[0][0] - tc) <= 1.0, True)
        near(c, "%s: LAHIRI station %s" % (label, stamp(listed[0][0])), listed[0][0], _parse(lahiri), 60)
        near(c, "%s: LAHIRI station to the deflection-free reversal" % label, listed[0][0], got[0][0], 180)
    c.done()


def clip(vakra, a, b):
    """vakra clipped to [a, b): [(start, end)]."""
    return [(max(v["start"], a), min(v["end"], b)) for v in vakra if v["start"] < b and a < v["end"]]


@pytest.mark.parametrize("passage", PASSAGES, ids=[p[0] for p in PASSAGES])
@pytest.mark.parametrize("mode", ["LAHIRI", "TRUE_PUSHYA"])
def test_inv_go1_4(mode, passage):
    """GO §2.4 INV-GO1-4 (F4, F5): GO1's vakra of the passage's planet, geocentric, over 80-d windows that start at
    floor(tc) − 40.5 + k/24 (k = 0 .. 23) and at tc − 1, tc − 0.25, tc − 0.1, tc and tc + 0.1. For each of the 406 pairs
    of windows, the two lists clipped to the part both windows cover have the same number of spans, and each pair of
    ends agrees within 2 s. No window lists more stations within 1 d of tc than the planet makes there against the
    stars (test_delta_cnc_passages). It holds under LAHIRI. Under TRUE_PUSHYA it fails at every passage until R8 is
    ruled and applied in oracle/py/astro.py and oracle/py/transits.py (GO §2.3, §10 R8, R9): SE's TRUE_PUSHYA ayanāṃśa
    carries the Sun's light deflection of δ Cnc, which reverses the planet's sidereal speed for hours at the passage."""
    _id, label, body, tc_text, free, _lahiri = passage
    c = Checker("GO §2.4 INV-GO1-4 %s %s" % (mode, label))
    for text in ("the 80-d windows start at `floor(tc) − 40.5 + k/24` for k = 0 … 23",
                 "and at `tc − 1`, `tc − 0.25`, `tc − 0.1`, `tc` and `tc + 0.1`: 29 windows, 406 pairs",
                 "the two `vakra` lists have the same number of spans, and each pair of ends agrees within 2 s"):
        c.eq("'%s' in GO §2.4" % text, text in SPEC_WORDS, True)
    tc = float(tc_text)
    allowed = 0 if free is None else 1
    s = G.settings({"core.ayanamsa.mode": mode})
    starts = [math.floor(tc) - 40.5 + k / 24.0 for k in range(24)] + [tc + d for d in (-1.0, -0.25, -0.1, 0.0, 0.1)]
    replies = [(t0, t0 + 80.0, spans_of(G.transit_sign_spans(s, None, [body], t0, t0 + 80.0), body)["vakra"])
               for t0 in starts]

    def show(spans):
        return " ".join("[%s, %s)" % (stamp(a), stamp(b)) for a, b in spans) or "[]"

    pairs, disagree = 0, []
    for i, (a0, a1, va) in enumerate(replies):
        for b0, b1, vb in replies[i + 1:]:
            pairs += 1
            lo, hi = max(a0, b0), min(a1, b1)
            ca, cb = clip(va, lo, hi), clip(vb, lo, hi)
            if len(ca) != len(cb) or any(abs(x - y) > 2.0 * SEC for p, q in zip(ca, cb) for x, y in zip(p, q)):
                disagree.append("from %s: %s | from %s: %s" % (stamp(a0), show(ca), stamp(b0), show(cb)))
    c.eq("pairs of windows", pairs, 406)
    c.eq("pairs whose vakra, clipped to both windows, differ in count or by more than 2 s at an end (the first three)",
         (len(disagree), disagree[:3]), (0, []))
    extra = []
    for t0, t1, vakra in replies:
        st = [x for x in listed_stations(vakra, t0, t1) if abs(x[0] - tc) <= 1.0]
        if len(st) > allowed:
            extra.append("from %s: %s" % (stamp(t0), ", ".join("%s %s" % (d, stamp(t)) for t, d in st)))
    c.eq("windows listing more than %d station(s) within 1 d of tc" % allowed, extra, [])
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# GO §6.2 GO2
# ---------------------------------------------------------------------------------------------------------------------


def check_list(c, label, got, exp, tol_s, t0, t1, nth=False):
    """A GO2 or GO3 span list against [(start, end[, nth])], each end a JD, "t0" or "t1"."""
    c.eq(label + " count", len(got), len(exp))
    for i, (g, e) in enumerate(zip(got, exp)):
        for side, x in (("start", e[0]), ("end", e[1])):
            if x in ("t0", "t1"):
                c.eq("%s %d %s at %s" % (label, i, side, x), g[side], t0 if x == "t0" else t1)
            else:
                near(c, "%s %d %s" % (label, i, side), g[side], x, tol_s(x))
        if nth:
            c.eq("%s %d nth" % (label, i), g["nth"], e[2])


def test_go2_published():
    """V-GO2-01 (VAYA-SA-SIGN, ±3 min, ±2 min at 2025-03-29T16:15Z), V-GO2-02 (VAYA-JU-2025, ±3 min, ±2 min at
    2025-05-14T17:06Z), V-GO2-03 (TEMPORA, the IST date of each end); tag and source exact."""
    c = Checker("GO §6.2 V-GO2")
    t0, t1 = 2459580.5, 2461041.5  # V-GO2-01: [2022-01-01T00:00Z, 2026-01-01T00:00Z)
    a, b, d = utc(c, "2022-04-29T02:24Z"), utc(c, "2022-07-12T09:17Z"), utc(c, "2023-01-17T12:34Z")
    e = utc(c, "2025-03-29T16:15Z")

    def tol(x):
        return 120 if x == e else 180

    aq = [(a, b), (d, e)]
    for target, occupy, aspect in ((S("Le"), [], [x + (7,) for x in aq]),
                                   (S("Pi"), [(e, "t1")], [("t0", a, 3), (b, d, 3)]),
                                   (S("Sc"), [], [x + (10,) for x in aq])):
        r = G.gocara_aspect_spans(GEO, None, "Sa", target, t0, t1)
        lbl = "V-GO2-01 Sa/%s" % _vec.SIGNS[target]
        c.eq(lbl + " echo", (r["body"], r["targetSign"], r["tag"], r["source"]), ("Sa", target, "modern", G.GO2_SOURCE))
        check_list(c, lbl + " occupy", r["occupy"], occupy, tol, t0, t1)
        check_list(c, lbl + " aspect", r["aspect"], aspect, tol, t0, t1, nth=True)

    t0, t1 = 2460676.5, 2461041.5  # V-GO2-02: [2025-01-01T00:00Z, 2026-01-01T00:00Z)
    g1, g2, g3 = utc(c, "2025-05-14T17:06Z"), utc(c, "2025-10-18T14:18Z"), utc(c, "2025-12-05T11:56Z")

    def tol2(x):
        return 120 if x == g1 else 180

    gemini = [(g1, g2), (g3, "t1")]
    for target, occupy, aspect in ((S("Ge"), gemini, []), (S("Sg"), [], [x + (7,) for x in gemini]),
                                   (S("Pi"), [], [(g2, g3, 9)]), (S("Vi"), [], [("t0", g1, 5)])):
        r = G.gocara_aspect_spans(GEO, None, "Ju", target, t0, t1)
        lbl = "V-GO2-02 Ju/%s" % _vec.SIGNS[target]
        check_list(c, lbl + " occupy", r["occupy"], occupy, tol2, t0, t1)
        check_list(c, lbl + " aspect", r["aspect"], aspect, tol2, t0, t1, nth=True)

    t0, t1 = swe.julday(2026, 12, 31, 18.5), swe.julday(2028, 12, 31, 18.5)  # V-GO2-03, V-GO1-04's window, TRUE_PUSHYA
    a1, a2, a3, a4, a5, a6 = "2027-02-03", "2027-06-19", "2027-11-18", "2028-03-08", "2028-07-17", "2028-12-18"
    b1, b2, b3 = "2027-05-23", "2027-11-03", "2028-02-11"
    start, end = ist_date(t0), ist_date(t1)
    ju = G.gocara_aspect_spans(PUSHYA, None, "Ju", S("Ar"), t0, t1)
    c.eq("V-GO2-03 Ju/Ar aspect", [(ist_date(x["start"]), ist_date(x["end"]), x["nth"]) for x in ju["aspect"]],
         [(start, a1, 9), (a2, a3, 9), (a4, a5, 9), (a6, end, 7)])
    c.eq("V-GO2-03 Ju/Ar occupy", ju["occupy"], [])
    sa = G.gocara_aspect_spans(PUSHYA, None, "Sa", S("Cp"), t0, t1)
    c.eq("V-GO2-03 Sa/Cp aspect", [(ist_date(x["start"]), ist_date(x["end"]), x["nth"]) for x in sa["aspect"]],
         [(b1, b2, 10), (b3, end, 10)])
    c.eq("V-GO2-03 Sa/Cp occupy", sa["occupy"], [])
    c.eq("V-GO2-03 the window's first and last spans start at t0 and end at t1",
         (ju["aspect"][0]["start"], ju["aspect"][-1]["end"], sa["aspect"][-1]["end"]), (t0, t1, t1))
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# GO §6.3 GO3
# ---------------------------------------------------------------------------------------------------------------------


def test_reference_charts():
    """GO §6.3 head: the reference chart's Lagna and Moon in Cn under Lahiri (109.40°, 108.88°) and TRUE_PUSHYA
    (110.54°, 110.02°), Venus in Le (125.56°); the polar chart's Lagna Cn 96.13° and Venus in Ta (COMPUTED). The spec
    prints two decimals without saying how they were cut (96.136 is printed 96.13), so each is held to 0.01°."""
    c = Checker("GO §6.3 reference charts")
    for s, lagna, moon in ((GEO, 109.40, 108.88), (PUSHYA, 110.54, 110.02)):
        n = G.natal_chart(state_case("reference"), s)
        c.close("reference %s Lagna" % s["core.ayanamsa.mode"], n["lagna"], lagna, 0.01)
        c.close("reference %s Moon" % s["core.ayanamsa.mode"], n["lons"]["Mo"], moon, 0.01)
        c.eq("reference %s Lagna and Moon in Cn" % s["core.ayanamsa.mode"],
             (transits.c_sign(n["lagna"]), transits.c_sign(n["lons"]["Mo"])), (S("Cn"), S("Cn")))
    n = G.natal_chart(state_case("reference"), GEO)
    c.close("reference Venus (Lahiri)", n["lons"]["Ve"], 125.56, 0.01)
    p = G.natal_chart(state_case("polar"), GEO)
    c.close("polar Lagna", p["lagna"], 96.13, 0.01)
    c.eq("polar Venus in Ta", transits.c_sign(p["lons"]["Ve"]), S("Ta"))
    c.done()


def test_go3_tempora():
    """V-GO3-01 (TEMPORA Table A; TRUE_PUSHYA; V-GO1-04's window; 'lagna', 'x'): the IST date of every span end."""
    c = Checker("GO §6.3 V-GO3-01")
    t0, t1 = swe.julday(2026, 12, 31, 18.5), swe.julday(2028, 12, 31, 18.5)
    d = {"a1": "2027-02-03", "a2": "2027-06-19", "a3": "2027-11-18", "a4": "2028-03-08", "a5": "2028-07-17",
         "a6": "2028-12-18", "b1": "2027-05-23", "b2": "2027-11-03", "b3": "2028-02-11", "t0": ist_date(t0),
         "t1": ist_date(t1)}
    table = {1: [], 2: [], 5: [], 8: [], 3: [("a3", "b3")], 4: [("a6", "t1")], 6: [("t0", "a1"), ("b2", "a3")],
             7: [("b1", "a2"), ("b3", "a4"), ("a5", "a6")], 9: [("a1", "b1"), ("a3", "b3")],
             10: [("a2", "b2"), ("a4", "a5"), ("a6", "t1")], 11: [("a3", "b3")], 12: [("a6", "t1")]}
    natal = G.natal_chart(state_case("reference"), PUSHYA)
    for x in range(1, 13):
        r = G.double_transit_spans(natal, PUSHYA, x, "lagna", "x", t0, t1)
        c.eq("x %d spans" % x, [(ist_date(sp["start"]), ist_date(sp["end"])) for sp in r["spans"]],
             [(d[a], d[b]) for a, b in table[x]])
        c.eq("x %d echo" % x, (r["variant"], r["unverified"], r["source"]), ("x", True, G.GO3_SOURCE))
        for sp, (a, b) in zip(r["spans"], table[x]):
            if a == "t0":
                c.eq("x %d starts at t0" % x, sp["start"], t0)
            if b == "t1":
                c.eq("x %d ends at t1" % x, sp["end"], t1)
    c.done()


# GO §6.3 V-GO3-02, the rule's spans: x -> [(start, end)] at the COMPUTED SE instants the spec prints to the second
_LOVA_PI = [("2002-07-23T02:39:46Z", "2003-01-08T08:22:30Z"), ("2003-04-07T14:42:05Z", "2003-07-30T06:26:08Z"),
            ("2004-08-27T18:08:40Z", "2004-09-05T23:04:04Z"), ("2005-01-13T09:34:24Z", "2005-05-26T01:53:13Z")]
_LOVA_CN = [("2002-07-05T06:51:56Z", "2002-07-23T02:39:46Z"), ("2003-01-08T08:22:30Z", "2003-04-07T14:42:05Z")]
_LOVA_LE = [("2003-07-30T06:26:08Z", "2004-08-27T18:08:40Z")]
_LOVA_VI = [("2004-09-05T23:04:04Z", "2005-01-13T09:34:24Z"), ("2005-05-26T01:53:13Z", "2005-09-28T00:04:57Z")]
LOVA_SPANS = {9: _LOVA_PI, 1: _LOVA_CN, 5: _LOVA_CN, 2: _LOVA_LE, 6: _LOVA_LE, 3: _LOVA_VI, 7: _LOVA_VI}
# GO §6.3 V-GO3-02, LOVA's ten printed dates as the table "LOVA's period | x | Asserted" lists them: (LOVA's text, the
# x's it dates, the instant the span holds, the edge, the date LOVA prints, None or the table's note on that edge as
# (clock, reading)). The table gives a note where the edge's UT or IST date is not the printed date, which is why each
# date is held to one civil day.
LOVA_PRINTED = [
    ("July 24th, 2002", (9,), "2002-10-01", "start", "2002-07-24", ("UT", "2002-07-23")),
    ("July 30th, 2003", (9,), "2003-07-01", "end", "2003-07-30", None),
    ("January 9th", (1, 5), "2003-02-15", "start", "2003-01-09", ("UT", "2003-01-08")),
    ("April 8th, 2003", (1, 5), "2003-02-15", "end", "2003-04-08", ("UT", "2003-04-07")),
    ("July 30th 2003", (2, 6), "2004-01-01", "start", "2003-07-30", None),
    ("August 28th 2004", (2, 6), "2004-01-01", "end", "2004-08-28", ("IST", "2004-08-27 23:38")),
    ("September 6th, 2004", (3, 7), "2004-11-01", "start", "2004-09-06", ("IST", "2004-09-06 04:34")),
    ("September 27th, 2005", (3, 7), "2005-09-01", "end", "2005-09-27", ("UT and IST date", "2005-09-28")),
    ("January 14th, 2005", (9,), "2005-03-01", "start", "2005-01-14", ("UT", "2005-01-13")),
    ("May 27th", (9,), "2005-03-01", "end", "2005-05-27", ("UT", "2005-05-26")),
]
# GO §6.3 V-GO3-02, the gaps of Saturn's two retrograde re-entries: (the x's, the LOVA text of the period's first date,
# the LOVA text of its last date). "Each gap interval runs from LOVA's first printed date to the day before its last
# one".
LOVA_GAPS = [((9,), "January 9th", "April 8th, 2003"), ((3, 7), "January 14th, 2005", "May 27th")]


def ist_minute(jd):
    """'YYYY-MM-DD HH:MM' of jdUt + 5.5/24, the minute truncated."""
    y, m, d, h = swe.revjul(jd + IST)
    minute = int(h * 60.0)
    return "%04d-%02d-%02d %02d:%02d" % (y, m, d, minute // 60, minute % 60)


def test_go3_lova():
    """V-GO3-02 (LOVA; Lahiri; [2002-01-01, 2006-01-01); 'lagna', 'x'): the rule's spans of x 9, 1, 5, 2, 6, 3 and 7
    at the spec's COMPUTED SE instants (printed to the second: 1 s); LOVA's ten printed dates, each the start or end of
    the span that holds the table's instant, with its UT date and its IST date each within one civil day of the printed
    date, and the table's note on that edge; the three gap rows (Pisces in 2003, Virgo and Capricorn in 2005), which no
    span meets. Every row of GO §6.3's table is matched, and the fixture's `expected`
    (test/fixtures/external/IR-GO.json) lists the same dates and gaps (GO §7.2, §10 R9)."""
    c = Checker("GO §6.3 V-GO3-02")
    t0, t1 = 2452275.5, 2453736.5  # [2002-01-01T00:00Z, 2006-01-01T00:00Z)
    c.eq("window", (t0, t1), (_parse("2002-01-01T00:00Z"), _parse("2006-01-01T00:00Z")))
    natal = G.natal_chart(state_case("reference"), GEO)
    got = {}
    for x, exp in LOVA_SPANS.items():
        got[x] = G.double_transit_spans(natal, GEO, x, "lagna", "x", t0, t1)["spans"]
        check_list(c, "x %d %s" % (x, _vec.SIGNS[(S("Cn") + x - 1) % 12]), got[x],
                   [(utc(c, a), utc(c, b)) for a, b in exp], lambda _t: 1.0, t0, t1)

    for text in ("its UT date and its IST date are each within one civil day of the printed date",
                 "Each gap interval runs from LOVA's first printed date to the day before its last one"):
        c.eq("'%s' in GO §6.3" % text, text in SPEC_WORDS, True)
    head, rows = _vec.md_table_after(SPEC, "LOVA prints five periods.", header=True)
    c.eq("GO §6.3 LOVA table header", head, ["LOVA's period", "x", "Asserted"])
    matched = set()

    def row_of(label, test):
        hits = [i for i, r in enumerate(rows) if test(r)]
        c.eq("%s: one row of GO §6.3's table" % label, len(hits), 1)
        matched.update(hits)
        return rows[hits[0]] if len(hits) == 1 else None

    printed_by_text = {}
    for text, xs, holds, edge, date, note in LOVA_PRINTED:
        printed_by_text[text] = date
        row = row_of("'%s'" % text, lambda r, text=text: text in r[0])
        if row is None:
            continue
        c.eq("'%s': x in the table" % text, row[1], ", ".join(str(x) for x in xs))
        c.eq("'%s': the span holds %s, in the table" % (text, holds), "holds %s" % holds in row[2], True)
        if note is not None:
            c.eq("'%s': the note %s %s, in the table" % (text, note[0], note[1]), note[1] in row[2], True)
        p = _parse(date + "T12:00")
        for x in xs:
            hold = [sp for sp in got[x] if sp["start"] <= _parse(holds + "T00:00Z") < sp["end"]]
            c.eq("'%s': one x %d span holds %s" % (text, x, holds), len(hold), 1)
            if not hold:
                continue
            jd = hold[0][edge]
            for clock, d in (("UT", ut_date(jd)), ("IST", ist_date(jd))):
                c.eq("'%s': x %d %s, %s date %s within one civil day of %s" % (text, x, edge, clock, d, date),
                     abs(_parse(d + "T12:00") - p) <= 1.0, True)
            if note is not None:
                reading = {"UT": [ut_date(jd)], "IST": [ist_minute(jd)],
                           "UT and IST date": [ut_date(jd), ist_date(jd)]}[note[0]]
                c.eq("'%s': x %d %s, the table's note" % (text, x, edge), reading, [note[1]] * len(reading))
    c.eq("ten printed dates", len(printed_by_text), 10)

    gaps = []
    for xs, first, after in LOVA_GAPS:
        g0 = printed_by_text[first] + "T00:00Z"
        g1 = ut_date(_parse(printed_by_text[after] + "T00:00Z") - 1.0) + "T00:00Z"
        row = row_of("gap [%s, %s]" % (g0, g1), lambda r, g0=g0, g1=g1: r[2] == "no span meets [%s, %s]" % (g0, g1))
        if row is not None:
            c.eq("gap [%s, %s]: x in the table" % (g0, g1), row[1], ", ".join(str(x) for x in xs))
        for x in xs:
            gaps.append({"x": x, "from": g0, "to": g1})
            meets = [sp for sp in got[x] if sp["start"] <= _parse(g1) and sp["end"] > _parse(g0)]
            c.eq("x %d: no span meets [%s, %s]" % (x, g0, g1), meets, [])
    c.eq("every row of the table matched", sorted(matched), list(range(len(rows))))

    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "IR-GO.json"), encoding="utf-8") as f:
        vec = next(v for v in json.load(f)["vectors"] if v["id"] == "V-GO3-02")
    c.eq("fixture provenance, source and request", (vec["provenance"], vec["source"], vec["request"]),
         ("published", ["LOVA"], {"entry": "doubleTransitSpans", "chart": "reference", "settings": {},
                                  "reference": "lagna", "variant": "x",
                                  "window": ["2002-01-01T00:00Z", "2006-01-01T00:00Z"]}))
    c.eq("fixture expected.printed",
         sorted((e["x"], e["edge"], e["holds"], e["date"], e["text"]) for e in vec["expected"]["printed"]),
         sorted((x, edge, holds + "T00:00Z", date, text) for text, xs, holds, edge, date, _n in LOVA_PRINTED
                for x in xs))
    c.eq("fixture expected.gaps", sorted((e["x"], e["from"], e["to"]) for e in vec["expected"]["gaps"]),
         sorted((g["x"], g["from"], g["to"]) for g in gaps))
    c.eq("fixture tolerance", vec["tolerance"]["days"], 1)
    c.eq("fixture computed spans", {int(k): [tuple(sp) for sp in v] for k, v in vec["computed"]["spans"].items()},
         LOVA_SPANS)

    # the contrast GO §6.3 records: Saturn in Ta (the 11th from Pi) and in Ge (the 4th from Vi, the 8th from Cp)
    sa = spans_of(G.transit_sign_spans(GEO, None, ["Sa"], t0, t1), "Sa")["signs"]
    for sign, a, b in (("Ta", "2003-01-08", "2003-04-07"), ("Ge", "2005-01-13", "2005-05-26")):
        sp = next(x for x in sa if x["sign"] == S(sign) and x["enteredBy"] == "retrograde")
        c.eq("Saturn's retrograde stay in %s" % sign, (ut_date(sp["start"]), ut_date(sp["end"])), (a, b))
    c.done()


V_GO3_03 = {5: [("t0", "2025-03-29T16:15Z")], 11: [("2025-03-29T16:15Z", "2025-05-14T17:06Z")],
            3: [("2025-03-29T16:15Z", "2025-05-14T17:06Z")],
            6: [("2025-05-14T17:06Z", "2025-10-18T14:18Z"), ("2025-12-05T11:56Z", "t1")],
            9: [("2025-10-18T14:18Z", "2025-12-05T11:56Z")]}


def _vaya_tol(x):
    """GO §6.3 V-GO3-03: ±3 min, ±2 min at 16:15Z and 17:06Z."""
    return 120 if x in (_parse("2025-03-29T16:15Z"), _parse("2025-05-14T17:06Z")) else 180


def _expected(c, rows):
    return [tuple(x if x in ("t0", "t1") else utc(c, x) for x in row) for row in rows]


def test_go3_vaya():
    """V-GO3-03 (VAYA-SA-SIGN and VAYA-JU-2025; Lahiri; 2025; 'lagna', 'x'): the five pieces, every other x empty;
    V-GO3-04: x = 11 under both variants on the reference chart (the inclusive reading's merge across Saturn's Aq -> Pi
    crossing, against the strict reading), and on the polar chart (the lord in X's own sign: one target)."""
    c = Checker("GO §6.3 V-GO3-03, 04")
    t0, t1 = 2460676.5, 2461041.5
    natal = G.natal_chart(state_case("reference"), GEO)
    for x in range(1, 13):
        r = G.double_transit_spans(natal, GEO, x, "lagna", "x", t0, t1)
        check_list(c, "V-GO3-03 x %d" % x, r["spans"], _expected(c, V_GO3_03.get(x, [])), _vaya_tol, t0, t1)
    c.eq("V-GO3-04 targets x", G.double_transit_targets(natal, 11, "lagna", "x"), [S("Ta")])
    c.eq("V-GO3-04 targets xOrLordSign (Venus in Le)", G.double_transit_targets(natal, 11, "lagna", "xOrLordSign"),
         [S("Ta"), S("Le")])
    r = G.double_transit_spans(natal, GEO, 11, "lagna", "xOrLordSign", t0, t1)
    check_list(c, "V-GO3-04 reference xOrLordSign", r["spans"], _expected(c, [("t0", "2025-05-14T17:06Z")]),
               _vaya_tol, t0, t1)
    c.eq("V-GO3-04 echo", (r["variant"], r["unverified"], r["source"]), ("xOrLordSign", True, G.GO3_SOURCE))
    # GO §4.1: the strict reading (both relate to one common target) gives [16:15, 17:06): the vector pins the choice
    go1 = G.transit_sign_spans(GEO, None, ["Ju", "Sa"], t0, t1)
    ju, sa = spans_of(go1, "Ju")["signs"], spans_of(go1, "Sa")["signs"]
    strict = []
    for target in (S("Ta"), S("Le")):
        strict += G.interval_double_transit([target], ju, sa)
    check_list(c, "V-GO3-04 strict reading", sorted(strict, key=lambda sp: sp["start"]),
               _expected(c, [("2025-03-29T16:15Z", "2025-05-14T17:06Z")]), _vaya_tol, t0, t1)
    polar = G.natal_chart(state_case("polar"), GEO)
    c.eq("V-GO3-04 polar targets", [G.double_transit_targets(polar, 11, "lagna", v) for v in G.VARIANT_NAMES],
         [[S("Ta")], [S("Ta")]])
    for variant in G.VARIANT_NAMES:
        r = G.double_transit_spans(polar, GEO, 11, "lagna", variant, t0, t1)
        check_list(c, "V-GO3-04 polar %s" % variant, r["spans"],
                   _expected(c, [("2025-03-29T16:15Z", "2025-05-14T17:06Z")]), _vaya_tol, t0, t1)
    c.done()


def test_go3_unknown_time():
    """V-GO3-05: the unknownTime state ('lagna' refused; 'moon' x 6 'x' equals the reference chart's V-GO3-03 Sg;
    'moon' x 11 'xOrLordSign' equals V-GO3-04's [t0, 2025-05-14T17:06Z)); Chennai 1980-03-16 with an unknown time,
    'moon' refused with the Moon message."""
    c = Checker("GO §6.3 V-GO3-05")
    t0, t1 = 2460676.5, 2461041.5
    st = STATES["unknownTime"]
    place = st["input"]["place"]
    c.eq("fixture timeKnown", st["input"]["timeKnown"], False)
    d = st["input"]["dateTime"]
    natal, analysis = unknown_natal((d["year"], d["month"], d["day"]), place, place["tz"])
    c.eq("timeKnown", natal["timeKnown"], False)
    ctx = analysis["ctx"]
    for label, got, exp in (("working moment", ctx["W"], st["engine"]["jdUt"]),
                            ("U0", ctx["U0"], st["engine"]["window"]["start"]),
                            ("U1", ctx["U1"], st["engine"]["window"]["end"])):
        c.close("%s = the fixture's (s)" % label, (got - exp) / SEC, 0.0, 1e-3)
    c.eq("Moon in Cn all day, unlisted", ([g["value"] for g in analysis["moonSigns"]],
                                          "bodies.Mo.sign" in natal["indeterminate"]), ([S("Cn")], False))
    c.eq("Venus in Le all day, unlisted", (transits.c_sign(natal["lons"]["Ve"]),
                                           "bodies.Ve.sign" in natal["indeterminate"]), (S("Le"), False))
    c.eq("'lagna' refused", refused(G.double_transit_spans, natal, GEO, 6, "lagna", "x", t0, t1),
         ("INVALID_INPUT", G.MSG_LAGNA))
    reference = G.natal_chart(state_case("reference"), GEO)
    c.eq("'moon' x 6 'x' = the reference chart's Sg reply",
         G.double_transit_spans(natal, GEO, 6, "moon", "x", t0, t1),
         G.double_transit_spans(reference, GEO, 6, "lagna", "x", t0, t1))
    r = G.double_transit_spans(natal, GEO, 11, "moon", "xOrLordSign", t0, t1)
    check_list(c, "'moon' x 11 'xOrLordSign'", r["spans"], _expected(c, [("t0", "2025-05-14T17:06Z")]), _vaya_tol,
               t0, t1)
    natal2, analysis2 = unknown_natal((1980, 3, 16), place, place["tz"])
    c.eq("1980-03-16: the Moon Aq -> Pi", [g["value"] for g in analysis2["moonSigns"]], [S("Aq"), S("Pi")])
    c.eq("1980-03-16: 'moon' refused", refused(G.double_transit_spans, natal2, GEO, 1, "moon", "x", t0, t1),
         ("INVALID_INPUT", G.MSG_MOON))
    c.eq("1980-03-16: 'lagna' refused", refused(G.double_transit_spans, natal2, GEO, 1, "lagna", "x", t0, t1),
         ("INVALID_INPUT", G.MSG_LAGNA))
    c.done()


def test_go3_unknown_time_lord():
    """GO §4.2 step 3, third row (derived: the dates are COMPUTED by unknown_time, the reference place). On 1987-08-17
    the Moon stays in Ta and the Sun moves Cn -> Le, so with the Moon as reference x = 4 (Le, Sun's sign) under
    'xOrLordSign' is refused with the lord message naming Su, and the same x under 'x' answers. On 1987-08-18 the Moon
    stays in Ta and Venus changes sign: x = 1 (Ta, Venus's) is refused naming Ve."""
    c = Checker("GO §4.2 step 3 lord refusal")
    t0, t1 = 2460676.5, 2461041.5
    place = STATES["unknownTime"]["input"]["place"]
    for ymd, lord, x in (((1987, 8, 17), "Su", 4), ((1987, 8, 18), "Ve", 1)):
        natal, analysis = unknown_natal(ymd, place, place["tz"])
        c.eq("%s: the Moon in Ta all day" % (ymd,), [g["value"] for g in analysis["moonSigns"]], [S("Ta")])
        c.eq("%s: bodies.%s.sign listed" % (ymd, lord), "bodies.%s.sign" % lord in natal["indeterminate"], True)
        c.eq("%s: x %d is %s's sign" % (ymd, x, lord), G.SIGN_LORD[(S("Ta") + x - 1) % 12], lord)
        c.eq("%s: 'xOrLordSign' refused" % (ymd,),
             refused(G.double_transit_spans, natal, GEO, x, "moon", "xOrLordSign", t0, t1),
             ("INVALID_INPUT", G.MSG_LORD % lord))
        c.eq("%s: 'x' answers" % (ymd,), G.double_transit_spans(natal, GEO, x, "moon", "x", t0, t1)["variant"], "x")
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# GO §6.4 GO5
# ---------------------------------------------------------------------------------------------------------------------


def contacts_at(s, body, lon, t0, t1):
    return G.transit_contacts_at(s, None, [body], [{"point": "Su", "lon": lon}], t0, t1)


def check_contacts(c, vid, got, exp, tols):
    """[(motion, pass)] exact, instants each within its tolerance (seconds)."""
    c.eq(vid + " motions and passes", [(g["motion"], g["pass"]) for g in got], [(e[0], e[1]) for e in exp])
    for i, (g, e, tol) in enumerate(zip(got, exp, tols)):
        near(c, "%s contact %d" % (vid, i + 1), g["jdUt"], e[2], tol)


def test_go5_published():
    """V-GO5-01 .. 04 (PAC-NL26, VAYA, Drik Panchang): motions, passes and instants at GO §6.4's tolerances; the
    informational SE − PAC differences reproduced to the second; the lookback crossings the vectors name."""
    c = Checker("GO §6.4 V-GO5-01 .. 04")
    t0, t1 = 2461041.5, 2461406.5  # [2026-01-01T00:00Z, 2027-01-01T00:00Z)
    c.eq("2026 window", (t0, t1), (_parse("2026-01-01T00:00Z"), _parse("2027-01-01T00:00Z")))
    got = contacts_at(GEO, "Sa", 344.0, t0, t1)
    exp = [("direct", 1, tt(c, "2026-04-23T00:16:21.3")), ("retrograde", 2, tt(c, "2026-11-22T13:59:27.7")),
           ("direct", 3, tt(c, "2026-12-29T07:39:44.8"))]
    check_contacts(c, "V-GO5-01", got, exp, (210, 740, 730))
    c.eq("V-GO5-01 SE − PAC (s, informational)", [round((g["jdUt"] - e[2]) / SEC) for g, e in zip(got, exp)],
         [35, -157, 146])
    c.eq("V-GO5-01 echo", [(g["body"], g["point"], g["pointLon"]) for g in got], [("Sa", "Su", 344.0)] * 3)
    # the lookback (from 2024-11-27): Saturn's 2025 loop turns R on 2025-07-13 at 337.72° (COMPUTED), below 344°
    c.eq("V-GO5-01 lookback from 2024-11-27", ut_date(t0 - 400.0), "2024-11-27")
    loop = spans_of(G.transit_sign_spans(GEO, None, ["Sa"], t0 - 400.0, t0), "Sa")["vakra"]
    c.eq("V-GO5-01 lookback: one R station, 2025-07-13", [ut_date(v["start"]) for v in loop], ["2025-07-13"])
    c.eq("V-GO5-01 lookback: the loop turns at 337.72°",
         abs(astro.body_position(loop[0]["start"], "Sa")["lon"] - 337.72) <= 0.01, True)

    # derived from V-GO5-01 by GO §5.2 step 4: the window cut at 2026-06-01, after pass 1. The lookback holds pass 1,
    # so the two contacts left keep passes 2 and 3 and their instants (the grid is anchored at t0: 1 s).
    cut = contacts_at(GEO, "Sa", 344.0, _parse("2026-06-01T00:00Z"), t1)
    c.eq("V-GO5-01 cut at 2026-06-01: passes", [(g["motion"], g["pass"]) for g in cut],
         [("retrograde", 2), ("direct", 3)])
    for g, full in zip(cut, got[1:]):
        near(c, "V-GO5-01 cut at 2026-06-01: instant", g["jdUt"], full["jdUt"], 1.0)

    m0, m1 = 2461211.5, 2461262.5  # [2026-06-20T00:00Z, 2026-08-10T00:00Z)
    got = contacts_at(GEO, "Me", 90.0, m0, m1)
    check_contacts(c, "V-GO5-02", got, [("direct", 1, tt(c, "2026-06-22T10:01:49.7")),
                                        ("retrograde", 2, tt(c, "2026-07-07T05:17:29.7")),
                                        ("direct", 3, tt(c, "2026-08-05T14:25:25.3"))], (10, 10, 10))
    # the lookback holds Mercury's direct crossing of 90° on 2025-06-22T15:58:46Z (COMPUTED): same motion, run restarts
    ctx = G._Ctx(GEO)

    def arc90(lon):
        return transits.c_arc(lon, 90.0)

    _tr, _st, cr = transits.scan(ctx, "Me", m0 - 400.0, m1, m0, m1, {"arc": arc90})
    before = [x for x in cr["arc"] if x["jdUt"] <= m0 and (x["from"], x["to"]) in ((11, 0), (0, 11))]
    c.eq("V-GO5-02 lookback: one direct contact", [x["motion"] for x in before], ["direct"])
    near(c, "V-GO5-02 lookback contact", before[0]["jdUt"], utc(c, "2025-06-22T15:58:46Z"), 1.0)

    s0, s1 = 2461406.5, 2462137.5  # [2027-01-01T00:00Z, 2029-01-01T00:00Z)
    got = contacts_at(GEO, "Sa", 0.0, s0, s1)
    c.eq("V-GO5-03 motions and passes", [(g["motion"], g["pass"]) for g in got],
         [("direct", 1), ("retrograde", 2), ("direct", 3)])
    c.eq("2027-06-03 printed in GO §6", "2027-06-03" in SPEC, True)
    c.eq("V-GO5-03 pass 1 on IST date 2027-06-03 (DRIK-SA-SIGN-DATES)", ist_date(got[0]["jdUt"]), "2027-06-03")
    near(c, "V-GO5-03 pass 2", got[1]["jdUt"], utc(c, "2027-10-20T01:43Z"), 180)
    near(c, "V-GO5-03 pass 3", got[2]["jdUt"], utc(c, "2028-02-23T13:54Z"), 180)
    for g, stamp in zip(got, ("2027-06-02T23:58:14Z", "01:42:08Z", "13:53:56Z")):
        full = stamp if "T" in stamp else ut_date(g["jdUt"]) + "T" + stamp
        c.eq("%s printed in GO §6" % stamp, stamp in SPEC, True)
        near(c, "V-GO5-03 SE (COMPUTED) %s" % full, g["jdUt"], _parse(full), 1.0)

    got = contacts_at(GEO, "Sa", 350.50, t0, t1)
    exp = [("direct", 1, tt(c, "2026-07-22T01:00:23.0")), ("retrograde", 2, tt(c, "2026-07-31T13:04:39.3"))]
    check_contacts(c, "V-GO5-04 350.50", got, exp, (3000, 3000))
    c.eq("V-GO5-04 SE − PAC (s, informational)", [round((g["jdUt"] - e[2]) / SEC) for g, e in zip(got, exp)],
         [600, -639])
    c.eq("V-GO5-04 350.53: no contact", contacts_at(GEO, "Sa", 350.53, t0, t1), [])
    later = contacts_at(GEO, "Sa", 350.50, t0, _parse("2027-06-01T00:00Z"))
    c.eq("V-GO5-04 pass 3 at 350.50 falls on 2027-03-15 (SE)", [(later[2]["pass"], ut_date(later[2]["jdUt"]))],
         [(3, "2027-03-15")])
    c.done()


def test_go5_unknown_time():
    """V-GO5-05: the unknownTime state, Jupiter against the Moon's two day-range edges over [1990-06-01, 1992-01-01);
    'As' refused with GO §5.1's message. The edges are the chart's own (GO §6.4: "the test reads the chart's own"):
    norm(arcs.Mo.lo) and norm(arcs.Mo.hi) at the window's U0 and U1. GO §6.4 prints 106.469910° and 118.385384°, the
    Moon's longitudes at 1987-08-22T18:30 and 1987-08-23T18:30 read as UT; the chart's window is in UT1 (UT1 − UTC =
    −0.455 s then), which puts the edges 0.23″ lower. Both readings are checked: the printed figures at the UT-read
    instants to 1e-6°, the chart's own edges within the Moon's motion in 1 s of them."""
    c = Checker("GO §6.4 V-GO5-05")
    st = STATES["unknownTime"]
    place = st["input"]["place"]
    d = st["input"]["dateTime"]
    natal, analysis = unknown_natal((d["year"], d["month"], d["day"]), place, place["tz"])
    t0, t1 = 2448043.5, 2448622.5
    c.eq("window", (t0, t1), (_parse("1990-06-01T00:00Z"), _parse("1992-01-01T00:00Z")))
    c.eq("'As' refused", refused(G.transit_contacts, natal, GEO, ["Ju"], ["As"], t0, t1),
         ("INVALID_INPUT", G.MSG_AS))
    points = G.natal_points(natal, ["Mo"])
    lo, hi = astro.norm(analysis["arcs"]["Mo"]["lo"]), astro.norm(analysis["arcs"]["Mo"]["hi"])
    c.eq("two edges, ascending", [(p["point"], p["lon"]) for p in points], [("Mo", lo), ("Mo", hi)])
    moon_per_s = 13.5 / 86400  # the Moon's speed bound here, degrees per second
    for printed, utc_stamp, got in (("106.469910", (1987, 8, 22, 18.5), lo), ("118.385384", (1987, 8, 23, 18.5), hi)):
        c.eq("%s printed in GO §6.4" % printed, printed in SPEC, True)
        c.close("printed edge %s = λ_Mo at %s read as UT" % (printed, utc_stamp),
                astro.body_position(swe.julday(*utc_stamp), "Mo")["lon"], float(printed), 5e-7)
        c.close("chart edge within the Moon's motion in 1 s of %s" % printed, got, float(printed), moon_per_s)
    got = G.transit_contacts(natal, GEO, ["Ju"], ["Mo"], t0, t1)["contacts"]
    exp = [(lo, "direct", 1, "1990-10-13T21:18:54Z"), (lo, "retrograde", 2, "1991-01-16T16:10:37Z"),
           (lo, "direct", 3, "1991-06-08T10:12:27Z"), (hi, "direct", 1, "1991-08-07T00:43:22Z")]
    c.eq("contacts in order", [(g["point"], g["pointLon"], g["motion"], g["pass"]) for g in got],
         [("Mo", e[0], e[1], e[2]) for e in exp])
    for g, e in zip(got, exp):
        near(c, "contact %s" % e[3], g["jdUt"], utc(c, e[3]), 60)
    # Jupiter's stations: R 1990-11-30T04:40:40Z at 109.862°, D 1991-03-30T13:15:42Z at 99.810°
    rec = spans_of(G.transit_sign_spans(GEO, None, ["Ju"], t0, t1), "Ju")
    c.eq("the next loop opens after the last contact", [v["start"] > got[-1]["jdUt"] for v in rec["vakra"]],
         [False, True])
    for side, stamp, lon in (("start", "1990-11-30T04:40:40Z", 109.862), ("end", "1991-03-30T13:15:42Z", 99.810)):
        near(c, "Jupiter station %s" % stamp, rec["vakra"][0][side], utc(c, stamp), 60)
        c.close("Jupiter station longitude %s" % stamp, astro.body_position(rec["vakra"][0][side], "Ju")["lon"], lon,
                5e-4)
    c.eq("the lower edge inside the loop, the upper above it", 99.810 < lo < 109.862 < hi, True)
    c.done()


def test_go5_true_node_run():
    """V-GO5-06: the true node (alwaysRetrograde true and false), Rāhu over P = 351.428114°: seven contacts, passes 1 to
    7, within 60 s, and no other crossing of P in [2022-11-27, 2024-06-01) (the whole lookback)."""
    c = Checker("GO §6.4 V-GO5-06")
    t0, t1 = 2460310.5, 2460462.5  # [2024-01-01T00:00Z, 2024-06-01T00:00Z)
    c.eq("window", (t0, t1), (_parse("2024-01-01T00:00Z"), _parse("2024-06-01T00:00Z")))
    p = 351.428114
    c.eq("351.428114 printed in GO §6.4", "351.428114" in SPEC, True)
    stamps = ["2024-03-22T23:50:55.9Z", "2024-04-01T02:46:39.1Z", "2024-04-03T11:21:50.5Z", "2024-04-06T05:44:10.6Z",
              "2024-04-09T23:29:25.1Z", "2024-04-19T23:12:50.5Z", "2024-04-24T12:30:12.6Z"]
    exp = [("retrograde" if i % 2 == 0 else "direct", i + 1, utc(c, x)) for i, x in enumerate(stamps)]
    for always in (True, False):
        s = G.settings({"core.nodes.type": "true", "core.nodes.alwaysRetrograde": always})
        check_contacts(c, "alwaysRetrograde %s" % always, contacts_at(s, "Ra", p, t0, t1), exp, (60,) * 7)
        ctx = G._Ctx(s)

        def arc(lon):
            return transits.c_arc(lon, p)

        _tr, _st, cr = transits.scan(ctx, "Ra", t0 - 400.0, t1, t0, t1, {"arc": arc})
        c.eq("lookback from 2022-11-27", ut_date(t0 - 400.0), "2022-11-27")
        c.eq("alwaysRetrograde %s: the seven are every crossing of P in the scan" % always,
             len([x for x in cr["arc"] if (x["from"], x["to"]) in ((11, 0), (0, 11))]), 7)
    # GO §1 / §2.2 vakra of the true node (derived from the run above): Rāhu moves direct between pass 2
    # (2024-04-01T02:46Z) and pass 3 (2024-04-03T11:21Z). From t0 = 2024-04-02T00:00Z, alwaysRetrograde true keeps the
    # node retrograde over the whole window, with no station; false opens it direct, so its first vakra span starts at
    # a station after t0.
    d0 = _parse("2024-04-02T00:00Z")
    always = G.transit_sign_spans(G.settings({"core.nodes.type": "true"}), None, ["Ra", "Ke"], d0, t1)
    for r in always["spans"]:
        c.eq("true %s, alwaysRetrograde true: vakra [[t0, t1)]" % r["body"], r["vakra"], [{"start": d0, "end": t1}])
    off = G.transit_sign_spans(TRUE_NODES, None, ["Ra", "Ke"], d0, t1)
    for r in off["spans"]:
        c.eq("true %s, alwaysRetrograde false: opens direct" % r["body"], d0 < r["vakra"][0]["start"] < t1, True)
        c.eq("true %s, alwaysRetrograde false: several stations" % r["body"], len(r["vakra"]) > 1, True)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# GO §6.5 edge cases
# ---------------------------------------------------------------------------------------------------------------------


def test_dst_and_birth_instant():
    """V-GO-D-01: America/New_York 2021-11-07 01:30:00 (the repeated hour). Without offsetChoice the natal chart is
    TIME_UNRESOLVED, so GO3 and GO5 cannot answer; GO1 and GO2 read no birth instant (the place only) and answer. With
    either offset the chart is that instant's and GO3 and GO5 answer. V-GO-D-02 (INV-GO1-3): under geocentric
    positions GO1 and GO2 are the same at every place; topocentric GO1 reads the place."""
    c = Checker("GO §6.5 V-GO-D-01, 02")
    t0, t1 = 2460676.5, 2461041.5
    inp = {"dateTime": {"year": 2021, "month": 11, "day": 7, "hour": 1, "minute": 30, "second": 0},
           "place": NEW_YORK, "offsetChoice": None}
    off = zone_offset("America/New_York")
    c.eq("the wall time occurs twice", ti.resolve_offsets(off, ti.midnight_ms((2021, 11, 7)) + 5400000), [-240, -300])
    c.eq("no offsetChoice: TIME_UNRESOLVED", (refused(G.birth_case, inp, off) or ("",))[0], "TIME_UNRESOLVED")
    c.eq("an offset not offered: TIME_UNRESOLVED",
         (refused(G.birth_case, dict(inp, offsetChoice={"offsetMinutes": -270}), off) or ("",))[0], "TIME_UNRESOLVED")
    place = {"lat": NEW_YORK["lat"], "lon": NEW_YORK["lon"], "alt": 10.0}
    go1 = G.transit_sign_spans(GEO, place, ["Ju", "Sa"], t0, t1)
    go2 = G.gocara_aspect_spans(GEO, place, "Sa", S("Le"), t0, t1)
    charts = []
    for o in (-240, -300):
        case = G.birth_case(dict(inp, offsetChoice={"offsetMinutes": o}), off)
        c.close("offset %d: the chart's instant (s)" % o, (case["jd_ut"] - ti.clock_jd_ut(
            ti.midnight_ms((2021, 11, 7)) + 5400000 - o * 60000)) / SEC, 0.0, 0.0)
        natal = G.natal_chart(case, GEO)
        charts.append(natal)
        r3 = G.double_transit_spans(natal, GEO, 1, "lagna", "x", t0, t1)
        r5 = G.transit_contacts(natal, GEO, ["Sa"], ["As", "Mo"], t0, t1)
        c.eq("offset %d: GO3 and GO5 answer" % o, (r3["variant"], isinstance(r5["contacts"], list)), ("x", True))
        c.eq("offset %d: GO1 unchanged" % o, G.transit_sign_spans(GEO, natal["place"], ["Ju", "Sa"], t0, t1), go1)
        c.eq("offset %d: GO2 unchanged" % o, G.gocara_aspect_spans(GEO, natal["place"], "Sa", S("Le"), t0, t1), go2)
    c.eq("the two charts are an hour apart (the Lagna moves)", abs(charts[0]["lagna"] - charts[1]["lagna"]) > 5.0, True)
    for name in ("reference", "polar"):
        p = state_case(name)
        c.eq("geocentric GO1 at the %s place" % name,
             G.transit_sign_spans(GEO, {"lat": p["lat"], "lon": p["lon"], "alt": p["alt"]}, ["Ju", "Sa"], t0, t1), go1)
        c.eq("geocentric GO2 at the %s place" % name,
             G.gocara_aspect_spans(GEO, {"lat": p["lat"], "lon": p["lon"], "alt": p["alt"]}, "Sa", S("Le"), t0, t1),
             go2)
    m0, m1 = 2461211.5, 2461262.5
    topo = [G.transit_sign_spans(TOPO, pl, ["Mo"], m0, m1) for pl in (place, BENCH_PLACE)]
    c.eq("topocentric GO1 reads the place", topo[0] != topo[1], True)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# GO §2.4, §5.5 invariants on the bench chart (V-GO-D-03)
# ---------------------------------------------------------------------------------------------------------------------


INVARIANT_SETTINGS = (("default", GEO), ("true nodes, alwaysRetrograde false", TRUE_NODES), ("topocentric", TOPO),
                      ("TRUE_PUSHYA", PUSHYA))


def test_invariants_against_the_ledger():
    """V-GO-D-03: the bench chart, 36 months, the nine grahas, under the default settings, true nodes, topocentric
    positions and TRUE_PUSHYA. INV-GO1-1: span ends, from/to/motion and vakra boundaries equal transit_ledger's sign and
    station events bit for bit. INV-GO1-2: the spans tile [t0, t1) and step ±1 sign in the direction enteredBy names.
    INV-GO5-1: the contacts with P = 30k (k = 0..11) equal the ledger's sign crossings within 1 ms, motions included.
    vakra: [] for Su and Mo; [[t0, t1)] for the nodes under alwaysRetrograde and for mean nodes."""
    c = Checker("GO §2.4, §5.5 INV-GO1-1/2, INV-GO5-1")
    case = bench_case()
    t0 = case["jd_ut"]
    t1 = t0 + 1095.75
    place = {"lat": case["lat"], "lon": case["lon"], "alt": case["alt"]}
    for name, s in INVARIANT_SETTINGS:
        led = transits.transit_ledger(case, t0, t1, s)
        go1 = G.transit_sign_spans(s, place, NINE, t0, t1)
        c.eq("%s: CANON order" % name, [r["body"] for r in go1["spans"]], NINE)
        c.eq("%s: basis" % name, go1["basis"], {"ayanamsa": s["core.ayanamsa.mode"], "nodes": s["core.nodes.type"],
                                                "topocentric": s["core.positions.topocentric"]})
        for r in go1["spans"]:
            b, sp = r["body"], r["signs"]
            ev = [e for e in led["events"] if e["body"] == b and e["kind"] == "sign"]
            c.eq("%s %s: ends = ledger sign events (bit for bit)" % (name, b), [x["end"] for x in sp[:-1]],
                 [e["jdUt"] for e in ev])
            c.eq("%s %s: from, to, motion" % (name, b),
                 [(sp[i]["sign"], sp[i + 1]["sign"], sp[i]["leftBy"], sp[i + 1]["enteredBy"])
                  for i in range(len(sp) - 1)],
                 [(e["from"], e["to"], e["motion"], e["motion"]) for e in ev])
            tiled = all(sp[i]["start"] == sp[i - 1]["end"] for i in range(1, len(sp)))
            c.eq("%s %s: tiles [t0, t1)" % (name, b), (sp[0]["start"], sp[-1]["end"], tiled), (t0, t1, True))
            c.eq("%s %s: open ends only at the window" % (name, b),
                 [x["enteredBy"] == "open" for x in sp] + [x["leftBy"] == "open" for x in sp],
                 [i == 0 for i in range(len(sp))] + [i == len(sp) - 1 for i in range(len(sp))])
            c.eq("%s %s: ±1 sign in the direction named" % (name, b),
                 [(sp[i]["sign"] - sp[i - 1]["sign"]) % 12 for i in range(1, len(sp))],
                 [1 if sp[i]["enteredBy"] == "direct" else 11 for i in range(1, len(sp))])
            stations = [e["jdUt"] for e in led["events"] if e["body"] == b and e["kind"] == "station"]
            inner = sorted({t for v in r["vakra"] for t in (v["start"], v["end"]) if t0 < t < t1})
            c.eq("%s %s: vakra boundaries = ledger stations" % (name, b), inner, stations)
            init = next(x for x in led["initial"] if x["body"] == b)["retrograde"]
            c.eq("%s %s: vakra opens at t0 iff the ledger starts retrograde" % (name, b),
                 bool(r["vakra"]) and r["vakra"][0]["start"] == t0, init)
            if b in ("Su", "Mo"):
                c.eq("%s %s: vakra []" % (name, b), r["vakra"], [])
            if b in ("Ra", "Ke") and (s["core.nodes.alwaysRetrograde"] or s["core.nodes.type"] == "mean"):
                c.eq("%s %s: vakra [[t0, t1)]" % (name, b), r["vakra"], [{"start": t0, "end": t1}])
        pts = [{"point": "Su", "lon": 30.0 * k} for k in range(12)]
        contacts = G.transit_contacts_at(s, place, NINE, pts, t0, t1)
        for b in NINE:
            got = sorted((x["jdUt"], x["motion"]) for x in contacts if x["body"] == b)
            ev = [(e["jdUt"], e["motion"]) for e in led["events"] if e["body"] == b and e["kind"] == "sign"]
            c.eq("%s %s: contacts at 30k = sign crossings (count, motions)" % (name, b),
                 [m for _t, m in got], [m for _t, m in ev])
            c.eq("%s %s: within 1 ms" % (name, b),
                 [abs(g[0] - e[0]) <= 1.0 / 86400000 for g, e in zip(got, ev)], [True] * len(ev))
    c.done()


def test_pass_invariants():
    """INV-GO5-2: for Ma-Sa under geocentric positions pass <= 3 and pass 2 is retrograde; Su, Mo and the mean nodes
    pass 1. Each run alternates and opens with pass 1. INV-GO5-3: the contacts inside (t0, t1) do not depend on the
    lookback (a scan of [t0, t1] alone finds the same instants, less the contact at t0 of GO §5.2 step 5), and passes
    do not depend on t1. The order of GO §5.2 step 6. Run on the bench chart's 36 months against its ten natal
    points."""
    c = Checker("GO §5.5 INV-GO5-2, 3")
    case = bench_case()
    t0 = case["jd_ut"]
    t1 = t0 + 1095.75
    natal = G.natal_chart(case, GEO)
    got = G.transit_contacts(natal, GEO, NINE, list(G.POINTS), t0, t1)["contacts"]
    c.eq("contacts found", len(got) > 50, True)
    for b in ("Ma", "Me", "Ju", "Ve", "Sa"):
        mine = [x for x in got if x["body"] == b]
        c.eq("%s: pass <= 3" % b, max([x["pass"] for x in mine] + [1]) <= 3, True)
        c.eq("%s: pass 2 is retrograde" % b, {x["motion"] for x in mine if x["pass"] == 2} <= {"retrograde"}, True)
    for b in ("Su", "Mo"):
        c.eq("%s: pass 1" % b, {x["pass"] for x in got if x["body"] == b}, {1})
    # the mean nodes move about 58° in 36 months and, retrograde at birth, leave their own natal points at t0 (counted,
    # not listed: GO §5.2 step 5); over a nodal cycle (19 years) each of them crosses every one of the ten points
    for b in ("Ra", "Ke"):
        c.eq("%s: pass 1 in 36 months" % b, {x["pass"] for x in got if x["body"] == b} <= {1}, True)
        cycle = G.transit_contacts(natal, GEO, [b], list(G.POINTS), t0, t0 + 19 * 365.25)["contacts"]
        c.eq("%s: over 19 years every point, retrograde, pass 1" % b,
             ({x["point"] for x in cycle} == set(G.POINTS), {(x["motion"], x["pass"]) for x in cycle}),
             (True, {("retrograde", 1)}))
    c.eq("order: jdUt, body, point, pointLon", got, sorted(got, key=lambda x: (
        x["jdUt"], NINE.index(x["body"]), G.POINTS.index(x["point"]), x["pointLon"])))
    for b in NINE:
        for p in G.POINTS:
            run = [x for x in got if x["body"] == b and x["point"] == p]
            for prev, x in zip(run, run[1:]):
                if x["pass"] > 1:
                    c.eq("%s/%s: a later pass alternates" % (b, p),
                         (x["pass"] - prev["pass"], x["motion"] != prev["motion"]),
                         (1, True))
    shorter = G.transit_contacts(natal, GEO, NINE, list(G.POINTS), t0, t1 - 300.0)["contacts"]
    same = [x for x in got if x["jdUt"] < t1 - 300.0 - 1.0]
    c.eq("passes do not depend on t1", [(x["body"], x["point"], x["pass"], x["motion"]) for x in shorter[:len(same)]],
         [(x["body"], x["point"], x["pass"], x["motion"]) for x in same])
    ctx = G._Ctx(GEO)
    for p in G.natal_points(natal, list(G.POINTS)):
        for b in ("Ju", "Sa"):
            def arc(lon, b0=p["lon"]):
                return transits.c_arc(lon, b0)
            tr, st, cr = transits.scan(ctx, b, t0, t1, t0, t1, {"arc": arc})
            # less the departure of GO §5.2 step 5
            departure = _departure(tr, st, cr["arc"], p["lon"], t0)
            alone = [x["jdUt"] for x in cr["arc"] if (x["from"], x["to"]) in ((11, 0), (0, 11)) and t0 < x["jdUt"] < t1
                     and x is not departure]
            c.eq("%s/%s: instants without the lookback" % (b, p["point"]), alone,
                 [x["jdUt"] for x in got if x["body"] == b and x["point"] == p["point"]])
    c.done()


def _departure(tr, stations, crossings, lon, t0):
    """GO §5.2 step 5 (F2, F3): the departure among one arc scan's crossings, or None. When the body is on P at t0 bit
    for bit, its first crossing at P after t0, if retrograde and before its first located station after t0."""
    if tr.lon(t0) != lon:
        return None
    first = next((x for x in crossings if (x["from"], x["to"]) in ((11, 0), (0, 11)) and x["jdUt"] > t0), None)
    next_station = min((t for t, _kind in stations if t > t0), default=float("inf"))
    if first is not None and first["motion"] == "retrograde" and first["jdUt"] < next_station:
        return first
    return None


def test_contact_at_t0():
    """INV-GO5-4 (GO §5.2 step 5, §5.5, F2, F3, D9) on the bench chart under the settings of the invariants
    (GO §7.2): with t0 the chart instant, each graha's natal longitude equals its position at t0 bit for bit, and no
    graha has a listed contact with its own natal point within 1 s after t0. Under geocentric positions the scan does
    have a departure just after t0 for each body moving retrograde at t0 (Ma, Me, Ju and Sa, retrograde at birth, and
    the mean nodes): it is counted, so the first listed contact of each of the four with its natal point is direct with
    pass 3."""
    c = Checker("GO §5.5 INV-GO5-4")
    case = bench_case()
    t0 = case["jd_ut"]
    t1 = t0 + 1095.75
    for name, s in INVARIANT_SETTINGS:
        natal = G.natal_chart(case, s)
        ctx = G._Ctx(s, natal["place"])
        c.eq("%s: natal longitudes = positions at t0 (bit for bit)" % name,
             [ctx.position(b, t0)[0] for b in NINE], [natal["lons"][b] for b in NINE])
        own = [x for x in G.transit_contacts(natal, s, NINE, NINE, t0, t1)["contacts"] if x["body"] == x["point"]]
        c.eq("%s: no contact with its own natal point within 1 s after t0" % name,
             [x for x in own if x["jdUt"] - t0 <= SEC], [])
        if s["core.positions.topocentric"]:
            continue
        retro = [b for b in ("Ma", "Me", "Ju", "Ve", "Sa") if ctx.motion_speed(b, t0) < 0]
        c.eq("%s: Ma, Me, Ju and Sa retrograde at birth" % name, retro, ["Ma", "Me", "Ju", "Sa"])
        movers = retro + (["Ra", "Ke"] if s["core.nodes.type"] == "mean" else [])
        for b in movers:
            def arc(lon, b0=natal["lons"][b]):
                return transits.c_arc(lon, b0)
            tr, st, cr = transits.scan(ctx, b, t0 - G.LOOKBACK_DAYS, t1, t0, t1, {"arc": arc})
            d = _departure(tr, st, cr["arc"], natal["lons"][b], t0)
            c.eq("%s %s: the scan has the departure just after t0" % (name, b),
                 None if d is None else (d["from"], d["to"], d["jdUt"] - t0 <= SEC), (0, 11, True))
        for b in retro:
            first = next(x for x in own if x["body"] == b)
            c.eq("%s %s: the next contact is direct, pass 3" % (name, b), (first["motion"], first["pass"]),
                 ("direct", 3))
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# GO §4.3 elementary intervals: the brute force on 20 generated charts (GO §7.2)
# ---------------------------------------------------------------------------------------------------------------------


def _in(j, k, targets):
    """GO §4.3 step 3 with GO §3.1's relation sets (written here from the text, not from gocara_relation)."""
    ju = any(j in {(t - o) % 12 for o in (0, 4, 6, 8)} for t in targets)
    sa = any(k in {(t - o) % 12 for o in (0, 2, 6, 9)} for t in targets)
    return ju and sa


def test_brute_force_on_generated_charts():
    """GO §4.3 / §7.2: on 20 generated charts (gen_cases.random_case, seed 2026), for every x, both references and both
    variants, the GO3 spans equal the maximal unions of the elementary intervals [B_i, B_i+1) of Jupiter's and Saturn's
    span ends whose midpoint satisfies GO §4.3 step 3, with the two signs read from the ephemeris at the midpoint. The
    window is the dump's, [jd_ut, jd_ut + 730.5). The algebra (interval_double_transit) runs on the chart's GO1 spans
    for all 48 requests; the public entry double_transit_spans, which scans Jupiter and Saturn again, is held to the
    same answer for one x per chart (x = chart index mod 12 + 1) under both references and variants."""
    c = Checker("GO §4.3 brute force, 20 charts")
    rng = random.Random(2026)
    cases = [gen_cases.random_case(rng, i) for i in range(20)]
    checked = with_spans = entries = 0
    for n, case in enumerate(cases):
        t0 = case["jd_ut"]
        t1 = t0 + G.DUMP_WINDOW_DAYS
        natal = G.natal_chart(case, GEO)
        go1 = G.transit_sign_spans(GEO, natal["place"], ["Ju", "Sa"], t0, t1)
        ju, sa = spans_of(go1, "Ju")["signs"], spans_of(go1, "Sa")["signs"]
        cuts = sorted({x for sp in ju + sa for x in (sp["start"], sp["end"])})
        mids = []
        for a, b in zip(cuts, cuts[1:]):
            m = (a + b) / 2.0
            j = transits.c_sign(astro.body_position(m, "Ju")["lon"])
            k = transits.c_sign(astro.body_position(m, "Sa")["lon"])
            mids.append((a, b, j, k))
        for reference in G.REFERENCES:
            for variant in G.VARIANT_NAMES:
                for x in range(1, 13):
                    targets = G.double_transit_targets(natal, x, reference, variant)
                    want = []
                    for a, b, j, k in mids:
                        if _in(j, k, targets):
                            if want and want[-1][1] == a:
                                want[-1] = (want[-1][0], b)
                            else:
                                want.append((a, b))
                    got = [(sp["start"], sp["end"]) for sp in G.interval_double_transit(targets, ju, sa)]
                    c.eq("%s %s %s x %d" % (case["id"], reference, variant, x), got, want)
                    checked += 1
                    with_spans += bool(got)
                    if x == n % 12 + 1:
                        entry = G.double_transit_spans(natal, GEO, x, reference, variant, t0, t1)["spans"]
                        c.eq("%s %s %s x %d: the public entry" % (case["id"], reference, variant, x),
                             [(sp["start"], sp["end"]) for sp in entry], want)
                        entries += 1
    c.eq("960 requests checked, 80 through the entry", (checked, entries), (960, 80))
    c.eq("some with spans", with_spans > 100, True)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# GO §2.1, §3.2, §4.2, §5.1, §5.2: errors and cancellation
# ---------------------------------------------------------------------------------------------------------------------


def test_errors_and_cancellation():
    """Each row of GO §2.1, §3.2, §4.2 and §5.1 with its code, for the four entries and transit_contacts_at; an aborted
    signal gives CANCELLED."""
    c = Checker("GO errors and cancellation")
    t0, t1 = 2460676.5, 2461041.5
    natal = G.natal_chart(state_case("reference"), GEO)
    windows = (((float("nan"), t1), "INVALID_INPUT"), ((t0, float("inf")), "INVALID_INPUT"),
               ((t1, t0), "INVALID_INPUT"), ((t0, t0), "INVALID_INPUT"),
               ((t0, t0 + 120 * 365.25 + 1.0), "DATE_OUT_OF_RANGE"), ((astro.JD_MIN - 1.0, t1), "DATE_OUT_OF_RANGE"),
               ((t0, astro.JD_MAX + 1.0), "DATE_OUT_OF_RANGE"))
    for (a, b), code in windows:
        for name, fn, args in (("GO1", G.transit_sign_spans, (GEO, None, ["Sa"], a, b)),
                               ("GO2", G.gocara_aspect_spans, (GEO, None, "Sa", 0, a, b)),
                               ("GO3", G.double_transit_spans, (natal, GEO, 1, "lagna", "x", a, b)),
                               ("GO5", G.transit_contacts, (natal, GEO, ["Sa"], ["Mo"], a, b)),
                               ("GO5 at", G.transit_contacts_at, (GEO, None, ["Sa"], [{"point": "Su", "lon": 1.0}], a,
                                                                  b))):
            c.eq("%s window (%r, %r)" % (name, a, b), (refused(fn, *args) or ("computed",))[0], code)
    for bodies in ([], NINE + ["Su"], ["Sa", "Sa"], ["Xx"], "Sa", ["As"]):
        c.eq("GO1 bodies %r" % (bodies,), (refused(G.transit_sign_spans, GEO, None, bodies, t0, t1) or ("",))[0],
             "INVALID_INPUT")
        c.eq("GO5 bodies %r" % (bodies,),
             (refused(G.transit_contacts, natal, GEO, bodies, ["Mo"], t0, t1) or ("",))[0], "INVALID_INPUT")
    for body in ("Ma", "Ra", None):
        c.eq("GO2 body %r" % body, (refused(G.gocara_aspect_spans, GEO, None, body, 0, t0, t1) or ("",))[0],
             "INVALID_INPUT")
    for target in (-1, 12, 1.5, True, "3", None, float("nan")):
        c.eq("GO2 targetSign %r" % (target,),
             (refused(G.gocara_aspect_spans, GEO, None, "Ju", target, t0, t1) or ("",))[0], "INVALID_INPUT")
    for x, ref, var in ((0, "lagna", "x"), (13, "lagna", "x"), (1.5, "lagna", "x"), (True, "lagna", "x"),
                        (1, "sun", "x"), (1, "lagna", "lord")):
        c.eq("GO3 (%r, %r, %r)" % (x, ref, var),
             (refused(G.double_transit_spans, natal, GEO, x, ref, var, t0, t1) or ("",))[0], "INVALID_INPUT")
    for pts in ([], list(G.POINTS) + ["Su"], ["Mo", "Mo"], ["Xx"], "Mo"):
        c.eq("GO5 natalPoints %r" % (pts,), (refused(G.transit_contacts, natal, GEO, ["Sa"], pts, t0, t1) or ("",))[0],
             "INVALID_INPUT")
    for lon in (360.0, -0.1, float("nan"), float("inf"), None, True, "1"):
        c.eq("GO5 at lon %r" % (lon,),
             (refused(G.transit_contacts_at, GEO, None, ["Sa"], [{"point": "Su", "lon": lon}], t0, t1) or ("",))[0],
             "INVALID_INPUT")
    c.eq("GO5 at lon 0 and 359.999 accepted", isinstance(G.transit_contacts_at(
        GEO, None, ["Sa"], [{"point": "Su", "lon": 0.0}, {"point": "Su", "lon": 359.999}], t0, t1), list), True)
    stop = transits.Signal(aborted=True)
    for name, fn, args in (("GO1", G.transit_sign_spans, (GEO, None, ["Sa"], t0, t1, stop)),
                           ("GO2", G.gocara_aspect_spans, (GEO, None, "Sa", 0, t0, t1, stop)),
                           ("GO3", G.double_transit_spans, (natal, GEO, 1, "lagna", "x", t0, t1, stop)),
                           ("GO5", G.transit_contacts, (natal, GEO, ["Sa"], ["Mo"], t0, t1, stop)),
                           ("GO5 at", G.transit_contacts_at, (GEO, None, ["Sa"], [{"point": "Su", "lon": 1.0}], t0, t1,
                                                              stop))):
        c.eq("%s aborted" % name, (refused(fn, *args) or ("",))[0], "CANCELLED")
    c.eq("topocentric without a place", (refused(G.transit_sign_spans, TOPO, None, ["Sa"], t0, t1) or ("",))[0],
         "INVALID_INPUT")
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# GO §8 the `transit-spans-ext` section
# ---------------------------------------------------------------------------------------------------------------------

CASE = {"id": "J2000-Ujjain", "jd_ut": 2451545.0, "lat": 23.1765, "lon": 75.7885, "alt": 0.0, "tz_offset_hours": 5.5}


@contextlib.contextmanager
def _dump_scope(case, patch=None):
    """dump.py's frame for one case: its calc patch current and SE's ΔT fixed to the case's (ARCHITECTURE contract)."""
    c = dict(case, delta_t=swe.deltat(case["jd_ut"]))
    if patch is not None:
        c["dump_settings"] = {"calc": patch}
    swe.set_delta_t_userdef(c["delta_t"])
    try:
        with dump_settings.case_scope(c):
            yield c
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)


def _ext(case, patch=None):
    with _dump_scope(case, patch) as c:
        return G.transit_spans_ext(c)


def _public_section(case):
    """GO §8.1 assembled from the public entries (GO1, GO2, GO3, GO5) for the case's requests, in dump.py's frame."""
    with _dump_scope(case) as c:
        s = G.settings()
        t0 = c["jd_ut"]
        t1 = t0 + 730.5
        natal = G.natal_chart(c, s)
        place = natal["place"]
        go1 = G.transit_sign_spans(s, place, NINE, t0, t1)
        aspects = []
        for body in ("Ju", "Sa"):
            for target in (transits.c_sign(natal["lons"]["Mo"]), transits.c_sign(natal["lagna"])):
                r = G.gocara_aspect_spans(s, place, body, target, t0, t1)
                aspects.append({"body": body, "target_sign": target,
                                "occupy": [{"start_jd": x["start"], "end_jd": x["end"]} for x in r["occupy"]],
                                "aspect": [{"start_jd": x["start"], "end_jd": x["end"], "nth": x["nth"]}
                                           for x in r["aspect"]],
                                "tag": r["tag"], "source": r["source"]})
        doubles = []
        for x, reference, variant in ((7, "lagna", "x"), (7, "lagna", "xOrLordSign"), (10, "moon", "x"),
                                      (10, "moon", "xOrLordSign")):
            r = G.double_transit_spans(natal, s, x, reference, variant, t0, t1)
            doubles.append({"x": x, "reference": reference, "variant": variant,
                            "spans": [{"start_jd": sp["start"], "end_jd": sp["end"]} for sp in r["spans"]],
                            "unverified": r["unverified"], "source": r["source"]})
        contacts = G.transit_contacts(natal, s, ["Sa", "Ju", "Ra", "Ke"], list(G.POINTS), t0, t1)["contacts"]
        # GO §8.1 dump order (D10): body (CANON), point (As first), pointLon, then jdUt; the reply is in time order
        contacts = sorted(contacts, key=lambda x: (NINE.index(x["body"]), G.POINTS.index(x["point"]), x["pointLon"],
                                                   x["jdUt"]))
        return {
            "window": {"start_jd": t0, "end_jd": t1},
            "sign_spans": {
                "basis": go1["basis"],
                "spans": [{"body": r["body"],
                           "signs": [{"start_jd": x["start"], "end_jd": x["end"], "sign": x["sign"],
                                      "entered_by": x["enteredBy"], "left_by": x["leftBy"]} for x in r["signs"]],
                           "vakra": [{"start_jd": x["start"], "end_jd": x["end"]} for x in r["vakra"]]}
                          for r in go1["spans"]]},
            "aspect_spans": aspects,
            "double_transit": doubles,
            "contacts": [{"body": x["body"], "point": x["point"], "point_lon": x["pointLon"], "t_jd": x["jdUt"],
                          "motion": x["motion"], "pass": x["pass"]} for x in contacts]}


def test_dump_section():
    """GO §8.1: the keys and their order, the window, GO1 for the nine in CANON order, GO2 with the natal Moon's and
    Lagna's signs (Ju then Sa), GO3's four triples in order, GO5 for Ju Sa Ra Ke against As and the nine in the dump
    order (D10): each part equals the public entries for the same requests, under the case's calc patch and fixed ΔT,
    on J2000 and on 5 generated cases; null when the window with GO5's lookback leaves the range."""
    c = Checker("GO §8.1 transit-spans-ext")
    rng = random.Random(8)
    cases = [CASE] + [gen_cases.random_case(rng, i) for i in range(5)]
    for case in cases:
        out = _ext(case)
        c.eq("%s section keys" % case["id"], list(out), SECTION_KEYS)
        want = _public_section(case)
        for key in SECTION_KEYS:
            c.eq("%s %s = the public entries" % (case["id"], key), out[key], want[key])
        c.eq("%s contacts only of Ju Sa Ra Ke" % case["id"],
             {x["body"] for x in out["contacts"]} <= {"Ju", "Sa", "Ra", "Ke"}, True)
        c.eq("%s the Moon's ~330 sign spans" % case["id"],
             300 < len(out["sign_spans"]["spans"][1]["signs"]) < 340, True)
        c.eq("%s serialises as JSON" % case["id"], json.loads(json.dumps(out, allow_nan=False)) == out, True)
    out = _ext(CASE, {"core": {"ayanamsa": {"mode": "TRUE_PUSHYA"}}})
    c.eq("the calc patch is read", out["sign_spans"]["basis"]["ayanamsa"], "TRUE_PUSHYA")
    c.eq("null near jdUtMin (the lookback leaves the range)", _ext(dict(CASE, jd_ut=astro.JD_MIN + 100.0)), None)
    c.eq("null near jdUtMax", _ext(dict(CASE, jd_ut=astro.JD_MAX - 700.0)), None)
    c.eq("computed with the lookback just inside", list(_ext(dict(CASE, jd_ut=astro.JD_MIN + 400.0)) or {}),
         SECTION_KEYS)
    c.eq("computed with the window just inside", list(_ext(dict(CASE, jd_ut=astro.JD_MAX - 730.5)) or {}),
         SECTION_KEYS)
    c.done()


def test_dump_wiring():
    """dump.py resolves transit-spans-ext to transit_spans_ext with its VARIANTS (GO §8.2), computes it for a plain case
    and nulls it for a calc leaf it does not declare."""
    c = Checker("dump.py transit-spans-ext")
    fn, supported = dump._resolve("transit-spans-ext")
    c.eq("resolved", (fn, supported), (G.transit_spans_ext, tuple(G.VARIANTS["transit-spans-ext"])))
    c.eq("VARIANTS (GO §8.2)", G.VARIANTS["transit-spans-ext"],
         json.loads(re.search(r'`\{"transit-spans-ext": (\[[^\]]+\])\}`', SPEC).group(1)))
    case = dict(CASE, delta_t=swe.deltat(CASE["jd_ut"]))
    externals = {"transit-spans-ext": (fn, supported)}
    out = dump.dump_case(case, externals, dump.core_variants())
    c.eq("computed", list(out["transit-spans-ext"]), SECTION_KEYS)
    patched = dict(case, dump_settings={"calc": {"core": {"declination": {"mode": "eclipticPoint"}}}})
    c.eq("undeclared leaf -> null", dump.dump_case(patched, externals, dump.core_variants())["transit-spans-ext"], None)
    c.done()


def test_tolerance_hook():
    """GO §8.3 through compare.tolerance (the hook found by the registry)."""
    c = Checker("GO §8.3 TOLERANCE")
    compare._HOOKS.clear()
    for path, want in ((["transit-spans-ext", "window", "start_jd"], (1e-5, False)),
                       (["transit-spans-ext", "sign_spans", "spans", 1, "signs", 4, "end_jd"], (1e-5, False)),
                       (["transit-spans-ext", "double_transit", 2, "spans", 0, "start_jd"], (1e-5, False)),
                       (["transit-spans-ext", "contacts", 3, "t_jd"], (1e-5, False)),
                       (["transit-spans-ext", "contacts", 3, "point_lon"], (1e-6, True)),
                       (["transit-spans-ext", "contacts", 3, "pass"], (0.0, False)),
                       (["transit-spans-ext", "aspect_spans", 0, "aspect", 0, "nth"], (0.0, False))):
        c.eq(".".join(str(p) for p in path[1:]), compare.tolerance(path), want)
        c.eq("stats " + ".".join(str(p) for p in path[1:]), compare.tolerance([str(p) for p in path]), want)
    compare._HOOKS.clear()
    c.done()


def test_variant_file():
    """GO §8.2: oracle/variants/transitSpans.json sweeps transit-spans-ext only, with the six patches in order, every
    leaf declared, and every patch computes the section."""
    c = Checker("GO §8.2 variant file")
    v = variants.load_variant(os.path.join(_vec.ORACLE, "variants", "transitSpans.json"))
    c.eq("sections", v["sections"], ["transit-spans-ext"])
    c.eq("patches", v["patches"], [
        {"core": {"nodes": {"type": "true"}}},
        {"core": {"nodes": {"type": "true", "alwaysRetrograde": False}}},
        {"core": {"nodes": {"alwaysRetrograde": False}}},
        {"core": {"positions": {"topocentric": True}}},
        {"core": {"positions": {"topocentric": True}, "nodes": {"type": "true", "alwaysRetrograde": False}}},
        {"core": {"ayanamsa": {"mode": "TRUE_PUSHYA"}}}])
    for i, patch in enumerate(v["patches"]):
        c.eq("patch %d leaves declared" % i,
             [p for p in dump_settings.leaf_paths(patch) if p not in G.VARIANTS["transit-spans-ext"]], [])
        out = _ext(CASE, patch) or {}
        c.eq("patch %d computes" % i, list(out), SECTION_KEYS)
        core = patch["core"]
        c.eq("patch %d basis read from the patch" % i, out.get("sign_spans", {}).get("basis"),
             {"ayanamsa": core.get("ayanamsa", {}).get("mode", "LAHIRI"),
              "nodes": core.get("nodes", {}).get("type", "mean"),
              "topocentric": core.get("positions", {}).get("topocentric", False)})
    c.done()
