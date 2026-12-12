"""E4b territory vectors (astro-core §4.4 LM-10): rebuild them with the committed external generator and compare.

Run with pytest:
    python -I -m pytest oracle/tests/test_timeinput_e4b_territory.py

oracle/tools/e4b_territory.py reads only frozen external inputs (zdump -v lines of TZ-MAIN 2026f, GeoNames rows, the
statutes; see its docstring) and no repository code. These tests check that it rebuilds every territory vector of
test/fixtures/external/E4b.json (E4b-LM10-*, E4b-R3-*, E4b-R8-*, the 3 km band's E4b-LM10-05, -06 and -22 included since
2026-12-08, and the Europe/Dublin vectors E4b-LM6-03, -04 and E4b-LM7-02), that
the rule before orchestrator ruling R8 (2026-12-08) rebuilds the values the fixture keeps in 'beforeRuling8', and,
where zdump is installed, that the frozen zdump lines are this machine's.
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import datetime
import json
import os
from fractions import Fraction

import _vec
from tools import e4b_territory as gen

HERE = os.path.dirname(os.path.abspath(__file__))

FIXTURE = os.path.join(HERE, "..", "..", "test", "fixtures", "external", "E4b.json")
# Europe/Dublin vectors of LM-6 and LM-7 the generator also rebuilds (R8 at every Irish birthplace, fix of 2026-12-08)
DUBLIN_IDS = ("E4b-LM6-03", "E4b-LM6-04", "E4b-LM7-02")
with open(FIXTURE, encoding="utf-8") as _f:
    VECTORS = {v["id"]: v for v in json.load(_f)["vectors"]}


def _ms(iso):
    return Fraction(int((datetime.datetime.fromisoformat(iso) - datetime.datetime(1970, 1, 1)).total_seconds() * 1000))


def test_rebuild_matches_fixture():
    """Every territory vector, rebuilt under R8, equals the fixture (the keys and codes each vector lists)."""
    c = _vec.Checker("E4b territory vectors rebuilt")
    gen.IRELAND_FROM_SINGLE = False
    bad = gen.check(FIXTURE)
    for vid in sorted(set(gen.built()) | set(bad)):
        c.eq(vid, bad.get(vid, []), [])
    ids = {v for v in VECTORS if v.startswith(("E4b-LM10-", "E4b-R3-", "E4b-R8-"))} | set(DUBLIN_IDS)
    c.eq("the fixture's territory vectors are the built ones, the band's three included",
         sorted(ids), sorted(gen.built()))
    c.eq("the band's three are among them", {"E4b-LM10-05", "E4b-LM10-06", "E4b-LM10-22"} <= set(gen.built()), True)
    c.done()


def test_before_r8_gives_before_ruling8():
    """The rule before R8 (Ireland's legal time from 00:25:21Z for the island) rebuilds 'beforeRuling8' exactly, and
    R8 changes no other vector."""
    c = _vec.Checker("E4b territory before R8")
    gen.IRELAND_FROM_SINGLE = True
    try:
        old = gen.built()
    finally:
        gen.IRELAND_FROM_SINGLE = False
    new = gen.built()
    changed = sorted(v for v in VECTORS if "beforeRuling8" in VECTORS[v])
    c.eq("the vectors R8 changed", changed, ["E4b-LM10-19", "E4b-LM7-02", "E4b-R3-10"])
    for vid in sorted(old):
        if vid.startswith("E4b-R8-"):
            continue
        same = not gen.differences({"input": new[vid]["input"], "expected": new[vid]["expected"],
                                    "choices": new[vid]["choices"]}, old[vid])
        c.eq(vid + " unchanged by R8", same, vid not in changed)
    for vid in changed:
        before = VECTORS[vid]["beforeRuling8"]
        exp = old[vid]["expected"]
        for k, x in before.items():
            if k in ("rule", "how"):
                continue  # texts, recorded with the values
            if k == "choices":  # the keys each old choice listed (as differences() compares a fixture vector)
                oc = old[vid]["choices"] or []
                c.eq(vid + " choices", len(x) == len(oc) and all(
                    gen.same(a["offsetChoice"], b["offsetChoice"])
                    and all(gen.same(gen.restrict(b["expected"], a["expected"])[kk], val) for kk, val in a["expected"].items())
                    for a, b in zip(x, oc)), True)
            elif k in ("message", "data", "severity") and x is None:
                continue  # the old vector did not list the key (E4b-LM7-02's gap had no message, data or severity)
            elif k in ("message", "data", "severity"):
                for code, y in x.items():
                    c.eq("%s %s.%s" % (vid, k, code), gen.same(y, exp.get(k, {}).get(code)), True)
            else:
                c.eq("%s %s" % (vid, k), gen.same(x, exp.get(k)), True)
    c.done()


def test_legal_start_per_birthplace():
    """R8 and LM-9 item 9: 00:00 of the statutory date at the birthplace's mean time, 00:00Z - 4 lon (exact)."""
    c = _vec.Checker("E4b territory legal start")
    gen.IRELAND_FROM_SINGLE = False
    for name, iso, ie in (("Belfast", "1880-08-02T00:00:00", Fraction(14220984, 10)),
                          ("Derry", "1880-08-02T00:00:00", Fraction(17542416, 10)),
                          ("Tralee", "1880-08-02T00:00:00", Fraction(23286336, 10)),
                          ("Cork", "1880-08-02T00:00:00", Fraction(20329464, 10)),
                          ("Galway", "1880-08-02T00:00:00", Fraction(21722280, 10)),
                          ("Newry", "1880-08-02T00:00:00", Fraction(15209736, 10)),
                          ("Dublin", "1880-08-02T00:00:00", Fraction(14997336, 10)),
                          ("Strasbourg", "1893-04-01T00:00:00", -Fraction(18589272, 10))):
        gen.set_place(name)
        got = gen.IE_LEGAL if iso.startswith("1880") else gen.AL_LEGAL
        c.eq(name, got, _ms(iso) + ie)
    gen.IRELAND_FROM_SINGLE = True
    gen.set_place("Tralee")
    c.eq("before R8: one instant (zdump Europe/Dublin's first DMT line)", gen.IE_LEGAL, _ms("1880-08-02T00:25:21"))
    gen.IRELAND_FROM_SINGLE = False
    c.done()


def test_frozen_zdump_is_this_machines():
    """The frozen zdump lines (input 1) are this machine's zdump -v output, transition by transition."""
    c = _vec.Checker("E4b territory zdump input")
    live = gen.zdump_live()
    if live is None:
        print("zdump is not installed: the frozen lines are not compared")
        c.done()
        return
    frozen, now = gen.parse(gen.zdump_frozen()), gen.parse(live)
    for z in gen.ZONES:
        c.eq(z, now.get(z), frozen.get(z))
    c.done()
