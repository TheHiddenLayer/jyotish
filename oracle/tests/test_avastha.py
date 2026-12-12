"""Oracle tests for avastha.py: Dīptādi avasthās, docs/spec/jaimini-misc.md §11.3 (JM), package E7c.

Expected values come only from the spec text and from test/fixtures/external/E7c.json (external, text-clause and
published vectors, plus the spec's hand-worked charts), never from the TypeScript engine. Helper checks use the
COMPUTED tables of astro-core §7.2 (combustion) and §7.4 (graha yuddha).

Run: python -I -m pytest oracle/tests/test_avastha.py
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

import _vec
from _vec import Checker, SIGNS

import swisseph as swe

import astro
import avastha as av
import dignity as dg
import dump_settings as ds
import strength
import vargas

SPEC = _vec.read_spec("jaimini-misc.md")
AC = _vec.read_spec("astro-core.md")
with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E7c.json"), encoding="utf-8") as _f:
    FIX = json.load(_f)
VEC = {v["id"]: v for v in FIX["vectors"]}
HAND = {h["id"]: h for h in FIX["handWorked"]}
FIXED_NATURE = {"Su": "malefic", "Ma": "malefic", "Sa": "malefic", "Ju": "benefic", "Ve": "benefic",
                "Ra": "malefic", "Ke": "malefic"}
NAME = {"Sun": "Su", "Moon": "Mo", "Mars": "Ma", "Mercury": "Me", "Jupiter": "Ju", "Venus": "Ve", "Saturn": "Sa"}

astro.init()


def _jd(iso):
    """'2023-03-02T05:35:54Z' or '2024-04-04 05:04:42.6' (UT) -> JD UT."""
    m = re.fullmatch(r"(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d(?:\.\d+)?))?Z?", iso.strip())
    y, mo, d, h, mi, se = m.groups()
    return swe.julday(int(y), int(mo), int(d), int(h) + int(mi) / 60.0 + float(se or 0) / 3600.0)


def _states(planet, lon, rel, malco, combust, retro, defeated, nature, schemes=av.SCHEMES):
    """(bphs45, phaladeepika3) for one graha from given JM §11.3.2 inputs; (None, None) for the nodes (JM §11.3.6).
    Only the schemes named are evaluated (a vector gives only the inputs its schemes read); the others are None."""
    if planet in ("Ra", "Ke"):
        return None, None
    return (av.bphs45_state(planet, lon, rel, malco, combust) if "bphs45" in schemes else None,
            av.pd3_state(planet, lon, rel, retro, defeated, combust, nature) if "phaladeepika3" in schemes else None)


def _check_expected(c, label, got, exp):
    """Compare one scheme's state with an E7c.json 'expected.<scheme>' record."""
    if exp is None:
        c.eq(label + " null", got, None)
        return
    if got is None:
        c.eq(label, None, exp)
        return
    for k in ("key", "ruleId", "conditions", "B"):
        if k in exp:
            c.eq("%s %s" % (label, k), got[k], exp[k])
    if "conditionsInclude" in exp:
        c.eq(label + " conditionsInclude", [x for x in exp["conditionsInclude"] if x not in got["conditions"]], [])
    if "vargaLords" in exp:
        _b, lords = av.benefic_varga_weight(got["_lon"], got["_nature"])
        c.eq(label + " vargaLords", lords, exp["vargaLords"])


# ------------------------------------------------------------------ JM §11.3.4 / §11.3.5 tables


def _cells(heading):
    header, rows = _vec.md_table_after(SPEC, heading, header=True)
    return header, [[x.replace("`", "") for x in r] for r in rows]


def test_state_tables_match_spec():
    """The module's state tables are the spec's tables, cell for cell (grade, key, IAST, Devanagari, kind, ruleId)."""
    c = Checker("JM §11.3.4/§11.3.5 state tables")
    for heading, scheme in (("#### 11.3.4 Scheme `bphs45`", "bphs45"), ("#### 11.3.5 Scheme `phaladeepika3`",
                                                                         "phaladeepika3")):
        header, rows = _cells(heading)
        c.eq(scheme + " header", header[:4] + header[6:], ["Grade", "key", "IAST", "Devanagari", "Kind", "ruleId"])
        got = [(g, k, i, d, r, kind) for g, k, i, d, r, kind in av.TABLES[scheme]]
        exp = [(int(r[0]), r[1], r[2], r[3], r[7], r[6]) for r in rows]
        c.eq(scheme + " rows", got, exp)
        c.eq(scheme + " grades 1..n unique", [r[0] for r in got], list(range(1, len(got) + 1)))
    c.eq("bphs45 has nine states (BPHS 45.7 navadhā)", len(av.BPHS45), 9)
    c.eq("phaladeepika3 has eleven states (Q4)", len(av.PD3), 11)
    c.done()


_PORTION = re.compile(r"(Ar|Ta|Ge|Cn|Le|Vi|Li|Sc|Sg|Cp|Aq|Pi)\s+(?:whole|\[(\d+),\s*(\d+)\))")


def _parse_portions(cell):
    out = []
    for sg, lo, hi in _PORTION.findall(cell):
        out.append((SIGNS.index(sg), float(lo) if lo else 0.0, float(hi) if hi else 30.0))
    return out


def test_pd_portions_match_spec():
    """JM §11.3.5 portion table, PD 1.7 spans, and consistency with JM §2.1-§2.2 (signs)."""
    c = Checker("JM §11.3.5 portions")
    rows = _vec.md_table_after(SPEC, "Placement order: exaltation portion")
    code = {"Su": "Su", "Mo": "Mo", "Ma": "Ma", "Me": "Me", "Ju": "Ju", "Ve": "Ve", "Sa": "Sa"}
    for r in rows:
        p = code[r[0]]
        got = av.PD_PORTIONS[p]
        for col, kind in zip(r[1:], ("exalt", "mt", "own", "debil")):
            c.eq("%s %s" % (p, kind), got[kind], _parse_portions(col))
    # PD 1.7 'nakhoḍvinaśarair digbhūtakṛtyaṃśakaiḥ' = 20, 27, 12, 5, 10, 5, 20 (MT spans, Su..Sa)
    spans = dict(zip(av.SEVEN, (20, 27, 12, 5, 10, 5, 20)))
    for p in av.SEVEN:
        (_s, lo, hi), = av.PD_PORTIONS[p]["mt"]
        c.eq("%s PD 1.7 MT span" % p, hi - lo, spans[p])
        c.eq("%s exaltation sign = JM §2.1" % p, {x[0] for x in av.PD_PORTIONS[p]["exalt"]}, {dg.EXALT_SIGN[p]})
        c.eq("%s debilitation sign = JM §2.1" % p, {x[0] for x in av.PD_PORTIONS[p]["debil"]}, {dg.DEBIL_SIGN[p]})
        c.eq("%s MT sign = JM §2.2" % p, _s, dg.MT[p][0])
        own_signs = {x[0] for x in av.PD_PORTIONS[p]["own"]}
        c.eq("%s own-portion signs ⊆ own ∪ MT sign" % p, own_signs <= set(dg.OWN[p]) | {dg.MT[p][0]}, True)
    # every sign that carries a portion is covered exactly once on a 1/64° grid (incl. every boundary)
    for p in av.SEVEN:
        segs = [x for kind in ("exalt", "mt", "own", "debil") for x in av.PD_PORTIONS[p][kind]]
        for s in {x[0] for x in segs}:
            bad = [k / 64.0 for k in range(30 * 64) if sum(1 for sg, lo, hi in segs
                                                         if sg == s and lo <= k / 64.0 < hi) != 1]
            c.eq("%s %s covered once" % (p, SIGNS[s]), bad, [])
    c.done()


# ------------------------------------------------------------------ external vectors (E7c.json "vectors")


def _nature_for(inp):
    n = dict(FIXED_NATURE)
    n.update(inp.get("natures", {}))
    return n


def _recheck_inputs(c, vid, inp):
    """Where a vector gives the other bodies, recompute rel / malCo / combust from them (JM §11.3.2, AC §7.2)."""
    p, lon, others = inp["planet"], inp["lon"], inp.get("others", {})
    pos = dict(others)
    pos[p] = lon
    sp = av.sign_of(lon)
    lord = dg.LORD[sp]
    mode = inp.get("relationshipMode", "panchadha")
    if inp.get("rel") is not None and lord in pos:
        c.eq("%s rel recomputed" % vid, av.relation(p, sp, av.sign_of(pos[lord]), lord, mode), inp["rel"])
    nature = _nature_for(inp)
    if all(q in nature for q in pos if q != p and av.sign_of(pos[q]) == sp):
        c.eq("%s malCo recomputed" % vid, av.mal_co(p, pos, nature), inp["malCo"])
    if "Su" in pos and p != "Su":
        comb = abs(astro.signed_diff(lon, pos["Su"])) < av.combust_orb(p, inp.get("retro", False))
        c.eq("%s combust recomputed" % vid, comb, inp["combust"])


def _run_single(c, vid, inp, expected):
    nature = _nature_for(inp)
    got = _states(inp["planet"], inp["lon"], inp.get("rel"), inp.get("malCo", []), inp.get("combust", False),
                  inp.get("retro", False), inp.get("defeated", False), nature, tuple(expected))
    for scheme, g in zip(av.SCHEMES, got):
        if scheme in expected:
            if g is not None:
                g = dict(g, _lon=inp["lon"], _nature=nature)
            _check_expected(c, "%s %s" % (vid, scheme), g, expected[scheme])


def test_external_single_vectors():
    """Every single-graha vector and every 'cases' vector of E7c.json, both schemes."""
    c = Checker("E7c.json single-graha vectors")
    n = 0
    for v in FIX["vectors"]:
        if "cases" in v:
            for i, case in enumerate(v["cases"]):
                inp = dict(v.get("commonInput", {}))
                inp.update(case["input"])
                _run_single(c, "%s#%d" % (v["id"], i), inp, case["expected"])
                n += 1
        elif "planet" in v.get("input", {}):
            _run_single(c, v["id"], v["input"], v["expected"])
            if "others" in v["input"]:
                _recheck_inputs(c, v["id"], v["input"])
            n += 1
    c.eq("vector count (single + cases)", n, 37)
    c.done()


def test_external_chart_vectors():
    """B03 (Rāma, VR 1.18.9) and B18 (published practitioner reading): placements by sign."""
    c = Checker("E7c.json chart vectors")
    # B03: five exalted grahas and the Moon in its own sign; waxing Moon (Caitra śukla navamī) is benefic
    v = VEC["E7c-B03"]
    lons = v["input"]["lonUsedForTests"]
    for p, sg in v["input"]["chartBySign"].items():
        c.eq("B03 %s sign" % p, SIGNS[av.sign_of(lons[p])], sg)
    nature = dict(FIXED_NATURE, Mo="benefic")
    c.eq("B03 Moon waxing at the test longitudes", astro.norm(lons["Mo"] - lons["Su"]) < 180, True)
    for p in lons:
        c.eq("B03 %s malCo recomputed" % p, av.mal_co(p, lons, nature), v["input"]["malCo"][p])
        flags = {k: v["input"][k][p] for k in ("combust", "retro", "defeated")}
        sp = av.sign_of(lons[p])
        lord = dg.LORD[sp]
        rel = av.relation(p, sp, av.sign_of(lons[lord]), lord) if lord in lons else None
        b, pd = _states(p, lons[p], rel, v["input"]["malCo"][p], flags["combust"], flags["retro"],
                        flags["defeated"], nature)
        c.eq("B03 %s bphs45" % p, b["key"], v["expected"]["bphs45"][p])
        c.eq("B03 %s phaladeepika3" % p, pd["key"], v["expected"]["phaladeepika3"][p])
    # B18: naisargika relation mode; Moon Deena; Sun's list includes Dīpta; Rahu has no state
    v = VEC["E7c-B18"]
    lons = v["input"]["lonUsedForTests"]
    for p, sg in v["input"]["chartBySign"].items():
        c.eq("B18 %s sign" % p, SIGNS[av.sign_of(lons[p])], sg)
    mode = v["input"]["relationshipMode"]
    nature = dict(FIXED_NATURE)
    exp = v["expected"]["bphs45"]
    for p in ("Mo", "Su"):
        sp = av.sign_of(lons[p])
        lord = dg.LORD[sp]
        rel = av.relation(p, sp, av.sign_of(lons[lord]), lord, mode) if lord in lons else None
        if p in v["input"]["rel"]:
            c.eq("B18 %s rel" % p, rel, v["input"]["rel"][p])
        c.eq("B18 %s malCo recomputed" % p, av.mal_co(p, lons, nature), v["input"]["malCo"][p])
        b, _pd = _states(p, lons[p], rel, v["input"]["malCo"][p], v["input"]["combust"][p], v["input"]["retro"][p],
                         v["input"]["defeated"][p], nature, ("bphs45",))
        _check_expected(c, "B18 %s" % p, b, exp[p])
    c.eq("B18 Ra", _states("Ra", lons["Ra"], None, [], False, False, False, nature)[0], exp["Ra"])
    # the recorded disagreement: under the default panchadha mode the Moon is Śānta (Q9)
    sp, lord = av.sign_of(lons["Mo"]), "Ju"
    rel_p = av.relation("Mo", sp, av.sign_of(lons[lord]), lord, "panchadha")
    c.eq("B18 Moon under panchadha (Q9)", av.bphs45_state("Mo", lons["Mo"], rel_p, [], False)["key"], "shanta")
    c.done()


def test_external_vector_coverage():
    """Plan-final E7c: one worked example per state per scheme among the external vectors (not the hand-worked)."""
    c = Checker("E7c.json coverage")
    seen = {s: set() for s in av.SCHEMES}

    def note(exp):
        for s in av.SCHEMES:
            e = exp.get(s)
            if isinstance(e, dict) and "key" in e:
                seen[s].add(e["key"])
            elif isinstance(e, dict):
                for x in e.values():
                    if isinstance(x, str):
                        seen[s].add(x)
                    elif isinstance(x, dict) and "key" in x:
                        seen[s].add(x["key"])

    for v in FIX["vectors"]:
        for case in v.get("cases", []):
            note(case["expected"])
        if "expected" in v:
            note(v["expected"])
    for s in av.SCHEMES:
        c.eq(s + " states with no vector", sorted({r[1] for r in av.TABLES[s]} - seen[s]), [])
    c.done()


def test_external_real_sky_end_to_end():
    """P07–P10, B20–B23: positions recomputed with pyswisseph at the vector's instant, then every JM §11.3.2 input and
    both states derived by the oracle (positions, natures, combustion, war) and compared with the vector."""
    c = Checker("E7c.json real-sky vectors (end to end)")
    for vid in ("E7c-P07", "E7c-P08", "E7c-P09", "E7c-P10", "E7c-B20", "E7c-B21", "E7c-B22", "E7c-B23"):
        v = VEC[vid]
        inp = v["input"]
        jd = _jd(inp["instantUT"])
        b = astro.bodies(jd)
        lons = {p: b[p]["lon"] for p in av.NINE}
        c.close("%s %s lon" % (vid, inp["planet"]), lons[inp["planet"]], inp["lon"], 2e-6, angle=True)
        for q, lon in inp["others"].items():
            c.close("%s %s lon" % (vid, q), lons[q], lon, 2e-6, angle=True)
        for q, lat in inp.get("lat", {}).items():
            c.close("%s %s lat" % (vid, q), b[q]["lat"], lat, 1e-4)
        res = av.deeptadi(lons, {p: b[p]["lat"] for p in av.NINE}, {p: b[p]["retro"] for p in av.SEVEN})
        got_in = res["inputs"][inp["planet"]]
        for k in ("malCo", "combust", "retro", "defeated"):
            c.eq("%s input %s" % (vid, k), got_in[k], inp[k])
        if inp.get("rel") is not None:
            c.eq("%s input rel" % vid, got_in["rel"], inp["rel"])
        nature = av.natures(lons)
        for q, n in inp.get("natures", {}).items():
            c.eq("%s nature %s" % (vid, q), nature[q], n)
        for s in av.SCHEMES:
            if s in v["expected"]:
                g = dict(res[s][inp["planet"]], _lon=lons[inp["planet"]], _nature=nature)
                _check_expected(c, "%s %s" % (vid, s), g, v["expected"][s])
    c.done()


# ------------------------------------------------------------------ JM §11.3.10 hand-worked charts


def _hand_inputs(h):
    lons = dict(h["positions"])
    lats = {p: 0.0 for p in av.NINE}
    lats.update(h.get("latitudes", {}))
    retro = {p: p in h["flags"]["retro"] for p in av.SEVEN}
    return lons, lats, retro


def test_hand_worked_from_positions():
    """E7c-H1..H5 from the fixture's positions: derived flags equal the fixture's flags; states equal the table."""
    c = Checker("JM §11.3.10 hand-worked (positions)")
    for hid, h in HAND.items():
        c.eq(hid + " not external", h["external"], False)
        lons, lats, retro = _hand_inputs(h)
        res = av.deeptadi(lons, lats, retro)
        inputs = res["inputs"]
        c.eq(hid + " combust set", sorted(p for p in av.SEVEN if inputs[p]["combust"]), sorted(h["flags"]["combust"]))
        wars, _excl = av.yuddha(lons, lats, {p: inputs[p]["combust"] for p in av.SEVEN})
        c.eq(hid + " war pairs", sorted((w["a"], w["b"], w["winner"]) for w in wars),
             sorted((min(x["a"], x["b"], key=av.STAR.index), max(x["a"], x["b"], key=av.STAR.index), x["winner"])
                    for x in h["flags"]["warPairs"]))
        nature = av.natures(lons)
        for q, n in h["flags"].get("natures", {}).items():
            c.eq("%s nature %s" % (hid, q), nature[q], n)
        only = h.get("only", av.NINE)
        for s in av.SCHEMES:
            for p, key in h["expected"][s].items():
                if p in only:
                    got = res[s][p]
                    c.eq("%s %s %s" % (hid, s, p), None if got is None else got["key"], key)
        for p, bval in h["expected"].get("B", {}).items():
            c.eq("%s B %s" % (hid, p), res["phaladeepika3"][p]["B"], bval)
        for path, conds in h["expected"].get("conditions", {}).items():
            s, p = path.split(".")
            c.eq("%s conditions %s" % (hid, path), res[s][p]["conditions"], conds)
    c.done()


def test_hand_worked_end_to_end():
    """E7c-H1..H5 through avastha_ext at the instant (pyswisseph positions, the app SE build's magnitudes, every
    input derived)."""
    c = Checker("JM §11.3.10 hand-worked (dump)")
    for hid, h in HAND.items():
        jd = _jd(h["instantUT"])
        b = astro.bodies(jd)
        for p, lon in h["positions"].items():
            c.close("%s %s lon" % (hid, p), b[p]["lon"], lon, 2e-6, angle=True)
        for p, lat in h.get("latitudes", {}).items():
            c.close("%s %s lat" % (hid, p), b[p]["lat"], lat, 1e-4)
        c.eq("%s retro set" % hid, sorted(p for p in av.SEVEN if b[p]["retro"]), sorted(h["flags"]["retro"]))
        out = av.avastha_ext({"id": hid, "jd_ut": jd, "delta_t": swe.deltat(jd)})
        only = h.get("only", av.NINE)
        for s in av.SCHEMES:
            for p, key in h["expected"][s].items():
                if p in only:
                    got = out[s][p]
                    c.eq("%s %s %s" % (hid, s, p), None if got is None else got["key"], key)
        for p, bval in h["expected"].get("B", {}).items():
            c.eq("%s B %s" % (hid, p), out["phaladeepika3"][p]["B"], bval)
    c.done()


# ------------------------------------------------------------------ JM §11.3.3 resolution rule (exhaustive)


# 84 (graha, sign) pairs, 12 of them own signs (Su 1, Mo 1, five grahas x 2): relation/mode combinations
# 12 x (1 + 1) + 72 x (5 + 3) = 600; x 14 degrees x 2^4 flag sets (malCo, combust, retro, defeated) x 2 nature sets
N_COMBINATIONS = 600 * 14 * 16 * 2


def _rels(p, s, mode):
    lord = dg.LORD[s]
    if lord == p:
        return [None]
    return ["friend", "neutral", "enemy"] if mode == "naisargika" else list(av._BPHS_REL_GRADE)


def test_resolution_rule_exhaustive():
    """JM §11.3.3 over every graha, sign, portion boundary, relation and flag combination: one placement clause;
    the raising condition never lowers; lowering conditions never raise; combustion always decides; conditions are
    the held clauses sorted by grade; ruleId is the state's clause; B only in the neutral case, never 1.75."""
    c = Checker("JM §11.3.3 resolution rule")
    nature_sets = [dict(FIXED_NATURE, Mo=n, Me=n) for n in ("benefic", "malefic")]
    n = 0
    for p in av.SEVEN:
        degs = sorted({0.0, 2.999, 3.0, 4.999, 5.0, 9.999, 10.0, 11.999, 12.0, 14.999, 15.0, 19.999, 20.0, 29.999})
        for s in range(12):
            for d in degs:
                lon = 30.0 * s + d
                for mode in ("panchadha", "naisargika"):
                    for rel, malco, comb, retro, defeated, nat in itertools.product(
                            _rels(p, s, mode), ([], ["Sa"]), (False, True), (False, True), (False, True),
                            nature_sets):
                        n += 1
                        bp = av.bphs45_state(p, lon, rel, malco, comb)
                        pd = av.pd3_state(p, lon, rel, retro, defeated, comb, nat)
                        # placements
                        g0b = 1 if s == dg.EXALT_SIGN[p] else 2 if s in dg.OWN[p] else av._BPHS_REL_GRADE[rel]
                        g0p, bval = av.pd3_placement(p, lon, rel, nat)
                        exp_b = max([g0b] + ([7] if malco else []) + ([9] if comb else []))
                        exp_p = min(g0p, 6) if retro else g0p
                        exp_p = max(exp_p, 7) if defeated else exp_p
                        exp_p = 11 if comb else exp_p
                        if bp["grade"] != exp_b or pd["grade"] != exp_p:
                            c.eq("%s %s %.3f %s grades" % (p, SIGNS[s], d, (rel, malco, comb, retro, defeated)),
                                 (bp["grade"], pd["grade"]), (exp_b, exp_p))
                        for scheme, r in (("bphs45", bp), ("phaladeepika3", pd)):
                            row = av._BY_GRADE[scheme][r["grade"]]
                            if (r["key"], r["ruleId"]) != (row[1], row[4]) or r["ruleId"] not in r["conditions"]:
                                c.eq("%s %s state row" % (scheme, p), (r["key"], r["ruleId"]), (row[1], row[4]))
                            grade_of = {row[4]: row[0] for row in av.TABLES[scheme]}
                            grades = [grade_of[x] for x in r["conditions"]]
                            if grades != sorted(set(grades)):
                                c.eq("%s conditions sorted by grade" % scheme, r["conditions"], sorted(r["conditions"]))
                        if comb and (bp["key"], pd["key"]) != ("kopa", "vikala"):
                            c.eq("combust decides", (bp["key"], pd["key"]), ("kopa", "vikala"))
                        if retro and pd["grade"] > g0p and not (defeated or comb):
                            c.eq("Śakta never lowers", pd["grade"], g0p)
                        if (bval is not None) != (g0p in (5, 8)) or bval == 1.75:
                            c.eq("B only in the neutral case", (g0p, bval), "neutral")
                        # JM §11.3.1 restsOnVargaTest, by hand: the two verdicts (5, 8) resolve alike only when
                        # combust (11) or retrograde and defeated (7)
                        exp_flag = bval is not None and not comb and not (retro and defeated)
                        if pd["restsOnVargaTest"] != exp_flag:
                            c.eq("%s %s %.3f %s restsOnVargaTest" % (p, SIGNS[s], d, (rel, comb, retro, defeated)),
                                 pd["restsOnVargaTest"], exp_flag)
                        if mode == "naisargika" and bp["key"] in ("pramudita", "khala"):
                            c.eq("naisargika: grades 3 and 8 unreachable", bp["key"], None)
    c.eq("combinations checked", n, N_COMBINATIONS)
    c.done()


def test_scheme_specific_readings():
    """Readings stated in JM §11.3.4-§11.3.5 bullets: sign-level exaltation (BPHS), Moon/Mercury portions (PD),
    Venus Li 10° (PD own), debilitation in BPHS by relation (Q2), in the Sun's sign outside the orb at least Vikala
    (Khala in a great enemy's sign) and Kopa across a sign boundary without the Sun's Vikala, another malefic co-tenant
    still meeting the Vikala clause (Q3), Sun never Kopa, Nipīḍita only lowers, the nodes null."""
    c = Checker("JM §11.3.4-§11.3.6 readings")
    nat = dict(FIXED_NATURE, Mo="benefic", Me="benefic")
    c.eq("BPHS Mo Ta 15 dipta", av.bphs45_state("Mo", 45.0, "friend", [], False)["key"], "dipta")
    c.eq("BPHS Me Vi 25 dipta", av.bphs45_state("Me", 175.0, "friend", [], False)["key"], "dipta")
    c.eq("PD Ve Li 10 svastha", av.pd3_state("Ve", 190.0, None, False, False, False, nat)["key"], "svastha")
    c.eq("PD Me Vi 20 svastha [IMPL]", av.pd3_state("Me", 170.0, None, False, False, False, nat)["key"], "svastha")
    c.eq("BPHS Ma Cn adhimitra pramudita", av.bphs45_state("Ma", 105.0, "greatFriend", [], False)["key"], "pramudita")
    # JM §11.3.4 Kopa bullet (Q3). Saturn in Gemini (no exaltation, own or debilitation sign of Saturn) with the Sun,
    # outside the orb: the Sun meets the Vikala clause, so grade max(g0, 7): Vikala for every relation but the great
    # enemy's, which is Khala 8 (BPHS 45.9 order). Exalted (Libra) with the Sun: Vikala as well.
    for rel, want in (("greatFriend", "vikala"), ("friend", "vikala"), ("neutral", "vikala"), ("enemy", "vikala"),
                      ("greatEnemy", "khala")):
        got = av.bphs45_state("Sa", 70.0, rel, ["Su"], False)
        c.eq("BPHS Sa Ge %s with Su, not combust" % rel, got["key"], want)
        c.eq("BPHS Sa Ge %s with Su: Vikala clause held" % rel, "BPHS45.9/papa-samyuta" in got["conditions"], True)
    c.eq("BPHS Sa Li (exalted) with Su, not combust",
         av.bphs45_state("Sa", 190.0, None, ["Su"], False)["key"], "vikala")
    # combust across a sign boundary: Kopa 9 either way; the Vikala clause holds only through another malefic
    alone = av.bphs45_state("Ju", 358.5, None, [], True)
    with_ke = av.bphs45_state("Ma", 184.3, "friend", ["Ke"], True)
    c.eq("BPHS Ju Pi combust, alone", (alone["key"], alone["conditions"]),
         ("kopa", ["BPHS45.8/svarksha", "BPHS45.9/arka-samyuta"]))
    c.eq("BPHS Ma Li combust, with Ke", (with_ke["key"], with_ke["conditions"]),
         ("kopa", ["BPHS45.8/mitra", "BPHS45.9/papa-samyuta", "BPHS45.9/arka-samyuta"]))
    # a winner is unaffected: the only war input is 'defeated'
    c.eq("PD exalted defeated -> nipidita",
         av.pd3_state("Ju", 95.0, "neutral", False, True, False, nat)["key"], "nipidita")
    c.eq("PD enemy sign defeated stays suduhkhita",
         av.pd3_state("Ju", 45.0, "enemy", False, True, False, nat)["key"], "suduhkhita")
    c.eq("PD debilitated retro defeated -> nipidita",
         av.pd3_state("Sa", 15.0, "greatEnemy", True, True, False, nat)["key"], "nipidita")
    # chart level: the Sun is never combust (never Kopa), Su/Mo never retro or at war, nodes null
    rnd = random.Random(11)
    for _ in range(300):
        lons = {p: rnd.uniform(0, 360) for p in av.SEVEN}
        lons["Ra"] = rnd.uniform(0, 360)
        lons["Ke"] = astro.norm(lons["Ra"] + 180.0)
        lats = {p: rnd.uniform(-3, 3) for p in av.NINE}
        retro = {p: rnd.random() < 0.5 for p in av.SEVEN}
        res = av.deeptadi(lons, lats, retro)
        for sun_moon in ("Su", "Mo"):
            x = res["inputs"][sun_moon]
            if x["retro"] or x["defeated"]:
                c.eq(sun_moon + " never retro / defeated", (x["retro"], x["defeated"]), (False, False))
        if res["inputs"]["Su"]["combust"] or res["bphs45"]["Su"]["key"] == "kopa":
            c.eq("Sun never Kopa", res["bphs45"]["Su"]["key"], "not kopa")
        for nd in ("Ra", "Ke"):
            if res["bphs45"][nd] is not None or res["phaladeepika3"][nd] is not None:
                c.eq(nd + " null", (res["bphs45"][nd], res["phaladeepika3"][nd]), (None, None))
    # nodes count as malefic co-tenants even when a fixed-nature map would call them benefic (JM §11.3.2)
    c.eq("Ra/Ke always malefic in malCo",
         av.mal_co("Ju", {"Ju": 340.0, "Ra": 345.0, "Ke": 165.0}, dict(FIXED_NATURE, Ra="benefic")), ["Ra"])
    c.done()


def test_pd_varga_weight_float_form():
    """JM §11.3.5 B: varga signs by vargas.md §2 (partIndex), D30 by the §2.1 table, D2 Sun/Moon hora.
    Ambiguity recorded in the oracle report: the spec's parenthetical 'D9 sign = floor(λ*108/360) mod 12' differs from
    vargas.md §2's partIndex form at some float64 boundaries; the oracle follows vargas.md (the definition line and the
    'vargas' dump section). This test pins that choice at the JM §0.2 example λ = 93.33333333333333 (Cn 3°20′)."""
    c = Checker("JM §11.3.5 B varga forms")
    lam = 93.33333333333333
    c.eq("108-form navamsa (JM §10.1)", int(lam * 108 / 360) % 12, 4)
    c.eq("vargas.md partIndex D9", vargas.varga_sign(lam, "D9"), 3)
    _b, lords = av.benefic_varga_weight(lam, dict(FIXED_NATURE, Mo="benefic", Me="benefic"))
    c.eq("oracle D9 lord follows vargas.md", lords["D9"], "Mo")
    lam2 = 123.33333333333333  # Le d = 3.3333333333333286: partIndex 0 from Aries; the 108-form gives Taurus
    c.eq("108-form navamsa, Leo case", int(lam2 * 108 / 360) % 12, 1)
    _b, lords2 = av.benefic_varga_weight(lam2, dict(FIXED_NATURE, Mo="benefic", Me="benefic"))
    c.eq("oracle D9 lord follows vargas.md, Leo case", lords2["D9"], "Ma")
    # B is always an exact multiple of 1/2 and never 1.75
    rnd = random.Random(5)
    for _ in range(20000):
        lon = rnd.uniform(0, 360)
        nat = dict(FIXED_NATURE, Mo=rnd.choice(("benefic", "malefic")), Me=rnd.choice(("benefic", "malefic")))
        bv, _l = av.benefic_varga_weight(lon, nat)
        if bv * 2 != int(bv * 2) or bv == 1.75 or not 0 <= bv <= 3.5:
            c.eq("B multiple of 1/2 in [0, 3.5]", bv, "k/2")
    c.done()


# ------------------------------------------------------------------ inputs: natures, combustion, yuddha


def test_natures():
    """functional.md §1.2-§1.3 (= strength §B0.3) as read by JM §11.3.2; the default rule agrees with
    strength.natures."""
    c = Checker("natures (functional §1)")
    base = {"Su": 100.0, "Mo": 200.0, "Ma": 10.0, "Me": 250.0, "Ju": 40.0, "Ve": 70.0, "Sa": 130.0, "Ra": 160.0,
            "Ke": 340.0}
    c.eq("alone -> benefic", av.natures(base)["Me"], "benefic")
    c.eq("Moon e = 100 waxing", av.natures(base)["Mo"], "benefic")
    c.eq("Moon e = 180 waning", av.natures(dict(base, Mo=280.0))["Mo"], "malefic")
    one_each = dict(base, Ju=255.0, Sa=258.0)  # Me 250 with Ju 255 (b) and Sa 258 (m): tie, Ju nearest
    c.eq("tie nearest -> Ju benefic", av.natures(one_each)["Me"], "benefic")
    c.eq("tie rule malefic", av.natures(one_each, tie_rule="malefic")["Me"], "malefic")
    c.eq("anyMalefic", av.natures(one_each, mercury_rule="anyMalefic")["Me"], "malefic")
    equi = dict(base, Ju=255.0, Sa=245.0)  # both 5° away, opposite natures -> benefic
    c.eq("tie nearest equidistant -> benefic", av.natures(equi)["Me"], "benefic")
    with_node = dict(base, Ra=252.0, Ke=72.0, Ju=255.0)  # Me with Ra (m) and Ju (b)
    c.eq("nodes counted: tie, Ra nearest -> malefic", av.natures(with_node)["Me"], "malefic")
    c.eq("nodes not counted -> Ju only, benefic", av.natures(with_node, nodes_count=False)["Me"], "benefic")
    # functional.md §4 "Moon within rounding behind the Sun": Su 100, Mo 100 - 2**-46 (the next double below 100);
    # e = norm360(-2**-46) = 0 by astro-core §1.4 norm (functional §0), so the Moon is waxing and benefic. The bare
    # x - 360*floor(x/360) gives 360.0 there (malefic Moon), which functional §0 says does not conform.
    edge = dict(base, Mo=100.0 - 2.0 ** -46, Ju=105.0)
    c.eq("functional §4 edge: the Moon one ulp behind the Sun is benefic", av.natures(edge)["Mo"], "benefic")
    c.eq("functional §4 edge: the Moon is not a malefic co-tenant of Jupiter in Cancer (JM §11.3.2 malCo)",
         av.mal_co("Ju", edge, av.natures(edge)), ["Su"])
    c.eq("functional §4 edge agrees with strength.natures", strength.natures(edge)["Mo"] > 0, True)
    rnd = random.Random(3)
    diffs = 0
    for _ in range(3000):
        jd = rnd.uniform(2415020.5, 2488069.5)
        b = astro.bodies(jd)
        lons = {p: b[p]["lon"] for p in av.NINE}
        mine = av.natures(lons)
        theirs = strength.natures(lons)
        if any((mine[p] == "benefic") != (theirs[p] > 0) for p in av.SEVEN):
            diffs += 1
    c.eq("default natures == strength.natures on 3000 random SE charts", diffs, 0)
    c.done()


def test_combustion_ac72_vectors():
    """astro-core §7.2 COMPUTED vectors (pyswisseph): distance, R flag and combust; boundary rows at ±1 s."""
    c = Checker("AC §7.2 combustion vectors")
    rows = _vec.md_table_after(AC, "Test vectors (COMPUTED, `motion.py`, `comb.py`")
    n = 0
    for ut, name, dist, r, verdict in rows:
        p = NAME[name]
        jd = _jd(ut)
        if "boundary" in dist:
            for dt, exp in ((-1.0, False), (1.0, True)):
                t = jd + dt / 86400.0
                b = astro.bodies(t)
                lons = {q: b[q]["lon"] for q in av.NINE}
                got = av.combustion(lons, {q: b[q]["retro"] for q in av.SEVEN})[p]
                c.eq("%s %s %+d s" % (ut, p, dt), got, exp)
                n += 1
            continue
        b = astro.bodies(jd)
        lons = {q: b[q]["lon"] for q in av.NINE}
        retro = {q: b[q]["retro"] for q in av.SEVEN}
        c.close("%s %s distance" % (ut, p), abs(astro.signed_diff(lons[p], lons["Su"])), float(dist), 1e-4)
        c.eq("%s %s R" % (ut, p), retro[p], r == "Y")
        c.eq("%s %s combust" % (ut, p), av.combustion(lons, retro)[p], verdict.startswith("yes"))
        n += 1
    c.eq("rows used", n, 18)
    # settings: Saturn 16 and retrograde orbs off
    lons = {q: 0.0 for q in av.NINE}
    lons.update(Su=100.0, Sa=115.5, Me=113.0)
    c.eq("Sa 15.5 with orb 15", av.combustion(lons, {})["Sa"], False)
    c.eq("Sa 15.5 with orb 16", av.combustion(lons, {}, av.settings({"core.combustion.saturnOrb": 16}))["Sa"], True)
    c.eq("Me R 13 with R orbs", av.combustion(lons, {"Me": True})["Me"], False)
    c.eq("Me R 13 without R orbs",
         av.combustion(lons, {"Me": True}, av.settings({"core.combustion.useRetrogradeOrbs": False}))["Me"], True)
    c.eq("exactly at the orb is not combust", av.combustion(dict(lons, Me=114.0), {})["Me"], False)
    c.done()


_PAIR = re.compile(r"(Ma|Me|Ju|Ve|Sa) ([\d.]+) \(([−\-\d.]+)\) / (Ma|Me|Ju|Ve|Sa) ([\d.]+) \(([−\-\d.]+)\)")


def test_yuddha_ac74_vectors():
    """astro-core §7.4 COMPUTED table (both victor rules) and the §7.4.3-§7.4.4 rules on synthetic pairs."""
    c = Checker("AC §7.4 graha yuddha")
    rows = _vec.md_table_after(AC, "Test vectors (COMPUTED `yud.py`")
    by_ut = {}
    for ut, pair, _sep, war, v_n, v_l in rows:
        by_ut.setdefault(ut, []).append((pair, war, v_n, v_l))
    for ut, items in by_ut.items():
        b = astro.bodies(_jd(ut))
        lons = {p: b[p]["lon"] for p in av.NINE}
        lats = {p: b[p]["lat"] for p in av.NINE}
        comb = av.combustion(lons, {p: b[p]["retro"] for p in av.SEVEN})
        exp_n, exp_l = set(), set()
        for pair, war, v_n, v_l in items:
            m = _PAIR.search(pair)
            if not m:
                c.eq(ut + " no pair", war.startswith("no") or pair == "—", True)
                continue
            a, la, ba, q, lq, bq = m.groups()
            c.close("%s %s lon" % (ut, a), lons[a], float(la), 1e-4, angle=True)
            c.close("%s %s lat" % (ut, a), lats[a], float(ba.replace("−", "-")), 1e-4)
            c.close("%s %s lon" % (ut, q), lons[q], float(lq), 1e-4, angle=True)
            pr = tuple(sorted((a, q), key=av.STAR.index))
            exp_n.add(pr + (NAME[v_n],))
            exp_l.add(pr + (NAME[v_l],))
        for rule, exp in (("northernLatitude", exp_n), ("lesserLongitude", exp_l)):
            wars, _x = av.yuddha(lons, lats, comb, None, av.settings({"core.grahaYuddha.victorRule": rule}))
            c.eq("%s %s wars" % (ut, rule), {(w["a"], w["b"], w["winner"]) for w in wars}, exp)
    # synthetic: AC §7.4.4 worked statements
    lons = {p: 0.0 for p in av.NINE}
    lats = {p: 0.0 for p in av.NINE}
    lons.update(Ma=359.8, Sa=0.3, Ju=120.0, Me=200.0, Ve=250.0)
    lats.update(Ma=-1.1, Sa=-0.6)
    nocomb = {p: False for p in av.SEVEN}
    s = av.settings({"core.grahaYuddha.victorRule": "lesserLongitude"})
    c.eq("L: 359.8 vs 0.3 -> Ma (d = -0.5)", av.yuddha(lons, lats, nocomb, None, s)[0][0]["winner"], "Ma")
    s = av.settings({"core.grahaYuddha.victorRule": "higherLongitude"})
    c.eq("H mirror -> Sa", av.yuddha(lons, lats, nocomb, None, s)[0][0]["winner"], "Sa")
    c.eq("N: -0.6 north of -1.1 -> Sa", av.yuddha(lons, lats, nocomb)[0][0]["winner"], "Sa")
    tie = dict(lats, Ma=-0.6)
    wars, excl = av.yuddha(lons, tie, nocomb)
    c.eq("N tie, no magnitudes -> samagama", (wars, [(e["a"], e["b"], e["reason"]) for e in excl]),
         ([], [("Ma", "Sa", "samagama")]))
    mags = {"Ma": 1.2, "Sa": 0.4}
    c.eq("N tie -> B decides (brighter Sa)", av.yuddha(lons, tie, nocomb, mags.get)[0][0]["rule"], "brightness")
    s = av.settings({"core.grahaYuddha.victorRule": "brightness"})
    c.eq("brightness chain B first", av.yuddha(lons, lats, nocomb, {"Ma": 0.1, "Sa": 0.4}.get, s)[0][0]["winner"],
         "Ma")
    c.eq("brightness without magnitudes -> N", av.yuddha(lons, lats, nocomb, None, s)[0][0]["rule"],
         "northernLatitude")
    vlons = dict(lons, Ve=0.2)
    vlats = dict(lats, Ve=-3.0)
    s = av.settings({"core.grahaYuddha.venusAlwaysWins": True})
    c.eq("venusAlwaysWins", sorted((w["a"], w["b"], w["winner"], w["rule"])
                                   for w in av.yuddha(vlons, vlats, nocomb, None, s)[0]),
         [("Ma", "Sa", "Sa", "northernLatitude"), ("Ma", "Ve", "Ve", "venusAlwaysWins"),
          ("Ve", "Sa", "Ve", "venusAlwaysWins")])
    s = av.settings({"core.grahaYuddha.excludeCombust": True})
    wars, excl = av.yuddha(lons, lats, dict(nocomb, Sa=True), None, s)
    sep = abs(astro.signed_diff(lons["Ma"], lons["Sa"]))  # 0.5
    c.eq("excludeCombust", (wars, excl), ([], [{"a": "Ma", "b": "Sa", "separationDeg": sep, "reason": "combust",
                                                "combustA": False, "combustB": True}]))
    c.eq("separation exactly 1.0 is not a war", av.yuddha(dict(lons, Ma=10.0, Sa=11.0), lats, nocomb)[0], [])
    s = av.settings({"core.grahaYuddha.maxSeparationDeg": 0})
    c.eq("maxSeparationDeg 0 disables", av.yuddha(lons, lats, nocomb, None, s), ([], []))
    c.done()


def test_yuddha_is_e7a_single_definition():
    """JM §11.3.2 defeated reads AC §7.4 through E7a's dignity.graha_yuddha; combustion here equals dignity.combustion
    on every leaf both implement; magnitudes are read only for qualifying pairs (lazy)."""
    c = Checker("AC §7.4 via E7a (dignity.py)")
    rnd = random.Random(77)
    rules = ("northernLatitude", "lesserLongitude", "higherLongitude", "brightness")
    n_wars = n_excl = 0
    for i in range(400):
        jd = rnd.uniform(2415020.5, 2488069.5)
        b = astro.bodies(jd)
        lons = {p: b[p]["lon"] for p in av.NINE}
        lats = {p: b[p]["lat"] for p in av.NINE}
        retro = {p: b[p]["retro"] for p in av.NINE}
        over = {"core.grahaYuddha.maxSeparationDeg": 10.0, "core.grahaYuddha.victorRule": rules[i % 4],
                "core.grahaYuddha.excludeCombust": i % 8 >= 4, "core.combustion.useRetrogradeOrbs": i % 3 != 0,
                "core.combustion.saturnOrb": 15 if i % 2 else 16}
        s = av.settings(over)
        rflag = {p: (bool(retro[p]) if p in av.STAR else False) for p in av.SEVEN}
        mine = av.combustion(lons, rflag, s)
        e7a = dg.combustion(lons, retro, {k: v for k, v in over.items() if k in dg.GRAHA_DEFAULTS})
        c.eq("combustion at %.5f" % jd, {p: mine[p] for p in av.SEVEN}, {p: e7a[p]["combust"] for p in av.SEVEN})
        mags = {p: dg.magnitude(jd, p) for p in av.STAR}
        asked = []
        got = av.yuddha(lons, lats, mine, lambda p: asked.append(p) or mags[p], s)
        body = {p: {"lon": lons[p], "lat": lats[p], "mag": mags[p], "combust": mine[p]} for p in av.STAR}
        want = dg.graha_yuddha(body, {k: v for k, v in over.items() if k in dg.GRAHA_DEFAULTS})
        c.eq("yuddha at %.5f" % jd, got, want)
        paired = {q for w in want[0] + want[1] for q in (w["a"], w["b"])}
        c.eq("magnitudes read only for qualifying pairs at %.5f" % jd, sorted(set(asked)), sorted(paired))
        res = av.deeptadi(lons, lats, retro, lambda p: mags[p], s)
        losers = {w["loser"] for w in want[0]}
        c.eq("defeated = loser set at %.5f" % jd, {p: res["inputs"][p]["defeated"] for p in av.SEVEN},
             {p: p in losers for p in av.SEVEN})
        n_wars += len(want[0])
        n_excl += len(want[1])
    c.eq("sample has wars and exclusions", (n_wars > 0, n_excl > 0), (True, True))
    c.done()


def test_h2_by_victor_rule():
    """E7c-H2 byVictorRule / excludeCombust records (hand-applied AC §7.4.4 chains): the wars and the PD states."""
    c = Checker("E7c-H2 by victor rule")
    h = HAND["E7c-H2"]
    jd = _jd(h["instantUT"])
    b = astro.bodies(jd)
    lons = {p: b[p]["lon"] for p in av.NINE}
    lats = {p: b[p]["lat"] for p in av.NINE}
    retro = {p: b[p]["retro"] for p in av.SEVEN}
    for p, m in h["magnitudes"].items():
        c.close("H2 magnitude %s" % p, dg.magnitude(jd, p), m, 1e-4)
    # lesser/higherLongitude hang on this order: > 0.01 deg is > 14 min of the pair's relative motion (0.997 deg/day),
    # so no ΔT model change flips it (H2 is 36 min before the 05:35:54 UT conjunction)
    c.eq("H2 Ju ahead of Ve by > 0.01 deg", astro.signed_diff(lons["Ju"], lons["Ve"]) > 0.01, True)
    c.close("H2 Ju - Ve", astro.signed_diff(lons["Ju"], lons["Ve"]),
            astro.signed_diff(h["positions"]["Ju"], h["positions"]["Ve"]), 2e-6)
    base = av.deeptadi(lons, lats, retro, lambda p: dg.magnitude(jd, p))
    for rule, want in h["byVictorRule"].items():
        if rule.startswith("$"):
            continue
        s = av.settings({"core.grahaYuddha.victorRule": rule})
        res = av.deeptadi(lons, lats, retro, lambda p: dg.magnitude(jd, p), s)
        _i, _n, wars = av.chart_inputs(lons, lats, retro, lambda p: dg.magnitude(jd, p), s)
        c.eq("%s wars" % rule, [[w["a"], w["b"], w["winner"]] for w in wars], want["wars"])
        c.eq("%s rule of every war" % rule, {w["rule"] for w in wars}, {rule})
        for p, key in want["phaladeepika3"].items():
            c.eq("%s PD %s" % (rule, p), res["phaladeepika3"][p]["key"], key)
        c.eq("%s bphs45 unchanged" % rule, res["bphs45"], base["bphs45"])
    s = av.settings({"core.grahaYuddha.excludeCombust": True})
    comb = av.combustion(lons, {p: (retro[p] if p in av.STAR else False) for p in av.SEVEN}, s)
    wars, excl = av.yuddha(lons, lats, comb, lambda p: dg.magnitude(jd, p), s)
    c.eq("excludeCombust wars", [[w["a"], w["b"], w["winner"]] for w in wars], h["excludeCombust"]["wars"])
    c.eq("excludeCombust exclusions", [[e["a"], e["b"], e["reason"]] for e in excl], h["excludeCombust"]["excluded"])
    c.done()


def test_h4_by_mercury_rule():
    """E7c-H4 byMercuryRule records (JM §11.3.9 Q10, DISPUTED): Mercury's nature feeds bphs45 Vikala through malCo;
    BPHS 3.11 'krūraḥ krūrayuto budhaḥ' = mercuryRule anyMalefic. Only the Sun's bphs45 state may change."""
    c = Checker("E7c-H4 by Mercury rule")
    h = HAND["E7c-H4"]
    jd = _jd(h["instantUT"])
    b = astro.bodies(jd)
    lons = {p: b[p]["lon"] for p in av.NINE}
    lats = {p: b[p]["lat"] for p in av.NINE}
    retro = {p: b[p]["retro"] for p in av.SEVEN}
    base = av.deeptadi(lons, lats, retro)
    cases = h["byMercuryRule"]["cases"]
    c.eq("first record is the profile default", {"strength.common." + k: v for k, v in cases[0]["common"].items()},
         {k: av.DEFAULTS[k] for k in ("strength.common.mercuryRule", "strength.common.mercuryTieRule",
                                      "strength.common.nodesCountForMercury")})
    for k in cases:
        label = json.dumps(k["common"], sort_keys=True)
        s = av.settings({"strength.common." + key: v for key, v in k["common"].items()})
        nat = av.natures(lons, s["strength.common.mercuryRule"], s["strength.common.mercuryTieRule"],
                         s["strength.common.nodesCountForMercury"])
        c.eq(label + " Mercury", nat["Me"], k["Me"])
        res = av.deeptadi(lons, lats, retro, None, s)
        c.eq(label + " malCo Su", res["inputs"]["Su"]["malCo"], k["Su"]["malCo"])
        c.eq(label + " bphs45 Su", res["bphs45"]["Su"]["key"], k["Su"]["bphs45"])
        c.eq(label + " bphs45 Su conditions", res["bphs45"]["Su"]["conditions"], k["Su"]["conditions"])
        c.eq(label + " other bphs45 states", {p: res["bphs45"][p] for p in av.SEVEN if p != "Su"},
             {p: base["bphs45"][p] for p in av.SEVEN if p != "Su"})
        c.eq(label + " phaladeepika3 unchanged", res["phaladeepika3"], base["phaladeepika3"])
    c.done()


def test_kopa_readings():
    """JM §11.3.9 Q3 (DISPUTED): E7c-B20 to B23 under both readings of 'kopī syād arkasaṃyutaḥ'. The default (combust)
    is checked end to end above; here the literal reading (Kopa = in the Sun's sign, no setting) is applied to the same
    inputs: the 'in the Sun's sign' flag from pyswisseph positions replaces the combust flag of the bphs45 clause. The
    §11.3.4 Kopa bullet is checked on the default states: in the Sun's sign outside the orb at least Vikala (Khala in a
    great enemy's sign); combust across a sign boundary, Kopa without the Sun in malCo, the Vikala clause holding only
    through another malefic co-tenant."""
    c = Checker("JM §11.3.9 Q3 Kopa readings")
    seen = []
    for v in FIX["vectors"]:
        if "byKopaReading" not in v:
            continue
        inp, lit = v["input"], v["byKopaReading"]["literal"]
        b = astro.bodies(_jd(inp["instantUT"]))
        lons = {q: b[q]["lon"] for q in av.NINE}
        p = inp["planet"]
        same = av.sign_of(lons[p]) == av.sign_of(lons["Su"])
        c.eq("%s in the Sun's sign" % v["id"], same, lit["sameSignAsSun"])
        res = av.deeptadi(lons, {q: b[q]["lat"] for q in av.NINE}, {q: b[q]["retro"] for q in av.SEVEN})
        x = res["inputs"][p]
        got = av.bphs45_state(p, lons[p], x["rel"], x["malCo"], same)
        for k in ("key", "ruleId", "conditions"):
            c.eq("%s literal %s" % (v["id"], k), got[k], lit["bphs45"][k])
        c.eq("%s readings differ" % v["id"], got["key"] != res["bphs45"][p]["key"], True)
        default = res["bphs45"][p]
        vikala_clause = "BPHS45.9/papa-samyuta" in default["conditions"]
        if same:
            c.eq("%s Sun in malCo" % v["id"], "Su" in x["malCo"], True)
            c.eq("%s Vikala clause held" % v["id"], vikala_clause, True)
            c.eq("%s at least Vikala, Khala in a great enemy's sign" % v["id"], default["key"],
                 "khala" if x["rel"] == "greatEnemy" else "vikala")
        else:
            c.eq("%s Sun not in malCo" % v["id"], "Su" in x["malCo"], False)
            c.eq("%s Kopa" % v["id"], default["key"], "kopa")
            c.eq("%s Vikala clause iff another malefic" % v["id"], vikala_clause, bool(x["malCo"]))
        seen.append((x["combust"], same, default["key"], bool(x["malCo"])))
    # both kinds the Q3 probe counts, twice each: in the Sun's sign outside the orb (Vikala B21, Khala B22), and combust
    # outside the Sun's sign (alone B20, with Ketu B23)
    c.eq("both kinds", sorted(seen), [(False, True, "khala", True), (False, True, "vikala", True),
                                      (True, False, "kopa", False), (True, False, "kopa", True)])
    c.done()


def _sky_sep(jd, a, b):
    """Angular separation (degrees) from pyswisseph ecliptic coordinates of date."""
    fl = swe.FLG_SWIEPH
    xa, _ = swe.calc_ut(jd, a, fl)
    xb, _ = swe.calc_ut(jd, b, fl)
    l1, b1, l2, b2 = (math.radians(t) for t in (xa[0], xa[1], xb[0], xb[1]))
    return math.degrees(math.acos(min(1.0, math.sin(b1) * math.sin(b2)
                                      + math.cos(b1) * math.cos(b2) * math.cos(l1 - l2))))


def _kalamsha(jd, a, b, phi):
    """AC §7.2 kālāṃśa distances (|OA_a − OA_b|, |OD_a − OD_b|), OA = RA − asin(tan φ tan δ), OD = RA + asin(...)."""
    out = []
    for sgn in (-1.0, 1.0):
        v = []
        for body in (a, b):
            x, _ = swe.calc_ut(jd, body, swe.FLG_SWIEPH | swe.FLG_EQUATORIAL)
            v.append(x[0] + sgn * math.degrees(math.asin(math.tan(math.radians(phi)) * math.tan(math.radians(x[1])))))
        out.append(abs(astro.signed_diff(v[0], v[1])))
    return out


def test_combustion_measures_p08_p10():
    """E7c-P10's combustion holds under every AC §7.2 measure and on the sky; E7c-P08's Venus is combust by the orb
    measures but 8.415° from the Sun on the sky (its note). Raw pyswisseph, independent of astro.py's combustion."""
    c = Checker("E7c P08 / P10 combustion measures")
    v = VEC["E7c-P10"]
    jd = _jd(v["input"]["instantUT"])
    m = v["measures"]
    orb = av.combust_orb("Ju", False)
    c.eq("P10 Jupiter orb", orb, 11)
    b = astro.bodies(jd)
    c.close("P10 longitude distance", abs(astro.signed_diff(b["Ju"]["lon"], b["Su"]["lon"])), m["longitude"], 5.1e-5)
    sep = _sky_sep(jd, swe.JUPITER, swe.SUN)
    c.close("P10 angular separation", sep, m["angularSeparation"], 5.1e-5)
    c.eq("P10 inside the orb on the sky", sep < orb, True)
    for phi, pair in m["kalamsha"].items():
        got = _kalamsha(jd, swe.JUPITER, swe.SUN, float(phi))
        for k, (g, w) in enumerate(zip(got, pair)):
            c.close("P10 kalamsha %s %s" % (phi, ("OA", "OD")[k]), g, w, 5.1e-5)
        c.eq("P10 kalamsha %s inside the orb" % phi, max(got) < orb, True)
    v = VEC["E7c-P08"]
    jd = _jd(v["input"]["instantUT"])
    orb = av.combust_orb("Ve", True)
    c.eq("P08 Venus retrograde orb", orb, 8)
    sep = _sky_sep(jd, swe.VENUS, swe.SUN)
    c.close("P08 angular separation (note)", sep, 8.4151, 5.1e-5)
    c.eq("P08 outside the orb on the sky (visible)", sep > orb, True)
    oa, od = _kalamsha(jd, swe.VENUS, swe.SUN, 28.6139)
    c.close("P08 New Delhi ascension (note)", oa, 7.573, 5.1e-4)
    c.close("P08 New Delhi descension (note)", od, 0.965, 5.1e-4)
    c.eq("P08 combust in kalamsha at New Delhi either way", max(oa, od) < orb, True)
    oa51, _od51 = _kalamsha(jd, swe.VENUS, swe.SUN, 51.5)
    c.close("P08 51.5 N ascension (note)", oa51, 13.200, 5.1e-4)
    c.eq("P08 not combust there by ascension", oa51 < orb, False)
    c.done()


def test_h4_by_moon_nature():
    """E7c-H4 byMoonNature (JM §11.3.9 Q11, DISPUTED, no setting): the Moon's nature by the Aṣṭamī rule (benefic for
    84 <= e < 264) instead of the pakṣa split. Applied to the oracle's inputs by overriding the Moon's nature; Mercury's
    test is re-run by hand below (its co-tenants do not include the Moon)."""
    c = Checker("E7c-H4 by Moon nature")
    h = HAND["E7c-H4"]
    rec = h["byMoonNature"]["ashtami"]
    b = astro.bodies(_jd(h["instantUT"]))
    lons = {p: b[p]["lon"] for p in av.NINE}
    lats = {p: b[p]["lat"] for p in av.NINE}
    retro = {p: b[p]["retro"] for p in av.SEVEN}
    e = astro.norm(lons["Mo"] - lons["Su"])
    c.close("e", e, rec["e"], 5.1e-5)
    c.eq("pakṣa split: benefic", av.natures(lons)["Mo"], av.BENEFIC)
    c.eq("Aṣṭamī rule: malefic", av.BENEFIC if 84.0 <= e < 264.0 else av.MALEFIC, rec["natures"]["Mo"])
    c.eq("the Moon is not Mercury's co-tenant", av.sign_of(lons["Mo"]) == av.sign_of(lons["Me"]), False)
    base = av.deeptadi(lons, lats, retro)
    nat = dict(av.natures(lons))
    nat["Mo"] = rec["natures"]["Mo"]
    c.eq("Mercury unchanged", nat["Me"], rec["natures"]["Me"])
    for p in av.SEVEN:
        x = base["inputs"][p]
        malco = av.mal_co(p, lons, nat)
        c.eq("malCo %s" % p, malco, rec["malCo"].get(p, x["malCo"]))
        bp = av.bphs45_state(p, lons[p], x["rel"], malco, x["combust"])
        pd = av.pd3_state(p, lons[p], x["rel"], x["retro"], x["defeated"], x["combust"], nat)
        c.eq("bphs45 %s" % p, bp["key"], rec["bphs45"].get(p, h["expected"]["bphs45"][p]))
        c.eq("phaladeepika3 %s" % p, pd["key"], h["expected"]["phaladeepika3"][p])
        c.eq("phaladeepika3 %s B unchanged" % p, pd["B"], base["phaladeepika3"][p]["B"])
        path = "bphs45.%s" % p
        if path in rec["conditions"]:
            c.eq(path + " conditions", bp["conditions"], rec["conditions"][path])
    c.done()


# ------------------------------------------------------------------ dump section (JM §11.3.8) and settings


def _case(jd, calc=None):
    # dump.py requires delta_t (days; the app's SE build value in real cases); swe.deltat is within ms of it here
    case = {"id": "t", "jd_ut": jd, "delta_t": swe.deltat(jd)}
    if calc is not None:
        case["dump_settings"] = {"calc": calc}
    return case


def test_dump_shape_and_settings():
    """JM §11.3.8 field shape, the scheme switch, relationship mode, excludeCombust, unsupported leaves, tolerance."""
    c = Checker("avastha-ext dump")
    jd = _jd(HAND["E7c-H2"]["instantUT"])
    out = av.avastha_ext(_case(jd))
    c.eq("top keys", sorted(out), ["bphs45", "inputs", "phaladeepika3", "scheme"])
    c.eq("default scheme", out["scheme"], "bphs45")
    c.eq("inputs graha keys", list(out["inputs"]), av.SEVEN)
    c.eq("inputs fields", sorted(out["inputs"]["Su"]), ["combust", "defeated", "malCo", "rel", "retro", "sign"])
    c.eq("bphs45 graha keys", list(out["bphs45"]), av.NINE)
    c.eq("pd graha keys", list(out["phaladeepika3"]), av.NINE)
    c.eq("bphs45 fields", sorted(out["bphs45"]["Su"]), ["conditions", "grade", "key", "ruleId"])
    # restsOnVargaTest joined the section at the Wave 2A close (JM §11.3.8, the §11.3.1 flag)
    c.eq("pd fields", sorted(out["phaladeepika3"]["Su"]), ["B", "conditions", "grade", "key", "restsOnVargaTest", "ruleId"])
    c.eq("nodes null", [out[s][n] for s in av.SCHEMES for n in ("Ra", "Ke")], [None] * 4)
    c.eq("rel null only when the lord is the graha",
         [p for p in av.SEVEN if (out["inputs"][p]["rel"] is None) != (dg.LORD[out["inputs"][p]["sign"]] == p)], [])
    c.eq("H2 Me defeated (Me-Sa war, excludeCombust false)", out["inputs"]["Me"]["defeated"], True)
    c.eq("H2 Me PD conditions include the war",
         out["phaladeepika3"]["Me"]["conditions"], ["PD3.19/graha-abhibhuta", "PD3.19/shatru-griha", "PD3.19/asta"])
    c.eq("JSON round trip", json.loads(json.dumps(out)), out)
    # scheme switch: only the "scheme" field changes
    calc = {"jaimini": {"avastha": {"deeptadiScheme": "phaladeepika3"}}}
    case = _case(jd, calc)
    ds.check(case, av.VARIANTS["avastha-ext"])
    with ds.case_scope(case):
        alt = av.avastha_ext(case)
    c.eq("scheme patched", alt["scheme"], "phaladeepika3")
    c.eq("states independent of the active scheme", {k: v for k, v in alt.items() if k != "scheme"},
         {k: v for k, v in out.items() if k != "scheme"})
    # excludeCombust: the Me-Sa pair (both combust) is excluded; no state changes (fixture note)
    case = _case(jd, {"core": {"grahaYuddha": {"excludeCombust": True}}})
    with ds.case_scope(case):
        ex = av.avastha_ext(case)
    c.eq("excludeCombust: Me not defeated", ex["inputs"]["Me"]["defeated"], False)
    c.eq("excludeCombust: same keys", {p: ex["phaladeepika3"][p]["key"] for p in av.SEVEN},
         {p: out["phaladeepika3"][p]["key"] for p in av.SEVEN})
    # core.nodes.type = true (JM §11.3.1): Rahu and Ketu move, and malCo follows the true node's signs
    import astro
    rnd_n = random.Random(11)
    moved = 0
    for _ in range(300):
        jd_n = rnd_n.uniform(2415020.5, 2488069.5)
        cs = _case(jd_n, {"core": {"nodes": {"type": "true"}}})
        ds.check(cs, av.VARIANTS["avastha-ext"])
        with ds.case_scope(cs):
            r = av.avastha_ext(cs)
        astro.init()
        ra = astro.body_position(jd_n, "Ra", None, "true")["lon"]
        nodes = {"Ra": av.sign_of(ra), "Ke": av.sign_of(astro.norm(ra + 180.0))}
        got = {p: [q for q in r["inputs"][p]["malCo"] if q in nodes] for p in av.SEVEN}
        want = {p: [q for q in ("Ra", "Ke") if nodes[q] == r["inputs"][p]["sign"]] for p in av.SEVEN}
        if got != want:
            c.eq("true node: malCo nodes at %.5f" % jd_n, got, want)
        moved += av.sign_of(astro.body_position(jd_n, "Ra", None, "mean")["lon"]) != nodes["Ra"]
    c.eq("true node moves Rahu across a sign boundary in some of the 300 dates", moved > 0, True)
    c.eq("true node and topocentric leaves declared",
         [k in av.VARIANTS["avastha-ext"] for k in ("core.nodes.type", "core.positions.topocentric")], [True, True])
    # naisargika: relation values and unreachable BPHS grades over random dates
    rnd = random.Random(9)
    case_n = {"jaimini": {"dignity": {"relationshipMode": "naisargika"}}}
    for _ in range(200):
        cs = _case(rnd.uniform(2415020.5, 2488069.5), case_n)
        with ds.case_scope(cs):
            r = av.avastha_ext(cs)
        rels = {x["rel"] for x in r["inputs"].values()} - {None}
        keys = {r["bphs45"][p]["key"] for p in av.SEVEN}
        if not rels <= {"friend", "neutral", "enemy"} or keys & {"pramudita", "khala"}:
            c.eq("naisargika values", (rels, keys), "friend/neutral/enemy, no pramudita/khala")
    # unsupported leaf -> UnsupportedVariant (dump.py nulls the section); invalid value -> error
    try:
        ds.check(_case(jd, {"core": {"ayanamsa": {"mode": "KRISHNAMURTI"}}}), av.VARIANTS["avastha-ext"])
        c.eq("ayanamsa leaf unsupported", False, True)
    except ds.UnsupportedVariant:
        c.eq("ayanamsa leaf unsupported", True, True)
    try:
        ds.check(_case(jd, {"core": {"combustion": {"measure": "kalamsha"}}}), av.VARIANTS["avastha-ext"])
        c.eq("kalamsha leaf unsupported", False, True)
    except ds.UnsupportedVariant:
        c.eq("kalamsha leaf unsupported", True, True)
    for bad in ({"jaimini": {"avastha": {"deeptadiScheme": "jsd26"}}},
                {"core": {"grahaYuddha": {"victorRule": "x"}}},
                {"core": {"combustion": {"orbs": {"Me": {"direct": "14"}}}}}):
        cs = _case(jd, bad)
        try:
            with ds.case_scope(cs):
                av.avastha_ext(cs)
            c.eq("invalid %r raises" % (bad,), False, True)
        except ValueError:
            c.eq("invalid %r raises" % (bad,), True, True)
    c.eq("TOLERANCE exact", av.TOLERANCE(["avastha-ext", "phaladeepika3", "Mo", "B"]), 0.0)
    c.eq("VARIANTS declare the scheme key", "jaimini.avastha.deeptadiScheme" in av.VARIANTS["avastha-ext"], True)
    c.done()


def test_rests_on_varga_test_chennai_1980():
    """JM §11.3.1 vector: 1980-03-15 06:45 IST (01:15 UT) Chennai. Hand-worked from the positions (pyswisseph,
    Lahiri): Su Pi 1.035 in Jupiter's (neutral) sign, B = 1 + 1/2 (D3 Pi) + 1/2 (D12 Pi) + 1/2 (D30 Ve) = 2.5, Santa;
    Ma Le 5.467 R, B = 1/2 (D9 Ta) + 1/2 (D12 Li) = 1, Khala raised to Sakta; Ju Le 9.285 R, B = 0, Khala raised to
    Sakta. The other verdict changes each resolved state (Khala; Santa, which Sakta does not raise), so the three are
    marked; Mo, Me, Ve and Sa sit in an enemy's or great enemy's sign and reach no varga test."""
    c = Checker("JM §11.3.1 restsOnVargaTest, Chennai 1980-03-15")
    jd = swe.julday(1980, 3, 15, 1.25)
    cs = _case(jd, {"jaimini": {"avastha": {"deeptadiScheme": "phaladeepika3"}}})
    with ds.case_scope(cs):
        out = av.avastha_ext(cs)
    pd = out["phaladeepika3"]
    c.eq("scheme", out["scheme"], "phaladeepika3")
    c.eq("positions (signs)", [out["inputs"][p]["sign"] for p in av.SEVEN], [11, 10, 4, 10, 4, 0, 4])
    c.eq("retrograde Ma Me Ju Sa", [p for p in av.SEVEN if out["inputs"][p]["retro"]], ["Ma", "Me", "Ju", "Sa"])
    c.eq("B", [pd[p]["B"] for p in av.SEVEN], [2.5, None, 1.0, None, 0.0, None, None])
    c.eq("states", [pd[p]["key"] for p in av.SEVEN],
         ["shanta", "suduhkhita", "shakta", "shakta", "shakta", "suduhkhita", "shakta"])
    c.eq("marked", [p for p in av.SEVEN if pd[p]["restsOnVargaTest"]], ["Su", "Ma", "Ju"])
    c.eq("bphs45 has no flag", sorted(out["bphs45"]["Su"]), ["conditions", "grade", "key", "ruleId"])
    c.done()


def test_deeptadi_setting_warning():
    """JM §9.3.3 list, last entry (JM §11.3.9 Q6, §15 item 19): phaladeepika3 gives one UNVERIFIED_RULE whose text is
    the spec's, word for word; bphs45 (the default) gives none."""
    c = Checker("JM §9.3.3 D\u012bpt\u0101di UNVERIFIED_RULE")
    c.eq("bphs45: none", av.deeptadi_setting_warnings(av.settings()), [])
    w = av.deeptadi_setting_warnings(av.settings({"jaimini.avastha.deeptadiScheme": "phaladeepika3"}))
    c.eq("phaladeepika3: one", [(x["code"], x["severity"], x["source"]) for x in w],
         [("UNVERIFIED_RULE", "info", "jaimini-misc §11.3.9 Q6, §15 item 19")])
    c.eq("text is the spec's", "`%s`" % w[0]["message"] in re.sub(r"\s+", " ", SPEC), True)
    c.done()


def test_registry_entry():
    """The dump registry resolves "avastha-ext" to this module (ARCHITECTURE "Extension registry")."""
    c = Checker("avastha-ext registry")
    import dump_registry as reg
    c.eq("registered", reg.EXTERNAL["avastha-ext"], [("avastha", "avastha_ext")])
    c.eq("in EXT_KEYS", "avastha-ext" in reg.EXT_KEYS, True)
    c.done()
