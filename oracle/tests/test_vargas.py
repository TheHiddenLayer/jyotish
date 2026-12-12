"""Oracle tests for vargas.py against docs/spec/vargas.md §11 (published + computed tables).

Tables V1, V2, V4, V5, V6, V7 are parsed directly from the spec markdown so that every cell is
checked without hand transcription. Variant-method table V3 is not tested (non-default methods
are not implemented in the oracle).

Run: python -I -m pytest oracle/tests/test_vargas.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import _vec
from _vec import Checker, SIGNS

import swisseph as swe
import astro
import vargas

SPEC = _vec.read_spec("vargas.md")
S = SIGNS.index


def test_published_examples():
    """V §11.1 P1-P35 (default methods; errata P11/P27 use the rule result)."""
    c = Checker("V §11.1 published P1-P35")
    rows = [
        ("P1", 63, "D3", "Ge"), ("P2", 79, "D3", "Li"), ("P3", 81, "D3", "Aq"),
        ("P4", 33, "D4", "Ta"), ("P5", 44, "D4", "Le"), ("P6", 53, "D4", "Aq"),
        ("P7", 71, "D6", "Ge"), ("P8", 229, "D6", "Cp"), ("P9", 70, "D7", "Le"),
        ("P10", 169, "D7", "Cn"), ("P11", 70, "D8", "Li"), ("P12", 229, "D8", "Ta"),
        ("P13", 71, "D9", "Cp"), ("P14", 229, "D9", "Sg"), ("P15", 70, "D10", "Vi"),
        ("P16", 229, "D10", "Cp"), ("P17", 71, "D11", "Ge"), ("P18", 229, "D11", "Pi"),
        ("P19", 71, "D12", "Li"), ("P20", 229, "D12", "Ge"), ("P21", 71, "D16", "Ta"),
        ("P22", 229, "D16", "Ge"), ("P23", 71, "D20", "Pi"), ("P24", 229, "D20", "Sg"),
        ("P25", 71, "D24", "Ar"), ("P26", 229, "D24", "Li"), ("P27", 71, "D27", "Cn"),
        ("P28", 229, "D27", "Ge"), ("P29", 71, "D40", "Ge"), ("P30", 229, "D40", "Sc"),
        ("P31", 71, "D45", "Ar"), ("P32", 229, "D45", "Sg"),
        ("P33", 210 + 12 + 58 / 60.0, "D60", "Sg"), ("P34", 270 + 13 + 25 / 60.0, "D60", "Pi"),
    ]
    for pid, lon, key, exp in rows:
        c.eq("%s %s(%r)" % (pid, key, lon), SIGNS[vargas.varga_sign(lon, key)], exp)
    p35 = 270 + 4 + 32 / 60.0 + 30 / 3600.0
    for key, exp in zip(["D1", "D2", "D3", "D9", "D12", "D30"], "Cp Cn Cp Aq Aq Ta".split()):
        c.eq("P35 %s" % key, SIGNS[vargas.varga_sign(p35, key)], exp)
    # P33/P34 part indices (Shashtiamsa part p)
    c.eq("P33 D60 part", vargas.part_index(vargas.split_longitude(210 + 12 + 58 / 60.0)[1], 60), 25)
    c.eq("P34 D60 part", vargas.part_index(vargas.split_longitude(270 + 13 + 25 / 60.0)[1], 60), 26)
    c.done()


def test_cosby_pipeline():
    """V §11.2 PVR-VA Example 27 (Jupiter, full pipeline; D3 erratum -> Le)."""
    c = Checker("V §11.2 Cosby Jupiter")
    astro.init()
    ju = astro.body(swe.julday(1937, 7, 12, 5.5), "Ju")["lon"]
    c.close("Jupiter lon", ju, 269.823707, 1e-6)
    keys = "D1 D2 D3 D4 D7 D9 D10 D12 D16 D20 D24 D27 D30 D40 D45 D60".split()
    exp = "Sg Cn Le Vi Ge Sg Vi Sc Pi Pi Cn Ge Li Cn Le Sc".split()
    for k, e in zip(keys, exp):
        c.eq("Cosby " + k, SIGNS[vargas.varga_sign(ju, k)], e)
    c.done()


def _bulk(name, heading, first_col=3):
    c = Checker(name)
    header, rows = _vec.md_table_after(SPEC, heading, header=True)
    keys = header[first_col:]
    for row in rows:
        lon = float(row[0])
        c.eq("%s sign" % row[0], SIGNS[vargas.split_longitude(lon)[0]], row[1])
        for k, cell in zip(keys, row[first_col:]):
            c.eq("%s %s" % (row[0], k), SIGNS[vargas.varga_sign(lon, k)], cell)
    c.done()


def test_table_v1():
    """V §11.5 Table V1 — Shodashavarga defaults (60 longitudes x 16 vargas)."""
    _bulk("V Table V1 shodashavarga", "#### Table V1")


def test_table_v2():
    """V §11.5 Table V2 — extra vargas D5 D6 D8 D11 D81 D108 D144 D150 (defaults)."""
    _bulk("V Table V2 extra vargas", "#### Table V2")


def test_table_v4():
    """V §11.5 Table V4 — D30 lord/sign and D60 part/sign."""
    c = Checker("V Table V4 D30/D60")
    for row in _vec.md_table_after(SPEC, "#### Table V4"):
        lon = float(row[0])
        s, d = vargas.split_longitude(lon)
        c.eq("%s D30 lord" % row[0], vargas.d30_lord(lon), row[3])
        c.eq("%s D30 sign" % row[0], SIGNS[vargas.varga_sign(lon, "D30")], row[4])
        c.eq("%s D60 part" % row[0], vargas.part_index(d, 60), int(row[5]))
        c.eq("%s D60 sign" % row[0], SIGNS[vargas.varga_sign(lon, "D60")], row[6])
    c.done()


def test_table_v5():
    """V §11.5 Table V5 — normalisation / wrap vectors (exact float equality)."""
    c = Checker("V Table V5 wrap")
    for row in _vec.md_table_after(SPEC, "#### Table V5"):
        lon = float(row[0])
        s, d = vargas.split_longitude(lon)
        c.eq("%s sign" % row[0], SIGNS[s], row[2])
        c.eq("%s deg" % row[0], d, float(row[3]))
        c.eq("%s D9" % row[0], SIGNS[vargas.varga_sign(lon, "D9")], row[4])
    c.done()


def test_table_v6():
    """V §11.5 Table V6 — boundary edge vectors."""
    c = Checker("V Table V6 boundaries")
    for row in _vec.md_table_after(SPEC, "#### Table V6"):
        key, lon = row[0], float(row[1])
        s, d = vargas.split_longitude(lon)
        c.eq("%s %s sign" % (key, row[1]), SIGNS[s], row[2])
        if key != "D30":
            c.eq("%s %s part" % (key, row[1]), vargas.part_index(d, int(key[1:])), int(row[4]))
        c.eq("%s %s result" % (key, row[1]), SIGNS[vargas.varga_sign(lon, key)], row[5])
    c.done()


def test_table_v7():
    """V §11.5 Table V7 — vargottama."""
    c = Checker("V Table V7 vargottama")
    for row in _vec.md_table_after(SPEC, "#### Table V7"):
        lon = float(row[0])
        c.eq("%s D9" % row[0], SIGNS[vargas.varga_sign(lon, "D9")], row[3])
        c.eq("%s vargottama" % row[0], vargas.is_vargottama(lon), row[4] == "yes")
    c.done()


def test_lookup_table_22():
    """V §2.2 per-sign lookup (D2, D3, D4 parts and all start signs) at the start of each part."""
    c = Checker("V §2.2 per-sign lookup")
    header, rows = _vec.md_table_after(SPEC, "### 2.2 Complete per-sign lookup", header=True)
    for row in rows:
        s = SIGNS.index({"Aries": "Ar", "Taurus": "Ta", "Gemini": "Ge", "Cancer": "Cn",
                         "Leo": "Le", "Virgo": "Vi", "Libra": "Li", "Scorpio": "Sc",
                         "Sagittarius": "Sg", "Capricorn": "Cp", "Aquarius": "Aq",
                         "Pisces": "Pi"}[row[1]])
        for col, cell in zip(header[6:], row[6:]):
            key = col.split()[0]
            n = int(key[1:])
            if "start" in col:
                c.eq("%s %s start" % (row[1], key),
                     SIGNS[vargas.varga_sign(30 * s + 0.0, key)], cell)
            else:
                for p, exp in enumerate(cell.split(",")):
                    lon = 30 * s + (p * 30.0 / n) + 1e-9
                    c.eq("%s %s p%d" % (row[1], key, p), SIGNS[vargas.varga_sign(lon, key)], exp)
    c.done()


def test_nakshatra_navamsa_cross():
    """JM §10.1 cross-test: navamsa of pada q (q mod 12) equals D9 for all lambda (sampled)."""
    c = Checker("JM §10.1 pada navamsa == D9")
    import random
    rnd = random.Random(12345)
    bad = []
    for _ in range(20000):
        lon = rnd.uniform(0, 360)
        np_ = astro.nakshatra_pada(lon)
        q = np_["index"] * 4 + np_["pada"] - 1
        if q % 12 != vargas.varga_sign(lon, "D9"):
            bad.append(lon)
    c.eq("20000 random longitudes: mismatches", bad, [])  # counted as one invariant check
    c.done()
