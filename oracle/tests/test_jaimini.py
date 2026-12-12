"""Oracle tests for jaimini.py against docs/spec/jaimini-misc.md §13 (JM): chara karakas, arudhas and co-lords,
special lagnas, upagrahas and the JM §13 end-to-end charts (which also check dignity.py labels). Split out of
test_dignity_jaimini.py (plan C2).

E8 (plan-final §5): every external vector of test/fixtures/external/E8.json (kārakāṃśa, varga ārūḍhas, Gulika/Māndi
conventions, polar availability), the JM §13 rows T-KK, T-VA, T-MD and T-PO, the §9.3.1 Kerala-table proof, the
AC §6.4 Vedic-day seam against E5.json's JPL vectors, and the JM §17 `jaimini2-ext` section.

Run: python -I -m pytest oracle/tests/test_jaimini.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import contextlib
import io
import json
import math
import os

import _vec
from _vec import Checker, SIGNS, sign_dms, compact

import swisseph as swe
import astro
import dignity as dg
import dump
import dump_settings as dsx
import jaimini as jm

SPEC = _vec.read_spec("jaimini-misc.md")
S = SIGNS.index
ARCSEC = 1.0 / 3600.0
ARCMIN = 1.0 / 60.0
CODE = {"SU": "Su", "MO": "Mo", "MA": "Ma", "ME": "Me", "JU": "Ju", "VE": "Ve", "SA": "Sa",
        "RA": "Ra", "KE": "Ke"}

astro.init()


def _signs_chart(spec):
    """'SU Ar, MO Cn, ...' -> {code: sign index}."""
    out = {}
    for part in spec.split(","):
        p, s = part.split()
        out[CODE[p]] = S(s)
    return out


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
    c.eq("CK-01", _karaka_str(jm.chara_karakas(lons)),
         _parse_karakas("ME AK, VE AmK, RA BK, MO MK, MA PiK, SA PK, SU GK, JU DK"))
    c.eq("CK-02", _karaka_str(jm.chara_karakas(lons, "sevenNoPitri")),
         _parse_karakas("ME AK, VE AmK, MO BK, MA MK, SA PK, SU GK, JU DK"))
    adv = {"Me": 25 + 18 / 60, "Mo": 20 + 28 / 60, "Ve": 17 + 21 / 60, "Ma": 13 + 51 / 60,
           "Su": 12 + 47 / 60, "Ju": 5 + 40 / 60, "Sa": 2 + 28 / 60}
    lons3 = {p: 30.0 * i + a for i, (p, a) in enumerate(adv.items())}
    lons3["Ra"] = 1 + 43 / 60
    c.eq("CK-03", _karaka_str(jm.chara_karakas(lons3)),
         _parse_karakas("RA AK, ME AmK, MO BK, VE MK, MA PiK, SU PK, JU GK, SA DK"))
    lons4 = {"Su": 10.5, "Mo": 40.5, "Ma": 75.0, "Me": 100.0, "Ju": 130.25, "Ve": 200.1,
             "Sa": 250.0, "Ra": 330.0}
    r4 = jm.chara_karakas(lons4)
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
        c.eq("%s %s %s" % (name, node, scheme), _karaka_str(jm.chara_karakas(lons_c, scheme)),
             _parse_karakas(e))
    c.done()


def test_arudhas():
    """JM §13 T-AR AR-01..05, single-pada vectors, upapada checks."""
    c = Checker("JM T-AR arudhas")
    signs = _signs_chart("ME Pi, VE Pi, SU Pi, MA Ar, JU Ar, SA Ar, MO Ge")
    lons = {p: s * 30 + 15.0 for p, s in signs.items()}
    asc = S("Vi")
    got = [SIGNS[jm.arudha(n, asc, signs, lons, co_lord="parashariSingle")] for n in range(1, 13)]
    c.eq("AR-01", got, "Ge Le Vi Le Ar Ge Ta Cp Cp Vi Ta Li".split())

    exp = {
        ("C-A", "bphs"): "Vi, Le, Ar, Ge, Ta, Cp, Cp, Le, Li, Sg, Ta, Le",
        ("C-A", "none"): "Vi, Le, Cn, Ge, Ta, Ar, Cp, Le, Cp, Sg, Ta, Le",
        ("C-B", "bphs"): "Vi, Ar, Cp, Cn, Cn, Vi, Li, Sg, Ge, Aq, Pi, Ar",
        ("C-C", "bphs"): "Sg, Aq, Pi, Li, Ar, Sg, Sg, Aq, Le, Ar, Ge, Ta",
    }
    for (name, exc), e in exp.items():
        lons_c, asc_c = _chart(name)[4], _chart(name)[5]
        a = jm.arudhas(asc_c, lons_c, exceptions=exc, co_lord="parashariSingle")
        c.eq("%s exceptions=%s" % (name, exc), [SIGNS[a["A%d" % n]] for n in range(1, 13)],
             [x.strip() for x in e.split(",")])

    single = [("Ar", "Ar", "Cp", "Ar"), ("Ar", "Li", "Cp", "Ar"), ("Ar", "Cn", "Cn", "Li"),
              ("Ar", "Cp", "Cn", "Li"), ("Ar", "Ta", "Ge", "Ge"), ("Ar", "Pi", "Aq", "Aq"),
              ("Vi", "Vi", "Ge", "Vi"), ("Vi", "Pi", "Ge", "Vi"), ("Vi", "Sg", "Sg", "Pi"),
              ("Vi", "Ge", "Sg", "Pi"), ("Cn", "Le", "Vi", "Vi"), ("Aq", "Sc", "Ta", "Le")]
    for h, l, eb, en in single:
        lord = dg.LORD[S(h)]
        sg = {p: 0 for p in dg.NINE}
        sg[lord] = S(l)
        ln = {p: s * 30 + 15.0 for p, s in sg.items()}
        for exc, e in (("bphs", eb), ("none", en)):
            got = jm.arudha(1, S(h), sg, ln, exceptions=exc, co_lord="parashariSingle")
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
        c.eq(name, jm.stronger_co_lord(h, signs, lons), exp)
    c.done()


# ------------------------------------------------------------------ §8 special lagnas


def test_special_lagnas_pure():
    """JM §13 T-SL SL-01..SL-12, Varnada table (4 settings), Pranapada."""
    c = Checker("JM T-SL special lagnas")
    s0 = 294 + 17 / 60
    c.close("SL-01 HL", jm.hora_lagna(s0, 766), sign_dms("Aq 17°17′"), ARCMIN, angle=True)
    c.close("SL-02 GL", jm.ghati_lagna(s0, 766), sign_dms("Vi 21°47′"), ARCMIN, angle=True)
    c.close("SL-03 BL", jm.bhava_lagna(s0, 766), sign_dms("Le 05°47′"), ARCMIN, angle=True)
    s0 = sign_dms("Ta 12°11′")
    c.close("SL-04 HL", jm.hora_lagna(s0, 1252.5), sign_dms("Aq 08°26′"), ARCMIN, angle=True)
    c.close("SL-05 GL", jm.ghati_lagna(s0, 1252.5), sign_dms("Vi 17°48′30″"), ARCMIN,
            angle=True)
    c.close("SL-06 SL", jm.sree_lagna(compact("13Li06"), compact("25Vi05")),
            sign_dms("Pi 18°47′"), ARCMIN, angle=True)
    c.close("SL-07 SL", jm.sree_lagna(compact("15Le29"), compact("14Sc19")),
            sign_dms("Cp 12°22′"), ARCMIN, angle=True)
    c.close("SL-08 HL", jm.hora_lagna(359.5, 1), 0.0, 1e-9, angle=True)
    c.close("SL-09 GL", jm.ghati_lagna(359.5, 24), 29.5, 1e-9, angle=True)
    c.close("SL-10 BL", jm.bhava_lagna(10.0, 1440), 10.0, 1e-9, angle=True)
    c.close("SL-11 SL", jm.sree_lagna(120.0, 100.0), 100.0, 1e-9, angle=True)
    c.close("SL-12 SL", jm.sree_lagna(126.6666666667, 100.0), 280.0, 1e-6, angle=True)

    settings = [("signParity", "lagnaParity"), ("signParity", "resultParity"),
                ("countParity", "lagnaParity"), ("countParity", "resultParity")]
    for row in _vec.md_table_after(SPEC, "Varnada (sign-only) [SCRIPT"):
        for (a, f), e in zip(settings, row[2:6]):
            c.eq("VL %s/%s %s+%s" % (row[0], row[1], a, f),
                 SIGNS[jm.varnada_sign(S(row[0]), S(row[1]), a, f)], e)

    for sun, dmin, e in [(10.0, 0, "Ar 10°00′"), (40.0, 0, "Cp 10°00′"), (70.0, 0, "Li 10°00′"),
                         (10.0, 6.0, "Ta 10°00′"), (10.0, 3.0, "Ar 25°00′"),
                         (355.0, 7.5, "Vi 02°30′")]:
        c.close("PP sun %r d %r" % (sun, dmin), jm.pranapada(sun, dmin), sign_dms(e), 1e-9,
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
        got = jm.sun_upagrahas(sun)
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
            c.eq("%s %s night=%s" % (scheme, row[0], night), jm.portion_lords(w, night, scheme),
                 exp)
    # PVR §4.3: Thursday night 18:00-06:00, Jupiter 4th part 22:30-24:00, middle 23:15
    day = {"sunrise": 0.25, "sunset": 0.75, "next_sunrise": 1.25, "vara": 4}
    for scheme in ("bphsEighth", "afterSaturn"):
        t = jm.portion_instant(0.9, day, "Ju", "middle", scheme)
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
        c.close(name + " BL", jm.bhava_lagna(s0, dmin), sign_dms(e["BL"]), tol_s, angle=True)
        c.close(name + " HL", jm.hora_lagna(s0, dmin), sign_dms(e["HL"]), tol_s, angle=True)
        c.close(name + " GL", jm.ghati_lagna(s0, dmin), sign_dms(e["GL"]), tol_s, angle=True)
        c.close(name + " SL", jm.sree_lagna(lons["Mo"], asc), sign_dms(e["SL"]), tol_s,
                angle=True)
        c.close(name + " PP", jm.pranapada(lons["Su"], dmin), sign_dms(e["PP"]), tol_s,
                angle=True)
        c.close(name + " PP(sunrise)", jm.pranapada(s0, dmin), sign_dms(e["PPsr"]), tol_s,
                angle=True)
        hl = jm.hora_lagna(s0, dmin)
        c.eq(name + " VL", SIGNS[jm.varnada_sign(astro.sign_index(asc), astro.sign_index(hl))],
             e["VL"])
        # Saturn part (bphsEighth) local times
        t0 = jm.portion_instant(jd, day, "Sa", "start")
        t1 = jm.portion_instant(jd, day, "Sa", "end")
        c.close(name + " Sa part start", _local_secs(t0, tz), _hms_secs(e["sat_part"][0]), tol_t)
        c.close(name + " Sa part end", _local_secs(t1, tz), _hms_secs(e["sat_part"][1]), tol_t)
        for pt, exp in zip(("start", "middle", "end"), e["gulika"]):
            t = jm.time_upagrahas(jd, lat, lon, day, gulika_point=pt, mandi_point=pt)
            c.close("%s gulika %s" % (name, pt), t["gulika"], sign_dms(exp), tol_s, angle=True)
            c.close("%s mandi %s" % (name, pt), t["mandi"], sign_dms(exp), tol_s, angle=True)
        for scheme, exp in zip(("bphsEighth", "afterSaturn"), e["kaala"]):
            t = jm.time_upagrahas(jd, lat, lon, day, lordless=scheme)
            c.close("%s kaala %s" % (name, scheme), t["kaala"], sign_dms(exp), tol_s, angle=True)
        if "yama" in e:
            for scheme, exp in zip(("bphsEighth", "afterSaturn"), e["yama"]):
                t = jm.time_upagrahas(jd, lat, lon, day, lordless=scheme)
                c.close("%s yamaghantaka %s" % (name, scheme), t["yamaghantaka"], sign_dms(exp),
                        tol_s, angle=True)
        for k, exp in e.get("others", {}).items():
            for scheme in ("bphsEighth", "afterSaturn"):
                t = jm.time_upagrahas(jd, lat, lon, day, lordless=scheme)
                c.close("%s %s %s" % (name, k, scheme), t[k], sign_dms(exp), tol_s, angle=True)
        signs = {p: astro.sign_index(l) for p, l in lons.items()}
        for part in e["dign"].split(","):
            p, lab = part.split()
            c.eq("%s dignity %s" % (name, p), dg.dignity(CODE[p], lons[CODE[p]], signs), lab)
        for part in e.get("dign_nat", "").split(",") if "dign_nat" in e else []:
            p, lab = part.split()
            c.eq("%s naisargika dignity %s" % (name, p),
                 dg.dignity(CODE[p], lons[CODE[p]], signs, "naisargika"), lab)
        nk = astro.nakshatra_pada(lons["Mo"])
        c.eq(name + " Moon nakshatra", (nk["index"] + 1, nk["pada"]), e["moon_nak"])
        if "ul_twelfth" in e:
            a = jm.arudhas(asc, lons, co_lord="parashariSingle")
            c.eq(name + " UL (twelfth)", SIGNS[a["A12"]], e["ul_twelfth"])
        if name == "C-A":
            c.eq("C-A rasi aspects of Ta", dg.rasi_aspects(S("Ta")), {S("Cn"), S("Li"), S("Cp")})
    # AR-01 upapada (twelfth) = Li
    signs = _signs_chart("ME Pi, VE Pi, SU Pi, MA Ar, JU Ar, SA Ar, MO Ge")
    lons = {p: s * 30 + 15.0 for p, s in signs.items()}
    c.eq("AR-01 UL twelfth", SIGNS[jm.arudha(12, S("Vi"), signs, lons,
                                             co_lord="parashariSingle")], "Li")
    c.done()


# ================================================================== E8 (plan-final §5): JM §6.1-§6.2, §7.4, §8.7, §9.3-§9.4

E8 = json.load(open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E8.json"), encoding="utf-8"))
E8V = {v["id"]: v for v in E8["vectors"]}
# Fixed UTC offsets of the zones the E8 vectors use, on their dates (no tz lookup in the oracle): IST is +5:30 all
# year; Europe/Oslo is CET (+1) from 2026-10-25 to 2027-03-28, which covers every T-PO date (Nov-Dec 2026).
ZONE_OFFSET_H = {"Asia/Kolkata": 5.5, "Europe/Oslo": 1.0, "Europe/Moscow": 3.0, "UTC": 0.0}
MS = 1.0 / 86400000.0  # 1 ms in days


def _iso_jd(iso, tz):
    """'YYYY-MM-DDTHH:MM:SS' local civil time in zone tz -> JD UT."""
    date, time = iso.split("T")
    y, mo, d = (int(x) for x in date.split("-"))
    if tz == "Europe/Oslo":
        assert (y, mo) in ((2026, 11), (2026, 12)), "CET offset is only asserted for Nov-Dec 2026"
    if tz == "Europe/Moscow":
        assert y == 2020, "MSK = UTC+3 is only asserted for 2020 (permanent since 2014-10-26, no DST)"
    return swe.julday(y, mo, d, _hms_secs(time) / 3600.0 - ZONE_OFFSET_H[tz])


def _printed_dms(txt):
    """'2 Pi 28\\' 59.81"' or 'Aries 14°43\\'' -> absolute degrees."""
    long_names = {"Aries": "Ar", "Taurus": "Ta", "Gemini": "Ge", "Cancer": "Cn", "Leo": "Le", "Virgo": "Vi",
                  "Libra": "Li", "Scorpio": "Sc", "Sagittarius": "Sg", "Capricorn": "Cp", "Aquarius": "Aq",
                  "Pisces": "Pi"}
    t = txt.replace("°", " ").replace("'", " ").replace('"', " ").split()
    if t[0] in long_names:  # 'Aries 14 43'
        sg, d, m, sec = long_names[t[0]], float(t[1]), float(t[2]), 0.0
    else:  # '2 Pi 28 59.81'
        d, sg, m, sec = float(t[0]), t[1], float(t[2]), float(t[3]) if len(t) > 3 else 0.0
    return 30 * S(sg) + d + m / 60.0 + sec / 3600.0


def _d1(v):
    return {k: x["deg"] for k, x in v["input"]["d1"].items()}


def _assign(res):
    """chara_karakas result -> {name: [planets] or None (vacant)}."""
    return {k: (list(ps) if ps else None) for k, ps in res.items()}


def _warn_view(w):
    return {"code": w["code"], "severity": w["severity"], "data": w["data"]}


# ------------------------------------------------------------------ JM §6.1-§6.2 kārakāṃśa

def test_e8_karakamsha_external():
    """E8.json E8-KK-01..04 (PVR-JH printouts) and E8-KK-06 (tie rule, constructed input)."""
    c = Checker("E8 KK kārakāṃśa (external)")
    for vid in ("E8-KK-01", "E8-KK-02", "E8-KK-03", "E8-KK-04", "E8-KK-06"):
        v = E8V[vid]
        lons = {p: x for p, x in _d1(v).items() if p != "Asc"}
        exp = v["expected"]
        kk = jm.karakamsha(lons)
        c.eq(vid + " candidates", kk["candidates"], exp["karakamsha"]["candidates"])
        c.eq(vid + " candidate sign names", [SIGNS[s] for _p, s in kk["candidates"]],
             exp["karakamsha"]["candidateSignNames"])
        c.eq(vid + " ambiguous", kk["ambiguous"], exp["karakamsha"]["ambiguous"])
        c.eq(vid + " ruleId", kk["ruleId"], exp["karakamsha"]["ruleId"])
        if "atmakaraka" in exp:
            c.eq(vid + " AK group", jm.chara_karakas(lons)["AK"], exp["atmakaraka"])
        if "charaKarakas" in v.get("published", {}):  # the JHora printout's own karaka column
            c.eq(vid + " printed chara karakas", _karaka_str(jm.chara_karakas(lons)), v["published"]["charaKarakas"])
        if "navamsaSignOfAK" in v.get("published", {}):
            c.eq(vid + " printed navamsa of AK", SIGNS[kk["candidates"][0][1]], v["published"]["navamsaSignOfAK"])
        if "assignments" in exp:
            c.eq(vid + " assignments", _assign(jm.chara_karakas(lons)), exp["assignments"])
        if "warnings" in exp:
            c.eq(vid + " warnings", [_warn_view(w) for w in jm.karaka_ties(lons)], exp["warnings"])
    # JM §6.1 message example (the KK-06 data): exact text
    lons6 = {p: x for p, x in _d1(E8V["E8-KK-06"]).items()}
    c.eq("KK-06 KARAKA_TIE message (JM §6.1 example)", jm.karaka_ties(lons6)[0]["message"],
         "Sun and Venus have the same advancement (25°30′00″): both are AK; AmK has no graha (use the sthira kāraka).")
    c.eq("KK-06 KARAKA_TIE source", jm.karaka_ties(lons6)[0]["source"], "jaimini-misc §6.1")
    c.done()


def test_e8_karakamsha_spec_rows():
    """JM §13 T-KK KK-05, KK-07, KK-08 [SCRIPT rows of the spec]."""
    c = Checker("JM T-KK kārakāṃśa (spec rows)")
    for (name, node), exp in {("C-A", "mean"): [["Su", S("Pi")]], ("C-A", "true"): [["Su", S("Pi")]],
                              ("C-B", "mean"): [["Ve", S("Sc")]], ("C-C", "mean"): [["Mo", S("Pi")]],
                              ("C-C", "true"): [["Ra", S("Li")]]}.items():
        lons = jm.chart_longitudes(CHARTS[name][0], node)
        c.eq("KK-05 %s %s" % (name, node), jm.karakamsha(lons)["candidates"], exp)
    base = {p: x for p, x in _d1(E8V["E8-KK-06"]).items()}
    k7 = dict(base, Su=25.5 + 0.5 / 3600.0)
    c.eq("KK-07 full AK", jm.chara_karakas(k7)["AK"], ["Su"])
    c.eq("KK-07 full AmK", jm.chara_karakas(k7)["AmK"], ["Ve"])
    c.eq("KK-07 full karakamsha", jm.karakamsha(k7), {"candidates": [["Su", S("Sc")]], "ambiguous": False,
                                                       "ruleId": "jaimini.karakamsha.rath-pvr"})
    c.eq("KK-07 full no tie", jm.karaka_ties(k7), [])
    c.eq("KK-07 arcsecond = KK-06", _assign(jm.chara_karakas(k7, tie_precision="arcsecond")),
         E8V["E8-KK-06"]["expected"]["assignments"])
    c.eq("KK-07 arcsecond karakamsha", jm.karakamsha(k7, tie_precision="arcsecond")["candidates"],
         [["Su", S("Sc")], ["Ve", S("Aq")]])
    w7 = jm.karaka_ties(k7, tie_precision="arcsecond")
    c.eq("KK-07 arcsecond tie", [_warn_view(w) for w in w7],
         [{"code": "KARAKA_TIE", "severity": "warning",
           "data": {"karaka": "AK", "planets": "Su,Ve", "vacant": "AmK", "tiePrecision": "arcsecond"}}])
    ck04 = {"Su": 10.5, "Mo": 40.5, "Ma": 75.0, "Me": 100.0, "Ju": 130.25, "Ve": 200.1, "Sa": 250.0, "Ra": 330.0}
    c.eq("KK-08 karakamsha (Ra at 0° Pi -> D9 Cn)", jm.karakamsha(ck04),
         {"candidates": [["Ra", S("Cn")]], "ambiguous": False, "ruleId": "jaimini.karakamsha.rath-pvr"})
    c.eq("KK-08 ties", [_warn_view(w) for w in jm.karaka_ties(ck04)],
         [{"code": "KARAKA_TIE", "severity": "info",
           "data": {"karaka": "MK", "planets": "Su,Mo", "vacant": "PiK", "tiePrecision": "full"}},
          {"code": "KARAKA_TIE", "severity": "info",
           "data": {"karaka": "GK", "planets": "Me,Sa", "vacant": "DK", "tiePrecision": "full"}}])
    c.eq("KK-08 MK message", jm.karaka_ties(ck04)[0]["message"],
         "Sun and Moon have the same advancement (10°30′00″): both are MK; PiK has no graha (use the sthira kāraka).")
    # sevenMatruPutraSame names a shared karaka 'MK/PK'; a three-way tie says 'all' and 'have'
    three = {"Su": 5.0, "Mo": 35.0, "Ma": 65.0, "Me": 100.0, "Ju": 131.0, "Ve": 162.0, "Sa": 193.0, "Ra": 330.0}
    w3 = jm.karaka_ties(three, "sevenMatruPutraSame")
    c.eq("3-way tie (7 karakas): data", [w["data"] for w in w3],
         [{"karaka": "PiK", "planets": "Su,Mo,Ma", "vacant": "GK,DK", "tiePrecision": "full"}])
    c.eq("3-way tie message", w3[0]["message"],
         "Sun, Moon and Mars have the same advancement (5°00′00″): all are PiK; GK and DK have no graha "
         "(use the sthira kāraka).")
    # JM §6.1: Rāhu in a tie is named in IAST (Rāhu measured from the end of his sign: 30 - 20 = 10 = the Sun's 10)
    ra_tie = {"Su": 10.0, "Mo": 38.0, "Ma": 66.0, "Me": 105.0, "Ju": 125.0, "Ve": 154.0, "Sa": 243.0, "Ra": 350.0}
    wr = jm.karaka_ties(ra_tie)
    c.eq("Rāhu tie: data", [(w["severity"], w["data"]) for w in wr],
         [("info", {"karaka": "AmK", "planets": "Su,Ra", "vacant": "BK", "tiePrecision": "full"})])
    c.eq("Rāhu tie: message", wr[0]["message"],
         "Sun and R\u0101hu have the same advancement (10°00′00″): both are AmK; BK has no graha "
         "(use the sthira k\u0101raka).")
    c.done()


# ------------------------------------------------------------------ JM §7.4 varga ārūḍhas


def _va_check(c, vid, lons, asc, vk, exp):
    got = jm.varga_arudhas(asc, lons, [vk])[vk]
    c.eq("%s %s lagna" % (vid, vk), got["lagna"], exp["lagnaSign"])
    if "padas" in exp:
        c.eq("%s %s padas" % (vid, vk), got["padas"], exp["padas"])
        c.eq("%s %s pada names" % (vid, vk), [SIGNS[x] for x in got["padas"]], exp["padaNames"])
    if "al" in exp:
        c.eq("%s %s AL" % (vid, vk), got["padas"][0], exp["al"])
    if "alName" in exp:
        c.eq("%s %s AL name" % (vid, vk), SIGNS[got["padas"][0]], exp["alName"])
    if "ul" in exp:
        c.eq("%s %s UL" % (vid, vk), got["ul"], exp["ul"])
        c.eq("%s %s UL house" % (vid, vk), got["ul_house"], exp["ulHouse"])
    if "ulName" in exp:
        c.eq("%s %s UL name" % (vid, vk), SIGNS[got["ul"]], exp["ulName"])
    for k, lr in exp.get("coLords", {}).items():
        c.eq("%s %s co-lord %s" % (vid, vk, k), got["co_lords"][k], lr)
    return got


def test_e8_varga_arudhas_external():
    """E8.json E8-VA-01..07 (PVR-JH printouts and PVR Exercise 12), plus the spec's parashariSingle contrasts."""
    c = Checker("E8 VA varga ārūḍhas (external)")
    for vid in ("E8-VA-01", "E8-VA-02", "E8-VA-03", "E8-VA-04", "E8-VA-05", "E8-VA-06", "E8-VA-07"):
        v = E8V[vid]
        d1 = _d1(v)
        asc = d1.pop("Asc")
        varga = v["input"]["varga"]
        if isinstance(varga, list):
            for vk in varga:
                _va_check(c, vid, d1, asc, vk, v["expected"][vk])
                c.eq("%s %s names" % (vid, vk),
                     "lagna %s, AL %s" % (SIGNS[jm.varga_arudhas(asc, d1, [vk])[vk]["lagna"]],
                                         SIGNS[jm.varga_arudhas(asc, d1, [vk])[vk]["padas"][0]]),
                     v["expected"]["names"][vk])
        else:
            _va_check(c, vid, d1, asc, varga, v["expected"])
    # JM §13 T-VA: VA-03 and VA-06 under parashariSingle
    for vid, vk, al in (("E8-VA-03", "D24", "Pi"), ("E8-VA-06", "D9", "Sc")):
        d1 = _d1(E8V[vid])
        asc = d1.pop("Asc")
        got = jm.varga_arudhas(asc, d1, [vk], co_lord="parashariSingle")[vk]
        c.eq("%s parashariSingle AL" % vid, SIGNS[got["padas"][0]], al)
        c.eq("%s parashariSingle co-lords" % vid, got["co_lords"],
             {"scorpio": ["Ma", "parashariSingle"], "aquarius": ["Sa", "parashariSingle"]})
    # VA-01 is PVR Exercise 12 = CL-07: Sc -> MA (rule 1, 2 vs 1), Aq -> RA (rule 1, 1 vs 0)
    c.done()


def test_e8_book_vectors_robust_to_printing():
    """E8.json howObtained: every asserted KK/VA value is unchanged when any one printed longitude moves by -0.5',
    +0.5' or +0.99' (rounding or truncation of the printout). Re-checked here independently."""
    c = Checker("E8 KK/VA printout robustness")
    shifts = (-0.5 / 60.0, 0.5 / 60.0, 0.99 / 60.0)
    for vid in ("E8-KK-01", "E8-KK-02", "E8-KK-03", "E8-KK-04", "E8-VA-01", "E8-VA-02", "E8-VA-03", "E8-VA-04",
                "E8-VA-05", "E8-VA-06", "E8-VA-07"):
        v = E8V[vid]
        base = _d1(v)
        for body in base:
            for dlt in shifts:
                d1 = dict(base)
                d1[body] = astro.norm(d1[body] + dlt)
                asc = d1.pop("Asc")
                lab = "%s %s%+.2f'" % (vid, body, dlt * 60)
                if v["kind"] == "karakamshaFromLongitudes":
                    lons = {p: x for p, x in d1.items() if p != "Ke"}
                    c.eq(lab + " karakamsha", jm.karakamsha(lons)["candidates"],
                         v["expected"]["karakamsha"]["candidates"])
                    continue
                varga = v["input"]["varga"]
                for vk in (varga if isinstance(varga, list) else [varga]):
                    exp = v["expected"][vk] if isinstance(varga, list) else v["expected"]
                    got = jm.varga_arudhas(asc, d1, [vk])[vk]
                    c.eq(lab + " %s lagna" % vk, got["lagna"], exp["lagnaSign"])
                    if "padas" in exp:
                        c.eq(lab + " %s padas" % vk, got["padas"], exp["padas"])
                    if "al" in exp:
                        c.eq(lab + " %s AL" % vk, got["padas"][0], exp["al"])
                    if "ul" in exp:
                        c.eq(lab + " %s UL" % vk, got["ul"], exp["ul"])
                    for k, lr in exp.get("coLords", {}).items():
                        if (vid, body, k) == ("E8-VA-06", "Me", "scorpio") and dlt < 0:
                            # Exception found here (not in the vector): ME 6 Ge 40 - 0.5' is in D9 Sc, where it rasi-
                            # aspects KE (Cp), and MA's dispositor is ME, which no longer aspects Vi: rule 2 gives KE
                            # 2 vs 0. The printed value (MA, rule 2) is anchored by Example 73's text instead.
                            c.eq(lab + " %s co-lord %s (ME's navamsa decides it)" % (vk, k), got["co_lords"][k],
                                 ["Ke", 2])
                            continue
                        c.eq(lab + " %s co-lord %s" % (vk, k), got["co_lords"][k], lr)
    c.done()


def test_e8_varga_arudhas_spec_rows():
    """JM §13 T-VA VA-S1..VA-S5 [SCRIPT rows] and the §7.4 invariants."""
    c = Checker("JM T-VA varga ārūḍhas (spec rows)")
    delhi = (swe.julday(2000, 1, 1, 12.0), 28.6139, 77.209)  # display §13.3 Chart A: 17:30 IST
    rows = [
        ("VA-S1", CHARTS["C-A"][:3], "D9", "Pi", "Cn, Le, Vi, Ar, Vi, Li, Cp, Cp, Aq, Li, Li, Sg", "Sg",
         {"scorpio": ["Ke", 1], "aquarius": ["Sa", 0]}),
        ("VA-S2", CHARTS["C-A"][:3], "D10", "Pi", "Ge, Sg, Pi, Le, Li, Ar, Ta, Cn, Aq, Vi, Ta, Ar", "Ar",
         {"scorpio": ["Ma", 5], "aquarius": ["Sa", 0]}),
        ("VA-S3", delhi, "D9", "Aq", "Sc, Ta, Ge, Cp, Pi, Sc, Ta, Sg, Le, Vi, Le, Pi", "Pi",
         {"scorpio": ["Ke", 0], "aquarius": ["Sa", 1]}),
        ("VA-S4", delhi, "D10", "Sc", "Cn, Le, Ta, Ar, Ta, Aq, Cp, Li, Li, Sc, Cn, Le", "Le",
         {"scorpio": ["Ma", 5], "aquarius": ["Sa", 1]}),
    ]
    for name, (jd, lat, lon), vk, lagna, padas, ul, co in rows:
        lons = jm.chart_longitudes(jd)
        asc = astro.lagna(jd, lat, lon)
        got = jm.varga_arudhas(asc, lons, [vk])[vk]
        c.eq(name + " lagna", SIGNS[got["lagna"]], lagna)
        c.eq(name + " padas", [SIGNS[x] for x in got["padas"]], [x.strip() for x in padas.split(",")])
        c.eq(name + " UL", SIGNS[got["ul"]], ul)
        c.eq(name + " co-lords", got["co_lords"], co)
    # VA-S4: "Lord KE would give AL Cp" (the PYJH reading of rule 5): force Sc's lord to Ke
    jd, lat, lon = delhi
    lons = jm.chart_longitudes(jd)
    asc = astro.lagna(jd, lat, lon)
    sg = {p: V_SIGN(lons[p], "D10") for p in dg.NINE}
    c.eq("VA-S4 AL with lord Ke", SIGNS[jm._pada(V_SIGN(asc, "D10"), sg["Ke"], "bphs")], "Cp")
    c.eq("VA-S4 MA vs KE in-varga degrees (11°06′03″ vs 21°52′27″)",
         (round(jm.varga_deg(lons["Ma"], "D10") * 3600), round(jm.varga_deg(lons["Ke"], "D10") * 3600)),
         (11 * 3600 + 6 * 60 + 3, 21 * 3600 + 52 * 60 + 27))
    # VA-S5 and §7.4 invariants on the three end-to-end charts and both node types
    for name in ("C-A", "C-B", "C-C"):
        for node in ("mean", "true"):
            jd, lat, lon, _tz, _l, asc = _chart(name)
            lons = jm.chart_longitudes(jd, node)
            bv = jm.varga_arudhas(asc, lons)
            c.eq("%s %s one entry per charted varga" % (name, node), list(bv), jm.CHARTED_VARGAS)
            d1 = jm.arudhas(asc, lons)
            c.eq("%s %s byVarga.D1 = top-level padas" % (name, node), bv["D1"]["padas"],
                 [d1["A%d" % n] for n in range(1, 13)])
            for vk, st in bv.items():
                c.eq("%s %s %s UL = A12 (twelfth)" % (name, node, vk), (st["ul_house"], st["ul"]),
                     (12, st["padas"][11]))
                bad = [n + 1 for n, a in enumerate(st["padas"])
                       if a in ((st["lagna"] + n) % 12, (st["lagna"] + n + 6) % 12)]
                c.eq("%s %s %s INV-024 (no pada in its house or the 7th)" % (name, node, vk), bad, [])
            for vk, st in jm.varga_arudhas(asc, lons, upapada_house="byLagnaParity").items():
                exp_h = 12 if st["lagna"] % 2 == 0 else 2
                c.eq("%s %s %s byLagnaParity UL house" % (name, node, vk), (st["ul_house"], st["ul"]),
                     (exp_h, st["padas"][exp_h - 1]))
    c.done()


def V_SIGN(lon, key):
    return jm.V.varga_sign(lon, key)


def test_e8_varga_deg():
    """V §1.4 vargaDeg (the in-varga degree JM §7.4 rule 5 reads)."""
    c = Checker("V §1.4 vargaDeg")
    c.close("D1 = degrees in sign", jm.varga_deg(47.25, "D1"), 17.25, 1e-12)
    c.close("D9 part 2 of Ta", jm.varga_deg(30.0 + 7.0, "D9"), 7.0 * 9 - 30.0 * 2, 1e-12)
    c.close("D10 Ar 29°", jm.varga_deg(29.0, "D10"), 29.0 * 10 - 270.0, 1e-12)
    c.close("D30 odd [10,18)", jm.varga_deg(14.0, "D30"), (14.0 - 10.0) / 8.0 * 30.0, 1e-12)
    c.close("D30 even [5,12)", jm.varga_deg(30.0 + 8.5, "D30"), (8.5 - 5.0) / 7.0 * 30.0, 1e-12)
    c.close("D30 boundary goes to the later segment", jm.varga_deg(25.0, "D30"), 0.0, 0.0)
    c.close("D108", jm.varga_deg(100.0, "D108"), 10.0 * 108 - 30.0 * 36, 1e-9)
    for vk in jm.CHARTED_VARGAS:
        for lon in (0.0, 13.333333333333334, 59.99999999, 186.66666666666666, 359.9999999999):
            x = jm.varga_deg(lon, vk)
            c.eq("%s %r in [0, 30)" % (vk, lon), 0.0 <= x < 30.0, True)
    c.done()


# ------------------------------------------------------------------ JM §9.3 Gulika and Māndi


def test_e8_kerala_table_and_instants():
    """E8.json E8-MD-01..05 (PD XXV.2, PM pp. 77-78, BVB): the table and the instant formulas of JM §9.3.1."""
    c = Checker("E8 MD table and instants (external)")
    e1 = E8V["E8-MD-01"]["expected"]
    c.eq("MD-01 T_DAY", jm.T_DAY, e1["T_DAY"])
    c.eq("MD-01 T_NIGHT", jm.T_NIGHT, e1["T_NIGHT"])
    c.eq("MD-01 identity T_NIGHT[w] = T_DAY[(w+4) mod 7]", [jm.T_NIGHT[w] == jm.T_DAY[(w + 4) % 7] for w in range(7)],
         [True] * 7)
    base = 0.0  # the vectors are clock arithmetic: day fractions from local midnight (no JD rounding)

    def at(hms):
        return base + _hms_secs(hms) / 86400.0

    # MD-02: Sunday, 32-ghaṭī day 05:40-18:28
    v = E8V["E8-MD-02"]
    i = v["input"]
    st, en = at(i["start"]), at(i["end"])
    t, por = jm.upagraha_instant(st, en, i["weekday"], i["night"], "Sa", i["point"])
    g = (t - st) / ((en - st) / i["lengthGhati"])
    c.close("MD-02 ghaṭīs after sunrise", g, v["expected"]["ghatiAfterStart"], 1e-9)
    c.close("MD-02 printed 27.73 (book rounds)", g, float(v["expected"]["published"]), 0.005)
    c.close("MD-02 instant 16:45:36", t, at(v["expected"]["instantLocal"]), MS)
    c.eq("MD-02 portion = Saturn's (Sunday day: 7th)", por, 7)
    # MD-03: Saturday night of 34 ghaṭīs (1 ghaṭī = 24 min)
    v = E8V["E8-MD-03"]
    i = v["input"]
    st = base + 0.75
    en = st + i["lengthGhati"] * 24.0 / 1440.0
    t, por = jm.upagraha_instant(st, en, i["weekday"], i["night"], "Sa", i["point"])
    g = (t - st) / (24.0 / 1440.0)
    c.close("MD-03 ghaṭīs after sunset", g, v["expected"]["ghatiAfterStart"], 1e-9)
    c.eq("MD-03 printed = truncation", math.floor(g * 100) / 100, float(v["expected"]["published"]))
    c.close("MD-03 printed 15.86", g, float(v["expected"]["published"]), 0.01)
    c.close("MD-03 offset 6 h 20 m 48 s", t - st, (6 * 3600 + 20 * 60 + 48) / 86400.0, MS)
    c.eq("MD-03 portion = Saturn's (Saturday night: Me Ju Ve Sa -> 4th)", por, 4)
    # MD-04: Friday 06:00-18:00
    v = E8V["E8-MD-04"]
    i = v["input"]
    st, en = at(i["start"]), at(i["end"])
    e = v["expected"]
    for lab, point, key in (("Māndi keralaGhatiTable", "keralaGhatiTable", "mandi_keralaGhatiTable"),
                            ("Gulika end", "end", "gulika_end")):
        t, por = jm.upagraha_instant(st, en, i["weekday"], False, "Sa", point)
        c.close("MD-04 %s instant" % lab, t, at(e[key]["instantLocal"]), MS)
        c.close("MD-04 %s ghaṭīs" % lab, (t - st) / (24.0 / 1440.0), e[key]["ghatiAfterStart"], 1e-9)
        c.eq("MD-04 %s portion" % lab, por, e[key]["portion"])
    for point in ("start", "middle"):
        t, _ = jm.upagraha_instant(st, en, i["weekday"], False, "Sa", point)
        c.close("MD-04 %s (derived)" % point, t,
                at(e["derived_not_published"]["gulika_start" if point == "start" else "middle"]), MS)
    c.close("MD-04 kerala at 0.6 of Saturn's part",
            (jm.upagraha_instant(st, en, 5, False, "Sa", "keralaGhatiTable")[0] - at("07:30:00")) / (1.5 / 24.0),
            0.6, 1e-9)
    # MD-05: Bhavan notes, Mumbai Sunday 06:20-19:16
    v = E8V["E8-MD-05"]
    i = v["input"]
    st, en = at(i["start"]), at(i["end"])
    t, _por = jm.upagraha_instant(st, en, i["weekday"], False, "Sa", "keralaGhatiTable")
    c.close("MD-05 Māndi 17:32:32", t, at(v["expected"]["mandi_keralaGhatiTable"]["instantLocal"]), MS)
    c.close("MD-05 offset 11:12:32", t - st, _hms_secs("11:12:32") / 86400.0, MS)
    t, por = jm.upagraha_instant(st, en, i["weekday"], False, "Sa", "start")
    c.close("MD-05 Gulika start 16:02:00", t, at(v["expected"]["gulika_start"]["instantLocal"]), MS)
    c.eq("MD-05 Gulika portion", por, v["expected"]["gulika_start"]["portion"])
    c.done()


def test_e8_kerala_inside_saturn():
    """JM §9.3.1 proof: the table time lies at f = (3.5 - 0.25 w')/3.75 of Saturn's part, strictly inside, never at
    its start, middle or end, by day and by night under both portionLordless schemes."""
    c = Checker("JM §9.3.1 Kerala table inside Saturn's part")
    fr = [0.9333, 0.8667, 0.8, 0.7333, 0.6667, 0.6, 0.5333]  # printed in §9.3.1 for w' = 0..6
    for night in (False, True):
        for w in range(7):
            wp = (w + 4) % 7 if night else w
            for scheme in ("bphsEighth", "afterSaturn"):
                st, en = 100.0, 100.0 + 0.55
                t, por = jm.upagraha_instant(st, en, w, night, "Sa", "keralaGhatiTable", scheme)
                ps = jm.upagraha_instant(st, en, w, night, "Sa", "start", scheme)[0]
                pe = jm.upagraha_instant(st, en, w, night, "Sa", "end", scheme)[0]
                f = (t - ps) / (pe - ps)
                lab = "w=%d night=%s %s" % (w, night, scheme)
                c.eq(lab + " Saturn index 6 - w'", por - 1, 6 - wp)
                c.close(lab + " fraction", f, (3.5 - 0.25 * wp) / 3.75, 1e-9)
                c.close(lab + " printed fraction", f, fr[wp], 5e-5)
                c.eq(lab + " strictly inside, not start/middle/end",
                     0.0 < f < 1.0 and abs(f - 0.5) > 1e-6, True)
    c.done()


def test_e8_mandi_charts_external():
    """E8.json E8-MD-06 (JHC, Chennai, defaults = jhora preset) and E8-MD-07..09 (MS JHora printouts, Gulika start)."""
    c = Checker("E8 MD Gulika/Māndi charts (external)")
    v = E8V["E8-MD-06"]
    i = v["input"]
    tz = ZONE_OFFSET_H[i["tz"]]
    jd = _iso_jd(i["dateTime"], i["tz"])
    lat, lon = i["place"]["lat"], i["place"]["lon"]
    r = jm.compute(jd, lat, lon, jm.settings_with(), astro.date_line_shift(tz, lon))
    e = v["expected"]
    day = r["day"]
    c.eq("MD-06 Monday", day["vara"], 1)
    c.close("MD-06 sunrise", _local_secs(day["sunrise"], tz), _hms_secs(e["sunriseLocal"]), 2.0)
    c.close("MD-06 sunset", _local_secs(day["sunset"], tz), _hms_secs(e["sunsetLocal"]), 2.0)
    for point, key in (("start", "startLocal"), ("middle", "middleLocal"), ("end", "endLocal")):
        t, por = jm.upagraha_instant(day["sunrise"], day["sunset"], day["vara"], False, "Sa", point)
        c.close("MD-06 Saturn part %s" % point, _local_secs(t, tz), _hms_secs(e["saturnPart"][key]), 2.0)
        c.eq("MD-06 Saturn portion", por, e["saturnPart"]["portion"])
    for name in ("gulika", "mandi"):
        printed = _printed_dms(e[name]["printed"])
        c.close("MD-06 %s (printed + 0.5')" % name, r["time_upagrahas"][name]["lon"], printed + 0.5 / 60.0,
                1.0 / 60.0, angle=True)
        c.eq("MD-06 %s arcmin floor" % name, int(math.floor(r["time_upagrahas"][name]["lon"] * 60.0)),
             e[name]["lonArcminFloor"])
    c.eq("MD-06 gulikaEqualsMandi", r["gulika_equals_mandi"], e["gulikaEqualsMandi"])
    c.close("MD-06 Māndi instant = middle", _local_secs(r["time_upagrahas"]["mandi"]["instant_jd"], tz),
            _hms_secs(e["saturnPart"]["middleLocal"]), 2.0)
    for vid in ("E8-MD-07", "E8-MD-08", "E8-MD-09"):
        v = E8V[vid]
        i = v["input"]
        tz = ZONE_OFFSET_H[i["tz"]]
        jd = _iso_jd(i["dateTime"], i["tz"])
        lat, lon = i["place"]["lat"], i["place"]["lon"]
        r = jm.compute(jd, lat, lon, jm.settings_with(), astro.date_line_shift(tz, lon))
        g = r["time_upagrahas"]["gulika"]
        c.close(vid + " JHora Gulika (start, hinduGeometric)", g["lon"], _printed_dms(v["expected"]["gulika"]["printed"]),
                1.0 / 60.0, angle=True)
        c.eq(vid + " night", g["night"], v["expected"]["gulika"]["night"])
        # the vectors discriminate: middle is far away (JM §9.3.2: 11° to 14°)
        m = jm.compute(jd, lat, lon, jm.settings_with({"jaimini.upagraha.gulikaPoint": "middle"}),
                       astro.date_line_shift(tz, lon))["time_upagrahas"]["gulika"]["lon"]
        c.eq(vid + " middle is >= 10° away", abs(astro.signed_diff(m, g["lon"])) > 10.0, True)
    c.done()


def test_e8_mandi_spec_rows():
    """JM §13 T-MD MD-10 (C-A, C-B, C-C: middle default and keralaGhatiTable) and MD-11 (settings-level facts)."""
    c = Checker("JM T-MD Gulika/Māndi (spec rows)")
    rows = {  # name: (Māndi middle, kerala instant, kerala lon, kerala portion, fraction of Saturn's part)
        "C-A": ("Ge 13°48′26″", "02:57:00", "Ge 20°21′53″", 6, 0.8667),
        "C-B": ("Cn 02°49′24″", "08:39:54", "Cn 05°02′23″", 2, 0.6),
        "C-C": ("Sg 22°39′53″", "08:37:51", "Sg 23°14′34″", 1, 0.5333),
    }
    tol_s = 2.0 * ARCSEC
    for name, (mid, kt, kl, kp, kf) in rows.items():
        jd, lat, lon, tz, _lons, _asc = _chart(name)
        day = jm.vedic_day_at(jd, lat, lon, UPPER10, astro.date_line_shift(tz, lon))
        tu, w = jm.time_upagrahas_full(jd, lat, lon, day, jm.settings_with())
        c.close(name + " Māndi middle (default)", tu["mandi"]["lon"], sign_dms(mid), tol_s, angle=True)
        tk, _ = jm.time_upagrahas_full(jd, lat, lon, day,
                                       jm.settings_with({"jaimini.upagraha.mandiPoint": "keralaGhatiTable"}))
        m = tk["mandi"]
        c.close(name + " kerala instant", _local_secs(m["instant_jd"], tz) % 86400, _hms_secs(kt), 1.0)
        c.close(name + " kerala lon", m["lon"], sign_dms(kl), tol_s, angle=True)
        c.eq(name + " kerala portion", m["portion"], kp)
        st = jm.portion_instant(jd, day, "Sa", "start")
        en = jm.portion_instant(jd, day, "Sa", "end")
        c.close(name + " kerala fraction of Saturn's part", (m["instant_jd"] - st) / (en - st), kf, 5e-5)
        c.eq(name + " Gulika unchanged by the Māndi setting", tk["gulika"], tu["gulika"])
        c.eq(name + " afterSaturn leaves Gulika and Māndi unchanged",
             [jm.time_upagrahas_full(jd, lat, lon, day, jm.settings_with(
                 {"jaimini.upagraha.portionLordless": "afterSaturn"}))[0][k] for k in ("gulika", "mandi")],
             [tu["gulika"], tu["mandi"]])
    # MD-11 on a non-polar chart (C-B)
    jd, lat, lon, tz, _lons, _asc = _chart("C-B")
    md11 = [
        ({}, False, {"gulikaPoint": "start", "mandiPoint": "middle", "preset": "jhora"}, False),
        (jm.UPAGRAHA_PRESETS["bphsSynonym"], True, None, False),
        (jm.UPAGRAHA_PRESETS["pvrBook"], False, {"gulikaPoint": "middle", "mandiPoint": "start", "preset": "pvrBook"},
         False),
        ({"jaimini.upagraha.mandiPoint": "keralaGhatiTable"}, False,
         {"gulikaPoint": "start", "mandiPoint": "keralaGhatiTable", "preset": None}, False),
        ({"jaimini.upagraha.mandiPoint": "end"}, False, {"gulikaPoint": "start", "mandiPoint": "end", "preset": None},
         True),
    ]
    for patch, eq_, conv, unverified in md11:
        if isinstance(patch, tuple):
            patch = {"jaimini.upagraha.gulikaPoint": patch[0], "jaimini.upagraha.mandiPoint": patch[1]}
        s = jm.settings_with(patch)
        r = jm.compute(jd, lat, lon, s, astro.date_line_shift(tz, lon))
        lab = "MD-11 %s" % (patch or "defaults")
        c.eq(lab + " gulikaEqualsMandi", r["gulika_equals_mandi"], eq_)
        convs = [w["data"] for w in r["warnings"] if w["code"] == "UPAGRAHA_CONVENTION"]
        c.eq(lab + " UPAGRAHA_CONVENTION", convs, [conv] if conv else [])
        c.eq(lab + " UNVERIFIED_RULE", [w["code"] for w in r["setting_warnings"]], ["UNVERIFIED_RULE"] if unverified else [])
        if eq_:
            c.eq(lab + " Gulika and Māndi identical", r["time_upagrahas"]["gulika"], r["time_upagrahas"]["mandi"])
    s = jm.settings_with({"jaimini.upagraha.mandiPoint": "end"})
    c.eq("UNVERIFIED_RULE text", jm.upagraha_setting_warnings(s)[0]["message"],
         "Māndi at the end of Saturn's part has no located source (UNVERIFIED).")
    # JM §9.3.3 / §15 item 16: kalaVelaPoint `end` is unsourced, `middle` and `start` are sourced; order Māndi first
    for k in ("middle", "start"):
        c.eq("kalaVelaPoint %s: no UNVERIFIED_RULE" % k,
             jm.upagraha_setting_warnings(jm.settings_with({"jaimini.upagraha.kalaVelaPoint": k})), [])
    both = jm.upagraha_setting_warnings(jm.settings_with({"jaimini.upagraha.mandiPoint": "end",
                                                          "jaimini.upagraha.kalaVelaPoint": "end"}))
    c.eq("UNVERIFIED_RULE order and sources", [(w["code"], w["source"]) for w in both],
         [("UNVERIFIED_RULE", "jaimini-misc §9.3, §15.8"), ("UNVERIFIED_RULE", "jaimini-misc §9.3, §15.16")])
    c.eq("kalaVelaPoint end text", both[1]["message"],
         "Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka at the end of their lord's part have no located source "
         "(UNVERIFIED).")
    c.eq("UPAGRAHA_CONVENTION text (defaults)", jm.upagraha_convention(jm.settings_with())["message"],
         "Gulika: rising degree at the start of Saturn's part (BPHS 3.70). Māndi: rising degree at the middle of "
         "Saturn's part (Jagannātha Horā convention, per secondary sources).")
    # JM §9.3.3 table, the end / keralaGhatiTable rows: the text title in IAST, Praśna (ś U+015B), never "Prasna"
    c.eq("UPAGRAHA_CONVENTION text (end, keralaGhatiTable)",
         jm.upagraha_convention(jm.settings_with({"jaimini.upagraha.gulikaPoint": "end",
                                                  "jaimini.upagraha.mandiPoint": "keralaGhatiTable"}))["message"],
         "Gulika: rising degree at the end of Saturn's part (Pra\u015bna M\u0101rga, Raman's notes). M\u0101ndi: rising "
         "degree at the Kerala gha\u1e6dik\u0101-table time (Phalad\u012bpik\u0101 25.2; Pra\u015bna M\u0101rga).")
    # presets (JM §9.3.3)
    for name, pair in jm.UPAGRAHA_PRESETS.items():
        s = jm.apply_upagraha_preset(jm.settings_with({"jaimini.upagraha.portionLordless": "afterSaturn"}), name)
        c.eq("preset %s pair" % name, (s["jaimini.upagraha.gulikaPoint"], s["jaimini.upagraha.mandiPoint"]), pair)
        c.eq("preset %s round trip" % name, jm.upagraha_preset_of(s), name)
        c.eq("preset %s keeps portionLordless" % name, s["jaimini.upagraha.portionLordless"], "afterSaturn")
    c.eq("default pair is the jhora preset", jm.upagraha_preset_of(jm.settings_with()), "jhora")
    for g in jm.POINTS:
        for m in ("end", "keralaGhatiTable"):
            s = jm.settings_with({"jaimini.upagraha.gulikaPoint": g, "jaimini.upagraha.mandiPoint": m})
            c.eq("%s/%s is Custom" % (g, m), jm.upagraha_preset_of(s), None)
    c.done()


# ------------------------------------------------------------------ AC §6.4 seam and JM §8.7 / §9.4 polar cases


def test_e8_vedic_day_seam():
    """The AC §6.4 vedicDayAt this module reads, against E5.json's JPL vectors (flags exact, instants 60 s)."""
    c = Checker("AC §6.4 Vedic day seam (E5 JPL vectors)")
    e5 = {v["id"]: v for v in json.load(open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E5.json"),
                                             encoding="utf-8"))["vectors"]}

    def utc_jd(iso):
        d, t = iso.rstrip("Z").split("T")
        y, mo, dd = (int(x) for x in d.split("-"))
        return swe.julday(y, mo, dd, _hms_secs(t) / 3600.0)

    for vid in ("E5-VD-02", "E5-VD-04", "E5-VD-05", "E5-VD-06", "E5-VD-07", "E5-VD-08", "E5-VD-11", "E5-VD-13",
                "E5-VD-16"):
        v = e5[vid]
        i, e = v["input"], v["expected"]
        place = i["place"]
        tol_s = float(v["tolerance"]["instants"].split(" s")[0]) if isinstance(v["tolerance"], dict) else 60.0
        k = astro.date_line_shift(ZONE_OFFSET_H.get(place["tz"], 0.0), place["lon"])
        c.eq(vid + " dateLineShift 0", k, 0)
        if "beforeSunriseUtc" in i:  # E5-VD-13: no Vedic day before the sunrise that ends the midnight sun
            b = jm.vedic_day_at(utc_jd(i["beforeSunriseUtc"]), place["lat"], place["lon"], astro.SunOpts(), 0)
            c.eq(vid + " before sunrise: no Vedic day", (b["sunrise"], b["vara"], b["missing"]), (None, None, ["sunrise"]))
        ts = i.get("vedicDayAtUtc", i.get("utc"))
        for iso in (ts if isinstance(ts, list) else [ts]):
            d = jm.vedic_day_at(utc_jd(iso), place["lat"], place["lon"], astro.SunOpts(), 0)
            lab = "%s %s" % (vid, iso)
            for key, ek in (("sunrise", "sunrise"), ("sunset", "sunset"), ("next_sunrise", "nextSunrise")):
                if ek not in e:
                    continue
                if e[ek] is None:
                    c.eq(lab + " " + key, d[key], None)
                else:
                    c.close(lab + " " + key, d[key], e[ek]["jdUt"], tol_s / 86400.0)
            c.eq(lab + " vara", d["vara"], e["vara"])
            c.eq(lab + " flags", d["flags"], e["flags"])
            c.eq(lab + " missing", d["missing"], e["missing"])
            dn = e.get("dayNight")
            c.eq(lab + " dayNight", d["day_night"], dn[iso] if isinstance(dn, dict) else dn)
    c.done()


def test_e8_vedic_day_matches_astro():
    """jaimini.vedic_day_at (written here from AC §6.4) is bit-identical to the E5 oracle's astro.vedic_day_at, so the
    oracle has one polar predicate in effect: Tromsø scanned every 3 h across both polar edges, plus C-A/C-B/C-C."""
    c = Checker("AC §6.4 vedicDayAt = astro.vedic_day_at")
    tro = (69.6489, 18.95508)
    pts = []
    for (y, m, d0, nd) in ((2026, 11, 20, 18), (2026, 1, 10, 12), (2025, 5, 14, 12), (2025, 7, 18, 8)):
        jd0 = swe.julday(y, m, d0, 0.0)
        pts += [(jd0 + k * 0.125 + 0.013, tro[0], tro[1], 0) for k in range(nd * 8)]
    for name in ("C-A", "C-B", "C-C"):
        jd, lat, lon, tz = CHARTS[name]
        pts += [(jd + dt, lat, lon, astro.date_line_shift(tz, lon)) for dt in (-0.6, -0.25, 0.0, 0.3, 0.55)]
    flag = {"dayParts": "day_parts", "ishta": "ishta", "night": "night"}
    for opts in (astro.SunOpts(), UPPER10):
        bad = []
        for t, lat, lon, k in pts:
            a = jm.vedic_day_at(t, lat, lon, opts, k)
            b = astro.vedic_day_at(t, lat, lon, opts, k)
            got = [a[x] for x in ("sunrise", "sunset", "next_sunrise", "vara", "day_night", "missing")]
            got.append({flag[f]: v for f, v in a["flags"].items()})
            exp = [b[x] for x in ("sunrise", "sunset", "next_sunrise", "vara", "day_night", "missing", "flags")]
            if got != exp:
                bad.append((t, lat, got, exp))
        c.eq("%s: %d instants identical" % (opts.definition, len(pts)), bad[:2], [])
    c.done()


_SL_KEYS = {"sunriseJdUt": "sunrise_jd", "elapsedMinutes": "elapsed_minutes", "ghatis": "ghatis", "bhava": "bhava",
            "hora": "hora", "ghati": "ghati", "varnadaSign": "varnada", "pranapada": "pranapada", "sree": "sree"}


def test_e8_polar_external():
    """E8.json E8-PO-01..06 (timeanddate.com, Tromsø; JPL Horizons via E5.json, Vorkuta): nullness and warnings
    exactly (JM §8.7, §9.4); the Vorkuta Vedic weekday, parts and instants in test_e8_vorkuta_vedic_weekday."""
    c = Checker("E8 PO polar availability (external)")
    codes = ("SUNRISE_POLAR", "UPAGRAHA_CONVENTION")
    for vid in ("E8-PO-01", "E8-PO-02", "E8-PO-03", "E8-PO-04", "E8-PO-05", "E8-PO-06"):
        v = E8V[vid]
        i, e = v["input"], v["expected"]
        p = i["place"]
        jd = _iso_jd(i["dateTime"], p["tz"])
        for patch in i["settings"]:
            s = jm.settings_with(patch)
            r = jm.compute(jd, p["lat"], p["lon"], s, astro.date_line_shift(ZONE_OFFSET_H[p["tz"]], p["lon"]))
            lab = "%s %s" % (vid, patch or "defaults")
            sl, tu, su = r["special_lagnas"], r["time_upagrahas"], r["sun_upagrahas"]
            for k in e["specialLagnas"].get("null", []):
                c.eq(lab + " special lagna %s null" % k, sl[_SL_KEYS[k]], None)
            for k in e["specialLagnas"].get("number", []):
                c.eq(lab + " special lagna %s number" % k, isinstance(sl[_SL_KEYS[k]], (int, float)), True)
            for k in e["upagrahas"].get("null", []):
                c.eq(lab + " upagraha %s null" % k, tu.get(k, su.get(k, "absent")), None)
            for k in e["upagrahas"].get("number", []):
                val = tu[k]["lon"] if k in tu else su[k]
                c.eq(lab + " upagraha %s number" % k, isinstance(val, float) and 0.0 <= val < 360.0, True)
            if "gulikaEqualsMandi" in e["upagrahas"]:
                c.eq(lab + " gulikaEqualsMandi", r["gulika_equals_mandi"], e["upagrahas"]["gulikaEqualsMandi"])
            if "night" in e["upagrahas"]:
                c.eq(lab + " night", [tu[k]["night"] for k in tu], [e["upagrahas"]["night"]] * 6)
            if "saturnPortion" in e["upagrahas"]:
                c.eq(lab + " Saturn portion", (tu["gulika"]["portion"], tu["mandi"]["portion"]),
                     (e["upagrahas"]["saturnPortion"],) * 2)
            if "vedicWeekday" in e:
                c.eq(lab + " Vedic weekday", r["day"]["vara"], e["vedicWeekday"])
            if "dayBirth" in e:
                c.eq(lab + " day birth", r["day"]["day_night"] == "day", e["dayBirth"])
            if "vedicDay" in e:
                c.eq(lab + " vedicDay sunrise", r["day"]["sunrise"], e["vedicDay"]["sunrise"])
                c.eq(lab + " vedicDay missing", r["day"]["missing"], e["vedicDay"]["missing"])
            got = sorted((_warn_view(w) for w in r["warnings"] if w["code"] in codes), key=json.dumps)
            exp = sorted((w for w in e["warnings"].get("present", []) if w["code"] in codes), key=json.dumps)
            c.eq(lab + " warnings (exactly these)", got, exp)
            for a in e["warnings"].get("absent", []):
                code, _, scope = a.partition(" with data.scope ")
                hit = [w for w in r["warnings"] if w["code"] == code and (not scope or w["data"].get("scope") == scope)]
                c.eq(lab + " absent: " + a, hit, [])
            if vid == "E8-PO-01":
                msgs = sorted(w["message"] for w in r["warnings"] if w["code"] == "SUNRISE_POLAR")
                c.eq(lab + " messages", msgs, [
                    "Bhāva, Horā and Ghaṭī Lagnas, Varṇada and Prāṇapada are not computed: this Vedic day has no "
                    "sunrise at this place.",
                    "Gulika, Māndi, Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka are not computed: this Vedic day has "
                    "no sunrise at this place."])
            if vid == "E8-PO-03":
                c.eq(lab + " message", [w["message"] for w in r["warnings"] if w["code"] == "SUNRISE_POLAR"],
                     ["Gulika, Māndi, Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka are not computed: this Vedic day has "
                      "no next sunrise at this place."])
                c.eq(lab + " source", [w["source"] for w in r["warnings"] if w["code"] == "SUNRISE_POLAR"],
                     ["jaimini-misc §9.4"])
    c.done()


def test_e8_vorkuta_vedic_weekday():
    """E8.json E8-PO-05 (JPL Horizons via E5-VD-13): a Tuesday 23:30 MSK birth after the 23:04 MSK sunrise that ends the
    midnight sun is in Wednesday's Vedic day (AC §6.4.3 G6, civil weekday + 1), so the day parts run from Mercury
    (JM §9.2): every time-based upagraha's part exactly and its instant within 60 s of the JPL arithmetic."""
    c = Checker("E8 PO-05 Vorkuta Vedic weekday (external)")
    v = E8V["E8-PO-05"]
    i, e = v["input"], v["expected"]
    p = i["place"]
    jd = _iso_jd(i["dateTime"], p["tz"])
    y, mo, d = (int(x) for x in i["dateTime"][:10].split("-"))
    c.eq("civil weekday (0 = Sunday)", (int(swe.julday(y, mo, d, 12.0) + 1.5)) % 7, e["civilWeekday"])
    r = jm.compute(jd, p["lat"], p["lon"], jm.settings_with({}), astro.date_line_shift(ZONE_OFFSET_H[p["tz"]], p["lon"]))
    c.eq("Vedic weekday", r["day"]["vara"], e["vedicWeekday"])
    inst = e["instants"]
    for k, want in inst["portions"].items():
        u = r["time_upagrahas"][k]
        c.eq(k + " part", u["portion"], want)
        c.eq(k + " night", u["night"], False)
        c.close(k + " instant", u["instant_jd"], inst["jdUt"][k], 60.0 / 86400.0)
        c.close(k + " fixture utc = jdUt", _iso_jd(inst["utc"][k][:-1], "UTC"), inst["jdUt"][k], 0.06 / 86400.0)
    c.close("elapsed minutes", r["special_lagnas"]["elapsed_minutes"], e["elapsedMinutes"], 1.0)
    # discriminating: Tuesday's lords would put Saturn in the 5th part
    part = (r["day"]["sunset"] - r["day"]["sunrise"]) / 8.0
    c.eq("Tuesday's Saturn part would differ", jm.portion_lords(2, False).index("Sa") + 1, 5)
    c.close("Gulika = sunrise + 3 parts (not 4)", r["time_upagrahas"]["gulika"]["instant_jd"], r["day"]["sunrise"] + 3 * part,
            1e-9)
    c.done()


# ------------------------------------------------------------------ JM §17 jaimini2-ext and the core dump


def _ujjain_case(**extra):
    jd = 2451545.0
    case = {"id": "J2000-Ujjain", "jd_ut": jd, "lat": 23.1765, "lon": 75.7885, "alt": 0.0, "tz_offset_hours": 5.5,
            "delta_t": swe.deltat(jd)}
    case.update(extra)
    return case


def _ext(case):
    """jaimini2_ext(case) the way dump.py runs it: ΔT fixed to case["delta_t"], the case's calc patch in scope."""
    swe.set_delta_t_userdef(case["delta_t"])
    try:
        with dsx.case_scope(case):
            dsx.check(case, jm.VARIANTS["jaimini2-ext"])
            return jm.jaimini2_ext(case)
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)


def test_e8_jaimini2_ext():
    """JM §17 shape, the defaults, every Māndi-sweep patch, and agreement with the core dump keys."""
    c = Checker("JM §17 jaimini2-ext")
    case = _ujjain_case()
    x = _ext(case)
    c.eq("top-level keys", list(x), ["karakamsha", "karaka_ties", "special_lagnas", "time_upagrahas",
                                     "gulika_equals_mandi", "polar", "convention", "by_varga"])
    c.eq("karakamsha keys", list(x["karakamsha"]), ["candidates", "ambiguous", "rule_id"])
    c.eq("special_lagnas keys", list(x["special_lagnas"]),
         ["sunrise_jd", "elapsed_minutes", "ghatis", "varnada", "sree", "pranapada"])
    c.eq("time_upagrahas names", list(x["time_upagrahas"]),
         ["gulika", "mandi", "kaala", "mrityu", "ardhaprahara", "yamaghantaka"])
    c.eq("time_upagraha fields", list(x["time_upagrahas"]["gulika"]), ["lon", "instant_jd", "portion", "night"])
    c.eq("by_varga keys", list(x["by_varga"]), jm.CHARTED_VARGAS)
    c.eq("by_varga set keys", list(x["by_varga"]["D9"]), ["lagna", "padas", "ul", "ul_house", "co_lords"])
    c.eq("defaults: Gulika != Māndi", x["gulika_equals_mandi"], False)
    c.eq("defaults: convention", x["convention"], {"gulika": "start", "mandi": "middle", "preset": "jhora"})
    c.eq("defaults: not polar", x["polar"], {"special_lagnas": False, "upagrahas": False})
    c.eq("defaults: Gulika and Māndi differ", x["time_upagrahas"]["gulika"]["lon"] != x["time_upagrahas"]["mandi"]["lon"],
         True)
    c.eq("json round trip", json.loads(json.dumps(x)), x)
    # core dump keys agree with the section (same Vedic day, same settings)
    log = io.StringIO()  # dump.py reports the other packages' missing sections on stderr; not this test's concern
    with contextlib.redirect_stderr(log):
        externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
        out = dump.dump_case(case, externals, dump.core_variants())
    c.eq("dump has jaimini2-ext", out["jaimini2-ext"] == json.loads(json.dumps(x)), True)
    c.eq("core upagrahas.gulika", out["upagrahas"]["gulika"], x["time_upagrahas"]["gulika"]["lon"])
    c.eq("core upagrahas.mandi (middle)", out["upagrahas"]["mandi"], x["time_upagrahas"]["mandi"]["lon"])
    c.eq("core arudhas = by_varga.D1", [out["arudhas"]["A%d" % n] for n in range(1, 13)], x["by_varga"]["D1"]["padas"])
    c.eq("core karakas AK = karakamsha candidate", [out["karakas"]["AK"]], [p for p, _ in x["karakamsha"]["candidates"]])
    # the Māndi sweep (JM §17): every patch is declared, computes, and moves only what it should
    sweep = json.load(open(os.path.join(_vec.ORACLE, "variants", "jaimini.json"), encoding="utf-8"))
    c.eq("sweep compares jaimini2-ext", sweep["sections"], ["jaimini2-ext"])
    for i, patch in enumerate(sweep["patches"]):
        xp = _ext(_ujjain_case(dump_settings={"calc": patch}))
        with dsx.case_scope({"dump_settings": {"calc": patch}}):
            flat = {p: dsx.value(p, None) for p in dsx.leaf_paths(patch)}
        lab = "patch %d %s" % (i, flat)
        g = flat.get("jaimini.upagraha.gulikaPoint", "start")
        m = flat.get("jaimini.upagraha.mandiPoint", "middle")
        c.eq(lab + " gulika_equals_mandi", xp["gulika_equals_mandi"], g == m)
        c.eq(lab + " convention", xp["convention"],
             None if g == m else {"gulika": g, "mandi": m,
                                  "preset": jm.upagraha_preset_of(jm.settings_with(flat))})
        if g == m:
            c.eq(lab + " identical rows", xp["time_upagrahas"]["gulika"], xp["time_upagrahas"]["mandi"])
        if set(flat) == {"jaimini.upagraha.portionLordless"}:
            c.eq(lab + " Gulika/Māndi unchanged", [xp["time_upagrahas"][k] for k in ("gulika", "mandi")],
                 [x["time_upagrahas"][k] for k in ("gulika", "mandi")])
        if set(flat) == {"jaimini.specialLagna.ghatiUnit"}:
            c.eq(lab + " ghatis differ", xp["special_lagnas"]["ghatis"] != x["special_lagnas"]["ghatis"], True)
            c.eq(lab + " elapsed minutes equal", xp["special_lagnas"]["elapsed_minutes"],
                 x["special_lagnas"]["elapsed_minutes"])
        if set(flat) == {"core.nodes.type"}:
            jd = case["jd_ut"]
            c.eq(lab + " true node used", jm.karakamsha(jm.chart_longitudes(jd, "true"))["candidates"],
                 xp["karakamsha"]["candidates"])
    # an undeclared leaf nulls the section in dump.py (never the default rule)
    with contextlib.redirect_stderr(log):
        bad = dump.dump_case(_ujjain_case(dump_settings={"calc": {"vargas": {"experimental": True}}}), externals,
                             dump.core_variants())
    c.eq("undeclared leaf -> null", bad["jaimini2-ext"], None)
    c.eq("undeclared leaf reported", "jaimini2-ext for case 'J2000-Ujjain': calc variant not implemented: "
         "vargas.experimental -> null" in log.getvalue(), True)
    c.done()


def test_e8_use_elevation():
    """AC §6.1 Review log 11 through the AC §6.4 seam: core.sunrise.useElevation (with the case's `alt`) is a declared
    leaf of special_lagnas, upagrahas and jaimini2-ext; their Vedic day is the E5 oracle's astro.vedic_day_at under
    the same options, and the refracted definitions rise earlier at 2000 m (horizon dip); hinduGeometric ignores it."""
    c = Checker("AC §6.1 useElevation in the E8 sections")
    for key in ("special_lagnas", "upagrahas", "jaimini2-ext"):
        c.eq(key + " declares useElevation", "core.sunrise.useElevation" in jm.VARIANTS[key], True)
    log = io.StringIO()
    with contextlib.redirect_stderr(log):
        externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    for definition in ("upperLimbRefracted", "discCentreRefracted", "hinduGeometric"):
        patch = {"core": {"sunrise": {"definition": definition, "useElevation": True}}}
        flat = jm.settings_with({"core.sunrise.definition": definition, "core.sunrise.useElevation": True})
        res = {}
        for alt in (0.0, 2000.0):
            case = _ujjain_case(alt=alt, dump_settings={"calc": patch})
            x = _ext(case)
            with contextlib.redirect_stderr(log):
                out = dump.dump_case(case, externals, dump.core_variants())
            seam = astro.vedic_day_at(case["jd_ut"], case["lat"], case["lon"], astro.SunOpts(
                definition, astro.DEFAULT_PRESSURE, astro.DEFAULT_TEMPERATURE, True, alt), 0)
            lab = "%s alt %g" % (definition, alt)
            c.eq(lab + ": sunrise = astro.vedic_day_at (E5 seam)", x["special_lagnas"]["sunrise_jd"], seam["sunrise"])
            c.eq(lab + ": own Vedic day = E5 seam", jm.vedic_day_at(case["jd_ut"], case["lat"], case["lon"],
                                                                   jm.sun_opts(flat, alt), 0)["sunset"], seam["sunset"])
            c.eq(lab + ": core keys computed", (out["special_lagnas"]["hora"] is not None,
                                                out["upagrahas"]["gulika"] == x["time_upagrahas"]["gulika"]["lon"]),
                 (True, True))
            res[alt] = x["special_lagnas"]["sunrise_jd"]
        if definition == "hinduGeometric":
            c.close(definition + ": elevation has no effect (s)", (res[2000.0] - res[0.0]) * 86400, 0.0, 0.01)
        else:
            c.eq(definition + ": 2000 m rises > 3 min earlier (dip)", res[2000.0] < res[0.0] - 3.0 / 1440, True)
    c.done()


def test_e8_special_lagna_units():
    """JM §8, §8.6-§8.7 under both ghati units and both Sun choices (C-B, ordinary day)."""
    c = Checker("JM §8.7 special lagnas: units")
    jd, lat, lon, tz, lons, asc = _chart("C-B")
    day = jm.vedic_day_at(jd, lat, lon, UPPER10, astro.date_line_shift(tz, lon))
    civ, w0 = jm.special_lagnas_full(jd, day, lons["Su"], lons["Mo"], asc, jm.settings_with())
    c.eq("civil24min: no warning", w0, [])
    s0 = astro.body(day["sunrise"], "Su")["lon"]
    c.close("civil24min: ghatis = Δmin/24", civ["ghatis"], (jd - day["sunrise"]) * 1440.0 / 24.0, 1e-12)
    c.close("civil24min: HL (spec C-B, printed sunrise)", civ["hora"], sign_dms("Li 14°38′12″"), 2 * ARCSEC, angle=True)
    c.close("civil24min: PP (Sun at birth)", civ["pranapada"], sign_dms("Ge 27°02′25″"), 2 * ARCSEC, angle=True)
    sr, _ = jm.special_lagnas_full(jd, day, lons["Su"], lons["Mo"], asc,
                                   jm.settings_with({"jaimini.pranapada.sunAt": "sunrise"}))
    c.close("sunAt sunrise: PP", sr["pranapada"], sign_dms("Li 26°51′42″"), 2 * ARCSEC, angle=True)
    c.eq("Varnada C-B default Aq", SIGNS[civ["varnada"]], "Aq")
    vd, w1 = jm.special_lagnas_full(jd, day, lons["Su"], lons["Mo"], asc,
                                    jm.settings_with({"jaimini.specialLagna.ghatiUnit": "vedicDay"}))
    c.eq("vedicDay: no warning on an ordinary day", w1, [])
    g = (jd - day["sunrise"]) / ((day["next_sunrise"] - day["sunrise"]) / 60.0)
    c.close("vedicDay: ghatis", vd["ghatis"], g, 1e-12)
    c.close("vedicDay: HL = S0 + 12 G", vd["hora"], astro.norm(s0 + 12.0 * g), 1e-9, angle=True)
    # JM §8.6: V = 60 G vighatis in the §8 ghaṭī unit (here vedicDay), adv = 2 V
    c.close("vedicDay: PP with V = 60 G", vd["pranapada"],
            astro.norm(lons["Su"] + 120.0 * g + (0.0, 240.0, 120.0)[astro.sign_index(lons["Su"]) % 3]), 1e-9, angle=True)
    c.eq("vedicDay: elapsed minutes unchanged", vd["elapsed_minutes"], civ["elapsed_minutes"])
    c.done()
