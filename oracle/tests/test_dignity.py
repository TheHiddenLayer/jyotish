"""Oracle tests for dignity.py against docs/spec/jaimini-misc.md §13 (JM): relationships (§3), dignity labels
(§2.4), graha and rasi drishti (§4, §5). Split unchanged out of test_dignity_jaimini.py (plan C2).

Run: python -I -m pytest oracle/tests/test_dignity.py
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

import astro
import dignity as dg

SPEC = _vec.read_spec("jaimini-misc.md")
S = SIGNS.index
CODE = {"SU": "Su", "MO": "Mo", "MA": "Ma", "ME": "Me", "JU": "Ju", "VE": "Ve", "SA": "Sa",
        "RA": "Ra", "KE": "Ke"}
REL = {"F": dg.FRIEND, "N": dg.NEUTRAL, "E": dg.ENEMY, "GF": dg.GREAT_FRIEND,
       "GE": dg.GREAT_ENEMY}

astro.init()


def _signs_chart(spec):
    """'SU Ar, MO Cn, ...' -> {code: sign index}."""
    out = {}
    for part in spec.split(","):
        p, s = part.split()
        out[CODE[p]] = S(s)
    return out


# ------------------------------------------------------------------ §3 relationships


def test_naisargika_table():
    """JM §3.1: algorithm reproduces the natural-relationship table."""
    c = Checker("JM §3.1 naisargika table")
    header, rows = _vec.md_table_after(SPEC, "SCRIPT confirmed that the algorithm reproduces",
                                       header=True)
    cols = [CODE[h] for h in header[1:]]
    for row in rows:
        p = CODE[row[0]]
        for q, cell in zip(cols, row[1:]):
            if cell == "–":
                continue
            c.eq("nat %s->%s" % (p, q), dg.naisargika(p, q), REL[cell])
    c.done()


def test_rama_relationships():
    """JM §13 T-RL Rama chart panchadha matrix + tatkalika spot checks."""
    c = Checker("JM T-RL panchadha + tatkalika")
    signs = _signs_chart("SU Ar, MO Cn, MA Cp, ME Ta, JU Cn, VE Pi, SA Li")
    header, rows = _vec.md_table_after(SPEC, "### T-RL: Relationships", header=True)
    cols = [CODE[h] for h in header[1:]]
    for row in rows:
        p = CODE[row[0]]
        for q, cell in zip(cols, row[1:]):
            cell = cell.strip("*")
            if cell == "–":
                continue
            c.eq("pan %s->%s" % (p, q), dg.panchadha(p, q, signs), REL[cell])
    spots = [("Ar", "Ar", "E"), ("Ar", "Ta", "F"), ("Ar", "Cn", "F"), ("Ar", "Le", "E"),
             ("Ar", "Li", "E"), ("Ar", "Sg", "E"), ("Ar", "Cp", "F"), ("Ar", "Pi", "F"),
             ("Pi", "Ar", "F"), ("Pi", "Vi", "E")]
    for a, b, e in spots:
        c.eq("tat %s %s" % (a, b), dg.tatkalika(S(a), S(b)), REL[e])
    c.done()


# ------------------------------------------------------------------ §2.4 dignity


def test_dignity_labels():
    """JM §13 T-DG-01..16, 18, 20 (defaults) and T-DG-21..27 (Rama chart)."""
    c = Checker("JM T-DG dignity")
    ctx = _signs_chart("SU Le, MO Ta, MA Ar, ME Vi, JU Sg, VE Li, SA Aq")
    rows = [("01", "Mo", 33.0, "MOOLATRIKONA"), ("02", "Mo", 32.9999, "EXALTED"),
            ("03", "Me", 165.0, "MOOLATRIKONA"), ("04", "Me", 164.9999, "EXALTED"),
            ("05", "Me", 170.0, "OWN"), ("06", "Su", 140.0, "OWN"),
            ("07", "Su", 139.9999, "MOOLATRIKONA"), ("08", "Sa", 0.0, "DEBILITATED"),
            ("09", "Ju", 95.0, "EXALTED"), ("10", "Ve", 150.0, "DEBILITATED"),
            ("11", "Ma", 12.0, "OWN"), ("12", "Ma", 11.9999, "MOOLATRIKONA"),
            ("13", "Ju", 250.0, "OWN"), ("14", "Ve", 195.0, "OWN"), ("15", "Sa", 320.0, "OWN"),
            ("16", "Sa", 300.0, "MOOLATRIKONA"), ("18", "Ke", 220.0, "EXALTED"),
            ("20", "Ra", 70.0, "MOOLATRIKONA")]
    for n, p, lon, exp in rows:
        c.eq("T-DG-%s %s %r" % (n, p, lon), dg.dignity(p, lon, ctx), exp)
    rama = _signs_chart("SU Ar, MO Cn, MA Cp, ME Ta, JU Cn, VE Pi, SA Li")
    exp = {"Su": "EXALTED", "Mo": "OWN", "Ma": "EXALTED", "Me": "GREAT_FRIEND",
           "Ju": "EXALTED", "Ve": "EXALTED", "Sa": "EXALTED"}
    for p, e in exp.items():
        c.eq("T-DG Rama %s" % p, dg.dignity(p, rama[p] * 30 + 10.0, rama), e)
    c.done()


# ------------------------------------------------------------------ §4/§5 drishti


def test_graha_drishti():
    """JM §13 T-GD (default node aspects)."""
    c = Checker("JM T-GD graha drishti")
    rows = [("Ma", "Ar", "Cn", True), ("Ma", "Ar", "Sc", True), ("Ma", "Ar", "Le", False),
            ("Ju", "Pi", "Cn", True), ("Ju", "Pi", "Sc", True), ("Sa", "Cp", "Pi", True),
            ("Sa", "Cp", "Li", True), ("Sa", "Cp", "Ta", False), ("Su", "Aq", "Le", True),
            ("Ve", "Le", "Sc", False), ("Ra", "Ta", "Sc", True), ("Ra", "Ta", "Vi", False)]
    for p, a, t, e in rows:
        c.eq("%s in %s -> %s" % (p, a, t), dg.graha_aspects(p, S(a), S(t)), e)
    for p in dg.NINE:
        for s in range(12):
            c.eq("%s own sign %d" % (p, s), dg.graha_aspects(p, s, s), False)
    c.done()


def test_rasi_drishti():
    """JM §5 table and §13 T-RD extra checks."""
    c = Checker("JM T-RD rasi drishti")
    for row in _vec.md_table_after(SPEC, "Complete table (SCRIPT-generated"):
        exp = {S(x.strip()) for x in row[1].split(",")}
        c.eq("rasi %s" % row[0], dg.rasi_aspects(S(row[0])), exp)
    extra = [("Ar", "Ta", False), ("Ta", "Ar", False), ("Ta", "Ge", False), ("Le", "Cn", False),
             ("Le", "Ar", True), ("Ge", "Ge", False), ("Pi", "Ge", True)]
    for a, b, e in extra:
        c.eq("%s->%s" % (a, b), S(b) in dg.rasi_aspects(S(a)), e)
    # symmetry (JM §5: SCRIPT checked all 144 pairs)
    sym = all((b in dg.rasi_aspects(a)) == (a in dg.rasi_aspects(b))
              for a in range(12) for b in range(12))
    c.eq("symmetric", sym, True)
    c.done()
