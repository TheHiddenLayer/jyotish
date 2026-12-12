"""Tests for oracle/py/strength.py against the test vectors in docs/spec/strength.md.

Run: python -I -m pytest oracle/tests/test_strength.py

Large vector tables (B12.1 drishti/ayana, B12.2 V1-V5, A8.7 AV-V1/V2, A1 matrix) are parsed
directly out of strength.md so no hand transcription error can creep in; small tables are inline.
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import os
import re


import swisseph as swe
import strength as S

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))

SPEC = os.path.join(ROOT, "docs", "spec", "strength.md")
with open(SPEC, encoding="utf-8") as fh:
    SPEC_LINES = fh.read().splitlines()

SIGN_ABBR = ["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"]

# Settings with which the spec's COMPUTED full-chart vectors were generated (strength.md B3.3,
# B12.2 "Rahu (true node, sid)"; sunrise = SE default upper limb, rise_trans atpress=0/attemp=0).
VECTOR_SETTINGS = {"nodes.type": "true", "sunrise.definition": "upperLimbRefracted",
                   "sunrise.pressureHPa": 0.0, "sunrise.temperatureC": 0.0}


def cells(line):
    return [c.strip() for c in line.strip().strip("|").split("|")]


def close(a, b, tol):
    return abs(a - b) <= tol


def section(start_pat, end_pat=None):
    """Lines of strength.md from the first line matching start_pat up to end_pat (exclusive)."""
    out, on = [], False
    for ln in SPEC_LINES:
        if not on and re.search(start_pat, ln):
            on = True
        elif on and end_pat and re.search(end_pat, ln):
            break
        if on:
            out.append(ln)
    assert out, start_pat
    return out


# ---------------------------------------------------------------------------
# Part A: Ashtakavarga
# ---------------------------------------------------------------------------

CHART6 = {"Su": 2, "Mo": 11, "Ma": 2, "Me": 2, "Ju": 4, "Ve": 0, "Sa": 4, "La": 5, "Ra": 6, "Ke": 0}
CHART7 = {"Su": 9, "Mo": 0, "Ma": 8, "Me": 8, "Ju": 6, "Ve": 10, "Sa": 0, "La": 7, "Ra": 0, "Ke": 6}
CHART12 = {"Su": 8, "Mo": 9, "Ma": 7, "Me": 8, "Ju": 7, "Ve": 1, "Sa": 11, "La": 5, "Ra": 6, "Ke": 0}


def parse_named_rows(lines, n=12):
    """{first cell: [ints of the next n cells]} for markdown rows of a table."""
    rows = {}
    for ln in lines:
        c = cells(ln)
        if len(c) >= n + 1 and all(re.fullmatch(r"-?\d+", x) for x in c[1:n + 1]):
            rows[c[0].replace("**", "")] = [int(x) for x in c[1:n + 1]]
    return rows


def test_A1_matrix_matches_spec_and_totals():
    lines = section(r"^\| target \| contributor \|", r"^Totals check")
    n = 0
    for ln in lines:
        c = cells(ln)
        if len(c) == 15 and c[1] in S.CONTRIB:
            assert S._BAV_BITS[c[0]][c[1]] == "".join(c[2:14]), (c[0], c[1])
            assert sum(int(x) for x in c[2:14]) == int(c[14])
            n += 1
    assert n == 56
    tbl = S.bav_houses()
    for t in S.PLANETS:
        assert sum(len(v) for v in tbl[t].values()) == S.BAV_TOTALS[t]
    assert sum(S.BAV_TOTALS.values()) == 337


def test_A8_1_chart6_bav_sav_prastara():
    exp = parse_named_rows(section(r"^### A8.1", r"^Prastara for Chart 6"))
    res = S.bav_from_signs(CHART6)
    for t in S.PLANETS:
        assert res["bav"][t] == exp[t], t
    assert res["sav"] == exp["SAV"]
    sun = parse_named_rows(section(r"^\| Sun's Prastara", r"^\| Mercury's Prastara"))
    mer = parse_named_rows(section(r"^\| Mercury's Prastara", r"^### A8.2"))
    for target, exp_p in (("Su", sun), ("Me", mer)):
        p = S.prastara(target, CHART6)
        for i, c in enumerate(S.CONTRIB):
            assert p[i] == exp_p[c], (target, c)


def _chart7_tables():
    lines = section(r"^### A8.2", r"^Published pindas")
    bav_lines, soav_lines, cur = [], [], None
    for ln in lines:
        if ln.startswith("| BAV"):
            cur = bav_lines
        elif ln.startswith("| SoAV"):
            cur = soav_lines
        if cur is not None:
            cur.append(ln)
    return parse_named_rows(bav_lines), parse_named_rows(soav_lines)


CH7_PINDAS = {"Su": (152, 81, 233), "Mo": (85, 55, 140), "Ma": (52, 43, 95), "Me": (95, 33, 128),
              "Ju": (68, 56, 124), "Ve": (154, 54, 208), "Sa": (162, 63, 225)}


def test_A8_2_chart7_bav_soav_pindas():
    bav, soav = _chart7_tables()
    res = S.ashtakavarga_full(CHART7)
    for t in S.PLANETS:
        assert res["bav"][t] == bav[t], t
        assert res["ekadhipatya"][t] == soav[t], t
        assert res["pindas"][t] == CH7_PINDAS[t], (t, res["pindas"][t])
    assert res["sav"] == bav["SAV"]


def _pinda_matches(settings):
    res = S.ashtakavarga_full(CHART7, settings)
    n = 0
    for t in S.PLANETS:
        n += res["pindas"][t][0] == CH7_PINDAS[t][0]
        n += res["pindas"][t][1] == CH7_PINDAS[t][1]
    return n, res


def test_A8_2_sensitivity_grid():
    assert _pinda_matches(None)[0] == 14
    for occ in ("planetsLagnaNodes", "planetsLagna", "planetsNodes", "planetsOnly"):
        n, _ = _pinda_matches({"strength.ashtakavarga.rasiMultiplier.virgo": 6,
                               "strength.ashtakavarga.ekadhipatya.occupants": occ})
        assert n == 8, (occ, n)
    assert _pinda_matches({"strength.ashtakavarga.ekadhipatya.occupants": "planetsNodes"})[0] == 11
    n, res = _pinda_matches({"strength.ashtakavarga.ekadhipatya.equalOneOccupied": "noChange"})
    assert n == 13 and res["pindas"]["Ju"][0] == 92


def test_A8_3_chart12_sav():
    assert S.bav_from_signs(CHART12)["sav"] == [24, 25, 31, 28, 27, 39, 33, 29, 26, 22, 28, 25]


def test_A8_4_mercury_examples_40_41_43():
    row = [7, 4, 7, 4, 4, 3, 4, 4, 4, 3, 6, 4]
    tri = S.trikona_shodhana(row)
    assert tri == [3, 1, 3, 0, 0, 0, 0, 0, 0, 0, 2, 0]
    occ = S.occupied_signs(CHART6)
    assert S.ekadhipatya_shodhana(tri, occ) == tri
    assert S.pindas(tri, CHART6) == (77, 75, 152)


def test_A8_4b_example42():
    def run(ta, li, occ_ta, occ_li):
        row = [0] * 12
        row[1], row[6] = ta, li
        occ = [False] * 12
        occ[1], occ[6] = occ_ta, occ_li
        r = S.ekadhipatya_shodhana(row, occ)
        return r[1], r[6]
    assert run(4, 2, True, True) == (4, 2)
    assert run(4, 2, True, False) == (4, 0)
    assert run(4, 2, False, True) == (2, 2)
    assert run(4, 2, False, False) == (2, 2)
    assert run(2, 2, False, False) == (0, 0)


def test_A8_5_varahamihira_cells():
    for chart, moon_cells, venus_cells in ((CHART6, {3, 5, 7, 10}, {5, 6}),
                                           (CHART7, {4, 5, 7, 8}, {0, 11})):
        a = S.bav_from_signs(chart, "bphs")
        b = S.bav_from_signs(chart, "varahamihira")
        for t in S.PLANETS:
            diff = {i for i in range(12) if a["bav"][t][i] != b["bav"][t][i]}
            want = moon_cells if t == "Mo" else venus_cells if t == "Ve" else set()
            assert diff == want, (t, diff)
        assert sum(b["sav"]) == 337


def test_A8_6_trikona_units():
    vecs = [((0, 3, 5), (0, 3, 5)), ((4, 4, 4), (0, 0, 0)), ((5, 3, 2), (3, 1, 0)),
            ((7, 4, 4), (3, 0, 0)), ((1, 1, 2), (0, 0, 1)), ((2, 9, 9), (0, 7, 7))]
    for inp, out in vecs:
        row = [0] * 12
        row[0], row[4], row[8] = inp
        r = S.trikona_shodhana(row)
        assert (r[0], r[4], r[8]) == out, inp
    row = [0] * 12
    row[8] = 5
    assert S.trikona_shodhana(row)[8] == 5
    assert S.trikona_shodhana(row, "zeroThird")[8] == 0


def test_A8_6_ekadhipatya_units():
    # (Ar, occ, Sc, occ) -> default, subtractOccupied
    vecs = [(3, False, 0, False, (3, 0), (3, 0)), (5, True, 2, True, (5, 2), (5, 2)),
            (4, False, 4, False, (0, 0), (0, 0)), (5, False, 2, False, (2, 2), (2, 2)),
            (5, True, 2, False, (5, 0), (5, 0)), (2, True, 5, False, (2, 2), (2, 3)),
            (3, True, 3, False, (3, 0), (3, 0)), (6, False, 1, True, (1, 1), (5, 1))]
    for ar, oa, sc, os_, d, sub in vecs:
        row = [0] * 12
        row[0], row[7] = ar, sc
        occ = [False] * 12
        occ[0], occ[7] = oa, os_
        r1 = S.ekadhipatya_shodhana(row, occ)
        r2 = S.ekadhipatya_shodhana(row, occ, "subtractOccupied")
        assert (r1[0], r1[7]) == d, (ar, sc)
        assert (r2[0], r2[7]) == sub, (ar, sc)
    row = [0] * 12
    row[3], row[4] = 4, 2
    assert S.ekadhipatya_shodhana(row, [False] * 12)[3:5] == [4, 2]


def _av_vector(tag):
    lines = section(r"^#### %s " % tag, r"^#### AV-V2" if tag == "AV-V1" else r"^---")
    m = re.search(r"Su (\d+), Mo (\d+), Ma (\d+), Me (\d+), Ju (\d+), Ve (\d+), Sa (\d+), "
                  r"Ra (\d+), Ke (\d+), La (\d+)", lines[0])
    keys = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke", "La"]
    signs = {k: int(v) - 1 for k, v in zip(keys, m.groups())}
    rows = {}
    for ln in lines:
        c = cells(ln)
        if len(c) >= 14 and re.fullmatch(r"\d+", c[1]):
            rows[c[0]] = ([int(x) for x in c[1:13]],
                          [int(x) for x in c[14:17] if re.fullmatch(r"\d+", x)])
    return signs, rows


def test_A8_7_real_chart_vectors():
    for tag in ("AV-V1", "AV-V2"):
        signs, rows = _av_vector(tag)
        res = S.ashtakavarga_full(signs)
        var = S.bav_from_signs(signs, "varahamihira")
        for t in S.PLANETS:
            assert res["bav"][t] == rows["BAV " + t][0], (tag, t)
            assert res["trikona"][t] == rows[t + " after trikona"][0], (tag, t)
            assert res["ekadhipatya"][t] == rows[t + " after ekadhipatya"][0], (tag, t)
            assert list(res["pindas"][t]) == rows[t + " after ekadhipatya"][1], (tag, t)
        assert res["sav"] == rows["SAV"][0]
        assert var["sav"] == rows["SAV (bavVariant=varahamihira)"][0]


# ---------------------------------------------------------------------------
# Part B: formula-level unit vectors (B12.1)
# ---------------------------------------------------------------------------

def test_B0_2_natural_table_equals_bphs_rule():
    for a in S.PLANETS:
        for b in S.PLANETS:
            if a != b:
                assert S.natural_relation(a, b) == S.natural_relation_by_rule(a, b), (a, b)


def test_B12_1_drishti():
    lines = section(r"^Drishti D\(a, aspecting planet\)", r"^#### B12.1b")
    n = 0
    for ln in lines:
        c = cells(ln)
        if len(c) == 5 and re.fullmatch(r"[\d.]+", c[0]):
            a = float(c[0])
            for col, pl in ((1, "Su"), (1, "Mo"), (1, "Me"), (1, "Ve"), (2, "Ma"), (3, "Ju"), (4, "Sa")):
                assert close(S.drishti_value(a, pl), float(c[col]), 1e-4), (a, pl)
            n += 1
    assert n == 33


def test_B12_1_uchcha():
    vecs = [("Su", 10, 60), ("Su", 190, 0), ("Su", 100, 30), ("Su", 280, 30), ("Mo", 33, 60),
            ("Mo", 213.5, 0.166667), ("Ma", 298, 60), ("Ma", 0, 39.333333), ("Me", 165, 60),
            ("Me", 345, 0), ("Ju", 95, 60), ("Ju", 275, 0), ("Ve", 357, 60), ("Ve", 2, 58.333333),
            ("Sa", 200, 60), ("Sa", 20, 0)]
    for p, lon, v in vecs:
        assert close(S.uchcha_bala(p, lon), v, 1e-4), (p, lon)


def test_B12_1c_ayana_ramanTable24():
    lines = section(r"^\| trop lon \| delta24", r"^Uchcha bala \(B1.1\)")
    n = 0
    for ln in lines:
        c = cells(ln)
        if re.fullmatch(r"[\d.]+", c[0]):
            lam = float(c[0])
            for col, pl in ((2, "Su"), (2, "Ma"), (2, "Ju"), (2, "Ve"), (3, "Mo"), (3, "Sa"), (4, "Me")):
                assert close(S.ayana_bala(pl, lam), float(c[col]), 1e-4), (lam, pl)
            n += 1
    assert n == 16


def test_B12_1_abda_masa_weekday():
    vecs = [("1918-10-16", 2421883, 714404130044, "Me", "Sa", "Me"),
            ("1951-07-10", 2433838, 714404141999, "Ma", "Su", "Mo"),
            ("1951-07-11", 2433839, 714404142000, "Me", "Me", "Me"),
            ("2000-01-01", 2451545, 714404159706, "Sa", "Me", "Su"),
            ("2024-02-29", 2460370, 714404168531, "Ju", "Ve", "Su"),
            ("1900-01-01", 2415021, 714404123182, "Mo", "Ve", "Su"),
            ("2100-12-31", 2488434, 714404196595, "Ve", "Mo", "Mo"),
            # boundary rows of the "elapsed" column
            ("1951-07-09", 2433837, 714404141998, None, "Su", "Mo"),
            ("2000-10-20", 2451838, 714404159999, None, "Me", "Ju"),
            ("2000-10-21", 2451839, 714404160000, None, "Sa", "Sa")]
    for date, jdn, a, wd, abda, masa in vecs:
        jd = jdn - 0.5 + 0.25            # 06:00 UT at lon 0 -> civil date = jdn
        assert S.ahargana(jd, 0.0) == a, date
        assert S.abda_masa_lords(jd, 0.0) == (abda, masa), date
        if wd:
            assert S.WEEKDAY_LORD[a % 7] == wd, date
            assert S.vara_lord(jd, 0.0) == wd, date


def test_B12_1_cheshta_events():
    S._init(S._settings(None))
    vecs = [("Ma", (2003, 8, 28, 17 + 56 / 60), 178.559, 59.520),
            ("Ma", (2004, 9, 15, 12.0), 0.144, 0.048),
            ("Ve", (2004, 6, 8, 8 + 43 / 60), 179.790, 59.930),
            ("Ve", (2005, 3, 31, 12.0), 1.774, 0.591),
            ("Me", (2016, 5, 9, 14 + 57 / 60), 167.884, 55.961),
            ("Ju", (2004, 9, 21, 12.0), 2.228, 0.743),
            ("Ju", (2023, 11, 3, 5.0), 177.111, 59.037),
            ("Sa", (2023, 8, 27, 8.0), 178.662, 59.554),
            ("Sa", (2024, 2, 28, 12.0), 4.877, 1.626)]
    for p, (y, m, d, h), ck, bala in vecs:
        jd = swe.julday(y, m, d, h)
        trop = S._calc(jd, S.SE_ID[p], swe.FLG_SWIEPH | swe.FLG_SPEED)[0]
        got = S.cheshta_kendra(p, jd + swe.deltat(jd), trop)
        assert close(got, ck, 6e-4), (p, y, got)
        assert close(got / 3.0, bala, 6e-4), (p, y)


def test_B12_1_natonnata_ujjain():
    vecs = [(6 + 57 / 60, -1.822, 59.393, 0.607), (18 + 57 / 60, 178.216, 0.595, 59.405),
            (0.0, -106.093, 24.636, 35.364), (12.0, 73.944, 35.352, 24.648)]
    for ut, h_exp, su_g, mo_g in vecs:
        case = {"jd_ut": swe.julday(2000, 3, 20, ut), "lat": 23.1765, "lon": 75.7885}
        inp = S.chart_inputs(case, VECTOR_SETTINGS)
        assert close(inp["hour_angle"], h_exp, 6e-4), (ut, inp["hour_angle"])
        assert close(S.natonnata_bala("Su", inp["hour_angle"]), su_g, 6e-4)
        assert close(S.natonnata_bala("Mo", inp["hour_angle"]), mo_g, 6e-4)


# ---------------------------------------------------------------------------
# Part B: full-chart vectors V1..V5 (B12.2), parsed from the spec
# ---------------------------------------------------------------------------

def parse_full_chart(tag):
    lines = section(r"^#### %s " % tag, r"^#### V%d |^### B12.3" % (int(tag[1]) + 1))
    head = lines[0]
    lat, lon = [float(x) for x in re.search(r"lat (-?[\d.]+), lon (-?[\d.]+)", head).groups()]
    inputs, comps, derived, sv = {}, {}, None, None
    for ln in lines:
        c = cells(ln)
        if len(c) == 2 and c[0] not in ("quantity", "---"):
            inputs[c[0]] = c[1]
        elif len(c) == 8 and c[0] not in ("component (virupas)", "---"):
            comps[c[0]] = [None if x in ("–", "-") else float(x) for x in c[1:]]
        if ln.startswith("Derived:"):
            derived = ln
        if ln.startswith("Saptavargaja per varga"):
            sv = {}
            for m in re.finditer(r"(Su|Mo|Ma|Me|Ju|Ve|Sa) ([\d,]+)", ln.split(":", 1)[1]):
                sv[m.group(1)] = [float(x) for x in m.group(2).split(",")]
    # JD_UT is printed to 6 decimals only; take the exact instant from the heading (".. HH:MM UT").
    y, mo, d, hh, mi = [int(x) for x in re.search(r"(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d) UT", head).groups()]
    jd = swe.julday(y, mo, d, hh + mi / 60.0)
    assert close(jd, float(inputs["JD_UT"]), 1e-6), tag
    case = {"id": tag, "jd_ut": jd, "lat": lat, "lon": lon, "alt": 0.0, "tz_offset_hours": 0.0}
    return case, inputs, comps, derived, sv


def parse_stale_cells():
    """strength.md B12.2 "Stale cells after E7b": ({chart: (e, C(Sun), C(Moon))},
    [(chart, row, planet, printed before E7b, after E7b)], [(chart, bhava, column, printed, after)]).
    The two 5-column tables are told apart by their header rows (Row/Planet vs Bhava/Column)."""
    lines = section(r"^\*\*Stale cells after E7b\.\*\*", r"^#### V1 ")
    ctab, changed, bhava, table = {}, [], [], None
    for ln in lines:
        c = cells(ln)
        if c[:3] == ["Chart", "Row", "Planet"]:
            table = changed
        elif c[:3] == ["Chart", "Bhava", "Column"]:
            table = bhava
        elif len(c) == 4 and re.fullmatch(r"V\d", c[0]):
            ctab[c[0]] = tuple(float(x) for x in c[1:])
        elif len(c) == 5 and re.fullmatch(r"V\d", c[0]):
            assert table is not None, ln
            key = int(c[1]) if table is bhava else c[1]
            table.append((c[0], key, c[2], float(c[3]), float(c[4])))
    assert sorted(ctab) == ["V1", "V2", "V3", "V4", "V5"], ctab
    assert len(changed) == 26, changed
    assert len(bhava) == 4, bhava
    return ctab, changed, bhava


STALE_C, STALE_CELLS, STALE_BHAVA = parse_stale_cells()
# strength.md B12.2: "In a chart test pinned to the pre-E7b default (moonMode = byNature), only the 14 Ishta and
# Kashta rows change. The Paksha, Kala, Cheshta, total, rupas and ratio rows, and the Bhava-bala cells, keep their
# printed values."
PRE_E7B_MOON = {"strength.shadbala.paksha.moonMode": "byNature"}
RAMAN_ASHTAMI = {"strength.shadbala.paksha.moonMode": "ramanAshtami"}


def expected_cells(tag, comps, pre_e7b_moon):
    """The printed component table of `tag` with the stale cells replaced: all of them under the DEFAULT settings,
    only the Ishta/Kashta ones with moonMode = byNature. Each replaced cell's printed value is checked first."""
    out = {row: list(vals) for row, vals in comps.items()}
    for chart, row, p, before, after in STALE_CELLS:
        if chart != tag:
            continue
        i = S.PLANETS.index(p)
        assert out[row][i] == before, (tag, row, p, out[row][i], before)
        if not pre_e7b_moon or row in ("ishta", "kashta"):
            out[row][i] = after
    return out


BHAVA_COLUMN = {"adhipati": 4, "dig": 5, "drishti": 6, "occupation": 7, "day_night": 8, "total": 9}


def expected_bhava_rows(tag, rows, pre_e7b_moon):
    """The printed Bhava-bala rows of `tag` (cells as text, column 0 the bhava number) with the changed cells of
    B12.2 replaced under the DEFAULT settings; none replaced with moonMode = byNature. Each printed value is checked
    first."""
    out = [list(r) for r in rows]
    for chart, bhava, col, before, after in STALE_BHAVA:
        if chart != tag:
            continue
        (r,) = [r for r in out if int(r[0]) == bhava]
        j = BHAVA_COLUMN[col]
        assert float(r[j].replace("+", "")) == before, (tag, bhava, col, r[j], before)
        if not pre_e7b_moon:
            r[j] = "%.2f" % after
    return out


REQUIRED = {"Su": 390, "Mo": 360, "Ma": 300, "Me": 420, "Ju": 390, "Ve": 330, "Sa": 300}
ROW_KEY = {"uchcha": "uchcha", "saptavargaja": "saptavargaja", "ojayugma": "ojayugma",
           "kendradi": "kendradi", "drekkana": "drekkana", "sthana": "sthana", "dig": "dig",
           "natonnata": "natonnata", "paksha": "paksha", "tribhaga": "tribhaga", "abda": "abda",
           "masa": "masa", "vara": "vara", "hora": "hora", "ayana": "ayana", "yuddha": "yuddha",
           "kala": "kala", "cheshta": "cheshta", "naisargika": "naisargika", "drik": "drik",
           "total": "total", "rupas": "rupas", "ishta": "ishta", "kashta": "kashta"}


def check_full_chart(tag, pre_e7b_moon=False):
    case, inputs, comps, derived, sv = parse_full_chart(tag)
    comps = expected_cells(tag, comps, pre_e7b_moon)
    settings = PRE_E7B_MOON if pre_e7b_moon else None
    inp = S.chart_inputs(case, VECTOR_SETTINGS)
    # Inputs (printed to 6 decimals; H to 4)
    assert close(inp["asc"], float(inputs["Asc (sid)"]), 2e-6), tag
    assert close(inp["mc"], float(inputs["MC (sid)"]), 2e-6), tag
    sr, ss, nsr = [float(x) for x in inputs["sunrise / sunset / next sunrise (JD_UT)"].split("/")]
    assert close(inp["sunrise"], sr, 2e-6) and close(inp["sunset"], ss, 2e-6), tag
    assert close(inp["next_sunrise"], nsr, 2e-6), tag
    assert close(inp["hour_angle"], float(inputs["Sun hour angle H (deg, + west)"]), 2e-4), tag
    assert close(inp["sid"]["Ra"], float(inputs["Rahu (true node, sid)"]), 2e-6), tag
    for p in S.PLANETS:
        sid, trop, lat = [float(x) for x in inputs["%s sid / trop / lat" % p].split("/")]
        assert close(inp["sid"][p], sid, 2e-6) and close(inp["trop"][p], trop, 2e-6), (tag, p)
        assert close(inp["latb"][p], lat, 2e-6), (tag, p)
    out, der = S.shadbala_from_inputs(inp, settings)
    # Stale-cells table: e, C(Sun), C(Moon) (printed to 4 decimals)
    e_exp, c_sun, c_moon = STALE_C[tag]
    assert close(S.norm360(inp["sid"]["Mo"] - inp["sid"]["Su"]), e_exp, 6e-5), tag
    assert close(out["Su"]["ik_c"], c_sun, 6e-5), (tag, out["Su"]["ik_c"])
    assert close(out["Mo"]["ik_c"], c_moon, 6e-5), (tag, out["Mo"]["ik_c"])
    # B3.2: the Moon's Paksha benefic flag (context) and value
    e = S.norm360(inp["sid"]["Mo"] - inp["sid"]["Su"])
    mode = "byNature" if pre_e7b_moon else "alwaysBenefic"
    benefic = (e < 180.0) if pre_e7b_moon else True
    ctx = der["context"]
    assert ctx["moonPakshaMode"] == mode and ctx["moonPakshaBenefic"] == benefic, (tag, ctx)
    x = S.fold(e) / 3.0
    assert close(out["Mo"]["paksha"], x if benefic else 60.0 - x, 1e-12), tag
    # Derived line
    nat = dict(re.findall(r"(Su|Mo|Ma|Me|Ju|Ve|Sa) ([+-]1)", derived))
    for p in S.PLANETS:
        assert der["nature"][p] == int(nat[p]), (tag, p)
    per, k = re.search(r"tribhaga part \('(\w+)', (\d)\)", derived).groups()
    assert der["tribhaga"] == (per, int(k)), tag
    for key in ("abda", "masa", "vara"):
        assert der[key] == re.search(key + r" (\w\w)", derived).group(1), (tag, key)
    hl, hi = re.search(r"hora (\w\w) \(index (\d+)\)", derived).groups()
    assert (der["hora"], der["hora_index"]) == (hl, int(hi)), tag
    if "yuddha none" in derived:
        assert der["yuddha"] == [], tag
        assert ctx["yuddha"] == [], tag
    else:
        w, l, amt = re.search(r"yuddha (\w\w) beats (\w\w) by (\d+\.\d+)", derived).groups()
        assert der["yuddha"] == [(w, l)], tag
        assert close(out[w]["yuddha"], float(amt), 0.01), tag
        assert close(out[l]["yuddha"], -float(amt), 0.01), tag
        # astro-core 7.4 DEFAULT victorRule northernLatitude: the winner has the larger printed latitude
        lat_w, lat_l = [float(inputs["%s sid / trop / lat" % q].split("/")[2]) for q in (w, l)]
        assert lat_w > lat_l, (tag, lat_w, lat_l)
        (entry,) = ctx["yuddha"]
        assert (entry["victor"], entry["loser"], entry["rule"]) == (w, l, "northernLatitude"), (tag, entry)
        assert close(entry["amount"], float(amt), 0.01), tag
    # Component table, tolerance 0.01 virupa (strength.md B12 "full-chart vectors")
    fails = []
    for row, vals in comps.items():
        for i, p in enumerate(S.PLANETS):
            exp = vals[i]
            if exp is None:
                continue
            if row == "ratio":
                got, tol = out[p]["total"] / REQUIRED[p], 0.006
            elif row == "cheshta kendra (deg)":
                got, tol = out[p]["cheshta_kendra"], 6e-4
            elif row == "rupas":
                got, tol = out[p]["rupas"], 0.006
            else:
                got, tol = out[p][ROW_KEY[row]], 0.01
            if not close(got, exp, tol):
                fails.append((row, p, got, exp))
    assert not fails, (tag, fails)
    for p in S.PLANETS:
        assert out[p]["saptavarga_scores"] == sv[p], (tag, p, out[p]["saptavarga_scores"])
    return case, out


def test_B12_2_V1():
    check_full_chart("V1")


def test_B12_2_V2():
    check_full_chart("V2")


def test_B12_2_V3():
    check_full_chart("V3")


def test_B12_2_V4():
    check_full_chart("V4")


def test_B12_2_V5():
    check_full_chart("V5")


def test_B12_2_pinned_pre_e7b_moon_mode():
    """B12.2: with moonMode = byNature the printed tables hold except the Ishta/Kashta stale cells."""
    for tag in ("V1", "V2", "V3", "V4", "V5"):
        check_full_chart(tag, pre_e7b_moon=True)


def _moon_diff(new, old, rows):
    """Every key of every planet equal in `new` and `old`, except the Moon's `rows`."""
    for p in S.PLANETS:
        for k, v in new[p].items():
            if p == "Mo" and k in rows:
                continue
            assert old[p][k] == v, (p, k, old[p][k], v)


MOON_ROWS = {"paksha", "paksha_in_kala", "cheshta", "kala", "kala_wo_yuddha", "total", "rupas", "ratio"}


def test_B12_2_moon_mode_deltas():
    """B12.2 notes. DEFAULT alwaysBenefic against the pre-E7b byNature: V1 and V2 (waning Moon) change by
    x - (60 - x) = 2x - 60 in the Moon's Paksha, Kala and Cheshta, and twice that in her total; V3-V5 (waxing) do not
    change. Under ramanAshtami V1-V4 equal byNature (the printed Moon rows) and V5's Moon takes 60 - x: +29.3089 single,
    +58.6178 total, total 512.18392."""
    single = {"V1": -43.9964, "V2": -21.9698}           # strength.md B12.2 notes (hand: e7b-fix1/hand_moon.py)
    total = {"V1": -87.9927, "V2": -43.9397}
    for tag in ("V1", "V2", "V3", "V4", "V5"):
        inp = S.chart_inputs(parse_full_chart(tag)[0], VECTOR_SETTINGS)
        new, der = S.shadbala_from_inputs(inp, None)
        old, _ = S.shadbala_from_inputs(inp, PRE_E7B_MOON)
        ram, _ = S.shadbala_from_inputs(inp, RAMAN_ASHTAMI)
        x = STALE_C[tag][2]
        assert der["context"]["moonPakshaBenefic"] is True, tag
        assert close(new["Mo"]["paksha"], x, 6e-5), tag
        if tag in single:
            assert close(2.0 * x - 60.0, single[tag], 1.2e-4), tag
            for k in ("paksha", "cheshta", "kala"):
                assert close(new["Mo"][k] - old["Mo"][k], single[tag], 1e-4), (tag, k)
            assert close(new["Mo"]["total"] - old["Mo"]["total"], total[tag], 1e-4), tag
            assert close(new["Mo"]["ratio"] - old["Mo"]["ratio"], total[tag] / 360.0, 1e-6), tag
            _moon_diff(new, old, MOON_ROWS)
        else:
            _moon_diff(new, old, set())
        if tag != "V5":
            _moon_diff(ram, old, set())
    inp = S.chart_inputs(parse_full_chart("V5")[0], VECTOR_SETTINGS)
    new, _ = S.shadbala_from_inputs(inp, None)
    ram, der = S.shadbala_from_inputs(inp, RAMAN_ASHTAMI)
    assert der["context"]["moonPakshaBenefic"] is False
    for k in ("paksha", "cheshta", "kala"):
        assert close(ram["Mo"][k] - new["Mo"][k], 29.3089, 1e-4), k
    assert close(ram["Mo"]["paksha"], 44.6544, 1e-4)
    assert close(ram["Mo"]["total"] - new["Mo"]["total"], 58.6178, 1e-4)
    assert close(ram["Mo"]["total"], 512.18392, 1e-5)
    assert "%.2f" % ram["Mo"]["total"] == "512.18"
    assert "%.2f %.2f %.2f" % (ram["Mo"]["kala"], ram["Mo"]["total"] / 60.0, ram["Mo"]["total"] / 360.0) == \
        "78.76 8.54 1.42"
    _moon_diff(ram, new, MOON_ROWS)


def test_B12_3_sun_moon_cheshta_invariant():
    for tag in ("V1", "V2", "V3", "V4", "V5"):
        case = parse_full_chart(tag)[0]
        inp = S.chart_inputs(case, VECTOR_SETTINGS)
        a, _ = S.shadbala_from_inputs(inp, None)
        b, _ = S.shadbala_from_inputs(inp, {"strength.shadbala.sunMoonCheshta": "raman"})
        for p in S.PLANETS:
            assert abs(a[p]["total"] - b[p]["total"]) < 1e-9, (tag, p)
        assert b["Su"]["cheshta"] == 0.0 and b["Mo"]["cheshta"] == 0.0


def test_A8_7_signs_from_ephemeris():
    """AV-V1/V2 placements equal the D1 signs of charts V1/V2; BAV via the public API."""
    for tag, av in (("V1", "AV-V1"), ("V2", "AV-V2")):
        case = parse_full_chart(tag)[0]
        inp = S.chart_inputs(case, VECTOR_SETTINGS)
        signs, rows = _av_vector(av)
        for b in ("Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"):
            assert S.sign_of(inp["sid"][b]) == signs[b], (tag, b)
        assert S.sign_of(inp["asc"]) == signs["La"]
        res = S.ashtakavarga(case)       # DEFAULT settings (mean node; BAV does not use nodes)
        for t in S.PLANETS:
            assert res["bav"][t] == rows["BAV " + t][0]
        assert res["sav"] == rows["SAV"][0]


# ---------------------------------------------------------------------------
# B12.4 Raman example: formula-only components from the transcribed longitudes
# ---------------------------------------------------------------------------

def dms(d, m, s):
    return d + m / 60.0 + s / 3600.0


RAMAN_SID = {"Su": dms(180, 53, 55), "Mo": dms(311, 17, 19), "Ma": dms(229, 30, 34),
             "Me": dms(181, 31, 34), "Ju": dms(84, 0, 49), "Ve": dms(171, 9, 56), "Sa": dms(124, 22, 41)}
RAMAN_ASC = 297.396


def test_B12_4_raman_formula_components():
    sid = RAMAN_SID
    nat = S.natures(sid, nodes_count=False)
    exp = {"sapta_raman": [90, 48.75, 90, 135, 71.25, 116.25, 97.5],
           "sapta_bphs": [100, 57, 100, 125, 79, 114, 100],
           "ojayugma": [30, 15, 15, 30, 15, 30, 15],
           "kendradi": [60, 30, 30, 60, 15, 15, 30],
           "drek_raman": [15, 0, 0, 0, 0, 15, 0],
           "drek_bphs": [15, 15, 0, 0, 0, 0, 0],
           "uchcha": [3.03, 32.76, 37.17, 54.49, 56.34, 1.94, 34.79],
           "paksha_raman": [16.54, 86.93, 16.54, 16.54, 43.46, 43.46, 16.54],
           "drik_quarter": [15.87, -21.73, 0.96, 15.64, -16.02, 18.45, 7.20]}
    for i, p in enumerate(S.PLANETS):
        assert sum(S.saptavargaja_scores(p, sid, "raman")) == exp["sapta_raman"][i], p
        assert sum(S.saptavargaja_scores(p, sid, "bphs")) == exp["sapta_bphs"][i], p
        assert S.ojayugma_bala(p, sid[p]) == exp["ojayugma"][i], p
        assert S.kendradi_bala(sid[p], RAMAN_ASC) == exp["kendradi"][i], p
        assert S.drekkana_bala(p, sid[p], "raman") == exp["drek_raman"][i], p
        assert S.drekkana_bala(p, sid[p], "bphs") == exp["drek_bphs"][i], p
        assert close(S.uchcha_bala(p, sid[p]), exp["uchcha"][i], 0.006), p
        pk = S.paksha_bala(p, sid, nat) * (2 if p == "Mo" else 1)
        assert close(pk, exp["paksha_raman"][i], 0.006), p
        assert close(S.drik_bala(p, sid, nat, False), exp["drik_quarter"][i], 0.006), p


# ---------------------------------------------------------------------------
# Varga sanity (vargas.md 2.2 lookup table) and API shape
# ---------------------------------------------------------------------------

def test_varga_lookup_table():
    with open(os.path.join(ROOT, "docs", "spec", "vargas.md"), encoding="utf-8") as fh:
        vlines = fh.read().splitlines()
    i0 = next(i for i, ln in enumerate(vlines) if ln.startswith("### 2.2 Complete per-sign lookup"))
    lines = vlines[i0:i0 + 20]
    rows = [cells(ln) for ln in lines if re.match(r"^\| \d+ \|", ln)]
    assert len(rows) == 12
    for r in rows:
        s = int(r[0]) - 1
        d2 = [SIGN_ABBR.index(x) for x in r[6].split(",")]
        d3 = [SIGN_ABBR.index(x) for x in r[7].split(",")]
        assert [S.varga_sign(30 * s + 1, "D2"), S.varga_sign(30 * s + 16, "D2")] == d2
        assert [S.varga_sign(30 * s + 10 * k + 1, "D3") for k in range(3)] == d3
        assert S.varga_sign(30 * s + 0.5, "D7") == SIGN_ABBR.index(r[9])
        assert S.varga_sign(30 * s + 0.5, "D9") == SIGN_ABBR.index(r[10])
        assert S.varga_sign(30 * s + 0.5, "D12") == SIGN_ABBR.index(r[12])
    assert S.varga_sign(5.0, "D30") == 10 and S.varga_sign(4.999999, "D30") == 0
    assert S.varga_sign(30 + 12.0, "D30") == 11


def test_public_api_shape():
    case = parse_full_chart("V2")[0]
    sb = S.shadbala(case)
    assert set(sb) == set(S.PLANETS)
    for p in S.PLANETS:
        assert set(sb[p]) == {"sthana", "dig", "kala", "cheshta", "naisargika", "drik", "total_rupas"}
        tot = sum(sb[p][k] for k in ("sthana", "dig", "kala", "cheshta", "naisargika", "drik"))
        assert abs(tot / 60.0 - sb[p]["total_rupas"]) < 1e-12
    av = S.ashtakavarga(case)
    assert set(av) == {"bav", "sav"} and len(av["sav"]) == 12


def default_vs_vector_settings_report():
    """Not an assertion: how much the astro-core DEFAULT (mean node, hinduGeometric sunrise)
    moves the V1..V5 dump values relative to the spec's vector settings (printed by
    test_default_vs_vector_settings_report, visible with pytest -s)."""
    lines = []
    for tag in ("V1", "V2", "V3", "V4", "V5"):
        case = parse_full_chart(tag)[0]
        a = S.shadbala(case)
        b = S.shadbala(case, VECTOR_SETTINGS)
        worst = max(abs(a[p][k] - b[p][k]) * (60 if k == "total_rupas" else 1)
                    for p in S.PLANETS for k in a[p])
        lines.append("%s: max |DEFAULT - vector-settings| = %.6f virupa" % (tag, worst))
    return lines


def test_default_vs_vector_settings_report():
    """Informational: the report above, for the five vectors (only its coverage is asserted)."""
    lines = default_vs_vector_settings_report()
    print("\n".join(lines))
    assert [ln.split(":")[0] for ln in lines] == ["V1", "V2", "V3", "V4", "V5"]
