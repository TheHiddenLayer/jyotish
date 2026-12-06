"""Oracle tests for dignity_jaimini.py against docs/spec/jaimini-misc.md §13 (JM).

Run: python -I oracle/tests/test_dignity_jaimini.py
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _vec  # noqa: E402
from _vec import Checker, SIGNS, sign_dms, compact  # noqa: E402

import swisseph as swe  # noqa: E402
import astro  # noqa: E402
import dignity_jaimini as dj  # noqa: E402

SPEC = _vec.read_spec("jaimini-misc.md")
S = SIGNS.index
ARCSEC = 1.0 / 3600.0
ARCMIN = 1.0 / 60.0
CODE = {"SU": "Su", "MO": "Mo", "MA": "Ma", "ME": "Me", "JU": "Ju", "VE": "Ve", "SA": "Sa",
        "RA": "Ra", "KE": "Ke"}
REL = {"F": dj.FRIEND, "N": dj.NEUTRAL, "E": dj.ENEMY, "GF": dj.GREAT_FRIEND,
       "GE": dj.GREAT_ENEMY}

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
            c.eq("nat %s->%s" % (p, q), dj.naisargika(p, q), REL[cell])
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
            c.eq("pan %s->%s" % (p, q), dj.panchadha(p, q, signs), REL[cell])
    spots = [("Ar", "Ar", "E"), ("Ar", "Ta", "F"), ("Ar", "Cn", "F"), ("Ar", "Le", "E"),
             ("Ar", "Li", "E"), ("Ar", "Sg", "E"), ("Ar", "Cp", "F"), ("Ar", "Pi", "F"),
             ("Pi", "Ar", "F"), ("Pi", "Vi", "E")]
    for a, b, e in spots:
        c.eq("tat %s %s" % (a, b), dj.tatkalika(S(a), S(b)), REL[e])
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
        c.eq("T-DG-%s %s %r" % (n, p, lon), dj.dignity(p, lon, ctx), exp)
    rama = _signs_chart("SU Ar, MO Cn, MA Cp, ME Ta, JU Cn, VE Pi, SA Li")
    exp = {"Su": "EXALTED", "Mo": "OWN", "Ma": "EXALTED", "Me": "GREAT_FRIEND",
           "Ju": "EXALTED", "Ve": "EXALTED", "Sa": "EXALTED"}
    for p, e in exp.items():
        c.eq("T-DG Rama %s" % p, dj.dignity(p, rama[p] * 30 + 10.0, rama), e)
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
        c.eq("%s in %s -> %s" % (p, a, t), dj.graha_aspects(p, S(a), S(t)), e)
    for p in dj.NINE:
        for s in range(12):
            c.eq("%s own sign %d" % (p, s), dj.graha_aspects(p, s, s), False)
    c.done()


def test_rasi_drishti():
    """JM §5 table and §13 T-RD extra checks."""
    c = Checker("JM T-RD rasi drishti")
    for row in _vec.md_table_after(SPEC, "Complete table (SCRIPT-generated"):
        exp = {S(x.strip()) for x in row[1].split(",")}
        c.eq("rasi %s" % row[0], dj.rasi_aspects(S(row[0])), exp)
    extra = [("Ar", "Ta", False), ("Ta", "Ar", False), ("Ta", "Ge", False), ("Le", "Cn", False),
             ("Le", "Ar", True), ("Ge", "Ge", False), ("Pi", "Ge", True)]
    for a, b, e in extra:
        c.eq("%s->%s" % (a, b), S(b) in dj.rasi_aspects(S(a)), e)
    # symmetry (JM §5: SCRIPT checked all 144 pairs)
    sym = all((b in dj.rasi_aspects(a)) == (a in dj.rasi_aspects(b))
              for a in range(12) for b in range(12))
    c.eq("symmetric", sym, True)
    c.done()


# ------------------------------------------------------------------ end-to-end charts

UPPER10 = astro.SunOpts("upperLimbRefracted", 1013.25, 10.0)  # JM §13 end-to-end convention

CHARTS = {
    # name: (jd_ut, lat, lon, tz hours)
    "C-A": (swe.julday(1947, 8, 14, 18.5), 28.6139, 77.2090, 5.5),
    "C-B": (swe.julday(1990, 6, 15, 5.0), 19.0760, 72.8777, 5.5),
    "C-C": (swe.julday(2000, 1, 1, 12.0), 51.5074, -0.1278, 0.0),
}


def _chart(name, node="mean"):
    jd, lat, lon, tz = CHARTS[name]
    lons = {p: astro.body(jd, p)["lon"] for p in astro.PLANETS}
    if node == "true":
        xx, _ = swe.calc_ut(jd, swe.TRUE_NODE, astro.FLAGS_SID)
        lons["Ra"] = astro.norm(xx[0])
        lons["Ke"] = astro.norm(xx[0] + 180.0)
    asc = astro.lagna(jd, lat, lon)
    return jd, lat, lon, tz, lons, asc


def _karaka_str(res):
    """{AK: [Su], ...} -> 'Su AK, ...' style dict planet -> karaka(s)."""
    out = {}
    for k, ps in res.items():
        for p in ps:
            out[p] = k
    return out


def _parse_karakas(s):
    """'ME AK, VE AmK, RA BK (adv 15°30′), ...' -> {code: name}; 'SU+MO **MK (shared)**' ok."""
    out = {}
    for part in s.split(","):
        part = part.replace("*", "").strip()
        toks = part.split()
        if toks[1] == "vacant":
            continue
        for p in toks[0].split("+"):
            out[CODE[p]] = toks[1]
    return out


def test_chara_karakas():
    """JM §13 T-CK CK-01..CK-10."""
    c = Checker("JM T-CK chara karakas")
    ck01 = {"Su": "9Sg36", "Mo": "15Le29", "Ma": "13Ar40", "Me": "21Sc00", "Ju": "2Aq06",
            "Ve": "17Sg42", "Sa": "9Sc41", "Ra": "14Ge30"}
    lons = {p: compact(v) for p, v in ck01.items()}
    c.eq("CK-01", _karaka_str(dj.chara_karakas(lons)),
         _parse_karakas("ME AK, VE AmK, RA BK, MO MK, MA PiK, SA PK, SU GK, JU DK"))
    c.eq("CK-02", _karaka_str(dj.chara_karakas(lons, "sevenNoPitri")),
         _parse_karakas("ME AK, VE AmK, MO BK, MA MK, SA PK, SU GK, JU DK"))
    adv = {"Me": 25 + 18 / 60, "Mo": 20 + 28 / 60, "Ve": 17 + 21 / 60, "Ma": 13 + 51 / 60,
           "Su": 12 + 47 / 60, "Ju": 5 + 40 / 60, "Sa": 2 + 28 / 60}
    lons3 = {p: 30.0 * i + a for i, (p, a) in enumerate(adv.items())}
    lons3["Ra"] = 1 + 43 / 60
    c.eq("CK-03", _karaka_str(dj.chara_karakas(lons3)),
         _parse_karakas("RA AK, ME AmK, MO BK, VE MK, MA PiK, SU PK, JU GK, SA DK"))
    lons4 = {"Su": 10.5, "Mo": 40.5, "Ma": 75.0, "Me": 100.0, "Ju": 130.25, "Ve": 200.1,
             "Sa": 250.0, "Ra": 330.0}
    r4 = dj.chara_karakas(lons4)
    c.eq("CK-04", r4, {"AK": ["Ra"], "AmK": ["Ve"], "BK": ["Ma"], "MK": ["Su", "Mo"], "PiK": [],
                       "PK": ["Ju"], "GK": ["Me", "Sa"], "DK": []})
    exp = {
        ("C-A", "mean", "eight"): "SU AK, JU AmK, RA BK, VE MK, SA PiK, ME PK, MA GK, MO DK",
        ("C-B", "mean", "eight"): "VE AK, JU AmK, MO BK, MA MK, RA PiK, ME PK, SA GK, SU DK",
        ("C-C", "mean", "eight"): "MO AK, RA AmK, SA BK, SU MK, ME PiK, VE PK, MA GK, JU DK",
        ("C-C", "true", "eight"): "RA AK, MO AmK, SA BK, SU MK, ME PiK, VE PK, MA GK, JU DK",
        ("C-C", "mean", "sevenNoPitri"): "MO AK, SA AmK, SU BK, ME MK, VE PK, MA GK, JU DK",
        ("C-A", "mean", "sevenNoPitri"): "SU AK, JU AmK, VE BK, SA MK, ME PK, MA GK, MO DK",
    }
    for (name, node, scheme), e in exp.items():
        lons_c = _chart(name, node)[4]
        c.eq("%s %s %s" % (name, node, scheme), _karaka_str(dj.chara_karakas(lons_c, scheme)),
             _parse_karakas(e))
    c.done()


def test_arudhas():
    """JM §13 T-AR AR-01..05, single-pada vectors, upapada checks."""
    c = Checker("JM T-AR arudhas")
    signs = _signs_chart("ME Pi, VE Pi, SU Pi, MA Ar, JU Ar, SA Ar, MO Ge")
    lons = {p: s * 30 + 15.0 for p, s in signs.items()}
    asc = S("Vi")
    got = [SIGNS[dj.arudha(n, asc, signs, lons, co_lord="parashariSingle")] for n in range(1, 13)]
    c.eq("AR-01", got, "Ge Le Vi Le Ar Ge Ta Cp Cp Vi Ta Li".split())

    exp = {
        ("C-A", "bphs"): "Vi, Le, Ar, Ge, Ta, Cp, Cp, Le, Li, Sg, Ta, Le",
        ("C-A", "none"): "Vi, Le, Cn, Ge, Ta, Ar, Cp, Le, Cp, Sg, Ta, Le",
        ("C-B", "bphs"): "Vi, Ar, Cp, Cn, Cn, Vi, Li, Sg, Ge, Aq, Pi, Ar",
        ("C-C", "bphs"): "Sg, Aq, Pi, Li, Ar, Sg, Sg, Aq, Le, Ar, Ge, Ta",
    }
    for (name, exc), e in exp.items():
        lons_c, asc_c = _chart(name)[4], _chart(name)[5]
        a = dj.arudhas(asc_c, lons_c, exceptions=exc, co_lord="parashariSingle")
        c.eq("%s exceptions=%s" % (name, exc), [SIGNS[a["A%d" % n]] for n in range(1, 13)],
             [x.strip() for x in e.split(",")])

    single = [("Ar", "Ar", "Cp", "Ar"), ("Ar", "Li", "Cp", "Ar"), ("Ar", "Cn", "Cn", "Li"),
              ("Ar", "Cp", "Cn", "Li"), ("Ar", "Ta", "Ge", "Ge"), ("Ar", "Pi", "Aq", "Aq"),
              ("Vi", "Vi", "Ge", "Vi"), ("Vi", "Pi", "Ge", "Vi"), ("Vi", "Sg", "Sg", "Pi"),
              ("Vi", "Ge", "Sg", "Pi"), ("Cn", "Le", "Vi", "Vi"), ("Aq", "Sc", "Ta", "Le")]
    for h, l, eb, en in single:
        lord = dj.LORD[S(h)]
        sg = {p: 0 for p in dj.NINE}
        sg[lord] = S(l)
        ln = {p: s * 30 + 15.0 for p, s in sg.items()}
        for exc, e in (("bphs", eb), ("none", en)):
            got = dj.arudha(1, S(h), sg, ln, exceptions=exc, co_lord="parashariSingle")
            c.eq("pada H=%s L=%s %s" % (h, l, exc), SIGNS[got], e)
    c.done()


def test_co_lords():
    """JM §13 CL-01..CL-07 (pvrStrength). Unlisted planets are placed so the cited rule decides."""
    c = Checker("JM T-AR co-lord selection")
    cases = [
        ("CL-01", 10, "SA Pi, MA Pi, SU Pi, RA Ar, JU Ar, KE Li, MO Ge, ME Cn, VE Le", {}, "Sa"),
        # rule 1 tied by SU in Ar so that rule 2 (as the spec states) decides
        ("CL-02", 10, "SA Ge, ME Ge, RA Ar, SU Ar, MA Le, JU Ta, KE Li, MO Cp, VE Sc", {}, "Sa"),
        ("CL-03", 10, "SA Li, RA Cn, KE Cp, JU Ge, ME Vi, VE Sg, MO Pi, SU Ar, MA Cp", {}, "Sa"),
        ("CL-04", 7, "MA Ge, KE Aq, RA Le, JU Ta, ME Le, SA Sc, SU Cp, MO Cp, VE Cp", {}, "Ma"),
        ("CL-05", 7, "MA Li, KE Cn, RA Cp, JU Ge, ME Vi, VE Sg, MO Pi, SU Ar, SA Ta",
         {"Ma": 180 + 23 + 17 / 60, "Ke": 90 + 5 + 54 / 60}, "Ke"),
        ("CL-06", 10, "SA Aq, RA Le, KE Aq, SU Ar, MO Ar, MA Ar, ME Ar, JU Ar, VE Ar", {}, "Ra"),
        ("CL-07a", 7, "MA Ge, SU Ge, MO Ge, KE Ta, JU Ta, RA Sc, VE Sc, SA Cp, ME Le", {}, "Ma"),
        ("CL-07b", 10, "MA Ge, SU Ge, MO Ge, KE Ta, JU Ta, RA Sc, VE Sc, SA Cp, ME Le", {}, "Ra"),
    ]
    for name, h, chart, lon_over, exp in cases:
        signs = _signs_chart(chart)
        lons = {p: s * 30 + 15.0 for p, s in signs.items()}
        lons.update(lon_over)
        c.eq(name, dj.stronger_co_lord(h, signs, lons), exp)
    c.done()


# ------------------------------------------------------------------ §8 special lagnas


def test_special_lagnas_pure():
    """JM §13 T-SL SL-01..SL-12, Varnada table (4 settings), Pranapada."""
    c = Checker("JM T-SL special lagnas")
    s0 = 294 + 17 / 60
    c.close("SL-01 HL", dj.hora_lagna(s0, 766), sign_dms("Aq 17°17′"), ARCMIN, angle=True)
    c.close("SL-02 GL", dj.ghati_lagna(s0, 766), sign_dms("Vi 21°47′"), ARCMIN, angle=True)
    c.close("SL-03 BL", dj.bhava_lagna(s0, 766), sign_dms("Le 05°47′"), ARCMIN, angle=True)
    s0 = sign_dms("Ta 12°11′")
    c.close("SL-04 HL", dj.hora_lagna(s0, 1252.5), sign_dms("Aq 08°26′"), ARCMIN, angle=True)
    c.close("SL-05 GL", dj.ghati_lagna(s0, 1252.5), sign_dms("Vi 17°48′30″"), ARCMIN,
            angle=True)
    c.close("SL-06 SL", dj.sree_lagna(compact("13Li06"), compact("25Vi05")),
            sign_dms("Pi 18°47′"), ARCMIN, angle=True)
    c.close("SL-07 SL", dj.sree_lagna(compact("15Le29"), compact("14Sc19")),
            sign_dms("Cp 12°22′"), ARCMIN, angle=True)
    c.close("SL-08 HL", dj.hora_lagna(359.5, 1), 0.0, 1e-9, angle=True)
    c.close("SL-09 GL", dj.ghati_lagna(359.5, 24), 29.5, 1e-9, angle=True)
    c.close("SL-10 BL", dj.bhava_lagna(10.0, 1440), 10.0, 1e-9, angle=True)
    c.close("SL-11 SL", dj.sree_lagna(120.0, 100.0), 100.0, 1e-9, angle=True)
    c.close("SL-12 SL", dj.sree_lagna(126.6666666667, 100.0), 280.0, 1e-6, angle=True)

    settings = [("signParity", "lagnaParity"), ("signParity", "resultParity"),
                ("countParity", "lagnaParity"), ("countParity", "resultParity")]
    for row in _vec.md_table_after(SPEC, "Varnada (sign-only) [SCRIPT"):
        for (a, f), e in zip(settings, row[2:6]):
            c.eq("VL %s/%s %s+%s" % (row[0], row[1], a, f),
                 SIGNS[dj.varnada_sign(S(row[0]), S(row[1]), a, f)], e)

    for sun, dmin, e in [(10.0, 0, "Ar 10°00′"), (40.0, 0, "Cp 10°00′"), (70.0, 0, "Li 10°00′"),
                         (10.0, 6.0, "Ta 10°00′"), (10.0, 3.0, "Ar 25°00′"),
                         (355.0, 7.5, "Vi 02°30′")]:
        c.close("PP sun %r d %r" % (sun, dmin), dj.pranapada(sun, dmin), sign_dms(e), 1e-9,
                angle=True)
    c.done()


def test_sun_upagrahas():
    """JM §13 T-UP UP-01..05."""
    c = Checker("JM T-UP sun-based upagrahas")
    keys = ["dhuma", "vyatipata", "parivesha", "indrachapa", "upaketu"]
    for row in _vec.md_table_after(SPEC, "### T-UP: Sun-based upagrahas"):
        sun_txt = row[1].replace("C-A Sun ", "").replace("C-B Sun ", "").replace("C-C Sun ", "")
        sun = compact(sun_txt) if "°" not in sun_txt else sign_dms(sun_txt)
        tol = ARCSEC * 1.01 if "″" in row[2] else ARCMIN
        got = dj.sun_upagrahas(sun)
        for k, cell in zip(keys, row[2:7]):
            c.close("%s %s" % (row[0], k), got[k], sign_dms(cell), tol, angle=True)
        c.close("%s upaketu identity" % row[0], got["upaketu"], astro.norm(sun - 30.0), 1e-9,
                angle=True)
    c.done()


def test_portion_lords():
    """JM §9.2 four 7x8 portion-lord tables and the PVR Thursday-night example."""
    c = Checker("JM §9.2 portion lords")
    tables = [("`bphsEighth` (default), **day**:", False, "bphsEighth"),
              ("`bphsEighth`, **night**:", True, "bphsEighth"),
              ("`afterSaturn` (PVR Table 10), **day**:", False, "afterSaturn"),
              ("`afterSaturn`, **night**:", True, "afterSaturn")]
    days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    for heading, night, scheme in tables:
        for row in _vec.md_table_after(SPEC, heading):
            w = days.index(row[0])
            exp = [None if x == "-" else CODE[x] for x in row[1:9]]
            c.eq("%s %s night=%s" % (scheme, row[0], night), dj.portion_lords(w, night, scheme),
                 exp)
    # PVR §4.3: Thursday night 18:00-06:00, Jupiter 4th part 22:30-24:00, middle 23:15
    day = {"sunrise": 0.25, "sunset": 0.75, "next_sunrise": 1.25, "vara": 4}
    for scheme in ("bphsEighth", "afterSaturn"):
        t = dj.portion_instant(0.9, day, "Ju", "middle", scheme)
        c.close("PVR Thu night Yamaghantaka %s" % scheme, t * 1440, (23 * 60 + 15), 1e-6)
    c.done()


def _local_secs(jd, tz):
    return ((jd + 0.5 + tz / 24.0) % 1.0) * 86400.0


def _hms_secs(s):
    h, m, sec = s.split(":")
    return int(h) * 3600 + int(m) * 60 + float(sec)


def test_end_to_end_charts():
    """JM §13 end-to-end charts C-A, C-B, C-C (sunrise: upper limb + refraction, 10 °C)."""
    c = Checker("JM end-to-end C-A/C-B/C-C")
    E = {
        "C-A": dict(sr="05:49:03", ss="19:02:21", nsr="05:49:36", vara=4, night=True,
                    planets="SU Cn 27°59′20″, MO Cn 03°59′01″, MA Ge 07°27′22″, ME Cn 13°40′27″, "
                            "JU Li 25°52′40″, VE Cn 22°33′40″, SA Cn 20°28′23″, RA Ta 05°04′11″, "
                            "KE Sc 05°04′11″",
                    asc="Ta 07°43′56″", dmin=1090.9356, s0=117.261157,
                    BL="Ar 29°59′42″", HL="Aq 02°43′44″", GL="Ta 10°55′50″", SL="Ta 25°17′19″",
                    PP="Vi 22°40′01″", PPsr="Vi 21°56′21″", VL="Ar",
                    sat_part=("01:46:53", "03:07:48"),
                    gulika=("Ge 04°35′45″", "Ge 13°48′26″", "Ge 22°43′07″"),
                    kaala=("Cn 01°26′49″", "Cn 18°42′36″"),
                    others={"mrityu": "Pi 10°56′56″", "ardhaprahara": "Ar 08°58′02″",
                            "yamaghantaka": "Ta 03°42′10″"},
                    dign="SU NEUTRAL, MO OWN, MA NEUTRAL, ME GREAT_ENEMY, JU NEUTRAL, "
                         "VE GREAT_ENEMY, SA GREAT_ENEMY",
                    dign_nat="SU FRIEND, MO OWN, MA ENEMY, ME ENEMY, JU ENEMY, VE ENEMY, SA ENEMY",
                    moon_nak=(8, 1), ul_twelfth="Le"),
        "C-B": dict(sr="06:00:37", ss="19:17:04", nsr="06:00:45", vara=5, night=False,
                    planets="SU Ge 00°07′25″, MO Aq 17°44′55″, MA Pi 17°06′15″, ME Ta 11°27′54″, "
                            "JU Ge 22°05′57″, VE Ar 24°42′26″, SA Cp 00°19′18″, RA Cp 15°59′10″",
                    asc="Cn 29°52′08″", dmin=269.3833, s0=sign_dms("Ta 29°56′42″"),
                    BL="Le 07°17′27″", HL="Li 14°38′12″", GL="Ta 06°40′27″", SL="Ta 29°04′50″",
                    PP="Ge 27°02′25″", PPsr="Li 26°51′42″", VL="Aq",
                    sat_part=("07:40:10", "09:19:43"),
                    gulika=("Ge 21°44′22″", "Cn 02°49′24″", "Cn 13°56′12″"),
                    kaala=("Cn 25°11′05″", "Le 18°15′03″"),
                    yama=("Li 27°57′51″", "Sc 20°09′54″"),
                    dign="SU FRIEND, MO FRIEND, MA GREAT_FRIEND, ME GREAT_FRIEND, JU NEUTRAL, "
                         "VE FRIEND, SA OWN",
                    moon_nak=(24, 4)),
        "C-C": dict(sr="08:06:09", ss="16:01:36", nsr="08:06:04", vara=6, night=False,
                    planets="SU Sg 16°30′57″, MO Li 19°28′14″, MA Aq 04°06′36″, ME Sg 08°02′10″, "
                            "JU Ar 01°24′00″, VE Sc 07°42′45″, SA Ar 16°32′33″, RA Cn 11°11′15″",
                    asc="Ar 00°09′41″", dmin=233.8376, s0=sign_dms("Sg 16°21′01″"),
                    BL="Aq 14°48′34″", HL="Ar 13°16′08″", GL="Li 08°38′50″", SL="Pi 15°51′56″",
                    PP="Cn 15°42′14″", PPsr="Cn 15°32′18″", VL="Ta",
                    sat_part=("08:06:09", "09:05:35"),
                    gulika=("Sg 14°33′02″", "Sg 22°39′53″", "Cp 01°55′51″"),
                    kaala=("Cp 12°44′41″", "Aq 10°34′30″"),
                    dign="SU NEUTRAL, MO FRIEND, MA FRIEND, ME ENEMY, JU GREAT_FRIEND, "
                         "VE FRIEND, SA DEBILITATED",
                    moon_nak=(15, 4), ul_twelfth="Ta"),
    }
    tol_t = 1.0  # seconds: printed to whole seconds
    tol_a = 1.0 * ARCSEC + 1e-9
    tol_s = 2.0 * ARCSEC  # JM: sunrise-dependent values +-2"
    for name, e in E.items():
        jd, lat, lon, tz, lons, asc = _chart(name)
        day = astro.hindu_day(jd, lat, lon, UPPER10)
        c.close(name + " sunrise", _local_secs(day["sunrise"], tz), _hms_secs(e["sr"]), tol_t)
        c.close(name + " sunset", _local_secs(day["sunset"], tz), _hms_secs(e["ss"]), tol_t)
        c.close(name + " next sunrise", _local_secs(day["next_sunrise"], tz),
                _hms_secs(e["nsr"]), tol_t)
        c.eq(name + " vara", day["vara"], e["vara"])
        c.eq(name + " night", jd >= day["sunset"], e["night"])
        for part in e["planets"].split(","):
            p, txt = part.strip().split(" ", 1)
            c.close("%s %s" % (name, p), lons[CODE[p]], sign_dms(txt), tol_a, angle=True)
        c.close(name + " ASC", asc, sign_dms(e["asc"]), tol_a, angle=True)
        dmin = (jd - day["sunrise"]) * 1440.0
        c.close(name + " dmin", dmin, e["dmin"], 0.0002)
        s0 = astro.body(day["sunrise"], "Su")["lon"]
        c.close(name + " S0", s0, e["s0"], 1e-6 if name == "C-A" else tol_a, angle=True)
        c.close(name + " BL", dj.bhava_lagna(s0, dmin), sign_dms(e["BL"]), tol_s, angle=True)
        c.close(name + " HL", dj.hora_lagna(s0, dmin), sign_dms(e["HL"]), tol_s, angle=True)
        c.close(name + " GL", dj.ghati_lagna(s0, dmin), sign_dms(e["GL"]), tol_s, angle=True)
        c.close(name + " SL", dj.sree_lagna(lons["Mo"], asc), sign_dms(e["SL"]), tol_s,
                angle=True)
        c.close(name + " PP", dj.pranapada(lons["Su"], dmin), sign_dms(e["PP"]), tol_s,
                angle=True)
        c.close(name + " PP(sunrise)", dj.pranapada(s0, dmin), sign_dms(e["PPsr"]), tol_s,
                angle=True)
        hl = dj.hora_lagna(s0, dmin)
        c.eq(name + " VL", SIGNS[dj.varnada_sign(astro.sign_index(asc), astro.sign_index(hl))],
             e["VL"])
        # Saturn part (bphsEighth) local times
        t0 = dj.portion_instant(jd, day, "Sa", "start")
        t1 = dj.portion_instant(jd, day, "Sa", "end")
        c.close(name + " Sa part start", _local_secs(t0, tz), _hms_secs(e["sat_part"][0]), tol_t)
        c.close(name + " Sa part end", _local_secs(t1, tz), _hms_secs(e["sat_part"][1]), tol_t)
        for pt, exp in zip(("start", "middle", "end"), e["gulika"]):
            t = dj.time_upagrahas(jd, lat, lon, day, gulika_point=pt, mandi_point=pt)
            c.close("%s gulika %s" % (name, pt), t["gulika"], sign_dms(exp), tol_s, angle=True)
            c.close("%s mandi %s" % (name, pt), t["mandi"], sign_dms(exp), tol_s, angle=True)
        for scheme, exp in zip(("bphsEighth", "afterSaturn"), e["kaala"]):
            t = dj.time_upagrahas(jd, lat, lon, day, lordless=scheme)
            c.close("%s kaala %s" % (name, scheme), t["kaala"], sign_dms(exp), tol_s, angle=True)
        if "yama" in e:
            for scheme, exp in zip(("bphsEighth", "afterSaturn"), e["yama"]):
                t = dj.time_upagrahas(jd, lat, lon, day, lordless=scheme)
                c.close("%s yamaghantaka %s" % (name, scheme), t["yamaghantaka"], sign_dms(exp),
                        tol_s, angle=True)
        for k, exp in e.get("others", {}).items():
            for scheme in ("bphsEighth", "afterSaturn"):
                t = dj.time_upagrahas(jd, lat, lon, day, lordless=scheme)
                c.close("%s %s %s" % (name, k, scheme), t[k], sign_dms(exp), tol_s, angle=True)
        signs = {p: astro.sign_index(l) for p, l in lons.items()}
        for part in e["dign"].split(","):
            p, lab = part.split()
            c.eq("%s dignity %s" % (name, p), dj.dignity(CODE[p], lons[CODE[p]], signs), lab)
        for part in e.get("dign_nat", "").split(",") if "dign_nat" in e else []:
            p, lab = part.split()
            c.eq("%s naisargika dignity %s" % (name, p),
                 dj.dignity(CODE[p], lons[CODE[p]], signs, "naisargika"), lab)
        nk = astro.nakshatra_pada(lons["Mo"])
        c.eq(name + " Moon nakshatra", (nk["index"] + 1, nk["pada"]), e["moon_nak"])
        if "ul_twelfth" in e:
            a = dj.arudhas(asc, lons, co_lord="parashariSingle")
            c.eq(name + " UL (twelfth)", SIGNS[a["A12"]], e["ul_twelfth"])
        if name == "C-A":
            c.eq("C-A rasi aspects of Ta", dj.rasi_aspects(S("Ta")), {S("Cn"), S("Li"), S("Cp")})
    # AR-01 upapada (twelfth) = Li
    signs = _signs_chart("ME Pi, VE Pi, SU Pi, MA Ar, JU Ar, SA Ar, MO Ge")
    lons = {p: s * 30 + 15.0 for p, s in signs.items()}
    c.eq("AR-01 UL twelfth", SIGNS[dj.arudha(12, S("Vi"), signs, lons,
                                             co_lord="parashariSingle")], "Li")
    c.done()


if __name__ == "__main__":
    _vec.run_module(globals())
