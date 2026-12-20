"""E6b vectors for the oracle: day divisions, day periods, moon events, polar availability and the Today panel
(docs/spec/panchanga.md §15-§16, cited "PS §x"; external vectors test/fixtures/external/E6b.json = E6B-X).

Run with pytest:
    python -I -m pytest oracle/tests/test_panchanga_periods.py

Expected values come only from the fixture's "expected" blocks (Drik Panchang pages, timeanddate.com, text tables),
never from the TypeScript engine. Fixture text other than "expected" is used with care, each in its own labelled check:
- "note" / "knownDifference" times are an independent pyswisseph check by the fixture author (N-version, not Drik);
- the spec's own tables (§15.1, §15.5, §15.6, §15.9) are compared with the module constants;
- test_fixture_consistency checks the fixture against itself (contiguous lists, "published" text, the table order of
  flags.unavailable), so a transcription slip shows up as a fixture failure, not as an oracle failure.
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
import re
import shutil
import subprocess
import sys
import tempfile


import swisseph as swe

import _vec
import astro
import compare  # oracle/compare.py: the cross-check tolerances
import dump  # oracle/dump.py: resolves the registry entry
import dump_registry
import dump_settings
import panchanga as p
import panchanga_ext as x
import panchanga_periods as pp

SEC = 1.0 / 86400
MIN = 60 * SEC
FIXTURE = os.path.join(_vec.ROOT, "test", "fixtures", "external", "E6b.json")
with open(FIXTURE, encoding="utf-8") as _f:
    E6B = json.load(_f)
VEC = {v["id"]: v for v in E6B["vectors"]}
SEEN = set()  # vector ids exercised (test_zz_every_vector_exercised)

# E6B-X tolerances (PS §15.16; each vector's "tolerance" block)
TOL_SUN = 1 * MIN  # sunrise-anchored periods, moon events
TOL_NAK = 2 * MIN  # varjyam / amrita, tithi, karana, nakshatra ends, bhadra karana instants
TOL_YOGA = 3 * MIN
TOL_POLAR = 3 * MIN
TOL_LIMB = {"tithi": TOL_NAK, "nakshatra": TOL_NAK, "karana": TOL_NAK, "yoga": TOL_YOGA}

# PS §6 spelling variants (Drik spellings in the fixture -> engine names)
KARANA_ALIASES = {"Garaja": "Gara", "Vanij": "Vanija", "Bhadra": "Vishti", "Nagava": "Naga",
                  "Kinstughna": "Kimstughna", "Chatushpad": "Chatushpada"}
# PS §15.5 table: Drik label -> quality
DRIK_LABEL_QUALITY = {"Best": "favourable", "Good": "favourable", "Gain": "favourable", "Neutral": "neutral",
                      "Bad": "unfavourable", "Evil": "unfavourable", "Loss": "unfavourable"}
DRIK_CHOG_SPELLING = {"Udvega": "Udveg", "Amrita": "Amrit", "Roga": "Rog", "Labha": "Labh", "Shubha": "Shubh",
                      "Chara": "Chal", "Kala": "Kaal"}

_ISO = re.compile(r"(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?(Z|[+-]\d{2}:\d{2})")


def iso_jd(s):
    """First ISO instant in s -> JD UT."""
    m = _ISO.search(s)
    if not m:
        raise ValueError("no ISO instant in %r" % s)
    y, mo, d, hh, mi, ss, z = m.groups()
    off = 0.0 if z == "Z" else (1 if z[0] == "+" else -1) * (int(z[1:3]) + int(z[4:6]) / 60.0)
    h = int(hh) + int(mi) / 60.0 + (float(ss) if ss else 0.0) / 3600.0
    return swe.julday(int(y), int(mo), int(d), h - off, swe.GREG_CAL)


def iso_offset_hours(s):
    m = _ISO.search(s)
    z = m.group(7)
    return 0.0 if z == "Z" else (1 if z[0] == "+" else -1) * (int(z[1:3]) + int(z[4:6]) / 60.0)


# ------------------------------------------------------------------------------------------------ records


def vec_settings(v):
    patch = {}
    for s in v["input"].get("settings", []):
        patch.update(s)
    return pp.settings(patch)


def vec_place(v):
    pl = v["input"]["place"]
    if isinstance(pl, str):  # "New Delhi as BALA-DEL-2025-01-14"
        pl = VEC["BALA-DEL-2025-01-14"]["input"]["place"]
    return pl


def vec_tz(v):
    """The place's civil offset on the vector's date (hours), from the clock note or the first ISO instant."""
    clock = v["input"].get("clock", "")
    m = re.search(r"UTC([+-])(\d{2}):(\d{2})", clock)
    if m:
        return (1 if m.group(1) == "+" else -1) * (int(m.group(2)) + int(m.group(3)) / 60.0)
    pl = vec_place(v)
    if pl["tz"] == "Asia/Kolkata":
        return 5.5
    m = _ISO.search(json.dumps(v["expected"]))
    return iso_offset_hours(m.group(0))


_CACHE = {}


def sky_for(v, s=None):
    pl = vec_place(v)
    s = s or vec_settings(v)
    k = p.date_line_shift(vec_tz(v), pl["lon"])
    return pp.SunSky(pl["lat"], pl["lon"], pl.get("elevation", 0), k, s)


def record(v, date=None, s=None, natal=None):
    date = date or v["input"]["date"]
    pl = vec_place(v)
    s = s or vec_settings(v)
    key = (date, pl["lat"], pl["lon"], tuple(sorted((k, str(val)) for k, val in s.items())), json.dumps(natal))
    if key not in _CACHE:
        y, m, d = (int(t) for t in date.split("-"))
        _CACHE[key] = pp.day_record(y, m, d, pl["lat"], pl["lon"], natal=natal, sky=sky_for(v, s))
    return _CACHE[key]


def span_check(c, lab, got, exp, tol):
    """Compare a {start, end} span (or None) with a fixture span (or None)."""
    if exp is None:
        c.eq(lab + " is null", got, None)
        return
    if got is None:
        c.eq(lab + " present", None, "span")
        return
    c.close(lab + ".start", got["start"], iso_jd(exp["start"]), tol)
    c.close(lab + ".end", got["end"], iso_jd(exp["end"]), tol)


def tiles(items, a, b):
    """True iff the spans are contiguous and exactly cover [a, b)."""
    if not items or items[0]["start"] != a or items[-1]["end"] != b:
        return False
    return all(items[i]["end"] == items[i + 1]["start"] for i in range(len(items) - 1))


# ------------------------------------------------------------------------------------------------ spec tables


def test_tables_match_spec_and_fixture():
    """PS §15.1, §15.5, §15.6, §15.9 tables (spec text) and E6B-X TAB-DUR / TAB-VARJ-AMRITA = module constants."""
    c = _vec.Checker("E6B tables (spec + TAB-*)")
    spec = _vec.read_spec("panchanga.md")
    # §15.1 kalam parts
    rows = _vec.md_table_after(spec, "### 15.1 Rahu kalam, Yamaganda, Gulika kalam")
    names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    c.eq("§15.1 rows", [r[0] for r in rows], names)
    for i, r in enumerate(rows):
        c.eq("§15.1 %s" % r[0], pp.KALAM_PARTS[i], tuple(int(v) for v in r[1:4]))
    # §15.5 choghadiya names / quality
    rows = _vec.md_table_after(spec, "### 15.5 Choghadiya")
    codes = {"Sun": "Su", "Moon": "Mo", "Mars": "Ma", "Mercury": "Me", "Jupiter": "Ju", "Venus": "Ve", "Saturn": "Sa"}
    c.eq("§15.5 rows", len(rows), 7)
    for r in rows:
        c.eq("§15.5 %s" % r[0], pp.CHOGHADIYA[codes[r[0]]], (r[1], r[4]))
        c.eq("§15.5 %s Drik spelling" % r[0], DRIK_CHOG_SPELLING[r[2]], r[1])
        c.eq("§15.5 %s Drik label" % r[0], DRIK_LABEL_QUALITY[r[3]], r[4])
    # §15.6 durmuhurta
    rows = _vec.md_table_after(spec, "### 15.6 Durmuhurta")
    for i, r in enumerate(rows):
        spans = [(m.group(1), int(m.group(2))) for m in re.finditer(r"(day|night) (\d+)", r[1])]
        c.eq("§15.6 vara %d" % i, pp.DURMUHURTA[i], spans)
    # §15.9 varjyam / amrita (two side-by-side halves)
    rows = _vec.md_table_after(spec, "### 15.9 Varjyam (tyajya) and Amrita kala")
    got = {}
    for r in rows:
        for off in (0, 5):
            if off + 3 < len(r) and r[off].strip().isdigit():
                idx = int(r[off])
                varj = tuple(int(t) for t in re.findall(r"\d+", r[off + 2]))
                got[idx] = (varj, (int(r[off + 3]),))
    c.eq("§15.9 27 rows", sorted(got), list(range(27)))
    for i in range(27):
        c.eq("§15.9 row %d" % i, (pp.VARJYAM_GHATI[i], pp.AMRITA_GHATI[i]), got.get(i))
    # E6B-X TAB-DUR
    v = VEC["TAB-DUR"]
    SEEN.add(v["id"])
    for key, spans in v["expected"].items():
        i = int(key.split()[0])
        c.eq("TAB-DUR %s" % key, pp.DURMUHURTA[i], [(a, b) for a, b in spans])
    # E6B-X TAB-VARJ-AMRITA
    v = VEC["TAB-VARJ-AMRITA"]
    SEEN.add(v["id"])
    rows = v["expected"]["rows"]
    c.eq("TAB-VARJ-AMRITA rows", [r["nakshatra"] for r in rows], list(range(27)))
    for r in rows:
        i = r["nakshatra"]
        c.eq("TAB-VARJ-AMRITA %s varjyam" % r["name"], list(pp.VARJYAM_GHATI[i]), r["varjyamGhati"])
        c.eq("TAB-VARJ-AMRITA %s amrita" % r["name"], list(pp.AMRITA_GHATI[i]), r["amritaGhati"])
    c.eq("TAB-VARJ-AMRITA window", pp.WINDOW_GHATI, v["expected"]["windowLengthGhati"])
    # the evidence block: every Drik-derived offset is within 0.035 ghati of the table value it is filed under
    worst = 0.0
    for row in v["evidence"]:
        for kind in row["drikDaily"]:
            for w in kind["windows"]:
                if "derivedGhatiOffset" in w:
                    worst = max(worst, abs(w["derivedGhatiOffset"] - kind["ghati"]))
                    table = pp.VARJYAM_GHATI if kind["kind"] == "varjyam" else pp.AMRITA_GHATI
                    c.eq("evidence %s %s %s in table" % (row["name"], kind["kind"], kind["ghati"]),
                         kind["ghati"] in table[row["nakshatra"]], True)
    c.eq("evidence offsets within 0.035 ghati (worst %.3f)" % worst, worst <= 0.035, True)
    c.done()


# ------------------------------------------------------------------------------------------------ DAY-* records

# fixture "note" / "knownDifference" moon events (independent pyswisseph check; N-version, not Drik)
NOTE_MOON = {
    "DAY-TRD-2025-01-23": ("sets", ["2025-01-23T09:28+01:00", "2025-01-24T08:53+01:00"],
                           ["09:28 Jan 23", "08:53 Jan 24"]),
    "DAY-TRD-2025-02-06": ("rises", ["2025-02-06T08:54+01:00", "2025-02-07T08:12+01:00"],
                           ["08:54 Feb 6", "08:12 Feb 7"]),
}
GRAZING = {"DAY-TRD-2025-02-06": ("2025-02-07T07:31+01:00", "2025-02-07 07:31 CET")}


def check_day(c, v):
    vid = v["id"]
    SEEN.add(vid)
    exp = v["expected"]
    pl = vec_place(v)
    rec = record(v)
    W0, W1 = rec["window"]["start"], rec["window"]["end"]
    c.eq(vid + " vara", rec["vara"]["index"] if rec["vara"] else None, exp["vara"])
    c.close(vid + " sunrise", rec["sun"]["sunrise"], iso_jd(exp["sunrise"]), TOL_SUN)
    c.close(vid + " sunset", rec["sun"]["sunset"], iso_jd(exp["sunset"]), TOL_SUN)
    tol_len = 10.0 if abs(pl["lat"]) < 35 else 60.0
    c.close(vid + " dinamana s", rec["dinamana"] * 86400, exp["dinamanaSeconds"], tol_len)
    c.close(vid + " ratrimana s", rec["ratrimana"] * 86400, exp["ratrimanaSeconds"], tol_len)
    for key in ("rahuKalam", "yamaganda", "gulikaKalam", "abhijit"):
        span_check(c, vid + " " + key, rec[key], exp[key], TOL_SUN)
    per, mine = exp["periods"], rec["periods"]
    c.eq(vid + " durmuhurta spans", [(d["part"], d["muhurta"]) for d in mine["durmuhurta"]],
         [(d["part"], d["muhurta"]) for d in per["durmuhurta"]])
    for i, (g, e) in enumerate(zip(mine["durmuhurta"], per["durmuhurta"])):
        span_check(c, "%s durmuhurta[%d]" % (vid, i), g, e, TOL_SUN)
    span_check(c, vid + " nishita", mine["nishita"], per["nishita"], TOL_SUN)
    span_check(c, vid + " brahmaMuhurta", mine["brahmaMuhurta"], per["brahmaMuhurta"], TOL_SUN)
    for key in ("varjyam", "amritaKala"):
        c.eq("%s %s (nakshatra, ghati)" % (vid, key), [(w["nakshatra"], w["ghati"]) for w in mine[key]],
             [(w["nakshatra"], w["ghati"]) for w in per[key]])
        for i, (g, e) in enumerate(zip(mine[key], per[key])):
            span_check(c, "%s %s[%d]" % (vid, key, i), g, e, TOL_NAK)
    # A boundary page (E6B-X file comment, karanaNearNextSunrise): the karana entries after the boundary karana and
    # the Bhadra span are not asserted from the page; check_boundary_karana asserts the bounds the vector states.
    boundary = exp.get("karanaNearNextSunrise")
    if boundary is not None:
        check_boundary_karana(c, vid, rec, boundary)
    c.eq(vid + " bhadra count", len(mine["bhadra"]), len(per["bhadra"]) if boundary is None else len(mine["bhadra"]))
    for i, (g, e) in enumerate(zip(mine["bhadra"], per["bhadra"] if boundary is None else [])):
        # ±1 min where the endpoint is the clip to W (a sunrise), ±2 min where it is a karana instant
        c.close("%s bhadra[%d].start" % (vid, i), g["start"], iso_jd(e["start"]),
                TOL_SUN if g["start"] == W0 else TOL_NAK)
        c.close("%s bhadra[%d].end" % (vid, i), g["end"], iso_jd(e["end"]), TOL_SUN if g["end"] == W1 else TOL_NAK)
    # moon events (PS §15.11): first of each kind vs Drik; grazing / multiple events vs the fixture notes
    me = rec["moonEvents"]
    for kind, key, lst in (("firstRise", "moonrise", "rises"), ("firstSet", "moonset", "sets")):
        e = exp["moonEvents"][kind]
        if isinstance(e, str) and e.startswith("GRAZING"):
            iso, text = GRAZING[vid]
            c.eq(vid + " knownDifference names the grazing set", text in v["knownDifference"], True)
            c.eq(vid + " grazing: one set", len(me[lst]), 1)
            if me[lst]:
                c.close(vid + " grazing set (pyswisseph check, not Drik)", me[lst][0], iso_jd(iso), TOL_SUN)
        elif e is None:
            c.eq("%s %s is null (\"No ...\")" % (vid, key), me[key], None)
        else:
            c.close("%s %s" % (vid, key), me[key], iso_jd(e), TOL_SUN)
    for lst in ("rises", "sets"):
        ev = me[lst]
        c.eq("%s %s strictly increasing in W" % (vid, lst),
             all(W0 <= a < W1 for a in ev) and all(ev[i] < ev[i + 1] for i in range(len(ev) - 1)), True)
    if vid in NOTE_MOON:
        lst, isos, texts = NOTE_MOON[vid]
        c.eq(vid + " note names the events", all(t in v["note"] for t in texts), True)
        c.eq(vid + " note: %d %s" % (len(isos), lst), len(me[lst]), len(isos))
        for i, (g, iso) in enumerate(zip(me[lst], isos)):
            c.close("%s %s[%d] (pyswisseph check, not Drik)" % (vid, lst, i), g, iso_jd(iso), TOL_SUN)
    # limbs
    for el in ("tithi", "nakshatra", "yoga", "karana"):
        got, want = rec[el], exp["limbs"][el]
        if el == "karana" and boundary is not None:
            want = want[:[KARANA_ALIASES.get(e["name"], e["name"]) for e in want].index(boundary["karana"]) + 1]
            got = got[:len(want)]
        c.eq("%s %s count" % (vid, el), len(got), len(want))
        for i, (g, e) in enumerate(zip(got, want)):
            lab = "%s %s[%d]" % (vid, el, i)
            if el == "karana" and boundary is not None and i == len(want) - 1:
                c.eq(lab + " name (boundary karana)", g["name"], boundary["karana"])
                continue  # its end is asserted in check_boundary_karana
            if el == "karana":
                c.eq(lab + " name", g["name"], KARANA_ALIASES.get(e["name"], e["name"]))
                c.eq(lab + " bhadra", g["bhadra"], e["bhadra"])
                c.eq(lab + " kshaya is false", g["kshaya"], False)
            else:
                c.eq(lab + " index", g["index"], e["index"])
            if e["end"] is None or e["end"] == "Full Night":
                # null: Drik printed the name without an end; "Full Night": Drik's text for an element that lasts
                # past the next sunrise (PS §9.2 / line "Drik prints \"Full Night\""): both = last entry, past sr1
                c.eq(lab + " runs past the next sunrise", (i == len(got) - 1, g["pastNextSunrise"]), (True, True))
            else:
                c.close(lab + " end", g["end"], iso_jd(e["end"]), TOL_LIMB[el])
                c.eq(lab + " ends before the next sunrise", g["pastNextSunrise"], False)
    for el in ("tithi", "nakshatra", "yoga"):
        kv = exp["kshayaVriddhi"][el]
        c.eq("%s %s udaya" % (vid, el), rec["udaya"][el], kv["udaya"])
        c.eq("%s %s kshaya" % (vid, el), [e["index"] for e in rec[el] if e["kshaya"]], kv["kshaya"])
        c.eq("%s %s vriddhi" % (vid, el), rec["vriddhi"][el], kv["vriddhi"])
    sr1 = rec["sun"]["nextSunrise"]
    near_sr1 = any(abs(e["end"] - sr1) < 60 * SEC for el in ("tithi", "nakshatra", "yoga") for e in rec[el])
    c.eq(vid + " kshayaVriddhiNearSunrise", bool(rec["flags"]["nearBoundary"]) or near_sr1,
         exp["kshayaVriddhiNearSunrise"])
    c.eq(vid + " not polar", (rec["flags"]["unavailable"], rec["warnings"]), ([], []))


def check_boundary_karana(c, vid, rec, boundary):
    """E6B-X karanaNearNextSunrise (DAY-CHE-2025-01-23): the printed end of the boundary karana equals the printed next
    sunrise to the minute. Asserted: it ends within ±2 min of the printed end and of sr1; if Vishti follows, it is the
    last entry and its Bhadra span is the clip [Vishti start, sr1), at most 2 min long; otherwise the boundary karana
    runs past sr1 and there is no Bhadra span."""
    sr1 = rec["sun"]["nextSunrise"]
    names = [e["name"] for e in rec["karana"]]
    c.eq(vid + " boundary karana listed", boundary["karana"] in names, True)
    if boundary["karana"] not in names:
        return
    i = names.index(boundary["karana"])
    k = rec["karana"][i]
    c.close(vid + " boundary karana end (printed)", k["end"], iso_jd(boundary["printedEnd"]), TOL_NAK)
    c.close(vid + " boundary karana end (sr1)", k["end"], sr1, TOL_NAK)
    if i == len(names) - 1:
        c.eq(vid + " boundary karana last: past sr1, no Bhadra", (k["pastNextSunrise"], rec["periods"]["bhadra"]),
             (True, []))
    else:
        nxt = rec["karana"][i + 1]
        c.eq(vid + " after the boundary karana: Vishti only", names[i + 1:], ["Vishti"])
        c.eq(vid + " Bhadra = [Vishti start, sr1)", rec["periods"]["bhadra"], [{"start": nxt["start"], "end": sr1}])
        c.eq(vid + " Vishti starts within 2 min of sr1", 0 <= sr1 - nxt["start"] <= TOL_NAK, True)


def test_day_vectors():
    c = _vec.Checker("E6B-X DAY-* (Drik day pages)")
    for vid in sorted(k for k in VEC if k.startswith("DAY-")):
        check_day(c, VEC[vid])
    c.done()


def test_moon_definition():
    """MOON-DEF: the stated reproduction counts over the DAY-* pages under the PS §15.11 definition."""
    c = _vec.Checker("E6B-X MOON-DEF")
    v = VEC["MOON-DEF"]
    SEEN.add(v["id"])
    events = {"DEL": 0, "CHE": 0, "TRD": 0}
    worst = {"DEL": 0.0, "CHE": 0.0, "TRD": 0.0}
    nulls = reproduced = 0
    for vid in sorted(k for k in VEC if k.startswith("DAY-")):
        place = vid.split("-")[1]
        me = record(VEC[vid])["moonEvents"]
        for kind, key in (("firstRise", "moonrise"), ("firstSet", "moonset")):
            e = VEC[vid]["expected"]["moonEvents"][kind]
            if isinstance(e, str) and e.startswith("GRAZING"):
                nulls += 1  # Drik printed "No Moonset"; the record lists the grazing set (not reproduced)
            elif e is None:
                nulls += 1
                reproduced += me[key] is None
            else:
                events[place] += 1
                if me[key] is not None:
                    worst[place] = max(worst[place], abs(me[key] - iso_jd(e)) / MIN)
    # the counts the vector states (its "firstEventsAndNulls" text), over every DAY-* page
    text = v["expected"]["firstEventsAndNulls"]
    stated = tuple(int(re.search(r"(\d+) %s events" % city, text).group(1)) for city in ("Delhi", "Chennai", "Trondheim"))
    m = re.search(r"(\d+) of the (\d+) printed", text)
    pages = tuple(int(re.search(r"\((?:DRIK-DP2, )?(\d+) pages\)", s_).group(1)) for s_ in v["input"]["places"])
    c.eq("pages (Delhi, Chennai, Trondheim) = the DAY-* vectors",
         pages, tuple(sum(1 for k in VEC if k.startswith("DAY-" + p_ + "-")) for p_ in ("DEL", "CHE", "TRD")))
    c.eq("events (Delhi, Chennai, Trondheim)", (events["DEL"], events["CHE"], events["TRD"]), stated)
    c.eq("printed nulls / reproduced", (nulls, reproduced), (int(m.group(2)), int(m.group(1))))
    for place, w in worst.items():
        c.eq("%s worst |Δ| %.2f min within ±1 min" % (place, w), w <= 1.0, True)
    c.eq("definition text", v["expected"]["definition"].startswith(
        "rise_trans(SE_MOON, SE_CALC_RISE|SE_BIT_DISC_CENTER|SE_BIT_NO_REFRACTION)"), True)
    c.eq("module definition (bits, altitude 0)",
         (astro.MOON_DEFINITIONS[pp.MOON_OPTS.definition], pp.MOON_OPTS.use_elevation),
         (swe.BIT_DISC_CENTER | swe.BIT_NO_REFRACTION, False))
    # one Moon search (PS §15.11, AC §6.5): the record's search is astro's, whatever core.sunrise.* says, so a change
    # to AC §6.5's SE call (C51's slow search) reaches the record through astro alone
    s = pp.settings({"core.sunrise.definition": "upperLimbRefracted", "core.sunrise.useElevation": True})
    t0 = swe.julday(2025, 1, 12, 0.0, swe.GREG_CAL)
    for lat, lon in ((28.6139, 77.209), (60.0, 10.0), (63.4305, 10.3951)):
        sky = pp.SunSky(lat, lon, 2500.0, 0, s)
        for kind in ("rise", "set"):
            c.eq("moon_search %s at %g° = astro.moon_search (hinduGeometric, altitude 0)" % (kind, lat),
                 sky.moon_search(t0, kind), astro.moon_search(t0, lat, lon, kind))
    c.done()


# ------------------------------------------------------------------------------------------------ CHOG / HORA


def test_choghadiya_vectors():
    c = _vec.Checker("E6B-X CHOG-* (Drik choghadiya)")
    recs = {}
    for vid in sorted(k for k in VEC if k.startswith("CHOG-")):
        v = VEC[vid]
        SEEN.add(vid)
        rec = record(v)
        recs[v["input"]["date"]] = rec
        exp = v["expected"]
        c.eq(vid + " vara", rec["vara"]["index"], exp["vara"])
        for part in ("day", "night"):
            got, want = rec["choghadiya"][part], exp[part]
            c.eq("%s %s count" % (vid, part), len(got), len(want))
            for j, (g, e) in enumerate(zip(got, want)):
                lab = "%s %s[%d]" % (vid, part, j)
                c.eq(lab + " name/lord/quality", (g["name"], g["lord"], g["quality"]),
                     (e["name"], e["lord"], e["quality"]))
                spell, label = [t.strip() for t in e["drikLabel"].split("-")]
                c.eq(lab + " drikLabel", (DRIK_CHOG_SPELLING[spell], DRIK_LABEL_QUALITY[label]),
                     (g["name"], g["quality"]))
                c.close(lab + ".start", g["start"], iso_jd(e["start"]), TOL_SUN)
                c.close(lab + ".end", g["end"], iso_jd(e["end"]), TOL_SUN)
    # choghadiyaFollowing (PS §15.5) = the next day's first day part, where the next page is in the fixture
    for date, rec in sorted(recs.items()):
        y, m, d = (int(t) for t in date.split("-"))
        nxt = x.civil_date(swe.julday(y, m, d, 12.0, swe.GREG_CAL) + 1, 0.0)
        key = "%04d-%02d-%02d" % nxt
        f = rec["choghadiyaFollowing"]
        c.eq(date + " choghadiyaFollowing lord", f["lord"], pp.WEEKDAY_LORD[(rec["vara"]["index"] + 1) % 7])
        if key in recs:
            first = VEC["CHOG-DEL-" + key]["expected"]["day"][0]
            c.eq(date + " choghadiyaFollowing = next page day[0]", (f["lord"], f["name"], f["quality"]),
                 (first["lord"], first["name"], first["quality"]))
            c.close(date + " choghadiyaFollowing.start", f["start"], iso_jd(first["start"]), TOL_SUN)
    c.done()


def test_hora_vectors():
    c = _vec.Checker("E6B-X HORA-* (Drik hora)")
    recs = {}
    for vid in ("HORA-DEL-2025-01-14", "HORA-DEL-2025-01-15"):
        v = VEC[vid]
        SEEN.add(vid)
        rec = record(v)
        recs[vid] = rec
        exp = v["expected"]
        c.eq(vid + " vara", rec["vara"]["index"], exp["vara"])
        c.eq(vid + " 24 lords", [h["lord"] for h in rec["horas"]], [h["lord"] for h in exp["horas"]])
        for i, (g, e) in enumerate(zip(rec["horas"], exp["horas"])):
            c.close("%s horas[%d].start" % (vid, i), g["start"], iso_jd(e["start"]), TOL_SUN)
            c.close("%s horas[%d].end" % (vid, i), g["end"], iso_jd(e["end"]), TOL_SUN)
        if "horaFollowing" in exp:
            c.eq(vid + " horaFollowing lord", rec["horaFollowing"]["lord"], exp["horaFollowing"]["lord"])
    a, b = recs["HORA-DEL-2025-01-14"], recs["HORA-DEL-2025-01-15"]
    c.eq("horaFollowing(14) = first hora of 15 (Drik)", a["horaFollowing"]["lord"],
         VEC["HORA-DEL-2025-01-15"]["expected"]["horas"][0]["lord"])
    c.close("horaFollowing(14).start vs Drik 15 first start", a["horaFollowing"]["start"],
            iso_jd(VEC["HORA-DEL-2025-01-15"]["expected"]["horas"][0]["start"]), TOL_SUN)
    c.close("horaFollowing(14).start = sunrise(15)", a["horaFollowing"]["start"], b["sun"]["sunrise"], 1e-9)
    c.done()


# ------------------------------------------------------------------------------------------------ polar


def _window_expected(rec, spec_):
    a, b = spec_
    sr0 = rec["sun"]["sunrise"]
    if a == "sr0" and b == "sr1":
        return (sr0, rec["sun"]["nextSunrise"])
    if a == "sr0" and b == "sr0 + 1 d":
        return (sr0, sr0 + 1)
    m = re.fullmatch(r"local-mean midnight of (\d{4})-(\d{2})-(\d{2})", a)
    if m and b == "+1 d":
        y, mo, d = (int(t) for t in m.groups())
        return (rec["_jd0"], rec["_jd0"] + 1)
    raise ValueError("unhandled window %r" % (spec_,))


def _defined_check(c, lab, rec, item):
    """The fixture's "defined" phrases -> checks on the record."""
    W0, W1 = rec["window"]["start"], rec["window"]["end"]
    U = rec["flags"]["unavailable"]
    if item in ("vara", "rahuKalam", "yamaganda", "gulikaKalam", "dinamana"):
        c.eq(lab, rec[item] is not None and item not in U, True)
    elif item.startswith("vara (6, Saturday: the vara needs only the sunrise, astro-core §6.4.3)"):
        c.eq(lab, (rec["vara"], "vara" in U, rec["availability"]["DAY"]), ({"index": 6, "lord": "Sa"}, False, False))
    elif item.startswith("abhijit (Wednesday"):
        c.eq(lab, (rec["vara"]["index"], rec["abhijit"], "abhijit" in U), (3, None, False))
    elif item == "muhurtas.day[15]":
        c.eq(lab, len(rec["muhurtas"]["day"]), 15)
    elif item == "horas[0..11]":
        c.eq(lab, len(rec["horas"]), 12)
    elif item == "choghadiya.day[8]":
        c.eq(lab, len(rec["choghadiya"]["day"]), 8)
    elif item.startswith("durmuhurta (Wednesday: d8)"):
        c.eq(lab, [(d["part"], d["muhurta"]) for d in rec["periods"]["durmuhurta"]], [("day", 8)])
    elif item == "brahmaMuhurta":
        c.eq(lab, rec["periods"]["brahmaMuhurta"] is not None, True)
    elif item.startswith("brahmaMuhurta = [ssP + 13·NP/15, ssP + 14·NP/15)"):
        b = rec["periods"]["brahmaMuhurta"]
        ssP = rec["sun"]["previousSunset"]
        NP = rec["sun"]["sunrise"] - ssP
        c.eq(lab, b == {"start": ssP + 13 * NP / 15, "end": ssP + 14 * NP / 15}, True)
        c.close(lab + " NP ≈ 67 min", NP, 67 * MIN, 2 * TOL_POLAR)
    elif item == "element lists over W":
        c.eq(lab, all(tiles([{"start": max(e["start"], W0), "end": min(e["end"], W1)} for e in rec[el]], W0, W1)
                      for el in pp.LIST_ELEMENTS), True)
    elif item == "following":
        c.eq(lab, all(len(rec["following"][el]) == 2 for el in pp.FOLLOWING_ELEMENTS), True)
    elif item == "moonEvents":
        me = rec["moonEvents"]
        c.eq(lab, all(W0 <= t < W1 for t in me["rises"] + me["sets"]), True)
    elif item == "varjyam/amritaKala/bhadra over W":
        per = rec["periods"]
        c.eq(lab, all(W0 <= w["start"] < W1 for w in per["varjyam"] + per["amritaKala"])
             and all(W0 <= b["start"] < b["end"] <= W1 for b in per["bhadra"]), True)
    else:
        raise ValueError("unhandled 'defined' item %r" % item)


def test_polar_vectors():
    c = _vec.Checker("E6B-X POL-* (Tromsø availability)")
    for vid in sorted(k for k in VEC if k.startswith("POL-")):
        v = VEC[vid]
        SEEN.add(vid)
        exp = v["expected"]
        sky = sky_for(v)
        y, m, d = (int(t) for t in v["input"]["date"].split("-"))
        rec = pp.day_record(y, m, d, sky.lat, sky.lon, sky=sky)
        rec["_jd0"] = sky.jd0(y, m, d)
        for key in ("sunrise", "sunset", "nextSunrise", "previousSunrise", "previousSunset"):
            if key not in exp:
                continue
            got = rec["sun"][key]
            if exp[key] is None:
                c.eq("%s %s is NONE" % (vid, key), got, None)
            else:
                c.close("%s %s" % (vid, key), got, iso_jd(exp[key]), TOL_POLAR)
        av = rec["availability"]
        c.eq(vid + " DAY/NIGHT/PREV_NIGHT", (av["DAY"], av["NIGHT"], av["PREV_NIGHT"]),
             (exp["DAY"], exp["NIGHT"], exp["PREV_NIGHT"]))
        c.eq(vid + " vara", rec["vara"]["index"] if rec["vara"] else None, exp["vara"])
        w = _window_expected(rec, exp["window"])
        c.eq(vid + " window", (rec["window"]["start"], rec["window"]["end"]), w)
        U = rec["flags"]["unavailable"]
        c.eq(vid + " unavailable", U, exp["unavailable"])
        c.eq(vid + " unavailable in PS §15.0.2 table order", U, [k for k in pp.UNAVAILABLE_ORDER if k in U])
        c.eq(vid + " polarUndefined", rec["flags"]["polarUndefined"], exp["polarUndefined"])
        warn = [wn for wn in rec["warnings"] if wn["code"] == "SUNRISE_POLAR"]
        c.eq(vid + " SUNRISE_POLAR iff polarUndefined", len(warn), 1 if exp["polarUndefined"] else 0)
        if warn:
            # PS §15.0.2 data.missing from the vector's own events: ['sunrise'] without a sunrise; else sunset,
            # nextSunrise, then previousSunrise or else previousSunset (each when published as absent)
            if exp["sunrise"] is None:
                missing = ["sunrise"]
            else:
                missing = [k for k in ("sunset", "nextSunrise") if exp[k] is None]
                if exp.get("previousSunrise", "") is None:
                    missing.append("previousSunrise")
                elif exp.get("previousSunset", "") is None:
                    missing.append("previousSunset")
            c.eq(vid + " SUNRISE_POLAR data (comma-joined scalars)", warn[0]["data"],
                 {"missing": ",".join(missing), "unavailable": ",".join(U)})
            c.eq(vid + " record missing", rec["missing"], missing)
        if "dinamanaSeconds" in exp:
            c.close(vid + " dinamana s (±180 s)", rec["dinamana"] * 86400, exp["dinamanaSeconds"], 180.0)
        for item in exp.get("defined", []):
            _defined_check(c, "%s defined: %s" % (vid, item), rec, item)
    c.done()


# ------------------------------------------------------------------------------------------------ BALA


def _favourable_janma(rec_naks_span_idx):
    return [nJ for nJ in range(27) if pp.tara_of(nJ, rec_naks_span_idx)[1] in pp.TARA_FAVOURABLE]


def test_bala_vectors():
    c = _vec.Checker("E6B-X BALA-* (tārā / candra bala)")
    for vid in ("BALA-DEL-2025-01-14", "BALA-DEL-2025-01-17"):
        v = VEC[vid]
        SEEN.add(vid)
        exp = v["expected"]
        s = vec_settings(v)
        base = record(v)
        W0, W1 = base["window"]["start"], base["window"]["end"]
        # every janma nakshatra through the record path (PS §15.12)
        per_janma = {nJ: record(v, natal={"moonNakshatra": nJ, "moonSign": 0})["natal"]["tara"] for nJ in range(27)}
        spans = per_janma[0]
        c.eq(vid + " tara spans", len(spans), len(exp["taraFavourable"]))
        c.eq(vid + " tara spans tile W", tiles(spans, W0, W1), True)
        for i, seg in enumerate(exp["taraFavourable"]):
            if i >= len(spans):
                break
            c.eq("%s tara[%d] transit nakshatra" % (vid, i), spans[i]["nakshatra"], seg["transitNakshatra"])
            if seg["until"] == "next sunrise":
                c.eq("%s tara[%d] until next sunrise" % (vid, i), spans[i]["end"], W1)
            else:
                c.close("%s tara[%d] until" % (vid, i), spans[i]["end"], iso_jd(seg["until"]), TOL_NAK)
            fav = [nJ for nJ in range(27) if per_janma[nJ][i]["favourable"]]
            c.eq("%s tara[%d] favourable janma" % (vid, i), fav, seg["favourableJanma"])
            c.eq("%s tara[%d] janma not favourable" % (vid, i),
                 per_janma[seg["transitNakshatra"]][i]["tara"]["tara"], 1)
        per_sign = {mJ: record(v, natal={"moonNakshatra": 0, "moonSign": mJ})["natal"]["chandra"] for mJ in range(12)}
        ch = per_sign[0]
        msign = int(re.search(r"\((\d+)\) all day", exp["transitMoon"]).group(1))
        ashtama = int(re.search(r"Ashtama Chandra for \w+ \((\d+)\)", exp["transitMoon"]).group(1))
        c.eq(vid + " transit Moon sign all day", [(m["sign"], m["start"], m["end"]) for m in ch], [(msign, W0, W1)])
        c.eq(vid + " chandra favourable natal signs", [mJ for mJ in range(12) if per_sign[mJ][0]["favourable"]],
             exp["chandraFavourableNatalSigns"])
        c.eq(vid + " ashtama natal sign", [mJ for mJ in range(12) if per_sign[mJ][0]["ashtama"]], [ashtama])
        # chart basis = calendar basis under LAHIRI defaults: the tara spans are the record's nakshatra list
        c.eq(vid + " tara spans = nakshatra list clipped (calA = chartA)",
             [(t["nakshatra"], t["start"], t["end"]) for t in spans],
             [(e["index"], max(e["start"], W0), min(e["end"], W1)) for e in base["nakshatra"]])
        c.eq(vid + " basis echo", (p.cal_a(s), p.chart_a(s)), ("LAHIRI", "LAHIRI"))
    v = VEC["BALA-DEL-SHUKLA"]
    SEEN.add(v["id"])
    for key, want in v["expected"].items():
        date = key.split()[0]
        msign = int(re.search(r"(\d+)(?:\)| until)", key).group(1))
        rec0 = record(v, date=date, natal={"moonNakshatra": 0, "moonSign": 0})
        c.eq("SHUKLA %s paksha at sunrise" % date, rec0["tithi"][0]["paksha"], "shukla")
        c.eq("SHUKLA %s first transit sign" % date, rec0["natal"]["chandra"][0]["sign"], msign)
        fav = [mJ for mJ in range(12)
               if record(v, date=date, natal={"moonNakshatra": 0, "moonSign": mJ})["natal"]["chandra"][0]["favourable"]]
        c.eq("SHUKLA %s chandra favourable natal signs" % date, fav, want)
    c.done()


# ------------------------------------------------------------------------------------------------ TODAY


def test_today_vector():
    c = _vec.Checker("E6B-X TODAY (vedicDayPanchanga)")
    v = VEC["TODAY-DEL-2025-01-15T14:00"]
    SEEN.add(v["id"])
    exp = v["expected"]
    pl = vec_place(v)
    s = vec_settings(v)
    t = iso_jd(v["input"]["instant"])
    k = p.date_line_shift(5.5, pl["lon"])
    sky = pp.SunSky(pl["lat"], pl["lon"], 0.0, k, s)
    rec = pp.vedic_day_panchanga(t, pl["lat"], pl["lon"], sky=sky)
    c.eq("date", rec["date"], exp["date"])
    c.eq("vara", rec["vara"]["index"], exp["vara"])
    c.eq("window contains t (INV-P14)", rec["window"]["start"] <= t < rec["window"]["end"], True)
    c.close("sunrise", rec["sun"]["sunrise"], iso_jd(exp["sunrise"]), TOL_SUN)
    c.close("sunset", rec["sun"]["sunset"], iso_jd(exp["sunset"]), TOL_SUN)
    c.close("dinamana s", rec["dinamana"] * 86400, exp["dinamanaSeconds"], 10.0)
    c.close("ratrimana s", rec["ratrimana"] * 86400, exp["ratrimanaSeconds"], 10.0)
    # hora
    i, h = pp.current(rec["horas"], t)
    eh = exp["hora"]
    c.eq("hora current lord", h["lord"], eh["current"]["lord"])
    c.close("hora current start", h["start"], iso_jd(eh["current"]["start"]), TOL_SUN)
    c.close("hora current end", h["end"], iso_jd(eh["current"]["end"]), TOL_SUN)
    nh = pp.next_after(rec["horas"], i, rec["horaFollowing"])
    c.eq("hora next lord", nh["lord"], eh["next"]["lord"])
    c.close("hora next start", nh["start"], iso_jd(eh["next"]["start"]), TOL_SUN)
    c.eq("horaFollowing lord", rec["horaFollowing"]["lord"], eh["horaFollowing"]["lord"])
    c.close("horaFollowing start", rec["horaFollowing"]["start"], iso_jd(eh["horaFollowing"]["start"]), TOL_SUN)
    # choghadiya
    allc = rec["choghadiya"]["day"] + rec["choghadiya"]["night"]
    i, ch = pp.current(allc, t)
    ec = exp["choghadiya"]
    c.eq("choghadiya current", (ch["name"], ch["quality"]), (ec["current"]["name"], ec["current"]["quality"]))
    c.close("choghadiya current start", ch["start"], iso_jd(ec["current"]["start"]), TOL_SUN)
    c.close("choghadiya current end", ch["end"], iso_jd(ec["current"]["end"]), TOL_SUN)
    nc = pp.next_after(allc, i, rec["choghadiyaFollowing"])
    c.eq("choghadiya next", (nc["name"], nc["quality"]), (ec["next"]["name"], ec["next"]["quality"]))
    # tithi, nakshatra (+ pada), yoga
    for el, tol in (("tithi", TOL_NAK), ("nakshatra", TOL_NAK), ("yoga", TOL_YOGA)):
        e = exp[el]
        i, cur = pp.current(rec[el], t)
        c.eq(el + " current index", cur["index"], e["current"]["index"])
        start_key = [kk for kk in e["current"] if kk.startswith("start")][0]
        c.close(el + " current " + start_key, cur["start"], iso_jd(e["current"][start_key]), tol)
        c.close(el + " current end", cur["end"], iso_jd(e["current"]["end"]), tol)
        nx = pp.next_after(rec[el], i, rec["following"][el][0])
        c.eq(el + " next index", nx["index"], e["next"]["index"])
        if el == "yoga":  # PS §15.13: the previous element's end is list[0].start
            c.eq("yoga current is list[0] (previous yoga ended at its start)", i, 0)
    en = exp["nakshatra"]
    _i, cur = pp.current(rec["nakshatra"], t)
    c.eq("nakshatra lord", cur["lord"], en["current"]["lord"])
    q, since, until = pp.current_pada(cur, t)
    c.eq("pada", q, en["pada"]["number"])
    c.close("pada since", since, iso_jd(en["pada"]["since"]), TOL_NAK)
    c.close("pada until", until, iso_jd(en["pada"]["until"]), TOL_NAK)
    for j, iso in enumerate(en["padaEnds"]):
        c.close("padaEnds[%d]" % j, cur["padaEnds"][j], iso_jd(iso), TOL_NAK)
    # karana: current, then the following ones
    ek = exp["karana"]
    i, cur = pp.current(rec["karana"], t)
    c.eq("karana current", (cur["name"], cur["bhadra"]),
         (KARANA_ALIASES.get(ek["current"]["name"], ek["current"]["name"]), ek["current"]["bhadra"]))
    c.close("karana current start", cur["start"], iso_jd(ek["current"]["start"]), TOL_NAK)
    c.close("karana current end", cur["end"], iso_jd(ek["current"]["end"]), TOL_NAK)
    then = rec["karana"][i + 1:] + rec["following"]["karana"]
    for j, e in enumerate(ek["then"]):
        g = then[j]
        c.eq("karana then[%d]" % j, (g["name"], g["bhadra"]), (KARANA_ALIASES.get(e["name"], e["name"]), e["bhadra"]))
        if "end" in e:
            c.close("karana then[%d] end" % j, g["end"], iso_jd(e["end"]), TOL_NAK)
    c.eq("bhadra today", rec["periods"]["bhadra"], ek["bhadraToday"])
    # Moon sign since / until (PS §15.13 moonRashi start)
    ms = exp["moonSign"]
    _i, cur = pp.current(rec["moonRashi"], t)
    c.eq("moonSign index", cur["index"], ms["index"])
    c.close("moonSign since", cur["start"], iso_jd(ms["since"]), TOL_NAK)
    c.close("moonSign until", cur["end"], iso_jd(ms["until"]), TOL_NAK)
    # Sun sign and saṃkrānti (E6a solar month; Drik is 5-12 min later than SE, PS §1.4)
    sm = x.solar_month(rec["sun"]["sunrise"], rec["sun"]["nextSunrise"])
    c.eq("sunSign", sm["sun_sign"], exp["sunSign"]["index"])
    lag = iso_jd(exp["sunSign"]["sankranti"]) - sm["sankranti_jd"]
    c.eq("Makara saṃkrānti: Drik - SE in [5, 12] min (%.1f)" % (lag / MIN), 5 * MIN <= lag <= 12 * MIN, True)
    # periods at 14:00: times and passed / current / upcoming
    for key, want in exp["kalas at 14:00"].items():
        name = key.split()[0]
        if name == "abhijit":
            c.eq("abhijit null on Wednesday", rec["abhijit"], None)
            continue
        if name == "durmuhurta":
            got = rec["periods"]["durmuhurta"]
            c.eq("durmuhurta is the Wednesday d8", [(d["part"], d["muhurta"]) for d in got], [("day", 8)])
            got = got[0]
        elif name == "varjyam":
            got = rec["periods"]["varjyam"][0]
        else:
            got = rec[name]
        m = re.search(r"(\d{2}):(\d{2})–(\d{2}):(\d{2})( Jan 16)?", key)
        h1, m1, h2, m2, nextday = m.groups()
        base = swe.julday(2025, 1, 15, 0.0, swe.GREG_CAL) - 5.5 / 24
        a = base + (int(h1) + int(m1) / 60.0) / 24
        b = base + (int(h2) + int(m2) / 60.0) / 24 + (1 if nextday or int(h2) < int(h1) else 0)
        tol = TOL_NAK if name == "varjyam" else TOL_SUN
        c.close(key + " start", got["start"], a, tol)
        c.close(key + " end", got["end"], b, tol)
        status = "passed" if got["end"] <= t else ("upcoming" if got["start"] > t else "current")
        c.eq(key + " status", status, want)
    # calendar (E6a fields of the same day, upperLimbRefracted)
    cal = exp["calendar"]
    ext = x.day_panchanga_ext(2025, 1, 15, pl["lat"], pl["lon"], "upperLimbRefracted", shift=k)
    got = {
        "amanta": x.MASA_NAMES[ext["masa"]["amanta"]], "purnimanta": x.MASA_NAMES[ext["masa"]["purnimanta"]],
        "paksha": "krishna" if ext["paksha"] == 1 else "shukla", "ritu (lunar)": x.RITU_NAMES[ext["ritu"]],
        "ayana (sidereal)": x.AYANA_NAMES[ext["ayana"]].lower(), "shaka": ext["year"]["shaka"],
        "samvatsaraSouth": x.SAMVATSARA_NAMES[ext["year"]["samvatsara_south"]],
        "vsChaitradi": ext["year"]["vikram"],
        "samvatsaraNorth": x.SAMVATSARA_NAMES[ext["year"]["samvatsara_north"]], "kali": ext["year"]["kali"],
    }
    for key, want in cal.items():
        c.eq("calendar " + key, got[key], want)
    c.eq("ext sunrise = record sunrise", ext["sunrise_jd"], rec["sun"]["sunrise"])
    c.done()


# ------------------------------------------------------------------------------------------------ invariants

DELHI = (28.63576, 77.22445)
TRONDHEIM = (63.43049, 10.39506)
TROMSO = (69.6489, 18.95508)
S67 = (-67.0, 0.0)


def _days(y, m, d, n):
    jd = swe.julday(y, m, d, 12.0, swe.GREG_CAL)
    return [x.civil_date(jd + i, 0.0) for i in range(n)]


def _series(lat, lon, dates, s=None, k=0):
    sky = pp.SunSky(lat, lon, 0.0, k, s or pp.settings())
    return sky, [pp.day_record(y, m, d, lat, lon, sky=sky) for (y, m, d) in dates]


def _inv_record(c, lab, sky, rec):
    W0, W1 = rec["window"]["start"], rec["window"]["end"]
    av = rec["availability"]
    sr0, ss0, sr1 = rec["sun"]["sunrise"], rec["sun"]["sunset"], rec["sun"]["nextSunrise"]
    # INV-P1 contiguity
    m = rec["muhurtas"]
    if m is not None:
        for part in ("day", "night"):
            lst = m[part]
            c.eq(lab + " INV-P1 muhurtas." + part, all(lst[i]["end"] == lst[i + 1]["start"]
                                                       for i in range(len(lst) - 1)), True)
        if m["day"]:
            c.eq(lab + " day muhurtas start at sr0", m["day"][0]["start"], sr0)
            c.close(lab + " last day muhurta ends at ss0 (1e-9 d)", m["day"][14]["end"], ss0, 1e-9)
        if m["night"]:
            c.eq(lab + " night muhurtas start at ss0", m["night"][0]["start"], ss0)
            c.close(lab + " last night muhurta ends at sr1 (1e-9 d)", m["night"][14]["end"], sr1, 1e-9)
    hs = rec["horas"]
    c.eq(lab + " INV-P1 horas", all(hs[i]["end"] == hs[i + 1]["start"] for i in range(len(hs) - 1)
                                    if not (i == 11 and len(hs) == 24)), True)
    # PS §16.1 (2026-12-09): choghadiya is null when no half is computed (no DAY), as muhurtas; NIGHT implies DAY
    if not av["DAY"]:
        c.eq(lab + " choghadiya null without DAY", rec["choghadiya"], None)
    if rec["choghadiya"]:
        c.eq(lab + " choghadiya halves", (len(rec["choghadiya"]["day"]), len(rec["choghadiya"]["night"])),
             (8, 8 if av["NIGHT"] else 0))
        for part in ("day", "night"):
            lst = rec["choghadiya"][part]
            c.eq(lab + " INV-P1 choghadiya." + part,
                 all(lst[i]["end"] == lst[i + 1]["start"] for i in range(len(lst) - 1)), True)
    if av["DAY"]:
        D = ss0 - sr0
        parts = [(sr0 + (q - 1) * D / 8, sr0 + q * D / 8) for q in range(1, 9)]
        c.eq(lab + " INV-P1 kalam parts", all(parts[i][1] == parts[i + 1][0] for i in range(7)), True)
        for key, q in zip(("rahuKalam", "yamaganda", "gulikaKalam"), pp.KALAM_PARTS[rec["vara"]["index"]]):
            c.eq(lab + " " + key + " = part %d" % q, (rec[key]["start"], rec[key]["end"]), parts[q - 1])
        # INV-P2 / INV-P3
        if rec["abhijit"] is not None:
            c.eq(lab + " INV-P2", rec["abhijit"], m["day"][7])
        if rec["vara"]["index"] == 3:
            d8 = rec["periods"]["durmuhurta"][0]
            c.eq(lab + " INV-P3", {"start": d8["start"], "end": d8["end"]}, m["day"][7])
    # INV-P4
    ni = rec["periods"]["nishita"]
    if ni is not None:
        N = sr1 - ss0
        c.eq(lab + " INV-P4", ni["start"] <= ss0 + N / 2 < ni["end"], True)
    # INV-P5
    bm = rec["periods"]["brahmaMuhurta"]
    if bm is not None:
        srP = rec["sun"]["previousSunrise"]
        prev = pp.record_from_sunrise(sky, srP, "prev")
        c.eq(lab + " INV-P5 = nightMuh(14) of the previous day", bm, prev["muhurtas"]["night"][13])
        c.eq(lab + " INV-P5 ends before sr0", bm["end"] < sr0, True)
    # INV-P6
    naks = rec["nakshatra"]
    for key in ("varjyam", "amritaKala"):
        for w in rec["periods"][key]:
            e = [n for n in naks if n["index"] == w["nakshatra"] and n["start"] <= w["start"] < n["end"]]
            c.eq(lab + " INV-P6 %s in its nakshatra" % key, bool(e) and e[0]["start"] <= w["end"] <= e[0]["end"], True)
    # INV-P8
    for b in rec["periods"]["bhadra"]:
        inside = [k for k in rec["karana"] if k["bhadra"] and k["start"] <= b["start"] and b["end"] <= k["end"]]
        c.eq(lab + " INV-P8 bhadra in W and in one Vishti", W0 <= b["start"] < b["end"] <= W1 and len(inside) == 1,
             True)
    # INV-P10
    for el in pp.FOLLOWING_ELEMENTS:
        f, last = rec["following"][el], rec[el][-1]
        n = p._ELEMENTS[el][2]
        c.eq(lab + " INV-P10 " + el, (f[0]["start"] == last["end"], f[1]["start"] == f[0]["end"],
                                      f[0]["index"] == (last["index"] + 1) % n,
                                      f[1]["index"] == (f[0]["index"] + 1) % n),
             (True, True, True, True))
    # INV-P11
    me = rec["moonEvents"]
    for lst in ("rises", "sets"):
        ev = me[lst]
        c.eq(lab + " INV-P11 " + lst, all(W0 <= a < W1 for a in ev) and all(ev[i] < ev[i + 1]
                                                                          for i in range(len(ev) - 1)), True)
    # INV-P12
    U = rec["flags"]["unavailable"]
    c.eq(lab + " INV-P12", (rec["flags"]["polarUndefined"], bool(U),
                            any(w["code"] == "SUNRISE_POLAR" for w in rec["warnings"])),
         (bool(U), bool(U), bool(U)))
    # element lists tile W (§9.2 over W)
    for el in pp.LIST_ELEMENTS:
        c.eq(lab + " %s list covers W" % el,
             tiles([{"start": max(e["start"], W0), "end": min(e["end"], W1)} for e in rec[el]], W0, W1), True)


def test_invariants():
    """PS §15.15 INV-P1 … INV-P14 over ordinary, high-latitude and polar days (bit-exact unless stated)."""
    c = _vec.Checker("PS §15.15 invariants")
    series = [
        ("Delhi hinduGeometric", DELHI, _days(2025, 1, 10, 12), pp.settings()),
        ("Delhi upperLimb", DELHI, _days(2025, 1, 26, 6),
         pp.settings({"core.sunrise.definition": "upperLimbRefracted"})),
        ("Trondheim", TRONDHEIM, _days(2025, 6, 19, 5), pp.settings({"core.sunrise.definition": "upperLimbRefracted"})),
        ("Tromsø May", TROMSO, _days(2025, 5, 14, 6), pp.settings({"core.sunrise.definition": "upperLimbRefracted"})),
        ("Tromsø Nov", TROMSO, _days(2025, 11, 23, 6), pp.settings({"core.sunrise.definition": "upperLimbRefracted"})),
        ("Tromsø Jan", TROMSO, _days(2026, 1, 15, 6), pp.settings()),
        ("67S", S67, _days(2025, 12, 8, 4), pp.settings()),
        ("Delhi equal60", DELHI, _days(2025, 1, 14, 2), pp.settings({"panchanga.hora.system": "equal60"})),
    ]
    for name, (lat, lon), dates, s in series:
        sky, recs = _series(lat, lon, dates, s)
        for (y, m, d), rec in zip(dates, recs):
            _inv_record(c, "%s %04d-%02d-%02d" % (name, y, m, d), sky, rec)
        # INV-P7 and INV-P9 over consecutive days with defined sunrises
        for a, b in zip(recs, recs[1:]):
            lab = "%s %s→%s" % (name, a["date"], b["date"])
            if a["sun"]["nextSunrise"] is not None and a["sun"]["nextSunrise"] == b["sun"]["sunrise"]:
                c.eq(lab + " windows adjacent", a["window"]["end"], b["window"]["start"])
                for key in ("varjyam", "amritaKala"):
                    sa = {(w["nakshatra"], w["ghati"]) for w in a["periods"][key]
                          if w["start"] >= b["window"]["start"]}
                    dup = [w for w in b["periods"][key] if any(abs(w["start"] - u["start"]) < 1e-6
                                                                for u in a["periods"][key])]
                    c.eq(lab + " INV-P7 %s not repeated" % key, (sa, dup), (set(), []))
                if a["horaFollowing"] and b["horas"]:
                    c.eq(lab + " INV-P9 hora", (a["horaFollowing"]["lord"], b["horas"][0]["lord"]),
                         (pp.WEEKDAY_LORD[(a["vara"]["index"] + 1) % 7],) * 2)
                    if s["panchanga.hora.system"] == "unequal":
                        c.close(lab + " horaFollowing.start = next sunrise (1e-9 d)", a["horaFollowing"]["start"],
                                b["sun"]["sunrise"], 1e-9)
                # the next record's choghadiya is null without its DAY (PS §16.1): nothing to compare
                if a["choghadiyaFollowing"] and b["choghadiya"] and b["choghadiya"]["day"]:
                    c.eq(lab + " INV-P9 choghadiya", a["choghadiyaFollowing"]["lord"],
                         b["choghadiya"]["day"][0]["lord"])
        # INV-P7 coverage: every window whose start lies in the union of the windows appears once
        if all(r["sun"]["sunrise"] is not None for r in recs):
            lo, hi = recs[0]["window"]["start"], recs[-1]["window"]["end"]
            naks = {}
            for r in recs:
                for e in r["nakshatra"]:
                    naks[(e["index"], round(e["start"], 6))] = e
            for key, table in (("varjyam", pp.VARJYAM_GHATI), ("amritaKala", pp.AMRITA_GHATI)):
                want = sorted(round(e["start"] + g * (e["end"] - e["start"]) / 60, 6) for e in naks.values()
                              for g in table[e["index"]] if lo <= e["start"] + g * (e["end"] - e["start"]) / 60 < hi)
                got = sorted(round(w["start"], 6) for r in recs for w in r["periods"][key])
                c.eq("%s INV-P7 %s each window exactly once" % (name, key), got, want)
    # INV-P3 under both abhijit settings, INV-P13 natal tiling, INV-P14 and the §15.14 deep-equality
    for wed in ("none", "show"):
        s = pp.settings({"panchanga.abhijit.wednesday": wed})
        rec = pp.day_record(2025, 1, 15, DELHI[0], DELHI[1], s=s)
        d8 = rec["periods"]["durmuhurta"][0]
        c.eq("INV-P3 Wednesday durmuhurta = d8 (%s)" % wed, {"start": d8["start"], "end": d8["end"]},
             rec["muhurtas"]["day"][7])
        c.eq("abhijit.wednesday=%s" % wed, rec["abhijit"], None if wed == "none" else rec["muhurtas"]["day"][7])
        c.eq("abhijit on Wednesday is never unavailable (%s)" % wed, "abhijit" in rec["flags"]["unavailable"], False)
    for (lat, lon), (y, m, d) in ((DELHI, (2025, 1, 14)), (TROMSO, (2025, 11, 27)), (TROMSO, (2025, 5, 17))):
        rec = pp.day_record(y, m, d, lat, lon, natal={"moonNakshatra": 5, "moonSign": 7})
        W0, W1 = rec["window"]["start"], rec["window"]["end"]
        c.eq("INV-P13 tara tiles W %s" % rec["date"], tiles(rec["natal"]["tara"], W0, W1), True)
        c.eq("INV-P13 chandra tiles W %s" % rec["date"], tiles(rec["natal"]["chandra"], W0, W1), True)
    sky = pp.SunSky(DELHI[0], DELHI[1], 0.0, 0, pp.settings())
    day = pp.day_record(2025, 1, 14, DELHI[0], DELHI[1], sky=sky)
    sr0, sr1 = day["sun"]["sunrise"], day["sun"]["nextSunrise"]
    for t in (sr0, sr0 + 0.3, sr1 - 1e-6):
        v = pp.vedic_day_panchanga(t, DELHI[0], DELHI[1], sky=sky)
        c.eq("§15.14 deep-equal dayPanchanga at t = sr0 + %.6f" % (t - sr0), v, day)
    for (lat, lon), base in ((DELHI, (2025, 1, 14)), (TROMSO, (2025, 11, 26)), (TROMSO, (2025, 5, 16)),
                             (S67, (2025, 12, 9))):
        sky = pp.SunSky(lat, lon, 0.0, 0, pp.settings())
        j = swe.julday(base[0], base[1], base[2], 0.0, swe.GREG_CAL)
        for h in range(0, 72, 5):
            t = j + h / 24.0 - lon / 360.0
            v = pp.vedic_day_panchanga(t, lat, lon, sky=sky)
            c.eq("INV-P14 %s %+.1f,%s +%dh" % (v["date"], lat, base, h), v["window"]["start"] <= t < v["window"]["end"],
                 True)
            if v["sun"]["sunrise"] is not None:
                c.eq("§15.14 sunrise = vedicDayAt sunrise (%s +%dh)" % (base, h), v["sun"]["sunrise"],
                     sky.R(sky.vedic_day_index(t)))
    c.done()


def test_polar_partial_days():
    """PS §15.0.2 partial days: DAY ∧ ¬NIGHT keeps vara, kalams, Abhijit, 15 day muhurtas, 12 day horas, 8 day
    choghadiya; a sunrise without a sunset keeps its vara (AC §6.4.3) and its Brāhma muhūrta; equal60 horas need DAY
    only."""
    c = _vec.Checker("PS §15.0.2 partial days")
    s = pp.settings({"core.sunrise.definition": "upperLimbRefracted"})
    rec = pp.day_record(2025, 11, 26, TROMSO[0], TROMSO[1], s=s)
    c.eq("11-26 keeps day items", (rec["vara"] is not None, rec["rahuKalam"] is not None, len(rec["muhurtas"]["day"]),
                                   len(rec["horas"]), len(rec["choghadiya"]["day"]), rec["muhurtas"]["night"],
                                   rec["choghadiya"]["night"], rec["horaFollowing"], rec["choghadiyaFollowing"]),
         (True, True, 15, 12, 8, [], [], None, None))
    c.eq("11-26 W = [sr0, sr0 + 1)", rec["window"]["end"] - rec["window"]["start"], 1.0)
    c.eq("11-26 missing", (rec["missing"], rec["warnings"][0]["data"]["missing"]), (["nextSunrise"], "nextSunrise"))
    s60 = pp.settings({"core.sunrise.definition": "upperLimbRefracted", "panchanga.hora.system": "equal60"})
    r60 = pp.day_record(2025, 11, 26, TROMSO[0], TROMSO[1], s=s60)
    c.eq("11-26 equal60: 24 horas and horaFollowing (DAY only)", (len(r60["horas"]), r60["horaFollowing"] is not None,
                                                                 "dayHoras" in r60["flags"]["unavailable"],
                                                                 "nightHoras" in r60["flags"]["unavailable"],
                                                                 "horaFollowing" in r60["flags"]["unavailable"]),
         (24, True, False, False, False))
    c.eq("equal60 hora 24 ends at sr0 + 24/24", r60["horas"][23]["end"], r60["sun"]["sunrise"] + 24 / 24)
    rec = pp.day_record(2025, 5, 17, TROMSO[0], TROMSO[1], s=s)
    c.eq("05-17 vara from the sunrise alone (AC §6.4.3), Brāhma muhūrta defined, no day parts",
         (rec["vara"], rec["periods"]["brahmaMuhurta"] is not None, rec["muhurtas"], rec["horas"], rec["rahuKalam"],
          rec["choghadiya"]),
         ({"index": 6, "lord": "Sa"}, True, None, [], None, None))
    c.eq("05-17 durmuhurta: vara known, spans missing", (rec["periods"]["durmuhurta"],
                                                        "durmuhurta" in rec["flags"]["unavailable"]), ([], True))
    c.eq("05-17 missing", (rec["missing"], rec["warnings"][0]["data"]["missing"]),
         (["sunset", "nextSunrise"], "sunset,nextSunrise"))
    rec = pp.day_record(2025, 11, 27, TROMSO[0], TROMSO[1], s=s)
    c.eq("11-27 missing: only the sunrise (the later events are undefined, not missing; AC §6.4.3)",
         (rec["missing"], rec["warnings"][0]["data"]["missing"]), (["sunrise"], "sunrise"))
    c.eq("11-27 muhurtas and choghadiya null (no half computed; PS §16.1)", (rec["muhurtas"], rec["choghadiya"]),
         (None, None))
    c.eq("11-27 element lists, following, periods present", (all(rec[el] for el in pp.LIST_ELEMENTS),
                                                              set(rec["periods"]), rec["udaya"], rec["vriddhi"]),
         (True, {"durmuhurta", "nishita", "brahmaMuhurta", "varjyam", "amritaKala", "bhadra"}, None,
          {"tithi": False, "nakshatra": False, "yoga": False}))
    c.eq("11-27 no kshaya tags", any(e["kshaya"] for el in ("tithi", "nakshatra", "yoga") for e in rec[el]), False)
    c.eq("11-27 durmuhurta []", rec["periods"]["durmuhurta"], [])
    off = pp.settings({"panchanga.choghadiya.enabled": False})
    rec = pp.day_record(2025, 11, 27, TROMSO[0], TROMSO[1], s=off)
    c.eq("choghadiya disabled: null and no choghadiya keys", (rec["choghadiya"], rec["choghadiyaFollowing"],
                                                             [u for u in rec["flags"]["unavailable"]
                                                              if "hoghadiya" in u]),
         (None, None, []))
    c.done()


# ------------------------------------------------------------------------------------------------ dump section

CASES = [
    {"id": "DEL", "jd_ut": swe.julday(2025, 1, 15, 14.0 - 5.5, swe.GREG_CAL), "lat": 28.63576, "lon": 77.22445,
     "alt": 0, "tz_offset_hours": 5.5, "delta_t": 0.0008},
    {"id": "SOUTH", "jd_ut": 2451545.25, "lat": -33.87, "lon": 151.21, "alt": 0, "tz_offset_hours": 10.0,
     "delta_t": 0.00074},
    {"id": "NORTH", "jd_ut": swe.julday(2025, 11, 27, 11.0, swe.GREG_CAL), "lat": 61.65, "lon": 18.95, "alt": 0,
     "tz_offset_hours": 1.0, "delta_t": 0.0008},
]


# PS §16.4 place keys, in the spec's order
PLACE_KEYS = ["lat", "sun", "clock", "sunrise_clock_date", "clock_sunrise", "window", "day", "night", "prev_night",
              "vara", "dinamana", "ratrimana", "elements", "udaya", "vriddhi", "following", "rahu_kalam", "yamaganda",
              "gulika_kalam", "abhijit", "muhurtas", "horas", "hora_following", "choghadiya", "choghadiya_following",
              "periods", "moon_events", "natal", "unavailable", "missing", "polar_undefined"]


def _keys_ok(c, lab, o):
    """Every float instant is under a "_jd" key; no NaN."""
    if isinstance(o, dict):
        for k, v in o.items():
            if isinstance(v, float) and not isinstance(v, bool):
                c.eq("%s.%s finite" % (lab, k), math.isfinite(v), True)
                c.eq("%s.%s is an instant or a length" % (lab, k), k.endswith("_jd") or k in ("lat", "dinamana",
                                                                                              "ratrimana"), True)
            _keys_ok(c, lab + "." + str(k), v)
    elif isinstance(o, list):
        for i, v in enumerate(o):
            _keys_ok(c, "%s[%d]" % (lab, i), v)


def test_dump_section():
    c = _vec.Checker("panchanga2-ext section")
    c.eq("registered", dump_registry.EXTERNAL["panchanga2-ext"], [("panchanga_periods", "panchanga2_ext")])
    fn, supported = dump._resolve("panchanga2-ext")
    c.eq("resolved", fn is pp.panchanga2_ext, True)
    c.eq("variants declared", list(supported), pp.DUMP_PATHS)
    c.eq("core.ayanamsa.mode not declared", "core.ayanamsa.mode" in supported, False)
    for case in CASES:
        swe.set_delta_t_userdef(case["delta_t"])
        try:
            with dump_settings.case_scope(case):
                out = pp.panchanga2_ext(case)
                again = pp.panchanga2_ext(case)
            # the natal echo, directly from SE: geocentric sidereal Moon (Lahiri, the chart default) at jd_ut
            swe.set_sid_mode(swe.SIDM_LAHIRI)
            lm = swe.calc_ut(case["jd_ut"], swe.MOON, swe.FLG_SWIEPH | swe.FLG_SIDEREAL)[0][0]
        finally:
            swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
        lab = case["id"]
        c.eq(lab + " deterministic", out, again)
        c.eq(lab + " JSON round trip", json.loads(json.dumps(out)), out)
        c.eq(lab + " keys", list(out), ["date", "places", "vedic_day"])
        c.eq(lab + " two places", [pl["lat"] for pl in out["places"]], [case["lat"], pp.high_latitude(case["lat"])])
        _keys_ok(c, lab, out)
        # PS §16.4: the case's fixed-offset clock (PS §15.0.5)
        y, m, d = (int(v) for v in out["date"].split("-"))
        c0 = swe.julday(y, m, d, 0.0, swe.GREG_CAL) - case["tz_offset_hours"] / 24.0
        for pl in out["places"]:
            c.eq(lab + " place keys (PS §16.4)", list(pl), PLACE_KEYS)
            c.eq(lab + " clock = the case's fixed offset (PS §15.0.5)", pl["clock"],
                 {"start_jd": c0, "end_jd": c0 + 1.0})
            c.eq(lab + " clock flag iff sunrise (PS §15.0.5)", pl["sunrise_clock_date"] is None,
                 pl["sun"]["sunrise_jd"] is None)
            c.eq(lab + " missing is [] iff nothing is undefined", pl["missing"] == [], pl["unavailable"] == [])
            w = pl["window"]
            c.eq(lab + " element lists cover W", all(e[0]["start_jd"] <= w["start_jd"] <= w["end_jd"] <= e[-1]["end_jd"]
                                                    for e in pl["elements"].values()), True)
            c.eq(lab + " natal present", set(pl["natal"]), {"moon_nakshatra", "moon_sign", "tara", "chandra"})
            c.eq(lab + " natal echo (SE sidereal Moon)", (pl["natal"]["moon_nakshatra"], pl["natal"]["moon_sign"]),
                 (int(lm * 27 // 360), int(lm // 30)))
            c.eq(lab + " polar_undefined iff unavailable", pl["polar_undefined"], bool(pl["unavailable"]))
    # DEL: the dump equals the record of the TODAY vector's day under the dump defaults (hinduGeometric)
    case = CASES[0]
    with dump_settings.case_scope(case):
        out = pp.panchanga2_ext(case)
    c.eq("DEL date", out["date"], "2025-01-15")
    c.eq("DEL vedic day", out["vedic_day"]["date"], "2025-01-15")
    c0 = swe.julday(2025, 1, 15, 0.0, swe.GREG_CAL) - 5.5 / 24.0
    rec = pp.day_record(2025, 1, 15, case["lat"], case["lon"], natal=pp.natal_of(case["jd_ut"], pp.settings()),
                        clock=(c0, c0 + 1.0))
    c.eq("DEL place 0 = dump_record(day_record)", out["places"][0],
         pp.dump_record(rec, case["lat"], pp.natal_of(case["jd_ut"], pp.settings())))
    c.eq("DEL sunrise on its own clock date", (out["places"][0]["sunrise_clock_date"], out["places"][0]["clock_sunrise"]),
         ("same", None))
    # NORTH: P1 at 64 + (61.65 mod 8) = 69.65° N on 2025-11-27: polar night
    with dump_settings.case_scope(CASES[2]):
        out = pp.panchanga2_ext(CASES[2])
    p1 = out["places"][1]
    c.eq("NORTH P1 polar night", (p1["sun"]["sunrise_jd"], p1["vara"], p1["muhurtas"], p1["polar_undefined"]),
         (None, None, None, True))
    # calc variants
    for patch, check in (
        ({"core": {"sunrise": {"definition": "upperLimbRefracted"}}},
         lambda o: o["places"][0]["sun"]["sunrise_jd"] < out0["places"][0]["sun"]["sunrise_jd"]),
        ({"panchanga": {"hora": {"system": "equal60"}}},
         lambda o: o["places"][0]["horas"][1]["start_jd"] == o["places"][0]["horas"][0]["start_jd"] + 1 / 24),
        ({"panchanga": {"choghadiya": {"enabled": False}}},
         lambda o: o["places"][0]["choghadiya"] is None and o["places"][0]["choghadiya_following"] is None),
        ({"panchanga": {"abhijit": {"wednesday": "show"}}}, lambda o: o["places"][0]["abhijit"] is not None),
        ({"panchanga": {"calendarAyanamsa": "RAMAN"}},
         lambda o: o["places"][0]["elements"]["nakshatra"] != out0["places"][0]["elements"]["nakshatra"]),
    ):
        with dump_settings.case_scope(case):
            out0 = pp.panchanga2_ext(case)
        cv = dict(case, dump_settings={"calc": patch})
        dump_settings.check(cv, supported)
        with dump_settings.case_scope(cv):
            o = pp.panchanga2_ext(cv)
        c.eq("variant %s" % json.dumps(patch), check(o), True)
    bad = dict(case, dump_settings={"calc": {"core": {"ayanamsa": {"mode": "RAMAN"}}}})
    try:
        dump_settings.check(bad, supported)
        c.eq("undeclared core.ayanamsa.mode raises", False, True)
    except dump_settings.UnsupportedVariant:
        c.eq("undeclared core.ayanamsa.mode raises", True, True)
    c.done()


# ------------------------------------------------------------------------------------------------ fixture


def test_fixture_consistency():
    """The fixture against itself: every CHOG / HORA list is contiguous (start[i] = end[i-1], the dates included);
    every DAY span starts before it ends and lasts as its kind does; Drik's "12:00 PM" Nishita start is midnight;
    flags.unavailable is in the PS §15.0.2 table order."""
    c = _vec.Checker("E6B-X fixture self-consistency")
    for vid, v in sorted(VEC.items()):
        exp = v["expected"]
        if vid.startswith("CHOG-"):
            for part in ("day", "night"):
                lst = exp[part]
                c.eq("%s %s contiguous" % (vid, part), [iso_jd(lst[i]["start"]) - iso_jd(lst[i - 1]["end"])
                                                       for i in range(1, len(lst))], [0.0] * (len(lst) - 1))
            c.eq(vid + " night starts at the day's end", iso_jd(exp["night"][0]["start"]), iso_jd(exp["day"][7]["end"]))
        elif vid.startswith("HORA-"):
            lst = exp["horas"]
            c.eq(vid + " contiguous", [iso_jd(lst[i]["start"]) - iso_jd(lst[i - 1]["end"]) for i in range(1, 24)],
                 [0.0] * 23)
        elif vid.startswith("DAY-"):
            per = exp["periods"]
            spans = [("rahuKalam", exp["rahuKalam"], 4), ("yamaganda", exp["yamaganda"], 4),
                     ("gulikaKalam", exp["gulikaKalam"], 4), ("nishita", per["nishita"], 2),
                     ("brahmaMuhurta", per["brahmaMuhurta"], 2)]
            spans += [("durmuhurta[%d]" % i, d, 2) for i, d in enumerate(per["durmuhurta"])]
            spans += [("varjyam[%d]" % i, d, 3) for i, d in enumerate(per["varjyam"])]
            spans += [("amritaKala[%d]" % i, d, 3) for i, d in enumerate(per["amritaKala"])]
            if exp["abhijit"] is not None:
                spans.append(("abhijit", exp["abhijit"], 2))
            for name, sp, hours in spans:
                c.eq("%s %s: 0 < end - start < %d h" % (vid, name, hours),
                     0 < iso_jd(sp["end"]) - iso_jd(sp["start"]) < hours / 24.0, True)
            pub = v["published"].get("Nishita Muhurta", [""])[0]
            if pub.startswith("12:00 PM"):
                c.eq(vid + " Drik \"12:00 PM\" Nishita start read as midnight", per["nishita"]["start"][11:16], "00:00")
        elif vid.startswith("POL-"):
            u = exp["unavailable"]
            c.eq(vid + " unavailable in table order", u, [k for k in pp.UNAVAILABLE_ORDER if k in u])
    c.done()


# ------------------------------------------------------------------------------------------------ reconciliation

def test_reconciliation_bases():
    """E6b step 3 (TS ↔ oracle variant sweep): (a) pada ends are on the CALENDAR basis, like their nakshatra entry (PS
    §2.5.3, §15.13): under calendarAyanamsa RAMAN the calendar-basis Moon sits on the pada boundary at every end, the
    ends rise strictly inside the entry; (b) the natal input is the chart's own Moon as its planet table shows it (PS
    §8.2, §15.12, §16.4): topocentric when core.positions.topocentric is on. External vector: E6A-X TOPO-02 (JPL
    Horizons DE441, New Delhi 2024-02-14 04:40 UT: geocentric Revati / Meena, topocentric Ashwini / Mesha)."""
    c = _vec.Checker("reconciliation: pada-end and natal bases")
    # (a) pada ends, New Delhi 2025-01-15 (the TODAY day), chart LAHIRI, calendar RAMAN
    lat, lon = 28.63576, 77.22445
    for cal in ("RAMAN", "KRISHNAMURTI"):
        s = pp.settings({"panchanga.calendarAyanamsa": cal})
        rec = pp.day_record(2025, 1, 15, lat, lon, s=s)
        for e in rec["nakshatra"]:
            ends = e["padaEnds"]
            c.eq("%s nak %d: ends strictly inside the entry" % (cal, e["index"]),
                 e["start"] < ends[0] < ends[1] < ends[2] < ends[3] == e["end"], True)
            for q in (1, 2, 3):
                with p.basis(p.cal_settings(s)):
                    _ls, lm = p.sun_moon(ends[q - 1])
                target = (4 * e["index"] + q) * 10 / 3
                d = (lm - target + 180.0) % 360.0 - 180.0
                c.close("%s nak %d pada %d: calendar-basis λM on the boundary (deg)" % (cal, e["index"], q), d, 0.0,
                        2e-6)
    # (b) natal = the chart's Moon (TOPO-02)
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E6a.json"), encoding="utf-8") as f:
        topo = {v["id"]: v for v in json.load(f)["vectors"]}["TOPO-02"]
    inp, exp = topo["input"], topo["expected"]
    pl = inp["place"]
    geo_s = pp.settings()
    topo_s = pp.settings({"core.positions.topocentric": True})
    c.eq("TOPO-02 geocentric natal", pp.natal_of(inp["jdUt"], geo_s),
         {"moonNakshatra": exp["geocentric (birth fields)"]["nakshatra"],
          "moonSign": exp["geocentric (birth fields)"]["moonSign"]})
    c.eq("TOPO-02 topocentric natal", pp.natal_of(inp["jdUt"], topo_s, pl["lat"], pl["lon"], pl["elevation"]),
         {"moonNakshatra": exp["topocentric"]["nakshatra"], "moonSign": exp["topocentric"]["moonSign"]})
    case = {"id": "TOPO-02", "jd_ut": inp["jdUt"], "lat": pl["lat"], "lon": pl["lon"], "alt": pl["elevation"],
            "tz_offset_hours": 5.5, "delta_t": 0.0008,
            "dump_settings": {"calc": {"core": {"positions": {"topocentric": True}}}}}
    swe.set_delta_t_userdef(case["delta_t"])
    try:
        with dump_settings.case_scope(case):
            out = pp.panchanga2_ext(case)
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    for i, place in enumerate(out["places"]):
        nat = place["natal"]
        c.eq("TOPO-02 dump place %d natal echo" % i, (nat["moon_nakshatra"], nat["moon_sign"]),
             (exp["topocentric"]["nakshatra"], exp["topocentric"]["moonSign"]))
        c.eq("TOPO-02 dump place %d tārā counts from Ashwini" % i,
             [t["count"] for t in nat["tara"]], [t["nakshatra"] % 27 + 1 for t in nat["tara"]])
    c.done()


# ------------------------------------------------------------------------------------------------ PS §15.0.5

def test_clock_flag():
    """PS §15.0.5 (E6b step 3b, integration with E5's final output): the record's clock and AC §6.4.1's flag, against
    the E5 vectors E5-VD-12..16 (test/fixtures/external/E5.json; JPL Horizons airless Sun-centre crossings, ±60 s,
    Norilsk ±10 s on the geocentric value). Vorkuta keeps Moscow time (UTC+3, no DST in 2020), Norilsk Krasnoyarsk
    time (UTC+7 in 2031): both clocks are fixed offsets on these dates, so c0 = julday(Y, M, D, 0h) - offset; k = 0."""
    c = _vec.Checker("PS §15.0.5 clock flag and PS §15.14 edges (E5-VD-12..16)")
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E5.json"), encoding="utf-8") as f:
        e5 = {v["id"]: v for v in json.load(f)["vectors"]}
    offset_h = {"Europe/Moscow": 3.0, "Asia/Krasnoyarsk": 7.0}
    s = pp.settings()  # defaults: hinduGeometric

    def rec_of(vid, date):
        pl = e5[vid]["input"]["place"]
        y, m, d = (int(v) for v in date.split("-"))
        c0 = swe.julday(y, m, d, 0.0, swe.GREG_CAL) - offset_h[pl["tz"]] / 24.0
        return pp.day_record(y, m, d, pl["lat"], pl["lon"], pl["elevation"], 0, s, clock=(c0, c0 + 1.0))

    def tol(vid):
        return (10.0 if e5[vid]["tolerance"]["instants"].startswith("10 s") else 60.0) / 86400.0

    # E5-VD-12: Vorkuta Tuesday 2020-07-07, kind (a)
    v = e5["E5-VD-12"]
    rec = rec_of("E5-VD-12", v["input"]["date"])
    flag = rec["sunriseClock"]
    c.eq("VD-12 no sunrise of its own", (rec["sun"]["sunrise"], flag["sunrise"], flag["sunriseClockDate"]),
         (None, None, None))
    c.eq("VD-12 kind (a): starts the next date's Vedic day", flag["clockSunrise"]["kind"], "startsNextDay")
    c.close("VD-12 clock sunrise (Horizons)", flag["clockSunrise"]["at"], v["expected"]["clockSunrise"]["jdUt"],
            tol("E5-VD-12"))
    warn = [w for w in rec["warnings"] if w["code"] == "SUNRISE_POLAR"]
    c.eq("VD-12 one SUNRISE_POLAR", len(warn), 1)
    c.eq("VD-12 warning data (PS §15.0.2)", warn[0]["data"],
         {"missing": "sunrise", "unavailable": ",".join(rec["flags"]["unavailable"]),
          "clockSunrise": flag["clockSunrise"]["at"], "clockSunriseKind": "startsNextDay"})
    c.eq("VD-12 message: kind (a), never 'No sunrise' (PS §15.0.2)", warn[0]["message"],
         "The Sun rises during 2020-07-07 at this place, but that sunrise starts the next date's Vedic day: %s are not "
         "computed." % _names(rec["flags"]["unavailable"]))
    # E5-VD-13 and -14: Wednesday 2020-07-08 and Thursday 2020-07-09 begin on the previous clock date
    for vid in ("E5-VD-13", "E5-VD-14"):
        v = e5[vid]
        rec = rec_of(vid, v["input"]["date"])
        exp = v["expected"]
        c.close(vid + " sr0 (Horizons)", rec["sun"]["sunrise"], exp["sunrise"]["jdUt"], tol(vid))
        c.eq(vid + " sunrise on the previous civil date", (rec["sunriseClock"]["sunriseClockDate"],
                                                           rec["sunriseClock"]["clockSunrise"]), ("previous", None))
        c.eq(vid + " flag sunrise = sr0 bit for bit", rec["sunriseClock"]["sunrise"], rec["sun"]["sunrise"])
        c.eq(vid + " vara = the date's weekday (G1)", rec["vara"]["index"], exp["vara"])
        if "sunset" in exp:
            c.close(vid + " ss0 (Horizons)", rec["sun"]["sunset"], exp["sunset"]["jdUt"], tol(vid))
            c.close(vid + " sr1 (Horizons)", rec["sun"]["nextSunrise"], exp["nextSunrise"]["jdUt"], tol(vid))
        c.eq(vid + " no clock data on its warnings", [w["data"].get("clockSunrise") for w in rec["warnings"]],
             [None] * len(rec["warnings"]))
    # E5-VD-15: Norilsk Saturday 2031-05-24, kind (b)
    v = e5["E5-VD-15"]
    rec = rec_of("E5-VD-15", v["input"]["date"])
    flag = rec["sunriseClock"]
    c.eq("VD-15 no sunrise of its own", (rec["sun"]["sunrise"], flag["sunriseClockDate"]), (None, None))
    c.eq("VD-15 kind (b): before local mean midnight", flag["clockSunrise"]["kind"], "beforeLocalMeanMidnight")
    c.close("VD-15 clock sunrise (Horizons, geocentric)", flag["clockSunrise"]["at"],
            v["expected"]["clockSunrise"]["jdUt"], tol("E5-VD-15"))
    c.eq("VD-15 it lies before local mean midnight (Horizons)",
         flag["clockSunrise"]["at"] < v["expected"]["localMeanMidnight"]["jdUt"], True)
    warn = [w for w in rec["warnings"] if w["code"] == "SUNRISE_POLAR"]
    c.eq("VD-15 warning kind", (len(warn), warn[0]["data"]["clockSunriseKind"]), (1, "beforeLocalMeanMidnight"))
    c.eq("VD-15 message: kind (b) (PS §15.0.2)", warn[0]["message"],
         "The Sun rises during 2031-05-24 at this place, but before local mean midnight, so it is not this date's "
         "sunrise: %s are not computed." % _names(rec["flags"]["unavailable"]))
    # PS §15.14 edges on the zone clock: Vorkuta 23:00 MSK lies in no Vedic day (second branch: the record of
    # 2020-07-08, the LMT date of t, without a sunrise; its data names the date's later sunrise, E5-VD-12's), and
    # Norilsk 01:30 KRAT lies in the Vedic day of the kind (b) sunrise (E5-VD-16: sunrise, no sunset, no next sunrise).
    def clock_of(tz):
        def f(date):
            y, m, d = (int(v) for v in date.split("-"))
            c0 = swe.julday(y, m, d, 0.0, swe.GREG_CAL) - offset_h[tz] / 24.0
            return (c0, c0 + 1.0)
        return f

    v = e5["E5-VD-12"]
    pl = v["input"]["place"]
    t = swe.julday(2020, 7, 7, 20.0, swe.GREG_CAL)
    rec = pp.vedic_day_panchanga(t, pl["lat"], pl["lon"], pl["elevation"], 0, s, clock_of=clock_of(pl["tz"]))
    c.eq("VD-12 23:00 MSK: the record of 2020-07-08 without a sunrise", (rec["date"], rec["sun"]["sunrise"],
                                                                         rec["vara"]), ("2020-07-08", None, None))
    c.eq("VD-12 23:00 MSK: W contains t", rec["window"]["start"] <= t < rec["window"]["end"], True)
    c.eq("VD-12 23:00 MSK: the date's flag kept ('previous')", rec["sunriseClock"]["sunriseClockDate"], "previous")
    c.close("VD-12 23:00 MSK: the date's sunrise (Horizons)", rec["sunriseClock"]["sunrise"],
            v["expected"]["clockSunrise"]["jdUt"], tol("E5-VD-12"))
    warn = [w for w in rec["warnings"] if w["code"] == "SUNRISE_POLAR"]
    c.eq("VD-12 23:00 MSK: SUNRISE_POLAR data names the later date sunrise (PS §15.0.2)", warn[0]["data"] if warn else None,
         {"missing": "sunrise", "unavailable": ",".join(rec["flags"]["unavailable"]),
          "dateSunrise": rec["sunriseClock"]["sunrise"]})
    c.eq("VD-12 23:00 MSK: message before the date's sunrise (PS §15.0.2, §15.14)", warn[0]["message"] if warn else None,
         "At this place no Vedic day is running at this instant, which is before the sunrise that begins the Vedic day "
         "of 2020-07-08: %s are not computed." % _names(rec["flags"]["unavailable"]))
    v = e5["E5-VD-16"]
    pl = v["input"]["place"]
    t = swe.julday(2031, 5, 23, 18.5, swe.GREG_CAL)
    rec = pp.vedic_day_panchanga(t, pl["lat"], pl["lon"], pl["elevation"], 0, s, clock_of=clock_of(pl["tz"]))
    exp = v["expected"]
    c.eq("VD-16 01:30 KRAT: the record of 2031-05-24", rec["date"], "2031-05-24")
    c.close("VD-16 sr0 = the kind (b) sunrise (Horizons, geocentric)", rec["sun"]["sunrise"], exp["sunrise"]["jdUt"],
            tol("E5-VD-16"))
    c.eq("VD-16 no sunset, no next sunrise", (rec["sun"]["sunset"], rec["sun"]["nextSunrise"]),
         (exp["sunset"], exp["nextSunrise"]))
    c.eq("VD-16 vara", rec["vara"]["index"], exp["vara"])
    c.eq("VD-16 missing", rec["missing"], exp["missing"])
    c.eq("VD-16 W = [sr0, sr0 + 1) contains t", (rec["window"]["start"] == rec["sun"]["sunrise"],
                                                 rec["window"]["end"] == rec["sun"]["sunrise"] + 1,
                                                 rec["window"]["start"] <= t < rec["window"]["end"]), (True, True, True))
    c.eq("VD-16 the date's flag kept (kind (b), the same sunrise)",
         (rec["sunriseClock"]["sunrise"], rec["sunriseClock"]["clockSunrise"]),
         (None, {"at": rec["sun"]["sunrise"], "kind": "beforeLocalMeanMidnight"}))
    warn = [w for w in rec["warnings"] if w["code"] == "SUNRISE_POLAR"]
    c.eq("VD-16 SUNRISE_POLAR data has no clock reason (sr0 exists)", warn[0]["data"] if warn else None,
         {"missing": "sunset,nextSunrise", "unavailable": ",".join(rec["flags"]["unavailable"])})
    c.eq("VD-16 message: the missing events (PS §15.0.2)", warn[0]["message"] if warn else None,
         "No sunset and next sunrise at this place for 2031-05-24: %s are not computed."
         % _names(rec["flags"]["unavailable"]))
    # the local-mean-time clock (default): never 'previous', never kind (b)
    rec = pp.day_record(2020, 7, 8, 67.4974, 64.0611, 0.0, 0, s)
    c.eq("VD-13 date on local mean time: same date", rec["sunriseClock"]["sunriseClockDate"], "same")
    rec = pp.day_record(2031, 5, 24, 69.3558, 88.1893, 0.0, 0, s)
    c.eq("VD-15 date on local mean time: the Sun does not rise on it", rec["sunriseClock"]["clockSunrise"], None)
    c.done()


def _names(keys):
    """PS §15.0.2: the item names of `keys`, joined with ", " and a final " and " (the spec's own example below)."""
    names = [pp.UNAVAILABLE_NAMES[k] for k in keys]
    return names[0] if len(names) == 1 else "%s and %s" % (", ".join(names[:-1]), names[-1])


def test_polar_message_names():
    """PS §15.0.2: the SUNRISE_POLAR message names each unavailable key as the spec's names table does (parsed, so no
    transcription error), and the spec's own example message is reproduced word for word (Wave 2A engine pass,
    2026-12-09: the oracle's day record carries the message, as the record the dayPanchanga channel serves does)."""
    c = _vec.Checker("PS §15.0.2 message names")
    text = _vec.read_spec("panchanga.md")
    sec = text[text.index("#### 15.0.2 Availability"):text.index("#### 15.0.3")]
    table = {}
    names = sec[sec.index("| Key | Name | Key | Name |"):].splitlines()[2:]  # the names table, after its header rule
    for line in names:
        if not line.strip().startswith("|"):
            break
        cells = [x.strip() for x in line.strip().strip("|").split("|")]
        for i in range(0, len(cells) - 1, 2):
            if cells[i]:
                table[cells[i].strip("`")] = cells[i + 1]
    c.eq("every key named once, the spec's table", table, pp.UNAVAILABLE_NAMES)
    c.eq("the keys are the flags.unavailable keys", sorted(table), sorted(pp.UNAVAILABLE_ORDER))
    c.eq("no name contains 'and'", [n for n in table.values() if re.search(r"\band\b", n)], [])
    example = re.search(r'Example: "(No next sunrise at this place for 2025-11-26: .*?)"', sec.replace("\n  ", " "))
    keys = ["nightMuhurtas", "nightHoras", "nightChoghadiya", "nishita", "ratrimana", "horaFollowing",
            "choghadiyaFollowing", "kshayaVriddhi"]
    c.eq("the spec's example", pp.polar_message("2025-11-26", ["nextSunrise"], keys, {}),
         example.group(1) if example else None)
    c.eq("one item: 'is not computed'", pp.polar_message("2025-11-27", ["sunrise"], ["vara"], {}),
         "No sunrise at this place for 2025-11-27: the vāra is not computed.")
    c.eq("no missing event: 'Polar day or night'", pp.polar_message("2025-07-26", [], ["brahmaMuhurta"], {}),
         "Polar day or night at this place for 2025-07-26: Brāhma muhūrta is not computed.")
    c.done()


CLOCK_CASES_FILE = os.path.join(_vec.ROOT, "test", "panchanga-periods", "clock-frame-cases.json")


def _clock_branch(pl):
    """A dump place's PS §15.0.5 branch: the clock sunrise kind, else sunrise_clock_date (None: no sunrise at all)."""
    return pl["sunrise_clock_date"] if pl["clock_sunrise"] is None else pl["clock_sunrise"]["kind"]


def test_clock_frame_cross_check():
    """PS §15.0.5 / §16.4 in the clock frame (E6b fix round 1). The committed subset of the clock-frame cases,
    test/panchanga-periods/clock-frame-cases.json (`python -I oracle/tools/clock_cases.py OUT --subset`;
    the full set of 312 is the same command without --subset), through both engines: the oracle in process as
    oracle/dump.py runs a section, the TypeScript engine through scripts/dump-ts.mjs (node on PATH or JYOTISH_NODE, as
    oracle/gen_cases.py), compared on "panchanga2-ext" with compare.py's tolerances. The branches the subset must
    reach are the E5-VD-12..15 facts of its dates (JPL Horizons, test/fixtures/external/E5.json)."""
    c = _vec.Checker("PS §15.0.5 clock-frame cross-check (TypeScript vs oracle)")
    with open(CLOCK_CASES_FILE, encoding="utf-8") as f:
        cases = json.load(f)
    c.eq("the file is the generator's subset (all but delta_t)",
         [{k: v for k, v in cs.items() if k != "delta_t"} for cs in cases], pp.clock_frame_cases(pp.CLOCK_FRAME_SUBSET))
    c.eq("every case has the sweph delta_t", all(isinstance(cs.get("delta_t"), float) for cs in cases), True)
    py = []
    for cs in cases:
        swe.set_delta_t_userdef(cs["delta_t"])
        try:
            with dump_settings.case_scope(cs):
                py.append({"id": cs["id"], "panchanga2-ext": pp.panchanga2_ext(cs)})
        finally:
            swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    p0 = {d["id"]: d["panchanga2-ext"]["places"][0] for d in py}
    c.eq("VOR-20200707 kind (a) (E5-VD-12)", _clock_branch(p0["VOR-20200707"]), "startsNextDay")
    c.eq("VOR-20200708, -09 'previous' (E5-VD-13, -14)", [_clock_branch(p0[i]) for i in ("VOR-20200708", "VOR-20200709")],
         ["previous", "previous"])
    c.eq("NOR-20310524 kind (b) (E5-VD-15)", _clock_branch(p0["NOR-20310524"]), "beforeLocalMeanMidnight")
    node = os.environ.get("JYOTISH_NODE") or shutil.which("node")
    c.eq("node found (JYOTISH_NODE or PATH)", node is not None, True)
    if node is None:
        c.done()
        return
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, "ts.json")
        r = subprocess.run([node, os.path.join(_vec.ROOT, "scripts", "dump-ts.mjs"), CLOCK_CASES_FILE, out],
                           cwd=_vec.ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        c.eq("scripts/dump-ts.mjs exit status", r.returncode, 0)
        if r.returncode != 0:
            sys.stdout.write(r.stdout[-3000:])
        ts_all = []
        if os.path.exists(out):
            with open(out, encoding="utf-8") as f:
                ts_all = json.load(f)
    ts = [{"id": d.get("id"), "panchanga2-ext": d.get("panchanga2-ext")} for d in ts_all]
    c.eq("TypeScript cases", [d["id"] for d in ts], [cs["id"] for cs in cases])
    c.eq("TypeScript computed the section for every case (no error, not null)",
         [d.get("id") for d in ts_all if "error" in d or d.get("panchanga2-ext") is None], [])
    rep = compare.compare_dumps(py, ts)
    if rep.total:
        compare.print_report(rep, len(cases), "oracle", "TypeScript", 3)
    c.eq("panchanga2-ext mismatches (compare.py tolerances)", rep.total, 0)
    c.eq("leaves compared", sum(n for n, _md, _ex in rep.stats.values()) > 1000, True)
    c.done()


def test_zz_every_vector_exercised():
    c = _vec.Checker("E6B-X coverage")
    c.eq("every vector id exercised", sorted(SEEN), sorted(VEC))
    c.done()
