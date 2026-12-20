"""Oracle tests for bhavesha.py: the bhāveśa table and its lordship cycles, OV1 + OV2 of the Wave 2A package IR-OV
(docs/spec/redesign/IR-OV.md, cited "OV §x").

Expected values come only from the spec text (OV §8, transcribed below; the lord table, the source strings and the
degrees OV §8.1-§8.2 print are read from the markdown at test time, so a transcription slip in bhavesha.py or a stale
copy here shows up), from the published inputs the spec
cites (test/fixtures/external/E10b.json; the state inputs of test/fixtures/instrument-states.json, whose positions the
oracle computes itself) and from the frozen prototype data the spec names as agreeing (OV §8.2), never from the
TypeScript engine. The property tests (OV §9 items 2-7) run on the oracle's own positions, Lagna, yoga items and
unknown-time keys.

Run: python -I -m pytest oracle/tests/test_bhavesha.py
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
from decimal import ROUND_DOWN, Decimal
from zoneinfo import ZoneInfo

import _vec
from _vec import Checker, SIGNS


import swisseph as swe

import astro
import bhavesha as bw
import dump
import dump_registry
import dump_settings
import functional
import timeinput as ti
import unknown_time as ut
import yogas

SPEC = _vec.read_spec(os.path.join("redesign", "IR-OV.md"))
# OV §1's LORD as the spec prints it, (sign, lord) in its order, and the lords alone (Aries first, the order
# test_tables_from_the_spec checks): the expected values of the lord checks, never bw.LORD, which is what they check.
LORD_PAIRS = [x.split() for x in re.search(r"`LORD\[s\]` \(JM §1, Y §1\.2\): ([^.]+)\.", SPEC).group(1).split(", ")]
SPEC_LORD = [p for _s, p in LORD_PAIRS]
with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E10b.json"), encoding="utf-8") as _f:
    E10B = {v["id"]: v["input"] for v in json.load(_f)["vectors"]}
with open(os.path.join(_vec.ROOT, "test", "fixtures", "instrument-states.json"), encoding="utf-8") as _f:
    STATES = json.load(_f)
with open(os.path.join(_vec.ROOT, "test", "fixtures", "bt6-flips.json"), encoding="utf-8") as _f:
    FLIPS = json.load(_f)["flips"]
with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "IR-OV.json"), encoding="utf-8") as _f:
    VECTORS = json.load(_f)["vectors"]
PROTOTYPE = os.path.join(_vec.ROOT, "docs", "plan", "design", "prototype", "instruments", "data", "08-bhavesha-web.js")

NINE = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]
SEVEN = NINE[:7]
ALL = list(range(1, 13))
EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
RECORD_KEYS = ["reference", "houses", "terminals", "terminal_of", "paths", "exchanges", "source"]
HOUSE_KEYS = ["h", "sign", "lord", "lord_house", "count_from_house", "own_house", "dusthana_from", "occupants"]
SIGN_NAMES = "Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces".split()
ZONES = {"IST": 330, "UT": 0}  # the clocks OV §8.2 prints its times on, minutes east of UTC

astro.init()


# ---------------------------------------------------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------------------------------------------------


def _keys(lagna_lon, lons, time_known=True, indeterminate=None):
    """The keys of the oracle's yoga items for a chart (OV §3.4: yogaKey names one of them)."""
    return {it["key"] for it in yogas.evaluate(lagna_lon, lons, yogas.settings(), time_known, None,
                                               indeterminate)["items"]}


def _parivartana(lagna_lon, lons):
    """{key: id} of the oracle's parivartana.* items (Y §3.16)."""
    return {it["key"]: it["id"] for it in yogas.evaluate(lagna_lon, lons, yogas.settings())["items"]
            if it["id"].startswith("parivartana.")}


def _record(reference, inp):
    """The record of a vector input {lagna, lon} (OV §9 item 1: through the pure core)."""
    return bw.bhavesha_from(reference, inp["lagna"], inp["lon"], _keys(inp["lagna"], inp["lon"]))


def _jd_of(state):
    """JD UT of a state's zone-time input: the IANA offset from the system tz database (as the unknown-time tests
    build it), then the oracle's own clock path (timeinput.clock_jd_ut, AC §4.1)."""
    i = state["input"]
    d = i["dateTime"]
    local = datetime(d["year"], d["month"], d["day"], d["hour"], d["minute"], d["second"],
                     tzinfo=ZoneInfo(i["place"]["tz"]))
    return ti.clock_jd_ut((local - EPOCH).total_seconds() * 1000)


def _place(state):
    p = state["input"]["place"]
    return {"lat": p["lat"], "lon": p["lon"], "elevation": p["elevation"] or 0.0}


def _chart_at(jd, place):
    """(lagna_lon, lons, retro) of the oracle's chart at an instant (default settings)."""
    _aya, b = astro.positions({"jd_ut": jd, "lat": place["lat"], "lon": place["lon"], "alt": place["elevation"]})
    return b["As"]["lon"], {p: b[p]["lon"] for p in NINE}, {p: b[p]["retro"] for p in NINE}


def _zone_off(tz):
    """IANA offset (minutes east of UTC) at a UTC ms instant (unknown_time's `off`)."""
    z = ZoneInfo(tz)

    def off(u):
        return (EPOCH + timedelta(milliseconds=u)).astimezone(z).utcoffset().total_seconds() / 60.0
    return off


def _unknown(state, ymd=None):
    """The unknown-time analysis (UT-1 ... UT-7) of a state's place and date (or another date `ymd`)."""
    i = state["input"]
    d = i["dateTime"]
    date = ymd or (d["year"], d["month"], d["day"])
    place = _place(state)
    res = ut.resolve_unknown({"date": date, "place": place, "timeMode": "zone", "timeKnown": False}, ut.settings(),
                             _zone_off(i["place"]["tz"]))
    return res, ut.analyse(res, place, full=False)


def _unknown_chart(state, ymd=None):
    """OV §4.1 on an unknown-time chart: (record or None, analysis, resolution, working-instant lons)."""
    res, a = _unknown(state, ymd)
    lagna, lons, _retro = _chart_at(res["working"]["jd"], _place(state))
    keys = _keys(lagna, lons, False, a["indeterminate"])
    return bw.chart_bhavesha(False, set(a["indeterminate"]), lagna, lons, keys), a, res, lons


def _clock(jd, zone="IST", ut1=False):
    """Seconds after midnight on a ZONES clock of a JD UT1 instant on the app's clock (IK-8 inverse of the clock path,
    jdConversion utcToJd; before 1972 that path reads civil time as UT1), or with ut1=True its UT1 reading (the JD read
    as if it were UTC, as SE's own revjul does)."""
    ms = (jd - 2440587.5) * 86400000 if ut1 else ti.utc_ms_of(jd)
    return ((ms + ZONES[zone] * 60000) % 86400000) / 1000.0


def _seconds(hms):
    h, m, s = hms.split(":")
    return int(h) * 3600 + int(m) * 60 + float(s)


def _in_second(c, label, t, hms, zone="IST"):
    """The `zone` clock reading of t lies in the second hms (a time printed to the whole second, truncated)."""
    c.eq("%s in %s %s" % (label, hms, zone), 0.0 <= _clock(t, zone) - _seconds(hms) < 1.0, True)


def _bisect(g, a, b, n=50):
    """The instant in [a, b] at which g changes sign (g(a), g(b) of opposite signs), bisected n times."""
    ga = g(a)
    for _ in range(n):
        m = (a + b) / 2
        if (g(m) < 0) == (ga < 0):
            a = m
        else:
            b = m
    return (a + b) / 2


def _signs_text(rec_signs):
    """'Cn; Su Ta Mo Le …' of a Lagna sign index and nine sign indices, as OV §8 writes the inputs."""
    lagna, signs = rec_signs
    return "%s; %s" % (SIGNS[lagna], " ".join("%s %s" % (p, SIGNS[signs[p]]) for p in NINE))


def _input_signs(inp):
    return bw.sign_of(inp["lagna"]), {p: bw.sign_of(inp["lon"][p]) for p in NINE}


# The forms in which OV §8.1-§8.2 state a position, with an example of each from the spec
_G = "|".join(NINE)
_DEG = r"(\d+\.\d+)°"
_PLACED = re.compile(r"\b(%s)\s+(%s)\b(?:\s+%s)?" % (_G, "|".join(SIGNS), _DEG))  # Su Le 125.64°; Su Ge
_LAGNA = re.compile(r"\b(%s)\s+\(?%s" % ("|".join(SIGN_NAMES), _DEG))  # Lagna Cancer (109.40°); Cancer 96.13°
_AT = re.compile(r"\b(%s)\s+%s" % (_G, _DEG))  # (Ve 72.97°, Ma 87.28°)
# [Ju, Sa, Ve] (185.70°, 207.47°, 208.16°): the occupants of a house, then their degrees in the same order
_LISTED = re.compile(r"\[((?:(?:%s),\s*)*(?:%s))\]\s+\(((?:\d+\.\d+°,\s*)*\d+\.\d+°)" % (_G, _G))
_DIFF = re.compile(r"\b(%s) − (%s) = ([+−])%s" % (_G, _G, _DEG))  # Ve − Su = +0.00102°


def _vector_text(vid):
    """The OV §8 text of a vector: from its bold id to the next blank line."""
    return re.search(r"^\*\*%s\*\* .*?(?=\n\n)" % re.escape(vid), SPEC, flags=re.M | re.S).group(0)


def _truncated(x, printed):
    """|x| truncated to the decimals of `printed` (OV §8: "Degrees are truncated, as the app writes angles"), exactly:
    the binary value of x, not a rounded one."""
    return str(abs(Decimal(x)).quantize(Decimal(1).scaleb(-len(printed.split(".")[1])), rounding=ROUND_DOWN))


def _check_stated(c, vid, lagna, lons):
    """What the OV §8 text of a vector states of its positions (the forms above), checked against the longitudes
    lagna and lons: each sign, and each printed degree value equal to the truncation of the longitude, or of a stated
    difference with its sign, to the printed decimals (OV §8, §9 item 1). Every decimal degree of the text must be read
    by one of the forms, so a figure the spec adds is not left unchecked. Returns the bodies read, in text order."""
    text = _vector_text(vid)
    found = [(m.start(), m.group(1), m.group(2), m.group(3)) for m in _PLACED.finditer(text)]
    found += [(m.start(), "As", SIGNS[SIGN_NAMES.index(m.group(1))], m.group(2)) for m in _LAGNA.finditer(text)]
    found += [(m.start(), m.group(1), None, m.group(2)) for m in _AT.finditer(text)]
    for m in _LISTED.finditer(text):
        degrees = re.findall(r"\d+\.\d+", m.group(2))
        found += [(m.start(), p, None, d) for p, d in zip(re.split(r",\s*", m.group(1)), degrees)]
    found.sort(key=lambda x: x[0])
    diffs = [(m.group(1), m.group(2), m.group(3), m.group(4)) for m in _DIFF.finditer(text)]
    c.eq(vid + " every printed degree read", sum(d is not None for _i, _p, _s, d in found) + len(diffs),
         len(re.findall(r"\d+\.\d+°", text)))
    for _i, p, sg, deg in found:
        lon = lagna if p == "As" else lons[p]
        if sg is not None:
            c.eq("%s %s sign" % (vid, p), SIGNS[bw.sign_of(lon)], sg)
        if deg is not None:
            c.eq("%s %s degrees (truncated)" % (vid, p), _truncated(lon, deg), deg)
    for a, b, sign, deg in diffs:
        x = lons[a] - lons[b]
        c.eq("%s %s − %s (truncated)" % (vid, a, b), ("+" if x >= 0 else "−") + _truncated(x, deg), sign + deg)
    return [p for _i, p, _s, _d in found]


# The forms in which OV §8.2 gives the clock readings of an instant, with an example of each from the spec
_HMS = r"\d\d:\d\d:\d\d"
_WHOLE = re.compile(r"(%s) IST on the app's clock" % _HMS)  # 05:07:39 IST on the app's clock
_SUB = re.compile(r"(%s\.\d+)( on a UT1 clock)?" % _HMS)  # 05:07:39.289 (the app's clock); 05:07:39.756 on a UT1 clock
_UT1_UTC = re.compile(r"UT1 − UTC being ([+−])(\d+\.\d+) s")  # UT1 − UTC being +0.467 s


def _hms(secs, printed):
    """A clock reading (seconds after midnight) truncated to the decimals of `printed` (HH:MM:SS or HH:MM:SS.f…) and
    written as `printed` is, from the binary value exactly."""
    d = len(printed.partition(".")[2])
    h, rem = divmod(Decimal(secs).quantize(Decimal(1).scaleb(-d), rounding=ROUND_DOWN), 3600)
    m, s = divmod(rem, 60)
    return "%02d:%02d:%s" % (h, m, str(s).zfill(d + 3 if d else 2))


def _check_clocks(c, vid, t):
    """OV §9 item 1: every clock reading the OV §8.2 text of a vector gives of its one event, read from the text,
    against t, the oracle's bisection of that event: each whole second on the app's IST clock (the reading truncated);
    each sub-second reading, on the app's IST clock or, where the text says so, on a UT1 clock at +05:30, the
    truncation of that clock's reading to the printed decimals; and UT1 − UTC, the difference of the two readings,
    truncated with its sign. Every time of day in the text must be read by one of
    these forms. Returns the forms read, in text order."""
    text = " ".join(_vector_text(vid).split())
    app, ut1 = _clock(t), _clock(t, ut1=True)
    read = []
    for m in _WHOLE.finditer(text):
        c.eq("%s %s IST, the app's clock (truncated)" % (vid, m.group(1)), _hms(app, m.group(1)), m.group(1))
        read.append((m.start(), "app"))
    for m in _SUB.finditer(text):
        on_ut1 = m.group(2) is not None
        name = "a UT1 clock" if on_ut1 else "the app's clock"
        c.eq("%s %s, %s (truncated)" % (vid, m.group(1), name), _hms(ut1 if on_ut1 else app, m.group(1)), m.group(1))
        read.append((m.start(), "UT1 ms" if on_ut1 else "app ms"))
    for m in _UT1_UTC.finditer(text):
        x = (ut1 - app + 43200.0) % 86400.0 - 43200.0
        c.eq("%s UT1 − UTC (truncated)" % vid, ("+" if x >= 0 else "−") + _truncated(x, m.group(2)),
             m.group(1) + m.group(2))
        read.append((m.start(), "UT1 − UTC"))
    c.eq(vid + " every time of day read", len([k for _i, k in read if k != "UT1 − UTC"]),
         len(re.findall(r"%s(?:\.\d+)?" % _HMS, text)))
    return [k for _i, k in sorted(read)]


def check(c, tag, rec, exp):
    """Compare a record with the fields an OV §8 vector states (each key only when given): lords (12 codes) /
    lords_some {h: code}; f = lordHouse per h; cf = countFromHouse per h; own = every h with ownHouse; dus = every
    {h: dusthanaFrom}; occ = every non-empty house / occ_some = some houses; lord_house {h: n}; row {h: {field: value}};
    terminals = [(kind, members, basin)], complete; terminal_of; paths {h: path} (some); exchanges = [(a, b, yogaKey)],
    complete; reference."""
    hs = rec["houses"]
    if "reference" in exp:
        c.eq(tag + " reference", rec["reference"], exp["reference"])
    if "lords" in exp:
        c.eq(tag + " lords", [r["lord"] for r in hs], exp["lords"].split())
    for h, p in exp.get("lords_some", {}).items():
        c.eq(tag + " lord of %d" % h, hs[h - 1]["lord"], p)
    if "f" in exp:
        c.eq(tag + " f (lordHouse)", [r["lord_house"] for r in hs], exp["f"])
    if "cf" in exp:
        c.eq(tag + " countFromHouse", [r["count_from_house"] for r in hs], exp["cf"])
    if "own" in exp:
        c.eq(tag + " ownHouse", [r["h"] for r in hs if r["own_house"]], exp["own"])
    if "dus" in exp:
        c.eq(tag + " dusthanaFrom", {r["h"]: r["dusthana_from"] for r in hs if r["dusthana_from"] is not None},
             exp["dus"])
    if "occ" in exp:
        c.eq(tag + " occupants", {r["h"]: r["occupants"] for r in hs if r["occupants"]}, exp["occ"])
    for h, occ in exp.get("occ_some", {}).items():
        c.eq(tag + " occupants of %d" % h, hs[h - 1]["occupants"], occ)
    for h, n in exp.get("lord_house", {}).items():
        c.eq(tag + " lordHouse of %d" % h, hs[h - 1]["lord_house"], n)
    for h, fields in exp.get("row", {}).items():
        for k, v in fields.items():
            c.eq(tag + " %s of %d" % (k, h), hs[h - 1][k], v)
    if "terminals" in exp:
        c.eq(tag + " terminals", [(t["kind"], t["members"], t["basin"]) for t in rec["terminals"]], exp["terminals"])
    if "terminal_of" in exp:
        c.eq(tag + " terminalOf", rec["terminal_of"], exp["terminal_of"])
    for h, path in exp.get("paths", {}).items():
        c.eq(tag + " path %d" % h, rec["paths"][h - 1], path)
    if "exchanges" in exp:
        c.eq(tag + " exchanges", [(x["a"], x["b"], x["yoga_key"]) for x in rec["exchanges"]], exp["exchanges"])


# ---------------------------------------------------------------------------------------------------------------------
# OV §1, §5: the tables read from the spec
# ---------------------------------------------------------------------------------------------------------------------


def test_tables_from_the_spec():
    """OV §1 LORD (read from the markdown), the oracle's other lord tables, the inclusive count on all 144 pairs, and
    the two OV §5 source strings (read from the markdown, character for character)."""
    c = Checker("OV §1 §5 tables")
    c.eq("LORD sign order", [s for s, _p in LORD_PAIRS], SIGNS)
    c.eq("LORD = OV §1", list(bw.LORD), SPEC_LORD)
    c.eq("every lord in SEVEN", sorted(set(bw.LORD)) == sorted(SEVEN), True)
    c.eq("LORD = yogas.LORD (Y §1.2)", list(bw.LORD), list(yogas.LORD))
    c.eq("LORD = functional.SIGN_LORD (FN §0)", list(bw.LORD), list(functional.SIGN_LORD))
    for s in range(12):
        for r in range(12):
            c.eq("count(%d, %d) = functional.house" % (s, r), bw.count(s, r), functional.house(s, r))
    c.eq("a sign counted from itself", [bw.count(s, s) for s in range(12)], [1] * 12)
    src = dict(re.findall(r"^- `reference = '(lagna|moon)'`: `([^`]+)`$", SPEC, flags=re.M))
    c.eq("source strings = OV §5", bw.SOURCE, src)
    for ref, text in bw.SOURCE.items():
        c.eq("source %s: non-ASCII only ā and –" % ref, sorted({ch for ch in text if ord(ch) > 127}),
             sorted({"ā", "–"} & set(text)))
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# OV §8.1: published charts (inputs: E10b.json, which reproduced every placement the author states)
# ---------------------------------------------------------------------------------------------------------------------

PUBLISHED = [
    ("OV-P-SAN", "E10b-P-SAN", "Cn; Su Ta Mo Le Ma Ge Me Ar Ju Sc Ve Ge Sa Sg Ra Vi Ke Pi", {
        "lords": "Mo Su Me Ve Ma Ju Sa Sa Ju Ma Ve Me",
        "f": [2, 11, 10, 12, 12, 5, 6, 6, 5, 12, 12, 10], "cf": [2, 10, 8, 9, 8, 12, 12, 11, 9, 3, 2, 11],
        "own": [], "dus": {3: 8, 5: 8, 6: 12, 7: 12},
        "occ": {2: ["Mo"], 3: ["Ra"], 5: ["Ju"], 6: ["Sa"], 9: ["Ke"], 10: ["Me"], 11: ["Su"], 12: ["Ve", "Ma"]},
        "terminals": [("exchange", [10, 12], ALL)], "exchanges": [(10, 12, "parivartana:Ma-Me")],
        "paths": {1: [1, 2, 11, 12, 10, 12], 7: [7, 6, 5, 12, 10, 12], 10: [10, 12, 10], 12: [12, 10, 12]},
    }, {
        "terminals": [("exchange", [9, 11], ALL)], "exchanges": [(9, 11, "parivartana:Ma-Me")],
    }, {"parivartana:Ma-Me": "parivartana.dainya"}),
    ("OV-P-R10", "E10b-P-R10", "Pi; Su Le Mo Sc Ma Sc Me Vi Ju Cp Ve Vi Sa Le Ra Ta Ke Sc", {
        "lords": "Ju Ma Ve Me Mo Su Me Ve Ma Ju Sa Sa",
        "f": [11, 9, 7, 7, 9, 6, 7, 7, 9, 11, 6, 6], "cf": [11, 8, 5, 4, 5, 1, 1, 12, 1, 2, 8, 7],
        "own": [6, 7, 9], "dus": {2: 8, 8: 12, 11: 8},
        "occ": {3: ["Ra"], 6: ["Su", "Sa"], 7: ["Me", "Ve"], 9: ["Ma", "Mo", "Ke"], 11: ["Ju"]},
        "terminals": [("own", [6], [1, 6, 10, 11, 12]), ("own", [7], [3, 4, 7, 8]), ("own", [9], [2, 5, 9])],
        "exchanges": [],
    }, None, {}),
    ("OV-P-R11", "E10b-P-R11", "Li; Su Vi Mo Cp Ma Sc Me Le Ju Cn Ve Vi Sa Sg Ra Ge Ke Sg", {
        "lords": "Ve Ma Ju Sa Sa Ju Ma Ve Me Mo Su Me",
        "f": [12, 2, 10, 3, 3, 10, 2, 12, 11, 4, 12, 11], "cf": [12, 1, 8, 12, 11, 5, 8, 5, 3, 7, 2, 12],
        "terminals": [("own", [2], [2, 7]), ("cycle", [3, 10, 4], [3, 4, 5, 6, 10]),
                      ("exchange", [11, 12], [1, 8, 9, 11, 12])],
        "exchanges": [(11, 12, "parivartana:Su-Me")],
        "paths": {3: [3, 10, 4, 3], 5: [5, 3, 10, 4, 3], 6: [6, 10, 4, 3, 10]},
    }, {
        "lord_house": {3: 7, 12: 7, 6: 8, 9: 8},
        "lords_some": {3: "Ju", 12: "Ju", 6: "Me", 9: "Me"},
        "terminals": [("cycle", [1, 12, 7], [1, 2, 3, 7, 12]), ("exchange", [8, 9], [5, 6, 8, 9, 10]),
                      ("own", [11], [4, 11])],
    }, {"parivartana:Su-Me": None}),
    ("OV-P-R20", "E10b-P-R20", "Ge; Su Ar Mo Ar Ma Ge Me Pi Ju Pi Ve Pi Sa Pi Ra Sg Ke Ge", {
        "lords": "Me Mo Su Me Ve Ma Ju Sa Sa Ju Ma Ve",
        "f": [10, 11, 11, 10, 10, 1, 10, 10, 10, 10, 1, 10], "cf": [10, 10, 9, 7, 6, 8, 4, 3, 2, 1, 3, 11],
        "own": [10], "lord_house": {1: 10, 5: 10, 9: 10},
        "occ": {1: ["Ma", "Ke"], 7: ["Ra"], 10: ["Ve", "Me", "Ju", "Sa"], 11: ["Su", "Mo"]},
        "terminals": [("own", [10], ALL)], "dus": {5: 6, 6: 8},
    }, None, {}),
    ("OV-P-R21", "E10b-P-R21", "Li; Su Sg Mo Sc Ma Sc Me Sc Ju Cn Ve Li Sa Li Ra Aq Ke Le", {
        "f": [1, 2, 10, 1, 1, 10, 2, 1, 2, 2, 3, 2], "own": [1, 2],
        "terminals": [("own", [1], [1, 4, 5, 8]), ("own", [2], [2, 3, 6, 7, 9, 10, 11, 12])],
    }, None, {}),
    ("OV-P-R67", "E10b-P-R67", "Ar; Su Le Mo Aq Ma Cn Me Vi Ju Aq Ve Cn Sa Le Ra Ta Ke Sc", {
        "f": [4, 4, 6, 11, 5, 6, 4, 4, 11, 5, 5, 11], "own": [5, 6], "lord_house": {4: 11, 9: 11},
        "terminals": [("own", [5], [1, 2, 4, 5, 7, 8, 9, 10, 11, 12]), ("own", [6], [3, 6])],
    }, None, {}),
    ("OV-P-R68", "E10b-P-R68", "Sc; Su Le Mo Vi Ma Vi Me Le Ju Pi Ve Vi Sa Sc Ra Ge Ke Sg", {
        "f": [11, 5, 1, 1, 5, 11, 11, 10, 11, 10, 10, 11], "own": [5, 10], "lord_house": {1: 11, 9: 11},
        "occ_some": {11: ["Ma", "Ve", "Mo"]},
        "terminals": [("own", [5], [2, 5]), ("own", [10], [1, 3, 4, 6, 7, 8, 9, 10, 11, 12])],
    }, None, {}),
    ("OV-P-PVR-RG", "E10b-P-PVR-RG", "Le; Su Le Mo Le Ma Vi Me Le Ju Le Ve Le Sa Ge Ra Cn Ke Cp", {
        "f": [1, 1, 1, 2, 1, 11, 11, 1, 2, 1, 1, 1], "own": [1], "lord_house": {5: 1},
        "occ_some": {1: ["Su", "Ju", "Mo", "Ve", "Me"]}, "terminals": [("own", [1], ALL)],
        "dus": {2: 12, 6: 6, 8: 6, 9: 6},
    }, None, {}),
    ("OV-P-PVR-AK", "E10b-P-PVR-AK", "Li; Su Sc Mo Ge Ma Cp Me Sg Ju Li Ve Li Sa Li Ra Aq Ke Le", {
        "lords_some": {4: "Sa", 5: "Sa", 10: "Mo", 9: "Me"},
        "f": [1, 4, 1, 1, 1, 1, 4, 1, 3, 9, 2, 3], "own": [1], "lord_house": {4: 1, 5: 1},
        "occ_some": {1: ["Ju", "Sa", "Ve"]}, "terminals": [("own", [1], ALL)], "paths": {10: [10, 9, 3, 1, 1]},
    }, None, {}),
    # OV-D-06: derived on published positions (Raman says nothing of these lords)
    ("OV-D-06", "E10b-P-R02", "Sc; Su Cn Mo Sg Ma Ar Me Cn Ju Ge Ve Cn Sa Vi Ra Pi Ke Vi", {
        "f": [6, 8, 11, 11, 8, 6, 9, 9, 2, 9, 9, 9],
        "terminals": [("cycle", [2, 8, 9], [2, 3, 4, 5, 7, 8, 9, 10, 11, 12]), ("own", [6], [1, 6])],
        "terminal_of": [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0],
        "paths": {5: [5, 8, 9, 2, 8], 3: [3, 11, 9, 2, 8, 9], 1: [1, 6, 6]},
        "occ_some": {9: ["Ve", "Me", "Su"]}, "exchanges": [],
    }, None, {}),
]


def test_published_vectors():
    """OV §8.1 through the pure core on E10b's published inputs (signs checked against the spec's text first, and the
    degrees the text prints against E10b's longitudes); each exchange's yogaKey names an item of the oracle's own
    yogas, of the class the spec states."""
    c = Checker("OV §8.1 published")
    for vid, src, signs, lagna_exp, moon_exp, items in PUBLISHED:
        inp = E10B[src]
        c.eq(vid + " input signs (OV §8.1 text)", _signs_text(_input_signs(inp)), signs)
        _check_stated(c, vid, inp["lagna"], inp["lon"])
        check(c, vid, _record("lagna", inp), dict(lagna_exp, reference="lagna"))
        if moon_exp is not None:
            check(c, vid + " moon", _record("moon", inp), dict(moon_exp, reference="moon"))
        par = _parivartana(inp["lagna"], inp["lon"])
        for key, yid in items.items():
            c.eq(vid + " item %s present" % key, key in par, True)
            if yid is not None:
                c.eq(vid + " item %s id" % key, par.get(key), yid)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# OV §8.3: text clauses and boundaries
# ---------------------------------------------------------------------------------------------------------------------

RJ1 = {"Su": 40.0, "Mo": 130.0, "Ma": 80.0, "Me": 55.0, "Ju": 280.0, "Ve": 70.0, "Sa": 250.0, "Ra": 345.0, "Ke": 165.0}
TEXT = [
    ("OV-T-01", 5.0, RJ1, {
        "f": [3, 3, 2, 5, 2, 2, 3, 3, 10, 9, 9, 10],
        "terminals": [("exchange", [2, 3], [1, 2, 3, 4, 5, 6, 7, 8]), ("exchange", [9, 10], [9, 10, 11, 12])],
        "exchanges": [(2, 3, "parivartana:Me-Ve"), (9, 10, "parivartana:Ju-Sa")],
    }, {"parivartana:Ju-Sa": "parivartana.maha"}),
    ("OV-T-02", 5.0, {"Su": 29.0, "Mo": 100.0, "Ma": 200.0, "Me": 30.0, "Ju": 250.0, "Ve": 70.0, "Sa": 300.0,
                      "Ra": 345.0, "Ke": 165.0}, {
        "lord_house": {3: 2, 6: 2}, "occ_some": {2: ["Me"], 1: ["Su"]},
        "f": [7, 3, 2, 4, 1, 2, 3, 7, 9, 11, 11, 9],
        "terminals": [("exchange", [2, 3], [1, 2, 3, 5, 6, 7, 8]), ("own", [4], [4]), ("own", [9], [9, 12]),
                      ("own", [11], [10, 11])],
        "exchanges": [(2, 3, "parivartana:Me-Ve")],
    }, {}),
    ("OV-T-03", 5.0, dict(RJ1, Ve=250.0), {
        "row": {2: {"lord_house": 9, "count_from_house": 8, "dusthana_from": 8},
                3: {"lord_house": 2, "count_from_house": 12, "dusthana_from": 12}},
        "f": [3, 9, 2, 5, 2, 2, 9, 3, 10, 9, 9, 10], "terminals": [("exchange", [9, 10], ALL)],
    }, {}),
    ("OV-T-04", 5.0, dict(RJ1, Ve=160.0), {
        "row": {7: {"lord_house": 6, "count_from_house": 12, "dusthana_from": 12}},
        "f": [3, 6, 2, 5, 2, 2, 6, 3, 10, 9, 9, 10], "occ_some": {6: ["Ve", "Ke"]},
        "terminals": [("exchange", [2, 6], [1, 2, 3, 4, 5, 6, 7, 8]), ("exchange", [9, 10], [9, 10, 11, 12])],
        "exchanges": [(2, 6, "parivartana:Me-Ve"), (9, 10, "parivartana:Ju-Sa")],
    }, {"parivartana:Me-Ve": "parivartana.dainya"}),
]


def test_text_vectors():
    """OV §8.3 OV-T-01 ... OV-T-04 through the pure core; OV-T-01 is E10b-T-RJ1's input."""
    c = Checker("OV §8.3 text and boundaries")
    c.eq("OV-T-01 input = E10b-T-RJ1", {"lagna": 5.0, "lon": RJ1},
         {k: E10B["E10b-T-RJ1"][k] for k in ("lagna", "lon")})
    for vid, lagna, lons, exp, items in TEXT:
        inp = {"lagna": lagna, "lon": lons}
        check(c, vid, _record("lagna", inp), exp)
        par = _parivartana(lagna, lons)
        for key, yid in items.items():
            c.eq(vid + " item %s id" % key, par.get(key), yid)
    # OV-T-02's other reading: with Mercury in Aries (29.999999°) Venus in Gemini is a one-way placement
    one_way = dict(TEXT[1][2], Me=29.999999)
    check(c, "OV-T-02 Mercury in Aries", _record("lagna", {"lagna": 5.0, "lon": one_way}),
          {"lord_house": {3: 1, 6: 1}, "exchanges": []})
    c.done()


def test_sign_boundaries():
    """OV §1, §4.3: a longitude of exactly 30k is in sign k, for a graha and for the Lagna (half-open signs); the
    oracle refuses a longitude outside [0, 360)."""
    c = Checker("OV §4.3 sign boundaries")
    lons = TEXT[1][2]
    c.eq("Lagna 30.0 is Taurus", _record("lagna", {"lagna": 30.0, "lon": lons})["houses"][0]["sign"], 1)
    c.eq("Lagna just below 30 is Aries", _record("lagna", {"lagna": 29.999999999, "lon": lons})["houses"][0]["sign"], 0)
    c.eq("Lagna 0.0 is Aries", _record("lagna", {"lagna": 0.0, "lon": lons})["houses"][0]["sign"], 0)
    c.eq("Mercury 30.0 occupies Taurus", _record("lagna", {"lagna": 30.0, "lon": lons})["houses"][0]["occupants"],
         ["Me"])
    for bad in (360.0, -0.5, float("nan")):
        try:
            bw.sign_of(bad)
            c.eq("sign_of(%r) raises" % bad, False, True)
        except ValueError:
            c.eq("sign_of(%r) raises" % bad, True, True)
    try:
        bw.bhavesha_from("sun", 5.0, lons, set())
        c.eq("unknown reference raises", False, True)
    except ValueError:
        c.eq("unknown reference raises", True, True)
    c.done()


def test_seven_member_cycle():
    """Derived (worked here; OV §3.3: a cycle has at most seven members, its lords pairwise distinct). Lagna Leo 135°;
    Su Cn 100, Mo Ar 10, Ma Ge 70, Me Sg 250, Ju Ta 40, Ve Cp 280, Sa Le 130, Ra Pi 345, Ke Vi 165 (degrees; a
    constructed input, not a sky). Houses from Leo: Le 1, Vi 2, Li 3, Sc 4, Sg 5, Cp 6, Aq 7, Pi 8, Ar 9, Ta 10, Ge 11,
    Cn 12. Lords h = 1..12: Su Me Ve Ma Ju Sa Sa Ju Ma Ve Me Mo, in houses 12 5 6 11 10 1 1 10 11 6 5 9 = f. The walk
    from 1: 1 (Leo; Su in Cancer) -> 12 (Cancer; Mo in Aries) -> 9 (Aries; Ma in Gemini) -> 11 (Gemini; Me in
    Sagittarius) -> 5 (Sagittarius; Ju in Taurus) -> 10 (Taurus; Ve in Capricorn) -> 6 (Capricorn; Sa in Leo) -> 1:
    seven houses, whose lords are the seven grahas; 2 -> 5, 3 -> 6, 4 -> 11, 7 -> 1 and 8 -> 10 lead into it. Path 2:
    2, 5, 10, 6, 1, 12, 9, 11, 5 (eight hops)."""
    c = Checker("OV §3.3 seven-member cycle (derived)")
    lons = {"Su": 100.0, "Mo": 10.0, "Ma": 70.0, "Me": 250.0, "Ju": 40.0, "Ve": 280.0, "Sa": 130.0, "Ra": 345.0,
            "Ke": 165.0}
    rec = _record("lagna", {"lagna": 135.0, "lon": lons})
    check(c, "7-cycle", rec, {
        "lords": "Su Me Ve Ma Ju Sa Sa Ju Ma Ve Me Mo", "f": [12, 5, 6, 11, 10, 1, 1, 10, 11, 6, 5, 9],
        "terminals": [("cycle", [1, 12, 9, 11, 5, 10, 6], ALL)], "terminal_of": [0] * 12, "exchanges": [],
        "paths": {1: [1, 12, 9, 11, 5, 10, 6, 1], 2: [2, 5, 10, 6, 1, 12, 9, 11, 5], 7: [7, 1, 12, 9, 11, 5, 10, 6, 1]},
    })
    c.eq("member lords pairwise distinct", sorted(rec["houses"][m - 1]["lord"] for m in rec["terminals"][0]["members"]),
         sorted(SEVEN))
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# OV §8.2: the instrument states (the oracle's own positions from the fixture inputs; OV §9 item 1)
# ---------------------------------------------------------------------------------------------------------------------

REF_LAGNA = {
    "lords": "Mo Su Me Ve Ma Ju Sa Sa Ju Ma Ve Me",
    "f": [1, 2, 2, 2, 2, 10, 5, 5, 10, 2, 2, 2], "cf": [1, 1, 12, 11, 10, 5, 11, 10, 2, 5, 4, 3],
    "own": [1, 2], "dus": {3: 12},
    "occ": {1: ["Mo"], 2: ["Ve", "Su", "Ma", "Me"], 3: ["Ke"], 5: ["Sa"], 9: ["Ra"], 10: ["Ju"]},
    "terminals": [("own", [1], [1]), ("own", [2], list(range(2, 13)))],
    "terminal_of": [0] + [1] * 11,
    "paths": {1: [1, 1], 2: [2, 2], 3: [3, 2, 2], 6: [6, 10, 2, 2], 7: [7, 5, 2, 2], 9: [9, 10, 2, 2]},
    "exchanges": [],
}


def test_state_reference_and_second_chart():
    """OV-D-01 (the reference chart) and OV-D-07 (the second chart): the positions OV §8.2 states (read from its text),
    the records, the exchange's item id, and T1-08's readout facts on the reference chart (Ends: 1 ⟲ · 2 ⟲ · 11 of 12
    bhāvas lead to 2)."""
    c = Checker("OV-D-01, OV-D-07")
    st = STATES["reference"]
    lagna, lons, _r = _chart_at(_jd_of(st), _place(st))
    c.eq("OV-D-01 positions stated", _check_stated(c, "OV-D-01", lagna, lons), ["As"] + NINE)
    rec = bw.chart_bhavesha(None, None, lagna, lons, _keys(lagna, lons))
    check(c, "OV-D-01", rec, dict(REF_LAGNA, reference="lagna"))
    c.eq("OV-D-01 source", rec["source"], bw.SOURCE["lagna"])
    ends = [(t["kind"], t["members"], len(t["basin"])) for t in rec["terminals"]]
    c.eq("OV-D-01 readout: 1 ⟲ · 2 ⟲ · 11 of 12 lead to 2", ends, [("own", [1], 1), ("own", [2], 11)])

    st = STATES["secondChart"]
    lagna, lons, _r = _chart_at(_jd_of(st), _place(st))
    c.eq("OV-D-07 positions stated", _check_stated(c, "OV-D-07", lagna, lons), ["As"] + NINE)
    keys = _keys(lagna, lons)
    check(c, "OV-D-07", bw.chart_bhavesha(True, None, lagna, lons, keys), {
        "reference": "lagna",
        "f": [7, 5, 7, 7, 6, 9, 11, 11, 11, 11, 9, 6], "cf": [7, 4, 5, 4, 2, 4, 5, 4, 3, 2, 11, 7],
        "own": [], "dus": {},
        "occ": {2: ["Ra"], 5: ["Mo"], 6: ["Ve"], 7: ["Me", "Su"], 8: ["Ke"], 9: ["Ma"], 11: ["Ju", "Sa"]},
        "terminals": [("exchange", [9, 11], ALL)], "exchanges": [(9, 11, "parivartana:Ma-Sa")],
        "paths": {2: [2, 5, 6, 9, 11, 9], 9: [9, 11, 9], 11: [11, 9, 11]},
    })
    check(c, "OV-D-07 moon", bw.bhavesha_from("moon", None, lons, keys), {
        "reference": "moon", "terminals": [("exchange", [5, 7], ALL)], "exchanges": [(5, 7, "parivartana:Ma-Sa")]})
    c.eq("OV-D-07 item id", _parivartana(lagna, lons), {"parivartana:Ma-Sa": "parivartana.maha"})
    c.done()


def test_state_unknown_time_every_sign_held():
    """OV-D-02: the reference chart with timeKnown false. No bodies.<P>.sign key and one moonSigns entry, so the record
    counts from the Moon's sign (Cancer); every field equals OV-D-01's but reference, source and the occupants of 2,
    listed at the working instant, local noon (its JD, the Sun's and Venus's degrees and their difference as OV §8.2
    prints them, read from its text); Venus passes the Sun at 11:54:37 IST on the app's clock, with the sub-second
    readings and UT1 − UTC §8.2 gives (read from its text)."""
    c = Checker("OV-D-02 unknown time, signs held")
    st = STATES["unknownTime"]
    rec, a, res, lons = _unknown_chart(st)
    c.eq("no bodies.<P>.sign key", [k for k in a["indeterminate"] if re.fullmatch(r"bodies\.\w+\.sign", k)], [])
    c.eq("one moonSigns entry, Cancer", [g["value"] for g in a["moonSigns"]], [3])
    c.eq("OV-D-02 positions stated (at the working instant)", _check_stated(c, "OV-D-02", None, lons), ["Su", "Ve"])
    check(c, "OV-D-02", rec, dict(REF_LAGNA, reference="moon", occ={**REF_LAGNA["occ"], 2: ["Su", "Ve", "Ma", "Me"]}))
    c.eq("OV-D-02 source", rec["source"], bw.SOURCE["moon"])
    place = _place(st)

    jd = re.search(r"JD UT1 (\d+\.\d+)", _vector_text("OV-D-02")).group(1)
    c.eq("OV-D-02 working instant, JD UT1 (truncated)", _truncated(res["working"]["jd"], jd), jd)

    def ve_minus_su(t):
        _l, x, _r = _chart_at(t, place)
        return (x["Ve"] - x["Su"] + 180.0) % 360.0 - 180.0
    t = _bisect(ve_minus_su, _jd_of(STATES["reference"]), res["working"]["jd"])
    c.eq("OV-D-02 Venus passes the Sun: the clock readings", _check_clocks(c, "OV-D-02", t),
         ["app", "app ms", "UT1 ms", "UT1 − UTC"])
    c.done()


def test_state_unknown_time_sign_changes():
    """OV-D-03 (Chennai 1987-08-24: the Moon enters Leo at 03:14:27 IST on the app's clock) and OV-D-04 (Chennai
    1980-03-15: the Moon in Aquarius all day, Saturn retrograde from Virgo into Leo at 05:07:39 IST on the app's clock,
    UT §7.2's vector): a bodies.<P>.sign key is listed, so the chart has no record. Each crossing is bisected from the
    oracle's positions, and every clock reading §8.2 gives of it is checked (read from its text); the second moonSigns
    entry starts in the second of the Moon's crossing."""
    c = Checker("OV-D-03, OV-D-04 unknown time, a sign changes")
    st = STATES["unknownTime"]
    place = _place(st)
    rec, a, res, _l = _unknown_chart(st, (1987, 8, 24))
    c.eq("OV-D-03 moonSigns", [g["value"] for g in a["moonSigns"]], [3, 4])
    t = _bisect(lambda t: _chart_at(t, place)[1]["Mo"] - 120.0, res["U0"], res["U1"])
    c.eq("OV-D-03 Moon enters Leo: the clock readings", _check_clocks(c, "OV-D-03", t), ["app", "app ms", "UT1 ms"])
    c.eq("OV-D-03 moonSigns[1] starts in the crossing's second", _hms(_clock(a["moonSigns"][1]["start"]), "00:00:00"),
         _hms(_clock(t), "00:00:00"))
    c.eq("OV-D-03 sign keys", [k for k in a["indeterminate"] if re.fullmatch(r"bodies\.\w+\.sign", k)],
         ["bodies.Mo.sign"])
    c.eq("OV-D-03 no record", rec, None)

    rec, a, res, _l = _unknown_chart(st, (1980, 3, 15))
    c.eq("OV-D-04 moonSigns", [g["value"] for g in a["moonSigns"]], [10])
    c.eq("OV-D-04 sign keys", [k for k in a["indeterminate"] if re.fullmatch(r"bodies\.\w+\.sign", k)],
         ["bodies.Sa.sign"])
    c.eq("OV-D-04 no record", rec, None)
    t = _bisect(lambda t: _chart_at(t, place)[1]["Sa"] - 150.0, res["U0"], res["U1"])
    c.eq("OV-D-04 Saturn enters Leo: the clock readings", _check_clocks(c, "OV-D-04", t),
         ["app", "app ms", "UT1 ms", "UT1 − UTC"])
    c.done()


_REENTRY = re.compile(
    r"Mercury, retrograde at 00:00 UT and direct after its station, is in (\w+) at both ends of the window "
    r"\(%s at 00:00 UT, %s at 24:00 UT\), enters (\w+) at (\d\d:\d\d:\d\d) UT, stations at (\d\d:\d\d:\d\d) UT "
    r"at %s, and re-enters (\w+) at (\d\d:\d\d:\d\d) UT\. "
    r"Venus enters (\w+) at (\d\d:\d\d:\d\d) UT\. The Moon is in (\w+) all day\." % (_DEG, _DEG, _DEG))
_REENTRY_MS = re.compile(r"\(SWE, truncated to the millisecond: (%s\.\d+), (%s\.\d+); Venus (%s\.\d+)\)"
                         % ((_HMS,) * 3))


def test_state_unknown_time_reentry():
    """OV-D-08 (London 1913-12-02, timeKnown false; the place is the fixture's chartInput, the spec naming the city and
    the zone): through the oracle's own window walk (unknown_time.py, OV §9), bodies.Me.sign and bodies.Ve.sign are
    listed and bodies.Mo.sign is not, moonSigns has one entry, and the chart has no record. The figures OV §8.2 prints
    are read from its text and recomputed from the oracle's positions over the window, sampled at every minute (as the
    spec's working) with each crossing and the station bisected: Mercury in its sign at both ends, with its degrees
    there (truncated), retrograde at the start and direct at the end; its exit, its station and its re-entry, each in
    its printed second on the UT clock (in 1913 the app's clock path reads civil time as UT1), with its degrees at the
    station; Venus's ingress; the Moon's sign. Mercury's key comes from the walk: the signs at the two ends agree.
    The oracle's positions are SWE's own (pyswisseph, SE's default ΔT), so the millisecond readings §8.2 gives as SWE's
    (the three crossings; the station is given to the second only) are the oracle's bisections truncated. At the
    station, the derivative of the longitude exceeds SWE's speed by 6e-8 to 1.2e-7 °/d and puts the longitude's turn
    30 ms to 55 ms before the station, in the same second (OV §9 item 1). The fixture's quotedLongitudes are SWE's
    longitudes at their instants, to nine decimals, and each instant is the one its label names (the window's start,
    its end, the station)."""
    c = Checker("OV-D-08 unknown time, a sign left and re-entered")
    text = " ".join(_vector_text("OV-D-08").split())
    m, ms = _REENTRY.search(text), _REENTRY_MS.search(text)
    c.eq("OV-D-08 figures read from OV §8.2", (m is not None, ms is not None), (True, True))
    if m is None or ms is None:
        c.done()
    me_sign, me_u0, me_u1, me_out, t_out, t_station, me_station, me_back, t_back, ve_sign, t_ve, mo_sign = m.groups()
    c.eq("OV-D-08 every printed degree read", len(re.findall(r"\d+\.\d+°", text)), 3)
    c.eq("OV-D-08 every time of day read", len(re.findall(r"%s(?:\.\d+)?" % _HMS, text)), 7)
    ms_out, ms_back, ms_ve = ms.groups()
    c.eq("OV-D-08 Mercury leaves for the sign before its own and comes back",
         (SIGN_NAMES.index(me_out), me_back), ((SIGN_NAMES.index(me_sign) - 1) % 12, me_sign))

    st = {"input": next(v for v in VECTORS if v["id"] == "OV-D-08")["chartInput"]}
    rec, a, res, _l = _unknown_chart(st)
    keys = [k for k in a["indeterminate"] if re.fullmatch(r"bodies\.\w+\.sign", k)]
    c.eq("OV-D-08 bodies.Me.sign, bodies.Ve.sign listed; bodies.Mo.sign not",
         ("bodies.Me.sign" in keys, "bodies.Ve.sign" in keys, "bodies.Mo.sign" in keys), (True, True, False))
    c.eq("OV-D-08 moonSigns", [SIGN_NAMES[g["value"]] for g in a["moonSigns"]], [mo_sign])
    c.eq("OV-D-08 no record", rec, None)

    place = _place(st)
    U0, U1 = res["U0"], res["U1"]
    c.eq("OV-D-08 window 00:00 to 24:00 UT", (_clock(U0, "UT"), U1 - U0), (0.0, 1.0))

    def sky(t):
        return astro.positions({"jd_ut": t, "lat": place["lat"], "lon": place["lon"], "alt": place["elevation"]})[1]
    ts = [U0 + i * (U1 - U0) / 1440 for i in range(1441)]
    at = [sky(t) for t in ts]

    def changes(f):
        """The instants of the window at which f(bodies) changes sign, each bisected within its minute."""
        v = [f(b) for b in at]
        return [_bisect(lambda t: f(sky(t)), ts[i], ts[i + 1]) for i in range(1440) if (v[i] < 0) != (v[i + 1] < 0)]

    for tag, b, deg in (("00:00", at[0], me_u0), ("24:00", at[-1], me_u1)):
        c.eq("OV-D-08 Mercury at %s UT: sign, degrees (truncated)" % tag,
             (SIGN_NAMES[bw.sign_of(b["Me"]["lon"])], _truncated(b["Me"]["lon"], deg)), (me_sign, deg))
    c.eq("OV-D-08 Mercury retrograde at 00:00 UT, direct at 24:00 UT", (at[0]["Me"]["speed"] < 0,
                                                                         at[-1]["Me"]["speed"] > 0), (True, True))
    edge = 30.0 * SIGN_NAMES.index(me_sign)
    out_back = changes(lambda b: b["Me"]["lon"] - edge)
    c.eq("OV-D-08 Mercury crosses %g° twice" % edge, len(out_back), 2)
    station = changes(lambda b: b["Me"]["speed"])
    c.eq("OV-D-08 Mercury stations once", len(station), 1)
    if len(out_back) == 2 and len(station) == 1:
        _in_second(c, "OV-D-08 Mercury enters %s" % me_out, out_back[0], t_out, "UT")
        _in_second(c, "OV-D-08 Mercury stations", station[0], t_station, "UT")
        _in_second(c, "OV-D-08 Mercury re-enters %s" % me_back, out_back[1], t_back, "UT")
        for label, t, printed in (("enters %s" % me_out, out_back[0], ms_out),
                                  ("re-enters %s" % me_back, out_back[1], ms_back)):
            c.eq("OV-D-08 Mercury %s, SWE (truncated)" % label, _hms(_clock(t, "UT"), printed), printed)
        lon = sky(station[0])["Me"]["lon"]
        c.eq("OV-D-08 Mercury's station: between the crossings, its sign, degrees (truncated)",
             (out_back[0] < station[0] < out_back[1], SIGN_NAMES[bw.sign_of(lon)], _truncated(lon, me_station)),
             (True, me_out, me_station))
        # OV §9 item 1 (§8.2): SWE's speed runs below the derivative of the longitude, so its zero, the station, falls
        # after the longitude turns, within the same second. The derivative at the station: central differences over
        # ±600 s and ±1200 s, extrapolated by Richardson's rule (their h² terms cancel); the change of speed per
        # second: the speed's central difference over ±600 s.
        stn = station[0]

        def central(h):
            """The central difference of Mercury's longitude over ±h seconds about the station, in °/d."""
            return (sky(stn + h / 86400.0)["Me"]["lon"] - sky(stn - h / 86400.0)["Me"]["lon"]) / (2.0 * h / 86400.0)
        derivative = central(600.0) - (central(1200.0) - central(600.0)) / 3.0
        excess = derivative - sky(stn)["Me"]["speed"]
        per_second = (sky(stn + 600.0 / 86400.0)["Me"]["speed"] - sky(stn - 600.0 / 86400.0)["Me"]["speed"]) / 1200.0
        lag = derivative / per_second
        c.eq("OV-D-08 at the station, the longitude's derivative exceeds SWE's speed by 6e-8 to 1.2e-7 °/d (%.3g)"
             % excess, 6e-8 < excess < 1.2e-7, True)
        c.eq("OV-D-08 the longitude turns 30 ms to 55 ms before the station (%.4f s)" % lag, 0.03 < lag < 0.055, True)
        c.eq("OV-D-08 the longitude turns in the station's UT second",
             _hms(_clock(stn - lag / 86400.0, "UT"), "00:00:00"), _hms(_clock(stn, "UT"), "00:00:00"))
    ingress = changes(lambda b: b["Ve"]["lon"] - 30.0 * SIGN_NAMES.index(ve_sign))
    c.eq("OV-D-08 Venus enters %s once, from the sign before" % ve_sign,
         (len(ingress), SIGN_NAMES[bw.sign_of(at[0]["Ve"]["lon"])], SIGN_NAMES[bw.sign_of(at[-1]["Ve"]["lon"])]),
         (1, SIGN_NAMES[SIGN_NAMES.index(ve_sign) - 1], ve_sign))
    if len(ingress) == 1:
        _in_second(c, "OV-D-08 Venus enters %s" % ve_sign, ingress[0], t_ve, "UT")
        c.eq("OV-D-08 Venus enters %s, SWE (truncated)" % ve_sign, _hms(_clock(ingress[0], "UT"), ms_ve), ms_ve)
    if len(station) == 1:
        named = {"the window's start": U0, "the window's end": U1, "the station": station[0]}
        quoted = next(v for v in VECTORS if v["id"] == "OV-D-08")["quotedLongitudes"]
        c.eq("OV-D-08 quotedLongitudes: one per named instant", sorted(q["at"].split(" UT, ")[1] for q in quoted),
             sorted(named))
        for q in quoted:
            when, name = q["at"].split(" UT, ")
            date, hms = when.split()
            c.eq("OV-D-08 quoted %s: SWE's longitude, to nine decimals" % name,
                 abs(sky(q["jdUt"])[q["body"]]["lon"] - q["lon"]) <= 5e-10, True)
            for what, t in (("jdUt", q["jdUt"]), ("the oracle's instant", named[name])):
                c.eq("OV-D-08 quoted %s: %s read on the UT clock" % (name, what),
                     ("%04d-%02d-%02d" % swe.revjul(t)[:3], _hms(_clock(t, "UT"), hms)), (date, hms))
    c.done()


def test_state_polar():
    """OV-D-05: Tromsø 1995-06-21 03:30 CEST; the Lagna is computed (Cancer, with the positions OV §8.2 states, read
    from its text), reference 'lagna'; the longest path has six hops (houses 1, 7 and 8)."""
    c = Checker("OV-D-05 polar")
    st = STATES["polar"]
    lagna, lons, _r = _chart_at(_jd_of(st), _place(st))
    c.eq("OV-D-05 positions stated", _check_stated(c, "OV-D-05", lagna, lons), ["As"] + NINE)
    rec = bw.chart_bhavesha(True, None, lagna, lons, _keys(lagna, lons))
    check(c, "OV-D-05", rec, {
        "reference": "lagna",
        "f": [9, 12, 11, 11, 2, 5, 9, 9, 5, 2, 11, 11], "cf": [9, 11, 9, 8, 10, 12, 3, 2, 9, 5, 1, 12], "own": [11],
        "dus": {4: 8, 6: 12, 12: 12},
        "occ": {2: ["Ma"], 4: ["Ra"], 5: ["Ju"], 9: ["Sa", "Mo"], 10: ["Ke"], 11: ["Me", "Ve"], 12: ["Su"]},
        "terminals": [("own", [11], ALL)],
        "paths": {1: [1, 9, 5, 2, 12, 11, 11], 7: [7, 9, 5, 2, 12, 11, 11], 8: [8, 9, 5, 2, 12, 11, 11]},
    })
    hops = [len(p) - 1 for p in rec["paths"]]
    c.eq("OV-D-05 longest path: six hops, houses 1, 7, 8", (max(hops), [h for h in ALL if hops[h - 1] == 6]),
         (6, [1, 7, 8]))
    c.done()


def _prototype():
    """The frozen prototype objects of 08-bhavesha-web.js (window.INST.<name> = {...};), by name."""
    with open(PROTOTYPE, encoding="utf-8") as f:
        text = f.read()
    out, dec = {}, json.JSONDecoder()
    for m in re.finditer(r"window\.INST\.(\w+)\s*=\s*", text):
        out[m.group(1)] = dec.raw_decode(text[m.end():])[0]
    return out


def _from_prototype(p):
    """A prototype object in the OV §7 Record shape (its occupants drop the Lagna, OV §2.2; its maps become lists)."""
    return {
        "reference": {"Lagna": "lagna", "Candra": "moon"}[p["reference"]],
        "houses": [{"h": r["h"], "sign": r["sign"], "lord": r["lord"], "lord_house": r["lordHouse"],
                    "count_from_house": r["countFromHouse"], "own_house": r["ownHouse"],
                    "dusthana_from": r["dusthanaFrom"], "occupants": [o for o in r["occupants"] if o != "As"]}
                   for r in p["houses"]],
        "terminals": p["cycles"]["terminals"],
        "terminal_of": [p["cycles"]["terminalOf"][str(h)] for h in ALL],
        "paths": [p["cycles"]["paths"][str(h)] for h in ALL],
        "exchanges": [{"a": x["houses"][0], "b": x["houses"][1], "yoga_key": x["key"]} for x in p["exchanges"]],
    }


def test_prototype_data_agrees():
    """OV §8.2: the prototype generator's oracle data (bw, bwC2, bwPolar, bwUnknown; frozen design reference, not an
    authority) holds the same tables as this oracle for the reference, second, polar and unknown-time states."""
    c = Checker("OV §8.2 prototype data")
    proto = _prototype()
    c.eq("prototype objects", sorted(proto), ["bw", "bwC2", "bwPolar", "bwUnknown"])
    for name, state in (("bw", "reference"), ("bwC2", "secondChart"), ("bwPolar", "polar")):
        st = STATES[state]
        lagna, lons, _r = _chart_at(_jd_of(st), _place(st))
        mine = bw.chart_bhavesha(True, None, lagna, lons, _keys(lagna, lons))
        c.eq(name, {k: v for k, v in mine.items() if k != "source"}, _from_prototype(proto[name]))
    rec, _a, _res, _l = _unknown_chart(STATES["unknownTime"])
    c.eq("bwUnknown", {k: v for k, v in rec.items() if k != "source"}, _from_prototype(proto["bwUnknown"]))
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# OV §8 as test/fixtures/external/IR-OV.json transcribes it (a second transcription beside this file's own)
# ---------------------------------------------------------------------------------------------------------------------

ROW_FIELD = {"sign": "sign", "lord": "lord", "lordHouse": "lord_house", "countFromHouse": "count_from_house",
             "ownHouse": "own_house", "dusthanaFrom": "dusthana_from", "occupants": "occupants"}


def _fixture_fields(c, tag, rec, exp, lagna_lon, lons):
    """IR-OV.json `expected.<reference>` (its schema: each field checked only when present; an unknown field fails)."""
    hs = rec["houses"]

    def by_h(d):
        return {int(h): v for h, v in d.items()}
    col = {"lords": "lord", "lordHouse": "lord_house", "countFromHouse": "count_from_house"}
    some = {"lordsOf": "lord", "lordHouseOf": "lord_house", "occupantsIn": "occupants"}
    for field, want in exp.items():
        t = "%s %s" % (tag, field)
        if field in col:
            c.eq(t, [r[col[field]] for r in hs], want)
        elif field in some:
            c.eq(t, {h: hs[h - 1][some[field]] for h in by_h(want)}, by_h(want))
        elif field == "rows":
            c.eq(t, {h: {k: hs[h - 1][ROW_FIELD[k]] for k in f} for h, f in by_h(want).items()}, by_h(want))
        elif field == "ownHouse":
            c.eq(t, [r["h"] for r in hs if r["own_house"]], want)
        elif field == "dusthanaFrom":
            c.eq(t, {r["h"]: r["dusthana_from"] for r in hs if r["dusthana_from"] is not None}, by_h(want))
        elif field == "occupants":
            c.eq(t, {r["h"]: r["occupants"] for r in hs if r["occupants"]}, by_h(want))
        elif field == "terminals":
            c.eq(t, rec["terminals"], want)
        elif field == "terminalOf":
            c.eq(t, rec["terminal_of"], want)
        elif field == "paths":
            c.eq(t, {h: rec["paths"][h - 1] for h in by_h(want)}, by_h(want))
        elif field == "exchanges":
            c.eq(t, [{"a": x["a"], "b": x["b"], "yogaKey": x["yoga_key"]} for x in rec["exchanges"]], want)
        elif field == "yogaIds":
            par = _parivartana(lagna_lon, lons)
            c.eq(t, {k: par.get(k) for k in want}, want)
        else:
            c.eq(t + ": a field of the fixture's schema", False, True)


def test_fixture_vectors():
    """Every vector of test/fixtures/external/IR-OV.json: its input through the pure core (each stated field, both
    references where stated); for a vector that names a chart (`chart`, `chartInput`), the oracle's own chart of that
    input, through OV §4.1, carries expected[expectedFromChart] or no record, with the expectedIndeterminate keys."""
    c = Checker("IR-OV.json vectors")
    c.eq("vector ids = OV §8", sorted(v["id"] for v in VECTORS), sorted(
        [p[0] for p in PUBLISHED] + [t[0] for t in TEXT] + ["OV-D-01", "OV-D-02", "OV-D-03", "OV-D-04", "OV-D-05",
                                                            "OV-D-07", "OV-D-08"]))
    for v in VECTORS:
        inp = v.get("input", {})
        if "positionsFrom" in inp:
            c.eq(v["id"] + " input = " + inp["positionsFrom"], {k: inp[k] for k in ("lagna", "lon")},
                 {k: E10B[inp["positionsFrom"]][k] for k in ("lagna", "lon")})
        if "lon" in inp:
            for ref, exp in v["expected"].items():
                _fixture_fields(c, "%s %s" % (v["id"], ref), _record(ref, inp), exp, inp["lagna"], inp["lon"])
        if "chart" not in v and "chartInput" not in v:
            continue
        st = STATES[v["chart"]] if "chart" in v else {"input": v["chartInput"]}
        if st["input"].get("timeKnown") is False:
            rec, a, res, lons = _unknown_chart(st)
            lagna = _chart_at(res["working"]["jd"], _place(st))[0]
            ind = v["expectedIndeterminate"]
            c.eq(v["id"] + " indeterminate includes", [k for k in ind.get("includes", []) if k in a["indeterminate"]],
                 ind.get("includes", []))
            c.eq(v["id"] + " indeterminate excludes", [k for k in ind.get("excludes", []) if k in a["indeterminate"]],
                 [])
            c.eq(v["id"] + " moonSigns", len(a["moonSigns"]), ind["moonSigns"])
        else:
            lagna, lons, _r = _chart_at(_jd_of(st), _place(st))
            rec = bw.chart_bhavesha(st["input"].get("timeKnown"), None, lagna, lons, _keys(lagna, lons))
        want = v["expectedFromChart"]
        c.eq(v["id"] + " chart record", "absent" if rec is None else rec["reference"], want)
        if rec is not None:
            _fixture_fields(c, v["id"] + " chart", rec, v["expected"][want], lagna, lons)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# OV §9 items 2-5: properties on random charts and the §8 charts
# ---------------------------------------------------------------------------------------------------------------------


def _charts():
    """(tag, lagna_lon, lons) of 300 random charts (instants over the ephemeris range, latitudes -60 to 66) and of the
    §8 charts with their own longitudes."""
    rng = random.Random(1208)
    out = []
    for i in range(300):
        jd = rng.uniform(astro.JD_MIN + 1.0, astro.JD_MAX - 1.0)
        place = {"lat": rng.uniform(-60.0, 66.0), "lon": rng.uniform(-180.0, 180.0), "elevation": 0.0}
        lagna, lons, _r = _chart_at(jd, place)
        out.append(("random %d (jd %.5f)" % (i, jd), lagna, lons))
    for vid, src, _s, _l, _m, _i in PUBLISHED:
        out.append((vid, E10B[src]["lagna"], E10B[src]["lon"]))
    for vid, lagna, lons, _e, _i in TEXT:
        out.append((vid, lagna, lons))
    for name in ("reference", "secondChart", "polar"):
        lagna, lons, _r = _chart_at(_jd_of(STATES[name]), _place(STATES[name]))
        out.append((name, lagna, lons))
    return out


def _rows_ok(c, tag, rec, ref_lon, lons):
    """OV §9 item 2 (P-1) for one record counted from ref_lon (the Lagna, or the Moon): the §2.2 identities against
    the oracle's whole-sign houses (astro.house_of, AC §5.2) and lordships (functional.houses_ruled, FN §2.2)."""
    hs = rec["houses"]
    R = astro.sign_index(ref_lon)
    c.eq(tag + " 12 rows in order", [r["h"] for r in hs], ALL)
    c.eq(tag + " house keys", [list(r) for r in hs if list(r) != HOUSE_KEYS], [])
    by_house = {h: [] for h in ALL}
    for p in sorted(NINE, key=lambda p: (lons[p], NINE.index(p))):  # OV §2.4: by longitude, ties by CANON
        by_house[astro.house_of(lons[p], ref_lon)].append(p)
    bad = []
    for r in hs:
        h, lord = r["h"], r["lord"]
        ok = (r["sign"] == (R + h - 1) % 12
              and lord in SEVEN
              and h in functional.houses_ruled(lord, R)
              and r["lord_house"] == astro.house_of(lons[lord], ref_lon)
              and r["count_from_house"] == (r["lord_house"] - h) % 12 + 1
              and r["own_house"] == (r["lord_house"] == h) == (r["count_from_house"] == 1)
              and r["dusthana_from"] == (r["count_from_house"] if r["count_from_house"] in (6, 8, 12) else None)
              and r["occupants"] == by_house[h])
        if not ok:
            bad.append(r)
    c.eq(tag + " rows", bad, [])
    c.eq(tag + " every graha an occupant once", sorted(p for r in hs for p in r["occupants"]), sorted(NINE))


def _cycles_ok(c, tag, rec):
    """OV §9 item 3 (P-2): the OV §3.3 properties of the walks and terminals."""
    f = [r["lord_house"] for r in rec["houses"]]
    ts, tof, paths = rec["terminals"], rec["terminal_of"], rec["paths"]
    c.eq(tag + " at least one terminal", len(ts) >= 1, True)
    c.eq(tag + " basins partition 1..12", sorted(h for t in ts for h in t["basin"]), ALL)
    c.eq(tag + " basins ascending", [t["basin"] for t in ts if t["basin"] != sorted(t["basin"])], [])
    c.eq(tag + " terminals by first member", [t["members"][0] for t in ts], sorted(t["members"][0] for t in ts))
    for i, t in enumerate(ts):
        m = t["members"]
        c.eq(tag + " members start at their minimum", m[0], min(m))
        c.eq(tag + " members follow f and close", [f[x - 1] for x in m], m[1:] + m[:1])
        c.eq(tag + " members distinct", len(set(m)), len(m))
        c.eq(tag + " kind by size", t["kind"], {1: "own", 2: "exchange"}.get(len(m), "cycle"))
        c.eq(tag + " at most seven members", len(m) <= 7, True)
        c.eq(tag + " member lords distinct", len({rec["houses"][x - 1]["lord"] for x in m}), len(m))
        c.eq(tag + " basin = terminalOf", t["basin"], [h for h in ALL if tof[h - 1] == i])
    for h in ALL:
        p = paths[h - 1]
        c.eq(tag + " path %d starts at h, follows f" % h, (p[0], [f[x - 1] for x in p[:-1]]), (h, p[1:]))
        c.eq(tag + " path %d ends at its first repeat" % h, (len(set(p[:-1])), p[-1] in p[:-1]), (len(p) - 1, True))
        c.eq(tag + " path %d ends in its terminal" % h, p[-1] in ts[tof[h - 1]]["members"], True)
    own_members = sorted(t["members"][0] for t in ts if t["kind"] == "own")
    c.eq(tag + " ownHouse exactly the own terminals", [r["h"] for r in rec["houses"] if r["own_house"]], own_members)
    c.eq(tag + " exchanges = exchange terminals", [[x["a"], x["b"]] for x in rec["exchanges"]],
         [t["members"] for t in ts if t["kind"] == "exchange"])


def _relabel(rec, delta):
    """OV §9 item 4 (P-3): the 'lagna' record with every house number h replaced by ((h - 1 - delta) mod 12) + 1,
    re-sorted by OV §3.3 and §3.4."""
    def r(h):
        return (h - 1 - delta) % 12 + 1
    houses = sorted((dict(x, h=r(x["h"]), lord_house=r(x["lord_house"])) for x in rec["houses"]), key=lambda x: x["h"])
    terms = []
    for t in rec["terminals"]:
        m = [r(x) for x in t["members"]]
        k = m.index(min(m))
        terms.append({"members": m[k:] + m[:k], "kind": t["kind"], "basin": sorted(r(x) for x in t["basin"])})
    terms.sort(key=lambda t: t["members"][0])
    first = {h: t["members"][0] for t in terms for h in t["basin"]}
    order = [t["members"][0] for t in terms]
    paths = [None] * 12
    for p in rec["paths"]:
        paths[r(p[0]) - 1] = [r(x) for x in p]
    keys = {tuple(sorted((r(x["a"]), r(x["b"])))): x["yoga_key"] for x in rec["exchanges"]}
    return {
        "reference": "moon",
        "houses": houses,
        "terminals": terms,
        "terminal_of": [order.index(first[h]) for h in ALL],
        "paths": paths,
        "exchanges": [{"a": t["members"][0], "b": t["members"][1], "yoga_key": keys[tuple(t["members"])]}
                      for t in terms if t["kind"] == "exchange"],
        "source": bw.SOURCE["moon"],
    }


def test_properties():
    """OV §9 items 2-5 (P-1 rows, P-2 cycles, P-3 rotation, P-4 exchanges = the parivartana items) on 300 random
    charts and the §8 charts, under both references."""
    c = Checker("OV §9 P-1 P-2 P-3 P-4")
    kinds = set()
    for tag, lagna, lons in _charts():
        keys = _keys(lagna, lons)
        par = set(_parivartana(lagna, lons))
        la = bw.bhavesha_from("lagna", lagna, lons, keys)
        mo = bw.bhavesha_from("moon", lagna, lons, keys)
        for name, rec, ref_lon in (("lagna", la, lagna), ("moon", mo, lons["Mo"])):
            t = "%s %s" % (tag, name)
            c.eq(t + " keys", list(rec), RECORD_KEYS)
            c.eq(t + " reference, source", (rec["reference"], rec["source"]), (name, bw.SOURCE[name]))
            _rows_ok(c, t, rec, ref_lon, lons)
            _cycles_ok(c, t, rec)
            c.eq(t + " yogaKeys = parivartana items", sorted(x["yoga_key"] for x in rec["exchanges"]), sorted(par))
            kinds |= {x["kind"] for x in rec["terminals"]}
        delta = (bw.sign_of(lons["Mo"]) - bw.sign_of(lagna)) % 12
        c.eq(tag + " moon = lagna relabelled", mo, _relabel(la, delta))
    c.eq("every kind met", sorted(kinds), ["cycle", "exchange", "own"])
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# OV §4.1, §9 item 6: unknown time over 60 days
# ---------------------------------------------------------------------------------------------------------------------


def test_reference_rule():
    """OV §4.1: a known time (true, or absent) counts from the Lagna; an unknown time counts from the Moon when no
    bodies.<P>.sign key is listed (any other key may be), else there is no record; an unknown time without its keys is
    a contract error."""
    c = Checker("OV §4.1 reference rule")
    lons, lagna = TEXT[0][2], 5.0
    for tk in (True, None):
        c.eq("timeKnown %r" % tk, bw.chart_bhavesha(tk, None, lagna, lons, set())["reference"], "lagna")
    c.eq("known time ignores the keys", bw.chart_bhavesha(True, {"bodies.Mo.sign"}, lagna, lons, set())["reference"],
         "lagna")
    held = {"lagna", "houses", "bodies.Mo.nakshatra", "vargas.D9.Mo", "bodies.Sa.motion"}
    c.eq("unknown, signs held", bw.chart_bhavesha(False, held, lagna, lons, set()),
         bw.bhavesha_from("moon", None, lons, set()))
    for p in NINE:
        varying = held | {"bodies.%s.sign" % p}
        c.eq("unknown, %s changes sign" % p, bw.chart_bhavesha(False, varying, lagna, lons, set()), None)
    try:
        bw.chart_bhavesha(False, None, lagna, lons, set())
        c.eq("unknown without keys raises", False, True)
    except ValueError:
        c.eq("unknown without keys raises", True, True)
    c.done()


def test_unknown_time_sixty_days():
    """OV §9 item 6 (P-5): Chennai, 1987-08-01 to 1987-09-29, each date with an unknown time. The record is present
    exactly when no bodies.<P>.sign key is listed (bodies.Mo.sign exactly when moonSigns has two entries, UT §7.2);
    where present it counts from the Moon, and the known-time charts at 49 instants of the window [U0, U1) (every 30
    minutes from U0, and U1 - 1e-9 d: the window is half-open) give, counted from their Moon, the same record
    (occupants compared as sets): OV §4.2."""
    c = Checker("OV §9 P-5 unknown time")
    st = STATES["unknownTime"]
    place = _place(st)
    day = datetime(1987, 8, 1)
    present = absent = 0
    for i in range(60):
        d = day + timedelta(days=i)
        ymd = (d.year, d.month, d.day)
        tag = "%04d-%02d-%02d" % ymd
        rec, a, res, _l = _unknown_chart(st, ymd)
        sign_keys = [k for k in a["indeterminate"] if re.fullmatch(r"bodies\.\w+\.sign", k)]
        c.eq(tag + " Mo key iff two moonSigns", "bodies.Mo.sign" in sign_keys, len(a["moonSigns"]) > 1)
        c.eq(tag + " present iff no sign key", rec is not None, not sign_keys)
        if rec is None:
            absent += 1
            continue
        present += 1
        c.eq(tag + " reference", rec["reference"], "moon")
        want = _as_sets(rec)
        U0, U1 = res["U0"], res["U1"]
        instants = [U0 + k * (U1 - U0) / 48 for k in range(48)] + [U1 - 1e-9]
        for j, t in enumerate(instants):
            lagna, lons, _r = _chart_at(t, place)
            got = bw.bhavesha_from("moon", lagna, lons, _keys(lagna, lons))
            c.eq("%s known-time chart %d of 49" % (tag, j), _as_sets(got), want)
    c.eq("both outcomes met (present, absent)", (present > 0, absent > 0), (True, True))
    c.done()


def _as_sets(rec):
    """A record with each house's occupants as a set (OV §4.2: their order is a listing)."""
    return dict(rec, houses=[dict(h, occupants=set(h["occupants"])) for h in rec["houses"]])


# ---------------------------------------------------------------------------------------------------------------------
# OV §7, §9 items 7-8: the dump section
# ---------------------------------------------------------------------------------------------------------------------


def _case(**extra):
    jd = 2451545.0
    c = {"id": "J2000-Ujjain", "jd_ut": jd, "lat": 23.1765, "lon": 75.7885, "alt": 0.0, "tz_offset_hours": 5.5,
         "delta_t": swe.deltat(jd)}
    c.update(extra)
    return c


def _externals():
    return {k: dump._resolve(k) for k in dump.EXTERNAL}


def _from_dump(entry):
    """The two records of a dump entry, recomputed from its own `bodies` section (the Lagna and the nine grahas) and
    the oracle's yoga items for those positions."""
    b = entry["bodies"]
    lons = {p: b[p]["lon"] for p in NINE}
    keys = _keys(b["As"]["lon"], lons)
    return {"lagna": bw.bhavesha_from("lagna", b["As"]["lon"], lons, keys),
            "moon": bw.bhavesha_from("moon", None, lons, keys)}


def _bodies(case, entry):
    """The `bodies` the dump computes for a case: the entry's own section or, where the dump nulls that section because
    `bodies` declares no leaf of the case's calc patch (astro.VARIANTS has no yogas or jaimini leaf, and
    core.ayanamsa.mode is in astro.PENDING_LEAVES), the positions dump.core_dump computes before it is nulled:
    astro.positions under the case's calc patch and ΔT."""
    if entry["bodies"] is not None:
        return entry["bodies"]
    swe.set_delta_t_userdef(case["delta_t"])
    try:
        with dump_settings.case_scope(case):
            return astro.positions(case)[1]
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)


def _check_derived_lords(c, tag, entry, bodies):
    """OV §9 item 8 (ruling C4), on a dump entry whose "bhavesha-ext" is not null: in each record, house h's sign is
    (R + h - 1) mod 12 and its lord is OV §1's LORD of that sign (SPEC_LORD), R being floor(lon / 30) of the Lagna
    ('lagna') or the Moon ('moon') in the same case's `bodies`."""
    sec = entry["bhavesha-ext"]
    for name, body in (("lagna", "As"), ("moon", "Mo")):
        r = math.floor(bodies[body]["lon"] / 30)
        signs = [(r + i) % 12 for i in range(12)]
        houses = sec[name]["houses"]
        c.eq("%s %s: signs counted from the dumped %s (OV §9 item 8, C4)" % (tag, name, body),
             [x["sign"] for x in houses], signs)
        c.eq("%s %s: lords derived from the dumped signs (OV §9 item 8, C4)" % (tag, name),
             [x["lord"] for x in houses], [SPEC_LORD[s] for s in signs])


def test_dump_section():
    """OV §7: "bhavesha-ext" is computed in its place, with the keys in order; its two records are those of the case's
    own bodies and yoga items; every value is JSON (integers, booleans, strings, null, lists). OV §9 item 8: the dumped
    signs are counted from the dumped Lagna and Moon, and the dumped lords are OV §1's LORD of those signs."""
    c = Checker("OV §7 bhavesha-ext")
    externals = _externals()
    c.eq("registered and landed", externals["bhavesha-ext"][0], bw.bhavesha_ext)
    c.eq("declared variants", externals["bhavesha-ext"][1], tuple(bw.VARIANTS["bhavesha-ext"]))
    out = dump.dump_case(_case(), externals, dump.core_variants())
    sec = out["bhavesha-ext"]
    c.eq("present, in KEY_ORDER", ("bhavesha-ext" in out, list(out)),
         (True, [k for k in dump_registry.KEY_ORDER if k in out]))
    c.eq("section keys", list(sec), ["lagna", "moon"])
    for name in ("lagna", "moon"):
        rec = sec[name]
        c.eq(name + " record keys", list(rec), RECORD_KEYS)
        c.eq(name + " reference", rec["reference"], name)
        c.eq(name + " house keys", [list(h) for h in rec["houses"] if list(h) != HOUSE_KEYS], [])
        c.eq(name + " terminal keys", [list(t) for t in rec["terminals"]], [["members", "kind", "basin"]] * len(
            rec["terminals"]))
        c.eq(name + " exchange keys", [list(x) for x in rec["exchanges"]], [["a", "b", "yoga_key"]] * len(
            rec["exchanges"]))
    c.eq("= the case's own bodies and yoga items", sec, _from_dump(out))
    _check_derived_lords(c, "J2000-Ujjain", out, out["bodies"])
    c.eq("JSON round trip", json.loads(json.dumps(sec, allow_nan=False)), sec)
    c.done()


def test_dump_settings():
    """OV §4.3 "Settings": no setting of its own, so a yogas or sunrise patch leaves the section unchanged; a patch
    that moves positions (topocentric) moves it with the case's bodies; an ayanāṃśa mode is implemented; a leaf the
    oracle does not implement (the true node: astro.positions computes the mean node) nulls it. OV §9 item 8 on every
    entry but the true node's: the dumped lords are OV §1's LORD of the signs counted from the case's Lagna and Moon."""
    c = Checker("OV §4.3 bhavesha-ext under calc patches")
    externals = _externals()
    plain = dump.dump_case(_case(), externals, dump.core_variants())
    _check_derived_lords(c, "plain", plain, plain["bodies"])
    for patch in ({"yogas": {"gajakesari": "moon-kendra"}},
                  {"jaimini": {"dignity": {"relationshipMode": "naisargika"}}},
                  {"core": {"sunrise": {"definition": "upperLimbRefracted"}}}):
        case = _case(dump_settings={"calc": patch})
        got = dump.dump_case(case, externals, dump.core_variants())
        c.eq("unchanged under %s" % json.dumps(patch), got["bhavesha-ext"], plain["bhavesha-ext"])
        _check_derived_lords(c, json.dumps(patch), got, _bodies(case, got))
    topo = dump.dump_case(_case(dump_settings={"calc": {"core": {"positions": {"topocentric": True}}}}), externals,
                          dump.core_variants())
    c.eq("topocentric: the case's own bodies", topo["bhavesha-ext"], _from_dump(topo))
    _check_derived_lords(c, "topocentric", topo, topo["bodies"])
    case = _case(dump_settings={"calc": {"core": {"ayanamsa": {"mode": "RAMAN"}}}})
    raman = dump.dump_case(case, externals, dump.core_variants())
    c.eq("RAMAN computed", isinstance(raman["bhavesha-ext"], dict) and list(raman["bhavesha-ext"]) == ["lagna", "moon"],
         True)
    _check_derived_lords(c, "RAMAN", raman, _bodies(case, raman))
    nodes = dump.dump_case(_case(dump_settings={"calc": {"core": {"nodes": {"type": "true"}}}}), externals,
                           dump.core_variants())
    c.eq("true node: null", nodes["bhavesha-ext"], None)
    c.done()


def test_trial_chart():
    """OV §9 item 7 (P-6), through the BT6 dump option (IC §11) at the D1 Lagna flips of test/fixtures/bt6-flips.json:
    1 ms before a flip the 'lagna' record counts from `from`, at the flip from `to`, each the record of the trial
    chart (the case shifted by the offset); the 'moon' record does not read the Lagna."""
    c = Checker("OV §9 P-6 trial chart")
    externals = _externals()
    flips = [f for f in FLIPS if f["fact"] == "lagna" and f["varga"] == "D1"]
    c.eq("D1 Lagna flips in the fixture", len(flips) >= 3, True)
    for f in flips:
        tag = "%s at %+d ms" % (f["case"]["id"], f["atMs"])
        entries = []
        for v, sign in ((f["atMs"] - 1, f["from"]), (f["atMs"], f["to"])):
            case = dict(f["case"], dump_settings={"trial_offset_ms": v})
            entry = dump.dump_case(case, externals, dump.core_variants())
            sec = entry["bhavesha-ext"]
            c.eq("%s %+d: Lagna sign" % (tag, v - f["atMs"]), sec["lagna"]["houses"][0]["sign"], sign)
            c.eq("%s %+d: the trial chart's record" % (tag, v - f["atMs"]), sec, _from_dump(entry))
            _check_derived_lords(c, "%s %+d" % (tag, v - f["atMs"]), entry, entry["bodies"])
            entries.append(sec)
        c.eq(tag + " moon record unchanged", entries[0]["moon"], entries[1]["moon"])
    c.done()
