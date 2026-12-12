"""Oracle tests for oracle/py/strength_ext.py ("strength-ext" dump section) against the spec test vectors.

Sources: docs/spec/strength.md (S), docs/spec/vargas.md (V), docs/spec/jaimini-misc.md (JM).
Run: python -I -m pytest oracle/tests/test_strength_ext.py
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
import re
import subprocess
import sys
import tempfile

import _vec
from _vec import Checker, SIGNS, sign_dms

import swisseph as swe
import astro
import compare
import dignity_jaimini as dj
import strength as S
import strength_ext as X
import test_strength as TS  # spec parsers + VECTOR_SETTINGS of the B12.2 vectors

SPEC_S = _vec.read_spec("strength.md")
SPEC_V = _vec.read_spec("vargas.md")
SPEC_J = _vec.read_spec("jaimini-misc.md")
SEVEN = X.SEVEN
ARCSEC = 1.0 / 3600.0
PY = sys.executable


def _cells(ln):
    return [c.strip() for c in ln.strip().strip("|").split("|")]


# =============================================================================================
# S §B9 Bhava bala — B12.2 V1 and V2 tables
# =============================================================================================


def _bhava_table(tag):
    lines = TS.section(r"^Bhava bala \(%s;" % tag, r"^####")
    period = re.search(r"birth-time class = (\w+)", lines[0]).group(1)
    rows = []
    for ln in lines:
        c = _cells(ln)
        if len(c) == 10 and re.fullmatch(r"\d+", c[0]):
            rows.append(c)
    assert len(rows) == 12, tag
    return period, rows


def _bhava_for(tag, settings, shadbala_settings=None):
    case = TS.parse_full_chart(tag)[0]
    inp = S.chart_inputs(case, settings)
    comps, _ = S.shadbala_from_inputs(inp, shadbala_settings)
    totals = {p: comps[p]["total"] for p in SEVEN}
    period = X.birth_period(case["jd_ut"], inp["sunrise"], inp["sunset"], inp["next_sunrise"])
    madhyas = X.porphyry_madhyas(case["jd_ut"], case["lat"], case["lon"])
    return period, X.bhava_bala_from(madhyas, inp["sid"], inp["asc"], inp["mc"], totals, S.natures(inp["sid"]),
                                     period)


def test_B12_2_bhava_bala_V1_V2():
    """Printed rows with the B12.2 changed Bhava-bala cells replaced (DEFAULT moonMode alwaysBenefic); with
    moonMode = byNature (the pre-E7b default) the printed rows hold unchanged."""
    c = Checker("S B12.2 bhava bala V1/V2")
    for tag in ("V1", "V2"):
        exp_period, printed = _bhava_table(tag)
        for settings, sb, label in ((TS.VECTOR_SETTINGS, None, "vector settings"), (None, None, "DEFAULT"),
                                    (TS.VECTOR_SETTINGS, TS.PRE_E7B_MOON, "byNature")):
            rows = TS.expected_bhava_rows(tag, printed, sb is not None)
            period, got = _bhava_for(tag, settings, sb)
            c.eq("%s %s birth period" % (tag, label), period, exp_period)
            for r, g in zip(rows, got):
                h = "%s %s bhava %s" % (tag, label, r[0])
                c.close(h + " madhya", g["madhya"], float(r[1]), 6e-5, angle=True)
                c.eq(h + " sign#", g["sign"] + 1, int(r[2]))
                c.eq(h + " dig class", g["dig_class"], r[3])
                for k, col in (("adhipati", 4), ("dig", 5), ("drishti", 6), ("occupation", 7),
                               ("day_night", 8), ("total", 9)):
                    c.close("%s %s" % (h, k), g[k], float(r[col].replace("+", "")), 0.01)
    c.done()


def test_bhava_helpers():
    """S §B9.1/B9.3/B9.4 edge rules (sign-class boundaries, spans, periods)."""
    c = Checker("S B9 bhava helpers")
    for lon, cls in ((240.0, "nara"), (254.9999, "nara"), (255.0, "chatushpada"), (270.0, "chatushpada"),
                     (284.9999, "chatushpada"), (285.0, "jalachara"), (330.0, "jalachara"), (90.0, "keeta"),
                     (210.0, "keeta"), (0.0, "chatushpada"), (30.0, "chatushpada"), (120.0, "chatushpada"),
                     (60.0, "nara"), (150.0, "nara"), (180.0, "nara"), (300.0, "nara")):
        c.eq("dig class %r" % lon, X.dig_class(lon), cls)
    c.eq("span wrap in", X.in_span(1.0, 350.0, 20.0), True)
    c.eq("span start inclusive", X.in_span(350.0, 350.0, 20.0), True)
    c.eq("span end exclusive", X.in_span(20.0, 350.0, 20.0), False)
    # B9.4 (E7b): |t - event| < twilightMinutes (strict); no test against a missing next sunrise
    sr, ss, nsr = 100.0, 100.5, 101.0
    m = 1.0 / 1440.0
    for t, e in ((sr, "twilight"), (sr + 23.99 * m, "twilight"), (sr + 24.01 * m, "day"), (ss - 24.01 * m, "day"),
                 (ss - 23.99 * m, "twilight"), (ss + 23.99 * m, "twilight"), (ss + 24.01 * m, "night"),
                 (nsr - 24.01 * m, "night"), (nsr - 23.99 * m, "twilight")):
        c.eq("period %+.2f min" % ((t - sr) * 1440), X.birth_period(t, sr, ss, nsr, 24), e)
    c.eq("exactly 24 min after sunrise is not twilight", X.birth_period(24 * m, 0.0, 0.5, 1.0, 24), "day")
    c.eq("no next sunrise: not tested", X.birth_period(nsr - 23.99 * m, sr, ss, None, 24), "night")
    c.eq("twilightMinutes 60", X.birth_period(sr + 59.99 * m, sr, ss, nsr, 60), "twilight")
    for per, sg, e in (("day", 2, 15.0), ("day", 0, 0.0), ("night", 0, 15.0), ("night", 11, 0.0),
                       ("day", 11, 0.0), ("twilight", 11, 15.0), ("twilight", 6, 0.0), ("twilight", 8, 15.0)):
        c.eq("day/night %s %d" % (per, sg), X.day_night_points(per, sg), e)
    c.done()


# =============================================================================================
# S §B8 Ishta / Kashta — B12.2 V1..V5 rows (geometric) and the bphsRashmi table
# =============================================================================================


def test_B8_ishta_kashta():
    c = Checker("S B8 ishta/kashta V1-V5 + bphsRashmi")
    for tag in ("V1", "V2", "V3", "V4", "V5"):
        case, _inputs, comps, _d, _sv = TS.parse_full_chart(tag)
        comps = TS.expected_cells(tag, comps, False)
        for settings, label in ((TS.VECTOR_SETTINGS, "vector"), (None, "DEFAULT")):
            got = X.ishta_kashta_all(S.chart_inputs(case, settings))
            for i, p in enumerate(SEVEN):
                for k in ("ishta", "kashta"):
                    c.close("%s %s %s %s" % (tag, label, p, k), got[p][k], comps[k][i], 0.01)
    rows = _vec.md_table_after(SPEC_S, "Vectors for `\"bphsRashmi\"`")
    for r in rows:
        tag = r[0]
        case = TS.parse_full_chart(tag)[0]
        inp = S.chart_inputs(case, TS.VECTOR_SETTINGS)
        got = X.ishta_kashta_all(inp, "bphsRashmi")
        c.close(tag + " C(Sun)", X.fold(inp["trop"]["Su"] + 90.0) / 3.0, float(r[1]), 1e-4)
        c.close(tag + " C(Moon)", X.fold(inp["sid"]["Mo"] - inp["sid"]["Su"]) / 3.0, float(r[2]), 1e-4)
        c.close(tag + " C(Sun) = stale table", float(r[1]), TS.STALE_C[tag][1], 1e-4)
        c.close(tag + " C(Moon) = stale table", float(r[2]), TS.STALE_C[tag][2], 1e-4)
        for k, col in (("ishta", 3), ("kashta", 4)):
            for p, v in zip(SEVEN, r[col].split()):
                c.close("%s rashmi %s %s" % (tag, p, k), got[p][k], float(v), 0.0051)
    c.done()


# =============================================================================================
# S §A4-A6 via the ext section — AV-V1 / AV-V2 (A8.7)
# =============================================================================================


def test_A8_7_reduced_rows_and_pindas_through_ext():
    c = Checker("S A8.7 reduced BAV + pindas (ext)")
    for tag, vtag in (("AV-V1", "V1"), ("AV-V2", "V2")):
        signs, rows = TS._av_vector(tag)
        case = TS.parse_full_chart(vtag)[0]
        got = X.strength_ext(case)["ashtakavarga_reduced"]
        for p in SEVEN:
            c.eq("%s %s trikona" % (tag, p), got["trikona"][p], rows[p + " after trikona"][0])
            c.eq("%s %s ekadhipatya" % (tag, p), got["ekadhipatya"][p], rows[p + " after ekadhipatya"][0])
            pin = got["pinda"][p]
            c.eq("%s %s pinda" % (tag, p), [pin["rasi"], pin["graha"], pin["shodhya"]],
                 rows[p + " after ekadhipatya"][1])
    # PVR Chart 7 published pindas (A8.2) and Mercury example 43 (A8.4) through the same functions
    res = S.ashtakavarga_full(TS.CHART7)
    for p in SEVEN:
        c.eq("A8.2 Chart 7 %s pindas" % p, res["pindas"][p], TS.CH7_PINDAS[p])
    red = S.trikona_shodhana([7, 4, 7, 4, 4, 3, 4, 4, 4, 3, 6, 4])
    c.eq("A8.4 Ex40 trikona", red, [3, 1, 3, 0, 0, 0, 0, 0, 0, 0, 2, 0])
    occ = S.occupied_signs(TS.CHART6)
    eka = S.ekadhipatya_shodhana(red, occ)
    c.eq("A8.4 Ex41 ekadhipatya", eka, red)
    c.eq("A8.4 Ex43 pindas", S.pindas(eka, TS.CHART6), (77, 75, 152))
    c.done()


# =============================================================================================
# V §7 Vimshopaka — W1..W9 and chart invariants
# =============================================================================================

REL = {"own": X.OWN, "adhimitra": dj.GREAT_FRIEND, "mitra": dj.FRIEND, "sama": dj.NEUTRAL, "shatru": dj.ENEMY,
       "adhishatru": dj.GREAT_ENEMY}


def test_V7_vimshopaka_vectors():
    c = Checker("V 11.3 vimshopaka W1-W9")
    for sc in X.SCHEMES:
        c.close("weights %s total" % sc, sum(X.VIMSHOPAKA_WEIGHTS[sc].values()), 20.0, 1e-12)
    c.close("weights chapter6Order total", sum(X.SAPTAVARGA_CHAPTER6.values()), 20.0, 1e-12)
    # V §7.1 table parsed from the spec (column order Shad, Sapta(santhanam), Sapta(ch6), Dasa, Shodasa)
    cols = [("shadvarga", None), ("saptavarga", "santhanamTable"), ("saptavarga", "chapter6Order"),
            ("dasavarga", None), ("shodasavarga", None)]
    for r in _vec.md_table_after(SPEC_V, "### 7.1 Scheme membership"):
        if not re.fullmatch(r"D\d+", r[0]):
            continue
        for (sc, sw), cell in zip(cols, r[1:6]):
            w = X.scheme_weights(sc, sw or "santhanamTable")
            c.eq("V7.1 %s %s %s" % (r[0], sc, sw), w.get(r[0]), None if cell == "–" else float(cell))

    def rel(scheme, default, sw="santhanamTable", **over):
        return {v: REL[over.get(v, default)] for v in X.scheme_weights(scheme, sw)}

    w1 = dict(D1="adhimitra", D2="adhishatru", D3="adhimitra", D9="adhimitra", D12="adhimitra", D30="own")
    c.close("W1", X.vimshopaka_from_relations("shadvarga", rel("shadvarga", "own", **w1)), 16.8, 1e-9)
    for sc in X.SCHEMES:
        c.close("W2 " + sc, X.vimshopaka_from_relations(sc, rel(sc, "own")), 20.0, 1e-9)
        c.close("W3 " + sc, X.vimshopaka_from_relations(sc, rel(sc, "adhishatru")), 5.0, 1e-9)
    c.close("W4", X.vimshopaka_from_relations("saptavarga", rel("saptavarga", "sama", D7="own")), 10.5, 1e-9)
    c.close("W5", X.vimshopaka_from_relations("saptavarga", rel("saptavarga", "sama", "chapter6Order", D7="own"),
                                              "chapter6Order"), 11.25, 1e-9)
    c.close("W6", X.vimshopaka_from_relations("saptavarga", rel("saptavarga", "shatru", D9="own")), 8.625, 1e-9)
    c.close("W7", X.vimshopaka_from_relations("saptavarga", rel("saptavarga", "shatru", "chapter6Order", D9="own"),
                                              "chapter6Order"), 9.925, 1e-9)
    c.close("W8", X.vimshopaka_from_relations("dasavarga", rel("dasavarga", "mitra", D60="own")), 16.25, 1e-9)
    c.close("W9", X.vimshopaka_from_relations("shodasavarga", rel("shodasavarga", "sama", D1="own", D9="adhimitra",
                                                                  D60="adhishatru")), 11.95, 1e-9)
    # Chart-level: range [5, 20] and an independent recomputation for V1 (relations from strength.py's
    # B0.2 natural table + temporary relation, a second implementation of the panchadha relation)
    case = TS.parse_full_chart("V1")[0]
    ext = X.strength_ext(case)
    lons = {p: astro.body(case["jd_ut"], p)["lon"] for p in SEVEN}
    d1 = {p: S.sign_of(lons[p]) for p in SEVEN}
    pts = {2: 18.0, 1: 15.0, 0: 10.0, -1: 7.0, -2: 5.0}
    for sc in X.SCHEMES:
        for p in SEVEN:
            v = ext["vimshopaka"][sc][p]
            c.eq("V1 %s %s in [5,20]" % (sc, p), 5.0 - 1e-12 <= v <= 20.0 + 1e-12, True)
            tot = 0.0
            for vg, w in X.VIMSHOPAKA_WEIGHTS[sc].items():
                lord = X.LORD[X.V.varga_sign(lons[p], vg)]
                vis = 20.0 if lord == p else pts[S.compound_relation(p, lord, d1[p], d1[lord])]
                tot += w * vis / 20.0
            c.close("V1 %s %s recomputed" % (sc, p), v, tot, 1e-9)
    c.done()


# =============================================================================================
# S §B0.4 / JM §4.2 drishti values; drishti matrix
# =============================================================================================


def _drishti_table(heading, end):
    out = []
    for ln in TS.section(heading, end):
        c = _cells(ln)
        if len(c) == 5 and re.fullmatch(r"[\d.]+", c[0]):
            out.append([float(x) for x in c])
    return out


def test_drishti_values():
    c = Checker("S B12.1/B12.1b + JM T-SD drishti")
    cols = ((1, ("Su", "Mo", "Me", "Ve")), (2, ("Ma",)), (3, ("Ju",)), (4, ("Sa",)))
    t1 = _drishti_table(r"^Drishti D\(a, aspecting planet\)", r"^#### B12.1b")
    t2 = _drishti_table(r"^#### B12.1b", r"^#### B12.1c")
    c.eq("B12.1 rows", len(t1), 33)
    c.eq("B12.1b rows", len(t2), 28)
    for row in t1:
        for col, ps in cols:
            for p in ps:
                c.close("B12.1 a=%g %s" % (row[0], p), X.drishti_value(row[0], p), row[col], 1e-4)
    for row in t2:
        for col, ps in cols:
            for p in ps:
                c.close("B12.1b a=%g %s" % (row[0], p), X.drishti_value(row[0], p, "bphsVerse"), row[col], 1e-4)
    # JM T-SD uses the JM §4.2 half-open-at-the-bottom bands (lo, hi]
    rows = _vec.md_table_after(SPEC_J, "### T-SD: Sputa drishti")
    c.eq("T-SD rows", len(rows), 22)
    for r in rows:
        a = float(r[0])
        for col, ps in cols:
            for p in ps:
                c.close("T-SD a=%g %s" % (a, p), X.drishti_value(a, p, "bphsVerse", "upper"), float(r[col]), 1e-9)
    c.done()


def test_drishti_matrix_against_drik_bala():
    """The matrix must reproduce S §B6 Drik bala of V1..V5 (weights 1 for Ju/Me, 1/4 others)."""
    c = Checker("S B6 drik from drishti matrix")
    for tag in ("V1", "V2", "V3", "V4", "V5"):
        case, _i, comps, _d, _s = TS.parse_full_chart(tag)
        ext = X.strength_ext(case)
        nat = S.natures(S.chart_inputs(case)["sid"])
        m = ext["drishti_virupas"]
        c.eq(tag + " shape", (sorted(m), sorted(m["Su"])), (sorted(SEVEN), sorted(X.POINTS)))
        for i, p in enumerate(SEVEN):
            drik = sum(nat[y] * (1.0 if y in ("Ju", "Me") else 0.25) * m[y][p] for y in SEVEN if y != p)
            c.close("%s drik %s" % (tag, p), drik, comps["drik"][i], 0.01)
            c.eq("%s self %s" % (tag, p), m[p][p], 0.0)
    c.done()


# =============================================================================================
# JM §5 rasi drishti, §11 avasthas, §10.2 tara
# =============================================================================================


def test_rasi_drishti():
    c = Checker("JM §5 / T-RD rasi drishti (ext)")
    case = TS.parse_full_chart("V2")[0]
    rd = X.strength_ext(case)["rasi_drishti"]
    for r in _vec.md_table_after(SPEC_J, "Complete table (SCRIPT-generated"):
        s = SIGNS.index(r[0])
        exp = {SIGNS.index(x.strip()) for x in r[1].split(",")}
        c.eq("table %s" % r[0], {t for t in range(12) if rd["signs"][s][t]}, exp)
    for a, b, e in (("Ar", "Ta", False), ("Ta", "Ar", False), ("Ta", "Ge", False), ("Le", "Cn", False),
                    ("Le", "Ar", True), ("Ge", "Ge", False), ("Pi", "Ge", True)):
        c.eq("T-RD %s->%s" % (a, b), rd["signs"][SIGNS.index(a)][SIGNS.index(b)], e)
    c.eq("symmetric", all(rd["signs"][a][b] == rd["signs"][b][a] for a in range(12) for b in range(12)), True)
    c.eq("3 per sign", [sum(r) for r in rd["signs"]], [3] * 12)
    va = X.strength_ext(case)["vargas_all"]["D1"]
    for a in X.POINTS:
        for b in X.POINTS:
            c.eq("bodies %s->%s" % (a, b), rd["bodies"][a][b], rd["signs"][va[a]][va[b]])
    c.done()


def test_avasthas():
    c = Checker("JM T-AV avasthas")
    for r in _vec.md_table_after(SPEC_J, "Baladi:"):
        lam = r[0]
        m = re.search(r"\((\d+)\)", lam)
        lon = float(m.group(1)) if m else float(lam)
        c.eq("baladi %s" % lam, X.baladi(lon), r[1].split()[0].upper())
    # jagradadi on the JM end-to-end charts (positions are sunrise-independent)
    charts = {"C-A": (swe.julday(1947, 8, 14, 18.5), 28.6139, 77.2090),
              "C-C": (swe.julday(2000, 1, 1, 12.0), 51.5074, -0.1278)}
    exp = {"C-A": {"Mo": "JAGRAT", "Su": "SWAPNA", "Me": "SUSHUPTI", "Ve": "SUSHUPTI", "Sa": "SUSHUPTI"},
           "C-C": {"Sa": "SUSHUPTI"}}
    exp_baladi = {"C-A": dict(Su="BALA", Mo="MRITA", Ma="KUMARA", Me="YUVA", Ju="MRITA", Ve="KUMARA", Sa="KUMARA")}
    for name, (jd, lat, lon) in charts.items():
        av = X.strength_ext({"id": name, "jd_ut": jd, "lat": lat, "lon": lon, "alt": 0.0})["avasthas"]
        for p, e in exp[name].items():
            c.eq("%s jagradadi %s" % (name, p), av["jagradadi"][p], e)
        for p, e in exp_baladi.get(name, {}).items():
            c.eq("%s baladi %s" % (name, p), av["baladi"][p], e)
    signs = {"Su": 4, "Mo": 1, "Ma": 0, "Me": 5, "Ju": 8, "Ve": 6, "Sa": 10}
    c.eq("T-DG-03 ME Vi15 JAGRAT", X.jagradadi("Me", 165.0, dict(signs, Me=5)), "JAGRAT")
    c.eq("MO Ta20 (MT) JAGRAT", X.jagradadi("Mo", 50.0, dict(signs, Mo=1)), "JAGRAT")
    c.eq("MO Ta1 (exalted) JAGRAT", X.jagradadi("Mo", 31.0, dict(signs, Mo=1)), "JAGRAT")
    c.eq("SA Ar debilitated SUSHUPTI", X.jagradadi("Sa", 5.0, dict(signs, Sa=0)), "SUSHUPTI")
    full = dict(signs, Ra=3, Ke=9)
    c.eq("RA Cn (no dignity) undefined", X.jagradadi("Ra", 100.0, full), None)
    c.eq("RA Ta exalted (bphs47) JAGRAT", X.jagradadi("Ra", 40.0, dict(full, Ra=1)), "JAGRAT")
    c.eq("KE Ta debilitated SUSHUPTI", X.jagradadi("Ke", 40.0, dict(full, Ke=1)), "SUSHUPTI")
    c.done()


def test_tara():
    c = Checker("JM T-NK tara")
    names = ["Janma", "Sampat", "Vipat", "Kshema", "Pratyari", "Sadhana", "Naidhana", "Mitra", "Parama Mitra"]
    for n in range(1, 28):
        c.eq("janma 1 -> %d" % n, X.tara(0, n - 1), (n - 1) % 9 + 1)
    c.eq("named 10 Janma", names[X.tara(0, 9) - 1], "Janma")
    c.eq("named 18 Parama Mitra", names[X.tara(0, 17) - 1], "Parama Mitra")
    c.eq("24 -> 4 Mitra", names[X.tara(23, 3) - 1], "Mitra")
    c.eq("8 -> 6 Mitra", names[X.tara(7, 5) - 1], "Mitra")
    c.eq("15 -> 1 Pratyari", names[X.tara(14, 0) - 1], "Pratyari")
    case = TS.parse_full_chart("V1")[0]
    ext = X.strength_ext(case)
    c.eq("Moon tara is Janma", ext["tara"]["Mo"], 1)
    c.done()


# =============================================================================================
# JM §8 special lagnas (composition), §7 upapada, §6 karakas, V §11.2 vargas_all
# =============================================================================================

UPPER10 = S._settings({"sunrise.definition": "upperLimbRefracted", "sunrise.pressureHPa": 1013.25,
                       "sunrise.temperatureC": 10.0})   # JM §13 end-to-end convention
CHARTS = {
    "C-A": (swe.julday(1947, 8, 14, 18.5), 28.6139, 77.2090),
    "C-B": (swe.julday(1990, 6, 15, 5.0), 19.0760, 72.8777),
    "C-C": (swe.julday(2000, 1, 1, 12.0), 51.5074, -0.1278),
}


def test_special_lagnas_upapada_karakas_end_to_end():
    c = Checker("JM C-A/C-B/C-C special lagnas, UL, karakas (ext)")
    exp_sl = {"C-A": ("Ar", "Ta 25°17′19″", "Vi 22°40′01″"), "C-B": ("Aq", "Ta 29°04′50″", "Ge 27°02′25″"),
              "C-C": ("Ta", "Pi 15°51′56″", "Cn 15°42′14″")}
    exp_k8 = {"C-A": "SU AK, JU AmK, RA BK, VE MK, SA PiK, ME PK, MA GK, MO DK",
              "C-B": "VE AK, JU AmK, MO BK, MA MK, RA PiK, ME PK, SA GK, SU DK",
              "C-C": "MO AK, RA AmK, SA BK, SU MK, ME PiK, VE PK, MA GK, JU DK"}
    exp_k7 = {"C-A": "SU AK, JU AmK, VE BK, SA MK, ME PK, MA GK, MO DK",
              "C-C": "MO AK, SA AmK, SU BK, ME MK, VE PK, MA GK, JU DK"}
    for name, (jd, lat, lon) in CHARTS.items():
        astro.init()
        lons = {p: astro.body(jd, p)["lon"] for p in X.NINE}
        asc = astro.lagna(jd, lat, lon)
        sl = X.special_lagnas(jd, lons, asc, S.vedic_day_at(jd, lat, lon, UPPER10))
        vl, sree, pp = exp_sl[name]
        c.eq(name + " varnada", SIGNS[sl["varnada"]], vl)
        c.close(name + " sree", sl["sree"], sign_dms(sree), 2 * ARCSEC, angle=True)
        c.close(name + " pranapada", sl["pranapada"], sign_dms(pp), 2 * ARCSEC, angle=True)
        ext = X.strength_ext({"id": name, "jd_ut": jd, "lat": lat, "lon": lon, "alt": 0.0})
        c.close(name + " ext sree", ext["special_lagnas"]["sree"], sign_dms(sree), 2 * ARCSEC, angle=True)
        c.eq(name + " ext varnada", SIGNS[ext["special_lagnas"]["varnada"]], vl)
        k8 = {p.upper(): k for k, p in ext["karakas"]["eight"].items() if p}
        c.eq(name + " karakas eight", ", ".join("%s %s" % (p, k) for p, k in sorted(k8.items())),
             ", ".join(sorted(x.strip() for x in exp_k8[name].split(","))))
        if name in exp_k7:
            k7 = {p.upper(): k for k, p in ext["karakas"]["sevenNoPitri"].items() if p}
            c.eq(name + " karakas sevenNoPitri", ", ".join("%s %s" % (p, k) for p, k in sorted(k7.items())),
                 ", ".join(sorted(x.strip() for x in exp_k7[name].split(","))))
        mp = ext["karakas"]["sevenMatruPutraSame"]
        c.eq(name + " sevenMatruPutraSame keys", list(mp), ["AK", "AmK", "BK", "MK/PK", "PiK", "GK", "DK"])
        # sevenMatruPutraSame = same 7-planet ranking as sevenNoPitri with names re-labelled (JM §6.1)
        np_ = ext["karakas"]["sevenNoPitri"]
        c.eq(name + " sevenMatruPutraSame ranking", list(mp.values()), list(np_.values()))
        # UL = A12 of AR-02 / AR-04 / AR-05 (printed for parashariSingle; the DEFAULT pvrStrength co-lord
        # gives the same padas for these three charts)
        c.eq(name + " UL (twelfth)", SIGNS[ext["upapada"]], {"C-A": "Le", "C-B": "Ar", "C-C": "Ta"}[name])
    c.done()


def test_special_lagnas_polar_availability():
    """JM §8.7 (ghatiUnit civil24min): varnada and pranapada need only day.flags.ishta (a sunrise, and the birth
    before the next sunrise or sunrise + 1 d), not a sunset or next sunrise. Instants: E7b.json PO-01..03 (Tromsø)."""
    c = Checker("JM §8.7 special lagnas availability (ext)")
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E7b.json"), encoding="utf-8") as f:
        vec = {v["id"]: v for v in json.load(f)["vectors"]}
    ul = {"sunrise.definition": "upperLimbRefracted"}
    for vid, sets, defined in (("E7b-PO-01", ul, True), ("E7b-PO-02", ul, True), ("E7b-PO-03", ul, False),
                               ("E7b-PO-01", None, False)):
        i = vec[vid]["input"]
        case = {"id": vid, "jd_ut": i["tJdUt"], "lat": i["lat"], "lon": i["lon"], "alt": 0.0, "tz_offset_hours": 1.0}
        sl = X.strength_ext(case, sets)["special_lagnas"]
        label = "%s %s" % (vid, "upperLimb" if sets else "DEFAULT")
        c.eq(label + " varnada defined", sl["varnada"] is not None, defined)
        c.eq(label + " pranapada defined", sl["pranapada"] is not None, defined)
        c.eq(label + " sree always", sl["sree"] is not None, True)
        day = S.vedic_day_at(i["tJdUt"], i["lat"], i["lon"], S._settings(sets), 0)
        c.eq(label + " = day.flags.ishta", day["flags"]["ishta"], defined)
    c.done()


def test_vargas_all_cosby_and_tables():
    c = Checker("V 11.2 Cosby + V tables via vargas_all")
    jd = swe.julday(1937, 7, 12, 5.5)
    ext = X.strength_ext({"id": "cosby", "jd_ut": jd, "lat": 39.95, "lon": -75.1667, "alt": 0.0})
    va = ext["vargas_all"]
    c.eq("keys", list(va), X.ALL_VARGAS)
    c.eq("bodies", sorted(va["D150"]), sorted(X.POINTS))
    printed = "Sg Cn Le Vi Ge Sg Vi Sc Pi Pi Cn Ge Li Cn Le Sc".split()   # D3 erratum corrected (Li -> Le)
    keys = "D1 D2 D3 D4 D7 D9 D10 D12 D16 D20 D24 D27 D30 D40 D45 D60".split()
    for k, e in zip(keys, printed):
        c.eq("Cosby Ju " + k, SIGNS[va[k]["Ju"]], e)
    # bulk Table V1 / V2 rows through the same function the ext section uses
    for heading in ("#### Table V1 — Shodashavarga (defaults)", "#### Table V2 — Extra vargas (defaults)"):
        hdr, rows = _vec.md_table_after(SPEC_V, heading, header=True)
        for r in rows:
            lam = float(r[0])
            got = X.V.vargas_for({"x": lam}, [h for h in hdr if re.fullmatch(r"D\d+", h)])
            for h, cell in zip(hdr, r):
                if re.fullmatch(r"D\d+", h):
                    c.eq("%s %s" % (r[0], h), SIGNS[got[h]["x"]], cell)
    c.done()


# =============================================================================================
# Shape, dump wiring, compare tolerances
# =============================================================================================


def _case(jd, lat, lon, cid="t"):
    swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    return {"id": cid, "jd_ut": jd, "lat": lat, "lon": lon, "alt": 0.0, "tz_offset_hours": 0.0,
            "delta_t": swe.deltat(jd)}


def test_shape_and_dump_wiring():
    c = Checker("strength-ext shape / dump / compare")
    cases = [_case(swe.julday(1947, 8, 14, 18.5), 28.6139, 77.2090, "C-A"),
             _case(swe.julday(2000, 1, 1, 12.0), 23.1765, 75.7885, "V2"),
             _case(swe.julday(2021, 6, 21, 0.0), 78.2, 15.6, "polar"),   # Svalbard midsummer: no sunrise
             _case(swe.julday(2022, 4, 5, 6.0), 51.5074, -0.1278, "V5")]
    by_nature = dict(cases[3], id="V5#ramanAshtami",
                     dump_settings={"calc": {"strength": {"shadbala": {"paksha": {"moonMode": "ramanAshtami"}}}}})
    unimplemented = dict(cases[3], id="V5#bhavaSystem",
                         dump_settings={"calc": {"strength": {"bhavaBala": {"bhavaSystem": "wholeSign"}}}})
    cases += [by_nature, unimplemented]
    tmp = tempfile.mkdtemp()
    cf, of = os.path.join(tmp, "cases.json"), os.path.join(tmp, "py.json")
    with open(cf, "w") as f:
        json.dump(cases, f)
    oracle = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    r = subprocess.run([PY, "-I", os.path.join(oracle, "dump.py"), cf, of], capture_output=True, text=True)
    c.eq("dump exit", r.returncode, 0)
    with open(of) as f:
        dumps = json.load(f)
    byid = {d["id"]: d for d in dumps}
    c.eq("unimplemented leaf: strength-ext null", byid["V5#bhavaSystem"]["strength-ext"], None)
    c.eq("unimplemented leaf: shadbala null", byid["V5#bhavaSystem"]["shadbala"], None)
    c.eq("polar shadbala null", byid["polar"]["shadbala"], None)
    # strength.md B12.2 V5: under ramanAshtami (e = 46.04 < 84, malefic) the Moon's total is 58.6178 virupas higher
    # than under the DEFAULT alwaysBenefic (Kala and Cheshta 29.3089 each)
    c.close("ramanAshtami patch: V5 Mo total", (byid["V5#ramanAshtami"]["shadbala"]["Mo"]["total_rupas"]
                                                - byid["V5"]["shadbala"]["Mo"]["total_rupas"]) * 60.0,
            58.6178, 1e-4)
    for p in SEVEN:
        if p != "Mo":
            c.eq("ramanAshtami patch: V5 %s unchanged" % p, byid["V5#ramanAshtami"]["shadbala"][p],
                 byid["V5"]["shadbala"][p])
    c.eq("ramanAshtami patch: V5 ishta unchanged", byid["V5#ramanAshtami"]["strength-ext"]["ishta_kashta"],
         byid["V5"]["strength-ext"]["ishta_kashta"])
    for d in dumps:
        if d["id"] == "V5#bhavaSystem":
            continue
        se = d.get("strength-ext")
        c.eq(d["id"] + " has strength-ext", isinstance(se, dict), True)
        c.eq(d["id"] + " keys", list(se), ["vimshopaka", "bhava_bala", "ishta_kashta", "ashtakavarga_reduced",
                                           "vargas_all", "avasthas", "tara", "drishti_virupas", "rasi_drishti",
                                           "special_lagnas", "upapada", "karakas"])
        c.eq(d["id"] + " vimshopaka", {k: sorted(v) for k, v in se["vimshopaka"].items()},
             {k: sorted(SEVEN) for k in X.SCHEMES})
        c.eq(d["id"] + " reduced", [len(se["ashtakavarga_reduced"][k]) for k in ("trikona", "ekadhipatya", "pinda")],
             [7, 7, 7])
        c.eq(d["id"] + " vargas", len(se["vargas_all"]), 24)
        c.eq(d["id"] + " rasi signs", [len(x) for x in se["rasi_drishti"]["signs"]], [12] * 12)
        c.eq(d["id"] + " karakas", sorted(se["karakas"]), ["eight", "sevenMatruPutraSame", "sevenNoPitri"])
        if d["id"] == "polar":
            c.eq("polar bhava_bala null", se["bhava_bala"], None)
            c.eq("polar varnada/pranapada null", (se["special_lagnas"]["varnada"], se["special_lagnas"]["pranapada"]),
                 (None, None))
            c.eq("polar ishta null with shadbala (S §B3.0)", se["ishta_kashta"], None)
        else:
            c.eq(d["id"] + " 12 bhavas", len(se["bhava_bala"]["houses"]), 12)
            # dump section == direct call (with the case's delta_t fixed) and bhava adhipati == shadbala total
            for h in se["bhava_bala"]["houses"]:
                tot = d["shadbala"][h["lord"]]["total_rupas"] * 60.0
                c.close(d["id"] + " adhipati", h["adhipati"], tot, 1e-9)
    # compare.py: self-compare clean; perturbations hit the documented tolerance classes
    r = subprocess.run([PY, "-I", os.path.join(oracle, "compare.py"), of, of], capture_output=True, text=True)
    c.eq("self compare exit", r.returncode, 0)
    tol = compare.tolerance
    c.eq("tol madhya", tol(["strength-ext", "bhava_bala", "houses", 0, "madhya"]), (1e-6, True))
    c.eq("tol bhava total", tol(["strength-ext", "bhava_bala", "houses", 3, "total"]), (0.01, False))
    c.eq("tol ishta", tol(["strength-ext", "ishta_kashta", "Su", "ishta"]), (0.01, False))
    c.eq("tol drishti", tol(["strength-ext", "drishti_virupas", "Sa", "As"]), (1e-6, False))
    c.eq("tol sree", tol(["strength-ext", "special_lagnas", "sree"]), (1e-6, True))
    c.eq("tol pranapada", tol(["strength-ext", "special_lagnas", "pranapada"]), (1e-6, True))
    c.eq("tol vimshopaka", tol(["strength-ext", "vimshopaka", "dasavarga", "Ju"]), (1e-9, False))
    b = json.loads(json.dumps(dumps))
    b[1]["strength-ext"]["bhava_bala"]["houses"][0]["total"] += 0.009
    b[1]["strength-ext"]["special_lagnas"]["sree"] += 5e-7
    rep = compare.compare_dumps(dumps, b)
    c.eq("in-tolerance perturbation", rep.total, 0)
    b[1]["strength-ext"]["bhava_bala"]["houses"][0]["total"] += 0.002
    b[1]["strength-ext"]["drishti_virupas"]["Sa"]["As"] += 2e-6
    b[1]["strength-ext"]["vargas_all"]["D150"]["As"] = (b[1]["strength-ext"]["vargas_all"]["D150"]["As"] + 1) % 12
    rep = compare.compare_dumps(dumps, b)
    c.eq("out-of-tolerance perturbation", sorted(rep.by_key),
         sorted(["strength-ext.bhava_bala.houses[*].total", "strength-ext.drishti_virupas.Sa.As",
                 "strength-ext.vargas_all.D150.As"]))
    c.done()
