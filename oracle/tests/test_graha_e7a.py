"""Oracle tests for package E7a: varga dignity (vargas.md §1.5, §7, §8), the single graha yuddha (astro-core §7.4) with
combustion (astro-core §7.2), and the sputa drishti bands (jaimini-misc §4.2 -> strength §B0.4 `bphsVerse`).

Expected values come only from:
- the external vectors of test/fixtures/external/E7a.json (VD-1..VD-4, YD-1..YD-9, SD-1..SD-18), every one checked;
- the spec text (vargas.md §1.5 examples, §11.3 W1-W9; astro-core §7.4.4 examples, §7.4.8 examples, §7.4.9 COMPUTED
  table; jaimini-misc §13 T-GY, T-SD with the §4.2 superseded cells);
- invariants stated by the spec (V §1.5.1 properties, the §1.5.2 D1 invariant, the §1.5.4 identity).
Never from the TypeScript engine.

Run: python -I -m pytest oracle/tests/test_graha_e7a.py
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
import random

import _vec
from _vec import Checker, SIGNS


import swisseph as swe
import astro
import dignity as dg
import dump
import dump_registry
import dump_settings
import jaimini
import vargas as V

S = SIGNS.index
with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E7a.json"), encoding="utf-8") as _f:
    FIX = json.load(_f)
VEC = {v["id"]: v for v in FIX["vectors"]}
SEEN = set()  # ids of the external vectors exercised (test_every_external_vector_checked)

astro.init()


def vec(vid):
    SEEN.add(vid)
    return VEC[vid]


def _d1(lons):
    return {p: V.split_longitude(lons[p])[0] for p in dg.SEVEN if p in lons}


def _record(p, lon, varga, d1, settings=None):
    return V.varga_dignity(p, V.varga_sign(lon, varga), d1, settings, lon if varga == "D1" else None)


def _utc_jd(iso):
    """'2020-12-21T18:20:00Z' -> JD (UT); the ΔT(UT1-UTC) difference (< 1 s) is irrelevant at these separations."""
    date, time = iso.rstrip("Z").split("T")
    y, m, d = (int(x) for x in date.split("-"))
    hh, mm, ss = (int(x) for x in time.split(":"))
    return swe.julday(y, m, d, hh + mm / 60.0 + ss / 3600.0)


def _chart(iso, place):
    jd = _utc_jd(iso)
    b = astro.chart_bodies(jd, place["lat"], place["lon"], place.get("elevation", 0.0))
    return jd, b


# =============================================================================================
# VD: varga dignity (vargas.md §1.5, §11.6)
# =============================================================================================


def test_vd1_santhanam_venus():
    """VD-1 (BPHS-S pp. 98-99): Venus's Shadvarga record and Vimshopaka 16.8; D1-basis tatkalika (varga basis: 14.9)."""
    v = vec("E7a-VD-1")
    c = Checker("VD-1 Santhanam Venus (Shadvarga)")
    inp, exp = v["input"], v["expected"]
    lon, d1 = inp["natalLon"], dict(inp["d1Signs"])
    settings = {k: val for k, val in v["settings"].items()}
    for varga in inp["vargas"]:
        rec = _record(inp["graha"], lon, varga, d1, settings)
        for k, e in exp[varga].items():
            c.eq("%s %s" % (varga, k), rec[k], e)
    total, parts = V.vimshopaka(inp["graha"], {"Ve": lon, "Sa": 202.76, "Mo": 134.2833}, "shadvarga", settings)
    # only d1 signs matter for the lords; pass the printed longitudes' signs explicitly as well:
    recs = {vg: _record("Ve", lon, vg, d1, settings) for vg in V.scheme_weights("shadvarga")}
    vis = {vg: V.vishwa("Ve", recs[vg], vg) for vg in recs}
    c.close("Shadvarga total (record path)", V.vimshopaka_from_vishwa(vis, "shadvarga"), exp["shadvargaVimshopaka"],
            v["tolerance"]["vimshopaka"])
    c.close("Shadvarga total (vimshopaka())", total, exp["shadvargaVimshopaka"], v["tolerance"]["vimshopaka"])
    for vg, e in exp["shadvargaComponents"].items():
        c.close("component %s" % vg, parts[vg], e, v["tolerance"]["vimshopaka"])
    # Discriminator (V §1.5.3): tatkalika from the VARGA signs of Venus and the lord gives 14.9, not 16.8.
    lord_lon = {"Sa": 202 + 45 / 60.0 + 38 / 3600.0, "Mo": 134 + 17 / 60.0}  # printed, BPHS-S p. 53
    alt = 0.0
    for vg, w in V.scheme_weights("shadvarga").items():
        sv = V.varga_sign(lon, vg)
        lord = dg.LORD[sv]
        if lord == "Ve":
            alt += w * 20 / 20.0
            continue
        rel = dg.COMPOUND[(dg.NAT["Ve"][lord], dg.tatkalika_key(sv, V.varga_sign(lord_lon[lord], vg)))]
        alt += w * V.VISHWA[rel] / 20.0
    c.close("varga-basis alternative = 14.9 (rejected by the print)", alt, 14.9, 1e-9)
    c.done()


def test_vd2_raman_ex6():
    """VD-2 (RAMAN-GBB Ex. 6): 49 relations of the Standard Horoscope's grahas to the Saptavarga lords; both Moon
    readings (311°17′, 312°17′) give the same 49."""
    v = vec("E7a-VD-2")
    c = Checker("VD-2 Raman Ex. 6 (49 cells)")
    lons = dict(v["input"]["natalLon"])
    for moon in (lons["Mo"], lons["Mo"] + 1.0):
        L = dict(lons, Mo=moon)
        d1 = _d1(L)
        for p, row in v["expected"].items():
            for varga, cell in row.items():
                rec = _record(p, L[p], varga, d1, v["settings"])
                for k, e in cell.items():
                    c.eq("Mo %.3f %s %s %s" % (moon, p, varga, k), rec[k], e)
                c.eq("Mo %.3f %s %s sign" % (moon, p, varga), SIGNS[rec["sign"]],
                     v["informational"]["vargaSignsFromRules"][p][varga])
    # the specDecision of the record: Sun in Le in D2 is inOwnSign (printed 'Swa'), displayed moolatrikona (§12 item 11)
    rec = _record("Su", lons["Su"], "D2", _d1(lons), v["settings"])
    c.eq("Sun D2 inMtSign", rec["inMtSign"], True)
    c.eq("Sun D2 display", rec["display"], "moolatrikona")
    c.done()


def test_vd3_cosby_jupiter():
    """VD-3 (PVR-VA Ex. 27): Jupiter's booleans in the 16 vargas, good-varga counts 3/3/4/7, display and partition."""
    v = vec("E7a-VD-3")
    c = Checker("VD-3 PVR Ex. 27 Jupiter")
    inp, exp = v["input"], v["expected"]
    lon = inp["natalLon"]
    for varga, sgn in inp["vargaSigns"].items():
        c.eq("rule sign %s" % varga, V.varga_sign(lon, varga), sgn)
    d1 = {p: 0 for p in dg.SEVEN}  # relations are not asserted here; any D1 map works for the booleans
    d1["Ju"] = V.split_longitude(lon)[0]
    recs = {vg: V.varga_dignity("Ju", sg, d1, v["settings"], lon if vg == "D1" else None)
            for vg, sg in inp["vargaSigns"].items()}
    for flag in ("inExaltSign", "inMtSign", "inOwnSign", "inDebilSign"):
        c.eq(flag, [vg for vg in V.SHODASHAVARGA if recs[vg][flag]], exp[flag])
    schemes = {"shadvarga": "shadvarga", "saptavarga": "saptavarga", "dasavarga": "dasavarga",
               "shodasavarga": "shodasavarga"}
    for key, scheme in schemes.items():
        good = V.good_vargas("Ju", inp["vargaSigns"], scheme)
        c.eq("good vargas %s" % key, good, exp["goodVargas"][key])
        c.eq("good count %s" % key, len(good), exp["goodVargaCounts"][key])
    for vg, e in exp["display"].items():
        c.eq("display %s" % vg, recs[vg]["display"], e)
    for vg in V.SHODASHAVARGA:
        c.eq("partition %s" % vg, recs[vg]["partition"], exp["partition"].get(vg))
    c.done()


def test_vd4_raman_ex7():
    """VD-4 (RAMAN-GBB Ex. 7): Venus has two own Saptavargas (D3 Ta, D12 Ta); every other graha fewer than two."""
    v = vec("E7a-VD-4")
    c = Checker("VD-4 Raman Ex. 7 own vargas")
    lons = v["input"]["natalLon"]
    d1 = _d1(lons)
    own = {p: [vg for vg in v["input"]["vargas"] if _record(p, lons[p], vg, d1)["inOwnSign"]] for p in dg.SEVEN}
    c.eq("Venus own vargas", own["Ve"], v["expected"]["ownVargas"]["Ve"])
    c.eq("Venus count", len(own["Ve"]), v["expected"]["ownVargaCount"]["Ve"])
    for p in dg.SEVEN:
        if p != "Ve":
            c.eq("%s count < %d" % (p, v["expected"]["othersLessThan"]), len(own[p]) < v["expected"]["othersLessThan"],
                 True)
        c.eq("%s rule count (informational)" % p, len(own[p]), v["informational"]["ruleCounts"][p])
    c.done()


# =============================================================================================
# YD: graha yuddha (astro-core §7.4.10)
# =============================================================================================


def _check_yuddha_expected(c, label, wars, excl, warns, exp):
    codes = [w["code"] for w in warns]
    if "yuddha" in exp:
        c.eq("%s yuddha count" % label, len(wars), len(exp["yuddha"]))
        for i, e in enumerate(exp["yuddha"][:len(wars)]):
            for k, val in e.items():
                if k == "separationDeg":
                    c.close("%s yuddha[%d].%s" % (label, i, k), wars[i][k], val, 1e-9)
                else:
                    c.eq("%s yuddha[%d].%s" % (label, i, k), wars[i][k], val)
    if "yuddhaExcluded" in exp:
        c.eq("%s excluded count" % label, len(excl), len(exp["yuddhaExcluded"]))
        for i, e in enumerate(exp["yuddhaExcluded"][:len(excl)]):
            for k, val in e.items():
                c.eq("%s excluded[%d].%s" % (label, i, k), excl[i][k], val)
    if "warnings" in exp:
        c.eq("%s warnings" % label, codes, exp["warnings"])
    for key in ("pair", "pairMeSa"):
        if key in exp:
            e = exp[key]
            a, b = e.get("a", "Me" if key == "pairMeSa" else None), e.get("b", "Sa" if key == "pairMeSa" else None)
            hit = [w for w in wars if (w["a"], w["b"]) == (a, b)]
            c.eq("%s %s present" % (label, key), len(hit), 1)
            for k, val in e.items():
                if hit:
                    c.eq("%s %s.%s" % (label, key, k), hit[0][k], val)
    if "pairQualifies" in exp:
        ab = (exp["pairQualifies"]["a"], exp["pairQualifies"]["b"])
        c.eq("%s pair %s/%s qualifies" % ((label,) + ab),
             any((w["a"], w["b"]) == ab for w in wars) or any((x["a"], x["b"]) == ab for x in excl), True)
    if "pairsQualifying" in exp:
        c.eq("%s qualifying pairs" % label, [(w["a"], w["b"]) for w in wars] + [(x["a"], x["b"]) for x in excl],
             exp["pairsQualifying"])
    for w in wars:  # contract: {winner, loser} = {a, b}; separation inside the window
        c.eq("%s %s/%s winner/loser" % (label, w["a"], w["b"]), {w["winner"], w["loser"]}, {w["a"], w["b"]})


def test_yd_pure_inputs():
    """YD-1 (Rajan, equal longitudes), YD-7 (Raman Ex. 34, no war), YD-9 (BS 17.11 samāgama): pure inputs."""
    c = Checker("YD-1/7/9 pure-input yuddha")
    for vid in ("E7a-YD-1", "E7a-YD-7", "E7a-YD-9"):
        v = vec(vid)
        body = {p: dict(b) for p, b in v["input"]["bodies"].items()}
        for i, case in enumerate(v["cases"]):
            s = dg.graha_settings(case["settings"])
            wars, excl = dg.graha_yuddha(body, s)
            _check_yuddha_expected(c, "%s#%d" % (vid, i), wars, excl, dg.yuddha_warnings(wars, excl, s),
                                   case["expected"])
    # YD-7 holds for any window <= 10.36 (closest pair Me/Ve 10°22′); at 10.4 it qualifies
    body = VEC["E7a-YD-7"]["input"]["bodies"]
    sep = abs(astro.signed_diff(body["Me"]["lon"], body["Ve"]["lon"]))
    c.close("YD-7 closest pair Me/Ve", sep, 10 + 22 / 60.0, 1 / 60.0)
    c.done()


def test_yd_chart_instants():
    """YD-2..YD-6, YD-8: chart instants (geocentric, Lahiri), combustion from AC §7.2, magnitudes from SE."""
    c = Checker("YD-2..6/8 chart yuddha")
    for vid in ("E7a-YD-2", "E7a-YD-3", "E7a-YD-4", "E7a-YD-5", "E7a-YD-6", "E7a-YD-8"):
        v = vec(vid)
        place = v["input"]["place"]
        for i, case in enumerate(v["cases"]):
            iso = case.get("utc") or v["input"]["utc"]
            jd, b = _chart(iso, place)
            s = dg.graha_settings(case["settings"])
            wars, excl, comb = dg.chart_yuddha(b, jd, s)
            label = "%s#%d %s" % (vid, i, iso)
            _check_yuddha_expected(c, label, wars, excl, dg.yuddha_warnings(wars, excl, s), case["expected"])
            for w in wars + excl:
                c.eq("%s %s/%s sep < 1" % (label, w["a"], w["b"]), w["separationDeg"] < 1.0, True)
    # published facts behind the derived parts (fixture "obtained"): YD-2 elongation 30° > orbs; YD-4 both combust
    jd, b = _chart("2020-12-21T18:20:00Z", VEC["E7a-YD-2"]["input"]["place"])
    comb = dg.combustion({p: b[p]["lon"] for p in dg.NINE}, {p: b[p]["retro"] for p in dg.NINE})
    c.eq("YD-2 Ju, Sa not combust", (comb["Ju"]["combust"], comb["Sa"]["combust"]), (False, False))
    jd, b = _chart("2023-03-02T12:00:00Z", VEC["E7a-YD-4"]["input"]["place"])
    comb = dg.combustion({p: b[p]["lon"] for p in dg.NINE}, {p: b[p]["retro"] for p in dg.NINE})
    c.eq("YD-4 Me, Sa combust", (comb["Me"]["combust"], comb["Sa"]["combust"]), (True, True))
    c.eq("YD-4 Ju, Ve not combust", (comb["Ju"]["combust"], comb["Ve"]["combust"]), (False, False))
    c.eq("YD-4 Me direct orb 14", comb["Me"]["orbDeg"], 14.0)
    c.done()


def test_yuddha_spec_units():
    """AC §7.4.3-§7.4.4 text examples: strict window, zodiacal L/H, N algebraic, chains, samāgama, Venus, combust."""
    c = Checker("AC §7.4 unit rules")
    base = {"Ma": {"lon": 359.8, "lat": -1.1, "mag": 1.0}, "Sa": {"lon": 0.3, "lat": -0.6, "mag": 0.5}}
    for rule, exp in (("lesserLongitude", "Ma"), ("higherLongitude", "Sa"), ("northernLatitude", "Sa"),
                      ("brightness", "Sa")):
        wars, _x = dg.graha_yuddha(base, {"core.grahaYuddha.victorRule": rule})
        c.eq("359.8/0.3 %s" % rule, (wars[0]["winner"], wars[0]["rule"]), (exp, rule))
        c.close("359.8/0.3 sep 0.5 across Pi/Ar", wars[0]["separationDeg"], 0.5, 1e-9)
    # equality is not a war; 0 disables
    eq = {"Ma": {"lon": 10.0, "lat": 0.0}, "Sa": {"lon": 11.0, "lat": 1.0}}
    c.eq("sep == 1.0 is not a war", dg.graha_yuddha(eq), ([], []))
    c.eq("maxSeparationDeg 0", dg.graha_yuddha(base, {"core.grahaYuddha.maxSeparationDeg": 0}), ([], []))
    # N tie -> B decides (northernLatitude chain N, B); brightness without magnitudes -> N
    tie = {"Ma": {"lon": 100.0, "lat": 0.5, "mag": 1.2}, "Sa": {"lon": 100.4, "lat": 0.5 + 5e-10, "mag": 0.4}}
    wars, _x = dg.graha_yuddha(tie)
    c.eq("N tie within 1e-9 -> brightness", (wars[0]["winner"], wars[0]["rule"]), ("Sa", "brightness"))
    nomag = {"Ma": {"lon": 100.0, "lat": 0.9, "mag": None}, "Sa": {"lon": 100.4, "lat": 0.5, "mag": None}}
    wars, _x = dg.graha_yuddha(nomag, {"core.grahaYuddha.victorRule": "brightness"})
    c.eq("brightness without magnitudes -> N", (wars[0]["winner"], wars[0]["rule"]), ("Ma", "northernLatitude"))
    # northernLatitude no longer falls back to longitude: N and B tied -> samāgama, never L
    both = {"Ma": {"lon": 100.0, "lat": 0.5, "mag": 1.0}, "Sa": {"lon": 100.4, "lat": 0.5, "mag": 1.0}}
    wars, excl = dg.graha_yuddha(both)
    c.eq("N, B tied -> samagama", (wars, [x["reason"] for x in excl]), ([], ["samagama"]))
    # venusAlwaysWins precedes the chain, even against a northern, brighter planet
    ven = {"Ju": {"lon": 50.0, "lat": 1.5, "mag": -5.0}, "Ve": {"lon": 50.5, "lat": -2.0, "mag": -3.0}}
    wars, _x = dg.graha_yuddha(ven, {"core.grahaYuddha.venusAlwaysWins": True})
    c.eq("venusAlwaysWins", (wars[0]["winner"], wars[0]["loser"], wars[0]["rule"]), ("Ve", "Ju", "venusAlwaysWins"))
    # excludeCombust: EITHER member combust excludes; the flags are always filled; off by default
    cb = {"Ma": {"lon": 10.0, "lat": 0.1, "combust": False}, "Sa": {"lon": 10.3, "lat": 0.2, "combust": True}}
    wars, excl = dg.graha_yuddha(cb, {"core.grahaYuddha.excludeCombust": True})
    c.eq("excludeCombust either", (wars, excl), ([], [{"a": "Ma", "b": "Sa", "separationDeg": excl[0]["separationDeg"],
                                                     "reason": "combust", "combustA": False, "combustB": True}]))
    wars, excl = dg.graha_yuddha(cb)
    c.eq("excludeCombust off: war", (len(wars), excl), (1, []))
    # the Sun, Moon and nodes never take part
    lum = {"Su": {"lon": 10.0, "lat": 0.0}, "Mo": {"lon": 10.1, "lat": 3.0}, "Ra": {"lon": 10.2, "lat": 0.0},
           "Me": {"lon": 10.05, "lat": 1.0}}
    c.eq("luminaries and nodes excluded", dg.graha_yuddha(lum), ([], []))
    # three planets mutually within the orb: each pair independently, STAR order (Ma,Sa) before (Me,Ju)
    tri = {"Ma": {"lon": 200.0, "lat": 0.0, "mag": 1.0}, "Me": {"lon": 200.2, "lat": 1.0, "mag": 0.0},
           "Ju": {"lon": 200.4, "lat": -1.0, "mag": -2.0}, "Sa": {"lon": 200.6, "lat": 2.0, "mag": 0.8}}
    wars, _x = dg.graha_yuddha(tri)
    c.eq("pair order", [(w["a"], w["b"]) for w in wars],
         [("Ma", "Me"), ("Ma", "Ju"), ("Ma", "Sa"), ("Me", "Ju"), ("Me", "Sa"), ("Ju", "Sa")])
    c.eq("Me wins one, loses another", sorted(w["winner"] == "Me" for w in wars if "Me" in (w["a"], w["b"])),
         [False, True, True])
    c.done()


def test_yuddha_warnings_text():
    """AC §7.4.6 messages and data, exactly as specified."""
    c = Checker("AC §7.4.6 warnings")
    body = {"Ma": {"lon": 209.4, "lat": 0.35, "mag": None}, "Sa": {"lon": 209.4, "lat": 2.416666667, "mag": None}}
    s = dg.graha_settings({"core.grahaYuddha.victorRule": "higherLongitude", "core.grahaYuddha.excludeCombust": True})
    wars, excl = dg.graha_yuddha(body, s)
    w = dg.yuddha_warnings(wars, excl, s)
    c.eq("codes", [x["code"] for x in w], ["UNVERIFIED_RULE", "UNVERIFIED_RULE", "YUDDHA_FALLBACK"])
    c.eq("H message", w[0]["message"], "Graha yuddha victor by higher longitude: no primary source located")
    c.eq("combust message", w[1]["message"], "Combust planets excluded from graha yuddha: no primary source located")
    c.eq("fallback message", w[2]["message"],
         "Mars and Saturn: graha yuddha decided by northernLatitude (higherLongitude could not decide)")
    c.eq("fallback data", w[2]["data"], {"a": "Ma", "b": "Sa", "rule": "northernLatitude",
                                         "victorRule": "higherLongitude"})
    c.eq("severity", {x["severity"] for x in w}, {"info"})
    c.eq("source", {x["source"] for x in w}, {"astro-core §7.4"})
    sam = {"Ma": {"lon": 100.0, "lat": 0.5, "mag": 1.0}, "Sa": {"lon": 100.3, "lat": 0.5, "mag": 1.0}}
    wars, excl = dg.graha_yuddha(sam)
    w = dg.yuddha_warnings(wars, excl)
    c.eq("samagama message", w[0]["message"], "Mars and Saturn are within the graha yuddha orb but no victor can be "
         "decided: samāgama, not a war")
    c.eq("samagama data", w[0]["data"], {"a": "Ma", "b": "Sa", "separationDeg": excl[0]["separationDeg"]})
    # a Venus decision is never a fallback
    ven = {"Ju": {"lon": 50.0, "lat": 1.5}, "Ve": {"lon": 50.0, "lat": 1.5}}
    s = dg.graha_settings({"core.grahaYuddha.venusAlwaysWins": True, "core.grahaYuddha.victorRule": "lesserLongitude"})
    wars, excl = dg.graha_yuddha(ven, s)
    c.eq("venus: no fallback warning", dg.yuddha_warnings(wars, excl, s), [])
    c.done()


def test_yuddha_computed_tables():
    """AC §7.4.9 COMPUTED table (victors under northernLatitude and lesserLongitude) and JM §13 T-GY (N and B)."""
    c = Checker("AC §7.4.9 + JM T-GY tables")
    place = {"lat": 0.0, "lon": 0.0}
    rows = [("2020-12-21T00:00:00Z", "Ju", "Sa", 0.0855, "Sa", "Ju"),
            ("2023-03-02T00:00:00Z", "Ju", "Ve", 0.2326, "Ve", "Ve"),
            ("2023-03-02T00:00:00Z", "Me", "Sa", 0.9540, "Sa", "Me"),
            ("2024-04-10T00:00:00Z", "Ma", "Sa", 0.5758, "Ma", "Ma"),
            ("2024-03-21T12:00:00Z", "Ve", "Sa", 0.5203, "Ve", "Ve"),
            ("2026-01-09T00:00:00Z", "Ma", "Ve", 0.4315, "Ve", "Ma")]
    for iso, a, b, sep, n_win, l_win in rows:
        jd, bod = _chart(iso, place)
        for rule, win in (("northernLatitude", n_win), ("lesserLongitude", l_win)):
            wars, _x, _cb = dg.chart_yuddha(bod, jd, {"core.grahaYuddha.victorRule": rule})
            hit = [w for w in wars if (w["a"], w["b"]) == (a, b)]
            c.eq("%s %s/%s %s present" % (iso, a, b, rule), len(hit), 1)
            if hit:
                c.eq("%s %s/%s %s winner" % (iso, a, b, rule), hit[0]["winner"], win)
                c.close("%s %s/%s sep" % (iso, a, b), hit[0]["separationDeg"], sep, 5e-5)
    jd, bod = _chart("2000-01-01T00:00:00Z", place)
    c.eq("2000-01-01: no pair within 1°", dg.chart_yuddha(bod, jd)[:2], ([], []))
    tgy = [("2020-12-21T18:00:00Z", "Ju", "Sa", 0.001603, "Sa", "Ju"),
           ("2017-10-05T12:00:00Z", "Ma", "Ve", 0.122392, "Ve", "Ve"),
           ("2016-08-27T22:00:00Z", "Ju", "Ve", 0.020225, "Ve", "Ve"),
           ("2023-03-02T12:00:00Z", "Ju", "Ve", 0.265865, "Ve", "Ve"),
           ("2024-08-14T12:00:00Z", "Ma", "Ju", 0.069546, "Ma", "Ju")]
    for iso, a, b, sep, n_win, b_win in tgy:
        jd, bod = _chart(iso, place)
        for rule, win in (("northernLatitude", n_win), ("brightness", b_win)):
            wars, _x, _cb = dg.chart_yuddha(bod, jd, {"core.grahaYuddha.victorRule": rule})
            hit = [w for w in wars if (w["a"], w["b"]) == (a, b)]
            c.eq("T-GY %s %s/%s %s" % (iso, a, b, rule), [(w["winner"], w["rule"]) for w in hit], [(win, rule)])
            if hit:
                c.close("T-GY %s sep" % iso, hit[0]["separationDeg"], sep, 1e-6)
    c.done()


def test_combustion_ac72_table():
    """AC §7.2 COMPUTED combustion table (d = elongation; R; combust?)."""
    c = Checker("AC §7.2 combustion vectors")
    place = {"lat": 0.0, "lon": 0.0}
    rows = [("2024-04-11T00:00:00Z", "Me", 1.6558, True, True), ("2024-04-01T00:00:00Z", "Me", 15.4150, False, False),
            ("2025-03-23T00:00:00Z", "Ve", 0.0760, True, True), ("2025-03-23T00:00:00Z", "Me", 3.3659, True, True),
            ("2025-03-23T00:00:00Z", "Sa", 9.2082, False, True), ("2025-01-10T00:00:00Z", "Me", 17.7506, False, False),
            ("2025-01-10T00:00:00Z", "Ma", 171.3471, True, False), ("2000-01-01T12:00:00Z", "Me", 8.4796, False, True),
            ("2000-01-01T12:00:00Z", "Mo", 57.0452, False, False), ("2026-01-09T00:00:00Z", "Ma", 0.1204, False, True),
            ("2026-01-09T00:00:00Z", "Ve", 0.5519, False, True), ("2026-01-09T00:00:00Z", "Me", 7.6710, False, True)]
    for iso, p, d, r, exp in rows:
        jd, b = _chart(iso, place)
        comb = dg.combustion({q: b[q]["lon"] for q in dg.NINE}, {q: b[q]["retro"] for q in dg.NINE})
        c.close("%s %s d" % (iso, p), comb[p]["sepDeg"], d, 5e-5)
        c.eq("%s %s R" % (iso, p), b[p]["retro"], r)
        c.eq("%s %s combust" % (iso, p), comb[p]["combust"], exp)
    lons = {p: 0.0 for p in dg.NINE}
    c.eq("Su, Ra, Ke never combust", [dg.combustion(lons, {})[p]["combust"] for p in ("Su", "Ra", "Ke")],
         [False, False, False])
    # strict '<' at the orb; R orbs; useRetrogradeOrbs off; saturnOrb 16
    L = dict(lons, Me=12.0, Ve=8.0, Sa=15.5)
    comb = dg.combustion(L, {"Me": True, "Ve": True})
    c.eq("Me R at 12.0: not combust", comb["Me"]["combust"], False)
    c.eq("Ve R at 8.0: not combust", comb["Ve"]["combust"], False)
    comb = dg.combustion(L, {"Me": True, "Ve": True}, {"core.combustion.useRetrogradeOrbs": False})
    c.eq("useRetrogradeOrbs false: direct orbs", (comb["Me"]["combust"], comb["Ve"]["combust"]), (True, True))
    c.eq("Sa 15.5 at orb 15 / 16", (dg.combustion(L, {})["Sa"]["combust"],
                                    dg.combustion(L, {}, {"core.combustion.saturnOrb": 16})["Sa"]["combust"]),
         (False, True))
    c.done()


def test_settings_migrate_examples():
    """AC §7.4.8 migrate: the four listed tests (no external source; spec-defined examples)."""
    c = Checker("AC §7.4.8 settings merge")
    defaults = {"core": {"grahaYuddha": {"maxSeparationDeg": 1.0, "victorRule": "northernLatitude",
                                         "venusAlwaysWins": False}},
                "jaimini": {"yuddha": {"maxSeparationDeg": 1.0, "winnerRule": "northernLatitude"}},
                "strength": {"shadbala": {"yuddha": {"victor": "northernLatitude", "venusAlwaysWins": False,
                                                     "method": "bphs"}}}}
    out, notes = dg.migrate_yuddha(defaults)
    c.eq("1: full defaults unchanged", out, defaults)
    c.eq("1: no note", notes, [])

    def with_(path, val, base=defaults):
        import copy
        r = copy.deepcopy(base)
        node = r
        for k in path[:-1]:
            node = node[k]
        node[path[-1]] = val
        return r

    raw = with_(("jaimini", "yuddha", "winnerRule"), "latitudeVenusAlwaysWins")
    out, notes = dg.migrate_yuddha(raw)
    c.eq("4a: victorRule stays", out["core"]["grahaYuddha"]["victorRule"], "northernLatitude")
    c.eq("4a: venusAlwaysWins true", out["core"]["grahaYuddha"]["venusAlwaysWins"], True)
    c.eq("4a: notes", notes, ["Yuddha bala now uses separation < 1°, victor northernLatitude, Venus always wins true "
                              "(was < 1°, northernLatitude, false) (astro-core §7.4; strength §B3.6)"])
    c.eq("3: idempotent (4a)", dg.migrate_yuddha(out)[0], out)

    raw = with_(("jaimini", "yuddha", "maxSeparationDeg"), 0.5, with_(("core", "grahaYuddha", "maxSeparationDeg"), 1.5))
    out, notes = dg.migrate_yuddha(raw)
    c.eq("4b: 1.5 kept", out["core"]["grahaYuddha"]["maxSeparationDeg"], 1.5)
    c.eq("4b: notes", notes, [
        "core.grahaYuddha.maxSeparationDeg: kept core.grahaYuddha.maxSeparationDeg = 1.5; dropped "
        "jaimini.yuddha.maxSeparationDeg = 0.5 (graha yuddha settings merged; astro-core §7.4)",
        "Graha yuddha now uses separation < 1.5°, victor northernLatitude, Venus always wins false "
        "(was < 0.5°, northernLatitude, false) (astro-core §7.4)",
        "Yuddha bala now uses separation < 1.5°, victor northernLatitude, Venus always wins false "
        "(was < 1°, northernLatitude, false) (astro-core §7.4; strength §B3.6)"])
    c.eq("3: idempotent (4b)", dg.migrate_yuddha(out)[0], out)

    raw = with_(("strength", "shadbala", "yuddha", "victor"), "higherLongitude")
    out, notes = dg.migrate_yuddha(raw)
    c.eq("4c: victorRule higherLongitude", out["core"]["grahaYuddha"]["victorRule"], "higherLongitude")
    c.eq("4c: notes", notes, ["Graha yuddha now uses separation < 1°, victor higherLongitude, Venus always wins false "
                              "(was < 1°, northernLatitude, false) (astro-core §7.4)"])
    c.eq("3: idempotent (4c)", dg.migrate_yuddha(out)[0], out)

    # 2: several customised old keys, a conflict per field, J's winnerRule printed as its stored string
    raw = with_(("jaimini", "yuddha", "winnerRule"), "brightness",
                with_(("strength", "shadbala", "yuddha", "victor"), "higherLongitude",
                      with_(("strength", "shadbala", "yuddha", "venusAlwaysWins"), True)))
    out, notes = dg.migrate_yuddha(raw)
    g = out["core"]["grahaYuddha"]
    c.eq("2: merged", (g["maxSeparationDeg"], g["victorRule"], g["venusAlwaysWins"]), (1.0, "brightness", True))
    c.eq("2: conflict note", notes[0], 'core.grahaYuddha.victorRule: kept jaimini.yuddha.winnerRule = "brightness"; '
         'dropped strength.shadbala.yuddha.victor = "higherLongitude" (graha yuddha settings merged; astro-core §7.4)')
    c.eq("2: old keys left for REMOVED", (out["jaimini"]["yuddha"], out["strength"]["shadbala"]["yuddha"]["victor"]),
         (raw["jaimini"]["yuddha"], "higherLongitude"))
    c.eq("3: idempotent (2)", dg.migrate_yuddha(out)[0], out)
    # C absent or not an object: nothing written, nothing noted
    raw = with_(("core",), {"grahaYuddha": "x"}, with_(("jaimini", "yuddha", "maxSeparationDeg"), 0.5))
    c.eq("C not an object", dg.migrate_yuddha(raw), (raw, []))
    c.done()


# =============================================================================================
# SD: sputa drishti bands (jaimini-misc §4.2 -> strength §B0.4 `bphsVerse`, the single implementation)
# =============================================================================================


def _drishti(a, p):
    import strength_ext as X  # the oracle's single strength §B0.4 implementation (owner E7b +O)
    return X.drishti_value(a, p, "bphsVerse")


def test_sd_external_vectors():
    """SD-1..SD-18: BPHS-S1 ch. 26 vv. 9-12 wording (SD-1..10) and Santhanam's printed speculum (SD-11..18)."""
    c = Checker("SD-1..18 sputa drishti (bphsVerse)")
    for i in range(1, 19):
        v = vec("E7a-SD-%d" % i)
        inp = v["input"]
        a = inp["a"]
        if "lonAspected" in inp:
            c.close("SD-%d a from longitudes" % i, astro.norm(inp["lonAspected"] - inp["lonAspecting"]), a, 1e-12)
        c.close("SD-%d %s a=%r" % (i, inp["aspecting"], a), _drishti(a, inp["aspecting"]), v["expected"]["virupas"],
                v["tolerance"]["virupas"])
        if i >= 11:  # the speculum's base values hold for each aspecting graha without a special rule
            for p in ("Mo", "Me", "Ve"):
                c.close("SD-%d %s" % (i, p), _drishti(a, p), v["expected"]["virupas"], v["tolerance"]["virupas"])
    c.done()


def test_t_sd_table_half_open():
    """JM §13 T-SD under the §4.2 conventions ([lo, hi) bands): every cell as printed, except the two superseded
    Jupiter cells (δ 150 -> 0, δ 270 -> 15)."""
    c = Checker("JM T-SD with §4.2 corrections")
    spec = _vec.read_spec("jaimini-misc.md")
    rows = _vec.md_table_after(spec, "### T-SD: Sputa drishti")
    superseded = {(150.0, "Ju"): 0.0, (270.0, "Ju"): 15.0}
    cols = [("Su", 1), ("Mo", 1), ("Me", 1), ("Ve", 1), ("Ma", 2), ("Ju", 3), ("Sa", 4)]
    for r in rows:
        a = float(r[0])
        for p, col in cols:
            exp = superseded.get((a, p), float(r[col]))
            c.close("T-SD a=%g %s" % (a, p), _drishti(a, p), exp, 1e-9)
    c.done()


# =============================================================================================
# Varga dignity: spec examples, properties and invariants (vargas.md §1.5)
# =============================================================================================


def test_varga_dignity_spec_examples():
    """V §1.5.2 and NS CAN-028 fixtures; plan-fixes E7 tests."""
    c = Checker("V §1.5.2 examples")
    d1 = {p: 0 for p in dg.SEVEN}
    # D1 partitions (NS): Moon at Ta 15 -> moolatrikona; Mercury at Vi 25 -> own
    r = V.varga_dignity("Mo", 1, d1, None, 45.0)
    c.eq("D1 Mo Ta15", (r["inExaltSign"], r["inMtSign"], r["partition"], r["display"]),
         (True, True, "moolatrikona", "moolatrikona"))
    r = V.varga_dignity("Me", 5, d1, None, 175.0)
    c.eq("D1 Me Vi25", (r["inExaltSign"], r["inMtSign"], r["inOwnSign"], r["partition"], r["display"]),
         (True, True, True, "own", "own"))
    # outside D1 the reading is sign level
    for p, s, exp in (("Mo", 1, "exalted"), ("Me", 5, "exalted"), ("Ju", 8, "moolatrikona"), ("Su", 4, "moolatrikona"),
                      ("Ve", 5, "debilitated"), ("Sa", 0, "debilitated"), ("Ke", 7, "exalted"), ("Ra", 2, "moolatrikona")):
        r = V.varga_dignity(p, s, d1)
        c.eq("varga %s in %s" % (p, SIGNS[s]), (r["display"], r["partition"]), (exp, None))
    # plan-fixes E7: Mercury at Taurus 27° -> D9 Virgo -> exalted
    c.eq("Me Ta27 D9 sign", SIGNS[V.varga_sign(57.0, "D9")], "Vi")
    c.eq("Me Ta27 D9 display", _record("Me", 57.0, "D9", d1)["display"], "exalted")
    # Saturn debilitated in D1 (Ar) with D9 Leo -> no debil marker in D9
    lon = 0.0 + 13.5  # Ar 13°30′: D9 part 4 from Ar -> Le
    c.eq("Sa Ar13.5 D9 sign", SIGNS[V.varga_sign(lon, "D9")], "Le")
    c.eq("Sa D1 display", _record("Sa", lon, "D1", dict(d1, Sa=0))["display"], "debilitated")
    r9 = _record("Sa", lon, "D9", dict(d1, Sa=0, Su=4))
    c.eq("Sa D9 not debilitated", (r9["inDebilSign"], r9["display"] != "debilitated"), (False, True))
    # relationshipMode naisargika changes only the label; compound still computed
    r = V.varga_dignity("Ve", 9, dict(d1, Ve=9, Sa=6), {"jaimini.dignity.relationshipMode": "naisargika"})
    c.eq("naisargika label", (r["display"], r["compound"]), ("friend", "greatFriend"))
    # nodes: relations null, display none outside their signs; nodeScheme none -> all false
    r = V.varga_dignity("Ra", 0, d1)
    c.eq("Ra Ar", (r["lord"], r["naisargika"], r["tatkalika"], r["compound"], r["display"]), ("Ma", None, None, None,
                                                                                              "none"))
    r = V.varga_dignity("Ke", 7, d1, {"jaimini.dignity.nodeScheme": "none"})
    c.eq("Ke Sc nodeScheme none", (r["inExaltSign"], r["inOwnSign"], r["display"]), (False, False, "none"))
    r = V.varga_dignity("Ra", 5, d1, {"jaimini.dignity.nodeScheme": "bphs47AltOwn"})
    c.eq("Ra Vi bphs47AltOwn own", r["display"], "own")
    r = V.varga_dignity("Ke", 8, d1, {"jaimini.dignity.nodeScheme": "pvr"})
    c.eq("Ke Sg pvr exalted", r["display"], "exalted")
    # natal_lon is for D1 only: a mismatch with s is an error
    try:
        V.varga_dignity("Mo", 3, d1, None, 45.0)
        c.eq("natal_lon sign check raises", False, True)
    except ValueError:
        c.eq("natal_lon sign check raises", True, True)
    c.done()


def test_varga_dignity_properties():
    """V §1.5.1 properties for the seven grahas and every node scheme, over all 12 signs."""
    c = Checker("V §1.5.1 properties")
    d1 = {p: 0 for p in dg.SEVEN}
    for scheme in dg.NODE_SCHEMES:
        st = {"jaimini.dignity.nodeScheme": scheme}
        for p in dg.NINE:
            for s in range(12):
                r = V.varga_dignity(p, s, d1, st)
                if p in dg.SEVEN:
                    c.eq("%s %s %s own<=>lord" % (scheme, p, SIGNS[s]), r["inOwnSign"], r["lord"] == p)
                else:
                    c.eq("%s %s %s lord != node" % (scheme, p, SIGNS[s]), r["lord"] != p, True)
                if r["inDebilSign"]:
                    c.eq("%s %s %s debil alone" % (scheme, p, SIGNS[s]),
                         (r["inExaltSign"], r["inMtSign"], r["inOwnSign"]), (False, False, False))
                c.eq("%s %s %s lord is a graha" % (scheme, p, SIGNS[s]), r["lord"] in dg.SEVEN, True)
    # the multi-boolean cases named in §1.5.1
    multi = [("Me", 5, (True, True, True)), ("Mo", 1, (True, True, False)), ("Su", 4, (False, True, True)),
             ("Ma", 0, (False, True, True)), ("Ju", 8, (False, True, True)), ("Ve", 6, (False, True, True)),
             ("Sa", 10, (False, True, True)), ("Ke", 7, (True, False, True))]
    for p, s, exp in multi:
        r = V.varga_dignity(p, s, d1)
        c.eq("%s in %s (ex, mt, own)" % (p, SIGNS[s]), (r["inExaltSign"], r["inMtSign"], r["inOwnSign"]), exp)
    c.done()


def _random_lons(rnd):
    return {p: rnd.uniform(0.0, 360.0) for p in dg.NINE}


def test_d1_invariant_and_relationship_identity():
    """V §1.5.2 D1 invariant (display == JM §2.4 label, every exaltationScope x nodeScheme x relationshipMode) and the
    V §1.5.4 identity (record relations == the 7 x 7 matrices), on random charts plus the boundary longitudes."""
    c = Checker("V §1.5.2 D1 invariant + §1.5.4 identity")
    rnd = random.Random(20261207)
    charts = [_random_lons(rnd) for _ in range(300)]
    edges = [33.0, 32.9999, 165.0, 164.9999, 170.0, 140.0, 139.9999, 0.0, 95.0, 150.0, 12.0, 11.9999, 250.0, 195.0,
             320.0, 300.0, 45.0, 220.0, 70.0]
    for e in edges:  # every graha at every T-DG edge, others random
        for p in dg.NINE:
            charts.append(dict(_random_lons(rnd), **{p: e}))
    bad_inv, bad_id = [], []
    for lons in charts:
        d1 = _d1(lons)
        rel = dg.relationships(d1)
        for scope in ("bphsSplit", "wholeSign"):
            for scheme in dg.NODE_SCHEMES:
                for mode in ("panchadha", "naisargika"):
                    st = {"jaimini.dignity.exaltationScope": scope, "jaimini.dignity.nodeScheme": scheme,
                          "jaimini.dignity.relationshipMode": mode}
                    tab = V.varga_dignity_table(lons, st)
                    for p in dg.NINE:
                        lab = dg.DIGNITY_KEY[dg.dignity(p, lons[p], d1, mode, scope, scheme)]
                        if tab[p]["D1"]["display"] != lab:
                            bad_inv.append((p, lons[p], st, tab[p]["D1"]["display"], lab))
                        if p not in dg.SEVEN:
                            continue
                        for vg in V.SHODASHAVARGA:
                            r = tab[p][vg]
                            if r["lord"] == p:
                                continue
                            got = (r["naisargika"], r["tatkalika"], r["compound"])
                            want = (rel["natural"][p][r["lord"]], rel["temporal"][p][r["lord"]],
                                    rel["compound"][p][r["lord"]])
                            if got != want:
                                bad_id.append((p, vg, got, want))
    c.eq("D1 display == JM §2.4 label (%d charts x 16 settings x 9)" % len(charts), bad_inv[:3], [])
    c.eq("record relations == relationships matrices", bad_id[:3], [])
    # the matrices themselves: natural from the data table equals the BPHS 3.55 algorithm; compound equals panchadha
    lons = charts[0]
    d1 = _d1(lons)
    rel = dg.relationships(d1)
    up = {dg.FRIEND: "friend", dg.NEUTRAL: "neutral", dg.ENEMY: "enemy"}
    for p in dg.SEVEN:
        for q in dg.SEVEN:
            if p == q:
                continue
            c.eq("NAT %s->%s == algorithm" % (p, q), dg.NAT[p][q], up[dg.naisargika(p, q)])
            c.eq("compound %s->%s == panchadha" % (p, q), rel["compound"][p][q], dg.DIGNITY_KEY[dg.panchadha(p, q, d1)])
            c.eq("temporal symmetric %s/%s" % (p, q), rel["temporal"][p][q], rel["temporal"][q][p])
    c.done()


def test_vimshopaka_w_vectors():
    """V §11.3 W1-W9 (relations given as inputs) and the §7.1 weight totals."""
    c = Checker("V §11.3 Vimshopaka W1-W9")
    vis = V.VISHWA
    own = 20
    for scheme in ("shadvarga", "dasavarga", "shodasavarga"):
        c.close("%s weights total" % scheme, sum(V.scheme_weights(scheme).values()), 20.0, 1e-12)
    for order in ("santhanamTable", "chapter6Order"):
        c.close("saptavarga %s total" % order, sum(V.scheme_weights("saptavarga", order).values()), 20.0, 1e-12)

    def fill(scheme, default, order="santhanamTable", **over):
        return {v: over.get(v, default) for v in V.scheme_weights(scheme, order)}

    w1 = {"D1": vis["greatFriend"], "D2": vis["greatEnemy"], "D3": vis["greatFriend"], "D9": vis["greatFriend"],
          "D12": vis["greatFriend"], "D30": own}
    c.close("W1", V.vimshopaka_from_vishwa(w1, "shadvarga"), 16.8, 1e-9)
    for scheme, order in (("shadvarga", None), ("saptavarga", "santhanamTable"), ("saptavarga", "chapter6Order"),
                          ("dasavarga", None), ("shodasavarga", None)):
        o = order or "santhanamTable"
        c.close("W2 %s %s" % (scheme, o), V.vimshopaka_from_vishwa(fill(scheme, own, o), scheme, o), 20.0, 1e-9)
        c.close("W3 %s %s" % (scheme, o), V.vimshopaka_from_vishwa(fill(scheme, vis["greatEnemy"], o), scheme, o), 5.0,
                1e-9)
    c.close("W4", V.vimshopaka_from_vishwa(fill("saptavarga", vis["neutral"], D7=own), "saptavarga"), 10.5, 1e-9)
    c.close("W5", V.vimshopaka_from_vishwa(fill("saptavarga", vis["neutral"], "chapter6Order", D7=own), "saptavarga",
                                           "chapter6Order"), 11.25, 1e-9)
    c.close("W6", V.vimshopaka_from_vishwa(fill("saptavarga", vis["enemy"], D9=own), "saptavarga"), 8.625, 1e-9)
    c.close("W7", V.vimshopaka_from_vishwa(fill("saptavarga", vis["enemy"], "chapter6Order", D9=own), "saptavarga",
                                           "chapter6Order"), 9.925, 1e-9)
    c.close("W8", V.vimshopaka_from_vishwa(fill("dasavarga", vis["friend"], D60=own), "dasavarga"), 16.25, 1e-9)
    c.close("W9", V.vimshopaka_from_vishwa(fill("shodasavarga", vis["neutral"], D1=own, D9=vis["greatFriend"],
                                                D60=vis["greatEnemy"]), "shodasavarga"), 11.95, 1e-9)
    # vishwa through the record: own 20, compound otherwise; exaltMtOwnFull; nodes 10; relationshipMode irrelevant
    d1 = {p: 0 for p in dg.SEVEN}
    d1.update(Ve=9, Sa=6)
    r = V.varga_dignity("Ve", 9, d1, {"jaimini.dignity.relationshipMode": "naisargika"})
    c.eq("vishwa uses compound under naisargika mode", V.vishwa("Ve", r, "D9"), 18)
    r = V.varga_dignity("Ju", 3, dict(d1, Ju=3, Mo=3))
    c.eq("Ju exalted, exaltMtOwnFull", V.vishwa("Ju", r, "D9", dignity_mode="exaltMtOwnFull"), 20)
    r = V.varga_dignity("Ju", 9, dict(d1, Ju=3))
    c.eq("Ju debilitated, exaltMtOwnFull", V.vishwa("Ju", r, "D9", dignity_mode="exaltMtOwnFull"), 0)
    c.eq("node own 20 / other 10", (V.vishwa("Ra", V.varga_dignity("Ra", 10, d1), "D9"),
                                    V.vishwa("Ra", V.varga_dignity("Ra", 0, d1), "D9")), (20, 10))
    c.eq("hora special (Ju in Sun's hora of Ar)", V.vishwa("Ju", V.varga_dignity("Ju", 4, dict(d1, Ju=0, Su=0)), "D2",
                                                           5.0, hora_special=True), 20)
    c.done()


# =============================================================================================
# graha-ext dump section (vargas.md §1.5.5)
# =============================================================================================


def _case(jd, lat=28.6139, lon=77.209, calc=None):
    c = {"id": "e7a", "jd_ut": jd, "lat": lat, "lon": lon, "alt": 0.0, "tz_offset_hours": 5.5,
         "delta_t": swe.deltat(jd)}
    if calc is not None:
        c["dump_settings"] = {"calc": calc}
    return c


def test_graha_ext_section():
    """V §1.5.5 shape and order; values equal the pure functions; VARIANTS; an unimplemented leaf nulls the section."""
    c = Checker("graha-ext section")
    c.eq("registry entry", dump_registry.EXTERNAL["graha-ext"], [("dignity", "graha_ext")])
    c.eq("VARIANTS leaves", dg.VARIANTS["graha-ext"], sorted([
        "core.grahaYuddha.maxSeparationDeg", "core.grahaYuddha.victorRule", "core.grahaYuddha.venusAlwaysWins",
        "core.grahaYuddha.excludeCombust", "jaimini.dignity.nodeScheme", "jaimini.dignity.relationshipMode",
        "jaimini.dignity.exaltationScope", "core.combustion.useRetrogradeOrbs", "core.combustion.saturnOrb"] +
        ["core.combustion.orbs.%s.%s" % (p, m) for p in ("Mo", "Ma", "Me", "Ju", "Ve")
         for m in ("direct", "retrograde")]))
    externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    jd = swe.julday(2023, 3, 2, 12.0)
    out = dump.dump_case(_case(jd), externals, dump.core_variants())
    g = out["graha-ext"]
    c.eq("keys", list(g), ["vargaDignity", "yuddha", "yuddhaExcluded", "combustionOrbs"])
    c.eq("graha order", list(g["vargaDignity"]), dg.NINE)
    c.eq("varga order", list(g["vargaDignity"]["Su"]), V.SHODASHAVARGA)
    c.eq("record keys", list(g["vargaDignity"]["Su"]["D1"]),
         ["sign", "lord", "inExaltSign", "inDebilSign", "inMtSign", "inOwnSign", "naisargika", "tatkalika",
          "compound", "partition", "display"])
    c.eq("war keys", list(g["yuddha"][0]), ["a", "b", "separationDeg", "latA", "latB", "magA", "magB", "winner",
                                             "loser", "rule"])
    c.eq("wars (YD-3 + YD-4 instant)", [(w["a"], w["b"], w["winner"]) for w in g["yuddha"]],
         [("Me", "Sa", "Sa"), ("Ju", "Ve", "Ve")])
    c.eq("vargas core key agrees", all(g["vargaDignity"][p][v]["sign"] == out["vargas"][v][p]
                                       for p in dg.NINE for v in V.SHODASHAVARGA), True)
    c.eq("latitudes are the dump's bodies", [(w["latA"], w["latB"]) for w in g["yuddha"]],
         [(out["bodies"][w["a"]]["lat"], out["bodies"][w["b"]]["lat"]) for w in g["yuddha"]])
    # V §1.5.5: the section's magnitudes are the app SE build's pheno_ut at the case instant and ΔT
    case = _case(jd)
    app = dg.app_build_magnitudes(case["jd_ut"], case["delta_t"])
    c.eq("magnitudes are the app SE build's", [(w["magA"], w["magB"]) for w in g["yuddha"]],
         [(app[w["a"]], app[w["b"]]) for w in g["yuddha"]])
    # The two SE builds compute the same physical quantity: they differ only by library-version noise (measured
    # <= 2.9e-5 mag; V §12 item 15). 1e-4 bounds that noise; it is not a cross-check tolerance.
    swe.set_delta_t_userdef(case["delta_t"])
    try:
        own = {p: dg.magnitude(jd, p) for p in dg.STAR}
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    c.eq("app build vs pyswisseph: library noise only", [p for p in dg.STAR if not abs(app[p] - own[p]) < 1e-4], [])
    # Published magnitudes at this instant (YD-3 Ju -2.1, Ve -3.9; YD-4 Me -0.6, Sa 0.8; printed to 0.1 mag from the
    # almanacs' own models): within 0.1 mag, and the same brightness order in each war.
    for p, pub in (("Ju", -2.1), ("Ve", -3.9), ("Me", -0.6), ("Sa", 0.8)):
        c.eq("published %s %.1f (app build %.3f)" % (p, pub, app[p]), abs(app[p] - pub) < 0.1, True)
    c.eq("brighter: Me over Sa, Ve over Ju", (app["Me"] < app["Sa"], app["Ve"] < app["Ju"]), (True, True))
    c.eq("JSON round trip", json.loads(json.dumps(g)), g)
    # a declared patch is honoured; an undeclared leaf nulls the section (never computed with the default rule)
    out = dump.dump_case(_case(jd, calc={"core": {"grahaYuddha": {"excludeCombust": True}}}), externals,
                         dump.core_variants())
    c.eq("excludeCombust patch", ([(w["a"], w["b"]) for w in out["graha-ext"]["yuddha"]],
                                  [(x["a"], x["b"], x["reason"]) for x in out["graha-ext"]["yuddhaExcluded"]]),
         ([("Ju", "Ve")], [("Me", "Sa", "combust")]))
    out = dump.dump_case(_case(jd, calc={"core": {"combustion": {"measure": "kalamsha"}}}), externals,
                         dump.core_variants())
    c.eq("unimplemented leaf -> null", out["graha-ext"], None)
    # every variant file patch of this unit is implemented (oracle/variants/{yuddha,vargas}.json)
    for name in ("yuddha.json", "vargas.json"):
        with open(os.path.join(_vec.ORACLE, "variants", name), encoding="utf-8") as f:
            vf = json.load(f)
        c.eq("%s sections" % name, vf["sections"], ["graha-ext"])
        leaves = sorted({p for patch in vf["patches"] for p in dump_settings.leaf_paths(patch)})
        c.eq("%s leaves implemented" % name, [x for x in leaves if x not in dg.VARIANTS["graha-ext"]], [])
        for i, patch in enumerate(vf["patches"]):
            with dump_settings.case_scope({"dump_settings": {"calc": patch}}):
                dg.graha_settings()  # every patch value validates
    c.eq("yuddha.json has 48 patches", len(json.load(open(os.path.join(_vec.ORACLE, "variants", "yuddha.json"),
                                                          encoding="utf-8"))["patches"]), 48)
    c.done()


def test_shim_names():
    """dignity_jaimini re-exports dignity and jaimini by name: no E7a name may shadow a jaimini name, except VARIANTS,
    which dump.py requires in BOTH modules (graha-ext here, jaimini2-ext there; see the report's Requests)."""
    c = Checker("dignity/jaimini name clashes")
    clash = [n for n, v in vars(dg).items() if not (n.startswith("__") and n.endswith("__"))
             and n in vars(jaimini) and vars(jaimini)[n] is not v]
    c.eq("only VARIANTS", clash, ["VARIANTS"])
    c.done()


def test_every_external_vector_checked():
    """Every record of test/fixtures/external/E7a.json is exercised by a test above (run last)."""
    c = Checker("E7a fixture coverage")
    c.eq("vector count", len(FIX["vectors"]), 31)
    c.eq("unchecked", sorted(set(VEC) - SEEN), [])
    c.done()
