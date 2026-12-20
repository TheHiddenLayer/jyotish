"""Oracle tests for the IR-AV part of strength.py: the next bindu entry AV1 (`next_kakshya_bindu`), the śodhana trace
AV2 (`shodhana_trace`), the BAV offsets AV3 (`bav_offsets`, the `bphsLiteralText` table) and their flag
(`bav_offsets_hold`, AV §4.1, ruling C92), the kakṣyā citation AV4 (`KAKSHYA_SOURCE`) and the `av-trace-ext`
cross-check section, package IR-AV (+O) (docs/spec/redesign/IR-AV.md, cited "AV §x").

Expected values come from the spec delta's vectors (AV §10), never from the TypeScript engine, whose sources for this
package were not read. Each vector keeps the provenance class AV §10 gives it:
- published: PVR's printed BAV rows, prastāra, Examples 40-42 and SoAV (AV2-P40/41, AV2-P42, AV2-C7's after-values,
  AV3-IDENT), Santhanam's BPHS 67 example (AV2-S67), the BPHS ch. 66 and Bṛhat Jātaka 9 tables (AV3-BPHS, AV3-BJ), and
  PAC-NL26's daily longitudes, whose crossings the E13a fixture records (test/fixtures/external/E13a.json);
- derived from published: the PAC-interpolated AV1 instants of AV §10.1 with Chart 6's prastāra (the Sun's and
  Mercury's printed, the others from the printed signs), AV2-C6, AV2-NODES;
- derived: AV1-BENCH-SA, AV1-VE-TOPO-GRAZE and AV1-TOPO-STATIONS (SWE; the station passages are derived here again by
  a scan of the whole range and compared with the fixture's list), and text: AV1-CLIP, AV2-TEXT, AV3-LIT, AV4-SRC.
Every literal instant, longitude and julian day of an AV1 vector is also asserted to appear in the spec text, so the
transcription cannot drift from AV §10. Every PAC row AV §10.1 prints is compared with the oracle's own longitude at
0h TT of its date (E13a's initial-longitude tolerance, 0.001°), and the rows that bracket an instant are checked to
straddle its boundary. The printed "SWE − PAC" differences are reproduced to their printed precision: an independent
implementation of the same text, on the same ephemeris, gives the same figures.
The properties of AV §2.6 run on the oracle's own output for generated (chart, body, instant) triples, geocentric and
topocentric, and item 5 (no entry skipped under topocentric positions) at the 17 station passages and five observers;
those of AV §3.6 on every chart of strength §A8 and on 200 generated sign placements under every value of each
Aṣṭakavarga setting. The wobble sub-grid of AV §2.4.1 is also compared with the TypeScript engine's on three charts at
the AV1-VE-TOPO-GRAZE station (scripts/dump-ts.mjs, compare.py's tolerances), which the 500-case gate and the variant
sweep do not reach.

Run: python -I -m pytest oracle/tests/test_av_trace.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import itertools
import json
import math
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile

import pytest
import swisseph as swe

import _vec
from _vec import Checker

import astro
import compare  # oracle/compare.py: the cross-check tolerances
import dump
import dump_settings
import strength as S
import test_strength as TS  # strength.md parsers and the A8 charts
import transits
from variants import run as variants

with open(os.path.join(_vec.ROOT, "docs", "spec", "redesign", "IR-AV.md"), encoding="utf-8") as _f:
    SPEC = _f.read()
SPEC_WORDS = " ".join(SPEC.split())  # the spec's prose with each run of whitespace one space, for wrapped sentences
with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E13a.json"), encoding="utf-8") as _f:
    E13A = {v["id"]: v for v in json.load(_f)["vectors"]}
with open(os.path.join(_vec.ORACLE, "variants", "avTrace.json"), encoding="utf-8") as _f:
    SWEEP = json.load(_f)

SEVEN = list(S.PLANETS)
CONTRIB_AS = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "As"]  # AV §1 CONTRIB (the oracle's La is As)
ORDER = transits.KAKSHYA_ORDER  # Sa Ju Ma Su Ve Me Mo As (T §6.1)
SECTION_KEYS = ["next_bindu", "trace", "bav_offsets", "bav_offsets_hold", "kakshya_source"]  # AV §9
NEXT_KEYS = ["t_jd", "sign", "slot", "lord", "motion"]
SEC = 1.0 / 86400.0
MS = 1.0 / 86400000.0
GEO = astro.sky_settings({})  # Lahiri, mean nodes, geocentric
LEDGER = transits.settings()  # the same, with the ledger's own leaves (T §1.2)
TOPO = astro.sky_settings({"core.positions.topocentric": True})
ONES = [[1] * 12 for _ in range(8)]  # a prastāra whose every slot gives a bindu: AV1 then returns the next crossing
# AV §10.0: PVR Chart 6's contributor signs (0-based); Rāhu and Ketu as strength §A8.1 prints them (Li, Ar)
CHART6 = dict(TS.CHART6)
TRI_BRANCHES = ("twoZerosToZero", "twoZerosKept", "zero", "allEqual", "subtractSmallest")  # AV §3.2
EKA_BRANCHES = ("oneLord", "zero", "bothOccupied", "bothEmptyEqual", "bothEmptyUnequal", "occupiedKept",
                "emptySmaller", "emptyEqualToZero", "emptyEqualKept", "emptyGreaterMadeEqual",
                "emptyGreaterReduced")  # AV §3.3
EMPTY_BRANCHES = EKA_BRANCHES[6:]
SETTING_VALUES = {  # strength §B11, the five leaves AV2 reads
    "strength.ashtakavarga.bavVariant": ("bphs", "varahamihira", "bphsLiteralText"),
    "strength.ashtakavarga.trikona.twoZerosRule": ("noChange", "zeroThird"),
    "strength.ashtakavarga.ekadhipatya.emptyGreaterRule": ("makeEqual", "subtractOccupied"),
    "strength.ashtakavarga.ekadhipatya.equalOneOccupied": ("emptyToZero", "noChange"),
    "strength.ashtakavarga.ekadhipatya.occupants": ("planetsLagnaNodes", "planetsLagna", "planetsNodes",
                                                    "planetsOnly"),
}


@pytest.fixture(autouse=True)
def _restore_se():
    """Every test leaves SE's sidereal mode and ΔT as the other test files expect them."""
    yield
    swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    astro.init()


# ---------------------------------------------------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------------------------------------------------


def in_spec(c, literal):
    c.eq("%r printed in AV §10" % literal, literal in SPEC_WORDS, True)


def _jd(stamp):
    """'YYYY-MM-DD[THH:MM[:SS[.f]]]' (a trailing Z ignored) -> JD in the stamp's own time scale."""
    m = re.fullmatch(r"(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d)(?::(\d\d(?:\.\d+)?))?)?Z?", stamp)
    y, mo, d, h, mi, s = m.groups()
    return swe.julday(int(y), int(mo), int(d), int(h or 0) + int(mi or 0) / 60.0 + float(s or 0) / 3600.0)


def tt_to_ut(jd_tt):
    """AV §10.0: the TT instants are converted to UT with the ephemeris's ΔT (as E13A-X does)."""
    u = jd_tt
    for _ in range(4):
        u = jd_tt - swe.deltat(u)
    return u


def dms(text):
    """'90°6′39.1588″' -> degrees."""
    d, m, s = re.fullmatch(r"(\d+)°(\d+)′([\d.]+)″", text).groups()
    return int(d) + int(m) / 60.0 + float(s) / 3600.0


def kc(lon):
    k = transits.kakshya_of(lon)
    return 8 * k["sign"] + k["index"]


def lon_at(body, t, s=GEO, place=None):
    astro.apply_sidereal_mode(s)
    topo = (place["lon"], place["lat"], place.get("alt", 0.0)) if s["core.positions.topocentric"] else None
    return astro.body_position(t, body, topo, s["core.nodes.type"])


def bindu(rows, lord, sign):
    """P[B][lord][sign] for a prastāra in CONTRIB order."""
    return rows[CONTRIB_AS.index(lord)][sign]


def column(rows, sign):
    """A sign's column of a prastāra in kakṣyā order (AV §10.1 writes Sa Ju Ma Su Ve Me Mo As)."""
    return [bindu(rows, lord, sign) for lord in ORDER]


def entry(n):
    return None if n is None else (n["sign"], n["slot"], n["lord"], n["motion"])


def settings_with(**leaves):
    """strength settings overrides from AV2 leaf names (the last dotted part)."""
    out = {}
    for name, v in leaves.items():
        out[next(k for k in SETTING_VALUES if k.endswith("." + name))] = v
    return out


def random_signs(rnd):
    ra = rnd.randrange(12)
    sg = {p: rnd.randrange(12) for p in SEVEN}
    sg.update(La=rnd.randrange(12), Ra=ra, Ke=(ra + 6) % 12)
    return sg


# ---------------------------------------------------------------------------------------------------------------------
# AV1 (AV §2, §10.1): the PAC-NL26 vectors with PVR Chart 6's prastāra
# ---------------------------------------------------------------------------------------------------------------------

# id, body, t0 (UTC), class at t0 (sign, slot) and whether it gave a bindu, expected (sign, slot, lord, motion),
# expected TT and jdTt, printed SWE − PAC (s), tolerance (s), the PAC rows printed for the vector (date, longitude)
AV1_PAC = [
    ("AV1-ME-LOOP", "Me", "2026-06-20T00:00Z", (2, 7, 1), (2, 7, "As", "retrograde"), "2026-07-07T05:17:29.7",
     "2461228.720483", "+1.0", 10, [("06-20", "88°29′7.4502″"), ("06-22", "89°45′59.185″"), ("06-23", "90°18′18.3327″"),
                                    ("07-07", "90°6′39.1588″"), ("07-08", "89°35′20.8033″")]),
    ("AV1-ME-RETRO", "Me", "2026-07-08T00:00Z", (2, 7, 1), (2, 6, "Mo", "retrograde"), "2026-07-13T09:45:17.3",
     "2461234.906450", "+0.8", 10, [("07-13", "86°30′39.6233″"), ("07-14", "85°52′20.6568″")]),
    ("AV1-SU-SANKRANTI", "Su", "2026-04-13T00:00Z", (11, 7, 0), (0, 0, "Sa", "direct"), "2026-04-14T04:03:48.5",
     "2461144.669311", "−0.6", 10, [("04-13", "358°51′12.968″"), ("04-14", "359°50′2.5711″"),
                                    ("04-15", "0°48′50.4128″")]),
    ("AV1-SU-SKIP", "Su", "2026-05-05T00:00Z", (0, 5, 1), (1, 0, "Sa", "direct"), "2026-05-15T00:53:11.5",
     "2461175.536939", "−0.4", 10, [("05-05", "20°17′44.8575″"), ("05-07", "22°13′57.1787″"),
                                    ("05-11", "26°6′4.9104″"), ("05-15", "29°57′51.673″"),
                                    ("05-16", "30°55′45.0704″")]),
    ("AV1-SA-STATION", "Sa", "2026-07-01T00:00Z", (11, 5, 1), (11, 4, "Ve", "retrograde"), "2026-09-12T03:42:00.4",
     "2461295.654171", "−78.9", 180, [("07-01", "349°57′26.0451″"), ("07-26", "350°31′7.2818″"),
                                      ("07-27", "350°31′9.0681″"), ("09-12", "348°45′37.8993″"),
                                      ("09-13", "348°41′30.7189″")]),
    ("AV1-MO-SKIP", "Mo", "2026-01-09T00:00Z", (5, 1, 1), (5, 5, "Me", "direct"), "2026-01-10T01:10:54.6",
     "2461050.549243", "+0.4", 10, [("01-09", "155°43′1.5442″"), ("01-10", "168°8′44.5126″")]),
    ("AV1-VE-SIGN-RETRO", "Ve", "2026-11-01T00:00Z", (6, 0, 1), (5, 7, "As", "retrograde"), "2026-11-05T19:35:29.1",
     "2461350.316309", "+0.9", 10, [("11-05", "180°17′0.9631″"), ("11-06", "179°56′22.8377″")]),
    ("AV1-VE-RETRO-SKIP", "Ve", "2026-10-20T00:00Z", (6, 2, 0), (6, 0, "Sa", "retrograde"), "2026-10-28T18:25:56.8",
     "2461342.268019", "+0.3", 10, [("10-20", "189°0′20.959″"), ("10-22", "187°49′44.4042″"),
                                    ("10-23", "187°13′25.598″"), ("10-28", "184°11′41.237″"),
                                    ("10-29", "183°37′3.5689″")]),
]


def test_av1_fixture_transcription():
    """test/fixtures/external/IR-AV.json (the TypeScript side's transcription of AV §10) holds the same AV1 vectors as
    this file's, transcribed independently from the spec: t0, the class and bindu at t0, and the expected entry; for
    AV1-VE-TOPO-GRAZE also the observer, the station, the path, the geocentric entry and the second entry (`direct`
    while Venus is geocentrically retrograde, AV §2.2)."""
    c = Checker("AV §10.1 IR-AV.json")
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "IR-AV.json"), encoding="utf-8") as f:
        fix = {v["id"]: v for v in json.load(f)["vectors"]}
    for vid, body, t0s, (s0, k0, b0), (sg, sl, lord, motion), tts, jdtt, _sp, _tol, _rows in AV1_PAC:
        v = fix[vid]
        c.eq("%s request" % vid, (v["request"]["body"], v["request"]["t0Utc"]), (body, t0s.replace("Z", ":00Z")))
        c.eq("%s initial" % vid, (v["initial"]["sign"], v["initial"]["slot"], v["initial"]["bindu"]), (s0, k0, b0))
        e = v["expected"]
        c.eq("%s expected" % vid, (e["sign"], e["slot"], e["lord"], e["motion"], e["jdTt"], e["tt"]),
             (sg, sl, lord, motion, float(jdtt), tts))
    bench = fix["AV1-BENCH-SA"]
    c.eq("AV1-BENCH-SA", (bench["derived"]["jdUt"], bench["expected"]["jdUt"]), (BENCH["jd_ut"], 2444544.335979))
    g = fix["AV1-VE-TOPO-GRAZE"]
    rq, st, se = g["request"], g["station"], g["secondEntry"]
    c.eq("AV1-VE-TOPO-GRAZE request", (rq["body"], rq["t0JdUt"], rq["t0Utc"], rq["settings"], rq["observer"]),
         ("Ve", GRAZE_STATION - 10.0, "1993-03-01T09:27:20.3Z", {"core.positions.topocentric": True},
          {"lat": GRAZE_PLACE["lat"], "lon": GRAZE_PLACE["lon"], "elevation": GRAZE_PLACE["alt"]}))
    c.eq("AV1-VE-TOPO-GRAZE station", (st["jdUt"], st["motion"], st["arcsecBeyond356_25"],
                                       st["arcsecTopocentricAtStation"]), (GRAZE_STATION, "retrograde", 22.515, -1.616))
    c.eq("AV1-VE-TOPO-GRAZE initial", g["initial"], {"sign": 11, "slot": 6, "lord": "Mo", "bindu": 0})
    c.eq("AV1-VE-TOPO-GRAZE expected", (entry(g["expected"]), g["expected"]["jdUt"], g["tolerance"]["seconds"]),
         ((11, 7, "As", "direct"), GRAZE_ENTRY, 5))
    c.eq("AV1-VE-TOPO-GRAZE path", [(p.startswith("into Pi slot 7"), p.rsplit(" at ", 1)[1]) for p in g["path"]],
         [(to == 95, stamp) for _f, to, stamp in GRAZE_PATH])
    c.eq("AV1-VE-TOPO-GRAZE geocentric", g["geocentric"]["jdUt"], GRAZE_GEO)
    c.eq("AV1-VE-TOPO-GRAZE secondEntry", (se["t0JdUt"], se["jdUt"], se["utc"], se["from"], se["to"], se["motion"],
                                           se["geocentricMotion"]),
         (GRAZE_STATION, GRAZE_SECOND, GRAZE_PATH[2][2], 94, 95, "direct", "retrograde"))
    c.done()


def _boundary(sign, slot, motion):
    """The slot boundary an entry crosses: the slot's start entered directly, its end entered retrograde."""
    return 30.0 * sign + 3.75 * (slot + (1 if motion == "retrograde" else 0))


def test_av1_pac_vectors():
    """AV §10.1: the eight PAC-NL26 vectors through next_kakshya_bindu with PVR Chart 6's prastāra (geocentric,
    Lahiri, mean nodes), each instant within its E13A-X tolerance, the entry's slot, lord and motion exact, the class
    and bindu at t0 as printed, and the printed SWE − PAC difference reproduced within 0.15 s (its 0.1 s precision)."""
    c = Checker("AV §10.1 AV1 PAC vectors")
    for vid, body, t0s, (s0, k0, b0), exp, tts, jdtt, swe_pac, tol, rows in AV1_PAC:
        for lit in (vid, t0s, "%s TT" % tts, "jdTt %s" % jdtt, "SWE − PAC: %s s" % swe_pac):
            in_spec(c, lit)
        c.close("%s jdTt = its TT stamp" % vid, float(jdtt), _jd(tts), 0.06 * SEC)
        prast = S.prastara(body, CHART6)
        t0 = _jd(t0s)
        c.eq("%s class at t0" % vid, divmod(kc(lon_at(body, t0)["lon"]), 8), (s0, k0))
        c.eq("%s bindu of the current slot" % vid, bindu(prast, ORDER[k0], s0), b0)
        r = S.next_kakshya_bindu(body, prast, t0, GEO)
        c.eq("%s searchEnd" % vid, r["searchEnd"], t0 + S.NEXT_BINDU_HORIZON_DAYS[body])
        c.eq("%s entry" % vid, entry(r["next"]), exp)
        exp_ut = tt_to_ut(float(jdtt))
        c.close("%s instant (s)" % vid, (r["next"]["jdUt"] - exp_ut) * 86400.0, 0.0, tol)
        c.close("%s SWE − PAC (s)" % vid, (r["next"]["jdUt"] - exp_ut) * 86400.0,
                float(swe_pac.replace("−", "-")), 0.15)
        c.eq("%s lord gave a bindu" % vid, bindu(prast, r["next"]["lord"], r["next"]["sign"]), 1)
        # the PAC rows: transcription, and the oracle's own longitude at 0h TT of each row's date
        for md, text in rows:
            c.eq("PAC %s %s printed in AV §10.1" % (md, text),
                 any(f % (md, text) in SPEC_WORDS for f in ("%s %s", "%s 0h TT %s")), True)
            jd_row = tt_to_ut(_jd("2026-%s" % md))
            c.close("%s PAC %s %s vs SWE" % (vid, md, text), lon_at(body, jd_row)["lon"], dms(text), 0.001,
                    angle=True)
        # the rows that bracket the expected instant straddle its boundary (AV1-MO-SKIP's rows bracket t0 instead)
        bnd = _boundary(exp[0], exp[1], exp[3])
        e_tt = float(jdtt)
        brackets = 0
        for (d1, v1), (d2, v2) in zip(rows, rows[1:]):
            if _jd("2026-%s" % d1) <= e_tt < _jd("2026-%s" % d2):
                brackets += 1
                below = [((dms(v) - bnd + 180.0) % 360.0) - 180.0 < 0 for v in (v1, v2)]
                c.eq("%s rows %s %s straddle %.2f°" % (vid, d1, d2, bnd), below[0] != below[1], True)
        c.eq("%s bracketing rows" % vid, brackets, 0 if vid == "AV1-MO-SKIP" else 1)
    # AV1-MO-SKIP: the two rows lie in Vi slot 1 (t0's class) and Vi slot 4 (the last slot before the entry)
    c.eq("AV1-MO-SKIP row 01-09 class", divmod(kc(dms("155°43′1.5442″")), 8), (5, 1))
    c.eq("AV1-MO-SKIP row 01-10 class", divmod(kc(dms("168°8′44.5126″")), 8), (5, 4))
    c.done()


def _e13a_event(vid, before=None, **match):
    """The one event of the vector matching every given field (and, with before, earlier than that jdTt)."""
    evs = [e for e in E13A[vid]["expected"]["events"] if all(e.get(k) == v for k, v in match.items())
           and (before is None or e["jdTt"] < before)]
    assert len(evs) == 1, (vid, match)
    return evs[0]


def test_av1_e13a_cross_reference():
    """AV §10.1 names E13A-X's published events for four vectors: the instants and the station longitudes are the
    fixture's."""
    c = Checker("AV §10.1 E13A-X events")
    me_station = _e13a_event("PAC-ME-LOOP-90", kind="station", station="retrograde")
    pairs = [
        ("AV1-ME-LOOP entry", _e13a_event("PAC-ME-LOOP-90", kind="sign", **{"from": 3, "to": 2}), "2461228.720483"),
        # the Ge→Cn ingress before the loop; the fixture's second one (08-05) is the return after it
        ("AV1-ME-LOOP Cn entry", _e13a_event("PAC-ME-LOOP-90", me_station["jdTt"], kind="sign", **{"from": 2, "to": 3}),
         "2026-06-22T10:01:49.7"),
        ("AV1-ME-LOOP station", me_station, "2026-06-29T17:35:38.7"),
        ("AV1-SU-SANKRANTI", _e13a_event("PAC-SU-2026", kind="sign", **{"from": 11, "to": 0}), "2461144.669311"),
        ("AV1-VE-SIGN-RETRO", _e13a_event("PAC-VE-LOOP-180", kind="sign", **{"from": 6, "to": 5}), "2461350.316309"),
        ("AV1-SA-STATION station", _e13a_event("PAC-SA-2026", kind="station", station="retrograde"),
         "2026-07-26T18:59:11.2"),
    ]
    for label, ev, lit in pairs:
        in_spec(c, lit)
        c.eq(label, lit, ev["tt"] if "T" in lit else "%.6f" % ev["jdTt"])
    in_spec(c, "at 92.0279°")
    c.close("AV1-ME-LOOP station longitude", _e13a_event("PAC-ME-LOOP-90", kind="station",
                                                         station="retrograde")["lon"], 92.0279, 5e-5)
    in_spec(c, "at 350.5192°")
    c.close("AV1-SA-STATION station longitude", _e13a_event("PAC-SA-2026", kind="station",
                                                            station="retrograde")["lon"], 350.5192, 5e-5)
    c.done()


def test_av1_columns():
    """AV §10.1: the kakṣyā-order columns of Chart 6's prastāra; the Sun's and Mercury's are PVR's printed rows
    (strength §A8.1), the others derived from the printed signs."""
    c = Checker("AV §10.1 Chart 6 columns")
    cols = [("Me", "Ge", "1 1 1 0 1 1 1 1"), ("Me", "Cn", "0 1 1 0 1 0 0 1"), ("Su", "Pi", "1 0 1 1 1 1 0 0"),
            ("Su", "Ar", "1 1 1 1 0 1 0 0"), ("Su", "Ta", "1 0 0 0 0 1 1 0"), ("Sa", "Pi", "0 0 1 1 1 1 0 0"),
            ("Mo", "Vi", "0 1 0 0 0 1 1 0"), ("Ve", "Vi", "0 0 1 0 0 0 0 1"), ("Ve", "Li", "1 0 0 0 0 1 1 1")]
    in_spec(c, "Su 2, Mo 11, Ma 2, Me 2, Ju 4, Ve 0, Sa 4, As 5")
    for body, sg, text in cols:
        in_spec(c, "%s column: %s" % (sg, text))
        c.eq("%s %s column" % (body, sg), column(S.prastara(body, CHART6), _vec.SIGNS.index(sg)),
             [int(x) for x in text.split()])
    sun = TS.parse_named_rows(TS.section(r"^\| Sun's Prastara", r"^\| Mercury's Prastara"))
    mer = TS.parse_named_rows(TS.section(r"^\| Mercury's Prastara", r"^### A8.2"))
    for body, printed in (("Su", sun), ("Me", mer)):
        rows = S.prastara(body, CHART6)
        c.eq("%s printed prastāra (strength §A8.1)" % body, rows, [printed[cn] for cn in S.CONTRIB])
    c.done()


# the intermediate crossings each path prints: with every slot a bindu (ONES), AV1 returns the next crossing
AV1_PATHS = [
    ("AV1-ME-LOOP", "Me", "2026-06-20T00:00Z", [((3, 0, "Sa", "direct"), "2026-06-22T10:01:49.7")]),
    ("AV1-SU-SKIP", "Su", "2026-05-05T00:00Z", [((0, 6, "Mo", "direct"), "2026-05-07T06:37:53.7"),
                                                ((0, 7, "As", "direct"), "2026-05-11T03:41:28.2")]),
    ("AV1-MO-SKIP", "Mo", "2026-01-09T00:00Z", [((5, 2, "Ma", "direct"), "2026-01-09T03:24:17.2"),
                                                ((5, 3, "Su", "direct"), "2026-01-09T10:36:32.4"),
                                                ((5, 4, "Ve", "direct"), "2026-01-09T17:52:08.8")]),
    ("AV1-VE-RETRO-SKIP", "Ve", "2026-10-20T00:00Z", [((6, 1, "Ju", "retrograde"), "2026-10-22T13:05:05.5")]),
]


def test_av1_paths_and_skips():
    """AV §2.5, §10.1: each printed path crossing is the next crossing (a prastāra of ones), within 10 s of its PAC
    instant; the path's slots gave no bindu in Chart 6, so the search skips them; the crossing after the path is the
    vector's expected entry. The four vectors without a printed path enter the next slot at their first crossing."""
    c = Checker("AV §2.5 / §10.1 paths")
    expected = {v[0]: v for v in AV1_PAC}
    for vid, body, t0s, path in AV1_PATHS:
        prast = S.prastara(body, CHART6)
        t = _jd(t0s)
        for exp, tts in path:
            in_spec(c, tts if vid != "AV1-MO-SKIP" else tts[11:])
            n = S.next_kakshya_bindu(body, ONES, t, GEO)["next"]
            c.eq("%s path entry" % vid, entry(n), exp)
            c.close("%s path instant %s (s)" % (vid, tts), (n["jdUt"] - tt_to_ut(_jd(tts))) * 86400.0, 0.0, 10.0)
            c.eq("%s path slot without a bindu" % vid, bindu(prast, exp[2], exp[0]), 0)
            t = n["jdUt"]
        n = S.next_kakshya_bindu(body, ONES, t, GEO)["next"]
        c.eq("%s after the path: the expected entry" % vid, entry(n), expected[vid][4])
    for vid in ("AV1-ME-RETRO", "AV1-SU-SANKRANTI", "AV1-SA-STATION", "AV1-VE-SIGN-RETRO"):
        _id, body, t0s, _c0, exp = expected[vid][:5]
        n = S.next_kakshya_bindu(body, ONES, _jd(t0s), GEO)["next"]
        c.eq("%s first crossing = the entry" % vid, entry(n), exp)
    c.done()


def test_av1_stations_inside_the_slot():
    """AV §2.5 edge cases: AV1-SA-STATION and AV1-BENCH-SA turn inside their current slot (not entered again, not an
    answer); AV1-ME-LOOP turns inside Cn slot 0 before re-entering its starting slot backward. The stations are the
    oracle ledger's (T §3.3), at E13A-X's instants and tolerances (Me 60 s, Sa 180 s) and the derived BENCH-SA one."""
    c = Checker("AV §2.5 stations")
    cases = [("AV1-ME-LOOP", "Me", "2026-06-20T00:00Z", "2026-07-07T00:00Z", "retrograde", "2026-06-29T17:35:38.7",
              True, 60.0, (3, 0)),
             ("AV1-SA-STATION", "Sa", "2026-07-01T00:00Z", "2026-09-12T00:00Z", "retrograde",
              "2026-07-26T18:59:11.2", True, 180.0, (11, 5)),
             ("AV1-BENCH-SA", "Sa", None, "1980-07-27T00:00Z", "direct", "1980-05-22T12:09:06Z", False, 60.0,
              (4, 7))]
    for vid, body, t0s, t1s, kind, sts, is_tt, tol, cls in cases:
        in_spec(c, sts.rstrip("Z"))
        t0 = BENCH["jd_ut"] if t0s is None else _jd(t0s)
        led = transits.ledger(t0, _jd(t1s), LEDGER, [body])
        st = [e for e in led["events"] if e["kind"] == "station"]
        c.eq("%s one station" % vid, [e["station"] for e in st], [kind])
        exp = tt_to_ut(_jd(sts)) if is_tt else _jd(sts)
        c.close("%s station instant (s)" % vid, (st[0]["jdUt"] - exp) * 86400.0, 0.0, tol)
        c.eq("%s station inside" % vid, divmod(kc(st[0]["lon"]), 8), cls)
    in_spec(c, "at 146.6134°, still in Le slot 7")
    c.done()


BENCH = {"jd_ut": 2444313.552089, "lat": 13.08784, "lon": 80.27847, "alt": 0.0}  # AV §10.1 AV1-BENCH-SA


def test_av1_bench_sa():
    """AV §10.1 AV1-BENCH-SA (derived, SWE): the bench chart's own signs and Saturn's Le column, Saturn's longitude and
    speed at t0, the path of three slots without a bindu, and the entry into Vi slot 3 within 5 s; searchEnd is
    jdUt + 11 200."""
    c = Checker("AV §10.1 AV1-BENCH-SA")
    for lit in ("13.08784° N, 80.27847° E", "jdUt 2444313.552089", "Su 11, Mo 10, Ma 4, Me 10, Ju 4, Ve 0, Sa 4, As 11",
                "Le column 0 0 0 0 0 0 0 1", "149.99464°", "−0.0792 °/d", "1980-10-31T20:03:48.5Z",
                "jdUt 2444544.335979"):
        in_spec(c, lit)
    signs = S.av_natal_signs(BENCH, GEO)
    c.eq("signs", [signs[p] for p in SEVEN + ["La"]], [11, 10, 4, 10, 4, 0, 4, 11])
    prast = S.prastara("Sa", signs)
    c.eq("Saturn's Le column", column(prast, 4), [0, 0, 0, 0, 0, 0, 0, 1])
    b = lon_at("Sa", BENCH["jd_ut"])
    c.close("Saturn longitude", b["lon"], 149.99464, 5e-6)
    c.close("Saturn speed", b["speedLon"], -0.0792, 5e-5)
    r = S.next_kakshya_bindu("Sa", prast, BENCH["jd_ut"], GEO)
    c.eq("searchEnd", r["searchEnd"], BENCH["jd_ut"] + 11200.0)
    c.eq("entry", entry(r["next"]), (5, 3, "Su", "direct"))
    c.close("instant (s)", (r["next"]["jdUt"] - 2444544.335979) * 86400.0, 0.0, 5.0)
    t = BENCH["jd_ut"]
    for slot, stamp in ((0, "1980-07-27T03:59:22Z"), (1, "1980-08-30T16:03:01Z"), (2, "1980-09-30T04:46:17Z")):
        in_spec(c, stamp)
        n = S.next_kakshya_bindu("Sa", ONES, t, GEO)["next"]
        c.eq("path slot %d" % slot, entry(n), (5, slot, ORDER[slot], "direct"))
        c.close("path slot %d instant (s)" % slot, (n["jdUt"] - _jd(stamp)) * 86400.0, 0.0, 5.0)
        c.eq("path slot %d without a bindu" % slot, bindu(prast, ORDER[slot], 5), 0)
        t = n["jdUt"]
    c.done()


def test_av1_clip_and_refusals():
    """AV §2.1, §2.2, §10.1 AV1-CLIP: t0 = jdUtMax gives searchEnd = jdUtMax and no entry without one ephemeris call;
    t0 = jdUtMax − 1 for Saturn is clipped and its entry, if any, lies inside the last day; the refusals carry the codes
    and messages of AV §7."""
    c = Checker("AV §2.1 / AV1-CLIP")
    real = astro.body_position

    def forbidden(*_a, **_k):
        raise AssertionError("ephemeris called")
    astro.body_position = forbidden
    try:
        for p in SEVEN:
            r = S.next_kakshya_bindu(p, S.prastara(p, CHART6), astro.JD_MAX, GEO)
            c.eq("%s at jdUtMax" % p, (r["searchEnd"], r["next"]), (astro.JD_MAX, None))
    finally:
        astro.body_position = real
    r = S.next_kakshya_bindu("Sa", S.prastara("Sa", CHART6), astro.JD_MAX - 1, GEO)
    c.eq("Sa at jdUtMax − 1: searchEnd", r["searchEnd"], astro.JD_MAX)
    c.eq("Sa at jdUtMax − 1: no entry, or one inside the day",
         r["next"] is None or astro.JD_MAX - 1 < r["next"]["jdUt"] < astro.JD_MAX, True)
    for p in SEVEN:  # clipped near the end: searchEnd < t0 + H_B, the only case a null may occur (AV §2.6 item 2)
        t0 = astro.JD_MAX - S.NEXT_BINDU_HORIZON_DAYS[p] / 2
        c.eq("%s clipped searchEnd" % p, S.next_kakshya_bindu(p, ONES, t0, GEO)["searchEnd"], astro.JD_MAX)
    no_av = "nextKakshyaBindu: <body> has no aṣṭakavarga of its own"
    finite = "nextKakshyaBindu: jdUt must be a finite number"
    out = "nextKakshyaBindu: jdUt is outside the ephemeris range"
    refusals = [("Ra", 2451545.0, "INVALID_INPUT", no_av), ("Ke", 2451545.0, "INVALID_INPUT", no_av),
                ("Sa", float("nan"), "INVALID_INPUT", finite), ("Sa", float("inf"), "INVALID_INPUT", finite),
                ("Sa", astro.JD_MIN - 1e-6, "DATE_OUT_OF_RANGE", out),
                ("Sa", astro.JD_MAX + 1e-6, "DATE_OUT_OF_RANGE", out)]
    for body, t, code, template in refusals:
        in_spec(c, template)
        msg = template.replace("<body>", body)
        try:
            S.next_kakshya_bindu(body, ONES, t, GEO)
            c.eq("%s %r refused" % (body, t), False, True)
        except transits.TransitError as e:
            c.eq("%s %r code" % (body, t), e.code, code)
            c.eq("%s %r message" % (body, t), str(e), "%s: %s" % (code, msg))
    c.done()


def test_av1_grid_bound():
    """AV §2.4: per grid step each body moves less than one 3°45′ slot at T §3.1's measured top speeds (the Moon's
    topocentric 21.44 °/d; Mercury's 2.2033 °/d plus under 30″ of topocentric wobble), so a class change inside a
    monotonic sub-interval is one crossing; the horizons of AV §2.3 exceed the measured net-360° times."""
    c = Checker("AV §2.3 / §2.4 constants")
    top = {"Mo": 21.44, "Me": 2.2033 + 30.0 / 3600.0, "Su": 1.035, "Ve": 1.2624, "Ma": 0.7915, "Ju": 0.2427,
           "Sa": 0.1341}
    for p, v in top.items():
        c.eq("%s step bound" % p, v * S.KAKSHYA_GRID_DAYS[p] < 3.75, True)
    in_spec(c, "| `H_B` (days) | 400 | 30 | 450 | 450 | 800 | 4 500 | 11 200 |")
    measured = {"Su": 366, "Mo": 27.5, "Me": 410, "Ve": 411, "Ma": 712, "Ju": 4369, "Sa": 10913}
    for p, m in measured.items():
        c.eq("%s horizon above the net-360° time" % p, S.NEXT_BINDU_HORIZON_DAYS[p] > m, True)
    c.done()


def _triples(n, seed):
    """n generated (case, body, t0): charts 1900-2100, |lat| <= 60°, every body in turn, t0 within 10 years."""
    rnd = random.Random(seed)
    out = []
    for i in range(n):
        case = {"jd_ut": 2415020.5 + rnd.random() * 73050.0, "lat": rnd.uniform(-60.0, 60.0),
                "lon": rnd.uniform(-180.0, 180.0), "alt": rnd.choice([0.0, 250.0])}
        out.append((case, SEVEN[i % 7], case["jd_ut"] + rnd.random() * 3652.5))
    return out


SLOW = {"Ma": 0.4, "Me": 0.4, "Ve": 0.4, "Ju": 0.04, "Sa": 0.04}  # T §3.5 slow brackets (°/d)


def _check_entry(c, label, body, rows, t0, r, s, place):
    """AV §2.6 items 1 and 2 on one result; under geocentric positions outside slow brackets, `motion` equal to the
    sign of the geocentric speed at the entry (AV §2.2)."""
    n = r["next"]
    if n is None:
        c.eq("%s null only when clipped" % label, r["searchEnd"] < t0 + S.NEXT_BINDU_HORIZON_DAYS[body], True)
        return
    c.eq("%s inside (t0, searchEnd)" % label, t0 < n["jdUt"] < r["searchEnd"], True)
    c.eq("%s lord gave a bindu" % label, bindu(rows, n["lord"], n["sign"]), 1)
    c.eq("%s lord of the slot" % label, n["lord"], ORDER[n["slot"]])
    b = lon_at(body, n["jdUt"], s, place)
    c.eq("%s class at the entry" % label, divmod(kc(b["lon"]), 8), (n["sign"], n["slot"]))
    v_geo = lon_at(body, n["jdUt"])["speedLon"]
    slow = body in SLOW and abs(v_geo) < SLOW[body]
    if not s["core.positions.topocentric"] and not slow:
        before = kc(lon_at(body, n["jdUt"] - MS, s, place)["lon"])
        step = -1 if n["motion"] == "direct" else 1
        c.eq("%s class 1 ms before: the neighbour on the motion side" % label, before,
             (8 * n["sign"] + n["slot"] + step) % 96)
        # AV §2.2: under geocentric positions `motion` agrees with retro_B (the sign of the geocentric speed)
        c.eq("%s motion = the sign of the geocentric speed" % label, n["motion"],
             "retrograde" if v_geo < 0 else "direct")


def test_av1_properties():
    """AV §2.6 items 1 and 2 on 70 generated triples under geocentric and topocentric settings (each chart's own
    prastāra, the observer at its place), with AV §2.2's `motion` against the geocentric speed; item 3 (no qualifying
    entry skipped: a 10-minute scan, the Moon's 1-minute, of (t0, entry − 1 s)) on 21 geocentric triples; item 4 (a
    sign-boundary entry is the ledger's sign crossing within 1 ms) wherever it occurs, and on the three sign-boundary
    vectors of AV §10.1."""
    c = Checker("AV §2.6 properties")
    scans = 0
    for i, (case, body, t0) in enumerate(_triples(70, 4242)):
        place = {"lat": case["lat"], "lon": case["lon"], "alt": case["alt"]}
        for s in (GEO, TOPO):
            tag = "%d %s %s" % (i, body, "topo" if s is TOPO else "geo")
            rows = S.prastara(body, S.av_natal_signs(case, s))
            r = S.next_kakshya_bindu(body, rows, t0, s, place)
            _check_entry(c, tag, body, rows, t0, r, s, place)
            n = r["next"]
            if s is TOPO or n is None:
                continue
            if i < 21:  # item 3
                scans += 1
                step = 60.0 * SEC if body == "Mo" else 600.0 * SEC
                prev = kc(lon_at(body, t0)["lon"])
                k, missed = 1, []
                while t0 + k * step < n["jdUt"] - SEC:
                    cur = kc(lon_at(body, t0 + k * step)["lon"])
                    if cur != prev and bindu(rows, ORDER[cur % 8], cur // 8):
                        missed.append(t0 + k * step)
                    prev, k = cur, k + 1
                c.eq("%s no bindu entry before the answer" % tag, missed, [])
            if (n["slot"], n["motion"]) in ((0, "direct"), (7, "retrograde")):  # item 4
                led = transits.ledger(t0, n["jdUt"] + 1.0, LEDGER, [body])
                sg = [e for e in led["events"] if e["kind"] == "sign" and abs(e["jdUt"] - n["jdUt"]) < 1.0]
                c.eq("%s one ledger sign crossing" % tag, len(sg), 1)
                c.close("%s = the ledger's sign crossing (ms)" % tag, (sg[0]["jdUt"] - n["jdUt"]) / MS, 0.0, 1.0)
    c.eq("item 3 ran", scans >= 18, True)
    for vid in ("AV1-ME-LOOP", "AV1-SU-SANKRANTI", "AV1-VE-SIGN-RETRO"):
        _id, body, t0s = next(v for v in AV1_PAC if v[0] == vid)[:3]
        t0 = _jd(t0s)
        n = S.next_kakshya_bindu(body, S.prastara(body, CHART6), t0, GEO)["next"]
        led = transits.ledger(t0, n["jdUt"] + 1.0, LEDGER, [body])
        sg = [e for e in led["events"] if e["kind"] == "sign" and e["to"] == n["sign"]
              and abs(e["jdUt"] - n["jdUt"]) < 1.0]
        c.eq("%s one ledger sign crossing" % vid, len(sg), 1)
        c.close("%s = the ledger's sign crossing (ms)" % vid, (sg[0]["jdUt"] - n["jdUt"]) / MS, 0.0, 1.0)
    c.done()


def test_av1_chaining_and_boundary_start():
    """AV §2.2, §2.5: a search started at an entry instant (the body just past the boundary, the later class, T §0.1)
    never answers that instant or that slot first; chained searches with every slot a bindu list consecutive classes at
    strictly increasing instants (Moon and Mercury over a loop, geocentric and topocentric)."""
    c = Checker("AV §2.5 chaining")
    for body, t0s, count in (("Mo", "2026-01-09T00:00Z", 12), ("Me", "2026-06-20T00:00Z", 6)):
        for s in (GEO, TOPO):
            place = {"lat": 13.08784, "lon": 80.27847, "alt": 0.0}
            t = _jd(t0s)
            prev = kc(lon_at(body, t, s, place)["lon"])
            for i in range(count):
                n = S.next_kakshya_bindu(body, ONES, t, s, place)["next"]
                cls = 8 * n["sign"] + n["slot"]
                step = 1 if n["motion"] == "direct" else -1
                c.eq("%s %d from the previous class" % (body, i), cls, (prev + step) % 96)
                c.eq("%s %d later" % (body, i), n["jdUt"] > t, True)
                t, prev = n["jdUt"], cls
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# AV1 under topocentric positions (AV §2.4.1, §2.6 item 5, §10.1 AV1-VE-TOPO-GRAZE and AV1-TOPO-STATIONS)
# ---------------------------------------------------------------------------------------------------------------------

SE_ID = {"Ma": swe.MARS, "Me": swe.MERCURY, "Ve": swe.VENUS, "Ju": swe.JUPITER, "Sa": swe.SATURN}
SE_FLAGS = swe.FLG_SWIEPH | swe.FLG_SIDEREAL | swe.FLG_SPEED
# AV §10.1 AV1-VE-TOPO-GRAZE: the Venus station of 1993-03-11, observer 0° N 160° E at 0 m
GRAZE_STATION = 2449057.8939846614
GRAZE_PLACE = {"lat": 0.0, "lon": 160.0, "alt": 0.0}
GRAZE_ENTRY = 2449057.221648348  # the first entry into Pi slot 7 (UT)
GRAZE_GEO = 2449057.3381036483  # the geocentric entry, for information
GRAZE_SECOND = 2449057.9630724955  # the second entry: the answer from the station instant (AV §2.2 `motion`)
GRAZE_PATH = [(94, 95, "1993-03-10T17:19:10.4Z"), (95, 94, "1993-03-11T08:03:02.6Z"),
              (94, 95, "1993-03-11T11:06:49.5Z"), (95, 94, "1993-03-12T01:42:31.3Z")]  # Pi slot 6 is 94, slot 7 is 95
# AV §2.6 item 5's observers (lat, lon), all at elevation 0
ITEM5_OBSERVERS = [(0.0, 0.0), (0.0, 90.0), (0.0, 180.0), (0.0, -90.0), (-45.0, -70.0)]


def only_slot(cls):
    """A prastāra (CONTRIB order) whose only bindu slot is class cls: its lord's row has a 1 in its sign alone."""
    rows = [[0] * 12 for _ in range(8)]
    sign, slot = divmod(cls, 8)
    rows[CONTRIB_AS.index(ORDER[slot])][sign] = 1
    return rows


def _topo_class(body, place, s=TOPO):
    """kc(λ_B) under topocentric positions as AV §10.0 computes it for the topocentric vectors: swe.set_topo and
    swe.calc_ut with FLG_SIDEREAL | FLG_TOPOCTR under the ayanāṃśa of s, not the oracle's position path. Sets SE's
    sidereal mode and observer."""
    astro.apply_sidereal_mode(s)
    swe.set_topo(place["lon"], place["lat"], place["alt"])
    ipl, flags = SE_ID[body], SE_FLAGS | swe.FLG_TOPOCTR
    return lambda t: kc(astro.norm(swe.calc_ut(t, ipl, flags)[0][0]))


def _scan(cls_at, a, b, step):
    """The class changes of cls_at over [a, b], sampled at a + k·step and each bisected to 1 ms: [(instant, from, to)]."""
    out, prev, k = [], cls_at(a), 1
    while a + k * step <= b:
        cur = cls_at(a + k * step)
        if cur != prev:
            out.append((transits.refine(cls_at, a + (k - 1) * step, a + k * step), prev, cur))
        prev, k = cur, k + 1
    return out


def test_av1_wobble_constants():
    """AV §2.4, §2.4.1: V_B (PARALLAX_RATE_BOUND) and δ (WOBBLE_SUBGRID_DAYS) as the code block prints them, and the
    figures that justify them: each V_B is at least 1.25 times the largest |dp/dt| measured; δ = 1/64 d and its 63
    points split a 1-d grid interval into 64 pieces; the excursion an unlisted stay can reach, K·δ²/8 at the largest K,
    is under 0.04″; a run of |v_geo| < V_B as long as the longest measured meets at most 10 (Ma), 2 (Me) or 5 (Ve, Ju,
    Sa) grid intervals. At Venus's closest approach of 1993 (the AV1-VE-TOPO-GRAZE cycle; equator at 9 000 m and 0 m,
    30° N at 0 m, 160° E) the oracle's own parallax, by 1-min central differences at 10-min steps over 3 d, stays
    within the measured maxima (rate 0.0585 °/d, |p| 33.3″)."""
    c = Checker("AV §2.4.1 constants")
    in_spec(c, "V_B = 0.05 (Ma); 0.035 (Me); 0.075 (Ve); 0.005 (Ju); 0.0025 (Sa)")
    in_spec(c, "δ = 1/64 // the wobble sub-grid step, days (22.5 min)")
    in_spec(c, "a + j·δ : j = 1, 2, …, 63 and a + j·δ < b")
    c.eq("PARALLAX_RATE_BOUND", S.PARALLAX_RATE_BOUND, {"Ma": 0.05, "Me": 0.035, "Ve": 0.075, "Ju": 0.005,
                                                        "Sa": 0.0025})
    c.eq("WOBBLE_SUBGRID_DAYS", S.WOBBLE_SUBGRID_DAYS, 1.0 / 64.0)
    c.eq("δ in minutes", S.WOBBLE_SUBGRID_DAYS * 1440.0, 22.5)
    c.eq("WOBBLE_SUBGRID_POINTS", S.WOBBLE_SUBGRID_POINTS, 63)
    c.eq("V_B bodies = the station bodies", sorted(S.PARALLAX_RATE_BOUND), sorted(S.STATION_GRAHAS))
    for p in S.STATION_GRAHAS:
        c.eq("%s: 63 points + 1 pieces of δ fill h_B" % p, (S.WOBBLE_SUBGRID_POINTS + 1) * S.WOBBLE_SUBGRID_DAYS,
             S.KAKSHYA_GRID_DAYS[p])
    in_spec(c, "The largest values measured are Ma 0.0395, Me 0.0280, Ve 0.0585, Ju 0.00368 and Sa 0.00200 °/d. "
               "V_B is 1.25 times these, rounded up.")
    rate = {"Ma": 0.0395, "Me": 0.0280, "Ve": 0.0585, "Ju": 0.00368, "Sa": 0.00200}
    for p, m in rate.items():
        c.eq("%s V_B ≥ 1.25 × %s" % (p, m), S.PARALLAX_RATE_BOUND[p] >= 1.25 * m, True)
    in_spec(c, "at most Ma 0.230, Me 0.310, Ve 0.353, Ju 0.025 and Sa 0.014 °/d². So the excursion reaches less than "
               "0.04″.")
    c.eq("K·δ²/8 < 0.04″ at the largest K", max(0.230, 0.310, 0.353, 0.025, 0.014) * S.WOBBLE_SUBGRID_DAYS ** 2 / 8.0
         * 3600.0 < 0.04, True)
    in_spec(c, "The longest runs are Ma 8.29 d, Me 0.95 d, Ve 3.93 d, Ju 3.35 d and Sa 3.11 d. So a station makes at "
               "most 10 (Ma), 2 (Me) or 5 (Ve, Ju, Sa) wobble intervals")
    for p, run, most in (("Ma", 8.29, 10), ("Me", 0.95, 2), ("Ve", 3.93, 5), ("Ju", 3.35, 5), ("Sa", 3.11, 5)):
        # an open run of length L meets at most floor(L / h) + 2 grid intervals of length h
        c.eq("%s run of %s d meets at most %d grid intervals" % (p, run, most),
             int(run // S.KAKSHYA_GRID_DAYS[p]) + 2, most)
    in_spec(c, "`|λtopo − λgeo|` ≤ 23.7″ (Ma), 16.0″ (Me), 33.3″ (Ve), 2.24″ (Ju) and 1.14″ (Sa)")
    def dist(t):
        return lon_at("Ve", t)["distanceAu"]

    lo, hi = 2449060.0, 2449100.0  # 1993-03-14 .. 04-23 (inferior conjunction 1993-04-01): a ternary search
    for _ in range(80):
        m1, m2 = lo + (hi - lo) / 3.0, hi - (hi - lo) / 3.0
        lo, hi = (lo, m2) if dist(m1) < dist(m2) else (m1, hi)
    ca = (lo + hi) / 2.0
    c.eq("Venus's closest approach of 1993 on 1993-04-01", swe.revjul(ca)[:3], (1993, 4, 1))
    h = 1.0 / 1440.0
    for lat, alt in ((0.0, 9000.0), (0.0, 0.0), (30.0, 0.0)):
        place = {"lat": lat, "lon": 160.0, "alt": alt}

        def p(t):
            return ((lon_at("Ve", t, TOPO, place)["lon"] - lon_at("Ve", t)["lon"] + 180.0) % 360.0) - 180.0
        top_rate = max(abs(p(ca + k / 144.0 + h) - p(ca + k / 144.0 - h)) / (2.0 * h) for k in range(-216, 217))
        top_p = max(abs(p(ca + k / 144.0)) * 3600.0 for k in range(-216, 217))
        c.eq("Venus 1993 at %s°, %s m: |dp/dt| %.4f ≤ 0.0585 °/d" % (lat, alt, top_rate), top_rate <= 0.0585, True)
        c.eq("Venus 1993 at %s°, %s m: |p| %.2f″ ≤ 33.3″" % (lat, alt, top_p), top_p <= 33.3, True)
    c.done()


def test_av1_topo_graze():
    """AV §10.1 AV1-VE-TOPO-GRAZE (derived, SWE): the geocentric station (the oracle ledger's, within 1 s) and its
    longitude 22.515″ beyond 356°15′, topocentric Venus 1.616″ short of it then; Venus in Pi slot 6 (no bindu) at t0;
    the 30-s topocentric scan's four changes at the printed instants (0.1 s); the 1-d grid samples on 03-10 and 03-11
    both in slot 6, their interval a wobble interval and t0's first one not; the search from t0 and from two later
    instants before the entry (t0 + 3.3 d and t0 + 8.3 d) answers the first entry within the vector's 5 s, the three
    within 1 ms of one another; the geocentric search answers the geocentric entry."""
    c = Checker("AV §10.1 AV1-VE-TOPO-GRAZE")
    for lit in ("observer 0° N, 160° E, 0 m", "the only bindu slot is Pi slot 7 (As), 356°15′–360°",
                "retrograde at 1993-03-11T09:27:20.3Z (jdUt 2449057.8939846614), at 356.25625407° geocentric, "
                "22.515″ beyond 356°15′", "At that instant topocentric Venus is 1.616″ short of 356°15′.",
                "t₀ = station − 10 d = 1993-03-01T09:27:20.3Z. Venus is in Pi slot 6 (Mo, no bindu).",
                "into Pi slot 7 at 1993-03-10T17:19:10.4Z, back to slot 6 at 03-11T08:03:02.6Z, into slot 7 again at "
                "03-11T11:06:49.5Z, back to slot 6 at 03-12T01:42:31.3Z",
                "The 1-d grid samples on 03-10 09:27 and 03-11 09:27 both lie in slot 6",
                "Expected: `{sign 11, slot 7, lord 'As', motion 'direct'}` at 1993-03-10T17:19:10.4Z, jdUt "
                "2449057.221648348. Tolerance 5 s",
                "one entry, at 1993-03-10T20:06:52.2Z (jdUt 2449057.3381036483)"):
        in_spec(c, lit)
    st = GRAZE_STATION
    c.close("station = its stamp (s)", (st - _jd("1993-03-11T09:27:20.3Z")) * 86400.0, 0.0, 0.06)
    led = [e for e in transits.ledger(st - 10.0, st + 4.0, LEDGER, ["Ve"])["events"] if e["kind"] == "station"]
    c.eq("one station, retrograde", [e["station"] for e in led], ["retrograde"])
    c.close("the ledger's station (s)", (led[0]["jdUt"] - st) * 86400.0, 0.0, 1.0)
    c.close("geocentric longitude at the station", lon_at("Ve", st)["lon"], 356.25625407, 6e-9)
    c.close("geocentric ″ beyond 356°15′", (lon_at("Ve", st)["lon"] - 356.25) * 3600.0, 22.515, 6e-4)
    c.close("topocentric ″ beyond 356°15′", (lon_at("Ve", st, TOPO, GRAZE_PLACE)["lon"] - 356.25) * 3600.0, -1.616,
            6e-4)
    t0 = st - 10.0
    c.close("t0 = its stamp (s)", (t0 - _jd("1993-03-01T09:27:20.3Z")) * 86400.0, 0.0, 0.06)
    rows = only_slot(95)
    c.eq("Pi slot 7's lord is As", (ORDER[7], [bindu(rows, ORDER[k], 11) for k in range(8)]),
         ("As", [0, 0, 0, 0, 0, 0, 0, 1]))
    c.eq("class at t0 (topocentric)", divmod(kc(lon_at("Ve", t0, TOPO, GRAZE_PLACE)["lon"]), 8), (11, 6))
    path = _scan(_topo_class("Ve", GRAZE_PLACE), t0, st + 4.0, 30.0 * SEC)
    c.eq("the scan's changes", [(f, t) for _e, f, t in path], [(f, t) for f, t, _s in GRAZE_PATH])
    for (e, _f, _t), (_pf, _pt, stamp) in zip(path, GRAZE_PATH):
        c.close("change at %s (s)" % stamp, (e - _jd(stamp)) * 86400.0, 0.0, 0.06)
    c.close("the first change is the expected jdUt (s)", (path[0][0] - GRAZE_ENTRY) * 86400.0, 0.0, 0.06)
    c.eq("grid samples t0 + 9, t0 + 10 in slot 6",
         [kc(lon_at("Ve", t0 + k * 1.0, TOPO, GRAZE_PLACE)["lon"]) for k in (9, 10)], [94, 94])
    track = S._BinduTrack("Ve", TOPO, GRAZE_PLACE)
    c.eq("[t0 + 9, t0 + 10] is a wobble interval; [t0, t0 + 1] is not",
         (track.wobble(t0 + 9.0, t0 + 10.0), track.wobble(t0, t0 + 1.0)), (True, False))
    answers = []
    for start in (t0, t0 + 3.3, t0 + 8.3):
        r = S.next_kakshya_bindu("Ve", rows, start, TOPO, GRAZE_PLACE)
        c.eq("from t0 + %.1f d: the entry" % (start - t0), entry(r["next"]), (11, 7, "As", "direct"))
        c.close("from t0 + %.1f d: the instant (s)" % (start - t0), (r["next"]["jdUt"] - GRAZE_ENTRY) * 86400.0, 0.0,
                5.0)
        c.eq("from t0 + %.1f d: before the entry" % (start - t0), start < GRAZE_ENTRY, True)
        answers.append(r["next"]["jdUt"])
    c.close("the three answers agree (ms)", (max(answers) - min(answers)) / MS, 0.0, 1.0)
    g = S.next_kakshya_bindu("Ve", rows, t0, GEO)["next"]
    c.eq("geocentric entry", entry(g), (11, 7, "As", "direct"))
    c.close("geocentric instant (s)", (g["jdUt"] - GRAZE_GEO) * 86400.0, 0.0, 5.0)
    # AV §2.2 `motion` and the second entry: from the station instant, Pi slot 7 entered from below (direct) while Venus
    # is geocentrically retrograde (retro_B true)
    in_spec(c, "From t₀ = the station instant (topocentric Venus in Pi slot 6, class 94), the next entry is the second "
               "one of the path: `{sign 11, slot 7, lord 'As', motion 'direct'}` at 1993-03-11T11:06:49.5Z (jdUt "
               "2449057.9630724955), class 94 → 95.")
    c.eq("class at the station (topocentric)", kc(lon_at("Ve", st, TOPO, GRAZE_PLACE)["lon"]), 94)
    second = S.next_kakshya_bindu("Ve", rows, st, TOPO, GRAZE_PLACE)["next"]
    c.eq("from the station: the entry", entry(second), (11, 7, "As", "direct"))
    c.close("from the station: the instant (s)", (second["jdUt"] - GRAZE_SECOND) * 86400.0, 0.0, 5.0)
    c.close("from the station: the path's third change (s)", (second["jdUt"] - path[2][0]) * 86400.0, 0.0, 0.06)
    c.eq("retro_B at the second entry (geocentric speed < 0)", lon_at("Ve", second["jdUt"])["speedLon"] < 0, True)
    # AV §2.4: the wobble test reads the geocentric speed. On the 1-d grid from station − 10 d + 6 h, a test on the
    # topocentric speed would mark a different set of intervals; the oracle's marks are those of the geocentric speed.
    in_spec(c, "The wobble test reads the geocentric speed.")
    vb = S.PARALLAX_RATE_BOUND["Ve"]
    start = st - 10.0 + 0.25
    track = S._BinduTrack("Ve", TOPO, GRAZE_PLACE)
    marks, differs = [], 0
    for k in range(20):
        a, b = start + k * 1.0, start + (k + 1) * 1.0
        vg = [lon_at("Ve", x)["speedLon"] for x in (a, b)]
        vt = [lon_at("Ve", x, TOPO, GRAZE_PLACE)["speedLon"] for x in (a, b)]
        geo_mark = (vg[0] < 0) != (vg[1] < 0) or min(abs(v) for v in vg) < vb
        topo_mark = (vg[0] < 0) != (vg[1] < 0) or min(abs(v) for v in vt) < vb
        differs += geo_mark != topo_mark
        marks.append(track.wobble(a, b) == geo_mark)
    c.eq("wobble intervals = the geocentric-speed test's", marks, [True] * 20)
    c.eq("the topocentric-speed test would differ somewhere", differs > 0, True)
    c.done()


# AV §10.1 AV1-TOPO-USER's table: station (UT), body, turn, B as printed and in degrees, side, d (″), P (″),
# userAyanT0Deg as printed, and the observers whose first long entry the 1-d grid cannot see
USER_TABLE = [
    ("2003-07-29T07:30:24.2Z", "Ma", "retrograde", "315°", 315.0, "short", 7.71, 19.285, "25.139514361614",
     ["0°", "90° E", "90° W", "45° S 70° W"]),
    ("2003-09-27T07:52:12.9Z", "Ma", "direct", "307°30′", 307.5, "beyond", 7.64, 19.105, "22.624564424359",
     ["90° E", "180°"]),
    ("2003-10-25T23:20:08.1Z", "Sa", "retrograde", "78°45′", 78.75, "beyond", 0.42, 1.062, "24.493971284891", ["180°"]),
    ("2004-03-07T16:49:06.8Z", "Sa", "direct", "71°15′", 71.25, "short", 0.43, 1.064, "25.039019900910",
     ["0°", "90° W"]),
]
OBSERVER_NAMES = {(0.0, 0.0): "0°", (0.0, 90.0): "90° E", (0.0, 180.0): "180°", (0.0, -90.0): "90° W",
                  (-45.0, -70.0): "45° S 70° W"}


def _far_slot(boundary, turn):
    """AV §2.6 item 5: the slot on the far side of the boundary, above it when the body turns retrograde (it came up
    to the boundary moving direct), below it when it turns direct."""
    cls = kc(boundary % 360.0)
    return cls if turn == "retrograde" else (cls - 1) % 96


def _first_long_entry(changes, far):
    """The first entry into class far whose stay, to the next change of the scan, lasts at least δ: (instant, stay in
    days), or None."""
    for i, (e, _f, to) in enumerate(changes):
        end = changes[i + 1][0] if i + 1 < len(changes) else float("inf")
        if to == far and end - e >= S.WOBBLE_SUBGRID_DAYS:
            return e, end - e
    return None


def test_av1_topo_user():
    """AV §10.1 AV1-TOPO-USER (derived, SWE) and AV §2.6 item 5 at its four Mars and Saturn passages. Per station:
    the table row and the fixture's settings agree; the Lahiri station (the oracle ledger's, 1 s) and its longitude;
    B, the multiple of 3°45′ nearest it; userT0JdTt = that station's JD TT; P, the largest |λtopo − λgeo| at the five
    observers over s ± 1 d at 10-min steps (0.001″), and d = 0.4·P to 0.01″; under the USER ayanāṃśa
    (userAyanT0Kind mean) the station again, within 0.13 s, lying d beyond or short of B (0.005″). Per observer: the
    5-min topocentric scan of [s − 6 d, s + 6 d] gives the fixture's first long entry (5 s; none at 45° S 70° W in
    2004) and its gridMisses flag, which name the table's observers; the search (only the far slot a bindu, t0 = s −
    6 d) answers that slot no later than that entry (1 ms). At each station some observer's answer lies in a grid
    interval whose two ends are outside the slot, so only the sub-grid finds it."""
    c = Checker("AV §10.1 AV1-TOPO-USER / AV §2.6 item 5")
    for lit in ("AV1-TOPO-STATIONS has no Mars or Saturn passage. §2.4.1's rule does not read the ayanāṃśa",
                "`userAyanT0Kind` is `mean`", "d = 0.4·P rounded to 0.01″",
                "At 45° S 70° W the Saturn passage of 2004-03-07 has no entry into the slot at all."):
        in_spec(c, lit)
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "IR-AV.json"), encoding="utf-8") as f:
        fix = next(v for v in json.load(f)["vectors"] if v["id"] == "AV1-TOPO-USER")
    c.eq("fixture observers", [(o["lat"], o["lon"], o["elevation"]) for o in fix["observers"]],
         [(lat, lon, 0) for lat, lon in ITEM5_OBSERVERS])
    c.eq("fixture stations", len(fix["stations"]), len(USER_TABLE))
    for row, fs in zip(USER_TABLE, fix["stations"]):
        utc, body, turn, b_text, boundary, side, d, p_max, ayan, misses = row
        tag = "%s %s" % (body, utc)
        in_spec(c, "| %s | %s, %s | %s | %s, %.2f″ | %.3f″ | %s | %s |" % (utc, body, turn, b_text, side, d, p_max, ayan,
                                                                      ", ".join(misses)))
        st = fs["settings"]
        c.eq("%s fixture row" % tag, (fs["utc"], fs["body"], fs["station"], fs["boundary"], fs["side"], fs["arcsec"],
                                      fs["parallaxMaxArcsec"], "%.12f" % st["core.ayanamsa.userAyanT0Deg"]),
             (utc, body, turn, boundary, side, d, p_max, ayan))
        c.eq("%s fixture settings" % tag, (st["core.positions.topocentric"], st["core.ayanamsa.mode"],
                                           st["core.ayanamsa.userAyanT0Kind"]), (True, "USER", "mean"))
        # (1) the Lahiri station, its longitude and B
        s_l = fs["lahiri"]["stationJdUt"]
        led = [e for e in transits.ledger(s_l - 3.0, s_l + 3.0, LEDGER, [body])["events"] if e["kind"] == "station"]
        c.eq("%s one Lahiri station, %s" % (tag, turn), [e["station"] for e in led], [turn])
        c.close("%s Lahiri station (s)" % tag, (led[0]["jdUt"] - s_l) * 86400.0, 0.0, 1.0)
        lon_l = lon_at(body, s_l)["lon"]
        c.close("%s Lahiri longitude" % tag, lon_l, fs["lahiri"]["lon"], 1e-7)
        c.eq("%s B nearest the Lahiri longitude" % tag, round(lon_l / 3.75) * 3.75, boundary)
        c.close("%s userT0JdTt = the station's JD TT (s)" % tag,
                (st["core.ayanamsa.userT0JdTt"] - (s_l + swe.deltat(s_l))) * 86400.0, 0.0, 0.001)
        # (2) P and d
        p_got = 0.0
        for lat, lon in ITEM5_OBSERVERS:
            place = {"lat": lat, "lon": lon, "alt": 0.0}
            for k in range(-144, 145):
                t = s_l + k / 144.0
                diff = ((lon_at(body, t, TOPO, place)["lon"] - lon_at(body, t)["lon"] + 180.0) % 360.0) - 180.0
                p_got = max(p_got, abs(diff) * 3600.0)
        c.close("%s P (″)" % tag, p_got, p_max, 6e-4)
        c.eq("%s d = 0.4·P to 0.01″" % tag, "%.2f" % round(0.4 * p_max, 2), "%.2f" % d)
        # (3) the station under the USER ayanāṃśa: where it lies against B
        user_topo = astro.sky_settings(st)
        user_geo = astro.sky_settings(dict(st, **{"core.positions.topocentric": False}))
        astro.apply_sidereal_mode(user_geo)

        def retro(t):
            return swe.calc_ut(t, SE_ID[body], SE_FLAGS)[0][3] < 0
        s_u = transits.refine(retro, s_l - 0.5, s_l + 0.5)
        c.close("%s USER station moves ≤ 0.13 s" % tag, (s_u - s_l) * 86400.0, 0.0, 0.13)
        c.close("%s USER station = the fixture's (s)" % tag, (s_u - fs["stationJdUt"]) * 86400.0, 0.0, 0.13)
        lon_u = lon_at(body, s_u, user_geo)["lon"]
        c.close("%s USER longitude" % tag, lon_u, fs["lonGeocentric"], 1e-7)
        above = (turn == "retrograde") == (side == "beyond")  # beyond a boundary approached from below lies above it
        c.close("%s %s B by d (″)" % (tag, side), (lon_u - boundary) * 3600.0, d if above else -d, 0.005)
        # (4) item 5 at each observer
        s = fs["stationJdUt"]
        t0 = s - 6.0
        far = _far_slot(boundary, turn)
        rows = only_slot(far)
        sub_grid_only = []
        for (lat, lon), fo in zip(ITEM5_OBSERVERS, fs["observers"]):
            otag = "%s at %s" % (tag, OBSERVER_NAMES[(lat, lon)])
            place = {"lat": lat, "lon": lon, "alt": 0.0}
            cls_at = _topo_class(body, place, user_topo)
            first = _first_long_entry(_scan(cls_at, t0, s + 6.0, 300.0 * SEC), far)
            exp = fo["firstLongEntry"]
            c.eq("%s an entry staying ≥ δ" % otag, first is not None, exp is not None)
            misses_here = None
            if first is not None and exp is not None:
                c.close("%s first long entry (s)" % otag, (first[0] - exp["jdUt"]) * 86400.0, 0.0, 5.0)
                c.close("%s its stay (min)" % otag, first[1] * 1440.0, exp["stayMinutes"], 0.06)
                k = math.floor(first[0] - t0)
                misses_here = cls_at(t0 + k) != far and cls_at(t0 + k + 1) != far
            c.eq("%s gridMisses" % otag, misses_here, fo["gridMisses"])
            c.eq("%s gridMisses as the table names it" % otag, misses_here is True,
                 OBSERVER_NAMES[(lat, lon)] in misses)
            n = S.next_kakshya_bindu(body, rows, t0, user_topo, place)["next"]
            c.eq("%s answers the far slot" % otag, None if n is None else 8 * n["sign"] + n["slot"], far)
            if first is not None and n is not None:
                c.eq("%s no later than the first long entry" % otag, n["jdUt"] <= first[0] + MS, True)
            if n is not None:
                cls_at = _topo_class(body, place, user_topo)  # the search moved SE's observer
                k = math.floor(n["jdUt"] - t0)
                sub_grid_only.append(cls_at(t0 + k) != far and cls_at(t0 + k + 1) != far)
        c.eq("%s some answer only the sub-grid finds" % tag, any(sub_grid_only), True)
    c.done()


def _station_passages():
    """AV §10.1 AV1-TOPO-STATIONS, derived here independently of the fixture: every geocentric station of Ma-Sa over
    jdUt 2378497 .. 2597640, found by a scan of the sign of the geocentric sidereal speed at 8-d steps (shorter than
    the shortest motion run, 19.75 d, so a step holds at most one station) and a bisection to 1 ms, kept when its
    longitude lies within the body's amplitude of a multiple of 3°45′. [(body, jdUt, station, lon, side, arcsec,
    boundary)], side 'beyond' when the body crossed the boundary before turning, 'short' when it turned before it."""
    amp = {"Ma": 24.0, "Me": 16.5, "Ve": 34.0, "Ju": 2.3, "Sa": 1.2}
    astro.apply_sidereal_mode(GEO)
    lo, hi, step = 2378497.0, 2597640.0, 8.0
    out = []
    for body in S.STATION_GRAHAS:
        ipl = SE_ID[body]

        def retro(t):
            return swe.calc_ut(t, ipl, SE_FLAGS)[0][3] < 0

        k, prev = 1, retro(lo)
        while lo + k * step <= hi:
            cur = retro(lo + k * step)
            if cur != prev:
                s = transits.refine(retro, lo + (k - 1) * step, lo + k * step)
                lon = swe.calc_ut(s, ipl, SE_FLAGS)[0][0]
                boundary = round(lon / 3.75) * 3.75
                arcsec = (lon - boundary) * 3600.0
                if abs(arcsec) < amp[body]:
                    kind = "retrograde" if cur else "direct"
                    beyond = arcsec > 0 if kind == "retrograde" else arcsec < 0
                    out.append((body, s, kind, lon, "beyond" if beyond else "short", abs(arcsec), boundary))
            prev, k = cur, k + 1
    return out


def test_av1_topo_stations():
    """AV §10.1 AV1-TOPO-STATIONS and AV §2.6 item 5. The passages, derived here (_station_passages), are the 17 the
    spec counts (Me 8, Ve 7, Ju 2) and the fixture's list (instant 1e-5 d, longitude 1e-7°, side, arcseconds 0.001,
    boundary); AV1-VE-TOPO-GRAZE is one of them. Item 5: at each passage and each of the five observers, the only bindu
    slot is the one on the far side of the boundary (above it when the body turns retrograde, below it when it turns
    direct) and t0 = s − 6 d; a 5-min topocentric scan of [t0, s + 6 d] (SE's own topocentric call), each change
    bisected to 1 ms, gives the first entry into that slot whose stay lasts at least δ; the search answers that slot,
    no later than that entry (1 ms). 44 of the 85 searches have such an entry (derived by this scan)."""
    c = Checker("AV §2.6 item 5 / AV1-TOPO-STATIONS")
    for lit in ("over jdUt 2378497 … 2597640 (1800–2399)", "whose longitude lies within the body's amplitude of a "
                "multiple of 3°45′", "The amplitudes are Ma 24″, Me 16.5″, Ve 34″, Ju 2.3″ and Sa 1.2″",
                "17 passages qualify: Mercury 8, Venus 7, Jupiter 2, Mars and Saturn none",
                "8 d is less than the shortest motion run, 19.75 d",
                "Search at five observers: the equator at 0°, 90° E, 180° and 90° W, and 45° S 70° W, all at elevation "
                "0. Scan `kc(λ_B)` at 5-min steps over `[t₀, s + 6 d]` and bisect each change to 1 ms."):
        in_spec(c, lit)
    measured = {"Ma": 23.7, "Me": 16.0, "Ve": 33.3, "Ju": 2.24, "Sa": 1.14}  # AV §2.4.1 |λtopo − λgeo|
    amp = {"Ma": 24.0, "Me": 16.5, "Ve": 34.0, "Ju": 2.3, "Sa": 1.2}
    for p in S.STATION_GRAHAS:
        c.eq("%s amplitude ≥ the measured |λtopo − λgeo|" % p, amp[p] >= measured[p], True)
    got = _station_passages()
    c.eq("passages per body", {p: sum(1 for g in got if g[0] == p) for p in S.STATION_GRAHAS},
         {"Ma": 0, "Me": 8, "Ve": 7, "Ju": 2, "Sa": 0})
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "IR-AV.json"), encoding="utf-8") as f:
        fix = next(v for v in json.load(f)["vectors"] if v["id"] == "AV1-TOPO-STATIONS")
    c.eq("fixture amplitudes", fix["amplitudeArcsec"], amp)
    listed = sorted(fix["stations"], key=lambda x: x["stationJdUt"])
    mine = sorted(got, key=lambda g: g[1])
    c.eq("fixture passages", [(x["body"], x["station"], x["side"], x["boundary"]) for x in listed],
         [(g[0], g[2], g[4], g[6]) for g in mine])
    for x, g in zip(listed, mine):
        tag = "%s %s" % (x["body"], x["utc"])
        c.close("%s instant (d)" % tag, x["stationJdUt"], g[1], 1e-5)
        c.close("%s longitude" % tag, x["lon"], g[3], 1e-7)
        c.close("%s arcseconds" % tag, x["arcsec"], g[5], 1e-3)
    c.eq("AV1-VE-TOPO-GRAZE is a passage", [(g[0], g[2], g[4]) for g in mine if abs(g[1] - GRAZE_STATION) < 1e-5],
         [("Ve", "retrograde", "beyond")])
    found = 0
    for body, s, kind, _lon, _side, _arc, boundary in mine:
        far = kc(boundary % 360.0) if kind == "retrograde" else (kc(boundary % 360.0) - 1) % 96
        rows = only_slot(far)
        for lat, lon in ITEM5_OBSERVERS:
            tag = "%s %.4f at %s, %s" % (body, s, lat, lon)
            place = {"lat": lat, "lon": lon, "alt": 0.0}
            t0 = s - 6.0
            changes = _scan(_topo_class(body, place), t0, s + 6.0, 300.0 * SEC)
            first = None
            for i, (e, _f, to) in enumerate(changes):
                end = changes[i + 1][0] if i + 1 < len(changes) else float("inf")
                if to == far and end - e >= S.WOBBLE_SUBGRID_DAYS:
                    first = e
                    break
            n = S.next_kakshya_bindu(body, rows, t0, TOPO, place)["next"]
            c.eq("%s answers the far slot" % tag, None if n is None else 8 * n["sign"] + n["slot"], far)
            if first is not None and n is not None:
                found += 1
                c.eq("%s no later than the first scanned entry staying ≥ δ" % tag, n["jdUt"] <= first + MS, True)
    c.eq("searches with a scanned entry staying ≥ δ", found, 44)
    c.done()

# ---------------------------------------------------------------------------------------------------------------------
# AV2 (AV §3, §10.2): the śodhana trace
# ---------------------------------------------------------------------------------------------------------------------


def _trine_of(x):
    g = x % 4
    return (g, g + 4, g + 8)


def test_av2_published_p40_p41_s67():
    """AV2-P40/41 (PVR Examples 40, 41) and AV2-S67 (Santhanam's BPHS 67 example)."""
    c = Checker("AV §10.2 AV2-P40/41, AV2-S67")
    in_spec(c, "Mercury's BAV of Chart 6 is 7 4 7 4 4 3 4 4 4 3 6 4")
    tr = S.shodhana_trace(CHART6)["Me"]
    c.eq("Me raw", [r["trikona"]["before"] for r in tr], [7, 4, 7, 4, 4, 3, 4, 4, 4, 3, 6, 4])
    for signs, before, after, branch in ((("Ar", "Le", "Sg"), "7 4 4", "3 0 0", "subtractSmallest"),
                                         (("Ta", "Vi", "Cp"), "4 3 3", "1 0 0", "subtractSmallest"),
                                         (("Ge", "Li", "Aq"), "7 4 6", "3 0 2", "subtractSmallest"),
                                         (("Cn", "Sc", "Pi"), "4 4 4", "0 0 0", "allEqual")):
        in_spec(c, "(%s) %s → %s, `%s`" % (", ".join(signs), before, after, branch))
        idx = [_vec.SIGNS.index(x) for x in signs]
        c.eq("%s branch" % (signs,), {tr[i]["trikona"]["branch"] for i in idx}, {branch})
        c.eq("%s after" % (signs,), [tr[i]["trikona"]["after"] for i in idx], [int(x) for x in after.split()])
    in_spec(c, "After trikoṇa: 3 1 3 0 0 0 0 0 0 0 2 0 [P]")
    c.eq("after trikoṇa", [r["trikona"]["after"] for r in tr], [3, 1, 3, 0, 0, 0, 0, 0, 0, 0, 2, 0])
    c.eq("ekādhipatya branches", [r["ekadhipatya"]["branch"] for r in tr],
         ["oneLord" if x in (3, 4) else "zero" for x in range(12)])
    c.eq("ekādhipatya unchanged", [r["ekadhipatya"]["after"] for r in tr], [3, 1, 3, 0, 0, 0, 0, 0, 0, 0, 2, 0])
    in_spec(c, "Cp 5, Ta 3, Vi 2 → 3, 1, 0")
    c.eq("AV2-S67 (Ta, Vi, Cp) 3 2 5", S.trikona_group([3, 2, 5]), ("subtractSmallest", [1, 0, 3]))
    c.done()


def test_av2_published_p42_and_text():
    """AV2-P42 (PVR Example 42, pair (Ta, Li)) under both emptyGreaterRule values, and the text vectors AV2-TEXT."""
    c = Checker("AV §10.2 AV2-P42, AV2-TEXT")
    cases = [("(a)", 4, 2, True, True, (4, 2), "bothOccupied", "bothOccupied"),
             ("(b)", 4, 2, True, False, (4, 0), "occupiedKept", "emptySmaller"),
             ("(c)", 4, 2, False, True, (2, 2), "emptyGreaterMadeEqual", "occupiedKept"),
             ("(d)", 4, 2, False, False, (2, 2), "bothEmptyUnequal", "bothEmptyUnequal"),
             ("(e)", 2, 2, False, False, (0, 0), "bothEmptyEqual", "bothEmptyEqual")]
    for tag, ta, li, oa, ob, exp, ba, bb in cases:
        in_spec(c, "| %s |" % tag)
        in_spec(c, "| (%d, %d) | `%s` | `%s` |" % (exp[0], exp[1], ba, bb))
        (xa, va), (xb, vb) = S.ekadhipatya_pair(ta, li, oa, ob)
        c.eq("P42 %s" % tag, ((xa, va), (xb, vb)), ((ba, exp[0]), (bb, exp[1])))
        row = [0] * 12
        row[1], row[6] = ta, li
        occ = [False] * 12
        occ[1], occ[6] = oa, ob
        c.eq("P42 %s = ekadhipatya_shodhana" % tag, S.ekadhipatya_shodhana(row, occ)[1::5][:2], [va, vb])
    in_spec(c, "Under `subtractOccupied`, case (c) is `emptyGreaterReduced` with the same (2, 2)")
    c.eq("P42 (c) subtractOccupied", S.ekadhipatya_pair(4, 2, False, True, "subtractOccupied"),
         (("emptyGreaterReduced", 2), ("occupiedKept", 2)))
    in_spec(c, "(0, 0, 5) is `twoZerosKept` (0, 0, 5) under `noChange` and `twoZerosToZero` (0, 0, 0) under "
               "`zeroThird`")
    c.eq("(0, 0, 5) noChange", S.trikona_group([0, 0, 5]), ("twoZerosKept", [0, 0, 5]))
    c.eq("(0, 0, 5) zeroThird", S.trikona_group([0, 0, 5], "zeroThird"), ("twoZerosToZero", [0, 0, 0]))
    in_spec(c, "(0, 0, 0) is `zero`")
    for rule in ("noChange", "zeroThird"):
        c.eq("(0, 0, 0) %s" % rule, S.trikona_group([0, 0, 0], rule), ("zero", [0, 0, 0]))
        c.eq("(3, 0, 2) %s" % rule, S.trikona_group([3, 0, 2], rule), ("zero", [3, 0, 2]))
    in_spec(c, "Ar 2 (occupied) and Sc 5 (empty) give Sc `emptyGreaterMadeEqual` → 2, or `emptyGreaterReduced` → 3")
    c.eq("Ar 2 / Sc 5 makeEqual", S.ekadhipatya_pair(2, 5, True, False), (("occupiedKept", 2),
                                                                          ("emptyGreaterMadeEqual", 2)))
    c.eq("Ar 2 / Sc 5 subtractOccupied", S.ekadhipatya_pair(2, 5, True, False, "subtractOccupied"),
         (("occupiedKept", 2), ("emptyGreaterReduced", 3)))
    in_spec(c, "Ar 3 (occupied) and Sc 3 (empty) give Sc `emptyEqualToZero` → 0, or `emptyEqualKept` → 3")
    c.eq("Ar 3 / Sc 3 emptyToZero", S.ekadhipatya_pair(3, 3, True, False), (("occupiedKept", 3),
                                                                            ("emptyEqualToZero", 0)))
    c.eq("Ar 3 / Sc 3 noChange", S.ekadhipatya_pair(3, 3, True, False, "makeEqual", "noChange"),
         (("occupiedKept", 3), ("emptyEqualKept", 3)))
    in_spec(c, "Cn 4 and Le 2, with nothing occupied, are `oneLord` and unchanged")
    signs = {p: 9 for p in SEVEN}  # every graha, the Lagna and the nodes away from Cn and Le
    signs.update(La=9, Ra=1, Ke=7)
    for rec in S.shodhana_trace(signs)["Su"][3:5]:
        c.eq("%s oneLord" % _vec.SIGNS[rec["sign"]], (rec["ekadhipatya"]["branch"],
                                                      rec["ekadhipatya"]["after"] == rec["ekadhipatya"]["before"]),
             ("oneLord", True))
    c.done()


C6_EKA = {  # AV2-C6: the ekādhipatya pairs that are not `zero` (sign: branch, before, after)
    "Su": {"Ge": ("bothOccupied", 3, 3), "Vi": ("bothOccupied", 1, 1), "Sg": ("emptySmaller", 1, 0),
           "Pi": ("occupiedKept", 2, 2), "Cp": ("bothEmptyUnequal", 1, 1), "Aq": ("bothEmptyUnequal", 3, 1)},
    "Mo": {"Ge": ("bothOccupied", 2, 2), "Vi": ("bothOccupied", 1, 1), "Sg": ("emptyEqualToZero", 2, 0),
           "Pi": ("occupiedKept", 2, 2)},
    "Ma": {"Ar": ("occupiedKept", 3, 3), "Sc": ("emptySmaller", 2, 0)},
    "Me": {},
    "Ju": {"Ge": ("bothOccupied", 1, 1), "Vi": ("bothOccupied", 4, 4), "Sg": ("emptyEqualToZero", 2, 0),
           "Pi": ("occupiedKept", 2, 2), "Cp": ("bothEmptyUnequal", 3, 1), "Aq": ("bothEmptyUnequal", 1, 1)},
    "Ve": {"Ar": ("occupiedKept", 5, 5), "Sc": ("emptySmaller", 3, 0)},
    "Sa": {"Sg": ("emptyGreaterMadeEqual", 2, 1), "Pi": ("occupiedKept", 1, 1), "Cp": ("bothEmptyUnequal", 2, 1),
           "Aq": ("bothEmptyUnequal", 1, 1)},
}
C6_TRI = {"Ma": {("Ta", "Vi", "Cp"): "allEqual"}, "Me": {("Cn", "Sc", "Pi"): "allEqual"},
          "Ve": {("Ge", "Li", "Aq"): "allEqual"}}
C6_AFTER_TRI = {"Su": "1 0 3 0 0 1 0 0 1 1 3 2", "Mo": "0 0 2 0 3 1 1 2 2 3 0 2", "Ma": "3 0 2 0 3 0 0 2 0 0 1 1",
                "Ju": "1 0 1 3 0 4 0 0 2 3 1 2", "Ve": "5 5 0 0 0 0 0 3 1 2 0 0", "Sa": "1 0 2 0 0 0 0 0 2 2 1 1"}


def test_av2_chart6():
    """AV2-C6 (derived from PVR Chart 6's published BAV): the trikoṇa branches other than subtractSmallest, the
    ekādhipatya pairs that are not zero, the after-trikoṇa rows, and no `nodes` member (Rāhu alone in Li, but (Ta, Li)
    holds a zero in every row)."""
    c = Checker("AV §10.2 AV2-C6")
    in_spec(c, "Occupants: Ar Ke Ve, Ge Ma Su Me, Le Sa Ju, Vi Lagna, Li Ra, Pi Mo.")
    trace = S.shodhana_trace(CHART6)
    for t in SEVEN:
        recs = trace[t]
        tri = {tuple(_vec.SIGNS[i] for i in _trine_of(r["sign"])): r["trikona"]["branch"] for r in recs
               if r["trikona"]["branch"] != "subtractSmallest"}
        c.eq("%s trikoṇa" % t, tri, C6_TRI.get(t, {}))
        eka = {_vec.SIGNS[r["sign"]]: (e["branch"], e["before"], e["after"])
               for r in recs for e in [r["ekadhipatya"]] if e["branch"] not in ("zero", "oneLord")}
        c.eq("%s ekādhipatya" % t, eka, C6_EKA[t])
        if t in C6_AFTER_TRI:
            in_spec(c, "%s %s;" % (t, C6_AFTER_TRI[t]) if t != "Sa" else "Sa %s." % C6_AFTER_TRI[t])
            c.eq("%s after trikoṇa" % t, [r["trikona"]["after"] for r in recs],
                 [int(x) for x in C6_AFTER_TRI[t].split()])
        c.eq("%s no nodes member" % t, [r["sign"] for r in recs if "nodes" in r["ekadhipatya"]], [])
        c.eq("%s (Ta, Li) holds a zero" % t, 0 in (recs[1]["ekadhipatya"]["before"], recs[6]["ekadhipatya"]["before"]),
             True)
    for t, row in (("Ma", "(Ta, Vi, Cp) `allEqual` 3 3 3 → 0"), ("Ve", "(Ge, Li, Aq) `allEqual` 4 4 4 → 0")):
        in_spec(c, row)
    c.done()


def test_av2_chart7():
    """AV2-C7 (after-values published, branches derived; PVR Chart 7): every trine subtractSmallest; the stated pair
    branches, every pair of Mo and Ju with the printed BAV and after-trikoṇa rows of the working; the after rows equal
    the printed SoAV (strength §A8.2); under equalOneOccupied = noChange Pi is emptyEqualKept and Jupiter's rasi pinda
    92, not PVR's printed 68; no `nodes` member; IR-AV.json's AV2-C7 (its pairs, after-trikoṇa rows and noChange case)
    equal to the oracle's trace."""
    c = Checker("AV §10.2 AV2-C7")
    in_spec(c, "Occupants: Ar Sa Mo Ra, Li Ke Ju, Sc Lagna, Sg Me Ma, Cp Su, Aq Ve.")
    trace = S.shodhana_trace(TS.CHART7)
    _bav, soav = TS._chart7_tables()
    for t in SEVEN:
        recs = trace[t]
        c.eq("%s trines" % t, {r["trikona"]["branch"] for r in recs}, {"subtractSmallest"})
        c.eq("%s after = printed SoAV" % t, [r["ekadhipatya"]["after"] for r in recs], soav[t])
        c.eq("%s no nodes member" % t, [r["sign"] for r in recs if "nodes" in r["ekadhipatya"]], [])
        branches = {_vec.SIGNS[r["sign"]]: r["ekadhipatya"]["branch"] for r in recs if r["sign"] not in (3, 4)}
        if t in ("Su", "Sa"):
            c.eq("%s pairs" % t, branches, {x: ("bothOccupied" if x in ("Ar", "Sc", "Cp", "Aq") else "zero")
                                            for x in branches})
        if t in ("Ma", "Me", "Ve"):
            c.eq("%s pairs" % t, set(branches.values()), {"zero"})
    mo = trace["Mo"]
    in_spec(c, "Mo: (Ge, Vi) 1 2 both empty, `bothEmptyUnequal` → 1 1")
    c.eq("Mo (Ge, Vi)", [(mo[x]["ekadhipatya"]["branch"], mo[x]["ekadhipatya"]["before"], mo[x]["ekadhipatya"]["after"])
                         for x in (2, 5)], [("bothEmptyUnequal", 1, 1), ("bothEmptyUnequal", 2, 1)])
    ju = trace["Ju"]
    in_spec(c, "Ju: (Sg, Pi) 2 2, Sg occupied: Sg `occupiedKept`, **Pi `emptyEqualToZero` 2 → 0**")
    c.eq("Ju (Sg, Pi)", [(ju[x]["ekadhipatya"]["branch"], ju[x]["ekadhipatya"]["before"], ju[x]["ekadhipatya"]["after"])
                         for x in (8, 11)], [("occupiedKept", 2, 2), ("emptyEqualToZero", 2, 0)])
    # the full Mo and Ju pairs, with the working AV2-C7 prints (by hand from the printed BAV)
    in_spec(c, "Mo: (Ge, Vi) 1 2 both empty, `bothEmptyUnequal` → 1 1; (Ar, Sc) 3 1, `bothOccupied`; every other pair "
               "`zero`.")
    in_spec(c, "Ju: (Sg, Pi) 2 2, Sg occupied: Sg `occupiedKept`, **Pi `emptyEqualToZero` 2 → 0**; every other pair "
               "`zero`.")
    in_spec(c, "Mo 6 3 5 3 5 5 6 3 3 4 4 2. Trikoṇa gives 3 0 1 1 2 2 2 1 0 1 0 0. (Ta, Li), (Sg, Pi) and (Cp, Aq) hold "
               "a zero.")
    in_spec(c, "Ju 4 4 3 5 6 5 6 4 6 4 3 6. Trikoṇa gives 0 0 0 1 2 1 3 0 2 0 0 2. Every pair but (Sg, Pi) holds a "
               "zero.")
    working = {"Mo": ("6 3 5 3 5 5 6 3 3 4 4 2", "3 0 1 1 2 2 2 1 0 1 0 0",
                      {"Ar": ("bothOccupied", 3, 3), "Sc": ("bothOccupied", 1, 1), "Ge": ("bothEmptyUnequal", 1, 1),
                       "Vi": ("bothEmptyUnequal", 2, 1)}),
               "Ju": ("4 4 3 5 6 5 6 4 6 4 3 6", "0 0 0 1 2 1 3 0 2 0 0 2",
                      {"Sg": ("occupiedKept", 2, 2), "Pi": ("emptyEqualToZero", 2, 0)})}
    for t, (bav_row, tri_row, named) in working.items():
        recs = trace[t]
        c.eq("%s printed BAV = the working's" % t, _bav[t], [int(x) for x in bav_row.split()])
        c.eq("%s after trikoṇa" % t, [r["trikona"]["after"] for r in recs], [int(x) for x in tri_row.split()])
        got = {_vec.SIGNS[r["sign"]]: (r["ekadhipatya"]["branch"], r["ekadhipatya"]["before"],
                                       r["ekadhipatya"]["after"]) for r in recs}
        exp = {x: named.get(x, ("oneLord" if x in ("Cn", "Le") else "zero",) + (got[x][1],) * 2) for x in got}
        c.eq("%s every pair" % t, got, exp)
    keep = S.shodhana_trace(TS.CHART7, settings_with(equalOneOccupied="noChange"))["Ju"][11]["ekadhipatya"]
    in_spec(c, "Under `equalOneOccupied = 'noChange'`, Pi is `emptyEqualKept` (stays 2), and Jupiter's rasi pinda "
               "would be 92. PVR prints 68 [P]")
    c.eq("Ju Pi under noChange", (keep["branch"], keep["after"]), ("emptyEqualKept", 2))
    c.eq("Ju rasi pinda 92 / 68", [S.ashtakavarga_full(TS.CHART7, settings_with(equalOneOccupied=v))["pindas"]["Ju"][0]
                                   for v in ("noChange", "emptyToZero")], [92, 68])
    # test/fixtures/external/IR-AV.json, the TypeScript side's transcription of AV2-C7: its pairs ('[a,b]' and 'other')
    # and after-trikoṇa rows are the oracle's trace
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "IR-AV.json"), encoding="utf-8") as f:
        fx = next(v for v in json.load(f)["vectors"] if v["id"] == "AV2-C7")["expected"]
    for t in SEVEN:
        recs, stated = trace[t], fx["ekadhipatya"][t]
        stated = stated if isinstance(stated, dict) else {"other": stated}
        named = set()
        for key, v in stated.items():
            if key == "other":
                continue
            pair = json.loads(key)
            named.update(pair)
            got = [recs[x]["ekadhipatya"] for x in pair]
            exp = {"branch": v} if isinstance(v, str) else v
            c.eq("IR-AV.json %s %s branches" % (t, key), [g["branch"] for g in got],
                 exp.get("branches") or [exp["branch"]] * 2)
            if "before" in exp:
                c.eq("IR-AV.json %s %s before, after" % (t, key),
                     ([g["before"] for g in got], [g["after"] for g in got]), (exp["before"], exp["after"]))
        c.eq("IR-AV.json %s other pairs" % t,
             {recs[x]["ekadhipatya"]["branch"] for x in range(12) if x not in named and x not in (3, 4)},
             {stated["other"]})
    c.eq("IR-AV.json after trikoṇa", {t: [r["trikona"]["after"] for r in trace[t]] for t in fx["afterTrikona"]},
         fx["afterTrikona"])
    c.eq("IR-AV.json noChange", fx["noChange"], {"Pi": {"branch": keep["branch"], "after": keep["after"]},
                                                 "JuRasiPinda": 92, "printedJuRasiPinda": 68})
    c.done()


def test_av2_nodes():
    """AV2-NODES (derived; strength §A8.7 COMPUTED rows): Ketu alone in a sign of a pair changes the pair's rule in
    AV-V1 (Mo, Ve) and AV-V2 (Ve); the member names Ketu, the node-free branch and value; no other row carries it,
    under planetsLagna or planetsOnly none does, and the after values are the setting in force (strength §A8.7)."""
    c = Checker("AV §10.2 AV2-NODES")
    v1 = {"Su": 3, "Mo": 3, "Ma": 2, "Me": 3, "Ju": 6, "Ve": 3, "Sa": 3, "Ra": 1, "Ke": 7, "La": 1}
    v2 = {"Su": 8, "Mo": 6, "Ma": 10, "Me": 8, "Ju": 0, "Ve": 7, "Sa": 0, "Ra": 3, "Ke": 9, "La": 2}
    in_spec(c, "Signs (0-based): Su 3, Mo 3, Ma 2, Me 3, Ju 6, Ve 3, Sa 3, Ra 1, Ke 7, As 1")
    in_spec(c, "Signs: Su 8, Mo 6, Ma 10, Me 8, Ju 0, Ve 7, Sa 0, Ra 3, Ke 9, As 2")
    for tag, signs in (("AV-V1", v1), ("AV-V2", v2)):
        parsed, _rows = TS._av_vector(tag)  # strength §A8.7 prints the same placements, 1-based
        c.eq("%s = strength §A8.7" % tag, parsed, signs)
    expected = {
        ("AV-V1", "Mo"): {0: ("emptyGreaterMadeEqual", 4, 1, "bothEmptyUnequal", 1),
                          7: ("occupiedKept", 1, 1, "bothEmptyUnequal", 1)},
        ("AV-V1", "Ve"): {0: ("emptyEqualToZero", 1, 0, "bothEmptyEqual", 0),
                          7: ("occupiedKept", 1, 1, "bothEmptyEqual", 0)},
        ("AV-V2", "Ve"): {9: ("bothOccupied", 3, 3, "emptyGreaterMadeEqual", 2),
                          10: ("bothOccupied", 2, 2, "occupiedKept", 2)},
    }
    for tag, signs in (("AV-V1", v1), ("AV-V2", v2)):
        trace = S.shodhana_trace(signs)
        full = S.ashtakavarga_full(signs)
        for t in SEVEN:
            got = {r["sign"]: (r["ekadhipatya"]["branch"], r["ekadhipatya"]["before"], r["ekadhipatya"]["after"],
                               r["ekadhipatya"]["nodes"]["branch"], r["ekadhipatya"]["nodes"]["after"])
                   for r in trace[t] if "nodes" in r["ekadhipatya"]}
            c.eq("%s %s nodes members" % (tag, t), got, expected.get((tag, t), {}))
            c.eq("%s %s counted" % (tag, t), {tuple(r["ekadhipatya"]["nodes"]["counted"]) for r in trace[t]
                                              if "nodes" in r["ekadhipatya"]}, {("Ke",)} if got else set())
            c.eq("%s %s after = setting in force" % (tag, t), [r["ekadhipatya"]["after"] for r in trace[t]],
                 full["ekadhipatya"][t])
        for occ in ("planetsLagna", "planetsOnly"):
            tr = S.shodhana_trace(signs, settings_with(occupants=occ))
            c.eq("%s %s: no member" % (tag, occ), [t for t in SEVEN for r in tr[t] if "nodes" in r["ekadhipatya"]], [])
    for lit in ("both records carry `nodes {counted ['Ke'], branch 'bothEmptyUnequal', after 1}`",
                "Sc carries `nodes {['Ke'], 'bothEmptyEqual', 0}`",
                "Cp carries `nodes {['Ke'], 'emptyGreaterMadeEqual', 2}` and Aq carries "
                "`nodes {['Ke'], 'occupiedKept', 2}`",
                "No other row of either chart carries the member."):
        in_spec(c, lit)
    c.done()


def _check_trace(c, label, signs, st):
    """AV §3.6 items 1-3 and the AV §3.4 rule for one placement under one settings dict."""
    s = S._settings(st)
    trace = S.shodhana_trace(signs, st)
    full = S.ashtakavarga_full(signs, st)
    occ = S.occupied_signs(signs, s["strength.ashtakavarga.ekadhipatya.occupants"])
    two_zeros = s["strength.ashtakavarga.trikona.twoZerosRule"]
    egr = s["strength.ashtakavarga.ekadhipatya.emptyGreaterRule"]
    eoo = s["strength.ashtakavarga.ekadhipatya.equalOneOccupied"]
    occupants = s["strength.ashtakavarga.ekadhipatya.occupants"]
    free = S.NODE_FREE.get(occupants)
    free_full = S.ashtakavarga_full(signs, dict(st, **{"strength.ashtakavarga.ekadhipatya.occupants": free})) \
        if free else None
    c.eq("%s keys" % label, list(trace), SEVEN)
    for t in SEVEN:
        recs = trace[t]
        bad = []
        # item 1: the shipped rows (ashtakavarga_full, the other code path)
        if [r["sign"] for r in recs] != list(range(12)) \
                or [r["trikona"]["before"] for r in recs] != full["bav"][t] \
                or [r["trikona"]["after"] for r in recs] != full["trikona"][t] \
                or [r["ekadhipatya"]["before"] for r in recs] != full["trikona"][t] \
                or [r["ekadhipatya"]["after"] for r in recs] != full["ekadhipatya"][t]:
            bad.append("item 1")
        # items 2 and 3, trikoṇa: one branch per trine, its effect checked from the records alone (PROTO tri_ok)
        for g in range(4):
            rs = [recs[i]["trikona"] for i in (g, g + 4, g + 8)]
            br = {r["branch"] for r in rs}
            b4, af = [r["before"] for r in rs], [r["after"] for r in rs]
            z = b4.count(0)
            ok = len(br) == 1 and br <= set(TRI_BRANCHES)
            b = br.pop() if len(br) == 1 else None
            if b == "subtractSmallest":
                ok = ok and z == 0 and 0 in af and len({x - y for x, y in zip(b4, af)}) == 1 and len(set(b4)) > 1
            elif b == "allEqual":
                ok = ok and z == 0 and len(set(b4)) == 1 and af == [0, 0, 0]
            elif b == "zero":
                ok = ok and z in (1, 3) and af == b4
            elif b == "twoZerosKept":
                ok = ok and z == 2 and two_zeros == "noChange" and af == b4
            elif b == "twoZerosToZero":
                ok = ok and z == 2 and two_zeros == "zeroThird" and af == [0, 0, 0]
            if not ok:
                bad.append("trine %d" % g)
        # items 2 and 3, ekādhipatya: Karka and Siṃha one lord; each pair one shared branch or occupiedKept + empty*
        for x in (3, 4):
            e = recs[x]["ekadhipatya"]
            if (e["branch"], e["after"], "nodes" in e) != ("oneLord", e["before"], False):
                bad.append("one lord %d" % x)
        for a, b in S.EKADHIPATYA_PAIRS:
            ea, eb = recs[a]["ekadhipatya"], recs[b]["ekadhipatya"]
            ra, rb = ea["before"], eb["before"]
            pa, pb = ea["branch"], eb["branch"]
            if pa == pb:
                ok = {
                    "zero": (ra == 0 or rb == 0) and (ea["after"], eb["after"]) == (ra, rb),
                    "bothOccupied": occ[a] and occ[b] and ra and rb and (ea["after"], eb["after"]) == (ra, rb),
                    "bothEmptyEqual": not occ[a] and not occ[b] and ra == rb != 0 and ea["after"] == eb["after"] == 0,
                    "bothEmptyUnequal": not occ[a] and not occ[b] and ra != rb and ra and rb
                    and ea["after"] == eb["after"] == min(ra, rb),
                }.get(pa, False)
            else:
                o, e = (ea, eb) if pa == "occupiedKept" else (eb, ea)
                xo, xe = (a, b) if pa == "occupiedKept" else (b, a)
                ro, re_ = o["before"], e["before"]
                ok = o["branch"] == "occupiedKept" and e["branch"] in EMPTY_BRANCHES and occ[xo] and not occ[xe] \
                    and ro and re_ and o["after"] == ro and {
                        "emptySmaller": re_ < ro and e["after"] == 0,
                        "emptyEqualToZero": re_ == ro and eoo == "emptyToZero" and e["after"] == 0,
                        "emptyEqualKept": re_ == ro and eoo == "noChange" and e["after"] == re_,
                        "emptyGreaterMadeEqual": re_ > ro and egr == "makeEqual" and e["after"] == ro,
                        "emptyGreaterReduced": re_ > ro and egr == "subtractOccupied" and e["after"] == re_ - ro,
                    }[e["branch"]]
            if not ok:
                bad.append("pair %d %d" % (a, b))
            # AV §3.4: the member against a recomputation with the node-free occupants
            na, nb = ea.get("nodes"), eb.get("nodes")
            if free is None:
                if na or nb:
                    bad.append("nodes under %s" % occupants)
                continue
            fa, fb = free_full["ekadhipatya"][t][a], free_full["ekadhipatya"][t][b]
            occ_free = S.occupied_signs(signs, free)
            alt = S.ekadhipatya_pair(ra, rb, occ_free[a], occ_free[b], egr, eoo)
            differs = alt != ((pa, ea["after"]), (pb, eb["after"]))
            if differs != (na is not None) or differs != (nb is not None):
                bad.append("nodes flag %d %d" % (a, b))
            elif differs:
                counted = [n for n in ("Ra", "Ke") if signs[n] in (a, b)]
                others = SEVEN + (["La"] if occupants == "planetsLagnaNodes" else [])
                lone = all(signs[q] != signs[n] for n in counted for q in others)
                if na != {"counted": counted, "branch": alt[0][0], "after": fa} \
                        or nb != {"counted": counted, "branch": alt[1][0], "after": fb} \
                        or len(counted) != 1 or not lone:
                    bad.append("nodes member %d %d" % (a, b))
        c.eq("%s %s" % (label, t), bad, [])


def _configs():
    """Every value of each AV2 leaf once (the others default), then the full product (96 settings)."""
    one = [{}] + [{k: v} for k, vals in SETTING_VALUES.items() for v in vals[1:]]
    return one, [dict(zip(SETTING_VALUES, combo)) for combo in itertools.product(*SETTING_VALUES.values())]


def _two_zero_trines(count):
    """The first `count` placements of the seed-4242 stream whose BAV has a trine with exactly two zeros (16 in the
    first 20 000): the only charts on which twoZerosKept and twoZerosToZero can occur."""
    rnd, found = random.Random(4242), []
    while len(found) < count:
        signs = random_signs(rnd)
        bav = S.bav_from_signs(signs)["bav"]
        if any([bav[t][g], bav[t][g + 4], bav[t][g + 8]].count(0) == 2 for t in SEVEN for g in range(4)):
            found.append(signs)
    return found


def test_av2_properties():
    """AV §3.6 items 1-3 and AV §3.4's rule: on every chart of strength §A8 (Charts 6, 7, 12, AV-V1, AV-V2) under all
    96 settings, and on 200 generated placements plus 4 with a two-zero trine under every value of each setting (one
    at a time) and one of the 96 in turn. Every branch id of AV §3.2 and §3.3 occurs."""
    c = Checker("AV §3.6 properties")
    one, product = _configs()
    charts = [("Chart 6", CHART6), ("Chart 7", TS.CHART7), ("Chart 12", TS.CHART12),
              ("AV-V1", TS._av_vector("AV-V1")[0]), ("AV-V2", TS._av_vector("AV-V2")[0])]
    seen_tri, seen_eka = set(), set()
    for name, signs in charts:
        for st in product:
            _check_trace(c, "%s %s" % (name, sorted(st.values())), signs, st)
    rnd = random.Random(4242)
    for i, signs in enumerate([random_signs(rnd) for _ in range(200)] + _two_zero_trines(4)):
        for st in one + [product[i % len(product)]]:
            _check_trace(c, "random %d %s" % (i, sorted(st.values())), signs, st)
            for recs in S.shodhana_trace(signs, st).values():
                seen_tri |= {r["trikona"]["branch"] for r in recs}
                seen_eka |= {r["ekadhipatya"]["branch"] for r in recs}
    c.eq("every trikoṇa branch occurs", sorted(seen_tri), sorted(TRI_BRANCHES))
    c.eq("every ekādhipatya branch occurs", sorted(seen_eka), sorted(EKA_BRANCHES))
    c.done()


def test_av2_branch_ids_in_spec():
    """AV §7: the 5 trikoṇa and 11 ekādhipatya ids are the spec's, as written in its tables."""
    c = Checker("AV §7 branch ids")
    for b in TRI_BRANCHES + EKA_BRANCHES[1:]:
        in_spec(c, "| `%s` |" % b)
    in_spec(c, "the branch is `oneLord`")
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# AV3 (AV §4, §10.3) and AV4 (AV §5, §10.4)
# ---------------------------------------------------------------------------------------------------------------------


def test_av3_tables():
    """AV3-BPHS (BPHS ch. 66), AV3-BJ (Bṛhat Jātaka 9.2, 9.6) and AV3-LIT (strength §A2.2): the cells, the counts, the
    key orders, As (never La), and the cells each variant changes."""
    c = Checker("AV §10.3 AV3 tables")
    cells = {"bphs": [("Su", "Su", [1, 2, 4, 7, 8, 9, 10, 11]), ("Me", "Su", [5, 6, 9, 11, 12]),
                      ("Ju", "Ju", [1, 2, 3, 4, 7, 8, 10, 11]), ("Mo", "Mo", [1, 3, 6, 7, 9, 10, 11]),
                      ("Ve", "Ma", [3, 4, 6, 9, 11, 12])],
             "varahamihira": [("Mo", "Mo", [1, 3, 6, 7, 10, 11]), ("Mo", "Ma", [2, 3, 5, 6, 9, 10, 11]),
                              ("Mo", "Ju", [1, 4, 7, 8, 10, 11, 12]), ("Ve", "Ma", [3, 5, 6, 9, 11, 12])],
             "bphsLiteralText": [("Me", "Su", [6, 9, 11, 12]), ("Me", "Sa", [1, 2, 4, 5, 7, 8, 9, 10, 11]),
                                 ("Ju", "Ju", [2, 3, 7, 8, 10, 11])]}
    counts = {"bphs": [48, 49, 39, 54, 56, 52, 39], "varahamihira": [48, 49, 39, 54, 56, 52, 39],
              "bphsLiteralText": [48, 49, 39, 54, 54, 52, 39]}
    base = S.bav_offsets("bphs")["table"]
    for variant, cs in cells.items():
        off = S.bav_offsets(variant)
        c.eq("%s keys" % variant, list(off), ["variant", "table"])
        c.eq("%s variant" % variant, off["variant"], variant)
        c.eq("%s targets" % variant, list(off["table"]), SEVEN)
        c.eq("%s contributors" % variant, {tuple(v) for v in off["table"].values()}, {tuple(CONTRIB_AS)})
        for t, cn, houses in cs:
            in_spec(c, "`%s.%s = [%s]`" % (t, cn, ", ".join(map(str, houses))) if variant != "bphs"
                    else "`table.%s.%s = [%s]`" % (t, cn, ", ".join(map(str, houses))))
            c.eq("%s %s←%s" % (variant, t, cn), off["table"][t][cn], houses)
        c.eq("%s counts" % variant, [sum(len(h) for h in off["table"][t].values()) for t in SEVEN], counts[variant])
        c.eq("%s ascending, no repeats, 1..12" % variant,
             all(h == sorted(set(h)) and set(h) <= set(range(1, 13)) for row in off["table"].values()
                 for h in row.values()), True)
        changed = sorted((t, cn) for t in SEVEN for cn in CONTRIB_AS if off["table"][t][cn] != base[t][cn])
        c.eq("%s changed cells" % variant, changed, sorted((t, cn) for t, cn, _h in cs) if variant != "bphs" else [])
    in_spec(c, "the counts are 48 49 39 54 56 52 39")
    in_spec(c, "the counts are Me 54 and Ju 54")
    c.eq("bphsLiteralText SAV total", sum(S.bav_from_signs(CHART6, "bphsLiteralText")["sav"]), 335)
    c.eq("variant totals", {v: sum(t.values()) for v, t in S.VARIANT_TOTALS.items()},
         {"bphs": 337, "varahamihira": 337, "bphsLiteralText": 335})
    try:
        S.bav_houses("bphsLiteral")
        c.eq("unknown variant raises", False, True)
    except ValueError as e:
        c.eq("unknown variant raises", str(e), "unknown bavVariant: bphsLiteral")
    c.done()


def test_av3_identity():
    """AV §4 identity (AV3-IDENT): prastara[T][C][s] = 1 ⇔ ((s − sign_C) mod 12) + 1 ∈ table[T][C], under all three
    variants, on the strength §A8 charts and 200 generated placements; on Chart 6 the BPHS offsets give PVR's printed
    Sun's and Mercury's prastāra (two rows printed in AV §10.3)."""
    c = Checker("AV §4 / AV3-IDENT")
    rnd = random.Random(2026)
    charts = [CHART6, TS.CHART7, TS.CHART12] + [random_signs(rnd) for _ in range(200)]
    for variant in ("bphs", "varahamihira", "bphsLiteralText"):
        table = S.bav_offsets(variant)["table"]
        bad = 0
        for signs in charts:
            for t in SEVEN:
                rows = S.prastara(t, signs, variant)
                for i, cn in enumerate(CONTRIB_AS):
                    sc = signs["La" if cn == "As" else cn]
                    bad += rows[i] != [int(((x - sc) % 12) + 1 in table[t][cn]) for x in range(12)]
        c.eq("%s identity" % variant, bad, 0)
    in_spec(c, "1 0 1 1 0 1 0 0 1 1 1 1 [P]")
    c.eq("Sun's row Su", S.prastara("Su", CHART6)[0], [1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 1])
    in_spec(c, "1 0 1 1 0 1 1 0 1 0 1 0 [P]")
    c.eq("Mercury's row La", S.prastara("Me", CHART6)[7], [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 0])
    c.done()


VARIANTS3 = ("bphs", "varahamihira", "bphsLiteralText")


def _hold_inputs(signs, variant):
    """AV §4.1's three fields for a placement: the prastāra rows of the seven targets, the offsets table, the signs."""
    return {t: S.prastara(t, signs, variant) for t in SEVEN}, S.bav_offsets(variant)["table"], dict(signs)


def _rows_with(rows, t, i, row):
    """A copy of rows with target t's row i replaced by `row` (None removes the row: the list then holds 7)."""
    out = dict(rows)
    out[t] = [list(r) for r in rows[t]]
    if row is None:
        del out[t][i]
    else:
        out[t][i] = row
    return out


def _table_with(table, t, cn, houses):
    """A copy of table with the list of t ← cn replaced by `houses` (None removes the list)."""
    out = dict(table)
    out[t] = dict(table[t])
    if houses is None:
        del out[t][cn]
    else:
        out[t][cn] = houses
    return out


def _hold_faults(rows, table, signs):
    """AV §11's faults of AV §4.1's flag, each planted alone in a copy: (class, label, rows, table, signs)."""
    out = []
    for t in SEVEN:
        for i, cn in enumerate(CONTRIB_AS):
            row, houses = rows[t][i], table[t][cn]
            for x in range(12):
                flipped = list(row)
                flipped[x] = 1 - row[x]
                out.append(("a cell flipped", "%s.%s.%d" % (t, cn, x), _rows_with(rows, t, i, flipped), table, signs))
                if row[x] == 0:
                    two = list(row)
                    two[x] = 2
                    out.append(("a cell of 2 where no house is listed", "%s.%s.%d" % (t, cn, x),
                                _rows_with(rows, t, i, two), table, signs))
            for h in range(1, 13):
                if h in houses:
                    out.append(("a house dropped", "%s.%s −%d" % (t, cn, h),
                                rows, _table_with(table, t, cn, [k for k in houses if k != h]), signs))
                else:
                    out.append(("a house added", "%s.%s +%d" % (t, cn, h),
                                rows, _table_with(table, t, cn, sorted(houses + [h])), signs))
            label = "%s.%s" % (t, cn)
            out += [("a list out of order", label, rows, _table_with(table, t, cn, [houses[1], houses[0]] + houses[2:]),
                     signs),
                    ("a repeated house", label, rows, _table_with(table, t, cn, houses[:1] + houses), signs),
                    ("a house 0, 13 or 1.5", label + " 0", rows, _table_with(table, t, cn, [0] + houses), signs),
                    ("a house 0, 13 or 1.5", label + " 13", rows, _table_with(table, t, cn, houses + [13]), signs),
                    ("a house 0, 13 or 1.5", label + " 1.5", rows, _table_with(table, t, cn, sorted(houses + [1.5])),
                     signs),
                    ("a missing list", label, rows, _table_with(table, t, cn, None), signs),
                    ("a missing row", label, _rows_with(rows, t, i, None), table, signs),
                    ("a missing row", label + " (None)", rows | {t: rows[t][:i] + [None] + rows[t][i + 1:]}, table,
                     signs),
                    ("a missing row", label + " (a cell short)", _rows_with(rows, t, i, row[:11]), table, signs)]
        out += [("a missing list", t + " (no target)", rows, {k: v for k, v in table.items() if k != t}, signs),
                ("a missing row", t + " (no target)", {k: v for k, v in rows.items() if k != t}, table, signs)]
    for cn in S.CONTRIB:
        for d in (1, -1):
            moved = dict(signs, **{cn: (signs[cn] + d) % 12})
            out.append(("a sign moved by one", "%s %+d" % (cn, d), rows, table, moved))
    return out


def test_av3_offsets_hold():
    """AV §4.1 (ruling C92, AV §14 item 18): the flag is true on every chart of strength §A8 (Charts 6, 7, 12, AV-V1,
    AV-V2) and on 200 generated placements, under all three variants; on Chart 6 under each variant it is false for
    each fault AV §11 lists, planted alone in a copy of the three fields: each of the 672 cells flipped, each cell of 0
    set to 2, each listed house dropped, each unlisted house added in ascending place, a list out of order, a repeated
    house, a house 0, 13 or 1.5 in ascending place, a missing list, a missing row (removed, None, a cell short), each
    contributor's sign moved by one either way; and a sign outside 0..11 raises (GO6 houseFrom's domain)."""
    c = Checker("AV §4.1 bav_offsets_hold")
    rnd = random.Random(2026)
    charts = [("Chart 6", CHART6), ("Chart 7", TS.CHART7), ("Chart 12", TS.CHART12),
              ("AV-V1", TS._av_vector("AV-V1")[0]), ("AV-V2", TS._av_vector("AV-V2")[0])]
    charts += [("random %d" % i, random_signs(rnd)) for i in range(200)]
    for variant in VARIANTS3:
        c.eq("%s: true on every chart" % variant,
             [name for name, signs in charts if S.bav_offsets_hold(*_hold_inputs(signs, variant)) is not True], [])
        fields = _hold_inputs(CHART6, variant)
        faults = _hold_faults(*fields)
        c.eq("%s: the fields unchanged by planting" % variant, fields, _hold_inputs(CHART6, variant))
        listed = sum(len(h) for row in fields[1].values() for h in row.values())
        counts = {}
        for cls, _label, *_f in faults:
            counts[cls] = counts.get(cls, 0) + 1
        c.eq("%s: faults planted per class" % variant, counts,
             {"a cell flipped": 672, "a cell of 2 where no house is listed": 672 - listed, "a house dropped": listed,
              "a house added": 672 - listed, "a list out of order": 56, "a repeated house": 56,
              "a house 0, 13 or 1.5": 168, "a missing list": 63, "a missing row": 175, "a sign moved by one": 16})
        c.eq("%s: false for each fault" % variant,
             [(cls, label) for cls, label, *f in faults if S.bav_offsets_hold(*f) is not False], [])
    rows, table, signs = _hold_inputs(CHART6, "bphs")
    for cn in ("Su", "La"):
        for bad in (12, -1, 1.5, float("nan"), True):
            try:
                S.bav_offsets_hold(rows, table, dict(signs, **{cn: bad}))
                c.eq("%s = %r raises" % (cn, bad), False, True)
            except ValueError as e:
                c.eq("%s = %r raises" % (cn, bad), str(e), "refSign must be a sign index 0..11 (%s: %r)" % (cn, bad))
    c.done()


def test_av4_citation():
    """AV §5, §10.4 AV4-SRC: the string, letter for letter, with U+2013 in 16–19."""
    c = Checker("AV §5 AV4")
    m = re.search(r"kakshyaSource = '([^']+)'", SPEC)
    c.eq("AV §5 string", S.KAKSHYA_SOURCE, m.group(1))
    c.eq("en dash", "–" in S.KAKSHYA_SOURCE and "16–19" in S.KAKSHYA_SOURCE, True)
    in_spec(c, "Q9 | `kakshyaSource` is `%s`" % S.KAKSHYA_SOURCE)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# The `av-trace-ext` section (AV §9)
# ---------------------------------------------------------------------------------------------------------------------


def _case(jd=2451545.0, **extra):
    c = {"id": "J2000-Ujjain", "jd_ut": jd, "lat": 23.1765, "lon": 75.7885, "alt": 0.0, "tz_offset_hours": 5.5,
         "delta_t": swe.deltat(jd)}
    c.update(extra)
    return c


def _externals():
    return {k: dump._resolve(k) for k in dump.EXTERNAL}


def _section(case):
    """av_trace_ext(case) as dump.py runs it: ΔT fixed to the case's, inside the case's calc scope."""
    swe.set_delta_t_userdef(case["delta_t"])
    try:
        with dump_settings.case_scope(case):
            return S.av_trace_ext(case)
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)


def _check_shape(c, label, sec, variant="bphs"):
    c.eq("%s keys" % label, list(sec), SECTION_KEYS)
    c.eq("%s next_bindu bodies" % label, list(sec["next_bindu"]), SEVEN)
    for p, nb in sec["next_bindu"].items():
        c.eq("%s %s keys" % (label, p), list(nb), ["search_end_jd", "next"])
        c.eq("%s %s search_end_jd float" % (label, p), type(nb["search_end_jd"]), float)
        n = nb["next"]
        if n is not None:
            c.eq("%s %s next keys" % (label, p), list(n), NEXT_KEYS)
            c.eq("%s %s next types" % (label, p), [type(n[k]) for k in NEXT_KEYS], [float, int, int, str, str])
            c.eq("%s %s lord, motion" % (label, p), (n["lord"] == ORDER[n["slot"]], n["motion"] in
                                                     ("direct", "retrograde")), (True, True))
    c.eq("%s trace targets" % label, list(sec["trace"]), SEVEN)
    for t, rows in sec["trace"].items():
        c.eq("%s %s 12 rows of 8" % (label, t), [len(r) for r in rows], [8] * 12)
        c.eq("%s %s signs" % (label, t), [r[0] for r in rows], list(range(12)))
        c.eq("%s %s column types" % (label, t), {tuple(type(x).__name__ for x in r[:7]) for r in rows},
             {("int", "str", "int", "int", "str", "int", "int")})
        for r in rows:
            if r[7] is not None:
                c.eq("%s %s nodes column" % (label, t), [type(x).__name__ for x in r[7]], ["list", "str", "int"])
    c.eq("%s bav_offsets" % label, sec["bav_offsets"], S.bav_offsets(variant))
    c.eq("%s bav_offsets_hold: a bool, true" % label, (type(sec["bav_offsets_hold"]), sec["bav_offsets_hold"]),
         (bool, True))
    c.eq("%s kakshya_source" % label, sec["kakshya_source"], S.KAKSHYA_SOURCE)


def test_av_trace_ext_section():
    """AV §9: the section's key order (the code block's, AV §9 "Order") and types; its next_bindu entries are
    next_kakshya_bindu's on the chart's own prastāra from the chart's jd_ut; its trace rows are shodhana_trace's; its
    flag is AV §4.1's rule on the chart's own rows, offsets and signs; dump.py computes it (present, the key after
    karaka-stability-ext) and the entry is JSON; two runs are equal."""
    c = Checker("AV §9 av-trace-ext")
    block = re.search(r'^```\n"av-trace-ext": \{\n(.*?)^\}\n```', SPEC, re.S | re.M)
    c.eq("AV §9's keys, in order", re.findall(r'^  "([a-z_]+)":', block.group(1), re.M), SECTION_KEYS)
    case = _case()
    sec = _section(case)
    _check_shape(c, "J2000", sec)
    swe.set_delta_t_userdef(case["delta_t"])
    try:
        signs = S.av_natal_signs(case, GEO)
        for p in SEVEN:
            r = S.next_kakshya_bindu(p, S.prastara(p, signs), case["jd_ut"], GEO)
            n = r["next"]
            c.eq("%s next_bindu" % p, sec["next_bindu"][p],
                 {"search_end_jd": r["searchEnd"],
                  "next": None if n is None else {"t_jd": n["jdUt"], "sign": n["sign"], "slot": n["slot"],
                                                  "lord": n["lord"], "motion": n["motion"]}})
        tr = S.shodhana_trace(signs)
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
    c.eq("trace rows", sec["trace"], {t: [S._trace_row(r) for r in recs] for t, recs in tr.items()})
    c.eq("bav_offsets_hold: AV §4.1's rule on the chart's rows, offsets and signs", sec["bav_offsets_hold"],
         S.bav_offsets_hold({t: S.prastara(t, signs) for t in SEVEN}, S.bav_offsets("bphs")["table"], signs))
    out = dump.dump_case(case, _externals(), dump.core_variants())
    c.eq("dump.py computes it", out.get("av-trace-ext"), sec)
    keys = list(out)
    c.eq("after karaka-stability-ext", keys.index("av-trace-ext") == len(keys) - 1
         or keys[keys.index("av-trace-ext") - 1] == "karaka-stability-ext", True)
    c.eq("JSON", json.loads(json.dumps(sec, allow_nan=False)), sec)
    c.eq("deterministic", _section(case), sec)
    # the case is AV-V2's instant (AV §10.2 AV2-NODES: 2000-01-01 12:00 UT, Ujjain), Ketu alone in Cp: only Ve's Cp
    # and Aq rows carry the nodes column
    c.eq("AV-V2 signs", signs, TS._av_vector("AV-V2")[0])
    c.eq("AV-V2 nodes column", [(t, r[0], r[7]) for t in SEVEN for r in sec["trace"][t] if r[7] is not None],
         [("Ve", 9, [["Ke"], "emptyGreaterMadeEqual", 2]), ("Ve", 10, [["Ke"], "occupiedKept", 2])])
    c.done()


def test_av_trace_ext_flag_reads_its_fields(monkeypatch):
    """AV §4.1, §9: the section's flag is computed from the fields av_trace_ext itself builds, never a constant. With
    Su ← Su's first house dropped from the offsets bav_offsets returns, or with the first bindu of the Sun's own row
    in the Sun's prastāra moved to its first empty cell (the BAV totals that bav_from_signs asserts are kept), the
    section's flag is false; the keys are still AV §9's, in order."""
    c = Checker("AV §4.1 the section's flag reads its fields")
    case = _case()
    offsets, prastara = S.bav_offsets, S.prastara

    def dropped(variant="bphs"):
        off = offsets(variant)
        off["table"]["Su"]["Su"] = off["table"]["Su"]["Su"][1:]
        return off

    def moved(target, signs, variant="bphs"):
        rows = prastara(target, signs, variant)
        if target == "Su":
            one, zero = rows[0].index(1), rows[0].index(0)
            rows[0][one], rows[0][zero] = 0, 1
        return rows

    for name, attr, fake in (("a house dropped", "bav_offsets", dropped), ("a bindu moved", "prastara", moved)):
        with monkeypatch.context() as m:
            m.setattr(S, attr, fake)
            sec = _section(case)
        c.eq("%s: keys" % name, list(sec), SECTION_KEYS)
        c.eq("%s: bav_offsets_hold" % name, sec["bav_offsets_hold"], False)
    c.eq("restored: bav_offsets_hold", _section(case)["bav_offsets_hold"], True)
    c.done()


def test_av_trace_ext_variants():
    """AV §9 variant sweep: VARIANTS["av-trace-ext"] declares exactly the leaves of oracle/variants/avTrace.json; each
    patch computes the section and is read (the offsets, the trace or the instants move as its rule says); a leaf
    outside the list nulls it."""
    c = Checker("AV §9 variants")
    c.eq("sweep sections", SWEEP["sections"], ["av-trace-ext"])
    leaves = sorted({p for patch in SWEEP["patches"] for p in dump_settings.leaf_paths(patch)})
    c.eq("declared = swept leaves", sorted(S.VARIANTS["av-trace-ext"]), leaves)
    c.eq("eleven patches", len(SWEEP["patches"]), 11)
    c.eq("loads", variants.load_variant(os.path.join(_vec.ORACLE, "variants", "avTrace.json"))["sections"],
         ["av-trace-ext"])
    externals = _externals()
    plain = _section(_case())
    for patch in SWEEP["patches"]:
        case = _case(dump_settings={"calc": patch})
        out = dump.dump_case(case, externals, dump.core_variants())
        sec = out["av-trace-ext"]
        label = json.dumps(patch)
        c.eq("%s computed" % label, isinstance(sec, dict), True)
        if not isinstance(sec, dict):
            continue
        leaf = dump_settings.leaf_paths(patch)[0]
        with dump_settings.case_scope(case):
            value = dump_settings.value(leaf, None)
        _check_shape(c, label, sec, value if leaf.endswith("bavVariant") else "bphs")
        if leaf.endswith("bavVariant"):
            c.eq("%s offsets move" % label, sec["bav_offsets"] != plain["bav_offsets"], True)
        elif leaf.endswith("topocentric"):
            c.eq("%s Moon's instant moves" % label, sec["next_bindu"]["Mo"] != plain["next_bindu"]["Mo"], True)
        elif leaf.endswith("occupants") and value in ("planetsLagna", "planetsOnly"):
            c.eq("%s no nodes column" % label, [r for t in SEVEN for r in sec["trace"][t] if r[7] is not None], [])
        elif leaf == "core.ayanamsa.mode":
            # every λ is 1.446° greater under RAMAN than under LAHIRI (AV §9). At this case no natal sign moves, so
            # the trace is the same, and each graha, moving direct, reaches the same next slot earlier.
            c.eq("%s trace unchanged" % label, sec["trace"] == plain["trace"], True)
            earlier = []
            for p in SEVEN:
                n, n0 = sec["next_bindu"][p]["next"], plain["next_bindu"][p]["next"]
                earlier.append(n is not None and n0 is not None and (n["sign"], n["slot"]) == (n0["sign"], n0["slot"])
                               and n["t_jd"] < n0["t_jd"])
            c.eq("%s each next entry: the same slot, earlier" % label, earlier, [True] * len(SEVEN))
        c.eq("%s next_bindu unchanged by the śodhana rules" % label,
             sec["next_bindu"] == plain["next_bindu"] or leaf.endswith(("bavVariant", "topocentric", "ayanamsa.mode")),
             True)
    bad = _case(dump_settings={"calc": {"strength": {"ashtakavarga": {"rasiMultiplier": {"virgo": 6}}}}})
    c.eq("undeclared leaf nulls the section", dump.dump_case(bad, externals, dump.core_variants())["av-trace-ext"],
         None)
    c.done()


# AV §9 cross-check at a grazing station (AV §2.4.1): charts at the AV1-VE-TOPO-GRAZE observer, topocentric, whose
# chart instant lies before the first wobble entry of the Venus station of 1993-03-11, with the Lagna in Sc or Cp, so
# that the Lagna gives Venus a bindu in Pi (Ve←As houses 1-5, 8, 9, 11). Venus stands in Pi slot 6, and its first
# crossing is into Pi slot 7 (As), so its next bindu entry is the first wobble entry. A search without the sub-grid
# answers the second wobble entry instead (these three starts).
GRAZE_CASES = [("AV1-GRAZE-t0+4h", GRAZE_STATION - 10.0 + 4.0 / 24.0), ("AV1-GRAZE-t0+3.3d", GRAZE_STATION - 6.7),
               ("AV1-GRAZE-t0+8.3d", GRAZE_STATION - 1.7)]
TOPO_PATCH = {"core": {"positions": {"topocentric": True}}}


def test_av_trace_ext_graze_cross_check():
    """AV §9 through both engines at a grazing station: the GRAZE_CASES under core.positions.topocentric, the oracle in
    process as oracle/dump.py runs the section, the TypeScript engine through scripts/dump-ts.mjs (node on PATH or
    JYOTISH_NODE, as oracle/gen_cases.py), compared on "av-trace-ext" with compare.py's tolerances (`_jd` keys 1e-5 d).
    Each case's Venus entry is the first wobble entry of AV1-VE-TOPO-GRAZE (5 s), so the comparison covers the
    sub-grid of AV §2.4.1; the other six bodies are compared under topocentric positions too."""
    c = Checker("AV §9 av-trace-ext at a grazing station (TypeScript vs oracle)")
    cases = [_case(jd, id=cid, lat=GRAZE_PLACE["lat"], lon=GRAZE_PLACE["lon"], alt=GRAZE_PLACE["alt"],
                   tz_offset_hours=10.5, dump_settings={"calc": TOPO_PATCH}) for cid, jd in GRAZE_CASES]
    py = []
    for case in cases:
        sec = _section(case)
        py.append({"id": case["id"], "av-trace-ext": sec})
        swe.set_delta_t_userdef(case["delta_t"])
        try:
            signs = S.av_natal_signs(case, TOPO)
        finally:
            swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
        c.eq("%s Lagna in Sc or Cp, Venus in Pi" % case["id"], (signs["La"] in (7, 9), signs["Ve"]), (True, 11))
        c.eq("%s Venus's bindu from As in Pi" % case["id"], bindu(S.prastara("Ve", signs), "As", 11), 1)
        c.eq("%s Venus in Pi slot 6 at the chart instant" % case["id"],
             divmod(kc(lon_at("Ve", case["jd_ut"], TOPO, GRAZE_PLACE)["lon"]), 8), (11, 6))
        n = sec["next_bindu"]["Ve"]["next"]
        c.eq("%s Venus: Pi slot 7, direct" % case["id"], None if n is None else (n["sign"], n["slot"], n["motion"]),
             (11, 7, "direct"))
        c.close("%s Venus: the first wobble entry (s)" % case["id"],
                ((n["t_jd"] if n else float("inf")) - GRAZE_ENTRY) * 86400.0, 0.0, 5.0)
    node = os.environ.get("JYOTISH_NODE") or shutil.which("node")
    c.eq("node found (JYOTISH_NODE or PATH)", node is not None, True)
    if node is None:
        c.done()
        return
    with tempfile.TemporaryDirectory() as tmp:
        cases_file, out = os.path.join(tmp, "cases.json"), os.path.join(tmp, "ts.json")
        with open(cases_file, "w", encoding="utf-8") as f:
            json.dump(cases, f)
        r = subprocess.run([node, os.path.join(_vec.ROOT, "scripts", "dump-ts.mjs"), cases_file, out, "--jobs", "1"],
                           cwd=_vec.ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        c.eq("scripts/dump-ts.mjs exit status", r.returncode, 0)
        if r.returncode != 0:
            sys.stdout.write(r.stdout[-3000:])
        ts_all = []
        if os.path.exists(out):
            with open(out, encoding="utf-8") as f:
                ts_all = json.load(f)
    ts = [{"id": d.get("id"), "av-trace-ext": d.get("av-trace-ext")} for d in ts_all]
    c.eq("TypeScript cases", [d["id"] for d in ts], [cs["id"] for cs in cases])
    c.eq("TypeScript computed the section for every case (no error, not null)",
         [d.get("id") for d in ts_all if "error" in d or d.get("av-trace-ext") is None], [])
    rep = compare.compare_dumps(py, ts)
    if rep.total:
        compare.print_report(rep, len(cases), "oracle", "TypeScript", 3)
    c.eq("av-trace-ext mismatches (compare.py tolerances)", rep.total, 0)
    c.eq("Venus's next entry compared in every case",
         [d["av-trace-ext"]["next_bindu"]["Ve"]["next"] is not None for d in ts if d["av-trace-ext"]],
         [True] * len(cases))
    c.done()
