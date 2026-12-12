"""Oracle tests for matching.py: natal Kuja dosha and Ashtakoota, docs/spec/compatibility.md (CM), package E11.

Expected values come only from the spec text (its tables are read from the markdown at test time, so a transcription
slip in matching.py shows up) and from test/fixtures/external/E11.json (all 65 external vectors), never from the
TypeScript engine. Invariants are CM §9. The pair file oracle/variants/match-pairs.json is checked for the CM §8.2
schema and coverage rules.

Run: python -I -m pytest oracle/tests/test_matching.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import copy
import itertools
import json
import math
import os
import random
import re
import subprocess
import sys
import tempfile

import _vec
from _vec import Checker, SIGNS


import swisseph as swe

import astro
import compare
import dump
import dump_settings
import matching as m
from variants import run as variants

SPEC = _vec.read_spec("compatibility.md")
with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E11.json"), encoding="utf-8") as _f:
    FIX = json.load(_f)
VEC = {v["id"]: v for v in FIX["vectors"]}
PAIRS_PATH = os.path.join(_vec.ORACLE, "variants", "match-pairs.json")
CHECKED = set()  # vector ids exercised (test_all_vectors_checked asserts all 66)

astro.init()


def vec(vid):
    CHECKED.add(vid)
    return VEC[vid]


def sidx(name):
    return SIGNS.index(name)


def nak_lon(name, pada=1):
    """Midpoint of a pada (a representative longitude inside the printed nakshatra / pada)."""
    return m.NAKSHATRAS.index(name) * 40 / 3 + (pada - 1) * 10 / 3 + 5 / 3


def profile_of_nak(name, pada=1):
    return m.moon_profile(nak_lon(name, pada))


def vec_settings(v):
    """The vector's settings as settings() overrides (only matching.* keys; core.ayanamsa.mode LAHIRI is the
    default, asserted)."""
    over = {}
    for k, val in v["settings"].items():
        if k == "core.ayanamsa.mode":
            assert val == "LAHIRI", k
            continue
        over[k] = val
    return m.settings(over)


# Representative Moon longitudes: every pada midpoint, plus Sg 14 and Cp 14 (the Vashya halves split padas 76 and 85,
# whose midpoints are 255 and 285 exactly). Each carries a fixed pseudo-random set of D1 signs (for strong()).
REP_LONS = [q * 10 / 3 + 5 / 3 for q in range(108)] + [254.0, 284.0]
_rng = random.Random(40)
REP = [(m.moon_profile(lon), {p: _rng.randrange(12) for p in m.SEVEN}) for lon in REP_LONS]


def doshas_of(b, g, s, b_signs=None, g_signs=None):
    """{ruleId: (present, basis, {exceptionRuleId: applies})} for the three Moon doshas, plus the kootas."""
    b_signs = b_signs or {p: 0 for p in m.SEVEN}
    g_signs = g_signs or {p: 0 for p in m.SEVEN}
    sc = m.kootas(b, g, s)
    out = {}
    for d in (m.nadi_dosha(b, g, sc, s), m.bhakoot_dosha(b, g, sc, s, b_signs, g_signs), m.gana_dosha(b, g, sc, s)):
        out[d["ruleId"]] = (d["present"], d["basis"], {e["ruleId"]: e["applies"] for e in d["exceptions"]})
    return sc, out


def find_pair(pred):
    """First pair of representative profiles (b, g) with pred(b, g) (deterministic)."""
    for (b, _bs), (g, _gs) in itertools.product(REP, REP):
        if pred(b, g):
            return b, g
    raise AssertionError("no representative pair satisfies the predicate")


def in_sign(sign, pred=lambda p: True):
    """Representative profiles inside a sign with pred."""
    return [p for p, _ in REP if p["sign"] == sidx(sign) and pred(p)]


def table_after(heading, header=False):
    """Rows of the first markdown table after `heading` in the spec ("\\|" inside a cell is a literal pipe)."""
    i = SPEC.index(heading)
    rows, started = [], False
    for ln in SPEC[i:].splitlines()[1:]:
        if ln.startswith("|"):
            started = True
            cells = [c.strip().replace("\x00", "|") for c in ln.replace("\\|", "\x00").strip().strip("|").split("|")]
            if set("".join(cells)) <= set("-: "):
                continue
            rows.append(cells)
        elif started:
            break
    return (rows[0], rows[1:]) if header else rows[1:]


def num(cell):
    cell = cell.strip()
    return 0.5 if cell == "½" else float(cell)


def unq(cell):
    return cell.strip().strip("`")


# ---------------------------------------------------------------------------------------------------------------------
# Spec tables (transcription checks)
# ---------------------------------------------------------------------------------------------------------------------

def test_spec_sign_table():
    c = Checker("CM §1.1 sign table")
    rows = table_after("### 1.1 Per sign")
    c.eq("12 rows", len(rows), 12)
    for r in rows:
        s = int(r[0])
        c.eq("sign %d id" % s, r[1], SIGNS[s])
        c.eq("lord %s" % r[1], m.LORD[s], r[2])
        c.eq("varna %s" % r[1], m.VARNA[s], r[3])
        if ";" in r[4]:
            first, second = [x.split(":")[1].strip() for x in r[4].split(";")]
            c.eq("vashya %s first half" % r[1], m.vashya_class(s, 14.999999), first)
            c.eq("vashya %s second half" % r[1], m.vashya_class(s, 15.0), second)
        else:
            for d in (0.0, 14.999999, 15.0, 29.999999):
                c.eq("vashya %s at %g" % (r[1], d), m.vashya_class(s, d), r[4])
    c.done()


def test_spec_nakshatra_table():
    c = Checker("CM §1.2 nakshatra table")
    rows = table_after("### 1.2 Per nakṣatra")
    c.eq("27 rows", len(rows), 27)
    for r in rows:
        k = int(r[0])
        c.eq("name %d" % k, m.NAKSHATRAS[k], r[1])
        c.eq("yoni %s" % r[1], m.YONI[k], r[2])
        c.eq("gana %s" % r[1], m.GANA[k], r[3])
        c.eq("nadi %s" % r[1], m.NADI[k], r[4])
    c.done()


def test_spec_koota_tables():
    c = Checker("CM §2 koota tables")
    hdr, rows = table_after("### 2.1 Varna (max 1)", header=True)
    for r in rows:
        for j, cell in enumerate(r[1:]):
            if "/" in cell:
                full, half = [num(x) for x in cell.split("/")]
                c.eq("varna %s/%s full" % (r[0], hdr[j + 1]), m.varna_points(r[0], hdr[j + 1], "full"), full)
                c.eq("varna %s/%s half" % (r[0], hdr[j + 1]), m.varna_points(r[0], hdr[j + 1], "half"), half)
            else:
                for vs in ("full", "half"):
                    c.eq("varna %s/%s %s" % (r[0], hdr[j + 1], vs), m.varna_points(r[0], hdr[j + 1], vs), num(cell))
    hdr, rows = table_after("### 2.2 Vashya (max 2)", header=True)
    c.eq("vashya classes", hdr[1:], m.VASHYA_CLASSES)
    for r in rows:
        for j, cell in enumerate(r[1:]):
            c.eq("vashya %s/%s" % (r[0], hdr[j + 1]), m.vashya_points(r[0], hdr[j + 1]), num(cell))
    hdr, rows = table_after("### 2.3 Tara (max 3)", header=True)
    for j, rbg in enumerate(hdr[1:]):
        rbg = int(rbg)
        rgb = int(rows[0][j + 1])
        c.eq("tara proof r_gb(%d)" % rbg, (2 - rbg - 1) % 9 + 1, rgb)
        c.eq("tara proof points(%d)" % rbg, m.tara_points(rbg, rgb, "both"), num(rows[1][j + 1]))
    hdr, rows = table_after("### 2.4 Yoni (max 4)", header=True)
    c.eq("yoni order", [r[0] for r in rows], m.YONIS)
    for i, r in enumerate(rows):
        for j, cell in enumerate(r[1:]):
            c.eq("yoni %s/%s" % (m.YONIS[i], m.YONIS[j]), m.yoni_points(m.YONIS[i], m.YONIS[j]), num(cell))
    hdr, rows = table_after("### 2.5 Graha Maitri (max 5)", header=True)
    for r in rows:
        for j, cell in enumerate(r[1:]):
            c.eq("maitri %s/%s" % (r[0], hdr[j + 1]), m.maitri(r[0], hdr[j + 1])[0], num(cell))
    for value, heading in (("pitambara", "`pitambara` (DEFAULT)"), ("daivajnaManohara", "`daivajnaManohara` — DM"),
                           ("transposed", "`transposed` — the")):
        hdr, rows = table_after(heading, header=True)
        for r in rows:
            for j, cell in enumerate(r[1:]):
                c.eq("gana %s %s/%s" % (value, r[0], hdr[j + 1]), m.gana_points(r[0], hdr[j + 1], value), num(cell))
    c.done()


def test_spec_rule_catalogs():
    c = Checker("CM §3-§4 rule catalogs and source strings")
    for heading, catalog in (("### 3.1 Nāḍī doṣa", m.NADI_EXCEPTIONS), ("### 3.2 Bhakūṭa doṣa", m.BHAKOOT_EXCEPTIONS),
                             ("### 3.3 Gaṇa doṣa", m.GANA_EXCEPTIONS)):
        rows = table_after(heading)
        c.eq("%s rows" % heading, [(unq(r[0]), unq(r[1]), unq(r[3])) for r in rows], list(catalog))
    rows = table_after("### 3.4 Kuja doṣa at the match level")
    c.eq("§3.4 rows", [(unq(r[0]), unq(r[2])) for r in rows], m.KUJA_MATCH_EXCEPTIONS)
    rows = table_after("### 4.4 Cancellation catalog")
    c.eq("§4.4 rows", [(unq(r[0]), unq(r[1]), r[2] == "on") for r in rows], m.KUJA_CATALOG)
    c.eq("§4.4 sources", {unq(r[0]): unq(r[4]) for r in rows}, m.KUJA_SOURCE)
    rows = table_after("### 4.1 House set")
    for r in rows:
        value = unq(r[0].split()[0])
        houses = [int(x) for x in r[1].strip("{} ").split(",")]
        c.eq("§4.1 %s" % value, m.HOUSE_SETS[value], houses)
    c.done()


def test_spec_settings_table():
    c = Checker("CM §0.4 settings")
    rows = table_after("### 0.4 Settings introduced by this spec")
    keys = []
    for r in rows:
        key = unq(r[0])
        keys.append(key)
        vals = r[1]
        if "subset of" in vals:
            allowed, min_len = m._ENUM_ARRAYS[key]
            default = m.DEFAULTS[key]
            if "default all" in vals:
                c.eq("%s default all" % key, default, allowed)
            else:
                lit = vals[vals.index("default `") + len("default `"):].rstrip("`")
                c.eq("%s default" % key, default, json.loads(lit.replace("'", '"')))
            c.eq("%s min" % key, min_len, 1 if "min 1" in r[2] else 0)
        else:
            opts = [unq(x) for x in vals.split("|")]
            c.eq("%s default first" % key, m.DEFAULTS[key], opts[0])
            c.eq("%s values" % key, list(m._ENUMS[key]), opts)
    c.eq("every matching.* key is in DEFAULTS", sorted(keys), sorted(k for k in m.DEFAULTS if k.startswith("matching.")))
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# E11.json external vectors
# ---------------------------------------------------------------------------------------------------------------------

def test_profile_varna_vashya_vectors():
    c = Checker("E11 profile / varna / vashya")
    v = vec("E11-PROFILE-01")
    b, g = m.moon_profile(v["input"]["bride"]["representativeLon"]), m.moon_profile(v["input"]["groom"]["representativeLon"])
    for role, p in (("bride", b), ("groom", g)):
        e = v["expected"][role]
        c.eq("PROFILE-01 %s nakshatra/pada" % role, (m.NAKSHATRAS[p["nakshatra"]], p["pada"]),
             (v["input"][role]["nakshatra"], v["input"][role]["pada"]))
        c.eq("PROFILE-01 %s" % role, (SIGNS[p["sign"]], p["signLord"], SIGNS[p["navamsaSign"]], p["navamsaLord"]),
             (e["sign"], e["signLord"], e["navamsaSign"], e["navamsaLord"]))
    c.eq("PROFILE-01 maitri", m.kootas(b, g, m.settings())["grahaMaitri"]["points"], v["expected"]["grahaMaitri.points"])
    c.eq("PROFILE-01 navamsa lords friendly", m.lords_friendly(b["navamsaLord"], g["navamsaLord"]),
         v["expected"]["navamsaLordsFriendly"])
    v = vec("E11-VARNA-01")
    c.eq("VARNA-01", [m.moon_profile(30 * sidx(sg) + 15)["varna"] for sg in v["input"]["signs"]], v["expected"]["varna"])
    for vid in ("E11-VARNA-02",):
        v = vec(vid)
        vs = vec_settings(v)["matching.ashtakoota.varnaSame"]
        for row, cells in v["expected"]["table"].items():
            c.eq("%s %s" % (vid, row), [m.varna_points(row, col, vs) for col in v["input"]["columns"]], cells)
    v = vec("E11-VARNA-03")
    s = vec_settings(v)
    c.eq("VARNA-03", [m.varna_points(p["bride"], p["groom"], s["matching.ashtakoota.varnaSame"])
                      for p in v["input"]["pairs"]], v["expected"]["points"])
    # through kootas(): a Shudra (Ge) bride and a Brahmin (Cn) groom under half
    sc = m.kootas(m.moon_profile(70.0), m.moon_profile(100.0), s)
    c.eq("VARNA-03 via kootas", (sc["varna"]["points"], sc["varna"]["ruleId"], sc["varna"]["basis"]),
         (1, "KOOTA-VARNA-MC-HALF", "Shudra/Brahmin"))
    v = vec("E11-VASHYA-01")
    c.eq("VASHYA-01", [m.moon_profile(30 * sidx(x["sign"]) + x["degInSign"])["vashya"] for x in v["input"]["moon"]],
         v["expected"]["vashya"])
    v = vec("E11-VASHYA-02")
    for row, cells in v["expected"]["table"].items():
        c.eq("VASHYA-02 %s" % row, [m.vashya_points(row, col) for col in v["input"]["columns"]], cells)
    c.done()


def test_tara_yoni_maitri_vectors():
    c = Checker("E11 tara / yoni / maitri")
    for vid in ("E11-TARA-01", "E11-TARA-02"):
        v = vec(vid)
        s = vec_settings(v)
        got_r, got_p = [], []
        for p in v["input"]["pairs"]:
            sc = m.kootas(profile_of_nak(p["bride"]), profile_of_nak(p["groom"]), s)
            got_r.append(sc["tara"]["basis"])
            got_p.append(sc["tara"]["points"])
        if vid == "E11-TARA-01":
            c.eq(vid + " r_bg/r_gb", got_r, v["expected"]["r_bg/r_gb"])
        else:
            c.eq(vid + " r_bg", [int(x.split("/")[0]) for x in got_r], v["expected"]["r_bg"])
        c.eq(vid + " points", got_p, v["expected"]["points"])
    v = vec("E11-YONI-01")
    c.eq("YONI-01", [profile_of_nak(n)["yoni"] for n in v["input"]["nakshatras"]], v["expected"]["yoni"])
    v = vec("E11-YONI-02")
    got = []
    for p, yp in zip(v["input"]["pairs"], v["input"]["yoniPairs"]):
        b, g = profile_of_nak(p["bride"]), profile_of_nak(p["groom"])
        c.eq("YONI-02 %s" % yp, sorted([b["yoni"], g["yoni"]]), sorted(yp.split("-")))
        got.append(m.kootas(b, g, m.settings())["yoni"]["points"])
    c.eq("YONI-02 points", got, v["expected"]["points"])
    v = vec("E11-YONI-03")
    c.eq("YONI-03", [m.kootas(profile_of_nak(p["bride"]), profile_of_nak(p["groom"]), m.settings())["yoni"]["points"]
                     for p in v["input"]["pairs"]], v["expected"]["points"])
    v = vec("E11-YONI-04")
    c.eq("YONI-04", [m.yoni_points(*p.split("-")) for p in v["input"]["pairs"]], v["expected"]["points"])
    c.eq("YONI-04 reversed", [m.yoni_points(*reversed(p.split("-"))) for p in v["input"]["pairs"]],
         v["expected"]["points"])
    v = vec("E11-YONI-05")
    c.eq("YONI-05", [m.yoni_points(p["bride"], p["groom"]) for p in v["input"]["pairs"]], v["expected"]["points"])
    v = vec("E11-MAITRI-01")
    for row, cells in v["expected"]["table"].items():
        for col, cell in zip(v["input"]["columns"], cells):
            if cell is None:  # OCR-lost cells: the vector's note says the DM rule gives 5 (Me-Me, Me-Ve)
                c.eq("MAITRI-01 %s/%s (DM rule)" % (row, col), m.maitri(row, col)[0], 5)
            else:
                c.eq("MAITRI-01 %s/%s" % (row, col), m.maitri(row, col)[0], cell)
    v = vec("E11-MAITRI-02")
    sc = m.kootas(m.moon_profile(30 * sidx(v["input"]["bride"]["sign"]) + 15),
                  m.moon_profile(30 * sidx(v["input"]["groom"]["sign"]) + 15), m.settings())
    c.eq("MAITRI-02", (sc["grahaMaitri"]["points"], sc["grahaMaitri"]["basis"]),
         (v["expected"]["points"], v["expected"]["basis"]))
    v = vec("E11-MAITRI-03")
    b, g = m.moon_profile(55.0), m.moon_profile(295.0)  # Mrigashira (Taurus part), Dhanishtha (Capricorn part)
    c.eq("MAITRI-03 profiles", (m.NAKSHATRAS[b["nakshatra"]], SIGNS[b["sign"]], m.NAKSHATRAS[g["nakshatra"]],
                                SIGNS[g["sign"]]), ("Mrigashira", "Ta", "Dhanishtha", "Cp"))
    c.eq("MAITRI-03", m.kootas(b, g, m.settings())["grahaMaitri"]["points"], v["expected"]["points"])
    c.done()


def test_gana_bhakoot_nadi_vectors():
    c = Checker("E11 gana / bhakoot / nadi")
    v = vec("E11-GANA-01")
    c.eq("GANA-01", [profile_of_nak(n)["gana"] for n in v["input"]["nakshatras"]], v["expected"]["gana"])
    for vid in ("E11-GANA-02", "E11-GANA-03", "E11-GANA-04"):
        v = vec(vid)
        table = vec_settings(v)["matching.ashtakoota.ganaTable"]
        for row, cells in v["expected"]["table"].items():
            c.eq("%s %s" % (vid, row), [m.gana_points(row, col, table) for col in v["input"]["columns"]], cells)
    v = vec("E11-BHAKOOT-01")
    for row in v["input"]["rowsSigns"]:
        got = [m.kootas(m.moon_profile(30 * sidx(row) + 15), m.moon_profile(30 * sidx(col) + 15),
                        m.settings())["bhakoot"]["points"] for col in v["input"]["columns"]]
        c.eq("BHAKOOT-01 %s" % row, got, v["expected"][row])
    v = vec("E11-NADI-01")
    c.eq("NADI-01", [profile_of_nak(n)["nadi"] for n in v["input"]["nakshatras"]], v["expected"]["nadi"])
    v = vec("E11-NADI-02")
    b, g = [profile_of_nak(n) for n in v["input"]["bride/groom"]]
    c.eq("NADI-02 nadis", [b["nadi"], g["nadi"]], v["expected"]["nadi"])
    c.eq("NADI-02 points", m.kootas(b, g, m.settings())["nadi"]["points"], v["expected"]["points"])
    v = vec("E11-NADI-03")
    b, g = m.moon_profile(v["input"]["bride"]["representativeLon"]), m.moon_profile(v["input"]["groom"]["representativeLon"])
    sc, ds = doshas_of(b, g, m.settings())
    e = v["expected"]
    c.eq("NADI-03 nadi points", sc["nadi"]["points"], e["nadi.points"])
    c.eq("NADI-03 bhakoot basis", sc["bhakoot"]["basis"], e["bhakoot.basis"])
    c.eq("NADI-03 nadi present", ds["DOSHA-NADI"][0], e["DOSHA-NADI.present"])
    c.eq("NADI-03 bhakoot present", ds["DOSHA-BHAKOOT"][0], e["DOSHA-BHAKOOT.present"])
    c.eq("NADI-03 every bhakoot exception listed", len(ds["DOSHA-BHAKOOT"][2]), 8)
    c.eq("NADI-03 no bhakoot exception applies", any(ds["DOSHA-BHAKOOT"][2].values()), e["everyBhakootException.applies"])
    c.eq("NADI-03 every nadi exception listed", len(ds["DOSHA-NADI"][2]), 3)
    c.eq("NADI-03 no nadi exception applies", any(ds["DOSHA-NADI"][2].values()), e["everyNadiException.applies"])
    v = vec("E11-TOTAL-03")
    c.eq("TOTAL-03 maxima", m.MAX, v["expected"]["max"])
    c.eq("TOTAL-03 order", m.KOOTAS, list(v["expected"]["max"]))
    c.eq("TOTAL-03 sum", sum(m.MAX.values()), v["expected"]["sum"])
    sc = m.kootas(REP[0][0], REP[50][0], m.settings())
    c.eq("TOTAL-03 kootas carry the maxima", {k: sc[k]["max"] for k in m.KOOTAS}, v["expected"]["max"])
    v = vec("E11-THRESH-01")
    c.eq("THRESH-01", [m.threshold(t)["meets"] for t in v["input"]["totals"]], v["expected"]["meets"])
    c.eq("THRESH-01 value", m.threshold(17)["value"], 18)
    c.done()


def _birth_case(inp):
    """Dump-style case from printed birth data (IST = UTC+5:30); coordinates as given in the vector."""
    y, mo, d = [int(x) for x in inp["date"].split("-")]
    hh, mm = [int(x) for x in inp["time"].split(":")]
    assert inp["tz"] == "Asia/Kolkata"
    jd = swe.julday(y, mo, d, hh + mm / 60.0 - 5.5)
    place = inp["place"]
    lat = float(place.split("(")[1].split(" N")[0])
    lon = float(place.split(", ")[1].split(" E")[0])
    return {"id": inp["date"], "jd_ut": jd, "lat": lat, "lon": lon, "alt": 0.0, "tz_offset_hours": 5.5}


def _profile_text(p):
    return "%s %d, %s" % (m.NAKSHATRAS[p["nakshatra"]], p["pada"], SIGNS[p["sign"]])


def test_total_vectors():
    c = Checker("E11 TIWARI case studies")
    for vid in ("E11-TOTAL-01", "E11-TOTAL-02"):
        v = vec(vid)
        tol = v["tolerance"]
        s = vec_settings(v)
        charts = {}
        for role in ("bride", "groom"):
            case = _birth_case(v["input"][role])
            charts[role] = m.chart_from_case(case, s)
            c.close("%s %s Moon (printed birth data, Lahiri)" % (vid, role), charts[role]["lons"]["Mo"],
                    v["input"]["moonLon (SWE, Lahiri)"][role], tol["moonLon"], angle=True)
        r = m.compute_match(charts["bride"], charts["groom"], s)
        e = v["expected"]
        c.eq(vid + " total", r["total"], e["total"])
        c.eq(vid + " kootas", {k: r["kootas"][k]["points"] for k in m.KOOTAS}, e["kootas"])
        # two known birth times: meetsVaries false (CM §5.2.1, Wave 2A close)
        c.eq(vid + " threshold", r["threshold"], {"value": 18, "meets": e["total"] >= 18, "meetsVaries": False})
        c.eq(vid + " partial / max", (r["partial"], r["max"]), (True, 36))
        for role in ("bride", "groom"):
            p = r["profiles"][role]
            want = e["profiles"][role]
            if "(" in want:
                head, cls = want.split(" (")
                c.eq("%s %s profile" % (vid, role), _profile_text(p), head)
                c.eq("%s %s classes" % (vid, role), [p["vashya"], p["yoni"], p["gana"], p["nadi"]],
                     cls.rstrip(")").split(", "))
            else:
                c.eq("%s %s profile" % (vid, role), _profile_text(p), want)
        if vid == "E11-TOTAL-01":
            nadi = r["doshas"][0]
            c.eq(vid + " DOSHA-NADI present", (nadi["ruleId"], nadi["present"]), ("DOSHA-NADI", e["DOSHA-NADI"]["present"]))
            c.eq(vid + " nadi exceptions", {x["ruleId"]: x["applies"] for x in nadi["exceptions"]},
                 {k: val for k, val in e["DOSHA-NADI"].items() if k != "present"})
            c.eq(vid + " one warning", len(r["warnings"]), len(e["warnings"]))
            w, ew = r["warnings"][0], e["warnings"][0]
            c.eq(vid + " warning code/partner/kind/boundary",
                 (w["code"], w["severity"], w["source"], w["data"]["partner"], w["data"]["kind"], w["data"]["boundaryLon"]),
                 (ew["code"], "warning", "compatibility §5.1", ew["partner"], ew["kind"], ew["boundaryLon"]))
            c.close(vid + " warning arcmin", w["data"]["arcmin"], ew["arcmin"], tol["arcmin"])
            c.eq(vid + " warning moonLon", w["data"]["moonLon"], charts["groom"]["lons"]["Mo"])
            # the spec's own example message (CM §5.1), its time from the fixture's SWE Moon speed
            c.close(vid + " groom Moon speed", charts["groom"]["moonSpeed"], ew["moonSpeed (SWE, deg/day)"], 1e-5)
            c.eq(vid + " message", w["message"], ew["message"])
            c.eq(vid + " message = CM §5.1 example", ew["message"], "The groom's Moon is 1.8′ before the nakṣatra "
                 "boundary at Li 20°00′; a birth time about 4 minutes later would put it on the other side, which could "
                 "change the kūṭa scores.")
        else:
            for table, want in e["totalUnderOtherGanaTables"].items():
                r2 = m.compute_match(charts["bride"], charts["groom"], m.settings({"matching.ashtakoota.ganaTable": table}))
                c.eq("%s total under %s" % (vid, table), r2["total"], want)
            c.eq(vid + " no warning (groom 27' from Mula)", r["warnings"], [])
            c.close(vid + " groom arcmin to Mula", m.nearest_boundary(charts["groom"]["lons"]["Mo"])[3], 27.0, 0.5)
    c.done()


def test_nadi_exception_vectors():
    c = Checker("E11 nadi exceptions")
    for vid in ("E11-NADIX-01", "E11-NADIX-02", "E11-NADIX-03", "E11-NADIX-04", "E11-NADIX-05"):
        v = vec(vid)
        inp, e = v["input"], v["expected"]
        b, g = m.moon_profile(inp["bride"]["representativeLon"]), m.moon_profile(inp["groom"]["representativeLon"])
        for role, p in (("bride", b), ("groom", g)):
            c.eq("%s %s input" % (vid, role), (m.NAKSHATRAS[p["nakshatra"]], p["pada"], SIGNS[p["sign"]]),
                 (inp[role]["nakshatra"], inp[role]["pada"], inp[role]["sign"]))
        _sc, ds = doshas_of(b, g, m.settings())
        c.eq(vid + " nadi", (b["nadi"], g["nadi"]), (e["nadi"], e["nadi"]))
        c.eq(vid + " present", ds["DOSHA-NADI"][0], e["DOSHA-NADI.present"])
        for rid in ("NADI-X-RASHI-AIKYA", "NADI-X-NAKSHATRA-AIKYA", "NADI-X-PADA-BHEDA"):
            c.eq("%s %s" % (vid, rid), ds["DOSHA-NADI"][2][rid], e[rid])
        if "DOSHA-GANA.present" in e:
            c.eq(vid + " gana present", ds["DOSHA-GANA"][0], e["DOSHA-GANA.present"])
            c.eq(vid + " GANA-X-RASHI-AIKYA", ds["DOSHA-GANA"][2]["GANA-X-RASHI-AIKYA"], e["GANA-X-RASHI-AIKYA"])
    c.done()


def _sign_pair_profiles(a, b, nadi_differs):
    """Representative profiles in signs a and b whose nadis differ (or agree)."""
    for pa in in_sign(a):
        for pb in in_sign(b):
            if (pa["nadi"] != pb["nadi"]) == nadi_differs:
                return pa, pb
    raise AssertionError("no profiles in %s/%s" % (a, b))


def _bhakoot_exc(b, g, rid, b_signs=None, g_signs=None):
    _sc, ds = doshas_of(b, g, m.settings(), b_signs, g_signs)
    present, _basis, exc = ds["DOSHA-BHAKOOT"]
    assert present, (b, g)
    return exc[rid]


def test_bhakoot_exception_vectors():
    c = Checker("E11 bhakoot exceptions")
    v = vec("E11-BHAKX-01")
    for (a, b), kind in zip(v["input"]["pairs"], v["input"]["bhakoot"]):
        c.eq("BHAKX-01 %s-%s kind" % (a, b), sorted(m.bhakoot_counts(sidx(a), sidx(b))), sorted(int(x) for x in kind.split("/")))
        c.eq("BHAKX-01 %s-%s same lord" % (a, b), m.LORD[sidx(a)] == m.LORD[sidx(b)], True)
        for differs in (True, False):
            for x, y in ((a, b), (b, a)):
                pb, pg = _sign_pair_profiles(x, y, differs)
                c.eq("BHAKX-01 %s-%s applies (nadis differ %s)" % (x, y, differs),
                     _bhakoot_exc(pb, pg, "BHAKOOT-X-EKADHIPATYA"), differs)
    five_nine = [(x, y) for x in range(12) for y in range(12) if m.bhakoot_counts(x, y)[0] in (5, 9)]
    c.eq("BHAKX-01 5/9 pairs with one lord", sum(m.LORD[x] == m.LORD[y] for x, y in five_nine),
         v["expected"]["fivenineSameLordPairs"])
    v = vec("E11-BHAKX-02")
    for (a, b), kind, lords, mutual in zip(v["input"]["pairs"], v["input"]["bhakoot"], v["expected"]["lords"],
                                           v["expected"]["mutualFriends"]):
        c.eq("BHAKX-02 %s-%s kind" % (a, b), sorted(m.bhakoot_counts(sidx(a), sidx(b))), sorted(int(x) for x in kind.split("/")))
        c.eq("BHAKX-02 %s-%s lords" % (a, b), [m.LORD[sidx(a)], m.LORD[sidx(b)]], lords)
        c.eq("BHAKX-02 %s-%s mutual" % (a, b), m.nat(lords[0], lords[1]) == "F" and m.nat(lords[1], lords[0]) == "F", mutual)
        pb, pg = _sign_pair_profiles(a, b, True)
        c.eq("BHAKX-02 %s-%s rashishaMaitri applies" % (a, b), _bhakoot_exc(pb, pg, "BHAKOOT-X-RASHISHA-MAITRI"), mutual)
    v = vec("E11-BHAKX-03")
    e = v["expected"]
    ps = [m.moon_profile(x["representativeLon"]) for x in v["input"]["bride/groom (order not printed)"]]
    c.eq("BHAKX-03 navamsa lords", [p["navamsaLord"] for p in ps], e["navamsaLords"])
    c.eq("BHAKX-03 nadis", [p["nadi"] for p in ps], e["nadi"])
    for order in ((0, 1), (1, 0)):
        b, g = ps[order[0]], ps[order[1]]
        sc, ds = doshas_of(b, g, m.settings())
        c.eq("BHAKX-03 %s basis" % (order,), sorted(sc["bhakoot"]["basis"].split("/")), sorted(e["bhakoot.basis"].split("/")))
        c.eq("BHAKX-03 %s present" % (order,), ds["DOSHA-BHAKOOT"][0], e["DOSHA-BHAKOOT.present"])
        for rid in ("BHAKOOT-X-AMSHESHA-MAITRI", "BHAKOOT-X-EKADHIPATYA", "BHAKOOT-X-RASHISHA-MAITRI",
                    "BHAKOOT-X-TARA-SHUDDHI", "BHAKOOT-X-MITRA-SHADASHTAKA"):
            c.eq("BHAKX-03 %s %s" % (order, rid), ds["DOSHA-BHAKOOT"][2][rid], e[rid])
    v = vec("E11-BHAKX-04")
    want = v["expected"]["BHAKOOT-X-MITRA-SHADASHTAKA (nadis differ)"]
    for group in ("mitra", "vaira"):
        got, parity = [], []
        for a, b in v["input"][group]:
            pb, pg = _sign_pair_profiles(a, b, True)
            got.append(_bhakoot_exc(pb, pg, "BHAKOOT-X-MITRA-SHADASHTAKA"))
            x, y = sidx(a), sidx(b)
            base = x if m.bhakoot_counts(x, y)[0] == 6 else y  # the sign from which the other is the 6th
            parity.append((base + 1) % 2 == 0)
        c.eq("BHAKX-04 %s" % group, got, want[group])
        c.eq("BHAKX-04 %s parity (6th from an even sign)" % group, parity, [group == "mitra"] * 6)
    v = vec("E11-BHAKX-05")
    want = v["expected"]["applies (nadis differ)"]
    for group in ("good", "bad"):
        got, parity = [], []
        for a, b in v["input"][group]:
            pb, pg = _sign_pair_profiles(a, b, True)
            got.append(_bhakoot_exc(pb, pg, "BHAKOOT-X-SHUBHA-DVIRDVADASHA"))
            x, y = sidx(a), sidx(b)
            base = x if m.bhakoot_counts(x, y)[0] == 2 else y  # the sign from which the other is the 2nd
            parity.append((base + 1) % 2 == 0)
        c.eq("BHAKX-05 %s" % group, got, want[group])
        c.eq("BHAKX-05 %s parity (2nd from an even sign)" % group, parity, [group == "good"] * 6)
    v = vec("E11-BHAKX-06")
    got_gb, got_x = [], []
    for rbg in v["input"]["r_bg"]:
        _r, rgb = m.tara_remainders(0, rbg - 1)
        got_gb.append(rgb)
        b, g = find_pair(lambda b, g, rbg=rbg: m.tara_remainders(b["nakshatra"], g["nakshatra"])[0] == rbg
                         and m.bhakoot_counts(b["sign"], g["sign"])[0] in m.BHAKOOT_BAD and b["nadi"] != g["nadi"])
        got_x.append(_bhakoot_exc(b, g, "BHAKOOT-X-TARA-SHUDDHI"))
    c.eq("BHAKX-06 r_gb", got_gb, v["expected"]["r_gb"])
    c.eq("BHAKX-06 taraShuddhi", got_x, v["expected"]["taraShuddhi"])
    v = vec("E11-BHAKX-07")
    kinds, vpts, rv = [], [], []
    for p in v["input"]["pairs"]:
        pb, pg = _sign_pair_profiles(p["bride"]["sign"], p["groom"]["sign"], True)
        sc = m.kootas(pb, pg, m.settings())
        kinds.append("/".join(str(x) for x in sorted(m.bhakoot_counts(pb["sign"], pg["sign"]))))
        vpts.append(sc["vashya"]["points"])
        rv.append(_bhakoot_exc(pb, pg, "BHAKOOT-X-RASHI-VASHYA"))
    c.eq("BHAKX-07 kinds", kinds, ["/".join(sorted(k.split("/"), key=int)) for k in v["expected"]["bhakoot"]])
    c.eq("BHAKX-07 vashya", vpts, v["expected"]["vashya.points"])
    c.eq("BHAKX-07 rashiVashya", rv, v["expected"]["rashiVashya"])
    c.done()


def test_gana_exception_vectors():
    c = Checker("E11 gana exceptions")
    for vid in ("E11-GANAX-01", "E11-GANAX-02"):
        v = vec(vid)
        inp, e = v["input"], v["expected"]
        b, g = m.moon_profile(inp["bride"]["representativeLon"]), m.moon_profile(inp["groom"]["representativeLon"])
        for role, p in (("bride", b), ("groom", g)):
            c.eq("%s %s input" % (vid, role), (m.NAKSHATRAS[p["nakshatra"]], p["pada"], SIGNS[p["sign"]]),
                 (inp[role]["nakshatra"], inp[role]["pada"], inp[role]["sign"]))
        sc, ds = doshas_of(b, g, m.settings())
        c.eq(vid + " gana", [b["gana"], g["gana"]], e["gana"])
        c.eq(vid + " present", ds["DOSHA-GANA"][0], e["DOSHA-GANA.present"])
        c.eq(vid + " lords", [b["signLord"], g["signLord"]], e["signLords"])
        c.eq(vid + " navamsa lords", [b["navamsaLord"], g["navamsaLord"]], e["navamsaLords"])
        c.eq(vid + " bhakoot", sc["bhakoot"]["points"], e["bhakoot.points"])
        if "bhakoot.basis" in e:
            c.eq(vid + " bhakoot basis", sc["bhakoot"]["basis"], e["bhakoot.basis"])
        for rid in ("GANA-X-LORDS-MAITRI", "GANA-X-GARGA", "GANA-X-RASHI-AIKYA"):
            c.eq("%s %s" % (vid, rid), ds["DOSHA-GANA"][2][rid], e[rid])
    c.done()


# Kuja helpers: charts from sign names (each planet at the sign's 15th degree)
_NEUTRAL = {"Mo": "Li", "Me": "Cn", "Ju": "Cn", "Ve": "Aq"}
_KUJA_GRAHAS = ("Mo", "Ma", "Ve", "Ju", "Me")


def _kuja_points(signs):
    pts = {p: 30 * sidx(signs.get(p, _NEUTRAL.get(p, "Li"))) + 15.0 for p in ("Mo", "Ma", "Me", "Ju", "Ve")}
    pts["As"] = 30 * sidx(signs["As"]) + 15.0 if "As" in signs else None
    return pts


def kuja_assessed(signs, s, time_known=True, bhava=None, day=None):
    """(KujaResult, has, cancelled) of m.kuja_assess for a chart given by sign names. With the time unknown, `day` is
    {graha: [sign names over the day]}, "one" (each graha in its given sign all day), or None (no unknownTime record)."""
    pts = _kuja_points(signs)
    if day == "one":
        day = {p: [SIGNS[int(pts[p] // 30)]] for p in _KUJA_GRAHAS}
    day_signs = None if day is None else {p: [sidx(x) for x in day[p]] for p in _KUJA_GRAHAS}
    return m.kuja_assess(pts, s, time_known, bhava, day_signs)


def kuja_chart(signs, s, time_known=True, bhava=None, day=None):
    return kuja_assessed(signs, s, time_known, bhava, day)[0]


def in_set_refs(k):
    """The references with Mars certainly in the set (inSet True), As, Mo, Ve order."""
    return [r for r in m.KUJA_REFERENCES if r in k["byReference"] and k["byReference"][r]["inSet"] is True]


def one_house(x):
    """The house of a byReference entry with one possible house (a known time)."""
    assert len(x["houses"]) == 1, x
    return x["houses"][0]


def known_time_shape(by_ref):
    """A fixture byReference written for one known time ({house, inSet[, cancelledBy]}) in the CM §4.5 shape: houses =
    [house]; cancelled = some rule cancels (one possibility) where cancelledBy is printed."""
    out = {}
    for r, e in by_ref.items():
        x = {"houses": [e["house"]]}
        x.update({k: v for k, v in e.items() if k != "house"})
        if "cancelledBy" in e:
            x["cancelled"] = len(e["cancelledBy"]) > 0
        out[r] = x
    return out


def _as_for_house(h, mars_sign):
    """The Lagna sign from which Mars (in mars_sign) is in house h."""
    return SIGNS[(sidx(mars_sign) - (h - 1)) % 12]


def _applies(k, rid):
    return {x["ruleId"]: x["applies"] for x in k["cancellations"]}[rid]


def _dosha_facts(d):
    ex = {x["ruleId"]: x["applies"] for x in d["exceptions"]}
    return d["present"], d["basis"], ex.get("KUJA-X-SAMYA"), ex.get("KUJA-X-NATAL-CANCELLED")


def test_kuja_vectors():
    c = Checker("E11 Kuja")
    for vid in ("E11-KUJA-SET-01", "E11-KUJA-SET-02", "E11-KUJA-SET-03"):
        v = vec(vid)
        k = kuja_chart({"As": "Ar", "Ma": "Ar"}, vec_settings(v))
        c.eq(vid, k["houses"], v["expected"]["houses"])
    v = vec("E11-KUJA-REF-01")
    sg = dict(v["input"]["signs"], Ju="Ar", Me="Ge")  # Jupiter and Mercury elsewhere: not in Cp, not aspecting it
    k = kuja_chart(sg, vec_settings(v))
    c.eq("KUJA-REF-01", k["byReference"], known_time_shape(v["expected"]["byReference"]))
    c.eq("KUJA-REF-01 references", (k["references"], k["unavailable"]), (["As", "Mo", "Ve"], []))
    c.eq("KUJA-REF-01 cancellations", [(x["ruleId"], x["applies"], x["references"]) for x in k["cancellations"]],
         [("KUJA-X-HOUSE-SIGN", True, ["Mo"]), ("KUJA-X-LEO-AQ", False, []), ("KUJA-X-OWN-EXALT", True, ["Mo", "Ve"]),
          ("KUJA-X-YUTI-JU-MO", False, []), ("KUJA-X-JU-ME", False, [])])
    v = vec("E11-KUJA-X-01")
    k = kuja_chart({"As": "Cp", "Ma": "Cn"}, vec_settings(v))
    e = v["expected"]
    c.eq("KUJA-X-01 house", {r: {kk: x[kk] for kk in ("houses", "inSet")} for r, x in k["byReference"].items()},
         known_time_shape(e["byReference"]))
    for rid in ("KUJA-X-HOUSE-SIGN", "KUJA-X-LEO-AQ", "KUJA-X-OWN-EXALT"):
        c.eq("KUJA-X-01 " + rid, _applies(k, rid), e[rid])
    v = vec("E11-KUJA-X-02")
    e = v["expected"]
    for ju in ("Cn", "Ta", "Pi"):  # the vector: any of these aspects Scorpio
        k = kuja_chart({"As": "Ta", "Ma": "Sc", "Ju": ju, "Me": "Ar"}, vec_settings(v))
        c.eq("KUJA-X-02 Ju %s house" % ju, {r: {kk: x[kk] for kk in ("houses", "inSet")} for r, x in k["byReference"].items()},
             known_time_shape(e["byReference"]))
        for rid in ("KUJA-X-OWN-EXALT", "KUJA-X-JU-ME", "KUJA-X-HOUSE-SIGN"):
            c.eq("KUJA-X-02 Ju %s %s" % (ju, rid), _applies(k, rid), e[rid])
    v = vec("E11-KUJA-X-03")
    s = vec_settings(v)
    e = v["expected"]
    got = {"house": [], "KUJA-X-HOUSE-SIGN": [], "KUJA-X-OWN-EXALT": [], "KUJA-X-PARIJATA": [], "KUJA-X-7PI-8AQ": []}
    for ch in v["input"]["charts"]:
        k = kuja_chart(ch, s)
        got["house"].append(one_house(k["byReference"]["As"]))
        for rid in list(got)[1:]:
            got[rid].append(_applies(k, rid))
    c.eq("KUJA-X-03", got, e)
    v = vec("E11-KUJA-X-04")
    s = vec_settings(v)
    got = []
    for h, ms in v["input"]["houseSign"]:
        k = kuja_chart({"As": _as_for_house(h, ms), "Ma": ms}, s)
        c.eq("KUJA-X-04 house %d %s in set" % (h, ms), (k["byReference"]["As"]["houses"], k["byReference"]["As"]["inSet"]),
             ([h], True))
        got.append("KUJA-X-HOUSE-SIGN" in k["byReference"]["As"]["cancelledBy"])
    c.eq("KUJA-X-04 houseSign", got, v["expected"]["KUJA-X-HOUSE-SIGN"])
    c.eq("KUJA-X-04 leoAq", ["KUJA-X-LEO-AQ" in kuja_chart({"As": ms, "Ma": ms}, s)["byReference"]["As"]["cancelledBy"]
                             for ms in v["input"]["leoAq"]], v["expected"]["KUJA-X-LEO-AQ"])
    v = vec("E11-KUJA-X-05")
    fill = [{"Mo": "Li"}, {"Ju": "Li"}, {}]
    c.eq("KUJA-X-05", ["KUJA-X-YUTI-JU-MO" in kuja_chart(dict(f, **cs, As=cs["Ma"]), vec_settings(v))["byReference"]["As"]
                       ["cancelledBy"] for cs, f in zip(v["input"]["cases"], fill)], v["expected"]["KUJA-X-YUTI-JU-MO"])
    v = vec("E11-KUJA-X-06")
    fill = [{"Ju": "Cn"}, {"Ju": "Cn"}, {"Me": "Cn"}, {"Me": "Cn"}, {}]
    c.eq("KUJA-X-06", ["KUJA-X-JU-ME" in kuja_chart(dict(f, **cs, As=cs["Ma"]), vec_settings(v))["byReference"]["As"]
                       ["cancelledBy"] for cs, f in zip(v["input"]["cases"], fill)], v["expected"]["KUJA-X-JU-ME"])
    v = vec("E11-KUJA-X-07")
    s = vec_settings(v)
    ks = [kuja_chart({"As": ms, "Ma": ms}, s) for ms in v["input"]["Ma"]]
    c.eq("KUJA-X-07 only CN-LE listed", [[x["ruleId"] for x in k["cancellations"]] for k in ks], [["KUJA-X-CN-LE"]] * 3)
    c.eq("KUJA-X-07", [_applies(k, "KUJA-X-CN-LE") for k in ks], v["expected"]["KUJA-X-CN-LE"])
    for vid, rid in (("E11-KUJA-X-08", "KUJA-X-PARIJATA"), ("E11-KUJA-X-09", "KUJA-X-7PI-8AQ")):
        v = vec(vid)
        s = vec_settings(v)
        got = []
        for h, ms in v["input"]["houseSign"]:
            k = kuja_chart({"As": _as_for_house(h, ms), "Ma": ms}, s)
            c.eq("%s house %d %s in set" % (vid, h, ms), k["byReference"]["As"]["inSet"], True)
            got.append(rid in k["byReference"]["As"]["cancelledBy"])
        c.eq(vid, got, v["expected"][rid])
    v = vec("E11-KUJA-SAMYA-01")
    s = m.settings()
    ab = kuja_assessed({"As": "Li", "Ma": "Ar", "Mo": "Pi", "Ve": "Aq"}, s)
    ag = kuja_assessed({"As": "Pi", "Ma": "Ar", "Mo": "Li", "Ve": "Cp"}, s)
    c.eq("SAMYA-01 in-set references", (in_set_refs(ab[0]), in_set_refs(ag[0])),
         (v["input"]["bride"]["inSetReferences"], v["input"]["groom"]["inSetReferences"]))
    d = m.kuja_dosha(ab, ag)
    e = v["expected"]["DOSHA-KUJA"]
    c.eq("SAMYA-01", (d["ruleId"], d["present"], d["basis"], {x["ruleId"]: x["applies"] for x in d["exceptions"]}
                      ["KUJA-X-SAMYA"]), ("DOSHA-KUJA", e["present"], e["basis"], e["KUJA-X-SAMYA"]))
    for vid in ("E11-KUJA-SAMYA-02", "E11-KUJA-SAMYA-03"):
        v = vec(vid)
        s = vec_settings(v)
        inp, e = v["input"], v["expected"]["DOSHA-KUJA"]
        c.eq("%s times" % vid, (inp["bride"]["timeKnown"], inp["groom"]["timeKnown"]), (False, True))
        # bride (time unknown, each graha in one sign all day): Mars Ge, Moon and Venus Ar (Mars 3rd from both); groom
        # per vector: -02 Mars Ar from Moon Ar (1st) and Venus Li (7th), Lagna Pi (2nd); -03 (chalit) Mars 3rd bhava
        # from Lagna, Moon and Venus (bhava 1)
        ab = kuja_assessed({"Ma": "Ge", "Mo": "Ar", "Ve": "Ar"}, s, time_known=False, day="one")
        if vid.endswith("02"):
            ag = kuja_assessed({"As": "Pi", "Ma": "Ar", "Mo": "Ar", "Ve": "Li", "Ju": "Ge", "Me": "Ge"}, s)
        else:
            ag = kuja_assessed({"As": "Ar", "Ma": "Ge", "Mo": "Ar", "Ve": "Ar", "Ju": "Ge", "Me": "Ge"}, s,
                               bhava={"Ma": 3, "Mo": 1, "Ve": 1})
        for role, a in (("bride", ab), ("groom", ag)):
            c.eq("%s %s references" % (vid, role), (in_set_refs(a[0]), a[0]["unavailable"]),
                 (inp[role]["inSetReferences"], inp[role]["unavailableReferences"]))
        for a, b, basis in ((ab, ag, e["basis"]), (ag, ab, _swap_basis(e["basis"]))):
            d = m.kuja_dosha(a, b)
            c.eq("%s %s" % (vid, basis), (d["present"], d["basis"],
                                          {x["ruleId"]: x["applies"] for x in d["exceptions"]}["KUJA-X-SAMYA"]),
                 (e["present"], basis, e["KUJA-X-SAMYA"]))
    v = vec("E11-KUJA-CHALIT-01")
    inp, e = v["input"], v["expected"]
    sg = {"As": "Ar", "Ma": SIGNS[inp["wholeSignHouseOfMars"] - 1]}
    bhava = {"Ma": inp["chalitBhavaOfMars"], "Mo": 3, "Ve": 5}
    for basis in ("wholeSign", "chalit"):
        k = kuja_chart(sg, m.settings({"matching.kuja.references": [inp["reference"]], "matching.kuja.houseBasis": basis}),
                       bhava=bhava)
        r = k["byReference"][inp["reference"]]
        c.eq("KUJA-CHALIT-01 " + basis, {"houses": r["houses"], "inSet": r["inSet"]}, known_time_shape({"x": e[basis]})["x"])
    c.done()


_SWE_GROOM = "groom (SWE, Lahiri; Lagna by swe.houses_ex)"


def _day_unknown_time(day, placeholder=15.0):
    """An unknownTime record (the fields compute_match reads) from a vector's SWE day: the Moon's signs and nakshatras,
    and each graha's arc from 15 degrees into its first sign of the day to 15 degrees into its last (signs in day
    order, consecutive). CM §5.2.1 also reads the Moon's arc (moonLon00h to moonLon24h) and the Sun's and Saturn's:
    from the day when it lists them, else the point arc at `placeholder` (the longitude the caller gives them)."""
    arcs = {}
    for p in ("Su", "Ma", "Ve", "Ju", "Me", "Sa"):
        if p not in day:
            arcs[p] = {"lo": placeholder, "hi": placeholder}
            continue
        first, last = sidx(day[p][0]), sidx(day[p][-1])
        lo = 30 * first + 15.0
        arcs[p] = {"lo": lo, "hi": lo + 30 * ((last - first) % 12)}
    arcs["Mo"] = {"lo": day["moonLon00h"], "hi": day["moonLon24h"]}
    return {"moonSigns": [{"value": sidx(x)} for x in day["Mo"]],
            "moonNakshatras": [{"value": m.NAKSHATRAS.index(n)} for n in day["nakshatras"]], "arcs": arcs}


def _check_partner(c, label, k, e):
    c.eq(label + " unavailable", k["unavailable"], e["unavailable"])
    c.eq(label + " byReference", k["byReference"], e["byReference"])
    if "cancellations" in e:
        c.eq(label + " cancellations", {x["ruleId"]: x["references"] for x in k["cancellations"]}, e["cancellations"])
        c.eq(label + " applies", [x["applies"] for x in k["cancellations"]],
             [len(x["references"]) > 0 for x in k["cancellations"]])


def test_kuja_day_vectors():
    """E11-KUJA-DAY-01 … 04 (CM §3.4, §4.3, §4.5, §5.2): Kuja over an unknown birth day."""
    c = Checker("E11 Kuja over the birth day")
    for vid in ("E11-KUJA-DAY-01", "E11-KUJA-DAY-02"):
        v = vec(vid)
        s = vec_settings(v)
        inp, e = v["input"], v["expected"]
        day = inp[[k for k in inp if k.startswith("bride day (SWE")][0]]
        gs = inp[_SWE_GROOM]
        # the bride at her working moment (only the Moon's longitude is read outside the Kuja, for the kootas)
        b_lons = {"Su": 15.0, "Sa": 15.0, "Mo": day["moonLon00h"]}
        b_lons.update({p: 30 * sidx(day[p][0]) + 15.0 for p in ("Ma", "Ve", "Ju", "Me")})
        bride = m.partner_chart(b_lons, None, None, False, _day_unknown_time(day), moon_speed=12.0)
        g_lons = {"Su": 15.0, "Sa": 15.0}
        g_lons.update({p: gs[p][1] for p in ("Mo", "Ma", "Ve", "Ju", "Me")})
        groom = m.partner_chart(g_lons, gs["As"][1], None, True, None, moon_speed=12.0)
        c.eq("%s groom signs" % vid, {p: SIGNS[int(g_lons[p] // 30)] for p in ("Mo", "Ma", "Ve", "Ju", "Me")},
             {p: gs[p][0] for p in ("Mo", "Ma", "Ve", "Ju", "Me")})
        r = m.compute_match(bride, groom, s)
        _check_partner(c, vid + " bride", r["kuja"]["bride"], e["bride"])
        _check_partner(c, vid + " groom", r["kuja"]["groom"], e["groom"])
        ed = e["DOSHA-KUJA"]
        c.eq(vid + " DOSHA-KUJA", _dosha_facts(r["doshas"][3]),
             (ed["present"], ed["basis"], ed["KUJA-X-SAMYA"], ed["KUJA-X-NATAL-CANCELLED"]))
        c.eq(vid + " bride MATCH_TIME_UNKNOWN", [w["message"] for w in r["warnings"]
                                                if w["code"] == "MATCH_TIME_UNKNOWN" and w["data"]["partner"] == "bride"],
             [e["bride"]["MATCH_TIME_UNKNOWN"]])
    for vid in ("E11-KUJA-DAY-03", "E11-KUJA-DAY-04"):
        v = vec(vid)
        inp, e = v["input"], v["expected"]
        c.eq("%s times" % vid, (inp["bride"]["timeKnown"], inp["groom"]["timeKnown"]), (False, True))
        runs = [(vec_settings(v), inp["bride"], e["bride"], e["DOSHA-KUJA"])]
        if "chalitVariant" in inp:
            runs.append((m.settings(dict(v["settings"], **inp["chalitVariant"]["settings"])), inp["chalitVariant"]["bride"],
                         e["chalitVariant"]["bride"], e["chalitVariant"]["DOSHA-KUJA"]))
        for s, bi, eb, ed in runs:
            label = "%s %s" % (vid, s["matching.kuja.houseBasis"])
            day = bi["daySigns"]
            ab = kuja_assessed({p: day[p][0] for p in _KUJA_GRAHAS}, s, time_known=False, day=day)
            g = inp["groom"]
            ag = kuja_assessed(g["signs"], s, bhava=g.get("chalitBhava"))
            _check_partner(c, label + " bride", ab[0], eb)
            want = (ed["present"], ed["basis"], ed["KUJA-X-SAMYA"], ed["KUJA-X-NATAL-CANCELLED"])
            c.eq(label + " DOSHA-KUJA", _dosha_facts(m.kuja_dosha(ab, ag)), want)
            c.eq(label + " swapped", _dosha_facts(m.kuja_dosha(ag, ab)), (want[0], _swap_basis(want[1])) + want[2:])
    c.done()


def test_near_boundary_vector():
    c = Checker("E11 near boundary")
    v = vec("E11-NEAR-01")
    e = v["expected"]
    tol = v["tolerance"]["arcmin"]
    for i, lon in enumerate(v["input"]["moonLon"]):
        lam, b, kind, arcmin = m.nearest_boundary(lon)
        c.eq("NEAR-01 %g fires" % lon, arcmin < 10, e["fires"][i])
        c.eq("NEAR-01 %g warning iff fires" % lon, m.near_boundary_warning("bride", lon, 12.0) is not None, e["fires"][i])
        c.eq("NEAR-01 %g boundary" % lon, (b, kind), (e["boundaryLon"][i], e["kind"][i]))
        c.close("NEAR-01 %g arcmin" % lon, arcmin, e["arcmin"][i], tol)
    # E11-NEAR-02 (CM §5.1: MATCH_NEAR_BOUNDARY is for a known birth time only): the bride's working-moment Moon is
    # within the orb, her birth time unknown; only MATCH_TIME_UNKNOWN is given (with the CM §5.2 text)
    v = vec("E11-NEAR-02")
    s, inp, e = vec_settings(v), v["input"], v["expected"]
    day = inp["bride day (SWE, Lahiri), 1990-01-02 00:00-24:00 IST"]
    lam, b, _kind, arcmin = m.nearest_boundary(day["moonLonNoon"])
    c.eq("NEAR-02 the noon Moon is inside the orb", (b, round(arcmin, 3) == day["noonArcminToBoundary"], arcmin < 10),
         (day["boundaryLon"], True, True))
    c.eq("NEAR-02 with a known time it would fire",
         m.near_boundary_warning("bride", day["moonLonNoon"], day["moonSpeedNoon"]) is not None, True)
    # grahas the warnings do not read are parked: Su, Sa at Ar 15; the groom's Lagna at Ar 15 (the groom's time is
    # known, so no Kuja sentence is written for him)
    b_lons = {"Su": 15.0, "Sa": 15.0, "Mo": day["moonLonNoon"]}
    b_lons.update({p: 30 * sidx(day[p][0]) + 15.0 for p in ("Ma", "Ve", "Ju", "Me")})
    bride = m.partner_chart(b_lons, None, None, False, _day_unknown_time(day), moon_speed=day["moonSpeedNoon"])
    g_lons = {p: 15.0 for p in m.SEVEN}
    g_lons["Mo"] = inp["groom (SWE, Lahiri)"]["Mo"]
    groom = m.partner_chart(g_lons, 15.0, None, True, None, moon_speed=13.0)
    r = m.compute_match(bride, groom, s)
    c.eq("NEAR-02 warnings", [[w["code"], w["data"]["partner"]] for w in r["warnings"]], e["warnings"])
    c.eq("NEAR-02 MATCH_TIME_UNKNOWN", (r["warnings"][0]["data"], r["warnings"][0]["message"]),
         (e["MATCH_TIME_UNKNOWN"]["data"], e["MATCH_TIME_UNKNOWN"]["message"]))
    w = m.compute_match(groom, bride, s)["warnings"]
    c.eq("NEAR-02 swapped", [[x["code"], x["data"]["partner"]] for x in w], e["swappedWarnings"])
    c.eq("NEAR-02 swapped message", w[0]["message"], e["MATCH_TIME_UNKNOWN"]["message"].replace("The bride's", "The groom's"))
    c.done()


def _koota_varies(r):
    return {k: r["kootas"][k]["varies"] for k in m.KOOTAS}


def test_varies_vector():
    """E11-VARIES-01 (CM §5.2.1, §4.5 holds): what the bride's unknown birth day changes, from the vector's SWE facts."""
    c = Checker("E11 what the birth day changes")
    v = vec("E11-VARIES-01")
    s, inp, e = vec_settings(v), v["input"], v["expected"]
    kuja_day = VEC["E11-KUJA-DAY-01"]["input"]["bride day (SWE, Lahiri), 1992-01-08 00:00-24:00 IST"]
    day = inp["bride day (SWE, Lahiri), 1992-01-08 00:00-24:00 IST"]
    c.eq("the same day as E11-KUJA-DAY-01", (day["moonLon00h"], day["moonLon24h"], v["input"]["bride"]),
         (kuja_day["moonLon00h"], kuja_day["moonLon24h"], VEC["E11-KUJA-DAY-01"]["input"]["bride"]))
    gs = VEC["E11-KUJA-DAY-01"]["input"][_SWE_GROOM]
    g_lons = {"Su": 15.0, "Sa": 15.0}
    g_lons.update({p: gs[p][1] for p in ("Mo", "Ma", "Ve", "Ju", "Me")})
    g = m.moon_profile(g_lons["Mo"])
    c.eq("groom profile", (SIGNS[g["sign"]], m.NAKSHATRAS[g["nakshatra"]], g["pada"], SIGNS[g["navamsaSign"]]),
         (inp["groom (SWE, Lahiri)"]["Mo"][0], inp["groom (SWE, Lahiri)"]["nakshatra"], inp["groom (SWE, Lahiri)"]["pada"],
          inp["groom (SWE, Lahiri)"]["navamsaSign"]))
    # the hand table: every Moon inside a row's arc has its profile and kuta points against the groom
    for row in e["cells"]:
        lords = row["navamsaLord"] if isinstance(row["navamsaLord"], list) else [row["navamsaLord"]]
        for j in range(8):
            lon = row["arc"][0] + (row["arc"][1] - row["arc"][0]) * (j + 0.5) / 8
            p = m.moon_profile(lon)
            sc = m.kootas(p, g, s)
            c.eq("%s %.4f profile" % (row["cell"], lon), (p["varna"], p["vashya"], p["yoni"], p["gana"], p["nadi"],
                                                         p["navamsaLord"] in lords),
                 (row["varna"], row["vashya"], row["yoni"], row["gana"], row["nadi"], True))
            c.eq("%s %.4f points" % (row["cell"], lon), ({k: sc[k]["points"] for k in m.KOOTAS},
                                                         sc["tara"]["basis"], sc["bhakoot"]["basis"], m.total_of(sc)),
                 (row["points"], row["taraBasis"], row["bhakootBasis"], row["total"]))
    # the bride: Su, Ma, Me in Sg, Ve in Sc, Ju in Le all day (Sa: never one of her navamsa lords, parked)
    record = _day_unknown_time(dict(kuja_day, Su=day["Su"]))
    b_lons = {"Su": 30 * sidx("Sg") + 15.0, "Sa": 15.0, "Mo": 298.0}  # the working (noon) Moon: Dhanishtha 2, Cp
    b_lons.update({p: 30 * sidx(kuja_day[p][0]) + 15.0 for p in ("Ma", "Ve", "Ju", "Me")})
    bride = m.partner_chart(b_lons, None, None, False, record, moon_speed=12.0)
    groom = m.partner_chart(g_lons, gs["As"][1], None, True, None, moon_speed=12.0)
    r = m.compute_match(bride, groom, s)
    c.eq("koota varies", _koota_varies(r), e["kootaVaries"])
    c.eq("totalVaries, meetsVaries", (r["totalVaries"], r["threshold"]["meetsVaries"]), (e["totalVaries"], e["meetsVaries"]))
    c.eq("dosha varies", {d["ruleId"]: d.get("varies") for d in r["doshas"]},
         dict(e["doshaVaries"], **{"DOSHA-KUJA": None}))
    gana = r["doshas"][2]
    c.eq("gana rows", (gana["present"], {x["ruleId"]: x["varies"] for x in gana["exceptions"]}),
         (True, e["ganaExceptionVaries"]))
    c.eq("Kuja rows carry no varies", ["varies" in x for x in r["doshas"][3]["exceptions"]], [False, False])
    c.eq("open", (r["profiles"]["bride"]["open"], "open" in r["profiles"]["groom"]), (e["brideOpen"], False))
    w = m.compute_match(groom, bride, s)
    c.eq("swapped koota varies", _koota_varies(w), e["swappedKootaVaries"])
    c.eq("Kuja holds", ({x["ruleId"]: x["holds"] for x in r["kuja"]["bride"]["cancellations"]},
                        {x["ruleId"]: x["holds"] for x in r["kuja"]["groom"]["cancellations"]}),
         (e["brideKujaHolds"], e["groomKujaHolds"]))
    c.done()


def test_determinacy_hand_cases():
    """CM §5.2.1 on hand-evaluated days: known times; the vashya half point; strength alone; no unknownTime record."""
    c = Checker("CM §5.2.1 hand cases")
    s = m.settings()
    parked = {p: 30 * sidx("Sc") + 15.0 for p in m.SEVEN}  # Sc: own or exaltation for Mars only

    def chart(moon, known=True, arc=None, signs=None):
        lons = dict(parked, Mo=moon)
        if known:
            return m.partner_chart(lons, 15.0, None, True, None, moon_speed=12.0)
        arcs = {p: {"lo": lons[p], "hi": lons[p]} for p in m.SEVEN}
        for p, (lo, hi) in (signs or {}).items():
            arcs[p] = {"lo": lo, "hi": hi}
        record = None if arc is None else {"moonSigns": [{"value": m.sign_of(moon)}],
                                           "moonNakshatras": [{"value": m.moon_profile(moon)["nakshatra"]}],
                                           "arcs": dict(arcs, Mo={"lo": arc[0], "hi": arc[1]})}
        return m.partner_chart(lons, None, None, False, record, moon_speed=12.0)
    r = m.compute_match(chart(287.0), chart(75.0), s)
    c.eq("known: nothing varies", (set(_koota_varies(r).values()), r["totalVaries"], r["threshold"]["meetsVaries"],
                                   [d.get("varies") for d in r["doshas"]], "open" in r["profiles"]["bride"]),
         ({False}, False, False, [False, False, False, None], False))
    # [281, 293): Cp, Shravana; vashya Chatushpada before 285, Jalachara after; groom 75 (Ge, Ardra 3, Manava)
    r = m.compute_match(chart(287.0, False, (281.0, 293.0)), chart(75.0), s)
    c.eq("vashya half", _koota_varies(r), {k: k == "vashya" for k in m.KOOTAS})
    c.eq("vashya half open", r["profiles"]["bride"]["open"],
         {k: k in ("pada", "navamsaSign", "navamsaLord", "vashya") for k in m._OPEN_KEYS})
    c.eq("vashya half bhakoot rows", {x["ruleId"]: x["varies"] for x in r["doshas"][1]["exceptions"]},
         {rid: rid == "BHAKOOT-X-AMSHESHA-MAITRI" for _v, rid, _src in m.BHAKOOT_EXCEPTIONS})
    # [285.5, 286.5): one cell, navamsa Taurus (Venus); groom 75 strong (Saturn in Aq); Venus Ar -> Ta during the day
    g = m.partner_chart(dict(parked, Mo=75.0, Sa=30 * sidx("Aq") + 15.0), 15.0, None, True, None, moon_speed=12.0)
    for ve, want in (((15.0, 45.0), True), ((45.0, 45.0), False)):
        r = m.compute_match(chart(286.0, False, (285.5, 286.5), {"Ve": ve}), g, s)
        c.eq("strength alone Ve %s" % (ve,), ({x["ruleId"]: x["varies"] for x in r["doshas"][1]["exceptions"]}
                                            ["BHAKOOT-X-AMSHESHA-BALA-MAITRI"], set(_koota_varies(r).values())),
             (want, {False}))
    # no unknownTime record: every cell
    r = m.compute_match(chart(10.0, False, None), chart(200.0), s)
    c.eq("no record", (set(r["profiles"]["bride"]["open"].values()), set(_koota_varies(r).values()),
                       r["threshold"]["meetsVaries"]), ({True}, {True}, True))
    c.eq("cells", (len(m.MOON_CELLS), m.moon_cells_of_arc(355.0, 362.0)), (110, [0, 108, 109]))
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# CM §9 invariants
# ---------------------------------------------------------------------------------------------------------------------

_SETTINGS_GRID = [m.settings({"matching.ashtakoota.varnaSame": vs, "matching.ashtakoota.taraDirection": td,
                              "matching.ashtakoota.ganaTable": gt})
                  for vs, td, gt in itertools.product(("full", "half"), ("both", "brideToGroom"),
                                                      ("pitambara", "daivajnaManohara", "transposed"))]


def _swap_basis(basis):
    a, b = basis.split("/")
    return b + "/" + a


def test_inv040_inv060():
    c = Checker("CM §9 INV-040 / INV-060 (all representative pairs)")
    fails = {}

    def check(label, ok):
        c.count += 1
        if not ok:
            fails[label] = fails.get(label, 0) + 1

    c.eq("maxima", [m.MAX[k] for k in m.KOOTAS], [1, 2, 3, 4, 5, 6, 7, 8])
    for s in _SETTINGS_GRID:
        td = s["matching.ashtakoota.taraDirection"]
        for (b, bs), (g, gs) in itertools.product(REP, REP):
            sc, ds = doshas_of(b, g, s, bs, gs)
            sw, dw = doshas_of(g, b, s, gs, bs)
            for k in m.KOOTAS:
                p = sc[k]["points"]
                check("%s in [0, max], multiple of 0.5" % k, 0 <= p <= m.MAX[k] and (p * 2) == int(p * 2))
            check("tara set", sc["tara"]["points"] in ((1.5, 3) if td == "both" else (0, 3)))
            for k in ("yoni", "grahaMaitri", "bhakoot", "nadi") + (("tara",) if td == "both" else ()):
                check("swap keeps %s" % k, sc[k]["points"] == sw[k]["points"])
            for rid in ds:
                check("swap keeps %s present" % rid, ds[rid][0] == dw[rid][0])
                check("swap mirrors %s basis" % rid, dw[rid][1] == _swap_basis(ds[rid][1]))
                check("swap keeps %s exceptions" % rid, ds[rid][2] == dw[rid][2])
                check("exceptions only when present", ds[rid][0] or ds[rid][2] == {})
            check("maitri symmetric", m.maitri(b["signLord"], g["signLord"])[0] == m.maitri(g["signLord"], b["signLord"])[0])
            total = m.total_of(sc)
            check("total = sum", total == sum(sc[k]["points"] for k in m.KOOTAS))
            check("meets <=> total >= 18", m.threshold(total)["meets"] == (total >= 18))
    for label, n in fails.items():
        c.failures.append("%s: %d failures" % (label, n))
    c.eq("INV-060 Su-Mo", m.maitri("Su", "Mo"), (5, "F/F"))
    c.eq("INV-060 Mo-Su", m.maitri("Mo", "Su"), (5, "F/F"))
    c.done()


def test_yoni_vashya_invariants():
    c = Checker("CM §9 Yoni / Vashya / Tara")
    enemies = {frozenset(p) for p in m.YONI_ENEMIES}
    for a, b in itertools.product(m.YONIS, m.YONIS):
        c.eq("yoni symmetric %s/%s" % (a, b), m.yoni_points(a, b), m.yoni_points(b, a))
        c.eq("yoni zero iff MC 6.26 enemies %s/%s" % (a, b), m.yoni_points(a, b) == 0, frozenset((a, b)) in enemies)
    c.eq("yoni diagonal 4", [m.yoni_points(y, y) for y in m.YONIS], [4] * 14)
    c.eq("seven enemy pairs", len(enemies), 7)
    c.eq("vashya(8, 14.999...)", m.vashya_class(8, 14.999999999999998), "Manava")
    c.eq("vashya(8, 15)", m.vashya_class(8, 15.0), "Chatushpada")
    c.eq("vashya(9, 15)", m.vashya_class(9, 15.0), "Jalachara")
    c.eq("vashya(9, 14.999...)", m.vashya_class(9, 14.999999999999998), "Chatushpada")
    c.eq("vashya asymmetric only Manava/Keeta",
         sorted((a, b) for a in m.VASHYA_CLASSES for b in m.VASHYA_CLASSES if m.vashya_points(a, b) != m.vashya_points(b, a)),
         [("Keeta", "Manava"), ("Manava", "Keeta")])
    # CM §2.3 proof: r_gb = 2 - r_bg (mod 9) for every nakshatra pair, so tara 0 is unreachable under 'both'
    for nb, ng in itertools.product(range(27), range(27)):
        r_bg, r_gb = m.tara_remainders(nb, ng)
        c.eq("tara r_gb %d/%d" % (nb, ng), r_gb, (2 - r_bg - 1) % 9 + 1)
    # CM §1 float note: profile fields from q; s from signIndex
    p = m.moon_profile(359.99999999999994)
    c.eq("profile at the top of Pisces", (p["sign"], p["nakshatra"], p["pada"], p["navamsaSign"]), (11, 26, 4, 11))
    p = m.moon_profile(360.0)
    c.eq("360 is Aries 0", (p["sign"], p["nakshatra"], p["pada"], p["navamsaSign"]), (0, 0, 1, 0))
    c.done()


def _day_signs_around(rng, sign, max_n):
    """1 … max_n consecutive signs containing `sign` (a graha that may cross sign boundaries during the day)."""
    n = rng.randint(1, max_n)
    start = sign - rng.randrange(n)
    return sorted({(start + i) % 12 for i in range(n)})


def test_kuja_invariants():
    c = Checker("CM §9 Kuja invariants (random charts, known and unknown time)")
    rng = random.Random(7)
    all_canc = [v for v, _r, _d in m.KUJA_CATALOG]
    counts = {"known": 0, "day": 0, "noDay": 0}
    for n in range(4000):
        over = {"matching.kuja.houseSet": rng.choice(list(m.HOUSE_SETS)),
                "matching.kuja.houseBasis": rng.choice(["wholeSign", "chalit"]),
                "matching.kuja.references": rng.sample(m.KUJA_REFERENCES, rng.randint(1, 3)),
                "matching.kuja.cancellations": rng.sample(all_canc, rng.randint(0, 8))}
        s = m.settings(over)
        tk = rng.random() < 0.6
        pts = {p: rng.uniform(0, 360) for p in ("Mo", "Ma", "Me", "Ju", "Ve")}
        pts["As"] = rng.uniform(0, 360) if tk else None
        bhava = {p: rng.randint(1, 12) for p in ("Mo", "Ma", "Ve")}
        no_day = not tk and n % 4 == 0
        day = None if tk or no_day else {p: _day_signs_around(rng, int(pts[p] // 30), 3 if p == "Mo" else 2)
                                         for p in ("Mo", "Ma", "Ve", "Ju", "Me")}
        counts["known" if tk else "noDay" if no_day else "day"] += 1
        k, has, canc = m.kuja_assess(pts, s, tk, bhava, day)
        enabled = [rid for v, rid, _d in m.KUJA_CATALOG if v in s["matching.kuja.cancellations"]]
        configured = [r for r in m.KUJA_REFERENCES if r in over["matching.kuja.references"]]
        c.eq("references in As, Mo, Ve order", k["references"], configured)
        c.eq("every configured reference has its byReference entry", list(k["byReference"]), configured)
        if tk:
            c.eq("known time: all available", k["unavailable"], [])
        elif no_day or s["matching.kuja.houseBasis"] == "chalit":
            c.eq("unknown time (no day signs, or chalit): all unavailable", k["unavailable"], configured)
        else:
            c.eq("unknown time: As unavailable", k["unavailable"], [r for r in configured if r == "As"])
        for r, x in k["byReference"].items():
            hs = x["houses"]
            n_in = len([h for h in hs if h in k["houses"]])
            ok = (hs == sorted(set(hs)) and len(hs) > 0 and all(1 <= h <= 12 for h in hs)
                  and (hs == list(range(1, 13)) if r in k["unavailable"] else True)
                  and (len(hs) == 1 if tk else True)
                  and x["inSet"] == (True if n_in == len(hs) else False if n_in == 0 else None)
                  and x["cancelledBy"] == [rid for rid in enabled if rid in x["cancelledBy"]]
                  and (x["inSet"] is not False or (x["cancelledBy"] == [] and x["cancelled"] is False))
                  and (x["cancelledBy"] == [] or x["cancelled"] is True)
                  and (not tk or x["cancelled"] == (len(x["cancelledBy"]) > 0)))
            c.eq("byReference %s invariants" % r, ok, True)
        c.eq("one cancellation per enabled rule, catalog order", [x["ruleId"] for x in k["cancellations"]], enabled)
        for x in k["cancellations"]:
            c.eq("applies <=> references", x["applies"], len(x["references"]) > 0)
            c.eq("references are those whose cancelledBy has it", x["references"],
                 [r for r in configured if x["ruleId"] in k["byReference"][r]["cancelledBy"]])
        ins = [k["byReference"][r]["inSet"] for r in configured]
        if True in ins:
            c.eq("has true when a reference is certainly in the set", has, True)
        c.eq("has false iff every reference is certainly out", has is False, all(x is False for x in ins))
        if tk:
            c.eq("known time: two-valued", (type(has), type(canc)), (bool, bool))
        if no_day:
            c.eq("no day signs: the CM §4.6 closed form", (has, canc, [(x["houses"], x["inSet"], x["cancelledBy"], x["cancelled"])
                                                                    for x in k["byReference"].values()]),
                 (None, None, [(list(range(1, 13)), None, [], None if enabled else False)] * len(configured)))
    c.eq("cases of each kind", all(v > 300 for v in counts.values()), True)
    c.done()


def test_kuja_closed_form_reasons():
    """CM §4.6: the closed form for a chart without unknownTime rests on (i) one placement no enabled rule covers
    (Mars in Taurus in the 4th, Jupiter, the Moon and Mercury in Gemini) and (ii) every rule holding for some in-set
    house and signs, under every house set. Checked here by search, rule by rule."""
    c = Checker("CM §4.6 closed form")
    ta, ge = sidx("Ta"), sidx("Ge")
    wit = {"Mo": ge, "Ju": ge, "Me": ge}
    for hs_name, houses in m.HOUSE_SETS.items():
        c.eq("%s contains 4, 7, 8, 12" % hs_name, all(h in houses for h in (4, 7, 8, 12)), True)
        c.eq("%s: Mars Ta in the 4th covered by no rule" % hs_name,
             [v for v, _r, _d in m.KUJA_CATALOG if m.kuja_predicate(v, 4, ta, wit)], [])
        for v, rid, _d in m.KUJA_CATALOG:
            found = any(m.kuja_predicate(v, h, ma, {"Mo": mo, "Ju": ju, "Me": me})
                        for h in houses for ma in range(12) for mo, ju, me in itertools.product(range(12), repeat=3))
            c.eq("%s: %s holds for some in-set house and signs" % (hs_name, rid), found, True)
    c.done()


def test_kuja_match_level():
    c = Checker("CM §3.4 match-level Kuja")
    s = m.settings()
    # bride: Mars 7th from the Lagna in Cancer (house-sign exemption); groom: no reference in the set
    ab = kuja_assessed({"As": "Cp", "Ma": "Cn", "Mo": "Ge", "Ve": "Ge", "Ju": "Ar", "Me": "Ar"}, s)
    ag = kuja_assessed({"As": "Ar", "Ma": "Ge", "Mo": "Ar", "Ve": "Ar", "Ju": "Ar", "Me": "Cn"}, s)
    c.eq("bride in set", in_set_refs(ab[0]), ["As"])
    c.eq("groom not in set", in_set_refs(ag[0]), [])
    c.eq("has / cancelled", (ab[1:], ag[1:]), ((True, True), (False, True)))
    d = m.kuja_dosha(ab, ag)
    c.eq("present, basis", (d["present"], d["basis"]), (True, "As/-"))
    c.eq("exceptions", [(x["ruleId"], x["source"], x["applies"]) for x in d["exceptions"]],
         [("KUJA-X-SAMYA", "B. V. Raman, Muhurtha (1948) p. 99", False),
          ("KUJA-X-NATAL-CANCELLED", "natal Kuja cancellations (compatibility §4.4)", True)])
    c.eq("absent", m.kuja_dosha(ag, ag), {"ruleId": "DOSHA-KUJA", "present": False, "basis": "-/-", "exceptions": []})
    # groom in set without a cancellation: natal-cancelled is false
    ag2 = kuja_assessed({"As": "Ge", "Ma": "Ge", "Mo": "Cp", "Ve": "Cp", "Ju": "Cn", "Me": "Cn"}, s)
    c.eq("groom in set uncancelled", (in_set_refs(ag2[0]), ag2[0]["byReference"]["As"]["cancelledBy"]), (["As"], []))
    d = m.kuja_dosha(ab, ag2)
    c.eq("both: samya, not all cancelled", [x["applies"] for x in d["exceptions"]], [True, False])
    c.done()


def test_kuja_match_three_valued():
    """CM §3.4 with unavailable references and the birth day (CM §4.3): has(P), cancelled(P), the basis parts, and
    every pair's present / sāmya / natal-cancelled against Kleene's tables written out here. Each partner is hand-
    evaluated from CM §4.1–§4.4 (default settings: lagneVyaye, whole sign, As/Mo/Ve, the five default rules)."""
    c = Checker("CM §3.4 three-valued Kuja")
    T, F, N = True, False, None
    s = m.settings()
    sc = m.settings({"matching.kuja.houseBasis": "chalit"})

    def day(mo, ma, ve, ju, me, settings=s):
        d = {"Mo": mo, "Ma": ma, "Ve": ve, "Ju": ju, "Me": me}
        return kuja_assessed({p: d[p][0] for p in _KUJA_GRAHAS}, settings, time_known=False, day=d)

    def no_day(signs):
        return kuja_assessed(signs, s, time_known=False)

    # (name, (KujaResult, has, cancelled), has, cancelled, part); Jupiter and Mercury neither join nor aspect Mars
    # unless the case says so
    parts = [
        ("absent", kuja_assessed({"As": "Ar", "Mo": "Ar", "Ve": "Ar", "Ma": "Ge", "Ju": "Vi", "Me": "Vi"}, s), F, T, "-"),
        ("As uncancelled", kuja_assessed({"As": "Ar", "Mo": "Ta", "Ve": "Ta", "Ma": "Cn", "Ju": "Ta", "Me": "Ta"}, s),
         T, F, "As"),
        ("As cancelled (Jupiter with Mars)",
         kuja_assessed({"As": "Ar", "Mo": "Ta", "Ve": "Ta", "Ma": "Cn", "Ju": "Cn", "Me": "Ta"}, s), T, T, "As"),
        ("Mo, Ve cancelled (Mars Le)",
         kuja_assessed({"As": "Ge", "Mo": "Le", "Ve": "Ta", "Ma": "Le", "Ju": "Vi", "Me": "Vi"}, s), T, T, "Mo,Ve"),
        ("Mo cancelled (Cn 7th), Ve not",
         kuja_assessed({"As": "Ta", "Mo": "Cp", "Ve": "Ar", "Ma": "Cn", "Ju": "Ta", "Me": "Ta"}, s), T, F, "Mo,Ve"),
        ("As n/a, none in set", day(["Ar"], ["Ge"], ["Ar"], ["Vi"], ["Vi"]), N, N, "As?"),
        ("As n/a, Mo cancelled by the sign", day(["Le"], ["Le"], ["Ge"], ["Vi"], ["Vi"]), T, T, "As?,Mo"),
        ("As n/a, Mo cancelled by the house", day(["Cp"], ["Cn"], ["Ta"], ["Ta"], ["Ta"]), T, N, "As?,Mo"),
        ("As n/a, Ve uncancelled", day(["Ta"], ["Cn"], ["Ar"], ["Ta"], ["Ta"]), T, F, "As?,Ve"),
        ("As n/a, Mo changes sign", day(["Pi", "Ar"], ["Ge"], ["Ar"], ["Vi"], ["Vi"]), N, N, "As?,Mo?"),
        ("correlated: Mo or Ve always in the set", day(["Ge"], ["Ge", "Cn"], ["Ar"], ["Vi"], ["Vi"]), T, N, "As?,Mo?,Ve?"),
        ("no day signs", no_day({"Mo": "Ar", "Ve": "Ar", "Ma": "Ge", "Ju": "Vi", "Me": "Vi"}), N, N, "As?,Mo?,Ve?"),
        ("no day signs, Mars Le at the working moment", no_day({"Mo": "Ar", "Ve": "Ar", "Ma": "Le", "Ju": "Vi", "Me": "Vi"}),
         N, N, "As?,Mo?,Ve?"),
        ("chalit, Mars Le all day", day(["Ar"], ["Le"], ["Ar"], ["Vi"], ["Vi"], sc), N, T, "As?,Mo?,Ve?"),
        ("chalit, Mars Cn all day", day(["Ar"], ["Cn"], ["Ar"], ["Vi"], ["Vi"], sc), N, N, "As?,Mo?,Ve?"),
    ]
    OR = {(T, T): T, (T, F): T, (T, N): T, (F, T): T, (F, F): F, (F, N): N, (N, T): T, (N, F): N, (N, N): N}
    AND = {(T, T): T, (T, F): F, (T, N): N, (F, T): F, (F, F): F, (F, N): F, (N, T): N, (N, F): F, (N, N): N}
    for name, a, has, canc, part in parts:
        c.eq("%s has/cancelled/part" % name, (a[1], a[2], m.kuja_part(a[0])), (has, canc, part))
    for nb, ab, hb, cb, pb in parts:
        for ng, ag, hg, cg, pg in parts:
            d = m.kuja_dosha(ab, ag)
            present = OR[(hb, hg)]
            want = {"ruleId": "DOSHA-KUJA", "present": present, "basis": pb + "/" + pg, "exceptions": []}
            if present is not F:
                applies = [AND[(hb, hg)], AND[(cb, cg)]]
                want["exceptions"] = [{"ruleId": rid, "source": src, "applies": a}
                                      for (rid, src), a in zip(m.KUJA_MATCH_EXCEPTIONS, applies)]
            c.eq("%s / %s" % (nb, ng), d, want)
    by = {name: a for name, a, _h, _c, _p in parts}
    # the review's cases: never "-/-" for partners not assessed; sāmya never asserted false for one
    d = m.kuja_dosha(by["As n/a, none in set"], by["Mo cancelled (Cn 7th), Ve not"])
    c.eq("As? / Mo,Ve", _dosha_facts(d), (T, "As?/Mo,Ve", N, F))
    d = m.kuja_dosha(by["no day signs"], by["no day signs"])
    c.eq("no day signs both", _dosha_facts(d), (N, "As?,Mo?,Ve?/As?,Mo?,Ve?", N, N))
    # round 2, issue 1: a sign-only cancellation decides natal-cancelled whatever the houses
    d = m.kuja_dosha(by["chalit, Mars Le all day"], by["chalit, Mars Le all day"])
    c.eq("chalit Mars Le both", _dosha_facts(d), (N, "As?,Mo?,Ve?/As?,Mo?,Ve?", N, T))
    # round 2, issue 2: the bride's Moon changes sign during the day; the groom has Kuja
    d = m.kuja_dosha(by["As n/a, Mo changes sign"], by["As uncancelled"])
    c.eq("Moon changes / As", _dosha_facts(d), (T, "As?,Mo?/As", N, F))
    # references ['As'] and both times unknown (every reference unavailable): Mars Ar (own sign; with the Moon) is
    # cancelled in any house, Mars Ge (Jupiter and Mercury in Vi) is not decided; Mars Le for both: natal-cancelled true
    sa = m.settings({"matching.kuja.references": ["As"]})
    ar = kuja_assessed({"Ma": "Ar", "Mo": "Ar", "Ve": "Ar", "Ju": "Vi", "Me": "Vi"}, sa, time_known=False, day="one")
    gem = kuja_assessed({"Ma": "Ge", "Mo": "Ar", "Ve": "Ar", "Ju": "Vi", "Me": "Vi"}, sa, time_known=False, day="one")
    le = kuja_assessed({"Ma": "Le", "Mo": "Ar", "Ve": "Ar", "Ju": "Vi", "Me": "Vi"}, sa, time_known=False, day="one")
    c.eq("['As'] unknown: unavailable, entry kept", (ar[0]["unavailable"], list(ar[0]["byReference"])), (["As"], ["As"]))
    c.eq("['As'] Ar / Ge", _dosha_facts(m.kuja_dosha(ar, gem)), (N, "As?/As?", N, N))
    c.eq("['As'] Le / Le", _dosha_facts(m.kuja_dosha(le, le)), (N, "As?/As?", N, T))
    c.done()


def test_unknown_time_and_warnings():
    c = Checker("CM §4.3 / §5 unknown time and warning order")
    s = m.settings()
    pts = {"As": None, "Mo": 100.0, "Ma": 10.0, "Me": 50.0, "Ju": 200.0, "Ve": 280.0}
    one = {"Mo": [3], "Ma": [0], "Me": [1], "Ju": [6], "Ve": [9]}
    k = m.natal_kuja(pts, s, time_known=False, day_signs=one)
    c.eq("wholeSign: As unavailable, every entry kept", (k["unavailable"], list(k["byReference"]),
                                                         k["byReference"]["As"]["houses"]), (["As"], ["As", "Mo", "Ve"], list(range(1, 13))))
    k = m.natal_kuja(pts, m.settings({"matching.kuja.houseBasis": "chalit"}), time_known=False, day_signs=one)
    c.eq("chalit: all unavailable", (k["unavailable"], [x["houses"] for x in k["byReference"].values()]),
         (["As", "Mo", "Ve"], [list(range(1, 13))] * 3))
    # Mars Ar (own sign, KUJA-X-OWN-EXALT; and aspected by Jupiter in Li, KUJA-X-JU-ME) is cancelled in any house:
    # shown on every unavailable reference
    c.eq("chalit, Mars Ar: cancelled whatever the house", [(x["cancelledBy"], x["cancelled"]) for x in k["byReference"].values()],
         [(["KUJA-X-OWN-EXALT", "KUJA-X-JU-ME"], True)] * 3)
    k = m.natal_kuja(pts, s, time_known=False)
    c.eq("no unknownTime: every reference unavailable", k["unavailable"], ["As", "Mo", "Ve"])
    lons = {p: 15.0 + 30 * i for i, p in enumerate(m.SEVEN)}  # Su Ar, Mo Ta, Ma Ge, Me Cn, Ju Le, Ve Vi, Sa Li

    def arcs(**signs):
        return {p: {"lo": 30 * x + 15.0, "hi": 30 * x + 15.5} for p, x in signs.items()}

    # CM §5.2.1 reads every graha's arc: the Moon's over the day (Li, Svati -> Vishakha at 200), the Sun's and Saturn's
    day_arcs = arcs(Su=0, Ma=2, Me=3, Ju=4, Ve=5, Sa=6)
    bride = m.partner_chart(dict(lons, Mo=199.95), None, None, False,
                            {"moonSigns": [{"value": 6}], "moonNakshatras": [{"value": 14}, {"value": 15}],
                             "arcs": dict(day_arcs, Mo={"lo": 194.0, "hi": 206.0})},
                            moon_speed=12.0)
    groom = m.partner_chart(dict(lons, Mo=255.05), None, None, False, None, moon_speed=12.0)
    r = m.compute_match(bride, groom, s)
    # CM §5.1 is for a known birth time only: both Moons are within 10' of a boundary (199.95: 3' before 200, a
    # nakshatra start; 255.05: 3' past the Sg vashya half point), yet neither unknown-time partner gets it
    c.eq("unknown times: no near-boundary warning", [(w["code"], w["data"]["partner"]) for w in r["warnings"]],
         [("MATCH_TIME_UNKNOWN", "bride"), ("MATCH_TIME_UNKNOWN", "groom")])
    c.eq("the same Moons fire on their own", [m.near_boundary_warning(p, x, 12.0) is not None
                                              for p, x in (("bride", 199.95), ("groom", 255.05))], [True, True])
    # the same partners with known birth times (Lagna Ar): CM §5.1 fires; order bride then groom, one warning each
    kn_b = m.partner_chart(dict(lons, Mo=199.95), 15.0, None, True, None, moon_speed=12.0)
    kn_g = m.partner_chart(dict(lons, Mo=255.05), 15.0, None, True, None, moon_speed=12.0)
    order = {}
    for tag, (b_, g_) in {"known/known": (kn_b, kn_g), "unknown/known": (bride, kn_g),
                          "known/unknown": (kn_b, groom)}.items():
        order[tag] = [(w["code"], w["data"]["partner"]) for w in m.compute_match(b_, g_, s)["warnings"]]
    c.eq("warning order (CM §5.2: bride's then groom's, at most one each)", order,
         {"known/known": [("MATCH_NEAR_BOUNDARY", "bride"), ("MATCH_NEAR_BOUNDARY", "groom")],
          "unknown/known": [("MATCH_TIME_UNKNOWN", "bride"), ("MATCH_NEAR_BOUNDARY", "groom")],
          "known/unknown": [("MATCH_NEAR_BOUNDARY", "bride"), ("MATCH_TIME_UNKNOWN", "groom")]})
    kk = m.compute_match(kn_b, kn_g, s)["warnings"]
    c.eq("near-boundary kinds", [kk[0]["data"]["kind"], kk[1]["data"]["kind"]], ["nakshatra", "vashyaHalf"])
    c.eq("time-unknown data", [r["warnings"][0]["data"], r["warnings"][1]["data"]],
         [{"partner": "bride", "moonSigns": 1, "moonNakshatras": 2}, {"partner": "groom", "moonSigns": None,
                                                                       "moonNakshatras": None}])
    c.eq("time-unknown source/severity", {(w["source"], w["severity"]) for w in r["warnings"]},
         {("compatibility §5.2", "warning")})
    c.eq("spec §5.2 message", r["warnings"][0]["message"],
         "The bride's birth time is unknown; the Moon passes through 2 nakṣatras during that day, so the kūṭa scores "
         "may differ. Kuja doṣa from the Lagna is not assessed.")
    c.eq("spec §5.2 message, counts unknown", r["warnings"][1]["message"],
         "The groom's birth time is unknown; the kūṭas use the Moon at the time taken as a working assumption for that "
         "day, so the kūṭa scores may differ. Kuja doṣa is not assessed: the planets' signs during that day are not "
         "known.")
    # CM §5.2 Kuja sentence, the chalit row (strings pass, 2026-12-08): "calita", the IAST of चलित, not the Hindi ASCII
    # "chalit" (the setting id stays chalit)
    c.eq("spec §5.2 Kuja sentence, chalit row", m._kuja_sentence({"houseBasis": "chalit"}, 1),
         "Kuja do\u1e63a is not assessed: the bh\u0101va calita needs the birth time.")
    # §3.4 on these partners (hand count): Mars Ge; bride Moon Li all day (Mars 9th), Venus Vi (10th): nothing in the
    # set, the Lagna not assessed; Mars in Ge is cancelled in no in-set house (Ju Le aspects Sg, Aq, Ar; Me Cn aspects
    # Cp) -> has = null, cancelled = null. Groom without unknownTime: every reference unavailable -> null, null.
    kb, kg = r["kuja"]["bride"], r["kuja"]["groom"]
    c.eq("unavailable / in set", (kb["unavailable"], in_set_refs(kb), kg["unavailable"], in_set_refs(kg)),
         (["As"], [], ["As", "Mo", "Ve"], []))
    c.eq("DOSHA-KUJA: undetermined", r["doshas"][3],
         {"ruleId": "DOSHA-KUJA", "present": None, "basis": "As?/As?,Mo?,Ve?",
          "exceptions": [{"ruleId": "KUJA-X-SAMYA", "source": "B. V. Raman, Muhurtha (1948) p. 99", "applies": None},
                         {"ruleId": "KUJA-X-NATAL-CANCELLED", "source": "natal Kuja cancellations (compatibility §4.4)",
                          "applies": None}]})
    # the groom with an unknownTime record, the Moon in Sg all day: Mars Ge 7th from it, in the set, uncancelled
    groom2 = m.partner_chart(dict(lons, Mo=255.05), None, None, False,
                             {"moonSigns": [{"value": 8}], "moonNakshatras": [{"value": 19}],
                              "arcs": dict(day_arcs, Mo={"lo": 254.0, "hi": 266.0})},
                             moon_speed=12.0)
    r2 = m.compute_match(bride, groom2, s)
    c.eq("groom Moon Sg: in set", (in_set_refs(r2["kuja"]["groom"]), r2["kuja"]["groom"]["byReference"]["Mo"]["cancelledBy"]),
         (["Mo"], []))
    c.eq("DOSHA-KUJA: present, sāmya undetermined, natal-cancelled false", _dosha_facts(r2["doshas"][3]),
         (True, "As?/As?,Mo", None, False))
    # totalVaries (CM §5.2.1, Wave 2A close) beside the total; the unknown-time bride's profile ends with open
    c.eq("result keys", list(r), ["profiles", "kootas", "total", "totalVaries", "max", "partial", "threshold", "doshas",
                                  "kuja", "warnings"])
    c.eq("dosha order", [d["ruleId"] for d in r["doshas"]], ["DOSHA-NADI", "DOSHA-BHAKOOT", "DOSHA-GANA", "DOSHA-KUJA"])
    c.eq("koota order", list(r["kootas"]), m.KOOTAS)
    c.eq("profile keys", list(r["profiles"]["bride"]), ["lon", "sign", "nakshatra", "pada", "navamsaSign", "signLord",
                                                        "navamsaLord", "varna", "vashya", "yoni", "gana", "nadi",
                                                        "open"])
    c.done()


def test_near_boundary_orb():
    """CM §5.1 / §9: fires at 9.99' on both sides of every boundary kind; the bound is strict. "Exactly 10'" is not
    representable: at fl(b ± 10/60) the computed distance is below 10' for many boundaries (it then fires, on both
    implementations alike), so strictness is checked at the first longitude whose computed distance is >= 10'."""
    c = Checker("CM §5.1 orb")
    kinds = set()
    for b, kind in m.BOUNDARIES:
        kinds.add(kind)
        for sgn in (1, -1):
            lam, bs, k, arcmin = m.nearest_boundary(b + sgn * 9.99 / 60)
            c.eq("9.99' %+d of %g (%s) fires" % (sgn, b, kind), (arcmin < 10, bs, k), (True, b, kind))
            x = astro.norm(b + sgn * 10 / 60)  # step in [0, 360), where the floats are the ones the rule sees
            while m.nearest_boundary(x)[3] < 10:
                x = math.nextafter(x, x + sgn)
            c.eq("strict: first float at >= 10' of %g does not fire" % b, m.near_boundary_warning("groom", x, 12.0), None)
            y = math.nextafter(x, x - sgn)
            c.eq("its neighbour inside fires (%g)" % b, m.near_boundary_warning("groom", y, 12.0) is not None, True)
    c.eq("kinds", kinds, {"sign", "nakshatra", "sign+nakshatra", "vashyaHalf"})
    c.eq("boundary count", len(m.BOUNDARIES), 12 + 27 - 3 + 2)
    lam, b, kind, arcmin = m.nearest_boundary(-0.05)
    c.eq("wrap below 0", (b, kind, round(arcmin, 9)), (0.0, "sign+nakshatra", 3.0))
    c.done()


def test_settings_validation():
    c = Checker("CM §0.4 settings validation")
    s = m.settings({"matching.kuja.references": ["Ve", "As"],
                    "matching.kuja.cancellations": ["pisAqMc", "houseSign"]})
    c.eq("set semantics: order ignored, catalog order out", (s["matching.kuja.references"],
                                                              s["matching.kuja.cancellations"]),
         (["As", "Ve"], ["houseSign", "pisAqMc"]))
    # CM §0.4: a duplicate entry is invalid input (the settings schema rejects it; so does the oracle)
    for over in ({"matching.kuja.references": ["Ve", "As", "Ve"]},
                 {"matching.kuja.cancellations": ["pisAqMc", "houseSign", "houseSign"]},
                 {"matching.doshas.nadiExceptions": ["padaBheda", "padaBheda"]},
                 {"matching.doshas.bhakootExceptions": ["taraShuddhi", "ekadhipatya", "taraShuddhi"]},
                 {"matching.doshas.ganaExceptions": ["garga", "garga"]},
                 {"matching.kuja.references": []}, {"matching.kuja.houseSet": "south"},
                 {"matching.kuja.cancellations": ["nope"]}, {"matching.doshas.nadiExceptions": "padaBheda"},
                 {"core.houses.chalitSystem": "koch"}):
        try:
            m.settings(over)
            c.eq("rejects %r" % over, False, True)
        except ValueError:
            c.eq("rejects %r" % over, True, True)
    try:
        m.settings({"matching.kuja.region": "north"})
        c.eq("unknown key rejected", False, True)
    except KeyError:
        c.eq("unknown key rejected", True, True)
    c.eq("chalit system default", m.chalit_system(m.settings()), "sripati")
    c.eq("chalit follows bhavaSystem", m.chalit_system(m.settings({"core.houses.bhavaSystem": "porphyry"})), "porphyry")
    c.eq("chalitSystem overrides", m.chalit_system(m.settings({"core.houses.chalitSystem": "placidus"})), "placidus")
    c.eq("VARIANTS = every implemented leaf", m.VARIANTS["matching-ext"], sorted(m.DEFAULTS))
    for p in m.PAIR_PATCHES + m.SWEEP_PATCHES:
        c.eq("patch leaves declared %r" % p, [x for x in dump_settings.leaf_paths(p) if x not in m.VARIANTS["matching-ext"]], [])
    c.done()


def test_chalit_bhavas():
    c = Checker("astro-core §5.3 chalit (CM §4.2)")
    rng = random.Random(11)
    astro.init()
    for i in range(300):
        jd = rng.uniform(2415020.5, 2488434.5)
        lat, lon = rng.uniform(-60, 66), rng.uniform(-180, 180)
        asc, mc = astro.lagna(jd, lat, lon), astro.mc(jd, lat, lon)
        mine = m.sripati_sandhis(asc, mc)
        se, _ = swe.houses_ex(jd, lat, lon, b"S", swe.FLG_SIDEREAL)
        worst = max(compare.circular_diff(mine[k], se[k - 1]) for k in range(1, 13))
        c.eq("sripati sandhis = SE 'S' (case %d)" % i, worst <= 1e-9, True)
        madhya = m.sripati_madhyas(asc, mc)
        c.eq("bhava 1 madhya is the Lagna", m.bhava_of(asc, mine), 1)
        c.eq("madhya k is in bhava k", [m.bhava_of(madhya[k], mine) for k in range(1, 13)], list(range(1, 13)))
        for system in m.BHAVA_SYSTEMS:
            starts = m.bhava_starts(system, jd, lat, lon, asc)
            c.eq("%s: start k is in bhava k" % system, [m.bhava_of(starts[k], starts) for k in range(1, 13)],
                 list(range(1, 13)))
        eq = m.bhava_starts("equalMadhya", jd, lat, lon, asc)
        c.eq("equalMadhya: Lagna+14 / +16 in bhavas 1 / 2", (m.bhava_of(astro.norm(asc + 14), eq),
                                                             m.bhava_of(astro.norm(asc + 16), eq)), (1, 2))
    c.done()


def test_match_reads_chart_facts():
    """CM §6, §9: compute_match assesses the partner chart's own facts (here its Sripati bhavas); only the matching
    settings come from s. Case 1960-01-20 16:00 CET (15:00 UT) Oslo 59.91 N 10.75 E. A throwaway pyswisseph script
    (julday, calc_ut, houses 'S' and 'P'; no repository code) gives Mo in Sripati bhava 5, Ve and Ma in 6, and in
    Placidus Mo 4, Ve 5, Ma 6. Hand-derived (CM §4.2 chalit, the Lagna in bhava 1, lagneVyaye): Sripati As 6, Mo 2,
    Ve 1 (in the set); Placidus As 6, Mo 3, Ve 2."""
    c = Checker("CM §6 the match reads the chart's facts")
    astro.init()
    jd, lat, lon = swe.julday(1960, 1, 20, 15.0), 59.91, 10.75
    lons = {p: astro.body(jd, p)["lon"] for p in m.SEVEN}
    asc = astro.lagna(jd, lat, lon)
    bhavas = {}
    for system in ("sripati", "placidus"):
        starts = m.bhava_starts(system, jd, lat, lon, asc)
        bhavas[system] = {p: m.bhava_of(lons[p], starts) for p in ("Mo", "Ma", "Ve")}
    c.eq("Sripati bhavas (pyswisseph)", bhavas["sripati"], {"Mo": 5, "Ma": 6, "Ve": 6})
    c.eq("Placidus bhavas (pyswisseph)", bhavas["placidus"], {"Mo": 4, "Ma": 6, "Ve": 5})
    chart = m.partner_chart(lons, asc, bhavas["sripati"], moon_speed=astro.body(jd, "Mo")["speed"])
    # the match settings name another chalit system; the chart's bhavas are still the ones assessed
    s = m.settings({"matching.kuja.houseBasis": "chalit", "core.houses.chalitSystem": "placidus"})
    r = m.compute_match(chart, chart, s)
    for who in ("bride", "groom"):
        by_ref = r["kuja"][who]["byReference"]
        c.eq("%s houses" % who, {ref: by_ref[ref]["houses"] for ref in ("As", "Mo", "Ve")},
             {"As": [6], "Mo": [2], "Ve": [1]})
        c.eq("%s inSet" % who, {ref: by_ref[ref]["inSet"] for ref in ("As", "Mo", "Ve")},
             {"As": False, "Mo": False, "Ve": True})
    kuja = [d for d in r["doshas"] if d["ruleId"] == "DOSHA-KUJA"][0]
    c.eq("DOSHA-KUJA basis", kuja["basis"], "Ve/Ve")
    c.eq("the Moon profile is the chart's Moon", r["profiles"]["bride"]["lon"], lons["Mo"])
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# CM §8 dump section and pair file
# ---------------------------------------------------------------------------------------------------------------------

def _pairs_doc():
    with open(PAIRS_PATH, encoding="utf-8") as f:
        return json.load(f)


def test_matching_ext_dump():
    c = Checker("CM §8.1 matching-ext")
    case = dict(_pairs_doc()["pairs"][0]["bride"])
    externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    out = dump.dump_case(case, externals, dump.core_variants())
    sec = out["matching-ext"]
    c.eq("computed", sec is not None, True)
    c.eq("keys", list(sec), ["kuja", "moon"])
    c.eq("moon.lon = bodies.Mo.lon", sec["moon"]["lon"], out["bodies"]["Mo"]["lon"])
    c.eq("moon profile", sec["moon"], m.moon_profile(out["bodies"]["Mo"]["lon"]))
    c.eq("kuja keys", list(sec["kuja"]), ["houseSet", "houseBasis", "houses", "references", "unavailable", "byReference",
                                          "cancellations"])
    lag, ma = out["bodies"]["As"]["lon"], out["bodies"]["Ma"]["lon"]
    c.eq("As houses = [whole-sign house of Mars]", sec["kuja"]["byReference"]["As"]["houses"], [astro.house_of(ma, lag)])
    c.eq("default tolerance 1e-9 (CM §8.1)", compare.tolerance(["matching-ext", "moon", "lon"]), (1e-9, False))
    patched = dump.dump_case(dict(case, dump_settings={"calc": {"matching": {"kuja": {"houseSet": "union",
                                                                                         "houseBasis": "chalit"}}}}),
                             externals, dump.core_variants())
    c.eq("patched houses", patched["matching-ext"]["kuja"]["houses"], [1, 2, 4, 7, 8, 12])
    c.eq("patched basis", patched["matching-ext"]["kuja"]["houseBasis"], "chalit")
    nulled = dump.dump_case(dict(case, dump_settings={"calc": {"core": {"ayanamsa": {"mode": "RAMAN"}}}}),
                            externals, dump.core_variants())
    c.eq("undeclared leaf nulls the section", nulled["matching-ext"], None)
    c.done()


def _calc_leaf(calc, path):
    node = calc
    for part in path.split("."):
        if not isinstance(node, dict) or part not in node:
            return None
        node = node[part]
    return node


def test_match_pairs_file():
    c = Checker("CM §8.2 match-pairs.json")
    doc = _pairs_doc()
    c.eq("schemaVersion", doc["schemaVersion"], 1)
    c.eq("seed is an int", isinstance(doc["seed"], int), True)
    pairs = doc["pairs"]
    c.eq("224 pairs", len(pairs), 224)
    c.eq("ids", [p["id"] for p in pairs], ["MP-%03d" % (i + 1) for i in range(224)])
    case_keys = ("id", "jd_ut", "lat", "lon", "alt", "tz_offset_hours", "delta_t")
    c.eq("gen_cases case shape (+ timeKnown false)", {tuple(p[r]) for p in pairs for r in ("bride", "groom")},
         {case_keys, case_keys + ("timeKnown",)})
    c.eq("timeKnown is only ever false", {p[r]["timeKnown"] for p in pairs for r in ("bride", "groom") if "timeKnown" in p[r]},
         {False})
    known, unknown = pairs[:200], pairs[200:]
    for bad in (True, None, 0, "false"):
        try:
            m.case_time_known({"id": "X", "timeKnown": bad})
            c.eq("timeKnown %r rejected" % (bad,), "accepted", "ValueError")
        except ValueError:
            c.eq("timeKnown %r rejected" % (bad,), True, True)
    c.eq("MP-001 … MP-200: every birth time known", [p["id"] for p in known if not all(
        m.case_time_known(p[r]) for r in ("bride", "groom"))], [])
    c.eq("MP-201 … MP-224: an unknown birth time in each", [p["id"] for p in unknown if all(
        m.case_time_known(p[r]) for r in ("bride", "groom"))], [])
    c.eq("no pair with itself", [p["id"] for p in pairs if p["bride"]["id"] == p["groom"]["id"]], [])
    c.eq(">= 100 default pairs among MP-001 … MP-200", sum(p["calc"] == {} for p in known) >= 100, True)
    # CM §8.2 unknown-time coverage. The named days: E11-KUJA-DAY-01/-02, 12:00 IST = 06:30 UT; JD 1992-01-08 0h UT =
    # 2451544.5 (2000-01-01 0h) - 2915 days (359 to 1993-01-01, then 7·365 + 1 to 2000-01-01).
    named = {p[r]["id"]: p[r] for p in unknown for r in ("bride", "groom") if p[r]["id"].startswith("D1992-")}
    c.eq("named days present", sorted(named), ["D1992-01-01-Delhi", "D1992-01-08-Delhi"])
    for nid, jd0 in (("D1992-01-08-Delhi", 2448629.5), ("D1992-01-01-Delhi", 2448622.5)):
        n = named[nid]
        c.eq("%s unknown time" % nid, n.get("timeKnown"), False)
        c.eq("%s place" % nid, (n["lat"], n["lon"], n["tz_offset_hours"]), (28.61, 77.21, 5.5))
        c.close("%s 12:00 IST" % nid, n["jd_ut"], jd0 + 6.5 / 24, 1e-9)
    c.eq("both unknown in >= 5 pairs", sum(not m.case_time_known(p["bride"]) and not m.case_time_known(p["groom"])
                                          for p in unknown) >= 5, True)
    day = {}
    for p in unknown:
        for r in ("bride", "groom"):
            cs = p[r]
            if m.case_time_known(cs) or cs["id"].startswith("D1992-"):
                continue
            swe.set_delta_t_userdef(cs["delta_t"])
            try:
                with dump_settings.case_scope(cs):
                    rec = m.unknown_day_of_case(cs)[1]
            finally:
                swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
                astro.init()
            mars = m.signs_of_arc(rec["arcs"]["Ma"]["lo"], rec["arcs"]["Ma"]["hi"])
            for cls, ok in (("moonChange", len(rec["moonSigns"]) > 1), ("marsChange", len(mars) > 1),
                            ("marsLeAq", set(mars) <= {4, 10})):
                day[cls] = day.get(cls, 0) + ok
    for cls, quota in (("moonChange", 6), ("marsChange", 2), ("marsLeAq", 3)):
        c.eq("unknown-time partners %s >= %d" % (cls, quota), day.get(cls, 0) >= quota, True)
    kuja_calc = [(p["calc"].get("matching") or {}).get("kuja") or {} for p in unknown]
    for label, ok in (("houseBasis chalit", lambda k: k.get("houseBasis") == "chalit"),
                      ("references ['As']", lambda k: k.get("references") == ["As"]),
                      ("references ['Mo','Ve']", lambda k: k.get("references") == ["Mo", "Ve"])):
        c.eq("unknown-time pairs under %s >= 3" % label, sum(map(ok, kuja_calc)) >= 3, True)
    v = variants.load_variant(PAIRS_PATH)  # the same file is a run.py variant file
    c.eq("variant sections", v["sections"], ["matching-ext"])
    # every non-default value of every CM §0.4 key in >= 5 pairs (array keys: each element switched off / on, and [])
    counts = {}
    for p in pairs:
        s = m.settings({k: val for k in m.DEFAULTS if (val := _calc_leaf(p["calc"], k)) is not None})
        for k, d in m.DEFAULTS.items():
            if not k.startswith("matching."):
                continue
            if k in m._ENUMS:
                if s[k] != d:
                    counts[(k, s[k])] = counts.get((k, s[k]), 0) + 1
            else:
                if _calc_leaf(p["calc"], k) is not None and s[k] != d:
                    counts[(k, tuple(s[k]))] = counts.get((k, tuple(s[k])), 0) + 1
                for x in m._ENUM_ARRAYS[k][0]:
                    if (x in s[k]) != (x in d):
                        counts[(k, ("on" if x in s[k] else "off", x))] = counts.get((k, ("on" if x in s[k] else "off", x)), 0) + 1
    for k, allowed in m._ENUMS.items():
        if k.startswith("matching."):
            for x in allowed:
                if x != m.DEFAULTS[k]:
                    c.eq("%s=%s in >= 5 pairs" % (k, x), counts.get((k, x), 0) >= 5, True)
    for k, (allowed, min_len) in m._ENUM_ARRAYS.items():
        for x in allowed:
            flip = ("off", x) if x in m.DEFAULTS[k] else ("on", x)
            c.eq("%s %s %s in >= 5 pairs" % (k, flip[0], x), counts.get((k, flip), 0) >= 5, True)
        if min_len == 0:
            c.eq("%s=[] in >= 5 pairs" % k, counts.get((k, ()), 0) >= 5, True)
    c.eq("references ['As'] in >= 5 pairs", counts.get(("matching.kuja.references", ("As",)), 0) >= 5, True)
    for x in ("cancerLeo", "parijata", "pisAqMc"):
        c.eq("default-off %s on in >= 5 pairs" % x, counts.get(("matching.kuja.cancellations", ("on", x)), 0) >= 5, True)
    # property coverage (CM §8.2), on the oracle's default-settings profiles
    results = m.run_pairs(doc)
    c.eq("every pair computes", [r["id"] for r in results if "error" in r], [])
    res = {r["id"]: r["match"] for r in results if "match" in r}
    prop = {}
    for p in pairs:
        b, g = res[p["id"]]["profiles"]["bride"], res[p["id"]]["profiles"]["groom"]
        for name, _q in m.PAIR_PROPERTIES:
            prop[name] = prop.get(name, 0) + m.pair_property(name, b, g)
        for name, _q in m.MOON_PROPERTIES:
            prop[name] = prop.get(name, 0) + m.moon_property(name, b) + m.moon_property(name, g)
    for name, quota in m.PAIR_PROPERTIES + m.MOON_PROPERTIES:
        c.eq("%s: %d >= %d" % (name, prop[name], quota), prop[name] >= quota, True)
    applied = set()
    for r in res.values():
        for d in r["doshas"]:
            applied |= {e["ruleId"] for e in d["exceptions"] if e["applies"]}
        for role in ("bride", "groom"):
            applied |= {x["ruleId"] for x in r["kuja"][role]["cancellations"] if x["applies"]}
    every = ({rid for _v, rid, _s in m.NADI_EXCEPTIONS + m.BHAKOOT_EXCEPTIONS + m.GANA_EXCEPTIONS}
             | {rid for rid, _s in m.KUJA_MATCH_EXCEPTIONS} | {rid for _v, rid, _d in m.KUJA_CATALOG})
    c.eq("every exception / cancellation applies somewhere", sorted(every - applied), [])
    c.eq("chalit pairs present", sum(r["kuja"]["bride"]["houseBasis"] == "chalit" for r in res.values()) >= 5, True)
    # INV-040 on the real pairs: swapping the partners (known and unknown birth times)
    for p in pairs[:60] + unknown:
        a = res[p["id"]]
        sw = m.match_ext(dict(p, bride=p["groom"], groom=p["bride"]))
        same = ["yoni", "grahaMaitri", "bhakoot", "nadi"]
        if a["kootas"]["tara"]["ruleId"] == "KOOTA-TARA-BOTH":
            same.append("tara")
        c.eq("%s swap kootas" % p["id"], [sw["kootas"][k]["points"] for k in same], [a["kootas"][k]["points"] for k in same])
        c.eq("%s swap doshas" % p["id"],
             [(d["present"], _swap_basis(d["basis"]), [x["applies"] for x in d["exceptions"]]) for d in sw["doshas"]],
             [(d["present"], d["basis"], [x["applies"] for x in d["exceptions"]]) for d in a["doshas"]])
        c.eq("%s swap kuja" % p["id"], (sw["kuja"]["bride"], sw["kuja"]["groom"]), (a["kuja"]["groom"], a["kuja"]["bride"]))
    c.done()


def test_pair_compare_and_cli():
    c = Checker("CM §8.2 runner comparison")
    doc = _pairs_doc()
    sub = {"pairs": doc["pairs"][:3]}
    a = m.run_pairs(sub)
    b = copy.deepcopy(a)
    c.eq("identical", m.compare_pair_results(a, b).total, 0)
    for w in b[0]["match"]["warnings"] + b[1]["match"]["warnings"]:
        w["message"] = "other text"
    b[2]["match"]["warnings"] = [dict(w, message="x") for w in b[2]["match"]["warnings"]]
    c.eq("message not compared", m.compare_pair_results(a, b).total, 0)
    b[0]["match"]["profiles"]["bride"]["lon"] += 5e-10
    c.eq("lon within 1e-9", m.compare_pair_results(a, b).total, 0)
    b[0]["match"]["profiles"]["bride"]["lon"] += 2e-9
    c.eq("lon beyond 1e-9", m.compare_pair_results(a, b).total, 1)
    b = copy.deepcopy(a)
    b[1]["match"]["kootas"]["gana"]["points"] += 1
    b[1]["match"]["doshas"][0]["basis"] = "Adi/Antya" if b[1]["match"]["doshas"][0]["basis"] != "Adi/Antya" else "x"
    c.eq("points and basis differences", m.compare_pair_results(a, b).total, 2)
    bad = m.run_pairs({"pairs": [dict(doc["pairs"][0], calc={"core": {"ayanamsa": {"mode": "RAMAN"}}})]})
    c.eq("undeclared leaf is a pair error", "UnsupportedVariant" in bad[0].get("error", ""), True)
    c.done()


def test_gate_leg():
    """CM §8.3: the gate leg's pairs (the expected lists are written out from the rule), the refusal of a leg whose
    pair ids repeat, the match sidecar name, the empty leg of oracle/dump.py, and oracle/compare.py's verdict on the
    two sidecars (a repeated id in a sidecar; an empty leg under --require-match-pairs, the gate's flag)."""
    c = Checker("CM §8.3 gate leg")
    base = {"jd_ut": 2451545.0, "lat": 28.61, "lon": 77.21, "alt": 0.0, "tz_offset_hours": 5.5, "delta_t": 0.00074}

    def case(cid, **kw):
        d = dict(base, id=cid)
        d.update(kw)
        return d

    cases = [case("A"), case("B", dump_settings={"calc": {}}), 7, case("C"), case(4), case("E")]
    c.eq("plain cases: objects with a string id and no dump_settings, in file order",
         [x["id"] for x in m.plain_cases(cases)], ["A", "C", "E"])
    rp = m.random_pairs(cases)
    c.eq("pair k = P[k] + P[(k+1) mod n]: ids", [p["id"] for p in rp], ["XP:A+C", "XP:C+E", "XP:E+A"])
    c.eq("pair k = P[k] + P[(k+1) mod n]: partners", [(p["bride"]["id"], p["groom"]["id"]) for p in rp],
         [("A", "C"), ("C", "E"), ("E", "A")])
    c.eq("under the defaults", [p["calc"] for p in rp], [{}, {}, {}])
    c.eq("the case objects themselves", rp[0]["bride"] is cases[0], True)
    c.eq("two plain cases: both orders", [p["id"] for p in m.random_pairs([case("A"), case("B")])], ["XP:A+B", "XP:B+A"])
    c.eq("one plain case: no random pairs", m.random_pairs([case("A"), case("B", dump_settings={})]), [])
    c.eq("one plain case: empty leg", m.gate_pairs([case("A")]), [])
    c.eq("no cases: empty leg", m.gate_pairs([]), [])
    leg = m.gate_pairs([case("A"), case("B")])
    c.eq("the §8.2 pairs come first", [p["id"] for p in leg],
         [p["id"] for p in _pairs_doc()["pairs"]] + ["XP:A+B", "XP:B+A"])
    # §8.3 "Unique ids": with P = a+b, c, a, b+c two different pairs build XP:a+b+c (ids written out from the rule)
    dup = [case(i) for i in ("a+b", "c", "a", "b+c")]
    c.eq("colliding ids", [p["id"] for p in m.random_pairs(dup)], ["XP:a+b+c", "XP:c+a", "XP:a+b+c", "XP:b+c+a+b"])
    try:
        m.gate_pairs(dup)
        got = "accepted"
    except ValueError as e:
        got = str(e)
    c.eq("a repeated pair id is refused", got,
         "compatibility §8.3: pair id XP:a+b+c occurs more than once in the gate leg")
    c.eq("control: one character changed, the leg is accepted",
         len(m.gate_pairs([case(i) for i in ("a+b", "c", "a", "b-c")])), len(_pairs_doc()["pairs"]) + 4)
    c.eq("match sidecar of x.json", compare.match_sidecar("/x/py.json"), "/x/py.match.json")
    c.eq("match sidecar of another name", compare.match_sidecar("/x/out"), "/x/out.match.json")
    bad = m.run_pairs({"pairs": [{"id": "XP:A+B", "bride": case("A"), "groom": {"id": "B", "jd_ut": 2451545.0},
                                  "calc": {}}]})
    c.eq("a partner without delta_t is a pair error", [sorted(e) for e in bad], [["error", "id"]])

    def verdict(tmp, a_side, b_side, *flags):
        """The exit status of `python -I oracle/compare.py py.json ts.json [flags]` for two equal one-case dumps with
        the given sidecars (None = no sidecar). Not empty dumps: under --require-match-pairs two dumps without a case
        are a mismatch of their own (§8.3 "Comparison", key <cases>), which would hide the sidecars' verdict."""
        pa, pb = os.path.join(tmp, "py.json"), os.path.join(tmp, "ts.json")
        for path, side in ((pa, a_side), (pb, b_side)):
            with open(path, "w") as f:
                json.dump([{"id": "R0001", "ayanamsa": 24.0}], f)
            sc = compare.match_sidecar(path)
            if os.path.exists(sc):
                os.remove(sc)
            if side is not None:
                with open(sc, "w") as f:
                    json.dump(side, f)
        r = subprocess.run([sys.executable, "-I", os.path.join(_vec.ORACLE, "compare.py"), pa, pb] + list(flags),
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        return r.returncode

    a = m.run_pairs({"pairs": _pairs_doc()["pairs"][:2]})
    with tempfile.TemporaryDirectory() as tmp:
        c.eq("no sidecar on either side: the dumps decide", verdict(tmp, None, None), 0)
        c.eq("equal sidecars", verdict(tmp, a, copy.deepcopy(a)), 0)
        b = copy.deepcopy(a)
        for w in b[0]["match"]["warnings"] + b[1]["match"]["warnings"]:
            w["message"] = "other text"
        c.eq("messages are not compared", verdict(tmp, a, b), 0)
        b = copy.deepcopy(a)
        b[1]["match"]["kootas"]["nadi"]["points"] = 8 - b[1]["match"]["kootas"]["nadi"]["points"]
        c.eq("a koota difference fails", verdict(tmp, a, b), 1)
        c.eq("a missing pair fails", verdict(tmp, a, a[:1]), 1)
        c.eq("one sidecar only fails", verdict(tmp, a, None), 1)
        c.eq("an error entry fails", verdict(tmp, a, [a[0], {"id": a[1]["id"], "error": "x"}]), 1)
        c.eq("a repeated id in a sidecar fails", verdict(tmp, [a[0], a[0]], [a[0]]), 1)
        c.eq("a repeated id in the other sidecar fails", verdict(tmp, [a[0]], [a[0], a[0]]), 1)
        c.eq("control: the single entry passes", verdict(tmp, [a[0]], [a[0]]), 0)
        # --require-match-pairs (the gate): an empty leg on both sides is a mismatch, a full one is not
        req = "--require-match-pairs"
        c.eq("required: no sidecar on either side fails", verdict(tmp, None, None, req), 1)
        c.eq("required: two sidecars without a pair fail", verdict(tmp, [], [], req), 1)
        c.eq("required: one sidecar only fails", verdict(tmp, a, None, req), 1)
        c.eq("required: equal sidecars pass", verdict(tmp, a, copy.deepcopy(a), req), 0)
        c.eq("required: a repeated id still fails", verdict(tmp, [a[0], a[0]], [a[0]], req), 1)
        out = os.path.join(tmp, "dump.json")
        with open(compare.match_sidecar(out), "w") as f:
            f.write("[]")
        c.eq("dump.py, empty leg: no pairs", dump.match_leg([case("A"), case("B", dump_settings={})], out), 0)
        c.eq("dump.py, empty leg: a stale sidecar is removed", os.path.exists(compare.match_sidecar(out)), False)
    c.done()


def test_warning_messages():
    """CM §5.1 / §5.2 message text (not compared by the cross-check, but user-visible): the kind phrases, the boundary
    as `Sa DD°MM′`, and every §5.2 `detail` row, all read from the spec text."""
    c = Checker("CM §5.1 / §5.2 messages")
    sec51 = SPEC[SPEC.index("### 5.1 `MATCH_NEAR_BOUNDARY`"):SPEC.index("### 5.2 `MATCH_TIME_UNKNOWN`")]
    flat51 = " ".join(sec51.split())
    for kind, phrase in m._KIND_TEXT.items():
        c.eq("§5.1 kind phrase %s in spec" % kind, '"%s"' % phrase in flat51, True)
    c.eq("§5.1 example boundary", '"Ge 06°40′"' in flat51, True)
    c.eq("Ge 06°40′ (Ardra starts at 40·5/3)", m._fmt_boundary(40 * 5 / 3), "Ge 06°40′")
    c.eq("Cn 03°20′ (Pushya starts at 40·7/3)", m._fmt_boundary(40 * 7 / 3), "Cn 03°20′")
    c.eq("Ta 00°00′", m._fmt_boundary(30.0), "Ta 00°00′")
    c.eq("Li 20°00′", m._fmt_boundary(200.0), "Li 20°00′")
    for lon, kind, b in ((255.05, "vashyaHalf", "Sg 15°00′"), (285.1, "vashyaHalf", "Cp 15°00′"),
                         (66.7, "nakshatra", "Ge 06°40′"), (359.95, "sign+nakshatra", "Ar 00°00′"),
                         (60.1, "sign", "Ge 00°00′")):
        w = m.near_boundary_warning("bride", lon, 12.0)
        c.eq("%s message names the %s" % (lon, kind), (" the %s at %s;" % (m._KIND_TEXT[kind], b)) in w["message"], True)
    # §5.1 template, every part, at v = 12 deg/day (t = 2 * arcmin minutes; hand arithmetic)
    nb = m.near_boundary_warning
    c.eq("§5.1 before/later, sign and nakṣatra", nb("bride", 359.95, 12.0)["message"],
         "The bride's Moon is 3.0′ before the sign and nakṣatra boundary at Ar 00°00′; a birth time about 6 minutes "
         "later would put it on the other side, which could change the kūṭa scores.")
    c.eq("§5.1 past/earlier, vaśya score", nb("groom", 255.05, 12.0)["message"],
         "The groom's Moon is 3.0′ past the vaśya half-sign boundary at Sg 15°00′; a birth time about 6 minutes "
         "earlier would put it on the other side, which could change the vaśya score.")
    c.eq("§5.1 < 0.1′, < 1 minute", nb("groom", 120.0001, 12.0)["message"],
         "The groom's Moon is less than 0.1′ past the sign and nakṣatra boundary at Le 00°00′; a birth time less than "
         "a minute earlier would put it on the other side, which could change the kūṭa scores.")
    c.eq("§5.1 on the boundary is past", "less than 0.1′ past the vaśya half-sign boundary at Cp 15°00′" in
         nb("groom", 285.0, 12.0)["message"], True)
    c.eq("§5.1 TIWARI 23 Moon at 12 deg/day: t = 3.75", "1.8′ before the nakṣatra boundary at Li 20°00′; a birth time "
         "about 4 minutes later" in nb("groom", 199.968744, 12.0)["message"], True)
    for d_arc, speed, phrase in ((0.4, 12.0, "less than a minute later"), (0.6, 12.0, "about 1 minute later"),
                                 (0.8, 12.0, "about 2 minutes later"), (9.99, 12.0, "about 20 minutes later"),
                                 (9.99, 15.0, "about 16 minutes later")):
        c.eq("§5.1 time %s′ at %s" % (d_arc, speed), ("a birth time %s" % phrase) in
             nb("groom", 200.0 - d_arc / 60, speed)["message"], True)
    c.eq("§5.1 0.15′ shows 0.1′", "is 0.1′ before" in nb("groom", 285.0 - 0.15 / 60, 12.0)["message"], True)
    c.eq("no warning: speed not read", nb("groom", 100.0, 0.0), None)
    try:
        nb("groom", 199.99, 0.0)
        c.eq("non-positive speed rejected", False, True)
    except ValueError:
        c.eq("non-positive speed rejected", True, True)
    head = "The groom's birth time is unknown; "
    rows = table_after("### 5.2 `MATCH_TIME_UNKNOWN`")
    c.eq("§5.2 detail rows", len(rows), 4)
    detail = [re.search(r"`([^`]*)`", r[1]).group(1) for r in rows]
    krows = table_after("`kuja` (the Kuja sentence)")
    c.eq("§5.2 Kuja rows", (len(krows), krows[-1][0]), (6, "otherwise"))
    kuja = [re.search(r"`([^`]*)`", r[1]).group(1) for r in krows[:5]]

    def natal(day=None, **over):
        # unknown time over the day signs `day` (default: one sign each, Mars Ge 3rd from the Moon and Venus in Ar,
        # Jupiter and Mercury in Vi: nothing in the set), under the given settings
        d = {"Mo": ["Ar"], "Ma": ["Ge"], "Ve": ["Ar"], "Ju": ["Vi"], "Me": ["Vi"]}
        d.update(day or {})
        return kuja_chart({p: d[p][0] for p in _KUJA_GRAHAS}, m.settings({"matching.kuja." + k: v for k, v in over.items()}),
                          time_known=False, day=d)

    def no_day(**over):
        return kuja_chart({"Ma": "Ge", "Mo": "Ar", "Ve": "Ar"}, m.settings({"matching.kuja." + k: v for k, v in over.items()}),
                          time_known=False)

    none = natal(references=["Ve"])  # no Kuja sentence: the Lagna and the Moon are not references, Venus out all day
    tw = m.time_unknown_warning
    c.eq("§5.2 null counts (no day signs: row 2)", tw("groom", None, 100.0, no_day(references=["Ve"]))["message"],
         head + detail[0] + " " + kuja[1])
    for n, k, parts in ((1, 2, "2 nakṣatras"), (2, 2, "2 nakṣatras and 2 signs"), (2, 1, "2 signs"),
                        (1, 3, "3 nakṣatras")):
        ut = {"moonSigns": list(range(n)), "moonNakshatras": list(range(k))}
        c.eq("§5.2 m=%d n=%d" % (k, n), tw("groom", ut, 100.0, none)["message"],
             head + detail[1].replace("<parts>", parts))
    one = {"moonSigns": [0], "moonNakshatras": [0]}
    two = {"moonSigns": [0, 1], "moonNakshatras": [0, 1]}
    holds = [nk for nk in range(27) if m._nakshatra_holds_vashya_half(nk)]
    c.eq("vaśya half points lie in Purvashadha and Shravana", [m.NAKSHATRAS[nk] for nk in holds],
         ["Purvashadha", "Shravana"])
    for lon, row in ((256.0, 2), (290.0, 2), (245.0, 3), (275.0, 3), (298.0, 3), (100.0, 3)):
        c.eq("§5.2 one sign, one nakṣatra at %s" % lon, tw("groom", one, lon, none)["message"], head + detail[row])
    # the Kuja sentence, row by row (first match). Day signs that change a reference's Kuja (hand-evaluated): the Moon
    # in Pi or Ar (Mars Ge 4th, in the set / 3rd, out); Mars in Ge or Cn (3rd / 4th from the Moon and Venus in Ar);
    # Venus in Pi or Ar; the Moon in Aq with Mars in Le or Vi (7th / 8th, in the set; Le cancelled, Vi not; Jupiter and
    # Mercury in Ar).
    mo_ch = {"Mo": ["Pi", "Ar"]}
    ma_ch = {"Ma": ["Ge", "Cn"]}
    ve_ch = {"Ve": ["Pi", "Ar"]}
    canc_ch = {"Mo": ["Aq"], "Ma": ["Le", "Vi"], "Ju": ["Ar"], "Me": ["Ar"]}

    def facts(k):
        return [(r, x["inSet"], x["cancelled"]) for r, x in k["byReference"].items()]

    c.eq("default facts", facts(natal()), [("As", None, False), ("Mo", False, False), ("Ve", False, False)])
    c.eq("Moon changes facts", facts(natal(mo_ch)), [("As", None, False), ("Mo", None, False), ("Ve", False, False)])
    c.eq("Mars changes facts", facts(natal(ma_ch)), [("As", None, None), ("Mo", None, False), ("Ve", None, False)])
    c.eq("Venus changes facts", facts(natal(ve_ch)), [("As", None, False), ("Mo", False, False), ("Ve", None, False)])
    c.eq("cancellation changes facts", facts(natal(canc_ch)), [("As", None, None), ("Mo", True, None), ("Ve", False, False)])
    c.eq("default natal: As unavailable", natal()["unavailable"], ["As"])
    ch = natal(mo_ch, houseBasis="chalit")
    c.eq("chalit natal: all unavailable", ch["unavailable"], ["As", "Mo", "Ve"])
    for ut in (one, two, None):
        c.eq("§5.2 Kuja row 1 (chalit) %r" % (ut,), tw("groom", ut, 245.0, ch)["message"].endswith(" " + kuja[0]), True)
    c.eq("§5.2 Kuja row 1 (chalit, no day signs)", tw("groom", None, 245.0, no_day(houseBasis="chalit"))["message"],
         head + detail[0] + " " + kuja[0])
    c.eq("§5.2 Kuja row 2 (no day signs)", tw("groom", None, 245.0, no_day())["message"], head + detail[0] + " " + kuja[1])
    d1 = head + detail[1].replace("<parts>", "2 nakṣatras and 2 signs")
    c.eq("§5.2 Kuja row 3 (Lagna; the Moon changes)", tw("groom", two, 245.0, natal(mo_ch))["message"],
         d1 + " " + kuja[2].replace("<names>", "the Moon"))
    c.eq("§5.2 Kuja row 3 (Lagna; Mars changes: the Moon and Venus)", tw("groom", one, 245.0, natal(ma_ch))["message"],
         head + detail[3] + " " + kuja[2].replace("<names>", "the Moon and Venus"))
    c.eq("§5.2 Kuja row 3 (Lagna; Venus changes)", tw("groom", one, 245.0, natal(ve_ch))["message"],
         head + detail[3] + " " + kuja[2].replace("<names>", "Venus"))
    c.eq("§5.2 Kuja row 3 (Lagna; the Moon's cancellation changes)", tw("groom", one, 245.0, natal(canc_ch))["message"],
         head + detail[3] + " " + kuja[2].replace("<names>", "the Moon"))
    c.eq("§5.2 Kuja row 4 (Lagna, nothing changes)", tw("groom", one, 245.0, natal())["message"],
         head + detail[3] + " " + kuja[3])
    c.eq("§5.2 Kuja row 4 (the Moon changes sign, Mars out of the set from both)",
         tw("groom", two, 245.0, natal({"Mo": ["Ar", "Ta"]}))["message"], d1 + " " + kuja[3])
    c.eq("§5.2 Kuja row 4 (references ['As'])", tw("groom", two, 245.0, natal(ma_ch, references=["As"]))["message"],
         d1 + " " + kuja[3])
    c.eq("§5.2 Kuja row 5 (Moon only)", tw("groom", two, 245.0, natal(mo_ch, references=["Mo"]))["message"],
         d1 + " " + kuja[4].replace("<names>", "the Moon"))
    c.eq("§5.2 Kuja row 5 (Mo, Ve; Mars changes)", tw("groom", one, 245.0, natal(ma_ch, references=["Mo", "Ve"]))["message"],
         head + detail[3] + " " + kuja[4].replace("<names>", "the Moon and Venus"))
    c.eq("§5.2 Kuja row 6 (Mo, Ve; nothing changes): none", tw("groom", one, 245.0, natal(references=["Mo", "Ve"]))[
        "message"], head + detail[3])
    c.eq("§5.2 Kuja row 6 (Ve only; the Moon changes): none", tw("groom", two, 245.0, natal(mo_ch, references=["Ve"]))[
        "message"], d1)
    c.done()


def test_all_vectors_checked():
    c = Checker("E11.json coverage")
    c.eq("66 vectors", len(VEC), 66)  # E11-VARIES-01 (CM §5.2.1) added in the Wave 2A close
    c.eq("every vector checked", sorted(set(VEC) - CHECKED), [])
    c.done()
